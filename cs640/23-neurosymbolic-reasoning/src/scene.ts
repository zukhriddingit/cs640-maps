import {arrange} from './architecture.ts'
import type {Block,Path,XYZ,Ref,Detail} from '../../../engine/types.ts'
import {data,range,sum,fmt,geometry,agent,critique,reviews,hanoi,replay,othello,letters,side,type Run} from './lab.ts'

const idea='#9A4A2C',rule='#9A4A2C',soft='#9A4A2C',bad='#E2452B',obs='#9A4A2C'
export type Part=Block & {points?:XYZ[],sizes?:XYZ[],kind?:'disk',tag?:string}
export const ref=(id:string,index=0):Ref=>({id,index})
const refs=(id:string,n:number)=>range(n).map(i=>ref(id,i))
const names=['Algebra','Geometry','Number theory','Combinatorics','Inequalities']
const graphCache=new Map<number,ReturnType<typeof hanoi>>()
const apple='Shojaee §3.1',math='Shao §2',ag='Trinh & Luong',tools='Crawshaw · GitHub'
export function build(r:Run){
 const blocks:Part[]=[],paths:Path[]=[]
 function block(id:string,label:string,source:string,at:XYZ,size:[number,number],color:string,
  values:number[],detail:(i:number)=>Detail,opts:Partial<Part>={}){
  blocks.push({id,label,source,at,size,cols:values.length,values,color,detail,quantity:'rest',thickness:.42,
   gap:.065,caption:(_,v)=>fmt(v),...opts})
 }
 function link(from:string|Ref,to:string|Ref,color:string,via?:XYZ[],strength=.8,flow=true){
  paths.push({id:'wire'+paths.length,from:typeof from==='string'?{id:from}:from,
    to:typeof to==='string'?{id:to}:to,color,via,strength,flow})
 }
 function row(id:string,label:string,source:string,at:XYZ,w:number,color:string,values:number[],titles:string[],how:string,
  suffix='',options:Partial<Part>={}){
  const max=/^cn|^refine/.test(id)?1:/^(nonlinear|linear)$/.test(id)?30:suffix==='%'?100:id==='ag'?30:Math.max(...values,1e-8)
  block(id,label,source,at,[w,2.2],color,values,i=>({name:titles[i],value:fmt(values[i])+suffix,how}),
   {max,...options})
 }
 const binary=(i:number,v:number)=>v?'✓':'×'
 const {n,move}=r
 if(!graphCache.has(n))graphCache.set(n,hanoi(n))
 const g=graphCache.get(n)!,code=g.trace[move],steps=g.moves.length
 const coords:XYZ[]=g.states.map((s,i)=>{
  // Recursive corner permutation keeps the endpoints of each legal bridge adjacent.
  const corners=[[0,0],[0,1],[1,0]]
  let x=0,z=0
  for(let j=n-1;j>=0;j--){
   const k=s[j], [u,v]=corners[k]
   x+=2**j*(u+v*.5);z+=2**j*v
   const b=(k+1)%3,c=(k+2)%3
   ;[corners[b],corners[c]]=[corners[c],corners[b]]
  }
  return [-25+18*(x/steps-.5),g.dist[i]/steps*2.4,7.5-15*z/steps]
 })
 const rad=Math.min(1.8,12/steps)
 block('graph','Hanoi · '+g.states.length+' states',apple,[-25,1,0],[18,15],obs,g.dist,i=>{
  const prev=g.neighbors[i].filter(j=>g.dist[j]===g.dist[i]-1)
  return {name:'Pegs · '+g.states[i].join(' '),value:g.dist[i]+' moves from start',
    how:'Smallest disk first. '+(i?'BFS adds one to a predecessor’s distance. ':'All on peg 0. ')+g.neighbors[i].length+' legal neighbors.',
    inputs:prev.map(j=>ref('graph',j))}
 },{shape:'sphere',points:coords,sizes:coords.map((_,i)=>Array(3).fill(i===code?rad*1.6:rad) as XYZ),
   caption:i=>String(g.dist[i]),priority:8})
 const offsets=[0,0,0]
 const disks:XYZ[]=[],sizes:XYZ[]=[]
 for(let i=n-1;i>=0;i--){
  const peg=g.states[code][i],width=1.1+3.6*(i+1)/n
  disks[i]=[-25+(peg-1)*6,.5+offsets[peg]++*.78,13];sizes[i]=[width,.71,width]
 }
 block('disks','Move '+move+' of '+steps,apple,[-25,1,13],[18,4],idea,range(n).map(i=>i+1),i=>({
  name:'Disk '+(i+1),value:'peg '+g.states[code][i],
  how:move?'Last [disk, from, to] = ['+g.moves[move-1].join(', ')+']. Only a top disk can move.':'Initial stack, largest on bottom.',
  inputs:[ref('graph',code)]}),{kind:'disk',points:disks,sizes,caption:()=>'',priority:4})
 block('pegs','Pegs · 0 to 2',apple,[-25,0,13],[18,4.8],rule,offsets,
  i=>({name:'Peg '+i,value:offsets[i]+' disks',how:'Count entries equal to '+i+' in the current state.',inputs:[ref('graph',code)]}),
  {thickness:.24,caption:()=>''})
 const attempts=g.moves.map((triple,i)=>r.slip&&i===1?[1,0,triple[2]]:triple)
 const {fault,reason,solved}=replay(n,attempts)
 block('moves',fault?'Rejected at move '+fault:solved?'Recursive plan · legal':'Goal missed',apple,[-25,0,18.3],[18,3],rule,attempts.map(v=>v[0]),i=>{
  const triple=attempts[i]
  return {name:'Attempt '+(i+1),value:'['+triple.join(', ')+']',how:fault&&i>=fault-1?i===fault-1?reason+' Stop here.':'Unexecuted suffix after the illegal move.':'Legal top disk, destination empty or larger.',inputs:fault&&i>1?[]:[ref('graph',g.trace[i])]}
 },{cols:Math.min(16,steps),caption:(i,v)=>fault&&i>=1?i===1?'×':'–':String(v),
 priority:1})
 link(ref('graph',code),'disks',idea,undefined,.8,false)
 const ns=data.apple[0] as number[],acc=data.apple[1] as number[][],eff=data.apple[2] as number[]
 const title=ns.map(v=>'N = '+v)
 const approx='Approximate marker read from the slide, Claude 3.7 Sonnet. Gaps in sampled N. '
 row('standard','Standard · %','Slide 9 ≈ Fig 1',[-26,0,-22],16,obs,acc[0],title,approx+'Final accuracy without thinking.','%')
 row('thinking','Thinking · %','Slide 9 ≈ Fig 1',[-26,0,-17],16,idea,acc[1],title,approx+'Final accuracy with thinking.','%')
 row('effort','Effort · k tokens','Slide 9 ≈ Fig 1',[-26,0,-12],16,soft,eff,title,approx+'Response length with thinking.','k')
 const given=data.given
 for(const j of [0,1])row(j?'recipe':'default',j?'Given recursion · %':'Default prompt · %','Slide 10 ≈ Fig 8b',
  [-43,0,-9+j*5],13,j?idea:obs,given[j],range(12).map(v=>'N = '+(v+1)),
  'Approximate Claude thinking accuracy from slide 10. '+(j?'Pseudocode included.':'No recipe.'),'%')
 const trials=[data.jump,data.boat.map(a=>a.join('')),data.blocks.map(a=>a.map(v=>v||'–').join('/'))]
 const trial=trials[r.trial],puzzle=['Checkers','River','Blocks'][r.trial]
 block('trial',puzzle+' · '+(trial.length-1)+' moves','Shojaee A.1',[-43,0,4],[12,10],rule,
  trial.flatMap(s=>Array.from(s.padEnd(Math.max(...trial.map(x=>x.length)),' ')).map(c=>c.charCodeAt(0))),
  i=>{
   const stride=Math.max(...trial.map(x=>x.length)),j=Math.floor(i/stride)
   return {name:'State '+j,value:trial[j],how:['Red right, blue left. Slide or jump one opposite piece.',
    'Bits for a₁ a₂ a₃ A₁ A₂ A₃ and boat. 1 = right bank. Each crossing passes both bank checks and the boat check.',
    'Bottom to top, stacks separated by /. Move one top block.'][r.trial],inputs:j?range(stride).map(k=>ref('trial',(j-1)*stride+k)):[]}
  },{cols:Math.max(...trial.map(x=>x.length)),caption:(_,v)=>String.fromCharCode(v),
    priority:2})
 const diff=range(9).map(i=>2**(i+1)-1)
 row('length','Hanoi · minimum moves','Shojaee Fig 9',[-43,0,14],15.3,obs,diff,diff.map((_,i)=>'N = '+(i+1)),
  'Twice the smaller solution plus one central transfer. Compare the state count 3ᴺ.')
 const {board,flips,player}=othello(r.turn)
 const square=(i:number)=>'ABCDEFGH'[i>>3]+(1+i%8)
 block('board','Othello · ply '+r.turn,'Slides 13–14',[-45,0,-19],[10,10],rule,board,i=>({
  name:square(i),value:board[i]?board[i]>0?'Black':'White':flips[i].length?'Legal':'Empty',
  how:(player>0?'Black':'White')+' to play. '+(flips[i].length?'Would flip '+flips[i].map(square).join(', ')+'.':'A move needs an empty square and at least one bracketed line.'),
  inputs:flips[i].map(k=>ref('board',k))}),{cols:8,caption:i=>board[i]?(board[i]>0?'●':'○'):flips[i].length?'+' : '',
   priority:3})
 for(const j of [0,1])row(j?'nonlinear':'linear',j?'Two layers · error %':'Linear · error %','Slide 14',[-60,0,-22+6*j],15.8,j?rule:obs,
  (j?data.data.nonlinear:data.data.linear)[r.probe],range(8).map(i=>'Layer '+(i+1)),['Randomized','Championship','Synthetic'][r.probe]+' representation. Board reconstruction error, separate from move legality.','%')
 row('errors','Illegal move %','Slide 13',[-60,0,-10],15.8,bad,data.data.move,['Untrained','Championship','Synthetic','Filtered synthetic'],
  'Reported move prediction errors. The board is a rules replay.','%')
 const ruleScore=[r.answer,r.format,r.answer+r.format]
 block('rule','R1-Zero · add','Slide 3',[-10,0,-18],[11,3],idea,ruleScore,i=>({
  name:['Accuracy','Format','Rule reward'][i],value:String(ruleScore[i]),
  how:i===2?'Accuracy '+r.answer+' + format '+r.format+'. This toy uses binary components.':'Toggle this binary check below.',inputs:i===2?refs('rule',2):[]}),
  {caption:(i,v)=>['Acc','Form','Sum'][i]+' '+v,priority:3})
 const q=critique(r),{draft:d}=q
 block('draft','T(N) · '+(d.c?'2T(N−1) + 1':'2T(N−1)'),'Local induction · Shao §1',[0,0,-8],[13,2.4],idea,d.values,i=>({
  name:'T('+i+')',value:String(d.values[i]),how:i?'2 × '+d.values[i-1]+' + '+d.c+(d.c?' includes the largest disk.':' omits the largest disk.'):'Simulator seed 0. '+(d.base?'Base case stated.':'Draft omits the base case.'),
  inputs:i?[ref('draft',i-1)]:[]}),{priority:7})
 const exact=d.values.map((v,i)=>2**i-1-v)
 block('gap','Missing moves','Local check',[-8,0,-2],[5,5],bad,exact,i=>({
  name:'N = '+i,value:String(exact[i]),how:'Minimum '+(2**i-1)+' minus predicted '+d.values[i]+'. The simulator supplies T(0).',inputs:[ref('draft',i)]}),
  {cols:4})
 const values=[d.score,q.predicted,q.pay.agreement,r.format,q.quality,q.pay.verifier]
 const why=['Complete = 1, missing base only = ½, bad recurrence = 0.','A narrow reviewer. '+(r.judgment?'Alleges a fictitious extra move.':r.blind?'Looks only at the claimed conclusion.':'Checks recurrence and base case.'),
  '1 − |'+d.score+' − '+q.predicted+'|.','Require critique and boxed score in the prescribed format.',
  r.judgment===0?'No false allegations. A missed flaw alone escapes this test.':q.quality?'Mix of justified and invented objections.':'All alleged flaws invented.',
  r.format+' × '+q.pay.agreement+(r.meta?' × '+q.quality:' (meta off)')]
 block('gate','Reviewer · reward '+fmt(q.pay.verifier),'Shao Eqs 1–3',[.5,0,-2],[9.6,5.5],soft,values,i=>({
  name:['Expert sᵢ','Predicted s′ᵢ','Rscore','Rformat','Rmeta','Rᵥ'][i],value:fmt(values[i]),how:why[i],
  inputs:[refs('gap',7),refs('draft',7),refs('gate',2),[],[ref('gate',1),ref('gate',0)],[ref('gate',3),ref('gate',2),...r.meta?[ref('gate',4)]:[]]][i]}),
  {cols:3,caption:(i,v)=>['s','s′','Match','Form','Meta','Rᵥ'][i]+' '+fmt(v),priority:6})
 const writer=[d.report,q.claim,q.writer]
 block('writer','Self-check','Shao Eqs 4–6',[9,0,-2],[4.5,6.5],idea,writer,i=>({
  name:['Proof score s','Own grade s′','Generator reward'][i],value:fmt(writer[i]),
  how:['Separate reviewer, '+(r.blind?'blind to defects.':'checks both obligations.'),'Self-analysis has no invented objections in this example.',
   r.format+' × (0.76 × '+d.report+' + 0.24 × '+fmt(1-Math.abs(d.report-q.claim))+' × 1).'][i],
  inputs:i===2?[...refs('writer',2),ref('gate',3)]:refs('draft',7)}),
  {cols:1,caption:(i,v)=>['Proof','Self','Pay'][i]+' '+fmt(v)})
 const {scores,votes,ok,count,label}=reviews(r)
 block('scores','Analyses','Shao §2.3',[-8,0,6],[4,7],soft,scores,i=>({name:'Critique '+(i+1),value:fmt(scores[i]),how:'Example input grade. '+(scores[i]===1?'No issue to check.':'Submit objection to three reviewers.')}),{cols:1})
 block('votes','Meta votes','Shao §2.3',[-2,0,5.12],[5.3,5.25],soft,votes.flat(),i=>({
  name:'Review '+(1+i%3)+' of critique '+(1+Math.floor(i/3)),value:votes.flat()[i]?'Confirm':'Reject',
  how:'Example vote. A strict majority must confirm this one complaint.',inputs:[ref('scores',Math.floor(i/3))]}),
  {cols:3,caption:binary})
 block('valid','Valid?','Shao §2.3',[3,0,5.12],[2.4,5.25],rule,ok.slice(0,3).map(Number),i=>({
  name:'Critique '+(i+1),value:String(ok[i]),how:sum(votes[i])+' of 3 votes. Need more than half.',
  inputs:range(3).map(j=>ref('votes',3*i+j))}),{cols:1,caption:binary})
 block('label','Label · '+label,'Shao §2.3',[8.5,0,6],[5,4],rule,[count,r.k],i=>({
  name:i?'Threshold k':'Confirmed at minimum',value:String(i?r.k:count),
  how:i?'Required corroboration for the lowest grade.':count+' confirmed at '+Math.min(...scores)+'. Result = '+label+'.',
  inputs:i?[]:[...refs('valid',3),...refs('scores',4)]}),{caption:(i,v)=>(i?'k ':'# ')+v})
 link(ref('draft',0),ref('gap',2),idea,[[-7.1,5,11.3],[-8,4.1,12]])
 link(ref('gap',3),ref('gate',0),soft);link(ref('gate',5),ref('writer',2),soft)
 link(ref('writer',0),ref('draft',6),idea,[[11.2,3.4,12.8],[11.4,4.3,10.8],[9,5.7,9]])
 link('scores','votes',soft);link('votes','valid',rule);link('valid','label',rule)
 link(ref('label',0),ref('gate',5),soft,[[5.8,1.5,20],[4,2.7,18.7]])
 for(let i=0;i<3;i++)row('cn'+i,['Gemini 2.5 Pro','GPT-5 Thinking High','DeepSeekMath-V2'][i],'Shao Fig 1',[3,0,-24+i*5],11,[obs,idea,soft][i],data.data.cnml[i],names,'Mean proof score including partial credit, graded by the authors’ verifier.')
 for(let i=0;i<2;i++){
  row('refine'+i,['Pass@1','Best@32'][i],'Shao Fig 2',[17,0,-24+i*5],12,i?idea:soft,data.data.refine[i],range(8).map(j=>'Cap '+(j+1)),i?'Select by self-grade, then measure with the verifier.':'Average thread-final proof score, including partial credit.')
  row('bench'+i,['Deep Think Gold','Math V2 Heavy'][i],'Shao Fig 3',[30,0,-24+i*5],10,i?soft:obs,data.data.bench[i],['Basic','Advanced'],'Human evaluation. Different expert teams.','%')
 }
 const geo=geometry(r),{a,b,c,h,pts,m,mid,p,x,hidden,facts,inputs,text}=geo
 const loc=([x,z]:number[]):XYZ=>[26+x,1+z*.21,6-z]
 const triangle=pts.map(loc)
 block('triangle',letters[a]+letters[b]+(r.legs?' = ':' ≠ ')+letters[a]+letters[c],ag+' · slide 25',[26,1,0],[15,h],rule,geo.lens,i=>({
  name:letters[i]+' · opposite '+side[i],value:fmt(geo.lens[i]),how:'Length from local diagram coordinates. Proof rules use stated premises only.'}),
  {points:triangle,shape:'sphere',sizes:triangle.map(()=>[1.4,1.4,1.4]),caption:i=>letters[i],priority:9})
 for(const i of range(3))link(ref('triangle',i),ref('triangle',(i+1)%3),rule,undefined,1,false)
 if(mid){
  block('D','D · midpoint '+side[m],ag,loc(mid),[1.2,1.2],idea,[geo.lens[m]/2],()=>({
   name:side[m]+' / 2',value:fmt(geo.lens[m]/2),how:'Construct midpoint and join to '+letters[m]+'. '+(m===a?'Splits the base.':'Splits a leg.'),
   inputs:[ref('triangle',m),ref('rank',m)]}),{shape:'sphere',caption:()=>'D',thickness:1.2,priority:5})
  link(ref('triangle',m),'D',idea)
 }
 block('facts',geo.proved?'Goal proved':'Goal open','Slide 25 · SSS',[26,0,11],[18,5],rule,facts,i=>({
  name:text[i],value:facts[i]?i<2?'Given':'Derived':'Unavailable',
  how:['Equal legs must be given.','The selected construction fixes the midpoint.','Midpoint splits the base.','D lies between the base vertices.','Draw the shared median.','Equal legs, equal halves and shared median imply congruence.','Corresponding angles agree.','Replace rays through D by the base rays.'][i],
  inputs:i===0?[ref('triangle',b),ref('triangle',c)]:i===1&&mid?[ref('D')]:inputs[i].map(k=>ref('facts',k))}),
  {cols:4,caption:(i,v)=>v?(i===7?'∠'+letters[b]+' = ∠'+letters[c]:text[i].replaceAll(' ','')):'· '+['legs','mid','halves','rays','shared','SSS','angles','goal'][i],priority:6})
 if(mid)link('D',ref('facts',1),idea)
 link(ref('triangle',b),ref('facts',0),rule)
 block('features','Input · 6','Local MLP',[44,0,-6],[16,2.3],obs,x,i=>({
  name:(i<3?'Equal legs at '+letters[i]:'Relative '+side[i-3]),value:fmt(x[i]),how:i<3?'Indicator from the stated premises.':'Length divided by perimeter '+fmt(sum(geo.lens)),inputs:refs('triangle',3)}),{caption:(_,v)=>String(+v.toFixed(3))})
 block('hidden','tanh · 8','Local MLP',[44,1,-1],[16,2.2],idea,hidden,i=>({
  name:'Hidden unit '+(i+1),value:fmt(hidden[i]),how:'tanh of 6 products plus bias. Weights '+geo.net.w1[i].map(fmt).join(', ')+'. Bias '+fmt(geo.net.b1[i])+'.',inputs:refs('features',6)}))
 block('rank','Midpoint proposal','Local MLP',[44,0,5],[16,3],idea,p,i=>({
  name:'P(midpoint '+side[i]+')',value:fmt(p[i]),how:'Softmax of logits '+geo.z.map(fmt).join(', ')+'. Trained on synthetic isosceles triangles only.',inputs:refs('hidden',8)}),
  {caption:(i,v)=>side[i]+' '+(+(v*100).toFixed(2))+'%',priority:7})
 function synapse(from:Ref,to:Ref,weight:number,value:number,bias:number,pulse:boolean){
  const first=from.id==='features'
  const x0=-20+(from.index!-(first?2.5:3.5))*21/(first?6:8)
  const x1=-20+(to.index!-(first?3.5:1))*(first?21/8:6)
  const y=first?6:12,z=first?-5:-11
  // Fan in to a narrow cable, fan out at the next shelf. Parallel strands
  // keep their own pickable weights and direction of contribution.
  const lane=(to.index!+from.index!*.13-(first?3.9:1.45))*.16
  link(from,to,idea,[[x0,y+1.1,z-2],[-20+lane,y+3,z-3],[x1,y+4.9,z-4]],Math.min(1,Math.abs(weight)*.35),pulse)
  Object.assign(paths.at(-1)!,{id:from.id+'-'+from.index+'-'+to.index,source:'Local MLP · update '+r.epoch,label:'Weight '+(from.index!+1)+' → '+(to.index!+1),
   detail:()=>({name:'Contribution',value:fmt(value*weight),how:fmt(value)+' × '+fmt(weight)+'. Sum incoming products and add bias '+fmt(bias)+' before '+(to.id==='hidden'?'tanh.':'softmax.'),inputs:[from]})})
 }
 for(const j of range(8)){
  for(const k of range(6))synapse(ref('features',k),ref('hidden',j),geo.net.w1[j][k],x[k],geo.net.b1[j],k===j%6)
  for(const i of range(3))synapse(ref('hidden',j),ref('rank',i),geo.net.w2[i][j],hidden[j],geo.net.b2[i],j%3===i)
 }
 if(mid)link(ref('rank',m),'D',idea,[[-9,18,-17],[0,21,-17],[7,17,-16],[8,8,-10],[17,8,-10]])
 row('training','Loss · update '+r.epoch,'Local MLP',[44,0,11],13,obs,data.model.loss,data.model.loss.map((_,i)=>'Update '+i),'Cross-entropy over '+data.model.training+' training diagrams. Targets from rule traceback.','',{caption:()=>''})
 row('ag','IMO-AG-30',ag,[44,0,-14],13,rule,data.data.ag,['Wu','AlphaGeometry','Gold mean'],'Problems solved under competition time limits.',' / 30',{caption:(i,v)=>['Wu','AG','Gold'][i]+' '+v})
 // UCT trace. Group by unique prefixes. Rewards are from the root perspective.
 const samples=data.tree.slice(0,r.rolls) as [number[],number,number[],number[]][]
 for(let level=0;level<4;level++){
  const id='tree'+level,n=level?3*2**(level-1):1
  const visit=range(n).map(()=>0),wins=visit.slice()
  for(const [path,v] of samples){
   const k=path.slice(0,level).reduce((a,b)=>2*a+b,0)
   visit[k]++;wins[k]+=v
  }
  block(id,['Root · '+r.rolls+' visits','First moves','Opponent','Outcomes'][level],'Slide 28 · local UCT',[27,3-level,17+level*3.4],[21,1.65],level%2?idea:obs,visit,i=>({
   name:'Branch '+(i+1),value:wins[i]+' / '+visit[i],how:'Payoff sum / visits. '+(visit[i]?'Mean '+fmt(wins[i]/visit[i])+'.':'Unvisited.')+' Back up the same terminal reward.',
   inputs:level===3?[]:range(level?2:3).map(j=>ref('tree'+(level+1),2*i+j))}),
   {shape:'sphere',points:visit.map((_,i)=>[27+21*((i+.5)/n-.5),3-level,17+level*3.4]),
    sizes:visit.map(v=>Array(3).fill(.92+.62*Math.sqrt(v/r.rolls)) as XYZ),caption:(_,v)=>String(v),priority:level?0:3})
  if(level)visit.forEach((v,i)=>link(ref('tree'+(level-1),level===1?0:Math.floor(i/2)),ref(id,i),idea,undefined,v/r.rolls,v>0))
 }
 const {trace,final,rights}=agent(r)
 for(const [j,id] of ['rights','access','leak'].entries()){
  const vals=[rights,final.visible,final.leaks][j]
  block(id,['User rights','Agent output','Excess access'][j],tools,[-11+j*10,0,17],[9,6],j===2?bad:rule,vals,
   i=>({name:'User '+(1+Math.floor(i/9))+' · repo '+(1+i%9),value:vals[i]?'Yes':'No',
    how:['Seeded fixture, five users and nine repositories.',['All installed repositories.','Check each membership.','Query with user token.'][final.strategy],
    'Shown AND outside user rights.'][j],inputs:j===2?[ref('rights',i),ref('access',i)]:j===1&&final.strategy?[ref('rights',i)]:[]}),
    {cols:9,caption:(_,v)=>v?j===2?'!':'✓':'·',priority:j===1?5:1})
 }
 block('calls','API calls · '+final.calls,tools,[-6,0,25],[16,3],idea,trace.map(t=>t.calls),i=>({
  name:['App-wide','Per repository','User-scoped'][i],value:trace[i].calls+(trace[i].calls===1?' call':' calls'),how:['List repos for 3 installs.','3 lists + 9 membership checks.','One list by user token in this tiny fixture.'][i]+' Excess grants = '+sum(trace[i].leaks)+'.',
  inputs:i?[ref('calls',i-1)]:[]}),{caption:(i,v)=>['App','Check','User'][i]+' '+v})
 block('tests','Feedback',tools,[8,0,25],[10,3],rule,[+!sum(final.leaks),+(final.calls<=3)],i=>({
  name:i?'Within cost budget':'No excess grants',value:(i?final.calls<=3:!sum(final.leaks))?'Pass':'Fail',
  how:((i?r.cost:r.negative)?'Sent to agent. ':'Withheld from agent. ')+(i?'Budget ≤ 3 calls.':'Check every forbidden pair.'),
  inputs:i?[ref('calls',final.strategy)]:refs('leak',45)}),{caption:(i,v)=>['Rights','Cost'][i]+(v?' ✓':' ×')})
 link('rights','access',rule);link('access','leak',rule);link('leak','tests',rule);link('tests','calls',rule,[[36,1.7,28.3],[30,1.7,28.3]])
 link(ref('calls',trace.length-1),'access',idea)
 for(const b of blocks)arrange(b)
 return {blocks,paths,geo,reason,fault,graph:g,q,trace,final,flips,label}
}
