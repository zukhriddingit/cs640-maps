"""Real data for the lecture 12 map (neural networks), with asserts against the lecture's equations.

Run from maps/:  ../.venv/bin/python cs640/12-neural-networks/sim/build.py
Writes cs640/12-neural-networks/data/nn.json. numpy only; everything is small and deterministic.

Sources: UDL = Prince, Understanding Deep Learning, chapters 3 and 4 (the readings), slides = the deck.
"""
import json, math
from itertools import product
from pathlib import Path
import numpy as np

OUT = Path(__file__).resolve().parent.parent / 'data' / 'nn.json'
R = lambda v, n=6: float(round(float(v), n))
L = lambda a, n=6: [R(v, n) for v in np.ravel(a)]

# ------------------------------------------------------------------ activations (same list as src/model.ts)
ACTS = ['relu', 'sigmoid', 'tanh', 'leaky', 'step', 'square', 'none']
def act(name, z):
    z = np.asarray(z, float)
    return {'relu': np.maximum(z, 0), 'sigmoid': 1 / (1 + np.exp(-z)), 'tanh': np.tanh(z),
            'leaky': np.where(z > 0, z, .1 * z), 'step': (z >= 0).astype(float), 'square': z * z, 'none': z}[name]
def dact(name, z):
    z = np.asarray(z, float); s = 1 / (1 + np.exp(-z))
    return {'relu': (z > 0).astype(float), 'sigmoid': s * (1 - s), 'tanh': 1 - np.tanh(z) ** 2,
            'leaky': np.where(z > 0, 1., .1), 'step': np.zeros_like(z), 'square': 2 * z, 'none': np.ones_like(z)}[name]

zs = np.linspace(-4, 4, 41)
acts = {a: L(act(a, zs)) for a in ACTS}
assert np.allclose(act('sigmoid', zs), np.exp(zs) / (1 + np.exp(zs)))                      # slide 6, both forms
assert np.allclose(np.tanh(zs), (np.exp(2 * zs) - 1) / (np.exp(2 * zs) + 1))                 # slide 6, both forms
assert np.allclose(np.tanh(zs), 2 * act('sigmoid', 2 * zs) - 1)                              # "note the similar shapes"

# ------------------------------------------------------------------ the shallow network of UDL Fig. 3.3 (P3.8 gives the numbers)
phi = np.array([-.23, -1.3, 1.3, .66])
theta = np.array([[-.2, .4], [-.9, .9], [1.1, -.7]])
X = np.round(np.linspace(0, 2, 41), 10)
def shallow(x, a='relu', th=theta, ph=phi):
    z = th[:, :1] + th[:, 1:] * np.atleast_1d(x)
    h = act(a, z); w = ph[1:, None] * h
    return z, h, w, ph[0] + w.sum(0)
z, h, w, y = shallow(X)
joints = -theta[:, 0] / theta[:, 1]
assert np.allclose(joints, [.5, 1, 11 / 7])
edges = np.r_[0, np.sort(joints), 2]
mids = (edges[:-1] + edges[1:]) / 2
masks = (shallow(mids)[0] > 0).T.astype(int)
slopes = masks @ (theta[:, 1] * phi[1:])
inter = phi[0] + masks @ (theta[:, 0] * phi[1:])
assert np.array_equal(masks, [[0, 0, 1], [1, 0, 1], [1, 1, 1], [1, 1, 0]])                   # slide 19: shaded = 1 on, 2 off, 3 on
assert np.allclose(slopes, [-.462, -.982, .188, .65]) and np.allclose(inter, [.496, .756, -.414, -1.14])
assert np.isclose(slopes[2], slopes[0] + slopes[3])                                           # P3.9
for m, s, c in zip(mids, slopes, inter): assert np.isclose(shallow(m)[3][0], c + s * m)
by_act = {a: L(shallow(X, a)[3]) for a in ACTS}
# Linear activation collapses to a line (P3.1), square to a parabola (slide 5): check second differences.
for a, deg in [('none', 1), ('square', 2)]:
    yy = shallow(np.linspace(-3, 3, 13), a)[3]
    assert np.allclose(np.diff(yy, deg + 1), 0, atol=1e-9)
# Non-negative homogeneity (P3.5-3.6): scale unit 1's row by 2, divide phi_1 by 2.
th2 = theta.copy(); th2[0] *= 2; ph2 = phi.copy(); ph2[1] /= 2
assert np.allclose(shallow(X, 'relu', th2, ph2)[3], y)

