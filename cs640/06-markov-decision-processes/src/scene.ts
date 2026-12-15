import type {Block,Path,Ref,XYZ} from '../../../engine/types.ts'
import {NAMES,ACTIONS,fmt,n,POLICIES,ROBOT_KEYS} from './model.ts'
import {K,TAPE,type State,type Computed} from './state.ts'

export const MARINE='#1E7F78'
export type Tone='marine'|'ink'|'pale'|'soft'|'rest'|'sand'|'vermilion'
/** Per-instance colour overrides the overlay applies after the engine's own colouring. */
export type Tints=Record<string,(i:number)=>Tone|number|undefined>

// ------------------------------------------------------------------ layout (x right, y up, z toward the reader)
export const X=[-7,0,7]          // the three islands
export const ISL_Z=8
const DECK_Z=5.4-12              // centre of each wake; row k=0 sits next to its island
const ROW=1.5
export const HELM_X=27
export const VOY_X=-27
export const zones:{id:string,name:string,at:XYZ,step:string}[]=[
 {id:'z-islands',name:'Islands',at:[0,0,12],step:'Each island pours its row'},
 {id:'z-voyages',name:'Voyages',at:[VOY_X,0,-3],step:'Cargo on departure'},
 {id:'z-wakes',name:'Wakes',at:[0,13,-17],step:'The expected cargo of each step'},
 {id:'z-helm',name:'Helm',at:[HELM_X,0,-1],step:'The agent and its environment'},
 {id:'z-grid',name:'Gridworld',at:[25,0,-28],step:'Gridworld under a random policy'},
 {id:'z-golf',name:'Golf',at:[-26,0,-29],step:'Golf with only the putter'}
]
const S='Sutton & Barto'
const name=(s:number)=>NAMES[s]
const sign=(x:number)=>(x>=0?'+':'')+fmt(x)

