// Every search strategy of AIFCA chapter 3, run live on whatever graph the student has built.
// Mirrors sim/search.py rule for rule; src/check.ts compares the two on data/reference.json.
//  * The frontier holds paths. The goal test happens when a path is selected (§3.4).
//  * expanded = selected, not a goal, not discarded by pruning. Dead ends count.
//  * Depth-first pushes neighbours in reverse so the first one is on top (Ex 3.10).
//  * Priority queues break ties toward the newest path by default: that reproduces Ex 3.13 and 3.16.

export type Graph={names:string[],n:number,arcs:[number,number,number][],adj:[number,number][][],h:number[],start:number,goal:number}
export type Algo='bfs'|'dfs'|'hdfs'|'id'|'lcfs'|'greedy'|'astar'|'bnb'|'bibfs'|'bidfs'
export type Prune='none'|'cycle'|'mpp'
export type Tie='newest'|'oldest'|'lowh'
export type Path={nodes:number[],cost:number,parent:number,side:number,born:number}
export type Kind='expand'|'dead'|'goal'|'closed'|'bound'|'better'|'restart'|'meet'|'exhausted'
export type Event={kind:Kind,path:number,added:number[],bound?:number,side?:number}
export type Run={algo:Algo,prune:Prune,tie:Tie,hscale:number,paths:Path[],events:Event[],expanded:number,discarded:number,cycle:number,
  maxFrontier:number,halted:boolean,result:number|null,roots:number[]}

export function graph(names:string[],arcs:[number,number,number][],h:number[],start:number,goal:number):Graph{
  const n=names.length,adj:[number,number][][]=Array.from({length:n},()=>[])
  for(const [u,v,c] of arcs)adj[u].push([v,c])
  for(const row of adj)row.sort((a,b)=>a[0]-b[0])
  return {names,n,arcs,adj,h,start,goal}
}
export function inverse(g:Graph):Graph{
  return graph(g.names,g.arcs.map(([u,v,c])=>[v,u,c] as [number,number,number]),g.h.map(()=>0),g.goal,g.start)
}
export function pathCost(g:Graph,nodes:number[]){
  let c=0
  for(let i=1;i<nodes.length;i++)c+=Math.min(...g.adj[nodes[i-1]].filter(([v])=>v===nodes[i]).map(([,w])=>w))
  return c
}
/** cost_to_goal by dynamic programming: lowest-cost-first from the goal on the inverse graph (§3.8.2). */
export function costToGoal(g:Graph){
  const best=new Array<number>(g.n).fill(Infinity),done=new Array<boolean>(g.n).fill(false)
  const radj:[number,number][][]=Array.from({length:g.n},()=>[])
  for(const [u,v,c] of g.arcs)radj[v].push([u,c])
  best[g.goal]=0
  for(;;){
    let u=-1
    for(let i=0;i<g.n;i++)if(!done[i]&&best[i]<Infinity&&(u<0||best[i]<best[u]))u=i
    if(u<0)break
    done[u]=true
    for(const [p,c] of radj[u])if(best[u]+c<best[p])best[p]=best[u]+c
  }
  return best
}
/** Best successor of every node given cost_to_goal (the policy of §3.8.2). */
export function policy(g:Graph,ctg:number[]){
  return g.adj.map((row,u)=>{
    if(u===g.goal||!isFinite(ctg[u]))return -1
    let best=-1,val=Infinity
    for(const [v,c] of row)if(c+ctg[v]<val){val=c+ctg[v];best=v}
    return best
  })
}

