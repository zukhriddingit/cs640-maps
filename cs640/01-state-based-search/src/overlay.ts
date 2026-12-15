// Projected annotation for the whole table: zone titles and tour markers, letters on states,
// arc costs and arrowheads, the frontier cards, the C-space shading and the race labels.
// Geometry, motion and picking stay with the engine's World; this only paints the 2D layer.
import * as T from 'three'
import type {World} from '../../../engine/index.ts'
import type {Block,Ref,Path} from '../../../engine/types.ts'
import {paper,type Mode} from '../../../engine/appearance.ts'
import {cell} from '../../../engine/index.ts'
import {presets,robot,road,drawnArcs,algos,usesH} from './model.ts'
import {label} from './search.ts'
import {ZONE,RACK_N,TREE_BASE,TREE_TOP,TEAL,VERMILION,robotXZ,townXZ,fmt,hours,keyName,ROBOT_SCALE,type Scene} from './scene.ts'

type Bridge={
  scene:T.Scene,style:()=>void,
  blocks:Map<string,{mesh:T.InstancedMesh,spec:Block}>,
  links:Map<string,{line:{layers:{isEnabled:(l:number)=>boolean}},curve:T.Curve<T.Vector3>,spec:Path}>,
  labels:{x:number,y:number,w:number,id:string}[],
  span:number,cam:T.PerspectiveCamera,ctx:CanvasRenderingContext2D,w:number,h:number,focus:Set<string>,
  hover?:Ref,selected?:Ref,traced?:Ref,paint:()=>void,mode:Mode,stale:boolean
}
export type Stop={name:string,step:number,at:[number,number,number],via?:[number,number,number][]}
const MONO='ui-monospace, "SF Mono", Menlo, monospace'
const SERIF='Charter, "Iowan Old Style", "Palatino Linotype", Georgia, serif'
const UI='-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
type Rect=[number,number,number,number]

