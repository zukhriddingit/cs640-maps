// The world: two sampling towers (classifier guidance, classifier-free guidance) on either side of a
// condition mast, with the data, the guidance trade-off, token sampling and image conditioning around them.
import type {Block,Path,XYZ,Detail} from '../../../engine/index.ts'
import type {Part,Bundle} from './draft.ts'
import {rgb} from './draft.ts'
import {STEPS,TS,MU,CLS,R,SD,alpha,sigma,logDensity,classify,stats,posterior,binAngle,binRadius,AR,fmt,
 type V2,type Run,type Stats,type Shape} from './model.ts'

// D = half-range of the 2D data world. Towers draw it at scale S, the surrounding wings at SW (smaller),
// so the two towers and the mast dominate the overview.
export const D=3.4, S=1.5, SW=.8, STEP_H=.5, HALF=S*D, WH=SW*D, GRID=26
export const yk=(k:number)=>.5+(STEPS-k)*STEP_H
export const P:Record<string,XYZ>={
 data:[-20,0,8.5],cond:[-13,0,8.5],clf:[-23,0,-4],cg:[-12.5,0,-4],mast:[0,0,-4],cfg:[12.5,0,-4],
 wall:[25.5,0,-6],ar:[22,0,9.5],inp:[-4.5,0,8.5],unet:[8,0,10]
}
export const FAMILY={light:'#3C6E9A',night:'#79A6CF'}
export const CLASS={light:['#B07A1E','#4F7A3A','#7A3E6E'],night:['#D9A54C','#8DBB72','#BC84AF']}
export const GREY={light:'#8A857C',night:'#A8A39A'}
export type Mode='light'|'night'
const WINGS=new Set<XYZ>([P.data,P.cond,P.clf,P.inp])
export const toW=(o:XYZ,p:V2,y:number):XYZ=>{const k=WINGS.has(o)?SW:S;return [o[0]+k*p[0],y,o[2]-k*p[1]]}
export const mixHex=(a:string,b:string,t:number)=>{const A=rgb(a),B=rgb(b);return '#'+A.map((x,j)=>Math.round(255*(x+(B[j]-x)*t)).toString(16).padStart(2,'0')).join('')}

export type Tag={at:XYZ,text:string,group:string[],kind:'title'|'tick'|'label'|'note',color?:string,align?:'left'|'right'|'center',dy?:number,min?:number}
export type Zone={name:string,step:string,at:XYZ,ids:string[]}
export type Built={blocks:Block[],parts:Part[],bundles:Bundle[],paths:Path[],tags:Tag[]}
export type Live={
 c:number,w:number,s:number,k:number,i:number,joint:boolean,mode:Mode,
 cfg:Run,cg:Run,cfgStats:Stats,cgStats:Stats,draws:V2[],
 asc:{path:V2[],prob:number[],logp:number[]},ascShown:number,ascFrom:number,
 ar:{shape:Shape,raw:number[],final:number[],kept:Set<number>,drawn:{a:number,r:number,u:V2}[],last:number,fan:number[],fanRaw:number[]},
 inp:{known:number,c:number,w:number,ends:V2[]},
 sweep:{W:number[],on:number[],spread:number[],centre:number[]}
}
export const zones:Zone[]=[
 {name:'Wanting something',step:'Can it make what I want?',at:[-16.5,0,13.6],ids:['px','pxc','draws']},
 {name:'Classifier guidance',step:'An almost good idea',at:[-20.5,0,2.4],ids:['clf','cgbase']},
 {name:'Classifier-free guidance',step:'Train one model, drop the label',at:[12.5,23.5,-4],ids:['cfgbase','cfgrail']},
 {name:'The guidance dial',step:'Adherence versus variety',at:[25.5,0,-1.2],ids:['wallOn','wallSpread']},
 {name:'Shaping the next token',step:'Guidance on logits',at:[22,0,15.6],ids:['crown','arbase']},
 {name:'Image conditions',step:'Sources of conditions',at:[2,0,15.6],ids:['inp','unet']}
]

// ------------------------------------------------------------------ helpers
const blobName=(b:number)=>'class '+(CLS[b]+1)+' '+(b%3===1?'centre':'shoulder')+' blob'
const gridPt=(i:number):V2=>{const col=i%GRID,row=Math.floor(i/GRID),d=2*HALF/S/GRID;return [-HALF/S+(col+.5)*d,HALF/S-(row+.5)*d]}
function histogram(xs:V2[]){
 const n=20,d=2*HALF/S/n,h=Array(n*n).fill(0)
 for(const p of xs){
  const col=Math.floor((p[0]+HALF/S)/d),row=Math.floor((HALF/S-p[1])/d)
  if(col>=0&&col<n&&row>=0&&row<n)h[row*n+col]++
 }
 return h
}
function towerFrame(id:string,o:XYZ,mode:Mode,group:string[]):[Part,Bundle]{
 const rest=mode==='night'?'#3A3F47':'#FFFFFF'
 const posts:Part={id:id+'posts',label:'Tower frame',color:rest,priority:-1,at:o,
  points:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[o[0]+a*(HALF+.25),yk(0)/2+.1,o[2]+b*(HALF+.25)] as XYZ),
  sizes:Array(4).fill([.14,yk(0)-.2,.14]),colors:Array(4).fill(rest),shadow:false,
  detail:()=>({name:'post',value:'',how:'The frame only marks the column; height is diffusion time, from t = 0.99 (noise, top) to t = 0 (data, floor).'})}
 const segs:number[]=[],cols:number[]=[]
 const ink=rgb(mode==='night'?'#ECE8DF':'#1C1B19')
 for(const k of [0,10,20,30,40]){
  const y=yk(k),c=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]]
  for(let j=0;j<4;j++){
   segs.push(o[0]+c[j][0]*(HALF+.25),y,o[2]+c[j][1]*(HALF+.25),o[0]+c[j+1][0]*(HALF+.25),y,o[2]+c[j+1][1]*(HALF+.25))
   cols.push(...ink,...ink)
  }
 }
 return [posts,{id:id+'frames',group,segs,colors:cols,width:1,opacity:.22}]
}

