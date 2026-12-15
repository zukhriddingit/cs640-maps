"""Lecture 17 map: train the small conditional models the map runs live, and export them.

Run from maps/:  ../.venv/bin/python cs640/17-controlling-generative-models/sim/train.py
Writes data/model.json (weights + reference runs for sim/check.ts) and prints the checks.

World: 2D points on a ring, three classes c = 1, 2, 3, each a mixture of three Gaussian blobs
(centre blob and two shoulder blobs). Neighbouring classes' shoulder blobs sit close together,
so the classes overlap a little, which is what makes guidance visibly trade variety for adherence.

Models (all tiny, CPU, torch.set_num_threads(2)):
  * eps_theta(x_t, t, c): a conditional noise predictor trained with conditioning dropout
    (c = 0 means "no condition"), slide 18. Used for classifier-free guidance, and its c = 0 branch
    as the unconditional diffusion model for classifier guidance.
  * a noise-aware classifier p_t(c | x_t) (slide 17: "the classifiers must handle every noise level").
  * a two-token autoregressive model: token 1 = angle bin (24), token 2 = radius bin (6), both
    conditioned on c with the same dropout, for Dieleman's guidance/temperature on sequential models.
The true densities are known in closed form, so every trained quantity is checked against them.
"""
import json, math, time, os
import numpy as np
import torch
import torch.nn as nn

torch.set_num_threads(2)
torch.manual_seed(640)
rng = np.random.default_rng(640)
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'model.json')

# ------------------------------------------------------------------ data
R, SD, OFF = 2.2, 0.24, 50.0
CENTRES = [90.0, 210.0, 330.0]
MU = np.array([[R * math.cos(math.radians(c + o)), R * math.sin(math.radians(c + o))]
               for c in CENTRES for o in (-OFF, 0.0, OFF)])
CLS = np.arange(9) // 3            # blob -> class index 0..2 (class label c = index + 1)
DROP = 0.15                        # conditioning dropout rate (Dieleman: 10-20% works well)

def sample_data(n):
    k = rng.integers(3, size=n)
    b = k * 3 + rng.integers(3, size=n)
    return MU[b] + SD * rng.normal(size=(n, 2)), k + 1, b

# ------------------------------------------------------------------ noise schedule (VP, cosine)
T_MAX = 0.99
def alpha(t): return np.cos(np.pi * t / 2)
def sigma(t): return np.sin(np.pi * t / 2)
STEPS = 40
TS = np.linspace(T_MAX, 0.0, STEPS + 1)    # sampling grid, t_40 = 0.99 (noise) ... t_0 = 0 (data)

# ------------------------------------------------------------------ exact densities (for checks)
def comp_logp(x, t):
    a, s = alpha(t), sigma(t)
    v = a * a * SD * SD + s * s
    d = ((x[:, None, :] - a * MU[None]) ** 2).sum(-1)
    return -.5 * d / v - np.log(2 * np.pi * v), a, v

def log_p(x, t, c):
    """log p_t(x | c); c = 0 is the unconditional mixture of all 9 blobs."""
    l, _, _ = comp_logp(x, t)
    w = np.ones(9) / 9 if c == 0 else (CLS == c - 1) / 3.0
    l = l + np.log(np.maximum(w, 1e-300))
    m = l.max(1, keepdims=True)
    return (m + np.log(np.exp(l - m).sum(1, keepdims=True)))[:, 0]

def true_score(x, t, c):
    l, a, v = comp_logp(x, t)
    w = np.ones(9) if c == 0 else (CLS == c - 1).astype(float)
    l = l + np.log(np.maximum(w, 1e-300))
    m = l.max(1, keepdims=True); p = np.exp(l - m); p /= p.sum(1, keepdims=True)
    return (p @ (a * MU) - x) / v

def true_post(x, t):
    """p_t(c | x) for c = 1..3 under equal priors."""
    L = np.stack([log_p(x, t, c) for c in (1, 2, 3)], 1)
    L -= L.max(1, keepdims=True); P = np.exp(L); return P / P.sum(1, keepdims=True)

# ------------------------------------------------------------------ networks
NF = 8
FREQ = (2.0 ** np.arange(NF)) * (np.pi / 2)
def temb_np(t):
    t = np.asarray(t, dtype=np.float64).reshape(-1, 1) * FREQ[None]
    return np.concatenate([np.sin(t), np.cos(t)], 1)
