import * as T from 'three'
import type {World} from '../../../engine/index.ts'
import {cell} from '../../../engine/index.ts'
import type {Block, Ref, XYZ} from '../../../engine/types.ts'
import {paper, type Mode} from '../../../engine/appearance.ts'
import {acts, ARROWS} from './rl.ts'
import {PLUM, PLUM_NIGHT, VERMILION, ZONE, CELL, type Scene, type Chart} from './scene.ts'

// The engine draws geometry, shadows, picking and flow dots. This replaces its label pass with one that knows
// the subject: values on bars, the TD update on its own bar, curves on the standing boards, zone names.
type Bridge = {
  ctx: CanvasRenderingContext2D, cam: T.PerspectiveCamera, w: number, h: number, span: number, mode: Mode,
  focus: Set<string>, labels: {x: number, y: number, w: number, id: string}[], hover?: Ref, selected?: Ref, stale: boolean,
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
    const plum = mode === 'light' ? PLUM : PLUM_NIGHT
    const ppu = h / b.span
    const overview = !focus.size
    const active = (b.hover ?? b.selected)?.id
    c.clearRect(0, 0, w, h); b.labels = []
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineCap = 'round'
    const used: Rect[] = [[0, 0, 58, 171], [0, h - 46, 330, h]]
    const free = (r: Rect) => r[0] > 2 && r[2] < w - 2 && r[1] > 2 && r[3] < h - 2 && !used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])
    const offset = (id: string) => b.blocks.get(id)?.mesh.position ?? new T.Vector3()
    const proj = (p: XYZ, id?: string): [number, number, boolean] => {
      const v = new T.Vector3(...p); if (id) v.add(offset(id))
      v.project(cam)
      return [(v.x + 1) * w / 2, (1 - v.y) * h / 2, v.z < 1 && v.z > -1]
    }
    const visible = (id: string) => overview || focus.has(id) || active === id
    function chip(x: number, y: number, text: string, opt: {font?: string, color?: string, border?: string, force?: boolean} = {}) {
      c.font = opt.font ?? '600 13px ' + MONO
      const tw = c.measureText(text).width, pad = 6, hh = 11
      const r: Rect = [x - tw / 2 - pad, y - hh, x + tw / 2 + pad, y + hh]
      if (!opt.force && !free(r)) return false
      used.push(r)
      c.fillStyle = panel; c.strokeStyle = opt.border ?? ink + '40'; c.lineWidth = 1
      c.beginPath(); c.roundRect(r[0], r[1], r[2] - r[0], r[3] - r[1], 4); c.fill(); c.stroke()
      c.fillStyle = opt.color ?? ink; c.fillText(text, x, y + .5)
      return true
    }
    function halo(x: number, y: number, text: string, font: string, color: string, force = false) {
      c.font = font
      const tw = c.measureText(text).width, size = parseFloat(font.match(/([\d.]+)px/)![1])
      const r: Rect = [x - tw / 2 - 2, y - size * .58, x + tw / 2 + 2, y + size * .58]
      if (!force && !free(r)) return false
      used.push(r)
      c.strokeStyle = panel; c.lineWidth = 4; c.strokeText(text, x, y + .5)
      c.fillStyle = color; c.fillText(text, x, y + .5)
      return true
    }
    function line(pts: [number, number][], color: string, width: number, dash?: number[], haloW = 0) {
      if (pts.length < 2) return
      c.setLineDash(dash ?? [])
      if (haloW) {c.strokeStyle = panel; c.lineWidth = width + haloW; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke()}
      c.strokeStyle = color; c.lineWidth = width; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke()
      c.setLineDash([])
    }
    function head(a: [number, number], z: [number, number], color: string, size = 8) {
      const ang = Math.atan2(z[1] - a[1], z[0] - a[0])
      c.save(); c.translate(z[0], z[1]); c.rotate(ang); c.fillStyle = color
      c.beginPath(); c.moveTo(2, 0); c.lineTo(-size, -size * .55); c.lineTo(-size, size * .55); c.closePath(); c.fill(); c.restore()
    }

    // ---------------------------------------------------------------- charts on the standing boards
    for (const ch of sc.charts) {
      const e = b.blocks.get(ch.id)
      if (!e || !visible(ch.id)) continue
      drawChart(ch, e.spec, overview)
    }
    function drawChart(ch: Chart, spec: Block, far: boolean) {
      const [bx, by, bz] = spec.at, [W, H] = spec.size, zf = bz + (spec.thickness ?? .3) / 2 + .03
      const padL = W * .13, padR = W * .05, padB = H * .17, padT = H * .14
      const X = (x: number) => bx - W / 2 + padL + (x - ch.x[0]) / (ch.x[1] - ch.x[0]) * (W - padL - padR)
      const Y = (y: number) => by - H / 2 + padB + (Math.max(ch.y[0], Math.min(ch.y[1], y)) - ch.y[0]) / (ch.y[1] - ch.y[0]) * (H - padB - padT)
      const P = (x: number, y: number) => proj([X(x), Y(y), zf], ch.id)
      const [ox, oy] = P(ch.x[0], ch.y[0]), [ex] = P(ch.x[1], ch.y[0]), [, ty] = P(ch.x[0], ch.y[1])
      const big = Math.abs(ex - ox) > 260
      // axes and grid
      c.strokeStyle = ink + '30'; c.lineWidth = 1
      for (const yv of ch.yTicks) {const a = P(ch.x[0], yv), z = P(ch.x[1], yv); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(z[0], z[1]); c.stroke()}
      line([P(ch.x[0], ch.y[1]), P(ch.x[0], ch.y[0]), P(ch.x[1], ch.y[0])].map(p => [p[0], p[1]] as [number, number]), ink, 1.2)
      for (const hl of ch.hlines ?? []) {
        line([P(ch.x[0], hl.y), P(ch.x[1], hl.y)].map(p => [p[0], p[1]] as [number, number]), hl.color ?? dim, 1.2, [5, 4])
        if (big && !far) {const [x, y] = P(ch.x[1], hl.y); halo(x - 40, y - 9, hl.label, '500 13px ' + MONO, hl.color ?? dim)}
      }
      for (const cv of ch.curves) {
        const upto = cv.upto ?? Infinity
        const pts = cv.pts.filter(p => p[0] <= upto + 1e-9).map(([x, y]) => {const q = P(x, y); return [q[0], q[1]] as [number, number]})
        line(pts, cv.color, (cv.width ?? 1.8) * (far ? .8 : 1), cv.dash)
      }
      if (ch.cursor !== undefined && ch.cursor < ch.x[1] && !far) {
        line([P(Math.max(ch.x[0], ch.cursor), ch.y[0]), P(Math.max(ch.x[0], ch.cursor), ch.y[1])].map(p => [p[0], p[1]] as [number, number]), hi, 2)
      }
      if (far || !big) {
        if (!far) halo((ox + ex) / 2, ty - 16, ch.title, '600 13px ' + MONO, ink)
        return
      }
      halo((ox + ex) / 2, ty - 18, ch.title, '600 15px ' + SERIF, ink, true)
      const fx = ch.fx ?? ((v: number) => String(v)), fy = ch.fy ?? ((v: number) => String(v))
      for (const xv of ch.xTicks) {const [x, y] = P(xv, ch.y[0]); halo(x, y + 13, fx(xv), '500 13px ' + MONO, dim)}
      for (const yv of ch.yTicks) {const [x, y] = P(ch.x[0], yv); c.textAlign = 'right'; halo(x - 22, y, fy(yv), '500 13px ' + MONO, dim); c.textAlign = 'center'}
      {const [x, y] = P((ch.x[0] + ch.x[1]) / 2, ch.y[0]); halo(x, y + 31, ch.xLabel, '500 13px ' + MONO, dim)}
      // legend: name at the end of each curve
      let k = 0
      for (const cv of ch.curves) {
        if (!cv.label) continue
        const upto = cv.upto ?? Infinity, pts = cv.pts.filter(p => p[0] <= upto + 1e-9)
        if (!pts.length) continue
        const [lx, ly] = pts[pts.length - 1], [x, y] = P(lx, ly)
        for (const dy of [-14, 14, -30, 30, 0]) if (chip(Math.min(x + 10, ex - 30) + 0, y + dy, cv.label, {color: cv.color === ink ? ink : cv.color, border: cv.color + '88'})) break
        k++
      }
      if (ch.source) {const [x, y] = P(ch.x[1], ch.y[1]); c.textAlign = 'right'; halo(x, y - 2, ch.source, 'italic 500 13px ' + SERIF, dim); c.textAlign = 'center'}
    }

    // ---------------------------------------------------------------- segments and polylines (TD arrows, paths, rulers)
    for (const p of sc.polys) {
      if (!visible(p.id)) continue
      const pts = p.pts.map(q => proj(q)).filter(q => q[2]).map(q => [q[0], q[1]] as [number, number])
      line(pts, p.color, (p.width ?? 1.6) * (overview ? .8 : 1), p.dash, p.halo ? 3 : 0)
      if (p.arrow && pts.length > 1) head(pts[pts.length - 2], pts[pts.length - 1], p.color, overview ? 7 : 9)
    }
    for (const sg of sc.segs) {
      if (!visible(sg.id) && !(overview && sg.overview)) continue
      if (overview && !sg.overview && sg.width !== 3) continue
      const a = proj(sg.from), z = proj(sg.to)
      if (!a[2] || !z[2]) continue
      line([[a[0], a[1]], [z[0], z[1]]], sg.color, sg.width ?? 1.5, sg.dash)
      if (sg.arrow && Math.hypot(z[0] - a[0], z[1] - a[1]) > 8) head([a[0], a[1]], [z[0], z[1]], sg.color, 8)
    }

    // ---------------------------------------------------------------- the agent's face (two eyes looking along its last move)
    {
      const e = b.blocks.get('agent')
      if (e && visible('agent') || e && visible('qgrid')) {
        const [x, y] = proj(e!.spec.at, 'agent'), r = e!.spec.size[0] * ppu / 2
        if (r > 6) {
          c.fillStyle = '#FFFFFF'
          for (const s of [-1, 1]) {c.beginPath(); c.ellipse(x + s * r * .32, y - r * .12, r * .2, r * .26, 0, 0, 7); c.fill()}
          c.fillStyle = '#1C1B19'
          for (const s of [-1, 1]) {c.beginPath(); c.arc(x + s * r * .32 + r * .05, y - r * .1, r * .1, 0, 7); c.fill()}
        }
      }
    }

    // ---------------------------------------------------------------- values on the landscape bars, arrows on the duel tables
    const q = b.blocks.get('qgrid')
    if (q && (visible('qgrid')) && !overview) {
      const land = sc.land, g = land.g, subPx = CELL / 3 * ppu
      if (subPx > 26) {
        const n = q.spec.values.length
        for (let i = 0; i < n; i++) {
          const R = Math.floor(i / q.spec.cols), C = i % q.spec.cols, sr = R % 3, sc2 = C % 3
          const a = sr === 0 && sc2 === 1 ? 0 : sr === 1 && sc2 === 2 ? 1 : sr === 2 && sc2 === 1 ? 2 : sr === 1 && sc2 === 0 ? 3 : -1
          if (a < 0) continue
          const st = Math.floor(R / 3) * g.cols + Math.floor(C / 3)
          if (!acts(g, st)) continue
          const {pos, size} = cell(q.spec, i)
          const [x, y, front] = proj([pos.x, pos.y + size.y / 2 + .02, pos.z], 'qgrid')
          if (!front || x < 0 || y < 0 || x > w || y > h) continue
          const v = land.L.value(4 * st + a)
          halo(x, y - 7, (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)).replace('-', '−'), '600 13px ' + MONO, ink)
        }
      }
    }
    for (const id of ['duelS', 'duelE', 'duelQ']) {
      const e = b.blocks.get(id)
      if (!e || !visible(id) || overview) continue
      const cpx = e.spec.size[0] / 12 * ppu
      if (cpx < 24) continue
      const tableOf = sc.duelTables?.[id]
      if (!tableOf) continue
      for (let i = 0; i < 48; i++) {
        if (!tableOf.acts[i]) continue
        const {pos, size} = cell(e.spec, i)
        const [x, y] = proj([pos.x, pos.y + size.y / 2, pos.z], id)
        halo(x, y - 2, ARROWS[tableOf.best[i]], '700 15px ' + MONO, tableOf.path.has(i) ? plum : dim)
      }
    }

    // ---------------------------------------------------------------- notes
    const sizes = {title: '600 15px ' + SERIF, value: '700 13px ' + MONO, small: '500 13px ' + MONO, glyph: '600 20px ' + SERIF, big: '600 18px ' + SERIF}
    const notes = sc.notes.filter(n => overview ? n.overview : (visible(n.id) && !n.onlyOverview)).sort((a, z) => (z.priority ?? 0) - (a.priority ?? 0))
    for (const n of notes) {
      if (!b.blocks.has(n.id)) continue
      const [x0, y0, front] = proj(n.at, n.id)
      if (!front || x0 < 0 || x0 > w || y0 < 0 || y0 > h) continue
      const x = x0 + (n.dx ?? 0), y = y0 - (n.dy ?? 0)
      if (n.kind === 'tag') {chip(x, y, n.text, {color: n.color, border: n.border}); continue}
      if (overview && n.kind === 'title') {halo(x, y, n.text, '600 14px ' + SERIF, ink); continue}
      halo(x, y, n.text, sizes[n.kind], n.color ?? (n.kind === 'small' ? dim : ink))
    }

    // ---------------------------------------------------------------- zone names (overview)
    if (overview) {
      const pts = sc.zones.map(z => proj(z.at))
      // the tour route, in the lecture's order
      c.setLineDash([2, 7]); c.strokeStyle = plum; c.lineWidth = 2.4; c.globalAlpha = .7
      c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke()
      c.setLineDash([]); c.globalAlpha = 1
      sc.zones.forEach((z, i) => {
        const [x, y, front] = pts[i]
        if (!front) return
        c.font = '600 19px ' + SERIF
        const tw = c.measureText(z.title).width + 46, left = x - tw / 2
        used.push([left, y - 16, left + tw, y + 16])
        c.fillStyle = panel; c.strokeStyle = active === z.id ? plum : ink + '55'; c.lineWidth = active === z.id ? 2 : 1
        c.beginPath(); c.roundRect(left, y - 16, tw, 32, 16); c.fill(); c.stroke()
        c.fillStyle = plum; c.beginPath(); c.arc(left + 16, y, 11, 0, 7); c.fill()
        c.fillStyle = panel; c.font = '700 13px ' + UI; c.fillText(String(z.n), left + 16, y + .5)
        c.fillStyle = ink; c.font = '600 19px ' + SERIF; c.fillText(z.title, x + 11, y + 1)
        b.labels.push({x: left, y, w: tw, id: z.id})
      })
    }

    // ---------------------------------------------------------------- locator
    const key = mode + [...focus].join() + sc.blocks.length
    if (key !== lastMini) {
      lastMini = key
      const m = mini.getContext('2d')!, Wm = mini.width, Hm = mini.height
      m.clearRect(0, 0, Wm, Hm)
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
      const rects = [...b.blocks.values()].map(({spec}) => {
        const sx = spec.size[0], sz = spec.plane === 'xy' ? 1 : spec.size[1]
        const r = [spec.at[0] - sx / 2, spec.at[2] - sz / 2, sx, sz, spec.id] as const
        x0 = Math.min(x0, r[0]); x1 = Math.max(x1, r[0] + sx); z0 = Math.min(z0, r[1]); z1 = Math.max(z1, r[1] + sz)
        return r
      })
      const k = Math.min((Wm - 16) / (x1 - x0), (Hm - 16) / (z1 - z0)), ox = (Wm - k * (x1 - x0)) / 2 - k * x0, oz = (Hm - k * (z1 - z0)) / 2 - k * z0
      for (const [x, z, sx, sz, id] of rects) {
        const on = !overview && focus.has(id)
        m.fillStyle = on ? plum : panel; m.strokeStyle = on ? plum : ink + '80'; m.lineWidth = 1
        m.fillRect(ox + x * k, oz + z * k, Math.max(2, sx * k), Math.max(2, sz * k)); m.strokeRect(ox + x * k, oz + z * k, Math.max(2, sx * k), Math.max(2, sz * k))
      }
    }
    void ZONE; void VERMILION
  }
}
