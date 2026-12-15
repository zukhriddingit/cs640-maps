import * as T from 'three'
import type {World} from '../../../engine/index.ts'
import {cell} from '../../../engine/index.ts'
import type {Block, Ref, XYZ} from '../../../engine/types.ts'
import {paper, type Mode} from '../../../engine/appearance.ts'
import {fmt, frac} from './model.ts'
import type {Scene, State, Note} from './scene.ts'
import {FOREST, VERMILION} from './scene.ts'
import {solvedData as S} from './presets.ts'

// The engine draws geometry, shadows, picking and flows. This file replaces its label pass with
// one that knows the subject: node values, the α–β window, cuts, information sets and zone names.
type Bridge = {
  ctx: CanvasRenderingContext2D, cam: T.PerspectiveCamera, w: number, h: number, span: number, mode: Mode,
  focus: Set<string>, labels: {x: number, y: number, w: number, id: string}[], hover?: Ref, selected?: Ref,
  blocks: Map<string, {mesh: T.InstancedMesh, spec: Block}>, links: Map<string, {line: T.Object3D, curve: T.Curve<T.Vector3>, spec: {id: string, color?: string}}>,
  paint: () => void, stale: boolean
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
    const forest = mode === 'light' ? FOREST : '#86C595'
    const proj = (p: XYZ | T.Vector3): [number, number, boolean] => {
      const v = Array.isArray(p) ? new T.Vector3(...p) : p.clone()
      v.project(cam)
      return [(v.x + 1) * w / 2, (1 - v.y) * h / 2, v.z < 1]
    }
    const ppu = h / b.span // pixels per world unit at the target distance
    const overview = !focus.size
    const active = (b.hover ?? b.selected)?.id
    c.clearRect(0, 0, w, h); b.labels = []
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.lineJoin = 'round'
    const used: Rect[] = []
    const free = (r: Rect) => r[0] > 2 && r[2] < w - 2 && r[1] > 2 && r[3] < h - 2 && !used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])
    const visible = (id: string) => overview || focus.has(id) || active === id
    const blockAt = (id: string) => b.blocks.get(id)
    const nodePx = (id: string) => {const e = blockAt(id); return e ? e.spec.size[0] * ppu : 0}
    function chip(x: number, y: number, text: string, opt: {font?: string, color?: string, border?: string, pad?: number, force?: boolean, fill?: string} = {}) {
      c.font = opt.font ?? '600 13px ' + MONO
      const tw = c.measureText(text).width, pad = opt.pad ?? 6, hh = 11
      const r: Rect = [x - tw / 2 - pad, y - hh, x + tw / 2 + pad, y + hh]
      if (!opt.force && !free(r)) return false
      used.push(r)
      c.fillStyle = opt.fill ?? panel; c.strokeStyle = opt.border ?? ink + '40'; c.lineWidth = 1
      c.beginPath(); c.roundRect(r[0], r[1], r[2] - r[0], r[3] - r[1], 4); c.fill(); c.stroke()
      c.fillStyle = opt.color ?? ink; c.fillText(text, x, y + .5)
      return true
    }
    function halo(x: number, y: number, text: string, font: string, color: string, force = false, strike = false) {
      c.font = font
      const tw = c.measureText(text).width, size = parseFloat(font.match(/([\d.]+)px/)![1])
      const r: Rect = [x - tw / 2 - 2, y - size * .55, x + tw / 2 + 2, y + size * .55]
      if (!force && !free(r)) return false
      used.push(r)
      c.strokeStyle = panel; c.lineWidth = 4; c.strokeText(text, x, y + .5)
      c.fillStyle = color; c.fillText(text, x, y + .5)
      if (strike) {c.strokeStyle = VERMILION; c.lineWidth = 2; c.beginPath(); c.moveTo(r[0], y); c.lineTo(r[2], y); c.stroke()}
      return true
    }

    // ---------------------------------------------------------------- specials drawn first (lines under text)
    const treeOn = visible('n0')
    const sc = scene
    // Cut marks: two short vermilion strokes across each pruned edge, like the slide's red //.
    for (const [id, l] of b.links) {
      if (!id.startsWith('e') || l.spec.color !== VERMILION || !treeOn || !l.line.layers.isEnabled(0)) continue
      const [x0, y0] = proj(l.curve.getPoint(.62)), [x1, y1] = proj(l.curve.getPoint(.7))
      const a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2
      c.strokeStyle = VERMILION; c.lineWidth = 2
      for (const o of [-3, 3]) {
        c.beginPath(); c.moveTo(x0 + o * Math.cos(a - Math.PI / 2) - 7 * Math.cos(a), y0 + o * Math.sin(a - Math.PI / 2) - 7 * Math.sin(a))
        c.lineTo(x0 + o * Math.cos(a - Math.PI / 2) + 7 * Math.cos(a), y0 + o * Math.sin(a - Math.PI / 2) + 7 * Math.sin(a)); c.stroke()
      }
    }
    // Arrowheads on directed links (decision network, Condorcet cycle).
    for (const a of sc.arrows) {
      if (!visible(a.id) || !b.links.size) continue
      const p = new T.Vector3(...a.from).lerp(new T.Vector3(...a.to), .64), q = new T.Vector3(...a.from).lerp(new T.Vector3(...a.to), .7)
      const [x0, y0] = proj(p), [x1, y1] = proj(q)
      const ang = Math.atan2(y1 - y0, x1 - x0)
      c.save(); c.translate(x1, y1); c.rotate(ang); c.fillStyle = a.label ? forest : dim
      c.beginPath(); c.moveTo(7, 0); c.lineTo(-5, -4.5); c.lineTo(-5, 4.5); c.closePath(); c.fill(); c.restore()
      if (a.label && !overview) chip((x0 + x1) / 2 + 16 * Math.sin(ang), (y0 + y1) / 2 - 16 * Math.cos(ang), a.label, {color: forest})
    }
    // Information set: one dashed loop around the column player's nodes.
    if (visible('fR')) {
      const pts = sc.g.rows.map((_, i) => blockAt('fC' + i)).filter(Boolean).map(e => proj(new T.Vector3(...e!.spec.at).add(e!.mesh.position)))
      if (pts.length) {
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), r = Math.max(14, nodePx('fC0') * .9)
        c.setLineDash([5, 4]); c.strokeStyle = forest; c.lineWidth = 1.6
        c.beginPath(); c.roundRect(Math.min(...xs) - r, Math.min(...ys) - r, Math.max(...xs) - Math.min(...xs) + 2 * r, Math.max(...ys) - Math.min(...ys) + 2 * r, r); c.stroke(); c.setLineDash([])
        if (!overview) chip(Math.max(...xs) + r + 70, (Math.min(...ys) + Math.max(...ys)) / 2, 'information set', {color: forest})
      }
    }
    // Matrix: outline pure equilibria, strike eliminated rows and columns in order.
    const mxOn = visible('mxBase')
    const mx = blockAt('mxBase')
    if (mx && mxOn) {
      const {A, g} = sc, n = g.cols.length, m = g.rows.length
      const corner = (k: number, dx: number, dz: number) => {
        const {pos, size} = cell(mx.spec, k)
        return proj(new T.Vector3(pos.x + dx * size.x / 2, pos.y + size.y / 2, pos.z + dz * size.z / 2).add(mx.mesh.position))
      }
      for (const [i, j] of A.pure) {
        const k = i * n + j, q = [corner(k, -1, -1), corner(k, 1, -1), corner(k, 1, 1), corner(k, -1, 1)]
        c.strokeStyle = ink; c.lineWidth = 2.4; c.beginPath(); q.forEach(([x, y], t) => t ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.stroke()
        if (!overview) chip((q[0][0] + q[1][0]) / 2, Math.min(q[0][1], q[1][1]) - 12, 'Nash', {font: '600 12px ' + MONO})
      }
      A.steps.forEach((d, t) => {
        const a = d.player === 0 ? corner(d.index * n, -1, 0) : corner(d.index, 0, -1)
        const z = d.player === 0 ? corner(d.index * n + n - 1, 1, 0) : corner((m - 1) * n + d.index, 0, 1)
        c.strokeStyle = VERMILION; c.lineWidth = 2; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(z[0], z[1]); c.stroke()
        if (!overview) {
          const by = 'pure' in d.by ? (d.player === 0 ? g.rows : g.cols)[d.by.pure] : frac(d.by.mix[2]) + '·' + (d.player === 0 ? g.rows : g.cols)[d.by.mix[0]] + ' + ' + frac(1 - d.by.mix[2]) + '·' + (d.player === 0 ? g.rows : g.cols)[d.by.mix[1]]
          chip(z[0] + (d.player === 0 ? 70 : 0), z[1] + (d.player === 0 ? 0 : 16), (t + 1) + ' · beaten by ' + by, {color: VERMILION, font: '600 12px ' + MONO})
        }
      })
    }
    // Learning trajectories over the payoff surface (penalty kick only).
    const sf = blockAt('surf')
    if (sf && visible('surf') && s.game === 0 && sc.surf.on && s.learn >= 1) {
      const su = sc.surf, S2 = su.size / 2
      const at = (q: number, p: number) => {
        const E = (.9 * p * q + .3 * p * (1 - q) + .2 * (1 - p) * q + .6 * (1 - p) * (1 - q))
        return proj([su.at[0] - S2 + q * su.size, .14 + (E - su.lo) / ((su.hi - su.lo) || 1) * su.H + .15, su.at[2] - S2 + p * su.size])
      }
      const L = S.learn.path, k = Math.min(L.length, Math.max(2, Math.round(s.learn)))
      // The surface is pale in both themes, so the path is always near-black on a light halo.
      const trace = () => {c.beginPath(); L.slice(0, k).forEach(([pg, pk], t) => {const [x, y] = at(pg, pk); t ? c.lineTo(x, y) : c.moveTo(x, y)}); c.stroke()}
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3.6; trace()
      c.strokeStyle = '#161616'; c.lineWidth = 1.6; trace()
      const [ex, ey] = at(L[k - 1][0], L[k - 1][1])
      c.fillStyle = hi; c.strokeStyle = '#161616'; c.lineWidth = 1.5; c.beginPath(); c.arc(ex, ey, 5, 0, 7); c.fill(); c.stroke()
      if (!overview) chip(ex + 74, ey - 14, 'step ' + S.learn.steps[k - 1].toLocaleString() + ' · ' + L[k - 1][0].toFixed(2) + ', ' + L[k - 1][1].toFixed(2), {font: '600 12px ' + MONO})
      if (su.ne) {const [nx, ny] = at(.3, .4); c.strokeStyle = forest; c.lineWidth = 2; c.beginPath(); c.arc(nx, ny, 8, 0, 7); c.stroke()}
    }

    // ---------------------------------------------------------------- the α–β window and the current node
    if (treeOn && s.mode === 0) {
      const rail = blockAt('rail')
      const cur = sc.snap.current
      if (cur >= 0) {
        const e = blockAt('n' + cur)!
        const [x, y] = proj(new T.Vector3(...e.spec.at).add(e.mesh.position).add(new T.Vector3(0, 0, e.spec.size[0] / 2)))
        const r = Math.max(10, nodePx('n' + cur) * .78)
        c.strokeStyle = hi; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke()
        const st = sc.snap.st[cur]
        const txt = 'α ' + fmt(sc.alpha) + '  β ' + fmt(sc.beta)
        if (!overview) chip(x + r + 52, y - r - 8, txt, {border: hi, force: true})
        void st
      }
      if (rail) {
        const top = proj([sc.railX, sc.railRange(Infinity), rail.spec.at[2]])
        if (!overview) {
          for (const tk of sc.ticks) {
            const [x, y] = proj([sc.railX - 1.05, sc.railY(tk), rail.spec.at[2] + .45])
            halo(x - 6, y, fmt(tk), '500 12px ' + MONO, sc.alpha < tk && tk < sc.beta ? ink : dim)
          }
          for (const [name, val, side] of [['α', sc.alpha, 1], ['β', sc.beta, -1]] as const) {
            const y = proj([sc.railX, sc.railRange(val) - side * 0, rail.spec.at[2] + .45])[1]
            const [x] = proj([sc.railX + .75, 0, rail.spec.at[2] + .45])
            c.strokeStyle = forest; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x - 30, y); c.lineTo(x + 6, y); c.stroke()
            chip(x + 40, y, name + ' ' + fmt(val), {color: forest, border: forest + '99', force: true})
          }
          const ev = sc.snap.last
          if (ev && Number.isFinite(ev.value)) {
            const [x, y] = proj([sc.railX - .75, sc.railRange(ev.value), rail.spec.at[2] + .45])
            c.fillStyle = ink; c.beginPath(); c.moveTo(x - 2, y); c.lineTo(x - 11, y - 5); c.lineTo(x - 11, y + 5); c.closePath(); c.fill()
          }
        }
        if (top[2]) halo(top[0], top[1] - 14, 'α–β window', '600 13px ' + MONO, ink)
      }
    }

    // ---------------------------------------------------------------- notes
    const sizeOf = (n: Note) => {
      const px = ppu
      if (n.kind === 'glyph') return Math.round(Math.max(15, Math.min(34, px * 1.3)))
      if (n.kind === 'value' && n.id === 'board') return Math.round(Math.max(13, Math.min(20, px * .7)))
      if (n.kind === 'value' && n.id.startsWith('n')) return Math.round(Math.max(13, Math.min(18, nodePx(n.id) * .5)))
      if (n.kind === 'axis') return 13
      return 13
    }
    const notes = sc.notes.filter(n => (overview ? n.overview : visible(n.id) && !n.overviewOnly)).sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
    for (const n of notes) {
      const e = blockAt(n.id)
      if (!e || !e.mesh.layers.isEnabled(0) && active !== n.id) continue
      const [x, y0, front] = proj(new T.Vector3(...n.at).add(e.mesh.position))
      if (!front || x < 0 || x > w || y0 < 0 || y0 > h) continue
      const y = y0 - (n.dy ?? 0)
      const size = sizeOf(n)
      if (n.id.startsWith('n') && n.kind === 'value') {
        if (nodePx(n.id) < 13) continue
        const col = n.faint ? dim : ink
        halo(x, y, n.text, '700 ' + size + 'px ' + MONO, col, false, n.strike)
        continue
      }
      if (n.id.startsWith('n') && n.kind === 'axis' && (overview || nodePx(n.id) < 16)) continue
      if (n.kind === 'glyph') {halo(x, y, n.text, '600 ' + size + 'px ' + SERIF, ink); continue}
      if (n.kind === 'tag') {chip(x, y, n.text, {color: n.color}); continue}
      if (n.kind === 'value') {
        if (ppu < 9 && !n.id.startsWith('s')) continue
        halo(x, y, n.text, '700 ' + size + 'px ' + MONO, n.color ?? ink, false, n.strike); continue
      }
      if (ppu < 8) continue
      halo(x, y, n.text, '500 ' + size + 'px ' + MONO, n.color ?? dim, false, n.strike)
    }

    // ---------------------------------------------------------------- zone names and the two routes
    if (overview) {
      for (const r of sc.routes) {
        const q = r.pts.map(p => proj(p))
        c.save(); c.strokeStyle = forest; c.lineWidth = 2.2; c.setLineDash([7, 5]); c.globalAlpha = .9
        c.beginPath(); q.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.restore()
        const [x1, y1] = q[q.length - 1], [x0, y0] = q[q.length - 2], ang = Math.atan2(y1 - y0, x1 - x0)
        c.save(); c.translate(x1, y1); c.rotate(ang); c.fillStyle = forest
        c.beginPath(); c.moveTo(4, 0); c.lineTo(-9, -6); c.lineTo(-9, 6); c.closePath(); c.fill(); c.restore()
        const [a0, a1] = [q[r.at], q[r.at + 1]]
        chip((a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2, r.label, {color: forest, border: forest, font: 'italic 500 15px ' + SERIF, force: true})
      }
      const pts = sc.zones.map(z => proj(z.at))
      sc.zones.forEach((z, i) => {
        const [x, y, front] = pts[i]
        if (!front) return
        c.font = '600 20px ' + SERIF
        const tw = c.measureText(z.title).width + 46, left = x - tw / 2
        const r: Rect = [left, y - 16, left + tw, y + 16]
        used.push(r)
        c.fillStyle = panel; c.strokeStyle = active === z.id ? forest : ink + '55'; c.lineWidth = active === z.id ? 2 : 1
        c.beginPath(); c.roundRect(left, y - 16, tw, 32, 16); c.fill(); c.stroke()
        c.fillStyle = forest; c.beginPath(); c.arc(left + 16, y, 11, 0, 7); c.fill()
        c.fillStyle = panel; c.font = '700 13px ' + UI; c.fillText(String(i + 1), left + 16, y + .5)
        c.fillStyle = ink; c.font = '600 20px ' + SERIF; c.fillText(z.title, x + 11, y + 1)
        b.labels.push({x: left, y, w: tw, id: z.id})
      })
    }

    // ---------------------------------------------------------------- locator
    const key = mode + [...focus].join() + sc.blocks.length + s.tree + s.game
    if (key !== lastMini) {
      lastMini = key
      const m = mini.getContext('2d')!, W = mini.width, H = mini.height
      m.clearRect(0, 0, W, H)
      const k = Math.min(W / 100, H / 52), ox = W / 2 + 1 * k, oz = H / 2
      for (const {spec} of b.blocks.values()) {
        const on = overview || focus.has(spec.id)
        m.fillStyle = on && !overview ? forest : ink; m.globalAlpha = on ? .85 : .2
        const sx = spec.plane === 'xy' ? spec.size[0] : spec.size[0], sz = spec.plane === 'xy' ? Math.max(.6, spec.thickness ?? .6) : spec.size[1]
        m.fillRect(ox + (spec.at[0] - sx / 2) * k, oz + (spec.at[2] - sz / 2) * k, Math.max(1.5, sx * k), Math.max(1.5, sz * k))
      }
      m.globalAlpha = 1
    }
  }
}

