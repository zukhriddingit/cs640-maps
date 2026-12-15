"""CPU experiments for lecture 22. Run with the project's Python, from any directory."""
from pathlib import Path
import json, itertools, re
import numpy as np
import torch
from torch import nn
from torch.nn.functional import one_hot, cross_entropy

out = Path(__file__).resolve().parents[1] / 'data'
torch.set_num_threads(1)
torch.manual_seed(64022)
rng = np.random.default_rng(22)
alphabet = 'HTFS?|'
def ids(s): return [alphabet.index(c) for c in s]
def trace(s): return ''.join('HT'[i%2] for i in np.cumsum([c=='F' for c in s]))
def prompt(s,work): return ('FS?TT|' if work else 'FS?T|')+s+'?'
moves = list(map(''.join,itertools.product('FS',repeat=4)))
# One binary output head, teacher-forced. Each prefix includes a solved two-move example.
def batch(work):
    return torch.tensor([ids(prompt(s,work)+(trace(s) if work else trace(s)[-1])) for s in moves])
gru=nn.GRU(len(alphabet),12,batch_first=True)
head=nn.Linear(12,2)
def forward(x):
    return head(gru(one_hot(x,len(alphabet)).float())[0])
opt=torch.optim.Adam([*gru.parameters(),*head.parameters()],lr=.025)
D,W=batch(False),batch(True)
def greedy(work):
    x=(W[:,:-4] if work else D[:,:-1])
    rows=[]
    for _ in range(4 if work else 1):
        p=forward(x)[:,-1].softmax(-1)
        assert torch.allclose(p.sum(-1),torch.ones(len(moves)))
        x=torch.cat([x,p.argmax(1,keepdim=True)],1)
        rows.append(p.tolist())
    return np.array(rows).transpose(1,0,2)
history=[]
for i in range(41):
    if i%2==0:
        with torch.no_grad():
            a,b=greedy(False),greedy(True)
            history.append([i,*[(v[:,-1].argmax(1)==D[:,-1].numpy()).mean() for v in [a,b]]])
    if i==40: break
    opt.zero_grad()
    loss=cross_entropy(forward(D[:,:-1])[:,-1],D[:,-1])+cross_entropy(forward(W[:,:-1])[:,-4:].reshape(-1,2),W[:,-4:].reshape(-1))
    loss.backward()
    opt.step()
print(history)
for j,s in enumerate(moves):
    print(s,trace(s),a[j,0].round(2),b[j,:,0].round(2))
data=dict(alphabet=alphabet,moves=moves,history=history,direct=a.tolist(),worked=b.tolist(),
          weights={**{k:v.tolist() for k,v in gru.state_dict().items()},**{k:v.tolist() for k,v in head.state_dict().items()}})


# Deterministic uniform tapes keep all interventions paired across languages.
data['dice']=rng.random((32,15,4)).tolist()
data['draws']=rng.random((41,32)).tolist()
data['base']=[1,1,4,6]     # counts in the toy continuation corpus
data['demo']=[6,3,1,0]     # demonstration counts by reply type
data['hits']=(rng.random((9,100)) < np.arange(1,10)[:,None]/10).astype(int).sum(1).tolist()
data['pairs']=list(itertools.combinations(range(4),2))
def soft(z):
    x=np.exp(z-np.max(z))
    return x/x.sum()
def fit(y,counts,n,eta=.4):
    z=np.log(y)
    for _ in range(n): z+=eta*(counts/np.sum(counts)-soft(z))
    return soft(z)
