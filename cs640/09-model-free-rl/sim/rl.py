"""Reference simulations for map 09 (model-free RL). Run from maps/:

    ../.venv/bin/python cs640/09-model-free-rl/sim/rl.py

Mirrors src/rl.ts operation for operation (same mulberry32 generator, same order of random draws), so seeded
runs agree exactly with the TypeScript the map runs live; sim/check.ts compares them. Also asserts the lecture's
and the book's equations, and writes data/reference.json (seeded traces for the check, plus the two heavier
experiments the map loads: interim performance against alpha on the cliff, and maximization bias over 10,000 runs).
"""
import json, math, os, time
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'reference.json')
M32 = 0xFFFFFFFF


def imul(a, b):
    return (a * b) & M32


class Rng:
    """mulberry32, bit-exact with the TypeScript."""
    def __init__(self, seed):
        self.a = seed & M32

    def __call__(self):
        self.a = (self.a + 0x6D2B79F5) & M32
        a = self.a
        t = imul(a ^ (a >> 15), 1 | a)
        t = ((t + imul(t ^ (t >> 7), 61 | t)) & M32) ^ t
        return ((t ^ (t >> 14)) & M32) / 4294967296


def normal(r):
    u = 1 - r(); v = r()
    return math.sqrt(-2 * math.log(u)) * math.cos(2 * math.pi * v)


def argmax_random(xs, r):
    best, count, pick = -math.inf, 0, 0
    for i, v in enumerate(xs):
        if v > best:
            best, count, pick = v, 1, i
        elif v == best:
            count += 1
            if r() * count < 1:
                pick = i
    return pick


# ---------------------------------------------------------------- gridworld
PLAIN, CLIFF, WALL, GOAL, START = 0, 1, 2, 3, 4
DR, DC = [-1, 0, 1, 0], [0, 1, 0, -1]


def cliff_world():
    rows, cols = 4, 12
    cells = [PLAIN] * (rows * cols)
    cells[3 * cols] = START; cells[3 * cols + 11] = GOAL
    for c in range(1, 11):
        cells[3 * cols + c] = CLIFF
    return dict(rows=rows, cols=cols, cells=cells, step=-1, cliff=-100, goal=0, gamma=1)


def start_of(g): return g['cells'].index(START) if START in g['cells'] else 0
def acts(g, s): return g['cells'][s] in (PLAIN, START)


def move(g, s, a):
    r0, c0 = divmod(s, g['cols'])
    r1, c1 = r0 + DR[a], c0 + DC[a]
    if not (0 <= r1 < g['rows'] and 0 <= c1 < g['cols']):
        return g['step'], s, False, False
    t = r1 * g['cols'] + c1; kind = g['cells'][t]
    if kind == WALL:
        return g['step'], s, False, False
    if kind == CLIFF:
        return g['cliff'], start_of(g), True, False
    return g['step'], t, False, kind == GOAL


def value_iteration(g, tol=1e-12, cap=5000):
    S = g['rows'] * g['cols']; q = [0.0] * (4 * S)
    for s in range(S):
        if g['cells'][s] == GOAL:
            q[4 * s:4 * s + 4] = [g['goal']] * 4
    for sweep in range(cap):
        delta = 0
        for s in range(S):
            if not acts(g, s):
                continue
            for a in range(4):
                r, t, _, _ = move(g, s, a)
                v = r + g['gamma'] * max(q[4 * t:4 * t + 4])
                delta = max(delta, abs(v - q[4 * s + a])); q[4 * s + a] = v
        if delta <= tol:
            return q, sweep + 1
    return q, cap


