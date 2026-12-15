"""Run from any directory. A CPU-only, deterministic GPT with tied input/output."""
import json, math, re
from pathlib import Path
from collections import Counter
import torch as t
from torch import nn

root = Path(__file__).resolve().parent.parent
t.manual_seed(640)
t.set_num_threads(1)
base = json.loads((root/'sim/base.json').read_text())
train = base['train']*3
test = base['test']
for a,b in [('red','blue'),('fish','man'),('lake','sea'),('river','ocean')]:
    for first,second in [('A','B'),('B','A')]:
        for query,label in [(a,first),(b,second)]:
            train.append(f'{a}={first} {b}={second} {query}={label}')
test += ['red=B sea=A red=B','red=A sea=B red=A']

# Byte pair merges do not cross word boundaries.
def parts(s):
    return [list(w.encode()) for w in re.findall(r' ?[A-Za-z]+|[^A-Za-z]',s)]
def merge(seq,a,b,c):
    i=0
    while i<len(seq)-1:
        if seq[i:i+2]==[a,b]: seq[i:i+2]=[c]
        i+=1
chunks = [p for s in train for p in parts(s)]
merges=[]
while True:
    pairs=Counter(x for p in chunks for x in zip(p,p[1:]))
    if not pairs: break
    (a,b),freq=pairs.most_common(1)[0]
    for p in chunks: merge(p,a,b,258+len(merges))
    merges.append([a,b,freq])
def ids(s):
    words=parts(s)
    for j,(a,b,_) in enumerate(merges):
        for w in words: merge(w,a,b,j+258)
    return [256]+sum(words,[])
D,H,T,L,V=16,2,16,2,258+len(merges)
def batch(lines):
    rows=[ids(s)+[257] for s in lines]
    n=max(map(len,rows))
    assert n-1<=T
    m=t.tensor([r+[-1]*(n-len(r)) for r in rows])
    return m[:,:-1].clamp(min=0),m[:,1:]
x,y=batch(train)
tx,ty=batch(test)
prefix='The fish lived in the'
class GPT(nn.Module):
    def __init__(self):
        super().__init__()
        self.E=nn.Embedding(V,D)
        nn.init.normal_(self.E.weight,std=.14)
        self.P=nn.Parameter(t.randn(T,D)*.06)
        for l in range(L):
            for key in 'qkvo': setattr(self,key+str(l),nn.Linear(D,D))
            setattr(self,'up'+str(l),nn.Linear(D,4*D))
            setattr(self,'down'+str(l),nn.Linear(4*D,D))
            for key in 'nr': setattr(self,key+str(l),nn.LayerNorm(D))
        self.final=nn.LayerNorm(D)

    def forward(self,idx,trace=None):
        B,N=idx.shape
        def save(key,v):
            if trace is not None: trace[key]=v[0].tolist()
            return v
        a=save('x',save('emb',self.E(idx))+self.P[:N])
        mask=t.ones(N,N).triu(1).bool()
        for l in range(L):
            def apply(key,v): return save(key+str(l),getattr(self,key+str(l))(v))
            n=apply('n',a)
            q,k,v=[apply(key,n).reshape(B,N,H,D//H).transpose(1,2) for key in 'qkv']
            scores=q@k.transpose(-2,-1)/math.sqrt(D//H)
            att=scores.masked_fill(mask,-t.inf).softmax(-1)
            if trace is not None:
                assert (att[:,:,mask]==0).all() and t.allclose(att.sum(-1),t.ones_like(att.sum(-1)))
                for h in range(H):
                    save(f's{l}{h}',scores[:,h])
                    save(f'a{l}{h}',att[:,h])
            mix=save('mix'+str(l),(att@v).transpose(1,2).reshape(B,N,D))
            a=save('add'+str(l),a+apply('o',mix))
            z=save('relu'+str(l),apply('up',apply('r',a)).relu())
            a=save('h'+str(l),a+apply('down',z))
        return save('u',save('final',self.final(a))@self.E.weight.T)

model=GPT()
optim=t.optim.AdamW(model.parameters(),lr=.006)
def cost(logits,tgt):
    return nn.functional.cross_entropy(logits.flatten(0,1),tgt.flatten(),ignore_index=-1)
history=[]
states=[]
for i in range(501):
    logits=model(x)
    loss=cost(logits,y)
    if i%5==0:
        with t.no_grad():
            val=cost(model(tx),ty)
            history.append([i,loss.item(),val.item()])
            if i in [0,25,100,500]:
                print(history[-1])
                states.append(dict(step=i,weights={k:w.tolist() for k,w in model.state_dict().items()}))
    if i<500:
        optim.zero_grad()
        loss.backward()
        optim.step()
with t.no_grad():
    nprefix=t.tensor([ids(prefix)])
    trace={}
    u=model(nprefix,trace)
    p=u.softmax(-1)
    trace['prob']=p[0].tolist()
    assert t.allclose(p.sum(-1),t.ones_like(p.sum(-1)))
    assert t.allclose(model(x[:1])[:,:nprefix.size(1)],u,atol=1e-5)
    selected=logits.log_softmax(-1).gather(-1,y.clamp(min=0).unsqueeze(-1)).squeeze(-1)[y!=-1]
    assert t.isclose(-selected.mean(),loss)
    assert math.isclose(math.prod([1e-4,2e-4,5e-6,1e-7])**(-.25),1e5)
    print(V,len(train),p[0,-1].topk(6))
    for s in test[1:]: print(s,model(t.tensor([ids(s[:-1])])).softmax(-1)[0,-1,65:67])
    export=dict(train=train,test=test,merges=merges,d=D,heads=H,context=T,layers=L,
                history=history,states=states,prefix=prefix,trace=trace,ids=ids(prefix),
                count=sum(w.numel() for w in model.parameters()),eps=model.final.eps)
    (root/'data/model.json').write_text(json.dumps(export,separators=(',',':'),allow_nan=False))
