import * as T from 'three'
import type {World,Block,Ref,Path} from '../../../engine/index.ts'
import {paper,cell} from '../../../engine/index.ts'
import {bridge,files,fronts,sign,printed,losses,scales} from './architecture.ts'

// Small local adapter for features not exposed by World: instance attributes,
// projected label anchors and the pick list for those labels. See NOTES.md.
type Item={spec:Block,mesh:T.InstancedMesh<T.BufferGeometry,T.MeshStandardMaterial>,box:T.Box3}
type Hit={x:number,y:number,w:number,id:string}
type Surface={
  scene:T.Scene;cam:T.PerspectiveCamera;blocks:Map<string,Item>
  links:Map<string,{spec:Path,line:{material:{linewidth:number,color:T.Color,opacity:number}}}>
  paint:()=>void;ctx:CanvasRenderingContext2D;w:number;h:number;mode:'light'|'night'
  labels:Hit[];focus:Set<string>;hover?:Ref;selected?:Ref;traced?:Ref
  flight?:{time:number}
}
const inkFont='ui-monospace,"SF Mono",Menlo,monospace'
const cap=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x))

// Front-face gauges use the unrounded values. They follow the actual perspective,
// lighting, depth test, sweep and dimming of each instance. No extra pick targets.
function bindGauge(mesh:Item['mesh']){
  const m=mesh.material
  if(m.userData.gauged)return
  m.userData.gauged=true
  const setup=m.onBeforeCompile
  m.customProgramCacheKey=()=> 'cs640-paper-gauge-22'
  m.onBeforeCompile=function(s,r){
    setup.call(this,s,r)
    s.vertexShader='attribute vec2 measure; varying vec3 gauge;\n'+s.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n gauge=vec3(measure,abs(normal.z));')
    s.fragmentShader='varying vec3 gauge;\n'+s.fragmentShader
      .replace('outgoingLight=mix(outgoingLight,ink,edge*.86);',`
      bool daylight=ground.r>.5;
      if(daylight)outgoingLight=mix(outgoingLight,vec3(1.),roundCell ? .48 : (gauge.z>.95 ? .963 : .20));
      else outgoingLight=mix(outgoingLight,vec3(.026,.031,.039),.6);
      outgoingLight=mix(outgoingLight,ink,edge*(daylight?.61:.38));`)
      .replace('#include <colorspace_fragment>',`
        #include <colorspace_fragment>
        if(!roundCell && gauge.z>.95 && gauge.y>0. && dim<.5){
          vec3 plum=daylight?vec3(.478,.243,.431):vec3(.856,.614,.793);
          vec3 rail=daylight?vec3(.892,.861,.88):vec3(.275,.249,.283);
          float a=0., b=gauge.x, fill=0., track=0.;
          if(gauge.y>2.5){
            // Corpus loss is a continuous chart spanning the entire row.
            float top=.06+.86*b;
            float v=coords.y;
            float u=coords.x;
            track=step(.05,v)*step(v,.065);
            fill=step(.06,v)*step(v,top)*step(.20,u)*step(u,.80);
          }else{
            float y=coords.y;
            float x=(coords.x-.105)/.79;
            float d=max(fwidth(x),.00001);
            float t=max(fwidth(y),.00001);
            float band=smoothstep(.125-t,.125+t,y)*(1.-smoothstep(.288-t,.288+t,y));
            track=band*step(0.,x)*step(x,1.);
            if(gauge.y>1.5){a=.50;b=.5+.5*b;}
            float lo=min(a,b),hi=max(a,b);
            fill=band*max(0.,smoothstep(lo-d*.5,lo+d*.5,x)-smoothstep(hi-d*.5,hi+d*.5,x));
            if(gauge.y>1.5 && abs(x-.5)<d*.8 && y>.09 && y<.32){fill=1.;plum=linearToOutputTexel(vec4(ink,1.)).rgb;}
          }
          float strength=scan>=0. && phase>scan?.25:1.;
          gl_FragColor.rgb=mix(gl_FragColor.rgb,rail,track*strength);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,plum,fill*strength);
        }`)
  }
  m.needsUpdate=true
}

