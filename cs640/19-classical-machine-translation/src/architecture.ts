import type {Block,Path,View,XYZ} from '../../../engine/types.ts'

// One left-to-right machine. The two inputs have independent routes.
// The additional examples are filed in depth behind the relevant working face.
export const decks:Record<string,string[]>={
  bitext:['doc docE','letter letterE','sense senseE','motion motionE','jobs gender',
          'meaning transfer direct gen','pairs shared'],
  lex:['post en','counts next','curve','grow growE'],
  opts:['links rects','witch witchE','form formE'],
  events:['bad good bayes'],
  bleu:['grams cf','causal cross loss'],
  b4:['cover features','mbr','first second']
}
export const beam=Array.from({length:6},(_,i)=>'b'+i)
export const primary=['bitext','mono','fr','lex','opts','events',...beam,'out','matches','bleu']
export function station(id:string){
  return Object.keys(decks).find(k=>decks[k].some(row=>row.split(' ').includes(id)))??id
}
export const opening:View={direction:[-.18,.37,1],padding:1.19,ids:primary,focus:[]}
export const highways=['bitext:lex','lex:opts','opts:b0','fr:opts','mono:events','events:b0','b5:out','out:matches','matches:bleu']
export const route=(p:Path)=>p.from.id+':'+p.to.id
export function assemble(blocks:Block[],paths:Path[]){
  const parts=new Map(blocks.map(b=>[b.id,b]))
  const part=(id:string)=>parts.get(id)!
  function place(id:string,at:XYZ,w:number,h:number,d=.52){
    const b=part(id)
    b.at=at;b.size=[w,h];b.thickness=d
    delete b.height
  }
  place('bitext',[-43,10,0],17,11,.55)
  place('fr',[-43,-5,2],22,4,.86)
  place('mono',[-43,-19,0],17,8,.55)
  place('lex',[-16,10,0],18,21,.3)
  part('lex').height=(_,v)=>.24+1.08*v
  part('lex').gap=.042
  place('opts',[9.5,10,0],16,13,.58)
  place('events',[8,-18,0],18,9,.8)
  place('out',[43,-9,1.8],24,4,.86)
  place('matches',[36,-21,0],13,10.6)
  place('bleu',[50,-21,0],10,10.6)
  for(const [j,id] of beam.entries()){
    const h=part(id).values.length
    // Spacing increases with coverage. Retaining more alternatives widens the fan.
    place(id,[23+6.4*j,7,1+.65*j],4.55,h===1?2.7:(2.46+.39*j)*Math.min(5,h),part(id).thickness)
  }
  for(const [parent,files] of Object.entries(decks)){
    const [x,y,z]=part(parent).at
    files.forEach((row,i)=>{
      const ids=row.split(' ')
      for(const [j,id] of ids.entries()){
        const b=part(id)
        const dz=parent==='b4'?-6:parent==='bleu'?-3:0
        const cx=parent==='b4'?39:parent==='bleu'?42:x
        b.at=[cx,y+((ids.length-1)/2-j)*(ids.length>2?2.2:5.8),z+dz-1.35-i*.94-j*.12]
        b.thickness=.38
        if(id!=='links'&&id!=='rects')delete b.height
      }
    })
  }
  for(const id of ['counts','next'])part(id).size[1]=10.4
  for(const id of ['cover','features'])part(id).size[1]=Math.max(3.5,part(id).values.length/5*2.4)
  part('curve').size=[19,4]
  part('loss').size=[12,5]
  part('post').size=[20,10]
  part('en').size=[20,2.5]
  part('opts').gap=.07
  part('events').gap=.055
  part('fr').gap=part('out').gap=.025
  for(const p of paths)delete p.via
  for(const [a,b] of [['fr','opts'],['events','b0']]){
    paths.push({id:'feed-'+a,from:{id:a},to:{id:b},strength:1,color:'#B07A1E'})
  }
}

// Provide room to inspect each mechanism without removing the other stations.
// The engine animates the actual plates from their home position, then returns them.
export function display(view:View,blocks:Block[]):View{
  const ids=view.ids??[]
  if(!ids.length||view.focus?.length===0)return view
  if(ids.length===1)return {...view,direction:ids[0]==='features'?[.1,.19,1]:[.07,.16,1],padding:1.24}
  const key=ids[0],layout:Record<string,XYZ>={}
  const portrait=(x:number,y:number,z:number,coords:number[][])=>{
    coords.forEach(([u,v,w=0],i)=>layout[ids[i]]=[x+u,y+v,z+w])
  }
  let padding=view.padding??1.32
  let direction:XYZ=view.direction??[.1,.18,1]
  if(ids.length===2&&['letter','sense','motion','form','jobs','doc','grow','witch'].includes(key)){
    const [x,y,z]=blocks.find(b=>b.id===station(key))!.at
    const gap=key==='witch'?4.7:3.9
    portrait(x,y,z+5,[[0,gap],[0,-gap,.7]])
    padding=key==='witch'||key==='jobs'?1.21:1.28
  }else if(key==='direct'||key==='transfer'){
    const rows:Record<string,XYZ>={meaning:[-43,18,6],transfer:[-43,13,5],direct:[-43,8,4],gen:[-43,3,5]}
    for(const id of ids)layout[id]=rows[id]
  }else if(key==='pairs')portrait(-43,10,5,[[-5,0],[5,0]])
  else if((key==='bitext'||key==='mono')&&ids.length===2){
    layout.bitext=[-43,1,5];layout.mono=[-23,1,5];padding=1.23
  }else if(key==='doc')portrait(-43,10,4,[[0,9],[0,4],[0,-5]])
  else if(key==='bad')portrait(8,-17,5,[[0,6],[0,0],[0,-6]])
  else if(key==='mono')portrait(-19,-16,5,[[0,6],[0,-2],[0,-7]])
  else if(key==='fr')portrait(-16,9,6,[[0,9],[0,0],[0,-8.6]])
  else if(key==='counts')portrait(-16,10,6,[[-8,0],[8,0]])
  else if(key==='lex'){
    layout.curve=[-16,-6,1];direction=[.04,.16,1];padding=1.23
  }else if(key==='links')portrait(10,10,4,[[0,2],[0,-5]])
  else if(key==='b0'){direction=[-.035,.12,1];padding=1.23}
  else if(key==='cover'){portrait(36,6,7,[[-8.5,0],[8.5,0]]);padding=1.15}
  else if(key==='first')portrait(39,7,6,[[0,3],[0,-3]])
  else if(key==='out')portrait(41,-10,5,[[0,6],[0,-3]])
  else if(key==='grams')portrait(42,-19,4,[[0,3.5],[0,-3.5]])
  else if(key==='causal'||key==='cross')portrait(42,-20,4,[[-7,0],[7,0]])
  return {...view,padding,layout,direction}
}
