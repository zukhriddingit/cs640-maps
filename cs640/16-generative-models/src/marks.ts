// Local engine extension: scattered points and polylines in the world's own three.js scene.
// The engine draws only grids of cells; a generative model's samples are scattered, so this file adds
// instanced dots and thin lines that follow the engine's focus (dimmed when their owner block is not
// in the current step's focus) and its light/night appearance.
import * as T from 'three'
import type {World} from '../../../engine/index.ts'

type Bridge={scene:T.Scene,focus:Set<string>,stale:boolean,blocks:Map<string,unknown>}
type Mark={obj:T.InstancedMesh|T.LineSegments,owner:string,opacity:number}
const geo=new T.IcosahedronGeometry(1,1)

export class Marks{
  private b:Bridge
  private marks=new Map<string,Mark>()
  private key='#'
  constructor(private world:World){
    this.b=world as unknown as Bridge
  }
  /** The shell installs world.tick after setup returns, so this is called once mount() is done. */
  attach(){
    const prev=this.world.tick
    this.world.tick=dt=>{prev?.(dt);this.sync()}
  }
  /** Force a re-dim on the next frame (after colours or focus change). */
  touch(){this.key='#'}
  /** Dots: positions in world space, one colour each. */
  dots(id:string,owner:string,pos:ArrayLike<number>,colors:string[]|string,size:number,opacity=1){
    const n=pos.length/3
    let m=this.marks.get(id)
    if(m&&(!(m.obj instanceof T.InstancedMesh)||m.obj.instanceMatrix.count<n)){this.remove(id);m=undefined}
    if(!m){
      const mat=new T.MeshStandardMaterial({roughness:.85,metalness:0,transparent:true})
      const mesh=new T.InstancedMesh(geo,mat,Math.max(1,Math.ceil(n*1.2)))
      mesh.frustumCulled=false
      mesh.setColorAt(0,new T.Color())
      this.b.scene.add(mesh)
      m={obj:mesh,owner,opacity}
      this.marks.set(id,m)
    }
    const mesh=m.obj as T.InstancedMesh
    m.owner=owner;m.opacity=opacity
    const mat=new T.Matrix4(),q=new T.Quaternion(),s=new T.Vector3(size,size,size),p=new T.Vector3(),c=new T.Color()
    for(let i=0;i<n;i++){
      mesh.setMatrixAt(i,mat.compose(p.set(pos[3*i],pos[3*i+1],pos[3*i+2]),q,s))
      mesh.setColorAt(i,c.set(typeof colors==='string'?colors:colors[i]))
    }
    mesh.count=n
    mesh.instanceMatrix.needsUpdate=true
    mesh.instanceColor!.needsUpdate=true
    this.key='#';this.b.stale=true
  }
  /** Line segments: pairs of points, flattened. */
  lines(id:string,owner:string,seg:ArrayLike<number>,color:string,opacity=.5){
    let m=this.marks.get(id)
    if(m&&!(m.obj instanceof T.LineSegments)){this.remove(id);m=undefined}
    if(!m){
      const line=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({transparent:true,depthWrite:false}))
      line.frustumCulled=false
      this.b.scene.add(line)
      m={obj:line,owner,opacity}
      this.marks.set(id,m)
    }
    const line=m.obj as T.LineSegments
    m.owner=owner;m.opacity=opacity
    line.geometry.setAttribute('position',new T.Float32BufferAttribute(Array.from(seg),3))
    line.geometry.computeBoundingSphere()
    ;(line.material as T.LineBasicMaterial).color.set(color)
    this.key='#';this.b.stale=true
  }
  hide(id:string){const m=this.marks.get(id);if(m){m.obj.visible=false;this.b.stale=true}}
  show(id:string){const m=this.marks.get(id);if(m&&!m.obj.visible){m.obj.visible=true;this.b.stale=true}}
  remove(id:string){
    const m=this.marks.get(id)
    if(!m)return
    this.b.scene.remove(m.obj);m.obj.geometry!==geo&&m.obj.geometry.dispose()
    ;(m.obj.material as T.Material).dispose();this.marks.delete(id)
  }
  private sync(){
    const f=this.b.focus
    const key=[...f].join(',')
    if(key===this.key)return
    this.key=key
    for(const m of this.marks.values()){
      const live=!f.size||f.has(m.owner)
      const mat=m.obj.material as T.MeshStandardMaterial|T.LineBasicMaterial
      mat.opacity=live?m.opacity:m.opacity*.13
      mat.depthWrite=live&&m.obj instanceof T.InstancedMesh
      m.obj.layers.set(live?0:1)
      m.obj.renderOrder=live?2:-1
    }
    this.b.stale=true
  }
}
