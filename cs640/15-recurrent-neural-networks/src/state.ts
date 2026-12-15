// The one shared run: what the student typed and every number the scene derives from it.
import charData from '../data/char.json'
import recallData from '../data/recall.json'
import {rnnRun,lstmRun,rnnBptt,lstmBptt,perturb,sampleRnn,softmax,taskInput,radius,type RnnP,type LstmP,type RnnStep,type LstmStep} from './model.ts'

export const CH=charData as unknown as {
 abc:string,corpusChars:number,trainChars:number,valChars:number,steps:number,seqLen:number,batch:number,hidden:number,
 rnn:{P:RnnP,curve:[number,number][],snaps:{iter:number,sample:string,val:number}[],params:number,gnorm:number[]},
 lstm:{P:LstmP,curve:[number,number][],snaps:{iter:number,sample:string,val:number}[],params:number,gnorm:number[]},
 windows:{k:number,val:number,contexts:number,table:number}[],
 units:Record<'rnn'|'lstm',{feature:string,unit:number,r:number,strong:number}[]>,
 probes:Record<'rnn'|'lstm',{text:string,h_last:number[],logits_last:number[]}[]>
}
export const RC=recallData as unknown as {
 abc:string,noise:number,gaps:number[],acc:{rnn:number[][],lstm:number[][]},curves:Record<string,[number,number][]>,
 laneT:number,lane:{x:number[][],target:number,seeds:{rnn:number,lstm:number},rnn:{loss:number,p:number[],dh:number[]},lstm:{loss:number,p:number[],dh:number[],dc:number[]}},
 seeds:number[],steps:number,rnn:RnnP,lstm:LstmP
}
export const ABC=CH.abc
export const H=CH.hidden
export const MAXLEN=28
export const show=(c:string)=>c===' '?'␣':c
export const clean=(s:string)=>s.toLowerCase().replace(/[‘’]/g,"'").split('').filter(c=>ABC.includes(c)).join('').slice(0,MAXLEN)
export const ids=(s:string)=>s.split('').map(c=>ABC.indexOf(c))

export const PRESETS:[string,string][]=[
 ['the clouds are in the sky','Olah: a short gap'],
 ['hello','Karpathy: hello'],
 ['i grew up in france','Olah: a long gap'],
 ['recurrent networks','Any text'],
]

export type State={
 text:string, t:number,
 scale:number, linear:boolean, a:number, clip:boolean,
 first:number, T:number, nseed:number, back:number,
 temp:number, seed:number,
 unit:number, window:number, flip:number,
}
export function initial():State{
 return {text:PRESETS[0][0],t:6,scale:1,linear:false,a:.9,clip:false,first:RC.lane.target,T:RC.laneT,nseed:0,back:99,temp:.8,seed:7,unit:-1,window:3,flip:-1}
}
export type Computed={
 n:number, x:number[], rnn:RnnStep[], lstm:LstmStep[],
 loss:number[],
 diff:number[]|undefined,
 lane:{x:number[][],target:number,rnn:ReturnType<typeof rnnBptt>,lstm:ReturnType<typeof lstmBptt>,ratioR:number[],ratioL:number[],ak:number[],clipped:number[]|undefined,norm:number},
 next:number[], gen:number[]
}
export function compute(st:State):Computed{
 const x=ids(st.text),n=x.length
 const rnn=rnnRun(CH.rnn.P,x),lstm=lstmRun(CH.lstm.P,x)
 const loss=rnn.slice(0,-1).map((s,t)=>-Math.log(s.p[x[t+1]]))
 const diff=st.flip>=0&&n>1?perturb(CH.rnn.P,x,st.flip):undefined
 // noise seed 0 with the trained length and symbol is the exact sequence torch exported (check.mjs compares it)
 const lx=st.nseed===0&&st.T===RC.laneT&&st.first===RC.lane.target?RC.lane.x:taskInput(st.first,st.T,st.nseed,RC.noise)
 const target=st.first
 const R=rnnBptt(RC.rnn,lx,target,{scale:st.scale,linear:st.linear})
 const L=lstmBptt(RC.lstm,lx,target)
 const T=st.T
 const ratioR=R.dh.map(v=>v/(R.dh[T-1]||1)),ratioL=L.dc.map(v=>v/(L.dc[T-1]||1))
 const ak=ratioR.map((_,t)=>st.a**(T-1-t))
 // Clipping rescales the whole gradient when its norm passes a threshold (here 5× the last step's).
 const total=Math.sqrt(R.dh.reduce((s,v)=>s+v*v,0)),thr=5*(R.dh[T-1]||1)
 const clipped=st.clip&&total>thr?R.dh.map(v=>v*thr/total/(R.dh[T-1]||1)):undefined
 const last=rnn[n-1]
 const next=last?softmax(last.logits,st.temp):softmax(CH.rnn.P.by,st.temp)
 const gen=sampleRnn(CH.rnn.P,x,40,st.temp,st.seed)
 return {n,x,rnn,lstm,loss,diff,lane:{x:lx,target,rnn:R,lstm:L,ratioR,ratioL,ak,clipped,norm:total},next,gen}
}

// URL state: compact and validated.
export function encode(st:State){
 return [st.text,st.t,st.scale,+st.linear,st.a,+st.clip,st.first+'.'+st.T+'.'+st.nseed,st.temp,st.seed,st.unit,st.window,st.flip].map(v=>encodeURIComponent(String(v))).join('~')
}
export function decode(s:string,st:State){
 const p=s.split('~').map(decodeURIComponent)
 if(p.length!==12)return false
 const num=(i:number,lo:number,hi:number)=>{const v=Number(p[i]);return Number.isFinite(v)&&v>=lo&&v<=hi?v:undefined}
 const text=clean(p[0]),rc=p[6].split('.').map(Number)
 if(!text.length||rc.length!==3||!(rc[0]>=0&&rc[0]<=3&&rc[1]>=2&&rc[1]<=MAXLEN&&rc[2]>=0&&rc[2]<1e9)||rc.some(v=>!Number.isInteger(v)))return false
 const v=[num(1,0,MAXLEN-1),num(2,.1,5),num(3,0,1),num(4,.5,1.5),num(5,0,1),num(7,.05,3),num(8,0,1e9),num(9,-1,H-1),num(10,0,8),num(11,-1,ABC.length-1)]
 if(v.some(x=>x===undefined))return false
 Object.assign(st,{text,t:Math.min(v[0]!,text.length-1),scale:v[1],linear:!!v[2],a:v[3],clip:!!v[4],first:rc[0],T:rc[1],nseed:rc[2],temp:v[5],seed:v[6],unit:v[7],window:v[8],flip:v[9]})
 return true
}

export const RHO=radius(RC.rnn.Whh)
