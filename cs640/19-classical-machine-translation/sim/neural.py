"""Small, single-head encoder/decoder for the comparison at the channel exit."""
import json
from pathlib import Path
import torch
from torch import nn
from torch.nn.functional import cross_entropy
torch.manual_seed(19)
torch.set_num_threads(1)
root=Path(__file__).resolve().parents[1]/'data'
D=json.loads((root/'loom.json').read_text())
words=['_','‹','›']+sorted(set(' '.join(s for pair in D['pairs'] for s in pair).split()))
d=24
def encode(lines):
    return nn.utils.rnn.pad_sequence([torch.tensor([words.index(w) for w in line.split()]) for line in lines],batch_first=True)
class Translator(nn.Module):
    def __init__(self):
        super().__init__()
        self.v=nn.Embedding(len(words),d)
        self.pos=nn.Parameter(torch.randn(10,d)*.3)
        self.norm=nn.ModuleList([nn.LayerNorm(d) for _ in range(7)])
        self.att=nn.ModuleList([nn.MultiheadAttention(d,1,batch_first=True) for _ in range(3)])
        self.ff=nn.ModuleList([nn.Sequential(nn.Linear(d,48),nn.ReLU(),nn.Linear(48,d)) for _ in range(2)])
        self.read=nn.Linear(d,len(words))
    def forward(self,x,y):
        a=self.v(x)+self.pos[:x.size(1)]
        b=self.v(y)+self.pos[:y.size(1)]
        n=self.norm[0](a)
        z,_=self.att[0](n,n,n,key_padding_mask=x==0)
        a=a+z
        a=self.norm[2](a+self.ff[0](self.norm[1](a)))
        n=self.norm[3](b)
        z,mask=self.att[1](n,n,n,attn_mask=torch.ones(y.size(1),y.size(1),dtype=torch.bool).triu(1))
        b=b+z
        z,cross=self.att[2](self.norm[4](b),a,a,key_padding_mask=x==0)
        b=b+z
        return self.read(self.norm[6](b+self.ff[1](self.norm[5](b)))),cross,mask
net=Translator()
opt=torch.optim.Adam(net.parameters(),lr=.008)
x=encode([f for f,e in D['pairs']])
t=encode(['‹ '+e+' ›' for f,e in D['pairs']])
losses=[]
for step in range(251):
    opt.zero_grad()
    y=net(x,t[:,:-1])[0]
    loss=cross_entropy(y.transpose(1,2),t[:,1:],ignore_index=0)
    losses.append(loss.item())
    if step<250:
        loss.backward()
        opt.step()
assert losses[-1]<losses[0]
traces=[]
with torch.no_grad():
    for f,e in D['probes']:
        t=encode(['‹ '+e+' ›'])
        logits,c,m=net(encode([f]),t[:,:-1])
        p=logits.softmax(-1)[0]
        for a in (p,c,m):torch.testing.assert_close(a.sum(-1),torch.ones_like(a.sum(-1)))
        assert m.triu(1).count_nonzero()==0
        ce=-p.gather(1,t[:,1:].T).log().flatten()
        torch.testing.assert_close(ce.mean(),cross_entropy(logits[0],t[0,1:]))
        traces.append(dict(cross=c[0].tolist(),causal=m[0].tolist(),gold=t[0,1:].tolist(),p=p.tolist()))
print(losses[0],losses[-1])
(root/'neural.json').write_text(json.dumps(dict(words=words,losses=losses,traces=traces),ensure_ascii=False))
