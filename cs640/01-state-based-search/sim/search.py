"""Reference implementation of every search strategy in AIFCA chapter 3.

The TypeScript in src/search.ts runs the same rules live in the browser. build.py exports
this module's traces to data/reference.json and src/check.ts compares the two event by event.

Conventions (shared with the TypeScript):
  * A path is a tuple of node indices. The frontier holds paths (Fig 3.5).
  * The goal test happens when a path is selected, never when it is added (§3.4).
  * "expanded" counts selections that were not a goal and were not discarded by pruning.
    Dead ends count: they are expanded and produce nothing.
  * Neighbours are kept in the order of the adjacency list (alphabetical for the book graphs).
    Depth-first pushes them in reverse so the first neighbour is on top (Ex 3.10).
  * Priority queues break ties by the newest path (reproduces Ex 3.13 and Ex 3.16),
    or by the oldest, or by the smaller h then newest.
"""
from __future__ import annotations
import math

INF = float('inf')


class Graph:
    def __init__(self, names, arcs, h, start, goal):
        self.names = list(names)
        self.n = len(names)
        self.arcs = [tuple(a) for a in arcs]  # (u, v, cost)
        self.adj = [[] for _ in range(self.n)]
        for u, v, c in self.arcs:
            self.adj[u].append((v, c))
        for row in self.adj:
            row.sort(key=lambda t: t[0])
        self.h = list(h)
        self.start = start
        self.goal = goal

    def inverse(self):
        return Graph(self.names, [(v, u, c) for u, v, c in self.arcs], [0] * self.n, self.goal, self.start)

    def cost(self, path):
        c = 0
        for a, b in zip(path, path[1:]):
            c += min(w for v, w in self.adj[a] if v == b)
        return c


def cost_to_goal(G):
    """Dynamic programming (§3.8.2): lowest-cost-first from the goal in the inverse graph."""
    best = [INF] * G.n
    best[G.goal] = 0
    done = [False] * G.n
    radj = [[] for _ in range(G.n)]
    for u, v, c in G.arcs:
        radj[v].append((u, c))
    while True:
        u = min((i for i in range(G.n) if not done[i] and best[i] < INF), key=lambda i: best[i], default=None)
        if u is None:
            break
        done[u] = True
        for p, c in radj[u]:
            if best[u] + c < best[p]:
                best[p] = best[u] + c
    return best


class Run:
    def __init__(self, G):
        self.G = G
        self.paths = []      # list of dict(nodes, cost, parent)
        self.events = []
        self.expanded = 0
        self.discarded = 0
        self.pruned_cycle = 0
        self.max_frontier = 1
        self.result = None
        self.halted = True
        self.counter = 0

    def new(self, nodes, cost, parent, side=0):
        self.paths.append(dict(nodes=tuple(nodes), cost=cost, parent=parent, side=side, born=self.counter))
        self.counter += 1
        return len(self.paths) - 1

    def summary(self):
        p = self.paths[self.result] if self.result is not None else None
        return dict(expanded=self.expanded, discarded=self.discarded, cycle=self.pruned_cycle,
                    generated=len(self.paths), maxFrontier=self.max_frontier, halted=self.halted,
                    path=list(p['nodes']) if p else None, cost=(p['cost'] if p else None))


def key_of(algo, run, pid, hscale):
    p = run.paths[pid]
    h = run.G.h[p['nodes'][-1]] * hscale
    if algo == 'lcfs':
        return p['cost']
    if algo == 'greedy':
        return h
    if algo == 'astar':
        return p['cost'] + h
    return 0


def order(algo, run, frontier, tie, hscale):
    """Frontier in selection order: the next path to be selected first."""
    def k(pid):
        p = run.paths[pid]
        if algo == 'bfs':
            return (p['born'],)
        if algo in ('dfs', 'hdfs'):
            return (-p['born'],)
        primary = key_of(algo, run, pid, hscale)
        if tie == 'oldest':
            return (primary, p['born'])
        if tie == 'lowh':
            return (primary, run.G.h[p['nodes'][-1]], -p['born'])
        return (primary, -p['born'])
    return sorted(frontier, key=k)


