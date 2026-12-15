"""Lecture 04 · adversarial search. Every number the map shows that is not computed live in
TypeScript is produced here, and the live TypeScript is checked against this file by check.ts.
Run from maps/:  ../.venv/bin/python cs640/04-adversarial-search/sim/solve.py
"""
import json, itertools as it, math, random
from functools import lru_cache
from fractions import Fraction as F
from pathlib import Path
import numpy as np

OUT = Path(__file__).resolve().parent.parent / 'data'
OUT.mkdir(exist_ok=True)
INF = float('inf')

# ---------------------------------------------------------------- game trees
# A tree is a number (leaf) or a list of subtrees. Root is MAX unless stated.
DECK = [[[[5, 6], [7, 4, 5]], [[3]]], [[[6], [6, 9]], [[7]]], [[[5]], [[9, 8], [6]]]]   # slide 25
# AIFCA Fig. 14.6. The text gives h = min(7, 9), i's first leaf 6, j = 11, l's first leaf 5, m's first 4.
# Holes are None and must never be read. j is a MIN node valued 11, so its second leaf is a fill >= 11 (12).
BOOK = [[[[7, 9], [6, None]], [[11, 12], [None, None]]], [[[5, None], [4, None]], [[None, None], [None, None]]]]
QBF = [[[int(x and (y or z)) for z in (0, 1)] for y in (0, 1)] for x in (0, 1)]  # slide 18, root ∀ (MIN)


def minimax(t, mx=True):
    if not isinstance(t, list):
        assert t is not None
        return t
    vals = [minimax(c, not mx) for c in t]
    return max(vals) if mx else min(vals)


def alphabeta(t, a=-INF, b=INF, mx=True, path='', log=None):
    """Slide 26, fail-soft: value=max(child,value); if value>=beta break; alpha=max(alpha,value)."""
    if not isinstance(t, list):
        assert t is not None, 'read a hole at ' + path
        log.append(('leaf', path, t))
        return t
    value = -INF if mx else INF
    for i, c in enumerate(t):
        v = alphabeta(c, a, b, not mx, path + str(i), log)
        if mx:
            value = max(value, v)
            if value >= b:
                log.append(('cut', path, [path + str(j) for j in range(i + 1, len(t))]))
                break
            a = max(a, value)
        else:
            value = min(value, v)
            if value <= a:
                log.append(('cut', path, [path + str(j) for j in range(i + 1, len(t))]))
                break
            b = min(b, value)
    return value


def leaves(t, path=''):
    if not isinstance(t, list):
        return [path]
    return [p for i, c in enumerate(t) for p in leaves(c, path + str(i))]


def run(t, mx=True, a=-INF, b=INF):
    log = []
    v = alphabeta(t, a, b, mx, '', log)
    seen = [p for k, p, _ in log if k == 'leaf']
    allp = leaves(t)
    return dict(value=v, visited=seen, pruned=[p for p in allp if p not in seen], leaves=allp)


deck = run(DECK)
assert minimax(DECK) == 6 and deck['value'] == 6
# The grey leaves of the slide: the third child of MIN(4), the 9 under the second MIN(6), the whole right MAX(8).
deck_vals = [5, 6, 7, 4, 5, 3, 6, 6, 9, 7, 5, 9, 8, 6]
assert [deck_vals[deck['leaves'].index(p)] for p in deck['pruned']] == [5, 9, 9, 8, 6]
assert len(deck['visited']) == 9
book = run(BOOK)
assert book['value'] == 7                       # Example 14.8: the whole procedure returns 7
assert book['visited'] == ['0000', '0001', '0010', '0100', '0101', '1000', '1010']
qbf = run(QBF, mx=False)
assert minimax(QBF, False) == 0 and qbf['value'] == 0

# MTD(f) probes on the deck tree (slides 29-30): a null window around a guess returns a bound.
probes = []
for lo, hi in ((4, 5), (5, 6), (6, 7), (7, 8)):
    if True:
        r = run(DECK, True, lo, hi)
        v = r['value']
        kind = 'exact' if lo < v < hi else ('upper' if v <= lo else 'lower')
        probes.append(dict(window=[lo, hi], value=v, kind=kind, visited=len(r['visited'])))
        true = 6
        assert (kind == 'upper' and true <= v) or (kind == 'lower' and true >= v) or (kind == 'exact' and v == true)

# ---------------------------------------------------------------- uniform trees and move ordering
def uniform(b, d, rng):
    if d == 0:
        return rng.random()
    return [uniform(b, d - 1, rng) for _ in range(b)]