# ------------------------------------------------------------------ backpropagation on one example (preview of lecture 13)
def grads(x, t, a='relu', th=theta, ph=phi):
    zz, hh, ww, yy = shallow(x, a, th, ph)
    zz, hh, yy = zz[:, 0], hh[:, 0], yy[0]
    dy = 2 * (yy - t)
    dphi = np.r_[dy, dy * hh]
    dh = dy * ph[1:]
    dz = dh * dact(a, zz)
    dth = np.c_[dz, dz * x]
    return dict(z=zz, h=hh, y=yy, loss=(yy - t) ** 2, dy=dy, dh=dh, dz=dz, dphi=dphi, dtheta=dth)
bx, bt = 1.25, .5
g = grads(bx, bt)
eps = 1e-6
for i in range(4):
    p = phi.copy(); p[i] += eps; q = phi.copy(); q[i] -= eps
    num = ((shallow(bx, 'relu', theta, p)[3][0] - bt) ** 2 - (shallow(bx, 'relu', theta, q)[3][0] - bt) ** 2) / 2 / eps
    assert abs(num - g['dphi'][i]) < 1e-6
for i, j in product(range(3), range(2)):
    p = theta.copy(); p[i, j] += eps; q = theta.copy(); q[i, j] -= eps
    num = ((shallow(bx, 'relu', p)[3][0] - bt) ** 2 - (shallow(bx, 'relu', q)[3][0] - bt) ** 2) / 2 / eps
    assert abs(num - g['dtheta'][i, j]) < 1e-6
alpha = .05
ph_new, th_new = phi - alpha * g['dphi'], theta - alpha * g['dtheta']
y_new = shallow(bx, 'relu', th_new, ph_new)[3][0]
assert abs(y_new - bt) < abs(g['y'] - bt)
backprop = dict(x=bx, t=bt, alpha=alpha, y=R(g['y']), loss=R(g['loss']), dy=R(g['dy']), dh=L(g['dh']), dz=L(g['dz']),
                dphi=L(g['dphi']), dtheta=[L(r) for r in g['dtheta']], y_after=R(y_new))

# ------------------------------------------------------------------ two outputs, shared joints (UDL Fig. 3.6, our parameters)
th4 = np.array([[-.35, 1], [1.1, -1], [-1.5, 1], [-1.8, 1]])
ph4 = np.array([[-.3, -.5, .6, 1.1, -.8], [.4, .8, -.3, -2.2, 2.3]])
def two_out(x):
    hh = np.maximum(th4[:, :1] + th4[:, 1:] * np.atleast_1d(x), 0)
    return ph4[:, :1] + ph4[:, 1:] @ hh
Y2 = two_out(X)
j4 = -th4[:, 0] / th4[:, 1]
for k in range(2):  # every joint is a slope change in both outputs (no zero weights here)
    for j in j4:
        a_, b_ = two_out(j - 1e-4)[k] - two_out(j - 2e-4)[k], two_out(j + 2e-4)[k] - two_out(j + 1e-4)[k]
        assert abs(a_ - b_) > 1e-6

# ------------------------------------------------------------------ two inputs: a 2-3-1 network and the 7 regions (UDL Fig. 3.8 style)
G = 25
gx = np.linspace(-.25, 1.25, G)
X1, X2 = np.meshgrid(gx, gx)                       # row = x2 index, col = x1 index
T3 = np.array([[-.2, .1, 1.], [-1.25, 1., 1.], [-.25, 1., -.12]])   # rows: theta_d0, theta_d1, theta_d2
P3 = np.array([.1, .9, -1.3, .7])
def plane(T, P, a='relu', x1=X1, x2=X2):
    zz = T[:, 0, None, None] + T[:, 1, None, None] * x1 + T[:, 2, None, None] * x2
    hh = act(a, zz)
    return zz, hh, P[0] + np.tensordot(P[1:], hh, 1)
