// Pure numerics: the garden, seeded noise, and the three trained models run forward in TypeScript.
// Every function here is checked against torch by sim/check.ts.
import ganData from '../data/gan.json' with {type:'json'}
import vaeData from '../data/vae.json' with {type:'json'}
import dfData from '../data/diffusion.json' with {type:'json'}

export type Layer={W:number[][],b:number[]}
export type V2=[number,number]

// ------------------------------------------------------------------ seeded noise
export function rng(seed:number){
  let s=seed>>>0||1
  const u=()=>{s+=0x6D2B79F5;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
  let spare:number|undefined
  const n=()=>{
    if(spare!==undefined){const v=spare;spare=undefined;return v}
    let a=0;while(a<=1e-12)a=u()
    const b=u(),m=Math.sqrt(-2*Math.log(a))
    spare=m*Math.sin(2*Math.PI*b);return m*Math.cos(2*Math.PI*b)
  }
  return {u,n}
}

// ------------------------------------------------------------------ the garden (same recipe as sim/common.py)
export const K=8
export const CENTRES:V2[]=Array.from({length:K},(_,k)=>[1.7*Math.cos(k*Math.PI/4),1.7*Math.sin(k*Math.PI/4)])
const SR=.33,ST=.108
const COV=Array.from({length:K},(_,k)=>{
  const c=Math.cos(k*Math.PI/4),s=Math.sin(k*Math.PI/4)
  // SR² u uᵀ + ST² p pᵀ with u = (c, s), p = (−s, c)
  return [SR*SR*c*c+ST*ST*s*s,(SR*SR-ST*ST)*c*s,SR*SR*s*s+ST*ST*c*c] as [number,number,number]
})
/** log density of the garden pushed through the diffusion kernel with retained signal a (a = 1: the data). */
export function logq(x:number,y:number,a=1,weights?:number[]){
  const w=weights??Array(K).fill(1/K),tot=w.reduce((p,q)=>p+q,0)
  let m=-Infinity
  const parts=CENTRES.map(([cx,cy],k)=>{
    const sa=Math.sqrt(a),[sxx,sxy,syy]=COV[k]
    const A=a*sxx+1-a,B=a*sxy,C=a*syy+1-a,det=A*C-B*B
    const dx=x-sa*cx,dy=y-sa*cy
    const q=(C*dx*dx-2*B*dx*dy+A*dy*dy)/det
    const v=Math.log(w[k]/tot)-.5*q-.5*Math.log(det)-Math.log(2*Math.PI)
    if(v>m)m=v
    return v
  })
  return m+Math.log(parts.reduce((s,v)=>s+Math.exp(v-m),0))
}
export function sample(n:number,seed:number,weights?:number[]):{x:V2[],k:number[]}{
  const r=rng(seed),w=weights??Array(K).fill(1),tot=w.reduce((p,q)=>p+q,0)
  const x:V2[]=[],ks:number[]=[]
  for(let i=0;i<n;i++){
    let u=r.u()*tot,k=0
    while(k<K-1&&u>w[k]){u-=w[k];k++}
    const c=Math.cos(k*Math.PI/4),s=Math.sin(k*Math.PI/4),a=r.n()*SR,b=r.n()*ST
    x.push([CENTRES[k][0]+a*c-b*s,CENTRES[k][1]+a*s+b*c]);ks.push(k)
  }
  return {x,k:ks}
}
export const sector=([x,y]:V2)=>{let best=0,v=-Infinity;CENTRES.forEach(([a,b],k)=>{const d=a*x+b*y;if(d>v){v=d;best=k}});return best}
export function counts(xs:V2[]){const c=Array(K).fill(0);for(const p of xs)c[sector(p)]++;return c}
export const meanLog=(xs:V2[])=>xs.reduce((s,[x,y])=>s+logq(x,y),0)/Math.max(1,xs.length)

// ------------------------------------------------------------------ a dense layer stack
type Act='leaky'|'relu'|'silu'
const act=(a:Act,v:number)=>a==='leaky'?(v>0?v:.2*v):a==='relu'?Math.max(0,v):v/(1+Math.exp(-v))
/** Forward pass; returns every layer's output (the last one has no activation). */
export function forward(layers:Layer[],input:ArrayLike<number>,a:Act):Float64Array[]{
  const out:Float64Array[]=[Float64Array.from(input)]
  let h=out[0]
  layers.forEach((L,j)=>{
    const o=new Float64Array(L.b.length)
    for(let i=0;i<o.length;i++){
      const w=L.W[i];let s=L.b[i]
      for(let k=0;k<h.length;k++)s+=w[k]*h[k]
      o[i]=j<layers.length-1?act(a,s):s
    }
    out.push(o);h=o
  })
  return out
}
const sig=(v:number)=>1/(1+Math.exp(-v))

// ------------------------------------------------------------------ GAN
export type Ckpt={it:number,G:Layer[],D:Layer[],counts:number[],dreal:number,dfake:number,v:number,js:number,c:number,ll:number}
export const GAN=ganData as unknown as {real:V2[],stale_at:number,runs:{fair:Ckpt[],stale:Ckpt[],detective:Ckpt[]},ref:{z:V2[],Gz:V2[],x:V2[],Dx:number[]}}
export const gen=(c:Ckpt,z:V2)=>{const o=forward(c.G,z,'leaky');return [o[3][0],o[3][1]] as V2}
export const genLayers=(c:Ckpt,z:V2)=>forward(c.G,z,'leaky')
export const disc=(c:Ckpt,x:V2)=>sig(forward(c.D,x,'leaky')[3][0])
export const discLayers=(c:Ckpt,x:V2)=>forward(c.D,x,'leaky')

// ------------------------------------------------------------------ autoencoder / VAE
export type VaeModel={beta:number,rec:number,kl:number,sharp:number,spread:number,enc:Layer[],dec:Layer[]}
export const VAE=vaeData as unknown as {size:number,test:number[][],testk:number[],models:VaeModel[],ref:{h:number[][],dec:number[][]}[]}
export function encode(m:VaeModel,x:ArrayLike<number>){
  const o=forward(m.enc,x,'relu'),h=o[3]
  return {layers:o,mu:[h[0],h[1]] as V2,sd:[Math.exp(.5*h[2]),Math.exp(.5*h[3])] as V2,logvar:[h[2],h[3]] as V2}
}
export function decode(m:VaeModel,z:V2){
  const o=forward(m.dec,z,'relu'),last=o[3]
  const img=new Float64Array(last.length);for(let i=0;i<img.length;i++)img[i]=sig(last[i])
  return {layers:o,img}
}
/** KL(N(mu, sd²) || N(0, I)) for a 2-d diagonal Gaussian */
export const kl=(mu:V2,lv:V2)=>-.5*[0,1].reduce((s,i)=>s+1+lv[i]-mu[i]*mu[i]-Math.exp(lv[i]),0)
export function bce(x:ArrayLike<number>,y:ArrayLike<number>){
  let s=0
  for(let i=0;i<x.length;i++){const p=Math.min(1-1e-7,Math.max(1e-7,y[i]));s-=x[i]*Math.log(p)+(1-x[i])*Math.log(1-p)}
  return s
}

// ------------------------------------------------------------------ diffusion
export const DF=dfData as unknown as {T:number,beta:number[],embed:number,hidden:number,W:Layer[],losses:number[],results:Record<string,{ll:number,counts:number[]}>,
  ref:{z:V2[],t:number[],eps:V2[],zT:V2[],noise:V2[][],path:V2[][],ddim10:V2[]}}
export const T=DF.T
export const BETA=DF.beta
export const ALPHA=(()=>{const a=[1];for(let t=1;t<=T;t++)a.push(a[t-1]*(1-BETA[t]));return a})()
export function embed(t:number){
  const E=DF.embed,h=E/2,o=new Float64Array(E)
  for(let i=0;i<h;i++){const f=Math.exp(-Math.log(1000)*i/h);o[i]=Math.sin(t*f);o[h+i]=Math.cos(t*f)}
  return o
}
// Flattened weights for the hot loop of the sampler.
const NET=DF.W.map(L=>({w:Float64Array.from(L.W.flat()),b:Float64Array.from(L.b),o:L.b.length,i:L.W[0].length}))
const EMB=Array.from({length:T+1},(_,t)=>embed(t))
const buf=[new Float64Array(64),new Float64Array(64),new Float64Array(64),new Float64Array(64)]
/** ε̂ = g[z_t, t]: the noise the network thinks was mixed in. */
export function epsHat(z:V2,t:number):V2{
  const inp=buf[0],e=EMB[t]
  inp[0]=z[0];inp[1]=z[1];for(let i=0;i<e.length;i++)inp[2+i]=e[i]
  let h=inp,n=2+e.length
  for(let j=0;j<NET.length;j++){
    const L=NET[j],o=j===NET.length-1?buf[3]:buf[1+(j%2)]
    for(let r=0;r<L.o;r++){
      let s=L.b[r];const off=r*L.i
      for(let k=0;k<n;k++)s+=L.w[off+k]*h[k]
      o[r]=j<NET.length-1?s/(1+Math.exp(-s)):s
    }
    h=o;n=L.o
  }
  return [h[0],h[1]]
}
export const epsLayers=(z:V2,t:number)=>forward(DF.W,[z[0],z[1],...embed(t)],'silu')
/** Closed-form forward kernel q(z_t | x) = N(√α_t x, (1 − α_t) I), with the given standard normal draw. */
export const kernel=(x:V2,t:number,e:V2):V2=>{const a=ALPHA[t];return [Math.sqrt(a)*x[0]+Math.sqrt(1-a)*e[0],Math.sqrt(a)*x[1]+Math.sqrt(1-a)*e[1]]}
/** One forward step z_t = √(1 − β_t) z_{t−1} + √β_t ε_t */
export const stepForward=(z:V2,t:number,e:V2):V2=>{const b=BETA[t];return [Math.sqrt(1-b)*z[0]+Math.sqrt(b)*e[0],Math.sqrt(1-b)*z[1]+Math.sqrt(b)*e[1]]}
/** Mean of the learned reverse step (UDL eq. 18.35 / Algorithm 18.2) */
export function reverseMean(z:V2,t:number,e=epsHat(z,t)):V2{
  const b=BETA[t],a=ALPHA[t],k=b/Math.sqrt(1-a),s=1/Math.sqrt(1-b)
  return [(z[0]-k*e[0])*s,(z[1]-k*e[1])*s]
}
/** The network's guess at the clean point, x̂ = (z_t − √(1 − α_t) ε̂) / √α_t */
export const cleanGuess=(z:V2,t:number,e:V2):V2=>{const a=ALPHA[t];return [(z[0]-Math.sqrt(1-a)*e[0])/Math.sqrt(a),(z[1]-Math.sqrt(1-a)*e[1])/Math.sqrt(a)]}
export type Sampler={name:string,steps:number,kind:'ancestral'|'ddim'}
export const SAMPLERS:Sampler[]=[
  {name:'Ancestral · 100 steps (Alg. 18.2)',steps:100,kind:'ancestral'},
  {name:'DDIM · 50 steps',steps:50,kind:'ddim'},
  {name:'DDIM · 20 steps',steps:20,kind:'ddim'},
  {name:'DDIM · 10 steps',steps:10,kind:'ddim'},
  {name:'DDIM · 5 steps',steps:5,kind:'ddim'},
  {name:'DDIM · 2 steps',steps:2,kind:'ddim'},
  {name:'One jump · 1 step',steps:1,kind:'ddim'}
]
export function schedule(s:Sampler){
  if(s.kind==='ancestral')return Array.from({length:T+1},(_,i)=>T-i)
  const ts=[...new Set(Array.from({length:s.steps+1},(_,i)=>Math.round(T-i*T/s.steps)))]
  return ts
}
/** Run the reverse process from zT. Returns the state at every time in the schedule (index 0 = z_T). */
export function reverse(zT:V2[],s:Sampler,noise:(i:number,t:number)=>V2):{times:number[],states:V2[][]}{
  const times=schedule(s),states:V2[][]=[zT.map(p=>[p[0],p[1]] as V2)]
  let cur=states[0]
  for(let j=0;j<times.length-1;j++){
    const t=times[j],u=times[j+1]
    cur=cur.map((z,i)=>{
      const e=epsHat(z,t)
      if(s.kind==='ancestral'){
        const m=reverseMean(z,t,e)
        if(t===1)return m
        const n=noise(i,t),sd=Math.sqrt(BETA[t])
        return [m[0]+sd*n[0],m[1]+sd*n[1]] as V2
      }
      const x0=cleanGuess(z,t,e),au=Math.sqrt(ALPHA[u]),bu=Math.sqrt(1-ALPHA[u])
      return [au*x0[0]+bu*e[0],au*x0[1]+bu*e[1]] as V2
    })
    states.push(cur)
  }
  return {times,states}
}
