"""Diffusion model on the eight-petal garden (Prince, UDL ch. 18; slides 17-33).

Forward (encoder, fixed):  z_t = sqrt(1 - beta_t) z_{t-1} + sqrt(beta_t) eps_t (the slides' update with
p = beta_t), T = 100 steps, beta_t rising linearly from 0.0002 to 0.12 (a constant beta blurred the thin
petals at the last steps), so z_t = sqrt(alpha_t) x + sqrt(1 - alpha_t) eps with alpha_t = prod (1 - beta_s).
Decoder (learned): ONE network g[z_t, t] for every step, t given through a sinusoidal embedding (UDL
fig. 18.9), trained with the simplified loss ||g[sqrt(alpha_t) x + sqrt(1 - alpha_t) eps, t] - eps||^2
(UDL eq. 18.40, Algorithm 18.1). Sampling: Algorithm 18.2 (ancestral) and the deterministic DDIM
update on a subsequence of steps (UDL 18.6.2) for the steps-versus-quality experiment.
Run from maps/: ../.venv/bin/python cs640/16-generative-models/sim/diffusion.py
"""
import math
import numpy as np
import torch
from torch import nn
from common import garden, mixture_logpdf, sector, r, weights_of, save, K

torch.manual_seed(1616)
rng = np.random.default_rng(1616)
T = 100
beta = np.concatenate([[0], np.linspace(2e-4, .12, T)])  # noise schedule beta_1..beta_T (UDL 18.2)
alpha = np.cumprod(1 - beta)  # alpha[0] = 1, alpha[t] = prod_{s<=t} (1 - beta_s)
E = 16  # time embedding size
H = 64
DATA, _ = garden(20000, rng)
X = torch.tensor(DATA, dtype=torch.float32)
A = torch.tensor(alpha, dtype=torch.float32)


def embed(t):
    """Sinusoidal embedding of the step index t (1..T)."""
    t = torch.as_tensor(t, dtype=torch.float32)[:, None]
    f = torch.exp(-math.log(1000.) * torch.arange(E // 2, dtype=torch.float32) / (E // 2))[None]
    return torch.cat([torch.sin(t * f), torch.cos(t * f)], 1)


class Eps(nn.Module):
    def __init__(s):
        super().__init__()
        s.net = nn.Sequential(nn.Linear(2 + E, H), nn.SiLU(), nn.Linear(H, H), nn.SiLU(), nn.Linear(H, H), nn.SiLU(), nn.Linear(H, 2))

    def forward(s, z, t):
        return s.net(torch.cat([z, embed(t)], 1))


g = Eps()
opt = torch.optim.Adam(g.parameters(), lr=2e-3)
sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, 40000)
losses = []
for i in range(40000):  # Algorithm 18.1
    x = X[torch.randint(len(X), (512,))]
    t = torch.randint(1, T + 1, (512,))
    eps = torch.randn_like(x)
    a = A[t][:, None]
    z = a.sqrt() * x + (1 - a).sqrt() * eps
    loss = ((g(z, t) - eps) ** 2).sum(1).mean()
    opt.zero_grad(); loss.backward(); opt.step(); sched.step()
    if i % 2000 == 0:
        print(f'  step {i:5d}  loss {loss.item():.4f}')
    if i % 200 == 0:
        losses.append(round(loss.item(), 4))

# reload from rounded weights so Python and TypeScript use identical numbers
W = weights_of(g.net)
for m, w in zip([m for m in g.net.modules() if isinstance(m, nn.Linear)], W):
    m.weight.data = torch.tensor(w['W'], dtype=torch.float32)
    m.bias.data = torch.tensor(w['b'], dtype=torch.float32)


@torch.no_grad()
def ancestral(zT, noise):
    """Algorithm 18.2 with sigma_t^2 = beta_t; noise[t] is the fresh draw used on the way from t to t-1."""
    z = zT.clone(); path = [z.numpy().copy()]
    for t in range(T, 0, -1):
        tt = torch.full((len(z),), t)
        b, a = beta[t], alpha[t]
        mean = (z - b / math.sqrt(1 - a) * g(z, tt)) / math.sqrt(1 - b)
        z = mean + (math.sqrt(b) * noise[t] if t > 1 else 0)
        path.append(z.numpy().copy())
    return np.stack(path)  # index 0 is z_T, index T is x


@torch.no_grad()
def ddim(zT, steps):
    """Deterministic DDIM update on the subsequence of `steps` evenly spaced time steps."""
    ts = np.unique(np.round(np.linspace(T, 0, steps + 1)).astype(int))[::-1]
    z = zT.clone()
    for t, s in zip(ts[:-1], ts[1:]):
        e = g(z, torch.full((len(z),), int(t)))
        x0 = (z - math.sqrt(1 - alpha[t]) * e) / math.sqrt(alpha[t])
        z = math.sqrt(alpha[s]) * x0 + math.sqrt(1 - alpha[s]) * e
    return z.numpy()


def score(s):
    counts = np.bincount(sector(s), minlength=K)
    return dict(ll=float(np.mean(mixture_logpdf(s))), counts=counts.tolist())


n = 4000
zT = torch.randn(n, 2)
noise = torch.randn(T + 1, n, 2)
path = ancestral(zT, noise)
res = {'data': score(DATA[:n]), 'ancestral100': score(path[-1])}
for s in (100, 50, 20, 10, 5, 2, 1):
    res[f'ddim{s}'] = score(ddim(zT, s))
for k, v in res.items():
    print(f'{k:>13}: mean log p_data {v["ll"]:7.3f}  petal counts {v["counts"]}')
assert res['ancestral100']['ll'] > res['data']['ll'] - .6, 'the trained model should come close to the data'
assert res['ddim1']['ll'] < res['ddim10']['ll'] < res['ddim100']['ll'] + .3, 'fewer steps should be worse'
assert min(res['ancestral100']['counts']) > .08 * n

# the forward kernel identity: iterating the one-step update matches the closed form in distribution
x0 = torch.tensor(DATA[:20000], dtype=torch.float32)
z = x0.clone()
for t in range(1, T + 1):
    z = math.sqrt(1 - beta[t]) * z + math.sqrt(beta[t]) * torch.randn_like(z)
    if t in (10, 50, 100):
        zk = math.sqrt(alpha[t]) * x0 + math.sqrt(1 - alpha[t]) * torch.randn_like(x0)
        assert abs(z.var().item() - zk.var().item()) < .03 and abs(z.mean().item() - zk.mean().item()) < .03

# references for the TypeScript check
probe_z = torch.tensor([[0., 0.], [1.5, -.5], [-2., 1.], [.3, 2.2]])
probe_t = torch.tensor([1, 10, 50, 100])
with torch.no_grad():
    probe_e = g(probe_z, probe_t).numpy()
ref_noise = noise[:, :4]
ref_path = path[:, :4]
save('diffusion.json', dict(T=T, beta=r(beta, 8), embed=E, hidden=H, act='silu', W=W, losses=losses, results=res,
                            ref=dict(z=r(probe_z.numpy()), t=probe_t.tolist(), eps=r(probe_e, 6),
                                     zT=r(zT[:4].numpy(), 6), noise=r(ref_noise.numpy(), 6), path=r(ref_path, 6),
                                     ddim10=r(ddim(zT[:4], 10), 6))))
