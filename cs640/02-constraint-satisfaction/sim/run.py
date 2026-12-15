"""Reference computations for the CS640 lecture 02 map (constraint satisfaction).

Run from maps/cs640/02-constraint-satisfaction:  ../../../.venv/bin/python sim/run.py
Writes data/maze.json (the slide-3 maze, read from the slide image) and data/reference.json
(results the TypeScript solvers in src/csp.ts must reproduce; sim/check.mjs compares them).
Every number is asserted against brute force or against the reading's printed values.
"""
import heapq, itertools, json, math, os, random
from collections import deque
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
OUT = os.path.join(HERE, '..', 'data')
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- the slide-3 maze
img = np.asarray(Image.open(os.path.join(ROOT, 'content/cs640/02-constraint-satisfaction-slides/slide-03.jpg')).convert('L'))
R, C = 35, 50
ys = (231 + (np.arange(R) + .5) * 397 / R).astype(int)
xs = (340 + (np.arange(C) + .5) * 568 / C).astype(int)
walls = img[np.ix_(ys, xs)] < 60
START, GOAL = (0, 0), (R - 1, C - 1)
assert not walls[START] and not walls[GOAL]


def nbrs(p):
    y, x = p
    for v in ((y, x + 1), (y + 1, x), (y, x - 1), (y - 1, x)):
        if 0 <= v[0] < R and 0 <= v[1] < C and not walls[v]:
            yield v


def h(p):  # Manhattan distance to the goal: never more than the true 4-connected cost
    return abs(GOAL[0] - p[0]) + abs(GOAL[1] - p[1])


def search(w):
    """Best-first search on f = g + w*h with unit edge costs. w=0 is uniform cost (= BFS here)."""
    frontier = [(0, 0, 0, START)]
    best, parent, order, serial = {START: 0}, {START: None}, [], 0
    closed = set()
    while frontier:
        f, _, g, p = heapq.heappop(frontier)
        if p in closed:
            continue
        closed.add(p)
        order.append(p)
        if p == GOAL:
            break
        for v in nbrs(p):
            if g + 1 < best.get(v, 1e9):
                best[v] = g + 1
                parent[v] = p
                serial += 1
                heapq.heappush(frontier, (g + 1 + w * h(v), serial, g + 1, v))
    path, p = [], GOAL
    while p is not None:
        path.append(p)
        p = parent[p]
    return len(order), len(path) - 1


# exact distances from the goal (BFS) -> admissibility check
dist = {GOAL: 0}
q = deque([GOAL])
while q:
    p = q.popleft()
    for v in nbrs(p):
        if v not in dist:
            dist[v] = dist[p] + 1
            q.append(v)
assert START in dist
assert all(h(p) <= d for p, d in dist.items()), 'Manhattan must be admissible'
maze = {}
for w in (0, 1, 2, 5, 50):
    maze[str(w)] = search(w)
assert maze['0'][1] == maze['1'][1] == dist[START], 'admissible A* returns an optimal path'
assert maze['1'][0] < maze['0'][0], 'a heuristic saves expansions'
print('maze', dist[START], maze)
json.dump({'rows': R, 'cols': C, 'walls': ''.join('1' if b else '0' for b in walls.flatten()),
           'start': START, 'goal': GOAL, 'optimal': dist[START]}, open(os.path.join(OUT, 'maze.json'), 'w'))

# ---------------------------------------------------------------- CSPs

def binary(a, b, f, label):
    return {'scope': [a, b], 'f': f, 'label': label}


def unary(a, f, label):
    return {'scope': [a], 'f': f, 'label': label}


courier = {
    'vars': ['X1', 'X2', 'X3'], 'doms': [[1, 2], [9, 10], [11, 12]],
    'cons': [binary(0, 1, lambda x1, x2: x1 != 1 or x2 >= 10, 'X1=1 ⇒ X2≥10'),
             binary(1, 2, lambda x2, x3: x3 >= x2 + 2, 'X3 ≥ X2+2'),
             unary(2, lambda x3: x3 <= 11, 'X3 ≤ 11')]}
chain = {'vars': ['A', 'B', 'C'], 'doms': [[1, 2, 3, 4]] * 3,
         'cons': [binary(0, 1, lambda a, b: a < b, 'A<B'), binary(1, 2, lambda b, c: b < c, 'B<C')]}
triangle = {'vars': ['A', 'B', 'C'], 'doms': [[1, 2, 3, 4]] * 3,
            'cons': [binary(0, 1, lambda a, b: a == b, 'A=B'), binary(1, 2, lambda b, c: b == c, 'B=C'),
                     binary(0, 2, lambda a, c: a != c, 'A≠C')]}
