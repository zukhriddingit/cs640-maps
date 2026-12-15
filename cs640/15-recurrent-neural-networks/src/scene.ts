// The architecture: one trained character RNN unrolled along time (x), with the LSTM belt,
// the gradient lane and the side zones laid out around it. Pure layout from State + Computed.
import type {Block,Path,XYZ,Ref} from '../../../engine/index.ts'
import {CH,RC,ABC,H,show,RHO,type State,type Computed} from './state.ts'
import {fmt} from './model.ts'

export const FAMILY='#7A3E6E'
export const DX=1.5
export const Y0=1.0, CELL=.36, HH=H*CELL           // hidden column: 32 cells
export const YO=Y0+HH+.75, OCELL=.24, HO=ABC.length*OCELL  // next-character column
export const YL=YO+HO+.55                          // loss bars
export const ZB=5.4, ZO=10.4, ZG=16.2              // belt, opened cell, gradient lane
// lane rows, front to back: the task tiles, vanilla, LSTM, then the tall white aᵏ row so it hides nothing
export const ZQ=ZG+1.35, ZR=ZG, ZL=ZG-1.4, ZA=ZG-2.9
export const XL=-9.5                               // the rolled-up network
export const XW=-9, ZW=12.5                        // fixed windows (front left)
export const BARS=6.6                              // lane bar height for the full log range
export const xs=(t:number)=>t*DX
export type Tone='family'|'ink'|'rest'|'error'|'pale'
/** A tone, or a continuous mix: {gate: 0…1} runs white → plum, {signed: −1…1} runs white → cobalt / vermilion. */
export type Mix={gate:number}|{signed:number}
export type Tints=Record<string,(i:number)=>Tone|Mix|undefined>
const gate=(v:number[]):(i:number)=>Mix=>i=>({gate:v[i]})
const signed=(v:number[],peak:number):(i:number)=>Mix=>i=>({signed:Math.max(-1,Math.min(1,v[i]/(peak||1)))})
export type Zone={name:string,step:string,at:(c:Computed)=>XYZ}
export const zones:Zone[]=[
 {name:'Fixed windows',step:'How large should the window be?',at:()=>[XW,0,ZW+2.2]},
 {name:'The loop',step:'A network with a loop',at:()=>[XL,0,1.6]},
 {name:'Unrolled through time',step:'Unroll the loop',at:c=>[xs(c.n-1)/2,YL+2.6,0]},
 {name:'Inputs and outputs',step:'Five shapes of input and output',at:c=>[xs(c.n)+10.3,0,1.6]},
 {name:'Gradients through time',step:'Backpropagation through time',at:c=>[xs(c.lane.x.length-1)/2,0,ZG+2.2]},
 {name:'LSTM belt',step:'A conveyor belt with valves',at:c=>[xs(c.n-1)*.78,0,ZB+2.6]},
 {name:'Writing',step:'Sampling and temperature',at:c=>[xs(c.n)+10.3,0,ZW+2.2]},
]
export const lsym=['A','B','C','D']
const peak=(m:number[][])=>Math.max(...m.flat().map(Math.abs))
const WPEAK={xh:peak(CH.rnn.P.Wxh),hh:peak(CH.rnn.P.Whh),hy:peak(CH.rnn.P.Why)}
const POOL=Array.from({length:64},(_,k)=>{let s=0;for(let a=0;a<4;a++)for(let b=0;b<4;b++)s+=CH.rnn.P.Whh[4*Math.floor(k/8)+a][4*(k%8)+b];return s/16})
const POOLPEAK=Math.max(...POOL.map(Math.abs))
/** Log-scale bar: 10⁻⁶ is the floor, 1 sits at mid height, 10⁷ at the top. */
export const logBar=(r:number)=>Math.max(.04,Math.min(BARS,(Math.log10(Math.max(r,1e-12))+6)*BARS/13))

