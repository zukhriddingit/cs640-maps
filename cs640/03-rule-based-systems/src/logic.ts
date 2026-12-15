// A small, honest inference engine for definite clauses, Datalog and Prolog-style programs.
// Everything the map shows about proofs is computed here, live, from the program text.
// Pure TypeScript with erasable syntax only, so `node sim/check.ts` can run it directly.

export type Term={t:'v',n:string}|{t:'c',n:string}|{t:'f',n:string,a:Term[]}
export type Lit={neg:boolean,atom:Term,ne?:Term}   // ne: right side of `\=`, atom is the left side
export type Clause={head:Term,body:Lit[],index:number,line:number,src:string}
export type Program={clauses:Clause[],queries:{body:Lit[],src:string}[],assumables:string[],errors:string[]}

// ---------------------------------------------------------------- parsing
type Tok={k:'id'|'var'|'num'|'str'|'p',v:string,line:number}
function lex(src:string){
 const out:Tok[]=[],errors:string[]=[]
 let i=0,line=1
 const two=[':-','?-','<-','\\+','\\=']
 while(i<src.length){
  const ch=src[i]
  if(ch==='\n'){line++;i++;continue}
  if(/\s/.test(ch)){i++;continue}
  if(ch==='%'){while(i<src.length&&src[i]!=='\n')i++;continue}
  const pair=src.slice(i,i+2)
  if(two.includes(pair)){out.push({k:'p',v:pair==='<-'?':-':pair,line});i+=2;continue}
  if(ch==='←'){out.push({k:'p',v:':-',line});i++;continue}
  if(ch==='∧'||ch==='&'){out.push({k:'p',v:',',line});i++;continue}
  if(ch==='∼'||ch==='~'||ch==='¬'){out.push({k:'p',v:'\\+',line});i++;continue}
  if('(),.[]|'.includes(ch)){out.push({k:'p',v:ch,line});i++;continue}
  if(ch==='"'){
   let j=i+1;while(j<src.length&&src[j]!=='"')j++
   out.push({k:'str',v:src.slice(i,j+1),line});i=j+1;continue
  }
  const m=/^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i))
  if(m){out.push({k:/^[A-Z_]/.test(m[0])?'var':'id',v:m[0],line});i+=m[0].length;continue}
  const n=/^-?\d+(\.\d+)?/.exec(src.slice(i))
  if(n){out.push({k:'num',v:n[0],line});i+=n[0].length;continue}
  errors.push('line '+line+': unexpected character “'+ch+'”');i++
 }
 return {out,errors}
}
export function parse(src:string):Program{
 const {out:toks,errors}=lex(src)
 const prog:Program={clauses:[],queries:[],assumables:[],errors}
 let p=0
 const peek=()=>toks[p],eat=(v?:string)=>{
  const t=toks[p]
  if(!t)throw Error('unexpected end of program')
  if(v!==undefined&&t.v!==v)throw Error('line '+t.line+': expected “'+v+'” but found “'+t.v+'”')
  p++;return t
 }
 function term():Term{
  const t=eat()
  if(t.k==='var')return {t:'v',n:t.v}
  if(t.k==='num'||t.k==='str')return {t:'c',n:t.v}
  if(t.v==='['){ // [a,b|T] list sugar over cons/nil
   if(peek()?.v===']'){eat();return {t:'c',n:'nil'}}
   const items=[term()]
   while(peek()?.v===','){eat();items.push(term())}
   let tail:Term={t:'c',n:'nil'}
   if(peek()?.v==='|'){eat();tail=term()}
   eat(']')
   return items.reduceRight<Term>((acc,x)=>({t:'f',n:'cons',a:[x,acc]}),tail)
  }
  if(t.k!=='id')throw Error('line '+t.line+': expected a term but found “'+t.v+'”')
  if(peek()?.v==='('){
   eat('(');const a=[term()]
   while(peek()?.v===','){eat();a.push(term())}
   eat(')');return {t:'f',n:t.v,a}
  }
  return {t:'c',n:t.v}
 }
 function atom():Term{
  const t=peek()
  if(!t||t.k!=='id')throw Error('line '+(t?.line??'?')+': an atom must start with a lower-case letter'+(t?' (found “'+t.v+'”)':''))
  return term()
 }
 function literal():Lit{
  const t=peek()
  if(t&&(t.v==='\\+'||t.v==='not')){eat();return {neg:true,atom:atom()}}
  if(t&&t.k==='var'){ // X \= Y
   const a=term();eat('\\=');return {neg:false,atom:a,ne:term()}
  }
  const a=atom()
  if(peek()?.v==='\\='){eat();return {neg:false,atom:a,ne:term()}}
  return {neg:false,atom:a}
 }
 function body(){
  const b=[literal()]
  while(peek()?.v===','){eat();b.push(literal())}
  return b
 }
 while(p<toks.length){
  const start=p,line=toks[p].line
  try{
   const t=peek()
   if(t.v==='?-'||t.v==='ask'){
    eat();const b=body();eat('.')
    prog.queries.push({body:b,src:litsStr(b)})
   }else if(t.v==='assumable'||t.v==='assumables'){
    eat();prog.assumables.push(atomName(atom()))
    while(peek()?.v===','){eat();prog.assumables.push(atomName(atom()))}
    eat('.')
   }else{
    const head=atom()
    const b=peek()?.v===':-'?(eat(),body()):[]
    eat('.')
    prog.clauses.push({head,body:b,index:prog.clauses.length,line,src:''})
   }
  }catch(e){
   prog.errors.push((e as Error).message)
   p=Math.max(p,start+1)
   while(p<toks.length&&toks[p-1]?.v!=='.')p++
  }
 }
 for(const c of prog.clauses)c.src=clauseStr(c,'prolog')
 return prog
}
const atomName=(t:Term)=>termStr(t)

