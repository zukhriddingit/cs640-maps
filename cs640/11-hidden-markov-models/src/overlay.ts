import * as T from 'three'
import type {World} from '../../../engine/index.ts'
import {cell} from '../../../engine/index.ts'
import type {Block, Ref, XYZ} from '../../../engine/types.ts'
import {paper, type Mode} from '../../../engine/appearance.ts'
import type {Scene, Note, Mark} from './scene.ts'
import {HUE, HUE_NIGHT, VERMILION} from './scene.ts'

// The engine draws geometry, shadows, picking and flow dots. This pass replaces its label layer with
// one that knows the subject: cell values on the trellis, the cell being computed and its formula,
// backpointers and the best path, zone names and the route between them.
type Bridge = {
  ctx: CanvasRenderingContext2D, cam: T.PerspectiveCamera, w: number, h: number, span: number, mode: Mode,
  focus: Set<string>, labels: {x: number, y: number, w: number, id: string}[], hover?: Ref, selected?: Ref,
  blocks: Map<string, {mesh: T.InstancedMesh, spec: Block}>, paint: () => void
}
const MONO = 'ui-monospace, "SF Mono", Menlo, monospace', SERIF = 'Charter, "Iowan Old Style", "Palatino Linotype", Georgia, serif', UI = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
type Rect = [number, number, number, number]

