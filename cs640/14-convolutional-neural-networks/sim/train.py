"""Lecture 14 map: generate a small digit dataset, train the reference CNN and its fully connected
rivals, and export everything the map shows to ../data/cnn.json.

Run from the project root:  .venv/bin/python maps/cs640/14-convolutional-neural-networks/sim/train.py
No downloads. Digits are drawn procedurally from stroke templates (PIL), so the data are our own.
Every number the map prints about the networks comes from this file or from live TypeScript that
sim/check.ts compares against it.
"""
import json, math, os, time
import numpy as np
import torch, torch.nn as nn, torch.nn.functional as F
from PIL import Image, ImageDraw

torch.set_num_threads(2)
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'cnn.json')
N = 16          # image side in pixels
SS = 4          # supersampling factor for the renderer
rng = np.random.default_rng(640)
torch.manual_seed(640)

# ------------------------------------------------------------------ digits from strokes
def arc(cx, cy, rx, ry, a0, a1, n=24):
    t = np.radians(np.linspace(a0, a1, n))
    return list(zip(cx + rx * np.cos(t), cy - ry * np.sin(t)))

# Glyph coordinates: u across (0..1), v down (0..1).
GLYPHS = {
    0: [arc(.5, .5, .5, .5, 90, 450, 40)],
    1: [[(.5, 0), (.5, 1)], [(.5, 0), (.22, .22)]],
    2: [arc(.5, .28, .48, .28, 160, -40) + [(0, 1), (1, 1)]],
    3: [arc(.5, .26, .45, .26, 150, -90), arc(.5, .73, .5, .27, 90, -150)],
    4: [[(.72, 0), (0, .68), (1, .68)], [(.72, 0), (.72, 1)]],
    5: [[(.95, 0), (.12, 0), (.06, .44)] + arc(.48, .68, .5, .32, 135, -150)],
    6: [[(.85, 0), (.2, .45)] + arc(.5, .72, .46, .28, 160, 520, 40)],
    7: [[(0, 0), (1, 0), (.32, 1)]],
    8: [arc(.5, .25, .4, .25, 270, 630, 36), arc(.5, .72, .5, .28, 90, 450, 36)],
    9: [arc(.5, .28, .46, .28, 0, 360, 36), [(.96, .3), (.82, 1)]],
}

def render(d, r=rng, shift=True):
    """One antialiased 16×16 image in [0,1] (1 = ink)."""
    H = r.uniform(9.0, 12.0)                     # glyph height in pixels
    W = H * r.uniform(.5, .72) * (.45 if d == 1 else 1)
    rot = math.radians(r.uniform(-11, 11)); shear = r.uniform(-.18, .18)
    cx = 8 + (r.uniform(-2, 2) if shift else 0); cy = 8 + (r.uniform(-1.5, 1.5) if shift else 0)
    width = r.uniform(1.05, 1.75)
    img = Image.new('L', (N * SS, N * SS), 0)
    dr = ImageDraw.Draw(img)
    c, s = math.cos(rot), math.sin(rot)
    for stroke in GLYPHS[d]:
        pts = []
        for u, v in stroke:
            x, y = (u - .5) * W, (v - .5) * H
            x += shear * y
            x, y = c * x - s * y, s * x + c * y
            pts.append(((cx + x) * SS, (cy + y) * SS))
        dr.line(pts, fill=255, width=max(1, int(round(width * SS))), joint='curve')
        rad = width * SS / 2
        for (x, y) in (pts[0], pts[-1]):
            dr.ellipse([x - rad, y - rad, x + rad, y + rad], fill=255)
    a = np.asarray(img, dtype=np.float32).reshape(N, SS, N, SS).mean(axis=(1, 3)) / 255.
    return np.clip(a, 0, 1)

def dataset(n, seed):
    r = np.random.default_rng(seed)
    y = r.integers(0, 10, n)
    X = np.stack([render(int(d), r) for d in y])
    return X.astype(np.float32), y.astype(np.int64)

t0 = time.time()
Xtr, ytr = dataset(6000, 1)
Xte, yte = dataset(2000, 2)
print('data', Xtr.shape, Xte.shape, f'{time.time() - t0:.1f}s')

