"""Builds every data file the map loads and asserts the numbers against AIFCA chapter 3.

Run from maps/:  ../.venv/bin/python cs640/01-state-based-search/sim/build.py
Writes cs640/01-state-based-search/data/{graphs,robot,road,reference}.json
"""
from __future__ import annotations
import json, math, os, random
import numpy as np
from search import Graph, run_algo, cost_to_goal, fmt, INF

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data')
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- the book's delivery graph
# Fig 3.3 arcs and costs (Example 3.6) and the heuristic of Example 3.14. Node positions are ours.
L = 'ABCDEFGHJ'
ix = {c: i for i, c in enumerate(L)}
book_arcs = [('A', 'B', 2), ('A', 'C', 3), ('A', 'D', 4), ('B', 'E', 2), ('B', 'F', 3), ('C', 'J', 7),
             ('D', 'H', 4), ('F', 'D', 2), ('H', 'G', 3), ('J', 'G', 4)]
book_h = dict(A=7, B=5, C=9, D=6, E=3, F=5, G=0, H=3, J=4)
pos = dict(A=(-12, 7), B=(-6, 1), C=(-8, 9.5), D=(-1, 6), E=(-10, -6), F=(1, -2), G=(12, -3), H=(6, 2.5), J=(3, 10))


def book(extra=()):
    arcs = [(ix[a], ix[b], c) for a, b, c in list(book_arcs) + list(extra)]
    return Graph(L, arcs, [book_h[c] for c in L], ix['A'], ix['G'])


G = book()
names = lambda run, ids: [fmt(G, run, i) for i in ids]

# Example 3.9 (breadth-first)
r = run_algo(G, 'bfs')
fr = [names(r, e['frontier']) for e in r.events]
assert fr[0] == ['AB', 'AC', 'AD'], fr[0]
assert fr[3] == ['ABE', 'ABF', 'ACJ', 'ADH'], fr[3]
assert fr[7] == ['ABFD', 'ACJG', 'ADHG'], fr[7]
assert fmt(G, r, r.result) == 'ACJG' and r.expanded == 9
# Example 3.11 (depth-first, alphabetical)
r = run_algo(G, 'dfs')
fr = [names(r, e['frontier']) for e in r.events]
assert fr[:3] == [['AB', 'AC', 'AD'], ['ABE', 'ABF', 'AC', 'AD'], ['ABF', 'AC', 'AD']], fr[:3]
assert fr[3:6] == [['ABFD', 'AC', 'AD'], ['ABFDH', 'AC', 'AD'], ['ABFDHG', 'AC', 'AD']]
assert fmt(G, r, r.result) == 'ABFDHG' and r.expanded == 6
# Example 3.13 (lowest-cost-first): order of expansion and the returned path
r = run_algo(G, 'lcfs')
seq = [fmt(G, r, e['path']) for e in r.events]
assert seq == ['A', 'AB', 'AC', 'ABE', 'AD', 'ABF', 'ABFD', 'ADH', 'ACJ', 'ADHG'], seq
assert r.paths[r.result]['cost'] == 11
costs = [[r.paths[i]['cost'] for i in e['frontier']] for e in r.events]
assert costs[0] == [2, 3, 4] and costs[1] == [3, 4, 4, 5]
# Example 3.16 (A*)
r = run_algo(G, 'astar')
f = lambda run, i: run.paths[i]['cost'] + G.h[run.paths[i]['nodes'][-1]]
fr = [[(fmt(G, r, i), f(r, i)) for i in e['frontier']] for e in r.events]
assert fr[0] == [('AB', 7), ('AD', 10), ('AC', 12)], fr[0]
assert fr[1] == [('ABE', 7), ('ABF', 10), ('AD', 10), ('AC', 12)], fr[1]
assert fr[3] == [('AD', 10), ('AC', 12), ('ABFD', 13)], fr[3]
assert fr[4] == [('ADH', 11), ('AC', 12), ('ABFD', 13)]
assert fr[5] == [('ADHG', 11), ('AC', 12), ('ABFD', 13)]
assert fmt(G, r, r.result) == 'ADHG' and r.expanded == 6
assert all(fmt(G, r, e['path']) != 'AC' for e in r.events)  # "the path to C was never selected"
# Example 3.14: h is admissible, exact at H; E has no path
ctg = cost_to_goal(G)
assert [ctg[ix[c]] for c in 'GHJD'] == [0, 3, 4, 7]  # Example 3.21
assert ctg[ix['E']] == INF
assert all(G.h[i] <= ctg[i] for i in range(G.n)) and G.h[ix['H']] == ctg[ix['H']]
assert (2 + ctg[ix['B']], 3 + ctg[ix['C']], 4 + ctg[ix['D']]) == (14, 14, 11)  # Example 3.22
# The book's h is not only admissible but consistent on every arc of Fig 3.3
assert all(G.h[u] <= c + G.h[v] for u, v, c in G.arcs)