class Learner:
    def __init__(self, g, alpha, epsilon, method, r, cap=2000):
        self.g, self.alpha, self.epsilon, self.method, self.r, self.cap = g, alpha, epsilon, method, r, cap
        n = g['rows'] * g['cols']
        self.Q = [0.0] * (4 * n); self.Q2 = [0.0] * (4 * n)
        for s in range(n):
            if g['cells'][s] == GOAL:
                self.Q[4 * s:4 * s + 4] = [g['goal']] * 4; self.Q2[4 * s:4 * s + 4] = [g['goal']] * 4
        self.s = start_of(g); self.a = -1; self.episode = 0; self.ret = 0; self.ep_len = 0
        self.returns, self.lengths, self.log = [], [], []

    def behaviour(self, s):
        return [self.Q[4 * s + b] + (self.Q2[4 * s + b] if self.method == 'double' else 0) for b in range(4)]

    def choose(self, s):
        if self.r() < self.epsilon:
            return int(math.floor(self.r() * 4))
        return argmax_random(self.behaviour(s), self.r)

    def policy(self, s):
        v = self.Q[4 * s:4 * s + 4]; m = max(v); k = v.count(m)
        return [self.epsilon / 4 + ((1 - self.epsilon) / k if x == m else 0) for x in v]

    def step(self):
        g, Q = self.g, self.Q
        if self.a < 0 or self.method != 'sarsa':
            self.a = self.choose(self.s)
        s, a = self.s, self.a
        r, t, fell, done = move(g, s, a)
        gm = g['gamma']; nxt = None
        if self.method == 'double':
            table = 1 if self.r() < .5 else 2
            A, B = (self.Q, self.Q2) if table == 1 else (self.Q2, self.Q)
            star = argmax_random(A[4 * t:4 * t + 4], self.r)
            cont = B[4 * t + star]
            old = A[4 * s + a]; target = r + gm * cont; A[4 * s + a] = old + self.alpha * (target - old)
            new = A[4 * s + a]
        else:
            if self.method == 'q':
                cont = max(Q[4 * t:4 * t + 4])
            elif self.method == 'sarsa':
                if done:
                    nxt = 0; cont = Q[4 * t]
                else:
                    nxt = self.choose(t); cont = Q[4 * t + nxt]
            else:
                pi = self.policy(t); cont = 0
                for b in range(4):
                    cont = cont + pi[b] * Q[4 * t + b]
            old = Q[4 * s + a]; target = r + gm * cont; Q[4 * s + a] = old + self.alpha * (target - old)
            new = Q[4 * s + a]
        self.log.append((s, a, r, t, old, target, new))
        self.ep_len += 1; self.ret += r
        self.s = t
        self.a = (nxt if nxt is not None else -1) if self.method == 'sarsa' else -1
        if done or self.ep_len >= self.cap:
            self.returns.append(self.ret); self.lengths.append(self.ep_len)
            self.episode += 1; self.ret = 0; self.ep_len = 0; self.s = start_of(g); self.a = -1

    def run(self, episodes):
        for _ in range(episodes):
            e = self.episode
            while self.episode == e:
                self.step()

    def value(self, i):
        return (self.Q[i] + self.Q2[i]) / 2 if self.method == 'double' else self.Q[i]


def greedy_path(g, value, cap=200):
    s = start_of(g); path = [s]; seen = {s}; fell = reached = False
    for _ in range(cap):
        if not acts(g, s):
            break
        v = [value(4 * s + b) for b in range(4)]; a = v.index(max(v))
        r, t, f, done = move(g, s, a)
        if f:
            fell = True; break
        path.append(t)
        if done:
            reached = True; break
        if t in seen:
            break
        seen.add(t); s = t
    return path, fell, reached


# ---------------------------------------------------------------- random walk
TRUTH = [k / 6 for k in range(1, 6)]


def walk_episode(r):
    ep, s = [], 2
    while 0 <= s <= 4:
        t = s - 1 if r() < .5 else s + 1
        ep.append((s, 1 if t == 5 else 0, t)); s = t
    return ep


def v_of(V, t): return 0 if t < 0 or t > 4 else V[t]
def rms(V): return math.sqrt(sum((V[i] - TRUTH[i]) ** 2 for i in range(5)) / 5)


def td_episode(V, ep, alpha):
    for s, r, t in ep:
        V[s] += alpha * (r + v_of(V, t) - V[s])


def mc_episode(V, ep, alpha):
    G = 0
    for s, r, t in reversed(ep):
        G += r; V[s] += alpha * (G - V[s])


