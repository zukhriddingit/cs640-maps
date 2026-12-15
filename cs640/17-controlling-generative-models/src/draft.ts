// Local adapter on top of the shared engine (no engine changes; the idea is copied from map 05's draft.ts):
//  * blocks whose instances sit at explicit positions and sizes (sample dots, posts, bars on a ring),
//  * bundles of line segments drawn as real geometry (trajectory threads, arrows, frames),
//  * dimming of that extra geometry with the engine's focus, so a step's subject stays in front.
// The engine still owns picking, hover cards, flights, focus, flows and the render loop.
import * as T from 'three'
import {LineSegments2} from 'three/addons/lines/LineSegments2.js'
import {LineSegmentsGeometry} from 'three/addons/lines/LineSegmentsGeometry.js'
import {LineMaterial} from 'three/addons/lines/LineMaterial.js'
import type {World,Block,XYZ,Ref} from '../../../engine/index.ts'

export type Part=Omit<Block,'values'|'cols'|'size'>&{points:XYZ[],sizes:XYZ[],colors:string[],shadow?:boolean,glow?:number}
type Entry={shadow:T.Mesh,mesh:T.InstancedMesh,box:T.Box3,spec:Block}
export type Inside={blocks:Map<string,Entry>,cam:T.PerspectiveCamera,scene:T.Scene,ctx:CanvasRenderingContext2D,w:number,h:number,
  focus:Set<string>,mode:'light'|'night',colors:{ink:string,panel:string,sky:string,rest:string,dim:string},stale:boolean,
  hover?:Ref,selected?:Ref,paint:()=>void,position:(r:Ref)=>T.Vector3,labels:{x:number,y:number,w:number,id:string}[],
  links:Map<string,{spec:{from:Ref,to:Ref,id:string},curve:T.Curve<T.Vector3>,line:{layers:T.Layers}}>,
  flight?:{time:number}}
/** A bundle of segments: [a, b] pairs with one colour per segment. group = the block ids it belongs with. */
export type Bundle={id:string,group:string[],segs:number[],colors:number[],width:number,opacity:number,dashed?:boolean,order?:number}

export class Draft{
  a:Inside
  world:World
  bundles=new Map<string,{line:LineSegments2,spec:Bundle}>()
  points=new Map<string,XYZ[]>()
  constructor(world:World){
    this.world=world
    const a=this.a=world as unknown as Inside
    const base=a.position.bind(a)
    a.position=r=>{
      const pts=this.points.get(r.id)
      if(pts&&r.index!==undefined&&pts[r.index]){
        const e=a.blocks.get(r.id)!
        return new T.Vector3(...pts[r.index]).add(e.mesh.position)
      }
      return base(r)
    }
    a.scene.onBeforeRender=()=>{
      for(const {line,spec} of this.bundles.values()){
        const on=!a.focus.size||spec.group.some(g=>a.focus.has(g))
        line.layers.set(on?0:1)
        const m=line.material as LineMaterial
        m.opacity=spec.opacity*(on?1:.16)
      }
    }
  }
  get mode(){return this.a.mode}
  /** Create or update a block whose instances have explicit centres and sizes. */
  place(p:Part){
    const n=p.points.length
    const ver=JSON.stringify([p.points,p.sizes,p.colors,this.a.mode])
    const spec:Block={...p,values:Array(n).fill(1),cols:n,size:[.001,.001],quantity:'custom',tint:i=>p.colors[i]??p.colors[0],version:ver}
    this.points.set(p.id,p.points)
    this.world.block(spec)
    const e=this.a.blocks.get(p.id)!
    const m=new T.Matrix4()
    e.box.makeEmpty()
    p.points.forEach((pt,i)=>{
      const c=new T.Vector3(...pt),s=new T.Vector3(...p.sizes[i]).max(new T.Vector3(.001,.001,.001))
      e.mesh.setMatrixAt(i,m.compose(c,new T.Quaternion(),s))
      e.box.expandByPoint(c.clone().addScaledVector(s,.5)).expandByPoint(c.clone().addScaledVector(s,-.5))
    })
    const mat=e.mesh.material as unknown as T.MeshStandardMaterial
    mat.emissive.set(this.a.colors.rest).multiplyScalar(this.a.mode==='night'?.12:(p.glow??.12))
    e.mesh.instanceMatrix.needsUpdate=true
    e.mesh.computeBoundingSphere()
    e.shadow.visible=!!p.shadow
    if(!p.shadow)e.shadow.layers.disableAll();else e.shadow.layers.set(1)
    this.a.stale=true
  }
  drop(id:string){if(this.world.has(id))this.world.remove(id);this.points.delete(id)}
  bundle(b:Bundle){
    let entry=this.bundles.get(b.id)
    if(!entry){
      const mat=new LineMaterial({linewidth:b.width,transparent:true,depthWrite:false,vertexColors:true,dashed:!!b.dashed,dashSize:.25,gapSize:.18})
      const line=new LineSegments2(new LineSegmentsGeometry(),mat)
      line.renderOrder=b.order??5
      line.frustumCulled=false
      this.a.scene.add(line)
      entry={line,spec:b};this.bundles.set(b.id,entry)
    }
    entry.spec=b
    const mat=entry.line.material as LineMaterial
    mat.linewidth=b.width;mat.dashed=!!b.dashed
    entry.line.geometry.dispose()
    const g=new LineSegmentsGeometry()
    g.setPositions(b.segs.length?b.segs:[0,0,0,0,0,0])
    g.setColors(b.colors.length?b.colors:[0,0,0,0,0,0])
    entry.line.geometry=g
    if(b.dashed)entry.line.computeLineDistances()
    entry.line.visible=b.segs.length>0
    this.a.stale=true
  }
  unbundle(id:string){
    const e=this.bundles.get(id)
    if(!e)return
    this.a.scene.remove(e.line);e.line.geometry.dispose();(e.line.material as LineMaterial).dispose();this.bundles.delete(id)
  }
}
/** Hex colour to linear-ish RGB triple for vertex colours (three converts sRGB hex on set). */
export function rgb(hex:string){const c=new T.Color(hex);return [c.r,c.g,c.b]}
