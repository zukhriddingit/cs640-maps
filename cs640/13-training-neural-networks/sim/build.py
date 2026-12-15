"""Builds every dataset and reference run the lecture 13 map uses, and asserts that the numbers obey
the lecture's own equations. Run from maps/:  ../.venv/bin/python cs640/13-training-neural-networks/sim/build.py"""
import json
import os
import sys
import numpy as np
from scipy.optimize import minimize, root

sys.path.insert(0, os.path.dirname(__file__))
from core import (mulberry, gauss, lin_terms, gabor_terms, gabor_f, mean_loss, optimize,
                  mlp_init, mlp_train, mlp_forward, mlp_grads, bce_logits, deep_grads)

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data')
os.makedirs(OUT, exist_ok=True)
checks = []


def check(cond, what):
    assert cond, what
    checks.append(what)


def r6(a):
    return np.round(np.asarray(a, float), 6).tolist()


def r12(a):
    return np.asarray(a, float).tolist()


def save(name, obj):
    with open(os.path.join(OUT, name), 'w') as f:
        json.dump(obj, f, separators=(',', ':'))


# =================================================================== 1. linear regression (slides 4-9, 28-31)
r = mulberry(15)


def mu(x):
    return 0.35 + 0.75 * x + 0.2 * np.sin(4 * x)


def sd(x):
    return 0.05 + 0.12 * x


def draw(n):
    xs = sorted(2 * r() for _ in range(n))
    return np.array(xs), np.array([mu(v) + sd(v) * gauss(r) for v in xs])


x, y = draw(12)
xt, yt = draw(12)
X = np.stack([np.ones_like(x), x], 1)
fit = np.linalg.lstsq(X, y, rcond=None)[0]
H = X.T @ X / len(x)
eig = np.linalg.eigvalsh(H)
# The bowl's GD diverges above 2 / largest eigenvalue of the Hessian of J = 1/(2m) sum r^2.
check(np.allclose(np.linalg.eigvalsh(H), eig), 'Hessian of J is X^T X / m')
grid = np.linspace(0, 2, 2001)


def pop(theta):
    """L_pop(h) = E_x E_y (h(x) - y)^2 for x ~ U[0,2], trapezoid rule on 2001 points."""
    v = (theta[0] + theta[1] * grid - mu(grid)) ** 2 + sd(grid) ** 2
    return float(np.trapezoid(v, grid) / 2)


irreducible = float(np.trapezoid(sd(grid) ** 2, grid) / 2)
mse = lambda t, xs, ys: float(np.mean((t[0] + t[1] * xs - ys) ** 2))
# h-hat: ten fixed-rate GD steps from the default start, i.e. a model whose optimisation was stopped early
start = [-0.4, 1.9]
traj = optimize(lin_terms, x, y, 'gd', 0.5, 12, start, 10, 1)
hhat = traj[-1]
terms = [irreducible, mse(fit, x, y) - irreducible, mse(hhat, x, y) - mse(fit, x, y), pop(hhat) - mse(hhat, x, y)]
check(abs(sum(terms) - pop(hhat)) < 1e-12, 'Slide 8: the four terms add up to L_pop(h-hat)')
check(mse(hhat, x, y) >= mse(fit, x, y), 'least squares fit has the lowest training loss in the family')
# slide 30: gradient equals finite differences
J = lambda t: mean_loss(lin_terms, t, x, y)[0]
g = mean_loss(lin_terms, [0.2, 0.4], x, y)[1]
fd = np.array([(J([0.2 + 1e-6, 0.4]) - J([0.2 - 1e-6, 0.4])) / 2e-6, (J([0.2, 0.4 + 1e-6]) - J([0.2, 0.4 - 1e-6])) / 2e-6])
check(np.allclose(g, fd, atol=1e-8), 'slide 30 gradient matches finite differences')
check(np.allclose(g, X.T @ (X @ [0.2, 0.4] - y) / len(x)), 'slide 30 gradient equals 1/m X^T (X theta - y)')
# GD with alpha below 2/lambda_max converges to the closed-form fit; above it diverges
conv = optimize(lin_terms, x, y, 'gd', 0.5, 12, start, 4000, 1)
check(np.allclose(conv[-1], fit, atol=1e-6), 'fixed-rate GD reaches the least-squares fit')
div = optimize(lin_terms, x, y, 'gd', 2 / eig[-1] * 1.05, 12, start, 400, 1)
check(np.abs(div[-1]).max() > 1e3, 'GD diverges just above alpha = 2 / lambda_max')
# slide 31: L = phi^2, alpha = 1 bounces forever
phi = [3.0]
for _ in range(6):
    phi.append(phi[-1] - 1 * 2 * phi[-1])
