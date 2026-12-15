import {mount,el,button,choose,slider} from '../../../engine/index.ts'
import {chapters,steps,overview} from './study.ts'
import {questions} from './quiz.ts'
import {build} from './scene.ts'
import {initial,decode,fmt,side,sum,type Run} from './lab.ts'
import {drafting} from './drafting.ts'
import './lab.css'

const r=initial()
let result=build(r),current=1,sync=()=>{},update=()=>{}
const state={
 encode:()=>Object.values(r).join('.'),
 restore:(s:string)=>{const run=decode(s);if(run){Object.assign(r,run);update()}}
}
const set=(patch:Partial<Run>)=>{
 if(Object.entries(patch).every(([k,v])=>r[k as keyof Run]===v))return
 Object.assign(r,patch);update()
}
for(const [i,step] of steps.entries()){
 const no=i+1
 if([4,9,12,14,24,25,28].includes(no))step.onTime=f=>{
  if(!f)return
  const t=Math.min(1,Math.max(0,(f-.04)/.92))
  if(t===0)return
  if(no===4||no===9)set({move:Math.floor(t*(2**r.n-1))})
  if(no===12)set({turn:Math.floor(60*t)})
  if(no===14)set({round:Math.min(2,Math.floor(t*3))})
  if(no===24)set({depth:Math.min(5,1+Math.floor(t*5))})
  if(no===25)set({epoch:Math.round(50*t)})
  if(no===28)set({rolls:Math.round(2048**t)})
 }
}
const app=mount({title:'Neurosymbolic reasoning',number:'23',home:location.protocol==='file:'&&location.pathname.includes('/review/')?'../../../offline/index.html':'../../index.html',chapters,questions,state,overview,
 theme:{accent:'#9A4A2C',sky:'#F3EFE6',panel:'#FBF9F4',flow:'#9A4A2C'},
 legend:[['#9A4A2C','Value or flow'],['#E2452B','Failed check']]},
 ({world,dock,refresh})=>{
 const miniButton=button(dock,'',()=>document.querySelector<HTMLButtonElement>('[title="Whole map"]')?.click(),'locator')
 miniButton.title='Frame the whole map';miniButton.ariaLabel=miniButton.title
 const mini=el('canvas',miniButton);mini.width=344;mini.height=180
 const render=drafting(world,mini)
 const box=el('div',dock,'labbox'),panel=el('div',box,'labtools')
 const status=el('div',box,'labstatus')
 const reset=button(dock,'Reset',()=>{Object.assign(r,initial());update();controls(current)},'labreset')
 reset.title='Restore all experiments'
 function controls(no:number){
  current=no;panel.replaceChildren()
  const mirror:(()=>void)[]=[]
  function btn(text:string,patch:Partial<Run>){
   return button(panel,text,()=>set(patch))
  }
  function jump(text:string,step:number){button(panel,text,()=>app.go(step-1))}
  function toggle(key:keyof Run,title:string){
   const b=button(panel,'',()=>set({[key]:+!r[key]}))
   mirror.push(()=>{b.textContent=title+(r[key]?' ✓':' ×');b.setAttribute('aria-pressed',String(!!r[key]))})
  }
  function pick(key:keyof Run,title:string,items:string[]){
   const s=choose(panel,title,items,r[key],i=>set({[key]:i}))
   mirror.push(()=>s.selectedIndex=r[key])
  }
  function dial(key:keyof Run,title:string,min:number,max:number){
   const s=slider(panel,title,r[key],min,max,1,v=>set({[key]:v}))
   mirror.push(()=>{s.value=String(r[key]);(s.previousElementSibling as HTMLOutputElement).value=String(r[key])})
  }
  let describe=()=>''
  if(no===1||no===36){
   jump('Replay Hanoi',4);jump('Break a proof',14);jump('Add a point',23);jump('Test an agent',30)
   describe=()=>'Explore a lab or follow the tour  ·  '+steps.length+' steps  ·  '+questions.length+' practice questions'
  }else if(no<=3){
   toggle('answer','Correct answer');toggle('format','Format')
   describe=()=>'Accuracy '+r.answer+' + format '+r.format+' = '+(r.answer+r.format)+' rule reward'
  }else if([4,5,9].includes(no)){
   const n=choose(panel,'Disk count',['1 disk','2 disks','3 disks','4 disks','5 disks','6 disks'],r.n-1,
    i=>{set({n:i+1,move:0,slip:0});controls(no)})
   n.className='sizeDial'
   dial('move','Move',0,2**r.n-1)
   if(no!==5&&r.n>1)toggle('slip','Break move 2')
   describe=()=>result.fault?'Move '+result.fault+' · '+result.reason+' The stack follows the legal reference.':
    (r.move?'['+result.graph.moves[r.move-1].join(', ')+']':'Start')+'  ·  '+result.graph.states.length+' states  ·  '+result.graph.moves.length+' moves  ·  pegs '+result.graph.states[result.graph.trace[r.move]].join(' ')
  }else if(no===6){
   pick('trial','Puzzle',['Checker Jumping','River Crossing','Blocks World'])
   describe=()=>['R →   B ←    ·    _ is the empty square','a₁ a₂ a₃ A₁ A₂ A₃ boat    ·    0 left, 1 right','Stacks read bottom up    ·    / divides stacks'][r.trial]
  }else if(no<=10){
   const titles=no===10?['default','recipe']:no===7?['standard','thinking']:['standard','thinking','effort']
   const b=()=>result.blocks.find(b=>b.id===titles[0])!
   let col=3
   const show=()=>{
    status.textContent='≈ '+b().detail(col).name+'   ·   '+titles.map(id=>{
     const t=result.blocks.find(b=>b.id===id)!
     return t.label.split(' ·')[0]+' '+t.detail(col).value
    }).join('   ·   ')
    world.light({id:titles.at(-1)!,index:col})
   }
   const slot=slider(panel,'Compare N',col,0,b().values.length-1,1,i=>{col=i;show()},i=>b().detail(i).name.slice(4))
   slot.onblur=()=>world.light()
   el('span',panel,'labnote','Approx. slide '+(no===10?10:9)+' markers')
   describe=()=>{show();world.light();return status.textContent!}
  }else if(no<=12){
   dial('turn','Ply',0,60)
   if(no===12)pick('probe','Probe training',['Randomized','Championship','Synthetic games'])
   describe=()=>result.flips.filter(a=>a.length).length+' legal destinations  ·  + marks an option  ·  slide errors are reported separately'
  }else if(no<=17){
   if(no===17)btn('Half-credit draft',{round:1,blind:0,format:1})
   else pick('round','Proof attempt',['First draft','Repair move','Add base case'])
   if(no<=16||r.blind)toggle('blind','Blind spot')
   if(no===15||no===16){
    pick('judgment','Critique',['As observed','Invented','Mixed'])
    toggle('meta','Meta')
   }
   if(no===17)pick('self','Self-grade',['Honest','Claim 1'])
   if(no>=15)toggle('format','Format')
   describe=()=>{
    const {draft:d,writer,pay,claim}=result.q
    if(no===17)return (r.blind?'Blind · ':'')+'Proof '+d.report+'   ·   self '+claim+'   ·   generator reward '+fmt(writer)
    if(no>=15)return 'Expert '+d.score+'   ·   critic '+result.q.predicted+'   ·   meta '+result.q.quality+'   ·   reward '+fmt(pay.verifier)
    return 'T(n) = 2T(n−1) + '+d.c+'   ·   '+(d.base?'Base given':'Base missing')+'   ·   '+(r.blind?'False pass. Repair stops.':d.score===1?'Complete':d.score?'State T(0)':'Add the largest move')
   }
  }else if(no<=19){
   pick('panel','Objections',['Corroborated','Split votes','None validated'])
   dial('k','Required k',1,3)
   describe=()=> '4 critiques   ·   3 votes per objection   ·   '+(result.label==='review'?'Refer or discard':'Label '+result.label)
  }else if(no<=22||no===34){
   const ids=no===20?['cn0','cn1','cn2']:no===21?['refine0','refine1']:['bench0','bench1']
   const groups=ids.map(id=>result.blocks.find(b=>b.id===id)!)
   let col=0
   const show=()=>groups[0].detail(col).name+'   ·   '+groups.map(t=>t.label+' '+t.detail(col).value).join('   ·   ')
   choose(panel,'Compare',Array.from(groups[0].values,(_,i)=>groups[0].detail(i).name),0,i=>{
    col=i;status.textContent=show();world.light({id:ids.at(-1)!,index:col})
   }).onblur=()=>world.light()
   el('span',panel,'labnote','Reported results  ·  Shao Fig '+(no===20?1:no===21?2:3))
   describe=show
  }else if(no===28){
   dial('rolls','Rollouts',1,2048);btn('One visit',{rolls:1});btn('Full search',{rolls:2048})
   describe=()=>'Root branches   ·   '+Array.from(result.blocks.find(b=>b.id==='tree1')!.values).join(' + ')+' = '+r.rolls+' visits'
  }else if(no<=27||no===35){
   if(no===25||no===27){
    pick('apex','Apex',['Apex A','Apex B','Apex C'])
    dial('shape','Height',0,8)
    if(no===25)dial('epoch','Update',0,50)
   }else{
    pick('choice','Construction',['No point','Propose D','Midpoint BC','Midpoint CA','Midpoint AB'])
    dial('depth','Round',1,5)
   }
   toggle('legs','Equal legs')
   describe=()=>{
    const g=result.geo
    if(no===25)return 'Loss '+fmt(result.blocks.find(b=>b.id==='training')!.values[r.epoch])+' · '+side[g.p.indexOf(Math.max(...g.p))]+' ranks first  ·  '+(r.legs?'In training domain':'Outside training')
    return (g.m<0?'No point':'D on '+side[g.m])+'   ·   '+g.known.size+' facts   ·   '+(g.proved?'Base angles proved':r.depth===5?'Closure stalled':'Goal pending')+(r.legs?'':'   ·   outside training')
   }
  }else{
   toggle('negative','Negative test');toggle('cost','Cost test');toggle('relax','Allow user token')
   describe=()=>result.trace.map(t=>['App','Per repo','User'][t.strategy]).join(' → ')+'   ·   '+sum(result.final.leaks)+' excess grants   ·   '+result.final.calls+(result.final.calls===1?' call':' calls')+' / request'
  }
  sync=()=>{mirror.forEach(f=>f());status.textContent=describe()}
  sync()
 }
 steps.forEach((s,i)=>s.extra=()=>controls(i+1))
 update=()=>{
  if(world.has('D')&&!r.choice&&new URLSearchParams(location.hash.slice(1)).get('object')==='D')world.frame(steps[22].view,true)
  result=build(r);render(result,r);sync();refresh()
 }
 render(result,r)
 // Restore categorical error markers when the shared theme switches.
 dock.closest('main')!.querySelector('.mode')?.addEventListener('click',()=>{render(result,r);refresh()})
})

