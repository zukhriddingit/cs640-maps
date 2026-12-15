// Pure numerics for the lecture 17 map. No DOM. Mirrors sim/train.py; sim/check.ts compares them.
import M from '../data/model.json' with {type:'json'}

export type V2=[number,number]
type Layer={W:number[][],b:number[]}
export const DATA=M.data, TS:number[]=M.schedule.ts, STEPS=M.schedule.steps
export const MU=M.data.mu as V2[], CLS=M.data.cls as number[]
export const R=M.data.R, SD=M.data.SD
export const alpha=(t:number)=>Math.cos(Math.PI*t/2)
export const sigma=(t:number)=>Math.sin(Math.PI*t/2)
const FREQ:number[]=M.temb.freq

// ------------------------------------------------------------------ small dense nets, flattened for speed
type Net={W:Float64Array[],b:Float64Array[],ins:number[],outs:number[]}
function net(layers:Layer[]):Net{
 return {W:layers.map(l=>Float64Array.from(l.W.flat())),b:layers.map(l=>Float64Array.from(l.b)),
  ins:layers.map(l=>l.W[0].length),outs:layers.map(l=>l.W.length)}
}
const EPS=net(M.eps as Layer[]), CLF=net(M.clf as Layer[])
const silu=(z:number)=>z/(1+Math.exp(-z))
function temb(t:number,out:Float64Array,at:number){
 for(let j=0;j<FREQ.length;j++){out[at+j]=Math.sin(t*FREQ[j]);out[at+FREQ.length+j]=Math.cos(t*FREQ[j])}
}
// scratch buffers
const H0=new Float64Array(64),HA=new Float64Array(128),HB=new Float64Array(128)
function dense(n:Net,k:number,inp:Float64Array,out:Float64Array,act:boolean){
 const W=n.W[k],b=n.b[k],I=n.ins[k],O=n.outs[k]
 for(let o=0;o<O;o++){
  let s=b[o];const row=o*I
  for(let i=0;i<I;i++)s+=W[row+i]*inp[i]
  out[o]=act?silu(s):s
 }
}
/** ε_θ(x_t, t, c); c = 0 is the dropped ("no condition") input. */
export function eps(x:V2,t:number,c:number):V2{
 H0[0]=x[0];H0[1]=x[1];temb(t,H0,2)
 const k=2+2*FREQ.length
 for(let j=0;j<4;j++)H0[k+j]=j===c?1:0
 dense(EPS,0,H0,HA,true);dense(EPS,1,HA,HB,true);dense(EPS,2,HB,HA,true);dense(EPS,3,HA,HB,false)
 return [HB[0],HB[1]]
}
const Z1=new Float64Array(128),Z2=new Float64Array(128),A1=new Float64Array(128),A2=new Float64Array(128),LG=new Float64Array(3),G2=new Float64Array(128),G1=new Float64Array(128)
const dsilu=(z:number)=>{const s=1/(1+Math.exp(-z));return s*(1+z*(1-s))}
/** Noise-aware classifier: p_t(c|x) for c = 1..3, log p_t(c|x) and ∇ₓ log p_t(c|x) by backprop. */
export function classify(x:V2,t:number,c:number){
 H0[0]=x[0];H0[1]=x[1];temb(t,H0,2)
 const n=CLF
 dense(n,0,H0,Z1,false);for(let i=0;i<n.outs[0];i++)A1[i]=silu(Z1[i])
 dense(n,1,A1,Z2,false);for(let i=0;i<n.outs[1];i++)A2[i]=silu(Z2[i])
 dense(n,2,A2,LG,false)
 const m=Math.max(LG[0],LG[1],LG[2]),e=[0,1,2].map(i=>Math.exp(LG[i]-m)),z=e[0]+e[1]+e[2]
 const p=e.map(v=>v/z)
 const g=[0,1,2].map(i=>(i===c-1?1:0)-p[i])
 const O2=n.outs[1],O1=n.outs[0]
 for(let j=0;j<O2;j++){let s=0;for(let i=0;i<3;i++)s+=g[i]*n.W[2][i*O2+j];G2[j]=s*dsilu(Z2[j])}
 for(let j=0;j<O1;j++){let s=0;for(let i=0;i<O2;i++)s+=G2[i]*n.W[1][i*O1+j];G1[j]=s*dsilu(Z1[j])}
 const I=n.ins[0],grad:V2=[0,0]
 for(let d=0;d<2;d++){let s=0;for(let i=0;i<O1;i++)s+=G1[i]*n.W[0][i*I+d];grad[d]=s}
 return {p,logp:Math.log(p[c-1]),grad}
}

