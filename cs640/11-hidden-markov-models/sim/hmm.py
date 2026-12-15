# Reference HMM computations for the CS640 lecture 11 map.
# Run from maps/:  ../.venv/bin/python cs640/11-hidden-markov-models/sim/hmm.py
# Writes data/hmm.json. Every number the map quotes is asserted here against the lecture's
# recursions, against brute-force enumeration, and against the figures of SLP3 Appendix A.
#
# State order everywhere: 0 = H (hot), 1 = C (cold). Ice-cream counts 1, 2, 3 are symbols 0, 1, 2.
# Lecture time is zero-based: O = [o_0 .. o_{T-1}].
import itertools, json, pathlib
import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / 'data' / 'hmm.json'
rng = np.random.default_rng(2799)  # Eisner's climatologist lives in 2799

# SLP3 Fig. A.2 (draft of Aug 2026): P(H|start)=.8, P(C|start)=.2 (Fig. A.5 labels)
PI = np.array([.8, .2])
A = np.array([[.6, .4],   # from H: to H, to C
              [.5, .5]])  # from C: to H, to C
B = np.array([[.2, .4, .4],   # H emits 1, 2, 3
              [.5, .4, .1]])  # C emits 1, 2, 3


def obs(s):
    return np.array([int(c) - 1 for c in s.replace(' ', '')])


def run(o, pi=PI, a=A, b=B):
    """All trellis quantities, lecture and book conventions side by side."""
    T, N = len(o), len(pi)
    alpha = np.zeros((T, N))          # Pr[o_0..o_t, q_t=i]       = book alpha_{t+1}(i)
    pF = np.zeros((T + 1, N))         # Pr[o_0..o_{t-1}, q_t=i]   = lecture p_F(t, i)
    pF[0] = pi
    for t in range(T):
        alpha[t] = pF[t] * b[:, o[t]]
        pF[t + 1] = alpha[t] @ a
    pb = np.ones((T + 1, N))          # Pr[o_t..o_{T-1} | q_t=i]  = lecture p_b(t, i)
    for t in reversed(range(T)):
        pb[t] = b[:, o[t]] * (a @ pb[t + 1])
    beta = np.array([a @ pb[t + 1] for t in range(T)])  # book beta_{t+1}(i): excludes o_t
    L = alpha[-1].sum()
    v = np.zeros((T, N)); ptr = np.zeros((T, N), int)  # v[t] = lecture p_V(t+1, i) = book v_{t+1}
    v[0] = pi * b[:, o[0]]
    for t in range(1, T):
        cand = v[t - 1][:, None] * a * b[:, o[t]][None, :]   # cand[from, to]
        ptr[t] = cand.argmax(0); v[t] = cand.max(0)
    path = [int(v[-1].argmax())]
    for t in range(T - 1, 0, -1):
        path.insert(0, int(ptr[t, path[0]]))
    gamma = alpha * beta / L
    xi = np.array([alpha[t][:, None] * a * pb[t + 1][None, :] / L for t in range(T - 1)]).reshape(T - 1, N, N)
    # Invariants the map relies on
    assert np.allclose(pF[-1].sum(), L)
    assert np.allclose((pi * pb[0]).sum(), L)
    for t in range(T + 1):
        assert np.isclose((pF[t] * pb[t]).sum(), L)          # any cut, lecture convention
    for t in range(T):
        assert np.isclose((alpha[t] * beta[t]).sum(), L)     # Eq. A.21, book convention
    assert np.allclose(gamma.sum(1), 1)
    if T > 1:
        assert np.allclose(xi.sum(2), gamma[:-1]) and np.allclose(xi.sum(1), gamma[1:])
    # Brute force over all N^T hidden paths (short diaries only)
    paths = []
    if T > 12:
        return dict(alpha=alpha, pF=pF, pb=pb, beta=beta, L=L, v=v, ptr=ptr, path=path, gamma=gamma, xi=xi, paths=[])
    for q in itertools.product(range(N), repeat=T):
        prior = pi[q[0]] * np.prod([a[i, j] for i, j in zip(q, q[1:])])
        emit = np.prod([b[q[t], o[t]] for t in range(T)])
        paths.append((''.join('HC'[i] for i in q), prior, emit, prior * emit))
    assert np.isclose(sum(p[3] for p in paths), L)
    best = max(paths, key=lambda p: p[3])
    assert np.isclose(best[3], v[-1].max()) and best[0] == ''.join('HC'[i] for i in path)
    assert np.allclose(gamma, [[sum(p[3] for p in paths if p[0][t] == 'HC'[s]) / L for s in range(N)] for t in range(T)])
    return dict(alpha=alpha, pF=pF, pb=pb, beta=beta, L=L, v=v, ptr=ptr, path=path, gamma=gamma, xi=xi,
                paths=[dict(q=p[0], prior=p[1], emit=p[2], joint=p[3]) for p in paths])