A, B, Cv, D, E = range(5)
five = {'vars': list('ABCDE'), 'doms': [[1, 2, 3, 4]] * 5,
        'cons': [unary(B, lambda b: b != 3, 'B≠3'), unary(Cv, lambda c: c != 2, 'C≠2'),
                 binary(A, B, lambda a, b: a != b, 'A≠B'), binary(B, Cv, lambda b, c: b != c, 'B≠C'),
                 binary(Cv, D, lambda c, d: c < d, 'C<D'), binary(A, D, lambda a, d: a == d, 'A=D'),
                 binary(E, A, lambda e, a: e < a, 'E<A'), binary(E, B, lambda e, b: e < b, 'E<B'),
                 binary(E, Cv, lambda e, c: e < c, 'E<C'), binary(E, D, lambda e, d: e < d, 'E<D'),
                 binary(B, D, lambda b, d: b != d, 'B≠D')]}
WORDS = 'add age aid aim air are arm art bad bat bee boa dim ear eel eft lee oaf'.split()
cross = {'vars': ['1a', '4a', '5a', '1d', '2d', '3d'], 'doms': [WORDS] * 6, 'cons': []}
for r in range(3):
    for c in range(3):
        cross['cons'].append(binary(r, 3 + c, (lambda r, c: lambda a, d: a[c] == d[r])(r, c),
                                    f"{cross['vars'][r]}[{c+1}] = {cross['vars'][3+c]}[{r+1}]"))


def alldiff(*v):
    return len(set(v)) == len(v)


def sudoku(givens):
    s = {'vars': [f'r{i//4+1}c{i%4+1}' for i in range(16)], 'doms': [], 'cons': []}
    for i in range(16):
        s['doms'].append([givens[i]] if givens[i] else [1, 2, 3, 4])
    groups = [[r * 4 + c for c in range(4)] for r in range(4)] + [[r * 4 + c for r in range(4)] for c in range(4)]
    groups += [[(br * 2 + r) * 4 + bc * 2 + c for r in range(2) for c in range(2)] for br in range(2) for bc in range(2)]
    names = [f'row {i+1}' for i in range(4)] + [f'col {i+1}' for i in range(4)] + [f'box {i+1}' for i in range(4)]
    for g, n in zip(groups, names):
        s['cons'].append({'scope': g, 'f': alldiff, 'label': 'alldiff ' + n})
    return s


def holds(con, assign):
    return con['f'](*[assign[v] for v in con['scope']])


def worlds(csp):
    """Conflict count of every total assignment, row-major in variable order."""
    out = []
    for vals in itertools.product(*csp['doms']):
        out.append(sum(not holds(c, vals) for c in csp['cons']))
    return out


def solutions(csp):
    return [list(v) for v in itertools.product(*csp['doms']) if all(holds(c, v) for c in csp['cons'])]


def arcs(csp):
    return [(x, k) for k, c in enumerate(csp['cons']) for x in c['scope']]


def revise(csp, dom, x, k):
    c = csp['cons'][k]
    others = [v for v in c['scope'] if v != x]
    keep = []
    for val in dom[x]:
        ok = False
        for combo in itertools.product(*[dom[o] for o in others]):
            a = dict(zip(others, combo))
            a[x] = val
            if c['f'](*[a[v] for v in c['scope']]):
                ok = True
                break
        if ok:
            keep.append(val)
    return keep


def gac(csp, dom=None, todo=None, front=True):
    """Fig. 4.4. Arcs re-added after a pruning go to the front (as in AIFCA ex. 4.18) or the back."""
    dom = [list(d) for d in (dom or csp['doms'])]
    todo = list(todo if todo is not None else arcs(csp))
    trace = []
    while todo:
        x, k = todo.pop(0)
        nd = revise(csp, dom, x, k)
        added = []
        if nd != dom[x]:
            for k2, c2 in enumerate(csp['cons']):
                if k2 == k or x not in c2['scope']:
                    continue
                for z in c2['scope']:
                    if z != x and (z, k2) not in todo:
                        added.append((z, k2))
            todo = added + todo if front else todo + added
        trace.append([x, k, [v for v in dom[x] if v not in nd], [list(a) for a in added]])
        dom[x] = nd
    return dom, trace


def backtrack(csp, order):
    """Fig. 4.1 on a static variable order; counts nodes (assignments tried) and finds all solutions."""
    n = len(csp['vars'])
    nodes, sols = 0, []

    def rec(i, assign):
        nonlocal nodes
        if i == n:
            sols.append([assign[v] for v in range(n)])
            return
        var = order[i]
        for val in csp['doms'][var]:
            nodes += 1
            assign[var] = val
            done = set(order[:i + 1])
            ok = all(holds(c, assign) for c in csp['cons'] if var in c['scope'] and set(c['scope']) <= done)
            if ok:
                rec(i + 1, assign)
            del assign[var]

    rec(0, {})
    return nodes, sorted(sols)


