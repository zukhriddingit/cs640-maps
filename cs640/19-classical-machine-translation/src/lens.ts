import * as T from 'three'
import type {World,Block,Path,Ref,XYZ} from '../../../engine/index.ts'
import {cell} from '../../../engine/layout.ts'
import {finishPlate,furniture,type Plate} from './paper.ts'
import {primary,route,station,beam,highways} from './architecture.ts'
import type {Line2} from 'three/addons/lines/Line2.js'

type Link={spec:Path,line:Line2,curve:T.Curve<T.Vector3>,box:T.Box3}
type Label={x:number,y:number,w:number,id:string}
// Local adapters for the engine's in-scene annotation and camera layers.
// The engine still owns the animation loop, picking, highlights and renderer.
interface Stage{
  blocks:Map<string,Plate>;links:Map<string,Link>;scene:T.Scene
  ctx:CanvasRenderingContext2D;w:number;h:number;span:number
  focus:Set<string>;selected?:Ref;hover?:Ref;traced?:Ref;labels:Label[]
  cam:T.PerspectiveCamera;mode:'light'|'night'
  style():void;paint():void;project(p:T.Vector3):{x:number,y:number}
  path(p:Path):void
}
const stage=(w:World)=>w as unknown as Stage
const glyph='ui-monospace, "SF Mono", Menlo, monospace'
const title='Charter,"Iowan Old Style",Georgia,serif'
const isFan=(p:Path)=>beam.includes(p.from.id)&&beam.includes(p.to.id)
function reroute({spec:p,curve,line,box}:Link){
  const a=curve.getPoint(0),b=curve.getPoint(1)
  const bend=(t:number)=>a.clone().lerp(b,t)
  let through:T.Vector3[]=[]
  let arc:T.Curve<T.Vector3>|undefined
  const key=route(p)
  // Only exposed runs carry ink. Approach the edges from behind the plates,
  // so neither a link nor its travelling dot can strike through a value.
  a.z-=.81;b.z-=.81
  if(key==='bitext:lex'){a.x+=8.5;b.x-=11}
  else if(key==='lex:opts'){a.x+=11;b.x-=8}
  else if(key==='opts:b0'){a.x+=8;b.x-=2.27}
  else if(key==='mono:events'){a.x+=8.5;b.x-=9}
  else if(key==='fr:opts'){
    a.x+=11;b.y-=6.5
    through=[new T.Vector3(-12,-5,1),new T.Vector3(6,-5,0),new T.Vector3(9.5,-3,0)]
  }else if(key==='events:b0'){
    a.x+=9;b.y-=1.35
    through=[new T.Vector3(21,-18,0),new T.Vector3(23,-16,0),new T.Vector3(23,-5,1)]
  }else if(key==='b5:out'){
    a.x+=2.2;b.x+=12
    through=[new T.Vector3(60,a.y,3),new T.Vector3(61,a.y-2,3),new T.Vector3(61,-7,2),new T.Vector3(59,-9,2)]
  }else if(key==='out:matches'){
    a.x=b.x;a.y-=2;b.y+=5.3
  }else if(key==='cover:features'){a.x+=8;b.x-=7}
  else if(key==='counts:next'){a.x+=6.5;b.x-=6.5}
  else if(key==='links:rects'){a.y-=4;b.y+=1.5}
  else if(key==='matches:bleu'){a.x+=6.5;b.x-=5}
  else if(isFan(p)){
    if(b.x-a.x>8){
      const y=Math.max(a.y,b.y)+(p.strength===1?3.35:2.1)
      through=[bend(.2).setY(y),bend(.8).setY(y)]
    }else arc=new T.CubicBezierCurve3(a,a.clone().add(new T.Vector3(3,0,0)),b.clone().add(new T.Vector3(-3,0,0)),b)
  }else if(p.from.index!==undefined&&p.to.index!==undefined&&Math.abs(a.y-b.y)>3){
    const k=(b.y-a.y)*.45
    arc=new T.CubicBezierCurve3(a,a.clone().setY(a.y+k),b.clone().setY(b.y-k),b)
  }
  arc??=through.length?new T.CatmullRomCurve3([a,...through,b]):new T.LineCurve3(a,b)
  const points=arc.getPoints(24)
  const attr=line.geometry.getAttribute('instanceStart') as T.InterleavedBufferAttribute
  for(let i=0;i<24;i++){
    points[i].toArray(attr.data.array,i*6);points[i+1].toArray(attr.data.array,i*6+3)
  }
  attr.data.needsUpdate=true
  line.geometry.computeBoundingBox();line.geometry.computeBoundingSphere();box.setFromPoints(points)
  return arc
}
function style(w:Stage){
  const overview=!w.focus.size,active=w.hover??w.selected??w.traced
  for(const [id,e] of w.blocks){
    const stored=!primary.includes(id)
    // At overview distance stored plates are represented by the closed page edges.
    // Opening a station restores the actual, addressable instances.
    const closed=overview&&stored&&active?.id!==id
    if(closed)e.mesh.layers.set(2)
    e.shadow.visible=!closed
    e.shadow.layers.set(closed?2:1)
  }
  for(const l of w.links.values()){
    const {spec:p,line}=l,key=route(p),fan=isFan(p)
    const current=p.id===active?.id
    const hit=(r:Ref)=>r.id===active?.id&&(active.index===undefined||active.index===r.index)
    const highlight=hit(p.from)||hit(p.to)||current
    const trunk=highways.includes(key)
    const strong=p.strength===1
    const focused=w.focus.has(p.from.id)&&w.focus.has(p.to.id)
    const show=overview?(trunk||fan&&strong):focused||current
    const quiet=key==='fr:post'||key==='post:en'
    const hidden=(!show&&!trunk)||(quiet&&!highlight&&(p.strength??1)<.24)
    line.layers.set(hidden?2:show?0:1)
    line.material.opacity=highlight?1:!show?.08:trunk?.91:fan?(strong?1:.43):quiet?.63:.94
    line.material.linewidth=trunk?2.35:fan&&strong?2.5:highlight?2.1:fan?1.1:1.55
  }
}
export function finish(world:World){
  const w=stage(world)
  for(const e of w.blocks.values())finishPlate(e)
  style(w)
}
export function install(world:World,width:()=>number){
  const w=stage(world)
  const enginePath=w.path.bind(w),engineStyle=w.style.bind(w)
  let setFrame:ReturnType<typeof furniture>|undefined
  w.path=p=>{
    enginePath(p)
    const entry=w.links.get(p.id)!
    entry.curve=reroute(entry)
  }
  w.style=()=>{engineStyle();style(w)}
  world.onScale=()=>{
    const legend=w.ctx.canvas.closest('main')?.querySelector<HTMLElement>('.legend')
    if(!legend)return
    const ids=[...w.focus]
    const kind=(id:string)=>w.blocks.get(id)?.spec.quantity
    const name=ids.includes('bayes')?'Relative score':ids.includes('curve')?'Likelihood gain':
      ids.includes('loss')?'Loss & attention':ids.includes('features')||ids.includes('b0')?'Log score magnitude':
      ids.includes('cover')?'Coverage':ids.some(id=>kind(id)==='count')?'Count':
      ids.includes('links')?'Phrase selected':ids.some(id=>kind(id)==='share')?'Share':''
    const label=ids.length?name:'Value'
    const html=label?'<span class="mt-meter">'+label+'</span>':''
    if(legend.innerHTML!==html)legend.innerHTML=html
  }
  w.paint=()=>{
    if(!w.blocks.size)return
    setFrame??=furniture(w.scene,w.blocks.get('lex')!.spec.cols)
    const overview=!w.focus.size
    setFrame(w.mode==='night',overview)
    // A close near plane loses precision on distant, almost coplanar sheets.
    w.cam.near=Math.max(.001,w.span*.1)
    w.cam.updateProjectionMatrix()
    w.ctx.clearRect(0,0,w.w,w.h);w.labels=[]
    if(overview)overviewInk(w,width())
    else annotations(w)
    faces(w,overview)
  }
}
// Anchor labels to the projected bounds. A label can flip to the opposite
// edge or move sideways, but it never gets a leader through a cell.
function annotations(w:Stage){
  const c=w.ctx,night=w.mode==='night'
  const bounds=[...w.focus].flatMap(id=>{
    const e=w.blocks.get(id)
    if(!e)return []
    const corners=Array.from({length:8},(_,i)=>w.project(new T.Vector3(...(['x','y','z'] as const)
      .map((k,j)=>(i&(1<<j)?e.box.min:e.box.max)[k])).add(e.mesh.position)))
    const xs=corners.map(p=>p.x),ys=corners.map(p=>p.y)
    return [{id,e,l:Math.min(...xs),r:Math.max(...xs),t:Math.min(...ys),b:Math.max(...ys)}]
  })
  c.save();c.textBaseline='middle';c.textAlign='center';c.font='13px '+glyph
  const ink=night?'#EEECE6':'#26231D'
  for(const {id,e,l,r,t,b} of bounds){
    const fan=beam.includes(id),spec=e.spec
    const text=fan?spec.label.replace(' covered',''):spec.label
    const width=c.measureText(text).width+18
    const bottom=fan||id.endsWith('E')||['gender','en','gen','curve','rects','cf','second','bayes','loss'].includes(id)
    const x0=(l+r)/2
    if(x0<0||x0>w.w||b<0||t>w.h)continue
    const axis=['links','counts','next'].includes(id)&&(r-l)/spec.cols>=70&&t>54
    const ys=[t-(axis?48:21),b+21]
    if(bottom)ys.reverse()
    place:for(const y of ys){
      if(y<14||y>w.h-15)continue
      for(const x of [x0,l+width/2,r-width/2]){
        const left=x-width/2,right=x+width/2
        if(left<4||right>w.w-4||left<58&&y<170||left<328&&y>w.h-42)continue
        if(w.labels.some(p=>Math.abs(p.y-y)<27&&left<p.x+p.w+5&&right>p.x-5))continue
        if(bounds.some(p=>left<p.r&&right>p.l&&y+12>p.t&&y-12<p.b))continue
        c.fillStyle=night?'#1F2227':'#FCFAF5'
        c.strokeStyle=night?'#534F48':'#D5CEC2'
        c.beginPath();c.roundRect(left,y-12,width,24,4);c.fill();c.stroke()
        c.fillStyle=ink;c.fillText(text,x,y+1)
        w.labels.push({id,x:left,w:width,y})
        break place
      }
    }
    const coords=(i:number)=>{
      const name=spec.detail(i).name
      if(id==='links')return name.split(' ↔ ')
      if(id==='post')return ['',name.split(' ← ')[0]]
      return name.slice(2,-1).split(' | ')
    }
    const color=night?'#DBCDB7':'#615843'
    if(axis){
      c.fillStyle=color
      for(let i=0;i<spec.cols;i++){
        const pos=cell(spec,i).pos.add(e.mesh.position)
        pos.y=spec.at[1]+e.mesh.position.y+spec.size[1]/2
        const pt=w.project(pos)
        c.fillText(coords(i)[0],pt.x,pt.y-15)
      }
    }
    if(['lex','post','links','counts'].includes(id)&&l>92&&(b-t)/Math.ceil(e.mesh.count/spec.cols)>16){
      c.textAlign='right';c.fillStyle=color
      for(let i=0;i<e.mesh.count;i+=spec.cols){
        const pos=cell(spec,i).pos.add(e.mesh.position)
        pos.x=spec.at[0]+e.mesh.position.x-spec.size[0]/2
        const pt=w.project(pos)
        c.fillText(coords(i)[1],pt.x-9,pt.y)
      }
      c.textAlign='center'
    }
  }
  if(beam.every(id=>w.focus.has(id))&&Math.min(...bounds.map(b=>b.t))>82&&w.w>460){
    c.fillStyle=ink
    c.fillText('French words covered · kept / proposed',w.w/2,33)
  }
  c.restore()
}
function faces(w:Stage,overview:boolean){
  const c=w.ctx,night=w.mode==='night',scale=w.h/w.span
  const facing=-w.cam.getWorldDirection(new T.Vector3()).z
  if(Math.abs(facing)<.24)return
  const occupied:Label[]=[]
  c.save();c.textBaseline='middle';c.textAlign='center'
  for(const [id,{spec:b,mesh}] of w.blocks){
    if(!mesh.layers.isEnabled(0)||(!overview&&!w.focus.has(id)))continue
    if(overview&&scale<15)continue
    const dx=scale*b.size[0]/b.cols*(1-(b.gap??.09)),dy=scale*b.size[1]/Math.ceil(mesh.count/b.cols)*(1-(b.gap??.09))
    if(dx<16||dy<16||Math.min(dx,dy)*Math.abs(facing)<14)continue
    const chart=id==='curve'||id==='events'
    for(let i=0;i<mesh.count;i++){
      const v=b.values[i],{pos,size}=cell(b,i)
      pos.add(mesh.position);pos.z+=Math.sign(facing)*size.z*.5
      let text=b.caption?.(i,v)??''
      const numeric=(['good','bad','events','curve','loss','cover'].includes(id)||beam.includes(id))
      let secondary=numeric?(id==='cover'?(v?'covered':'open'):id==='loss'?b.detail(i).name.split(' · ')[0]:String(+v.toFixed(3))):''
      if(id==='curve')text=(b.caption?.(i,v)??'').replace('▸','›')
      const base=w.project(pos.clone()),left=w.project(pos.clone().add(new T.Vector3(-size.x*.5,0,0))),right=w.project(pos.clone().add(new T.Vector3(size.x*.5,0,0)))
      const width=Math.abs(right.x-left.x),top=w.project(pos.clone().add(new T.Vector3(0,size.y*.5,0)))
      const height=2*Math.abs(base.y-top.y)
      if(width<13||height<14)continue
      if(id==='lex'&&width<34)continue
      const small=height<48||width<65
      const labelSize=Math.max(13,Math.min(19,Math.floor(Math.min(height*.27,width*.2))))
      const line2=secondary&&height>(chart?123:beam.includes(id)?48:52)&&width>secondary.length*8.1+6
      const y=base.y-height*(chart?.328:b.quantity==='rest'?0:.074)-(line2?7:0)
      const x=base.x
      if(x<8||x>w.w-8||y<9||y>w.h-9||!text)continue
      const color=night?'#F5F1EA':'#24211C'
      if(id==='opts'&&text.length*7.9+4>width)text=text.split(' → ').at(-1)!
      if(id==='lex'&&text.length*8>width)text=text.startsWith('<')?'·':text.replace(/^0\./,'.')
      if(id==='curve'&&width<24)text=i%4===0?String(i):''
      let px=small?13:labelSize
      c.font='500 '+px+'px '+glyph
      while(c.measureText(text).width>width-5&&px>13)c.font='500 '+(--px)+'px '+glyph
      const tw=c.measureText(text).width
      if(!text||tw>width-2||x<tw/2+2||x>w.w-tw/2-2)continue
      if([...w.labels,...occupied].some(l=>Math.abs(y-l.y)<17&&x-tw/2<l.x+l.w+2&&l.x<x+tw/2+2))continue
      occupied.push({x:x-tw/2,w:tw,y,id})
      c.fillStyle=color
      c.fillText(text,x,y)
      if(line2){
        c.fillStyle=night?'#C9C3B8':'#635D53'
        c.font='13px '+glyph
        c.fillText(secondary,x,y+18)
      }
    }
  }
  c.restore()
}
function overviewInk(w:Stage,k:number){
  const c=w.ctx,night=w.mode==='night',ink=night?'#ECE8DF':'#231F19',gold=night?'#E6B461':'#97620E'
  const scale=w.h/w.span
  const point=(v:XYZ)=>w.project(new T.Vector3(...v))
  const entry=(id:string)=>w.blocks.get(id)!.spec
  const xy=(id:string,dx=0,dy=0,dz=0)=>{
    const [x,y,z]=entry(id).at
    return point([x+dx,y+dy,z+dz])
  }
  const words=(id:string)=>Array.from(entry(id).values,(_,i)=>entry(id).detail(i).name).join(' ')
  c.save();c.textBaseline='middle';c.textAlign='center'
  // Direction marks stay at the centre of exposed runs rather than covering data.
  const arrow=(a:XYZ,b:XYZ)=>{
    const p=point(a),q=point(b)
    c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(q.y-p.y,q.x-p.x))
    c.fillStyle=gold;c.beginPath();c.moveTo(6,0);c.lineTo(-5,-5);c.lineTo(-3,0);c.lineTo(-5,5);c.fill();c.restore()
  }
  if(scale<15){
    arrow([-31,10,0],[-29,10,0]);arrow([-1.8,10,0],[1,10,0])
    arrow([-19,-5,2],[-12,-5,2]);arrow([-14,-18.38,0],[-10,-18.3,0])
    arrow([23,-6,1],[23,-1,1]);arrow([61,-3,2.5],[61,-6,2.3])
    arrow([19.6,8.45,.5],[23,7,1])
  }
  function heading(id:string,text:string,detail:string,dx:number,dy:number,small=false){
    const pt=xy(id,dx,dy),px=Math.round(Math.max(15,Math.min(small?17:21,scale*2.53)))
    const active=(w.hover??w.traced)?.id===id
    const font=small?'600 14px '+glyph:'600 '+px+'px '+title
    if(small)text=text.toUpperCase()
    c.font=font
    const tw=c.measureText(text).width
    c.font='13px '+glyph
    const dw=c.measureText(detail).width
    const width=Math.max(tw,dw)+7
    const x=Math.max(width/2+7,Math.min(w.w-width/2-7,pt.x))
    let y=pt.y
    if(scale>15||Math.abs(pt.x-x)>62||y<-15||y>w.h+15)return
    y=Math.min(w.h-(detail?37:19),Math.max(18,y))
    const collides=(p:number)=>w.labels.some(l=>Math.abs(l.y-p)<(detail?32:23)&&l.x<x+width/2+4&&l.x+l.w+4>x-width/2)
    if(collides(y))y+=36
    if(collides(y)||y>w.h-12)return
    c.font=font;c.fillStyle=ink
    c.strokeStyle=night?'#131518':'#F3EFE6';c.lineJoin='round';c.lineWidth=4
    c.strokeText(text,x,y);c.fillText(text,x,y)
    if(active){c.fillStyle='#FFB800';c.fillRect(x-tw/2,y+11,tw,2.5)}
    w.labels.push({x:x-width/2,y,w:width,id})
    if(detail){
      c.font='13px '+glyph;c.fillStyle=night?'#CBC5B8':'#625A4A'
      c.strokeText(detail,x,y+20);c.fillText(detail,x,y+20)
      w.labels.push({x:x-width/2,y:y+20,w:width,id})
    }
  }
  heading('lex','EM alignment','Noisy channel · t(f|e)',0,19)
  heading('opts','Phrase table',entry('opts').values.length+' options',0,12)
  heading('bitext','Parallel corpus',entry('bitext').values.length+' pairs',0,12)
  heading('b3','Beam decoder','k = '+k,-1,16)
  heading('events','Language model','',-1,7.2)
  heading('matches','Evaluation',entry('bleu').label,6,-8.5)
  heading('mono','English corpus','',0,7.1,true)
  for(const [id,lang] of [['fr','French'],['out','English']]){
    heading(id,lang,'',0,4.3,true)
    const {x,y}=xy(id,0,0,.5)
    const text=words(id)
    c.font='500 13px '+glyph
    const width=c.measureText(text).width
    if(scale<15&&x>width/2&&x<w.w-width/2&&y>15&&y<w.h-16){
      c.fillStyle=night?'#262A30':'#FFFFFF';c.fillRect(x-width/2-5,y-9,width+10,18)
      c.fillStyle=ink;c.fillText(text,x,y)
    }
  }
  c.restore()
}

