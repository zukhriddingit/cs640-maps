"""Run with .venv/bin/python -B. Puzzle, Othello and UCT kernels adapted from the lecture film."""
import numpy as np, itertools as it, json, math
from collections import deque
from pathlib import Path
rng=np.random.default_rng(64023)
d={}
def solve(n,i=0,j=2):
 if n>1:yield from solve(n-1,i,3-i-j)
 yield n,i,j
 if n>1:yield from solve(n-1,3-i-j,j)
def check(pegs,m):
 disk,i,j=m
 if i==j or not 0<=i<=2 or not 0<=j<=2 or not pegs[i] or pegs[i][-1]!=disk or (pegs[j] and pegs[j][-1]<disk):return False
 pegs[j].append(pegs[i].pop());return True
for n in range(1,7):
 p=[list(range(n,0,-1)),[],[]]; a=np.zeros((2**n,n),int); moves=list(solve(n))
 for k,m in enumerate(moves,1):
  assert check(p,m)
  a[k]=a[k-1];a[k,m[0]-1]=m[2]
  assert all(a[k,v-1]==j for j,g in enumerate(p) for v in g)
 assert np.all(a[-1]==2) and len(moves)==2**n-1
 d[str(n)]=[moves,a.tolist()]
assert [''.join(map(str,m)) for m in d['3'][0]]=='102 201 121 302 110 212 102'.split()
test=[[3,2,1],[],[]];assert check(test,(1,0,2)) and not check(test,(2,0,2))
print('Hanoi',sum(len(d[str(i)][0]) for i in range(1,7)))
def bfs(s,g,f):
 q=deque([[s]]); seen={s}
 while q:
  p=q.popleft()
  if p[-1]==g:return p
  for v in f(p[-1]):
   if v not in seen:seen.add(v);q.append(p+[v])
def safe(gr):
 return not any(i>=3 for i in gr) or all(i+3 in gr for i in gr if i<3)
def boat(st):
 for l in (1,2):
  for a in it.combinations([i for i,s in enumerate(st[:6]) if s==st[-1]],l):
   nxt=tuple(s^int(i in a or i==6) for i,s in enumerate(st))
   if safe(a) and all(safe([i for i in range(6) if nxt[i]==j]) for j in (0,1)):yield nxt
def blocks(s):
 for i,j in it.permutations(range(3),2):
  if s[i]:
   a=list(s);a[j]+=a[i][-1];a[i]=a[i][:-1];yield tuple(a)
