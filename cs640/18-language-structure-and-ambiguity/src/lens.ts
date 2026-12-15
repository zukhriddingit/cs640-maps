import type {World} from '../../../engine/index.ts'
import {tour,destinations} from './route.ts'
import {Color,Vector3,DirectionalLight} from 'three'
import type {InstancedMesh,Curve,PerspectiveCamera,Scene as Space} from 'three'
import {cell} from '../../../engine/index.ts'
import type {Block,Ref,Path} from '../../../engine/types.ts'
import type {build} from './scene.ts'
import {gold,coral} from './scene.ts'
import {D} from './model.ts'
import {paper,type Mode} from '../../../engine/appearance.ts'
// Local projected labels and arrowheads. Geometry, motion and picking stay with World.
type Scene=ReturnType<typeof build>
type Bridge={
 scene:Space,style:()=>void
 blocks:Map<string,{mesh:InstancedMesh,spec:Block}>
 links:Map<string,{line:{material:{color:Color,linewidth:number},layers:{isEnabled:(layer:number)=>boolean}},curve:Curve<Vector3>,spec:Path}>
 labels:{x:number,y:number,w:number,id:string}[]
 span:number,cam:PerspectiveCamera,ctx:CanvasRenderingContext2D,w:number,h:number,focus:Set<string>
 hover?:Ref,selected?:Ref,traced?:Ref,paint:()=>void,mode:Mode
}
const font='ui-monospace, "SF Mono", Menlo, monospace'
export function lens(world:World,get:()=>Scene,mini:HTMLCanvasElement,go:(i:number)=>void){
 const b=world as unknown as Bridge
 // XY faces in this model look toward +z. Give them the same exposure as the tops.
 for(const light of b.scene.children)if(light instanceof DirectionalLight){
  light.position.set(-4,8,8);light.intensity=2.95
 }
 const select=world.onSelect
 world.onSelect=r=>{
  if(r.id.startsWith('tour-'))go(destinations[Number(r.id.slice(5))])
  else select?.(r)
 }
 // Keep unrounded scores in the model. A binary decision is a separate ink mask.
 const style=b.style.bind(b)
 b.style=()=>{
  style()
  const scene=get(),{ink,rest}=paper[b.mode]
  const mark=new Color(ink),blank=new Color(rest)
  for(const [id,{mesh,spec}] of b.blocks){
   if(mesh.userData.spec===spec&&mesh.userData.mode===b.mode)continue
   mesh.userData.spec=spec;mesh.userData.mode=b.mode
   const on=scene.chosen.get(id)
   for(let i=0;i<mesh.count;i++){
    if(on?.includes(i))mesh.setColorAt(i,mark)
    else if(spec.values[i]===0&&spec.quantity!=='signed')mesh.setColorAt(i,blank)
   }
   mesh.instanceColor!.needsUpdate=true
  }
  for(const [id,{line,spec}] of b.links){
   const selected=scene.arrows[id]!==undefined||spec.from.id==='vit'||scene.chosen.has(spec.to.id)
   line.material.color.set(selected?ink:b.mode==='light'?'#4F7A3A':'#98BB81')
   line.material.linewidth=selected?2.25:1.15
  }
 }
 let last=''
 b.paint=()=>{
  const scene=get(),{ctx:c,w,h,cam,focus,mode}=b
  const {ink,panel}=paper[mode],moss=mode==='light'?'#4F7A3A':'#94B782'
  const active=b.hover??b.selected??b.traced
  const project=(p:Vector3)=>{
   p.project(cam);return [(p.x+1)*w*.5,(1-p.y)*h*.5]
  }
  const span=h/b.span,overview=!focus.size
  b.labels=[];c.clearRect(0,0,w,h);c.textBaseline='middle';c.textAlign='center'
  const placed:number[][]=[]
  const fits=(x:number,y:number,dx:number,dy:number)=>x-dx>0&&x+dx<w&&y-dy>0&&y+dy<h-12&&!placed.some(([u,v,a,d])=>Math.abs(x-u)<a+dx+1&&Math.abs(y-v)<d+dy+1)
  function badge(x:number,y:number,text:string,id?:string){
   c.font='600 13px '+font
   const half=c.measureText(text).width/2+7
   if(!fits(x,y,half,11))return false
   placed.push([x,y,half,11])
   c.fillStyle=panel;c.strokeStyle=ink+'57';c.lineWidth=1
   c.beginPath();c.roundRect(x-half,y-11,half*2,22,3);c.fill();c.stroke()
   c.fillStyle=ink;c.fillText(text,x,y+.5)
   if(id)b.labels.push({x:x-half,y,w:2*half,id})
   return true
  }
  const later:(()=>void)[]=[]
  for(const [id,{curve,line}] of b.links){
   if(!line.layers.isEnabled(0))continue
   const arrow=scene.arrows[id],heavy=scene.strong.has(id)
   if(overview&&arrow===undefined||!overview&&!heavy&&arrow===undefined&&active?.id!==id)continue
   const points=curve.getPoints(36).map(project)
   c.beginPath();for(const [x,y] of points.slice(2,-2))c.lineTo(x,y)
   c.lineWidth=active?.id===id?4:heavy?3:1.5
   c.strokeStyle=arrow!==undefined?ink:moss;c.stroke()
   if(arrow!==undefined){
    const [x,y]=points[18],[u,v]=points[29],[p,q]=points[30]
    const angle=Math.atan2(q-v,p-u),a=overview?5:8
    c.save();c.translate(p,q);c.rotate(angle);c.fillStyle=ink
    c.beginPath();c.moveTo(a,0);c.lineTo(-a,-a*.6);c.lineTo(-a,a*.6);c.closePath();c.fill();c.restore()
    if(!overview)later.push(()=>{for(const k of [0,-24,24,-48,48])if(badge(x,y+k,arrow,id))break})
   }
  }
  const surface=new Color()
  for(const [id,{spec:s,mesh}] of b.blocks){
   if(!mesh.layers.isEnabled(0))continue
   const dx=span*s.size[0]/s.cols
   const points:number[][]=[]
   for(let i=0;i<mesh.count;i++){
    const {pos,size}=cell(s,i)
    if(s.plane==='xy')pos.z+=size.z*.5*Math.sign(cam.position.z-pos.z)
    else pos.z+=size.z*.5
    const [x,y]=project(pos.add(mesh.position))
    points.push([x,y])
    const hero=id==='sentence'||id==='odds'||(/^c[0-9]+$/.test(id)&&!!s.values[i])||id==='A'||id==='B'||id==='vit'&&scene.chosen.get(id)?.includes(i)
    if(overview&&!hero||!overview&&!focus.has(id)&&active?.id!==id&&active?.id!==undefined||x<0||x>w||y<0||y>h||!s.caption)continue
    const cap=s.caption(i,s.values[i]),possible=dx*.89
    if(!cap||possible<16||overview&&id!=='sentence'&&size.y*span<10)continue
    let fs=overview?(id==='sentence'?16:13):Math.min(17,Math.max(13,Math.floor(size.y*span*.43)))
    c.font='600 '+fs+'px '+font
    while(c.measureText(cap).width>possible&&fs>13)c.font='600 '+(--fs)+'px '+font
    const wide=c.measureText(cap).width
    if(overview&&id!=='sentence'&&wide>possible*1.3)continue
    if(id.startsWith('tokens')&&wide>possible*1.2){
     const ty=y+size.y*span*.5+16
     if(badge(x,ty,cap)||badge(x,ty+24,cap)){c.fillStyle=ink;c.fillText(String(i+1),x,y);continue}
    }
    const half=Math.min(wide,possible)/2
    if(!fits(x,y,half,fs*.49))continue
    mesh.getColorAt(i,surface)
    const lum=.213*surface.r+.715*surface.g+.072*surface.b
    // Keep diagram strokes out of the lettering, including during an orbit.
    c.clearRect(x-half-1,y-fs*.51,2*half+2,fs*1.02)
    const col=s.tint?.(i,s.values[i])
    const wrong=(id==='guess'||id==='grade'||id==='prefix')&&col===coral
    const emphasis=col===gold&&['edges','moves','growth','odds'].includes(id)||id==='vit'&&scene.route[i%5]===Math.floor(i/5)
    if(wrong||!overview&&emphasis){
     c.fillStyle=wrong?'#E2452B':lum>.26?'#1C1B19':'#FBF9F4'
     c.fillRect(x-possible*.45,y+size.y*span*.38,.9*possible,3)
    }
    c.fillStyle=lum>.19?'#11100e':'#fff'
    if(size.y*span<fs*1.32||s.plane==='xz'||Math.abs(cam.matrixWorld.elements[10])<.75||s.quantity==='signed'){
     c.strokeStyle=lum>.19?'#fff':'#161719';c.lineWidth=3;c.strokeText(cap,x,y,possible)
    }
    c.fillText(cap,x,y+.5,possible);placed.push([x,y,half,fs*.49])
   }
   if(!overview&&focus.has(id)&&scene.headers[id]){
    const [x,y]=project(new Vector3(...s.at).add(mesh.position))
    const v=Math.min(...points.map(p=>p[1]))-.5*span*(s.plane==='xz'?0:s.size[1]/Math.ceil(mesh.count/s.cols))
    const matrix=id==='trans'||id==='emit'
    if(matrix)later.push(()=>{
     const columns=id==='trans'?D.hmm.tags:D.hmm.words
     const rows=id==='trans'?['π',...D.hmm.tags]:D.hmm.tags
     const axis=(text:string,x:number,y:number)=>{
      if(!focus.has(id))return
      c.font='600 13px '+font
      const rx=Math.min(dx*.46,c.measureText(text).width*.5+3)
      if(!fits(x,y,rx,8))return
      placed.push([x,y,rx,8]);c.fillStyle=panel;c.fillRect(x-rx,y-8,rx*2,16)
      c.fillStyle=ink;c.fillText(text,x,y+.5,rx*2-2)
     }
     columns.forEach((t,i)=>axis(t,points[i][0],v-14))
     rows.forEach((t,i)=>axis(t,points[i*s.cols][0]-dx*.5-19,points[i*s.cols][1]))
    })
    if(/^c[0-9]+$/.test(id)){
     const bars=b.blocks.get('odds')!.spec
     const start=project(new Vector3(...bars.at).add(new Vector3(0,Math.max(...Array.from(bars.values,(v,i)=>bars.height!(i,v))),0)))
     later.push(()=>{badge(start[0],start[1]-17,scene.headers[id],id)})
    }else later.push(()=>{for(const k of [v-(matrix?41:17),v-42,y+span*s.size[1]/2+18])if(badge(x,k,scene.headers[id],id))break})
   }
  }
  if(overview){
   tour(c,project,b.labels,mode,w,h,active?.id)
   const tag=b.labels.find(r=>r.id==='tour-1')
   if(tag)c.canvas.dataset.tagging=[tag.x+tag.w/2,tag.y].join()
   for(const r of b.labels)placed.push([r.x+r.w/2,r.y,r.w/2,13])
   for(const id of ['A','B']){
    const t=b.blocks.get(id)!
    const [x,y]=project(new Vector3(...t.spec.at).add(t.mesh.position))
    const cap=scene.headers[id].replace(/  \/  Tree [0-9]+/,'')
    for(const d of [-25,-49,25])if(badge(x,y+d,cap,id))break
   }
  }else for(const f of later)f()
  const key=mode+[...focus].join('.')+scene.w.join()+scene.limit+scene.rec.stack.join()
  if(key===last)return
  last=key
  const m=mini.getContext('2d')!
  m.clearRect(0,0,mini.width,mini.height)
  for(const {spec:s,mesh} of b.blocks.values()){
   m.globalAlpha=overview||focus.has(s.id)?1:.24
   for(let i=0;i<mesh.count;i++){
    const {pos,size}=cell(s,i)
    m.fillStyle=focus.has(s.id)?moss:ink
    const dx=size.x*3.45,dy=size.y*3.46
    m.fillRect(190+pos.x*3.55-dx/2,179+pos.z*.8-pos.y*3.55-dy/2,dx,dy)
   }
  }
 }
}
