// The standing architecture: a data floor, a noise deck at height H, three machines between them
// (GAN, autoencoder, diffusion stair), the real garden in front-left and the sample bench front-right.
import type {World,Block,XYZ,Ref} from '../../../engine/index.ts'
import {Marks} from './marks.ts'
import {
  GAN,gen,genLayers,disc,discLayers,type Ckpt,
  VAE,encode,decode,kl,bce,
  T,ALPHA,BETA,epsHat,epsLayers,kernel,reverse,SAMPLERS,cleanGuess,
  logq,sample,counts,meanLog,rng,K,CENTRES,type V2
} from './nets.ts'

export const H=10
export const BACK=-4,FRONT=8
export const FAMILY='#A8425E'
export const tones={
  light:{ink:'#1C1B19',grey:'#8D887E',crimson:'#A8425E',pale:'#D9A3B2',rest:'#FFFFFF',dim:'#6B675F'},
  night:{ink:'#ECE8DF',grey:'#8E8A82',crimson:'#D06A86',pale:'#6B3A48',rest:'#262A30',dim:'#9A968D'}
}
export type Mode='light'|'night'
export const zones:{name:string,at:XYZ,step:string,ids:string[]}[]=[
  {name:'Garden',at:[-15.6,0,FRONT+6.3],step:'Points that want to be a shape',ids:['gdDens','gdData','gdK']},
  {name:'Adversarial pair',at:[-17,H+1.4,BACK],step:'A forger and a detective',ids:['ganZ','ganX','ganG1','ganG2','ganD1','ganD2','ganDo','ganSect']},
  {name:'Autoencoder',at:[0,H+1.4,BACK],step:'Squeeze through a bottleneck',ids:['aeIn','aeE1','aeE2','aeMap','aeD1','aeD2','aeOut']},
  {name:'Diffusion stair',at:[25,0,BACK+7.4],step:'Destroy on purpose, learn to undo',ids:['df0','df20','df40','df60','df80','df100','dfSig','dfWall']},
  {name:'Sample bench',at:[15,0,12.3],step:'Four ways across',ids:['bnGan','bnDf','bnGanS','bnDfS']}
]

// ------------------------------------------------------------------ geometry helpers
/** Linear mix of two hex colours: white-matte things carrying a value in the family hue. */
export const mix=(a:string,b:string,t:number)=>{
  const p=(h:string,i:number)=>parseInt(h.slice(1+2*i,3+2*i),16),k=Math.max(0,Math.min(1,t))
  return '#'+[0,1,2].map(i=>Math.round(p(a,i)+(p(b,i)-p(a,i))*k).toString(16).padStart(2,'0')).join('')
}
const flat=(c:XYZ,s:number,lift:number)=>(u:number,v:number):XYZ=>[c[0]+u*s,c[1]+lift,c[2]-v*s]
const push=(a:number[],p:XYZ)=>{a.push(p[0],p[1],p[2])}
const grid=(n:number,lo:number,hi:number)=>(j:number)=>lo+(j+.5)*(hi-lo)/n
const f3=(v:number,d=3)=>(Math.abs(v)<5e-4&&d>=3?0:v).toFixed(d)
const fx=(p:V2)=>'('+f3(p[0],2)+', '+f3(p[1],2)+')'

// Layout
export const GD={dens:[-19.2,0,FRONT] as XYZ,data:[-12,0,FRONT] as XYZ,k:[-15.6,0,FRONT+4.6] as XYZ,size:6}
export const GN={deck:[-17,H,BACK] as XYZ,plate:[-17,0,BACK] as XYZ,size:7,deckSize:6.4}
export const AE={inp:[-6.4,0,BACK] as XYZ,e1:[-6.0,3.5,BACK] as XYZ,e2:[-5.0,6.8,BACK] as XYZ,map:[0,H,BACK] as XYZ,
  d1:[5.0,6.8,BACK] as XYZ,d2:[6.0,3.5,BACK] as XYZ,out:[6.4,0,BACK] as XYZ,mapSize:8.4,img:4.2}
export const SLICES=[0,20,40,60,80,100]
export const DFX=(t:number)=>11.2+t/T*21.6
export const DFY=(t:number)=>t/T*H
export const DFZ=(t:number)=>BACK-t/T*2.6
export const DFS=6.6
export const sigId=(t:number)=>t===0?'dfSig':'dfSig'+t
export const SIG_IDS=[0,20,40,60,80,100].map(t=>t===0?'dfSig':'dfSig'+t)
export const NETX=38.4
export const RUG={at:[.6,0,FRONT+.6] as XYZ,w:15,d:5.4}
export const BN={gan:[11.6,0,FRONT] as XYZ,df:[18.6,0,FRONT] as XYZ,size:5}
const TILES=11,LAT=2.86 // mosaic covers [-LAT, LAT]² of latent space

export type State={
  skew:boolean
  run:'fair'|'stale'|'detective',ck:number,probe:number
  beta:number,img:number,noisy:boolean,pick:V2|null
  dfMode:'forward'|'reverse'|'both',sampler:number,seed:number,probeT:number,probeI:number
  lens:'none'|'dstar'
  cursor:number
}
export const initial=():State=>({skew:false,run:'fair',ck:18,probe:3,beta:1,img:4,noisy:false,pick:null,dfMode:'both',sampler:0,seed:1,probeT:40,probeI:7,lens:'none',cursor:100})

