import {mount,el,button,choose,slider} from '../../../engine/index.ts'
import {chapters,steps,starts,overview} from './study.ts'
import {questions} from './quiz.ts'
import {build,HUE,type Scene} from './scene.ts'
import {overlay} from './overlay.ts'
import {D,initial,eliza,elizaLines,counts,metrics,roc,fmt,big,transcript,notes,noteGloss,book,lookup,type State} from './model.ts'
import './style.css'

const s=initial(),keys=Object.keys(s) as (keyof State)[]
const lit:Scene['lit']={}
let scene=build(s,lit),current=0,sync=()=>{},update=()=>{}
const limits:Record<keyof State,number>={spell:D.spell.length-1,sys:3,set:1,clf:1,flip:1,thr:100,hand:1,depth:5,t:4096,shared:1,eliza:elizaLines.length-1,msg:transcript.length,reveal:1,note:notes.length-1}
const state={
  encode:()=>keys.map(k=>s[k]).join('.'),
  restore:(v:string)=>{
    const a=v.split('.').map(Number)
    if(a.length!==keys.length||a.some((x,i)=>!Number.isInteger(x)||x<0||x>limits[keys[i]]))return
    keys.forEach((k,i)=>s[k]=a[i]);update()
  }
}
const set=(patch:Partial<State>)=>{
  if(Object.entries(patch).every(([k,v])=>s[k as keyof State]===v))return
  Object.assign(s,patch);update()
}
const no=(title:string)=>steps.findIndex(x=>x.title===title)
// The tour animates the computation where one exists: the threshold sweeps, examples accumulate.
steps[no('Slide the threshold')].onTime=f=>{if(f)set({hand:0,thr:Math.round(95-90*Math.min(1,f/.9))})}
steps[no('Who built the invariance?')].onTime=f=>{if(f)set({t:Math.round(1200*Math.min(1,f/.85))})}
steps[no('The imitation game')].onTime=f=>{if(f)set({reveal:0,msg:Math.min(transcript.length,Math.floor(f/.8*transcript.length))})}
steps[no('The Chinese room')].onTime=f=>{if(f)set({note:Math.min(notes.length-1,Math.floor(f/.85*notes.length))})}
steps[no('Is a spell checker AI?')].onTime=f=>{if(f)set({spell:Math.min(D.spell.length-1,Math.floor(f*D.spell.length))})}

