"""Independent reference implementation in Python. Reads data/programs.json, computes every
result the map relies on, asserts them against the textbook / slides / midterm, and writes
data/expected.json. sim/check.ts then runs the TypeScript engine on the same programs and
compares. Run from the map folder:  ../../../.venv/bin/python sim/programs.py && ../../../.venv/bin/python sim/run.py"""
import json, re, itertools as it
from pathlib import Path

P = json.loads(Path('data/programs.json').read_text())

# ------------------------------------------------------------ terms: str const, ('V',name) var, (f, args...) compound
def tokenize(s):
    s = re.sub(r'%[^\n]*', '', s)
    return re.findall(r':-|\?-|\\\+|\\=|[A-Za-z_][A-Za-z0-9_]*|\d+|[(),.]', s)

def parse_terms(toks, i):
    t = toks[i]
    if t[0].isupper() or t[0] == '_':
        return ('V', t), i + 1
    if i + 1 < len(toks) and toks[i + 1] == '(':
        args = []; i += 2
        while True:
            a, i = parse_terms(toks, i); args.append(a)
            if toks[i] == ',': i += 1; continue
            assert toks[i] == ')'; i += 1; break
        return (t, *args), i
    return t, i + 1

def parse_lit(toks, i):
    neg = False
    if toks[i] in ('not', '\\+'): neg = True; i += 1
    a, i = parse_terms(toks, i)
    return (neg, a), i

def parse(text):
    toks = tokenize(text); i = 0; clauses = []; assumables = []
    while i < len(toks):
        if toks[i] == 'assumable':
            i += 1
            while True:
                a, i = parse_terms(toks, i); assumables.append(a)
                if toks[i] == ',': i += 1; continue
                assert toks[i] == '.'; i += 1; break
            continue
        h, i = parse_terms(toks, i); body = []
        if toks[i] == ':-':
            i += 1
            while True:
                l, i = parse_lit(toks, i); body.append(l)
                if toks[i] == ',': i += 1; continue
                break
        assert toks[i] == '.', toks[i:i+3]; i += 1
        clauses.append((h, body))
    return clauses, assumables

def query(text):
    toks = tokenize(text + '.'); i = 0; body = []
    while True:
        l, i = parse_lit(toks, i); body.append(l)
        if toks[i] == ',': i += 1; continue
        break
    return body

def isvar(t): return isinstance(t, tuple) and t[0] == 'V'
def show(t):
    if isvar(t): return t[1]
    if isinstance(t, tuple): return t[0] + '(' + ','.join(show(a) for a in t[1:]) + ')'
    return t

def walk(t, s):
    while isvar(t) and t[1] in s: t = s[t[1]]
    return t
def sub(t, s, d=0):
    t = walk(t, s)
    if d > 16: return '…'
    if isinstance(t, tuple) and not isvar(t): return (t[0], *[sub(a, s, d + 1) for a in t[1:]])
    return t
def occurs(v, t, s):
    t = walk(t, s)
    if isvar(t): return t[1] == v
    if isinstance(t, tuple): return any(occurs(v, a, s) for a in t[1:])
    return False
def unify(a, b, s, oc=True):
    s = dict(s); stack = [(a, b)]
    while stack:
        x, y = stack.pop(); x = walk(x, s); y = walk(y, s)
        if isvar(x) and isvar(y) and x[1] == y[1]: continue
        if isvar(x):
            if oc and occurs(x[1], y, s): return None
            s[x[1]] = y; continue
        if isvar(y):
            if oc and occurs(y[1], x, s): return None
            s[y[1]] = x; continue
        if isinstance(x, str) and isinstance(y, str):
            if x != y: return None
            continue
        if isinstance(x, tuple) and isinstance(y, tuple) and x[0] == y[0] and len(x) == len(y):
            stack += list(zip(x[1:], y[1:])); continue
        return None
    return s
def tvars(t, acc=None):
    acc = [] if acc is None else acc
    if isvar(t):
        if t[1] not in acc: acc.append(t[1])
    elif isinstance(t, tuple):
        for a in t[1:]: tvars(a, acc)
    return acc
