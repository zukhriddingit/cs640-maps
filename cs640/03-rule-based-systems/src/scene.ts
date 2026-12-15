// One table, one inference engine. Facts stand on the bottom row; every inference stacks a card on the
// cards it rests on, so height is proof depth. The engine in logic.ts computes everything drawn here.
import * as T from 'three'
import type {World,Block,Path,Ref,View,Detail,XYZ} from '../../../engine/index.ts'
import {cell} from '../../../engine/index.ts'
import {parse,forward,sld,worlds,conflicts,explanations,propositional,termStr,litsStr,clauseStr,answerClause,pred,
 type Program,type Forward,type Search,type Term} from './logic.ts'
import programs from '../data/programs.json'

export type Preset={zone:string,title:string,source:string,text:string,queries:string[],note:string}
export const presets=programs as Record<string,Preset>
export type BenchKey='A'|'B'|'C'|'D'
export type Broken='none'|'unsound'|'incomplete'
export type Bench={
 key:BenchKey,title:string,preset:string,text:string,prog:Program,fwd:Forward,shown:number,
 query:string,search:Search|null,revealed:number,budget:number,depth:number,broken:Broken,occurs:boolean,fair:boolean,all:boolean,
 upto:number,world:number,observation:string,edited:boolean
}
const titles:Record<BenchKey,string>={A:'Propositional bench',B:'Relational bench',C:'Cyc bench',D:'Assumptions bench'}
export const defaults:Record<BenchKey,string>={A:'pm510',B:'ancestor',C:'smile',D:'diagnosis'}
export const benchPresets:Record<BenchKey,string[]>={
 A:['light','pm510','pm512','pm513','house','housebug','pm529'],
 B:['family','ancestor','ancestor2','ancestor3','geo','shakira','penguin','foo','flounder','occurs','append','fair'],
 C:['smile'],
 D:['diagnosis','alarm','wheeze']
}
function blank(key:BenchKey):Bench{
 const p=presets[defaults[key]]
 return {key,title:titles[key],preset:defaults[key],text:p.text,prog:parse(p.text),fwd:{events:[],facts:new Map(),stopped:false,unstratified:null,constants:[]},
  shown:0,query:p.queries[0]??'',search:null,revealed:0,budget:key==='B'?90:60,depth:key==='C'?24:key==='A'?16:12,broken:'none',occurs:true,fair:true,all:false,
  upto:-1,world:-1,observation:p.queries[0]??'',edited:false}
}
export const benches:Record<BenchKey,Bench>={A:blank('A'),B:blank('B'),C:blank('C'),D:blank('D')}

// ---------------------------------------------------------------- geometry
// The proof row: every bench's tower and tree stand upright, side by side, on one plinth of facts.
// The tower rises from the facts (bottom-up); the tree hangs from the question down to "yes" (top-down).
const ROW_Z=0,PLINTH_D=2.1,GAP=3.2,WING=7
// the propositional bench is the landmark: drawn BIG times the wings' scale
const BIG=2.1,AGAP=GAP*1.3
const pd=(key:string)=>key==='A'?PLINTH_D*BIG:PLINTH_D
// the derived-against-entailed strip sits just in front of the A plinth; the worlds in front of that
const CMP_Z=ROW_Z+.2+PLINTH_D*BIG/2+.6,cmpW=(n:number)=>Math.min(1.3,15/n)
type Scale={H:number,maxW:number,tall:number,th:number,tree:number,sy:number,treeH:number}
// H: card height; cards are as wide as their text needs (atom large, clause small), up to maxW
const SCALE:Record<string,Scale>={A:{H:3.2*BIG,maxW:11*BIG,tall:15*BIG,th:1.4*BIG,tree:15*BIG,sy:3.2*BIG,treeH:2*BIG},B:{H:.95,maxW:6.5,tall:5.5,th:.7,tree:6,sy:1.1,treeH:.8},C:{H:.95,maxW:6.5,tall:6,th:.7,tree:6,sy:1.1,treeH:.8}}
const MONO_W=.6 // a monospace glyph is about 0.6 of the font size wide
// Positions are set by render(): the A row is centred, the wings sit beside it at a fixed gap.
export const POS={aLeft:-10,aRight:10,towerA:0,aMid:0,wHalf:6,bLeft:18,bTower:24,cyc:[30,-16] as [number,number]}
// "True, derived, in the set": a raised white cell with a small brick marker. False stays white and low.
const on=()=>off(),off=()=>B?.mode==='night'?'#262A30':'#FFFFFF'
const cells=(test:(i:number)=>boolean)=>({quantity:'custom' as const,tint:(i:number)=>test(i)?on():off(),max:1})
export const san=(s:string)=>s.replace(/[^\w]+/g,'.').replace(/^\.|\.$/g,'')||'x'

// ---------------------------------------------------------------- bridge into the engine's world
type Entry={mesh:T.InstancedMesh,spec:Block,box:T.Box3}
type Link={spec:Path,curve:T.Curve<T.Vector3>,line:T.Object3D}
type Bridge={cam:T.PerspectiveCamera,ctx:CanvasRenderingContext2D,w:number,h:number,focus:Set<string>,blocks:Map<string,Entry>,links:Map<string,Link>,
 labels:{x:number,y:number,w:number,id:string}[],hover?:Ref,selected?:Ref,mode:'light'|'night',colors:Record<string,string>,paint:()=>void,stale:boolean,
 orbit:{target:T.Vector3},view?:View}
export type Lab={world:World,refresh:()=>void,family:string}
let lab:Lab
let B:Bridge
type Label={lines:string[],w:number,d:number,plane:'xz'|'xy',mark?:string,dim?:boolean}
const texts=new Map<string,Label>()
type Grid={interp?:{n:number,bit:(i:number,k:number)=>boolean,label:(k:number)=>string},on?:(i:number)=>boolean,caption?:(i:number)=>string,rows?:string[],cols?:string[],marks?:(i:number)=>string|undefined,title?:string,flat?:boolean}
const grids=new Map<string,Grid>()
const edgeText=new Map<string,string>()
const owned:Record<string,Set<string>>={}
const made=new Set<string>()

function add(b:Block){lab.world.block(b);made.add(b.id)}
function link(p:Path){lab.world.path(p);made.add(p.id)}
function begin(){made.clear()}
function finish(group:string){
 const old=owned[group]??new Set<string>()
 const gone=[...old].filter(id=>!made.has(id))
 for(const id of gone.filter(id=>lab.world.has(id)&&B.links.has(id)))lab.world.remove(id)
 for(const id of gone)if(lab.world.has(id))lab.world.remove(id)
 for(const id of gone){texts.delete(id);grids.delete(id);edgeText.delete(id)}
 const fresh=[...made].filter(id=>!old.has(id))
 owned[group]=new Set(made)
 // New pieces join the current focus when their zone is in focus, so a run never paints dimmed cards.
 if(B.focus.size&&fresh.length){
  const anchor=[...made].find(id=>B.focus.has(id))
  if(anchor)for(const id of fresh)B.focus.add(id)
 }
}
const rest=(id:string,label:string,at:XYZ,size:[number,number],thickness:number,detail:(i:number)=>Detail,plane:'xz'|'xy'='xz',extra:Partial<Block>={}):Block=>
 ({id,label,color:'#FFFFFF',quantity:'rest',at,size,cols:1,values:[1],thickness,detail,plane,gap:0,...extra})

// ---------------------------------------------------------------- bench computation
export function load(key:BenchKey,preset:string,keepQuery=false){
 const b=benches[key],p=presets[preset]
 b.preset=preset;b.text=p.text;b.edited=false
 if(!keepQuery){b.query=p.queries[0]??'';b.observation=p.queries[0]??''}
 b.upto=-1;b.world=-1
 compute(key)
}
export function setText(key:BenchKey,text:string){
 const b=benches[key];b.text=text;b.edited=text!==presets[b.preset]?.text
 compute(key)
}
export function compute(key:BenchKey){
 const b=benches[key]
 b.prog=parse(b.text)
 b.fwd=forward(b.prog,{budget:key==='A'||key==='C'?80:Math.min(48,b.budget),fair:b.fair,broken:key==='A'?b.broken:'none'})
 b.shown=b.fwd.events.length
 ask(key)
}
export function ask(key:BenchKey){
 const b=benches[key]
 const q=parse('?- '+b.query.replace(/^\s*\?-\s*/,'').replace(/\.\s*$/,'')+'.')
 if(!b.query.trim()||q.errors.length||!q.queries.length){b.search=null;b.revealed=0;return q.errors[0]??''}
 b.search=sld(b.prog,q.queries[0].body,{budget:b.budget,maxDepth:b.depth,all:b.all,occursCheck:b.occurs})
 b.revealed=b.search.nodes.length
 return ''
}
export const queryErrors=(text:string)=>parse('?- '+text.replace(/^\s*\?-\s*/,'').replace(/\.\s*$/,'')+'.').errors

