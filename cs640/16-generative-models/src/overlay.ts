// Local adapter to the engine's private drawing state (same approach as the accepted Unit 1–2 maps):
// per-instance colour overrides, numbered zone pills with the dashed route in the overview, and
// projected chips that label the parts of each machine when its step is in focus.
import * as T from 'three'
import type {World,Ref,Block,XYZ} from '../../../engine/index.ts'
import {paper,type Mode} from '../../../engine/appearance.ts'
import {DFS,zones,tones,H,GN,AE,DFX,DFY,DFZ,BN,GD,BACK,RUG,NETX,type Scene} from './scene.ts'

type Entry={spec:Block,mesh:T.InstancedMesh,box:T.Box3,shadow:T.Object3D}
type Bridge={
  blocks:Map<string,Entry>
  ctx:CanvasRenderingContext2D,w:number,h:number,cam:T.PerspectiveCamera,focus:Set<string>,mode:Mode,
  labels:{x:number,y:number,w:number,id:string}[],stale:boolean,
  paint:()=>void,colorize:(e:Entry)=>void
}
const ui='600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
const big='600 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
const mono='13px ui-monospace, "SF Mono", Menlo, monospace'

export function overlay(world:World,scene:Scene,go:(title:string)=>void){
  const b=world as unknown as Bridge
  const color=new T.Color()
  const colorize=b.colorize.bind(b)
  b.colorize=e=>{
    colorize(e)
    const f=scene.tints[e.spec.id]
    if(!f)return
    for(let i=0;i<e.mesh.count;i++){
      const t=f(i)
      if(t)e.mesh.setColorAt(i,color.set(t))
    }
    e.mesh.instanceColor!.needsUpdate=true
  }
  const select=world.onSelect
  world.onSelect=r=>{
    if(r.id.startsWith('zone-'))go(zones[Number(r.id.slice(5))].step)
    else select?.(r)
  }
  const paint=b.paint.bind(b)
  b.paint=()=>{
    const all=b.blocks,overview=!b.focus.size
    b.blocks=new Map([...all].map(([id,e])=>[id,(overview||(e.spec.priority??0)<0)?{...e,spec:{...e.spec,label:''}}:e]))
    try{paint()}finally{b.blocks=all}
    // The engine's contact shadow widens with height; under the decks at height 10 it becomes a
    // large grey smudge on the floor. Keep contact shadows for things on the floor only.
    for(const e of all.values())if(e.box.min.y+e.mesh.position.y>1)e.shadow.visible=false
    extras()
  }
  function extras(){
    const {ctx:c,w,h,cam,focus,mode}=b
    const ink=paper[mode].ink,panel=paper[mode].panel,fam=tones[mode].crimson
    const overview=!focus.size
    const project=(p:XYZ)=>{const v=new T.Vector3(...p).project(cam);return [(v.x+1)*w/2,(1-v.y)*h/2,v.z] as const}
    const placed:number[][]=b.labels.map(l=>[l.x,l.y-12,l.x+l.w,l.y+12])
    const free=(x0:number,y0:number,x1:number,y1:number)=>x0>4&&x1<w-4&&y0>4&&y1<h-4&&!placed.some(([a,bb,cc,d])=>x0<cc&&x1>a&&y0<d&&y1>bb)
    const visible=(id:string)=>{const e=b.blocks.get(id);return !!e&&(overview||focus.has(id))}
    function chip(p:XYZ,text:string,o:{align?:'left'|'right'|'center',dy?:number,dx?:number,font?:string,tone?:string,force?:boolean}={}){
      const [x0,y0,z]=project(p)
      if(z>1)return
      const x=x0+(o.dx??0),y=y0+(o.dy??0)
      c.font=o.font??mono
      const tw=Math.ceil(c.measureText(text).width)+12
      const left=o.align==='right'?x-tw:o.align==='left'?x:x-tw/2
      if(!o.force&&!free(left,y-11,left+tw,y+11))return
      placed.push([left,y-11,left+tw,y+11])
      c.fillStyle=panel;c.strokeStyle=o.tone??ink
      c.beginPath();c.roundRect(left,y-10.5,tw,21,3);c.fill()
      c.globalAlpha=o.tone?.9:.22;c.lineWidth=1;c.stroke();c.globalAlpha=1
      c.fillStyle=o.tone??ink;c.textBaseline='middle';c.textAlign='left';c.fillText(text,left+6,y+.5)
    }
    c.save()
    if(overview){
      // the two levels every machine spans
      const lv=(p3:XYZ,text:string)=>{const p=project(p3);c.font=big;c.fillStyle=ink;c.globalAlpha=.75;c.textAlign='left';c.textBaseline='middle';c.fillText(text,p[0]+14,p[1]);c.globalAlpha=1}
      lv([DFX(100)+DFS/2+.4,H,DFZ(100)],'noise  z ~ N(0, I)');lv([DFX(100)+2.4,0,BACK+4.4],'data  x')
      const pts=zones.map(z=>project(z.at))
      c.setLineDash([4,5]);c.lineWidth=1.6;c.strokeStyle=fam;c.globalAlpha=.9
      c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
      c.setLineDash([]);c.globalAlpha=1
      zones.forEach((z,i)=>{
        const [x,y]=pts[i]
        c.font=big
        const tw=Math.ceil(c.measureText(z.name).width)+44
        if(x<tw/2||x>w-tw/2||y<14||y>h-14)return
        c.fillStyle=panel;c.strokeStyle=ink+'55';c.lineWidth=1
        c.beginPath();c.roundRect(x-tw/2,y-14,tw,28,14);c.fill();c.stroke()
        c.fillStyle=fam;c.beginPath();c.arc(x-tw/2+14,y,10.5,0,Math.PI*2);c.fill()
        c.fillStyle=panel;c.font=ui;c.textAlign='center';c.textBaseline='middle';c.fillText(String(i+1),x-tw/2+14,y+.5)
        c.font=big;c.fillStyle=ink;c.fillText(z.name,x+10,y+.5)
        b.labels.push({x:x-tw/2,y,w:tw,id:'zone-'+i})
      })
      c.restore();return
    }
    // ---------------------------------------------------------------- per-zone chips
    const g=scene.gan,v=scene.vae,d=scene.df
    if(visible('ganX')&&g){
      chip([GN.plate[0]+3.6,.2,GN.plate[2]+3.4],'real ●  fake ●',{align:'left'})
      chip([GN.plate[0],0,GN.plate[2]-3.9],'it '+g.ck.it+' · D(real) '+g.dr.toFixed(2)+' · D(fake) '+g.df.toFixed(2),{dy:-6})
    }
    if(visible('ganZ')&&g)chip([GN.deck[0],H+.2,GN.deck[2]-3.5],'z ~ N(0, I)  ·  2 numbers',{dy:-8})
    if(visible('ganG1'))chip([GN.plate[0]-5.6,8.6,BACK],'generator G',{font:ui})
    if(visible('ganD2'))chip([GN.plate[0]+5.6,9.8,BACK],'detective D',{font:ui})
    if(visible('ganSect')&&g)chip([GN.plate[0]-3.3,.3,GN.plate[2]+GN.size/2+1.3],'real · fake',{align:'right'})
    if(visible('aeMap')&&v){
      chip([AE.map[0],H+.2,AE.map[2]-AE.mapSize/2-.5],'code z = ('+v.z[0].toFixed(2)+', '+v.z[1].toFixed(2)+')'+(scene.st.pick?'  · picked':'  · μ of the input'),{dy:-6})
      chip([AE.e2[0]-1.6,AE.e2[1],AE.e2[2]],'encoder',{align:'right',font:ui})
      chip([AE.d2[0]+1.6,AE.d2[1],AE.d2[2]],'decoder',{align:'left',font:ui})
      chip([AE.inp[0],0,AE.inp[2]+2.4],'x  · 144 pixels',{dy:4})
      chip([AE.out[0],0,AE.out[2]+2.4],'x̂',{dy:4})
    }
    if(visible('df0')&&d){
      for(const t of [0,40,100])chip([DFX(t)-DFS/2-.2,DFY(t),DFZ(t)],'t = '+t,{align:'right'})
      chip([DFX(100)+DFS/2+.4,DFY(100),DFZ(100)],'forward: fixed  ↑   reverse: learned  ↓',{align:'left'})
    }
    if(visible('dfOut')&&d)chip([NETX,10.6,BACK+1.2],'one network · every t',{font:ui})
    if(visible('dfWall')){
      chip([RUG.at[0],.2,RUG.at[2]-RUG.d/2-.3],'X_t = √(1 − p) X_{t−1} + √p u_t,  p = 0.01 · 3,000 runs',{dy:-8})
      chip([RUG.at[0]-RUG.w/2,.2,RUG.at[2]+RUG.d/2+.2],'t = 0',{dy:10})
      chip([RUG.at[0]+RUG.w/2,.2,RUG.at[2]+RUG.d/2+.2],'t = 500',{dy:10})
    }
    if(visible('bnGan')&&g&&d){
      chip([BN.gan[0],0,BN.gan[2]-BN.size/2-.3],'GAN · 1 pass',{font:ui,dy:-8})
      chip([BN.df[0],0,BN.df[2]-BN.size/2-.3],'diffusion · '+(d.rev.times.length-1)+' steps',{font:ui,dy:-8})
    }
    if(visible('gdDens')){
      chip([GD.dens[0],2.1,GD.dens[2]-3.3],'score: p(x)',{font:ui})
      chip([GD.data[0],.3,GD.data[2]-3.3],'sample: x ~ p',{font:ui})
    }
    c.restore()
  }
  return {recolor(){for(const e of b.blocks.values())b.colorize(e);b.stale=true}}
}
export type {Ref}
