"""Reference dynamic programming for the lecture 07 map (Sutton & Barto ch. 4).

Run from maps/:  ../.venv/bin/python cs640/07-optimizing-finite-mdps/sim/solve.py
Writes data/jack.json (Jack's car rental, too heavy to redo live) and data/reference.json
(numbers the TypeScript model must reproduce; checked by sim/check.ts).
Every block asserts the lecture's own equations.
"""
import json, math
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / 'data'
DATA.mkdir(exist_ok=True)
N, E, S, W = range(4)
MOVES = [(-1, 0), (0, 1), (1, 0), (0, -1)]


# --------------------------------------------------------------------------- the gridworld
class Grid:
    """Cells: '.' open, '#' wall, 'x' exit (terminal; reward on entering it is exits[(r,c)]).
    Entering an open cell (or bouncing back into your own) pays r_step.
    Action a goes its way with probability 1 - slip and each perpendicular way with slip / 2."""

    def __init__(self, rows, exits, gamma, slip, r_step):
        self.rows = [r.replace(' ', '') for r in rows]
        self.H, self.W = len(self.rows), len(self.rows[0])
        self.exits, self.gamma, self.slip, self.r_step = exits, gamma, slip, r_step
        self.cells = [(r, c) for r in range(self.H) for c in range(self.W)]
        self.states = [i for i, (r, c) in enumerate(self.cells) if self.rows[r][c] != '#']
        self.n = len(self.cells)
        P = np.zeros((self.n, 4, self.n))
        R = np.zeros((self.n, 4))
        for i, (r, c) in enumerate(self.cells):
            if self.kind(i) != '.':
                continue
            for a in range(4):
                for b, p in ((a, 1 - slip), ((a + 1) % 4, slip / 2), ((a + 3) % 4, slip / 2)):
                    if p == 0:
                        continue
                    j = self.step(i, b)
                    P[i, a, j] += p
                    R[i, a] += p * self.reward(j)
        self.P, self.R = P, R

    def kind(self, i):
        r, c = self.cells[i]
        return self.rows[r][c] if self.rows[r][c] != 'x' else 'x'

    def reward(self, j):
        r, c = self.cells[j]
        return self.exits[(r, c)] if self.rows[r][c] == 'x' else self.r_step

    def step(self, i, a):
        r, c = self.cells[i]
        rr, cc = r + MOVES[a][0], c + MOVES[a][1]
        if not (0 <= rr < self.H and 0 <= cc < self.W) or self.rows[rr][cc] == '#':
            return i
        return rr * self.W + cc

    def q(self, v):
        return self.R + self.gamma * self.P @ v           # q[s, a] = R_s^a + gamma E[v(S') | s, a]

    def live(self):
        return np.array([self.kind(i) == '.' for i in range(self.n)])


def vi_sweeps(g, v0, k):
    out = [v0.copy()]
    for _ in range(k):
        out.append(np.where(g.live(), g.q(out[-1]).max(1), 0.0))
    return out


def greedy(g, v, old=None):
    q = g.q(v)
    best = q.argmax(1)
    if old is not None:  # keep the incumbent when it is still a maximiser (S&B exercise 4.4)
        keep = q[np.arange(g.n), old] >= q.max(1) - 1e-9
        best = np.where(keep, old, best)
    return np.where(g.live(), best, 0)


def p_matrix(g, pi):
    return g.P[np.arange(g.n), pi], g.R[np.arange(g.n), pi]


def evaluate_exact(g, pi):
    P, R = p_matrix(g, pi)
    return np.linalg.solve(np.eye(g.n) - g.gamma * P, R)


def evaluate_iterative(g, pi, v0, theta):
    P, R = p_matrix(g, pi)
    v, k = v0.copy(), 0
    while True:
        u = np.where(g.live(), R + g.gamma * P @ v, 0.0)
        k += 1
        if np.max(abs(u - v)) < theta:
            return u, k
        v = u


