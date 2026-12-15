import {mount,el,button,choose,slider} from '../../../engine/index.ts'
import {chapters,steps,overview,meta,zoneOf} from './study.ts'
import {questions} from './quiz.ts'
import {build,groups,HUE} from './scene.ts'
import {Draft} from './draft.ts'
import {lab,hooks,resetAgent,startRun,linRun,plannerResult,regressionResult,cspResult,runLabel,type Board} from './lab.ts'
import {defaults,strategyNames,theory,type Strategy} from './bandit.ts'
import {LOCS,LOC_NAMES,BITS,code,decode,show,type Goal} from './planner.ts'
import {DESSERTS,MENU,alphaOf} from './linucb.ts'
import './style.css'

const GOALS:{label:string,g:Goal}[]=[
  {label:'Sam has coffee {¬swc}',g:{SWC:false}},
  {label:'Mail collected {¬mw}',g:{MW:false}},
  {label:'Coffee and mail {¬swc, ¬mw}',g:{SWC:false,MW:false}},
  {label:'Mail delivered {¬mw, ¬rhm}',g:{MW:false,RHM:false}},
  {label:'Everything {¬swc, ¬mw, ¬rhm}',g:{SWC:false,MW:false,RHM:false}},
  {label:'Coffee in hand at the lab',g:{loc:2,RHC:true}},
  {label:'Sam served, coffee in hand {¬swc, rhc}',g:{SWC:false,RHC:true}},
]
const STRATS:Strategy[]=['greedy','eps','optimistic','ucb','gradient']
const f2=(v:number)=>v.toFixed(2),f3=(v:number)=>v.toFixed(3)
let skipEnter=false,entered=-1

// ───────────── State in the URL ─────────────
const state={encode:()=>'',restore:(_s:string)=>{}}
// '~' separates fields because decimals contain dots.
state.encode=()=>{
  const c=lab.cfg
  return [STRATS.indexOf(c.strategy),c.eps,+c.c.toFixed(4),c.q1,c.alpha,+c.testbed,+c.baseline,c.drift,c.means.join('_'),lab.agent.history.length,+lab.truth,lab.board,
    code(lab.start),GOALS.findIndex(x=>JSON.stringify(x.g)===JSON.stringify(lab.goal)),+lab.astar,+lab.domain.oneHand,+lab.domain.noCcw,lab.k,+lab.factored,
    lab.mu,lab.sigma,lab.round,lab.delta,+lab.clue,+lab.dessertTruth].join('~')
}
state.restore=(s:string)=>{
  const p=s.split('~');if(p.length<24)return
  const n=(i:number)=>Number(p[i])
  lab.cfg={...defaults,strategy:STRATS[n(0)]??'eps',eps:n(1),c:n(2),q1:n(3),alpha:n(4),testbed:!!n(5),baseline:!!n(6),drift:n(7),
    means:p[8].split('_').map(Number).filter(Number.isFinite)}
  if(!lab.cfg.means.length)lab.cfg.means=defaults.means.slice()
  if(Math.abs(lab.cfg.c-Math.SQRT2)<1e-3)lab.cfg.c=Math.SQRT2
  resetAgent();for(let i=0;i<Math.min(2000,n(9));i++)lab.agent.pull()
  lab.truth=!!n(10);lab.board=(p[11] as Board)||'live'
  lab.start=decode(n(12)&63);lab.goal={...(GOALS[n(13)]??GOALS[4]).g};lab.astar=!!n(14);lab.domain={oneHand:!!n(15),noCcw:!!n(16)}
  lab.k=n(17);lab.factored=!!n(18);lab.mu=n(19);lab.sigma=n(20)||1;lab.round=n(21)||250;lab.delta=n(22)||.1;lab.clue=!!n(23);lab.dessertTruth=!!n(24)
  if(lab.board==='live'&&!lab.runs.length&&!lab.running)startRun(2000,1000)
  skipEnter=true
  hooks.update()
}

