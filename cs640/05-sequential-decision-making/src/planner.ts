// Poole & Mackworth's delivery robot (AIFCA 3e §6.1), planned forward, by regression and as a CSP.
// Pure numerics; sim/check.mjs compares every plan length with sim/planning.py.
export const LOCS=['cs','off','lab','mr'] as const          // clockwise ring
export const LOC_NAMES=['coffee shop','Sam’s office','lab','mail room']
export const BITS=['RHC','SWC','MW','RHM'] as const
export type Feature='RLoc'|typeof BITS[number]
export type State={loc:number,RHC:boolean,SWC:boolean,MW:boolean,RHM:boolean}
export type Goal=Partial<{loc:number,RHC:boolean,SWC:boolean,MW:boolean,RHM:boolean}>
export type Domain={oneHand:boolean,noCcw:boolean}
export type Action={name:string,pre:Goal,eff:Goal,label:string}

export const code=(s:State)=>s.loc*16+(+s.RHC<<3|+s.SWC<<2|+s.MW<<1|+s.RHM)
export const decode=(c:number):State=>({loc:c>>4,RHC:!!(c&8),SWC:!!(c&4),MW:!!(c&2),RHM:!!(c&1)})
export const atom=(k:string,v:unknown)=>k==='loc'?LOCS[v as number]:(v?'':'¬')+k.toLowerCase()
export const show=(g:Goal)=>{
  const parts=Object.entries(g).map(([k,v])=>atom(k,v))
  return parts.length?'{'+parts.join(', ')+'}':'{ }'
}
export const tuple=(s:State)=>'⟨'+[LOCS[s.loc],...BITS.map(b=>(s[b]?'':'¬')+b.toLowerCase())].join(', ')+'⟩'

export function actions(d:Domain):Action[]{
  const out:Action[]=[]
  LOCS.forEach((l,i)=>{
    out.push({name:'mc_'+l,pre:{loc:i},eff:{loc:(i+1)%4},label:'move clockwise from '+l})
    if(!d.noCcw)out.push({name:'mcc_'+l,pre:{loc:i},eff:{loc:(i+3)%4},label:'move counterclockwise from '+l})
  })
  out.push({name:'puc',pre:d.oneHand?{loc:0,RHC:false,RHM:false}:{loc:0,RHC:false},eff:{RHC:true},label:'pick up coffee'})
  out.push({name:'dc',pre:{loc:1,RHC:true},eff:{RHC:false,SWC:false},label:'deliver coffee'})
  out.push({name:'pum',pre:d.oneHand?{loc:3,MW:true,RHC:false}:{loc:3,MW:true},eff:{MW:false,RHM:true},label:'pick up mail'})
  out.push({name:'dm',pre:{loc:1,RHM:true},eff:{RHM:false},label:'deliver mail'})
  return out
}
export const holds=(g:Goal,s:State)=>Object.entries(g).every(([k,v])=>s[k as keyof State]===v)
export function apply(s:State,a:Action):State{return {...s,...a.eff} as State}
export const legal=(s:State,acts:Action[])=>acts.filter(a=>holds(a.pre,s))

export type Search={plan:string[]|null,states:number[],expanded:number,order:number[],depth:Map<number,number>,parent:Map<number,number>}
/** Forward planner: breadth-first or A* (Example 6.10 heuristic) with multiple-path pruning. */
export function forward(start:State,goal:Goal,d:Domain,heuristic=false):Search{
  const acts=actions(d)
  const h=(s:State)=>heuristic?estimate(s,goal,d):0
  const s0=code(start)
  const depth=new Map([[s0,0]]),parent=new Map<number,number>(),via=new Map<number,string>()
  let frontier:[number,number][]=[[s0,h(start)]]
  const order:number[]=[],closed=new Set<number>()
  while(frontier.length){
    frontier.sort((a,b)=>a[1]-b[1]||depth.get(a[0])!-depth.get(b[0])!)
    const [c]=frontier.shift()!
    if(closed.has(c))continue
    const s=decode(c)
    if(holds(goal,s)){
      const plan:string[]=[],states=[c]
      for(let x=c;x!==s0;x=parent.get(x)!){plan.unshift(via.get(x)!);states.unshift(parent.get(x)!)}
      return {plan,states,expanded:order.length,order,depth,parent}
    }
    closed.add(c);order.push(c)
    for(const a of legal(s,acts)){
      const t=code(apply(s,a)),g=depth.get(c)!+1
      if(!depth.has(t)||g<depth.get(t)!){depth.set(t,g);parent.set(t,c);via.set(t,a.name);frontier.push([t,g+h(decode(t))])}
    }
  }
  return {plan:null,states:[],expanded:order.length,order,depth,parent}
}
export function ringDistance(a:number,b:number,d:Domain){
  const cw=(b-a+4)%4
  return d.noCcw?cw:Math.min(cw,4-cw)
}
/** Example 6.10: the larger of two lower bounds. Admissible with unit action costs. */
export function estimate(s:State,g:Goal,d:Domain){
  const toGoal=g.loc!==undefined?ringDistance(s.loc,g.loc,d):0
  const coffee=g.SWC===false&&s.SWC&&!s.RHC?ringDistance(s.loc,0,d)+3:0
  return Math.max(toGoal,coffee)
}

