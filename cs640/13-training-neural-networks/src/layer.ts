// Geometry the engine has no block for: contoured terrain models, trails, data dots, curves.
// Everything here dims with the engine's focus (by owner block id) and follows light/night mode.
import * as T from 'three'
import {Line2} from 'three/addons/lines/Line2.js'
import {LineMaterial} from 'three/addons/lines/LineMaterial.js'
import {LineGeometry} from 'three/addons/lines/LineGeometry.js'
import type {World} from '../../../engine/index.ts'
import {paper, type Mode} from '../../../engine/appearance.ts'

export type Bridge = {scene: T.Scene, cam: T.PerspectiveCamera, focus: Set<string>, mode: Mode, stale: boolean,
  w: number, h: number, span: number, renderer: T.WebGLRenderer}
export type Hover = {title: string, value: string, how: string, source?: string}
type Item = {obj: T.Object3D, owner: string, kind: 'terrain' | 'line' | 'dots' | 'mesh', base?: number, visible: boolean,
  hover?: (hit: T.Intersection) => Hover | undefined, click?: (hit: T.Intersection) => void}

const vert = `
attribute float loss; attribute float wall;
varying float vLoss; varying float vWall; varying vec3 vN; varying vec3 vW;
void main(){
  vLoss=loss; vWall=wall;
  vN=normalize(mat3(modelMatrix)*normal);
  vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`
const frag = `
uniform vec3 paperCol, ink, ground; uniform float stepL, dim, base, scale, night;
varying float vLoss; varying float vWall; varying vec3 vN; varying vec3 vW;
float band(float q){ float fw=max(fwidth(q),1e-5); return 1.-smoothstep(.35,1.25,abs(fract(q-.5)-.5)/fw); }
void main(){
  vec3 n=normalize(vN);
  float key=max(dot(n,normalize(vec3(-5.,10.,3.))),0.);
  float hemi=.5+.5*n.y;
  float light=mix(.62,.80,hemi)+.26*key;
  if(vWall>.5) light*=.93;
  vec3 col=paperCol*light;
  float l=vWall>.5?(vW.y-base)/scale:vLoss;
  float q=l/stepL;
  float minor=band(q), major=band(q/5.);
  col=mix(col,ink,max(minor*(night>.5?.30:.26),major*(night>.5?.62:.56)));
  if(dim>.5){ col=mix(ground,col,.22); }
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`

export type TerrainSpec = {id: string, owner: string, center: [number, number], size: [number, number],
  dom: {a: [number, number], b: [number, number]}, nx: number, nz: number, loss: (a: number, b: number) => number,
  base: number, scale: number, step: number, cap?: number}
