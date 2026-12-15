import assert from 'node:assert/strict'
import katex from 'katex'
import {initial,compute,models,pairs,sum,seq,chrf,witness} from '../src/model.ts'
import {scene} from '../src/scene.ts'
import {questions,steps,layouts} from '../src/study.ts'
import data from '../data/trace.json' with {type:'json'}
let worst=0,count=0,checked=0
const base=compute(initial())
for(const k of ['attention','plain','reverse','transformer']){
  const r=compute({...initial(),reverse:k==='reverse'})
  for(const [name,ref] of Object.entries(models[k].ref)){
    const id=(k==='plain'||k==='reverse'?'B.':'')+name
    const a=r.tables[id].rows.flat(),b=ref.flat()
    assert.equal(a.length,b.length)
    a.forEach((v,i)=>{worst=Math.max(worst,Math.abs(v-b[i]))})
    checked++
  }
}
assert(worst<.00008,'Torch mismatch '+worst)
for(const [i,f] of data.witness.entries())assert(Math.abs(chrf(witness[i],witness[2]).f-f)<1e-10)
for(const s of steps){
  for(const field of [s.body,s.deeper,s.takeaway]){
    for(const m of field.matchAll(/\[([^\]]+)\]\(([\w.-]+)\)/g))assert(base.tables[m[2]],m[2])
    for(const m of field.matchAll(/\$+([^$]+)\$+/g))katex.renderToString(m[1],{throwOnError:true})
  }
}
for(const q of questions)assert(steps.find(s=>s.title===q.step))
for(const lay of layouts)if(lay)for(const id of lay.split(/[ /]/))assert(base.tables[id],id)
for(const epoch of [0,1,2]){
  let n=0,loss=0
  for(const pair of seq(pairs.length)){
    const r=compute({...initial(),epoch,pair})
    loss+=sum(r.tables.loss.rows.flat());n+=r.y.length
    for(const k of ['a','p','tP','sA','xA','tA','B.p']){
      for(const [j,a] of r.tables[k].rows.entries()){
        assert(Math.abs(sum(a)-1)<1e-9)
        if(k==='tA')assert(a.slice(j+1).every(z=>z===0))
      }
    }
    if(epoch===2)assert.deepEqual(r.y,r.att.ds.map(d=>d.best))
  }
  assert(Math.abs(loss/n-models.attention.history[[0,3,90][epoch]][1])<1e-5)
}
for(let i=0;i<12;i++){
  const run={...initial(),pair:i,epoch:i%3,where:i%9,gate:i%3,open:i%4!==1,reverse:i%2===0,gold:i%4<2,width:i%2+1,scaled:i%3===1,causal:i%2===1,hyp:i%2}
  const r=compute(run),{blocks,paths}=scene(run,r)
  const ids=new Map(blocks.map(b=>[b.id,b]))
  assert.equal(blocks.length,Object.keys(r.tables).length)
  assert.equal(ids.size,blocks.length)
  function valid({id,index}){assert(ids.has(id)&& (index===undefined||Number.isInteger(index)&&index>=0&&index<ids.get(id).values.length),id+' '+index)}
  for(const b of blocks)for(const [j,v] of b.values.entries()){
    const d=b.detail(j)
    assert(Number.isFinite(v))
    assert(!/NaN|undefined|Infinity/.test([d.name,d.value,d.how,b.caption(j,v)].join(' ')),b.id)
    d.inputs?.forEach(valid)
    count++
  }
  for(const p of paths){valid(p.from);valid(p.to);p.detail?.(0).inputs?.forEach(valid)}
  assert.equal(r.winner,run.width===1?.2:.4*.7)
}
console.log({worst,checked,count,pairs:pairs.length,questions:questions.length,steps:steps.length,seconds:sum(steps.map(s=>s.seconds))})
const long=pairs.findIndex(([s])=>s==='the red cat sees the frog')
const unequal=compute({...initial(),pair:long})
assert.equal(unequal.x.length+1,unequal.y.length)
assert.deepEqual(unequal.y,unequal.fixed.ds.map(d=>d.best))
const cold=compute({...initial(),epoch:1}),greedy=compute({...initial(),epoch:1,gold:false})
assert.equal(cold.att.ds[3].best,0)
assert.equal(greedy.att.ds.length,4)
assert.equal(cold.att.ds[4].id,cold.y[3]+1)
for(const gate of [1,2]){
  const r=compute({...initial(),gate,open:false})
  assert(r.att.es.every(e=>e.f.every(v=>v===gate-1)))
  assert(r.att.ds.every(d=>d.ctx.every(v=>v===0)))
}
const unmasked=compute({...initial(),causal:false})
assert(unmasked.tables.tA.rows[0][1]>0)
assert.deepEqual(unmasked.tables.sA.rows,base.tables.sA.rows)
assert(base.att.ds[2].a[2]>.9&&base.att.ds[3].a[1]>.9&&base.att.ds[1].a[2]>.9)
for(const pair of seq(pairs.length)){
  const r=compute({...initial(),pair})
  assert.deepEqual(r.tables.back.rows.flat(),r.x.map(j=>j?j-1:0))
}
console.log('Unequal lengths, premature EOS, gates, masking, alignments and all reverse translations passed')

// The overview must read as two aligned clocks. Each attention arc starts at
// its own encoder column and terminates over the matching decoder context.
const {configure}=await import('../src/plates.ts')
for(const pair of [0,long]){
  const r=compute({...initial(),pair})
  const {blocks,paths}=scene(initial(),r)
  const block=id=>blocks.find(b=>b.id===id)
  for(const [src,dst] of [['B.h','h'],['B.d','ctx'],['source','order'],['pwin','B.pwin']]){
    assert.equal(block(src).at[0],block(dst).at[0])
    assert.equal(block(src).size[0],block(dst).size[0])
  }
  assert(block('B.v').size[0]<block('B.h').size[0]/8)
  for(const p of paths.filter(p=>p.id.startsWith('beam'))){
    assert.equal(p.strength,r.att.ds[p.to.index].a[p.from.index])
    assert(p.via.every(v=>v[1]>-3.8 && v[1]<block('order').at[1]-1))
  }
  for(const id of ['ppl','bleu','lag0','lag1','metric','mbr','paper']){
    const b=block(id)
    configure(b,layouts.find(s=>s.split(/[ /]/).includes(id)))
    assert.equal(b.plane,'xz')
    const units=Array.from(b.values,(v,i)=>b.height(i,v)/v)
    assert(Math.max(...units)-Math.min(...units)<1e-12)
    if(id==='ppl')assert(b.height(0,b.values[0])>b.height(1,b.values[1]))
    if(id==='bleu')assert(b.height(0,b.values[0])<b.height(1,b.values[1]))
  }
}
console.log('Timeline registration, weighted arc endpoints and proportional bar heights passed')