def generic(G, algo, prune='none', tie='newest', cap=2000, hscale=1.0):
    """bfs, dfs, hdfs (heuristic depth-first), lcfs, greedy, astar on the generic algorithm."""
    run = Run(G)
    frontier = [run.new([G.start], 0, -1)]
    explored = set()
    while frontier:
        if len(run.events) >= cap:
            run.halted = False
            break
        frontier = order(algo, run, frontier, tie, hscale)
        pid = frontier.pop(0)
        p = run.paths[pid]
        end = p['nodes'][-1]
        if prune == 'mpp':
            if end in explored:
                run.discarded += 1
                run.events.append(dict(kind='closed', path=pid, added=[], frontier=order(algo, run, frontier, tie, hscale)))
                continue
            explored.add(end)
        if end == G.goal:
            run.result = pid
            run.events.append(dict(kind='goal', path=pid, added=[], frontier=order(algo, run, frontier, tie, hscale)))
            return run
        run.expanded += 1
        nbrs = list(G.adj[end])
        if algo == 'hdfs':
            nbrs.sort(key=lambda t: (-G.h[t[0]] * hscale, -t[0]))  # best neighbour pushed last
        elif algo != 'bfs':
            nbrs = nbrs[::-1]
        added = []
        for v, c in nbrs:
            if prune == 'cycle' and v in p['nodes']:
                run.pruned_cycle += 1
                continue
            q = run.new(p['nodes'] + (v,), p['cost'] + c, pid)
            frontier.append(q)
            added.append(q)
        run.max_frontier = max(run.max_frontier, len(frontier))
        run.events.append(dict(kind='expand' if added else 'dead', path=pid, added=added,
                               frontier=order(algo, run, frontier, tie, hscale)))
    else:
        run.events.append(dict(kind='exhausted', path=-1, added=[], frontier=[]))
    return run


def iterative_deepening(G, prune='none', cap=2000):
    """ID_search (Fig 3.11) with an explicit stack per depth-bounded pass."""
    run = Run(G)
    bound = 0
    while True:
        hit = False
        root = run.new([G.start], 0, -1)
        stack = [root]
        run.events.append(dict(kind='restart', path=root, added=[], frontier=list(reversed(stack)), bound=bound))
        while stack:
            if len(run.events) >= cap:
                run.halted = False
                return run
            pid = stack.pop()
            p = run.paths[pid]
            end = p['nodes'][-1]
            depth = len(p['nodes']) - 1
            if depth == bound:
                if end == G.goal:
                    run.result = pid
                    run.events.append(dict(kind='goal', path=pid, added=[], frontier=list(reversed(stack)), bound=bound))
                    return run
                run.expanded += 1
                if G.adj[end]:
                    hit = True
                run.events.append(dict(kind='bound' if G.adj[end] else 'dead', path=pid, added=[], frontier=list(reversed(stack)), bound=bound))
                continue
            run.expanded += 1
            added = []
            for v, c in reversed(G.adj[end]):
                if prune == 'cycle' and v in p['nodes']:
                    run.pruned_cycle += 1
                    continue
                q = run.new(p['nodes'] + (v,), p['cost'] + c, pid)
                stack.append(q)
                added.append(q)
            run.max_frontier = max(run.max_frontier, len(stack))
            run.events.append(dict(kind='expand' if added else 'dead', path=pid, added=added, frontier=list(reversed(stack)), bound=bound))
        if not hit:
            run.events.append(dict(kind='exhausted', path=-1, added=[], frontier=[], bound=bound))
            return run
        bound += 1


def branch_and_bound(G, prune='cycle', cap=2000, bound0=INF, hscale=1.0):
    """Depth-first branch and bound (Fig 3.14) with an explicit stack."""
    run = Run(G)
    bound = bound0
    best = None
    stack = [run.new([G.start], 0, -1)]
    while stack:
        if len(run.events) >= cap:
            run.halted = False
            run.result = best
            return run
        pid = stack.pop()
        p = run.paths[pid]
        end = p['nodes'][-1]
        if p['cost'] + G.h[end] * hscale >= bound:
            run.discarded += 1
            run.events.append(dict(kind='bound', path=pid, added=[], frontier=list(reversed(stack)), bound=bound))
            continue
        if end == G.goal:
            best = pid
            bound = p['cost']
            run.events.append(dict(kind='better', path=pid, added=[], frontier=list(reversed(stack)), bound=bound))
            continue
        run.expanded += 1
        added = []
        for v, c in reversed(G.adj[end]):
            if prune == 'cycle' and v in p['nodes']:
                run.pruned_cycle += 1
                continue
            q = run.new(p['nodes'] + (v,), p['cost'] + c, pid)
            stack.append(q)
            added.append(q)
        run.max_frontier = max(run.max_frontier, len(stack))
        run.events.append(dict(kind='expand' if added else 'dead', path=pid, added=added, frontier=list(reversed(stack)), bound=bound))
    run.result = best
    run.events.append(dict(kind='exhausted', path=-1, added=[], frontier=[], bound=bound))
    return run


