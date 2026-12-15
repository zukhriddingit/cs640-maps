import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {contact} from '../../../engine/materials.ts'
import type {XYZ} from '../../../engine/types.ts'
import {range} from './lab.ts'

const vec=(p:XYZ)=>new T.Vector3(...p)
export const rise=(t:number):XYZ=>[-12+24*t,17.55+4.5*Math.sin(Math.PI*t),-17]
export const back=(t:number):XYZ=>[15*Math.cos(Math.PI*t),5.55-2.55*Math.sin(Math.PI*t),-3+18*Math.sin(Math.PI*t)]
export const zones:[string,string,XYZ,XYZ][]=[
 ['rank','Neural proposer',[-20,23,-18],[-20,18,-17]],
 ['triangle','Symbolic geometry',[20,26,-18],[20,22,-17]],
 ['graph','Hanoi',[-32,1.1,32],[-32,1.2,29]],
 ['gate','Proof reviewer',[0,1.1,30],[0,1,26]],
 ['access','Agent loop',[32,1,32],[32,1,28]]
]

// The span and return rail denote the common strategy. No fictitious
// scores travel from the geometry example to the induction experiment.
export function fabricate(scene:T.Scene){
 const group=new T.Group()
 scene.add(group)
 const layers:Record<string,T.BufferGeometry[]>={paper:[],rim:[],rust:[]}
 const shadows:ReturnType<typeof contact>[]=[]
 function slab(x:number,y:number,z:number,w:number,h:number,d:number,finish='paper',r=.13){
  const b=new RoundedBoxGeometry(w,h,d,2,Math.min(r,h/2)).translate(x,y,z)
  layers[finish].push(b)
 }
 function pill(x:number,y:number,z:number,r:number,h:number,finish='paper'){
  layers[finish].push(new T.CylinderGeometry(r,r,h,36).toNonIndexed().translate(x,y,z))
 }
 function footing(x:number,z:number,w:number,d:number){
  const m=contact()
  m.position.set(x+.4,.035,z+.25);m.scale.set(w+3,d+3,1)
  m.material.uniforms.radius.value.set(2/(w+3),2/(d+3))
  group.add(m);shadows.push(m)
  slab(x,.46,z,w,.72,d,'paper',.26)
  slab(x,.4,z,w+.05,.1,d+.05,'rim')
 }
 function legs(x:number,z:number,w:number,h:number,d:number){
  for(const dx of [-1,1])for(const dz of [-1,1]){
   const px=x+dx*(w/2-.9),pz=z+dz*(d/2-.8)
   pill(px,h/2,pz,.31,h-.15)
   pill(px,h-.54,pz,.46,.29,'rim')
  }
 }
 function deck(x:number,y:number,z:number,w:number,d:number){
  legs(x,z,w,y,d)
  slab(x,y-.5,z,w,.85,d,'paper',.18)
  slab(x,y-.99,z,w-.24,.15,d-.24,'rim')
 }
 // Staggered racks, real elevations for the three layers.
 footing(-20,-10,24,22)
 for(const [i,y] of [5.48,11.48,17.48].entries()){
  const z=-5-6*i
  deck(-20,y,z,i===2?19.7:22.6,4.75)
  const n=[6,8,3][i],dx=[21/6,21/8,6][i]
  for(const j of range(n)){
   const x=-20+dx*(j-(n-1)/2)
   pill(x,y+.35,z+2.03,.25,.67,'rust')
   pill(x,y+.74,z+2.03,.33,.1)
  }
 }
 // A drafting easel with a rule along its front edge.
 footing(20,-10,26,22)
 deck(20,5.64,-5,24.5,7.35)
 deck(20,9.1,-11,23.2,2.3)
 for(const k of range(45))slab(9+k*.5,9.16,-10.25,.042,.04,k%2?.27:.54,'rim')
 for(const x of [9.5,30.5])slab(x,4.76,-16,1.08,7.8,1.08)
 slab(20,8.63,-16,22.6,.54,1.5)
 // The review deck and two smaller experiments leave open floor between them.
 footing(0,17,24,20)
 deck(0,3.2,15,23,7.55)
 deck(0,5.58,9,16.5,3.85)
 footing(-32,19,20.4,22)
 deck(-32,1.25,24,19,5.65)
 deck(-32,1.2,28.6,19,3.4)
 footing(32,21,22,16)
 deck(32,4.28,17,21.65,6.6)
 deck(32,1.21,25,19.8,5)
 function pipe(f:(t:number)=>XYZ,r:number,finish:string,offset:XYZ=[0,0,0]){
  const path=new T.CatmullRomCurve3(range(41).map(i=>vec(f(i/40)).add(vec(offset))))
  layers[finish].push(new T.TubeGeometry(path,88,r,10,false).toNonIndexed())
 }
 for(const f of [rise,back]){
  for(const dz of [-.62,.62])pipe(f,.33,'paper',[0,-.29,dz])
  pipe(f,.244,'rust')
  for(const i of [0,.25,.75,1]){
   const [x,y,z]=f(i)
   if(f===rise)slab(x,y-.42,z,.39,.43,1.58,'rim')
  }
 }
 // Tall bearing at the right end of the proposal bridge.
 for(const x of [10.8,12]){
  pill(x,8.92,-17,.32,17)
  pill(x,17.41,-17,.57,.48,'rim')
 }
 // Converging looms replace unreadable all-to-all lines at the whole-map scale.
 const loom:T.BufferGeometry[]=[]
 for(const [row,n,z,y,dx] of [[0,6,-5,6,21/6],[1,8,-11,12,21/8],[2,3,-17,18,6]]){
  for(const j of range(n))for(const direction of [-1,1]){
   if(!row&&direction<0||row===2&&direction>0)continue
   const pt=new T.Vector3((j-(n-1)/2)*dx-20,y,z)
   const end=new T.Vector3(-20,y+direction*3,z-direction*3)
   const path=new T.CubicBezierCurve3(pt,pt.clone().add(new T.Vector3(0,2*direction,-2*direction)),end.clone().add(new T.Vector3(pt.x+20,0,0)),end)
   loom.push(new T.TubeGeometry(path,26,.062,8,false).toNonIndexed())
  }
 }
 layers.rust.push(...loom)
 // A small light ring travels the two spans in order. Pause motion when requested.
 const bead=new T.Mesh(new T.SphereGeometry(.48,18,12),new T.MeshBasicMaterial())
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 group.add(bead)
 const items=Object.entries(layers).map(([finish,list])=>{
  const geo=mergeGeometries(list)
  const m=new T.Mesh(geo,new T.MeshStandardMaterial({roughness:.96,metalness:0}))
  group.add(m)
  list.forEach(x=>x.dispose())
  return {m,finish}
 })
 function move(elapsed:number){
  const t=(elapsed/7.5)%1
  const u=t<.42?t/.42:(t-.42)/.58
  const p=(t<.42?rise:back)(u*u*(3-2*u))
  bead.position.set(...p)
  bead.position.y+=.24
 }
 function draw(whole:boolean,night:boolean,sky:string){
  bead.visible=whole&&!reduced.matches
  bead.material.color.set(night?'#FFDEBD':'#783009')
  const face=night?['#414852','#777875','#DD936C']:['#fffefa','#b3a99c','#9A4A2C']
  for(const {m,finish} of items){
   const ink=face[['paper','rim','rust'].indexOf(finish)]
   m.layers.set(whole?0:1)
   m.material.color.set(ink)
   m.material.emissive.set(whole?'#000':sky).multiplyScalar(.91)
   if(!whole)m.material.color.multiplyScalar(night?.026:.035)
  }
  for(const shadow of shadows){
   shadow.material.uniforms.ground.value.set(sky)
   shadow.material.uniforms.alpha.value=whole?.185:.05
  }
 }
 return {draw,move}
}