def rename(t, k):
    if isvar(t): return ('V', t[1] + k)
    if isinstance(t, tuple): return (t[0], *[rename(a, k) for a in t[1:]])
    return t
def pred(t): return (t[0], len(t) - 1) if isinstance(t, tuple) else (t, 0)

# ------------------------------------------------------------ bottom-up: naive fixed point by strata
def fixpoint(clauses, extra=()):
    clauses = list(clauses) + [(a, []) for a in extra]
    level = {}
    for h, b in clauses:
        level.setdefault(pred(h), 0)
        for n, a in b: level.setdefault(pred(a), 0)
    for _ in range(len(level) + 2):
        ch = False
        for h, b in clauses:
            for n, a in b:
                need = level[pred(a)] + (1 if n else 0)
                if need > level[pred(h)]: level[pred(h)] = need; ch = True
        if not ch: break
    else:
        return None
    if ch: return None
    C = set()
    for st in range(max(level.values(), default=0) + 1):
        act = [c for c in clauses if level[pred(c[0])] == st]
        while True:
            new = set()
            for h, b in act:
                b = [l for l in b if not l[0]] + [l for l in b if l[0]]   # safe order: positives bind first
                def go(i, s, b=b):
                    if i == len(b): yield s; return
                    n, a = b[i]
                    if n:
                        if show(sub(a, s)) not in {show(c) for c in C}: yield from go(i + 1, s)
                        return
                    for f in list(C):
                        s2 = unify(a, f, s)
                        if s2 is not None: yield from go(i + 1, s2)
                for s in go(0, {}):
                    hh = sub(h, s)
                    if tvars(hh): return 'unsafe'
                    if hh not in C: new.add(hh)
            if not new: break
            C |= new
    return {show(c) for c in C}

# ------------------------------------------------------------ top-down: Prolog order, depth-first, bounded
def sld(clauses, goals, all_answers=False, budget=140, oc=True, naf=0):
    qv = []
    for n, a in goals: tvars(a, qv)
    state = dict(steps=0, cut=False, answers=[])
    def solve(goals, ans, depth):
        if not goals:
            state['answers'].append([show(a) for a in ans]); return not all_answers
        if state['steps'] >= budget or depth >= 48:
            state['cut'] = True; return True
        idx = next((i for i, (n, a) in enumerate(goals) if not (n and tvars(a))), None)
        if idx is None: return False
        n, g = goals[idx]; rest = goals[:idx] + goals[idx + 1:]
        if n:
            if naf > 6: state['cut'] = True; return True
            sub_state = sld(clauses, [(False, g)], False, max(10, budget - state['steps']), oc, naf + 1)
            state['steps'] += sub_state['steps']
            if sub_state['answers']: return False
            if sub_state['cut']: state['cut'] = True; return True
            state['steps'] += 1
            return solve(rest, ans, depth + 1)
        for h, b in clauses:
            k = str(state['steps'] + 1)
            s = unify(g, rename(h, k), {}, oc)
            if s is None: continue
            state['steps'] += 1
            nb = [(m, sub(rename(a, k), s)) for m, a in b] + [(m, sub(a, s)) for m, a in rest]
            if solve(nb, [sub(a, s) for a in ans], depth + 1): return True
        return False
    solve(goals, [('V', v) for v in qv], 0)
    return dict(answers=state['answers'], cut=state['cut'], steps=state['steps'], vars=qv)

# ------------------------------------------------------------ semantics and assumptions
def atoms_of(clauses, queries):
    A = []
    for h, b in clauses:
        for t in [h] + [a for n, a in b]:
            if isinstance(t, tuple): return None
            if t != 'false' and t not in A: A.append(t)
    for q in queries:
        for n, a in q:
            if isinstance(a, tuple): return None
            if a != 'false' and a not in A: A.append(a)
    return A