// ------------------------------------------------------------------ the builder
export function build(L:Live):Built{
 const mode=L.mode,blocks:Block[]=[],parts:Part[]=[],bundles:Bundle[]=[],paths:Path[]=[],tags:Tag[]=[]
 const fam=FAMILY[mode],hue=CLASS[mode],grey=GREY[mode],ink=mode==='night'?'#ECE8DF':'#1C1B19',rest=mode==='night'?'#3A3F47':'#FFFFFF'
 const cName='c = '+L.c

 // ---------------------------------------------------------------- zone 1: p(x) and p(x | c)
 const dens=(c:number)=>Array.from({length:GRID*GRID},(_,i)=>Math.exp(logDensity(gridPt(i),0,c)))
 const px=dens(0),pxc=dens(L.c),peak=Math.max(...pxc)
 const cellArea=(2*HALF/S/GRID)**2
 const plateH=(v:number)=>.08+.55*Math.min(1,v/peak)
 const plate=(id:string,label:string,at:XYZ,vals:number[],how:(i:number)=>string,name:(i:number)=>string):Block=>({id,label,color:fam,quantity:'custom',at,
  tint:i=>mixHex(rest,fam,.75*Math.min(1,vals[i]/peak)),height:i=>plateH(vals[i]),
  size:[2*WH,2*WH],cols:GRID,values:vals.map(()=>1),max:1,thickness:.22,gap:.04,caption:()=>'',
  detail:i=>({name:name(i),value:fmt(vals[i],4),how:how(i)})})
 const at=(i:number)=>'('+fmt(gridPt(i)[0])+', '+fmt(gridPt(i)[1])+')'
 blocks.push(plate('px','p(x) · all data',P.data,px,i=>'Exact density of the 2D world at '+at(i)+': an equal mixture of 9 Gaussian blobs (sd '+SD+') on a ring of radius '+R+'. Mass in this cell ≈ '+fmt(px[i]*cellArea,4)+'.',()=>'p(x)'))
 blocks.push(plate('pxc','p(x | c) · class '+L.c,P.cond,pxc,i=>'Same world, only class '+L.c+': its three blobs, 1/3 each. Mass in this cell ≈ '+fmt(pxc[i]*cellArea,4)+'. Same scale as p(x) (height and steel tint), so the conditional stands taller where it is more concentrated.',()=>'p(x | c='+L.c+')'))
 const hits=L.draws.filter(p=>{const q=posterior(p);return q.indexOf(Math.max(...q))===L.c-1}).length
 parts.push({id:'draws',label:'100 unconditional samples',color:ink,priority:-1,at:P.data,
  points:L.draws.map(p=>toW(P.data,p,plateH(Math.exp(logDensity(p,0,0)))+.1)),sizes:L.draws.map(()=>[.15,.15,.15] as XYZ),
  colors:L.draws.map(p=>{const q=posterior(p);return hue[q.indexOf(Math.max(...q))]}),
  detail:i=>{const p=L.draws[i],q=posterior(p);return {name:'draw '+(i+1)+' of 100',value:'('+fmt(p[0])+', '+fmt(p[1])+')',
   how:'Sampled by the trained model with the condition dropped (w = 0). Exact class posterior p(c | x) = '+q.map(v=>fmt(v,2)).join(' / ')+'. '+hits+' of 100 landed in class '+L.c+'.'}}})
 for(let c=1;c<=3;c++)for(const [o,g] of [[P.data,'px'],[P.cond,'pxc']] as [XYZ,string][]){
  if(g==='pxc'&&c!==L.c)continue
  const m=MU[(c-1)*3+1],u=Math.hypot(m[0],m[1])
  tags.push({at:toW(o,[m[0]*(1+1.05/u),m[1]*(1+1.05/u)],.7),text:'c = '+c,group:[g],kind:'label',color:hue[c-1]})
 }
 tags.push({at:[P.data[0],.2,P.data[2]+WH+.9],text:'p(x): what the model makes unprompted',group:['px'],kind:'title'})
 tags.push({at:[P.cond[0],.2,P.cond[2]+WH+.9],text:'p(x | '+cName+'): conditioning narrows it',group:['pxc'],kind:'title'})

 // ---------------------------------------------------------------- the condition mast and keys
 const mast:Block={id:'mast',label:'condition c',color:fam,quantity:'rest',plane:'xy',at:[P.mast[0],yk(0)/2+.25,P.mast[2]],
  size:[.7,yk(0)-.5],cols:1,values:Array(STEPS).fill(0),thickness:.7,gap:0,caption:()=>'',priority:2,
  detail:k=>({name:'c at step '+(k+1),value:cName,how:'The same condition is fed to the network at every one of the 40 denoising steps (t = '+fmt(TS[k])+' → '+fmt(TS[k+1])+').'})}
 blocks.push(mast)
 const keyAt=(j:number):XYZ=>[P.mast[0]-2.4+j*1.6,.55,P.mast[2]+3.2]
 parts.push({id:'keys',label:'Pick the condition',color:fam,priority:-1,at:keyAt(1),
  points:[0,1,2,3].map(j=>{const p=keyAt(j);return [p[0],j===L.c?.75:.45,p[2]] as XYZ}),
  sizes:[0,1,2,3].map(j=>[1.3,j===L.c?1.5:.9,1.3] as XYZ),
  colors:[0,1,2,3].map(j=>j===0?rest:j===L.c?hue[j-1]:rest),shadow:true,
  detail:j=>({name:j?'c = '+j:'c = ∅ (dropped)',value:j===L.c?'selected':j?'click to select':'the "no condition" input',
   how:j?'Class '+j+'. Click to condition both towers, the token model and the plates on this class.':'Slide 18 writes the dropped condition as c = 0. The classifier-free tower calls the network once with c and once with ∅ at every step.'})})
 tags.push({at:[keyAt(0)[0],0,keyAt(0)[2]+1.1],text:'∅',group:['mast','keys'],kind:'label',color:grey})
 for(let j=1;j<=3;j++)tags.push({at:[keyAt(j)[0],0,keyAt(j)[2]+1.1],text:'c = '+j,group:['mast','keys'],kind:'label',color:hue[j-1]})

 // ---------------------------------------------------------------- the two towers
 const tower=(id:'cfg'|'cg',o:XYZ,r:Run,st:Stats)=>{
  const g=[id+'base',id+'rail',id+'end',id+'start',id+'card']
  const [posts,frames]=towerFrame(id,o,mode,g)
  parts.push(posts);bundles.push(frames)
  const n=r.traj[0].length,ends=r.traj[STEPS]
  // threads
  const segs:number[]=[],cols:number[]=[]
  for(let i=0;i<n;i++){
   const col=rgb(hue[CLS[r.landed[i]]])
   for(let k=0;k<STEPS;k++){
    const a=toW(o,r.traj[k][i],yk(k)),b=toW(o,r.traj[k+1][i],yk(k+1))
    segs.push(...a,...b);cols.push(...col,...col)
   }
  }
  bundles.push({id:id+'threads',group:g,segs,colors:cols,width:1,opacity:mode==='night'?.42:.5})
  // landing histogram on the base
  const hist=histogram(ends),hmax=Math.max(...hist)
  blocks.push({id:id+'base',label:id==='cfg'?'samples x₀ · classifier-free':'samples x₀ · classifier guidance',color:fam,quantity:'custom',tint:i=>mixHex(rest,fam,.9*hist[i]/hmax),
   at:[o[0],.1,o[2]],size:[2*HALF,2*HALF],cols:20,values:hist.map(()=>1),max:1,thickness:.2,gap:.05,caption:()=>'',priority:3,
   detail:i=>({name:'cell '+(i%20+1)+', '+(Math.floor(i/20)+1),value:hist[i]+' of '+n+' samples',
    how:'Where the '+n+' trajectories ended (t = 0). '+(id==='cfg'?'w = '+fmt(L.w,1):'s = '+fmt(L.s,1))+', '+cName+': '+fmt(100*st.on,0)+'% on target, spread '+fmt(st.spread)+'.'})})
  parts.push({id:id+'end',label:'final samples',color:ink,priority:-1,at:o,
   points:ends.map(p=>toW(o,p,.36)),sizes:ends.map(()=>[.17,.17,.17] as XYZ),colors:r.landed.map(b=>hue[CLS[b]]),
   detail:i=>{const p=ends[i],q=posterior(p);return {name:'sample '+(i+1),value:'x₀ = ('+fmt(p[0])+', '+fmt(p[1])+')',
    how:'Started at x_T = ('+fmt(r.traj[0][i][0])+', '+fmt(r.traj[0][i][1])+'), 40 DDIM steps. Nearest: '+blobName(r.landed[i])+'. Exact p(c | x₀) = '+q.map(v=>fmt(v,2)).join(' / ')+'. Click to inspect this sample in the one-step card.'}}})
  parts.push({id:id+'start',label:'noise x_T',color:ink,priority:-1,at:o,
   points:r.traj[0].map(p=>toW(o,p,yk(0)+.05)),sizes:r.traj[0].map(()=>[.11,.11,.11] as XYZ),colors:r.traj[0].map(()=>grey),
   detail:i=>({name:'start '+(i+1),value:'x_T = ('+fmt(r.traj[0][i][0])+', '+fmt(r.traj[0][i][1])+')',how:'A draw from N(0, I). Both towers start from the same 200 noise points.'})})
  // the rail: how much the condition changes the step, per step
  const gap=r.gap,gm=Math.max(...gap,1e-9)
  const railX=id==='cfg'?o[0]-HALF-1.05:o[0]-HALF-1.05
  blocks.push({id:id+'rail',label:id==='cfg'?'ε_cond − ε_uncond, per step':'classifier push, per step',color:fam,plane:'xy',
   quantity:'custom',tint:()=>fam,at:[railX,yk(0)/2+.25,o[2]],size:[.7,yk(0)-.5],cols:1,values:gap.map(()=>1),height:k=>.12+1.7*gap[k]/gm,gap:.12,caption:()=>'',priority:2,
   detail:k=>({name:'step '+(k+1)+' · t = '+fmt(TS[k])+' → '+fmt(TS[k+1]),value:fmt(gap[k],3),
    how:id==='cfg'?'Mean length of ε_θ(x_t, t, c) − ε_θ(x_t, t, ∅) over the '+n+' samples at this step: how much knowing c changes the noise estimate. The guided step uses w times it.'
     :'Mean length of σ_t ∇ₓ log p_t(c | x_t) from the noise-aware classifier over the '+n+' samples at this step. The guided step uses s times it.'})})
  // one-step inspector: the chosen sample at the chosen step
  const pr=r.probes[L.k][L.i],x=r.traj[L.k][L.i],y=yk(L.k)+.02,A=2.2
  const base=toW(o,x,y)
  const tip=(e:V2):XYZ=>toW(o,[x[0]-A*e[0],x[1]-A*e[1]],y)
  const arrow=(from:XYZ,to:XYZ,c:number[],out:number[],cs:number[])=>{
   out.push(...from,...to);cs.push(...c,...c)
   const dx=to[0]-from[0],dz=to[2]-from[2],len=Math.hypot(dx,dz)||1,ux=dx/len,uz=dz/len,hl=Math.min(.42,len*.4)
   for(const sgn of [1,-1]){
    const hx=to[0]-hl*(ux*.87-sgn*uz*.5),hz=to[2]-hl*(uz*.87+sgn*ux*.5)
    out.push(...to,hx,to[1],hz);cs.push(...c,...c)
   }
  }
  const as:number[]=[],ac:number[]=[]
  const cU=rgb(grey),cC=rgb(hue[L.c-1]),cH=rgb(ink)
  arrow(base,tip(pr.uncond),cU,as,ac)
  arrow(base,tip(pr.cond),cC,as,ac)
  arrow(base,tip(pr.hat),cH,as,ac)
  bundles.push({id:id+'arrows',group:g,segs:as,colors:ac,width:2.6,opacity:1,order:8})
  // the extrapolation line through ε_u and ε_c (Dieleman's barycentric picture)
  const tU=tip(pr.uncond),tH=tip(pr.hat)
  bundles.push({id:id+'line',group:g,segs:[...tU,...tH],colors:[...cC,...cC],width:1.4,opacity:.9,dashed:true,order:7})
  // slice frame at the inspected step
  const fs:number[]=[],fc:number[]=[],fh=rgb(fam),cr=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]]
  for(let j=0;j<4;j++){fs.push(o[0]+cr[j][0]*(HALF+.25),y,o[2]+cr[j][1]*(HALF+.25),o[0]+cr[j+1][0]*(HALF+.25),y,o[2]+cr[j+1][1]*(HALF+.25));fc.push(...fh,...fh)}
  bundles.push({id:id+'slice',group:g,segs:fs,colors:fc,width:2,opacity:.95,order:6})
  parts.push({id:id+'probe',label:'inspected sample',color:ink,priority:-1,at:base,points:[base],sizes:[[.3,.3,.3]],colors:[mode==='night'?'#FFC53D':'#FFB800'],
   detail:()=>({name:'sample '+(L.i+1)+' at step '+(L.k+1),value:'x_t = ('+fmt(x[0])+', '+fmt(x[1])+')',how:'t = '+fmt(TS[L.k])+'. The arrows are −ε (the direction the step moves x), scaled ×'+A+'.'})})
  // the card: real numbers for this one step
  const lab=id==='cfg'?['ε_uncond','ε_cond','ε_cond − ε_uncond','ε̂ (guided)']:['ε_uncond','−σ∇log p(c|x)','classifier push','ε̂ (guided)']
  const vals=[pr.uncond,pr.cond,pr.guide,pr.hat]
  const how=id==='cfg'?[
   'ε_θ(x_t, t, ∅): the same network with the condition dropped (slide 19, first call).',
   'ε_θ(x_t, t, '+L.c+'): the second call, with the condition.',
   'The difference is the direction the condition adds. Dieleman: it equals −σ_t ∇ log p_t(c | x), an implicit classifier.',
   'ε̂ = ε_uncond + w (ε_cond − ε_uncond) with w = '+fmt(L.w,2)+' (slide 19).'
  ]:[
   'ε_θ(x_t, t, ∅): the unconditional model. It never sees c.',
   'ε_uncond − σ_t ∇ₓ log p_t(c | x): what s = 1 gives, plain Bayes (slide 15).',
   '−σ_t ∇ₓ log p_t(c | x_t), from backprop through the noise-aware classifier: gradient = ('+fmt(-pr.guide[0]/Math.max(1e-9,sigma(TS[L.k])),3)+', '+fmt(-pr.guide[1]/Math.max(1e-9,sigma(TS[L.k])),3)+').',
   'ε̂ = ε_uncond + s · (classifier push), s = '+fmt(L.s,2)+' (slide 16 in noise units).'
  ]
  const cardAt:XYZ=[o[0]+HALF+3.1,y+.9,o[2]+1.2]
  blocks.push({id:id+'card',label:'step '+(L.k+1)+' · sample '+(L.i+1),color:fam,quantity:'rest',plane:'xy',at:cardAt,size:[4.4,3.2],cols:2,
   values:vals.flat(),thickness:.12,gap:.08,priority:4,
   caption:j=>fmt(vals[j>>1][j&1],2),
   detail:j=>({name:lab[j>>1]+(j&1?' (y)':' (x)'),value:fmt(vals[j>>1][j&1],4),how:how[j>>1]+' Sample '+(L.i+1)+', step '+(L.k+1)+' of 40, t = '+fmt(TS[L.k])+'.'})})
  lab.forEach((t,j)=>tags.push({at:[cardAt[0]-2.3,cardAt[1]+1.6-(j+.5)*.8,cardAt[2]],text:t,group:[id+'card'],kind:'label',align:'right',color:j===0?grey:j===1?hue[L.c-1]:j===3?ink:undefined}))
  tags.push({at:tip(pr.uncond),text:id==='cfg'?'−ε_uncond':'−ε_uncond',group:[id+'card'],kind:'note',color:grey,dy:-12})
  tags.push({at:tip(pr.cond),text:id==='cfg'?'−ε_cond':'s = 1',group:[id+'card'],kind:'note',color:hue[L.c-1],dy:-12})
  tags.push({at:tH,text:'−ε̂  ('+(id==='cfg'?'w':'s')+' = '+fmt(id==='cfg'?L.w:L.s,1)+')',group:[id+'card'],kind:'note',dy:-12})
  // time ruler
  for(const k of [0,10,20,30,40])tags.push({at:[o[0]+HALF+.4,yk(k),o[2]+HALF+.25],text:k===0?'t = 0.99 · noise':k===40?'t = 0 · data':'t = '+fmt(TS[k]),group:g,kind:'tick',align:'left'})
  tags.push({at:[o[0],yk(0)+1.2,o[2]],text:id==='cfg'?'classifier-free · w = '+fmt(L.w,1)+(L.joint?' (joint temperature)':''):'classifier guidance · s = '+fmt(L.s,1),group:g,kind:'title'})
  tags.push({at:[o[0],.2,o[2]+HALF+1.2],text:fmt(100*st.on,0)+'% on target · spread '+fmt(st.spread),group:g,kind:'note'})
 }
 tower('cg',P.cg,L.cg,L.cgStats)
 tower('cfg',P.cfg,L.cfg,L.cfgStats)

 // ---------------------------------------------------------------- the classifier plate and the ascent
 const tC=TS[L.k]
 const cv=Array.from({length:GRID*GRID},(_,i)=>classify(gridPt(i),tC,L.c).p[L.c-1])
 const clfH=(p:number)=>.08+.38*p,clfTop=(x:V2)=>clfH(classify(x,tC,L.c).p[L.c-1])
 blocks.push({id:'clf',label:'classifier p_t(c | x_t)',color:fam,quantity:'custom',tint:i=>mixHex(rest,fam,.42*cv[i]),height:i=>clfH(cv[i]),at:P.clf,size:[2*WH,2*WH],cols:GRID,values:cv.map(()=>1),max:1,thickness:.22,gap:.04,caption:()=>'',priority:3,
  detail:i=>({name:'p_t(c = '+L.c+' | x) at '+at(i),value:fmt(cv[i],3),how:'The noise-aware classifier at the inspected step, t = '+fmt(tC)+'. Trained on noisy points from every noise level (slide 17). Exact value from the true densities: '+fmt(posterior(gridPt(i),tC)[L.c-1],3)+'.'})})
 const asc=L.asc,shown=Math.max(1,Math.min(asc.path.length,L.ascShown+1))
 const aseg:number[]=[],acol:number[]=[],ac=rgb(ink)
 const ay=asc.path.map(x=>clfTop(x)+.12)
 for(let j=0;j+1<shown;j++){aseg.push(...toW(P.clf,asc.path[j],ay[j]),...toW(P.clf,asc.path[j+1],ay[j+1]));acol.push(...ac,...ac)}
 bundles.push({id:'ascent',group:['clf','ascdots'],segs:aseg,colors:acol,width:3.4,opacity:1,order:7})
 // where the data is: contour of the true p(x) at 10% of its peak, drawn on the plate's surface
 {const n=56,h=2*D/n,pt=(a:number,b:number):V2=>[-D+a*h,D-b*h],f=(x:V2)=>Math.exp(logDensity(x,0,0))
  const g:number[][]=[];for(let b=0;b<=n;b++){g.push([]);for(let a=0;a<=n;a++)g[b].push(f(pt(a,b)))}
  const lv=.1*Math.max(...g.flat()),cs:number[]=[],cc:number[]=[],col=rgb(ink)
  const cut=(a0:number,b0:number,a1:number,b1:number):V2|null=>{const u=g[b0][a0]-lv,v=g[b1][a1]-lv;if((u>0)===(v>0))return null;const t=u/(u-v);return pt(a0+(a1-a0)*t,b0+(b1-b0)*t)}
  for(let b=0;b<n;b++)for(let a=0;a<n;a++){
   const e=[cut(a,b,a+1,b),cut(a+1,b,a+1,b+1),cut(a,b+1,a+1,b+1),cut(a,b,a,b+1)].filter(Boolean) as V2[]
   for(let q=0;q+1<e.length;q+=2){cs.push(...toW(P.clf,e[q],clfTop(e[q])+.06),...toW(P.clf,e[q+1],clfTop(e[q+1])+.06));cc.push(...col,...col)}
  }
  bundles.push({id:'clfdata',group:['clf','ascdots'],segs:cs,colors:cc,width:1.6,opacity:.75,dashed:false,order:6})
  tags.push({at:toW(P.clf,[0,-R-.55],.5),text:'outline: where p(x) is high (the data)',group:['clf'],kind:'note'})}
 const marks=[...new Set([0,10,25,50,shown-1])].filter(j=>j<shown)
 parts.push({id:'ascdots',label:'classifier ascent',color:ink,priority:-1,at:P.clf,
  points:marks.map(j=>toW(P.clf,asc.path[j],ay[j])),sizes:marks.map(()=>[.13,.13,.13] as XYZ),colors:marks.map(j=>j===0?hue[L.ascFrom-1]:ink),
  detail:m=>{const j=marks[m];return {name:'iteration '+j,value:'p(c='+L.c+' | x) = '+fmt(asc.prob[j],3),how:'Gradient ascent on log p₀(c | x) alone (slides 10–12), step size 0.05. True log p(x) here = '+fmt(asc.logp[j],2)+' (it starts at '+fmt(asc.logp[0],2)+'). The classifier is satisfied; realism is not.'}}})
 const endA=asc.path[shown-1]
 tags.push({at:toW(P.clf,asc.path[0],ay[0]),text:'start · p = '+fmt(asc.prob[0],2),group:['clf','ascdots'],kind:'note',dy:16})
 if(shown>1)tags.push({at:toW(P.clf,endA,ay[shown-1]),text:(shown-1)+' steps · p = '+fmt(asc.prob[shown-1],3)+' · log p(x) = '+fmt(asc.logp[shown-1],1),group:['clf','ascdots'],kind:'note',dy:-16})
 tags.push({at:[P.clf[0],.2,P.clf[2]+WH+.9],text:'classifier p_t(c = '+L.c+' | x) at t = '+fmt(tC),group:['clf'],kind:'title'})

 // ---------------------------------------------------------------- paths: the condition enters
 const hops=[4,14,24,34]
 paths.push({id:'key-mast',from:{id:'keys',index:L.c},to:{id:'mast',index:STEPS-1},color:hue[L.c-1],label:'c → every step',
  detail:()=>({name:'condition',value:cName,how:'The chosen condition travels up the mast and is fed to the network at every step.'})})
 for(const k of hops){
  paths.push({id:'arm-cfg-'+k,from:{id:'mast',index:k},to:{id:'cfgrail',index:k},label:'c into ε_θ',strength:.8,
   detail:()=>({name:'step '+(k+1),value:cName+' and ∅',how:'Classifier-free: the network itself receives c (and, in a second call, ∅).'})})
  paths.push({id:'arm-cg-'+k,from:{id:'clf'},to:{id:'cgrail',index:k},via:[[P.clf[0]+WH+.6,yk(k),P.cg[2]]],label:'∇ log p(c|x)',strength:.6,
   detail:()=>({name:'step '+(k+1),value:'∇ₓ log p_t(c | x_t)',how:'Classifier guidance: c enters only through the classifier\'s gradient; the generator never sees it.'})})
 }
 paths.push({id:'null-cfg',from:{id:'keys',index:0},to:{id:'cfgrail',index:STEPS-1},color:grey,label:'∅',strength:.5,
  detail:()=>({name:'c = ∅',value:'dropped condition',how:'The unconditional call ε_θ(x_t, t, ∅) of classifier-free guidance.'})})
 paths.push({id:'key-clf',from:{id:'keys',index:L.c},to:{id:'clf'},via:[[P.mast[0]-1.2,.4,P.mast[2]+6.2],[P.cg[0],.4,P.cg[2]+HALF+2.6],[P.clf[0]+WH+1,.4,P.clf[2]+WH+1]],
  color:hue[L.c-1],strength:.7,label:'c picks the class',detail:()=>({name:'condition',value:cName,how:'The classifier is asked for log p(c | x) of this class; its input gradient steers the unconditional model.'})})

 // ---------------------------------------------------------------- zone 4: the dial (adherence vs variety)
 const SWP=L.sweep,nW=SWP.W.length,cur=SWP.W.reduce((b,w,j)=>Math.abs(w-L.w)<Math.abs(SWP.W[b]-L.w)?j:b,0)
 const wallRow=(id:string,label:string,vals:number[],max:number,z:number,what:string,unit:(v:number)=>string)=>blocks.push({id,label,color:fam,quantity:'custom',
  at:[P.wall[0],.3,P.wall[2]+z],size:[8,1.1],cols:nW,values:vals.map(()=>1),gap:.3,priority:3,
  tint:()=>fam,height:j=>.15+3.6*Math.max(0,vals[j]/max),caption:j=>unit(vals[j]),
  detail:j=>({name:what+' at w = '+SWP.W[j],value:unit(vals[j]),how:'Classifier-free guidance, class '+L.c+', 1,024 samples from the same noise, run in torch by sim/train.py. '+(j===cur?'This column is the w you have set (nearest sweep value).':'')})})
 wallRow('wallOn','on target',SWP.on,1,-1.2,'Share of samples whose exact class is c',v=>fmt(100*v,0)+'%')
 wallRow('wallSpread','variety',SWP.spread,Math.max(...SWP.spread),1.2,'Spread (RMS distance from their mean) of on-target samples',v=>fmt(v,2))
 blocks.push({id:'wallbase',label:'guidance scale w',color:fam,quantity:'rest',at:[P.wall[0],.15,P.wall[2]],size:[8.6,4],cols:1,values:[0],thickness:.3,caption:()=>'',priority:-1,
  detail:()=>({name:'w',value:SWP.W.join(', '),how:'Each column is one guidance scale.'})})
 SWP.W.forEach((w,j)=>tags.push({at:[P.wall[0]-4+(j+.5)*8/nW,.3,P.wall[2]+2.4],text:j===cur?'w='+w+' ◀ yours':'w='+w,group:['wallOn','wallSpread'],kind:j===cur?'label':'tick',color:j===cur?fam:undefined}))
 tags.push({at:[P.wall[0]-4.6,1.4,P.wall[2]-1.2],text:'on target',group:['wallOn','wallSpread'],kind:'label',align:'right'})
 tags.push({at:[P.wall[0]-4.6,1.4,P.wall[2]+1.2],text:'variety',group:['wallOn','wallSpread'],kind:'label',align:'right'})

 // ---------------------------------------------------------------- zone 5: shaping the next token
 const A=L.ar,ringR=3.3,aw=.42
 blocks.push({id:'arbase',label:'token sampler · angle then radius',color:fam,quantity:'rest',at:[P.ar[0],.1,P.ar[2]],size:[8,8],cols:1,values:[0],thickness:.2,caption:()=>'',priority:-1,
  detail:()=>({name:'two-token model',value:'24 × 6 outcomes',how:'Token 1 is the angle bin (24 bins of 15°), token 2 the radius bin (6 bins, 1.4 to 3.0), both conditioned on c. Trained with the same 15% condition dropout.'})})
 const angPos=(a:number,rad:number,y:number):XYZ=>[P.ar[0]+rad*Math.cos(binAngle(a)),y,P.ar[2]-rad*Math.sin(binAngle(a))]
 const hmax=Math.max(...A.final,...A.raw,.05),bh=(v:number)=>.05+3.6*v/hmax
 parts.push({id:'crown',label:'p(angle bin)',color:fam,priority:2,at:[P.ar[0],.2,P.ar[2]],
  points:A.final.map((v,a)=>angPos(a,ringR,.2+bh(v)/2)),sizes:A.final.map((v,a)=>[aw,bh(v),aw] as XYZ),
  colors:A.final.map((v,a)=>A.kept.has(a)?fam:rest),shadow:false,
  detail:a=>({name:'angle bin '+a+' ('+a*15+'°–'+(a+1)*15+'°)',value:fmt(A.final[a],4),
   how:'Model p(a | c = '+L.c+') = '+fmt(A.raw[a],4)+'. After guidance w = '+fmt(A.shape.w,1)+', temperature '+fmt(A.shape.temp,2)+', top-k '+A.shape.k+', top-p '+fmt(A.shape.p,2)+': '+fmt(A.final[a],4)+(A.kept.has(a)?'':' (cut)')+'.'})})
 parts.push({id:'crowncap',label:'model probability',color:ink,priority:-1,at:[P.ar[0],.2,P.ar[2]],
  points:A.raw.map((v,a)=>angPos(a,ringR,.2+bh(v)+.03)),sizes:A.raw.map(()=>[aw+.03,.04,aw+.03] as XYZ),colors:A.raw.map(()=>mixHex(rest,fam,.45)),
  detail:a=>({name:'model p(a = '+a+' | c = '+L.c+')',value:fmt(A.raw[a],4),how:'The trained model before any reshaping (thin steel cap).'})})
 if(A.drawn.length)parts.push({id:'ardots',label:'sampled tokens',color:ink,priority:-1,at:[P.ar[0],.25,P.ar[2]],
  points:A.drawn.map(d=>[P.ar[0]+SW*d.u[0],.3,P.ar[2]-SW*d.u[1]] as XYZ),sizes:A.drawn.map(()=>[.15,.15,.15] as XYZ),
  colors:A.drawn.map(d=>{const q=posterior(d.u);return hue[q.indexOf(Math.max(...q))]}),
  detail:j=>({name:'draw '+(j+1),value:'angle bin '+A.drawn[j].a+', radius bin '+A.drawn[j].r,how:'Token 1 drawn from the reshaped crown, then token 2 from the reshaped p(r | a, c). Plotted at the bin centres (jittered).'})})
 const fa=A.last
 if(fa>=0)parts.push({id:'fan',label:'p(radius bin | angle bin '+fa+')',color:fam,priority:-1,at:angPos(fa,0,.2),
  points:A.fan.map((v,r)=>{const rad=SW*binRadius(r);return [P.ar[0]+rad*Math.cos(binAngle(fa)),.2+(.05+2.2*v)/2,P.ar[2]-rad*Math.sin(binAngle(fa))] as XYZ}),
  sizes:A.fan.map(v=>[.26,.05+2.2*v,.26] as XYZ),colors:A.fan.map(()=>fam),
  detail:r=>({name:'radius bin '+r+' ('+fmt(binRadius(r)-.133)+'–'+fmt(binRadius(r)+.133)+')',value:fmt(A.fan[r],3),how:'Second token, given the last drawn angle bin '+fa+': model '+fmt(A.fanRaw[r],3)+', reshaped '+fmt(A.fan[r],3)+'.'})})
 tags.push({at:[P.ar[0],.2,P.ar[2]+4.6],text:'token 1: angle bin, reshaped',group:['crown','arbase'],kind:'title'})

 // ---------------------------------------------------------------- zone 6: image conditions
 // inpainting plate: the known coordinate is the unmasked part
 const pin=px
 blocks.push(plate('inp','inpainting · x₁ known',P.inp,pin,i=>'p(x) of the 2D world at '+at(i)+', same scale as the p(x) plate, for reference: the completions should land where this stands tall.',()=>'p(x)'))
 const I=L.inp,kx=P.inp[0]+SW*I.known
 bundles.push({id:'mask',group:['inp','inpdots'],segs:[kx,.75,P.inp[2]-WH,kx,.75,P.inp[2]+WH],colors:[...rgb(fam),...rgb(fam)],width:3,opacity:.95,order:7})
 parts.push({id:'inpdots',label:'completions',color:ink,priority:-1,at:P.inp,
  points:I.ends.map(p=>toW(P.inp,p,plateH(Math.exp(logDensity(p,0,0)))+.1)),sizes:I.ends.map(()=>[.15,.15,.15] as XYZ),colors:I.ends.map(p=>{const q=posterior(p);return hue[q.indexOf(Math.max(...q))]}),
  detail:j=>({name:'completion '+(j+1),value:'x₂ = '+fmt(I.ends[j][1],3),how:'Known x₁ = '+fmt(I.known,2)+' is restored after every denoising step (noised to that step\'s level); only x₂ is generated. '+(I.c?'Conditioned on c = '+I.c+', w = '+fmt(I.w,1)+'.':'No class condition.')})})
 tags.push({at:[kx,.4,P.inp[2]-WH-.5],text:'x₁ = '+fmt(I.known,2)+' (known)',group:['inp','inpdots'],kind:'note'})
 tags.push({at:[P.inp[0],.2,P.inp[2]+WH+.9],text:'inpaint: keep x₁, generate x₂',group:['inp'],kind:'title'})
 unet(L,blocks,parts,paths,tags,mode)
 return {blocks,parts,bundles,paths,tags}
}

