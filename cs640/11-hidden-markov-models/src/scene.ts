import type {Block, Path, Ref, XYZ, Detail} from '../../../engine/types.ts'
import {run, enumerate, baumWelch, countVisible, chainProb, align, fmt, pct, clone, EISNER, STATES, NAMES, type HMM, type Run, type EMStep} from './model.ts'
import D from '../data/hmm.json'

export const HUE = '#4A4FA3', HUE_NIGHT = '#9DA2F0', VERMILION = '#E2452B', SLATE = '#8A857C'
export type State = {
  obs: number[], m: HMM, preset: number,
  /** active sweep on the trellis: 0 none, 1 forward, 2 Viterbi, 3 backward */
  algo: number,
  /** cells of the active sweep already computed (999 = all) */
  fill: number,
  /** cells of the Viterbi backtrace drawn (999 = all) */
  back: number,
  skip: number, cut: number, hl: number, kind: number,
  /** Baum–Welch: data 0 sampled 60 days, 1 §A.5 pages with weather hidden, 2 the trellis diary; init 0 fixed, k = restart k */
  data: number, init: number, iter: number, lens: number, visible: number,
  /** forward tiles: 0 lecture p_F (default), 1 SLP3's α = p_F·b */
  book: number
}
export const DIARY8: number[] = D.diary8.obs
export function initial(): State {
  return {obs: DIARY8.slice(), m: clone(EISNER), preset: 0, algo: 0, fill: 999, back: 999, skip: 0, cut: -1, hl: -1, kind: 0,
    data: 0, init: 0, iter: 60, lens: 0, visible: 0, book: 0}
}
export const presets: {name: string, m: HMM, note: string}[] = [
  {name: 'Eisner · SLP3 Fig. A.2', m: EISNER, note: 'The reading’s ice-cream model.'},
  {name: 'Sticky weather', m: {pi: [.5, .5], A: [[.9, .1], [.1, .9]], B: EISNER.B}, note: 'Same B, but the weather rarely changes.'},
  {name: 'Ice cream tells nothing', m: {pi: EISNER.pi, A: EISNER.A, B: [[.3, .4, .3], [.3, .4, .3]]}, note: 'Both states emit alike: the diary carries no information about the weather.'},
]

export type Note = {id: string, at: XYZ, text: string, fit?: number, kind: 'value' | 'tag' | 'title' | 'axis' | 'formula' | 'big' | 'faint',
  color?: 'hue' | 'ink' | 'dim' | 'error', priority?: number, overview?: boolean, overviewOnly?: boolean, px?: string, min?: number, dx?: number, dy?: number}
export type Mark = {id: string, pts: XYZ[], kind: 'line' | 'dash' | 'arrow' | 'ring' | 'box', color: 'hue' | 'ink' | 'focus' | 'error' | 'dim', width?: number, overview?: boolean, r?: number}
export type Zone = {id: string, title: string, at: XYZ, step: string}
export type Scene = {
  blocks: Block[], paths: Path[], notes: Note[], marks: Mark[], zones: Zone[], route: XYZ[], groups: Record<string, string[]>,
  r: Run, rv: Run, model: HMM, T: number, cur?: {fence: 'F' | 'V' | 'B', t: number, i: number, text: string}, em: EMStep[], restarts: {ll: number, k: number}[],
  enumRows: ReturnType<typeof enumerate>, bwBest: number
}

// ------------------------------------------------------------------ fixed positions on the table
export const Z = {F: 0, V: -11, B: -22}
export const BASE = {F: .6, V: 5.0, B: 9.4}
const NODE_H = 2.3, THICK = .8
const R = (id: string, index?: number): Ref => ({id, index})
const g = (o: Record<string, string[]>, k: string, ...ids: string[]) => (o[k] ??= []).push(...ids)
const S = (i: number) => STATES[i]
const sub = (n: number) => String(n).split('').map(c => '₀₁₂₃₄₅₆₇₈₉'[+c]).join('')

const emCache = new Map<string, EMStep[]>()
export function bwData(s: State): number[][] {
  if (s.data === 1) return D.pages.obs.map((x: string) => [...x].map(Number))
  if (s.data === 2) return [s.obs]
  return [D.train.obs]
}
export function initModel(k: number): HMM {
  const x = k ? D.restarts[k - 1] : D.em.init
  return {pi: x.pi, A: x.A, B: x.B}
}
export function trace(s: State, k = s.init): EMStep[] {
  const key = s.data + '|' + k + '|' + (s.data === 2 ? s.obs.join('') : '')
  let t = emCache.get(key)
  if (!t) {t = baumWelch(bwData(s), initModel(k), 60); emCache.set(key, t); if (emCache.size > 200) emCache.delete(emCache.keys().next().value!)}
  return t
}
export const trellisModel = (s: State): HMM => s.lens && s.data === 2 ? trace(s)[Math.min(60, s.iter)].m : s.m
/** number of fill steps until a sweep is complete (cells + the total) */
export const sweepCells = (s: State, algo: number) => 2 * (algo === 1 && !s.book ? s.obs.length + 1 : s.obs.length) + 1
export const skipFn = (s: State) => s.skip ? (t: number) => t % 2 === 1 : undefined