def bidirectional(G, kind='bfs', cap=2000):
    """Forward from the start and backward from the goal in the inverse graph, alternating one
    selection each. Breadth-first sides keep an explored set (they store everything anyway);
    depth-first sides keep only their stack, with cycle pruning. The meeting test asks whether a
    newly generated path ends where one of the other side's stored paths ends (or at its root). The spliced path is returned
    as soon as they meet, which need not be the cheapest (§3.8.1)."""
    run = Run(G)
    graphs = [G, G.inverse()]
    fronts = [[run.new([G.start], 0, -1, 0)], [run.new([G.goal], 0, -1, 1)]]
    explored = [dict(), dict()]  # node -> path id that explored it (BFS sides only)
    roots = [G.start, G.goal]

    def ordered(side):
        return list(fronts[side]) if kind == 'bfs' else list(reversed(fronts[side]))

    def snapshot():
        return ordered(0) + ordered(1)

    def find(side, v):
        """A stored path of this side that reaches v, as a node list, or None."""
        for q in ordered(side):
            nodes = run.paths[q]['nodes']
            if nodes[-1] == v:
                return list(nodes)
        if kind == 'bfs' and v in explored[side]:
            return list(run.paths[explored[side][v]]['nodes'])
        if v == roots[side]:
            return [v]
        return None

    if G.start == G.goal:
        run.result = fronts[0][0]
        run.events.append(dict(kind='goal', path=fronts[0][0], added=[], frontier=snapshot(), side=0))
        return run
    side = 0
    while fronts[0] or fronts[1]:
        if len(run.events) >= cap:
            run.halted = False
            return run
        if not fronts[side]:
            side = 1 - side
        fr = fronts[side]
        pid = fr.pop(0) if kind == 'bfs' else fr.pop()
        p = run.paths[pid]
        end = p['nodes'][-1]
        if kind == 'bfs':
            if end in explored[side]:
                run.discarded += 1
                run.events.append(dict(kind='closed', path=pid, added=[], frontier=snapshot(), side=side))
                side = 1 - side
                continue
            explored[side][end] = pid
        run.expanded += 1
        nbrs = graphs[side].adj[end]
        if kind != 'bfs':
            nbrs = list(reversed(nbrs))
        added = []
        met = None
        for v, c in nbrs:
            if v in p['nodes']:
                run.pruned_cycle += 1
                continue
            q = run.new(p['nodes'] + (v,), p['cost'] + c, pid, side)
            fr.append(q)
            added.append(q)
            other = find(1 - side, v)
            if other is not None:
                mine = list(run.paths[q]['nodes'])
                fwd, bwd = (mine, other) if side == 0 else (other, mine)
                met = fwd + list(reversed(bwd))[1:]
                break
        run.max_frontier = max(run.max_frontier, len(fronts[0]) + len(fronts[1]))
        if met:
            r = run.new(met, G.cost(met), pid, 2)
            run.result = r
            run.events.append(dict(kind='meet', path=pid, added=added, frontier=snapshot(), side=side))
            return run
        run.events.append(dict(kind='expand' if added else 'dead', path=pid, added=added, frontier=snapshot(), side=side))
        side = 1 - side
    run.events.append(dict(kind='exhausted', path=-1, added=[], frontier=[]))
    return run


def run_algo(G, algo, prune='none', tie='newest', cap=2000, hscale=1.0, bound0=INF):
    if algo in ('bfs', 'dfs', 'hdfs', 'lcfs', 'greedy', 'astar'):
        return generic(G, algo, prune, tie, cap, hscale)
    if algo == 'id':
        return iterative_deepening(G, prune, cap)
    if algo == 'bnb':
        return branch_and_bound(G, prune, cap, bound0, hscale)
    if algo == 'bibfs':
        return bidirectional(G, 'bfs', cap)
    if algo == 'bidfs':
        return bidirectional(G, 'dfs', cap)
    raise ValueError(algo)


def fmt(G, run, pid):
    p = run.paths[pid]
    return ''.join(G.names[i] for i in p['nodes'])
