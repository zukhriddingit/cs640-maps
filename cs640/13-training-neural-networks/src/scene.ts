import * as T from 'three'
import {cell, type World, type Block, type Detail} from '../../../engine/index.ts'
import {paper, type Mode} from '../../../engine/appearance.ts'
import {Layer, Terrain, v3, type Hover} from './layer.ts'
import {optimize, linTerm, gaborTerm, lossAt, meanLoss, gaborF, popLoss, mse, mu, normal, sig, softmax, fmt,
  mlpInit, mlpLogit, mlpLoss, trainer, trainStep, deepGrads, OPT_NAME, OPTS, type Opt, type Problem, type Run, type Trainer} from './model.ts'
import LR from '../data/lr.json'
import GB from '../data/gabor.json'
import BERN from '../data/bern.json'
import MLP from '../data/mlp.json'

export const FAM = '#A8791C', VERM = '#E2452B'
export const UDL5 = 'UDL Ch. 5', UDL6 = 'UDL Ch. 6'
export const lin: Problem = {x: LR.x, y: LR.y, term: linTerm}
export const gab: Problem = {x: GB.x, y: GB.y, term: gaborTerm}
export {LR, GB, BERN, MLP}

const HUES: Record<Mode, Record<string, string>> = {
  light: {fam: FAM, verm: VERM, forest: '#3F7D4E', cobalt: '#1F4FD8', plum: '#7A3E6E', grey: '#8D887F'},
  night: {fam: '#D9A441', verm: '#FF6B4F', forest: '#86C595', cobalt: '#86A6FF', plum: '#C98BBD', grey: '#8D887F'}
}
export function hue(mode: Mode, k: string) {return HUES[mode][k] ?? (paper[mode] as Record<string, string>)[k]}
export function optStyle(o: Opt, mode: Mode) {
  const c: string = ({gd: paper[mode].ink, sgd: hue(mode, 'grey'), momentum: hue(mode, 'forest'), nesterov: hue(mode, 'forest'),
    rmsprop: hue(mode, 'cobalt'), adam: hue(mode, 'cobalt'), sign: hue(mode, 'plum'), line: hue(mode, 'plum')} as Record<Opt, string>)[o]
  return {color: c, dash: o === 'nesterov' || o === 'rmsprop' || o === 'line' ? .55 : 0}
}

// ------------------------------------------------------------------ layout (world units, y up, +z toward the viewer)
export const L = {
  board: {c: [-46, 11] as [number, number], w: 20, d: 12},
  bench: {lik: [-24.5, 8.4] as [number, number]},
  bowl: {c: [-45, -14] as [number, number], s: [20, 20] as [number, number], a: [-1.0, 1.9] as [number, number], b: [-0.7, 2.2] as [number, number]},
  gab: {c: [2, -17] as [number, number], s: [44, 34] as [number, number]},
  gboard: {c: [4, 11] as [number, number], w: 24, d: 10},
  grid: {c: [34, 11] as [number, number], s: 13},
}
export const TOP = .3
export const bx = (x: number) => -55 + x * 9
export const bz = (y: number) => 16.2 - (y + .25) / 2.5 * 10.4
export const gbx = (x: number) => 4 + x * .73
export const gbz = (y: number) => 11 - y * 3.4
export const bernX = (x: number) => -23 + x * 1.75
export const bernZ = (lam: number) => 16.4 - lam * 3.6
export const LOSS_H = 14
/** Loss-curve board: sample k (every 5 epochs) across, BCE toward the back. */
export const cx = (k: number) => 43.4 + Math.min(1, k * 5 / 1500) * 8.4, cz = (v: number) => 16.3 - Math.min(1.25, v) / 1.25 * 10.4 // world units per unit of squared-error loss in zone 1
export const DENS_H = 1.6 // world units per unit of density

export type State = {
  t0: number, t1: number, bells: 0 | 1 | 2, test: boolean, family: boolean, truth: boolean, resid: boolean, decomp: boolean,
  rows: number, soft: [number, number, number], softY: number, bern: [number, number],
  bStart: [number, number], bSet: Opt[], bT: number, bSteps: number, bA: Record<Opt, number>, bBatch: number, beta: number,
  gStart: [number, number], gSet: Opt[], gT: number, gSteps: number, gA: Record<Opt, number>, gBatch: number, gSeed: number,
  walkers: boolean, walkT: number, decay: boolean, marks: 0 | 1 | 2, grad: boolean, graphI: number, graphBack: boolean,
  H: number, lam: number, mlr: number, mbatch: number, mopt: 'adam' | 'sgd' | 'momentum', epochs: number, val: boolean,
  act: 'sigmoid' | 'relu', depth: number, adamRow: boolean, slice: boolean
}
export const BOWL_RACE: Opt[] = ['gd', 'momentum', 'sign', 'adam']
export const GAB_RACE: Opt[] = ['gd', 'sgd', 'momentum', 'adam']
export function initial(): State {
  return {
    t0: LR.hhat[0], t1: LR.hhat[1], bells: 0, test: false, family: false, truth: false, resid: true, decomp: false,
    rows: 12, soft: [2, .5, -1], softY: 0, bern: [BERN.fit[0], BERN.fit[1]],
    bStart: [LR.start[0], LR.start[1]], bSet: ['gd'], bT: 10, bSteps: 200,
    bA: {gd: .5, sgd: .3, momentum: .8, nesterov: .8, rmsprop: .05, adam: .05, sign: .05, line: 4}, bBatch: 3, beta: .9,
    gStart: [GB.start[0], GB.start[1]], gSet: ['gd'], gT: 400, gSteps: 600,
    gA: {gd: 3, sgd: 2, momentum: 2, nesterov: 2, rmsprop: .1, adam: .3, sign: .3, line: 6}, gBatch: 4, gSeed: 1,
    walkers: false, walkT: 600, decay: false, marks: 1, grad: false, graphI: 9, graphBack: false,
    H: 16, lam: 0, mlr: .01, mbatch: 40, mopt: 'adam', epochs: 600, val: false,
    act: 'sigmoid', depth: 10, adamRow: false, slice: false
  }
}

