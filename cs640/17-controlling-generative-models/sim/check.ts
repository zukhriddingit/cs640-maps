// The live TypeScript model against the torch-trained reference. Run from maps/:
//   node cs640/17-controlling-generative-models/sim/check.ts
import {eps,classify,run,stats,ascent,logDensity,posterior,token1,token2,jointCompare,softmax,AR,reference,ascentRef,sweep,starts,MU,type V2} from '../src/model.ts'
let count=0
function close(a:number,b:number,what:string,tol:number){
 if(!(Math.abs(a-b)<=tol))throw Error(what+': '+a+' vs '+b)
 count++
}
const ref=reference as unknown as {xT:V2[],runs:Record<string,V2[][]>,probe:{x:V2[],t:number,eps:V2[][],clf:[number[],V2[]][]}}
// 1. one forward pass of ε_θ for every condition, and the classifier's log-probability and input gradient
ref.probe.x.forEach((x,i)=>{
 for(let c=0;c<4;c++){const e=eps(x,ref.probe.t,c);close(e[0],ref.probe.eps[c][i][0],'eps c'+c,2e-5);close(e[1],ref.probe.eps[c][i][1],'eps c'+c,2e-5)}
 for(let c=1;c<=3;c++){
  const q=classify(x,ref.probe.t,c)
  close(q.logp,ref.probe.clf[c-1][0][i],'log p(c|x)',2e-5)
  close(q.grad[0],ref.probe.clf[c-1][1][i][0],'grad log p(c|x)',2e-5);close(q.grad[1],ref.probe.clf[c-1][1][i][1],'grad',2e-5)
 }
})
// 2. whole guided DDIM trajectories (40 steps, 24 starts) for CFG and classifier guidance
for(const [key,traj] of Object.entries(ref.runs)){
 const [mode,c,w]=key.split('|')
 const r=run(ref.xT,mode as 'cfg'|'cg',+c,+w)
 traj.forEach((row,k)=>row.forEach((p,i)=>{close(r.traj[k][i][0],p[0],key+' step '+k,2e-4);close(r.traj[k][i][1],p[1],key+' step '+k,2e-4)}))
}
// 3. CFG identities on real probes: w = 0 gives ε_u, w = 1 gives ε_c, and ε̂ − ε_u = w (ε_c − ε_u)
const xs=starts(32,7)
for(const w of [0,1,2.5]){
 const r=run(xs,'cfg',2,w)
 r.probes.forEach(row=>row.forEach(p=>{
  close(p.hat[0]-p.uncond[0],w*(p.cond[0]-p.uncond[0]),'cfg combination',1e-12)
  if(w===0)close(p.hat[1],p.uncond[1],'w=0 is unconditional',1e-12)
  if(w===1)close(p.hat[1],p.cond[1],'w=1 is conditional',1e-12)
  // barycentric form (Dieleman): (1 − w) ε_u + w ε_c
  close(p.hat[0],(1-w)*p.uncond[0]+w*p.cond[0],'barycentric',1e-12)
 }))
}
// 4. Bayes on the exact density: ∇log p(x|c) = ∇log p(x) + ∇log p(c|x), numerically
for(const x of [[.3,1.9],[-1.6,-.8],[2.4,.1]] as V2[]){
 const h=1e-5,t=.35
 const g=(f:(z:V2)=>number)=>[(f([x[0]+h,x[1]])-f([x[0]-h,x[1]]))/(2*h),(f([x[0],x[1]+h])-f([x[0],x[1]-h]))/(2*h)]
 const gc=g(z=>logDensity(z,t,2)),gu=g(z=>logDensity(z,t,0)),gp=g(z=>Math.log(posterior(z,t)[1]))
 close(gc[0],gu[0]+gp[0],'Bayes x',1e-5);close(gc[1],gu[1]+gp[1],'Bayes y',1e-5)
}
// 5. classifier ascent (slides 10–12) matches the Python run
const a=ascent(ascentRef[0],1)
a.path.forEach((p,i)=>{close(p[0],ascentRef[i][0],'ascent',1e-3);close(p[1],ascentRef[i][1],'ascent',1e-3)})
// 6. AR model: distributions sum to one; temperature 1, w 1, no truncation = the model's conditional
for(let c=1;c<=3;c++){
 const s={c,w:1,temp:1,k:AR.NA,p:1}
 const d=token1(s)
 close(d.final.reduce((x,y)=>x+y,0),1,'token 1 sums to 1',1e-12)
 d.final.forEach((v,i)=>close(v,softmax((AR.L1 as number[][])[c])[i],'plain sampling = model',1e-12))
 const t2=token2(5,{...s,temp:.5,k:3,p:.8});close(t2.final.reduce((x,y)=>x+y,0),1,'token 2 sums to 1',1e-12)
 // top-k keeps k; top-p keeps the smallest prefix reaching p
 const k=token1({...s,k:4});close(k.kept.size,4,'top-k',0)
 const n=token1({...s,p:.5});const kept=[...n.kept].map(i=>n.tempered[i]);close(Math.min(...kept)>=Math.max(...n.tempered.filter((_,i)=>!n.kept.has(i)))?1:0,1,'nucleus keeps the top',0)
 const pre=kept.reduce((x,y)=>x+y,0)-Math.min(...kept);if(!(pre<.5))throw Error('nucleus not minimal');count++
 // per-token guidance equals joint guidance at w = 1 and T = 1, and differs at w = 3 (Dieleman)
 const one=jointCompare(s),three=jointCompare({...s,w:3})
 let d1=0,d3=0
 one.seq.forEach((r,i)=>r.forEach((v,j)=>{d1=Math.max(d1,Math.abs(v-one.joint[i][j]));d3=Math.max(d3,Math.abs(three.seq[i][j]-three.joint[i][j]))}))
 close(d1,0,'w=1: per-token = joint',1e-9)
 if(!(d3>1e-3))throw Error('w=3 should differ');count++
}
// 7. stats on Python's own sweep samples are not exported; compare live stats with the sweep at w = 1 loosely
const live=stats(run(starts(400,17),'cfg',1,1,false).traj[40],1)
const py=(sweep.stats as Record<string,{on:number}>)['cfg|1|1']
close(live.on,py.on,'on-target at w=1 (400 vs 1,024 samples)',.04)
console.log(count,'checks passed. Live on-target at w = 1:',live.on.toFixed(3),'(torch sweep',py.on.toFixed(3)+'); blobs',MU.length)
