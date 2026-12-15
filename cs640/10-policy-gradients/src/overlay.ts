// Projected annotation: tour route and stops, the dune's axes, threads and arrow fan, corridor glyphs,
// the episode tape, lane labels, the Gaussian's reward curve and run, DQN readouts, AlphaGo arrows.
// Geometry, picking and the engine's own labels stay with World; this paints after them on the same canvas.
import * as T from 'three'
import type {World} from '../../../engine/index.ts'
import type {Block,Path,Ref} from '../../../engine/types.ts'
import {paper,type Mode} from '../../../engine/appearance.ts'
import {cell} from '../../../engine/index.ts'
import {DUNE,px,ez,hJ,CORR,cellX,TAPE,VAR,GAU,gx,DQ,LAND,Z1,DIAL,RUST,VERMILION,pOf,runs,lanes,bench,gaussNow,deepq,bias,fmt,sgn,
  P_BEST,J_BEST,Jp,sig,EPISODES,RUNS,A_STAR,reward,CELLS,exact,stats,landY,JG,type State,type Scene} from './scene.ts'
import {Q_STAR} from './model.ts'

type Bridge={
  scene:T.Scene,blocks:Map<string,{mesh:T.InstancedMesh,spec:Block}>,links:Map<string,{spec:Path}>,
  labels:{x:number,y:number,w:number,id:string}[],cam:T.PerspectiveCamera,ctx:CanvasRenderingContext2D,w:number,h:number,
  focus:Set<string>,hover?:Ref,selected?:Ref,paint:()=>void,mode:Mode,stale:boolean
}
export type Stop={name:string,step:number,at:[number,number,number],via?:[number,number,number][]}
const MONO='ui-monospace, "SF Mono", Menlo, monospace'
const SERIF='Charter, "Iowan Old Style", "Palatino Linotype", Georgia, serif'
const UI='-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
type Rect=[number,number,number,number]
type V3=[number,number,number]
export type Look={s:State,scene:Scene,inset:boolean,place:string,named:Set<string>,anim:{replayT:number}}