// ------------------------------------------------------------------ the scene
export class Scene {
  layer: Layer
  bowl: Terrain
  gabor: Terrain
  bowlRuns = new Map<Opt, Run>()
  gabRuns = new Map<Opt, Run>()
  walk: Float64Array[] = []
  walkWon = 0
  T?: Trainer
  curves: {train: number[], val: number[]} = {train: [], val: []}
  deep = {sigmoid: {norms: [] as number[], adam: [] as number[]}, relu: {norms: [] as number[], adam: [] as number[]}}
  mode: Mode = 'light'
  gridBox = {x0: -2, x1: 2, y0: -2, y1: 2}
  keys: Record<string, string> = {}
  constructor(public world: World, public s: State, public refresh: () => void, public onStart: (which: 'bowl' | 'gab', p: [number, number]) => void) {
    this.layer = new Layer(world)
    this.bowl = new Terrain({id: 'bowl-terrain', owner: 'bowl-base', center: L.bowl.c, size: L.bowl.s, dom: {a: L.bowl.a, b: L.bowl.b},
      nx: 90, nz: 90, loss: (a, b) => lossAt(lin, a, b), base: .3, scale: 1.05, step: .1, cap: 6.4})
    this.gabor = new Terrain({id: 'gab-terrain', owner: 'gab-base', center: L.gab.c, size: L.gab.s,
      dom: {a: GB.dom.p0 as [number, number], b: GB.dom.p1 as [number, number]}, nx: 150, nz: 125,
      loss: (a, b) => lossAt(gab, a, b), base: .45, scale: 19, step: .02, cap: .85})
    const xs = [...MLP.x, ...MLP.vx].map(p => p[0]), ys = [...MLP.x, ...MLP.vx].map(p => p[1])
    const pad = .25
    this.gridBox = {x0: Math.min(...xs) - pad, x1: Math.max(...xs) + pad, y0: Math.min(...ys) - pad, y1: Math.max(...ys) + pad}
    const sq = Math.max(this.gridBox.x1 - this.gridBox.x0, this.gridBox.y1 - this.gridBox.y0)
    const cx = (this.gridBox.x0 + this.gridBox.x1) / 2, cy = (this.gridBox.y0 + this.gridBox.y1) / 2
    this.gridBox = {x0: cx - sq / 2, x1: cx + sq / 2, y0: cy - sq / 2, y1: cy + sq / 2}
    this.statics()
  }
  // ---------------------------------------------------------------- helpers
  block(b: Omit<Block, 'color'> & {color?: string}) {
    const full = {color: FAM, ...b} as Block
    const key = JSON.stringify([full.at, full.size, full.cols, full.thickness, full.plane, Array.from(full.values),
      full.height ? Array.from(full.values, (v, i) => full.height!(i, v)) : 0, full.tint ? Array.from(full.values, (v, i) => full.tint!(i, v)) : 0, full.label, full.quantity, full.max])
    full.version = this.keys[b.id] === key ? (this.world as unknown as {blocks: Map<string, {spec: Block}>}).blocks.get(b.id)?.spec.version : {}
    this.keys[b.id] = key
    this.world.block(full)
  }
  slab(id: string, label: string, at: [number, number, number], size: [number, number], thick: number, detail: Detail, source?: string, plane?: 'xy', priority = 0) {
    this.block({id, label, quantity: 'rest', at, size, cols: 1, values: [0], thickness: thick, detail: () => detail, source, plane, priority, caption: () => ''})
  }
  /** A row of bars; heights are world units. Capped bars are white with a hairline top in the hue, so no large solid mass. */
  bars(id: string, label: string, at: [number, number, number], size: [number, number], heights: number[], color: string,
    detail: (i: number) => Detail, caption?: (i: number) => string, source?: string, cols?: number, capped = false) {
    const tint = capped ? paper[this.mode].rest : color
    const spec = {id, label, quantity: 'custom' as const, at, size, cols: cols ?? heights.length, values: heights.map(() => 1), max: 1,
      height: (i: number) => Math.max(.04, heights[i]), tint: () => tint, detail, caption: caption ? (i: number) => caption(i) : () => '', source, gap: .22, color: FAM}
    this.block(spec)
    const old = this.capCount[id] ?? 0
    if (capped) heights.forEach((_, i) => {
      const {pos, size: sz} = cell(spec as Block, i), top = pos.y + sz.y / 2 + .012, hx = sz.x / 2, hz = sz.z / 2
      this.layer.line(id + '-cap' + i, id, [v3(pos.x - hx, top, pos.z + hz), v3(pos.x + hx, top, pos.z + hz), v3(pos.x + hx, top, pos.z - hz), v3(pos.x - hx, top, pos.z - hz), v3(pos.x - hx, top, pos.z + hz)], {color, width: 3.2})
      this.layer.show(id + '-cap' + i, true)
    })
    for (let i = capped ? heights.length : 0; i < old; i++) this.layer.show(id + '-cap' + i, false)
    this.capCount[id] = Math.max(old, capped ? heights.length : 0)
  }
  capCount: Record<string, number> = {}
  // ---------------------------------------------------------------- things that never change shape
  statics() {
    const W = this.world, s = this.s
    // zone 1 board
    this.slab('lr-board', 'Training data · 12 points', [L.board.c[0], TOP / 2, L.board.c[1]], [L.board.w, L.board.d], TOP,
      {name: 'Data board', value: '12 training + 12 test points', how: 'Inputs x across, outputs y toward the back. True mean 0.35 + 0.75x + 0.2 sin 4x with noise growing in x.'}, 'Slides 4–9', undefined, 2)
    // terrains
    this.slab('bowl-base', 'J(θ) · linear regression', [L.bowl.c[0], .15, L.bowl.c[1]], L.bowl.s, .3,
      {name: 'Loss surface J(θ)', value: 'convex bowl', how: 'Every point is one line θ0 + θ1 x; height is J(θ) = 1/(2m) Σ (θᵀx − y)² on the 12 training points.'}, 'Slides 28–31 · UDL §6.1.1', undefined, 3)
    this.slab('gab-base', 'L[φ] · Gabor model', [L.gab.c[0], .2, L.gab.c[1]], L.gab.s, .4,
      {name: 'Loss surface L[φ]', value: 'non-convex', how: 'Every point is one Gabor curve sin(z)·exp(−z²/32), z = φ0 + 0.06 φ1 x; height is the mean squared error on 28 points.'}, 'UDL §6.1.2', undefined, 4)
    const bowlTop = this.bowl.heightOf(6.4)
    this.block({id: 'bowl-axis', label: 'J axis', quantity: 'rest', at: [L.bowl.c[0] - L.bowl.s[0] / 2 - .5, 0, L.bowl.c[1] + L.bowl.s[1] / 2], size: [.22, .22], cols: 1, values: [0],
      height: () => bowlTop, detail: () => ({name: 'Height', value: 'J(θ)', how: '1.05 world units per unit of J'}), caption: () => ''})
    const gTop = this.gabor.heightOf(.85)
    this.block({id: 'gab-axis', label: 'L axis', quantity: 'rest', at: [L.gab.c[0] - L.gab.s[0] / 2 - .5, 0, L.gab.c[1] - L.gab.s[1] / 2], size: [.22, .22], cols: 1, values: [0],
      height: () => gTop, detail: () => ({name: 'Height', value: 'L[φ]', how: '19 world units per unit of mean squared error'}), caption: () => ''})
    this.layer.terrain(this.bowl, h => this.hoverTerrain('bowl', h), h => this.clickTerrain('bowl', h))
    this.layer.terrain(this.gabor, h => this.hoverTerrain('gab', h), h => this.clickTerrain('gab', h))
    // zone 4 data board and the computational graph of the Gabor model
    this.slab('gab-board', 'Gabor data · 28 points', [L.gboard.c[0], TOP / 2, L.gboard.c[1]], [L.gboard.w, L.gboard.d], TOP,
      {name: 'Gabor data', value: '28 points', how: 'x uniform in [−15, 15], y = Gabor(φ = 0, 16.6) + noise (sd 0.1), as in UDL Fig. 6.3.'}, 'UDL Fig. 6.3', undefined, 2)
    // zone 2 boards
    this.slab('bern-board', 'Binary labels · 20 points', [-23, TOP / 2, 14.6], [14, 5], TOP,
      {name: 'Binary data', value: '20 points', how: '10 inputs from N(−1, 1) labelled 0 and 10 from N(1, 1) labelled 1 (UDL problem 6.4).'}, 'UDL §5.4 · problem 6.4')
    this.slab('rule', 'Underflow ruler', [-16.4, 4.8, 8.4], [1.4, 9.2], .3,
      {name: 'Float64 ruler', value: '10⁰ … 10⁻³⁴⁰', how: 'Log scale. The smallest normal double is 2.2 × 10⁻³⁰⁸ (slide 17); subnormals reach 4.9 × 10⁻³²⁴; below that the product is exactly 0.'}, 'Slide 17', 'xy')
    // zone 5
    this.slab('mlp-board', 'Loss curves', [47.5, TOP / 2, 11], [10, 12], TOP,
      {name: 'Training and validation loss', value: 'mean BCE per epoch', how: 'Both measured on the same network after every epoch; only the training points enter the gradient.'}, 'Slides 7–9 · UDL §6.5', undefined, 2)
    void W; void s
    this.routeAndMarks()
  }
  routeAndMarks() {
    const pts = [[-46, 21], [-22, 21], [-33, 18], [-33, 0.8], [25, 0.8], [25, 21], [37, 21]]
    this.layer.line('route', 'route', pts.map(([x, z]) => v3(x, .03, z)), {color: hue(this.mode, 'fam'), width: 2.2, dash: .9, opacity: .9})
  }
  // ---------------------------------------------------------------- hover on terrains
  hoverTerrain(which: 'bowl' | 'gab', h: T.Intersection): Hover | undefined {
    const t = which === 'bowl' ? this.bowl : this.gabor
    const [a, b] = t.toParam(h.point)
    if (!t.inside(a, b)) return
    const P = which === 'bowl' ? lin : gab, m = meanLoss(P, a, b)
    const nm = which === 'bowl' ? ['θ0', 'θ1', 'J(θ)'] : ['φ0', 'φ1', 'L[φ]']
    return {title: which === 'bowl' ? 'J(θ) · linear regression' : 'L[φ] · Gabor model', value: fmt(m.loss, 4) + '  at  ' + (which === 'bowl' ? 'θ' : 'φ') + ' = (' + fmt(a, 2) + ', ' + fmt(b, 2) + ')',
      how: 'Gradient (' + fmt(m.g0, 3) + ', ' + fmt(m.g1, 3) + '), |∇| = ' + fmt(Math.hypot(m.g0, m.g1), 3) + '. Click to start the walk here.', source: which === 'bowl' ? 'Slide 30' : 'UDL eq. 6.8–6.9'}
  }
  clickTerrain(which: 'bowl' | 'gab', h: T.Intersection) {
    const t = which === 'bowl' ? this.bowl : this.gabor
    const [a, b] = t.toParam(h.point)
    if (t.inside(a, b)) this.onStart(which, [+a.toFixed(2), +b.toFixed(2)])
  }
  // ---------------------------------------------------------------- appearance
  setMode(m: Mode) {this.mode = m; this.routeAndMarks(); this.all()}
  all() {
    this.zone1(); this.zone2(); this.bowlRace(); this.gabRace(); this.walkers(); this.graph(); this.mlpDraw(); this.deepDraw()
    this.refresh()
  }
  // ================================================================ zone 1: learning
  zone1() {
    const s = this.s, m = this.mode, ink = paper[m].ink, dim = paper[m].dim
    const y0 = TOP + .02
    // clipped to the board: y from −0.25 to 2.25
    const line = (t0: number, t1: number) => {
      let xa = 0, xb = 2
      if (Math.abs(t1) > 1e-9) {
        const lo = (-.25 - t0) / t1, hi = (2.25 - t0) / t1
        xa = Math.max(0, Math.min(lo, hi)); xb = Math.min(2, Math.max(lo, hi))
      } else if (t0 < -.25 || t0 > 2.25) {xa = 0; xb = 0}
      if (xb <= xa) xb = xa + 1e-4
      return [v3(bx(xa), y0, bz(t0 + t1 * xa)), v3(bx(xb), y0, bz(t0 + t1 * xb))]
    }
    this.layer.line('h-line', 'lr-board', line(s.t0, s.t1), {color: ink, width: 2.6})
    // a family of candidate functions (slide 4)
    const fam = [[1.4, -.3], [.1, 1.2], [.9, .2], [-.1, .9], [.6, .55], [1.8, -.6], [.2, .4]]
    fam.forEach(([a, b], i) => this.layer.line('fam' + i, 'lr-board', line(a, b), {color: dim, width: 1, opacity: s.family ? .7 : 0}))
    // the true mean f* (slide 8)
    const truth: T.Vector3[] = []
    for (let i = 0; i <= 60; i++) {const x = i / 30; truth.push(v3(bx(x), y0, bz(mu(x))))}
    this.layer.line('truth', 'lr-board', truth, {color: dim, width: 1.6, dash: .35, opacity: s.truth ? 1 : 0})
    // residuals (slide 5)
    LR.x.forEach((x, i) => this.layer.line('res' + i, 'lr-board', [v3(bx(x), y0, bz(LR.y[i])), v3(bx(x), y0, bz(Math.max(-.25, Math.min(2.25, s.t0 + s.t1 * x))))],
      {color: hue(m, 'verm'), width: 1.6, opacity: s.resid ? 1 : 0}))
    const pts = LR.x.map((x, i) => v3(bx(x), TOP + .22, bz(LR.y[i])))
    this.layer.dots('train', 'lr-board', pts, pts.map(() => ink), .22, i => {
      const x = LR.x[i], y = LR.y[i], h = s.t0 + s.t1 * x
      return {title: 'Training point ' + (i + 1), value: 'x = ' + fmt(x) + ',  y = ' + fmt(y), how: 'Prediction h(x) = ' + fmt(h) + ', residual ' + fmt(h - y) + ', squared error ' + fmt((h - y) ** 2, 4) + '.', source: 'Slide 5'}
    })
    const tp = LR.xt.map((x, i) => v3(bx(x), TOP + .2, bz(LR.yt[i])))
    this.layer.dots('test', 'lr-board', tp, tp.map(() => hue(m, 'grey')), .2, i => {
      const x = LR.xt[i], y = LR.yt[i], h = s.t0 + s.t1 * x
      return {title: 'Test point ' + (i + 1) + ' (not used to fit)', value: 'x = ' + fmt(x) + ',  y = ' + fmt(y), how: 'Squared error of the current line ' + fmt((h - y) ** 2, 4) + '.', source: 'Slide 9'}
    })
    this.layer.show('test', s.test)
    // bells (slides 13, 21–23; UDL Fig. 5.1, 5.4, 5.5)
    LR.x.forEach((x, i) => {
      const m0 = s.t0 + s.t1 * x, sd = this.sigmaAt(x)
      const curve: T.Vector3[] = []
      for (let k = 0; k <= 60; k++) {
        const yy = -.25 + 2.5 * k / 60
        curve.push(v3(bx(x), y0 + normal(yy, m0, sd) * DENS_H, bz(yy)))
      }
      const p = normal(LR.y[i], m0, sd)
      this.layer.line('bell' + i, 'lr-board', curve, {color: ink, width: 1.2, opacity: s.bells ? .62 : 0})
      this.layer.line('stalk' + i, 'lr-board', [v3(bx(x), y0, bz(LR.y[i])), v3(bx(x), y0 + p * DENS_H, bz(LR.y[i]))], {color: hue(m, 'fam'), width: 3.2, opacity: s.bells ? 1 : 0})
    })
    // decomposition (slide 8) and train/test/population bars (slide 9)
    const tr = mse(s.t0, s.t1, LR.x, LR.y), te = mse(s.t0, s.t1, LR.xt, LR.yt), pop = popLoss(s.t0, s.t1)
    const best = mse(LR.fit[0], LR.fit[1], LR.x, LR.y), irr = LR.irreducible
    const terms = [irr, best - irr, tr - best, pop - tr]
    const names = ['L_pop(f*) · irreducible noise', 'L_train(h*_train) − L_pop(f*) · approximation', 'L_train(ĥ) − L_train(h*_train) · optimisation', 'L_pop(ĥ) − L_train(ĥ) · generalisation gap']
    let base = 0
    terms.forEach((v, i) => {
      const lo = Math.min(base, base + v), hgt = Math.abs(v) * LOSS_H
      const color = i === 0 ? hue(m, 'grey') : hue(m, 'verm')
      this.bars('dec' + i, ['Noise', 'Approx.', 'Optim.', 'Gap'][i], [-54.4 + i * 2.5, lo * LOSS_H, 1.9], [1.7, 1.7], [hgt], color,
        () => ({name: names[i], value: fmt(v, 4), how: i === 0 ? 'E[σ(x)²] for the true noise σ(x) = 0.05 + 0.12x. No model can remove it.' : i === 1 ? 'Best line on the training data versus the noise floor. Negative would mean the best line fits the noise itself.' : i === 2 ? 'Current line versus the least-squares line on the same training data: what more descent would remove.' : 'Population loss minus training loss of the current line: the price of judging on data you fitted.'}), undefined, 'Slide 8', 1, true)
      base += v
    })
    this.bars('dec4', 'L_pop(ĥ)', [-54.4 + 4 * 2.5, 0, 1.9], [1.7, 1.7], [pop * LOSS_H], paper[m].ink, () => ({name: 'L_pop(ĥ), the sum', value: fmt(pop, 4), how: 'Expected squared error of the current line on new data (exact integral over x ∈ [0, 2] and the noise).'}), undefined, 'Slide 8', 1, true)
    this.bars('tt', 'Train · test · population', [-39.5, 0, 1.9], [5.2, 1.7], [tr * LOSS_H, te * LOSS_H, pop * LOSS_H], hue(m, 'verm'),
      i => ({name: ['L_train', 'L_test (12 held-out points)', 'L_pop (all future data)'][i], value: fmt([tr, te, pop][i], 4), how: i === 0 ? 'Mean squared error on the 12 points the line was fitted to (slide 5).' : i === 1 ? 'Mean squared error on 12 fresh points from the same source.' : 'Exact expectation over the data distribution.'}),
      undefined, 'Slide 9', 3, true)
  }
  sigmaAt(x: number) {
    if (this.s.bells === 2) return Math.exp(LR.het[2] + LR.het[3] * x)
    return LR.sigma
  }
  // ================================================================ zone 2: likelihood
  zone2() {
    const s = this.s, m = this.mode, ink = paper[m].ink
    const het = s.bells === 2
    const mean = (x: number) => het ? LR.het[0] + LR.het[1] * x : s.t0 + s.t1 * x
    const p = LR.x.map((x, i) => normal(LR.y[i], mean(x), this.sigmaAt(x)))
    this.bars('lik', 'Likelihood of each point', [L.bench.lik[0], 0, L.bench.lik[1]], [11, 1.1], p.map(v => v * DENS_H), hue(m, 'fam'),
      i => ({name: 'P(y⁽' + (i + 1) + '⁾ | θ, σ)', value: fmt(p[i], 4), how: 'Normal density N(y; h(x), σ²) at the observed y, with h(x) = ' + fmt(mean(LR.x[i])) + ', σ = ' + fmt(this.sigmaAt(LR.x[i])) + '. −log P = ' + fmt(-Math.log(p[i]), 3) + '. A density can exceed 1.'}),
      i => fmt(p[i], 2), 'Slides 15–23', 12)
    // underflow ruler (slide 17)
    const n = s.rows, exp = -n * Math.log10(2)
    let prod = 1
    for (let i = 0; i < Math.min(n, 1100); i++) prod *= .5
    const zero = prod === 0
    const ry = (e: number) => .2 + 9.2 * (1 - Math.min(340, -e) / 340)
    const yMark = zero ? .25 : ry(exp)
    this.layer.line('rule-mark', 'rule', [v3(-17.3, yMark, 8.62), v3(-15.5, yMark, 8.62)], {color: zero ? hue(m, 'verm') : hue(m, 'fam'), width: 3.5, depth: false, order: 12})
    for (const e of [0, -50, -100, -150, -200, -250, -300]) this.layer.line('rule-t' + e, 'rule', [v3(-17.1, ry(e), 8.58), v3(-16.6, ry(e), 8.58)], {color: ink, width: 1, opacity: .7, order: 11})
    this.layer.line('rule-fill', 'rule', [v3(-16.4, ry(0), 8.6), v3(-16.4, yMark, 8.6)], {color: zero ? hue(m, 'verm') : hue(m, 'fam'), width: 5, order: 11})
    this.layer.line('rule-floor', 'rule', [v3(-17.2, ry(-308), 8.6), v3(-15.6, ry(-308), 8.6)], {color: ink, width: 1.2, dash: .12, depth: false, order: 11})
    void prod
    // Bernoulli (UDL §5.4)
    const [b0, b1] = s.bern
    const curve: T.Vector3[] = []
    for (let k = 0; k <= 80; k++) {const x = -3.6 + 7.2 * k / 80; curve.push(v3(bernX(x), TOP + .02, bernZ(sig(b0 + b1 * x))))}
    this.layer.line('sigmoid', 'bern-board', curve, {color: ink, width: 2.4})
    const bp = BERN.x.map((x, i) => v3(bernX(x), TOP + .18, bernZ(BERN.y[i])))
    this.layer.dots('bern-pts', 'bern-board', bp, BERN.y.map(y => y ? ink : paper[m].rest), .18, i => {
      const lam = sig(b0 + b1 * BERN.x[i]), y = BERN.y[i], pr = y ? lam : 1 - lam
      return {title: 'Labelled point ' + (i + 1), value: 'x = ' + fmt(BERN.x[i]) + ', y = ' + y, how: 'λ = sig(φ0 + φ1 x) = ' + fmt(lam) + '. P(y | x) = ' + (y ? 'λ' : '1 − λ') + ' = ' + fmt(pr) + ', so this point adds −log ' + fmt(pr) + ' = ' + fmt(-Math.log(pr)) + ' to the binary cross-entropy.', source: 'UDL eq. 5.17–5.20'}
    })
    BERN.x.forEach((x, i) => {
      const lam = sig(b0 + b1 * x), pr = BERN.y[i] ? lam : 1 - lam
      this.layer.line('bstalk' + i, 'bern-board', [v3(bernX(x), TOP + .02, bernZ(BERN.y[i])), v3(bernX(x), TOP + .02 + pr * 2.2, bernZ(BERN.y[i]))], {color: hue(m, 'fam'), width: 2.6})
    })
    // softmax (UDL §5.5)
    const pz = softmax(s.soft)
    this.block({id: 'soft-z', label: 'Scores z', quantity: 'signed', max: 4, at: [-11.6, 0, 14.6], size: [3.6, 1], cols: 3, values: s.soft,
      height: (_, v) => .15 + Math.abs(v) * .7, color: FAM, gap: .25, caption: (_, v) => fmt(v, 1),
      detail: i => ({name: 'z' + (i + 1), value: fmt(s.soft[i], 2), how: 'A raw network output: any real number. Blue negative, red positive.'}), source: 'UDL §5.5'})
    this.bars('soft-p', 'softmax(z)', [-11.6, 0, 16.6], [3.6, 1], pz.map(v => v * 2.4), hue(m, 'fam'),
      i => ({name: 'P(y = ' + (i + 1) + ')', value: fmt(pz[i], 4), how: 'exp(z' + (i + 1) + ') / Σ exp(z). ' + (i === s.softY ? 'This is the true class: its loss is −log ' + fmt(pz[i]) + ' = ' + fmt(-Math.log(pz[i])) + '.' : '')}),
      i => fmt(pz[i], 2), 'UDL eq. 5.22–5.24', 3, true)
  }
  // ================================================================ zone 3 and 4: runs on the terrains
  spec(which: 'bowl' | 'gab', o: Opt) {
    const s = this.s, bowl = which === 'bowl'
    const batch = o === 'gd' || o === 'line' ? 99 : bowl ? (o === 'sgd' ? s.bBatch : 99) : s.gBatch
    return {opt: o, alpha: (bowl ? s.bA : s.gA)[o], batch, start: bowl ? s.bStart : s.gStart, steps: bowl ? s.bSteps : s.gSteps,
      seed: bowl ? 1 : s.gSeed, beta: s.beta, decay: !bowl && s.decay ? .5 : 1, every: !bowl && s.decay ? 15 : 0}
  }
  bowlRace() {
    const s = this.s
    this.bowlRuns.clear()
    for (const o of s.bSet) this.bowlRuns.set(o, optimize(lin, this.spec('bowl', o)))
    this.drawRuns('bowl', this.bowl, this.bowlRuns, s.bT)
    // current θ marker and gradient arrow
    const m = this.mode
    const pin = (id: string, a: number, b: number, color: string) => {
      if (!this.bowl.inside(a, b)) {this.layer.show(id, false); return}
      const top = this.bowl.at(a, b, .05)
      const ring: T.Vector3[] = []
      for (let k = 0; k <= 40; k++) {const t = k / 40 * Math.PI * 2; ring.push(this.bowl.at(a + .07 * Math.cos(t), b + .07 * Math.sin(t), .05))}
      this.layer.line(id, 'bowl-base', ring, {color, width: 2.4})
      this.layer.line(id + '-pin', 'bowl-base', [top, top.clone().add(v3(0, 1.6, 0))], {color, width: 1.4})
      this.layer.show(id, true); this.layer.show(id + '-pin', true)
    }
    pin('theta-mark', s.t0, s.t1, paper[m].ink)
    const g = meanLoss(lin, s.t0, s.t1)
    if (s.grad && this.bowl.inside(s.t0, s.t1)) {
      const a = this.bowl.at(s.t0, s.t1, .12), len = Math.hypot(g.g0, g.g1) || 1, k = Math.min(.5, .25 * len) / len
      const b = this.bowl.at(s.t0 - g.g0 * k * 1.0, s.t1 - g.g1 * k * 1.0, .12)
      this.layer.line('grad-arrow', 'bowl-base', [a, b], {color: hue(m, 'verm'), width: 3.2, depth: false, order: 12})
      const dir = b.clone().sub(a).normalize(), side = new T.Vector3(-dir.z, 0, dir.x).multiplyScalar(.35)
      this.layer.line('grad-head', 'bowl-base', [b.clone().addScaledVector(dir, -.6).add(side), b, b.clone().addScaledVector(dir, -.6).sub(side)], {color: hue(m, 'verm'), width: 3.2, depth: false, order: 12})
      this.layer.show('grad-arrow', true); this.layer.show('grad-head', true)
    } else {this.layer.show('grad-arrow', false); this.layer.show('grad-head', false)}
    // the least-squares minimum
    const f = this.bowl.at(LR.fit[0], LR.fit[1], .04), ring: T.Vector3[] = []
    for (let k = 0; k <= 32; k++) {const t = k / 32 * Math.PI * 2; ring.push(f.clone().add(v3(.32 * Math.cos(t), 0, .32 * Math.sin(t))))}
    this.layer.line('bowl-min', 'bowl-base', ring, {color: paper[m].ink, width: 1.6})
  }
  gabRace() {
    const s = this.s
    this.gabRuns.clear()
    for (const o of s.gSet) this.gabRuns.set(o, optimize(gab, this.spec('gab', o)))
    this.drawRuns('gab', this.gabor, this.gabRuns, s.gT)
    this.marks()
    this.gabCurve()
  }
  /** Draw each run up to step t, draped on the surface, with a head ball. */
  drawRuns(which: 'bowl' | 'gab', t: Terrain, runs: Map<Opt, Run>, upto: number) {
    const owner = which === 'bowl' ? 'bowl-base' : 'gab-base', P = which === 'bowl' ? lin : gab
    for (const o of OPTS) {
      const id = which + '-trail-' + o
      const r = runs.get(o)
      if (!r) {this.layer.show(id, false); this.layer.show(id + '-head', false); this.layer.show(id + '-out', false); continue}
      const n = Math.min(upto, r.n)
      const pts: T.Vector3[] = []
      let out = -1
      for (let k = 0; k <= n; k++) {
        const a = r.path[2 * k], b = r.path[2 * k + 1]
        if (!t.inside(a, b)) {out = k; break}
        if (k) {
          const a0 = r.path[2 * k - 2], b0 = r.path[2 * k - 1]
          const seg = Math.min(8, Math.max(1, Math.ceil(Math.hypot((a - a0) / (t.s.dom.a[1] - t.s.dom.a[0]), (b - b0) / (t.s.dom.b[1] - t.s.dom.b[0])) * 120)))
          for (let j = 1; j < seg; j++) pts.push(t.at(a0 + (a - a0) * j / seg, b0 + (b - b0) * j / seg, .1))
        }
        pts.push(t.at(a, b, .1))
      }
      const st = optStyle(o, this.mode)
      if (pts.length > 1) {this.layer.line(id, owner, pts, {color: st.color, width: o === 'sgd' ? 1.8 : 2.6, dash: st.dash}); this.layer.show(id, true)}
      else this.layer.show(id, false)
      const last = pts[pts.length - 1] ?? t.at(r.path[0], r.path[1], .1)
      this.layer.dots(id + '-head', owner, [last.clone().add(v3(0, .25, 0))], [st.color], which === 'bowl' ? .26 : .42, () => {
        const k = out >= 0 ? out - 1 : n
        const a = r.path[2 * k], b = r.path[2 * k + 1]
        return {title: OPT_NAME[o] + ' · step ' + k, value: (which === 'bowl' ? 'J' : 'L') + ' = ' + fmt(lossAt(P, a, b), 4), how: 'Parameters (' + fmt(a, 3) + ', ' + fmt(b, 3) + '). α = ' + this.spec(which, o).alpha + (o === 'gd' ? ', full batch.' : ', batch ' + Math.min(P.x.length, this.spec(which, o).batch) + '.') + (r.diverged ? ' This run diverged.' : '')}
      })
      this.layer.show(id + '-head', true)
      this.layer.show(id + '-out', out >= 0)
      if (out >= 0) {
        const edge = pts[pts.length - 1]
        if (edge) this.layer.line(id + '-out', owner, [edge, edge.clone().add(v3(0, 2.2, 0))], {color: hue(this.mode, 'verm'), width: 2.4})
      }
    }
    // start pin
    const st = which === 'bowl' ? this.s.bStart : this.s.gStart
    const p = t.at(st[0], st[1], .05)
    this.layer.line(which + '-start', owner, [p, p.clone().add(v3(0, which === 'bowl' ? 1.2 : 2, 0))], {color: paper[this.mode].ink, width: 1.4})
  }
  /** Minima rings and saddle crosses from the sim (UDL §6.1.3). */
  marks() {
    const m = this.mode, ink = paper[m].ink
    const show = this.s.marks
    const g = this.gabor, ka = (g.s.dom.a[1] - g.s.dom.a[0]) / g.s.size[0], kb = (g.s.dom.b[1] - g.s.dom.b[0]) / g.s.size[1]
    const drape = (a: number, b: number, dx: number, dz: number) => g.at(a + dx * ka, b - dz * kb, .14)
    GB.mins.forEach((q, i) => {
      const [a, b] = q.at, r = i === 0 ? .9 : .6
      const ring: T.Vector3[] = []
      for (let k = 0; k <= 36; k++) {const t = k / 36 * Math.PI * 2; ring.push(drape(a, b, r * Math.cos(t), r * Math.sin(t)))}
      this.layer.line('min' + i, 'gab-base', ring, {color: ink, width: i === 0 ? 2.6 : 1.5, opacity: show ? (i === 0 || q.loss < .2 || i === GB.mins.length - 2 ? 1 : .55) : 0})
    })
    GB.saddles.slice(0, 8).forEach((q, i) => {
      const [a, b] = q.at, seg = (sx: number, sz: number) => Array.from({length: 9}, (_, k) => drape(a, b, sx * (k / 4 - 1) * .6, sz * (k / 4 - 1) * .6))
      this.layer.line('sad' + i + 'a', 'gab-base', seg(1, 1), {color: hue(m, 'verm'), width: 2.2, opacity: show === 2 ? 1 : 0})
      this.layer.line('sad' + i + 'b', 'gab-base', seg(1, -1), {color: hue(m, 'verm'), width: 2.2, opacity: show === 2 ? 1 : 0})
    })
  }
  /** The Gabor board shows the curve of the lead run's current parameters (UDL Fig. 6.4b–f). */
  gabParams(): [number, number] {
    const s = this.s, o: Opt = s.gSet.includes('adam') ? 'adam' : s.gSet[s.gSet.length - 1], r = this.gabRuns.get(o)
    if (!r) return s.gStart
    const k = Math.min(s.gT, r.n)
    return [r.path[2 * k], r.path[2 * k + 1]]
  }
  gabCurve() {
    const m = this.mode, ink = paper[m].ink
    const [a, b] = this.gabParams()
    const pts: T.Vector3[] = [], tru: T.Vector3[] = []
    for (let k = 0; k <= 160; k++) {
      const x = -15 + 30 * k / 160
      pts.push(v3(gbx(x), TOP + .02, gbz(Math.max(-1.35, Math.min(1.35, gaborF(a, b, x))))))
      tru.push(v3(gbx(x), TOP + .02, gbz(gaborF(GB.mins[0].at[0], GB.mins[0].at[1], x))))
    }
    this.layer.line('gab-curve', 'gab-board', pts, {color: ink, width: 2.4})
    this.layer.line('gab-best', 'gab-board', tru, {color: hue(m, 'grey'), width: 1.2, dash: .3, opacity: .8})
    const dots = GB.x.map((x, i) => v3(gbx(x), TOP + .2, gbz(GB.y[i])))
    this.layer.dots('gab-pts', 'gab-board', dots, dots.map(() => ink), .2, i => {
      const f = gaborF(a, b, GB.x[i])
      return {title: 'Gabor data point ' + (i + 1), value: 'x = ' + fmt(GB.x[i], 2) + ', y = ' + fmt(GB.y[i]), how: 'Current model f = ' + fmt(f) + ', squared error ' + fmt((f - GB.y[i]) ** 2, 4) + '.', source: 'UDL Fig. 6.3'}
    })
    GB.x.forEach((x, i) => this.layer.line('gres' + i, 'gab-board', [v3(gbx(x), TOP + .02, gbz(GB.y[i])), v3(gbx(x), TOP + .02, gbz(Math.max(-1.35, Math.min(1.35, gaborF(a, b, x)))))], {color: hue(m, 'verm'), width: 1.3}))
  }
  // ================================================================ SGD walkers (UDL §6.2, Fig. 6.5b)
  walkersRun() {
    const s = this.s
    this.walk = []
    this.walkWon = 0
    for (let k = 0; k < 256; k++) {
      const r = optimize(gab, {opt: 'sgd', alpha: s.gA.sgd, batch: s.gBatch, start: s.gStart, steps: 600, seed: k + 1, decay: s.decay ? .5 : 1, every: s.decay ? 15 : 0})
      this.walk.push(r.path.slice(0, 2 * (r.n + 1)))
      const n = r.n, a = r.path[2 * n], b = r.path[2 * n + 1]
      if (Math.hypot(a - GB.mins[0].at[0], b - GB.mins[0].at[1]) < 1) this.walkWon++
    }
  }
  walkers() {
    const s = this.s
    if (!s.walkers) {this.layer.show('walkers', false); return}
    if (!this.walk.length) this.walkersRun()
    const pos: T.Vector3[] = [], col: string[] = []
    const ink = paper[this.mode].ink
    this.walk.forEach(p => {
      const n = p.length / 2 - 1, k = Math.min(s.walkT, n)
      let a = p[2 * k], b = p[2 * k + 1]
      a = Math.max(GB.dom.p0[0], Math.min(GB.dom.p0[1], a)); b = Math.max(GB.dom.p1[0], Math.min(GB.dom.p1[1], b))
      pos.push(this.gabor.at(a, b, .45))
      const done = Math.hypot(p[2 * n] - GB.mins[0].at[0], p[2 * n + 1] - GB.mins[0].at[1]) < 1
      col.push(done ? hue(this.mode, 'fam') : ink)
    })
    this.layer.dots('walkers', 'gab-base', pos, col, .42, i => {
      const p = this.walk[i], n = p.length / 2 - 1, k = Math.min(s.walkT, n)
      return {title: 'SGD walker ' + (i + 1) + ' · step ' + k, value: 'L = ' + fmt(lossAt(gab, p[2 * k], p[2 * k + 1]), 4), how: 'Same start, same α and batch size as every other walker; only the order of its batches differs (seed ' + (i + 1) + ').', source: 'UDL §6.2'}
    })
    this.layer.show('walkers', true)
  }
  // ================================================================ the Gabor model as a computational graph (lecture 12 recap; UDL problem 6.3)
  graph() {
    const s = this.s, m = this.mode
    const [a, b] = this.gabParams()
    const i = Math.max(0, Math.min(27, s.graphI)), x = GB.x[i], y = GB.y[i]
    const z = a + .06 * b * x, e = Math.exp(-z * z / 32), f = Math.sin(z) * e, l = (f - y) ** 2
    const dl = 2 * (f - y), df = e * (Math.cos(z) - z * Math.sin(z) / 16), d0 = dl * df, d1 = dl * df * .06 * x
    const zl = 2.4
    const nodes: [string, string, number, string, string, string][] = [
      ['g-phi', 'φ = (φ0, φ1)', -7, fmt(a, 2) + ', ' + fmt(b, 2), '∂ℓ/∂φ = (' + fmt(d0, 3) + ', ' + fmt(d1, 3) + ')', 'The two parameters: a point on the landscape. Backward: ∂ℓ/∂φ0 = ∂ℓ/∂z · 1 = ' + fmt(d0, 4) + ', ∂ℓ/∂φ1 = ∂ℓ/∂z · 0.06x = ' + fmt(d1, 4) + '.'],
      ['g-z', 'z = φ0 + 0.06 φ1 x', -1.5, fmt(z, 3), '∂ℓ/∂z = ' + fmt(d0, 3), 'Linear in the parameters, x = ' + fmt(x, 2) + '. Backward: ∂ℓ/∂z = ∂ℓ/∂f · ∂f/∂z = ' + fmt(dl, 3) + ' × ' + fmt(df, 3) + '.'],
      ['g-f', 'f = sin z · e^(−z²/32)', 4, fmt(f, 3), '∂f/∂z = ' + fmt(df, 3), 'The Gabor nonlinearity. Its local derivative is e^(−z²/32)(cos z − z sin z / 16) = ' + fmt(df, 4) + '.'],
      ['g-l', 'ℓ = (f − y)²', 9.5, fmt(l, 4), '∂ℓ/∂f = ' + fmt(dl, 3), 'Squared error against y = ' + fmt(y, 3) + '. Backward starts here: ∂ℓ/∂f = 2(f − y).'],
      ['g-L', 'L = mean of 28 ℓ', 15, fmt(lossAt(gab, a, b), 4), '∇L = mean of 28 ∂ℓ/∂φ', 'The height of the landscape at φ. Its gradient is the average of the 28 per-point gradients (UDL eq. 6.6).']]
    nodes.forEach(([id, label, xx, val, back, how]) => {
      this.block({id, label, quantity: 'rest', at: [xx, 0, zl], size: [1.6, 1.6], cols: 1, values: [0], height: () => 1.6, color: FAM,
        caption: () => s.graphBack ? back.split(' = ')[1] ?? '' : val, priority: 3,
        detail: () => ({name: label, value: s.graphBack ? back : val, how: how + ' Point ' + (i + 1) + ' of 28.', inputs: [], source: 'UDL problem 6.3 · lecture 12 recap'}), source: 'Lecture 12 recap · UDL problem 6.3'})
    })
    for (let k = 0; k < nodes.length - 1; k++) {
      const [f0, t0] = s.graphBack ? [nodes[k + 1][0], nodes[k][0]] : [nodes[k][0], nodes[k + 1][0]]
      this.world.path({id: 'gedge' + k, from: {id: f0}, to: {id: t0}, color: s.graphBack ? hue(m, 'verm') : hue(m, 'fam'), flow: true})
    }
  }
  // ================================================================ zone 5: network, curves, deep tower
  gridX = (u: number) => L.grid.c[0] - L.grid.s / 2 + (u - this.gridBox.x0) / (this.gridBox.x1 - this.gridBox.x0) * L.grid.s
  gridZ = (v: number) => L.grid.c[1] + L.grid.s / 2 - (v - this.gridBox.y0) / (this.gridBox.y1 - this.gridBox.y0) * L.grid.s
  mlpReset() {
    const s = this.s
    this.T = trainer(mlpInit(s.H, MLP.seed), 1)
    s.epochs = 0
    this.curves = {train: [mlpLoss(this.T.net, MLP.x, MLP.y)], val: [mlpLoss(this.T.net, MLP.vx, MLP.vy)]}
  }
  mlpTrain(epochs: number) {
    const s = this.s
    if (!this.T) this.mlpReset()
    for (let e = 0; e < epochs; e++) {
      while (!trainStep(this.T!, MLP.x, MLP.y, {lr: s.mlr, lam: s.lam, batch: s.mbatch, opt: s.mopt})) { /* minibatches of one epoch */ }
      s.epochs++
      if (s.epochs % 5 === 0) {
        this.curves.train.push(mlpLoss(this.T!.net, MLP.x, MLP.y))
        this.curves.val.push(mlpLoss(this.T!.net, MLP.vx, MLP.vy))
      }
    }
  }
  mlpDraw() {
    const s = this.s, m = this.mode, ink = paper[m].ink
    if (!this.T) this.mlpReset()
    const net = this.T!.net, N = 34, vals: number[] = []
    const {x0, x1, y0, y1} = this.gridBox
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = x0 + (i + .5) / N * (x1 - x0), v = y1 - (j + .5) / N * (y1 - y0)
      vals.push(Math.max(-8, Math.min(8, mlpLogit(net, u, v))))
    }
    this.block({id: 'mlp-grid', label: 'Network output f[x, φ]', quantity: 'signed', max: 14, at: [L.grid.c[0], .1, L.grid.c[1]], size: [L.grid.s, L.grid.s], cols: N, values: vals, thickness: .2, color: FAM, gap: .04,
      detail: k => {
        const i = k % N, j = Math.floor(k / N), u = x0 + (i + .5) / N * (x1 - x0), v = y1 - (j + .5) / N * (y1 - y0)
        return {name: 'logit at (' + fmt(u, 2) + ', ' + fmt(v, 2) + ')', value: fmt(vals[k], 3), how: 'λ = sig(logit) = ' + fmt(sig(vals[k]), 3) + ' is the predicted probability of class 1. Red: class 1, blue: class 0, paper: the decision boundary.'}
      }, source: 'UDL §5.4', priority: 3})
    const tp = MLP.x.map(p => v3(this.gridX(p[0]), .45, this.gridZ(p[1])))
    this.layer.dots('mlp-train', 'mlp-grid', tp, MLP.y.map(y => y ? ink : paper[m].rest), .2, i => {
      const z = mlpLogit(net, MLP.x[i][0], MLP.x[i][1]), y = MLP.y[i]
      return {title: 'Training point ' + (i + 1) + ' · class ' + y, value: 'P(y = 1) = ' + fmt(sig(z), 3), how: 'Contributes −log ' + fmt(y ? sig(z) : 1 - sig(z), 3) + ' to the training BCE. The network sees this point.', source: 'UDL eq. 5.20'}
    })
    const vp = MLP.vx.slice(0, 160).map(p => v3(this.gridX(p[0]), .32, this.gridZ(p[1])))
    this.layer.dots('mlp-val', 'mlp-grid', vp, MLP.vy.slice(0, 160).map(y => y ? hue(m, 'grey') : paper[m].rest), .09)
    this.layer.show('mlp-val', s.val)
    // curves on the vertical board
    const y = TOP + .02
    const tr = this.curves.train.map((v, k) => v3(cx(k), y, cz(v))), va = this.curves.val.map((v, k) => v3(cx(k), y, cz(v)))
    this.layer.line('curve-train', 'mlp-board', tr.length > 1 ? tr : [tr[0], tr[0].clone().add(v3(.01, 0, 0))], {color: ink, width: 2.4})
    this.layer.line('curve-val', 'mlp-board', va.length > 1 ? va : [va[0], va[0].clone().add(v3(.01, 0, 0))], {color: hue(m, 'verm'), width: 2.4, dash: .22})
    // axes
    this.layer.line('curve-axes', 'mlp-board', [v3(cx(0), y, cz(1.25)), v3(cx(0), y, cz(0)), v3(cx(300), y, cz(0))], {color: ink, width: 1.1, opacity: .7})
  }
  deepRun() {
    const s = this.s
    for (const act of ['sigmoid', 'relu'] as const) {
      const d = deepGrads(s.depth, 32, act, 5)
      this.deep[act] = {norms: d.norms, adam: d.adam}
    }
  }
  deepDraw() {
    const s = this.s, m = this.mode
    if (!this.deep.sigmoid.norms.length || this.deep.sigmoid.norms.length !== s.depth + 1) this.deepRun()
    const hl = (g: number) => Math.max(.05, (Math.log10(Math.max(g, 1e-9)) + 7) * .55)
    const n = s.depth + 1, width = Math.min(12, n * .8)
    for (const [row, act, z] of [['deep-sig', 'sigmoid', -5], ['deep-relu', 'relu', -8]] as const) {
      const d = this.deep[act]
      this.bars(row, act === 'sigmoid' ? 'Sigmoid net · ‖∂L/∂W‖ per layer' : 'ReLU net · ‖∂L/∂W‖ per layer', [46, 0, z], [width, 1], d.norms.map(hl), act === 'sigmoid' ? paper[m].ink : hue(m, 'fam'),
        k => ({name: 'Layer ' + (k + 1) + ' of ' + n + ' (' + act + ')', value: '‖∂L/∂W‖ = ' + d.norms[k].toExponential(2), how: 'Gradient norm of this layer’s weight matrix at initialisation (same weights for both nets, He scale √(2/32)). SGD moves this layer by α × this. Adam’s first step moves it by about α × ' + fmt(d.adam[k], 1) + ' whatever the gradient size.'}),
        k => k === 0 || k === n - 1 ? d.norms[k].toExponential(0) : '', 'UDL §6.4 (depth); §6.6', undefined, true)
    }
    const ad = this.deep.sigmoid.adam
    if (!s.adamRow) {if (this.world.has('deep-adam')) this.world.remove('deep-adam'); delete this.keys['deep-adam']; for (let i = 0; i < (this.capCount['deep-adam'] ?? 0); i++) this.layer.show('deep-adam-cap' + i, false); return}
    this.bars('deep-adam', 'Adam’s first step per layer', [46, 0, -11], [width, 1], ad.map(v => hl(v * 1e-3)), hue(m, 'cobalt'),
      k => ({name: 'Layer ' + (k + 1), value: 'step ≈ α × ' + fmt(ad[k], 2), how: 'Adam divides each gradient component by the root of its own squared average, so its first step is ±α per weight: the layer moves by α√(weights) = α × ' + fmt(ad[k], 2) + ' for every layer, sigmoid or ReLU. Bar drawn for α = 0.001.'}),
      k => k === 0 || k === n - 1 ? 'α·' + fmt(ad[k], 0) : '', 'UDL §6.4', undefined, true)
  }
}
