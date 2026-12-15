import * as T from 'three'
import type {World} from '../../../engine/index.ts'
import {cell} from '../../../engine/index.ts'
import type {Block, Ref, XYZ} from '../../../engine/types.ts'
import {paper, type Mode} from '../../../engine/appearance.ts'
import {OPTIMAL, PROBE_Q, SOFT13_V, IS_COLS, IS_ROWS, IS_HI, IS_LO, LOOP_COLS, SE_SIZES, nodeOf, OFFSET, DEPTH, LEVEL, unpack, stats, fmt} from './model.ts'
import type {Scene, State, Note} from './scene.ts'
import {GREEN, VERMILION, TREE_W, TREE_Z, OUT_Z, ZONE, COMB_Y, COMB_K, seData, loopData, probeHands} from './scene.ts'

// The engine draws geometry, shadows, picking and flows. This replaces its label pass with one that
// knows the subject: axis ticks, the true value lines on the charts, the iteration being stepped in
// the tree, zone names and the route between them.
type Bridge = {
  ctx: CanvasRenderingContext2D, cam: T.PerspectiveCamera, w: number, h: number, span: number, mode: Mode,
  focus: Set<string>, labels: {x: number, y: number, w: number, id: string}[], hover?: Ref, selected?: Ref,
  blocks: Map<string, {mesh: T.InstancedMesh, spec: Block}>, paint: () => void
}
const MONO = 'ui-monospace, "SF Mono", Menlo, monospace', SERIF = 'Charter, "Iowan Old Style", "Palatino Linotype", Georgia, serif', UI = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
type Rect = [number, number, number, number]