def policy_iteration(g, pi0, theta, warm=True):
    pi, v, out = pi0.copy(), np.zeros(g.n), []
    while True:
        v, sweeps = evaluate_iterative(g, pi, v if warm else np.zeros(g.n), theta)
        _, cold = evaluate_iterative(g, pi, np.zeros(g.n), theta)
        out.append(dict(pi=pi.tolist(), v=v.tolist(), sweeps=sweeps, cold=cold))
        new = greedy(g, v, pi)
        if np.array_equal(new, pi):
            return out
        pi = new


def expectimax(g, i, depth):
    """Best expected discounted reward collectable in `depth` steps, by brute-force recursion."""
    if depth == 0 or g.kind(i) != '.':
        return 0.0
    best = -math.inf
    for a in range(4):
        tot = 0.0
        for j in range(g.n):
            p = g.P[i, a, j]
            if p:
                tot += p * (g.reward(j) + g.gamma * expectimax(g, j, depth - 1))
        best = max(best, tot)
    return best


HARBOUR = dict(rows=['. . . . x', '. # . # .', '. . . . .', 'x # x . .', '. . . . .'],
               exits={(0, 4): 10.0, (3, 0): 1.0, (3, 2): -10.0}, gamma=0.9, slip=0.2, r_step=0.0)


def harbour():
    g = Grid(**HARBOUR)
    live = g.live()
    # 1. Value iteration from zero; v* by a long run; the greedy policy's linear solve must agree.
    V = vi_sweeps(g, np.zeros(g.n), 400)
    vstar = V[-1]
    pistar = greedy(g, vstar)
    assert np.allclose(evaluate_exact(g, pistar), vstar, atol=1e-9)
    assert np.allclose(np.where(live, g.q(vstar).max(1), 0), vstar)           # Bellman optimality holds
    # 2. Slide 21: v_i is the best expected return within i steps (independent brute force).
    for i in range(4):
        bf = np.array([expectimax(g, s, i) for s in range(g.n)])
        assert np.allclose(bf, V[i]), i
    # 3. Slide 22 bound and the contraction: two extreme starts squeeze by at most gamma per sweep.
    rmax = max(abs(g.r_step), *map(abs, g.exits.values()))
    for i in range(60):
        assert np.max(abs(V[i] - vstar)) <= g.gamma ** i * rmax / (1 - g.gamma) + 1e-9
    hi = vi_sweeps(g, np.where(live, 50.0, 0.0), 60)
    lo = vi_sweeps(g, np.where(live, -50.0, 0.0), 60)
    gap = [np.max(abs(a - b)) for a, b in zip(hi, lo)]
    assert all(gap[i + 1] <= g.gamma * gap[i] + 1e-9 for i in range(59))
    # Sweeps to the S&B stopping rule (two arrays), theta = 1e-3
    v, k = np.zeros(g.n), 0
    while True:
        u = np.where(live, g.q(v).max(1), 0.0); k += 1
        if np.max(abs(u - v)) < 1e-3:
            break
        v = u
    vi_sweeps_needed = k
    # 4. Policy iteration from "always west", warm and cold starts; each policy no worse (theorem 4.8).
    pis = policy_iteration(g, np.where(live, W, 0), 1e-3)
    exact = [evaluate_exact(g, np.array(p['pi'])) for p in pis]
    for a, b in zip(exact, exact[1:]):
        assert np.min(b - a) > -1e-9
    assert np.array_equal(np.array(pis[-1]['pi'])[live], pistar[live]) or np.allclose(exact[-1], vstar, atol=1e-6)
    # Policy improvement theorem premise at every state for the greedy step.
    for p, ex in zip(pis, exact):
        q = g.q(ex)
        new = greedy(g, ex, np.array(p['pi']))
        assert np.all(q[np.arange(g.n), new][live] >= ex[live] - 1e-9)
    # 5. (I - gamma P)^-1 rows are expected discounted visits; rows sum to sum_t gamma^t P(alive)
    pi_rand = np.full((g.n, 4), .25)
    P = (g.P * pi_rand[:, :, None]).sum(1)
    Nvis = np.linalg.inv(np.eye(g.n) - g.gamma * P)
    acc = sum(np.linalg.matrix_power(g.gamma * P, t) for t in range(600))
    assert np.allclose(Nvis, acc, atol=1e-8)
    print('harbour  v* at (4,0) = %.4f  VI sweeps %d  PI %d policies, eval sweeps %s'
          % (vstar[20], vi_sweeps_needed, len(pis), [(p['sweeps'], p['cold']) for p in pis]))
    print('         v1..v3 at (2,0):', [round(V[i][10], 4) for i in range(4)], ' greedy flips at (2,0):',
          [int(greedy(g, V[i])[10]) for i in range(12)])
    return dict(v1=V[1].tolist(), v2=V[2].tolist(), v3=V[3].tolist(), vstar=vstar.tolist(), viSweeps=vi_sweeps_needed,
                pi=[dict(pi=p['pi'], sweeps=p['sweeps'], cold=p['cold']) for p in pis],
                gap=gap[:20], q10=g.q(V[3])[10].tolist(), visits10=Nvis[10].tolist())


