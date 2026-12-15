"""Shared numerics for the lecture 13 map. Mirrors src/model.ts line for line where the browser
recomputes the same thing, so sim/check.ts can compare the two."""
import numpy as np

M32 = 0xFFFFFFFF


def mulberry(seed):
    """mulberry32, bit-identical to the TypeScript version in src/model.ts."""
    s = [seed & M32]

    def r():
        s[0] = (s[0] + 0x6D2B79F5) & M32
        t = s[0]
        t = ((t ^ (t >> 15)) * (t | 1)) & M32
        t = t ^ ((t + (((t ^ (t >> 7)) * (t | 61)) & M32)) & M32)
        return ((t ^ (t >> 14)) & M32) / 4294967296
    return r


def gauss(r):
    u = 1 - r()
    v = r()
    return float(np.sqrt(-2 * np.log(u)) * np.cos(2 * np.pi * v))


def shuffle(n, r):
    a = list(range(n))
    for i in range(n - 1, 0, -1):
        j = int(np.floor(r() * (i + 1)))
        a[i], a[j] = a[j], a[i]
    return a


# ----------------------------------------------------------------- the two 2-parameter problems
def lin_terms(p, x, y):
    """Slide 30: h = theta0 + theta1 x, per-example loss 1/2 (h - y)^2 so the mean is J."""
    r = p[0] + p[1] * x - y
    return 0.5 * r * r, np.stack([r, r * x], -1)


def gabor_f(p, x):
    z = p[0] + 0.06 * p[1] * x
    return np.sin(z) * np.exp(-z * z / 32)


def gabor_terms(p, x, y):
    """UDL eq. 6.8-6.9, per example (f - y)^2. The map averages over examples (the slides' 1/n)."""
    z = p[0] + 0.06 * p[1] * x
    e = np.exp(-z * z / 32)
    f = np.sin(z) * e
    d = e * (np.cos(z) - z * np.sin(z) / 16)
    r = f - y
    g = 2 * r * d
    return r * r, np.stack([g, g * 0.06 * x], -1)


def mean_loss(terms, p, x, y):
    l, g = terms(np.asarray(p, float), x, y)
    return float(l.mean()), g.mean(0)


def batch_grad(terms, p, x, y, idx):
    """Sum in index order then divide, exactly as the TypeScript loop does."""
    g0 = 0.0
    g1 = 0.0
    for i in idx:
        _, g = terms(np.asarray(p, float), x[i:i + 1], y[i:i + 1])
        g0 += float(g[0, 0])
        g1 += float(g[0, 1])
    return np.array([g0 / len(idx), g1 / len(idx)])