// ------------------------------------------------------------------ randomness (seeded, reproducible)
export function rng(seed:number){
 let a=seed>>>0
 const u=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}
 const normal=()=>{let s=0;while(s===0)s=u();return Math.sqrt(-2*Math.log(s))*Math.cos(2*Math.PI*u())}
 return {u,normal}
}
export function starts(n:number,seed:number):V2[]{
 const r=rng(seed);return Array.from({length:n},()=>[r.normal(),r.normal()] as V2)
}

// ------------------------------------------------------------------ guided DDIM sampler
export type Mode='cfg'|'cg'|'joint'
export type Probe={uncond:V2,cond:V2,guide:V2,hat:V2}
export type Run={mode:Mode,c:number,w:number,traj:V2[][],probes:Probe[][],landed:number[],gap:number[]}
/** One deterministic DDIM run from t = 0.99 down to 0 for every start.
 *  cfg:   ε̂ = ε_u + w (ε_c − ε_u)                     (slide 19)
 *  cg:    ε̂ = ε_u − w σ_t ∇ log p_t(c | x)            (slide 16 in ε form, Dhariwal & Nichol)
 *  joint: ε̂ = w ε_c  (the whole conditional score times w: Dieleman's "temperature of the joint")
 *  probes[k][i] holds the real vectors used at step k for sample i (for the one-step inspector). */
export function run(xs:V2[],mode:Mode,c:number,w:number,keepProbes=true):Run{
 const n=xs.length,traj:V2[][]=[xs.map(p=>[p[0],p[1]] as V2)],probes:Probe[][]=[],gap:number[]=[]
 let x=xs.map(p=>[p[0],p[1]] as V2)
 for(let k=0;k<STEPS;k++){
  const t=TS[k],tn=TS[k+1],a=alpha(t),s=sigma(t),an=alpha(tn),sn=sigma(tn)
  const row:Probe[]=[];let gsum=0
  x=x.map(p=>{
   let u:V2,cnd:V2,g:V2,h:V2
   if(mode==='cfg'){
    u=eps(p,t,0);cnd=eps(p,t,c)
    g=[cnd[0]-u[0],cnd[1]-u[1]]
    h=[u[0]+w*g[0],u[1]+w*g[1]]
   }else if(mode==='cg'){
    u=eps(p,t,0)
    const q=classify(p,t,c)
    g=[-s*q.grad[0],-s*q.grad[1]]           // the classifier's push, in ε units
    cnd=[u[0]+g[0],u[1]+g[1]]               // what s = 1 would give
    h=[u[0]+w*g[0],u[1]+w*g[1]]
   }else{
    u=eps(p,t,0);cnd=eps(p,t,c)
    g=[cnd[0]*(w-1),cnd[1]*(w-1)]
    h=[w*cnd[0],w*cnd[1]]
   }
   gsum+=Math.hypot(g[0],g[1])
   if(keepProbes)row.push({uncond:u,cond:cnd,guide:g,hat:h})
   const x0:V2=[(p[0]-s*h[0])/a,(p[1]-s*h[1])/a]
   return [an*x0[0]+sn*h[0],an*x0[1]+sn*h[1]] as V2
  })
  probes.push(row);gap.push(gsum/n);traj.push(x)
 }
 return {mode,c,w,traj,probes,landed:x.map(p=>nearestBlob(p)),gap}
}

