import {mount,el,button,slider,choose} from '../../../engine/index.ts'
import {compute,initial,data,fmt,train,consistent,best,sum} from './model.ts'
import type {Settings} from './model.ts'
import {loom} from './loom.ts'
import {chapters,steps} from './study.ts'
import {questions} from './questions.ts'
import {opening,display} from './architecture.ts'
import {install,finish,locator} from './lens.ts'
import './style.css'

const ochre='#B07A1E'
const s=initial()
let cache=train(s.t),cached=s.t,z=compute(s,cache),scene=loom(s,z)
let update=()=>{},draw=()=>{},sync=()=>{},clock=(i:number,x:number)=>{}
let focus:string[]=[]
const fields=Object.keys(s) as (keyof Settings)[]
const ranges=[[0,5],[0,16],[1,8],[1,4],[0,2],[0,1],[0,1],[0,5],[0,3],[2,8],[0,scene.rects.length-1],[1,2],[0,2],[1,6],[0,1]]
const state={
  encode:()=>fields.map(k=>s[k]).join(','),
  restore:(v:string)=>{
    const a=v.split(',').map(Number)
    if(a.length!==fields.length||a.some((n,i)=>!(n>=ranges[i][0]&&n<=ranges[i][1])||(!['lm','jump'].includes(fields[i])&&!Number.isInteger(n))))return
    fields.forEach((k,i)=>s[k]=a[i]);update()
  }
}
steps.forEach((step,i)=>step.onTime=x=>clock(i+1,x))
steps[0].view=opening
const app=mount({home:location.pathname.includes('/19-classical-machine-translation/review/')?'../../../offline/index.html':undefined,number:'19',title:'Classical machine translation',chapters,questions,state,
  theme:{accent:ochre,sky:'#F3EFE6',panel:'#FBF9F4',flow:ochre},
  legend:[],
  overview:steps[0].view
},({dock,world,refresh})=>{
  install(world,()=>s.width)
  const map=el('div',dock,'locator')
  const paint=locator(map,id=>id?world.onSelect?.({id}):app.go(0))
  const tray=el('div',dock,'shuttle')
  const upper=el('div',tray,'run')
  const preset=choose(upper,'French input',data.probes.map(x=>x[0]),0,i=>set({probe:i}))
  const arrow=el('span',upper,'','→')
  arrow.ariaHidden='true'
  const winner=button(upper,'',()=>world.onSelect?.({id:'out',index:0}),'winner')
  winner.onmouseenter=()=>world.light({id:'out'});winner.onmouseleave=()=>world.light()
  const score=button(upper,'',()=>world.onSelect?.({id:'bleu',index:5}),'metric')
  const reset=button(upper,'Reset',()=>set(initial()))
  reset.title='Reset all translation settings'
  const knobs=el('div',tray,'knobs')
  const mirrors:(()=>void)[]=[]
  function dial(host:HTMLElement,key:keyof Settings,name:string,min:number,max:number,inc:number,store:(()=>void)[]){
    const f=slider(host,name,s[key],min,max,inc,v=>set({[key]:v}))
    store.push(()=>{f.value=String(s[key]);(f.previousElementSibling as HTMLOutputElement).value=String(s[key])})
  }
  dial(knobs,'t','EM',0,16,1,mirrors)
  dial(knobs,'length','Max span',1,4,1,mirrors)
  dial(knobs,'width','Beam k',1,8,1,mirrors)
  dial(knobs,'lm','LM weight',0,2,.1,mirrors)
  const order=button(knobs,'',()=>set({mono:1-s.mono}),'ordering')
  order.title='Toggle between monotone source spans and free reordering'
  function set(change:Partial<Settings>){Object.assign(s,change);update()}
  let linkIds:string[]=[],before=new Map<string,string>()
  new MutationObserver(()=>draw()).observe(dock.closest('main')!,{attributes:true,attributeFilter:['data-mode']})
  const original=world.frame.bind(world)
  world.frame=(view={},instant)=>{
    if(view.ids?.length===1){
      const link=scene.paths.find(p=>p.id===view.ids![0])
      if(link)view={...view,ids:[link.from.id,link.to.id],focus:[link.from.id,link.to.id]}
    }
    focus=view.focus??view.ids??[]
    original(display(view,scene.blocks),instant);draw()
  }
  draw=()=>paint(scene.blocks,scene.paths,focus)
  update=()=>{
    if(s.t!==cached){cache=train(s.t);cached=s.t}
    z=compute(s,cache);scene=loom(s,z)
    const next=new Set(scene.paths.map(p=>p.id))
    linkIds.filter(id=>!next.has(id)).forEach(id=>world.remove(id))
    linkIds=[...next]
    const after=new Map<string,string>()
    for(const b of scene.blocks){
      const version=JSON.stringify([b.values,b.size,b.at,b.max,b.thickness,b.id==='links'||b.id==='rects'?s.rect:null])
      after.set(b.id,version)
      world.block({...b,version})
    }
    for(const p of scene.paths){
      const key=JSON.stringify([p.strength,p.color,p.from,p.to,p.label])
      after.set(p.id,key)
      if(before.get(p.id)!==key||p.detail)world.path(p)
    }
    before=after
    mirrors.forEach(f=>f())
    preset.selectedIndex=s.probe
    winner.textContent=z.out.join(' ')
    winner.title='Inspect output · '+z.out.join(' ')
    score.textContent='BLEU '+z.bleu.score.toFixed(3)
    score.title='Unsmoothed corpus BLEU across all six probes'
    order.textContent=s.mono?'Monotone':'Reorder'
    order.setAttribute('aria-pressed',String(!s.mono))
    sync();refresh();finish(world);draw()
  }
  const labels=scene.rects.map(([a,b,c,d])=>scene.es.slice(a,b).join(' ')+' ↔ '+scene.en.slice(c,d).join(' '))
  steps.forEach((step,index)=>step.extra=host=>{
    const n=index+1
    const box=el('div',host,'trials')
    const watch:(()=>void)[]=[]
    function change(name:string,delta:Partial<Settings>){
      const b=button(box,name,()=>set(delta))
      watch.push(()=>b.setAttribute('aria-pressed',String(Object.entries(delta).every(([key,v])=>s[key as keyof Settings]===v))))
    }
    function info(fn:()=>string){const text=el('div',box,'response');watch.push(()=>text.textContent=fn())}
    function range(key:keyof Settings,name:string,a:number,b:number,inc=1){dial(box,key,name,a,b,inc,watch)}
    function list(key:keyof Settings,name:string,items:string[]){
      const pick=choose(box,name,items,s[key],i=>set({[key]:i}))
      watch.push(()=>pick.selectedIndex=s[key])
    }
    switch(n){
      case 1:case 30:case 34:
        change('Narrow',{probe:2,t:12,length:1,width:1,lm:1,mono:0,jump:.38})
        change('Wide',{probe:2,t:12,length:1,width:4,lm:1,mono:0,jump:.38})
        if(n!==1){range('stack','Inspect stack',0,5);info(()=>scene.active.map(h=>h.out.join(' ')||'start').join('  /  '))}
        break
      case 11:range('langs','Languages',2,8);info(()=>s.langs*(s.langs-1)+' transfers  ·  '+s.langs+' analyzers + '+s.langs+' generators');break
      case 12:case 17:info(()=>data.pairs.length+' parallel examples  ·  '+data.english.length+' English sentences');break
      case 18:change('Channel only',{prior:0});change('Include prior',{prior:1});break
      case 20:case 21:case 22:case 23:
        change('Uniform',{t:0});change('One round',{t:1});change('Trained',{t:16})
        info(()=> 'Update '+s.t+'  ·  log likelihood '+fmt(data.models[1].hist[s.t].L))
        if(n===22)info(()=>'Rows  '+z.alignTest.right.A.join(' · ')+'  /  columns  '+z.f.join(' · '))
        if(n===23)info(()=>{
          const m=data.models[1],w=z.e[1],row=m.hist[s.t].T[m.A.indexOf(w)]
          return 't(f | '+w+')   '+row.map((x,i)=>({x,f:m.B[i]})).sort((a,b)=>b.x-a.x).slice(0,3).map(a=>a.f+' '+fmt(a.x)).join('  ·  ')
        })
        break
      case 25:
        change('English chooses',{direction:0});change('French chooses',{direction:1})
        change('Intersection',{direction:2});change('Grow',{direction:3})
        info(()=>scene.hard.length+' links at EM '+s.t);break
      case 26:case 33:
        change('Words',{...initial(),length:1});change('Phrases',initial())
        info(()=>z.run.opts.length+' options · '+z.out.join(' '));break
      case 27:list('rect','Select a rectangle',labels)
        info(()=>{const [a,b,c,d]=scene.sel;return (consistent(data.A,a,b,c,d)?'Valid':'Rejected')+' · '+labels[s.rect]});break
      case 31:case 32:
        range('stack','Inspect stack',0,5);range('jump','Jump cost',0,1,.02)
        info(()=>scene.active[0].out.join(' ')||'Empty prefix');break
      case 35:change('Greedy',{toy:1});change('Keep two',{toy:2});break
      case 36:change('Compare more',{width:8})
        info(()=>z.candidates.length+' distinct · '+z.candidates[best(z.utility.map(sum))]);break
      case 37:case 38:case 40:
        change('Words only',{...initial(),probe:3,length:1,width:1});change('Use phrases',{...initial(),probe:3})
        info(()=>'Reference · '+z.e.join(' '));break
      case 39:list('witness','Candidate',['Decoder output','witness of the past,','past witness'])
        range('order','Orders through',1,6)
        info(()=>'Reference · '+scene.r+'   P '+fmt(scene.cf.p)+'   R '+fmt(scene.cf.q));break
      case 41:case 42:info(()=>z.f.join(' ')+' → '+z.e.join(' '));break
    }
    sync=()=>watch.forEach(f=>f());sync()
    if(!box.childElementCount)box.remove()
  })
  // An absolute, reversible clock for the two computations with discrete time.
  clock=(i,x)=>{
    if(x<.03)return // allow the incoming camera flight to settle before recomputing
    if(i===21||i===23){
      const t=Math.min(16,Math.floor(x*17))
      if(t!==s.t)set({t})
    }else if(i===30||i===31){
      const stack=Math.min(5,Math.floor(x*6))
      if(stack!==s.stack)set({stack})
    }
  }
  update()
})