// ---------------------------------------------------------------- printing
export function termStr(t:Term,depth=0):string{
 if(depth>400)return '…'
 if(t.t!=='f')return t.n
 if(t.n==='cons'&&t.a.length===2){
  const items:string[]=[];let x:Term=t,d=depth
  while(x.t==='f'&&x.n==='cons'&&x.a.length===2&&d<400){items.push(termStr(x.a[0],depth+1));x=x.a[1];d++}
  return '['+items.join(',')+(x.t==='c'&&x.n==='nil'?'':'|'+termStr(x,depth+1))+']'
 }
 return t.n+'('+t.a.map(a=>termStr(a,depth+1)).join(',')+')'
}
export type Style='prolog'|'logic'
export function litStr(l:Lit,style:Style='prolog'){
 if(l.ne)return termStr(l.atom)+' \\= '+termStr(l.ne)
 return (l.neg?(style==='logic'?'∼':'not '):'')+termStr(l.atom)
}
export function litsStr(b:Lit[],style:Style='prolog'){return b.map(l=>litStr(l,style)).join(style==='logic'?' ∧ ':', ')}
export function clauseStr(c:{head:Term,body:Lit[]},style:Style='prolog'){
 if(!c.body.length)return termStr(c.head)+(style==='prolog'?'.':'')
 return termStr(c.head)+(style==='logic'?' ← ':' :- ')+litsStr(c.body,style)+(style==='prolog'?'.':'')
}

