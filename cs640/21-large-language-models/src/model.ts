import data from '../data/model.json' with { type: 'json' }
import type {Detail,Ref} from '../../../engine/types.ts'

export const model=data
export const {d,context,heads,layers,merges,states}=model
export const vocab=258+merges.length
const bytes:number[][]=Array.from({length:258},(_,i)=>[i])
merges.forEach(([a,b])=>bytes.push(bytes[a].concat(bytes[b])))
export function encode(s:string){
  const parts=Array.from(s.matchAll(/ ?[A-Za-z]+|[^A-Za-z]/gu),m=>Array.from(new TextEncoder().encode(m[0])))
  merges.forEach(([a,b],k)=>{
    for(const w of parts)for(let j=0;j<w.length-1;j++)
      if(w[j]===a&&w[j+1]===b)w.splice(j,2,258+k)
  })
  return [256,...parts.flat()]
}
export function decode(ids:number[]){
  return new TextDecoder().decode(new Uint8Array(ids.flatMap(i=>i===256||i===257?[]:bytes[i])))
}
export const token=(i:number)=>i===256?'BOS':i===257?'EOS':i<33&&i!==32||i>=127&&i<256?'0x'+i.toString(16).padStart(2,'0'):decode([i]).replaceAll(' ','·')
export const sum=(x:number[])=>x.reduce((a,b)=>a+b,0)
const dot=(a:number[],b:number[])=>sum(a.map((v,i)=>v*b[i]))
const range=(n:number)=>Array.from({length:n},(_,i)=>i)
export function softmax(x:number[],tau=1){
  const m=Math.max(...x),p=x.map(a=>Math.exp((a-m)/tau)),z=sum(p)
  return p.map(v=>v/z)
}
export function sample(logits:number[],tau:number,k:number,p:number){
  const hot=softmax(logits,tau)
  const order=range(hot.length).sort((a,b)=>logits[b]-logits[a])
  const mass=sum(order.slice(0,k).map(i=>hot[i]))
  let n=0,total=0
  while(n<k&&(p===1||total<p*mass))total+=hot[order[n++]]
  const prob=hot.map(()=>0)
  order.slice(0,n).forEach(i=>prob[i]=hot[i]/total)
  return {order,prob,n,hot,total}
}
export const fmt=(x:number)=>x===0?'0':Math.abs(x)<.0001?x.toExponential(3):String(+x.toPrecision(5))
export const pct=(x:number)=>x===0?'0%':x<.0001?'<0.01%':(100*x).toFixed(2)+'%'
type Matrix=number[][]
export type Table={rows:Matrix, detail:(i:number)=>Detail}
const dk=d/heads
/** Internal rows follow torch. Instance addresses transpose into lecture columns. */
export function forward(ids:number[],checkpoint=states.length-1,causal=true,positions=true){
  if(!ids.length||ids.length>context)throw Error('context length')
  const weights:Record<string,number[]|Matrix>=states[checkpoint].weights
  const t:Record<string,Table>={}
  function put(id:string,rows:Matrix,name:string,compute:(r:number,c:number)=>[string,Ref[]?],describe?:(r:number,c:number)=>string){
    t[id]={rows,detail:i=>{
      const r=i%rows.length,c=Math.floor(i/rows.length)
      const [how,inputs]=compute(r,c)
      return {name:describe?.(r,c)??name+' ['+(c+1)+', '+(r+1)+']',value:fmt(rows[r][c]),how,inputs}
    }}
    return rows
  }
  const ref=(id:string,r:number,c:number):Ref=>({id,index:c*t[id].rows.length+r})
  const row=(id:string,r:number)=>t[id].rows[r].map((_,c)=>ref(id,r,c))
  const name=(r:number)=>token(ids[r])+' · position '+(r+1)
  for(const [id,w] of Object.entries(weights)){
    const rows=Array.isArray(w[0])?w as Matrix:[w as number[]]
    put(id,rows,id,(r,c)=>[id==='E.weight'?'Lookup for '+token(r)+' (ID '+r+'), also used to score this candidate. '+origin() :
      id==='P'?'Absolute position '+(r+1)+'. '+origin() : origin()+' '+(id.endsWith('bias')?'Added after scaling or projection.':rows.length===1?'LayerNorm gain per feature.':'Output '+(r+1)+' multiplies input feature '+(c+1)+'.')])
  }
  function origin(){return checkpoint?'Learned parameter after '+states[checkpoint].step+' updates.':'Initial parameter before training.'}
  const get=(id:string)=>t[id].rows
  put('ids',[ids],'Token ID',(_,c)=>{
    const i=ids[c],pair=merges[i-258]
    return [pair?'BPE joins '+token(pair[0])+' and '+token(pair[1])+' · training pair count '+pair[2]:i>=256?'Sequence boundary.':'UTF-8 byte in the base alphabet.']
  },(_,c)=>name(c))
  const E=get('E.weight')
  const emb=put('emb',ids.map(i=>E[i]),'Ωₑ T',(r,c)=>['ID '+ids[r]+' selects feature '+(c+1)+' of '+token(ids[r])+' in E.',[ref('ids',0,r),ref('E.weight',ids[r],c)]])
  const P=get('P')
  let x=put('x',emb.map((a,r)=>a.map((v,c)=>v+(positions?P[r][c]:0))),'X',(r,c)=>[fmt(emb[r][c])+(positions?' + Π '+fmt(P[r][c]):' · position disabled'),[ref('emb',r,c),...positions?[ref('P',r,c)]:[]]])
  function norm(id:string,input:string){
    const a=get(input),g=get(id+'.weight')[0],b=get(id+'.bias')[0]
    const means=a.map(v=>sum(v)/d),std=a.map((v,r)=>Math.sqrt(sum(v.map(u=>(u-means[r])**2))/d+model.eps))
    return put(id,a.map((v,r)=>v.map((u,c)=>g[c]*(u-means[r])/std[r]+b[c])),'LayerNorm',(r,c)=>[
      fmt(g[c])+' × ('+fmt(a[r][c])+' − '+fmt(means[r])+') / '+fmt(std[r])+' + '+fmt(b[c])+' · one token, ε included',
      [...row(input,r),ref(id+'.weight',0,c),ref(id+'.bias',0,c)]])
  }
  function linear(id:string,input:string,label:string,w=id+'.weight'){
    const a=get(input),W=get(w),b=t[id+'.bias']?.rows[0]
    return put(id,a.map(v=>W.map((u,c)=>dot(v,u)+(b?.[c]??0))),label,(r,c)=>[
      name(r)+' · '+a[r].length+' products starting with '+fmt(a[r][0])+' × '+fmt(W[c][0])+' + … = '+fmt(dot(a[r],W[c]))+(b?' plus bias '+fmt(b[c]):' · tied E for '+token(c)),
      [...row(input,r),...row(w,c),...b?[ref(id+'.bias',0,c)]:[]]])
  }
  function plus(id:string,a:string,b:string){
    return put(id,get(a).map((v,r)=>v.map((u,c)=>u+get(b)[r][c])),'Residual',(r,c)=>[
      'Carry '+fmt(get(a)[r][c])+' + write '+fmt(get(b)[r][c]),[ref(a,r,c),ref(b,r,c)]])
  }
  for(let l=0;l<layers;l++){
    const start=l?'h'+(l-1):'x'
    norm('n'+l,start)
    const [Q,K,V]=['q','k','v'].map(s=>linear(s+l,'n'+l,s))
    const mixed=ids.map(()=>[] as number[])
    for(let h=0;h<heads;h++){
      const head=(v:number[])=>v.slice(h*dk,(h+1)*dk)
      const s='s'+l+h,a='a'+l+h
      const scores=put(s,Q.map(q=>K.map(k=>dot(head(q),head(k))/Math.sqrt(dk))),'kᵀq / √dₖ',(r,c)=>[
        name(r)+' asks '+name(c)+' · dot '+fmt(dot(head(Q[r]),head(K[c])))+' / √'+dk,
        [...row('q'+l,r).slice(h*dk,(h+1)*dk),...row('k'+l,c).slice(h*dk,(h+1)*dk)]])
      const A=put(a,scores.map((v,i)=>softmax(v.map((u,j)=>causal&&j>i?-Infinity:u))),'a',(r,c)=>[
        causal&&c>r?'Future key. Replace '+fmt(scores[r][c])+' by −∞ before softmax.':'Softmax of '+fmt(scores[r][c])+' among '+(causal?r+1:ids.length)+' allowed keys for this query.',
        row(s,r).slice(0,causal?Math.max(c,r)+1:ids.length)],(r,c)=>'a[x'+(r+1)+', x'+(c+1)+'] · '+token(ids[r])+' ← '+token(ids[c]))
      A.forEach((v,r)=>mixed[r].push(...range(dk).map(j=>dot(v,V.map(y=>y[h*dk+j])))))
    }
    put('mix'+l,mixed,'sa',(r,c)=>{
      const a='a'+l+Math.floor(c/dk),A=get(a)[r],keys=range(causal?r+1:ids.length)
      const top=keys.reduce((u,v)=>A[u]>=A[v]?u:v)
      return ['Σ a·v · largest weight on '+token(ids[top])+' gives '+fmt(A[top])+' × '+fmt(V[top][c])+' of this sum.',keys.flatMap(j=>[ref(a,r,j),ref('v'+l,j,c)])]
    })
    linear('o'+l,'mix'+l,'Projected heads')
    plus('add'+l,start,'o'+l)
    norm('r'+l,'add'+l)
    const up=linear('up'+l,'r'+l,'FFN in')
    put('relu'+l,up.map(v=>v.map(u=>Math.max(u,0))),'ReLU',(r,c)=>['max(0, '+fmt(up[r][c])+')',[ref('up'+l,r,c)]])
    linear('down'+l,'relu'+l,'FFN out')
    x=plus('h'+l,'add'+l,'down'+l)
  }
  norm('final','h'+(layers-1))
  const u=linear('u','final','Logit','E.weight')
  const prob=put('prob',u.map(v=>softmax(v)),'ŷ',(r,c)=>['Softmax across '+vocab+' logits. '+token(c)+' scored '+fmt(u[r][c])+' after '+name(r)+'.',row('u',r)],(r,c)=>'P('+token(c)+' | prefix '+(r+1)+')')
  if(ids.length>1)put('loss',[ids.slice(1).map((i,r)=>-Math.log(prob[r][i]))],'CE',(_,c)=>[
    '−ln '+fmt(prob[c][ids[c+1]])+' for the observed next token '+token(ids[c+1])+'.',[ref('prob',c,ids[c+1]),ref('ids',0,c+1)]])
  return t
}
