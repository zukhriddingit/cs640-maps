// Local drawing layer. The engine keeps geometry, picking, flights, shadows and the clock;
// this replaces only its 2D label pass (World.paint) and adds per-instance colour overrides.
import * as T from 'three'
import type {World} from '../../../engine/index.ts'
import {cell} from '../../../engine/layout.ts'
import type {Block,Ref} from '../../../engine/types.ts'
import type {Scene} from './scene.ts'
import {LANE,ROAD,GATE,HUE,yr,TOWER,FIRST,LAST,LEAD} from './scene.ts'
import {D} from './model.ts'

type Entry={mesh:T.InstancedMesh,spec:Block,box:T.Box3}
type Bridge={scene:T.Scene,
  blocks:Map<string,Entry>,cam:T.PerspectiveCamera,ctx:CanvasRenderingContext2D,w:number,h:number,span:number,
  focus:Set<string>,labels:{x:number,y:number,w:number,id:string}[],hover?:Ref,selected?:Ref,traced?:Ref,
  mode:'light'|'night',colors:{ink:string,panel:string,sky:string,dim:string,focus:string,rest:string},
  paint:()=>void,style:()=>void,stale:boolean
}
const MONO='ui-monospace, "SF Mono", Menlo, monospace'
const SERIF='Charter, "Iowan Old Style", "Palatino Linotype", Georgia, serif'
const UI='-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'

// Overview markers: chapter number, zone name, anchor on the floor, first step of the chapter.
export const zones:[number,string,[number,number,number]][]=[
  [1,'Is this AI?',[yr(1997),.2,LANE.ai-1.6]],
  [2,'Imitation game',[yr(1951.5),2.2,LANE.test-.8]],
  [3,'Four definitions',[GATE[0],.3,GATE[1]+9.4]],
  [4,'Scorecard',[8,.2,24.2]],
  [5,'Two builders',[yr(1985),0,LANE.know+1.2]],
  [6,'Bitter vs Better',[TOWER.x+TOWER.gap/2,TOWER.h+1,(LANE.search+LANE.know)/2]]
]

