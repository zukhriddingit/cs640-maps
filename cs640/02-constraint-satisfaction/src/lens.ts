// Projected drafting marks on the engine's overlay canvas: zone names and the tour route in the
// overview; tree edges, struck-out values, the arc being revised and search paths up close.
// Geometry, picking, flights and captions stay with the engine; this only adds ink.
import {Vector3,DirectionalLight} from 'three'
import type {InstancedMesh,PerspectiveCamera,Scene as Space,Box3} from 'three'
import {cell} from '../../../engine/index.ts'
import type {World} from '../../../engine/index.ts'
import type {Block,Ref,XYZ} from '../../../engine/types.ts'
import type {Mode} from '../../../engine/appearance.ts'
import {ZONES,Y0,type Built,type Zone,type Line} from './scene.ts'
import {tones} from './look.ts'

type Bridge = {
  scene: Space, blocks: Map<string, {mesh: InstancedMesh, spec: Block, box: Box3}>
  labels: {x: number, y: number, w: number, id: string}[]
  span: number, cam: PerspectiveCamera, ctx: CanvasRenderingContext2D, w: number, h: number, focus: Set<string>
  hover?: Ref, selected?: Ref, paint: () => void, mode: Mode
}
const mono = 'ui-monospace, "SF Mono", Menlo, monospace'
const serif = 'Charter, "Iowan Old Style", "Palatino Linotype", Georgia, serif'
export function lens(world: World, get: () => Built, mini: HTMLCanvasElement, go: (zone: Zone) => void) {
  const b = world as unknown as Bridge
  // Standing faces look toward +z: give them as much light as the tops.
  for (const light of b.scene.children) if (light instanceof DirectionalLight) { light.position.set(-4, 9, 7); light.intensity = 2.6 }
  const select = world.onSelect
  world.onSelect = r => { if (r.id.startsWith('zone-')) go(r.id.slice(5) as Zone); else select?.(r) }
  const base = b.paint.bind(b)
  const v3 = (p: XYZ) => new Vector3(...p)
  b.paint = () => {
    const built = get(), {ctx: c, w, h, cam, focus, mode} = b, T = tones(mode)
    const overview = !focus.size
    const project = (p: Vector3) => { const q = p.clone().project(cam); return [(q.x + 1) * w / 2, (1 - q.y) * h / 2, q.z] as [number, number, number] }
    const on = (id: string) => { const e = b.blocks.get(id); return !!e && e.mesh.layers.isEnabled(0) && (overview || focus.has(id)) }
    const at = (id: string, i: number) => { const e = b.blocks.get(id)!; const {pos, size} = cell(e.spec, i); return {pos: pos.add(e.mesh.position), size} }
    if (overview) { b.labels = []; c.clearRect(0, 0, w, h) } else base()
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round'
    // tree edges
    for (const [pa, pi, ca, ci, seen] of built.meta.edges) {
      if (!on(pa) || !on(ca)) continue
      const p = at(pa, pi), q = at(ca, ci)
      const [x0, y0] = project(p.pos.clone().add(new Vector3(0, -p.size.y / 2, p.size.z / 2)))
      const [x1, y1] = project(q.pos.clone().add(new Vector3(0, q.size.y / 2, q.size.z / 2)))
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1)
      c.strokeStyle = T.ink; c.globalAlpha = seen ? (overview ? .35 : .55) : .1; c.lineWidth = 1; c.stroke()
    }
    c.globalAlpha = 1
    // failed nodes: a small vermilion cross
    for (const [id, i] of built.meta.fails) {
      if (overview || !on(id)) continue
      const p = at(id, i), [x, y] = project(p.pos.clone().add(new Vector3(0, 0, p.size.z / 2)))
      const r = Math.max(2.5, Math.min(7, (project(p.pos.clone().add(new Vector3(p.size.x / 2, 0, 0)))[0] - x) * .55))
      c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r)
      c.strokeStyle = T.error; c.lineWidth = overview ? 1.2 : 1.8; c.stroke()
    }
    // captions on network tiles, plates and the to-do cards; in the whole-map view only the network's
    {
      c.font = '13px ' + mono; c.textAlign = 'center'; c.textBaseline = 'middle'
      for (const [id, cap] of Object.entries(built.meta.caps)) {
        if (!on(id) || overview && !id.startsWith('var-') && !id.startsWith('con-')) continue
        const e = b.blocks.get(id)!, flat = e.spec.plane !== 'xy'
        for (let i = 0; i < e.mesh.count; i++) {
          const text = cap(i, e.spec.values[i])
          if (!text) continue
          const p = at(id, i), face = p.pos.clone().add(flat ? new Vector3(0, p.size.y / 2, 0) : new Vector3(0, 0, p.size.z / 2))
          const [x, y, zz] = project(face)
          if (zz > 1 || x < 0 || x > w || y < 0 || y > h) continue
          const [xl] = project(face.clone().add(new Vector3(-p.size.x / 2, 0, 0))), [xr] = project(face.clone().add(new Vector3(p.size.x / 2, 0, 0)))
          const [, yt] = project(face.clone().add(flat ? new Vector3(0, 0, -p.size.z / 2) : new Vector3(0, p.size.y / 2, 0)))
          const [, yb] = project(face.clone().add(flat ? new Vector3(0, 0, p.size.z / 2) : new Vector3(0, -p.size.y / 2, 0)))
          const plate = overview && id.startsWith('con-')
          c.font = (plate ? '11px ' : '13px ') + mono
          const tw = c.measureText(text).width
          if (tw + 3 > Math.abs(xr - xl) * (plate ? 1.7 : 1) || Math.abs(yb - yt) < (overview && plate ? 6 : id.startsWith('con-') ? 8 : overview ? 10 : 14)) continue
          c.fillStyle = T.panel; c.beginPath(); c.roundRect(x - tw / 2 - 2, y - (plate ? 7 : 8), tw + 4, plate ? 14 : 16, 2); c.fill()
          if (plate) { c.strokeStyle = T.ink + '30'; c.lineWidth = 1; c.stroke() }
          c.fillStyle = T.ink; c.fillText(text, x, y + .5)
        }
      }
    }
    // solutions: the block stays white; a violet band along its lower (or front) edge and a violet outline
    for (const [id, i] of built.meta.marks) {
      if (!on(id)) continue
      const p = at(id, i), flat = b.blocks.get(id)!.spec.plane !== 'xy', {x: sx, y: sy, z: sz} = p.size
      const corner = (u: number, v: number) => project(p.pos.clone().add(flat ? new Vector3(u * sx / 2, sy / 2, v * sz / 2) : new Vector3(u * sx / 2, -v * sy / 2, sz / 2)))
      const quad = (v0: number, v1: number) => { const q = [corner(-1, v0), corner(1, v0), corner(1, v1), corner(-1, v1)]; c.beginPath(); q.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath() }
      const [, ya] = corner(0, -1), [, yb] = corner(0, 1), face = Math.max(1, Math.abs(yb - ya)), band = face < 12 ? 1 : Math.min(1, Math.max(3, face * .3) / face)
      quad(1 - 2 * band, 1); c.fillStyle = T.family; c.fill()
      quad(-1, 1); c.strokeStyle = T.family; c.lineWidth = face < 12 ? 2.4 : overview ? 1.2 : 1.8; c.stroke()
    }
    // variable names over the domain towers, whole map only (close up the engine labels them)
    if (overview) for (const [id, e] of b.blocks) {
      if (!id.startsWith('var-') || e.spec.plane !== 'xy' || !e.spec.label) continue
      const [x, y] = project(new Vector3((e.box.min.x + e.box.max.x) / 2, e.box.max.y + .35, (e.box.min.z + e.box.max.z) / 2))
      c.font = '600 15px ' + mono; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillStyle = T.family
      c.fillText(e.spec.label, x, y)
    }
    // pruned domain values: struck through
    for (const [id, i] of built.meta.struck) {
      if (!on(id)) continue
      const p = at(id, i), flat = b.blocks.get(id)!.spec.plane !== 'xy'
      const [x0, y0] = project(p.pos.clone().add(flat ? new Vector3(-p.size.x * .36, p.size.y / 2, p.size.z * .36) : new Vector3(-p.size.x * .38, -p.size.y * .3, p.size.z / 2)))
      const [x1, y1] = project(p.pos.clone().add(flat ? new Vector3(p.size.x * .36, p.size.y / 2, -p.size.z * .36) : new Vector3(p.size.x * .38, p.size.y * .3, p.size.z / 2)))
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.strokeStyle = T.error; c.globalAlpha = overview ? .55 : 1; c.lineWidth = overview ? 1 : 2.2; c.stroke(); c.globalAlpha = 1
    }
    // the arc under revision
    const act = built.meta.active
    if (act && !overview && on(act[0]) && on(act[1])) {
      const [x0, y0] = project(b.blocks.get(act[0])!.box.getCenter(new Vector3()))
      const [x1, y1] = project(b.blocks.get(act[1])!.box.getCenter(new Vector3()))
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1)
      c.strokeStyle = T.focus; c.lineWidth = 6; c.stroke()
      c.strokeStyle = T.ink; c.lineWidth = 1.6; c.stroke()
    }
    // search paths: the A* route and the local-search walk
    const lines: [Line, string][] = built.meta.lines.map(l => [l, 'maze'] as [Line, string])
    if (built.meta.walkLine) lines.push([built.meta.walkLine, 'worlds'])
    for (const [l, id] of lines) {
      if (!on(id) || l.points.length < 1) continue
      const pts = l.points.map(p => project(v3(p)))
      c.strokeStyle = T.panel; c.lineWidth = l.width + 2.5; c.globalAlpha = .9
      c.beginPath(); pts.forEach(([x, y], i) => i && !(l.gaps ?? []).includes(i) ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke()
      c.globalAlpha = 1; c.strokeStyle = l.color === 'family' ? T.family : l.color === 'error' ? T.error : T.ink; c.lineWidth = l.width
      c.beginPath(); pts.forEach(([x, y], i) => i && !(l.gaps ?? []).includes(i) ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke()
      if (l.gaps?.length) {
        c.setLineDash([3, 4]); c.lineWidth = 1.2
        for (const g of l.gaps) { if (g <= 0 || g >= pts.length) continue; c.beginPath(); c.moveTo(pts[g - 1][0], pts[g - 1][1]); c.lineTo(pts[g][0], pts[g][1]); c.stroke() }
        c.setLineDash([])
      }
      if (id === 'worlds' && !overview) {
        for (const [x, y] of pts) { c.beginPath(); c.arc(x, y, 2.2, 0, Math.PI * 2); c.fillStyle = T.family; c.fill() }
        const [x, y] = pts[pts.length - 1]
        c.beginPath(); c.arc(x, y, 6, 0, Math.PI * 2); c.lineWidth = 2.2; c.strokeStyle = T.family; c.fillStyle = T.panel; c.fill(); c.stroke()
      }
    }
    if (!overview) for (const [p, text, kind, id] of built.meta.notes) {
      const [x, y, z] = project(v3(p))
      if (!on(id) || z > 1 || x < 0 || x > w || y < 0 || y > h) continue
      c.font = '600 13px ' + mono; c.textAlign = 'center'; c.textBaseline = 'middle'
      const tw = c.measureText(text).width
      c.fillStyle = T.panel; c.globalAlpha = .88; c.beginPath(); c.roundRect(x - tw / 2 - 4, y - 9, tw + 8, 18, 3); c.fill(); c.globalAlpha = 1
      c.fillStyle = kind === 'error' ? T.error : T.ink; c.fillText(text, x, y + .5)
    }
    // the tour route, whole map only: one loop round the two grounds in lecture order, each zone's
    // name standing on the route where it passes that zone
    if (overview) {
      const zB = -18.3, zF = built.meta.front, xL = -38.3, xR = 38.3, lip = -4.75
      const door = Object.fromEntries(ZONES.map(([z, , p]) => [z, v3(p[1] > 0 ? [p[0], Y0, zB] : [p[0], 0, zF])]))
      const route = [door.maze, v3([xR, Y0, zB]), v3([xR, Y0, lip]), v3([xR, 0, lip]), v3([xR, 0, zF]), v3([xL, 0, zF]), v3([xL, 0, lip]), v3([xL, Y0, lip]), v3([xL, Y0, zB]), door.lab]
      const pts = route.map(project)
      c.setLineDash([4, 5]); c.strokeStyle = T.family; c.lineWidth = 1.8
      c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.setLineDash([])
      // direction chevrons on the long runs
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], len = Math.hypot(x1 - x0, y1 - y0)
        if (len < 120) continue
        for (const f of len > 420 ? [.3, .7] : [.5]) {
          const x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f, ux = (x1 - x0) / len, uy = (y1 - y0) / len
          c.beginPath(); c.moveTo(x - 7 * ux - 5 * uy, y - 7 * uy + 5 * ux); c.lineTo(x, y); c.lineTo(x - 7 * ux + 5 * uy, y - 7 * uy - 5 * ux)
          c.strokeStyle = T.family; c.lineWidth = 2; c.stroke()
        }
      }
      const lit = (b.hover ?? b.selected)?.id
      ZONES.forEach(([z, name], i) => {
        const [x, y] = project(door[z])
        c.font = '600 ' + (w > 900 ? 18 : 15) + 'px ' + serif
        const tw = c.measureText(name).width + 46
        const left = Math.max(6, Math.min(w - tw - 6, x - 15)), ty = Math.max(18, Math.min(h - 18, y))
        c.fillStyle = T.panel; c.strokeStyle = lit === 'zone-' + z ? T.family : T.ink + '40'; c.lineWidth = lit === 'zone-' + z ? 2 : 1
        c.beginPath(); c.roundRect(left, ty - 15, tw, 30, 15); c.fill(); c.stroke()
        c.fillStyle = T.family; c.beginPath(); c.arc(left + 15, ty, 11, 0, Math.PI * 2); c.fill()
        c.fillStyle = T.panel; c.font = '600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'
        c.fillText(String(i + 1), left + 15, ty + .5)
        c.fillStyle = T.ink; c.font = '600 ' + (w > 900 ? 18 : 15) + 'px ' + serif; c.textAlign = 'left'
        c.fillText(name, left + 33, ty + 1)
        b.labels.push({x: left, y: ty, w: tw, id: 'zone-' + z})
      })
    }
    c.restore()
    drawMini(built, T)
  }
  function drawMini(built: Built, T: ReturnType<typeof tones>) {
    const m = mini.getContext('2d')!, W = mini.width, H = mini.height
    m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, W, H)
    const sx = W / 82, sz = H / 42, X = (x: number) => (x + 41) * sx, Z = (z: number) => (z + 20.5) * sz
    m.fillStyle = T.ink + '0d'; m.fillRect(X(-39), Z(-19.25), 78 * sx, 14.5 * sz)
    m.fillStyle = T.ink + '06'; m.fillRect(X(-39), Z(-4.75), 78 * sx, (built.meta.front + 1.1 + 4.75) * sz)
    for (const [id, e] of b.blocks) {
      if (id === 'terrace' || id === 'floor') continue
      const bx = e.box, lit = !b.focus.size || b.focus.has(id)
      m.fillStyle = T.ink; m.globalAlpha = lit ? .75 : .18
      m.fillRect(X(bx.min.x + e.mesh.position.x), Z(bx.min.z + e.mesh.position.z), Math.max(1, (bx.max.x - bx.min.x) * sx), Math.max(1, (bx.max.z - bx.min.z) * sz))
    }
    m.globalAlpha = 1
  }
  return () => b.paint()
}
