import * as T from 'three'
import type {World,Ref,Block,XYZ} from '../../../engine/index.ts'
import {cell} from '../../../engine/index.ts'
import {paper,type Mode} from '../../../engine/appearance.ts'
import {zones,X,HELM_X,VOY_X,type Tints,type Tone} from './scene.ts'
import {NAMES,ACTIONS,fmt,POLICIES} from './model.ts'
import {K,type State,type Computed} from './state.ts'

// Local adapter to the engine's private drawing state. Geometry, picking, flights and the
// render loop stay with World; this file adds colour overrides and subject-aware annotations.
type Entry={spec:Block,mesh:T.InstancedMesh,box:T.Box3}
type Bridge={
 blocks:Map<string,Entry>
 links:Map<string,{curve:T.Curve<T.Vector3>,line:{layers:T.Layers},spec:{from:Ref,to:Ref}}>
 ctx:CanvasRenderingContext2D,w:number,h:number,cam:T.PerspectiveCamera,focus:Set<string>,mode:Mode,
 labels:{x:number,y:number,w:number,id:string}[],span:number,stale:boolean,
 paint:()=>void,colorize:(e:Entry)=>void,hover?:Ref,selected?:Ref
}
export const tones={
 light:{marine:'#1E7F78',ink:'#1C1B19',pale:'#A9D0CB',soft:'#6FA9A3',rest:'#FFFFFF',sand:'#55524C',vermilion:'#E2452B'},
 night:{marine:'#4DB3A9',ink:'#ECE8DF',pale:'#2F5E5A',soft:'#37736D',rest:'#262A30',sand:'#B9B4AA',vermilion:'#F0603F'}
}
const mix=(a:string,b:string,t:number)=>{
 const ca=new T.Color(a),cb=new T.Color(b)
 return '#'+ca.lerp(cb,Math.max(0,Math.min(1,t))).getHexString()
}
const ui='600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
const mono='13px ui-monospace, "SF Mono", Menlo, monospace'

