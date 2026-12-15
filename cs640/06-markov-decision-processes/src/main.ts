import {mount,el,button,choose,slider} from '../../../engine/index.ts'
import {lessons,chapters,overview,type Lesson} from './study.ts'
import {questions} from './quiz.ts'
import {build,zones,type Tints} from './scene.ts'
import {initial,compute,encode,decode,type State,type Computed} from './state.ts'
import {overlay} from './overlay.ts'
import {NAMES,ACTIONS,fmt,POLICIES,induced,evaluate,returnsOf,linsolve,iMinusGammaP,DEFAULT_P,DEFAULT_R} from './model.ts'
import './style.css'

document.body.classList.add('mdp06')
const st:State=initial()
let c:Computed=compute(st)
let scene=build(st,c)
let current=-1,restored=false,lastPolicy:string|undefined
let syncDock=()=>{},syncPanel=()=>{}
const view={st,c,tints:scene.tints as Tints}

const PRESETS:Record<string,[number[],number,string]>={
 ex38:[[-1,2,6,3,2],.5,'Exercise 3.8'],
 ex39:[[2,7,7,7,7,7,7,7,7,7,7,7],.9,'Ex. 3.9 (first 12)'],
 unit1:[[1,1,1,1,1,1,1,1,1,1,1,1],1,'+1 forever, γ = 1'],
 unit8:[[1,1,1,1,1,1,1,1,1,1,1,1],.8,'+1 forever, γ = 0.8'],
 maze:[[-1,-1,-1,-1,-1,-1,-1,-1],1,'Maze, −1 per step'],
 pole1:[[1,1,1,1,1,1,1,1,1],1,'Pole, episodic'],
 pole2:[[0,0,0,0,0,0,0,0,-1,0,0,0],.9,'Pole, continuing']
}
const num=(s:string)=>s.trim()===''?NaN:Number(s.replace(/[−–]/g,'-').trim())

const state={
 encode:()=>encode(st),
 restore:(text:string)=>{if(decode(text,st)){restored=true;redraw()}}
}
for(const [i,l] of lessons.entries()){
 const a=l.scene.animate
 if(a)l.onTime=f=>{
  if(current!==i)return
  if(a==='reveal')set({reveal:f===0?16:Math.min(16,1+Math.floor(f*1.15*16))})
  if(a==='shown')set({shown:f===0?60:Math.min(60,1+Math.floor(f*1.12*60))})
  if(a==='back')set({back:f===0?13:Math.min(13,Math.floor(f*1.15*14))})
 }
}
function set(patch:Partial<State>){
 if(Object.entries(patch).every(([k,v])=>JSON.stringify(st[k as keyof State])===JSON.stringify(v)))return
 Object.assign(st,patch);redraw()
}
let apply=()=>{}
function redraw(){apply()}

