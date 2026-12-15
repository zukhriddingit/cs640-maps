import assert from 'node:assert/strict'
import katex from 'katex'
import {data,initial,decode,hanoi,replay,geometry,reward,grade,prove,agent,forward,othello,range,sum} from '../src/lab.ts'
import {barRows,gauges} from '../src/architecture.ts'
import {build} from '../src/scene.ts'
import {steps} from '../src/study.ts'
import {questions} from '../src/quiz.ts'
const eq=assert.deepEqual
const r=initial()
eq(decode(Object.values(r).join('.')),r)
for(const s of ['','NaN','0.2','-1','A','1.2.3'])eq(decode(s),undefined)
for(const [i,g] of data.graphs.entries()){
 const h=hanoi(i+1)
 eq(replay(i+1,h.moves).solved,true)
 if(i>0)eq(replay(i+1,[h.moves[0],[1,0,2]]).fault,2)
 eq(g.trace,h.trace);eq(g.dist,h.dist)
 eq(g.edges,h.neighbors.flatMap((ns,i)=>ns.filter(j=>j>i).map(j=>[i,j])).sort((a,b)=>a[0]-b[0]||a[1]-b[1]))
}
for(const [i,game] of data.game.entries()){
 const {flips}=othello(i)
 eq(flips.flatMap((a,j)=>a.length?[[j>>3,j%8]]:[]),game[2])
}
for(const [s,p,f,m,a,b,c] of data.scores)eq(reward(s,p,f,m),{agreement:a,verifier:b,writer:c})
const triples=range(8).map(x=>range(3).map(i=>(x>>i)&1).reverse())
eq(triples.flatMap(a=>triples.flatMap(b=>triples.map(c=>grade([0,0,.5,1],[a,b,c,[]],2).label))),data.votes)
for(const [i,d] of data.drafts.entries())eq(prove(i).map(t=>[t.c,t.base,t.score,t.report,t.values.at(-1)]),d)
for(const [i,[negative,cost,relax]] of triples.entries())eq(agent({...r,negative,cost,relax}).trace.map(t=>[t.strategy,sum(t.leaks),t.calls]),data.agents[i])
let worst=0
for(const [i,x] of data.model.sample.entries())forward(x).p.forEach((p,j)=>worst=Math.max(worst,Math.abs(p-data.model.expected[i][j])))
for(const [j,expected] of data.model.checks.entries())for(const [i,x] of data.model.sample.entries())forward(x,j).p.forEach((p,k)=>worst=Math.max(worst,Math.abs(p-expected[i][k])))
assert(worst<1e-12)
let variants=0
for(const apex of range(3))for(const shape of range(9))for(const choice of range(5))for(const legs of [0,1])for(const depth of [1,2,3,4,5]){
 const g=geometry({...r,apex,shape,choice,legs,depth})
 assert(Math.abs(sum(g.p)-1)<1e-12)
 eq(g.proved,!!legs&&depth===5&&(choice===1||choice===apex+2))
 if(legs&&apex===0&&choice===1&&depth===5)eq([...g.known.keys()].sort(),data.model.proof)
 variants++
}
const ids=new Set(build(r).blocks.map(b=>b.id))
for(const s of steps){
 for(const id of [...s.view.ids??[],...s.sweep,...Array.from(s.body.matchAll(/\]\(([\w.-]+)\)/g),m=>m[1])])assert(ids.has(id),id)
 for(const t of [s.body,s.takeaway,s.deeper])for(const m of t.matchAll(/\$\$([^$]+)\$\$|\$([^$]+)\$/g))katex.renderToString(m[1]||m[2],{throwOnError:true})
}
for(const q of questions)eq(steps.filter(s=>s.title===q.step).length,1)
let cells=0
for(let i=0;i<72;i++){
 const n=i%6+1,move=i%(2**n)
 const model=build({...r,n,move,apex:i%3,legs:i%2,choice:i%5,trial:i%3,slip:i%2,turn:i%61,round:i%3,panel:i%3,k:i%3+1,negative:i%2,relax:i%3===0?1:0,rolls:1+i*27})
 const lookup=new Map(model.blocks.map(b=>[b.id,b]))
 const strip=lookup.get('length')
 eq(strip.max,511)
 eq(strip.values,range(9).map(i=>2**(i+1)-1))
 for(const [one,two] of [['default','recipe'],['standard','thinking'],['linear','nonlinear'],['refine0','refine1'],['cn0','cn1'],['cn1','cn2'],['bench0','bench1']]){
  const scale=id=>{const b=lookup.get(id);return [b.at[0],b.size,b.max,b.cols]}
  eq(scale(one),scale(two))
 }
 for(const b of model.blocks){
  eq(b.quantity,'rest')
  eq(b.height,undefined)
  if(barRows.has(b.id))assert(b.values.every(v=>v>=0&&v<=b.max))
  if(b.id in gauges)assert(b.values.every(v=>Math.abs(v)<=gauges[b.id]))
 }
 const check=t=>{const u=lookup.get(t.id);assert(u&&t.index!==-1&&(t.index===undefined||t.index<u.values.length),JSON.stringify(t))}
 for(const b of model.blocks)for(const [j,v] of b.values.entries()){
  const t=b.detail(j);assert(Number.isFinite(v)&&t.name&&t.value&&t.how)
  assert(!/NaN|undefined|Infinity/.test(JSON.stringify(t)));t.inputs?.forEach(check)
  cells++
 }
 for(const p of model.paths){check(p.from);check(p.to);if(p.detail)assert(!/NaN|undefined|Infinity/.test(JSON.stringify(p.detail(0))))}
}
console.log({worst,variants,cells,steps:steps.length,questions:questions.length})