# ------------------------------------------------------------------ models
class CNN(nn.Module):
    def __init__(s):
        super().__init__()
        s.c1 = nn.Conv2d(1, 4, 3, padding=1)
        s.c2 = nn.Conv2d(4, 8, 3, padding=1)
        s.fc = nn.Linear(8 * 4 * 4, 10)
    def forward(s, x, trace=False):
        a1 = F.relu(s.c1(x)); p1 = F.max_pool2d(a1, 2)
        a2 = F.relu(s.c2(p1)); p2 = F.max_pool2d(a2, 2)
        z = s.fc(p2.flatten(1))
        return (z, dict(c1=a1, p1=p1, c2=a2, p2=p2, z=z)) if trace else z

class Dense(nn.Module):
    """Fully connected rival: 256 → 64 → 10."""
    def __init__(s):
        super().__init__(); s.h = nn.Linear(256, 64); s.o = nn.Linear(64, 10)
    def forward(s, x): return s.o(F.relu(s.h(x.flatten(1))))

def nparams(m): return sum(p.numel() for p in m.parameters())

def fit(model, X, y, epochs=14, lr=3e-3, seed=0, wd=0.05):
    """AdamW with weight decay (an L2-style regulariser, as AlexNet and VGG used)."""
    torch.manual_seed(seed)
    opt = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=wd)
    Xt = torch.tensor(X)[:, None]; yt = torch.tensor(y)
    hist = []
    for ep in range(epochs):
        perm = torch.randperm(len(Xt))
        tot = 0.
        for i in range(0, len(Xt), 64):
            idx = perm[i:i + 64]
            loss = F.cross_entropy(model(Xt[idx]), yt[idx])
            opt.zero_grad(); loss.backward(); opt.step(); tot += loss.item() * len(idx)
        hist.append(tot / len(Xt))
    return hist

@torch.no_grad()
def accuracy(model, X, y):
    return float((model(torch.tensor(X)[:, None]).argmax(1).numpy() == y).mean())

# The permutation experiment of slide 6: scramble pixel order the same way everywhere.
perm = rng.permutation(N * N)
P = lambda X: X.reshape(len(X), -1)[:, perm].reshape(X.shape)

runs = {}
for name, make, X1, X2 in [('cnn', CNN, Xtr, Xte), ('dense', Dense, Xtr, Xte),
                           ('cnn_perm', CNN, P(Xtr), P(Xte)), ('dense_perm', Dense, P(Xtr), P(Xte))]:
    torch.manual_seed(1); m = make(); t0 = time.time()
    h = fit(m, X1, ytr, seed=1)
    runs[name] = dict(model=m, loss=h, train=accuracy(m, X1, ytr), test=accuracy(m, X2, yte), params=nparams(m))
    print(name, nparams(m), 'train %.4f test %.4f' % (runs[name]['train'], runs[name]['test']), f'{time.time() - t0:.1f}s')

# Small-data run: the inductive-bias comparison with 300 training digits (as in UDL §10.2.7, our data).
small = {}
for name, make in [('cnn', CNN), ('dense', Dense)]:
    m = make(); fit(m, Xtr[:300], ytr[:300], epochs=120, seed=2)
    small[name] = dict(train=accuracy(m, Xtr[:300], ytr[:300]), test=accuracy(m, Xte, yte))
    print('small', name, small[name])

net = runs['cnn']['model'].eval()

# ------------------------------------------------------------------ export helpers
def arr(t): return np.round(np.asarray(t, dtype=np.float64), 6).tolist()

# Examples: three test digits per class, with predictions.
examples = []
for d in range(10):
    idx = np.where(yte == d)[0][:3]
    for i in idx: examples.append(dict(label=int(d), x=arr(Xte[i].reshape(-1))))

# Trace for the TypeScript check: every intermediate tensor for six inputs.
trace = []
with torch.no_grad():
    for i in [0, 1, 2, 3, 4, 5]:
        z, T = net(torch.tensor(Xte[i])[None, None], trace=True)
        trace.append(dict(x=arr(Xte[i].reshape(-1)), **{k: arr(v[0].numpy().reshape(-1)) for k, v in T.items()},
                          p=arr(torch.softmax(z, 1)[0].numpy())))

# Top-activating 8×8 input patches for each conv2 channel (Erhan / Zeiler-Fergus style probe).
with torch.no_grad():
    _, T = net(torch.tensor(Xte)[:, None], trace=True)
