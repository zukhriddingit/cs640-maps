// State of the explorable and everything derived from it. Derived results are cached by input key.
import * as M from './csp.ts'
import mazeData from '../data/maze.json'
import type {Rule} from './csp.ts'

export type State = {
  p: number                       // preset
  edits: Record<string, M.Edits>  // per preset key
  order: number                   // backtracking order index
  front: boolean                  // GAC: re-added arcs to the front (AIFCA 4.18) or the back
  halves: boolean                 // domain splitting: halves (AIFCA) or one value per branch (slide 30)
  ve: number                      // elimination order index
  walker: M.Walker
  seed: number
  restart: number                 // restart after this many steps, 0 = never
  T0: number                      // annealing start temperature
  w: number                       // A* weight index into WEIGHTS
  start: number[] | null          // fixed start world for the local-search walk (AIFCA ex. 4.24), not saved
  walkOn: boolean                 // draw the walk on the field of worlds, not saved
  t: {maze: number, gt: number, bt: number, gac: number, sp: number, walk: number}  // progress 0..1
}
export const WEIGHTS = [0, 1, 2, 5]
export const WEIGHT_NAMES = ['w = 0 · uniform cost (no heuristic)', 'w = 1 · A* (admissible)', 'w = 2 · inflated h', 'w = 5 · nearly greedy']
export function initial(): State {
  return {p: 0, edits: {}, order: 0, front: true, halves: true, ve: 0, walker: 'best', seed: 3, restart: 0, T0: 3, w: 1, start: null, walkOn: false,
    t: {maze: 1, gt: 1, bt: 1, gac: 1, sp: 1, walk: 1}}
}
const keyOf = (s: State) => M.presets[s.p]().key
export const editsOf = (s: State) => s.edits[keyOf(s)] ?? M.emptyEdits()
export function setEdits(s: State, e: M.Edits) { s.edits[keyOf(s)] = e }

const cache = new Map<string, unknown>()
function memo<T>(key: string, f: () => T): T {
  if (!cache.has(key)) { if (cache.size > 200) cache.clear(); cache.set(key, f()) }
  return cache.get(key) as T
}
export const maze = {
  rows: mazeData.rows, cols: mazeData.cols, walls: Uint8Array.from(mazeData.walls, c => +c),
  start: mazeData.start[0] * mazeData.cols + mazeData.start[1], goal: mazeData.goal[0] * mazeData.cols + mazeData.goal[1], optimal: mazeData.optimal
}
export function derive(s: State) {
  const e = editsOf(s), ek = s.p + JSON.stringify(e)
  const csp = memo('csp' + ek, () => M.build(s.p, e))
  const orders = memo('orders' + ek, () => M.orderNames(csp))
  const order = orders[Math.min(s.order, orders.length - 1)]
  const veOrders = memo('veo' + ek, () => M.eliminationOrders(csp))
  const veOrder = veOrders[Math.min(s.ve, veOrders.length - 1)]
  return {
    csp, orders, order, veOrders, veOrder,
    count: M.worldCount(csp),
    grid: memo('grid' + ek, () => M.grid(csp)),
    worlds: memo('worlds' + ek, () => M.worlds(csp)),
    sample: memo('sample' + ek, () => sampleWorlds(csp)),
    gac: memo('gac' + ek + s.front, () => M.gac(csp, undefined, undefined, s.front)),
    bt: memo('bt' + ek + order[1].join(), () => M.backtrack(csp, order[1], 150000)),
    split: memo('sp' + ek + s.halves, () => M.splitSolve(csp, s.halves)),
    ve: memo('ve' + ek + veOrder[1].join(), () => M.eliminate(csp, veOrder[1])),
    walk: memo('walk' + ek + s.walker + s.seed + s.restart + s.T0 + s.start, () => M.walk(csp, s.walker, s.seed, 200,
      {restartAfter: s.restart || undefined, T0: s.T0, cool: .97, start: s.start && s.start.length === csp.vars.length && s.start.every((j, v) => j < csp.dom[v].length) ? s.start : undefined})),
    maze: memo('maze' + s.w, () => M.astar(maze.walls, maze.rows, maze.cols, maze.start, maze.goal, WEIGHTS[s.w])),
    mazeAll: memo('mazeAll', () => WEIGHTS.map(w => M.astar(maze.walls, maze.rows, maze.cols, maze.start, maze.goal, w))),
    soft: memo('soft', () => M.branchBound())
  }
}
export type Derived = ReturnType<typeof derive>
/** Run-time distributions are the costliest computation; computed when first shown. */
export function runtimes(s: State) {
  const e = editsOf(s), csp = M.build(s.p, e)
  return memo('rtd' + s.p + JSON.stringify(e), () => (['best', 'any', 'mix', 'anneal'] as M.Walker[]).map(k => M.runtime(csp, k)))
}
/** For problems with too many worlds to draw, a fixed random sample of 4096 of them. */
function sampleWorlds(csp: M.CSP) {
  if (M.worldCount(csp) <= 4096) return null
  const r = M.rng(99), idx: number[][] = [], conf = new Uint8Array(4096)
  for (let i = 0; i < 4096; i++) { const a = csp.dom.map(d => Math.floor(r() * d.length)); idx.push(a); conf[i] = M.conflicts(csp, M.values(csp, a)) }
  return {idx, conf}
}

// ------------------------------------------------------------------ hash state
export function encodeState(s: State) {
  const json = JSON.stringify([s.p, s.edits, s.order, +s.front, +s.halves, s.ve, s.walker, s.seed, s.restart, s.T0, s.w])
  return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function decodeState(text: string): Partial<State> | undefined {
  try {
    const a = JSON.parse(decodeURIComponent(escape(atob(text.replace(/-/g, '+').replace(/_/g, '/')))))
    if (!Array.isArray(a) || a.length !== 11) return
    const [p, edits, order, front, halves, ve, walker, seed, restart, T0, w] = a
    const int = (x: unknown, max: number) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= max
    if (!int(p, M.presets.length - 1) || !int(order, 40) || !int(ve, 10) || !int(seed, 1e6) || !int(restart, 1000) || !int(w, WEIGHTS.length - 1)) return
    if (!M.walkers.some(([k]) => k === walker) || typeof T0 !== 'number' || !(T0 > 0 && T0 <= 20)) return
    if (typeof edits !== 'object' || edits === null) return
    for (const e of Object.values(edits) as M.Edits[]) {
      if (!Array.isArray(e.off) || !Array.isArray(e.added) || typeof e.masks !== 'object') return
      if (!e.added.every((r: Rule) => int(r.a, 20) && (r.b === null || int(r.b, 20)) && M.ops.includes(r.op) && Number.isInteger(r.k) && Math.abs(r.k) < 100)) return
    }
    return {p, edits, order, front: !!front, halves: !!halves, ve, walker, seed, restart, T0, w}
  } catch { return }
}