export function build(s: State, night = false): Scene {
  const blocks: Block[] = [], paths: Path[] = [], notes: Note[] = [], marks: Mark[] = [], groups: Record<string, string[]> = {}
  const hue = night ? HUE_NIGHT : HUE, rest = night ? '#262A30' : '#FFFFFF', sky = night ? '#1E2126' : '#F8F6F1', ink = night ? '#ECE8DF' : '#1C1B19'
  const m = trellisModel(s), T = s.obs.length, skip = skipFn(s)
  const r = run(s.obs, m, skip), rv = r
  const dx = Math.min(5.2, 40 / (T + 1)), W = Math.min(3.3, dx * .64)
  const X = (slot: number) => (slot - (T + 1) / 2) * dx
  const xs = X(1), xe = X(T)        // first and last day
  const mid = (xs + xe) / 2
  const fillOf = (algo: number) => s.algo === algo ? s.fill : 999
  let cur: Scene['cur']

  // ---------------------------------------------------------------- one fence: nodes, gauges, start and end
  type FenceKey = 'F' | 'V' | 'B'
  const rowY = (f: FenceKey, i: number) => BASE[f] + (i === 0 ? 5.3 : 1.9)
  function row(f: FenceKey, i: number, cols: number, values: number[], share: number[], shown: (t: number) => boolean,
    detail: (t: number) => Detail, label: string) {
    const id = f + '-' + S(i), gp = 1 - W / dx, y = rowY(f, i)
    const cx = X(1) + (cols - 1) * dx / 2
    blocks.push({id, label, color: hue, quantity: 'custom', tint: t => shown(t) ? rest : sky, max: 1, at: [cx, y, Z[f] - THICK / 2], size: [cols * dx, NODE_H / (1 - gp)], cols, plane: 'xy',
      thickness: THICK, gap: gp, values: values.map(() => 1), height: t => shown(t) ? THICK : .05, detail, priority: 3})
    const gw = .36, gg = 1 - gw / dx
    blocks.push({id: id + 'g', label: label + ' · bar', color: hue, quantity: 'custom', tint: () => hue, max: 1,
      at: [cx - (W / 2 - gw / 2 - .2), y - NODE_H / 2 + .12, Z[f] + THICK / 2 + .09], size: [cols * dx, .12 / (1 - gg)], cols, gap: gg,
      values: values.map(() => 1), height: (t) => shown(t) ? Math.max(.02, share[t] * (NODE_H - .35)) : .02, detail})
    g(groups, f, id, id + 'g')
    for (let t = 0; t < cols; t++) {
      const at: XYZ = [X(t + 1) + .25, y, Z[f] + THICK / 2]
      if (shown(t)) notes.push({id, at, text: fmt(values[t], 3), kind: 'value', px: id, min: 30, priority: 6, fit: W / dx * .78})
    }
  }
  function terminal(f: FenceKey, which: 's' | 'e', slot: number, value: number, label: string, text: string, detail: Detail) {
    const id = f + '-' + which
    const known = text !== '?'
    blocks.push({id, label, color: hue, quantity: 'custom', tint: () => known ? rest : sky, max: 1, at: [X(slot), BASE[f] + 3.6, Z[f]], size: [Math.min(2.4, W * .95), 2.4], cols: 1,
      plane: 'xy', thickness: THICK, gap: 0, values: [1], detail: () => ({...detail, value: known ? detail.value : 'not computed yet'}), priority: 4})
    g(groups, f, id)
    if (known) notes.push({id, at: [X(slot), BASE[f] + 3.6, Z[f] + THICK / 2], text, kind: 'value', px: id, min: 24, priority: 7, fit: .92})
  }
  const plinth = (f: FenceKey) => {
    const extra = f === 'F' && !s.book ? 1 : 0
    const w = (T + 2 + extra) * dx + 1.5, h = BASE[f]
    blocks.push({id: 'P' + f, label: f === 'F' ? 'Forward tier' : f === 'V' ? 'Viterbi tier' : 'Backward tier', color: hue, quantity: 'rest',
      at: [extra * dx / 2, h / 2, Z[f] - .2], size: [w, 4.4], thickness: h, cols: 1, gap: 0, values: [0],
      detail: () => ({name: 'Tier', value: f, how: 'The plinth this lattice stands on. Each tier is the same trellis computed a different way.'})})
    g(groups, f, 'P' + f)
  }

  // ---------------------------------------------------------------- forward tier (Σ)
  // Lecture (default): p_F(t, i) = Pr[o₀…o_{t−1}, q_t = i], t = 0…T, so T + 1 columns; p_F(0, i) = π_i.
  // Book (toggle): SLP3's α = p_F(t, i)·b_{i,o_t}, t = 0…T−1, the count of day t already multiplied in.
  const book = !!s.book, nF = book ? T : T + 1
  const FV = book ? r.alpha : r.pF                       // what the tiles show
  const fF = fillOf(1)
  const fShown = (t: number, i: number) => fF >= t * 2 + i + 1
  const fDone = fF >= 2 * nF + 1
  const colSum = r.alpha.map(a => a[0] + a[1]), fSum = FV.map(a => a[0] + a[1])
  const eStr = (t: number, j: number) => skip?.(t) ? '1 (ignored)' : 'b_' + S(j) + '(' + s.obs[t] + ') = ' + fmt(m.B[j][s.obs[t] - 1])
  const pFterms = (t: number, j: number) => [0, 1].map(i => fmt(r.pF[t - 1][i]) + '·' + fmt(r.e[t - 1][i]) + '·' + fmt(m.A[i][j])).join(' + ')
  const fDetail = (j: number) => (t: number): Detail => book ? {
    name: 'α(' + t + ', ' + S(j) + ')  (SLP3)', value: fmt(r.alpha[t][j], 6),
    how: 'SLP3’s forward value: Pr[o₀…o' + sub(t) + ', q' + sub(t) + ' = ' + S(j) + '], today’s count included. = p_F(' + t + ',' + S(j) + ') × ' + eStr(t, j) + ' = ' + fmt(r.pF[t][j]) + ' × ' + fmt(r.e[t][j]) +
      '. The book numbers days from 1 and writes α' + sub(t + 1) + '(' + S(j) + ') (Eq. A.12).',
    inputs: t ? [R('F-H', t - 1), R('F-C', t - 1), R('D', t)] : [R('F-s'), R('D', 0)]} : {
    name: 'p_F(' + t + ', ' + S(j) + ')', value: fmt(r.pF[t][j], 6),
    how: t === 0 ? 'Base case: p_F(0, ' + S(j) + ') = π_' + S(j) + ' = ' + fmt(m.pi[j]) + '. No count has been seen yet.' :
      'Pr[o₀…o' + sub(t - 1) + ', q' + sub(t) + ' = ' + S(j) + ']: the first ' + t + ' count' + (t > 1 ? 's' : '') + ' seen, and ' + NAMES[j] + ' on day ' + t + ' (today’s count not yet). Σ_i p_F(' + (t - 1) + ', i)·b_i(o' + sub(t - 1) + ')·a_i' + S(j) + ' = ' + pFterms(t, j) + '.' +
      (t === T ? ' The last column: its sum is Pr[O | λ].' : ' SLP3’s α' + sub(t + 1) + '(' + S(j) + ') is this times ' + eStr(t, j) + '.'),
    inputs: t ? [R('F-H', t - 1), R('F-C', t - 1), R('D', t - 1)] : [R('F-s')]}
  plinth('F')
  for (const i of [0, 1]) row('F', i, nF, FV.map(a => a[i]), FV.map((a, t) => a[i] / (fSum[t] || 1)), t => fShown(t, i), fDetail(i),
    'Forward · ' + NAMES[i])
  terminal('F', 's', 0, 1, 'Start π', 'π', {name: 'Start', value: 'π = (' + m.pi.map(x => fmt(x)).join(', ') + ')', how: 'p_F(0, i) = π_i: before any count is seen, the chance of starting in each state.'})
  terminal('F', 'e', nF + 1, r.L, 'Pr[O | λ]', fDone ? fmt(r.L, 4) : '?', {name: 'Pr[O | λ]', value: fmt(r.L, 8),
    how: 'Termination: Σ_i p_F(T, i) = ' + r.pF[T].map(x => fmt(x)).join(' + ') + ' (SLP3: Σ_i α_T(i), the same numbers). The likelihood of the whole diary under λ, summed over all ' + 2 ** T + ' hidden paths.'})
  // arcs: from column t − 1 to column t; in lecture mode the arc carries p_F·b·a, in book mode α·a (then × b at the cell)
  for (const j of [0, 1]) paths.push({id: 'fs-' + S(j), from: R('F-s'), to: R('F-' + S(j), 0), strength: m.pi[j], flow: fShown(0, j),
    label: 'π_' + S(j), detail: () => ({name: 'π_' + S(j), value: fmt(m.pi[j]), how: 'Start in ' + NAMES[j] + '.'})})
  for (let t = 1; t < nF; t++) for (const i of [0, 1]) for (const j of [0, 1]) {
    const term = r.alpha[t - 1][i] * m.A[i][j], share = term / (r.pF[t][j] || 1)
    paths.push({id: 'f-' + t + S(i) + S(j), from: R('F-' + S(i), t - 1), to: R('F-' + S(j), t), strength: fShown(t, j) ? .25 + .75 * share : .08, flow: fShown(t, j),
      label: 'a_' + S(i) + S(j), detail: () => ({name: (book ? 'α(' + (t - 1) + ',' + S(i) + ')' : 'p_F(' + (t - 1) + ',' + S(i) + ')·b') + '·a_' + S(i) + S(j), value: fmt(term, 6),
        how: (book ? fmt(r.alpha[t - 1][i]) : fmt(r.pF[t - 1][i]) + ' × ' + fmt(r.e[t - 1][i])) + ' × ' + fmt(m.A[i][j]) + '. This arc carries ' + pct(share) + ' of what arrives in ' + S(j) + ' on day ' + t + '.'})})
  }
  for (const i of [0, 1]) paths.push({id: 'fe-' + S(i), from: R('F-' + S(i), nF - 1), to: R('F-e'), strength: fDone ? .3 + .7 * FV[nF - 1][i] / r.L : .08, flow: fDone})
  if (s.algo === 1 && fF > 0 && !fDone) {
    const k = Math.min(2 * nF - 1, fF - 1), t = Math.floor(k / 2), j = k % 2
    const text = book ? (t === 0 ? 'π_' + S(j) + '·b = ' + fmt(m.pi[j]) + '×' + fmt(r.e[0][j]) + ' = ' + fmt(r.alpha[0][j]) :
      '(' + [0, 1].map(i => fmt(r.alpha[t - 1][i]) + '×' + fmt(m.A[i][j])).join(' + ') + ')×' + fmt(r.e[t][j]) + ' = ' + fmt(r.alpha[t][j])) :
      (t === 0 ? 'p_F(0,' + S(j) + ') = π_' + S(j) + ' = ' + fmt(m.pi[j]) :
        [0, 1].map(i => fmt(r.pF[t - 1][i]) + '×' + fmt(r.e[t - 1][i]) + '×' + fmt(m.A[i][j])).join(' + ') + ' = ' + fmt(r.pF[t][j]))
    cur = {fence: 'F', t, i: j, text}
  }
  if (s.algo === 1 && fF === 2 * nF + 1) cur = {fence: 'F', t: nF, i: 0, text: FV[nF - 1].map(x => fmt(x)).join(' + ') + ' = ' + fmt(r.L)}

  // ---------------------------------------------------------------- Viterbi tier (max)
  const fV = fillOf(2)
  const vShown = (t: number, i: number) => fV >= t * 2 + i + 1
  plinth('V')
  const vDetail = (j: number) => (t: number): Detail => {
    const c = t ? [0, 1].map(i => rv.v[t - 1][i] * m.A[i][j] * r.e[t][j]) : []
    return {name: 'p_V(' + (t + 1) + ', ' + S(j) + ')', value: fmt(rv.v[t][j], 6),
      how: 'The best single path that ends in ' + NAMES[j] + ' on day ' + t + ' and produces o₀…o' + sub(t) + '. ' + (t ? 'max(' + c.map(x => fmt(x)).join(', ') + '): the best comes from ' + S(rv.ptr[t][j]) + ' (backpointer). ' : 'π·b = ' + fmt(m.pi[j]) + '×' + fmt(r.e[0][j]) + '. ') +
        'Book: v' + sub(t + 1) + '(' + S(j) + '), Eq. A.14. Forward sums these same terms: ' + fmt(r.alpha[t][j]) + '.',
      inputs: t ? [R('V-H', t - 1), R('V-C', t - 1), R('D', t)] : [R('V-s'), R('D', 0)]}
  }
  for (const i of [0, 1]) row('V', i, T, rv.v.map(a => a[i]), rv.v.map((a, t) => a[i] / colSum[t]), t => vShown(t, i), vDetail(i), 'Viterbi · ' + NAMES[i])
  terminal('V', 's', 0, 1, 'Start π', 'π', {name: 'Start', value: 'π = (' + m.pi.map(x => fmt(x)).join(', ') + ')', how: 'p_V(1, i) = π_i·b_i(o₀).'})
  const vDone = fV >= 2 * T + 1
  terminal('V', 'e', T + 1, rv.best, 'Best path score', vDone ? fmt(rv.best, 4) : '?', {name: 'P* = max_Q Pr[Q, O | λ]', value: fmt(rv.best, 8),
    how: 'max_i p_V(T, i). The best path is ' + rv.path.map(S).join(' ') + ', found by following backpointers from the end. Forward total for comparison: ' + fmt(r.L) + '.'})
  for (const j of [0, 1]) paths.push({id: 'vs-' + S(j), from: R('V-s'), to: R('V-' + S(j), 0), strength: vShown(0, j) ? .9 : .08, flow: false, color: ink})
  for (let t = 1; t < T; t++) for (const i of [0, 1]) for (const j of [0, 1]) {
    const win = rv.ptr[t][j] === i, on = vShown(t, j)
    paths.push({id: 'v-' + t + S(i) + S(j), from: R('V-' + S(i), t - 1), to: R('V-' + S(j), t), strength: on ? (win ? 1 : .1) : .06, flow: false,
      color: on && win ? ink : undefined,
      detail: () => ({name: 'p_V(' + t + ',' + S(i) + ')·a_' + S(i) + S(j) + '·b', value: fmt(rv.v[t - 1][i] * m.A[i][j] * r.e[t][j], 6),
        how: (win ? 'Winner: the backpointer of ' + S(j) + ' on day ' + t + ' points here.' : 'Loser: a better path reaches ' + S(j) + ' on day ' + t + ' from ' + S(1 - i) + '.')})})
  }
  const bestEnd = rv.path[T - 1]
  for (const i of [0, 1]) paths.push({id: 've-' + S(i), from: R('V-' + S(i), T - 1), to: R('V-e'), strength: vDone ? (i === bestEnd ? 1 : .1) : .06, flow: false, color: vDone && i === bestEnd ? ink : undefined})
  // backpointers: a short dashed arrow from every computed cell back to its argmax predecessor
  for (let t = 1; t < T; t++) for (const j of [0, 1]) if (vShown(t, j)) {
    const i = rv.ptr[t][j], a: XYZ = [X(t + 1) - W / 2 - .1, rowY('V', j), Z.V + THICK / 2 + .3], b: XYZ = [X(t) + W / 2 + .1, rowY('V', i), Z.V + THICK / 2 + .3]
    marks.push({id: 'V-' + S(j), pts: [a, b], kind: 'arrow', color: 'ink', width: 1.4})
  }
  if (s.algo === 2 && fV > 0 && fV < 2 * T + 1) {
    const k = fV - 1, t = Math.floor(k / 2), j = k % 2
    const text = t === 0 ? 'π_' + S(j) + '×b = ' + fmt(m.pi[j]) + '×' + fmt(r.e[0][j]) + ' = ' + fmt(rv.v[0][j]) :
      'max(' + [0, 1].map(i => fmt(rv.v[t - 1][i]) + '×' + fmt(m.A[i][j])).join(', ') + ')×' + fmt(r.e[t][j]) + ' = ' + fmt(rv.v[t][j])
    cur = {fence: 'V', t, i: j, text}
  }
  // backtrace: hue polyline through the best path, drawn from the end backwards
  const nBack = s.algo === 2 ? (vDone ? Math.min(T, s.back) : 0) : (s.back > 0 ? T : 0)
  if (nBack > 0) {
    const pts: XYZ[] = [[X(T + 1), BASE.V + 3.6, Z.V + THICK / 2 + .45]]
    for (let t = T - 1; t >= T - nBack; t--) pts.push([X(t + 1), rowY('V', rv.path[t]), Z.V + THICK / 2 + .45])
    marks.push({id: 'V-H', pts, kind: 'line', color: 'hue', width: 4})
    for (let t = T - 1; t >= T - nBack; t--) marks.push({id: 'V-' + S(rv.path[t]), pts: [[X(t + 1), rowY('V', rv.path[t]), Z.V + THICK / 2]], kind: 'box', color: 'hue', width: 2.5, r: W})
  }

  // ---------------------------------------------------------------- backward tier
  const fB = fillOf(3)
  const bShown = (t: number, i: number) => t === T || fB >= (T - 1 - t) * 2 + i + 1
  plinth('B')
  const bSum = r.pb.map(p => p[0] + p[1])
  const bDetail = (i: number) => (t: number): Detail => t === T ?
    {name: 'p_b(' + T + ', ' + S(i) + ')', value: '1', how: 'Base case: after the last day there is nothing left to explain, so the empty suffix has probability 1.'} :
    {name: 'p_b(' + t + ', ' + S(i) + ')', value: fmt(r.pb[t][i], 6),
      how: 'Pr[o' + sub(t) + '…o' + sub(T - 1) + ' | q' + sub(t) + ' = ' + S(i) + ']: given ' + NAMES[i] + ' on day ' + t + ', the chance of the rest of the diary from day ' + t + ' on. ' +
        eStr(t, i) + ' × (' + [0, 1].map(j => fmt(m.A[i][j]) + '·' + fmt(r.pb[t + 1][j])).join(' + ') + '). Book β' + sub(t + 1) + '(' + S(i) + ') = ' + fmt(r.beta[t][i]) + ' leaves out today’s count.',
      inputs: [R('B-H', t + 1), R('B-C', t + 1), R('D', t)]}
  for (const i of [0, 1]) row('B', i, T + 1, r.pb.map(p => p[i]), r.pb.map((p, t) => p[i] / bSum[t]), t => bShown(t, i), bDetail(i), 'Backward · ' + NAMES[i])
  const bDone = fB >= 2 * T + 1
  terminal('B', 's', 0, r.L, 'Pr[O | λ] from the back', bDone ? fmt(r.L, 4) : '?', {name: 'Σ_i π_i p_b(0, i)', value: fmt(r.L, 8),
    how: [0, 1].map(i => fmt(m.pi[i]) + '·' + fmt(r.pb[0][i])).join(' + ') + ' = ' + fmt(r.L) + ': the same likelihood the forward pass found.'})
  for (let t = 0; t < T; t++) for (const i of [0, 1]) for (const j of [0, 1]) {
    const on = bShown(t, i), share = m.A[i][j] * r.pb[t + 1][j] / (r.beta[t][i] || 1)
    paths.push({id: 'b-' + t + S(i) + S(j), from: R('B-' + S(j), t + 1), to: R('B-' + S(i), t), strength: on ? .2 + .8 * share : .06, flow: on,
      detail: () => ({name: 'a_' + S(i) + S(j) + '·p_b(' + (t + 1) + ',' + S(j) + ')', value: fmt(m.A[i][j] * r.pb[t + 1][j], 6), how: fmt(m.A[i][j]) + ' × ' + fmt(r.pb[t + 1][j]) + '. Flows backwards, from day ' + (t + 1) + ' to day ' + t + '.'})})
  }
  for (const i of [0, 1]) paths.push({id: 'bs-' + S(i), from: R('B-' + S(i), 0), to: R('B-s'), strength: bDone ? .3 + .7 * m.pi[i] * r.pb[0][i] / r.L : .06, flow: bDone})
  if (s.algo === 3 && fB > 0) {
    if (fB < 2 * T + 1) {
      const k = fB - 1, t = T - 1 - Math.floor(k / 2), i = k % 2
      cur = {fence: 'B', t, i, text: fmt(r.e[t][i]) + '×(' + [0, 1].map(j => fmt(m.A[i][j]) + '×' + fmt(r.pb[t + 1][j])).join(' + ') + ') = ' + fmt(r.pb[t][i])}
    } else cur = {fence: 'B', t: -1, i: 0, text: [0, 1].map(i => fmt(m.pi[i]) + '×' + fmt(r.pb[0][i])).join(' + ') + ' = ' + fmt(r.L)}
  }

  // ---------------------------------------------------------------- the cut: forward × backward = L at any day
  if (s.cut >= 0 && s.cut < T) {
    const t = s.cut
    const xc = X(t + 1)
    marks.push({id: 'F-H', pts: [[xc, BASE.F + .1, Z.F + 1.4], [xc, BASE.F + 7.2, Z.F + 1.4]], kind: 'dash', color: 'focus', width: 2.5})
    marks.push({id: 'B-H', pts: [[xc, BASE.B + .1, Z.B + 1.4], [xc, BASE.B + 7.2, Z.B + 1.4]], kind: 'dash', color: 'focus', width: 2.5})
    notes.push({id: 'F-H', at: [xc, BASE.F + 7.9, Z.F + 1.4], kind: 'formula', priority: 20,
      text: 'day ' + t + ':  ' + [0, 1].map(i => fmt(r.pF[t][i]) + '×' + fmt(r.pb[t][i])).join(' + ') + ' = ' + fmt(r.L)})
  }

  // ---------------------------------------------------------------- the diary on the ground, posterior strip in front
  const dg = 1 - 2.3 / dx
  blocks.push({id: 'D', label: 'Diary · ice creams', color: hue, quantity: 'rest', at: [mid, .15, 5.4], size: [T * dx, 2.3 / (1 - dg)], cols: T, gap: dg,
    thickness: .3, values: s.obs, priority: 5,
    detail: t => ({name: 'o' + sub(t), value: String(s.obs[t]), how: 'Day ' + t + ': Jason ate ' + s.obs[t] + ' ice cream' + (s.obs[t] > 1 ? 's' : '') + '. Observed, never hidden.' + (skip?.(t) ? ' This day’s count is ignored (every-other-day variant).' : ''),
      source: 'SLP3 §A.2 (Eisner)'})})
  const sg = 1 - .8 / dx
  const scoop: number[] = []
  for (let k = 0; k < 3; k++) for (let t = 0; t < T; t++) scoop.push(s.obs[t] >= 3 - k ? 1 : 0)
  blocks.push({id: 'Dsc', label: 'Scoops', color: hue, quantity: 'custom', tint: k => scoop[k] ? hue : rest, max: 1, at: [mid, .3 + 1.35 + .05, 5.4],
    size: [T * dx, 2.7], cols: T, plane: 'xy', shape: 'sphere', thickness: .72, gap: sg, values: scoop.map(v => v || 1),
    detail: k => ({name: 'Scoop', value: String(scoop[k] ? 'eaten' : '—'), how: 'Day ' + (k % T) + ': ' + s.obs[k % T] + ' ice creams.'})})
  for (let t = 0; t < T; t++) notes.push({id: 'D', at: [X(t + 1), .35, 6.95], text: 'o' + sub(t) + ' = ' + s.obs[t] + (skip?.(t) ? ' ·' : ''), kind: 'tag', priority: 5, overview: false, px: 'D', min: 16,
    color: skip?.(t) ? 'dim' : undefined})
  for (let t = 0; t < T; t++) notes.push({id: 'F-C', at: [X(t + 1), BASE.F - .15, Z.F + 2.4], text: 't = ' + t, kind: 'axis', px: 'F-C', min: 24})
  g(groups, 'D', 'D', 'Dsc')
  const gg = 1 - 1.3 / dx
  blocks.push({id: 'G', label: 'Posterior · Pr[hot on day t | whole diary]', color: hue, quantity: 'custom', tint: () => hue, max: 1, at: [mid, 0, 11.8],
    size: [T * dx, 1.3 / (1 - gg)], cols: T, gap: gg, values: r.gamma.map(x => x[0]), height: (_, v) => Math.max(.03, v * 3.2),
    detail: t => ({name: 'γ' + sub(t) + '(H) = Pr[q' + sub(t) + ' = H | O, λ]', value: pct(r.gamma[t][0]),
      how: 'α·β / L = ' + fmt(r.alpha[t][0]) + '×' + fmt(r.beta[t][0]) + ' / ' + fmt(r.L) + ' (lecture: p_F·p_b / L). Cold gets the rest, ' + pct(r.gamma[t][1]) + '. Uses the whole diary, before and after day ' + t + '.',
      inputs: [R('F-H', t), R('B-H', t)], source: 'SLP3 Eq. A.27'})})
  blocks.push({id: 'G0', label: 'Posterior scale', color: hue, quantity: 'rest', at: [mid, .05, 11.8], size: [T * dx, 1.7 / (1 - (1 - 1.7 / dx))], cols: T, gap: 1 - 1.7 / dx,
    thickness: .1, values: r.gamma.map(() => 0), detail: t => ({name: 'Day ' + t, value: pct(r.gamma[t][0]) + ' hot', how: 'Bar height 1 = certainly hot.'})})
  for (let t = 0; t < T; t++) notes.push({id: 'G', at: [X(t + 1), r.gamma[t][0] * 3.2 + .55, 11.8], text: pct(r.gamma[t][0]), kind: 'value', priority: 4, px: 'G', min: 8})
  notes.push({id: 'G', at: [X(1) - Math.max(dx * .75, 2.4), 1.2, 11.8], text: 'Pr[hot | O]', kind: 'tag', color: 'hue', priority: 8})
  g(groups, 'G', 'G', 'G0')
  // marks the true weather of sampled diaries, only for the default diary
  const truth = s.obs.join('') === DIARY8.join('') ? D.diary8.weather as number[] : null

  // fence titles and row names
  const title = (f: FenceKey, text: string) => notes.push({id: f + '-H', at: [X(0) - 1.2, BASE[f] + 6.9, Z[f]], text, kind: 'title', priority: 12, overview: true})
  title('F', 'Σ  forward')
  title('V', 'max  Viterbi')
  title('B', 'backward')
  for (const f of ['F', 'V', 'B'] as const) for (const i of [0, 1])
    notes.push({id: f + '-' + S(i), at: [X(.5) - .2, rowY(f, i), Z[f] + THICK / 2], text: S(i), kind: 'axis', px: f + '-' + S(i), min: 22, priority: 3})

  // ---------------------------------------------------------------- 2  the model λ: two weather states, emissions as bars
  const MX = -43, MZ = 4
  const MH: XYZ = [MX, 1.7, MZ - 4.5], MC: XYZ = [MX, 1.7, MZ + 4.5], MS: XYZ = [MX - 8, 1, MZ]
  const node = (id: string, label: string, at: XYZ, r0: number, detail: Detail) =>
    blocks.push({id, label, color: hue, quantity: 'rest', at, size: [r0 * 2, r0 * 2], thickness: r0 * 2, cols: 1, gap: 0, shape: 'sphere', values: [1], detail: () => detail, priority: 5})
  node('MS', 'Start', MS, .7, {name: 'π', value: m.pi.map(x => fmt(x)).join(', '), how: 'Initial distribution: Pr[q₀ = H], Pr[q₀ = C].'})
  node('MH', 'HOT state', MH, 1.6, {name: 'H', value: 'hidden', how: 'A hidden state. You never see it; you see what it emits.'})
  node('MC', 'COLD state', MC, 1.6, {name: 'C', value: 'hidden', how: 'A hidden state.'})
  const mArc = (id: string, from: string, to: string, p: number, name: string, via?: XYZ[]) =>
    paths.push({id, from: R(from), to: R(to), via, strength: .25 + .75 * p, label: name, detail: () => ({name, value: fmt(p), how: 'Transition probability; each row of A sums to 1.'})})
  mArc('m-sH', 'MS', 'MH', m.pi[0], 'π_H', [[MX - 5, 1.2, MZ - 3]])
  mArc('m-sC', 'MS', 'MC', m.pi[1], 'π_C', [[MX - 5, 1.2, MZ + 3]])
  mArc('m-HH', 'MH', 'MH', m.A[0][0], 'a_HH', [[MX - 2.2, 1.7, MZ - 8.4], [MX + 2.2, 1.7, MZ - 8.4]])
  mArc('m-CC', 'MC', 'MC', m.A[1][1], 'a_CC', [[MX - 2.2, 1.7, MZ + 8.4], [MX + 2.2, 1.7, MZ + 8.4]])
  mArc('m-HC', 'MH', 'MC', m.A[0][1], 'a_HC', [[MX + 1.6, 1.7, MZ]])
  mArc('m-CH', 'MC', 'MH', m.A[1][0], 'a_CH', [[MX - 1.6, 1.7, MZ]])
  const labelArc = (at: XYZ, t: string) => notes.push({id: 'MH', at, text: t, kind: 'tag', priority: 9, px: 'MH', min: 12})
  labelArc([MX - 6.4, 1.2, MZ - 3.6], 'π_H ' + fmt(m.pi[0])); labelArc([MX - 6.4, 1.2, MZ + 3.6], 'π_C ' + fmt(m.pi[1]))
  labelArc([MX, 1.7, MZ - 8.9], 'a_HH ' + fmt(m.A[0][0])); labelArc([MX, 1.7, MZ + 8.9], 'a_CC ' + fmt(m.A[1][1]))
  labelArc([MX + 2.9, 1.7, MZ - .6], 'a_HC ' + fmt(m.A[0][1])); labelArc([MX - 2.9, 1.7, MZ + .6], 'a_CH ' + fmt(m.A[1][0]))
  for (const i of [0, 1]) {
    const id = 'Mb' + S(i), at: XYZ = [MX + 7.2, 0, i ? MZ + 4.5 : MZ - 4.5]
    blocks.push({id, label: 'Emissions of ' + NAMES[i], color: hue, quantity: 'custom', tint: () => hue, max: 1, at, size: [4.8, 1.4], cols: 3, gap: .3,
      values: m.B[i], height: (_, v) => Math.max(.04, v * 6), priority: 4,
      detail: k => ({name: 'b_' + S(i) + '(' + (k + 1) + ') = Pr[' + (k + 1) + ' ice cream' + (k ? 's' : '') + ' | ' + S(i) + ']', value: fmt(m.B[i][k]),
        how: 'Row ' + S(i) + ' of B: what this weather makes Jason eat. Each row sums to 1. Slides write b_{i,k}; SLP3 writes b_i(o_t).', source: 'SLP3 Fig. A.2'})})
    paths.push({id: 'm-e' + S(i), from: R(i ? 'MC' : 'MH'), to: R(id, 0), flow: false, strength: .35})
    for (let k = 0; k < 3; k++) notes.push({id, at: [at[0] + (k - 1) * 1.6, m.B[i][k] * 6 + .55, at[2]], text: fmt(m.B[i][k]), kind: 'value', px: id, min: 10, priority: 6})
    for (let k = 0; k < 3; k++) notes.push({id, at: [at[0] + (k - 1) * 1.6, .1, at[2] + 1.35], text: String(k + 1), kind: 'axis', px: id, min: 10, priority: 3})
  }
  notes.push({id: 'MH', at: MH, text: 'H', kind: 'big', priority: 10, px: 'MH', min: 8})
  notes.push({id: 'MC', at: MC, text: 'C', kind: 'big', priority: 10, px: 'MC', min: 8})
  g(groups, 'M', 'MS', 'MH', 'MC', 'MbH', 'MbC')

  // ---------------------------------------------------------------- 1  a visible Markov chain (SLP3 Fig. A.1a)
  const CX = -46, CZ = -22
  const cpos: XYZ[] = [[CX - 5.5, 1.4, CZ - 3], [CX + 5.5, 1.4, CZ - 3], [CX, 1.4, CZ + 5]]
  const cA = s.kind ? (D.chain.A as number[][]).map(row => row.map((x, j) => +(j === row.indexOf(Math.max(...row))))) : D.chain.A as number[][]
  const cPi = D.chain.pi as number[]
  const cNames = ['HOT', 'COLD', 'WARM']
  cpos.forEach((p, i) => node('C' + i, cNames[i] + ' (visible)', p, 1.4, {name: cNames[i], value: 'visible', how: 'In a Markov chain the state itself is what you observe.'}))
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const p = cA[i][j]
    if (!p && s.kind) continue
    const a = cpos[i], b = cpos[j]
    let via: XYZ[]
    if (i === j) {const out = [a[0] - CX, a[2] - CZ - 1], n = Math.hypot(out[0], out[1]); const ux = out[0] / n, uz = out[1] / n
      via = [[a[0] + ux * 3.6 - uz * 1.6, 1.4, a[2] + uz * 3.6 + ux * 1.6], [a[0] + ux * 3.6 + uz * 1.6, 1.4, a[2] + uz * 3.6 - ux * 1.6]]}
    else {const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, ex = b[0] - a[0], ez = b[2] - a[2], n = Math.hypot(ex, ez)
      via = [[mx - ez / n * .9, 1.4, mz + ex / n * .9]]}
    paths.push({id: 'c-' + i + j, from: R('C' + i), to: R('C' + j), via, strength: .2 + .8 * p, flow: p > 0,
      detail: () => ({name: 'P(' + cNames[j] + ' | ' + cNames[i] + ')', value: fmt(p), how: s.kind ? 'Finite state machine: one certain next state.' : 'SLP3 Fig. A.1a. Arcs leaving a state sum to 1.'})})
    const lab = i === j ? via[0].map((v, k) => (v + via[1][k]) / 2) as XYZ : via[0]
    notes.push({id: 'C0', at: lab, text: fmt(p, 2), kind: 'tag', px: 'C0', min: 10, priority: 5})
  }
  cpos.forEach((p, i) => notes.push({id: 'C' + i, at: p, text: cNames[i], kind: 'big', px: 'C' + i, min: 8, priority: 10}))
  const seqs = [[0, 0, 0, 0], [1, 0, 1, 0]], sp = seqs.map(q => chainProb(cPi, cA, q)), top = Math.max(.0216, ...sp)
  blocks.push({id: 'Cq', label: 'Two weather sequences', color: hue, quantity: 'custom', tint: () => hue, max: 1, at: [CX + 13, 0, CZ + 1], size: [4, 1.4], cols: 2, gap: .35,
    values: sp, height: (_, v) => Math.max(.04, v / top * 5), priority: 4,
    detail: k => ({name: k ? 'cold hot cold hot' : 'hot hot hot hot', value: fmt(sp[k]),
      how: 'π × the transitions along the sequence: ' + [cPi[seqs[k][0]], ...seqs[k].slice(1).map((q, t) => cA[seqs[k][t]][q])].map(x => fmt(x)).join(' × ') + '. Exercise A.2 / A.3.', source: 'SLP3 §A.1'})})
  sp.forEach((p, k) => notes.push({id: 'Cq', at: [CX + 12 + 2 * k, Math.max(.04, p / top * 5) + .55, CZ + 1], text: fmt(p), kind: 'value', px: 'Cq', min: 8, priority: 6}))
  notes.push({id: 'Cq', at: [CX + 12, .1, CZ + 2.5], text: 'HHHH', kind: 'axis', px: 'Cq', min: 8})
  notes.push({id: 'Cq', at: [CX + 14, .1, CZ + 2.5], text: 'CHCH', kind: 'axis', px: 'Cq', min: 8})
  g(groups, 'C', 'C0', 'C1', 'C2', 'Cq')

  // ---------------------------------------------------------------- 3  every hidden path, and the cost of enumerating them
  const EX = -21, EZ = 18
  const enumRows = T <= 6 ? enumerate(s.obs, m, skip) : []
  if (enumRows.length) {
    const n = enumRows.length, unit = 6 / r.L, best = enumRows.reduce((b, p, k) => p.joint > enumRows[b].joint ? k : b, 0)
    blocks.push({id: 'E', label: 'Every hidden path · Pr[O, Q | λ]', color: hue, quantity: 'custom', max: 1, at: [EX, 0, EZ], size: [16, 1.4], cols: n, gap: n > 16 ? .2 : .3,
      tint: k => k === s.hl ? (night ? '#FFC53D' : '#FFB800') : hue, values: enumRows.map(() => 1), height: k => Math.max(.03, enumRows[k].joint * unit), priority: 5,
      detail: k => {const p = enumRows[k]; return {name: 'Q = ' + p.name, value: fmt(p.joint, 6),
        how: 'Pr[Q] × Pr[O | Q] = ' + fmt(p.prior) + ' × ' + fmt(p.emit) + '. Pr[Q] = π' + p.q.slice(1).map((q, t) => '·a_' + S(p.q[t]) + S(q)).join('') + '; Pr[O | Q] = ' + p.q.map((q, t) => 'b_' + S(q) + '(' + s.obs[t] + ')').join('·') + ' (Eq. A.8).' + (k === best ? ' The tallest bar: Viterbi’s path.' : ''),
        source: 'SLP3 §A.3'}}})
    blocks.push({id: 'Es', label: 'Sum of all paths', color: hue, quantity: 'custom', tint: () => night ? '#5C609E' : '#A3A6D6', max: 1, at: [EX + 10, 0, EZ], size: [1.6, 1.6], cols: 1, gap: 0, values: [1], height: () => r.L * unit, priority: 5,
      detail: () => ({name: 'Σ_Q Pr[O, Q | λ]', value: fmt(r.L, 8), how: 'Adding all ' + n + ' bars gives exactly the forward total ' + fmt(r.L, 8) + ' (Eq. A.10), with ' + n + ' products of ' + (2 * T) + ' factors instead of the trellis’ ' + 4 * T + ' multiplications.'})})
    if (n <= 16) enumRows.forEach((p, k) => {
      const x = EX - 8 + (k + .5) * 16 / n
      notes.push({id: 'E', at: [x, .1, EZ + 1.3], text: p.name, kind: 'axis', px: 'E', min: 6, priority: 3})
      if (n <= 8) notes.push({id: 'E', at: [x, p.joint * unit + .5, EZ], text: fmt(p.joint, 3), kind: 'value', px: 'E', min: 6, priority: 4})
    })
    const bx = EX - 8 + (best + .5) * 16 / n
    marks.push({id: 'E', pts: [[bx, enumRows[best].joint * unit + 1.25, EZ], [bx, enumRows[best].joint * unit + .3, EZ]], kind: 'arrow', color: 'ink', width: 1.6})
    notes.push({id: 'E', at: [bx, enumRows[best].joint * unit + 1.85, EZ], text: 'max = Viterbi', kind: 'tag', priority: 9})
    notes.push({id: 'Es', at: [EX + 10, r.L * unit + .6, EZ], text: 'Σ = ' + fmt(r.L), kind: 'tag', priority: 10, color: 'hue'})
    if (s.hl >= 0 && s.hl < n) {
      const q = enumRows[s.hl].q
      const pts: XYZ[] = [[X(0), BASE.F + 3.6, Z.F + THICK / 2 + .4], ...q.map((qi, t) => [X(t + 1), rowY('F', qi), Z.F + THICK / 2 + .4] as XYZ), [X(T + 1), BASE.F + 3.6, Z.F + THICK / 2 + .4]]
      marks.push({id: 'F-H', pts, kind: 'line', color: 'focus', width: 4})
    }
  } else {
    blocks.push({id: 'E', label: 'Every hidden path', color: hue, quantity: 'rest', at: [EX, 0, EZ], size: [16, 1.4], cols: 1, gap: 0, values: [0], thickness: .1,
      detail: () => ({name: 'Paths', value: (2 ** T).toLocaleString(), how: 'Too many to draw: shorten the diary to 6 days or fewer.'})})
    notes.push({id: 'E', at: [EX, .3, EZ], text: 2 ** T + ' paths: shorten the diary to ≤ 6 days to list them', kind: 'tag', priority: 6})
    blocks.push({id: 'Es', label: 'Sum of all paths', color: hue, quantity: 'rest', at: [EX + 10, 0, EZ], size: [1.6, 1.6], cols: 1, gap: 0, values: [r.L], height: () => 6,
      detail: () => ({name: 'Σ_Q Pr[O, Q | λ]', value: fmt(r.L, 8), how: 'Equals the forward total.'})})
  }
  // cost: N^T paths against N²T trellis multiplications, log scale
  const KT = 12, nT = Array.from({length: KT}, (_, k) => 2 ** (k + 1)), dT = Array.from({length: KT}, (_, k) => 4 * (k + 1))
  const lh = (x: number) => .15 + Math.log10(x) * 1.6
  for (const [id, vals, z, name] of [['Xn', nT, EZ + 4.2, 'Paths to enumerate · N^T'], ['Xd', dT, EZ + 6.2, 'Trellis work · N²T']] as const) {
    blocks.push({id, label: name, color: hue, quantity: 'custom', max: 1, tint: k => id === 'Xn' ? (k + 1 === T ? (night ? '#C9C4BA' : '#5E5A53') : SLATE) : (k + 1 === T ? hue : (night ? '#5C609E' : '#A3A6D6')), at: [EX, 0, z], size: [16, 1.2], cols: KT, gap: .3,
      values: vals.map(() => 1), height: k => lh(vals[k]), priority: 2,
      detail: k => ({name: (id === 'Xn' ? 'N^T' : 'N²T') + ' at T = ' + (k + 1), value: vals[k].toLocaleString(),
        how: id === 'Xn' ? '2 states, ' + (k + 1) + ' days: ' + vals[k].toLocaleString() + ' hidden paths, each a product of ' + 2 * (k + 1) + ' numbers. Log scale.' :
          'The trellis does N² = 4 products per day: ' + vals[k] + ' in all. Log scale.', source: 'SLP3 §A.3'})})
    notes.push({id, at: [EX - 8.8, .4, z], text: id === 'Xn' ? 'N^T' : 'N²T', kind: 'axis', priority: 6, px: id, min: 6, dx: -14})
  }
  notes.push({id: 'Xn', at: [EX + 8 - 16 / KT / 2, lh(nT[KT - 1]) + .5, EZ + 4.2], text: '4,096', kind: 'value', priority: 5, px: 'Xn', min: 6})
  notes.push({id: 'Xd', at: [EX + 8 - 16 / KT / 2, lh(dT[KT - 1]) + .5, EZ + 6.2], text: '48', kind: 'value', priority: 5, px: 'Xd', min: 6})
  g(groups, 'E', 'E', 'Es'); g(groups, 'X', 'Xn', 'Xd')

  // ---------------------------------------------------------------- 5  Baum–Welch: E-step counts, M-step parameters, likelihood
  const em = trace(s), k = Math.max(0, Math.min(60, s.iter)), step = em[k]
  const ref = s.data === 0 ? EISNER : null
  const vis = s.data === 1 && s.visible ? countVisible(bwData(s), D.pages.weather.map((w: string) => [...w].map(ch => 'HC'.indexOf(ch)))) : null
  const shown = vis ? vis.m : ref ? align(step.m, ref).m : step.m
  const restarts = Array.from({length: 24}, (_, j) => ({k: j + 1, ll: trace(s, j + 1)[60].ll})).sort((a, b) => a.ll - b.ll)
  const lls = em.map(e => e.ll), lo = Math.min(lls[0], ...restarts.map(x => x.ll)), hi = Math.max(...lls, ...restarts.map(x => x.ll))
  const llh = (x: number) => .25 + 5.5 * (x - lo) / ((hi - lo) || 1)
  const WX = 39
  blocks.push({id: 'Wll', label: 'log Pr[O | λ] per iteration', color: hue, quantity: 'custom', max: 1, at: [WX, 0, -9], size: [22, 1.2], cols: 61, gap: .25,
    tint: j => j <= k ? (j === k ? (night ? '#D6D8FF' : '#262966') : hue) : (night ? '#34375E' : '#CDCFEA'), values: lls.map(() => 1), height: j => llh(lls[j]), priority: 5,
    detail: j => ({name: 'Iteration ' + j, value: 'log Pr[O | λ] = ' + lls[j].toFixed(3), how: j ? 'After ' + j + ' E- and M-steps. Never lower than the iteration before (EM).' : 'The starting guess.', source: 'SLP3 §A.5'})})
  blocks.push({id: 'Wr', label: 'Final log-likelihood of 24 random starts', color: hue, quantity: 'custom', max: 1, at: [WX, 0, -15.5], size: [22, 1.2], cols: 24, gap: .3,
    tint: j => restarts[j].k === s.init ? hue : SLATE, values: restarts.map(() => 1), height: j => llh(restarts[j].ll), priority: 3,
    detail: j => ({name: 'Start ' + restarts[j].k, value: restarts[j].ll.toFixed(3), how: '60 Baum–Welch iterations from random A, B, π. Different starts stop on different hills: keep the best (slide 33).'})})
  const mat = (id: string, label: string, at: XYZ, vals: number[], cols: number, scale: number, how: (j: number) => string, name: (j: number) => string, truthVals?: number[]) => {
    blocks.push({id, label, color: hue, quantity: 'custom', max: 1, tint: () => hue, at, size: [cols * 1.7, 2 * 1.7], cols, gap: .32, values: vals.map(() => 1),
      height: j => Math.max(.04, vals[j] * scale), priority: 4, detail: j => ({name: name(j), value: fmt(vals[j]), how: how(j)})})
    notes.push({id, at: [at[0], .05, at[2] + 2.6], text: label, kind: 'axis', priority: 8})
    notes.push({id, at: [at[0] - cols * .85 - .5, .05, at[2] - .85], text: 'H', kind: 'axis', priority: 7, px: id, min: 14})
    notes.push({id, at: [at[0] - cols * .85 - .5, .05, at[2] + .85], text: 'C', kind: 'axis', priority: 7, px: id, min: 14})
    vals.forEach((v, j) => {
      const x = at[0] + ((j % cols) - (cols - 1) / 2) * 1.7, z = at[2] + (Math.floor(j / cols) - .5) * 1.7
      notes.push({id, at: [x, Math.max(.04, v * scale) + .5, z], text: fmt(v, 2), kind: 'value', px: id, min: 10, priority: 5})
      if (truthVals) marks.push({id, pts: [[x - .55, truthVals[j] * scale, z], [x + .55, truthVals[j] * scale, z]], kind: 'line', color: 'ink', width: 2})
    })
  }
  const P = shown
  mat('Wpi', 'π', [WX - 9, 0, 2], P.pi, 1, 4, () => 'Pr[q₀ = i | O]: the posterior of the first day (slide 31).', j => 'π_' + S(j), ref?.pi)
  mat('WA', 'A · to H, C', [WX - 4.5, 0, 2], P.A.flat(), 2, 4, j => 'Expected i→j transitions / expected departures from i (Eq. A.23).', j => 'a_' + S(j >> 1) + S(j & 1), ref?.A.flat())
  mat('WB', 'B · count 1 2 3', [WX + 2.5, 0, 2], P.B.flat(), 3, 4, j => 'Expected days in state i showing count k / expected days in i (Eq. A.28).', j => 'b_' + S(Math.floor(j / 3)) + '(' + (j % 3 + 1) + ')', ref?.B.flat())
  const c = vis ? {pi: vis.m.pi, xi: vis.counts.A, emit: vis.counts.B} : step.counts!
  const cAligned = ref && align(step.m, ref).swapped
  const sw = <V,>(rows: V[]) => cAligned ? [rows[1], rows[0]] : rows
  const xiC = sw(c.xi).map(row => cAligned ? [row[1], row[0]] : row).flat(), emC = sw(c.emit).flat()
  const cmax = Math.max(...xiC, ...emC, 1)
  mat('Wxi', 'Σ ξ · i→j', [WX - 4.5, 0, 9.5], xiC, 2, 4 / cmax, j => 'Σ_t ξ_t(i, j): how many i→j steps the diary is expected to contain, given λ now (Eq. A.17–A.22).', j => 'Σ ξ(' + S(j >> 1) + ',' + S(j & 1) + ')')
  mat('Wem', 'Σ γ · by count', [WX + 2.5, 0, 9.5], emC, 3, 4 / cmax, j => 'Σ over days with count k of γ_t(i): expected days in state i that showed k (Eq. A.25–A.28).', j => 'Σ γ(' + S(Math.floor(j / 3)) + ', ' + (j % 3 + 1) + ')')
  mat('Wg0', 'γ₀', [WX - 9, 0, 9.5], sw(c.pi), 1, 4, () => 'γ₀(i), averaged over sequences.', j => 'γ₀(' + S(j) + ')')
  // the M-step arrows: counts become parameters
  for (const [a, b] of [['Wg0', 'Wpi'], ['Wxi', 'WA'], ['Wem', 'WB']]) paths.push({id: 'w-' + a, from: R(a), to: R(b), strength: .7})
  paths.push({id: 'w-loop', from: R('WB'), to: R('Wll', k), via: [[WX + 8, 2, -3]], strength: .5})
  notes.push({id: 'Wll', at: [WX - 11.8, .5, -9], text: 'log Pr[O|λ]', kind: 'axis', priority: 6, dx: -40})
  notes.push({id: 'Wll', at: [WX - 11 + 22 * (k + .5) / 61, llh(lls[k]) + .7, -9], text: 'it ' + k + ' · ' + lls[k].toFixed(2), kind: 'tag', priority: 9})
  notes.push({id: 'Wr', at: [WX - 11.8, .5, -15.5], text: '24 starts', kind: 'axis', priority: 5, dx: -40})
  notes.push({id: 'Wr', at: [WX + 11, llh(restarts[23].ll) + .7, -15.5], text: 'best ' + restarts[23].ll.toFixed(2), kind: 'tag', priority: 6})
  notes.push({id: 'Wxi', at: [WX - 1, .2, 12.6], text: 'E-step: expected counts', kind: 'tag', priority: 7, color: 'hue'})
  notes.push({id: 'WA', at: [WX - 1, .2, 4.9], text: 'M-step: λ = counts ÷ totals', kind: 'tag', priority: 7, color: 'hue'})
  if (vis) notes.push({id: 'WA', at: [WX + 2, 6.6, 2], text: 'weather visible: plain counts, no EM', kind: 'tag', priority: 12, color: 'hue'})
  g(groups, 'W', 'Wll', 'Wr', 'Wpi', 'WA', 'WB', 'Wxi', 'Wem', 'Wg0')

  // ---------------------------------------------------------------- zones, route
  const zones: Zone[] = [
    {id: 'zone-chain', title: 'Markov chain', at: [CX, 0, CZ + 9.5], step: 'Tomorrow depends on today'},
    {id: 'zone-model', title: 'The model λ', at: [MX, 0, MZ + 11.6], step: 'Behind the glass'},
    {id: 'zone-paths', title: 'Every hidden path', at: [EX, 0, EZ + 9], step: 'Add up every story'},
    {id: 'zone-trellis', title: 'The trellis', at: [0, 0, 13.6], step: 'Fold the paths into a lattice'},
    {id: 'zone-learn', title: 'Baum–Welch', at: [WX - 5, 0, 14.6], step: 'Count what you cannot see'},
  ]
  const route: XYZ[] = [[CX + 7, .05, CZ + 9.5], [CX + 7, .05, MZ - 9], [MX + 12, .05, MZ + 11.6], [EX - 6, .05, EZ + 9], [-9, .05, 13.6], [9, .05, 13.6], [WX - 18, .05, 14.6]]
  void truth
  return {blocks, paths, notes, marks, zones, route, groups, r, rv, model: m, T, cur, em, restarts, enumRows, bwBest: hi}
}
