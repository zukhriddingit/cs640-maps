import {mount,el,button,choose,slider,toggle,type Step} from '../../../engine/index.ts'
import './rb.css'
import {attach,render,onUpdate,screenOf,bounds,benches,presets,benchPresets,load,setText,compute,ask,queryErrors,locator,overview,bridge,type BenchKey} from './scene.ts'
import {chapters,plans,type Plan} from './study.ts'
import {questions} from './quiz.ts'
import {parse,unifyTrace} from './logic.ts'

const family='#A14A3B'
let active:BenchKey='A'
let entered='',restoring=false
let timers:number[]=[]
const stop=()=>{timers.forEach(t=>clearInterval(t));timers=[]}

const steps:Step[]=chapters.flatMap(c=>c.steps)
for(const s of steps){
 const plan=plans.get(s.title)
 s.extra=host=>{
  if(entered!==s.title){
   entered=s.title;stop()
   if(!restoring&&plan)enter(plan)
   restoring=false
  }
  if(plan?.bench)setActive(plan.bench,false)
  if(plan)tools(plan,host)
 }
}
function enter(p:Plan){
 const touched=new Set<BenchKey>()
 for(const [key,preset] of Object.entries(p.load??{}) as [BenchKey,string][]){
  const b=benches[key]
  if(b.preset!==preset||b.edited||p.reset)load(key,preset)
  touched.add(key)
 }
 for(const [key,q] of Object.entries(p.query??{}) as [BenchKey,string][]){
  const b=benches[key]
  if(b.query!==q||b.all!==!!p.all){b.query=q;b.all=!!p.all;ask(key)}
  touched.add(key)
 }
 if(p.patch){p.patch();for(const k of ['A','B','C','D'] as BenchKey[])touched.add(k)}
 for(const k of touched)render(k)
 worldRef?.commit()
}

const spec={
 title:'Rule-based systems',number:'03',home:'../../index.html',
 theme:{accent:family,sky:'#F3EFE6',panel:'#FBF9F4',flow:family,family},
 legend:[[family,'Brick: true or derived (raised, marked); inference links'],['#E2452B','Failure or mismatch']] as [string,string][],
 overview,chapters,questions,
 state:{
  encode(){
   const o:Record<string,unknown>={a:active}
   for(const k of ['A','B','C','D'] as BenchKey[]){
    const b=benches[k]
    o[k]={p:b.preset,t:b.edited?b.text:undefined,q:b.query,o:b.observation,s:b.shown<b.fwd.events.length?b.shown:undefined,
     r:b.search&&b.revealed<b.search.nodes.length?b.revealed:undefined,x:[b.broken,+b.occurs,+b.fair,+b.all,b.budget,b.depth,b.upto,b.world]}
   }
   return JSON.stringify(o)
  },
  restore(saved:string){
   try{
    const o=JSON.parse(saved)
    for(const k of ['A','B','C','D'] as BenchKey[]){
     const v=o[k];if(!v||!presets[v.p])continue
     const b=benches[k]
     b.preset=v.p;b.text=v.t??presets[v.p].text;b.edited=!!v.t;b.query=v.q??b.query;b.observation=v.o??b.observation
     if(Array.isArray(v.x))[b.broken,b.occurs,b.fair,b.all,b.budget,b.depth,b.upto,b.world]=[v.x[0],!!v.x[1],!!v.x[2],!!v.x[3],v.x[4],v.x[5],v.x[6],v.x[7]]
     compute(k)
     if(typeof v.s==='number')b.shown=Math.min(v.s,b.fwd.events.length)
     if(typeof v.r==='number'&&b.search)b.revealed=Math.min(v.r,b.search.nodes.length)
     render(k)
    }
    if(o.a)active=o.a
    restoring=true;entered=''
   }catch{/* a malformed hash falls back to the tour */}
  }
 }
}

