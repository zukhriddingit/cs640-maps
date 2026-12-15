// Live TypeScript against the Python solution. Run from maps/: node cs640/04-adversarial-search/sim/check.ts
import {readFileSync} from 'node:fs'
import {fromRaw,alphabeta,minimax,reorder,uniformCosts,search,depthLimited,analyze,vcg,sharing,parse,toText,snapshot,boardTree,moves,type Game} from '../src/model.ts'
import {games} from '../src/presets.ts'
const D=JSON.parse(readFileSync(new URL('../data/solved.json',import.meta.url),'utf8'))
let n=0
function eq(a:unknown,b:unknown,what:string){
  const x=JSON.stringify(a),y=JSON.stringify(b)
  if(x!==y)throw Error(what+': '+x+' ≠ '+y)
  n++
}
const pathOf=(t:ReturnType<typeof fromRaw>,ids:number[])=>ids.map(i=>t.nodes[i].path)
for(const key of ['deck','book','qbf']){
  const t=fromRaw(D[key].tree,key!=='qbf'),tr=alphabeta(t)
  eq(tr.value,D[key].value,key+' value')
  eq(pathOf(t,tr.visited),D[key].visited,key+' visited')
  eq(pathOf(t,tr.pruned),D[key].pruned,key+' pruned')
  // Replaying every event ends with every node done or pruned, and the root equal to the value.
  const s=snapshot(t,tr,tr.events.length)
  eq(s.st[0].value,tr.value,key+' snapshot root')
  if(key!=='book')eq(s.st.every((x,i)=>x.status==='done'||x.status==='pruned'||t.nodes[i].leaf&&tr.pruned.includes(i)),true,key+' snapshot complete')
}
eq(minimax(fromRaw(D.deck.tree))[0],6,'deck minimax')
for(const p of D.probes){
  const tr=alphabeta(fromRaw(D.deck.tree),p.window[0],p.window[1])
  eq([tr.value,tr.visited.length],[p.value,p.visited],'probe '+p.window)
}
// Perfect ordering reaches Knuth and Moore's count on random trees.
for(const [b,d] of [[2,4],[3,3],[3,4],[4,4],[3,6]]){const c=uniformCosts(b,d);eq(c.best,c.perfect,'perfect order b'+b+' d'+d)}
const t=fromRaw(D.deck.tree)
for(const how of ['shuffle','best','worst'] as const)eq(alphabeta(reorder(t,how,5)).value,6,'reordered value '+how)
eq(alphabeta(reorder(t,'best')).visited.length<=alphabeta(t).visited.length,true,'best order prunes at least as much')
// Parsing round trip.
const parsed=parse(toText(t));eq(JSON.stringify(parsed.raw),JSON.stringify(D.deck.tree),'parse round trip')
eq(!!parse('((1,2),(3').error,true,'parse error')
// Tic-tac-toe.
const E='.........'
for(const mode of ['minimax','ab','best','first'] as const){
  const c={calls:0,leaves:0},v=search(E,mode,c)
  eq({value:v,calls:c.calls,leaves:c.leaves},D.ttt[mode],'ttt '+mode)
}
for(const r of D.deepening){
  const x=depthLimited(E,r.depth)
  eq([x.value,x.best,x.calls],[r.value,r.move,r.calls],'deepening '+r.depth)
  eq(x.cells,r.cells,'deepening cells '+r.depth)
}
eq(JSON.stringify(boardTree(D.position.board)),JSON.stringify(D.position.tree),'position tree')
// Normal-form games.
const find=(name:string)=>games.find(g=>g.name.startsWith(name))!
const kick=analyze(find('Penalty kick'))
eq([kick.maximin,kick.minimax],D.kick.pure,'kick pure maximin/minimax')
eq(kick.equilibria.map(e=>[e.p[1],e.q[1],+e.u[0].toFixed(6)]),[[.4,.3,.48]],'kick mixed NE')
const dom=analyze(find('Elimination'))
eq(dom.steps.map(s=>[s.player,s.index,'pure' in s.by?s.by.pure:s.by.mix]),[[0,2,0],[1,2,[0,1,.5]],[0,1,0],[1,1,0]],'14.15 elimination order')
eq(dom.pure,[[0,0]],'14.15 NE')
for(const [k,v] of Object.entries(D.nash) as [string,number[][]][]){
  const g=games.find(g=>g.source.includes(k==='14.13'?'Ex. 14.13':'Ex. '+k)||g.source.includes('Exercise '+k))
  if(!g)throw Error('missing preset '+k)
  eq(analyze(g).pure,v,'pure NE '+k)
}
const hd=analyze(find('Hawk')),R=games.find(g=>g.name.startsWith('Hawk'))!
eq(hd.equilibria.length,3,'hawk-dove three equilibria')
const fs=analyze(find('Football'))
eq(fs.equilibria.find(e=>!e.pure)!.p.map(x=>+x.toFixed(6)),[+(2/3).toFixed(6),+(1/3).toFixed(6)],'football mixed')
eq(analyze(find('Rock')).equilibria.map(e=>e.p.map(x=>+x.toFixed(6))),[[.333333,.333333,.333333]],'RPS uniform')
// Mechanisms.
eq(vcg(D.vcg.true),D.vcg.honest,'VCG honest')
eq(vcg([[0,2,10],[3,4,0],[11,7,6]]),D.vcg.lie,'VCG lie')
eq(sharing([false,true,true],false).choice,1,'Example 14.6 share')
eq(sharing([true,true,true],false).choice,0,'Example 14.6 keep')
eq(sharing([false,true,true],true).perfect,false,'bribe makes rejection not subgame perfect')
eq(sharing([false,true,true],true).nash,true,'rejection still a Nash equilibrium')
void R
{const seen=new Set<string>();const go=(p:string)=>{if(seen.has(p))return;seen.add(p);for(const [,q] of moves(p))go(q)};go('.........')
 eq(seen.size,5478,'distinct tic-tac-toe positions (transposition table size quoted in the tour)')}
console.log(n+' checks passed: TypeScript agrees with sim/solve.py')
