"""From the repo root: .venv/bin/python -B maps/cs640/20-neural-sequence-modeling/sim/train.py"""
from pathlib import Path
from itertools import product
from collections import Counter
import json, torch as t, numpy as np
from torch import nn
from torch.nn.functional import cross_entropy
t.set_num_threads(1)
t.manual_seed(640)
rng=np.random.default_rng(640)
out=Path(__file__).resolve().parents[1]/'data'
nouns={'witch':'la bruja','cat':'el gato','wolf':'el lobo','frog':'la rana'}
colors={'green':'verde','blue':'azul','red':'roj'}
verbs={'arrived':'llegó','sleeps':'duerme','runs':'corre'}
pairs=[]
for n,c,v in product(nouns,['',*colors],[*verbs,*nouns]):
    adj=colors.get(c,'')+('a' if nouns[n].startswith('la') else 'o')*(c=='red')
    np_es=nouns[n]+' '+adj
    if v in nouns:
        if not c: continue
        tail='sees the '+v
        y=np_es+' ve '+('a '+nouns[v] if nouns[v].startswith('la') else 'al '+nouns[v][3:])
    else:
        tail=v
        y=verbs[v]+' '+np_es
    pairs.append([' '.join(s.split()) for s in ('the '+c+' '+n+' '+tail,y)])
pairs.sort(key=lambda p:(p[0]!='the green witch arrived',p[0]))
X,Y=[['EOS','BOS']+sorted(set(' '.join(p[j] for p in pairs).split())) for j in (0,1)]
# BOS is an input only. Output includes EOS and skips BOS.
O=[Y[0],*Y[2:]]
def group(n,m,rev=False,back=False):
    rows=[p[::-1] if back else p for p in pairs if len(p[0].split())==n and len(p[1].split())==m]
    src,tgt=(Y,X) if back else (X,Y)
    x=t.tensor([[src.index(w) for w in a.split()[::-1 if rev else 1]]+[0] for a,b in rows])
    y=t.tensor([[tgt.index(w) for w in b.split()]+[0] for a,b in rows])
    return x,t.cat((t.ones_like(y[:,:1]),y[:,:-1]),1),y-(y>0).long()
class RNN(nn.Module):
    def __init__(self,att=False,back=False,d=12):
        super().__init__()
        self.att=att
        a,b=(Y,X) if back else (X,Y)
        self.E=nn.Embedding(len(a),d)
        self.D=nn.Embedding(len(b),d)
        self.enc=nn.LSTM(d,d,batch_first=True)
        self.dec=nn.LSTM(d,d,batch_first=True)
        if att:
            self.Q=nn.Linear(d,d)
            self.K=nn.Linear(d,d)
        self.head=nn.Linear(d*(1+att),len(b)-1)
    def forward(self,x,y):
        h,s=self.enc(self.E(x))
        dec,_=self.dec(self.D(y),s)
        z={'h':h,'v':s[0].transpose(0,1),'mem':s[1].transpose(0,1),'d':dec}
        if self.att:
            q,k=self.Q(dec),self.K(h)
            score=q@k.mT
            a=score.softmax(-1)
            ctx=a@h
            z.update(q=q,k=k,score=score,a=a,ctx=ctx)
            dec=t.cat((dec,ctx),-1)
        u=self.head(dec)
        z.update(u=u,p=u.softmax(-1))
        return z
class Transformer(nn.Module):
    """One full pre-norm encoder and decoder block, one head per sublayer."""
    def __init__(self,d=8):
        super().__init__()
        self.E=nn.Embedding(len(X),d)
        self.D=nn.Embedding(len(Y),d)
        self.P=nn.Parameter(t.randn(8,d)*.45)
        for s in 'stx':
            for k in 'QKVO':setattr(self,s+k,nn.Linear(d,d))
        for s in 'st':
            setattr(self,s+'Up',nn.Linear(d,d*2))
            setattr(self,s+'Down',nn.Linear(d*2,d))
        self.head=nn.Linear(d,len(O))
        self.d=d
    def forward(self,x,y):
        z={}
        def norm(v):return nn.functional.layer_norm(v,(self.d,))
        def att(s,v,m=None):
            b=norm(v)
            if m is None:m=b
            q,k,val=[getattr(self,s+n)(w) for n,w in zip('QKV',[b,m,m])]
            score=q@k.mT/self.d**.5
            a=(score.masked_fill(t.ones_like(score).triu(1).bool(),-t.inf) if s=='t' else score).softmax(-1)
            mix=a@val
            o=getattr(self,s+'O')(mix)
            z.update({s+n:f for n,f in zip('N Q K V S A M O R'.split(),[b,q,k,val,score,a,mix,o,v+o])})
            return v+o
        def ff(s,v):
            b=norm(v)
            u=getattr(self,s+'Up')(b)
            w=getattr(self,s+'Down')(u.relu())
            z.update({s+n:f for n,f in zip('F U G W H'.split(),[b,u,u.relu(),w,v+w])})
            return v+w
        z['sI']=self.E(x)+self.P[:x.size(1)]
        z['tI']=self.D(y)+self.P[:y.size(1)]
        h=ff('s',att('s',z['sI']))
        d=ff('t',att('x',att('t',z['tI']),h))
        u=self.head(d)
        z.update(tL=u,tP=u.softmax(-1))
        return z

