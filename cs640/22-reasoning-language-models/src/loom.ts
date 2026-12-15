import {place,wireY,lanes,entry,exit} from './architecture.ts'
import type {Block,Detail,Path,XYZ,Ref} from '../../../engine/types.ts'
import {data,num,pct,range,sum,face,best,type Result,type Run} from './lab.ts'
const plum='#7A3E6E'
const ref=(id:string,index?:number)=>({id,index})
const cells=(id:string,n:number)=>range(n).map(i=>ref(id,i))
const info=(name:string,value:string,how:string,inputs?:Ref[]):Detail=>({name,value,how,inputs})
const local='Local experiment'
const A='ABCD'
export const names=['Answer with steps','Brief answer','Echo the question','Continue the story']
const choose=(v:number)=>Math.round(100*v)+'%'
const str=(v:number)=>String(v)

export function loom(r:Run,x:Result){
  const blocks:Block[]=[],paths:Path[]=[]
  function row(id:string,label:string,values:number[],caption:(i:number,v:number)=>string,
    detail:(i:number,v:number)=>Detail,opts:Partial<Block>={}){
    const b:Block={id,label,at:[0,0,0],color:plum,values,cols:values.length,size:[1,1],
      caption,detail:i=>detail(i,values[i]),source:local,...opts}
    if(['scale','easy','common','symbol','control','author'].includes(id))b.max=100
    blocks.push(b)
  }
  function link(from:string|Ref,to:string|Ref,via?:XYZ[],opt:Partial<Path>={}){
    const u=typeof from==='string'?ref(from):from,v=typeof to==='string'?ref(to):to
    paths.push({id:'to-'+u.id+'-'+(u.index??'')+'-'+v.id+'-'+(v.index??''),from:u,to:v,color:plum,via,...opt})
  }
  const counts=(_:number,v:number)=>str(v),prob=(_:number,v:number)=>choose(v)

  const p=x.mixed[r.iter]
  row('base','Corpus · continuations',data.base,(i,v)=>A[i]+' ×'+v,
    (i,v)=>info(names[i],pct(x.base[i]),v+' of '+sum(data.base)+' observed replies to the same request. Count and normalize.'))
  row('mask','SFT · loss mask',[0,0,0,1,1,1],i=>['Still','heads','?','Two','flips','yes'][i]+' '+(i<3?'0':'1'),
    (i,v)=>info(i<3?'Prompt':'Answer',str(v),v?'Include this target’s negative log probability.':'Condition on this token. Its own prediction contributes zero loss.'),{source:'Slide 7 · example with two flips'})
  row('demo','Demonstrations',x.demo,(i,v)=>A[i]+' ×'+v,
    (i,v)=>info(names[i],str(v)+' / '+sum(x.demo),'Synthetic answer labels. Slider reallocates examples between detailed A and terse B.'))
  row('sft','SFT · reply odds',x.sft,(i,v)=>A[i]+' '+choose(v),
    (i,v)=>info(A[i]+' · '+names[i],pct(v),'Start at corpus frequencies. '+r.demos+' cross-entropy updates toward the demonstration shares.',
      [...cells('base',4),...cells('demo',4)]))

  row('rank','Rank · best first',x.ranking.map((_,j)=>4-j),i=>A[x.ranking[i]],
    i=>info(names[x.ranking[i]],'Rank '+(i+1),'Simulated labeler order for the four possible completions. One ordering yields all six pairs.',[ref('sft',x.ranking[i])]))
  link('sft','scores')
  row('scores','Learned reward  rθ',x.scores,(i,v)=>A[i]+' '+v.toFixed(1),
    (i,v)=>info(names[i],num(v),r.fit+' updates from zero. Minimize mean pair loss '+num(x.loss)+' by moving winners up and losers down.',cells('rank',4)))
  row('pairs','Preference · P(win)',x.chances,(i,v)=>x.pairs[i].map(j=>A[j]).join('›')+' '+choose(v),
    (i,v)=>{const [j,k]=x.pairs[i];return info(A[j]+' preferred to '+A[k],pct(v),'σ('+num(x.scores[j])+' − '+num(x.scores[k])+') · loss = −ln p = '+num(-Math.log(v)),[ref('scores',j),ref('scores',k)])},
    {cols:3})

  row('batch','Policy draws',p.count,(i,v)=>A[i]+' ×'+v,
    (i,v)=>info(names[i],str(v),'Draw '+sum(p.count)+' replies from the current policy. Reward advantage over its mean = '+num(p.A[i])+'.',[ref('policy',i),...cells('scores',4)]))
  row('policy','PPO · round '+r.iter,p.old,(i,v)=>A[i]+' '+choose(v),
    (i,v)=>info(A[i]+' · '+names[i],pct(v),r.iter?'Four clipped gradient steps per batch since SFT. Last batch sampled this '+x.mixed[r.iter-1].count[i]+' times. Mean reward now '+num(p.reward)+'.':'Initial policy equals SFT.',[...cells('sft',4),...cells('scores',4)]))
  link('scores','policy')
  for(const [j,run] of [x.plain,x.mixed].entries()){
    const id=j?'mixed':'plain'
    row(id,j?'Replay · '+num(p.ce)+' nats':'PPO only · '+num(x.plain[r.iter].ce)+' nats',run.map(d=>d.ce),(_,v)=>num(v),
      (i,v)=>info('Corpus loss · round '+i,num(v)+' nats','−Σ base × ln(policy) at replay weight '+(j?r.mix/100:0)+'. Policy '+run[i].old.map(pct).join(' / '),[...cells('base',4),...cells('scores',4)]))

  }
  for(const [j,v] of [x.conf,x.actual].entries()){
    const id=j?'hits':'conf'
    row(id,j?'Observed accuracy':'Confidence · ECE '+num(x.ece),v,prob,(i,n)=>info('Group '+(i+1),pct(n),
      j?data.hits[i]+' correct in 100 simulated trials at original chance '+(i+1)*10+'%.':'Original '+(i+1)*10+'% stretched to 1 − (1 − p)^'+num(1+r.boost/100)+'. Gap '+num(Math.abs(n-x.actual[i])),j?undefined:[ref('hits',i)]))
  }
  // One coin LM. Two solved prefixes, then the same four actions.
  const moves=[...x.moves].map(c=>+(c==='F'))
  row('start','Start · heads',[1],()=>'H',()=>info('Initial coin','Heads','F flips the coin. S skips a turn. The task asks if heads survives.'),{shape:'sphere'})
  row('moves','Four moves',moves,i=>x.moves[i],(i,v)=>info('Move '+(i+1),v?'Flip':'Skip','Chosen in the console. Both prompts receive this same instruction.'))
  row('direct','Direct · '+face(best(x.direct.p)),x.direct.p,(i,v)=>face(i)+' '+choose(v),
    (i,v)=>info('P('+face(i)+' | direct)',pct(v),'FS?T|'+x.moves+'? · softmax of ['+x.direct.logits.map(num).join(', ')+'] at τ '+r.temp/100+'.',cells('moves',4)))
  row('greedy','Worked · greedy',x.greedy.map(v=>v.chance),(i,v)=>face(x.greedy[i].value)+' '+choose(v),
    (i,v)=>{const g=x.greedy[i];return info('Move '+(i+1)+' → '+face(g.value),pct(v),'FS?TT|'+x.moves+'?'+g.prefix+' · logits '+g.logits.map(num).join(', ')+'. Pick the larger probability.',[...cells('moves',4),...cells('greedy',i)])})
  row('truth','Exact · '+x.right,x.truth.map(i=>1-i),(i)=>face(x.truth[i]),
    (i,v)=>info('True state after '+(i+1),face(1-v),(i?face(x.truth[i-1]):'H')+(moves[i]?' flips to ':' stays ')+face(1-v),[ref(i?'truth':'start',i?i-1:0),ref('moves',i)]))
  const orders=range(4).map(j=>range(r.n).sort((a,b)=>x.draws[a][j].value-x.draws[b][j].value))
  const node=(i:number,j:number)=>j<0?ref('start',0):ref('lane'+j,orders[j].indexOf(i))
  const detail=(i:number,j:number)=>{
    const g=x.draws[i][j]
    return info('Path '+(i+1)+' · '+g.prefix+' → '+face(g.value),pct(g.chance),
      'P(H) = '+pct(g.p[0])+'. Draw '+num(g.u!)+(g.value?' ≥ ':' < ')+num(g.p[0])+'. '+(g.value===x.truth[j]?'Matches':'Misses')+' the true state '+face(x.truth[j])+'.',
      [...cells('moves',4),...range(j).map(k=>node(i,k))])
  }
  for(const j of range(4)){
    const id='lane'+j,order=orders[j]
    row(id,(j+1)+(moves[j]?' · Flip':' · Skip'),order.map(i=>x.draws[i][j].chance),
      i=>face(x.draws[order[i]][j].value),i=>detail(order[i],j),
      {cols:1,shape:'sphere'})
    for(const i of order){
      const g=x.draws[i][j]
      const y=(k:number)=>k<0?entry[1]:wireY(k,orders[k].indexOf(i),r.n)
      const z=(i-(r.n-1)/2)*.56
      const prev=j?lanes[j-1][0]:entry[0],next=lanes[j][0],reach=(next-prev)*.34
      link(node(i,j-1),node(i,j),[[prev+reach,.88*y(j-1)+.12*y(j),z],[next-reach,.12*y(j-1)+.88*y(j),z]],
        {strength:g.chance,label:'State transition',id:'strand-'+i+'-'+j,detail:()=>detail(i,j)})
    }
  }
  row('vote','Vote · '+face(best(x.votes)),x.votes,(i,v)=>face(i)+' ×'+v,(i,v)=>info('Votes for '+face(i),v+' / '+r.n,
    'Count final tokens. '+x.draws.filter(d=>d[3].value===i&&d.some((q,k)=>q.value!==x.truth[k])).length+' of these paths miss at least one true state.',range(r.n).filter(k=>x.draws[k][3].value===i).map(k=>node(k,3))),
    {cols:1})
  x.draws.forEach((d,i)=>{
    const y=wireY(3,orders[3].indexOf(i),r.n)
    link(node(i,3),ref('vote',d[3].value),[[29,y,0],[34,exit[1]+(d[3].value?-3.25:3.25),0]],{strength:d[3].chance,id:'strand-'+i+'-4',label:'Count final token'})
  })
  row('space','All paths · P(H) '+pct(x.exact),x.all.map(a=>a.p),i=>x.all[i].s,
    (i,v)=>info(x.all[i].s,pct(v),'Product of the four conditional probabilities. Sum paths ending in H to get '+pct(x.exact)+'.',cells('moves',4)),
    {cols:8})
  row('beam','Beam · best '+x.beams[3][0].s,x.beams[3].map(v=>v.p),i=>x.beams[3][i].s,
    (i,v)=>info(x.beams[3][i].s,pct(v),'Retain up to '+r.beam+' prefixes by product after each move. Winners by depth '+x.beams.map(q=>q[0].s).join(' → '),[ref('space',x.all.findIndex(q=>q.s===x.beams[3][i].s))]))

  const book=data.paper
  function evidence(id:string,label:string,names:string[],rows:number[][],source:string,series=['Direct','CoT'],unit='%'){
    if(r.delta&&series[0]==='Direct'){
      const diff=rows[1].map((v,i)=>+(v-rows[0][i]).toFixed(1))
      row(id,label.replace('%','· CoT gain (pp)'),diff,(i,v)=>names[i]+' '+(v>0?'+':'')+v,
        (i,v)=>info('Gain · '+names[i],str(v)+' pp',rows[1][i]+'% CoT − '+rows[0][i]+'% direct. Difference in percentage points.'),
        {source:'Wei · '+source,cols:diff.length})
      return
    }
    const values=rows.flat(),n=names.length
    const cat=(i:number)=>Math.floor(i/n)
    row(id,label,values,(i,v)=>names[i%n]+' '+v,(i,v)=>info(series[cat(i)]+' · '+names[i%n],str(v)+unit,label+'. Reported '+(unit?'accuracy.':'count.')+' '+(rows.length>1?'Compare down the column.':'Hover each result for its condition.')),
      {source:'Wei · '+source,cols:n})
  }
  evidence('scale','Wei · GSM8K %',['8B','62B','540B'],book.scale,'Table 2')
  evidence('easy','Wei · MAWPS %',['Op','Eq','±','Multi'],book.easy,'Table 3',['Direct','CoT'],'%')
  evidence('control','LaMDA · GSM8K / MAWPS %',['Base','Eq','Dots','After','CoT'],[book.controls,book.mawps],'Table 6',['GSM8K','MAWPS'],'%')
  evidence('author','GSM8K · prompt variants %',['A','B','C','S','α','β','γ'],[book.author],'Table 6',['LaMDA'],'%')
  evidence('common','PaLM · commonsense %',['CS','QA','Date','Sport','Plan'],book.common,'Table 4',['Direct','CoT'],'%')
  evidence('symbol','Letters  /  Coins  ·  %',['L2','L3','L4','C2','C3','C4'],book.symbol,'Table 5',['Direct','CoT'],'%')
  evidence('repair','Wrong answers · LaMDA',['Calc','Map','Omit','Major'],[book.repair],'D.2',['Repair needed'],'')
  evidence('fix','PaLM · errors repaired',['Meaning','Omit','Other'],book.fix,'Fig. 9',['62B missed','540B fixed'],'')
  row('apples','Wei · cafeteria',[23,23-20,23-20+6],counts,(j,v)=>info(['Start','After lunch','After purchase'][j],v+' apples',['Original stock.','23 − 20 = 3','3 + 6 = 9. The reported direct answer was 27.'][j],j?[ref('apples',j-1)]:[]),{source:'Wei Fig. 1'})
  row('pie','Wei · pie slices',[5*8,14,5*8-14],counts,(j,v)=>info(['Total','Left','Eaten'][j],str(v),['5 pies × 8 slices.','Given as remaining. The model called these eaten.','40 − 14. Asked for eaten, but the model called this remainder.'][j],j===2?cells('pie',2):[]),{source:'Wei Table 9'})
  row('golf','Kojima · golf balls',[16,16/2,16/2/2],counts,(j,v)=>info(['All balls','Golf balls','Blue golf balls'][j],str(v),j?'Divide the previous count by two.':'Given by the juggler problem.',j?[ref('golf',j-1)]:[]),{source:'Slide 16 · Raschka Fig. 6'})
  // Six actual strings. A separate editable probe leaves the comparison set fixed.
  const tags=['Ø','…','Slip','Exact','Exact','Slip']
  row('texts','Candidate · work / answer',x.texts.map(t=>t.length),(i)=>tags[i]+' '+x.texts[i].at(-10),
    (i,v)=>info('Reply '+(i+1),v+' chars',x.texts[i],[...cells('truth',4)]))
  for(const [j,id] of ['acc','fmt','rule'].entries()){
    const values=j<2?x.marks.map(m=>m[j]):x.rewards
    row(id,['Accuracy','Format','Rule · sum'][j],values,counts,(i,v)=>info('Reply '+(i+1)+' · '+tags[i],str(v),
      j===2?x.marks[i][0]+' × '+r.accuracy+' + '+x.marks[i][1]+' × '+r.format+' · switches only affect the sum.':j?'Nonempty <think> content required. Even dots pass.':'Compare the final token to '+face(x.truth[3])+'. Ignore the work.',
      j===2?[ref('acc',i),ref('fmt',i)]:[ref('texts',i),...j?[]:[ref('truth',3)]]))
  }
  for(const [j,id] of ['pure','warm'].entries()){
    const vals=x.policies[j][r.iter]
    row(id,j?'SFT + RL':'Pure RL',vals,(i,v)=>['Ø','…','Slip','OK','OK×','Slip×'][i]+' '+choose(v),
      (i,v)=>info('Reply '+(i+1),pct(v),(j?'Start with 8 updates on reply 4. ':'Start uniform. ')+r.iter+' expected reward updates. '+x.texts[i],cells('rule',6)))
  }
  row('probe','Try a reply',[...x.check,x.check[0]*r.accuracy+x.check[1]*r.format],(i,v)=>['Acc','Fmt','Sum'][i]+' '+v,
    (i,v)=>info(['Final match','Nonempty tags','Enabled total'][i],str(v),x.probe,i===2?cells('probe',2):[ref('truth',3)]))
  row('roots','Recheck · a = 2',data.roots,(_,v)=>num(v),(i,v)=>info('Quartic root '+(i+1),num(v),v<0?'Reject. The outer square root cannot be negative.':v*v>2?'Reject. Squaring lost the constraint 2 − x² ≥ 0.':'Valid. √(2 − √(2+x)) = '+num(Math.sqrt(2-Math.sqrt(2+v)))+'.'),
    {source:'Slide 26 · computed roots'})
  row('pool','R1 · SFT pool',book.pool,(i,v)=>['CoT ','V3 '][i]+v/1000+'k',
    (i,v)=>info(i?'Knowledge · V3':'Reasoning · intermediate R1',v.toLocaleString('en-US'),pct(v/sum(book.pool))+' of the shared tuning set. Different recipients use these texts.'),{source:'Raschka · §3'})
  row('teacher','GRU · moves → states',data.text.map((_,i)=>+(i<r.student)),
    i=>data.moves[i]+' '+data.text[i],
    (i,v)=>info('Question '+(i+1)+' · '+data.moves[i],data.text[i],'Greedy teacher with worked prompt. '+(v?'Used in student fit.':'Excluded from student fit.')+' True states '+data.moves[i].split('').map((_,j)=>face(data.moves[i].slice(0,j+1).split('F').length%2===0?1:0)).join('')+'.'),
    {cols:4})
  row('student','Student · P(H), P(T)',x.student.flat(),prob,
    (i,v)=>{const j=Math.floor(i/2);return info(['H flip','H skip','T flip','T skip'][j]+' → '+face(i%2),pct(v),'('+x.counts[j][i%2]+' + 1) / ('+sum(x.counts[j])+' + 2) · smoothed counts of teacher transitions.',[...new Set(x.refs[j].map(k=>Math.floor(k/4)))].map(k=>ref('teacher',k)))},
    {cols:2})
  row('copy','Student · greedy',x.imitate.map(q=>q.value),(_,v)=>face(v),
    (i,v)=>info('Move '+(i+1),face(v),'Choose the more frequent teacher output for previous state and action. Ties favor H.',[ref('moves',i),...i?[ref('copy',i-1)]:[],ref('student',x.imitate[i].row*2),ref('student',x.imitate[i].row*2+1)]))
  place(blocks,r.n)
  return {blocks,paths}
}

