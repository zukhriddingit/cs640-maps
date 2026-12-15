# Reference simulations for map 10 (policy gradients). Run from maps/:
#   ../.venv/bin/python cs640/10-policy-gradients/sim/corridor.py
# Writes data/reference.json and asserts that every number obeys the chapter's equations.
import json, math
from pathlib import Path
import numpy as np

OUT = Path(__file__).resolve().parent.parent / 'data'
OUT.mkdir(exist_ok=True)
ref = {}

# ---------------------------------------------------------------- Example 13.1, short corridor
# cells 0 (start S), 1 (switched), 2, goal 3. Reward -1 per step, gamma = 1.
def step(s, right):
    move = (1 if right else -1) * (-1 if s == 1 else 1)
    return max(0, s + move)

def P(p):
    # transition matrix among nonterminal cells under Pr(right) = p
    T = np.zeros((3, 3))
    for s in range(3):
        for a, pa in ((1, p), (0, 1 - p)):
            n = step(s, a)
            if n < 3: T[s, n] += pa
    return T

def exact(p):
    T = P(p)
    eta = np.linalg.solve(np.eye(3) - T.T, [1, 0, 0])        # expected visits per episode
    v = np.linalg.solve(np.eye(3) - T, -np.ones(3))            # v_pi(s)
    q = np.zeros((3, 2))                                       # q[s, a], a = 0 left, 1 right
    for s in range(3):
        for a in (0, 1):
            n = step(s, a)
            q[s, a] = -1 + (v[n] if n < 3 else 0)
    return eta, v, q

def J(p): return exact(p)[1][0]
ps = np.linspace(.01, .99, 99)
for p in ps:
    assert abs(J(p) + (4 - 2 * p) / (p * (1 - p))) < 1e-9
best = 2 - math.sqrt(2)
assert abs(J(best) + 11.656854249492) < 1e-9
for p in (best - 1e-4, best + 1e-4): assert J(p) < J(best)
ref['corridor'] = {'best': best, 'Jbest': J(best), 'J05': J(.05), 'J95': J(.95)}
assert round(J(.05), 3) == -82.105 and round(J(.95), 3) == -44.211

# policy gradient theorem in u = theta_R - theta_L, p = sigmoid(u): dp/du = p(1-p)
def grad_theorem(p):
    eta, v, q = exact(p)
    dpi = np.array([-p * (1 - p), p * (1 - p)])               # d pi(left)/du, d pi(right)/du
    per_state = eta * (q @ dpi)
    return per_state.sum(), per_state, eta

for p in (.05, .2, best, .8, .95):
    g, per, eta = grad_theorem(p)
    h = 1e-6
    fd = (J(p + h) - J(p - h)) / (2 * h) * p * (1 - p)
    assert abs(g - fd) < 1e-5 * max(1, abs(fd)), (p, g, fd)
    assert abs(eta.sum() + J(p)) < 1e-9                         # sum of visits = mean episode length = -J
ref['theorem'] = [{'p': p, 'grad': grad_theorem(p)[0], 'perState': list(grad_theorem(p)[1]), 'eta': list(grad_theorem(p)[2])} for p in (.05, best, .8)]

rng = np.random.default_rng(10)
def episode(p, cap=100000):
    s, tr = 0, []
    while s < 3 and len(tr) < cap:
        a = int(rng.random() < p)
        n = step(s, a)
        tr.append((s, a, n))
        s = n
    return tr

def estimators(p, N, b, vtrue):
    out = np.zeros((N, 4))
    for i in range(N):
        tr = episode(p)
        T = len(tr)
        g0 = g1 = g2 = g3 = 0.0
        for t, (s, a, n) in enumerate(tr):
            G = -(T - t)
            e = a - p                                          # d ln pi(a) / du
            g0 += G * e
            g1 += (G - b) * e
            vn = vtrue[n] if n < 3 else 0.0
            g2 += (-1 + vn - vtrue[s]) * e                     # sighted critic, true v
            blind = b if n < 3 else 0.0                        # blind critic: one number for every cell
            g3 += (-1 + blind - b) * e
        out[i] = g0, g1, g2, g3
    return out

checks = []
for p in (.1, .3, best):
    eta, v, q = exact(p)
    b = v[0]
    est = estimators(p, 40000, b, v)
    g = grad_theorem(p)[0]
    m, sd = est.mean(0), est.std(0)
    se = sd / math.sqrt(len(est))
    # REINFORCE, baseline and sighted actor-critic are unbiased; the blind critic is not
    for k in (0, 1, 2): assert abs(m[k] - g) < 4.5 * se[k], (p, k, m[k], g, se[k])
    assert sd[1] < sd[0] and sd[2] < sd[1]
    checks.append({'p': p, 'grad': g, 'mean': list(m), 'sd': list(sd)})
    print('estimators p=%.3f  true %.4f  mean %s  sd %s' % (p, g, np.round(m, 3), np.round(sd, 2)))
ref['estimators'] = checks