def order(t, mx, how, rng):
    if not isinstance(t, list):
        return t
    kids = [order(c, not mx, how, rng) for c in t]
    if how == 'best':
        kids.sort(key=lambda c: -minimax(c, not mx) if mx else minimax(c, not mx))
    elif how == 'worst':
        kids.sort(key=lambda c: minimax(c, not mx) if mx else -minimax(c, not mx))
    elif how == 'shuffle':
        rng.shuffle(kids)
    return kids


rng = random.Random(640)
uniform_runs = []
for b, d in [(2, 4), (3, 3), (3, 4), (4, 4), (5, 4), (3, 6), (4, 5)]:
    t = uniform(b, d, rng)
    best = len(run(order(t, True, 'best', rng))['visited'])
    worst = len(run(order(t, True, 'worst', rng))['visited'])
    shuf = np.mean([len(run(order(t, True, 'shuffle', rng))['visited']) for _ in range(30)])
    km = b ** math.ceil(d / 2) + b ** (d // 2) - 1      # Knuth & Moore's count for perfect ordering
    assert best == km, (b, d, best, km)
    assert worst <= b ** d and best < worst
    uniform_runs.append(dict(b=b, d=d, all=b ** d, best=best, worst=worst, shuffle=round(float(shuf), 1)))

# ---------------------------------------------------------------- tic-tac-toe
LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]


def winner(p):
    for a, b, c in LINES:
        if p[a] != '.' and p[a] == p[b] == p[c]:
            return 1 if p[a] == 'X' else -1
    return 0 if '.' not in p else None


def turn(p):
    return 'X' if p.count('X') == p.count('O') else 'O'


def kids(p):
    if winner(p) is not None:
        return []
    s = turn(p)
    return [(i, p[:i] + s + p[i + 1:]) for i, c in enumerate(p) if c == '.']


@lru_cache(None)
def value(p):
    w = winner(p)
    if w is not None:
        return w
    vals = [value(q) for _, q in kids(p)]
    return max(vals) if turn(p) == 'X' else min(vals)


def h(p):
    """Our evaluation function (a design choice): lines still open for X minus lines open for O, over 8."""
    w = winner(p)
    if w is not None:
        return w
    return sum(('O' not in ''.join(p[i] for i in L)) - ('X' not in ''.join(p[i] for i in L)) for L in LINES) / 8


class Counter:
    def __init__(s): s.calls = 0; s.leaves = 0


def search(p, mode, a=-INF, b=INF, depth=99, c=None):
    """mode: 'minimax' | 'ab' (row order) | 'best' (hindsight order) | 'first' (MAX always first legal)."""
    c.calls += 1
    w = winner(p)
    if w is not None or depth <= 0:
        c.leaves += 1
        return h(p)
    mx = turn(p) == 'X'
    ks = [q for _, q in kids(p)]
    if mode == 'best':
        ks.sort(key=lambda q: -value(q) if mx else value(q))
    if mode == 'first' and mx:
        ks = ks[:1]
    best = -INF if mx else INF
    for q in ks:
        v = search(q, mode, a, b, depth - 1, c)
        if mx:
            best = max(best, v)
            if mode in ('ab', 'best'):
                if best >= b: break
                a = max(a, best)
        else:
            best = min(best, v)
            if mode in ('ab', 'best'):
                if best <= a: break
                b = min(b, best)
    return best


EMPTY = '.' * 9
ttt = {}
for mode in ('minimax', 'ab', 'best', 'first'):
    c = Counter(); v = search(EMPTY, mode, c=c)
    ttt[mode] = dict(value=v, calls=c.calls, leaves=c.leaves)
assert ttt['minimax'] == dict(value=0, calls=549946, leaves=255168)
assert ttt['ab']['value'] == 0 and ttt['best']['value'] == 0
assert ttt['first']['value'] == -1     # a MAX who always takes the first legal square can be beaten


def depth_limited(p, d, c):
    """Minimax to depth d with the evaluation at the frontier (slide 21). Returns value and best square."""
    mx = turn(p) == 'X'
    best, move = (-INF if mx else INF), None
    for i, q in kids(p):
        v = search(q, 'minimax', depth=d - 1, c=c)
        if (mx and v > best) or (not mx and v < best):
            best, move = v, i
    return best, move


deepening = []
for d in range(1, 10):
    c = Counter(); v, m = depth_limited(EMPTY, d, c)
    deepening.append(dict(depth=d, value=v, move=m, calls=c.calls, leaves=c.leaves,
                          cells=[search(EMPTY[:i] + 'X' + EMPTY[i + 1:], 'minimax', depth=d - 1, c=Counter()) for i in range(9)]))
assert deepening[-1]['value'] == 0

# Exercise 14.2-style position: X to make its fourth move with three blanks (from the film's search).
POS = '.O.XOXOX.'
assert [value(q) for _, q in kids(POS)] == [-1, 0, -1]