// ---------------------------------------------------------------- terms and unification
export type Subst=Map<string,Term>
export function walk(t:Term,s:Subst):Term{
 let x=t,guard=0
 while(x.t==='v'&&s.has(x.n)&&guard++<1000)x=s.get(x.n)!
 return x
}
export function apply(t:Term,s:Subst,depth=0):Term{
 const x=walk(t,s)
 if(depth>400)return {t:'c',n:'…'}
 if(x.t==='f')return {t:'f',n:x.n,a:x.a.map(a=>apply(a,s,depth+1))}
 return x
}
function occurs(v:string,t:Term,s:Subst,depth=0):boolean{
 const x=walk(t,s)
 if(depth>200)return true
 if(x.t==='v')return x.n===v
 if(x.t==='f')return x.a.some(a=>occurs(v,a,s,depth+1))
 return false
}
export function unify(a:Term,b:Term,s:Subst=new Map(),occursCheck=true):Subst|null{
 const out=new Map(s),stack:[Term,Term][]=[[a,b]]
 while(stack.length){
  const [p,q]=stack.pop()!
  const x=walk(p,out),y=walk(q,out)
  if(x.t==='v'&&y.t==='v'&&x.n===y.n)continue
  if(x.t==='v'){if(occursCheck&&occurs(x.n,y,out))return null;out.set(x.n,y);continue}
  if(y.t==='v'){if(occursCheck&&occurs(y.n,x,out))return null;out.set(y.n,x);continue}
  if(x.t==='c'&&y.t==='c'){if(x.n!==y.n)return null;continue}
  if(x.t==='f'&&y.t==='f'&&x.n===y.n&&x.a.length===y.a.length){for(let i=0;i<x.a.length;i++)stack.push([x.a[i],y.a[i]]);continue}
  return null
 }
 return out
}
export function vars(t:Term,acc:string[]=[]):string[]{
 if(t.t==='v'){if(!acc.includes(t.n))acc.push(t.n)}
 else if(t.t==='f')for(const a of t.a)vars(a,acc)
 return acc
}
export const ground=(t:Term)=>vars(t).length===0
let anon=0
function rename(t:Term,k:string):Term{
 if(t.t==='v')return {t:'v',n:t.n==='_'?'_G'+(++anon):t.n+k}
 if(t.t==='f')return {t:'f',n:t.n,a:t.a.map(a=>rename(a,k))}
 return t
}
const renameLit=(l:Lit,k:string):Lit=>({neg:l.neg,atom:rename(l.atom,k),ne:l.ne&&rename(l.ne,k)})
const applyLit=(l:Lit,s:Subst):Lit=>({neg:l.neg,atom:apply(l.atom,s),ne:l.ne&&apply(l.ne,s)})
export const pred=(t:Term)=>t.t==='f'?t.n+'/'+t.a.length:t.n+'/0'

/** Figure 15.4, step by step, for the unification bench. */
export function unifyTrace(a:Term,b:Term){
 type Eq=[Term,Term]
 let E:Eq[]=[[a,b]],S:[string,Term][]=[]
 const steps:{E:string[],S:string[],note:string}[]=[]
 const show=()=>({E:E.map(([x,y])=>termStr(x)+' = '+termStr(y)),S:S.map(([v,t])=>v+'/'+termStr(t))})
 const replace=(t:Term,v:string,by:Term):Term=>t.t==='v'?(t.n===v?by:t):t.t==='f'?{t:'f',n:t.n,a:t.a.map(x=>replace(x,v,by))}:t
 steps.push({...show(),note:'start: E holds the one equation, S is empty'})
 let guard=0
 while(E.length&&guard++<60){
  const [x,y]=E.shift()!
  const txt=termStr(x)+' = '+termStr(y)
  if(termStr(x)===termStr(y)){steps.push({...show(),note:'select '+txt+': identical, drop it'});continue}
  if(x.t==='v'||y.t==='v'){
   const [v,t]=x.t==='v'?[x.n,y]:[(y as {n:string}).n,x]
   if(vars(t).includes(v)){steps.push({...show(),note:'select '+txt+': '+v+' occurs in '+termStr(t)+' (occurs check) → ⊥'});return {steps,mgu:null}}
   E=E.map(([p,q])=>[replace(p,v,t),replace(q,v,t)])
   S=S.map(([w,u])=>[w,replace(u,v,t)]);S.push([v,t])
   steps.push({...show(),note:'select '+txt+': bind '+v+'/'+termStr(t)+' and replace '+v+' everywhere'})
   continue
  }
  if(x.t==='f'&&y.t==='f'&&x.n===y.n&&x.a.length===y.a.length){
   E=[...x.a.map((p,i):Eq=>[p,y.a[i]]),...E]
   steps.push({...show(),note:'select '+txt+': same predicate and arity, split into argument equations'})
   continue
  }
  steps.push({...show(),note:'select '+txt+': different symbols → ⊥ (no unifier)'})
  return {steps,mgu:null}
 }
 return {steps,mgu:S.map(([v,t])=>v+'/'+termStr(t))}
}

