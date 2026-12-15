// Live bandit laboratory. Pure numerics, no DOM: tested against sim/bandits.py by sim/check.mjs.
export type Strategy='greedy'|'eps'|'ucb'|'optimistic'|'gradient'
export const strategyNames:Record<Strategy,string>={greedy:'Greedy',eps:'ε-greedy',ucb:'UCB1',optimistic:'Optimistic greedy',gradient:'Gradient bandit'}
export interface Config{
  means:number[]          // true values q*(a) for "your arms"
  testbed:boolean         // SB 10-armed testbed: each agent draws its own q* ~ N(0,1), rewards N(q*,1)
  strategy:Strategy
  eps:number              // ε for ε-greedy
  c:number                // UCB multiplier; √2 is UCB1
  q1:number               // initial estimate for optimistic greedy
  alpha:number            // 0 means sample average 1/n; otherwise constant step size
  baseline:boolean        // gradient bandit baseline on/off
  drift:number            // random-walk sd per step (nonstationary), 0 = stationary
  sweep:boolean           // try every arm once before anything else (the slides' greedy)
}
export const defaults:Config={means:[.42,.55,.36,.7,.5],testbed:false,strategy:'eps',eps:.1,c:Math.SQRT2,q1:5,
  alpha:0,baseline:true,drift:0,sweep:true}

export function rng(seed:number){
  let a=seed>>>0
  const u=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}
  let spare:number|undefined
  const normal=()=>{
    if(spare!==undefined){const s=spare;spare=undefined;return s}
    let x=0,y=0,r=0
    do{x=2*u()-1;y=2*u()-1;r=x*x+y*y}while(r===0||r>=1)
    const f=Math.sqrt(-2*Math.log(r)/r);spare=y*f;return x*f
  }
  return {u,normal}
}
export type Rng=ReturnType<typeof rng>

/** Arm choice. Returns the arm, whether it came from the random branch, and the scores used. */
export function choose(cfg:Config,Q:ArrayLike<number>,N:ArrayLike<number>,H:ArrayLike<number>,n:number,r:Rng,k:number){
  const untried:number[]=[]
  for(let a=0;a<k;a++)if(N[a]===0)untried.push(a)
  const scores=new Array<number>(k)
  if(cfg.strategy==='gradient'){
    const p=softmax(H,k)
    let x=r.u(),a=0
    for(;a<k-1;a++){x-=p[a];if(x<0)break}
    return {arm:a,explored:false,scores:p,kind:'probability' as const}
  }
  if(cfg.strategy==='ucb'){
    for(let a=0;a<k;a++)scores[a]=N[a]?Q[a]+cfg.c*Math.sqrt(Math.log(Math.max(n,1))/N[a]):Infinity
    if(untried.length)return {arm:untried[0],explored:false,scores,kind:'bound' as const}
    return {arm:argmax(scores,r),explored:false,scores,kind:'bound' as const}
  }
  for(let a=0;a<k;a++)scores[a]=Q[a]
  if(cfg.sweep&&cfg.strategy!=='optimistic'&&untried.length)return {arm:untried[0],explored:false,scores,kind:'estimate' as const}
  if(cfg.strategy==='eps'&&r.u()<cfg.eps)return {arm:Math.floor(r.u()*k),explored:true,scores,kind:'estimate' as const}
  return {arm:argmax(scores,r),explored:false,scores,kind:'estimate' as const}
}
export function argmax(x:ArrayLike<number>,r?:Rng){
  let best=-Infinity,ties=0,arm=0
  for(let a=0;a<x.length;a++){
    if(x[a]>best){best=x[a];arm=a;ties=1}
    else if(x[a]===best){ties++;if(r&&r.u()*ties<1)arm=a}
  }
  return arm
}
export function softmax(H:ArrayLike<number>,k:number){
  let m=-Infinity
  for(let a=0;a<k;a++)m=Math.max(m,H[a])
  const e=Array.from({length:k},(_,a)=>Math.exp(H[a]-m)),z=e.reduce((s,v)=>s+v,0)
  return e.map(v=>v/z)
}
export function sample(mean:number,testbed:boolean,r:Rng){
  return testbed?mean+r.normal():(r.u()<mean?1:0)
}

