// Hand computations of the kind the homework asks for: the student enters a number and checks it.
import {el,button} from '../../../engine/index.ts'
import {lab,hooks} from './lab.ts'

const f3=(v:number)=>v.toFixed(3)
function verdict(box:HTMLElement,ok:boolean,text:string){
  box.replaceChildren()
  const p=el('p',box,ok?'ok':'bad',(ok?'Right. ':'Not quite. ')+text)
  p.setAttribute('role','status')
}
function field(host:HTMLElement,label:string,placeholder='0.000'){
  const l=el('label',host,'',label)
  const i=el('input',l);i.inputMode='decimal';i.placeholder=placeholder;i.autocomplete='off'
  return i
}
export function checker(host:HTMLElement,kind:'incremental'|'ex22'|'ucb'|'ex210'){
  const box=el('div',host,'checker')
  if(kind==='incremental'){
    el('b',box,'','Check yourself · one incremental update')
    const q=el('p',box,'prompt'),inp=field(box,'Your Q after the update'),out=el('div',box,'verdict')
    let target=0
    const fresh=()=>{
      // the next pull, shown before it happens
      const ag=lab.agent,n=ag.history.length
      const p=ag.pull();hooks.update()
      target=p.after
      q.textContent='Arm '+(p.arm+1)+' had Q = '+f3(p.before)+' after '+p.nBefore+(p.nBefore===1?' pull':' pulls')+'. Pull '+(n+1)+' gives R = '+p.reward.toFixed(p.reward%1?3:0)+'. What is Q now?'
      inp.value='';out.replaceChildren()
    }
    const row=el('div',box,'buttons')
    button(row,'Check',()=>{const v=parseFloat(inp.value)
      verdict(out,Math.abs(v-target)<6e-4,'Q ← Q + (R − Q)/N = '+f3(target)+'.')})
    button(row,'Next pull',fresh)
    fresh()
  }
  if(kind==='ex22'){
    el('b',box,'','Exercise 2.2 · which steps were random for sure?')
    el('p',box,'prompt','k = 4, ε-greedy, sample averages, Q₁(a) = 0. A₁=1 R₁=−1, A₂=2 R₂=1, A₃=2 R₃=−2, A₄=2 R₄=2, A₅=3 R₅=0. Tick the steps where the ε case definitely occurred.')
    const row=el('div',box,'buttons'),picks=new Set<number>()
    for(let t=1;t<=5;t++){const b=button(row,'t = '+t,()=>{picks.has(t)?picks.delete(t):picks.add(t);b.setAttribute('aria-pressed',String(picks.has(t)))});b.className='flag';b.setAttribute('aria-pressed','false')}
    const out=el('div',box,'verdict')
    button(box,'Check',()=>{const ok=picks.size===2&&picks.has(4)&&picks.has(5)
      verdict(out,ok,'Estimates before each step: t=4 has Q = (−1, −0.5, 0, 0), so arm 2 is not greedy: random. t=5 has Q₂ = 1/3 as the only maximum, so arm 3 is random. Steps 1–3 picked a greedy (possibly tied) arm. The ε case could still have occurred at any step, since a random pick can land on a greedy arm.')})
  }
  if(kind==='ucb'){
    el('b',box,'','Check yourself · which arm does UCB1 pull next?')
    const tbl=el('div',box,'prompt'),out=el('div',box,'verdict'),row=el('div',box,'buttons')
    const show=()=>{
      const ag=lab.agent
      tbl.textContent='n = '+ag.n+'. '+ag.Q.map((q,a)=>'arm '+(a+1)+': x̄ = '+f3(q)+', nⱼ = '+ag.N[a]).join(' · ')
      row.replaceChildren();out.replaceChildren()
      ag.Q.forEach((_,a)=>button(row,'arm '+(a+1),()=>{
        const b=ag.Q.map((q,j)=>ag.N[j]?q+Math.sqrt(2*Math.log(ag.n)/ag.N[j]):Infinity)
        const top=Math.max(...b),best=b.map((v,j)=>v>=top-1e-9?j+1:0).filter(Boolean)
        verdict(out,b[a]>=top-1e-9,'Bounds x̄ + √(2 ln n / nⱼ): '+b.map((v,j)=>(j+1)+': '+f3(v)).join(', ')+'. '+(best.length>1?'Arms '+best.join(' and ')+' tie; UCB1 picks either.':'Arm '+best[0]+' is pulled.'))
        const next=el('div',out,'buttons');button(next,'Pull it and ask again',()=>{ag.pull();hooks.update();show()})
      }))
    }
    show()
  }
  if(kind==='ex210'){
    el('b',box,'','Exercise 2.10 · best expected reward')
    const a=field(box,'Without the clue','number'),b=field(box,'With the clue','number'),out=el('div',box,'verdict')
    button(box,'Check',()=>{
      const ok=Math.abs(parseFloat(a.value)-50)<1e-6&&Math.abs(parseFloat(b.value)-55)<1e-6
      verdict(out,ok,'Without the clue each action averages 0.5·10 + 0.5·90 = 50 or 0.5·20 + 0.5·80 = 50, so any policy gets 50. With it, pick 2 in case A and 1 in case B: 0.5·20 + 0.5·90 = 55.')})
  }
}
