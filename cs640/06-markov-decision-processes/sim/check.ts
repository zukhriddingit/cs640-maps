// Live TypeScript model against the Python reference. Run from maps/:
//   node cs640/06-markov-decision-processes/sim/check.ts
import {readFileSync} from 'node:fs'
import {initialMDP,induced,evaluate,wake,monteCarlo,runningMean,history,returnsOf,qFrom,league,robotSolve,n} from '../src/model.ts'
const D=JSON.parse(readFileSync(new URL('../data/reference.json',import.meta.url),'utf8'))
let count=0
function close(a:number,b:number,what:string,tol=1e-9){
 if(!(Math.abs(a-b)<=tol))throw Error(what+': '+a+' ≠ '+b)
 count++
}
function closeAll(a:number[],b:number[],what:string,tol=1e-9){a.forEach((x,i)=>close(x,b[i],what+'['+i+']',tol))}
const m=initialMDP()
const {P,R}=induced(m)
const v=evaluate(P,R,m.gamma)!
closeAll(v,D.mrp.v,'MRP value (I-γP)^-1 R')
for(let s=0;s<n;s++){
 const w=wake(P,R,m.gamma,s)
 w.mass.forEach((row,k)=>closeAll(row,D.mrp.mass[s][k],'mass s'+s+' k'+k,1e-12))
 closeAll(w.partial,D.mrp.partial[s],'partial sums s'+s,1e-12)
 // Bellman equation for the MRP (slide 20)
 close(v[s],R[s]+m.gamma*P[s].reduce((t,p,j)=>t+p*v[j],0),'Bellman s'+s)
}
const mc=monteCarlo(m,D.mc.episodes,D.mc.seed)
close(mc.H,D.mc.horizon,'horizon')
closeAll(mc.stats.map(x=>x.mean),D.mc.means,'MC means (identical seeded run)',1e-9)
closeAll(mc.stats.map(x=>x.sd),D.mc.sd,'MC sd',1e-9)
for(const [c,vals] of Object.entries(D.mc.checkpoints) as [string,number[]][])
 closeAll(mc.returns.map(r=>runningMean(r)[+c-1]),vals,'running mean at '+c,1e-9)
const u={...m,pi:[.5,.5,.5]},iu=induced(u),vu=evaluate(iu.P,iu.R,u.gamma)!
closeAll(vu,D.uniform.v,'uniform policy v')
qFrom(u,vu).forEach((row,a)=>closeAll(row,D.uniform.q[a],'uniform q a'+a))
const L=league(m)!
for(const r of L.rows)closeAll(r.v,D.league[r.code],'policy '+r.code)
closeAll(L.vstar,D.vstar,'v*')
L.qstar.forEach((row,a)=>closeAll(row,D.qstar[a],'q* a'+a))
if(JSON.stringify(L.best)!==JSON.stringify(D.best))throw Error('best policy')
for(const [name,mom] of [['markov',0],['momentum',.6]] as const){
 const h=history(P,mom,40000,6406)
 h.single.forEach((row,i)=>closeAll(row,D.history[name].single[i],'history '+name))
 h.pair.forEach((row,i)=>closeAll(row,D.history[name].pair[i],'history pair '+name))
}
closeAll(returnsOf([-1,2,6,3,2],.5),D.returns.ex38,'Ex 3.8')
const rb=robotSolve({alpha:.7,beta:.4,rs:2,rw:.5,gamma:.8})
closeAll(rb.v,D.robot.v,'robot v*')
for(const [k,x] of Object.entries(D.robot.q) as [string,number][])close(rb.q[({'0s':'hs','0w':'hw','1s':'ls','1w':'lw','1re':'lre'} as Record<string,keyof typeof rb.q>)[k]],x,'robot q '+k)
console.log(count+' checks passed')
