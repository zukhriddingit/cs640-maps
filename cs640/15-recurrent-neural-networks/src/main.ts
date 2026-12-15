import {mount,el,button,choose,slider} from '../../../engine/index.ts'
import {chapters,lessons,overview,setSizes,type Lesson} from './study.ts'
import {questions} from './quiz.ts'
import {build,zones,lsym,type Tints} from './scene.ts'
import {initial,compute,encode,decode,clean,show,ids,PRESETS,ABC,H,CH,RC,RHO,MAXLEN,type State,type Computed} from './state.ts'
import {overlay} from './overlay.ts'
import {fmt,handStep,parseMatrix,paramCount,softmax} from './model.ts'
import './style.css'

document.body.classList.add('rnn15')
const st:State=initial()
let c:Computed=compute(st)
let scene=build(st,c)
let current=-1,restored=false
let syncDock=()=>{},syncPanel=()=>{}
const view={st,c,tints:scene.tints as Tints}
const num=(s:string)=>s.trim()===''?NaN:Number(s.replace(/[−–]/g,'-').trim())

const state={encode:()=>encode(st),restore:(text:string)=>{if(decode(text,st)){restored=true;redraw()}}}
for(const [i,l] of lessons.entries()){
 const a=l.scene.animate
 if(a)l.onTime=f=>{
  if(current!==i)return
  if(a==='t')set({t:f===0?st.t:Math.min(c.n-1,Math.floor(f*1.05*c.n))})
  if(a==='back')set({back:f===0?99:Math.min(99,Math.floor(f*1.15*st.T))})
 }
}
function set(patch:Partial<State>){
 if(Object.entries(patch).every(([k,v])=>st[k as keyof State]===v))return
 Object.assign(st,patch);redraw()
}
let apply=()=>{}
function redraw(){apply()}