export function lens(world:World,get:()=>Scene,mini:HTMLCanvasElement,stops:Stop[],go:(step:number)=>void){
  const b=world as unknown as Bridge
  for(const light of b.scene.children)if(light instanceof T.DirectionalLight){light.position.set(-5,10,6);light.intensity=2.3}
  const select=world.onSelect
  world.onSelect=r=>{
    if(r.id.startsWith('tour-'))go(stops[Number(r.id.slice(5))].step)
    else select?.(r)
  }
  // The real obstacles of the robot problem: white extruded prisms with ink edges.
  const solids:T.Object3D[]=[]
  function obstacles(mode:Mode){
    for(const o of solids)b.scene.remove(o)
    solids.length=0
    for(const poly of robot.obstacles){
      const shape=new T.Shape(poly.map(([x,y])=>{const [px,,pz]=robotXZ(x,y);return new T.Vector2(px,-pz)}))
      const geo=new T.ExtrudeGeometry(shape,{depth:1.1,bevelEnabled:false})
      geo.rotateX(-Math.PI/2)
      const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:mode==='night'?'#3A3F46':'#FFFFFF',roughness:.95,metalness:0}))
      mesh.position.y=.24
      const edges=new T.LineSegments(new T.EdgesGeometry(geo),new T.LineBasicMaterial({color:paper[mode].ink,transparent:true,opacity:.55}))
      edges.position.y=.24
      solids.push(mesh,edges);b.scene.add(mesh,edges)
    }
  }
  let built:Mode|undefined
  let lastMini=''
  b.paint=()=>{
    const sc=get(),{ctx:c,w,h,cam,focus,mode}=b
    if(built!==mode){obstacles(mode);built=mode}
    for(const o of solids)o.visible=!focus.size||(sc.groups.robot??[]).some(id=>focus.has(id))
    const {ink,panel,dim}=paper[mode]
    const teal=mode==='night'?'#5DB0C0':TEAL
    const project=(p:T.Vector3)=>{const v=p.clone().project(cam);return [(v.x+1)*w/2,(1-v.y)*h/2,v.z] as [number,number,number]}
    const xy=(x:number,y:number,z:number)=>project(new T.Vector3(x,y,z))
    const ppu=(at:[number,number,number])=>{const a=xy(...at),q=xy(at[0]+1,at[1],at[2]);return Math.hypot(q[0]-a[0],q[1]-a[1])}
    b.labels=[];c.clearRect(0,0,w,h);c.textBaseline='middle';c.textAlign='center'
    const placed:Rect[]=[]
    const free=(r:Rect)=>r[0]>2&&r[2]<w-2&&r[1]>2&&r[3]<h-2&&!placed.some(q=>r[0]<q[2]&&r[2]>q[0]&&r[1]<q[3]&&r[3]>q[1])
    const overview=!focus.size
    const on=(zone:string)=>overview||(sc.groups[zone]??[]).some(id=>focus.has(id))
    const active=(b.hover??b.selected)?.id
    function chip(x:number,y:number,text:string,o:{id?:string,font?:string,color?:string,bg?:string,border?:string,force?:boolean,pad?:number,radius?:number,under?:string}={}){
      c.font=o.font??'600 13px '+MONO
      const tw=c.measureText(text).width,pad=o.pad??6,hh=11
      const r:Rect=[x-tw/2-pad,y-hh,x+tw/2+pad,y+hh]
      if(!o.force&&!free(r))return false
      placed.push(r)
      c.fillStyle=o.bg??panel;c.beginPath();c.roundRect(r[0],r[1],r[2]-r[0],r[3]-r[1],o.radius??3);c.fill()
      if(o.border!=='none'){c.strokeStyle=o.border??ink+'40';c.lineWidth=1;c.stroke()}
      if(o.under){c.fillStyle=o.under;c.fillRect(r[0]+4,r[3]-4,r[2]-r[0]-8,2.5)}
      c.fillStyle=o.color??ink;c.fillText(text,x,y+.5)
      if(o.id)b.labels.push({x:r[0],y,w:r[2]-r[0],id:o.id})
      return true
    }
    function text(x:number,y:number,t:string,font:string,color:string,halo=true,force=false){
      c.font=font
      const tw=c.measureText(t).width
      const r:Rect=[x-tw/2-2,y-7,x+tw/2+2,y+7]
      if(!force&&!free(r))return false
      placed.push(r)
      if(halo){c.strokeStyle=panel;c.lineWidth=4;c.lineJoin='round';c.strokeText(t,x,y)}
      c.fillStyle=color;c.fillText(t,x,y)
      return true
    }
    function arrow(x:number,y:number,ang:number,size:number,color:string){
      c.save();c.translate(x,y);c.rotate(ang);c.fillStyle=color
      c.beginPath();c.moveTo(size,0);c.lineTo(-size,-size*.62);c.lineTo(-size*.55,0);c.lineTo(-size,size*.62);c.closePath();c.fill();c.restore()
    }
    function poly(pts:[number,number,number][],fill?:string,stroke?:string,width=1.2,dash:number[]=[]){
      c.beginPath()
      pts.forEach(([x,y,z],i)=>{const [u,v]=xy(x,y,z);if(i)c.lineTo(u,v);else c.moveTo(u,v)})
      c.closePath()
      if(fill){c.fillStyle=fill;c.fill()}
      if(stroke){c.setLineDash(dash);c.strokeStyle=stroke;c.lineWidth=width;c.stroke();c.setLineDash([])}
    }
    function line(a:[number,number,number],bb:[number,number,number],color:string,width:number,dash:number[]=[]){
      const [x0,y0]=xy(...a),[x1,y1]=xy(...bb)
      c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.setLineDash(dash);c.strokeStyle=color;c.lineWidth=width;c.stroke();c.setLineDash([])
    }
    // Outline of an axis-aligned box: the part of an estimate that stands above the truth.
    function excess(cx:number,cz:number,sx:number,sz:number,y0:number,y1:number){
      const pts:[number,number][]=[]
      for(const dx of [-.5,.5])for(const dz of [-.5,.5])for(const y of [y0,y1]){const [u,v]=xy(cx+dx*sx,y,cz+dz*sz);pts.push([u,v])}
      const hull=convex(pts)
      c.beginPath();hull.forEach(([u,v],i)=>i?c.lineTo(u,v):c.moveTo(u,v));c.closePath()
      c.strokeStyle=VERMILION;c.lineWidth=2.4;c.setLineDash([]);c.stroke()
      const [u,v]=xy(cx,y0,cz+sz/2)
      c.beginPath();c.moveTo(u-sx*ppu([cx,y0,cz])*.7,v);c.lineTo(u+sx*ppu([cx,y0,cz])*.7,v);c.stroke()
    }
    const s=sc.s,g=sc.g,p=presets[s.preset]
    // A key for the zone in view, pinned to the top right of the stage
    function key(rows:{sw?:string,color?:string,text:string}[]){
      c.font='600 13px '+UI
      const wd=Math.max(...rows.map(r=>c.measureText(r.text).width+(r.sw?16:0)))+20,ht=rows.length*21+12
      const x0=w-wd-12,y0=12
      c.fillStyle=panel+'ee';c.strokeStyle=ink+'30';c.lineWidth=1;c.beginPath();c.roundRect(x0,y0,wd,ht,4);c.fill();c.stroke()
      placed.push([x0,y0,x0+wd,y0+ht])
      c.textAlign='left'
      rows.forEach((r,i)=>{
        const y=y0+16+i*21
        let x=x0+10
        if(r.sw==='hollow'){c.strokeStyle=ink+'90';c.strokeRect(x+.5,y-4.5,10,10);x+=16}
        else if(r.sw){c.fillStyle=r.sw;c.fillRect(x,y-5,10,10);x+=16}
        c.fillStyle=r.color??ink;c.fillText(r.text,x,y+.5)
      })
      c.textAlign='center'
    }
    // ------------------------------------------------------------ zone titles and tour markers (whole table)
    if(overview){
      // The tour route, in lecture order, drawn on the table in the family hue
      const legs:[number,number,number][][]=stops.slice(1).map((st,i)=>[stops[i].at,...(st.via??[]),st.at])
      c.lineCap='round';c.lineJoin='round'
      for(const leg of legs){
        const pts=leg.map(q=>xy(...q))
        c.beginPath();pts.forEach(([u,v],i)=>i?c.lineTo(u,v):c.moveTo(u,v))
        c.strokeStyle=paper[mode].sky+'d0';c.lineWidth=5;c.setLineDash([]);c.stroke()
        c.setLineDash([4,5]);c.strokeStyle=teal;c.lineWidth=2;c.stroke();c.setLineDash([])
        // arrowhead halfway along the longest segment
        let best=0,k=0
        for(let i=1;i<pts.length;i++){const d=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);if(d>best){best=d;k=i}}
        const [x0,y0]=pts[k-1],[x1,y1]=pts[k]
        arrow((x0+x1)/2,(y0+y1)/2,Math.atan2(y1-y0,x1-x0),6,teal)
      }
      c.font='600 13px '+UI
      stops.forEach((st,i)=>{
        const [x,y]=xy(...st.at)
        c.font='600 '+(w>900?19:16)+'px '+SERIF
        const tw=c.measureText(st.name).width+44
        const r:Rect=[x-tw/2,y-15,x+tw/2,y+15]
        if(!free(r))return
        placed.push(r)
        c.fillStyle=panel;c.strokeStyle=active==='tour-'+i?teal:ink+'40';c.lineWidth=active==='tour-'+i?2:1
        c.beginPath();c.roundRect(r[0],r[1],tw,30,15);c.fill();c.stroke()
        c.fillStyle=teal;c.beginPath();c.arc(r[0]+15,y,11,0,Math.PI*2);c.fill()
        c.fillStyle=panel;c.font='700 13px '+UI;c.fillText(String(i+1),r[0]+15,y+.5)
        c.fillStyle=ink;c.font='600 '+(w>900?19:16)+'px '+SERIF;c.fillText(st.name,x+11,y+1)
        b.labels.push({x:r[0],y,w:tw,id:'tour-'+i})
      })
    }
    // ------------------------------------------------------------ robot: C-space shading, theta stack, route
    if(on('robot')){
      const lift=.27
      const P=(x:number,y:number,yy=lift):[number,number,number]=>{const [px,,pz]=robotXZ(x,y);return [px,yy,pz]}
      if(s.stage>=1)for(const g2 of robot.grown)poly(g2.map(([x,y])=>P(x,y)),ink+(mode==='night'?'1c':'12'),VERMILION,1.6,[5,3])
      // The triangle at its start and goal, steered by the lower-left corner
      const tri=(ox:number,oy:number,shape:number[][],fill:string,stroke:string,dash:number[]=[])=>poly(shape.map(([x,y])=>P(ox+x,oy+y,lift+.02)),fill,stroke,1.4,dash)
      const shape=robot.slices[s.theta].robot
      tri(robot.start[0],robot.start[1],shape,panel,ink)
      tri(robot.goal[0],robot.goal[1],robot.robot,'transparent',ink,[4,3])
      if(s.stage===1){
        // The triangle traced around the pentagon: its corner draws the grown outline
        const g2=robot.grown[0]
        for(const v of g2)tri(v[0],v[1],robot.robot,'transparent',ink+'88',[2,3])
      }
      if(s.stage>=3){
        const pts=robot.route.map(k=>P(robot.verts[k][0],robot.verts[k][1],.56))
        for(let i=1;i<pts.length;i++)line(pts[i-1],pts[i],teal,4)
      }
      if(s.theta>0||s.stage===4){
        // C-space with rotation: one grown slice per 30°, stacked by angle
        robot.slices.forEach((sl,k)=>{
          const y=1.6+k*.95
          const cur=k===s.theta
          for(const g2 of sl.polys)poly(g2.map(([x,yy])=>P(x,yy,y)),cur?ink+'14':undefined,cur?VERMILION:ink+(mode==='night'?'55':'45'),cur?2.2:1)
        })
        const [x0,y0]=xy(...P(0,100,1.6)),[x1,y1]=xy(...P(0,100,1.6+11*.95))
        c.strokeStyle=ink+'80';c.lineWidth=1;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke()
        if(!overview){text(x1,y1-14,'θ = 330°',('600 13px '+MONO),ink);text(x0-26,y0,'θ = 0°','600 13px '+MONO,ink)}
        const [cx,cy]=xy(...P(100,50,1.6+s.theta*.95))
        if(!overview)chip(cx+46,cy,'θ = '+robot.slices[s.theta].theta+'°',{color:VERMILION})
      }
      if(!overview){
        const [sx,sy]=xy(...P(robot.start[0],robot.start[1],.6)),[gx,gy]=xy(...P(robot.goal[0],robot.goal[1],.6))
        chip(sx,sy-26,'start',{id:'rv0'});chip(gx,gy+26,'goal',{id:'rv1'})
        const pent=robot.obstacles[0],oct=robot.obstacles[1]
        const mid=(q:number[][])=>[q.reduce((a,v)=>a+v[0],0)/q.length,q.reduce((a,v)=>a+v[1],0)/q.length]
        const [px,py]=mid(pent),[ox,oy]=mid(oct)
        const a=xy(...P(px,py,1.5)),o=xy(...P(ox,oy,1.5))
        text(a[0],a[1],'pentagon','500 13px '+MONO,ink);text(o[0],o[1],'octagon','500 13px '+MONO,ink)
        if(s.stage>=3){const r=xy(...P(robot.verts[robot.route[1]][0],robot.verts[robot.route[1]][1],.6));chip(r[0]+70,r[1]-18,'A* · '+robot.cost.toFixed(1),{color:teal})}
      }
    }
    // ------------------------------------------------------------ the lab
    const pos=sc.statePos
    if(on('lab')){
      const scale=ppu([0,0,0])
      const labFocus=!overview
      // ---- strokes first; labels claim space afterwards and paint on top
      if(labFocus&&sc.tide!==undefined){
        // the selection level of breadth-first or lowest-cost-first, as a dashed horizon
        const y=TREE_BASE+sc.tide*sc.unit
        const xs=pos.map(q=>q[0]),zs=pos.map(q=>q[2]),x0=Math.min(...xs)-1.5,x1=Math.max(...xs)+1.5,z0=Math.min(...zs)-1.5,z1=Math.max(...zs)+1.5
        poly([[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],teal+'0c',teal+'aa',1.2,[6,5])
        const [tx,ty]=xy(x1,y,z0)
        chip(tx+30,ty,(s.algo==='lcfs'?'cost ':'arcs ')+fmt(sc.tide),{color:teal,font:'600 13px '+MONO})
      }
      const arcs=drawnArcs(s)
      const bad=new Set(sc.m.consistent.map(([u,v])=>u+'-'+v))
      const chips:(()=>void)[]=[]
      // On a large graph only the states that matter now are named: start, goal, the current and
      // returned paths, the ends of the paths shown in the rack, and whatever is hovered.
      const big=g.n>12
      const hovered=b.hover??b.selected
      const keyStates=new Set<number>([s.start,s.goal])
      const keyArcs=new Set<string>()
      const along=(nodes:number[])=>{nodes.forEach((v,i)=>{keyStates.add(v);if(i)keyArcs.add(Math.min(nodes[i-1],v)+'-'+Math.max(nodes[i-1],v))})}
      if(sc.last!==undefined&&sc.last>=0)along(sc.run.paths[sc.last].nodes)
      if(sc.solution.length)along(sc.run.paths[sc.solution[0]].nodes)
      for(const q of sc.frontier.slice(0,RACK_N))keyStates.add(sc.run.paths[q].nodes.at(-1)!)
      if(hovered?.id.startsWith('s'))keyStates.add(Number(hovered.id.slice(1)))
      if(hovered?.id.startsWith('p')){const q=sc.run.paths[Number(hovered.id.slice(1))];if(q)along(q.nodes)}
      if(sc.m.island)for(const v of sc.m.island.path)keyStates.add(v)
      const named=(i:number)=>!big||keyStates.has(i)
      const arcNamed=(u:number,v:number)=>!big||keyArcs.has(Math.min(u,v)+'-'+Math.max(u,v))||hovered?.id==='a'+u+'-'+v||hovered?.id==='a'+v+'-'+u
      for(const a of arcs){
        const A=pos[a.u],B=pos[a.v]
        const [x0,y0]=xy(A[0],.4,A[2]),[x1,y1]=xy(B[0],.4,B[2])
        const len=Math.hypot(x1-x0,y1-y0),ang=Math.atan2(y1-y0,x1-x0)
        const r=Math.min(len*.3,.95*scale)
        const inc=(bad.has(a.u+'-'+a.v)||bad.has(a.v+'-'+a.u))&&(usesH(s.algo)||s.preset==='trap')
        if(inc){c.strokeStyle=VERMILION;c.lineWidth=2.5;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke()}
        if(p.directed&&len>30){
          arrow(x1-Math.cos(ang)*r,y1-Math.sin(ang)*r,ang,Math.max(4,Math.min(7,scale*.25)),inc?VERMILION:ink+'cc')
          if(a.back!==null)arrow(x0+Math.cos(ang)*r,y0+Math.sin(ang)*r,ang+Math.PI,Math.max(4,Math.min(7,scale*.25)),ink+'cc')
        }
        if(labFocus&&scale>12&&len>44&&(arcNamed(a.u,a.v)||inc))chips.push(()=>{
          const t=a.back!==null&&a.back!==a.cost?fmt(a.cost)+'/'+fmt(a.back):fmt(a.cost)
          chip((x0+x1)/2,(y0+y1)/2,t,{id:'a'+a.key,font:'500 13px '+MONO,pad:4,border:inc?VERMILION:a.rough?ink+'90':undefined,color:inc?VERMILION:ink})
        })
      }
      if(s.policy){
        for(let u=0;u<g.n;u++){
          const v=sc.m.policy[u]
          if(v<0)continue
          const A=pos[u],B=pos[v]
          const [x0,y0]=xy(A[0],.75,A[2]),[x1,y1]=xy(B[0],.75,B[2])
          const ang=Math.atan2(y1-y0,x1-x0),L=Math.hypot(x1-x0,y1-y0)
          c.strokeStyle=teal;c.lineWidth=3;c.beginPath();c.moveTo(x0+Math.cos(ang)*L*.18,y0+Math.sin(ang)*L*.18);c.lineTo(x0+Math.cos(ang)*L*.62,y0+Math.sin(ang)*L*.62);c.stroke()
          arrow(x0+Math.cos(ang)*L*.66,y0+Math.sin(ang)*L*.66,ang,7,teal)
        }
      }
      if(sc.m.island&&sc.m.island.path.length){
        const pts=sc.m.island.path.map(i=>[pos[i][0],1.0,pos[i][2]] as [number,number,number])
        for(let i=1;i<pts.length;i++)line(pts[i-1],pts[i],'#B07A1E',3.5,[7,4])
      }
      if(sc.solution.length){
        const q=sc.run.paths[sc.solution[0]]
        const pts=q.nodes.map(i=>[pos[i][0],.9,pos[i][2]] as [number,number,number])
        for(let i=1;i<pts.length;i++)line(pts[i-1],pts[i],teal,4.5)
      }
      if(labFocus){
        // stems: every path stands on the state where it ends
        for(const tp of sc.tree){
          const q=sc.run.paths[tp.pid],end=q.nodes.at(-1)!
          if(tp.status==='discarded'){
            // a pruned path: a faint thin stroke from its parent, no object of its own
            const par=sc.tree.find(x=>x.pid===q.parent)
            if(par)line(par.at,tp.at,(big?ink+'1c':VERMILION+'70'),1,[1,3])
            continue
          }
          if(big&&tp.status!=='current'&&tp.status!=='solution'&&!(tp.status==='frontier'))continue
          line(tp.at,[pos[end][0],.8,pos[end][2]],ink+(tp.status==='current'?'aa':big?'1c':'26'),1,[2,3])
        }
        const solid=new Set(sc.solution)
        for(const tp of sc.tree){
          const q=sc.run.paths[tp.pid]
          if(solid.has(tp.pid)&&q.parent>=0){
            const par=sc.tree.find(x=>x.pid===q.parent)
            if(par)line(par.at,tp.at,teal,3.5)
          }
        }
      }
      // ---- labels, in order of importance
      for(let i=0;i<g.n;i++){
        if(!labFocus&&(scale<5||big))continue
        if(!named(i))continue
        const [x,y]=xy(pos[i][0],i===s.goal?1.15:.75,pos[i][2])
        const f=labFocus?Math.max(13,Math.min(18,scale*.62)):13
        c.font='700 '+f+'px '+MONO
        const name=p.names[i]
        const tw=c.measureText(name).width
        const r:Rect=[x-tw/2-1,y-f/2,x+tw/2+1,y+f/2]
        if(free(r)){placed.push(r);c.fillStyle=ink;c.fillText(name,x,y+1);b.labels.push({x:x-tw/2-3,y,w:tw+6,id:'s'+i})}
      }
      if(labFocus){
        const flag=(i:number,t:string)=>{const [x,y]=xy(pos[i][0],i===s.goal?1.1:.7,pos[i][2]);chip(x,y-Math.max(24,scale*1.05),t,{id:'s'+i,bg:ink,color:panel,border:'none',font:'700 13px '+UI})}
        flag(s.start,s.backward?'goal (backward)':'start');flag(s.goal,s.backward?'start (backward)':'goal')
        const rack=b.blocks.get('rack')
        if(rack){
          const spec=rack.spec
          for(let i=0;i<RACK_N;i++){
            const {pos:cp,size}=cell(spec,i)
            const [x,y]=project(cp.clone().add(new T.Vector3(0,0,size.z/2)))
            const wpx=ppu([cp.x,cp.y,cp.z])*size.x
            const q=sc.frontier[i]
            placed.push([x-wpx/2,y-16,x+wpx/2,y+16])
            if(q===undefined){if(i===0){c.font='500 13px '+MONO;c.fillStyle=dim;c.fillText(sc.t>=sc.total&&!sc.frontier.length?'empty':'',x,y)}continue}
            if(i===RACK_N-1&&sc.frontier.length>RACK_N){c.font='600 13px '+MONO;c.fillStyle=ink;c.fillText('+'+(sc.frontier.length-RACK_N+1)+' more',x,y);continue}
            const path=sc.run.paths[q]
            let t=label(g,path.nodes)
            c.font='600 13px '+MONO
            while(c.measureText(t).width>wpx-8&&t.length>2)t='…'+t.slice(2)
            if(wpx<26)continue
            const kname=keyName(s),key=kname==='arcs'?path.nodes.length-1:Number(spec.values[i])
            c.fillStyle=path.side===1?teal:ink;c.fillText(t,x,y-8)
            c.font='500 13px '+MONO;c.fillStyle=dim;c.fillText(kname==='arcs'?(path.nodes.length-1)+' arc'+(path.nodes.length===2?'':'s'):kname+' '+fmt(key),x,y+9)
            if(i===0){c.fillStyle=teal;c.fillRect(x-wpx/2+5,y+18,wpx-10,3)}
          }
          const left=cell(spec,0),right=cell(spec,RACK_N-1)
          const [lx,ly]=project(left.pos.clone().add(new T.Vector3(-left.size.x/2,left.size.y/2+.35,0)))
          const [cx,cy]=project(right.pos.clone().add(new T.Vector3(right.size.x/2,right.size.y/2+.35,0)))
          const kind=s.algo==='bfs'||s.algo==='bibfs'?'queue · oldest out first':s.algo==='lcfs'||s.algo==='greedy'||s.algo==='astar'?'priority queue · lowest '+keyName(s)+' out first':'stack · newest out first'
          c.textAlign='left';c.font='600 13px '+UI;c.strokeStyle=panel;c.lineWidth=4;c.lineJoin='round'
          c.strokeText('Frontier  ·  '+kind,lx,ly-8);c.fillStyle=ink;c.fillText('Frontier  ·  '+kind,lx,ly-8)
          const ex=countExpanded(sc)
          const msg='expanded '+ex+'  ·  frontier '+sc.frontier.length+(sc.bound!==undefined&&isFinite(sc.bound)&&s.algo==='bnb'?'  ·  bound '+fmt(sc.bound):sc.bound!==undefined&&s.algo==='id'?'  ·  depth bound '+sc.bound:'')
          c.textAlign='right';c.font='600 13px '+MONO
          c.strokeText(msg,cx,cy-8);c.fillStyle=ink;c.fillText(msg,cx,cy-8)
          c.textAlign='center'
          placed.push([lx,ly-18,cx,ly+2])
        }
        // ruler ticks
        const step=sc.metric==='arcs'?Math.max(1,niceStep((TREE_TOP-TREE_BASE)/sc.unit/7)):niceStep((TREE_TOP-TREE_BASE)/sc.unit/6)
        const [rx,rz]=sc.ruler
        for(let v=0;TREE_BASE+v*sc.unit<=TREE_TOP+.01;v+=step){
          const [x,y]=xy(rx,TREE_BASE+v*sc.unit,rz)
          c.strokeStyle=ink+'80';c.lineWidth=1;c.beginPath();c.moveTo(x-4,y);c.lineTo(x+4,y);c.stroke()
          text(x-16,y,fmt(v),'500 13px '+MONO,dim,false)
        }
        const [x,y]=xy(rx,TREE_TOP+1.4,rz)
        chip(x,y,sc.metric==='arcs'?'arcs ↑':'cost ↑',{font:'600 13px '+UI})
        for(const f of chips)f()
        if(usesH(s.algo)||s.hscale!==1||s.policy)for(let i=0;i<g.n;i++){
          if(scale<12)break
          if(!named(i))continue
          const [x,y]=xy(pos[i][0],.4,pos[i][2])
          const hv=s.policy?sc.m.ctg[i]:g.h[i]*s.hscale
          const t=(s.policy?'':'h ')+fmt(hv)
          chip(x+Math.max(26,scale*1.1),y+Math.max(14,scale*.6),t,{font:'500 13px '+MONO,pad:4,color:s.policy?teal:sc.m.admissible.includes(i)?VERMILION:ink,border:'none',bg:panel+'e6'})
        }
        if(ppu([0,8,0])>15)for(const tp of sc.tree){
          if(tp.status!=='expanded'&&tp.status!=='solution'&&tp.status!=='current'||!tp.order)continue
          if(big)continue
          const [x,y]=xy(tp.at[0],tp.at[1],tp.at[2])
          chip(x+14,y-11,String(tp.order),{font:'500 13px '+MONO,pad:3,border:'none',bg:panel+'d8',color:dim,id:'p'+tp.pid})
        }
      }
    }
    // ------------------------------------------------------------ heuristic bench and road map
    if(on('heur')&&!overview){
      const hb=b.blocks.get('hpair')?.spec
      if(hb){
        const n=hb.cols/2
        for(let i=0;i<n;i++){
          const a=cell(hb,2*i),bb=cell(hb,2*i+1)
          const [x,y]=xy((a.pos.x+bb.pos.x)/2,0,a.pos.z+.9)
          text(x,y+8,p.names[i],'700 13px '+MONO,ink,true)
          const hv=g.h[i]*(s.backward?0:s.hscale),cv=sc.m.ctg[i]
          const [ax,ay]=xy(a.pos.x,a.size.y+.25,a.pos.z),[bx,by]=xy(bb.pos.x,bb.size.y+.25,bb.pos.z)
          if(sc.m.admissible.includes(i))excess(a.pos.x,a.pos.z,a.size.x,a.size.z,Math.max(0,isFinite(cv)?cv:0)*sc.heurScale,a.size.y)
          if(ppu([a.pos.x,0,a.pos.z])*a.size.x>14){
            text(ax,ay-6,fmt(hv),'600 13px '+MONO,sc.m.admissible.includes(i)?VERMILION:teal)
            text(bx,by-6,isFinite(cv)?fmt(cv):'∞','600 13px '+MONO,ink)
          }
        }
        const bad=sc.m.admissible.length,inc=sc.m.consistent.length
        key([{sw:teal,text:'h(n)'+(s.hscale!==1?' × '+(s.hscale===.5?'½':s.hscale):'')},{sw:'hollow',text:'cost_to_goal(n), exact'},
          {color:bad?VERMILION:teal,text:bad?'Not admissible: h too high at '+sc.m.admissible.map(i=>p.names[i]).join(' '):'Admissible: every h ≤ cost_to_goal'},
          {color:inc?VERMILION:dim,text:inc?'Inconsistent on '+sc.m.consistent.slice(0,5).map(([u,v])=>p.names[u]+'→'+p.names[v]).join(' ')+(inc>5?' …':''):'Consistent: h(n) ≤ cost(n,m) + h(m) on every arc'}])
      }
    }
    if(on('road')&&!overview){
      for(let i=0;i<road.names.length;i++){
        const [x,y]=xy(...townXZ(i))
        chip(x,y+22,road.names[i],{id:'r'+i,font:'600 13px '+MONO,border:'none',bg:panel+'e0',color:sc.roadM.over[i]?VERMILION:ink})
      }
      road.roads.forEach(r=>{
        const A=townXZ(r.a),B=townXZ(r.b)
        const [x,y]=xy((A[0]+B[0])/2,.3,(A[2]+B[2])/2)
        chip(x,y,String(r.mph),{font:'500 13px '+MONO,pad:3,color:dim})
      })
      const rb=b.blocks.get('rpair')?.spec
      if(rb){
        for(let i=0;i<8;i++){
          const a=cell(rb,2*i),bb=cell(rb,2*i+1)
          if(sc.roadM.over[i])excess(a.pos.x,a.pos.z,a.size.x,a.size.z,bb.size.y,a.size.y)
          const [x,y]=xy((a.pos.x+bb.pos.x)/2,0,a.pos.z+.9)
          text(x,y+8,road.names[i].slice(0,5),'600 13px '+MONO,ink)
        }
        const over=sc.roadM.over.some(Boolean)
        key([{sw:teal,text:'straight line ÷ '+s.speed+' mph'},{sw:'hollow',text:'fastest real time'},
          {color:over?VERMILION:teal,text:over?'Too high at '+road.names.filter((_,i)=>sc.roadM.over[i]).join(', ')+': not admissible':'Never above the fastest time: admissible'}])
      }
    }
    // ------------------------------------------------------------ the race
    if(on('race')&&!overview){
      const rc=b.blocks.get('race')?.spec,rb=b.blocks.get('rbars')?.spec
      if(rc&&rb){
        const n=rc.cols
        sc.race.forEach((lane,k)=>{
          const a=cell(rc,k*n)
          const [x,y]=xy(a.pos.x-a.size.x/2-.3,0,a.pos.z)
          const nm=algos.find(q=>q.id===lane.algo)!.short
          c.font='600 13px '+MONO
          text(x-12-c.measureText(nm).width/2,y,nm,'600 13px '+MONO,lane.algo===s.algo?teal:ink,true,true)
          const t1=cell(rb,2*k),t2=cell(rb,2*k+1)
          const [ex,ey]=xy(t1.pos.x,t1.size.y+.3,t1.pos.z),[fx,fy]=xy(t2.pos.x,t2.size.y+.3,t2.pos.z)
          const r=lane.run
          text(ex,ey-8,String(r.expanded)+(r.halted?'':'+'),'600 13px '+MONO,r.halted?ink:VERMILION,true,true)
          text(fx,fy-8,String(r.maxFrontier),'500 13px '+MONO,dim)
          const [rx,ry]=xy(t2.pos.x+1.4,0,t2.pos.z)
          const res=!r.halted?'did not halt':r.result===null?'no path':'cost '+fmt(r.paths[r.result].cost)+(Math.abs(r.paths[r.result].cost-sc.m.opt)<1e-9?' ✓':'')
          c.font='600 13px '+MONO
          text(rx+12+c.measureText(res).width/2,ry,res,'600 13px '+MONO,!r.halted||r.result===null?VERMILION:Math.abs(r.paths[r.result].cost-sc.m.opt)<1e-9?teal:ink,true,true)
        })
        for(let i=0;i<n;i++){
          const a=cell(rc,i)
          const [x,y]=xy(a.pos.x,0,a.pos.z-a.size.z/2-.4)
          if(ppu([a.pos.x,0,a.pos.z])*a.size.x>11)text(x,y-6,p.names[i],'600 13px '+MONO,dim,false)
        }
        const h1=cell(rb,0),h2=cell(rb,1)
        const [x1,y1]=xy(h1.pos.x,0,h1.pos.z-1.2),[x2,y2]=xy(h2.pos.x,0,h2.pos.z-1.2)
        void x1;void y1;void x2;void y2
        const [bx,by]=xy(rb.at[0],0,rb.at[2]+rb.size[1]/2+.8)
        text(bx,by+6,'teal expanded · grey max frontier','600 13px '+UI,ink,true,true)
      }
    }
    // ------------------------------------------------------------ the locator
    const miniKey=mode+[...focus].join('.')+s.preset+s.stage
    if(miniKey!==lastMini){
      lastMini=miniKey
      const m=mini.getContext('2d')!
      m.clearRect(0,0,mini.width,mini.height)
      const X=(x:number)=>mini.width/2+x*3.2,Y=(z:number)=>mini.height/2+(z-7)*3.2
      for(const {spec} of b.blocks.values()){
        if(spec.id.startsWith('p')||spec.id==='ruler')continue
        const lit=overview||focus.has(spec.id)
        m.globalAlpha=lit?1:.35
        m.fillStyle=m.strokeStyle=focus.has(spec.id)?teal:ink
        if(spec.values.length===1&&spec.size[0]>3){m.lineWidth=1.5;m.strokeRect(X(spec.at[0]-spec.size[0]/2),Y(spec.at[2]-spec.size[1]/2),spec.size[0]*3.2,spec.size[1]*3.2);continue}
        if(spec.id==='rack'){m.fillRect(X(spec.at[0]-spec.size[0]/2),Y(spec.at[2])-1.5,spec.size[0]*3.2,3);continue}
        for(let i=0;i<spec.values.length;i++){
          const {pos:cp,size}=cell(spec,i)
          const sx=Math.max(2,size.x*3.2),sz=Math.max(2,size.z*3.2)
          m.fillRect(X(cp.x)-sx/2,Y(cp.z)-sz/2,sx,sz)
        }
      }
      m.globalAlpha=1
    }
    void ROBOT_SCALE
  }
}
function convex(p:[number,number][]){
  const pts=p.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  const cross=(o:number[],a:number[],b:number[])=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
  const lo:[number,number][]=[],up:[number,number][]=[]
  for(const q of pts){while(lo.length>=2&&cross(lo[lo.length-2],lo[lo.length-1],q)<=0)lo.pop();lo.push(q)}
  for(const q of pts.reverse()){while(up.length>=2&&cross(up[up.length-2],up[up.length-1],q)<=0)up.pop();up.push(q)}
  return [...lo.slice(0,-1),...up.slice(0,-1)]
}
function niceStep(x:number){const e=Math.pow(10,Math.floor(Math.log10(x))),f=x/e;return (f<1.5?1:f<3.5?2:f<7.5?5:10)*e}
export function countExpanded(sc:Scene){
  let k=0
  for(let i=0;i<sc.t;i++){const e=sc.run.events[i];if(e.kind==='expand'||e.kind==='dead'||e.kind==='meet'||(e.kind==='bound'&&sc.s.algo==='id'))k++}
  return k
}
export {fmt,hours,ZONE}