# --------------------------------------------------------------------------- S&B Figure 4.1
def figure41():
    g = Grid(rows=['x...', '....', '....', '...x'], exits={(0, 0): -1.0, (3, 3): -1.0}, gamma=1.0, slip=0.0, r_step=-1.0)
    P = g.P.mean(1); R = g.R.mean(1)
    v, out = np.zeros(16), {0: np.zeros(16)}
    for k in range(1, 2001):
        v = np.where(g.live(), R + P @ v, 0.0)
        if k in (1, 2, 3, 10):
            out[k] = v.copy()
    out['inf'] = v
    book = {1: [0, -1, -1, -1], 2: [0, -1.7, -2, -2], 3: [0, -2.4, -2.9, -3], 10: [0, -6.1, -8.4, -9.0],
            'inf': [0, -14, -20, -22]}
    for k, row in book.items():   # first row of each panel of Figure 4.1, to the book's rounding
        got = out[k][:4]
        assert np.allclose(got, row, atol=0.06 if k != "inf" else 0.5), (k, got)
    q = g.q(out['inf'])
    assert abs(q[11, S] + 1) < 1e-6 and abs(q[7, S] + 15) < 1e-6    # exercise 4.1
    # Exercise 4.2: add state 15 below 13 (left->12, up->13, right->14, down->15): v(15) = -20
    v15 = (-4 + out['inf'][12] + out['inf'][13] + out['inf'][14]) / 3
    assert abs(v15 + 20) < 1e-6
    print('fig 4.1  v_inf row 1:', np.round(out['inf'][:4], 3), ' q(11,down) =', round(q[11, S], 4), ' q(7,down) =', round(q[7, S], 4))
    return {str(k): v.tolist() for k, v in out.items()}


# --------------------------------------------------------------------------- S&B Example 4.3 (gambler)
def gambler(ph, theta=1e-10):
    v = np.zeros(101); v[100] = 1.0
    sweeps, k = {}, 0
    while True:
        k += 1
        delta = 0.0
        for s in range(1, 100):          # in place, as in the book's box
            stakes = np.arange(1, min(s, 100 - s) + 1)
            best = np.max(ph * v[s + stakes] + (1 - ph) * v[s - stakes])
            delta = max(delta, abs(best - v[s])); v[s] = best
        if k <= 3:
            sweeps[k] = v.copy()
        if delta < theta:
            break
    stakes = []
    for s in range(1, 100):
        a = np.arange(1, min(s, 100 - s) + 1)
        q = ph * v[s + a] + (1 - ph) * v[s - a]
        stakes.append(int(a[np.argmax(q >= q.max() - 1e-9)]))
    assert np.all(np.diff(v) >= -1e-12)
    if ph == .4:
        assert abs(v[50] - .4) < 1e-9 and stakes[49] == 50
    return dict(sweeps=k, v1=sweeps[1][1:100].tolist(), vfinal=v[1:100].tolist(), stakes=stakes)


