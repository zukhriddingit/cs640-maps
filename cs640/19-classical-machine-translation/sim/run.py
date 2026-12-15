"""Run from the lecture directory with ../../../.venv/bin/python -B sim/run.py."""
from collections import Counter, defaultdict
from itertools import combinations, product
from math import log, exp, prod, isclose
from pathlib import Path
import json
import numpy as np

# Purpose-built bitext. Complete probes are held out. Include lexical examples so
# even maximally ambiguous update zero can still complete a word-only search.
words = """il he
elle she
a has
pris taken
une a
décision decision
voit sees
aime likes
les the
la the
maisons houses
fleurs flowers
maison house
fleur flower
bleue blue
bleues blue
rouge red
rouges red
il it
une one
voit watches
aime loves"""
pairs = [line.split() for line in words.splitlines()]
pairs += [['la maison bleue','the blue house'],['la maison','the house'],['la fleur','the flower'],
          ['les maisons rouges','the red houses'],['a pris','made'],['a pris','took'],
          ['a pris une décision','made a decision'],['il a pris','he took'],['elle a pris','she made'],
          ['une décision','a decision'],['une décision','one decision']]
for f,e in [('maison','house'),('fleur','flower'),('maisons','houses'),('fleurs','flowers')]:
    det,suf=('les ','s') if f.endswith('s') else ('la ','')
    for a,b in [('rouge','red'),('bleue','blue')]:
        pairs.append([det+f+' '+a+suf,'the '+b+' '+e])
    for a,b in [('il voit','he sees'),('elle aime','she likes')]:
        pairs.append([a+' '+det+f,b+' the '+e])
probes=[['il a pris une décision','he made a decision'],['elle a pris une décision','she made a decision'],
        ['il aime les maisons rouges','he likes the red houses'],['elle aime les fleurs bleues','she loves the blue flowers'],
        ['il voit la maison bleue','he sees the blue house'],['elle voit la fleur rouge','she sees the red flower']]
english=['he made a decision','she made a decision','he took one','it has taken a decision',
         'she has taken one decision','he made a decision','it has a flower','the house','the houses',
         'the red houses','the blue flowers','the red flower','the blue house','the blue house']
for a,b in product(['he likes','she likes','he sees','she sees'],['houses','flowers','house','flower']):
    english.append(a+' the '+b)
english+=['he watches the house','she loves the flowers','she loves the house']
assert not set(x[0] for x in pairs)&set(x[0] for x in probes)
def em(reverse):
    corpus=[(x[reverse].split()+['∅'],x[1-reverse].split()) for x in pairs]
    A,B=[list(dict.fromkeys(w for p in corpus for w in p[j])) for j in (0,1)]
    T=np.ones((len(A),len(B)))/len(B)
    hist=[]
    for t in range(17):
        C=np.zeros_like(T)
        L=0
        for a,b in corpus:
            ij=np.ix_([A.index(w) for w in a],[B.index(w) for w in b])
            m=T[ij]
            q=m/m.sum(axis=0)
            if not t and len(a)<=4:
                assert isclose(sum(prod(s) for s in product(*m.T)),prod(m.sum(0)))
            np.testing.assert_allclose(q.sum(0),1)
            np.add.at(C,ij,q)
            L+=np.log(m.mean(0)).sum()
        np.testing.assert_allclose(T.sum(1),1)
        assert not t or L>=hist[-1]['L']-1e-9
        hist.append(dict(T=T.tolist(),L=L))
        T=C/C.sum(1,keepdims=True)
    return dict(A=A,B=B,hist=hist)
models=[em(0),em(1)]
def links(f,e,t):
    def align(a,b,d):
        m=models[d]
        return [int(np.argmax([m['hist'][t]['T'][m['A'].index(u)][m['B'].index(v)] for u in a+['∅']])) for v in b]
    # Source i, target j. Handout D2 37 uses AND in grow, OR in final.
    l={(i,j) for j,i in enumerate(align(f,e,0)) if i<len(f)}
    r={(i,j) for i,j in enumerate(align(e,f,1)) if j<len(e)}
    s=l&r
    def free(i,j):
        return [all(x!=i for x,y in s),all(y!=j for x,y in s)]
    while True:
        old=len(s)
        for i,j in sorted(l|r):
            if all(free(i,j)) and any(max(abs(i-x),abs(j-y))==1 for x,y in s):s.add((i,j))
        if old==len(s):break
    for side in (l,r):
        for i,j in sorted(side):
            if any(free(i,j)):s.add((i,j))
    return s
def spans(ws):
    return combinations(range(len(ws)+1),2)