// ------------------------------------------------------------------ U-Net, latent diffusion and ControlNet (slides 29–34)
// Sizes from Ronneberger et al. 2015, Fig. 1 (slide 31): [spatial size, channels] after each stage.
export const UNET=[[568,64],[280,128],[136,256],[64,512],[28,1024],[52,512],[100,256],[196,128],[388,64]] as const
function unet(L:Live,blocks:Block[],parts:Part[],paths:Path[],tags:Tag[],mode:Mode){
 const rest=mode==='night'?'#3A3F47':'#FFFFFF',fam=FAMILY[mode],ink=mode==='night'?'#ECE8DF':'#1C1B19'
 const o=P.unet,xs=[-4.4,-3.2,-2,-.8,0,.8,2,3.2,4.4],lvl=[0,1,2,3,4,3,2,1,0]
 const pts:XYZ[]=UNET.map(([s],j)=>[o[0]+xs[j],4.9-lvl[j]*1.05,o[2]])
 const sz:XYZ[]=UNET.map(([s,c])=>[.22+.55*Math.log2(c/32)/5,.35+2.2*s/568,.5])
 parts.push({id:'unet',label:'denoising U-Net ε_θ',color:rest,priority:3,at:[o[0],2.8,o[2]],points:pts,sizes:sz,colors:UNET.map(()=>rest),shadow:true,glow:.25,
  detail:j=>({name:(j<4?'encoder':j===4?'bottleneck':'decoder')+' stage '+(j+1),value:UNET[j][0]+'² × '+UNET[j][1],
   how:'Feature map after this stage in the original U-Net (Ronneberger et al. 2015, slide 31): '+UNET[j][0]+' × '+UNET[j][0]+' pixels, '+UNET[j][1]+' channels. Height here ∝ spatial size, width ∝ log channels. Diffusion models use this shape for ε_θ; the map\'s 2D model uses a small MLP instead.'})})
 for(let j=0;j<4;j++)paths.push({id:'skip'+j,from:{id:'unet',index:j},to:{id:'unet',index:8-j},flow:false,strength:.5,label:'skip',color:ink,
  detail:()=>({name:'skip connection',value:'copy and crop',how:'Encoder features at '+UNET[j][0]+'² are copied across to the decoder (grey arrows on slide 31), so fine spatial detail survives the bottleneck.'})})
 // E and D around it (latent diffusion, slide 30)
 const ed:XYZ[]=[[o[0]-6.4,1.5,o[2]],[o[0]+6.4,1.5,o[2]]]
 parts.push({id:'ed',label:'E · D (latent space)',color:rest,priority:-1,at:[o[0],1.5,o[2]],points:ed,sizes:[[.9,2.4,.9],[.9,2.4,.9]],colors:[rest,rest],shadow:true,glow:.25,
  detail:j=>({name:j?'decoder D':'encoder E',value:j?'z → x̃':'x → z',how:'Latent diffusion (Rombach et al. 2022, slide 30): the image is compressed by E, diffusion and denoising run in the small latent z, and D maps the result back to pixels.'})})
 paths.push({id:'e-unet',from:{id:'ed',index:0},to:{id:'unet',index:0},flow:true,strength:.5,label:'z'})
 paths.push({id:'unet-d',from:{id:'unet',index:8},to:{id:'ed',index:1},flow:true,strength:.5,label:'z'})
 // the conditioning encoder τ_θ and the ControlNet copy
 parts.push({id:'tau',label:'τ_θ · condition encoder',color:fam,priority:-1,at:[o[0]+1.8,.5,o[2]+3],points:[[o[0]+1.8,.55,o[2]+3.1]],sizes:[[1.2,1.1,1.2]],colors:[rest],shadow:true,glow:.25,
  detail:()=>({name:'τ_θ',value:'text, semantic map, image …',how:'Slide 30: the condition is encoded by τ_θ and enters the U-Net either by cross-attention (Q from the image features, K and V from τ_θ) or, for spatial conditions, by concatenation with the latent.'})})
 for(const j of [4,5,6])paths.push({id:'xattn'+j,from:{id:'tau'},to:{id:'unet',index:j},strength:.7,label:'K, V',
  detail:()=>({name:'cross-attention',value:'Q from features, K, V from τ_θ(c)',how:'Every position of the feature map attends over the encoded condition (slide 30, yellow QKV boxes).'})})
 parts.push({id:'ctrl',label:'ControlNet copy',color:rest,priority:-1,at:[o[0]-2.6,2.8,o[2]-1.6],points:pts.slice(0,5).map(p=>[p[0],p[1],o[2]-1.6] as XYZ),sizes:sz.slice(0,5).map(s=>[s[0],s[1],.3] as XYZ),colors:Array(5).fill(rest),shadow:false,glow:.25,
  detail:j=>({name:'ControlNet encoder stage '+(j+1),value:'fed an edge map or pose',how:'ControlNet (Zhang et al. 2023, slides 32–34) adds a spatial condition (edges, pose) to a pretrained text-to-image diffusion model. The slides show results only; this branch (a trainable copy of the encoder whose outputs are added into the decoder) follows the ControlNet paper and is not from the course materials.'})})
 for(const j of [1,3])paths.push({id:'ctl'+j,from:{id:'ctrl',index:j},to:{id:'unet',index:8-j},strength:.6,label:'+',via:[[pts[8-j][0],pts[8-j][1],o[2]-1.6]],
  detail:()=>({name:'control signal',value:'added to decoder features',how:'The edge-map branch joins the decoder at matching resolution (ControlNet paper; not from the course materials).'})})
 tags.push({at:[o[0],6.9,o[2]],text:'U-Net ε_θ in latent space · conditions enter by cross-attention or concat',group:['unet','ed','tau','ctrl'],kind:'title'})
 UNET.forEach(([r,c],j)=>tags.push({at:[pts[j][0],pts[j][1]-sz[j][1]/2-.15,o[2]+.3],text:r+'²×'+c,group:['unet'],kind:'tick'}))
 tags.push({at:[ed[0][0],-.1,ed[0][2]+1],text:'E · encoder',group:['unet','ed'],kind:'label'})
 tags.push({at:[ed[1][0],-.1,ed[1][2]+1],text:'D · decoder',group:['unet','ed'],kind:'label'})
 tags.push({at:[o[0]+1.8,-.1,o[2]+4.1],text:'τ_θ(c)',group:['unet','tau'],kind:'label'})
 tags.push({at:[o[0]-4.4,5.7,o[2]-1.6],text:'ControlNet copy',group:['unet','ctrl'],kind:'label'})
 void L
}
