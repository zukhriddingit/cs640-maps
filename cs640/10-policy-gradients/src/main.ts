import {mount,button,el,choose,slider,cell} from '../../../engine/index.ts'
import type {View,XYZ} from '../../../engine/types.ts'
import {build,initial,pOf,bench,sampleBench,clearBench,lanes,runs,gaussNow,gaussPath,deepq,RUST,DUNE,CORR,DIAL,VAR,GAU,DQ,Z1,fmt,sgn,
  exact,P_BEST,METHODS,EPISODES,type State,type Scene} from './scene.ts'
import {logit,softmax,eligibility,rng} from './model.ts'
import {lens,type Stop,type Look} from './overlay.ts'
import {lessons,chapters,questions,type Place,type Lesson} from './study.ts'
import './style.css'

const s:State=initial()
let scene:Scene=build(s)
let current=-1,restored=false,place:Place='all',inset=false
const anim={replayT:-1}
// ---------------------------------------------------------------- views of each place
const overview:View={direction:[0,1.05,1],padding:1.07}
const views:Record<Place,View>={
  all:overview,
  tables:{ids:['board','slnet','rollnet','rlnet','vnet','deepblue','gammon','scale','trace'],direction:[.1,.85,1],padding:1.05},
  gammon:{ids:['deepblue','gammon','scale','trace'],direction:[0,.95,1],padding:1.12},
  alphago:{ids:['board','slnet','rollnet','rlnet','vnet'],direction:[0,.62,1],padding:1.1},
  tiers:{ids:['corridor','mu','qL','qR','prefs','probs','shelf'],direction:[0,.5,1],padding:1.05},
  dial:{ids:['shelf','prefs','probs','corridor','mu'],direction:[.1,.45,1],padding:1.08},
  corridor:{ids:['corridor','mu','qL','qR','dune'],direction:[0,.42,1],padding:1.0},
  dune:{ids:['dune'],direction:[.14,.42,1],padding:1.14},
  duneSide:{ids:['dune'],direction:[1,.3,.42],padding:1.0},
  theorem:{ids:['corridor','mu','qL','qR','dune'],direction:[0,.55,1],padding:1.0},
  bench:{ids:['corridor','probs','tape','incs','prefs'],direction:[0,1.25,1],padding:1.06},
  fan:{ids:['dune','hR','hB','hC'],direction:[.18,.55,1],padding:1.0},
  variance:{ids:['hR','hB','hC'],direction:[0,.85,1],padding:1.25},
  gauss:{ids:['gland','bell'],direction:[0,.72,1],padding:1.12},
  dqn:{ids:['replay','qon','qtg'],direction:[0,.9,1],padding:1.2},
  maxbias:{ids:['mS','mD'],direction:[0,.8,1],padding:1.45},
}
/** Which blocks keep the engine's own leader label at each place; the overlay names the rest. */
const named:Record<Place,string[]>={
  all:['dune'],tables:['deepblue','gammon','slnet','rlnet','vnet','rollnet'],gammon:['deepblue','gammon','trace'],alphago:['slnet','rollnet','rlnet','vnet','board'],
  tiers:['mu','qL','qR','probs','prefs','corridor'],dial:['prefs','probs','corridor'],corridor:['corridor','mu','qL','qR'],dune:[],duneSide:[],
  theorem:['mu','qL','qR','corridor'],bench:['prefs','probs','corridor'],fan:[],variance:[],gauss:['gland','bell'],dqn:['replay','qon','qtg'],maxbias:[],
}
const titleOf=(t:string)=>lessons.findIndex(l=>l.title===t)
const stops:Stop[]=[
  {name:'From tables to functions',step:titleOf('Tables memorise, functions generalise'),at:[Z1.x,0,Z1.z+24]},
  {name:'The corridor',step:titleOf('Softmax in action preferences'),at:[-4,0,CORR.z+8.4],via:[[-20,0,CORR.z+8.4]]},
  {name:'The J dune',step:titleOf('Gradient ascent'),at:[12,0,DUNE.zf+1.6],via:[[12,0,CORR.z+8.4]]},
  {name:'Noisy arrows',step:titleOf('Noisy arrows'),at:[VAR.x,0,VAR.z[2]+3.4],via:[[22,0,DUNE.zf+1.6],[22,0,VAR.z[2]+3.4]]},
  {name:'Continuous actions',step:titleOf('Learn the statistics, not a table'),at:[VAR.x,0,GAU.bellZ+3.4],via:[[45,0,VAR.z[2]+3.4],[45,0,GAU.bellZ+3.4]]},
  {name:'Deep Q',step:titleOf('Parameterised Q: DQN'),at:[DQ.x,0,DQ.replay[2]+6.6],via:[[23,0,GAU.bellZ+3.4],[23,0,DQ.replay[2]+6.6]]},
]
// ---------------------------------------------------------------- state in the URL
const state={
  encode:()=>[s.theta[0].toFixed(4),s.theta[1].toFixed(4),s.method,s.b===null?'v':s.b.toFixed(2),+s.blind,s.alphaK,s.gmu.toFixed(3),s.gts.toFixed(3),s.gmode,s.gstep,s.K,s.n,s.dq,s.seed].join('~'),
  restore:(raw:string)=>{
    const a=raw.split('~');if(a.length!==14)return
    const num=(x:string,lo:number,hi:number)=>{const v=Number(x);if(!isFinite(v)||v<lo||v>hi)throw 0;return v}
    try{
      const next={...s}
      next.theta=[num(a[0],-50,50),num(a[1],-50,50)]
      if(!METHODS.some(m=>m.id===a[2]))return
      next.method=a[2] as State['method']
      next.b=a[3]==='v'?null:num(a[3],-500,500);next.blind=a[4]==='1';next.alphaK=num(a[5],2,16)
      next.gmu=num(a[6],-10,10);next.gts=num(a[7],-10,10);if(a[8]!=='exp'&&a[8]!=='direct')return;next.gmode=a[8]
      next.gstep=num(a[9],0,600);next.K=num(a[10],2,20);next.n=num(a[11],1,30);next.dq=num(a[12],0,400);next.seed=num(a[13],0,1e9)
      Object.assign(s,next);restored=true
    }catch{return}
  }
}
for(const [i,l] of lessons.entries()){
  l.view=views[l.place];l.sweep=[]
  if(l.anim==='dune')l.onTime=f=>{if(current===i)update({shown:f===0?EPISODES:Math.max(2,Math.min(EPISODES,Math.round(f/.85*EPISODES)))})}
  if(l.anim==='gauss')l.onTime=f=>{if(current===i&&f>0)update({gmode:'exp',gstep:Math.min(600,Math.round(f/.85*600))})}
  if(l.anim==='dq')l.onTime=f=>{if(current===i)update({dq:f===0?400:Math.min(400,Math.round(f/.85*400))})}
}
let updateRef:(c:Partial<State>,keepCamera?:boolean)=>void=()=>{}
const update=(c:Partial<State>,keep=true)=>updateRef(c,keep)