def jump(s):
 j=s.index('_')
 for i,v in enumerate(s):
  if v=='_':continue
  if (j-i)*(1 if v=='R' else -1) in (1,2) and (abs(i-j)==1 or s[(i+j)//2]!=v):
   a=list(s);a[i],a[j]=a[j],a[i];yield ''.join(a)
for f,s,g in [(boat,(0,)*7,(1,)*7),(blocks,('AB','CD',''),('DBCA','','')),(jump,'RR_BB','BB_RR')]:
 seq=d[f.__name__]=bfs(s,g,f)
 print(f.__name__,len(seq)-1,seq)
 assert all(y in f(x) for x,y in zip(seq,seq[1:]))
assert len(d['boat'])==12 and len(d['jump'])==9
b=np.zeros((8,8),int);b[3:5,3:5]=[[1,-1],[-1,1]]
def legal(b,k):
 moves={}
 for r,c in zip(*np.where(b==0)):
  flips=[]
  for i,j in it.product(range(-1,2),repeat=2):
   a=[];x=r+i;y=c+j
   while 0<=x<8 and 0<=y<8 and b[x,y]==-k:
    a.append((int(x),int(y)));x+=i;y+=j
   if 0<=x<8 and 0<=y<8 and b[x,y]==k: flips+=a
  if flips:moves[int(r),int(c)]=flips
 return moves
d['game']=[];k=1
for t in range(61):
 m=legal(b,k)
 if not m:k=-k;m=legal(b,k)
 p=[(4,2),(3,2)][t] if t<2 else list(m)[rng.integers(len(m))] if m else None
 d['game'].append([b.tolist(),k,list(m),p,m.get(p)])
 if not p:break
 for a in [p]+m[p]:b[a]=k
 assert np.count_nonzero(b)==5+t
 k=-k
assert np.array_equal(np.array(d['game'][2][0])[3:5,2:5],[[-1]*3,[1]*3])
print('Othello',len(d['game'])-1)
def grade(scores,votes,k):
 ok=[s<1 and sum(v)>len(v)/2 for s,v in zip(scores,votes)]
 count=sum(b and s==min(scores) for s,b in zip(scores,ok))
 return [ok,count,min(scores) if count>=k else 'review' if any(ok) else 1]
scores=[0,0,.5,1]
d['panels']=[]
for v in [[3,5,6],[3,1,6],[1,1,4]]:
 votes=[[(j>>i)&1 for i in range(3)] for j in v]+[[]]
 d['panels'].append([scores,votes,*grade(scores,votes,2)])
assert [p[-1] for p in d['panels']]==[0,'review',1] and grade([0],[[1,0]],1)[-1]==1
d['votes']=[grade(scores,v,2)[-1] for v in it.product(list(it.product(range(2),repeat=3)),repeat=3)]
d['scores']=[[s,p,f,m,1-abs(p-s),f*m*(1-abs(p-s)),f*(.76*s+.24*m*(1-abs(p-s)))] for s,p,f,m in it.product([0,.5,1],[0,.5,1],[0,1],[0,.5,1])]
print('panels',d['panels'])
# UCT over finite alternating tree. Root payoffs, uniform rollout at unexplored nodes.
leaves=np.array([0,0,1,1,1,1,1,1,1,0,1,1]).reshape(3,2,2)
d['tree']=[];n={};r={}
for t in range(2048):
 p=();new=False
 for h,l in enumerate(leaves.shape):
  children=[p+(i,) for i in range(l)]
  if new:q=children[rng.integers(l)]
  else:
   def val(j):
    if not n.get(j):return float('inf')
    return (-1 if h==1 else 1)*r[j]/n[j]+math.sqrt(2*math.log(n[p])/n[j])
   q=max(children,key=val)
   new=q not in n
  p=q
 z=int(leaves[p])
 for j in range(4):
  u=p[:j];n[u]=n.get(u,0)+1;r[u]=r.get(u,0)+z
 d['tree'].append([p,z,[n.get((i,),0) for i in range(3)],[r.get((i,),0) for i in range(3)]])
assert sum(d['tree'][-1][2])==2048
print('tree',d['tree'][-1])
rights=rng.random((5,9))<.37;rights[:,0]=True
app=np.broadcast_to(rights.any(0),rights.shape)
d['auth']=[app.astype(int).tolist(),rights.astype(int).tolist(),int((app&~rights).sum())]
assert d['auth'][2] and (app&rights==rights).all()
print('extra edges',d['auth'][2])
# Published tables, separate from demonstrations.
d['data']=dict(move=[93.29,5.17,.01,.02],linear=[[26.7,27.1,27.6,28,28.3,28.5,28.7,28.9],[24.2,23.8,23.7,23.6,23.6,23.7,23.8,24.3],[21.9,20.5,20.4,20.6,21.1,21.6,22.2,23.1]],nonlinear=[[25.5,25.4,25.5,25.8,26,26.2,26.2,26.4],[12.8,10.3,9.5,9.4,9.8,10.5,11.4,12.4],[11.3,7.5,4.8,3.4,2.4,1.8,1.7,4.6]],cnml=[[.35,.17,.32,.32,.45],[.54,.15,.36,.35,.38],[.60,.52,.54,.47,.59]],refine=[[.15,.18,.21,.22,.24,.24,.26,.27],[.26,.29,.33,.39,.39,.40,.40,.42]],ag=[10,25,25.9])
assert np.argmin(d['data']['nonlinear'][2])==6 and np.argmin(d['data']['linear'][2])==2
# Graph is undirected. Assign disk 1 to the least significant trit.
for n in range(1,7):
 states=list(it.product(range(3),repeat=n))
 def code(s):return sum(x*3**i for i,x in enumerate(s))
 edges=[]
 for s in states:
  for i,j in it.permutations(range(3),2):
   if i not in s: continue
   k=s.index(i)
   if j in s and s.index(j)<k:continue
   a=code(s); b=a+(j-i)*3**k
   if a<b:edges.append([a,b])
 assert len(edges)==(3**(n+1)-3)//2
 graph=[[] for _ in states]
 for a,b in edges:graph[a].append(b);graph[b].append(a)
 dist=[-1]*len(graph);dist[0]=0;q=deque([0])
 while q:
  a=q.popleft()
  for b in graph[a]:
   if dist[b]<0:dist[b]=dist[a]+1;q.append(b)
 assert min(dist)==0 and dist[-1]==2**n-1
 trace=list(map(code,d.pop(str(n))[1]))
 assert all(b in graph[a] and dist[b]==i+1 for i,(a,b) in enumerate(zip(trace,trace[1:])))
 d.setdefault('graphs',[]).append(dict(edges=sorted(edges),dist=dist,trace=trace))
# Slide 9 Fig 1 approximate marker readings from film sim/plot.py. Slide 10 Fig 8b
# read from Claude panel y=203 at 0 and y=43 at 100 in 1250px-wide image.
d['apple']=json.loads((Path(__file__).resolve().parents[4]/'videos/cs640/23-neurosymbolic-reasoning-v2/sim/apple.json').read_text())
d['given']=np.rint((203-np.array([[43,43,48,44,53,103,87,187,190,199,203,203],
                                  [43,43,43,43,43,115,107,195,199,203,203,203]]))/1.6).tolist()
assert max(d['given'][0][-2:]+d['given'][1][-2:])==0
d['data']['bench']=[[89,65.7],[99,61.9]]
# Synthetic deduction and traceback. Permute the role of the apex. A candidate
# midpoint is labeled only if the target's dependency chain uses it.
import torch
torch.set_num_threads(1)
torch.manual_seed(23)
def close(apex,mid,has_equal=True):
 u,v=(apex+1)%3,(apex+2)%3
 rules=[]
 facts={'legs'+str(apex):[]} if has_equal else {}
 if mid is not None:
  facts['mid'+str(mid)]=[]
  for out in ('half','ray','shared'):rules.append((['mid'+str(mid)],out+str(mid)))
 for a in range(3):
  t=str(a)
  rules.extend([(['legs'+t,'half'+t,'shared'+t],'sss'+t),
                (['sss'+t],'angles'+t),(['angles'+t,'ray'+t],'goal'+t)])
 while True:
  new={k:r for r,k in rules if k not in facts and set(r)<=facts.keys()}
  if not new:break
  facts.update(new)
 def back(x):return {x}.union(*(back(i) for i in facts[x]))
 goal='goal'+str(apex)
 return sorted(back(goal)) if goal in facts else []
x=[];y=[]
for i in range(360):
 a=i%3;w,h=rng.uniform([.5,.65],[1.5,2])
 pts=np.roll(np.array([[0.,h],[-w,0],[w,0]]),a,axis=0)
 sides=np.linalg.norm(np.roll(pts,1,axis=0)-np.roll(pts,-1,axis=0),axis=1)
 # equal-side indicators in opposite-vertex order, plus normalized lengths
 eq=np.eye(3)[a]
 x.append([*eq,*(sides/sides.sum())])
 good=[m for m in range(3) if 'mid'+str(m) in close(a,m)]
 assert good==[a] and not close(a,None) and not close(a,a,False)
 assert np.isclose(sides[(a+1)%3],sides[(a+2)%3])
 y.append(good[0])
X=torch.tensor(x,dtype=torch.float64);Y=torch.tensor(y)
net=torch.nn.Sequential(torch.nn.Linear(6,8),torch.nn.Tanh(),torch.nn.Linear(8,3)).double()
opt=torch.optim.Adam(net.parameters(),lr=.025)
history=[];snapshots=[];predictions=[]
for j in range(51):
 z=net(X);loss=torch.nn.functional.cross_entropy(z,Y)
 history.append(loss.item())
 snapshots.append([t.detach().tolist() for t in net.parameters()])
 predictions.append(z.detach()[:3].softmax(1).tolist())
 if j==50:break
 opt.zero_grad();loss.backward();opt.step()
p=z.softmax(1)
assert torch.allclose(p.sum(1),torch.ones_like(p[:,0])) and (p.argmax(1)==Y).all()
d['model']=dict(params=snapshots,checks=predictions,loss=history,
 sample=X[:3].tolist(),expected=p[:3].tolist() if not p.requires_grad else p.detach()[:3].tolist(),
 training=len(y),proof=close(0,0))
# Tiny generate/review/repair loop for T(n)=2T(n-1)+1, T(0)=0.
# Draft omits the central move, then supplies that move, then states the base.
def prove(blind):
 c,base=0,False;trace=[]
 for j in range(3):
  values=[0]
  for n in range(6):values.append(2*values[-1]+c)
  valid=all(v==2**i-1 for i,v in enumerate(values))
  score=0 if not valid else 1 if base else .5
  report=1 if blind else score
  trace.append([c,int(base),score,report,values[-1]])
  if report==1:break
  if report==0:c=1
  else:base=True
 return trace
d['drafts']=[prove(False),prove(True)]
assert [a[2] for a in d['drafts'][0]]==[0,.5,1] and d['drafts'][1][-1][2]==0
# Toy tool feedback loop. Each install has 3 repositories in the test fixture.
def run_agent(test,cost,relax):
 trace=[]
 strategy=0
 while True:
  visible=[app,app & rights,rights][strategy]
  leaks=int((visible & ~rights).sum())
  calls=[3,3+9,1][strategy]
  trace.append([strategy,leaks,calls])
  if test and leaks:strategy=1
  elif cost and calls>3 and relax:strategy=2
  else:return trace
d['agents']=[run_agent(*bits) for bits in it.product([0,1],repeat=3)]
assert d['agents'][-1][-1]==[2,0,1] and d['agents'][0][-1][1]>0
print('MLP CE', history[0],history[-1], 'agent',d['agents'][-1], 'proof',d['drafts'])
(Path(__file__).resolve().parents[1]/'data/lab.json').write_text(json.dumps(d,separators=(',',':')))