def check(m,x,y,z):
    for key,b in z.items():
        assert t.isfinite(b).all()
        if key in ('p','a','sA','tA','xA','tP'):
            t.testing.assert_close(b.sum(-1),t.ones_like(b[:,:,0]))
    if 'tA' in z:
        assert z['tA'].triu(1).count_nonzero()==0
        t.testing.assert_close(z['xA']@z['xV'],z['xM'])
        t.testing.assert_close(z['tP'][:,:2],m(x,y[:,:2])['tP'])
    else:
        h=c=t.zeros_like(m.E(x)[:,0])
        for i,e in enumerate(m.E(x).unbind(1)):
            l=m.enc
            a=e@l.weight_ih_l0.T+h@l.weight_hh_l0.T+l.bias_ih_l0+l.bias_hh_l0
            ig,f,g,o=a.chunk(4,-1)
            c=f.sigmoid()*c+ig.sigmoid()*g.tanh()
            h=o.sigmoid()*c.tanh()
            t.testing.assert_close(z['h'][:,i],h)
        t.testing.assert_close(z['mem'][:,0],c)
        if m.att:t.testing.assert_close(z['a']@z['h'],z['ctx'])
def train(mode):
    back=mode=='back'
    rev=mode=='reverse'
    tr=mode=='transformer'
    t.manual_seed(642 if tr else 640)
    m=Transformer() if tr else RNN(mode in ('attention','back'),back)
    batches=[group(n,j,rev,back) for n,j in ((4,4),(3,3),(6,6),(6,7))]
    opt=t.optim.Adam(m.parameters(),lr=.014 if tr else .025)
    def loss(z,g):return cross_entropy(z['tL' if tr else 'u'].flatten(0,1),g.flatten())
    history=[];states=[];ref={}
    for step in range(901):
        if step:
            opt.zero_grad()
            x,y,g=batches[(step-1)%len(batches)]
            loss(m(x,y),g).backward()
            nn.utils.clip_grad_norm_(m.parameters(),5)
            opt.step()
        if step%10:continue
        with t.no_grad():
            red=[m(x,y) for x,y,_ in batches]
            ce=sum(loss(z,g).item()*g.numel() for z,(_,_,g) in zip(red,batches))/sum(g.numel() for _,_,g in batches)
            history.append([step,ce])
            if step in (0,30,900):
                states.append({k:v.tolist() for k,v in m.state_dict().items()})
                print(mode,step,ce,flush=True)
            if step==900:
                for z,(x,y,g) in zip(red,batches):
                    check(m,x,y,z)
                    p=z['tP' if tr else 'p']
                    t.testing.assert_close(-p.gather(-1,g[...,None]).log().mean(),loss(z,g))
                ref={k:v[0].tolist() for k,v in red[0].items()}
                if mode=='attention':print(np.round(ref['a'],2))
                assert ce<.06
    return dict(history=history,states=states,ref=ref)
def chrf(a,b):
    def grams(s,k):
        s=s.replace(' ','')
        return Counter(s[i:i+k] for i in range(len(s)-k+1))
    def pr(k):
        h,r=grams(a,k),grams(b,k)
        m=(h&r).total()
        return [m/h.total(),m/r.total()]
    p,r=np.mean([pr(1),pr(2)],0)
    return 5*p*r/(4*p+r)
witness=[chrf(h,'witness for the past,') for h in ('witness of the past,','past witness')]
assert [round(x,2) for x in witness]==[.86,.62]
lags=[[3+i-j for i,j in enumerate(order)] for order in (range(3),range(2,-1,-1))]
assert np.mean(lags[0])==np.mean(lags[1]) and min(lags[1])<min(lags[0])
models={k:train(k) for k in ['plain','reverse','attention','transformer','back']}
data=dict(models=models,X=X,Y=Y,O=O,pairs=pairs,witness=witness,lags=lags)
(out/'trace.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