// ---------------------------------------------------------------- bottom-up (Figure 5.3, Datalog §15.5.2, NAF Fig 5.11)
export type Derivation={atom:Term,key:string,clause:number,premises:string[],negated:string[],level:number,order:number}
export type Forward={events:Derivation[],facts:Map<string,Derivation>,stopped:boolean,unstratified:string|null,constants:string[]}
type Broken='none'|'unsound'|'incomplete'
function constantsOf(prog:Program,extra:Term[]=[]){
 const out=new Set<string>()
 const visit=(t:Term,top:boolean)=>{
  if(t.t==='c'&&!top)out.add(t.n)
  if(t.t==='f')for(const a of t.a)visit(a,false)
 }
 for(const c of prog.clauses){visit(c.head,true);for(const l of c.body){visit(l.atom,true);if(l.ne)visit(l.ne,false)}}
 for(const q of prog.queries)for(const l of q.body)visit(l.atom,true)
 for(const t of extra)visit(t,true)
 return [...out]
}
/** Predicate strata for negation as failure; null if a predicate depends negatively on itself. */
function strata(prog:Program){
 const preds=new Set<string>()
 for(const c of prog.clauses){preds.add(pred(c.head));for(const l of c.body)if(!l.ne)preds.add(pred(l.atom))}
 const level=new Map([...preds].map(p=>[p,0]))
 for(let round=0;round<=preds.size+1;round++){
  let changed=false
  for(const c of prog.clauses){
   const h=pred(c.head)
   for(const l of c.body){
    if(l.ne)continue
    const need=level.get(pred(l.atom))!+(l.neg?1:0)
    if(need>level.get(h)!){level.set(h,need);changed=true}
   }
  }
  if(!changed)return {level,ok:true as const}
  if(round===preds.size+1)break
 }
 const bad=[...level.entries()].sort((a,b)=>b[1]-a[1])[0]?.[0]??''
 return {level,ok:false as const,bad}
}
export function forward(prog:Program,opts:{assume?:string[],budget?:number,fair?:boolean,broken?:Broken}={}):Forward{
 const budget=opts.budget??400,fair=opts.fair??true,broken=opts.broken??'none'
 const extra:Clause[]=(opts.assume??[]).map((a,i)=>({head:parse(a+'.').clauses[0].head,body:[],index:prog.clauses.length+i,line:0,src:a+'.'}))
 const clauses=[...prog.clauses,...extra]
 const facts=new Map<string,Derivation>(),events:Derivation[]=[]
 const consts=constantsOf(prog)
 if(!consts.length)consts.push('c')
 const st=strata({...prog,clauses})
 let unstratified:string|null=null
 const level=st.level
 if(!st.ok){unstratified=st.bad}
 const maxLevel=Math.max(0,...level.values())
 let stopped=false
 // all substitutions of body literals against facts, in deterministic order
 function* matches(body:Lit[],i:number,s:Subst):Generator<{s:Subst,prem:string[],neg:string[]}>{
  if(i===body.length){yield {s,prem:[],neg:[]};return}
  const l=body[i]
  if(l.ne){
   const a=apply(l.atom,s),b=apply(l.ne,s)
   if(ground(a)&&ground(b)){if(termStr(a)!==termStr(b))yield* matches(body,i+1,s)}
   return
  }
  if(l.neg){
   if(unstratified)return
   const a=apply(l.atom,s)
   if(!ground(a))return  // unsafe negation: never fires in bottom-up
   if(!facts.has(termStr(a)))for(const r of matches(body,i+1,s))yield {s:r.s,prem:r.prem,neg:[termStr(a),...r.neg]}
   return
  }
  for(const [k,d] of facts){
   const s2=unify(l.atom,d.atom,s,true)
   if(s2)for(const r of matches(body,i+1,s2))yield {s:r.s,prem:[k,...r.prem],neg:r.neg}
  }
 }
 function* groundings(t:Term,s:Subst):Generator<Subst>{
  const free=vars(apply(t,s))
  if(!free.length){yield s;return}
  const idx=free.map(()=>0)
  while(true){
   const s2=new Map(s);free.forEach((v,j)=>s2.set(v,{t:'c',n:consts[idx[j]]}))
   yield s2
   let j=0
   while(j<free.length&&++idx[j]===consts.length){idx[j]=0;j++}
   if(j===free.length)return
  }
 }
 let cursor=0
 const stratumOf=(c:Clause)=>level.get(pred(c.head))??0
 for(let stratum=0;stratum<=(unstratified?0:maxLevel);stratum++){
  const active=clauses.filter(c=>unstratified?!c.body.some(l=>l.neg):stratumOf(c)===stratum)
  if(broken==='incomplete')for(let i=active.length-1;i>=0;i--)if(active[i].body.length>1)active.splice(i,1)
  cursor=0
  while(true){
   if(events.length>=budget){stopped=true;break}
   let fired=false
   for(let k=0;k<active.length&&!fired;k++){
    const c=active[fair?(cursor+k)%active.length:k]
    const safe=[...c.body.filter(l=>!l.neg&&!l.ne),...c.body.filter(l=>l.ne),...c.body.filter(l=>l.neg)]
    for(const m of matches(safe,0,new Map())){
     for(const g of groundings(c.head,m.s)){
      const h=apply(c.head,g),key=termStr(h)
      if(facts.has(key))continue
      const lv=1+Math.max(-1,...m.prem.map(p=>facts.get(p)!.level))
      const d:Derivation={atom:h,key,clause:c.index,premises:m.prem,negated:m.neg,level:c.body.length?Math.max(1,lv):0,order:events.length}
      facts.set(key,d);events.push(d);fired=true
      cursor=(active.indexOf(c)+1)%active.length
      break
     }
     if(fired)break
    }
   }
   if(!fired&&broken==='unsound'){
    // affirming the consequent: from h and h ← b, conclude b. Not a valid rule of inference.
    for(const c of active){
     if(!c.body.length||c.head.t==='f')continue
     const hk=termStr(c.head)
     if(!facts.has(hk))continue
     const b=c.body.find(l=>!l.neg&&!l.ne&&ground(l.atom)&&!facts.has(termStr(l.atom)))
     if(!b)continue
     const key=termStr(b.atom),d:Derivation={atom:b.atom,key,clause:c.index,premises:[hk],negated:[],level:facts.get(hk)!.level+1,order:events.length}
     facts.set(key,d);events.push(d);fired=true;break
    }
   }
   if(!fired)break
  }
  if(stopped)break
 }
 return {events,facts,stopped,unstratified,constants:consts}
}

