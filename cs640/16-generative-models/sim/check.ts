// The TypeScript forward passes against torch. Run from maps/: node cs640/16-generative-models/sim/check.ts
import {GAN,gen,disc,VAE,encode,decode,DF,epsHat,reverse,SAMPLERS,ALPHA,BETA,T,logq,sample,counts,meanLog,kernel,stepForward,rng,type V2} from '../src/nets.ts'
let n=0
function close(a:number,b:number,tol:number,what:string){
  if(!(Math.abs(a-b)<=tol))throw Error(what+': '+a+' vs '+b)
  n++
}
// GAN at the last fair checkpoint
const last=GAN.runs.fair.at(-1)!
GAN.ref.z.forEach((z,i)=>{const g=gen(last,z);close(g[0],GAN.ref.Gz[i][0],2e-4,'G x');close(g[1],GAN.ref.Gz[i][1],2e-4,'G y')})
GAN.ref.x.forEach((x,i)=>close(disc(last,x),GAN.ref.Dx[i],2e-4,'D'))
// the optimal-discriminator identity on any two discrete distributions (Goodfellow Thm 1)
{
  const r=rng(5),p=Array.from({length:20},()=>r.u()+.01),q=Array.from({length:20},()=>r.u()+.01)
  const sp=p.reduce((a,b)=>a+b),sq=q.reduce((a,b)=>a+b)
  const P=p.map(v=>v/sp),Q=q.map(v=>v/sq)
  let v=0,js=0
  for(let i=0;i<20;i++){const d=P[i]/(P[i]+Q[i]),m=(P[i]+Q[i])/2;v+=P[i]*Math.log(d)+Q[i]*Math.log(1-d);js+=.5*P[i]*Math.log(P[i]/m)+.5*Q[i]*Math.log(Q[i]/m)}
  close(v,-Math.log(4)+2*js,1e-12,'C(G) = −log 4 + 2 JSD')
}
// every checkpoint's metrics obey the same identity
for(const run of Object.values(GAN.runs))for(const c of run)close(c.c,-Math.log(4)+2*c.js,1e-6,'checkpoint identity '+c.it)
// VAE encoders and decoders
VAE.models.forEach((m,j)=>{
  for(let i=0;i<3;i++){
    const e=encode(m,VAE.test[i])
    close(e.mu[0],VAE.ref[j].h[i][0],2e-3,'mu');close(e.mu[1],VAE.ref[j].h[i][1],2e-3,'mu')
    close(e.logvar[0],VAE.ref[j].h[i][2],2e-3,'logvar')
  }
  ;([[0,0],[1,-1],[-2,.5]] as V2[]).forEach((z,i)=>{
    const d=decode(m,z).img
    VAE.ref[j].dec[i].forEach((v,k)=>close(d[k*17],v,2e-4,'decoder pixel'))
  })
})
// diffusion: ε̂, one ancestral run with torch's noise, one DDIM run
DF.ref.z.forEach((z,i)=>{const e=epsHat(z,DF.ref.t[i]);close(e[0],DF.ref.eps[i][0],2e-4,'eps');close(e[1],DF.ref.eps[i][1],2e-4,'eps')})
const anc=reverse(DF.ref.zT,SAMPLERS[0],(i,t)=>DF.ref.noise[t][i])
anc.states.forEach((s,j)=>s.forEach((p,i)=>{close(p[0],DF.ref.path[j][i][0],5e-3,'ancestral path');close(p[1],DF.ref.path[j][i][1],5e-3,'ancestral path')}))
const dd=reverse(DF.ref.zT,SAMPLERS[3],()=>[0,0])
dd.states.at(-1)!.forEach((p,i)=>{close(p[0],DF.ref.ddim10[i][0],2e-3,'ddim10');close(p[1],DF.ref.ddim10[i][1],2e-3,'ddim10')})
// schedule bookkeeping
close(ALPHA[0],1,0,'alpha_0');close(ALPHA[T],DF.beta.slice(1).reduce((a,b)=>a*(1-b),1),1e-12,'alpha_T')
close(BETA.length,T+1,0,'beta length')
// the closed-form kernel matches iterating the one-step update (variance check by simulation)
{
  const r=rng(9),N=20000,x:V2=[1.7,0]
  let s1=0,s2=0,k1=0,k2=0
  for(let i=0;i<N;i++){
    let z:V2=[...x]
    for(let t=1;t<=40;t++)z=stepForward(z,t,[r.n(),r.n()])
    const k=kernel(x,40,[r.n(),r.n()])
    s1+=z[0];s2+=z[0]*z[0];k1+=k[0];k2+=k[0]*k[0]
  }
  close(s1/N,k1/N,.03,'kernel mean');close(s2/N-(s1/N)**2,k2/N-(k1/N)**2,.03,'kernel variance')
  close(k1/N,Math.sqrt(ALPHA[40])*1.7,.03,'kernel mean is √α x')
}
// the garden: sampled points really come from the density, the TS density integrates to one
{
  const {x}=sample(20000,3),c=counts(x)
  for(const v of c)close(v/20000,1/8,.012,'petal share')
  close(meanLog(x),DF.results.data.ll,.03,'mean log p of data (TS sampler vs Python)')
  let s=0;const h=.05
  for(let i=-80;i<80;i++)for(let j=-80;j<80;j++)s+=Math.exp(logq((i+.5)*h,(j+.5)*h))*h*h
  close(s,1,2e-3,'density integrates to 1')
  let s2=0
  for(let i=-120;i<120;i++)for(let j=-120;j<120;j++)s2+=Math.exp(logq((i+.5)*h,(j+.5)*h,ALPHA[50]))*h*h
  close(s2,1,2e-3,'marginal q(z_50) integrates to 1')
}
console.log(n+' checks passed')