export class Terrain {
  mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  constructor(public s: TerrainSpec) {
    const {nx, nz} = s
    const H = new Float64Array((nx + 1) * (nz + 1)), Lv = new Float64Array(H.length)
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const [a, b] = this.param(i / nx, j / nz)
      const l = s.loss(a, b)
      Lv[j * (nx + 1) + i] = l
      H[j * (nx + 1) + i] = this.heightOf(l)
    }
    const pos: number[] = [], nor: number[] = [], loss: number[] = [], wall: number[] = [], idx: number[] = []
    const X = (u: number) => s.center[0] - s.size[0] / 2 + u * s.size[0]
    const Z = (v: number) => s.center[1] + s.size[1] / 2 - v * s.size[1]
    const dx = s.size[0] / nx, dz = s.size[1] / nz
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const k = j * (nx + 1) + i
      pos.push(X(i / nx), H[k], Z(j / nz))
      const hl = H[j * (nx + 1) + Math.max(0, i - 1)], hr = H[j * (nx + 1) + Math.min(nx, i + 1)]
      const hd = H[Math.max(0, j - 1) * (nx + 1) + i], hu = H[Math.min(nz, j + 1) * (nx + 1) + i]
      const gx = (hr - hl) / ((Math.min(nx, i + 1) - Math.max(0, i - 1)) * dx)
      const gz = -(hu - hd) / ((Math.min(nz, j + 1) - Math.max(0, j - 1)) * dz)
      const nv = new T.Vector3(-gx, 1, -gz).normalize()
      nor.push(nv.x, nv.y, nv.z); loss.push(Lv[k]); wall.push(0)
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1
      idx.push(a, b, c, b, d, c)
    }
    // Side walls, cut like a block of a site model, so the terrain reads as a solid.
    const edge = (list: number[], normal: [number, number, number]) => {
      const start = pos.length / 3
      for (const k of list) {
        const x = pos[3 * k], y = pos[3 * k + 1], z = pos[3 * k + 2]
        pos.push(x, y, z, x, 0, z)
        nor.push(...normal, ...normal); loss.push(0, 0); wall.push(1, 1)
      }
      for (let t = 0; t < list.length - 1; t++) {
        const a = start + 2 * t, b = a + 1, c = a + 2, d = a + 3
        idx.push(a, b, c, c, b, d, a, c, b, c, d, b)
      }
    }
    const row = (j: number) => Array.from({length: nx + 1}, (_, i) => j * (nx + 1) + i)
    const col = (i: number) => Array.from({length: nz + 1}, (_, j) => j * (nx + 1) + i)
    edge(row(0), [0, 0, 1]); edge(row(nz), [0, 0, -1]); edge(col(0), [-1, 0, 0]); edge(col(nx), [1, 0, 0])
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
    g.setAttribute('loss', new T.Float32BufferAttribute(loss, 1))
    g.setAttribute('wall', new T.Float32BufferAttribute(wall, 1))
    g.setIndex(idx)
    g.computeBoundingBox(); g.computeBoundingSphere()
    const m = new T.ShaderMaterial({vertexShader: vert, fragmentShader: frag, extensions: {} as never,
      uniforms: {paperCol: {value: new T.Color('#ffffff')}, ink: {value: new T.Color('#1C1B19')}, ground: {value: new T.Color('#F3EFE6')},
        stepL: {value: s.step}, dim: {value: 0}, base: {value: s.base}, scale: {value: s.scale}, night: {value: 0}}})
    this.mesh = new T.Mesh(g, m)
    this.mesh.name = s.id
  }
  heightOf(l: number) {return this.s.base + Math.min(l, this.s.cap ?? Infinity) * this.s.scale}
  param(u: number, v: number): [number, number] {
    const {a, b} = this.s.dom
    return [a[0] + u * (a[1] - a[0]), b[0] + v * (b[1] - b[0])]
  }
  /** world position of a parameter point on the surface */
  at(a: number, b: number, lift = .06): T.Vector3 {
    const {dom, center, size} = this.s
    const u = (a - dom.a[0]) / (dom.a[1] - dom.a[0]), v = (b - dom.b[0]) / (dom.b[1] - dom.b[0])
    return new T.Vector3(center[0] - size[0] / 2 + u * size[0], this.heightOf(this.s.loss(a, b)) + lift, center[1] + size[1] / 2 - v * size[1])
  }
  floor(a: number, b: number, y = 0): T.Vector3 {
    const {dom, center, size} = this.s
    const u = (a - dom.a[0]) / (dom.a[1] - dom.a[0]), v = (b - dom.b[0]) / (dom.b[1] - dom.b[0])
    return new T.Vector3(center[0] - size[0] / 2 + u * size[0], y, center[1] + size[1] / 2 - v * size[1])
  }
  inside(a: number, b: number) {
    const {dom} = this.s
    return a >= dom.a[0] && a <= dom.a[1] && b >= dom.b[0] && b <= dom.b[1]
  }
  toParam(p: T.Vector3): [number, number] {
    const {dom, center, size} = this.s
    const u = (p.x - (center[0] - size[0] / 2)) / size[0], v = (center[1] + size[1] / 2 - p.z) / size[1]
    return [dom.a[0] + u * (dom.a[1] - dom.a[0]), dom.b[0] + v * (dom.b[1] - dom.b[0])]
  }
}

