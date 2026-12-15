import * as T from 'three'
import {mount,el,button,choose,slider,type Block} from '../../../engine/index.ts'
import {lessons,chapters,overview,type Lesson} from './study.ts'
import {questions} from './quiz.ts'
import {build,zones,FAMILY,CLASS,GREY,type Live,type Mode,type Tag} from './scene.ts'
import {Draft} from './draft.ts'
import {overlay} from './overlay.ts'
import {run,starts,stats,ascent,inpaint,token1,token2,jointCompare,draw,rng,binAngle,binRadius,MU,TS,sweep,fmt,AR,
 type V2,type Run,type Shape} from './model.ts'
import './style.css'

document.body.classList.add('cgm17')
type State={c:number,w:number,s:number,k:number,i:number,seed:number,joint:boolean,asc:number,
 inp:{known:number,c:number,w:number,seed:number},ar:Shape&{seed:number,n:number},rej:number}
const st:State={c:1,w:3,s:3,k:20,i:0,seed:1,joint:false,asc:300,inp:{known:0,c:0,w:1,seed:3},
 ar:{c:1,w:1,temp:1,k:24,p:1,seed:5,n:60},rej:11}
let mode:Mode='light'

// ------------------------------------------------------------------ computation, cached by input
const N=200
const cache=new Map<string,unknown>()
function memo<X>(key:string,f:()=>X):X{
 if(!cache.has(key)){if(cache.size>40)cache.clear();cache.set(key,f())}
 return cache.get(key) as X
}
const xs=()=>memo('xs'+st.seed,()=>starts(N,st.seed*7919))
const cfgRun=()=>memo('cfg'+[st.seed,st.c,st.w,st.joint],()=>run(xs(),st.joint?'joint':'cfg',st.c,st.w))
const cgRun=()=>memo('cg'+[st.seed,st.c,st.s],()=>run(xs(),'cg',st.c,st.s))
const draws=()=>memo('draws'+st.rej,()=>run(starts(100,st.rej*104729),'cfg',1,0,false).traj[TS.length-1])
const ascFrom=(c:number)=>c%3+1
const asc=()=>memo('asc'+st.c,()=>{const m=MU[(ascFrom(st.c)-1)*3+1];return ascent([m[0]+.05,m[1]-.05],st.c)})
const inpEnds=()=>memo('inp'+[st.inp.known,st.inp.c,st.inp.w,st.inp.seed],()=>{const t=inpaint(st.inp.known,60,st.inp.seed*31,st.inp.c,st.inp.w);return t[t.length-1]})
function arLive(){
 const s={...st.ar,c:st.c}
 const t1=token1(s)
 const r=rng(st.ar.seed*65537)
 const drawn:{a:number,r:number,u:V2}[]=[]
 for(let j=0;j<st.ar.n;j++){
  const a=draw(t1.final,r.u()),t2=token2(a,s),rb=draw(t2.final,r.u())
  const ang=binAngle(a)+(r.u()-.5)*.2,rad=binRadius(rb)+(r.u()-.5)*.18
  drawn.push({a,r:rb,u:[rad*Math.cos(ang),rad*Math.sin(ang)]})
 }
 const last=drawn.length?drawn[drawn.length-1].a:-1
 const f=last>=0?token2(last,s):undefined
 return {shape:s,raw:t1.raw,final:t1.final,kept:t1.kept,drawn,last,fan:f?.final??[],fanRaw:f?.raw??[]}
}
function sweepFor(c:number){
 const S=sweep.stats as Record<string,{on:number,spread:number,share:number[]}>
 const W=sweep.W as number[]
 return {W,on:W.map(w=>S['cfg|'+c+'|'+w].on),spread:W.map(w=>S['cfg|'+c+'|'+w].spread),centre:W.map(w=>S['cfg|'+c+'|'+w].share[1])}
}
function live():Live{
 const cfg=cfgRun(),cg=cgRun()
 return {c:st.c,w:st.w,s:st.s,k:st.k,i:st.i,joint:st.joint,mode,cfg,cg,
  cfgStats:memo('cfgS'+[st.seed,st.c,st.w,st.joint],()=>stats(cfg.traj[TS.length-1],st.c)),
  cgStats:memo('cgS'+[st.seed,st.c,st.s],()=>stats(cg.traj[TS.length-1],st.c)),
  draws:draws(),asc:asc(),ascShown:st.asc,ascFrom:ascFrom(st.c),
  ar:arLive(),inp:{known:st.inp.known,c:st.inp.c,w:st.inp.w,ends:inpEnds()},sweep:sweepFor(st.c)}
}
/** The sample whose guided step differs most from its unguided one at step k: a readable arrow picture. */
function pickSample(r:Run,k:number){
 let best=0,bv=-1
 r.probes[k].forEach((p,i)=>{
  const g=Math.hypot(p.guide[0],p.guide[1]),u=Math.hypot(p.uncond[0],p.uncond[1])
  const v=g*(g<2.2&&u<2.2?1:.1)
  if(v>bv){bv=v;best=i}
 })
 return best
}

