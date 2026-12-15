import type {Block,Path,XYZ} from '../../../engine/types.ts'
import {presets,robot,road,drawnArcs,algos,usesCost,usesH,roadModel,type State,type Model} from './model.ts'
import {frontierAt,bestBound,label,type Run,type Graph} from './search.ts'

export const TEAL='#1F7A8C', VERMILION='#E2452B', GREY='#8C877D'
export const mode=()=>(document.querySelector('main.map') as HTMLElement|null)?.dataset.mode==='night'?'night':'light'
const ink=()=>mode()==='night'?'#ECE8DF':'#1C1B19'
const rest=()=>mode()==='night'?'#3A3F46':'#FFFFFF'
const focus=()=>mode()==='night'?'#FFC53D':'#FFB800'
const tealBar=()=>mode()==='night'?'#3E9DB0':TEAL

// Zone origins on the table. x runs in lecture order; the race sits at the front edge.
export const ZONE={robot:[-32,0,-1] as XYZ,lab:[0,0,0] as XYZ,heur:[33,0,-3] as XYZ,race:[0,0,24] as XYZ}
export const RACK_Z=12.8,RACK_N=10, TREE_BASE=1.7, TREE_TOP=17
export const ROBOT_SIZE=22, ROBOT_SCALE=ROBOT_SIZE/100

export type Status='expanded'|'frontier'|'waiting'|'current'|'discarded'|'solution'
export type TreePoint={pid:number,at:XYZ,status:Status,order:number,depth:number,cost:number,h:number,side:number}
export type Scene={
  blocks:Block[],links:Path[],tree:TreePoint[],frontier:number[],t:number,total:number,unit:number,metric:'arcs'|'cost',
  shown:number,solution:number[],bound?:number,tide?:number,race:Model['race'],g:Graph,run:Run,m:Model,s:State,
  groups:Record<string,string[]>,statePos:XYZ[],last?:number,roadM:ReturnType<typeof roadModel>,
  heurScale:number,raceMax:number[],raceCap:number,ruler:[number,number]
}
export function statePos(s:State):XYZ[]{
  const p=presets[s.preset]
  return p.pos.map(([x,y])=>[ZONE.lab[0]+x,.35,ZONE.lab[2]-y])
}
export const robotXZ=(x:number,y:number):XYZ=>[ZONE.robot[0]+(x-50)*ROBOT_SCALE,0,ZONE.robot[2]-(y-50)*ROBOT_SCALE]
export const townXZ=(i:number):XYZ=>{const [x,y]=road.pos[i];return [ZONE.heur[0]-12+x*.38,.3,ZONE.heur[2]+15-y*.34]}

export function metricOf(s:State):'arcs'|'cost'{
  if(s.height!=='auto')return s.height
  return usesCost(s.algo)||s.algo==='greedy'||s.algo==='hdfs'?'cost':'arcs'
}
const MAX_TREE=240
// 'custom' blocks dim by value; a tiny max keeps every bar at full colour, EPS keeps zeros visible
const BRIGHT=1e-9,EPS=1e-6

