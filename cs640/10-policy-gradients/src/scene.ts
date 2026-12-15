import type {Block,Path,XYZ} from '../../../engine/types.ts'
import {shareColor} from '../../../engine/index.ts'
export const landY=(J:number)=>.06+GAU.H*J
import {exact,theorem,Jp,P_BEST,J_BEST,sig,softmax,estimates,stats,learn,curve,reinforceRows,episode,rng,JG,density,reward,A_STAR,gaussRun,maxBias,dqn,tdError,Q_STAR,METHODS,RUNS,EPISODES,CELLS,
  type Method,type Step,type Row,type GaussMode,type GaussPoint} from './model.ts'

export const RUST='#B4572A',VERMILION='#E2452B',GREY='#9A958B'
export const mode=()=>(document.querySelector('main.map') as HTMLElement|null)?.dataset.mode==='night'?'night':'light'
export const rust=()=>mode()==='night'?'#D9774A':RUST
const rest=()=>mode()==='night'?'#3A3F46':'#FFFFFF'
const grey=()=>mode()==='night'?'#8E8A82':'#A39D92'
const BRIGHT=1e-9

// ------------------------------------------------------------------ the table's geometry
export const DUNE={x0:-20,x1:20,zf:6,zb:-22,H:14,ribs:64,floor:-100,top:-10}
export const px=(p:number)=>DUNE.x0+p*(DUNE.x1-DUNE.x0)
export const ez=(e:number)=>DUNE.zf+(DUNE.zb-DUNE.zf)*e/EPISODES
export const hJ=(J:number)=>Math.max(0,(J-DUNE.floor)/(DUNE.top-DUNE.floor)*DUNE.H)
export const CORR={z:15,w:4.2,y:.5}
export const cellX=(s:number)=>-6.3+CORR.w*s
export const DIAL={x:-17,z:15}
export const TAPE={x0:-12.5,z:20.6,n:50,cw:.5}
export const Z1={x:-36,z:-8}
export const VAR={x:34,z:[8,12.4,16.8],w:16,bins:41}
export const GAU={x:34,land:[34,.05,-10] as XYZ,lw:15,ld:8,cols:27,rows:19,bellZ:-2.6,a0:-3,a1:4.5,H:4}
export const gx=(a:number)=>GAU.x-GAU.lw/2+(a-GAU.a0)/(GAU.a1-GAU.a0)*GAU.lw
export const DQ={x:34,replay:[31,.06,-26] as XYZ,rc:15,rr:12,on:[39.6,0,-26] as XYZ,tg:[45.8,0,-26] as XYZ,mz:[-36.5,-33]}
export const LAND={mu:[-2.5,4] as [number,number],ts:[-3.2,1] as [number,number],sd:[-.6,2.7] as [number,number]}

export type State={
  theta:[number,number],method:Method,shown:number,b:number|null,blind:boolean,alphaK:number,
  gmu:number,gts:number,gmode:GaussMode,gstep:number,K:number,n:number,dq:number,seed:number,
  replay:number,fan:boolean,greedy:boolean
}
export const initial=():State=>({theta:[0,Math.log(19)],method:'r13',shown:EPISODES,b:null,blind:false,alphaK:7,
  gmu:-1,gts:0,gmode:'exp',gstep:0,K:8,n:5,dq:400,seed:1,replay:-1,fan:false,greedy:false})
export const pOf=(s:State)=>softmax(s.theta)[0]

