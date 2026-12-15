// Every number on the table is computed here, live, from the equations of Sutton & Barto ch. 13.
// Pure functions only: the scene and the checks import them.

// ------------------------------------------------------------------ random numbers
export function rng(seed:number){
  let a=seed>>>0||1
  const next=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}
  let spare:number|undefined
  const normal=()=>{
    if(spare!==undefined){const s=spare;spare=undefined;return s}
    let u=0,v=0;while(u<1e-12)u=next();v=next()
    const r=Math.sqrt(-2*Math.log(u));spare=r*Math.sin(2*Math.PI*v);return r*Math.cos(2*Math.PI*v)
  }
  return {next,normal}
}
export type Rng=ReturnType<typeof rng>
export const sig=(u:number)=>1/(1+Math.exp(-u))
export const logit=(p:number)=>Math.log(p/(1-p))

// ------------------------------------------------------------------ Example 13.1, the short corridor
// Cells 0 (start S), 1 (actions switched), 2, and the goal 3. Reward −1 per step, γ = 1.
// Features x(s,right) = [1,0], x(s,left) = [0,1] in every cell, so θ = (θR, θL) and Pr(right) = σ(θR − θL).
export const CELLS=['S','2','3','G']
export function move(s:number,right:boolean){return Math.max(0,s+(right?1:-1)*(s===1?-1:1))}
/** Mean return from S: J(p) = −(4 − 2p) / (p(1 − p)) (Exercise 13.1). */
export const Jp=(p:number)=>-(4-2*p)/(p*(1-p))
export const P_BEST=2-Math.SQRT2
export const J_BEST=Jp(P_BEST)
export type Exact={p:number,J:number,eta:number[],v:number[],q:number[][]}
/** Solve the corridor exactly: expected visits η(s) per episode, v_π(s) and q_π(s,a) (a: 0 left, 1 right). */
export function exact(p:number):Exact{
  // v satisfies v0 = −1 + (1−p)v0 + p v1, v1 = −1 + p v0 + (1−p) v2, v2 = −1 + (1−p) v1
  const solve3=(A:number[][],b:number[])=>{
    const M=A.map((r,i)=>[...r,b[i]])
    for(let c=0;c<3;c++){
      let k=c;for(let r=c+1;r<3;r++)if(Math.abs(M[r][c])>Math.abs(M[k][c]))k=r
      ;[M[c],M[k]]=[M[k],M[c]]
      for(let r=0;r<3;r++)if(r!==c){const f=M[r][c]/M[c][c];for(let j=c;j<4;j++)M[r][j]-=f*M[c][j]}
    }
    return M.map((r,i)=>r[3]/M[i][i])
  }
  const T=[[0,0,0],[0,0,0],[0,0,0]]
  for(let s=0;s<3;s++)for(const [a,pa] of [[1,p],[0,1-p]] as const){const n=move(s,a===1);if(n<3)T[s][n]+=pa}
  const I=(i:number,j:number)=>i===j?1:0
  const v=solve3(T.map((r,i)=>r.map((x,j)=>I(i,j)-x)),[-1,-1,-1])
  const eta=solve3([0,1,2].map(i=>[0,1,2].map(j=>I(i,j)-T[j][i])),[1,0,0])
  const q=[0,1,2].map(s=>[0,1].map(a=>{const n=move(s,a===1);return -1+(n<3?v[n]:0)}))
  return {p,J:v[0],eta,v,q}
}
/** The policy gradient theorem in u = θR − θL: Σ_s η(s) Σ_a q(s,a) ∂π(a|s)/∂u, per state and in total. */
export function theorem(p:number){
  const e=exact(p),d=p*(1-p)
  const per=e.eta.map((h,s)=>h*(e.q[s][1]*d-e.q[s][0]*d))
  return {per,grad:per.reduce((a,b)=>a+b,0),length:e.eta.reduce((a,b)=>a+b,0),e}
}
/** dJ/du by calculus, to check the theorem. */
export const dJdu=(p:number)=>{const h=1e-6;return (Jp(p+h)-Jp(p-h))/(2*h)*p*(1-p)}

