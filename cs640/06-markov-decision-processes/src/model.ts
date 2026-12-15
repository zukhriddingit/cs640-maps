// Pure numerics for the three-island MDP. No DOM. Checked against sim/mdp.py by sim/check.ts.
export const NAMES=['Beacon','Grove','Cinder']
export const ACTIONS=['drift','steer']
export type MDP={P:number[][][],R:number[][],gamma:number,pi:number[]}
export const DEFAULT_P=[
 [[.1,.7,.2],[.2,.3,.5],[.6,.2,.2]],
 [[.1,.1,.8],[.1,.8,.1],[.05,.9,.05]]
]
export const DEFAULT_R=[[1,5,-2],[2,3,-3]]
export const n=3
export function initialMDP():MDP{
 return {P:DEFAULT_P.map(a=>a.map(r=>[...r])),R:DEFAULT_R.map(r=>[...r]),gamma:.8,pi:[0,0,0]}
}

export function mulberry32(seed:number){
 let a=seed|0
 return ()=>{
  a=a+0x6D2B79F5|0
  let t=Math.imul(a^a>>>15,1|a)
  t=t+Math.imul(t^t>>>7,61|t)^t
  return ((t^t>>>14)>>>0)/4294967296
 }
}

/** Fixing a policy turns the MDP into a Markov reward process: P_pi and R_pi. */
export function induced(m:MDP,pi=m.pi){
 const P=pi.map((p,s)=>m.P[0][s].map((x,j)=>(1-p)*x+p*m.P[1][s][j]))
 const R=pi.map((p,s)=>(1-p)*m.R[0][s]+p*m.R[1][s])
 return {P,R}
}

