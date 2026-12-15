// Pure numerics for the map: the trained networks' forward passes, backpropagation through time,
// sampling and the homework checkers. No DOM, no three.js: check.mjs runs this file under node
// and compares it with torch's numbers stored in the JSON.

export type Mat=number[][]
export type RnnP={Wxh:Mat,Whh:Mat,bh:number[],Why:Mat,by:number[]}
export type LstmP={Wix:Mat,Wih:Mat,bi:number[],Wfx:Mat,Wfh:Mat,bf:number[],Wcx:Mat,Wch:Mat,bc:number[],
 Wox:Mat,Woh:Mat,bo:number[],Why:Mat,by:number[]}

export const sigmoid=(z:number)=>1/(1+Math.exp(-z))
export function softmax(z:ArrayLike<number>,temp=1){
 let m=-Infinity
 for(let i=0;i<z.length;i++)m=Math.max(m,z[i]/temp)
 const e=Array.from(z,v=>Math.exp(v/temp-m)),s=e.reduce((a,b)=>a+b,0)
 return e.map(v=>v/s)
}
const matvec=(W:Mat,v:ArrayLike<number>)=>W.map(r=>{let s=0;for(let j=0;j<r.length;j++)s+=r[j]*v[j];return s})
const matTvec=(W:Mat,v:ArrayLike<number>)=>{
 const out=new Array(W[0].length).fill(0)
 for(let i=0;i<W.length;i++){const r=W[i],a=v[i];if(a)for(let j=0;j<r.length;j++)out[j]+=r[j]*a}
 return out
}
/** An input is a one-hot index (characters) or a dense vector (the noisy memory task). */
export type In=number|number[]
const col=(W:Mat,x:In)=>typeof x==='number'?W.map(r=>r[x]):matvec(W,x)
export const norm=(v:ArrayLike<number>)=>{let s=0;for(let i=0;i<v.length;i++)s+=v[i]*v[i];return Math.sqrt(s)}

/** One vanilla step, kept apart so the panel can show its parts. */
export type RnnStep={x:In,xin:number[],rec:number[],pre:number[],h:number[],logits:number[],p:number[]}
export function rnnRun(P:RnnP,ids:In[],opts:{scale?:number,linear?:boolean,h0?:number[]}={}):RnnStep[]{
 const H=P.bh.length,s=opts.scale??1
 let h=opts.h0??new Array(H).fill(0)
 return ids.map(x=>{
  const xin=col(P.Wxh,x)
  const rec=matvec(P.Whh,h).map(v=>v*s)
  const pre=xin.map((v,i)=>v+rec[i]+P.bh[i])
  h=opts.linear?pre:pre.map(Math.tanh)
  const logits=matvec(P.Why,h).map((v,k)=>v+P.by[k])
  return {x,xin,rec,pre,h,logits,p:softmax(logits)}
 })
}

export type LstmStep={x:In,hPrev:number[],cPrev:number[],f:number[],i:number[],g:number[],o:number[],c:number[],tc:number[],h:number[],logits:number[],p:number[]}
export function lstmRun(P:LstmP,ids:In[]):LstmStep[]{
 const H=P.bi.length
 let h=new Array(H).fill(0),c=new Array(H).fill(0)
 return ids.map(x=>{
  const gate=(Wx:Mat,Wh:Mat,b:number[])=>{const r=matvec(Wh,h),c=col(Wx,x);return r.map((v,k)=>v+c[k]+b[k])}
  const f=gate(P.Wfx,P.Wfh,P.bf).map(sigmoid),i=gate(P.Wix,P.Wih,P.bi).map(sigmoid)
  const g=gate(P.Wcx,P.Wch,P.bc).map(Math.tanh),o=gate(P.Wox,P.Woh,P.bo).map(sigmoid)
  const cPrev=c,hPrev=h
  c=c.map((v,k)=>f[k]*v+i[k]*g[k])
  const tc=c.map(Math.tanh)
  h=tc.map((v,k)=>o[k]*v)
  const logits=matvec(P.Why,h).map((v,k)=>v+P.by[k])
  return {x,hPrev,cPrev,f,i,g,o,c,tc,h,logits,p:softmax(logits)}
 })
}

/** Loss only at the end (slide 15, right): cross-entropy of the last output against `target`.
 *  Returns the gradient norm reaching each step's state, by backpropagation through time. */
export function rnnBptt(P:RnnP,ids:In[],target:number,opts:{scale?:number,linear?:boolean}={}){
 // `linear` drops the tanh′ factor from the backward pass only: the forward states stay real,
 // and each step back multiplies by (s·W_hh)ᵀ alone (the slide-17 product without squashing).
 const steps=rnnRun(P,ids,{scale:opts.scale}),s=opts.scale??1,T=steps.length
 const last=steps[T-1]
 const loss=-Math.log(Math.max(1e-300,last.p[target]))
 let dh=matTvec(P.Why,last.p.map((v,k)=>v-(k===target?1:0)))
 const dhNorm=new Array(T).fill(0)
 for(let t=T-1;t>=0;t--){
  dhNorm[t]=norm(dh)
  const da=opts.linear?dh:dh.map((v,k)=>v*(1-steps[t].h[k]**2))
  dh=matTvec(P.Whh,da).map(v=>v*s)
 }
 return {steps,loss,p:last.p,dh:dhNorm}
}
export function lstmBptt(P:LstmP,ids:In[],target:number){
 const steps=lstmRun(P,ids),T=steps.length,last=steps[T-1]
 const loss=-Math.log(Math.max(1e-300,last.p[target]))
 let dh=matTvec(P.Why,last.p.map((v,k)=>v-(k===target?1:0)))
 let dc=new Array(dh.length).fill(0)
 const dhNorm=new Array(T).fill(0),dcNorm=new Array(T).fill(0)
 for(let t=T-1;t>=0;t--){
  const S=steps[t]
  dhNorm[t]=norm(dh)
  dc=dc.map((v,k)=>v+dh[k]*S.o[k]*(1-S.tc[k]**2))
  dcNorm[t]=norm(dc)
  const dzo=dh.map((v,k)=>v*S.tc[k]*S.o[k]*(1-S.o[k]))
  const dzi=dc.map((v,k)=>v*S.g[k]*S.i[k]*(1-S.i[k]))
  const dzg=dc.map((v,k)=>v*S.i[k]*(1-S.g[k]**2))
  const dzf=dc.map((v,k)=>v*S.cPrev[k]*S.f[k]*(1-S.f[k]))
  const a=matTvec(P.Wih,dzi),b=matTvec(P.Wfh,dzf),c=matTvec(P.Wch,dzg),d=matTvec(P.Woh,dzo)
  dh=a.map((v,k)=>v+b[k]+c[k]+d[k])
  dc=dc.map((v,k)=>v*S.f[k])
 }
 return {steps,loss,p:last.p,dh:dhNorm,dc:dcNorm}
}

