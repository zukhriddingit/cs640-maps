import * as T from 'three'
import type {Block} from '../../../engine/types.ts'

export type Plate={spec:Block,mesh:T.InstancedMesh<T.BufferGeometry,T.MeshStandardMaterial>,shadow:T.Mesh,peak:number,box:T.Box3}
const measured=new Set('bitext mono counts post next lex opts features cover bad good bayes events first second mbr matches bleu grams cf cross causal curve loss'.split(' '))

// Per-instance meter along the lower edge. It follows the perspective of its
// own card, including while the camera or the underlying model is moving.
export function finishPlate({spec:b,mesh,peak}:Plate){
  const m=mesh.material
  if(!m.userData.paper){
    const shader=m.onBeforeCompile.bind(m)
    m.userData.paper=true
    m.customProgramCacheKey=()=> 'mt19-edge'
    m.onBeforeCompile=(s,r)=>{
      shader(s,r)
      s.vertexShader='attribute vec4 meter; varying vec4 mt; varying float face;\n'+s.vertexShader
        .replace('coords=uv;', 'coords=uv; mt=meter; face=normal.z;')
      s.fragmentShader='varying vec4 mt; varying float face;\n'+s.fragmentShader.replace(
        'float bright=dot(outgoingLight',`
        bool night=ground.r<.1;
        vec3 ivory=night?vec3(.020,.024,.031):vec3(1.);
        vec3 brass=night?vec3(.77,.443,.075):vec3(.434,.195,.013);
        // Keep normal lighting on the sides and soften the ambient shadow on paper.
        vec3 side=night?vec3(.012,.014,.021):(.705+.21*min(outgoingLight.r,1.))*vec3(1.,.985,.946);
        outgoingLight=abs(face)>.9?ivory:side;
        float nearDetail=smoothstep(17.,24.,smallest);
        float fine=mt.y*(1.-nearDetail);
        if(abs(face)>.9){
          outgoingLight=mix(outgoingLight,ink,pow(abs(mt.x),.72)*fine);
          float available=1.-fine;
          if(mt.w>.5 && mt.w<1.5){
            float width=clamp(4.*duv.y,.075,.18);
            float band=1.-smoothstep(width*.5-duv.y*.35,width*.5+duv.y*.35,abs(coords.y-.167));
            float x=mt.x<0.?1.-coords.x:coords.x;
            float track=smoothstep(.08-duv.x,.08+duv.x,x)*(1.-smoothstep(.92-duv.x,.92+duv.x,x));
            float amt=1.-smoothstep(.08+.84*abs(mt.x)-duv.x*.45,.08+.84*abs(mt.x)+duv.x*.45,x);
            vec3 background=mix(ivory,ink,night?.095:.11);
            outgoingLight=mix(outgoingLight,mix(background,brass,amt),track*band*available);
          }
          if(mt.w>1.5){
            float col=1.-smoothstep(.14-duv.x*.5,.14+duv.x*.5,abs(coords.x-.5));
            float ht=1.-smoothstep(.08+.56*mt.x-duv.y*.5,.08+.56*mt.x+duv.y*.5,coords.y);
            outgoingLight=mix(outgoingLight,brass,col*ht*step(.08,coords.y));
          }
          if(mt.z>.5 && coords.x+coords.y>1.76)outgoingLight=vec3(.76,.06,.028);
          edge*=night?.48:.86;
        }
        if(dim>.5){outgoingLight=mix(ground,ink,.13);edge*=.5;}
        float bright=dot(outgoingLight`)
        .replace('mix(base,mix(neutral,grey,.36),.25)','mix(base,gl_FragColor.rgb,.24)')
    }
    m.needsUpdate=true
  }
  const id=b.id,scale=b.max??peak
  const a=new Float32Array(mesh.count*4)
  const values=Array.from(b.values),min=Math.min(...values),range=Math.max(...values)-min
  const chart=id==='events'||id==='curve'
  const flag=id==='loss'||id==='grams'||id==='links'||id==='rects'||id==='first'||id==='second'
  const enabled=measured.has(id)||/^b[0-5]$/.test(id)
  for(let i=0;i<mesh.count;i++){
    const v=b.values[i]
    const caption=flag?b.caption?.(i,v)??'':''
    a[i*4]=id==='curve'?(v-min)/(range||1):id==='bayes'?v/(Math.max(...values)||1):v/(scale||1)
    a[i*4+1]=id==='lex'||id==='links'?1:0
    a[i*4+2]=+(caption.includes('×'))
    a[i*4+3]=chart?2:enabled?1:0
  }
  const attr=mesh.geometry.getAttribute('meter')
  if(attr){attr.array.set(a);attr.needsUpdate=true}
  else mesh.geometry.setAttribute('meter',new T.InstancedBufferAttribute(a,4))
}

// Horizontal rollers hold the probability cloth. Their teeth correspond to
// actual French types. The other decks have page spines for their stored plates.
export function furniture(scene:T.Scene,cols:number){
  const all=new T.Group()
  scene.add(all)
  const fill=new T.MeshStandardMaterial({roughness:1}),end=new T.MeshStandardMaterial({roughness:.9})
  const page=new T.MeshBasicMaterial()
  const line=new T.LineBasicMaterial({transparent:true})
  function shape(g:T.BufferGeometry,x:number,y:number,z:number,trim=false){
    const obj=new T.Mesh<T.BufferGeometry,T.Material>(g,trim?end:fill)
    all.add(obj);obj.position.set(x,y,z)
    const edges=new T.LineSegments(new T.EdgesGeometry(g,30),line)
    obj.add(edges)
    return obj
  }
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,trim=false)=>shape(new T.BoxGeometry(w,h,d),x,y,z,trim)
  const roll=(x:number,y:number,z:number,r:number,length:number,trim=false)=>{
    shape(new T.CylinderGeometry(r,r,length,40).rotateZ(Math.PI/2),x,y,z,trim)
  }
  for(const sign of [-1,1]){
    const y=10+sign*11.55
    roll(-16,y,-.5,1.12,20.9)
    roll(-16,y,-.5,.46,24.4,true)
    for(const dir of [-1,1]){
      roll(-16+dir*9.66,y,-.5,1.37,.55,true)
      roll(-16+dir*10.62,y,-.5,1.6,.9)
      roll(-16+dir*11.18,y,-.5,.85,.46,true)
    }
    for(let j=0;j<cols;j++)box(-25+(j+.5)*18/cols,y-sign*.74,.42,.095,.63,.09,true)
    box(-16+sign*10.45,10,-.86,.76,23,1.05)
    box(-16+sign*10.45,-2.7,-.95,2,1.1,4.7)
  }
  box(-16,10,-.34,18.6,21.5,.52)
  for(const [x,y,w,h,leaves] of [[-43,10,17,11,7],[-43,-19,17,8,3],[9.5,10,16,13,3],[8,-18,18,9,1],[42,-21,26,10.6,2]]){
    for(let i=0;i<leaves;i++)box(x,y,-1.06-i*.86,w+.4,h+.4,.61).material=page
  }
  return (night:boolean,overview:boolean)=>{
    all.visible=overview
    page.color.set(night?'#252934':'#F9F6F0')
    fill.color.set(night?'#435063':'#fffdf6')
    end.color.set(night?'#DFA94B':'#B07A1E')
    line.color.set(night?'#ECE8DF':'#413524')
    line.opacity=night?.48:.68
  }
}