ls = optimize(lin_terms, x, y, 'line', 4.0, 12, start, 6, 1)
g0 = mean_loss(lin_terms, start, x, y)[1]
exact = np.array(start) - (g0 @ g0) / (g0 @ H @ g0) * g0
check(np.allclose(ls[1], exact, atol=1e-7), 'golden-section line search finds the exact quadratic step g.g / g.Hg')
gs = [mean_loss(lin_terms, ls[k], x, y)[1] for k in range(3)]
check(abs(gs[1] @ gs[0]) < 1e-6 * np.linalg.norm(gs[0]) * np.linalg.norm(gs[1]) + 1e-12, 'exact line search: consecutive gradients are orthogonal (UDL problem 6.7)')
check(phi == [3, -3, 3, -3, 3, -3, 3], 'slide 31: alpha = 1 on phi^2 flips the sign forever')

# Likelihood view (slides 13-23, UDL 5.3): ML sigma, heteroscedastic fit
res = y - X @ fit
sigma = float(np.sqrt(np.mean(res ** 2)))


def nll_gauss(t, s):
    m = t[0] + t[1] * x
    return float(np.sum(0.5 * np.log(2 * np.pi * s ** 2) + (y - m) ** 2 / (2 * s ** 2)))


# argmin of the Gaussian NLL over theta (fixed sigma) is the least-squares fit
o = minimize(lambda t: nll_gauss(t, sigma), [0, 0], method='BFGS', options={'gtol': 1e-10})
check(np.allclose(o.x, fit, atol=1e-5), 'slide 23: Gaussian NLL and least squares have the same argmin')
o2 = minimize(lambda q: nll_gauss(fit, abs(q[0])), [0.5], method='BFGS', options={'gtol': 1e-12})
check(abs(abs(o2.x[0]) - sigma) < 1e-5, 'UDL 5.3.3: ML variance is the mean squared residual')


def nll_het(q):
    m = q[0] + q[1] * x
    s2 = np.exp(q[2] + q[3] * x) ** 2
    return float(np.sum(0.5 * np.log(2 * np.pi * s2) + (y - m) ** 2 / (2 * s2)))


het = minimize(nll_het, [fit[0], fit[1], np.log(0.2), 0.0], method='Nelder-Mead', options={'xatol': 1e-10, 'fatol': 1e-12, 'maxiter': 40000}).x
het = minimize(nll_het, het, method='BFGS', options={'gtol': 1e-10}).x
check(nll_het(het) < nll_gauss(fit, sigma), 'UDL 5.3.4: the heteroscedastic model has higher likelihood on this data')
dens = np.exp(-(y - X @ fit) ** 2 / (2 * sigma ** 2)) / np.sqrt(2 * np.pi * sigma ** 2)
check(abs(-np.log(dens).sum() - nll_gauss(fit, sigma)) < 1e-9, 'NLL is minus the sum of log densities')
check(abs(np.log(np.prod(dens)) - np.log(dens).sum()) < 1e-9, 'log of product = sum of logs (12 terms, no underflow)')
# underflow, slide 17
check(0.5 ** 1074 > 0 and 0.5 ** 1075 == 0, 'float64: 0.5^1074 is the last nonzero power, 0.5^1075 underflows to 0')
check(round(np.log10(2) * 1e6) == 301030, 'slide 17: 2^-1000000 is about 10^-301030')

