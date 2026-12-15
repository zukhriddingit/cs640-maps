// Live computation behind the scene: every number drawn comes from here (src/rl.ts) or from data/reference.json.
import {rng, cliffWorld, valueIteration, Learner, greedyPath, compare, walkCurves, walkEpisode, tdEpisode, mcEpisode,
  batchCurves, batchMC, certaintyEquivalence, newOffice, maxBias, noisyEstimates, noisyAverages, reachable, startOf, GOAL, PLAIN, START,
  type Grid, type Method, type Ep} from './rl.ts'
import ref from '../data/reference.json' with {type: 'json'}

export const METHODS: Method[] = ['q', 'sarsa', 'expected', 'double']
export type State = {
  dMode: number, dAlpha: number, oAlpha: number,
  aTD: number, aMC: number, wEp: number, batch: number,
  method: number, alpha: number, gamma: number, eps: number, seed: number, ep: number, upd: number,
  stepR: number, cliffR: number, goalR: number,
  duA: number, duE: number, duRuns: number, duEp: number, duWall: number,
  nB: number, bA: number, bE: number, biasEp: number, draw: number, nS: number
}
export function initial(): State {
  return {dMode: 1, dAlpha: 1, oAlpha: .2, aTD: .1, aMC: .02, wEp: 100, batch: 0,
    method: 0, alpha: .5, gamma: 1, eps: .1, seed: 1, ep: 0, upd: 0, stepR: -1, cliffR: -100, goalR: 0,
    duA: .5, duE: .1, duRuns: 30, duEp: 500, duWall: 0, nB: 10, bA: .1, bE: .1, biasEp: 300, draw: 1, nS: 5}
}
/** The student's gridworld (cells only; rewards and γ live in State). */
export const editor = {cells: cliffWorld().cells.slice(), paint: 1}
export function gridOf(s: State): Grid {
  return {rows: 4, cols: 12, cells: editor.cells.slice(), step: s.stepR, cliff: s.cliffR, goal: s.goalR, gamma: s.gamma}
}
export const isDefaultGrid = () => editor.cells.join('') === cliffWorld().cells.join('')

// ------------------------------------------------------------------ the landscape learner (zone 4)
let land: {key: string, L: Learner, g: Grid} | undefined
let viCache: {key: string, vi: ReturnType<typeof valueIteration>, lo: number, hi: number, reach: Set<number>} | undefined
export function landscape(s: State) {
  const g = gridOf(s), method = METHODS[s.method]
  const key = JSON.stringify([g, method, s.alpha, s.eps, s.seed])
  if (!land || land.key !== key || land.L.episode > s.ep || land.L.episode === s.ep && land.L.updates - updatesAt(land.L, s.ep) > s.upd)
    land = {key, g, L: new Learner(g, {alpha: s.alpha, epsilon: s.eps, method}, rng(s.seed))}
  const L = land.L
  let guard = 0
  while (L.episode < s.ep && guard++ < 4e6) L.step()
  if (L.episode < s.ep) s.ep = L.episode
  const base = updatesAt(L, s.ep)
  while (L.updates - base < s.upd && guard++ < 4e6) {const e = L.episode; L.step(); if (L.episode !== e) {s.ep = L.episode; s.upd = 0; break}}
  // Display range from the model's own q* (the map knows the model; the agent does not).
  const vkey = JSON.stringify(g)
  if (!viCache || viCache.key !== vkey) {
    const vi = valueIteration(g), reach = reachable(g)
    const legal: number[] = []
    for (let i = 0; i < g.rows * g.cols; i++) if (g.cells[i] === PLAIN || g.cells[i] === START) for (let a = 0; a < 4; a++) legal.push(vi.q[4 * i + a])
    legal.sort((a, b) => a - b)
    const finite = legal.filter(Number.isFinite)
    const hi = Math.max(0, g.goal, finite[finite.length - 1] ?? 0)
    let lo = finite[Math.floor(finite.length * .1)] ?? -1
    if (!vi.converged) lo = Math.max(lo, hi - 40)
    lo = Math.min(lo - .08 * (hi - lo), hi - 1)
    viCache = {key: vkey, vi, lo, hi, reach}
  }
  return {L, g, vi: viCache.vi, lo: viCache.lo, hi: viCache.hi, reach: viCache.reach, goalReachable: [...viCache.reach].some(i => g.cells[i] === GOAL)}
}
/** Number of updates made before episode e began (so "upd" counts within the current episode). */
function updatesAt(L: Learner, e: number) {
  let n = 0
  for (let k = 0; k < Math.min(e, L.lengths.length); k++) n += L.lengths[k]
  return n
}

