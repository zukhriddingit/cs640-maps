// Cross-checks the live TypeScript against the Python simulations.
// Run from this lecture's folder:  node --experimental-strip-types sim/check.mjs
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const P=await import('../src/planner.ts'),B=await import('../src/bandit.ts'),L=await import('../src/linucb.ts')
const planning=JSON.parse(readFileSync(new URL('../data/planning.json',import.meta.url)))
const tb=JSON.parse(readFileSync(new URL('../data/testbed.json',import.meta.url)))
const lin=JSON.parse(readFileSync(new URL('../data/linucb.json',import.meta.url)))
const dom={oneHand:false,noCcw:false}
const toGoal=g=>Object.fromEntries(Object.entries(g).map(([k,v])=>k==='RLoc'?['loc',P.LOCS.indexOf(v)]:[k,v]))
let n=0
for(const [[loc,RHC,SWC,MW,RHM],gi,len] of planning.reference){
  const s={loc:P.LOCS.indexOf(loc),RHC,SWC,MW,RHM},g=toGoal(planning.goals[gi])
  for(const h of [false,true]){
    const f=P.forward(s,g,dom,h)
    assert.equal(f.plan?.length??null,len,'forward '+JSON.stringify([s,g,h]))
  }
  const r=P.regression(s,g,dom)
  assert.equal(r.plan?.length??null,len,'regression '+JSON.stringify([s,g]))
  if(r.plan){let t=s;for(const a of r.plan){const act=P.actions(dom).find(x=>x.name===a);assert.ok(P.holds(act.pre,t));t=P.apply(t,act)};assert.ok(P.holds(g,t))}
  n++
}
// Example 6.15 / 6.17
const s615={loc:0,RHC:false,SWC:true,MW:false,RHM:false}
assert.equal(P.horizon(s615,{SWC:false},dom,2).solutions.length,0)
assert.deepEqual(P.horizon(s615,{SWC:false},dom,3).solutions,[['puc','mc_cs','dc']])
assert.ok(P.factoredHorizon(s615,{SWC:false},dom,2).length>0)
assert.equal(P.factoredHorizon(s615,{SWC:false},dom,1).length,0)
// Example 6.18
const pop=P.causalLinks({loc:2,RHC:false,SWC:true,MW:true,RHM:false},planning.pop.plan,{SWC:false,MW:false},dom)
assert.ok(pop.ok)
console.log('planner: '+n+' start/goal pairs agree with Python (BFS, A*, regression); Ex 6.15, 6.17, 6.18 hold')

// LinUCB, deterministic rewards
const run=L.linucb(40,.1,1,true)
assert.ok(Math.abs(run.alpha-lin.alpha)<1e-12)
run.log.forEach((r,t)=>{
  assert.equal(r.choice,lin.log[t].choice,'choice '+t)
  r.bounds.forEach((b,i)=>assert.ok(Math.abs(b-lin.log[t].bounds[i])<1e-8,'bound '+t+' '+i))
})
console.log('linucb: 40 rounds of choices and all six bounds agree with numpy to 1e-8')

// Incremental update equals the sample average
const ag=new B.Agent({...B.defaults,strategy:'greedy'},5)
for(let i=0;i<300;i++)ag.pull()
const sums=Array(ag.k).fill(0),cnt=Array(ag.k).fill(0)
for(const p of ag.history){sums[p.arm]+=p.reward;cnt[p.arm]++}
ag.Q.forEach((q,a)=>cnt[a]&&assert.ok(Math.abs(q-sums[a]/cnt[a])<1e-12))
// Testbed agreement with the Python rerun of Fig 2.2
const mean=(x,a,b)=>{let s=0;for(let i=a;i<b;i++)s+=x[i];return s/(b-a)}
const py=(arr)=>arr.slice(-40).reduce((s,v)=>s+v,0)/40
for(const [eps,key] of [[0,'0.0'],[.1,'0.1']]){
  const e=new B.Ensemble({...B.defaults,testbed:true,sweep:false,strategy:eps?'eps':'greedy',eps},2000,1000,5)
  e.advance(1000)
  const r=mean(e.reward,800,1000),o=mean(e.optimal,800,1000)
  console.log('testbed ε='+eps+': TS reward '+r.toFixed(3)+' vs numpy '+py(tb.fig22[key].reward).toFixed(3)+'; optimal '+o.toFixed(3)+' vs '+py(tb.fig22[key].optimal).toFixed(3))
  assert.ok(Math.abs(r-py(tb.fig22[key].reward))<.06&&Math.abs(o-py(tb.fig22[key].optimal))<.05)
}
// UCB1 on Bernoulli arms stays under the slide-24 bound; ε-greedy grows at about ε·mean gap per step
const means=B.defaults.means,th=B.theory(means)
const u=new B.Ensemble({...B.defaults,strategy:'ucb'},1000,2000,8);u.advance(2000)
assert.ok(u.regret[1999]<th.ucbBound(2000),'UCB1 regret under bound')
const e=new B.Ensemble({...B.defaults,strategy:'eps',eps:.1},1000,2000,8);e.advance(2000)
const slope=(e.regret[1999]-e.regret[999])/1000
console.log('your arms: UCB1 regret '+u.regret[1999].toFixed(1)+' < bound '+th.ucbBound(2000).toFixed(1)+'; ε=0.1 late slope '+slope.toFixed(4)+' vs ε·mean gap '+(.1*th.meanGap).toFixed(4))
assert.ok(Math.abs(slope-.1*th.meanGap)<.01)
console.log('all checks passed')
