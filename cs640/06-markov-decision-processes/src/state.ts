import {initialMDP,induced,evaluate,wake,monteCarlo,runningMean,checkpoints,history,qFrom,league,robotSolve,returnsOf,n,type MDP,type Robot} from './model.ts'
import ref from '../data/reference.json'

export type State={
 mdp:MDP
 episodes:number      // Monte Carlo voyages per island
 seed:number
 start:number         // island for the voyage tape and the backup diagram
 memory:number        // 0 Markov wind, 1 wind with momentum, 2 momentum + last move in the state
 opt:number           // backup diagram: 0 average over the policy, 1 max over actions
 reveal:number        // wake rows revealed (0..16)
 shown:number         // Monte Carlo checkpoints revealed (0..60)
 tape:number          // 0 sampled voyage, 1 typed rewards
 typed:number[]       // typed reward sequence
 typedGamma:number
 back:number          // returns computed so far, from the end (0..13)
 robot:Robot
 grid:number          // 0 random policy, 1 optimal
}
export function initial():State{
 return {mdp:initialMDP(),episodes:2000,seed:640,start:0,memory:0,opt:0,reveal:16,shown:60,tape:0,
  typed:[-1,2,6,3,2],typedGamma:.5,back:13,robot:{alpha:.7,beta:.4,rs:2,rw:.5,gamma:.8},grid:0}
}
export const TAPE=12
export const K=16

let mcCache:{key:string,value:ReturnType<typeof monteCarlo>}|undefined
let histCache:{key:string,value:ReturnType<typeof history>}|undefined
export function compute(s:State){
 const m=s.mdp,{P,R}=induced(m)
 const v=evaluate(P,R,m.gamma)
 const finite=!!v&&v.every(Number.isFinite)
 const value=finite?v!:[0,0,0]
 const wakes=Array.from({length:n},(_,i)=>wake(P,R,m.gamma,i,K))
 const key=JSON.stringify([m,s.episodes,s.seed])
 if(mcCache?.key!==key)mcCache={key,value:monteCarlo(m,s.episodes,s.seed)}
 const mc=mcCache.value
 const marks=checkpoints(s.episodes)
 const running=mc.returns.map(r=>runningMean(r))
 const hk=JSON.stringify([P,s.memory])
 if(histCache?.key!==hk)histCache={key:hk,value:history(P,s.memory?.6:0,40000,6406)}
 const hist=histCache.value
 const q=qFrom(m,value)
 const L=league(m)
 const robot=robotSolve(s.robot)
 // The voyage tape: the first sampled voyage from the chosen island, or rewards the student typed.
 let rewards:number[],states:number[]|undefined,actions:number[]|undefined,g:number,G:number[]
 if(s.tape===0){
  const f=mc.first[s.start]
  rewards=f.rewards;states=f.states;actions=f.actions;g=m.gamma
  G=returnsOf(rewards,g)
 }else{
  rewards=s.typed;g=s.typedGamma;G=returnsOf(rewards,g)
 }
 return {P,R,v:value,finite,wakes,mc,marks,running,hist,q,L,robot,tape:{rewards,states,actions,g,G},grid:ref.grid,golf:ref.golf}
}
export type Computed=ReturnType<typeof compute>

// ---- URL state: compact and validated
const r2=(x:number)=>Math.round(x*1000)/1000
export function encode(s:State){
 const m=s.mdp
 return [...m.P.flat(2),...m.R.flat(),m.gamma,...m.pi,s.episodes,s.seed,s.start,s.memory,s.opt,s.tape,s.typedGamma,
  s.robot.alpha,s.robot.beta,s.robot.rs,s.robot.rw,s.robot.gamma,s.grid].map(r2).join('_')+'~'+s.typed.map(r2).join('_')
}
export function decode(text:string,into:State){
 const [a,b]=text.split('~')
 const x=a.split('_').map(Number)
 if(x.length!==18+6+1+3+7+5+1||x.some(v=>!Number.isFinite(v)))return false
 const P=[0,1].map(k=>[0,1,2].map(i=>x.slice(k*9+i*3,k*9+i*3+3)))
 if(P.some(a=>a.some(r=>r.some(p=>p<0||p>1)||Math.abs(r.reduce((t,p)=>t+p,0)-1)>.01)))return false
 const R=[x.slice(18,21),x.slice(21,24)]
 if(R.flat().some(r=>Math.abs(r)>20))return false
 const gamma=x[24],pi=x.slice(25,28)
 if(gamma<0||gamma>.99||pi.some(p=>p<0||p>1))return false
 const [episodes,seed,start,memory,opt,tape,typedGamma,alpha,beta,rs,rw,rg,grid]=x.slice(28)
 if(![100,500,2000,10000].includes(episodes)||start<0||start>2||![0,1,2].includes(memory)||![0,1].includes(opt)||![0,1].includes(tape)||![0,1].includes(grid))return false
 if(typedGamma<0||typedGamma>1||alpha<0||alpha>1||beta<0||beta>1||rg<0||rg>.99)return false
 const typed=(b??'').split('_').filter(Boolean).map(Number)
 if(typed.length>TAPE||typed.some(v=>!Number.isFinite(v)||Math.abs(v)>100))return false
 Object.assign(into,{mdp:{P,R,gamma,pi},episodes,seed,start,memory,opt,tape,typedGamma,typed:typed.length?typed:into.typed,
  robot:{alpha,beta,rs,rw,gamma:rg},grid})
 return true
}
