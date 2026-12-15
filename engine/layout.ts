import { Vector3, Box3, Matrix4, Quaternion } from 'three'
import type {Block, XYZ} from './types.ts'

export function cell(b:Block,i:number) {
  const dx=b.size[0]/b.cols, dy=b.size[1]/Math.ceil(b.values.length/b.cols)
  const h=b.height?.(i,b.values[i])??b.thickness??Math.min(dx,dy)*.48
  const x=(i%b.cols+.5)*dx-b.size[0]/2
  const y=(Math.floor(i/b.cols)+.5)*dy-b.size[1]/2
  const z=b.height?h/2:0
  const pos=new Vector3(...b.at), size=new Vector3(dx*(1-(b.gap??.09)),dy*(1-(b.gap??.09)),Math.max(.012,Math.abs(h)))
  if(b.plane==='xy') pos.add(new Vector3(x,-y,z))
  else {pos.add(new Vector3(x,z,y));size.set(size.x,size.z,size.y)}
  return {pos,size}
}
export function fit(boxes: Box3[], aspect:number, direction:XYZ, padding=1.25) {
  const dir=new Vector3(...direction).normalize()
  const turn=new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(dir,new Vector3(),new Vector3(0,1,0)))
  const inv=turn.clone().invert()
  const b=new Box3()
  for(const box of boxes) for(let j=0;j<8;j++)
    b.expandByPoint(new Vector3(...(['x','y','z'] as const).map((key,k)=> (j&(1<<k)?box.min:box.max)[key])).applyQuaternion(inv))
  const s=b.getSize(new Vector3())
  return {target:b.getCenter(new Vector3()).applyQuaternion(turn),dir,span:Math.max(s.y,s.x/aspect,.25)*padding}
}