const app=mount({title:'Recurrent neural networks',number:'15',chapters,questions,state,overview,
 theme:{accent:'#7A3E6E',sky:'#F3EFE6',panel:'#FBF9F4',family:'#7A3E6E',flow:'#7A3E6E'},
 legend:[['#7A3E6E','Plum · bar height, chosen, or gate open']]
},({world,dock,refresh})=>{
 const root=dock.closest('main')!
 const brand=root.querySelector('header .brand')
 if(brand?.lastChild)brand.lastChild.textContent='Unit 3'
 // Under automation (the review screenshots) frame instantly, as with prefers-reduced-motion: the street has
 // ~8,000 cells and software rendering on a loaded machine cannot finish a flight inside the capture wait.
 if(navigator.webdriver)(world as unknown as {reduced:boolean}).reduced=true
 const paint=overlay(world,()=>view,title=>app.go(lessons.findIndex(l=>l.title===title)))
 let blocks=new Set<string>(),links=new Set<string>()
 apply=()=>{
  st.t=Math.min(st.t,Math.max(0,st.text.length-1))
  c=compute(st);scene=build(st,c)
  view.c=c;view.tints=scene.tints
  setSizes(c.n,st.T,st.t)
  const nb=new Set(scene.blocks.map(b=>b.id)),nl=new Set(scene.paths.map(p=>p.id))
  for(const id of links)if(!nl.has(id))world.remove(id)
  for(const id of blocks)if(!nb.has(id))world.remove(id)
  for(const b of scene.blocks)world.block(b)
  for(const p of scene.paths)world.path(p)
  blocks=nb;links=nl
  refresh();paint.recolor()
  syncDock();syncPanel()
 }
 root.querySelector('.mode')?.addEventListener('click',()=>paint.recolor())

 // ------------------------------------------------------------ dock: the shared run
 const lab=el('div',dock,'lab')
 const top=el('div',lab,'row'),controls=el('div',lab,'row')
 const jump=choose(top,'Go to a zone',['Go to…',...zones.map((z,i)=>(i+1)+'  '+z.name)],0,i=>{
  if(i)app.go(lessons.findIndex(l=>l.title===zones[i-1].step));jump.selectedIndex=0})
 const txt=el('input',top,'type')
 Object.assign(txt,{type:'text',maxLength:MAXLEN,spellcheck:false});txt.setAttribute('aria-label','Text the network reads')
 txt.title='Type up to '+MAXLEN+' characters: a–z, space, period, comma, apostrophe'
 txt.oninput=()=>{const v=clean(txt.value);if(v.length)set({text:v})}
 const pre=choose(top,'Example texts',['Examples…',...PRESETS.map(([t,why])=>why+' · '+t)],0,i=>{if(i)set({text:PRESETS[i-1][0],t:Math.min(st.t,PRESETS[i-1][0].length-1)});pre.selectedIndex=0})
 const time=slider(controls,'step t',st.t+1,1,MAXLEN,1,x=>set({t:Math.min(c.n,x)-1}),x=>String(x))
 const summary=el('span',controls,'summary')
 button(controls,'Reset',()=>{Object.assign(st,initial());redraw();openKit()}).title='Restore the starting text and every experiment'
 syncDock=()=>{
  if(document.activeElement!==txt)txt.value=st.text
  time.max=String(c.n);time.value=String(st.t+1);(time.previousElementSibling as HTMLOutputElement).value=String(st.t+1)
  const S=c.rnn[st.t],p=S.p,k=p.indexOf(Math.max(...p))
  summary.textContent="t = "+(st.t+1)+" · read '"+st.text.slice(0,st.t+1)+"' · RNN guesses '"+show(ABC[k])+"' ("+fmt(p[k],2)+')'+(st.t<c.n-1?" · actual '"+show(st.text[st.t+1])+"'":'')
 }

 // ------------------------------------------------------------ panel kits
 let kitHost:HTMLElement|undefined,kitList:string[]=[]
 function openKit(){if(kitHost)kit(kitHost,kitList)}
 for(const [i,l] of lessons.entries())l.extra=host=>{
  if(current!==i&&!restored)enter(l)
  restored=false;current=i
  kitHost=host;kitList=l.scene.kit??[]
  redraw();kit(host,kitList)
 }
 function enter(l:Lesson){
  const sc=l.scene,patch:Partial<State>={back:99,unit:-1,flip:-1}
  for(const k of ['text','t','scale','linear','clip','unit','flip','window','temp'] as const)if(sc[k]!==undefined)(patch as Record<string,unknown>)[k]=sc[k]
  if(patch.text&&patch.t===undefined)patch.t=Math.min(st.t,patch.text.length-1)
  Object.assign(st,patch)
 }
 function kit(host:HTMLElement,list:string[]){
  host.replaceChildren()
  const syncs:(()=>void)[]=[]
  for(const k of list){
   const box=el('div',host,'kit')
   ;({window:windowKit,step:stepKit,hand:handKit,count:countKit,flip:flipKit,snaps:snapKit,temp:tempKit,ak:akKit,scale:scaleKit,recall:recallKit} as Record<string,(b:HTMLElement,s:(()=>void)[])=>void>)[k]?.(box,syncs)
  }
  syncPanel=()=>syncs.forEach(f=>f())
  syncPanel()
 }
 function head(box:HTMLElement,text:string,note?:string){
  el('b',box,'kit-title',text)
  if(note)el('p',box,'kit-note',note)
 }
 function field(host:HTMLElement,label:string,value:string,wide=false){
  const l=el('label',host,'field'+(wide?' wide':''),label),inp=el('input',l)
  inp.value=value;return inp
 }
 function windowKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'Fixed windows','Held-out bits per character for a count table over the last k letters (lower is better), against the two state models.')
  const s=slider(box,'k in the bracket',st.window,0,8,1,x=>set({window:x}),String)
  const t=el('table',box,'grid-in')
  const hr=el('tr',t);['k','bits/char','contexts seen','possible'].forEach(x=>el('th',hr,'',x))
  for(const w of CH.windows){const r=el('tr',t);[String(w.k),fmt(w.val/Math.LN2,3),w.contexts.toLocaleString(),(30**w.k).toLocaleString()].forEach(x=>el('td',r,'',x))}
  for(const [name,m] of [['RNN',CH.rnn],['LSTM',CH.lstm]] as const){const r=el('tr',t);[name,fmt(m.curve[m.curve.length-1][1]/Math.LN2,3),'—',m.params.toLocaleString()+' params'].forEach(x=>el('td',r,'',x))}
  syncs.push(()=>{s.value=String(st.window);(s.previousElementSibling as HTMLOutputElement).value=String(st.window)})
 }
 function stepKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'This step, unit by unit','The five units with the largest |h_t| at the selected step. Columns: W_xh x_t + W_hh h_t−1 + b_h = pre-activation → tanh.')
  const out=el('pre',box,'kit-out')
  syncs.push(()=>{
   const t=st.t,S=c.rnn[t]
   const order=S.h.map((v,i)=>[Math.abs(v),i]).sort((a,b)=>b[0]-a[0]).slice(0,5).map(x=>x[1])
   out.textContent="t = "+(t+1)+", x_t = '"+show(ABC[c.x[t]])+"'\n"+order.map(i=>'h['+String(i).padStart(2)+'] = tanh('+fmt(S.xin[i],3).padStart(6)+' + '+fmt(S.rec[i],3).padStart(6)+' + '+fmt(CH.rnn.P.bh[i],3).padStart(6)+') = tanh('+fmt(S.pre[i],3)+') = '+fmt(S.h[i],3)).join('\n')+
    "\n\ny_t: top scores → softmax\n"+S.logits.map((v,k)=>[v,k]).sort((a,b)=>b[0]-a[0]).slice(0,3).map(([v,k])=>"  '"+show(ABC[k])+"'  score "+fmt(v,2)+'  p = '+fmt(S.p[k],3)).join('\n')
  })
 }
 function handKit(box:HTMLElement){
  head(box,'Check a hand-computed step','Homework style. Rows separated by ; entries by commas. h_t = tanh(W_xh x_t + W_hh h_t−1 + b_h), y_t = W_hy h_t + b_y.')
  const r1=el('div',box,'kit-row'),r2=el('div',box,'kit-row'),r3=el('div',box,'kit-row')
  const wx=field(r1,'W_xh','0.5, -1; 0.2, 0.4',true),wh=field(r1,'W_hh','1, 0; -0.5, 0.3',true)
  const bh=field(r2,'b_h','0, 0.1'),x=field(r2,'x_t','1, 0'),hp=field(r2,'h_t−1','0.2, -0.4'),wy=field(r2,'W_hy (optional)','',true)
  const you=field(r3,'Your h_t','',true)
  const out=el('div',box,'kit-out')
  button(r3,'Check',()=>{
   const W=parseMatrix(wx.value),U=parseMatrix(wh.value),b=parseMatrix(bh.value)?.flat(),xv=parseMatrix(x.value)?.flat(),hv=parseMatrix(hp.value)?.flat()
   const Y=wy.value.trim()?parseMatrix(wy.value):undefined
   out.replaceChildren();out.className='kit-out'
   if(!W||!U||!b||!xv||!hv||W[0].length!==xv.length||U[0].length!==hv.length||W.length!==U.length||b.length!==W.length||(Y&&Y[0].length!==W.length)){
    out.textContent='Sizes must agree: W_xh is H × D, x_t has D entries, W_hh is H × H, h_t−1 and b_h have H entries.';out.className='kit-out bad';return}
   const r=handStep(W,U,b,xv,hv,Y)
   const yv=parseMatrix(you.value)?.flat()
   if(yv){const ok=yv.length===r.h.length&&yv.every((v,i)=>Math.abs(v-r.h[i])<.006);el('p',out,ok?'good':'bad',ok?'Correct.':'Not quite: h_t = ('+r.h.map(v=>fmt(v,3)).join(', ')+')')}
   el('pre',out,'',r.h.map((_,i)=>'unit '+i+': '+fmt(r.a[i],3)+' + '+fmt(r.r[i],3)+' + '+fmt(b[i],3)+' = '+fmt(r.pre[i],3)+'  →  tanh = '+fmt(r.h[i],4)).join('\n')+
    (r.y?'\ny_t = ('+r.y.map(v=>fmt(v,3)).join(', ')+')  softmax = ('+r.p!.map(v=>fmt(v,3)).join(', ')+')':''))
  },'primary-s')
 }
 function countKit(box:HTMLElement){
  head(box,'Count the parameters','D inputs, H hidden units, K outputs, one bias per affine map. RNN: HD + H² + H. LSTM: four such blocks. GRU: three. Output layer: KH + K.')
  const r=el('div',box,'kit-row')
  const kind=choose(r,'Cell',['Vanilla RNN','LSTM','GRU'],0,()=>{})
  const D=field(r,'D','30'),Hh=field(r,'H','32'),K=field(r,'K','30'),you=field(r,'Your total','')
  const out=el('div',box,'kit-out')
  button(r,'Check',()=>{
   const d=num(D.value),h=num(Hh.value),k=num(K.value)
   if(![d,h,k].every(v=>Number.isInteger(v)&&v>0)){out.textContent='D, H and K must be positive whole numbers.';out.className='kit-out bad';return}
   const pc=paramCount((['rnn','lstm','gru'] as const)[kind.selectedIndex],d,h,k)
   out.replaceChildren();out.className='kit-out'
   const y=num(you.value)
   if(Number.isFinite(y))el('p',out,y===pc.total?'good':'bad',y===pc.total?'Correct.':'Not quite: '+pc.total.toLocaleString())
   el('pre',out,'',(pc.n>1?pc.n+' × ':'')+'('+h+'·'+d+' + '+h+'² + '+h+') = '+pc.recurrent.toLocaleString()+'\n+ output '+k+'·'+h+' + '+k+' = '+pc.output.toLocaleString()+'\n= '+pc.total.toLocaleString()+' parameters, for any sequence length')
  },'primary-s')
 }
 function flipKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'Change the first character','The street is run twice: your text, and the same text with a different first character.')
  const alts=ABC.split('')
  const s=choose(box,'Alternative first character',alts.map(a=>"first character → '"+show(a)+"'"),Math.max(0,st.flip),i=>set({flip:i}))
  const out=el('pre',box,'kit-out')
  syncs.push(()=>{
   s.selectedIndex=Math.max(0,st.flip)
   const d=c.diff
   out.textContent=d?d.map((v,t)=>'t='+String(t+1).padStart(2)+'  '+fmt(v,3).padStart(6)+'  '+'▮'.repeat(Math.min(30,Math.round(v*5)))).join('\n'):'Pick a character.'
  })
 }
 function snapKit(box:HTMLElement){
  head(box,'Samples during training','The street’s network, sampled at τ = 0.8 from a space, at each checkpoint (same seed each time).')
  const out=el('pre',box,'kit-out wrap')
  out.textContent=CH.rnn.snaps.map(s=>String(s.iter).padStart(4)+'  '+fmt(s.val/Math.LN2,2)+' bits  '+s.sample.slice(0,72)).join('\n')
 }
 function tempKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'Temperature','softmax(scores / τ). The sample continues your text, feeding each draw back in.')
  const s=slider(box,'τ',st.temp,.1,2,.05,x=>set({temp:x}),x=>x.toFixed(2))
  const row=el('div',box,'kit-row')
  button(row,'New sample',()=>set({seed:st.seed+1}))
  for(const t of [.2,.5,1,1.5])button(row,'τ = '+t,()=>set({temp:t}))
  const out=el('p',box,'kit-out')
  syncs.push(()=>{
   s.value=String(st.temp);(s.previousElementSibling as HTMLOutputElement).value=st.temp.toFixed(2)
   const p=c.next,top=p.map((v,k)=>[v,k]).sort((a,b)=>b[0]-a[0]).slice(0,4)
   out.textContent='“'+st.text+'” + “'+c.gen.map(k=>ABC[k]).join('')+'”\nmost likely next: '+top.map(([v,k])=>"'"+show(ABC[k])+"' "+fmt(v,2)).join(', ')
  })
 }
 function akKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'The aᵏ picture','One factor a per step back. The slide’s numbers: 0.9¹⁰ ≈ 0.35, 0.9⁵⁰ ≈ 0.005, 1.1¹⁰ ≈ 2.59, 1.1⁵⁰ ≈ 117.')
  const s=slider(box,'a',st.a,.5,1.5,.01,x=>set({a:x}),x=>x.toFixed(2))
  const row=el('div',box,'kit-row')
  for(const a of [.9,1,1.1])button(row,'a = '+a,()=>set({a}))
  const out=el('p',box,'kit-out')
  syncs.push(()=>{s.value=String(st.a);(s.previousElementSibling as HTMLOutputElement).value=st.a.toFixed(2)
   out.textContent='a¹⁰ = '+fmt(st.a**10,3)+'   a⁵⁰ = '+fmt(st.a**50,3)+'   a'+String(st.T-1).split('').map(d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]).join('')+' = '+fmt(st.a**(st.T-1),3)})
 }
 function scaleKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'Scale the recurrent weights','Multiply the trained W_hh by s. Its spectral radius is '+fmt(RHO,2)+', so s ≈ '+fmt(1/RHO,2)+' puts it at 1.')
  const s=slider(box,'s',st.scale,.1,5,.05,x=>set({scale:x}),x=>x.toFixed(2))
  const row=el('div',box,'kit-row')
  const lin=button(row,'W_hh only (drop tanh′)',()=>set({linear:!st.linear}))
  const clip=button(row,'Clip the gradient',()=>set({clip:!st.clip}))
  for(const v of [1,3,4])button(row,'s = '+v,()=>set({scale:v}))
  const out=el('p',box,'kit-out')
  syncs.push(()=>{
   s.value=String(st.scale);(s.previousElementSibling as HTMLOutputElement).value=st.scale.toFixed(2)
   lin.setAttribute('aria-pressed',String(st.linear));clip.setAttribute('aria-pressed',String(st.clip))
   const r=c.lane.ratioR
   out.textContent='radius of s·W_hh = '+fmt(RHO*st.scale,2)+'\nstep 1 receives '+fmt(r[0],3)+' × the gradient at the loss'+(c.lane.clipped?'\nclipped: whole gradient rescaled to norm 5 × the last step’s':'')+(r[0]>1e3?'  → exploding':r[0]<1e-3?'  → vanishing':'')
  })
 }
 function recallKit(box:HTMLElement,syncs:(()=>void)[]){
  head(box,'The memory task','Remember the first symbol through the noise, answer at the last step. Both networks were trained at length 20.')
  const row=el('div',box,'kit-row')
  const f=choose(row,'First symbol',lsym.map(s=>'first = '+s),st.first,i=>set({first:i}))
  const T=slider(box,'length',st.T,2,MAXLEN,1,x=>set({T:x}),String)
  const r2=el('div',box,'kit-row')
  button(r2,'New noise',()=>set({nseed:st.nseed+1}))
  const out=el('pre',box,'kit-out')
  syncs.push(()=>{
   f.selectedIndex=st.first;T.value=String(st.T);(T.previousElementSibling as HTMLOutputElement).value=String(st.T)
   const L=c.lane,ans=(p:number[])=>{const k=p.indexOf(Math.max(...p));return lsym[k]+' (p('+lsym[L.target]+') = '+fmt(p[L.target],2)+')'+(k===L.target?' ✓':' ✗')}
   out.textContent='vanilla RNN says '+ans(L.rnn.p)+'\nLSTM says        '+ans(L.lstm.p)+'\n\ngradient reaching step 1, relative to the last step\nvanilla ‖∂L/∂h₁‖: '+fmt(L.ratioR[0],3)+'\nLSTM    ‖∂L/∂c₁‖: '+fmt(L.ratioL[0],3)+
    '\n\ntrained accuracy by gap (mean of '+RC.seeds.length+' runs)\ngap      '+RC.gaps.map(g=>String(g).padStart(5)).join('')+'\nvanilla  '+RC.acc.rnn.map(a=>fmt(a.reduce((x,y)=>x+y)/a.length,2).padStart(5)).join('')+'\nLSTM     '+RC.acc.lstm.map(a=>fmt(a.reduce((x,y)=>x+y)/a.length,2).padStart(5)).join('')
  })
 }
 apply()
})
void ids;void H;void softmax
