import * as T from 'three'
import type {World} from '../../../engine/index.ts'
import type {Block, Ref, XYZ} from '../../../engine/types.ts'
import {paper, type Mode} from '../../../engine/appearance.ts'
import {LM, LS, XS, lmX, TEAL, TEAL_NIGHT, VERMILION, f3, num, sub, actOf, D, type Scene, type State, type Fence, type Grid} from './scene.ts'
import {shallow2, target, ACT_NAME} from './model.ts'

// The engine draws geometry, shadows, picking and flows. This replaces its label pass with one that
// knows the subject: storey names, joints, the probe column, activation patterns, gradients, zones.
type Bridge = {
  ctx: CanvasRenderingContext2D, cam: T.PerspectiveCamera, w: number, h: number, span: number, mode: Mode,
  focus: Set<string>, labels: {x: number, y: number, w: number, id: string}[], hover?: Ref, selected?: Ref,
  blocks: Map<string, {mesh: T.InstancedMesh, spec: Block}>, paint: () => void, stale: boolean
}
export type Lens = 'probe' | 'joints' | 'pattern' | 'storeys' | 'bp' | 'regions2' | 'xor' | 'target' | 'gd' | 'folds' | 'shared' | 'acts' | 'matrices' | 'saw'
const MONO = 'ui-monospace, "SF Mono", Menlo, monospace', SERIF = 'Charter, "Iowan Old Style", "Palatino Linotype", Georgia, serif', UI = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
type Rect = [number, number, number, number]

