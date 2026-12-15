# Reference numbers for the Monte Carlo map. Run from maps/:
#   ../.venv/bin/python cs640/08-monte-carlo-methods/sim/mc.py
# Everything the map shows is recomputed live in TypeScript (src/model.ts). This file computes the
# same quantities independently in Python, asserts that they obey the lecture's and the book's
# equations, and writes data/reference.json, which sim/check.ts compares the TypeScript against.
import json, functools, math
from pathlib import Path
import numpy as np

OUT = Path(__file__).resolve().parent.parent / 'data' / 'reference.json'
rng = np.random.default_rng(640)

# ---------------------------------------------------------------- blackjack (S&B Example 5.1)
# Infinite deck: ranks A..K equally likely, face cards count 10. An ace counts 11 whenever safe.
CARDS = [min(i, 10) for i in range(1, 14)]
def add(p, u, a):
    p += a
    if a == 1 and p <= 11: p += 10; u = 1
    if p > 21 and u: p -= 10; u = 0
    return p, u
def state(p, u, d): return u * 100 + (p - 12) * 10 + (d - 1)
def unpack(s): return s // 10 % 10 + 12, s // 100, s % 10 + 1

@functools.cache
def law(p, u):
    """Distribution of the dealer's final total [17,18,19,20,21,bust] from a hand (p, u)."""
    if p > 21: return np.eye(6)[5]
    if p >= 17: return np.eye(6)[p - 17]
    return sum(law(*add(p, u, c)) for c in CARDS) / 13
def dealer_from(d):
    """Final-total distribution when the dealer shows d and the hidden card is random."""
    return sum(law(*add(*add(0, 0, d), c)) for c in CARDS) / 13
def stick_value(p, d):
    L = dealer_from(d)
    return float(sum(L[i] * np.sign(p - (17 + i)) for i in range(5)) + L[5])

@functools.cache
def V(p, u, d, mode):
    """mode 'pi20': stick only on 20 or 21 (S&B Fig. 5.1). mode 'opt': optimal play."""
    if p > 21: return -1.0
    if mode == 'pi20': return stick_value(p, d) if p >= 20 else hit(p, u, d, mode)
    return max(stick_value(p, d), hit(p, u, d, mode))
def hit(p, u, d, mode):
    return sum(V(*add(p, u, c), d, mode) for c in CARDS) / 13

exact_v = [V(*unpack(s), 'pi20') for s in range(200)]
qstar = [[stick_value(unpack(s)[0], unpack(s)[2]), hit(*unpack(s), 'opt')] for s in range(200)]
opt_policy = [int(q[1] > q[0]) for q in qstar]           # 1 = hit, 0 = stick
vstar = [max(q) for q in qstar]
# Q under the stick-on-20 policy for hard 14 against a dealer 6 (the map's probe state).
q14 = {'stick': stick_value(14, 6), 'hit': hit(14, 0, 6, 'pi20')}
soft13 = V(13, 1, 2, 'pi20')                               # S&B Example 5.4: about -0.27726
assert abs(soft13 + 0.27726) < 2e-4, soft13
# Bellman check: the fixed-policy values satisfy their own one-step equation.
for s in range(200):
    p, u, d = unpack(s)
    rhs = stick_value(p, d) if p >= 20 else sum(V(*add(p, u, c), d, 'pi20') for c in CARDS) / 13
    assert abs(rhs - exact_v[s]) < 1e-12
# The optimal policy is Thorp-like: always stick on hard 17+, hit hard 11 or less (not states here).
assert all(opt_policy[state(p, 0, d)] == 0 for p in range(17, 22) for d in range(1, 11))
print('soft 13 vs 2', soft13, ' q(14 vs 6)', q14, ' stick cells', 200 - sum(opt_policy))

# ---------------------------------------------------------------- simulation, same rules
def draw(): return CARDS[rng.integers(13)]
def dealer_play(d, p):
    h, u = add(*add(0, 0, d), draw())
    while h < 17: h, u = add(h, u, draw())
    return 1 if h > 21 or p > h else (-1 if p < h else 0)
def deal():
    """One hand under stick-on-20. Returns visited states and the return (natural: no decision)."""
    d = draw(); c1, c2 = draw(), draw()
    p, u = add(*add(0, 0, c1), c2)
    if p == 21:  # natural: wins unless the dealer also has one
        hidden = draw(); return [], (0 if sorted([d, hidden]) == [1, 10] else 1)
    while p < 12: p, u = add(p, u, draw())
    path = []
    while True:
        s = state(p, u, d); path.append(s)
        if p >= 20: return path, dealer_play(d, p)
        p, u = add(p, u, draw())
        if p > 21: return path, -1

