import numpy as np,itertools as it,json,math,re
from collections import defaultdict
from functools import cache
from pathlib import Path
D={}
# Matrices in 18.12 and 18.13 are submatrices. Preserve the omitted mass.
tags='NNP MD VB JJ NN RB DT'.split()
A=np.array([[.2767,.0006,.0031,.0453,.0449,.051,.2026],[.3777,.011,.0009,.0084,.0584,.009,.0025],[.0008,.0002,.7968,.0005,.0008,.1698,.0041],[.0322,.0005,.005,.0837,.0615,.0514,.2231],[.0366,.0004,.0001,.0733,.4509,.0036,.0036],[.0096,.0176,.0014,.0086,.1216,.0177,.0068],[.0068,.0102,.1011,.1012,.012,.0728,.0479],[.1147,.0021,.0002,.2157,.4744,.0102,.0017]])
B=np.array([[32,0,0,48,0],[0,308431,0,0,0],[0,28,672,0,28],[0,0,340,0,0],[0,200,223,0,2337],[0,0,10446,0,0],[0,0,0,506099,0]])/1e6
v=[A[0]*B[:,0]];bp=[[-1]*7]
for col in B.T[1:]:
 m=v[-1][:,None]*A[1:]*col
 v.append(m.max(0));bp.append(m.argmax(0).tolist())
p=[int(v[-1].argmax())]
for ptr in bp[:0:-1]:p.insert(0,ptr[p[0]])
def joint(q):return math.prod(A[i+1,j]*B[j,t] for t,(i,j) in enumerate(zip((-1,)+q,q)))
brute=max((joint(q),q) for q in it.product(range(7),repeat=5))
assert tuple(p)==brute[1]==(0,1,2,6,4) and abs(brute[0]/max(v[-1])-1)<1e-12
D['hmm']=dict(tags=tags,v=np.array(v).tolist(),bp=bp,path=p,A=A.tolist(),B=B.tolist(),counts=[10471,4046,13124],mle=[10471/13124,4046/13124],wsj=[7025/51457,711780/1289201])
print('best path',p,brute,'prefix maxima',np.argmax(v,1),np.array(v))
def grade(a,b):
 n=len(set(a)&set(b));return [n,len(a),len(b),2*n/(len(a)+len(b))]
def entities(s): 
 out=[];i=0
 while i<len(s):
  if s[i][0]!='B':i+=1;continue
  j=i+1
  while j<len(s) and s[j]=='I'+s[i][1:]:j+=1
  out.append((i,j,s[i][2:]));i=j
 return out
bio='B-PER I-PER O B-ORG I-ORG I-ORG'.split()
D['ner']=dict(tags=bio,score=grade(entities([bio[0],'O']+bio[2:]),entities(bio)))
def arc(head,eager=False):
 st=[0];q=list(range(1,len(head)));ar=[];tr=[]
 def complete(i):return all((i,k) in ar for k,j in enumerate(head) if j==i)
 while q or len(st)>1:
  a=st[-1];b=st[-2] if len(st)>1 else -1
  src=(st.copy(),q.copy(),ar.copy())
  if eager:
   if q and head[a]==q[0]:ar.append((q[0],st.pop()));op='LEFTARC'
   elif q and head[q[0]]==a:ar.append((a,q[0]));st.append(q.pop(0));op='RIGHTARC'
   elif a and complete(a) and (head[a],a) in ar:op='REDUCE';st.pop()
   else:op='SHIFT';st.append(q.pop(0))
  elif b>0 and head[b]==a:op='LEFTARC';ar.append((a,st.pop(-2)))
  elif b>=0 and head[a]==b and complete(a):op='RIGHTARC';ar.append((b,st.pop()))
  else:op='SHIFT';st.append(q.pop(0))
  tr.append((*src,op))
 tr.append((st,q,ar,'DONE'))
 assert sorted(ar)==sorted((x,i) for i,x in enumerate(head) if i) and len(tr)==2*len(head)-1
 return tr
for key,h in [('me',[-1,0,1,5,5,1]),('hou',[-1,0,3,1,5,3]),('eager',[-1,0,3,1,5,3]),('dog',[-1,3,3,5,5,0,7,5])]:
 D[key]=arc(h,key=='eager');print(key,[x[-1] for x in D[key]])
def crosses(h):
 E=[sorted([i,x]) for i,x in enumerate(h) if i]
 return [(a,b,c,d) for a,b in E for c,d in E if a<c<b<d]