let draft:Draft|undefined
const app=mount({title:'Sequential decision making',number:'05',
  home:location.protocol==='file:'&&location.pathname.includes('/review/')?'../../../offline/index.html':'../../index.html',
  chapters,questions,state,overview,
  theme:{accent:HUE,sky:'#F3EFE6',panel:'#FBF9F4',flow:HUE,family:HUE},
  legend:[[HUE,'Estimate, plan or flow'],['#77726A','True value (outline)'],['#E2452B','Loss or blocked']]},
({world,dock,refresh})=>{
  const root=dock.closest('main')!
  const brand=root.querySelector('.brand')
  if(brand?.lastChild)brand.lastChild.textContent='Unit 2'
  const d=draft=new Draft(world)
  build(world,d)
  // Zone labels fly to their zone.
  const stage=root.querySelector('.stage') as HTMLElement
  stage.addEventListener('click',e=>{
    const r=stage.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top
    const hit=d.zoneHits.find(z=>x>=z.x&&x<=z.x+z.w&&y>=z.y&&y<=z.y+z.h)
    if(hit){e.stopPropagation();world.frame({ids:hit.ids,direction:[.15,.45,1],padding:1.12})}
  },true)

  const box=el('div',dock,'labbox'),row1=el('div',box,'row'),row2=el('div',box,'row'),status=el('div',box,'feedback')
  status.setAttribute('aria-live','polite')
  let current=0,mirror:(()=>void)[]=[],describe=()=>''
  const update=()=>{build(world,d);refresh();mirror.forEach(f=>f());status.textContent=describe()}
  hooks.update=update
  let lastDraw=0
  const loop=(t:number)=>{
    const run=lab.running
    if(run&&!run.e.done){
      const t0=performance.now()
      // about four seconds for a full run, so the curves visibly build
      for(let k=0;k<4&&!run.e.done&&performance.now()-t0<14;k++)run.e.advance(1)
      if(run.e.done){lab.running=undefined;if(!lab.runs.includes(run))lab.runs.unshift(run)}
      if(t-lastDraw>90||run.e.done){lastDraw=t;update()}
    }
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)

  function set(apply:()=>void){apply();update()}
  function cfg(patch:Partial<typeof lab.cfg>,keepAgent=false){
    lab.cfg={...lab.cfg,...patch};if(!keepAgent)resetAgent()
    if(lab.board!=='live'&&lab.board!=='agent')lab.board='live'
    update()
  }
  function controls(i:number){
    current=i;row1.replaceChildren();row2.replaceChildren();mirror=[]
    const zone=zoneOf(i),title=steps[i].title
    const jump=(text:string,t:string)=>button(row1,text,()=>app.go(steps.findIndex(s=>s.title===t)))
    const flag=(host:HTMLElement,text:string,get:()=>boolean,apply:(v:boolean)=>void)=>{
      const b=button(host,text,()=>set(()=>apply(!get())),'flag')
      mirror.push(()=>b.setAttribute('aria-pressed',String(get())));return b
    }
    if(zone==='overview'){
      jump('Pull an arm','The incremental update');jump('Run 2000 agents','Two thousand agents');jump('Plan for Rob','Forward planning climbs the tower')
      jump('Faulty reward','Faulty reward functions');jump('Desserts','LinUCB: borrowing evidence')
      el('span',row2,'sentence','Click a numbered zone to fly there, or follow the tour along the dashed route.  ·  '+steps.length+' steps  ·  '+questions.length+' practice questions')
      describe=()=>''
    }else if(zone==='bandit'||zone==='gate'){
      const s=choose(row1,'Strategy',STRATS.map(k=>strategyNames[k]),STRATS.indexOf(lab.cfg.strategy),k=>{cfg({strategy:STRATS[k]});controls(current)})
      mirror.push(()=>s.selectedIndex=STRATS.indexOf(lab.cfg.strategy))
      const c=lab.cfg
      if(c.strategy==='eps')slider(row1,'ε',c.eps,0,.5,.01,v=>cfg({eps:v}),f2)
      if(c.strategy==='ucb')slider(row1,'c',+c.c.toFixed(2),0,3,.01,v=>cfg({c:Math.abs(v-1.41)<.006?Math.SQRT2:v}),v=>Math.abs(v-1.41)<.006?'√2':f2(v))
      if(c.strategy==='optimistic')slider(row1,'Q₁',c.q1,0,10,.5,v=>cfg({q1:v}),String)
      if(c.strategy==='gradient'){slider(row1,'α',c.alpha||.1,.025,.8,.025,v=>cfg({alpha:v}),f3);flag(row1,'Baseline',()=>lab.cfg.baseline,v=>{lab.cfg={...lab.cfg,baseline:v};resetAgent()})}
      if(c.strategy==='greedy'||c.strategy==='eps'){
        const a=choose(row1,'Step size',['1/n (sample average)','α = 0.1 (constant)'],c.alpha?1:0,k=>cfg({alpha:k?.1:0}))
        mirror.push(()=>a.selectedIndex=lab.cfg.alpha?1:0)
      }
      const env=choose(row1,'Arms',['Your arms (Bernoulli)','10-armed testbed (Gaussian)'],+c.testbed,k=>{cfg({testbed:!!k});controls(current)})
      mirror.push(()=>env.selectedIndex=+lab.cfg.testbed)
      flag(row1,'Drift',()=>!!lab.cfg.drift,v=>{lab.cfg={...lab.cfg,drift:v?.01:0};resetAgent()})
      flag(row1,'Reveal q*',()=>lab.truth,v=>lab.truth=v)
      button(row2,'Pull',()=>set(()=>{lab.agent.pull();if(lab.board!=='agent'&&lab.board!=='live')lab.board='live'}))
      button(row2,'×10',()=>set(()=>{for(let k=0;k<10;k++)lab.agent.pull()}))
      button(row2,'×100',()=>set(()=>{for(let k=0;k<100;k++)lab.agent.pull()}))
      button(row2,'New agent',()=>set(()=>{lab.seed++;resetAgent()}))
      button(row2,'Run 2000 agents',()=>{set(()=>startRun(2000,1000));world.frame({ids:[...groups.pier,...groups.boards],direction:[.05,.33,1],padding:1.04})},'primary')
      button(row2,'Clear runs',()=>set(()=>{lab.runs=[];lab.running=undefined}))
      if(!c.testbed)lab.cfg.means.forEach((m,a)=>{
        const sl=slider(row2,'q*'+(a+1),m,0,1,.01,v=>{const means=lab.cfg.means.slice();means[a]=v;cfg({means})},f2)
        sl.title='True mean of arm '+(a+1)
      })
      describe=()=>{
        const ag=lab.agent,last=ag.history.at(-1)
        const run=lab.running??lab.runs[0]
        const head=last?'Pull '+last.t+': arm '+(last.arm+1)+(last.forced?' (by hand)':last.explored?' (random, ε)':last.kind==='bound'?' (largest bound)':last.kind==='probability'?' (softmax draw)':' (greedy)')+
          ', R = '+(lab.cfg.testbed?f2(last.reward):last.reward)+'.  Q '+f3(last.before)+' + '+(lab.cfg.strategy==='optimistic'||lab.cfg.alpha?f2(last.step):'1/'+(last.nBefore+1))+' × ('+(lab.cfg.testbed?f2(last.reward):last.reward)+' − '+f3(last.before)+') = '+f3(last.after):'No pulls yet.'
        const r=run?'   ·   '+run.label+': step '+run.e.t+'/'+run.e.T+', reward '+f3(run.e.reward[Math.max(0,run.e.t-1)])+', regret '+run.e.regret[Math.max(0,run.e.t-1)].toFixed(1):''
        return head+r
      }
      if(lab.board==='fig22'||lab.board==='fig23'||lab.board==='fig24'||lab.board==='fig25'||lab.board==='fig26'||lab.board==='ex25')
        el('span',row2,'labnote','Boards: our rerun of '+({fig22:'Fig 2.2',fig23:'Fig 2.3',fig24:'Fig 2.4',fig25:'Fig 2.5',fig26:'Fig 2.6',ex25:'Exercise 2.5',live:'',agent:''})[lab.board]+'. Run agents to replace it.')
    }else if(zone==='plan'&&title==='Partial-order planning'){
      el('span',row1,'sentence','Example 6.18 is fixed: hover a card for the facts it needs and supplies, or an arc for its causal link.')
      describe=()=>'start: lab, Sam wants coffee, mail waiting · goal {¬swc, ¬mw} · forced order mc, pum, mc, puc, mc, dc'
    }else if(zone==='plan'){
      const loc=choose(row1,'Rob starts in',LOC_NAMES.map(n=>'Start: '+n),lab.start.loc,k=>set(()=>{lab.start={...lab.start,loc:k};lab.robAt=-1}))
      mirror.push(()=>loc.selectedIndex=lab.start.loc)
      for(const b of BITS)flag(row1,b.toLowerCase(),()=>lab.start[b],v=>{lab.start={...lab.start,[b]:v};lab.robAt=-1}).title='Initial value of '+b
      const g=choose(row1,'Goal',GOALS.map(x=>'Goal: '+x.label),Math.max(0,GOALS.findIndex(x=>JSON.stringify(x.g)===JSON.stringify(lab.goal))),k=>set(()=>{lab.goal={...GOALS[k].g};lab.robAt=-1}))
      mirror.push(()=>g.selectedIndex=Math.max(0,GOALS.findIndex(x=>JSON.stringify(x.g)===JSON.stringify(lab.goal))))
      flag(row2,'A* (Ex 6.10)',()=>lab.astar,v=>lab.astar=v)
      flag(row2,'One hand',()=>lab.domain.oneHand,v=>lab.domain={...lab.domain,oneHand:v}).title='Rob can carry coffee or mail, not both'
      flag(row2,'Clockwise only',()=>lab.domain.noCcw,v=>lab.domain={...lab.domain,noCcw:v})
      if(title==='Planning as a CSP'){
        const k=slider(row2,'Horizon k',lab.k,0,lab.factored?4:6,1,v=>set(()=>lab.k=v),String)
        mirror.push(()=>{k.value=String(lab.k);(k.previousElementSibling as HTMLOutputElement).value=String(lab.k)})
        flag(row2,'Factored actions',()=>lab.factored,v=>{lab.factored=v;lab.k=Math.min(lab.k,4)})
      }else{
        const p=plannerResult()
        const rob=slider(row2,'Rob at step',Math.max(0,lab.robAt),0,Math.max(1,p.plan?.length??0),1,v=>set(()=>lab.robAt=v),String)
        mirror.push(()=>{const n=plannerResult().plan?.length??0;rob.max=String(Math.max(1,n));rob.value=String(Math.max(0,lab.robAt))})
        const rv=slider(row2,'Search shown',Math.round(lab.reveal*100),0,100,1,v=>set(()=>lab.reveal=v/100),v=>v+'%')
        mirror.push(()=>rv.value=String(Math.round(lab.reveal*100)))
      }
      describe=()=>{
        if(title==='Planning as a CSP'){const c=cspResult();return 'k = '+lab.k+(lab.factored?' (factored stages)':'')+': '+c.solutions.length+' solution'+(c.solutions.length===1?'':'s')+(c.solutions[0]?'. First: '+c.solutions[0].join(', '):'. No plan of exactly this length.')}
        if(title==='Partial-order planning')return 'Example 6.18 · start: lab, Sam wants coffee, mail waiting · goal {¬swc, ¬mw} · linearisation mc, pum, mc, puc, mc, dc'
        const p=plannerResult(),r=regressionResult()
        return 'Forward '+(lab.astar?'A*':'breadth-first')+': '+(p.plan?p.plan.length+' actions, ':'no plan, ')+p.expanded+' states expanded'+
          '   ·   Regression: '+(r.plan?r.plan.length+' actions, '+r.expanded+' subgoals expanded':'no plan')+'   ·   goal '+show(lab.goal)+(p.plan?'   ·   '+p.plan.join(' → '):'')
      }
    }else if(zone==='rewards'){
      el('span',row1,'sentence',title==='Faulty reward functions'?'The race of slide 11: the dashed blue route is the goal that was meant; the red loop is what the points paid for.':'Slide 10: hover a block for the case it stands for, or the arrow for reward shaping.')
      describe=()=>''
    }else if(zone==='ctx'){
      if(title==='A clue changes the game')flag(row1,'Clue shown',()=>lab.clue,v=>lab.clue=v)
      else{
        const r=slider(row1,'Round',lab.round,1,250,1,v=>set(()=>lab.round=v),String)
        mirror.push(()=>{r.value=String(lab.round);(r.previousElementSibling as HTMLOutputElement).value=String(lab.round)})
        const ds=[.01,.05,.1,.2,.5]
        choose(row1,'δ',ds.map(x=>'δ = '+x+' (α = '+f3(alphaOf(x))+')'),ds.indexOf(lab.delta),k=>set(()=>lab.delta=ds[k]))
        button(row1,'New diners',()=>set(()=>lab.linSeed++))
        flag(row1,'Reveal truth',()=>lab.dessertTruth,v=>lab.dessertTruth=v)
      }
      describe=()=>{
        if(title==='A clue changes the game')return lab.clue?'With the clue: pick 2 in case A, 1 in case B → 0.5·20 + 0.5·90 = 55':'Without the clue: every action is worth 0.5·10 + 0.5·90 = 50 or 0.5·20 + 0.5·80 = 50'
        const run=linRun(),rec=run.log[Math.min(249,lab.round-1)]
        return 'Round '+lab.round+': served '+DESSERTS[rec.choice].name+', diner '+(rec.reward?'happy':'not happy')+'   ·   bounds '+MENU.map(i=>DESSERTS[i].name.split(' ').map(w=>w[0]).join('')+' '+f2(rec.bounds[i])).join(', ')+'   ·   peach crisp '+f2(rec.bounds[1*3+0])
      }
    }
    mirror.forEach(f=>f())
    status.textContent=describe()
  }
  for(const [i,s] of steps.entries()){
    const own=s.extra,m=meta.get(s.title)
    s.extra=h=>{
      if(entered!==i){entered=i;if(skipEnter)skipEnter=false;else m?.enter?.()}
      build(world,d);refresh()
      controls(i);own?.(h)
    }
  }
  hooks.go=i=>app.go(i)
  dock.closest('main')!.querySelector('.mode')?.addEventListener('click',()=>setTimeout(update,0))
  void LOCS;void runLabel;void theory
})
void app
