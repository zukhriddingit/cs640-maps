// Pure computations for the map. Everything numeric comes from data/intro.json (sim/build.py)
// or is computed here from it. No DOM, no three.js.
import raw from '../data/intro.json'

type Spell={typo:string,source:string,known:boolean,ins:number[][],sub:number[][],dele:number[],swap:number[],found:string[],candidates:number}
type Signs={label:number[],raw:number[],constancy:number[]}
export const D=raw as unknown as {
  chess:{perft:number[],fan3:number[][],leaf4:number[][],first:string[],reply:string[]}
  sockets:{cols:number,rows:number,samples:number[],complete:number,expected:number}
  spell:Spell[]
  signs:{rare:Signs,even:Signs,auc:Record<string,number>,aucRare:Record<string,number>}
  handout:{tp:number,fn:number,fp:number,tn:number,accuracy:number,recall:number,precision:number,specificity:number,allNegative:number,f1:number}
  grades:{letters:string[],thresholds:number[],need:number[]}
  go:number[]
  hmm:{typed:string,decoded:string,letters:string,path:number[],score:number[][],chars:number,pairs:number}
}
export const ALPHA='abcdefghijklmnopqrstuvwxyz'

export type State={
  spell:number      // which misspelling
  sys:number        // definitions chooser
  set:number        // 0 rare (1 in 100), 1 even
  clf:number        // 0 raw colour, 1 colour constancy
  flip:number       // 1 inverts the detector's output
  thr:number        // threshold ×100
  hand:number       // 1 shows the handout's fixed confusion matrix
  depth:number      // chess plies 1..5
  t:number          // translation samples seen
  shared:number     // 1 = one shared (convolutional) detector
  eliza:number      // index of the Eliza line shown
  msg:number        // imitation game: messages sent so far
  reveal:number     // imitation game: 1 shows who is who
  note:number       // Chinese room: which note is passed in
}
export const initial=():State=>({spell:0,sys:0,set:0,clf:0,flip:0,thr:50,hand:1,depth:4,t:60,shared:0,eliza:0,msg:6,reveal:0,note:0})

export const fmt=(v:number,d=3)=>Number.isFinite(v)?(+v.toFixed(d)).toString():'—'
export const pct=(v:number)=>Number.isFinite(v)?Math.round(v*100)+'%':'—'
export const big=(n:number)=>n.toLocaleString('en-US')

// ---------------------------------------------------------------- scorecard
export type Counts={tp:number,fn:number,fp:number,tn:number}
export function detector(s:State){
  const set=s.set?D.signs.even:D.signs.rare
  const base=s.clf?set.constancy:set.raw
  const scores=s.flip?base.map(v=>1-v):base
  return {labels:set.label,scores}
}
export function counts(s:State):Counts{
  if(s.hand)return {tp:D.handout.tp,fn:D.handout.fn,fp:D.handout.fp,tn:D.handout.tn}
  const {labels,scores}=detector(s),t=s.thr/100
  const c={tp:0,fn:0,fp:0,tn:0}
  scores.forEach((v,i)=>{
    const pos=v>=t
    if(labels[i])pos?c.tp++:c.fn++
    else pos?c.fp++:c.tn++
  })
  return c
}
export function metrics(c:Counts){
  const P=c.tp+c.fn,N=c.fp+c.tn
  const tpr=c.tp/P,fpr=c.fp/N,precision=c.tp/(c.tp+c.fp)
  const f1=2*precision*tpr/(precision+tpr)
  return {tpr,fpr,precision,specificity:c.tn/N,accuracy:(c.tp+c.tn)/(P+N),f1,P,N}
}
/** ROC: one point per distinct threshold, from (0,0) to (1,1). */
export function roc(s:State){
  const {labels,scores}=detector(s)
  const order=scores.map((v,i)=>[v,labels[i]]).sort((a,b)=>b[0]-a[0])
  const P=labels.filter(Boolean).length,N=labels.length-P
  const pts:[number,number][]=[[0,0]]
  let tp=0,fp=0
  for(let i=0;i<order.length;i++){
    order[i][1]?tp++:fp++
    if(i===order.length-1||order[i+1][0]!==order[i][0])pts.push([fp/N,tp/P])
  }
  let area=0
  for(let i=1;i<pts.length;i++)area+=(pts[i][0]-pts[i-1][0])*(pts[i][1]+pts[i-1][1])/2
  return {pts,area}
}
/** Histogram of detector scores, 25 bins, one row per true class (row 0 = stop signs). */
export const BINS=25
export function histogram(s:State){
  const {labels,scores}=detector(s)
  const h=new Array(2*BINS).fill(0)
  scores.forEach((v,i)=>{h[(labels[i]?0:BINS)+Math.min(BINS-1,Math.floor(v*BINS))]++})
  return h
}

// ---------------------------------------------------------------- sockets (translation invariance)
export function sockets(t:number,shared:boolean){
  const {cols,rows,samples}=D.sockets,n=cols*rows
  const seen=new Array(n).fill(0)
  for(let k=0;k<t;k++)seen[samples[k]]=1
  if(shared&&t>0)seen.fill(1)
  return {seen,covered:seen.reduce((a,b)=>a+b,0),n,last:t>0?samples[t-1]:-1}
}
/** Positions covered after each of a log-spaced set of sample counts. */
export const ticks=Array.from({length:32},(_,i)=>Math.round(Math.pow(4096,i/31)))
export function coverage(shared:boolean){
  return ticks.map(t=>sockets(t,shared).covered)
}

