import {paperModel} from './paper.ts'
import {mount,button,el,choose,slider} from '../../../engine/index.ts'
import {chapters,steps,overview} from './study.ts'
import {questions} from './quiz.ts'
import {initial,bounds,best,compute,face,data,pct,type Run} from './lab.ts'
import {loom} from './loom.ts'
import {context} from './context.ts'
import './map.css'

const run=initial(),keys=Object.keys(run) as (keyof Run)[]
let x=compute(run),update:()=>void
const state={
  encode:()=>keys.map(k=>run[k]).join(','),
  restore:(s:string)=>{
    const vs=s.split(',').map(Number)
    if(vs.length!==keys.length||vs.some((v,j)=>{
      const [min,max,by=1]=bounds[keys[j]]
      return !Number.isInteger(v)||v<min||v>max||(v-min)%by!==0
    }))return
    keys.forEach((k,j)=>run[k]=vs[j])
    update()
  }
}

mount({home:location.protocol==='file:'&&location.pathname.includes('/review/')?'../../../offline/index.html':undefined,title:'Reasoning language models',number:'22',chapters,questions,state,overview,
  theme:{accent:'#7A3E6E',sky:'#F3EFE6',panel:'#FBF9F4',flow:'#7A3E6E'},
  legend:[['#7A3E6E','Bar length · value']]
},({world,dock,refresh})=>{
  const panel=el('div',dock,'coinlab')
  const inset=button(panel,'',()=>dock.closest('main')!.querySelector<HTMLButtonElement>('[title="Whole map"]')!.click(),'locator')
  inset.title='Entire model · Outlines show your location'
  inset.setAttribute('aria-label','Locate on whole map')
  const mini=el('canvas',inset);mini.width=348;mini.height=208
  const enhance=context(world,mini)
  const measure=paperModel(world)
  const deck=el('div',panel,'coinbody')
  const controls=el('div',deck,'moves')
  el('span',controls,'','Start H')
  const flips=[0,1,2,3].map(i=>{
    const b=button(controls,'',()=>{run.task^=1<<(3-i);update()})
    b.title='Toggle move '+(i+1)
    return b
  })
  const pick=choose(controls,'Number of paths',[3,5,7,9,11,13,15].map(n=>n+' paths'),4,i=>{run.n=3+i*2;update()})
  button(controls,'Resample',()=>{run.seed=(run.seed+1)%data.dice.length;update()})
  button(controls,'Reset',()=>{Object.assign(run,initial());update()})
  const outcomes=el('div',deck,'outcomes')
  const labels=['Direct','Worked','Vote','Actual']
  const readouts=['direct','greedy','vote','truth'].map((id,i)=>{
    const b=button(outcomes,labels[i],()=>world.onSelect?.({id,index:[best(x.direct.p),3,best(x.votes),3][i]}))
    b.onmouseenter=()=>world.light({id});b.onmouseleave=()=>world.light()
    return el('strong',b)
  })
  let live=()=>{}
  for(const [index,s] of steps.entries())s.extra=host=>{
    const sync:(()=>void)[]=[]
    const group=el('div',host,'experiment')
    const note=(f:()=>string)=>{
      const n=el('div',group,'notice')
      sync.push(()=>{n.textContent=f()})
    }
    function dial(k:keyof Run,name:string,fmt=(n:number)=>String(n)){
      const [a,b,c=1]=bounds[k]
      const bar=slider(group,name,run[k],a,b,c,v=>{run[k]=v;update()},fmt)
      bar.setAttribute('aria-label',name)
      sync.push(()=>{bar.value=String(run[k]);(bar.previousElementSibling as HTMLOutputElement).value=fmt(run[k])})
    }
    function menu(k:keyof Run,name:string,options:string[]){
      const sel=choose(group,name,options,run[k],v=>{run[k]=v;update()})
      sync.push(()=>{sel.selectedIndex=run[k]})
    }
    function toggle(k:'format'|'accuracy',label:string){
      const b=button(group,label,()=>{run[k]^=1;update()})
      sync.push(()=>{b.textContent=label+(run[k]?' on':' off');b.setAttribute('aria-pressed',String(!!run[k]))})
    }
    const n=index+1
    if(n>=2&&n<=10&&n!==8)note(()=> 'A Steps · B Brief · C Echo · D Story')
    if(n===3||n===4) dial('demos','SFT updates')
    if(n===4)dial('style','Detailed replies',v=>v+' / 10')
    if([5,6,9,10].includes(n))menu('rank','Judge preference',['Prefer steps','Prefer brief','Prefer echoes'])
    if(n===5)dial('fit','Reward updates')
    if([6,7,8,9,29,31].includes(n))dial('iter',n>=29?'Rule updates':'PPO round')
    if(n===8)dial('mix','Replay weight',v=>(v/100).toFixed(2))
    if(n===11)dial('boost','Confidence boost',v=>v+'%')
    if([13,24,25,26].includes(n))dial('temp','Sampling temperature',v=>(v/100).toFixed(2))
    if(n===13)note(()=> 'FS?T | '+x.moves+'? → '+face(best(x.direct.p))+'     FS?TT | '+x.moves+'? → '+x.greedy.map(g=>face(g.value)).join(''))
    if([14,15,18,19].includes(n)){
      const b=button(group,'',()=>{run.delta^=1;update()})
      sync.push(()=>{b.textContent=run.delta?'Show accuracy pairs':'Show gain in percentage points'})
    }
    if(n===19){
      const example=el('input',group)
      example.setAttribute('aria-label','Names for last letters')
      example.value='Amy Brown Waldo Schmidt'
      const answer=el('span',group)
      example.oninput=()=>{answer.textContent='→ '+example.value.trim().split(/\s+/).map(word=>word.at(-1)).join('').toLowerCase()}
      example.dispatchEvent(new Event('input'))
    }
    if(n===23){
      const b=button(group,'',()=>{run.hidden^=1;update()})
      sync.push(()=>{b.textContent=run.hidden?'Show work in reply':'Hide work in reply'})
    }
    if(n===24){
      let selected=0
      const line=el('span',group,'trace')
      const cycle=button(group,'Trace next',()=>{selected=(selected+1)%run.n;show();light()})
      function show(){
        selected%=run.n
        const draw=x.draws[selected],states=draw.map(g=>face(g.value)).join('')
        line.textContent='#'+(selected+1)+'  '+states+' · '+pct(draw.reduce((p,g)=>p*g.chance,1))
      }
      function light(){
        const order=x.draws.map((_,i)=>i).sort((a,b)=>x.draws[a][3].value-x.draws[b][3].value)
        world.light({id:'lane3',index:order.indexOf(selected)})
      }
      cycle.onmouseenter=light;cycle.onmouseleave=()=>world.light()
      cycle.onblur=()=>world.light()
      sync.push(show)
      note(()=> 'H '+x.votes[0]+'  /  T '+x.votes[1]+'   ·   Exact P(H) '+pct(x.exact))
    }
    if(n===25){
      dial('beam','Beam width')
      note(()=> 'Best chain '+x.beams[3][0].s+'  ·  Most mass on '+(x.exact>=.5?'H':'T'))
    }
    if([28,29,31].includes(n)){toggle('accuracy','Accuracy');toggle('format','Format')}
    if(n===29){
      menu('body','Work',['Empty','Dots','Wrong step','Correct steps'])
      menu('wrong','Final answer',['Right answer','Wrong answer'])
      note(()=>x.probe)
    }
    if(n===33||n===34)dial('student','Teacher sequences')
    if(n===34)note(()=>x.moves+'  ·  Teacher '+data.text[run.task]+'   /   True '+x.right)
    if(!group.childElementCount)group.remove()
    live=()=>sync.forEach(f=>f());live()
  }
  let wired=new Set<string>()
  update=()=>{
    x=compute(run)
    const {blocks,paths}=loom(run,x)
    const next=new Set(paths.map(p=>p.id))
    for(const id of wired)if(!next.has(id))world.remove(id)
    for(const b of blocks)world.block(b)
    for(const p of paths)world.path(p)
    measure(blocks)
    wired=next
    pick.selectedIndex=(run.n-3)/2
    flips.forEach((b,i)=>{
      const on=x.moves[i]==='F'
      b.textContent=on?'Flip':'Skip';b.setAttribute('aria-pressed',String(on))
    })
    const greedy=x.greedy.map(a=>face(a.value)).join(''),winner=best(x.votes)
    const values=[face(best(x.direct.p)),run.hidden?greedy[3]:greedy,face(winner)+' '+x.votes[winner]+'/'+run.n,x.right[3]]
    readouts.forEach((b,i)=>{
      b.textContent=values[i]
      b.parentElement!.title=i<3?(values[i][i===1?values[i].length-1:0]===x.right[3]?'Matches exact answer':'Wrong answer'):'Computed by parity'
    })
    live();refresh();enhance(blocks,paths)
  }
  update()
})

