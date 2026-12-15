// Check the TypeScript forward and backward passes against torch's numbers in the JSON.
// Run from maps/:  node cs640/15-recurrent-neural-networks/sim/check.mjs
import {readFileSync} from 'node:fs'
import {rnnRun,lstmRun,rnnBptt,lstmBptt,paramCount,handStep,sampleRnn,softmax,taskInput} from '../src/model.ts'
const dir=new URL('../data/',import.meta.url)
const C=JSON.parse(readFileSync(new URL('char.json',dir)))
const R=JSON.parse(readFileSync(new URL('recall.json',dir)))
let worst=0
const close=(a,b,tol,what)=>{
 const scale=Math.max(...b.map(Math.abs)),e=Math.max(...a.map((v,i)=>Math.abs(v-b[i])))/(scale||1)
 worst=Math.max(worst,e)
 if(!(e<tol))throw Error(what+' differs: relative error '+e)
}
const ids=s=>[...s].map(c=>C.abc.indexOf(c))
for(const kind of ['rnn','lstm'])for(const pr of C.probes[kind]){
 const run=kind==='rnn'?rnnRun(C.rnn.P,ids(pr.text)):lstmRun(C.lstm.P,ids(pr.text))
 const last=run[run.length-1]
 close(last.h,pr.h_last,2e-3,kind+' h for "'+pr.text+'"')
 close(last.logits,pr.logits_last,2e-3,kind+' logits for "'+pr.text+'"')
 const s=last.p.reduce((a,b)=>a+b,0);if(Math.abs(s-1)>1e-9)throw Error('softmax does not sum to 1')
}
console.log('char models: TS forward matches torch on',C.probes.rnn.length,'probes each; worst relative error',worst.toExponential(2))
// BPTT against autograd on the exported lane sequence (the same noise torch used)
const lx=R.lane.x,tg=R.lane.target,T=lx.length
const br=rnnBptt(R.rnn,lx,tg),bl=lstmBptt(R.lstm,lx,tg)
close(br.dh,R.lane.rnn.dh,5e-2,'vanilla ∂L/∂h_t');close(bl.dh,R.lane.lstm.dh,5e-2,'LSTM ∂L/∂h_t');close(bl.dc,R.lane.lstm.dc,5e-2,'LSTM ∂L/∂c_t')
close(br.p,R.lane.rnn.p,1e-3,'vanilla output');close(bl.p,R.lane.lstm.p,1e-3,'LSTM output')
console.log('BPTT matches autograd. loss vanilla',br.loss.toFixed(4),'LSTM',bl.loss.toFixed(4))
console.log('vanilla ratio first/last',(br.dh[0]/br.dh[T-1]).toExponential(2),' LSTM dc ratio',(bl.dc[0]/bl.dc[T-1]).toExponential(2))
// accuracy of the exported models on browser-generated noise (the map's own task generator)
for(const [name,f] of [['vanilla',x=>rnnRun(R.rnn,x)],['lstm',x=>lstmRun(R.lstm,x)]]){
 let ok=0
 for(let k=0;k<400;k++){const y=k%4,x=taskInput(y,T,1000+k);const p=f(x)[T-1].p;if(p.indexOf(Math.max(...p))===y)ok++}
 console.log(name,'accuracy on 400 browser-generated sequences',(ok/400).toFixed(3))
}
for(const s of [.2,.5,1,1.5])console.log('scale',s,'vanilla first/last',(()=>{const b=rnnBptt(R.rnn,lx,tg,{scale:s});return (b.dh[0]/b.dh[T-1]).toExponential(2)})(),' W_hh only',(()=>{const b=rnnBptt(R.rnn,lx,tg,{scale:s,linear:true});return (b.dh[0]/b.dh[T-1]).toExponential(2)})())
// parameter counts
const pc=paramCount('rnn',30,32,30),pl=paramCount('lstm',30,32,30)
if(pc.total+32!==C.rnn.params)throw Error('RNN count '+pc.total+' + 32 (torch keeps two bias vectors) ≠ '+C.rnn.params)
if(pl.total+4*32!==C.lstm.params)throw Error('LSTM count mismatch')
console.log('parameter counts: RNN',pc.total,'LSTM',pl.total,'(torch stores one extra bias vector per gate)')
// hand step sanity: one unit, tanh(0.5*1 + 1*0.2 + 0) = tanh(0.7)
const hs=handStep([[.5]],[[1]],[0],[1],[.2]);if(Math.abs(hs.h[0]-Math.tanh(.7))>1e-12)throw Error('hand step')
const smp=sampleRnn(C.rnn.P,ids('the '),20,.8,7);if(smp.length!==20)throw Error('sample length')
if(Math.abs(softmax([1,2,3],.5).reduce((a,b)=>a+b,0)-1)>1e-12)throw Error('temperature softmax')
console.log('all checks passed')
