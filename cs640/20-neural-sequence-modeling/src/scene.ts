import type {Block,Path,Ref,View,XYZ} from '../../../engine/types.ts'
import {compute,compact,pct,X,O,type Run} from './model.ts'
export const family='#3C5A99'
function quantity(id:string):Block['quantity']{
  if(/^(source|target|order|back|teacher|rayName|.*previous|.*win)$/.test(id))return 'rest'
  if(['ppl','bleu','paper','metric','lag0','lag1','best','tree','mbr','corpus','loss','grams0','grams1','parents','branches','fork','odds'].includes(id))return 'rest'
  if(['base','rev','train'].includes(id))return 'error'
  if(['a','p','B.p','sA','tA','xA','tP','utility','pairs','bits','slots','ray'].includes(id)||/^(B\.)?d?[ifo]$/.test(id))return 'share'
  return 'signed'
}
export const overview:View={direction:[.055,.19,1],padding:1.17}
export function scene(run:Run,r:ReturnType<typeof compute>){
  const blocks:Block[]=[],paths:Path[]=[]
  const {tables,x,att}=r
  function place(id:string,x:number,y:number,z:number,w:number,h:number,col:string,priority=0,opts:Partial<Block>={}){
    const tab=tables[id],{rows,label,detail,cap,source}=tab
    const values=rows[0].flatMap((_,j)=>rows.map(a=>a[j]))
    const cols=rows.length
    blocks.push({id,label,color:col,quantity:quantity(id),at:[x,y,z],size:[w,h],plane:'xy',values,cols,source,detail,priority,
      gap:.071,thickness:.26,order:'column',caption:(i,v)=>cap?cap(i%cols,Math.floor(i/cols)):compact(v),...opts})
  }
  function wire(a:string|Ref,b:string|Ref,color:string,via?:XYZ[],extra:Partial<Path>={}){
    const from=typeof a==='string'?{id:a}:a,to=typeof b==='string'?{id:b}:b
    paths.push({id:'wire'+paths.length,from,to,color,via,strength:.62,...extra})
  }
  const chain=(s:string,col:string)=>s.split(' ').forEach((id,i,all)=>{if(i)wire(all[i-1],id,col)})
  function rail(s:string,X:number,Y:number,Z:number,w:number,h:number,dy:number,c:string,priority=0){
    s.split(' ').forEach((id,i)=>place(id,X,Y-i*dy,Z,w,h,c,priority))
  }
  // Two translations run along X. Register both encoders and both outputs on
  // identical columns. Detail tensors sit on shelves behind their parent.
  const left=-23,right=6,w=21.5,waist=(left+right)/2
  const tower={gap:.21,thickness:1.34}
  for(const [prefix,y,z] of [['B.',13,-1],['',-7,3]] as const){
    place(prefix?'order':'source',left,y-4.95,z,w,2,family,3,{thickness:.55})
    place(prefix+'h',left,y,z,w,7,family,8,tower)
    place(prefix?'B.d':'ctx',right,y,z,w,7,family,8,tower)
    place(prefix+'pwin',right,y-4.95,z,w,2,family,3,{thickness:.55})
    for(const [side,ids] of ['e i f g o c','previous b di df dg do dc'].entries()){
      ids.split(' ').forEach((k,j)=>{
        place(prefix+k,side?right:left,y+.95,-3-j*.85+(prefix?0:4),w-1,2.3,family,0,{size:[w-3,2.6],thickness:.23})
      })
    }
  }
  place('B.v',waist,13,-1,1.85,4,family,12,{thickness:1.35})
  place('B.mem',waist,13,-2.3,1.55,3.8,family)
  rail('B.u B.p',right,12.5,-4,17,1.5,1.9,family)
  // Only the last encoder column initializes the fixed decoder. The fan
  // represents the state transfer, not independent decoder coordinates.
  for(let k=0;k<12;k++){
    const v={id:'B.v',index:k}
    wire({id:'B.h',index:k*x.length+x.length-1},v,family,undefined,{id:'inlet'+k,flow:k%4===1})
    wire(v,{id:'B.d',index:k*r.fixed.ds.length},family,undefined,{id:'outlet'+k,flow:k%4===1})
  }
  // Keep recurrent detail in depth. The open air above the lower model is
  // reserved for the actual soft alignment, one weighted arch per route.
  for(const [i,ids] of ['k v mem ray','d join q query u p target odds loss'].entries()){
    ids.split(' ').forEach((id,j)=>{
      const cols=tables[id].rows.length
      place(id,(i?right:left)+(j%3-1)*6.5,-7.25-Math.floor(j/3)*1.65,-3,cols===1?1.2:5.8,1.3,family)
    })
  }
  rail('score a',left,-6.4,-2,4,2.7,3.3,family)
  for(const [j,ds] of att.ds.entries()){
    ds.a.forEach((v,i)=>{
      const a=left+w*((i+.5)/x.length-.5),b=right+w*((j+.5)/att.ds.length-.5)
      if(!run.open)return
      const arch:XYZ[]=Array.from({length:11},(_,l)=>{
        const u=Math.PI*(l+1)/12,reach=Math.sin(u)
        return [a+(b-a)*(1-Math.cos(u))/2,-3.8+reach*(4.25+.107*(b-a)),3+reach*(1.4+3*j/att.ds.length)]
      })
      wire({id:'h',index:i},{id:'ctx',index:j},family,arch,{
        id:'beam'+j+'-'+i,strength:v,flow:v>.04,label:'Source → context',source:'Slides 20–24 · local attention LSTM',
        detail:()=>({name:X[x[i]]+' → '+O[ds.best],value:pct(v),how:'Source '+(i+1)+' contributes this share at prediction '+(j+1)+'.',inputs:[{id:'a',index:i*att.ds.length+j},...ds.h.map((_,k)=>({id:'h',index:k*x.length+i}))]})
      })
    })
  }
  // Three low banks, with their own baselines, beneath the translation tracks.
  place('pairs',-32,-19,2,4.4,3.5,family)
  place('corpus',-25.3,-19.2,2,7.5,2.1,family)
  rail('back lag0 lag1 train base rev',-27,-17.9,-3,12,.53,.71,family)
  place('tree',-9,-17.8,2,8,1,family)
  place('fork',-9,-19.9,2,11,2.4,family)
  rail('best parents branches utility mbr',-9,-18,-3,10,.55,.8,family)
  for(const [i,id] of ['ppl','bleu','paper'].entries())
    place(id,3.4+i*4.7,-20.8,2,4,1.5,family,0,{plane:'xz',quantity:'custom',gap:.46,max:1,tint:()=>family,height:(_,v)=>v*[.59,.114,.09][i]})
  rail('grams0 grams1 metric bits slots',8,-18,-3,11,.55,.8,family)
  // Transformer wing. The three distinct access masks face the viewer,
  // their Q,K,V and deeper operations recede like pages behind each mask.
  for(const [i,s] of ['s','t','x'].entries()){
    const y=12.1-12.8*i,z=-1+i*1.75
    place(s+'A',28,y,z,7.4,7.1,family,5,{thickness:.65,gap:.12})
    const main=['N','Q','K','V','S','M','O','R'].map(c=>s+c)
    const tail=s==='x'?['teacher','tL','tP','tPwin']:[s+'E',s+'I',...['F','U','G','W','H'].map(c=>s+c)]
    ;[...main,...tail].forEach((id,j)=>{
      const k=j%3
      place(id,28+k*1.3,y+.4+k*.45,z-1.3-j*.5,7.4,6.4,family,0,{thickness:.14})
    })
  }
  // Parameter banks are tucked under their corresponding model.
  for(const [k,prefix] of ['B.','','T.'].entries()){
    const params=Object.keys(tables).filter(id=>(id.endsWith('weight')||id.endsWith('bias')||id.endsWith('_l0')||id==='T.P')&&
      (prefix?id.startsWith(prefix):!id.startsWith('B.')&&!id.startsWith('T.')))
    const n=Math.ceil(params.length/(k===2?6:2))
    params.forEach((id,i)=>{
      const x=k===2?28:(i<n?left:right)
      const y=k===2?-15.7-Math.floor(i/n)*.82:k===1?-10.1:10.55
      place(id,x+((i%n+.5)/n-.5)*(k===2?8:18),y,-7,(k===2?7:17)/n,.66,family)
    })
  }
  // Details connect only in the views where both ends are being inspected.
  for(const ids of ['p odds','h v','score a','sQ sS sA','sK sS','sV sM','sN sV','xQ xA','xK xA','xR tH','tW tH','f c','parents branches','tree fork best','target back','source e'])chain(ids,family)
  return {blocks,paths}
}
// Spread selected components forward, leaving all other cells in their original positions.
export function shot(layout:string,blocks:Block[]):View{
  if(!layout)return overview
  const rows=layout.split('/').map(s=>s.split(' '))
  const find=(id:string)=>blocks.find(b=>b.id===id)!
  const dim=(s:string)=>find(s).size
  const heights=rows.map(a=>Math.max(...a.map(s=>dim(s)[1])))
  const coords:Record<string,XYZ>={}
  const gap=layout==='ray/pwin'?9:2.35
  let y=(heights.reduce((a,b)=>a+b,0)+(rows.length-1)*gap)/2
  rows.forEach((a,i)=>{
    let x=-(a.reduce((n,id)=>n+dim(id)[0],0)+(a.length-1)*1.25)/2
    for(const id of a){
      const [w]=dim(id)
      coords[id]=[x+w/2+1.4,y-heights[i]/2+3.6,18]
      x+=w+1.25
    }
    y-=heights[i]+gap
  })
  if(layout==='p odds'||layout==='parents branches')
    return {ids:rows.flat(),layout:coords,direction:[.045,.1,1],padding:1.193}
  return {ids:rows.flat(),layout:coords,direction:[.082,.205,1],padding:1.24}
}
