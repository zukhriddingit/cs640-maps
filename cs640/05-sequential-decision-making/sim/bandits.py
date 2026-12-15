"""Sutton & Barto chapter 2 testbed, rerun from scratch.

Every curve the map shows for Figs 2.2-2.6 and Exercise 2.5 comes from this file.
Run from maps/:  ../.venv/bin/python cs640/05-sequential-decision-making/sim/bandits.py
Writes data/testbed.json. Asserts the numbers obey the chapter's equations and
land where the book says they land.
"""
import json, math, os
import numpy as np

RUNS, STEPS, K = 2000, 1000, 10
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'testbed.json')


def run(kind, param, runs=RUNS, steps=STEPS, shift=0.0, seed=0, q1=0.0, alpha=None,
        baseline=True, drift=0.0):
    """Vectorised over runs. kind in eps|ucb|grad. Returns mean reward, % optimal, regret per step."""
    rng = np.random.default_rng(seed)
    q = rng.normal(shift, 1.0, (runs, K)) if drift == 0 else np.zeros((runs, K))
    Q = np.full((runs, K), float(q1))
    N = np.zeros((runs, K))
    H = np.zeros((runs, K))
    rbar = np.zeros(runs)
    rows = np.arange(runs)
    reward = np.zeros(steps)
    optimal = np.zeros(steps)
    regret = np.zeros(steps)
    for t in range(steps):
        best = q.argmax(1)
        if kind == 'eps':
            noise = rng.random((runs, K)) * 1e-9          # random tie breaking
            greedy = (Q + noise).argmax(1)
            explore = rng.random(runs) < param
            a = np.where(explore, rng.integers(0, K, runs), greedy)
        elif kind == 'ucb':
            untried = N == 0
            bonus = param * np.sqrt(np.log(t + 1) / np.maximum(N, 1))
            score = np.where(untried, np.inf, Q + bonus) + rng.random((runs, K)) * 1e-9
            a = score.argmax(1)
        elif kind == 'grad':
            z = H - H.max(1, keepdims=True)
            pi = np.exp(z); pi /= pi.sum(1, keepdims=True)
            a = (rng.random((runs, 1)) < pi.cumsum(1)).argmax(1)
        r = rng.normal(q[rows, a], 1.0)
        reward[t] = r.mean()
        optimal[t] = (a == best).mean()
        regret[t] = (q[rows, best] - q[rows, a]).mean()
        if kind == 'grad':
            # The book's footnote: the baseline in its figures included R_t.
            rbar = rbar + (r - rbar) / (t + 1)
            base = rbar if baseline else 0.0
            onehot = np.zeros((runs, K)); onehot[rows, a] = 1
            H += param * (r - base)[:, None] * (onehot - pi)
        else:
            N[rows, a] += 1
            step = (1.0 / N[rows, a]) if alpha is None else alpha
            Q[rows, a] += step * (r - Q[rows, a])
        if drift:
            q += rng.normal(0, drift, (runs, K))
    return reward, optimal, regret


def thin(x, n=200):
    """Keep every point for short curves; average into n bins for long ones."""
    x = np.asarray(x)
    if len(x) <= n:
        return [round(float(v), 4) for v in x]
    return [round(float(v), 4) for v in x.reshape(n, -1).mean(1)]