FREQ_T = torch.tensor(FREQ, dtype=torch.float32)
def temb(t):
    a = t[:, None] * FREQ_T[None]
    return torch.cat([torch.sin(a), torch.cos(a)], 1)

H = 80
class Eps(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(nn.Linear(2 + 2 * NF + 4, H), nn.SiLU(), nn.Linear(H, H), nn.SiLU(),
                                 nn.Linear(H, H), nn.SiLU(), nn.Linear(H, 2))
    def forward(self, x, t, c):
        return self.net(torch.cat([x, temb(t), nn.functional.one_hot(c, 4).float()], 1))

HC = 64
class Clf(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(nn.Linear(2 + 2 * NF, HC), nn.SiLU(), nn.Linear(HC, HC), nn.SiLU(), nn.Linear(HC, 3))
    def forward(self, x, t):
        return self.net(torch.cat([x, temb(t)], 1))

def tt(a): return torch.tensor(np.asarray(a), dtype=torch.float32)

def train_eps(steps=9000, batch=1024):
    m = Eps(); opt = torch.optim.Adam(m.parameters(), lr=2e-3)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, steps, eta_min=5e-5)
    losses = []
    for i in range(steps):
        x0, c, _ = sample_data(batch)
        c = np.where(rng.random(batch) < DROP, 0, c)              # conditioning dropout -> c = 0
        t = rng.random(batch) * T_MAX
        e = rng.normal(size=(batch, 2))
        xt = alpha(t)[:, None] * x0 + sigma(t)[:, None] * e
        loss = ((m(tt(xt), tt(t), torch.tensor(c)) - tt(e)) ** 2).mean()
        opt.zero_grad(); loss.backward(); opt.step(); sched.step()
        losses.append(loss.item())
        if i % 1500 == 0: print('  eps step', i, 'loss', round(float(np.mean(losses[-200:])), 4), flush=True)
    return m, losses

def train_clf(steps=5000, batch=1024):
    m = Clf(); opt = torch.optim.Adam(m.parameters(), lr=2e-3)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, steps, eta_min=5e-5)
    losses = []
    for i in range(steps):
        x0, c, _ = sample_data(batch)
        t = rng.random(batch) * T_MAX
        xt = alpha(t)[:, None] * x0 + sigma(t)[:, None] * rng.normal(size=(batch, 2))
        loss = nn.functional.cross_entropy(m(tt(xt), tt(t)), torch.tensor(c - 1))
        opt.zero_grad(); loss.backward(); opt.step(); sched.step()
        losses.append(loss.item())
        if i % 1500 == 0: print('  clf step', i, 'loss', round(float(np.mean(losses[-200:])), 4), flush=True)
    return m, losses

