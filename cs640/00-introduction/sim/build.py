"""Every computed number in the 00-introduction map.

Run from maps/:  ../.venv/bin/python cs640/00-introduction/sim/build.py
Writes cs640/00-introduction/data/intro.json. No network. Reads /usr/share/dict/words.

1. chess   - a legal move generator counts the game tree from the opening position to four
             plies, per (white first move, black reply). Totals must equal the published perft
             counts 20, 400, 8902, 197281.
2. sockets - the translation-invariance experiment (Brooks): one 3x3 pattern can appear in any
             of 16 x 9 positions. A learner with a separate detector per position must see the
             pattern in every position; a shared (convolutional) detector learns it once.
3. spell   - single-edit candidates for misspellings found in the lecture's own materials,
             checked against the system word list (the slide-14 spell checker).
4. signs   - a toy stop-sign detector, used for the evaluation metrics: logistic regression on
             raw camera colour vs on colour divided by the scene's mean (grey-world colour
             constancy). Scores on held-out signs under wider lighting than training.
5. grades  - the syllabus table: exam average needed for each letter grade with full homework.
"""
import json, itertools, math
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'data'
OUT.mkdir(exist_ok=True)

# ---------------------------------------------------------------- 1. chess perft
FILES = 'abcdefgh'
START = list('RNBQKBNR' + 'P' * 8 + '.' * 32 + 'p' * 8 + 'rnbqkbnr')  # index = rank*8+file, rank 0 = white's back rank
KN = [(1, 2), (2, 1), (-1, 2), (-2, 1), (1, -2), (2, -1), (-1, -2), (-2, -1)]
KG = [(dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]
ROOK = [(1, 0), (-1, 0), (0, 1), (0, -1)]
BISH = [(1, 1), (1, -1), (-1, 1), (-1, -1)]


def white(p):
    return p.isupper()


def attacked(b, sq, by_white):
    x, y = sq % 8, sq // 8
    # pawns
    dy = -1 if by_white else 1  # a white pawn attacks upward, so it sits one rank below
    for dx in (-1, 1):
        a, c = x + dx, y + dy
        if 0 <= a < 8 and 0 <= c < 8 and b[c * 8 + a] == ('P' if by_white else 'p'):
            return True
    for dx, dy2 in KN:
        a, c = x + dx, y + dy2
        if 0 <= a < 8 and 0 <= c < 8 and b[c * 8 + a] == ('N' if by_white else 'n'):
            return True
    for dx, dy2 in KG:
        a, c = x + dx, y + dy2
        if 0 <= a < 8 and 0 <= c < 8 and b[c * 8 + a] == ('K' if by_white else 'k'):
            return True
    for dirs, kinds in ((ROOK, 'RQ'), (BISH, 'BQ')):
        for dx, dy2 in dirs:
            a, c = x + dx, y + dy2
            while 0 <= a < 8 and 0 <= c < 8:
                q = b[c * 8 + a]
                if q != '.':
                    if white(q) == by_white and q.upper() in kinds:
                        return True
                    break
                a += dx; c += dy2
    return False


def pseudo(b, wt):
    for i, q in enumerate(b):
        if q == '.' or white(q) != wt:
            continue
        k, x, y = q.upper(), i % 8, i // 8
        if k == 'P':
            d = 1 if wt else -1
            assert 0 < y + d < 7, 'promotion is unreachable within four plies'
            if b[i + 8 * d] == '.':
                yield i, i + 8 * d
                if y == (1 if wt else 6) and b[i + 16 * d] == '.':
                    yield i, i + 16 * d
            for dx in (-1, 1):
                a = x + dx
                if 0 <= a < 8:
                    j = (y + d) * 8 + a
                    if b[j] != '.' and white(b[j]) != wt:
                        yield i, j
        elif k in 'NK':
            for dx, dy in (KN if k == 'N' else KG):
                a, c = x + dx, y + dy
                if 0 <= a < 8 and 0 <= c < 8:
                    j = c * 8 + a
                    if b[j] == '.' or white(b[j]) != wt:
                        yield i, j
        else:
            dirs = ROOK if k == 'R' else BISH if k == 'B' else ROOK + BISH
            for dx, dy in dirs:
                a, c = x + dx, y + dy
                while 0 <= a < 8 and 0 <= c < 8:
                    j = c * 8 + a
                    if b[j] == '.' or white(b[j]) != wt:
                        yield i, j
                    if b[j] != '.':
                        break
                    a += dx; c += dy


def legal(b, wt):
    out = []
    for i, j in pseudo(b, wt):
        c = b[:]; c[j] = c[i]; c[i] = '.'
        king = c.index('K' if wt else 'k')
        if not attacked(c, king, not wt):
            out.append((i, j, c))
    return out


def en_passant(b, k, l):
    """White en-passant captures after black's double push k->l (first possible at ply five)."""
    if b[l] != 'p' or k // 8 != 6 or l // 8 != 4:
        return 0
    count = 0
    for dx in (-1, 1):
        f = l % 8 + dx
        if 0 <= f < 8 and b[32 + f] == 'P':
            c = b[:]; c[l + 8] = 'P'; c[32 + f] = '.'; c[l] = '.'
            count += not attacked(c, c.index('K'), False)
    return count


def name(b, i, j):
    k = b[i].upper()
    sq = FILES[j % 8] + str(j // 8 + 1)
    return sq if k == 'P' else k + sq


first = legal(START, True)
fan3 = np.zeros((20, 20), int)
leaf4 = np.zeros((20, 20), int)
names1, names2 = [], []
leaf5 = 0
for a, (i, j, b1) in enumerate(first):
    names1.append(name(START, i, j))
    replies = legal(b1, False)
    assert len(replies) == 20
    for c, (k, l, b2) in enumerate(replies):
        if a == 0:
            names2.append(name(b1, k, l))
        else:
            assert names2[c] == name(b1, k, l), 'black has the same twenty replies to every first move'
        third = legal(b2, True)
        fan3[a, c] = len(third)
        leaf4[a, c] = sum(len(legal(b3, False)) for _, _, b3 in third)
        for _, _, b3 in third:
            for k4, l4, b4 in legal(b3, False):
                leaf5 += len(legal(b4, True)) + en_passant(b4, k4, l4)
perft = [20, 400, int(fan3.sum()), int(leaf4.sum()), leaf5]
print('perft', perft)
assert perft == [20, 400, 8902, 197281, 4865609], perft

# ---------------------------------------------------------------- 2. sockets
COLS, ROWS = 16, 9
N = COLS * ROWS
rng = np.random.default_rng(640)
samples = rng.integers(0, N, 4096)
seen = np.zeros(N, bool)
coverage = [0]
for s in samples:
    seen[s] = True
    coverage.append(int(seen.sum()))
complete = coverage.index(N)
harmonic = sum(1 / k for k in range(1, N + 1))
expected = N * harmonic
# Expected time to see all 144 positions (coupon collector) and this run's actual time.
print('sockets complete at sample', complete, 'expected', round(expected, 1))
assert coverage[-1] == N and 400 < complete < 2000
# Recompute independently: first occurrence of every socket.
firsts = {}
for k, s in enumerate(samples, 1):
    firsts.setdefault(int(s), k)
assert max(firsts.values()) == complete

# ---------------------------------------------------------------- 3. spelling
words = set(w.strip().lower() for w in open('/usr/share/dict/words') if w.strip().isalpha())
ALPHA = 'abcdefghijklmnopqrstuvwxyz'
spell = []
for typo, source in [('atificial', 'Slide 14'), ('accurcacy', 'Evaluation handout, title page'),
                     ('inteligence', 'common misspelling'), ('russel', 'Slides 30–34 (Russell)')]:
    n = len(typo)
    ins = [[int(typo[:p] + ch + typo[p:] in words) for p in range(n + 1)] for ch in ALPHA]
    sub = [[int(typo[:p] + ch + typo[p + 1:] in words and ch != typo[p]) for p in range(n)] for ch in ALPHA]
    dele = [int(typo[:p] + typo[p + 1:] in words) for p in range(n)]
    swap = [int(typo[p] != typo[p + 1] and typo[:p] + typo[p + 1] + typo[p] + typo[p + 2:] in words) for p in range(n - 1)]
    found = sorted(set([typo[:p] + ALPHA[r] + typo[p:] for r in range(26) for p in range(n + 1) if ins[r][p]] +
                       [typo[:p] + ALPHA[r] + typo[p + 1:] for r in range(26) for p in range(n) if sub[r][p]] +
                       [typo[:p] + typo[p + 1:] for p in range(n) if dele[p]] +
                       [typo[:p] + typo[p + 1] + typo[p] + typo[p + 2:] for p in range(n - 1) if swap[p]]))
    total = 26 * (n + 1) + 25 * n + n + (n - 1)
    spell.append(dict(typo=typo, source=source, known=typo in words, ins=ins, sub=sub, dele=dele, swap=swap,
                      found=found, candidates=total))
    print('spell', typo, typo in words, total, found)
assert 'artificial' in spell[0]['found'] and 'accuracy' in spell[1]['found'] and 'intelligence' in spell[2]['found']

# ---------------------------------------------------------------- 4. sign detector
srng = np.random.default_rng(2019)
RED = np.array([.62, .07, .06]); WHITE = np.array([.86, .86, .83]); BLACK = np.array([.05, .05, .05])


def signs(n_pos, n_neg, wide):
    """Mean camera colour of a sign and of its surrounding scene."""
    lab = np.r_[np.ones(n_pos), np.zeros(n_neg)]
    m = len(lab)
    tape = srng.uniform(0, .35, m)                      # white tape over part of a stop sign
    refl = np.where(lab[:, None] == 1, (1 - tape)[:, None] * RED + tape[:, None] * WHITE,
                    .85 * WHITE + .15 * BLACK)          # speed-limit sign: white with black digits
    if wide:
        u = srng.uniform(-1, 1, m); k = np.exp(srng.uniform(np.log(.08), np.log(1.3), m))   # dusk to noon
    else:
        u = srng.uniform(-.15, .15, m); k = srng.uniform(.7, 1.1, m)                         # daylight only
    illum = k[:, None] * np.c_[1 + .6 * u, 1 + .05 * u, 1 - .6 * u]    # warm (u>0) to cool (u<0)
    scene = .42 + srng.normal(0, .04, (m, 3))                            # grey-world surround
    cam = np.clip(illum * refl + srng.normal(0, .02, (m, 3)), 0, 1)
    sur = np.clip(illum * scene + srng.normal(0, .01, (m, 3)), 1e-3, 1)
    return lab, cam, sur


def fit(X, y, steps=4000, lr=.5, lam=.01):
    """Logistic regression by gradient descent. A small L2 penalty keeps the training set from being
    separated with infinite confidence, so test scores spread over (0, 1) and a threshold has something to trade."""
    X = np.c_[X, np.ones(len(X))]
    w = np.zeros(X.shape[1])
    for _ in range(steps):
        p = 1 / (1 + np.exp(-X @ w))
        w -= lr * (X.T @ (p - y) / len(y) + lam * np.r_[w[:-1], 0])
    return w


def score(w, X):
    return 1 / (1 + np.exp(-np.c_[X, np.ones(len(X))] @ w))


def auc(s, y):
    pos, neg = s[y == 1], s[y == 0]
    return float(((pos[:, None] > neg[None]).sum() + .5 * (pos[:, None] == neg[None]).sum()) / (len(pos) * len(neg)))


ytr, ctr, str_ = signs(200, 200, wide=False)
feats = {'raw': lambda c, s: c, 'constancy': lambda c, s: c / s}
weights = {k: fit(f(ctr, str_), ytr) for k, f in feats.items()}
sets = {}
for key, (npos, nneg) in {'rare': (10, 990), 'even': (500, 500)}.items():
    y, c, s = signs(npos, nneg, wide=True)
    sets[key] = dict(label=y.astype(int).tolist(), **{k: np.round(score(weights[k], f(c, s)), 5).tolist() for k, f in feats.items()})
    for k in feats:
        print('signs', key, k, 'AUC', round(auc(np.array(sets[key][k]), y), 3))
even = sets['even']
a_raw, a_con = auc(np.array(even['raw']), np.array(even['label'])), auc(np.array(even['constancy']), np.array(even['label']))
assert a_con > a_raw + .1 and a_con > .95, (a_raw, a_con)
sets['auc'] = {k: round(auc(np.array(sets['even'][k]), np.array(sets['even']['label'])), 4) for k in feats}
sets['aucRare'] = {k: round(auc(np.array(sets['rare'][k]), np.array(sets['rare']['label'])), 4) for k in feats}

# ---------------------------------------------------------------- handout confusion matrix
tp, fn, fp, tn = 9, 1, 91, 899
hand = dict(tp=tp, fn=fn, fp=fp, tn=tn, accuracy=(tp + tn) / 1000, recall=tp / (tp + fn), precision=tp / (tp + fp),
            specificity=tn / (tn + fp), allNegative=990 / 1000)
hand['f1'] = 2 * hand['precision'] * hand['recall'] / (hand['precision'] + hand['recall'])
assert abs(hand['accuracy'] - .908) < 1e-9 and abs(hand['allNegative'] - .99) < 1e-9 and round(hand['f1'], 3) == .164

# ---------------------------------------------------------------- 5. grades
thresholds = [90, 85, 80, 75, 70, 67, 63, 60, 50]
letters = ['A', 'A−', 'B+', 'B', 'B−', 'C+', 'C', 'C−', 'D']
need = [(t - 20) / .8 for t in thresholds]
assert need == [87.5, 81.25, 75, 68.75, 62.5, 58.75, 53.75, 50, 37.5]

# ---------------------------------------------------------------- 6. Go: legal move sequences from the empty board
def go_count(n, plies):
    """Brute-force count of legal move sequences on an n x n board (captures and suicide checked)."""
    N = n * n
    nbr = [[(r + dr) * n + c + dc for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= r + dr < n and 0 <= c + dc < n]
           for r in range(n) for c in range(n)]
    def group(b, p):
        col, seen, st, libs = b[p], {p}, [p], False
        while st:
            q = st.pop()
            for m in nbr[q]:
                if b[m] == 0: libs = True
                elif b[m] == col and m not in seen: seen.add(m); st.append(m)
        return seen, libs
    def play(b, p, col):
        b = list(b); b[p] = col
        for m in nbr[p]:
            if b[m] == -col:
                g, libs = group(b, m)
                if not libs:
                    for q in g: b[q] = 0
        g, libs = group(b, p)
        return b if libs else None
    counts = [0] * plies
    def rec(b, col, d):
        for p in range(N):
            if b[p] == 0:
                nb = play(b, p, col)
                if nb is not None:
                    counts[d] += 1
                    if d + 1 < plies: rec(nb, -col, d + 1)
    rec([0] * N, 1, 0)
    return counts
def go_formula(N):
    # Up to ply 3 every empty point is legal. At ply 4 white may not fill a corner whose two neighbours are
    # both black: 4 corners x 2 orders of the black stones x (N - 3) white first moves elsewhere.
    return [N, N * (N - 1), N * (N - 1) * (N - 2), N * (N - 1) * (N - 2) * (N - 3) - 8 * (N - 3)]
assert go_count(5, 4) == go_formula(25), (go_count(5, 4), go_formula(25))
go = go_formula(361)
print('go', go)

# ---------------------------------------------------------------- 7. a hidden Markov model, on letters
# Sutton's speech case is about HMMs. Here the hidden states are intended letters, the observations are
# typed letters (a slip hits a neighbouring key), and transitions are letter-pair frequencies counted in
# McCarthy's essay. Viterbi finds the most likely intended string.
import re
essay = (Path(__file__).resolve().parents[4] / 'content/cs640/readings/00-introduction/01-what-is-artificial-intelligence-mccarthy.md').read_text().lower()
essay = re.sub(r'[^a-z]+', ' ', essay)
ABC = ' abcdefghijklmnopqrstuvwxyz'; at = {c: i for i, c in enumerate(ABC)}
pair = np.ones((27, 27))
for a, b in zip(essay, essay[1:]): pair[at[a], at[b]] += 1
trans = pair / pair.sum(1, keepdims=True)
keys = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']
kpos = {c: (r, i + .5 * r) for r, row in enumerate(keys) for i, c in enumerate(row)}
near = lambda a, b: a != b and abs(kpos[a][0] - kpos[b][0]) <= 1 and abs(kpos[a][1] - kpos[b][1]) <= 1.01
emit = np.full((27, 27), 1e-4)
for c in ABC[1:]:
    nb = [o for o in ABC[1:] if near(c, o)]
    emit[at[c], at[c]] = .8
    for o in nb: emit[at[c], at[o]] = .2 / len(nb)
emit[0, 0] = .98
emit /= emit.sum(1, keepdims=True)
typed = 'stztistics'
o = [at[c] for c in typed]
d = np.log(trans[0]) + np.log(emit[:, o[0]]); deltas = [d]; backs = []
for t in range(1, len(o)):
    m = d[:, None] + np.log(trans); b = m.argmax(0); d = m.max(0) + np.log(emit[:, o[t]]); backs.append(b); deltas.append(d)
best = [int(d.argmax())]
for b in reversed(backs): best.append(int(b[best[-1]]))
best = best[::-1]
decoded = ''.join(ABC[i] for i in best)
assert decoded == 'statistics', decoded
D = np.array(deltas)                                   # T x 27 log scores
rel = np.exp(np.clip(D - D.max(1, keepdims=True), -12, 0))   # 1 for the best state in each column
hmm = dict(typed=typed, decoded=decoded, letters=ABC, path=best, score=np.round(rel.T, 4).tolist(),
           chars=len(essay), pairs=int(pair.sum() - 27 * 27))
print('hmm', typed, '->', decoded, 'from', hmm['pairs'], 'letter pairs')

data = dict(
    chess=dict(perft=perft, fan3=fan3.tolist(), leaf4=leaf4.tolist(), first=names1, reply=names2),
    sockets=dict(cols=COLS, rows=ROWS, samples=samples.tolist(), complete=complete, expected=round(expected, 1)),
    spell=spell, signs=sets, handout=hand,
    grades=dict(letters=letters, thresholds=thresholds, need=need),
    go=go, hmm=hmm,
)
(OUT / 'intro.json').write_text(json.dumps(data, separators=(',', ':')))
print('wrote', OUT / 'intro.json', (OUT / 'intro.json').stat().st_size, 'bytes')