// ---------------------------------------------------------------- dock: the live engine controls
let app:ReturnType<typeof mount>|undefined
let worldRef:import('../../../engine/index.ts').World|undefined
let setActive:(k:BenchKey,redraw?:boolean)=>void=()=>{}
let syncDock=()=>{}
app=mount(spec,({world,dock,refresh})=>{
 attach({world,refresh,family});worldRef=world
 onUpdate(()=>syncDock())
 for(const k of ['K','A','D','B','C'] as const)render(k)
 const mini=button(dock,'',()=>document.querySelector<HTMLButtonElement>('[title="Whole map"]')?.click(),'locator')
 mini.title='Frame the whole map';mini.setAttribute('aria-label',mini.title)
 const canvas=el('canvas',mini);canvas.width=300;canvas.height=210
 locator(canvas)
 const box=el('div',dock,'labbox')
 const row1=el('div',box,'labtools'),row2=el('div',box,'labtools'),status=el('div',box,'labstatus')
 const bench=choose(row1,'Which bench the controls drive',(['A','B','C','D'] as BenchKey[]).map(k=>benches[k].title),0,i=>setActive((['A','B','C','D'] as BenchKey[])[i]))
 const edit=button(row1,'Program…',()=>editor.toggle())
 edit.title='Edit the facts and rules of this bench'
 const fwdLabel=el('span',row1,'lablabel','Bottom-up')
 const clear=button(row1,'Clear',()=>{stop();const b=benches[active];b.shown=0;update(active)})
 clear.title='Remove every derived card and start from an empty consequence set'
 const fstep=button(row1,'Step',()=>{stop();const b=benches[active];if(b.shown>=b.fwd.events.length)b.shown=0;b.shown++;update(active)})
 fstep.title='Fire one rule instance'
 const frun=button(row1,'Run to fixed point',()=>{
  stop();const b=benches[active]
  if(b.shown>=b.fwd.events.length)b.shown=0
  timers.push(window.setInterval(()=>{if(b.shown>=b.fwd.events.length)return stop();b.shown++;update(active)},b.fwd.events.length>40?90:320))
 })
 const qLabel=el('span',row2,'lablabel','Top-down  ?-')
 const query=el('input',row2,'query');query.type='text';query.spellcheck=false;query.setAttribute('aria-label','Query')
 query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();runQuery(true)}}
 const qstep=button(row2,'Step',()=>{
  stop();const b=benches[active]
  if(!b.search||query.value!==b.query){if(!setQuery())return;b.revealed=1}
  else{if(b.revealed>=b.search.nodes.length)b.revealed=0;b.revealed++}
  update(active)
 })
 qstep.title='Expand one more node of the search tree'
 const qrun=button(row2,'Run',()=>runQuery(true))
 const allBtn=toggle(row2,'All answers',false,on=>{benches[active].all=on;ask(active);update(active)})
 const budget=slider(row2,'Budget',60,20,200,10,v=>{const b=benches[active];b.budget=v;if(active!=='A'&&active!=='C')compute(active);else ask(active);update(active)},v=>v+' nodes')
 function setQuery(){
  const b=benches[active],err=queryErrors(query.value)
  if(err.length){status.textContent='Query: '+err[0];status.classList.add('bad');return false}
  b.query=query.value;ask(active);return true
 }
 function runQuery(animate:boolean){
  stop()
  if(!setQuery())return
  const b=benches[active]
  if(!b.search)return update(active)
  if(!animate)return update(active)
  b.revealed=0
  const n=b.search.nodes.length
  timers.push(window.setInterval(()=>{if(b.revealed>=n)return stop();b.revealed=Math.min(n,b.revealed+(n>60?3:1));update(active)},n>60?60:200))
 }
 const obsLabel=el('span',row2,'lablabel','Observe')
 const obs=el('input',row2,'query');obs.type='text';obs.spellcheck=false;obs.setAttribute('aria-label','Observation for abduction')
 obs.onkeydown=e=>{if(e.key==='Enter'){benches.D.observation=obs.value;update('D')}}
 const explain=button(row2,'Explain',()=>{benches.D.observation=obs.value;update('D')})

 // the program editor floats over the stage
 const stage=document.querySelector<HTMLElement>('.stage')!
 const panel=el('div',stage,'editor');panel.hidden=true
 const head=el('div',panel,'edhead')
 const edTitle=el('strong',head)
 button(head,'×',()=>editor.toggle(false),'edclose').setAttribute('aria-label','Close the editor')
 const pick=el('select',panel);pick.setAttribute('aria-label','Load a program')
 const text=el('textarea',panel);text.spellcheck=false;text.setAttribute('aria-label','Program text')
 const errs=el('div',panel,'ederr')
 const edRow=el('div',panel,'edrow')
 button(edRow,'Apply',()=>{stop();setText(active,text.value);update(active);editor.fill()},'primary')
 button(edRow,'Revert',()=>{stop();load(active,benches[active].preset,true);update(active);editor.fill()})
 el('div',panel,'edhint','Facts end with a dot. Rules: head :- body, body. Variables start upper-case. Also accepted: ← ∧ ~ not \\= false :- …  and assumable a, b.')
 const editor={
  toggle(on=panel.hidden){panel.hidden=!on;edit.setAttribute('aria-pressed',String(on));if(on)editor.fill()},
  fill(){
   const b=benches[active]
   edTitle.textContent=b.title
   pick.replaceChildren()
   for(const k of benchPresets[active])pick.add(new Option(presets[k].title+'  ·  '+presets[k].source,k,false,k===b.preset))
   pick.onchange=()=>{stop();load(active,pick.value);update(active);editor.fill()}
   text.value=b.text
   errs.textContent=b.prog.errors.length?b.prog.errors.slice(0,3).join('\n'):(presets[b.preset].note||'')
   errs.classList.toggle('bad',b.prog.errors.length>0)
  }
 }
 setActive=(k,redraw=true)=>{
  active=k;bench.selectedIndex=['A','B','C','D'].indexOf(k)
  if(!panel.hidden)editor.fill()
  if(redraw)syncDock();else syncDock()
 }
 function update(k:BenchKey){render(k);refresh();syncDock()}
 syncDock=()=>{
  const b=benches[active],f=b.fwd
  const isD=active==='D'
  for(const n of [fwdLabel,clear,fstep,frun])n.hidden=isD
  for(const n of [qLabel,query,qstep,qrun,allBtn,budget.parentElement!])n.hidden=isD
  for(const n of [obsLabel,obs,explain])n.hidden=!isD
  if(document.activeElement!==query)query.value=b.query
  if(document.activeElement!==obs)obs.value=b.observation
  allBtn.setAttribute('aria-pressed',String(b.all))
  budget.value=String(b.budget);(budget.previousElementSibling as HTMLOutputElement).value=b.budget+' nodes'
  status.classList.remove('bad')
  const parts:string[]=[]
  if(b.prog.errors.length){parts.push('Program error: '+b.prog.errors[0]);status.classList.add('bad')}
  if(!isD){
   parts.push(f.unstratified?'Not stratified: '+f.unstratified+' depends negatively on itself, so bottom-up negation as failure is undefined':
    b.shown+' of '+f.events.length+' derivations'+(f.stopped?' · budget reached, no fixed point':b.shown===f.events.length?' · fixed point':''))
   const s=b.search
   if(s){
    const yes=s.answers.length
    const shown=s.queryVars.length&&yes?s.answers.slice(0,3).map(a=>s.queryVars.map((v,i)=>v+'='+a[i]).join(' ')).join('; ')+(yes>3?' …':''):''
    parts.push('?- '+b.query+'  →  '+(b.revealed<s.nodes.length?'searching '+b.revealed+'/'+s.nodes.length:yes?(s.queryVars.length?shown:'yes'):s.cut?'no answer: budget reached (unknown)':s.nodes.some(n=>n.status==='flounder')?'flounders':'no (finite failure)'))
   }
  }else{
   parts.push('Observation: '+(b.observation||'—'))
  }
  status.textContent=parts.join('   ·   ')
 }
 world.onSelect=(orig=>(r=>{
  const k=r.id[0] as BenchKey
  if(r.id==='A-worlds'&&r.index!==undefined){benches.A.world=r.index;render('A');refresh()}
  if(['A','B','C','D'].includes(k)&&r.id[1]==='-')setActive(k)
  orig?.(r)
 }))(world.onSelect)
 syncDock()
})
// the brand label belongs to this unit
const brand=document.querySelector<HTMLElement>('.brand')
if(brand)brand.innerHTML=brand.innerHTML.replace('Unit 4','Unit 1')

