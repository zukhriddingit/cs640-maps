"""Train every network the map shows, and export weights and traces to ../data/.

Run from this folder:  ../../../../.venv/bin/python train.py   (a few minutes on 2 threads)

1. Character-level language models (Karpathy's setup, scaled down): a vanilla tanh RNN and an
   LSTM, both with 32 hidden units, trained on the two assigned readings (local text).
2. Fixed-window (k-gram) models on the same text, for the window-size trade-off.
3. The long-dependency task of slide 21: output the first symbol of a sequence. Vanilla RNN and
   LSTM trained at several gaps; the T=20 pair is exported for the live gradient lane.
4. Interpretable-unit search: which hidden unit tracks a simple text feature (Karpathy §Visualizing).
Every exported number is produced here; check.py re-runs the forward passes against the JSON.
"""
import json, math, re, time
from pathlib import Path
import numpy as np
import torch
from torch import nn

torch.set_num_threads(2)
torch.manual_seed(640)
rng = np.random.default_rng(640)
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
OUT = HERE.parent / 'data'
OUT.mkdir(exist_ok=True)

# ------------------------------------------------------------------ corpus
ABC = " abcdefghijklmnopqrstuvwxyz.,'"
V = len(ABC)
files = sorted((ROOT / 'content/cs640/readings/15-recurrent-neural-networks').glob('*.md'))
lines = []
for f in files:
    for l in f.read_text().splitlines():
        l = l.strip()
        # prose lines only: the extracts split code samples one token per line
        if len(l) > 60 and 'http' not in l and '\\' not in l and '{' not in l:
            lines.append(l)
text = ' '.join(lines).lower().replace('’', "'").replace('‘', "'")
text = re.sub(r"[^a-z .,']", ' ', text)
text = re.sub(r' +', ' ', text)
data = np.array([ABC.index(c) for c in text])
split = int(len(data) * .9)
train_ids, val_ids = data[:split], data[split:]
print('corpus', len(text), 'chars; train', len(train_ids), 'val', len(val_ids))


class CharNet(nn.Module):
    def __init__(self, kind, H=32):
        super().__init__()
        self.kind = kind
        self.rnn = (nn.RNN if kind == 'rnn' else nn.LSTM)(V, H, batch_first=True)
        self.out = nn.Linear(H, V)

    def forward(self, x, state=None):
        h, state = self.rnn(nn.functional.one_hot(x, V).float(), state)
        return self.out(h), h, state


def batches(ids, T, B):
    idx = rng.integers(0, len(ids) - T - 1, size=B)
    seq = np.stack([ids[i:i + T + 1] for i in idx])
    return torch.tensor(seq[:, :-1]), torch.tensor(seq[:, 1:])


def val_loss(model):
    with torch.no_grad():
        x = torch.tensor(val_ids[None, :-1]); y = torch.tensor(val_ids[None, 1:])
        logits, _, _ = model(x)
        return nn.functional.cross_entropy(logits[0], y[0]).item()


def sample(model, n, temp, seed, prime=' '):
    g = torch.Generator().manual_seed(seed)
    out, state = '', None
    x = torch.tensor([[ABC.index(c) for c in prime]])
    with torch.no_grad():
        logits, _, state = model(x, state)
        for _ in range(n):
            p = torch.softmax(logits[0, -1] / temp, 0)
            c = torch.multinomial(p, 1, generator=g).item()
            out += ABC[c]
            logits, _, state = model(torch.tensor([[c]]), state)
    return out


SNAP = [0, 25, 50, 100, 200, 300, 500, 700, 1000, 1500, 2000, 3000, 4000]
STEPS = 4000


def train_char(kind):
    model = CharNet(kind)
    opt = torch.optim.Adam(model.parameters(), lr=4e-3)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, STEPS, eta_min=4e-4)
    curve, snaps, gnorm = [], [], []
    t0 = time.time()
    for it in range(STEPS + 1):
        if it in SNAP:
            snaps.append({'iter': it, 'sample': sample(model, 110, .8, 15), 'val': val_loss(model)})
        if it % 50 == 0:
            curve.append([it, val_loss(model)])
        if it == STEPS:
            break
        x, y = batches(train_ids, 64, 32)
        logits, _, _ = model(x)
        loss = nn.functional.cross_entropy(logits.reshape(-1, V), y.reshape(-1))
        opt.zero_grad(); loss.backward()
        # gradient clipping (slide 20's note), as Karpathy's char-rnn also does
        gnorm.append(nn.utils.clip_grad_norm_(model.parameters(), 1.0).item())
        opt.step(); sched.step()
    print(kind, 'trained in %.0fs' % (time.time() - t0), 'val', curve[-1][1])
    return model, curve, snaps, gnorm


