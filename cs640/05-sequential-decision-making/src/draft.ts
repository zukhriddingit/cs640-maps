// Local adapter on top of the shared engine (no engine changes):
//  * blocks whose instances sit at explicit positions and sizes (pillars, towers, cards),
//  * chart lines drawn on white boards, as real geometry in the scene,
//  * projected text: zone names, axis ticks, card text, curve labels.
// The engine still owns picking, hover cards, flights, focus, flows and the render loop.
import * as T from 'three'
import {Line2} from 'three/addons/lines/Line2.js'
import {LineMaterial} from 'three/addons/lines/LineMaterial.js'
import {LineGeometry} from 'three/addons/lines/LineGeometry.js'
import type {World,Block,XYZ,Ref} from '../../../engine/index.ts'

export type Part=Block&{points:XYZ[],sizes:XYZ[],colors:string[],shadow?:boolean,quiet?:boolean,glow?:number}
type Entry={shadow:T.Mesh,mesh:T.InstancedMesh,box:T.Box3,spec:Part}
type Inside={blocks:Map<string,Entry>,cam:T.PerspectiveCamera,scene:T.Scene,ctx:CanvasRenderingContext2D,w:number,h:number,
  focus:Set<string>,mode:'light'|'night',colors:{ink:string,panel:string,sky:string,rest:string},stale:boolean,
  hover?:Ref,selected?:Ref,paint:()=>void,position:(r:Ref)=>T.Vector3,links:Map<string,{spec:{from:Ref,to:Ref}}>}
export type Tag={at:XYZ,text:string,kind:'zone'|'tag'|'tick'|'card'|'big'|'name',group:string[],align?:'left'|'center'|'right',color?:string,min?:number,dy?:number,n?:number}
/** A dashed route between zones, drawn in the overview only. */
export type Route={pts:XYZ[],label:string,at:number,t?:number}
export type Curve={id:string,points:XYZ[],color:string,width?:number,dashed?:boolean,group:string}