export type Tints=Record<string,(i:number)=>string|undefined>

export class Scene{
  marks:Marks
  tints:Tints={}
  mode:Mode='light'
  // cached results that the panel reads
  gan:{ck:Ckpt,fake:V2[],z:V2[],cnt:number[],dr:number,df:number,v:number,probeZ:V2,probeX:V2,dprobe:number}|undefined
  vae:{mu:V2,sd:V2,lv:V2,z:V2,rec:number,kl:number,out:Float64Array,inp:number[]}|undefined
  df:{fwd:V2[][],rev:{times:number[],states:V2[][]},ll:number,cnt:number[],probe:{x:V2,e:V2,z:V2,eh:V2,x0:V2,t:number,loss:number}}|undefined
  garden:{x:V2[],k:number[],w:number[]}|undefined
  constructor(private world:World,public st:State){this.marks=new Marks(world)}
  get c(){return tones[this.mode]}

  // ================================================================ zone 1: the garden
  buildGarden(){
    const st=this.st,w=st.skew?[1,1,1,1,.06,.06,.06,.06]:Array(K).fill(1)
    const {x,k}=sample(600,1601,w)
    this.garden={x,k,w}
    const n=36,gx=grid(n,-3,3),vals:number[]=[]
    for(let r=0;r<n;r++)for(let j=0;j<n;j++)vals.push(Math.exp(logq(gx(j),-gx(r),1,w)))
    const peak=Math.max(...vals)
    // outlier threshold: the 1st percentile of the training points' own densities
    const own=x.map(([a,b])=>Math.exp(logq(a,b,1,w))).sort((a,b)=>a-b),thr=own[Math.floor(own.length*.01)]
    const s=GD.size/6
    this.tints.gdDens=i=>mix(this.c.rest,this.c.crimson,.85*Math.pow(vals[i]/peak,.8))
    this.world.block({id:'gdDens',label:'Density p_model(x)',quantity:'custom',color:FAMILY,at:GD.dens,size:[GD.size,GD.size],cols:n,
      values:vals.map(v=>v/peak),height:(_i,v)=>.05+1.9*v,gap:.04,priority:2,
      detail:i=>{
        const u=gx(i%n),v=-gx(Math.floor(i/n)),p=vals[i]
        return {name:'p(x) at '+fx([u,v]),value:p.toFixed(4),
          how:'The garden\'s density: a mixture of eight petal Gaussians'+(st.skew?' with petals 4–7 starved to 6%':' with equal weights')+'. '+
            (p<thr?'Below the 1st-percentile density of the training points ('+thr.toFixed(4)+'): an outlier, the case slide 8 wants flagged.':'Above the outlier line ('+thr.toFixed(4)+'), the 1st percentile of the training points\' own densities.')+
            ' A debiasing sampler would draw a point here with weight ∝ 1/p = '+(1/p).toFixed(1)+'.'}
      }})
    this.world.block({id:'gdData',label:'Samples x ~ p_data',quantity:'rest',color:FAMILY,at:[GD.data[0],GD.data[1],GD.data[2]],size:[GD.size,GD.size],cols:1,values:[0],thickness:.1,priority:2,caption:()=>'',
      detail:()=>({name:'Training samples',value:x.length+' points',how:'Each dot is one observation, drawn by first picking a petal k (the hidden latent variable) and then two Gaussian offsets along and across the petal. '+counts(x).map((c,j)=>'k='+j+': '+c).join(', ')+'.'})})
    const wt=w.reduce((a,b)=>a+b,0)
    this.world.block({id:'gdK',label:'Latent k: which petal',quantity:'custom',color:FAMILY,at:GD.k,size:[5.6,.7],cols:K,values:w.map(v=>v/wt),height:(_i,v)=>.05+v*8,max:.25,priority:1,
      caption:i=>'k'+i,gap:.3,
      detail:i=>({name:'p(k = '+i+')',value:(w[i]/wt).toFixed(3),how:'The latent variable behind every observation: the petal it grew from. Invisible in the data, it is the "underlying truth" of slide 3. Observation = f(k, offsets).'})})
    this.tints.gdK=()=>this.c.rest
    const pos:number[]=[],col:string[]=[]
    const map=flat([GD.data[0],0,GD.data[2]],s,.14)
    for(const p of x){push(pos,map(p[0],p[1]));col.push(this.c.ink)}
    this.marks.dots('gdPts','gdData',pos,col,.045)
    // k-means centres (Lloyd, 12 rounds from the first eight points) mark observation → latent
    const cen=kmeans(x)
    const cpos:number[]=[]
    for(const p of cen)push(cpos,map(p[0],p[1]))
    this.marks.dots('gdKm','gdData',cpos,this.c.crimson,.13)
    return {thr,cen}
  }

