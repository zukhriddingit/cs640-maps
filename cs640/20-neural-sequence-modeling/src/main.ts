import {compose,configure} from './plates.ts'
import {annotate} from './annotations.ts'
import {mount,el,button,choose,type Block,type View} from '../../../engine/index.ts'
import {compute,initial,pairs,pct,fmt,X,O,witness,type Run} from './model.ts'
import {family,overview,scene,shot} from './scene.ts'
import {chapters,layouts,steps,questions} from './study.ts'
import './style.css'
const run=initial()
let result=compute(run),drawing=scene(run,result)
const stateKeys=Object.keys(run) as (keyof Run)[]
let update:()=>void
const state={
  encode:()=>stateKeys.map(k=>+run[k]).join(','),
  restore:(s:string)=>{
    const a=s.split(',').map(Number)
    const max=[pairs.length-1,2,1,1,2,1,8,1,1,2,1,2]
    if(a.length!==max.length||a.some((x,i)=>!Number.isInteger(x)||x>max[i]||x<(i===9||i===11?1:0)))return
    Object.assign(run,Object.fromEntries(stateKeys.map((k,i)=>[k,typeof run[k]==='boolean'?!!a[i]:a[i]])))
    update()
  }
}
// Give each time axis room for real words, each gate room for twelve rows.
function expand(layout:string,blocks:Block[]){
  const rows=layout.split('/').map(s=>s.split(' '))
  for(const ids of rows){
    const widths=ids.map(id=>['v','mem','B.v','B.mem','query'].includes(id)?.32:1)
    const avail=23-(ids.length-1)*1.25
    ids.forEach((id,j)=>{
      const b=blocks.find(b=>b.id===id)!
      b.plane='xy';b.thickness=.26;b.gap=.071;b.height=undefined
      const n=Math.ceil(b.values.length/b.cols)
      const w=avail*widths[j]/widths.reduce((a,b)=>a+b,0)
      b.size=[w,n===1?2.1:n===2?3:rows.length===1?12:rows.length===2?Math.min(11,n*1.05):Math.min(6,n*.88)]
      if(layout==='ray/pwin')b.size=[w,2.65]
      if(layout==='p odds')b.size=[id==='p'?17:6,17]
      if(layout==='parents branches')b.size=[id==='parents'?6:17,id==='parents'?2:17]
      if(layout==='h/v mem/ctx'&&(id==='v'||id==='mem'))b.size=[4.6,b.size[1]]
      configure(b,layout)
    })
  }
  return compose(layout,shot(layout,blocks))
}
const activeViews=new Map<View,string>()
for(const [i,s] of steps.entries()){
  const layout=layouts[i]
  s.view=layout?expand(layout,drawing.blocks.map(b=>({...b}))):overview
  if(layout)activeViews.set(s.view,layout)
}
const app=mount({
  title:'Neural sequence modeling',number:'20',chapters,questions,state,overview,
  theme:{family,sky:'#F3EFE6',panel:'#FBF9F4',accent:family,flow:family},
  legend:[]
},({world,dock,refresh})=>{
  const mini=button(dock,'',()=>{(dock.parentElement!.querySelector('.tools button') as HTMLButtonElement)?.click()},'locator')
  mini.title='See the whole translation map'
  const inset=el('canvas',mini)
  inset.width=336;inset.height=182
  const pad=el('div',dock,'pad')
  const row=el('div',pad,'knobs')
  const pick=choose(row,'English sentence',pairs.map(p=>p[0]),0,i=>{run.pair=i;run.where=2;update()})
  const epoch=choose(row,'Training checkpoint',['Update 0','Update 30','Update 900'],2,i=>{run.epoch=i;update()})
  const mode=choose(row,'LSTM decoder input',['Gold prefix','Greedy'],0,i=>{run.gold=!i;update()})
  button(row,'Reset',()=>{Object.assign(run,initial());update()})
  const ribbon=el('div',pad,'ribbon')
  const receipt=el('div',pad,'receipt')
  let old=new Set<string>(),focus:string[]=[],experiment=()=>{},previous=new Map<string,Block>()
  function locate(){
    const c=inset.getContext('2d')!
    c.clearRect(0,0,336,182)
    const style=getComputedStyle(dock)
    for(const b of drawing.blocks){
      const [x,y]=b.at,[w,h]=b.size
      const lit=!focus.length||focus.includes(b.id)
      c.globalAlpha=lit?.92:.21;c.fillStyle=style.getPropertyValue('--ink')
      c.fillRect(168+4*(x-w/2),91-3.9*(y+h/2),4*w,3.9*h)
      if(lit&&focus.length){c.strokeStyle=style.getPropertyValue('--focus');c.lineWidth=2;c.strokeRect(168+4*(x-w/2)-1,91-3.9*(y+h/2)-1,4*w+2,3.9*h+2)}
    }
    c.globalAlpha=1
  }
  new MutationObserver(locate).observe(dock.closest('.map')!,{attributeFilter:['data-mode']})
  function paint(){
    const {att,t,x}=result
    pick.selectedIndex=run.pair;epoch.selectedIndex=run.epoch;mode.selectedIndex=+!run.gold
    ribbon.replaceChildren()
    el('span',ribbon,'','LSTM')
    for(const [j,d] of att.ds.entries()){
      const b=button(ribbon,O[d.best],()=>{run.where=j;update()})
      b.setAttribute('aria-pressed',String(j===t))
      b.onmouseenter=()=>world.light({id:'pwin',index:j});b.onmouseleave=()=>world.light()
      b.title='Inspect prediction '+(j+1)+' · '+pct(d.p[d.best])
    }
    const a=att.ds[t],best=a.a.indexOf(Math.max(...a.a))
    receipt.replaceChildren()
    el('strong',receipt,'',O[a.best]+'  '+pct(a.p[a.best]))
    el('span',receipt,'',run.open?'Strongest source · '+X[x[best]]+'  '+pct(a.a[best]):'Context cut')
    if(run.gate)el('span',receipt,'','f = '+(run.gate-1))
    if(!run.causal||!run.scaled)el('span',receipt,'',[!run.causal?'unmasked':'',!run.scaled?'unscaled':''].join(' '))
    locate()
    experiment()
  }
  function render(view:View){
    const layout=activeViews.get(view)
    const blocks=drawing.blocks.map(b=>({...b}))
    if(layout)Object.assign(view,expand(layout,blocks))
    else if(view.ids?.length===1){
      // Pull a single pinned matrix clear of the related tensors behind it.
      const b=blocks.find(b=>b.id===view.ids![0])
      if(b){
        const rows=b.values.length/b.cols
        b.size=[b.cols===1?3.2:Math.min(20,Math.max(10,b.cols*2.2)),Math.min(13,Math.max(2.4,rows*1.05))]
        b.plane='xy';b.height=undefined;b.thickness=.28;b.gap=.075
        if(b.quantity==='custom'){b.quantity='rest';b.max=undefined}
      }
    }
    focus=view.ids??[]
    locate()
    const changed=new Set<string>()
    for(const b of blocks){
      const last=previous.get(b.id)
      const same=last&&last.size[0]===b.size[0]&&last.size[1]===b.size[1]&&last.values.length===b.values.length&&last.cols===b.cols&&
        last.thickness===b.thickness&&last.quantity===b.quantity&&last.shape===b.shape&&last.gap===b.gap&&last.plane===b.plane&&last.color===b.color&&Array.prototype.every.call(b.values,(v:number,i:number)=>v===last.values[i])
      b.version=same?last.version:{}
      if(!same)changed.add(b.id)
      world.block(b)
    }
    previous=new Map(blocks.map(b=>[b.id,b]))
    const home=view===overview
    const visible=drawing.paths.filter(p=>{
      if(p.id.startsWith('beam'))return home?p.strength!>=.012:layout==='ray/pwin'||view.ids?.includes(p.id)
      if(!p.id.startsWith('wire'))return home
      return !home&&!!view.ids?.includes(p.from.id)&&view.ids.includes(p.to.id)
    })
    const paths=layout==='ray/pwin'?visible.map(p=>{
      if(!p.id.startsWith('beam'))return p
      const [j,i]=p.id.slice(4).split('-').map(Number)
      return {...p,from:{id:'ray',index:i},to:{id:'pwin',index:j},via:undefined}
    }):visible
    const next=new Set(paths.map(p=>p.id))
    for(const id of old)if(!next.has(id))world.remove(id)
    for(const p of paths)if(!old.has(p.id)||changed.has(p.from.id)||changed.has(p.to.id)||p.id.startsWith('beam'))world.path(p)
    // Line2 has no public per-path width option in the common API. Leave other engines untouched.
    const wires=(world as unknown as {links?:Map<string,{line:{material:{linewidth?:number}}}>}).links
    for(const p of paths)if(p.id.startsWith('beam')){
      const mat=wires?.get(p.id)?.line.material
      if(mat&&typeof mat.linewidth==='number')mat.linewidth=.22+(p.strength??0)*(p.id.startsWith('beam'+result.t+'-')?3.8:1.54)
    }
    old=next
  }
  // The shared camera moves existing IDs. Restore their home footprints on every exit, including pinning.
  let view:View=overview
  annotate(world,()=>({home:view===overview,layout:activeViews.get(view)??'',selected:result.t}))
  const frame=world.frame.bind(world)
  world.frame=(v:View={},instant=false)=>{
    // The shared default looks down at a horizontal slab. Here tensors stand vertically.
    if(!v.layout&&v.ids?.length===1&&!v.ids[0].startsWith('beam'))v={...v,layout:{[v.ids[0]]:[1.4,3.6,18]},direction:[.1,.2,1],padding:1.24}
    view=v;render(v);frame(v,instant)
  }
  update=()=>{
    result=compute(run);drawing=scene(run,result)
    render(view)
    if(view.ids?.some(id=>!world.has(id)))world.frame(overview,true)
    paint();refresh()
  }
  function set(opts:Partial<Run>){Object.assign(run,opts);update()}
  function example(s:string){set({...initial(),pair:pairs.findIndex(a=>a[0]===s)})}
  for(const [idx,s] of steps.entries()){
    s.extra=host=>{
      const group=el('div',host,'lab')
      const live=el('div',host,'live')
      const sync:(()=>void)[]=[]
      const opt=(name:string,assign:Partial<Run>,test?:()=>boolean)=>{
        const b=button(group,name,()=>set(assign))
        if(test)sync.push(()=>b.setAttribute('aria-pressed',String(test())))
      }
      const both=(a:string,b:string)=>{for(const name of [a,b])button(group,name,()=>example(name))}
      const flip=(key:'open'|'causal'|'scaled'|'reverse',on:string,off:string)=>{
        const b=button(group,'',()=>set({[key]:!run[key]}))
        sync.push(()=>{b.textContent=run[key]?on:off;b.setAttribute('aria-pressed',String(run[key]))})
      }
      const note=(f:()=>string)=>sync.push(()=>live.textContent=f())
      const beta=()=>{for(const v of [1,2])opt('β = '+v,{beta:v},()=>run.beta===v)}
      switch(idx+1){
        case 1:button(group,'Jump to HW10',()=>app.go(4));button(group,'Try the quiz',()=>app.root.querySelectorAll('nav button')[2].dispatchEvent(new MouseEvent('click')));break
        case 2:case 3:case 22:opt('Early mistake',{...initial(),epoch:1});opt('Trained',initial());break
        case 4:both('the cat sleeps','the red cat sees the frog');break
        case 6:case 7:both('the red cat arrived','the red witch arrived');break
        case 10:opt('Early reverse model',{epoch:1});opt('Trained',{epoch:2});break
        case 12:case 14:
          flip('reverse','Fixed model · reversed','Fixed model · ordinary')
          note(()=>{
            const v=result.tables[run.reverse?'lag1':'lag0'].rows.flat()
            return (run.reverse?'c b a':'a b c')+' · shortest '+Math.min(...v)+' · mean '+v.reduce((a,b)=>a+b)/v.length
          })
          break
        case 13:
          note(()=>['base','rev'].map(id=>{const a=result.tables[id].rows;return a[0][0].toFixed(2)+' → '+a.at(-1)![0].toFixed(3)}).join('  /  ')+' nats')
          break
        case 15:
          for(const [gate,name] of ['Learned f','Erase','Keep'].entries())opt(name,{gate},()=>run.gate===gate)
          note(()=>'Final c₁ = '+fmt(result.att.es.at(-1)!.c[0]))
          break
        case 16:both('the green witch sees the cat','the green cat sees the witch');break
        case 17:opt('Early mistake',{...initial(),epoch:1});opt('Gold',{gold:true},()=>run.gold);opt('Greedy',{gold:false},()=>!run.gold);break
        case 18:case 19:
          for(const width of [1,2])opt('Width '+width,{width},()=>run.width===width)
          if(idx===17)note(()=>run.width===1?'yes yes · 0.5 × 0.4 = 0.20':'ok ok · 0.4 × 0.7 = 0.28')
          else note(()=>result.tables.branches.rows.flatMap((b,r)=>b.map((v,c)=>({v,c,r}))).sort((a,b)=>b.v-a.v).slice(0,run.width).map(z=>{
            const id=result.tables.parents.cap!(z.r,0);return id+(id==='EOS'?'':' '+O[z.c])+' · '+pct(z.v)
          }).join('   /   '))
          break
        case 21:beta();note(()=>result.candidates[result.tables.mbr.rows.map(a=>a[0]).indexOf(Math.max(...result.tables.mbr.rows.flat()))]);break
        case 23:case 24:
          for(const [hyp,name] of witness.slice(0,2).entries())opt(name,{hyp},()=>run.hyp===hyp)
          beta();note(()=>['P','R','F'].map((s,i)=>s+' '+result.tables.metric.rows[i][0].toFixed(3)).join('   ·   '));break
        case 26:both('the cat sleeps','the green witch sees the cat');break
        case 27:case 28:case 29:
          opt('bruja',{...initial(),where:2});opt('verde',{...initial(),where:3})
          flip('open','Context on','Context cut')
          note(()=>result.x.map((id,i)=>X[id]+' '+pct(result.att.ds[result.t].a[i])).join(' · '));break
        case 30:case 31:flip('scaled','Scaled dot product','Raw dot product');both('the blue cat arrived','the green cat arrived');break
        case 32:case 33:flip('causal','Future masked','Future visible');break
      }
      experiment=()=>sync.forEach(f=>f());experiment()
    }
  }
  update()
  // Allocate the outline instance colours before the first shader compile.
  world.light({id:'source',index:0});world.light()
})