export type Step={s:number,a:number,n:number}
export function episode(p:number,r:Rng,cap=3000):Step[]{
  const out:Step[]=[];let s=0
  while(s<3&&out.length<cap){const a=r.next()<p?1:0,n=move(s,a===1);out.push({s,a,n});s=n}
  return out
}

/** Single-episode gradient estimates at fixed p, in u: REINFORCE, with a constant baseline b,
 *  one-step actor–critic with the true v_π (sighted critic) and with one shared number b (blind critic). */
export function estimates(p:number,N:number,b:number,seed=640){
  const r=rng(seed),e=exact(p)
  const out={reinforce:new Float64Array(N),baseline:new Float64Array(N),critic:new Float64Array(N),blind:new Float64Array(N),length:new Float64Array(N)}
  for(let i=0;i<N;i++){
    const tr=episode(p,r),T=tr.length
    let g0=0,g1=0,g2=0,g3=0
    for(let t=0;t<T;t++){
      const {s,a,n}=tr[t],G=-(T-t),el=a-p
      g0+=G*el;g1+=(G-b)*el
      g2+=(-1+(n<3?e.v[n]:0)-e.v[s])*el
      g3+=(-1+(n<3?b:0)-b)*el
    }
    out.reinforce[i]=g0;out.baseline[i]=g1;out.critic[i]=g2;out.blind[i]=g3;out.length[i]=T
  }
  return out
}
export function stats(x:ArrayLike<number>){
  let m=0;for(let i=0;i<x.length;i++)m+=x[i];m/=x.length
  let v=0;for(let i=0;i<x.length;i++)v+=(x[i]-m)**2
  return {mean:m,sd:Math.sqrt(v/x.length)}
}

// ------------------------------------------------------------------ learning runs (Figures 13.1 and 13.2)
export type Method='r12'|'r13'|'r14'|'base'|'ac'|'acBlind'
export const METHODS:{id:Method,name:string,short:string,alpha:number,alphaW:number,note:string}[]=[
  {id:'r13',name:'REINFORCE · α = 2⁻¹³',short:'REINFORCE',alpha:2**-13,alphaW:0,note:'Figure 13.1 and 13.2 comparator'},
  {id:'r12',name:'REINFORCE · α = 2⁻¹²',short:'α 2⁻¹²',alpha:2**-12,alphaW:0,note:'Figure 13.1'},
  {id:'r14',name:'REINFORCE · α = 2⁻¹⁴',short:'α 2⁻¹⁴',alpha:2**-14,alphaW:0,note:'Figure 13.1'},
  {id:'base',name:'REINFORCE with baseline · αθ = 2⁻⁹, αw = 2⁻⁶',short:'baseline',alpha:2**-9,alphaW:2**-6,note:'Figure 13.2, v̂(s,w) = w'},
  {id:'ac',name:'One-step actor–critic · critic sees the cell',short:'actor–critic',alpha:2**-9,alphaW:2**-6,note:'our run: v̂(s,w) = w_s'},
  {id:'acBlind',name:'One-step actor–critic · critic blind like the actor',short:'blind critic',alpha:2**-9,alphaW:2**-6,note:'our run: v̂(s,w) = w'},
]
export const U0=-Math.log(19)      // θ = (0, ln 19): Pr(right) = .05, where ε-greedy-left sits
export const UMAX=6                // u is kept in [−6, 6] so a diverging run stays finite (episodes capped at 3000 steps)
export const RUNS=100,EPISODES=1000
/** RUNS × EPISODES values of u = θR − θL at the start of each episode. */
export function learn(method:Method,seed=7,runs=RUNS,episodes=EPISODES){
  const m=METHODS.find(x=>x.id===method)!
  const r=rng(seed*7919+method.length*101+method.charCodeAt(1))
  const out=new Float64Array(runs*episodes)
  const tr:number[]=[]
  const clamp=(u:number)=>Math.max(-UMAX,Math.min(UMAX,u))
  for(let k=0;k<runs;k++){
    let u=U0,w=0;const wv=[0,0,0]
    for(let ep=0;ep<episodes;ep++){
      out[k*episodes+ep]=u
      let s=0;tr.length=0
      while(s<3&&tr.length<3000){
        const p=sig(u),a=r.next()<p?1:0,n=move(s,a===1)
        if(method==='ac'||method==='acBlind'){
          const vs=method==='ac'?wv[s]:w,vn=n===3?0:(method==='ac'?wv[n]:w),d=-1+vn-vs
          if(method==='ac')wv[s]+=m.alphaW*d;else w+=m.alphaW*d
          u=clamp(u+2*m.alpha*d*(a-p))
        }
        tr.push(a);s=n
      }
      if(method!=='ac'&&method!=='acBlind'){
        const T=tr.length
        for(let t=0;t<T;t++){
          const p=sig(u),d=-(T-t)-(method==='base'?w:0)
          if(method==='base')w+=m.alphaW*d
          u=clamp(u+2*m.alpha*d*(tr[t]-p))
        }
      }
    }
  }
  return out
}
/** Mean over runs of J at each episode (the learning curve). */
export function curve(us:Float64Array,runs=RUNS,episodes=EPISODES){
  const c=new Float64Array(episodes)
  for(let e=0;e<episodes;e++){let m=0;for(let k=0;k<runs;k++)m+=Jp(sig(us[k*episodes+e]));c[e]=m/runs}
  return c
}

