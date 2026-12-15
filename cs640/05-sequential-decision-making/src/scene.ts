// Builds the harbour from the lab state. Every height and number comes from a live computation
// (bandit.ts, planner.ts, linucb.ts) or from the Python reruns in data/.
import type {XYZ,Ref,Detail,World} from '../../../engine/index.ts'
import {Draft,type Part,type Tag,type Route} from './draft.ts'
import {lab,data,plannerResult,regressionResult,cspResult,popExample,linRun,type Run} from './lab.ts'
import {theory,softmax} from './bandit.ts'
import {LOCS,LOC_NAMES,BITS,decode,tuple,show,code,holds,actions} from './planner.ts'
import {DESSERTS,MENU,TEST,FEATURES,truth as dessertTruth,alphaOf,features} from './linucb.ts'

export const HUE='#2F6DA8'
const ERR='#E2452B'
export const SRC={sb:'Sutton & Barto ch. 2',pm:'Poole & Mackworth ch. 6'}
// Zone centres
export const PC:XYZ=[-22,0,-2]       // planning
export const CC:XYZ=[17.5,0,-2]      // contextual
const BZ=-15                        // scoreboard plane
const GZ=12                       // gate row
const RWX=-12,RTZ=-7.6,OZ=-10.8     // rewards zone (slides 10–11)

export const groups={
  gate:['agent','env','history'],
  rewards:['track','objectives'],
  pier:['arms','Q','Qcap','truth','bonus','count'],
  boards:['board-reward','board-optimal','board-regret','posts','marks-reward','marks-optimal','marks-regret'],
  plan:['loc-cs','loc-off','loc-lab','loc-mr','rob','tower'],
  reg:['subgoals'],csp:['csp','csp-act'],pop:['pop'],
  ctx:['dessert','dess-est','dess-cap','dess-bonus','dess-count','dess-truth'],
  clue:['caseA','caseB','blind'],
}
const f2=(v:number)=>Number.isFinite(v)?(Math.abs(v)<1e-9?0:v).toFixed(2):'∞'
const f3=(v:number)=>Number.isFinite(v)?v.toFixed(3):'∞'
const r=(id:string,index?:number):Ref=>({id,index})

