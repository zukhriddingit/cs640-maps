"""Poole & Mackworth AIFCA 3e chapter 6: the delivery robot, planned three ways.

Writes data/planning.json with reference answers the TypeScript planner is tested against
(tools: node sim/check.mjs). Asserts the chapter's worked examples:
  Ex 6.2  64 states;  Ex 6.9 branching factor 3 at the start, at most 4 elsewhere
  Ex 6.12 regression of {not swc} gives {off, rhc} through dc and rejects puc
  Ex 6.13 goal {not swc, rhc}: the last action must be puc
  Ex 6.15 horizon 2 has no plan, horizon 3 forces cs, puc, mc, dc
  Ex 6.17 with factored actions horizon 2 suffices
  Ex 6.18 the partial-order plan's only linearisation executes and reaches the goal
"""
import itertools, json, os
from collections import deque

LOCS = ['cs', 'off', 'lab', 'mr']          # clockwise ring: cs -> off -> lab -> mr -> cs
CW = {l: LOCS[(i + 1) % 4] for i, l in enumerate(LOCS)}
CCW = {l: LOCS[(i - 1) % 4] for i, l in enumerate(LOCS)}
FEATS = ['RLoc', 'RHC', 'SWC', 'MW', 'RHM']

# STRIPS actions. mc/mcc are split by source location (Example 6.6).
ACTIONS = {}
for l in LOCS:
    ACTIONS['mc_' + l] = ({'RLoc': l}, {'RLoc': CW[l]})
    ACTIONS['mcc_' + l] = ({'RLoc': l}, {'RLoc': CCW[l]})
ACTIONS['puc'] = ({'RLoc': 'cs', 'RHC': False}, {'RHC': True})
ACTIONS['dc'] = ({'RLoc': 'off', 'RHC': True}, {'RHC': False, 'SWC': False})
ACTIONS['pum'] = ({'RLoc': 'mr', 'MW': True}, {'MW': False, 'RHM': True})
ACTIONS['dm'] = ({'RLoc': 'off', 'RHM': True}, {'RHM': False})


def holds(cond, s):
    return all(s[k] == v for k, v in cond.items())


def apply(s, act):
    pre, eff = ACTIONS[act]
    assert holds(pre, s)
    t = dict(s); t.update(eff)
    return t


def key(s):
    return tuple(s[f] for f in FEATS)


def states():
    for loc in LOCS:
        for bits in itertools.product([False, True], repeat=4):
            yield dict(zip(FEATS, (loc,) + bits))


def legal(s):
    return [a for a, (pre, _) in ACTIONS.items() if holds(pre, s)]


def forward(start, goal):
    """Breadth-first forward planner with multiple-path pruning. Returns plan and expansions."""
    frontier = deque([(start, [])]); seen = {key(start)}; expanded = 0
    while frontier:
        s, plan = frontier.popleft()
        if holds(goal, s):
            return plan, expanded
        expanded += 1
        for a in legal(s):
            t = apply(s, a)
            if key(t) not in seen:
                seen.add(key(t)); frontier.append((t, plan + [a]))
    return None, expanded


def regress(g, act):
    """Neighbour of subgoal g through act: pre(act) U (g minus eff(act)), if useful and possible."""
    pre, eff = ACTIONS[act]
    if not any(k in g and g[k] == v for k, v in eff.items()):
        return None                                    # not useful
    if any(k in g and g[k] != v for k, v in eff.items()):
        return None                                    # would undo part of g
    new = {k: v for k, v in g.items() if k not in eff}
    for k, v in pre.items():
        if k in new and new[k] != v:
            return None                                # inconsistent
        new[k] = v
    return new


def regression(start, goal):
    frontier = deque([(goal, [])]); seen = {tuple(sorted(goal.items()))}; expanded = 0
    while frontier:
        g, plan = frontier.popleft()
        if holds(g, start):
            return list(reversed(plan)), expanded
        expanded += 1
        for a in ACTIONS:
            n = regress(g, a)
            if n is None:
                continue
            k = tuple(sorted(n.items()))
            if k in seen:
                continue
            seen.add(k); frontier.append((n, plan + [a]))
    return None, expanded


def csp_solutions(init, goal, k):
    """All plans of exactly k atomic actions from any state consistent with init (domain constraints)."""
    sols = []
    for s in states():
        if not holds(init, s):
            continue
        stack = [(s, [])]
        while stack:
            cur, plan = stack.pop()
            if len(plan) == k:
                if holds(goal, cur):
                    sols.append((key(s), plan))
                continue
            for a in legal(cur):
                stack.append((apply(cur, a), plan + [a]))
    return sols


