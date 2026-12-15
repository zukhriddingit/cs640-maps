"""Reference computations for the CS640 lecture 06 map (Markov decision processes).

Run from maps/:  ../.venv/bin/python cs640/06-markov-decision-processes/sim/mdp.py
Writes data/reference.json and sim/checks.txt. The browser recomputes the same numbers live in
src/model.ts; sim/check.ts compares the two (same seeded generator, same loop order).

Every quantity is asserted against the lecture's own equations (slides 11-31) or against the
numbers Sutton & Barto print in chapter 3 (Ex. 3.8, 3.9, Fig. 3.2, Fig. 3.5).
"""
import json, itertools, math
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'data' / 'reference.json'
M = 0xFFFFFFFF
log = []
def say(*a):
    s = ' '.join(str(x) for x in a); log.append(s); print(s)

# ---------------------------------------------------------------- seeded generator (mulberry32)
def mulberry32(seed):
    a = seed & M
    def rnd():
        nonlocal a
        a = (a + 0x6D2B79F5) & M
        t = ((a ^ (a >> 15)) * (1 | a)) & M
        t = ((t + (((t ^ (t >> 7)) * (61 | t)) & M)) & M) ^ t
        return ((t ^ (t >> 14)) & M) / 4294967296
    return rnd

# ---------------------------------------------------------------- the three islands (same as the film)
NAMES = ['Beacon', 'Grove', 'Cinder']
ACTIONS = ['drift', 'steer']
P = [  # P[a][i][j] = Pr[S_{t+1}=j | S_t=i, A_t=a]
    [[.1, .7, .2], [.2, .3, .5], [.6, .2, .2]],
    [[.1, .1, .8], [.1, .8, .1], [.05, .9, .05]],
]
R = [[1., 5., -2.], [2., 3., -3.]]  # R[a][s] = E[R_{t+1} | S_t=s, A_t=a]
GAMMA = .8
n = 3

def solve(Pm, Rv, g):
    Pm = np.array(Pm, float); Rv = np.array(Rv, float)
    assert np.allclose(Pm.sum(1), 1) and Pm.min() >= 0
    return np.linalg.solve(np.eye(len(Rv)) - g * Pm, Rv)

def induced(pi):
    """pi[s] = probability of steer. Returns P_pi, R_pi (fixing a policy turns the MDP into an MRP)."""
    Pp = [[(1 - pi[s]) * P[0][s][j] + pi[s] * P[1][s][j] for j in range(n)] for s in range(n)]
    Rp = [(1 - pi[s]) * R[0][s] + pi[s] * R[1][s] for s in range(n)]
    return Pp, Rp

# ---- MRP under 'drift everywhere' (slides 14-22)
drift = [0., 0., 0.]
Pd, Rd = induced(drift)
v = solve(Pd, Rd, GAMMA)
assert np.allclose(v, np.array(Rd) + GAMMA * np.array(Pd) @ v)            # slide 21: v = R + gamma P v
assert np.allclose((np.eye(3) - GAMMA * np.array(Pd)) @ v, Rd)             # slide 22
say('MRP drift v =', v.round(6))

K = 16
mass = np.zeros((n, K, n)); partial = np.zeros((n, K))
for s in range(n):
    mu = np.eye(n)[s]
    acc = 0.
    for k in range(K):
        mass[s, k] = mu
        acc += GAMMA ** k * float(mu @ Rd)
        partial[s, k] = acc
        mu = mu @ np.array(Pd)
    tail = GAMMA ** K * float(mu @ v)          # exact remainder: gamma^K (mu_K . v)
    assert abs(acc + tail - v[s]) < 1e-9          # v = sum_k gamma^k P^k R
assert np.allclose(mass.sum(2), 1)
say('partial sums after 16 steps', partial[:, -1].round(4))

# ---- Monte Carlo evaluation (slide 19), same procedure as model.ts
def horizon(g, rmax):
    if g >= 1: return 300
    return min(300, max(1, math.ceil(math.log(0.01 * (1 - g) / max(rmax, 1e-9)) / math.log(g))))

