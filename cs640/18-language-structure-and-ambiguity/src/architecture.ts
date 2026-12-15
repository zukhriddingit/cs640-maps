import type {Block,Path,XYZ,View} from '../../../engine/types.ts'

// A section through the model. x runs along the sentence, y is height, +z faces the reader.
// Each wing has its own local coordinates, so a change of scale preserves the individual steps.
type Bay=[x:number,y:number,z:number,scale:number,originX:number,originY:number,originZ:number]
const bays:Record<string,Bay>={
  prob: [-28,6.5,6,.55,-49.45,6,-22],
  hmm:  [-28,14.65,4,.92,-21,0,-20],
  jet:  [-30.35,28.9,4,.59,-29,5,19],
  // More examples sit behind the front sections. They separate in an orbit.
  ner:  [-28,3,-9,.69,3,0,-20],
  derive:[28,7.75,6,.535,-49,2.6,1],
  graph:[28,19.8,4,.65,27,3.8,-20],
  dep:  [30,31.8,4,.73,0,5,19],
  eval: [28,4,-9,.95,29,-2,19],
  cat:  [28,10,-9,.61,-49,-15,1],
  growth:[0,2.5,-13,.87,29,6.2,19],
  left: [-11.4,33.5,-2.8,.96,-24,0,2],
  right:[11.4,33.5,-2.8,.96,24,0,2]
}
export const overview:View={direction:[.115,.26,1],padding:1.106}
function place([x,y,z]:XYZ,[cx,cy,cz,s,ox,oy,oz]:Bay):XYZ{
 return [cx+(x-ox)*s,cy+(y-oy)*s,cz+(z-oz)*s]
}
export function arrange(blocks:Block[],links:Path[],area:Record<string,string>,n:number){
 for(const b of blocks){
  const bay=bays[area[b.id]]
  if(bay){
   const s=bay[3],height=b.height
   b.at=place(b.at,bay)
   b.size=[b.size[0]*s,b.size[1]*s]
   if(height)b.height=(i,v)=>s*height(i,v)
   b.thickness=s*1.05
   if(b.id==='vit')b.size[1]*=1.055
   if(b.id==='parseval')b.at=[-11.4,31.3,-2.8]
  }
  // Each span is a solid tread. The run narrows in depth as well as width.
  if(/^c\d+$/.test(b.id)){
   const d=Number(b.id.slice(1)),rise=16.8/n
   b.at=[0,4.35+(d-.5)*rise,0]
   b.size=[32*b.cols/n,rise]
   b.thickness=2+13*(n-d)/(n-1)
   b.gap=.055
   b.label='Spans · '+d
  }
 }
 for(const p of links){
  const group=area[p.from.id],bay=bays[group]
  if(bay&&p.via&&group===area[p.to.id])p.via=p.via.map(point=>place(point,bay))
 }
}
