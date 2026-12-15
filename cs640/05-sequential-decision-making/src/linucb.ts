// LinUCB on the lecture's dessert example (slides 29-32). Ridge regression on the rows actually served.
import {rng} from './bandit.ts'
export const FRUIT=['apple','peach'],PREP=['crisp','strudel','pie']
export const DESSERTS=FRUIT.flatMap((f,i)=>PREP.map((p,j)=>({name:f+' '+p,fruit:i,prep:j,index:i*3+j})))
// The four desserts on the menu in slide 31; peach crisp is the held-out test of slide 32; peach strudel is never offered.
export const MENU=['apple crisp','apple strudel','apple pie','peach pie'].map(n=>DESSERTS.findIndex(d=>d.name===n))
export const TEST=DESSERTS.findIndex(d=>d.name==='peach crisp')
export const FEATURES=['apple','peach','crisp','strudel','pie']
/** Illustrative true coefficients (not from the slides): chance a diner is happy with a dessert. */
export const THETA=[.30,.45,.35,.15,.25]
export const features=(i:number)=>{const d=DESSERTS[i],z=[0,0,0,0,0];z[d.fruit]=1;z[2+d.prep]=1;return z}
export const truth=(i:number)=>features(i).reduce((s,v,j)=>s+v*THETA[j],0)
export const alphaOf=(delta:number)=>1+Math.sqrt(Math.log(2/delta)/2)

export function invert(A:number[][]){
  const n=A.length,M=A.map((r,i)=>[...r,...Array.from({length:n},(_,j)=>+(i===j))])
  for(let c=0;c<n;c++){
    let p=c
    for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r
    ;[M[c],M[p]]=[M[p],M[c]]
    const d=M[c][c]
    for(let j=0;j<2*n;j++)M[c][j]/=d
    for(let r=0;r<n;r++)if(r!==c){const f=M[r][c];for(let j=0;j<2*n;j++)M[r][j]-=f*M[c][j]}
  }
  return M.map(r=>r.slice(n))
}
const dot=(a:number[],b:number[])=>a.reduce((s,v,i)=>s+v*b[i],0)
const mul=(A:number[][],x:number[])=>A.map(r=>dot(r,x))

export type Round={t:number,choice:number,reward:number,bounds:number[],estimates:number[],widths:number[]}
/** Fit on (D, y) and score every dessert: bound = zᵀθ̂ + α·√(zᵀ(DᵀD+I)⁻¹z). */
export function score(D:number[][],y:number[],alpha:number){
  const d=5,A=Array.from({length:d},(_,i)=>Array.from({length:d},(_,j)=>+(i===j)))
  const b=Array(d).fill(0)
  D.forEach((z,r)=>{for(let i=0;i<d;i++){b[i]+=z[i]*y[r];for(let j=0;j<d;j++)A[i][j]+=z[i]*z[j]}})
  const Ainv=invert(A),theta=mul(Ainv,b)
  const est=DESSERTS.map((_,i)=>dot(features(i),theta))
  const wid=DESSERTS.map((_,i)=>{const z=features(i);return alpha*Math.sqrt(Math.max(0,dot(z,mul(Ainv,z))))})
  return {theta,est,wid,bound:est.map((e,i)=>e+wid[i])}
}
/** A full run. deterministic=true replaces each Bernoulli draw by its mean (used to test against Python). */
export function linucb(rounds:number,delta:number,seed=3,deterministic=false){
  const r=rng(seed),alpha=alphaOf(delta)
  const D:number[][]=[],y:number[]=[],log:Round[]=[]
  const counts=Array(DESSERTS.length).fill(0)
  for(let t=0;t<rounds;t++){
    const s=score(D,y,alpha)
    let choice=MENU[0]
    for(const i of MENU)if(s.bound[i]>s.bound[choice]+1e-12)choice=i
    const p=truth(choice),reward=deterministic?p:+(r.u()<p)
    log.push({t,choice,reward,bounds:s.bound,estimates:s.est,widths:s.wid})
    D.push(features(choice));y.push(reward);counts[choice]++
  }
  return {log,alpha,counts,final:score(D,y,alpha)}
}