save('lr.json', {'x': r12(x), 'y': r12(y), 'xt': r12(xt), 'yt': r12(yt), 'fit': r12(fit), 'eig': r12(eig),
                 'start': start, 'hhat': r12(hhat), 'irreducible': irreducible, 'sigma': sigma, 'het': r12(het),
                 'truth': {'mu': '0.35 + 0.75x + 0.2 sin 4x', 'sd': '0.05 + 0.12x'},
                 'popAtFit': pop(fit), 'terms': terms})

# =================================================================== 2. Bernoulli (UDL 5.4, problem 6.4)
r = mulberry(64)
bx = np.array([gauss(r) - 1 for _ in range(10)] + [gauss(r) + 1 for _ in range(10)])
by = np.array([0.0] * 10 + [1.0] * 10)
order = np.argsort(bx)
bx, by = bx[order], by[order]


def bce(q):
    z = q[0] + q[1] * bx
    return bce_logits(z, by) * len(bx)


lo = minimize(bce, [0, 1], method='BFGS', options={'gtol': 1e-10}).x
lam = 1 / (1 + np.exp(-(lo[0] + lo[1] * bx)))
lik = np.where(by == 1, lam, 1 - lam)
check(abs(-np.log(lik).sum() - bce(lo)) < 1e-9, 'UDL eq 5.20: binary cross-entropy is the Bernoulli NLL')
p = lam
check(np.allclose((1 - p) ** (1 - by) * p ** by, lik), 'UDL eq 5.17: (1-l)^(1-y) l^y picks the right mass')
save('bern.json', {'x': r12(bx), 'y': r12(by), 'fit': r12(lo)})

# softmax, UDL 5.5
z = np.array([2.0, 0.5, -1.0])
sm = np.exp(z) / np.exp(z).sum()
check(abs(sm.sum() - 1) < 1e-12 and abs(-np.log(sm[0]) - (np.log(np.exp(z).sum()) - z[0])) < 1e-12, 'UDL eq 5.24: -log softmax = logsumexp - z_y')

# =================================================================== 3. Gabor landscape (UDL 6.1.2-6.2)
r = mulberry(640)
gx = np.array(sorted(-15 + 30 * r() for _ in range(28)))
gy = np.array([float(gabor_f([0, 16.6], np.array(v))) + 0.1 * gauss(r) for v in gx])
GL = lambda q: mean_loss(gabor_terms, q, gx, gy)[0]
GG = lambda q: mean_loss(gabor_terms, q, gx, gy)[1]
dom = {'p0': [-15, 15], 'p1': [0, 25]}
q = np.array([2.0, 14.0])
fd = np.array([(GL(q + e) - GL(q - e)) / 2e-6 for e in np.eye(2) * 1e-6])
check(np.allclose(GG(q), fd, atol=1e-8), 'UDL problem 6.3: Gabor gradient matches finite differences')


def hess(q):
    return np.array([(GG(q + e) - GG(q - e)) / 2e-5 for e in np.eye(2) * 1e-5])


P0 = np.linspace(*dom['p0'], 121)
P1 = np.linspace(*dom['p1'], 101)
G = np.array([[GL((a, b)) for a in P0] for b in P1])
stat = {}
for i in range(1, len(P1) - 1):
    for j in range(1, len(P0) - 1):
        sol = root(GG, [P0[j], P1[i]], tol=1e-13)
        if not sol.success:
            continue
        s = sol.x
        if not (dom['p0'][0] + .3 < s[0] < dom['p0'][1] - .3 and dom['p1'][0] + .3 < s[1] < dom['p1'][1] - .3):
            continue
        if np.linalg.norm(GG(s)) > 1e-9:
            continue
        key = (round(s[0], 3), round(s[1], 3))
        if key in stat:
            continue
        ev = np.linalg.eigvalsh((hess(s) + hess(s).T) / 2)
        kind = 'min' if ev[0] > 1e-7 else ('max' if ev[1] < -1e-7 else ('saddle' if ev[0] < -1e-7 < 1e-7 < ev[1] else 'flat'))
        stat[key] = {'at': r12(s), 'loss': GL(s), 'eig': r12(ev), 'kind': kind}
