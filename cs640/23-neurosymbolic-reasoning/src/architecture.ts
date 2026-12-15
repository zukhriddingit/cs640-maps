import type {XYZ,View} from '../../../engine/types.ts'
import type {Part} from './scene.ts'

// Looking down the central aisle. The left-hand staircase lifts a proposal
// to the upper span. A lower return brings the result past the reviewer.
// The small experiments live beneath the relevant stations, like plan drawers.
const locations:Record<string,XYZ>={
 features:[-20,6,-5],hidden:[-20,12,-11],rank:[-20,18,-17],training:[-20,2,0],
 triangle:[20,16,-14],facts:[20,6,-5],
 graph:[-32,6,15],disks:[-32,2.4,24],pegs:[-32,1.4,24],moves:[-32,1.4,28.6],
 trial:[-13.5,.8,8],length:[-13.5,.8,22],
 standard:[-32,.7,10],thinking:[-32,.7,17],effort:[-32,.7,24],
 default:[-32,.4,14],recipe:[-32,.4,22],
 board:[-23,.35,17],linear:[-39,.35,10],nonlinear:[-39,.35,17],errors:[-39,.35,24],
 rule:[0,3,2.5],draft:[0,5.8,9],gap:[-8.7,3.4,15],gate:[0,3.4,15],writer:[8.7,3.4,15],
 scores:[-8.6,1,23],votes:[-2.9,1,22.12],valid:[2.8,1,22.12],label:[8,1,23],
 cn0:[0,.2,8],cn1:[0,.2,15],cn2:[0,.2,22],refine0:[0,.7,11],refine1:[0,.7,19],
 ag:[-20,.35,-13],bench0:[-4,.5,-16],bench1:[-4,.5,-9],
 tree0:[20,3.5,-19],tree1:[20,2.5,-15],tree2:[20,1.5,-11],tree3:[20,.5,-7],
 rights:[25,4.5,17],access:[32,4.5,17],leak:[39,4.5,17],
 calls:[28,1.45,25],tests:[37.8,1.45,25]
}
export const exposed=new Set('graph disks pegs moves features hidden rank training triangle D facts draft gap gate writer scores votes valid label rights access leak calls tests'.split(' '))
export const overview:View={ids:['graph','moves','pegs','rank','features','triangle','facts','rights','leak','calls','tests','label'],focus:[],direction:[.072,.79,1],padding:1.235}
export const barRows=new Set('standard thinking effort default recipe linear nonlinear errors length training ag cn0 cn1 cn2 refine0 refine1 bench0 bench1'.split(' '))
export const gauges:Record<string,number>={features:1,hidden:1,rank:1,rule:2,draft:63,gap:63,gate:1,writer:1,scores:1,label:3,calls:12}
export function arrange(b:Part){
 const id=b.id
 const dest=locations[id]
 const src=b.at
 if(dest)b.at=[...dest]
 if(id==='triangle'||id==='D'){
  const transform=([x,,z]:XYZ):XYZ=>[20+(x-26)*1.43,10+(6-z)*1.22,-11-(6-z)*.75]
  if(id==='D')b.at=transform(src)
  else {
   b.points=b.points!.map(transform)
   b.sizes=b.sizes!.map(()=>[1.7,1.7,1.7])
  }
 }else if(id==='graph'){
  b.points=b.points!.map(([x,y,z])=>[x-7,3.1+y*.74+(7.5-z)*.52,20.5-(7.5-z)*.77])
 }else if(b.points&&dest){
  b.points=b.points.map(pt=>pt.map((p,i)=>p+dest[i]-src[i]) as XYZ)
 }
 if(!b.points&&b.shape!=='sphere')b.thickness=.34
 if(id==='rank'||id==='hidden'||id==='features'){
  b.size=[id==='rank'?18:21,3.75];b.thickness=1.05
 }
 if(id==='facts'){b.size=[23,6.3];b.thickness=.68}
 if(id==='draft')b.size=[15,2.9]
 if(id==='hidden')b.caption=(_,v)=>v.toFixed(2).replace(/^(-?)0\./,'$1.')
 if(id==='features')b.caption=(_,v)=>String(+v.toFixed(2))
 if(id==='rank')b.caption=(i,v)=>['BC','CA','AB'][i]+' '+ +(v*100).toFixed(2)+'%'
 if(id==='gap'){b.size=[5,6];b.cols=4}
 if(id==='gate')b.size=[10,6]
 if(id==='rule')b.size=[14,4]
 if(id==='calls')b.size=[10.8,4]
 if(id==='tests')b.size=[7.6,4]
 if(['rights','access','leak'].includes(id)){b.size=[6.4,5];b.gap=.075}
 if(id==='trial')b.size=[13,11]
 if(barRows.has(id)){
  b.size=[id==='length'?15:id==='ag'?15:Math.max(b.size[0],16),id==='length'?9:id==='training'?3.5:5.3]
  b.thickness=.25
  b.gap=.025
 }
}
export function camera(step:number,view:View){
 const close=(direction:XYZ,padding:number)=>Object.assign(view,{direction,padding})
 if(step===2)close([.12,1.32,1],1.37)
 if(step===3)close([.08,2,1],1.33)
 if(step===4)close([.055,1.13,1],1.2)
 if(step===5)close([.06,1.48,1],1.18)
 if(step===6)close([.04,3.8,1],1.25)
 if([7,8,10,20,21,22,34].includes(step))close([.025,4.1,1],1.25)
 if(step===12)close([.016,4.7,1],1.16)
 if(step===13)close([.22,1.6,1],1.28)
 if(step===14||step===19)close([.07,1.7,1],1.25)
 if(step===18)close([.07,1.75,1],1.26)
 if([23,24,35].includes(step))close([.055,1.03,1],1.23)
 if(step===25)close([.075,1.06,1],1.21)
 if(step===26){view.ids?.push('features','hidden');close([.102,.97,1],1.12)}
 if(step===27)close([.045,3.2,1],1.26)
 if(step>=29&&step<=33){
  view.ids=['rights','access','leak','tests','calls']
  close([.065,1.67,1],1.29)
 }
}