export function build(s:State,m:Model):Scene{
  const blocks:Block[]=[],links:Path[]=[]
  const groups:Record<string,string[]>={robot:[],lab:[],heur:[],race:[],road:[],labCore:[]}
  const p=presets[s.preset],g=m.g,run=m.run,base=statePos(s)
  const names=p.names
  const total=run.events.length
  const t=Math.max(0,Math.min(total,s.t<0?total:s.t))
  // ---------------------------------------------------------------- the lab floor: states and arcs
  names.forEach((n,i)=>{
    const goal=i===s.goal,start=i===s.start
    blocks.push({id:'s'+i,label:'State '+n,color:TEAL,quantity:'rest',at:base[i],size:[1.6,1.6],cols:1,values:[1],
      thickness:goal?1.1:.7,priority:3,source:p.source,
      detail:()=>({name:'State '+n+(start?' · start':'')+(goal?' · goal':''),value:'h = '+fmt(g.h[i]*(s.backward?0:s.hscale))+'   cost_to_goal = '+fmt(m.ctg[i]),
        how:'Out-arcs: '+(g.adj[i].map(([v,c])=>names[v]+' ('+fmt(c)+')').join(', ')||'none (dead end)')+'. Exact cost to the goal by dynamic programming (§3.8.2).'})})
  })
  for(const b of blocks)if(b.id==='s'+s.goal)b.at=[b.at[0],.55,b.at[2]]
  for(const a of drawnArcs(s)){
    links.push({id:'a'+a.key,from:{id:'s'+a.u},to:{id:'s'+a.v},color:a.rough?'#B3A99A':GREY,flow:false,label:names[a.u]+(a.back!==null?' ↔ ':' → ')+names[a.v],
      strength:.45,source:p.source,
      detail:()=>({name:'Arc '+names[a.u]+(a.back!==null?' ↔ ':' → ')+names[a.v],value:'cost '+fmt(a.cost)+(a.back!==null&&a.back!==a.cost?' / back '+fmt(a.back):''),
        how:(a.rough?'Rough water: the cost is 2.6× the straight distance, rounded up. ':'')+'Select it in the dock to change its cost.'})})
  }
  // ---------------------------------------------------------------- the search tree above the floor
  const metric=metricOf(s)
  const visible=run.paths.length
  const last=t>0?run.events[t-1]:undefined
  const born=new Set<number>(run.roots)
  const status=new Map<number,Status>()
  const order=new Map<number,number>()
  let k=0
  for(let i=0;i<t;i++){
    const e=run.events[i]
    if(e.kind==='restart'){born.clear();status.clear();order.clear();k=0}
    if(e.path>=0)born.add(e.path)
    for(const q of e.added)born.add(q)
    if(e.path<0)continue
    if(e.kind==='closed'||e.kind==='bound')status.set(e.path,'discarded')
    else if(e.kind!=='restart'){status.set(e.path,'expanded');order.set(e.path,++k)}
  }
  const frontier=frontierAt(run,g,t)
  for(const q of frontier)if(!status.has(q))status.set(q,'frontier')
  const solution:number[]=[]
  const done=t>=total
  if(run.result!==null&&(done||last?.kind==='better')){
    let q:number=last?.kind==='better'?last.path:run.result
    if(run.paths[q].side===2){solution.push(q)}
    else while(q>=0){solution.push(q);q=run.paths[q].parent}
  }
  if(last&&last.path>=0&&status.get(last.path)!=='discarded')status.set(last.path,'current')
  const shownIds=[...born].filter(q=>run.paths[q].side!==2).sort((a,b)=>a-b).slice(0,MAX_TREE)
  // Units are fixed for the whole run so the tree does not shift while you step.
  let maxV=1
  for(const q of run.paths.slice(0,Math.min(visible,4000)))maxV=Math.max(maxV,metric==='arcs'?q.nodes.length-1:q.cost)
  if(metric==='cost'&&isFinite(m.opt))maxV=Math.min(maxV,Math.max(m.opt*1.6,1))
  if(metric==='arcs')maxV=Math.min(maxV,Math.max(12,isFinite(m.opt)?8:12))
  const unit=(TREE_TOP-TREE_BASE)/Math.max(maxV,1)
  const stack=new Map<string,number>()
  const tree:TreePoint[]=[]
  const place=new Map<number,XYZ>()
  const rank=new Map(frontier.map((q,i)=>[q,i]))
  const big=g.n>12
  for(const q of shownIds){
    const path=run.paths[q],end=path.nodes[path.nodes.length-1],depth=path.nodes.length-1
    const v=metric==='arcs'?depth:path.cost
    const y=TREE_BASE+Math.min(v,maxV*1.04)*unit
    const key=end+':'+Math.round(y*4)
    const j=stack.get(key)??0;stack.set(key,j+1)
    const ang=j*2.39996,r=j?.42+.18*Math.sqrt(j):0
    const at:XYZ=[base[end][0]+r*Math.cos(ang),y,base[end][2]+r*Math.sin(ang)]
    place.set(q,at)
    let st:Status=solution.includes(q)?'solution':status.get(q)??'frontier'
    // Only the paths visible in the rack keep the ink colour; the rest of the frontier waits in grey
    if(st==='frontier'&&(rank.get(q)??0)>=RACK_N)st='waiting'
    tree.push({pid:q,at,status:st,order:order.get(q)??0,depth,cost:path.cost,h:g.h[end]*(s.backward?0:s.hscale),side:path.side})
  }
  const tint=(st:Status)=>st==='waiting'?(mode()==='night'?'#6A6F76':'#C4BEB2'):st==='frontier'?ink():st==='current'?focus():st==='discarded'?VERMILION:st==='solution'?tealBar():rest()
  for(const tp of tree){
    const path=run.paths[tp.pid],st=tp.status
    // Discarded paths are not objects of their own: the overlay draws them as faint strokes
    if(st==='discarded')continue
    const f=path.cost+tp.h
    blocks.push({id:'p'+tp.pid,label:'Path '+label(g,path.nodes),color:TEAL,quantity:'custom',at:tp.at,size:st==='waiting'?[.42,.42]:[.56,.56],cols:1,values:[1],thickness:st==='waiting'?.42:.56,
      shape:path.side===1?'sphere':'box',priority:0,tint:()=>tint(st),version:st+tp.at.join(),
      detail:()=>({name:label(g,path.nodes),value:'cost '+fmt(path.cost)+'   h '+fmt(tp.h)+'   f '+fmt(f),
        how:describe(st,tp.order,path.side)+' Height = '+(metric==='arcs'?'number of arcs ('+tp.depth+')':'path cost ('+fmt(path.cost)+')')+'.',
        inputs:[...(path.parent>=0&&place.has(path.parent)?[{id:'p'+path.parent}]:[]),{id:'s'+path.nodes[path.nodes.length-1]}]})})
    if(path.parent>=0&&place.has(path.parent))links.push({id:'e'+tp.pid,from:{id:'p'+path.parent},to:{id:'p'+tp.pid},color:path.side===1?'#6E8F96':TEAL,flow:st==='solution',strength:st==='solution'?1:big?.16:.35})
  }
  // ---------------------------------------------------------------- the frontier rack at the front edge
  const shown=Math.min(frontier.length,RACK_N)
  const cards=frontier.slice(0,shown)
  const keyOf=(q:number)=>{const pth=run.paths[q],hh=g.h[pth.nodes[pth.nodes.length-1]]*(s.backward?0:s.hscale)
    return s.algo==='lcfs'?pth.cost:s.algo==='greedy'?hh:s.algo==='astar'?pth.cost+hh:pth.nodes.length-1}
  blocks.push({id:'rack',label:'Frontier',color:TEAL,quantity:'rest',plane:'xy',at:[ZONE.lab[0],1.25,RACK_Z],size:[32,2.1],cols:RACK_N,
    values:Array.from({length:RACK_N},(_,i)=>i<cards.length?keyOf(cards[i]):0),thickness:.3,gap:.07,priority:4,
    detail:i=>{
      const q=cards[i]
      if(q===undefined)return {name:'Empty slot',value:'',how:'The frontier holds '+frontier.length+' paths.'}
      const pth=run.paths[q]
      return {name:(i===0?'Next out · ':'#'+(i+1)+' · ')+label(g,pth.nodes),value:keyName(s)+' '+fmt(keyOf(q)),
        how:(i===RACK_N-1&&frontier.length>RACK_N?'Plus '+(frontier.length-RACK_N)+' more paths behind it. ':'')+'Selection order of the '+frontierKind(s)+'. Cost '+fmt(pth.cost)+', '+(pth.nodes.length-1)+' arcs.',inputs:place.has(q)?[{id:'p'+q}]:[]}
    }})
  const rx=Math.min(...base.map(q=>q[0]))-2.6,rz=Math.min(...base.map(q=>q[2]))-1
  blocks.push({id:'ruler',label:'Height axis',color:TEAL,quantity:'rest',at:[rx,TREE_TOP/2+.6,rz],size:[.22,.22],cols:1,values:[1],thickness:TREE_TOP+.4,
    detail:()=>({name:'Height of a path',value:metric==='arcs'?'arcs':'cost',how:'Every path stands above the state where it ends, as high as its '+(metric==='arcs'?'number of arcs':'cost')+'.'})})
  groups.lab=['ruler','rack',...names.map((_,i)=>'s'+i)]
  groups.labCore=names.map((_,i)=>'s'+i)
  // ---------------------------------------------------------------- the heuristic bench
  const hv=g.h.map(v=>v*(s.backward?0:s.hscale))
  const hb=presets[s.preset].names
  const finite=m.ctg.filter(isFinite)
  const top=Math.max(1,...finite,...hv)
  const heurScale=7/top
  const pairs:number[]=[]
  hb.forEach((_,i)=>pairs.push(Math.max(EPS,build_h(s,m)[i]),isFinite(m.ctg[i])?Math.max(EPS,m.ctg[i]):top*1.08))
  const n=hb.length,w=Math.min(24,n*1.5)
  blocks.push({id:'hpair',label:'h(n) beside cost_to_goal(n)',color:TEAL,quantity:'custom',at:[ZONE.heur[0],0,ZONE.heur[2]-6],size:[w,1.1],cols:2*n,values:pairs,gap:.16,max:BRIGHT,
    height:(_,v)=>Math.max(.06,v*heurScale),priority:2,source:'AIFCA §3.6, §3.8.2',
    tint:i=>{const node=i>>1;if(i%2===0)return tealBar();return isFinite(m.ctg[node])?rest():(mode()==='night'?'#262A30':'#ECE8DF')},
    detail:i=>{const node=i>>1,nm=hb[node]
      return i%2===0?{name:'h('+nm+')',value:fmt(hv[node]),how:(m.admissible.includes(node)?'Overestimates: '+fmt(hv[node])+' > '+fmt(m.ctg[node])+'. Not admissible. ':'Never above the true cost here. ')+(s.hscale!==1?'Scaled by '+s.hscale+'. ':''),inputs:[{id:'hpair',index:i+1},{id:'s'+node}]}
        :{name:'cost_to_goal('+nm+')',value:isFinite(m.ctg[node])?fmt(m.ctg[node]):'∞ (no path)',how:'Exact lowest cost from '+nm+' to the goal: dynamic programming, lowest-cost-first from the goal on reversed arcs.',inputs:g.adj[node].map(([v])=>({id:'hpair',index:2*v+1}))}}})
  groups.heur=['hpair']
  // the road map for the 65 mph question
  const rm=roadModel(s.speed)
  road.names.forEach((nm,i)=>blocks.push({id:'r'+i,label:nm,color:TEAL,quantity:'rest',at:townXZ(i),size:[1.3,1.3],cols:1,values:[1],thickness:i===road.goal?1:.6,
    source:road.source,detail:()=>({name:nm,value:'fastest '+hours(rm.fast[i])+'   h '+hours(rm.h[i]),how:'Straight line '+road.line[i].toFixed(1)+' mi ÷ '+s.speed+' mph = '+hours(rm.h[i])+(rm.over[i]?' — more than the fastest real trip, so h overestimates here.':'. The fastest real trip is never shorter.')})}))
  road.roads.forEach((r,k)=>links.push({id:'rr'+k,from:{id:'r'+r.a},to:{id:'r'+r.b},color:GREY,flow:false,strength:.3+.7*(r.mph/65),label:r.mph+' mph',
    detail:()=>({name:road.names[r.a]+' – '+road.names[r.b],value:r.mph+' mph · '+r.miles.toFixed(1)+' mi',how:'Travel time '+hours(r.miles/r.mph)+' at the limit.'})}))
  const rpairs:number[]=[]
  road.names.forEach((_,i)=>rpairs.push(Math.max(EPS,rm.h[i]),Math.max(EPS,rm.fast[i])))
  const rtop=Math.max(...rm.fast,...rm.h.filter(isFinite))
  blocks.push({id:'rpair',label:'Time estimate beside fastest time',color:TEAL,quantity:'custom',at:[ZONE.heur[0],0,ZONE.heur[2]+25.5],size:[16,1.1],cols:16,values:rpairs,gap:.16,max:BRIGHT,
    height:(_,v)=>Math.max(.06,v*3.6/rtop),source:road.source,
    tint:i=>i%2===0?tealBar():rest(),
    detail:i=>{const t2=i>>1,nm=road.names[t2]
      return i%2===0?{name:'h('+nm+')',value:hours(rm.h[t2]),how:'Straight-line '+road.line[t2].toFixed(1)+' mi ÷ '+s.speed+' mph.'+(rm.over[t2]?' Overestimate.':''),inputs:[{id:'rpair',index:i+1}]}
        :{name:'fastest('+nm+')',value:hours(rm.fast[t2]),how:'Lowest-cost-first from '+road.names[road.goal]+' on travel times (miles ÷ limit).'}}})
  groups.road=[...road.names.map((_,i)=>'r'+i),'rpair']
  // ---------------------------------------------------------------- the race at the front of the table
  const raceCounts:number[]=[]
  const cap=2000
  for(const lane of m.race){
    const c=new Array<number>(n).fill(0)
    for(const e of lane.run.events)if(e.path>=0&&(e.kind==='expand'||e.kind==='dead'||e.kind==='meet'||(e.kind==='bound'&&lane.algo==='id')))c[lane.run.paths[e.path].nodes.at(-1)!]++
    raceCounts.push(...c)
  }
  const cw=Math.min(28,n*1.0)
  blocks.push({id:'race',label:'Expansions per state',color:TEAL,quantity:'count',at:[ZONE.race[0]-5,0,ZONE.race[2]],size:[cw,9*1.05],cols:n,values:raceCounts,thickness:.22,gap:.12,priority:2,
    detail:i=>{const lane=m.race[Math.floor(i/n)],st=i%n
      return {name:algos.find(a=>a.id===lane.algo)!.short+' · state '+hb[st],value:raceCounts[i]+' expansion'+(raceCounts[i]===1?'':'s'),
        how:'Paths ending at '+hb[st]+' that '+algos.find(a=>a.id===lane.algo)!.name+' selected and expanded'+(lane.run.halted?'':' before it was stopped at 2000 selections')+'.'}}})
  const bars:number[]=[]
  for(const lane of m.race)bars.push(lane.run.expanded,lane.run.maxFrontier)
  const raceMax=[Math.max(1,...m.race.map(l=>l.run.expanded)),Math.max(1,...m.race.map(l=>l.run.maxFrontier))]
  blocks.push({id:'rbars',label:'Time and space',color:TEAL,quantity:'custom',at:[ZONE.race[0]-5+cw/2+2.4,0,ZONE.race[2]],size:[3,9*1.05],cols:2,values:bars.map(v=>Math.max(EPS,v)),gap:.18,max:BRIGHT,
    height:(i,v)=>Math.max(.08,3*v/raceMax[i%2]),priority:2,
    tint:i=>i%2===0?tealBar():(mode()==='night'?'#8E8A82':'#9A958B'),
    detail:i=>{const lane=m.race[i>>1],r=lane.run
      return {name:algos.find(a=>a.id===lane.algo)!.name,value:i%2===0?r.expanded+' expanded':r.maxFrontier+' paths on the frontier at most',
        how:(r.halted?r.result!==null?'Found cost '+fmt(r.paths[r.result].cost)+(isFinite(m.opt)&&Math.abs(r.paths[r.result].cost-m.opt)<1e-9?' (optimal).':' (optimal is '+fmt(m.opt)+').'):'Found no path.':'Did not halt within '+cap+' selections.')+(lane.note?' Uses '+lane.note+'.':'')}}})
  groups.race=['race','rbars']
  // ---------------------------------------------------------------- the robot sheet
  blocks.push({id:'field',label:'Robot field',color:TEAL,quantity:'rest',at:[ZONE.robot[0],.12,ZONE.robot[2]],size:[ROBOT_SIZE,ROBOT_SIZE],cols:1,values:[1],thickness:.24,
    source:robot.source,detail:()=>({name:'Configuration space',value:'x, y of the lower-left corner',how:'Each point is one state: where the triangle’s reference corner sits. Shaded regions are positions where the triangle would overlap an obstacle.'})})
  const showVis=s.stage>=2
  robot.verts.forEach((v,k)=>{
    const [x,,z]=robotXZ(v[0],v[1])
    blocks.push({id:'rv'+k,label:k===0?'Start':k===1?'Goal':'Corner '+k,color:TEAL,quantity:'custom',shape:'sphere',at:[x,.55,z],size:[k<2?.9:.55,k<2?.9:.55],cols:1,values:[1],thickness:k<2?.9:.55,
      tint:()=>robot.route.includes(k)&&s.stage>=3?tealBar():k<2?ink():rest(),version:s.stage+mode(),
      detail:()=>({name:k===0?'Start':k===1?'Goal':'Grown-obstacle corner '+k,value:'h = '+robot.h[k].toFixed(1),how:'Straight-line distance to the goal, ignoring obstacles: the cost of a relaxed problem, so it never overestimates. '+(robot.route.includes(k)?'On the route A* returns.':'')})})
  })
  if(showVis)robot.vis.forEach(([a,b,c],k)=>{
    const onRoute=robot.route.some((v,i)=>i&&((robot.route[i-1]===a&&v===b)||(robot.route[i-1]===b&&v===a)))
    links.push({id:'ve'+k,from:{id:'rv'+a},to:{id:'rv'+b},color:onRoute&&s.stage>=3?TEAL:GREY,flow:onRoute&&s.stage>=3,strength:onRoute&&s.stage>=3?1:.28,
      detail:()=>({name:'Visibility edge',value:'length '+c.toFixed(1),how:'A straight move that never enters a grown obstacle.'+(onRoute?' Part of the shortest route.':'')})})
  })
  groups.robot=['field',...robot.verts.map((_,k)=>'rv'+k)]
  // bound and tide for the overlay
  const bound=bestBound(run,t)
  let tide:number|undefined
  if(!done&&frontier.length&&(s.algo==='bfs'||s.algo==='lcfs'||s.algo==='id')){
    const q=run.paths[frontier[0]]
    tide=s.algo==='lcfs'?q.cost:q.nodes.length-1
  }
  return {blocks,links,tree,frontier,t,total,unit,metric,shown,solution,bound,tide,race:m.race,g,run,m,s,groups,statePos:base,last:last?.path,roadM:rm,heurScale,raceMax,raceCap:cap,ruler:[rx,rz]}
}
function build_h(s:State,m:Model){return m.g.h.map(v=>v*(s.backward?0:s.hscale))}
export function fmt(v:number){
  if(!isFinite(v))return '∞'
  return Number.isInteger(v)?String(v):(Math.abs(v)<10?v.toFixed(2):v.toFixed(1)).replace(/\.?0+$/,'')
}
export const hours=(h:number)=>!isFinite(h)?'∞':h<1?Math.round(h*60)+' min':Math.floor(h)+' h '+String(Math.round((h%1)*60)).padStart(2,'0')+' min'
export function keyName(s:State){return s.algo==='lcfs'?'cost':s.algo==='greedy'?'h':s.algo==='astar'?'f':'arcs'}
export function frontierKind(s:State){
  return s.algo==='bfs'||s.algo==='bibfs'?'FIFO queue':s.algo==='dfs'||s.algo==='hdfs'||s.algo==='id'||s.algo==='bnb'||s.algo==='bidfs'?'LIFO stack':'priority queue by '+keyName(s)
}
function describe(st:Status,order:number,side:number){
  const dir=side===1?'Backward search from the goal. ':''
  if(st==='frontier')return dir+'Waiting on the frontier (shown in the rack).'
  if(st==='waiting')return dir+'Waiting on the frontier, behind the paths shown in the rack.'
  if(st==='discarded')return dir+'Selected and discarded by pruning.'
  if(st==='current')return dir+'Selected just now.'
  if(st==='solution')return dir+'On the returned path.'
  return dir+'Expanded '+ordinal(order)+'.'
}
const ordinal=(n:number)=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]??'th')
export {usesH}