// Hover cards and chips are plain text: turn TeX-style _{..} and ^{..} into Unicode where every character has a form.
const SUB:Record<string,string>={'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','+':'₊','-':'₋','−':'₋','=':'₌','t':'ₜ','k':'ₖ','j':'ⱼ','i':'ᵢ','a':'ₐ','s':'ₛ','n':'ₙ','p':'ₚ','u':'ᵤ','r':'ᵣ','e':'ₑ','o':'ₒ','x':'ₓ','h':'ₕ','l':'ₗ','m':'ₘ','π':'π'}
const SUP:Record<string,string>={'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','−':'⁻','k':'ᵏ','j':'ʲ','a':'ᵃ','n':'ⁿ','t':'ᵗ','i':'ⁱ','d':'ᵈ','r':'ʳ','f':'ᶠ','s':'ˢ','e':'ᵉ','h':'ʰ','l':'ˡ','m':'ᵐ','o':'ᵒ','p':'ᵖ','v':'ᵛ','w':'ʷ'}
export function pretty(text:string){
 const map=(t:string,table:Record<string,string>)=>[...t].every(ch=>table[ch])?[...t].map(ch=>table[ch]).join(''):undefined
 return text.replace(/([_^])\{([^{}]*)\}|([_^])([0-9a-zA-Zπ]+)/g,(all,op1,body1,op2,body2)=>{
  const op=op1??op2,body=body1??body2,table=op==='_'?SUB:SUP
  const out=map(body,table)
  if(out!==undefined)return out
  if(op2&&body2.length>1){const first=map(body2[0],table);if(first)return first+body2.slice(1)}
  return all
 })
}
export function build(st:State,c:Computed){
 const blocks:Block[]=[],paths:Path[]=[],tints:Tints={}
 const m=st.mdp,g=m.gamma
 const tidy=<D extends {name:string,value:string,how:string}>(d:D)=>({...d,name:pretty(d.name),how:pretty(d.how)})
 const add=(b:Omit<Block,'color'>&{color?:string})=>{
  const det=b.detail
  blocks.push({color:MARINE,...b,label:pretty(b.label),...(det?{detail:(i:number)=>tidy(det(i))}:{})} as Block);return b}

 // ================================================================ 1 · Islands: the Markov chain
 add({id:'isl',label:'Islands · states',quantity:'rest',at:[0,1.25,ISL_Z],size:[21,4.6],cols:3,values:[1,1,1],gap:.343,thickness:2.5,priority:3,
  caption:i=>name(i),
  detail:i=>({name:'s'+(i+1)+' = '+name(i),value:'R = '+sign(c.R[i])+'  ·  v = '+fmt(c.v[i]),
   how:'A state. Under the current policy the boat departs '+name(i)+' with expected cargo ℛ = '+fmt(c.R[i])+' and the value of being here is v = '+fmt(c.v[i])+'. Its outgoing channels are row '+(i+1)+' of P.',
   inputs:[0,1,2].map(j=>({id:'P',index:i*3+j}))})})
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const p=c.P[i][j],self=i===j,far=Math.abs(i-j)===2
  const zoff=(i<j?-1:1)*(far?3.2:1.7)
  const via:XYZ[]=self
   ?[[X[i]-1.6,4.4,ISL_Z+2.6],[X[i],5.6,ISL_Z+3.6],[X[i]+1.6,4.4,ISL_Z+2.6]]
   :[[(X[i]*.62+X[j]*.38),far?6.6:4.6,ISL_Z+zoff],[(X[i]*.38+X[j]*.62),far?6.6:4.6,ISL_Z+zoff]]
  paths.push({id:'ch'+i+j,from:{id:'isl',index:i},to:{id:'isl',index:j},via,strength:p,flow:p>0,label:'p'+(i+1)+','+(j+1),
   detail:()=>({name:'p'+(i+1)+','+(j+1)+' = Pr[S_{t+1} = '+name(j)+' | S_t = '+name(i)+']',value:fmt(p,3),
    how:'Channel from '+name(i)+' to '+name(j)+'. Fixed, and independent of how the boat reached '+name(i)+' (slide 7).',inputs:[{id:'P',index:i*3+j}]})})
 }
 add({id:'Pbase',label:'Transition matrix P',quantity:'rest',at:[0,.15,15.6],size:[15,8.4],cols:3,values:new Array(9).fill(1),thickness:.3,gap:.06,priority:-1,
  caption:()=>'',detail:i=>({name:'p'+(Math.floor(i/3)+1)+','+(i%3+1),value:fmt(c.P[Math.floor(i/3)][i%3],3),how:'Row = island now, column = island next.'})})
 add({id:'P',label:'Transition matrix P',quantity:'custom',max:1e-9,at:[0,.3,15.6],size:[15,8.4],cols:3,values:c.P.flat(),gap:.3,priority:4,
  height:(_,v)=>Math.max(.04,v*4.2),caption:(_,v)=>fmt(v),
  detail:i=>{const a=Math.floor(i/3),b=i%3;return {name:'p'+(a+1)+','+(b+1)+' = Pr[S_{t+1}='+name(b)+' | S_t='+name(a)+']',value:fmt(c.P[a][b],3),
   how:'Row '+(a+1)+' is everything that can happen after '+name(a)+'. Each row sums to 1: '+c.P[a].map(x=>fmt(x)).join(' + ')+' = '+fmt(c.P[a].reduce((t,x)=>t+x,0))+'.'+(m.pi.some(p=>p>0)?' Mixed by the policy: (1−π)·p(drift) + π·p(steer).':''),
   inputs:[{id:'isl',index:a},{id:'isl',index:b}]}}})
 tints.P=()=>'marine'
 // History test: next island after Grove, split by the island before it (slides 4–6)
 const H=st.memory===2?c.hist.pair:c.hist.single
 const freq=H.map(r=>{const t=r.reduce((a,b)=>a+b,0)||1;return r.map(x=>x/t)})
 const counts=H.map(r=>r.reduce((a,b)=>a+b,0))
 add({id:'hist',label:st.memory===2?'History test · state (Beacon, Grove)':'History test · now at Grove',quantity:'custom',max:1e-9,at:[12.6,.3,15.6],size:[5.4,8.4],cols:3,values:freq.flat(),gap:.3,priority:2,
  height:(_,v)=>Math.max(.04,v*4.2),caption:(_,v)=>fmt(v),
  detail:i=>{const a=Math.floor(i/3),b=i%3
   const before=st.memory===2?name(a)+' → Beacon → Grove':name(a)+' → Grove'
   return {name:'Pr[next = '+name(b)+' | '+before+']',value:fmt(freq[a][b],3),
    how:H[a][b]+' of '+counts[a]+' visits in one simulated run of 40,000 steps'+(st.memory===1?' with a wind that keeps 60% of its momentum':st.memory===2?' (momentum on, but the state now includes the last move)':'')+'. Markov means all three rows match: the earlier island tells you nothing more. Model row: '+c.P[1].map(x=>fmt(x)).join(' / ')+'.',
    inputs:[{id:'P',index:3+b}]}}})
 tints.hist=i=>{const col=i%3;const spread=Math.max(...freq.map(r=>r[col]))-Math.min(...freq.map(r=>r[col]));return spread>.08?'vermilion':'marine'}

 // ================================================================ 3 · Wakes: probability and discounted cargo, step by step
 const pos=c.wakes.flatMap(w=>w.partial).concat(c.v)
 const maxPos=Math.max(1e-6,...pos),maxNeg=Math.max(1e-6,...pos.map(x=>-x))
 const ys=Math.min(10.5/maxPos,2.3/maxNeg)
 for(let s=0;s<n;s++){
  const w=c.wakes[s],x=X[s]
  const rowK=(r:number)=>K-1-r
  const shown=(k:number)=>k<st.reveal
  const deck=Array.from({length:K*3},(_,i)=>{const k=rowK(Math.floor(i/3));return shown(k)?w.mass[k][i%3]:0})
  add({id:'wake'+s,label:'Wake of '+name(s)+' · where the mass is',quantity:'share',max:1,at:[x-.75,2.35,DECK_Z],size:[4.2,K*ROW],cols:3,values:deck,thickness:.3,gap:.08,priority:s===1?2:1,
   caption:(_,v)=>v>=.005?fmt(v):'',
   detail:i=>{const k=rowK(Math.floor(i/3)),j=i%3
    return {name:'Pr[S_{t+'+k+'} = '+name(j)+' | S_t = '+name(s)+']',value:fmt(w.mass[k][j],4),
     how:k===0?'Step 0: all the probability starts on '+name(s)+'.':'Row '+k+' = row '+(k-1)+' times P: '+w.mass[k-1].map((p,i)=>fmt(p,3)+'·'+fmt(c.P[i][j],2)).join(' + ')+'. Each row sums to 1.',
     inputs:k===0?[{id:'isl',index:s}]:[0,1,2].map(q=>({id:'wake'+s,index:(K-k)*3+q}))}}})
  const stair=Array.from({length:K},(_,r)=>{const k=rowK(r);return shown(k)?w.partial[k]:0})
  add({id:'stair'+s,label:'Discounted cargo so far · '+name(s),quantity:'custom',max:1e-9,at:[x+2.05,2.5,DECK_Z],size:[.95,K*ROW],cols:1,values:stair,gap:.1,priority:-1,
   height:(_,v)=>v*ys,caption:(i,v)=>rowK(i)%3===0&&shown(rowK(i))?fmt(v,1):'',
   detail:r=>{const k=rowK(r),e=w.mass[k].reduce((t,p,j)=>t+p*c.R[j],0)
    return {name:'Σ over j ≤ '+k+' of γ^j E[R_{t+j+1} | S_t = '+name(s)+']',value:fmt(w.partial[k],4),
     how:(k?fmt(w.partial[k-1],3)+' + ':'')+fmt(g,2)+'^'+k+' × '+fmt(e,3)+' (expected cargo at step '+k+' = mass row · ℛ). The exact value '+fmt(c.v[s],3)+' is the rod; the rest of the future adds '+fmt(c.v[s]-w.partial[K-1],3)+' after step 15.',
     inputs:[...[0,1,2].map(j=>({id:'wake'+s,index:r*3+j})),...(k?[{id:'stair'+s,index:r+1}]:[])]}}})
  tints['stair'+s]=i=>stair[i]<0?'pale':'marine'
  add({id:'rod'+s,label:'v('+name(s)+') = '+fmt(c.v[s]),quantity:'custom',max:1e-9,at:[x+2.05,2.5+c.v[s]*ys,DECK_Z],size:[.32,K*ROW],cols:1,values:[c.v[s]],thickness:.14,gap:0,priority:3,
   caption:()=>'',
   detail:()=>({name:'v('+name(s)+') from (I − γP)⁻¹ℛ',value:fmt(c.v[s],4),
    how:c.finite?'The linear solve of slide 22. Same number as the limit of the staircase and of the Monte Carlo average.':'No finite value: with γ = 1 and a loop the sum never settles.',
    inputs:[{id:'isl',index:s},{id:'stair'+s,index:0}]})})
  tints['rod'+s]=()=>'ink'
 }

 // ================================================================ 2 · Voyages: one sampled voyage, then thousands
 const T=TAPE,cw=1.75,x0=VOY_X
 const tp=c.tape,L=Math.min(T,tp.rewards.length)
 const col=(k:number)=>k<L
 const rew=Array.from({length:T},(_,k)=>col(k)?tp.rewards[k]:0)
 const disc=Array.from({length:T},(_,k)=>col(k)?tp.g**k:0)
 const dr=rew.map((r,k)=>r*disc[k])
 const backFrom=L-Math.min(L,st.back)
 const Gs=Array.from({length:T},(_,k)=>col(k)&&k>=backFrom?tp.G[k]:0)
 const Gv=tp.G.slice(0,L)
 const yr=Math.min(1.5/Math.max(1e-6,...rew),1.05/Math.max(1e-6,...rew.map(x=>-x)))
 const yg=Math.min(2.4/Math.max(1e-6,...Gv),1.05/Math.max(1e-6,...Gv.map(x=>-x)))
 const tapeW=T*cw
 const sampled=st.tape===0&&tp.states
 add({id:'tapeS',label:sampled?'Voyage from '+name(st.start)+' · S_t':'Your reward sequence',quantity:'rest',at:[x0,.35,-1.4],size:[tapeW,1.5],cols:T,values:new Array(T).fill(1),thickness:.7,gap:.12,priority:2,
  caption:k=>!col(k)?'':sampled?name(tp.states![k]).slice(0,1)+(m.pi.some(p=>p>0)?'·'+ACTIONS[tp.actions![k]].slice(0,2):''):'t='+k,
  detail:k=>({name:'S_'+k,value:col(k)?(sampled?name(tp.states![k]):'—'):'—',
   how:sampled?'Island at time '+k+' of the first simulated voyage (seed '+st.seed+'). '+(m.pi.some(p=>p>0)?'Action taken: '+ACTIONS[tp.actions![k]]+'. ':'')+'Departing it pays R_'+(k+1)+'.':'Typed sequence, time '+k+'.'})})
 add({id:'tray',label:'',quantity:'rest',at:[x0,.6,3.6],size:[tapeW+.6,8.6],cols:1,values:[1],thickness:1.2,gap:0,priority:-1,caption:()=>'',
  detail:()=>({name:'Ledger',value:'',how:'Rows: reward, discount weight, discounted reward, return.'})})
 add({id:'tapeR',label:'R_{t+1} · cargo',quantity:'custom',max:1e-9,at:[x0,1.2,.6],size:[tapeW,1.8],cols:T,values:rew,gap:.18,priority:-1,
  height:(k,v)=>col(k)?v*yr:0,caption:(k,v)=>col(k)?sign(v):'',
  detail:k=>({name:'R_'+(k+1),value:col(k)?sign(rew[k]):'—',how:sampled?'Expected cargo for departing '+name(tp.states![k])+(m.pi.some(p=>p>0)?' with '+ACTIONS[tp.actions![k]]:'')+'. Rewards arrive one step after the state that earns them.':'Typed reward.',
   inputs:sampled?[{id:'tapeS',index:k}]:[]})})
 tints.tapeR=k=>!col(k)?'rest':rew[k]<0?'pale':'marine'
 add({id:'tapeW',label:'γ^k · spoilage',quantity:'custom',max:1e-9,at:[x0,1.2,2.6],size:[tapeW,1.8],cols:T,values:disc,gap:.32,priority:-1,
  height:(k,v)=>col(k)?v*1.1:0,caption:(k,v)=>col(k)?fmt(v):'',
  detail:k=>({name:'γ^'+k,value:fmt(disc[k],4),how:'A crate that arrives '+k+' steps from now is worth '+fmt(tp.g,2)+'^'+k+' of a crate now.'})})
 tints.tapeW=k=>!col(k)?'rest':'soft'
 add({id:'tapeD',label:'γ^k R_{t+k+1}',quantity:'custom',max:1e-9,at:[x0,1.2,4.6],size:[tapeW,1.8],cols:T,values:dr,gap:.18,priority:-1,
  height:(k,v)=>col(k)?v*yr:0,caption:(k,v)=>col(k)?fmt(v):'',
  detail:k=>({name:'γ^'+k+' · R_'+(k+1),value:fmt(dr[k],4),how:fmt(disc[k],4)+' × '+sign(rew[k])+'.',inputs:[{id:'tapeR',index:k},{id:'tapeW',index:k}]})})
 tints.tapeD=k=>!col(k)?'rest':dr[k]<0?'pale':'marine'
 add({id:'tapeG',label:'G_t · return',quantity:'custom',max:1e-9,at:[x0,1.2,6.6],size:[tapeW,1.8],cols:T,values:Gs,gap:.18,priority:-1,
  height:(k,v)=>col(k)&&k>=backFrom?v*yg:0,caption:(k,v)=>col(k)&&k>=backFrom?fmt(v):'',
  detail:k=>{const next=k+1<tp.G.length?tp.G[k+1]:0
   return {name:'G_'+k,value:fmt(tp.G[k],4),
    how:'G_'+k+' = R_'+(k+1)+' + γ G_'+(k+1)+' = '+sign(tp.rewards[k]??0)+' + '+fmt(tp.g,2)+' × '+fmt(next,3)+(sampled&&k===T-1?' (G_12 is the rest of this voyage, '+(c.mc.H-T)+' more steps).':!sampled&&k===L-1?' (G_T = 0 after the last reward).':'.'),
    inputs:[{id:'tapeR',index:k},...(k+1<T&&col(k+1)?[{id:'tapeG',index:k+1}]:[])]}}})
 tints.tapeG=k=>!(col(k)&&k>=backFrom)?'rest':Gs[k]<0?'pale':'marine'
 // Monte Carlo: running means after 1 … N voyages from each island (slide 19, S&B §3.5)
 const MC=c.marks.length
 const allMeans=c.running.flatMap(r=>c.marks.map(k=>r[k-1])).concat(c.v)
 const ym=Math.min(2.2/Math.max(1e-6,...allMeans),1.05/Math.max(1e-6,...allMeans.map(x=>-x)))
 add({id:'mctray',label:'',quantity:'rest',at:[x0,.6,14.4],size:[tapeW+.6,8.6],cols:1,values:[1],thickness:1.2,gap:0,priority:-1,caption:()=>'',
  detail:()=>({name:'Monte Carlo',value:'',how:'Each row: the average return after more and more simulated voyages.'})})
 for(let s=0;s<n;s++){
  const vals=c.marks.map((k,i)=>i<st.shown?c.running[s][k-1]:0)
  // Bleacher risers: the back rows sit higher so every row stays readable from the front.
  const rise=(n-1-s)*1.5,base=1.2+rise
  if(rise)add({id:'mcstep'+s,label:'',quantity:'rest',at:[x0,1.2+rise/2,11.4+s*3],size:[tapeW+.6,3],cols:1,values:[1],thickness:rise,gap:0,priority:-1,caption:()=>'',
   detail:()=>({name:'Riser',value:'',how:'Lifts the row from '+name(s)+' so it can be read over the rows in front.'})})
  add({id:'mc'+s,label:'Average return from '+name(s),quantity:'custom',max:1e-9,at:[x0,base,11.4+s*3],size:[tapeW,.9],cols:MC,values:vals,gap:.25,priority:-1,
   height:(_,v)=>v*ym,caption:()=>'',
   detail:i=>{const k=c.marks[i],sd=c.mc.stats[s].sd
    return {name:'Mean of '+k+' return'+(k>1?'s':'')+' from '+name(s),value:fmt(c.running[s][k-1],3),
     how:'Average of the first '+k+' simulated voyages ('+c.mc.H+' steps each, tail below 0.01). Typical error ≈ sd/√n = '+fmt(sd,2)+'/√'+k+' = '+fmt(sd/Math.sqrt(k),3)+'. Exact v = '+fmt(c.v[s],3)+'.',
     inputs:[{id:'mcrod'+s}]}}})
  tints['mc'+s]=i=>i>=st.shown?'rest':vals[i]<0?'pale':'marine'
  add({id:'mcrod'+s,label:'',quantity:'custom',max:1e-9,at:[x0,base+c.v[s]*ym,11.4+s*3],size:[tapeW+.4,.2],cols:1,values:[1],thickness:.14,gap:0,priority:-1,caption:()=>'',
   detail:()=>({name:'v('+name(s)+') from the linear solve',value:fmt(c.v[s],4),how:'(I − γP)⁻¹ℛ, the same number the rod over the wake shows.',inputs:[{id:'rod'+s}]})})
  tints['mcrod'+s]=()=>'ink'
 }

 // ================================================================ 4 · Helm: actions, policies, backup diagrams
 const root=st.start,opt=!!st.opt
 const L8=c.L
 const vroot=opt&&L8?L8.vstar:c.v
 const qroot=opt&&L8?L8.qstar:c.q
 const best=qroot[0][root]>=qroot[1][root]?0:1
 add({id:'broot',label:(opt?'v*(':'v_π(')+name(root)+')',shape:'sphere',quantity:'rest',at:[HELM_X,12.6,4],size:[2.3,2.3],cols:1,values:[1],thickness:2.3,gap:0,priority:3,
  caption:()=>fmt(vroot[root]),
  detail:()=>{
   const terms=[0,1].map(a=>(opt?'':fmt(m.pi[root]*(a?1:0)+(1-m.pi[root])*(a?0:1),2)+'·')+fmt(qroot[a][root],3))
   return {name:(opt?'v*':'v_π')+'('+name(root)+')',value:fmt(vroot[root],4),
    how:opt?'max over the two actions: max('+terms.join(', ')+') — the agent chooses, so take the best branch (slide 31).':'Average over the policy: '+terms.join(' + ')+' (Bellman expectation equation).',
    inputs:[0,1].map(a=>({id:'bact',index:a}))}}})
 add({id:'bact',label:'Actions',shape:'sphere',quantity:'custom',max:1e-9,at:[HELM_X,8.4,4],size:[16.8,8.4],cols:2,values:[1,1],thickness:1.05,gap:.875,priority:-1,
  caption:()=>'',
  detail:a=>({name:(opt?'q*':'q_π')+'('+name(root)+', '+ACTIONS[a]+')',value:fmt(qroot[a][root],4),
   how:'ℛ^a_s + γ Σ p^a v(s′) = '+fmt(m.R[a][root],2)+' + '+fmt(g,2)+' × ('+m.P[a][root].map((p,j)=>fmt(p,2)+'·'+fmt(vroot[j],2)).join(' + ')+'). The expected return of committing to '+ACTIONS[a]+' first.',
   inputs:[0,1,2].map(j=>({id:'bleaf',index:a*3+j}))})})
 tints.bact=a=>opt&&a!==best?'pale':'ink'
 add({id:'bleaf',label:'Next states',shape:'sphere',quantity:'rest',at:[HELM_X,3.7,4],size:[16.8,2.8],cols:6,values:new Array(6).fill(1),thickness:1.6,gap:.43,priority:-1,
  caption:i=>fmt(vroot[i%3]),
  detail:i=>{const a=Math.floor(i/3),j=i%3
   return {name:(opt?'v*':'v_π')+'('+name(j)+') after '+ACTIONS[a],value:fmt(vroot[j],4),
    how:'Reached with probability p = '+fmt(m.P[a][root][j],2)+' after '+ACTIONS[a]+' from '+name(root)+'. Its value enters the backup discounted: γ·v = '+fmt(g*vroot[j],3)+'.',
    inputs:[{id:'isl',index:j}]}}})
 for(let a=0;a<2;a++){
  const w=opt?(a===best?1:.08):(a?m.pi[root]:1-m.pi[root])
  paths.push({id:'bpi'+a,from:{id:'broot'},to:{id:'bact',index:a},strength:Math.max(.05,w),flow:w>.06,
   detail:()=>({name:opt?'choice: '+ACTIONS[a]:'π('+ACTIONS[a]+' | '+name(root)+')',value:opt?(a===best?'chosen (max)':'not chosen'):fmt(a?m.pi[root]:1-m.pi[root],2),
    how:opt?'In the optimality backup the agent takes the larger of the two q values.':'The policy weights this branch.'})})
  for(let j=0;j<n;j++){
   const p=m.P[a][root][j]
   paths.push({id:'bp'+a+j,from:{id:'bact',index:a},to:{id:'bleaf',index:a*3+j},strength:p,flow:p>.02,
    detail:()=>({name:'p^'+ACTIONS[a]+'('+name(j)+' | '+name(root)+')',value:fmt(p,3),how:'The environment decides this branch. Probabilities leaving one action node sum to 1.'})})
  }
 }
 // Policy league: every deterministic rule, its value in each state, and the pointwise best.
 if(L8){
  const lm=Math.max(1e-6,...L8.rows.flatMap(r=>r.v.map(Math.abs)),...c.v.map(Math.abs))
  const yl=1.7/lm
  const lv=L8.rows.flatMap(r=>r.v)
  add({id:'league',label:'Policy league · v_π for all 8 rules',quantity:'custom',max:1e-9,at:[HELM_X,.2,13.2],size:[12.6,6.4],cols:3,values:lv,gap:.16,priority:2,
   height:(_,v)=>Math.max(.04,v*yl),caption:(_,v)=>fmt(v,1),
   detail:i=>{const r=L8.rows[Math.floor(i/3)],s=i%3
    return {name:'v_{'+r.code+'}('+name(s)+')',value:fmt(r.v[s],3),
     how:'Policy '+[...r.code].map((ch,k)=>name(k)+': '+(ch==='S'?'steer':'drift')).join(', ')+'. Solved exactly as an MRP with (I − γP_π)⁻¹ℛ_π.'+(L8.best.includes(r.code)?' This rule is optimal: it is best in every state at once.':''),
     inputs:[{id:'lgstar',index:s}]}}})
  tints.league=i=>L8.best.includes(L8.rows[Math.floor(i/3)].code)?'marine':'soft'
  add({id:'lgstar',label:'v* = max over rules',quantity:'custom',max:1e-9,at:[HELM_X,.2,17.4],size:[12.6,1.4],cols:3,values:L8.vstar,gap:.16,priority:2,
   height:(_,v)=>Math.max(.04,v*yl),caption:(_,v)=>fmt(v,2),
   detail:s=>({name:'v*('+name(s)+')',value:fmt(L8.vstar[s],4),how:'The largest entry in column '+name(s)+' of the league. Achieved by '+L8.best.join(', ')+' in every state simultaneously.',
    inputs:L8.rows.map((_,r)=>({id:'league',index:r*3+s}))})})
  tints.lgstar=()=>'marine'
  add({id:'lgpi',label:'Your policy π',quantity:'custom',max:1e-9,at:[HELM_X,.2,19.2],size:[12.6,1.4],cols:3,values:c.v,gap:.16,priority:1,
   height:(_,v)=>Math.max(.04,v*yl),caption:(_,v)=>fmt(v,2),
   detail:s=>({name:'v_π('+name(s)+')',value:fmt(c.v[s],4),how:'Current policy: steer with probability '+fmt(m.pi[s],2)+' at '+name(s)+'. Never above v*.',inputs:[{id:'lgstar',index:s}]})})
  tints.lgpi=()=>'soft'
 }
 // Recycling robot (S&B Ex. 3.3): state nodes, action nodes, arrows with p and r.
 const rb=c.robot,RX=HELM_X
 const rState:XYZ[]=[[RX-5.5,1.3,-6],[RX+5.5,1.3,-6]]
 add({id:'rstate',label:'Recycling robot · battery',shape:'sphere',quantity:'rest',at:[RX,1.3,-6],size:[22,11],cols:2,values:[1,1],thickness:2.2,gap:.8,priority:2,
  caption:i=>['high','low'][i],
  detail:i=>({name:'v*('+['high','low'][i]+')',value:fmt(rb.v[i],3),how:'Solved from the two Bellman optimality equations of Example 3.9 with α = '+fmt(st.robot.alpha,2)+', β = '+fmt(st.robot.beta,2)+', r_search = '+fmt(st.robot.rs,2)+', r_wait = '+fmt(st.robot.rw,2)+', γ = '+fmt(st.robot.gamma,2)+' (our numbers; the book keeps them symbolic).',
   inputs:ROBOT_KEYS.filter(k=>rb.T[k].from===i).map(k=>({id:'ra-'+k}))}),source:S+' Ex. 3.3, 3.9'})
 const rAct:Record<string,XYZ>={hs:[RX-8.6,1.3,-10],hw:[RX-9.4,1.3,-2.6],ls:[RX+8.6,1.3,-10],lw:[RX+9.4,1.3,-2.6],lre:[RX,1.3,-2.2]}
 const rName:Record<string,string>={hs:'search',hw:'wait',ls:'search',lw:'wait',lre:'recharge'}
 for(const k of ROBOT_KEYS){
  const t=rb.T[k],[x,y,z]=rAct[k]
  add({id:'ra-'+k,label:rName[k],shape:'sphere',quantity:'custom',max:1e-9,at:[x,y,z],size:[.9,.9],cols:1,values:[1],thickness:.9,gap:0,priority:-1,caption:()=>'',source:S+' Ex. 3.3',
   detail:()=>({name:'q*('+(t.from?'low':'high')+', '+rName[k]+')',value:fmt(rb.q[k],3),
    how:'Expected reward '+fmt(t.mean,2)+' + γ × ('+t.p.map((p,j)=>fmt(p,2)+'·v*('+['high','low'][j]+')').join(' + ')+'). '+(Math.abs(rb.q[k]-rb.v[t.from])<1e-9?'Optimal here.':'Not optimal here.'),
    inputs:[{id:'rstate',index:t.from}]})})
  tints['ra-'+k]=()=>Math.abs(rb.q[k]-rb.v[t.from])<1e-9?'ink':'pale'
  paths.push({id:'rs-'+k,from:{id:'rstate',index:t.from},to:{id:'ra-'+k},flow:false,strength:.5})
  t.p.forEach((p,j)=>{
   if(p<=0)return
   const a=rAct[k],b=rState[j]
   const mid:XYZ=[(a[0]+b[0])/2+(j===t.from?(a[0]-b[0])*.4:0),3.4+(j!==t.from?1.6:0),(a[2]+b[2])/2+(j!==t.from?(k==='lre'?1.6:-2.2):(a[2]-b[2])*.5)]
   paths.push({id:'rp-'+k+j,from:{id:'ra-'+k},to:{id:'rstate',index:j},via:[mid],strength:p,flow:true,
    detail:()=>({name:'p('+['high','low'][j]+' | '+(t.from?'low':'high')+', '+rName[k]+')',value:fmt(p,2),how:'Reward on this arrow: '+fmt(t.rew[j],2)+'.'})})
  })
 }

 // ================================================================ 5 · Gridworld (S&B Example 3.5, 3.8)
 const gr=c.grid
 add({id:'gridbase',label:'',quantity:'rest',at:[19,.5,-21],size:[9.6,9.6],cols:1,values:[1],thickness:1,gap:0,priority:-1,caption:()=>'',
  detail:()=>({name:'Gridworld',value:'',how:'5 × 5 grid. Moves N, E, S, W. Off-grid: stay, −1. From A: +10 to A′. From B: +5 to B′.'})})
 add({id:'gridR',label:'v_π random',quantity:'signed',at:[19,1,-21],size:[9,9],cols:5,values:gr.random,gap:.1,priority:3,source:S+' Fig. 3.2',
  height:(_,v)=>Math.max(.05,Math.abs(v)*.42)*Math.sign(v||1),caption:(_,v)=>fmt(v,1),
  detail:i=>({name:'v_π('+gridName(i)+')',value:fmt(gr.random[i],3),
   how:'Equiprobable random policy, γ = 0.9, solved as a 25-equation linear system (3.14). Printed in the book as '+fmt(gr.random[i],1)+'.'+(i===12?' Check (Ex. 3.14): 0.9 × (2.3 + 0.4 − 0.4 + 0.7)/4 = 0.675 ≈ 0.7.':i===1?' Below 10: from A the boat lands on A′, near the bottom edge.':i===3?' Above 5: B′ is close to A and B.':''),
   inputs:neighbours(i).map(j=>({id:'gridR',index:j}))})})
 add({id:'gridS',label:'v* · optimal',quantity:'custom',max:1e-9,at:[31,0,-21],size:[9,9],cols:5,values:gr.optimal,gap:.1,priority:3,source:S+' Fig. 3.5',
  height:(_,v)=>v*.15,caption:(_,v)=>fmt(v,1),
  detail:i=>({name:'v*('+gridName(i)+')',value:fmt(gr.optimal[i],3),
   how:'Bellman optimality equation, γ = 0.9: the best of the four moves, reward + 0.9 × v*(next). Arrows mark every move that attains the max.'+(i===1?' Exactly 10/(1 − 0.9⁵) = 24.419: jump from A, walk back up in four steps, repeat (Ex. 3.24).':''),
   inputs:neighbours(i).map(j=>({id:'gridS',index:j}))})})
 tints.gridS=()=>'marine'

 // ================================================================ 6 · Golf (S&B Examples 3.6, 3.7): schematic course, our geometry
 const gf=c.golf,GW=gf.w,GH=gf.h,sand=new Set(gf.sand)
 const strokes=(v:number|null)=>v===null?0:-v
 const golfCell=(i:number)=>'('+(i%GW)+', '+Math.floor(i/GW)+')'
 add({id:'golfP',label:'v_putt · always putt',quantity:'custom',max:1e-9,at:[-26,0,-24.6],size:[19.2,7.2],cols:GW,values:gf.vputt.map(v=>v===null?0:v),gap:.06,priority:3,source:S+' Fig. 3.3 (shape)',
  height:(i,v)=>sand.has(i)?.05:Math.max(.05,strokes(v)*.34),caption:(i,v)=>sand.has(i)?'':String(v),
  detail:i=>({name:'v_putt'+golfCell(i),value:sand.has(i)?'−∞':String(gf.vputt[i]),
   how:sand.has(i)?'Sand: the putter never gets out, so the value is −∞.':'−1 per stroke. On the green (within '+gf.green+' of the hole) one putt sinks it. Elsewhere a putt reaches up to '+gf.putt+' cells, so value = −1 + best value within putting range.'})})
 tints.golfP=i=>sand.has(i)?'sand':(gf.vputt[i]??0)%2?'marine':'pale'
 add({id:'golfD',label:'q*(s, driver) · drive first',quantity:'custom',max:1e-9,at:[-26,0,-15.6],size:[19.2,7.2],cols:GW,values:gf.qdrive,gap:.06,priority:3,source:S+' Fig. 3.3 (shape)',
  height:(_,v)=>Math.max(.05,-v*.34),caption:(_,v)=>String(v),
  detail:i=>({name:'q*('+golfCell(i)+', driver)',value:String(gf.qdrive[i]),
   how:'Commit to one drive (reach '+gf.drive+', sinks only within '+gf.cup+' of the hole), then play optimally with either club. From the tee: drive, drive, putt = −3.'})})
 tints.golfD=i=>gf.qdrive[i]%2?'marine':'pale'
 for(const p of paths)if(p.detail){const d=p.detail;p.detail=(i:number)=>tidy(d(i))}
 return {blocks,paths,tints}
}
export function gridName(i:number){
 const named:Record<number,string>={1:'A',3:'B',21:'A′',13:'B′'}
 return named[i]??'row '+(Math.floor(i/5)+1)+', col '+(i%5+1)
}
function neighbours(i:number){
 const y=Math.floor(i/5),x=i%5,out:number[]=[]
 for(const [dy,dx] of [[-1,0],[0,1],[1,0],[0,-1]]){const a=y+dy,b=x+dx;if(a>=0&&a<5&&b>=0&&b<5)out.push(a*5+b)}
 return out
}
export type Built=ReturnType<typeof build>
export const policyCodes=POLICIES
export type {Ref}