export function overlay(world:World,get:()=>{st:State,c:Computed,tints:Tints},go:(title:string)=>void){
 const b=world as unknown as Bridge
 const color=new T.Color()
 const resolve=(t:Tone|number,mode:Mode)=>{
  const k=tones[mode]
  if(typeof t==='number')return mix(paper[mode].rest,k.marine,Math.min(1,t/7)*.92)
  return k[t]
 }
 const colorize=b.colorize.bind(b)
 b.colorize=e=>{
  colorize(e)
  const f=get().tints[e.spec.id]
  if(!f)return
  for(let i=0;i<e.mesh.count;i++){
   const t=f(i)
   if(t===undefined)continue
   e.mesh.setColorAt(i,color.set(resolve(t,b.mode)))
  }
  e.mesh.instanceColor!.needsUpdate=true
 }
 const select=world.onSelect
 world.onSelect=r=>{
  if(r.id.startsWith('zone-'))go(zones[Number(r.id.slice(5))].step)
  else select?.(r)
 }
 const paint=b.paint.bind(b)
 b.paint=()=>{
  const all=b.blocks,overview=!b.focus.size
  // The engine labels only what this map marks as worth a chip; captions stay.
  b.blocks=new Map([...all].map(([id,e])=>[id,(overview||(e.spec.priority??0)<0)?{...e,spec:{...e.spec,label:''}}:e]))
  try{paint()}finally{b.blocks=all}
  extras()
 }
 function extras(){
  const {ctx:c,w,h,cam,focus,mode}=b,{st,c:data}=get()
  const ink=paper[mode].ink,panel=paper[mode].panel,dim=paper[mode].dim,marine=tones[mode].marine
  const overview=!focus.size
  const project=(p:T.Vector3)=>{const v=p.clone().project(cam);return [(v.x+1)*w/2,(1-v.y)*h/2,v.z] as const}
  const xy=(p:XYZ)=>project(new T.Vector3(...p))
  const placed:number[][]=b.labels.map(l=>[l.x,l.y-12,l.x+l.w,l.y+12])
  const free=(x0:number,y0:number,x1:number,y1:number)=>x0>4&&x1<w-4&&y0>4&&y1<h-4&&!placed.some(([a,bb,cc,d])=>x0<cc&&x1>a&&y0<d&&y1>bb)
  const visible=(id:string)=>{const e=b.blocks.get(id);return !!e&&e.mesh.layers.isEnabled(0)&&(overview||focus.has(id))}
  function chip(x:number,y:number,text:string,opts:{align?:'left'|'right'|'center',font?:string,tone?:string,id?:string,force?:boolean,fill?:string}={}){
   c.font=opts.font??mono
   const tw=Math.ceil(c.measureText(text).width)+12
   const left=opts.align==='right'?x-tw:opts.align==='left'?x:x-tw/2
   if(!opts.force&&!free(left,y-11,left+tw,y+11))return false
   placed.push([left,y-11,left+tw,y+11])
   c.fillStyle=opts.fill??panel;c.strokeStyle=opts.tone??ink;c.globalAlpha=1
   c.beginPath();c.roundRect(left,y-10.5,tw,21,3);c.fill()
   c.globalAlpha=opts.tone?.9:.22;c.lineWidth=1;c.stroke();c.globalAlpha=1
   c.fillStyle=opts.tone??ink;c.textBaseline='middle';c.textAlign='left';c.fillText(text,left+6,y+.5)
   if(opts.id)b.labels.push({x:left,y,w:tw,id:opts.id})
   return true
  }
  c.save()
  if(overview){
   // Numbered stops along the tour, in lecture order.
   const pts=zones.map(z=>xy(z.at))
   c.setLineDash([3,5]);c.lineWidth=1.6;c.strokeStyle=marine;c.globalAlpha=.85
   c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
   c.setLineDash([]);c.globalAlpha=1
   zones.forEach((z,i)=>{
    const [x,y]=pts[i]
    c.font=ui
    const tw=Math.ceil(c.measureText(z.name).width)+42
    if(x<tw/2||x>w-tw/2||y<14||y>h-14)return
    c.fillStyle=panel;c.strokeStyle=ink+'55';c.lineWidth=1
    c.beginPath();c.roundRect(x-tw/2,y-13,tw,26,13);c.fill();c.stroke()
    c.fillStyle=marine;c.beginPath();c.arc(x-tw/2+13,y,10,0,Math.PI*2);c.fill()
    c.fillStyle=panel;c.textAlign='center';c.textBaseline='middle';c.fillText(String(i+1),x-tw/2+13,y+.5)
    c.fillStyle=ink;c.fillText(z.name,x+9,y+.5)
    b.labels.push({x:x-tw/2,y,w:tw,id:'zone-'+i})
   })
   c.restore();return
  }
  const row=(id:string,r:number,text:string,side:'left'|'right'='left',pad=.5)=>{
   const e=b.blocks.get(id)
   if(!e||!visible(id))return
   const sp=e.spec,rows=Math.ceil(sp.values.length/sp.cols)
   const z=sp.at[2]-sp.size[1]/2+(r+.5)*sp.size[1]/rows
   const x=side==='left'?sp.at[0]-sp.size[0]/2-pad:sp.at[0]+sp.size[0]/2+pad
   const [px,py]=xy([x,sp.at[1],z])
   chip(px,py,text,{align:side==='left'?'right':'left'})
  }
  const colTop=(id:string,col:number,text:string,dz=-.7)=>{
   const e=b.blocks.get(id)
   if(!e||!visible(id))return
   const sp=e.spec
   const x=sp.at[0]-sp.size[0]/2+(col+.5)*sp.size[0]/sp.cols
   const [px,py]=xy([x,sp.at[1],sp.at[2]-sp.size[1]/2+dz])
   chip(px,py,text)
  }
  // Islands: matrix rows and columns, the history test's rows.
  if(visible('P')){
   NAMES.forEach((nm,i)=>row('P',i,'from '+nm))
   NAMES.forEach((nm,j)=>colTop('P',j,'to '+nm,-.45))
  }
  if(visible('hist')){
   const pairs=st.memory===2
   NAMES.forEach((nm,i)=>row('hist',i,(pairs?nm+'→(B,G)':nm+'→G'),'right'))
   NAMES.forEach((nm,j)=>colTop('hist',j,nm.slice(0,1),-.45))
  }
  // Wakes: the time axis.
  if(['wake0','wake1','wake2'].some(visible)){
   for(const k of [0,5,10,15]){
    const z=5.4-(k+.5)*1.5
    const [px,py]=xy([X[0]-3.3,2.5,z])
    chip(px,py,k===0?'now':'+'+k+' steps',{align:'right'})
   }
   for(let s=0;s<3;s++){
    if(!visible('wake'+s))continue
    const [px,py]=xy([X[s]-.75,2.5,5.8])
    chip(px,py+16,NAMES[s],{font:ui})
   }
  }
  // Voyages: ledger rows.
  const tape:[string,string][]=[['tapeR','Rₜ₊₁  cargo'],['tapeW','γᵏ  spoilage'],['tapeD','γᵏ · R'],['tapeG','Gₜ  return']]
  for(const [id,t] of tape)if(visible(id))row(id,0,t,'left',.4)
  for(let s=0;s<3;s++)if(visible('mc'+s))row('mc'+s,0,NAMES[s],'left',.4)
  if(visible('mc0')){
   const e=b.blocks.get('mc2')!.spec
   const n=data.marks.length
   for(const i of [0,Math.round((n-1)/2),n-1]){
    const x=e.at[0]-e.size[0]/2+(i+.5)*e.size[0]/n
    const [px,py]=xy([x,1.2,e.at[2]+1.5])
    chip(px,py+6,'n = '+data.marks[i])
   }
  }
  // Helm: weights on the backup diagram, q values beside the action nodes, leaf names.
  const edge=(id:string,text:string,t=.5,tone?:string)=>{
   const l=b.links.get(id)
   if(!l||!l.line.layers.isEnabled(0))return
   const [px,py]=project(l.curve.getPoint(t))
   chip(px,py,text,{tone})
  }
  if(visible('broot')){
   const root=st.start,m=st.mdp,opt=!!st.opt&&data.L
   const q=opt?data.L!.qstar:data.q
   const best=q[0][root]>=q[1][root]?0:1
   for(let a=0;a<2;a++){
    edge('bpi'+a,opt?(a===best?'max':'—'):'π='+fmt(a?m.pi[root]:1-m.pi[root]),.45,opt&&a===best?marine:undefined)
    for(let j=0;j<3;j++)if(m.P[a][root][j]>0)edge('bp'+a+j,fmt(m.P[a][root][j]),.55)
    const ae=b.blocks.get('bact')!
    const p=cell(ae.spec,a).pos
    const [px,py]=xy([p.x+(a?1.1:-1.1),p.y,p.z])
    chip(px,py,ACTIONS[a]+'  ℛ='+fmt(m.R[a][root])+'  q='+fmt(q[a][root]),{align:a?'left':'right',tone:opt&&a===best?marine:undefined})
   }
   const le=b.blocks.get('bleaf')!
   for(let i=0;i<6;i++){
    const p=cell(le.spec,i).pos
    const [px,py]=xy([p.x,p.y-1.25,p.z])
    chip(px,py,NAMES[i%3])
   }
  }
  if(visible('league')){
   POLICIES.forEach((code,r)=>row('league',r,code.split('').join(' '),'right',.35))
   colTop('league',2,'B G C · D drift, S steer',-1.15)
   row('lgstar',0,'v*','right',.35);row('lgpi',0,'your π','right',.35)
   NAMES.forEach((nm,j)=>colTop('league',j,nm,-.4))
  }
  if(visible('rstate')){
   for(const [k,label] of [['hs','search'],['hw','wait'],['ls','search'],['lw','wait'],['lre','recharge']] as const){
    const e=b.blocks.get('ra-'+k)
    if(!e)continue
    const [px,py]=xy(e.spec.at)
    chip(px,py-17,label+'  q*='+fmt(data.robot.q[k]),{tone:Math.abs(data.robot.q[k]-data.robot.v[data.robot.T[k].from])<1e-9?marine:undefined})
   }
   for(const [id,l] of b.links){
    if(!id.startsWith('rp-')||!l.line.layers.isEnabled(0))continue
    const k=id.slice(3,-1) as keyof typeof data.robot.T,j=Number(id.slice(-1))
    const t=data.robot.T[k]
    const lab=(k==='hs'?(j===0?'α':'1−α'):k==='ls'?(j===1?'β':'1−β'):'1')+', '+fmt(t.rew[j],1)
    const [px,py]=project(l.curve.getPoint(.55))
    chip(px,py,lab)
   }
  }
  // Gridworld: special squares and optimal moves (all ties).
  if(visible('gridS')||visible('gridR')){
   for(const id of ['gridR','gridS']){
    if(!visible(id))continue
    const e=b.blocks.get(id)!
    for(const [i,t] of [[1,'A'],[3,'B'],[21,'A′'],[13,'B′']] as const){
     const {pos,size}=cell(e.spec,i)
     const [px,py]=xy([pos.x,e.spec.at[1]+Math.max(0,(e.spec.height?.(i,e.spec.values[i])??0)),pos.z-size.z*.3])
     chip(px,py-14,t,{font:ui,force:true})
    }
   }
   if(visible('gridS')){
    const e=b.blocks.get('gridS')!,ties=data.grid.ties
    c.strokeStyle=panel;c.fillStyle=panel;c.lineWidth=2
    for(let i=0;i<25;i++){
     const {pos}=cell(e.spec,i),top=e.spec.height!(i,e.spec.values[i])
     const base=new T.Vector3(pos.x,e.spec.at[1]+top+.02,pos.z)
     ;[[0,-1],[1,0],[0,1],[-1,0]].forEach(([dx,dz],a)=>{
      if(!ties[i][a])return
      const [x0,y0]=project(base.clone().add(new T.Vector3(dx*.42,0,dz*.42)))
      const [x1,y1]=project(base.clone().add(new T.Vector3(dx*.8,0,dz*.8)))
      const ang=Math.atan2(y1-y0,x1-x0)
      c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke()
      c.beginPath();c.moveTo(x1,y1);c.lineTo(x1-6*Math.cos(ang-.45),y1-6*Math.sin(ang-.45));c.lineTo(x1-6*Math.cos(ang+.45),y1-6*Math.sin(ang+.45));c.closePath();c.fill()
     })
    }
   }
  }
  // Golf: tee, hole, sand.
  for(const id of ['golfP','golfD']){
   if(!visible(id))continue
   const e=b.blocks.get(id)!,gf=data.golf
   const at=(i:number)=>{const {pos}=cell(e.spec,i);return [pos.x,(e.spec.height!(i,e.spec.values[i])),pos.z] as XYZ}
   const hole=gf.hole[1]*gf.w+gf.hole[0],tee=gf.tee[1]*gf.w+gf.tee[0]
   const [hx,hy0,hz]=at(hole)
   const [fx,fy]=xy([hx,hy0,hz]),[tx,ty]=xy([hx,hy0+2.2,hz])
   c.strokeStyle=ink;c.lineWidth=1.4;c.beginPath();c.moveTo(fx,fy);c.lineTo(tx,ty);c.stroke()
   c.fillStyle=tones[mode].vermilion;c.beginPath();c.moveTo(tx,ty);c.lineTo(tx+13,ty+5);c.lineTo(tx,ty+10);c.closePath();c.fill()
   const [ex,ey]=xy(at(tee))
   chip(ex,ey-16,'tee',{font:ui})
   if(id==='golfP'){
    const s=gf.sand[Math.floor(gf.sand.length/2)]
    const [sx,sy]=xy(at(s))
    chip(sx,sy+16,'sand · −∞')
   }
  }
  c.restore()
 }
 return {
  /** Re-run the per-instance colours (after a theme switch or a data change). */
  recolor(){for(const e of b.blocks.values())b.colorize(e);b.stale=true}
 }
}
export {HELM_X,VOY_X}