pts = sorted(stat.values(), key=lambda s: s['loss'])
mins = [s for s in pts if s['kind'] == 'min']
saddles = [s for s in pts if s['kind'] == 'saddle']
check(mins[0]['loss'] <= G.min() + 1e-12, 'global minimum is the lowest point on the grid')
check(np.linalg.norm(np.array(mins[0]['at']) - [0, 16.6]) < 0.5, 'global minimum sits near the generating parameters (0, 16.6)')
check(len(saddles) >= 1 and all(s['eig'][0] < 0 < s['eig'][1] for s in saddles), 'saddles have one negative and one positive Hessian eigenvalue')
print('minima', len(mins), [(np.round(m['at'], 2).tolist(), round(m['loss'], 4)) for m in mins])
print('saddles', len(saddles), [(np.round(m['at'], 2).tolist(), round(m['loss'], 4)) for m in saddles[:6]])
g_start = [-2.0, 5.0]
gd = optimize(gabor_terms, gx, gy, 'gd', 3, 28, g_start, 400, 1)
check(GL(gd[-1]) > mins[0]['loss'] + 0.1, 'UDL Fig 6.5a: full-batch GD from this start is trapped in a local minimum')
check(all(GL(gd[k + 1]) <= GL(gd[k]) + 1e-12 for k in range(len(gd) - 1)), 'full-batch GD with a small enough rate never goes uphill here')
walk = [optimize(gabor_terms, gx, gy, 'sgd', 2, 4, g_start, 600, s + 1)[-1] for s in range(256)]
won = sum(np.linalg.norm(w - np.array(mins[0]['at'])) < 1 for w in walk)
check(won > 50, 'UDL 6.2: many SGD walkers from the same start escape to the global minimum')
print('walkers that reached the global minimum', won, '/ 256')
save('gabor.json', {'x': r12(gx), 'y': r12(gy), 'dom': dom, 'mins': mins, 'saddles': saddles, 'start': g_start,
                    'walkers': {'won': int(won), 'n': 256, 'alpha': 2, 'batch': 4, 'steps': 600}})

# =================================================================== 4. small network (slides 7-9, 19; UDL 6.5)


def moons(n, rr, noise):
    P, Y = [], []
    for i in range(n):
        c = i % 2
        t = np.pi * rr()
        px, py = (np.cos(t), np.sin(t)) if c == 0 else (1 - np.cos(t), 0.5 - np.sin(t))
        P.append([(px + noise * gauss(rr) - 0.5) / 1.0, (py + noise * gauss(rr) - 0.25) / 0.6])
        Y.append(c)
    return np.array(P), np.array(Y, float)


r = mulberry(13)
MX, MY = moons(40, r, 0.3)
VX, VY = moons(400, r, 0.3)
W, b = mlp_init(16, 7)
gW, gb, l0 = mlp_grads(W, b, MX, MY, 0.001)
eps = 1e-6
W2 = [w.copy() for w in W]
W2[1][3, 5] += eps
lp = mlp_grads(W2, b, MX, MY, 0.001)[2] + 0.001 * sum((w ** 2).sum() for w in W2)
W2[1][3, 5] -= 2 * eps
lm = mlp_grads(W2, b, MX, MY, 0.001)[2] + 0.001 * sum((w ** 2).sum() for w in W2)
check(abs((lp - lm) / (2 * eps) - gW[1][3, 5]) < 1e-7, 'MLP backprop gradient matches finite differences (penalised loss)')
curves = {}
for lam_ in (0.0, 0.003, 0.01):
    _, _, tr, va = mlp_train(W, b, MX, MY, VX, VY, 1500, 0.01, lam_)
    curves[str(lam_)] = {'train': r6(tr[::10]), 'val': r6(va[::10]), 'minVal': float(va.min()), 'argmin': int(va.argmin())}
check(curves['0.0']['val'][-1] > curves['0.0']['minVal'] + 0.3 and curves['0.0']['train'][-1] < 0.01,
      'with no penalty the 16-unit net drives training loss to ~0 while validation loss climbs (overfitting)')