def extract(f,e,s):
    for i,j in spans(f):
        for a,b in spans(e):
            if any(i<=x<j for x,y in s) and all((i<=x<j)==(a<=y<b) for x,y in s):
                yield i,j,a,b
def table(t):
    counts=defaultdict(Counter)
    for fr,en in pairs:
        f,e=fr.split(),en.split()
        for i,j,a,b in extract(f,e,links(f,e,t)):
            counts[' '.join(f[i:j])][' '.join(e[a:b])]+=1
    return counts
tables=[table(t) for t in range(17)]
def lm():
    counts=defaultdict(Counter)
    for line in english:
        h=['‹','‹']
        for w in line.split()+['›']:
            for i in range(3): counts[tuple(h[i:])][w]+=1
            h=h[1:]+[w]
    def prob(h,w):
        p=[]
        for i in range(3):
            c=counts[tuple(h[2-i:])]
            p.append(c[w]/c.total() if c else p[-1])
        return .05*p[0]+.15*p[1]+.8*p[2]
    for h in list(counts):
        if len(h)==2:assert isclose(sum(prob(h,w) for w in counts[()]),1)
    return prob
prob=lm()
def decode(line,t=12,k=4,length=3,lm_weight=1,jump=.38):
    f=line.split()
    opts=[]
    for a,b in spans(f):
        if b-a>length:continue
        c=tables[t].get(' '.join(f[a:b]),{})
        for out,n in c.items():
            opts.append((a,b,out.split(),log(n/c.total())))
    stacks=[[] for _ in range(len(f)+1)]
    stacks[0].append((0,[],0,0))
    for i,stack in enumerate(stacks):
        stack.sort(key=lambda h:-h[0])
        for score,out,end,mask in stack[:k]:
            for a,b,words,q in opts:
                bits=(1<<b)-(1<<a)
                if bits&mask:continue
                new=mask|bits
                ctx=(['‹','‹']+out)[-2:]
                ll=0
                for w in words+(['›'] if new==31 else []):
                    ll+=log(prob(ctx,w))
                    ctx=ctx[1:]+[w]
                stacks[new.bit_count()].append((score+q+ll*lm_weight-abs(a-end)*jump-.15,out+words,b,new))
    score,out,_,mask=stacks[-1][0]
    assert mask==31
    return dict(score=score,out=' '.join(out),sizes=list(map(len,stacks)))
def overlap(h,r,n):
    def grams(w):return Counter(tuple(w[i:i+n]) for i in range(len(w)-n+1))
    a,b=grams(h),grams(r)
    return [(a&b).total(),a.total(),b.total()]
def chrf(h,r,k=2):
    a,b=h.replace(' ',''),r.replace(' ','')
    p,q=np.mean([[m/x,m/y] for m,x,y in [overlap(a,b,n) for n in range(1,min(len(a),len(b),k)+1)]],axis=0)
    return 5*p*q/(4*p+q) if p*q else 0
def bleu(results):
    h=[s['out'].split() for s in results]
    r=[s.split() for _,s in probes]
    prec=[]
    for n in range(1,5):
        m,x,y=np.sum([overlap(a,b,n) for a,b in zip(h,r)],axis=0)
        prec.append(m/x if x else 0.)
    return exp(min(0,1-sum(map(len,r))/sum(map(len,h))))*prod(prec)**.25
assert [round(chrf(h,'witness for the past,'),2) for h in ['witness of the past,','past witness']]==[.86,.62]
checks=[]
for args in [(12,4,3,1,.38),(0,4,3,1,.38),(1,2,1,0,.38),(16,8,2,.5,0),(12,1,1,1,.38)]:
    rows=[decode(f,*args) for f,e in probes]
    assert 0<=bleu(rows)<=1
    checks.append(dict(args=args,rows=rows,bleu=bleu(rows)))
    print(args,bleu(rows),[r['out'] for r in rows])
for f,e in probes:
    for t in range(17):assert decode(f,t,1,1)
    assert decode(f,k=None)['score']>=decode(f)['score']-1e-8
witch=['Maria no daba una bofetada a la bruja verde','Mary did not slap the green witch']
A=[[0,0],[1,1],[1,2],[2,3],[3,3],[4,3],[5,4],[6,4],[7,6],[8,5]]
rects=list(extract(*[x.split() for x in witch],A))
assert (7,9,5,7) in rects and (1,2,1,2) not in rects
print(len(pairs),len(rects),tables[12]['a pris'])
result=dict(pairs=pairs,probes=probes,english=english,models=models,checks=checks,witch=witch,A=A,rects=rects)
out=Path(__file__).resolve().parents[1]/'data'
(out/'loom.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')))