def walk_curves(a_td, a_mc, episodes, runs, seed):
    td = [0.0] * (episodes + 1); mc = [0.0] * (episodes + 1)
    for k in range(runs):
        r = Rng(seed + 104729 * k); A = [.5] * 5; B = [.5] * 5
        td[0] += rms(A) / runs; mc[0] += rms(B) / runs
        for e in range(1, episodes + 1):
            ep = walk_episode(r); td_episode(A, ep, a_td); mc_episode(B, ep, a_mc)
            td[e] += rms(A) / runs; mc[e] += rms(B) / runs
    return td, mc


def batch_mc(eps, n, init=.5):
    sm, ct = [0.0] * n, [0] * n
    for ep in eps:
        G = 0
        for s, r, t in reversed(ep):
            G += r; sm[s] += G; ct[s] += 1
    return [sm[i] / ct[i] if ct[i] else init for i in range(n)]


def certainty_equivalence(eps, n, init=.5):
    """Maximum-likelihood model, then solve v = rbar + P v exactly (numpy)."""
    N = np.zeros((n, n + 1)); R = np.zeros(n); C = np.zeros(n)
    for ep in eps:
        for s, r, t in ep:
            C[s] += 1; R[s] += r
            if 0 <= t < n:
                N[s, t] += 1
    seen = C > 0; idx = np.where(seen)[0]
    P = N[np.ix_(idx, idx)] / C[idx, None]; b = R[idx] / C[idx]
    v = np.linalg.solve(np.eye(len(idx)) - P, b)
    out = [init] * n
    for j, s in enumerate(idx):
        out[s] = float(v[j])
    return out


def batch_iterate(eps, n, kind, alpha=.001, tol=1e-10, cap=200000):
    V = [.5] * n
    for it in range(cap):
        inc = [0.0] * n
        for ep in eps:
            if kind == 'td':
                for s, r, t in ep:
                    inc[s] += alpha * (r + (0 if t < 0 or t >= n else V[t]) - V[s])
            else:
                G = 0
                for s, r, t in reversed(ep):
                    G += r; inc[s] += alpha * (G - V[s])
        for s in range(n):
            V[s] += inc[s]
        if max(abs(x) for x in inc) < tol:
            return V, it + 1
    return V, cap


PREDICTOR = [[(0, 0, 1), (1, 0, -1)]] + [[(1, 1, -1)]] * 6 + [[(1, 0, -1)]]

# ---------------------------------------------------------------- drive home
ELAPSED = [0, 5, 20, 30, 40, 43]; TOGO = [30, 35, 15, 10, 3, 0]


def drive_errors(kind):
    n = len(ELAPSED); actual = ELAPSED[-1]
    if kind == 'mc':
        return [(actual - ELAPSED[i]) - TOGO[i] for i in range(n - 1)]
    return [(ELAPSED[i + 1] - ELAPSED[i]) + TOGO[i + 1] - TOGO[i] for i in range(n - 1)]


LEG_MEAN, LEG_SD = [8, 15, 10, 7, 3], [1.5, 5, 4, 3, 1]


def new_office(days, runs, alpha, seed, guess=30):
    v_true = sum(LEG_MEAN); known = sum(LEG_MEAN[1:])
    td = [0.0] * (days + 1); mc = [0.0] * (days + 1)
    for k in range(runs):
        r = Rng(seed + 7 * k + 1); a = b = guess
        td[0] += (a - v_true) ** 2 / runs; mc[0] += (b - v_true) ** 2 / runs
        for d in range(1, days + 1):
            L = [max(.5, m + LEG_SD[i] * normal(r)) for i, m in enumerate(LEG_MEAN)]
            G = 0
            for x in L:
                G = G + x
            a += alpha * (L[0] + known - a); b += alpha * (G - b)
            td[d] += (a - v_true) ** 2 / runs; mc[d] += (b - v_true) ** 2 / runs
    return [math.sqrt(x) for x in td], [math.sqrt(x) for x in mc]


