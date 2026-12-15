"""LinUCB on the slides' dessert example (slides 29-32), deterministic rewards, as a reference
for src/linucb.ts. Features: one-hot fruit (apple, peach) + one-hot preparation (crisp, strudel, pie).
Menu = apple crisp, apple strudel, apple pie, peach pie. Peach crisp is never served (slide 32's test).
THETA is illustrative (the slides do not give it). Writes data/linucb.json.
"""
import json, math, os
import numpy as np

FRUIT, PREP = ['apple', 'peach'], ['crisp', 'strudel', 'pie']
DESSERTS = [f + ' ' + p for f in FRUIT for p in PREP]
MENU = [DESSERTS.index(n) for n in ['apple crisp', 'apple strudel', 'apple pie', 'peach pie']]
TEST = DESSERTS.index('peach crisp')
THETA = np.array([.30, .45, .35, .15, .25])


def z(i):
    v = np.zeros(5); v[i // 3] = 1; v[2 + i % 3] = 1; return v


def alpha_of(delta):
    return 1 + math.sqrt(math.log(2 / delta) / 2)


def main():
    alpha = alpha_of(0.1)
    assert abs(alpha - 2.2238734) < 1e-6
    D, y, log = [], [], []
    for t in range(40):
        A = np.eye(5) + (np.array(D).T @ np.array(D) if D else 0)
        b = (np.array(D).T @ np.array(y)) if D else np.zeros(5)
        Ainv = np.linalg.inv(A); theta = Ainv @ b
        bounds = [float(z(i) @ theta + alpha * math.sqrt(z(i) @ Ainv @ z(i))) for i in range(6)]
        choice = max(MENU, key=lambda i: (bounds[i], -MENU.index(i)))
        r = float(z(choice) @ THETA)
        log.append({'choice': choice, 'bounds': [round(v, 10) for v in bounds]})
        D.append(z(choice)); y.append(r)
    # Slide 32 starts every bound at alpha * sqrt(2): two active features, nothing observed yet.
    assert abs(log[0]['bounds'][0] - alpha * math.sqrt(2)) < 1e-9
    # Peach crisp is never served, yet its bound falls as apple crisp and peach pie are served.
    assert log[-1]['bounds'][TEST] < log[0]['bounds'][TEST] - 1
    out = {'alpha': alpha, 'log': log}
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'linucb.json'), 'w') as f:
        json.dump(out, f, separators=(',', ':'))
    print('alpha', alpha, 'first bound', log[0]['bounds'][0], 'peach crisp after 40', log[-1]['bounds'][TEST])


if __name__ == '__main__':
    main()
