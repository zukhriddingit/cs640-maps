import {assemble} from './architecture.ts'
import type {Block,Path,Ref,XYZ,Detail} from '../../../engine/types.ts'
import {data,seq,fmt,sum,mean,product,chain,chrf,best,consistent,split,examples} from './model.ts'
import type {Settings,Result,Hyp} from './model.ts'
import neural from '../data/neural.json' with {type:'json'}

const ink='#B07A1E'
const ref=(id:string,index?:number)=>({id,index})
const refs=(id:string,n:number)=>seq(n).map(i=>ref(id,i))
const small=(v:number)=>v===0?'0':v<.005?'<.01':String(+v.toFixed(2))
const line=(s:string)=>s.split(' ')
export function loom(s:Settings,z:Result){
  const blocks:Block[]=[],paths:Path[]=[]
  function quantity(id:string):Block['quantity']{
    if(['features','curve'].includes(id)||/^b[0-5]$/.test(id))return 'signed'
    if(['bitext','mono','matches','counts'].includes(id))return 'count'
    if(['jobs','gender','links','post','next','lex','opts','cover','bad','good','bayes','events','first','second','mbr','bleu','grams','cf','cross','causal','rects','pairs','shared'].includes(id))return 'share'
    return id==='loss'?'error':'rest'
  }
  function grid(id:string,label:string,at:XYZ,size:[number,number],color:string,cols:number,values:number[],source:string,
    detail:(i:number,v:number)=>Detail,caption=(i:number,v:number)=>small(v),opt:Partial<Block>={}){
    blocks.push({id,label,at,size,color,plane:'xy',thickness:.52,cols,values,source,detail:i=>detail(i,values[i]),caption,...opt,quantity:opt.quantity??quantity(id)})
  }
  function wire(a:Ref|string,b:Ref|string,color=ink,via?:XYZ[],strength=.8,extra:Partial<Path>={}){
    const from=typeof a==='string'?ref(a):a,to=typeof b==='string'?ref(b):b
    paths.push({id:'l-'+from.id+'-'+(from.index??'x')+'-'+to.id+'-'+(to.index??'x'),from,to,color,via,strength,...extra})
  }
  function tape(id:string,label:string,p:XYZ,w:number,color:string,words:string[],src:string,how:string,inputs?:(i:number)=>Ref[],priority=0){
    grid(id,label,p,[w,1.85],color,words.length,words.map(w=>[...w].length),src,(i,v)=>({
      name:words[i],value:v+' characters',how,inputs:inputs?.(i)}),i=>words[i],{priority,gap:.045,thickness:.85})
  }
  // A warp thread is an attested correspondence. Its bend separates crossing links in depth.
  function weave(id:string,x:number,y:number,w:number,a:string[],b:string[],links:number[][],labels:string[],src:string,how:string,priority=0,depth=0,gap=6){
    const out=id+'E'
    tape(id,labels[0],[x,y+gap/2,depth],w,ink,a,src,how,undefined,priority)
    tape(out,labels[1],[x,y-gap/2,depth],w,ink,b,src,how,j=>links.filter(l=>j===l[1]).map(l=>ref(id,l[0])))
    for(const [i,j] of links){
      const u=x+w*((i+.5)/a.length-.5),v=x+w*((j+.5)/b.length-.5),h=depth+1.2+2.5*Math.abs(u-v)/w
      wire(ref(id,i),ref(out,j),ink,[[u,y+gap*.23,h],[v,y-gap*.23,h]],1,
        {label:a[i]+' → '+b[j],source:src,detail:()=>({name:'Linked positions',value:(i+1)+' → '+(j+1),how,inputs:[ref(id,i),ref(out,j)]})})
    }
  }
  const J='SLP3 §12.',K='Koehn & Callison-Burch · ',k2=K+'D2',k3=K+'D3',k5=K+'D5'
  weave('letter',-36,18,16,line('tomodachi ni tegami-o kaita'),line('He wrote a letter to a friend'),[[0,6],[1,4],[2,3],[3,1]],['Japanese · verb last','English · recover “He”'],J+'1.1, ex. 12.3','Content links from the gloss. No overt subject or articles on this Japanese tape. The discourse must supply the subject.',5)
  weave('sense',-18,18,15,['leg','foot','paw'],['étape','patte','jambe','pied'],[[0,0],[0,1],[0,2],[0,3],[1,3],[2,1]],['English · overlapping senses','French · selected uses'],J+'1.2, Fig. 12.3','Journey → étape, animal → patte, human leg → jambe, chair leg or human foot → pied. These are selected correspondences.')
  weave('motion',0,18,15,line('The bottle floated out'),line('La botella salió flotando'),[[0,0],[1,1],[2,3],[3,2]],['English · path on particle','Spanish · path on verb'],J+'1.2, ex. 12.5','Talmy’s example splits path and manner. Follow “out” to the verb and “floated” to the manner expression.',0,2)
  const jobs=['ápoló','tudós','mérnök','pék','tanár','esküvőszervező','vezérigazgató'],pron=['she','he','he','he','she','she','he']
  const roles=['nurse','scientist','engineer','baker','teacher','wedding planner','CEO']
  const bias=J+'7, Fig. 12.12'
  grid('jobs','Hungarian ő · job cues',[18,21,0],[15,2],ink,7,jobs.map(()=>1),bias,i=>({name:'ő egy '+jobs[i],value:'1 neutral pronoun',how:roles[i]+'. The source does not identify gender.'}),i=>['nurse','scientist','engineer','baker','teacher','planner','CEO'][i])
  grid('gender','Reported MT output',[18,15,0],[15,2],ink,7,pron.map(w=>+(w==='he')),bias,(i,v)=>({name:pron[i]+' · '+roles[i],value:'he indicator '+v,how:'Prates et al. example. This is a reported choice, not a justified inference.',inputs:[ref('jobs',i)]}),i=>pron[i])
  pron.forEach((_,i)=>wire(ref('jobs',i),ref('gender',i),ink))
  weave('form',36,18,15,['Auto','NNS'],['car','cars','auto','autos'],[[0,0],[0,1],[0,2],[0,3],[1,1],[1,3]],['Autos · lemma and tag','Surface alternatives'],k5+' 7–11','The lemma offers car or auto. Plural evidence supports cars or autos. Compare the paths into each form.',0,1)
  // The Vauquois arch. The bottom and middle routes run real lookup and permutation rules.
  const rules='Slides 7–14 · SLP3 Fig. 12.13'
  const source=['the','red','houses'],dict:Record<string,string>={the:'les',red:'rouges',houses:'maisons'}
  const literal=source.map(w=>dict[w]),perm=[0,2,1],target=perm.map(i=>literal[i])
  tape('direct','Dictionary',[-36,-3,1],16,ink,literal,rules,'Local lookup in “the red houses” gives the right forms in the wrong order.')
  tape('transfer','Transfer',[-36,2,1],12,ink,perm.map(i=>['DET','ADJ','N'][i]),rules,'Move the adjective behind the noun and preserve plural agreement.',i=>[ref('direct',perm[i])])
  tape('meaning','Interlingua',[-36,7,1],7,ink,['HOUSE','RED','PL'],rules,'Shared concepts for this example. Generating French still requires order and agreement.',i=>[ref('direct',[2,1,0][i])],7)
  tape('gen','Generated French',[-36,-8,1],16,ink,target,rules,'The same target can be reached with a local swap or a rule on the parse.',i=>[ref('transfer',i),ref('direct',perm[i])])
  perm.forEach((p,i)=>{wire(ref('direct',p),ref('gen',i),ink,[[-36+(p-1)*5,-5,3]])
    wire(ref('direct',p),ref('transfer',i));wire(ref('transfer',i),ref('meaning',[2,0,1][i]),ink)})
  const sent=[[1],[2,3],[4],[5],[],[6],[7,8]]
  weave('doc',-18,4,15,keys('F',7),keys('E',8),sent.flatMap((a,i)=>a.map(j=>[i,j-1])),['Le Petit Prince · French','English sentences'],J+'2.2, Fig. 12.4','Hypothetical document alignment in the reading. F2 and F7 split. F5 has no match.',2,-2)
  function keys(p:string,n:number){return seq(n).map(i=>p+(i+1))}
  const pairs=data.pairs,src='Study bitext · slide 17'
  grid('bitext','Bitext · '+pairs.length+' pairs',[-18,-5,-2],[17,8.4],ink,7,pairs.map(([x])=>line(x).length),src,
    (i,v)=>({name:pairs[i].join(' ↔ '),value:v+' source words',how:'One training example. Sentence pairing is supplied. Model 1 infers word links.'}),(_,v)=>String(v),{height:(_,v)=>.25+.32*v,priority:8})
  wire('bitext','lex',ink,undefined,.9)
  const {f,e,run,trained,alignTest:at,out,bleu}=z
  const m=data.models[1],right=at.right,N=right.A.length,B=m.B.length
  const pos=(i:number,j:number)=>ref('lex',m.A.indexOf(e[i]??'∅')*B+m.B.indexOf(f[j]))
  const col=(i:number)=>i%N,row=(i:number)=>Math.floor(i/N)
  const t=m.hist[s.t].T
  const em=k2+' 10–30 · channel direction'
  const indices=(i:number)=>trained.traces.flatMap((a,j)=>a.right.indices.includes(Math.floor(i/B))&&a.right.cols.includes(i%B)?[ref('bitext',j)]:[])
  grid('lex','t(f | e) · update '+s.t,[0,-16,-1],[14,11],ink,B,t.flat(),em,(i,v)=>{
    const a=Math.floor(i/B),b=i%B
    return {name:'t('+m.B[b]+' | '+m.A[a]+')',value:fmt(v),how:s.t?'Previous expected count divided by all counts for “'+m.A[a]+'”. Each English row sums to one. Highlighted pairs contain both types.':'Uniform over '+B+' French types.',inputs:s.t?indices(i):[]}
  },(_,v)=>small(v),{height:(_,v)=>.3+2*v,priority:9,max:1})
  grid('curve','Training log likelihood',[0,-24,-1],[14,2.3],ink,m.hist.length,m.hist.map(a=>a.L),em,(i,v)=>({name:'log P(f | e) · '+i,value:fmt(v),how:'Sum log mean lexical probabilities over source occurrences, conditioning on lengths. Higher is better. Height measures improvement from initialization.',inputs:refs('bitext',pairs.length)}),
    i=>(i===s.t?'▸':'')+String(i),{height:(_,v)=>.25+(v-m.hist[0].L)/50})
  const sample=right.indices.flatMap(i=>right.cols.map(j=>i*B+j))
  grid('counts','Expected counts · C',[-8,-31,0],[13,8],ink,f.length,sample.map(i=>trained.count[Math.floor(i/B)][i%B]),em,(i,v)=>({
    name:'C('+m.B[sample[i]%B]+' | '+m.A[Math.floor(sample[i]/B)]+')',value:fmt(v),how:'Add fractional credits from every occurrence in the highlighted training pairs.',inputs:[ref('lex',sample[i]),...indices(sample[i])]}),(_,v)=>small(v))
  grid('next','After one M step',[8,-31,0],[13,8],ink,f.length,sample.map(i=>trained.next[Math.floor(i/B)][i%B]),em,(i,v)=>{
    const a=Math.floor(sample[i]/B),b=sample[i]%B
    return {name:'t('+m.B[b]+' | '+m.A[a]+')',value:fmt(v),how:fmt(trained.count[a][b])+' ÷ '+fmt(sum(trained.count[a]))+' over the full French vocabulary. Visible columns show probe types only.',inputs:refs('counts',f.length).map(r=>ref(r.id,r.index!+Math.floor(i/f.length)*f.length))}
  })
  wire('counts','next')
  tape('fr','Observed · f',[0,8,3],16,ink,f,'Slide 20 · probe','Held-out French. Each word chooses a parent in the English reference or NULL.',undefined,6)
  tape('en','Reference · e + NULL',[0,-6,3],16,ink,right.A,em,'The reference is used to study alignment and evaluation only. Search never reads it.')
  const q=right.q.flat()
  grid('post','Posterior · q',[0,1,3],[16,8],ink,N,q,em,(i,v)=>{
    const r=row(i),c=col(i)
    return {name:f[r]+' ← '+right.A[c],value:fmt(v),how:fmt(right.r[r][c])+' ÷ '+fmt(sum(right.r[r]))+' across these possible parents. One row gives one unit of credit.',inputs:[ref('fr',r),...seq(N).flatMap(j=>[pos(j,r),ref('en',j)])]}
  },(_,v)=>small(v),{height:(_,v)=>.25+1.1*v,max:1,priority:10})
  q.forEach((v,i)=>{
    if(v<.025)return
    const j=row(i),k=col(i)
    wire(ref('fr',j),ref('post',i),ink,[[16*((j+.5)/5-.5),6.4,5]],v)
    wire(ref('post',i),ref('en',k),ink,undefined,v)
  })
  wire('lex','post')
  const [es,en]=split(data.witch),witch=k3+' 42–49'
  weave('witch',19,3,19,es,en,data.A,['Maria · Spanish','Mary · English'],witch,'A supplied alignment from the handout. Crossings inside a selected rectangle are legal.',5,1,7.5)
  // Inspect one real training phrase in both directions before extraction.
  const pair=28,obs=trained.traces[pair],intersection=obs.left.links.filter(([x,y])=>obs.right.links.some(([u,v])=>x===u&&y===v))
  const hard=[obs.left.links,obs.right.links,intersection,obs.A][s.direction]
  const [orig,dest]=split(pairs[pair])
  weave('grow',36,14,15,orig,dest,hard,['Training pair · French',['English chooses','French chooses','Intersection','Grown links'][s.direction]],k2+' 37 · live EM','Best parents at update '+s.t+'. NULL links are omitted. The final set starts with agreement and adds eligible links from the union.',3,1,7)
  for(const [id,words] of [['grow',orig],['growE',dest]] as const){
    const b=blocks.find(v=>v.id===id)!
    const info=b.detail
    b.detail=i=>({...info(i),value:words[i].length+' characters',inputs:[ref('bitext',pair),...info(i).inputs??[]]})
  }
  const rects=[[2,4,3,4],[7,9,5,7],[1,2,1,2],...data.rects.filter(r=>r.join()!=='7,9,5,7')]
  const sel=rects[s.rect],inside=(i:number,j:number)=>i>=sel[j]&&i<sel[j+1]
  grid('links','Consistency test',[19,-8,2],[18,8],ink,9,seq(63).map(i=>+data.A.some(([x,y])=>x===i%9&&y===Math.floor(i/9))),witch,
    (i,v)=>{const x=i%9,y=Math.floor(i/9)
      return {name:es[x]+' ↔ '+en[y],value:v?'linked':'no link',how:v&&inside(x,0)!==inside(y,2)?'One endpoint escapes. Reject this pair.':'A valid rectangle keeps both ends of every touching link.',inputs:[ref('witch',x),ref('witchE',y)]}},
    (i,v)=>{
      const a=inside(i%9,0),b=inside(Math.floor(i/9),2)
      return a&&b?(v?'[●]':'[ ]'):v?(a!==b?'×':'●'):''
    },
    {height:i=>inside(i%9,0)&&inside(Math.floor(i/9),2)?1.3:.3})
  grid('rects','Phrase pairs · '+data.rects.length+' valid',[19,-15,2],[18,3],ink,10,rects.map(r=>+consistent(data.A,r[0],r[1],r[2],r[3])),witch,
    (i,v)=>{const [a,b,c,d]=rects[i];return {name:es.slice(a,b).join(' ')+' ↔ '+en.slice(c,d).join(' '),value:v?'legal':'cut link',how:'Check all touching links in both directions.',inputs:data.A.filter(([x,y])=>x>=a&&x<b||y>=c&&y<d).map(([x,y])=>ref('links',y*9+x))}},
    (i,v)=>(i===s.rect?'▸':'')+(v?'✓':'×'),{height:i=>i===s.rect?1.2:.3})
  wire('witchE','links');wire('links','rects',ink)
  const n=s.langs
  grid('pairs','Pair rules · '+n*(n-1),[-41,-18,0],[8,8],ink,n,seq(n*n).map(i=>+(i%n!==Math.floor(i/n))),rules,(i,v)=>({
    name:'Language '+(1+Math.floor(i/n))+' → '+(1+i%n),value:v?'one transfer':'same language',how:'Each ordered pair of distinct languages needs its own transfer.'}),(_,v)=>v?'→':'–')
  grid('shared','Shared · '+2*n,[-31,-18,0],[7,8],ink,2,seq(2*n).map(()=>1),rules,i=>({name:'Language '+(1+Math.floor(i/2)),value:i%2?'one generator':'one analyzer',how:'Each language connects to the common representation in both directions.'}),i=>i%2?'gen':'read')
  wire('transfer','pairs',ink);wire('meaning','shared')
  const lmSrc=K+'Intro pp. 5–10 · toy English'
  grid('mono','English alone',[-19,-13.6,1],[16.5,5.4],ink,7,data.english.map(a=>line(a).length),lmSrc,(i,v)=>({name:data.english[i],value:v+' words',how:'Count this monolingual sentence once with two start markers and one end marker.'}),(_,v)=>String(v),{priority:5})
  const lmRow=(id:string,words:string[],x:number,y:number,w:number)=>{
    const ev=chain(['‹','‹'],[...words,'›'])
    grid(id,words.join(' '),[x,y,1],[w,2.4],ink,ev.length,ev.map(c=>c.value),lmSrc,(i,v)=>{
      const a=ev[i],inputs=data.english.flatMap((l,j)=>line(l+' ›').includes(a.token)?[ref('mono',j)]:[])
      return {name:'P('+a.token+' | '+a.ctx+')',value:fmt(v),how:'Uni, bi, trigram counts '+a.fractions.join(' · ')+'. Mix with 5%, 15%, 80%. Gold rows contain this token.',inputs}
    },i=>ev[i].token,{height:(_,v)=>.4+2*v})
    wire('mono',id,ink)
    return ev.map(e=>e.value)
  }
  const orders=[lmRow('bad',line('the houses red'),-19,-20,14),lmRow('good',line('the red houses'),-19,-26,14)]
  const channel=product(line('les maisons rouges').map(w=>mean([...line('the houses red'),'∅'].map(u=>t[m.A.indexOf(u)][m.B.indexOf(w)]))))
  grid('bayes','Channel × prior',[-19,-32,1],[14,3],ink,2,orders.map(o=>channel*product(o)**s.prior),em,(i,v)=>({
    name:i?'the red houses':'the houses red',value:fmt(v),how:'Fixed lengths. Model 1 gives both orders '+fmt(channel)+'. '+(s.prior?'Multiply by P(e) = '+fmt(product(orders[i])):'English prior switched off.'),inputs:[...refs(i?'good':'bad',s.prior?4:0),...line('les maisons rouges').flatMap(w=>[...line('the houses red'),'∅'].map(u=>ref('lex',m.A.indexOf(u)*B+m.B.indexOf(w))))]}),(_,v)=>fmt(v))
  wire('good','bayes',ink);wire('bad','bayes',ink)
  const {opts,stacks,win,route}=run
  grid('opts','Phrase table · '+opts.length+' options',[21,-23,0],[21,11],ink,2,opts.map(o=>o.p),k3+' 49 · live',(i,v)=>{
    const o=opts[i]
    return {name:o.fr+' → '+o.en,value:fmt(v),how:o.ids.length+' / '+o.total+' extractions with this French span. Gold pairs support this translation.',inputs:[...o.ids.map(j=>ref('bitext',j)),...seq(o.b-o.a).map(j=>ref('fr',o.a+j))]}
  },(i,v)=>opts[i].fr+' → '+opts[i].en+' '+small(v),{priority:8,height:(_,v)=>.2+v})
  wire('lex','opts');wire('bitext','opts',ink,[[-8,-9,-4],[11,-15,-4]])
  const searchSource=k3+' 12–26 · live beam'
  const prefix=(h:Hyp)=>h.out.join(' ')||'BOS'
  const mask=(h:Hyp)=>seq(5).map(i=>h.mask&(1<<i)?'●':'○').join('')
  const addr=(h:Hyp)=>ref('b'+h.layer,h.rank)
  const active=stacks[s.stack].slice(0,s.width)
  const beamScale=Math.max(...stacks.flatMap(layer=>layer.slice(0,s.width).map(h=>-h.score)))
  for(const [l,stack] of stacks.entries()){
    const top=stack.slice(0,s.width),id='b'+l
    grid(id,(l===s.stack?'▸ ':'')+l+' covered · '+top.length+'/'+stack.length,[31+l*5.65,1,2+Math.sin(l*.63)*3],[4.6,2*top.length],ink,1,top.map(h=>h.score),searchSource,(i,v)=>{
      const h=top[i],o=opts[h.opt]
      return {name:prefix(h),value:fmt(v),how:!h.prev?'No coverage, log 1 = 0.':mask(h)+' · '+fmt(h.prev.score)+' + ln '+fmt(o.p)+' + '+s.lm+' × '+fmt(h.lm-h.prev.lm)+' − '+s.jump+' × '+(h.dist-h.prev.dist)+' − 0.15. Rank '+(i+1)+' of '+stack.length+'.',
        inputs:h.prev?[addr(h.prev),ref('opts',h.opt)]:[]}
    },i=>l===0?'BOS':(route.includes(top[i])?'★':'')+top[i].out.at(-1)!,{max:beamScale,thickness:l===s.stack?1.75:.48,priority:l===5?7:0})
    top.forEach(h=>{
      if(!h.prev)return
      const prev=h.prev
      wire(addr(prev),addr(h),ink,undefined,route.includes(h)?1:.35,{
        source:searchSource,label:'Extend by '+opts[h.opt].en,detail:()=>({name:prefix(h),value:fmt(h.score-prev.score),how:'Change in log score from translating “'+opts[h.opt].fr+'”.',inputs:[addr(prev),ref('opts',h.opt)]})})
    })
  }
  wire('opts','b0',ink,[[29,-12,3]])
  grid('cover','Coverage · stack '+s.stack,[35,-13,3],[16,Math.max(2,1.65*active.length)],ink,5,active.flatMap(h=>seq(5).map(j=>+(!!(h.mask&(1<<j))))),searchSource,(i,v)=>{
    const h=active[Math.floor(i/5)]
    return {name:prefix(h)+' · '+f[i%5],value:v?'covered':'open',how:'Each row is a retained hypothesis. Coverage counts source positions, independent of output length.',inputs:[addr(h),ref('fr',i%5)]}
  },i=>f[i%5])
  const parts=(h:Hyp)=>[h.tm,s.lm*h.lm,-s.jump*h.dist,-.15*h.n,h.score]
  grid('features','TM  ·  LM  ·  jump  ·  phrases  ·  total',[51,-13,3],[14,Math.max(2,1.65*active.length)],ink,5,active.flatMap(parts),k5+' 54–60',(i,v)=>{
    const h=active[Math.floor(i/5)]
    return {name:prefix(h),value:fmt(v),how:['Sum of log phrase probabilities.','English log probability '+fmt(h.lm)+' × '+s.lm,'Total absolute jumps '+h.dist+' × −'+s.jump,h.n+' phrases × −0.15','Sum across this row. Higher ranks first.'][i%5],inputs:i%5===4?seq(4).map(j=>ref('features',i-4+j)):[addr(h)]}
  },(_,v)=>String(+v.toFixed(2)))
  wire('b'+s.stack,'cover',ink);wire('cover','features',ink)
  const order=route.slice(1).flatMap(h=>opts[h.opt].tokens.map(()=>h))
  tape('out','Best full path',[48,-24,1],20,ink,out,searchSource,'Read the winning backpointers in order.',i=>[addr(order[i]),ref('opts',order[i].opt)],6)
  wire(addr(win),'out',ink,[[61,-10,4],[60,-22,3]])
  lmRow('events',out,48,-29,21)
  wire('events','features',ink,[[60,-26,2],[61,-17,2]])
  // A second, token-level search reproduces SLP3's counterexample.
  const toy=J+'4 · Fig. 12.7',names=['yes','ok','EOS'],p=[.5,.4,.1],cond=[[.4,.3,.3],[.2,.7,.1]]
  grid('first','First move · k = '+s.toy,[-36,-27,0],[15,2],ink,3,p,toy,(i,v)=>({name:names[i],value:fmt(v),how:i<s.toy?'Survives the first cut.':'Outside the beam.'}),i=>(i<s.toy?'':'× ')+names[i]+' '+p[i])
  const child=cond.flatMap((r,i)=>r.map(v=>v*p[i])),choice=best(child.slice(0,3*s.toy))
  grid('second','Joint path scores',[-36,-33,0],[15,4],ink,3,child,toy,(i,v)=>({name:names[Math.floor(i/3)]+' '+names[i%3],value:fmt(v),how:p[Math.floor(i/3)]+' × '+cond[Math.floor(i/3)][i%3]+'. '+(i>=3*s.toy?'Counterfactual, parent pruned.':'EOS is certain after two words.'),inputs:[ref('first',Math.floor(i/3))]}),
    (i,v)=>(i===choice?'★ ':i>=s.toy*3?'× ':'')+names[i%3]+' '+small(v))
  for(const i of seq(s.toy*3))wire(ref('first',Math.floor(i/3)),ref('second',i),ink,undefined,child[i]/Math.max(...child))
  const Y=z.candidates
  grid('mbr','Consensus · chrF₂',[53,17,0],[12,8],ink,Y.length,z.utility.flat(),J+'4.1 · Eq. 12.17',(i,v)=>{
    const a=Y[Math.floor(i/Y.length)],b=Y[i%Y.length]
    return {name:a+' ↔ '+b,value:fmt(v),how:'Row as candidate, column as pseudo-reference. Row sum '+fmt(sum(z.utility[Math.floor(i/Y.length)]))+'.',inputs:[a,b].map(text=>ref('b5',stacks[5].findIndex(h=>prefix(h)===text)))}
  },(i,v)=>(Math.floor(i/Y.length)===best(z.utility.map(sum))?'★ ':'')+small(v))
  wire('b5','mbr',ink)
  const evalSource=J+'6.2 · live probes'
  grid('matches','Clipped matches · six probes',[42,-37,1],[14,8],ink,4,bleu.rows[0].records.flatMap((_,i)=>bleu.rows.map(r=>r.records[i].m)),evalSource,(i,v)=>{
    const j=Math.floor(i/4),r=bleu.rows[i%4].records[j]
    return {name:(1+i%4)+'-gram · '+z.hyps[j].join(' '),value:v+' / '+r.x,how:'Clip counts against “'+examples[j][1].join(' ')+'”. '+(r.a.filter((_,k)=>r.marks[k]).join(' · ')||'No matches.'),inputs:j===s.probe?[...refs('out',out.length),...refs('en',e.length)]:[]}
  },(i,v)=>(Math.floor(i/4)===s.probe?'▸':'')+v)
  grid('bleu','BLEU · '+fmt(bleu.score),[55,-37,1],[9,8],ink,2,[...bleu.rows.map(r=>r.p),bleu.bp,bleu.score],evalSource,(i,v)=>({
    name:i<4?(i+1)+'-gram precision':i===4?'Brevity penalty':'Corpus BLEU',value:fmt(v),how:i<4?bleu.rows[i].m+' clipped hits / '+bleu.rows[i].x+' candidate n-grams, pooled.':i===4?'exp(min(0, 1 − '+bleu.rows[0].y+' / '+bleu.rows[0].x+'))':'Geometric mean of the four precisions × '+fmt(bleu.bp)+'. No smoothing.',inputs:i<4?seq(6).map(j=>ref('matches',j*4+i)):i===4?seq(6).map(j=>ref('matches',j*4)):refs('bleu',5)}),
    (i,v)=>['1','2','3','4','BP','BLEU'][i]+' '+small(v),{height:(_,v)=>.25+v*2,priority:9})
  wire('out','matches',ink);wire('matches','bleu',ink)
  const h=[out.join(' '),'witness of the past,','past witness'][s.witness],r=s.witness?'witness for the past,':e.join(' ')
  const cf=chrf(h,r,s.order)
  grid('grams','Characters · '+h,[21,-32,2],[18,5],ink,cf.rows[0].x,cf.rows[0].marks,evalSource,(i,v)=>({name:cf.rows[0].a[i],value:v?'match':'miss',how:'Match once against “'+r+'” after removing spaces.',inputs:s.witness?[]:refs('out',out.length)}),i=>cf.rows[0].a[i]+(cf.rows[0].marks[i]?'':'×'))
  grid('cf','chrF₂ · '+fmt(cf.F),[21,-39,2],[18,5],ink,s.order,cf.rows.map(a=>a.m/a.x).concat(cf.rows.map(a=>a.m/a.y)),evalSource,(i,v)=>{
    const a=cf.rows[i%s.order]
    return {name:(1+i%s.order)+'-gram '+(i<s.order?'precision':'recall'),value:fmt(v),how:a.m+' / '+(i<s.order?a.x:a.y)+' · reference “'+r+'”. Mean P '+fmt(cf.p)+', mean R '+fmt(cf.q)+'.',inputs:refs('grams',cf.rows[0].x)}
  },(i,v)=>(i<s.order?'P':'R')+(i%s.order+1)+' '+small(v),{height:(_,v)=>.35+1.8*v})
  wire('grams','cf',ink)
  const net=neural.traces[s.probe],L=net.gold.length,gold=net.gold.map(i=>neural.words[i]),neuralSrc='Trained comparison · '+J+'3'
  grid('causal','Target self-attention',[-19,-43,0],[11,8],ink,L,net.causal.flat(),neuralSrc,(i,v)=>({
    name:'Query '+(1+Math.floor(i/L))+' → '+(1+i%L),value:fmt(v),how:i%L>Math.floor(i/L)?'Future position masked.':'Scaled dot product and softmax over the gold prefix.'}),(_,v)=>small(v))
  grid('cross','Cross-attention',[-5,-43,0],[11,8],ink,5,net.cross.flat(),neuralSrc,(i,v)=>({
    name:'Predict '+gold[Math.floor(i/5)]+' → '+f[i%5],value:fmt(v),how:'Trained decoder query scores all five final encoder keys. Row softmax weights their values.',inputs:[...refs('fr',5),...seq(L).map(j=>ref('causal',Math.floor(i/5)*L+j))]}),(_,v)=>small(v),{height:(_,v)=>.3+v,priority:4})
  grid('loss','Gold loss · in target order',[9,-43,0],[12,3],ink,L,net.gold.map((v,i)=>-Math.log(net.p[i][v])),neuralSrc,(i,v)=>({
    name:gold[i]+' · CE',value:fmt(v),how:'−ln '+fmt(net.p[i][net.gold[i]])+'. Top guess “'+neural.words[best(net.p[i])]+'”. Next input uses the gold token.',inputs:seq(5).map(j=>ref('cross',i*5+j))}),(i,v)=>(best(net.p[i])===net.gold[i]?'':'× ')+small(v),{height:(_,v)=>.3+Math.log1p(v)})
  wire('causal','cross',ink);wire('cross','loss',ink)
  assemble(blocks,paths)
  return {blocks,paths,hard,rects,sel,es,en,cf,h,r,active,mask}
}