def monte_carlo(Pa, Ra, pi, g, episodes, seed):
    rnd = mulberry32(seed)
    cum = [[[sum(Pa[a][s][:j + 1]) for j in range(n)] for s in range(n)] for a in range(2)]
    for a in range(2):
        for s in range(n):
            c = 0.; row = []
            for j in range(n):
                c += Pa[a][s][j]; row.append(c)
            cum[a][s] = row
    H = horizon(g, max(abs(x) for r in Ra for x in r))
    out = []
    for s in range(n):
        rets = []
        for e in range(episodes):
            st = s; G = 0.; d = 1.
            for k in range(H):
                a = 0 if rnd() >= pi[st] else 1
                G += d * Ra[a][st]
                u = rnd(); nxt = n - 1
                for j in range(n):
                    if u < cum[a][st][j]:
                        nxt = j; break
                st = nxt; d *= g
            rets.append(G)
        out.append(rets)
    return out, H

EP = 2000
rets, H = monte_carlo(P, R, drift, GAMMA, EP, 640)
rets = np.array(rets)
means = rets.mean(1); sd = rets.std(1)
for s in range(n):
    assert abs(means[s] - v[s]) < 4 * sd[s] / math.sqrt(EP) + 0.01, (s, means[s], v[s])
say('Monte Carlo', EP, 'episodes, horizon', H, 'means', means.round(4), 'sd', sd.round(3))
running = np.cumsum(rets, 1) / np.arange(1, EP + 1)

# ---- policies (S&B 3.5-3.6, slides 27-31)
unif = [.5, .5, .5]
Pu, Ru = induced(unif)
vu = solve(Pu, Ru, GAMMA)
qu = np.array(R) + GAMMA * np.array(P) @ vu                   # q_pi(s,a) = R^a_s + gamma sum_j p^a_sj v_pi(j)
assert np.allclose(vu, 0.5 * qu[0] + 0.5 * qu[1])            # v_pi = sum_a pi(a|s) q_pi(s,a)
league = {}
for bits in itertools.product([0, 1], repeat=3):
    league[''.join('DS'[b] for b in bits)] = solve(*induced([float(b) for b in bits]), GAMMA)
vstar = np.max(np.array(list(league.values())), 0)
best = [k for k, x in league.items() if np.allclose(x, vstar)]
assert best, 'one deterministic policy attains the maximum in every state'
qstar = np.array(R) + GAMMA * np.array(P) @ vstar
assert np.allclose(qstar.max(0), vstar)                       # Bellman optimality, slide 31
say('uniform v', vu.round(4), 'q', qu.round(4).tolist())
say('v*', vstar.round(4), 'best', best, 'q*', qstar.round(4).tolist())

# ---- history test (slides 4-6): is the next island independent of the previous one?
def history(Pm, momentum, steps, seed, target=1):
    rnd = mulberry32(seed)
    cum = []
    for s in range(n):
        c = 0.; row = []
        for j in range(n):
            c += Pm[s][j]; row.append(c)
        cum.append(row)
    cnt = np.zeros((n, n, n, n))  # prev2, prev, cur, next
    p2, p1, cur = -1, -1, 0
    for t in range(steps):
        u = rnd()
        if p1 >= 0 and u < momentum:
            nxt = (2 * cur - p1) % n
        else:
            w = rnd(); nxt = n - 1
            for j in range(n):
                if w < cum[cur][j]:
                    nxt = j; break
        if p2 >= 0:
            cnt[p2, p1, cur, nxt] += 1
        p2, p1, cur = p1, cur, nxt
    single = cnt.sum(0)[:, target, :]               # prev -> target -> next
    pair = cnt[:, 0, target, :]                     # prev2 -> (Beacon, Grove) -> next
    return single, pair

hist = {}
for name, m in [('markov', 0.), ('momentum', .6)]:
    single, pair = history(Pd, m, 40000, 6406)
    hist[name] = {'single': single.tolist(), 'pair': pair.tolist()}
    fr = single / single.sum(1, keepdims=True)
    spread = np.ptp(fr, 0).max()
    say('history', name, 'next|prev,Grove', fr.round(3).tolist(), 'max spread', round(float(spread), 3))
    if m == 0:
        assert spread < .05
    else:
        assert spread > .3
        fp = pair / pair.sum(1, keepdims=True)
        assert np.ptp(fp, 0).max() < .06            # adding the last move to the state restores the property