/** Spectral radius estimate by Gelfand's formula, ‖Wᵏ‖^(1/k) with renormalising. */
export function radius(W:Mat,k=96){
 let v=W.map((_,i)=>Math.cos(i+1)),logn=0
 for(let j=0;j<k;j++){v=matvec(W,v);const m=norm(v);logn+=Math.log(m);v=v.map(x=>x/m)}
 return Math.exp(logn/k)
}
/** Deterministic generator so a sample can be reproduced from the URL. */
export function rng(seed:number){
 let a=seed>>>0
 return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}
}
/** Standard normal draws from the seeded generator (Box–Muller). */
export function gauss(seed:number,n:number){
 const r=rng(seed),out:number[]=[]
 while(out.length<n){const u=Math.max(1e-12,r()),v=r();out.push(Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v))}
 return out
}
/** The memory task's input: symbol (one-hot on 4 lines + marker), then T−1 steps of noise. */
export function taskInput(first:number,T:number,seed:number,sd=1):number[][]{
 const z=gauss(seed,4*(T-1))
 return [[0,1,2,3].map(k=>k===first?1:0).concat(1),...Array.from({length:T-1},(_,t)=>[0,1,2,3].map(k=>z[4*t+k]*sd).concat(0))]
}
/** Feed the prompt, then sample `n` characters, feeding each draw back in (Karpathy, "test time"). */
export function sampleRnn(P:RnnP,prompt:number[],n:number,temp:number,seed:number){
 const rand=rng(seed),H=P.bh.length
 let h=new Array(H).fill(0),logits:number[]=P.by.slice()
 const step=(x:number)=>{const pre=matvec(P.Whh,h).map((v,i)=>v+P.Wxh[i][x]+P.bh[i]);h=pre.map(Math.tanh);logits=matvec(P.Why,h).map((v,k)=>v+P.by[k])}
 prompt.forEach(step)
 const out:number[]=[]
 for(let k=0;k<n;k++){
  const p=softmax(logits,temp)
  let u=rand(),c=0
  while(c<p.length-1&&u>=p[c]){u-=p[c];c++}
  out.push(c);step(c)
 }
 return out
}

/** How far does one changed input travel? ‖h_t − h′_t‖ when only the first character differs. */
export function perturb(P:RnnP,ids:number[],first:number){
 const a=rnnRun(P,ids),b=rnnRun(P,[first,...ids.slice(1)])
 return a.map((s,t)=>norm(s.h.map((v,k)=>v-b[t].h[k])))
}

/** Parameter counts with one bias vector per affine map, as on slides 11 and 25. */
export function paramCount(kind:'rnn'|'lstm'|'gru',D:number,H:number,K:number){
 const block=H*D+H*H+H
 const n=kind==='rnn'?1:kind==='lstm'?4:3
 return {recurrent:n*block,output:K*H+K,total:n*block+K*H+K,block,n}
}

/** A hand-sized RNN step for the homework checker: h = tanh(Wxh x + Whh h + b), y = Why h + by. */
export function handStep(Wxh:Mat,Whh:Mat,b:number[],x:number[],h:number[],Why?:Mat,by?:number[]){
 const a=matvec(Wxh,x),r=matvec(Whh,h)
 const pre=a.map((v,i)=>v+r[i]+(b[i]??0))
 const hn=pre.map(Math.tanh)
 const y=Why?matvec(Why,hn).map((v,k)=>v+(by?.[k]??0)):undefined
 return {a,r,pre,h:hn,y,p:y?softmax(y):undefined}
}
export function parseMatrix(text:string):Mat|undefined{
 const rows=text.trim().split(/;|\n/).map(r=>r.trim()).filter(Boolean).map(r=>r.split(/[\s,]+/).filter(Boolean).map(s=>Number(s.replace(/[−–]/g,'-'))))
 if(!rows.length||rows.some(r=>!r.length||r.length!==rows[0].length||r.some(v=>!Number.isFinite(v))))return
 return rows
}
const SUP:Record<string,string>={'-':'⁻','0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹'}
/** Readable number: fixed decimals, or a·10ⁿ for very small or large magnitudes. */
export const fmt=(v:number,d=3)=>{
 if(!Number.isFinite(v))return String(v)
 const a=Math.abs(v)
 if(a!==0&&(a<10**-d||a>=1e5)){
  const e=Math.floor(Math.log10(a)),m=v/10**e
  return (+m.toFixed(1)).toString().replace('-','−')+'·10'+String(e).split('').map(c=>SUP[c]).join('')
 }
 return (+v.toFixed(d)).toString().replace('-','−')
}
