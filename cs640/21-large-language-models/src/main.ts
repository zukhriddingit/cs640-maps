import {mount,paper,familyHue,button,el,choose,slider,toggle} from '../../../engine/index.ts'
import {initial,compute,tower} from './tower.ts'
import {encode,decode,model,context,states,vocab,token,pct,sample} from './model.ts'
import {chapters,questions} from './study.ts'
import './pilot.css'

const run=initial()
let result=compute(run)
let syncRun:()=>void
const state={
  encode:()=>[run.state,+run.causal,+run.position,run.tau,run.k,run.p,...run.ids].join(','),
  restore:(value:string)=>{
    const [checkpoint,mask,pos,tau,k,p,...ids]=value.split(',').map(Number)
    if(!states[checkpoint]||![0,1].includes(mask)||![0,1].includes(pos)||
       !(tau>=.1&&tau<=3&&Number.isInteger(k)&&k>0&&k<=vocab&&p>0&&p<=1)||
       !ids.length||ids.length>context||ids.some(i=>!Number.isInteger(i)||i<0||i>=vocab))return
    Object.assign(run,{state:checkpoint,causal:!!mask,position:!!pos,tau,k,p,ids})
    syncRun()
  }
}
mount({
  title:'Large language models',number:'21',chapters,questions,state,
  theme:{accent:familyHue(21),...paper.light},
  legend:[],
  overview:chapters[0].steps[0].view
},({world,dock,refresh})=>{
  const shell=el('div',dock,'console')
  const text=el('div',shell,'prompt')
  const input=el('input',text)
  input.title='Links include the current token window. Use study examples instead of private text.';input.value=model.prefix;input.placeholder='Type a prefix…';input.setAttribute('aria-label','Prompt')
  const examples=[model.prefix,'The fish lived in the blue','The man ate the','The fish ate the','Thanks for all the','So long and thanks for','It takes great courage to let yourself appear','red=A sea=B red=','red=B sea=A red=','The fisch lived']
  const presets=choose(text,'Load example',['Examples',...examples],0,i=>{
    if(i){input.value=examples[i-1];read();presets.selectedIndex=0}
  })
  const settings=button(text,'Controls',()=>{popup.hidden=!popup.hidden;settings.setAttribute('aria-expanded',String(!popup.hidden))})
  const sampleButton=button(text,'Sample  ↵',draw,'sample')
  const tokens=el('div',shell,'tokens')
  const ranking=el('div',shell,'ranking')
  const popup=el('div',dock,'popup')
  popup.hidden=true
  const top=el('div',popup,'popuphead','Sampling and model')
  button(top,'Close',()=>settings.click())
  const sliders=el('div',popup,'sliders')
  const switches=el('div',popup,'switches')
  const summary=el('div',popup,'summary')
  let oldPaths:string[]=[],stopped=false,baseText=input.value,generated:number[]=[]
  let live: (()=>void)|undefined
  const steps=chapters.flatMap(c=>c.steps)
  // The relevant console controls also live in the lesson, leaving the entire stage visible.
  for(const [i,step] of steps.entries()){
    const old=step.extra
    step.extra=host=>{
      live=undefined
      const group=el('div',host,'experiments')
      function preset(text:string,index:number){
        button(group,text,()=>{input.value=examples[index];read()})
      }
      function reset(){
        button(group,'Reset',()=>{Object.assign(run,initial());controls();input.value=model.prefix;read()})
      }
      const mirror: (()=>void)[]=[]
      function dial(label:string,key:'tau'|'k'|'p',min:number,max:number,inc:number){
        const fmt=(v:number)=>key==='k'&&v===vocab?'All':String(v)
        const r=slider(group,label,run[key],min,max,inc,v=>{run[key]=v;controls();update(true)},fmt)
        mirror.push(()=>{r.value=String(run[key]);(r.previousElementSibling as HTMLOutputElement).value=fmt(run[key])})
      }
      function switcher(key:'causal'|'position',title:string){
        const b=button(group,'',()=>{run[key]=!run[key];controls();update()})
        mirror.push(()=>{b.textContent=title+(run[key]?' on':' off');b.setAttribute('aria-pressed',String(run[key]))})
      }
      switch(i+1){
        case 9:preset('Man first',2);preset('Fish first',3);switcher('position','Position');switcher('causal','Mask');break
        case 15:preset('Before blue',0);preset('After blue',1);break
        case 16:preset('fish',0);preset('fisch',9);break
        case 18:preset('It takes great courage…',6);break
        case 19:preset('Thanks for all the',4);break
        case 20:preset('So long and thanks for',5);break
        case 21:switcher('causal','Causal mask');break
        case 22:case 23:{
          const pick=choose(group,'Training checkpoint',states.map(s=>'Update '+s.step),run.state,j=>{run.state=j;controls();update()})
          const score=el('span',group)
          mirror.push(()=>{
            pick.selectedIndex=run.state
            const [,a,b]=model.history.find(v=>v[0]===states[run.state].step)!
            score.textContent='Train '+a.toFixed(3)+' · Test '+b.toFixed(3)
          })
          break
        }
        case 24:reset();button(group,'Greedy',()=>{run.k=1;controls();update(true)});break
        case 26:dial('Live GPT · τ','tau',.1,3,.05);break
        case 27:dial('Top-k','k',1,vocab,1);dial('Top-p','p',.01,1,.01);preset('Before blue',0);preset('After blue',1);reset();break
        case 30:reset();preset('A first',7);preset('B first',8);break
      }
      live=()=>mirror.forEach(f=>f());live()
      if(!group.childElementCount)group.remove()
      old?.(host)
    }
  }
  function controls(){
    sliders.replaceChildren();switches.replaceChildren()
    slider(sliders,'Temperature τ',run.tau,.1,3,.05,x=>{run.tau=x;update(true)})
    slider(sliders,'Top-k',run.k,1,vocab,1,x=>{run.k=x;update(true)},x=>x===vocab?'All':String(x))
    slider(sliders,'Top-p',run.p,.01,1,.01,x=>{run.p=x;update(true)})
    choose(switches,'Training checkpoint',states.map(s=>'Update '+s.step),run.state,i=>{run.state=i;update()})
    toggle(switches,'Causal mask',run.causal,on=>{run.causal=on;update()})
    toggle(switches,'Position',run.position,on=>{run.position=on;update()})
    button(switches,'Reset',()=>{Object.assign(run,initial());input.value=model.prefix;controls();read()})
  }
  function read(){
    run.ids=encode(input.value).slice(-context)
    baseText=input.value;generated=[];stopped=false;update()
  }
  input.oninput=read
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)draw()}
  function append(id:number){
    if(stopped)return
    if(id===257){stopped=true;paint();return}
    run.ids=run.ids.concat(id).slice(-context)
    generated.push(id);input.value=baseText+decode(generated)
    input.scrollLeft=input.scrollWidth
    update()
  }
  function draw(){
    let r=Math.random()
    for(const id of result.dist.order)if((r-=result.dist.prob[id])<0)return append(id)
    append(result.dist.order[result.dist.n-1])
  }
  function paint(){
    const {order,prob,n}=result.dist
    tokens.replaceChildren();ranking.replaceChildren()
    sampleButton.disabled=stopped;sampleButton.textContent=stopped?'EOS':'Sample  ↵'
    const settingsText=(run.causal?'':'Mask off · ')+(run.position?'':'Π off · ')+(run.state===states.length-1?'':'Update '+states[run.state].step+' · ')
    el('span',tokens,'',settingsText+(run.ids[0]!==256?'Last ':'')+run.ids.length+'/'+context)
    for(const [i,id] of run.ids.entries()){
      const cap=button(tokens,token(id),()=>world.onSelect?.({id:'ids',index:i}))
      cap.title='Inspect ID '+id
      cap.onmouseenter=()=>world.light({id:'ids',index:i})
      cap.onmouseleave=()=>world.light()
    }
    if(stopped)el('span',tokens,'','EOS · edit the prompt to restart')
    el('span',ranking,'','Next token')
    for(const [j,id] of order.slice(0,5).entries()){
      const b=button(ranking,token(id),()=>append(id))
      b.title='Append '+token(id)
      b.disabled=stopped||!prob[id]
      el('span',b,'',pct(prob[id]))
      b.style.setProperty('--mass',prob[id]*100+'%')
      b.onmouseenter=()=>world.light({id:'draw',index:j});b.onmouseleave=()=>world.light()
    }
    settings.textContent='Controls · τ '+run.tau+' · '+n+' kept  ⌃'
    settings.title='Sampling and model controls'
    summary.textContent=n+' of '+vocab+' candidates · '+model.count.toLocaleString('en-US')+' parameters · '+(run.causal&&run.position?'trained architecture':'ablation, no retraining')+'. Cutoffs apply after temperature, k before p.'
  }
  function update(onlySampler=false){
    if(onlySampler)result.dist=sample(result.tensors.u.rows.at(-1)!,run.tau,run.k,run.p)
    else result=compute(run)
    const {blocks,paths}=tower(run,result)
    for(const block of blocks)if(!onlySampler||['tail','draw'].includes(block.id))world.block(block)
    const next=new Set(paths.map(p=>p.id))
    for(const id of oldPaths)if(!next.has(id))world.remove(id)
    oldPaths=[...next]
    for(const p of paths)if(!onlySampler||p.id==='feedback')world.path(p)
    paint();live?.();refresh()
  }
  syncRun=()=>{
    baseText=input.value=decode(run.ids)
    generated=[];stopped=false;controls();update()
  }
  controls();update()
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!popup.hidden)settings.click()})
})
