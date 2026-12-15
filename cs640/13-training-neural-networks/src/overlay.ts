// Replaces the engine's label pass with one that knows the subject: axes, run heads, minima,
// zone markers, the underflow ruler. The engine's own block labels are drawn first when zoomed in.
import * as T from 'three'
import type {World, Block} from '../../../engine/index.ts'
import {paper, type Mode} from '../../../engine/appearance.ts'
import {lossAt, mse, popLoss, softmax, sig, fmt, OPT_NAME, type Opt} from './model.ts'
import {Scene, L, LR, GB, BERN, lin, gab, bx, bz, gbx, gbz, bernX, bernZ, hue, optStyle, TOP, LOSS_H, cx, cz} from './scene.ts'

type Bridge = {ctx: CanvasRenderingContext2D, cam: T.PerspectiveCamera, w: number, h: number, span: number, mode: Mode,
  focus: Set<string>, labels: {x: number, y: number, w: number, id: string}[], paint: () => void, stale: boolean,
  blocks: Map<string, {mesh: T.InstancedMesh, spec: Block}>, hover?: {id: string}, selected?: {id: string}}
const MONO = 'ui-monospace, "SF Mono", Menlo, monospace', SERIF = 'Charter, "Iowan Old Style", "Palatino Linotype", Georgia, serif', UI = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
type Rect = [number, number, number, number]
export const ZONES = [
  {id: 'zone-1', title: 'What is learning?', at: [-46, 0, 21] as const, block: 'lr-board'},
  {id: 'zone-2', title: 'Loss from likelihood', at: [-22, 0, 21] as const, block: 'lik'},
  {id: 'zone-3', title: 'Descent on a bowl', at: [-45, 9, -24] as const, block: 'bowl-base'},
  {id: 'zone-4', title: 'A rugged landscape', at: [2, 18, -34] as const, block: 'gab-base'},
  {id: 'zone-5', title: 'Did it learn?', at: [40, 0, 21] as const, block: 'mlp-grid'},
]
const sup = (n: number) => String(n).replace('-', '⁻').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d])

