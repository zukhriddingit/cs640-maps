import data from '../data/loom.json' with {type:'json'}
export {data}
export const seq=(n:number)=>Array.from({length:n},(_,i)=>i)
export const sum=(a:number[])=>a.reduce((u,v)=>u+v,0)
export const mean=(a:number[])=>sum(a)/a.length
export const product=(a:number[])=>a.reduce((u,v)=>u*v,1)
export const best=(a:number[])=>a.indexOf(Math.max(...a))
export const fmt=(v:number)=>v!==0&&Math.abs(v)<.0001?v.toExponential(2):String(+v.toPrecision(4))
export const initial=()=>({probe:0,t:12,width:4,length:3,lm:1,jump:.38,mono:0,stack:5,direction:3,langs:5,rect:0,toy:2,witness:0,order:2,prior:1})
export type Settings=ReturnType<typeof initial>
type Pair=[string[],string[]]
export const split=(pair:string[])=>pair.map(s=>s.split(' ')) as Pair
const corpus=data.pairs.map(split)
export const examples=data.probes.map(split)
const keys=(n:number)=>seq(n).map(i=>i+1)
const spans=(n:number)=>seq(n).flatMap(i=>keys(n-i).map(l=>[i,i+l]))
export function consistent(A:number[][],i:number,j:number,a:number,b:number){
  return A.some(([x])=>i<=x&&x<j)&&A.every(([x,y])=>(i<=x&&x<j)===(a<=y&&y<b))
}
export function extract([f,e]:Pair,A:number[][]){
  return spans(f.length).flatMap(([i,j])=>spans(e.length).filter(([u,v])=>consistent(A,i,j,u,v)).map(([u,v])=>[i,j,u,v]))
}
export function expectation(pair:Pair,d:number,t:number){
  const m=data.models[d],A=[...pair[d],'∅'],B=pair[1-d]
  const indices=A.map(w=>m.A.indexOf(w)),cols=B.map(w=>m.B.indexOf(w))
  const r=cols.map(j=>indices.map(i=>m.hist[t].T[i][j]))
  const q=r.map(row=>row.map(v=>v/sum(row)))
  const links=q.flatMap((row,y)=>{
    const x=best(row)
    return x===A.length-1?[]:[d?[y,x]:[x,y]]
  })
  return {A,B,indices,cols,r,q,links}
}
export function align(pair:Pair,t:number){
  const left=expectation(pair,0,t),right=expectation(pair,1,t)
  const code=([i,j]:number[])=>10*i+j
  const l=left.links.map(code),r=right.links.map(code)
  const s=new Set(l.filter(x=>r.includes(x)))
  const union=[...new Set([...l,...r])].sort((a,b)=>a-b)
  const row=(p:number)=>Math.floor(p/10),col=(p:number)=>p%10
  const free=(p:number)=>[row,col].map(f=>![...s].some(v=>f(v)===f(p)))
  let size
  do{
    size=s.size
    for(const p of union)if(free(p).every(Boolean)&&[...s].some(v=>Math.max(Math.abs(row(v)-row(p)),Math.abs(col(v)-col(p)))===1))s.add(p)
  }while(size!==s.size)
  for(const side of [l,r])for(const p of side.sort((a,b)=>a-b))if(free(p).some(Boolean))s.add(p)
  return {left,right,A:[...s].map(p=>[row(p),col(p)])}
}
export function train(t:number){
  const m=data.models[1],count=m.A.map(()=>m.B.map(()=>0))
  const table=new Map<string,Map<string,number[]>>()
  const traces=corpus.map((pair,index)=>{
    const a=align(pair,t),r=a.right
    r.q.forEach((row,j)=>row.forEach((v,i)=>count[r.indices[i]][r.cols[j]]+=v))
    const rects=extract(pair,a.A)
    for(const [i,j,u,v] of rects){
      const f=pair[0].slice(i,j).join(' '),e=pair[1].slice(u,v).join(' ')
      const bucket=table.get(f)??new Map<string,number[]>()
      bucket.set(e,[...bucket.get(e)??[],index]);table.set(f,bucket)
    }
    return {...a,rects}
  })
  return {table,traces,count,next:count.map(row=>row.map(v=>v/sum(row)))}
}
export type Learned=ReturnType<typeof train>
const counts=new Map<string,Map<string,number>>()
for(const line of data.english){
  const history=['‹','‹']
  for(const token of [...line.split(' '),'›']){
    for(const i of seq(3)){
      const k=history.slice(i).join(' '),freq=counts.get(k)??new Map()
      freq.set(token,(freq.get(token)??0)+1);counts.set(k,freq)
    }
    history.shift();history.push(token)
  }
}
const cache=new Map<string,ReturnType<typeof conditional>>()
function conditional(h:string[],token:string){
  const p:number[]=[],fractions:string[]=[]
  for(const i of seq(3)){
    const c=counts.get(h.slice(Math.max(0,h.length-i)).join(' '))
    const n=c?.get(token)??0,z=sum([...(c?.values()??[])])
    p.push(z?n/z:p.at(-1)!)
    fractions.push(z?n+'/'+z:'back off')
  }
  return {token,ctx:h.join(' '),p,fractions,value:.05*p[0]+.15*p[1]+.8*p[2]}
}
export function chain(prefix:string[],tokens:string[]){
  const h=prefix.slice(-2)
  return tokens.map(w=>{
    const k=h.join(' ')+'|'+w
    if(!cache.has(k))cache.set(k,conditional(h,w))
    const c=cache.get(k)!
    h.push(w);if(h.length>2)h.shift()
    return c
  })
}
export function options(f:string[],trained:Learned,length:number){
  return spans(f.length).flatMap(([a,b])=>{
    const fr=f.slice(a,b).join(' '),bucket=trained.table.get(fr)
    if(!bucket||b-a>length)return []
    const total=sum([...bucket.values()].map(v=>v.length))
    return [...bucket].map(([en,ids])=>({a,b,bits:(1<<b)-(1<<a),fr,en,ids,total,p:ids.length/total,tokens:en.split(' ')}))
  })
}
export type Hyp={score:number,mask:number,end:number,out:string[],rank:number,layer:number,prev?:Hyp,opt:number,tm:number,lm:number,dist:number,n:number}
export function search(f:string[],trained:Learned,s:Settings){
  const opts=options(f,trained,s.length)
  const stacks:Hyp[][]=seq(f.length+1).map(()=>[])
  stacks[0].push({score:0,out:[],mask:0,rank:0,layer:0,end:0,opt:-1,tm:0,lm:0,dist:0,n:0})
  for(const [i,layer] of stacks.entries()){
    layer.sort((a,b)=>b.score-a.score)
    for(const [rank,h] of layer.slice(0,s.width).entries()){
      h.rank=rank
      for(const [opt,o] of opts.entries()){
        if(o.bits&h.mask||s.mono&&o.a!==h.end)continue
        const mask=h.mask|o.bits,depth=i+o.b-o.a
        const events=chain(['‹','‹',...h.out],depth===f.length?[...o.tokens,'›']:o.tokens)
        const lm=h.lm+sum(events.map(x=>Math.log(x.value))),tm=h.tm+Math.log(o.p),dist=h.dist+Math.abs(o.a-h.end),n=h.n+1
        const score=h.score+Math.log(o.p)+(lm-h.lm)*s.lm-(dist-h.dist)*s.jump-.15
        stacks[depth].push({score,out:h.out.concat(o.tokens),mask,end:o.b,prev:h,opt,rank:-1,layer:depth,tm,lm,dist,n})
      }
    }
  }
  const route:Hyp[]=[]
  for(let h:Hyp|undefined=stacks.at(-1)![0];h;h=h.prev)route.unshift(h)
  return {opts,stacks,route,win:route.at(-1)!}
}
export function overlap(h:string[],r:string[],n:number){
  const grams=(s:string[])=>seq(Math.max(s.length-n+1,0)).map(i=>s.slice(i,i+n).join(' '))
  const a=grams(h),b=grams(r),bag=b.slice()
  const marks=a.map(x=>{const i=bag.indexOf(x);if(i<0)return 0;bag.splice(i,1);return 1})
  return {m:sum(marks),x:a.length,y:b.length,a,b,marks}
}
export function chrf(h:string,r:string,k=2){
  const a=[...h.replaceAll(' ','')],b=[...r.replaceAll(' ','')]
  const rows=keys(Math.min(k,a.length,b.length)).map(n=>overlap(a,b,n))
  const p=mean(rows.map(z=>z.m/z.x)),q=mean(rows.map(z=>z.m/z.y))
  return {p,q,rows,F:p*q?5*p*q/(4*p+q):0}
}
export function bleu(hyps:string[][]){
  const rows=keys(4).map(n=>{
    const records=hyps.map((h,i)=>overlap(h,examples[i][1],n))
    const m=sum(records.map(r=>r.m)),x=sum(records.map(r=>r.x)),y=sum(records.map(r=>r.y))
    return {records,m,x,y,p:x?m/x:0}
  })
  const bp=Math.exp(Math.min(0,1-rows[0].y/rows[0].x))
  return {rows,bp,score:bp*product(rows.map(r=>r.p))**.25}
}
export function compute(s:Settings,trained=train(s.t)){
  const runs=examples.map(([f])=>search(f,trained,s))
  const run=runs[s.probe],hyps=runs.map(x=>x.win.out),out=hyps[s.probe]
  const [f,e]=examples[s.probe],alignTest=align([f,e],s.t)
  const candidates=[...new Set(run.stacks[5].slice(0,s.width).map(h=>h.out.join(' ')))]
  const utility=candidates.map(x=>candidates.map(y=>chrf(x,y).F))
  return {trained,runs,run,hyps,out,f,e,alignTest,candidates,utility,bleu:bleu(hyps)}
}
export type Result=ReturnType<typeof compute>