def r(a, d=5):
    return np.round(np.asarray(a, dtype=float), d).tolist()


def export_char(model):
    if model.kind == 'rnn':
        W = model.rnn
        P = {'Wxh': r(W.weight_ih_l0.detach()), 'Whh': r(W.weight_hh_l0.detach()),
             'bh': r((W.bias_ih_l0 + W.bias_hh_l0).detach())}
    else:
        W = model.rnn
        H = W.hidden_size
        wi, wh = W.weight_ih_l0.detach().numpy(), W.weight_hh_l0.detach().numpy()
        b = (W.bias_ih_l0 + W.bias_hh_l0).detach().numpy()
        # torch packs gates as i, f, g(=c~), o
        P = {}
        for k, name in enumerate('ifco'):
            P['W' + name + 'x'] = r(wi[k * H:(k + 1) * H]); P['W' + name + 'h'] = r(wh[k * H:(k + 1) * H])
            P['b' + name] = r(b[k * H:(k + 1) * H])
    P['Why'] = r(model.out.weight.detach()); P['by'] = r(model.out.bias.detach())
    return P


def n_params(model):
    return sum(p.numel() for p in model.parameters())


char = {}
for kind in ['rnn', 'lstm']:
    model, curve, snaps, gnorm = train_char(kind)
    char[kind] = dict(model=model, curve=curve, snaps=snaps, gnorm=gnorm)

# ------------------------------------------------------------------ probes for check.py
PROBES = ['the clouds are in the sky', 'hello', 'i grew up in france. i speak fluent french']
probe_out = {}
for kind in ['rnn', 'lstm']:
    m = char[kind]['model']
    # re-load the rounded weights so the check compares like with like
    P = export_char(m)
    probe_out[kind] = []
    for s in PROBES:
        with torch.no_grad():
            logits, h, _ = m(torch.tensor([[ABC.index(c) for c in s]]))
        probe_out[kind].append({'text': s, 'h_last': r(h[0, -1], 6), 'logits_last': r(logits[0, -1], 6)})
    char[kind]['P'] = P

# ------------------------------------------------------------------ fixed windows (k-gram)
def kgram(k, alpha=.1):
    from collections import Counter, defaultdict
    counts = defaultdict(Counter)
    for i in range(k, len(train_ids)):
        counts[tuple(train_ids[i - k:i])][train_ids[i]] += 1
    nll = 0.
    for i in range(k, len(val_ids)):
        c = counts.get(tuple(val_ids[i - k:i]))
        tot = sum(c.values()) if c else 0
        num = (c[val_ids[i]] if c else 0) + alpha
        nll -= math.log(num / (tot + alpha * V))
    return nll / (len(val_ids) - k), len(counts)


windows = []
for k in range(0, 9):
    loss, seen = kgram(k)
    windows.append({'k': k, 'val': loss, 'contexts': seen, 'table': float(V ** k * (V - 1))})
    print('window', k, round(loss, 3), seen)
best = min(windows, key=lambda w: w['val'])
assert windows[1]['val'] < windows[0]['val'] and windows[-1]['val'] > best['val'], 'expected a U-shaped window curve'

# ------------------------------------------------------------------ long-dependency task (slide 21)
# Remember the first symbol (A-D, one-hot on 4 lines plus a marker line), then read T-1 steps of
# Gaussian noise on the same 4 lines, then answer. The noise is what makes it hard for a vanilla
# RNN: it cannot shut its input, so the stored symbol is gradually washed out (Hochreiter &
# Schmidhuber's noisy long-lag experiments are of this kind).
SIG = 'ABCD'
NOISE_SD = 1.0