/** Neighbour of subgoal g through action a: pre(a) ∪ (g \ eff(a)), if a is useful and possible. */
export function regress(g:Goal,a:Action):Goal|null{
  const eff=Object.entries(a.eff) as [keyof Goal,unknown][]
  if(!eff.some(([k,v])=>k in g&&g[k]===v))return null
  if(eff.some(([k,v])=>k in g&&g[k]!==v))return null
  const out:Goal={}
  for(const [k,v] of Object.entries(g) as [keyof Goal,unknown][])if(!(k in a.eff))(out as Record<string,unknown>)[k]=v
  for(const [k,v] of Object.entries(a.pre) as [keyof Goal,unknown][]){
    if(k in out&&out[k]!==v)return null
    ;(out as Record<string,unknown>)[k]=v
  }
  return out
}
const goalKey=(g:Goal)=>JSON.stringify(Object.entries(g).sort())
export type Regression={plan:string[]|null,subgoals:Goal[],expanded:number,rejected:{action:string,why:string}[]}
export function regression(start:State,goal:Goal,d:Domain,limit=6000):Regression{
  const acts=actions(d)
  type Node={g:Goal,plan:string[],path:Goal[]}
  const queue:Node[]=[{g:goal,plan:[],path:[goal]}],seen=new Set([goalKey(goal)])
  let expanded=0
  while(queue.length&&expanded<limit){
    const n=queue.shift()!
    if(holds(n.g,start))return {plan:n.plan.slice().reverse(),subgoals:n.path,expanded,rejected:why(goal,acts)}
    expanded++
    for(const a of acts){
      const g=regress(n.g,a)
      if(!g)continue
      const k=goalKey(g)
      if(seen.has(k))continue
      seen.add(k);queue.push({g,plan:[...n.plan,a.name],path:[...n.path,g]})
    }
  }
  return {plan:null,subgoals:[goal],expanded,rejected:why(goal,acts)}
}
/** Why each action is or is not a possible last action for the goal (Examples 6.12, 6.13). */
export function why(goal:Goal,acts:Action[]){
  return acts.filter(a=>!a.name.startsWith('mc')).map(a=>{
    const eff=Object.entries(a.eff) as [keyof Goal,unknown][]
    if(!eff.some(([k,v])=>k in goal&&goal[k]===v))return {action:a.name,why:'not useful: achieves nothing in the goal'}
    const bad=eff.find(([k,v])=>k in goal&&goal[k]!==v)
    if(bad)return {action:a.name,why:'impossible: its effect '+atom(bad[0],bad[1])+' undoes the goal'}
    const r=regress(goal,a)
    if(!r)return {action:a.name,why:'impossible: its precondition contradicts what must still hold'}
    return {action:a.name,why:'possible: subgoal '+show(r)}
  })
}

/** Planning as a CSP with horizon k: every assignment of k atomic actions from the initial state. */
export function horizon(start:State,goal:Goal,d:Domain,k:number){
  const acts=actions(d)
  const sols:string[][]=[]
  let nodes=0
  const walk=(s:State,plan:string[])=>{
    nodes++
    if(plan.length===k){if(holds(goal,s))sols.push(plan);return}
    for(const a of legal(s,acts))walk(apply(s,a),[...plan,a.name])
  }
  walk(start,[])
  return {solutions:sols,nodes}
}
/** Example 6.16: factored action features. Each stage picks PUC, DelC, PUM, DelM and a move; the move happens last. */
export function factoredHorizon(start:State,goal:Goal,d:Domain,k:number){
  const stages=(s:State)=>{
    const out:{label:string,next:State}[]=[]
    for(let m=0;m<16;m++){
      const puc=!!(m&8),delc=!!(m&4),pum=!!(m&2),delm=!!(m&1)
      if(puc&&delc)continue
      const t={...s};let ok=true
      if(puc){ok&&=t.loc===0&&!t.RHC&&(!d.oneHand||!t.RHM);t.RHC=true}
      if(delc){ok&&=t.loc===1&&t.RHC;t.RHC=false;t.SWC=false}
      if(pum){ok&&=t.loc===3&&t.MW&&(!d.oneHand||!s.RHC);t.MW=false;t.RHM=true}
      if(delm){ok&&=t.loc===1&&t.RHM;t.RHM=false}
      if(!ok)continue
      const names=[puc&&'PUC',delc&&'DelC',pum&&'PUM',delm&&'DelM'].filter(Boolean) as string[]
      for(const mv of d.noCcw?['mc','nm']:['mc','mcc','nm']){
        const u={...t,loc:mv==='mc'?(t.loc+1)%4:mv==='mcc'?(t.loc+3)%4:t.loc}
        out.push({label:[...names,mv==='nm'?'':mv].filter(Boolean).join('+')||'wait',next:u})
      }
    }
    return out
  }
  const sols:string[][]=[]
  const walk=(s:State,plan:string[])=>{
    if(plan.length===k){if(holds(goal,s))sols.push(plan);return}
    for(const o of stages(s))walk(o.next,[...plan,o.label])
  }
  walk(start,[])
  return sols
}

/** Example 6.18: execute the partial-order plan's linearisation and record its causal links. */
export function causalLinks(start:State,plan:string[],goal:Goal,d:Domain){
  const acts=actions(d),byName=new Map(acts.map(a=>[a.name,a]))
  const steps=['start',...plan,'finish']
  const links:{from:number,to:number,atom:string}[]=[]
  // the last writer of each feature before each step
  const writer:Record<string,number>={loc:0,RHC:0,SWC:0,MW:0,RHM:0}
  let s={...start},ok=true
  steps.forEach((name,i)=>{
    if(i===0)return
    const pre=name==='finish'?goal:byName.get(name)!.pre
    for(const [k,v] of Object.entries(pre))links.push({from:writer[k],to:i,atom:atom(k,v)})
    if(name==='finish'){ok&&=holds(goal,s);return}
    const a=byName.get(name)!
    ok&&=holds(a.pre,s)
    s=apply(s,a)
    for(const k of Object.keys(a.eff))writer[k]=i
  })
  return {steps,links,ok}
}