export function overlay(world: World, get: () => Scene, mini: HTMLCanvasElement, goZone: (step: string) => void) {
  const b = world as unknown as Bridge
  const select = world.onSelect
  world.onSelect = r => {
    if (r.id.startsWith('zone-')) {const z = get().zones.find(z => z.id === r.id); if (z) goZone(z.step)}
    else select?.(r)
  }
  let lastMini = ''
  b.paint = () => {
    const sc = get()
    const {ctx: c, w, h, cam, mode, focus} = b
    const {ink, panel, dim, focus: hi} = paper[mode]
    const hue = mode === 'light' ? HUE : HUE_NIGHT
    const colorOf = (k?: string) => k === 'hue' ? hue : k === 'dim' ? dim : k === 'error' ? VERMILION : k === 'focus' ? hi : ink
    const proj = (p: XYZ | T.Vector3): [number, number, boolean] => {
      const v = Array.isArray(p) ? new T.Vector3(...p) : p.clone()
      v.project(cam)
      return [(v.x + 1) * w / 2, (1 - v.y) * h / 2, v.z < 1]
    }
    const ppu = h / b.span
    const overview = !focus.size
    const active = (b.hover ?? b.selected)?.id
    c.clearRect(0, 0, w, h); b.labels = []
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineCap = 'round'
    const used: Rect[] = []
    const free = (r: Rect) => r[0] > 2 && r[2] < w - 2 && r[1] > 2 && r[3] < h - 2 && !used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])
    const visible = (id: string) => overview || focus.has(id) || active === id
    const blockAt = (id: string) => b.blocks.get(id)
    const cellPx = (id: string) => {const e = blockAt(id); return e ? e.spec.size[0] / e.spec.cols * ppu : 0}
    const shown = (id: string) => {const e = blockAt(id); return !!e && (e.mesh.layers.isEnabled(0) || active === id)}
    function chip(x: number, y: number, text: string, o: {font?: string, color?: string, border?: string, force?: boolean, fill?: string, width?: number} = {}) {
      c.font = o.font ?? '600 13px ' + MONO
      const tw = c.measureText(text).width, pad = 7, hh = 12
      const r: Rect = [x - tw / 2 - pad, y - hh, x + tw / 2 + pad, y + hh]
      if (!o.force && !free(r)) return false
      used.push(r)
      c.fillStyle = o.fill ?? panel; c.strokeStyle = o.border ?? ink + '40'; c.lineWidth = o.width ?? 1
      c.beginPath(); c.roundRect(r[0], r[1], r[2] - r[0], r[3] - r[1], 4); c.fill(); c.stroke()
      c.fillStyle = o.color ?? ink; c.fillText(text, x, y + .5)
      return true
    }
    function halo(x: number, y: number, text: string, font: string, color: string, force = false) {
      c.font = font
      const tw = c.measureText(text).width, size = parseFloat(font.match(/([\d.]+)px/)![1])
      const r: Rect = [x - tw / 2 - 2, y - size * .55, x + tw / 2 + 2, y + size * .55]
      if (!force && !free(r)) return false
      used.push(r)
      c.strokeStyle = panel; c.lineWidth = 4; c.strokeText(text, x, y + .5)
      c.fillStyle = color; c.fillText(text, x, y + .5)
      return true
    }
    const nodeCenter = (id: string, index?: number): T.Vector3 | undefined => {
      const e = blockAt(id); if (!e) return
      const p = index === undefined ? new T.Vector3(...e.spec.at) : cell(e.spec, index).pos
      return p.add(e.mesh.position).add(new T.Vector3(0, 0, (e.spec.thickness ?? 0) / 2))
    }
    function boxAround(center: T.Vector3, hw: number, hh: number, color: string, width: number) {
      const q = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([dx, dy]) => proj(center.clone().add(new T.Vector3(dx, dy, 0))))
      c.strokeStyle = color; c.lineWidth = width; c.setLineDash([])
      c.beginPath(); q.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.stroke()
      return q
    }

    // ---------------------------------------------------------------- marks: lines under the text
    const drawMark = (m: Mark) => {
      if (overview ? !m.overview : !visible(m.id)) return
      const col = colorOf(m.color)
      if (m.kind === 'box') {const e = new T.Vector3(...m.pts[0]); boxAround(e, (m.r ?? 2) / 2 + .12, 2.3 / 2 + .12, col, m.width ?? 2); return}
      const q = m.pts.map(p => proj(p))
      if (q.some(p => !p[2])) return
      if (m.kind === 'line' && (m.width ?? 2) >= 3) {c.strokeStyle = panel; c.lineWidth = (m.width ?? 2) + 3; c.globalAlpha = .8; c.beginPath(); q.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.globalAlpha = 1}
      c.strokeStyle = col; c.lineWidth = m.width ?? 2; c.setLineDash(m.kind === 'dash' ? [6, 5] : [])
      c.beginPath(); q.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.setLineDash([])
      if (m.kind === 'arrow') {
        const [x1, y1] = q[q.length - 1], [x0, y0] = q[q.length - 2], a = Math.atan2(y1 - y0, x1 - x0)
        c.save(); c.translate(x1, y1); c.rotate(a); c.fillStyle = col
        c.beginPath(); c.moveTo(2, 0); c.lineTo(-8, -4.5); c.lineTo(-8, 4.5); c.closePath(); c.fill(); c.restore()
      }
    }
    for (const m of sc.marks) drawMark(m)

    // ---------------------------------------------------------------- the cell being computed now
    if (sc.cur && !overview) {
      const {fence, t, i, text} = sc.cur
      let center: T.Vector3 | undefined, hw = 1.5
      if (fence === 'F' && t >= (blockAt('F-H')?.spec.cols ?? sc.T)) {center = nodeCenter('F-e'); hw = 1.3}
      else if (t === -1) {center = nodeCenter('B-s'); hw = 1.3}
      else {center = nodeCenter(fence + '-' + (i ? 'C' : 'H'), t); const e = blockAt(fence + '-H'); if (e) hw = e.spec.size[0] / e.spec.cols * (1 - (e.spec.gap ?? 0)) / 2}
      if (center && visible(fence + '-H')) {
        const q = boxAround(center, hw + .18, 1.15 + .18, hi, 3)
        const top = Math.min(...q.map(p => p[1])), cx = q.reduce((s, p) => s + p[0], 0) / 4
        const y = fence === 'B' || i === 0 ? top - 22 : Math.max(...q.map(p => p[1])) + 22
        chip(Math.max(130, Math.min(w - 130, cx)), y, text, {border: hi, width: 2, force: true, font: '600 14px ' + MONO})
      }
    }

    // ---------------------------------------------------------------- notes
    const sizeOf = (n: Note) => {
      const px = n.px ? cellPx(n.px) : ppu * 2
      if (n.kind === 'big') return Math.round(Math.max(14, Math.min(26, px * .42)))
      if (n.kind === 'value' || n.kind === 'faint') return Math.round(Math.max(12, Math.min(24, px * .2)))
      return 13
    }
    const notes = sc.notes.filter(n => overview ? n.overview : (visible(n.id) && !n.overviewOnly)).sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
    for (const n of notes) {
      if (!shown(n.id)) continue
      if (n.px && n.min && cellPx(n.px) < n.min) continue
      const e = blockAt(n.id)!
      const [x0, y0, front] = proj(new T.Vector3(...n.at).add(e.mesh.position))
      const x = x0 + (n.dx ?? 0), y = y0 - (n.dy ?? 0)
      if (!front || x < 0 || x > w || y < 0 || y > h) continue
      const size = sizeOf(n), col = colorOf(n.color)
      switch (n.kind) {
        case 'value': {
          let f = size
          if (n.px && n.fit) {c.font = '700 ' + f + 'px ' + MONO; const room = cellPx(n.px) * n.fit, tw = c.measureText(n.text).width; if (tw > room) f = Math.max(10, Math.floor(f * room / tw))}
          halo(x, y, n.text, '700 ' + f + 'px ' + MONO, col); break
        }
        case 'faint': halo(x, y, n.text, '500 ' + size + 'px ' + MONO, dim); break
        case 'big': halo(x, y, n.text, '600 ' + size + 'px ' + SERIF, ink); break
        case 'axis': halo(x, y, n.text, '500 13px ' + MONO, n.color ? col : dim); break
        case 'tag': chip(x, y, n.text, {color: col, border: n.color === 'hue' ? hue + 'AA' : undefined}); break
        case 'formula': chip(x, y, n.text, {border: hi, width: 2, force: true, font: '600 14px ' + MONO}); break
        case 'title': {
          c.font = '600 19px ' + SERIF
          const tw = c.measureText(n.text).width
          const cx = Math.max(tw / 2 + 64, x - tw / 2 - 14)
          chip(cx, y, n.text, {font: '600 19px ' + SERIF, border: hue + 'AA', force: overview})
          break
        }
      }
    }

    // ---------------------------------------------------------------- zone names and the route (overview only)
    if (overview) {
      const q = sc.route.map(p => proj(p))
      c.save(); c.strokeStyle = hue; c.lineWidth = 2.2; c.setLineDash([7, 5]); c.globalAlpha = .9
      c.beginPath(); q.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.restore()
      const [x1, y1] = q[q.length - 1], [x0, y0] = q[q.length - 2], ang = Math.atan2(y1 - y0, x1 - x0)
      c.save(); c.translate(x1, y1); c.rotate(ang); c.fillStyle = hue
      c.beginPath(); c.moveTo(4, 0); c.lineTo(-9, -6); c.lineTo(-9, 6); c.closePath(); c.fill(); c.restore()
      sc.zones.forEach((z, i) => {
        const [x, y, front] = proj(z.at)
        if (!front) return
        c.font = '600 20px ' + SERIF
        const tw = c.measureText(z.title).width + 46, left = x - tw / 2
        used.push([left, y - 16, left + tw, y + 16])
        c.fillStyle = panel; c.strokeStyle = active === z.id ? hue : ink + '55'; c.lineWidth = active === z.id ? 2 : 1
        c.beginPath(); c.roundRect(left, y - 16, tw, 32, 16); c.fill(); c.stroke()
        c.fillStyle = hue; c.beginPath(); c.arc(left + 16, y, 11, 0, 7); c.fill()
        c.fillStyle = panel; c.font = '700 13px ' + UI; c.fillText(String(i + 1), left + 16, y + .5)
        c.fillStyle = ink; c.font = '600 20px ' + SERIF; c.fillText(z.title, x + 11, y + 1)
        b.labels.push({x: left, y, w: tw, id: z.id})
      })
    }

    // ---------------------------------------------------------------- locator
    const key = mode + [...focus].join() + sc.blocks.length + sc.T
    if (key !== lastMini) {
      lastMini = key
      const m = mini.getContext('2d')!, W = mini.width, H = mini.height
      m.clearRect(0, 0, W, H)
      const k = Math.min(W / 116, H / 52), ox = W / 2 + 1 * k, oz = H / 2 - 1 * k
      for (const {spec} of b.blocks.values()) {
        const on = overview || focus.has(spec.id)
        if (spec.id.startsWith('P')) continue
        m.fillStyle = on && !overview ? hue : ink; m.globalAlpha = on ? .85 : .2
        const sx = spec.size[0], sz = spec.plane === 'xy' ? Math.max(.8, spec.thickness ?? .8) : spec.size[1]
        m.fillRect(ox + (spec.at[0] - sx / 2) * k, oz + (spec.at[2] - sz / 2) * k, Math.max(1.5, sx * k), Math.max(1.5, sz * k))
      }
      m.globalAlpha = 1
    }
  }
}