  // ================================================================ zone 2: the adversarial pair
  ckpt(){const run=GAN.runs[this.st.run];return run[Math.min(this.st.ck,run.length-1)]}
  buildGan(){
    const st=this.st,c=this.ckpt(),r=rng(4242)
    const z:V2[]=Array.from({length:420},()=>[r.n(),r.n()])
    const fake=z.map(p=>gen(c,p))
    const real=GAN.real.slice(0,420)
    const n=40,gx=grid(n,-3,3),s=GN.size/6
    const D:number[]=[],Dstar:number[]=[]
    // generated density on the same grid, for the optimal discriminator lens (Prop. 1), from 4,000 fresh samples
    const r2=rng(77),many:V2[]=Array.from({length:4000},()=>gen(c,[r2.n(),r2.n()]))
    const hist=new Float64Array(n*n)
    for(const [a,b] of many){const j=Math.floor((a+3)/6*n),rr=Math.floor((3-b)/6*n);if(j>=0&&j<n&&rr>=0&&rr<n)hist[rr*n+j]++}
    const cellA=(6/n)**2
    for(let rr=0;rr<n;rr++)for(let j=0;j<n;j++){
      const u=gx(j),v=-gx(rr)
      D.push(disc(c,[u,v])-.5)
      // smooth the histogram a little: 3×3 box
      let h=0,m=0
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const R=rr+a,J=j+b;if(R>=0&&R<n&&J>=0&&J<n){h+=hist[R*n+J];m++}}
      const pg=h/m/4000/cellA,pd=Math.exp(logq(u,v))
      Dstar.push(pd+pg<1e-9?0:pd/(pd+pg)-.5)
    }
    const lens=st.lens==='dstar'
    const vals=lens?Dstar:D
    this.world.block({id:'ganX',label:lens?'D*(x) − ½, the optimal detective':'D(x) − ½ on the data floor',quantity:'signed',max:.5,color:FAMILY,at:GN.plate,size:[GN.size,GN.size],cols:n,values:vals,thickness:.08,gap:.02,priority:2,
      detail:i=>{
        const u=gx(i%n),v=-gx(Math.floor(i/n))
        return {name:(lens?'D*':'D')+fx([u,v]),value:(vals[i]+.5).toFixed(3),
          how:lens?'Optimal detective for this generator (Goodfellow Prop. 1): p_data / (p_data + p_g) = '+Math.exp(logq(u,v)).toFixed(3)+' / ('+Math.exp(logq(u,v)).toFixed(3)+' + p_g). p_g estimated from 4,000 samples. Learned D here: '+(D[i]+.5).toFixed(3)+'.'
            :'The detective\'s probability that a point here is real, at iteration '+c.it+' ('+st.run+' run). Red: "real", blue: "fake", paper: undecided (½). The optimal D* here is '+(Dstar[i]+.5).toFixed(3)+'.',
          inputs:[{id:'ganD1'},{id:'ganD2'}] as Ref[]}
      }})
    this.world.block({id:'ganZ',label:'Noise deck z ~ N(0, I)',quantity:'rest',color:FAMILY,at:GN.deck,size:[GN.deckSize,GN.deckSize],cols:1,values:[0],thickness:.1,priority:2,caption:()=>'',
      detail:()=>({name:'Latent noise',value:'420 draws',how:'The generator\'s input: two independent standard normal numbers per sample. Nothing about petals is in here; the generator must create the shape.'})})
    // network columns for the probe
    const pz=z[st.probe],px=gen(c,pz),gl=genLayers(c,pz),dl=discLayers(c,px)
    const dprobe=1/(1+Math.exp(-dl[3][0]))
    const gx0=GN.plate[0]-5.6,dx0=GN.plate[0]+5.6
    const layer=(id:string,label:string,at:XYZ,vals:ArrayLike<number>,how:string,inputs:string)=>this.world.block({id,label,quantity:'signed',max:4,color:FAMILY,at,size:[2.4,1.8],cols:8,values:Array.from(vals),thickness:.22,priority:-1,
      detail:i=>({name:label+' unit '+i,value:f3(vals[i]),how,inputs:[{id:inputs}]})})
    layer('ganG1','G layer 1',[gx0,7.2,BACK],gl[1],'Leaky-ReLU of W₁z + b₁ for the yellow-ringed noise draw z = '+fx(pz)+'.','ganZ')
    layer('ganG2','G layer 2',[gx0,4.2,BACK],gl[2],'Leaky-ReLU of W₂h₁ + b₂; a final linear layer turns these 48 numbers into the point G(z) = '+fx(px)+'.','ganG1')
    layer('ganD1','D layer 1',[dx0,2.2,BACK],dl[1],'The detective\'s first layer for the point G(z) = '+fx(px)+'.','ganX')
    layer('ganD2','D layer 2',[dx0,5.2,BACK],dl[2],'Second layer; a linear read-out and a sigmoid give D = '+dprobe.toFixed(3)+'.','ganD1')
    this.world.block({id:'ganDo',label:'D(G(z))',quantity:'custom',color:FAMILY,at:[dx0,7.6,BACK],size:[.6,.6],cols:1,values:[dprobe],height:(_i,v)=>.1+2.2*v,priority:1,
      caption:()=>dprobe.toFixed(2),
      detail:()=>({name:'D(G(z))',value:dprobe.toFixed(3),how:'Probability the detective gives the ringed fake. The generator\'s gradient is |∂/∂s log(1 − D)| = D = '+dprobe.toFixed(3)+' for the minimax loss and |∂/∂s log D| = 1 − D = '+(1-dprobe).toFixed(3)+' for the non-saturating loss (s = D\'s logit).',inputs:[{id:'ganD2'}]})})
    // sector bars: real share vs generated share per petal
    const cnt=counts(fake),cr=counts(real)
    const share=[...cr.map(v=>v/real.length),...cnt.map(v=>v/fake.length)]
    this.world.block({id:'ganSect',label:'Petal shares · real / generated',quantity:'custom',color:FAMILY,at:[GN.plate[0],0,GN.plate[2]+GN.size/2+1.3],size:[5.6,1.1],cols:8,values:share,height:(_i,v)=>.04+v*3.2,gap:.35,priority:1,
      caption:(i,v)=>(v*100).toFixed(0)+'%',
      detail:i=>({name:(i<8?'Real':'Generated')+' share in petal '+(i%8),value:(share[i]*100).toFixed(1)+'%',how:i<8?'Fraction of 420 real points nearest petal '+(i%8)+'.':'Fraction of 420 generated points nearest petal '+(i%8)+'. Equal shares mean every petal is covered; one tall bar is mode collapse.'})})
    this.tints.ganSect=i=>i<8?this.c.rest:this.c.crimson
    this.tints.ganDo=()=>this.c.crimson
    // points and threads
    const S=flat(GN.plate,s,.1),Z=flat(GN.deck,GN.deckSize/6,.1)
    const rp:number[]=[],fp:number[]=[],zp:number[]=[],th:number[]=[]
    for(const p of real)push(rp,S(p[0],p[1]))
    for(const p of fake)push(fp,S(Math.max(-3.3,Math.min(3.3,p[0])),Math.max(-3.3,Math.min(3.3,p[1]))))
    for(const p of z)push(zp,Z(p[0],p[1]))
    for(let i=0;i<48;i++){const a=Z(z[i][0],z[i][1]),b=S(Math.max(-3.3,Math.min(3.3,fake[i][0])),Math.max(-3.3,Math.min(3.3,fake[i][1])));push(th,a);push(th,b)}
    this.marks.dots('ganReal','ganX',rp,this.c.ink,.042)
    this.marks.dots('ganFake','ganX',fp,this.c.crimson,.05)
    this.marks.dots('ganZp','ganZ',zp,this.c.grey,.045)
    this.marks.lines('ganThreads','ganX',th,this.c.crimson,.22)
    const ring:number[]=[];push(ring,Z(pz[0],pz[1]));push(ring,S(px[0],px[1]))
    this.marks.dots('ganProbe','ganX',ring,'#FFB800',.11)
    // V(D, G) on these samples
    let v=0
    for(const p of real)v+=Math.log(disc(c,p)+1e-12)/real.length
    let dfm=0
    for(const p of fake){const d=disc(c,p);v+=Math.log(1-d+1e-12)/fake.length;dfm+=d/fake.length}
    const dr=real.reduce((a,p)=>a+disc(c,p),0)/real.length
    this.gan={ck:c,fake,z,cnt,dr,df:dfm,v,probeZ:pz,probeX:px,dprobe}
  }

  // ================================================================ zone 3: autoencoder and VAE
  buildVae(){
    const st=this.st,m=VAE.models[st.beta],S=VAE.size
    const clean=VAE.test[st.img]
    const r=rng(900+st.img)
    const inp=st.noisy?clean.map(v=>Math.min(1,Math.max(0,v+.35*r.n()))):clean.slice()
    const e=encode(m,inp)
    const z:V2=st.pick??e.mu
    const d=decode(m,z)
    const generating=!!st.pick
    this.vae={mu:e.mu,sd:e.sd,lv:e.logvar,z,rec:bce(clean,d.img),kl:kl(e.mu,e.logvar),out:d.img,inp}
    const img=(id:string,label:string,at:XYZ,vals:ArrayLike<number>,how:(i:number)=>string,inputs?:string)=>this.world.block({id,label,quantity:'share',color:FAMILY,at,size:[AE.img,AE.img],cols:S,values:Array.from(vals),thickness:.12,gap:.06,priority:2,
      detail:i=>({name:'pixel ('+Math.floor(i/S)+', '+i%S+')',value:f3(vals[i]),how:how(i),inputs:inputs?[{id:inputs}]:undefined})})
    img('aeIn',generating?'Input (unused while you pick z)':st.noisy?'Noisy input x̃':'Input picture x',AE.inp,inp,()=>'One of 144 pixels of a 12 × 12 petal picture'+(st.noisy?', with Gaussian noise (sd 0.35) added: the denoising set-up of slide 16':'')+'.')
    img('aeOut','Reconstruction x̂',AE.out,d.img,i=>'Decoder output (a sigmoid) for z = '+fx(z)+'. The clean picture has '+f3(clean[i])+' here.','aeD2')
    const layer=(id:string,label:string,at:XYZ,vals:ArrayLike<number>,cols:number,size:[number,number],inputs:string,how:string)=>this.world.block({id,label,quantity:'signed',max:6,color:FAMILY,at,size,cols,values:Array.from(vals),thickness:.2,priority:-1,
      detail:i=>({name:label+' unit '+i,value:f3(vals[i]),how,inputs:[{id:inputs}]})})
    layer('aeE1','Encoder layer 1 (64)',AE.e1,e.layers[1],8,[3,3],'aeIn','ReLU(W₁x + b₁): 144 pixels squeezed to 64 numbers.')
    layer('aeE2','Encoder layer 2 (32)',AE.e2,e.layers[2],8,[3,1.5],'aeE1','ReLU(W₂h₁ + b₂). A linear read-out gives the code: mean μ = '+fx(e.mu)+(st.beta>0?' and spread σ = '+fx(e.sd):'')+'.')
    layer('aeD1','Decoder layer 1 (32)',AE.d1,d.layers[1],8,[3,1.5],'aeMap','ReLU(W₁z + b₁) for z = '+fx(z)+'.')
    layer('aeD2','Decoder layer 2 (64)',AE.d2,d.layers[2],8,[3,3],'aeD1','ReLU(W₂h₁ + b₂); a linear layer and a sigmoid make the 144 output pixels.')
    // latent mosaic: decode a grid of codes
    const N=TILES*S,vals=new Array(N*N).fill(0)
    for(let b=0;b<TILES;b++)for(let a=0;a<TILES;a++){
      const zz:V2=[-LAT+(a+.5)*2*LAT/TILES,LAT-(b+.5)*2*LAT/TILES]
      const im=decode(m,zz).img
      for(let py=0;py<S;py++)for(let px=0;px<S;px++)vals[(b*S+py)*N+a*S+px]=im[py*S+px]
    }
    this.world.block({id:'aeMap',label:'Latent space, every code decoded',quantity:'share',color:FAMILY,at:AE.map,size:[AE.mapSize,AE.mapSize],cols:N,values:vals,thickness:.06,gap:0,priority:2,
      version:'map'+st.beta,
      detail:i=>{
        const a=Math.floor((i%N)/S),b=Math.floor(Math.floor(i/N)/S)
        const zz:V2=[-LAT+(a+.5)*2*LAT/TILES,LAT-(b+.5)*2*LAT/TILES]
        return {name:'tile z = '+fx(zz),value:'decoded picture',how:'The decoder\'s picture for this code (β = '+m.beta+' model). Click to make it the probe: the decoder then generates from it with no input at all. Window: [−'+LAT+', '+LAT+']², about ±2.9 prior standard deviations.'}
      }})
    // codes of the test pictures, and the probe with its σ cross
    const ms=AE.mapSize/(2*LAT),M=flat(AE.map,ms,.08)
    const cp:number[]=[];let outside=0
    for(let i=0;i<VAE.test.length;i++){
      const mu=encode(m,VAE.test[i]).mu
      if(Math.abs(mu[0])>LAT||Math.abs(mu[1])>LAT){outside++;continue}
      push(cp,M(mu[0],mu[1]))
    }
    this.marks.dots('aeCodes','aeMap',cp,this.c.grey,.06)
    const pr:number[]=[];push(pr,M(Math.max(-LAT,Math.min(LAT,z[0])),Math.max(-LAT,Math.min(LAT,z[1]))))
    this.marks.dots('aeProbe','aeMap',pr,'#FFB800',.15)
    const cross:number[]=[]
    if(!generating&&st.beta>0){
      const [x0,y0]=e.mu,[sx,sy]=e.sd
      for(let k=0;k<24;k++){const a=k/24*2*Math.PI,b=(k+1)/24*2*Math.PI;push(cross,M(x0+2*sx*Math.cos(a),y0+2*sy*Math.sin(a)));push(cross,M(x0+2*sx*Math.cos(b),y0+2*sy*Math.sin(b)))}
    }
    this.marks.lines('aeSigma','aeMap',cross.length?cross:[0,-50,0,0,-50,0],this.c.crimson,.9)
    return {outside}
  }

  // ================================================================ zone 4: the diffusion stair
  private fwdCache:V2[][]|undefined
  private revCache=new Map<string,{times:number[],states:V2[][]}>()
  forwardRun(){
    if(this.fwdCache)return this.fwdCache
    // 300 real points noised step by step with one fixed noise sequence
    const r=rng(5150),x0=sample(300,808).x
    const fwd:V2[][]=[x0.map(p=>[p[0],p[1]] as V2)]
    for(let t=1;t<=T;t++){
      const b=BETA[t]
      fwd.push(fwd[t-1].map(p=>{const e0=r.n(),e1=r.n();return [Math.sqrt(1-b)*p[0]+Math.sqrt(b)*e0,Math.sqrt(1-b)*p[1]+Math.sqrt(b)*e1] as V2}))
    }
    return this.fwdCache=fwd
  }
  reverseRun(){
    const st=this.st,key=st.seed+':'+st.sampler
    let rev=this.revCache.get(key)
    if(rev)return rev
    // fresh noise z_T, then the chosen sampler; the same z_T for every sampler of one seed
    const rz=rng(st.seed*7919+11),zT:V2[]=Array.from({length:300},()=>[rz.n(),rz.n()])
    const rn=rng(st.seed*104729+3)
    rev=reverse(zT,SAMPLERS[st.sampler],()=>[rn.n(),rn.n()])
    if(this.revCache.size>12)this.revCache.clear()
    this.revCache.set(key,rev)
    return rev
  }
  buildDf(){
    const st=this.st
    const n=26,gx=grid(n,-3,3)
    const sliceAt=(t:number):XYZ=>[DFX(t),DFY(t),DFZ(t)]
    for(const t of SLICES){
      const vals:number[]=[]
      for(let r=0;r<n;r++)for(let j=0;j<n;j++)vals.push(Math.exp(logq(gx(j),-gx(r),ALPHA[t])))
      this.world.block({id:'df'+t,label:t===0?'z₀ = x · the data':t===T?'z₁₀₀ · noise':'z'+sub(t),quantity:'share',max:.6,color:FAMILY,at:sliceAt(t),size:[DFS,DFS],cols:n,values:vals,thickness:.07,gap:.03,priority:t===0||t===T?2:1,
        version:'slice'+t,
        detail:i=>{const u=gx(i%n),v=-gx(Math.floor(i/n));return {name:'q(z'+sub(t)+') at '+fx([u,v]),value:vals[i].toFixed(4),
          how:'Exact marginal of the forward process at step '+t+': every petal Gaussian N(μ, Σ) becomes N(√α μ, αΣ + (1 − α)I) with α'+sub(t)+' = '+ALPHA[t].toFixed(4)+' (UDL eq. 18.10). Signal kept √α = '+Math.sqrt(ALPHA[t]).toFixed(3)+', noise sd √(1 − α) = '+Math.sqrt(1-ALPHA[t]).toFixed(3)+'.'}}})
    }
    // signal and noise gauges standing at each slice's front-right corner: √α (crimson) and √(1 − α) (pale)
    for(const t of SLICES){
      const id=sigId(t),v=[Math.sqrt(ALPHA[t]),Math.sqrt(1-ALPHA[t])]
      this.world.block({id,label:t===0?'signal √α · noise √(1 − α), on every slice':'',quantity:'custom',color:FAMILY,at:[DFX(t)+DFS/2-.9,DFY(t),DFZ(t)+DFS/2+.45],size:[1.2,.5],cols:2,values:v,height:(_i,x)=>.04+x*1.5,gap:.25,priority:t===0?1:-1,
        caption:(_i,x)=>x.toFixed(2),
        detail:i=>({name:(i?'√(1 − α)':'√α')+sub(t),value:v[i].toFixed(4),how:i===0?'How much of the clean point survives in z'+sub(t)+': z = √α x + √(1 − α) ε, with α'+sub(t)+' = Π(1 − β_s) for s ≤ '+t+' = '+ALPHA[t].toFixed(4)+'.':'Standard deviation of the noise mixed in by step '+t+'. The two squares sum to one, so the variance stays 1 when the data has variance 1 (UDL problem 18.1).'})})
      this.tints[id]=i=>i===0?this.c.crimson:this.c.pale
    }
    const fwd=this.forwardRun()
    const rev=this.reverseRun()
    const at=(t:number,p:V2,lift=.09):XYZ=>{const s=DFS/6;return [DFX(t)+p[0]*s,DFY(t)+lift,DFZ(t)-p[1]*s]}
    const fwdOn=st.dfMode!=='reverse',revOn=st.dfMode!=='forward'
    // cursor: how far the animation has run. Forward shows t ≤ cursor, reverse shows t ≥ cursor.
    const cur=st.cursor
    const fShow=(t:number)=>st.dfMode!=='forward'||t<=cur
    const rShow=(t:number)=>st.dfMode!=='reverse'||t>=cur
    const fp:number[]=[],rp:number[]=[]
    const clip=(p:V2):V2=>[Math.max(-3.2,Math.min(3.2,p[0])),Math.max(-3.2,Math.min(3.2,p[1]))]
    for(const t of SLICES)if(fShow(t))for(const p of fwd[t])push(fp,at(t,clip(p)))
    for(const t of SLICES){
      const j=rev.times.indexOf(t)
      if(j<0||!rShow(t))continue
      for(const p of rev.states[j])push(rp,at(t,clip(p),.13))
    }
    const fl:number[]=[],rl:number[]=[]
    for(let i=0;i<40;i++){
      for(let t=0;t<T;t++)if(fShow(t+1)){push(fl,at(t,clip(fwd[t][i]),.1));push(fl,at(t+1,clip(fwd[t+1][i]),.1))}
      for(let j=0;j<rev.times.length-1;j++)if(rShow(rev.times[j+1])){push(rl,at(rev.times[j],clip(rev.states[j][i]),.14));push(rl,at(rev.times[j+1],clip(rev.states[j+1][i]),.14))}
    }
    const none=[0,-80,0],none2=[0,-80,0,0,-80,0]
    this.marks.dots('dfF','df0',fwdOn&&fp.length?fp:none,this.c.ink,.05)
    this.marks.dots('dfR','df0',revOn&&rp.length?rp:none,this.c.crimson,.055)
    this.marks.lines('dfFl','df0',fwdOn&&fl.length?fl:none2,this.c.ink,.5)
    this.marks.lines('dfRl','df0',revOn&&rl.length?rl:none2,this.c.crimson,.75)
    // the moving cloud while an animation runs
    const live:number[]=[]
    if(st.dfMode==='forward'&&cur>0&&cur<T)for(const p of fwd[cur])push(live,at(cur,clip(p),.16))
    if(st.dfMode==='reverse'&&cur>0&&cur<T){
      let j=rev.times.findIndex(t=>t<=cur);if(j<0)j=rev.times.length-1
      const t=rev.times[j]
      for(const p of rev.states[j])push(live,at(t,clip(p),.18))
    }
    this.marks.dots('dfLive','df0',live.length?live:none,st.dfMode==='forward'?this.c.ink:this.c.crimson,.055)
    // the training probe: one clean point, one time, one noise draw (Algorithm 18.1)
    const pr=rng(31+st.probeI),px=sample(40,808).x[st.probeI],pe:V2=[pr.n(),pr.n()],t=st.probeT
    const pz=kernel(px,t,pe),eh=epsHat(pz,t),x0h=cleanGuess(pz,t,eh)
    const loss=(eh[0]-pe[0])**2+(eh[1]-pe[1])**2
    const probe:number[]=[];push(probe,at(t,clip(pz),.2));push(probe,at(0,px,.2))
    this.marks.dots('dfProbe','df0',probe,'#FFB800',.12)
    const s=DFS/6,arrow:number[]=[],arrowHat:number[]=[]
    const tip=(e:V2):V2=>[pz[0]+.7*e[0],pz[1]+.7*e[1]]
    push(arrow,at(t,clip(pz),.2));push(arrow,at(t,clip(tip(pe)),.2))
    push(arrowHat,at(t,clip(pz),.22));push(arrowHat,at(t,clip(tip(eh)),.22))
    push(arrowHat,at(0,clip(x0h),.22));push(arrowHat,at(0,px,.22))
    void s
    this.marks.lines('dfEps','df0',arrow,this.c.ink,1)
    this.marks.lines('dfEpsHat','df0',arrowHat,this.c.crimson,1)
    const final=rev.states.at(-1)!
    this.df={fwd,rev,ll:meanLog(final),cnt:counts(final),probe:{x:px,e:pe,z:pz,eh,x0:x0h,t,loss}}
    // the network that is shared by every step
    const L=epsLayers(pz,t)
    const nx=NETX
    const layer=(id:string,label:string,y:number,vals:ArrayLike<number>,cols:number,size:[number,number],how:string)=>this.world.block({id,label,quantity:'signed',max:3,color:FAMILY,at:[nx,y,BACK+1.2],size,cols,values:Array.from(vals),thickness:.2,priority:-1,
      detail:i=>({name:label+' '+i,value:f3(vals[i]),how})})
    layer('dfIn','Input: z and the time code for t = '+t,1.2,L[0],6,[2.2,1.1],'The network\'s input: the 2 coordinates of z'+sub(t)+' and a 16-number sinusoidal code of t = '+t+'. The same weights serve every t; only this code changes (UDL fig. 18.9).')
    layer('dfH1','Hidden 1 (64)',3.4,L[1],8,[2.2,2.2],'SiLU(W₁[z, emb(t)] + b₁)')
    layer('dfH2','Hidden 2 (64)',5.6,L[2],8,[2.2,2.2],'SiLU(W₂h₁ + b₂)')
    layer('dfH3','Hidden 3 (64)',7.8,L[3],8,[2.2,2.2],'SiLU(W₃h₂ + b₃)')
    this.world.block({id:'dfOut',label:'ε̂ = g[z_t, t]',quantity:'signed',max:3,color:FAMILY,at:[nx,9.7,BACK+1.2],size:[1.4,.7],cols:2,values:[eh[0],eh[1]],thickness:.2,priority:1,
      caption:(_i,v)=>v.toFixed(2),
      detail:i=>({name:'ε̂'+(i?'₂':'₁'),value:f3(eh[i]),how:'Predicted noise. The true draw was ε = '+fx(pe)+'; the loss ‖ε̂ − ε‖² = '+loss.toFixed(3)+'.',inputs:[{id:'dfH3'}]})})
  }
  buildWall(){
    const p=.01,steps=500,cols=50,rows=20,lo=-3.2,hi=3.2
    const r=rng(2020),N=3000
    let xs=sample(N,4242).x.map(q=>q[0])
    const vals=new Array(cols*rows).fill(0)
    const paths:number[][]=Array.from({length:14},(_,i)=>[xs[i*197]])
    for(let s=0;s<=steps;s++){
      if(s>0)xs=xs.map(x=>Math.sqrt(1-p)*x+Math.sqrt(p)*r.n())
      if(s>0)paths.forEach((q,i)=>q.push(xs[i*197]))
      const c=Math.min(cols-1,Math.floor(s/(steps+1)*cols))
      if(Math.floor((s)/(steps+1)*cols)!==Math.floor((s-1)/(steps+1)*cols)||s===0)for(const x of xs){const rr=Math.floor((hi-x)/(hi-lo)*rows);if(rr>=0&&rr<rows)vals[rr*cols+c]+=1/N}
    }
    const W=RUG.w,Hh=RUG.d,cx=RUG.at[0],cy=0,cz=RUG.at[2]
    this.tints.dfWall=i=>mix(this.c.rest,this.c.grey,Math.min(1,vals[i]/.3)*.4)
    this.world.block({id:'dfWall',label:'Slide 20 in one dimension · p = 0.01',quantity:'custom',max:.24,color:FAMILY,at:[cx,cy,cz],size:[W,Hh],cols,values:vals,thickness:.05,gap:.05,priority:1,
      detail:i=>{const c=i%cols,rr=Math.floor(i/cols),x=hi-(rr+.5)*(hi-lo)/rows,s=Math.round((c+.5)/cols*steps)
        return {name:'share of 3,000 paths near X = '+x.toFixed(2)+' at step ≈ '+s,value:vals[i].toFixed(3),
          how:'Each column is the distribution of X_t across 3,000 runs of X_t = √(1 − p) X_{t−1} + √p u_t, p = 0.01, started from the garden\'s x-coordinates. The start is lumpy; by step 500 the column is N(0, 1): (√0.99)^t → 0 and the noise variance 1 − 0.99^t → 1 (slides 21–22).'}}})
    const line:number[]=[]
    for(const q of paths)for(let s=0;s<steps;s++){
      const a:XYZ=[cx-W/2+s/steps*W,.16,cz-Hh/2+(hi-Math.max(lo,Math.min(hi,q[s])))/(hi-lo)*Hh]
      const b:XYZ=[cx-W/2+(s+1)/steps*W,.16,cz-Hh/2+(hi-Math.max(lo,Math.min(hi,q[s+1])))/(hi-lo)*Hh]
      push(line,a);push(line,b)
    }
    this.marks.lines('dfWallL','dfWall',line,this.c.ink,.26)
  }

  // ================================================================ zone 5: the sample bench
  buildBench(){
    const g=this.gan!,d=this.df!
    const real=GAN.real.slice(0,300)
    const fin=d.rev.states.at(-1)!.slice(0,300)
    const mk=(id:string,label:string,at:XYZ,pts:V2[],how:string)=>{
      this.world.block({id,label,quantity:'rest',color:FAMILY,at,size:[BN.size,BN.size],cols:1,values:[0],thickness:.1,priority:2,caption:()=>'',
        detail:()=>({name:label,value:'mean log p_data = '+meanLog(pts).toFixed(2),how:how+' Real data scores '+meanLog(GAN.real).toFixed(2)+' on the same yardstick: the average log density of the true garden at each sample.'})})
      const S=flat(at,BN.size/6,.1),rp:number[]=[],sp:number[]=[]
      for(const p of real)push(rp,S(p[0],p[1]))
      for(const p of pts)push(sp,S(Math.max(-3,Math.min(3,p[0])),Math.max(-3,Math.min(3,p[1]))))
      this.marks.dots(id+'R',id,rp,this.c.grey,.035,.55)
      this.marks.dots(id+'S',id,sp,this.c.crimson,.045)
    }
    mk('bnGan','GAN samples · '+this.st.run+' run, iteration '+g.ck.it,BN.gan,g.fake.slice(0,300),'One forward pass of the generator per sample.')
    mk('bnDf','Diffusion samples · '+SAMPLERS[this.st.sampler].name,BN.df,fin,'Each sample needed '+SAMPLERS[this.st.sampler].steps+' serial network evaluations.')
    const bars=(id:string,label:string,at:XYZ,cnt:number[])=>{
      const tot=cnt.reduce((a,b)=>a+b,0)||1,v=cnt.map(c=>c/tot)
      this.world.block({id,label,quantity:'custom',color:FAMILY,at,size:[4.6,.5],cols:8,values:v,height:(_i,x)=>.04+x*3.2,gap:.35,priority:1,caption:(_i,x)=>(x*100).toFixed(0)+'%',
        detail:i=>({name:'share in petal '+i,value:(v[i]*100).toFixed(1)+'%',how:'Equal coverage would put 12.5% in every petal.'})})
      this.tints[id]=()=>this.c.crimson
    }
    bars('bnGanS','GAN petal shares',[BN.gan[0],0,BN.gan[2]+BN.size/2+.9],g.cnt)
    bars('bnDfS','Diffusion petal shares',[BN.df[0],0,BN.df[2]+BN.size/2+.9],d.cnt)
  }
}
export function wire(world:World){
  const P=(id:string,from:string,to:string,via:XYZ[]=[],flow=true)=>world.path({id,from:{id:from},to:{id:to},via,color:FAMILY,strength:.55,flow,label:'',
    detail:()=>({name:'data flow',value:from+' → '+to,how:'One forward pass carries numbers along this wire.'})})
  const gx=GN.plate[0]-5.6,dx=GN.plate[0]+5.6
  P('w-z-g1','ganZ','ganG1',[[gx+1.2,H-.6,BACK]])
  P('w-g1-g2','ganG1','ganG2')
  P('w-g2-x','ganG2','ganX',[[gx+1.6,1.4,BACK]])
  P('w-x-d1','ganX','ganD1',[[dx-1.6,.9,BACK]])
  P('w-d1-d2','ganD1','ganD2')
  P('w-d2-do','ganD2','ganDo')
  P('w-in-e1','aeIn','aeE1')
  P('w-e1-e2','aeE1','aeE2')
  P('w-e2-map','aeE2','aeMap',[[AE.e2[0]+.9,H-.3,BACK]])
  P('w-map-d1','aeMap','aeD1',[[AE.d1[0]-.9,H-.3,BACK]])
  P('w-ad1-ad2','aeD1','aeD2')
  P('w-d2-out','aeD2','aeOut')
  P('w-df-in','dfIn','dfH1');P('w-df-h1','dfH1','dfH2');P('w-df-h2','dfH2','dfH3');P('w-df-h3','dfH3','dfOut')
}
export const sub=(t:number)=>String(t).split('').map(ch=>'₀₁₂₃₄₅₆₇₈₉'[+ch]).join('')
function kmeans(x:V2[]){
  let c:V2[]=x.slice(0,8).map(p=>[p[0],p[1]])
  // seed with the point farthest from the chosen ones (deterministic k-means++ style)
  c=[x[0]]
  while(c.length<8){let best=x[0],bd=-1;for(const p of x){const d=Math.min(...c.map(q=>(p[0]-q[0])**2+(p[1]-q[1])**2));if(d>bd){bd=d;best=p}}c.push(best)}
  for(let it=0;it<12;it++){
    const s=c.map(()=>[0,0,0])
    for(const p of x){let k=0,bd=Infinity;c.forEach((q,j)=>{const d=(p[0]-q[0])**2+(p[1]-q[1])**2;if(d<bd){bd=d;k=j}});s[k][0]+=p[0];s[k][1]+=p[1];s[k][2]++}
    c=s.map((v,j)=>v[2]?[v[0]/v[2],v[1]/v[2]]:c[j])
  }
  return c
}
export {CENTRES}