export function build(world:World,d:Draft){
  const night=d.mode==='night'
  const C={hue:night?'#79A9DA':HUE,pale:night?'#2E4A66':'#CFE0F1',ink:night?'#ECE8DF':'#1C1B19',rest:night?'#262A30':'#FFFFFF',
    dim:night?'#9A968D':'#6B675F',err:ERR}
  const tags:Tag[]=[]
  const tag=(at:XYZ,text:string,group:string[],kind:Tag['kind']='tick',extra:Partial<Tag>={})=>tags.push({at,text,group,kind,...extra})
  function part(p:Omit<Part,'values'|'cols'|'size'|'color'|'quantity'|'tint'|'caption'>&{values?:number[]}){
    const colors=p.colors
    d.place({...p,values:p.values??[],cols:p.points.length,size:[1,1],color:C.hue,quantity:'custom',tint:i=>colors[i],caption:()=>''} as Part)
  }
  const box=(id:string,label:string,at:XYZ,size:XYZ,source:string,detail:(i:number)=>Detail,extra:Partial<Omit<Part,'values'>>={})=>
    part({id,label,at,points:[at],sizes:[size],colors:[C.rest],source,detail,shadow:true,priority:3,...extra})

  // ───────────── Gate: the agent–environment loop ─────────────
  const ag=lab.agent,k=ag.k,cfg=lab.cfg
  const grad=cfg.strategy==='gradient',probs=grad?softmax(ag.H,k):[]
  const shown=Array.from({length:k},(_,a)=>grad?probs[a]:ag.Q[a])
  const policy={greedy:'π: greedy',eps:'π: ε-greedy, ε = '+f2(cfg.eps),optimistic:'π: greedy from Q₁ = '+cfg.q1,
    ucb:'π: UCB, c = '+(Math.abs(cfg.c-Math.SQRT2)<1e-9?'√2':f2(cfg.c)),gradient:'π: softmax of H, α = '+(cfg.alpha||.1)}[cfg.strategy]
  const AX=-8.4,EX=8.4,ms=k>6?.48:.8,PW=k*ms+.9
  const mlo=cfg.testbed?-2.5:0,mhi=cfg.testbed?2.5:1
  const mh=(v:number)=>Math.max(.05,3.2*(Math.max(mlo,Math.min(mhi+.3*(mhi-mlo),v))-mlo)/(mhi-mlo))
  const mxs=Array.from({length:k},(_,a)=>(a-(k-1)/2)*ms)
  part({id:'agent',label:'Agent · '+policy,at:[AX,.25,GZ],source:'Slides 4–5',shadow:true,priority:3,quiet:true,
    points:[[AX,.25,GZ],...mxs.map((x,a)=>[AX+x,.5+mh(shown[a])/2,GZ] as XYZ)],
    sizes:[[PW,.5,2.2],...mxs.map((_,a)=>[ms*.6,mh(shown[a]),.6] as XYZ)],
    colors:[C.rest,...mxs.map(()=>C.hue)],
    detail:i=>i===0?{name:'Agent',value:ag.n+' pulls so far · '+policy,
      how:'Holds what it has learned, one '+(grad?'preference':'estimate')+' and one count per arm, and turns it into the next action: π(history) → action. With a sufficient state, π(state) → action.'}:
      {name:(grad?'π(':'Q(')+i+')',value:f3(shown[i-1]),how:'The agent’s current '+(grad?'probability of pulling arm ':'estimate for arm ')+i+', after N = '+ag.N[i-1]+' pulls of it. The same number tops pillar '+i+' on the pier.',inputs:[r('Q',i-1)]}})
  const hid=!lab.truth
  part({id:'env',label:'Environment · hidden arm means',at:[EX,.25,GZ],source:'Slides 3–9',shadow:true,priority:3,quiet:true,
    points:[[EX,.25,GZ],...mxs.map((x,a)=>(hid?[EX+x,.8,GZ]:[EX+x,.5+mh(ag.means[a])/2,GZ]) as XYZ)],
    sizes:[[PW,.5,2.2],...mxs.map((_,a)=>(hid?[ms*.66,.6,.66]:[ms*.6,mh(ag.means[a]),.6]) as XYZ)],
    colors:[C.rest,...mxs.map(()=>C.rest)],
    detail:i=>i===0?{name:'Environment',value:cfg.testbed?'10-armed testbed':k+' arms',
      how:'Answers each action with a reward (and, in general, a new state). It holds the true means q*; the agent never sees them. Unknown, random, possibly adversarial or drifting.'}:
      {name:'Arm '+i,value:hid?'q* hidden':'q* = '+f3(ag.means[i-1]),how:hid?'Switch on “Reveal q*” to open the crates.':'The true mean reward of arm '+i+'. '+(cfg.testbed?'Rewards ~ N(q*, 1).':'Reward 1 with probability q*.'),inputs:[r('truth',i-1)]}})
  tag([AX,3.45,GZ],'Agent',['agent'],'name')
  tag([EX,3.45,GZ],'Environment',['env'],'name')
  tag([AX,.1,GZ+1.75],policy,['agent'],'card')
  tag([EX,.1,GZ+1.75],hid?'hidden means q*':'means q* (revealed)',['env'],'card')
  if(k<=6)mxs.forEach((x,a)=>{
    tag([AX+x,.52,GZ+.78],f2(shown[a]),['agent'],'tick',{color:C.hue})
    tag([EX+x,.52,GZ+.78],hid?'?':f2(ag.means[a]),['env'],'tick')
  })
  const hist=ag.history.slice(-12)
  const hx=(i:number)=>-4.95+i*.9
  part({id:'history',label:'History · last 12 pulls',source:'Slide 4',at:[0,.3,GZ],priority:2,shadow:true,
    points:Array.from({length:12},(_,i)=>[hx(i),.3,GZ] as XYZ),sizes:Array.from({length:12},()=>[.74,.6,1] as XYZ),
    colors:Array.from({length:12},(_,i)=>hist[i]&&hist[i].reward>(cfg.testbed?0:.5)?C.hue:C.rest),
    detail:i=>{const p=hist[i];return p?{name:'Pull '+p.t,value:'arm '+(p.arm+1)+' → R = '+f2(p.reward),
      how:(p.forced?'Chosen by hand. ':p.explored?'Random branch (probability ε). ':p.kind==='bound'?'Largest upper bound. ':p.kind==='probability'?'Drawn from the softmax π. ':'Largest estimate (greedy). ')+'Q moved '+f3(p.before)+' → '+f3(p.after)+'. Blue cells: '+(cfg.testbed?'positive rewards.':'reward 1.'),
      inputs:[r('Q',p.arm)]}:{name:'Empty slot',value:'—',how:'Pull an arm to fill the history.'}}})
  hist.forEach((p,i)=>tag([hx(i),.02,GZ+.95],'a'+(p.arm+1),['history'],'tick'))
  tag([0,3.9,GZ-1.1],'action Aₜ',['agent','env'],'tag')
  tag([0,.9,GZ+2.4],'reward Rₜ (and next state)',['agent','env'],'tag')

  // ───────────── Where rewards come from (slides 10–11) ─────────────
  // Slide 10: an easy objective is already a number; an abstract goal has to be shaped into rewards.
  part({id:'objectives',label:'Where do rewards come from?',at:[RWX,.15,OZ],source:'Slide 10',shadow:true,priority:3,quiet:true,
    points:[[RWX-1.6,.15,OZ],[RWX-1.6,.55,OZ],[RWX-1.6,1.05,OZ],[RWX-1.6,1.55,OZ],[RWX+1.6,.15,OZ],[RWX+1.6,1,OZ]],
    sizes:[[2.5,.3,1.3],[2,.5,.95],[2,.5,.95],[2,.5,.95],[2.5,.3,1.3],[2,1.4,.95]],colors:Array(6).fill(C.rest),
    detail:i=>[{name:'Easy case',value:'a clear objective',how:'The objective is already a number to optimize.'},
      {name:'Dollars',value:'easy case',how:'Already a number: reward = dollars earned.'},{name:'Clicks',value:'easy case',how:'Already a number: reward = clicks.'},
      {name:'Engagement',value:'easy case',how:'Already a number to optimize.'},
      {name:'Hard case',value:'an abstract goal',how:'The goal has to be turned into rewards first. That general problem is reward shaping.'},
      {name:'Drive there safely',value:'hard case',how:'No single number says how safely you drove; the designer must shape rewards that stand in for it. The slide’s general answer: optimize for human satisfaction (Russell, 2022).'}][i]})
  ;['dollars','clicks','engagement'].forEach((t,j)=>tag([RWX-1.6,.55+j*.5,OZ+.5],t,['objectives'],'card'))
  tag([RWX+1.6,1,OZ+.5],'drive there safely',['objectives'],'card')
  tag([RWX-1.6,2.5,OZ],'Easy: a clear objective',['objectives'],'name')
  tag([RWX+1.6,2.5,OZ],'Hard: an abstract goal',['objectives'],'name')
  tag([RWX,2.95,OZ],'general answer: “optimize for human satisfaction” (Russell, 2022)',['objectives'],'tag',{color:C.hue})
  // Slide 11: the boat race of OpenAI's "Faulty reward functions" post (2016).
  const lag:XYZ=[RWX-1.3,.2,RTZ+.4],lr=1.05
  const onLoop=(deg:number,y:number):XYZ=>[lag[0]+lr*Math.cos(deg*Math.PI/180),y,lag[2]-lr*Math.sin(deg*Math.PI/180)]
  const tg=[90,210,330].map(a=>onLoop(a,.4))
  part({id:'track',label:'Faulty reward functions · OpenAI 2016',at:[RWX,.1,RTZ],source:'Slide 11',shadow:true,priority:3,quiet:true,
    points:[[RWX,.1,RTZ],[RWX+2.35,.8,RTZ-.45],[RWX+2.35,.8,RTZ+1.25],[RWX+2.35,1.45,RTZ+.4],...tg,onLoop(30,.35)],
    sizes:[[6.2,.2,4.4],[.16,1.2,.16],[.16,1.2,.16],[.16,.12,1.86],...tg.map(()=>[.36,.36,.36] as XYZ),[.75,.3,.38]],
    colors:[C.rest,C.rest,C.rest,C.rest,C.err,C.err,C.err,C.hue],
    detail:i=>i===0?{name:'A boat race',value:'the clip on slide 11',how:'OpenAI’s 2016 post “Faulty reward functions”, linked on the slide. The designer wanted the race finished; the reward counted points.'}:
      i<4?{name:'Finish',value:'the goal the designer meant',how:'Finishing the race was the point, but it was not what the reward counted.'}:
      i<7?{name:'Target',value:'points',how:'Hitting it scores points, and it comes back, so circling past it again pays again.'}:
      {name:'The agent’s boat',value:'circles for points',how:'It optimizes the reward it was given, not the goal that was meant.'}})
  d.uncurve('rw-')
  d.curve({id:'rw-loop',points:Array.from({length:49},(_,j)=>onLoop(j*7.5,.22)),color:C.err,width:2.2,group:'track'})
  d.curve({id:'rw-route',points:[[RWX-2.8,.22,RTZ+1.7],[RWX+.6,.22,RTZ+1.7],[RWX+1.7,.22,RTZ+.4],[RWX+2.9,.22,RTZ+.4]],color:C.hue,width:2,dashed:true,group:'track'})
  tag([RWX+2.35,1.85,RTZ+.4],'finish',['track'],'tag')
  tag([lag[0],.3,lag[2]+lr+.45],'learned: circle the targets for points',['track'],'tick',{color:C.err})
  tag([RWX+.2,.3,RTZ+2.05],'meant: finish the race',['track'],'tick',{color:C.hue})
  tag([RWX-.2,.3,RTZ-2.6],'Faulty reward functions',['track'],'name')
  for(const id of [...d.a.links.keys()].filter(x=>x==='shaping'))world.remove(id)
  world.path({id:'shaping',from:r('objectives',5),to:r('track',0),via:[[RWX+1.6,1.7,OZ+1.9]],color:C.hue,strength:.7,label:'Reward shaping',
    detail:()=>({name:'Reward shaping',value:'slide 10',how:'Turning an abstract goal into rewards. Slide 11 shows how easily it goes wrong.'})})

  // ───────────── Pier: the k-armed bandit ─────────────
  const lo=cfg.testbed?-2.5:0,hi=cfg.testbed?2.5:1,H=13,BASE=.55
  const Y=(v:number)=>BASE+H*(Math.max(lo,Math.min(hi+.3*(hi-lo),v))-lo)/(hi-lo)
  const sp=k>6?2.1:3.6,w=k>6?1.3:2.3,xs=Array.from({length:k},(_,a)=>(a-(k-1)/2)*sp)
  const lastArm=ag.history.at(-1)?.arm
  const armDetail=(a:number):Detail=>({name:'Arm '+(a+1),value:(lab.truth?'q*('+(a+1)+') = '+f3(ag.means[a])+' · ':'')+'N = '+ag.N[a]+', Q = '+f3(ag.Q[a]),
    how:(lab.truth?'True value, hidden from the agent. ':'The true value q* is hidden; switch on “Reveal q*” to see it. ')+(cfg.testbed?'Rewards ~ N(q*, 1).':'Rewards are 1 with probability q*, else 0, so they lie in [0, 1].'),
    inputs:ag.history.map((p,i)=>({p,i})).filter(x=>x.p.arm===a).slice(-12).map(x=>r('history',x.i-(ag.history.length-Math.min(12,ag.history.length)))).filter(x=>x.index!>=0)})
  part({id:'arms',label:k+' arms',at:[0,.27,0],source:'Slides 13–14 · '+SRC.sb+' §2.1',shadow:true,priority:5,
    points:xs.map(x=>[x,.27,0] as XYZ),sizes:xs.map(()=>[sp*.86,.54,2.3] as XYZ),colors:xs.map(()=>C.rest),detail:armDetail})
  part({id:'Q',label:grad?'Action probabilities πₜ(a)':'Estimates Qₜ(a)',at:[0,Y(.5),0],source:SRC.sb+(grad?' §2.8':' §2.2'),priority:6,
    points:xs.map((x,a)=>[x,(BASE+Y(shown[a]))/2,0] as XYZ),sizes:xs.map((_,a)=>[w,Math.max(.02,Y(shown[a])-BASE),w] as XYZ),
    colors:xs.map(()=>C.rest),values:shown,
    detail:a=>grad?{name:'π('+(a+1)+')',value:f3(probs[a]),how:'Softmax of preferences: e^{H('+(a+1)+')}/Σ e^{H}. H = '+f3(ag.H[a])+'. Preferences carry no reward units.'}:
      {name:'Q('+(a+1)+')',value:f3(ag.Q[a]),how:ag.N[a]?'Average of the '+ag.N[a]+' rewards from this arm'+(cfg.alpha?' (constant α = '+cfg.alpha+': recent rewards weigh more)':'')+', updated incrementally: Q ← Q + (R − Q)/N.':'Not tried yet: initial value '+f2(ag.Q[a])+'.',
      inputs:armDetail(a).inputs}})
  part({id:'Qcap',label:'Estimate',at:[0,Y(.5),0],source:SRC.sb,quiet:true,
    points:xs.map((x,a)=>[x,Y(shown[a])+.07,0] as XYZ),sizes:xs.map(()=>[w+.08,.14,w+.08] as XYZ),
    colors:xs.map(()=>C.hue),detail:a=>world.info({id:'Q',index:a})??{name:'',value:'',how:''}})
  part({id:'truth',label:'True values q*(a)',at:[0,Y(.5),0],source:'Hidden from the agent',quiet:!lab.truth,priority:4,
    points:xs.map((x,a)=>[x,Y(ag.means[a]),0] as XYZ),sizes:xs.map(()=>lab.truth?[w+.5,.05,w+.5] as XYZ:[.001,.001,.001] as XYZ),
    colors:xs.map(()=>C.rest),detail:a=>({name:'q*('+(a+1)+')',value:f3(ag.means[a]),how:'E[R | A = '+(a+1)+']: the value the estimate is chasing. Ink outline on the pillar.'})})
  d.uncurve('qs-')
  if(lab.truth)xs.forEach((x,a)=>{const y=Y(ag.means[a])+.03,h=(w+.5)/2
    d.curve({id:'qs-'+a,points:[[x-h,y,h],[x+h,y,h],[x+h,y,-h],[x-h,y,-h],[x-h,y,h]],color:C.ink,width:1.6,group:'truth'})})
  const ucb=cfg.strategy==='ucb'
  const bonus=xs.map((_,a)=>ucb?ag.bonus(a):0)
  part({id:'bonus',label:'Exploration bonus',at:[0,Y(.8),0],source:'Slide 23 · '+SRC.sb+' §2.7',quiet:!ucb,priority:5,
    points:xs.map((x,a)=>{const y0=Y(ag.Q[a]),y1=Y(ag.Q[a]+Math.min(bonus[a],9));return [x,(y0+y1)/2+.14,0] as XYZ}),
    sizes:xs.map((_,a)=>ucb?[.34,Math.max(.02,Y(ag.Q[a]+Math.min(bonus[a],9))-Y(ag.Q[a])),.34] as XYZ:[.001,.001,.001] as XYZ),
    colors:xs.map(()=>C.hue),detail:a=>({name:'c·√(ln n / N('+(a+1)+'))',value:f3(bonus[a]),
      how:'n = '+ag.n+' pulls so far, N('+(a+1)+') = '+ag.N[a]+', c = '+f3(cfg.c)+'. Upper bound = '+f3(ag.Q[a]+bonus[a])+'. Shrinks when this arm is pulled; grows slowly while others are.'})})
  const maxN=Math.max(1,...ag.N)
  part({id:'count',label:'Pulls N(a)',at:[0,.06,2.4],source:SRC.sb+' §2.2',quiet:true,
    points:xs.map((x,a)=>{const L=3.2*ag.N[a]/maxN;return [x,.06,1.2+L/2] as XYZ}),sizes:xs.map((_,a)=>[w*.7,.12,Math.max(.001,3.2*ag.N[a]/maxN)] as XYZ),
    colors:xs.map(()=>C.hue),detail:a=>({name:'N('+(a+1)+')',value:String(ag.N[a]),how:'Times arm '+(a+1)+' was pulled. Strip length is relative to the most-pulled arm.'})})
  xs.forEach((x,a)=>{
    tag([x,.3,1.35],'arm '+(a+1),[...groups.pier],'tick')
    tag([x,Y(shown[a])+.55,0],f2(shown[a]),['Q'],'tag')
    if(ucb&&Number.isFinite(bonus[a]))tag([x,Y(ag.Q[a]+Math.min(bonus[a],9))+.45,0],'+'+f2(bonus[a]),['bonus'],'tick',{color:C.hue})
  })
  for(const v of cfg.testbed?[-2,0,2]:[0,.5,1])tag([xs[0]-sp*.75,Y(v),0],(cfg.testbed?'':'')+v,[...groups.pier],'tick',{align:'right'})

  // ───────────── Scoreboard: thousands of agents ─────────────
  boards(world,d,C,tags)

  // ───────────── Planning: Rob's ring ─────────────
  const plan=plannerResult(),reg=regressionResult()
  const corner:[number,number][]=[[-1,-1],[1,-1],[1,1],[-1,1]]          // cs, off, lab, mr: clockwise seen from above
  const R=4.4
  const robState=lab.robAt<0||!plan.plan?lab.start:decode(plan.states[Math.min(lab.robAt,plan.states.length-1)])
  // Each room holds what Poole and Mackworth put there: coffee in the shop, Sam in the office, mail in the mail room.
  LOCS.forEach((l,i)=>{
    const [sx,sz]=corner[i],cx=PC[0]+sx*R,cz=PC[2]+sz*R
    const S=i===2?1.9:2.9,ox=sx*.45,oz=sz*.45          // items sit toward the outside, away from the tower
    type Item={at:XYZ,size:XYZ,name:string,value:string,how:string}
    const items:Item[]=[]
    if(i===0){
      items.push({at:[cx+ox,.75,cz+oz],size:[2.1,.9,.85],name:'Coffee counter',value:'coffee is always here',how:'puc (pick up coffee) is possible only here, and only when Rob has no coffee: precondition {cs, ¬rhc}.'})
      items.push({at:[cx+ox-.5,1.45,cz+oz],size:[.42,.5,.42],name:'Coffee',value:'for Sam',how:'Picked up with puc, delivered with dc in Sam’s office.'})
      items.push({at:[cx+ox+.4,1.45,cz+oz],size:[.42,.5,.42],name:'Coffee',value:'for Sam',how:'Picked up with puc, delivered with dc in Sam’s office.'})
    }else if(i===1){
      items.push({at:[cx+ox-.2*sx,.7,cz+oz+.25*sz],size:[1.8,.8,.9],name:'Sam’s desk',value:'',how:'Coffee is delivered here: dc has precondition {off, rhc}.'})
      items.push({at:[cx+ox+.5*sx,1.25,cz+oz-.6*sz],size:[.7,1.9,.7],name:'Sam',value:robState.SWC?'wants coffee (swc)':'does not want coffee (¬swc)',how:'SWC is true until Rob delivers coffee here. Delivering makes ¬swc whether or not Sam wanted it.'})
    }else if(i===3){
      items.push({at:[cx+ox,.7,cz+oz],size:[1.8,.8,.9],name:'Mail shelf',value:robState.MW?'mail waiting (mw)':'no mail waiting (¬mw)',how:'pum (pick up mail) needs {mr, mw}; it makes rhm and ¬mw.'})
      if(robState.MW)[0,1].forEach(j=>items.push({at:[cx+ox+(j-.5)*.55,1.17+j*.14,cz+oz],size:[.9,.12,.65],name:'Mail',value:'waiting',how:'Waiting to be picked up with pum and delivered with dm in Sam’s office.'}))
    }
    const slab:Item={at:[cx,.15,cz],size:[S,.3,S],name:LOC_NAMES[i][0].toUpperCase()+LOC_NAMES[i].slice(1)+' ('+l+')',value:'RLoc = '+l,
      how:'Clockwise: '+l+' → '+LOCS[(i+1)%4]+'. Counterclockwise: '+l+' → '+LOCS[(i+3)%4]+'.'+(i===0?' Coffee is picked up here.':i===1?' Sam’s office: deliveries happen here.':i===3?' Mail waits here.':' Nothing to pick up or deliver here.')}
    const all=[slab,...items]
    part({id:'loc-'+l,label:LOC_NAMES[i],at:[cx,.15,cz],source:SRC.pm+' Fig 6.1',shadow:true,priority:2,quiet:true,
      points:all.map(x=>x.at),sizes:all.map(x=>x.size),colors:all.map(()=>C.rest),detail:j=>({name:all[j].name,value:all[j].value,how:all[j].how})})
    tag([cx,.32,cz+S/2+.5],LOC_NAMES[i][0].toUpperCase()+LOC_NAMES[i].slice(1),['loc-'+l],'name')
    if(i===1)tag([cx+ox+.5*sx,2.5,cz+oz-.6*sz],robState.SWC?'Sam · wants coffee':'Sam · served',['loc-'+l],'tick')
    if(i===3)tag([cx+ox,1.75,cz+oz+.1],robState.MW?'mail waiting':'no mail',['loc-'+l],'tick')
    if(i===0)tag([cx+ox,2,cz+oz],'coffee',['loc-'+l],'tick')
  })
  const tower=Array.from({length:64},(_,c)=>c)
  const order=plan.order.slice(0,Math.round(lab.reveal*plan.order.length))
  const lit=new Set(order),onPlan=new Set(lab.reveal>=1?plan.states:[])
  const TY=(storey:number)=>.75+storey*.74
  const cellAt=(c:number):XYZ=>{const s=decode(c),[sx,sz]=corner[s.loc];return [PC[0]+sx*.66,TY(c&15),PC[2]+sz*.66]}
  const startC=code(lab.start)
  part({id:'tower',label:'State space · 64 states',at:[PC[0],TY(8),PC[2]],source:SRC.pm+' §6.1.1',priority:6,shadow:true,
    points:tower.map(cellAt),sizes:tower.map(()=>[1.24,.62,1.24] as XYZ),
    colors:tower.map(c=>c===startC?C.ink:onPlan.has(c)?C.hue:lit.has(c)?C.pale:C.rest),values:tower.map(c=>plan.depth.get(c)??-1),
    detail:c=>{const s=decode(c),dep=plan.depth.get(c),acts=actions(lab.domain).filter(a=>holds(a.pre,s))
      return {name:tuple(s),value:c===startC?'start':holds(lab.goal,s)?'satisfies the goal':dep===undefined?'not reached':'reached at depth '+dep,
        how:'Storey '+(c&15)+' = bits RHC SWC MW RHM; the face looks toward '+LOCS[s.loc]+'. Legal actions here: '+acts.map(a=>a.name).join(', ')+'.',
        inputs:plan.parent.has(c)?[r('tower',plan.parent.get(c)!)]:[]}}})
  for(let i=0;i<16;i+=5)tag([PC[0]+1.6,TY(i),PC[2]+1.6],(i>>3&1)+''+(i>>2&1)+(i>>1&1)+(i&1),['tower'],'tick',{align:'left'})
  tag([PC[0]+1.6,TY(15)+.6,PC[2]+1.6],'RHC SWC MW RHM',['tower'],'tick',{align:'left'})
  // Rob, carrying what the state says he carries
  {const [sx,sz]=corner[robState.loc],bx=PC[0]+sx*(R-2.15),bz=PC[2]+sz*(R-2.15)
   const pts:XYZ[]=[[bx,.45,bz]],szs:XYZ[]=[[.9,.9,.9]],cols=[C.hue],info:Detail[]=[{name:'Rob',value:tuple(robState),how:'The delivery robot. Plan: '+(plan.plan?plan.plan.join(' → '):'none')+'.'}]
   if(robState.RHC){pts.push([bx-.2,1.1,bz]);szs.push([.28,.4,.28]);cols.push(C.rest);info.push({name:'Coffee',value:'rhc',how:'Rob has coffee: delivered with dc in Sam’s office.'})}
   if(robState.RHM){pts.push([bx+.2,.96,bz]);szs.push([.55,.1,.45]);cols.push(C.rest);info.push({name:'Mail',value:'rhm',how:'Rob has mail: delivered with dm in Sam’s office.'})}
   part({id:'rob',label:'Rob',at:[bx,.45,bz],source:SRC.pm+' Ex. 6.1',shadow:true,priority:1,quiet:true,points:pts,sizes:szs,colors:cols,detail:j=>info[j]})
   tag([bx,1.75,bz],'Rob'+(robState.RHC?' · coffee':'')+(robState.RHM?' · mail':''),['rob'],'tag',{color:C.hue})}
  // plan route through the tower
  for(const id of [...d.a.links.keys()].filter(x=>x.startsWith('plan-')))world.remove(id)
  if(lab.reveal>=1&&plan.plan)plan.plan.forEach((a,i)=>world.path({id:'plan-'+i,from:r('tower',plan.states[i]),to:r('tower',plan.states[i+1]),label:'Plan step '+(i+1),
    color:C.hue,strength:.9,detail:()=>({name:'Step '+(i+1)+': '+a,value:tuple(decode(plan.states[i+1])),how:'From '+tuple(decode(plan.states[i]))+'.'})}))
  for(const id of [...d.a.links.keys()].filter(x=>x.startsWith('ring-')))world.remove(id)
  LOCS.forEach((l,i)=>{
    const j=(i+1)%4,[ax,az]=corner[i],[bx,bz]=corner[j]
    world.path({id:'ring-'+i,from:r('loc-'+l),to:r('loc-'+LOCS[j]),via:[[PC[0]+(ax+bx)/2*R*1.08,.9,PC[2]+(az+bz)/2*R*1.08]],color:C.hue,strength:.5,flow:true})
  })
  // Regression column: subgoals hanging from the goal
  const sg=reg.subgoals,RXr=PC[0]-7.6
  part({id:'subgoals',label:'Regression · subgoals',at:[RXr,6,PC[2]],source:SRC.pm+' §6.3',priority:5,shadow:false,
    points:sg.map((_,i)=>[RXr,10.6-i*1.45,PC[2]] as XYZ),sizes:sg.map(()=>[3.9,.46,1.7] as XYZ),
    colors:sg.map((g,i)=>i===sg.length-1&&reg.plan?C.hue:C.rest),
    detail:i=>({name:i?'Subgoal '+i:'Goal',value:show(sg[i]),how:i?'Must hold just before “'+reg.plan![reg.plan!.length-i]+'” so that the level above holds after it: pre(a) ∪ (g − eff(a)).'+(i===sg.length-1?' Already true in the initial state: stop.':''):'The planning goal: the root of the regression search.',
      inputs:i?[r('subgoals',i-1)]:[]})})
  part({id:'mast',label:'Regression mast',at:[RXr,5.6,PC[2]-1.05],quiet:true,source:SRC.pm+' §6.3',shadow:true,
    points:[[RXr,5.6,PC[2]-1.05]],sizes:[[.36,11.2,.36]],colors:[C.rest],detail:()=>({name:'Regression search',value:sg.length-1+' regressions',how:'The goal hangs at the top; each card below is the subgoal before one more action, read top to bottom backwards in time.'})})
  sg.forEach((g,i)=>{
    tag([RXr,10.6-i*1.45+.05,PC[2]+1.05],show(g),['subgoals'],'card')
    if(i&&reg.plan)tag([RXr+2.25,10.6-(i-.5)*1.45,PC[2]],'↑ '+reg.plan[reg.plan.length-i],['subgoals'],'tick',{align:'left',color:C.hue})
  })
  // CSP ladder in front of the ring
  const csp=cspResult(),sol=csp.solutions[0],CZ=PC[2]+9.4,cx0=PC[0]-7.2
  const feats=['RLoc',...BITS]
  const states:Record<string,unknown>[]=[]
  if(sol&&!lab.factored){let s={...lab.start};states.push(s);for(const a of sol){const act=actions(lab.domain).find(x=>x.name===a)!;s={...s,...act.eff};states.push(s)}}
  const kk=lab.k
  const cols=Array.from({length:kk+1},(_,t)=>t)
  const cspPts:XYZ[]=[],cspSz:XYZ[]=[],cspCol:string[]=[],cspInfo:Detail[]=[]
  cols.forEach(t=>feats.forEach((f,j)=>{
    cspPts.push([cx0+t*2.1,.32+j*.62,CZ]);cspSz.push([1.3,.5,1]);
    const v=states[t]?(f==='RLoc'?LOCS[(states[t] as {loc:number}).loc]:(states[t] as Record<string,boolean>)[f]?'true':'false'):'?'
    const fixed=(t===0)||(t===kk&&(f==='RLoc'?lab.goal.loc!==undefined:(lab.goal as Record<string,unknown>)[f]!==undefined))
    cspCol.push(fixed?C.pale:C.rest)
    cspInfo.push({name:f+'_'+t,value:v,how:t===0?'Initial-state constraint fixes this variable.':t===kk&&fixed?'Goal constraint on the final state.':'Linked to the action variables by precondition, effect and frame constraints.'})
  }))
  part({id:'csp',label:'CSP · horizon k = '+kk,at:[cx0+kk*1.05,1.5,CZ],source:SRC.pm+' §6.4',priority:4,shadow:true,
    points:cspPts,sizes:cspSz,colors:cspCol,detail:i=>cspInfo[i]})
  part({id:'csp-act',label:'Action variables',at:[cx0+kk*1.05,1.6,CZ],source:SRC.pm+' §6.4',quiet:true,
    points:Array.from({length:Math.max(1,kk)},(_,t)=>[cx0+t*2.1+1.05,1.6,CZ] as XYZ),sizes:Array.from({length:Math.max(1,kk)},()=>kk?[.62,.62,.62] as XYZ:[.001,.001,.001] as XYZ),
    colors:Array.from({length:Math.max(1,kk)},()=>sol?C.hue:C.rest),
    detail:t=>({name:'Action_'+t,value:sol?sol[t]:'no consistent value',how:sol?'Takes the state at time '+t+' to time '+(t+1)+'.':'With k = '+kk+' no assignment satisfies every constraint.'})})
  cols.forEach(t=>{
    feats.forEach((f,j)=>{const s=states[t] as Record<string,unknown>|undefined
      const g=lab.goal as Record<string,unknown>,known=t===0?lab.start as unknown as Record<string,unknown>:t===kk?{...(g.loc!==undefined?{loc:g.loc}:{}),...g}:undefined
      const src=s??known,key=f==='RLoc'?'loc':f
      const text=src&&src[key]!==undefined?(f==='RLoc'?LOCS[src.loc as number]:(src[f]?'':'¬')+f.toLowerCase()):'?'
      tag([cx0+t*2.1,.32+j*.62,CZ+.55],text,['csp'],'tick',{color:s?undefined:C.dim})})
    if(t<kk)tag([cx0+t*2.1+1.05,2.25,CZ],sol?sol[t]:'Action'+'₀₁₂₃₄₅'[t]+' ?',['csp','csp-act'],'tick',{color:sol?C.hue:C.dim})
    tag([cx0+t*2.1,-.1,CZ+.6],'t='+t,['csp'],'tick')
  })
  feats.forEach((f,j)=>tag([cx0-.85,.32+j*.62,CZ+.5],f,['csp'],'tick',{align:'right',color:C.dim}))
  if(!sol)tag([cx0+kk*1.05,3.6,CZ],'no plan with k = '+kk,['csp','csp-act'],'tag',{color:C.err})
  // Partial-order plan (Example 6.18)
  const pop=popExample(),PZ=PC[2]-11.6,px0=PC[0]-10,PS=2.2
  part({id:'pop',label:'Partial-order plan · Ex 6.18',at:[PC[0],.25,PZ],source:SRC.pm+' §6.5',priority:4,shadow:true,
    points:pop.steps.map((_,i)=>[px0+i*PS,.25,PZ] as XYZ),sizes:pop.steps.map(()=>[1.9,.5,1.3] as XYZ),
    colors:pop.steps.map((s,i)=>i===0||i===pop.steps.length-1?C.pale:C.rest),
    detail:i=>{const ins=pop.links.filter(l=>l.to===i),outs=pop.links.filter(l=>l.from===i)
      return {name:pop.steps[i],value:i===0?'achieves the initial facts':i===pop.steps.length-1?'requires the goal ¬swc, ¬mw':'action instance',
        how:(ins.length?'Needs '+ins.map(l=>l.atom+' from '+pop.steps[l.from]).join('; ')+'. ':'')+(outs.length?'Supplies '+outs.map(l=>l.atom+' to '+pop.steps[l.to]).join('; ')+'.':''),
        inputs:ins.map(l=>r('pop',l.from))}}})
  pop.steps.forEach((s,i)=>tag([px0+i*PS,.6,PZ+.85],s,['pop'],'card'))
  for(const id of [...d.a.links.keys()].filter(x=>x.startsWith('cl-')))world.remove(id)
  pop.links.filter(l=>l.to-l.from>1||l.atom.startsWith('¬sw')||l.atom==='mw').forEach((l,i)=>{
    const a=px0+l.from*PS,b=px0+l.to*PS,hgt=.9+.5*(l.to-l.from)
    tags.push({at:[(a+b)/2,hgt*.78+.3,PZ-.2],text:l.atom,group:['pop'],kind:'tag',color:C.hue})
    world.path({id:'cl-'+i,from:r('pop',l.from),to:r('pop',l.to),via:[[(a+b)/2,hgt,PZ-.2]],color:C.hue,strength:.55,label:'Causal link',
      detail:()=>({name:'⟨'+pop.steps[l.from]+', '+l.atom+', '+pop.steps[l.to]+'⟩',value:'protected',how:'Any action that makes '+l.atom+' false must come before '+pop.steps[l.from]+' or after '+pop.steps[l.to]+'.'})})
  })

  // ───────────── Contextual deck ─────────────
  const lin=linRun(),round=Math.max(0,Math.min(249,Math.round(lab.round)-1)),rec=lin.log[round],HC=4.6
  const YC=(v:number)=>.5+HC*Math.max(-.2,Math.min(2.6,v))
  const dpos=(i:number):XYZ=>{const dd=DESSERTS[i];return [CC[0]+(dd.prep-1)*2.9,0,CC[2]+(dd.fruit-.5)*3.2]}
  const counts=Array(6).fill(0);for(let t=0;t<=round;t++)counts[lin.log[t].choice]++
  const all=DESSERTS.map((_,i)=>i)
  part({id:'dessert',label:'Desserts · fruit × preparation',at:[CC[0],.25,CC[2]],source:'Slides 29–32',shadow:true,priority:5,
    points:all.map(i=>{const p=dpos(i);return [p[0],.25,p[2]] as XYZ}),sizes:all.map(()=>[2.5,.5,2.7] as XYZ),colors:all.map(()=>C.rest),
    detail:i=>({name:DESSERTS[i].name,value:MENU.includes(i)?'served '+counts[i]+' times in '+(round+1)+' rounds':i===TEST?'never served (slide 32’s test)':'not on the menu',
      how:'Feature vector z = ['+features(i).join(', ')+'] over ('+FEATURES.join(', ')+').'})})
  part({id:'dess-est',label:'Estimates zᵀθ̂',at:[CC[0],2,CC[2]],source:'Slide 30',priority:6,
    points:all.map(i=>{const p=dpos(i);return [p[0],(.5+YC(rec.estimates[i]))/2,p[2]] as XYZ}),
    sizes:all.map(i=>[1.45,Math.max(.02,YC(rec.estimates[i])-.5),1.45] as XYZ),colors:all.map(()=>C.rest),values:rec.estimates,
    detail:i=>({name:'zᵀθ̂ · '+DESSERTS[i].name,value:f3(rec.estimates[i]),how:'Ridge regression on the '+(round)+' rows served so far, θ̂ = (DᵀD + I)⁻¹Dᵀy. '+(i===TEST||!MENU.includes(i)?'Never served: the estimate comes entirely from shared features.':''),
      inputs:[r('dessert',i)]})})
  part({id:'dess-cap',label:'Estimate',quiet:true,at:[CC[0],2,CC[2]],source:'Slide 30',
    points:all.map(i=>{const p=dpos(i);return [p[0],YC(rec.estimates[i])+.07,p[2]] as XYZ}),sizes:all.map(()=>[1.53,.14,1.53] as XYZ),colors:all.map(()=>C.hue),
    detail:i=>({name:DESSERTS[i].name,value:f3(rec.estimates[i]),how:'Top of the estimate pillar.'})})
  part({id:'dess-bonus',label:'Width α·√(zᵀ(DᵀD+I)⁻¹z)',at:[CC[0],6,CC[2]],source:'Slide 30',priority:5,
    points:all.map(i=>{const p=dpos(i),y0=YC(rec.estimates[i]),y1=YC(rec.bounds[i]);return [p[0],(y0+y1)/2+.14,p[2]] as XYZ}),
    sizes:all.map(i=>[.34,Math.max(.02,YC(rec.bounds[i])-YC(rec.estimates[i])),.34] as XYZ),colors:all.map(()=>C.hue),
    detail:i=>({name:'Bound · '+DESSERTS[i].name,value:f3(rec.bounds[i]),how:'zᵀθ̂ '+f3(rec.estimates[i])+' + width '+f3(rec.widths[i])+' with α = 1 + √(ln(2/δ)/2) = '+f3(alphaOf(lab.delta))+' (δ = '+lab.delta+'). '+(MENU.includes(i)?(i===rec.choice?'Largest bound on the menu: served this round.':'On the menu.'):'Not on the menu; its width still shrinks because its features are shared.')})})
  part({id:'dess-truth',label:'True chance of a happy diner',at:[CC[0],2,CC[2]],source:'Illustrative coefficients',quiet:!lab.dessertTruth,
    points:all.map(i=>{const p=dpos(i);return [p[0],YC(dessertTruth(i)),p[2]] as XYZ}),sizes:all.map(()=>lab.dessertTruth?[2,.05,2] as XYZ:[.001,.001,.001] as XYZ),colors:all.map(()=>C.rest),
    detail:i=>({name:DESSERTS[i].name,value:f3(dessertTruth(i)),how:'zᵀθ with illustrative θ = apple .30, peach .45, crisp .35, strudel .15, pie .25 (not from the slides).'})})
  d.uncurve('dt-')
  if(lab.dessertTruth)all.forEach(i=>{const p=dpos(i),y=YC(dessertTruth(i))+.03,h=1
    d.curve({id:'dt-'+i,points:[[p[0]-h,y,p[2]+h],[p[0]+h,y,p[2]+h],[p[0]+h,y,p[2]-h],[p[0]-h,y,p[2]-h],[p[0]-h,y,p[2]+h]],color:C.ink,width:1.6,group:'dess-truth'})})
  const dMax=Math.max(1,...counts)
  part({id:'dess-count',label:'Times served',quiet:true,at:[CC[0],.06,CC[2]+4],source:'Slide 31',
    points:all.map(i=>{const p=dpos(i),L=1.25*counts[i]/dMax;return [p[0]-.95,.56,p[2]-1.2+L/2] as XYZ}),sizes:all.map(i=>[.3,.08,Math.max(.001,1.25*counts[i]/dMax)] as XYZ),colors:all.map(()=>C.hue),
    detail:i=>({name:DESSERTS[i].name,value:counts[i]+' servings',how:'Rounds 1–'+(round+1)+'.'})})
  all.forEach(i=>{const p=dpos(i)
    tag([p[0],YC(rec.bounds[i])+.5,p[2]],DESSERTS[i].name+' '+f2(rec.bounds[i]),[...groups.ctx],'tick',{color:MENU.includes(i)?C.ink:C.hue})})
  tag([CC[0]+5.6,.4,CC[2]-1.6],'apple',[...groups.ctx],'tag',{align:'left'})
  tag([CC[0]+5.6,.4,CC[2]+1.6],'peach',[...groups.ctx],'tag',{align:'left'})
  // Exercise 2.10: two cases, with and without the clue
  const CZ2=CC[2]+8.2,cases=[[10,20],[90,80]],blind=[50,50]
  const tray=(id:string,label:string,x:number,v:number[],how:string,pick=-1)=>part({id,label,at:[x,.2,CZ2],source:SRC.sb+' Ex 2.10',shadow:true,priority:3,quiet:true,
    points:[[x,.15,CZ2],...v.map((q,j)=>[x+(j-.5)*1.25,.3+q/100*5.6/2,CZ2] as XYZ)],
    sizes:[[2.9,.3,1.6],...v.map(q=>[.85,Math.max(.02,q/100*5.6),.85] as XYZ)],
    colors:[C.rest,...v.map((_,j)=>j===pick?C.hue:C.rest)],values:[0,...v],
    detail:i=>i?{name:'Action '+i,value:String(v[i-1]),how}:{name:label,value:v.join(' | '),how}})
  tray('caseA','Case A',CC[0]-3.4,cases[0],'Seen with probability 0.5. With the clue, pick action 2 (20).',lab.clue?1:-1)
  tray('caseB','Case B',CC[0],cases[1],'Seen with probability 0.5. With the clue, pick action 1 (90).',lab.clue?0:-1)
  tray('blind','No clue · averages',CC[0]+3.4,blind,'Without the clue each action is worth 0.5·10 + 0.5·90 = 50 and 0.5·20 + 0.5·80 = 50: best expected reward 50. With the clue: 0.5·20 + 0.5·90 = 55.')
  ;[['caseA',CC[0]-3.4,cases[0]],['caseB',CC[0],cases[1]],['blind',CC[0]+3.4,blind]].forEach(([id,x,v])=>{
    (v as number[]).forEach((q,j)=>tag([(x as number)+(j-.5)*1.25,.3+q/100*5.6+.45,CZ2],String(q),[...groups.clue],'tick'))
    tag([x as number,-.2,CZ2+1.2],id==='blind'?'no clue':id==='caseA'?'case A':'case B',[...groups.clue],'tag')
  })
  tag([CC[0],7,CZ2],lab.clue?'with the clue: 0.5·20 + 0.5·90 = 55':'without the clue: 50',[...groups.clue],'tag',{color:C.hue})

  // ───────────── Connectors that make it one loop ─────────────
  for(const id of ['wire-plan','wire-ctx','wire-board'])if(world.has(id))world.remove(id)
  world.path({id:'wire-pier',from:r('env'),to:r('arms'),via:[[EX,3.6,7.5],[3,3.6,3]],color:C.hue,strength:.35,flow:true,label:'The environment is the row of arms'})
  world.path({id:'loop-act',from:r('agent'),to:r('env'),via:[[0,3.6,GZ-.6]],color:C.hue,strength:.9,label:'Action',
    detail:()=>({name:'Action Aₜ',value:lab.agent.history.at(-1)?'arm '+(lab.agent.history.at(-1)!.arm+1):'—',how:'The policy’s choice, sent to the environment.'})})
  world.path({id:'loop-obs',from:r('env'),to:r('agent'),via:[[0,.7,GZ+2]],color:C.hue,strength:.9,label:'Reward and state',
    detail:()=>({name:'Reward Rₜ',value:lab.agent.history.at(-1)?f2(lab.agent.history.at(-1)!.reward):'—',how:'Evaluative feedback: it scores only the action taken.'})})

  // Zones, numbered in the lecture's order, and the route through them (overview only)
  const Z=(n:number,at:XYZ,text:string,ids:string[])=>tags.push({at,text,group:ids,kind:'zone',n})
  Z(1,[0,.1,GZ+3.6],'The loop',[...groups.gate])
  Z(2,[PC[0],13.8,PC[2]],'Rob’s ring · planning',[...groups.plan,...groups.reg,...groups.csp,...groups.pop])
  Z(3,[RWX,4.3,OZ+.4],'Where rewards come from',[...groups.rewards])
  Z(4,[5.2,.1,6.6],'The bandit pier',[...groups.pier])
  Z(5,[0,14.5,BZ],'Scoreboard · 2000 agents',[...groups.boards])
  Z(6,[CC[0],9.8,CC[2]],'Contextual deck',[...groups.ctx,...groups.clue])
  const y=.08
  const routes:Route[]=[
    {pts:[[AX-PW/2-.3,y,GZ],[-14,y,GZ],[-14,y,2.4],[-15.6,y,2.4]],label:'known model: plan',at:1},
    {pts:[[-15.6,y,-3],[RWX+1.2,y,-3],[RWX+1.2,y,RTZ+2.4]],label:'who writes the reward?',at:0},
    {pts:[[RWX+3.4,y,RTZ-.6],[-5.6,y,RTZ-.6],[-5.6,y,-1.8]],label:'',at:0},
    {pts:[[1.6,y,-1.8],[1.6,y,-13.5]],label:'2000 agents at once',at:0,t:.75},
    {pts:[[15.8,y,BZ],[CC[0],y,BZ],[CC[0],y,CC[2]-3.7]],label:'add a clue',at:1},
  ]
  d.routes=routes
  d.hue=C.hue
  d.tags=tags
}