export function paperModel(world:World){
  const a=world as unknown as Surface
  const proj=(p:T.Vector3)=>{
    p.project(a.cam)
    return {x:(p.x+1)*a.w/2,y:(1-p.y)*a.h/2}
  }
  const point=(x:number,y:number,z:number)=>proj(new T.Vector3(x,y,z))
  function bounds(id:string){
    const {box,mesh}=a.blocks.get(id)!
    const corners=Array.from({length:8},(_,i)=>proj(new T.Vector3(i&1?box.min.x:box.max.x,i&2?box.min.y:box.max.y,i&4?box.min.z:box.max.z).add(mesh.position)))
    const xs=corners.map(p=>p.x),ys=corners.map(p=>p.y)
    const min=Math.min(...xs),max=Math.max(...xs)
    return {left:min,right:max,x:(min+max)/2,top:Math.min(...ys),bottom:Math.max(...ys)}
  }

  // One shallow foundation under each file. It fixes the datum in the overview.
  const footing=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:1}),files.length)
  for(const [i,f] of files.entries()){
    const [x,,z]=f.at, depth=f.ids.length*.98+1.9
    const mat=new T.Matrix4().makeScale(f.width+1.7,.47,depth)
    footing.setMatrixAt(i,mat.setPosition(x,.24,z-(f.ids.length-1)*.49))
  }
  a.scene.add(footing)
  a.paint=()=>{
    const c=a.ctx,{w,h,focus}=a,whole=!focus.size,night=a.mode==='night'
    const palette=paper[a.mode],ink=palette.ink,plum=night?'#DB9DCA':'#7A3E6E'
    const active=(a.hover??a.selected)?.id
    a.labels=[]
    footing.visible=whole;footing.material.color.set(night?'#363943':'#FFFFFF')
    c.clearRect(0,0,w,h);c.save();c.textBaseline='middle';c.textAlign='center'
    const font=(size:number,bold=false)=>{c.font=(bold?'600 ':'400 ')+size+'px '+inkFont}
    const distance=a.cam.getWorldDirection(new T.Vector3())
    const facing=Math.abs(distance.z)
    const front=distance.z<0?1:-1
    const around=bounds('lane1')
    const wide=whole && around.bottom-around.top<h*.68
    const settling=!!a.flight&&a.flight.time<.88
    const pick=a.hover??a.selected
    const strand=pick?.id.startsWith('lane')&&pick.index!==undefined
      ?[...a.links.values()].find(p=>p.spec.to.id===pick.id&&p.spec.to.index===pick.index)?.spec.id
      :pick?.id
    const trace=strand?.startsWith('strand-')?strand.split('-')[1]:undefined
    for(const [id,{line,spec}] of a.links){
      const spot=trace&&id.startsWith('strand-'+trace+'-')
      const near=whole||focus.has(spec.from.id)&&focus.has(spec.to.id)
      if(near&&id.startsWith('strand-')){
        line.material.opacity=spot?1:trace?.16:.91*(.4+.6*(spec.strength??.6))
      }else if(!near&&!focus.has(id))line.material.opacity=.036
      line.material.linewidth=spot?2.8:whole?1.5:1.35
      line.material.color.set(plum)
    }
    const occupied:{x:number,y:number,w:number,h:number}[]=[]
    function reserve(x:number,y:number,tw:number,th:number){
      if(x-tw/2<3||x+tw/2>w-3||y-th/2<3||y+th/2>h-3)return false
      if(occupied.some(p=>Math.abs(p.x-x)<(p.w+tw)/2+2&&Math.abs(p.y-y)<(p.h+th)/2+1))return false
      occupied.push({x,y,w:tw,h:th})
      return true
    }
    function chip(id:string,txt:string,x:number,y:number,big=false,leader?:number){
      if(!txt)return
      font(big?15:13,big)
      const width=Math.ceil(c.measureText(txt).width)+18,height=big?30:24
      x=cap(x,width/2+6,w-width/2-6)
      if(y<0||y>h||x-width/2<57&&y<166||x-width/2<320&&y>h-44)return
      if(!reserve(x,y,width,height))return
      if(leader!==undefined){
        c.strokeStyle=ink;c.globalAlpha=.45;c.lineWidth=1
        c.beginPath();c.moveTo(x,y);c.lineTo(x,leader);c.stroke()
      }
      c.globalAlpha=1
      c.fillStyle=palette.panel;c.strokeStyle=active===id?plum:ink+'35'
      c.lineWidth=1;c.beginPath();c.roundRect(x-width/2,y-height/2,width,height,4);c.fill();c.stroke()
      if(active===id){c.fillStyle=palette.focus;c.fillRect(x-width/2+6,y+height/2-5,width-12,3)}
      c.fillStyle=ink;c.fillText(txt,x,y+.25)
      a.labels.push({x:x-width/2,y,w:width,id})
    }
    if(wide&&!settling){
      const zone=(id:string,name:string,below=false)=>{
        const b=bounds(id)
        if(b.right<0||b.left>w)return
        const low=b.bottom+(b.left<320?72:46)<h
        const edge=low&&below?b.bottom:b.top
        chip(id,name,b.x,edge+(low&&below?23:-26),true,edge)
      }
      const back=(ids:string[],name:string,select:string)=>{
        const parts=ids.map(bounds)
        const mid=(Math.min(...parts.map(p=>p.left))+Math.max(...parts.map(p=>p.right)))/2
        if(mid>0&&mid<w)chip(select,name,mid,Math.min(...parts.map(p=>p.top))-22,true)
      }
      // The main label lives in the channel between the braid and the three
      // training routes. Never lay a rear caption over this live data.
      const west=bounds('lane0'),east=bounds('lane3'),other=bounds('lane2')
      const bottom=Math.max(around.bottom,other.bottom)
      const below=Math.min(...['pure','warm','teacher'].map(id=>bounds(id).top))
      const by=bottom+Math.max(21,Math.min(33,(below-bottom)*.56))
      chip('lane1','1 · Inference-time scaling',(around.x+other.x)*.5,by,true)

      zone('pure','2 · Pure RL',true);zone('warm','3 · SFT + RL',true);zone('teacher','4 · Distillation',true)
      back(['sft','mask','rank','policy','hits'],'Instruction following','sft')
      back(['scale','golf'],'CoT experiments','scale')
      const sub=(id:string,txt:string)=>{
        const b=bounds(id)
        if(b.x<0||b.x>w)return
        const rear=['sft','scores','policy'].includes(id)
        if(rear&&b.bottom+36>Math.min(west.top,around.top,other.top,east.top))return
        chip(id,txt,b.x,b.bottom+17)
      }
      sub('sft','Demos → SFT');sub('scores','Reward model');sub('policy','PPO')
      sub('direct',a.blocks.get('direct')!.spec.label)
      sub('vote',a.blocks.get('vote')!.spec.label)
    }
    for(const [id,e] of a.blocks){
      const {spec:b,mesh}=e
      if(!mesh.layers.isEnabled(0)||(!whole&&!focus.has(id)&&!(id==='moves'&&focus.size===1&&focus.has('direct'))))continue
      if(wide&&!bridge.includes(id)&&!fronts.has(id))continue
      const bead=b.shape==='sphere',lane=id.startsWith('lane')
      if(!bead&&facing<.46)continue
      for(let i=0;i<mesh.count;i++){
        const {pos,size}=cell(b,i)
        pos.add(mesh.position)
        const val=b.values[i],caption=b.caption?.(i,val)??String(val)
        const center=pos.clone()
        if(!bead){
          center.z+=front*size.z*.5
          if(!printed.has(id))center.y+=size.y*.104
        }
        const {x,y}=proj(center.clone())
        if(x<0||x>w||y<0||y>h)continue
        const dx=Math.abs(point(center.x+size.x/2,center.y,center.z).x-point(center.x-size.x/2,center.y,center.z).x)
        const dy=Math.abs(point(center.x,center.y+size.y/2,center.z).y-point(center.x,center.y-size.y/2,center.z).y)
        if(bead){
          const rad=Math.min(dx,dy)/2
          if(rad<2.9)continue
          c.lineWidth=cap(rad*.13,1,2.5)
          c.strokeStyle=night?'#827984':'#AEA3AA'
          c.beginPath();c.arc(x,y,rad,0,Math.PI*2);c.stroke()
          if(lane){
            c.strokeStyle=plum
            c.beginPath();c.arc(x,y,rad,-Math.PI/2,Math.PI*2*val-Math.PI/2);c.stroke()
          }
          if(lane&&wide||rad<5.8)continue
          const sizeText=Math.round(cap(rad*1.06,12,22))
          font(sizeText,true)
          c.fillStyle=ink;c.fillText(caption,x,y+.35)
          continue
        }
        if(losses.has(id)){
          if(!focus.has(id))continue
          if(i%10!==0&&i!==mesh.count-1)continue
          const label=caption
          const cy=point(center.x,pos.y-size.y*.5,center.z).y+13
          font(12)
          if(reserve(x,cy,c.measureText(label).width+2,13)){
            c.fillStyle=ink;c.fillText(label,x,cy)
          }
          continue
        }
        if(wide&&id!=='vote')continue
        if(dy<17||dx<18)continue
        const valueSize=Math.floor(cap(Math.min(dx*.24,dy*.27),13,20))
        let lines=[caption],f=valueSize
        if(!printed.has(id)&&caption.includes(' ')&&dy>56&&id!=='teacher'&&id!=='vote'){
          const at=caption.lastIndexOf(' ')
          lines=[caption.slice(0,at),caption.slice(at+1)]
        }
        const measure=()=>Math.max(...lines.map(l=>c.measureText(l).width))
        font(f,true)
        while(f>12&&measure()>dx*.89)font(--f,true)
        if(measure()>dx*.93&&id==='teacher'&&dy>35)lines=caption.split(' ')
        if(measure()>dx*.94||!reserve(x,y,measure(),f*lines.length))continue
        if(lines.length===2){
          font(cap(f-2,12,15));c.fillStyle=ink
          c.fillText(lines[0],x,y-f*.63)
          font(f,true);c.fillText(lines[1],x,y+f*.57)
        }else{
          c.fillStyle=ink;c.fillText(lines[0],x,y+.25)
        }
      }
    }
    if(!wide&&!settling){
      const ids=whole?[...a.blocks.keys()]:[...focus]
      for(const id of ids){
        const b=a.blocks.get(id)
        if(!b)continue
        const box=bounds(id)
        if(box.x<0||box.x>w||box.bottom<0||box.top>h||whole&&box.right-box.left<55)continue
        if(!whole&&b.spec.values.length>b.spec.cols){
          const names:Record<string,string[]>={scale:['Direct','CoT'],symbol:['Direct','CoT'],common:['Direct','CoT'],easy:['Direct','CoT'],control:['GSM8K','MAWPS'],fix:['Missed','Fixed'],student:['H flip','H skip','T flip','T skip']}
          for(const [row,name] of (names[id]??[]).entries()){
            const {pos,size}=cell(b.spec,row*b.spec.cols)
            pos.add(b.mesh.position)
            const edge=point(pos.x-size.x/2,pos.y,pos.z+size.z/2)
            const tw=name.length*8+8
            const left=edge.x-tw/2-7
            if(left-tw/2<58&&edge.y<165)continue
            if(!reserve(left,edge.y,tw,18))continue
            font(13,true)
            c.fillStyle=ink;c.fillText(name,left,edge.y)
          }
        }
        const y=box.top>=36?box.top-19:box.bottom+19
        chip(id,b.spec.label,box.x,y,false,y<box.top?box.top:box.bottom)
      }
    }
    c.restore()
  }
  return (blocks:Block[])=>{
    const values=scales(blocks,blocks.find(b=>b.id==='lane0')!.values.length)
    for(const b of blocks){
      const {mesh}=a.blocks.get(b.id)!
      const kind=printed.has(b.id)||b.shape==='sphere'?0:losses.has(b.id)?3:sign(b)?2:1
      const peak=values.get(b.id)||1
      bindGauge(mesh)
      const prev=mesh.geometry.getAttribute('measure')
      const arr=prev??new T.InstancedBufferAttribute(new Float32Array(mesh.count*2),2)
      let changed=!prev
      for(let i=0;i<mesh.count;i++){
        const v=Math.fround(b.values[i]/peak)
        if(arr.getX(i)!==v||arr.getY(i)!==kind){arr.setXY(i,v,kind);changed=true}
      }
      if(!prev)mesh.geometry.setAttribute('measure',arr)
      if(changed)arr.needsUpdate=true
    }
  }
}