N = 200_000
n = np.zeros(200); tot = np.zeros(200); repeats = 0
for i in range(N):
    path, g = deal()
    repeats += len(path) - len(set(path))
    for s in path: n[s] += 1; tot[s] += g
rms = float(np.sqrt(np.mean((tot / n - np.array(exact_v)) ** 2)))
print('first-visit prediction', N, 'hands, rms vs DP', round(rms, 4), 'repeated visits', repeats)
assert repeats == 0 and n.min() > 0 and rms < 0.05

# ---------------------------------------------------------------- MC exploring starts (S&B Ex. 5.3)
def episode_from(s, a, pol):
    p, u, d = unpack(s); path = []
    while True:
        path.append((s, a))
        if a == 0: return path, dealer_play(d, p)
        p, u = add(p, u, draw())
        if p > 21: return path, -1
        s = state(p, u, d); a = pol[s]
cnt = np.zeros((200, 2)); Q = np.zeros((200, 2)); pol = [int(unpack(s)[0] < 20) for s in range(200)]
for i in range(300_000):
    s = int(rng.integers(200)); a = int(rng.integers(2))
    path, g = episode_from(s, a, pol)
    for s, a in path:
        cnt[s, a] += 1; Q[s, a] += (g - Q[s, a]) / cnt[s, a]
        pol[s] = int(Q[s, 1] > Q[s, 0])
agree = sum(int(pol[s] == opt_policy[s]) for s in range(200))
print('MC ES 300k episodes: policy agrees with DP optimum on', agree, 'of 200')
assert agree >= 188

# ---------------------------------------------------------------- off-policy (S&B Example 5.4)
def behaviour_episode():
    """Soft 13 against a 2 under a fair coin for hit/stick; ratio against stick-on-20."""
    p, u, d = 13, 1, 2; rho = 1.0
    while True:
        a = int(rng.integers(2)); target = int(p < 20)
        rho *= (1.0 if a == target else 0.0) / 0.5
        if a == 0: return rho, dealer_play(d, p)
        p, u = add(p, u, draw())
        if p > 21: return rho, -1
runs, eps = 100, 10_000
W = np.zeros((runs, eps)); G = np.zeros((runs, eps))
for r in range(runs):
    for e in range(eps): W[r, e], G[r, e] = behaviour_episode()
num = np.cumsum(W * G, 1); den = np.cumsum(W, 1)
ordinary = num / np.arange(1, eps + 1); weighted = np.where(den > 0, num / np.maximum(den, 1e-300), 0)
mse = lambda x: np.mean((x - soft13) ** 2, 0)
mo, mw = mse(ordinary), mse(weighted)
print('IS mse at 1,10,100,1000,10000 ordinary', mo[[0, 9, 99, 999, -1]].round(4), 'weighted', mw[[0, 9, 99, 999, -1]].round(4))
assert mw[9] < mo[9] and mw[-1] < 0.01 and abs(W.mean() - 1) < 0.05   # E_b[rho] = 1
assert abs(ordinary[:, -1].mean() - soft13) < 0.03

# ---------------------------------------------------------------- infinite variance (S&B Example 5.5)
idx = np.unique(np.geomspace(1, 1_000_000, 60).astype(int)); loops = []
for r in range(10):
    k = rng.geometric(.55, 1_000_000) - 1          # extra left-loops before the episode ends
    left_end = rng.random(len(k)) < (.5 * .1) / .55  # ended by left-then-exit (+1), else by right (0)
    w = np.where(left_end, 2.0 ** (k + 1), 0.0)      # all lefts: ratio 2 per step
    est = np.cumsum(w)[idx - 1] / idx
    loops.append(est)
loops = np.array(loops)
print('loop ordinary IS after 1e6 episodes', loops[:, -1].round(3))
# second moment of the ratio-weighted return diverges: sum .1 * .9^k * .5^(k+1) * 4^(k+1) = .2 * sum 1.8^k
assert .1 * .9 ** 20 * .5 ** 21 * 4 ** 21 > 1

# ---------------------------------------------------------------- first visit vs every visit (Ex. 5.5 text)
rewards = [1] * 10
Gs = list(np.cumsum(rewards[::-1])[::-1])
assert Gs[0] == 10 and np.mean(Gs) == 5.5