# Example 3.12: a return arc F -> B makes depth-first loop forever
G2 = book([('F', 'B', 3)])
r = run_algo(G2, 'dfs')
fr = [[fmt(G2, r, i) for i in e['frontier']] for e in r.events]
assert fr[3] == ['ABFB', 'ABFD', 'AC', 'AD'] and fr[4] == ['ABFBE', 'ABFBF', 'ABFD', 'AC', 'AD']
assert not r.halted
assert run_algo(G2, 'dfs', 'cycle').halted
assert not run_algo(G2, 'greedy').halted  # greedy also cycles among B, E, F
r = run_algo(G2, 'astar')  # Example 3.17: path cost eventually wins
assert r.halted and r.paths[r.result]['cost'] == 11

# ---------------------------------------------------------------- inconsistent-trap graph (ours)
T = Graph('SABCG', [(0, 1, 1), (0, 2, 2), (1, 3, 1), (2, 3, 2), (3, 4, 3)], [0, 4, 1, 0, 0], 0, 4)
ctgT = cost_to_goal(T)
assert all(T.h[i] <= ctgT[i] for i in range(T.n))  # admissible
assert not all(T.h[u] <= c + T.h[v] for u, v, c in T.arcs)  # inconsistent on A -> C
assert run_algo(T, 'astar').paths[run_algo(T, 'astar').result]['cost'] == 5
r = run_algo(T, 'astar', 'mpp')
assert r.paths[r.result]['cost'] == 7  # multiple-path pruning discards the cheaper path to C
r = run_algo(T, 'lcfs', 'mpp')
assert r.paths[r.result]['cost'] == 5

# ---------------------------------------------------------------- the harbour (ours)
rng = random.Random(7)
cols, rows = 7, 4
hpos = []
for j in range(rows):
    for i in range(cols):
        hpos.append((-15 + i * 5 + rng.uniform(-1.2, 1.2), -8.5 + j * 5.6 + rng.uniform(-1.1, 1.1)))
hn = len(hpos)
hnames = [chr(ord('a') + k) if k < 26 else 'z' + str(k - 25) for k in range(hn)]
hnames = [str(k + 1) for k in range(hn)]
dist = lambda a, b: math.dist(hpos[a], hpos[b])
pairs = set()
for j in range(rows):
    for i in range(cols):
        k = j * cols + i
        if i + 1 < cols:
            pairs.add((k, k + 1))
        if j + 1 < rows:
            pairs.add((k, k + cols))
        if i + 1 < cols and j + 1 < rows and (i + j) % 2 == 0:
            pairs.add((k, k + cols + 1))
        if i > 0 and j + 1 < rows and (i + j) % 3 == 1:
            pairs.add((k, k + cols - 1))