// ───────────── Boards ─────────────
type Series={id:string,label:string,ys:ArrayLike<number>,xs?:number[],dashed?:boolean,color?:string}
const BOARD_X={reward:-10.4,optimal:0,regret:10.4},BW=9.6,BH=8.8,BB=6
function boards(world:World,d:Draft,C:Record<string,string>,tags:Tag[]){
  const cz=BZ
  const ids=['reward','optimal','regret'] as const
  part2(world,d,'posts','Posts',ids.flatMap(b=>[-1,1].map(s=>[BOARD_X[b]+s*(BW/2-.9),BB/2,cz-.05] as XYZ)),ids.flatMap(()=>[[.28,BB,.28],[.28,BB,.28]] as XYZ[]),C.rest)
  const content=boardContent(C)
  for(const b of ids){
    const c=content[b]
    d.place({id:'board-'+b,label:c.title,at:[BOARD_X[b],BB+BH/2,cz],points:[[BOARD_X[b],BB+BH/2,cz]],sizes:[[BW,BH,.3]],colors:[C.rest],glow:.55,
      values:[1],cols:1,size:[1,1],color:C.hue,quantity:'custom',tint:()=>C.rest,caption:()=>'',source:c.source,priority:6,shadow:false,quiet:true,
      detail:()=>({name:c.title,value:c.summary,how:c.how})} as Part)
    // axes
    const x0=BOARD_X[b]-BW/2+1,x1=BOARD_X[b]+BW/2-.45,y0=BB+.8,y1=BB+BH-.85,z=cz+.17
    d.curve({id:'ax-'+b,points:[[x0,y1,z],[x0,y0,z],[x1,y0,z]],color:C.dim,width:1,group:'board-'+b})
    const X=(t:number)=>x0+(x1-x0)*(c.log?(Math.log2(t)-Math.log2(c.xmin))/(Math.log2(c.xmax)-Math.log2(c.xmin)):(t-c.xmin)/(c.xmax-c.xmin))
    const Yb=(v:number)=>y0+(y1-y0)*(Math.max(c.ymin,Math.min(c.ymax,v))-c.ymin)/(c.ymax-c.ymin)
    d.uncurve('s-'+b+'-')
    const marks:XYZ[]=[],info:Detail[]=[]
    c.series.forEach((s,si)=>{
      const n=s.ys.length,pts:XYZ[]=[],step=Math.max(1,Math.floor(n/260))
      for(let i=0;i<n;i+=step)if(s.ys[i]!==null&&Number.isFinite(s.ys[i]))pts.push([X(s.xs?s.xs[i]:c.xmin+(c.xmax-c.xmin)*(i+1)/n),Yb(s.ys[i]),z+.01*si])
      if(n&&(n-1)%step)pts.push([X(s.xs?s.xs[n-1]:c.xmax),Yb(s.ys[n-1]),z])
      const color=s.color??[C.hue,C.ink,C.dim,C.ink][si%4]
      d.curve({id:'s-'+b+'-'+si,points:pts,color,width:si?1.4:2,dashed:s.dashed??si===3,group:'board-'+b})
      if(pts.length){const e=pts.at(-1)!;tags.push({at:[e[0]+.1,e[1],e[2]],text:s.label,group:['board-'+b],kind:'tick',align:'right',dy:si%2?11:-11,color})}
      if(si===0&&n){
        const m=Math.min(16,n)
        for(let j=1;j<=m;j++){const i=Math.floor(j*n/m)-1;if(!Number.isFinite(s.ys[i]))continue
          marks.push([X(s.xs?s.xs[i]:c.xmin+(c.xmax-c.xmin)*(i+1)/n),Yb(s.ys[i]),z+.05])
          info.push({name:s.label+' · '+(c.log?'parameter '+(s.xs?fmtP(s.xs[i]):''):'step '+Math.round(s.xs?s.xs[i]:(i+1)*(c.xmax-c.xmin)/n+c.xmin)),value:c.fmt(s.ys[i]),how:c.how})}
      }
    })
    if(marks.length)d.place({id:'marks-'+b,label:c.title,at:marks[0],points:marks,sizes:marks.map(()=>[.2,.2,.2] as XYZ),colors:marks.map(()=>C.hue),
      values:[],cols:1,size:[1,1],color:C.hue,quantity:'custom',tint:()=>C.hue,caption:()=>'',shape:'sphere',quiet:true,source:c.source,detail:(i:number)=>info[i]} as unknown as Part)
    else d.place({id:'marks-'+b,label:c.title,at:[BOARD_X[b],BB,cz],points:[[BOARD_X[b],BB,cz]],sizes:[[.001,.001,.001]],colors:[C.hue],values:[],cols:1,size:[1,1],color:C.hue,quantity:'custom',tint:()=>C.hue,caption:()=>'',quiet:true,source:'',detail:()=>({name:'',value:'',how:''})} as unknown as Part)
    // ticks
    tags.push({at:[BOARD_X[b]-BW/2+.4,BB+BH-.4,z],text:c.title,group:['board-'+b],kind:'tag',align:'left'})
    for(const v of c.yt)tags.push({at:[x0-.12,Yb(v),z],text:c.fmt(v),group:['board-'+b],kind:'tick',align:'right'})
    for(const t of c.xt)tags.push({at:[X(t),y0-.32,z],text:c.log?fmtP(t):String(t),group:['board-'+b],kind:'tick'})
    tags.push({at:[x1,y0-.62,z],text:c.xlabel,group:['board-'+b],kind:'tick',align:'right'})
  }
}
const fmtP=(v:number)=>v>=1?String(v):'1/'+Math.round(1/v)
function part2(world:World,d:Draft,id:string,label:string,points:XYZ[],sizes:XYZ[],color:string){
  d.place({id,label,at:points[0],points,sizes,colors:points.map(()=>color),values:[],cols:1,size:[1,1],color,quantity:'custom',tint:()=>color,
    caption:()=>'',quiet:true,shadow:false,source:'',detail:()=>({name:'Scoreboard post',value:'',how:'Holds the boards above the pier.'})} as unknown as Part)
}
type Content={title:string,source:string,summary:string,how:string,series:Series[],xmin:number,xmax:number,ymin:number,ymax:number,
  xt:number[],yt:number[],fmt:(v:number)=>string,xlabel:string,log?:boolean}