// ------------------------------------------------------------------ caches for the expensive parts
const runCache=new Map<Method,{us:Float64Array,curve:Float64Array}>()
export function runs(m:Method){
  let r=runCache.get(m)
  if(!r){const us=learn(m);r={us,curve:curve(us)};runCache.set(m,r)}
  return r
}
let estKey='',estVal:{lanes:Float64Array[],st:{mean:number,sd:number}[],g:number,b:number,R:number,counts:number[][]}|undefined
export function lanes(s:State){
  const p=pOf(s),e=exact(p),b=s.b??e.v[0],key=p.toFixed(6)+'|'+b.toFixed(4)+'|'+s.blind
  if(key===estKey&&estVal)return estVal
  const est=estimates(p,2000,b,640),g=theorem(p).grad
  const ls=[est.reinforce,est.baseline,s.blind?est.blind:est.critic]
  const st=ls.map(stats),R=Math.max(1,3*st[0].sd)
  const counts=ls.map(x=>{const c=new Array(VAR.bins).fill(0);for(let i=0;i<x.length;i++){const k=Math.floor((x[i]-(g-R))/(2*R)*VAR.bins);c[Math.max(0,Math.min(VAR.bins-1,k))]++}return c})
  estKey=key;estVal={lanes:ls,st,g,b,R,counts}
  return estVal
}
export type Bench={theta:[number,number],tr:Step[],rows:Row[],after:[number,number],alpha:number,applied:boolean,serial:number}
let serial=0
export let bench:Bench|undefined
export function sampleBench(s:State){
  const r=rng(1000+s.seed),tr=episode(pOf(s),r,400),alpha=2**-s.alphaK
  const {rows,after}=reinforceRows(s.theta,tr,alpha)
  bench={theta:[s.theta[0],s.theta[1]],tr,rows,after,alpha,applied:false,serial:++serial}
  return bench
}
export function clearBench(){bench=undefined}
let gKey='',gVal:GaussPoint[]=[]
export function gaussPath(s:State){
  const key=[s.gmode].join()
  if(key!==gKey){gKey=key;gVal=gaussRun(-1,s.gmode==='exp'?0:1,s.gmode,600,.05,13)}
  return gVal
}
let mKey='',mVal:{single:Float64Array,double:Float64Array}|undefined
export function bias(s:State){const k=s.K+'|'+s.n;if(k!==mKey||!mVal){mKey=k;mVal=maxBias(s.K,s.n,4000)};return mVal}
let dqVal:ReturnType<typeof dqn>|undefined
export const deepq=()=>dqVal??=dqn()

/** The current Gaussian policy: from the sliders, or from the run when it is being replayed. */
export function gaussNow(s:State){
  if(s.gstep>0){const path=gaussPath(s),k=Math.min(path.length-1,s.gstep);const g=path[k];return {mu:g.mu,ts:g.ts,sigma:g.sigma,ok:g.ok,k,path}}
  const sigma=s.gmode==='exp'?Math.exp(s.gts):s.gts
  return {mu:s.gmu,ts:s.gts,sigma,ok:sigma>0,k:0,path:[] as GaussPoint[]}
}

export const fmt=(v:number,d=2)=>!isFinite(v)?'∞':(Math.abs(v)>=100?v.toFixed(0):v.toFixed(d)).replace(/^-0(\.0+)?$/,'0')
export const sgn=(v:number,d=2)=>(v>=0?'+':'−')+fmt(Math.abs(v),d)

