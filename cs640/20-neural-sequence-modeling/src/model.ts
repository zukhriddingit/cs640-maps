import data from '../data/trace.json' with {type:'json'}
import type {Detail,Ref} from '../../../engine/types.ts'
export const {models,X,Y,O,pairs}=data
export type Run=ReturnType<typeof initial>
export const initial=()=>({pair:0,epoch:2,reverse:false,gold:true,gate:0,open:true,where:2,causal:true,scaled:true,width:2,hyp:0,beta:2})
type Mat=number[][]
type Params=Record<string,Mat|number[]>
type Rule=(r:number,c:number)=>[string,Ref[]?]
export type Table={rows:Mat,label:string,source:string,detail:(i:number)=>Detail,cap?:(r:number,c:number)=>string}
export const seq=(n:number)=>Array.from({length:n},(_,i)=>i)
export const sum=(v:number[])=>v.reduce((a,b)=>a+b,0)
const dot=(v:number[],w:number[])=>sum(v.map((a,i)=>a*w[i]))
const max=(v:number[])=>v.indexOf(Math.max(...v))
export function soft(v:number[]){
  const peak=Math.max(...v),e=v.map(a=>Math.exp(a-peak)),z=sum(e)
  return e.map(x=>x/z)
}
export const fmt=(a:number)=>a===0?'0':Math.abs(a)<.0001?a.toExponential(2):String(+a.toPrecision(5))
export const pct=(a:number)=>a>0&&a<.0001?'<0.01%':a<1&&a>=.99995?'>99.99%':(a*100).toFixed(2)+'%'
const sigmoid=(x:number)=>1/(1+Math.exp(-x))
export function chrf(hyp:string,ref:string,beta=2){
  const counts=[1,2].map(n=>{
    const grams=(s:string)=>{s=s.replaceAll(' ','');return seq(Math.max(0,s.length+1-n)).map(i=>s.slice(i,i+n))}
    const h=grams(hyp),r=grams(ref),pool=[...r]
    const hits=h.map(s=>{const i=pool.indexOf(s);if(i<0)return 0;pool.splice(i,1);return 1})
    return {h,r,hits,p:sum(hits)/(h.length||1),rec:sum(hits)/(r.length||1)}
  })
  const p=sum(counts.map(x=>x.p))/2,r=sum(counts.map(x=>x.rec))/2,b=beta**2
  return {counts,p,r,f:(1+b)*p*r/(b*p+r||1)}
}
export const witness=['witness of the past,','past witness','witness for the past,']
const project=(a:number[],w:Mat,b:number[])=>w.map((v,j)=>dot(a,v)+b[j])
function step(w:Params,s:string,e:number[],h:number[],m:number[],clamp=0){
  const affine=(x:number[],k:string)=>project(x,w[s+'.weight_'+k+'_l0'] as Mat,w[s+'.bias_'+k+'_l0'] as number[])
  const other=affine(h,'hh'),b=affine(e,'ih').map((x,i)=>x+other[i])
  const d=h.length
  const [i,f,g,o]=seq(4).map(j=>b.slice(j*d,j*d+d).map(v=>j===2?Math.tanh(v):sigmoid(v)))
  if(clamp)f.fill(clamp-1)
  const c=m.map((v,j)=>v*f[j]+i[j]*g[j])
  return {i,f,g,o,c,h:c.map((x,j)=>o[j]*Math.tanh(x))}
}
type State=ReturnType<typeof step>
function unfold(w:Params,x:number[],y:number[],att:boolean,gold:boolean,gate=0,open=true){
  const zero=Array(12).fill(0) as number[]
  let h=zero,c=zero
  const es=x.map(id=>{
    const next=step(w,'enc',(w['E.weight'] as Mat)[id],h,c,gate)
    h=next.h;c=next.c
    return next
  })
  const lin=(id:string,v:number[])=>project(v,w[id+'.weight'] as Mat,w[id+'.bias'] as number[])
  const k=att?es.map(e=>lin('K',e.h)):[]
  function decode(h:number[],c:number[],id:number){
    const ds=step(w,'dec',(w['D.weight'] as Mat)[id],h,c)
    const q=att?lin('Q',ds.h):[],score=k.map(v=>dot(q,v)),a=att?soft(score):[]
    const ctx=att?h.map((_,j)=>open?dot(a,es.map(e=>e.h[j])):0):[]
    const u=lin('head',ds.h.concat(ctx)),p=soft(u)
    return {...ds,id,q,score,a,ctx,u,p,best:max(p)}
  }
  const ds:ReturnType<typeof decode>[]=[]
  for(let j=0;j<(gold?y.length:9);j++){
    const next=decode(h,c,j===0?1:gold?y[j-1]+1:ds[j-1].best+1)
    ds.push(next)
    h=next.h;c=next.c
    if(!gold&&!next.best)break
  }
  return {es,k,ds,decode}
}
export function compute(run:Run){
  const [input,reference]=pairs[run.pair],x=input.split(' ').map(w=>X.indexOf(w)).concat(0)
  const y=reference.split(' ').map(w=>O.indexOf(w)).concat(0)
  const tables:Record<string,Table>={}
  let src='Slides 4–14 · local model'
  // A token is a column. Feature j of token r lives at j*N+r.
  function add(id:string,label:string,rows:Mat,rule:Rule,cap?:Table['cap']){
    tables[id]={rows,label,source:src,cap,detail:i=>{
      const r=i%rows.length,c=Math.floor(i/rows.length),[how,inputs]=rule(r,c)
      return {name:label+' ['+(c+1)+', '+(r+1)+']',value:fmt(rows[r][c]),how,inputs}
    }}
    return rows
  }
  const get=(id:string)=>tables[id].rows
  function ref(id:string,r:number,c=0):Ref{return {id,index:c*get(id).length+r}}
  const row=(id:string,r:number)=>get(id)[r].map((_,j)=>ref(id,r,j))
  function strip(id:string,label:string,values:number[],rule:(r:number)=>[string,Ref[]?],cap?:(r:number)=>string){
    return add(id,label,values.map(a=>[a]),rule,cap)
  }
  function words(id:string,label:string,v:number[],dict:string[],rule:(r:number)=>[string,Ref[]?]){
    strip(id,label,v,r=>{const [how,a]=rule(r);return [dict[v[r]]+' · '+how,a]},r=>dict[v[r]])
  }
  const update=[0,30,900][run.epoch]
  function weights(prefix:string,w:Params){
    for(const [n,a] of Object.entries(w)){
      const id=prefix+n,rows=Array.isArray(a[0])?a as Mat:[a as number[]]
      add(id,id,rows,(r,c)=>[(update?'Learned by backpropagation at update '+update:'Before training')+' · '+(n.includes('bias')?'additive bias':n==='P'?'position':n.includes('E.')||n.includes('D.')?'embedding':'projection weight')+' ('+(r+1)+', '+(c+1)+').'])
    }
  }
  function embed(id:string,label:string,tokens:string,w:string){
    return add(id,label,get(tokens).map(([i])=>get(w)[i]),(r,c)=>['Token ID '+get(tokens)[r][0]+' selects this feature in '+w+'.',[ref(tokens,r),ref(w,get(tokens)[r][0],c)]])
  }
  function linear(id:string,label:string,a:string,w:string){
    const W=w+'.weight',B=w+'.bias'
    return add(id,label,get(a).map(v=>project(v,get(W),get(B)[0])),(r,c)=>[
      fmt(dot(get(a)[r],get(W)[c]))+' from '+get(a)[r].length+' products + bias '+fmt(get(B)[0][c])+'.',[...row(a,r),...row(W,c),ref(B,0,c)]])
  }
  function dist(id:string,label:string,u:string){
    const p=add(id,label,get(u).map(v=>soft(v)),(r,c)=>[O[c]+' after prefix '+r+' · softmax of '+fmt(get(u)[r][c])+' across '+O.length+' vocabulary scores.',row(u,r)])
    words(id+'win','Top guesses',p.map(max),O,r=>[pct(Math.max(...p[r]))+' · largest probability.',row(id,r)])
  }
  words('source','English',x,X,r=>['Source word ID. '+(x[r]?'Training pair '+(run.pair+1)+'.':'End of the input.')])
  words('target','Spanish · gold',y,O,()=>['Observed target in the parallel corpus.'])
  const aW=models.attention.states[run.epoch]
  const att=unfold(aW,x,y,true,run.gold,run.gate,run.open)
  const plainW=models[run.reverse?'reverse':'plain'].states[run.epoch]
  const order=run.reverse?[...x.slice(0,-1).reverse(),0]:x
  const fixed=unfold(plainW,order,y,false,run.gold)
  const t=Math.min(run.where,att.ds.length-1)
  function recurrent(pre:string,w:Params,trace:typeof att,ids:string){
    weights(pre,w)
    const {es,ds}=trace
    const id=(k:string)=>pre+k
    const en=id('h'),de=id('d')
    embed(id('e'),'Source vectors',ids,id('E.weight'))
    words(id('previous'),run.gold?'Teacher input':'Greedy input',ds.map(v=>v.id),Y,r=>r?[run.gold?'Previous gold token.':'Previous argmax.',[ref(run.gold?'target':id('pwin'),r-1)]]:['Start symbol.'])
    embed(id('b'),'Decoder vectors',id('previous'),id('D.weight'))
    function gates(states:State[],dec:boolean){
      const layer=id(dec?'dec':'enc'),e=id(dec?'b':'e'),h=dec?de:en
      const name=(s:string)=>id((dec?'d':'')+s)
      const prev=(r:number,hidden:boolean,j:number)=>r?[ref(hidden?h:name('c'),r-1,j)]:dec?[ref(id(hidden?'v':'mem'),0,j)]:[]
      for(const [k,s] of (['i','f','g','o'] as const).entries()){
        const clamped=!pre&&!dec&&s==='f'&&run.gate
        add(name(s),['Input gate · i','Forget gate · f','Candidate · g','Output gate · o'][k],states.map(a=>a[s]),(r,c)=>{
          if(clamped)return ['Manual override at all encoder times. '+(run.gate===1?'Erase old memory.':'Keep old memory.')]
          const j=c+12*k,A=layer+'.weight_ih_l0',B=layer+'.weight_hh_l0',C=layer+'.bias_ih_l0',D=layer+'.bias_hh_l0'
          const u=dot(get(e)[r],get(A)[j]),v=r||dec?dot(r?states[r-1].h:es.at(-1)!.h,get(B)[j]):0
          return [(s==='g'?'tanh':'σ')+'('+fmt(u)+' from input + '+fmt(v)+' from prior h + '+fmt(get(C)[0][j]+get(D)[0][j])+' bias).',
            [...row(e,r),...seq(12).flatMap(l=>prev(r,true,l)),...row(A,j),...row(B,j),ref(C,0,j),ref(D,0,j)]]
        })
      }
      add(name('c'),'Cell memory · c',states.map(a=>a.c),(r,j)=>{
        const a=states[r],old=r?states[r-1].c[j]:dec?es.at(-1)!.c[j]:0
        return ['Keep '+fmt(a.f[j])+' × '+fmt(old)+' and add '+fmt(a.i[j])+' × '+fmt(a.g[j])+'.',
          [ref(name('f'),r,j),...prev(r,false,j),ref(name('i'),r,j),ref(name('g'),r,j)]]
      })
      add(h,(pre?'Fixed · ':'')+(dec?'Decoder · d':'Encoder · h'),states.map(a=>a.h),(r,j)=>[
        fmt(states[r].o[j])+' × tanh('+fmt(states[r].c[j])+') · exposed memory.',[ref(name('o'),r,j),ref(name('c'),r,j)]])
    }
    gates(es,false)
    for(const [s,a] of [['v','h'],['mem','c']]){
      add(id(s),s==='v'?'Final state · v':'Final memory',[get(id(a)).at(-1)!],(_,c)=>['Copy the final encoder '+a+' to initialize the decoder.',[ref(id(a),es.length-1,c)]])
    }
    gates(ds,true)
    if(!pre){
      linear('q','Decoder query',de,'Q')
      linear('k','Source keys',en,'K')
      add('score','Match · kᵀq',ds.map(a=>a.score),(r,c)=>['Query '+(r+1)+' compares with '+X[x[c]]+' by dot product.',[...row('q',r),...row('k',c)]])
      add('a','Soft alignment',ds.map(v=>v.a),(r,c)=>[O[ds[r].best]+' ← '+X[x[c]]+' · normalize '+fmt(ds[r].score[c])+' over all source keys in this column.',row('score',r)],(r,c)=>compact(ds[r].a[c]))
      add('ctx',run.open?'Context · Σ ah':'Context cut',ds.map(a=>a.ctx),(r,c)=>{
        const j=max(ds[r].a)
        return run.open?['Weighted sum. Largest share gives '+fmt(ds[r].a[j])+' × '+fmt(es[j].h[c])+' from '+X[x[j]]+'.',x.flatMap((_,l)=>[ref('a',r,l),ref('h',l,c)])]:['Ablation. Force all context coordinates to zero.']
      })
      add('join','Decoder + context',ds.map(a=>a.h.concat(a.ctx)),(r,c)=>['Stack d and context before scoring.',[ref(c<12?'d':'ctx',r,c%12)]])
    }
    linear(id('u'),'Vocabulary logits',pre?de:'join',id('head'))
    dist(id('p'),pre?'Fixed · P(y)':'P(y)',id('u'))
  }
  src='Slides 7–14 · Sutskever §2 · local LSTM'
  words('order',run.reverse?'Reversed input':'Ordinary input',order,X,r=>['Order used in training and testing.',[ref('source',run.reverse&&r<x.length-1?x.length-2-r:r)]])
  recurrent('B.',plainW,fixed,'order')
  src='Slides 19–27 · local attention LSTM'
  recurrent('',aW,att,'source')
  const a=att.ds[t],names=x.map(j=>X[j])
  add('query','Query · '+O[a.best],[a.q],(_,c)=>['Take prediction '+(t+1)+' from the bank of decoder queries.',[ref('q',t,c)]])
  strip('ray','At '+O[a.best]+' · source shares',a.a,r=>[names[r]+' receives '+pct(a.a[r])+' of query '+(t+1)+'.',[ref('a',t,r)]],r=>names[r]+(x.length>5?'':' '+pct(a.a[r])))
  add('odds','Pick '+(t+1)+' · '+O[a.best],[a.p],(_,r)=>[O[r]+' · '+pct(a.p[r]),[ref('p',t,r)]],(_,r)=>O[r]+' '+pct(a.p[r]))
  src='SLP3 §13.3 · local teacher-forced run'
  const forced=run.gold?att:unfold(aW,x,y,true,true,run.gate,run.open)
  strip('loss','Gold loss · nats',y.map((j,r)=>-Math.log(forced.ds[r].p[j])),r=>['−ln '+fmt(forced.ds[r].p[y[r]])+' for '+O[y[r]]+' under gold history, regardless of guess.',[ref('target',r),...run.gold?[ref('p',r,y[r])]:[]]])
  for(const [k,m] of [['train',models.attention],['base',models.plain],['rev',models.reverse]] as const){
    strip(k,({train:'Attention',base:'Ordinary',rev:'Reversed'})[k]+' · mean loss',m.history.map(b=>b[1]),r=>['Teacher-forced mean CE on '+pairs.length+' training pairs after '+m.history[r][0]+' updates.'])
  }
  src='Sutskever §§2, 3.3'
  for(const [j,l] of data.lags.entries())strip('lag'+j,j?'c b a → α β γ':'a b c → α β γ',l,r=>['abc'[r]+' → '+'αβγ'[r]+' · target slot '+(r+4)+' minus input slot '+(j?3-r:r+1)+', excluding separator.'])
  src='Sutskever §3.3 · WMT14'
  strip('ppl','Perplexity ↓',[5.8,4.7],r=>[(r?'Reversed':'Forward')+' source · paper comparison.'])
  strip('bleu','BLEU ↑',[25.9,30.6],r=>[(r?'Reversed':'Forward')+' source · paper comparison.'])
  src='Sutskever Tables 1–2 · WMT14'
  strip('paper','Reported BLEU',[33.3,34.81,36.5,37],r=>[['Phrase baseline','Direct · five reversed LSTMs','Rerank baseline list','Leading comparison'][r]+' · cased, tokenized.'],r=>['SMT','Direct','Rescore','Best'][r]+' '+get('paper')[r][0])
  src='SLP3 §§13.2–5 · local corpus'
  add('corpus','Parallel pairs',pairs.map(p=>p.map(s=>s.split(' ').length)),(r,c)=>[pairs[r][c]+' · word count, '+(c?'target':'source')+'.'])
  const back=unfold(models.back.states[run.epoch],y.map(v=>v?v+1:0),[],true,false)
  words('back','Synthetic English',back.ds.map(v=>v.best),[X[0],...X.slice(2)],r=>['Greedy reverse translator · '+pct(Math.max(...back.ds[r].p))+' from real Spanish.',y.map((_,j)=>ref('target',j))])
  src='SLP3 Fig. 13.4'
  const aligned=[[1],[2,3],[4],[5],[],[6],[7,8]]
  add('pairs','Le Petit Prince · E × F',seq(8).map(j=>aligned.map(f=>+f.includes(j+1))),(r,c)=>['English '+(r+1)+' and French '+(c+1)+' · '+(aligned[c].includes(r+1)?'paired in the figure.':'no link in the figure.')],(r,c)=>aligned[c].includes(r+1)?'✓':'·')
  src='SLP3 Fig. 13.7'
  const first=[.5,.4,.1],second=[[.4,.3,.3],[.2,.7,.1]],yn=['yes','ok','EOS']
  strip('tree','First choices',first,r=>[yn[r]+' · from BOS.'],r=>yn[r]+' '+first[r])
  const products=second.map((v,j)=>v.map(p=>first[j]*p))
  add('fork','Path probabilities',products,(r,c)=>[yn[r]+' '+yn[c]+' · '+first[r]+' × '+second[r][c]+'. Nonterminal children have certain EOS next.',[ref('tree',r)]],(r,c)=>yn[r]+' '+yn[c]+'  '+products[r][c].toFixed(2))
  const winner=products.slice(0,run.width).flat().reduce((a,b)=>Math.max(a,b))
  strip('best',run.width===1?'yes yes · greedy':'ok ok · beam',[winner],()=>['Best retained complete path, including EOS.',[ref('fork',run.width-1,run.width-1)]])
  src='SLP3 §13.4 · local beam'
  const d0=att.ds[0],branches=seq(O.length).sort((i,j)=>d0.p[j]-d0.p[i]).slice(0,run.width)
  strip('parents','Kept prefixes',branches.map(j=>d0.p[j]),r=>[O[branches[r]]+' chosen at BOS.',[ref('p',0,branches[r])]],r=>O[branches[r]])
  const children=branches.map(j=>j?att.decode(d0.h,d0.c,j+1).p.map(p=>p*d0.p[j]):[d0.p[j],...Array(O.length-1).fill(0)])
  add('branches','Extend each prefix',children,(r,c)=>[O[branches[r]]+(branches[r]?' '+O[c]+' · prefix probability × '+fmt(children[r][c]/d0.p[branches[r]])+'.':c?' completed. No extension.':' retained as complete.'),[ref('parents',r)]],(r,c)=>branches[r]?O[c]+' '+pct(children[r][c]):c?'':'EOS')
  src='SLP3 §13.6.2 · Ex. 13.1'
  const metric=chrf(witness[run.hyp],witness[2],run.beta)
  metric.counts.forEach(({hits,h,r},j)=>strip('grams'+j,(j?'Bigrams':'Unigrams')+' · '+sum(hits)+' hits',hits,i=>[h[i]+' · '+(hits[i]?'matched':'unmatched')+' against '+r.length+' reference grams.'],i=>h[i]))
  strip('metric','Precision · recall · chrF',[metric.p,metric.r,metric.f],r=>[r===2?'F score with β = '+run.beta:'Mean of two orders. Divide hits by '+(r?'reference':'candidate')+' counts.',r===2?[ref('metric',0),ref('metric',1)]:metric.counts.flatMap((v,j)=>v.h.map((_,k)=>ref('grams'+j,k)))])
  src='SLP3 §13.4.1 · candidate example'
  const candidates=[reference,reference.split(' ').slice(0,-1).join(' '),reference.split(' ').reverse().join(' ')]
  const utility=add('utility','Candidate similarity',candidates.map(h=>candidates.map(g=>chrf(h,g,run.beta).f)),(r,c)=>['chrF of “'+candidates[r]+'” against “'+candidates[c]+'”.'])
  strip('mbr','Sum of similarities',utility.map(sum),r=>['“'+candidates[r]+'” against every candidate, including itself.',row('utility',r)])
  src='Slide 18 · capacity bound'
  const bits='9d319947f1d13bc55c8ee61060b481d6'.split('').flatMap(s=>parseInt(s,16).toString(2).padStart(4,'0').split('').map(Number))
  add('bits','Password · '+bits.length+' bits',seq(16).map(i=>seq(8).map(j=>bits[16*j+i])),(r,c)=>['Bit '+(16*c+r+1)+' of the hexadecimal password.'])
  add('slots','64-bit prefix',seq(16).map(i=>seq(4).map(j=>bits[16*j+i])),(r,c)=>['Illustrative truncation. The other half is lost.',[ref('bits',r,c)]])
  src='SLP3 §13.3 · local transformer'
  const tw=models.transformer.states[run.epoch]
  weights('T.',tw)
  words('teacher','Shifted gold',[1,...y.slice(0,-1).map(i=>i+1)],Y,r=>r?['Previous target.',[ref('target',r-1)]]:['Start symbol.'])
  function plus(id:string,label:string,u:string,v:string){
    return add(id,label,get(u).map((a,r)=>a.map((b,j)=>b+get(v)[r][j])),(r,c)=>[fmt(get(u)[r][c])+' + '+fmt(get(v)[r][c]),[ref(u,r,c),ref(v,r,c)]])
  }
  function norm(id:string,a:string){
    const means=get(a).map(v=>sum(v)/v.length)
    const std=get(a).map((v,r)=>Math.sqrt(sum(v.map(b=>(b-means[r])**2))/v.length+.00001))
    return add(id,'Layer norm',get(a).map((v,r)=>v.map(b=>(b-means[r])/std[r])),(r,c)=>['('+fmt(get(a)[r][c])+' − '+fmt(means[r])+') / '+fmt(std[r])+' · within one token.',row(a,r)])
  }
  for(const s of ['s','t','x']){
    const a=s==='x'?'tR':s+'I'
    if(s!=='x'){
      embed(s+'E','Token lookup',s==='s'?'source':'teacher',s==='s'?'T.E.weight':'T.D.weight')
      plus(a,s==='s'?'Source + position':'Target + position',s+'E','T.P')
    }
    norm(s+'N',a)
    const [q,k,v]=['Q','K','V'].map((p,j)=>linear(s+p,['Queries · Q','Keys · K','Values · V'][j],s==='x'&&j?'sH':s+'N','T.'+s+p))
    const div=run.scaled?Math.sqrt(q[0].length):1
    const score=add(s+'S',run.scaled?'Scaled scores':'Dot products',q.map(b=>k.map(d=>dot(b,d)/div)),(r,c)=>[fmt(dot(q[r],k[c]))+(run.scaled?' / √8':' · no scaling'),[...row(s+'Q',r),...row(s+'K',c)]])
    const mask=run.causal&&s==='t'
    const A:Mat=add(s+'A',s==='x'?'Cross-attention':s==='s'?'Full self-attention':mask?'Causal attention':'Mask removed',score.map((b,r)=>soft(b.map((f,c)=>mask&&c>r?-Infinity:f))),(r,c)=>[mask&&c>r?'Future key masked to −∞.':'Query '+(r+1)+' · key '+(c+1)+' · softmax over allowed keys.',row(s+'S',r).slice(0,mask?r+1:k.length)],(r,c)=>mask&&c>r?'×':compact(A[r][c]))
    add(s+'M','Weighted values',A.map(b=>v[0].map((_,j)=>dot(b,v.map(d=>d[j])))),(r,c)=>['Σ a · v, starting with '+fmt(A[r][0])+' × '+fmt(v[0][c])+'.',seq(mask?r+1:k.length).flatMap(i=>[ref(s+'A',r,i),ref(s+'V',i,c)])])
    linear(s+'O','Head projection',s+'M','T.'+s+'O')
    plus(s+'R','Residual sum',a,s+'O')
    if(s==='t')continue
    const f=s==='x'?'t':'s'
    norm(f+'F',s+'R')
    const u=linear(f+'U','Expand',f+'F','T.'+f+'Up')
    add(f+'G','ReLU',u.map(b=>b.map(z=>Math.max(0,z))),(r,c)=>['max(0, '+fmt(u[r][c])+')',[ref(f+'U',r,c)]])
    linear(f+'W','Contract',f+'G','T.'+f+'Down')
    plus(f+'H',s==='s'?'Encoder · Henc':'Decoder output',s+'R',f+'W')
  }
  linear('tL','Unembedding','tH','T.head')
  dist('tP','Transformer · P(y)','tL')
  return {tables,x,y,att,fixed,t,metric,candidates,winner}
}
export function compact(v:number){
  if(v===0)return '0'
  const a=Math.abs(v)
  if(v<0&&a<.005)return '≈0'
  if(v<0&&a>=.995&&a<1)return '≈−1'
  return (v<0?'−':'')+(a<.005?'<.01':a<1&&a>=.995?'>.99':String(+a.toFixed(2)).replace(/^0\./,'.'))
}
