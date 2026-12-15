import * as T from 'three'
import type {World} from '../../../engine/index.ts'
import {cell} from '../../../engine/index.ts'
import type {Block, Ref, XYZ} from '../../../engine/types.ts'
import {paper, type Mode} from '../../../engine/appearance.ts'
import {fmt, ACT} from './model.ts'
import {AMBER, VERMILION, CHECK, sub, type Scene, type State} from './scene.ts'

// The engine draws geometry, shadows, picking and flows. This replaces its label pass with one that
// knows the subject: cell values, greedy arrows, the lookahead's operator, the funnel's γ^k envelope,
// the GPI board, zone names. Same bridge as the other maps of this batch.
type Bridge = {
  ctx: CanvasRenderingContext2D, cam: T.PerspectiveCamera, w: number, h: number, span: number, mode: Mode,
  focus: Set<string>, labels: {x: number, y: number, w: number, id: string}[], hover?: Ref, selected?: Ref,
  blocks: Map<string, {mesh: T.InstancedMesh, spec: Block}>, links: Map<string, {line: T.Object3D, curve: T.Curve<T.Vector3>, spec: {id: string, from: Ref, to: Ref, color?: string}}>,
  paint: () => void, stale: boolean
}
const MONO = 'ui-monospace, "SF Mono", Menlo, monospace', SERIF = 'Charter, "Iowan Old Style", "Palatino Linotype", Georgia, serif', UI = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
type Rect = [number, number, number, number]
const DIR: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]]