const app=mount({title:'Policy gradients',number:'10',chapters,questions,state,overview,
  theme:{accent:RUST,sky:'#F3EFE6',panel:'#FBF9F4',family:RUST},legend:[]
},({world,dock,refresh})=>{
  const root=dock.closest('main')!
  root.classList.add('pg10')
  const brand=root.querySelector('.brand')
  if(brand?.lastChild)brand.lastChild.textContent='Unit 2'
  const look=():Look=>({s,scene,inset,anim,place,named:new Set(named[place])})
  lens(world,look,stops,i=>app.go(i))
  const lab=el('div',dock,'lab')
  const row1=el('div',lab,'row'),row2=el('div',lab,'row'),note=el('div',lab,'feedback')
  let ids:string[]=[]
  const bridge=world as unknown as {view?:View,stale:boolean}
  function rebuild(keep:boolean){
    const next=build(s)
    const keepIds=new Set([...next.blocks.map(b=>b.id),...next.links.map(p=>p.id)])
    for(const id of ids)if(!keepIds.has(id)&&world.has(id))world.remove(id)
    scene=next
    for(const b of scene.blocks)world.block(b)
    for(const p of scene.links)world.path(p)
    ids=[...keepIds]
    // A data change must not move the camera: hide the view from commit's re-framing.
    const v=bridge.view
    if(keep)bridge.view=undefined
    refresh()
    if(keep&&v)bridge.view=v
    bridge.stale=true
    sync()
  }
  updateRef=(change,keep=true)=>{
    const before=JSON.stringify(s)
    Object.assign(s,change)
    if(JSON.stringify(s)===before){bridge.stale=true;return}
    rebuild(keep)
  }
  // ---------------------------------------------------------------- the dock
  const syncs:(()=>void)[]=[]
  const pSlider=(host:HTMLElement)=>{
    const sl=slider(host,'Pr(right)',pOf(s),.02,.98,.001,v=>update({theta:[s.theta[1]+logit(v),s.theta[1]]}),v=>v.toFixed(3))
    syncs.push(()=>{sl.value=String(pOf(s));(sl.previousElementSibling as HTMLOutputElement).value=pOf(s).toFixed(3)})
    for(const [t,v] of [['0.05 · ε-greedy left',.05],['best 0.586',P_BEST],['0.95 · ε-greedy right',.95]] as const)button(host,t,()=>update({theta:[s.theta[1]+logit(v),s.theta[1]]}))
  }
  const methodPick=(host:HTMLElement)=>{
    const m=choose(host,'Learning method',METHODS.map(x=>x.name),METHODS.findIndex(x=>x.id===s.method),i=>update({method:METHODS[i].id,blind:METHODS[i].id==='acBlind'?true:METHODS[i].id==='ac'?false:s.blind}))
    syncs.push(()=>m.selectedIndex=METHODS.findIndex(x=>x.id===s.method))
    button(host,'Replay the runs',()=>play('shown',0,EPISODES,EPISODES/6))
  }
  function controls(){
    row1.replaceChildren();row2.replaceChildren();syncs.length=0
    lab.dataset.place=place
    switch(place){
      case 'bench':{
        button(row1,'Sample an episode',()=>{s.seed++;sampleBench(s);anim.replayT=0;play('replay',0,bench!.tr.length,Math.min(12,bench!.tr.length/4))},'primary')
        button(row1,'Apply update',()=>{if(!bench||bench.applied)return;bench.applied=true;update({theta:[bench.after[0],bench.after[1]]})})
        button(row1,'Sample and apply × 20',()=>{for(let k=0;k<20;k++){s.seed++;const b=sampleBench(s);b.applied=true;s.theta=[b.after[0],b.after[1]]}anim.replayT=-1;rebuild(true)})
        const al=choose(row1,'Step size α',[4,5,6,7,8,9,10,11,12,13].map(k=>'α = 2⁻'+k),[4,5,6,7,8,9,10,11,12,13].indexOf(s.alphaK),i=>{s.alphaK=[4,5,6,7,8,9,10,11,12,13][i];if(bench&&!bench.applied){sampleBenchKeep()};rebuild(true)})
        syncs.push(()=>al.selectedIndex=[4,5,6,7,8,9,10,11,12,13].indexOf(s.alphaK))
        button(row1,'Reset θ to (0, ln 19)',()=>{clearBench();anim.replayT=-1;update({theta:[0,Math.log(19)]})})
        pSlider(row2)
        break}
      case 'dune':case 'duneSide':case 'fan':
        methodPick(row1)
        {const f=button(row1,'Gradient arrows',()=>update({fan:!s.fan}));syncs.push(()=>f.setAttribute('aria-pressed',String(s.fan)))}
        pSlider(row2);break
      case 'variance':{
        pSlider(row1)
        const e=()=>exact(pOf(s)).v[0]
        const bs=slider(row2,'Baseline b',s.b??e(),-160,60,.5,v=>update({b:v}),v=>v.toFixed(1))
        syncs.push(()=>{const v=s.b??lanes(s).b;bs.value=String(v);(bs.previousElementSibling as HTMLOutputElement).value=v.toFixed(1)})
        button(row2,'b = v_π(S)',()=>update({b:null}))
        button(row2,'b = 0',()=>update({b:0}))
        const cr=button(row2,'Critic blind like the actor',()=>update({blind:!s.blind}))
        syncs.push(()=>cr.setAttribute('aria-pressed',String(s.blind)))
        break}
      case 'gauss':{
        const mu=slider(row1,'θ_μ = μ',s.gmu,-2.5,4,.01,v=>update({gmu:v,gstep:0}),v=>v.toFixed(2))
        const ts=slider(row1,s.gmode==='exp'?'θ_σ (σ = e^θσ)':'θ_σ = σ',s.gts,s.gmode==='exp'?-3:-.5,s.gmode==='exp'?1:2.7,.01,v=>update({gts:v,gstep:0}),v=>v.toFixed(2))
        syncs.push(()=>{const G=gaussNow(s);mu.value=String(G.mu);ts.value=String(G.ts);(mu.previousElementSibling as HTMLOutputElement).value=G.mu.toFixed(2);(ts.previousElementSibling as HTMLOutputElement).value=G.ts.toFixed(2)})
        const md=choose(row2,'σ parameterisation',['σ = exp(θ_σ)','σ = θ_σ directly'],s.gmode==='exp'?0:1,i=>{const gm=i?'direct' as const:'exp' as const;update({gmode:gm,gstep:0,gmu:-1,gts:gm==='exp'?0:1});controls()})
        syncs.push(()=>md.selectedIndex=s.gmode==='exp'?0:1)
        button(row2,'Learn 600 episodes',()=>{update({gmu:-1,gts:s.gmode==='exp'?0:1,gstep:1});play('gstep',1,gaussPath(s).length-1,120)},'primary')
        button(row2,'Reset',()=>{stopPlay();update({gstep:0,gmu:-1,gts:s.gmode==='exp'?0:1})})
        break}
      case 'dqn':{
        const d=slider(row1,'Updates',s.dq,0,400,1,v=>{stopPlay();update({dq:v})},v=>v+' / 400')
        syncs.push(()=>{d.value=String(s.dq);(d.previousElementSibling as HTMLOutputElement).value=s.dq+' / 400'})
        button(row1,'Train from scratch',()=>play('dq',0,400,90),'primary')
        break}
      case 'maxbias':{
        const k=slider(row1,'Actions K',s.K,2,20,1,v=>update({K:v}),v=>String(v))
        const n=slider(row1,'Samples per estimate',s.n,1,30,1,v=>update({n:v}),v=>String(v))
        syncs.push(()=>{k.value=String(s.K);n.value=String(s.n)})
        break}
      case 'all':case 'tables':case 'gammon':case 'alphago':
        methodPick(row1);pSlider(row2);break
      default:pSlider(row1)
    }
  }
  function sampleBenchKeep(){const seed=s.seed;sampleBench(s);s.seed=seed}
  function sync(){
    for(const f of syncs)f()
    const p=pOf(s),e=exact(p)
    const parts:string[]=[]
    if(place==='gauss'){const G=gaussNow(s);parts.push('μ '+fmt(G.mu,3),'σ '+fmt(G.sigma,3),G.ok?'valid':'σ ≤ 0: invalid policy')}
    else if(place==='dqn'){const D=deepq(),t=D.trace[Math.min(400,s.dq)];parts.push('update '+s.dq,'loss '+fmt(t.loss,4),'Q(S,·) = ('+fmt(t.w[0][0])+', '+fmt(t.w[0][1])+')','q*(S,·) = (−4, −3)')}
    else if(place==='maxbias'){parts.push('K = '+s.K+', n = '+s.n)}
    else{
      parts.push('θ = ('+fmt(s.theta[0],3)+', '+fmt(s.theta[1],3)+')','π(right) = '+fmt(p,3),'J = v_π(S) = '+fmt(e.J),'mean length '+fmt(-e.J))
      if(place==='variance'){const Ls=lanes(s);parts.push('true dJ/du '+fmt(Ls.g,2))}
      if(place==='bench'&&bench)parts.push('last episode '+bench.tr.length+' steps',bench.applied?'applied':'not yet applied')
    }
    note.textContent=parts.join('   ·   ')
  }
  // ---------------------------------------------------------------- animation
  type Key='shown'|'gstep'|'dq'|'replay'
  let job:{key:Key,to:number,rate:number,pos:number}|undefined
  function play(key:Key,from:number,to:number,rate:number){job={key,to,rate,pos:from};apply(key,from)}
  function stopPlay(){job=undefined}
  function apply(key:Key,v:number){
    if(key==='replay'){anim.replayT=v;bridge.stale=true;return}
    update({[key]:Math.round(v)} as Partial<State>)
  }
  const engineTick=world.tick
  queueMicrotask(()=>{
    const t0=world.tick??engineTick
    world.tick=dt=>{
      t0?.(dt)
      if(!job)return
      job.pos=Math.min(job.to,job.pos+job.rate*dt)
      apply(job.key,job.pos)
      if(job.pos>=job.to){if(job.key==='replay')anim.replayT=job.to;job=undefined}
    }
  })
  // ---------------------------------------------------------------- per-step setup
  for(const [i,l] of lessons.entries())l.extra=host=>{
    const pinned=(world as unknown as {selected?:unknown}).selected
    if(!restored&&!pinned&&current!==i){
      stopPlay()
      const keepTheta=l.place==='bench'&&current>=0&&lessons[current]?.place==='bench'
      const keepBench=keepTheta
      const th=s.theta
      Object.assign(s,initial(),l.defaults)
      if(keepTheta)s.theta=th
      if(!keepBench){clearBench();anim.replayT=-1}
      if(l.place==='bench'&&!bench){sampleBench(s);anim.replayT=bench!.tr.length}
    }
    restored=false;current=i;place=l.place;inset=l.tool==='switch'
    controls();rebuild(true)
    tool(l,host)
  }
  function tool(l:Lesson,host:HTMLElement){
    if(l.tool==='drill')drill(host)
  }
  // ---------------------------------------------------------------- hand computation drills
  function drill(host:HTMLElement){
    const box=el('div',host,'drill')
    let seed=1
    const make=()=>{
      box.replaceChildren()
      const r=rng(seed*977+3),pick=(a:number[])=>a[Math.floor(r.next()*a.length)]
      // 1: softmax of three preferences
      const h=[pick([-1,0,.5,1,2]),pick([-1,0,1,1.5]),pick([-.5,0,.5,2])]
      const pr=softmax(h),k=Math.floor(r.next()*3)
      const names=['a₁','a₂','a₃']
      q(box,'1 · Softmax','Preferences h(s,a₁) = '+h[0]+', h(s,a₂) = '+h[1]+', h(s,a₃) = '+h[2]+'. What is π('+names[k]+'|s)?',[{label:'π('+names[k]+'|s)',want:pr[k]}],
        'e^'+h[k]+' / (e^'+h[0]+' + e^'+h[1]+' + e^'+h[2]+') = '+fmt(Math.exp(h[k]),4)+' / '+fmt(h.reduce((a,x)=>a+Math.exp(x),0),4)+' = '+fmt(pr[k],4))
      // 2: one REINFORCE step on the two-action dial
      const th:[number,number]=[pick([0,.5,1,-.5]),pick([0,-.5,.5,1])],a=pick([0,1]),G=pick([-2,-3,-5,2,4]),alpha=pick([.1,.2,.5])
      const p=softmax(th)[0],el2=eligibility(th,a)
      const nt=[th[0]+alpha*G*el2[0],th[1]+alpha*G*el2[1]]
      q(box,'2 · One REINFORCE step','θ = (θ_R, θ_L) = ('+th[0]+', '+th[1]+') with one-hot features. The agent pressed '+(a?'right':'left')+' and the return was G = '+G+'. With α = '+alpha+', compute π(right|s), then θ_R after the update.',
        [{label:'π(right|s)',want:p},{label:'new θ_R',want:nt[0]}],
        'π(right) = 1/(1 + e^(θ_L − θ_R)) = '+fmt(p,4)+'. ∇ln π('+(a?'right':'left')+') = x(s,a) − Σπx = ('+fmt(el2[0],4)+', '+fmt(el2[1],4)+'). Δθ = αG∇ln π = '+alpha+' × '+G+' × that = ('+sgn(alpha*G*el2[0],4)+', '+sgn(alpha*G*el2[1],4)+'). New θ = ('+fmt(nt[0],4)+', '+fmt(nt[1],4)+'): π(right) becomes '+fmt(softmax(nt)[0],4)+'.')
      button(box,'New numbers',()=>{seed++;make()})
    }
    make()
  }
  function q(host:HTMLElement,title:string,prompt:string,fields:{label:string,want:number}[],solution:string){
    const card=el('div',host,'q')
    el('b',card,'',title);el('p',card,'',prompt)
    const ins=fields.map(f=>{const lab=el('label',card,'field',f.label+' ');const inp=el('input',lab);inp.type='text';inp.inputMode='decimal';inp.placeholder='0.00';return inp})
    const out=el('div',card,'verdict')
    button(card,'Check',()=>{
      const ok=fields.map((f,i)=>{const v=Number(ins[i].value.replace('−','-'));return isFinite(v)&&ins[i].value.trim()!==''&&Math.abs(v-f.want)<.0051+1e-9})
      out.textContent=ok.every(Boolean)?'Correct.':'Not yet: '+fields.map((f,i)=>f.label+(ok[i]?' ✓':' ✗')).join(' · ')
      out.dataset.ok=String(ok.every(Boolean))
    })
    const sol=el('details',card);el('summary',sol,'','Show the working');el('p',sol,'',solution)
  }
  rebuild(false)
  // Hooks for the review captures (tools/shots-extra.mjs): where a block cell is on screen, and timing.
  const W=world as unknown as {cam:import('three').PerspectiveCamera,w:number,h:number,paint:()=>void}
  ;(window as unknown as {pg10:unknown}).pg10={
    screenOf:(id:string,i=0)=>{const info=world.info({id,index:i});void info;const b=(world as unknown as {blocks:Map<string,{spec:import('../../../engine/types.ts').Block,mesh:import('three').InstancedMesh}>}).blocks.get(id);if(!b)return null
      const {pos}=cell(b.spec,i);pos.add(b.mesh.position);pos.project(W.cam);return [(pos.x+1)*W.w/2,(1-pos.y)*W.h/2]},
    timePaint:()=>{const t=performance.now();for(let k=0;k<10;k++)W.paint();return (performance.now()-t)/10},
    state:s,
  }
})
void DIAL;void VAR