# ---------------------------------------------------------------- the reading's worked example, 3 1 3
o313 = obs('313')
r = run(o313)
H, C = 0, 1
assert np.allclose(r['alpha'][0], [.32, .02])                      # Fig. A.5: alpha_1(2)=.32, alpha_1(1)=.02
assert np.isclose(r['alpha'][1, H], .32 * .6 * .2 + .02 * .5 * .2) and np.isclose(r['alpha'][1, H], .0404)
assert np.isclose(r['alpha'][1, C], .32 * .4 * .5 + .02 * .5 * .5) and np.isclose(r['alpha'][1, C], .069)
assert np.isclose(r['v'][1, H], .0384) and np.isclose(r['v'][1, C], .064)   # Fig. A.8 (.038 rounded)
assert np.isclose(r['L'], .028562)
assert ''.join('HC'[i] for i in r['path']) == 'HCH' and np.isclose(r['v'][-1].max(), .0128)
joint = {p['q']: p['joint'] for p in r['paths']}
assert np.isclose(joint['HHH'], .009216) and joint['HCH'] > joint['HHH']   # §A.4 prose names HHH; numbers say HCH
hhc = next(p for p in r['paths'] if p['q'] == 'HHC')
assert np.isclose(hhc['emit'], .4 * .2 * .1) and np.isclose(hhc['prior'], .8 * .6 * .4) and np.isclose(hhc['joint'], .001536)

# Single observation "1": emission alone prefers C, the joint prefers H (slide 25's three objectives)
r1 = run(obs('1'))
assert B[C, 0] > B[H, 0] and r1['path'] == [H] and r1['gamma'][0].argmax() == H

# ---------------------------------------------------------------- SLP3 Fig. A.1a weather chain (H, C, W)
chain_pi = np.array([.1, .7, .2])
chain = np.array([[.6, .1, .3], [.1, .8, .1], [.3, .1, .6]])
assert np.allclose(chain.sum(1), 1)
def seqp(q):
    return chain_pi[q[0]] * np.prod([chain[i, j] for i, j in zip(q, q[1:])])
hhhh, chch = seqp([0, 0, 0, 0]), seqp([1, 0, 1, 0])
assert np.isclose(hhhh, .0216) and np.isclose(chch, .0007)

# ---------------------------------------------------------------- sampled diaries from Fig. A.2
def sample(T, seed):
    g = np.random.default_rng(seed)
    q = [g.choice(2, p=PI)]
    for _ in range(T - 1):
        q.append(g.choice(2, p=A[q[-1]]))
    return [int(g.choice(3, p=B[s]) + 1) for s in q], [int(s) for s in q]

# Pick the overview diary: 8 days from the model, chosen (by seed) so that per-day posterior
# decoding and Viterbi disagree on at least one day, which the recognition step points at.
for seed in range(1, 400):
    d8, w8 = sample(8, seed)
    z = run(np.array(d8) - 1)
    post = list(z['gamma'].argmax(1))
    if post != z['path'] and len(set(d8)) == 3:
        break
r8 = run(np.array(d8) - 1)
train, train_w = sample(60, 640)
rt = run(np.array(train) - 1)

# ---------------------------------------------------------------- Baum-Welch (lecture slide 31: A, B and pi)
def em(seqs, pi, a, b, iters):
    trace = []
    for it in range(iters + 1):
        runs = [run(np.array(s), pi, a, b) for s in seqs]
        ll = sum(np.log(z['L']) for z in runs)
        trace.append(dict(pi=pi.copy(), A=a.copy(), B=b.copy(), ll=ll))
        if it == iters:
            break
        g0 = sum(z['gamma'][0] for z in runs) / len(runs)
        xs = sum(z['xi'].sum(0) for z in runs if len(z['xi']))
        gs = sum(z['gamma'][:-1].sum(0) for z in runs)
        gb = sum(np.array([z['gamma'][np.array(s) == k].sum(0) for k in range(3)]).T for z, s in zip(runs, seqs))
        gall = sum(z['gamma'].sum(0) for z in runs)
        pi, a, b = g0, xs / gs[:, None], gb / gall[:, None]
        assert np.allclose(a.sum(1), 1) and np.allclose(b.sum(1), 1) and np.isclose(pi.sum(), 1)
    lls = [t['ll'] for t in trace]
    assert min(np.diff(lls)) > -1e-9, 'EM likelihood decreased'
    return trace