/** Solve A x = b by Gaussian elimination with partial pivoting. */
export function linsolve(A:number[][],b:number[]){
 const k=b.length,M=A.map((r,i)=>[...r,b[i]])
 for(let c=0;c<k;c++){
  let p=c
  for(let r=c+1;r<k;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r
  if(Math.abs(M[p][c])<1e-12)return undefined
  ;[M[c],M[p]]=[M[p],M[c]]
  for(let r=0;r<k;r++)if(r!==c){
   const f=M[r][c]/M[c][c]
   for(let j=c;j<=k;j++)M[r][j]-=f*M[c][j]
  }
 }
 return M.map((r,i)=>r[k]/r[i])
}
/** v = (I - gamma P)^{-1} R (slide 22). Undefined when the inverse does not exist (gamma = 1 with a loop). */
export function evaluate(P:number[][],R:number[],g:number){
 return linsolve(P.map((r,i)=>r.map((x,j)=>(i===j?1:0)-g*x)),R)
}
export function iMinusGammaP(P:number[][],g:number){return P.map((r,i)=>r.map((x,j)=>(i===j?1:0)-g*x))}

/** mass[k] = e_s P^k and the partial sums of the discounted expected reward (the wake of island s). */
export function wake(P:number[][],R:number[],g:number,s:number,K=16){
 let mu:number[]=P.map((_,j)=>j===s?1:0)
 const mass:number[][]=[],partial:number[]=[],step:number[]=[]
 let acc=0
 for(let k=0;k<K;k++){
  mass.push(mu)
  const e=mu.reduce((t,x,j)=>t+x*R[j],0)
  step.push(g**k*e);acc+=g**k*e;partial.push(acc)
  mu=P.map((_,j)=>mu.reduce((t,x,i)=>t+x*P[i][j],0))
 }
 return {mass,partial,step,next:mu}
}

export function horizon(g:number,rmax:number){
 if(g>=1)return 300
 return Math.min(300,Math.max(1,Math.ceil(Math.log(.01*(1-g)/Math.max(rmax,1e-9))/Math.log(g))))
}
function cumulative(P:number[][][]){
 return P.map(a=>a.map(row=>{let c=0;return row.map(x=>c+=x)}))
}
/** Monte Carlo evaluation (slide 19): sample voyages from each island and average the discounted returns. */
export function monteCarlo(m:MDP,episodes:number,seed:number){
 const rnd=mulberry32(seed),cum=cumulative(m.P)
 const H=horizon(m.gamma,Math.max(...m.R.flat().map(Math.abs)))
 const returns:number[][]=[]
 const first:{states:number[],actions:number[],rewards:number[]}[]=[]
 for(let s=0;s<n;s++){
  const rets:number[]=[]
  for(let e=0;e<episodes;e++){
   let st=s,G=0,d=1
   const log=e===0?{states:[s],actions:[] as number[],rewards:[] as number[]}:undefined
   for(let k=0;k<H;k++){
    const a=rnd()>=m.pi[st]?0:1
    G+=d*m.R[a][st]
    const u=rnd()
    let nxt=n-1
    for(let j=0;j<n;j++)if(u<cum[a][st][j]){nxt=j;break}
    if(log){log.actions.push(a);log.rewards.push(m.R[a][st]);log.states.push(nxt)}
    st=nxt;d*=m.gamma
   }
   if(log)first.push(log)
   rets.push(G)
  }
  returns.push(rets)
 }
 const stats=returns.map(r=>{
  const mean=r.reduce((a,b)=>a+b,0)/r.length
  const sd=Math.sqrt(r.reduce((a,b)=>a+(b-mean)**2,0)/r.length)
  return {mean,sd}
 })
 return {returns,H,stats,first}
}
export function runningMean(r:number[]){
 let t=0
 return r.map((x,i)=>(t+=x)/(i+1))
}
export function checkpoints(N:number,count=60){
 return Array.from({length:count},(_,i)=>Math.max(1,Math.min(N,Math.round(N**(i/(count-1))))))
}

/** Is the next island independent of the one before? Counts prev2, prev, cur, next along one long run. */
export function history(P:number[][],momentum:number,steps:number,seed:number,target=1){
 const rnd=mulberry32(seed)
 const cum=P.map(row=>{let c=0;return row.map(x=>c+=x)})
 const cnt=new Float64Array(n**4)
 let p2=-1,p1=-1,cur=0
 for(let t=0;t<steps;t++){
  const u=rnd()
  let nxt=n-1
  if(p1>=0&&u<momentum)nxt=((2*cur-p1)%n+n)%n
  else{const w=rnd();for(let j=0;j<n;j++)if(w<cum[cur][j]){nxt=j;break}}
  if(p2>=0)cnt[((p2*n+p1)*n+cur)*n+nxt]++
  p2=p1;p1=cur;cur=nxt
 }
 const single=Array.from({length:n},(_,prev)=>Array.from({length:n},(_,nx)=>{
  let t=0;for(let q=0;q<n;q++)t+=cnt[((q*n+prev)*n+target)*n+nx];return t}))
 const pair=Array.from({length:n},(_,q)=>Array.from({length:n},(_,nx)=>cnt[((q*n+0)*n+target)*n+nx]))
 return {single,pair}
}

/** G_t = R_{t+1} + gamma G_{t+1}, worked backwards from G_T = 0 (S&B 3.9). */
export function returnsOf(rewards:number[],g:number){
 const G=new Array(rewards.length+1).fill(0)
 for(let t=rewards.length-1;t>=0;t--)G[t]=rewards[t]+g*G[t+1]
 return G
}

/** q(s,a) = R^a_s + gamma sum_j p^a_sj v(j)  (S&B 3.17 with the slides' notation). */
export function qFrom(m:MDP,v:number[]){
 return m.R.map((r,a)=>r.map((x,s)=>x+m.gamma*m.P[a][s].reduce((t,p,j)=>t+p*v[j],0)))
}
export const POLICIES=['DDD','DDS','DSD','DSS','SDD','SDS','SSD','SSS']
/** Every deterministic policy, its values, and the optimum (slide 29: v* = max over choices). */
export function league(m:MDP){
 const rows=POLICIES.map(code=>{
  const pi=[...code].map(c=>c==='S'?1:0)
  const {P,R}=induced(m,pi)
  return {code,v:evaluate(P,R,m.gamma)}
 })
 const ok=rows.every(r=>r.v)
 if(!ok)return undefined
 const vstar=Array.from({length:n},(_,s)=>Math.max(...rows.map(r=>r.v![s])))
 const best=rows.filter(r=>r.v!.every((x,s)=>Math.abs(x-vstar[s])<1e-9)).map(r=>r.code)
 const qstar=qFrom(m,vstar)
 return {rows:rows as {code:string,v:number[]}[],vstar,best,qstar}
}

export type Robot={alpha:number,beta:number,rs:number,rw:number,gamma:number}
export const ROBOT_KEYS=['hs','hw','ls','lw','lre'] as const
/** Recycling robot (S&B Ex. 3.3, 3.9). Transitions and expected rewards per action node. */
export function robotModel(r:Robot){
 return {
  hs:{from:0,p:[r.alpha,1-r.alpha],rew:[r.rs,r.rs],mean:r.rs},
  hw:{from:0,p:[1,0],rew:[r.rw,0],mean:r.rw},
  ls:{from:1,p:[1-r.beta,r.beta],rew:[-3,r.rs],mean:r.beta*r.rs-3*(1-r.beta)},
  lw:{from:1,p:[0,1],rew:[0,r.rw],mean:r.rw},
  lre:{from:1,p:[1,0],rew:[0,0],mean:0}
 }
}
export function robotSolve(r:Robot){
 const T=robotModel(r)
 let best=[-Infinity,-Infinity]
 for(const h of ['hs','hw'] as const)for(const l of ['ls','lw','lre'] as const){
  const v=evaluate([T[h].p,T[l].p],[T[h].mean,T[l].mean],r.gamma)
  if(v)best=best.map((b,i)=>Math.max(b,v[i]))
 }
 const q=Object.fromEntries(ROBOT_KEYS.map(k=>[k,T[k].mean+r.gamma*(T[k].p[0]*best[0]+T[k].p[1]*best[1])])) as Record<typeof ROBOT_KEYS[number],number>
 return {v:best,q,T}
}

export const fmt=(x:number,d=2)=>{
 if(!Number.isFinite(x))return x>0?'∞':'−∞'
 const s=(Math.abs(x)<5e-13?0:x).toFixed(d)
 return s.startsWith('-')?'−'+s.slice(1):s
}
export const sum=(a:number[])=>a.reduce((x,y)=>x+y,0)