# ---------------------------------------------------------------- learning runs (Figures 13.1, 13.2)
def sig(u): return 1 / (1 + math.exp(-u))
UMAX = 6.0          # u is kept in [-6, 6] (Pr(right) in [.0025, .9975]) so a diverging run stays finite
U0 = -math.log(19)   # theta = (0, ln 19): Pr(right) = .05, where epsilon-greedy-left sits

def learn(method, alpha, alpha_w, runs, episodes, seed):
    # theta = (theta_R, theta_L) with one-hot action features; only u = theta_R - theta_L matters,
    # and each update adds alpha*d*grad ln pi to theta, which changes u by 2*alpha*d*(a - p).
    r = np.random.default_rng(seed)
    Js = np.zeros((runs, episodes))
    for k in range(runs):
        u = U0; w = 0.0; wv = [0.0, 0.0, 0.0]
        for ep in range(episodes):
            Js[k, ep] = J(sig(u))
            s = 0; tr = []
            rand = r.random(3000)
            while s < 3 and len(tr) < 3000:
                p = sig(u)
                a = int(rand[len(tr)] < p)
                n = step(s, a)
                if method in ('ac', 'acBlind'):
                    vs = wv[s] if method == 'ac' else w
                    vn = 0.0 if n == 3 else (wv[n] if method == 'ac' else w)
                    d = -1 + vn - vs
                    if method == 'ac': wv[s] += alpha_w * d
                    else: w += alpha_w * d
                    u = max(-UMAX, min(UMAX, u + 2 * alpha * d * (a - p)))
                tr.append(a)
                s = n
            if method in ('reinforce', 'baseline'):
                T = len(tr)
                for t, a in enumerate(tr):
                    p = sig(u)
                    d = -(T - t) - (w if method == 'baseline' else 0)
                    if method == 'baseline': w += alpha_w * d
                    u = max(-UMAX, min(UMAX, u + 2 * alpha * d * (a - p)))
    return Js

runs = {}
for name, method, a, aw in [('r12', 'reinforce', 2**-12, 0), ('r13', 'reinforce', 2**-13, 0), ('r14', 'reinforce', 2**-14, 0),
                            ('base', 'baseline', 2**-9, 2**-6), ('ac', 'ac', 2**-9, 2**-6), ('acBlind', 'acBlind', 2**-9, 2**-6)]:
    Js = learn(method, a, aw, 40, 1000, 7)
    runs[name] = {'first': float(Js[:, 0].mean()), 'at100': float(Js[:, 99].mean()), 'last100': float(Js[:, -100:].mean()),
                  'sdLast': float(Js[:, -1].std())}
    print(name, runs[name])
ref['runs'] = runs

# ---------------------------------------------------------------- Gaussian policy (section 13.7)
A_STAR, WIDTH = 1.5, 0.6     # reward r(a) = exp(-(a - a*)^2 / (2 width^2))
def JG(mu, sigma):
    s2 = WIDTH**2 + sigma**2
    return WIDTH / math.sqrt(s2) * math.exp(-(mu - A_STAR)**2 / (2 * s2))
for mu, ts in ((-1.0, 0.0), (0.5, -0.5), (1.4, -1.5)):
    sigma = math.exp(ts)
    a = rng.normal(mu, sigma, 400000)
    r = np.exp(-(a - A_STAR)**2 / (2 * WIDTH**2))
    assert abs(r.mean() - JG(mu, sigma)) < 4e-3
    gm = (r * (a - mu) / sigma**2).mean()
    gs = (r * ((a - mu)**2 / sigma**2 - 1)).mean()
    h = 1e-5
    fm = (JG(mu + h, sigma) - JG(mu - h, sigma)) / (2 * h)
    fs = (JG(mu, math.exp(ts + h)) - JG(mu, math.exp(ts - h))) / (2 * h)
    assert abs(gm - fm) < .02 and abs(gs - fs) < .02, (gm, fm, gs, fs)
ref['gauss'] = {'aStar': A_STAR, 'width': WIDTH}

# ---------------------------------------------------------------- maximization bias (slides 33-34)
K, n, trials = 8, 5, 200000
est = rng.normal(0, 1, (trials, 2, K, n)).mean(-1)        # two independent sets of sample means, true value 0
single = est[:, 0].max(-1)
pick = est[:, 0].argmax(-1)
double = est[np.arange(trials), 1, pick]
print('max bias single %.4f double %.4f' % (single.mean(), double.mean()))
assert single.mean() > .5 and abs(double.mean()) < .01
ref['maxbias'] = {'K': K, 'n': n, 'single': float(single.mean()), 'double': float(double.mean())}

# ---------------------------------------------------------------- tabular Q* for the sighted corridor (DQN zone)
Q = np.zeros((3, 2))
for _ in range(200):
    for s in range(3):
        for a in (0, 1):
            n = step(s, a)
            Q[s, a] = -1 + (Q[n].max() if n < 3 else 0)
assert np.allclose(Q, [[-4, -3], [-2, -4], [-3, -1]]), Q
ref['qstar'] = Q.tolist()

(OUT / 'reference.json').write_text(json.dumps(ref, indent=1))
print('wrote', OUT / 'reference.json')
