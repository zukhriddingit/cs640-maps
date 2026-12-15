import * as T from 'three'
import {fit,cell} from '../../../engine/layout.ts'
import {initial,compute} from '../src/lab.ts'
import {loom} from '../src/loom.ts'
import {overview,steps} from '../src/study.ts'
import assert from 'node:assert/strict'
const cone=2*Math.tan(11*Math.PI/180)
function project(view,run,w,h){
 const {blocks}=loom(run,compute(run))
 const entries=blocks.filter(b=>!view.ids||view.ids.includes(b.id)).map(b=>{
   b.at=view.layout?.[b.id]??b.at
   const box=new T.Box3()
   b.values.forEach((v,i)=>{
     const {pos,size}=cell(b,i)
     box.expandByPoint(pos.clone().addScaledVector(size,.5)).expandByPoint(pos.addScaledVector(size,-.5))
   })
   return {b,box}
 })
 const cam=new T.PerspectiveCamera(22,w/h,.01,20000)
 const g=fit(entries.map(x=>x.box),w/h,view.direction,view.padding)
 const right=new T.Vector3().crossVectors(cam.up,g.dir).normalize(),up=new T.Vector3().crossVectors(g.dir,right)
 const vertices=box=>Array.from({length:8},(_,i)=>new T.Vector3(i&1?box.min.x:box.max.x,i&2?box.min.y:box.max.y,i&4?box.min.z:box.max.z))
 for(const {box} of entries)for(const p of vertices(box)){
   p.sub(g.target)
   g.span=Math.max(g.span,2*Math.max(Math.abs(p.dot(right))*h/w,Math.abs(p.dot(up)))*view.padding+cone*p.dot(g.dir))
 }
 cam.position.copy(g.target).addScaledVector(g.dir,g.span/cone)
 cam.lookAt(g.target);cam.updateMatrixWorld()
 const bounds={}
 for(const {box,b} of entries){
   const points=vertices(box).map(v=>v.project(cam)),X=points.map(p=>w*(1+p.x)*.5),Y=points.map(p=>h*(1-p.y)*.5)
   const v=[Math.min(...X),Math.min(...Y),Math.max(...X),Math.max(...Y)].map(Math.round)
   assert(v[0]>=0&&v[1]>=0&&v[2]<=w&&v[3]<=h,b.id)
   bounds[b.id]=v
 }
 return bounds
}
let checked=0
for(const [w,h] of [[965,668],[858,478],[1150,800]])for(const n of [3,11,15])for(const delta of [0,1]){
 const run={...initial(),delta,n}
 for(const [i,s] of steps.entries()){
  const res=project(s.view,run,w,h);checked++
  if(w===965&&n===11&&!delta&&[0,6,13,18,23,27,32].includes(i))console.log(i+1,res)
 }
}
console.log('Views checked',checked)