fine = np.linspace(-.25, 1.25, 601)
F1, F2 = np.meshgrid(fine, fine)
pat = (plane(T3, P3, 'relu', F1, F2)[0] > 0)
codes = pat[0] * 4 + pat[1] * 2 + pat[2]
regions7 = sorted({int(c) for c in np.unique(codes)})
assert len(regions7) == 7 and 0b010 not in regions7      # 1 + 3 + 3 = 7 (Zaslavsky), 010 unrealizable here
cx, cy = .57, .52
assert (plane(T3, P3, "relu", np.array(cx), np.array(cy))[0] > 0).astype(int).ravel().tolist() == [1, 0, 1]
zaslavsky = lambda D, Di: sum(math.comb(D, j) for j in range(min(D, Di) + 1))
assert zaslavsky(3, 2) == 7 and zaslavsky(5, 2) == 16 and zaslavsky(3, 3) == 8               # P3.18, Fig. 3.10
assert zaslavsky(500, 100) > 10 ** 107                                                         # Fig. 3.9 caption
# Parameter counts (P3.11, 3.12, 3.17, Fig. 3.11)
pc = lambda Di, D, Do: (Di + 1) * D + (D + 1) * Do
assert pc(1, 3, 1) == 10 and pc(1, 4, 2) == 18 and pc(2, 3, 1) == 13 and pc(3, 3, 2) == 20 and pc(100, 500, 1) == 51001

# ------------------------------------------------------------------ XOR: two hidden ReLU units, trained by gradient descent (numpy)
rng = np.random.default_rng(640)
corners = np.array([[0, 0], [0, 1], [1, 0], [1, 1]], float)
labels = np.array([0, 1, 1, 0], float)
pts = np.concatenate([c + .09 * rng.standard_normal((15, 2)) for c in corners])
tgt = np.repeat(labels, 15)
def fit_xor(seed, steps=6000, lr=.05):
    r = np.random.default_rng(seed)
    W = r.normal(0, 1, (2, 2)); b = r.normal(0, .5, 2); v = r.normal(0, 1, 2); c = 0.
    for _ in range(steps):
        zz = pts @ W.T + b; hh = np.maximum(zz, 0); out = c + hh @ v
        d = 2 * (out - tgt) / len(tgt)
        gv = hh.T @ d; gc = d.sum(); dh = np.outer(d, v) * (zz > 0)
        W -= lr * dh.T @ pts; b -= lr * dh.sum(0); v -= lr * gv; c -= lr * gc
    out = c + np.maximum(pts @ W.T + b, 0) @ v
    return W, b, v, c, float(np.mean((out - tgt) ** 2)), float(np.mean((out > .5) == (tgt > .5)))
tries = [(s, *fit_xor(s)) for s in range(40)]
ok = [t for t in tries if t[6] == 1.0]
assert ok, 'no XOR run separated the data'
seed, W, b, v, c, mse, acc = min(ok, key=lambda t: t[5])
xor_success = len(ok)
TX = np.c_[b, W]                       # theta rows (bias, w1, w2)
PX = np.r_[c, v]
# the trained net solves the four corners exactly by the 0.5 threshold
corner_out = plane(TX, PX, 'relu', corners[:, 0], corners[:, 1])[2].ravel()
assert np.array_equal(corner_out > .5, labels > .5)
# With no activation the same network is an affine plane, and no plane gets all four corners right.
best_linear = 0
for ang in np.linspace(0, np.pi, 721):
    n = np.array([np.cos(ang), np.sin(ang)])
    proj = corners @ n
    for thr in np.r_[proj - 1e-6, proj + 1e-6]:
        for sgn in (1, -1):
            best_linear = max(best_linear, np.mean((sgn * (proj - thr) > 0) == (labels > .5)))
assert best_linear == .75
# least squares affine fit to the dataset: a flat-ish plane near 0.5
A = np.c_[np.ones(len(pts)), pts]
lin = np.linalg.lstsq(A, tgt, rcond=None)[0]
lin_acc = float(np.mean((A @ lin > .5) == (tgt > .5)))

# ------------------------------------------------------------------ universal approximation: chords with D ramps (UDL §3.2, Fig. 3.5)
f = lambda x: .8 * np.sin(3.3 * x + 1.4) + .15 * np.sin(7.5 * x)
XU = np.linspace(0, 2, 81)
def chord(D, x):
    """Shallow ReLU network with D hidden units that interpolates f at D+1 equal knots on [0, 2]."""
    k = np.linspace(0, 2, D + 1); s = np.diff(f(k)) / np.diff(k)
    th = np.c_[-k[:-1], np.ones(D)]                     # unit d: a[x - k_d], joint at k_d
    ph = np.r_[f(0), s[0], np.diff(s)]                  # first slope, then each change of slope
    hh = np.maximum(th[:, :1] + th[:, 1:] * x, 0)
    return ph[0] + ph[1:] @ hh, th, ph
