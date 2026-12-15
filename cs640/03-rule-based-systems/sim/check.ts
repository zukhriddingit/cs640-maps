// Runs the browser's TypeScript engine on every program and compares it with the independent
// Python reference (data/expected.json). Run from the map folder:  node sim/check.ts
import {readFileSync} from 'node:fs'
import {parse,forward,sld,worlds,conflicts,explanations,unifyTrace} from '../src/logic.ts'

const programs=JSON.parse(readFileSync('data/programs.json','utf8'))
const expected=JSON.parse(readFileSync('data/expected.json','utf8'))
let failures=0,checks=0
const eq=(a:unknown,b:unknown,what:string)=>{
 checks++
 const x=JSON.stringify(a),y=JSON.stringify(b)
 if(x!==y){failures++;console.log('MISMATCH',what,'\n  ts:',x,'\n  py:',y)}
}
const sortRows=(r:string[][])=>[...r].sort((a,b)=>JSON.stringify(a)<JSON.stringify(b)?-1:1)
for(const [key,p] of Object.entries<any>(programs)){
 const prog=parse(p.text),E=expected[key]
 eq(prog.errors,[],key+' parses')
 const f=forward(prog)
 if(Array.isArray(E.fixpoint))eq([...f.facts.keys()].sort(),E.fixpoint,key+' fixed point')
 if(E.fixpoint===null)eq(f.unstratified!==null,true,key+' not stratified')
 for(const q of p.queries){
  const body=parse('?- '+q+'.').queries[0].body
  const first=sld(prog,body,{all:false}),every=sld(prog,body,{all:true})
  const e=E.queries[q]
  eq(first.answers,e.first,key+' '+q+' first answer')
  eq(first.cut,e.firstCut,key+' '+q+' first gives up')
  eq(sortRows(every.answers),e.all,key+' '+q+' all answers')
  eq(every.cut,e.allCut,key+' '+q+' all gives up')
 }
 if(E.worlds){
  const w=worlds(prog)!
  eq(w.atoms,E.worlds.atoms,key+' atoms')
  eq(w.models,E.worlds.models,key+' models')
  eq(w.entailed,E.worlds.entailed,key+' entailed')
 }
 if(E.conflicts){
  const c=conflicts(prog)
  eq(sortRows(c.conflicts.map(x=>[...x].sort())),E.conflicts,key+' conflicts')
  eq(sortRows(c.diagnoses.map(x=>[...x].sort())),E.diagnoses,key+' diagnoses')
  for(const q of p.queries)eq(sortRows(explanations(prog,q.split(',').map((s:string)=>s.trim())).map(x=>[...x].sort())),E.explanations[q],key+' explanations '+q)
 }
}
// Things the map states in prose, checked against the engine itself
const pm510=forward(parse(programs.pm510.text))
eq(pm510.events.map(e=>e.key),['d','e','c','b','a'],'Ex 5.10 trace order d,e,c,b,a (fair selection)')
eq(pm510.events.map(e=>e.level),[0,0,1,1,2],'Ex 5.10 storeys')
const anc=forward(parse(programs.ancestor.text))
eq(anc.facts.get('ancestor(mary,john)')!.level,3,'ancestor(mary,john) storey')
const left=sld(parse(programs.ancestor.text),parse('?- ancestor(mary,john).').queries[0].body)
eq(left.nodes.length>40&&left.nodes.every(n=>n.status!=='success'),true,'left recursion never answers')
eq(left.nodes.slice(0,4).map(n=>n.goals.length),[1,2,3,4],'left recursion: the goal list grows by one each step')
eq(unifyTrace(parse('p(X,Y,Y).').clauses[0].head,parse('p(a,Z,b).').clauses[0].head).mgu,['X/a','Y/b','Z/b'],'Ex 15.21 MGU')
eq(unifyTrace(parse('p(a,Y,Y).').clauses[0].head,parse('p(Z,Z,b).').clauses[0].head).mgu,null,'Ex 15.21 failure')
const occ=parse(programs.occurs.text),occq=parse('?- lt(Y,Y).').queries[0].body
eq(sld(occ,occq,{occursCheck:true}).answers.length,0,'occurs check on: lt(Y,Y) fails')
eq(sld(occ,occq,{occursCheck:false}).answers.length,1,'occurs check off: lt(Y,Y) wrongly succeeds')
const broken=forward(parse(programs.pm510.text),{broken:'unsound'})
eq([...broken.facts.keys()].includes('g'),true,'unsound prover derives g')
const lazy=forward(parse(programs.pm510.text),{broken:'incomplete'})
eq([...lazy.facts.keys()].sort(),['c','d','e'],'incomplete prover misses a and b')
const fairProg=parse(programs.fair.text)
eq(forward(fairProg,{budget:60,fair:true}).facts.has('a'),true,'Ex 15.28 fair order derives a')
eq(forward(fairProg,{budget:60,fair:false}).facts.has('a'),false,'Ex 15.28 unfair order never derives a')
eq(forward(fairProg,{budget:60}).stopped,true,'Ex 15.28 bottom-up does not reach a fixed point')
console.log(checks+' checks, '+failures+' mismatches')
if(failures)process.exit(1)
