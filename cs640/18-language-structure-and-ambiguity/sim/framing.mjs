import {Vector3,Box3,PerspectiveCamera} from 'three'
import {cell,fit} from '../../../engine/layout.ts'
import {build} from '../src/scene.ts'
import {initial} from '../src/model.ts'
import {overview} from '../src/architecture.ts'
import assert from 'node:assert/strict'
// Same projection and perspective fit as World.goal. Measure just the actual block corners,
// excluding annotation, contact shadows, route, connecting edges and inspector.
function measure(w,h){
 const scene=build(initial())
 const corners=(box)=>Array.from({length:8},(_,i)=>new Vector3(...['x','y','z'].map((k,j)=>box[i&(1<<j)?'min':'max'][k])))
 const cellCorners=[]
 const bounds=scene.blocks.map(b=>{
  const box=new Box3()
  for(let i=0;i<b.values.length;i++){
   const {pos,size}=cell(b,i)
   const c=new Box3().setFromCenterAndSize(pos,size)
   cellCorners.push(...corners(c));box.union(c)
  }
  return box
 })
 const loc=r=>cell(scene.blocks.find(b=>b.id===r.id),r.index).pos
 for(const p of scene.links)bounds.push(new Box3().setFromPoints([loc(p.from),...(p.via??[]).map(a=>new Vector3(...a)),loc(p.to)]))
 const aspect=w/h,goal=fit(bounds,aspect,overview.direction,overview.padding)
 const cam=new PerspectiveCamera(22,aspect,.01,20000),cone=2*Math.tan(Math.PI*11/180)
 const right=new Vector3().crossVectors(cam.up,goal.dir).normalize(),up=new Vector3().crossVectors(goal.dir,right)
 for(const q of bounds.flatMap(corners)){
  q.sub(goal.target)
  const reach=2*Math.max(Math.abs(q.dot(up)),Math.abs(q.dot(right))/aspect)
  goal.span=Math.max(goal.span,reach*overview.padding+cone*q.dot(goal.dir))
 }
 cam.position.copy(goal.target).addScaledVector(goal.dir,goal.span/cone)
 cam.lookAt(goal.target);cam.updateMatrixWorld()
 const box=new Box3().setFromPoints(cellCorners.map(v=>v.project(cam)))
 const {x,y}=box.getSize(new Vector3())
 const pct=n=>(n*100).toFixed(1)+'%'
 console.log(w,h,pct(x/2),pct(y/2),pct(x*y/4))
 assert.ok(box.min.x>=-1&&box.min.y>=-1&&box.max.x<=1&&box.max.y<=1)
 if(w===965)assert.ok(x*y/4>=.6)
}
measure(965,654)
measure(858,486)