for(const k of ['A','B','C','D'] as BenchKey[])compute(k)

// ---------------------------------------------------------------- the tower (bottom-up), standing
/** The clause instance that produced a derived atom, written the slides' way: a ← b ∧ c, facts as d. */
function because(e:{key:string,premises:string[],negated:string[]}){
 const body=[...e.premises,...e.negated.map(n=>'∼'+n)]
 return body.length?e.key+' ← '+body.join(' ∧ '):e.key+'.'
}
function towerLayout(key:BenchKey){
 const f=benches[key].fwd,S=SCALE[key]
 const per=new Map<number,number>()
 for(const e of f.events)per.set(e.level,(per.get(e.level)??0)+1)
 const L=Math.max(1,...f.events.map(e=>e.level+1))
 const H=Math.max(.3,Math.min(S.H,S.tall/L/1.28)),ST=H*1.28
 // the relational and Cyc towers are wide and far from the camera: give their atoms room to stay whole at the smallest font
 const big=(key==='A'?.4:.55)*H,small=.25*H
 const wOf=(e:typeof f.events[number])=>Math.min(S.maxW,Math.max(e.key.length*MONO_W*big,because(e).length*MONO_W*small)+.4*H)
 const w=new Map(f.events.map(e=>[e.key,wOf(e)]))
 const gap=.35*H
 // storey 0 in program order; every other card as close as it can get above the mean of its premises
 const x=new Map<string,number>()
 const levels=[...per.keys()].sort((p,q)=>p-q)
 for(const lv of levels){
  const evs=f.events.filter(e=>e.level===lv)
  let run=0
  const want=evs.map(e=>{const xs=e.premises.map(p=>x.get(p)).filter(v=>v!==undefined) as number[];const r=xs.length?xs.reduce((s,v)=>s+v,0)/xs.length:run+w.get(e.key)!/2;run+=w.get(e.key)!+gap;return r})
  const order=evs.map((_,k)=>k).sort((p,q)=>want[p]-want[q]||p-q)
  const got:number[]=[]
  order.forEach((k,j)=>{got[j]=j?Math.max(want[k],got[j-1]+(w.get(evs[order[j-1]].key)!+w.get(evs[k].key)!)/2+gap):want[k]})
  const shift=order.reduce((s,k,j)=>s+want[k]-got[j],0)/order.length
  order.forEach((k,j)=>x.set(evs[k].key,got[j]+shift))
 }
 let lo=Infinity,hi=-Infinity
 for(const [k,v] of x){lo=Math.min(lo,v-w.get(k)!/2);hi=Math.max(hi,v+w.get(k)!/2)}
 if(!x.size){lo=0;hi=4}
 return {x:(k:string)=>x.get(k)!-(lo+hi)/2,w:(k:string)=>w.get(k)!,width:hi-lo+1.4,ST,CH:H,L}
}
function clauseOf(b:Bench,i:number){
 const c=b.prog.clauses[i]
 return c?clauseStr(c,'prolog'):'(assumed)'
}
/** Draws the tower with its left edge at x0. Returns its right edge. */
function tower(key:BenchKey,P:string,x0:number,label='Bottom-up tower',zRow=ROW_Z){
 const b=benches[key],f=b.fwd,S=SCALE[key]
 const T0=towerLayout(key),{ST,CH,L}=T0
 const width=T0.width+1.2,ox=x0+1.2+T0.width/2,z=zRow
 add(rest(P+'-base',label,[x0+width/2,-.06,z+.2],[width,pd(key)],.12,()=>({
  name:'Facts so far',value:b.shown+' of '+f.events.length+(f.stopped?' (budget reached)':' (fixed point)'),
  how:'Each card is a derived atom. A card sits one storey above the highest premise it used, so height is proof depth. Facts stand on the bottom row.',
  source:presets[b.preset]?.source}),'xz',{priority:3}))
 add({id:P+'-ruler',label:'Storeys',color:'#FFFFFF',quantity:'rest',at:[x0+.55,L*ST/2,z],size:[.55,L*ST],cols:1,values:Array(L).fill(1),thickness:.3,plane:'xy',gap:.1,
  detail:i=>{
   const k=L-1-i,n=f.events.slice(0,b.shown).filter(e=>e.level===k).length
   return {name:'Storey '+k,value:n+' atom'+(n===1?'':'s'),how:k===0?'Storey 0 holds facts: clauses with an empty body.':'Atoms whose highest premise sits on storey '+(k-1)+'. The tallest storey is the longest chain of rule applications needed.'}
  }})
 grids.set(P+'-ruler',{caption:i=>String(L-1-i)})
 const at=(k:string,lv:number):XYZ=>[ox+T0.x(k),lv*ST+CH/2+.02,z]
 for(let j=0;j<b.shown;j++){
  const e=f.events[j],id=P+'-c-'+san(e.key)
  const premises=e.premises.map(p=>({id:P+'-c-'+san(p)}))
  const cw=T0.w(e.key)
  add(rest(id,e.key,at(e.key,e.level),[cw,CH],S.th,()=>({
   name:e.key,value:e.level===0&&!e.premises.length&&!e.negated.length?'fact · storey 0':'derived · storey '+e.level,
   how:(e.clause<b.prog.clauses.length?'Clause '+(e.clause+1)+': '+clauseOf(b,e.clause):'Assumed')+
    (e.premises.length?' Premises: '+e.premises.join(', ')+'.':'')+(e.negated.length?' Negation as failure: '+e.negated.map(n=>'not '+n).join(', ')+' (no proof exists).':'')+
    ' Derivation '+(j+1)+' of '+f.events.length+'.',
   inputs:premises,source:presets[b.preset]?.source}),'xy',{priority:1}))
  texts.set(id,{lines:[e.key,because(e)],w:cw,d:CH,plane:'xy',mark:j===b.shown-1&&b.shown<f.events.length?'new':undefined})
  e.premises.forEach((p,k)=>{
   const pid=P+'-c-'+san(p),pe=f.facts.get(p)
   // a few routed links read; dozens cross each other, so big towers show premises on hover instead
   if(!lab.world.has(pid)||!pe||f.events.length>14&&key!=='A'||f.events.length>20)return
   const a=at(p,pe.level),c=at(e.key,e.level),front=z+S.th/2+.04
   link({id:P+'-e-'+san(e.key)+'-'+k,from:{id:pid},to:{id},via:[[a[0],a[1]+CH/2,front],[c[0],c[1]-CH/2,front]],strength:.5,flow:j===b.shown-1,label:p+' → '+e.key,
    detail:()=>({name:p+' supports '+e.key,value:'clause '+(e.clause+1),how:clauseOf(b,e.clause)})})
  })
 }
 return x0+width
}

