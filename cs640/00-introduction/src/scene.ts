import type {Block,Path,Detail} from '../../../engine/types.ts'
import {D,ALPHA,type State,counts,metrics,histogram,roc,BINS,sockets,coverage,ticks,rules,CHAMPION,candidate,big,fmt,
  transcript,book,notes,noteGloss,lookup} from './model.ts'

export const HUE='#47566B'
// x is time: 0.42 units a year, 1985 at the origin. z separates the lanes; the stations stand in front. y is up.
export const yr=(y:number)=>(y-1985)*.42
export const LANE={ai:-11,test:-5.5,search:0,know:6,ruler:9.4}
export const ROAD:[number,number]=[yr(1943),yr(2025)]
export const FIRST=1943,LAST=2025
export const GATE:[number,number]=[-10,17.6]          // the definitions station
export const CARD:[number,number]=[2.6,1.2]
export const TOWER={x:ROAD[1]+4.6,gap:6.8,h:14,w:5.4}
export const LEAD=8.6   // lanes start this far left of 1943: room for their names

export type Face={lines:(i:number)=>string[],flat?:boolean,lead?:boolean}
export type Scene={blocks:Block[],paths:Path[],faces:Map<string,Face>,roc:[number,number][],area:number,errors:boolean[],
  lit:{quad?:number,eliza?:number,grid?:number},sent:number,rule:number}

export const SRC={
  slides:(n:string)=>'Slide '+n,
  M:(s:string)=>'McCarthy '+s,
  S:'Sutton 2019',
  B:'Brooks 2019',
  sim:'Computed in sim/build.py'
}