D['jet']=[-1,2,0,4,2,6,2,10,10,10,4]
assert crosses(D['jet'])==[(2,6,4,10)] and not crosses([-1,3,3,5,5,0,7,5])
# Fig 20.15. Use illustrative wrong head for me, preserve stated totals.
ref=[(0,'root'),(1,'iobj'),(4,'det'),(1,'obj'),(4,'nmod'),(6,'case')]
test=[ref[0],(4,'nsubj'),ref[2],(1,'xcomp'),*ref[4:]]
D['eval']=[sum(x[0]==y[0] for x,y in zip(test,ref)),sum(x==y for x,y in zip(test,ref)),len(test)]
# Fig 20.13 reconstitution consistent with normalized costs and cycle
edges=[(0,1,12),(0,2,4),(0,3,4),(1,2,5),(1,3,7),(2,1,6),(2,3,8),(3,1,5),(3,2,7)]
def cle(vertices,E):
 inc={j:max((e for e in E if e[1]==j),key=lambda x:x[2]) for j in vertices-{0}}
 for vtx in inc:
  chain=[]
  while vtx and vtx not in chain:chain.append(vtx);vtx=inc[vtx][0]
  if vtx:break
 else:return list(inc.values())
 cycle=set(chain[chain.index(vtx):]);u=max(vertices)+1
 conv=lambda x:u if x in cycle else x
 red=[(conv(i),conv(j),w-inc[j][2],k) for k,(i,j,w,*_) in enumerate(E) if not(i in cycle and j in cycle)]
 tree=cle(vertices-cycle|{u},red)
 orig=[E[e[3]] for e in tree];drop=next(j for i,j,*_ in orig if j in cycle)
 D['mst']=dict(edges=E,chosen=list(inc.values()),scaled=[w-inc[j][2] for i,j,w in E],cycle=sorted(cycle),red=red,drop=drop)
 return orig+[inc[j] for j in cycle-{drop}]
tree=cle(set(range(4)),edges)
def connected(T):
 s={0}
 for k in T:s.update([j for i,j,w in T if i in s])
 return len(s)==4
def score(T):return sum(x[2] for x in T)
assert score(tree)==max(score(T) for T in it.product(*[[e for e in edges if e[1]==j] for j in range(1,4)]) if connected(T))
D['mst'].update(tree=tree,total=score(tree));print(D['mst'])
G={'S':['NP VP'],'NP':['Det N'],'VP':['V','V NP'],'Det':['the'],'N':['robot','box'],'V':['sees','moves']}
def gen(w):
 if w not in G:return [w]
 return [' '.join(z) for r in G[w] for z in it.product(*(gen(x) for x in r.split()))]
D['language']=gen('S');assert len(set(D['language']))==12
D['derive']=['S','NP VP','Det N VP','A N VP','A robot VP','A robot V','A robot moves']
D['reduce']=['A robot moves','Det robot moves','Det N moves','Det N V','NP V','NP VP','S']

# Independent, normalized teaching grammars. Alternatives in a group share its mass.
def grammar(travel=False):
 rules=[]
 def add(lhs,alts,share=1):
  alts=alts.split('|')
  for alt in alts: rules.append(dict(lhs=lhs,rhs=alt.split(),p=share/len(alts)))
 def lex(lhs,words,share=1):add(lhs,'|'.join(words.split()),share)
 if travel:
  # Fig 19.10. Already in CNF. Include the original lexical entries.
  for lhs,s in dict(N='book flight meal money',V='book include prefer',Pro='i she me',Name='houston united',Aux='does',Det='that this the a',P='from to on near through').items():lex(lhs,s)
  for lhs in ['S','VP']:
   add(lhs,('NP VP|X1 VP|' if lhs=='S' else '')+'book|include|prefer|V NP|X2 PP|V PP|VP PP')
  add('X1','Aux NP');add('X2','V NP')
  add('NP','i|she|me|houston|united|Det Nom')
  add('Nom','book|flight|meal|money|Nom N|Nom PP')
 else:
  add('S','NP VP')
  add('VP','VP PP',.7);add('VP','V NP|moves|slept|Aux V|V Small',.3)
  add('NP','NP PP',.3);add('NP','Det N|Det Desc|i|she|they|it|her|fish|mushrooms',.7)
  add('Desc','Adj N');add('Small','Pro V');add('Pro','her')
  lex('N','professor student telescope pizza man dog park star astronomer fork cat mat robot box ball book duck')
  lex('Adj','small red old curious');lex('Det','a the her')
  lex('V','saw ate sees moves opened chased can fish duck');lex('Aux','can');lex('P','with near on')
 add('PP','P NP')
 return rules