function hOf(g:Graph,p:Path,hscale:number){return g.h[p.nodes[p.nodes.length-1]]*hscale}
function keyOf(algo:Algo,g:Graph,p:Path,hscale:number){
  if(algo==='lcfs')return p.cost
  if(algo==='greedy')return hOf(g,p,hscale)
  if(algo==='astar')return p.cost+hOf(g,p,hscale)
  return 0
}
/** Comparator giving the selection order: negative when a is selected before b. */
export function comparator(run:Run,g:Graph):(a:number,b:number)=>number{
  const {algo,tie,hscale,paths}=run
  if(algo==='bfs'||algo==='bibfs')return (a,b)=>paths[a].side-paths[b].side||paths[a].born-paths[b].born
  if(algo==='dfs'||algo==='hdfs'||algo==='id'||algo==='bnb'||algo==='bidfs')return (a,b)=>paths[a].side-paths[b].side||paths[b].born-paths[a].born
  return (a,b)=>{
    const pa=paths[a],pb=paths[b]
    const d=keyOf(algo,g,pa,hscale)-keyOf(algo,g,pb,hscale)
    if(d)return d
    if(tie==='oldest')return pa.born-pb.born
    if(tie==='lowh'){
      const e=g.h[pa.nodes[pa.nodes.length-1]]-g.h[pb.nodes[pb.nodes.length-1]]
      if(e)return e
    }
    return pb.born-pa.born
  }
}
class Heap{
  items:number[]=[]
  less:(a:number,b:number)=>number
  constructor(less:(a:number,b:number)=>number){this.less=less}
  get size(){return this.items.length}
  push(x:number){
    const a=this.items;a.push(x)
    let i=a.length-1
    while(i>0){const p=(i-1)>>1;if(this.less(a[i],a[p])>=0)break;[a[i],a[p]]=[a[p],a[i]];i=p}
  }
  pop(){
    const a=this.items,top=a[0],last=a.pop()!
    if(a.length){
      a[0]=last
      let i=0
      for(;;){
        const l=2*i+1,r=l+1
        let m=i
        if(l<a.length&&this.less(a[l],a[m])<0)m=l
        if(r<a.length&&this.less(a[r],a[m])<0)m=r
        if(m===i)break
        ;[a[i],a[m]]=[a[m],a[i]];i=m
      }
    }
    return top
  }
}
function fresh(algo:Algo,prune:Prune,tie:Tie,hscale:number):Run{
  return {algo,prune,tie,hscale,paths:[],events:[],expanded:0,discarded:0,cycle:0,maxFrontier:1,halted:true,result:null,roots:[]}
}
function add(run:Run,nodes:number[],cost:number,parent:number,side=0){
  run.paths.push({nodes,cost,parent,side,born:run.paths.length})
  return run.paths.length-1
}

function generic(g:Graph,algo:Algo,prune:Prune,tie:Tie,cap:number,hscale:number){
  const run=fresh(algo,prune,tie,hscale)
  const root=add(run,[g.start],0,-1);run.roots=[root]
  const cmp=comparator(run,g)
  // A FIFO queue, a LIFO stack or a priority queue: line 13 of Fig 3.5.
  const queue:number[]=[root];let head=0
  const heap=new Heap(cmp);if(algo!=='bfs'&&algo!=='dfs'&&algo!=='hdfs')heap.push(root)
  const lifo=algo==='dfs'||algo==='hdfs',fifo=algo==='bfs',pq=!lifo&&!fifo
  const size=()=>pq?heap.size:lifo?queue.length:queue.length-head
  const explored=new Set<number>()
  while(size()){
    if(run.events.length>=cap){run.halted=false;return run}
    const pid=pq?heap.pop():lifo?queue.pop()!:queue[head++]
    const p=run.paths[pid],end=p.nodes[p.nodes.length-1]
    if(prune==='mpp'){
      if(explored.has(end)){run.discarded++;run.events.push({kind:'closed',path:pid,added:[]});continue}
      explored.add(end)
    }
    if(end===g.goal){run.result=pid;run.events.push({kind:'goal',path:pid,added:[]});return run}
    run.expanded++
    let nbrs=g.adj[end].slice()
    if(algo==='hdfs')nbrs.sort((a,b)=>(g.h[b[0]]*hscale-g.h[a[0]]*hscale)||b[0]-a[0])
    else if(algo!=='bfs')nbrs.reverse()
    const added:number[]=[]
    for(const [v,c] of nbrs){
      if(prune==='cycle'&&p.nodes.includes(v)){run.cycle++;continue}
      const q=add(run,[...p.nodes,v],p.cost+c,pid)
      if(pq)heap.push(q);else queue.push(q)
      added.push(q)
    }
    run.maxFrontier=Math.max(run.maxFrontier,size())
    run.events.push({kind:added.length?'expand':'dead',path:pid,added})
  }
  run.events.push({kind:'exhausted',path:-1,added:[]})
  return run
}