export type Scene={blocks:Block[],links:Path[],groups:Record<string,string[]>}
export function build(s:State):Scene{
  const blocks:Block[]=[],links:Path[]=[]
  const p=pOf(s),ex=exact(p),th=theorem(p)
  const add=(b:Block)=>{b.caption??=()=>'';blocks.push(b);return b}  // the overlay writes every number
  const groups:Record<string,string[]>={}
  const group=(name:string,...ids:string[])=>{(groups[name]??=[]).push(...ids)}
  const m=mode()
  // ---------------------------------------------------------------- zone 3: the J dune (landmark)
  const ribs=Array.from({length:DUNE.ribs},(_,i)=>(i+.5)/DUNE.ribs)
  add({id:'dune',label:'J(θ) = v_π(S), the short corridor',color:RUST,quantity:'custom',max:BRIGHT,at:[0,0,(DUNE.zf+DUNE.zb)/2],size:[DUNE.x1-DUNE.x0,DUNE.zf-DUNE.zb],
    cols:DUNE.ribs,values:ribs.map(Jp),gap:.42,height:(_,v)=>Math.max(.05,hJ(v)),tint:()=>rest(),priority:5,version:'dune'+m,
    source:'S&B Example 13.1',
    detail:i=>{const q=ribs[i],J=Jp(q);return {name:'Pr(right) = '+q.toFixed(3),value:'J = '+fmt(J),
      how:'J(θ) = v_π(S) = −(4 − 2p)/(p(1 − p)): every step costs 1, so J is minus the expected number of steps to G. '+(J<DUNE.floor?'Below −100 the rib is cut at the floor. ':'')+
        'The ribs run back along the episode axis; a learning run is a thread that climbs them.',source:'S&B Example 13.1, Exercise 13.1'}}})
  group('dune','dune')
  // ---------------------------------------------------------------- zone 2: the corridor and its tiers
  add({id:'corridor',label:'The short corridor',color:RUST,quantity:'custom',max:BRIGHT,at:[cellX(1.5),.25,CORR.z],size:[CORR.w*4,3.4],cols:4,values:[1,1,1,1],thickness:.5,gap:.07,
    tint:i=>i===3?rust():rest(),priority:4,version:'corr'+m,source:'S&B Example 13.1',
    detail:i=>i===3?{name:'G, the goal',value:'terminal',how:'Reaching G ends the episode.'}:{name:'Cell '+CELLS[i]+(i===1?' · actions switched':''),value:'v_π = '+fmt(ex.v[i]),
      how:(i===1?'Here right moves left and left moves right. ':i===0?'Left at S bumps the wall and stays. ':'Right reaches G. ')+'The agent cannot tell the three cells apart: x(s,right) = [1,0], x(s,left) = [0,1] in every cell.'}})
  const muMax=1
  const mu=ex.eta.map(h=>h/th.length)
  add({id:'mu',label:'μ(s), share of visits',color:RUST,version:'mu'+p.toFixed(7)+m,quantity:'custom',max:BRIGHT,at:[cellX(1),CORR.y,CORR.z],size:[CORR.w*3,.95],cols:3,values:mu.map(v=>Math.max(1e-6,v)),gap:.76,
    height:(_,v)=>.06+4.2*v/muMax,tint:()=>rust(),priority:3,source:'S&B §13.2, eq. 13.5',
    detail:i=>({name:'μ('+CELLS[i]+')',value:fmt(mu[i],3),how:'Expected visits per episode η('+CELLS[i]+') = '+fmt(ex.eta[i],2)+', divided by the mean episode length '+fmt(th.length,2)+'. This is the on-policy distribution the theorem sums over.'})})
  const qmax=Math.max(4,...ex.q.flat().map(v=>-v))
  for(const [k,id,name] of [[0,'qL','q_π(s, left)'],[1,'qR','q_π(s, right)']] as const){
    add({id,label:k?'q_π(s, right)':'q_π(s, left)',color:RUST,version:id+p.toFixed(7)+m,quantity:'custom',max:BRIGHT,at:[cellX(1)+(k?1.25:-1.25),CORR.y,CORR.z],size:[CORR.w*3,.95],cols:3,values:ex.q.map(r=>-r[k]),gap:.76,
      height:(_,v)=>.06+3.6*v/qmax,tint:()=>grey(),priority:2,
      detail:i=>({name:name.replace('s',CELLS[i]),value:fmt(ex.q[i][k]),inputs:[{id:'corridor',index:i}],
        how:'Take '+(k?'right':'left')+' once in '+CELLS[i]+', then follow π: minus the expected number of steps to G. Bars show its size; all values are negative.'})})
  }
  group('corridor','corridor','mu','qL','qR')
  // ---------------------------------------------------------------- the dial: preferences → softmax → probabilities
  add({id:'shelf',label:'',color:RUST,version:'shelf'+m,quantity:'rest',at:[DIAL.x,2.9,DIAL.z-1.6],size:[3.2,1.5],cols:1,values:[1],thickness:.16,
    detail:()=>({name:'Preference shelf',value:'h = 0 at this level',how:'Bars above the shelf are positive preferences, bars below are negative.'})})
  add({id:'prefs',label:'h(s,a,θ) = θᵀx(s,a)',color:RUST,version:'pf'+s.theta.join()+m,quantity:'custom',max:BRIGHT,at:[DIAL.x,3,DIAL.z-1.6],size:[2.6,.9],cols:2,values:s.theta.map(v=>Math.abs(v)<1e-6?1e-6:v),gap:.3,
    height:(_,v)=>Math.max(-2.8,Math.min(5,v*.8)),tint:(i)=>i===0?rust():grey(),priority:4,source:'S&B eq. 13.2–13.3',
    detail:i=>({name:i?'h(s, left) = θ_L':'h(s, right) = θ_R',value:fmt(s.theta[i],3),how:'A preference, not a probability: any real number. Linear in the one-hot action feature, so it equals one component of θ.'})})
  const pr=softmax(s.theta)
  add({id:'probs',label:'π(a|s,θ)',color:RUST,version:'pr'+s.theta.join()+m,quantity:'custom',max:BRIGHT,at:[DIAL.x,0,DIAL.z+1.6],size:[2.6,.9],cols:2,values:pr.map(v=>Math.max(1e-6,v)),gap:.3,
    height:(_,v)=>.04+4*v,tint:i=>i===0?rust():grey(),priority:4,source:'S&B eq. 13.2',
    detail:i=>({name:i?'π(left|s)':'π(right|s)',value:fmt(pr[i],4),inputs:[{id:'prefs',index:0},{id:'prefs',index:1}],
      how:'e^h(s,'+(i?'left':'right')+') / (e^h(s,right) + e^h(s,left)) = e^'+fmt(s.theta[i],2)+' / (e^'+fmt(s.theta[0],2)+' + e^'+fmt(s.theta[1],2)+'). Never exactly 0 or 1 while θ is finite.'})})
  links.push({id:'softmax',from:{id:'prefs'},to:{id:'probs'},label:'softmax',strength:.6,detail:()=>({name:'softmax',value:'π = e^h / Σ e^h',how:'Exponentiate each preference and divide by the sum, so the probabilities are positive and add to one.'})})
  links.push({id:'act',from:{id:'probs',index:0},to:{id:'corridor',index:0},via:[[DIAL.x+2.6,.9,DIAL.z+1.6]],strength:.4})
  group('dial','shelf','prefs','probs')
  // ---------------------------------------------------------------- the episode tape and its increments
  if(bench){
    const rows=bench.rows.slice(0,TAPE.n),n=rows.length
    const w=TAPE.cw*n,cx=TAPE.x0+w/2
    add({id:'tape',label:'',color:RUST,version:'tape'+bench.serial+m,quantity:'custom',max:BRIGHT,at:[cx,.1,TAPE.z],size:[w,1],cols:n,values:rows.map(r=>-r.G),thickness:.2,gap:.1,tint:i=>rows[i].a?rust():rest(),priority:1,
      detail:i=>{const r=rows[i];return {name:'t = '+r.t+' · in '+CELLS[r.s]+' pressed '+(r.a?'right':'left'),value:'G_t = '+r.G,
        how:'Complete return from t: '+(-r.G)+' more steps of −1 until G. Eligibility ∇ln π = ('+fmt(r.el[0],3)+', '+fmt(r.el[1],3)+') at π(right) = '+fmt(r.p,3)+'.',inputs:[{id:'corridor',index:r.s}]}}})
    const inc=rows.map(r=>r.inc[0]),peak=Math.max(1e-6,...inc.map(Math.abs))
    add({id:'incs',label:'',color:RUST,version:'incs'+bench.serial+m,quantity:'custom',max:BRIGHT,at:[cx,.9,TAPE.z+1.5],size:[w,.6],cols:n,values:inc.map(v=>Math.abs(v)<1e-9?1e-9:v),gap:.2,
      height:(_,v)=>v/peak*1.6,tint:(_,v)=>v>=0?rust():grey(),priority:1,
      detail:i=>{const r=rows[i];return {name:'Δθ_R at t = '+r.t,value:sgn(r.inc[0],5),
        how:'α · G_t · ∇ln π = '+fmt(bench!.alpha,5)+' × '+r.G+' × '+fmt(r.el[0],3)+'. θ_L moves by the opposite amount. Up = more right.',inputs:[{id:'tape',index:i}]}}})
    group('bench','tape','incs')
  }
  group('bench','corridor','prefs','probs','shelf')
  // ---------------------------------------------------------------- zone 4: single-episode gradient estimates
  const L=lanes(s)
  const names=['REINFORCE: Σ G_t ∇ln π','with baseline: Σ (G_t − b) ∇ln π',s.blind?'blind critic: Σ δ_t ∇ln π':'actor–critic: Σ δ_t ∇ln π']
  ;['hR','hB','hC'].forEach((id,k)=>{
    const cmax=Math.max(1,...L.counts[k])
    add({id,label:k===0?'REINFORCE':k===1?'With baseline':s.blind?'Blind critic':'Actor–critic',color:RUST,version:id+estKey+m,quantity:'custom',max:BRIGHT,at:[VAR.x,0,VAR.z[k]],size:[VAR.w,1.1],cols:VAR.bins,
      values:L.counts[k].map(c=>Math.max(1e-6,c)),gap:.14,height:(_,v)=>.04+3.6*v/cmax,tint:(_,v)=>v<.5?rest():k===2&&s.blind?VERMILION:k===0?grey():rust(),priority:3,source:k?'S&B §13.4–13.5':'S&B §13.3',
      detail:i=>{const lo=L.g-L.R+2*L.R*i/VAR.bins,hi=lo+2*L.R/VAR.bins
        return {name:names[k],value:L.counts[k][i]+' of 2000 episodes',how:'Single-episode estimates of dJ/du between '+fmt(lo,1)+' and '+fmt(hi,1)+'. Each lane is scaled to its own tallest bin. Mean '+fmt(L.st[k].mean,2)+', spread (sd) '+fmt(L.st[k].sd,2)+'; the true slope is '+fmt(L.g,2)+'.'}}})
  })
  group('variance','hR','hB','hC')
  // ---------------------------------------------------------------- zone 1: from tables to functions
  add({id:'board',label:'Go board, 19 × 19',color:RUST,quantity:'rest',at:[Z1.x,.15,Z1.z],size:[9.5,9.5],cols:19,values:new Array(361).fill(1),thickness:.3,gap:.07,priority:1,version:'board'+m,
    source:'Silver et al. 2016 (slides 11–14)',detail:()=>({name:'Positions',value:'361 points',how:'Expert games feed the supervised networks; self-play games feed the RL policy and the value network.'})})
  const net=(id:string,label:string,at:XYZ,h:number,how:string,tint?:string)=>add({id,label,color:RUST,quantity:tint?'custom':'rest',max:BRIGHT,plane:'xy',at,size:[2.6,h],cols:1,values:[1,1,1],thickness:2.2,gap:.28,priority:4,version:id+m,
    tint:tint?()=>tint:undefined,source:'Silver et al. 2016, slide 13',detail:i=>({name:label+' · layer '+(i+1),value:'',how})})
  net('slnet','SL policy p_σ',[Z1.x-3.2,3.4,Z1.z-6.6],6,'Trained by supervised learning to predict expert moves from human positions.')
  net('rollnet','Rollout p_π',[Z1.x-6.4,1.1,Z1.z-2.2],2.2,'Small and fast, trained from the supervised policy, used to play quick games to the end.')
  net('rlnet','RL policy p_ρ',[Z1.x+3.2,3.4,Z1.z-6.6],6,'Starts as the SL policy, then improved by policy gradient through self-play games.',rust())
  net('vnet','Value v_θ',[Z1.x+6.4,2.4,Z1.z-2.2],4.8,'Trained to predict the winner of games the RL policy plays against itself; allows consistency checks.')
  links.push({id:'l-sl',from:{id:'board',index:19*3+5},to:{id:'slnet',index:0},label:'expert moves',strength:.5,detail:()=>({name:'Supervised learning',value:'expert moves',how:'Learn to imitate human experts.'})})
  links.push({id:'l-roll',from:{id:'slnet',index:0},to:{id:'rollnet',index:1},label:'fast copy',strength:.5,detail:()=>({name:'Rollout policy',value:'speed',how:'A cheaper network so whole games can be played out quickly.'})})
  links.push({id:'l-rl',from:{id:'slnet',index:2},to:{id:'rlnet',index:2},label:'policy gradient · self-play',strength:.9,detail:()=>({name:'Reinforcement learning',value:'policy gradient',how:'The policy network plays itself and is pushed toward moves from won games: the subject of this lecture.'})})
  links.push({id:'l-v',from:{id:'rlnet',index:0},to:{id:'vnet',index:2},label:'self-play outcomes',strength:.6,detail:()=>({name:'Value network',value:'regression',how:'Predict the game outcome from positions reached by the RL policy.'})})
  group('alphago','board','slnet','rollnet','rlnet','vnet')
  // Deep Blue: one weight per hand-made feature, more than 8000 of them; TD-Gammon: a small network
  const FZ=Z1.z+14
  add({id:'deepblue',label:'Deep Blue: V = wᵀx, > 8000 features',color:RUST,quantity:'rest',at:[Z1.x-3.6,.08,FZ],size:[6.4,5.12],cols:10,values:new Array(80).fill(1),thickness:.14,gap:.16,priority:3,version:'db'+m,
    source:'slides 5–7',detail:i=>({name:'Features '+(100*i+1)+'–'+(100*i+100),value:'100 weights',how:'Deep Blue evaluated positions with a linear function of more than 8000 hand-crafted features; each cell here stands for 100 of them. A weight per feature generalises across positions that share features.'})})
  net('gammon','TD-Gammon: 1 hidden layer',[Z1.x+3.6,1.6,FZ],3.2,'A neural network with one hidden layer and hundreds of inputs, predicting win/loss × gammon/normal; trained by TD(λ) self-play (slides 5, 8).')
  const scale=[6,Math.log10(3e4),6,Math.log10(3e4)]
  add({id:'scale',label:'',color:RUST,version:'scale'+m,quantity:'custom',max:BRIGHT,at:[Z1.x,.2,FZ+4.6],size:[12.2,1],cols:4,values:scale,gap:.62,height:(_,v)=>v*.55,
    tint:i=>i%2?grey():rust(),priority:2,source:'slide 6',
    detail:i=>({name:(i<2?'Deep Blue':'TD-Gammon')+(i%2?' · parameters':' · training games'),value:i%2?'< 30 000 (10^4.5)':'millions (≥ 10^6)',
      how:'Slide 6: both trained on millions of games and had fewer than 30K parameters, so there was too much data to overfit. Bar height is log₁₀.'})})
  const lam=.7
  add({id:'trace',label:'λ^(t−k), λ = 0.7',color:RUST,version:'trace'+m,quantity:'custom',max:BRIGHT,at:[Z1.x+3.6,.1,FZ-4],size:[5.4,.8],cols:8,values:Array.from({length:8},(_,k)=>lam**(7-k)),gap:.25,height:(_,v)=>.05+1.6*v,
    tint:()=>rust(),priority:2,source:'slide 8 (λ = 0.7 is our choice)',
    detail:i=>({name:'Weight on ∇_w Y_k for k = t − '+(7-i),value:fmt(lam**(7-i),3),how:'TD-Gammon: w_{t+1} − w_t = α(Y_{t+1} − Y_t) Σ_k λ^(t−k) ∇_w Y_k. One TD error updates the weights along a decaying memory of past gradients: an eligibility trace.'})})
  group('gammon','deepblue','gammon','scale','trace')
  // ---------------------------------------------------------------- zone 5: Gaussian policy for a real-valued action
  const G=gaussNow(s),dmode=s.gmode==='direct'
  const lv:number[]=[],lmeta:{mu:number,z:number,sigma:number}[]=[]
  for(let r=0;r<GAU.rows;r++)for(let c=0;c<GAU.cols;c++){
    const mu=LAND.mu[0]+(LAND.mu[1]-LAND.mu[0])*c/(GAU.cols-1)
    const zr=dmode?LAND.sd:LAND.ts,zz=zr[0]+(zr[1]-zr[0])*r/(GAU.rows-1)   // row 0 at the back: narrow policies behind, wide in front
    const sigma=dmode?zz:Math.exp(zz)
    lv.push(sigma>0?JG(mu,sigma):0);lmeta.push({mu,z:zz,sigma})
  }
  add({id:'gland',label:dmode?'J over (μ, σ)':'J over (θ_μ, θ_σ)',color:RUST,quantity:'custom',max:BRIGHT,at:GAU.land,size:[GAU.lw,GAU.ld],cols:GAU.cols,values:lv.map(v=>Math.max(1e-6,v)),gap:.08,
    height:(i,v)=>lmeta[i].sigma>0?.06+GAU.H*v:.04,tint:(i)=>lmeta[i].sigma>0?rest():(m==='night'?'#4A2A24':'#F4D5CD'),priority:3,version:'gland'+s.gmode+m,source:'S&B §13.7',
    detail:i=>{const q=lmeta[i];return {name:dmode?'μ = '+fmt(q.mu)+', σ = '+fmt(q.z):'θ_μ = '+fmt(q.mu)+', θ_σ = '+fmt(q.z)+' (σ = '+fmt(q.sigma,3)+')',value:q.sigma>0?'J = '+fmt(lv[i],3):'not a policy',
      how:q.sigma>0?'Expected reward of a ~ N(μ, σ²) with r(a) = exp(−(a − 1.5)²/(2·0.6²)): J = 0.6/√(0.36 + σ²) · exp(−(μ − 1.5)²/(2(0.36 + σ²))).':'A standard deviation must be positive: with σ = θ_σ directly, half of parameter space is not a distribution.'}}})
  const bellA=Array.from({length:80},(_,i)=>GAU.a0+(GAU.a1-GAU.a0)*(i+.5)/80)
  const dens=bellA.map(a=>G.ok?density(a,G.mu,G.sigma):0)
  const dmax=Math.max(...dens)
  add({id:'bell',label:'π(a|s,θ), a density',color:RUST,version:'bell'+[G.mu,G.sigma,G.ok].join()+m,quantity:'custom',max:BRIGHT,at:[GAU.x,0,GAU.bellZ],size:[GAU.lw,.7],cols:80,values:dens.map(v=>Math.max(1e-6,v)),gap:.12,
    height:(_,v)=>.03+Math.min(7,2*v),tint:(_,v)=>v<.02*dmax?rest():G.ok?rust():VERMILION,priority:4,source:'S&B eq. 13.19–13.20',
    detail:i=>({name:'a = '+fmt(bellA[i]),value:G.ok?'density '+fmt(dens[i],3):'undefined (σ ≤ 0)',
      how:G.ok?'Normal density with μ = '+fmt(G.mu,3)+', σ = '+fmt(G.sigma,3)+'. A density, not a probability: it can exceed 1; areas give probabilities. Reward here r(a) = '+fmt(reward(bellA[i]),3)+'.':'σ went negative: the update stepped outside the parameter region where a Gaussian exists.'})})
  group('gauss','gland','bell')
  // ---------------------------------------------------------------- zone 6: deep Q-learning and maximization bias
  const D=deepq(),k=Math.max(0,Math.min(D.trace.length-1,s.dq)),tr=D.trace[k]
  const err0=Math.max(...D.D.map(t=>Math.abs(tdError(t,D.trace[0].w,D.trace[0].target))),1)
  const errs=D.D.map(t=>Math.abs(tdError(t,tr.w,tr.target)))
  const batch=new Set(tr.batch)
  add({id:'replay',label:'Replay memory D',color:RUST,version:'rp'+k+m,quantity:'custom',max:BRIGHT,at:DQ.replay,size:[10,8],cols:DQ.rc,values:errs.map(v=>Math.max(1e-6,v)),thickness:.12,gap:.1,
    tint:(i,v)=>batch.has(i)?rust():shareColor(Math.min(1,v/err0),1,m),priority:3,source:'Mnih et al. 2015 (slide 32)',
    detail:i=>{const t=D.D[i];return {name:'Stored transition '+i+': '+CELLS[t.s]+' —'+(t.a?'right':'left')+'→ '+CELLS[t.n],value:'|y − Q| = '+fmt(errs[i],3),
      how:'y = r + max_a′ Q(s′,a′|θ⁻) = '+fmt(t.r+(t.n<3?Math.max(...tr.target[t.n]):0),3)+' with the frozen target weights; Q(s,a|θ) = '+fmt(tr.w[t.s][t.a],3)+'.'+(batch.has(i)?' In this minibatch.':'')}}})
  const qv=(w:number[][])=>w.flatMap(r=>[-r[0],-r[1]])
  for(const [id,w,label] of [['qon',tr.w,'Q(s,a|θ), online'],['qtg',tr.target,'Q(s,a|θ⁻), target']] as const){
    add({id,label,color:RUST,version:id+k+m,quantity:'custom',max:BRIGHT,at:id==='qon'?DQ.on:DQ.tg,size:[5.4,1.2],cols:6,values:qv(w).map(v=>Math.max(1e-6,Math.abs(v))),gap:.28,height:(_,v)=>.05+v*.9,
      tint:()=>id==='qon'?rust():grey(),priority:3,
      detail:i=>{const c=i>>1,a=i%2;return {name:(id==='qon'?'Q':'Q⁻')+'('+CELLS[c]+', '+(a?'right':'left')+')',value:fmt(w[c][a],3),how:'One weight per (cell, action): here the network can see the cell. Optimal value q* = '+Q_STAR[c][a]+'. '+(id==='qtg'?'Frozen copy, refreshed every '+D.C+' updates.':'Trained on minibatches from D.')}}})
  }
  links.push({id:'l-batch',from:{id:'replay'},to:{id:'qon'},label:'minibatch ~ U(D)',strength:.7})
  links.push({id:'l-target',from:{id:'qon'},to:{id:'qtg'},label:'copy every C',strength:.4})
  group('dqn','replay','qon','qtg')
  const B=bias(s),bins=41,R=3.2,cnt=(x:Float64Array)=>{const c=new Array(bins).fill(0);for(const v of x)c[Math.max(0,Math.min(bins-1,Math.floor((v+R)/(2*R)*bins)))]++;return c}
  const ms=cnt(B.single),md=cnt(B.double),mm=Math.max(...ms,...md)
  ;[['mS',ms,'max_a Q(a), one estimator',B.single],['mD',md,'Q_B(argmax_a Q_A), double',B.double]].forEach(([id,c,label,raw],j)=>{
    const st=stats(raw as Float64Array)
    add({id:id as string,label:j?'Double estimate':'Single max',color:RUST,version:id+mKey+m,quantity:'custom',max:BRIGHT,at:[DQ.x,0,DQ.mz[j]],size:[12,1.1],cols:bins,values:(c as number[]).map(v=>Math.max(1e-6,v)),gap:.14,
      height:(_,v)=>.04+4*v/mm,tint:(_,v)=>v<.5?rest():j?rust():grey(),priority:2,source:j?'van Hasselt 2010 (slide 34)':'slide 33',
      detail:i=>({name:label as string,value:(c as number[])[i]+' of 4000 trials',how:'Each trial: '+s.K+' actions whose true value is 0, each estimated from '+s.n+' noisy samples. Mean '+fmt(st.mean,3)+' (the truth is 0).'})})
  })
  group('maxbias','mS','mD')
  return {blocks,links,groups}
}
export {stats,exact,theorem,P_BEST,J_BEST,Jp,sig,METHODS,RUNS,EPISODES,A_STAR,reward,density,JG,CELLS}