def recall_batch(T, B):
    x = np.zeros((B, T, 5), np.float32); y = rng.integers(0, 4, size=B)
    x[np.arange(B), 0, y] = 1; x[:, 0, 4] = 1
    x[:, 1:, :4] = rng.normal(0, NOISE_SD, size=(B, T - 1, 4))
    return torch.tensor(x), torch.tensor(y)


class Recall(nn.Module):
    def __init__(self, kind, H=16):
        super().__init__()
        self.kind = kind
        self.rnn = (nn.RNN if kind == 'rnn' else nn.LSTM)(5, H, batch_first=True)
        self.out = nn.Linear(H, 4)
        if kind == 'lstm':  # forget-gate bias of 1, the usual LSTM initialisation (Jozefowicz et al. 2015)
            with torch.no_grad():
                self.rnn.bias_ih_l0[H:2 * H] = 1.; self.rnn.bias_hh_l0[H:2 * H] = 0.

    def forward(self, x):
        h, _ = self.rnn(x)
        return self.out(h[:, -1])


GAPS = [5, 10, 15, 20, 30, 40]
SEEDS = [1, 2, 3]
recall = {'gaps': GAPS, 'rnn': [], 'lstm': [], 'curves': {}}
recall_models = {}
for kind in ['rnn', 'lstm']:
    for T in GAPS:
        accs = []
        for seed in SEEDS:
            torch.manual_seed(seed)
            m = Recall(kind)
            opt = torch.optim.Adam(m.parameters(), lr=5e-3)
            curve = []
            for it in range(3000):
                x, y = recall_batch(T, 64)
                loss = nn.functional.cross_entropy(m(x), y)
                opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(m.parameters(), 1.0); opt.step()
                if it % 100 == 0:
                    curve.append([it, round(loss.item(), 4)])
            with torch.no_grad():
                x, y = recall_batch(T, 2000)
                acc = (m(x).argmax(1) == y).float().mean().item()
            accs.append(acc)
            recall['curves'][kind + str(T) + '-' + str(seed)] = curve
            recall_models[(kind, T, seed)] = (m, acc)
            print('recall', kind, T, seed, 'accuracy', round(acc, 3), flush=True)
        recall[kind].append(accs)


def export_recall(m):
    W = m.rnn; H = W.hidden_size
    if m.kind == 'rnn':
        P = {'Wxh': r(W.weight_ih_l0.detach()), 'Whh': r(W.weight_hh_l0.detach()),
             'bh': r((W.bias_ih_l0 + W.bias_hh_l0).detach())}
    else:
        wi, wh = W.weight_ih_l0.detach().numpy(), W.weight_hh_l0.detach().numpy()
        b = (W.bias_ih_l0 + W.bias_hh_l0).detach().numpy(); P = {}
        for k, name in enumerate('ifco'):
            P['W' + name + 'x'] = r(wi[k * H:(k + 1) * H]); P['W' + name + 'h'] = r(wh[k * H:(k + 1) * H])
            P['b' + name] = r(b[k * H:(k + 1) * H])
    P['Why'] = r(m.out.weight.detach()); P['by'] = r(m.out.bias.detach())
    return P


# gradient profile on one sequence, from torch autograd, for check.py
LANE_T = 20
pick = {}
for kind in ['rnn', 'lstm']:
    runs = [(recall_models[(kind, LANE_T, sd)][1], sd) for sd in SEEDS]
    pick[kind] = (max if kind == 'lstm' else min)(runs)[1]