/** One visible agent, stepped by hand. Keeps every update so the panel can show the arithmetic. */
export class Agent{
  Q:number[];N:number[];H:number[];rbar=0;n=0;r:Rng;means:number[];history:Pull[]=[];cfg:Config
  constructor(cfg:Config,seed=7){
    this.cfg=cfg
    this.r=rng(seed)
    const k=cfg.testbed?10:cfg.means.length
    this.means=cfg.testbed?Array.from({length:k},()=>this.r.normal()):cfg.means.slice()
    const q1=cfg.strategy==='optimistic'?cfg.q1:0
    this.Q=Array(k).fill(q1);this.N=Array(k).fill(0);this.H=Array(k).fill(0)
  }
  get k(){return this.Q.length}
  pull(forced?:number):Pull{
    const {cfg,r}=this,k=this.k
    const pick=choose(cfg,this.Q,this.N,this.H,this.n,r,k)
    const arm=forced??pick.arm
    const reward=sample(this.means[arm],cfg.testbed,r)
    const before=this.Q[arm],nBefore=this.N[arm]
    this.n++;this.N[arm]++
    const step=cfg.strategy==='optimistic'?(cfg.alpha||.1):cfg.alpha||1/this.N[arm]
    const probs=cfg.strategy==='gradient'?softmax(this.H,k):[]
    const base=this.n===1?reward:this.rbar
    if(cfg.strategy==='gradient'){
      const b=cfg.baseline?base:0
      for(let a=0;a<k;a++)this.H[a]+=(cfg.alpha||.1)*(reward-b)*((a===arm?1:0)-probs[a])
    }
    this.Q[arm]=before+step*(reward-before)
    this.rbar+=(reward-this.rbar)/this.n
    if(cfg.drift)for(let a=0;a<k;a++)this.means[a]=cfg.testbed?this.means[a]+cfg.drift*r.normal():clamp(this.means[a]+cfg.drift*r.normal())
    const p:Pull={t:this.n,arm,reward,explored:pick.explored&&forced===undefined,scores:pick.scores,kind:pick.kind,before,after:this.Q[arm],
      nBefore,step,baseline:base,probs,forced:forced!==undefined}
    this.history.push(p)
    return p
  }
  bonus(a:number){return this.N[a]?this.cfg.c*Math.sqrt(Math.log(Math.max(this.n,1))/this.N[a]):Infinity}
}
export type Pull={t:number,arm:number,reward:number,explored:boolean,scores:number[],kind:'estimate'|'bound'|'probability',
  before:number,after:number,nBefore:number,step:number,baseline:number,probs:number[],forced:boolean}
const clamp=(v:number)=>Math.min(1,Math.max(0,v))

/** Thousands of independent agents run in lockstep. Call advance() repeatedly to watch the curves build. */
export class Ensemble{
  M:number;T:number;k:number;t=0
  Q:Float64Array;N:Float64Array;H:Float64Array;mu:Float64Array;rbar:Float64Array
  reward:Float64Array;optimal:Float64Array;regret:Float64Array;picks:Float64Array
  r:Rng;cfg:Config
  constructor(cfg:Config,M=2000,T=1000,seed=11){
    this.cfg=cfg;this.M=M;this.T=T;this.k=cfg.testbed?10:cfg.means.length
    const k=this.k
    this.r=rng(seed)
    this.Q=new Float64Array(M*k).fill(cfg.strategy==='optimistic'?cfg.q1:0)
    this.N=new Float64Array(M*k);this.H=new Float64Array(M*k);this.rbar=new Float64Array(M)
    this.mu=new Float64Array(M*k)
    for(let m=0;m<M;m++)for(let a=0;a<k;a++)this.mu[m*k+a]=cfg.testbed?this.r.normal():cfg.means[a]
    this.reward=new Float64Array(T);this.optimal=new Float64Array(T);this.regret=new Float64Array(T);this.picks=new Float64Array(k)
  }
  get done(){return this.t>=this.T}
  advance(steps:number){
    const {M,k,cfg,r}=this
    const Q=new Float64Array(k),N=new Float64Array(k),H=new Float64Array(k)
    for(let s=0;s<steps&&this.t<this.T;s++,this.t++){
      let sumR=0,sumOpt=0,sumGap=0
      for(let m=0;m<M;m++){
        const o=m*k
        let best=-Infinity
        for(let a=0;a<k;a++){Q[a]=this.Q[o+a];N[a]=this.N[o+a];H[a]=this.H[o+a];best=Math.max(best,this.mu[o+a])}
        const {arm}=choose(cfg,Q,N,H,this.t,r,k)
        const mean=this.mu[o+arm]
        const reward=sample(mean,cfg.testbed,r)
        const n=++this.N[o+arm]
        const step=cfg.strategy==='optimistic'?(cfg.alpha||.1):cfg.alpha||1/n
        this.Q[o+arm]+=step*(reward-this.Q[o+arm])
        if(cfg.strategy==='gradient'){
          const p=softmax(H,k),b=cfg.baseline?(this.t===0?reward:this.rbar[m]):0
          for(let a=0;a<k;a++)this.H[o+a]+=(cfg.alpha||.1)*(reward-b)*((a===arm?1:0)-p[a])
        }
        this.rbar[m]+=(reward-this.rbar[m])/(this.t+1)
        sumR+=reward;sumGap+=best-mean;if(mean===best)sumOpt++
        if(!cfg.testbed&&!cfg.drift)this.picks[arm]++
        if(cfg.drift)for(let a=0;a<k;a++)this.mu[o+a]=cfg.testbed?this.mu[o+a]+cfg.drift*r.normal():clamp(this.mu[o+a]+cfg.drift*r.normal())
      }
      this.reward[this.t]=sumR/M;this.optimal[this.t]=sumOpt/M
      this.regret[this.t]=(this.t?this.regret[this.t-1]:0)+sumGap/M
    }
  }
}

/** Gaps, the ε-greedy linear rate and the UCB1 upper bound of slide 24, for fixed arm means. */
export function theory(means:number[]){
  const best=Math.max(...means),gaps=means.map(m=>best-m)
  const meanGap=gaps.reduce((s,g)=>s+g,0)/means.length
  const ucbBound=(n:number)=>8*gaps.filter(g=>g>0).reduce((s,g)=>s+Math.log(Math.max(n,1))/g,0)+(1+Math.PI**2/3)*gaps.reduce((s,g)=>s+g,0)
  const ucbFree=(T:number)=>Math.sqrt(means.length*T*Math.log(Math.max(T,2)))
  return {best,gaps,meanGap,ucbBound,ucbFree}
}