/** Inpainting by replacement (slide 27, "alternate steps and restore the unmasked part"):
 *  coordinate 0 is known; after every denoising step it is reset to the known value noised to the next level. */
export function inpaint(known:number,n:number,seed:number,c:number,w:number){
 const r=rng(seed),xs=starts(n,seed+1),noise=Array.from({length:n},()=>r.normal())
 let x=xs.map(p=>[p[0],p[1]] as V2)
 const traj:V2[][]=[x]
 for(let k=0;k<STEPS;k++){
  const t=TS[k],tn=TS[k+1],a=alpha(t),s=sigma(t),an=alpha(tn),sn=sigma(tn)
  x=x.map((p,i)=>{
   const u=eps(p,t,0),cn=c?eps(p,t,c):u
   const h:V2=[u[0]+w*(cn[0]-u[0]),u[1]+w*(cn[1]-u[1])]
   const x0:V2=[(p[0]-s*h[0])/a,(p[1]-s*h[1])/a]
   const nx:V2=[an*x0[0]+sn*h[0],an*x0[1]+sn*h[1]]
   nx[0]=an*known+sn*noise[i]
   return nx
  })
  traj.push(x)
 }
 return traj
}

// ------------------------------------------------------------------ exact densities of the 2D world
const blobs=MU.map((m,i)=>({m,c:CLS[i]+1}))
export function logDensity(x:V2,t:number,c:number){
 const a=alpha(t),s=sigma(t),v=a*a*SD*SD+s*s
 let m=-Infinity;const l:number[]=[]
 blobs.forEach(b=>{
  if(c&&b.c!==c){l.push(-Infinity);return}
  const d=(x[0]-a*b.m[0])**2+(x[1]-a*b.m[1])**2
  const v1=-.5*d/v-Math.log(2*Math.PI*v)+Math.log(c?1/3:1/9)
  l.push(v1);m=Math.max(m,v1)
 })
 return m+Math.log(l.reduce((s,v)=>s+Math.exp(v-m),0))
}
/** exact p_t(c | x) for c = 1..3 under equal priors */
export function posterior(x:V2,t=0){
 const L=[1,2,3].map(c=>logDensity(x,t,c)),m=Math.max(...L),e=L.map(v=>Math.exp(v-m)),z=e[0]+e[1]+e[2]
 return e.map(v=>v/z)
}
export function nearestBlob(p:V2){
 let best=0,bd=Infinity
 MU.forEach((m,i)=>{const d=(p[0]-m[0])**2+(p[1]-m[1])**2;if(d<bd){bd=d;best=i}})
 return best
}
export type Stats={n:number,on:number,blobs:number[],share:number[],spread:number,offRing:number}
export function stats(xs:V2[],c:number):Stats{
 const cnt=Array(9).fill(0);let on=0,off=0
 const ok:V2[]=[]
 for(const p of xs){
  cnt[nearestBlob(p)]++
  const q=posterior(p,0)
  if(q.indexOf(Math.max(...q))===c-1){on++;ok.push(p)}
  off+=Math.abs(Math.hypot(p[0],p[1])-R)
 }
 const mine=cnt.slice((c-1)*3,(c-1)*3+3),tot=mine.reduce((a,b)=>a+b,0)||1
 const mx=ok.reduce((s,p)=>s+p[0],0)/(ok.length||1),my=ok.reduce((s,p)=>s+p[1],0)/(ok.length||1)
 const spread=ok.length?Math.sqrt(ok.reduce((s,p)=>s+(p[0]-mx)**2+(p[1]-my)**2,0)/ok.length):0
 return {n:xs.length,on:on/xs.length,blobs:cnt,share:mine.map(v=>v/tot),spread,offRing:off/xs.length}
}