export function overlay(world:World,get:()=>Scene,chapterStart:number[],go:(i:number)=>void){
  const b=world as unknown as Bridge
  // Upright cards face +z: give their faces the same light as the tops.
  for(const light of b.scene.children)if(light instanceof T.DirectionalLight){light.position.set(-5,10,6);light.intensity=2.25}
  // Clicking a zone marker starts that chapter.
  const select=world.onSelect
  world.onSelect=r=>{
    if(r.id.startsWith('zone-'))go(chapterStart[Number(r.id.slice(5))])
    else select?.(r)
  }
  // Per-instance colours the quantity ramps cannot express: errors in vermilion, items outside a set greyed.
  const style=b.style.bind(b)
  b.style=()=>{
    style()
    const scene=get(),night=b.mode==='night',col=new T.Color()
    for(const [id,{mesh,spec}] of b.blocks){
      let touched=false
      for(let i=0;i<mesh.count;i++){
        const v=spec.values[i]
        let c:string|undefined
        if(id.startsWith('lane'))c=night?'#7F8DA3':HUE
        if(id==='grid-lines')c=night?'#2B3038':'#DCD5C8'
        if(id==='tape')c=i>=scene.sent?(night?'#22262B':'#ECE7DD'):i===scene.sent-1?(night?'#4A5568':'#DDE3EC'):undefined
        if(id==='book'&&Math.floor(i/2)===scene.rule)c=night?'#4A5568':'#DDE3EC'
        if(id==='trellis'&&D.hmm.path[i%D.hmm.typed.length]===Math.floor(i/D.hmm.typed.length))c=night?'#9FB0C8':HUE
        if(id==='hist'&&scene.errors[i])c='#E2452B'
        if(id==='onto'&&i>=3)c=night?'#3A3F47':'#E4DFD5'
        if(id==='quad'&&scene.lit.quad===i)c=night?'#4A5568':'#DDE3EC'
        if(id==='eliza'&&scene.lit.eliza===i)c=night?'#4A5568':'#DDE3EC'
        if(id==='grid'&&v&&scene.lit.grid===i)c=HUE
        if(c){col.set(c);mesh.setColorAt(i,col);touched=true}
      }
      if(touched)mesh.instanceColor!.needsUpdate=true
    }
  }
  const v3=new T.Vector3()
  const project=(p:T.Vector3)=>{v3.copy(p).project(b.cam);return [(v3.x+1)*b.w/2,(1-v3.y)*b.h/2,v3.z] as const}

  b.paint=()=>{
    const {ctx:c,w,h,focus,colors}=b,scene=get()
    const overview=!focus.size
    const active=(b.hover??b.selected)?.id
    c.clearRect(0,0,w,h)
    b.labels=[]
    const used:number[][]=[]
    const free=(x0:number,y0:number,x1:number,y1:number)=>x0>4&&x1<w-4&&y0>4&&y1<h-30&&!used.some(([a,bq,cq,d])=>x0<cq&&x1>a&&y0<d&&y1>bq)
    const night=b.mode==='night'
    c.textAlign='center';c.textBaseline='middle'

    const blocks=[...b.blocks.values()].filter(e=>e.mesh.layers.isEnabled(0))
    // Faces: words printed on white things. Captions: values printed on data cells.
    for(const e of blocks){
      const s=e.spec,face=scene.faces.get(s.id)
      if(!face&&!s.caption)continue
      if(overview&&!['general','quad','booth','sutton','brooks'].includes(s.id))continue
      const rows=Math.ceil(s.values.length/s.cols)
      for(let i=0;i<e.mesh.count;i++){
        const {pos,size}=cell(s,i)
        pos.add(e.mesh.position)
        const flat=s.plane!=='xy'
        const top=pos.clone()
        if(flat)top.y+=size.y/2+.01
        else top.z+=size.z/2+.01
        if(s.height&&flat)top.y=e.mesh.position.y+s.at[1]+Math.max(.01,s.height(i,s.values[i]))+.01
        const half=flat?new T.Vector3(size.x/2,0,0):new T.Vector3(size.x/2,0,0)
        const [x,y,d]=project(top)
        if(d>1||x<-40||x>w+40||y<-20||y>h+20)continue
        const [xa]=project(top.clone().sub(half)),[xb]=project(top.clone().add(half))
        const px=Math.abs(xb-xa)
        const tall=flat?Math.abs(project(top.clone().add(new T.Vector3(0,0,size.z/2)))[1]-project(top.clone().sub(new T.Vector3(0,0,size.z/2)))[1])
          :Math.abs(project(top.clone().add(new T.Vector3(0,size.y/2,0)))[1]-project(top.clone().sub(new T.Vector3(0,size.y/2,0)))[1])
        if(face){
          let lines=face.lines(i),wrapped=false
          // A long name on a small tag wraps onto two lines instead of vanishing.
          if(!overview&&lines[0].split(' ').length===2&&s.plane!=='xy'&&s.values.length===1){
            c.font='600 13px '+SERIF
            if(c.measureText(lines[0]).width>px*.9){const k=lines[0].indexOf(' ');lines=[lines[0].slice(0,k),lines[0].slice(k+1)];wrapped=true}
          }
          let fs=Math.max(13,Math.min(face.lead?22:19,px*.105,tall*.3))
          c.font='600 '+fs+'px '+SERIF
          while(fs>13&&c.measureText(lines[0]).width>px*.9){fs--;c.font='600 '+fs+'px '+SERIF}
          const wide=c.measureText(lines[0]).width
          if(wide>px*.94||tall<fs*1.25)continue
          const two=lines.length>1&&tall>fs*2.5
          const y0=two?y-fs*.55:y
          if(!free(x-wide/2,y0-fs*.6,x+wide/2,y0+fs*.6))continue
          c.fillStyle=colors.ink;c.fillText(lines[0],x,y0+.5)
          used.push([x-wide/2,y0-fs*.6,x+wide/2,y0+fs*.6])
          if(two){
            let sub=wrapped?fs:Math.max(13,Math.round(fs*.78))
            c.font=wrapped?'600 '+sub+'px '+SERIF:sub+'px '+MONO
            while(sub>13&&c.measureText(lines[1]).width>px*.94){sub--;c.font=sub+'px '+MONO}
            if(c.measureText(lines[1]).width<=px*.94){c.fillStyle=wrapped?colors.ink:night?'#A9A59C':'#5E5A53';c.fillText(lines[1],x,y0+fs*1.05)}
          }
        }else if(s.caption){
          const txt=s.caption(i,s.values[i])
          if(!txt)continue
          const dy=rows>1?tall:999
          c.font='13px '+MONO
          const tw=c.measureText(txt).width
          if(tw+6>px*1.02&&!(s.height&&px>14&&tw<70)||dy<15)continue
          // Bars carry their value above the bar; flat cells carry it on the face.
          const yy=s.height?y-10:y
          if(!free(x-tw/2-3,yy-8,x+tw/2+3,yy+8))continue
          c.fillStyle=colors.panel;c.beginPath();c.roundRect(x-tw/2-3,yy-8,tw+6,16,2);c.fill()
          c.fillStyle=colors.ink;c.fillText(txt,x,yy+.5)
          used.push([x-tw/2-3,yy-8,x+tw/2+3,yy+8])
        }
      }
    }

    // ROC curve and the chance diagonal, drawn on the plate.
    const plate=b.blocks.get('roc')
    if(plate&&plate.mesh.layers.isEnabled(0)&&(!overview)){
      const s=plate.spec,[px0,,pz0]=s.at,S=s.size[0]
      const at=(fx:number,fy:number)=>project(new T.Vector3(px0-S/2+S*fx,.1,pz0+S/2-S*fy))
      c.save();c.lineJoin='round'
      c.setLineDash([5,5]);c.strokeStyle=colors.ink;c.globalAlpha=.5;c.lineWidth=1.2
      c.beginPath();for(const [x,y] of [at(0,0),at(1,1)])c.lineTo(x,y);c.stroke()
      c.setLineDash([]);c.globalAlpha=1;c.lineWidth=2.4;c.strokeStyle=night?'#B9C3D2':HUE
      c.beginPath();for(const [fx,fy] of scene.roc){const [x,y]=at(fx,fy);c.lineTo(x,y)}c.stroke()
      c.font='13px '+MONO;c.fillStyle=colors.ink
      const [ax,ay]=at(.5,-.09);c.fillText('FPR →',ax,ay)
      const [bx,by]=at(-.1,.5);c.fillText('TPR',bx,by)
      const [dx,dy]=at(.78,.62);c.globalAlpha=.75;c.fillText('coin flip',dx,dy);c.globalAlpha=1
      c.restore()
    }
    // Row names on the score histogram.
    const hist=b.blocks.get('hist')
    if(hist&&focus.has('hist')){
      const s=hist.spec
      for(const [k,name] of [[0,'stop signs'],[1,'speed-limit signs']] as const){
        const z=s.at[2]-s.size[1]/2+(k+.5)*s.size[1]/2
        const [x,y]=project(new T.Vector3(s.at[0]-s.size[0]/2-.15,.05,z))
        c.font='13px '+MONO;c.textAlign='right'
        const tw=c.measureText(name).width
        if(free(x-tw-4,y-8,x,y+8)){c.fillStyle=colors.ink;c.fillText(name,x,y);used.push([x-tw-4,y-8,x,y+8])}
        c.textAlign='center'
      }
      const [x0,y0]=project(new T.Vector3(s.at[0]-s.size[0]/2,.05,s.at[2]+s.size[1]/2+.35))
      const [x1,y1]=project(new T.Vector3(s.at[0]+s.size[0]/2,.05,s.at[2]+s.size[1]/2+.35))
      c.font='13px '+MONO;c.fillStyle=colors.ink
      if(free(x0-10,y0-8,x0+30,y0+8))c.fillText('score 0',x0+12,y0)
      if(free(x1-30,y1-8,x1+10,y1+8))c.fillText('1',x1,y1)
    }

    // Decade labels under the time ruler: the spine of the table.
    const ruler=b.blocks.get('years')
    if(ruler&&ruler.mesh.layers.isEnabled(0)){
      c.font=(overview?'600 15px ':'600 14px ')+MONO
      for(let d=Math.ceil(FIRST/10)*10;d<=LAST;d+=10){
        const [x,y,dd]=project(new T.Vector3(yr(d),.05,LANE.ruler+.95))
        if(dd>1||x<10||x>w-10||y<0||y>h)continue
        const tw=c.measureText(String(d)).width
        if(!free(x-tw/2-2,y-9,x+tw/2+2,y+9))continue
        c.fillStyle=colors.ink;c.fillText(String(d),x,y+.5);used.push([x-tw/2-2,y-9,x+tw/2+2,y+9])
      }
    }
    // Axis words on the confusion matrix.
    const cmb=b.blocks.get('cm')
    if(cmb&&focus.has('cm')){
      const s=cmb.spec,[ax,,az]=s.at,[W,Dp]=s.size
      c.font='13px '+MONO;c.fillStyle=colors.ink
      const put=(t:string,x:number,z:number,align:CanvasTextAlign)=>{const [px,py,pd]=project(new T.Vector3(x,.05,z));if(pd>1)return;c.textAlign=align;const tw=c.measureText(t).width;const x0=align==='right'?px-tw:px-tw/2;if(free(x0-2,py-8,x0+tw+2,py+8)){c.fillText(t,px,py);used.push([x0-2,py-8,x0+tw+2,py+8])}}
      put('actually −',ax-W/2-.25,az-Dp/4,'right');put('actually +',ax-W/2-.25,az+Dp/4,'right')
      put('says +',ax-W/4,az+Dp/2+.45,'center');put('says −',ax+W/4,az+Dp/2+.45,'center')
      c.textAlign='center'
    }
    // Row letters on the Viterbi trellis.
    const tr=b.blocks.get('trellis')
    if(tr&&focus.has('trellis')){
      const s=tr.spec,rows=27,dz=s.size[1]/rows
      c.font='13px '+MONO;c.textAlign='right';c.fillStyle=colors.ink
      for(let k=0;k<rows;k++){
        const [x,y]=project(new T.Vector3(s.at[0]-s.size[0]/2-.12,.05,s.at[2]-s.size[1]/2+(k+.5)*dz))
        const ch=D.hmm.letters[k]===' '?'␣':D.hmm.letters[k]
        if(free(x-10,y-7,x,y+7)){c.fillText(ch,x,y);used.push([x-10,y-7,x,y+7])}
      }
      c.textAlign='center'
    }

    // Lane names on the lead-in at the left end of each lane.
    for(const [z,name] of [[LANE.ai,'Is this AI?'],[LANE.test,'The imitation game'],[LANE.search,'Search and learning'],[LANE.know,'Built-in knowledge']] as const){
      if(!overview&&![...focus].some(id=>Math.abs((b.blocks.get(id)?.spec.at[2]??99)-z)<1.6))continue
      const [x,y,d]=project(new T.Vector3(ROAD[0]-LEAD+.2,.05,z))
      if(d>1||y<0||y>h)continue
      c.font='italic 600 16px '+SERIF
      const tw=c.measureText(name).width
      const x0=Math.max(6,x)
      if(x0+tw>w-6||!free(x0-4,y-11,x0+tw+4,y+11))continue
      c.fillStyle=colors.sky;c.fillRect(x0-4,y-11,tw+8,22)
      c.fillStyle=night?'#B9C3D2':HUE;c.textAlign='left';c.fillText(name,x0,y+.5);c.textAlign='center'
      used.push([x0-4,y-11,x0+tw+4,y+11])
    }
    // Name chips for data blocks in focus (cards already carry their words).
    if(!overview){
      const chips=blocks.filter(e=>(focus.has(e.spec.id)||e.spec.id===active)&&(!scene.faces.has(e.spec.id)||e.spec.id===active)&&!/^(lane|grid-lines|years)/.test(e.spec.id))
      for(const e of chips){
        const s=e.spec
        const corners=[0,1,2,3,4,5,6,7].map(k=>project(new T.Vector3(k&1?e.box.min.x:e.box.max.x,k&2?e.box.min.y:e.box.max.y,k&4?e.box.min.z:e.box.max.z).add(e.mesh.position)))
        const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1])
        const cx=(Math.min(...xs)+Math.max(...xs))/2,top=Math.min(...ys),bottom=Math.max(...ys)
        c.font='13px '+MONO
        const tw=c.measureText(s.label).width+16
        for(const yy of [top-16,bottom+16,top-40,bottom+40]){
          const x0=Math.max(8,Math.min(w-tw-8,cx-tw/2))
          if(!free(x0,yy-11,x0+tw,yy+11))continue
          c.fillStyle=colors.panel;c.strokeStyle=active===s.id?colors.ink:night?'#ECE8DF33':'#1C1B1933';c.lineWidth=1
          c.beginPath();c.roundRect(x0,yy-11,tw,22,4);c.fill();c.stroke()
          if(active===s.id){c.fillStyle=colors.focus;c.fillRect(x0+5,yy+6,tw-10,3)}
          c.fillStyle=colors.ink;c.textAlign='left';c.fillText(s.label,x0+8,yy+.5);c.textAlign='center'
          used.push([x0,yy-11,x0+tw,yy+11]);b.labels.push({x:x0,y:yy,w:tw,id:s.id})
          break
        }
      }
    }

    // Overview: numbered zone markers, the route in chapter order.
    if(overview){
      for(const [k,name,anchor] of zones){
        const [x,y,d]=project(new T.Vector3(...anchor))
        if(d>1)continue
        c.font='600 '+(w>=900?20:17)+'px '+SERIF
        const tw=Math.ceil(c.measureText(name).width)+46
        const x0=Math.max(8,Math.min(w-tw-8,x-tw/2))
        let yy=y
        for(const dy of [0,-30,30,-60,60]){if(free(x0,y+dy-16,x0+tw,y+dy+16)){yy=y+dy;break}}
        c.fillStyle=colors.panel;c.strokeStyle=active==='zone-'+(k-1)?HUE:night?'#ECE8DF55':'#1C1B1944';c.lineWidth=1
        c.beginPath();c.roundRect(x0,yy-16,tw,32,16);c.fill();c.stroke()
        c.fillStyle=night?'#8C9BB0':HUE;c.beginPath();c.arc(x0+16,yy,11,0,Math.PI*2);c.fill()
        c.font='600 13px '+UI;c.fillStyle=night?'#131518':'#FBF9F4';c.fillText(String(k),x0+16,yy+.5)
        c.font='600 '+(w>=900?20:17)+'px '+SERIF;c.fillStyle=colors.ink;c.textAlign='left';c.fillText(name,x0+33,yy+1);c.textAlign='center'
        used.push([x0,yy-16,x0+tw,yy+16]);b.labels.push({x:x0,y:yy,w:tw,id:'zone-'+(k-1)})
      }
    }
  }
}
