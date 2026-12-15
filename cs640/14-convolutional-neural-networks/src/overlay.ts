// Subject-aware drawing on top of the engine: tints for bars, the sliding window, the receptive
// cone, storey names, parameter tallies, zone pills and the dashed route, and the locator minimap.
import * as T from 'three'
import type {World, Ref, Block, XYZ} from '../../../engine/index.ts'
import {cell} from '../../../engine/index.ts'
import {paper, type Mode} from '../../../engine/appearance.ts'
import {zones, STOREY, slabY, U, DIMS, MOSS, type State, type Computed, type Scene, type Tone} from './scene.ts'
import {field, fmt, outSize, type Layer} from './model.ts'

type Entry = {spec: Block, mesh: T.InstancedMesh, box: T.Box3}
type Bridge = {
  blocks: Map<string, Entry>, links: Map<string, {curve: T.Curve<T.Vector3>, line: {layers: T.Layers}, spec: {from: Ref, to: Ref}}>,
  ctx: CanvasRenderingContext2D, w: number, h: number, cam: T.PerspectiveCamera, focus: Set<string>, mode: Mode,
  labels: {x: number, y: number, w: number, id: string}[], span: number, stale: boolean,
  paint: () => void, colorize: (e: Entry) => void, hover?: Ref, selected?: Ref
}
export const tones = {
  light: {moss: MOSS, pale: '#C9D6B4', ink: '#1C1B19', rest: '#FFFFFF', vermilion: '#E2452B'},
  night: {moss: '#8DB25B', pale: '#43532C', ink: '#ECE8DF', rest: '#262A30', vermilion: '#F0603F'}
}
const MONO = 'ui-monospace, "SF Mono", Menlo, monospace', SERIF = 'Charter, "Iowan Old Style", "Palatino Linotype", Georgia, serif', UI = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
type Rect = [number, number, number, number]
export type Look = {window: boolean, lens: boolean, route: boolean, yolo: boolean}