// ---------------------------------------------------------------- the tree (top-down), hanging from the query
function treeLayout(key:BenchKey){
 const s=benches[key].search
 if(!s||!s.nodes.length)return null
 const nodes=s.nodes,leaves:number[]=[]
 const order=(id:number)=>{const n=nodes[id];if(!n.children.length)leaves.push(id);for(const c of n.children)order(c)}
 order(0)
 const D=Math.max(...nodes.map(n=>n.depth))
 const S=SCALE[key],sx=Math.min(key==='A'?5.6*BIG:4,(key==='A'?34*BIG:24)/Math.max(1,leaves.length-1)),sy=Math.min(S.sy,S.tree/Math.max(1,D))
 const pos=new Map<number,number>()
 leaves.forEach((id,k)=>pos.set(id,k*sx))
 const place=(id:number):number=>{
  const n=nodes[id]
  if(pos.has(id))return pos.get(id)!
  const xs=n.children.map(place)
  const x=(xs[0]+xs[xs.length-1])/2;pos.set(id,x);return x
 }
 place(0)
 const ch=Math.min(S.treeH,sy*.68),cap=Math.min(S.maxW,sx*.93)
 const line=(n:typeof nodes[number])=>{const g=n.goals.length?litsStr(n.goals):'yes';return n.parent<0?'?- '+g:g}
 // each card as wide as its answer clause needs, never wider than its slot
 const cwOf=(n:typeof nodes[number])=>Math.min(cap,line(n).length*MONO_W*.5*ch+.6*ch)
 const cw=Math.max(...nodes.map(cwOf))
 const span=(leaves.length-1)*sx
 return {s,nodes,D,sy,pos,cw,cwOf,line,ch,span,width:Math.max(5,span+cw+1.2)}
}
/** Draws the tree with its left edge at x0. Returns its right edge. */
function tree(key:BenchKey,P:string,x0:number){
 const b=benches[key],T0=treeLayout(key),z=ROW_Z
 if(!T0){
  add(rest(P+'-board','Top-down tree',[x0+3,-.06,z+.2],[6,pd(key)],.12,()=>({name:'Query',value:'none',how:'Type a query in the dock under the map and press Run.'}),'xz',{priority:3}))
  return x0+6
 }
 const {s,nodes,D,sy,pos,cwOf,line:lineOf,ch,span,width}=T0
 add(rest(P+'-board','Top-down tree',[x0+width/2,-.06,z+.2],[width,pd(key)],.12,()=>({
  name:'Search tree',value:s.nodes.length+' nodes · '+s.answers.length+' answer'+(s.answers.length===1?'':'s'),
  how:'Top card: the query as an answer clause. Each child below replaces the selected (leftmost) goal by the body of a clause whose head unifies with it. Depth first, clauses tried in program order.'+(s.cut?' The search hit its budget: that is no conclusion at all.':''),
  source:presets[b.preset]?.source}),'xz',{priority:3}))
 const th=.5,front=z+th/2+.04
 const at=(n:typeof nodes[number]):XYZ=>[x0+(width-span)/2+pos.get(n.id)!,(D-n.depth)*sy+ch/2+.15,z]
 for(const n of nodes){
  if(n.order>=b.revealed)continue
  const id=P+'-n-'+n.id,c=at(n)
  const line=lineOf(n),cw=cwOf(n)
  add(rest(id,n.parent<0?'Query':'Answer clause '+n.id,c,[cw,ch],th,()=>({
   name:answerClause(n,s.queryVars,'prolog'),
   value:{open:'on the answer path',done:'all children tried',fail:'fails',success:'success',cut:'gave up here',flounder:'flounders'}[n.status],
   how:(n.parent<0?'The query. ':'From clause '+(n.clause>=0?(n.clause+1)+': '+clauseOf(b,n.clause):'—')+(n.mgu.length?' with MGU {'+n.mgu.join(', ')+'}. ':'. '))+
    (n.goals.length&&n.status!=='flounder'?'Selected goal: '+litsStr([n.goals[n.selected]])+'. ':'')+(n.note?n.note+'.':''),
   inputs:n.parent>=0?[{id:P+'-n-'+n.parent}]:[],source:presets[b.preset]?.source}),'xy',{priority:1}))
  texts.set(id,{lines:[line],w:cw,d:ch,plane:'xy',mark:n.status})
  if(n.parent>=0){
   const eid=P+'-t-'+n.id,pa=at(nodes[n.parent])
   link({id:eid,from:{id:P+'-n-'+n.parent},to:{id},via:[[pa[0],pa[1]-ch/2,front],[c[0],c[1]+ch/2,front]],strength:.55,flow:false,label:'edge',
    detail:()=>({name:n.clause>=0?'Clause '+(n.clause+1):'Negation / disequality step',value:n.mgu.length?'{'+n.mgu.join(', ')+'}':'{}',
     how:n.clause>=0?clauseOf(b,n.clause)+' — renamed apart, then unified with the selected goal.':n.note})})
   edgeText.set(eid,(n.clause>=0?'c'+(n.clause+1):'')+(n.mgu.length?' '+n.mgu.join(' '):''))
  }
 }
 return x0+width
}

// ---------------------------------------------------------------- zone 1: worlds and the ⊢ / ⊨ strip
function violated(prog:Program,atoms:string[],w:number,upto:number){
 const idx=new Map(atoms.map((a,i)=>[a,i]))
 const v=(t:Term)=>t.t==='c'&&idx.has(t.n)?(w>>idx.get(t.n)!&1)===1:false
 return prog.clauses.slice(0,upto).findIndex(c=>!(v(c.head)||c.body.some(l=>l.neg?v(l.atom):!v(l.atom))))
}
function zoneWorlds(){
 // the worlds lie in front of the middle of the bench, between the tower and the tree
 const b=benches.A,ox=POS.aMid
 const upto=b.upto<0?b.prog.clauses.length:b.upto
 const W=worlds(b.prog,undefined,upto)
 if(!W){
  const oz=7.4
  POS.wHalf=5.5
  add(rest('A-worlds','Worlds',[ox,.1,oz],[11,5.5],.2,()=>({name:'Worlds',value:'too many',how:'Brute force needs a propositional program with at most 12 atoms.'})))
  texts.set('A-worlds',{lines:['more than 12 atoms'],w:11,d:5.5,plane:'xz'})
  return null
 }
 texts.delete('A-worlds')
 const n=W.atoms.length,cols=1<<Math.ceil(n/2),rows=1<<Math.floor(n/2)
 const c=Math.min(2.6,20/cols),oz=CMP_Z+2*cmpW(n)+1.6+rows*c/2
 const isModel=new Set(W.models)
 add({id:'A-worlds',label:'Interpretations',color:'#1C1B19',...cells(i=>isModel.has(i)),at:[ox,0,oz],size:[cols*c,rows*c],cols,values:Array(W.count).fill(1),
  height:(i)=>isModel.has(i)?c*.5:c*.12,gap:.14,priority:3,
  detail:i=>{
   const on=W.atoms.filter(a=>W.truth(i,a)),bad=violated(b.prog,W.atoms,i,upto)
   return {name:'World '+i+' · {'+on.join(', ')+'}',value:isModel.has(i)?'a model':'not a model',
    how:isModel.has(i)?'Every clause told so far is true here. '+(on.length===W.entailed.length?'This is the least model: the atoms true in every model.':''):
     'Clause '+(bad+1)+' is false here: '+clauseOf(b,bad)+' Its body is true and its head false.',
    source:'PM §5.1.2'}
  }})
 const first=W.atoms.map(a=>a[0]),short=W.atoms.every(a=>a.length<=2)?W.atoms:new Set(first).size===n?first:W.atoms.map((_,k)=>String(k+1))
 // each world shows its truth assignment on its face, in the strip's atom order: brick = true, hollow = false
 grids.set('A-worlds',{on:i=>isModel.has(i),interp:{n,bit:(i,k)=>W.truth(i,W.atoms[k]),label:k=>short[k]}})
 // the interpretation strip: one cell per atom, for the world under the pointer or the least model
 const least=W.models.find(m=>W.atoms.every(a=>W.truth(m,a)===W.entailed.includes(a)))??W.models[0]??0
 const shown=b.world>=0&&b.world<W.count?b.world:least
 // tiles as wide as the longest atom name needs
 const sc=1.2,sw=Math.min(6,Math.max(1.6,Math.max(...W.atoms.map(a=>a.length))*MONO_W*.55+.6))
 POS.wHalf=Math.max(cols*c,n*sw)/2
 add({id:'A-strip',label:'Atoms in world '+shown,color:'#1C1B19',...cells(i=>W.truth(shown,W.atoms[i])),at:[ox,0,oz+rows*c/2+1.6],size:[n*sw,sc],cols:n,
  values:Array(n).fill(1),height:i=>W.truth(shown,W.atoms[i])?sc*.5:sc*.12,gap:.12,priority:2,
  detail:i=>({name:W.atoms[i],value:W.truth(shown,W.atoms[i])?'true in world '+shown:'false in world '+shown,
   how:(W.entailed.includes(W.atoms[i])?'True in every model, so the KB entails it.':'False in at least one model, so the KB does not entail it.')+' Click any world to load it here.',source:'PM §5.1.2'})})
 grids.set('A-strip',{caption:i=>W.atoms[i],on:i=>W.truth(shown,W.atoms[i])})
 return W
}
function zoneCompare(W:ReturnType<typeof worlds>,ox:number){
 const b=benches.A
 if(!W)return
 const n=W.atoms.length,cw=cmpW(n)
 const naf=b.prog.clauses.some(c=>c.body.some(l=>l.neg))
 const derived=new Set(b.fwd.events.slice(0,b.shown).map(e=>e.key))
 const done=b.shown===b.fwd.events.length
 const val=(i:number)=>i<n?derived.has(W.atoms[i]):W.entailed.includes(W.atoms[i-n])
 add({id:'A-compare',label:'Derived (⊢) against entailed (⊨)',color:'#1C1B19',...cells(val),at:[ox,0,CMP_Z+cw],size:[n*cw,2*cw],cols:n,
  values:Array(2*n).fill(1),height:i=>val(i)?cw*.28:cw*.08,gap:.12,priority:2,
  detail:i=>{
   const a=W.atoms[i%n],d=derived.has(a),e=W.entailed.includes(a)
   const verdict=naf&&d&&!e?'Derived by negation as failure, which assumes the closed world. Read the clauses classically and '+a+' is not entailed: it follows from the Clark completion, not from the clauses alone.':d&&!e?'Derived but not entailed: this prover is unsound.':!d&&e?(done?'Entailed but never derived: this prover is incomplete.':'Entailed, not derived yet.'):d?'Derived and entailed.':'Neither derived nor entailed.'
   return {name:a,value:(i<n?'KB ⊢ ':'KB ⊨ ')+a+(i<n?(d?': yes':': no'):(e?': yes':': no')),how:verdict+' Top row: the tower. Bottom row: the worlds.',source:'PM §5.3.2'}
  }})
 grids.set('A-compare',{on:val,rows:['⊢','⊨'],caption:i=>i<n?W.atoms[i]:'',marks:i=>{
  const a=W.atoms[i%n],d=derived.has(a),e=W.entailed.includes(a)
  return !naf&&i<n&&(d&&!e||!d&&e&&done)?'error':undefined
 }})
}
function openTray(W:ReturnType<typeof worlds>,x:number){
 const b=benches.A
 if(!W||b.shown<b.fwd.events.length)return
 const missing=W.atoms.filter(a=>!b.fwd.facts.has(a))
 if(!missing.length)return
 const z0=2.6
 add(rest('A-open','No proof found',[x,-.06,z0+(missing.length-1)*.62],[2.9,missing.length*1.24+.5],.1,()=>({
  name:'Atoms with no proof',value:missing.join(', '),how:'The fixed point does not contain them. By completeness they are not logical consequences: some model makes them false. The KB does not say they are false; that would need the closed-world assumption.',source:'PM §5.3.2 · §5.7'}),'xz',{priority:2}))
 missing.forEach((a,k)=>{
  const id='A-o-'+san(a)
  add(rest(id,a,[x,.05,z0+k*1.24],[2.3,.9],.08,()=>({name:a,value:'no proof',how:'Not in the least fixed point, hence false in the least model, which is itself a model of the KB. So the KB does not entail '+a+'.',source:'PM §5.3.2'})))
  texts.set(id,{lines:[a],w:2.3,d:.9,plane:'xz',dim:true})
 })
}