def factored_step(s):
    """Ex 6.16: choose PUC, DelC, PUM, DelM (booleans) and Move in a stage; moves happen last."""
    out = []
    for puc, delc, pum, delm in itertools.product([False, True], repeat=4):
        t = dict(s); ok = True
        if puc:
            ok &= t['RLoc'] == 'cs' and not t['RHC']; t['RHC'] = True
        if delc:
            ok &= t['RLoc'] == 'off' and t['RHC']; t['RHC'] = False; t['SWC'] = False
        if pum:
            ok &= t['RLoc'] == 'mr' and t['MW']; t['MW'] = False; t['RHM'] = True
        if delm:
            ok &= t['RLoc'] == 'off' and t['RHM']; t['RHM'] = False
        if puc and delc:
            ok = False                                   # mutex: cannot pick up and deliver at once
        if not ok:
            continue
        for mv in ('mc', 'mcc', 'nm'):
            u = dict(t)
            if mv == 'mc': u['RLoc'] = CW[t['RLoc']]
            if mv == 'mcc': u['RLoc'] = CCW[t['RLoc']]
            out.append(((puc, delc, pum, delm, mv), u))
    return out


def main():
    all_states = list(states())
    assert len(all_states) == 64
    start = dict(RLoc='cs', RHC=False, SWC=True, MW=True, RHM=False)      # Fig 6.2
    assert len(legal(start)) == 3
    assert max(len(legal(s)) for s in all_states) == 4
    assert regress({'SWC': False}, 'dc') == {'RLoc': 'off', 'RHC': True}
    assert regress({'RLoc': 'off', 'RHC': True}, 'puc') is None
    assert regress({'SWC': False, 'RHC': True}, 'dc') is None
    assert regress({'SWC': False, 'RHC': True}, 'puc') == {'SWC': False, 'RLoc': 'cs', 'RHC': False}
    # Ex 6.15
    assert not csp_solutions({'SWC': True, 'RHC': False}, {'SWC': False}, 2)
    sols3 = csp_solutions({'SWC': True, 'RHC': False}, {'SWC': False}, 3)
    assert sols3 and all(st[0] == 'cs' and plan == ['puc', 'mc_cs', 'dc'] for st, plan in sols3)
    # Ex 6.17 factored horizon 2
    found = []
    for s in all_states:
        if s['SWC'] and not s['RHC']:
            for c1, t1 in factored_step(s):
                for c2, t2 in factored_step(t1):
                    if not t2['SWC']:
                        found.append((key(s), c1, c2))
    assert found and all(f[0][0] == 'cs' and f[1][0] and f[1][4] == 'mc' and f[2][1] for f in found)
    # Ex 6.18 partial-order example
    init = dict(RLoc='lab', RHC=False, SWC=True, MW=True, RHM=False)
    pop_plan = ['mc_lab', 'pum', 'mc_mr', 'puc', 'mc_cs', 'dc']
    s = dict(init)
    for a in pop_plan:
        s = apply(s, a)
    assert not s['SWC'] and not s['MW']
    plan, fexp = forward(init, {'SWC': False, 'MW': False})
    assert len(plan) == 6
    # Reference answers for the TypeScript planner: every start, a fixed list of goals.
    goals = [{'SWC': False}, {'MW': False}, {'SWC': False, 'MW': False}, {'RHM': False, 'MW': False},
             {'SWC': False, 'RHC': True}, {'RLoc': 'lab', 'RHC': True}, {'SWC': False, 'MW': False, 'RHM': False}]
    ref = []
    for s in all_states:
        for gi, g in enumerate(goals):
            p, _ = forward(s, g)
            r, _ = regression(s, g)
            assert (p is None) == (r is None)
            if p is not None:
                assert len(p) == len(r), (s, g, p, r)
                t = dict(s)
                for a in r:
                    t = apply(t, a)
                assert holds(g, t)
            ref.append([list(key(s)), gi, None if p is None else len(p)])
    fig62 = forward(start, {'SWC': False, 'MW': False, 'RHM': False})
    out = {'goals': goals, 'reference': ref, 'fig62Plan': fig62[0], 'fig62Expanded': fig62[1],
           'pop': {'init': init, 'plan': pop_plan, 'forwardExpanded': fexp},
           'ex615': {'h2': 0, 'h3': len(sols3)}, 'ex617': len(found)}
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'planning.json'), 'w') as f:
        json.dump(out, f, separators=(',', ':'))
    print('fig 6.2 start, deliver both:', fig62[0], 'expanded', fig62[1])
    print('Ex 6.15 horizon-3 solutions', len(sols3), '| Ex 6.17 factored horizon-2 solutions', len(found))
    print('Ex 6.18 forward plan', plan, 'expanded', fexp)


if __name__ == '__main__':
    main()
