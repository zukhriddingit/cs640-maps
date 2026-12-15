import * as T from 'three'
import {cell} from '../../../engine/layout.ts'
import type {Part} from './scene.ts'
import {barRows,gauges} from './architecture.ts'
import type {XYZ} from '../../../engine/types.ts'

// Local xz strips are physical, not screen-space strokes. A strip always
// has a zero baseline even when its sample is zero, or the camera rotates.
export function measures(scene:T.Scene){
 const rust=new T.MeshBasicMaterial(),error=new T.MeshBasicMaterial(),rule=new T.MeshBasicMaterial(),ink=new T.MeshBasicMaterial()
 const marks=new Map<string,T.Group>()
 const cube=new T.BoxGeometry(),coin=new T.CylinderGeometry(.5,.5,.5,32)
 const black=new T.MeshBasicMaterial({color:0x262321}),white=new T.MeshBasicMaterial({color:0xfffefa})
 function update(b:Part){
  const prev=marks.get(b.id)
  if(prev){
   prev.children.forEach(obj=>(obj as T.InstancedMesh).dispose())
   scene.remove(prev);marks.delete(b.id)
  }
  const id=b.id
  const tiles=new T.Group()
  const batches=new Map<T.Material,T.Matrix4[]>()
  function mark(mat:T.Material,at:XYZ,size:XYZ){
   if(!size.every(v=>v>0))return
   if(!batches.has(mat))batches.set(mat,[])
   batches.get(mat)!.push(new T.Matrix4().makeScale(...size).setPosition(...at))
  }
  for(let i=0;i<b.values.length;i++){
   const value=b.values[i]
   if(id==='disks'){
    const [x,y,z]=b.points![i],d=b.sizes![i][0]
    mark(rust,[x,y+.03,z],[d+.044,.33,d+.044])
   }
   if(b.points||id==='D')continue
   const p=cell(b,i),{x,z}=p.pos,y=p.pos.y+p.size.y/2+.018,w=p.size.x,d=p.size.z
   if(barRows.has(id)){
    const frac=value/b.max!,height=d*.645*frac,zero=z+.21*d
    mark(rule,[x,y,zero],[w,.025,.04])
    mark(rust,[x,y+.02,zero-height/2],[Math.min(w*(id==='training'?.72:.46),1.63),.05,height])
    if(id==='training'&&i===Number(b.label.split(' ').at(-1)))mark(ink,[x,y+.04,z+d*.375],[w*.98,.04,d*.12])
   }else if(id in gauges){
    const signed=id==='hidden',width=w*.8,frac=value/gauges[id],l=width*frac/(signed?2:1)
    const start=signed?x:x-width/2,base=z+d*.32,thick=Math.min(.24,d*.066)
    mark(rule,[x,y,base],[width,.02,thick*.53])
    if(signed)mark(ink,[x,y+.03,base],[.035,.022,.36])
    mark(rust,[start+l/2,y+.02,base],[Math.abs(l),.04,thick])
   }
   if(['rights','access'].includes(id)&&value)mark(rust,[x,y,z-d*.38],[w*.7,.038,d*.085])
   if(id==='board'&&value!==0){
    mark(rule,[x,y,z],[w*.62,.1,w*.62])
    mark(value===1?black:white,[x,y+.035,z],[w*.54,.1,w*.54])
   }
   if(id==='trial'&&'R1AB'.includes(String.fromCharCode(value)))mark(rust,[x,y,z+d*.36],[w*.63,.02,d*.095])
   if(['facts','votes','tests','valid'].includes(id)&&value)mark(rust,[x,y,z+d*.35],[w*.64,.04,Math.min(d*.06,.16)])
   if((['gap','leak'].includes(id)&&value>0)||(['facts','votes','tests','valid'].includes(id)&&!value)||id==='moves'&&b.caption?.(i,value)==='×'){
    mark(error,[x-w*.38,y+.013,z-d*.36],[w*.15,.042,d*.14])
   }
  }
  for(const [mat,matrices] of batches){
   const mesh=new T.InstancedMesh(id==='disks'||id==='board'?coin:cube,mat,matrices.length)
   matrices.forEach((m,i)=>mesh.setMatrixAt(i,m))
   tiles.add(mesh)
  }
  if(tiles.children.length){marks.set(id,tiles);scene.add(tiles)}
 }
 function show(ids:Set<string>,night:boolean){
  rust.color.set(night?'#EB9B74':'#9A4A2C')
  error.color.set(night?'#FF7050':'#E2452B')
  rule.color.set(night?'#767878':'#D3CFC8')
  ink.color.set(night?'#E6E3DC':'#27231F')
  for(const [id,g] of marks)g.visible=ids.has(id)
 }
 return {show,update}
}