for D in (3, 7, 20):
    yy, th_, ph_ = chord(D, np.linspace(0, 2, D + 1))
    assert np.allclose(yy, f(np.linspace(0, 2, D + 1)))   # passes through every knot
dense = np.linspace(0, 2, 4001)
ua_err = [R(np.max(np.abs(chord(D, dense)[0] - f(dense)))) for D in range(1, 41)]
assert all(ua_err[i + 1] <= ua_err[i] * 1.05 for i in range(10, 39)) and ua_err[-1] < .01

# ------------------------------------------------------------------ training not guaranteed (slide 30): gradient descent vs the construction
XT = np.linspace(0, 2, 41); YT = f(XT); DG = 10
def train(seed, steps=20000, lr=.02):
    r = np.random.default_rng(seed)
    th = np.c_[r.normal(0, 1, DG), r.normal(0, 1.5, DG)]; ph = np.r_[0, r.normal(0, .5, DG)]
    curve = []
    for s in range(steps + 1):
        zz = th[:, :1] + th[:, 1:] * XT; hh = np.maximum(zz, 0); out = ph[0] + ph[1:] @ hh
        loss = np.mean((out - YT) ** 2)
        if s % 400 == 0: curve.append(R(loss))
        if s == steps: break
        d = 2 * (out - YT) / len(XT)
        gph = np.r_[d.sum(), hh @ d]
        dz = np.outer(ph[1:], d) * (zz > 0)
        gth = np.c_[dz.sum(1), dz @ XT]
        ph -= lr * gph; th -= lr * gth
    dead = int(np.sum(np.all(th[:, :1] + th[:, 1:] * XT <= 0, axis=1)))
    return th, ph, float(loss), curve, dead
runs = []
for s in range(20):
    th_, ph_, loss_, curve_, dead_ = train(s)
    runs.append(dict(seed=s, theta=[L(r) for r in th_], phi=L(ph_), loss=R(loss_, 7), curve=curve_, dead=dead_))
chord_loss = float(np.mean((chord(DG, XT)[0] - YT) ** 2))
worse = sum(r['loss'] > chord_loss for r in runs)

# ------------------------------------------------------------------ deep: composing two networks (UDL §4.1, Fig. 4.1) and folding
XD = np.linspace(-1, 1, 121)
TA = np.array([[1., 1], [1 / 3, 1], [-1 / 3, 1]]); PA = np.array([-1., 3, -6, 6])        # first net: 3 alternating regions
TB = np.array([[1., 1], [.2, 1], [-.5, 1]]); PB = np.array([-.2, 2.0, -4.4, 4.8])         # second net on y in [-1, 1]
def net1(x, T, P, a='relu'):
    zz = T[:, :1] + T[:, 1:] * np.atleast_1d(x); hh = act(a, zz)
    return zz, hh, P[0] + P[1:] @ hh
_, hA, yA = net1(XD, TA, PA)
assert np.allclose(net1(np.array([-1, -1 / 3, 1 / 3, 1]), TA, PA)[2], [-1, 1, -1, 1])
zB, hB, yB = net1(yA, TB, PB)
def regions_1d(fun, lo, hi, n=40001):
    xx = np.linspace(lo, hi, n); yy = fun(xx)
    s = np.diff(yy) / np.diff(xx)
    change = np.abs(np.diff(s)) > 1e-6
    # a joint inside a segment bends two consecutive differences; count runs of changes as one joint
    runs_ = np.sum(change[1:] & ~change[:-1]) + int(change[0])
    return int(runs_) + 1
assert regions_1d(lambda x: net1(x, TA, PA)[2], -1, 1) == 3
assert regions_1d(lambda x: net1(x, TB, PB)[2], -1, 1) == 3
assert regions_1d(lambda x: net1(net1(x, TA, PA)[2], TB, PB)[2], -1, 1) == 9          # 3 copies x 3 pieces
# the same thing as a two-layer network: psi = outer product (Eq. 4.5-4.6)
psi0 = TB[:, 0] + TB[:, 1] * PA[0]
Psi = np.outer(TB[:, 1], PA[1:])
assert np.linalg.matrix_rank(Psi) == 1
h2 = np.maximum(psi0[:, None] + Psi @ hA, 0)
assert np.allclose(PB[0] + PB[1:] @ h2, yB)
# P4.8: joints 1/6, 2/6, 4/6, slopes 1, 1, -1, output weights (4, -12, 9, -6) oscillate 0-1-0-1-0; K compositions give 4^K
T8 = np.array([[-1 / 6, 1], [-2 / 6, 1], [4 / 6, -1]]); P8 = np.array([4., -12, 9, -6])
saw = lambda x: net1(x, T8, P8)[2]
assert np.allclose(saw(np.array([0, 1 / 6, 2 / 6, 4 / 6, 1])), [0, 1, 0, 1, 0])
def sawK(x, K):
    for _ in range(K): x = saw(x)
    return x