# ---------------------------------------------------------------- maximization bias
def max_bias(double, episodes, runs, nB, alpha, epsilon, seed):
    left = [0.0] * episodes
    for k in range(runs):
        r = Rng(seed + 31 * k + 3)
        A1, A2, B1, B2 = [0.0, 0.0], [0.0, 0.0], [0.0] * nB, [0.0] * nB

        def pick_a():
            if r() < epsilon:
                return int(math.floor(r() * 2))
            return argmax_random([A1[0] + A2[0], A1[1] + A2[1]] if double else A1, r)

        def pick_b():
            if r() < epsilon:
                return int(math.floor(r() * nB))
            return argmax_random([B1[i] + B2[i] for i in range(nB)] if double else B1, r)

        for e in range(episodes):
            a = pick_a()
            if a == 1:
                if double and r() >= .5:
                    A2[1] += alpha * (0 - A2[1])
                else:
                    A1[1] += alpha * (0 - A1[1])
            else:
                left[e] += 1 / runs
                if double:
                    if r() < .5:
                        b = argmax_random(B1, r); A1[0] += alpha * (0 + B2[b] - A1[0])
                    else:
                        b = argmax_random(B2, r); A2[0] += alpha * (0 + B1[b] - A2[0])
                else:
                    A1[0] += alpha * (0 + max(B1) - A1[0])
                b = pick_b(); rew = -.1 + normal(r)
                if double and r() >= .5:
                    B2[b] += alpha * (rew - B2[b])
                else:
                    B1[b] += alpha * (rew - B1[b])
    return left


def max_bias_numpy(double, episodes, runs, nB, alpha, epsilon, seed):
    """Vectorised over runs (independent generator; ties broken by tiny noise). For the 10,000-run figure."""
    g = np.random.default_rng(seed)
    A = np.zeros((2, runs, 2)); B = np.zeros((2, runs, nB)); left = np.zeros(episodes); idx = np.arange(runs)
    for e in range(episodes):
        tie = g.random((runs, 2)) * 1e-12
        rankA = (A[0] + A[1] if double else A[0]) + tie
        a = np.where(g.random(runs) < epsilon, g.integers(0, 2, runs), rankA.argmax(1))
        L = a == 0; left[e] = L.mean()
        coin = g.random(runs) < .5 if double else np.ones(runs, bool)
        # right: terminal 0
        R_ = ~L
        for tab, mask in ((0, R_ & coin), (1, R_ & ~coin)):
            A[tab, idx[mask], 1] += alpha * (0 - A[tab, idx[mask], 1])
        # left: bootstrap from B
        tieB = g.random((runs, nB)) * 1e-12
        if double:
            b1 = (B[0] + tieB).argmax(1); b2 = (B[1] + tieB).argmax(1)
            m1 = L & coin; m2 = L & ~coin
            A[0, idx[m1], 0] += alpha * (B[1, idx[m1], b1[m1]] - A[0, idx[m1], 0])
            A[1, idx[m2], 0] += alpha * (B[0, idx[m2], b2[m2]] - A[1, idx[m2], 0])
        else:
            A[0, idx[L], 0] += alpha * (B[0, idx[L]].max(1) - A[0, idx[L], 0])
        rankB = (B[0] + B[1] if double else B[0]) + tieB
        b = np.where(g.random(runs) < epsilon, g.integers(0, nB, runs), rankB.argmax(1))
        rew = -.1 + g.standard_normal(runs)
        coin2 = g.random(runs) < .5 if double else np.ones(runs, bool)
        for tab, mask in ((0, L & coin2), (1, L & ~coin2)):
            B[tab, idx[mask], b[mask]] += alpha * (rew[mask] - B[tab, idx[mask], b[mask]])
    return left.tolist()


