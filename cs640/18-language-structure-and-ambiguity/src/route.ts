import {Vector3} from 'three'
import type {XYZ} from '../../../engine/types.ts'
import {paper,type Mode} from '../../../engine/appearance.ts'

// The route follows chapter order. It is separate from the solid edges used by the examples.
type Stop=[name:string,start:number,anchor:XYZ]
const stops:Stop[]=[
 ['Sentence',0,[-18,3.42,10]],
 ['Tagging',3,[-28,10.25,5]],
 ['Word links',10,[-29,26.47,4]],
 ['Parsing',13,[29,26.19,4]],
 ['Grammar',20,[28,13.64,5]],
 ['CKY',26,[10.7,22.7,2]],
 ['Best parse',31,[0,44.8,-3]]
]
const bends:XYZ[][]=[
 [[-40,3.42,10],[-40,10.25,5]],
 [[-40,10.25,5],[-40,26.47,4]],
 [],
 [[40,26.19,4],[40,13.64,5]],
 [[17,13.64,5],[17,22.7,2]],
 [[10.7,29,-1],[0,29,-1]]
]
export const destinations=stops.map(s=>s[1])
type XY=number[]
type Box={x:number,y:number,w:number,id:string}
export function tour(c:CanvasRenderingContext2D,project:(p:Vector3)=>XY,labels:Box[],mode:Mode,w:number,h:number,lit?:string){
 const {ink,panel,sky}=paper[mode],moss=mode==='light'?'#436D32':'#B3D8A3'
 const xy=(a:XYZ)=>project(new Vector3(...a))
 const pos=stops.map(([, ,a])=>xy(a))
 const overlaps=(x:number,y:number,width:number)=>labels.some(b=>Math.abs(y-b.y)<29&&x+width/2>b.x&&x-width/2<b.x+b.w)
 c.save()
 c.lineCap='round';c.lineJoin='round'
 for(const [i,via] of bends.entries()){
  const path=[pos[i],...via.map(xy),pos[i+1]]
  c.beginPath()
  for(const [x,y] of path)c.lineTo(x,y)
  c.strokeStyle=sky+'ce';c.lineWidth=3.5;c.stroke()
  c.setLineDash([3,5]);c.strokeStyle=moss;c.lineWidth=1.65;c.stroke();c.setLineDash([])
  const j=i===5?2:i===1||i===3||i===4?1:0
  const [x,y]=path[j],[p,q]=path[j+1]
  const a=i===2?.78:.5
  if(Math.hypot(p-x,q-y)>(j===0?160:38)){
   c.save();c.translate(x+(p-x)*a,y+(q-y)*a);c.rotate(Math.atan2(q-y,p-x))
   c.fillStyle=moss;c.beginPath();c.moveTo(6,0);c.lineTo(-5,-4.6);c.lineTo(-5,4.6);c.closePath();c.fill();c.restore()
  }
 }
 c.font='600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
 for(const [i,[text]] of stops.entries()){
  const [x,y0]=pos[i],id='tour-'+i
  const width=Math.ceil(c.measureText(text).width)+42
  if(x<width/2||x>w-width/2||y0<10||y0>h-15)continue
  const y=[y0,y0-31,y0+31].find(y=>y>=13&&y<=h-16&&!overlaps(x,y,width))
  if(!y)continue
  const left=x-width/2
  c.fillStyle=panel;c.lineWidth=lit===id?2:1;c.strokeStyle=lit===id?moss:ink+'66'
  c.beginPath();c.roundRect(left,y-13,width,26,13);c.fill();c.stroke()
  c.fillStyle=moss;c.beginPath();c.arc(left+13,y,10,0,Math.PI*2);c.fill()
  c.fillStyle=panel;c.fillText(String(i+1),left+13,y+.5)
  c.fillStyle=ink;c.fillText(text,x+9,y+.5)
  labels.push({x:left,y,w:width,id})
 }
 c.restore()
}