def models(clauses, atoms):
    out = []
    for bits in it.product((0, 1), repeat=len(atoms)):
        v = dict(zip(atoms, bits)); v['false'] = 0
        w = sum(b << j for j, b in enumerate(bits))
        if all(v[h] or any((v[a] if n else not v[a]) for n, a in b) for h, b in clauses): out.append(w)
    return sorted(out)
def minimal(sets): return [sorted(a) for a in sets if not any(set(b) < set(a) for b in sets)]
def subsets(xs): return [list(c) for n in range(len(xs) + 1) for c in it.combinations(xs, n)]

def unify_trace_mgu(a, b):
    s = unify(a, b, {})
    if s is None: return None
    return {v: show(sub(('V', v), s)) for v in tvars(a) + [x for x in tvars(b) if x not in tvars(a)]}

E = {}
for key, prog in P.items():
    clauses, assumables = parse(prog['text'])
    qs = [query(q) for q in prog['queries']]
    fp = fixpoint(clauses) if not prog.get('infinite') else 'infinite'
    rec = dict(fixpoint=sorted(fp) if isinstance(fp, set) else fp, queries={})
    for qt, q in zip(prog['queries'], qs):
        first = sld(clauses, q, False); every = sld(clauses, q, True)
        rec['queries'][qt] = dict(first=first['answers'], firstCut=first['cut'], all=sorted(every['answers']), allCut=every['cut'])
    A = atoms_of(clauses, qs)
    if A is not None and len(A) <= 12:
        M = models(clauses, A)
        rec['worlds'] = dict(atoms=A, models=M, entailed=[a for a in A if M and all(w >> A.index(a) & 1 for w in M)])
    if assumables:
        conf = minimal([S for S in subsets(assumables) if 'false' in (fixpoint(clauses, S) or set())])
        diag = minimal([S for S in subsets(assumables) if conf and all(set(S) & set(c) for c in conf)])
        rec['conflicts'] = sorted(conf); rec['diagnoses'] = sorted(diag)
        rec['explanations'] = {}
        for qt in prog['queries']:
            obs = [x.strip() for x in qt.split(',')]
            ok = [S for S in subsets(assumables) if (f := fixpoint(clauses, S)) is not None and 'false' not in f and all(o in f for o in obs)]
            rec['explanations'][qt] = sorted(minimal(ok))
    E[key] = rec

