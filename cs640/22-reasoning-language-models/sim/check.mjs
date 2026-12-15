import assert from 'node:assert/strict'
import katex from 'katex'
import {initial,compute,data,sum,range,face,best} from '../src/lab.ts'
import {steps} from '../src/study.ts'
import {questions} from '../src/quiz.ts'
import {cell} from '../../../engine/layout.ts'
import {wireY,scales} from '../src/architecture.ts'
import {loom} from '../src/loom.ts'
let inspected=0,err=0
function near(a,b){
  if(Array.isArray(a)){assert.equal(a.length,b.length);return a.forEach((v,i)=>near(v,b[i]))}
  const d=Math.abs(a-b)
  assert(d<2e-6,a+' vs '+b)
  err=Math.max(err,d)
}
function audit(r,x){
  const {blocks,paths}=loom(r,x)
  const all=new Map(blocks.map(b=>[b.id,b]))
  const ids=new Set([...blocks,...paths].map(b=>b.id))
  assert.equal(ids.size,blocks.length+paths.length)
  function ref({id,index=0}){
    assert(all.has(id)&&Number.isInteger(index)&&index>=0&&index<all.get(id).values.length,id+' '+index)
  }
  function check(b,i){
    const d=b.detail(i)
    assert(d.name&&d.how&&d.value&&!/undefined|NaN|Infinity/.test(JSON.stringify(d)),b.id)
    d.inputs?.forEach(ref)
    inspected++
  }
  const peak=scales(blocks,r.n)
  for(const b of blocks){
    assert.equal(b.plane,'xy')
    if(b.id.startsWith('lane')){
      for(const i of range(r.n)){
        const {pos,size}=cell(b,i)
        assert(Math.abs(pos.y-wireY(+b.id.slice(-1),i,r.n))<1e-8)
        assert(Math.abs(size.x-size.y)<1e-8&&Math.abs(size.z-size.y)<1e-8)
      }
    }
    if(!['rank','texts'].includes(b.id))assert(b.values.every(v=>Math.abs(v)<=peak.get(b.id)+1e-6),b.id)
    assert(b.values.length>0&&b.values.length%b.cols===0,b.id)
    b.values.forEach((v,i)=>{
      assert(Number.isFinite(v)&&!/(NaN|undefined|Infinity)/.test(b.caption(i,v)),b.id)
      check(b,i)
    })
  }
  paths.forEach(p=>{ref(p.from);ref(p.to);if(p.detail)check(p,0)})
  for(const s of steps){
    const matches=Array.from((s.body+' '+s.deeper).matchAll(/\]\(([\w.-]+)\)/g),m=>m[1])
    for(const id of [...s.sweep,...matches,...s.view.ids??[]])assert(all.has(id),s.title+' '+id)
    for(const coord of Object.values(s.view.layout??{}))assert.equal(coord.length,3)
  }
  assert.equal(sum(x.votes),r.n)
  near(sum(x.all.map(v=>v.p)),1)
  assert.equal(x.all.length,16)
  if(r.beam===1)assert.equal(x.beams.at(-1)[0].s,x.greedy.map(q=>face(q.value)).join(''))
  if(r.beam===8)assert.equal(x.beams.at(-1)[0].s,x.all[0].s)
  near(x.right.at(-1)==='T'?1:0,x.moves.replaceAll('S','').length%2)
  for(const policy of x.policies)policy.forEach(a=>near(sum(a),1))
  for(const y of [x.mixed,x.plain])for(const z of y){near(sum(z.old),1);assert.equal(sum(z.count),32)}
}
const first=compute(initial())
near(first.sft,data.pref.sft)
near(first.scores,data.pref.scores)
near(first.loss,data.pref.loss)
near(first.mixed.map(p=>p.old),data.pref.policies)
near(first.policies,data.rule)
assert.deepEqual(first.counts,data.counts)
assert.equal(first.right,'TTHH')
assert.equal(best(first.direct.p),1)
assert.equal(best(first.votes),0)
assert(first.draws.some(row=>row[3].value===0&&row.some((g,i)=>g.value!==first.truth[i])))
for(const task of range(16)){
  const r={...initial(),task,temp:100}
  const x=compute(r)
  near(x.direct.p,data.direct[task][0])
  near(x.greedy.map(g=>g.p),data.worked[task])
  audit(r,x)
}
for(let i=0;i<192;i++){
  const r={...initial(),delta:i%2,task:i%16,n:3+2*(i%7),iter:i%41,mix:i%101,rank:i%3,temp:[25,65,100,200][i%4],demos:i%31,style:i%10,fit:i%81,seed:i%32,format:i%2,accuracy:(i>>1)%2,wrong:i%2,body:i%4,student:i%16+1,beam:i%8+1}
  audit(r,compute(r))
}
for(const q of questions)assert(steps.some(s=>s.title===q.step))
for(const s of steps){
  for(const m of (s.body+s.deeper+s.takeaway).matchAll(/\$([^$]+)\$/g))katex.renderToString(m[1],{throwOnError:true})
}
console.log({steps:steps.length,seconds:sum(steps.map(s=>s.seconds)),questions:questions.length,inspected,maxAbsoluteError:err})