D['grammars']=[grammar(),grammar(True)]
D['samples']=['The student saw the professor with the telescope','I saw the student with the telescope','The astronomer saw the star with the telescope','She ate the pizza with mushrooms','She ate the pizza with a fork','Book the flight through Houston','They can fish','I saw her duck','The small dog chased the red ball','It chased it','A robot moves','The curious student opened the old book','The student saw the professor']+[' '.join('I saw the man with the dog near the park with a telescope'.split()[:4+3*k]) for k in range(4)]
def parse(s,prob):
 w=s.lower().split();n=len(w)
 rules=grammar(s.startswith('Book'))
 if not s.startswith('Book'):
  for r in rules:
   if r['lhs']=='VP': r['p']=prob if r['rhs']==['VP','PP'] else (1-prob)/5
 for a in set(r['lhs'] for r in rules):assert np.isclose(sum(r['p'] for r in rules if r['lhs']==a),1)
 # Span and label indexed chart. Store max product and count, independent of exhaustive check.
 chart={}
 for d in range(1,n+1):
  for i in range(n-d+1):
   j=i+d
   for r in rules:
    a,b,p=r.values()
    def hit(val,count):
     old,num=chart.get((a,i,j),(0,0))
     chart[a,i,j]=max(old,val),num+count
    if b==w[i:j] and d==1: hit(p,1)
    if len(b)==2:
     for k in range(i+1,j):
      if (b[0],i,k) in chart and (b[1],k,j) in chart:
       l,m=chart[b[0],i,k];z,q=chart[b[1],k,j];hit(l*z*p,m*q)
 @cache
 def all_trees(a,i,j):
  out=[]
  for r in rules:
   if a!=r['lhs']:continue
   b=r['rhs']
   if j==i+1 and b==[w[i]]:out.append((r['p'],[(a,i,j)]))
   elif len(b)==2:
    for k in range(i+1,j):
     for l,left in all_trees(b[0],i,k):
      for z,right in all_trees(b[1],k,j):
       out.append((r['p']*l*z,[(a,i,j)]+left+right))
  return out
 trees=all_trees('S',0,n)
 top,num=chart['S',0,n]
 assert num==len(trees) and math.isclose(top,max(t[0] for t in trees))
 return dict(best=top,count=num,mass=sum(t[0] for t in trees),labels=[' '.join(map(str,k)) for k in chart],trees=trees)
D['cases']=[parse(s,.7) for s in D['samples']]
for s in D['samples']:
 for val in [.05,.3,.95]:parse(s,val)