// ---------------------------------------------------------------- zone 4: assumptions, conflicts, diagnoses, explanations
function zoneAssume(){
 const b=benches.D
 const C=conflicts(b.prog),A=C.assumables
 const obs=b.observation.split(',').map(s=>s.trim()).filter(Boolean)
 const E=b.prog.clauses.some(c=>termStr(c.head)==='false')&&!obs.includes('false')||!obs.length?[]:explanations(b.prog,obs)
 const cw=Math.min(.95,7.5/Math.max(1,A.length))
 const sets:[string,string,string[][],string][]=[
  ['D-conf','Minimal conflicts',C.conflicts,'A set of assumables that, together with the KB, implies false. No proper subset does.'],
  ['D-diag','Minimal diagnoses',C.diagnoses,'Remove at least one assumable from every conflict: a minimal hitting set of the conflicts.'],
  ['D-expl','Minimal explanations of '+(obs.join(', ')||'—'),E,'A consistent set of assumables that, with the KB, implies the observation. No proper subset does.']]
 const live=sets.filter(([, ,r])=>r.length&&A.length)
 const GAP=2.2,total=live.reduce((t,[, ,r])=>t+r.length*cw,0)+Math.max(0,live.length-1)*GAP
 const W=A.length*cw+6,Dp=Math.max(5,total+4),ox=POS.aMid-POS.wHalf-3-W/2,oz=CMP_Z+Dp/2
 add(rest('D-base','Assumptions bench',[ox,-.06,oz],[W,Dp],.12,()=>({
  name:'Assumables',value:A.join(', ')||'none',how:'Assumables are atoms the agent may assume true. Columns: assumables. Each row is one set.',source:presets[b.preset]?.source}),'xz',{priority:3}))
 let z=oz-total/2
 live.forEach(([id,label,rows,how],j)=>{
  const vals=rows.flatMap(r=>A.map(a=>r.includes(a)?1:0))
  add({id,label,color:'#1C1B19',...cells(i=>vals[i]>.5),at:[ox+1.2,0,z+(rows.length*cw)/2],size:[A.length*cw,rows.length*cw],cols:A.length,values:Array(vals.length).fill(1),
   height:i=>vals[i]>.5?cw*.45:cw*.1,gap:.12,priority:2,
   detail:i=>{const r=rows[Math.floor(i/A.length)];return {name:'{'+r.join(', ')+'}',value:label,how,source:presets[b.preset]?.source}}})
  grids.set(id,{on:i=>vals[i]>.5,cols:j===0?A.map(a=>a.replace(/^ok_/,'')):undefined,title:label+' · '+rows.length})
  z+=rows.length*cw+GAP
 })
}

// ---------------------------------------------------------------- zone 5: relation tables
function zoneTables(){
 const b=benches.B
 const all=[...b.fwd.facts.values()]
 const byPred=new Map<string,Term[]>()
 for(const d of all){const k=pred(d.atom);if(!byPred.has(k))byPred.set(k,[]);byPred.get(k)!.push(d.atom)}
 const shown=new Set(b.fwd.events.slice(0,b.shown).map(e=>e.key))
 // prefer derived relations (heads of rules), then the rest; unary and binary only
 const heads=new Set(b.prog.clauses.filter(c=>c.body.length).map(c=>pred(c.head)))
 const keys=[...byPred.keys()].filter(k=>/\/(1|2)$/.test(k)).sort((x,y)=>(+heads.has(y))-(+heads.has(x))).slice(0,4)
 type Tab={k:string,rows:string[],cols:string[],cw:number,arity:number,name:string,w:number,d:number}
 const tabs:Tab[]=keys.map(k=>{
  const atoms=byPred.get(k)!,arity=+k.split('/')[1],name=k.split('/')[0]
  const arg=(t:Term,i:number)=>t.t==='f'?termStr(t.a[i]):''
  let rows:string[],cols:string[]
  if(arity===1){rows=[name];cols=[...new Set(atoms.map(a=>arg(a,0)))].sort()}
  else{
   const r=[...new Set(atoms.map(a=>arg(a,0)))],c=[...new Set(atoms.map(a=>arg(a,1)))]
   const overlap=r.filter(x=>c.includes(x)).length
   if(overlap){const u=[...new Set([...r,...c])].sort();rows=u;cols=u}else{rows=r.sort();cols=c.sort()}
  }
  rows=rows.slice(0,8);cols=cols.slice(0,8)
  const cw=Math.min(1.1,5.2/Math.max(cols.length,rows.length))
  return {k,rows,cols,cw,arity,name,w:cols.length*cw,d:rows.length*cw}
 })
 // two columns of tables, each cell sized to the largest table in it, room for labels on the left and top
 const colW=[0,1].map(c=>Math.max(2.5,...tabs.filter((_,j)=>j%2===c).map(t=>t.w)))
 const rowD=[0,1].map(r=>Math.max(1,...tabs.filter((_,j)=>Math.floor(j/2)===r).map(t=>t.d)))
 const LM=2.6,TM=2.4,G=1.2
 const usedRows=tabs.length>2?2:1
 const totalW=LM+colW[0]+(tabs.length>1?G+LM+colW[1]:0)+.8,totalD=TM+rowD[0]+(usedRows>1?G+TM+rowD[1]:0)+.8
 const ox=POS.bTower,oz=2+totalD/2,x0=ox-totalW/2,z0=oz-totalD/2
 add(rest('B-tables','Relation tables',[ox,-.06,oz],[totalW,totalD],.12,()=>({name:'Relations',value:keys.join(', ')||'none',
  how:'Each table is one relation over the individuals. A raised cell with a brick top is a ground atom in the current consequence set.',source:'PM §15.2 · §15.5'}),'xz',{priority:3}))
 tabs.forEach((t,j)=>{
  const {rows,cols,cw,arity,name}=t,c=j%2,r=Math.floor(j/2)
  const cx=x0+LM+(c?colW[0]+G+LM:0)+t.w/2,cz=z0+TM+(r?rowD[0]+G+TM:0)+t.d/2
  const key=(i:number)=>arity===1?name+'('+cols[i]+')':name+'('+rows[Math.floor(i/cols.length)]+','+cols[i%cols.length]+')'
  const n=rows.length*cols.length
  const on=(i:number)=>shown.has(key(i))
  const id='B-r-'+san(name)
  const count=[...Array(n).keys()].filter(on).length
  add({id,label:name+'/'+arity,color:'#1C1B19',...cells(on),at:[cx,0,cz],size:[t.w,t.d],cols:cols.length,
   values:Array(n).fill(1),height:i=>on(i)?cw*.5:cw*.1,gap:.12,priority:2,
   detail:i=>{
    const a=key(i),d=b.fwd.facts.get(a)
    return {name:a,value:on(i)?'derived · storey '+d!.level:'not derived',
     how:on(i)?(d!.premises.length?'From '+d!.premises.join(', ')+' by clause '+(d!.clause+1)+'.':'A fact.'):'Not in the least model, so not a logical consequence. Saying it is false needs the closed-world assumption.',
     inputs:on(i)?d!.premises.map(p=>({id:'B-c-'+san(p)})):[],source:'PM §15.5.2'}
   }})
  grids.set(id,{on,rows:arity===2?rows:undefined,cols,title:name+'/'+arity+' · '+count+(count===1?' atom':' atoms')})
 })
}