// ------------------------------------------------------------------ one REINFORCE update by hand (the workbench)
export type Workbench={theta:[number,number]}
export function softmax(h:number[]){const m=Math.max(...h),e=h.map(x=>Math.exp(x-m)),z=e.reduce((a,b)=>a+b,0);return e.map(x=>x/z)}
/** ∇ ln π(a|s,θ) = x(s,a) − Σ_b π(b|s) x(s,b) for one-hot action features (eq. 13.9). */
export function eligibility(theta:[number,number],a:number):[number,number]{
  const p=softmax(theta)[0]   // index 0 = right, 1 = left
  return a===1?[1-p,-(1-p)]:[-p,p]
}
export type Row={t:number,s:number,a:number,G:number,p:number,el:[number,number],inc:[number,number]}
/** The rows of the boxed REINFORCE loop for one episode, applied in order as in the pseudocode (γ = 1). */
export function reinforceRows(theta:[number,number],tr:Step[],alpha:number){
  const th:[number,number]=[theta[0],theta[1]],T=tr.length,rows:Row[]=[]
  for(let t=0;t<T;t++){
    const p=softmax(th)[0],a=tr[t].a,el=eligibility(th,a),G=-(T-t)
    const inc:[number,number]=[alpha*G*el[0],alpha*G*el[1]]
    rows.push({t,s:tr[t].s,a,G,p,el,inc})
    th[0]+=inc[0];th[1]+=inc[1]
  }
  return {rows,after:th}
}

// ------------------------------------------------------------------ Gaussian policy for a real-valued action (§13.7)
export const A_STAR=1.5,WIDTH=.6
/** One-step task: reward r(a) = exp(−(a − a*)² / (2·0.6²)); J(μ,σ) = E[r] in closed form. */
export const reward=(a:number)=>Math.exp(-((a-A_STAR)**2)/(2*WIDTH*WIDTH))
export function JG(mu:number,sigma:number){
  const s2=WIDTH*WIDTH+sigma*sigma
  return WIDTH/Math.sqrt(s2)*Math.exp(-((mu-A_STAR)**2)/(2*s2))
}
export const density=(a:number,mu:number,sigma:number)=>Math.exp(-((a-mu)**2)/(2*sigma*sigma))/(sigma*Math.sqrt(2*Math.PI))
export type GaussMode='exp'|'direct'
export type GaussPoint={mu:number,ts:number,sigma:number,a:number,r:number,ok:boolean}
/** REINFORCE with a running-average baseline on the one-step task. θ = (θμ, θσ); σ = exp(θσ), or σ = θσ when 'direct'. */
export function gaussRun(mu0:number,ts0:number,mode:GaussMode,steps:number,alpha:number,seed=13){
  const r=rng(seed),path:GaussPoint[]=[]
  let mu=mu0,ts=ts0,base=0
  for(let i=0;i<steps;i++){
    const sigma=mode==='exp'?Math.exp(ts):ts
    if(!(sigma>0)||!isFinite(mu)){path.push({mu,ts,sigma,a:NaN,r:NaN,ok:false});break}
    const a=mu+sigma*r.normal(),rw=reward(a),d=rw-base
    path.push({mu,ts,sigma,a,r:rw,ok:true})
    base+=.1*(rw-base)
    const gmu=(a-mu)/(sigma*sigma)
    const gs=mode==='exp'?((a-mu)**2/(sigma*sigma)-1):((a-mu)**2/(sigma**3)-1/sigma)
    mu+=alpha*d*gmu;ts+=alpha*d*gs
  }
  return path
}

