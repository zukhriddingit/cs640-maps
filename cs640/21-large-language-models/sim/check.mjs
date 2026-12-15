// Node 24+ runs erasable TypeScript directly. No browser or test library required.
import assert from 'node:assert/strict'
import katex from 'katex'
import {encode,decode,model,forward,softmax,sample,sum,vocab} from '../src/model.ts'
import {tower,initial,compute} from '../src/tower.ts'
import {chapters,questions} from '../src/study.ts'
const near=(x,y,e=1e-9)=>assert(Math.abs(x-y)<e,x+' != '+y)
const steps=chapters.flatMap(c=>c.steps)
assert.equal(new Set(steps.map(s=>s.title)).size,steps.length)
for(const q of questions)assert(steps.some(s=>s.title===q.step),q.step)
assert.deepEqual(encode(model.prefix),model.ids)
for(const s of [...model.train,...model.test,'魚🐟', 'fish \n ✨  0'])assert.equal(decode(encode(s)),s)
let worst=0,inspected=0
const t=forward(model.ids)
for(const [k,v] of Object.entries(model.trace)){
  const a=t[k].rows.flat()
  assert.equal(a.length,v.flat().length)
  v.flat().forEach((x,i)=>{worst=Math.max(worst,Math.abs(a[i]-x))})
}
assert(worst<5e-6)
const tri=x=>x.rows.forEach((row,j)=>{near(sum(row),1);row.slice(j+1).forEach(p=>assert.equal(p,0))})
for(const state of [0,1,2,3]){
  const a=forward(model.ids,state),b=forward([...model.ids,65],state)
  for(const l of [0,1]){
    for(const h of [0,1])tri(b['a'+l+h])
    for(const k of ['k','v','h'])assert.deepEqual(a[k+l].rows,b[k+l].rows.slice(0,-1))
  }
  const actual=model.history.find(([i])=>i===model.states[state].step)
  for(const [i,lines] of [model.train,model.test].entries()){
    const losses=lines.flatMap(s=>forward([...encode(s),257],state).loss.rows[0])
    near(sum(losses)/losses.length,actual[i+1],2e-6)
  }
}
const a=forward(model.ids,3,false,false),b=forward([...model.ids].reverse(),3,false,false)
a.prob.rows.forEach((v,i)=>v.forEach((p,j)=>near(p,b.prob.rows.at(-1-i)[j])))
for(const ids of [[256],model.ids,encode('red=B sea=A red='),Array.from({length:16},(_,i)=>i+65)]){
  const run={...initial(),ids},result=compute(run)
  const {blocks,paths}=tower(run,result)
  const bank=Object.fromEntries(blocks.map(b=>[b.id,b]))
  assert.equal(blocks.length,Object.keys(bank).length)
  assert.equal(new Set(paths.map(e=>e.id)).size,paths.length)
  const validate=r=>assert(bank[r.id]&&(r.index===undefined||Number.isInteger(r.index)&&r.index>=0&&r.index<bank[r.id].values.length),JSON.stringify(r))
  paths.forEach(e=>{validate(e.from);validate(e.to);e.detail?.(0).inputs?.forEach(validate)})
  for(const block of blocks)for(const [i,v] of block.values.entries()){
    const info=block.detail(i)
    assert(Number.isFinite(v)&&!/(undefined|NaN)/.test(JSON.stringify(info)),block.id)
    info.inputs?.forEach(validate)
    inspected++
  }
  for(const s of steps){
    for(const id of [...s.view.ids,...s.view.focus??[],...s.sweep??[]])validate({id})
    for(const m of [s.body,s.takeaway,s.deeper].join('').matchAll(/\[([^\]]+)\]\(([\w.-]+)\)/g))validate({id:m[2]})
    for(const m of [s.body,s.takeaway,s.deeper].join('').matchAll(/\$+([^$]+)\$+/g))katex.renderToString(m[1],{throwOnError:true})
  }
  for(const tau of [.1,.2,.5,1,2,3])for(const k of [1,5,20,vocab])for(const p of [.01,.5,.9,1]){
    const {order,n,hot,prob,total}=sample(result.tensors.u.rows.at(-1),tau,k,p)
    near(sum(prob),1);assert(n<=k&&n>0)
    const threshold=p*sum(order.slice(0,k).map(i=>hot[i]))
    assert(total+1e-12>=threshold&&total-hot[order[n-1]]<=threshold+1e-12)
    assert(order.slice(n).every(j=>!prob[j]))
  }
  for(const [j,x] of result.examples.entries())assert(x.values[j]>x.values[1-j])
}
for(const t of [.2,2])near(sum(softmax([1.2,.9,.1,-.5],t)),1)
console.log({worst,inspected,steps:steps.length,questions:questions.length})
