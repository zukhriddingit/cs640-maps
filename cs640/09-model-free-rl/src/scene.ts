// Builds the whole drafting table for one State. Pure: takes numbers from live.ts, returns blocks, paths and
// the annotations the overlay draws (notes, 3D segments, polylines, charts on standing boards, zone names).
import type {Block, Path, XYZ, Detail} from '../../../engine/types.ts'
import {ACTIONS, ARROWS, CLIFF, WALL, GOAL, START, PLAIN, drive, predictedTotal, driveErrors, walkTruth, WALK,
  predictorEpisodes, certaintyEquivalence, batchMC, fmt, trim, acts, move, METHOD_NAME, smooth, legs, type Grid, type Learner} from './rl.ts'
import {landscape, duel, walk, office, bias, fig63, METHODS, type State} from './live.ts'

export const PLUM = '#8A3F7A', PLUM_NIGHT = '#CE8FC0', VERMILION = '#E2452B'
export type Note = {id: string, at: XYZ, text: string, kind: 'title' | 'value' | 'tag' | 'small' | 'glyph' | 'big',
  color?: string, priority?: number, overview?: boolean, onlyOverview?: boolean, dy?: number, dx?: number, minPx?: number, border?: string}
export type Seg = {id: string, from: XYZ, to: XYZ, color: string, width?: number, dash?: number[], arrow?: boolean, overview?: boolean}
export type Poly = {id: string, pts: XYZ[], color: string, width?: number, arrow?: boolean, dash?: number[], halo?: boolean}
export type Curve = {pts: [number, number][], color: string, width?: number, dash?: number[], label?: string, upto?: number}
export type Chart = {id: string, x: [number, number], y: [number, number], xTicks: number[], yTicks: number[], xLabel: string, yLabel: string,
  curves: Curve[], title: string, source?: string, hlines?: {y: number, label: string, color?: string}[], fx?: (v: number) => string, fy?: (v: number) => string, cursor?: number}
export type Zone = {id: string, title: string, at: XYZ, step: string, n: number}
export type Scene = {blocks: Block[], paths: Path[], notes: Note[], segs: Seg[], polys: Poly[], charts: Chart[], zones: Zone[],
  groups: Record<string, string[]>, status: Record<string, string>, land: ReturnType<typeof landscape>, lastUpdate?: Learner['last'], duelTables: Record<string, {acts: boolean[], best: number[], path: Set<number>}>}

// Places on the table. Back row: prediction (one number per state). Front row: control (four per state).
// Every bar group has its board beside it, never behind it, so no bar hides a curve.
export const ZONE = {
  backups: [-34, 0, -48] as XYZ, drive: [4, 0, -48] as XYZ, office: [31, 0, -48] as XYZ,
  walk: [-36, 0, -20] as XYZ, walkWall: [-10, 0, -20] as XYZ, pred: [10, 0, -20] as XYZ,
  land: [-26, 0, 10] as XYZ, duel: [14, 0, 8] as XYZ, duelWall: [37, 0, 4] as XYZ,
  bias: [-20, 0, 38] as XYZ, biasWall: [8, 0, 35] as XYZ, after: [31, 0, 41] as XYZ
}
export const CELL = 4.6          // landscape cell (three sub-cells)
export const QH = 8.5            // tallest landscape bar
const SRC = {SB61: 'S&B §6.1', SB62: 'S&B §6.2 · Ex. 6.2', SB63: 'S&B §6.3', SB64: 'S&B §6.4', SB65: 'S&B §6.5', SB66: 'S&B §6.6', SB67: 'S&B §6.7', SB68: 'S&B §6.8'}