def degree(csp, v):
    return sum(v in c['scope'] for c in csp['cons'])


def split_solve(csp, halves=True):
    """Fig. 4.6 (all solutions): GAC, then split the smallest non-singleton domain (ties: most constraints)."""
    nodes, sols = 0, []

    def rec(dom, todo):
        nonlocal nodes
        nodes += 1
        dom, _ = gac(csp, dom, todo)
        if any(not d for d in dom):
            return
        if all(len(d) == 1 for d in dom):
            sols.append([d[0] for d in dom])
            return
        x = min((v for v in range(len(dom)) if len(dom[v]) > 1), key=lambda v: (len(dom[v]), -degree(csp, v), v))
        parts = [dom[x][:len(dom[x]) // 2], dom[x][len(dom[x]) // 2:]] if halves else [[v] for v in dom[x]]
        td = [(z, k) for k, c in enumerate(csp['cons']) if x in c['scope'] for z in c['scope'] if z != x]
        for p in parts:
            d2 = [list(d) for d in dom]
            d2[x] = p
            rec(d2, td)

    rec(csp['doms'], None)
    return nodes, sorted(sols)


def eliminate(csp, order):
    """Fig. 4.7 after unary constraints are applied to the domains (as fig. 4.5 is drawn).
    Returns the scope and row count of each projected constraint and the solution count."""
    dom = [list(d) for d in csp['doms']]
    rels = []
    for c in csp['cons']:
        if len(c['scope']) == 1:
            dom[c['scope'][0]] = [v for v in dom[c['scope'][0]] if c['f'](v)]
    for c in csp['cons']:
        if len(c['scope']) > 1:
            sc = list(c['scope'])
            rows = [r for r in itertools.product(*[dom[v] for v in sc]) if c['f'](*r)]
            rels.append((sc, rows))
    for v in range(len(dom)):  # every variable keeps a unary relation so nothing is lost
        rels.append(([v], [(x,) for x in dom[v]]))
    steps, saved = [], []

    def join(a, b):
        sa, ra = a
        sb, rb = b
        sc = sa + [v for v in sb if v not in sa]
        rows = []
        for x in ra:
            for y in rb:
                m = dict(zip(sa, x))
                if all(m.get(v, yv) == yv for v, yv in zip(sb, y)):
                    m.update(zip(sb, y))
                    rows.append(tuple(m[v] for v in sc))
        return sc, rows

    for x in order:
        mine = [r for r in rels if x in r[0]]
        rels = [r for r in rels if x not in r[0]]
        R = mine[0]
        for r in mine[1:]:
            R = join(R, r)
        keep = [v for v in R[0] if v != x]
        idx = [R[0].index(v) for v in keep]
        NR = (keep, sorted(set(tuple(row[i] for i in idx) for row in R[1])))
        steps.append([x, [len(m[0]) for m in mine], sorted(keep), len(R[1]), len(NR[1])])
        saved.append(R)
        rels.append(NR)
    # count solutions by joining everything back
    S = rels[0]
    for r in rels[1:]:
        S = join(S, r)
    for R in reversed(saved):
        S = join(S, R)
    n = len(dom)
    sols = sorted([list(row[S[0].index(v)] for v in range(n)) for row in S[1]])
    return steps, sols


def conflicts(csp, vals):
    return sum(not holds(c, vals) for c in csp['cons'])


# ---------------------------------------------------------------- checks on the presets
ref = {'maze': maze}
for name, csp in [('courier', courier), ('chain', chain), ('triangle', triangle), ('five', five)]:
    sols = solutions(csp)
    dom, trace = gac(csp)
    dom2, _ = gac(csp, front=False)
    assert dom == dom2, 'GAC reaches the same closure in any order'
    for s in sols:  # GAC never removes a value that appears in a solution
        assert all(s[i] in dom[i] for i in range(len(s)))
    orders = {''.join(map(str, o)): backtrack(csp, list(o))[0] for o in itertools.permutations(range(len(csp['vars'])))} if len(csp['vars']) <= 3 else {}
    bt = backtrack(csp, list(range(len(csp['vars']))))
    assert bt[1] == sols
    sp = split_solve(csp)
    assert sp[1] == sols
    sp1 = split_solve(csp, halves=False)
    assert sp1[1] == sols
    ve = eliminate(csp, list(range(len(csp['vars']))))
    assert ve[1] == sols, name
    ref[name] = {'solutions': sols, 'gac': dom, 'gacTrace': trace, 'backtrack': bt[0], 'orders': orders,
                 'split': sp[0], 'splitValues': sp1[0], 've': ve[0], 'worlds': worlds(csp)}
    print(name, 'solutions', sols, 'gac', dom, 'bt nodes', bt[0], 'split nodes', sp[0], sp1[0])

# slide 28: GAC alone solves the courier problem
assert ref['courier']['gac'] == [[2], [9], [11]]
# AIFCA ex. 4.18, in the book's order of arcs
assert ref['chain']['gac'] == [[1, 2], [2, 3], [3, 4]]
assert [t[:3] for t in ref['chain']['gacTrace']] == [[0, 0, [4]], [1, 0, [1]], [1, 1, [4]], [0, 0, [3]], [2, 1, [1, 2]]]
# ex. 4.19: unique solution A=4,B=2,C=3,D=4,E=1
assert ref['five']['gac'] == [[4], [2], [3], [4], [1]] and ref['five']['solutions'] == [[4, 2, 3, 4, 1]]
# ex. 4.20: arc consistent, no solution
assert ref['triangle']['gac'] == [[1, 2, 3, 4]] * 3 and ref['triangle']['solutions'] == []
# ex. 4.12: four solutions, 64 total assignments for generate and test
assert len(ref['chain']['solutions']) == 4 and len(ref['chain']['worlds']) == 64
# ex. 4.10: 4^5 = 1024
assert len(ref['five']['worlds']) == 1024
# ex. 4.22: eliminating B from A<B, B<C gives AC = {13,14,24}
st, _ = eliminate(chain, [1, 0, 2])
assert st[0][2] == [0, 2] and st[0][4] == 3, st
# ex. 4.23: elimination order A,C,D,E creates scopes BDE, BDE, BE, B
st, _ = eliminate(five, [A, Cv, D, E, B])
assert [s[2] for s in st[:4]] == [[B, D, E], [B, D, E], [B, E], [B]], st
ref['veFive'] = st
st2, _ = eliminate(five, [B, Cv, A, E, D])
assert [s[2] for s in st2[:4]] == [[A, Cv, D, E], [A, D, E], [D, E], [D]], st2
ref['veFiveB'] = st2

# crossword (exercise 4.1, fig. 4.14 inferred as a full 3x3 grid from its numbering)
cs = backtrack(cross, list(range(6)))[1]
cdom, _ = gac(cross)
assert sorted(cs) == sorted(split_solve(cross)[1])
ref['crossword'] = {'solutions': cs, 'gac': cdom}
print('crossword', cs, [len(d) for d in cdom])
assert len(cs) >= 1

# 4x4 sudoku: pick the first puzzle with the fewest givens (in a fixed scan) with a unique solution that GAC alone
# does not finish, so splitting has work to do.
full = [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1]
chosen, fallback = None, None
for cells in itertools.chain(*(itertools.combinations(range(16), n) for n in (4, 5, 6))):
    g = [full[i] if i in cells else 0 for i in range(16)]
    s = sudoku(g)
    d, _ = gac(s)
    if any(not x for x in d):
        continue
    if len(split_solve(s)[1]) != 1:
        continue
    if all(len(x) == 1 for x in d):
        fallback = fallback or g
        continue
    chosen = g
    break
chosen = chosen or fallback
assert chosen
sd = sudoku(chosen)
sdom, _ = gac(sd)
ssp = split_solve(sd)
assert ssp[1] == [full] and backtrack(sd, list(range(16)))[1] == [full]
ref['sudoku'] = {'givens': chosen, 'gac': sdom, 'split': ssp[0], 'solution': full}
print('sudoku givens', chosen, 'gac sizes', [len(x) for x in sdom], 'split nodes', ssp[0])

# ---------------------------------------------------------------- local search (ex. 4.24)
walk = [[2, 2, 3, 2, 1], [2, 4, 3, 2, 1], [2, 4, 3, 4, 1], [4, 4, 3, 4, 1], [4, 2, 3, 4, 1]]
evals = [conflicts(five, w) for w in walk]
assert evals == [3, 1, 2, 2, 0], evals


def neighbours(csp, vals):
    for i, d in enumerate(csp['doms']):
        for v in d:
            if v != vals[i]:
                yield vals[:i] + [v] + vals[i + 1:]


# The printed walk: the first and last moves are best successors; at the local minimum 24321 the
# book steps to D=4 (2 conflicts) although C=1 keeps 1 conflict (a sideways move), and from 24341 it
# changes A rather than undoing D. We show the walk as printed with its true evaluations.
best_next = [min(conflicts(five, n) for n in neighbours(five, a)) for a in walk[:-1]]
assert best_next == [1, 1, 1, 0], best_next
assert evals[1] == best_next[0] and evals[4] == best_next[3]
ref['walk'] = {'states': walk, 'evals': evals, 'bestNext': best_next}

# table 4.1: probability of accepting a k-worse step at temperature T
table = {str(T): [math.exp(-k / T) for k in (1, 2, 3)] for T in (10, 1, .25, .1)}
book = {'10': [.9, .82, .74], '1': [.37, .14, .05], '0.25': [.018, .0003, .000006], '0.1': [.00005, 2e-9, 9e-14]}
for T in book:
    for got, want in zip(table[T], book[T]):
        assert abs(got - want) / want < .15, (T, got, want)
ref['anneal'] = table
assert abs(10 * .99 ** 500 - .07) < .005  # geometric cooling example
# random restart: 1 - (1-p)^n
rr = {'0.5,5': 1 - .5 ** 5, '0.5,10': 1 - .5 ** 10, '0.1,10': 1 - .9 ** 10, '0.1,44': 1 - .9 ** 44}
assert abs(rr['0.5,5'] - .969) < .001 and rr['0.5,10'] > .999 and abs(rr['0.1,10'] - .65) < .01 and abs(rr['0.1,44'] - .99) < .001
ref['restart'] = rr

# run-time distributions on the five-delivery problem, 1000 runs of at most 1000 steps (fig. 4.10 setup)
rng = random.Random(640)
cons_of = [[k for k, c in enumerate(five['cons']) if v in c['scope']] for v in range(5)]


def run_once(kind, limit=1000):
    vals = [rng.choice(d) for d in five['doms']]
    for step in range(limit + 1):
        bad = [k for k, c in enumerate(five['cons']) if not holds(c, vals)]
        if not bad:
            return step
        if step == limit:
            return None
        greedy = kind == 'best' or (kind == 'mix' and rng.random() < .5)
        if greedy:  # two-stage: a variable in the most conflicts, then its best value
            counts = [sum(k in bad for k in cons_of[v]) for v in range(5)]
            top = max(counts)
            var = rng.choice([v for v in range(5) if counts[v] == top])
        else:  # any conflict: a random variable of a random violated constraint
            var = rng.choice(five['cons'][rng.choice(bad)]['scope'])
        others = [v for v in five['doms'][var] if v != vals[var]]  # a step always changes the value
        scores = []
        for v in others:
            t = vals[:]
            t[var] = v
            scores.append(conflicts(five, t))
        m = min(scores)
        vals[var] = rng.choice([v for v, s in zip(others, scores) if s == m])


rtd = {}
for kind in ('best', 'any', 'mix'):
    runs = [run_once(kind) for _ in range(1000)]
    rtd[kind] = [sum(r is not None and r <= b for r in runs) / 1000 for b in (1, 2, 5, 10, 20, 50, 100, 200, 500, 1000)]
print('rtd', rtd)
assert rtd['best'][-1] < .7 and rtd['any'][-1] > .99 and rtd['mix'][-1] > .99, 'greedy alone stalls in local minima; any-conflict keeps moving'
ref['rtd'] = rtd

# ---------------------------------------------------------------- soft constraints (ex. 4.30, 4.31)
c1 = {(1, 1): 5, (1, 2): 2, (1, 3): 2, (2, 1): 0, (2, 2): 4, (2, 3): 3}
c2 = {(1, 1): 5, (1, 2): 2, (2, 1): 0, (2, 2): 4, (3, 1): 2, (3, 2): 0}
c3 = {(1, 1): 3, (1, 2): 0, (2, 1): 2, (2, 2): 2, (3, 1): 2, (3, 2): 4}


def cost(a, b, c, d):
    return c1[a, b] + c2[b, c] + c3[b, d] + (3 if a == c else 0)


assert c1[1, 1] + c2[1, 2] == 7 and c1[1, 1] + c2[1, 2] + c3[1, 1] == 10  # ex. 4.31
allc = sorted((cost(a, b, c, d), (a, b, c, d)) for a in (1, 2) for b in (1, 2, 3) for c in (1, 2) for d in (1, 2))
best = allc[0][0]
ref['soft'] = {'best': best, 'optima': [list(x[1]) for x in allc if x[0] == best], 'worst': allc[-1][0]}
print('soft', ref['soft'])

json.dump(ref, open(os.path.join(OUT, 'reference.json'), 'w'), ensure_ascii=False)
print('ok')