# ---- returns (S&B 3.3, Ex. 3.8-3.10, 3.22)
def returns(rewards, g):
    G = [0.] * (len(rewards) + 1)
    for t in reversed(range(len(rewards))):
        G[t] = rewards[t] + g * G[t + 1]
    return G
ex38 = returns([-1, 2, 6, 3, 2], .5)
assert ex38 == [2, 6, 8, 4, 2, 0]
g1 = 7 / (1 - .9); g0 = 2 + .9 * g1
assert abs(g1 - 70) < 1e-9 and abs(g0 - 65) < 1e-9
assert abs(sum(.8 ** k for k in range(2000)) - 1 / (1 - .8)) < 1e-9
ex322 = {}
for g in [0, .5, .9]:
    left = 1 / (1 - g * g); right = 2 * g / (1 - g * g)
    ex322[str(g)] = [left, right]
say('Ex 3.8', ex38, 'Ex 3.9', g1, g0, 'Ex 3.22 (left, right)', ex322)

# ---- gridworld (Example 3.5, 3.8; Figs 3.2, 3.5)
dest = np.zeros((4, 25), int); pay = np.zeros((4, 25))
for i in range(25):
    y, x = divmod(i, 5)
    for a, (dy, dx) in enumerate([(-1, 0), (0, 1), (1, 0), (0, -1)]):  # N E S W
        if i == 1: j, r = 21, 10
        elif i == 3: j, r = 13, 5
        elif not (0 <= y + dy < 5 and 0 <= x + dx < 5): j, r = i, -1
        else: j, r = i + dy * 5 + dx, 0
        dest[a, i], pay[a, i] = j, r
gp = np.eye(25)[dest]
grid_random = solve(gp.mean(0), pay.mean(0), .9)
assert np.allclose(np.round(grid_random, 1), [3.3, 8.8, 4.4, 5.3, 1.5, 1.5, 3, 2.3, 1.9, .5, .1, .7, .7, .4, -.4,
                                              -1, -.4, -.4, -.6, -1.2, -1.9, -1.3, -1.2, -1.4, -2])
go = np.zeros(25)
for _ in range(2000):
    go = (pay + .9 * go[dest]).max(0)
assert np.allclose(go.round(1), [22, 24.4, 22, 19.4, 17.5, 19.8, 22, 19.8, 17.8, 16, 17.8, 19.8, 17.8, 16, 14.4,
                                 16, 17.8, 16, 14.4, 13, 14.4, 16, 14.4, 13, 11.7])
assert abs(go[1] - 10 / (1 - .9 ** 5)) < 1e-9       # Ex. 3.24
ties = np.isclose(pay + .9 * go[dest], go[None, :], atol=1e-9)
centre = .9 * (2.3 + .4 - .4 + .7) / 4                # Ex. 3.14 with the printed neighbours
say('gridworld centre backup (rounded neighbours)', centre, 'exact centre', grid_random[12])

# ---- golf (Examples 3.6-3.7, Fig. 3.3): a schematic course, our own geometry
GW, GH = 24, 9
hole = (21, 4); tee = (1, 4)
GREEN, RP, RD, RH = 2.6, 4.0, 9.5, 1.0
def dist(a, b): return math.hypot(a[0] - b[0], a[1] - b[1])
cells = [(x, y) for y in range(GH) for x in range(GW)]
sand = [c for c in cells if ((c[0] - 13.5) / 1.9) ** 2 + ((c[1] - 6.9) / 1.4) ** 2 <= 1 or
        ((c[0] - 18.3) / 1.2) ** 2 + ((c[1] - 1.0) / 1.05) ** 2 <= 1]
sandset = set(sand)
NEG = -1e9
def within(c, r): return [d for d in cells if dist(c, d) <= r + 1e-9]
reach_p = {c: within(c, RP) for c in cells}
reach_d = {c: within(c, RD) for c in cells}
vput = {c: NEG for c in cells}
for _ in range(60):
    changed = False
    for c in cells:
        if c in sandset: new = NEG
        elif dist(c, hole) <= GREEN: new = -1.
        else: new = max(-1 + vput[d] for d in reach_p[c])
        new = max(new, NEG)
        if new != vput[c]: vput[c] = new; changed = True
    if not changed: break