function deepening(g:Graph,prune:Prune,cap:number){
  const run=fresh('id',prune,'newest',1)
  for(let bound=0;;bound++){
    let hit=false
    const root=add(run,[g.start],0,-1);run.roots.push(root)
    const stack=[root]
    run.events.push({kind:'restart',path:root,added:[],bound})
    while(stack.length){
      if(run.events.length>=cap){run.halted=false;return run}
      const pid=stack.pop()!,p=run.paths[pid],end=p.nodes[p.nodes.length-1],depth=p.nodes.length-1
      if(depth===bound){
        if(end===g.goal){run.result=pid;run.events.push({kind:'goal',path:pid,added:[],bound});return run}
        run.expanded++
        if(g.adj[end].length)hit=true
        run.events.push({kind:g.adj[end].length?'bound':'dead',path:pid,added:[],bound})
        continue
      }
      run.expanded++
      const added:number[]=[]
      for(const [v,c] of g.adj[end].slice().reverse()){
        if(prune==='cycle'&&p.nodes.includes(v)){run.cycle++;continue}
        const q=add(run,[...p.nodes,v],p.cost+c,pid)
        stack.push(q);added.push(q)
      }
      run.maxFrontier=Math.max(run.maxFrontier,stack.length)
      run.events.push({kind:added.length?'expand':'dead',path:pid,added,bound})
    }
    if(!hit){run.events.push({kind:'exhausted',path:-1,added:[],bound});return run}
  }
}

function branchAndBound(g:Graph,prune:Prune,cap:number,bound0:number,hscale:number){
  const run=fresh('bnb',prune,'newest',hscale)
  let bound=bound0,best:number|null=null
  const root=add(run,[g.start],0,-1);run.roots=[root]
  const stack=[root]
  while(stack.length){
    if(run.events.length>=cap){run.halted=false;run.result=best;return run}
    const pid=stack.pop()!,p=run.paths[pid],end=p.nodes[p.nodes.length-1]
    if(p.cost+g.h[end]*hscale>=bound){run.discarded++;run.events.push({kind:'bound',path:pid,added:[],bound});continue}
    if(end===g.goal){best=pid;bound=p.cost;run.events.push({kind:'better',path:pid,added:[],bound});continue}
    run.expanded++
    const added:number[]=[]
    for(const [v,c] of g.adj[end].slice().reverse()){
      if(prune==='cycle'&&p.nodes.includes(v)){run.cycle++;continue}
      const q=add(run,[...p.nodes,v],p.cost+c,pid)
      stack.push(q);added.push(q)
    }
    run.maxFrontier=Math.max(run.maxFrontier,stack.length)
    run.events.push({kind:added.length?'expand':'dead',path:pid,added,bound})
  }
  run.result=best
  run.events.push({kind:'exhausted',path:-1,added:[],bound})
  return run
}