def main():
    out = {'runs': RUNS, 'steps': STEPS, 'k': K}
    # Fig 2.2
    fig22 = {}
    for eps in (0.0, 0.01, 0.1):
        r, o, g = run('eps', eps, seed=1)
        fig22[str(eps)] = {'reward': thin(r), 'optimal': thin(o), 'regret': thin(np.cumsum(g))}
    out['fig22'] = fig22
    g0 = np.mean(fig22['0.0']['reward'][-40:]); e1 = np.mean(fig22['0.1']['reward'][-40:])
    o0 = np.mean(fig22['0.0']['optimal'][-40:]); o1 = np.mean(fig22['0.1']['optimal'][-40:])
    print('fig22 greedy reward %.3f optimal %.3f | eps.1 reward %.3f optimal %.3f' % (g0, o0, e1, o1))
    assert 0.9 < g0 < 1.15, 'greedy should plateau near 1'
    assert 0.25 < o0 < 0.45, 'greedy finds the best arm in about a third of tasks'
    assert e1 > g0 and o1 > 0.75

    # Expected best arm on this testbed: E[max of 10 standard normals]
    rng = np.random.default_rng(9)
    out['bestMean'] = round(float(rng.normal(size=(200000, K)).max(1).mean()), 4)
    assert abs(out['bestMean'] - 1.54) < 0.01

    # Fig 2.3 optimistic greedy vs realistic eps-greedy, both alpha=0.1
    r_opt, o_opt, _ = run('eps', 0.0, seed=2, q1=5.0, alpha=0.1)
    r_eps, o_eps, _ = run('eps', 0.1, seed=2, q1=0.0, alpha=0.1)
    out['fig23'] = {'optimistic': thin(o_opt, 1000), 'realistic': thin(o_eps, 1000)}
    assert o_opt[-100:].mean() > o_eps[-100:].mean(), 'optimism wins later'
    assert o_opt[:20].mean() < 0.5
    # Fig 2.4 UCB c=2 vs eps 0.1 (sample averages)
    r_ucb, o_ucb, g_ucb = run('ucb', 2.0, seed=3)
    r_e, o_e, g_e = run('eps', 0.1, seed=3)
    out['fig24'] = {'ucb': thin(r_ucb, 1000), 'eps': thin(r_e, 1000)}
    spike = int(np.argmax(r_ucb[:30]))
    print('UCB spike at step', spike + 1, 'reward', round(r_ucb[spike], 3))
    assert spike == 10, 'UCB spike is the 11th step'
    out['ucbSpike'] = {'step': spike + 1, 'reward': round(float(r_ucb[spike]), 3),
                       'before': round(float(r_ucb[9]), 3), 'after': round(float(r_ucb[12]), 3)}
    # Fig 2.5 gradient bandit, means near +4
    fig25 = {}
    for alpha in (0.1, 0.4):
        for base in (True, False):
            _, o, _ = run('grad', alpha, seed=4, shift=4.0, baseline=base)
            fig25[('with' if base else 'without') + str(alpha)] = thin(o)
    out['fig25'] = fig25
    assert np.mean(fig25['with0.1'][-20:]) > np.mean(fig25['without0.1'][-20:]) + .1
    # Fig 2.6 parameter study
    xs = [2.0 ** p for p in range(-7, 3)]
    study = {'x': [round(v, 6) for v in xs], 'eps': [], 'grad': [], 'ucb': [], 'opt': []}
    for v in xs:
        study['eps'].append(round(float(run('eps', v, seed=5)[0].mean()), 4) if v <= 0.25 else None)
        study['grad'].append(round(float(run('grad', v, seed=5)[0].mean()), 4) if v >= 1 / 32 else None)
        study['ucb'].append(round(float(run('ucb', v, seed=5)[0].mean()), 4) if v >= 1 / 16 else None)
        study['opt'].append(round(float(run('eps', 0.0, seed=5, q1=v, alpha=0.1)[0].mean()), 4) if v >= 0.25 else None)
    out['fig26'] = study
    best = {k: max(x for x in study[k] if x is not None) for k in ('eps', 'grad', 'ucb', 'opt')}
    print('fig26 peaks', best)
    assert best['ucb'] == max(best.values()), 'UCB seems best on this testbed'
    # Exercise 2.5 nonstationary, 10,000 steps, eps 0.1
    rs, os_, _ = run('eps', 0.1, runs=500, steps=10000, seed=6, drift=0.01)
    rc, oc, _ = run('eps', 0.1, runs=500, steps=10000, seed=6, drift=0.01, alpha=0.1)
    out['ex25'] = {'sampleReward': thin(rs), 'constantReward': thin(rc),
                   'sampleOptimal': thin(os_), 'constantOptimal': thin(oc), 'runs': 500, 'steps': 10000}
    assert oc[-2000:].mean() > os_[-2000:].mean() + 0.1, 'constant step tracks drift'
    # Exercise 2.3 asymptotics (closed form)
    out['ex23'] = {'eps01': 1 - 0.01 + 0.01 / K, 'eps1': 1 - 0.1 + 0.1 / K}
    assert abs(out['ex23']['eps01'] - .991) < 1e-12 and abs(out['ex23']['eps1'] - .91) < 1e-12
    # Weighted average identity (2.6): weights sum to one
    a, n = 0.1, 20
    w = [(1 - a) ** n] + [a * (1 - a) ** (n - i) for i in range(1, n + 1)]
    assert abs(sum(w) - 1) < 1e-12
    with open(OUT, 'w') as f:
        json.dump(out, f, separators=(',', ':'))
    print('wrote', OUT, os.path.getsize(OUT), 'bytes')


if __name__ == '__main__':
    main()