export function lens(world:World,get:()=>Look,stops:Stop[],go:(step:number)=>void){
  const b=world as unknown as Bridge
  const select=world.onSelect
  world.onSelect=r=>{
    if(r.id.startsWith('tour-'))go(stops[Number(r.id.slice(5))].step)
    else select?.(r)
  }
  const base=Object.getPrototypeOf(b).paint as ()=>void
  b.paint=()=>{
    const L=get()
    // The engine labels only the blocks named for this place (and whatever is hovered); the overlay names the rest.
    const hidden:[Block,string][]=[]
    const active=(b.hover??b.selected)?.id
    for(const {spec} of b.blocks.values())if(!L.named.has(spec.id)&&spec.id!==active&&spec.label){hidden.push([spec,spec.label]);spec.label=''}
    try{base.call(b)}finally{for(const [spec,label] of hidden)spec.label=label}
    const s=L.s,sc=L.scene,{ctx:c,w,h,cam,focus,mode}=b
    const {ink,panel,dim,sky}=paper[mode]
    const rust=mode==='night'?'#D9774A':RUST
    const v=new T.Vector3()
    const xy=(x:number,y:number,z:number):[number,number,number]=>{v.set(x,y,z).project(cam);return [(v.x+1)*w/2,(1-v.y)*h/2,v.z]}
    const ppu=(at:V3)=>{const a=xy(...at),q=xy(at[0]+1,at[1],at[2]);return Math.hypot(q[0]-a[0],q[1]-a[1])}
    c.textBaseline='middle';c.textAlign='center';c.lineCap='round';c.lineJoin='round'
    const placed:Rect[]=b.labels.map(l=>[l.x,l.y-12,l.x+l.w,l.y+12])
    const free=(r:Rect)=>r[0]>2&&r[2]<w-2&&r[1]>2&&r[3]<h-2&&!placed.some(q=>r[0]<q[2]&&r[2]>q[0]&&r[1]<q[3]&&r[3]>q[1])
    const overview=!focus.size
    const on=(zone:string)=>overview||(sc.groups[zone]??[]).some(id=>focus.has(id))
    const near=(zone:string)=>!overview&&on(zone)
    function chip(x:number,y:number,text:string,o:{font?:string,color?:string,bg?:string,border?:string,force?:boolean,pad?:number,align?:'left'|'center'|'right',id?:string}={}){
      c.font=o.font??'600 13px '+MONO
      const tw=c.measureText(text).width,pad=o.pad??6,hh=11
      const x0=o.align==='left'?x:o.align==='right'?x-tw-2*pad:x-tw/2-pad
      const r:Rect=[x0,y-hh,x0+tw+2*pad,y+hh]
      if(!o.force&&!free(r))return false
      placed.push(r)
      c.fillStyle=o.bg??panel;c.beginPath();c.roundRect(r[0],r[1],r[2]-r[0],r[3]-r[1],3);c.fill()
      if(o.border!=='none'){c.strokeStyle=o.border??ink+'40';c.lineWidth=1;c.stroke()}
      c.fillStyle=o.color??ink;c.textAlign='center';c.fillText(text,(r[0]+r[2])/2,y+.5)
      if(o.id)b.labels.push({x:r[0],y,w:r[2]-r[0],id:o.id})
      return true
    }
    function text(x:number,y:number,t:string,font:string,color:string,o:{halo?:boolean,force?:boolean,align?:CanvasTextAlign}={}){
      c.font=font;c.textAlign=o.align??'center'
      const tw=c.measureText(t).width,x0=o.align==='left'?x:o.align==='right'?x-tw:x-tw/2
      const r:Rect=[x0-2,y-8,x0+tw+2,y+8]
      if(!o.force&&!free(r)){c.textAlign='center';return false}
      placed.push(r)
      if(o.halo!==false){c.strokeStyle=panel;c.lineWidth=4;c.strokeText(t,x,y)}
      c.fillStyle=color;c.fillText(t,x,y);c.textAlign='center'
      return true
    }
    function line(a:V3,bb:V3,color:string,width:number,dash:number[]=[]){
      const [x0,y0]=xy(...a),[x1,y1]=xy(...bb)
      c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.setLineDash(dash);c.strokeStyle=color;c.lineWidth=width;c.stroke();c.setLineDash([])
    }
    function poly(pts:V3[],color:string,width:number,dash:number[]=[],fill?:string){
      c.beginPath();pts.forEach((q,i)=>{const [u,vv]=xy(...q);if(i)c.lineTo(u,vv);else c.moveTo(u,vv)})
      if(fill){c.closePath();c.fillStyle=fill;c.fill()}
      c.setLineDash(dash);c.strokeStyle=color;c.lineWidth=width;c.stroke();c.setLineDash([])
    }
    function arrowHead(x:number,y:number,ang:number,size:number,color:string){
      c.save();c.translate(x,y);c.rotate(ang);c.fillStyle=color
      c.beginPath();c.moveTo(size,0);c.lineTo(-size,-size*.62);c.lineTo(-size*.5,0);c.lineTo(-size,size*.62);c.closePath();c.fill();c.restore()
    }
    function arrow3(a:V3,bb:V3,color:string,width:number,head=6){
      const [x0,y0]=xy(...a),[x1,y1]=xy(...bb)
      const L=Math.hypot(x1-x0,y1-y0);if(L<2)return
      const ang=Math.atan2(y1-y0,x1-x0)
      c.beginPath();c.moveTo(x0,y0);c.lineTo(x1-Math.cos(ang)*head*.6,y1-Math.sin(ang)*head*.6);c.strokeStyle=color;c.lineWidth=width;c.stroke()
      arrowHead(x1,y1,ang,head,color)
    }
    function disc(at:V3,r:number,fill:string,stroke?:string,width=1.5){
      const [x,y]=xy(...at);c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill()
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
    }
    function key(rows:{sw?:string,dash?:boolean,color?:string,text:string}[]){
      c.font='600 13px '+UI
      const wd=Math.max(...rows.map(r=>c.measureText(r.text).width+(r.sw?22:0)))+20,ht=rows.length*21+12
      const x0=w-wd-12,y0=12
      c.fillStyle=panel+'ee';c.strokeStyle=ink+'30';c.lineWidth=1;c.beginPath();c.roundRect(x0,y0,wd,ht,4);c.fill();c.stroke()
      placed.push([x0,y0,x0+wd,y0+ht])
      c.textAlign='left'
      rows.forEach((r,i)=>{
        const y=y0+16+i*21;let x=x0+10
        if(r.sw&&r.dash){c.strokeStyle=r.sw;c.lineWidth=2;c.setLineDash([4,3]);c.beginPath();c.moveTo(x,y);c.lineTo(x+14,y);c.stroke();c.setLineDash([]);x+=22}
        else if(r.sw){c.fillStyle=r.sw;c.fillRect(x,y-5,14,10);x+=22}
        c.fillStyle=r.color??ink;c.fillText(r.text,x,y+.5)
      })
      c.textAlign='center'
    }
    const p=pOf(s)
    // ============================================================ tour route and stops (whole table)
    if(overview){
      const legs:V3[][]=stops.slice(1).map((st,i)=>[stops[i].at,...(st.via??[]),st.at])
      for(const leg of legs){
        const pts=leg.map(q=>xy(...q))
        c.beginPath();pts.forEach(([u,vv],i)=>i?c.lineTo(u,vv):c.moveTo(u,vv))
        c.strokeStyle=sky+'d0';c.lineWidth=5;c.stroke()
        c.setLineDash([4,5]);c.strokeStyle=rust;c.lineWidth=2;c.stroke();c.setLineDash([])
        let best=0,k=1
        for(let i=1;i<pts.length;i++){const d=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);if(d>best){best=d;k=i}}
        const [x0,y0]=pts[k-1],[x1,y1]=pts[k]
        arrowHead((x0+x1)/2,(y0+y1)/2,Math.atan2(y1-y0,x1-x0),6,rust)
      }
      const fs=w>900?19:16
      stops.forEach((st,i)=>{
        const [x,y]=xy(...st.at)
        c.font='600 '+fs+'px '+SERIF
        const tw=c.measureText(st.name).width+44
        const r:Rect=[x-tw/2,y-15,x+tw/2,y+15]
        placed.push(r)
        const active=(b.hover??b.selected)?.id==='tour-'+i
        c.fillStyle=panel;c.strokeStyle=active?rust:ink+'40';c.lineWidth=active?2:1
        c.beginPath();c.roundRect(r[0],r[1],tw,30,15);c.fill();c.stroke()
        c.fillStyle=rust;c.beginPath();c.arc(r[0]+15,y,11,0,Math.PI*2);c.fill()
        c.fillStyle=panel;c.font='700 13px '+UI;c.fillText(String(i+1),r[0]+15,y+.5)
        c.fillStyle=ink;c.font='600 '+fs+'px '+SERIF;c.fillText(st.name,x+11,y+1)
        b.labels.push({x:r[0],y,w:tw,id:'tour-'+i})
      })
    }
    // ============================================================ the dune
    if(on('dune')){
      const zf=DUNE.zf+.35,sel=(focus.has('dune')&&!overview)
      // crest: the best stochastic policy, along the whole episode axis
      const yc=hJ(J_BEST)+.08
      line([px(P_BEST),yc,zf],[px(P_BEST),yc,DUNE.zb],rust,1.6,[6,4])
      // threads: every learning run of the chosen method, up to the episodes shown
      const R=runs(s.method),n=Math.max(0,Math.min(EPISODES,s.shown))
      if(n>1){
        const stepE=overview?20:10
        c.lineWidth=1;c.strokeStyle=rust+(overview?'38':'40')
        for(let k=0;k<RUNS;k++){
          c.beginPath()
          for(let e=0;e<n;e+=stepE){
            const u=R.us[k*EPISODES+e],q=sig(u),J=Jp(q)
            const [x,y]=xy(px(q),hJ(J)+.06,ez(e))
            if(e)c.lineTo(x,y);else c.moveTo(x,y)
          }
          c.stroke()
        }
        // the dots where each run is now
        const last=Math.min(n,EPISODES)-1
        for(let k=0;k<RUNS;k++){
          const q=sig(R.us[k*EPISODES+last]),J=Jp(q)
          const [x,y]=xy(px(q),hJ(J)+.06,ez(last))
          c.beginPath();c.arc(x,y,J<DUNE.floor?2.4:1.8,0,Math.PI*2);c.fillStyle=J<DUNE.floor?VERMILION:rust;c.fill()
        }
        // the learning curve on the right end face: mean J over the runs (the book's figure)
        const xe=DUNE.x1+.5
        if(L.place==='duneSide')poly(Array.from({length:Math.ceil(n/5)},(_,i)=>[xe,hJ(R.curve[Math.min(n-1,i*5)]),ez(Math.min(n-1,i*5))] as V3),rust,3)
      }
      // the end-face frame: v*(s0) and the floor
      const xe=DUNE.x1+.5,side=L.place==='duneSide'
      if(side)line([xe,yc,DUNE.zf],[xe,yc,DUNE.zb],ink+'90',1.2,[5,4])
      if((sel&&!side)||overview){
        // the policy point on the front edge
        const yp=hJ(Jp(p))+.12
        line([px(p),0,zf],[px(p),yp,zf],ink+'70',1,[2,3])
        disc([px(p),yp,zf],6,panel,ink,2)
        disc([px(p),yp,zf],2.5,ink)
      }
      if(sel){
        // axes: probability of right along the front, J up the left end, episodes along the right end
        if(!side)for(const q of [0,.25,.5,.75,1]){
          const [x,y]=xy(px(q),0,DUNE.zf+1.2)
          text(x,y,q===0?'0':q===1?'1':String(q),'500 13px '+MONO,dim,{force:true})
        }
        if(!side){ const [x,y]=xy(px(.5),0,DUNE.zf+2.6);text(x,y,'probability of right →','600 13px '+UI,ink) }
        const jx=side?xe:DUNE.x0-.4,jz=side?DUNE.zf+.6:DUNE.zf
        for(const J of [-100,-80,-60,-40,-20]){
          const [x,y]=xy(jx,hJ(J),jz)
          c.strokeStyle=ink+'80';c.lineWidth=1;c.beginPath();c.moveTo(x-4,y);c.lineTo(x+3,y);c.stroke()
          text(x-8,y,String(J),'500 13px '+MONO,dim,{align:'right',halo:true})
        }
        { const [x,y]=xy(jx,hJ(-10)+1.3,jz);text(x-4,y,side?'expected return J ↑':'J(θ) ↑','600 13px '+UI,ink,{align:'right'}) }
        if(side){const [x,y]=xy(xe,yc+.6,ez(500));chip(x,y-10,'v*(s₀) = −11.66, the best this policy class allows',{font:'600 13px '+MONO})}
        for(const e of [0,250,500,750,1000]){
          const [x,y]=xy(DUNE.x1+1.1,0,ez(e))
          text(x+4,y,String(e),'500 13px '+MONO,dim,{align:'left'})
        }
        { const [x,y]=xy(DUNE.x1+1.2,0,ez(1080));text(x+4,y,'episodes ↗','600 13px '+UI,ink,{align:'left'}) }
        // the two ε-greedy policies and the best stochastic one
        if(!side)for(const [q,lab] of [[.05,'ε-greedy left · −82.1'],[.95,'ε-greedy right · −44.2']] as const){
          const y=hJ(Jp(q))
          line([px(q),y,zf],[px(q),y+2.2,zf],ink+'90',1)
          const [x,yy]=xy(px(q),y+2.5,zf);chip(x,yy,lab,{font:'600 13px '+MONO})
        }
        if(!side){ const [x,y]=xy(px(P_BEST),yc+1.4,zf);chip(x,y,'best p = 0.586 · J = −11.66',{color:rust,border:rust,font:'600 13px '+MONO}) }
        const [x,y]=xy(px(p),hJ(Jp(p))+.12,zf)
        if(!side)chip(x+(p<.5?14:-14),y+24,'π now: Pr(right) = '+fmt(p,3)+' · J = '+fmt(Jp(p)),{align:p<.5?'left':'right',color:ink,font:'700 13px '+MONO})
        // the arrow fan: single-episode gradient estimates at the policy point (along the probability axis)
        if(s.fan&&!side){
          // single-episode gradient estimates: 30 arrows stacked above the policy point, on the front face
          const Ls=lanes(s),est=Ls.lanes[0],g=Ls.g,sd=Ls.st[0].sd
          const scale=7/Math.max(1e-9,Math.abs(g),sd),cap=(v:number)=>Math.max(-9,Math.min(9,v*scale))
          const y0=hJ(Jp(p))+1.4,zf2=DUNE.zf+.5
          let down=0
          for(let i=0;i<30;i++){
            const y=y0+i*.2;if(est[i]*g<0)down++
            arrow3([px(p),y,zf2],[px(p)+cap(est[i]),y,zf2],est[i]*g<0?VERMILION+'c0':ink+'90',1.1,4)
          }
          const ym=y0+30*.2+.5
          arrow3([px(p),ym,zf2],[px(p)+cap(Ls.st[0].mean),ym,zf2],rust,3.2,9)
          const [ax,ay]=xy(px(p)+cap(Ls.st[0].mean),ym,zf2)
          chip(ax+12,ay,'mean of 2000 episodes = '+fmt(Ls.st[0].mean,1)+' · true slope '+fmt(g,1),{align:'left',color:rust,border:rust,font:'600 13px '+MONO,force:true})
          const [bx,by]=xy(px(p)+9,y0+3,zf2)
          chip(bx+10,by,down+' of 30 point downhill',{align:'left',color:VERMILION,border:'none',font:'600 13px '+MONO})
          line([px(p),y0-.3,zf2],[px(p),ym+.3,zf2],ink+'60',1)
        }
        const name={r13:'REINFORCE α = 2⁻¹³',r12:'REINFORCE α = 2⁻¹²',r14:'REINFORCE α = 2⁻¹⁴',base:'with baseline',ac:'actor–critic',acBlind:'blind critic'}[s.method]
        const Rr=runs(s.method),nn=Math.max(1,Math.min(EPISODES,s.shown))
        key([{sw:rust,text:RUNS+' runs · '+name},{sw:ink+'90',dash:true,text:'v*(s₀) = −11.66, best stochastic policy'},{color:dim,text:'episode '+nn+' · mean J '+fmt(Rr.curve[nn-1])}])
        if(s.method==='acBlind'&&nn>400){const [x2,y2]=xy(px(.99),.3,ez(nn-1));chip(x2-10,y2-18,'fell off the cliff: J below −100',{align:'right',color:VERMILION,border:VERMILION})}
      }
    }
    // ============================================================ corridor and tiers
    if(on('corridor')){
      const ex=exact(p)
      const big=ppu([0,0,CORR.z])
      for(let i=0;i<4;i++){
        const [x,y]=xy(cellX(i),.55,CORR.z+1.1)
        text(x,y,CELLS[i],'700 '+Math.max(13,Math.min(20,big*.9))+'px '+MONO,i===3?panel:ink,{halo:i!==3,force:true})
      }
      if(near('corridor')||near('bench')){
        // where "right" takes you in each cell
        for(let i=0;i<3;i++){
          const to=i===1?i-1:i+1
          const a:V3=[cellX(i)+(to>i?.5:-.5),.55,CORR.z+.4],bb:V3=[cellX(i)+(to>i?1.7:-1.7),.55,CORR.z+.4]
          arrow3(a,bb,i===1?VERMILION:ink+'aa',1.6,5)
        }
        { const [x,y]=xy(cellX(1),.55,CORR.z+2.2);chip(x,y+12,'switched: right moves left',{color:VERMILION,font:'600 13px '+MONO,border:'none',bg:panel+'e6'}) }
        { const [x,y]=xy(cellX(0)-2.4,.55,CORR.z+.4);text(x,y,'right →','600 13px '+UI,ink,{align:'right'}) }
        if(near('corridor')&&big>10){
          const mu=ex.eta.map(e=>e/ex.eta.reduce((a,b2)=>a+b2,0))
          for(let i=0;i<3;i++){
            const hm=.06+4.2*mu[i]
            const [x,y]=xy(cellX(i),CORR.y+hm+.35,CORR.z);text(x,y,fmt(mu[i],2),'700 13px '+MONO,rust)
            const qmax=Math.max(4,...ex.q.flat().map(q=>-q))
            for(const k of [0,1]){
              const hq=.06+3.6*(-ex.q[i][k])/qmax
              const [qx,qy]=xy(cellX(i)+(k?1.25:-1.25),CORR.y+hq+.35,CORR.z)
              text(qx,qy,fmt(ex.q[i][k],1),'500 13px '+MONO,dim)
            }
          }
          const [x,y]=xy(cellX(0)-1.25,0,CORR.z+2.4)
          text(x,y,'q(s,left) · μ(s) · q(s,right)','600 13px '+UI,ink,{align:'left'})
        }
      }
      // the agent replaying the last sampled episode
      if(bench&&L.anim.replayT>=0&&(near('bench')||near('corridor'))){
        const tr=bench.tr,t=Math.min(tr.length,L.anim.replayT),i=Math.floor(t),f=t-i
        const at=(k:number)=>k>=tr.length?(tr.length?tr[tr.length-1].n:0):tr[k].s
        const a=at(i),bb=i<tr.length?tr[i].n:a
        const xa=cellX(a)+(1-f)*0+f*(cellX(bb)-cellX(a))
        const hop=Math.sin(Math.PI*f)*.9
        disc([xa,1.2+hop,CORR.z-1.2],9,panel,ink,2)
        const [ex1,ey1]=xy(xa,1.2+hop,CORR.z-1.2)
        c.fillStyle=ink;c.beginPath();c.arc(ex1-3,ey1-1,1.6,0,7);c.arc(ex1+3,ey1-1,1.6,0,7);c.fill()
        if(i<tr.length){const [x,y]=xy(xa,2.6+hop,CORR.z-1.2);chip(x,y,'t = '+i+(tr[i].a?' · right':' · left'),{font:'600 13px '+MONO,force:true})}
      }
    }
    // ============================================================ the dial and the ε-greedy inset
    if(on('dial')&&!overview){
      const pr=[p,1-p]
      for(let i=0;i<2;i++){
        const cx=DIAL.x+(i?.65:-.65)
        const [x,y]=xy(cx,0,DIAL.z+2.6);text(x,y,i?'left':'right','600 13px '+MONO,i?dim:rust)
        const [x2,y2]=xy(cx,.04+4*pr[i]+.4,DIAL.z+1.6);text(x2,y2,fmt(pr[i],3),'700 13px '+MONO,ink)
        const hv=Math.max(-2.8,Math.min(5,s.theta[i]*.8))
        const [x3,y3]=xy(cx,3+(hv>=0?hv+.4:hv-.4),DIAL.z-1.6);text(x3,y3,'θ'+(i?'L':'R')+' '+fmt(s.theta[i],2),'600 13px '+MONO,ink)
      }
      const [lx,ly]=xy(DIAL.x+1.9,1.6,DIAL.z);text(lx,ly,'softmax','italic 600 13px '+SERIF,rust,{align:'left'})
      if(L.inset){
        // inset: π(right) against the preference gap (softmax) or the value gap (ε-greedy, ε = 0.1)
        const W=260,H=150,x0=14,y0=h-H-14
        c.fillStyle=panel+'f2';c.strokeStyle=ink+'30';c.lineWidth=1;c.beginPath();c.roundRect(x0,y0,W,H,4);c.fill();c.stroke()
        placed.push([x0,y0,x0+W,y0+H])
        const X=(d:number)=>x0+34+(d+4)/8*(W-48),Y=(q:number)=>y0+H-26-q*(H-52)
        c.strokeStyle=ink+'40';c.beginPath();c.moveTo(X(-4),Y(0));c.lineTo(X(4),Y(0));c.moveTo(X(0),Y(0));c.lineTo(X(0),Y(1));c.stroke()
        c.strokeStyle=ink;c.lineWidth=1.5;c.setLineDash([4,3]);c.beginPath();c.moveTo(X(-4),Y(.05));c.lineTo(X(0),Y(.05));c.lineTo(X(0),Y(.95));c.lineTo(X(4),Y(.95));c.stroke();c.setLineDash([])
        c.strokeStyle=rust;c.lineWidth=2.4;c.beginPath();for(let d=-4;d<=4.001;d+=.1){const q=sig(d);if(d===-4)c.moveTo(X(d),Y(q));else c.lineTo(X(d),Y(q))}c.stroke()
        const d=Math.max(-4,Math.min(4,s.theta[0]-s.theta[1]))
        c.beginPath();c.arc(X(d),Y(sig(d)),4.5,0,7);c.fillStyle=rust;c.fill()
        c.textAlign='left';c.font='600 13px '+UI;c.fillStyle=ink;c.fillText('π(right) as the gap grows',x0+10,y0+14)
        c.font='500 13px '+MONO;c.fillStyle=rust;c.fillText('softmax: θR − θL',x0+W-128,Y(.32))
        c.fillStyle=ink;c.fillText('ε-greedy: Q gap',x0+W-120,Y(.84))
        c.fillStyle=dim;c.textAlign='center';c.fillText('−4',X(-4),y0+H-12);c.fillText('0',X(0),y0+H-12);c.fillText('4',X(4),y0+H-12)
        c.textAlign='right';c.fillText('1',X(-4)-6,Y(1));c.fillText('0',X(-4)-6,Y(0));c.textAlign='center'
      }
    }
    // ============================================================ the episode tape
    if(bench&&near('bench')){
      const rows=bench.rows.slice(0,TAPE.n),n=rows.length
      const tape=b.blocks.get('tape')?.spec
      if(tape){
        const cw=ppu([TAPE.x0,0,TAPE.z])*TAPE.cw
        for(let i=0;i<n;i++){
          const {pos}=cell(tape,i)
          const [x,y]=xy(pos.x,.3,pos.z)
          if(cw>=11)text(x,y,rows[i].a?'→':'←','700 13px '+MONO,rows[i].a?panel:ink,{halo:false,force:true})
          if(cw>=24||(cw>=9&&i%5===0)){const [x2,y2]=xy(pos.x,.1,pos.z+.9);text(x2,y2+4,String(rows[i].G),'500 13px '+MONO,dim,{halo:false})}
        }
        const sum=rows.reduce((a,r)=>a+r.inc[0],0)
        const all=bench.rows.reduce((a,r)=>a+r.inc[0],0)
        const [lx,ly]=xy(TAPE.x0,.2,TAPE.z-.9)
        text(lx,ly-6,'episode of '+bench.tr.length+' steps · α = 2⁻'+Math.round(-Math.log2(bench.alpha))+(bench.tr.length>n?' · first '+n+' shown':''),'600 13px '+UI,ink,{align:'left',force:true})
        const [rx,ry]=xy(TAPE.x0,.2,TAPE.z+2.9)
        text(rx,ry+6,'Σ Δθ_R = '+sgn(all,4)+'   θ: ('+fmt(bench.theta[0],3)+', '+fmt(bench.theta[1],3)+') → ('+fmt(bench.after[0],3)+', '+fmt(bench.after[1],3)+')   π(right): '+fmt(sig(bench.theta[0]-bench.theta[1]),4)+' → '+fmt(sig(bench.after[0]-bench.after[1]),4)+(bench.applied?'  ✓ applied':''),'600 13px '+MONO,ink,{align:'left',force:true})
        void sum
      }
    }
    // ============================================================ single-episode estimates
    if(on('variance')){
      const Ls=lanes(s)
      const X=(g:number)=>VAR.x-VAR.w/2+(g-(Ls.g-Ls.R))/(2*Ls.R)*VAR.w
      const names=['REINFORCE','with baseline b',s.blind?'blind critic':'actor–critic']
      if(!overview){
        line([X(Ls.g),0,VAR.z[0]-1],[X(Ls.g),0,VAR.z[2]+1],rust,2,[6,4])
        const [tx,ty]=xy(X(Ls.g),0,VAR.z[2]+1.7);chip(tx,ty+4,'true slope '+fmt(Ls.g,1),{color:rust,border:rust,font:'600 13px '+MONO})
        Ls.st.forEach((st,k)=>{
          const z=VAR.z[k],xm=X(Math.max(Ls.g-Ls.R,Math.min(Ls.g+Ls.R,st.mean)))
          line([xm,0,z-.7],[xm,0,z+.7],ink,2.2)
          const [x,y]=xy(VAR.x-VAR.w/2-.4,0,z)
          text(x,y,names[k],'600 13px '+UI,k===2&&s.blind?VERMILION:ink,{align:'right',force:true})
          text(x,y+17,'mean '+fmt(st.mean,1)+' · sd '+fmt(st.sd,1),'600 13px '+MONO,k===2&&s.blind?VERMILION:dim,{align:'right',force:true})
        })
        const [ax,ay]=xy(VAR.x-VAR.w/2,0,VAR.z[2]+1),[bx,by]=xy(VAR.x+VAR.w/2,0,VAR.z[2]+1)
        text(ax,ay+6,fmt(Ls.g-Ls.R,0),'500 13px '+MONO,dim);text(bx,by+6,fmt(Ls.g+Ls.R,0),'500 13px '+MONO,dim)
        const [hx,hy]=xy(VAR.x,0,VAR.z[2]+1)
        text(hx,hy+44,'2000 single-episode estimates of dJ/du at Pr(right) = '+fmt(p,3)+(s.b!==null?' · b = '+fmt(s.b,1):' · b = v_π(S) = '+fmt(Ls.b,1)),'600 13px '+UI,ink,{force:true})
      }
    }
    // ============================================================ the Gaussian policy
    if(on('gauss')&&!overview){
      const G=gaussNow(s),dmode=s.gmode==='direct'
      // reward curve and target
      const pts:V3[]=[];for(let a=GAU.a0;a<=GAU.a1+1e-9;a+=.05)pts.push([gx(a),3*reward(a),GAU.bellZ+.5])
      poly(pts,ink+'b0',1.6,[5,4])
      { const [x,y]=xy(gx(A_STAR),3.4,GAU.bellZ+.5);chip(x,y-6,'reward r(a), peak at a = 1.5',{font:'600 13px '+MONO}) }
      for(const a of [-3,-2,-1,0,1,2,3,4]){const [x,y]=xy(gx(a),0,GAU.bellZ+1.1);text(x,y,String(a),'500 13px '+MONO,dim,{force:true})}
      { const [x,y]=xy(gx(GAU.a1)+.6,0,GAU.bellZ+1.1);text(x,y,'action a','600 13px '+UI,ink,{align:'left'}) }
      // samples taken so far in the run
      if(G.k>0){
        for(let i=Math.max(0,G.k-40);i<G.k;i++){const q=G.path[i];if(!q.ok||q.a<GAU.a0||q.a>GAU.a1)continue;disc([gx(q.a),.05,GAU.bellZ-.6],2.6,ink+'90')}
      }
      // landscape axes and the run's path over it
      const LX=(mu:number)=>GAU.land[0]-GAU.lw/2+(mu-LAND.mu[0])/(LAND.mu[1]-LAND.mu[0])*GAU.lw
      const zr=dmode?LAND.sd:LAND.ts
      const LZ=(t:number)=>GAU.land[2]-GAU.ld/2+(t-zr[0])/(zr[1]-zr[0])*GAU.ld
      for(const mu of [-2,0,2,4]){const [x,y]=xy(LX(mu),0,GAU.land[2]+GAU.ld/2+.7);text(x,y,String(mu),'500 13px '+MONO,dim)}
      { const [x,y]=xy(GAU.land[0]+GAU.lw/2+.6,0,GAU.land[2]+GAU.ld/2+.7);text(x,y,dmode?'μ':'θ_μ = μ','600 13px '+UI,ink,{align:'left'}) }
      for(const t of dmode?[0,1,2]:[-3,-2,-1,0,1]){const [x,y]=xy(GAU.land[0]-GAU.lw/2-.5,0,LZ(t));text(x,y,String(t),'500 13px '+MONO,dim,{align:'right'})}
      { const [x,y]=xy(GAU.land[0]-GAU.lw/2-.6,0,GAU.land[2]-GAU.ld/2-.8);text(x,y,dmode?'σ, narrow at the back':'θ_σ = ln σ, narrow at the back','600 13px '+UI,ink,{align:'right'}) }
      if(dmode){
        line([GAU.land[0]-GAU.lw/2,.2,LZ(0)],[GAU.land[0]+GAU.lw/2,.2,LZ(0)],VERMILION,2)
        const [x,y]=xy(GAU.land[0],.2,(LZ(0)+GAU.land[2]-GAU.ld/2)/2);chip(x,y,'σ ≤ 0: not a distribution',{color:VERMILION,border:VERMILION})
      }
      const zOf=(q:{ts:number,sigma:number})=>dmode?q.sigma:q.ts
      const hy=(mu:number,sd:number)=>sd>0?landY(JG(mu,sd))+.15:.2
      if(G.k>0){
        const path=G.path.slice(0,G.k+1).filter((_,i)=>i%3===0||i===G.k)
        poly(path.map(q=>[LX(Math.max(LAND.mu[0],Math.min(LAND.mu[1],q.mu))),hy(q.mu,q.sigma),LZ(Math.max(zr[0],Math.min(zr[1],zOf(q))))] as V3),rust,2.4)
      }
      const cz=Math.max(zr[0],Math.min(zr[1],zOf(G)))
      disc([LX(Math.max(LAND.mu[0],Math.min(LAND.mu[1],G.mu))),hy(G.mu,G.sigma),LZ(cz)],6,G.ok?rust:VERMILION,panel,2)
      key([{text:'μ = '+fmt(G.mu,3)+'   σ = '+(G.ok?fmt(G.sigma,3):fmt(G.sigma,3)+' ✗')},{text:G.ok?'J = E[r] = '+fmt((()=>{const s2=.36+G.sigma*G.sigma;return .6/Math.sqrt(s2)*Math.exp(-((G.mu-A_STAR)**2)/(2*s2))})(),3):'σ ≤ 0: not a distribution',color:G.ok?ink:VERMILION},
        {color:dim,text:(dmode?'σ = θ_σ directly':'σ = exp(θ_σ)')+(G.k?' · episode '+G.k:'')},{sw:ink+'b0',dash:true,text:'reward r(a)'}])
    }
    // ============================================================ DQN and maximization bias
    if(on('dqn')&&!overview){
      const D=deepq(),k=Math.max(0,Math.min(D.trace.length-1,s.dq)),tr=D.trace[k]
      for(const [id,at] of [['qon',DQ.on],['qtg',DQ.tg]] as const){
        const spec=b.blocks.get(id)?.spec;if(!spec)continue
        for(let i=0;i<6;i++){
          const {pos,size}=cell(spec,i),c0=i>>1,a=i%2
          const hq=.05+(-Q_STAR[c0][a])*.9
          line([pos.x-size.x/2-.05,hq,pos.z],[pos.x+size.x/2+.05,hq,pos.z],ink,1.6)
          const [x,y]=xy(pos.x,0,pos.z+1)
          text(x,y,CELLS[c0]+(a?'→':'←'),'600 13px '+MONO,dim,{force:id==='qon'})
          if(id==='qon'){const w2=tr.w[c0][a],[x2,y2]=xy(pos.x,.05+Math.abs(w2)*.9+.45,pos.z);text(x2,y2,fmt(w2,2),'600 13px '+MONO,ink)}
        }
        void at
      }
      // loss sparkline above the replay memory
      const [lx,ly]=xy(DQ.replay[0]-5,0,DQ.replay[2]-4-1)
      const W=200,H=54,x0=lx,y0=ly-H-6
      c.strokeStyle=ink+'40';c.lineWidth=1;c.beginPath();c.moveTo(x0,y0);c.lineTo(x0,y0+H);c.lineTo(x0+W,y0+H);c.stroke()
      const lmax=Math.max(...D.trace.map(t=>t.loss))
      c.strokeStyle=rust;c.lineWidth=2;c.beginPath()
      for(let i=0;i<=k;i++){const X=x0+W*i/(D.trace.length-1),Y=y0+H-H*D.trace[i].loss/lmax;if(i)c.lineTo(X,Y);else c.moveTo(X,Y)}c.stroke()
      for(let j=D.C;j<D.trace.length;j+=D.C){const X=x0+W*j/(D.trace.length-1);c.strokeStyle=ink+(j<=k?'50':'20');c.beginPath();c.moveTo(X,y0+H);c.lineTo(X,y0+H-5);c.stroke()}
      c.textAlign='left';c.font='600 13px '+MONO;c.fillStyle=ink;c.fillText('loss '+fmt(tr.loss,3)+' · update '+k+' / '+(D.trace.length-1),x0,y0-9);c.textAlign='center'
      placed.push([x0,y0-18,x0+W,y0+H])
      key([{sw:rust,text:'minibatch of '+D.batch+' ~ U(D)'},{text:'cell shade = |y − Q(s,a|θ)|'},{text:'bar height = −Q(s,a): steps to G'},{sw:ink,text:'thin line: q*'},{color:dim,text:'target θ⁻ copied every '+D.C+' updates'}])
    }
    if(on('maxbias')&&!overview){
      const B=bias(s),R=3.2,X=(g:number)=>DQ.x-6+(g+R)/(2*R)*12
      line([X(0),0,DQ.mz[0]-.9],[X(0),0,DQ.mz[1]+.9],ink,1.6,[5,4])
      { const [x,y]=xy(X(0),0,DQ.mz[1]+1.6);chip(x,y,'true value 0',{font:'600 13px '+MONO}) }
      ;[B.single,B.double].forEach((raw,j)=>{
        const st=stats(raw),z=DQ.mz[j]
        line([X(st.mean),0,z-.7],[X(st.mean),0,z+.7],j?rust:ink,2.4)
        const [x,y]=xy(DQ.x-6.3,0,z);text(x,y-8,j?'double estimate':'single max','600 13px '+UI,ink,{align:'right',force:true})
        text(x,y+9,'mean '+(st.mean>=0?'+':'')+fmt(st.mean,2),'600 13px '+MONO,j?rust:ink,{align:'right',force:true})
      })
      const [hx,hy]=xy(DQ.x,0,DQ.mz[1]+1.6);text(hx,hy+28,s.K+' actions, all worth 0 · '+s.n+' samples each · 4000 trials','600 13px '+UI,ink,{force:true})
    }
    // ============================================================ AlphaGo and the two early programs
    if(near('alphago')){
      for(const id of ['l-sl','l-roll','l-rl','l-v']){
        const l=b.links.get(id)?.spec;if(!l?.label)continue
        const a=b.blocks.get(l.from.id),bb=b.blocks.get(l.to.id);if(!a||!bb)continue
        const pa=l.from.index!==undefined?cell(a.spec,l.from.index).pos:new T.Vector3(...a.spec.at)
        const pb=l.to.index!==undefined?cell(bb.spec,l.to.index).pos:new T.Vector3(...bb.spec.at)
        const [x,y]=xy((pa.x+pb.x)/2,(pa.y+pb.y)/2+.6,(pa.z+pb.z)/2)
        chip(x,y,l.label,{color:id==='l-rl'?rust:ink,border:id==='l-rl'?rust:undefined,font:'600 13px '+MONO})
      }
    }
    if(near('gammon')){
      const sc2=b.blocks.get('scale')?.spec
      if(sc2)for(let i=0;i<4;i++){const {pos,size}=cell(sc2,i);const [x,y]=xy(pos.x,size.y+.6,pos.z);text(x,y,i%2?'< 30K params':'millions of games','600 13px '+MONO,i%2?dim:rust)}
      const [x3,y3]=xy(Z1.x+3.6,0,Z1.z+14-5.1);text(x3,y3,'TD(λ): weight on past gradients λ^(t−k)','600 13px '+UI,ink)
    }
  }
}
