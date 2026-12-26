import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { cell,fit } from './layout.ts'
import type { Block, Path, Ref, View, TreeNode } from './types.ts'

import {Line2} from 'three/addons/lines/Line2.js'
import {LineMaterial} from 'three/addons/lines/LineMaterial.js'
import {LineGeometry} from 'three/addons/lines/LineGeometry.js'
import {contact,outline,surface,table} from './materials.ts'
import {palette,paper,shareColor,signedColor,type Mode} from './appearance.ts'
import type {Theme} from './types.ts'

type Quantity=NonNullable<Block['quantity']>
type Entry={spec:Block,mesh:T.InstancedMesh<T.BufferGeometry,ReturnType<typeof surface>>,box:T.Box3,
  shadow:ReturnType<typeof contact>,kind:Quantity,peak:number}
type Link={spec:Path,line:Line2,curve:T.Curve<T.Vector3>,box:T.Box3}
const identity=new T.Quaternion()
const cube=new T.BoxGeometry(), ball=new T.SphereGeometry(.5,18,12)
const fov=22, cone=2*Math.tan(fov*Math.PI/360)
const key=(r?:Ref)=>r?r.id+'@'+(r.index??''):''
export class World {
  private scene=new T.Scene()
  private renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"high-performance"})
  private cam=new T.PerspectiveCamera(fov,1,.01,20000)
  private floor=table()
  private mode:Mode='light'
  private colors=paper.light
  private get span(){return cone*this.cam.position.distanceTo(this.orbit.target)}
  onScale?:(scales:{label:string,kind:Quantity,peak:number}[])=>void
  private orbit:OrbitControls
  private blocks=new Map<string,Entry>()
  private links=new Map<string,Link>()
  private dirty=new Set<string>()
  private overlay=document.createElement('canvas')
  private ctx=this.overlay.getContext('2d')!
  private labels:{x:number,y:number,w:number,id:string}[]=[]
  private mark=new T.InstancedMesh(cube,outline(),4096)
  private dots=new T.InstancedMesh(ball,new T.MeshBasicMaterial({color:0xffffff}),2048)
  private w=1
  private h=1
  private focus=new Set<string>()
  private sweep:string[]=[]

  private fraction=0
  private traced?:Ref
  private hover?:Ref
  private selected?:Ref
  private view?:View
  private flight?:{moves:[Entry,T.Vector3,T.Vector3][],from:T.Vector3,start:T.Vector3,zoom:number,goal:ReturnType<typeof fit>,time:number}
  private stale=true
  private renderPending=true
  private pointer?:[number,number]
  private held=false
  private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  private elapsed=0
  private clock=0
  private ray=new T.Raycaster()
  onHover?:(r:Ref|undefined,x:number,y:number)=>void
  onSelect?:(r:Ref)=>void
  onFree?:()=>void
  tick?:(dt:number)=>void

  constructor(private host:HTMLElement,private flow:string,private theme?:Theme){
    const keyLight=new T.DirectionalLight(0xffffff,2.04)
    keyLight.position.set(-5,10,3)
    const fill=new T.HemisphereLight(0xffffff,0xe3d9ce,1.34)
    keyLight.layers.enableAll();fill.layers.enableAll()
    this.scene.add(this.floor,keyLight,fill)
    this.renderer.autoClear=false
    const canvas=this.renderer.domElement
    canvas.addEventListener('webglcontextrestored',()=>{this.stale=true})
    const local=(e:PointerEvent):[number,number]=>{
      const rect=canvas.getBoundingClientRect()
      return [e.clientX-rect.left,e.clientY-rect.top]
    }
    host.append(canvas,this.overlay)
    this.overlay.style.pointerEvents='none'
    this.cam.position.set(0,0,5000)
    this.orbit=new OrbitControls(this.cam,canvas)
    this.orbit.minDistance=.08
    this.orbit.maxDistance=15000
    this.orbit.zoomToCursor=true
    this.orbit.addEventListener('start',()=>{
      if(this.flight)this.fly(1)
      this.view=undefined
      this.onFree?.()
      this.clearHover()
    })
    this.orbit.addEventListener('change',()=>{this.stale=true})
    for(const mesh of [this.dots,this.mark]){
      // The outline shader reads instanceColor even before the first pick.
      mesh.setColorAt(0,new T.Color())
      mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=20;this.scene.add(mesh)
    }
    this.mark.renderOrder=30
    let sx=0,sy=0
    canvas.onpointerdown=e=>{sx=e.clientX;sy=e.clientY;this.held=true;this.clearHover()}
    canvas.onpointerup=e=>{
      this.held=false
      if(e.button===0&&Math.hypot(sx-e.clientX,sy-e.clientY)<5){
        const ref=this.pick(...local(e))
        if(ref)this.onSelect?.(ref)
      }
    }
    canvas.onpointercancel=()=>{this.held=false}
    canvas.onpointermove=e=>{if(!this.held)this.pointer=local(e)}
    canvas.onpointerleave=()=>this.clearHover()
    new ResizeObserver(()=>this.resize()).observe(host)
    this.appearance(this.mode)
    this.resize()
    this.renderer.setAnimationLoop(this.draw)
  }
  private resize(){
    const w=this.w=Math.max(1,this.host.clientWidth),h=this.h=Math.max(1,this.host.clientHeight)
    const ratio=Math.min(2,devicePixelRatio)
    this.renderer.setPixelRatio(ratio);this.renderer.setSize(w,h,false)
    this.overlay.width=w*ratio;this.overlay.height=h*ratio
    this.ctx.setTransform(ratio,0,0,ratio,0,0)
    this.cam.aspect=w/h
    this.floor.material.uniforms.pixel.value=this.mark.material.uniforms.pixel.value=ratio
    for(const e of this.blocks.values())e.mesh.material.mapsUniforms.pixel.value=ratio
    this.cam.updateProjectionMatrix()
    if(this.view)this.frame(this.view,true)
    this.stale=true
  }
  appearance(mode:Mode){
    this.mode=mode
    const colors=this.colors=palette(mode,this.theme)
    this.renderer.setClearColor(colors.sky,1)
    const u=this.floor.material.uniforms
    u.ink.value.set(colors.ink);u.paper.value.set(colors.sky)
    for(const e of this.blocks.values())this.colorize(e)
    this.style()
  }
  private colorize(e:Entry){
    const {spec:b,mesh,peak,kind}=e
    const u=mesh.material.mapsUniforms
    u.ground.value.set(this.colors.sky);u.ink.value.set(this.colors.ink)
    u.focus.value.set(this.colors.focus);u.pixel.value=this.renderer.getPixelRatio()
    const col=new T.Color()
    for(let i=0;i<mesh.count;i++){
      const v=b.values[i]
      switch(kind){
        case 'custom':
          col.set(b.tint?.(i,v)??(v<0?b.negative??b.color:b.color))
          col.multiplyScalar(.065+.935*Math.pow(Math.min(1,Math.abs(v)/(peak||1)),.57))
          break
        case 'rest':col.set(this.colors.rest);break
        case 'error':col.set('#E2452B');break
        case 'signed':col.set(signedColor(v,peak));break
        default:col.set(shareColor(v,peak,this.mode))
      }
      mesh.setColorAt(i,col)
    }
    mesh.instanceColor!.needsUpdate=true
  }
  block(b:Block){
    if(!b.values.length||b.cols<1)throw Error('Empty block '+b.id)
    const old=this.blocks.get(b.id)
    if(old && b.version!==undefined && b.version===old.spec.version&&old.mesh.count===b.values.length){old.spec=b;return}
    const previous=old?.mesh.position.clone()
    if(old && (old.mesh.count!==b.values.length||old.spec.shape!==b.shape))this.remove(b.id)
    let e=this.blocks.get(b.id)
    if(!e){
      const geo=(b.shape==='sphere'?ball:cube).clone()
      const mesh=new T.InstancedMesh(geo,surface(b.shape==='sphere'),b.values.length)
      if(previous)mesh.position.copy(previous)
      mesh.name=b.id
      const shadow=contact()
      this.scene.add(mesh,shadow)
      e={spec:b,mesh,shadow,box:new T.Box3(),kind:'rest',peak:0}
      this.blocks.set(b.id,e)
    }
    e.spec=b
    const {mesh,box}=e
    box.makeEmpty()
    let peak=0,negative=false
    const mat=new T.Matrix4(),phase=new Float32Array(mesh.count)
    for(let i=0;i<mesh.count;i++){
      const {pos,size}=cell(b,i), v=b.values[i]
      if(!Number.isFinite(v))throw Error('Invalid value '+b.id+' '+i)
      mesh.setMatrixAt(i,mat.compose(pos,identity,size))
      box.expandByPoint(pos.clone().addScaledVector(size,.5)).expandByPoint(pos.addScaledVector(size,-.5))
      peak=Math.max(peak,Math.abs(v));negative ||= v<0
      const colwise=b.order==='column'&&mesh.count%b.cols===0
      phase[i]=((colwise?(i%b.cols)*mesh.count/b.cols+Math.floor(i/b.cols):i)+.5)/mesh.count
    }
    e.kind=b.quantity??(this.theme?.custom||b.tint||b.negative?'custom':negative?'signed':peak<=1?'share':'count')
    e.peak=b.max||(e.kind==='share'?1:peak)
    this.colorize(e)
    const attr=mesh.geometry.getAttribute('progress')
    if(attr){attr.array.set(phase);attr.needsUpdate=true}
    else mesh.geometry.setAttribute('progress',new T.InstancedBufferAttribute(phase,1))
    mesh.instanceMatrix.needsUpdate=true
    mesh.computeBoundingSphere()
    this.dirty.add(b.id);this.stale=true
  }
  node(n:TreeNode){
    this.block({...n,shape:'sphere',cols:1,values:[n.value],size:[n.radius*2,n.radius*2],thickness:n.radius*2})
  }
  tree(nodes:TreeNode[]){
    for(const n of nodes)this.node(n)
    for(const n of nodes)if(n.parent)this.path({id:'edge-'+n.id,from:{id:n.parent},to:{id:n.id},...n.edge})
  }
  path(p:Path){
    const displaced=this.blocks.get(p.from.id)!.mesh.position.lengthSq()+this.blocks.get(p.to.id)!.mesh.position.lengthSq()>0
    const points=[this.position(p.from),...(displaced?[]:p.via??[]).map(v=>new T.Vector3(...v)),this.position(p.to)]
    const curve=points.length===2?new T.LineCurve3(points[0],points[1]):new T.CatmullRomCurve3(points)
    const old=this.links.get(p.id)
    const line=old?.line??new Line2(new LineGeometry(),new LineMaterial({linewidth:1.15,transparent:true,depthWrite:false}))
    if(!old)this.scene.add(line)
    line.name=p.id;line.material.color.set(p.color??this.flow)
    const pts=curve.getPoints(24)
    const buffer=line.geometry.getAttribute('instanceStart') as T.InterleavedBufferAttribute|undefined
    if(buffer){
      for(let i=0;i<24;i++){
        pts[i].toArray(buffer.data.array,i*6);pts[i+1].toArray(buffer.data.array,i*6+3)
      }
      buffer.data.needsUpdate=true
      line.geometry.computeBoundingBox()
    }else line.geometry.setPositions(pts.flatMap(v=>v.toArray()))
    line.geometry.computeBoundingSphere()
    this.links.set(p.id,{spec:p,line,curve,box:new T.Box3().setFromPoints(points)})
    this.stale=true
  }
  remove(id:string){
    const e=this.blocks.get(id),l=this.links.get(id)
    for(const obj of [e?.mesh,e?.shadow,l?.line])if(obj){
      this.scene.remove(obj);obj.geometry.dispose();obj.material.dispose()
    }
    e?.mesh.dispose()
    this.blocks.delete(id);this.links.delete(id);this.stale=true
  }
  private position(r:Ref){
    const e=this.blocks.get(r.id)
    if(!e)throw Error('Unknown endpoint '+r.id)
    return (r.index===undefined?new T.Vector3(...e.spec.at):cell(e.spec,r.index).pos).add(e.mesh.position)
  }
  info(r:Ref){
    const e=this.blocks.get(r.id),s=e?.spec??this.links.get(r.id)?.spec
    if(!s?.detail)return
    const i=r.index??0
    if(e&&(!Number.isInteger(i)||i<0||i>=e.mesh.count))return
    const info=s.detail(i)
    if(e&&r.index===undefined&&e.mesh.count>1){
      return {label:s.label,source:s.source,name:'Cells',value:String(e.mesh.count),
        how:'First cell · '+info.name+' = '+info.value+'. '+info.how,inputs:undefined as Ref[]|undefined}
    }
    return {label:s.label,source:s.source,...info}
  }
  frameInputs(r:Ref){
    const refs=this.info(r)?.inputs??[]
    const ids=[...new Set([r.id,...refs.map(i=>i.id)])]
    this.frame({ids,padding:1.38,direction:[.28,.88,1]})
  }
  private clearHover(){
    this.pointer=undefined
    this.light()
    this.onHover?.(undefined,0,0)
  }
  light(r?:Ref){
    if(key(this.hover)===key(r))return
    this.hover=r;this.style()
  }
  select(r?:Ref){
    this.selected=r;this.style()
  }
  private style(){
    const r=this.hover??this.selected??this.traced
    const inputs=r?.index!==undefined||r&&this.links.has(r.id)?this.info(r)?.inputs??[]:[]
    const visible=new Set(inputs.map(i=>i.id))
    const m=new T.Matrix4(),tmp=new T.Vector3(),scale=new T.Vector3()
    let count=0
    for(const input of r?[r,...inputs]:[]){
      const b=this.blocks.get(input.id)
      if(!b||input.index===undefined||input.index>=b.mesh.count||count>=4096)continue
      b.mesh.getMatrixAt(input.index,m)
      m.decompose(tmp,new T.Quaternion(),scale)
      this.mark.setMatrixAt(count,m.compose(tmp.add(b.mesh.position),identity,scale.multiplyScalar(1.015)))
      this.mark.setColorAt(count++,new T.Color(input===r?this.colors.ink:this.colors.focus))
    }
    this.mark.count=count;this.mark.instanceMatrix.needsUpdate=true
    if(this.mark.instanceColor)this.mark.instanceColor.needsUpdate=true
    const scales=new Map<Quantity,{label:string,kind:Quantity,peak:number}>()
    const preferred=this.view?.ids?.find(id=>this.blocks.get(id)?.kind==='signed')
    for(const [id,e] of this.blocks){
      const {mesh,kind,peak,spec,shadow}=e
      const active=id===r?.id,main=!this.focus.size||this.focus.has(id)
      const dim=!(active||main||visible.has(id)&&!this.traced)
      mesh.layers.set(dim?1:0)
      const u=mesh.material.mapsUniforms
      u.dim.value=+dim
      u.emphasis.value=+(active&&r?.index===undefined)
      shadow.material.uniforms.ground.value.set(this.colors.sky)
      shadow.material.uniforms.alpha.value=(dim?.055:.19)*(this.mode==='night'?2:1)
      if(!dim&&(active||!scales.has(kind)||id===preferred&&this.blocks.get(r?.id??'')?.kind!==kind))scales.set(kind,{label:spec.label,kind,peak})
    }
    this.onScale?.([...scales.values()])
    for(const [id,{line,spec:p}] of this.links){
      const linked=[p.from.id,p.to.id,id].includes(r?.id??'')
      const near=!this.focus.size||this.focus.has(id)||this.focus.has(p.from.id)&&this.focus.has(p.to.id)
      line.material.opacity=linked?1:(near?.91:.045)*(.4+.6*(p.strength??.6))
      line.layers.set(near||linked?0:1)
    }
    this.stale=true
  }
  ids(){return [...this.blocks.keys()]}
  has(id:string){return this.blocks.has(id)||this.links.has(id)}
  label(id:string){return this.blocks.get(id)?.spec.label??this.links.get(id)?.spec.label??id}
  /** Free camera keeps the focus, unless explicitly widened. */
  all(){this.focus.clear();this.style()}
  zoom(factor:number){
    if(this.flight)this.fly(1)
    this.view=undefined
    this.cam.position.sub(this.orbit.target).divideScalar(factor).add(this.orbit.target)
    this.orbit.update()
    this.cam.updateProjectionMatrix();this.stale=true
  }
  private offset(e:Entry,view:View){
    const dest=view.layout?.[e.spec.id]
    return dest?new T.Vector3(...dest).sub(new T.Vector3(...e.spec.at)):new T.Vector3()
  }
  private goal(view:View){
    const boxes=[...this.blocks.values(),...this.links.values()].filter(e=>!view.ids?.length||view.ids.includes(e.spec.id)).map(e=>'mesh' in e?e.box.clone().translate(this.offset(e,view)):e.box)
    if(!boxes.length)throw Error('No geometry for '+view.ids)
    const aspect=this.w/this.h
    const result=fit(boxes,aspect,view.direction??[.34,.68,1],view.padding)
    // Project every corner onto the near-facing side of the viewing cone.
    const right=new T.Vector3().crossVectors(this.cam.up,result.dir).normalize()
    const up=new T.Vector3().crossVectors(result.dir,right)
    const offset=new T.Vector3()
    for(const box of boxes)for(let i=0;i<8;i++){
      offset.set((i&1?box.min:box.max).x,(i&2?box.min:box.max).y,(i&4?box.min:box.max).z).sub(result.target)
      const reach=2*Math.max(Math.abs(offset.dot(right))/aspect,Math.abs(offset.dot(up)))
      result.span=Math.max(result.span,reach*(view.padding??1.25)+cone*offset.dot(result.dir))
    }
    return result
  }
  frame(view:View={},instant=false){
    this.clearHover()
    this.view=view
    const goal=this.goal(view)
    this.focus=new Set(view.focus??view.ids);this.style()
    const moves:[Entry,T.Vector3,T.Vector3][]=[]
    for(const e of this.blocks.values()){
      const to=this.offset(e,view)
      if(!e.mesh.position.equals(to))moves.push([e,e.mesh.position.clone(),to])
    }
    this.flight={moves,goal,from:this.cam.position.clone().sub(this.orbit.target).normalize(),start:this.orbit.target.clone(),zoom:this.span,time:0}
    if(instant||this.reduced)this.fly(1)
  }
  /** Call after a transaction that moved or replaced blocks. */
  commit(){
    for(const {spec} of this.links.values())if(this.dirty.has(spec.from.id)||this.dirty.has(spec.to.id))this.path(spec)
    this.dirty.clear();this.clearHover();this.style()
    if(this.view)this.frame(this.view,true)
  }
  private fly(dt:number){
    const f=this.flight
    if(!f)return
    const t=Math.min(1,f.time+=dt/.82),a=t*t*(3-2*t)
    if(f.moves.length){
      const changed=new Set<string>()
      for(const [e,start,end] of f.moves){
        e.mesh.position.lerpVectors(start,end,a);changed.add(e.spec.id)
      }
      for(const {spec} of this.links.values())if(changed.has(spec.from.id)||changed.has(spec.to.id))this.path(spec)
      if(t===1)this.style()
    }
    this.orbit.target.lerpVectors(f.start,f.goal.target,a)
    const dir=f.from.clone().applyQuaternion(new T.Quaternion().setFromUnitVectors(f.from,f.goal.dir).slerp(identity,1-a))
    this.cam.position.copy(this.orbit.target).addScaledVector(dir,f.zoom/cone*Math.pow(f.goal.span/f.zoom,a))
    this.cam.updateProjectionMatrix();this.orbit.update()
    if(t===1)this.flight=undefined
    this.stale=true
  }
  animate(ids:string[],fraction:number){
    // Even when the traced cell stays the same its scan uniform can move.
    this.renderPending=true
    for(const id of this.sweep){
      const mat=this.blocks.get(id)?.mesh.material
      if(mat)mat.mapsUniforms.scan.value=-1
    }
    this.sweep=ids;this.fraction=fraction
    const n=fraction*ids.length,mat=this.blocks.get(ids[Math.floor(n)])?.mesh.material
    if(mat)mat.mapsUniforms.scan.value=n%1
    const id=ids[Math.floor(n)],b=this.blocks.get(id)?.spec
    let ref:Ref|undefined
    if(b){
      const count=b.values.length,i=Math.floor((n%1)*count),rows=count/b.cols
      ref={id,index:b.order==='column'&&Number.isInteger(rows)?(i%rows)*b.cols+Math.floor(i/rows):i}
    }
    if(key(ref)!==key(this.traced)){
      this.traced=ref;this.style()
    }
    return ref
  }
  private pick(x:number,y:number):Ref|undefined{
    const label=this.labels.find(l=>x>=l.x&&x<=l.x+l.w&&Math.abs(y-l.y)<11)
    if(label)return {id:label.id}
    this.ray.setFromCamera(new T.Vector2(2*x/this.w-1,1-2*y/this.h),this.cam)
    this.ray.params.Line2={threshold:5}
    const objects:T.Object3D[]=[]
    for(const {mesh,box} of this.blocks.values())if(mesh.layers.isEnabled(0)&&this.ray.ray.intersectsBox(box.clone().translate(mesh.position)))objects.push(mesh)
    for(const {line,spec} of this.links.values())if(spec.detail&&line.layers.isEnabled(0))objects.push(line)
    const hits=this.ray.intersectObjects(objects,false)
    const hit=hits.find(h=>!this.focus.size||this.focus.has(h.object.name))??hits[0]
    return hit?{id:hit.object.name,index:hit.instanceId}:undefined
  }
  private project(v:T.Vector3){
    v.project(this.cam)
    return {x:(v.x+1)*this.w/2,y:(1-v.y)*this.h/2}
  }
  private paint(){
    const c=this.ctx,w=this.w,h=this.h
    c.clearRect(0,0,w,h)
    this.labels=[]
    c.font='12px ui-monospace, "SF Mono", Menlo, monospace'
    c.textBaseline='middle'
    const active=(this.hover??this.selected)?.id
    const span=h/this.span
    for(const {spec:b,mesh} of this.blocks.values()){
      if(!mesh.layers.isEnabled(0))continue
      const dx=span*b.size[0]/b.cols,dy=span*b.size[1]/Math.ceil(b.values.length/b.cols)
      const cap=b.caption
      if(dx<(cap?34:70)||dy<24||b.cols>1&&mesh.count>b.cols&&dx<48&&!this.theme?.custom)continue
      const normal=new T.Vector3(0,b.plane==='xy'?0:1,b.plane==='xy'?1:0)
      const facing=normal.dot(this.cam.getWorldDirection(new T.Vector3()))
      if(Math.abs(facing)*Math.min(dx,dy)<22)continue
      for(let i=0;i<mesh.count;i++){
        const {pos,size}=cell(b,i)
        pos.addScaledVector(normal,Math.sign(-facing)*(b.plane==='xy'?size.z:size.y)*.5)
        const {x,y}=this.project(pos.add(mesh.position))
        if(x<0||x>w||y<0||y>h)continue
        const val=b.values[i]
        const txt=cap?cap(i,val):String(+val.toPrecision(3))
        if(!txt)continue
        const tw=c.measureText(txt).width
        if(tw+(this.theme?.custom?2:8)>dx*.94||x<tw/2+5||x>w-tw/2-5||y<10||y>h-10)continue
        c.fillStyle=this.colors.panel
        c.beginPath();c.roundRect(x-tw/2-3,y-8,tw+6,16,2);c.fill()
        c.fillStyle=this.colors.ink;c.fillText(txt,x-tw/2,y+.5)
      }
      c.lineWidth=1
    }
    // Find the nearest actual cell, including bar tops on a variable-height chart.
    const mat=new T.Matrix4(),point=new T.Vector3()
    const anchor=(e:Entry,x:number,y:number)=>{
      let best=Infinity,ax=0,ay=0
      for(let i=0;i<e.mesh.count;i++){
        e.mesh.getMatrixAt(i,mat)
        point.setFromMatrixPosition(mat).add(e.mesh.position)
        if(e.spec.height)point.y+=mat.elements[5]*.45
        const p=this.project(point)
        const d=(p.x-x)**2+(p.y-y)**2
        if(d<best){best=d;ax=p.x;ay=p.y}
      }
      return [ax,ay]
    }
    const bounds=(e:Entry)=>{
      const points=Array.from({length:8},(_,i)=>this.project(new T.Vector3(...(['x','y','z'] as const).map((k,j)=> (i&(1<<j)?e.box.min:e.box.max)[k])).add(e.mesh.position)))
      const xs=points.map(v=>v.x),ys=points.map(v=>v.y)
      return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
    }
    const obstacles=[...this.blocks.values()].filter(e=>!this.focus.size||this.focus.has(e.spec.id)).map(bounds)
    const priority=(e:Entry)=>e.spec.id===active?1000:e.spec.priority??0
    for(const e of [...this.blocks.values()].sort((a,b)=>priority(b)-priority(a))){
      const s=e.spec
      if(this.focus.size&&!this.focus.has(s.id)&&active!==s.id)continue
      if(!this.focus.size&&this.blocks.size>18&&priority(e)<1&&span*s.size[0]<210)continue
      if(!this.focus.size&&this.labels.length>=7)break
      if(this.focus.size>10&&this.labels.length>=8)break
      const {x,y}=this.project(new T.Vector3(...s.at).add(e.mesh.position))
      const size=s.size[0]*span
      if(!this.focus.size&&size<29&&priority(e)<2||x<0||x>w||y<0||y>h)continue
      const txt=s.label,tw=Math.ceil(c.measureText(txt).width)+18
      if(!txt||tw>w-16)continue
      const side=x>w/2?1:-1

      const [x0,y0,x1,y1]=bounds(e)
      const candidates:number[][]=[]
      if((!this.focus.size&&this.blocks.size>18)||this.focus.size>10){
        for(const delta of [0,27,-27,54,-54]){
          for(const sign of [side,-side]){
            const right=sign>0
            candidates.push([right?Math.min(w-12-tw,Math.max(x1+17,w*.79)):Math.max(12,Math.min(x0-tw-17,w*.21-tw)),y+delta])
          }
        }
      }
      {
        for(const margin of [21,47,73]){
          candidates.push([x-tw/2,y0-margin],[x-tw/2,y1+margin])
          for(const d of [side,-side])candidates.push([d>0?x1+margin:x0-margin-tw,y])
        }
      }
      for(const d of [side,-side])for(const dy of [0,-25,25,-50,50,-75,75])
        candidates.push([x+d*Math.min(size*.52+16,Math.max(20,(d>0?w-x:x)-tw-15))-(d>0?0:tw),y+dy])
      const allowed=([u,v]:number[])=>u>=6&&u+tw<=w-6&&v>=15&&v<h-22&&!(u<58&&v<171)&&!(u<326&&v>h-46)&&!this.labels.some(l=>Math.abs(v-l.y)<25&&l.x<u+tw+5&&l.x+l.w+5>u)
      const good=candidates.filter(allowed)
      const chosen=good.find(([u,v])=>!obstacles.some(([x0,y0,x1,y1])=>u<x1+2&&u+tw>x0-2&&v+13>y0&&v-13<y1))??good[0]
      if(chosen){
          const left=Math.round(chosen[0]),cy=Math.round(chosen[1])
          this.labels.push({x:left,y:cy,w:tw,id:s.id})
          const end=Math.max(left,Math.min(left+tw,x))
          const [ax,ay]=anchor(e,end,cy)
          // End just before a cell caption, without crossing its text.
          const length=Math.hypot(end-ax,cy-ay)
          const shift=s.caption?Math.min(14,length*.38):0
          c.strokeStyle=this.colors.ink;c.globalAlpha=.56
          if(length>11){
            const px=ax+(end-ax)*shift/length,py=ay+(cy-ay)*shift/length
            c.beginPath();c.moveTo(px,py);c.lineTo(end,cy);c.stroke()
            c.beginPath();c.arc(px,py,1.65,0,Math.PI*2);c.fillStyle=this.colors.ink;c.fill()
          }
          c.globalAlpha=1;c.fillStyle=this.colors.panel;c.beginPath();c.roundRect(left+.5,cy-11.5,tw,23,4);c.fill()
          c.globalAlpha=active===s.id?1:this.mode==='light'?.14:.16;c.stroke();c.globalAlpha=1
          if(active===s.id){c.fillStyle=this.colors.focus;c.fillRect(left+5,cy+7,tw-10,3)}
          c.fillStyle=this.colors.ink;c.fillText(txt,left+9,cy+.5)

      }
    }
  }
  private ground(){
    let y=Infinity
    for(const {box,mesh} of this.blocks.values())y=Math.min(y,box.min.y+mesh.position.y)
    if(!isFinite(y))return
    this.floor.position.set(this.orbit.target.x,y-.08,this.orbit.target.z)
    this.floor.scale.setScalar(Math.max(2000,100*this.span))
    this.floor.material.uniforms.stepSize.value=2**Math.round(Math.log2(this.span*28/this.h))
    const size=new T.Vector3()
    for(const {box,mesh,shadow} of this.blocks.values()){
      box.getCenter(shadow.position).add(mesh.position)
      const lift=box.min.y+mesh.position.y-y
      const spread=Math.min(sizeOf(box)*.65,.19+lift*.22)
      shadow.position.y=y-.07
      shadow.position.x+=spread*.3
      box.getSize(size)
      shadow.scale.set(size.x+2*spread,size.z+2*spread,1)
      shadow.material.uniforms.radius.value.set(spread/shadow.scale.x,spread/shadow.scale.y)
      shadow.visible=this.cam.position.y>y
    }
    function sizeOf(box:T.Box3){return Math.max(.5,box.max.x-box.min.x,box.max.z-box.min.z)}
  }
  private draw=(now:number)=>{
    const dt=Math.min(.1,(now-this.clock)/1000);this.clock=now
    this.tick?.(dt)
    this.fly(dt)
    this.elapsed+=dt
    // Keep lesson clocks and pointer picking live without submitting both
    // WebGL passes when nothing in the scene has changed.
    if(!this.stale&&!this.pointer&&!this.renderPending)return
    this.cam.updateMatrixWorld()
    if(this.pointer&&!this.flight){
      const [x,y]=this.pointer;this.pointer=undefined
      const ref=this.pick(x,y)
      this.light(ref);this.onHover?.(ref,x,y)
      this.renderer.domElement.style.cursor=ref?'pointer':'grab'
    }
    if(this.stale){this.ground();this.paint();this.stale=false}
    this.renderPending=false
    let j=0
    const mat=new T.Matrix4(),sz=new T.Vector3(),dot=new T.Color(this.flow)
    for(const {curve,spec,line} of this.links.values()){
      if(this.reduced||spec.flow===false||!line.layers.isEnabled(0)||j>=2048)continue
      const i=this.sweep.indexOf(spec.to.id)
      const flowing=i<0||this.fraction===0||this.fraction===1
      if(flowing)this.renderPending=true
      const phase=flowing?(this.elapsed*.32+j*.127)%1:this.fraction*this.sweep.length-i
      if(phase<0||phase>1)continue
      const t=phase*phase*(3-2*phase)
      this.dots.setMatrixAt(j,mat.compose(curve.getPoint(t),identity,sz.setScalar((3+2*(spec.strength??.4))*this.span/this.h)))
      this.dots.setColorAt(j++,this.theme?.custom?line.material.color:dot)
    }
    this.dots.count=j;this.dots.instanceMatrix.needsUpdate=true
    if(this.dots.instanceColor)this.dots.instanceColor.needsUpdate=true
    this.renderer.clear()
    this.cam.layers.set(1)
    this.renderer.render(this.scene,this.cam)
    this.renderer.clearDepth()
    this.cam.layers.set(0)
    this.renderer.render(this.scene,this.cam)
  }
}
