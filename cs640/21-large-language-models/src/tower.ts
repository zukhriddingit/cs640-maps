import type {Block,Path,Ref,XYZ} from '../../../engine/types.ts'
import {model,states,encode,token,fmt,pct,forward,sample,vocab,d} from './model.ts'
import {familyHue} from '../../../engine/appearance.ts'
const wire=familyHue(21)
export type Run={ids:number[],state:number,causal:boolean,position:boolean,tau:number,k:number,p:number}
export const initial=():Run=>({ids:model.ids,state:states.length-1,causal:true,position:true,tau:1,k:vocab,p:1})
export function compute(run:Run){
  const tensors=forward(run.ids,run.state,run.causal,run.position)
  const infer=(x:number[])=>forward(x.slice(-model.context),run.state,run.causal,run.position).prob.rows.at(-1)!
  const examples=['red=A sea=B red=','red=B sea=A red='].map(prompt=>({prompt,values:infer(encode(prompt)).slice(65,67)}))
  const top=(v:number[])=>v.map((score,parent)=>({score,parent,text:token(parent),why:''})).sort((a,b)=>b.score-a.score).slice(0,2)
  const first=top(tensors.prob.rows.at(-1)!)
  const second=first.flatMap((b,parent)=>b.parent===257?[{...b,parent,why:'EOS stays complete.'}]:
    top(infer([...run.ids,b.parent])).map(x=>({parent,text:b.text+x.text,score:b.score*x.score,why:fmt(b.score)+' × '+fmt(x.score)+' · raw probabilities, best two extensions per prefix.'})))
  const keep=second.map((b,parent)=>({...b,parent})).sort((a,b)=>b.score-a.score).slice(0,2)
  return {tensors,examples,beam:[first,second,keep],dist:sample(tensors.u.rows.at(-1)!,run.tau,run.k,run.p)}
}
export function tower(run:Run,result:ReturnType<typeof compute>){
  const {ids,state}=run
  const {tensors:t,dist}=result
  const {n,order,prob,hot}=dist
  const blocks:Block[]=[],paths:Path[]=[]
  const N=ids.length
  function grid(id:string,label:string,at:XYZ,size:[number,number],priority=0,opt:Partial<Block>={}){
    const {rows,detail}=t[id]
    const values=rows[0].flatMap((_,c)=>rows.map(a=>a[c]))
    const param=id.includes('.')||id==='P'
    blocks.push({id,label,at,size,values,cols:rows.length,color:wire,detail,priority,
      quantity:'signed',
      thickness:.23,order:param?'row':'column',version:param?state:t, ...opt})
  }
  function link(a:string|Ref,b:string|Ref,via?:XYZ[],strength=.7,extra:Partial<Path>={}){
    const from=typeof a==='string'?{id:a}:a,to=typeof b==='string'?{id:b}:b
    paths.push({id:from.id+'-'+to.id,from,to,color:wire,via,strength,...extra})
  }
  grid('ids','Prompt · '+N+' tokens',[0,0,0],[21,2.2],7,{cols:N,caption:i=>token(ids[i]),thickness:.55})
  grid('E.weight','E · '+vocab+' × '+d,[-19,1,0],[14,6],4,{cols:vocab,thickness:.26})
  grid('P','Π · position',[14,1,0],[6,6])
  grid('emb','Token vectors',[-4.4,1.8,0],[9,4])
  grid('x','X · input',[0,3.7,0],[13,4.4],2)
  link('ids','emb');link('E.weight','emb');link('emb','x');link('P','x')
  for(let l=0;l<2;l++){
    const y=5+l*13,prev=l?'h0':'x'
    const block=' · '+(l+1)
    const add=(id:string,label:string,x:number,h:number,w:number,z:number,pri=0,opt:Partial<Block>={})=>
      grid(id+l,label,[x,y+h,0],[w,z],pri,opt)
    add('n','Norm'+block,0,0,9,3)
    link(prev,'n'+l)
    for(const [i,key] of ['q','k','v'].entries()){
      const x=(i-1)*9
      add(key,['Q · queries','K · keys','V · values'][i],x,1.5,7.7,4.6)
      link('n'+l,key+l)
      grid(key+l+'.weight','Ω'+key,[-24+i*5,y+1,0],[4.6,5])
      grid(key+l+'.bias','β'+key,[-24+i*5+2.5,y+1,0],[.22,5])
      link(key+l+'.weight',key+l,[[x-3,y+.5,-3]],.28)
    }
    for(let h=0;h<2;h++){
      const a='a'+l+h,s='s'+l+h,sign=h?1:-1
      grid(s,'Scores '+(h+1),[sign*11,y+3.8,0],[5,5])
      grid(a,'Head '+(h+1)+block,[sign*4,y+3.8,0],[6,5.2],h?0:6,
        {height:(_,v)=>.09+v*.47,caption:(_,v)=>v?String(+v.toFixed(2)):'×',quantity:'share'})
      link('q'+l,s);link('k'+l,s);link(s,a)
      link(a,'mix'+l)
      // The final query's coefficients drive individual value routes.
      for(let j=0;j<N;j++){
        const weight=t[a].rows[N-1][j]
        if(!weight)continue
        const coeff={id:a,index:j*N+N-1}
        link({id:'v'+l,index:j+h*8*N},{id:'mix'+l,index:N-1+h*8*N},
          [[sign*4+(j/N-.5)*5,y+4.25,3+j/N]],weight,{
            id:'beam-'+l+h+'-'+j,flow:weight>.05,label:'Head '+(h+1)+' · last query',
            detail:()=>({name:token(ids[j])+' → '+token(ids[N-1]),value:pct(weight),how:'This weight scales the whole value vector in this head.',inputs:[coeff,...Array.from({length:8},(_,k)=>({id:'v'+l,index:j+(h*8+k)*N}))]})
          })
      }
    }
    add('mix','Concatenate',0,5.8,12,3)
    add('o','Output projection',0,6.85,9,2.8)
    grid('o'+l+'.weight','Ωo',[17,y+5,0],[5,5])
    grid('o'+l+'.bias','βo',[20,y+5,0],[.35,5])
    link('mix'+l,'o'+l);link('o'+l+'.weight','o'+l)
    add('add','Residual'+block,0,7.9,14,3.1,1)
    link(prev,'add'+l,[[-13,y+.4,3],[-14,y+6,3]])
    link('o'+l,'add'+l)
    add('r','FFN norm',-10,9.3,6,3)
    link('add'+l,'r'+l)
    add('up','Expand',-4,9.7,5,6)
    add('relu','ReLU',3,9.7,6,6)
    add('down','Contract',10,9.7,6,3)
    grid('up'+l+'.weight','FFN ↑'+block,[-20,y+9.7,0],[12,7],3)
    grid('down'+l+'.weight','FFN ↓'+block,[20,y+9.7,0],[12,7],2)
    grid('up'+l+'.bias','Expand bias',[-13.6,y+9.7,0],[.32,7])
    grid('down'+l+'.bias','Contract bias',[13.6,y+9.7,0],[.32,7])
    link('up'+l+'.weight','up'+l);link('down'+l+'.weight','down'+l)
    link('r'+l,'up'+l);link('up'+l,'relu'+l);link('relu'+l,'down'+l)
    add('h','Block '+(l+1)+' output',0,11.8,14,4,5)
    link('down'+l,'h'+l);link('add'+l,'h'+l,[[8,y+8.7,4],[8,y+11.6,4]])
    for(const [i,key] of ['n','r'].entries()){
      for(const [j,kind] of ['weight','bias'].entries()){
        grid(key+l+'.'+kind,'Norm '+(j?'shift':'gain'),[i?-12.7:16+j,y+(i?7.25:1),i?j*2:0],i?[3,1.7]:[.8,4])
      }
    }
  }
  grid('final','Final norm',[0,31.2,0],[10,3])
  grid('final.weight','Final gain',[6,31.2,0],[.5,3])
  grid('final.bias','Final shift',[7,31.2,0],[.5,3])
  link('h1','final')
  for(const [j,id] of ['u','prob'].entries()){
    grid(id,j?'ŷ · all positions':'u · logits',[(j?1:-1)*9,33,0],[16,5.6],1,{cols:vocab,order:'row',detail:i=>t[id].detail((i%vocab)*N+Math.floor(i/vocab))})
  }
  // Wide output tables are laid out by vocabulary, hence remap logical references.
  for(const id of ['u','prob']){
    const b=blocks.find(b=>b.id===id)!
    b.values=t[id].rows.flat()
  }
  link('final','u');link('u','prob')
  const hist=model.history
  for(const [i,id] of ['train','test'].entries()){
    blocks.push({id,label:i?'Held-out loss':'Training loss',at:[-21,31.7,i?2:-2],size:[9,2.5],cols:hist.length,
      values:hist.map(a=>a[i+1]),height:(_,v)=>v*.85,version:hist,color:wire,priority:i?0:3,
      detail:j=>({name:'Mean CE · update '+hist[j][0],value:fmt(hist[j][i+1])+' nats',how:'Mean −ln P(true next token) over '+(i?model.test.length:model.train.length)+' '+(i?'held-out':'training')+' sequences. PPL = '+fmt(Math.exp(hist[j][i+1]))})})
  }
  if(t.loss)grid('loss','Prefix loss',[22,31.7,0],[10,3],2,{cols:N-1,height:(_,v)=>.1+Math.log1p(v),caption:(_,v)=>v<.001?'<.001':String(+v.toFixed(3))})
  else blocks.push({id:'loss',label:'Awaiting target',at:[22,31.7,0],size:[7,3],values:[0],cols:1,color:wire,detail:()=>({name:'Observed targets',value:'0',how:'Type another token to score it.'})})
  link('prob','loss')
  const detail=(rank:number)=>{
    const i=order[rank]
    return {name:'P(draw '+token(i)+') · rank '+(rank+1),value:pct(prob[i])+' · '+fmt(prob[i]),
      how:'After temperature '+fmt(run.tau)+', mass '+fmt(hot[i])+(rank<n?' ÷ retained mass '+fmt(dist.total):' removed by cutoff')+'.',
      inputs:[{id:'prob',index:(N-1)*vocab+i},{id:'u',index:(N-1)*vocab+i}]}
  }
  blocks.push({id:'draw',label:'Next token · '+token(order[0])+' '+pct(prob[order[0]]),at:[0,35.6,0],size:[18,3],cols:8,values:order.slice(0,8).map(i=>prob[i]),
    height:(_,v)=>.14+v*6,caption:i=>token(order[i]),color:wire,detail,priority:10})
  blocks.push({id:'tail',label:'Remaining ranks',at:[16,36,0],size:[11,4],cols:25,values:order.slice(8).map(i=>prob[i]),color:wire,detail:i=>detail(i+8)})
  link('prob','draw');link('prob','tail')
  link('draw','ids',[[28,36,0],[30,18,0],[28,0,0]],.8,{id:'feedback',label:'Autoregressive loop',
    detail:()=>({name:'Retained candidates',value:String(n),how:'Sample one candidate, append its ID, then compute a fresh distribution. EOS ends the sequence.'})})
  // Access patterns are executable masks, independent of the trained decoder.
  for(const [i,id] of ['enc','cross','dec'].entries()){
    const M=id==='cross'?Math.min(N,3):N
    const values=Array.from({length:N*M},(_,j)=>+(id!=='dec'||Math.floor(j/M)<=j%M))
    blocks.push({id,label:['Encoder access','Cross access','Decoder access'][i],at:[-30+i*6,9,0],size:[5,5],cols:M,values,color:wire,caption:(_,v)=>v?'✓':'×',
      detail:j=>({name:'Query '+(j%M+1)+' → key '+(Math.floor(j/M)+1),value:values[j]?'1 · allowed':'0 · hidden',how:'Visibility only. '+(i===1?'Target queries read source keys.':i?'Target prefix only.':'All input positions can interact.')})})
  }
  link('enc','cross');link('dec','cross')
  // The right-hand study tracks are live calculations on this same checkpoint.
  const prefix=N>1?ids.slice(0,-1):ids,targets=N>1?ids.slice(1):[]
  for(const [i,id] of ['observed','target'].entries()){
    const cells=i&&targets.length?targets:prefix
    blocks.push({id,label:i?'True next token':'Input prefix',at:[21,24+3*i,0],size:[11,2.2],cols:cells.length,values:cells,color:wire,
      caption:j=>i&&!targets.length?'?':token(cells[j]),
      detail:j=>i&&!targets.length?{name:'Target count',value:'0',how:'Type a token to see an observed pair.'}:
        {name:token(cells[j]),value:'ID '+cells[j],how:i?'Shift one step to get the observed target.':'The true history ends here for this prediction.',inputs:[{id:'ids',index:i+j}]}})
  }
  link('observed','target');link('target','loss')
  const {examples,beam}=result
  for(const [i,id] of ['demoA','demoB'].entries()){
    const {prompt,values}=examples[i]
    blocks.push({id,label:prompt,at:[-23+i*6,22,0],size:[5,3.5],cols:2,values,color:wire,caption:j=>j?'B':'A',height:(_,v)=>v*4,
      detail:j=>({name:prompt+(j?'B':'A'),value:pct(values[j]),how:'Raw next-token probability on this held-out prompt at the current checkpoint. Choose this prefix in Examples to trace it.'})})
  }
  for(const [i,id] of ['beam0','beam1','beam2'].entries()){
    const entries=beam[i]
    blocks.push({id,label:['First choices','Extend both','Keep best two'][i],at:[22,13+2.65*i,0],size:[i===1?15:10,2.4],cols:entries.length,
      values:entries.map(b=>b.score),color:wire,caption:j=>entries[j].text.replace('EOS','∎'),height:(_,v)=>.15+v*2,
      detail:j=>{
        const b=entries[j]
        return {name:b.text,value:fmt(b.score),how:i===0?'Raw next-token probability. This search ignores sampling controls.':i===1?b.why:'Rank by cumulative probability and retain two.',
          inputs:[i===0?{id:'prob',index:(N-1)*vocab+b.parent}:{id:'beam'+(i-1),index:b.parent}]}
      }})
    if(i)entries.forEach((b,j)=>link({id:'beam'+(i-1),index:b.parent},{id,index:j},undefined,b.score,{id:id+'-branch-'+j}))
  }
  for(const b of blocks){
    if(['ids','observed','target'].includes(b.id))b.quantity='rest'
    else if(['train','test','loss'].includes(b.id))b.quantity=b.id==='loss'&&!t.loss?'rest':'error'
    else if(b.id==='prob'||!b.quantity)b.quantity='share'
    if(b.id==='draw'||b.id==='tail'||b.id==='beam0')continue
    const old=b.detail
    b.detail=i=>{
      const r=old(i)
      r.inputs=r.inputs?.map(v=>((v.id==='u'||v.id==='prob')&&v.index!==undefined)?{id:v.id,index:(v.index%N)*vocab+Math.floor(v.index/N)}:v)
      return r
    }
  }
  return {blocks,paths}
}