# ------------------------------------------------------------ the textbook and the slides say:
pm = E['pm510']
assert pm['fixpoint'] == sorted('abcde') and pm['queries']['a']['first'] == [[]] and pm['queries']['f']['first'] == []
assert len(pm['worlds']['models']) == 3 and pm['worlds']['entailed'] == sorted(pm['worlds']['entailed'], key='abcdefg'.index)
assert set(pm['worlds']['entailed']) == set('abcde')                     # least model = atoms true in every model
assert E['light']['worlds']['models'] == [7] and E['light']['queries']['light_is_on']['first'] == [[]]
assert E['pm512']['queries']['a, d']['first'] == [[]]
assert E['pm513']['fixpoint'] == ['c', 'g'] and E['pm513']['queries']['g']['firstCut']   # Ex 5.13: DFS does not halt
h = E['house']; assert 'lit_l2' in h['fixpoint'] and 'lit_l1' not in h['fixpoint'] and 'light_l6' not in h['fixpoint']
assert 'live_w2' in h['fixpoint'] and 'live_w1' not in h['fixpoint']
assert 'lit_l1' in E['housebug']['fixpoint']
d = E['diagnosis']
assert d['conflicts'] == [['ok_cb1', 'ok_l1', 'ok_s1', 'ok_s2'], ['ok_cb1', 'ok_l2', 'ok_s3']]
assert len(d['diagnoses']) == 7 and ['ok_cb1'] in d['diagnoses']
assert E['alarm']['explanations'] == {'alarm': [['fire'], ['tampering']], 'alarm, smoke': [['fire']]}
assert E['wheeze']['explanations'] == {'wheezing': [['influenza'], ['smokes']], 'wheezing, fever': [['infection', 'smokes'], ['influenza']], 'wheezing, nonsmoker': [['influenza', 'nonsmoker']]}
assert E['pm529']['fixpoint'] == ['p', 'q', 't'] and E['pm529']['queries']['p']['first'] == [[]]
f = E['family']['queries']
assert f['likes(john,mary)']['first'] == [[]] and f['parent(john,patrick)']['first'] == []
assert f['likes(john,X)']['all'] == [['mary']] and f['parent(X,mary)']['all'] == [['john']]
assert f['gives(john,X,mary), valuable(X)']['all'] == []
a = E['ancestor']
assert 'ancestor(mary,john)' in a['fixpoint'] and sum(x.startswith('ancestor(') for x in a['fixpoint']) == 16   # 4-cycle: every ordered pair
assert a['queries']['ancestor(mary,john)']['firstCut'] and a['queries']['ancestor(mary,john)']['first'] == []  # left recursion: no answer
assert E['ancestor2']['queries']['ancestor(mary,john)']['first'] == [[]]
assert E['ancestor2']['queries']['ancestor(mary,bob)']['firstCut']
assert E['ancestor3']['queries']['ancestor(mary,john)']['first'] == [[]] and E['ancestor3']['queries']['ancestor(mary,bob)']['firstCut']
assert E['shakira']['queries']['born_in(P,colombia)']['first'] == [['shakira']]
g = E['geo']['queries']
assert len(g['language(C,spanish)']['all']) == 4 and g['borders0(paraguay,X)']['all'] == [] and g['borders(paraguay,X)']['all'] == [['argentina'], ['brazil']] and len(g['borders(X,Y)']['all']) == 12
pg = E['penguin']; assert 'can_fly(tweety)' in pg['fixpoint'] and 'can_fly(pingu)' not in pg['fixpoint'] and pg['queries']['can_fly(X)']['all'] == [['tweety']]
assert E['foo']['fixpoint'] is None and E['foo']['queries']['foo(a)']['firstCut']          # not stratified; NAF sub-proof never finishes
assert E['flounder']['queries']['p(X)']['all'] == [['d']]                                 # delaying the negation finds X = d
assert sld(*[parse(P['occurs']['text'])[0], query('lt(Y,Y)')], oc=True)['answers'] == []
assert sld(*[parse(P['occurs']['text'])[0], query('lt(Y,Y)')], oc=False)['answers'] != []  # unsound without the occurs check
assert E['append']['queries']['append(F,c(L,nil),c(l,c(i,c(s,c(t,nil)))))']['first'] == [['c(l,c(i,c(s,nil)))', 't']]
sm = E['smile']; assert 'smiling(p,e)' in sm['fixpoint'] and 'false' in sm['fixpoint']
# the smile argument needs every one of A1..A6: drop any one and the contradiction disappears
sc, _ = parse(P['smile']['text'])
rules = [i for i, (h, b) in enumerate(sc) if b and h != 'false']
assert len(rules) == 6
for i in rules:
    assert 'false' not in fixpoint([c for j, c in enumerate(sc) if j != i])
# unification examples, PM Ex 15.16, 15.18, 15.21
pt = lambda s: parse_terms(tokenize(s), 0)[0]
assert unify_trace_mgu(pt('p(X,Y,Y)'), pt('p(a,Z,b)')) == {'X': 'a', 'Y': 'b', 'Z': 'b'}
assert unify_trace_mgu(pt('p(a,Y,Y)'), pt('p(Z,Z,b)')) is None
assert unify_trace_mgu(pt('borders(peru,X)'), pt('borders(Y,chile)')) == {'X': 'chile', 'Y': 'peru'}
assert unify_trace_mgu(pt('X'), pt('s(X)')) is None

Path('data/expected.json').write_text(json.dumps(E, indent=1, ensure_ascii=False))
print('all textbook checks pass;', len(E), 'programs written to data/expected.json')
for k in ['pm510', 'ancestor', 'diagnosis', 'smile']:
    print(k, E[k].get('fixpoint'))
