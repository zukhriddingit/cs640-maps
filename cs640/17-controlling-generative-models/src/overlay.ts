// Subject-aware annotation on top of the engine's label pass: numbered zone badges and the tour route in
// the overview; titles, ticks and value notes for the parts in focus.
import * as T from 'three'
import type {Draft} from './draft.ts'
import {zones,FAMILY,type Tag} from './scene.ts'

const serif='600 15px Charter,"Iowan Old Style","Palatino Linotype",Georgia,serif'
const ui='600 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
const mono='13px ui-monospace, "SF Mono", Menlo, monospace'

export function overlay(d:Draft,get:()=>Tag[],go:(step:string)=>void){
 const b=d.a
 const select=d.world.onSelect
 void select
 const paint=b.paint.bind(b)
 b.paint=()=>{
  const all=b.blocks,overview=!b.focus.size
  b.blocks=new Map([...all].map(([id,e])=>[id,(overview||(e.spec.priority??0)<0)?{...e,spec:{...e.spec,label:''}}:e]))
  try{paint()}finally{b.blocks=all}
  extras(overview)
 }
 function extras(overview:boolean){
  const {ctx:c,w,h,cam,focus,mode}=b
  const ink=b.colors.ink,panel=b.colors.panel,fam=FAMILY[mode]
  const project=(p:T.Vector3)=>{const v=p.clone().project(cam);return [(v.x+1)*w/2,(1-v.y)*h/2,v.z] as const}
  const placed:number[][]=b.labels.map(l=>[l.x,l.y-12,l.x+l.w,l.y+12])
  const free=(x0:number,y0:number,x1:number,y1:number)=>x0>4&&x1<w-4&&y0>4&&y1<h-4&&!placed.some(([a,bb,cc,dd])=>x0<cc&&x1>a&&y0<dd&&y1>bb)
  c.save()
  if(overview){
   const pts=zones.map(z=>project(new T.Vector3(...z.at)))
   c.setLineDash([4,6]);c.lineWidth=1.8;c.strokeStyle=fam;c.globalAlpha=.9
   c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
   c.setLineDash([]);c.globalAlpha=1
   zones.forEach((z,i)=>{
    c.font=serif.replace('15px','19px')
    const tw=Math.ceil(c.measureText(z.name).width)+50
    const x=Math.max(tw/2+8,Math.min(w-tw/2-8,pts[i][0])),y=Math.max(20,Math.min(h-60,pts[i][1]))
    c.fillStyle=panel;c.strokeStyle=ink;c.lineWidth=1;c.globalAlpha=1
    c.beginPath();c.roundRect(x-tw/2,y-16,tw,32,16);c.fill();c.globalAlpha=.3;c.stroke();c.globalAlpha=1
    c.fillStyle=fam;c.beginPath();c.arc(x-tw/2+16,y,11.5,0,Math.PI*2);c.fill()
    c.font=ui;c.fillStyle=panel;c.textAlign='center';c.textBaseline='middle';c.fillText(String(i+1),x-tw/2+16,y+.5)
    c.font=serif.replace('15px','19px');c.fillStyle=ink;c.textAlign='left';c.fillText(z.name,x-tw/2+33,y+1)
    b.labels.push({x:x-tw/2,y,w:tw,id:'zone-'+i})
   })
   c.restore();return
  }
  const order={title:0,label:1,note:2,tick:3}
  for(const t of [...get()].sort((p,q)=>order[p.kind]-order[q.kind])){
   if(!t.group.some(g=>focus.has(g)))continue
   const [px,py0,pz]=project(new T.Vector3(...t.at))
   if(pz>1||px<-20||px>w+20)continue
   const py=py0+(t.dy??0)
   c.font=t.kind==='title'?serif:t.kind==='label'?'500 '+mono:mono
   const tw=Math.ceil(c.measureText(t.text).width)+12,th=t.kind==='title'?26:21
   const align=t.align??'center'
   const left=align==='right'?px-tw:align==='left'?px:px-tw/2
   if(!free(left,py-th/2,left+tw,py+th/2))continue
   placed.push([left,py-th/2,left+tw,py+th/2])
   c.fillStyle=panel;c.globalAlpha=t.kind==='tick'?.82:.95
   c.beginPath();c.roundRect(left,py-th/2,tw,th,3);c.fill();c.globalAlpha=1
   if(t.kind!=='tick'){c.strokeStyle=t.color??ink;c.globalAlpha=t.color?.85:.22;c.lineWidth=1;c.stroke();c.globalAlpha=1}
   c.fillStyle=t.color??ink;c.textBaseline='middle';c.textAlign='left';c.fillText(t.text,left+6,py+.5)
  }
  c.restore()
 }
}
