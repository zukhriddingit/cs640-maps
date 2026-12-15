import type {Block,View} from '../../../engine/types.ts'

// Bars stand on the XZ ground. Their height is measured along Y, from zero.
// Use the same scale within a comparison, including the two lag experiments.
export const charts:Record<string,{unit:number,depth:number,gap:number,labels:string[],title:string}>={
  ppl:{unit:.96,depth:2.5,gap:.68,labels:['Ordinary','Reversed'],title:'Sutskever §3.3 · Perplexity ↓'},
  bleu:{unit:.18,depth:2.5,gap:.68,labels:['Ordinary','Reversed'],title:'Sutskever §3.3 · BLEU ↑'},
  paper:{unit:.155,depth:2.6,gap:.69,labels:['Phrase MT','Direct','Rerank','Best'],title:'Sutskever et al. · BLEU'},
  lag0:{unit:1.32,depth:2.5,gap:.59,labels:['a → α','b → β','c → γ'],title:'Ordinary · a b c'},
  lag1:{unit:1.32,depth:2.5,gap:.59,labels:['a → α','b → β','c → γ'],title:'Reversed · c b a'},
  metric:{unit:4.4,depth:2.8,gap:.76,labels:['Precision','Recall','chrF'],title:''},
  mbr:{unit:2.36,depth:1.7,gap:.57,labels:['A','B','C'],title:'Total similarity'},
  tree:{unit:7.4,depth:2.4,gap:.76,labels:['yes','ok','EOS'],title:'First choices'},
  loss:{unit:1.45,depth:2.5,gap:.65,labels:[],title:'Gold loss · nats'},
}
export function configure(b:Block,layout:string){
  const id=b.id,chart=charts[id]
  if(chart){
    const max=Math.max(...Array.from(b.values))
    const unit=id==='loss'?Math.min(chart.unit,3.2/(max||1)):chart.unit
    b.gap=chart.gap;b.size=[b.size[0],chart.depth]
    b.plane='xz';b.height=(_,v)=>Math.max(id==='loss'?.036:.012,v*unit)
    b.quantity=id==='loss'?'error':'custom'
    b.max=.000001
    b.tint=i=>['bleu','ppl'].includes(id)&&!i?'#A5B7D5':'#4668AD'
    b.caption=()=>''
  }
  if(id==='base'||id==='rev'){
    b.plane='xz';b.size=[23,1.35];b.height=(_,v)=>.03+v*1.25
  }
  if(id==='corpus'){
    b.quantity='custom';b.plane='xz';b.size=[23,3.2];b.gap=.31
    b.height=(_,v)=>v*.38;b.max=1
    b.tint=i=>i<b.cols?'#4969A1':'#A4B6D2'
  }
  if(id==='utility'){b.gap=.16;b.size=[10.8,9];b.quantity='rest'}
  if(id==='bits'||id==='slots'){b.gap=.32;b.size=[19.2,id==='bits'?9.6:4.8]}
  if(id==='fork'){b.gap=.17;b.size=[16,4.7]}
  if(id==='best'){b.size=[7.8,1.65]}
  if(id.startsWith('grams')){b.gap=.12;b.size=[23,1.4]}
  if(id==='ray'){
    b.quantity='rest';b.size=[23,layout==='ray/pwin'?2.25:1.8]
  }
}
// Room for an independent label line at each baseline.
export function compose(layout:string,v:View){
  const pos=v.layout!
  const at=(id:string,x:number,y:number)=>{pos[id]=[x+1.4,y+3.6,18]}
  if(layout==='ppl bleu/base/rev'){
    at('ppl',-6.1,2.1);at('bleu',6.1,2.1);at('base',0,-3.55);at('rev',0,-8.6)
    v.direction=[.038,.17,1];v.padding=1.32
  }
  if(layout==='order/lag0 lag1'){
    at('order',0,5.4);at('lag0',-6.1,-6.25);at('lag1',6.1,-6.25);v.padding=1.36
  }
  if(layout==='paper/B.pwin'){
    at('paper',0,-1);at('B.pwin',0,-5.5);v.padding=1.32
  }
  if(layout==='tree/fork/best'){
    at('tree',0,3);at('fork',0,-2.5);at('best',0,-8);v.padding=1.29
  }
  if(layout==='utility mbr'){at('mbr',6.1,-3.7);v.padding=1.33}
  if(layout.endsWith('/loss')){
    const ids=layout.split('/')
    ids.forEach((id,j)=>at(id,0,-7.2+(j===ids.length-1?0:6.35+4.3*(ids.length-2-j))))
    v.padding=1.26
  }
  if(layout==='grams0/grams1/metric'){
    at('grams0',0,6.8);at('grams1',0,3.1);at('metric',0,-5.4);v.padding=1.32
  }
  if(layout==='grams1/metric/paper'){
    at('grams1',0,9.8);at('metric',0,2.3);at('paper',0,-8.8);v.padding=1.28
  }
  if(layout.includes('corpus')){
    pos.corpus[1]-=.85
    v.padding=1.33
  }
  return v
}