# --------------------------------------------------------------------------- S&B Example 4.2 (Jack)
def jack():
    cap, gamma = 20, .9

    def pois(mu):
        p = np.array([math.exp(-mu) * mu ** i / math.factorial(i) for i in range(cap + 1)])
        return p

    def location(req, ret):
        P = np.zeros((cap + 1, cap + 1)); R = np.zeros(cap + 1)
        pr, pt = pois(req), pois(ret)
        pr_tail = np.r_[pr[:cap], 1 - pr[:cap].sum()]       # P(request = n), n < cap; tail lumped at cap
        pt_tail = np.r_[pt[:cap], 1 - pt[:cap].sum()]
        for m in range(cap + 1):
            for d, p in enumerate(pr_tail):
                rented = min(d, m)
                R[m] += 10 * rented * p
                for b, q in enumerate(pt_tail):
                    P[m, min(cap, m - rented + b)] += p * q
        assert np.allclose(P.sum(1), 1)
        return P, R

    P1, R1 = location(3, 3)
    P2, R2 = location(4, 2)
    n1, n2 = np.indices((cap + 1, cap + 1))
    acts = np.arange(-5, 6)

    def qall(V):
        Emid = R1[:, None] + R2[None, :] + gamma * P1 @ V @ P2.T          # value after moving, before the day
        out = np.full((11, cap + 1, cap + 1), -np.inf)
        for k, a in enumerate(acts):
            ok = (a <= n1) & (-a <= n2)
            m1 = np.clip(n1 - a, 0, cap); m2 = np.clip(n2 + a, 0, cap)
            out[k] = np.where(ok, Emid[m1, m2] - 2 * abs(a), -np.inf)
        return out

    pi = np.zeros((cap + 1, cap + 1), int)
    V = np.zeros((cap + 1, cap + 1))
    policies, sweeps, changes = [], [], []
    while True:
        policies.append(pi.copy())
        k = 0
        while True:
            Q = qall(V)
            U = Q[pi + 5, n1, n2]
            k += 1
            if np.max(abs(U - V)) < 1e-4:
                V = U
                break
            V = U
        sweeps.append(k)
        Q = qall(V)
        best = Q.argmax(0) - 5
        keep = Q[pi + 5, n1, n2] >= Q.max(0) - 1e-9
        new = np.where(keep, pi, best)
        changes.append(int((new != pi).sum()))
        if changes[-1] == 0:
            break
        pi = new
    assert np.max(abs(qall(V).max(0) - V)) < 1e-2        # Bellman optimality at the end
    print('jack     %d policies, eval sweeps %s, changes %s, v range %.1f..%.1f, pi4[20,0]=%d'
          % (len(policies), sweeps, changes, V.min(), V.max(), policies[-1][20, 0]))
    return dict(policies=[p.tolist() for p in policies], v=np.round(V, 3).tolist(), sweeps=sweeps, changes=changes[:-1])


if __name__ == '__main__':
    ref = dict(harbour=harbour(), fig41=figure41(), gambler40=gambler(.4))
    g = ref['gambler40']
    print('gambler  p_h=.4: %d sweeps, v(50)=%.4f, stake(50)=%d, stake(51)=%d' % (g['sweeps'], g['vfinal'][49], g['stakes'][49], g['stakes'][50]))
    (DATA / 'reference.json').write_text(json.dumps(ref))
    (DATA / 'jack.json').write_text(json.dumps(jack(), separators=(',', ':')))
    print('wrote data/reference.json, data/jack.json')