a2 = T['c2'].numpy()                                  # n, 8, 8, 8
pad = np.pad(Xte, ((0, 0), (3, 4), (3, 4)))          # conv2 unit (i,j) sees input rows 2i-3 .. 2i+4
gallery = []
for ch in range(8):
    flat = a2[:, ch].reshape(len(a2), -1)
    best = flat.max(1).argsort()[::-1]
    tiles, seen = [], set()
    for n in best:
        if n in seen: continue
        seen.add(int(n)); k = int(flat[n].argmax()); i, j = divmod(k, 8)
        tiles.append(dict(n=int(n), i=i, j=j, a=round(float(flat[n, k]), 4), patch=arr(pad[n, 2 * i:2 * i + 8, 2 * j:2 * j + 8].reshape(-1))))
        if len(tiles) == 6: break
    gallery.append(tiles)
# Average activation of each pool2 channel per class: what the head reads.
p2 = T['p2'].numpy().reshape(len(Xte), 8, 16).mean(2)
classmean = [arr(p2[yte == d].mean(0)) for d in range(10)]

# ------------------------------------------------------------------ assertions on the lecture's equations
def conv_out(n, k, s=1, p=0, d=1): return (n + 2 * p - d * (k - 1) - 1) // s + 1
assert conv_out(16, 3, 1, 1) == 16 and conv_out(16, 3, 1, 0) == 14 and conv_out(12, 3, 2, 1) == 6
# MNIST-1D (UDL §10.2.7): 40 → 19 → 9 → 4 with K=3, stride 2, valid; 2,050 vs 59,065 parameters.
assert [conv_out(40, 3, 2), conv_out(19, 3, 2), conv_out(9, 3, 2)] == [19, 9, 4]
mn_cnn = (15 * 1 * 3 + 15) + 2 * (15 * 15 * 3 + 15) + (60 * 10 + 10)
mn_fc = (40 * 285 + 285) + (285 * 135 + 135) + (135 * 60 + 60) + (60 * 10 + 10)
assert (mn_cnn, mn_fc) == (2050, 59065)
# Problem 10.8 and 10.14 (weights, biases).
assert (3 * 4 * 3, 4, 4 * 10 * 5, 10) == (36, 4, 200, 10) and (3 * 10 * 5 * 5, 10) == (750, 10)
# Receptive fields (problems 10.9–10.11, Fig. 10.6).
def rf(layers):
    R, J, out = 1, 1, []
    for k, s, d in layers: R += (k - 1) * d * J; J *= s; out.append(R)
    return out
assert rf([(3, 1, 1)] * 3)[-1] == 7 and rf([(7, 1, 1)] * 3)[-1] == 19
assert rf([(5, 2, 1), (3, 1, 1), (5, 1, 2)]) == [5, 9, 25]
assert rf([(3, 1, 1), (3, 1, 1), (3, 2, 1), (3, 1, 1)]) == [3, 5, 7, 11]
assert rf([(3, 1, 1), (2, 2, 1), (3, 1, 1), (2, 2, 1)]) == [3, 4, 8, 10]      # our tower
# Our network's parameter count.
assert runs['cnn']['params'] == (4 * 9 + 4) + (8 * 4 * 9 + 8) + (128 * 10 + 10) == 1626
# Slide 6: a dense layer from a 224×224 RGB image to a same-size hidden layer.
assert 150528 ** 2 > 22e9 and 224 * 224 * 3 == 150528

