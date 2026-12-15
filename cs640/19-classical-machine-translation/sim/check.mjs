import assert from 'node:assert/strict'
import katex from 'katex'
import {steps,chapters} from '../src/study.ts'
import {questions} from '../src/questions.ts'
import {train,initial,data,compute,seq,sum,chrf,split,extract} from '../src/model.ts'
import {loom} from '../src/loom.ts'
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-9,x+' != '+y)
let count=0
for(const c of data.checks){
  const [t,width,length,lm,jump]=c.args
  const r=compute({...initial(),t,width,length,lm,jump})
  near(r.bleu.score,c.bleu)
  r.runs.forEach(({stacks,win},i)=>{
    const row=c.rows[i]
    assert.deepEqual(stacks.map(x=>x.length),row.sizes)
    near(win.score,row.score);assert.equal(win.out.join(' '),row.out)
  })
}
assert.deepEqual(data.rects,extract(split(data.witch),data.A))
for(const [h,x] of [['witness of the past,',.86],['past witness',.62]])near(+chrf(h,'witness for the past,').F.toFixed(2),x)
for(const s of steps){
  for(const m of (s.body+s.deeper+s.takeaway).matchAll(/\$+([^$]+)\$+/g))katex.renderToString(m[1],{throwOnError:true})
}
for(const q of questions)assert(steps.some(s=>s.title===q.step))
for(const t of seq(17)){
  const learned=train(t)
  learned.next.forEach((row,i)=>{
    near(sum(row),1)
    if(t<16)row.forEach((v,j)=>near(v,data.models[1].hist[t+1].T[i][j]))
  })
  for(const probe of seq(6)){
    const s={...initial(),t,probe,stack:probe,width:1+(t+probe)%8,length:1+(t+probe)%4,mono:t%2,order:1+probe,witness:probe%3}
    const z=compute(s,learned)
    for(const run of z.runs){
      assert.equal(run.win.mask,31)
      for(const stack of run.stacks)for(const h of stack){
        near(h.score,h.tm+s.lm*h.lm-h.dist*s.jump-.15*h.n)
        if(h.prev)assert.equal(h.prev.mask&run.opts[h.opt].bits,0)
      }
    }
    const {blocks,paths}=loom(s,z)
    const ids=new Map(blocks.map(b=>[b.id,b.values.length]))
    const valid=({id,index})=>assert(ids.has(id)&&(index===undefined||index>=0&&index<ids.get(id)),id+'['+index+']')
    for(const step of steps){
      step.view.ids.forEach(id=>valid({id}))
      for(const m of (step.body+step.deeper).matchAll(/\]\(([\w.-]+)\)/g))valid({id:m[1]})
    }
    assert.equal(new Set(paths.map(p=>p.id)).size,paths.length)
    for(const p of paths){valid(p.from);valid(p.to);p.detail?.(0).inputs?.forEach(valid)}
    for(const b of blocks)for(const [i,v] of b.values.entries()){
      assert(Number.isFinite(v))
      const d=b.detail(i)
      assert(!/NaN|undefined|Infinity/.test(JSON.stringify([d,b.caption?.(i,v)])),b.id)
      d.inputs?.forEach(valid)
      count++
    }
  }
}
console.log({count,steps:steps.length,chapters:chapters.length,questions:questions.length,seconds:sum(steps.map(s=>s.seconds))})
// Every knob combination below must still reach full coverage in all six probes.
let searches=0
for(const t of seq(17)){
  const model=train(t)
  for(const width of [1,4,8])for(const length of [1,2,3,4])for(const mono of [0,1])
  for(const lm of [0,1,2])for(const jump of [0,.38,1]){
    const r=compute({...initial(),t,width,length,lm,mono,jump},model)
    assert(r.bleu.score>=0&&r.bleu.score<=1)
    for(const {win,stacks} of r.runs){
      assert.equal(win.mask,31)
      assert(Number.isFinite(win.score)&&stacks.every(a=>a.length>0))
      searches++
    }
  }
}
console.log(searches,'searches complete')