// ------------------------------------------------------------------ the cliff duel (zone 5): S&B Example 6.6 exactly
const duelCache = new Map<string, Record<string, number[]>>(), duelRuns = new Map<string, Learner>()
export function duel(s: State) {
  const g = cliffWorld(), key = [s.duA, s.duE, s.duRuns].join()
  let curves = duelCache.get(key)
  if (!curves) {
    curves = {}
    for (const m of ['sarsa', 'q', 'expected'] as Method[]) curves[m] = compare(g, m, s.duA, s.duE, 500, s.duRuns, 1000).mean
    duelCache.set(key, curves)
  }
  // One seeded run per method, advanced to the shown episode, for the tables and greedy paths.
  const runs: Record<string, {L: Learner, path: ReturnType<typeof greedyPath>}> = {}
  for (const m of ['sarsa', 'q', 'expected'] as Method[]) {
    const k = m + key
    let L = duelRuns.get(k)
    if (!L || L.episode > s.duEp) {L = new Learner(g, {alpha: s.duA, epsilon: s.duE, method: m}, rng(8919)); duelRuns.set(k, L)}
    while (L.episode < s.duEp) L.episodeRun()
    const T = L
    runs[m] = {L, path: greedyPath(g, i => T.value(i))}
  }
  return {g, curves, runs}
}
export const fig63 = ref.fig63 as {alphas: number[], interim: Record<string, number[]>, longrun: Record<string, number[]>, interimRuns: number, longRuns: number}

// ------------------------------------------------------------------ the random walk (zone 3)
const walkCache = new Map<string, {td: number[], mc: number[]}>()
export function walk(s: State) {
  const key = s.batch ? 'batch' : s.aTD + ',' + s.aMC
  let curves = walkCache.get(key)
  if (!curves) {curves = s.batch ? batchCurves(100, 100, 9) : walkCurves(s.aTD, s.aMC, 100, 100, 5); walkCache.set(key, curves)}
  // One run of the same walks for the bars: seed 5, first run of the averaged experiment.
  const r = rng(5), eps: Ep[] = [], V = new Float64Array(5).fill(.5), W = new Float64Array(5).fill(.5)
  for (let e = 0; e < s.wEp; e++) {const ep = walkEpisode(r); eps.push(ep); if (!s.batch) {tdEpisode(V, ep, s.aTD); mcEpisode(W, ep, s.aMC)}}
  const td = s.batch ? (eps.length ? certaintyEquivalence(eps, 5) : Array(5).fill(.5)) : Array.from(V)
  const mc = s.batch ? (eps.length ? batchMC(eps, 5) : Array(5).fill(.5)) : Array.from(W)
  return {curves, td, mc, eps, last: eps[eps.length - 1]}
}
// ------------------------------------------------------------------ the drive home (zone 2)
const officeCache = new Map<number, ReturnType<typeof newOffice>>()
export function office(s: State) {
  let o = officeCache.get(s.oAlpha)
  if (!o) {o = newOffice(30, 2000, s.oAlpha, 11); officeCache.set(s.oAlpha, o)}
  return o
}
// ------------------------------------------------------------------ maximization bias (zone 6)
const biasCache = new Map<string, {q: number[], double: number[], source: string}>(), avgCache = new Map<string, {max: number, other: number}>()
export function bias(s: State) {
  const key = [s.nB, s.bA, s.bE].join()
  let c = biasCache.get(key)
  if (!c) {
    if (s.nB === 10 && s.bA === .1 && s.bE === .1) c = {q: ref.maxbias.q, double: ref.maxbias.double, source: '10,000 runs · sim/rl.py'}
    else c = {q: maxBias(false, 300, 1000, s.nB, s.bA, s.bE, 7).left, double: maxBias(true, 300, 1000, s.nB, s.bA, s.bE, 8).left, source: '1,000 runs · live'}
    biasCache.set(key, c)
  }
  const avgKey = s.nB + ',' + s.nS
  let avg = avgCache.get(avgKey)
  if (!avg) {avg = noisyAverages(s.nB, s.nS, 2000, 1); avgCache.set(avgKey, avg)}
  return {...c, est: noisyEstimates(s.nB, s.nS, s.draw), avg}
}
export {startOf}