# AlexNet and VGG-19 as the book describes them (UDL Figs. 10.16–10.17); pooling 3×3/2 for AlexNet
# is from Krizhevsky et al. (the book does not state it), and it yields the book's 55, 27, 13, 6.
def count(layers, c_in=3, side=224):
    rows, total = [], 0
    for L in layers:
        if L[0] == 'conv':
            _, k, s, p, c, g = L
            side = conv_out(side, k, s, p); w = k * k * (c_in // g) * c; b = c
            rows.append(dict(kind='conv', k=k, s=s, side=side, c=c, weights=w, biases=b, groups=g)); c_in = c
        elif L[0] == 'pool':
            _, k, s = L; side = conv_out(side, k, s); rows.append(dict(kind='pool', k=k, s=s, side=side, c=c_in, weights=0, biases=0))
        else:
            _, n = L; fan = side * side * c_in if rows and rows[-1]['kind'] != 'fc' else c_in
            rows.append(dict(kind='fc', side=1, c=n, weights=fan * n, biases=n)); c_in = n; side = 1
        total += rows[-1]['weights'] + rows[-1]['biases']
    return rows, total
alex_layers = lambda g: [('conv', 11, 4, 2, 96, 1), ('pool', 3, 2), ('conv', 5, 1, 2, 256, g), ('pool', 3, 2),
                         ('conv', 3, 1, 1, 384, 1), ('conv', 3, 1, 1, 384, g), ('conv', 3, 1, 1, 256, g), ('pool', 3, 2),
                         ('fc', 4096), ('fc', 4096), ('fc', 1000)]
alex, alex_total = count(alex_layers(1))
alex_g, alex_g_total = count(alex_layers(2))
assert [r['side'] for r in alex[:8]] == [55, 27, 27, 13, 13, 13, 13, 6] and alex[8]['weights'] == 9216 * 4096
assert alex[0]['weights'] + alex[0]['biases'] == 34944
vgg_layers = []
for c, n in [(64, 2), (128, 2), (256, 4), (512, 4), (512, 4)]:
    vgg_layers += [('conv', 3, 1, 1, c, 1)] * n + [('pool', 2, 2)]
vgg_layers += [('fc', 4096), ('fc', 4096), ('fc', 1000)]
vgg, vgg_total = count(vgg_layers)
assert vgg_total == 143667240 and sum(r['kind'] != 'pool' for r in vgg) == 19
print('alexnet', alex_total, 'grouped', alex_g_total, 'vgg19', vgg_total)

# The two 1D kernels of slide 20 on its signal (zero padding, K=3, stride 1).
x1 = np.array([5.2, 5.3, 5.4, 5.1, 10.1, 10.3, 9.9, 10.3, 3.2, 3.4, 3.3, 3.1])
def conv1d(x, w):
    xp = np.pad(x, 1); return np.array([xp[i:i + 3] @ w for i in range(len(x))])
smooth = conv1d(x1, np.array([.33, .33, .33])); diff = conv1d(x1, np.array([-.5, 0, .5]))
assert abs(smooth[0] - .33 * (5.2 + 5.3)) < 1e-12 and abs(diff[4] - .5 * (10.3 - 5.1)) < 1e-12

# Translation: conv1 is exactly equivariant on the interior; max pooling keeps many values on a 1-pixel shift.
with torch.no_grad():
    x = torch.tensor(Xte[:200])[:, None]
    xs = torch.roll(x, 1, dims=3); xs[..., 0] = 0
    a, b = F.relu(net.c1(x)), F.relu(net.c1(xs))
    assert torch.allclose(b[..., 2:-1], a[..., 1:-2], atol=1e-6)
    pa, pb = F.max_pool2d(a, 2), F.max_pool2d(b, 2)
    nz = pa > 1e-6
    same = float(((pa - pb).abs() < 1e-6)[nz].float().mean())
    agree = float((net(x).argmax(1) == net(xs).argmax(1)).float().mean())
print('pool1 units unchanged by a 1-px shift (non-zero units): %.3f, class agreement %.3f' % (same, agree))

sd = {k: arr(v.numpy()) for k, v in net.state_dict().items()}
out = dict(
    size=N,
    weights=dict(c1w=sd['c1.weight'], c1b=sd['c1.bias'], c2w=sd['c2.weight'], c2b=sd['c2.bias'], fcw=sd['fc.weight'], fcb=sd['fc.bias']),
    runs={k: dict(train=v['train'], test=v['test'], params=v['params'], loss=[round(x, 5) for x in v['loss']]) for k, v in runs.items()},
    small=small, ntrain=len(Xtr), ntest=len(Xte), nsmall=300,
    perm=perm.tolist(), examples=examples, trace=trace, gallery=gallery, classmean=classmean,
    shift=dict(pool1Same=same, classAgree=agree),
    alexnet=dict(layers=alex, total=alex_total, grouped=alex_g_total),
    vgg=dict(layers=vgg, total=vgg_total),
    mnist1d=dict(cnn=mn_cnn, fc=mn_fc),
    slide20=dict(x=x1.tolist(), smooth=arr(smooth), diff=arr(diff)),
)
with open(OUT, 'w') as f: json.dump(out, f, separators=(',', ':'))
print('wrote', os.path.relpath(OUT), os.path.getsize(OUT) // 1024, 'KB')