// ---------------------------------------------------------------- top-down SLD (Figure 5.4, Figure 15.5, Fig 5.12)
export type TreeNode={
 id:number,parent:number,depth:number,goals:Lit[],answer:Term[],order:number,
 clause:number,mgu:string[],status:'open'|'fail'|'success'|'cut'|'flounder'|'done',note:string,children:number[],selected:number
}
export type Search={nodes:TreeNode[],answers:string[][],queryVars:string[],cut:boolean,exhausted:boolean,steps:number}
export function sld(prog:Program,query:Lit[],opts:{budget?:number,maxDepth?:number,all?:boolean,occursCheck?:boolean,naf?:number}={}):Search{
 const budget=opts.budget??140,maxDepth=opts.maxDepth??48,all=opts.all??false,oc=opts.occursCheck??true
 const qv:string[]=[];for(const l of query){vars(l.atom,qv);if(l.ne)vars(l.ne,qv)}
 const nodes:TreeNode[]=[],answers:string[][]=[]
 let cut=false,steps=0,stop=false
 const make=(parent:number,goals:Lit[],answer:Term[],clause:number,mgu:string[],note=''):TreeNode=>{
  const n:TreeNode={id:nodes.length,parent,depth:parent<0?0:nodes[parent].depth+1,goals,answer,order:nodes.length,clause,mgu,status:'open',note,children:[],selected:0}
  nodes.push(n);if(parent>=0)nodes[parent].children.push(n.id);steps++
  return n
 }
 // finite-failure test for a ground negated goal: a separate bounded search
 function proves(atom:Term,left:number):'yes'|'no'|'unknown'{
  if((opts.naf??0)>6)return 'unknown'
  const sub=sld(prog,[{neg:false,atom}],{budget:left,maxDepth,all:false,occursCheck:oc,naf:(opts.naf??0)+1})
  steps+=sub.steps
  if(sub.answers.length)return 'yes'
  return sub.cut?'unknown':'no'
 }
 function expand(n:TreeNode){
  if(stop)return
  if(!n.goals.length){
   n.status='success';answers.push(n.answer.map(t=>termStr(t)))
   n.note='empty body: answer'+(qv.length?' '+qv.map((v,i)=>v+' = '+termStr(n.answer[i])).join(', '):' yes')
   if(!all)stop=true
   return
  }
  if(steps>=budget||n.depth>=maxDepth){n.status='cut';n.note='budget reached here: no conclusion';cut=true;stop=true;return}
  // select the leftmost literal that can be decided now (delay unbound negations and \=)
  let i=n.goals.findIndex(l=>!(l.neg&&!ground(l.atom))&&!(l.ne&&!decidable(l)))
  if(i<0){n.status='flounder';n.note='only goals with free variables under negation remain: the proof flounders';return}
  n.selected=i
  const g=n.goals[i],rest=[...n.goals.slice(0,i),...n.goals.slice(i+1)]
  if(g.ne){
   const s=unify(g.atom,g.ne!,new Map(),oc)
   if(s){n.status='fail';n.note=termStr(g.atom)+' and '+termStr(g.ne!)+' unify, so \\= fails'}
   else{const c=make(n.id,rest,n.answer,-1,[],termStr(g.atom)+' \\= '+termStr(g.ne!)+' succeeds: they do not unify');expand(c);if(!stop)n.status='done'}
   return
  }
  if(g.neg){
   const r=proves(g.atom,Math.max(10,budget-steps))
   if(r==='yes'){n.status='fail';n.note='not '+termStr(g.atom)+' fails: '+termStr(g.atom)+' has a proof'}
   else if(r==='unknown'){n.status='cut';n.note='the sub-proof of '+termStr(g.atom)+' did not finish: no conclusion';cut=true;stop=true}
   else{const c=make(n.id,rest,n.answer,-1,[],'not '+termStr(g.atom)+' succeeds: every attempt to prove it failed finitely');expand(c);if(!stop)n.status='done'}
   return
  }
  let tried=0
  for(const cl of prog.clauses){
   if(stop)return
   const k=String(steps+1)
   const head=rename(cl.head,k),s=unify(g.atom,head,new Map(),oc)
   if(!s)continue
   tried++
   const body=cl.body.map(l=>renameLit(l,k))
   const goals=[...body,...rest].map(l=>applyLit(l,s)),answer=n.answer.map(t=>apply(t,s))
   const shown=new Set([...vars(g.atom),...vars(head)])
   const mgu=[...s.keys()].filter(v=>shown.has(v)).map(v=>v+'/'+termStr(apply({t:'v',n:v},s)))
   const c=make(n.id,goals,answer,cl.index,mgu)
   expand(c)
  }
  if(stop)return
  if(!tried){n.status='fail';n.note='no clause head unifies with '+termStr(g.atom)}
  else n.status='done'
 }
 function decidable(l:Lit){
  const a=l.atom,b=l.ne!
  if(!unify(a,b,new Map(),oc))return true
  return termStr(a)===termStr(b)||ground(a)&&ground(b)
 }
 const root=make(-1,query,qv.map(n=>({t:'v',n}) as Term),-1,[],'initial answer clause')
 expand(root)
 return {nodes,answers,queryVars:qv,cut,exhausted:!cut,steps}
}
export function answerClause(n:TreeNode,qv:string[],style:Style){
 const yes=qv.length?'yes('+n.answer.map(t=>termStr(t)).join(',')+')':'yes'
 return yes+' ← '+(n.goals.length?litsStr(n.goals,style):'')
}

