import katex from 'katex'
import 'katex/dist/katex.min.css'
import './style.css'
import {modeSwitch,familyHue,shareColor,signedColor,type Mode} from './appearance.ts'
export {paper,familyHue,shareColor,signedColor,type Mode} from './appearance.ts'
import {World} from './world.ts'
import {el,button,choose} from './widgets.ts'
import type {MapSpec,Ref,Step} from './types.ts'
export * from './types.ts'
export * from './widgets.ts'
export {World}
export {cell,fit} from './layout.ts'

const icons={
  atlas:'M12 2 2 7l10 5 10-5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  prev:'M18 5 8 12l10 7z M5 5v14',next:'M6 5l10 7-10 7z M19 5v14',
  play:'M7 4v16l13-8z',pause:'M8 5v14 M16 5v14',
  fit:'M9 4H4v5 M15 4h5v5 M4 15v5h5 M20 15v5h-5 M9 9h6v6H9z',
  panel:'M3 4h18v16H3z M14 4v16',plus:'M5 12h14 M12 5v14',minus:'M5 12h14',
  home:'m12 2 9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',
  close:'M6 6l12 12 M18 6 6 18'
}
function svg(icon:keyof typeof icons){
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="'+icons[icon]+'"/></svg>'
}
export function mount(spec:MapSpec,setup:(api:{world:World,dock:HTMLElement,refresh:()=>void})=>void,host:HTMLElement=document.body){
  const {theme}=spec
  const root=el('main',host,'map')
  const family=theme.family??(theme.custom?theme.accent:familyHue(spec.number))
  root.style.setProperty('--family',family)
  root.style.setProperty('--accent',theme.custom?theme.accent:family)
  if(theme.display)root.style.setProperty('--display',theme.display)
  if(theme.flow)root.style.setProperty('--flow',theme.flow)
  function icon(node:HTMLElement,kind:keyof typeof icons,label:string,run:()=>void){
    const b=button(node,'',run,'icon')
    b.title=label;b.setAttribute('aria-label',label);b.innerHTML=svg(kind);return b
  }
  const head=el('header',root)
  const home=el('a',head,'brand')
  home.href=spec.home??'../../index.html'
  home.innerHTML=svg('atlas')+'Unit 4'
  el('span',head,'number',spec.number)
  el('strong',head,'',spec.title)
  const legend=el('div',head,'legend')

  const collapse=icon(head,'panel','Toggle study panel',()=>root.classList.toggle('collapsed'))
  const left=el('section',root,'workbench')
  const stage=el('div',left,'stage')
  const world=new World(stage,theme.flow??family,theme)
  let appearance:Mode='light',lastScale=''
  world.onScale=scales=>{
    const key=appearance+JSON.stringify(scales)
    if(key===lastScale)return
    lastScale=key
    legend.replaceChildren()
    const fmt=(v:number)=>String(+v.toPrecision(3))
    for(const [color,text] of spec.legend)el('span',legend,'swatch',text).style.setProperty('--swatch',color)
    for(const {label,kind,peak} of scales){
      if(kind==='rest')continue
      if(kind==='custom')continue
      if(kind==='error'){el('span',legend,'swatch','Error').style.setProperty('--swatch','#E2452B');continue}
      const signed=kind==='signed'
      const row=el('div',legend,'scale')
      const name=signed||kind==='count'?label:'Share'
      el('span',row,'',name)
      row.title=label+' · '+kind+' · Hover a block to read its scale'
      el('span',row,'bound',fmt(signed?-peak:0))
      const strip=el('i',row)
      const stops=Array.from({length:33},(_,i)=>signed?signedColor(i/16-1):shareColor(i/32,1,appearance))
      strip.style.backgroundImage='linear-gradient(to right,'+stops.join(',')+')'
      el('span',row,'bound',fmt(peak))
    }
  }
  const modeButton=modeSwitch(root,head,m=>{appearance=m;world.appearance(m)},theme)
  head.insertBefore(modeButton,collapse)
  const tools=el('div',stage,'tools')
  const status=button(stage,'Return to tour',()=>go(returnIndex??index),'back')
  const tip=el('div',stage,'inspect')
  const dock=el('div',left,'dock')
  const panel=el('aside',root)
  const nav=el('nav',panel)
  const content=el('div',panel,'pages')
  const bar=el('footer',root)
  const steps=spec.chapters.flatMap((c,chapter)=>c.steps.map((s,i)=>({...s,chapter,i,get extra(){return s.extra}})))
  if(!steps.length)throw Error('Map needs a step')
  const byTitle=(title:string)=>steps.findIndex(s=>s.title===title)
  for(const q of spec.questions)if(byTitle(q.step)<0)throw Error('Question missing target '+q.step)
  let index=0,fraction=0,playing=false,selection:Ref|undefined,mode=0,free=false,question=0,started=false
  const answers=new Map<number,boolean|null>()
  const notes=new Map<number,string>()
  let returnIndex:number|undefined
  const prev=icon(bar,'prev','Previous step (←)',()=>move(-1))
  const play=icon(bar,'play','Play or pause (Space)',()=>togglePlay())
  const next=icon(bar,'next','Next step (→)',()=>move(1))
  const counter=el('span',bar,'counter')
  const track=el('input',bar,'scrub')
  Object.assign(track,{type:'range',min:0,max:steps.length,step:.001})
  track.setAttribute('aria-label','Tour position')
  track.oninput=()=>{
    const x=+track.value,i=Math.min(steps.length-1,Math.floor(x))
    pause()
    if(index!==i||free||mode)go(i,true)
    fraction=x-i;sync()
  }
  const speed=choose(bar,'Tour speed',['0.5×','1×','1.5×','2×','4×'],1,()=>{})
  const stepNext=button(bar,'Next step  →',()=>index===steps.length-1?open(2):move(1),'primary')
  const tabs=['Walkthrough','Index  /','Check yourself'].map((s,i)=>button(nav,s,()=>open(i)))
  const pin=el('div',panel,'pin')
  panel.insertBefore(pin,content)
  icon(tools,'home','Whole map',()=>{leave();world.frame(spec.overview)})
  icon(tools,'fit','Frame selection (F)',()=>frame())
  icon(tools,'plus','Zoom in',()=>{leave();world.zoom(1.35)})
  icon(tools,'minus','Zoom out',()=>{leave();world.zoom(1/1.35)})
  const hint='Drag to orbit  ·  Right-drag to pan  ·  Scroll to zoom'
  const readout=el('div',stage,'gestures',hint)
  function rich(node:HTMLElement,text:string){
    for(const part of text.split(/(\$\$[^$]+\$\$|\$[^$]+\$|\[[^\]]+\]\([\w.-]+\))/g)){
      const m=part.match(/^\[([^\]]+)\]\(([\w.-]+)\)$/)
      if(m){
        const id=m[2]
        const b=button(node,m[1],()=>select({id}),'hot')
        b.dataset.ref=id
        b.onmouseenter=b.onfocus=()=>world.light({id})
        b.onmouseleave=b.onblur=()=>world.light()
      }else if(part.startsWith('$')){
        const displayMode=part.startsWith('$$')
        katex.render(part.replaceAll('$',''),el('span',node,'equation'),{displayMode,throwOnError:true})
      }else {
        for(const word of part.split(/([0-9]+(?:[.,][0-9]+)*%?)/g)){
          if(/^\d/.test(word))el('span',node,'num',word)
          else node.append(document.createTextNode(word))
        }
      }
    }
  }
  function card(node:HTMLElement,r:Ref){
    node.replaceChildren()
    const info=world.info(r)
    if(!info)return
    el('div',node,'cite',info.label+(info.source?' · '+info.source:''))
    el('strong',node,'',info.name+'  =  '+info.value)
    el('div',node,'',info.how)
    if(info.inputs?.length)el('div',node,'inputs',info.inputs.length+' inputs outlined in yellow')
    if(node===pin){
      icon(node,'close','Return to walkthrough',()=>go(returnIndex??index))
      const refs=info.inputs??[]
      const list=el('div',node,'refrow')
      for(const id of new Set(refs.map(v=>v.id))){
        const group=refs.filter(v=>v.id===id)
        button(list,world.label(id)+' ×'+group.length,()=>select(group[0]))
      }
      if(refs.length){
        button(list,'Frame inputs',()=>world.frameInputs(r))
        const details=el('details',node)
        el('summary',details,'','Inspect inputs')
        details.ontoggle=()=>{
          if(!details.open||details.childElementCount>1)return
          for(const ref of refs){
            const v=world.info(ref)
            if(!v)continue
            const b=button(details,v.name+' = '+v.value,()=>select(ref))
            b.onmouseenter=()=>world.light(ref);b.onmouseleave=()=>world.light()
          }
        }
      }
    }
  }
  world.onHover=(r,x,y)=>{
    root.querySelectorAll<HTMLElement>('.hot').forEach(b=>b.classList.toggle('lit',b.dataset.ref===r?.id))
    tip.replaceChildren()
    if(!r)return
    card(tip,r)
    tip.style.left=Math.max(6,Math.min(stage.clientWidth-tip.offsetWidth-6,x+tip.offsetWidth+20>stage.clientWidth?x-tip.offsetWidth-15:x+15))+'px'
    tip.style.top=Math.max(6,Math.min(stage.clientHeight-tip.offsetHeight-6,y+16))+'px'
  }
  function showPin(){
    pin.replaceChildren()
    if(selection)card(pin,selection)
  }
  function frame(){
    if(!selection)return go(index)
    const id=selection.id
    world.frame({ids:[id],direction:[.18,.88,1],padding:1.52})
  }
  function select(r:Ref,instant=false){
    if(!world.info(r))return
    returnIndex??=index
    pause();selection=r;free=true
    world.select(r)
    root.classList.remove('collapsed')
    const here=steps[index]
    if(!here.view.ids?.includes(r.id)&&!here.body.includes(']('+r.id+')')){
      const k=steps.findIndex(s=>s.body.includes(']('+r.id+')')||s.view.ids?.includes(r.id))
      if(k>=0){index=k;fraction=0}
    }
    open(0);showPin()
    world.frame({ids:[r.id],direction:[.18,.88,1],padding:1.52},instant)
    sync();save()
  }
  world.onSelect=select
  function leave(){
    pause()
    // Keep the current focus while orbiting. Whole map clears the focus.
    free=true;status.hidden=false;world.animate([],0);readout.textContent=hint;readout.classList.remove("computing")
  }
  world.onFree=leave
  function pause(){playing=false;play.innerHTML=svg('play')}
  function togglePlay(){
    if(playing)return pause()
    if(fraction===1&&index===steps.length-1)go(0)
    if(free||mode)go(returnIndex??index)
    playing=true;play.innerHTML=svg('pause')
  }
  function walkthrough(s:typeof steps[number]){
    const group=spec.chapters[s.chapter]
    const picker=choose(content,'Chapter',spec.chapters.map((c,i)=>(i+1)+'  /  '+c.title),s.chapter,i=>go(steps.findIndex(v=>v.chapter===i)))
    picker.className='chapter'
    const stops=el('div',content,'stops')
    group.steps.forEach((v,i)=>{
      const b=button(stops,'',()=>go(byTitle(v.title)),i<=s.i?'past':'')
      b.title=v.title;b.setAttribute('aria-label',v.title)
    })
    rich(el('div',content,'cite'),s.source)
    el('h1',content,'',s.title)
    rich(el('div',content,'lesson'),s.body)
    s.extra?.(el('div',content,'extra'))
    const key=el('div',content,'take')
    el('b',key,'','Exam takeaway')
    rich(el('div',key),s.takeaway)
    if(s.deeper){
      const more=el('details',content,'more')
      el('summary',more,'','Go deeper')
      rich(el('div',more),s.deeper)
    }
  }
  function search(){
    const field=el('input',content,'search')
    field.type='search';field.placeholder='Find a concept or source…';field.setAttribute('aria-label','Search coverage')
    const list=el('div',content)
    field.oninput=()=>{
      list.replaceChildren()
      const query=field.value.toLowerCase().trim()
      let last=-1
      steps.forEach((s,i)=>{
        if(![s.title,s.source,...s.terms,s.body,s.deeper,s.takeaway,spec.chapters[s.chapter].title].join(' ').toLowerCase().includes(query))return
        if(last!==s.chapter)el('h3',list,'',spec.chapters[last=s.chapter].title)
        const b=button(list,s.title,()=>go(i),'result')
        el('span',b,'',s.terms.join('  ·  '))
      })
      if(!list.childElementCount)el('p',list,'','No match. Try a shorter term.')
    }
    field.dispatchEvent(new Event('input'));field.focus()
  }
  function quiz(){
    const qs=spec.questions,q=qs[question]
    if(!q){el('p',content,'','No practice items.');return}
    const controls=el('div',content,'quiznav')
    button(controls,'←',()=>{question--;open(2)}).disabled=!question
    choose(controls,'Practice question',qs.map((q,i)=>(i+1)+' / '+qs.length+' · '+(q.truth===undefined?'Short answer':'True or false')),question,i=>{question=i;open(2)})
    button(controls,'→',()=>{question++;open(2)}).disabled=question===qs.length-1
    el('div',content,'cite',q.source)
    el('h2',content,'',q.prompt)
    const reply=(b:boolean|null)=>{answers.set(question,b);open(2)}
    const row=el('div',content,'replies')
    if(q.truth===undefined){
      const box=el('textarea',row)
      box.placeholder='Give your answer in two or three sentences.'
      box.value=notes.get(question)??''
      box.oninput=()=>notes.set(question,box.value)
      if(!answers.has(question))button(row,'Show model answer',()=>reply(null))
    }else for(const b of [true,false])button(row,b?'True':'False',()=>reply(b)).setAttribute('aria-pressed',String(answers.get(question)===b))
    if(answers.has(question)){
      const ans=el('div',content,'take')
      el('b',ans,'',q.truth===undefined?'Model answer':(answers.get(question)===q.truth?'Correct · ':'Look again · ')+(q.truth?'True':'False'))
      rich(el('div',ans),q.answer)
      if(q.attribution)el('p',ans,'cite',q.attribution)
      button(content,'Explore  →  '+q.step,()=>go(byTitle(q.step)),'result')
    }
  }
  function open(i:number){
    mode=i
    if(mode){pause();root.classList.remove('collapsed')}
    pin.hidden=!!mode
    tabs.forEach((t,j)=>t.setAttribute('aria-selected',String(j===i)))
    content.replaceChildren();content.scrollTop=0
    if(i===0)walkthrough(steps[index])
    else if(i===1)search()
    else quiz()
  }
  function save(){
    const s=steps[index]
    const hash=new URLSearchParams({chapter:String(s.chapter+1),step:String(s.i+1)})
    if(selection){
      hash.set('object',selection.id)
      if(selection.index!==undefined)hash.set('cell',String(selection.index))
    }
    if(spec.state)hash.set('run',spec.state.encode())
    history.replaceState(null,'','#'+hash)
  }
  function restore(){
    const p=new URLSearchParams(location.hash.slice(1))
    if(spec.state&&p.has('run'))spec.state.restore(p.get('run')!)
    go(Math.max(0,steps.findIndex(s=>s.chapter+1===Number(p.get('chapter'))&&s.i+1===Number(p.get('step')))),true)
    const id=p.get('object')
    if(id)select({id,index:p.has('cell')?Number(p.get('cell')):undefined},true)
  }
  function sync(){
    const s=steps[index]
    counter.textContent=(index+1)+' / '+steps.length
    track.value=String(index+fraction)
    track.style.setProperty('--pos',((index+fraction)/steps.length*100)+'%')
    prev.disabled=index===0;next.disabled=index===steps.length-1
    stepNext.textContent=next.disabled?'Check yourself  →':'Next step  →'
    status.hidden=!free
    const traced=world.animate(free||!fraction?[]:s.sweep??s.view.ids??[],fraction)
    const data=traced&&world.info(traced)
    readout.textContent=data?data.label+'   /   '+data.name+' = '+data.value:hint
    readout.classList.toggle('computing',!!data)
    if(!free)s.onTime?.(fraction)
  }
  function go(i:number,instant=false,keep=false){
    if(i<0||i>=steps.length)return
    if(!keep)pause()
    selection=undefined;free=false;index=i;fraction=0;returnIndex=undefined
    world.select();showPin();open(0)
    world.frame(steps[i].view,instant)
    sync();save()
  }
  function move(by:number){go(index+by)}
  function refresh(){
    if(selection&&!world.info(selection)){selection=undefined;world.select()}
    world.commit()
    if(started){showPin();save()}
  }
  setup({world,dock,refresh})
  refresh();started=true;restore()
  window.addEventListener('hashchange',restore)
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.target instanceof HTMLElement&&e.target.matches('input,textarea,select,[contenteditable]')){
      if(e.key==='Escape'&&!e.metaKey){(document.activeElement as HTMLElement)?.blur();open(0)}
      return
    }
    switch(e.key.toLowerCase()){
      case ' ':togglePlay();break
      case 'arrowleft':case 'arrowup':move(-1);break
      case 'arrowright':case 'arrowdown':move(1);break
      case '/':open(1);break
      case 'f':frame();break
      case 'escape':go(returnIndex??index);break
      default:return
    }
    e.preventDefault()
  })
  world.tick=dt=>{
    if(!playing)return
    fraction=Math.min(1,fraction+dt*parseFloat(speed.value)/(steps[index].seconds??45))
    sync()
    if(fraction===1){
      if(index===steps.length-1)pause()
      else go(index+1,false,true)
    }
  }
  return {world,go,select,refresh,root}
}