export function overlay(world: World, get: () => {scene: Scene, s: State}, mini: HTMLCanvasElement, goZone: (step: string) => void, pickCell: (r: Ref) => boolean) {
  const b = world as unknown as Bridge
  const select = world.onSelect
  world.onSelect = r => {
    if (r.id.startsWith('zone-')) {const z = get().scene.zones.find(z => z.id === r.id); if (z) goZone(z.step); return}
    pickCell(r)
    select?.(r)
  }
  let lastMini = ''
  b.paint = () => {
    const {scene: sc, s} = get()
    const {ctx: c, w, h, cam, mode, focus} = b
    const {ink, panel, dim, focus: hi} = paper[mode]
    const amber = mode === 'light' ? AMBER : '#E0A050'
    const proj = (p: XYZ | T.Vector3): [number, number, boolean] => {
      const v = Array.isArray(p) ? new T.Vector3(...p) : p.clone()
      v.project(cam)
      return [(v.x + 1) * w / 2, (1 - v.y) * h / 2, v.z < 1]
    }
    const overview = !focus.size
    const active = (b.hover ?? b.selected)?.id
    c.clearRect(0, 0, w, h); b.labels = []
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineCap = 'round'
    const used: Rect[] = []
    const free = (r: Rect) => r[0] > 2 && r[2] < w - 2 && r[1] > 2 && r[3] < h - 2 && !used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])
    const visible = (id: string) => (overview || focus.has(id) || active === id) && !!b.blocks.get(id)?.mesh.layers.isEnabled(0)
    function chip(x: number, y: number, text: string, opt: {font?: string, color?: string, border?: string, force?: boolean, fill?: string, align?: 'left' | 'center' | 'right'} = {}) {
      c.font = opt.font ?? '600 13px ' + MONO
      const tw = c.measureText(text).width, pad = 6, hh = 11
      let left = opt.align === 'left' ? x : opt.align === 'right' ? x - tw - 2 * pad : x - tw / 2 - pad
      if (opt.force) left = Math.max(6, Math.min(w - tw - 2 * pad - 6, left))
      const r: Rect = [left, y - hh, left + tw + 2 * pad, y + hh]
      if (!opt.force && !free(r)) return false
      used.push(r)
      c.fillStyle = opt.fill ?? panel; c.strokeStyle = opt.border ?? ink + '40'; c.lineWidth = 1
      c.beginPath(); c.roundRect(r[0], r[1], r[2] - r[0], r[3] - r[1], 4); c.fill(); c.stroke()
      c.fillStyle = opt.color ?? ink; c.textAlign = 'center'; c.fillText(text, (r[0] + r[2]) / 2, y + .5)
      return true
    }
    function halo(x: number, y: number, text: string, font: string, color: string, force = false) {
      c.font = font
      const tw = c.measureText(text).width, size = parseFloat(font.match(/([\d.]+)px/)![1])
      const r: Rect = [x - tw / 2 - 2, y - size * .55, x + tw / 2 + 2, y + size * .55]
      if (!force && !free(r)) return false
      used.push(r)
      c.textAlign = 'center'; c.strokeStyle = panel; c.lineWidth = 4; c.strokeText(text, x, y + .5)
      c.fillStyle = color; c.fillText(text, x, y + .5)
      return true
    }
    const world3 = (id: string, p: XYZ): XYZ => {const e = b.blocks.get(id); return e ? [p[0] + e.mesh.position.x, p[1] + e.mesh.position.y, p[2] + e.mesh.position.z] : p}
    const pxPer = (p: XYZ, d: number) => {const [x0, y0] = proj(p), [x1, y1] = proj([p[0] + d, p[1], p[2]]); return Math.hypot(x1 - x0, y1 - y0)}

    // ---------------------------------------------------------------- overview: the route through the zones in lecture order (under every label)
    if (overview) {
      const q = sc.route.map(p => proj(p))
      c.save(); c.strokeStyle = amber; c.lineWidth = 2.2; c.setLineDash([7, 5]); c.globalAlpha = .9
      c.beginPath(); q.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.restore()
      for (let i = 1; i < q.length; i++) {
        const [x0, y0] = q[i - 1], [x1, y1] = q[i], ang = Math.atan2(y1 - y0, x1 - x0)
        if (Math.hypot(x1 - x0, y1 - y0) < 150) continue
        c.save(); c.translate(x0 + (x1 - x0) * .5, y0 + (y1 - y0) * .5); c.rotate(ang); c.fillStyle = amber
        c.beginPath(); c.moveTo(6, 0); c.lineTo(-7, -6); c.lineTo(-7, 6); c.closePath(); c.fill(); c.restore()
      }
    }

    // ---------------------------------------------------------------- the GPI board (drawn first: it is a surface)
    if (visible('gpi')) {
      const e = b.blocks.get('gpi')!, [gx, gy, gz] = e.spec.at
      const P = (u: number, v: number) => proj([gx - 4 + u * 8, gy + .12, gz + 4 - v * 8])
      const path = sc.tr.path
      const m1 = Math.max(1e-9, ...path.map(p => p.e1)), m2 = Math.max(1e-9, ...path.map(p => p.e2))
      const [ox, oy] = P(0, 0), [ax, ay] = P(1, 0), [bx2, by2] = P(0, 1)
      c.strokeStyle = amber; c.lineWidth = 2.4
      c.beginPath(); c.moveTo(bx2, by2); c.lineTo(ox, oy); c.lineTo(ax, ay); c.stroke()
      if (!overview) {
        const ang = Math.atan2(by2 - oy, bx2 - ox)
        c.save(); c.translate((ox + bx2) / 2 - 16, (oy + by2) / 2); c.rotate(ang + (Math.cos(ang) < 0 ? Math.PI : 0)); c.font = '600 14px ' + MONO; c.fillStyle = amber; c.fillText('π = greedy(v)', 0, 0); c.restore()
        c.font = '600 14px ' + MONO; c.fillStyle = amber; c.fillText('v = v_π', (ox + ax) / 2, oy + 18)
        used.push([ox - 30, oy - 10, ax + 10, oy + 26])
      }
      c.strokeStyle = ink; c.lineWidth = 1.4; c.beginPath()
      path.forEach((p, i) => {const [x, y] = P(Math.sqrt(p.e2 / m2) * .94, Math.sqrt(p.e1 / m1) * .94); i ? c.lineTo(x, y) : c.moveTo(x, y)}); c.stroke()
      path.forEach((p, i) => {
        const [x, y] = P(Math.sqrt(p.e2 / m2) * .94, Math.sqrt(p.e1 / m1) * .94)
        c.fillStyle = p.kind === 'improve' ? amber : i === 0 ? hi : ink
        c.beginPath(); c.arc(x, y, i === 0 ? 5 : 3, 0, 7); c.fill()
      })
      if (!overview) {
        const [x0, y0] = P(Math.sqrt(path[0].e2 / m2) * .94, Math.sqrt(path[0].e1 / m1) * .94)
        chip(x0 + 4, y0 - 16, 'start: v = 0, π₀', {align: 'left', font: '500 12px ' + MONO})
        chip(ox + 6, oy - 16, 'v*, π*', {align: 'left', color: amber, font: '600 12px ' + MONO})
        const [tx, ty] = P(.5, 1.07)
        halo(tx, ty, 'axes: √ of the gap, so small gaps stay visible', '500 12px ' + MONO, dim)
      }
    }

    // ---------------------------------------------------------------- funnel envelope γ^k |e_0|
    if (visible('fnA')) {
      const A = b.blocks.get('fnA')!.spec, Bk = b.blocks.get('fnB')!.spec
      for (const [spec, devs] of [[A, sc.devA], [Bk, sc.devB]] as const) {
        c.strokeStyle = ink; c.lineWidth = 1.2; c.setLineDash([4, 3]); c.beginPath()
        devs.forEach((d0, k) => {
          const env = Math.abs(devs[0]) * Math.pow(sc.spec.gamma, k) * Math.sign(devs[0] || 1)
          const {pos} = cell(spec, k)
          const [x, y] = proj([pos.x, sc.fBase + env / sc.fmax * sc.fH, pos.z])
          k ? c.lineTo(x, y) : c.moveTo(x, y); void d0
        })
        c.stroke(); c.setLineDash([])
      }
      if (!overview) {
        const {pos} = cell(A, 0), {pos: end} = cell(A, A.values.length - 1)
        const [x0, y0] = proj([pos.x - .9, sc.fBase, pos.z + .6]), [x1, y1] = proj([end.x + .9, sc.fBase, end.z + .6])
        chip(x1 + 6, y1, 'v*', {align: 'left', color: amber})
        void x0; void y0
        const [lx, ly] = proj([pos.x, sc.fBase + Math.sign(sc.devA[0]) * (Math.abs(sc.devA[0]) / sc.fmax * sc.fH + .5), pos.z])
        chip(lx, ly - 8 * Math.sign(sc.devA[0] || 1), 'A: v₀ = ' + fmt(s.a, 0), {font: '600 12px ' + MONO})
        const {pos: pb} = cell(Bk, 0)
        const [lx2, ly2] = proj([pb.x, sc.fBase + Math.sign(sc.devB[0]) * (Math.abs(sc.devB[0]) / sc.fmax * sc.fH + .5), pb.z])
        chip(lx2, ly2 + 8 * Math.sign(sc.devB[0] || -1), 'B: v₀ = ' + fmt(s.b, 0), {font: '600 12px ' + MONO})
        const kk = [1, 5, 10, 20].filter(k => k < sc.gaps.length)
        for (const k of kk) {
          const {pos: p} = cell(A, k)
          const [x, y] = proj([p.x, sc.fBase, p.z - 1.4])
          halo(x, y, 'k=' + k, '500 12px ' + MONO, dim)
        }
        const [gx, gy] = proj([pos.x + sc.fW * .62, sc.fBase + sc.fH * .72, pos.z])
        halo(gx, gy, 'gap ‖vᴬ − vᴮ‖  ' + [0, 1, 2, 3].map(k => fmt(sc.gaps[k], 1)).join(' → ') + ' …  ×' + fmt(sc.spec.gamma) + ' a sweep', '600 13px ' + MONO, ink, true)
      }
    }

    // ---------------------------------------------------------------- cell values (captions) on focused blocks
    for (const [id, e] of b.blocks) {
      const spec = e.spec
      if (!spec.caption || !visible(id)) continue
      if (/^vi\d$/.test(id) && !sc.viIds.slice(-2).includes(id) || /^pi\d+$/.test(id) && !sc.piIds.slice(-2).includes(id) || /^jk\d$/.test(id) && id !== 'jk' + s.jack) continue
      const rows = Math.ceil(spec.values.length / spec.cols)
      const dx = spec.size[0] / spec.cols, dz = spec.size[1] / rows
      const {pos: p0} = cell(spec, 0)
      const px = pxPer([p0.x, p0.y, p0.z], Math.min(dx, dz))
      if (id === 'viR' && sc.viIds.length > 1 || px < (id.startsWith('jk') ? 17 : /^(vi|pi)\d/.test(id) ? 36 : 30) || overview && !id.startsWith('bkT')) continue
      const size = Math.round(Math.max(12, Math.min(id.startsWith('mdp') ? 17 : 15, px * .3)))
      for (let i = 0; i < spec.values.length; i++) {
        const t = spec.caption(i, spec.values[i])
        if (!t) continue
        const {pos, size: sz} = cell(spec, i)
        const top: XYZ = spec.plane === 'xy' ? [pos.x, pos.y, pos.z + sz.z / 2] : [pos.x, pos.y + sz.y / 2, pos.z]
        const yOff = id.startsWith('jk') || id.startsWith('Pm') ? 0 : -dz * .12
        const [x, y, front] = proj(world3(id, [top[0], top[1], top[2] + (spec.plane === 'xy' ? 0 : yOff)]))
        if (!front || x < 0 || x > w || y < 0 || y > h) continue
        c.font = '600 ' + size + 'px ' + MONO; c.textAlign = 'center'
        c.fillStyle = mode === 'light' || spec.quantity === 'signed' || spec.quantity === 'share' ? '#1C1B19' : '#ECE8DF'
        const v = spec.values[i]
        // On strongly coloured cells use paper-coloured text for contrast.
        const strong = spec.quantity === 'signed' && Math.abs(v) / (spec.max || 1) > .62
        if (strong) c.fillStyle = '#FFFFFF'
        c.fillText(t, x, y)
      }
    }

    // ---------------------------------------------------------------- arrows (greedy policies, the evaluated policy)
    for (const a of sc.arrows) {
      if (!visible(a.id)) continue
      const p = world3(a.id, a.at), px = pxPer(p, a.len / .3)
      if (px < 15) continue
      const big = px >= 40
      for (const [k, d] of a.dirs.entries()) {
        const [ux, uz] = DIR[d]
        const col = a.changed?.[k] ? amber : a.faint ? dim : ink
        c.strokeStyle = col; c.fillStyle = col
        if (big) {
          // A chevron near the cell edge, leaving the centre for the number.
          const r = a.len * .9, base: XYZ = [p[0] + ux * r, p[1], p[2] + uz * r], tip: XYZ = [p[0] + ux * (r + a.len * .62), p[1], p[2] + uz * (r + a.len * .62)]
          const side: XYZ = [-uz * a.len * .42, 0, ux * a.len * .42]
          const [x0, y0] = proj([base[0] + side[0], base[1], base[2] + side[2]]), [x1, y1] = proj(tip), [x2, y2] = proj([base[0] - side[0], base[1], base[2] - side[2]])
          c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2); c.closePath()
          c.lineWidth = 2.5; c.strokeStyle = '#FFFFFF'; c.stroke(); c.fill()
        } else {
          const [x0, y0] = proj(p), [x1, y1] = proj([p[0] + ux * a.len, p[1], p[2] + uz * a.len])
          const ang = Math.atan2(y1 - y0, x1 - x0), hd = Math.max(3, Math.min(6, px * .14))
          c.lineWidth = a.changed?.[k] ? 2 : 1.4
          c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke()
          c.beginPath(); c.moveTo(x1 + Math.cos(ang) * hd * .6, y1 + Math.sin(ang) * hd * .6)
          c.lineTo(x1 - Math.cos(ang - .55) * hd, y1 - Math.sin(ang - .55) * hd); c.lineTo(x1 - Math.cos(ang + .55) * hd, y1 - Math.sin(ang + .55) * hd); c.closePath(); c.fill()
        }
      }
    }

    // ---------------------------------------------------------------- selected state rings (mdp grid and towers)
    for (const id of ['mdp', ...sc.viIds.slice(-1), ...sc.piIds.slice(-1)]) {
      if (!visible(id)) continue
      const e = b.blocks.get(id)!, {pos, size} = cell(e.spec, sc.sel)
      const r = size.x / 2
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => proj([pos.x + u * r, pos.y + size.y / 2 + .01, pos.z + v * r]))
      c.strokeStyle = hi; c.lineWidth = 3; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.stroke()
    }

    // ---------------------------------------------------------------- exits on the editable grid: a band along the tile's far edge
    if (visible('mdp')) {
      const e = b.blocks.get('mdp')!
      sc.spec.kinds.forEach((k, i) => {
        if (k !== 'x') return
        const {pos, size} = cell(e.spec, i), r = size.x / 2, top = pos.y + size.y / 2 + .01
        const pts = [[-.86, -.86], [.86, -.86], [.86, -.6], [-.86, -.6]].map(([u, v]) => proj(world3('mdp', [pos.x + u * r, top, pos.z + v * r])))
        c.fillStyle = sc.spec.exitR[i] >= 0 ? amber : VERMILION
        c.beginPath(); pts.forEach(([x, y], j) => j ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill()
      })
    }

    // ---------------------------------------------------------------- the analytic solve failed: flag the empty inverse
    if (!sc.evalSolve.N && visible('Nm')) {
      const e = b.blocks.get('Nm')!.spec, hx = e.size[0] / 2 + .2, hz = e.size[1] / 2 + .2
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => proj([e.at[0] + u * hx, e.at[1] + .2, e.at[2] + v * hz]))
      c.strokeStyle = VERMILION; c.lineWidth = 2.5; c.setLineDash([9, 5]); c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.stroke(); c.setLineDash([])
    }

    // ---------------------------------------------------------------- cells the sweep checker marked wrong
    const ck = sc.shown.indexOf(CHECK.k)
    if (ck > 0 && CHECK.wrong.length && visible('vi' + ck)) {
      const e = b.blocks.get('vi' + ck)!
      for (const x of CHECK.wrong) {
        const {pos, size} = cell(e.spec, x), r = size.x / 2 - .04
        const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => proj([pos.x + u * r, pos.y + size.y / 2 + .02, pos.z + v * r]))
        c.strokeStyle = VERMILION; c.lineWidth = 3; c.setLineDash([7, 4]); c.beginPath(); pts.forEach(([x2, y2], i) => i ? c.lineTo(x2, y2) : c.moveTo(x2, y2)); c.closePath(); c.stroke(); c.setLineDash([])
      }
    }

    // ---------------------------------------------------------------- the lookahead: operator, expression, p's, q's
    if (visible('bkS')) {
      const root = b.blocks.get('bkS')!.spec.at
      const [rx, ry] = proj(root)
      const op = sc.bkOp === 'max' ? 'max' : sc.bkOp === 'eval' ? 'Σ π(a|s)' : 'argmax'
      if (!overview) {
        halo(rx, ry - 30, op + ' over a', '600 17px ' + SERIF, ink, true)
        chip(rx + 64, ry + 2, (sc.bkOp === 'argmax' ? 'π′(s) = ' + sc.bestA.map(a => ACT[a]).join('=') : 'v = ' + fmt(sc.newV, 3)), {align: 'left', border: hi, force: true})
      } else halo(rx, ry - 26, op, '600 15px ' + SERIF, ink, true)
      for (let a = 0; a < 4; a++) {
        const id = 'bkA' + a
        const at = b.blocks.get(id)!.spec.at
        const [x, y] = proj(at)
        if (!overview) chip(x, y - 22, ACT[a] + '  ' + fmt(sc.qs[a], 2), {font: '600 13px ' + MONO, color: sc.bestA.includes(a) && sc.bkOp !== 'eval' ? amber : ink, border: sc.bestA.includes(a) && sc.bkOp !== 'eval' ? amber : undefined})
      }
      if (!overview) for (const [id, l] of b.links) {
        if (!id.startsWith('bkO')) continue
        const [x, y, f] = proj(l.curve.getPoint(.55))
        if (f) {
          const p = +(b.blocks.has(l.spec.from.id) ? (id.split('_')[0], (l.spec as unknown as {strength: number}).strength) : 0)
          halo(x, y, fmt(p), '600 12px ' + MONO, dim)
        }
      }
      // the expression itself, as the title of the shelf of four lookaheads; hovering it opens the best action's arithmetic
      const shelf = b.blocks.get('bkQ')?.spec.at ?? root
      const [ex, ey] = proj([shelf[0], shelf[1] + 4.9, shelf[2]])
      const text = overview ? 'R + γ E[v(S′)]' : 'Rₛᵃ + γ E[ v(Sₜ₊₁) | Sₜ = s, Aₜ = a ]'
      c.font = (overview ? '600 14px ' : '600 16px ') + MONO
      const tw = c.measureText(text).width + 16
      if (chip(ex, ey, text, {font: (overview ? '600 14px ' : '600 16px ') + MONO, border: amber, color: ink, force: true}))
        b.labels.push({x: ex - tw / 2, y: ey, w: tw, id: 'bkA' + (sc.bestA[0] ?? 0)})
      if (!overview) halo(ex, ey + 22, 'one-step lookahead · q(s, a) for each action', '500 12px ' + MONO, dim)
    }
    if (visible('bkQ')) {
      const e = b.blocks.get('bkQ')!.spec
      for (let a = 0; a < 4; a++) {
        const {pos, size} = cell(e, a)
        const v = sc.qs[a], topY = pos.y + Math.sign(v) * size.y / 2
        const [x, y] = proj([pos.x, topY, pos.z])
        if (!overview) halo(x, y + (v >= 0 ? -12 : 12), fmt(v, 2), '600 13px ' + MONO, sc.bestA.includes(a) && sc.bkOp !== 'eval' ? amber : ink)
        const [lx, ly] = proj([pos.x, e.at[1] - .05, pos.z + .95])
        if (!overview) halo(lx, ly, ACT[a], '600 13px ' + MONO, dim)
      }
      // a level line: v_π(s) for the improvement theorem, or the backed-up value
      const lvl = sc.vLevel ?? (sc.bkOp === 'eval' ? sc.newV : undefined)
      if (lvl !== undefined && !overview) {
        const y3 = e.at[1] + Math.sign(lvl) * Math.max(.06, Math.abs(lvl) / sc.qmax * 3)
        const [x0, y0] = proj([e.at[0] - e.size[0] / 2 - .3, y3, e.at[2]]), [x1, y1] = proj([e.at[0] + e.size[0] / 2 + .3, y3, e.at[2]])
        c.strokeStyle = ink; c.lineWidth = 1.6; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([])
        chip(x1 + 6, y1, (sc.vLevel !== undefined ? 'v_π(s) ' : 'average ') + fmt(lvl, 2), {align: 'left', font: '600 12px ' + MONO})
      }
    }

    // ---------------------------------------------------------------- notes (tags, titles, values)
    const notes = sc.notes.filter(n => overview ? n.overview : visible(n.id)).sort((a, b2) => (b2.priority ?? 0) - (a.priority ?? 0))
    for (const n of notes) {
      const [x, y0, front] = proj(world3(n.id, n.at))
      if (!front || x < 0 || x > w || y0 < 0 || y0 > h) continue
      const y = y0 - (n.dy ?? 0)
      if (n.kind === 'tag') {
        const right = n.at[0] < b.blocks.get(n.id)!.spec.at[0]
        chip(x + (right ? -4 : 4), y, n.text, {align: right ? 'right' : 'left', color: n.color})
      } else if (n.kind === 'title') halo(x, y, n.text, '600 15px ' + MONO, n.color ?? ink)
      else if (n.kind === 'value') halo(x - 12, y, n.text, '600 12px ' + MONO, n.color ?? ink)
      else halo(x, y, n.text, '500 12px ' + MONO, n.color ?? dim)
    }

    // ---------------------------------------------------------------- axes of the book's figures (when focused)
    if (!overview && visible('jkV')) {
      const e = b.blocks.get('jkV')!.spec, [jx, jy, jz] = b.blocks.get('jk0')!.spec.at, half = e.size[0] / 2
      void jy
      const sel = b.blocks.get('jk' + s.jack)!.spec, sh = sel.size[0] / 2
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => proj([sel.at[0] + u * (sh + .12), sel.at[1] + .2, sel.at[2] + v * (sh + .12)]))
      c.strokeStyle = hi; c.lineWidth = 3; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.stroke()
      const [x3, y3] = proj([jx, e.at[1] + 3.2, jz])
      const b0 = b.blocks.get('jk0')!.spec, [ax, ay] = proj([b0.at[0] + half + .4, b0.at[1], b0.at[2] + half])
      halo(ax + 120, ay - 9, 'left → right: cars at second location 0 → 20', '500 12px ' + MONO, dim, true)
      halo(ax + 120, ay + 9, 'front → back: cars at first location 0 → 20', '500 12px ' + MONO, dim, true)
      halo(x3, y3 - 8, 'v_π₄ from $' + fmt(sc.J.v.flat().reduce((a, x) => Math.min(a, x), 1e9), 0) + ' to $' + fmt(sc.J.v.flat().reduce((a, x) => Math.max(a, x), -1e9), 0), '600 13px ' + MONO, ink)
    }
    if (!overview && visible('gm3')) {
      const e = b.blocks.get('gm0')!.spec, half = e.size[0] / 2, [gx, gy, gz] = e.at
      const [x1, y1] = proj([gx - half, gy, gz + 3.1]), [x2, y2] = proj([gx + half, gy, gz + 3.1])
      halo(x1, y1, 'capital 1', '500 12px ' + MONO, dim); halo(x2, y2, '99', '500 12px ' + MONO, dim)
      const [x3, y3] = proj([gx, gy, gz + 3.1]); halo(x3, y3, 'p_h = ' + fmt(s.ph), '500 12px ' + MONO, dim)
      for (let r = 0; r < 4; r++) {
        const sp = b.blocks.get('gm' + r)!.spec
        const [x, y] = proj([sp.at[0] + half + .4, sp.at[1] + .2, sp.at[2]])
        chip(x + 4, y, r < 3 ? 'sweep ' + (r + 1) : 'v* (' + sc.gb.sweeps + ')', {align: 'left', font: '500 12px ' + MONO})
      }
      const sp = b.blocks.get('gmP')!.spec, [x, y] = proj([sp.at[0] + half + .4, sp.at[1] + .2, sp.at[2]])
      chip(x + 4, y, 'stake', {align: 'left', font: '500 12px ' + MONO})
    }

    // ---------------------------------------------------------------- zone names, their numbers and the route between them
    if (overview) {
      // The dock floats over the bottom of the stage: keep the names above it and apart from each other.
      const cv = c.canvas.getBoundingClientRect(), dk = document.querySelector('.dock')?.getBoundingClientRect()
      const floor = dk && dk.height && cv.height ? (dk.top - cv.top) * h / cv.height - 12 : h - 12
      const zf = w < 900 ? 16 : 19
      const placed: {x: number, y: number, tw: number, z: typeof sc.zones[number], i: number}[] = []
      sc.zones.forEach((z, i) => {
        const [x0, y0, front] = proj(z.at)
        if (!front) return
        c.font = '600 ' + zf + 'px ' + SERIF
        const tw = c.measureText(z.title).width + 46
        const x = Math.max(tw / 2 + 6, Math.min(w - tw / 2 - 6, x0))
        let y = Math.max(22, Math.min(floor - 18, y0))
        for (let pass = 0; pass < 3; pass++) for (const q of placed) {
          if (Math.abs(q.x - x) < (q.tw + tw) / 2 + 6 && Math.abs(q.y - y) < 36) y = q.y + (y >= q.y && q.y + 36 < floor - 18 ? 36 : -36)
        }
        placed.push({x, y, tw, z, i})
      })
      for (const {x, y, tw, z, i} of placed) {
        const left = x - tw / 2
        used.push([left, y - 16, left + tw, y + 16])
        c.fillStyle = panel; c.strokeStyle = active === z.id ? amber : ink + '55'; c.lineWidth = active === z.id ? 2 : 1
        c.beginPath(); c.roundRect(left, y - 16, tw, 32, 16); c.fill(); c.stroke()
        c.fillStyle = amber; c.beginPath(); c.arc(left + 16, y, 11, 0, 7); c.fill()
        c.fillStyle = panel; c.font = '700 13px ' + UI; c.textAlign = 'center'; c.fillText(String(i + 1), left + 16, y + .5)
        c.fillStyle = ink; c.font = '600 ' + zf + 'px ' + SERIF; c.fillText(z.title, x + 11, y + 1)
        b.labels.push({x: left, y, w: tw, id: z.id})
      }
    }

    // ---------------------------------------------------------------- locator plan in the dock
    const key = mode + [...focus].join() + sc.blocks.length + sc.spec.H + sc.spec.W
    if (key !== lastMini) {
      lastMini = key
      const m = mini.getContext('2d')!, W = mini.width, H = mini.height
      m.clearRect(0, 0, W, H)
      const k = Math.min(W / 80, H / 62), ox = W / 2, oz = H / 2 + 11 * k
      for (const {spec} of b.blocks.values()) {
        const on = overview || focus.has(spec.id)
        m.fillStyle = on && !overview ? amber : ink; m.globalAlpha = on ? .8 : .18
        const sx = spec.size[0], sz = spec.plane === 'xy' ? Math.max(.6, spec.thickness ?? .6) : spec.size[1]
        m.fillRect(ox + (spec.at[0] - sx / 2) * k, oz + (spec.at[2] - sz / 2) * k, Math.max(1.5, sx * k), Math.max(1.5, sz * k))
      }
      m.globalAlpha = 1
    }
    void sub; void VERMILION
  }
}