// ---------------------------------------------------------------- zone 6: Cyc (static pieces, cited)
export const desiderata=[
 ['Explanation','Give the reasons, bottoming out in sourced premises, at the level of detail the listener needs.'],
 ['Deduction','Modus ponens, arithmetic, exhaustive search, noticing contradictions and redundancies.'],
 ['Induction','Generalize from examples; project ownership and other states forward and backward in time.'],
 ['Analogy','Transfer structure from one domain to a very different one; needs breadth.'],
 ['Abductive reasoning','Infer a plausible explanation, as when the janitor sees yesterday’s chairs again.'],
 ['Theory of mind','Model what others know and want; tailor detail; discount hearsay by its source.'],
 ['Quantifier-fluency','Tell “a single king of every subject” (∃∀) from “every person has a mother” (∀∃).'],
 ['Modal-fluency','Keep beliefs, hopes, plans, necessity and possibility apart from what is actually true.'],
 ['Defeasibility','Retract a conclusion when new information arrives, and tell whoever relied on it.'],
 ['Pro and con arguments','Weigh competing arguments, preferring recent, expert or more specific ones.'],
 ['Contexts','Know what carries over between times, cultures, belief systems, fictions.'],
 ['Meta-knowledge and meta-reasoning','Track provenance and trust, know your limits, change strategy.'],
 ['Explicitly ethical','State and follow inspectable principles: promises, confidentiality, harm.'],
 ['Sufficient speed','Fast enough for the task, from control loops to conversation to long writing.'],
 ['Sufficiently lingual and embodied','Language, perception and action as the task needs.'],
 ['Broadly and deeply knowledgeable','Tacit models of the world plus interpretable facts on demand.']
]
export const synergies=[
 ['1 trust','Source of trust','Cyc and an LLM act as each other’s devil’s advocate: ask each to justify the negation of what the other says, to reject confabulations.','K-cyc','K-llm'],
 ['2 truth','Source of truth','Cyc forward-reasons millions of default-true common-sense statements to bias LLM training toward correctness, and filters or re-contextualizes false inputs before training.','K-cyc','K-llm'],
 ['3 candidates','LLM as generator','The LLM drafts candidate CycL assertions from English; Cyc repairs, contextualizes and checks them (can I prove it, disprove it?). GPT-3’s “blue object in Paris” translation shows the garbling to repair.','K-llm','K-cyc'],
 ['4 inference','Source of inference','Given the last N things said in a dialogue, Cyc deduces, induces and abduces new consequences and feeds them back: an amplifier over what the LLM can express.','K-cyc','K-llm'],
 ['5 explanation','Source of explanation','Cyc supplies provenance and step-by-step justification, as in the Cleveland Clinic project that searched for causal chains behind gene–disease correlations.','K-cyc','K-llm']
]
const ladder=['Knowledge graph','Propositional logic','Description logic','First-order logic','Higher-order logic (CycL)']
const ladderShort=['graphs','propositional','description','first-order','higher-order']
const wallShort=['Explanation','Deduction','Induction','Analogy','Abduction','Theory of mind','Quantifiers','Modalities','Defeasibility','Pro and con','Contexts','Meta-reasoning','Ethical','Speed','Lingual, embodied','Broad and deep']
function zoneCyc(dx:number,z:number){
 // the Cyc wing is laid out at full size, then drawn at K of it so the proof row stays the landmark
 const K=.62,T3=(p:XYZ):XYZ=>[dx+(p[0]-dx)*K,p[1]*K,z+(p[2]-z)*K]
 const addK=(b:Block)=>{const h=b.height;add({...b,at:T3(b.at),size:[b.size[0]*K,b.size[1]*K],thickness:b.thickness===undefined?undefined:b.thickness*K,height:h?(i:number,v:number)=>h(i,v)*K:undefined})}
 const linkK=(q:Path)=>link({...q,via:q.via?.map(T3)})
 addK({id:'K-wall',label:'Sixteen desiderata',color:'#FFFFFF',quantity:'rest',at:[dx+6.8,0,z-3.6],size:[13.6,7.2],cols:4,values:Array(16).fill(1),thickness:.36,gap:.1,priority:3,
  detail:i=>({name:(i+1)+'. '+desiderata[i][0],value:'desideratum '+(i+1)+' of 16',how:desiderata[i][1]+' Lenat and Marcus argue a trustworthy general AI needs all sixteen.',source:'Lenat & Marcus §2 · slide 28'})})
 grids.set('K-wall',{caption:i=>(i+1)+' '+wallShort[i]})
 addK({id:'K-ladder',label:'Expressiveness',color:'#FFFFFF',quantity:'rest',at:[dx+7.5,0,z+1.6],size:[15,1.6],cols:5,values:[1,2,3,4,5],height:i=>.2+i*.3,gap:.06,priority:2,
  detail:i=>({name:ladder[i],value:i===0?'least expressive':i===4?'most expressive':'step '+(i+1)+' of 5',
   how:(i<3?'Most symbolic AI systems restrict themselves to languages like this one so that inference is fast.':i===3?'Full first-order logic: semidecidable entailment.':'Cyc keeps higher-order and modal logic in its epistemological level and gets speed elsewhere.')+' The order of the first three steps is approximate: the paper only names them as faster, less expressive choices.',source:'Lenat & Marcus §3'})})
 grids.set('K-ladder',{caption:i=>ladderShort[i]})
 addK(rest('K-el','Epistemological level (EL)',[dx+17.6,-.06,z-3.5],[5.4,7.4],.25,()=>({name:'EL',value:'CycL',how:'One expressive representation of what Cyc knows: higher-order logic with contexts. The HL modules above it are redundant, specialized representations and reasoners that do the actual work fast.',source:'Lenat & Marcus §3'})))
 texts.set('K-el',{lines:['EL · CycL'],w:5.4*K,d:1.6*K,plane:'xz'})
 addK({id:'K-hl',label:'Heuristic-level reasoners',color:'#1C1B19',quantity:'custom',tint:()=>lab.family,max:1,at:[dx+17.6,.2,z-6],size:[4.2,1.8],cols:2,values:[1,1],height:i=>.12+[20,1100][i]/1100*5.2,gap:.35,priority:2,
  detail:i=>({name:i?'Today':'1989',value:i?'over 1,100 HL reasoners':'20 HL reasoners',how:'Specialized modules (transitive closure lookup, equation solvers, …) all bid on a problem; the most efficient one that can make progress does. The general theorem prover is effectively switched off (footnote 9).',source:'Lenat & Marcus §3'})})
 // year labels lie flat under the bars, or are left out when they do not fit (never rotated across a badge)
 grids.set('K-hl',{caption:i=>i?'1,100+':'20',cols:['1989','today'],flat:true})
 const L=dx+3,R=dx+13,zb=z-14
 addK(rest('K-llm','LLM',[L,.6,zb],[3.4,3.4],1.2,()=>({name:'Large language model',value:'statistical, System 1',how:'Fluent and broad, but in the authors’ words untrustworthy: unstable answers, brittle reasoning, no audit trail.',source:'Lenat & Marcus §1'})))
 addK(rest('K-cyc','Cyc',[R,.6,zb],[3.4,3.4],1.2,()=>({name:'Cyc',value:'symbolic, System 2',how:'Tens of millions of hand-checked assertions in CycL, built over four decades (about 2,000 person-years), reasoning with defaults, contexts and pro/con arguments.',source:'Lenat & Marcus §3'})))
 texts.set('K-llm',{lines:['LLM'],w:3.4*K,d:3.4*K,plane:'xz'});texts.set('K-cyc',{lines:['Cyc'],w:3.4*K,d:3.4*K,plane:'xz'})
 const mid=(L+R)/2
 synergies.forEach(([tag,name,how,from,to],k)=>{
  const dz=(k-2)*1.9,lift=1.9+Math.abs(k-2)*.15
  const dir=from==='K-llm'?1:-1
  linkK({id:'K-s'+(k+1),from:{id:from},to:{id:to},via:[[mid-dir*2.2,lift,zb+dz],[mid+dir*2.2,lift,zb+dz]],strength:.75,flow:true,label:name,
   detail:()=>({name:(k+1)+'. '+name,value:from==='K-llm'?'LLM → Cyc':'Cyc → LLM',how,source:'Lenat & Marcus §4'})})
  edgeText.set('K-s'+(k+1),tag)
 })
 addK({id:'K-mt',label:'Contexts (microtheories)',color:'#FFFFFF',quantity:'rest',at:[dx+7.5,0,z+4.6],size:[10,1.5],cols:3,values:[1,1,1],height:i=>.2+i*.05,gap:.08,priority:1,
  detail:i=>({name:['RealWorld','a fiction context','≈10,000 named contexts'][i],value:'microtheory',
   how:['Ask “are there Jedi?” here and the answer is no.','The same question in a Star Wars context gets a different answer: assumptions are factored out of each sentence into its context.','Contexts are first-class terms: they inherit from each other and can be reasoned about.'][i],source:'Lenat & Marcus §3'})})
 grids.set('K-mt',{caption:i=>['RealWorld','fiction','≈10,000'][i]})
}

