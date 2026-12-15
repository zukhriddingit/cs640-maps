import graphsJson from '../data/graphs.json'
import robotJson from '../data/robot.json'
import roadJson from '../data/road.json'
import {graph,search,costToGoal,policy,inverse,type Graph,type Algo,type Prune,type Tie,type Run} from './search.ts'

export type PresetId='delivery'|'loops'|'harbour'|'trap'
type Preset={title:string,source:string,names:string[],pos:number[][],arcs:[number,number,number][],h:number[],start:number,goal:number,hmode:'book'|'straight',directed:boolean,rough?:number[][]}
export const presets=graphsJson as unknown as Record<PresetId,Preset>
export const presetIds:PresetId[]=['delivery','loops','harbour','trap']
export const robot=robotJson as unknown as {source:string,field:number[],robot:number[][],obstacles:number[][][],grown:number[][][],start:number[],goal:number[],
  verts:number[][],vis:[number,number,number][],h:number[],route:number[],cost:number,expanded:number,direct:number,order:number[],
  slices:{theta:number,polys:number[][][],robot:number[][]}[]}
export const road=roadJson as unknown as {source:string,names:string[],pos:number[][],roads:{a:number,b:number,miles:number,mph:number}[],goal:number,fastest:number[],line:number[],critical:number}

export const algos:{id:Algo,name:string,short:string}[]=[
  {id:'bfs',name:'Breadth-first',short:'BFS'},
  {id:'dfs',name:'Depth-first',short:'DFS'},
  {id:'id',name:'Iterative deepening',short:'ID'},
  {id:'lcfs',name:'Lowest-cost-first',short:'LCFS'},
  {id:'hdfs',name:'Heuristic depth-first',short:'H-DFS'},
  {id:'greedy',name:'Greedy best-first',short:'Greedy'},
  {id:'astar',name:'A*',short:'A*'},
  {id:'bnb',name:'Depth-first branch & bound',short:'DF B&B'},
  {id:'bibfs',name:'Bidirectional breadth-first',short:'Bi-BFS'},
  {id:'bidfs',name:'Bidirectional depth-first',short:'Bi-DFS'},
]
export const lanes:Algo[]=['bfs','dfs','id','lcfs','greedy','astar','bnb','bibfs','bidfs']
export const prunes:{id:Prune,name:string}[]=[{id:'none',name:'No pruning'},{id:'cycle',name:'Cycle pruning'},{id:'mpp',name:'Multiple-path pruning'}]
export const ties:{id:Tie,name:string}[]=[{id:'newest',name:'Ties: newest'},{id:'oldest',name:'Ties: oldest'},{id:'lowh',name:'Ties: smaller h'}]
export const hscales=[{v:1,name:'h × 1'},{v:0,name:'h × 0'},{v:.5,name:'h × ½'},{v:2,name:'h × 2'},{v:4,name:'h × 4'}]
export const algoName=(a:Algo)=>algos.find(x=>x.id===a)!.name
export const usesH=(a:Algo)=>a==='greedy'||a==='astar'||a==='bnb'||a==='hdfs'
export const usesCost=(a:Algo)=>a==='lcfs'||a==='astar'||a==='bnb'