def ttt_tree(p):
    ks = kids(p)
    return winner(p) if not ks else [ttt_tree(q) for _, q in ks]


pos_tree = ttt_tree(POS)
assert minimax(pos_tree) == 0

# ---------------------------------------------------------------- normal-form games (AIFCA §14.4)
K = np.array([[.6, .2], [.3, .9]])        # Fig. 14.8, rows kicker L/R, columns keeper L/R, P(goal)
pure_maximin, pure_minimax = K.min(1).max(), K.max(0).min()
assert (pure_maximin, pure_minimax) == (.3, .6)
# Indifference: the keeper's columns equal fixes the kicker's mix and vice versa (Example 14.16).
pk = (K[0, 0] - K[0, 1]) / (K[0, 0] - K[0, 1] - K[1, 0] + K[1, 1])
pg = (K[0, 0] - K[1, 0]) / (K[0, 0] - K[1, 0] - K[0, 1] + K[1, 1])
goal = lambda k, g: .9 * k * g + .3 * k * (1 - g) + .2 * (1 - k) * g + .6 * (1 - k) * (1 - g)
assert abs(pk - .4) < 1e-12 and abs(pg - .3) < 1e-12 and abs(goal(.4, .1) - .48) < 1e-12 and abs(goal(.9, .3) - .48) < 1e-12

# Example 14.15 iterated strict dominance.
G = [[(3, 5), (5, 1), (1, 2)], [(1, 1), (2, 9), (6, 4)], [(2, 6), (4, 7), (0, 8)]]
assert all(G[0][j][0] > G[2][j][0] for j in range(3))                                 # a1 beats c1
assert all(.5 * G[i][0][1] + .5 * G[i][1][1] > G[i][2][1] for i in (0, 1))             # f2 by .5 d2 + .5 e2
assert all(G[0][j][0] > G[1][j][0] for j in (0, 1))                                    # then b1
assert G[0][0][1] > G[0][1][1]                                                          # then e2

# Hawk-dove (Example 14.11, Exercise 14.3): hawk probability R/(R+2D), payoff RD/(R+2D).
for R, D in [(2, 1), (4, 3), (6, 2)]:
    q = F(R, R + 2 * D)
    dove = (1 - q) * F(R, 2); hawk = (1 - q) * R - q * D
    assert dove == hawk == F(R * D, R + 2 * D)
# Football-shopping (Example 14.12, Exercise 14.5): football with 2/3 and 1/3, value 2/3 each.
p1, p2 = F(2, 3), F(1, 3)
assert p2 * 2 == (1 - p2) * 1 and p1 * 1 == (1 - p1) * 2
assert p1 * p2 * 2 + (1 - p1) * (1 - p2) * 1 == F(2, 3)


def pure_nash(M):
    m, n = len(M), len(M[0])
    return [(i, j) for i in range(m) for j in range(n)
            if M[i][j][0] >= max(M[k][j][0] for k in range(m)) and M[i][j][1] >= max(M[i][l][1] for l in range(n))]


EX = {
    '14.4a': [[(10, 10), (110, 0)], [(0, 110), (100, 100)]],
    '14.4b': [[(10, 10), (11, 20)], [(0, 11), (20, 1)]],
    '14.4c': [[(10, 20), (5, 10)], [(7, 11), (20, 12)]],
    '14.6': [[(40, 40), (120, 10), (60, 30)], [(30, 60), (110, 60), (90, 90)], [(30, 110), (100, 100), (70, 120)]],
    '14.7i': [[(2, 11), (10, 10), (3, 12)], [(5, 7), (12, 1), (6, 5)], [(6, 5), (13, 2), (4, 6)]],
    '14.7ii': [[(80, 130), (20, 10), (130, 80)], [(130, 80), (30, 20), (80, 130)], [(20, 10), (100, 100), (30, 20)]],
    '14.13': [[(100, 100), (1100, 0)], [(0, 1100), (1000, 1000)]],
}
nash = {k: pure_nash(v) for k, v in EX.items()}
assert nash['14.4a'] == [(0, 0)] and nash['14.4b'] == [] and nash['14.4c'] == [(0, 0), (1, 1)]
assert nash['14.6'] == [(0, 0), (1, 2)] and nash['14.13'] == [(0, 0)]

# ---------------------------------------------------------------- group decisions and mechanisms
prefs = {'Alice': 'XYZ', 'Bob': 'YZX', 'Cory': 'ZXY'}
votes = {a + b: sum(p.index(a) < p.index(b) for p in prefs.values()) for a, b in ('XY', 'YZ', 'ZX')}
assert votes == {'XY': 2, 'YZ': 2, 'ZX': 2}


