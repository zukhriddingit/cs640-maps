import * as T from 'three'
import {zones,rise,back} from './fabric.ts'
import type {XYZ} from '../../../engine/types.ts'

export type Rect=[number,number,number,number]
export const clear=([x,y,r,t]:Rect,boxes:Rect[])=>!boxes.some(([x0,y0,x1,y1])=>x<x1&&r>x0&&y<y1&&t>y0)
type Chip={id:string,x:number,y:number,w:number}
type Projection=(pt:T.Vector3)=>number[]
// Leaders stay attached in free orbit. Only the five main stations get
// names when the entire loop is in view.
export function annotate(c:CanvasRenderingContext2D,project:Projection,w:number,h:number,used:Rect[],labels:Chip[],ink:string,paper:string,rust:string,active?:string){
 const xy=(p:XYZ)=>project(new T.Vector3(...p))
 c.save()
 for(const [f,name,delta] of [[rise,'Propose',-26],[back,'Feedback',-12]] as const){
  const u=f===rise?.5:.135
  const [x,y]=xy(f(u)),[x1,y1]=xy(f(u+.02))
  const [tx,ty]=xy(f(.5))
  function arrow(x:number,y:number,a:number){
   c.save();c.translate(x,y);c.rotate(a)
   c.beginPath();c.moveTo(9,0);c.lineTo(-6,-6);c.lineTo(-3,0);c.lineTo(-6,6);c.closePath()
   c.fillStyle=rust;c.strokeStyle=paper;c.lineWidth=2;c.stroke();c.fill();c.restore()
  }
  arrow(x,y,Math.atan2(y1-y,x1-x))
  if(f===back){
   const [a,b]=xy(back(.865)),[aa,bb]=xy(back(.885))
   arrow(a,b,Math.atan2(bb-b,aa-a))
  }
  const xx=tx,yy=f===back?xy([0,6,4])[1]+delta:ty+delta
  if(xx<54||xx>w-54||yy<15||yy>h-15)continue
  c.textAlign='center';c.font='600 14px ui-monospace,Menlo,monospace'
  c.strokeStyle=paper;c.lineWidth=5;c.lineJoin='round';c.strokeText(name,xx,yy)
  c.fillStyle=rust;c.fillText(name,xx,yy)
  used.push([xx-44,yy-10,xx+44,yy+10])
 }
 for(const [id,title,start,anchor] of zones){
  const [x,y]=xy(start),[ax,ay]=xy(anchor)
  c.font='600 '+(w>=850?21:17)+'px Charter,"Iowan Old Style",Georgia,serif'
  const tw=Math.ceil(c.measureText(title).width)+18
  const left=Math.min(w-tw-8,Math.max(9,x-tw/2))
  if(ax < -40||ax>w+40||ay < -40||ay>h+40)continue
  const dy=id==='rank'||id==='triangle'?-1:1
  const ty=Math.max(19,Math.min(h-24,y+dy*16))
  const options=[ty,ty+dy*35,ty-dy*35,ay+dy*23,ay-dy*24]
  const z=options.find(v=>v>15&&v<h-16&&clear([left,v-17,left+tw,v+17],used))
  if(z===undefined)continue
  const center=left+tw/2
  c.strokeStyle=rust;c.lineWidth=1
  c.beginPath();c.moveTo(ax,ay);c.lineTo(center,z);c.stroke()
  c.fillStyle=rust;c.beginPath();c.arc(ax,ay,2.6,0,Math.PI*2);c.fill()
  c.fillStyle=paper;c.beginPath();c.roundRect(left,z-15,tw,30,4);c.fill()
  c.strokeStyle=active===id?rust:ink+'30';c.stroke()
  c.fillStyle=active===id?rust:ink;c.textAlign='center';c.fillText(title,center,z+1)
  labels.push({id,x:left,y:z,w:tw});used.push([left,z-16,left+tw,z+16])
 }
 c.restore()
}