vs = {c: NEG for c in cells}
for _ in range(80):
    changed = False
    for c in cells:
        qd = -1. if dist(c, hole) <= RH else max(-1 + vs[d] for d in reach_d[c])
        qp = NEG if c in sandset else (-1. if dist(c, hole) <= GREEN else max(-1 + vs[d] for d in reach_p[c]))
        new = max(qd, qp, NEG)
        if new != vs[c]: vs[c] = new; changed = True
    if not changed: break
qdrive = {c: (-1. if dist(c, hole) <= RH else max(-1 + vs[d] for d in reach_d[c])) for c in cells}
assert vput[tee] == -6 and qdrive[tee] == -3, (vput[tee], qdrive[tee])
assert all(vput[c] == -1 for c in cells if dist(c, hole) <= GREEN)
assert all(qdrive[c] == -1 for c in cells if dist(c, hole) <= RH)
assert any(qdrive[c] == -2 for c in cells if dist(c, hole) > GREEN)       # driving onto the green, then a putt
say('golf: v_putt(tee)', vput[tee], 'q*(tee, driver)', qdrive[tee], 'sand cells', len(sand))
golf = {'w': GW, 'h': GH, 'hole': hole, 'tee': tee, 'green': GREEN, 'putt': RP, 'drive': RD, 'cup': RH,
        'sand': [c[1] * GW + c[0] for c in sand],
        'vputt': [None if vput[c] <= NEG / 2 else vput[c] for c in cells],
        'qdrive': [qdrive[c] for c in cells], 'vstar': [vs[c] for c in cells]}

# ---- recycling robot (Examples 3.3, 3.9), illustrative numbers (the book keeps them symbolic)
def robot(alpha, beta, rs, rw, g):
    # states 0 high, 1 low; actions: search, wait, recharge (recharge only in low)
    T = {(0, 's'): ([alpha, 1 - alpha], rs), (0, 'w'): ([1, 0], rw),
         (1, 's'): ([1 - beta, beta], beta * rs - 3 * (1 - beta)), (1, 'w'): ([0, 1], rw), (1, 're'): ([1, 0], 0.)}
    best = None
    for ah in 'sw':
        for al in ['s', 'w', 're']:
            Pm = [T[(0, ah)][0], T[(1, al)][0]]; Rv = [T[(0, ah)][1], T[(1, al)][1]]
            x = solve(Pm, Rv, g)
            best = x if best is None else np.maximum(best, x)
    q = {k: T[k][1] + g * float(np.dot(T[k][0], best)) for k in T}
    H, L = best
    # Example 3.9's two equations
    assert np.isclose(H, max(rs + g * (alpha * H + (1 - alpha) * L), rw + g * H))
    assert np.isclose(L, max(beta * rs - 3 * (1 - beta) + g * ((1 - beta) * H + beta * L), rw + g * L, g * H))
    return best, q
rob_v, rob_q = robot(.7, .4, 2., .5, .8)
say('robot v*', rob_v.round(4), {f'{k[0]}{k[1]}': round(x, 4) for k, x in rob_q.items()})

data = {
    'names': NAMES, 'actions': ACTIONS, 'P': P, 'R': R, 'gamma': GAMMA,
    'mrp': {'v': v.tolist(), 'mass': mass.tolist(), 'partial': partial.tolist()},
    'mc': {'episodes': EP, 'seed': 640, 'horizon': H, 'means': means.tolist(), 'sd': sd.tolist(),
           'checkpoints': {str(c): running[:, c - 1].tolist() for c in [1, 10, 100, 1000, 2000]}},
    'uniform': {'v': vu.tolist(), 'q': qu.tolist()},
    'league': {k: x.tolist() for k, x in league.items()}, 'vstar': vstar.tolist(), 'qstar': qstar.tolist(), 'best': best,
    'history': hist,
    'returns': {'ex38': ex38, 'ex39': [g0, g1], 'ex322': ex322},
    'grid': {'random': grid_random.tolist(), 'optimal': go.tolist(), 'ties': ties.T.astype(int).tolist(), 'centre': centre},
    'golf': golf,
    'robot': {'params': [.7, .4, 2., .5, .8], 'v': rob_v.tolist(), 'q': {f'{k[0]}{k[1]}': x for k, x in rob_q.items()}},
}
OUT.write_text(json.dumps(data))
(HERE / 'checks.txt').write_text('\n'.join(log) + '\nall assertions passed\n')
print('wrote', OUT)
