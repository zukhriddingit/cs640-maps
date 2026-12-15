"""GAN on the eight-petal garden (Goodfellow et al. 2014, Algorithm 1 with k = 1).

Three runs from the same initial weights, all exported as checkpoints of weights so the map can
run G and D live in TypeScript:
  fair   - alternating updates, non-saturating generator loss (maximise log D(G(z)), G §3)
  stale  - starts from the fair run at iteration STALE_AT, then D is frozen and G keeps training:
           the 'Helvetica scenario' of G §6 (G trained too much without updating D)
  detective - only D trains, against the untrained G (slide 11: then g should be easy to train)
Run from maps/: ../.venv/bin/python cs640/16-generative-models/sim/gan.py
"""
import copy, math
import numpy as np
import torch
from torch import nn
from common import garden, mixture_logpdf, sector, r, weights_of, save, K

rng = np.random.default_rng(16)
torch.manual_seed(16)
DATA, _ = garden(8192, rng)
X = torch.tensor(DATA, dtype=torch.float32)
H = 48
ZD = 2


def mlp(i, o):
    return nn.Sequential(nn.Linear(i, H), nn.LeakyReLU(.2), nn.Linear(H, H), nn.LeakyReLU(.2), nn.Linear(H, o))


G0, D0 = mlp(ZD, 2), mlp(2, 1)
CK = [0, 10, 25, 50, 100, 150, 200, 300, 400, 600, 800, 1000, 1300, 1600, 2000, 2500, 3000, 4000, 5000]
STALE_AT = 1300
STALE_CK = [0, 5, 10, 20, 40, 60, 100, 150, 200, 300, 400]
M = 128

# fixed probes for the metrics
zfix = torch.tensor(np.random.default_rng(7).standard_normal((4096, ZD)), dtype=torch.float32)
B = 30
edges = np.linspace(-3, 3, B + 1)
cent = (edges[:-1] + edges[1:]) / 2
gx, gy = np.meshgrid(cent, cent)
grid = np.stack([gx.ravel(), gy.ravel()], 1)
pdata = np.exp(mixture_logpdf(grid))
pdata = pdata / pdata.sum()


def metrics(G, D):
    with torch.no_grad():
        f = G(zfix).numpy()
        dr = torch.sigmoid(D(X[:4096])).numpy()[:, 0]
        df = torch.sigmoid(D(torch.tensor(f, dtype=torch.float32))).numpy()[:, 0]
    counts = np.bincount(sector(f), minlength=K)
    fc = np.clip(f, -2.9999, 2.9999)  # the outer bins also hold anything beyond the window
    h, _, _ = np.histogram2d(fc[:, 1], fc[:, 0], bins=[edges, edges])  # rows = y, cols = x like the grid
    pg = h.ravel() / len(f)
    mid = (pdata + pg) / 2
    js = .5 * np.sum(pdata * np.log(pdata / mid)) + .5 * np.sum(np.where(pg > 0, pg * np.log(np.where(pg > 0, pg, 1) / mid), 0))
    # optimal discriminator on the bins, and the value it attains (G Prop. 1, Thm 1)
    dstar = pdata / (pdata + pg)
    vstar = np.sum(pdata * np.log(dstar)) + np.sum(np.where(pg > 0, pg * np.log(np.where(pg > 0, 1 - dstar, 1)), 0))
    assert abs(vstar - (-math.log(4) + 2 * js)) < 1e-9, (vstar, js)
    v = float(np.mean(np.log(dr + 1e-12)) + np.mean(np.log(1 - df + 1e-12)))
    return dict(counts=counts.tolist(), dreal=float(dr.mean()), dfake=float(df.mean()), v=v, js=float(js), c=float(vstar),
                ll=float(np.mean(mixture_logpdf(f))))


