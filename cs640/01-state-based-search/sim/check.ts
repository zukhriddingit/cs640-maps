// Compares the live TypeScript search with the Python reference, event by event.
// Run from maps/:  node cs640/01-state-based-search/sim/check.ts
import {readFileSync} from 'node:fs'
import {graph,search,frontierAt,costToGoal,type Algo,type Prune,type Tie} from '../src/search.ts'
const dir=new URL('../data/',import.meta.url)
const G=JSON.parse(readFileSync(new URL('graphs.json',dir),'utf8'))
const ref=JSON.parse(readFileSync(new URL('reference.json',dir),'utf8'))
const graphs:Record<string,ReturnType<typeof graph>>={}
for(const [k,v] of Object.entries<any>(G))graphs[k]=graph(v.names,v.arcs,v.h,v.start,v.goal)
let bad=0,events=0
for(const r of ref){
  const g=graphs[r.graph]
  const run=search(g,r.algo as Algo,r.prune as Prune,r.tie as Tie,2000)
  const path=run.result===null?null:run.paths[run.result]
  const mine={expanded:run.expanded,discarded:run.discarded,cycle:run.cycle,generated:run.paths.length,maxFrontier:run.maxFrontier,halted:run.halted,path:path?path.nodes:null,cost:path?path.cost:null}
  const want=r.summary
  for(const k of Object.keys(mine) as (keyof typeof mine)[])if(JSON.stringify(mine[k])!==JSON.stringify(want[k])){bad++;console.log('summary',r.graph,r.algo,r.prune,r.tie,k,mine[k],want[k])}
  if(run.events.length!==r.events.length){bad++;console.log('length',r.graph,r.algo,r.prune,run.events.length,r.events.length);continue}
  // Rebuilding every frontier is quadratic: check the first 300 events of each run.
  for(let i=0;i<Math.min(300,run.events.length);i++){
    const e=run.events[i],[kind,nodes,front,size]=r.events[i]
    const f=frontierAt(run,g,i+1)
    const got=[e.kind,e.path>=0?run.paths[e.path].nodes:[],f.slice(0,6).map(q=>run.paths[q].nodes),f.length]
    events++
    if(JSON.stringify(got)!==JSON.stringify([kind,nodes,front,size])){bad++;console.log('event',r.graph,r.algo,r.prune,r.tie,i,JSON.stringify(got),JSON.stringify([kind,nodes,front,size]));break}
  }
}
const ctg=costToGoal(graphs.delivery)
if(JSON.stringify(ctg.map(v=>isFinite(v)?v:-1))!==JSON.stringify([11,12,11,7,-1,9,0,3,4])){bad++;console.log('cost_to_goal',ctg)}
console.log(ref.length+' runs, '+events+' events compared, '+bad+' mismatches')
process.exit(bad?1:0)
