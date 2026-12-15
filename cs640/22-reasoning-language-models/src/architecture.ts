import type {Block,View,XYZ} from '../../../engine/types.ts'

// The middle span opens out at the two interior columns then contracts into the vote.
export const overview:View={direction:[.055,.71,1],padding:1.165}
export const bridge=['start','lane0','lane1','lane2','lane3','vote']
export const entry:XYZ=[-41,14,0], exit:XYZ=[40,14,0]
export const lanes:XYZ[]=[[-24,14,1],[-8,14,-1.3],[8,14,1.3],[24,14,-1]]
export const spans=[23,28,28,23]
export const wireY=(j:number,i:number,n:number)=>14+spans[j]*(.5-(i+.5)/n)

// Each file has a leading result with the source data physically stacked behind it.
// Staggering in depth lets the camera lift individual sheets out for inspection.
export const files=[
  {at:[-40,2,-61],width:16,ids:['sft','demo','mask','base']},
  {at:[-18,3,-62],width:16,ids:['scores','rank','pairs']},
  {at:[4,4,-63],width:16,ids:['policy','batch','plain','mixed','conf','hits']},
  {at:[32,3,-61],width:18,ids:['scale','easy','control','author','common','symbol','repair','fix','apples','pie','golf']},
  {at:[-40,2,6],width:14,ids:['direct','greedy','moves','truth','space','beam']},
  {at:[-30,2,27],width:18,ids:['pure','rule','acc','fmt','texts','probe','roots']},
  {at:[0,2,27],width:18,ids:['warm','pool']},
  {at:[30,3.5,27],width:17,ids:['teacher','student','copy']}
] as const
export const fronts=new Set<string>(files.map(f=>f.ids[0]))
export const printed=new Set(['moves','copy','truth','rank','texts','start'])
export const losses=new Set(['plain','mixed'])
export const sign=(b:Block)=>['scores','roots'].includes(b.id)||b.label.includes('gain (pp)')
const height:Record<string,number>={
  teacher:7.4,student:7,space:5.25,scale:7,easy:6.2,common:6.8,symbol:6,control:6,fix:5.6,
  pairs:5.5,plain:5,mixed:5,rank:2.6,acc:2.8,fmt:2.8,rule:2.8,texts:2.8,truth:2.85
}
const width:Record<string,number>={student:9,copy:10,pool:13,probe:12,roots:14,space:16,beam:16}
const sheetHeight=(id:string)=>height[id]??3.15
export function place(blocks:Block[],n:number){
  const byId=new Map(blocks.map(b=>[b.id,b]))
  for(const file of files){
    const [x,y,z]=file.at
    file.ids.forEach((id,k)=>{
      const b=byId.get(id)!
      const h=sheetHeight(id),w=width[id]??file.width
      b.at=[x,y+(h-sheetHeight(file.ids[0]))*.5+k*.25,z-k*1.05]
      b.size=[w,h]
      b.gap=losses.has(id)?.025:.045
      b.thickness=.94
      if(id==='pool')b.at[1]+=2.8
    })
  }
  for(const [j,p] of lanes.entries()){
    const b=byId.get('lane'+j)!
    const pitch=spans[j]/n, d=Math.min(2.48,pitch)*.915
    b.at=p;b.size=[pitch,spans[j]];b.thickness=d;b.gap=1-d/pitch
  }
  const head=byId.get('start')!,vote=byId.get('vote')!
  head.at=entry;head.size=[5,5];head.thickness=5
  vote.at=exit;vote.size=[8,13];vote.thickness=2;vote.shape='box'
  for(const b of blocks){
    b.plane='xy';b.quantity='rest'
    b.version=JSON.stringify([b.values,b.size,b.at,b.thickness,b.cols,b.label,b.shape])
  }
}

// Comparison scales stay fixed when a switch changes the inputs.
export function scales(blocks:Block[],n:number){
  const top=(ids:string[])=>Math.max(...blocks.filter(b=>ids.includes(b.id)).flatMap(b=>Array.from(b.values,Math.abs)))
  const loss=top(['plain','mixed'])
  const fixed:Record<string,number>={scores:2.5,mask:1,base:12,demo:10,batch:32,vote:n,rule:2,probe:2,acc:1,fmt:1,
    pool:800000,apples:23,golf:16,pie:40,repair:50,fix:20,plain:loss,mixed:loss,teacher:1}
  return new Map(blocks.map(b=>[b.id,fixed[b.id]??(sign(b)?Math.max(.001,...Array.from(b.values,Math.abs)):b.max??1)]))
}

export function shot(ids:string[]):View{
  if(ids.includes('lane0'))return {ids,direction:[.065,.24,1],padding:1.115}
  const file=files.find(f=>f.ids.some(id=>ids.includes(id)))!
  const [x,,z]=file.at
  const layout:Record<string,XYZ>={}
  // Stack on a shallow rake. An extra clearance between charts carries row labels.
  const rows=([...ids] as string[])
  if(ids.join()==='conf,hits')rows.reverse()
  const gap=rows.length>2?2:2.85
  let y=rows.reduce((s,id)=>s+sheetHeight(id)+gap,0)
  for(const [k,id] of rows.entries()){
    const h=sheetHeight(id)
    layout[id]=[x,y-h*.5,z+5+k*.62]
    y-=h+gap
  }
  const set=(a:number[][])=>ids.forEach((id,i)=>layout[id]=[x+a[i][0],a[i][1],z+4+(a[i][2]??0)])
  switch(ids.join()){
    case 'sft,scores,policy,batch':set([[-9.5,11],[9.5,11],[9.5,3,1],[-9.5,3,1]]);break
    case 'moves,direct,greedy,truth':set([[-8,11],[8,11],[-8,3,1],[8,3,1]]);break
    case 'teacher,student,copy':set([[0,13],[-6,3.7,1],[6,3.7,1]]);break
    case 'direct,greedy,vote':set([[-7,11],[-7,3,1],[8,7]]);break
  }
  return {ids,layout,direction:[.15,.34,1],padding:ids.length===1?1.27:ids.length===2?1.32:1.24}
}