export function build(s: State, night = false): Scene {
  const blocks: Block[] = [], paths: Path[] = [], notes: Note[] = [], segs: Seg[] = [], polys: Poly[] = [], charts: Chart[] = []
  const groups: Record<string, string[]> = {}, status: Record<string, string> = {}
  const ink = night ? '#ECE8DF' : '#1C1B19', rest = night ? '#262A30' : '#FFFFFF', dim = night ? '#9A968D' : '#6B675F'
  const plum = night ? PLUM_NIGHT : PLUM, cliffTint = night ? '#4B302C' : '#F5D6CE', wallTint = night ? '#3A3F47' : '#FFFFFF'
  const plumPale = night ? '#5A3552' : '#EBD7E6', mcGrey = night ? '#8F8A80' : '#77726A'
  const add = (g: string, b: Block) => {blocks.push(b); (groups[g] ??= []).push(b.id)}
  const note = (n: Note) => notes.push(n)
  /** A flat-tinted block: constant values so the engine does not dim the tint; real numbers live in closures. */
  const flat = (id: string, label: string, at: XYZ, size: [number, number], cols: number, n: number, tint: (i: number) => string,
    height: ((i: number) => number) | undefined, detail: (i: number) => Detail, opt: Partial<Block> = {}): Block =>
    ({id, label, at, size, cols, values: new Float64Array(n).fill(1), quantity: 'custom', color: plum, tint: i => tint(i), height: height ? i => height(i) : undefined,
      detail, gap: .12, ...opt})
  const board = (g: string, id: string, label: string, at: XYZ, w: number, h: number, detail: () => Detail, source: string) =>
    add(g, flat(id, label, [at[0], h / 2, at[2]], [w, h], 1, 1, () => rest, undefined, () => detail(), {plane: 'xy', thickness: .35, gap: 0, source}))
  const sphere = (g: string, id: string, label: string, at: XYZ, d: number, tint: string, detail: () => Detail, source?: string) =>
    add(g, flat(id, label, at, [d, d], 1, 1, () => tint, undefined, () => detail(), {shape: 'sphere', thickness: d, gap: 0, source}))

  // ================================================================ zone 4 · the Q landscape (landmark)
  const LD = landscape(s), {L, g, vi, lo, hi} = LD
  const [lx, , lz] = ZONE.land, W = g.cols * CELL, D = g.rows * CELL, sub = CELL / 3
  const hOf = (q: number) => .18 + QH * (Math.max(lo, Math.min(hi, q)) - lo) / (hi - lo || 1)
  const val = (i: number) => L.value(i)
  const greedy = (st: number) => {const v = [0, 1, 2, 3].map(a => val(4 * st + a)); const m = Math.max(...v); return v.map(x => x === m)}
  const armOf = (R: number, C: number) => {
    const r = Math.floor(R / 3), c = Math.floor(C / 3), sr = R % 3, sc = C % 3, st = r * g.cols + c
    const a = sr === 0 && sc === 1 ? 0 : sr === 1 && sc === 2 ? 1 : sr === 2 && sc === 1 ? 2 : sr === 1 && sc === 0 ? 3 : sr === 1 && sc === 1 ? 4 : -1
    return {st, a}
  }
  const qcols = g.cols * 3
  const qSpec = (i: number) => armOf(Math.floor(i / qcols), i % qcols)
  const qHeight = (i: number) => {
    const {st, a} = qSpec(i), kind = g.cells[st]
    if (a === 4) return kind === WALL ? 3.2 : kind === CLIFF ? .05 : .3
    if (a < 0) return .08
    if (kind === GOAL) return hOf(g.goal)
    if (!acts(g, st)) return .08
    return hOf(val(4 * st + a))
  }
  const qTint = (i: number) => {
    const {st, a} = qSpec(i), kind = g.cells[st]
    if (a === 4) return kind === CLIFF ? cliffTint : kind === GOAL ? plum : kind === WALL ? wallTint : rest
    if (a < 0) return kind === CLIFF ? cliffTint : rest
    if (kind === GOAL) return plumPale
    if (!acts(g, st)) return kind === CLIFF ? cliffTint : rest
    const q = val(4 * st + a)
    if (q < lo) return VERMILION
    return greedy(st)[a] && L.updates > 0 ? plum : rest
  }
  const stateName = (st: number) => '(' + (Math.floor(st / g.cols) + 1) + ',' + (st % g.cols + 1) + ')'
  const lastU = L.last && L.updates ? L.last : undefined
  add('land', flat('qgrid', 'Q table', [lx, 0, lz], [W, D], qcols, qcols * g.rows * 3, qTint, qHeight, i => {
    const {st, a} = qSpec(i), kind = g.cells[st], where = 'cell ' + stateName(st)
    if (a < 0) return {name: where, value: ['plain', 'cliff', 'wall', 'goal', 'start'][kind], how: 'Board surface between the four action bars.'}
    if (a === 4) return {name: where, value: ['plain', 'cliff', 'wall', 'goal (final state)', 'start'][kind],
      how: kind === CLIFF ? 'Stepping in pays ' + g.cliff + ' and sends you back to the start (S&B Ex. 6.6).' : kind === WALL ? 'Blocked: a move into it leaves you where you were, still paying ' + g.step + '.' :
        kind === GOAL ? 'Final state: its Q row is set to its reward, ' + g.goal + ', before learning starts (slide 25), and never changes.' : 'Visited ' + [0, 1, 2, 3].reduce((n, b) => n + L.visits[4 * st + b], 0) + ' times so far.'}
    if (kind === GOAL) return {name: 'Q[goal, ' + ACTIONS[a] + ']', value: trim(g.goal), how: 'Final state, initialised to its reward and never updated (slide 25).'}
    if (!acts(g, st)) return {name: where, value: '—', how: 'No actions here.'}
    const q = val(4 * st + a), o = move(g, st, a)
    const how = (s.method === 3 ? 'Average of Q1 and Q2 (Double Q-learning). ' : '') + 'Updated ' + L.visits[4 * st + a] + ' times. Moving ' + ACTIONS[a] + ' pays ' + o.r + (o.fell ? ' and drops you back at the start' : '') +
      '. Value iteration with the true model gives q* = ' + trim(vi.q[4 * st + a]) + '.' + (q < lo ? ' Below the drawn scale (' + trim(lo) + '); the bar is clipped and marked in vermilion.' : '')
    return {name: 'Q[' + stateName(st) + ', ' + ACTIONS[a] + ']', value: trim(q), how,
      inputs: lastU && lastU.s === st && lastU.a === a ? [{id: 'qgrid', index: idxOf(lastU.t, 4)}] : undefined}
  }, {gap: .1, source: 'Slides 25–26 · S&B §6.5', priority: 5}))
  function idxOf(st: number, a: number) {
    const r = Math.floor(st / g.cols), c = st % g.cols
    const [sr, sc] = a === 0 ? [0, 1] : a === 1 ? [1, 2] : a === 2 ? [2, 1] : a === 3 ? [1, 0] : [1, 1]
    return (3 * r + sr) * qcols + 3 * c + sc
  }
  const cellXZ = (st: number, a = 4): [number, number] => {
    const r = Math.floor(st / g.cols), c = st % g.cols
    const [sr, sc] = a === 0 ? [0, 1] : a === 1 ? [1, 2] : a === 2 ? [2, 1] : a === 3 ? [1, 0] : [1, 1]
    return [lx - W / 2 + c * CELL + (sc + .5) * sub, lz - D / 2 + r * CELL + (sr + .5) * sub]
  }
  // the axis post: real Q values on a ruler at the left end
  add('land', flat('qaxis', 'Q scale', [lx - W / 2 - 1.6, 0, lz - D / 2 + .6], [.5, .5], 1, 1, () => rest, () => QH + .4,
    () => ({name: 'Drawn range', value: trim(lo) + ' to ' + trim(hi), how: 'Bar height is Q, linear between these values. The range comes from q* of the current grid (value iteration with the true model), so it does not move while you learn. Values below it are clipped and drawn vermilion.'})))
  {
    const tick = (v: number) => {
      const y = hOf(v), x = lx - W / 2 - 1.6, z = lz - D / 2 + .6
      segs.push({id: 'qaxis', from: [x, y, z], to: [x + .7, y, z], color: ink, width: 1.2})
      note({id: 'qaxis', at: [x - .5, y, z], text: trim(v, 1), kind: 'small', dx: -16, priority: 3})
    }
    const span = hi - lo, stepT = span > 60 ? 20 : span > 24 ? 10 : span > 10 ? 5 : span > 4 ? 1 : .5
    for (let v = Math.ceil(lo / stepT) * stepT; v <= hi + 1e-9; v += stepT) tick(v)
    note({id: 'qaxis', at: [lx - W / 2 - 1.6, QH + 1.6, lz - D / 2 + .6], text: 'Q value', kind: 'tag', priority: 4})
  }
  // greedy path on the table
  const gp = greedyPathOf(g, val)
  if (L.updates > 0) polys.push({id: 'qgrid', pts: gp.path.map(st => {const [x, z] = cellXZ(st); return [x, Math.max(...[0, 1, 2, 3].map(a => qHeight(idxOf(st, a)))) + .5, z] as XYZ}), color: plum, width: 3, arrow: true, halo: true})
  // the trajectory: this episode so far, or the last finished one
  {
    const cur = L.trail.length > 1, tr = (cur ? L.trail : L.lastTrail).slice(-160)
    if (tr.length > 1) {
      const top = (st: number) => g.cells[st] === GOAL ? hOf(g.goal) : Math.max(...[0, 1, 2, 3].map(a => qHeight(idxOf(st, a))))
      polys.push({id: 'qgrid', pts: tr.map((st, k) => {const [x, z] = cellXZ(st); const j = (k % 5 - 2) * .12; return [x + j, top(st) + .25, z + j] as XYZ}), color: ink, width: 1.3, dash: [3, 3]})
    }
    const head = METHOD_NAME[METHODS[s.method]] + '  ·  episode ' + (L.episode + 1) + '  ·  ' + L.updates.toLocaleString() + ' updates'
    note({id: 'qgrid', at: [lx, QH + 2.6, lz - D / 2], text: head, kind: 'big', priority: 10})
    note({id: 'qgrid', at: [lx, QH + 1.2, lz - D / 2], text: (cur ? 'dashed: this episode so far, ' + (L.trail.length - 1) + ' steps' : L.lastTrail.length > 1 ? 'dashed: the last episode, ' + (L.lastTrail.length - 1) + ' steps' : '') + (L.updates ? '   ·   purple: greedy actions and path' : ''), kind: 'small', priority: 9})
  }
  // a marker over the goal, so views can be framed on it
  {
    const gi = g.cells.indexOf(GOAL)
    if (gi >= 0) {const [x, z] = cellXZ(gi); sphere('land', 'goalMark', 'Goal', [x, hOf(g.goal) + 1.6, z], 1.1, plum, () => ({name: 'Goal ' + stateName(gi), value: 'reward ' + g.goal, how: 'Final state. Its Q row is fixed at its reward (slide 25); values spread backward from here.'}))}
  }
  // the agent
  {
    const [x, z] = cellXZ(L.s)
    sphere('land', 'agent', 'Agent', [x, 1.1, z], 1.3, plum, () => ({name: 'Agent at ' + stateName(L.s), value: 'episode ' + (L.episode + 1) + ', step ' + (L.epLen + 1),
      how: 'Behaves ε-greedily: with probability ' + s.eps + ' a random action, otherwise the action with the largest ' + (s.method === 3 ? 'Q1 + Q2' : 'Q') + '. Return so far this episode: ' + L.ret + '.'}))
  }
  // labels: start, goal, cliff
  {
    const sIdx = g.cells.indexOf(START), gIdx = g.cells.indexOf(GOAL)
    if (sIdx >= 0) {const [x, z] = cellXZ(sIdx); note({id: 'qgrid', at: [x, .6, z + CELL / 2 + .9], text: 'S', kind: 'glyph', overview: true, priority: 6})}
    if (gIdx >= 0) {const [x, z] = cellXZ(gIdx); note({id: 'qgrid', at: [x, .6, z + CELL / 2 + .9], text: 'G', kind: 'glyph', overview: true, priority: 6})}
    const cliffs = g.cells.map((k, i) => k === CLIFF ? i : -1).filter(i => i >= 0)
    if (cliffs.length) {
      const xs = cliffs.map(i => cellXZ(i)[0]), zs = cliffs.map(i => cellXZ(i)[1])
      note({id: 'qgrid', at: [(Math.min(...xs) + Math.max(...xs)) / 2, .3, Math.max(...zs) + CELL / 2 + .9], text: 'the cliff  ·  ' + g.cliff + ', back to S', kind: 'tag', overview: false, priority: 5, color: VERMILION})
    }
  }
  // the most recent update, drawn on its own bar: estimate, target, TD error, new estimate
  if (lastU) {
    const u = lastU, [ax, az] = cellXZ(u.s, u.a), [sx, sz] = cellXZ(u.s), [tx, tz] = cellXZ(u.t)
    const yOld = hOf(u.old), yT = hOf(u.target), yNew = hOf(u.updated)
    const w = sub * .62
    for (const [y, col, dash] of [[yT, plum, [5, 4]], [yOld, dim, [2, 3]]] as const)
      polys.push({id: 'qgrid', pts: [[ax - w, y, az - w], [ax + w, y, az - w], [ax + w, y, az + w], [ax - w, y, az + w], [ax - w, y, az - w]], color: col, width: 2, dash: dash as unknown as number[]})
    segs.push({id: 'qgrid', from: [ax + w + .25, yOld, az], to: [ax + w + .25, yT, az], color: VERMILION, width: 3, arrow: true})
    const hop = Math.max(yOld, yT, 1) + 3.2
    polys.push({id: 'qgrid', pts: [[sx, .9, sz], [(sx + tx) / 2, hop, (sz + tz) / 2], [tx, .9, tz]].map(p => p as XYZ), color: ink, width: 1.6, arrow: true, dash: [6, 4]})
    note({id: 'qgrid', at: [ax, Math.max(yT, yOld) + 1.1, az], text: 'δ = ' + trim(u.delta), kind: 'tag', color: VERMILION, border: VERMILION, priority: 9})
    note({id: 'qgrid', at: [(sx + tx) / 2, hop + .9, (sz + tz) / 2], text: ACTIONS[u.a] + ' · r = ' + u.r + (u.fell ? ' · fell' : '') + (u.explored ? ' · explored' : ''), kind: 'tag', priority: 8})
    void yNew
  }
  status.land = LD.goalReachable ? '' : 'The goal cannot be reached from S: values keep falling.'

  // ================================================================ zone 1 · backups without and with a model
  const WK = walk(s)
  /** A white bar group with a coloured cap: the cap block is a little narrower and 0.3 taller, so only its top shows. */
  const capped = (g: string, id: string, label: string, at: XYZ, size: [number, number], cols: number, n: number, h: (i: number) => number,
    cap: (i: number) => string | undefined, detail: (i: number) => Detail, opt: Partial<Block> = {}) => {
    add(g, flat(id, label, at, size, cols, n, () => rest, h, detail, opt))
    const gap = opt.gap ?? .12, dx = size[0] / cols
    add(g, flat(id + 'Cap', label, at, size, cols, n, i => cap(i) ?? rest, i => cap(i) ? Math.max(.32, h(i) + .3) : .02, detail,
      {...opt, gap: 1 - (1 - gap) * dx * .86 / dx}))
  }
  {
    const [bx, , bz] = ZONE.backups, V = WK.td, top = 11.5
    const vName = (k: number) => k < 0 || k > 4 ? 'T' : WALK[k]
    const vv = (k: number) => k < 0 || k > 4 ? 0 : V[k]
    const node = (id: string, k: number, at: XYZ, d: number, sampled: boolean) => {
      const term = k < 0 || k > 4
      if (term) add('backups', flat(id, 'Terminal', at, [d * .7, d * .7], 1, 1, () => k > 4 ? plumPale : rest, undefined, () => ({name: 'Terminal', value: k > 4 ? 'reward +1 on entry' : 'reward 0 on entry', how: 'The walk stops. A terminal state has value 0.'}), {thickness: d * .7, plane: 'xy', gap: 0}))
      else sphere('backups', id, 'State ' + WALK[k], at, d, rest, () => ({name: 'v_WIP(' + WALK[k] + ')', value: trim(V[k], 3),
        how: 'The current TD estimate from the random walk (' + s.wEp + ' walks, α = ' + s.aTD + '). True value ' + (k + 1) + '/6 = ' + trim(walkTruth[k], 3) + '.' + (sampled ? ' This node was sampled.' : '')}), SRC.SB61)
      note({id, at: [at[0] + d * .5 + .5, at[1], at[2]], text: vName(k) + (term ? '' : '  ' + trim(V[k], 2)), kind: 'small', priority: 4, dx: 22})
    }
    const edge = (id: string, from: string, to: string, label: string) => {
      paths.push({id, from: {id: from}, to: {id: to}, color: plum, label, detail: () => ({name: label, value: '', how: 'Values back up along this edge, from the lower node to the one above.'})});
      (groups.backups ??= []).push(id)
    }
    const dx = bx - 11, ex = bx, mx = bx + 11, D0 = 2.9
    // DP: the model's full fan from C
    node('bDP0', 2, [dx, top, bz], D0, false); node('bDP1', 1, [dx - 3.8, 3, bz], D0, false); node('bDP2', 3, [dx + 3.8, 3, bz], D0, false)
    edge('eDP1', 'bDP1', 'bDP0', 'p = .5, r = 0'); edge('eDP2', 'bDP2', 'bDP0', 'p = .5, r = 0')
    note({id: 'bDP0', at: [dx - 2.6, 7.2, bz], text: '½', kind: 'small', priority: 5}); note({id: 'bDP0', at: [dx + 2.6, 7.2, bz], text: '½', kind: 'small', priority: 5})
    note({id: 'bDP0', at: [dx, top + 2.4, bz], text: 'Dynamic programming', kind: 'title', priority: 7})
    note({id: 'bDP0', at: [dx, .9, bz + 2.4], text: '½ v(B) + ½ v(D) = ' + trim(.5 * vv(1) + .5 * vv(3), 3), kind: 'tag', priority: 6})
    note({id: 'bDP0', at: [dx, .2, bz + 2.4], text: 'needs p(s′, r | s, a)', kind: 'small', priority: 5, color: VERMILION, dy: -18})
    // MC: one whole sampled episode from C (the latest walk of the random-walk zone)
    const ep = WK.last ?? [[2, 0, 3], [3, 0, 4], [4, 1, 5]] as [number, number, number][]
    const chain = [2, ...ep.map(x => x[2])].slice(0, 7), n = chain.length
    const stepY = (top - 2.4) / Math.max(1, n - 1), dm = n > 4 ? 1.8 : D0
    chain.forEach((k, j) => node('bMC' + j, k, [ex + (j % 2 ? 1.1 : -1.1) * (j ? 1 : 0), top - j * stepY, bz], j ? dm : D0, true))
    for (let j = 1; j < n; j++) edge('eMC' + j, 'bMC' + j, 'bMC' + (j - 1), 'sampled')
    const G = ep.reduce((a, x) => a + x[1], 0)
    note({id: 'bMC0', at: [ex, top + 2.4, bz], text: 'Monte Carlo', kind: 'title', priority: 7})
    note({id: 'bMC0', at: [ex, .9, bz + 2.4], text: 'G = ' + G + (ep.length > n - 1 ? '  (' + ep.length + ' steps)' : ''), kind: 'tag', priority: 6})
    note({id: 'bMC0', at: [ex, .2, bz + 2.4], text: 'waits for the end', kind: 'small', priority: 5, dy: -18})
    // TD: one sampled step and the estimate there
    const t1 = ep[0][2]
    node('bTD0', 2, [mx, top, bz], D0, false); node('bTD1', t1, [mx + (t1 > 2 ? 2.4 : -2.4), 3, bz], D0, true)
    edge('eTD1', 'bTD1', 'bTD0', 'sampled, r = 0')
    note({id: 'bTD0', at: [mx, top + 2.4, bz], text: 'TD(0)', kind: 'title', priority: 7})
    note({id: 'bTD0', at: [mx, .9, bz + 2.4], text: 'r + γ v(' + vName(t1) + ') = ' + trim(vv(t1), 3), kind: 'tag', priority: 6})
    note({id: 'bTD0', at: [mx, .2, bz + 2.4], text: 'samples and bootstraps', kind: 'small', priority: 5, dy: -18})
    add('backups', flat('bPlate', 'Backups', [bx, 0, bz + 1.2], [32, 5], 3, 3, i => i === 2 ? plumPale : rest, () => .3,
      i => ({name: ['Dynamic programming', 'Monte Carlo', 'TD(0)'][i] + ' backup of v(C)', value: '', how: ['Averages over every successor with the model’s probabilities (expected update).', 'Samples a whole episode and uses its return (sample update, no bootstrapping).', 'Samples one step and uses the estimate where it lands (sample update with bootstrapping).'][i]}), {gap: .06, source: SRC.SB61}))
  }

  // ================================================================ zone 2 · the drive home
  {
    const [dx0, , dz] = ZONE.drive, n = 6, sp = 4.4, KD = .24, x0 = dx0 - sp * (n - 1) / 2
    const mode = s.dMode ? 'td' : 'mc', err = driveErrors(mode), a = s.dAlpha
    add('drive', flat('road', 'Route home', [dx0, 0, dz + 2.3], [sp * n + 1, 1.4], n, n, () => night ? '#30353C' : '#ECE7DD', () => .1,
      i => ({name: drive.states[i], value: 'elapsed ' + drive.elapsed[i] + ' min', how: 'Sutton & Barto Example 6.1, the table on slide 9.'}), {gap: .04, source: 'Slide 9 · ' + SRC.SB61}))
    capped('drive', 'drive', 'Predicted total time', [dx0, 0, dz], [sp * n, 2.4], n, n, i => .15 + KD * predictedTotal[i], i => i === n - 1 ? mcGrey : plum,
      i => {
        const e = i < n - 1 ? err[i] : 0
        return {name: drive.states[i], value: predictedTotal[i] + ' min',
          how: 'Elapsed ' + drive.elapsed[i] + ' + predicted to go ' + drive.toGo[i] + '. ' + (i === n - 1 ? 'Arrived: the actual outcome is 43.' :
            (mode === 'mc' ? 'Monte Carlo target: the actual time to go, ' + (43 - drive.elapsed[i]) + '. Error ' + e + '.' : 'TD target: the next leg (' + (drive.elapsed[i + 1] - drive.elapsed[i]) + ') plus the next prediction (' + drive.toGo[i + 1] + '). Error ' + e + '.') +
            ' With α = ' + a + ' the prediction to go moves ' + drive.toGo[i] + ' → ' + trim(drive.toGo[i] + a * e, 2) + '.'),
          inputs: i < n - 1 ? (mode === 'td' ? [{id: 'drive', index: i + 1}] : [{id: 'drive', index: n - 1}]) : undefined}
      }, {gap: .42, source: 'Slides 9–10 · ' + SRC.SB61, priority: 6})
    const barX = (i: number) => x0 + i * sp
    for (let i = 0; i < n; i++) {
      note({id: 'drive', at: [barX(i), .2, dz + 3.6], text: drive.short[i], kind: 'small', priority: 5})
      note({id: 'drive', at: [barX(i), .15 + KD * predictedTotal[i] + .3, dz + 1.2], text: String(predictedTotal[i]), kind: 'value', priority: 6, dy: 12})
    }
    const yA = .15 + KD * 43
    polys.push({id: 'drive', pts: [[barX(0) - 1.6, yA, dz - 1.3], [barX(n - 1) + 1.6, yA, dz - 1.3]], color: dim, width: 1.2, dash: [6, 5]})
    note({id: 'drive', at: [barX(0) - 1.6, yA, dz - 1.3], text: 'actual 43', kind: 'small', priority: 6, dx: -36})
    for (let i = 0; i < n - 1; i++) {
      const y0 = .15 + KD * predictedTotal[i], y1 = y0 + KD * err[i], x = barX(i) + .2
      if (Math.abs(err[i]) > 1e-9) segs.push({id: 'drive', from: [x, y0, dz + 1.4], to: [x, y1, dz + 1.4], color: VERMILION, width: 3, arrow: true})
      if (a < 1 && Math.abs(err[i]) > 1e-9) {const y = y0 + KD * a * err[i]; segs.push({id: 'drive', from: [x - 1.1, y, dz + 1.4], to: [x + 1.1, y, dz + 1.4], color: plum, width: 3})}
      if (mode === 'td') segs.push({id: 'drive', from: [barX(i) + 1.1, y1, dz + 1.4], to: [barX(i + 1) - 1.1, y1, dz + 1.4], color: dim, width: 1, dash: [3, 3]})
      note({id: 'drive', at: [x + 1.5, (y0 + y1) / 2, dz + 1.4], text: (err[i] > 0 ? '+' : '') + err[i], kind: 'small', color: VERMILION, priority: 7})
    }
    // slide 11 / Exercise 6.2: the new office, on its own board beside the drive
    const o = office(s), [ox, , oz] = ZONE.office
    board('drive', 'office', 'New office', [ox, 0, oz], 19, 11, () => ({name: 'RMS error of v(new office)', value: 'TD ' + trim(o.td[10], 2) + ' vs MC ' + trim(o.mc[10], 2) + ' min after 10 days',
      how: 'A new office whose drive joins the old route at the car park. The old states are already learned. Each day TD moves v(new office) toward the first leg plus v(car park) = ' + o.known + '; MC moves it toward the whole drive. Legs are random (our numbers: means ' + legs.mean.join(', ') + ' min). Start guess 30, true value ' + o.vTrue + '. 2,000 runs, α = ' + s.oAlpha + '.'}), 'Slide 11 · S&B Ex. 6.2')
    charts.push({id: 'office', title: 'New office: error in v(new office)', x: [0, 30], y: [0, 14], xTicks: [0, 10, 20, 30], yTicks: [0, 5, 10], xLabel: 'days driven', yLabel: 'RMS error, min',
      curves: [{pts: o.mc.map((y, d) => [d, y]), color: mcGrey, width: 2, label: 'MC'}, {pts: o.td.map((y, d) => [d, y]), color: plum, width: 2.6, label: 'TD'}], source: 'Ex. 6.2 · our legs'})
  }

  // ================================================================ zone 3 · the random walk
  {
    const [wx, , wz] = ZONE.walk, sp = 3.4, KW = 9, xs = (i: number) => wx - 3 * sp + i * sp
    add('walk', flat('walkLine', 'Random walk states', [wx, 0, wz + 3.4], [7 * sp, 2.4], 7, 7, i => i === 6 ? plumPale : rest, () => .3,
      i => i === 0 ? {name: 'Left end', value: 'reward 0', how: 'Terminal. Value 0.'} : i === 6 ? {name: 'Right end', value: 'reward +1', how: 'Terminal. Entering it pays +1, the only reward.'} :
        {name: 'State ' + WALK[i - 1], value: 'true value ' + i + '/6', how: 'Undiscounted, so the value is the probability of leaving on the right: ' + trim(walkTruth[i - 1], 3) + '. Each step goes left or right with probability 1/2.'},
      {gap: .12, source: SRC.SB62}))
    WALK.forEach((nm, i) => note({id: 'walkLine', at: [xs(i + 1), .4, wz + 3.4], text: nm, kind: 'glyph', priority: 6}))
    note({id: 'walkLine', at: [xs(0), .4, wz + 3.4], text: '0', kind: 'value', priority: 5}); note({id: 'walkLine', at: [xs(6), .4, wz + 3.4], text: '+1', kind: 'value', priority: 5})
    const how = s.batch ? 'Batch: all ' + s.wEp + ' walks presented repeatedly until the values stop moving (computed as the fixed point).' : 'After ' + s.wEp + ' walks, one run.'
    const bars = (id: string, V: number[], off: number, label: string, cap: string, kind: string) =>
      capped('walk', id, label, [wx + off, 0, wz], [5 * sp, 1.6], 5, 5, i => .12 + KW * V[i], () => cap,
        i => ({name: label.split(' ')[0] + ' v_WIP(' + WALK[i] + ')', value: trim(V[i], 3), how: kind + ' True value ' + (i + 1) + '/6 = ' + trim(walkTruth[i], 3) + ', error ' + trim(V[i] - walkTruth[i], 3) + '.'}),
        {gap: .62, source: SRC.SB62, priority: 5})
    bars('walkTD', WK.td, -.75, 'TD estimates', plum, (s.batch ? 'Batch TD(0) (certainty equivalence). ' : 'TD(0), α = ' + s.aTD + '. ') + how)
    bars('walkMC', WK.mc, .75, 'MC estimates', mcGrey, (s.batch ? 'Batch constant-α MC (sample averages). ' : 'Constant-α MC, α = ' + s.aMC + '. ') + how)
    for (let i = 0; i < 5; i++) {
      const y = .12 + KW * walkTruth[i], x = xs(i + 1)
      polys.push({id: 'walkTD', pts: [[x - 1.55, y, wz - .9], [x + 1.55, y, wz - .9], [x + 1.55, y, wz + .9], [x - 1.55, y, wz + .9], [x - 1.55, y, wz - .9]], color: ink, width: 1.3, dash: [4, 3]})
    }
    note({id: 'walkTD', at: [xs(6), .12 + KW * 5 / 6, wz], text: 'dashed: true values', kind: 'small', priority: 4, dx: 40})
    note({id: 'walkTD', at: [xs(1) - .75, .12 + KW * WK.td[0] + .8, wz], text: 'TD', kind: 'tag', color: plum, priority: 6, dy: 12})
    note({id: 'walkMC', at: [xs(1) + .75, .12 + KW * WK.mc[0] + .8, wz], text: 'MC', kind: 'tag', color: mcGrey, priority: 6, dy: 12})
    // learning curves on the board beside the bars
    const [bx2, , bz2] = ZONE.walkWall
    board('walk', 'walkWall', 'RMS error board', [bx2, 0, bz2], 20, 11, () => ({name: 'RMS error after ' + s.wEp + ' walks', value: 'TD ' + trim(WK.curves.td[Math.min(s.wEp, WK.curves.td.length - 1)], 3) + ' · MC ' + trim(WK.curves.mc[Math.min(s.wEp, WK.curves.mc.length - 1)], 3),
      how: 'Root mean square error over the five states, averaged over 100 runs, every value starting at 0.5. ' + (s.batch ? 'Batch training (Figure 6.2): after each new walk, all walks so far are refitted.' : 'α = ' + s.aTD + ' for TD and ' + s.aMC + ' for MC (Example 6.2, right graph).')}), s.batch ? SRC.SB63 + ' · Fig. 6.2' : SRC.SB62)
    const off = s.batch ? 1 : 0
    charts.push({id: 'walkWall', title: s.batch ? 'Batch training: RMS error, 100 runs' : 'RMS error, 100 runs', x: [0, 100], y: [0, .25], xTicks: [0, 25, 50, 75, 100], yTicks: [0, .05, .1, .15, .2, .25],
      xLabel: 'walks (episodes)', yLabel: 'RMS error', cursor: s.wEp,
      curves: [{pts: WK.curves.mc.map((y, e) => [e + off, y]), color: mcGrey, width: 2, label: s.batch ? 'batch MC' : 'MC α ' + s.aMC, upto: s.wEp},
        {pts: WK.curves.td.map((y, e) => [e + off, y]), color: plum, width: 2.6, label: s.batch ? 'batch TD' : 'TD α ' + s.aTD, upto: s.wEp}],
      fy: v => trim(v, 2), source: s.batch ? 'Fig. 6.2, re-run' : 'Ex. 6.2, re-run'})
    // Example 6.4: you are the predictor
    const [px, , pz] = ZONE.pred, ce = certaintyEquivalence(predictorEpisodes, 2), mc = batchMC(predictorEpisodes, 2)
    const pbars = (id: string, V: number[], offx: number, cap: string, kind: string) =>
      capped('walk', id, kind + ' V(A), V(B)', [px + offx, 0, pz], [6, 1.6], 2, 2, i => .12 + KW * V[i], () => cap,
        i => ({name: kind + ' V(' + 'AB'[i] + ')', value: trim(V[i], 3),
          how: i ? 'Six of eight visits to B ended with 1: 6/8 = 0.75 either way.' : kind === 'Batch TD' ? 'Certainty equivalence: A always went to B with reward 0, and v(B) = 0.75, so v(A) = 0.75.' : 'The only return ever seen from A was 0, so the sample average is 0. Zero error on the data.'}),
        {gap: .55, source: SRC.SB63 + ' · Ex. 6.4', priority: 6})
    pbars('pred', ce, -.7, plum, 'Batch TD'); pbars('predMC', mc, .7, mcGrey, 'Batch MC')
    add('walk', flat('predData', 'Eight episodes', [px, 0, pz + 3.4], [6.4, 2.4], 2, 2, () => rest, () => .3,
      i => ({name: 'State ' + 'AB'[i], value: i ? 'visited 8 times' : 'visited once', how: 'Episodes: A,0,B,0 once; B,1 six times; B,0 once.'}), {gap: .12, source: SRC.SB63 + ' · Ex. 6.4'}))
    note({id: 'predData', at: [px - 1.6, .4, pz + 3.4], text: 'A', kind: 'glyph', priority: 6}); note({id: 'predData', at: [px + 1.6, .4, pz + 3.4], text: 'B', kind: 'glyph', priority: 6})
    for (let i = 0; i < 2; i++) {
      note({id: 'pred', at: [px - 1.5 + 3 * i - .7, .12 + KW * ce[i], pz], text: trim(ce[i], 2), kind: 'value', color: plum, priority: 7, dy: 24})
      note({id: 'pred', at: [px - 1.5 + 3 * i + .7, .12 + KW * mc[i], pz], text: trim(mc[i], 2), kind: 'value', color: mcGrey, priority: 7, dy: 24})
    }
    note({id: 'predData', at: [px, .3, pz + 5.2], text: 'A,0,B,0 · B,1 ×6 · B,0', kind: 'small', priority: 6, dy: -10})
  }

  // ================================================================ zone 5 · the cliff duel
  const DU = duel(s)
  const duelTables: Scene['duelTables'] = {}
  {
    const [ux, , uz] = ZONE.duel, c = 1.6, gw = 12 * c, gd = 4 * c
    const rows: [string, string, number][] = [['sarsa', 'duelS', uz - 2], ['expected', 'duelE', uz + 5.4], ['q', 'duelQ', uz + 12.8]]
    const vlo = -20, vhi = 0
    for (const [m, id, z] of rows) {
      const R = DU.runs[m], onPath = new Set(R.path.path)
      add('duel', flat(id, METHOD_NAME[m as 'q'] + ' table', [ux, 0, z], [gw, gd], 12, 48,
        i => DU.g.cells[i] === CLIFF ? cliffTint : DU.g.cells[i] === GOAL ? plum : onPath.has(i) && s.duEp > 0 ? plumPale : rest,
        i => {
          if (!acts(DU.g, i)) return DU.g.cells[i] === GOAL ? .5 : .06
          const v = Math.max(...[0, 1, 2, 3].map(a => R.L.value(4 * i + a)))
          return .2 + 3.6 * (Math.max(vlo, Math.min(vhi, v)) - vlo) / (vhi - vlo)
        },
        i => {
          if (!acts(DU.g, i)) return {name: ['cell', 'cliff', 'wall', 'goal', 'start'][DU.g.cells[i]], value: '', how: DU.g.cells[i] === CLIFF ? '−100 and back to the start.' : 'The episode ends.'}
          const q = [0, 1, 2, 3].map(a => R.L.value(4 * i + a)), best = q.indexOf(Math.max(...q))
          return {name: 'max_a Q[(' + (Math.floor(i / 12) + 1) + ',' + (i % 12 + 1) + '), a]', value: trim(q[best]), how: METHOD_NAME[m as 'q'] + ' after ' + s.duEp + ' episodes (one run, seed 8919, the second of the 30 averaged runs). Height shows the largest Q, from −20 (floor) to 0. Greedy action ' + ACTIONS[best] + ' ' + ARROWS[best] + '. Q: ' + q.map((x, a) => ARROWS[a] + ' ' + trim(x, 1)).join(', ') + '.'}
        }, {gap: .1, source: m === 'expected' ? SRC.SB66 : SRC.SB65 + ' · Ex. 6.6', priority: 5}))
      if (s.duEp > 0) polys.push({id, pts: R.path.path.map(st => [ux - gw / 2 + (st % 12 + .5) * c, 4.3, z - gd / 2 + (Math.floor(st / 12) + .5) * c] as XYZ), color: plum, width: 2.6, arrow: true, halo: true})
      const late = DU.curves[m].slice(100).reduce((a2, b) => a2 + b, 0) / 400
      note({id, at: [ux - gw / 2 - .4, 1, z], text: METHOD_NAME[m as 'q'], kind: 'title', priority: 7, dx: -56})
      note({id, at: [ux + gw / 2 + .4, 1, z], text: R.path.reached ? (R.path.path.length - 1) + ' moves' : s.duEp ? (R.path.fell ? 'greedy falls' : 'no path yet') : '', kind: 'small', priority: 6, dx: 40})
      duelTables[id] = {acts: Array.from({length: 48}, (_, i) => acts(DU.g, i)), best: Array.from({length: 48}, (_, i) => {const q = [0, 1, 2, 3].map(a => R.L.value(4 * i + a)); return q.indexOf(Math.max(...q))}), path: s.duEp > 0 ? onPath : new Set()}
      status[m] = (R.path.reached ? (R.path.path.length - 1) + ' moves' : 'no path') + ', ' + trim(late, 1) + ' per episode (episodes 101–500)'
    }
    // reward per episode (or Figure 6.3) on the board beside the tables
    const [wx2, , wz2] = ZONE.duelWall
    board('duel', 'duelWall', 'Reward board', [wx2, 0, wz2], 20, 11, () => ({name: s.duWall ? 'Reward per episode against α' : 'Sum of rewards per episode',
      value: s.duWall ? 'interim: first 100 episodes' : 'Sarsa ' + trim(DU.curves.sarsa.slice(100).reduce((a2, b) => a2 + b, 0) / 400, 1) + ' · Q-learning ' + trim(DU.curves.q.slice(100).reduce((a2, b) => a2 + b, 0) / 400, 1),
      how: s.duWall ? 'Mean reward per episode over the first 100 episodes (' + fig63.interimRuns + ' runs, solid) and over episodes 1,001–2,000 (' + fig63.longRuns + ' runs, dashed), ε = 0.1, from sim/rl.py. The shape of S&B Figure 6.3, not its run counts.' :
        'Mean over ' + s.duRuns + ' runs, smoothed over 10 episodes. ε = ' + s.duE + ', α = ' + s.duA + '. Rewards while learning, exploration included.'}), s.duWall ? SRC.SB66 + ' · Fig. 6.3' : SRC.SB65 + ' · Ex. 6.6')
    const col = {sarsa: mcGrey, q: plum, expected: ink} as Record<string, string>
    if (s.duWall) {
      const F = fig63
      charts.push({id: 'duelWall', title: 'Reward per episode against α', x: [.1, 1], y: [-160, 0], xTicks: [.1, .4, .7, 1], yTicks: [-160, -120, -80, -40, 0], xLabel: 'step size α', yLabel: 'reward / episode',
        curves: (['sarsa', 'q', 'expected'] as const).flatMap(m => [
          {pts: F.alphas.map((a2, k) => [a2, F.interim[m][k]] as [number, number]), color: col[m], width: m === 'q' ? 2.6 : 1.8, label: METHOD_NAME[m]},
          {pts: F.alphas.map((a2, k) => [a2, Math.max(-160, F.longrun[m][k])] as [number, number]), color: col[m], width: 1.4, dash: [5, 4], label: ''}]),
        fx: v => trim(v, 1), source: 'Fig. 6.3 shape · sim/rl.py'})
    } else {
      charts.push({id: 'duelWall', title: 'Sum of rewards during episode', x: [0, 500], y: [-100, 0], xTicks: [0, 100, 200, 300, 400, 500], yTicks: [-100, -75, -50, -25, 0], xLabel: 'episodes', yLabel: 'sum of rewards',
        curves: (['sarsa', 'expected', 'q'] as const).map(m => ({pts: smooth(DU.curves[m], 10).map((y, e) => [e + 1, Math.max(-100, y)] as [number, number]), color: col[m], width: m === 'q' ? 2.6 : 1.8, label: METHOD_NAME[m], upto: s.duEp})),
        cursor: s.duEp, source: 'Ex. 6.6, re-run'})
    }
    // backup diagrams of the three control methods, in a row in front of the board
    const kinds: [string, string, number][] = [['Sarsa', 'sarsa', 0], ['Q-learning', 'q', 1], ['Expected Sarsa', 'expected', 2]]
    for (const [name, key, k] of kinds) {
      const x = wx2 - 7 + k * 7, z = uz + 12, y0 = 9
      sphere('duel', 'k' + key + '0', name + ' backup: state', [x, y0, z], 1.5, rest, () => ({name: 'State s', value: '', how: 'Root of the ' + name + ' backup.'}), SRC.SB66)
      sphere('duel', 'k' + key + '1', name + ' backup: action', [x, y0 - 2.6, z], .7, ink, () => ({name: 'Action a', value: '', how: 'The pair (s, a) whose value is updated.'}), SRC.SB66)
      sphere('duel', 'k' + key + '2', name + ' backup: next state', [x, y0 - 5.2, z], 1.5, rest, () => ({name: 'Next state t', value: '', how: 'One sampled successor, with its reward.'}), SRC.SB66)
      paths.push({id: 'ek' + key + '1', from: {id: 'k' + key + '1'}, to: {id: 'k' + key + '0'}, color: ink}, {id: 'ek' + key + '2', from: {id: 'k' + key + '2'}, to: {id: 'k' + key + '1'}, color: ink})
      const leaves = key === 'sarsa' ? [0] : [-2.1, -.7, .7, 2.1]
      leaves.forEach((dxl, j) => {
        sphere('duel', 'k' + key + 'L' + j, name + ' backup: next action', [x + dxl, y0 - 7.8, z], .7, key === 'sarsa' || key === 'q' && j === 1 ? plum : ink, () => ({name: key === 'sarsa' ? 'Next action a′ actually chosen' : 'Next action ' + ACTIONS[j],
          how: key === 'sarsa' ? 'Sarsa uses only the action the policy picks next.' : key === 'q' ? 'Q-learning takes the max over all of these.' : 'Expected Sarsa weights each by its probability under the policy.', value: ''}), SRC.SB66)
        paths.push({id: 'ek' + key + 'L' + j, from: {id: 'k' + key + 'L' + j}, to: {id: 'k' + key + '2'}, color: ink})
      })
      ;(groups.duel ??= []).push('ek' + key + '1', 'ek' + key + '2', ...leaves.map((_, j) => 'ek' + key + 'L' + j))
      if (key === 'q') segs.push({id: 'kq0', from: [x - 1.9, y0 - 6.6, z], to: [x + 1.9, y0 - 6.6, z], color: ink, width: 1.6})
      note({id: 'k' + key + '0', at: [x, y0 + 1.8, z], text: name, kind: 'small', priority: 6})
      note({id: 'k' + key + '0', at: [x, y0 - 9.2, z], text: key === 'sarsa' ? 'Q[t, a′]' : key === 'q' ? 'max_b Q[t, b]' : 'Σ π(b|t) Q[t, b]', kind: 'tag', priority: 6})
    }
    add('duel', flat('kPlate', 'Three backups', [wx2, 0, uz + 12], [21, 3], 3, 3, () => rest, () => .25,
      i => ({name: ['Sarsa', 'Q-learning', 'Expected Sarsa'][i] + ' backup', value: '', how: ['Target uses the next action actually taken: on-policy.', 'Target uses the max over next actions: off-policy, learns q*.', 'Target uses the expectation over next actions under the policy.'][i]}), {gap: .1, source: SRC.SB66}))
  }

  // ================================================================ zone 6 · maximization bias, double learning, afterstates
  const BI = bias(s)
  {
    const [bx, , bz] = ZONE.bias, F = -1.5, KB = 3.6, yv = (v: number) => KB * (Math.max(F, v) - F) + .05
    add('bias', flat('mbStates', 'A small MDP', [bx, 0, bz + 8], [15, 2.6], 3, 3, i => i === 2 ? plumPale : rest, () => .3,
      i => [{name: 'State B', value: s.nB + ' actions', how: 'Every action ends the episode with a reward drawn from a normal distribution, mean −0.1, variance 1.'},
        {name: 'State A', value: 'start', how: 'Left goes to B with reward 0. Right ends the episode with reward 0. So left is worth −0.1 and right 0: right is better.'},
        {name: 'Terminal', value: '0', how: 'The episode ends.'}][i], {gap: .25, source: SRC.SB67 + ' · Ex. 6.7'}))
    note({id: 'mbStates', at: [bx - 5, .5, bz + 8], text: 'B', kind: 'glyph', priority: 6, overview: true}); note({id: 'mbStates', at: [bx, .5, bz + 8], text: 'A', kind: 'glyph', priority: 6, overview: true})
    note({id: 'mbStates', at: [bx + 5, .5, bz + 8], text: 'end', kind: 'small', priority: 5})
    note({id: 'mbStates', at: [bx - 2.5, .5, bz + 9.6], text: '← left, 0', kind: 'small', priority: 5}); note({id: 'mbStates', at: [bx + 2.5, .5, bz + 9.6], text: 'right, 0 →', kind: 'small', priority: 5})
    // Why the max is biased (S&B §6.7): two independent sets of noisy estimates of B's actions, all truly −0.1.
    const per = Math.min(1.1, 12 / s.nB), wB = per * s.nB, EST = BI.est, k = EST.pick
    for (const [second, id, x] of [[false, 'mbQ', bx - wB / 2 - 1.2], [true, 'mbD', bx + wB / 2 + 1.2]] as const) {
      const E = second ? EST.q2 : EST.q1
      add('bias', flat(id, second ? 'Second set of estimates (Q2)' : 'Estimates of B’s actions (Q1)', [x, 0, bz], [wB, 1.4], s.nB, s.nB,
        i => i === k ? (second ? plumPale : plum) : E[i] <= F ? VERMILION : rest, i => yv(E[i]),
        i => ({name: (second ? 'Q2' : 'Q1') + '(B, a' + (i + 1) + ')', value: trim(E[i], 3), how: 'Average of ' + s.nS + ' rewards drawn from N(−0.1, 1): an unbiased estimate of the true value −0.1 (draw ' + s.draw + '). Bars stand from ' + F + '. ' +
          (i === k ? (second ? 'Set 1 picked this action; set 2’s independent estimate of it is unbiased, so Double learning backs up this value.' : 'The largest estimate. Using it as the value of B is what Q-learning does: on average it is well above −0.1.') : '')}),
        {gap: .22, source: SRC.SB67, priority: 5}))
      note({id, at: [x, .2, bz + 1.6], text: second ? 'Q2: values the pick' : 'Q1: picks the max', kind: 'tag', color: second ? ink : plum, priority: 6, dy: -12})
      note({id, at: [x - wB / 2 + (k + .5) * per, yv(E[k]), bz], text: trim(E[k], 2), kind: 'value', priority: 7, dy: 14, color: second ? ink : plum})
      polys.push({id, pts: [[x - wB / 2 - .3, yv(0), bz + .8], [x + wB / 2 + .3, yv(0), bz + .8]], color: ink, width: 1.2})
      polys.push({id, pts: [[x - wB / 2 - .3, yv(-.1), bz + .8], [x + wB / 2 + .3, yv(-.1), bz + .8]], color: VERMILION, width: 1.6, dash: [4, 3]})
    }
    note({id: 'mbD', at: [bx + wB + 2, yv(0), bz + .8], text: '0', kind: 'small', priority: 5, dx: 8})
    note({id: 'mbQ', at: [bx - wB - 2.6, yv(-.1), bz + .8], text: 'true −0.1', kind: 'small', color: VERMILION, priority: 6, dx: -34, dy: -8})
    status.bias = 'Draw ' + s.draw + ': max Q1 ' + trim(EST.max, 2) + ', Q2 at that action ' + trim(EST.other, 2) + '   /   mean of 2,000 draws: ' + trim(BI.avg.max, 2) + ' and ' + trim(BI.avg.other, 2) + '   /   true −0.1'
    const [mx2, , mz2] = ZONE.biasWall
    board('bias', 'mbWall', '% left board', [mx2, 0, mz2], 19, 11, () => ({name: '% of runs choosing left at A', value: 'Q-learning peak ' + Math.round(100 * Math.max(...BI.q)) + '% · Double Q late ' + Math.round(100 * BI.double.slice(200).reduce((a, b) => a + b, 0) / 100) + '%',
      how: BI.source + '. ε = ' + s.bE + ', α = ' + s.bA + ', γ = 1, ' + s.nB + ' actions at B, values start at 0, ties broken at random. ε-greedy alone takes left 5% of the time when right is preferred.'}), SRC.SB67 + ' · Fig. 6.5')
    charts.push({id: 'mbWall', title: '% left actions from A', x: [0, 300], y: [0, 1], xTicks: [1, 100, 200, 300], yTicks: [0, .25, .5, .75, 1], xLabel: 'episodes', yLabel: '% left',
      curves: [{pts: BI.q.map((y, e) => [e + 1, y] as [number, number]), color: plum, width: 2.6, label: 'Q-learning', upto: s.biasEp}, {pts: BI.double.map((y, e) => [e + 1, y] as [number, number]), color: mcGrey, width: 2, label: 'Double Q', upto: s.biasEp}],
      hlines: [{y: .05, label: 'optimal 5%', color: dim}], fy: v => Math.round(v * 100) + '%', cursor: s.biasEp, source: BI.source})
    // afterstates (S&B §6.8): two position–move pairs that lead to the same board, lying on the table in front
    const [ax, , az] = ZONE.after
    const boards: [string, string, XYZ][] = [['ttt1', 'X...O....', [ax - 6, 0, az - 3]], ['ttt2', '....O...X', [ax - 6, 0, az + 3]], ['ttt3', 'X...O...X', [ax + 3, 0, az]]]
    const moveAt = {ttt1: 8, ttt2: 0} as Record<string, number>
    for (const [id, b, at] of boards) {
      add('bias', flat(id, id === 'ttt3' ? 'Afterstate' : 'Position and move', at, [4.4, 4.4], 3, 9, i => id !== 'ttt3' && i === moveAt[id] ? plumPale : rest, () => .3,
        i => ({name: id === 'ttt3' ? 'Afterstate' : 'Position + move', value: id === 'ttt3' ? 'one value' : 'X plays square ' + (moveAt[id] + 1),
          how: id === 'ttt3' ? 'Both position–move pairs produce this board. An afterstate value function learns one number for it, so experience from either pair transfers to the other.' : 'A Q table would store a separate value for this (position, move) pair. Square ' + (i + 1) + '.'}),
        {gap: .08, source: SRC.SB68}))
      ;[...b].forEach((ch, i) => {if (ch !== '.') note({id, at: [at[0] + (i % 3 - 1) * 1.47, .45, at[2] + (Math.floor(i / 3) - 1) * 1.47], text: ch, kind: 'glyph', priority: 6})})
      if (id !== 'ttt3') {const i = moveAt[id]; note({id, at: [at[0] + (i % 3 - 1) * 1.47, .45, at[2] + (Math.floor(i / 3) - 1) * 1.47], text: 'X', kind: 'glyph', color: plum, priority: 7})}
    }
    paths.push({id: 'aft1', from: {id: 'ttt1'}, to: {id: 'ttt3'}, color: plum}, {id: 'aft2', from: {id: 'ttt2'}, to: {id: 'ttt3'}, color: plum})
    ;(groups.bias ??= []).push('aft1', 'aft2')
    note({id: 'ttt3', at: [ax + 3, .3, az + 2.2], text: 'same afterstate', kind: 'tag', priority: 6, dy: -16})
    note({id: 'ttt1', at: [ax - 6, .3, az - 5.2], text: 'position + move', kind: 'small', priority: 6, dy: 10})
  }

  const zones: Zone[] = [
    {id: 'zone-backups', title: 'Without a model', at: [ZONE.backups[0], 0, ZONE.backups[2] + 5.6], step: 'Three ways to back up a value', n: 1},
    {id: 'zone-drive', title: 'Driving home', at: [ZONE.drive[0] + 12, 0, ZONE.drive[2] + 5.6], step: 'Predicting the drive home', n: 2},
    {id: 'zone-walk', title: 'Random walk', at: [ZONE.walk[0] + 12, 0, ZONE.walk[2] + 6], step: 'A random walk', n: 3},
    {id: 'zone-land', title: 'Q-learning', at: [ZONE.land[0], 0, ZONE.land[2] + D / 2 + 3.4], step: 'Learn q* instead', n: 4},
    {id: 'zone-duel', title: 'Sarsa and the cliff', at: [ZONE.duel[0] + 12, 0, ZONE.duel[2] + 21], step: 'Sarsa learns the policy it follows', n: 5},
    {id: 'zone-bias', title: 'Maximization bias', at: [ZONE.bias[0] + 4, 0, ZONE.bias[2] + 11.5], step: 'A max of noisy estimates', n: 6}
  ]
  return {blocks, paths, notes, segs, polys, charts, zones, groups, status, land: LD, lastUpdate: lastU, duelTables}
}
function greedyPathOf(g: Grid, value: (i: number) => number) {
  const path = [Math.max(0, g.cells.indexOf(START))], seen = new Set(path)
  let s = path[0]
  for (let k = 0; k < 120; k++) {
    if (!acts(g, s)) break
    let best = -Infinity, a = 0
    for (let b = 0; b < 4; b++) {const v = value(4 * s + b); if (v > best) {best = v; a = b}}
    const o = move(g, s, a)
    if (o.fell) break
    path.push(o.t)
    if (o.done || seen.has(o.t)) break
    seen.add(o.t); s = o.t
  }
  return {path}
}
export {METHODS, PLAIN}
