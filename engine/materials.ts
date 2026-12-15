import * as T from 'three'

export function surface(sphere:boolean){
  const mat=new T.MeshStandardMaterial({roughness:.98,metalness:0})
  const uniforms={
    ink:{value:new T.Color()},ground:{value:new T.Color()},focus:{value:new T.Color()},
    scan:{value:-1},dim:{value:0},emphasis:{value:0},pixel:{value:1},roundCell:{value:sphere}
  }
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='attribute float progress; varying float phase; varying vec2 coords;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n phase=progress; coords=uv;')
    shader.fragmentShader=`
      varying float phase;
      varying vec2 coords;
      uniform vec3 ink, ground, focus;
      uniform float dim, emphasis, scan, pixel;
      uniform bool roundCell;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      // Use screen-space derivatives to keep fine edges at all zooms.
      vec2 duv=max(fwidth(coords)*pixel,vec2(.00001));
      vec2 d=min(coords,1.-coords)/duv;
      float smallest=1./max(duv.x,duv.y);
      float edge=roundCell?0.:1.-smoothstep(.1,.88+emphasis,min(d.x,d.y));
      edge*=smoothstep(1.2,5.,smallest);
      float bright=dot(outgoingLight,vec3(.2126,.7152,.0722));
      outgoingLight=mix(outgoingLight,ink,edge*.86);
      if(emphasis>.5) outgoingLight=mix(outgoingLight,focus,edge);
      if(scan>=0. && phase>scan) outgoingLight=mix(outgoingLight,ground,.66);
      #include <opaque_fragment>
    `).replace('#include <colorspace_fragment>',`
      #include <colorspace_fragment>
      // Composite context once against paper, even through dozens of layers.
      if(dim>.5){
        vec3 base=linearToOutputTexel(vec4(ground,1.)).rgb;
        vec3 grey=linearToOutputTexel(vec4(vec3(bright),1.)).rgb;
        // Reduce internal contrast in the context layer while preserving silhouettes.
        vec3 neutral=mix(base,linearToOutputTexel(vec4(ink,1.)).rgb,.15);
        gl_FragColor.rgb=mix(base,mix(neutral,grey,.36),.25);
      }
    `)
  }
  return Object.assign(mat,{mapsUniforms:uniforms})
}

export function outline(){
  return new T.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,uniforms:{pixel:{value:1}},
    vertexShader:`
      varying vec2 coords;
      varying vec3 tint;
      void main(){
        coords=uv;tint=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 coords;
      varying vec3 tint;
      uniform float pixel;
      void main(){
        vec2 dist=min(coords,1.-coords)/max(fwidth(coords)*pixel,vec2(.00001));
        float width=tint.g>tint.b*1.2 && tint.r>.9 ? 1. : 2.;
        float edge=1.-smoothstep(width-.5,width+.5,min(dist.x,dist.y));
        gl_FragColor=vec4(tint,edge);
        #include <colorspace_fragment>
      }`
  })
}

export function table(){
  const material=new T.ShaderMaterial({
    uniforms:{ink:{value:new T.Color()},paper:{value:new T.Color()},stepSize:{value:1},pixel:{value:1}},
    vertexShader:`
      varying vec2 plane;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        plane=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform vec3 ink,paper;
      uniform float stepSize,pixel;
      varying vec2 plane;
      void main(){
        vec2 p=plane/stepSize;
        vec2 dp=max(fwidth(p)*pixel,vec2(.00001));
        vec2 d=abs(fract(p-.5)-.5)/dp;
        float grid=1.-smoothstep(.05,.8,min(d.x,d.y));
        grid*=1.-smoothstep(.08,.25,max(dp.x,dp.y));
        gl_FragColor=vec4(paper,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(ink,1.)).rgb,grid*.06);
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1),material)
  mesh.rotation.x=-Math.PI/2
  mesh.layers.set(1)
  mesh.renderOrder=-3
  return mesh
}
// Analytic footprint shadows avoid a shadow map at the scale of the entire world.
export function contact(){
  const material=new T.ShaderMaterial({
    // Retain the strongest contact at each pixel. Stacking slabs must not blacken the table.
    depthWrite:false,blending:T.CustomBlending,blendEquation:T.MinEquation,
    blendSrc:T.OneFactor,blendDst:T.OneFactor,
    uniforms:{ground:{value:new T.Color()},alpha:{value:.2},radius:{value:new T.Vector2()}},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform vec3 ground;
      uniform float alpha;
      uniform vec2 radius;
      void main(){
        vec2 d=max(vec2(0.),(abs(p)-.5+radius)/radius);
        gl_FragColor=vec4(ground,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb*=1.-alpha*exp(-4.*dot(d,d));
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1),material)
  mesh.rotation.x=-Math.PI/2
  mesh.layers.set(1)
  mesh.renderOrder=-2
  return mesh
}
