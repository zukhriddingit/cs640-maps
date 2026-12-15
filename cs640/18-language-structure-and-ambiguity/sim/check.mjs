import {build} from '../src/scene.ts'
import {D,initial,parse,transition,solve,tag,names,flat,key,sum} from '../src/model.ts'
import {lessons,questions} from '../src/study.ts'
import assert from 'node:assert/strict'
import katex from 'katex'
let checked=0
const approx=(x,y)=>assert.ok(Math.abs(x-y)<=Math.abs(x)*1e-10+1e-45,[x,y].join(' vs '))
function check(s,lesson){
 const {blocks,links}=build(s)
 const index=new Map(blocks.map(b=>[b.id,b]))
 function ref(r){const b=index.get(r.id);assert.ok(b&&r.index>=0&&r.index<b.values.length,JSON.stringify(r))}
 for(const b of blocks)for(const [i,v] of b.values.entries()){
  assert.ok(Number.isFinite(v))
  const a=b.detail(i)
  assert.ok(!/NaN|undefined|Infinity/.test(JSON.stringify(a)),JSON.stringify(a))
  a.inputs?.forEach(ref);checked++
 }
 for(const l of links){ref(l.from);ref(l.to);l.detail?.(0).inputs?.forEach(ref)}
 if(lesson)for(const match of lesson.body.matchAll(/\]\(([\w.-]+)\)/g))assert.ok(index.has(match[1]),match[1])
}
for(const [i,ref] of D.cases.entries()){
 const s={...initial(),sample:i}
 const x=parse(s)
 assert.equal(x.trees.length,ref.count)
 approx(x.best.p,ref.best);approx(x.mass,ref.mass)
 assert.deepEqual(new Set(x.chart.flat(2).map(key)),new Set(ref.labels))
 for(const [k,r] of x.trees.entries()){
  const t=ref.trees.find(([v,z])=>z.map(a=>a.join(' ')).join()==flat(r).map(key).join())
  approx(t[0],r.p)
  check({...s,pick:k})
 }
 if(i<5){
  check({...s,neural:1})
  const labels=[]
  function go(a,b){const z=x.neural[a][b];labels.push([z.a,a,b].join(' '));if(b>a+1){go(a,z.k);go(z.k,b)}}
  go(0,x.n);assert.deepEqual(labels,flat(x.trees[+(i===3)]).map(key))
 }
}
for(const [dep,d] of D.deps.entries())for(const eager of [0,1]){
 const s={...initial(),dep,eager}
 const {trace}=transition(s)
 assert.deepEqual(trace.map(r=>[r.stack,r.q,r.arcs,r.act]),d[eager?'eager':'standard'])
 trace.forEach((_,time)=>check({...s,time}))
}
for(let weight=1;weight<=12;weight++){
 const {total,edges}=solve(weight)
 let best=-Infinity
 for(const a of edges.filter(e=>e[1]===1))for(const b of edges.filter(e=>e[1]===2))for(const c of edges.filter(e=>e[1]===3)){
  const reached=new Set([0])
  for(let i=0;i<3;i++)for(const [u,v] of [a,b,c])if(reached.has(u))reached.add(v)
  if(reached.size===4)best=Math.max(best,a[2]+b[2]+c[2])
 }
 assert.equal(total,best)
 for(let phase=0;phase<4;phase++)check({...initial(),weight,phase})
}
for(let scheme=0;scheme<3;scheme++)for(let ner=0;ner<4;ner++)check({...initial(),scheme,ner})
for(const [cat,result] of D.prefixes.entries()){
 const s={...initial(),cat};check(s);assert.deepEqual(build(s).blocks.find(b=>b.id==='prefix').values,result)
}
const x=tag(0)
assert.deepEqual(x.path,D.hmm.path)
x.v.flat().forEach((v,i)=>approx(v,D.hmm.v.flat()[i]))
for(const l of lessons){
 check({...initial(),...l.defaults},l)
 for(const m of [l.body,l.deeper,l.takeaway].join('').matchAll(/\$+([^$]+)\$+/g))katex.renderToString(m[1],{throwOnError:true})
}
for(const q of questions)assert.ok(lessons.some(l=>l.title===q.step))
console.log({checked,steps:lessons.length,seconds:sum(lessons.map(l=>l.seconds)),questions:questions.length})