# A reef: the middle column is closed except at its ends
for j in (1, 2):
    for k in list(pairs):
        a, b = k
        ca, cb = a % cols, b % cols
        if {ca, cb} == {2, 3} and (a // cols == j or b // cols == j):
            pairs.discard(k)
rough = set()
# Rough water: the straight crossing near the middle row costs much more than it looks
for k in pairs:
    a, b = k
    ya, yb = a // cols, b // cols
    if ya == 1 and yb == 1 and 3 <= a % cols <= 5:
        rough.add(k)
    if ya == 2 and yb == 2 and a % cols == 0:
        rough.add(k)
harcs = []
for a, b in sorted(pairs):
    c = math.ceil(dist(a, b) * (2.6 if (a, b) in rough else 1.0))
    harcs += [(a, b, c), (b, a, c)]
hstart, hgoal = 1 * cols + 0, 1 * cols + 6


def straight(goal):
    return [math.floor(dist(i, goal)) for i in range(hn)]


H = Graph(hnames, harcs, straight(hgoal), hstart, hgoal)
ctgH = cost_to_goal(H)
assert all(H.h[i] <= ctgH[i] for i in range(hn))
assert all(H.h[u] <= c + H.h[v] for u, v, c in H.arcs)
DEFAULT_PRUNE = dict(bfs='mpp', dfs='cycle', id='cycle', lcfs='mpp', greedy='mpp', astar='mpp', bnb='cycle', bibfs='none', bidfs='none', hdfs='cycle')
res = {a: run_algo(H, a, DEFAULT_PRUNE[a]) for a in ('bfs', 'dfs', 'hdfs', 'id', 'lcfs', 'greedy', 'astar', 'bnb', 'bibfs', 'bidfs')}
for a, rr in res.items():
    s = rr.summary()
    print('harbour', a, 'expanded', s['expanded'], 'cost', s['cost'], 'maxF', s['maxFrontier'], 'halted', s['halted'])
opt = ctgH[hstart]
assert res['lcfs'].paths[res['lcfs'].result]['cost'] == opt
assert res['astar'].paths[res['astar'].result]['cost'] == opt
assert res['astar'].expanded < res['lcfs'].expanded
for a in ('bfs', 'id', 'lcfs', 'greedy', 'astar', 'bibfs'):
    for pr in ('none', 'cycle', 'mpp'):
        if a in ('id',) and pr == 'mpp':
            continue
        rr = run_algo(H, a, pr)
        if a in ('lcfs', 'astar') and rr.halted:
            assert rr.paths[rr.result]['cost'] == opt, (a, pr)
for g2 in range(hn):  # straight-line h stays consistent for every goal choice
    hh = straight(g2)
    assert all(hh[u] <= c + hh[v] for u, v, c in H.arcs)

# Iterative deepening overhead, §3.5.3: b^k + 2b^(k-1) + ... + kb  versus  b^k (b/(b-1))^2
for b in (2, 3, 10):
    for k in (3, 6, 10):
        tot = sum((i + 1) * b ** (k - i) for i in range(k))
        assert tot < b ** k * (b / (b - 1)) ** 2
# Bidirectional saving, §3.8.1
assert 2 * 3 ** 5 < 3 ** 10

graphs = dict(
    delivery=dict(title='Delivery robot · Fig 3.3', source='AIFCA Fig 3.3 · Ex 3.6, 3.14',
                  names=list(L), pos=[pos[c] for c in L], arcs=[list(a) for a in G.arcs], h=G.h,
                  start=G.start, goal=G.goal, hmode='book', directed=True),
    loops=dict(title='Delivery + return ferry F→B', source='AIFCA Fig 3.3 with one return arc · cf. Ex 3.12',
               names=list(L), pos=[pos[c] for c in L], arcs=[list(a) for a in G2.arcs], h=G2.h,
               start=G2.start, goal=G2.goal, hmode='book', directed=True),
    harbour=dict(title='Harbour · 28 islands', source='Our graph · straight-line h (§3.6.3)',
                 names=hnames, pos=[list(map(lambda v: round(v, 2), p)) for p in hpos],
                 arcs=[list(a) for a in harcs], h=H.h, start=hstart, goal=hgoal, hmode='straight',
                 directed=False, rough=[list(k) for k in sorted(rough)]),
    trap=dict(title='Inconsistent trap', source='Our worked example · §3.7.2',
              names=list('SABCG'), pos=[(-11, 0), (-3, -6), (-3, 6), (4, 0), (12, 0)],
              arcs=[list(a) for a in T.arcs], h=T.h, start=0, goal=4, hmode='book', directed=True),
)

# ---------------------------------------------------------------- robot configuration space
# Winston's Fig 5.6 set-up: a triangle steered by its lower-left corner past a pentagon and an
# octagon. Coordinates are ours (0..100 each way); the construction is the lecture's.
robot = np.array([(0, 0), (11, 0), (5.5, 7)], float)
pent = np.array([(26, 26), (50, 26), (50, 46), (38, 58), (26, 46)], float)
octa = np.array([(71 + 13 * math.cos(math.pi / 8 + k * math.pi / 4), 66 + 13 * math.sin(math.pi / 8 + k * math.pi / 4)) for k in range(8)])
start_pt, goal_pt = np.array([6.0, 86.0]), np.array([86.0, 7.0])


def hull(points):
    pts = sorted(map(tuple, np.round(points, 6)))
    cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    return np.array(lo[:-1] + up[:-1])


def grow(obst, shape):
    return hull(np.array([o - p for o in obst for p in shape]))


def inside(poly, q, eps=1e-7):
    n = len(poly)
    for k in range(n):
        a, b = poly[k], poly[(k + 1) % n]
        if (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) <= eps:
            return False
    return True


def blocked(p, q, polys):
    for t in np.linspace(0.002, 0.998, 400):
        x = p + (q - p) * t
        if any(inside(P, x, 1e-6) for P in polys):
            return True
    return False


def cspace(theta):
    c, s = math.cos(theta), math.sin(theta)
    shape = robot @ np.array([[c, s], [-s, c]])
    return [grow(pent, shape), grow(octa, shape)], shape


cobs, _ = cspace(0.0)
verts = [start_pt, goal_pt] + [v for P in cobs for v in P]
keep = [k for k, v in enumerate(verts) if k < 2 or (0 <= v[0] <= 100 and 0 <= v[1] <= 100 and not any(inside(P, v) for P in cobs))]
verts = [verts[k] for k in keep]
vis = []
for a in range(len(verts)):
    for b in range(a + 1, len(verts)):
        if not blocked(verts[a], verts[b], cobs):
            vis.append((a, b, float(np.linalg.norm(verts[a] - verts[b]))))
# A* over the visibility graph with straight-line h (slide 13): the same rules as the lab
VG = Graph([str(k) for k in range(len(verts))], [(a, b, c) for a, b, c in vis] + [(b, a, c) for a, b, c in vis],
           [float(np.linalg.norm(v - goal_pt)) for v in verts], 0, 1)
rv = run_algo(VG, 'astar', 'mpp')
best = cost_to_goal(VG)[0]
assert abs(rv.paths[rv.result]['cost'] - best) < 1e-9
route = list(rv.paths[rv.result]['nodes'])
direct = float(np.linalg.norm(goal_pt - start_pt))
assert blocked(start_pt, goal_pt, cobs)  # the straight line hits an obstacle
# Every leg of the route keeps the whole triangle clear of both real obstacles
def tri_hits(ref, shape, obst):
    tri = shape + ref
    for t in np.linspace(0, 1, 6):
        pass
    # Separating-axis test for two convex polygons
    for P, Q in ((tri, obst), (obst, tri)):
        for k in range(len(P)):
            a, b = P[k], P[(k + 1) % len(P)]
            nrm = np.array([a[1] - b[1], b[0] - a[0]])
            pa, qa = P @ nrm, Q @ nrm
            if pa.max() <= qa.min() + 1e-6 or qa.max() <= pa.min() + 1e-6:
                return False
    return True
for a, b in zip(route, route[1:]):
    for t in np.linspace(0, 1, 200):
        ref = verts[a] + (verts[b] - verts[a]) * t
        assert not tri_hits(ref, robot, pent) and not tri_hits(ref, robot, octa)
slices = []
for k in range(12):
    th = k * math.pi / 6
    polys, shape = cspace(th)
    slices.append(dict(theta=k * 30, polys=[np.round(P, 3).tolist() for P in polys], robot=np.round(shape, 3).tolist()))
robotdata = dict(source='Winston ch. 5 Figs 5.6–5.10 construction · our coordinates',
                 field=[100, 100], robot=robot.tolist(), obstacles=[pent.tolist(), np.round(octa, 3).tolist()],
                 grown=[np.round(P, 3).tolist() for P in cobs], start=start_pt.tolist(), goal=goal_pt.tolist(),
                 verts=[np.round(v, 3).tolist() for v in verts], vis=[[a, b, round(c, 3)] for a, b, c in vis],
                 h=[round(x, 3) for x in VG.h], route=route, cost=round(rv.paths[rv.result]['cost'], 3),
                 expanded=rv.expanded, direct=round(direct, 3),
                 order=[rv.paths[e['path']]['nodes'][-1] for e in rv.events], slices=slices)
print('robot: verts', len(verts), 'edges', len(vis), 'route', route, 'cost', robotdata['cost'], 'direct', robotdata['direct'], 'expanded', rv.expanded)

# ---------------------------------------------------------------- roads for the sample-midterm heuristic
towns = ['Home', 'Mill', 'Ferry', 'Oak', 'Pike', 'Quarry', 'Ridge', 'Dest']
tpos = [(0, 0), (14, 9), (12, -10), (30, 2), (27, 18), (40, -12), (48, 10), (62, 0)]
# (a, b, winding factor, speed limit mph)
roads = [(0, 1, 1.15, 35), (0, 2, 1.1, 45), (1, 4, 1.2, 25), (1, 3, 1.1, 45), (2, 3, 1.25, 55), (2, 5, 1.05, 65),
         (3, 6, 1.1, 35), (4, 6, 1.15, 20), (5, 7, 1.1, 65), (6, 7, 1.05, 55), (3, 5, 1.2, 25), (5, 6, 1.3, 45)]
rarcs = []
for a, b, wf, v in roads:
    miles = math.dist(tpos[a], tpos[b]) * wf
    rarcs += [(a, b, miles / v), (b, a, miles / v)]
R = Graph(towns, rarcs, [0] * len(towns), 0, len(towns) - 1)
fast = cost_to_goal(R)
line = [math.dist(p, tpos[-1]) for p in tpos]
assert all(line[i] / 65 <= fast[i] + 1e-12 for i in range(len(towns)))  # admissible at 65 mph
assert any(line[i] / 45 > fast[i] for i in range(len(towns)))            # not at 45 mph
crit = max(line[i] / fast[i] for i in range(len(towns) - 1))
print('roads: fastest hours', [round(x, 3) for x in fast], 'divisor below which h overestimates', round(crit, 2))
road = dict(source='Our road map for sample-midterm Q5 · limits 20–65 mph', names=towns, pos=tpos,
            roads=[dict(a=a, b=b, miles=round(math.dist(tpos[a], tpos[b]) * wf, 3), mph=v) for a, b, wf, v in roads],
            goal=len(towns) - 1, fastest=[round(x, 5) for x in fast], line=[round(x, 4) for x in line],
            critical=round(crit, 4))

# ---------------------------------------------------------------- reference traces for src/check.ts
ref = []
sets = dict(delivery=G, loops=G2, trap=T, harbour=H)
for name, g in sets.items():
    for algo in ('bfs', 'dfs', 'hdfs', 'id', 'lcfs', 'greedy', 'astar', 'bnb', 'bibfs', 'bidfs'):
        for pr in ('none', 'cycle', 'mpp'):
            if algo in ('bibfs', 'bidfs') and pr != 'none':
                continue
            if algo in ('id', 'bnb') and pr == 'mpp':
                continue
            for tie in (('newest', 'oldest', 'lowh') if algo in ('lcfs', 'greedy', 'astar') else ('newest',)):
                rr = run_algo(g, algo, pr, tie, cap=2000)
                ref.append(dict(graph=name, algo=algo, prune=pr, tie=tie, summary=rr.summary(),
                                events=[[e['kind'], list(rr.paths[e['path']]['nodes']) if e['path'] >= 0 else [],
                                         [list(rr.paths[i]['nodes']) for i in e['frontier'][:6]], len(e['frontier'])]
                                        for e in rr.events]))
print('reference runs', len(ref))

json.dump(graphs, open(os.path.join(OUT, 'graphs.json'), 'w'))
json.dump(robotdata, open(os.path.join(OUT, 'robot.json'), 'w'))
json.dump(road, open(os.path.join(OUT, 'road.json'), 'w'))
json.dump(ref, open(os.path.join(OUT, 'reference.json'), 'w'))
print('ok: all book examples reproduced')
