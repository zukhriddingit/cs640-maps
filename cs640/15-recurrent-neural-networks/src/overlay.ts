// Subject-aware drawing on the engine's 2D overlay: zone pills and the dashed tour route on the
// overview, row labels, operators and equations in close views, and per-cell colour overrides
// (family hue for "a value on a large thing", vermilion for a failure). Geometry, picking,
// flights and the render loop stay with the engine's World.
import * as T from 'three'
import type {World,Ref,Block,XYZ} from '../../../engine/index.ts'
import {cell} from '../../../engine/index.ts'
import {paper,type Mode} from '../../../engine/appearance.ts'
import {type Mix,zones,DX,Y0,HH,YO,HO,YL,ZB,ZO,ZQ,ZR,ZL,ZA,BARS,xs,lsym,type Tints,type Tone} from './scene.ts'
import {ABC,H,CH,RC,show,type State,type Computed} from './state.ts'
import {fmt} from './model.ts'

type Entry={spec:Block,mesh:T.InstancedMesh,box:T.Box3}
type Bridge={
 blocks:Map<string,Entry>
 links:Map<string,{curve:T.Curve<T.Vector3>,line:{layers:T.Layers},spec:{from:Ref,to:Ref}}>
 ctx:CanvasRenderingContext2D,w:number,h:number,cam:T.PerspectiveCamera,focus:Set<string>,mode:Mode,
 labels:{x:number,y:number,w:number,id:string}[],stale:boolean,
 paint:()=>void,colorize:(e:Entry)=>void,hover?:Ref,selected?:Ref
}
export const tones={
 light:{family:'#7A3E6E',ink:'#1C1B19',pale:'#EFE7EC',rest:'#FFFFFF',error:'#E2452B',soft:'#B98AAE'},
 night:{family:'#C77DB5',ink:'#ECE8DF',pale:'#30262D',rest:'#262A30',error:'#F0603F',soft:'#7E4F73'}
}
const ui='600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
const big='600 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
const mono='13px ui-monospace, "SF Mono", Menlo, monospace'
const serif='italic 15px Charter, "Iowan Old Style", Georgia, serif'