const app=mount({title:'Markov decision processes',number:'06',chapters,questions,state,overview,
 theme:{accent:'#1E7F78',sky:'#F3EFE6',panel:'#FBF9F4',family:'#1E7F78',flow:'#1E7F78'},
 legend:[['#1E7F78','Value or probability · bar height'],['var(--ink)','Exact linear solve']]
},({world,dock,refresh})=>{
 const root=dock.closest('main')!
 const brand=root.querySelector('header .brand')
 if(brand?.lastChild)brand.lastChild.textContent='Unit 2'
 const paint=overlay(world,()=>view,title=>app.go(lessons.findIndex(l=>l.title===title)))
 let blocks=new Set<string>(),links=new Set<string>()
 apply=()=>{
  c=compute(st);scene=build(st,c)
  view.c=c;view.tints=scene.tints
  const nb=new Set(scene.blocks.map(b=>b.id)),nl=new Set(scene.paths.map(p=>p.id))
  for(const id of links)if(!nl.has(id))world.remove(id)
  for(const id of blocks)if(!nb.has(id))world.remove(id)
  for(const b of scene.blocks)world.block(b)
  for(const p of scene.paths)world.path(p)
  blocks=nb;links=nl
  refresh();paint.recolor()
  syncDock();syncPanel()
 }
 root.querySelector('.mode')?.addEventListener('click',()=>paint.recolor())

 // ------------------------------------------------------------ dock: the shared run
 const lab=el('div',dock,'lab')
 const top=el('div',lab,'row'),controls=el('div',lab,'row')
 const jump=choose(top,'Go to a zone',['Go to…',...zones.map((z,i)=>(i+1)+'  '+z.name)],0,i=>{
  if(i)app.go(lessons.findIndex(l=>l.title===zones[i-1].step));jump.selectedIndex=0})
 const summary=el('span',top,'summary')
 button(top,'Reset model',()=>{Object.assign(st,initial());lastPolicy=undefined;redraw();openKit()}).title='Restore the starting MDP and every experiment'
 const gam=slider(controls,'γ',st.mdp.gamma,0,.99,.01,x=>{st.mdp.gamma=x;redraw()},x=>x.toFixed(2))
 const island=choose(controls,'Island for the voyage and the backup diagram',NAMES.map(n=>'From '+n),st.start,i=>set({start:i}))
 const policy=choose(controls,'Policy',['Drift everywhere','Random 50 : 50','Optimal rule','Custom'],0,i=>{
  if(i===0)st.mdp.pi=[0,0,0]
  if(i===1)st.mdp.pi=[.5,.5,.5]
  if(i===2&&c.L)st.mdp.pi=[...c.L.best[0]].map(ch=>ch==='S'?1:0)
  redraw();openKit()
 })
 const eps=choose(controls,'Simulated voyages per island',['100 voyages','500 voyages','2,000 voyages','10,000 voyages'],2,i=>set({episodes:[100,500,2000,10000][i]}))
 button(controls,'New voyages',()=>set({seed:st.seed+1})).title='Re-sample every voyage with a new seed'
 syncDock=()=>{
  const m=st.mdp
  const code=m.pi.every(p=>p===0)?0:m.pi.every(p=>p===.5)?1:c.L&&m.pi.every((p,s)=>p===(c.L!.best[0][s]==='S'?1:0))?2:3
  policy.selectedIndex=code
  island.selectedIndex=st.start
  eps.selectedIndex=[100,500,2000,10000].indexOf(st.episodes)
  gam.value=String(m.gamma);(gam.previousElementSibling as HTMLOutputElement).value=m.gamma.toFixed(2)
  summary.textContent=c.finite?'v = '+c.v.map(x=>fmt(x)).join(' · ')+'   ·   policy steer '+m.pi.map(p=>fmt(p,2)).join(' / ')+(c.L?'   ·   v* = '+c.L.vstar.map(x=>fmt(x)).join(' · '):''):'No finite value at this γ'
 }

 // ------------------------------------------------------------ panel kits (rebuilt when a step opens)
 let kitHost:HTMLElement|undefined,kitList:string[]=[]
 function openKit(){if(kitHost)kit(kitHost,kitList)}
 for(const [i,l] of lessons.entries())l.extra=host=>{
  if(current!==i&&!restored)enter(l)
  restored=false;current=i
  kitHost=host;kitList=l.scene.kit??[]
  redraw();kit(host,kitList)
 }
 function enter(l:Lesson){
  const sc=l.scene,patch:Partial<State>={reveal:16,shown:60,back:13}
  if(sc.policy&&sc.policy!==lastPolicy){
   st.mdp.pi=sc.policy==='drift'?[0,0,0]:[.5,.5,.5]
   lastPolicy=sc.policy
  }
  if(sc.opt!==undefined)patch.opt=sc.opt
  if(sc.memory!==undefined)patch.memory=sc.memory
  if(sc.tape!==undefined)patch.tape=sc.tape
  if(sc.preset){const [r,g]=PRESETS[sc.preset];patch.typed=[...r];patch.typedGamma=g}
  Object.assign(st,patch)
 }
 function kit(host:HTMLElement,list:string[]){
  host.replaceChildren()
  const syncs:(()=>void)[]=[]
  for(const k of list){
   const box=el('div',host,'kit')
   if(k==='history')historyKit(box,syncs)
   if(k==='editP0')matrixKit(box,0,syncs)
   if(k==='editSteer'){matrixKit(box,1,syncs);rewardKit(box,1,syncs)}
   if(k==='editR')rewardKit(box,0,syncs)
   if(k==='tape')tapeKit(box,syncs)
   if(k==='checkReturn'){tapeKit(box,syncs);returnKit(el('div',host,'kit'))}
   if(k==='mc')mcKit(box,syncs)
   if(k==='checkBackup')backupKit(box)
   if(k==='checkSolve')solveKit(box)
   if(k==='robot')robotKit(box,syncs)
   if(k==='policy')policyKit(box,syncs)
  }
  syncPanel=()=>syncs.forEach(f=>f())
  syncPanel()
 }
 function head(box:HTMLElement,text:string,note?:string){
  el('b',box,'kit-title',text)
  if(note)el('p',box,'kit-note',note)
 }
 function historyKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'History test','One simulated run of 40,000 steps. Bars: how often each island follows Grove, split by the island before.')
  const s=choose(box,'Wind',['Markov wind','Wind with momentum','Momentum · state includes the last move'],st.memory,i=>set({memory:i}))
  const out=el('p',box,'kit-out')
  syncs.push(()=>{
   s.selectedIndex=st.memory
   const H=st.memory===2?c.hist.pair:c.hist.single
   const fr=H.map(r=>{const t=r.reduce((a,b)=>a+b,0)||1;return r.map(x=>x/t)})
   const spread=Math.max(...[0,1,2].map(j=>Math.max(...fr.map(r=>r[j]))-Math.min(...fr.map(r=>r[j]))))
   out.textContent='Largest gap between rows: '+fmt(spread,3)+(spread>.08?'  →  the earlier island matters: not Markov.':'  →  rows agree within noise: Markov.')
   out.classList.toggle('bad',spread>.08)
  })
 }
 function matrixKit(box:HTMLElement,a:number,syncs:(()=>void)[]){
  head(box,'Transition rows · '+ACTIONS[a],'Row = island now, column = island next. Each row must sum to 1.')
  const t=el('table',box,'grid-in')
  const hr=el('tr',t);el('th',hr,'','');NAMES.forEach(n=>el('th',hr,'',n.slice(0,1)))
  const inputs:HTMLInputElement[][]=[]
  const msg=el('p',box,'kit-out')
  NAMES.forEach((n,i)=>{
   const tr=el('tr',t);el('th',tr,'',n)
   inputs.push([0,1,2].map(j=>{
    const td=el('td',tr),inp=el('input',td)
    Object.assign(inp,{type:'number',step:'0.05',min:'0',max:'1'});inp.setAttribute('aria-label','p '+n+' to '+NAMES[j]+' '+ACTIONS[a])
    inp.onchange=()=>commit();return inp
   }))
  })
  const row=el('div',box,'kit-row')
  button(row,'Normalize rows',()=>{
   for(const r of inputs){const v=r.map(x=>Math.max(0,num(x.value)||0)),s=v.reduce((p,q)=>p+q,0)||1;r.forEach((x,j)=>x.value=String(+(v[j]/s).toFixed(3)))}
   commit()
  })
  button(row,'Starting values',()=>{st.mdp.P[a]=DEFAULT_P[a].map(r=>[...r]);redraw()})
  function commit(){
   const P=inputs.map(r=>r.map(x=>num(x.value)))
   const bad=P.findIndex(r=>r.some(x=>!(x>=0&&x<=1))||Math.abs(r.reduce((p,q)=>p+q,0)-1)>.001)
   if(bad>=0){msg.textContent=NAMES[bad]+'’s row sums to '+fmt(P[bad].reduce((p,q)=>p+(q||0),0),3)+'. Fix it or press Normalize.';msg.classList.add('bad');return}
   msg.textContent='';msg.classList.remove('bad')
   st.mdp.P[a]=P;redraw()
  }
  syncs.push(()=>inputs.forEach((r,i)=>r.forEach((x,j)=>{if(document.activeElement!==x)x.value=String(+st.mdp.P[a][i][j].toFixed(3))})))
 }
 function rewardKit(box:HTMLElement,a:number,syncs:(()=>void)[]){
  head(box,'Expected cargo ℛ · '+ACTIONS[a])
  const row=el('div',box,'kit-row')
  const ins=NAMES.map((n,s)=>{
   const lab=el('label',row,'field',n),inp=el('input',lab)
   Object.assign(inp,{type:'number',step:'0.5'})
   inp.onchange=()=>{const v=num(inp.value);if(Number.isFinite(v)&&Math.abs(v)<=20){st.mdp.R[a][s]=v;redraw()}}
   return inp
  })
  button(row,'Starting values',()=>{st.mdp.R[a]=[...DEFAULT_R[a]];redraw()})
  syncs.push(()=>ins.forEach((x,s)=>{if(document.activeElement!==x)x.value=String(st.mdp.R[a][s])}))
 }
 function tapeKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'Ledger','Load a reward sequence into the voyage ledger, or sample a real voyage from the model.')
  const row=el('div',box,'kit-row')
  button(row,'Sampled voyage',()=>set({tape:0}))
  for(const [k,[r,g,label]] of Object.entries(PRESETS))button(row,label,()=>set({tape:1,typed:[...r],typedGamma:g,back:13}))
  const out=el('p',box,'kit-out')
  syncs.push(()=>{
   const t=c.tape
   out.textContent=(st.tape?'Typed rewards, γ = '+fmt(t.g,2):'Sampled from '+NAMES[st.start]+', γ = '+fmt(t.g,2))+'   ·   G₀ = '+fmt(t.G[0],3)+(t.g<1&&st.tape?'   ·   bound for +1 forever: 1/(1 − γ) = '+fmt(1/(1-t.g),2):'')
  })
 }
 function returnKit(box:HTMLElement){
  head(box,'Check your return','Rewards R₁, R₂, … separated by commas; the episode ends after the last one (G_T = 0).')
  const f=el('div',box,'kit-row')
  const lr=el('label',f,'field wide','Rewards'),rin=el('input',lr);rin.value=st.typed.join(', ')
  const lg=el('label',f,'field','γ'),gin=el('input',lg);Object.assign(gin,{type:'number',step:'0.05',value:String(st.typedGamma)})
  const ly=el('label',f,'field','Your G₀'),yin=el('input',ly);Object.assign(yin,{type:'number',step:'0.01'})
  const out=el('div',box,'kit-out')
  button(f,'Check',()=>{
   const r=rin.value.split(/[,\s]+/).filter(Boolean).map(num),g=num(gin.value)
   if(!r.length||r.some(x=>!Number.isFinite(x))||!(g>=0&&g<=1)){out.textContent='Enter numbers, and 0 ≤ γ ≤ 1.';out.className='kit-out bad';return}
   const G=returnsOf(r,g),y=num(yin.value)
   out.replaceChildren()
   const ok=Number.isFinite(y)&&Math.abs(y-G[0])<.005
   el('p',out,ok?'good':yin.value?'bad':'',yin.value?(ok?'Correct: G₀ = '+fmt(G[0],3):'Not quite. G₀ = '+fmt(G[0],3)):'G₀ = '+fmt(G[0],3))
   const lines=r.map((x,t)=>'G'+t+' = '+fmt(x,2)+' + '+fmt(g,2)+' × '+fmt(G[t+1],3)+' = '+fmt(G[t],3)).reverse()
   el('pre',out,'',['G'+r.length+' = 0',...lines].join('\n'))
   if(r.length<=12)set({tape:1,typed:r,typedGamma:g,back:13})
  },'primary-s')
 }
 function mcKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'Monte Carlo','Averages after all voyages, ± one standard error (sd/√n).')
  const out=el('pre',box,'kit-out')
  syncs.push(()=>{
   out.textContent=NAMES.map((n,s)=>n.padEnd(7)+fmt(c.mc.stats[s].mean,3)+' ± '+fmt(c.mc.stats[s].sd/Math.sqrt(st.episodes),3)+'   exact '+fmt(c.v[s],3)).join('\n')+'\n'+st.episodes+' voyages per island, '+c.mc.H+' steps each'
  })
 }
 function policyKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'Policy π(steer | s)','0 = always drift, 1 = always steer.')
  const sl=NAMES.map((n,s)=>slider(box,n,st.mdp.pi[s],0,1,.05,x=>{st.mdp.pi[s]=x;redraw()},x=>x.toFixed(2)))
  syncs.push(()=>sl.forEach((x,s)=>{x.value=String(st.mdp.pi[s]);(x.previousElementSibling as HTMLOutputElement).value=st.mdp.pi[s].toFixed(2)}))
 }
 function robotKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'Recycling robot','Example numbers; the book keeps α, β, r_search, r_wait symbolic. Rescue pays −3.')
  const keys:[keyof State['robot'],string,number,number,number][]=[['alpha','α',0,1,.05],['beta','β',0,1,.05],['rs','r_search',0,4,.1],['rw','r_wait',0,3,.1],['gamma','γ',0,.99,.01]]
  const sl=keys.map(([k,label,lo,hi,stp])=>slider(box,label,st.robot[k],lo,hi,stp,x=>{st.robot={...st.robot,[k]:x};redraw()},x=>x.toFixed(2)))
  const out=el('pre',box,'kit-out')
  syncs.push(()=>{
   sl.forEach((x,i)=>{const k=keys[i][0];x.value=String(st.robot[k]);(x.previousElementSibling as HTMLOutputElement).value=st.robot[k].toFixed(2)})
   const r=c.robot
   out.textContent='v*(high) = '+fmt(r.v[0],3)+'   best: '+(Math.abs(r.q.hs-r.v[0])<1e-9?'search':'wait')+'\nv*(low)  = '+fmt(r.v[1],3)+'   best: '+(['ls','lw','lre'] as const).filter(k=>Math.abs(r.q[k]-r.v[1])<1e-9).map(k=>({ls:'search',lw:'wait',lre:'recharge'})[k]).join(', ')+
    '\nq*(high): search '+fmt(r.q.hs,2)+', wait '+fmt(r.q.hw,2)+'\nq*(low):  search '+fmt(r.q.ls,2)+', wait '+fmt(r.q.lw,2)+', recharge '+fmt(r.q.lre,2)
  })
 }
 // One-step backup, homework style: enter the numbers, then your answer.
 function backupKit(box:HTMLElement){
  head(box,'Check a one-step backup','v(s) = Σₐ π(a|s) [ℛᵃ + γ Σ p(s′) v(s′)], or the max over a for v*. Fill from the map, or type your homework’s numbers.')
  const mode=choose(box,'Backup',['Average over π (v_π, or an MRP with π = 1)','Max over actions (v*)'],st.opt,()=>{})
  const g=field(el('div',box,'kit-row'),'γ',st.mdp.gamma)
  const t=el('table',box,'grid-in')
  const hr=el('tr',t);['','π(a)','ℛᵃ','p→B','p→G','p→C'].forEach(x=>el('th',hr,'',x))
  const rows=ACTIONS.map(a=>{const tr=el('tr',t);el('th',tr,'',a);return [0,1,2,3,4].map(()=>{const inp=el('input',el('td',tr));inp.type='number';inp.step='0.05';return inp})})
  const vr=el('div',box,'kit-row');el('span',vr,'kit-note','Next-state values')
  const vin=NAMES.map(n=>field(vr,'v('+n.slice(0,1)+')',0))
  const yr=el('div',box,'kit-row'),you=field(yr,'Your v(s)',NaN)
  const out=el('div',box,'kit-out')
  button(yr,'Fill from the map',fill)
  button(yr,'Check',check,'primary-s')
  function fill(){
   const s=st.start,opt=mode.selectedIndex===1
   const vv=opt&&c.L?c.L.vstar:c.v
   g.value=String(st.mdp.gamma)
   rows.forEach((r,a)=>{r[0].value=String(a?st.mdp.pi[s]:1-st.mdp.pi[s]);r[1].value=String(st.mdp.R[a][s]);[0,1,2].forEach(j=>r[2+j].value=String(st.mdp.P[a][s][j]))})
   vin.forEach((x,j)=>x.value=String(+vv[j].toFixed(4)))
   out.textContent='Filled for '+NAMES[s]+' (change the island in the dock).';out.className='kit-out'
  }
  function check(){
   const gg=num(g.value),V=vin.map(x=>num(x.value)),opt=mode.selectedIndex===1
   const A=rows.map(r=>r.map(x=>num(x.value)))
   if(!Number.isFinite(gg)||V.some(x=>!Number.isFinite(x))||A.some(r=>r.slice(1).some(x=>!Number.isFinite(x)))){out.textContent='Fill every field (or press Fill from the map).';out.className='kit-out bad';return}
   out.replaceChildren();out.className='kit-out'
   const q=A.map(r=>r[1]+gg*(r[2]*V[0]+r[3]*V[1]+r[4]*V[2]))
   const lines=A.map((r,a)=>ACTIONS[a]+': '+fmt(r[1],2)+' + '+fmt(gg,2)+' × ('+[0,1,2].map(j=>fmt(r[2+j],2)+'·'+fmt(V[j],2)).join(' + ')+') = '+fmt(q[a],3))
   A.forEach((r,a)=>{const sp=r[2]+r[3]+r[4];if(Math.abs(sp-1)>.001)lines.push('⚠ '+ACTIONS[a]+' probabilities sum to '+fmt(sp,3))})
   let ans:number
   if(opt){ans=Math.max(...q);lines.push('max = '+fmt(ans,3))}
   else{
    const w=A.map(r=>Number.isFinite(r[0])?r[0]:0)
    ans=w[0]*q[0]+w[1]*q[1];lines.push(fmt(w[0],2)+' × '+fmt(q[0],3)+' + '+fmt(w[1],2)+' × '+fmt(q[1],3)+' = '+fmt(ans,3))
    if(Math.abs(w[0]+w[1]-1)>.001)lines.push('⚠ π sums to '+fmt(w[0]+w[1],3))
   }
   const y=num(you.value)
   if(Number.isFinite(y))el('p',out,Math.abs(y-ans)<.01?'good':'bad',Math.abs(y-ans)<.01?'Correct.':'Not quite: '+fmt(ans,3))
   el('pre',out,'',lines.join('\n'))
  }
  fill()
 }
 function solveKit(box:HTMLElement){
  head(box,'Check a small value solve','v = (I − γP)⁻¹ℛ. For a 2-state problem, make Cinder a self-loop with ℛ = 0.')
  const g=field(el('div',box,'kit-row'),'γ',st.mdp.gamma)
  const t=el('table',box,'grid-in')
  const hr=el('tr',t);['','p→B','p→G','p→C','ℛ','your v'].forEach(x=>el('th',hr,'',x))
  const cells=NAMES.map(n=>{const tr=el('tr',t);el('th',tr,'',n);return [0,1,2,3,4].map(()=>{const inp=el('input',el('td',tr));inp.type='number';inp.step='0.05';return inp})})
  const row=el('div',box,'kit-row'),out=el('div',box,'kit-out')
  button(row,'Fill from the map',()=>{
   g.value=String(st.mdp.gamma)
   cells.forEach((r,i)=>{[0,1,2].forEach(j=>r[j].value=String(+c.P[i][j].toFixed(4)));r[3].value=String(+c.R[i].toFixed(4));r[4].value=''})
   out.textContent='Current policy’s P_π and ℛ_π.';out.className='kit-out'
  })
  button(row,'Check',()=>{
   const gg=num(g.value),P=cells.map(r=>r.slice(0,3).map(x=>num(x.value))),R=cells.map(r=>num(r[3].value))
   if(!(gg>=0&&gg<1)||P.flat().some(x=>!Number.isFinite(x))||R.some(x=>!Number.isFinite(x))){out.textContent='Fill P and ℛ, with 0 ≤ γ < 1.';out.className='kit-out bad';return}
   const v=linsolve(iMinusGammaP(P,gg),R)
   out.replaceChildren();out.className='kit-out'
   if(!v){el('p',out,'bad','I − γP is singular: no unique solution.');return}
   const M=iMinusGammaP(P,gg)
   const ys=cells.map(r=>num(r[4].value))
   if(ys.some(Number.isFinite))el('p',out,ys.every((y,i)=>Math.abs(y-v[i])<.01)?'good':'bad',ys.every((y,i)=>Math.abs(y-v[i])<.01)?'Correct.':'Check: '+ys.map((y,i)=>NAMES[i]+(Math.abs(y-v[i])<.01?' ✓':' ✗')).join('  '))
   el('pre',out,'','I − γP =\n'+M.map(r=>'  '+r.map(x=>fmt(x,3).padStart(7)).join(' ')).join('\n')+'\nv = '+v.map(x=>fmt(x,3)).join(', ')+'\ncheck: v − γPv = '+v.map((x,i)=>fmt(x-gg*P[i].reduce((t,p,j)=>t+p*v[j],0),3)).join(', ')+' = ℛ')
  },'primary-s')
  cells.forEach((r,i)=>{[0,1,2].forEach(j=>r[j].value=String(+c.P[i][j].toFixed(4)));r[3].value=String(+c.R[i].toFixed(4))})
 }
 function field(host:HTMLElement,label:string,value:number){
  const l=el('label',host,'field',label),inp=el('input',l)
  Object.assign(inp,{type:'number',step:'0.05'})
  if(Number.isFinite(value))inp.value=String(+value.toFixed(4))
  return inp
 }
 apply()
})
// Keep the overlay's view in sync even before the first apply.
void evaluate;void induced;void POLICIES