/** "An almost good idea" (slides 10–12): gradient ascent on log p_0(c | x) with the classifier alone. */
export function ascent(start:V2,c:number,iters=300,lr=.05){
 const path:V2[]=[[start[0],start[1]]],prob:number[]=[],logp:number[]=[]
 let x:V2=[start[0],start[1]]
 for(let i=0;i<=iters;i++){
  const q=classify(x,0,c)
  prob.push(q.p[c-1]);logp.push(logDensity(x,0,0))
  if(i===iters)break
  x=[x[0]+lr*q.grad[0],x[1]+lr*q.grad[1]];path.push(x)
 }
 return {path,prob,logp}
}

// ------------------------------------------------------------------ the two-token autoregressive model
export const AR=M.ar
const L1=M.ar.L1 as number[][], L2=M.ar.L2 as number[][][]
export function softmax(z:number[]){const m=Math.max(...z.filter(Number.isFinite));const e=z.map(v=>Number.isFinite(v)?Math.exp(v-m):0);const s=e.reduce((a,b)=>a+b,0);return e.map(v=>v/s)}
export type Shape={c:number,w:number,temp:number,k:number,p:number}
/** Token-1 (angle bin) distribution with guidance on logits, temperature, top-k, then top-p (nucleus). */
export function shape(logitsU:number[],logitsC:number[],s:Shape){
 const raw=softmax(logitsC)
 const guided=logitsU.map((u,i)=>u+s.w*(logitsC[i]-u))
 const tempered=guided.map(v=>v/Math.max(1e-6,s.temp))
 let probs=softmax(tempered)
 const order=probs.map((v,i)=>i).sort((a,b)=>probs[b]-probs[a])
 const keep=new Set(order.slice(0,Math.max(1,Math.min(s.k,probs.length))))
 // nucleus: the smallest set (in order) whose mass reaches p
 let mass=0;const nucleus=new Set<number>()
 const kept=order.filter(i=>keep.has(i)),z=kept.reduce((a,i)=>a+probs[i],0)
 for(const i of kept){nucleus.add(i);mass+=probs[i]/z;if(mass>=s.p-1e-12)break}
 const final=probs.map((v,i)=>nucleus.has(i)?v:0),tot=final.reduce((a,b)=>a+b,0)
 return {raw,guided:softmax(guided),tempered:probs,final:final.map(v=>v/tot),kept:nucleus}
}
export function token1(s:Shape){return shape(L1[0],L1[s.c],s)}
export function token2(a:number,s:Shape){return shape(L2[0][a],L2[s.c][a],s)}
export function draw(probs:number[],u:number){let acc=0;for(let i=0;i<probs.length;i++){acc+=probs[i];if(u<acc)return i}return probs.length-1}
/** Joint probability of (angle bin, radius bin) under per-token shaping, and under the same shaping of the joint. */
export function jointCompare(s:Shape){
 const t1=token1(s).final
 const seq=t1.map((p,a)=>token2(a,s).final.map(q=>p*q))
 // guidance/temperature applied once to the joint table: p(x)^(1-w) p(x|c)^w, then ^(1/T)
 const pj=(c:number)=>softmax(L1[c]).map((p,a)=>softmax(L2[c][a]).map(q=>p*q))
 const U=pj(0),C=pj(s.c)
 const lj=U.map((r,a)=>r.map((u,b)=>((1-s.w)*Math.log(u)+s.w*Math.log(C[a][b]))/Math.max(1e-6,s.temp)))
 const flat=softmax(lj.flat())
 const joint=U.map((r,a)=>r.map((_,b)=>flat[a*AR.NR+b]))
 return {seq,joint}
}
export const binAngle=(a:number)=>(a+.5)*2*Math.PI/AR.NA
export const binRadius=(r:number)=>AR.rlo+(r+.5)*(AR.rhi-AR.rlo)/AR.NR

export const fmt=(v:number,d=2)=>{const s=v.toFixed(d);return (s.startsWith('-')&&+s===0?s.slice(1):s).replace('-','−')}
export const sweep=M.sweep
export const training=M.training
export const reference=M.reference
export const ascentRef=M.ascent as V2[]