// ---------------------------------------------------------------- per-step tools in the study panel
function tools(p:Plan,host:HTMLElement){
 if(!p.tools?.length)return
 const row=el('div',host,'steptools')
 const redo=(k:BenchKey)=>{compute(k);render(k);app!.refresh();syncDock()}
 for(const t of p.tools){
  if(t==='broken'){
   const b=benches.A
   el('span',row,'lablabel','Prover')
   choose(row,'Which prover builds the tower',['Sound and complete (modus ponens)','Unsound: also affirm the consequent','Incomplete: skip rules with two or more body atoms'],['none','unsound','incomplete'].indexOf(b.broken),i=>{b.broken=(['none','unsound','incomplete'] as const)[i];redo('A')})
  }else if(t==='tell'){
   const b=benches.A
   const n=b.prog.clauses.length
   slider(row,'Axioms told',b.upto<0?n:b.upto,0,n,1,v=>{b.upto=v>=n?-1:v;render('A');app!.refresh()},v=>v+' of '+n)
  }else if(t==='occurs'){
   const b=benches.B
   toggle(row,'Occurs check',b.occurs,on=>{b.occurs=on;ask('B');render('B');app!.refresh();syncDock()})
  }else if(t==='fair'){
   const b=benches.B
   toggle(row,'Fair rule order',b.fair,on=>{b.fair=on;redo('B')})
  }else if(t.startsWith('load:')){
   const [,key,list]=t.split(':') as [string,BenchKey,string]
   for(const k of list.split(',')){
    const bt=button(row,presets[k].title,()=>{stop();load(key,k);setActive(key);render(key);app!.refresh();syncDock();row.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===bt)))})
    bt.setAttribute('aria-pressed',String(benches[key].preset===k))
   }
  }else if(t.startsWith('ask:')){
   const [,key,list]=t.split(':') as [string,BenchKey,string]
   for(const q of list.split('|')){
    button(row,'?- '+q,()=>{stop();const b=benches[key];b.query=q;ask(key);setActive(key);render(key);app!.refresh();syncDock()})
   }
  }else if(t==='cyc'){
   const b=benches.C
   for(const tag of ['A1','A2','A3','A4','A5','A6']){
    const on=!offRule(b.text,tag)
    toggle(row,tag,on,v=>{b.text=switchRule(b.text,tag,v);b.edited=b.text!==presets[b.preset].text;redo('C')})
   }
  }else if(t==='unify'){
   unifyBench(row)
  }
 }
}
// rules in the smile program follow a "% An …" comment line; switching off prefixes the rule with %off
function offRule(text:string,tag:string){
 const lines=text.split('\n'),i=lines.findIndex(l=>l.startsWith('% '+tag+' '))
 return i>=0&&lines[i+1]?.startsWith('%off ')
}
function switchRule(text:string,tag:string,on:boolean){
 const lines=text.split('\n'),i=lines.findIndex(l=>l.startsWith('% '+tag+' '))
 if(i<0||!lines[i+1])return text
 lines[i+1]=on?lines[i+1].replace(/^%off /,''):lines[i+1].startsWith('%off ')?lines[i+1]:'%off '+lines[i+1]
 return lines.join('\n')
}
function unifyBench(host:HTMLElement){
 const wrap=el('div',host,'unify')
 const a=el('input',wrap,'query'),b=el('input',wrap,'query')
 a.value='p(X,Y,Y)';b.value='p(a,Z,b)'
 a.setAttribute('aria-label','First atom');b.setAttribute('aria-label','Second atom')
 const out=el('ol',wrap,'trace')
 const go=()=>{
  out.replaceChildren()
  const x=parse(a.value.replace(/\.?\s*$/,'.')),y=parse(b.value.replace(/\.?\s*$/,'.'))
  if(x.errors.length||y.errors.length||!x.clauses[0]||!y.clauses[0]){el('li',out,'bad','Type two atoms, such as p(X,Y,Y) and p(a,Z,b).');return}
  const t=unifyTrace(x.clauses[0].head,y.clauses[0].head)
  for(const s of t.steps){const li=el('li',out);el('div',li,'',s.note);el('code',li,'','E = {'+s.E.join(', ')+'}   S = {'+s.S.join(', ')+'}')}
  el('li',out,t.mgu?'good':'bad',t.mgu?'MGU = {'+t.mgu.join(', ')+'}':'⊥ — the atoms do not unify')
 }
 const row=el('div',wrap,'edrow')
 button(row,'Unify',go,'primary')
 for(const [p,q] of [['p(X,Y,Y)','p(a,Z,b)'],['p(a,Y,Y)','p(Z,Z,b)'],['borders(peru,X)','borders(Y,chile)'],['lt(Y,Y)','lt(X,s(X))']])
  button(row,p+' = '+q,()=>{a.value=p;b.value=q;go()})
 a.onkeydown=b.onkeydown=e=>{if(e.key==='Enter')go()}
 go()
}
void bridge
;(window as unknown as {rb03:unknown}).rb03={screenOf,bounds}