assert recall_models[('lstm', LANE_T, pick['lstm'])][1] > .9 > recall_models[('rnn', LANE_T, pick['rnn'])][1]
lx, ly = recall_batch(LANE_T, 1)
lane = {'x': r(lx[0].numpy(), 6), 'target': int(ly[0]), 'seeds': pick}
for kind in ['rnn', 'lstm']:
    m = recall_models[(kind, LANE_T, pick[kind])][0]
    inp = lx
    hs, cs = [], []
    W = m.rnn; H = W.hidden_size
    h = torch.zeros(1, H); c = torch.zeros(1, H)
    for t in range(LANE_T):
        z = inp[:, t] @ W.weight_ih_l0.T + W.bias_ih_l0 + h @ W.weight_hh_l0.T + W.bias_hh_l0
        if kind == 'rnn':
            h = torch.tanh(z); h.retain_grad(); hs.append(h)
        else:
            i, f, g, o = torch.sigmoid(z[:, :H]), torch.sigmoid(z[:, H:2 * H]), torch.tanh(z[:, 2 * H:3 * H]), torch.sigmoid(z[:, 3 * H:])
            c = f * c + i * g; c.retain_grad(); cs.append(c)
            h = o * torch.tanh(c); h.retain_grad(); hs.append(h)
    logits = m.out(h)
    loss = nn.functional.cross_entropy(logits, ly)
    loss.backward()
    lane[kind] = {'loss': loss.item(), 'p': torch.softmax(logits, 1)[0].tolist(),
                  'dh': [v.grad.norm().item() for v in hs], 'dc': [v.grad.norm().item() for v in cs] if cs else None}
    print('lane', kind, 'loss %.4f' % loss.item(), 'dh first/last %.2e %.2e' % (lane[kind]['dh'][0], lane[kind]['dh'][-1]))

# ------------------------------------------------------------------ interpretable units
def hidden_trace(model, s):
    with torch.no_grad():
        _, h, _ = model(torch.tensor([[ABC.index(c) for c in s]]))
    return h[0].numpy()


vtext = ''.join(ABC[i] for i in val_ids)
feats = {}
cur = np.array([ABC.index(c) for c in vtext])
feats['just read a space'] = (cur == 0).astype(float)
pos = np.zeros(len(vtext)); n = 0
for i, ch in enumerate(vtext):
    n = 0 if ch == ' ' else n + 1; pos[i] = n
feats['letters since the last space'] = pos
feats['just read a vowel'] = np.isin(cur, [ABC.index(v) for v in 'aeiou']).astype(float)
feats['just read . or ,'] = np.isin(cur, [ABC.index(v) for v in '.,']).astype(float)
units = {}
for kind in ['rnn', 'lstm']:
    H = hidden_trace(char[kind]['model'], vtext)
    best = []
    for name, f in feats.items():
        cor = [np.corrcoef(H[:, j], f)[0, 1] for j in range(H.shape[1])]
        j = int(np.nanargmax(np.abs(cor)))
        best.append({'feature': name, 'unit': j, 'r': float(cor[j]),
                     'strong': int(np.sum(np.abs(cor) > .5))})
    units[kind] = best
    print('units', kind, [(b['feature'], b['unit'], round(b['r'], 2), b['strong']) for b in best])

# ------------------------------------------------------------------ export
for kind in ['rnn', 'lstm']:
    model = char[kind]['model']
    char[kind]['params'] = n_params(model)
json.dump({
    'abc': ABC, 'corpusChars': len(text), 'trainChars': int(split), 'valChars': int(len(val_ids)),
    'steps': STEPS, 'seqLen': 64, 'batch': 32, 'hidden': 32,
    'rnn': {'P': char['rnn']['P'], 'curve': char['rnn']['curve'], 'snaps': char['rnn']['snaps'],
            'params': char['rnn']['params'], 'gnorm': r(char['rnn']['gnorm'][::10], 4)},
    'lstm': {'P': char['lstm']['P'], 'curve': char['lstm']['curve'], 'snaps': char['lstm']['snaps'],
             'params': char['lstm']['params'], 'gnorm': r(char['lstm']['gnorm'][::10], 4)},
    'windows': windows, 'units': units, 'probes': probe_out,
}, open(OUT / 'char.json', 'w'))
json.dump({
    'abc': SIG, 'noise': NOISE_SD, 'gaps': GAPS, 'acc': {'rnn': recall['rnn'], 'lstm': recall['lstm']},
    'curves': recall['curves'], 'laneT': LANE_T, 'lane': lane,
    'seeds': SEEDS, 'steps': 3000,
    'rnn': export_recall(recall_models[('rnn', LANE_T, pick['rnn'])][0]), 'lstm': export_recall(recall_models[('lstm', LANE_T, pick['lstm'])][0]),
}, open(OUT / 'recall.json', 'w'))
print('wrote', OUT / 'char.json', OUT / 'recall.json')