# ---------------------------------------------------------------- run everything, assert, write
def main():
    t0 = time.time(); out = {}
    # mulberry32 sanity: first draws for seed 1 (also printed by check.ts)
    r = Rng(1); out['rng'] = [r() for _ in range(5)]

    # drive home: slide 9 table and the book's numbers
    mc, td = drive_errors('mc'), drive_errors('td')
    assert mc == [13, 3, 8, 3, 0] and td == [10, -5, 5, 3, 0], (mc, td)   # exit highway: MC error 8 (book), TD arrows of Fig 6.1
    assert TOGO[2] + .5 * mc[2] == 19   # book: alpha = 1/2 revises 15 up by 4
    out['drive'] = dict(mc=mc, td=td)
    tdN, mcN = new_office(30, 2000, .1, 11)
    assert all(tdN[d] < mcN[d] for d in range(1, 31)), 'TD should beat MC for the new office'
    out['newOffice'] = dict(td=tdN, mc=mcN, seed=11, runs=2000, alpha=.1)

    # random walk: true values solve v = 0.5 v_left + 0.5 v_right
    V = TRUTH
    for i in range(5):
        lft = 0 if i == 0 else V[i - 1]; rgt = 1 if i == 4 else V[i + 1]
        assert abs(V[i] - (.5 * lft + .5 * rgt)) < 1e-12
    td_c, mc_c = walk_curves(.1, .02, 100, 100, 5)
    assert td_c[-1] < mc_c[-1], 'TD below MC after 100 walks (Fig 6.2 right, alpha .1 vs .02)'
    out['walk'] = dict(td=td_c, mc=mc_c, aTD=.1, aMC=.02, seed=5, runs=100)
    # Exercise 6.3: the first episode changes only V(A) when it ends on the left, by alpha * (0 + 0 - .5)
    r = Rng(2024); found = None
    for k in range(200):
        ep = walk_episode(r); W = [.5] * 5; td_episode(W, ep, .1)
        if ep[-1][2] < 0:
            found = W; break
    assert found is not None and abs(found[0] - .45) < 1e-12 and found[1:] == [.5] * 4

    # batch updating: iterative batch equals the closed forms
    r = Rng(77); eps = [walk_episode(r) for _ in range(12)]
    ce, sm = certainty_equivalence(eps, 5), batch_mc(eps, 5)
    it_td, _ = batch_iterate(eps, 5, 'td', alpha=.002); it_mc, _ = batch_iterate(eps, 5, 'mc', alpha=.002)
    assert max(abs(a - b) for a, b in zip(it_td, ce)) < 1e-6 and max(abs(a - b) for a, b in zip(it_mc, sm)) < 1e-6
    out['batchCheck'] = dict(eps=eps, ce=ce, mc=sm, iterTD=it_td, iterMC=it_mc)
    # Example 6.4: V(B) = 3/4 both ways; V(A) = 3/4 (TD) and 0 (MC)
    ce, sm = certainty_equivalence(PREDICTOR, 2), batch_mc(PREDICTOR, 2)
    assert abs(ce[0] - .75) < 1e-12 and abs(ce[1] - .75) < 1e-12 and sm == [0, .75], (ce, sm)
    it_td, _ = batch_iterate(PREDICTOR, 2, 'td', alpha=.01); it_mc, _ = batch_iterate(PREDICTOR, 2, 'mc', alpha=.01)
    assert abs(it_td[0] - .75) < 1e-6 and abs(it_mc[0]) < 1e-6
    # MC is the least-squares fit on the data: zero error at A; TD is not
    out['predictor'] = dict(td=ce, mc=sm)
    # batch curves (Fig 6.2), 100 runs
    btd = [0.0] * 100; bmc = [0.0] * 100
    for k in range(100):
        r = Rng(9 + 15485863 * k); eps = []
        for e in range(100):
            eps.append(walk_episode(r))
            btd[e] += rms(certainty_equivalence(eps, 5)) / 100; bmc[e] += rms(batch_mc(eps, 5)) / 100
    assert sum(btd[20:]) < sum(bmc[20:]), 'batch TD below batch MC'
    out['batch'] = dict(td=btd, mc=bmc, seed=9, runs=100)

    # gridworld: value iteration and seeded learners
    g = cliff_world(); q, sweeps = value_iteration(g)
    s0 = start_of(g)
    assert max(q[4 * s0:4 * s0 + 4]) == -13, 'optimal return from the start is -13 (13 steps along the edge)'
    assert abs(q[4 * s0 + 1] - (-100 + -13)) < 1e-12        # stepping right from S falls: -100 then back at S
    out['vi'] = dict(q=q, sweeps=sweeps)
    traces = {}
    for method in ('q', 'sarsa', 'expected', 'double'):
        L = Learner(g, .5, .1, method, Rng(42)); L.run(30)
        traces[method] = dict(returns=L.returns, lengths=L.lengths, Q=[L.value(i) for i in range(len(L.Q))], log=L.log[:60])
        # every logged update obeys the slide's rule: new = (1 - alpha) old + alpha target
        for (s, a, rw, t, old, target, new) in L.log:
            assert abs(new - ((1 - .5) * old + .5 * target)) < 1e-9
    out['traces'] = traces

    # cliff walking, Example 6.6: Q-learning learns the edge, Sarsa a safer path; Sarsa earns more online
    curves = {}; paths = {}
    for method in ('q', 'sarsa', 'expected'):
        mean = [0.0] * 500; pc = {}
        for k in range(30):
            L = Learner(g, .5, .1, method, Rng(1000 + 7919 * k)); L.run(500)
            for e in range(500):
                mean[e] += L.returns[e] / 30
            p, fell, reached = greedy_path(g, L.value); key = ','.join(map(str, p)); pc[key] = pc.get(key, 0) + 1
        curves[method] = mean; paths[method] = pc
    qpath = max(paths['q'], key=paths['q'].get).split(',')
    assert len(qpath) == 14, 'Q-learning greedy path is the 13-step edge'
    late = lambda m: sum(curves[m][100:]) / 400
    assert late('sarsa') > late('q') and late('expected') > late('q'), (late('sarsa'), late('q'), late('expected'))
    out['cliff'] = dict(curves=curves, paths=paths, runs=30, alpha=.5, epsilon=.1, late={m: late(m) for m in curves})

    # Figure 6.3 analogue: interim performance (first 100 episodes) against alpha, 3 methods
    alphas = [round(.1 * k, 1) for k in range(1, 11)]
    interim = {}
    for method in ('sarsa', 'q', 'expected'):
        row = []
        for al in alphas:
            tot = 0
            for k in range(20):
                L = Learner(g, al, .1, method, Rng(500 + 104729 * k + int(al * 10))); L.run(100)
                tot += sum(L.returns) / 100 / 20
            row.append(tot)
        interim[method] = row
    longrun = {}
    for method in ('sarsa', 'q', 'expected'):
        row = []
        for al in alphas:
            tot = 0
            for k in range(3):
                L = Learner(g, al, .1, method, Rng(900 + 7 * k + int(al * 10))); L.run(2000)
                tot += sum(L.returns[1000:]) / 1000 / 3
            row.append(tot)
        longrun[method] = row
    assert interim['expected'][-1] > interim['sarsa'][-1], 'Expected Sarsa tolerates alpha = 1 better than Sarsa'
    out['fig63'] = dict(alphas=alphas, interim=interim, longrun=longrun, interimRuns=20, longRuns=3, longEpisodes=[1001, 2000])

    # maximization bias, Example 6.7: seeded (for the check) and 10,000 runs (for the figure)
    out['maxbiasSeeded'] = dict(q=max_bias(False, 50, 40, 10, .1, .1, 3), double=max_bias(True, 50, 40, 10, .1, .1, 3))
    Lq = max_bias_numpy(False, 300, 10000, 10, .1, .1, 1); Ld = max_bias_numpy(True, 300, 10000, 10, .1, .1, 2)
    assert max(Lq[:50]) > .5 and sum(Ld[200:]) / 100 < .1, (max(Lq[:50]), sum(Ld[200:]) / 100)
    assert sum(Lq[200:]) / 100 > sum(Ld[200:]) / 100
    out['maxbias'] = dict(q=Lq, double=Ld, runs=10000, nB=10, alpha=.1, epsilon=.1)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w') as f:
        json.dump(out, f, separators=(',', ':'))
    print('ok', round(time.time() - t0, 1), 's', 'late returns', out['cliff']['late'],
          'q-learning left peak', round(max(Lq[:50]), 3), 'double late', round(sum(Ld[200:]) / 100, 3), 'q late', round(sum(Lq[200:]) / 100, 3))


if __name__ == '__main__':
    main()
