import {exposed,barRows,gauges} from './architecture.ts'
import {annotate,type Rect,clear} from './annotations.ts'
import {fabricate,rise,back} from './fabric.ts'
import {measures} from './measures.ts'
import * as T from 'three'
import type {World,XYZ,Ref} from '../../../engine/index.ts'
import {cell} from '../../../engine/layout.ts'
import {type Part,type build} from './scene.ts'
import {type Run,range} from './lab.ts'

type Entry={shadow:T.Object3D,mesh:T.InstancedMesh<T.BufferGeometry,T.ShaderMaterial>,box:T.Box3,spec:Part}
// Local adapter for scatter instances and projected drafting annotations. Engine
// still owns the instanced buffers, raycast, flight, dependency marks and clock.
type Surface={
 blocks:Map<string,Entry>,cam:T.PerspectiveCamera,span:number,scene:T.Scene,
 links:Map<string,{line:T.Object3D & {material:{opacity:number,color:T.Color}},spec:{from:Ref,to:Ref,flow?:boolean}}>,focus:Set<string>,ctx:CanvasRenderingContext2D,w:number,h:number,
 mode:"light"|"night",colors:{ink:string,panel:string,sky:string},labels:{x:number,y:number,w:number,id:string}[],hover?:Ref,selected?:Ref,
 paint:()=>void,position:(r:Ref)=>T.Vector3
}
type Built=ReturnType<typeof build>
const v=(p:XYZ)=>new T.Vector3(...p)
const pos=(b:Part,i:number)=>b.points?v(b.points[i]):cell(b,i).pos
export function drafting(world:World,mini:HTMLCanvasElement){
 const a=world as unknown as Surface
 const vectors=new T.Group()
 a.scene.add(vectors)
 const shells=fabricate(a.scene),bars=measures(a.scene)
 let route:XYZ[]=[],move=0,oldBlocks:string[]=[],lastGraph='',edges:T.LineSegments<T.BufferGeometry,T.LineBasicMaterial>
 a.scene.onBeforeRender=()=>{shells.move(performance.now()/1000)}
 const signatures=new Map<string,string>(),links=new Map<string,string>()
 a.position=r=>{
  const e=a.blocks.get(r.id)!
  return (r.index===undefined?v(e.spec.at):pos(e.spec,r.index)).add(e.mesh.position)
 }
 function update(result:Built,r:Run){
  const {blocks,paths,graph:g}=result
  const present=new Set(blocks.map(b=>b.id))
  const live=new Set(paths.map(p=>p.id))
  for(const id of links.keys())if(!live.has(id)){world.remove(id);links.delete(id)}
  for(const id of oldBlocks)if(!present.has(id)){world.remove(id);signatures.delete(id)}
  oldBlocks=[...present]
  for(const b of blocks){
   const ver=JSON.stringify([a.mode,b.values,b.points,b.sizes,b.label,b.max])
   const same=ver===signatures.get(b.id)
   b.version=ver
   world.block(b)
   if(same)continue
   signatures.set(b.id,ver)
   bars.update(b)
   const e=a.blocks.get(b.id)!,mesh=e.mesh
   if(b.kind==='disk'&&mesh.geometry.type!=='CylinderGeometry'){
    const cylinder=new T.CylinderGeometry(.5,.5,1,48)
    cylinder.setAttribute('progress',mesh.geometry.getAttribute('progress'))
    mesh.geometry.dispose();mesh.geometry=cylinder
   }
   if(b.points){e.box.makeEmpty();e.shadow.layers.disableAll()}
   for(let i=0;i<mesh.count;i++){
    if(b.points){
     const pt=pos(b,i),size=v(b.sizes![i])
     mesh.setMatrixAt(i,new T.Matrix4().makeScale(size.x,size.y,size.z).setPosition(pt))
     e.box.expandByPoint(pt.clone().addScaledVector(size,.5)).expandByPoint(pt.addScaledVector(size,-.5))
    }
   }
   mesh.instanceColor!.needsUpdate=true;mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere()
  }
  for(const p of paths){
   const k=JSON.stringify(p)
   if(p.detail||links.get(p.id)!==k){world.path(p);links.set(p.id,k)}
  }
  if(lastGraph!==a.mode+r.n+'-'+r.move){
   lastGraph=a.mode+r.n+'-'+r.move
   if(edges){vectors.remove(edges);edges.geometry.dispose();edges.material.dispose()}
   const pts=blocks.find(b=>b.id==='graph')!.points!
   move=r.move;route=g.trace.map(i=>pts[i])
   const arr:number[]=[],rgb:number[]=[]
   const rank=new Map(g.trace.map((c,j)=>[c,j]))
   for(const [i,ns] of g.neighbors.entries())for(const j of ns)if(j>i){
    arr.push(...pts[i],...pts[j])
    const x=rank.get(i),y=rank.get(j)
    const col=new T.Color(x!==undefined&&y!==undefined&&Math.abs(x-y)===1?Math.max(x,y)<=r.move?'#9A4A2C':a.colors.ink:'#827f7a')
    rgb.push(...col.toArray(),...col.toArray())
   }
   const geom=new T.BufferGeometry()
   geom.setAttribute('position',new T.Float32BufferAttribute(arr,3));geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
   edges=new T.LineSegments(geom,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.86}))
   vectors.add(edges)
  }
  drawMini()
 }
 function drawMini(){
  const c=mini.getContext('2d')!
  c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,172,90)
  c.save();c.translate(86,38);c.scale(1.62,1.53)
  c.strokeStyle=a.mode==='light'?'#9A4A2C':'#E6A480';c.lineWidth=.97
  for(const f of [rise,back]){
   c.beginPath()
   for(const t of range(41)){
    const [x,,z]=f(t/40)
    c.lineTo(x,z)
   }
   c.stroke()
  }
  for(const [id,{spec:b}] of a.blocks){
   if(!exposed.has(id)&&!a.focus.has(id))continue
   c.fillStyle=a.colors.ink;c.globalAlpha=a.focus.has(id)?1:a.focus.size?.24:.7
   if(b.points){
    for(const pt of b.points)c.fillRect(pt[0]-.42,pt[2]-.42,.84,.84)
    if(id==='triangle'){
     c.beginPath();for(const p of b.points)c.lineTo(p[0],p[2]);c.closePath();c.stroke()
    }
   }else c.fillRect(b.at[0]-b.size[0]/2,b.at[2]-b.size[1]/2,b.size[0],b.size[1])
  }
  if(a.focus.size){
   const box=new T.Box3()
   for(const [id,e] of a.blocks)if(a.focus.has(id))box.union(e.box)
   if(!box.isEmpty()){
    c.lineWidth=1.1;c.globalAlpha=1
    c.strokeRect(box.min.x-2,box.min.z-2,box.max.x-box.min.x+4,box.max.z-box.min.z+4)
   }
  }
  c.restore()
 }
 a.paint=()=>{
  if(!edges)return
  drawMini()
  const {w,h,ctx:c,focus,cam}=a,active=(a.hover??a.selected)?.id
  const whole=!focus.size,night=a.mode==='night',rust=night?'#E69C76':'#9A4A2C'
  const main=(id:string)=>whole?exposed.has(id):focus.has(id)
  const lit=new Set<string>()
  // Keep wafer-thin indicators resolvable even at the scale of the entire model.
  cam.near=Math.max(.01,a.span*.09)
  cam.updateProjectionMatrix()
  shells.draw(whole,night,a.colors.sky)
  for(const [id,e] of a.blocks){
   const visible=main(id)||id===active||!whole&&e.mesh.layers.isEnabled(0)
   if(visible)lit.add(id)
   e.mesh.visible=exposed.has(id)||visible
   if(!e.mesh.visible)e.mesh.layers.set(1)
   const sm=e.shadow as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
   sm.visible=visible&&!whole&&!e.spec.points
   sm.material.uniforms.alpha.value=.1
  }
  bars.show(lit,night)
  for(const [id,{line,spec:p}] of a.links){
   const neural=/^(features|hidden)-/.test(id)
   const internal=p.from.id==='triangle'&&['triangle','D'].includes(p.to.id)
   const relevant=main(p.from.id)&&main(p.to.id)||id===active
   const show=relevant&&!internal&&(!whole||['gate','gap','draft','writer','rights','access','leak','tests','calls'].includes(p.from.id))
   line.visible=show
   if(!show)line.layers.set(1)
   else {
    line.layers.set(0)
    const highlight=id===active||[p.from,p.to].some(r=>{const q=a.hover??a.selected;return q?.id===r.id&&q?.index===r.index})
    line.material.opacity=highlight?1:neural?.3:whole?.48:.74
    line.material.color.set(rust)
   }
  }
  edges.material.opacity=main('graph')?.86:.12
  edges.layers.set(main('graph')?0:1)
  const scale=h/a.span
  const project=(pt:T.Vector3)=>{
   const p=pt.project(cam)
   return [(p.x+1)*w/2,(1-p.y)*h/2]
  }
  const view=cam.getWorldDirection(new T.Vector3()).negate()
  a.labels=[]
  c.clearRect(0,0,w,h);c.textBaseline='middle'
  const used:Rect[]=[[0,0,54,156],[0,h-32,342,h]],borders:Rect[]=[]
  const ranked=[...a.blocks.values()].sort((e,f)=>(f.spec.priority??0)-(e.spec.priority??0))
  const visible=ranked.filter(({spec:b})=>main(b.id)||b.id===active)
  const bounds=(e:Entry):Rect=>{
   const p=range(8).map(i=>project(new T.Vector3(...(['x','y','z'] as const).map((key,j)=>(i&(1<<j)?e.box.max:e.box.min)[key]))))
   const x=p.map(t=>t[0]),y=p.map(t=>t[1])
   return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]
  }
  if(main('graph')){
   const points=route.map(pt=>project(v(pt)))
   const stroke=(k:number,width:number,color:string)=>{
    c.beginPath()
    for(let i=0;i<=k;i++)c.lineTo(points[i][0],points[i][1])
    c.lineWidth=width;c.strokeStyle=color;c.stroke()
   }
   const rust=a.mode==='light'?'#9A4A2C':'#da9068'
   stroke(points.length-1,1,a.colors.ink)
   stroke(move,5,a.colors.panel);stroke(move,3,rust)
   const [x,y]=points[move]
   c.beginPath();c.arc(x,y,Math.max(7,a.blocks.get('graph')!.spec.sizes![move][0]*scale*.7),0,2*Math.PI)
   c.strokeStyle=rust;c.lineWidth=2.4;c.stroke()
  }
  if(main('triangle')){
   const b=a.blocks.get('triangle')!.spec
   const p=b.points!.map(q=>project(v(q)))
   c.beginPath();for(const [x,y] of p)c.lineTo(x,y);c.closePath()
   c.lineWidth=whole?2.35:2;c.strokeStyle=a.colors.ink;c.stroke();c.fillStyle=a.colors.ink+'0a';c.fill()
   const fact=a.blocks.get('facts')!.spec.values
   const mark=(u:number[],v:number[],count:number)=>{
    const dx=v[0]-u[0],dy=v[1]-u[1],l=Math.hypot(dx,dy)
    if(l<40)return
    for(let k=1-count;k<count;k+=2){
     const x=(u[0]+v[0])/2+dx/l*k*2,y=(u[1]+v[1])/2+dy/l*k*2
     c.beginPath();c.moveTo(x-dy/l*6,y+dx/l*6);c.lineTo(x+dy/l*6,y-dx/l*6);c.stroke()
    }
   }
   const apex='ABC'.indexOf(b.label[0]),B=p[(apex+1)%3],C=p[(apex+2)%3]
   if(fact[0]){mark(p[apex],B,1);mark(p[apex],C,1)}
   if(a.blocks.has('D')){
    const D=a.blocks.get('D')!.spec
    const m=D.detail(0).inputs![1].index!
    const [x,y]=project(v(D.at))
    if(fact[2]){mark(B,[x,y],2);mark(C,[x,y],2)}
    if(fact[6]&&Math.hypot(C[0]-B[0],C[1]-B[1])>95)for(const [u,v] of [[B,C],[C,B]]){
     const start=Math.atan2(v[1]-u[1],v[0]-u[0]),end=Math.atan2(p[apex][1]-u[1],p[apex][0]-u[0])
     c.beginPath();c.arc(u[0],u[1],23,start,end,Math.sin(end-start)<0);c.stroke()
    }
    c.beginPath();c.moveTo(x,y);c.lineTo(p[m][0],p[m][1]);c.strokeStyle=rust;c.stroke()
   }
  }
  // The smaller marks of dense graphs switch to readable values on approach.
  c.textAlign='center'
  for(const e of visible){
   const b=e.spec
   borders.push(bounds(e))
   if(b.kind==='disk')continue
   const graph=b.id==='graph',tree=b.id.startsWith('tree'),tri=b.id==='triangle'||b.id==='D'
   const chart=barRows.has(b.id),gauge=b.id in gauges
   const cw=b.size[0]*scale/b.cols,ch=b.size[1]*scale/Math.ceil(e.mesh.count/b.cols)
   const fs=whole?13:Math.min(18,Math.max(13,Math.round(Math.min(cw/4.8,ch*.26))))
   if(whole&&!graph&&!tri&&a.span>42)continue
   c.font='600 '+fs+'px ui-monospace,Menlo,monospace'
   for(let i=0;i<e.mesh.count;i++){
    const val=b.values[i],point=pos(b,i)
    if(!b.points&&b.shape!=='sphere'){
     point.y+=Math.sign(view.y)*cell(b,i).size.y*.5
     if(chart)point.z+=b.size[1]*.349
     if(gauge)point.z-=cell(b,i).size.z*.055
    }
    const [x,y]=project(point.clone())
    const size=b.points?b.sizes![i][0]*scale:cw
    if(graph||tree){
     const radius=Math.max(.85,.48*size)
     c.beginPath();c.arc(x,y,radius,0,Math.PI*2)
     c.fillStyle=a.colors.panel;c.fill()
     c.lineWidth=graph?.75:1.15;c.strokeStyle=a.colors.ink+'8c';c.stroke()
     const ratio=graph?val/(route.length-1):val/a.blocks.get('tree0')!.spec.values[0]
     if(radius>=8){
      c.beginPath();c.arc(x,y,radius,-Math.PI/2,2*Math.PI*ratio-Math.PI/2)
      c.lineWidth=tree?3:2;c.strokeStyle=rust;c.stroke()
     }else if(graph){
      c.beginPath();c.arc(x,y,Math.max(.35,radius*.84*Math.sqrt(ratio)),0,Math.PI*2);c.fillStyle=rust;c.fill()
     }
    }
    if(b.id==='board'&&val!==0)continue
    let txt=b.caption?.(i,val)
    if(!txt)continue
    if(!b.points&&!tri&&(cw<12||ch*Math.abs(view.y)<15))continue
    let font=fs
    const textWidth=()=>{c.font='600 '+font+'px ui-monospace,Menlo,monospace';return c.measureText(txt!).width}
    let tw=textWidth()
    while(font>13&&tw+5>size){font--;tw=textWidth()}
    if(tw+3>size&&['features','hidden','effort','rank','facts'].includes(b.id)){
     if(b.id==='facts')txt=txt.replace('∠','').replace('∠','')
     else if(b.id==='rank')txt=txt.split(' ')[0]+' '+(+(val*100).toFixed(1))+'%'
     else txt=(Math.abs(val)<1?val.toFixed(size>36?2:1):String(+val.toFixed(1))).replace(/^(-?)0\./,'$1.')
     tw=textWidth()
    }
    if(x-tw/2<0||x+tw/2>w||y<8||y>h-10)continue
    if(b.id==='rank'&&tw+2>size){txt=txt.split(' ')[0]+' '+Math.round(val*100)+'%';tw=textWidth()}
    // Foreshortening makes two adjacent negatives just wider than their
    // projected pitch in the joint proposer / geometry view.
    if(b.id==='hidden'||b.id==='rank'||b.id==='features'){
     const pitch=Math.abs(project(point.clone().add(new T.Vector3(b.size[0]/b.cols,0,0)))[0]-x)
     tw=Math.min(tw,pitch-5,size-4)
     if(tw<txt.length*5)continue
    }
    if(!tri&&(tw+1>size||graph&&size<17))continue
    const box:Rect=[x-tw/2-1,y-font*.57,x+tw/2+1,y+font*.57]
    if(!clear(box,used))continue
    used.push(box)
    if(tri){
     c.fillStyle=a.colors.panel;c.beginPath();c.arc(x,y,font*.74,0,Math.PI*2);c.fill()
     c.strokeStyle=a.colors.ink+'88';c.lineWidth=1;c.stroke()
    }
    c.fillStyle=a.colors.ink
    c.fillText(txt,x,y,tw)
    if(chart&&Math.abs(view.y)>.6){
     const end=b.id==='length'||b.id==='recipe'||b.id==='effort'||b.id==='thinking'&&!focus.has('effort')||b.id==='nonlinear'||b.id==='bench1'||b.id==='cn2'||b.id==='refine1'
     if(!end)continue
     const axis=b.detail(i).name.replace('N = ','N').replace('Layer ','L').replace('Number theory','Number th.').replace('Combinatorics','Combin.')
     const [u,z]=project(pos(b,i).add(new T.Vector3(0,.14,b.size[1]*.5)))
     c.font='500 13px ui-monospace,Menlo,monospace'
     const width=c.measureText(axis).width
     const box:Rect=[u-width/2-1,z+6,u+width/2+1,z+23]
     if(width<cw-1&&z<h-25&&clear(box,used)){
      c.fillStyle=a.colors.ink;c.fillText(axis,u,z+15);used.push(box)
     }
    }
   }
  }
  if(whole&&a.span>42){
   annotate(c,project,w,h,used,a.labels,a.colors.ink,a.colors.panel,rust,active)
   return
  }
  c.textAlign='left';c.font='500 13px ui-monospace,Menlo,monospace'
  c.lineWidth=1
  for(const e of visible){
   const s=e.spec
   if(!s.label)continue
   const [l,t,r,b]=bounds(e),x=(l+r)/2,y=(t+b)/2
   if(x<0||x>w||y<0||y>h)continue
   const title=s.label,tw=Math.ceil(c.measureText(title).width)+20
   const candidates=[]
   for(const m of [18,40,63]){
    candidates.push([x-tw/2,t-m],[x-tw/2,b+m],[l-tw-m,y],[r+m,y])
    for(const d of [-1,1])candidates.push([x-tw/2+d*tw*.65,t-m],[x-tw/2+d*tw*.65,b+m])
   }
   const valid=candidates.filter(([x0,y0])=>x0>=3&&x0+tw<w-3&&y0>=13&&y0<h-15&&clear([x0-3,y0-13,x0+tw+3,y0+13],used))
   const choice=valid.find(([u,z])=>clear([u,z-12,u+tw,z+12],borders))??valid[0]
   if(!choice)continue
   const [u,z]=choice
   used.push([u,z-11,u+tw,z+11]);a.labels.push({x:u,y:z,w:tw,id:s.id})
   c.strokeStyle=a.colors.ink+'88';c.beginPath();c.moveTo(Math.min(Math.max(u+tw/2,l),r),Math.min(Math.max(z,t),b));c.lineTo(u+tw/2,z);c.stroke()
   c.beginPath();c.roundRect(u,z-11,tw,22,6);c.fillStyle=a.colors.panel;c.fill()
   c.strokeStyle=a.colors.ink+'50';c.stroke()
   if(active===s.id){c.fillStyle=a.colors.ink;c.fillRect(u+5,z-5,2,10)}
   c.fillStyle=a.colors.ink;c.fillText(title,u+12,z+.5)
  }
 }
 return update
}