export class Draft{
  a:Inside
  tags:Tag[]=[]
  routes:Route[]=[]
  hue='#2F6DA8'
  lines=new Map<string,{line:Line2,spec:Curve}>()
  signatures=new Map<string,string>()
  zoneHits:{x:number,y:number,w:number,h:number,ids:string[]}[]=[]
  onZone?:(ids:string[])=>void
  world:World
  constructor(world:World){
    this.world=world
    const a=this.a=world as unknown as Inside
    a.position=r=>{
      const e=a.blocks.get(r.id)!
      const s=e.spec
      return (r.index===undefined||!s.points?new T.Vector3(...s.at):new T.Vector3(...s.points[r.index])).add(e.mesh.position)
    }
    const base=a.paint.bind(a)
    a.paint=()=>{
      const quiet:[Part,string][]=[]
      for(const e of a.blocks.values()){
        const s=e.spec
        if(s.quiet||!a.focus.size){quiet.push([s,s.label]);s.label=''}
      }
      base()
      for(const [s,l] of quiet)s.label=l
      this.overlay()
    }
    a.scene.onBeforeRender=()=>{
      for(const {line,spec} of this.lines.values()){
        const on=!a.focus.size||a.focus.has(spec.group)
        line.layers.set(on?0:1)
        ;(line.material as LineMaterial).opacity=on?1:.12
      }
    }
  }
  get mode(){return this.a.mode}
  /** Create or update a block whose instances have explicit centres and sizes. */
  place(p:Part){
    const ver=JSON.stringify([p.points,p.sizes,p.colors,p.label,this.a.mode])
    p.version=ver
    // The engine darkens custom tints by |value|; data lives in detail(), so every instance gets full strength.
    p.values=Array(p.points.length).fill(1)
    this.world.block(p)
    const e=this.a.blocks.get(p.id)!
    if(this.signatures.get(p.id)===ver)return
    this.signatures.set(p.id,ver)
    const m=new T.Matrix4()
    e.box.makeEmpty()
    p.points.forEach((pt,i)=>{
      const c=new T.Vector3(...pt),s=new T.Vector3(...p.sizes[i]).max(new T.Vector3(.001,.001,.001))
      e.mesh.setMatrixAt(i,m.compose(c,new T.Quaternion(),s))
      e.box.expandByPoint(c.clone().addScaledVector(s,.5)).expandByPoint(c.clone().addScaledVector(s,-.5))
    })
    // Lift shaded faces toward paper white: upright boards would otherwise read as grey slabs.
    const mat=e.mesh.material as unknown as T.MeshStandardMaterial
    mat.emissive.set(this.a.colors.rest).multiplyScalar(this.a.mode==='night'?.2:(p.glow??(p.colors.every(c=>c===p.colors[0])&&p.colors[0].toUpperCase()==='#FFFFFF'?.22:.1)))
    e.mesh.instanceMatrix.needsUpdate=true
    e.mesh.computeBoundingSphere()
    e.shadow.visible=!!p.shadow
    if(!p.shadow)e.shadow.layers.disableAll();else e.shadow.layers.set(1)
    this.a.stale=true
  }
  drop(id:string){if(this.world.has(id)){this.world.remove(id);this.signatures.delete(id)}}
  curve(c:Curve){
    let entry=this.lines.get(c.id)
    let fresh=false
    if(!entry){
      fresh=true
      const mat=new LineMaterial({linewidth:c.width??1.6,transparent:true,depthWrite:false,dashed:!!c.dashed,dashSize:.22,gapSize:.16})
      const line=new Line2(new LineGeometry(),mat)
      line.renderOrder=6
      this.a.scene.add(line)
      entry={line,spec:c};this.lines.set(c.id,entry)
    }
    const key=JSON.stringify(c)
    if(!fresh&&JSON.stringify(entry.spec)===key)return
    entry.spec=c
    const mat=entry.line.material as LineMaterial
    mat.color.set(c.color);mat.linewidth=c.width??1.6
    const pts=c.points.length>1?c.points:[c.points[0]??[0,0,0],c.points[0]??[0,0,0]]
    entry.line.geometry.dispose()
    const g=new LineGeometry();g.setPositions(pts.flat());entry.line.geometry=g
    if(c.dashed)entry.line.computeLineDistances()
    this.a.stale=true
  }
  uncurve(prefix:string){
    for(const [id,{line}] of this.lines)if(id.startsWith(prefix)){
      this.a.scene.remove(line);line.geometry.dispose();(line.material as LineMaterial).dispose();this.lines.delete(id)
    }
  }
  private project(p:XYZ){
    const v=new T.Vector3(...p).project(this.a.cam)
    return {x:(v.x+1)*this.a.w/2,y:(1-v.y)*this.a.h/2,z:v.z}
  }
  /** Pixels per world unit at a point, for size-based culling. */
  private scale(p:XYZ){
    const a=this.project(p),b=this.project([p[0]+1,p[1],p[2]])
    return Math.hypot(a.x-b.x,a.y-b.y)
  }
  private overlay(){
    const {ctx:c,w,h,focus,colors}=this.a
    const whole=!focus.size
    this.zoneHits=[]
    const placed:number[][]=[]
    c.save();c.textBaseline='middle'
    if(whole)for(const r of this.routes){
      const q=r.pts.map(p=>this.project(p))
      if(q.some(p=>p.z>1))continue
      c.save();c.strokeStyle=this.hue;c.lineWidth=2.4;c.setLineDash([8,6]);c.globalAlpha=.95
      c.beginPath();q.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();c.restore()
      const e=q[q.length-1],f=q[q.length-2],ang=Math.atan2(e.y-f.y,e.x-f.x)
      c.save();c.translate(e.x,e.y);c.rotate(ang);c.fillStyle=this.hue
      c.beginPath();c.moveTo(5,0);c.lineTo(-9,-6.5);c.lineTo(-9,6.5);c.closePath();c.fill();c.restore()
    }
    const labels=()=>{if(whole)for(const r of this.routes){
      if(!r.label)continue
      const a0=this.project(r.pts[r.at]),a1=this.project(r.pts[r.at+1])
      if(a0.z>1||a1.z>1)continue
      c.font='italic 500 15px Charter,"Iowan Old Style",Georgia,serif'
      const tw=c.measureText(r.label).width+16,t0=r.t??.5
      for(const t of [t0,t0-.2,t0+.2,t0-.35,t0+.35]){
        if(t<0||t>1)continue
        const mx=a0.x+(a1.x-a0.x)*t,my=a0.y+(a1.y-a0.y)*t
        if(placed.some(([u,v,rr,b])=>mx-tw/2<rr&&mx+tw/2>u&&my-12<b&&my+12>v))continue
        c.fillStyle=colors.panel;c.strokeStyle=this.hue;c.lineWidth=1
        c.beginPath();c.roundRect(mx-tw/2,my-12,tw,24,4);c.fill();c.stroke()
        c.fillStyle=this.hue;c.textAlign='center';c.fillText(r.label,mx,my+1)
        placed.push([mx-tw/2,my-12,mx+tw/2,my+12])
        break
      }
    }}
    let labelled=false
    const order={zone:0,big:1,name:1,card:2,tag:3,tick:4}
    for(const t of [...this.tags].sort((p,q)=>order[p.kind]-order[q.kind])){
      const show=t.kind==='zone'?whole:whole?t.kind==='big':t.group.some(g=>focus.has(g))
      if(!show)continue
      if(t.kind!=='zone'&&!labelled){labelled=true;labels()}
      const p=this.project(t.at)
      if(p.z>1||p.x<-40||p.x>w+40||p.y<-20||p.y>h+20)continue
      const px=this.scale(t.at)
      if(t.min&&px<t.min)continue
      let y=p.y+(t.dy??0)
      if(t.kind==='zone'){
        const big=w>=850,fs=big?21:16,hh=big?17:14
        c.font='600 '+fs+'px Charter,"Iowan Old Style",Georgia,serif'
        const tw=Math.ceil(c.measureText(t.text).width)+(big?50:42),x=Math.min(w-tw-6,Math.max(6,p.x-tw/2))
        // From unusual orbits two badges can land on each other: lift the later one clear.
        for(let k=0;k<3&&placed.some(([u,v,r,b])=>x<r&&x+tw>u&&y-hh<b&&y+hh>v);k++)y-=hh*2+6
        c.fillStyle=colors.panel;c.strokeStyle=this.hue;c.lineWidth=1.4
        c.beginPath();c.roundRect(x,y-hh,tw,hh*2,hh);c.fill();c.stroke()
        c.fillStyle=this.hue;c.beginPath();c.arc(x+hh,y,hh-5,0,7);c.fill()
        c.fillStyle=colors.panel;c.font='700 '+(big?14:12)+'px ui-sans-serif,system-ui,sans-serif';c.textAlign='center';c.fillText(String(t.n??''),x+hh,y+1)
        c.fillStyle=colors.ink;c.font='600 '+fs+'px Charter,"Iowan Old Style",Georgia,serif';c.textAlign='left';c.fillText(t.text,x+hh*2-2,y+1)
        placed.push([x,y-hh,x+tw,y+hh])
        this.zoneHits.push({x,y:y-hh,w:tw,h:hh*2,ids:t.group})
        continue
      }
      if(t.kind==='name'){
        c.font='600 '+(w>=850?19:16)+'px Charter,"Iowan Old Style",Georgia,serif'
        const tw=Math.ceil(c.measureText(t.text).width),x=p.x-tw/2
        if(placed.some(([u,v,r,b])=>x-6<r&&x+tw+6>u&&y-13<b&&y+13>v))continue
        c.fillStyle=colors.panel;c.globalAlpha=.9;c.beginPath();c.roundRect(x-7,y-13,tw+14,26,4);c.fill();c.globalAlpha=1
        c.fillStyle=colors.ink;c.textAlign='left';c.fillText(t.text,x,y+1)
        placed.push([x-7,y-13,x+tw+7,y+13])
        continue
      }
      if(t.kind==='big'){
        c.font='600 '+(w>=850?16:15)+'px Charter,"Iowan Old Style",Georgia,serif'
        const tw=Math.ceil(c.measureText(t.text).width)+20,x=Math.min(w-tw-6,Math.max(6,p.x-tw/2))
        if(placed.some(([u,v,r,b])=>x<r&&x+tw>u&&y-15<b&&y+15>v))continue
        c.fillStyle=colors.panel;c.strokeStyle=colors.ink;c.globalAlpha=1
        c.beginPath();c.roundRect(x,y-15,tw,30,4);c.fill();c.globalAlpha=.25;c.stroke();c.globalAlpha=1
        c.fillStyle=colors.ink;c.textAlign='left';c.fillText(t.text,x+10,y+1)
        placed.push([x,y-15,x+tw,y+15])
        continue
      }
      const size=t.kind==='card'?13:t.kind==='tag'?13:12
      c.font=(t.kind==='card'?'500 ':'')+size+'px ui-monospace,"SF Mono",Menlo,monospace'
      const tw=c.measureText(t.text).width
      const align=t.align??'center'
      const x0=align==='center'?p.x-tw/2:align==='right'?p.x-tw:p.x
      if(x0<4||x0+tw>w-4||y<8||y>h-8)continue
      if(placed.some(([u,v,r,b])=>x0-3<r&&x0+tw+3>u&&y-8<b&&y+8>v))continue
      if(t.kind==='tag'||t.kind==='card'){
        c.fillStyle=colors.panel;c.globalAlpha=t.kind==='card'?.92:.86
        c.beginPath();c.roundRect(x0-4,y-9,tw+8,18,3);c.fill();c.globalAlpha=1
      }
      c.fillStyle=t.color??colors.ink;c.textAlign='left';c.fillText(t.text,x0,y+.5)
      placed.push([x0-4,y-9,x0+tw+4,y+9])
    }
    if(!labelled)labels()
    c.restore()
  }
}