const app=mount({title:'Introduction',number:'00',chapters,questions,state,overview,
  home:location.pathname.includes('/review/site/')?'../../../../index.html':undefined,
  theme:{accent:HUE,sky:'#F3EFE6',panel:'#FBF9F4',family:HUE,flow:HUE},
  legend:[[HUE,'Lane · route'],['#E2452B','Error']]
},({world,dock,refresh})=>{
  overlay(world,()=>scene,starts,i=>app.go(i))
  const box=el('div',dock,'labbox'),tools=el('div',box,'labtools'),status=el('div',box,'labstatus')
  const reset=button(dock,'Reset',()=>{Object.assign(s,initial());update();controls(current)},'labreset')
  reset.title='Restore every experiment to its starting values'
  function push(){
    const here=steps[current]?.title
    lit.eliza=here==='ELIZA’s trick'?eliza(elizaLines[s.eliza]).rule:undefined
    lit.quad=here==='Where the examples sit'?[2,0,1,3][s.sys]:undefined
    lit.grid=s.t>0&&!s.shared?D.sockets.samples[s.t-1]:undefined
    scene=build(s,lit)
    for(const b of scene.blocks){
      b.version=JSON.stringify([Array.from(b.values),b.at,b.size,b.height?Array.from(b.values,(v,i)=>b.height!(i,v)):0,b.label,b.id==='quad'?lit.quad:b.id==='eliza'?lit.eliza:b.id==='grid'?lit.grid:b.id==='hist'?scene.errors:b.id==='tape'?[scene.sent,s.reveal]:b.id==='book'?scene.rule:0])
      world.block(b)
    }
    for(const p of scene.paths)world.path(p)
  }
  update=()=>{push();sync();refresh()}
  push()
  const jump=(text:string,title:string)=>button(tools,text,()=>app.go(no(title)))
  function controls(i:number){
    const was=current;current=i;tools.replaceChildren()
    // Some steps need the instrument in a particular state to show their point.
    const preset:Record<string,Partial<State>>={'Four boxes':{hand:1,flip:0},'Accuracy can lie':{hand:1,flip:0},'Which mistake costs more?':{hand:1,flip:0},
      'Slide the threshold':{hand:0,flip:0,set:0,clf:0,thr:90},'Worse than a coin':{hand:0,flip:1,set:0,clf:0,thr:50},'Red means stop':{hand:0,flip:0,set:1,clf:0,thr:50},
      'The imitation game':{reveal:0},'A one-sided test':{reveal:1,msg:transcript.length}}
    if(was!==i&&preset[steps[i].title])Object.assign(s,preset[steps[i].title])
    if(was!==i)push()
    const ch=steps[i].title,mirror:(()=>void)[]=[]
    const pick=(label:string,key:keyof State,items:string[])=>{const e=choose(tools,label,items,s[key],v=>set({[key]:v}));mirror.push(()=>e.selectedIndex=s[key]);return e}
    const flag=(label:string,key:keyof State,patch:Partial<State>={})=>{
      const b=button(tools,label,()=>set({[key]:+!s[key],...patch}))
      mirror.push(()=>b.setAttribute('aria-pressed',String(!!s[key])));return b
    }
    const dial=(label:string,key:keyof State,min:number,max:number,format:(v:number)=>string,patch:Partial<State>={})=>{
      const e=slider(tools,label,s[key],min,max,1,v=>set({[key]:v,...patch}),format)
      mirror.push(()=>{e.value=String(s[key]);(e.previousElementSibling as HTMLOutputElement).value=format(s[key])});return e
    }
    let describe=()=>chapters.reduce((n,c)=>n+c.steps.length,0)+' steps · '+questions.length+' practice questions · drag to orbit, click anything to inspect'
    const chapter=chapters.findIndex(c=>c.steps.some(x=>x.title===ch))
    if(ch==='Is a spell checker AI?'||ch==='The AI effect'){
      pick('Misspelling','spell',D.spell.map(x=>'“'+x.typo+'”  ·  '+x.source))
      describe=()=>{const x=D.spell[s.spell];return x.candidates+' single-edit candidates  ·  in the word list: '+(x.found.join(', ')||'none')+(x.known?'  ·  “'+x.typo+'” itself is in the list, so it is not flagged':'')}
    }else if(ch==='The imitation game'||ch==='A one-sided test'){
      button(tools,'Send next message',()=>set({msg:Math.min(transcript.length,s.msg+1)}))
      button(tools,'Start over',()=>set({msg:0,reveal:0}))
      flag('Reveal the players','reveal')
      describe=()=>{
        const last=transcript[s.msg-1]
        return s.msg+' of '+transcript.length+' messages'+(last?'  ·  last: '+(last.who==='C'?'C asks':s.reveal?(last.who==='X'?'B (machine)':'A (human)'):last.who)+'  “'+last.text+'”':'')+(s.reveal?'  ·  X is the machine (ELIZA rules), Y the person':'  ·  you are the judge: which of X and Y is the machine?')
      }
    }else if(ch==='The Chinese room'){
      pick('Note passed in','note',notes.map((q,k)=>q+'  ·  '+noteGloss[k]))
      describe=()=>{const r=lookup(notes[s.note]);return 'rule '+(r+1)+(r===book.length-1?' (no match: fallback)':' matched by shape')+'  ·  out: '+book[r].a+'  ·  “'+book[r].ga+'”'}
    }else if(ch==='ELIZA’s trick'){
      pick('Say to ELIZA','eliza',elizaLines)
      describe=()=>{const r=eliza(elizaLines[s.eliza]);return 'ELIZA: '+r.reply+'   ·   rule '+(r.rule+1)}
    }else if(ch==='Where the examples sit'){
      pick('System','sys',['Turing test → acting humanly','Cognitive model → thinking humanly','Theorem prover → thinking rationally','Chess engine → acting rationally'])
      describe=()=>['Judged only by passing for human.','Judged by matching how people actually think.','Judged by drawing logically correct conclusions.','Judged by acting to maximise expected performance.'][s.sys]
    }else if(chapter===3||ch==='Red means stop'){
      if(ch!=='No IQ for machines'){
        flag('Handout example','hand')
        pick('Detector','clf',['Raw colour','Colour constancy']).onchange=e=>set({clf:(e.target as HTMLSelectElement).selectedIndex,hand:0})
        pick('Test set','set',['1 stop sign in 100','Balanced 50 / 50']).onchange=e=>set({set:(e.target as HTMLSelectElement).selectedIndex,hand:0})
        dial('Threshold','thr',1,99,v=>(v/100).toFixed(2),{hand:0})
        flag('Flip output','flip',{hand:0})
        describe=()=>{
          const c=counts(s),m=metrics(c),r=roc(s)
          return (s.hand?'Handout example (fixed counts)':'Live detector')+'  ·  TP '+c.tp+'  FN '+c.fn+'  FP '+c.fp+'  TN '+c.tn+'  ·  TPR '+fmt(m.tpr,2)+'  FPR '+fmt(m.fpr,2)+'  precision '+fmt(m.precision,2)+'  accuracy '+fmt(m.accuracy,3)+(s.hand?'':'  ·  AUC '+fmt(r.area,3))+(m.tpr<m.fpr?'  ·  TPR < FPR: worse than a coin':'')
        }
      }else{jump('See the four boxes','Four boxes')}
    }else if(ch==='Who built the invariance?'){
      dial('Examples seen','t',0,4096,v=>big(v))
      flag('One shared detector','shared')
      describe=()=>{const seen=s.shared?(s.t?144:0):new Set(D.sockets.samples.slice(0,s.t)).size;return seen+' of 144 positions recognised after '+big(s.t)+' examples'+(s.shared?' (one shared detector)':'  ·  separate detectors finish at example '+D.sockets.complete)}
    }else if(chapter===4&&['Chess, 1997','Strength without human mechanisms'].includes(ch)){
      button(tools,'Inspect 1. e4 e5',()=>app.select({id:'tree',index:D.chess.first.indexOf('e4')*20+D.chess.reply.indexOf('e5')}))
      button(tools,'Ply 5 bar',()=>app.select({id:'perft',index:4}))
      button(tools,'200M per second',()=>app.select({id:'perft',index:5}))
      describe=()=>D.chess.perft.map((v,k)=>'ply '+(k+1)+': '+big(v)).join('  ·  ')
    }else{
      const zones:[string,string][]=[['Is this AI?','Is a spell checker AI?'],['Imitation game','The imitation game'],['Definitions','Two questions, four answers'],['Scorecard','Four boxes'],['Bitter Lesson','Seventy years, one lesson'],['Better Lesson','Who built the invariance?']]
      for(const [t,target] of zones)if(target!==ch)jump(t,target)
    }
    sync=()=>{mirror.forEach(f=>f());status.textContent=describe()}
    sync()
  }
  steps.forEach((x,i)=>x.extra=()=>controls(i))
  // The colour overrides follow the light/night switch.
  dock.closest('main')!.querySelector('.mode')?.addEventListener('click',()=>refresh())
})
document.body.classList.add('intro00')
const brand=app.root.querySelector('.brand')
if(brand?.lastChild)brand.lastChild.textContent='Unit 1'
