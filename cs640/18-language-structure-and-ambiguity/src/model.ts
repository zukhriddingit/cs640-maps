import D from '../data/results.json' with {type:'json'}
export {D}
export const range=(n:number)=>Array.from({length:n},(_,i)=>i)
export const sum=(v:number[])=>v.reduce((a,b)=>a+b,0)
export const fmt=(v:number)=>v&&Math.abs(v)<.001?v.toExponential(3):String(+v.toPrecision(5))
export const pct=(v:number)=>+(v*100).toFixed(1)+'%'
export const initial=()=>({sample:0,p:70,pick:0,dep:0,eager:0,time:10,weight:7,phase:3,ner:0,scheme:1,mask:0,neural:0,fill:100,cat:0})
export type State=ReturnType<typeof initial>
export type Tree={i:number,j:number,a:string,p:number,rule:number,children:Tree[]}
export const flat=(t:Tree):Tree[]=>[t,...t.children.flatMap(flat)]
export const key=(t:Tree)=>[t.a,t.i,t.j].join(' ')
export const bracket=(t:Tree,w:string[]):string=>t.children.length?'['+t.a+' '+t.children.map(c=>bracket(c,w)).join(' ')+']':w[t.i]
export function parse(s:State){
 const w=D.samples[s.sample].split(' '),n=w.length
 const rules=D.grammars[+(s.sample===5)].map(r=>({...r,p:r.lhs==='VP'&&s.sample!==5?
  (r.rhs[0]==='VP'?s.p/100:(100-s.p)/500):r.p}))
 // Reuse child objects, preserving all alternative derivations in the teaching grammar.
 const chart:Tree[][][]=range(n).map(()=>range(n+1).map(()=>[]))
 for(let j=1;j<=n;j++)for(let i=j-1;i>=0;i--){
  for(const [rule,r] of rules.entries()){
   const [a,b]=r.rhs
   if(!b&&j===i+1&&a===w[i].toLowerCase())chart[i][j].push({i,j,a:r.lhs,rule,p:r.p,children:[]})
   if(b)for(let k=i+1;k<j;k++)for(const l of chart[i][k])if(l.a===a)
    for(const h of chart[k][j])if(h.a===b)chart[i][j].push({i,j,a:r.lhs,rule,p:r.p*l.p*h.p,children:[l,h]})
  }
 }
 const trees=chart[0][n].filter(t=>t.a==='S')
 // Keep the same two physical trees while a prior is changed.
 if(s.sample<=4)trees.sort((a,b)=>flat(b).filter(v=>v.a==='VP').length-flat(a).filter(v=>v.a==='VP').length)
 const mass=sum(trees.map(t=>t.p)),best=trees.reduce((a,b)=>a.p>=b.p?a:b)
 const idx=s.pick%trees.length
 const pair=[trees[idx],trees[(idx+1)%trees.length]]
 const spans=pair.map(t=>flat(t).filter(x=>x.children.length))
 const match=spans[0].filter(t=>spans[1].some(x=>key(x)===key(t))).length
 const cross=spans[0].filter(t=>spans[1].some(x=>x.i<t.i&&t.i<x.j&&x.j<t.j||t.i<x.i&&x.i<t.j&&t.j<x.j)).length
 const scores=D.span.scores[s.sample]
 const neural:{v:number,local:number,k:number,a:string,row:number[]}[][]=range(n).map(()=>[])
 let h=0
 if(scores)for(let d=1;d<=n;d++)for(let i=0;i<=n-d;i++){
  const j=i+d,row=scores[h++],top=Math.max(...row.slice(1)),local=top-row[0]
  let k=i,v=d===1?local:-Infinity
  for(let m=i+1;m<j;m++){
   const val=local+neural[i][m].v+neural[m][j].v
   if(val>v){v=val;k=m}
  }
  neural[i][j]={v,k,a:D.span.labels[row.slice(1).indexOf(top)+1],local,row}
 }
 return {chart,rules,trees,w,n,best,mass,pair,spans,match,cross,neural}
}
export function tag(mask:number){
 const {A,B,words,tags}=D.hmm
 const v:number[][]=[],back:number[][]=[]
 const emit=(j:number,t:number)=>mask&&t%2===0?1:B[j][t]
 for(const t of range(words.length)){
  v.push([]);back.push([])
  for(const j of range(tags.length)){
   const candidates=(t?v[t-1]:[1]).map((a,i)=>a*A[t?i+1:0][j]*emit(j,t))
   v[t][j]=Math.max(...candidates);back[t][j]=t?candidates.indexOf(v[t][j]):-1
  }
 }
 const path=[v.at(-1)!.indexOf(Math.max(...v.at(-1)!))]
 for(let t=words.length-1;t>0;t--)path.unshift(back[t][path[0]])
 return {words,tags,A,B,v,back,path,emit}
}
export function transition(s:State){
 const {head,words,rel}=D.deps[s.dep],stack=[0],q=range(words.length-1).map(i=>i+1),arcs:number[][]=[]
 const trace:{stack:number[],q:number[],arcs:number[][],act:string}[]=[]
 const complete=(v:number)=>head.every((a,i)=>a!==v||arcs.some(e=>e[1]===i))
 for(;;){
  const a=stack.at(-1)!,b=stack.at(-2)!,front=q[0]
  const rec={stack:[...stack],q:[...q],arcs:[...arcs],act:'SHIFT'}
  trace.push(rec)
  if(!q.length&&stack.length===1){rec.act='DONE';break}
  if(s.eager){
   if(head[a]===front){rec.act='LEFTARC';arcs.push([front,stack.pop()!])}
   else if(head[front]===a){rec.act='RIGHTARC';arcs.push([a,front]);stack.push(q.shift()!)}
   else if(a&&complete(a)&&arcs.some(e=>e[1]===a)){rec.act='REDUCE';stack.pop()}
   else stack.push(q.shift()!)
  }else if(b>0&&head[b]===a){rec.act='LEFTARC';arcs.push([a,b]);stack.splice(-2,1)}
  else if(b!==undefined&&head[a]===b&&complete(a)){rec.act='RIGHTARC';arcs.push([b,stack.pop()!])}
  else stack.push(q.shift()!)
  if(trace.length>words.length*2)throw Error('Invalid reference')
 }
 return {trace,words,rel,head,rec:trace[Math.min(s.time,trace.length-1)]}
}
// Keep original indices through contraction so parallel edges survive.
export function solve(weight:number){
 const edges=D.mst.edges.map(([i,j,v])=>[i,j,i===1&&j===3?weight:v])
 const stages:{chosen:number[],scaled:number[],cycle:number[],edges:number[][]}[]=[]
 function cle(E:number[][]):number[]{
  const incoming=new Map<number,number[]>()
  for(const e of E)if(!incoming.has(e[1])||incoming.get(e[1])![2]<e[2])incoming.set(e[1],e)
  let cycle:number[]=[]
  for(let x of incoming.keys()){
   const chain:number[]=[]
   while(x&&!chain.includes(x)){chain.push(x);x=incoming.get(x)![0]}
   if(x){cycle=chain.slice(chain.indexOf(x));break}
  }
  const chosen=Array.from(incoming.values(),e=>e[3])
  const scaled=E.map(([,j,v])=>v-incoming.get(j)![2])
  stages.push({chosen,scaled,cycle,edges:E})
  if(!cycle.length)return chosen
  const group=Math.max(...incoming.keys())+1
  const sub=(i:number)=>cycle.includes(i)?group:i
  const next=cle(E.map(([i,j,,id],r)=>[sub(i),sub(j),scaled[r],id]).filter(e=>e[0]!==e[1]))
  return next.concat(cycle.filter(j=>!next.some(id=>E.some(e=>e[3]===id&&e[1]===j))).map(j=>incoming.get(j)![3]))
 }
 const tree=cle(edges.map((e,i)=>[...e,i]))
 return {tree,edges,stages,total:sum(tree.map(i=>edges[i][2]))}
}
export function names(s:State){
 const {words,gold}=D.entities
 const guess=gold.map(t=>[...t])
 if(s.ner===1)guess[0][1]=1
 if(s.ner===2)guess[2][2]='ORG'
 if(s.ner===3)guess.pop()
 const right=guess.filter(a=>gold.some(b=>a.join()===b.join())).length
 const enc=(spans:(string|number)[][])=>words.map((_,i)=>{
  const x=spans.find(v=>+v[0]<=i&&i<+v[1])
  if(!x)return 'O'
  const [a,b,t]=x
  return (!s.scheme?'I':s.scheme===2&&+b===i+1?(a===i?'S':'E'):a===i?'B':'I')+'-'+t
 })
 return {words,guess,gold,right,tags:enc(guess),ref:enc(gold),scores:[right/guess.length,right/gold.length,2*right/(guess.length+gold.length)]}
}
