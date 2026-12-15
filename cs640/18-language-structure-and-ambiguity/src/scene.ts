import {arrange} from './architecture.ts'
import type {Block,Path,Ref,Detail,XYZ} from '../../../engine/types.ts'
import {D,parse,flat,bracket,key,tag,transition,solve,names,range,sum,fmt,pct} from './model.ts'
import type {State,Tree} from './model.ts'
export const mint='#55ebce',ice='#9cbbff',coral='#ff927d',gold='#ffd079',pink='#e9a2ff',white='#e6f4ff',slate='#52788c'
export const headings:Record<string,string>={cat:'Rule test',chart:'Span chart',left:'Tree A',right:'Tree B',hmm:'Tag paths',prob:'HMM inputs',ner:'Names',graph:'Head scores',dep:'Word links',jet:'Crossing arcs',growth:'Parse counts',eval:'Attachment',derive:'Rewrites'}
export function build(s:State){
 const blocks:Block[]=[],links:Path[]=[],strong=new Set<string>()
 const groups:Record<string,string[]>={},area:Record<string,string>={}
 const headers:Record<string,string>={},arrows:Record<string,string>={}
 const R=(id:string,index=0):Ref=>({id,index})
 function add(g:string,b:Block,title=''){
  blocks.push({quantity:'rest',plane:'xy',thickness:.46,gap:.09,...b})
  ;(groups[g]??=[]).push(b.id);area[b.id]=g
  if(title)headers[b.id]=title
 }
 function row(g:string,id:string,label:string,source:string,at:XYZ,size:[number,number],color:string,caps:string[],values:number[],detail:(i:number)=>Detail,title='',opt:Partial<Block>={}){
  add(g,{id,label,at,size,color,cols:values.length,values,caption:i=>caps[i],detail,source,...opt},title)
 }
 function wire(from:Ref,to:Ref,color:string,options:Partial<Path>={},arrow?:string){
  const id=options.id??'wire'+links.length
  if(color===gold||color===coral&&!arrow||from.id==='vit')strong.add(id)
  links.push({id,from,to,color:'#4F7A3A',strength:.85,...options})
  if(arrow!==undefined)arrows[id]=arrow
 }
 const chosen=new Map<string,number[]>()
 const {chart,rules,trees,w,n,best,mass,pair,spans,match,cross,neural}=parse(s)
 const learn=!!(s.neural&&s.sample<5),book=s.sample===5
 const origin=learn?'SLP3 §19.7 · training fit':book?'SLP3 Fig. 19.10 · uniform rules':'Slides 14–20 · toy PCFG'
 const W=21.6,u=W/n
 const C=(i:number,j:number)=>R('c'+(j-i),i)
 const child=(t:Tree)=>C(t.i,t.j)
 const name=(a:string,i:number,j:number)=>a+'('+i+','+j+')'
 const rule=(t:Tree)=>t.a+' → '+rules[t.rule].rhs.join(' ')
 const explain=(t:Tree)=>rule(t)+' · '+[rules[t.rule].p,...t.children.map(x=>x.p)].map(fmt).join(' × ')+' = '+fmt(t.p)
 const selectedPath=new Set(flat(pair[0]).map(t=>t.i+'-'+t.j))
 const order=range(n*(n+1)/2),limit=Math.round(order.length*s.fill/100)
 const on=(i:number,j:number)=>j*(j-1)/2+j-i<=limit
 const path=new Set<string>()
 function walk(i:number,j:number){
  path.add(i+'-'+j)
  if(j>i+1){walk(i,neural[i][j].k);walk(neural[i][j].k,j)}
 }
 if(learn)walk(0,n)
 // One long, legible foundation. The smaller copy keeps the words aligned with chart cells.
 row('base','sentence','Sentence',origin,[0,1.15,3.4],[76,2.55],white,w,range(n).map(i=>i+1),i=>({name:w[i],value:'Word '+(i+1),how:'Follow this token to its one-word span in the chart.'}),'',{thickness:16,gap:.025})
 row('chart','words','Input words',origin,[0,3.36,0],[32,1.9],white,w,range(n).map(i=>i+1),i=>({name:w[i],value:'('+i+','+(i+1)+')',how:'Word '+(i+1)+' between two fenceposts. The grammar looks up its lower-case spelling.',inputs:[R('sentence',i)]}),'',{thickness:15.6,gap:.055})

 for(let d=1;d<=n;d++){
  const cols=n+1-d,y=d*12/n
  const cells=range(cols).map(i=>chart[i][i+d])
  const labels=cells.map(c=>[...new Set(c.map(t=>t.a))])
  const vals=cells.map((c,i)=>learn?neural[i][i+d].v:c.length)
  const caps=cells.map((c,i)=>{
   if(!on(i,i+d))return '…'
   if(learn)return neural[i][i+d].a+' '+neural[i][i+d].v.toFixed(1)
   if(!c.length)return i+'·'+(i+d)
   if(d===n)return 'S ×'+trees.length
   return labels[i].join('/')+(c.length>labels[i].length?' ×'+c.length:'')
  })
  row('chart','c'+d,'Width '+d,origin,[0,y,-d*.27],[cols*u,Math.min(1.07,8.4/n)],mint,caps,vals.map((v,i)=>on(i,i+d)?v:0),i=>{
   const j=i+d,c=cells[i],z=neural[i][j],span=w.slice(i,j).join(' ')
   if(learn)return {name:name(z.a,i,j),value:fmt(z.v),how:span+' · best nonempty logit '+fmt(Math.max(...z.row.slice(1)))+' − Ø '+fmt(z.row[0])+' = '+fmt(z.local)+(d===1?'':'. Best split '+z.k+' adds '+fmt(neural[i][z.k].v)+' and '+fmt(neural[z.k][j].v))+'.',inputs:d===1?[R('words',i)]:[C(i,z.k),C(z.k,j)]}
   const inputs:Ref[]=d===1?[R('words',i)]:c.length?c.flatMap(t=>t.children.map(child)):range(d-1).flatMap(k=>[C(i,i+k+1),C(i+k+1,j)])
   return {name:span+' ('+i+','+j+')',value:labels[i].join(', ')||'∅',how:c.length?c.length+' derivation'+(c.length===1?'':'s')+'. '+c.slice(0,3).map(t=>explain(t)+(t.children.length?' at k='+t.children[0].j:'')).join('. ')+(c.length>3?' … Cycle through complete trees below.':''):'No production matches '+(d===1?'this spelling.':'either side as a pair at any of the '+(d-1)+' possible splits.'),inputs:inputs.filter((r,k)=>k===inputs.findIndex(x=>x.id===r.id&&x.index===r.index))}
  },d===n?(limit<order.length?'CKY  /  '+limit+' of '+order.length:learn?'Neural CKY · '+fmt(neural[0][n].v):'CKY  /  '+trees.length+' S tree'+(trees.length===1?'':'s')):'',{quantity:learn?'signed':'count',max:learn?Math.max(...neural.flat().map(z=>Math.abs(z.v))):Math.max(...chart.flat().map(c=>c.length)),tint:i=>!on(i,i+d)?'#304351':learn?(path.has(i+'-'+(i+d))?mint:slate):!vals[i]?slate:vals[i]>1?gold:mint})
  for(let i=0;i<cols;i++){
   const j=i+d
   if(!on(i,j))continue
   const z=neural[i][j]
   const refs=learn?(d===1?[R('words',i)]:[C(i,z.k),C(z.k,j)]):d===1?[R('words',i)]:cells[i].flatMap(t=>t.children.map(child))
   if(learn&&!path.has(i+'-'+j))continue
   for(const a of refs.filter((r,k)=>k===refs.findIndex(x=>x.id===r.id&&x.index===r.index)))wire(a,C(i,j),learn||trees.length>2&&selectedPath.has(i+'-'+j)?gold:mint,{strength:.5})
  }
 }
 // Two side branches unwrap the packed chart. Node heights are derived from actual subtree depth.
 for(const [b,t] of pair.entries()){
  const g=b?'right':'left',x=b?24:-24,color=b?coral:gold,nodes=flat(t)
  const index=trees.indexOf(t),root=b?'B':'A',rail='tokens'+root
  const depth=(v:Tree):number=>1+Math.max(0,...v.children.map(depth))
  const loc=(v:Tree):XYZ=>[x+((v.i+v.j)/2-n/2)*u,depth(v)*11.7/depth(t),2-(v.j-v.i)*.23]
  const id=(v:Tree)=>root+(v===t?'':nodes.indexOf(v))
  row(g,rail,'Yield '+root,origin,[x,0,2],[W,1.16],white,w,range(n).map(i=>i+1),i=>({name:w[i],value:'Word '+(i+1),how:'Read the terminal leaves from left to right.',inputs:[R('words',i)]}))

  for(const v of nodes){
   if(t.p===best.p)chosen.set(id(v),[0])
   const children=v.children.length?v.children.map(c=>R(id(c))):[R(rail,v.i)]
   const same=flat(pair[1-b]).some(q=>key(q)===key(v)&&rule(q)===rule(v))
   const title=v===t?(trees.length===1?(b?'Same tree · one reading':'Only S tree'):root+'  /  Tree '+(index+1)+'  ·  '+pct(t.p/mass)+(t.p===best.p?'  ★':'')):''
   row(g,id(v),name(v.a,v.i,v.j),origin,loc(v),[Math.min(2.26,u),1.08],same&&v!==t?mint:color,[v.a],[v.p],()=>({name:w.slice(v.i,v.j).join(' '),value:fmt(v.p),how:explain(v)+(v===t?'. Divide by sentence mass '+fmt(mass)+' for '+pct(v.p/mass)+' among parses.':'.'),inputs:[...children,child(v)]}),title)
   for(const a of children)wire(a,R(id(v)),same?mint:color)
  }
  wire(R('odds',index),R(rail,b?0:n-1),color,{via:[[b?3:-3,28,-1]],strength:t.p/mass})
 }
 row('chart','odds','Tree probability',origin,[0,21.4,0],[Math.max(9,trees.length*1.6),2.8],gold,trees.map(t=>limit<order.length?'…':pct(t.p/mass)),trees.map(t=>limit<order.length?0:t.p/mass),i=>({name:'Tree '+(i+1),value:pct(trees[i].p/mass),how:fmt(trees[i].p)+' ÷ '+fmt(mass)+' · '+bracket(trees[i],w),inputs:[C(0,n)]}),'',{quantity:'share',plane:'xz',height:(_,v)=>1.2+3.3*v,tint:i=>trees[i]===pair[0]?gold:trees[i]===pair[1]?coral:mint})
 if(limit===order.length)trees.forEach((_,i)=>wire(C(0,n),R('odds',i),mint))
 const par=[match/spans[0].length,match/spans[1].length,2*match/(spans[0].length+spans[1].length),cross]
 row('left','parseval','PARSEVAL · A vs B','SLP3 §19.8',[-24,-2.3,2],[18,1.16],mint,par.map((v,i)=>['P ','R ','F1 ','Cross '][i]+(i===3?v:pct(v))),par,i=>({name:['Precision','Recall','F1','Crossing brackets'][i],value:fmt(par[i]),how:match+' equal nonleaf triples among '+spans[0].length+' in A and '+spans[1].length+' in B (reference). '+(i===3?'Count A brackets interleaving any B bracket.':i===2?'Harmonic mean.':'Divide matches by '+(i?'reference':'predicted')+' count.'),inputs:[R('A'),R('B')]}))
 const tagger=tag(s.mask),{A,B,tags,words,v,back,path:route,emit}=tagger
 const H='SLP3 Figs. 18.12–14',T=tags.length
 const mat=(g:string,id:string,title:string,x:number,y:number,values:number[][],explain:(j:number,i:number)=>Detail)=>{
  const len=values[0].length
  row(g,id,title,H,[x,y,-22],[len*2.85,values.length*1.32],ice,values.flat().map(v=>!v?'·':v<.001?v.toExponential(1).replace('.0e','e'):String(+v.toPrecision(3)).replace(/^0\./,'.')),values.flat(),k=>explain(Math.floor(k/len),k%len),title,{cols:len,quantity:'share'})
 }
 mat('prob','trans','A  /  previous → next',-58,6,A,(j,i)=>({name:'P('+tags[i]+' | '+(j?tags[j-1]:'start')+')',value:fmt(A[j][i]),how:'WSJ transition slice. '+(j===2&&i===2?'10,471 of 13,124 modals precede VB. Table uses its printed value.':'Row conditions on the previous tag. Missing tag columns retain their probability mass.')}))
 mat('prob','emit','B  /  tag → word',-38,6,B,(j,i)=>({name:'P('+words[i]+' | '+tags[j]+')',value:fmt(B[j][i]),how:'WSJ observation slice. '+(i===1&&j===1?'4,046 occurrences of will among 13,124 modals.':'Count this tag and word together, divide by tag count.')}))
 const tx=-21
 row('hmm','obs','Observed words',H,[tx,0,-20],[W,1.18],white,words,range(5).map(i=>i+1),i=>({name:words[i],value:'Observation '+(i+1),how:s.mask&&i%2===0?'Ignored. The emission factor is one.':'The observed word selects a column of B.'}))
 const vals=tags.flatMap((_,j)=>v.map(q=>q[j]))
 row('hmm','vit','Viterbi prefixes',H,[tx,6.5,-20],[W,10.4],ice,vals.map((v,k)=>v?tags[Math.floor(k/5)]:'·'),vals,k=>{
  const j=Math.floor(k/5),t=k%5,a=back[t][j],ignored=s.mask&&t%2===0
  return {name:'v'+(t+1)+'('+tags[j]+') · '+words[t],value:fmt(v[t][j]),how:(t?'Best of seven. '+tags[a]+' prefix '+fmt(v[t-1][a])+' × ':'Start ')+fmt(A[a+1][j])+' × '+fmt(emit(j,t))+(ignored?' (word ignored).':' (emission).')+(v[t][j]?'':' No positive path.'),
  inputs:[R('obs',t),R('trans',(a+1)*T+j),...ignored?[]:[R('emit',k)],...t?range(T).map(i=>R('vit',i*5+t-1)):[]]}
 },'Viterbi  /  '+route.map(r=>tags[r]).join('  '),{quantity:'share',max:Math.max(...vals),height:k=>route[k%5]===Math.floor(k/5)?2.05:.68,cols:5,gap:.16,order:'column',tint:k=>route[k%5]===Math.floor(k/5)?mint:vals[k]?ice:slate})
 chosen.set('vit',route.map((j,t)=>j*5+t))
 route.forEach((r,i)=>{if(i)wire(R('vit',route[i-1]*5+i-1),R('vit',r*5+i),mint)})

 const ratios=D.stats.map(a=>a[1]/sum(a))
 row('hmm','stats','Ambiguity · WSJ and Brown','SLP3 Fig. 18.4',[tx,-2.5,-20],[W,1.45],ice,ratios.map((v,i)=>['Types ','Tokens '][i%2]+pct(v)),ratios,i=>({name:(i<2?'WSJ':'Brown')+' · ambiguous '+(i%2?'tokens':'types'),value:pct(ratios[i]),how:D.stats[i][1]+' tagged more than one way out of '+sum(D.stats[i])+'.'}),'',{quantity:'share',height:i=>.3+ratios[i]*2})
 const ner=names(s),src='SLP3 Figs. 18.7, 16 · §18.6'
 for(const [r,id] of ['names','gold','guess'].entries()){
  const caps=[ner.words,ner.ref,ner.tags][r]
  row('ner',id,['Words','Reference','Prediction'][r],src,[3,2.3+r*3,-20],[24,1.38],pink,caps,caps.map((t,i)=>r?+(t!=='O'):i+1),i=>({name:ner.words[i],value:caps[i],how:r?'Flat '+['IO','BIO','BIOES'][s.scheme]+' encoding. '+(caps[i]==='O'?'Outside any mention.':'Prefix gives the boundary. Suffix gives the entity type.'):'Short shape '+caps[i].replace(/[A-Z]/g,'X').replace(/[a-z]+/g,'x')+'. Gazetteer bit '+Number(D.entities.places.includes(i))+' in Fig. 18.16.',inputs:r?[R('names',i)]:[]}),['','Gold','Your labels'][r],{tint:i=>r===0?white:caps[i]!==ner.ref[i]?coral:caps[i]==='O'?slate:pink})
 }
 row('ner','shapes','Short shape and place list',src,[3,-.4,-20],[24,1.38],white,ner.words.map((w,i)=>w.replace(/[A-Z]+/g,'X').replace(/[a-z]+/g,'x')+' '+Number(D.entities.places.includes(i))),ner.words.map((_,i)=>Number(D.entities.places.includes(i))),i=>({name:ner.words[i],value:D.entities.places.includes(i)?'Listed':'Absent',how:'X represents capitals, x lowercase. The bit checks a place list. Compare this clue with the gold span.',inputs:[R('names',i)]}),'Shape · place list',{quantity:'share'})
 row('ner','entityScore','Exact entities',src,[3,12,-20],[16,1.25],pink,ner.scores.map((v,i)=>['P ','R ','F1 '][i]+pct(v)),ner.scores,i=>({name:['Precision','Recall','F1'][i],value:fmt(ner.scores[i]),how:ner.right+' exact spans. '+ner.guess.length+' proposed, '+ner.gold.length+' gold. '+(i===2?'Twice matches over both totals.':'Divide by '+(i?'gold.':'proposed.')),inputs:['gold','guess'].flatMap(id=>range(ner.words.length).map(k=>R(id,k)))}),'Entity matches',{quantity:'share'})
 for(const [i,t] of ner.tags.entries())if(t!=='O')wire(R('names',i),R('gold',i),pink)
 wire(R('guess',5),R('entityScore',2),pink)
 const {trace,rec,words:dw,rel,head}=transition(s)
 const depSrc='SLP3 §§20.1–2'
 const depW=24
 function arcRail(g:string,id:string,x:number,z:number,words:string[],parent:number[],rels:string[],attached:number[],width:number){
  const pos=(i:number)=>x+width*((i+.5)/words.length-.5)
  const included=attached.map(i=>[i,parent[i]].sort((a,b)=>a-b))
  const crossing=(i:number)=>included.some(([a,b])=>{
   const [l,r]=[i,parent[i]].sort((a,b)=>a-b)
   return a<l&&l<b&&b<r||l<a&&a<r&&r<b
  })
  const src=g==='jet'?'SLP3 Eq. 20.3':depSrc
  const ref=(i:number)=>R(id,i)
  row(g,id,'Dependency words',src,[x,5,z],[width,1.25],coral,words,words.map((_,i)=>i),i=>{
   const chain=[i]
   while(attached.includes(chain.at(-1)!))chain.push(parent[chain.at(-1)!])
   return {name:words[i],value:!i?'ROOT':attached.includes(i)?rels[i]:'pending',how:chain.reverse().map(k=>words[k]).join(' → ')+(crossing(i)&&attached.includes(i)?'. Its arc crosses another arc.':''),inputs:attached.includes(i)?[ref(parent[i])]:[]}
  },'',{tint:i=>!i?gold:attached.includes(i)?coral:white})
  for(const i of attached){
   const j=parent[i],label=rels[i],l=pos(j),r=pos(i),h=6.3+Math.abs(i-j)*1.36
   const aid=id+'-arc'+i
   wire(ref(j),ref(i),crossing(i)?gold:coral,{id:aid,via:[[l+(r-l)*.18,h-.45,z],[(l+r)/2,h,z],[r+(l-r)*.18,h-.45,z]],label,source:src,detail:()=>({name:words[j]+' → '+words[i],value:label,how:'Head → dependent. '+(crossing(i)?'Crosses another link in this order.':'The label names a grammatical function.'),inputs:[ref(j),ref(i)]})},label)
   groups[g].push(aid);area[aid]=g
  }
 }
 arcRail('dep','arcs',0,19,dw,head,rel,rec.arcs.map(a=>a[1]),depW)
 arcRail('jet','jet',-29,19,D.jetwords,D.jet,'_ nsubj root det obj det obl nsubj cop advmod acl:relcl'.split(' '),range(10).map(i=>i+1),29)
 for(const [rowId,list,x] of [['stack',rec.stack,-6.4],['buffer',rec.q,6.4]] as const){
  const slots=list.length?list:[-1]
  row('dep',rowId,rowId,depSrc,[x,1.9,19],[11.9,1.25],rowId==='stack'?mint:ice,slots.map(i=>dw[i]??'empty'),slots,i=>({name:rowId+' · '+(i+1),value:dw[slots[i]]??'empty',how:'Before action '+s.time+' · '+rec.act+'. '+(rowId==='stack'?'Top is on the right.':'Take from the left.'),inputs:list.length?[R('arcs',slots[i])]:[]}),rowId==='stack'?'Stack  →':'Buffer  →')
 }
 chosen.set('moves',[s.time])
 row('dep','moves','Transition history',depSrc,[0,-.45,19],[depW,1.23],mint,trace.map((v,i)=>v.act==='DONE'?'✓':v.act==='REDUCE'?'↓':v.act[0]+i),range(trace.length),i=>({name:'State '+i,value:trace[i].act,how:'Stack ['+trace[i].stack.map(j=>dw[j]).join(', ')+'] · buffer ['+trace[i].q.map(j=>dw[j]).join(', ')+']. '+trace[i].arcs.length+' arcs.',inputs:i?[R('moves',i-1)]:[]}), '',{tint:i=>i===s.time?gold:i<s.time?mint:slate})
 const [ref,test]=D.attach,ew='Book me the flight through Houston'.split(' ')
 const flags=[0,1,2].map(i=>test.map((a,j)=>Number((i===2||a[0]===ref[j][0])&&(i===0||a[1]===ref[j][1]))))
 row('eval','grade','Attachment by token','SLP3 Fig. 20.15 · reconstruction',[29,1,19],[19,4.2],coral,flags.flatMap((f,i)=>f.map((v,j)=>['UAS','LAS','LS'][i]+' '+(v?'✓':'×'))),flags.flat(),i=>{
  const j=i%6,m=Math.floor(i/6),edge=(a:(string|number)[])=>[...['ROOT',...ew]][+a[0]]+' → '+ew[j]+' ('+a[1]+')'
  return {name:ew[j],value:flags[m][j]?'match':'miss',how:edge(ref[j])+' vs '+edge(test[j])+'. Illustrative wrong head for me. '+sum(flags[m])+'/6 match this test.'}
 },'UAS '+sum(flags[0])+'/6    LAS '+sum(flags[1])+'/6    LS '+sum(flags[2])+'/6',{cols:6,tint:i=>flags.flat()[i]?mint:coral})
 row('eval','gradeWords','Evaluation sentence','SLP3 Fig. 20.15',[29,-2,19],[19,1.2],white,ew,range(6),i=>({name:ew[i],value:'Word '+(i+1),how:'Compare its proposed head and label with the reference.'}))
 const solution=solve(s.weight),{tree,edges,stages,total}=solution,cycle=stages[0].cycle
 const graphSrc='SLP3 Figs. 20.11–13 · reconstruction',gw=['ROOT','Book','that','flight','pair']
 const contracted=s.phase===2&&cycle.length,stage=stages[+!!contracted],use=s.phase===3?tree:stage.chosen
 const ix=contracted?[0,1,4]:[0,1,2,3],px=(i:number)=>27+((ix.indexOf(i)+.5)/ix.length-.5)*21
 row('graph','heads','Head candidates',graphSrc,[27,6,-20],[21,1.42],coral,ix.map(i=>gw[i]),ix,i=>({name:gw[ix[i]],value:ix[i]===4?'contracted cycle':i?'one incoming edge':'no parent',how:ix[i]===4?'Parallel edges remember their original endpoints.':'Follow each chosen head back toward ROOT.',inputs:stage.edges.filter(e=>e[1]===ix[i]).map(e=>R('edges',e[3]))}))
 for(const [a,b,v,id] of stage.edges)if(use.includes(id)){
  const y=6+(a<b?1:-1)*(2.35+Math.abs(px(a)-px(b))*.16)
  wire(R('heads',ix.indexOf(a)),R('heads',ix.indexOf(b)),s.phase<2&&cycle.includes(b)?gold:coral,{id:'choice'+id,via:[[(px(a)+px(b))/2,y,-20]],label:'Chosen arc',source:graphSrc,detail:()=>({name:gw[a]+' → '+gw[b],value:String(s.phase===1||s.phase===2&&!contracted?stages[0].scaled[id]:v),how:'Incoming edge selected in this phase.',inputs:[R('edges',id)]})},String(s.phase===1||s.phase===2&&!contracted?stages[0].scaled[id]:v))
  groups.graph.push('choice'+id);area['choice'+id]='graph'
 }
 chosen.set('edges',use)
 const costs=s.phase===1||s.phase===2?stages[0].scaled:edges.map(e=>e[2])
 row('graph','edges','Edge scores',graphSrc,[27,-1,-20],[21,4.1],coral,edges.map(([i,j],k)=>gw[i][0]+'→'+gw[j][0]+' '+costs[k]),costs,i=>{
  const [a,b,v]=edges[i]
  return {name:gw[a]+' → '+gw[b],value:String(costs[i]),how:'Raw '+v+' − strongest incoming '+(v-stages[0].scaled[i])+' = '+stages[0].scaled[i]+'. '+(use.includes(i)?'Selected.':'Outside this selection.'),inputs:edges.flatMap(([,j],k)=>j===b&&k!==i?[R('edges',k)]:[])}
 },'',{quantity:'signed',cols:3,height:i=>use.includes(i)?1.72:.7,tint:i=>use.includes(i)?gold:slate})
 const grow=D.growth
 row('growth','growth','Trees','Slide 18 · toy PCFG',[29,6.2,19],[19,1.1],gold,grow.map(r=>String(r[1])),grow.map(r=>r[1]),i=>({name:grow[i][0]+' added PPs',value:grow[i][1]+' trees',how:grow[i][2]+' spans and '+grow[i][3]+' possible split positions in total. Bar height uses ln(1 + tree count).'}),'PPs  /  0 to '+(grow.length-1),{quantity:'count',plane:'xz',tint:i=>i===s.sample-13?gold:slate,height:(_,v)=>.54+Math.log1p(v)*.63})
 for(const [k,lines] of [D.derive,D.reduce].entries()){
  const id=k?'bottom':'top'
  row('derive',id,k?'Reduction':'Expansion','Slides 9, 12–13',[-49+(k?5.8:-5.8),5,1],[10.7,13],k?gold:mint,lines,lines.map(t=>t.split(' ').length),i=>({name:'Form '+i,value:lines[i],how:i?'From '+lines[i-1]+(k?' by grouping.':' by one rewrite.'):'Begin with '+lines[i]+'.',inputs:i?[R(id,i-1)]:[]}),k?'Bottom up':'Top down',{cols:1,quantity:'count',max:Math.max(...lines.map(t=>t.split(' ').length))})
 }
 row('derive','language','All generated strings','Slide 10',[-49,-4,1],[23,4.5],ice,D.language,range(D.language.length),i=>({name:'String '+(i+1),value:D.language[i],how:'Choose a subject noun, a verb, then no object or one of two objects. No semantic filter.'}),'',{cols:3})
 const sentence=String(D.cat[s.cat][0]).split(' '),length=Math.max(sentence.length,D.slots.length)
 const idx=range(length),width=length*3.15,prefix=idx.map(i=>Number(i<D.slots.length&&!!sentence[i]&&D.slots[i].includes(sentence[i].toLowerCase())))
 for(let j=1;j<length;j++)prefix[j]*=prefix[j-1]
 const catSrc='Slide 22 · six-slot grammar'
 row('cat','slots','Required words',catSrc,[-49,-9,1],[width,1.32],white,idx.map(i=>D.slots[i]?.join('/')??'end'),idx,i=>({name:'Slot '+(i+1),value:D.slots[i]?.join(' or ')??'end',how:'The rule requires all six positions and no further words.'}),'Allowed words')
 row('cat','actual','Test sentence',catSrc,[-49,-12,1],[width,1.32],white,sentence,idx,i=>({name:'Word '+(i+1),value:sentence[i],how:'Compare its lower-case form with the slot above.',inputs:[R('slots',i)]}),'Input')
 row('cat','prefix','Accepted prefix',catSrc,[-49,-15,1],[width,1.32],white,prefix.map((v,i)=>v?'✓':i===prefix.indexOf(0)?'×':'—'),prefix,i=>({name:'Through word '+(i+1),value:prefix[i]?'Fits':'Rejected',how:prefix[i]?'All words through this position match.':i===prefix.indexOf(0)?'Expected '+(D.slots[i]?.join(' or ')??'the end')+', got '+sentence[i]+'.':'An earlier slot already failed.',inputs:[R('slots',i),R('actual',i),...i?[R('prefix',i-1)]:[]]}),'Prefix test',{quantity:'share',tint:i=>i===prefix.indexOf(0)?coral:white})
 for(const i of idx)wire(R('actual',i),R('prefix',i),mint)
 wire(R('language',2),R('slots',0),mint,{flow:false})
 arrange(blocks,links,area,n)
 return {blocks,links,strong,area,groups,headers,arrows,trees,w,match,par,solution,trace,rec,route,ner,limit,order,chosen}
}