// ---------------------------------------------------------------- chess
export function perftAt(depth:number){return D.chess.perft[depth-1]}
export const CHAMPION=200_000_000   // McCarthy §3: positions per second to beat a world champion by brute force

// ---------------------------------------------------------------- Eliza
// A small DOCTOR-style script (Weizenbaum 1966): keyword, decomposition, reassembly. Real
// pattern matching; no understanding. Rules are tried in order; the first match answers.
type Rule={key:string,pattern:RegExp,reply:(m:RegExpMatchArray)=>string}
const reflect=(t:string)=>t.replace(/[.!?]+$/,'').split(/\s+/).map(w=>({i:'you',me:'you',my:'your',am:'are',you:'I',your:'my',are:'am',"i'm":'you are',myself:'yourself'} as Record<string,string>)[w.toLowerCase()]??w).join(' ')
export const rules:Rule[]=[
  {key:'hello',pattern:/^(hi|hello)\b/i,reply:()=> 'How do you do? What brings you to see me?'},
  {key:'can you',pattern:/^can you (.*)/i,reply:m=>'Why do you say can I '+reflect(m[1])+'?'},
  {key:"aren't you",pattern:/^aren'?t you (.*)/i,reply:m=>'Why are you interested in whether I am '+reflect(m[1])+' or not?'},
  {key:'i am',pattern:/\bi am (.*)/i,reply:m=>'Is it because you are '+reflect(m[1])+' that you came to me?'},
  {key:'i feel',pattern:/\bi feel (.*)/i,reply:m=>'Do you often feel '+reflect(m[1])+'?'},
  {key:'mother',pattern:/\b(mother|father|family)\b/i,reply:m=>'Tell me more about your '+m[1].toLowerCase()+'.'},
  {key:'because',pattern:/\bbecause\b/i,reply:()=> 'Is that the real reason?'},
  {key:'computer',pattern:/\b(computer|machine|ai|artificial)\b/i,reply:()=> 'Do computers worry you?'},
  {key:'yes',pattern:/^(yes|yeah)\b/i,reply:()=> 'I see. Well, what makes you believe this is so?'},
  {key:'(none)',pattern:/.*/,reply:()=> 'Please go on.'}
]
export function eliza(input:string){
  const text=input.trim()
  for(const [i,r] of rules.entries()){
    const m=text.match(r.pattern)
    if(m)return {rule:i,reply:r.reply(m)}
  }
  return {rule:rules.length-1,reply:'Please go on.'}
}
export const elizaLines=[
  'Hi, I am in CS 640 learning about artificial intelligence.',
  'Can you tell me about the Turing test?',
  "Aren't you an artificial intelligence?",
  'I feel nobody understands me.',
  'Yes.',
  'My mother says I work too hard.',
  'The weather was nice today.'
]

// ---------------------------------------------------------------- spelling
export function candidate(sp:Spell,kind:'ins'|'sub'|'dele'|'swap',i:number){
  const w=sp.typo,n=w.length
  if(kind==='ins'){const r=Math.floor(i/(n+1)),p=i%(n+1);return w.slice(0,p)+ALPHA[r]+w.slice(p)}
  if(kind==='sub'){const r=Math.floor(i/n),p=i%n;return w.slice(0,p)+ALPHA[r]+w.slice(p+1)}
  if(kind==='dele')return w.slice(0,i)+w.slice(i+1)
  return w.slice(0,i)+w[i+1]+w[i]+w.slice(i+2)
}

// ---------------------------------------------------------------- the imitation game
// The judge C sends each question to both hidden players. X is the machine: its replies are produced by the
// ELIZA rules above, live. Y is a person; those replies are written for this map.
export const rounds:{ask:string,human:string}[]=[
  {ask:'Hello, who are you?',human:'Hi, a student. I signed up for this experiment.'},
  {ask:'Can you add 34 and 57?',human:'91. Is that a trick question?'},
  {ask:'Are you a machine?',human:'No! Though I am typing like one.'},
  {ask:'I feel you are dodging my questions.',human:'Sorry, I answered all three of them.'}
]
export const transcript=rounds.flatMap(r=>[
  {who:'C' as const,text:r.ask},
  {who:'X' as const,text:eliza(r.ask).reply},
  {who:'Y' as const,text:r.human}
])

// ---------------------------------------------------------------- the Chinese room
// Exact-match rule book, with a fallback rule. The operator compares shapes only; the glosses are for you.
export const book:{q:string,a:string,gq:string,ga:string}[]=[
  {q:'你好吗？',a:'我很好，谢谢。',gq:'How are you?',ga:'I am fine, thanks.'},
  {q:'你叫什么名字？',a:'我叫小王。',gq:'What is your name?',ga:'My name is Xiao Wang.'},
  {q:'你懂中文吗？',a:'当然懂。',gq:'Do you understand Chinese?',ga:'Of course I do.'},
  {q:'今天天气怎么样？',a:'今天天气很好。',gq:'How is the weather today?',ga:'The weather is fine today.'},
  {q:'＊',a:'请再说一遍。',gq:'anything else',ga:'Please say that again.'}
]
export const notes=['你懂中文吗？','你好吗？','你叫什么名字？','今天天气怎么样？','你喜欢下棋吗？']
export const noteGloss=['Do you understand Chinese?','How are you?','What is your name?','How is the weather today?','Do you like chess?']
export function lookup(note:string){
  const i=book.findIndex(r=>r.q===note)
  return i<0?book.length-1:i
}