export function build(s:State,lit:Scene['lit']={}):Scene{
  const blocks:Block[]=[],paths:Path[]=[],faces=new Map<string,Face>()
  const add=(b:Block,face?:Face)=>{blocks.push(b);if(face)faces.set(b.id,face);return b}
  const one=(name:string,value:string,how:string,source?:string):((i:number)=>Detail)=>()=>({name,value,how,source})

  // A milestone is a dated tag lying flat on its lane: small, in context, never a board.
  function card(id:string,x:number,z:number,title:string,sub:string,how:string,source:string,w=CARD[0],d=CARD[1]){
    return add({id,label:title,color:HUE,quantity:'rest',values:[0],cols:1,at:[x,.09,z],size:[w,d],thickness:.18,
      source,detail:one(title,sub,how,source)},{lines:()=>[title,sub],flat:true})
  }

  // ------------------------------------------------------------ the road: ruler, decade lines, four lanes
  const len=ROAD[1]-ROAD[0],mid=(ROAD[0]+ROAD[1])/2
  const years=Array.from({length:LAST-FIRST+1},(_,i)=>FIRST+i)
  add({id:'years',label:'Time ruler',color:HUE,quantity:'share',max:1,values:years.map(y=>y%10?y%5?.12:.4:1),cols:years.length,
    at:[mid,0,LANE.ruler],size:[len,.9],gap:.3,height:(i)=>years[i]%10?years[i]%5?.08:.16:.34,
    detail:i=>({name:String(years[i]),value:'x = '+fmt(yr(years[i]),2),how:'The time ruler: one tick a year, 0.42 units apart. Every dated tag on the lanes lies above its year.'})})
  const decades=[1950,1960,1970,1980,1990,2000,2010,2020]
  const top=LANE.ai-1.8,bottom=LANE.ruler-.6
  add({id:'grid-lines',label:'Decade lines',color:HUE,quantity:'rest',values:decades.map(()=>0),cols:8,at:[yr(1985),.012,(top+bottom)/2],size:[decades.length*4.2,bottom-top],thickness:.02,gap:.988,
    detail:i=>({name:String(decades[i]),value:'decade line',how:'A hairline across all four lanes at '+decades[i]+'. Tags on the same line are contemporaries.'})})
  const lanes:[string,string,number][]=[['laneAi','Is this AI?',LANE.ai],['laneTest','The imitation game',LANE.test],['laneSearch','Search and learning',LANE.search],['laneKnow','Built-in knowledge',LANE.know]]
  for(const [id,name,z] of lanes)add({id,label:name,color:HUE,quantity:'rest',values:[0],cols:1,at:[mid-LEAD/2,.03,z],size:[len+LEAD,.5],thickness:.06,
    detail:one(name,'lane','One lane of the road, '+FIRST+' to '+LAST+'. Its tags are in date order.')})

  // ------------------------------------------------------------ zone 1: is this AI? (slides 14–22)
  card('robot',yr(1950),LANE.ai,'I, Robot','1950 · fiction','Asimov’s robots: fiction, and the public’s picture of AI. Slide 15.',SRC.slides('15'))
  card('phalanx',yr(1973),LANE.ai,'Phalanx CIWS','1973 · real','An automatic close-in weapon: it detects, tracks and fires on incoming threats with no person in the loop. Slide 16.',SRC.slides('16'))
  card('terminator',yr(1984),LANE.ai,'Terminator','1984 · fiction','Fiction again, with a canned list of possible responses on its screen. Slide 17.',SRC.slides('17'))
  card('grammarly',yr(2009),LANE.ai,'Grammarly','2009 · real','A writing assistant: rewrites on top of spelling and grammar checks. Slide 18.',SRC.slides('18'))
  card('alphazero',yr(2017),LANE.ai-.75,'AlphaZero','2017 · chess','AlphaZero, Stockfish, Leela Chess Zero: chess engines far above any human. Slide 19.',SRC.slides('19'))
  card('midjourney',yr(2022),LANE.ai+.75,'Midjourney','2022 · images','Text-to-image generation. Slide 20.',SRC.slides('20'))
  add({id:'rating',label:'Chess ratings',color:HUE,quantity:'rest',values:[2882,4000],cols:2,at:[yr(2017),0,LANE.ai-2.4],size:[1.7,.7],gap:.25,
    height:(_,v)=>v/1000*.85,caption:i=>['2882','>4000'][i],source:'Slide 19 notes',
    detail:i=>({name:['Magnus Carlsen, peak','Stockfish, often quoted'][i],value:['2882','> 4000'][i],how:'Ratings quoted in the slide-19 speaker notes (Wikipedia, 31 Aug 2025). Bar height is rating ÷ 1000 × 0.85.',source:'Slide 19 notes'})})
  // Slide 14: the spell checker is a search over every single-letter edit.
  const sp=D.spell[s.spell],n=sp.typo.length,C=.4,R=.16
  const gx=yr(2025)+4.6,gz=LANE.ai-1.2
  card('docs',gx-1.4,LANE.ai+3.1,'Spell check','“'+sp.typo+'”','Google Docs and most word processors underline a misspelling and suggest a fix. Slide 14 asks: is this AI? Underneath it is a search: generate every single-letter edit and keep the ones in a word list.',SRC.slides('14'))
  const word=(v:string)=>'“'+v+'”'
  const insW=(n+1)*C,subW=n*C
  add({id:'ins',label:'Insert a letter',color:HUE,quantity:'share',max:1,values:sp.ins.flat(),cols:n+1,at:[gx-subW/2-.3,.06,gz],size:[insW,26*R],thickness:.1,gap:.14,
    source:SRC.sim,detail:i=>{const c=candidate(sp,'ins',i);const r=Math.floor(i/(n+1)),p=i%(n+1);return {name:word(c),value:sp.ins[r][p]?'in the word list':'not a word',how:'Insert “'+ALPHA[r]+'” at position '+p+' of “'+sp.typo+'”: one of '+(26*(n+1))+' insertions. Dark = found in the system word list.',source:SRC.sim}}})
  add({id:'sub',label:'Replace a letter',color:HUE,quantity:'share',max:1,values:sp.sub.flat(),cols:n,at:[gx+insW/2+.3,.06,gz],size:[subW,26*R],thickness:.1,gap:.14,
    source:SRC.sim,detail:i=>{const c=candidate(sp,'sub',i);const r=Math.floor(i/n),p=i%n;return {name:word(c),value:sp.sub[r][p]?'in the word list':ALPHA[r]===sp.typo[p]?'unchanged':'not a word',how:'Replace letter '+(p+1)+' with “'+ALPHA[r]+'”. Dark = found in the word list.',source:SRC.sim}}})
  add({id:'del',label:'Delete or swap',color:HUE,quantity:'share',max:1,values:[...sp.dele,...sp.swap],cols:n,at:[gx+insW/2+.3,.06,gz+13*R+.7],size:[subW,.8],thickness:.1,gap:.14,
    source:SRC.sim,detail:i=>{const del=i<n,c=del?candidate(sp,'dele',i):candidate(sp,'swap',i-n);return {name:word(c),value:(del?sp.dele[i]:sp.swap[i-n])?'in the word list':'not a word',how:del?'Delete letter '+(i+1)+'.':'Swap letters '+(i-n+1)+' and '+(i-n+2)+'.',source:SRC.sim}}})

  // ------------------------------------------------------------ zone 2: the imitation game (slides 24–29, McCarthy §1)
  // Three rooms joined by a teletype. The tape in front of the judge is the conversation, one row a message.
  const bx=yr(1951.5),show=!!s.reveal
  const roomNames=show?[['Y is A','a human'],['C','the judge'],['X is B','a machine']]:[['Y','human or machine?'],['C','the judge'],['X','human or machine?']]
  add({id:'booth',label:'Imitation game',color:HUE,quantity:'rest',values:[0,0,0],cols:3,plane:'xy',at:[bx,.55,LANE.test],size:[4.6,1.1],thickness:1,gap:.12,
    source:'Slide 24 · McCarthy §1',
    detail:i=>({name:['Room A, seen by the judge as Y','Interrogator C','Room B, seen by the judge as X'][i],value:['a human: tries to persuade','asks both players the same questions','the machine: tries to fool'][i],
      how:'Turing (1950) first has a man and a woman, and asks whether C can tell which is which; then a machine takes one part. McCarthy: by teletype, so voice and looks do not count. Passing is sufficient for intelligence; failing proves little.',source:'Slide 24 · McCarthy §1'})},
    {lines:i=>roomNames[i]})
  const sent=Math.min(s.msg,transcript.length),TR=.36
  const speaker=(w:string)=>w==='C'?'C asks':show?(w==='X'?'B, machine':'A, human'):w
  add({id:'tape',label:'Teletype tape',color:HUE,quantity:'rest',values:transcript.map((_,i)=>i<sent?1:0),cols:1,at:[bx,.05,LANE.test+1.05+transcript.length*TR/2],size:[6.4,transcript.length*TR],thickness:.08,gap:.12,
    source:'Illustrative exchange · machine side computed by the ELIZA rules',
    detail:i=>{const t=transcript[i];return {name:'Message '+(i+1)+' · '+speaker(t.who),value:i<sent?t.text:'not sent yet',
      how:t.who==='X'?'The machine’s reply, produced live by the ten ELIZA rules in the next step: keyword match, then your words reassembled.':t.who==='Y'?'The person’s reply, written for this map.':'The judge sends the same question to both rooms. Only the typed words reach C.',source:'Written for this map; machine side computed'}}},
    {lines:i=>i<sent?[speaker(transcript[i].who)+':  '+transcript[i].text]:['·'],flat:true})
  card('lecture',yr(1946.5),LANE.test-2.7,'Turing lecture','1947','McCarthy: Turing may have been the first to work on intelligent machines, lecturing on it in 1947, and the first to decide AI was best researched by programming computers.',SRC.M('§1'))
  card('elizacard',yr(1962),LANE.test,'ELIZA','1964–67','Joseph Weizenbaum’s chatbot (slide 25). It matches keywords and reflects your words back. McCarthy, citing Dennett: some people are easily led into believing a rather dumb program is intelligent.',SRC.slides('25'))
  const ER=.36
  add({id:'eliza',label:'ELIZA’s rules',color:HUE,quantity:'rest',values:rules.map(()=>0),cols:1,plane:'xy',at:[yr(1962)+2.2,rules.length*ER/2+.08,LANE.test-.9],size:[1.9,rules.length*ER],thickness:.22,gap:.12,
    caption:i=>rules[i].key,source:'Slide 25 · DOCTOR-style script',
    detail:i=>({name:'Rule '+(i+1)+' · '+rules[i].key,value:i===rules.length-1?'fallback':'keyword',how:'Tried top to bottom. The first rule whose keyword pattern matches writes the reply by reassembling your own words (I → you). There is no model of meaning anywhere in it.',source:'Slide 25'})})
  // The Chinese room as a machine you can run: note in, rule matched by shape, note out.
  card('room',yr(1980),LANE.test,'Chinese room','1980 · Searle','Slide 26. A person who knows no Chinese follows a rule book to answer Chinese notes. The answers look fluent; does anything in the room understand?',SRC.slides('26'))
  const rule=lookup(notes[s.note]),cz=LANE.test+2.65
  card('innote',-3.9,cz,notes[s.note],'note in · '+noteGloss[s.note],'A note in Chinese is pushed under the door. The operator cannot read it; the English gloss is for you only.','Slide 26 · illustration',2.4,1.1)
  add({id:'book',label:'Rule book',color:HUE,quantity:'rest',values:book.flatMap(()=>[0,0]),cols:2,at:[-.6,.06,cz],size:[3.6,book.length*.44],thickness:.12,gap:.1,
    source:'Slide 26 · illustration',
    detail:i=>{const r=book[Math.floor(i/2)],k=Math.floor(i/2);return {name:'Rule '+(k+1)+(i%2?' · reply':' · if the note looks like'),value:i%2?r.a:r.q,
      how:(i%2?'Copy these shapes onto the out note. Meaning: “'+r.ga+'”':'Compare the note with these shapes, stroke for stroke. Meaning: “'+r.gq+'”')+'. The operator never sees the meanings. Rule 5 catches anything that matches no other rule.',source:'Slide 26 · illustration'}}},
    {lines:i=>[i%2?book[Math.floor(i/2)].a:book[Math.floor(i/2)].q],flat:true})
  card('outnote',2.7,cz,book[rule].a,'note out · '+book[rule].ga,'The reply goes back under the door. From outside it looks like understanding. Searle’s question: does anything in the room understand Chinese?','Slide 26 · illustration',2.4,1.1)
  const obj:[string,string,string,string][]=[['Searle','incoherent','book','Rules shuffle symbols; following them gives no understanding, however good the replies. McCarthy: Searle argues a non-biological intelligent machine is incoherent.'],
    ['Dreyfus','impossible','book','McCarthy: Dreyfus argues AI is impossible. Here it is attached to the rule book: the claim that no such book could ever be written.'],
    ['Weizenbaum','immoral','outnote','McCarthy: Weizenbaum calls the idea obscene, anti-human and immoral. Here it is attached to the reply: a machine answering people who may confide in it.']]
  add({id:'objections',label:'Objections (McCarthy §1)',color:HUE,quantity:'rest',values:[0,0,0],cols:3,at:[-.6,.06,LANE.search-1.05],size:[6.6,.6],thickness:.12,gap:.08,source:SRC.M('§1'),
    detail:i=>({name:obj[i][0],value:obj[i][1],how:obj[i][3]+' McCarthy lists these as three different kinds of objection; which part each attacks is this map’s placement.',source:SRC.M('§1')})},
    {lines:i=>[obj[i][0]+' · '+obj[i][1]],flat:true})
  paths.push({id:'room-in',from:{id:'innote'},to:{id:'book',index:rule*2},color:HUE,strength:.8})
  paths.push({id:'room-out',from:{id:'book',index:rule*2+1},to:{id:'outnote'},color:HUE,strength:.8})
  obj.forEach(([,, target],k)=>paths.push({id:'obj-'+k,from:{id:'objections',index:k},to:target==='book'?{id:'book',index:rule*2+(k?1:0)}:{id:target},color:HUE,strength:.35,flow:false}))
  card('eugene',yr(2001),LANE.test,'Eugene Goostman','2001 · chatbot','Slide 27. A chatbot reported to pass a Turing test, helped by its persona: a 13-year-old boy from Odessa, forgiven for gaps and grammar slips.',SRC.slides('27'))
  card('chatgpt',yr(2022),LANE.test,'ChatGPT','2022','Slides 21 and 28. Fluent answers on almost any topic: the strongest imitation-game player so far. Slide 29 asks what makes a system feel intelligent to you.',SRC.slides('21, 28'))

  // ------------------------------------------------------------ zone 3: definitions station (slides 30–35, McCarthy)
  const [qx,qz]=GATE
  add({id:'general',label:'General / popular framing',color:HUE,quantity:'rest',values:[0],cols:1,at:[qx,.15,qz],size:[11,11],thickness:.3,
    source:SRC.slides('34'),detail:one('General / popular framing','slide 34','AI is the branch of computer science building machines for tasks that normally require human intelligence: learning, reasoning, perception, language. It is the base the other four stand on.',SRC.slides('34'))},
    {lines:()=>['General / popular framing'],flat:true,lead:true})
  const quads=[['Thinking humanly','model the mind','Recreate how humans think, not just mimic behaviour. Slide 31. McCarthy’s “biological” line of research.'],
               ['Thinking rationally','laws of thought','Correct reasoning: formal logic and deduction draw the right conclusions from knowledge. Slide 32. McCarthy’s logical AI.'],
               ['Acting humanly','pass for human','Behave indistinguishably from a human. Slide 30. The Turing test measures exactly this.'],
               ['Acting rationally','rational agent','Perceive the environment and act to maximise expected performance, whether or not it thinks like a human. Slide 33.']]
  add({id:'quad',label:'Four definitions',color:HUE,quantity:'rest',values:[0,0,0,0],cols:2,at:[qx,.3+.45,qz+.4],size:[9,9],thickness:.9,gap:.08,
    source:'Slides 30–33 · Russell & Norvig',detail:i=>({name:quads[i][0],value:quads[i][1],how:quads[i][2],source:'Slides 30–33'})},
    {lines:i=>[quads[i][0],quads[i][1]],flat:true})
  const mech=[['logical AI','facts and goals as sentences in logic'],['search','examine many possibilities'],['patterns','pattern recognition: match observations to a pattern'],['representation','how facts are written down'],['inference','derive facts; defaults can be withdrawn'],['common sense','farthest from human level'],
              ['learning','from experience; limited by what the formalism can represent'],['planning','facts + goal → sequence of actions'],['epistemology','what knowledge problems need'],['ontology','what kinds of things exist'],['heuristics','guess how close a node is to the goal'],['genetic prog.','genetic programming: mate random Lisp programs, keep the fittest']]
  add({id:'mech',label:'Mechanisms (McCarthy §2)',color:HUE,quantity:'rest',values:mech.map(()=>0),cols:6,at:[qx,.06,qz+7.3],size:[12.6,2.2],thickness:.16,gap:.07,
    source:SRC.M('§2'),caption:i=>mech[i][0],
    detail:i=>({name:mech[i][0],value:'branch of AI',how:mech[i][1]+'. McCarthy: intelligence involves mechanisms, and AI has learned to make computers carry out some of them and not others.',source:SRC.M('§2')})})

  // ------------------------------------------------------------ zone 4: scorecard station (evaluation handout + McCarthy on IQ)
  const sx=8,sz=15
  const live=!s.hand
  const c=counts(s),m=metrics(c)
  const h=histogram(s)
  const peaks=[Math.max(1,...h.slice(0,BINS)),Math.max(1,...h.slice(BINS))]
  const t=s.thr/100,HW=12.4,hz=sz+6.6
  const errors=h.map((v,i)=>!!v&&live&&((i<BINS)!==((i%BINS+.5)/BINS>=t)))
  add({id:'hist',label:'Detector scores',color:HUE,quantity:'rest',values:h,cols:BINS,at:[sx,0,hz],size:[HW,2.8],gap:.16,
    height:(i,v)=>.05+2.1*v/peaks[i<BINS?0:1],
    caption:(_,v)=>v?String(v):'',source:'Toy detector · sim/build.py',
    detail:i=>{const pos=i<BINS,b=i%BINS,lo=b/BINS,above=(b+.5)/BINS>=t
      return {name:(pos?'Stop signs':'Speed-limit signs')+' scoring '+fmt(lo,2)+'–'+fmt(lo+1/BINS,2),value:String(h[i])+' signs',
        how:'Row '+(pos?'1: actual positives':'2: actual negatives')+'. Right of the threshold wall the detector says “stop sign”. These are '+(pos?(above?'true positives':'false negatives'):(above?'false positives':'true negatives'))+(live?'':'. The matrix currently shows the handout’s fixed example instead')+'.',source:'Toy detector · sim/build.py'}}})
  add({id:'thr',label:'Threshold',color:HUE,quantity:'rest',values:[0],cols:1,plane:'xy',at:[sx-HW/2+HW*t,1.25,hz],size:[.07,2.5],thickness:3.4,
    detail:one('Threshold',fmt(t,2),'Scores at or above the threshold count as positive. Slide it and the two kinds of error trade off.','Evaluation handout p. 2')})
  const total=c.tp+c.fn+c.fp+c.tn
  // Back row: actually negative (FP, TN). Front row: actually positive (TP, FN). The tall TN stands behind, never in front.
  const cells:[string,string,number,number][]=[['FP','false positive · type I',c.fp,c.fp/(c.fp+c.tn)],['TN','true negative',c.tn,c.tn/(c.fp+c.tn)],['TP','true positive',c.tp,c.tp/(c.tp+c.fn)],['FN','false negative · type II',c.fn,c.fn/(c.tp+c.fn)]]
  const rate=['FPR','TNR','TPR','FNR']
  add({id:'cm',label:'Confusion matrix',color:HUE,quantity:'rest',values:cells.map(v=>v[2]),cols:2,at:[sx-6.4,0,sz],size:[7.2,5.4],gap:.07,
    height:(_,v)=>.06+3.4*v/total,
    source:s.hand?'Evaluation handout pp. 4–12':'Toy detector · sim/build.py',
    detail:i=>({name:cells[i][0]+' · '+cells[i][1],value:big(cells[i][2])+' of '+big(total),inputs:[{id:'hist'}],
      how:'Row '+(i>=2?'“actually positive” (front)':'“actually negative” (back)')+'. Height is the count: '+big(cells[i][2])+' of the '+big(total)+' cases. Rate within its row: '+rate[i]+' = '+cells[i][0]+' / '+(i>=2?'(TP + FN)':'(FP + TN)')+' = '+fmt(cells[i][3])+'. '+(s.hand?'Numbers from the handout: 10 positives, 990 negatives.':'Counted from the detector at threshold '+fmt(t,2)+'.'),
      source:s.hand?'Evaluation handout':'Toy detector'})},
    {lines:i=>[cells[i][0]+'  '+big(cells[i][2]),rate[i]+' '+fmt(cells[i][3],2)],flat:true})
  const ms:[string,number,string][]=[['TPR',m.tpr,'recall = sensitivity = TP / (TP + FN)'],['FPR',m.fpr,'FP / (FP + TN) = 1 − specificity'],['Prec.',m.precision,'precision = TP / (TP + FP)'],['Spec.',m.specificity,'specificity = TN / (TN + FP)'],['Acc.',m.accuracy,'accuracy = (TP + TN) / all'],['F1',m.f1,'2 · precision · recall / (precision + recall)']]
  add({id:'met',label:'Metrics',color:HUE,quantity:'rest',values:ms.map(v=>Number.isFinite(v[1])?v[1]:0),cols:6,at:[sx+1.6,0,sz],size:[6.6,1.2],gap:.22,
    height:(_,v)=>.05+3*v,caption:i=>ms[i][0]+' '+fmt(ms[i][1],2),source:s.hand?'Evaluation handout':'Toy detector',
    detail:i=>({name:ms[i][2].split(' = ')[0],value:fmt(ms[i][1]),how:ms[i][2]+'. From the confusion matrix: TP '+c.tp+', FN '+c.fn+', FP '+c.fp+', TN '+c.tn+'.',inputs:[2,3,0,1].map(index=>({id:'cm',index}))})})
  const r=roc(s)
  const G=20,under=new Array(G*G).fill(0)
  for(let k=0;k<G*G;k++){
    const fx=(k%G+.5)/G,fy=1-(Math.floor(k/G)+.5)/G
    let y=0
    for(let j=1;j<r.pts.length;j++)if(r.pts[j][0]>=fx){const [x0,y0]=r.pts[j-1],[x1,y1]=r.pts[j];y=x1===x0?y1:y0+(y1-y0)*(fx-x0)/(x1-x0);break}
    under[k]=fy<=y?1:0
  }
  const RS=5.4,rx=sx+8.6,rz=sz
  add({id:'roc',label:'ROC curve',color:HUE,quantity:'share',max:7,values:under,cols:G,at:[rx,.03,rz],size:[RS,RS],thickness:.06,gap:.05,
    source:'Toy detector · sim/build.py',
    detail:k=>({name:'FPR '+fmt((k%G+.5)/G,3)+', TPR '+fmt(1-(Math.floor(k/G)+.5)/G,3),value:under[k]?'under the curve':'above the curve',
      how:'Grey cells lie under the ROC curve of the '+(s.flip?'flipped ':'')+(s.clf?'colour-constancy':'raw-colour')+' detector, so their share is its area under the curve, AUC = '+fmt(r.area)+'. The dashed diagonal is a coin flip: TPR = FPR.',source:'Toy detector'})})
  const op=s.hand?[D.handout.fp/990,D.handout.tp/10]:[m.fpr,m.tpr]
  add({id:'op',label:'Operating point',color:HUE,quantity:'rest',values:[0],cols:1,shape:'sphere',at:[rx-RS/2+RS*op[0],.3,rz+RS/2-RS*op[1]],size:[.44,.44],thickness:.44,
    detail:one('Operating point','FPR '+fmt(op[0])+', TPR '+fmt(op[1]),op[1]<op[0]?'Below the diagonal: TPR < FPR. The detector calls negatives positive more often than positives. Flip its answers and this point reflects to FPR '+fmt(1-op[0])+', TPR '+fmt(1-op[1])+'.':'The current threshold as one point on the ROC plot. Above the diagonal means better than a coin.','Evaluation handout · sample midterm Q1')})

  // ------------------------------------------------------------ zone 5: two builders. Each case: knowledge tag in front,
  // computation tag behind, and the computation itself between them.
  const sX=yr(1972),cX=yr(1997),vX=yr(2009.5),goX=yr(2017)
  // Speech: a hidden Markov model, decoded by Viterbi (on letters, so it fits on the table).
  card('phonemes',sX,LANE.know,'Words, phonemes','1970s · speech','Sutton: entrants in the 1970s DARPA speech competition that encoded human knowledge of words, phonemes and the human vocal tract. They lost to the statistical HMMs.',SRC.S)
  card('hmm',sX,LANE.search,'Hidden Markov models','1970s · speech','Sutton: in a DARPA speech competition in the 1970s, statistical methods based on hidden Markov models did much more computation and beat the knowledge-based entrants.',SRC.S)
  const H=D.hmm,T=H.typed.length,TW=T*.42,THd=27*.15
  add({id:'heard',label:'Typed (observed)',color:HUE,quantity:'rest',values:Array(T).fill(0),cols:T,at:[sX,.04,LANE.search+.86],size:[TW,.26],thickness:.08,gap:.12,caption:i=>H.typed[i],
    source:SRC.sim,detail:i=>({name:'Observed letter '+(i+1),value:'“'+H.typed[i]+'”',how:'What was typed. A slip hits a neighbouring key with probability 0.2.',source:SRC.sim})})
  add({id:'trellis',label:'Viterbi trellis',color:HUE,quantity:'share',max:1,values:Array.from({length:27*T},(_,k)=>H.score[Math.floor(k/T)][k%T]),cols:T,at:[sX,.04,LANE.search+1+THd/2+.02],size:[TW,THd],thickness:.08,gap:.1,
    source:SRC.sim,detail:k=>{const row=Math.floor(k/T),col=k%T,ch=H.letters[row]===' '?'space':'“'+H.letters[row]+'”';return {name:'Step '+(col+1)+' · intended '+ch,value:fmt(H.score[row][col],4)+' of the best',
      how:'Score of the best path that ends with '+ch+' at step '+(col+1)+', relative to the best state there (dark = 1). Transitions are letter-pair frequencies from '+big(H.pairs)+' pairs in McCarthy’s essay; emissions favour the typed key and its neighbours. Sutton’s speech case uses sounds, not letters; the computation is the same kind.',source:SRC.sim}}})
  add({id:'decoded',label:'Decoded (most likely)',color:HUE,quantity:'rest',values:Array(T).fill(0),cols:T,at:[sX,.04,LANE.search+1+THd+.2],size:[TW,.26],thickness:.08,gap:.12,caption:i=>H.decoded[i],
    source:SRC.sim,detail:i=>({name:'Decoded letter '+(i+1),value:'“'+H.decoded[i]+'”',how:'Read back along the best path: “'+H.typed+'” → “'+H.decoded+'”. No dictionary and no rule about spelling: only counted statistics.',source:SRC.sim})})
  card('mycin',yr(1974)+1.8,LANE.know,'MYCIN','1974 · expert system','McCarthy §3: a knowledge engineer interviews experts and encodes their knowledge. MYCIN diagnosed bacterial blood infections and did better than medical students or practising doctors, provided its limitations were observed.',SRC.M('§3'))
  const onto=['bacteria','symptoms','treatments','patients','doctors','hospitals','death','recovery','time']
  add({id:'onto',label:'MYCIN’s ontology',color:HUE,quantity:'rest',values:onto.map((_,i)=>i<3?1:0),cols:5,at:[yr(1974)+1.8,.0,LANE.know+2],size:[9.4,1.5],thickness:.16,gap:.08,
    caption:i=>onto[i],source:SRC.M('§3'),
    detail:i=>({name:onto[i],value:i<3?'inside MYCIN’s ontology':'outside it',how:'McCarthy: MYCIN’s ontology included bacteria, symptoms and treatments, but not patients, doctors, hospitals, death, recovery or events in time. Engineers forced the experts’ knowledge into a predetermined framework; its usefulness depended on users having common sense.',source:SRC.M('§3')})})
  // Chess: every legal line, counted.
  card('chessknow',cX,LANE.know,'Chess knowledge','before 1997','Sutton: most computer-chess researchers pursued methods that leveraged human understanding of the special structure of chess.',SRC.S)
  card('deepblue',cX,LANE.search,'Deep search','1997 · Kasparov','Sutton: the methods that defeated Kasparov in 1997 were based on massive, deep search, with special hardware and software. Knowledge-based researchers called it brute force.',SRC.S)
  const fan=D.chess.fan3.flat(),leaf=D.chess.leaf4.flat(),peak=Math.max(...leaf)
  add({id:'tree',label:'Chess game tree, plies 2–4',color:HUE,quantity:'rest',values:leaf,cols:20,at:[cX,.06,(LANE.search+LANE.know)/2],size:[4.6,4.6],gap:.14,
    height:(_,v)=>.05+1.9*v/peak,source:SRC.sim,
    detail:i=>{const a=Math.floor(i/20),b=i%20;return {name:'1. '+D.chess.first[a]+' '+D.chess.reply[b],value:big(leaf[i])+' positions at ply 4',
      how:'After white '+D.chess.first[a]+' and black '+D.chess.reply[b]+', white has '+fan[i]+' legal moves, and black then has '+big(leaf[i])+' replies in all (bar height). Counted by a legal move generator; the 400 bars sum to '+big(D.chess.perft[3])+'.',source:SRC.sim}}})
  const P=D.chess.perft
  add({id:'perft',label:'Positions by depth',color:HUE,quantity:'rest',values:[...P,CHAMPION],cols:6,at:[cX,0,LANE.search-1.95],size:[4.6,.8],gap:.24,
    height:(_,v)=>.05+Math.log10(v)*.3,caption:i=>i<5?big(P[i]):'200M/s',source:'Computed · McCarthy §3',
    detail:i=>i<5?{name:'Ply '+(i+1),value:big(P[i])+' positions',how:'Every legal sequence of '+(i+1)+' half-moves from the opening position. Bar height is log₁₀ of the count. At McCarthy’s 200 million positions a second this level takes '+fmt(P[i]/CHAMPION*1000,4)+' ms.'+(i===3?' McCarthy: a few-hundred-dollar master-level machine looks at hundreds of thousands of positions.':''),source:SRC.sim}
      :{name:'World-champion brute force',value:'200,000,000 per second',how:'McCarthy §3: beating a world champion by brute force and known reliable heuristics requires looking at 200 million positions per second. Log₁₀ height, to compare with the computed levels.',source:SRC.M('§3')}})
  // Vision: who builds translational invariance?
  card('edges',vX,LANE.know,'Edges · SIFT','early vision','Sutton: early methods conceived of vision as searching for edges, or generalized cylinders, or in terms of SIFT features. Today all this is discarded. (No dates in the readings; placed by Sutton’s order.)',SRC.S)
  card('convnets',vX,LANE.search,'Deep nets','convolution','Sutton: modern deep neural networks use only the notions of convolution and certain kinds of invariances, and perform much better.',SRC.S)
  const so=sockets(s.t,!!s.shared),VW=3.6
  add({id:'grid',label:'144 positions in the frame',color:HUE,quantity:'rest',values:so.seen,cols:D.sockets.cols,at:[vX,.05,LANE.search+2.25],size:[VW,2.05],gap:.14,
    height:(_,v)=>v?.4:.05,source:'Brooks · computed',
    detail:i=>({name:'Position '+(i%D.sockets.cols+1)+', '+(Math.floor(i/D.sockets.cols)+1),value:so.seen[i]?'pattern recognised here':'not yet',
      how:(s.shared?'One shared detector slides over every position (a convolution), so one example teaches all 144.':'A separate detector per position must see the pattern at this spot. After '+s.t+' random examples, '+so.covered+' of 144 positions are covered.')+' Brooks: a CNN’s front end has translational invariance designed in by humans.',source:'Brooks · sim/build.py'})})
  const cov=coverage(!!s.shared)
  add({id:'cov',label:'Positions covered',color:HUE,quantity:'rest',values:cov,cols:cov.length,at:[vX,0,LANE.search+4.35],size:[VW,.7],gap:.2,
    height:(_,v)=>.05+1.4*v/144,source:SRC.sim,
    detail:i=>({name:'After '+big(ticks[i])+' examples',value:cov[i]+' / 144 positions',how:s.shared?'Shared detector: one example covers every position.':'Separate detectors: the pattern must land on each position at least once. This run covered all 144 at example '+D.sockets.complete+' (coupon collector, expected ≈ '+D.sockets.expected+').',source:SRC.sim})})
  // Go: the same depth of search is a far bigger tree.
  card('goknow',goX,LANE.know,'Go knowledge','“very bad” · 2007','McCarthy (2007): Go programs are very bad players. He thinks they lack a mechanism for dividing a position into subpositions; chess programs make up for it with thousands to millions of times more computation. Sutton: enormous efforts went into avoiding search with human knowledge of Go.',SRC.M('§1')+' · '+SRC.S)
  card('selfplay',goX,LANE.search-.75,'Search + self-play','Go · ~20 years on','Sutton: in Go, search applied at scale plus learning a value function by self-play overtook the knowledge-based efforts, about twenty years after chess.',SRC.S)
  const branch=[...P.slice(0,4),...D.go]
  const short=(v:number)=>v>=1e9?(v/1e9).toFixed(1)+'B':v>=1e6?(v/1e6).toFixed(1)+'M':v>=1e4?Math.round(v/1e3)+'k':big(v)
  add({id:'branch',label:'Chess vs Go, legal lines',color:HUE,quantity:'rest',values:branch,cols:4,at:[goX,0,LANE.search+3],size:[2.5,1.8],gap:.22,
    height:(_,v)=>.05+Math.log10(v)*.36,caption:(i,v)=>short(v),source:SRC.sim,
    detail:i=>({name:(i<4?'Chess':'Go')+', ply '+(i%4+1),value:big(branch[i])+' legal move sequences',
      how:(i<4?'From the chess move generator above.':'From the empty 19×19 board: every empty point is legal for three plies; at ply 4 white may not fill a corner both of whose neighbours are black. Checked against brute force on a 5×5 board.')+' Bar height is log₁₀. Neither reading gives these numbers; they show how much bigger Go’s search is at the same depth, the gap Sutton says search at scale plus learning eventually closed.',source:SRC.sim})})
  card('deepspeech',yr(2022),LANE.search+.75,'Deep learning','speech · recent','Sutton: deep learning in speech recognition relies even less on human knowledge and uses even more computation, with huge training sets.',SRC.S)

  // ------------------------------------------------------------ zone 6: the two towers (slides 36–38)
  const tx=TOWER.x,TH=TOWER.h,TWd=TOWER.w
  const sutton=['1  build knowledge in','2  it helps, at first','3  it plateaus','4  search + learning win']
  add({id:'sutton',label:'The Bitter Lesson · Sutton',color:HUE,quantity:'rest',values:sutton.map(()=>0),cols:1,plane:'xy',at:[tx,TH/2+.1,LANE.search],size:[TWd,TH],thickness:TWd,gap:.05,
    source:SRC.S+' · slide 36',detail:i=>({name:'Observation '+(i+1),value:sutton[i].slice(3),how:['AI researchers have often tried to build knowledge into their agents.','This always helps in the short term and is personally satisfying to the researcher.','In the long run it plateaus and even inhibits further progress.','Breakthrough progress eventually arrives by an opposing approach based on scaling computation by search and learning.'][i],source:SRC.S})},
    {lines:i=>[sutton[i]]})
  const brooks=['CNN front end','labels','architecture','training regime','special chips']
  add({id:'brooks',label:'A Better Lesson · Brooks',color:HUE,quantity:'rest',values:brooks.map(()=>0),cols:1,plane:'xy',at:[tx+TOWER.gap,TH/2+.1,LANE.know],size:[TWd,TH],thickness:TWd,gap:.05,
    source:SRC.B+' · slide 37',detail:i=>({name:brooks[i],value:'human work, moved',how:['Translational invariance is designed in by humans; making a network learn it would drive up the cost of learning by many orders of magnitude.','Promising bigger training sets shifts the human workload to building them and encoding what we want in the labels: sleight of hand.','For most problems a human designs a specific network architecture for learning to go well.','A human also designs the particular training regime.','Chips for running trained networks lock hardware to one structure and rely on human analysis of which tricks keep results while saving power.'][i],source:SRC.B})},
    {lines:i=>[brooks[i]]})
  const lz=LANE.ruler+1.6
  add({id:'power',label:'Power for computation',color:HUE,quantity:'rest',values:[2500,20],cols:2,at:[tx-1,0,lz],size:[2.4,1.1],gap:.3,
    height:(_,v)=>.06+v/2500*3,caption:i=>['2,500 W','20 W'][i],source:SRC.B,
    detail:i=>({name:['Self-driving car','Human brain'][i],value:['about 2,500 W','20 W'][i],how:'Brooks: self-driving cars require about 2,500 watts for computation; a human brain only 20. Ratio '+fmt(2500/20,1)+'×. Bar height is watts ÷ 2500 × 3.',source:SRC.B})})
  add({id:'moore',label:'Compute doubling time',color:HUE,quantity:'rest',values:[1,20],cols:2,at:[tx+2.6,0,lz],size:[2.4,1.1],gap:.3,
    height:(_,v)=>.06+v/20*3,caption:i=>['1 year','20 years'][i],source:SRC.B,
    detail:i=>({name:['Doubling time, before','Doubling time, now reported'][i],value:['1 year','20 years'][i],how:'Brooks: some computer architects report the doubling time of computation on a single chip moving from one year to twenty. Dennard scaling broke down in 2006, so faster machines now draw more power.',source:SRC.B})})
  card('handful',tx+TOWER.gap+.6,lz,'Billions vs a handful','examples to learn','Brooks: today’s data sets can have billions of examples, where a human may need only a handful to learn the same thing. Something is missing.',SRC.B,3,1.2)

  // ------------------------------------------------------------ connectors: one per lane, in time order
  const chain=(lane:string,ids:string[])=>{
    for(let k=1;k<ids.length;k++)paths.push({id:'w-'+lane+k,from:{id:ids[k-1]},to:{id:ids[k]},color:HUE,strength:.5})
  }
  chain('ai',['robot','phalanx','terminator','grammarly','alphazero','midjourney'])
  chain('t',['lecture','booth','elizacard','room','eugene','chatgpt'])
  chain('s',['hmm','deepblue','convnets','selfplay','deepspeech','sutton'])
  chain('k',['phonemes','mycin','chessknow','edges','goknow','brooks'])
  paths.push({id:'argue',from:{id:'sutton'},to:{id:'brooks'},color:HUE,strength:.9,flow:false,
    detail:()=>({name:'Brooks replies to Sutton',value:'March 2019',how:'Brooks wrote his review the week after Sutton’s post, and kept it 76 words shorter.',source:SRC.B})})

  return {blocks,paths,faces,roc:r.pts,area:r.area,errors,lit,sent,rule}
}
