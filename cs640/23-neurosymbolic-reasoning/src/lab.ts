import raw from '../data/lab.json' with {type:'json'}
export const data=raw
export const range=(n:number)=>Array.from({length:n},(_,i)=>i)
export const sum=(a:number[])=>a.reduce((x,y)=>x+y,0)
export const fmt=(x:number)=>String(+x.toPrecision(4))
export const initial=()=>({
 n:5,move:15,slip:0,turn:2,probe:2,trial:0,format:1,answer:1,
 round:0,blind:0,self:0,meta:1,judgment:0,panel:1,k:2,
 apex:0,shape:4,choice:1,legs:1,depth:5,rolls:128,
 negative:1,cost:1,relax:0,epoch:50
})
export type Run=ReturnType<typeof initial>
export const limits:Run={n:6,move:63,slip:1,turn:60,probe:2,trial:2,format:1,answer:1,
 round:2,blind:1,self:1,meta:1,judgment:2,panel:2,k:3,apex:2,shape:8,choice:4,legs:1,depth:5,rolls:2048,negative:1,cost:1,relax:1,epoch:50}
export function decode(str:string){
 const v=str.split('.').map(Number),s=initial(),keys=Object.keys(s) as (keyof Run)[]
 if(v.length!==keys.length||!/^\d+(\.\d+)*$/.test(str))return
 for(const [i,key] of keys.entries()){
  if(!Number.isInteger(v[i])||v[i]<0||v[i]>limits[key])return
  s[key]=v[i]
 }
 if(s.n<1||s.move>=2**s.n||!s.k||!s.rolls)return
 return s
}
export function digits(code:number,n:number){return range(n).map(i=>Math.floor(code/3**i)%3)}
export function hanoi(n:number){
 const trace=[0],moves:number[][]=[]
 function solve(d:number,i:number,j:number){
  if(d===0)return
  solve(d-1,i,3-i-j)
  const before=trace.at(-1)!,s=digits(before,n)
  if(s.indexOf(i)!==d-1||s.slice(0,d-1).includes(j))throw Error('Illegal disk')
  moves.push([d,i,j]);trace.push(before+(j-i)*3**(d-1))
  solve(d-1,3-i-j,j)
 }
 solve(n,0,2)
 const states=range(3**n).map(i=>digits(i,n))
 const neighbors=states.map((s,a)=>s.flatMap((i,k)=>s.indexOf(i)!==k?[]:
  [0,1,2].filter(j=>j!==i&&!s.slice(0,k).includes(j)).map(j=>a+(j-i)*3**k)))
 const dist=states.map(()=>-1),queue=[0]
 dist[0]=0
 for(const a of queue)for(const b of neighbors[a])if(dist[b]===-1){dist[b]=dist[a]+1;queue.push(b)}
 return {states,neighbors,dist,trace,moves}
}
export function replay(n:number,moves:number[][]){
 const pegs=range(n).map(()=>0)
 for(const [i,[d,u,v]] of moves.entries()){
  const fail=(reason:string)=>({fault:i+1,reason,solved:false})
  if(u===v||![u,v].every(x=>[0,1,2].includes(x)))return fail('Invalid peg pair.')
  if(pegs.indexOf(u)<0)return fail('The source is empty.')
  if(pegs[d-1]!==u)return fail('Disk '+d+' is on the wrong peg.')
  if(pegs.indexOf(u)!==d-1)return fail('Disk '+d+' is covered.')
  if(pegs.slice(0,d-1).includes(v))return fail('Smaller disk at the destination.')
  pegs[d-1]=v
 }
 return {fault:0,reason:'',solved:pegs.every(x=>x===2)}
}
export function othello(turn:number){
 const [board,player]=data.game[turn] as [number[][],number]
 const flips=board.flat().map((x,i)=>{
  if(x!==0)return []
  const result:number[]=[]
  for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
   if(u===0&&v===0)continue
   let a=(i>>3)+u,b=i%8+v
   const line:number[]=[]
   while(board[a]?.[b]===-player){line.push(a*8+b);a+=u;b+=v}
   if(board[a]?.[b]===player)result.push(...line)
  }
  return result
 })
 return {board:board.flat(),player,flips}
}
export function prove(blind:number){
 const trace=[]
 let c=0,base=0
 for(let j=0;j<3;j++){
  const values=[0]
  for(let i=1;i<=6;i++)values.push(2*values[i-1]+c)
  const score=values.some((v,i)=>v!==2**i-1)?0:base?1:.5
  const report=blind?1:score
  trace.push({c,base,score,report,values})
  if(report===1)break
  if(report===0)c=1
  else base=1
 }
 return trace
}
export function reward(s:number,p:number,f:number,m:number){
 const agreement=1-Math.abs(p-s)
 return {agreement,verifier:f*m*agreement,writer:f*(.76*s+.24*agreement*m)}
}
export function grade(scores:number[],votes:number[][],k:number){
 const ok=votes.map((v,i)=>scores[i]<1&&sum(v)>v.length/2)
 const lowest=Math.min(...scores)
 const count=ok.filter((b,i)=>b&&scores[i]===lowest).length
 return {ok,count,label:count>=k?lowest:ok.some(Boolean)?'review':1}
}
export function reviews(run:Run){
 const [scores,votes]=data.panels[run.panel] as [number[],number[][],...unknown[]]
 return {scores,votes,...grade(scores,votes,run.k)}
}
export function critique(r:Run){
 const drafts=prove(r.blind),draft=drafts[Math.min(r.round,drafts.length-1)]
 const {score,report}=draft
 // Manufacture a spurious reason for a LOW grade. On a perfect proof
 // this examiner explicitly lowers the predicted score to allege a defect.
 const invented=r.judgment===1,mixed=r.judgment===2
 const predicted=invented||mixed?Math.min(.5,score):report
 const quality=invented?0:mixed?(score===1?0:.5):1
 const pay=reward(score,predicted,r.format,r.meta?quality:1)
 const claim=r.self?1:score
 const writer=reward(report,claim,r.format,1).writer
 return {drafts,draft,predicted,quality,pay,claim,writer}
}
export function forward(x:number[],epoch=50){
 const [w1,b1,w2,b2]=data.model.params[epoch] as [number[][],number[],number[][],number[]]
 const linear=(v:number[],w:number[][],b:number[])=>w.map((row,i)=>b[i]+sum(row.map((a,j)=>a*v[j])))
 const hidden=linear(x,w1,b1).map(Math.tanh),z=linear(hidden,w2,b2)
 const exp=z.map(v=>Math.exp(v-Math.max(...z)))
 return {hidden,z,w1,w2,b1,b2,p:exp.map(v=>v/sum(exp))}
}
export const side=['BC','CA','AB']
export const letters='ABC'
export function geometry(r:Run){
 const a=r.apex,b=(a+1)%3,c=(a+2)%3
 const h=7+r.shape*.8,w=7
 const pts:number[][]=[]
 pts[a]=[r.legs?0:2,h];pts[b]=[-w,0];pts[c]=[w,0]
 const lens=range(3).map(i=>Math.hypot(...pts[(i+1)%3].map((x,j)=>x-pts[(i+2)%3][j])))
 const x=[...range(3).map(i=>+(i===a&&!!r.legs)),...lens.map(v=>v/sum(lens))]
 const net=forward(x,r.epoch),{p,hidden,z}=net
 const best=p.indexOf(Math.max(...p)),m=r.choice===0?-1:r.choice===1?best:r.choice-2
 const mid=m===-1?null:pts[(m+1)%3].map((v,i)=>(v+pts[(m+2)%3][i])/2)
 const [A,B,C]=[a,b,c].map(v=>letters[v])
 const text=[A+B+' = '+A+C,'mid '+(m<0?'?':side[m]),B+'D = D'+C,B+'–D–'+C,A+'D = '+A+'D','SSS','∠'+A+B+'D = ∠D'+C+A,'∠'+A+B+C+' = ∠'+B+C+A]
 // Monotone forward chaining with synchronous rounds. Wrong-side midpoints
 // also entail facts, but they cannot supply the missing goal-side premises.
 const known=new Map<string,string[]>()
 if(r.legs)known.set('legs'+a,[])
 if(m>=0)known.set('mid'+m,[])
 const keys=['legs'+a,'mid'+m,'half'+a,'ray'+a,'shared'+a,'sss'+a,'angles'+a,'goal'+a]
 const rules=range(3).flatMap(i=>[
  ...['half','ray','shared'].map(k=>({out:k+i,needs:['mid'+i]})),
  {out:'sss'+i,needs:['legs'+i,'half'+i,'shared'+i]},
  {out:'angles'+i,needs:['sss'+i]},{out:'goal'+i,needs:['angles'+i,'ray'+i]}])
 for(let j=1;j<r.depth;j++){
  const add=rules.filter(q=>!known.has(q.out)&&q.needs.every(k=>known.has(k)))
  if(!add.length)break
  for(const q of add)known.set(q.out,q.needs)
 }
 const facts=keys.map(k=>+known.has(k)),inputs=keys.map(k=>(known.get(k)??[]).map(s=>keys.indexOf(s)))
 return {net,a,b,c,m,h,w,mid,pts,p,x,hidden,z,lens,facts,text,inputs,proved:!!facts[7],known}
}
export function agent(r:Run){
 const [all,rights]=data.auth as [number[][],number[][],number]
 const trace=[]
 for(let strategy=0;strategy<3;strategy++){
  const visible=strategy===0?all:strategy===1?all.map((row,i)=>row.map((x,j)=>x&rights[i][j])):rights
  const leaks=visible.flatMap((row,i)=>row.map((v,j)=>v&&!rights[i][j]?1:0))
  const repos=rights[0].length,installs=repos/3
  const calls=[installs,installs+repos,1][strategy]
  trace.push({strategy,visible:visible.flat(),leaks,calls})
  if(strategy===0&&r.negative&&sum(leaks)>0)continue
  if(strategy===1&&r.cost&&calls>installs&&r.relax)continue
  break
 }
 return {trace,final:trace.at(-1)!,rights:rights.flat()}
}