# Compare four possible continuations, then optimize a one-step policy via PPO.
def preference(order,steps,mix):
    base=soft(np.log(data['base']))
    sft=fit(base,np.array(data['demo']),15)
    D=np.array([np.eye(4)[order[i]]-np.eye(4)[order[j]] for i,j in data['pairs']])
    scores=np.zeros(4)
    def loss(z): return np.logaddexp(0,-D@z).mean()
    for i in range(steps):
        grad=-D.T@(1/(1+np.exp(D@scores)))/len(D)
        if i==1: assert np.allclose(grad,[(loss(scores+h)-loss(scores-h))/2e-6 for h in 1e-6*np.eye(4)])
        scores-=.35*grad
    z=np.log(sft)
    policies=[]
    for tape in data['draws']:
        old=soft(z)
        policies.append(old.tolist())
        actions=np.searchsorted(old.cumsum(),tape)
        A=scores-old@scores
        for _ in range(4):
            p=soft(z)
            r=p/old
            active=np.where(A>0,r<=1.2,r>=.8)
            g=np.bincount(actions,minlength=4)/len(actions)*active*r*A
            z+=.43*(g-p*g.sum()+mix*(base-p))
    assert np.allclose(np.sum(policies,axis=1),1)
    return dict(sft=sft.tolist(),scores=scores.tolist(),loss=loss(scores),policies=policies)
data['pref']=preference([0,1,2,3],48,.3)
def rules(s):
    t=trace(s)
    flip=lambda x:'T' if x=='H' else 'H'
    answers=[t[-1], t[-1], t[-1], t[-1],flip(t[-1]),flip(t[-1])]
    works=['','...',flip(t[0])+t[1:],t,t,flip(t[0])+t[1:]]
    texts=[f'<think>{w}</think><answer>{a}</answer>' for w,a in zip(works,answers)]
    marks=np.array([[int(x.endswith('<answer>'+t[-1]+'</answer>')),int(bool(re.fullmatch('<think>.+</think><answer>[HT]</answer>',x)))] for x in texts])
    assert marks.sum(1).tolist()==[1,2,2,2,1,1]
    return marks
# Exact one-step expected policy gradient, with or without demonstration warm start.
def rl(marks,warm):
    z=np.log(np.ones(6)/6 if not warm else fit(np.ones(6),np.eye(6)[3],8))
    r=marks.sum(1)
    result=[]
    for _ in range(41):
        p=soft(z);result.append(p.tolist())
        z+=.55*p*(r-p@r)
    assert np.all(np.diff(np.array(result)@r)>=-1e-9)
    return result
data['rule']=[rl(rules('FSFS'),i) for i in range(2)]
# Distill greedy generated sequences into a conditional bigram student on (previous face, move).
counts=np.zeros((4,2),int)
text=[]
for s,row in zip(moves,b):
    prev=0
    seq=row.argmax(1)
    text.append(''.join('HT'[i] for i in seq))
    for c,v in zip(s,seq):
        counts[2*prev+int(c=='S'),v]+=1
        prev=v
assert counts.sum()==64
data.update(text=text,counts=counts.tolist())
# Transcribed evidence, percentages. Keep paper measurements separate from local experiments.
data['paper']={
    'scale':[[4.9,9.6,17.9],[4.1,29.9,56.9]], # Wei Table 2 PaLM, GSM8K
    'easy':[[94.1,86.5,93.9,42.2],[94.1,92.3,91.9,94.7]], # Table 3
    'common':[[78.1,68.6,49,80.5,80.8],[79.9,77.8,65.3,95.4,91.7]], # Table 4
    'symbol':[[7.6,.2,0,98.1,49.3,54.8],[99.4,94.8,63,100,98.6,90.2]], # Table 5
    'mawps':[43.2,50.1,41.3,43.6,57.9], 'controls':[6.5,5.4,6.4,6.1,14.3], 'author':[14.3,15.5,17.6,11.1,12.6,12.7,12.6], # Table 6
    'repair':[4,8,11,27], 'fix':[[20,18,7],[6,12,4]], # D.2 and Fig 9
    'pool':[600000,200000], # Raschka approach 3
    'ece':[.007,.074], # slide 14
}
assert sum(data['paper']['repair'])==50 and sum(data['paper']['pool'])==800000
for s in moves:
    rules(s)
    assert trace(s)[-1]=='HT'[s.count('F')%2]
# Squaring the slide 26 equation twice introduces false candidates.
roots=np.sort(np.roots([1,0,-4,-1,2]))
valid=[x>=0 and x*x<=2 and np.isclose(x*x,2-np.sqrt(2+x)) for x in roots]
assert sum(valid)==1
data['roots']=roots.tolist()
(out/'runs.json').write_text(json.dumps(data,separators=(',',':'),allow_nan=False))
print('Checks passed', counts,roots)