def vcg(U):
    U = np.array(U); s = U.sum(0); j = int(s.argmax())
    pay = [int((s - U[i]).max() - (s - U[i])[j]) for i in range(len(U))]
    return dict(day=j, sums=s.tolist(), pay=pay)


TRUE = [[0, 8, 10], [3, 4, 0], [11, 7, 6]]
honest = vcg(TRUE)
assert honest == dict(day=1, sums=[14, 19, 16], pay=[3, 1, 0])
lie = vcg([[0, 2, 10], [3, 4, 0], [11, 7, 6]])
assert lie['day'] == 2 and lie['pay'][0] == 8 and TRUE[0][2] - lie['pay'][0] == 2
commons = [dict(drivers=k, driver=10 - k, walker=1 - k, total=10 * k + (100 - k) - 100 * k) for k in (0, 1, 50, 100)]
assert commons[-1]['total'] == -9000 and commons[-1]['driver'] == -90

# ---------------------------------------------------------------- learning to play (§14.7.2, Fig. 14.11)
def stochastic_policy_iteration(steps, seed):
    """Figure 14.10 for both players of the penalty kick, one state, gamma 0, alpha .1, Q 1, counts 5.
    Rewards: the kicker receives 1 for a goal, the keeper 1 for a save."""
    g = np.random.default_rng(seed)
    counts = np.full((2, 2), 5.0); Q = np.ones((2, 2))
    a = g.integers(2, size=2)          # [kicker action, keeper action], 1 = right
    path = [[.5, .5]]
    for t in range(steps):
        goal = g.random() < K[a[0], a[1]]
        r = [float(goal), 1 - float(goal)]
        nxt = (g.random(2) < counts[:, 1] / counts.sum(1)).astype(int)
        for j in (0, 1):
            Q[j, a[j]] += .1 * (r[j] + 0 * Q[j, nxt[j]] - Q[j, a[j]])
            counts[j, int(np.argmax(Q[j]))] += 1
        a = nxt
        path.append([counts[1, 1] / counts[1].sum(), counts[0, 1] / counts[0].sum()])   # (keeper right, kicker right)
    return np.array(path)


learn = stochastic_policy_iteration(20000, 14)
first = learn[1]
assert sorted(np.round(first, 3).tolist()) in ([.455, .545], [.455, .455], [.545, .545])


def fictitious(steps):
    """Each player best-responds to the other's empirical frequencies (known payoffs)."""
    seen = np.ones((2, 2))         # seen[j] = counts of player j's actions, as observed by the other
    path = []
    for t in range(steps):
        qg = seen[1, 1] / seen[1].sum(); qk = seen[0, 1] / seen[0].sum()
        k = int(goal(1, qg) > goal(0, qg)); gk = int(goal(qk, 1) < goal(qk, 0))
        seen[0, k] += 1; seen[1, gk] += 1
        path.append([seen[1, 1] / seen[1].sum(), seen[0, 1] / seen[0].sum()])
    return np.array(path)


fict = fictitious(4000)
assert abs(fict[-1][0] - .3) < .02 and abs(fict[-1][1] - .4) < .02   # empirical frequencies approach (0.3, 0.4)

idx = np.unique(np.round(np.geomspace(1, len(learn) - 1, 420)).astype(int))
fidx = np.unique(np.round(np.geomspace(1, len(fict) - 1, 260)).astype(int))
data = dict(
    deck=dict(tree=DECK, **deck), book=dict(tree=BOOK, **book), qbf=dict(tree=QBF, **qbf), probes=probes,
    uniform=uniform_runs, ttt=ttt, deepening=deepening, position=dict(board=POS, tree=pos_tree),
    kick=dict(M=K.tolist(), pk=pk, pg=pg, value=.48, pure=[pure_maximin, pure_minimax]),
    nash={k: [list(x) for x in v] for k, v in nash.items()},
    votes=votes, vcg=dict(true=TRUE, honest=honest, lie=lie), commons=commons,
    learn=dict(steps=idx.tolist(), path=np.round(learn[idx], 4).tolist(), first=np.round(first, 3).tolist(),
               last=np.round(learn[-1], 3).tolist()),
    fictitious=dict(steps=(fidx + 1).tolist(), path=np.round(fict[fidx], 4).tolist()),
)
(OUT / 'solved.json').write_text(json.dumps(data, separators=(',', ':')))
print('deck', deck['value'], 'pruned', deck['pruned'])
print('book', book['value'], book['visited'])
print('ttt', ttt)
print('uniform', uniform_runs)
print('deepening', [(r['depth'], r['value'], r['move'], r['calls']) for r in deepening])
print('probes', probes)
print('learn first', first, 'last', learn[-1], 'fict last', fict[-1])
print('all assertions passed')