export function build(st:State,c:Computed){
 const blocks:Block[]=[],paths:Path[]=[],tints:Tints={}
 const n=c.n,T=c.lane.x.length,sel=Math.min(st.t,n-1)
 const ch=(t:number)=>ABC[c.x[t]]
 const prefix=(t:number)=>st.text.slice(0,t+1)
 const B=(b:Omit<Block,'color'>)=>{const x={color:FAMILY,...b} as Block;blocks.push(x);return x}
 const P=(p:Path)=>{paths.push(p)}
 const row=(id:string,i:number,len:number):Ref[]=>Array.from({length:len},(_,j)=>({id,index:i*len+j}))
 const all=(id:string,len:number):Ref[]=>Array.from({length:len},(_,j)=>({id,index:j}))

 // ---------------------------------------------------------------- 3 · unrolled RNN (landmark)
 for(let t=0;t<n;t++){
  const x=xs(t),S=c.rnn[t]
  B({id:'in'+t,label:'x'+(t+1)+" = '"+show(ch(t))+"'",quantity:'rest',at:[x,.3,0],size:[.95,.95],thickness:.6,cols:1,values:[1],
   caption:()=>show(ch(t)),priority:-1,
   detail:()=>({name:'x_'+(t+1)+' (input at step '+(t+1)+')',value:"'"+show(ch(t))+"'",
    how:'One-hot vector of length '+ABC.length+': a 1 at position '+c.x[t]+' (the alphabet is space, a–z, period, comma, apostrophe), zeros elsewhere. Multiplying W_xh by it just picks column '+c.x[t]+' of W_xh.'})})
  B({id:'h'+t,label:'h_t',quantity:'signed',max:1,plane:'xy',at:[x,Y0+HH/2,0],size:[.7,HH],thickness:.42,cols:1,values:S.h,priority:-1,
   detail:i=>({name:'h_'+(t+1)+'['+i+'] · hidden unit '+i+" after reading '"+prefix(t)+"'",value:fmt(S.h[i],4),
    how:'tanh( W_xh x_t + W_hh h_t−1 + b_h )['+i+'] = tanh( '+fmt(S.xin[i])+' + '+fmt(S.rec[i])+' + '+fmt(S.pre[i]-S.xin[i]-S.rec[i])+' ) = tanh('+fmt(S.pre[i])+'). '+(t===0?'h_0 is all zeros, so the middle term is 0.':'The middle term sums 32 products W_hh['+i+',j]·h_'+t+'[j].'),
    inputs:[{id:'in'+t},...(t?all('h'+(t-1),H):[]),...(t?row('Whh',i,H):[])]})})
  // Each plate between towers is the same W_hh, drawn pooled 4 × 4 (8 × 8 tiles) so the street stays light
  // enough for laptops; the loop zone on the left shows it in full.
  if(t>0)B({id:'w'+t,label:'W_hh',quantity:'signed',max:POOLPEAK,plane:'xy',at:[x-DX/2,Y0+HH/2,0],size:[.62,.62],thickness:.05,cols:8,values:POOL,priority:-2,version:'whh8',
   detail:k=>({name:'W_hh between steps '+t+' and '+(t+1)+', tile '+(Math.floor(k/8)+1)+','+(k%8+1),value:'mean '+fmt(POOL[k],3),
    how:'This plate is the same 32 × 32 recurrent matrix at every step, drawn as an 8 × 8 grid of 4 × 4 averages (rows '+4*Math.floor(k/8)+'–'+(4*Math.floor(k/8)+3)+', columns '+4*(k%8)+'–'+(4*(k%8)+3)+'). One set of parameters, used at every step. The full matrix is in the loop zone.',
    inputs:Array.from({length:16},(_,j)=>({id:'Whh',index:(4*Math.floor(k/8)+(j>>2))*H+4*(k%8)+(j&3)}))})})
  B({id:'y'+t,label:'ŷ'+(t+1),quantity:'share',plane:'xy',at:[x,YO+HO/2,0],size:[.7,HO],thickness:.3,cols:1,values:S.p,priority:-1,
   detail:k=>({name:"P(next = '"+show(ABC[k])+"' | '"+prefix(t)+"')",value:fmt(S.p[k],4),
    how:'softmax( W_hy h_'+(t+1)+' + b_y )['+k+']: score '+fmt(S.logits[k])+' → probability. The 30 probabilities in this column sum to 1.'+(t<n-1?" The text's next character is '"+show(ch(t+1))+"'.":''),
    inputs:all('h'+t,H)})})
  if(t<n-1){
   const L=c.loss[t]
   B({id:'L'+t,label:'loss',quantity:'error',at:[x,YL,0],size:[.42,.42],cols:1,values:[L],height:(_,v)=>Math.max(.05,v*.55),priority:-1,
    detail:()=>({name:'l(ŷ_'+(t+1)+', x_'+(t+2)+") · loss at step "+(t+1),value:fmt(L,3)+' nats',
     how:"−log P('"+show(ch(t+1))+"' | '"+prefix(t)+"') = −log "+fmt(c.rnn[t].p[c.x[t+1]],4)+'. The total loss is the sum over every step: L = Σ l = '+fmt(c.loss.reduce((a,b)=>a+b,0),3)+'.',
     inputs:[{id:'y'+t,index:c.x[t+1]}]})})
  }
  if(t>0)P({id:'hh'+t,from:{id:'h'+(t-1)},to:{id:'h'+t},strength:.9})
  P({id:'xh'+t,from:{id:'in'+t},to:{id:'h'+t,index:H-1},flow:false,strength:.35})
  P({id:'hy'+t,from:{id:'h'+t,index:0},to:{id:'y'+t,index:ABC.length-1},flow:false,strength:.35})
 }

 if(st.unit>=0){
  const u=st.unit,v=c.rnn.map(S=>S.h[u])
  B({id:'ub',label:'unit '+u,quantity:'custom',at:[xs(n-1)/2,0,1.75],size:[xs(n-1)+DX,.55],cols:n,values:v,height:(_,x)=>.06+(x+1)*1.1,gap:1-.55/DX,priority:-1,
   detail:i=>({name:'h_'+(i+1)+'['+u+'] after '+"'"+st.text.slice(0,i+1)+"'",value:fmt(v[i],3),how:'Hidden unit '+u+' of the street RNN, the unit most correlated with “just read a space” on held-out text (r = '+fmt(CH.units.rnn.find(x=>x.unit===u)?.r??NaN,2)+'). Bar height runs from −1 (floor) to +1; plum bars are positive.',inputs:[{id:'h'+i,index:u}]})})
  tints.ub=i=>v[i]>0?'family':'pale'
 }
 if(c.diff){
  const d=c.diff
  B({id:'dif',label:'‖h_t − h′_t‖',quantity:'custom',at:[xs(n-1)/2,0,1.75],size:[xs(n-1)+DX,.55],cols:n,values:d,height:(_,v)=>.04+v*.7,gap:1-.55/DX,priority:2,
   detail:i=>({name:'‖h_'+(i+1)+' − h′_'+(i+1)+'‖',value:fmt(d[i],3),how:"Distance between the hidden state for '"+st.text.slice(0,i+1)+"' and for the same text with its first character changed to '"+show(ABC[st.flip])+"'. The largest possible distance is 2√32 ≈ 11.3.",inputs:[{id:'h'+i}]})})
  tints.dif=()=>'family'
 }
 // ---------------------------------------------------------------- 2 · the rolled-up network
 const S=c.rnn[sel]
 B({id:'xA',label:'x_t',quantity:'rest',at:[XL,.3,0],size:[.95,.95],thickness:.6,cols:1,values:[1],caption:()=>show(ch(sel)),priority:3,
  detail:()=>({name:'x_t, the current input',value:"'"+show(ch(sel))+"' (step "+(sel+1)+')',how:'The rolled-up network reads one character per call of step(x). Move the time slider in the dock to change t.'})})
 B({id:'hA',label:'h_t',quantity:'signed',max:1,plane:'xy',at:[XL,Y0+HH/2,0],size:[.7,HH],thickness:.42,cols:1,values:S.h,priority:3,
  detail:i=>({name:'h_t['+i+'] at t = '+(sel+1),value:fmt(S.h[i],4),how:'The same numbers as column h_'+(sel+1)+' in the street: the unrolled picture is this one network called once per character.',inputs:[{id:'h'+sel,index:i}]})})
 B({id:'Wxh',label:'W_xh',quantity:'signed',max:WPEAK.xh,plane:'xy',at:[XL-3.3,Y0+3,0],size:[ABC.length*.1,H*.1],thickness:.06,cols:ABC.length,values:CH.rnn.P.Wxh.flat(),priority:3,version:'wxh',
  detail:k=>({name:"W_xh["+Math.floor(k/ABC.length)+','+(k%ABC.length)+"] · input '"+show(ABC[k%ABC.length])+"' → unit "+Math.floor(k/ABC.length),value:fmt(CH.rnn.P.Wxh[Math.floor(k/ABC.length)][k%ABC.length],4),
   how:'Input-to-hidden weights, 32 × 30. Column j is what character j adds to the pre-activation.'})})
 B({id:'Whh',label:'W_hh',quantity:'signed',max:WPEAK.hh,plane:'xy',at:[XL+3.3,Y0+HH*.62,0],size:[H*.1,H*.1],thickness:.06,cols:H,values:CH.rnn.P.Whh.flat(),priority:3,version:'whh',
  detail:k=>({name:'W_hh['+Math.floor(k/H)+','+(k%H)+']',value:fmt(CH.rnn.P.Whh[Math.floor(k/H)][k%H],4),how:'Hidden-to-hidden weights, 32 × 32: the loop. The same matrix is the plate between every pair of steps in the street.'})})
 B({id:'Why',label:'W_hy',quantity:'signed',max:WPEAK.hy,plane:'xy',at:[XL,YO+1.9,0],size:[H*.1,ABC.length*.1],thickness:.06,cols:H,values:CH.rnn.P.Why.flat(),priority:3,version:'why',
  detail:k=>({name:"W_hy["+Math.floor(k/H)+','+(k%H)+"] · unit "+(k%H)+" → score of '"+show(ABC[Math.floor(k/H)])+"'",value:fmt(CH.rnn.P.Why[Math.floor(k/H)][k%H],4),how:'Hidden-to-output weights, 30 × 32: y_t = W_hy h_t + b_y.'})})
 P({id:'pxA',from:{id:'xA'},to:{id:'Wxh'},via:[[XL-3.3,.3,0]],strength:.7})
 P({id:'pWx',from:{id:'Wxh'},to:{id:'hA',index:24},strength:.7})
 P({id:'loopOut',from:{id:'hA',index:0},to:{id:'Whh'},via:[[XL+.4,Y0+HH+.6,0],[XL+3.3,Y0+HH+.2,0]],strength:1})
 P({id:'loopIn',from:{id:'Whh'},to:{id:'hA',index:22},via:[[XL+3.3,Y0+HH*.3,0],[XL+.8,Y0+HH*.3,0]],strength:1})
 P({id:'pHy',from:{id:'hA',index:0},to:{id:'Why'},flow:false,strength:.5})

 // ---------------------------------------------------------------- 1 · fixed windows
 const W=CH.windows,best=W.reduce((a,b)=>b.val<a.val?b:a)
 const bits=(v:number)=>v/Math.LN2
 B({id:'win',label:'k-letter windows',quantity:'custom',at:[XW-1.6,0,ZW],size:[W.length*.95,.95],cols:W.length,values:W.map(w=>bits(w.val)),height:(_,v)=>v*1.15,gap:.18,priority:2,
  caption:(i)=>'k='+W[i].k,
  detail:i=>({name:'Window of the last '+W[i].k+' characters',value:fmt(bits(W[i].val),3)+' bits per character on held-out text',
   how:'A count table over every '+W[i].k+'-letter context in the training text ('+CH.trainChars.toLocaleString()+' characters), add-0.1 smoothing, scored on the last '+CH.valChars.toLocaleString()+' characters. Contexts seen: '+W[i].contexts.toLocaleString()+' of '+(30**W[i].k).toLocaleString()+' possible. Lower is better.'})})
 tints.win=i=>W[i].k===best.k?'family':'rest'
 const M=[CH.rnn,CH.lstm].map(m=>bits(m.curve[m.curve.length-1][1]))
 B({id:'winM',label:'state models',quantity:'custom',at:[XW+3.9,0,ZW],size:[1.9,.95],cols:2,values:M,height:(_,v)=>v*1.15,gap:.18,priority:2,
  caption:i=>i?'LSTM':'RNN',
  detail:i=>({name:(i?'LSTM':'Vanilla RNN')+' with a 32-number state',value:fmt(M[i],3)+' bits per character on the same held-out text',
   how:(i?CH.lstm.params:CH.rnn.params).toLocaleString()+' parameters, fixed however far back the state reaches. Trained '+CH.steps+' steps on 64-character chunks.'})})
 tints.winM=()=>'family'

 // ---------------------------------------------------------------- 6 · LSTM belt and opened cell
 const cmax=Math.max(1,...c.lstm.flatMap(s=>s.c.map(Math.abs)))
 const CSAT=3  // cell colours saturate at |c| = 3 so typical values (|c| ≈ 0.5–2) stay readable; hover gives the number
 B({id:'belt',label:'cell state belt',quantity:'rest',at:[xs(n-1)/2,.18,ZB],size:[xs(n-1)+1.6,4.6],thickness:.36,cols:1,values:[1],priority:-2,caption:()=>'',
  detail:()=>({name:'The cell state c_t, step after step',value:n+' steps',how:'Each strip on the belt is the LSTM cell state after one character. Between strips the only operations are a multiply by the forget gate and an add: the conveyor belt of Olah\'s essay.'})})
 for(let t=0;t<n;t++){
  const L=c.lstm[t],x=xs(t)
  B({id:'c'+t,label:'c'+(t+1),quantity:'signed',max:cmax,at:[x,.42,ZB+.35],size:[.7,H*.12],thickness:.1,cols:1,values:L.c,priority:-1,
   detail:k=>({name:'c_'+(t+1)+'['+k+"] · LSTM cell after '"+prefix(t)+"'",value:fmt(L.c[k],4),
    how:'Colour saturates at |c| = 3. f·c_t−1 + i·c̃ = '+fmt(L.f[k])+' × '+fmt(L.cPrev[k])+' + '+fmt(L.i[k])+' × '+fmt(L.g[k])+' = '+fmt(L.c[k],4)+'.',
    inputs:[...(t?[{id:'c'+(t-1),index:k}]:[]),{id:'f'+t,index:k}]})})
  tints['c'+t]=signed(L.c,CSAT)
  B({id:'f'+t,label:'f'+(t+1),quantity:'share',plane:'xy',at:[x,.36+H*.06,ZB-2.05],size:[.42,H*.12],thickness:.22,cols:1,values:L.f,priority:-1,
   detail:k=>({name:'f_'+(t+1)+'['+k+'] · forget gate',value:fmt(L.f[k],4),how:'σ(W_f[x_t, h_t−1] + b_f)['+k+']. Near 1 = keep this coordinate of the cell; near 0 = wipe it. Mean over the 32 units: '+fmt(L.f.reduce((a,b)=>a+b,0)/H,3)+'.'})})
  tints['f'+t]=gate(L.f)
 }
 if(n>1)P({id:'beltline',from:{id:'c0'},to:{id:'c'+(n-1)},via:[[0,.62,ZB+.35],[xs(n-1),.62,ZB+.35]],strength:1})
 const L=c.lstm[sel],ox=Math.max(xs(sel),3.6)
 const cols:[string,string,number[],'signed'|'share',number][]=[
  ['cPrev','c_t−1',L.cPrev,'signed',cmax],['f','f_t',L.f,'share',1],['i','i_t',L.i,'share',1],['g','c̃_t',L.g,'signed',1],
  ['c','c_t',L.c,'signed',cmax],['o','o_t',L.o,'share',1],['h','h_t',L.h,'signed',1]]
 B({id:'oc-base',label:'LSTM cell, opened',quantity:'rest',at:[ox,.12,ZO],size:[8.4,1.5],thickness:.24,cols:1,values:[1],priority:-1,caption:()=>'',
  detail:()=>({name:'The LSTM cell at step '+(sel+1),value:"input '"+show(ch(sel))+"'",how:'Seven columns of 32 numbers, left to right: old cell, forget gate, input gate, candidate, new cell, output gate, exposed state. Move the time slider to open another step.'})})
 const HC=H*.2
 cols.forEach(([k,lab,v,q,mx],j)=>{
  const how:Record<string,(i:number)=>string>={
   cPrev:i=>sel?'The cell carried in from step '+sel+' along the belt.':'c_0 = 0: the belt starts empty.',
   f:i=>'σ(W_f[x_t, h_t−1] + b_f) = '+fmt(L.f[i],4)+': the fraction of c_t−1['+i+'] that is kept.',
   i:i=>'σ(W_i[x_t, h_t−1] + b_i) = '+fmt(L.i[i],4)+': how much of the candidate is written.',
   g:i=>'tanh(W_c[x_t, h_t−1] + b_c) = '+fmt(L.g[i],4)+': the new content on offer, between −1 and 1.',
   c:i=>'f ⊙ c_t−1 + i ⊙ c̃ = '+fmt(L.f[i])+' × '+fmt(L.cPrev[i])+' + '+fmt(L.i[i])+' × '+fmt(L.g[i])+' = '+fmt(L.c[i],4),
   o:i=>'σ(W_o[x_t, h_t−1] + b_o) = '+fmt(L.o[i],4)+': how much of the cell is exposed.',
   h:i=>'o ⊙ tanh(c_t) = '+fmt(L.o[i])+' × tanh('+fmt(L.c[i])+') = '+fmt(L.h[i],4)}
  const inputs:Record<string,(i:number)=>Ref[]>={
   c:i=>[{id:'oc-cPrev',index:i},{id:'oc-f',index:i},{id:'oc-i',index:i},{id:'oc-g',index:i}],
   h:i=>[{id:'oc-o',index:i},{id:'oc-c',index:i}],cPrev:i=>sel?[{id:'c'+(sel-1),index:i}]:[]}
  B({id:'oc-'+k,label:lab,quantity:q,max:mx,plane:'xy',at:[ox-3.45+j*1.15,.24+HC/2,ZO],size:[.62,HC],thickness:.3,cols:1,values:v,priority:-1,
   detail:i=>({name:lab+'['+i+'] at step '+(sel+1),value:fmt(v[i],4),how:how[k](i),inputs:inputs[k]?.(i)})})
  tints['oc-'+k]=q==='share'?gate(v):signed(v,Math.min(mx,CSAT))
 })
 if(sel>0)P({id:'oc-in',from:{id:'c'+(sel-1)},to:{id:'oc-cPrev',index:H-1},strength:.8})
 P({id:'oc-out',from:{id:'oc-c',index:H-1},to:{id:'c'+sel},strength:.8})
 P({id:'oc-belt',from:{id:'oc-cPrev',index:0},to:{id:'oc-c',index:0},via:[[ox-3.45,.24+HC+.55,ZO],[ox+1.15,.24+HC+.55,ZO]],strength:1})
 P({id:'oc-ch',from:{id:'oc-c',index:0},to:{id:'oc-h',index:0},via:[[ox+1.15,.24+HC+.35,ZO],[ox+3.45,.24+HC+.35,ZO]],strength:.7})

 // ---------------------------------------------------------------- 5 · gradient lane (long-dependency task)
 const lane=c.lane,shown=(i:number)=>i>=T-1-st.back
 const ratioR=(lane.clipped??lane.ratioR).map((v,i)=>shown(i)?v:1e-12)
 const ratioL=lane.ratioL.map((v,i)=>shown(i)?v:1e-12)
 const lx=xs(T-1)/2,LW=xs(T-1)+DX
 B({id:'rq',label:'task sequence',quantity:'rest',at:[lx,.25,ZQ],size:[LW,.9],thickness:.5,cols:T,values:lane.x.map(()=>1),gap:1-.9/DX,priority:-1,
  caption:i=>i?'~':lsym[lane.target],
  detail:i=>({name:'Task input at step '+(i+1),value:i?'noise ('+lane.x[i].slice(0,4).map(v=>fmt(v,2)).join(', ')+')':lsym[lane.target],
   how:i===0?'The symbol to remember, one-hot on four input lines plus a marker line. At the last step the network must name it (slide 21: “one output returning the first input”).':'Gaussian noise (sd '+RC.noise+') on the same four input lines, seed '+st.nseed+'. It carries no information about the answer, but a vanilla RNN cannot shut it out.'})})
 tints.rq=i=>i===0?'family':undefined
 const rowB=(id:string,label:string,z:number,vals:number[],what:string,tone:(v:number)=>Tone|undefined)=>{
  B({id,label,quantity:'custom',at:[lx,0,z],size:[LW,.62],cols:T,values:vals,height:(_,v)=>logBar(v),gap:1-.6/DX,priority:-1,
   detail:i=>({name:label+' · step '+(i+1)+' of '+T,value:shown(i)?fmt(vals[i],3)+' × the gradient at the last step':'not reached yet',how:what.replace(/\$k/g,String(T-1-i))})})
  tints[id]=i=>tone(vals[i])
 }
 const hot=(v:number)=>v>1e3?'error':'family'
 rowB('ak','a^k',ZA,lane.ak.map((v,i)=>shown(i)?v:1e-12),'The slide-17 picture: a gradient multiplied by the same factor a = '+fmt(st.a,2)+' at each of the $k steps back gives a^$k.',()=>'rest')
 rowB('gR','vanilla RNN',ZR,ratioR,'‖∂L/∂h_t‖ divided by ‖∂L/∂h_T‖, by backpropagation through $k steps of the trained vanilla RNN'+(st.scale!==1?' with W_hh scaled by '+fmt(st.scale,2)+' (spectral radius '+fmt(RHO*st.scale,2)+')':' (W_hh spectral radius '+fmt(RHO,2)+')')+(st.linear?', with the tanh′ factor left out of the backward pass':'')+(lane.clipped?', after clipping the whole gradient to norm 5':'')+'.',hot)
 rowB('gL','LSTM',ZL,ratioL,'‖∂L/∂c_t‖ divided by ‖∂L/∂c_T‖ for the trained LSTM, $k steps back. Along the belt each step multiplies by the forget gate. This is the best of the three LSTM runs at gap 20 (seed '+RC.lane.seeds.lstm+'); the vanilla row is the worst of its three (seed '+RC.lane.seeds.rnn+'), so the contrast is the clearest the runs allow.',hot)
 const A=RC.acc,G=RC.gaps
 const mean=(a:number[])=>a.reduce((x,y)=>x+y,0)/a.length
 const accV=[...A.rnn.map(mean),...A.lstm.map(mean)]
 B({id:'acc',label:'accuracy vs gap',quantity:'custom',at:[xs(T-1)+5.2,0,ZG-2.15],size:[G.length*.8,1.6],cols:G.length,values:accV,height:(_,v)=>v*4.2,gap:.22,priority:2,
  caption:i=>String(G[i%G.length]),
  detail:i=>{const k=i<G.length?'rnn':'lstm',g=i%G.length;return {name:(k==='rnn'?'Vanilla RNN':'LSTM')+' trained on gap '+G[g],value:'accuracy '+fmt(accV[i],3)+' (chance 0.25)',
   how:'Mean over '+RC.seeds.length+' training runs ('+RC.steps+' steps each, 16 hidden units, Adam, gradient clipping at 1, noise sd '+RC.noise+'): '+A[k][g].map(v=>fmt(v,2)).join(', ')+'. Accuracy is measured on 2,000 fresh sequences.'}}})
 tints.acc=i=>accV[i]>.9?'family':'rest'

 // ---------------------------------------------------------------- 4 · inputs and outputs (Karpathy's five shapes)
 const px0=xs(n)+3.4
 const shapes:[string,number,number[],number[]][]=[
  ['one to one',1,[0],[0]],['one to many',3,[0],[0,1,2]],['many to one',3,[0,1,2],[2]],
  ['many to many',5,[0,1,2],[3,4]],['synced many to many',3,[0,1,2],[0,1,2]]]
 let cx=px0
 const SP=.62
 shapes.forEach(([name,m,ins,outs],s)=>{
  const x0=cx,at=(k:number)=>x0+k*SP
  const seg=(id:string,idx:number[],y:number,q:'rest'|'custom',lab:string)=>{
   const lo=Math.min(...idx),hi=Math.max(...idx)
   B({id,label:lab,quantity:q,at:[(at(lo)+at(hi))/2,y,-.4],size:[(hi-lo+1)*SP,SP],cols:hi-lo+1,values:Array.from({length:hi-lo+1},(_,k)=>idx.includes(lo+k)?1:0),thickness:.42,gap:.3,priority:-2,
    detail:k=>({name:name+' · '+lab,value:idx.includes(lo+k)?'present':'—',how:['Fixed input to fixed output: image classification.','Sequence output: image captioning (an image in, a sentence out).','Sequence input: sentiment analysis (a sentence in, one label out).','Sequence in, then sequence out: machine translation (read English, then write French).','Synced sequence in and out: label every frame of a video.'][s]})})
  }
  seg('pi'+s,ins,.21,'rest','input')
  seg('ps'+s,Array.from({length:m},(_,k)=>k),1.2,'custom','state')
  seg('po'+s,outs,2.19,'rest','output')
  tints['ps'+s]=()=>'family'
  tints['pi'+s]=k=>ins.includes(Math.min(...ins)+k)?undefined:'pale'
  tints['po'+s]=k=>outs.includes(Math.min(...outs)+k)?undefined:'pale'
  cx+=m*SP+1.15
 })
 const pw=cx-px0-1.15
 // training curve beside the shapes: the loss of the landmark network during its 4,000 steps
 const cur=CH.rnn.curve
 B({id:'curve',label:'training loss',quantity:'custom',at:[px0+pw/2,0,2.6],size:[pw,.5],cols:cur.length,values:cur.map(p=>bits(p[1])),height:(_,v)=>v*.9,gap:.25,priority:1,
  detail:i=>({name:'Held-out loss after '+cur[i][0]+' training steps',value:fmt(bits(cur[i][1]),3)+' bits per character',how:'Vanilla RNN, Adam, 64-character chunks, 32 per batch, gradient norm clipped at 1. The same network as the street. Random guessing over 30 characters would score log₂30 = 4.91.'})})
 tints.curve=()=>'family'

 // ---------------------------------------------------------------- 7 · writing: next-character odds at temperature τ, and a sample
 const wx=px0+pw/2
 B({id:'next',label:'next-character odds',quantity:'custom',at:[wx,0,ZW-.6],size:[ABC.length*.42,.6],cols:ABC.length,values:c.next,height:(_,v)=>.05+v*9,gap:.2,priority:2,
  caption:i=>show(ABC[i]),
  detail:i=>({name:"P(next = '"+show(ABC[i])+"') at temperature "+fmt(st.temp,2),value:fmt(c.next[i],4),how:'softmax(y / τ) on the last column of the street: scores '+(c.rnn.length?fmt(c.rnn[n-1].logits[i],3):'')+' divided by τ = '+fmt(st.temp,2)+'. Lower τ sharpens, higher τ flattens.',inputs:[{id:'y'+(n-1),index:i}]})})
 tints.next=()=>'family'
 B({id:'gen',label:'sampled continuation',quantity:'rest',at:[wx,.2,ZW+1.7],size:[20*.56,2*.72],cols:20,values:c.gen.map(()=>1),thickness:.36,gap:.14,priority:2,caption:()=>'',
  detail:i=>({name:'Sampled character '+(i+1),value:"'"+show(ABC[c.gen[i]])+"'",how:'Drawn from the RNN’s softmax at τ = '+fmt(st.temp,2)+' and fed back in as the next input (seed '+st.seed+'). Whole sample: “'+c.gen.map(k=>ABC[k]).join('')+'”.'})})
 return {blocks,paths,tints}
}