export function overlay(world:World,get:()=>{st:State,c:Computed,tints:Tints},go:(title:string)=>void){
 const b=world as unknown as Bridge
 const color=new T.Color(),mixTo=new T.Color()
 const colorize=b.colorize.bind(b)
 b.colorize=e=>{
  colorize(e)
  const f=get().tints[e.spec.id]
  if(!f)return
  for(let i=0;i<e.mesh.count;i++){
   const t:Tone|Mix|undefined=f(i)
   if(t===undefined)continue
   if(typeof t==='string')e.mesh.setColorAt(i,color.set(tones[b.mode][t]))
   else{
    // Flat mixes from the paper-white of a large thing, bypassing the engine's magnitude dimming.
    const base=tones[b.mode].rest,x='gate' in t?t.gate:t.signed
    const end='gate' in t?tones[b.mode].family:x<0?'#1F4FD8':(b.mode==='night'?'#F0603F':'#E2452B')
    e.mesh.setColorAt(i,color.set(base).lerp(mixTo.set(end),Math.pow(Math.min(1,Math.abs(x)),.75)))
   }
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
  // Engine chips only for blocks this map marks as worth one; captions stay.
  b.blocks=new Map([...all].map(([id,e])=>[id,(overview||(e.spec.priority??0)<0)?{...e,spec:{...e.spec,label:''}}:e]))
  try{paint()}finally{b.blocks=all}
  extras()
 }
 function extras(){
  const {ctx:c,w,h,cam,focus,mode}=b,{st,c:data}=get()
  const ink=paper[mode].ink,panel=paper[mode].panel,dim=paper[mode].dim,fam=tones[mode].family,err=tones[mode].error
  const overview=!focus.size
  const project=(p:T.Vector3)=>{const v=p.clone().project(cam);return [(v.x+1)*w/2,(1-v.y)*h/2,v.z] as const}
  const xy=(p:XYZ)=>project(new T.Vector3(...p))
  const placed:number[][]=b.labels.map(l=>[l.x,l.y-12,l.x+l.w,l.y+12])
  const free=(x0:number,y0:number,x1:number,y1:number)=>x0>4&&x1<w-4&&y0>4&&y1<h-4&&!placed.some(([a,bb,cc,d])=>x0<cc&&x1>a&&y0<d&&y1>bb)
  const visible=(id:string)=>{const e=b.blocks.get(id);return !!e&&e.mesh.layers.isEnabled(0)&&(overview||focus.has(id))}
  function chip(x:number,y:number,text:string,o:{align?:'left'|'right'|'center',font?:string,tone?:string,id?:string,force?:boolean,bare?:boolean}={}){
   c.font=o.font??mono
   const tw=Math.ceil(c.measureText(text).width)+12
   let left=o.align==='right'?x-tw:o.align==='left'?x:x-tw/2
   if(o.force)left=Math.max(4,Math.min(w-4-tw,left))  // a forced chip slides inside the canvas instead of being cut
   if(!o.force&&!free(left,y-11,left+tw,y+11))return false
   placed.push([left,y-11,left+tw,y+11])
   if(!o.bare){
    c.fillStyle=panel;c.strokeStyle=o.tone??ink;c.globalAlpha=1
    c.beginPath();c.roundRect(left,y-10.5,tw,21,3);c.fill()
    c.globalAlpha=o.tone?.9:.22;c.lineWidth=1;c.stroke();c.globalAlpha=1
   }
   c.fillStyle=o.tone??ink;c.textBaseline='middle';c.textAlign='left';c.fillText(text,left+6,y+.5)
   if(o.id)b.labels.push({x:left,y,w:tw,id:o.id})
   return true
  }
  const line=(a:XYZ,z:XYZ,stroke:string,dash:number[]=[],width=1.2,alpha=1)=>{
   const [x0,y0]=xy(a),[x1,y1]=xy(z)
   c.save();c.setLineDash(dash);c.strokeStyle=stroke;c.lineWidth=width;c.globalAlpha=alpha
   c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();c.restore()
  }
  c.save()
  const n=data.n,sel=Math.min(st.t,n-1)
  if(overview){
   // The tour route in lecture order, with numbered zone pills.
   const pts=zones.map(z=>xy(z.at(data)))
   c.setLineDash([4,5]);c.lineWidth=1.7;c.strokeStyle=fam;c.globalAlpha=.9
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
    c.fillStyle=paper[mode].panel;c.textAlign='center';c.textBaseline='middle';c.font=ui;c.fillText(String(i+1),x-tw/2+14,y+.5)
    c.fillStyle=ink;c.font=big;c.fillText(z.name,x+10,y+.5)
    b.labels.push({x:x-tw/2,y,w:tw,id:'zone-'+i})
   })
   // Time arrow under the street.
   if(n>1){
    line([0,0,-1.6],[xs(n-1),0,-1.6],ink,[],1.2,.55)
    const [ax,ay]=xy([xs(n-1)+.6,0,-1.6]);c.fillStyle=ink;c.globalAlpha=.55;c.font=serif;c.textAlign='left';c.fillText('time →',ax+4,ay+1);c.globalAlpha=1
   }
   c.restore();return
  }
  // ------------------------------------------------ street
  const street=visible('h0')
  if(street){
   const lx=-1.2
   const lab=(y:number,text:string)=>{const [px,py]=xy([lx,y,0]);chip(px,py,text,{align:'right',font:ui})}
   if(!visible('hA')){
    lab(Y0+HH/2,'hₜ  32 units');lab(YO+HO/2,'ŷₜ  next char');lab(.3,'xₜ')
    if(visible('L0'))lab(YL+.6,'loss')
   }
   // Step numbers and the top prediction above each output column.
   for(let t=0;t<n;t++){
    if(!visible('y'+t))continue
    const p=data.rnn[t].p,k=p.indexOf(Math.max(...p))
    const [px,py]=xy([xs(t),YO+HO+(visible('L'+t)?2.6:.5),0])
    chip(px,py,'→'+show(ABC[k]),{tone:t===sel?fam:undefined})
   }
   // Mark the true next character in each output column with a family tick.
   c.strokeStyle=fam;c.lineWidth=2.4
   for(let t=0;t<n-1;t++){
    if(!visible('y'+t))continue
    const e=b.blocks.get('y'+t)!
    const {pos,size}=cell(e.spec,data.x[t+1])
    const [x0,y0]=project(pos.clone().add(new T.Vector3(size.x/2+.04,0,.16)))
    const [x1]=project(pos.clone().add(new T.Vector3(size.x/2+.3,0,.16)))
    c.beginPath();c.moveTo(x0,y0);c.lineTo(Math.max(x1,x0+5),y0);c.stroke()
   }
   // The characters on their floor tiles, in close views.
   if(!overview){
    c.font='600 15px ui-monospace, "SF Mono", Menlo, monospace';c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle'
    for(let t=0;t<n;t++){
     if(!visible('in'+t))continue
     const [px,py]=xy([xs(t),.62,0]);c.fillText(show(st.text[t]),px,py)
    }
   }
   // A highlighted hidden unit, followed across time.
   if(st.unit>=0){
    for(let t=0;t<n;t++){
     if(!visible('h'+t))continue
     const e=b.blocks.get('h'+t)!,{pos,size}=cell(e.spec,st.unit)
     const [x0,y0]=project(pos.clone().add(new T.Vector3(-size.x/2-.05,0,.22)))
     const [x1]=project(pos.clone().add(new T.Vector3(-size.x/2-.35,0,.22)))
     c.strokeStyle=fam;c.lineWidth=3;c.beginPath();c.moveTo(Math.min(x1,x0-5),y0);c.lineTo(x0,y0);c.stroke()
    }
    const e=b.blocks.get('h0')!,{pos}=cell(e.spec,st.unit)
    const [px,py]=project(pos.clone().add(new T.Vector3(-1.3,0,0)))
    chip(px,py,'unit '+st.unit,{align:'right',tone:fam})
   }
   // The fixed window: the last k characters before the selected step's prediction.
   if(visible('win')){
    const k=st.window,a=Math.max(0,sel-k+1)
    if(k>0){
     const y=-.25
     line([xs(a)-.55,y,.7],[xs(sel)+.55,y,.7],fam,[],3)
     const [px,py]=xy([(xs(a)+xs(sel))/2,y,.7])
     chip(px,py+16,'window k = '+k+' → predicts step '+(sel+2),{tone:fam,force:true})
    }
   }
   if(data.diff&&visible('dif')){
    const [px,py]=xy([-1.2,0,1.7]);chip(px,py,'‖hₜ − h′ₜ‖',{align:'right',font:ui,tone:fam})
   }
  }
  // ------------------------------------------------ loop
  if(visible('hA')){
   const [px0,py]=xy([-9.5,Y0+HH+5.4,0]),px=Math.max(px0,175)
   chip(px,py-20,'hₜ = tanh(W_xh xₜ + W_hh hₜ₋₁ + b_h)',{font:serif,force:true})
   chip(px,py+6,'yₜ = W_hy hₜ + b_y',{font:serif})
  }
  // ------------------------------------------------ windows
  if(visible('win')){
   const e=b.blocks.get('win')!
   CH.windows.forEach((wd,i)=>{
    const {pos}=cell(e.spec,i),hgt=e.spec.height!(i,e.spec.values[i])
    const [px,py]=project(pos.clone().setY(hgt+.35))
    chip(px,py,fmt(wd.val/Math.LN2,2),{font:'12px ui-monospace, Menlo, monospace'})
   })
   const m=b.blocks.get('winM')!
   ;[0,1].forEach(i=>{const {pos}=cell(m.spec,i),hgt=m.spec.height!(i,m.spec.values[i]);const [px,py]=project(pos.clone().setY(hgt+.35));chip(px,py,fmt(m.spec.values[i],2),{font:'12px ui-monospace, Menlo, monospace',tone:fam})})
   const [qx,qy]=xy([e.spec.at[0],0,e.spec.at[2]+1.5])
   chip(qx,qy+8,'held-out bits per character · lower is better',{font:ui})
  }
  // ------------------------------------------------ opened LSTM cell
  if(visible('oc-c')){
   const names=['cPrev','f','i','g','c','o','h'],labs=['cₜ₋₁','fₜ','iₜ','c̃ₜ','cₜ','oₜ','hₜ']
   const ops=['×','','×','+','','→']
   names.forEach((k,j)=>{
    const e=b.blocks.get('oc-'+k)!
    const [px,py]=xy([e.spec.at[0],.0,e.spec.at[2]+1.1])
    chip(px,py+4,labs[j],{font:big,force:true,tone:['f','i','o'].includes(k)?fam:undefined})
    if(j<6&&ops[j]){
     const e2=b.blocks.get('oc-'+names[j+1])!
     const [ox,oy]=xy([(e.spec.at[0]+e2.spec.at[0])/2,e.spec.at[1],e.spec.at[2]])
     chip(ox,oy,ops[j],{font:big,bare:true,force:true})
    }
   })
   const base=b.blocks.get('oc-c')!.spec
   const [tx,ty]=xy([base.at[0]-1.1,base.at[1]+H*.1+1.6,base.at[2]])
   chip(tx,ty,'cₜ = fₜ ⊙ cₜ₋₁ + iₜ ⊙ c̃ₜ      hₜ = oₜ ⊙ tanh(cₜ)',{font:serif,force:true})
   const [sx,sy]=xy([base.at[0]-1.1,0,base.at[2]+2.4])
   chip(sx,sy+10,"step "+(sel+1)+" · input '"+show(ABC[data.x[sel]])+"'",{font:ui,tone:fam,force:true})
  }
  if(visible('c0')&&!visible('oc-c')){
   const [px,py]=xy([-1.2,.4,ZB+.35]);chip(px,py+14,'cₜ  cell state belt',{align:'right',font:big,tone:fam,force:true})
   const [fx,fy]=xy([-1.2,4.2,ZB-2.05]);chip(fx,fy,'fₜ  forget valves (white wipe → plum keep)',{align:'right',font:big,force:true})
  }
  // ------------------------------------------------ gradient lane
  if(visible('gR')){
   const T0=data.lane.x.length,x1=xs(T0-1)+.5
   const rows:[string,number,string][]=[['ak',ZA,'a = '+fmt(st.a,2)+'  aᵏ'],['gR',ZR,st.linear?'RNN, W_hh only':'vanilla RNN'],['gL',ZL,'LSTM (cell)']]
   const one=BARS*6/13
   for(const [id,z,text] of rows){
    if(!visible(id))continue
    line([-.7,one,z],[x1,one,z],ink,[3,4],1,.5)
    if(id==='ak'){const [px,py]=xy([x1+.3,logBarSafe(data.lane.ak[T0-1])+.3,z]);chip(px,py-12,text,{align:'left',font:big})}
   }
   if(visible('rq')){const [px,py]=xy([x1+.3,.3,ZQ]);chip(px,py+16,'task: recall '+lsym[data.lane.target]+' after '+(T0-1)+' noise steps',{align:'left',font:big})
   }
   const [ox,oy]=xy([x1+.2,one,ZA]);chip(ox,oy,'dashed: 1 = gradient at the loss · log scale, floor 10⁻⁶',{align:'left',font:mono})
   // the verdicts at the end of the sequence
   const tgt=data.lane.target
   const res:[string,number[],number][]=[['gR',data.lane.rnn.p,ZR],['gL',data.lane.lstm.p,ZL]]
   for(const [id,p,z] of res){
    if(!visible(id))continue
    const k=p.indexOf(Math.max(...p)),ok=k===tgt
    const [px,py0]=xy([x1+.3,.2,z]),py=py0+(id==='gL'?-13:13)
    chip(px,py,(id==='gL'?'LSTM':st.linear?'RNN, W_hh only':'vanilla')+' · p('+lsym[tgt]+') = '+fmt(p[tgt],2)+(ok?' ✓':' ✗ says '+lsym[k]),{align:'left',font:big,tone:ok?fam:err,force:true})
   }
   // first-to-last ratio, the number that matters
   const ratio=(arr:number[])=>arr[0]
   const r1=ratio(data.lane.clipped??data.lane.ratioR),r2=ratio(data.lane.ratioL)
   const [qx,qy]=xy([0,logBarSafe(r1)+.5,ZR]);if(visible('gR'))chip(qx,qy-14,(st.linear?'W_hh only':'vanilla')+' ×'+fmt(r1,2),{font:big,tone:r1>1e3?err:fam,force:true})
   const [wx,wy]=xy([0,logBarSafe(r2)+.5,ZL]);if(visible('gL'))chip(wx,wy-14,'LSTM ×'+fmt(r2,2),{font:big,tone:fam,force:true})
  }
  if(visible('acc')){
   const e=b.blocks.get('acc')!
   const [rx,ry]=xy([e.spec.at[0]+e.spec.size[0]/2+.3,.3,e.spec.at[2]-.4]);chip(rx,ry,'vanilla',{align:'left',font:ui})
   const [lx,ly]=xy([e.spec.at[0]+e.spec.size[0]/2+.3,.3,e.spec.at[2]+.4]);chip(lx,ly,'LSTM',{align:'left',font:ui,tone:fam})
   const [gx,gy]=xy([e.spec.at[0],0,e.spec.at[2]+1.6]);chip(gx,gy+6,'accuracy by gap (chance 0.25)',{font:ui})
  }
  // ------------------------------------------------ shapes and curve
  const names=['one to one','one to many','many to one','many to many','synced']
  for(let s=0;s<5;s++){
   if(!visible('ps'+s))continue
   const e=b.blocks.get('ps'+s)!
   const [px,py]=xy([e.spec.at[0],0,1.1])
   chip(px,py+6,names[s],{font:ui})
  }
  if(visible('ps0')){
   const e=b.blocks.get('ps0')!
   const lab=(y:number,t:string)=>{const [px,py]=xy([e.spec.at[0]-.7,y,-.4]);chip(px,py,t,{align:'right',font:mono,force:true})}
   lab(2.19,'out');lab(1.2,'state');lab(.21,'in')
  }
  if(visible('curve')){
   const e=b.blocks.get('curve')!
   const [px,py]=xy([e.spec.at[0]-e.spec.size[0]/2-.3,.2,e.spec.at[2]]);chip(px,py,'held-out loss, step 0 → 4,000',{align:'right',font:ui,tone:fam})
  }
  // ------------------------------------------------ writing
  if(visible('next')){
   const e=b.blocks.get('next')!
   const [px,py]=xy([e.spec.at[0]-e.spec.size[0]/2-.3,.2,e.spec.at[2]]);chip(px,py,'τ = '+fmt(st.temp,2),{align:'right',font:big,tone:fam,force:true})
   const g=b.blocks.get('gen')!
   const [gx,gy]=xy([g.spec.at[0]-g.spec.size[0]/2-.3,.2,g.spec.at[2]]);chip(gx,gy,'sample',{align:'right',font:ui})
   // the four likeliest next characters, on their bars
   const sz=e.spec.size,cols=e.spec.cols
   data.next.map((p,i)=>[p,i]).sort((u,v)=>v[0]-u[0]).slice(0,4).forEach(([p,i])=>{
    const [qx,qy]=xy([e.spec.at[0]-sz[0]/2+(i+.5)*sz[0]/cols,.12+p*9,e.spec.at[2]])
    chip(qx,qy-12,"'"+show(ABC[i])+"' "+fmt(p,2),{tone:fam})
   })
   // the sampled characters, on their tiles
   const gs=g.spec.size,gc=g.spec.cols
   c.font='600 16px ui-monospace, "SF Mono", Menlo, monospace';c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle'
   data.gen.forEach((k,i)=>{
    const [qx,qy]=xy([g.spec.at[0]-gs[0]/2+(i%gc+.5)*gs[0]/gc,.2+(g.spec.thickness??.36)/2+.02,g.spec.at[2]-gs[1]/2+(Math.floor(i/gc)+.5)*gs[1]/2])
    c.fillText(show(ABC[k]),qx,qy)
   })
  }
  c.restore()
 }
 return {
  recolor(){for(const e of b.blocks.values())b.colorize(e);b.stale=true}
 }
}
function logBarSafe(r:number){return Math.max(.04,Math.min(BARS,(Math.log10(Math.max(r,1e-12))+6)*BARS/13))}
export {DX,ZO,RC}