saw_regions = [regions_1d(lambda x: sawK(x, K), 0, 1, 200001) for K in (1, 2, 3)]
assert saw_regions == [4, 16, 64]
XS = np.linspace(0, 1, 257)
saw_curves = {K: L(sawK(XS, K), 5) for K in (1, 2, 3)}
# Regions per parameter (§4.5.2, P4.10-4.11, Fig. 4.7)
shallow_p = lambda D: 3 * D + 1
deep_p = lambda K, D: 3 * D + 1 + (K - 1) * D * (D + 1)
assert shallow_p(95) == 286 == deep_p(10, 5) and 95 + 1 == 96 and 6 ** 10 == 60466176
assert deep_p(5, 10) == 471 and 11 ** 5 == 161051
def exact_nr(D, Di, K): return (D // Di + 1) ** (Di * (K - 1)) * sum(math.comb(D, j) for j in range(Di + 1))
assert deep_p(5, 50) - 3 * 50 - 1 + (10 + 1) * 50 + 51 - 50 - 1 >= 0  # (shape check only)
assert exact_nr(50, 10, 5) > 10 ** 40 and (10 + 1) * 50 + 4 * 50 * 51 + 51 == 10801          # Fig. 4.7b caption
# Fig. 4.6 shapes: 3 -> 4 -> 2 -> 3 -> 2 has 43 parameters; P4.4: 5 -> 20 -> 10 -> 7 -> 4 has 439
dims = lambda ds: sum(ds[i + 1] * ds[i] + ds[i + 1] for i in range(len(ds) - 1))
assert dims([3, 4, 2, 3, 2]) == 43 and dims([5, 20, 10, 7, 4]) == 439

data = dict(
    acts=dict(names=ACTS, z=L(zs), values=acts),
    shallow=dict(x=L(X), theta=[L(r) for r in theta], phi=L(phi), z=[L(r) for r in z], h=[L(r) for r in h],
                 w=[L(r) for r in w], y=L(y), joints=L(joints), masks=masks.tolist(), slopes=L(slopes), intercepts=L(inter),
                 by_act=by_act),
    backprop=backprop,
    two_out=dict(theta=[L(r) for r in th4], phi=[L(r) for r in ph4], y=[L(r) for r in Y2], joints=L(j4)),
    plane=dict(grid=L(gx), theta=[L(r) for r in T3], phi=L(P3), y=L(plane(T3, P3)[2]), regions=regions7, center=[cx, cy]),
    xor=dict(points=[L(p) for p in pts], target=L(tgt), theta=[L(r) for r in TX], phi=L(PX), seed=seed, mse=R(mse),
             successes=xor_success, tries=len(tries), best_linear=best_linear, lstsq=L(lin), lstsq_acc=R(lin_acc),
             y=L(plane(TX, PX)[2])),
    ua=dict(x=L(XU), target=L(f(XU)), err=ua_err, formula='0.8 sin(3.3x + 1.4) + 0.15 sin(7.5x)'),
    gd=dict(D=DG, x=L(XT), y=L(YT), runs=runs, chord_loss=R(chord_loss, 7), worse=worse, lr=.02, steps=20000, every=400),
    deep=dict(x=L(XD), TA=[L(r) for r in TA], PA=L(PA), TB=[L(r) for r in TB], PB=L(PB), y1=L(yA), y2=L(yB),
              psi0=L(psi0), Psi=[L(r) for r in Psi], saw=saw_curves, saw_regions=saw_regions),
)
OUT.write_text(json.dumps(data, separators=(',', ':')))
print('wrote', OUT, f'{OUT.stat().st_size/1024:.0f} KB')
print('xor seed', seed, 'mse', round(mse, 4), 'successes', xor_success, '/', len(tries), 'lstsq acc', lin_acc)
print('gd final losses', sorted(round(r['loss'], 5) for r in runs), 'chord', round(chord_loss, 6), 'worse', worse,
      'dead units', [r['dead'] for r in runs])
print('ua err D=3,5,10,20,40', [ua_err[i - 1] for i in (3, 5, 10, 20, 40)])
print('backprop', backprop)