// ------------------------------------------------------------------ state in the URL
const state={
 encode:()=>[st.c,st.w,st.s,st.k,st.i,st.seed,+st.joint].join('_'),
 restore:(text:string)=>{
  const v=text.split('_').map(Number)
  if(v.length!==7||v.some(x=>!Number.isFinite(x)))return
  const [c,w,s,k,i,seed,joint]=v
  if(![1,2,3].includes(c)||w<0||w>8||s<0||s>8||k<0||k>39||i<0||i>=N||seed<1||seed>999)return
  Object.assign(st,{c,w,s,k:Math.round(k),i:Math.round(i),seed:Math.round(seed),joint:!!joint})
  restored=true;schedule()
 }
}
let restored=false,current=-1
let apply=()=>{},syncDock=()=>{},syncPanel=()=>{}
let pending=false
function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;apply()})}
let tags:Tag[]=[]

const fam=FAMILY.light
const app=mount({title:'Controlling generative models',number:'17',chapters,questions,state,overview,
 theme:{accent:fam,sky:'#F3EFE6',panel:'#FBF9F4',family:fam,flow:fam},
 legend:[[CLASS.light[0],'class 1'],[CLASS.light[1],'class 2'],[CLASS.light[2],'class 3'],[fam,'condition c · guidance'],[GREY.light,'unconditional']]
},({world,dock,refresh})=>{
 const root=dock.closest('main')!
 const brand=root.querySelector('header .brand')
 if(brand?.lastChild)brand.lastChild.textContent='Unit 3'
 const d=new Draft(world)
 const front=new T.DirectionalLight(0xffffff,.6);front.position.set(2,4,10);front.layers.enableAll();d.a.scene.add(front)
 overlay(d,()=>tags,title=>app.go(lessons.findIndex(l=>l.title===title)))
 // Test hook for sim/shots.mjs: client-pixel position of instance i of a block or part (top face, live camera)
 // and the value its hover card should show.
 ;(window as unknown as {__cgm17:unknown}).__cgm17={at(id:string,i:number,lift=.4){
  const e=d.a.blocks.get(id);if(!e||i<0||i>=e.mesh.count)return null
  const m=new T.Matrix4();e.mesh.getMatrixAt(i,m)
  const p=new T.Vector3().setFromMatrixPosition(m),sc=new T.Vector3().setFromMatrixScale(m)
  p.y+=sc.y*lift;p.applyMatrix4(e.mesh.matrixWorld).project(d.a.cam)
  const r=d.a.ctx.canvas.getBoundingClientRect(),det=e.spec.detail?.(i)
  return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2,name:det?.name??'',value:det?.value??''}}}
 const appearance=world.appearance.bind(world)
 world.appearance=m=>{mode=m;appearance(m);if(current>=0||restored)apply()}
 const select=world.onSelect
 world.onSelect=r=>{
  if(r.id.startsWith('zone-')){app.go(lessons.findIndex(l=>l.title===zones[Number(r.id.slice(5))].step));return}
  if(r.id==='keys'&&r.index){st.c=r.index;apply();return}
  if((r.id==='cfgend'||r.id==='cgend')&&r.index!==undefined){st.i=r.index;apply()}
  select?.(r)
 }
 let blocks=new Set<string>(),parts=new Set<string>(),links=new Set<string>(),bundles=new Set<string>()
 const sig=new Map<string,string>()
 apply=()=>{
  const L=live()
  const B=build(L)
  tags=B.tags
  const nb=new Set(B.blocks.map(b=>b.id)),np=new Set(B.parts.map(p=>p.id)),nl=new Set(B.paths.map(p=>p.id)),nu=new Set(B.bundles.map(b=>b.id))
  for(const id of links)if(!nl.has(id))world.remove(id)
  for(const id of blocks)if(!nb.has(id))world.remove(id)
  for(const id of parts)if(!np.has(id))d.drop(id)
  for(const id of bundles)if(!nu.has(id))d.unbundle(id)
  for(const b of B.blocks){
   const s=JSON.stringify([b.at,b.size,b.cols,b.thickness,Array.from(b.values),mode,b.tint?Array.from(b.values,(v,i)=>b.tint!(i,v)):0,b.height?Array.from(b.values,(v,i)=>b.height!(i,v)):0])
   const same=sig.get(b.id)===s
   sig.set(b.id,s)
   world.block({...b,version:same?s:undefined} as Block)
  }
  for(const p of B.parts)d.place(p)
  for(const p of B.paths)world.path(p)
  for(const u of B.bundles)d.bundle(u)
  blocks=nb;parts=np;links=nl;bundles=nu
  refresh()
  syncDock();syncPanel()
 }

 // ------------------------------------------------------------ the dock: the shared run
 const lab=el('div',dock,'lab')
 const top=el('div',lab,'row'),controls=el('div',lab,'row')
 const jump=choose(top,'Go to a zone',['Go to…',...zones.map((z,i)=>(i+1)+'  '+z.name)],0,i=>{
  if(i)app.go(lessons.findIndex(l=>l.title===zones[i-1].step));jump.selectedIndex=0})
 const keys=el('div',top,'keys')
 const keyBtn=[1,2,3].map(c=>{const b=button(keys,'c = '+c,()=>{st.c=c;apply()});b.style.setProperty('--hue',CLASS.light[c-1]);return b})
 const summary=el('span',top,'summary')
 const wS=slider(controls,'w · classifier-free',st.w,0,8,.25,x=>{st.w=x;schedule()},x=>x.toFixed(2))
 const sS=slider(controls,'s · classifier',st.s,0,8,.25,x=>{st.s=x;schedule()},x=>x.toFixed(2))
 const kS=slider(controls,'inspected step',st.k+1,1,40,1,x=>{st.k=x-1;schedule()},x=>x+' · t = '+fmt(TS[x-1]))
 button(controls,'New noise',()=>{st.seed=st.seed%999+1;apply()}).title='Draw 200 new starting points for both towers'
 syncDock=()=>{
  keyBtn.forEach((b,j)=>b.setAttribute('aria-pressed',String(st.c===j+1)))
  const setS=(r:HTMLInputElement,v:number,f:string)=>{if(document.activeElement!==r){r.value=String(v)};(r.previousElementSibling as HTMLOutputElement).value=f}
  setS(wS,st.w,st.w.toFixed(2));setS(sS,st.s,st.s.toFixed(2));setS(kS,st.k+1,(st.k+1)+' · t = '+fmt(TS[st.k]))
  const a=stats(cfgRun().traj[TS.length-1],st.c),b=stats(cgRun().traj[TS.length-1],st.c)
  summary.textContent=(st.joint?'joint temperature γ = ':'classifier-free w = ')+fmt(st.w,2)+': '+fmt(100*a.on,0)+'% on target, spread '+fmt(a.spread)+'   ·   classifier s = '+fmt(st.s,2)+': '+fmt(100*b.on,0)+'%, spread '+fmt(b.spread)
 }

 // ------------------------------------------------------------ panel kits (rebuilt when a step opens)
 let kitHost:HTMLElement|undefined,kitList:string[]=[]
 for(const [i,l] of lessons.entries())l.extra=host=>{
  if(current!==i&&!restored)enter(l)
  restored=false;current=i
  kitHost=host;kitList=l.scene.kit??[]
  apply();kit(host,kitList)
 }
 function enter(l:Lesson){
  const sc=l.scene
  if(sc.c!==undefined)st.c=sc.c
  if(sc.w!==undefined)st.w=sc.w
  if(sc.s!==undefined)st.s=sc.s
  if(sc.k!==undefined)st.k=sc.k
  st.joint=!!sc.joint
  st.asc=sc.asc??300
  if(sc.inp)Object.assign(st.inp,sc.inp)
  if(sc.ar)Object.assign(st.ar,sc.ar)
  if(sc.pick)st.i=pickSample(sc.kit?.includes('inspect')&&l.view.ids?.includes('cgcard')?cgRun():cfgRun(),st.k)
 }
 function kit(host:HTMLElement,list:string[]){
  host.replaceChildren()
  const syncs:(()=>void)[]=[]
  for(const k of list){
   const box=el('div',host,'kit')
   if(k==='rejection')rejectionKit(box,syncs)
   if(k==='ascent')ascentKit(box,syncs)
   if(k==='inspect')inspectKit(box,syncs)
   if(k==='scale')scaleKit(box)
   if(k==='sweep')sweepKit(box,syncs)
   if(k==='ar')arKit(box,syncs)
   if(k==='compare')compareKit(box,syncs)
   if(k==='joint')jointKit(box,syncs)
   if(k==='inpaint')inpaintKit(box,syncs)
  }
  syncPanel=()=>syncs.forEach(f=>f())
  syncPanel()
 }
 const head=(box:HTMLElement,text:string,note?:string)=>{el('b',box,'kit-title',text);if(note)el('p',box,'kit-note',note)}
 function rejectionKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'Sample and hope','100 draws from the model with the condition dropped. How many land in the class you want?')
  const row=el('div',box,'kit-row')
  button(row,'Draw 100 more',()=>{st.rej++;apply()},'primary-s')
  const out=el('pre',box,'kit-out')
  syncs.push(()=>{
   const L=live(),counts=[0,0,0]
   for(const p of L.draws){const q=[1,2,3].map(c=>0);void q;const b=MU.reduce((bi,m,j)=>(p[0]-m[0])**2+(p[1]-m[1])**2<(p[0]-MU[bi][0])**2+(p[1]-MU[bi][1])**2?j:bi,0);counts[Math.floor(b/3)]++}
   const near=L.draws.filter(p=>Math.hypot(p[0]-MU[(st.c-1)*3+1][0],p[1]-MU[(st.c-1)*3+1][1])<.15).length
   out.textContent='nearest-blob class:  1: '+counts[0]+'   2: '+counts[1]+'   3: '+counts[2]+'\nwanted class '+st.c+': '+counts[st.c-1]+' of 100\nwithin 0.15 of class '+st.c+'’s centre (a narrow wish): '+near+' of 100'
  })
 }
 function ascentKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'Classifier ascent','x ← x + 0.05 ∇ₓ log p₀(c | x), the classifier alone, from the centre of class '+ascFrom(st.c)+'.')
  const r=slider(box,'iterations',st.asc,0,300,1,x=>{st.asc=x;schedule()},x=>String(x))
  const out=el('pre',box,'kit-out')
  syncs.push(()=>{
   const a=asc(),j=Math.min(st.asc,a.prob.length-1)
   if(document.activeElement!==r)r.value=String(st.asc)
   out.textContent='iteration '+j+'\np(c = '+st.c+' | x) = '+fmt(a.prob[j],3)+'   (start '+fmt(a.prob[0],3)+')\ntrue log p(x) = '+fmt(a.logp[j],2)+'   (start '+fmt(a.logp[0],2)+')\nx = ('+fmt(a.path[j][0])+', '+fmt(a.path[j][1])+'), |x| = '+fmt(Math.hypot(...a.path[j]))+'  (the data ring has radius 2.2)'
  })
 }
 function inspectKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'One step, real numbers','The inspected sample at the inspected step, in both towers. Click a final dot to choose another sample; move the step in the dock.')
  const row=el('div',box,'kit-row')
  button(row,'Largest push at this step',()=>{st.i=pickSample(cfgRun(),st.k);apply()})
  const out=el('pre',box,'kit-out')
  syncs.push(()=>{
   const v=(p:V2)=>'('+fmt(p[0],3).padStart(6)+', '+fmt(p[1],3).padStart(6)+')'
   const f=cfgRun(),g=cgRun(),pf=f.probes[st.k][st.i],pg=g.probes[st.k][st.i]
   const x=f.traj[st.k][st.i],xn=f.traj[st.k+1][st.i]
   out.textContent='sample '+(st.i+1)+', step '+(st.k+1)+' of 40, t = '+fmt(TS[st.k])+' → '+fmt(TS[st.k+1])+'\n\nclassifier-free (w = '+fmt(st.w,2)+')\n  ε_uncond        '+v(pf.uncond)+'\n  ε_cond          '+v(pf.cond)+'\n  ε_cond − ε_unc  '+v(pf.guide)+'\n  ε̂               '+v(pf.hat)+
    '\n  x_t '+v(x)+'  →  '+v(xn)+
    '\n\nclassifier guidance (s = '+fmt(st.s,2)+')\n  ε_uncond        '+v(pg.uncond)+'\n  −σ∇log p(c|x)   '+v(pg.guide)+'\n  ε̂               '+v(pg.hat)+
    '\n\ncheck: ε_unc + w·(ε_cond − ε_unc) = '+v([pf.uncond[0]+st.w*pf.guide[0],pf.uncond[1]+st.w*pf.guide[1]])
  })
 }
 function scaleKit(box:HTMLElement){
  head(box,'Set the guidance scale')
  const row=el('div',box,'kit-row')
  for(const w of [0,.5,1,2,3,5,8])button(row,'w = '+w,()=>{st.w=w;st.joint=false;apply()})
 }
 function sweepKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'The dial, measured','Classifier-free guidance, 1,024 samples per scale, torch (sim/train.py). Centre = share of on-target samples in the class’s centre blob.')
  const out=el('pre',box,'kit-out')
  syncs.push(()=>{
   const s=sweepFor(st.c)
   out.textContent='class '+st.c+'\n    w   on target   spread   centre\n'+s.W.map((w,j)=>String(w).padStart(5)+'   '+(fmt(100*s.on[j],1)+'%').padStart(8)+'   '+fmt(s.spread[j]).padStart(6)+'   '+(fmt(100*s.centre[j],0)+'%').padStart(6)).join('\n')
  })
 }
 function arKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'Shape the next token','Applied in order: guidance on logits, temperature, top-k, top-p. Then draw.')
  const ws=slider(box,'guidance w',st.ar.w,0,5,.25,x=>{st.ar.w=x;schedule()},x=>x.toFixed(2))
  const ts=slider(box,'temperature T',st.ar.temp,.2,3,.05,x=>{st.ar.temp=x;schedule()},x=>x.toFixed(2))
  const ks=slider(box,'top-k',st.ar.k,1,24,1,x=>{st.ar.k=x;schedule()},x=>String(x))
  const ps=slider(box,'top-p',st.ar.p,.05,1,.01,x=>{st.ar.p=x;schedule()},x=>x.toFixed(2))
  const row=el('div',box,'kit-row')
  button(row,'Draw 60 tokens',()=>{st.ar.seed++;apply()},'primary-s')
  button(row,'Plain sampling',()=>{Object.assign(st.ar,{w:1,temp:1,k:24,p:1});apply()})
  const out=el('pre',box,'kit-out')
  syncs.push(()=>{
   for(const [r,v,f] of [[ws,st.ar.w,st.ar.w.toFixed(2)],[ts,st.ar.temp,st.ar.temp.toFixed(2)],[ks,st.ar.k,String(st.ar.k)],[ps,st.ar.p,st.ar.p.toFixed(2)]] as [HTMLInputElement,number,string][]){
    if(document.activeElement!==r)r.value=String(v);(r.previousElementSibling as HTMLOutputElement).value=f}
   const A=live().ar,top=A.final.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0]).slice(0,3)
   const H=(p:number[])=>-p.reduce((s,v)=>s+(v>0?v*Math.log2(v):0),0)
   const inC=A.drawn.filter(t=>{const p=t.u;const b=MU.reduce((bi,m,j)=>(p[0]-m[0])**2+(p[1]-m[1])**2<(p[0]-MU[bi][0])**2+(p[1]-MU[bi][1])**2?j:bi,0);return Math.floor(b/3)===st.c-1}).length
   out.textContent='kept '+A.kept.size+' of '+AR.NA+' angle bins · entropy '+fmt(H(A.final))+' bits (model '+fmt(H(A.raw))+')\ntop bins: '+top.map(([v,i])=>i+' ('+i*15+'°) '+fmt(v,3)).join(', ')+'\n'+A.drawn.length+' draws: '+inC+' in class '+st.c+' · distinct angle bins '+new Set(A.drawn.map(t=>t.a)).size
  })
 }
 function compareKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'Per token or joint?','Guidance with the same w (and the same T) applied two ways to the 24 × 6 table of (angle, radius) pairs.')
  const out=el('pre',box,'kit-out')
  syncs.push(()=>{
   const s={...st.ar,c:st.c,k:AR.NA,p:1}
   const {seq,joint}=jointCompare(s)
   let tv=0,ms=0,mj=0
   seq.forEach((r,a)=>r.forEach((v,b)=>{tv+=Math.abs(v-joint[a][b])/2;if(v>ms)ms=v;if(joint[a][b]>mj)mj=joint[a][b]}))
   const centre=(t:number[][])=>{const a0=Math.floor((([90,210,330][st.c-1])/15));return t[a0].reduce((x,y)=>x+y,0)+t[a0-1].reduce((x,y)=>x+y,0)}
   out.textContent='w = '+fmt(st.ar.w,2)+', T = '+fmt(st.ar.temp,2)+'\ntotal variation between the two: '+fmt(tv,4)+'\nlargest cell: per-token '+fmt(ms,4)+', joint '+fmt(mj,4)+'\nmass in the two bins at class '+st.c+'’s centre: per-token '+fmt(centre(seq),3)+', joint '+fmt(centre(joint),3)+(Math.abs(st.ar.w-1)<1e-9&&Math.abs(st.ar.temp-1)<1e-9?'\n(at w = 1, T = 1 they agree exactly)':'')
  })
 }
 function jointKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'Temperature of the joint, in diffusion','Replace guidance by ε̂ = γ · ε_cond on the right tower: the whole conditional score times γ (the dock’s w slider sets γ).')
  const row=el('div',box,'kit-row')
  const t=button(row,'',()=>{st.joint=!st.joint;apply()})
  for(const g of [1,2,3])button(row,'γ = '+g,()=>{st.w=g;apply()})
  const out=el('pre',box,'kit-out')
  syncs.push(()=>{
   t.textContent=st.joint?'Back to guidance':'Use joint temperature'
   const a=stats(cfgRun().traj[TS.length-1],st.c)
   out.textContent=(st.joint?'joint temperature γ = ':'guidance w = ')+fmt(st.w,2)+'\non target '+fmt(100*a.on,0)+'%, spread '+fmt(a.spread)+'\nmean distance from the data ring: '+fmt(a.offRing,3)+'  (blob sd is 0.24)'
  })
 }
 function inpaintKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'Inpaint by replacement','x₁ is known; after every step it is restored. 60 completions.')
  const ks=slider(box,'known x₁',st.inp.known,-3.6,3.6,.1,x=>{st.inp.known=x;schedule()},x=>x.toFixed(1))
  const c=choose(box,'Class condition',['no class (unconditional model)','also condition on c = 1','also condition on c = 2','also condition on c = 3'],st.inp.c,i=>{st.inp.c=i;apply()})
  const row=el('div',box,'kit-row')
  button(row,'New completions',()=>{st.inp.seed++;apply()})
  for(const v of [-.4,0,3.6])button(row,'x₁ = '+v,()=>{st.inp.known=v;apply()})
  const out=el('pre',box,'kit-out')
  syncs.push(()=>{
   if(document.activeElement!==ks)ks.value=String(st.inp.known);(ks.previousElementSibling as HTMLOutputElement).value=st.inp.known.toFixed(1)
   c.selectedIndex=st.inp.c
   const e=inpEnds(),y=e.map(p=>p[1]),mean=y.reduce((a,b)=>a+b,0)/y.length
   const up=y.filter(v=>v>0),dn=y.filter(v=>v<=0)
   const m=(a:number[])=>a.length?fmt(a.reduce((p,q)=>p+q,0)/a.length):'–'
   out.textContent='x₂ above 0: '+up.length+' (mean '+m(up)+')   below 0: '+dn.length+' (mean '+m(dn)+')\naverage of all completions: x₂ = '+fmt(mean)+'  ← the "blurry" answer\nexact p(x₂ | x₁) has its modes near ±'+fmt(Math.sqrt(Math.max(0,2.2**2-st.inp.known**2)),2)+(Math.abs(st.inp.known)>2.6?'  (x₁ is outside the data: no such pairs in training)':'')
  })
 }
 apply()
})
void app