export class Layer {
  b: Bridge
  items = new Map<string, Item>()
  lines = new Map<string, Line2>()
  private ray = new T.Raycaster()
  constructor(world: World) {
    this.b = world as unknown as Bridge
  }
  add(id: string, obj: T.Object3D, owner: string, kind: Item['kind'], extra: Partial<Item> = {}) {
    const old = this.items.get(id)
    if (old && old.obj !== obj) this.drop(id)
    obj.name = id
    if (!old || old.obj !== obj) this.b.scene.add(obj)
    this.items.set(id, {obj, owner, kind, visible: true, ...extra})
    this.b.stale = true
    return obj
  }
  drop(id: string) {
    const it = this.items.get(id)
    if (!it) return
    this.b.scene.remove(it.obj)
    it.obj.traverse(o => {const m = o as T.Mesh; m.geometry?.dispose(); (m.material as T.Material | undefined)?.dispose?.()})
    this.items.delete(id); this.lines.delete(id)
  }
  show(id: string, on: boolean) {const it = this.items.get(id); if (it) it.visible = on}
  terrain(t: Terrain, hover: Item['hover'], click: Item['click']) {
    this.add(t.s.id, t.mesh, t.s.owner, 'terrain', {hover, click})
  }
  /** A polyline in world space. width in px. */
  line(id: string, owner: string, pts: T.Vector3[] | number[], o: {color: string, width?: number, dash?: number, opacity?: number, depth?: boolean, order?: number}) {
    const flat = pts.length && typeof pts[0] === 'number' ? pts as number[] : (pts as T.Vector3[]).flatMap(v => [v.x, v.y, v.z])
    if (flat.length < 6) {this.drop(id); return}
    let line = this.lines.get(id)
    if (line && (line.userData.count !== flat.length)) {this.drop(id); line = undefined}
    if (!line) {
      const mat = new LineMaterial({linewidth: o.width ?? 1.5, transparent: true, depthWrite: false, dashed: !!o.dash,
        dashSize: o.dash ?? 1, gapSize: (o.dash ?? 1) * .7, depthTest: o.depth ?? true})
      line = new Line2(new LineGeometry(), mat)
      line.userData.count = flat.length
      line.renderOrder = o.order ?? 8
      this.lines.set(id, line)
      this.add(id, line, owner, 'line')
    } else this.items.get(id)!.owner = owner
    line.geometry.setPositions(flat)
    if (o.dash) line.computeLineDistances()
    line.material.color.set(o.color)
    line.material.linewidth = o.width ?? 1.5
    line.userData.opacity = o.opacity ?? 1
    this.b.stale = true
    return line
  }
  /** Instanced spheres; colours per instance. */
  dots(id: string, owner: string, pos: T.Vector3[], colors: string[], radius: number, hover?: (i: number) => Hover | undefined) {
    let it = this.items.get(id)
    let mesh = it?.obj as T.InstancedMesh | undefined
    if (!mesh || mesh.count !== pos.length || mesh.userData.r !== radius) {
      if (it) this.drop(id)
      if (!pos.length) return
      mesh = new T.InstancedMesh(new T.SphereGeometry(radius, 16, 10), new T.MeshStandardMaterial({roughness: .9, metalness: 0, transparent: true}), pos.length)
      mesh.userData.r = radius
      this.add(id, mesh, owner, 'dots', {hover: hover ? h => hover(h.instanceId ?? 0) : undefined})
      it = this.items.get(id)
    } else if (it && hover) it.hover = h => hover(h.instanceId ?? 0)
    if (it) it.owner = owner
    const m = new T.Matrix4(), c = new T.Color()
    pos.forEach((p, i) => {mesh!.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)); mesh!.setColorAt(i, c.set(colors[i]))})
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
    this.b.stale = true
  }
  mesh(id: string, owner: string, obj: T.Mesh, hover?: Item['hover']) {this.add(id, obj, owner, 'mesh', {hover})}
  dimmed(owner: string) {const f = this.b.focus; return f.size > 0 && !f.has(owner)}
  /** Called every frame. */
  sync() {
    const mode = this.b.mode, P = paper[mode]
    for (const it of this.items.values()) {
      const dim = this.dimmed(it.owner)
      it.obj.visible = it.visible
      it.obj.layers.set(dim ? 1 : 0)
      if (it.kind === 'terrain') {
        const u = ((it.obj as T.Mesh).material as T.ShaderMaterial).uniforms
        u.dim.value = +dim; u.night.value = +(mode === 'night')
        u.paperCol.value.set(mode === 'night' ? '#3A3F47' : '#FFFFFF'); u.ink.value.set(P.ink); u.ground.value.set(P.sky)
      } else if (it.kind === 'line') {
        const l = it.obj as Line2
        l.material.opacity = (l.userData.opacity ?? 1) * (dim ? .14 : 1)
      } else {
        const m = (it.obj as T.Mesh).material as T.MeshStandardMaterial
        m.opacity = dim ? .16 : 1
      }
    }
  }
  pick(x: number, y: number): {it: Item, hit: T.Intersection} | undefined {
    const b = this.b
    this.ray.setFromCamera(new T.Vector2(2 * x / b.w - 1, 1 - 2 * y / b.h), b.cam)
    const list = [...this.items.values()].filter(it => it.visible && (it.hover || it.click) && !this.dimmed(it.owner))
    const hits = this.ray.intersectObjects(list.map(i => i.obj), false)
    const hit = hits[0]
    if (!hit) return
    const it = this.items.get(hit.object.name)
    return it ? {it, hit} : undefined
  }
}
export const v3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
