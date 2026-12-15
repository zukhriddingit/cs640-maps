import data from '../data/runs.json' with {type:'json'}
export {data}
export const sum=(a:number[])=>a.reduce((s,v)=>s+v,0)
const dot=(a:number[],b:number[])=>sum(a.map((v,i)=>v*b[i]))
const norm=(a:number[])=>a.map(v=>v/sum(a))
const soft=(z:number[])=>norm(z.map(v=>Math.exp(v-Math.max(...z))))
const sigmoid=(x:number)=>1/(1+Math.exp(-x))
export const face=(n:number)=>'HT'[n]
export const num=(n:number)=>String(+n.toFixed(3))
export const pct=(n:number)=>(n*100).toFixed(1)+'%'
export const range=(n:number)=>Array.from({length:n},(_,i)=>i)
export const initial=()=>({task:5,seed:2,n:11,temp:65,rank:0,mix:30,iter:24,fit:48,demos:15,style:6,boost:60,format:1,accuracy:1,body:2,wrong:0,student:16,beam:2,hidden:0,delta:0})
export type Run=ReturnType<typeof initial>
export const bounds:Record<keyof Run,number[]>={task:[0,15],seed:[0,31],n:[3,15,2],temp:[25,200],rank:[0,2],mix:[0,100],iter:[0,40],fit:[0,80],demos:[0,30],style:[0,9],boost:[0,100],format:[0,1],accuracy:[0,1],body:[0,3],wrong:[0,1],student:[1,16],beam:[1,8],hidden:[0,1],delta:[0,1]}
const w=data.weights
// PyTorch GRU gate order is reset, update, candidate. Hidden state starts at zero.
export function predict(prefix:string,temp:number){
  let h=Array(w.weight[0].length).fill(0) as number[]
  const d=h.length
  for(const c of prefix){
    const x=data.alphabet.indexOf(c)
    const a=w.weight_ih_l0.map((row,j)=>row[x]+w.bias_ih_l0[j])
    const b=w.weight_hh_l0.map((row,j)=>dot(row,h)+w.bias_hh_l0[j])
    h=h.map((old,j)=>{
      const reset=sigmoid(a[j]+b[j]),keep=sigmoid(a[d+j]+b[d+j])
      const next=Math.tanh(a[2*d+j]+reset*b[2*d+j])
      return keep*old+(1-keep)*next
    })
  }
  const logits=w.weight.map((row,i)=>dot(row,h)+w.bias[i])
  return {h,logits,p:soft(logits.map(x=>x*100/temp))}
}
export const best=(a:number[])=>a[0]>=a[1]?0:1
function solve(r:Run){
  const moves=data.moves[r.task]
  let t=0
  const truth=[...moves].map(c=>t^=+(c==='F'))
  const direct=predict('FS?T|'+moves+'?',r.temp)
  const memo=new Map<string,ReturnType<typeof predict>>()
  function read(prefix:string){
    if(!memo.has(prefix))memo.set(prefix,predict('FS?TT|'+moves+'?'+prefix,r.temp))
    return memo.get(prefix)!
  }
  function draw(dice?:number[]){
    let prefix=''
    return truth.map((_,i)=>{
      const {p,h,logits}=read(prefix)
      const value=dice?+(dice[i]>=p[0]):best(p)
      const entry={prefix,p,h,logits,value,chance:p[value],u:dice?.[i]}
      prefix+=face(value)
      return entry
    })
  }
  const greedy=draw()
  const draws=data.dice[r.seed].slice(0,r.n).map(draw)
  const votes=[0,1].map(v=>draws.filter(row=>row[3].value===v).length)
  type Path={s:string,p:number}
  const extend=(a:Path[])=>a.flatMap(({s,p})=>read(s).p.map((v,j)=>({s:s+face(j),p:p*v}))).sort((a,b)=>b.p-a.p)
  let all=[{s:'',p:1}],beam=all
  const beams=range(4).map(()=>{all=extend(all);return beam=extend(beam).slice(0,r.beam)})
  const exact=sum(all.filter(v=>v.s.endsWith('H')).map(v=>v.p))
  return {moves,truth,direct,greedy,draws,votes,all,beams,exact}
}
function supervised(base:number[],counts:number[],n:number){
  let z=base.map(Math.log)
  const target=norm(counts)
  for(let i=0;i<n;i++){
    const p=soft(z)
    z=z.map((v,j)=>v+.4*(target[j]-p[j]))
  }
  return soft(z)
}
function align(r:Run){
  const base=norm(data.base),demo=[r.style,9-r.style,1,0]
  const sft=supervised(base,demo,r.demos)
  const ranking=[[0,1,2,3],[1,0,2,3],[2,3,1,0]][r.rank]
  const pairs=data.pairs.map(row=>row.map(j=>ranking[j]))
  const scores=[0,0,0,0]
  for(let i=0;i<r.fit;i++){
    const delta=pairs.map(([a,b])=>.35*(1-sigmoid(scores[a]-scores[b]))/pairs.length)
    pairs.forEach(([a,b],k)=>{scores[a]+=delta[k];scores[b]-=delta[k]})
  }
  const chances=pairs.map(([a,b])=>sigmoid(scores[a]-scores[b]))
  const loss=-sum(chances.map(Math.log))/pairs.length
  // Contextual bandit reduced to one prompt. Fixed reward head. Four clipped updates per rollout.
  function learn(mix:number){
    let z=sft.map(Math.log)
    return data.draws.map(tape=>{
      const old=soft(z),A=scores.map(s=>s-dot(scores,old))
      const count=[0,0,0,0]
      for(let u of tape){
        let i=0
        while(i<3&&(u-=old[i])>=0)i++
        count[i]++
      }
      for(let k=0;k<4;k++){
        const p=soft(z)
        const g=A.map((v,i)=>{
          const ratio=p[i]/old[i]
          return (v>0?ratio>1.2:ratio<.8)?0:v*ratio*count[i]/tape.length
        })
        z=z.map((v,i)=>v+.43*(g[i]-p[i]*sum(g)+mix*(base[i]-p[i])))
      }
      return {old,count,A,reward:dot(old,scores),ce:-dot(base,old.map(Math.log))}
    })
  }
  const mixed=learn(r.mix/100),plain=learn(0)
  const actual=data.hits.map(n=>n/100),conf=actual.map((_,j)=>1-(1-(j+1)/10)**(1+r.boost/100))
  const ece=sum(conf.map((c,j)=>Math.abs(c-actual[j])))/actual.length
  return {base,demo,sft,ranking,pairs,scores,chances,loss,mixed,plain,actual,conf,ece}
}
export function grade(text:string,key:string){
  return [+text.endsWith('<answer>'+key+'</answer>'),+(/^<think>.+<\/think><answer>[HT]<\/answer>$/.test(text))]
}
export function compute(r:Run){
  const s=solve(r),a=align(r)
  const right=s.truth.map(face).join(''),last=s.truth[3]
  const work=['','...',face(1-s.truth[0])+right.slice(1),right]
  const render=(body:number,wrong:number)=>'<think>'+work[body]+'</think><answer>'+face(last^wrong)+'</answer>'
  const texts=[[0,0],[1,0],[2,0],[3,0],[3,1],[2,1]].map(([i,j])=>render(i,j))
  const marks=texts.map(x=>grade(x,face(last)))
  const rewards=marks.map(([x,y])=>x*r.accuracy+y*r.format)
  const policies=[0,8].map(n=>{
    let z=supervised(Array(6).fill(1),[0,0,0,1,0,0],n).map(Math.log)
    return range(41).map(()=>{
      const p=soft(z)
      z=z.map((v,i)=>v+.55*p[i]*(rewards[i]-dot(p,rewards)))
      return p
    })
  })
  const counts=range(4).map(()=>[0,0])
  const refs=counts.map(()=>[] as number[])
  data.text.slice(0,r.student).forEach((seq,i)=>{
    let prev=0
    for(let j=0;j<4;j++){
      const row=prev*2+Number(data.moves[i][j]==='S')
      prev=Number(seq[j]==='T')
      counts[row][prev]++
      refs[row].push(i*4+j)
    }
  })
  const student=counts.map(([h,t])=>norm([h+1,t+1]))
  let prev=0
  const imitate=[...s.moves].map(c=>{
    const row=prev*2+Number(c==='S')
    prev=best(student[row])
    return {value:prev,row}
  })
  const probe=render(r.body,r.wrong)
  return {...s,...a,right,texts,marks,rewards,policies,counts,refs,student,imitate,probe,check:grade(probe,face(last))}
}
export type Result=ReturnType<typeof compute>