// ---------------------------------------------------------------- render everything
export function render(group:BenchKey|'K'|'all'){
 const run=(g:string,f:()=>void)=>{begin();f();finish(g)}
 if(group==='A'||group==='all'){
  const was=[POS.aLeft,POS.aRight]
  run('A',()=>{
   // centre the pair: tower on the left, tree on the right, one plinth of facts under both
   const tw=towerLayout('A').width+1.2,tr=treeLayout('A')?.width??6,left=-(tw+AGAP+tr)/2
   POS.towerA=left+1.2+(tw-1.2)/2;POS.aMid=0
   const W=zoneWorlds()
   const right=tower('A','A',left)
   zoneCompare(W,POS.towerA)
   openTray(W,right+1.6)
   // one bench: the plinth runs on under the gap, so tower and tree stand on the same facts
   add(rest('A-join','One knowledge base',[right+AGAP/2,-.06,ROW_Z+.2],[AGAP+.04,pd('A')],.12,()=>({name:'One knowledge base',value:benches.A.preset,how:'The tower and the tree work from the same clauses: bottom-up on the left, top-down on the right.',source:'PM §5.3.2'})))
   POS.aLeft=left;POS.aRight=tree('A','A',right+AGAP)
  })
  if(group==='A'&&(was[0]!==POS.aLeft||was[1]!==POS.aRight)){render('D');render('B')}
 }
 if(group==='D'||group==='all')run('D',zoneAssume)
 if(group==='B'||group==='all')run('B',()=>{
  const left=POS.aRight+WING+2
  POS.bTower=left+(towerLayout('B').width+1.2)/2
  zoneTables()
  const r=tower('B','B',left)
  add(rest('B-join','One knowledge base',[r+GAP*.35,-.06,ROW_Z+.2],[GAP*.7+.04,PLINTH_D],.12,()=>({name:'One knowledge base',value:benches.B.preset,how:'The relational tower and tree work from the same clauses.',source:'PM §15.5'})))
  tree('B','B',r+GAP*.7)
 })
 if(group==='C'||group==='all'||group==='K'){
  // the Cyc wing is the back row: its pieces behind the propositional row, its argument tower behind the relational one
  const [cx,cz]=POS.cyc
  if(group!=='K')run('C',()=>{tower('C','C',cx+15,'Argument tower',cz-6)})
  if(group!=='C')run('K',()=>zoneCyc(cx,cz))
 }
}

let after:(()=>void)|undefined
export function onUpdate(f:()=>void){after=f}
export function update(key:BenchKey|'K'){render(key);lab.refresh();after?.()}

// ---------------------------------------------------------------- views
export function view(frame:string[],prefixes:string[],direction:XYZ=[.12,.8,1],padding=1.2,extraFocus:string[]=[]):View{
 return {
  // an entry ending in * frames every block whose id starts with it (the cards of a tower or a tree)
  get ids(){const all=lab.world.ids(),ids=frame.flatMap(f=>f.endsWith('*')?all.filter(id=>id.startsWith(f.slice(0,-1))&&B.blocks.has(id)):lab.world.has(f)?[f]:[]);return ids.length?ids:['A-base']},
  get focus(){return lab.world.ids().filter(id=>frame.includes(id)||frame.some(f=>f.endsWith('*')&&id.startsWith(f.slice(0,-1)))||extraFocus.includes(id)||prefixes.some(p=>id.startsWith(p)))},
  direction,padding
 }
}
export const zoneList=[
 {n:1,name:'Worlds',id:'A-worlds',ids:['A-worlds','A-strip'],prefix:['A-worlds','A-strip']},
 {n:2,name:'Bottom-up tower',id:'A-base',ids:['A-base','A-ruler','A-compare'],prefix:['A-c-','A-e-','A-o-','A-open','A-ruler','A-compare','A-base']},
 {n:3,name:'Top-down tree',id:'A-board',ids:['A-board'],prefix:['A-n-','A-t-','A-board']},
 {n:4,name:'Assumptions',id:'D-base',ids:['D-base'],prefix:['D-']},
 {n:5,name:'Individuals & relations',id:'B-tables',ids:['B-tables','B-base','B-board'],prefix:['B-']},
 {n:6,name:'Cyc',id:'K-wall',ids:['C-base','K-wall','K-cyc','K-llm','K-mt'],prefix:['C-','K-']}
]
export const overview:View={get ids(){return ['A-worlds','A-base','A-board','D-base','B-tables','B-base','B-board','C-base','K-wall','K-cyc','K-ladder'].filter(id=>lab.world.has(id)).concat(lab.world.ids().filter(id=>/^[ABC]-[cn]-/.test(id)&&B.blocks.has(id)))},get focus(){return lab.world.ids()},direction:[0,1,1],padding:1.0}

