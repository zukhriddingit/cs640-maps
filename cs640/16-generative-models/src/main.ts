import {mount,el,button,choose,slider,toggle} from '../../../engine/index.ts'
import {lessons,chapters,overview,type Lesson,type Cue} from './study.ts'
import {questions} from './quiz.ts'
import {Scene,initial,zones,wire,FAMILY,type State,type Mode} from './scene.ts'
import {overlay} from './overlay.ts'
import {GAN,VAE,SAMPLERS,ALPHA,DF,type V2} from './nets.ts'
import './style.css'

document.body.classList.add('gen16')
const st:State=initial()
let current=-1,restored=false
let syncDock=()=>{},syncPanel=()=>{}
const f3=(v:number,d=3)=>v.toFixed(d).replace('-','−')
const RUNS=['fair','stale','detective'] as const
const RUN_NAMES=['Fair run (Algorithm 1)','D frozen at 1,300 (collapse)','Detective only (G frozen)']
const BETAS=[0,1,6]

// ------------------------------------------------------------ shareable state
const state={
  encode:()=>[RUNS.indexOf(st.run),st.ck,st.probe,st.beta,st.img,+st.noisy,st.pick?st.pick.map(v=>v.toFixed(2)).join('_'):'',
    ['forward','reverse','both'].indexOf(st.dfMode),st.sampler,st.seed,st.probeT,st.probeI,+(st.lens==='dstar'),+st.skew,st.cursor].join('.'),
  restore:(text:string)=>{
    const a=text.split('.')
    if(a.length!==15)return
    const n=a.map(Number),pk=a[6]?a[6].split('_').map(Number):null
    const run=RUNS[n[0]]
    if(!run||!(n[1]>=0&&n[1]<GAN.runs[run].length)||!(n[3]>=0&&n[3]<3)||!(n[4]>=0&&n[4]<VAE.test.length)||!(n[8]>=0&&n[8]<SAMPLERS.length)||!(n[10]>=1&&n[10]<=100)||!(n[11]>=0&&n[11]<40)||!(n[14]>=0&&n[14]<=100))return
    if(pk&&(pk.length!==2||pk.some(v=>!Number.isFinite(v)||Math.abs(v)>4)))return
    Object.assign(st,{run,ck:n[1],probe:Math.max(0,Math.min(47,n[2]|0)),beta:n[3],img:n[4],noisy:!!n[5],pick:pk as V2|null,
      dfMode:(['forward','reverse','both'] as const)[n[7]]??'both',sampler:n[8],seed:Math.max(1,n[9]|0),probeT:n[10],probeI:n[11],lens:n[12]?'dstar':'none',skew:!!n[13],cursor:n[14]})
    restored=true;redraw(true)
  }
}

// ------------------------------------------------------------ animations driven by the tour clock
for(const [i,l] of lessons.entries()){
  const a=l.cue.animate
  if(!a)continue
  l.onTime=f=>{
    if(current!==i)return
    // At rest (f = 0) the step shows the finished run; playing replays it from the start.
    const ease=f===0?1:Math.min(1,f*1.15)
    if(a==='train')set({ck:Math.round(ease*18)})
    if(a==='detective')set({ck:Math.round(ease*6)})
    if(a==='stale')set({ck:Math.round(ease*10)})
    if(a==='forward')set({cursor:Math.round(ease*100)})
    if(a==='reverse')set({cursor:100-Math.round(ease*100)})
  }
}
function set(patch:Partial<State>){
  if(Object.entries(patch).every(([k,v])=>JSON.stringify(st[k as keyof State])===JSON.stringify(v)))return
  Object.assign(st,patch);redraw()
}
let apply=(_all:boolean)=>{}
let sceneRef:Scene|undefined
function redraw(all=false){apply(all)}

