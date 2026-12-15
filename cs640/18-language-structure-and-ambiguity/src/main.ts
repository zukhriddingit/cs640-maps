import {mount,button,el,choose,slider} from '../../../engine/index.ts'
import type {View,XYZ} from '../../../engine/types.ts'
import {build} from './scene.ts'
import {D,initial,pct,sum} from './model.ts'
import type {State} from './model.ts'
import {lessons,chapters,questions} from './study.ts'
import {lens} from './lens.ts'
import './syntax.css'

import {overview} from './architecture.ts'
const s=initial(),fields=Object.keys(s) as (keyof State)[]
let scene=build(s),restored=false,current=-1,ui=()=>{},update=(change:Partial<State>)=>{}
const state={
 encode:()=>fields.map(k=>s[k]).join(','),
 restore:(v:string)=>{
  const a=v.split(',').map(Number),max=[D.samples.length-1,95,13,D.deps.length-1,1,14,12,3,3,2,1,1,100,2]
  if(a.length!==fields.length||a.some((x,i)=>!Number.isInteger(x)||x<0||x>max[i])||a[1]<5||a[6]<1)return
  fields.forEach((k,i)=>s[k]=a[i]);restored=true
 }
}
const graphSteps=['Choose','Rescale','Contract','Expand']
for(const [i,l] of lessons.entries()){
 l.sweep=[]
 l.onTime=f=>{
  if(!f||current!==i)return
  if([14,15,16].includes(i+1))update({time:Math.min(scene.trace.length-1,Math.floor(f*scene.trace.length))})
  if([27,28,34].includes(i+1))update({fill:Math.min(100,Math.floor(f*(scene.order.length+1))*100/scene.order.length|0)})
  if(i===17)update({phase:Math.min(3,Math.floor(f*4))})
 }
}
const app=mount({title:'Language structure and ambiguity',number:'18',chapters,questions,state,overview,
 home:location.pathname.includes('/review/site/')?'../../../../offline/index.html':undefined,
 theme:{accent:'#4F7A3A',sky:'#F3EFE6',panel:'#FBF9F4'},
 legend:[['#4F7A3A','Tour'],['var(--ink)','Selected']]
},({world,dock,refresh})=>{
 const root=dock.closest('main')!
 const miniBtn=button(dock,'',()=>{world.onFree?.();world.frame(overview)},'locator')
 miniBtn.title='Frame the whole map'
 const mini=el('canvas',miniBtn)
 mini.width=380;mini.height=192
 const console=el('div',dock,'lab'),bar=el('div',console,'row'),controls=el('div',console,'row controls')
 const status=el('div',console,'feedback')
 lens(world,()=>scene,mini,i=>app.go(i))
 const group=(g:string)=>g==='pair'?['left','right']:g.split(' ')
 const station=[['Overview',1],['Phrases',2],['Tags',8],['Names',6],['Arcs',11],['Parser',15],['Cycles',18],['Grammar',21],['Chart',27],['Trees',29],['Scoring',32],['Neural CKY',34]] as const
 const jump=choose(bar,'Jump to a station',['Explore…',...station.map(t=>t[0])],0,i=>{if(i)app.go(station[i-1][1]-1);jump.selectedIndex=0})
 const caption=el('span',bar,'sentence')
 button(bar,'Reset',()=>{const l=lessons[current];Object.assign(s,initial(),l.defaults);redraw();widgets()})
 let links:string[]=[],previous:ReturnType<typeof build>|undefined
 function views(){
  for(const [i,l] of lessons.entries()){
   const view=l.view,g=l.place
   if(g==='all'){Object.assign(view,overview);l.sweep!.splice(0,99,'words','c1','c2','A','B','vit','arcs');continue}
   const ids=group(g).flatMap(x=>scene.groups[x]??[x])
   if(g==='pair')ids.splice(ids.indexOf('parseval'),1)
   const direction:XYZ=[i%2?.075:-.08,g==='growth'?.46:g==='pair'?.11:g==='chart'?.115:.19,1]
   Object.assign(view,{ids,direction,padding:g==='pair'?1.16:g==='jet'?1.19:g==='prob'?1.29:g==='chart'?1.225:1.26})
   const sweep=[14,15,16,18,27,28,34].includes(i+1)?[]:ids.filter(id=>!id.includes('-arc')&&!id.startsWith('choice'))
   if(g==='pair'||g==='left')sweep.sort((a,b)=>scene.blocks.find(v=>v.id===a)!.at[1]-scene.blocks.find(v=>v.id===b)!.at[1])
   l.sweep!.splice(0,200,...sweep)
  }
 }
 function redraw(){
  s.time=Math.min(s.time,(D.deps[s.dep].words.length-1)*2)
  if(s.sample>=5)s.neural=0
  scene=build(s);views()
  const keep=new Set(scene.links.map(v=>v.id))
  for(const id of links)if(!keep.has(id))world.remove(id)
  links=[...keep]
  for(const id of world.ids())if(!scene.area[id])world.remove(id)
  for(const b of scene.blocks){
   const cached=previous?.blocks.find(old=>old.id===b.id)
   if(cached&&JSON.stringify([cached.at,cached.thickness,previous?.chosen.get(b.id),cached.quantity,cached.max,cached.values,cached.size,cached.values.length,Array.from(cached.values,(v,i)=>cached.tint?.(i,v))])===JSON.stringify([b.at,b.thickness,scene.chosen.get(b.id),b.quantity,b.max,b.values,b.size,b.values.length,Array.from(b.values,(v,i)=>b.tint?.(i,v))]))b.version=cached.version
   else b.version={}
   world.block(b)
  }
  for(const p of scene.links)world.path(p)
  previous=scene
  const frame=(world as unknown as {view?:View}).view
  if(frame?.ids?.length&&!frame.ids.some(id=>world.has(id)))world.frame(lessons[current].view,true)
  refresh()
 }
 update=change=>{
  if(!Object.entries(change).some(([k,v])=>s[k as keyof State]!==v))return
  Object.assign(s,change);redraw();ui()
 }
 function widgets(){
  const l=lessons[current],g=l.place,n=current+1
  controls.replaceChildren();status.replaceChildren()
  const sync:(()=>void)[]=[]
  const btn=(t:string,action:()=>void)=>button(controls,t,action)
  const note=(f:()=>string)=>sync.push(()=>status.textContent=f())
  function sel(label:string,key:keyof State,items:string[],act?:(v:number)=>void){
   const el=choose(controls,label,items,s[key],v=>act?act(v):update({[key]:v}))
   sync.push(()=>el.selectedIndex=s[key]);return el
  }
  function dial(label:string,key:keyof State,min:number,max:number,format=(v:number)=>String(v)){
   const e=slider(controls,label,s[key],min,max,1,v=>update({[key]:v}),format)
   sync.push(()=>{e.value=String(s[key]);(e.previousElementSibling as HTMLOutputElement).value=format(s[key])})
  }
  function cycle(max:number,key:keyof State){
   const a=btn('−',()=>update({[key]:s[key]-1})),b=btn('+',()=>update({[key]:s[key]+1}))
   sync.push(()=>{a.disabled=!s[key];b.disabled=s[key]===max})
  }
  function sample(v:number){update({sample:v,pick:0,fill:100});widgets()}
  caption.textContent=l.title
  if(g==='dep'){
   sel('Dependency example','dep',D.deps.map(d=>d.words.slice(1).join(' ')),dep=>{update({dep,time:0});widgets()})
   sel('Transitions','eager',['Standard','Eager'])
   dial('Move','time',0,scene.trace.length-1);cycle(scene.trace.length-1,'time')
   note(()=>{const a=scene.trace[s.time+1]?.arcs.at(-1),w=D.deps[s.dep].words
    return 'Next  ·  '+scene.rec.act+(a&&scene.rec.act.endsWith('ARC')?'   '+w[a[0]]+' → '+w[a[1]]:'')+'    /    '+scene.rec.arcs.length+' links made'})
  }else if(g==='graph'){
   sel('Cycle repair','phase',graphSteps);cycle(3,'phase')
   dial('Book → flight','weight',1,12)
   note(()=>{const {stages,total,edges}=scene.solution
    return (stages.length===1?'No cycle':s.phase===3?'Cycle repaired':'Cycle  ·  that ↔ flight')+'   /   Local sum '+sum(stages[0].chosen.map(k=>edges[k][2]))+'   /   Best tree '+total})
  }else if(g==='ner'||g==='names gold shapes guess'){
   sel('Encoding','scheme',['IO','BIO','BIOES'])
   sel('Prediction','ner',['All correct','Jane alone','Chicago as ORG','Miss Chicago'])
   note(()=>scene.ner.right+' exact matches   /   '+scene.ner.guess.length+' predictions   /   '+scene.ner.gold.length+' gold')
  }else if(g==='hmm'||g==='vit obs'||g==='prob'){
   caption.textContent='Janet will back the bill'
   if(g==='prob'){
    btn('MD → VB',()=>app.select({id:'trans',index:16}));btn('MD → will',()=>app.select({id:'emit',index:6}))
    note(()=> 'A columns and B rows    /    '+D.hmm.tags.join('   ·   '))
   }else{
    sel('Use observations','mask',['All observations','Even positions only'])
    btn('Inspect back / VB',()=>app.select({id:'vit',index:12}))
    note(()=>scene.route.map(j=>D.hmm.tags[j]).join('  →  ')+'    /    Follow the links for the best path')
   }
  }else if(n===36){
   const ans=el('span',controls,'')
   for(const [word,referent] of [['large','trophy'],['small','suitcase']])btn('Too '+word,()=>ans.textContent='Likely “it”  →  '+referent)
   note(()=> 'Reference test  /  Compare with the structural ambiguity above.')
  }else if(n===37){
   sel('Cat sentence','cat',D.cat.map(t=>String(t[0])))
   note(()=> 'Cat rule  /  '+(D.cat[s.cat][1]?'Accepted':'First failure at word '+(D.prefixes[s.cat].indexOf(0)+1)))
  }else if(['pair','left','chart','all','growth'].includes(g)){
   const alternatives=n===34?D.samples.slice(0,5):D.samples
   const a=g==='growth'?choose(controls,'Number of PPs',D.samples.slice(13),s.sample-13,i=>sample(13+i)):sel('Parse a sentence','sample',alternatives,sample)
   a.className='pick'
   if(g==='growth'){
    const index=Math.max(0,s.sample-13)
    const inc=btn('+ PP',()=>sample(14+index)),dec=btn('− PP',()=>sample(12+index))
    inc.disabled=index>=3;dec.disabled=!index
    btn('See chart',()=>{restored=true;app.go(26)})
   }else if([27,28,34].includes(n)){
    dial('Fill','fill',0,100,v=>v+'%')
    if(n===34)sel('Scoring','neural',['Rules','MLP'])
    else btn('Trees',()=>{restored=true;app.go(28)})
   }else if(s.sample!==5&&scene.trees.length>1){
    dial('VP → VP PP','p',5,95,v=>(v/100).toFixed(2))
   }
   if(scene.trees.length>2&&g!=='growth')btn('Cycle trees',()=>update({pick:(s.pick+1)%scene.trees.length}))
   if(n===3)btn(s.sample===8?'Replace both':'Restore dog',()=>sample(s.sample===8?9:8))
   if([30,33,34].includes(n))btn(s.sample===4?'Mushrooms':'Fork',()=>sample(s.sample===4?3:4))
   note(()=>{
    const {trees,order,limit}=scene
    if(g==='growth')return (s.sample-13)+' PPs   /   '+trees.length+' trees   /   '+order.length+' cached spans'
    if(g==='chart'&&limit<order.length)return limit+'/'+order.length+' spans   /   Dots await a split. Inspect to preview the completed cell.'
    const mass=sum(trees.map(t=>t.p))
    return (g==='chart'?limit+'/'+order.length+' spans   /   ':'')+(s.neural?'Training example · learned scores  /  PCFG comparison  ·  ':'')+trees.length+' tree'+(trees.length>1?'s':'')+'   ·   '+trees.slice(0,3).map((t,i)=>'T'+(i+1)+'  '+pct(t.p/mass)).join('    ') +(trees.length>3?' …':'')+(n===1?'   /   Select Trees to compare':'')
   })
  }else{
   btn('Inspect a link',()=>app.select({id:g==='jet'?'jet':g==='eval'?'grade':'bottom',index:g==='jet'?10:3}))
   note(()=>l.source)
  }
  ui=()=>sync.forEach(f=>f());ui()
 }
 for(const [i,l] of lessons.entries())l.extra=host=>{
  // Pinned inspections open related prose without replacing the run being inspected.
  const pin=(world as unknown as {selected?:unknown}).selected
  if(!restored&&!pin&&current!==i)Object.assign(s,initial(),l.defaults)
  restored=false;current=i;redraw();widgets()
  if([3,14,15,16,27,28,29,32,33,34,38].includes(i+1)){
   const shortcuts=el('div',host,'quick')
   const preset=(name:string,sample:number)=>button(shortcuts,name,()=>{update({sample,pick:0,fill:100});widgets()})
   if(i===2){preset('The small dog…',8);preset('It chased it',9)}
   if(i>=13&&i<=15)button(shortcuts,'Apply next move',()=>update({time:(s.time+1)%scene.trace.length}))
   if([27,28,29,32,33,34,38].includes(i+1)){
    if(i===33||i===32){preset('Mushrooms',3);preset('Fork',4)}
    else if(i===26||i===27)button(shortcuts,'Replay chart',()=>{const r=root.querySelector<HTMLInputElement>('.scrub')!;r.value=String(i);r.dispatchEvent(new Event('input'));update({fill:0});(root.querySelector('footer button:nth-child(2)') as HTMLButtonElement).click()})
    else button(shortcuts,'Open chart',()=>{restored=true;app.go(26)})
   }
  }
 }
 redraw()
})
