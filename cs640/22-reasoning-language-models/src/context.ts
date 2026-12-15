import type {World,Block,Path,View} from '../../../engine/index.ts'
import {files,bridge} from './architecture.ts'

// Coordinates stay in the home layout while the real cards move out for comparison.
export function context(world:World,canvas:HTMLCanvasElement){
  let blocks:Block[]=[],paths:Path[]=[],focus=new Set<string>()
  const c=canvas.getContext('2d')!
  const pos=([x,y,z]:number[])=>[87+(x-.055*z)*1.57,73-(y-.71*z)*1.12] as const
  function locate(){
    c.clearRect(0,0,348,208);c.save();c.scale(2,2)
    const nodes=new Map(blocks.map(b=>[b.id,b]))
    const point=(id:string,i=0)=>{
      const b=nodes.get(id)!,[x,y,z]=b.at
      return pos([x,y+(b.cols===1?b.size[1]*(.5-(i+.5)/b.values.length):0),z])
    }
    for(const p of paths){
      c.strokeStyle='#7A3E6E';c.globalAlpha=.4;c.lineWidth=.8
      c.beginPath();c.moveTo(...point(p.from.id,p.from.index));c.lineTo(...point(p.to.id,p.to.index));c.stroke()
    }
    function outline(x:number,y:number,w:number,h:number,on:boolean){
      c.globalAlpha=on||!focus.size?1:.68
      c.strokeStyle=on?'#FFB800':'#534D46';c.lineWidth=on?2:1
      c.fillStyle='#fff';c.fillRect(x-w/2,y-h/2,w,h);c.strokeRect(x-w/2,y-h/2,w,h)
    }
    for(const f of files){
      const [x,y]=pos([...f.at])
      outline(x,y,f.width*1.46,8,f.ids.some(id=>focus.has(id)))
    }
    for(const id of bridge){
      const b=nodes.get(id)
      if(!b)continue
      const [x,y]=pos(b.at)
      outline(x,y,b.size[0]*(1-(b.gap??0))*1.4,b.size[1]*1.22,focus.has(id))
    }
    c.restore()
  }
  const frame=world.frame.bind(world)
  world.frame=(v:View={},instant=false)=>{
    focus=new Set(v.focus??v.ids);locate()
    const group=v.ids?.map(id=>blocks.find(b=>b.id===id))
    // Move a picked sheet clear of its file. “Frame inputs” fans the real
    // source sheets into separate rows rather than stacking their outlines.
    if(!v.layout&&group?.length&&group.every(b=>b&&!bridge.includes(b.id))){
      const [x,,z]=group[0]!.at
      const layout:NonNullable<View['layout']>={}
      let y=group.length===1?10:1
      for(const b of group){
        layout[b!.id]=[x,y+b!.size[1]/2,z+5]
        y+=b!.size[1]+2.45
      }
      v={...v,layout,direction:[.13,.32,1]}
    }
    frame(v,instant)
  }
  return (b:Block[],p:Path[])=>{blocks=b;paths=p;locate()}
}