export function overlay(world: World, get: () => {scene: Scene, s: State, lens: Set<Lens>}, mini: HTMLCanvasElement, goZone: (step: string) => void) {
  const b = world as unknown as Bridge
  const select = world.onSelect
  world.onSelect = r => {
    if (r.id.startsWith('zone-')) {const z = get().scene.zones.find(z => z.id === r.id); if (z) goZone(z.step)}
    else select?.(r)
  }
  let lastMini = ''
  // Test hook for review/tools/interact.mjs: screen position (client px) of bar i of a fence, or of a zone pill.
  ;(window as unknown as {__nn12: unknown}).__nn12 = {
    bar(id: string, i: number) {
      const f = get().scene.fences.get(id), m = b.blocks.get(id)
      if (!f || !m) return null
      const o = m.mesh.position, x = f.at[0] - f.width / 2 + (i + .5) * f.width / f.values.length
      const v = new T.Vector3(x + o.x, f.at[1] + f.values[i] * f.k / 2 + o.y, f.at[2] + o.z).project(b.cam)
      const r = b.ctx.canvas.getBoundingClientRect()
      return {x: r.left + (v.x + 1) * r.width / 2, y: r.top + (1 - v.y) * r.height / 2, value: f.values[i]}
    },
    zone(id: string) {
      const l = b.labels.find(l => l.id === id), r = b.ctx.canvas.getBoundingClientRect()
      return l ? {x: r.left + (l.x + l.w / 2) * r.width / b.w, y: r.top + l.y * r.height / b.h} : null
    }
  }
  b.paint = () => {
    const {scene, s, lens} = get()
    const {ctx: c, w, h, cam, mode, focus} = b
    const {ink, panel, dim, focus: hi} = paper[mode]
    const teal = mode === 'light' ? TEAL : TEAL_NIGHT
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
    const on = (id: string) => !overview && (focus.has(id) || active === id)
    function chip(x: number, y: number, text: string, opt: {font?: string, color?: string, border?: string, force?: boolean, fill?: string, align?: 'left' | 'right' | 'center'} = {}) {
      c.font = opt.font ?? '600 13px ' + MONO
      const tw = c.measureText(text).width, pad = 6, hh = 11
      let left = opt.align === 'left' ? x : opt.align === 'right' ? x - tw - 2 * pad : x - tw / 2 - pad
      if (opt.force) left = Math.max(58, Math.min(w - tw - 2 * pad - 4, left))
      const r: Rect = [left, y - hh, left + tw + 2 * pad, y + hh]
      if (!opt.force && !free(r)) return false
      used.push(r)
      c.fillStyle = opt.fill ?? panel; c.strokeStyle = opt.border ?? ink + '40'; c.lineWidth = 1
      c.beginPath(); c.roundRect(r[0], r[1], r[2] - r[0], r[3] - r[1], 4); c.fill(); c.stroke()
      c.fillStyle = opt.color ?? ink; c.textAlign = 'left'; c.fillText(text, left + pad, y + .5); c.textAlign = 'center'
      return true
    }
    function halo(x: number, y: number, text: string, font: string, color: string, force = false, align: CanvasTextAlign = 'center') {
      c.font = font
      const tw = c.measureText(text).width, size = parseFloat(font.match(/([\d.]+)px/)![1])
      const left = align === 'left' ? x : align === 'right' ? x - tw : x - tw / 2
      const r: Rect = [left - 2, y - size * .6, left + tw + 2, y + size * .6]
      if (!force && !free(r)) return false
      used.push(r)
      c.textAlign = align
      c.strokeStyle = panel; c.lineWidth = 4; c.strokeText(text, x, y + .5)
      c.fillStyle = color; c.fillText(text, x, y + .5)
      c.textAlign = 'center'
      return true
    }
    const off = (id: string) => b.blocks.get(id)?.mesh.position ?? new T.Vector3()
    const barX = (f: Fence, i: number) => f.at[0] - f.width / 2 + (i + .5) * f.width / f.values.length
    const xAt = (f: Fence, x: number) => f.at[0] - f.width / 2 + ((x - f.lo) / (f.hi - f.lo) * (f.values.length - 1) + .5) * f.width / f.values.length
    const top = (f: Fence, i: number): XYZ => {const o = off(f.id); return [barX(f, i) + o.x, f.at[1] + f.values[i] * f.k + o.y, f.at[2] + f.depth / 2 + o.z]}
    function line(pts: XYZ[], color: string, width = 1.6, dash: number[] = []) {
      const q = pts.map(p => proj(p)).filter(p => p[2])
      if (q.length < 2) return
      c.save(); c.strokeStyle = color; c.lineWidth = width; c.setLineDash(dash)
      c.beginPath(); q.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.restore()
    }
    const gridPt = (g: Grid, x1: number, x2: number, v: number, lift = .06): XYZ => {
      const o = off(g.id), cell = g.size / g.n
      const ci = (x1 - g.lo) / (g.hi - g.lo) * (g.n - 1), ri = (x2 - g.lo) / (g.hi - g.lo) * (g.n - 1)
      return [g.at[0] - g.size / 2 + (ci + .5) * cell + o.x, g.at[1] + Math.max(v * g.k, .04) + lift + o.y, g.at[2] - g.size / 2 + (ri + .5) * cell + o.z]
    }

    // ---------------------------------------------------------------- landmark: storeys, joints, probe column, pattern
    const lmOn = on('L-y') || on('L-z0') || on('L-h0') || on('L-nx')
    if (lmOn && lens.has('joints') && (actOf(s) === 'relu' || actOf(s) === 'leaky')) {
      for (const j of scene.table.joints) {
        const X = lmX(j)
        line([[X, LM.plates[1] + .2 * LS, LM.lanes[0] - .9 * LS], [X, LM.plates[4] + 2.4 * LS, LM.lanes[0] - .9 * LS]], teal, 1.6, [6, 5])
        const [x, y] = proj([X, LM.plates[4] + 2.6 * LS, LM.lanes[0] - .9 * LS])
        chip(x, y - 4, 'joint x = ' + f3(j, 2), {color: teal, border: teal, font: '600 12px ' + MONO})
      }
    }
    if (lmOn && lens.has('storeys')) {
      const names = ['input x', '1 · three lines: pre-activations', '2 · clip: activations h', '3 · weight: ϕ·h', '4 · sum: output y']
      LM.plates.forEach((y, i) => {
        const [x, py] = proj([9.6 * LS, y + (i ? 1.4 : .4) * LS, 4.6 * LS])
        halo(x + 8, py, names[i], 'italic 500 16px ' + SERIF, i === 0 ? dim : teal, false, 'left')
      })
      for (const [t, v] of [[0, '0'], [1, '1'], [2, '2']] as const) {const [x, y] = proj([lmX(t), 0, 1.2 * LS]); halo(x, y + 14, 'x = ' + v, '500 13px ' + MONO, dim)}
    }
    if (lmOn && lens.has('pattern') && scene.regions !== null && actOf(s) === 'relu') {
      for (const r of scene.table.rows) {
        const m = (r.from + r.to) / 2, [x, y] = proj([lmX(m), LM.plates[4] + 3.4 * LS, -.6 * LS])
        chip(x, y, r.mask.join('') + ' · slope ' + f3(r.slope), {font: '600 12px ' + MONO, border: teal})
      }
    }
    if (lmOn && (lens.has('probe') || lens.has('bp'))) {
      const i = lens.has('bp') ? s.bxi : s.xi, X = lmX(XS[i])
      line([[X, .2 * LS, 1.4 * LS], [X, LM.plates[4] + 2.8 * LS, 1.4 * LS]], hi, 2.4)
      if (lens.has('probe')) {
        const ids = ['L-z0', 'L-z1', 'L-z2', 'L-h0', 'L-h1', 'L-h2', 'L-w0', 'L-w1', 'L-w2', 'L-y']
        for (const id of ids) {
          const f = scene.fences.get(id)!, v = f.values[i], [px, py] = proj(top(f, i))
          chip(px + 34, py - (v >= 0 ? 10 : -10), f.chip + ' ' + f3(v), {font: '600 12px ' + MONO, force: id === 'L-y', border: id === 'L-y' ? hi : undefined})
        }
        const [px, py] = proj([X, .9 * LS, .8 * LS]); chip(px, py + 22, 'x = ' + num(XS[i]), {border: hi, force: true})
      }
    }
    if (lmOn && lens.has('bp')) {
      const g = scene.bp, st = s.stage, sp = LM.spine, P = LM.plates, Zl = LM.lanes
      const left = (p: XYZ, text: string, color = ink, border?: string) => {const [x, y] = proj(p); chip(x - 18, y, text, {align: 'right', color, border, force: true, font: '600 12px ' + MONO})}
      left([sp, LS, 0], 'x = ' + num(XS[s.bxi]))
      // one stack of three chips per storey, 24 px apart, to the right of the building where the frame is free
      const rx = LM.x0 + LM.width + 1.6 * LS
      const stack = (p: XYZ, texts: string[], color = ink, border?: string) => {
        const [x, y] = proj([rx, p[1], p[2]])
        texts.forEach((t, d) => chip(x + 8, y + (d - 1) * 24, t, {align: 'left', color, border, force: true, font: '600 12px ' + MONO}))
      }
      const D3 = [0, 1, 2]
      stack([sp, P[1] + LM.base, Zl[1]], D3.map(d => 'z' + sub(d + 1) + ' = ' + f3(g.z[d]) + (st >= 3 ? '   ∂L/∂z' + sub(d + 1) + ' = ' + f3(g.dz[d]) : '')), ink, st >= 3 ? teal : undefined)
      stack([sp, P[2] + LM.base, Zl[1]], D3.map(d => 'h' + sub(d + 1) + ' = ' + f3(g.h[d]) + (st >= 2 ? '   ∂L/∂h' + sub(d + 1) + ' = ' + f3(g.dh[d]) : '')), ink, st >= 2 ? teal : undefined)
      if (st >= 2) stack([sp, P[3] + LM.base, Zl[1]], D3.map(d => '∂L/∂ϕ' + sub(d + 1) + ' = ∂L/∂y · h' + sub(d + 1) + ' = ' + f3(g.dphi[d + 1])), teal, teal)
      if (st >= 4) stack([sp, (P[0] + P[1]) / 2 + .6 * LS, Zl[1]], D3.map(d => '∂L/∂θ' + sub(d + 1) + '₁ = ∂L/∂z' + sub(d + 1) + ' · x = ' + f3(g.dtheta[d][1])), teal, teal)
      left([sp, P[4] + 1.2 * LS, 0], 'y = ' + f3(g.y) + '   L = ' + f3(g.loss))
      if (st >= 1) {const [x, y] = proj([sp, P[4] + 1.2 * LS, 0]); chip(x - 18, y + 26, '∂L/∂y = 2(y − t) = ' + f3(g.dy), {align: 'right', color: teal, border: teal, force: true, font: '600 12px ' + MONO})}
      // the target on the roof
      const f = scene.fences.get('L-y')!, [tx, ty] = proj([lmX(XS[s.bxi]), f.at[1] + s.bt * f.k, f.at[2] + f.depth / 2])
      c.strokeStyle = hi; c.lineWidth = 2.4; c.beginPath(); c.arc(tx, ty, 7, 0, 7); c.stroke()
      chip(tx + 12, ty - 16, 'target t = ' + num(s.bt), {align: 'left', border: hi, force: true})
    }

    // ---------------------------------------------------------------- activation bench
    const benchOn = on('A-relu') || on('A-none')
    for (const [id, f] of scene.fences) {
      if (!id.startsWith('A-')) continue
      if (!benchOn && !(overview && id === 'A-' + actOf(s))) continue
      const [x, y] = proj([f.at[0], f.at[1] - 2.2, f.at[2] + f.depth / 2 + .7])
      const inUse = id === 'A-' + actOf(s)
      if (benchOn) chip(x, y + 10, f.chip, {color: inUse ? teal : ink, border: inUse ? teal : undefined, force: inUse, font: (inUse ? '700' : '600') + ' 13px ' + MONO})
      if (inUse) {
        const [x0, y0] = proj([f.at[0] - f.width / 2, f.at[1] - 2.15, f.at[2] + f.depth / 2 + .15]), [x1, y1] = proj([f.at[0] + f.width / 2, f.at[1] - 2.15, f.at[2] + f.depth / 2 + .15])
        c.strokeStyle = teal; c.lineWidth = 3; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke()
      }
      if (benchOn && lens.has('acts')) {
        for (const zv of [-2, 0, 2]) {const [ax, ay] = proj([xAt(f, zv), f.at[1] - 2.2, f.at[2] + f.depth / 2 + .2]); if (ppu > 9) halo(ax, ay + 26, 'z ' + (zv < 0 ? '−2' : zv), '500 12px ' + MONO, dim)}
      }
    }

    // ---------------------------------------------------------------- two inputs and two outputs
    if (on('I-o0') && lens.has('shared')) {
      for (const j of D.two_out.joints as number[]) {
        const f0 = scene.fences.get('I-o0')!, f1 = scene.fences.get('I-o1')!
        const X = xAt(f0, j)
        line([[X, .35, f0.at[2] - 1], [X, 3.6, f1.at[2] + 1]], teal, 1.6, [5, 4])
      }
      for (const id of ['I-o0', 'I-o1']) {const f = scene.fences.get(id)!, [x, y] = proj([f.at[0] + f.width / 2 + .3, f.at[1], f.at[2]]); chip(x, y, f.chip, {align: 'left', font: '600 13px ' + MONO})}
    }
    const surfOn = on('I-y') || on('I-h0')
    if (surfOn && lens.has('regions2')) {
      const gY = scene.grids.get('I-y')!, a = actOf(s), th = s.theta2, ph = s.phi2
      th.forEach((t, d) => {
        // the joint line of unit d, θd0 + θd1 x1 + θd2 x2 = 0, drawn on the surface and on its own relief
        const segs: [number, number][] = []
        for (let k = 0; k <= 80; k++) {
          const u = gY.lo + (gY.hi - gY.lo) * k / 80
          if (Math.abs(t[2]) >= Math.abs(t[1])) {const v = -(t[0] + t[1] * u) / t[2]; if (v >= gY.lo && v <= gY.hi) segs.push([u, v])}
          else {const v = -(t[0] + t[2] * u) / t[1]; if (v >= gY.lo && v <= gY.hi) segs.push([v, u])}
        }
        if (segs.length > 1 && (a === 'relu' || a === 'leaky')) {
          line(segs.map(([x1, x2]) => gridPt(gY, x1, x2, shallow2(x1, x2, a, th, ph).y, .12)), teal, 2.2)
          const gh = scene.grids.get('I-h' + d)
          if (gh) line(segs.map(([x1, x2]) => gridPt(gh, x1, x2, 0, .08)), teal, 2)
          const [lx, ly] = proj(gridPt(gY, ...segs[segs.length - 1], shallow2(...segs[segs.length - 1], a, th, ph).y, .3))
          halo(lx, ly - 10, 'h' + sub(d + 1) + ' = 0', '600 12px ' + MONO, teal)
        }
        const gh = scene.grids.get('I-h' + d)
        if (gh) {const [x, y] = proj([gh.at[0], .3, gh.at[2] + gh.size / 2 + .8]); chip(x, y, 'h' + sub(d + 1) + '(x₁, x₂)', {font: '600 13px ' + MONO})}
      })
      if (!s.preset && (a === 'relu' || a === 'leaky')) for (const p of scene.patterns) {
        if (p.share < .004) continue
        const [x, y] = proj(gridPt(gY, p.x1, p.x2, shallow2(p.x1, p.x2, a, th, ph).y, .5))
        chip(x, y, p.key, {font: '600 12px ' + MONO, border: teal})
      }
      const [ax, ay] = proj([gY.at[0] - gY.size / 2 - .4, .3, gY.at[2] + gY.size / 2]); halo(ax, ay + 12, 'x₁ →', '500 13px ' + MONO, dim, false, 'left')
      const [bx, by] = proj([gY.at[0] + gY.size / 2 + .5, .3, gY.at[2] - gY.size / 2 + 1]); halo(bx, by, '← x₂', '500 13px ' + MONO, dim, false, 'left')
    }
    if (surfOn && lens.has('xor')) {
      const gY = scene.grids.get('I-y')!, a = actOf(s)
      // decision boundary y = 0.5 by marching squares, drawn at height 0.5
      const n = 60, val = (i: number, j: number) => shallow2(gY.lo + (gY.hi - gY.lo) * i / n, gY.lo + (gY.hi - gY.lo) * j / n, a, s.theta2, s.phi2).y - .5
      c.save(); c.strokeStyle = ink; c.lineWidth = 2.2; c.setLineDash([2, 3])
      const at = (i: number, j: number) => [gY.lo + (gY.hi - gY.lo) * i / n, gY.lo + (gY.hi - gY.lo) * j / n] as [number, number]
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const v = [val(i, j), val(i + 1, j), val(i + 1, j + 1), val(i, j + 1)], cs = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
        const cut: [number, number][] = []
        for (let e = 0; e < 4; e++) {const p = v[e], q = v[(e + 1) % 4]; if ((p > 0) !== (q > 0)) {const t = p / (p - q); cut.push([cs[e][0] + t * (cs[(e + 1) % 4][0] - cs[e][0]), cs[e][1] + t * (cs[(e + 1) % 4][1] - cs[e][1])])}}
        if (cut.length >= 2) {
          const [p0, p1] = [proj(gridPt(gY, ...cut[0], .5, .1)), proj(gridPt(gY, ...cut[1], .5, .1))]
          c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke()
        }
      }
      c.restore()
      const pts = D.xor.points as number[][], tg = D.xor.target as number[]
      pts.forEach((p, i) => {
        const yv = shallow2(p[0], p[1], a, s.theta2, s.phi2).y, right = (yv > .5) === (tg[i] > .5)
        const [x, y] = proj(gridPt(gY, p[0], p[1], yv, .25))
        c.beginPath(); c.arc(x, y, 4.2, 0, 7)
        c.fillStyle = tg[i] ? ink : panel; c.fill(); c.lineWidth = right ? 1.4 : 2.6; c.strokeStyle = right ? ink : VERMILION; c.stroke()
      })
      const [lx, ly] = proj([gY.at[0] + gY.size / 2, 3.4, gY.at[2] - gY.size / 2])
      chip(lx, ly, 'y = 0.5 boundary · ' + Math.round(scene.xorAcc * 100) + '% right', {align: 'left', force: true, border: ink})
    }

    // ---------------------------------------------------------------- universal approximation
    if ((on('U-fit') || on('U-gd')) && lens.has('target')) {
      for (const id of ['U-fit', 'U-gd']) {
        if (!on(id) && !(id === 'U-fit' && on('U-gd'))) continue
        const f = scene.fences.get(id)!
        const pts: XYZ[] = Array.from({length: 161}, (_, k) => {const x = 2 * k / 160; return [xAt(f, x), f.at[1] + target(x) * f.k, f.at[2] + f.depth / 2 + .05]})
        line(pts, ink, 1.8, [6, 4])
        const [x, y] = proj([f.at[0] + f.width / 2 + .4, f.at[1], f.at[2]])
        chip(x, y, id === 'U-fit' ? s.D + ' units · max error ' + f3(scene.chordErr) : 'GD run ' + (s.run + 1) + ' · loss ' + D.gd.runs[s.run].loss.toFixed(4), {align: 'left', font: '600 13px ' + MONO, force: true})
      }
      const f = scene.fences.get('U-fit')!
      if (s.D <= 24) for (const k of scene.chordNow.knots) {const [x, y] = proj([xAt(f, k), f.at[1] - 1.75, f.at[2] + f.depth / 2 + .1]); c.fillStyle = teal; c.beginPath(); c.moveTo(x, y - 7); c.lineTo(x - 4, y); c.lineTo(x + 4, y); c.closePath(); c.fill()}
      const [lx, ly] = proj([f.at[0] - f.width / 2, f.at[1] + 1.9, f.at[2] + f.depth / 2]); chip(lx, ly, '- - target', {align: 'left', font: '600 12px ' + MONO})
    }
    if (on('U-err') && lens.has('gd') === false) {
      const e = b.blocks.get('U-err')!.spec
      for (const [v, t] of [[1, '1'], [.1, '0.1'], [.01, '0.01']] as const) {
        const hY = (Math.log10(v) + 2.6) * 1.25 + e.at[1]
        const [x, y] = proj([e.at[0] - e.size[0] / 2 - .2, hY, e.at[2]]); halo(x - 4, y, t, '500 12px ' + MONO, dim, false, 'right')
        line([[e.at[0] - e.size[0] / 2, hY, e.at[2] - .8], [e.at[0] + e.size[0] / 2, hY, e.at[2] - .8]], dim + '66', 1, [3, 4])
      }
      const [x, y] = proj([e.at[0], .3, e.at[2] + 1.4]); chip(x, y + 8, 'max error, D = 1 … 40 (log)', {font: '600 12px ' + MONO})
    }
    if (on('U-runs')) {
      const e = b.blocks.get('U-runs')!.spec, hY = e.at[1] + D.gd.chord_loss * 160
      line([[e.at[0] - e.size[0] / 2 - .3, hY, e.at[2] + .9], [e.at[0] + e.size[0] / 2 + .3, hY, e.at[2] + .9]], teal, 2)
      const [x, y] = proj([e.at[0] + e.size[0] / 2 + .3, hY, e.at[2] + .9]); chip(x, y - 12, 'construction ' + D.gd.chord_loss.toFixed(4), {align: 'left', color: teal, border: teal, font: '600 12px ' + MONO})
      const [x2, y2] = proj([e.at[0], .3, e.at[2] + 1.4]); chip(x2, y2 + 8, '20 GD runs · final loss', {font: '600 12px ' + MONO})
    }

    // ---------------------------------------------------------------- going deep
    if (on('D-y2') && lens.has('folds')) {
      const f = scene.fences.get('D-y2')!
      for (const x of [-1 / 3, 1 / 3]) {const X = xAt(f, x); line([[X, .2, f.at[2] + 3.6], [X, f.at[1] + 2.2, f.at[2] + 1]], teal, 1.6, [6, 5])}
      const names = ['copy 1', 'copy 2 · flipped', 'copy 3']
      ;[-2 / 3, 0, 2 / 3].forEach((x, k) => {const [px, py] = proj([xAt(f, x), f.at[1] + 2.4, f.at[2]]); chip(px, py, names[k], {color: teal, border: teal, font: '600 12px ' + MONO})})
      for (const id of ['D-h1', 'D-y1', 'D-y2', 'D-f2']) {const g = scene.fences.get(id)!; const [x, y] = proj([g.at[0] + g.width / 2 + .4, g.at[1], g.at[2]]); chip(x, y, g.chip, {align: 'left'})}
      const r = scene.fences.get('D-y2')!, [x, y] = proj([r.at[0] - r.width / 2 - .4, r.at[1], r.at[2]])
      chip(x, y, '9 pieces', {align: 'right', border: teal, color: teal, force: true})
      const r1 = scene.fences.get('D-y1')!, [x1, y1] = proj([r1.at[0] - r1.width / 2 - .4, r1.at[1], r1.at[2]])
      chip(x1, y1, '3 pieces', {align: 'right', force: true})
    }
    if (on('D-W1') && lens.has('matrices')) {
      for (const id of ['D-W0', 'D-b0', 'D-W1', 'D-b1', 'D-W2', 'D-b2']) {
        const e = b.blocks.get(id)!.spec, [x, y] = proj([e.at[0], e.at[1], e.at[2] - e.size[1] / 2 - .35])
        halo(x, y - 6, e.label.split(' (')[0], '600 13px ' + MONO, ink)
        const cols = e.cols, rowsN = Math.ceil(e.values.length / cols)
        for (let i = 0; i < e.values.length; i++) {
          const cx = e.at[0] - e.size[0] / 2 + (i % cols + .5) * e.size[0] / cols, cz = e.at[2] - e.size[1] / 2 + (Math.floor(i / cols) + .5) * e.size[1] / rowsN
          const [px, py] = proj([cx, e.at[1] + .15, cz])
          if (ppu > 20) {
            // the cells are light in both themes, so the number is always dark ink; ±1/3 written as ±.33 to fit the cell
            const v = e.values[i], t = Number.isInteger(v) ? num(v) : (v < 0 ? '−' : '') + Math.abs(v).toFixed(2).replace(/0+$/, '').replace(/^0/, '')
            c.font = '600 12px ' + MONO; c.fillStyle = '#1C1B19'; c.fillText(t, px, py + .5)
          }
        }
      }
    }
    if (on('D-saw') && lens.has('saw')) {
      const f = scene.fences.get('D-saw')!, [x, y] = proj([f.at[0], f.at[1] + f.k + .3, f.at[2]])
      chip(x, y - 22, s.K === 1 ? 'one sawtooth · 4 pieces' : s.K + ' sawtooths chained · ' + scene.saw + ' pieces', {force: true, border: teal, color: teal})
      const e = b.blocks.get('D-count')!.spec
      const names = ['95', '10×5', '156', '5×10'], vals = ['96', '60,466,176', '157', '161,051']
      for (let i = 0; i < 4; i++) {
        const X = e.at[0] - e.size[0] / 2 + (i + .5) * e.size[0] / 4
        const [px, py] = proj([X, e.at[1] + (e.height?.(i, 1) ?? 0) + .3, e.at[2]]); halo(px, py - 8, vals[i], '600 12px ' + MONO, i % 2 ? teal : ink)
        const [qx, qy] = proj([X, .3, e.at[2] + 1.3]); halo(qx, qy + 6, names[i], '500 12px ' + MONO, dim)
      }
      const [lx, ly] = proj([e.at[0], .3, e.at[2] + 2.6]); halo(lx, ly + 14, '286 params | 471 params', '500 12px ' + MONO, dim)
    }

    // ---------------------------------------------------------------- zone names and the route
    if (overview) {
      for (const r of scene.routes) {
        const q = r.pts.map(p => proj(p))
        c.save(); c.strokeStyle = teal; c.lineWidth = 2.2; c.setLineDash([7, 5]); c.globalAlpha = .9
        c.beginPath(); q.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.restore()
        const [x1, y1] = q[q.length - 1], [x0, y0] = q[q.length - 2], ang = Math.atan2(y1 - y0, x1 - x0)
        c.save(); c.translate(x1, y1); c.rotate(ang); c.fillStyle = teal
        c.beginPath(); c.moveTo(4, 0); c.lineTo(-9, -6); c.lineTo(-9, 6); c.closePath(); c.fill(); c.restore()
        const [a0, a1] = [q[r.at], q[r.at + 1]]
        chip((a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2, r.label, {color: teal, border: teal, font: 'italic 500 15px ' + SERIF, force: true})
      }
      scene.zones.forEach((z, i) => {
        const [x, y, front] = proj(z.at)
        if (!front) return
        c.font = '600 20px ' + SERIF
        const tw = c.measureText(z.title).width + 46, left = x - tw / 2
        used.push([left, y - 16, left + tw, y + 16])
        c.fillStyle = panel; c.strokeStyle = active === z.id ? teal : ink + '55'; c.lineWidth = active === z.id ? 2 : 1
        c.beginPath(); c.roundRect(left, y - 16, tw, 32, 16); c.fill(); c.stroke()
        c.fillStyle = teal; c.beginPath(); c.arc(left + 16, y, 11, 0, 7); c.fill()
        c.fillStyle = panel; c.font = '700 13px ' + UI; c.fillText(String(i + 1), left + 16, y + .5)
        c.fillStyle = ink; c.font = '600 20px ' + SERIF; c.fillText(z.title, x + 11, y + 1)
        b.labels.push({x: left, y, w: tw, id: z.id})
      })
      // a few in-scene names so the overview reads without the panel
      const tag = (p: XYZ, t: string) => {const [x, y] = proj(p); chip(x, y, t, {font: '600 12px ' + MONO})}
      tag([LM.spine - 1.2 * LS, LM.plates[4] + 2.6 * LS, 0], 'y')
      tag([LM.spine - 1.2 * LS, LM.plates[2] + 4.4 * LS, 0], 'h₁ h₂ h₃')
      tag([LM.spine - 1.2 * LS, 1.6 * LS, 0], 'x')
      // the storey names, so the landmark reads from the opening camera
      ;['1 · pre-activations', '2 · activations', '3 · weighted', '4 · output y'].forEach((t, i) => {const [x, y] = proj([LM.x0 + LM.width + .8 * LS, LM.plates[i + 1] + 1.4 * LS, 4.6 * LS]); halo(x + 6, y, t, 'italic 500 15px ' + SERIF, teal, false, 'left')})
      const af = scene.fences.get('A-' + actOf(s))
      if (af) {const [x, y] = proj([af.at[0], af.at[1] + 2.6, af.at[2]]); chip(x, y, ACT_NAME[actOf(s)] + ' in use', {color: teal, border: teal, font: '600 12px ' + MONO})}
    }

    // ---------------------------------------------------------------- engine-style label for a hovered block outside the lenses
    if (active && !active.startsWith('zone-') && b.blocks.has(active) && !overview) {
      const e = b.blocks.get(active)!.spec, [x, y] = proj([e.at[0], e.at[1], e.at[2]])
      chip(x, y - 30, e.label, {border: hi})
    }

    // ---------------------------------------------------------------- locator
    const key = mode + [...focus].join() + scene.blocks.length
    if (key !== lastMini) {
      lastMini = key
      const m = mini.getContext('2d')!, W = mini.width, H = mini.height
      m.clearRect(0, 0, W, H)
      const k = Math.min(W / 108, H / 62), ox = W / 2 - 1 * k, oz = H / 2 + 12 * k
      for (const {spec} of b.blocks.values()) {
        if (spec.quantity === 'rest' && !spec.id.includes('plate') && !spec.id.includes('plinth')) continue
        const onb = overview || focus.has(spec.id)
        m.fillStyle = onb && !overview ? teal : ink; m.globalAlpha = onb ? .8 : .18
        m.fillRect(ox + (spec.at[0] - spec.size[0] / 2) * k, oz + (spec.at[2] - spec.size[1] / 2) * k, Math.max(1.5, spec.size[0] * k), Math.max(1.5, spec.size[1] * k))
      }
      m.globalAlpha = 1
    }
  }
}