function bidirectional(g:Graph,kind:'bfs'|'dfs',cap:number){
  const run=fresh(kind==='bfs'?'bibfs':'bidfs','none','newest',1)
  const graphs=[g,inverse(g)],roots=[g.start,g.goal]
  const fronts=[[add(run,[g.start],0,-1,0)],[add(run,[g.goal],0,-1,1)]]
  run.roots=[fronts[0][0],fronts[1][0]]
  const explored=[new Map<number,number>(),new Map<number,number>()]
  const ordered=(side:number)=>kind==='bfs'?fronts[side].slice():fronts[side].slice().reverse()
  function find(side:number,v:number):number[]|null{
    for(const q of ordered(side)){const nodes=run.paths[q].nodes;if(nodes[nodes.length-1]===v)return nodes.slice()}
    if(kind==='bfs'&&explored[side].has(v))return run.paths[explored[side].get(v)!].nodes.slice()
    if(v===roots[side])return [v]
    return null
  }
  if(g.start===g.goal){run.result=fronts[0][0];run.events.push({kind:'goal',path:fronts[0][0],added:[],side:0});return run}
  let side=0
  while(fronts[0].length||fronts[1].length){
    if(run.events.length>=cap){run.halted=false;return run}
    if(!fronts[side].length)side=1-side
    const fr=fronts[side]
    const pid=kind==='bfs'?fr.shift()!:fr.pop()!
    const p=run.paths[pid],end=p.nodes[p.nodes.length-1]
    if(kind==='bfs'){
      if(explored[side].has(end)){run.discarded++;run.events.push({kind:'closed',path:pid,added:[],side});side=1-side;continue}
      explored[side].set(end,pid)
    }
    run.expanded++
    let nbrs=graphs[side].adj[end]
    if(kind!=='bfs')nbrs=nbrs.slice().reverse()
    const added:number[]=[]
    let met:number[]|null=null
    for(const [v,c] of nbrs){
      if(p.nodes.includes(v)){run.cycle++;continue}
      const q=add(run,[...p.nodes,v],p.cost+c,pid,side)
      fr.push(q);added.push(q)
      const other=find(1-side,v)
      if(other){
        const mine=run.paths[q].nodes.slice()
        const [fwd,bwd]=side===0?[mine,other]:[other,mine]
        met=[...fwd,...bwd.slice().reverse().slice(1)]
        break
      }
    }
    run.maxFrontier=Math.max(run.maxFrontier,fronts[0].length+fronts[1].length)
    if(met){
      const r=add(run,met,pathCost(g,met),pid,2)
      run.result=r
      run.events.push({kind:'meet',path:pid,added,side})
      return run
    }
    run.events.push({kind:added.length?'expand':'dead',path:pid,added,side})
    side=1-side
  }
  run.events.push({kind:'exhausted',path:-1,added:[]})
  return run
}

export function search(g:Graph,algo:Algo,prune:Prune='none',tie:Tie='newest',cap=2000,hscale=1,bound0=Infinity):Run{
  if(algo==='id')return deepening(g,prune,cap)
  if(algo==='bnb')return branchAndBound(g,prune,cap,bound0,hscale)
  if(algo==='bibfs')return bidirectional(g,'bfs',cap)
  if(algo==='bidfs')return bidirectional(g,'dfs',cap)
  return generic(g,algo,prune,tie,cap,hscale)
}

/** The frontier after the first t events, in selection order (next to be selected first). */
export function frontierAt(run:Run,g:Graph,t:number){
  const live=new Set<number>(run.algo==='id'?[]:run.roots)
  for(let i=0;i<t&&i<run.events.length;i++){
    const e=run.events[i]
    if(e.kind==='restart'){live.clear();live.add(e.path);continue}
    if(e.path>=0)live.delete(e.path)
    for(const q of e.added)live.add(q)
  }
  return [...live].sort(comparator(run,g))
}
export function bestBound(run:Run,t:number){
  let b:number|undefined
  for(let i=0;i<t&&i<run.events.length;i++)if(run.events[i].bound!==undefined)b=run.events[i].bound
  return b
}
export const label=(g:Graph,nodes:number[])=>nodes.map(i=>g.names[i]).join(g.names.some(s=>s.length>1)?'·':'')