// ---------------------------------------------------------------- semantics (§5.1.2)
export function propositional(prog:Program){
 const atoms=new Set<string>()
 const see=(t:Term)=>{if(t.t!=='c')return false;if(t.n!=='false')atoms.add(t.n);return true}
 for(const c of prog.clauses){if(!see(c.head))return null;for(const l of c.body)if(l.ne||!see(l.atom))return null}
 for(const q of prog.queries)for(const l of q.body)if(!see(l.atom))return null
 return [...atoms]
}
export type Worlds={atoms:string[],models:number[],count:number,entailed:string[],truth:(world:number,atom:string)=>boolean}
/** Brute force over every interpretation. Bit j of a world index is atom j. Classical reading of ∼ as ¬. */
export function worlds(prog:Program,atomsIn?:string[],upto?:number):Worlds|null{
 const atoms=atomsIn??propositional(prog)
 if(!atoms||atoms.length>12)return null
 const idx=new Map(atoms.map((a,i)=>[a,i]))
 const value=(w:number,t:Term)=>t.t==='c'&&t.n!=='false'&&idx.has(t.n)?(w>>idx.get(t.n)!&1)===1:false
 const clauses=prog.clauses.slice(0,upto??prog.clauses.length)
 const models:number[]=[]
 for(let w=0;w<1<<atoms.length;w++){
  const ok=clauses.every(c=>value(w,c.head)||c.body.some(l=>l.neg?value(w,l.atom):!value(w,l.atom)))
  if(ok)models.push(w)
 }
 const entailed=models.length?atoms.filter(a=>models.every(w=>(w>>idx.get(a)!&1)===1)):[...atoms]
 return {atoms,models,count:1<<atoms.length,entailed,truth:(w,a)=>(w>>idx.get(a)!&1)===1}
}

// ---------------------------------------------------------------- assumptions (§5.6, §5.8)
function subsets(xs:string[]){
 const out:string[][]=[]
 for(let m=0;m<1<<xs.length;m++)out.push(xs.filter((_,i)=>m>>i&1))
 return out.sort((a,b)=>a.length-b.length)
}
const minimal=(sets:string[][])=>sets.filter(a=>!sets.some(b=>b.length<a.length&&b.every(x=>a.includes(x))))
export function conflicts(prog:Program){
 const A=prog.assumables.slice(0,10)
 const all=subsets(A).filter(S=>forward(prog,{assume:S}).facts.has('false'))
 const conf=minimal(all)
 const hits=minimal(subsets(A).filter(S=>conf.every(c=>c.some(x=>S.includes(x)))))
 return {assumables:A,conflicts:conf,diagnoses:conf.length?hits:[]}
}
export function explanations(prog:Program,observation:string[]){
 const A=prog.assumables.slice(0,10)
 const ok=subsets(A).filter(S=>{const f=forward(prog,{assume:S}).facts;return !f.has('false')&&observation.every(o=>f.has(o))})
 return minimal(ok)
}