const app=mount({title:'Generative models',number:'16',chapters,questions,state,overview,
  theme:{accent:FAMILY,sky:'#F3EFE6',panel:'#FBF9F4',family:FAMILY,flow:FAMILY},
  legend:[['var(--ink)','Real data'],[FAMILY,'Generated sample'],['#8D887E','Noise or latent code']]
},({world,dock,refresh})=>{
  const root=dock.closest('main')!
  const brand=root.querySelector('header .brand')
  if(brand?.lastChild)brand.lastChild.textContent='Unit 3'
  const scene=new Scene(world,st)
  sceneRef=scene
  const paint=overlay(world,scene,title=>app.go(lessons.findIndex(l=>l.title===title)))
  // Clicking a tile of the latent mosaic makes it the probe: the decoder then generates from that code.
  const select=world.onSelect
  world.onSelect=r=>{
    if(r.id==='aeMap'&&r.index!==undefined){
      const S=VAE.size,N=11*S,LAT=2.86
      const a=Math.floor((r.index%N)/S),b=Math.floor(Math.floor(r.index/N)/S)
      st.pick=[-LAT+(a+.5)*2*LAT/11,LAT-(b+.5)*2*LAT/11];redraw()
    }
    select?.(r)
  }
  let keys:Record<string,string>={}
  apply=(all:boolean)=>{
    const k={
      garden:String(st.skew),
      gan:[st.run,st.ck,st.probe,st.lens].join(),
      vae:[st.beta,st.img,st.noisy,st.pick].join(),
      df:[st.dfMode,st.sampler,st.seed,st.probeT,st.probeI,st.cursor].join(),
      mode:scene.mode
    }
    const dirty=(z:keyof typeof k)=>all||keys[z]!==k[z]||keys.mode!==k.mode
    if(dirty('garden'))scene.buildGarden()
    if(dirty('gan'))scene.buildGan()
    if(dirty('vae'))scene.buildVae()
    if(dirty('df'))scene.buildDf()
    if(!keys.mode||keys.mode!==k.mode)scene.buildWall()
    if(dirty('gan')||dirty('df'))scene.buildBench()
    keys=k
    refresh();paint.recolor();scene.marks.touch()
    syncDock();syncPanel()
  }
  const modeBtn=root.querySelector('.mode')
  modeBtn?.addEventListener('click',()=>{scene.mode=(root.dataset.mode==='night'?'night':'light') as Mode;redraw()})
  scene.mode=(root.dataset.mode==='night'?'night':'light') as Mode

  // ------------------------------------------------------------ dock
  const lab=el('div',dock,'lab')
  const top=el('div',lab,'row'),controls=el('div',lab,'row')
  const jump=choose(top,'Go to a zone',['Go to…',...zones.map((z,i)=>(i+1)+'  '+z.name)],0,i=>{
    if(i)app.go(lessons.findIndex(l=>l.title===zones[i-1].step));jump.selectedIndex=0})
  const summary=el('span',top,'summary')
  button(top,'Reset',()=>{Object.assign(st,initial());redraw();openKit()}).title='Restore every model and control to its starting state'
  const run=choose(controls,'GAN run',RUN_NAMES,0,i=>{st.run=RUNS[i];st.ck=GAN.runs[st.run].length-1;redraw();openKit()})
  const ck=slider(controls,'GAN checkpoint',st.ck,0,18,1,x=>set({ck:Math.min(x,GAN.runs[st.run].length-1)}),x=>'it '+itOf(x))
  const beta=choose(controls,'VAE KL weight',['AE (no KL, β = 0)','VAE (β = 1)','VAE, heavy KL (β = 6)'],1,i=>set({beta:i}))
  const samp=choose(controls,'Diffusion sampler',SAMPLERS.map(s=>s.name),0,i=>set({sampler:i,cursor:st.dfMode==='forward'?st.cursor:0}))
  button(controls,'New noise',()=>set({seed:st.seed+1})).title='Draw a fresh z_T and fresh per-step noise for the diffusion sampler'
  function itOf(i:number){const r=GAN.runs[st.run];const c=r[Math.min(i,r.length-1)];return String(c.it)}
  syncDock=()=>{
    run.selectedIndex=RUNS.indexOf(st.run)
    ck.max=String(GAN.runs[st.run].length-1);ck.value=String(st.ck)
    ;(ck.previousElementSibling as HTMLOutputElement).value='it '+itOf(st.ck)
    beta.selectedIndex=st.beta;samp.selectedIndex=st.sampler
    const g=scene.gan,d=scene.df
    summary.textContent=(g?'GAN it '+g.ck.it+': D(real) '+f3(g.dr,2)+', D(fake) '+f3(g.df,2):'')+(d?'   ·   diffusion '+SAMPLERS[st.sampler].steps+' steps: mean log p '+f3(d.ll,2):'')+'   ·   real data '+f3(-1.58,2)
  }

  // ------------------------------------------------------------ panel kits
  let kitHost:HTMLElement|undefined,kitList:string[]=[]
  function openKit(){if(kitHost)kit(kitHost,kitList)}
  for(const [i,l] of lessons.entries())l.extra=host=>{
    if(current!==i&&!restored)enter(l.cue)
    restored=false;current=i
    kitHost=host;kitList=l.cue.kit??[]
    redraw();kit(host,kitList)
  }
  function enter(c:Cue){
    const {kit:_k,animate:_a,...patch}=c
    if(patch.run&&patch.ck===undefined)patch.ck=GAN.runs[patch.run].length-1
    if(c.animate==='forward'||c.animate==='reverse')patch.dfMode=c.animate
    if(patch.cursor===undefined)patch.cursor=c.animate==='reverse'?100:c.animate==='forward'?0:100
    if(patch.dfMode&&patch.dfMode!=='forward'&&patch.cursor===100&&!c.animate)patch.cursor=0
    Object.assign(st,patch)
  }
  function kit(host:HTMLElement,list:string[]){
    host.replaceChildren()
    const syncs:(()=>void)[]=[]
    for(const k of list){
      const box=el('div',host,'kit')
      if(k==='skew')skewKit(box,syncs)
      if(k==='value')valueKit(box,syncs)
      if(k==='ckpt')ckptKit(box,syncs)
      if(k==='grad')gradKit(box,syncs)
      if(k==='lens')lensKit(box,syncs)
      if(k==='vae')vaeKit(box,syncs)
      if(k==='sampler')samplerKit(box,syncs)
      if(k==='probe')probeKit(box,syncs)
    }
    syncPanel=()=>syncs.forEach(f=>f())
    syncPanel()
  }
  function head(box:HTMLElement,text:string,note?:string){
    el('b',box,'kit-title',text)
    if(note)el('p',box,'kit-note',note)
  }
  function skewKit(box:HTMLElement,syncs:(()=>void)[]){
    head(box,'Training set','Starve petals 4–7 (the lower half) to 6% of their weight, as a biased dataset would.')
    const t=toggle(box,'Skewed garden',st.skew,on=>set({skew:on}))
    const out=el('pre',box,'kit-out')
    syncs.push(()=>{
      t.setAttribute('aria-pressed',String(st.skew))
      const g=scene.garden!,tot=g.w.reduce((a,b)=>a+b,0)
      out.textContent='p(k):  '+g.w.map(v=>f3(v/tot,2)).join(' ')+'\nDebiasing weight ∝ 1/p(k):  '+g.w.map(v=>f3(tot/v/8,1)).join(' ')
    })
  }
  function chart(host:HTMLElement,values:number[],marker:number,lo:number,hi:number,ref?:number,label=''){
    const W=280,H=86,svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.classList.add('chart')
    const x=(i:number)=>8+i/(values.length-1)*(W-16),y=(v:number)=>6+(hi-v)/(hi-lo)*(H-20)
    let html=''
    if(ref!==undefined)html+='<line x1="8" x2="'+(W-8)+'" y1="'+y(ref)+'" y2="'+y(ref)+'" class="ref"/><text x="'+(W-8)+'" y="'+(y(ref)-4)+'" text-anchor="end">'+label+'</text>'
    html+='<polyline points="'+values.map((v,i)=>x(i)+','+y(v)).join(' ')+'"/>'
    html+='<circle cx="'+x(marker)+'" cy="'+y(values[marker])+'" r="4"/>'
    svg.innerHTML=html;host.append(svg)
  }
  function valueKit(box:HTMLElement,syncs:(()=>void)[]){
    head(box,'Value of the game','V(D, G) = mean log D(real) + mean log(1 − D(fake)), on 420 + 420 points. Curve: C(G) = −log 4 + 2·JSD from a 30 × 30 histogram at each checkpoint.')
    const out=el('pre',box,'kit-out'),plot=el('div',box)
    syncs.push(()=>{
      const g=scene.gan!,runCk=GAN.runs[st.run]
      out.textContent='iteration '+g.ck.it+' ('+st.run+' run)\nV = '+f3(g.v)+'      −log 4 = −1.386\nD(real) = '+f3(g.dr)+'   D(fake) = '+f3(g.df)+'\nC(G) = '+f3(g.ck.c)+'   JSD ≈ '+f3(g.ck.js)
      plot.replaceChildren();chart(plot,runCk.map(c=>c.c),Math.min(st.ck,runCk.length-1),-1.45,0.05,-Math.log(4),'−log 4')
    })
  }
  function ckptKit(box:HTMLElement,syncs:(()=>void)[]){
    head(box,'Checkpoints','Scrub the training run. Each checkpoint is the saved G and D weights.')
    const r=choose(box,'Run',RUN_NAMES,RUNS.indexOf(st.run),i=>{st.run=RUNS[i];st.ck=GAN.runs[st.run].length-1;redraw()})
    const s=slider(box,'Checkpoint',st.ck,0,GAN.runs[st.run].length-1,1,x=>set({ck:x}),x=>'it '+itOf(x))
    const out=el('pre',box,'kit-out')
    syncs.push(()=>{
      r.selectedIndex=RUNS.indexOf(st.run);s.max=String(GAN.runs[st.run].length-1);s.value=String(st.ck)
      ;(s.previousElementSibling as HTMLOutputElement).value='it '+itOf(st.ck)
      const g=scene.gan!,tot=g.cnt.reduce((a,b)=>a+b,0)
      out.textContent='petal shares of 420 fakes:\n'+g.cnt.map(c=>(c/tot*100).toFixed(0).padStart(3)+'%').join('')+'\nlargest: '+(Math.max(...g.cnt)/tot*100).toFixed(0)+'%   (12.5% = every petal equally)'
    })
  }
  function gradKit(box:HTMLElement,syncs:(()=>void)[]){
    head(box,'Generator gradient for the ringed fake','Slope with respect to D’s logit s. Minimax loss log(1 − D): |slope| = D. Non-saturating loss −log D: |slope| = 1 − D.')
    const p=slider(box,'Fake',st.probe,0,47,1,x=>set({probe:x}),x=>'#'+x)
    const bars=el('div',box,'bars'),out=el('pre',box,'kit-out')
    syncs.push(()=>{
      p.value=String(st.probe);(p.previousElementSibling as HTMLOutputElement).value='#'+st.probe
      const g=scene.gan!,d=g.dprobe
      bars.replaceChildren()
      for(const [name,v] of [['minimax  log(1 − D)',d],['non-saturating  log D',1-d]] as [string,number][]){
        const row=el('div',bars,'bar');el('span',row,'',name);const i=el('i',row);i.style.width=(v*100).toFixed(1)+'%';el('b',row,'',f3(v))
      }
      out.textContent='D(G(z)) = '+f3(d)+(d<.2?'  → D is confident it is fake: the minimax gradient has vanished.':'')
    })
  }
  function lensKit(box:HTMLElement,syncs:(()=>void)[]){
    head(box,'Floor colour')
    const c=choose(box,'Floor shows',['Learned D(x)','Optimal D*(x) = p_data / (p_data + p_g)'],st.lens==='dstar'?1:0,i=>set({lens:i?'dstar':'none'}))
    syncs.push(()=>{c.selectedIndex=st.lens==='dstar'?1:0})
  }
  function vaeKit(box:HTMLElement,syncs:(()=>void)[]){
    head(box,'Autoencoder bench','Pick an input picture, or click a tile of the latent map to decode that code with no input at all.')
    const b=choose(box,'Model',['AE (no KL, β = 0)','VAE (β = 1)','VAE, heavy KL (β = 6)'],st.beta,i=>set({beta:i}))
    const row=el('div',box,'kit-row')
    const im=slider(row,'Picture',st.img,0,VAE.test.length-1,1,x=>set({img:x,pick:null}),x=>'#'+x)
    const nz=toggle(row,'Noisy input',st.noisy,on=>set({noisy:on,pick:null}))
    button(row,'Use the input’s code',()=>set({pick:null}))
    button(row,'Random z ~ N(0, I)',()=>{const u=Math.random(),v=Math.random(),r=Math.sqrt(-2*Math.log(1-u));set({pick:[Math.max(-2.8,Math.min(2.8,r*Math.cos(2*Math.PI*v))),Math.max(-2.8,Math.min(2.8,r*Math.sin(2*Math.PI*v)))]})})
    const out=el('pre',box,'kit-out')
    syncs.push(()=>{
      b.selectedIndex=st.beta;im.value=String(st.img);(im.previousElementSibling as HTMLOutputElement).value='#'+st.img
      nz.setAttribute('aria-pressed',String(st.noisy))
      const v=scene.vae!,m=VAE.models[st.beta]
      out.textContent=(st.pick?'generating from the picked code z = ('+f3(v.z[0],2)+', '+f3(v.z[1],2)+')\n':'encoder: μ = ('+f3(v.mu[0],2)+', '+f3(v.mu[1],2)+')'+(st.beta?'   σ = ('+f3(v.sd[0],2)+', '+f3(v.sd[1],2)+')':'   (no σ: plain autoencoder)')+'\n')+
        'reconstruction (BCE vs the clean picture) = '+f3(v.rec,1)+' nats\nKL(q(z|x) ‖ N(0, I)) = '+(st.beta?f3(v.kl,2):'not in the loss')+
        '\ntest-set average for this model: rec '+f3(m.rec,2)+', KL '+f3(m.kl,2)+'\nprior draws that decode to a clear petal: '+(m.sharp*100).toFixed(0)+'%'
    })
  }
  function samplerKit(box:HTMLElement,syncs:(()=>void)[]){
    head(box,'Sampler','Same trained network, different walks from z₁₀₀ to z₀. Score: mean log p_data of the 300 samples (real data: −1.58).')
    const s=choose(box,'Sampler',SAMPLERS.map(x=>x.name),st.sampler,i=>set({sampler:i}))
    const row=el('div',box,'kit-row')
    button(row,'New noise',()=>set({seed:st.seed+1}))
    button(row,'Play the walk',()=>{const i=lessons.findIndex(l=>l.title==='Walk the noise home');if(current===i)return;set({dfMode:'reverse',cursor:0})})
    const out=el('pre',box,'kit-out'),plot=el('div',box)
    syncs.push(()=>{
      s.selectedIndex=st.sampler
      const d=scene.df!,tot=d.cnt.reduce((a,b)=>a+b,0)
      out.textContent=SAMPLERS[st.sampler].name+': '+(d.rev.times.length-1)+' network calls per sample\nmean log p_data = '+f3(d.ll,2)+'\npetal shares: '+d.cnt.map(c=>(c/tot*100).toFixed(0)+'%').join(' ')+
        '\n\nPython, 4,000 samples:\n'+Object.entries(DF.results).map(([k,v])=>k.padEnd(13)+f3(v.ll,2)).join('\n')
      void plot
    })
  }
  function probeKit(box:HTMLElement,syncs:(()=>void)[]){
    head(box,'One training example (Algorithm 18.1)','x from the garden, a step t, a noise draw ε. The network sees only z_t and t.')
    const t=slider(box,'t',st.probeT,1,100,1,x=>set({probeT:x}),x=>String(x))
    const row=el('div',box,'kit-row')
    button(row,'New x and ε',()=>set({probeI:(st.probeI+1)%40}))
    const out=el('pre',box,'kit-out')
    syncs.push(()=>{
      t.value=String(st.probeT);(t.previousElementSibling as HTMLOutputElement).value=String(st.probeT)
      const p=scene.df!.probe,a=ALPHA[p.t]
      const v=(q:V2)=>'('+f3(q[0],2)+', '+f3(q[1],2)+')'
      out.textContent='x  = '+v(p.x)+'      ε = '+v(p.e)+'\nα'+p.t+' = '+f3(a,4)+'   √α = '+f3(Math.sqrt(a))+'   √(1 − α) = '+f3(Math.sqrt(1-a))+
        '\nz_t = √α x + √(1 − α) ε = '+v(p.z)+'\nε̂ = g[z_t, t] = '+v(p.eh)+'\nloss ‖ε̂ − ε‖² = '+f3(p.loss)+'\nimplied clean point x̂ = '+v(p.x0)
    })
  }
  apply(true)
  wire(world)
  refresh()
})
// The marks follow the focus through world.tick, which the shell installs only after setup returns.
sceneRef?.marks.attach()