export function overlay(world: World, get: () => {scene: Scene, s: State}, mini: HTMLCanvasElement, goZone: (step: string) => void) {
  const b = world as unknown as Bridge
  const select = world.onSelect
  world.onSelect = r => {
    if (r.id.startsWith('zone-')) {const z = get().scene.zones.find(z => z.id === r.id); if (z) goZone(z.step)}
    else select?.(r)
  }
  let lastMini = ''
  b.paint = () => {
    const {scene, s} = get()
    const {ctx: c, w, h, cam, mode, focus} = b
    const {ink, panel, dim, focus: hi} = paper[mode]
    const green = mode === 'light' ? GREEN : '#6FC49A'
    const proj = (p: XYZ | T.Vector3): [number, number, boolean] => {
      const v = Array.isArray(p) ? new T.Vector3(...p) : p.clone()
      v.project(cam)
      return [(v.x + 1) * w / 2, (1 - v.y) * h / 2, v.z < 1]
    }
    const ppu = h / b.span
    const overview = !focus.size
    const active = (b.hover ?? b.selected)?.id
    c.clearRect(0, 0, w, h); b.labels = []
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.lineJoin = 'round'
    const used: Rect[] = []
    const free = (r: Rect) => r[0] > 2 && r[2] < w - 2 && r[1] > 2 && r[3] < h - 2 && !used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])
    const on = (id: string) => {const e = b.blocks.get(id); return !!e && (overview || focus.has(id) || active === id) && e.mesh.layers.isEnabled(0)}
    const entry = (id: string) => b.blocks.get(id)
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
      const r: Rect = [x - tw / 2 - 2, y - size * .55, x + tw / 2 + 2, y + size * .55]
      if (!force && !free(r)) return false
      used.push(r)
      c.strokeStyle = panel; c.lineWidth = 4; c.strokeText(text, x, y + .5)
      c.fillStyle = color; c.fillText(text, x, y + .5)
      return true
    }
    function line(pts: [number, number][], color: string, width: number, dash: number[] = []) {
      if (pts.length < 2) return
      c.save(); c.strokeStyle = color; c.lineWidth = width; c.setLineDash(dash)
      c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.restore()
    }
    /** A point on a standing (xy) chart: column fraction u ∈ [0,1] left→right, v ∈ [0,1] bottom→top. */
    function onPanel(id: string, u: number, v: number): [number, number] {
      const e = entry(id)!, sp = e.spec
      const p = new T.Vector3(sp.at[0] - sp.size[0] / 2 + u * sp.size[0], sp.at[1] - sp.size[1] / 2 + v * sp.size[1], sp.at[2] + (sp.thickness ?? .2) / 2 + .02).add(e.mesh.position)
      const [x, y] = proj(p); return [x, y]
    }
    const cellTop = (id: string, i: number): T.Vector3 => {
      const e = entry(id)!, {pos, size} = cell(e.spec, i)
      return pos.add(e.mesh.position).add(new T.Vector3(0, size.y / 2, 0))
    }

    // ---------------------------------------------------------------- strip: zero line for the returns
    if (on('gbars')) {
      const e = entry('gbars')!, sp = e.spec
      const a = proj(new T.Vector3(sp.at[0] - sp.size[0] / 2 - .4, sp.at[1], sp.at[2]).add(e.mesh.position)), z = proj(new T.Vector3(sp.at[0] + sp.size[0] / 2 + .4, sp.at[1], sp.at[2]).add(e.mesh.position))
      line([[a[0], a[1]], [z[0], z[1]]], ink + '88', 1)
    }
    // ---------------------------------------------------------------- comb: the exact value and ±σ/√n
    if (on('comb') && !overview) {
      const e = entry('comb')!, sp = e.spec, C = sp.cols
      const at = (i: number, v: number) => {const p = proj(new T.Vector3(sp.at[0] - sp.size[0] / 2 + (i + .5) * sp.size[0] / C, COMB_Y + v * COMB_K, sp.at[2]).add(e.mesh.position)); return [p[0], p[1]] as [number, number]}
      const q = PROBE_Q[s.probeA], g = probeHands(s.probeA).map(h => h.g), sd = stats(g).sd
      line([at(0, q), at(C - 1, q)], green, 2)
      halo(at(C - 1, q)[0] + 4, at(C - 1, q)[1] - 12, 'exact ' + fmt(q, 3), '600 13px ' + MONO, green)
      const upper: [number, number][] = [], lower: [number, number][] = []
      for (let i = 1; i < C; i += 2) {upper.push(at(i, Math.min(1.4, q + sd / Math.sqrt(i + 1)))); lower.push(at(i, Math.max(-1.4, q - sd / Math.sqrt(i + 1))))}
      line(upper, ink + '77', 1, [3, 3]); line(lower, ink + '77', 1, [3, 3])
      halo(upper[3][0] + 30, upper[3][1] - 10, '± σ/√n', '500 13px ' + MONO, dim)
    }
    // ---------------------------------------------------------------- σ/√N on the batch-mean chart
    if (on('se') && !overview) {
      const se = seData(), sd = se.spread[0], q = PROBE_Q[1], n = SE_SIZES.length
      const v = (m: number) => (m + 1) / 2   // bins run from +1 at the top to −1 at the bottom
      const up: [number, number][] = [], lo: [number, number][] = []
      SE_SIZES.forEach((N, k) => {up.push(onPanel('se', (k + .5) / n, v(Math.min(1, q + sd / Math.sqrt(N))))); lo.push(onPanel('se', (k + .5) / n, v(Math.max(-1, q - sd / Math.sqrt(N)))))})
      line(up, green, 2); line(lo, green, 2)
      const [tx, ty] = onPanel('se', 1, v(q))
      halo(tx + 34, ty, 'q ' + fmt(q, 3), '600 13px ' + MONO, green)
      const [lx, ly] = onPanel('se', 0, 1.06); halo(lx + 18, ly, '+1', '500 12px ' + MONO, dim)
      const [bx, by] = onPanel('se', 0, -.06); halo(bx + 18, by, '−1', '500 12px ' + MONO, dim)
    }
    // ---------------------------------------------------------------- importance sampling: the true value
    for (const id of ['iso', 'isw']) {
      if (!on(id) || overview) continue
      const v = (SOFT13_V - IS_LO) / (IS_HI - IS_LO)
      const a = onPanel(id, 0, v), z = onPanel(id, 1, v)
      line([a, z], green, 2, [6, 4])
      halo(z[0] - 52, z[1] - 13, 'v_π ' + fmt(SOFT13_V, 3), '600 13px ' + MONO, green)
      for (const t of [-2, 0, 2]) {const [x, y] = onPanel(id, 0, (t - IS_LO) / (IS_HI - IS_LO)); halo(x - 14, y, t > 0 ? '+' + t : fmt(t), '500 12px ' + MONO, dim)}
      void IS_ROWS; void IS_COLS
    }
    // ---------------------------------------------------------------- infinite variance: ten runs as lines
    if (on('loopB')) {
      const L = loopData(), top = 3
      const pt = (k: number, val: number) => onPanel('loopB', (k + .5) / LOOP_COLS, Math.min(val, top) / top)
      if (!overview) for (const t of [0, 1, 2, 3]) {const [x, y] = onPanel('loopB', 0, t / top); halo(x - 12, y, String(t), '500 12px ' + MONO, dim)}
      line([onPanel('loopB', 0, 1 / top), onPanel('loopB', 1, 1 / top)], green, 1.5, [6, 4])
      L.ord.forEach(r => {
        const pts = Array.from(r, (val, k) => pt(k, val))
        line(pts, ink + (overview ? '66' : '99'), overview ? 1 : 1.3)
        r.forEach((val, k) => {if (val > top) {const [x, y] = pt(k, top); c.fillStyle = VERMILION; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x - 4, y); c.lineTo(x + 4, y); c.fill()}})
      })
      const wt = L.wt[0], first = wt.findIndex(v => v > 0)
      if (first >= 0) line(Array.from(wt, (val, k) => pt(k, val)).slice(first), green, 2.4)
      if (!overview) {
        const [x, y] = onPanel('loopB', 1, 1 / top); halo(x + 44, y - 12, 'weighted = 1', '600 13px ' + MONO, green)
        const [x2, y2] = onPanel('loopB', 1, .93); halo(x2 + 40, y2, 'ordinary', '600 13px ' + MONO, ink)
      }
    }
    // ---------------------------------------------------------------- policy grids: disagreements, untried pairs, selection
    for (const u of [0, 1]) {
      const id = 'p' + u
      if (!on(id) || overview) continue
      const e = entry(id)!, px = e.spec.size[0] / 10 * ppu
      for (let i = 0; i < 100; i++) {
        const S = u * 100 + (21 - Math.floor(i / 10) - 12) * 10 + i % 10
        const [x, y] = proj(cellTop(id, i))
        if (S === s.sel) {c.strokeStyle = hi; c.lineWidth = 3; c.strokeRect(x - px * .45, y - px * .3, px * .9, px * .6)}
        if (s.view === 0 && s.method !== 3 && s.method !== 5 && scene.ctrl.policy[S] !== OPTIMAL[S] && px > 9) {c.fillStyle = VERMILION; c.beginPath(); c.arc(x, y, Math.max(2.5, px * .13), 0, 7); c.fill()}
        if (s.view === 1 && px > 9) {
          const v = scene.ctrl.visits[S]
          if (!v[0] || !v[1]) {c.strokeStyle = VERMILION; c.lineWidth = 1.8; const r = Math.max(3, px * .17); c.beginPath(); c.moveTo(x - r, y - r * .6); c.lineTo(x + r, y + r * .6); c.moveTo(x + r, y - r * .6); c.lineTo(x - r, y + r * .6); c.stroke()}
        }
      }
    }
    // ---------------------------------------------------------------- tree: the iteration being stepped, node counts
    const treeOn = on('T0')
    if (treeOn) {
      const pad = (id: number) => {const {d, i} = nodeOf(id); return cellTop('B' + d, i)}
      const it = scene.cur
      if (it && !overview && s.phase < 4) {
        const P = it.path.map(k => proj(pad(k))).map(([x, y]) => [x, y] as [number, number])
        const upto = s.phase === 0 && it.expanded >= 0 ? P.length - 1 : P.length
        line(P.slice(0, upto), hi, 5)
        if (s.phase >= 1 && it.expanded >= 0) {const [x, y] = P[P.length - 1]; c.strokeStyle = hi; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 11, 0, 7); c.stroke()}
        if (s.phase >= 2) {
          const last = it.rollout.length ? it.rollout[it.rollout.length - 1] : it.path[it.path.length - 1]
          const leaf = last - OFFSET[DEPTH]
          const pts = [P[P.length - 1], ...it.rollout.map(k => {const [x, y] = proj(pad(k)); return [x, y] as [number, number]})]
          const [ox, oy] = proj(cellTop('out', leaf)); pts.push([ox, oy])
          line(pts, hi, 3, [6, 5])
          chip(ox, oy + 20, 'reward ' + it.reward, {force: true, border: hi})
        }
        if (s.phase === 3) for (let k = P.length - 1; k > 0; k--) {
          const [x1, y1] = P[k], [x0, y0] = P[k - 1], a = Math.atan2(y0 - y1, x0 - x1), mx = (x0 + x1) / 2, my = (y0 + y1) / 2
          c.save(); c.translate(mx, my); c.rotate(a); c.fillStyle = ink; c.beginPath(); c.moveTo(8, 0); c.lineTo(-5, -6); c.lineTo(-5, 6); c.closePath(); c.fill(); c.restore()
        }
      }
      // W/N above the towers of the upper levels.
      for (let d = 0; d <= (overview ? 1 : 3); d++) {
        const span = TREE_W / LEVEL[d] * ppu
        if (span < 36 && d > 0) continue
        for (let i = 0; i < LEVEL[d]; i++) {
          const id = OFFSET[d] + i
          if (!scene.inTree[id] || !scene.N[id]) continue
          const [x, y, front] = proj(cellTop('T' + d, i))
          if (!front) continue
          halo(x, y - 12, fmt(scene.Wn[id], 0) + '/' + fmt(scene.N[id], 0), (d < 2 ? '700 14px ' : '600 12px ') + MONO, ink)
        }
      }
    }

    // ---------------------------------------------------------------- notes
    const notes = scene.notes.filter(n => !n.hide && (overview ? n.overview : on(n.id))).sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
    for (const n of notes) {
      const e = entry(n.id)
      if (!e) continue
      const [x, y, front] = proj(new T.Vector3(...n.at).add(e.mesh.position))
      if (!front || x < 0 || x > w || y < 0 || y > h) continue
      if (n.kind === 'big') {halo(x, y, n.text, '700 ' + Math.round(Math.max(16, Math.min(30, ppu * 1.4))) + 'px ' + SERIF, ink); continue}
      if (n.kind === 'title') {if (overview && ppu < 5) continue; halo(x, y, n.text, 'italic 600 ' + (overview ? 15 : 17) + 'px ' + SERIF, ink); continue}
      if (n.kind === 'tag') {if (ppu < 7) continue; chip(x, y, n.text, {color: n.color}); continue}
      if (n.kind === 'value') {if (ppu < 9) continue; halo(x, y, n.text, '600 ' + Math.round(Math.max(13, Math.min(19, ppu * .32))) + 'px ' + MONO, n.color ?? ink); continue}
      if (ppu < 8) continue
      halo(x, y, n.text, '500 ' + Math.round(Math.max(13, Math.min(16, ppu * .26))) + 'px ' + MONO, n.color ?? dim)
    }

    // ---------------------------------------------------------------- zone names and the route
    if (overview) {
      for (const r of scene.routes) {
        const q = r.pts.map(p => proj(p)).map(([x, y]) => [x, y] as [number, number])
        line(q, green, 2.2, [7, 5])
        const [x1, y1] = q[q.length - 1], [x0, y0] = q[q.length - 2], ang = Math.atan2(y1 - y0, x1 - x0)
        c.save(); c.translate(x1, y1); c.rotate(ang); c.fillStyle = green
        c.beginPath(); c.moveTo(4, 0); c.lineTo(-9, -6); c.lineTo(-9, 6); c.closePath(); c.fill(); c.restore()
        const [a0, a1] = [q[r.at], q[r.at + 1]]
        chip((a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2 + (r.above ? -15 : 15), r.label, {color: green, border: green, font: 'italic 500 14px ' + SERIF, force: true})
      }
      scene.zones.forEach((z, i) => {
        const [x, y, front] = proj(z.at)
        if (!front) return
        c.font = '600 20px ' + SERIF
        const tw = c.measureText(z.title).width + 46, left = x - tw / 2
        used.push([left, y - 16, left + tw, y + 16])
        c.fillStyle = panel; c.strokeStyle = active === z.id ? green : ink + '55'; c.lineWidth = active === z.id ? 2 : 1
        c.beginPath(); c.roundRect(left, y - 16, tw, 32, 16); c.fill(); c.stroke()
        c.fillStyle = green; c.beginPath(); c.arc(left + 16, y, 11, 0, 7); c.fill()
        c.fillStyle = panel; c.font = '700 13px ' + UI; c.fillText(String(i + 1), left + 16, y + .5)
        c.fillStyle = ink; c.font = '600 20px ' + SERIF; c.fillText(z.title, x + 11, y + 1)
        b.labels.push({x: left, y, w: tw, id: z.id})
      })
    }

    // ---------------------------------------------------------------- locator
    const key = mode + [...focus].join()
    if (key !== lastMini) {
      lastMini = key
      const m = mini.getContext('2d')!, Wd = mini.width, Hd = mini.height
      m.clearRect(0, 0, Wd, Hd)
      const k = Math.min(Wd / 104, Hd / 58), ox = Wd / 2, oz = Hd / 2 + 9 * k
      for (const {spec} of b.blocks.values()) {
        const lit = overview || focus.has(spec.id)
        m.fillStyle = lit && !overview ? green : dim; m.globalAlpha = lit ? .85 : .25
        const sx = spec.size[0], sz = spec.plane === 'xy' ? Math.max(.6, spec.thickness ?? .6) : Math.min(spec.size[1], spec.gap && spec.gap > .5 ? 1.5 : spec.size[1])
        m.fillRect(ox + (spec.at[0] - sx / 2) * k, oz + (spec.at[2] - sz / 2) * k, Math.max(1.5, sx * k), Math.max(1.5, sz * k))
      }
      m.globalAlpha = 1
      void ZONE; void TREE_Z; void OUT_Z; void unpack
    }
  }
}