def run(G, D, iters, ckpts, gen_loss='ns', train_d=True, lr=(1e-3, 1e-3), seed=0, train_g=True):
    torch.manual_seed(seed)
    og = torch.optim.Adam(G.parameters(), lr=lr[0], betas=(.5, .999))
    od = torch.optim.Adam(D.parameters(), lr=lr[1], betas=(.5, .999))
    out = []
    bce = nn.BCEWithLogitsLoss()
    for i in range(iters + 1):
        if i in ckpts:
            out.append(dict(it=i, G=weights_of(G), D=weights_of(D), **metrics(G, D)))
            m = out[-1]
            print(f'  it {i:5d} counts {m["counts"]} D(real) {m["dreal"]:.3f} D(fake) {m["dfake"]:.3f} V {m["v"]:.3f} JSD {m["js"]:.3f} C {m["c"]:.3f}')
        if i == iters:
            break
        if train_d:  # k = 1 discriminator step
            xb = X[torch.randint(len(X), (M,))]
            with torch.no_grad():
                fb = G(torch.randn(M, ZD))
            ld = bce(D(xb), torch.ones(M, 1)) + bce(D(fb), torch.zeros(M, 1))
            od.zero_grad(); ld.backward(); od.step()
        if not train_g:
            continue
        s = D(G(torch.randn(M, ZD)))
        if gen_loss == 'ns':
            lg = bce(s, torch.ones(M, 1))  # -log D(G(z))
        else:
            lg = -bce(s, torch.zeros(M, 1))  # log(1 - D(G(z))), minimised
        og.zero_grad(); lg.backward(); og.step()
    return out


print('fair run')
G, D = copy.deepcopy(G0), copy.deepcopy(D0)
fair = run(G, D, CK[-1], set(CK), seed=1)
# rebuild the state at STALE_AT for the stale branch
print('stale branch from', STALE_AT)
G, D = copy.deepcopy(G0), copy.deepcopy(D0)
run(G, D, STALE_AT, set(), seed=1)
stale = run(G, D, STALE_CK[-1], set(STALE_CK), train_d=False, lr=(2e-3, 0), seed=2)
for c in stale:
    c['it'] += STALE_AT
print('detective only: D trained against the untrained G (slide 11)')
G, D = copy.deepcopy(G0), copy.deepcopy(D0)
det = run(G, D, 300, {0, 10, 25, 50, 100, 200, 300}, train_g=False, seed=3)
assert det[-1]['dreal'] > .8 and det[-1]['dfake'] < .2

# collapse must really happen, or the map must not claim it
last = stale[-1]['counts']
assert max(last) > .8 * sum(last), last
fl = fair[-1]['counts']
assert min(fl) > .05 * sum(fl), fl

# Reference outputs for the TypeScript check: G and D at the last fair checkpoint on fixed inputs
Gt, Dt = copy.deepcopy(G0), copy.deepcopy(D0)
for net, ws in ((Gt, fair[-1]['G']), (Dt, fair[-1]['D'])):
    lins = [m for m in net.modules() if isinstance(m, nn.Linear)]
    for m, w in zip(lins, ws):
        m.weight.data = torch.tensor(w['W'], dtype=torch.float32)
        m.bias.data = torch.tensor(w['b'], dtype=torch.float32)
zin = torch.tensor([[0., 0.], [1., -.5], [-1.2, .8], [2., 2.]])
xin = torch.tensor([[1.7, 0.], [0., 0.], [-1.2, 1.2], [2.5, -2.5]])
with torch.no_grad():
    ref = dict(z=r(zin.numpy()), Gz=r(Gt(zin).numpy(), 6), x=r(xin.numpy()), Dx=r(torch.sigmoid(Dt(xin)).numpy()[:, 0], 6))

real = DATA[:600]
save('gan.json', dict(arch=dict(z=ZD, hidden=H, act='leaky_relu 0.2'), real=r(real, 4), stale_at=STALE_AT,
                      runs=dict(fair=fair, stale=stale, detective=det), ref=ref))