export function overlay(world: World, get: () => {s: State, c: Computed, scene: Scene, look: Look}, mini: HTMLCanvasElement, goZone: (step: string) => void) {
  const b = world as unknown as Bridge
  const color = new T.Color()
  const colorize = b.colorize.bind(b)
  b.colorize = e => {
    colorize(e)
    const f = get().scene.tints[e.spec.id]
    if (!f) return
    const k = tones[b.mode]
    for (let i = 0; i < e.mesh.count; i++) {
      const t = f(i)
      if (t === undefined) continue
      e.mesh.setColorAt(i, color.set(t in k ? k[t as Tone] : t))
    }
    e.mesh.instanceColor!.needsUpdate = true
  }
  const select = world.onSelect
  world.onSelect = r => {
    if (r.id.startsWith('zone-')) goZone(zones[Number(r.id.slice(5))].step)
    else select?.(r)
  }
  const paint = b.paint.bind(b)
  let lastMini = ''
  b.paint = () => {
    const all = b.blocks, overview = !b.focus.size
    b.blocks = new Map([...all].map(([id, e]) => [id, (overview || (e.spec.priority ?? 0) < 0) ? {...e, spec: {...e.spec, label: ''}} : e]))
    try { paint() } finally { b.blocks = all }
    extras()
  }
  function extras() {
    const {ctx: c, w, h, cam, focus, mode} = b
    const {s, c: data, look} = get()
    const {ink, panel, dim, focus: hi} = paper[mode]
    const moss = tones[mode].moss
    const overview = !focus.size
    const proj = (p: XYZ | T.Vector3): [number, number, boolean] => {
      const v = (Array.isArray(p) ? new T.Vector3(...p) : p.clone()).project(cam)
      return [(v.x + 1) * w / 2, (1 - v.y) * h / 2, v.z < 1]
    }
    const ppu = h / b.span
    const active = b.hover ?? b.selected
    const used: Rect[] = b.labels.map(l => [l.x, l.y - 12, l.x + l.w, l.y + 12])
    const free = (r: Rect) => r[0] > 2 && r[2] < w - 2 && r[1] > 2 && r[3] < h - 2 && !used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])
    const shown = (id: string) => { const e = b.blocks.get(id); return !!e && e.mesh.layers.isEnabled(0) && (overview || focus.has(id) || active?.id === id) }
    const off = (id: string) => b.blocks.get(id)?.mesh.position ?? new T.Vector3()
    function chip(x: number, y: number, text: string, o: {font?: string, color?: string, border?: string, force?: boolean, align?: 'left' | 'right' | 'center'} = {}) {
      c.font = o.font ?? '500 13px ' + MONO
      const tw = c.measureText(text).width + 12
      const left = o.align === 'left' ? x : o.align === 'right' ? x - tw : x - tw / 2
      const r: Rect = [left, y - 11, left + tw, y + 11]
      if (!o.force && !free(r)) return false
      used.push(r)
      c.fillStyle = panel; c.strokeStyle = o.border ?? ink + '38'; c.lineWidth = 1
      c.beginPath(); c.roundRect(r[0], r[1], tw, 22, 4); c.fill(); c.stroke()
      c.fillStyle = o.color ?? ink; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(text, left + 6, y + .5)
      return true
    }
    /** Screen-space corners of a cell's top face. */
    const corners = (id: string, i: number, lift = .5): [number, number][] => {
      const e = b.blocks.get(id)!, {pos, size} = cell(e.spec, i), o = off(id)
      const y = pos.y + size.y * lift
      return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, bb]) => { const [x, yy] = proj(new T.Vector3(pos.x + a * size.x / 2, y, pos.z + bb * size.z / 2).add(o)); return [x, yy] })
    }
    /** Screen corners of an input rectangle [r0..r1] × [c0..c1] (rows down = +z). */
    const rect = (r0: number, r1: number, c0: number, c1: number): [number, number][] => {
      const e = b.blocks.get('x')!, o = off('x'), y = e.spec.at[1] + .16, side = 16 * U
      const X = (q: number) => e.spec.at[0] - side / 2 + q * U, Z = (r: number) => e.spec.at[2] - side / 2 + r * U
      return [[X(c0), Z(r0)], [X(c1 + 1), Z(r0)], [X(c1 + 1), Z(r1 + 1)], [X(c0), Z(r1 + 1)]].map(([x, z]) => { const [px, py] = proj(new T.Vector3(x, y, z).add(o)); return [px, py] })
    }
    const poly = (q: [number, number][], stroke: string, width = 2, fill?: string) => {
      c.beginPath(); q.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath()
      if (fill) { c.fillStyle = fill; c.fill() }
      c.strokeStyle = stroke; c.lineWidth = width; c.stroke()
    }
    c.save()
    // ------------------------------------------------------------ receptive cone of the hovered or picked unit
    const m = active?.id.match(/^(c1|p1|c2|p2)_(\d)$/)
    if (m && active?.index !== undefined && b.blocks.has('x')) {
      const layer = m[1] as Layer, side = STOREY[layer as keyof typeof STOREY].side
      const i = Math.floor(active.index / side), j = active.index % side
      const F = field(layer, i, j), [r0, r1, c0, c1] = F.clip
      const base = rect(r0, r1, c0, c1), top = corners(active.id, active.index, -.5)
      c.globalAlpha = .9
      for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(...top[k]); c.lineTo(...base[k]); c.strokeStyle = moss; c.lineWidth = 1.3; c.stroke() }
      c.globalAlpha = 1
      poly(base, moss, 2.4, moss + '22')
      const [bx, by] = base[2]
      chip(bx + 8, by + 14, 'receptive field ' + F.size + ' × ' + F.size + (r1 - r0 + 1 < F.size || c1 - c0 + 1 < F.size ? ' (clipped at the edge)' : ''), {align: 'left', color: moss, border: moss, force: true})
    }
    // ------------------------------------------------------------ the sliding window on the input
    if (look.window && shown('x') && shown('c1_' + s.probeCh)) {
      const i = Math.floor(s.probe / 16), j = s.probe % 16
      const win = rect(Math.max(0, i - 1), Math.min(15, i + 1), Math.max(0, j - 1), Math.min(15, j + 1))
      const pad = rect(i - 1, i + 1, j - 1, j + 1)
      const out = corners('c1_' + s.probeCh, s.probe, -.5)
      c.setLineDash([4, 3]); poly(pad, ink + '88', 1.2); c.setLineDash([])
      poly(win, hi, 3)
      c.globalAlpha = .85
      for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(...pad[k]); c.lineTo(...out[k]); c.strokeStyle = hi; c.lineWidth = 1.4; c.stroke() }
      c.globalAlpha = 1
      poly(out, ink, 2.6)
      const v = data.f.c1.v[s.probeCh * 256 + s.probe]
      const [ox, oy] = out[1]
      chip(ox + 10, oy - 6, 'h¹[' + (s.probeCh + 1) + '][' + i + ', ' + j + '] = ' + fmt(v, 3), {align: 'left', border: hi, force: true, font: '600 13px ' + MONO})
    }
    // ------------------------------------------------------------ overview: route and numbered zones
    if (overview) {
      const pts = zones.map(z => proj(z.at)), route = zones.map(z => proj(z.route ?? z.at))
      c.save(); c.setLineDash([7, 6]); c.lineWidth = 2; c.strokeStyle = moss; c.globalAlpha = .85
      c.beginPath(); route.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.restore()
      zones.forEach((z, i) => { if (!z.route) return; c.save(); c.setLineDash([2, 4]); c.strokeStyle = moss; c.lineWidth = 1.5; c.beginPath(); c.moveTo(...(route[i].slice(0, 2) as [number, number])); c.lineTo(pts[i][0], pts[i][1] + 16); c.stroke(); c.restore() })
      zones.forEach((z, i) => {
        const [x, y, front] = pts[i]
        if (!front) return
        c.font = '600 19px ' + SERIF
        const tw = c.measureText(z.title).width + 46, left = x - tw / 2
        used.push([left, y - 16, left + tw, y + 16])
        c.fillStyle = panel; c.strokeStyle = active?.id === z.id ? moss : ink + '55'; c.lineWidth = active?.id === z.id ? 2 : 1
        c.beginPath(); c.roundRect(left, y - 16, tw, 32, 16); c.fill(); c.stroke()
        c.fillStyle = moss; c.beginPath(); c.arc(left + 16, y, 11, 0, 7); c.fill()
        c.fillStyle = panel; c.font = '700 13px ' + UI; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), left + 16, y + .5)
        c.fillStyle = ink; c.font = '600 19px ' + SERIF; c.fillText(z.title, x + 11, y + 1)
        b.labels.push({x: left, y, w: tw, id: z.id})
      })
    }
    // ------------------------------------------------------------ YOLO: a 7 × 7 grid over the input, the responsible cell, one box
    if (look.yolo && shown('x')) {
      const e = b.blocks.get('x')!, o = off('x'), y = e.spec.at[1] + .17, side = 16 * U, x0 = e.spec.at[0] - side / 2, z0 = e.spec.at[2] - side / 2
      const P = (u: number, v: number) => { const [px, py] = proj(new T.Vector3(x0 + u * side, y, z0 + v * side).add(o)); return [px, py] as [number, number] }
      let r0 = 16, r1 = -1, c0 = 16, c1 = -1
      for (let i = 0; i < 256; i++) if (data.input[i] > .3) { const r = i >> 4, q = i & 15; r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, q); c1 = Math.max(c1, q) }
      if (r1 >= 0) {
        const cu = (c0 + c1 + 1) / 32, cv = (r0 + r1 + 1) / 32, gi = Math.min(6, Math.floor(cv * 7)), gj = Math.min(6, Math.floor(cu * 7))
        poly([P(gj / 7, gi / 7), P((gj + 1) / 7, gi / 7), P((gj + 1) / 7, (gi + 1) / 7), P(gj / 7, (gi + 1) / 7)], moss, 1.5, moss + '40')
        poly([P(c0 / 16, r0 / 16), P((c1 + 1) / 16, r0 / 16), P((c1 + 1) / 16, (r1 + 1) / 16), P(c0 / 16, (r1 + 1) / 16)], moss, 2.6)
        const [bx, by] = P((c1 + 1) / 16, r0 / 16)
        chip(bx + 6, by - 4, 'class ' + data.f.top + ' · box centre in cell (' + (gi + 1) + ', ' + (gj + 1) + ')', {align: 'left', color: moss, border: moss, force: true})
        const [lx, ly] = P(0, 1)
        chip(lx, ly + 44, 'Illustration: box drawn around the ink, not a trained detector', {align: 'left', force: true})
      }
      c.strokeStyle = ink + '99'; c.lineWidth = 1.2
      for (let k = 0; k <= 7; k++) { c.beginPath(); c.moveTo(...P(k / 7, 0)); c.lineTo(...P(k / 7, 1)); c.moveTo(...P(0, k / 7)); c.lineTo(...P(1, k / 7)); c.stroke() }
    }
    // ------------------------------------------------------------ storey names and shapes beside the tower
    const storeys: [Layer, string, number][] = [['x', 'x', STOREY.x.y], ['c1', 'c1_0', slabY('c1', 1.5)], ['p1', 'p1_0', slabY('p1', 1.5)], ['c2', 'c2_0', slabY('c2', 3.5)], ['p2', 'p2_0', slabY('p2', 3.5)]]
    if (shown('c2_0') || shown('c1_0') || overview) {
      for (const [layer, id, y] of storeys) {
        if (!overview && !shown(id)) continue
        const e = b.blocks.get(id)
        if (!e) continue
        const o = off(id)
        if (o.lengthSq() > 0) continue
        const [x0, py, front] = proj([e.spec.at[0] - e.spec.size[0] / 2 - .4, y, e.spec.at[2] + e.spec.size[1] / 2])
        if (!front) continue
        const txt = (layer === 'x' ? 'input' : layer === 'c1' ? 'conv 1' : layer === 'p1' ? 'pool 1' : layer === 'c2' ? 'conv 2' : 'pool 2') + '  ' + DIMS[layer]
        chip(x0, py, txt, {align: 'right', font: (overview ? '500 13px ' : '600 13px ') + MONO, border: ink + '30'})
      }
      if (shown('scores') || overview) {
        const e = b.blocks.get('scores')!
        const [x0, py] = proj([e.spec.at[0] - e.spec.size[0] / 2 - .4, e.spec.at[1] + .6, e.spec.at[2]])
        chip(x0, py, 'scores  10  →  ' + data.f.top + ' (' + (data.f.prob[data.f.top] * 100).toFixed(1) + '%)', {align: 'right', font: '600 13px ' + MONO, color: moss, border: moss})
      }
    }
    // ------------------------------------------------------------ parameter tallies on the weight shelves
    if (!overview) {
      const tally = (id: string, text: string, dx = .5) => {
        if (!shown(id)) return
        const e = b.blocks.get(id)!, o = off(id)
        const [x, y] = proj(new T.Vector3(e.spec.at[0] + e.spec.size[0] / 2 + dx, e.spec.at[1], e.spec.at[2]).add(o))
        chip(x, y, text, {align: 'left'})
      }
      tally('b1_3', 'Ω¹ 1×4×3×3 = 36  +  β¹ 4  =  40')
      tally('w2_7', 'Ω² 4×8×3×3 = 288  +  β² 8  =  296')
      tally('fcw', 'Ω 128×10 = 1,280  +  β 10  =  1,290')
      if (shown('z1d') || shown('sig')) {
        const e = b.blocks.get(shown('z1d') ? 'z1d' : 'sig')!
        const [x, y] = proj([e.spec.at[0] + e.spec.size[0] / 2 + .4, .4, e.spec.at[2]])
        const K = s.k1.length, n = outSize(12, K, s.s1, s.p1, s.d1)
        chip(x, y, '⌊(12 + 2·' + s.p1 + ' − ' + s.d1 + '·(' + K + '−1) − 1) / ' + s.s1 + '⌋ + 1 = ' + n, {align: 'left', color: moss, border: moss})
      }
      // Bar names under the bench charts.
      const under = (id: string, names: string[]) => {
        if (!shown(id)) return
        const e = b.blocks.get(id)!
        names.forEach((t, i) => {
          const {pos, size} = cell(e.spec, i)
          const [x, y] = proj([pos.x, 0, e.spec.at[2] + size.z / 2 + .35])
          chip(x, y + 6, t, {font: '500 13px ' + MONO})
        })
      }
      under('acc', ['dense', 'shuffled', 'CNN', 'shuffled'])
      under('small', ['CNN', 'dense', 'CNN¹ᴰ', 'dense¹ᴰ'])
      under('ledger', ['224² RGB', '16² dense', 'conv 1'])
      under('inv', ['conv 1', 'pool 1', 'conv 2', 'pool 2', 'scores'])
      under('eqv', ['conv 1', 'pool 1', 'conv 2', 'pool 2'])
      under('archp', ['AlexNet', 'VGG-19', 'ours'])
      for (const [id, name] of [['lad0', 'x'], ['lad1', 'H₁'], ['lad2', 'H₂'], ['lad3', 'H₃ s=2'], ['lad4', 'H₄']]) {
        if (!shown(id)) continue
        const e = b.blocks.get(id)!
        const [x, y] = proj([e.spec.at[0] - e.spec.size[0] / 2 - .3, .1, e.spec.at[2]])
        chip(x, y, name, {align: 'right'})
      }
    }
    c.restore()
    // ------------------------------------------------------------ locator
    const key = mode + [...focus].join() + b.blocks.size
    if (key !== lastMini) {
      lastMini = key
      const g = mini.getContext('2d')!, W = mini.width, H = mini.height
      g.clearRect(0, 0, W, H)
      const k = Math.min(W / 62, H / 40), ox = W / 2 - 1 * k, oz = H / 2 + 1 * k
      for (const {spec, mesh} of b.blocks.values()) {
        const on = overview || focus.has(spec.id)
        g.fillStyle = on && !overview ? moss : ink; g.globalAlpha = on ? .8 : .18
        const p = mesh.position
        g.fillRect(ox + (spec.at[0] + p.x - spec.size[0] / 2) * k, oz + (spec.at[2] + p.z - spec.size[1] / 2) * k, Math.max(1.5, spec.size[0] * k), Math.max(1.5, spec.size[1] * k))
      }
      g.globalAlpha = 1
    }
  }
  return {recolor() { for (const e of b.blocks.values()) b.colorize(e); b.stale = true }}
}