init = dict(pi=np.array([.5, .5]), A=np.array([[.7, .3], [.4, .6]]), B=np.array([[.3, .3, .4], [.4, .35, .25]]))
tr = em([list(np.array(train) - 1)], init['pi'], init['A'], init['B'], 60)

# Restarts: random Dirichlet starts on the same diary (slide 33)
starts = []
for k in range(24):
    p0 = rng.dirichlet([1, 1]); a0 = rng.dirichlet([1, 1], 2); b0 = rng.dirichlet([1, 1, 1], 2)
    t = em([list(np.array(train) - 1)], p0, a0, b0, 60)
    starts.append(dict(pi=p0, A=a0, B=b0, ll=t[-1]['ll'], ll0=t[0]['ll']))

# Label switching: swapping the two state labels leaves the likelihood unchanged (slide 27)
P = [1, 0]
assert np.isclose(run(np.array(train) - 1, PI[P], A[np.ix_(P, P)], B[P])['L'], rt['L'])

# ---------------------------------------------------------------- §A.5 three visible pages
pages = ['332', '112', '123']
labels = ['HHC', 'CCC', 'CHH']
pc = np.zeros(2); tc = np.zeros((2, 2)); bc = np.zeros((2, 3))
for s, w in zip(pages, labels):
    q = ['HC'.index(c) for c in w]; ob = obs(s)
    pc[q[0]] += 1
    for i, j in zip(q, q[1:]):
        tc[i, j] += 1
    for i, k in zip(q, ob):
        bc[i, k] += 1
assert np.allclose(pc / pc.sum(), [1 / 3, 2 / 3])
assert np.allclose(tc / tc.sum(1, keepdims=True), [[2 / 3, 1 / 3], [1 / 3, 2 / 3]])
assert np.allclose(bc / bc.sum(1, keepdims=True), [[0, .25, .75], [.6, .4, 0]])
hidden = em([list(obs(s)) for s in pages], init['pi'], init['A'], init['B'], 40)


def J(x):
    if isinstance(x, dict):
        return {k: J(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [J(v) for v in x]
    if isinstance(x, np.ndarray):
        return J(x.tolist())
    if isinstance(x, (np.floating, float)):
        return float(x)
    if isinstance(x, (np.integer,)):
        return int(x)
    return x


data = dict(
    model=dict(pi=PI, A=A, B=B, states=['H', 'C'], source='SLP3 Fig. A.2'),
    r313=r, r1=r1,
    chain=dict(pi=chain_pi, A=chain, states=['HOT', 'COLD', 'WARM'], hhhh=hhhh, chch=chch),
    diary8=dict(obs=d8, weather=w8, seed=seed, r=r8),
    train=dict(obs=train, weather=train_w, seed=640),
    em=dict(init=init, trace=tr),
    restarts=starts,
    pages=dict(obs=pages, weather=labels, pi=pc / pc.sum(), A=tc / tc.sum(1, keepdims=True), B=bc / bc.sum(1, keepdims=True),
               counts=dict(pi=pc, A=tc, B=bc), hidden=hidden),
)
OUT.write_text(json.dumps(J(data)))
print('diary8', d8, 'weather', ''.join('HC'[i] for i in w8), 'viterbi', ''.join('HC'[i] for i in r8['path']),
      'posterior', ''.join('HC'[i] for i in r8['gamma'].argmax(1)), 'seed', seed)
print('313 L', r['L'], 'viterbi HCH', r['v'][-1].max())
print('train', ''.join(map(str, train)), 'true ll', np.log(rt['L']))
print('em ll', tr[0]['ll'], '->', tr[-1]['ll'], 'A', tr[-1]['A'].round(3).tolist(), 'B', tr[-1]['B'].round(3).tolist())
print('restarts', sorted(round(s['ll'], 3) for s in starts))
print('pages hidden ll', hidden[0]['ll'], '->', hidden[-1]['ll'])
print('all assertions passed')