assert [t['count'] for t in D['cases']]==[2,2,2,2,2,3,2,2,1,1,1,1,1,1,2,5,14]
D['growth']=[]
for k in range(11):
 c=[1]
 for i in range(k+1):c.append(sum(a*b for a,b in zip(c,c[::-1])))
 n=4+3*k
 D['growth'].append([k,c[-1],n*(n+1)//2,math.comb(n+1,3)])
 assert c[-1]==math.comb(2*k+2,k+1)//(k+2)
D['jetwords']='ROOT JetBlue canceled our flight this morning which was already late'.split()
D['deps']=[]
for key,words,head,rel in [
 ('hou','Book the flight through Houston',[-1,0,3,1,5,3],'root det obj case nmod'),
 ('me','Book me the morning flight',[-1,0,1,5,5,1],'root iobj det compound obj'),
 ('dog','The small dog quickly chased the ball',[-1,3,3,5,5,0,7,5],'det amod nsubj advmod root det obj'),
 ('den','I prefer the morning flight through Denver',[-1,2,0,5,5,2,7,5],'nsubj root det compound obj case nmod'),
 ('uni','United canceled the morning flights to Houston',[-1,2,0,5,5,2,7,5],'nsubj root det compound obj case nmod')]:
 D['deps'].append(dict(words=['ROOT']+words.split(),head=head,rel=['']+rel.split(),standard=arc(head),eager=arc(head,True)))
D['entities']=dict(words='Jane Villanueva of United Airlines Holding discussed the Chicago route .'.split(),gold=[[0,2,'PER'],[3,6,'ORG'],[8,9,'LOC']],places=[1,8])
D['stats']=[[44432,7025],[577421,711780],[45799,8050],[384349,786646]]
D['attach']=[ref,test]
D['hmm']['words']='Janet will back the bill'.split()
D['cat']=[[s,bool(re.fullmatch('the (cat|mat) sat on the (cat|mat)',s.lower()))] for s in ['The cat sat on the mat','The mat was sat on by the cat','the cat sorta sat on mat lol']]
D['slots']=[['the'],['cat','mat'],['sat'],['on'],['the'],['cat','mat']]
def match_slots(sentence):
 words=sentence.lower().split()
 flags=[i<len(D['slots']) and w in D['slots'][i] for i,w in enumerate(words)]
 return list(map(int, it.accumulate(flags,lambda a,b:a and b)))
D['prefixes']=[match_slots(s) for s,_ in D['cat']]
assert all((len(t)==6 and bool(t[-1]))==ok for t,(_,ok) in zip(D['prefixes'],D['cat']))
assert (A.sum(axis=1)<=1).all() and (B.sum(axis=1)<=1).all()
assert D['eval']==[5,4,6] and D['mst']['total']==26
# A tiny real span classifier trained on the telescope/fork VP and mushroom NP interpretations.
# No pretrained encoder: prefix/suffix word counts plus boundary words, directional differences.
samples=D['samples'][:5]
vocab=sorted(set(' '.join(samples).lower().split()))
labels=['Ø','S','NP','VP','PP','Det','N','P','V']
features=[];target=[];limits=[]
for m,s in enumerate(samples):
 words=s.lower().split();n=len(words)
 z=np.eye(len(vocab))[list(map(vocab.index,words))];pad=np.zeros_like(z[:1])
 f=np.c_[np.vstack([pad,z]).cumsum(0),np.vstack([pad,z])]
 g=np.c_[np.vstack([z,pad])[::-1].cumsum(0)[::-1],np.vstack([z,pad]),np.vstack([z[1:],pad,pad])]
 trees=D['cases'][m]['trees']
 gold=next(t[1] for t in trees if any(a==('NP' if m==3 else 'VP') and j==n and i==(2 if m==3 else words.index('saw') if 'saw' in words else 1) and (m!=3 or j-i>2) for a,i,j in t[1]) and (m==3 or sum(a=='VP' for a,i,j in t[1])==2))
 for d in range(1,n+1):
  for i in range(n-d+1):
   j=i+d
   features.append(np.r_[f[j]-f[i],g[j]-g[i]])
   target.append(next((labels.index(a) for a,b,c in gold if (b,c)==(i,j)),0))
 limits.append(len(features))
X=np.array(features);Y=np.eye(len(labels))[target]
rng=np.random.default_rng(18)
W=rng.normal(size=(X.shape[1],64))*.1;U=rng.normal(size=(64,len(labels)))*.1
for _ in range(800):
 h=X@W;h-=h.mean(1,keepdims=True);std=np.sqrt((h*h).mean(1,keepdims=True)+1e-5);h/=std
 a=np.maximum(h,0);score=a@U;pr=np.exp(score);pr/=pr.sum(1,keepdims=True)
 delta=(pr-Y)/len(Y)
 dh=(delta@U.T)*(h>0)
 W-=.22*X.T@((dh-dh.mean(1,keepdims=True)-h*(dh*h).mean(1,keepdims=True))/std)
 U-=.22*a.T@delta
assert (pr.argmax(1)==target).all()
D['span']=dict(labels=labels,scores=[])
for z,s in enumerate(samples):
 n=len(s.split());best={};rows=[]
 for row,(d,i) in zip(score[limits[z-1] if z else 0:limits[z]],((d,i) for d in range(1,n+1) for i in range(n-d+1))):
  j=i+d;v=max(row[1:])-row[0]
  best[i,j]=v+max((best[i,k]+best[k,j] for k in range(i+1,j)),default=0)
  rows.append(row.tolist())
 @cache
 def enum(i,j):
  p=sum(n-a+1 for a in range(1,j-i))+i
  v=max(rows[p][1:])-rows[p][0]
  return [v] if j==i+1 else [v+l+r for k in range(i+1,j) for l in enum(i,k) for r in enum(k,j)]
 assert math.isclose(best[0,n],max(enum(0,n)))
 D['span']['scores'].append(rows)
D['span']['train']=len(X)
print('Span training examples',len(X),'correct',sum(pr.argmax(1)==target))
Path(__file__).resolve().parents[1].joinpath('data/results.json').write_text(json.dumps(D,separators=(',',':')))