// ---------------------------------------------------------------- overlay painter
const SERIF='Georgia, "Times New Roman", serif',MONO='ui-monospace, "SF Mono", Menlo, monospace',SANS='system-ui, -apple-system, "Segoe UI", sans-serif'
const v3=new T.Vector3()
function project(x:number,y:number,z:number){
 v3.set(x,y,z).project(B.cam)
 return {x:(v3.x+1)*B.w/2,y:(1-v3.y)*B.h/2,z:v3.z}
}
function fitText(c:CanvasRenderingContext2D,txt:string,maxW:number,maxSize:number,min=13){
 let size=maxSize
 c.font=size+'px '+MONO
 let tw=c.measureText(txt).width
 if(tw>maxW){size=Math.max(min,Math.floor(size*maxW/tw));c.font=size+'px '+MONO;tw=c.measureText(txt).width}
 if(tw<=maxW)return {txt,size}
 const per=tw/txt.length,keep=Math.floor(maxW/per)-1
 if(keep<5)return null
 return {txt:txt.slice(0,keep)+'…',size}
}
function paint(){
 const c=B.ctx,w=B.w,h=B.h,col=B.colors,ink=col.ink
 c.clearRect(0,0,w,h)
 B.labels=[]
 c.textBaseline='middle';c.textAlign='center'
 const active=(B.hover??B.selected)?.id
 const visible=(id:string)=>{const e=B.blocks.get(id);return !!e&&e.mesh.layers.isEnabled(0)}
 // card text
 for(const [id,t] of texts){
  const e=B.blocks.get(id)
  if(!e||!visible(id))continue
  const p=e.mesh.position,at=e.spec.at,th=e.spec.thickness??.2
  const cx=at[0]+p.x,cy=at[1]+p.y+(t.plane==='xz'?th/2:0),cz=at[2]+p.z+(t.plane==='xy'?th/2:0)
  const m=project(cx,cy,cz)
  if(m.z>1||m.x<-50||m.x>w+50||m.y<0||m.y>h)continue
  const l=project(cx-t.w/2,cy,cz),r=project(cx+t.w/2,cy,cz)
  const up=t.plane==='xz'?project(cx,cy,cz-t.d/2):project(cx,cy+t.d/2,cz)
  const pw=Math.hypot(r.x-l.x,r.y-l.y),ph=2*Math.hypot(up.x-m.x,up.y-m.y)
  if(ph<15||pw<34)continue
  c.globalAlpha=t.dim?.55:1;c.fillStyle=ink
  if(t.lines.length>1){
   // a tower card: the derived atom large, the clause instance that produced it small beneath
   const two=ph*.25>=13
   const f=fitText(c,t.lines[0],pw*.9,Math.min(80,ph*(two?.4:.6)))
   if(!f){c.globalAlpha=1;continue}
   c.font='600 '+f.size+'px '+MONO;c.fillText(f.txt,m.x,m.y+(two?-ph*.15:.5))
   if(two){const g=fitText(c,t.lines[1],pw*.92,Math.min(40,ph*.25));if(g){c.font=g.size+'px '+MONO;c.fillStyle=col.dim;c.fillText(g.txt,m.x,m.y+ph*.24)}}
  }else{
   const f=fitText(c,t.lines[0],pw*.9,Math.min(24,ph*.6))
   if(!f){c.globalAlpha=1;continue}
   c.font=f.size+'px '+MONO
   c.fillText(f.txt,m.x,m.y+.5)
  }
  c.globalAlpha=1
  const mark=t.mark
  if(mark==='success'){c.fillStyle=lab.family;c.fillRect(m.x-pw*.42,m.y+ph*.36,pw*.84,3)}
  else if(mark==='new'){c.fillStyle=col.focus;c.fillRect(m.x-pw*.42,m.y+ph*.3,pw*.84,3)}
  else if(mark==='fail'||mark==='cut'||mark==='flounder'){
   c.strokeStyle='#E2452B';c.fillStyle='#E2452B';c.lineWidth=2
   const x=r.x+7,y=m.y
   if(mark==='fail'){c.beginPath();c.moveTo(x-4,y-4);c.lineTo(x+4,y+4);c.moveTo(x+4,y-4);c.lineTo(x-4,y+4);c.stroke()}
   else{c.font='13px '+SANS;c.textAlign='left';c.fillText(mark==='cut'?'gave up':'flounders',x-3,y);c.textAlign='center'}
   c.lineWidth=1
  }
 }
 // grid captions, row and column labels
 for(const [id,g] of grids){
  const e=B.blocks.get(id)
  if(!e||!visible(id))continue
  const b=e.spec,rowsN=Math.ceil(b.values.length/b.cols)
  const dx=b.size[0]/b.cols,dy=b.size[1]/rowsN
  const centre=(i:number)=>{const {pos,size}=cell(b,i);pos.add(e.mesh.position);if(b.plane==='xy')pos.z+=size.z/2;else pos.y+=size.y/2;return pos}
  const a=centre(0),bx=project(a.x,a.y,a.z),bx2=project(a.x+dx,a.y,a.z)
  const cellPx=Math.hypot(bx2.x-bx.x,bx2.y-bx.y)
  const dyv=b.plane==='xy'?project(a.x,a.y-dy,a.z):project(a.x,a.y,a.z+dy)
  const cellPy=Math.hypot(dyv.x-bx.x,dyv.y-bx.y)
  if(g.caption&&cellPy>=17){
   for(let i=0;i<b.values.length;i++){
    const txt=g.caption(i)
    if(!txt)continue
    const p=centre(i),m=project(p.x,p.y,p.z)
    const f=fitText(c,txt,cellPx*.9,Math.min(24,cellPy*.5))
    if(!f)continue
    c.font=f.size+'px '+MONO
    const tw=c.measureText(f.txt).width
    void tw
    c.fillStyle=ink;c.fillText(f.txt,m.x,m.y+.5)
   }
  }
  // a world's truth assignment, drawn on its face: one mark per atom, brick when true, hollow when false
  let marked=false
  if(g.interp){
   const n=g.interp.n,per=n>4?Math.ceil(n/2):n,rowsN=n>4?2:1
   const sz=Math.min(34,cellPx*.75/per*.75,cellPy*.5/rowsN*.8)
   if(sz>=4){
    marked=true
    const named=sz>=8&&cellPy>=rowsN*(sz+20)*1.5
    for(let i=0;i<b.values.length;i++){
     const p=centre(i)
     for(let k=0;k<n;k++){
      const r=Math.floor(k/per),q=k%per,cnt=r?n-per:per
      const fx=(q-(cnt-1)/2)/per*.75,fz=rowsN>1?(r-.5)*.42:0
      const m=b.plane==='xy'?project(p.x+fx*dx,p.y-fz*dy,p.z):project(p.x+fx*dx,p.y,p.z+fz*dy-(named?dy*.06:0))
      if(g.interp.bit(i,k)){c.fillStyle=lab.family;c.fillRect(m.x-sz/2,m.y-sz/2,sz,sz)}
      else{c.strokeStyle=ink;c.globalAlpha=.55;c.lineWidth=1.2;c.strokeRect(m.x-sz/2+.6,m.y-sz/2+.6,sz-1.2,sz-1.2);c.globalAlpha=1}
      if(named){c.font=Math.max(13,Math.min(18,sz*.8))+'px '+MONO;c.fillStyle=col.dim;c.fillText(g.interp.label(k),m.x,m.y+sz/2+9)}
     }
    }
   }
  }
  // true / derived / in the set: a small solid brick marker in the corner of the raised cell
  if(g.on&&!marked&&cellPx>=7&&cellPy>=6){
   const sz=Math.max(4,Math.min(11,Math.min(cellPx,cellPy)*.2))
   c.fillStyle=lab.family
   for(let i=0;i<b.values.length;i++){
    if(!g.on(i))continue
    const p=centre(i),m=b.plane==='xy'?project(p.x-dx*.3,p.y+dy*.28,p.z):project(p.x-dx*.3,p.y,p.z-dy*.28)
    c.fillRect(m.x-sz/2,m.y-sz/2,sz,sz)
   }
  }
  if(g.marks)for(let i=0;i<b.values.length;i++){
   if(!g.marks(i))continue
   const p=centre(i),m=project(p.x,p.y,p.z)
   c.strokeStyle='#E2452B';c.lineWidth=2.5;c.beginPath();c.arc(m.x,m.y,Math.max(6,cellPx*.42),0,Math.PI*2);c.stroke();c.lineWidth=1
  }
  if(cellPx>=22){
   c.font='13px '+MONO;c.fillStyle=col.dim
   if(g.rows)g.rows.forEach((r,k)=>{
    const p=centre(k*b.cols),m=project(p.x-dx*.62,p.y,p.z)
    c.textAlign='right';c.fillText(r,m.x,m.y);c.textAlign='center'
   })
   const crowded=!!g.cols&&g.cols.join('').length*7.5>b.cols*cellPx
   if(g.cols&&!(g.flat&&crowded))g.cols.forEach((r,k)=>{
    const p=centre(k),m=b.plane==='xy'?project(p.x,p.y+dy*.66,p.z):project(p.x,p.y,p.z-dy*.68)
    c.save();c.translate(m.x,m.y);if(g.rows||crowded)c.rotate(-Math.PI/5);c.textAlign=g.rows?'left':'center';c.fillText(r,0,0);c.restore()
   })
   if(g.title){
    const p=centre(0),m=b.plane==='xy'?project(p.x-dx/2,p.y+dy,p.z):project(p.x-dx/2,p.y,p.z-dy*(g.cols?1.9:.9))
    c.font='600 13px '+SANS;c.textAlign='left';c.fillStyle=ink;c.fillText(g.title,m.x,m.y);c.textAlign='center'
   }
  }
 }
 // edge labels: unifiers on tree edges, synergy names on the bridge
 c.font='13px '+MONO
 for(const [id,txt] of edgeText){
  const l=B.links.get(id)
  if(!l||!l.line.layers.isEnabled(0)||!txt)continue
  const sp=l.spec
  if(B.focus.size&&!(B.focus.has(sp.from.id)&&B.focus.has(sp.to.id))&&active!==id)continue
  const a=l.curve.getPoint(0),z=l.curve.getPoint(1),mid=l.curve.getPoint(.5)
  const pa=project(a.x,a.y,a.z),pz=project(z.x,z.y,z.z),pm=project(mid.x,mid.y,mid.z)
  const len=Math.hypot(pz.x-pa.x,pz.y-pa.y)
  const isTree=id.includes('-t-')
  if(isTree&&len<46||!isTree&&len<110)continue
  const tw=c.measureText(txt).width
  if(isTree&&tw>len*2.2)continue
  c.fillStyle=col.sky;c.globalAlpha=.9;c.fillRect(pm.x+4,pm.y-8,tw+6,16);c.globalAlpha=1
  c.fillStyle=isTree?col.dim:ink;c.textAlign='left';c.fillText(txt,pm.x+7,pm.y+.5);c.textAlign='center'
 }
 // the tour route, dashed in the family hue, in lecture order (overview only: when nothing is dimmed)
 if(!B.focus.size||B.focus.size>=B.blocks.size){
  const pre=[['A-worlds','A-strip'],['A-c-','A-base'],['A-n-','A-board'],['D-'],['B-'],['K-']]
  const box=(n:number)=>{
   const u=new T.Box3()
   for(const [id,o] of B.blocks)if(pre[n-1].some(p=>id.startsWith(p)))u.union(o.box.clone().translate(o.mesh.position))
   return u.isEmpty()?null:u
  }
  const [Wb,Tb,Rb,Ab,Bb,Cb]=[1,2,3,4,5,6].map(box)
  if(Wb&&Tb&&Rb&&Ab&&Bb&&Cb){
   const y=.25,zf=Math.max(Wb.max.z,Ab.max.z,Bb.max.z)+1.6,top=Math.max(Tb.max.y,Rb.max.y)+1.6
   const tx=(Tb.min.x+Tb.max.x)/2,rx=(Rb.min.x+Rb.max.x)/2,ax=(Ab.min.x+Ab.max.x)/2,bx=(Bb.min.x+Bb.max.x)/2,cz=(Cb.min.z+Cb.max.z)/2
   const routes:{pts:XYZ[],label:string,at:number}[]=[
    {pts:[[Wb.min.x-.8,y,(Wb.min.z+Wb.max.z)/2],[Wb.min.x-.8,y,CMP_Z-.2],[Tb.min.x-.6,y,CMP_Z-.2],[Tb.min.x-.6,Tb.max.y*.55,ROW_Z]],label:'least model = fixed point',at:2},
    {pts:[[tx,Tb.max.y+.5,ROW_Z],[tx,top,ROW_Z],[rx,top,ROW_Z],[rx,Rb.max.y+.4,ROW_Z]],label:'same KB, asked top-down',at:1},
    {pts:[[Rb.max.x+.7,Rb.max.y*.4,ROW_Z],[Rb.max.x+.7,y,ROW_Z],[Rb.max.x+.7,y,zf],[ax,y,zf],[ax,y,Ab.max.z+.3]],label:'assume to explain',at:2},
    {pts:[[ax+1.2,y,Ab.max.z+.3],[ax+1.2,y,zf+1.4],[bx,y,zf+1.4],[bx,y,Bb.max.z+.3]],label:'add individuals and variables',at:2},
    {pts:[[Bb.max.x+.8,y,(Bb.min.z+Bb.max.z)/2],[Bb.max.x+.8,y,cz],[Cb.max.x+.5,y,cz]],label:'can rules be trusted?',at:1}]
   c.save();c.strokeStyle=lab.family;c.fillStyle=lab.family;c.lineWidth=1.7
   for(const r of routes){
    const q=r.pts.map(p=>project(...p))
    if(q.some(m=>m.z>1))continue
    c.setLineDash([7,5]);c.beginPath();q.forEach((m,k)=>k?c.lineTo(m.x,m.y):c.moveTo(m.x,m.y));c.stroke();c.setLineDash([])
    const a=q[q.length-2],z=q[q.length-1],ang=Math.atan2(z.y-a.y,z.x-a.x)
    c.beginPath();c.moveTo(z.x,z.y);c.lineTo(z.x-9*Math.cos(ang-.4),z.y-9*Math.sin(ang-.4));c.lineTo(z.x-9*Math.cos(ang+.4),z.y-9*Math.sin(ang+.4));c.closePath();c.fill()
    const m0=q[r.at-1],m1=q[r.at],mx=(m0.x+m1.x)/2,my=(m0.y+m1.y)/2
    c.font='italic 13px '+SERIF
    const tw=c.measureText(r.label).width
    c.fillStyle=col.panel;c.beginPath();c.roundRect(mx-tw/2-6,my-10,tw+12,20,3);c.fill()
    c.strokeStyle=lab.family;c.lineWidth=1;c.stroke();c.lineWidth=1.7
    c.fillStyle=lab.family;c.fillText(r.label,mx,my+.5)
   }
   c.restore()
  }
 }
 // zone markers: a numbered badge and the zone's name, clickable; a badge that would cover another moves up
 const placed:{x:number,y:number,w:number}[]=[]
 for(const z of zoneList){
  const e=B.blocks.get(z.id)
  if(!e)continue
  const inFocus=!B.focus.size||B.focus.has(z.id)
  if(!inFocus)continue
  const u=new T.Box3()
  for(const [id,o] of B.blocks)if(z.prefix.some(p=>id.startsWith(p)))u.union(o.box.clone().translate(o.mesh.position))
  if(u.isEmpty())u.copy(e.box).translate(e.mesh.position)
  const tall=u.max.y-u.min.y>2.5
  const anchor=tall?new T.Vector3(u.min.x,u.max.y+.4,(u.min.z+u.max.z)/2):new T.Vector3(u.min.x,u.max.y,u.max.z)
  const m=project(anchor.x,anchor.y,anchor.z)
  if(m.z>1||m.x<-20||m.x>w||m.y<10||m.y>h-10)continue
  c.font='600 15px '+SANS
  const tw=c.measureText(z.name).width
  const x=Math.max(64,m.x)
  let y=tall?m.y-24:m.y+20
  for(let k=0;k<4&&placed.some(p=>Math.abs(p.y-y)<28&&x-12<p.x+p.w&&p.x<x+tw+32);k++)y+=tall?-30:30
  if(!tall&&y>h-24)y=m.y-16
  y=Math.max(18,y)
  placed.push({x:x-12,y,w:tw+44})
  c.globalAlpha=inFocus?1:.5
  c.fillStyle=col.panel;c.beginPath();c.roundRect(x-12,y-13,tw+44,26,13);c.fill()
  c.strokeStyle=ink;c.globalAlpha*=.25;c.stroke();c.globalAlpha=inFocus?1:.5
  c.fillStyle=lab.family;c.beginPath();c.arc(x+1,y,9.5,0,Math.PI*2);c.fill()
  c.fillStyle='#FFFFFF';c.font='700 13px '+SANS;c.fillText(String(z.n),x+1,y+.5)
  c.fillStyle=ink;c.font='600 15px '+SANS;c.textAlign='left';c.fillText(z.name,x+17,y+.5);c.textAlign='center'
  if(active===z.id){c.fillStyle=col.focus;c.fillRect(x+16,y+9,tw,3)}
  c.globalAlpha=1
  B.labels.push({x:x-12,y,w:tw+44,id:z.id})
 }
 minimap?.()
}
let minimap:(()=>void)|undefined
export function locator(canvas:HTMLCanvasElement){
 const c=canvas.getContext('2d')!
 minimap=()=>{
  const W=canvas.width,H=canvas.height,col=B.colors
  c.clearRect(0,0,W,H);c.fillStyle=col.sky;c.fillRect(0,0,W,H)
  const x0=-50,x1=62,z0=-34,z1=16,s=Math.min(W/(x1-x0),H/(z1-z0))
  const X=(x:number)=>(x-x0)*s+(W-(x1-x0)*s)/2,Z=(z:number)=>(z-z0)*s+(H-(z1-z0)*s)/2
  const t=B.orbit.target
  for(const [id,e] of B.blocks){
   const bx=e.box,p=e.mesh.position
   c.fillStyle=B.focus.size&&!B.focus.has(id)?col.ink+'22':col.ink+'88'
   c.fillRect(X(bx.min.x+p.x),Z(bx.min.z+p.z),Math.max(1,(bx.max.x-bx.min.x)*s),Math.max(1,(bx.max.z-bx.min.z)*s))
  }
  for(const z of zoneList){
   const e=B.blocks.get(z.id);if(!e)continue
   c.fillStyle=lab.family;c.beginPath();c.arc(X(e.box.min.x),Z(e.box.max.z),9,0,Math.PI*2);c.fill()
   c.fillStyle='#fff';c.font='700 12px '+SANS;c.textAlign='center';c.textBaseline='middle';c.fillText(String(z.n),X(e.box.min.x),Z(e.box.max.z)+.5)
  }
  c.strokeStyle=col.focus;c.lineWidth=3;c.beginPath();c.arc(X(t.x),Z(t.z),7,0,Math.PI*2);c.stroke();c.lineWidth=1
 }
}
export function attach(l:Lab){
 lab=l
 B=l.world as unknown as Bridge
 B.paint=paint
 // Standing cards face the camera, away from the engine's key light; a soft frontal fill keeps them white.
 const fill=new T.DirectionalLight(0xffffff,1.15)
 fill.position.set(2,5,12);fill.layers.enableAll()
 ;(l.world as unknown as {scene:T.Scene}).scene.add(fill)
}
export const bridge=()=>B
/** Test hook: world-space bounds of every block, grouped by zone prefix. */
export function bounds(){
 const out:Record<string,number[]>={}
 for(const [id,e] of B.blocks){
  const k=id.split('-').slice(0,2).join('-'),b=e.box.clone().translate(e.mesh.position)
  const o=out[k]??=[1e9,1e9,1e9,-1e9,-1e9,-1e9]
  o[0]=Math.min(o[0],b.min.x);o[1]=Math.min(o[1],b.min.y);o[2]=Math.min(o[2],b.min.z);o[3]=Math.max(o[3],b.max.x);o[4]=Math.max(o[4],b.max.y);o[5]=Math.max(o[5],b.max.z)
 }
 for(const k in out)out[k]=out[k].map(v=>Math.round(v*10)/10)
 return out
}
/** Test hook for the screenshot script: where a block (or one of its cells) sits on screen, in stage pixels. */
export function screenOf(id:string,index=0){
 const e=B.blocks.get(id)
 if(!e)return null
 const {pos,size}=cell(e.spec,Math.min(index,e.spec.values.length-1))
 pos.add(e.mesh.position);if(e.spec.plane==='xy')pos.z+=size.z/2;else pos.y+=size.y/2
 const m=project(pos.x,pos.y,pos.z)
 return {x:m.x,y:m.y}
}