# ------------------------------------------------------------------ autoregressive two-token model
NA, NR, R_LO, R_HI = 24, 6, 1.4, 3.0
def tokens(x):
    ang = (np.degrees(np.arctan2(x[:, 1], x[:, 0])) % 360.0)
    a = np.minimum(NA - 1, (ang // (360 / NA)).astype(int))
    r = np.clip(((np.linalg.norm(x, axis=1) - R_LO) / ((R_HI - R_LO) / NR)).astype(int), 0, NR - 1)
    return a, r

def train_ar(steps=3000, batch=2048):
    L1 = torch.zeros(4, NA, requires_grad=True)          # logits of token 1 (angle bin) given c
    L2 = torch.zeros(4, NA, NR, requires_grad=True)      # logits of token 2 (radius bin) given c, token 1
    opt = torch.optim.Adam([L1, L2], lr=0.05)
    for i in range(steps):
        x0, c, _ = sample_data(batch)
        c = np.where(rng.random(batch) < DROP, 0, c)
        a, r = tokens(x0)
        c_, a_, r_ = map(torch.tensor, (c, a, r))
        loss = nn.functional.cross_entropy(L1[c_], a_) + nn.functional.cross_entropy(L2[c_, a_], r_)
        opt.zero_grad(); loss.backward(); opt.step()
    return L1.detach().numpy(), L2.detach().numpy(), loss.item()

# ------------------------------------------------------------------ numpy forward passes (what TS does)
def silu(z): return z / (1 + np.exp(-z))
def mlp(layers, h):
    for i, (W, b) in enumerate(layers):
        h = h @ W.T + b
        if i < len(layers) - 1: h = silu(h)
    return h
def eps_np(E, x, t, c):
    n = len(x)
    oh = np.zeros((n, 4)); oh[:, c] = 1
    return mlp(E, np.concatenate([x, np.repeat(temb_np(t), n, 0), oh], 1))
def clf_grad_np(Cm, x, t, c):
    """log p_t(c|x) and its gradient wrt x by explicit backprop (mirrors the TypeScript)."""
    n = len(x)
    h0 = np.concatenate([x, np.repeat(temb_np(t), n, 0)], 1)
    (W1, b1), (W2, b2), (W3, b3) = Cm
    z1 = h0 @ W1.T + b1; a1 = silu(z1)
    z2 = a1 @ W2.T + b2; a2 = silu(z2)
    lg = a2 @ W3.T + b3
    m = lg.max(1, keepdims=True); p = np.exp(lg - m); p /= p.sum(1, keepdims=True)
    lp = np.log(p[:, c - 1])
    g = -p; g[:, c - 1] += 1                      # d log softmax_c / d logits
    dsil = lambda z: (1 / (1 + np.exp(-z))) * (1 + z * (1 - 1 / (1 + np.exp(-z))))
    g = (g @ W3) * dsil(z2)
    g = (g @ W2) * dsil(z1)
    g = g @ W1
    return lp, g[:, :2], p

def sample(E, Cm, xT, mode, c, w, keep=False):
    """DDIM (deterministic) from t = 0.99 to 0. mode 'cfg': eps_u + w (eps_c - eps_u);
    mode 'cg': eps_u - w sigma_t grad log p_t(c|x) (Dhariwal & Nichol in eps form)."""
    x = xT.copy(); traj = [x.copy()]
    for t, tn in zip(TS, TS[1:]):
        eu = eps_np(E, x, t, 0)
        if mode == 'cfg':
            e = eu + w * (eps_np(E, x, t, c) - eu) if w != 0 else eu
        else:
            e = eu - w * sigma(t) * clf_grad_np(Cm, x, t, c)[1] if w != 0 else eu
        x0 = (x - sigma(t) * e) / alpha(t)
        x = alpha(tn) * x0 + sigma(tn) * e
        traj.append(x.copy())
    return (np.array(traj) if keep else x)

def stats(x, c):
    d = ((x[:, None] - MU[None]) ** 2).sum(-1); b = d.argmin(1)
    cnt = np.bincount(b, minlength=9)
    post = true_post(x, 0.0)
    on = float((post.argmax(1) == c - 1).mean())
    mine = cnt[(c - 1) * 3:(c - 1) * 3 + 3]
    share = mine / max(1, mine.sum())
    # spread: mean distance of a sample from the mean of the on-target samples (diversity)
    ok = post.argmax(1) == c - 1
    spread = float(np.sqrt(((x[ok] - x[ok].mean(0)) ** 2).sum(1).mean())) if ok.any() else 0.0
    off_ring = float(np.abs(np.linalg.norm(x, axis=1) - R).mean())
    return dict(on=on, blobs=cnt.tolist(), share=share.tolist(), spread=spread, off_ring=off_ring)

# ------------------------------------------------------------------ run
if __name__ == '__main__':
    t0 = time.time()
    print('training eps_theta (conditional, dropout %.2f) ...' % DROP, flush=True)
    E_model, eloss = train_eps()
    print('training noise-aware classifier ...', flush=True)
    C_model, closs = train_clf()
    print('training autoregressive two-token model ...', flush=True)
    L1, L2, arloss = train_ar()
    print('trained in %.0f s' % (time.time() - t0))

    def layers(seq):
        return [(l.weight.detach().double().numpy(), l.bias.detach().double().numpy()) for l in seq if isinstance(l, nn.Linear)]
    E, Cm = layers(E_model.net), layers(C_model.net)

    # -- check 1: numpy forward == torch forward
    xq = rng.normal(size=(64, 2)) * 1.5; tq = 0.37
    with torch.no_grad():
        for c in range(4):
            ref = E_model(tt(xq), torch.full((64,), tq), torch.full((64,), c, dtype=torch.long)).double().numpy()
            assert np.abs(eps_np(E, xq, tq, c) - ref).max() < 1e-5
    xg = torch.tensor(xq, requires_grad=True)
    lp_t = torch.log_softmax(C_model(xg.float(), torch.full((64,), tq)), 1)[:, 1]
    lp_t.sum().backward()
    lp, g, _ = clf_grad_np(Cm, xq, tq, 2)
    assert np.abs(lp - lp_t.detach().numpy()).max() < 1e-4 and np.abs(g - xg.grad.numpy()).max() < 1e-3
    print('check: numpy forward and classifier backprop agree with torch autograd')

    # -- check 2: the learned noise prediction approximates the exact one, eps* = -sigma * score
    # (queried where the model is trained: x_t drawn from p_t(x | c), or from p_t(x) for c = 0)
    xs, cs, _ = sample_data(8000)
    errs = {}
    for t in (0.1, 0.3, 0.6, 0.9):
        for c in range(4):
            x0 = xs if c == 0 else xs[cs == c]
            xt = alpha(t) * x0 + sigma(t) * rng.normal(size=x0.shape)
            ex = -sigma(t) * true_score(xt, t, c)
            errs[(t, c)] = float(np.sqrt(((eps_np(E, xt, t, c) - ex) ** 2).sum(1).mean() / (ex ** 2).sum(1).mean()))
    print('relative RMS error of eps_theta vs exact eps*, by (t, c):', {k: round(v, 3) for k, v in errs.items()})

    # -- check 3: Bayes (slide 15): grad log p(x|c) = grad log p(x) + grad log p(c|x), exactly, on the true density
    xb = rng.normal(size=(200, 2)) * 2; tb = 0.4; h = 1e-5
    def num_grad(f):
        return np.stack([(f(xb + [h, 0]) - f(xb - [h, 0])) / (2 * h), (f(xb + [0, h]) - f(xb - [0, h])) / (2 * h)], 1)
    gc = num_grad(lambda z: log_p(z, tb, 2)); gu = num_grad(lambda z: log_p(z, tb, 0))
    gp = num_grad(lambda z: np.log(true_post(z, tb)[:, 1]))
    assert np.abs(gc - (gu + gp)).max() < 1e-4
    assert np.abs(true_score(xb, tb, 2) - gc).max() < 1e-4
    # the normalising constant drops out: score of 7 * p equals score of p
    assert np.abs(num_grad(lambda z: np.log(7.0) + log_p(z, tb, 0)) - gu).max() < 1e-6
    print('check: Bayes split of the score holds on the exact density; a constant factor leaves the score unchanged')

    # -- check 4: classifier accuracy vs exact posterior
    for t in (0.0, 0.3, 0.6):
        xt = alpha(t) * xs + sigma(t) * rng.normal(size=xs.shape)
        _, _, p = clf_grad_np(Cm, xt, t, 1)
        tp = true_post(xt, t)
        print('classifier t=%.1f: mean |p - p_true| = %.3f' % (t, np.abs(p - tp).mean()))

    # -- sweep of guidance scales with real sampling
    nS = 1024
    xT = rng.normal(size=(nS, 2))
    W = [0, 0.5, 1, 1.5, 2, 3, 5, 8]
    sweep = {}
    for mode in ('cfg', 'cg'):
        for c in (1, 2, 3):
            for w in W:
                st = stats(sample(E, Cm, xT, mode, c, w), c)
                sweep['%s|%d|%g' % (mode, c, w)] = st
        print(mode, 'c=1', [(w, round(sweep['%s|1|%g' % (mode, w)]['on'], 3), [round(s, 2) for s in sweep['%s|1|%g' % (mode, w)]['share']], round(sweep['%s|1|%g' % (mode, w)]['spread'], 2)) for w in W])

    # exact-score reference with the same noise, for comparison in NOTES
    def exact_cfg(c, w):
        x = xT.copy()
        for t, tn in zip(TS, TS[1:]):
            eu = -sigma(t) * true_score(x, t, 0); ec = -sigma(t) * true_score(x, t, c)
            e = eu + w * (ec - eu)
            x = alpha(tn) * (x - sigma(t) * e) / alpha(t) + sigma(tn) * e
        return x
    print('exact-score CFG c=1', [(w, round(stats(exact_cfg(1, w), 1)['on'], 3), [round(s, 2) for s in stats(exact_cfg(1, w), 1)['share']]) for w in (0, 1, 3, 8)])

    # -- reference trajectories for the TypeScript check (first 24 starts)
    ref = {}
    for mode, c, w in (('cfg', 1, 0), ('cfg', 2, 1), ('cfg', 3, 3), ('cg', 1, 2), ('cg', 2, 5)):
        ref['%s|%d|%g' % (mode, c, w)] = np.round(sample(E, Cm, xT[:24], mode, c, w, keep=True), 6).tolist()
    probe = dict(x=xq[:8].tolist(), t=tq,
                 eps=[eps_np(E, xq[:8], tq, c).tolist() for c in range(4)],
                 clf=[[a.tolist() for a in clf_grad_np(Cm, xq[:8], tq, c)[:2]] for c in (1, 2, 3)])

    # -- AR model checks: probabilities sum to one, learned table close to counts
    def softmax(z): z = z - z.max(-1, keepdims=True); e = np.exp(z); return e / e.sum(-1, keepdims=True)
    P1 = softmax(L1); assert np.allclose(P1.sum(1), 1)
    xs2, cs2, _ = sample_data(200000); a2, r2 = tokens(xs2)
    emp = np.stack([np.bincount(a2[cs2 == c], minlength=NA) / (cs2 == c).sum() for c in (1, 2, 3)])
    print('AR token-1: max |p_model - empirical| per class', np.abs(P1[1:] - emp).max(1).round(3), 'final loss', round(arloss, 3))

    # -- classifier ascent ("an almost good idea", slides 10-12): 300 steps on log p_0(c|x) from a real sample
    xa = np.array([[MU[4][0] + 0.05, MU[4][1] - 0.05]])          # centre blob of class 2
    asc = [xa[0].tolist()]
    for i in range(300):
        lp, g, _ = clf_grad_np(Cm, xa, 0.0, 1)
        xa = xa + 0.05 * g
        asc.append(xa[0].tolist())
    asc = np.array(asc)
    print('classifier ascent toward c=1 from class-2 centre: p(c|x) %.3f -> %.3f, log p(x) %.2f -> %.2f' % (
        np.exp(clf_grad_np(Cm, asc[:1], 0.0, 1)[0][0]), np.exp(clf_grad_np(Cm, asc[-1:], 0.0, 1)[0][0]),
        log_p(asc[:1], 0, 0)[0], log_p(asc[-1:], 0, 0)[0]))

    def pack(layers):
        return [dict(W=np.round(W_, 7).tolist(), b=np.round(b_, 7).tolist()) for W_, b_ in layers]
    out = dict(
        about='Lecture 17 map, trained by sim/train.py (torch %s, 2 threads)' % torch.__version__,
        data=dict(R=R, SD=SD, OFF=OFF, centres=CENTRES, mu=MU.tolist(), cls=CLS.tolist(), drop=DROP),
        schedule=dict(kind='VP cosine: alpha=cos(pi t/2), sigma=sin(pi t/2)', tmax=T_MAX, steps=STEPS, ts=TS.tolist()),
        temb=dict(freq=FREQ.tolist()),
        eps=pack(E), clf=pack(Cm),
        ar=dict(NA=NA, NR=NR, rlo=R_LO, rhi=R_HI, L1=np.round(L1, 5).tolist(), L2=np.round(L2, 5).tolist()),
        training=dict(eps_loss=[float(np.mean(eloss[i:i + 300])) for i in range(0, len(eloss), 300)],
                      clf_loss=[float(np.mean(closs[i:i + 250])) for i in range(0, len(closs), 250)],
                      eps_rel_err={'%g|%d' % k: v for k, v in errs.items()}),
        sweep=dict(W=W, n=nS, stats=sweep),
        reference=dict(xT=np.round(xT[:24], 7).tolist(), runs=ref, probe=probe),
        ascent=np.round(asc, 5).tolist(),
    )
    with open(OUT, 'w') as f: json.dump(out, f, separators=(',', ':'))
    print('wrote', os.path.relpath(OUT), '%.0f KB' % (os.path.getsize(OUT) / 1024), 'total %.0f s' % (time.time() - t0))