export type State={
  preset:PresetId,algo:Algo,prune:Prune,tie:Tie,start:number,goal:number,hscale:number,
  height:'auto'|'arcs'|'cost',t:number,backward:boolean,island:number,policy:boolean,
  h:Record<string,number>,cost:Record<string,number>,
  theta:number,stage:number,speed:number,edit:number,arc:number
}
export function initial():State{
  return {preset:'delivery',algo:'bfs',prune:'none',tie:'newest',start:0,goal:6,hscale:1,height:'auto',t:-1,backward:false,island:-1,policy:false,
    h:{},cost:{},theta:0,stage:3,speed:65,edit:0,arc:0}
}
/** Arcs as drawn: one entry per unordered pair when the preset is undirected. */
export function drawnArcs(s:State){
  const p=presets[s.preset]
  const out:{u:number,v:number,cost:number,back:number|null,key:string,rough:boolean}[]=[]
  const seen=new Set<string>()
  const costOf=(u:number,v:number,c:number)=>s.cost[u+'-'+v]??c
  for(const [u,v,c] of p.arcs){
    const k=Math.min(u,v)+'-'+Math.max(u,v)
    if(seen.has(k))continue
    seen.add(k)
    const rev=p.arcs.find(a=>a[0]===v&&a[1]===u)
    const rough=!!p.rough?.some(r=>r[0]===Math.min(u,v)&&r[1]===Math.max(u,v))
    out.push({u,v,cost:costOf(u,v,c),back:rev?(p.directed?costOf(v,u,rev[2]):costOf(u,v,c)):null,key:u+'-'+v,rough})
  }
  return out
}
export function straight(p:Preset,goal:number){
  return p.pos.map(q=>Math.floor(Math.hypot(q[0]-p.pos[goal][0],q[1]-p.pos[goal][1])))
}
/** The heuristic before scaling. Book values belong to the book's goal; elsewhere fall back to zero. */
export function baseH(s:State){
  const p=presets[s.preset]
  const base=p.hmode==='straight'?straight(p,s.goal):s.goal===p.goal?p.h.slice():p.h.map(()=>0)
  return base.map((v,i)=>s.h[i]??v)
}
export function hNote(s:State){
  const p=presets[s.preset]
  if(p.hmode==='book'&&s.goal!==p.goal&&!Object.keys(s.h).length)return 'Book h is for goal '+p.names[p.goal]+'; using h = 0'
  return ''
}
export function build(s:State):Graph{
  const p=presets[s.preset]
  const arcs=p.arcs.map(([u,v,c])=>[u,v,s.cost[u+'-'+v]??(p.directed?c:s.cost[v+'-'+u]??c)] as [number,number,number])
  return graph(p.names,arcs,baseH(s),s.start,s.goal)
}
export function searchGraph(s:State){
  const g=build(s)
  return s.backward?inverse(g):g
}
export function laneSettings(s:State,a:Algo):{prune:Prune,note:string}{
  if(a==='bibfs'||a==='bidfs')return {prune:'none',note:a==='bibfs'?'explored sets':'stacks only'}
  if((a==='id'||a==='bnb')&&s.prune==='mpp')return {prune:'cycle',note:'cycle pruning (a closed list breaks depth-bounded search)'}
  return {prune:s.prune,note:''}
}
export type Model={g:Graph,run:Run,ctg:number[],policy:number[],race:{algo:Algo,run:Run,note:string}[],opt:number,consistent:[number,number][],admissible:number[],island?:{cost:number,path:number[]}}
let cache:{key:string,model:Model}|undefined
export function model(s:State):Model{
  const key=JSON.stringify([s.preset,s.algo,s.prune,s.tie,s.start,s.goal,s.hscale,s.backward,s.island,s.h,s.cost])
  if(cache?.key===key)return cache.model
  const base=build(s),g=s.backward?inverse(base):base
  const algo=s.backward&&(s.algo==='bibfs'||s.algo==='bidfs')?'bfs':s.algo
  const run=search(g,algo,laneSettings(s,algo).prune,s.tie,2000,s.backward?0:s.hscale)
  const ctg=costToGoal(base)
  const race=lanes.map(a=>{const {prune,note}=laneSettings(s,a);return {algo:a,run:search(base,a,prune,s.tie,2000,s.hscale),note}})
  const h=base.h.map(v=>v*s.hscale)
  const consistent=base.arcs.filter(([u,v,c])=>h[u]>c+h[v]+1e-9).map(([u,v])=>[u,v] as [number,number])
  const admissible=h.map((v,i)=>i).filter(i=>h[i]>ctg[i]+1e-9)
  let island:Model['island']
  if(s.island>=0&&s.island!==s.start&&s.island!==s.goal){
    const a=search(graph(base.names,base.arcs,base.h,s.start,s.island),'lcfs','mpp')
    const b=search(graph(base.names,base.arcs,base.h,s.island,s.goal),'lcfs','mpp')
    if(a.result!==null&&b.result!==null){
      const pa=a.paths[a.result],pb=b.paths[b.result]
      island={cost:pa.cost+pb.cost,path:[...pa.nodes,...pb.nodes.slice(1)]}
    }else island={cost:Infinity,path:[]}
  }
  const m={g,run,ctg,policy:policy(base,ctg),race,opt:ctg[s.start],consistent,admissible,island}
  cache={key,model:m}
  return m
}
/** Fastest travel time on the road map with straight-line distance over a chosen speed as h. */
export function roadModel(speed:number){
  const h=road.line.map(d=>d/speed)
  const arcs:[number,number,number][]=[]
  for(const r of road.roads)arcs.push([r.a,r.b,r.miles/r.mph],[r.b,r.a,r.miles/r.mph])
  const g=graph(road.names,arcs,h,0,road.goal)
  const fast=costToGoal(g)
  const run=search(g,'astar','mpp')
  const found=run.result===null?Infinity:run.paths[run.result].cost
  return {h,fast,over:h.map((v,i)=>v>fast[i]+1e-12),found,route:run.result===null?[]:run.paths[run.result].nodes,expanded:run.expanded}
}