function boardContent(C:Record<string,string>):Record<'reward'|'optimal'|'regret',Content>{
  const tb=data.testbed,pct=(v:number)=>Math.round(v*100)+'%',num=(v:number)=>v.toFixed(2)
  const blank=(title:string):Content=>({title,source:'',summary:'—',how:'Not used by this view.',series:[],xmin:0,xmax:1000,ymin:0,ymax:1,xt:[],yt:[],fmt:num,xlabel:''})
  const book=(title:string,series:Series[],opt:Partial<Content>={}):Content=>({title,source:SRC.sb+' (our rerun, '+tb.runs+' runs)',
    summary:series.map(s=>s.label+' '+(opt.fmt??num)(s.ys[s.ys.length-1])).join(' · '),how:'Rerun in numpy by sim/bandits.py: '+tb.runs+' independent 10-armed tasks, q*(a) ~ N(0,1), rewards ~ N(q*(a),1). Each point averages the runs at that step (binned by 5).',
    series,xmin:0,xmax:1000,ymin:0,ymax:1.6,xt:[0,500,1000],yt:[0,.5,1,1.5],fmt:num,xlabel:'steps',...opt})
  switch(lab.board){
    case 'fig22':{
      const f=tb.fig22 as Record<string,{reward:number[],optimal:number[],regret:number[]}>,lab2=(k:string)=>k==='0.0'?'greedy':'ε='+k
      const keys=['0.1','0.01','0.0']
      return {reward:book('Average reward · Fig 2.2',keys.map(k=>({id:k,label:lab2(k),ys:f[k].reward}))),
        optimal:book('% optimal action · Fig 2.2',keys.map(k=>({id:k,label:lab2(k),ys:f[k].optimal})),{ymax:1,yt:[0,.5,1],fmt:pct}),
        regret:book('Regret Σ(q* − q*(Aₜ)) · same runs',keys.map(k=>({id:k,label:lab2(k),ys:f[k].regret})),{ymax:500,yt:[0,250,500],fmt:v=>v.toFixed(0)})}
    }
    case 'fig23':return {reward:blank('—'),optimal:book('% optimal · Fig 2.3 (α = 0.1)',[{id:'o',label:'optimistic Q₁=5, greedy',ys:tb.fig23.optimistic},{id:'r',label:'realistic Q₁=0, ε=0.1',ys:tb.fig23.realistic}],{ymax:1,yt:[0,.5,1],fmt:pct}),regret:blank('—')}
    case 'fig24':return {reward:book('Average reward · Fig 2.4',[{id:'u',label:'UCB c=2',ys:tb.fig24.ucb},{id:'e',label:'ε=0.1',ys:tb.fig24.eps}]),optimal:blank('—'),regret:blank('—')}
    case 'fig25':{
      const f=tb.fig25 as Record<string,number[]>
      return {reward:blank('—'),optimal:book('% optimal · Fig 2.5 (q* near +4)',[['with0.1','α=0.1 baseline'],['with0.4','α=0.4 baseline'],['without0.1','α=0.1 none'],['without0.4','α=0.4 none']].map(([k,l],i)=>({id:k,label:l,ys:f[k],dashed:i>1})),{ymax:1,yt:[0,.5,1],fmt:pct}),regret:blank('—')}
    }
    case 'fig26':{
      const s=tb.fig26 as {x:number[],eps:(number|null)[],grad:(number|null)[],ucb:(number|null)[],opt:(number|null)[]}
      const ser=(k:'eps'|'grad'|'ucb'|'opt',label:string):Series=>{const xs:number[]=[],ys:number[]=[];s.x.forEach((x,i)=>{const v=s[k][i];if(v!==null){xs.push(x);ys.push(v)}});return {id:k,label,xs,ys}}
      return {reward:book('Mean reward over 1000 steps · Fig 2.6',[ser('ucb','UCB c'),ser('grad','gradient α'),ser('opt','optimistic Q₁'),ser('eps','ε-greedy ε')],
        {log:true,xmin:1/128,xmax:4,xt:[1/128,1/16,1/2,4],ymin:1,ymax:1.6,yt:[1,1.25,1.5],xlabel:'parameter (log₂ scale)',
          summary:'peaks: UCB '+Math.max(...s.ucb.filter((v):v is number=>v!==null)).toFixed(3)+', gradient '+Math.max(...s.grad.filter((v):v is number=>v!==null)).toFixed(3),
          how:'Each point is one full rerun (2000 tasks × 1000 steps) at that parameter. Parameters double from point to point.'}),optimal:blank('—'),regret:blank('—')}
    }
    case 'ex25':{
      const e=tb.ex25
      const o={xmax:10000,xt:[0,5000,10000]}
      return {reward:book('Average reward · Ex 2.5 drift',[{id:'c',label:'α = 0.1',ys:e.constantReward},{id:'s',label:'1/n',ys:e.sampleReward}],{...o,ymax:2,yt:[0,1,2],
        how:'q*(a) start equal and take independent random walks (sd 0.01 per step). ε = 0.1. '+e.runs+' runs × '+e.steps+' steps, binned by 50.'}),
        optimal:book('% optimal · Ex 2.5 drift',[{id:'c',label:'α = 0.1',ys:e.constantOptimal},{id:'s',label:'1/n',ys:e.sampleOptimal}],{...o,ymax:1,yt:[0,.5,1],fmt:pct,
        how:'Same runs. Sample averages weigh a reward from step 10 as much as one from step 9,000.'}),regret:blank('—')}
    }
    case 'agent':return agentBoards(C)
    default:return liveBoards(C)
  }
}
function liveBoards(C:Record<string,string>):Record<'reward'|'optimal'|'regret',Content>{
  const runs:Run[]=lab.runs
  const T=runs[0]?.e.T??1000,M=runs[0]?.e.M??2000
  const series=(key:'reward'|'optimal'|'regret')=>runs.map((r,i)=>({id:String(i),label:r.label,ys:r.e[key].subarray(0,Math.max(1,r.e.t)),
    xs:Array.from({length:Math.max(1,r.e.t)},(_,t)=>t+1)}))
  const cfg=runs[0]?.cfg??lab.cfg,th=theory(cfg.means)
  const src=cfg.testbed?'Live · 10-armed testbed':'Live · your arms'
  const how='Live: '+M+' independent agents run in TypeScript, '+T+' pulls each. '+(cfg.testbed?'Each agent gets its own q* ~ N(0,1).':'All agents face the arms you set, with Bernoulli rewards.')
  const regSeries:Series[]=series('regret')
  if(!cfg.testbed&&!cfg.drift&&runs[0]){
    if(cfg.strategy==='eps')regSeries.push({id:'lin',label:'ε·mean gap·T',ys:Array.from({length:T},(_,t)=>cfg.eps*th.meanGap*(t+1)),xs:Array.from({length:T},(_,t)=>t+1),dashed:true,color:C.dim})
    if(cfg.strategy==='ucb'&&Math.abs(cfg.c-Math.SQRT2)<1e-9)regSeries.push({id:'ub',label:'UCB1 bound',ys:Array.from({length:T},(_,t)=>th.ucbBound(t+1)),xs:Array.from({length:T},(_,t)=>t+1),dashed:true,color:C.dim})
  }
  const top=Math.max(5,...runs.map(r=>r.e.regret[Math.max(0,r.e.t-1)]))
  const best=cfg.testbed?1.6:Math.max(...cfg.means)
  return {
    reward:{title:'Average reward',source:src,summary:runs.map(r=>r.label+' '+(r.e.reward[Math.max(0,r.e.t-1)]).toFixed(3)).join(' · ')||'Press “Run 2000 agents”',how,
      series:series('reward'),xmin:0,xmax:T,ymin:cfg.testbed?0:0,ymax:cfg.testbed?1.6:1,xt:[0,T/2,T],yt:cfg.testbed?[0,.5,1,1.5]:[0,.5,1],fmt:v=>v.toFixed(2),xlabel:'pull t'},
    optimal:{title:'% optimal action',source:src,summary:runs.map(r=>r.label+' '+Math.round(100*r.e.optimal[Math.max(0,r.e.t-1)])+'%').join(' · ')||'—',how:how+' Optimal = an arm with the largest q* ('+(cfg.testbed?'per agent':best.toFixed(2))+').',
      series:series('optimal'),xmin:0,xmax:T,ymin:0,ymax:1,xt:[0,T/2,T],yt:[0,.5,1],fmt:v=>Math.round(v*100)+'%',xlabel:'pull t'},
    regret:{title:'Regret E[R_T] vs best fixed arm',source:src,summary:runs.map(r=>r.label+' '+r.e.regret[Math.max(0,r.e.t-1)].toFixed(1)).join(' · ')||'—',
      how:how+' Regret adds q*(best) − q*(Aₜ) at every pull (expected, not sampled, rewards).'+(cfg.strategy==='ucb'?' Dashed: slide 24’s UCB1 upper bound.':cfg.strategy==='eps'?' Dashed: ε × average gap × T.':''),
      series:regSeries,xmin:0,xmax:T,ymin:0,ymax:Math.ceil(top*1.15/10)*10,xt:[0,T/2,T],yt:[0,Math.ceil(top*1.15/10)*5,Math.ceil(top*1.15/10)*10],fmt:v=>v.toFixed(0),xlabel:'pull t'}}
}
function agentBoards(C:Record<string,string>):Record<'reward'|'optimal'|'regret',Content>{
  // Replays the visible agent's history: estimates (solid) and upper bounds (dashed) for each arm, as in slide 25.
  const ag=lab.agent,k=ag.k,T=Math.max(2,ag.history.length)
  const est:number[][]=Array.from({length:k},()=>[]),bnd:number[][]=Array.from({length:k},()=>[])
  const Q=Array(k).fill(0),N=Array(k).fill(0)
  ag.history.forEach((p,t)=>{N[p.arm]++;Q[p.arm]+=(p.reward-Q[p.arm])/N[p.arm]
    for(let a=0;a<k;a++){est[a].push(N[a]?Q[a]:NaN);bnd[a].push(N[a]?Q[a]+lab.cfg.c*Math.sqrt(Math.log(t+1)/N[a]):NaN)}})
  const xs=Array.from({length:ag.history.length},(_,t)=>t+1)
  const series:Series[]=[]
  for(let a=0;a<Math.min(k,2);a++){series.push({id:'e'+a,label:'arm '+(a+1)+' average',ys:est[a],xs,color:a?C.ink:C.hue});series.push({id:'b'+a,label:'arm '+(a+1)+' bound',ys:bnd[a],xs,dashed:true,color:a?C.ink:C.hue})}
  const counts=Array.from({length:k},(_,a)=>ag.history.filter(p=>p.arm===a).length)
  return {
    reward:{title:'One agent · averages and UCB1 bounds',source:'Slide 25 (our rerun)',summary:'after '+ag.history.length+' pulls: '+counts.map((c,a)=>'arm '+(a+1)+' ×'+c).join(', '),
      how:'Solid: sample average of each arm. Dashed: average + √(2 ln n / nⱼ). UCB1 pulls the arm with the higher dashed line.',
      series,xmin:0,xmax:T,ymin:0,ymax:2,xt:[0,Math.round(T/2),T],yt:[0,.5,1,1.5,2],fmt:v=>v.toFixed(2),xlabel:'round n'},
    optimal:{title:'—',source:'',summary:'—',how:'',series:[],xmin:0,xmax:1,ymin:0,ymax:1,xt:[],yt:[],fmt:String,xlabel:''},
    regret:{title:'—',source:'',summary:'—',how:'',series:[],xmin:0,xmax:1,ymin:0,ymax:1,xt:[],yt:[],fmt:String,xlabel:''}}
}