export function locator(host:HTMLElement,select:(id:string)=>void){
  const canvas=document.createElement('canvas')
  host.append(canvas)
  canvas.width=360;canvas.height=190
  canvas.title='Jump to a station · click the space between stations for the overview'
  const c=canvas.getContext('2d')!
  let bounds:{id:string,x:number,y:number,w:number,h:number}[]=[]
  canvas.onclick=e=>{
    const a=canvas.getBoundingClientRect()
    const x=360*(e.clientX-a.left)/a.width,y=190*(e.clientY-a.top)/a.height
    const b=bounds.find(v=>Math.abs(x-v.x)<=v.w/2+5&&Math.abs(y-v.y)<=v.h/2+4)
    select(b?.id??'')
  }
  return (blocks:Block[],paths:Path[],focus:string[])=>{
    const ink=getComputedStyle(host).getPropertyValue('--ink').trim()
    const active=focus.map(station)
    c.clearRect(0,0,360,190)
    const xy=([x,y]:number[])=>[178+x*2.97,92-y*3]
    const center=(id:string)=>xy(blocks.find(b=>b.id===id)!.at)
    c.lineWidth=2
    for(const p of paths.filter(p=>highways.includes(route(p))||isFan(p)&&p.strength===1)){
      const [x,y]=center(p.from.id),[u,v]=center(p.to.id)
      c.beginPath();c.moveTo(x,y);if(route(p)==='fr:opts')c.lineTo(u,y)
      c.lineTo(u,v);c.strokeStyle='#B07A1EB0';c.stroke()
    }
    bounds=blocks.filter(b=>primary.includes(b.id)).map(b=>{
      const [x,y]=xy(b.at),w=b.size[0]*2.97,h=b.size[1]*3
      const selected=active.includes(b.id)&&active.length<primary.length
      c.fillStyle=selected?'#B07A1E':ink+'38'
      c.fillRect(x-w/2,y-h/2,w,h)
      c.strokeStyle=selected?ink:ink+'99';c.lineWidth=selected?3:1
      c.strokeRect(x-w/2,y-h/2,w,h)
      return {id:b.id,x,y,w,h}
    })
  }
}