def optimize(terms, x, y, opt, alpha, batch, start, steps, seed,
             beta=0.9, gamma=0.999, eps=1e-8, decay=1.0, every=0):
    """UDL 6.1-6.4: gd, sgd, momentum (eq 6.11), nesterov (6.12), rmsprop (Notes), adam (6.15-6.17),
    sign (6.13-6.14). Batches are drawn without replacement, reshuffled every epoch."""
    n = len(x)
    batch = max(1, min(n, batch))
    r = mulberry(seed)
    p = np.array(start, float)
    m = np.zeros(2)
    v = np.zeros(2)
    out = [p.copy()]
    order, pos, epoch = [], n, 0
    for t in range(steps):
        if pos >= n:
            order = list(range(n)) if batch >= n else shuffle(n, r)
            pos = 0
            epoch += 1
        idx = order[pos:pos + batch]
        pos += batch
        a = alpha * (decay ** ((epoch - 1) // every) if every else 1.0)
        if opt == 'nesterov':
            g = batch_grad(terms, p - a * beta * m, x, y, idx)
        else:
            g = batch_grad(terms, p, x, y, idx)
        if opt in ('gd', 'sgd'):
            p = p - a * g
        elif opt in ('momentum', 'nesterov'):
            m = beta * m + (1 - beta) * g
            p = p - a * m
        elif opt == 'line':
            f = lambda q: mean_loss(terms, p - q * g, x, y)[0]
            lo, hi = 0.0, a
            k = (np.sqrt(5) - 1) / 2
            c, d = hi - k * (hi - lo), lo + k * (hi - lo)
            fc, fd = f(c), f(d)
            for _ in range(80):
                if fc < fd:
                    hi, d, fd = d, c, fc
                    c = hi - k * (hi - lo)
                    fc = f(c)
                else:
                    lo, c, fc = c, d, fd
                    d = lo + k * (hi - lo)
                    fd = f(d)
            q = (lo + hi) / 2
            p = p - q * g
        elif opt == 'sign':
            p = p - a * g / (np.sqrt(g * g) + eps)
        elif opt == 'rmsprop':
            v = gamma * v + (1 - gamma) * g * g
            p = p - a * g / (np.sqrt(v) + eps)
        elif opt == 'adam':
            m = beta * m + (1 - beta) * g
            v = gamma * v + (1 - gamma) * g * g
            mh = m / (1 - beta ** (t + 1))
            vh = v / (1 - gamma ** (t + 1))
            p = p - a * mh / (np.sqrt(vh) + eps)
        else:
            raise ValueError(opt)
        out.append(p.copy())
        if not np.all(np.isfinite(p)) or np.abs(p).max() > 1e6:
            break
    return np.array(out)


# ----------------------------------------------------------------- small MLP, 2 -> H -> H -> 1
def mlp_init(H, seed):
    r = mulberry(seed)
    sizes = [(2, H), (H, H), (H, 1)]
    W, b = [], []
    for fi, fo in sizes:
        s = np.sqrt(2.0 / fi)
        W.append(np.array([[gauss(r) * s for _ in range(fo)] for _ in range(fi)]))
        b.append(np.zeros(fo))
    return W, b


def mlp_forward(W, b, X):
    acts = [X]
    pre = []
    h = X
    for k in range(3):
        z = h @ W[k] + b[k]
        pre.append(z)
        h = np.maximum(z, 0) if k < 2 else z
        acts.append(h)
    return pre, acts


def bce_logits(z, y):
    """Mean binary cross-entropy (UDL eq 5.20 divided by I), computed stably from the logit."""
    return float(np.mean(np.maximum(z, 0) - z * y + np.log1p(np.exp(-np.abs(z)))))


def mlp_grads(W, b, X, y, lam):
    pre, acts = mlp_forward(W, b, X)
    z = pre[2][:, 0]
    p = 1 / (1 + np.exp(-z))
    d = ((p - y) / len(y))[:, None]
    gW, gb = [None] * 3, [None] * 3
    for k in (2, 1, 0):
        gW[k] = acts[k].T @ d + 2 * lam * W[k]
        gb[k] = d.sum(0)
        if k:
            d = (d @ W[k].T) * (pre[k - 1] > 0)
    return gW, gb, bce_logits(z, y)


def mlp_train(W, b, X, y, Xv, yv, epochs, lr, lam, beta=0.9, gamma=0.999, eps=1e-8):
    """Full-batch Adam on mean BCE + lam * sum of squared weights."""
    W = [w.copy() for w in W]
    b = [c.copy() for c in b]
    mW = [np.zeros_like(w) for w in W]
    vW = [np.zeros_like(w) for w in W]
    mb = [np.zeros_like(c) for c in b]
    vb = [np.zeros_like(c) for c in b]
    tr, va = [], []
    for t in range(epochs):
        gW, gb, loss = mlp_grads(W, b, X, y, lam)
        for k in range(3):
            for P, G, M, V in ((W, gW, mW, vW), (b, gb, mb, vb)):
                M[k] = beta * M[k] + (1 - beta) * G[k]
                V[k] = gamma * V[k] + (1 - gamma) * G[k] ** 2
                P[k] = P[k] - lr * (M[k] / (1 - beta ** (t + 1))) / (np.sqrt(V[k] / (1 - gamma ** (t + 1))) + eps)
        tr.append(bce_logits(mlp_forward(W, b, X)[0][2][:, 0], y))
        va.append(bce_logits(mlp_forward(W, b, Xv)[0][2][:, 0], yv))
    return W, b, np.array(tr), np.array(va)


# ----------------------------------------------------------------- deep net gradient per layer
def deep_grads(depth, width, act, seed, batch=64):
    """Gradient norm of every weight matrix at initialisation. Same weights for both activations."""
    r = mulberry(seed)
    X = np.array([[gauss(r) for _ in range(width)] for _ in range(batch)])
    y = np.array([gauss(r) for _ in range(batch)])
    W = []
    for k in range(depth + 1):
        fo = 1 if k == depth else width
        s = np.sqrt(2.0 / width)
        W.append(np.array([[gauss(r) * s for _ in range(fo)] for _ in range(width)]))
    h = X
    pre, acts = [], [X]
    for k in range(depth + 1):
        z = h @ W[k]
        pre.append(z)
        if k < depth:
            h = 1 / (1 + np.exp(-z)) if act == 'sigmoid' else np.maximum(z, 0)
        else:
            h = z
        acts.append(h)
    d = (acts[-1][:, 0] - y)[:, None] / batch
    norms = [0.0] * (depth + 1)
    for k in range(depth, -1, -1):
        g = acts[k].T @ d
        norms[k] = float(np.sqrt((g * g).sum()))
        if k:
            d = d @ W[k].T
            a = acts[k]
            d = d * (a * (1 - a) if act == 'sigmoid' else (pre[k - 1] > 0))
    sizes = [W[k].size for k in range(depth + 1)]
    return norms, sizes
