import {Vector3,type InstancedMesh,type MeshStandardMaterial,type Color} from 'three'
import {cell,type Block,type World,type Ref} from '../../../engine/index.ts'
import {charts} from './plates.ts'

type Point={x:number,y:number}
type Entry={spec:Block,mesh:InstancedMesh}
// This adapter places labels in the existing picking surface. Project from
// the displaced instance, so a label travels with its actual cell on orbit.
interface Overlay {
  paint:()=>void
  project:(v:Vector3)=>Point
  blocks:Map<string,Entry>
  w:number;h:number;ctx:CanvasRenderingContext2D
  links:Map<string,{line:{material:{color:Color}}}>
  labels:(Point&{w:number,id:string})[]
  colors:{ink:string,panel:string,focus:string}
  hover?:Ref;selected?:Ref
  mode:string
  flight?:unknown
}
export function annotate(world:World,state:()=>{home:boolean,layout:string,selected:number}){
  const layer=world as unknown as Overlay
  if(!layer.paint||!layer.project||!layer.ctx)return
  const standard=layer.paint.bind(layer)
  const foreground=new Set(['order','B.h','B.d','B.v','B.pwin','source','h','ctx','pwin','sA','tA','xA','pairs','corpus','fork','tree','ppl','bleu','paper'])
  layer.paint=()=>{
    const {home,layout,selected}=state()
    const ids=layout.split(/[ /]/)
    const special=ids.some(id=>charts[id])
    const meters=ids.filter(id=>['parents','branches','fork','best','odds'].includes(id))
    const night=layer.mode==='night'
    for(const [key,e] of layer.blocks){
      const mat=e.mesh.material as MeshStandardMaterial&{mapsUniforms?:{dim:{value:number}}}
      if(home&&mat.mapsUniforms&&!foreground.has(key)&&layer.hover?.id!==key)mat.mapsUniforms.dim.value=1
      const rest=e.spec.quantity==='rest'
      const glow=night?(e.spec.quantity==='custom'?'#284176':rest?'#343639':'#000000')
        :rest?'#A9A79F':'#000000'
      mat.emissive?.set(glow)
    }
    for(const {line} of layer.links.values())line.material.color.set(night?'#A2BDF0':'#3C5A99')
    if(layer.flight||!home&&!special){
      standard()
      if(layer.flight||!ids.includes('ray')&&!meters.length)return
    }else{
      layer.ctx.clearRect(0,0,layer.w,layer.h)
      layer.labels=[]
    }
    const c=layer.ctx,{ink,panel,focus}=layer.colors
    const navy=layer.mode==='light'?'#3C5A99':'#AFC6F5'
    const mono='ui-monospace, "SF Mono", Menlo, monospace'
    const serif='Charter, "Iowan Old Style", Georgia, serif'
    const active=(layer.hover??layer.selected)?.id
    const entry=(id:string)=>layer.blocks.get(id)!
    const point=(id:string,x=0,y=0,z=0)=>{
      const e=entry(id)
      return layer.project(new Vector3(...e.spec.at).add(e.mesh.position).add(new Vector3(x,y,z)))
    }
    function rule(a:Point,b:Point,color=ink,width=1,opacity=.52){
      c.save();c.globalAlpha=opacity;c.lineWidth=width;c.strokeStyle=color
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();c.restore()
    }
    function label(id:string,p:Point,text:string,size=13,heading=false,box=true,emph=false,dy=0){
      c.font=heading?'600 '+size+'px '+serif:'500 '+size+'px '+mono
      const w=Math.ceil(c.measureText(text).width)+(home&&!heading?4:10),h=size+6
      const x=Math.round(p.x-w/2),y=Math.round(p.y)+dy
      if(x<1||x+w>layer.w-1||y<h/2||y>layer.h-h/2)return
      if(layer.labels.some(l=>Math.abs(l.y-y)<h-2&&x+w>l.x&&x<l.x+l.w))return
      if(box){
        c.fillStyle=panel;c.beginPath();c.roundRect(x,y-h/2,w,h,3);c.fill()
        if(heading||emph){c.strokeStyle=emph?navy:ink;c.globalAlpha=emph?.85:.14;c.stroke();c.globalAlpha=1}
      }
      if(active===id){c.fillStyle=focus;c.fillRect(x+3,y+h/2-3,w-6,2)}
      c.fillStyle=ink;c.fillText(text,x+w/2,y+.5)
      layer.labels.push({id,x,y,w})
    }
    function row(id:string,showPicked=false){
      const b=entry(id).spec
      const cents=Array.from(b.values,(_,j)=>layer.project(cell(b,j).pos.add(entry(id).mesh.position)))
      // A small orbit can bring the two longest consecutive words together.
      // Measure their actual extent, and stagger only if they would touch.
      const small=home&&cents.some((p,i)=>i>0&&Math.abs(p.x-cents[i-1].x)<55)
      c.font='500 '+(small?12:13)+'px '+mono
      const widths=Array.from(b.values,(v,i)=>c.measureText(b.caption!(i,v)).width+6)
      const stagger=home&&cents.some((p,i)=>i>0&&Math.abs(p.x-cents[i-1].x)<(widths[i-1]+widths[i])/2)
      for(let j=0;j<b.values.length;j++){
        const p=cents[j]
        const text=b.caption!(j,b.values[j])
        label(id,p,text,small?12:13,false,true,showPicked&&j===selected,stagger?(j%2?11:-11):0)
      }
    }
    function axis(id:string){
      const r=entry(id).spec.size[0]/2
      const a=point(id,-r,-1.34),b=point(id,r,-1.34)
      rule(a,b,navy,1.3,.85)
      const angle=Math.atan2(b.y-a.y,b.x-a.x)
      for(const s of [-1,1])rule(b,{x:b.x-8*Math.cos(angle+s*.45),y:b.y-8*Math.sin(angle+s*.45)},navy,1.3,.9)
    }
    c.save();c.textAlign='center';c.textBaseline='middle'
    if(home){
      const title=layer.w>920?20:17
      label('B.v',point('B.v',0,5.65),'Bottleneck · v',17,true,true,true)
      const edge=point('B.v',0,2.03),top=point('B.v',0,5.65)
      rule(edge,{x:top.x,y:top.y+11},navy,1.15,.94)
      const left=point('B.h',0,5.65)
      label('B.h',left,top.x-left.x<170?'Fixed state':'Fixed state · encoder',title,true)
      label('ctx',point('h',-5,9.6),'Attention',title,true)
      label('sA',point('sA',0,6.6),'Transformer',title,true)
      for(const [id,name] of [['sA','Source · full'],['tA','Target · causal'],['xA','Cross-attention']]){
        label(id,point(id,0,-4.88),id==='tA'&&entry(id).spec.label==='Mask removed'?'Target · open':name)
      }
      for(const id of ['order','B.pwin','source','pwin']){axis(id);row(id,id==='pwin')}
      label('B.d',point('B.d',0,5.65),'Decoder',title,true)
      label('order',point('order',0,-2.46),entry('order').spec.label==='Reversed input'?'Reversed source →':'Source →',13)
      label('B.pwin',point('B.pwin',0,-2.46),'Target →',13)
      for(const [id,x,y,text] of [['corpus',-1.8,3.07,'Bitext'],['tree',0,1.7,'Search'],['bleu',0,4.94,'Evaluation']] as const)
        label(id,point(id,x,y),text,14,true)
    }else if(special){
      for(const id of ids){
        const b=entry(id).spec,chart=charts[id]
        const r=b.size[0]/2
        if(chart){
          const max=Math.max(...Array.from(b.values, (v,i)=>b.height!(i,v)))
          const head=point(id,0,max)
          const name=chart.title
          if(name)label(id,head,name,16,true,true,false,-46)
          rule(point(id,-r),point(id,r),ink,1,.73)
          for(let i=0;i<b.cols;i++){
            const x=((i+.5)/b.cols-.5)*2*r
            const v=b.values[i],p=point(id,x,b.height!(i,v))
            label(id,p,id==='loss'&&v<.01?'<0.01':String(+v.toFixed(3)),14,false,true,false,-15)
            if(chart.labels[i])label(id,point(id,x),chart.labels[i],13,false,true,false,17)
          }


        }else if(id==='base'||id==='rev'){
          const a=point(id,-r),z=point(id,r)
          rule(a,z)
          label(id,point(id,0,1.95),b.label+'  ·  0 → 900 updates',13)
        }else{
          const title=point(id,0,b.size[1]/2)
          label(id,title,id==='utility'?'Candidate similarity · A, B, C':b.label,13,false,true,false,-17)
          row(id)
          if(id==='utility'){
            for(let i=0;i<b.values.length;i++){
              const x=(i%3-1)*3.6-1.28,y=2.25-Math.floor(i/3)*3
              rule(point(id,x,y,.18),point(id,x+2.56,y,.18),ink,2,.19)
              rule(point(id,x,y,.18),point(id,x+2.56*b.values[i],y,.18),navy,5,1)
            }
          }
          if(id.startsWith('grams')){
            for(let i=0;i<b.cols;i++){
              const x=b.size[0]*((i+.5)/b.cols-.5),d=r/b.cols*.82
              rule(point(id,x-d,-.76),point(id,x+d,-.76),b.values[i]?navy:'#E2452B',b.values[i]?2:5,1)
            }
          }
        }
      }
    }else if(ids.includes('ray')){
      const b=entry('ray').spec
      for(let i=0;i<b.cols;i++){
        const step=b.size[0]/b.cols,x=step*(i+.04-b.cols/2)
        const a=point('ray',x,-b.size[1]*.44)
        rule(a,point('ray',x+step*.92*b.values[i],-b.size[1]*.44),navy,5,1)
      }
    }
    // Keep the same 0–1 scale across children, even for completed prefixes.
    for(const id of meters){
      const b=entry(id).spec
      for(let i=0;i<b.values.length;i++){
        const {pos,size}=cell(b,i)
        pos.add(entry(id).mesh.position).add(new Vector3(-size.x*.46,-size.y*.40,size.z/2))
        const a=layer.project(pos.clone())
        const end=(v:number)=>layer.project(pos.clone().add(new Vector3(size.x*.92*v,0,0)))
        rule(a,end(1),navy,1,.25)
        if(b.values[i]>0)rule(a,end(b.values[i]),navy,3,1)
      }
    }
    c.restore()
  }
}