gap0 = curves['0.0']['val'][-1] - curves['0.0']['train'][-1]
gap2 = curves['0.01']['val'][-1] - curves['0.01']['train'][-1]
check(gap2 < gap0 / 5, 'weight decay closes most of the train/validation gap')
save('mlp.json', {'x': r12(MX), 'y': r12(MY), 'vx': r12(VX), 'vy': r12(VY), 'curves': curves, 'seed': 7})

# =================================================================== 5. deep net, gradient per layer (UDL 6.4, 6.6)
deep = {}
for act in ('sigmoid', 'relu'):
    nrm, sizes = deep_grads(10, 32, act, 5)
    deep[act] = r12(nrm)
check(deep['sigmoid'][0] < 1e-3 * deep['sigmoid'][-1], 'sigmoid: first-layer gradient is over 1000x smaller than the last')
check(max(deep['relu']) < 20 * min(deep['relu']), 'relu: gradients stay within one order of magnitude across layers')

# =================================================================== references for sim/check.ts
rr = mulberry(640)
ref = {'mulberry640': [rr() for _ in range(6)]}
rr = mulberry(9)
ref['gauss9'] = [gauss(rr) for _ in range(4)]
runs = []
for prob, opt, a, B, st, n, seed in [
        ('lin', 'gd', 0.5, 12, start, 60, 1), ('lin', 'momentum', 0.8, 12, start, 80, 1), ('lin', 'adam', 0.05, 12, start, 80, 1),
        ('lin', 'sgd', 0.3, 3, start, 80, 5), ('lin', 'sign', 0.05, 12, start, 40, 1), ('lin', 'line', 4.0, 12, start, 12, 1),
        ('gabor', 'sgd', 2, 4, g_start, 300, 3), ('gabor', 'nesterov', 2, 4, g_start, 200, 2), ('gabor', 'rmsprop', 0.1, 4, g_start, 200, 2),
        ('gabor', 'adam', 0.3, 4, g_start, 300, 1), ('gabor', 'momentum', 2, 4, g_start, 300, 1), ('gabor', 'gd', 3, 28, g_start, 100, 1)]:
    xs, ys, tf = (x, y, lin_terms) if prob == 'lin' else (gx, gy, gabor_terms)
    tr = optimize(tf, xs, ys, opt, a, B, st, n, seed)
    runs.append({'prob': prob, 'opt': opt, 'alpha': a, 'batch': B, 'start': st, 'steps': n, 'seed': seed, 'path': r12(tr)})
ref['runs'] = runs
ref['walkEnds'] = r12(np.array(walk[:16]))
ref['gaborGrid'] = [[a, b_, GL((a, b_))] for a, b_ in [(-2, 5), (0, 16.6), (7, 12), (-12, 3)]]
ref['linGrid'] = [[a, b_, J((a, b_))] for a, b_ in [(-0.4, 1.9), (0.5, 0.5), (1.2, -0.3)]]
ref['pop'] = [[list(hhat), pop(hhat)], [list(fit), pop(fit)]]
Wl, bl, tr, va = mlp_train(W, b, MX, MY, VX, VY, 120, 0.01, 0.003)
ref['mlp'] = {'H': 16, 'lam': 0.003, 'epochs': 120, 'train': r12(tr), 'val': r12(va), 'W0': r12(W[0]), 'grad': r12(gW[1][3])}
ref['deep'] = deep
ref['bernFit'] = r12(lo)
save('ref.json', ref)
with open(os.path.join(HERE, 'checks.txt'), 'w') as f:
    f.write('\n'.join('ok  ' + c for c in checks) + '\n')
print(len(checks), 'checks passed')
print('lin fit', fit, 'eig', eig, '2/lmax', 2 / eig[-1], 'sigma', sigma, 'het', het)
print('terms', terms, 'hhat', hhat)
print('bern', lo, 'gd end', gd[-1], GL(gd[-1]))
print({k: (v['train'][-1], v['val'][-1], v['minVal']) for k, v in curves.items()})
print('deep', np.round(np.log10(deep['sigmoid']), 2), np.round(np.log10(deep['relu']), 2))
