// The map's mutable state: one bandit lab, one planner, one LinUCB run, one off-switch belief.
import {Agent,Ensemble,defaults,strategyNames,type Config} from './bandit.ts'
import {forward,regression,horizon,factoredHorizon,causalLinks,type State,type Goal,type Domain} from './planner.ts'
import {linucb} from './linucb.ts'
import testbed from '../data/testbed.json'
import planningData from '../data/planning.json'

export type Board='live'|'fig22'|'fig23'|'fig24'|'fig25'|'fig26'|'ex25'|'agent'
export type Run={label:string,cfg:Config,e:Ensemble}
export const lab={
  cfg:{...defaults} as Config,
  agent:new Agent({...defaults},7),
  seed:7,
  runs:[] as Run[],
  running:undefined as Run|undefined,
  board:'live' as Board,
  truth:false,
  // planner (Fig 6.2's start; goal: no coffee wanted, no mail waiting, mail delivered)
  start:{loc:0,RHC:false,SWC:true,MW:true,RHM:false} as State,
  goal:{SWC:false,MW:false,RHM:false} as Goal,
  domain:{oneHand:false,noCcw:false} as Domain,
  astar:false,
  reveal:1,            // fraction of the forward search order lit on the tower
  robAt:-1,            // index along the plan where Rob stands; -1 = start
  k:3,factored:false,
  // Russell
  mu:.4,sigma:1,
  // contextual
  delta:.1,round:250,linSeed:3,clue:true,dessertTruth:false,
}
export const data={testbed,planning:planningData}
export const hooks={update:()=>{},go:(_i:number)=>{}}
export const plannerResult=()=>forward(lab.start,lab.goal,lab.domain,lab.astar)
export const regressionResult=()=>regression(lab.start,lab.goal,lab.domain)
export const cspResult=()=>lab.factored?{solutions:factoredHorizon(lab.start,lab.goal,lab.domain,lab.k),nodes:0}:horizon(lab.start,lab.goal,lab.domain,lab.k)
export const popExample=()=>causalLinks(data.planning.pop.init.RLoc==='lab'?{loc:2,RHC:false,SWC:true,MW:true,RHM:false}:lab.start,
  data.planning.pop.plan,{SWC:false,MW:false},{oneHand:false,noCcw:false})
let linCache:{key:string,run:ReturnType<typeof linucb>}|undefined
export function linRun(){
  const key=lab.delta+':'+lab.linSeed
  if(linCache?.key!==key)linCache={key,run:linucb(250,lab.delta,lab.linSeed)}
  return linCache.run
}
export function resetAgent(){lab.agent=new Agent({...lab.cfg},lab.seed)}
export function runLabel(c:Config){
  const s=strategyNames[c.strategy]
  const p=c.strategy==='eps'?' ε='+c.eps:c.strategy==='ucb'?' c='+(Math.abs(c.c-Math.SQRT2)<1e-9?'√2':c.c):c.strategy==='optimistic'?' Q₁='+c.q1:c.strategy==='gradient'?' α='+(c.alpha||.1)+(c.baseline?'':' no baseline'):''
  return s+p+(c.alpha&&c.strategy!=='gradient'&&c.strategy!=='optimistic'?' α='+c.alpha:'')+(c.drift?' drifting':'')
}
/** Start a fresh ensemble of agents with the current configuration. Keeps the last three for comparison. */
export function startRun(M=2000,T=1000){
  const cfg={...lab.cfg,means:lab.cfg.means.slice()}
  const run={label:runLabel(cfg),cfg,e:new Ensemble(cfg,M,T,lab.seed*31+lab.runs.length)}
  lab.runs=[run,...lab.runs.filter(r=>r.e.done&&sameArms(r.cfg,cfg))].slice(0,4)
  lab.running=run;lab.board='live'
  return run
}
export const sameArms=(a:Config,b:Config)=>a.testbed===b.testbed&&a.drift===b.drift&&(a.testbed||a.means.join()===b.means.join())
/** Off-switch game (Russell): value of acting now, switching off, and deferring to a human who knows U. */
export function offSwitch(mu=lab.mu,sigma=lab.sigma){
  const z=mu/sigma,phi=Math.exp(-z*z/2)/Math.sqrt(2*Math.PI),Phi=cdf(z)
  return {act:mu,off:0,defer:mu*Phi+sigma*phi,pOff:1-Phi}
}
function cdf(z:number){
  // Abramowitz-Stegun 7.1.26 via erf, |error| < 1.5e-7
  const t=1/(1+.3275911*Math.abs(z)/Math.SQRT2),y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-z*z/2)
  return z>=0?(1+y)/2:(1-y)/2
}
