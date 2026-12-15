import {mount,button,el,choose,slider} from '../../../engine/index.ts'
import type {View,XYZ} from '../../../engine/types.ts'
import {initial,model,presets,presetIds,algos,prunes,ties,hscales,robot,road,drawnArcs,hNote,baseH,usesH,type State,type PresetId} from './model.ts'
import {build,ZONE,TEAL,fmt,hours,type Scene} from './scene.ts'
import {lens,countExpanded,type Stop} from './overlay.ts'
import {lessons,chapters,questions,type Place} from './study.ts'
import {label,type Algo,type Prune,type Tie} from './search.ts'
import './style.css'

const s:State=initial()
let scene:Scene=build(s,model(s))
let current=-1,restored=false
let updateRef:(c:Partial<State>)=>void=()=>{}
const update=(c:Partial<State>)=>updateRef(c)
const keys:(keyof State)[]=['preset','algo','prune','tie','start','goal','hscale','height','t','backward','island','policy','theta','stage','speed']
const state={
  encode:()=>{
    const v=keys.map(k=>{const x=s[k];return typeof x==='boolean'?+x:x})
    return [...v,JSON.stringify(s.h).replace(/[{}"]/g,''),JSON.stringify(s.cost).replace(/[{}"]/g,'')].join('~')
  },
  restore:(raw:string)=>{
    const a=raw.split('~')
    if(a.length!==keys.length+2)return
    const next={...s}
    try{
      next.preset=a[0] as PresetId;if(!presetIds.includes(next.preset))return
      next.algo=a[1] as Algo;if(!algos.some(x=>x.id===next.algo))return
      next.prune=a[2] as Prune;if(!prunes.some(x=>x.id===next.prune))return
      next.tie=a[3] as Tie;if(!ties.some(x=>x.id===next.tie))return
      const n=presets[next.preset].names.length
      const int=(x:string,lo:number,hi:number)=>{const v=Number(x);if(!Number.isInteger(v)||v<lo||v>hi)throw 0;return v}
      next.start=int(a[4],0,n-1);next.goal=int(a[5],0,n-1)
      next.hscale=Number(a[6]);if(!hscales.some(x=>x.v===next.hscale))return
      next.height=a[7] as State['height'];if(!['auto','arcs','cost'].includes(next.height))return
      next.t=int(a[8],-1,2000);next.backward=a[9]==='1';next.island=int(a[10],-1,n-1);next.policy=a[11]==='1'
      next.theta=int(a[12],0,11);next.stage=int(a[13],0,4);next.speed=int(a[14],20,100)
      const parse=(x:string)=>{const o:Record<string,number>={};if(x)for(const kv of x.split(',')){const [k,v]=kv.split(':');const num=Number(v);if(!/^\d+(-\d+)?$/.test(k)||!isFinite(num)||num<0||num>999)throw 0;o[k]=num};return o}
      next.h=parse(a[15]);next.cost=parse(a[16])
    }catch{return}
    Object.assign(s,next);restored=true
  }
}
const stops:Stop[]=[
  {name:'Robot in C-space',step:1,at:[ZONE.robot[0],0,13]},
  {name:'The frontier lab',step:5,at:[ZONE.lab[0],0,17.5],via:[[ZONE.robot[0]+14,0,17.5]]},
  {name:'Heuristics',step:16,at:[ZONE.heur[0],0,28],via:[[ZONE.heur[0]-14,0,17.5]]},
  {name:'The race',step:25,at:[ZONE.race[0]-5,0,ZONE.race[2]+7.5],via:[[ZONE.heur[0]-14,0,ZONE.race[2]+7.5]]},
]
const overview:View={direction:[0,.52,1],padding:.98}
for(const [i,l] of lessons.entries()){
  l.sweep=[]
  if(l.anim!==undefined)l.onTime=f=>{
    if(current!==i)return
    const total=scene.total,limit=Math.min(total,l.anim||total)
    const t=f===0?(l.defaults.t??-1):Math.min(limit,Math.floor(Math.min(1,f/.86)*(limit+1)))
    if(l.place==='robot'){update({theta:f===0?(l.defaults.theta??0):Math.min(11,Math.floor(Math.min(1,f/.9)*12))});return}
    update({t:t<0?total:t})
  }
}
const app=mount({title:'State-based search',number:'01',chapters,questions,state,overview,
  theme:{accent:TEAL,sky:'#F3EFE6',panel:'#FBF9F4',family:TEAL},
  legend:[]
},({world,dock,refresh})=>{
  const root=dock.closest('main')!
  const brand=root.querySelector('.brand')
  if(brand?.lastChild)brand.lastChild.textContent='Unit 1'
  const legend=root.querySelector('header .legend') as HTMLElement
  const locate=button(dock,'',()=>{world.onFree?.();world.frame(overview)},'locator')
  locate.title='Frame the whole table'
  const mini=el('canvas',locate);mini.width=360;mini.height=200
  const lab=el('div',dock,'lab')
  const row1=el('div',lab,'row'),row2=el('div',lab,'row'),row3=el('div',lab,'row'),note=el('div',lab,'feedback')
  lens(world,()=>scene,mini,stops,i=>app.go(i))
  let ids:string[]=[]
  function views(){
    const g=scene.groups
    for(const l of lessons){
      const v=l.view
      const tree=scene.tree.filter(q=>q.status!=='discarded').map(q=>'p'+q.pid)
      const set=(ids:string[],direction:XYZ,padding:number)=>{v.ids=ids;v.direction=direction;v.padding=padding
        if(ids.includes('rack'))v.focus=[...ids,...tree];else delete v.focus}
      switch(l.place){
        case 'all':v.ids=undefined;v.direction=overview.direction;v.padding=overview.padding;break
        case 'robot':set(g.robot,l.defaults.stage===4?[.42,.5,1]:[.02,1.25,1],l.defaults.stage===4?1.12:1.06);break
        case 'lab':set(g.lab,[0,.5,1],1.2);break
        case 'floor':set([...g.labCore,'rack'],[0,1.0,1],1.1);break
        case 'heur':set([...g.heur],[0,.42,1],1.12);break
        case 'road':set(g.road,[0,1.05,1],1.1);break
        case 'race':set(g.race,[0,1.25,1],1.22);break
        case 'labrace':set([...g.lab,...g.race],[.2,.75,1],1.08);break
        case 'labheur':set([...g.lab,...g.heur],[.1,.6,1],1.06);break
      }
    }
  }
  function redraw(){
    const m=model(s)
    scene=build(s,m)
    views()
    const keep=new Set([...scene.blocks.map(b=>b.id),...scene.links.map(p=>p.id)])
    for(const id of ids)if(!keep.has(id)&&world.has(id)&&!scene.blocks.some(b=>b.id===id))world.remove(id)
    for(const b of scene.blocks)world.block(b)
    for(const id of ids)if(!keep.has(id)&&world.has(id))world.remove(id)
    for(const p of scene.links)world.path(p)
    ids=[...keep]
    refresh()
    sync()
  }
  // Remove obsolete links before obsolete endpoints, as the engine asks.
  const removeOld=(next:Set<string>)=>{
    for(const id of ids)if(!next.has(id)&&world.has(id)&&(id.startsWith('e')||id.startsWith('a')||id.startsWith('ve')||id.startsWith('rr')))world.remove(id)
  }
  const rebuild=()=>{
    const m=model(s)
    const next=build(s,m)
    const keep=new Set([...next.blocks.map(b=>b.id),...next.links.map(p=>p.id)])
    removeOld(keep)
    for(const id of ids)if(!keep.has(id)&&world.has(id))world.remove(id)
    scene=next;views()
    for(const b of scene.blocks)world.block(b)
    for(const p of scene.links)world.path(p)
    ids=[...keep]
    refresh();sync()
  }
  void redraw
  function update(change:Partial<State>){
    const before=JSON.stringify(s)
    Object.assign(s,change)
    if(s.start===s.goal)s.goal=(s.start+1)%presets[s.preset].names.length
    if(JSON.stringify(s)===before)return
    rebuild()
  }
  updateRef=update
  // ------------------------------------------------------------ dock controls
  const syncs:(()=>void)[]=[]
  let place:Place='all'
  function controls(){
    row1.replaceChildren();row2.replaceChildren();row3.replaceChildren();syncs.length=0
    lab.dataset.place=place
    if(place==='robot'){
      const st=choose(row1,'Stage',['Obstacles','C-space obstacles','Visibility graph','A* route','Rotation'],s.stage,i=>update({stage:i,theta:i===4?Math.max(1,s.theta):0}))
      syncs.push(()=>st.selectedIndex=s.stage)
      const th=slider(row1,'Robot angle θ',s.theta,0,11,1,v=>update({theta:v,stage:v?Math.max(s.stage,4):s.stage}),v=>robot.slices[v].theta+'°')
      syncs.push(()=>{th.value=String(s.theta);(th.previousElementSibling as HTMLOutputElement).value=robot.slices[s.theta].theta+'°'})
      return
    }
    if(place==='road'){
      const sp=slider(row1,'Divide straight-line miles by (mph)',s.speed,20,100,1,v=>update({speed:v}),v=>v+' mph')
      syncs.push(()=>{sp.value=String(s.speed);(sp.previousElementSibling as HTMLOutputElement).value=s.speed+' mph'})
      for(const v of [45,59,65,80])button(row2,v+' mph',()=>update({speed:v}))
      return
    }
    const p=()=>presets[s.preset]
    const pre=choose(row1,'Graph',presetIds.map(k=>presets[k].title),presetIds.indexOf(s.preset),i=>{
      const id=presetIds[i],pp=presets[id]
      update({preset:id,start:pp.start,goal:pp.goal,h:{},cost:{},island:-1,t:-1,prune:id==='harbour'?'mpp':s.prune,edit:0,arc:0});controls()})
    syncs.push(()=>pre.selectedIndex=presetIds.indexOf(s.preset))
    const al=choose(row1,'Algorithm',algos.map(a=>a.name),algos.findIndex(a=>a.id===s.algo),i=>update({algo:algos[i].id,t:-1}))
    syncs.push(()=>al.selectedIndex=algos.findIndex(a=>a.id===s.algo))
    const pr=choose(row1,'Pruning',prunes.map(x=>x.name),prunes.findIndex(x=>x.id===s.prune),i=>update({prune:prunes[i].id,t:-1}))
    syncs.push(()=>pr.selectedIndex=prunes.findIndex(x=>x.id===s.prune))
    const nodes=()=>p().names
    const st=choose(row1,'Start',[],0,i=>update({start:i,t:-1,island:-1}))
    const go=choose(row1,'Goal',[],0,i=>update({goal:i,t:-1,island:-1}))
    syncs.push(()=>{
      for(const [sel,v,tag] of [[st,s.start,'start '],[go,s.goal,'goal ']] as const){
        sel.replaceChildren(...nodes().map(n=>new Option(tag+n)));sel.selectedIndex=v
      }
    })
    const back=button(row1,'Backward',()=>update({backward:!s.backward,t:-1}))
    syncs.push(()=>back.setAttribute('aria-pressed',String(s.backward)))
    // row 2: stepping the frontier one selection at a time
    const first=button(row2,'⏮',()=>update({t:0}));first.title='Before the first selection'
    const prev=button(row2,'−1',()=>update({t:Math.max(0,scene.t-1)}));prev.title='One selection back'
    const sl=slider(row2,'Selections',0,0,1,1,v=>update({t:v}),v=>v+' / '+scene.total)
    const nextB=button(row2,'+1',()=>update({t:Math.min(scene.total,scene.t+1)}));nextB.title='One more selection'
    const last=button(row2,'⏭',()=>update({t:-1}));last.title='Run to the end'
    syncs.push(()=>{sl.max=String(scene.total);sl.value=String(scene.t);(sl.previousElementSibling as HTMLOutputElement).value=scene.t+' / '+scene.total+(scene.run.halted?'':' (stopped)');prev.disabled=first.disabled=scene.t===0;nextB.disabled=last.disabled=scene.t>=scene.total})
    const tie=choose(row2,'Tie-breaking',ties.map(x=>x.name),ties.findIndex(x=>x.id===s.tie),i=>update({tie:ties[i].id,t:-1}))
    syncs.push(()=>tie.selectedIndex=ties.findIndex(x=>x.id===s.tie))
    const hs=choose(row2,'Scale the heuristic',hscales.map(x=>x.name),hscales.findIndex(x=>x.v===s.hscale),i=>update({hscale:hscales[i].v,t:-1}))
    syncs.push(()=>hs.selectedIndex=hscales.findIndex(x=>x.v===s.hscale))
    const ht=choose(row2,'Height of a path',['Height: auto','Height: arcs','Height: cost'],['auto','arcs','cost'].indexOf(s.height),i=>update({height:(['auto','arcs','cost'] as const)[i]}))
    syncs.push(()=>ht.selectedIndex=['auto','arcs','cost'].indexOf(s.height))
    // row 3: edit the graph
    const hn=choose(row3,'Node whose h you edit',[],0,i=>{s.edit=i;sync()})
    const hm=button(row3,'−',()=>{const v=baseH(s)[s.edit];update({h:{...s.h,[s.edit]:Math.max(0,v-1)},t:-1})})
    const hv=el('span',row3,'value')
    const hp=button(row3,'+',()=>{const v=baseH(s)[s.edit];update({h:{...s.h,[s.edit]:v+1},t:-1})})
    hm.title='Lower h';hp.title='Raise h'
    const an=choose(row3,'Arc whose cost you edit',[],0,i=>{s.arc=i;sync()})
    const cm=button(row3,'−',()=>{const a=drawnArcs(s)[s.arc];update({cost:{...s.cost,[a.key]:Math.max(1,a.cost-1)},t:-1})})
    const cv=el('span',row3,'value')
    const cp=button(row3,'+',()=>{const a=drawnArcs(s)[s.arc];update({cost:{...s.cost,[a.key]:a.cost+1},t:-1})})
    cm.title='Cheaper arc';cp.title='Dearer arc'
    syncs.push(()=>{
      const names=nodes(),h=baseH(s)
      hn.replaceChildren(...names.map((n,i)=>new Option('h('+n+') = '+fmt(h[i]))));hn.selectedIndex=Math.min(s.edit,names.length-1)
      hv.textContent=fmt(h[s.edit]??0)
      const arcs=drawnArcs(s)
      an.replaceChildren(...arcs.map(a=>new Option(names[a.u]+(a.back!==null?'↔':'→')+names[a.v]+' = '+fmt(a.cost))));an.selectedIndex=Math.min(s.arc,arcs.length-1)
      cv.textContent=fmt(arcs[s.arc]?.cost??0)
    })
    const isl=choose(row3,'Island (waypoint)',[],0,i=>update({island:i-1}))
    syncs.push(()=>{isl.replaceChildren(new Option('No island'),...nodes().map(n=>new Option('island '+n)));isl.selectedIndex=s.island+1})
    const pol=button(row3,'Policy',()=>update({policy:!s.policy}))
    pol.title='Show cost_to_goal and the best next arc from every state'
    syncs.push(()=>pol.setAttribute('aria-pressed',String(s.policy)))
    button(row3,'Reset edits',()=>{update({h:{},cost:{},hscale:1,island:-1,t:-1})})
  }
  function sync(){
    for(const f of syncs)f()
    note.replaceChildren()
    const m=scene.m,r=scene.run,g=scene.g
    if(place==='robot'){
      note.textContent=s.stage<3?'Visibility graph: '+robot.verts.length+' corners, '+robot.vis.length+' clear straight moves':'A* with straight-line h · expanded '+robot.expanded+' · route '+robot.cost.toFixed(1)+' (straight line through the rocks would be '+robot.direct.toFixed(1)+')'
      if(s.stage===4)note.textContent='State = (x, y, θ). Grown obstacles at θ = '+robot.slices[s.theta].theta+'° (red slice); the stack shows all 12 angles.'
      return
    }
    if(place==='road'){
      const rm=scene.roadM
      const over=road.names.filter((_,i)=>rm.over[i])
      note.textContent=(over.length?'Overestimates at '+over.join(', '):'Admissible at every town')+' · A* returns '+hours(rm.found)+' (fastest '+hours(rm.fast[0])+') · overestimates once you divide by less than '+road.critical.toFixed(1)+' mph'
      return
    }
    const parts:string[]=[]
    const done=scene.t>=scene.total
    parts.push(algos.find(a=>a.id===r.algo)!.name+(s.backward?' (backward)':'')+' · expanded '+countExpanded(scene)+(r.discarded&&done?' · discarded '+r.discarded:'')+' · frontier '+scene.frontier.length)
    if(done)parts.push(r.result!==null?'found '+label(g,r.paths[r.result].nodes)+' cost '+fmt(r.paths[r.result].cost)+(isFinite(m.opt)?(Math.abs(r.paths[r.result].cost-m.opt)<1e-9?' (optimal)':' (optimal '+fmt(m.opt)+')'):''):r.halted?'no path':'did not halt in 2000 selections')
    const hn=hNote(s);if(hn)parts.push(hn)
    if((s.algo==='id'||s.algo==='bnb')&&s.prune==='mpp')parts.push('uses cycle pruning: a closed list breaks depth-bounded search')
    if(m.island)parts.push('via island '+presets[s.preset].names[s.island]+': '+fmt(m.island.cost)+' vs '+fmt(m.opt))
    if(usesH(s.algo)&&m.admissible.length)parts.push('h overestimates at '+m.admissible.map(i=>g.names[i]).join(' '))
    note.textContent=parts.join('   ·   ')
    void legend
  }
  // Clicking a state while its select has focus is a quick way to change start or goal.
  for(const [i,l] of lessons.entries())l.extra=host=>{
    const pinned=(world as unknown as {selected?:unknown}).selected
    if(!restored&&!pinned&&current!==i){Object.assign(s,initial(),l.defaults)}
    restored=false;current=i;place=l.place==='floor'?'lab':l.place
    controls();rebuild()
    if(l.buttons?.length){
      const quick=el('div',host,'quick')
      for(const [name,change] of l.buttons)button(quick,name,()=>{update(change);controls();sync()})
    }
  }
  rebuild()
})