export function overlay(world: World, sc: Scene, mini: HTMLCanvasElement, goZone: (i: number) => void) {
  const b = world as unknown as Bridge
  const orig = b.paint.bind(b)
  const select = world.onSelect
  world.onSelect = r => {
    const z = ZONES.findIndex(z => z.id === r.id)
    if (z >= 0) goZone(z); else select?.(r)
  }
  let lastMini = ''
  b.paint = () => {
    const {ctx: c, w, h, cam, mode, focus} = b
    const P = paper[mode], ink = P.ink, dim = P.dim, panel = P.panel
    const overview = !focus.size
    if (overview) {c.clearRect(0, 0, w, h); b.labels = []} else orig()
    const used: Rect[] = b.labels.map(l => [l.x - 2, l.y - 13, l.x + l.w + 2, l.y + 13])
    const proj = (p: T.Vector3 | readonly number[]): [number, number, boolean] => {
      const v = p instanceof T.Vector3 ? p.clone() : new T.Vector3(p[0], p[1], p[2])
      v.project(cam)
      return [(v.x + 1) * w / 2, (1 - v.y) * h / 2, v.z < 1 && v.z > -1]
    }
    const free = (r: Rect) => r[0] > 2 && r[2] < w - 2 && r[1] > 2 && r[3] < h - 2 && !used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])
    const vis = (id: string) => focus.has(id)
    c.textBaseline = 'middle'; c.lineJoin = 'round'
    function chip(x: number, y: number, text: string, o: {color?: string, border?: string, font?: string, force?: boolean, align?: 'left' | 'center' | 'right'} = {}) {
      c.font = o.font ?? '600 12px ' + MONO
      const tw = c.measureText(text).width, pad = 5
      const left = o.align === 'left' ? x : o.align === 'right' ? x - tw - 2 * pad : x - tw / 2 - pad
      const r: Rect = [left, y - 11, left + tw + 2 * pad, y + 11]
      if (!o.force && !free(r)) return false
      used.push(r)
      c.fillStyle = panel; c.strokeStyle = o.border ?? ink + '40'; c.lineWidth = 1
      c.beginPath(); c.roundRect(r[0], r[1], r[2] - r[0], r[3] - r[1], 4); c.fill(); c.stroke()
      c.fillStyle = o.color ?? ink; c.textAlign = 'left'; c.fillText(text, left + pad, y + .5)
      return true
    }
    function tag(p: T.Vector3 | readonly number[], text: string, color = dim, font = '500 12px ' + MONO, dx = 0, dy = 0, force = false) {
      const [x0, y0, front] = proj(p)
      if (!front) return
      const x = x0 + dx, y = y0 + dy
      c.font = font
      const tw = c.measureText(text).width
      const r: Rect = [x - tw / 2 - 2, y - 8, x + tw / 2 + 2, y + 8]
      if (!force && !free(r)) return
      used.push(r)
      c.textAlign = 'center'
      c.strokeStyle = P.sky; c.lineWidth = 4; c.strokeText(text, x, y)
      c.fillStyle = color; c.fillText(text, x, y)
    }
    const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
    const s = sc.s

    if (overview) {
      ZONES.forEach((z, i) => {
        const [x, y, front] = proj(z.at)
        if (!front) return
        c.font = '600 19px ' + SERIF
        const tw = c.measureText(z.title).width + 46, left = x - tw / 2
        used.push([left, y - 16, left + tw, y + 16])
        const fam = hue(mode, 'fam')
        c.fillStyle = panel; c.strokeStyle = ink + '55'; c.lineWidth = 1
        c.beginPath(); c.roundRect(left, y - 16, tw, 32, 16); c.fill(); c.stroke()
        c.fillStyle = fam; c.beginPath(); c.arc(left + 16, y, 11, 0, 7); c.fill()
        c.fillStyle = panel; c.font = '700 13px ' + UI; c.textAlign = 'center'; c.fillText(String(i + 1), left + 16, y + .5)
        c.fillStyle = ink; c.font = '600 19px ' + SERIF; c.textAlign = 'left'; c.fillText(z.title, left + 34, y + 1)
        b.labels.push({x: left, y, w: tw, id: z.id})
      })
    }

    // ---------------------------------------------------------------- zone 1
    if (vis('lr-board')) {
      for (const x of [0, .5, 1, 1.5, 2]) tag(V(bx(x), TOP, 17.25), String(x), dim, '500 12px ' + MONO, 0, 9)
      tag(V(bx(2) + 1.3, TOP, 17.25), 'x', ink, 'italic 600 14px ' + SERIF, 0, 9)
      for (const y of [0, 1, 2]) tag(V(-56.5, TOP, bz(y)), String(y), dim, '500 12px ' + MONO, -8, 0)
      tag(V(-56.5, TOP, bz(2.25)), 'y', ink, 'italic 600 14px ' + SERIF, -8, -8)
      const [hx, hy] = proj(V(bx(2), TOP, bz(s.t0 + 2 * s.t1)))
      chip(hx + 12, hy, 'h(x) = ' + fmt(s.t0, 2) + ' + ' + fmt(s.t1, 2) + 'x', {align: 'left'})
      if (s.bells) {
        const i = 9, x = LR.x[i]
        const sd = sc.sigmaAt(x), m0 = s.bells === 2 ? LR.het[0] + LR.het[1] * x : s.t0 + s.t1 * x
        const top = V(bx(x), TOP + 1 / Math.sqrt(2 * Math.PI * sd * sd) * 1.6, bz(m0))
        const [ax, ay] = proj(top)
        chip(ax + 18, ay - 18, s.bells === 2 ? 'N(μ(x), σ(x)²), σ grows with x' : 'N(h(x), σ²), σ = ' + fmt(LR.sigma, 3), {align: 'left'})
      }
      if (s.truth) {const [tx, ty] = proj(V(bx(.25), TOP, bz(LR.fit[0] + .9))); void tx; void ty}
    }
    if (vis('tt') || vis('dec0')) {
      const tr = mse(s.t0, s.t1, LR.x, LR.y), te = mse(s.t0, s.t1, LR.xt, LR.yt), pop = popLoss(s.t0, s.t1)
      const names = ['train', 'test', 'pop.']
      ;[tr, te, pop].forEach((v, i) => {
        const x = -39.5 - 5.2 / 2 + (i + .5) * 5.2 / 3
        tag(V(x, 0, 3.2), names[i], dim, '500 12px ' + MONO, 0, 8)
        tag(V(x, v * LOSS_H, 1.9), fmt(v, 3), ink, '600 12px ' + MONO, 0, -10)
      })
      if (vis('dec0')) {
        const best = mse(LR.fit[0], LR.fit[1], LR.x, LR.y), irr = LR.irreducible
        const terms = [irr, best - irr, tr - best, pop - tr]
        let base = 0
        const nm = ['noise', 'approx.', 'optim.', 'gap', 'L_pop(ĥ)']
        terms.forEach((v, i) => {
          tag(V(-54.4 + i * 2.5, 0, 3.2), nm[i], dim, '500 12px ' + MONO, 0, 8)
          tag(V(-54.4 + i * 2.5, Math.max(base, base + v) * LOSS_H, 1.9), (v >= 0 ? '+' : '') + fmt(v, 3), i ? hue(mode, 'verm') : dim, '600 12px ' + MONO, 0, -10)
          base += v
        })
        tag(V(-54.4 + 4 * 2.5, 0, 3.2), nm[4], dim, '500 12px ' + MONO, 0, 8)
        tag(V(-54.4 + 4 * 2.5, pop * LOSS_H, 1.9), '= ' + fmt(pop, 3), ink, '600 12px ' + MONO, 0, -10)
      }
    }
    // ---------------------------------------------------------------- zone 2
    if (vis('rule')) {
      const ry = (e: number) => .2 + 9.2 * (1 - Math.min(340, -e) / 340)
      for (const e of [0, -100, -200, -308]) tag(V(-17.3, ry(e), 8.6), '10' + sup(e), e === -308 ? ink : dim, (e === -308 ? '600 ' : '500 ') + '12px ' + MONO, -26, 0)
      tag(V(-15.5, ry(-308), 8.6), 'smallest double', ink, '500 12px ' + MONO, 62, 0)
      const n = s.rows
      let prod = 1
      for (let i = 0; i < Math.min(n, 1100); i++) prod *= .5
      const y0 = prod === 0 ? .25 : ry(-n * Math.log10(2))
      const [mx, my] = proj(V(-15.5, y0, 8.6))
      chip(mx + 10, my, prod === 0 ? n.toLocaleString() + ' rows: ∏ = 0 · underflow' : n.toLocaleString() + ' rows: ∏ = 2' + sup(-n) + ' = ' + prod.toExponential(1), {align: 'left', color: prod === 0 ? hue(mode, 'verm') : ink, force: true})
      chip(mx + 10, my + 26, 'Σ log = ' + fmt(n * Math.log(.5), 1), {align: 'left', force: true})
    }
    if (vis('lik')) {
      const [lx, ly] = proj(V(-30.5, 0, 9.2))
      void lx; void ly
    }
    if (vis('bern-board')) {
      tag(V(-30.4, TOP, bernZ(1)), 'y = 1', dim, '500 12px ' + MONO, -14, 0)
      tag(V(-30.4, TOP, bernZ(0)), 'y = 0', dim, '500 12px ' + MONO, -14, 0)
      const [b0, b1] = s.bern
      let bce = 0
      BERN.x.forEach((x, i) => {const l = sig(b0 + b1 * x); bce -= BERN.y[i] ? Math.log(l) : Math.log(1 - l)})
      const [cx, cy] = proj(V(bernX(3.2), TOP, bernZ(sig(b0 + b1 * 3.2))))
      chip(cx + 6, cy - 16, 'λ = sig(φ0 + φ1x)', {align: 'left'})
      const [qx, qy] = proj(V(-23, TOP, 17.3))
      chip(qx, qy + 14, 'BCE = Σ −log P(yᵢ|xᵢ) = ' + fmt(bce, 3))
    }
    if (vis('soft-p')) {
      const p = softmax(s.soft)
      const [qx, qy] = proj(V(-11.6, 0, 17.3))
      chip(qx, qy + 14, 'true class ' + (s.softY + 1) + ': −log p = ' + fmt(-Math.log(p[s.softY]), 3))
    }
    // ---------------------------------------------------------------- terrains
    const terrainAxes = (which: 'bowl' | 'gab') => {
      const t = which === 'bowl' ? sc.bowl : sc.gabor, {a, b: bb} = t.s.dom
      const names = which === 'bowl' ? ['θ0', 'θ1', 'J'] : ['φ0', 'φ1', 'L']
      const ticksA = which === 'bowl' ? [-1, 0, 1] : [-15, -10, -5, 0, 5, 10, 15]
      const ticksB = which === 'bowl' ? [0, 1, 2] : [0, 5, 10, 15, 20, 25]
      for (const v of ticksA) tag(t.floor(v, bb[0]).add(V(0, 0, .9)), String(v).replace('-', '−'), dim, '500 12px ' + MONO, 0, 6)
      tag(t.floor(a[1], bb[0]).add(V(1.6, 0, .9)), names[0], ink, 'italic 600 14px ' + SERIF, 0, 6)
      for (const v of ticksB) tag(t.floor(a[0], v).add(V(-.9, 0, 0)), String(v), dim, '500 12px ' + MONO, -10, 0)
      tag(t.floor(a[0], bb[1]).add(V(-.9, 0, -1.4)), names[1], ink, 'italic 600 14px ' + SERIF, -10, 0)
      const lt = which === 'bowl' ? [0, 2, 4, 6] : [0, .2, .4, .6, .8]
      const postAt = which === 'bowl' ? t.floor(a[0], bb[0]).add(V(-.5, 0, 0)) : t.floor(a[0], bb[1]).add(V(-.5, 0, 0))
      for (const v of lt) tag(postAt.clone().setY(t.heightOf(v)), String(v), dim, '500 12px ' + MONO, -16, 0)
      tag(postAt.clone().setY(t.heightOf(which === 'bowl' ? 6.4 : .85) + .9), names[2], ink, 'italic 600 14px ' + SERIF, 0, -6)
    }
    const heads = (which: 'bowl' | 'gab') => {
      const t = which === 'bowl' ? sc.bowl : sc.gabor, runs = which === 'bowl' ? sc.bowlRuns : sc.gabRuns, P = which === 'bowl' ? lin : gab
      const upto = which === 'bowl' ? s.bT : s.gT
      const list = [...runs.entries()].map(([o, r]) => {
        let k = Math.min(upto, r.n), out = false
        for (let j = 0; j <= k; j++) if (!t.inside(r.path[2 * j], r.path[2 * j + 1])) {k = Math.max(0, j - 1); out = true; break}
        const a = r.path[2 * k], bb = r.path[2 * k + 1]
        return {o, k, a, bb, out, loss: lossAt(P, a, bb), r}
      })
      const n = list.length
      list.sort((p, q) => proj(t.at(p.a, p.bb))[1] - proj(t.at(q.a, q.bb))[1])
      list.forEach(({o, k, a, bb, out, loss, r}, j) => {
        const [x, y] = proj(t.at(a, bb, .5))
        const st = optStyle(o as Opt, mode)
        const txt = (n > 1 ? OPT_NAME[o as Opt] + ' · ' : '') + (which === 'bowl' ? 'J ' : 'L ') + fmt(loss, 4) + (out ? ' · left the map' : r.diverged ? ' · diverged' : '') + (n > 1 ? '' : ' · step ' + k)
        const dx = (j % 2 ? -1 : 1) * 16
        if (!chip(x + dx, y - 16, txt, {align: dx > 0 ? 'left' : 'right', border: st.color, color: out || r.diverged ? hue(mode, 'verm') : ink}))
          chip(x + dx, y + 16, txt, {align: dx > 0 ? 'left' : 'right', border: st.color, color: out || r.diverged ? hue(mode, 'verm') : ink})
      })
      const st = which === 'bowl' ? s.bStart : s.gStart
      tag(t.at(st[0], st[1], which === 'bowl' ? 1.4 : 2.3), 'start', ink, '600 12px ' + MONO, 0, -8)
    }
    if (vis('bowl-base')) {
      terrainAxes('bowl'); heads('bowl')
      const [x, y] = proj(sc.bowl.at(LR.fit[0], LR.fit[1], .1))
      chip(x - 14, y + 20, 'least squares · J ' + fmt(lossAt(lin, LR.fit[0], LR.fit[1]), 4), {align: 'right'})
      if (sc.bowl.inside(s.t0, s.t1)) tag(sc.bowl.at(s.t0, s.t1, 2), 'the line on the board', dim, '500 12px ' + MONO, 0, -8)
    }
    if (vis('gab-base')) {
      terrainAxes('gab'); heads('gab')
      if (s.marks) {
        const g = GB.mins[0], trap = GB.mins[GB.mins.length - 2]
        const [x, y] = proj(sc.gabor.at(g.at[0], g.at[1], .2))
        chip(x + 20, y + 4, 'global min · L ' + fmt(g.loss, 3), {align: 'left', force: true})
        const [x2, y2] = proj(sc.gabor.at(trap.at[0], trap.at[1], .2))
        chip(x2 - 18, y2 + 20, 'local min · L ' + fmt(trap.loss, 3), {align: 'right'})
        const second = GB.mins[1]
        const [x3, y3] = proj(sc.gabor.at(second.at[0], second.at[1], .2))
        chip(x3 + 18, y3 + 18, 'local min · L ' + fmt(second.loss, 3), {align: 'left'})
        if (s.marks === 2) {
          const sd = GB.saddles[0]
          const [x4, y4] = proj(sc.gabor.at(sd.at[0], sd.at[1], .2))
          chip(x4 - 16, y4 - 18, 'saddle · L ' + fmt(sd.loss, 3), {align: 'right', color: hue(mode, 'verm')})
        }
      }
      if (s.walkers && sc.walk.length) {
        const [x, y] = proj(sc.gabor.at(GB.dom.p0[0] + 3, GB.dom.p1[1] - 1.5, .5))
        chip(x, y - 12, sc.walkWon + ' of 256 walkers end in the global minimum', {force: true, align: 'left'})
      }
    }
    if (vis('gab-board')) {
      for (const x of [-15, 0, 15]) tag(V(gbx(x), TOP, 16.3), String(x).replace('-', '−'), dim, '500 12px ' + MONO, 0, 8)
      for (const y of [-1, 0, 1]) tag(V(-8.4, TOP, gbz(y)), String(y).replace('-', '−'), dim, '500 12px ' + MONO, -8, 0)
      const [a, bb] = sc.gabParams()
      const [x, y] = proj(V(gbx(15), TOP, gbz(0)))
      chip(x + 14, y - 30, 'φ = (' + fmt(a, 2) + ', ' + fmt(bb, 2) + ')', {align: 'left'})
    }
    // ---------------------------------------------------------------- zone 5
    if (vis('mlp-board')) {
      const y = TOP
      for (const e of [0, 500, 1000, 1500]) tag(V(cx(e / 5), y, cz(0) + .6), String(e), dim, '500 12px ' + MONO, 0, 8)
      tag(V(cx(150), y, cz(0) + .6), 'epoch', dim, '500 12px ' + MONO, 0, 24)
      for (const v of [0, .5, 1]) tag(V(cx(0) - .4, y, cz(v)), String(v), dim, '500 12px ' + MONO, -12, 0)
      tag(V(cx(0), y, cz(1.25) - .4), 'BCE', ink, '600 12px ' + MONO, 0, -6)
      const tr = sc.curves.train, va = sc.curves.val, k = tr.length - 1
      const [tx, ty] = proj(V(cx(k), y, cz(tr[k]))), [vx, vy] = proj(V(cx(k), y, cz(va[k])))
      const close = Math.abs(ty - vy) < 22
      const sideR = k * 5 > 900, al = sideR ? 'right' as const : 'left' as const, dx = sideR ? -10 : 8
      chip(tx + dx, ty + (close ? 14 : 12), 'train ' + fmt(tr[k], 3), {align: al, force: true})
      chip(vx + dx, vy - (close ? 14 : 12), 'validation ' + fmt(va[k], 3), {align: al, color: hue(mode, 'verm'), border: hue(mode, 'verm'), force: true})
      const [ax, ay] = proj(V(cx(150), y, cz(1.25) - 1.2))
      chip(ax, ay, 'epoch ' + s.epochs + ' · H ' + s.H + ' · λ ' + s.lam, {force: true})
    }
    if (vis('deep-sig')) {
      const n = s.depth + 1, width = Math.min(12, n * .8)
      tag(V(46 - width / 2 + .4, 0, -4.4), 'layer 1', dim, '500 12px ' + MONO, 0, 14)
      tag(V(46 + width / 2 - .4, 0, -4.4), 'layer ' + n, dim, '500 12px ' + MONO, 0, 14)
      for (const e of [-6, -4, -2, 0]) tag(V(46 - width / 2 - .3, (e + 7) * .55, -4.5), '10' + sup(e), dim, '500 12px ' + MONO, -14, 0)
      tag(V(46 + width / 2 + .4, 0, -5), 'sigmoid', ink, '600 12px ' + MONO, 30, 0)
      tag(V(46 + width / 2 + .4, 0, -8), 'ReLU', hue(mode, 'fam'), '600 12px ' + MONO, 24, 0)
      if (s.adamRow) tag(V(46 + width / 2 + .4, 0, -11), 'Adam', hue(mode, 'cobalt'), '600 12px ' + MONO, 24, 0)
    }

    // ---------------------------------------------------------------- locator
    const key = mode + [...focus].join()
    if (key !== lastMini) {
      lastMini = key
      const m = mini.getContext('2d')!, W = mini.width, H = mini.height
      m.clearRect(0, 0, W, H)
      const k = Math.min(W / 118, H / 54), ox = W / 2 + 2 * k, oz = H / 2 + 6.5 * k
      const box = (id: string, x: number, z: number, sx: number, sz: number) => {
        const on = overview || focus.has(id)
        m.fillStyle = on && !overview ? hue(mode, 'fam') : ink; m.globalAlpha = overview ? .32 : on ? .85 : .14
        m.fillRect(ox + (x - sx / 2) * k, oz + (z - sz / 2) * k, Math.max(1.5, sx * k), Math.max(1.5, sz * k))
      }
      box('bowl-base', L.bowl.c[0], L.bowl.c[1], L.bowl.s[0], L.bowl.s[1])
      box('gab-base', L.gab.c[0], L.gab.c[1], L.gab.s[0], L.gab.s[1])
      for (const {spec} of b.blocks.values()) {
        if (spec.id.endsWith('-base') || spec.id.endsWith('-axis')) continue
        const sx = spec.size[0], sz = spec.plane === 'xy' ? Math.max(.6, spec.thickness ?? .6) : spec.size[1]
        box(spec.id, spec.at[0], spec.at[2], sx, sz)
      }
      m.globalAlpha = 1
    }
  }
}