// ------------------------------------------------------------------ maximization bias and double estimation (slides 33–34)
/** K actions, all with true value 0; each estimate is the mean of n unit-noise samples. */
export function maxBias(K:number,n:number,trials:number,seed=33){
  const r=rng(seed),single=new Float64Array(trials),double=new Float64Array(trials)
  const A=new Float64Array(K),B=new Float64Array(K)
  for(let t=0;t<trials;t++){
    for(let k=0;k<K;k++){let a=0,b=0;for(let j=0;j<n;j++){a+=r.normal();b+=r.normal()}A[k]=a/n;B[k]=b/n}
    let best=0;for(let k=1;k<K;k++)if(A[k]>A[best])best=k
    single[t]=A[best];double[t]=B[best]
  }
  return {single,double}
}

// ------------------------------------------------------------------ a tiny DQN on the corridor when Q can see the cell (slides 31–32)
// Q(s,a|θ) is linear in one-hot (cell, action) features: six weights. Replay memory D filled by a uniformly
// random behaviour policy; minibatches drawn uniformly U(D); target y = r + max_a' Q(s',a'|θ⁻), θ⁻ copied every C updates.
export const Q_STAR=[[-4,-3],[-2,-4],[-3,-1]]
export type Transition={s:number,a:number,r:number,n:number}
export function dqn(updates=400,seed=31,size=180,batch=16,C=40,alpha=.1){
  const r=rng(seed),D:Transition[]=[]
  while(D.length<size){let s=0;while(s<3&&D.length<size){const a=r.next()<.5?1:0,n=move(s,a===1);D.push({s,a,r:-1,n});s=n}}
  let w=[[0,0],[0,0],[0,0]],target=w.map(x=>[...x])
  const trace:{w:number[][],target:number[][],loss:number,batch:number[]}[]=[]
  const y=(t:Transition,tg:number[][])=>t.r+(t.n<3?Math.max(...tg[t.n]):0)
  for(let k=0;k<=updates;k++){
    const pick=Array.from({length:batch},()=>Math.floor(r.next()*D.length))
    let loss=0;for(const i of pick){const t=D[i];loss+=(y(t,target)-w[t.s][t.a])**2}
    trace.push({w:w.map(x=>[...x]),target:target.map(x=>[...x]),loss:loss/batch,batch:pick})
    if(k===updates)break
    // ∇θ L = −2 E[(y − Q(s,a|θ)) ∇θ Q(s,a|θ)], with y held fixed (θ⁻ is not differentiated)
    const nw=w.map(x=>[...x])
    for(const i of pick){const t=D[i];nw[t.s][t.a]+=alpha*2*(y(t,target)-w[t.s][t.a])/batch}
    w=nw
    if((k+1)%C===0)target=w.map(x=>[...x])
  }
  return {D,trace,C,batch}
}
export const tdError=(t:Transition,w:number[][],target:number[][])=>t.r+(t.n<3?Math.max(...target[t.n]):0)-w[t.s][t.a]
