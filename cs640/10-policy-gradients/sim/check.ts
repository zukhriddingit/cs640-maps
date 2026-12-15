// Checks the live TypeScript model against the Python reference and against the chapter's equations.
// Run from maps/:  node cs640/10-policy-gradients/sim/check.ts
import {readFileSync} from 'node:fs'
import {exact,Jp,theorem,dJdu,P_BEST,J_BEST,estimates,stats,learn,curve,sig,reinforceRows,episode,rng,softmax,JG,gaussRun,maxBias,dqn,Q_STAR,METHODS} from '../src/model.ts'
const ref=JSON.parse(readFileSync(new URL('../data/reference.json',import.meta.url),'utf8'))
let bad=0,n=0
const ok=(c:boolean,msg:string)=>{n++;if(!c){bad++;console.log('FAIL',msg)}}
const near=(a:number,b:number,tol:number,msg:string)=>ok(Math.abs(a-b)<=tol,msg+' '+a+' vs '+b)
// exact corridor
for(const p of [.03,.05,.2,P_BEST,.7,.95,.98]){
  const e=exact(p)
  near(e.J,Jp(p),1e-9,'J closed form p='+p)
  near(e.eta.reduce((a,b)=>a+b,0),-e.J,1e-9,'visits sum to episode length p='+p)
  const t=theorem(p)
  near(t.grad,dJdu(p),1e-5*Math.max(1,Math.abs(t.grad)),'policy gradient theorem p='+p)
  for(let s=0;s<3;s++)near(e.v[s],p*e.q[s][1]+(1-p)*e.q[s][0],1e-9,'v = Σ π q, s='+s)
}
near(J_BEST,ref.corridor.Jbest,1e-9,'J*');near(Jp(.05),ref.corridor.J05,1e-9,'J(.05)');near(Jp(.95),ref.corridor.J95,1e-9,'J(.95)')
for(const r of ref.theorem){const t=theorem(r.p);near(t.grad,r.grad,1e-8,'theorem vs python p='+r.p);r.eta.forEach((h:number,i:number)=>near(t.e.eta[i],h,1e-8,'eta'))}
// estimators: unbiased ones agree with the theorem; the blind critic does not
for(const r of ref.estimators){
  const e=exact(r.p),est=estimates(r.p,40000,e.v[0],11)
  const g=theorem(r.p).grad
  for(const [k,x] of [['reinforce',est.reinforce],['baseline',est.baseline],['critic',est.critic]] as const){
    const st=stats(x);near(st.mean,g,4.5*st.sd/Math.sqrt(x.length),k+' unbiased p='+r.p)
  }
  const sb=stats(est.blind);ok(Math.abs(sb.mean-g)>10*sb.sd/Math.sqrt(40000),'blind critic biased p='+r.p)
  ok(stats(est.baseline).sd<stats(est.reinforce).sd&&stats(est.critic).sd<stats(est.baseline).sd,'variance ordering p='+r.p)
  r.sd.forEach((sd:number,i:number)=>near(stats([est.reinforce,est.baseline,est.critic,est.blind][i]).sd,sd,.12*sd+.05,'sd vs python '+i+' p='+r.p))
}
// learning runs: statistically like the Python reference (independent random streams)
for(const m of METHODS){
  const us=learn(m.id,7,40,1000),c=curve(us,40,1000)
  const last=c.slice(-100).reduce((a,b)=>a+b,0)/100
  const want=ref.runs[m.id]
  console.log(m.id.padEnd(8),'first',c[0].toFixed(2),'episode 100',c[99].toFixed(2),'(py '+want.at100.toFixed(2)+')','last 100',last.toFixed(2),'(py '+want.last100.toFixed(2)+')')
  near(c[0],want.first,1e-6,'start '+m.id)
  if(m.id!=='acBlind')near(last,want.last100,Math.max(.6,Math.abs(want.last100)*.05),'last 100 '+m.id)
  else ok(last<-100,'blind critic falls off the cliff')
}
// one REINFORCE update by hand equals the sum of the boxed loop's increments
{
  const r=rng(5),theta:[number,number]=[0,Math.log(19)],tr=episode(sig(theta[0]-theta[1]),r)
  const {rows,after}=reinforceRows(theta,tr,2**-7)
  let a=theta[0],b=theta[1];for(const x of rows){a+=x.inc[0];b+=x.inc[1]}
  near(after[0],a,1e-12,'update θR');near(after[1],b,1e-12,'update θL')
  near(softmax(theta)[0],.05,1e-12,'softmax of (0, ln 19)')
  for(const x of rows)near(x.inc[0],-x.inc[1],1e-12,'increments opposite')
}
// Gaussian: Monte Carlo J agrees with closed form
{
  const r=rng(9);let m=0;const N=200000
  for(let i=0;i<N;i++){const a=.5+Math.exp(-.5)*r.normal();m+=Math.exp(-((a-1.5)**2)/(2*.36))}
  near(m/N,JG(.5,Math.exp(-.5)),4e-3,'Gaussian J')
  const ex=gaussRun(-1,0,'exp',600,.05),last=ex[ex.length-1]
  ok(ex.every(x=>x.ok),'exp parameterisation never invalid');ok(JG(last.mu,last.sigma)>.8,'exp run climbs J='+JG(last.mu,last.sigma).toFixed(3))
  const di=gaussRun(-1,1,'direct',600,.05);ok(di.some(x=>!x.ok),'direct σ eventually leaves the valid region at α = .05 (step '+di.length+')')
  console.log('gauss exp end μ',last.mu.toFixed(3),'σ',last.sigma.toFixed(3),'J',JG(last.mu,last.sigma).toFixed(3),'· direct fails at step',di.length)
}
// maximization bias
{
  const m=maxBias(ref.maxbias.K,ref.maxbias.n,100000)
  near(stats(m.single).mean,ref.maxbias.single,.02,'single max bias');near(stats(m.double).mean,ref.maxbias.double,.02,'double unbiased')
}
// tiny DQN converges to Q*
{
  const d=dqn(),w=d.trace[d.trace.length-1].w
  for(let s=0;s<3;s++)for(let a=0;a<2;a++)near(w[s][a],Q_STAR[s][a],.15,'DQN Q('+s+','+a+')')
  for(let s=0;s<3;s++)for(let a=0;a<2;a++)near(Q_STAR[s][a],ref.qstar[s][a],0,'Q* vs python')
}
console.log(n+' checks, '+bad+' failures')
if(bad)process.exit(1)