# ---------------------------------------------------------------- MCTS on a small two-player game
# Depth 4, three moves per position, MAX moves at depths 0 and 2, MIN at 1 and 3. 81 outcomes,
# 1 = MAX wins. Root move A is a trap (most outcomes are wins but MIN has a refutation), B is the
# only move with minimax value 1, C is weak.
def block(*cs): return [x for c in cs for x in c]
A = block([1, 1, 1], [1, 1, 0], [1, 0, 1],   [1, 1, 1], [1, 0, 1], [1, 1, 0],   [1, 1, 0], [1, 0, 1], [0, 1, 1])
B = block([1, 1, 1], [0, 0, 0], [0, 1, 0],   [0, 0, 1], [1, 1, 1], [0, 0, 0],   [0, 0, 0], [0, 1, 0], [1, 1, 1])
C = block([1, 0, 0], [0, 0, 0], [0, 1, 0],   [1, 1, 0], [0, 0, 1], [0, 0, 0],   [0, 1, 1], [1, 0, 0], [0, 0, 0])
LEAVES = A + B + C
assert len(LEAVES) == 81
def minimax(d, i):
    if d == 4: return LEAVES[i]
    vals = [minimax(d + 1, 3 * i + j) for j in range(3)]
    return max(vals) if d % 2 == 0 else min(vals)
root_mm = [minimax(1, j) for j in range(3)]
root_avg = [float(np.mean(LEAVES[27 * j:27 * j + 27])) for j in range(3)]
print('minimax of A,B,C', root_mm, ' random-playout means', [round(x, 3) for x in root_avg])
assert root_mm == [0, 1, 0] and root_avg[0] > root_avg[1] > root_avg[2]

def rollout(d, i, informed, R):
    while d < 4:
        kids = [3 * i + j for j in range(3)]
        if informed and d == 3:  # MIN takes a winning reply when it can see one
            i = min(kids, key=lambda k: (LEAVES[k], R.random()))
        else: i = kids[R.integers(3)]
        d += 1
    return LEAVES[i]
def mcts(budget, alpha=1.0, informed=False, seed=0, marks=()):
    R = np.random.default_rng(seed)
    N = {}; Wn = {}                        # visits and MAX wins per node (d, i)
    N[(0, 0)] = 0; Wn[(0, 0)] = 0
    out = {}
    for it in range(1, budget + 1):
        d, i = 0, 0; path = [(0, 0)]
        while d < 4:
            kids = [(d + 1, 3 * i + j) for j in range(3)]
            untried = [k for k in kids if k not in N]
            if untried:
                k = untried[R.integers(len(untried))]; N[k] = 0; Wn[k] = 0; path.append(k); d, i = k
                break
            n = N[(d, i)]
            def score(k):
                x = Wn[k] / N[k]
                if d % 2 == 1: x = 1 - x
                return x + alpha * math.sqrt(2 * math.log(n) / N[k])
            k = max(kids, key=score); path.append(k); d, i = k
        r = rollout(d, i, informed, R)
        for k in path: N[k] += 1; Wn[k] += r
        if it in marks:
            kids = [(1, j) for j in range(3)]
            visits = [N.get(k, 0) for k in kids]
            means = [Wn[k] / N[k] if N.get(k) else -1 for k in kids]
            out[it] = (int(np.argmax(visits)), int(np.argmax(means)))
    return N, Wn, out
budgets = [2 ** k for k in range(13)]
acc = {}
for informed in (False, True):
    hits_v = np.zeros(len(budgets)); hits_m = np.zeros(len(budgets))
    for seed in range(200):
        _, _, o = mcts(budgets[-1], 1.0, informed, seed, set(budgets))
        for j, b in enumerate(budgets):
            hits_v[j] += o[b][0] == 1; hits_m[j] += o[b][1] == 1
    acc['informed' if informed else 'uniform'] = {'visits': (hits_v / 200).tolist(), 'mean': (hits_m / 200).tolist()}
    print('rollout', 'informed' if informed else 'uniform', 'P(pick B) by most visits', (hits_v / 200).round(2).tolist())
assert acc['uniform']['visits'][-1] > .95 and acc['informed']['visits'][-1] > .95
assert acc['uniform']['visits'][4] < .5    # after 16 iterations the trap still wins most searches
N0, W0, _ = mcts(4096, 1.0, False, 0)
print('seed 0 after 4096: root children N', [N0[(1, j)] for j in range(3)], 'Q', [round(W0[(1, j)] / N0[(1, j)], 3) for j in range(3)])

OUT.write_text(json.dumps({
    'exactV': exact_v, 'qstar': qstar, 'optPolicy': opt_policy, 'vstar': vstar, 'q14': q14, 'soft13': soft13,
    'dealerLaw': {str(d): dealer_from(d).tolist() for d in range(1, 11)},
    'prediction': {'hands': N, 'rms': rms},
    'is': {'checkpoints': [1, 10, 100, 1000, 10000], 'ordinaryMSE': mo[[0, 9, 99, 999, -1]].tolist(), 'weightedMSE': mw[[0, 9, 99, 999, -1]].tolist()},
    'loopFinal': loops[:, -1].tolist(),
    'game': {'leaves': LEAVES, 'rootMinimax': root_mm, 'rootPlayoutMean': root_avg, 'budgets': budgets, 'accuracy': acc},
}, indent=0))
print('wrote', OUT)
