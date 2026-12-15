// Pure numerics for lecture 09. No DOM. Mirrored line for line by sim/rl.py; sim/check.ts compares them.
// Notation follows the slides: Q[s,a], v_WIP, alpha, gamma, (s_i, a_i, r_i, t_i).

// ------------------------------------------------------------------ seeded random numbers
/** mulberry32: the same 32-bit generator is implemented in sim/rl.py, so seeded runs match exactly. */
export function rng(seed: number) {
  let a = seed | 0
  return () => {
    a = a + 0x6D2B79F5 | 0
    let t = Math.imul(a ^ a >>> 15, 1 | a)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
export type Rand = () => number
/** Standard normal by Box–Muller (one draw per call). */
export function normal(r: Rand) {
  const u = 1 - r(), v = r()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}
/** Index of the largest entry, ties broken uniformly at random (as in the book's experiments). */
export function argmaxRandom(xs: ArrayLike<number>, r: Rand, from = 0, n = xs.length - from) {
  let best = -Infinity, count = 0, pick = 0
  for (let i = 0; i < n; i++) {
    const v = xs[from + i]
    if (v > best) {best = v; count = 1; pick = i}
    else if (v === best) {count++; if (r() * count < 1) pick = i}
  }
  return pick
}
export const fmt = (x: number, d = 2) => {
  if (!Number.isFinite(x)) return x > 0 ? '+∞' : x < 0 ? '−∞' : '—'
  const s = (Math.abs(x) < 5e-13 ? 0 : x).toFixed(d)
  return s.startsWith('-') ? '−' + s.slice(1) : s
}
export const trim = (x: number, d = 3) => fmt(+x.toFixed(d), Math.max(0, Math.min(d, (String(+Math.abs(x).toFixed(d)).split('.')[1] ?? '').length)))

// ------------------------------------------------------------------ the gridworld
export const PLAIN = 0, CLIFF = 1, WALL = 2, GOAL = 3, START = 4
export const ACTIONS = ['up', 'right', 'down', 'left'] as const
export const ARROWS = ['↑', '→', '↓', '←']
const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1]
export type Grid = {rows: number, cols: number, cells: number[], step: number, cliff: number, goal: number, gamma: number}
/** Sutton & Barto Example 6.6: 4 × 12, start bottom left, goal bottom right, the cliff between. */
export function cliffWorld(): Grid {
  const rows = 4, cols = 12, cells = Array(rows * cols).fill(PLAIN)
  cells[3 * cols] = START; cells[3 * cols + 11] = GOAL
  for (let c = 1; c < 11; c++) cells[3 * cols + c] = CLIFF
  return {rows, cols, cells, step: -1, cliff: -100, goal: 0, gamma: 1}
}
export const startOf = (g: Grid) => Math.max(0, g.cells.indexOf(START))
export const isFinal = (g: Grid, s: number) => g.cells[s] === GOAL
/** A state the agent can stand in and act from. */
export const acts = (g: Grid, s: number) => g.cells[s] === PLAIN || g.cells[s] === START
export type Outcome = {r: number, t: number, fell: boolean, done: boolean}
/** Deterministic dynamics. Walls and edges block (you stay, still pay a step). Stepping into the cliff pays the
 *  cliff reward and sends you back to the start without ending the episode (S&B Ex. 6.6). Stepping into the goal
 *  pays the step reward and ends the episode; the goal is a final state whose Q row is fixed at its reward (slide 25). */
export function move(g: Grid, s: number, a: number): Outcome {
  const r0 = Math.floor(s / g.cols), c0 = s % g.cols
  const r1 = r0 + DR[a], c1 = c0 + DC[a]
  if (r1 < 0 || r1 >= g.rows || c1 < 0 || c1 >= g.cols) return {r: g.step, t: s, fell: false, done: false}
  const t = r1 * g.cols + c1, kind = g.cells[t]
  if (kind === WALL) return {r: g.step, t: s, fell: false, done: false}
  if (kind === CLIFF) return {r: g.cliff, t: startOf(g), fell: true, done: false}
  return {r: g.step, t, fell: false, done: kind === GOAL}
}
/** Value iteration with the model the agent does not have: q*(s,a) = r + γ max_b q*(t,b). */
export function valueIteration(g: Grid, tol = 1e-12, cap = 5000) {
  const S = g.rows * g.cols, q = new Float64Array(S * 4)
  for (let s = 0; s < S; s++) if (isFinal(g, s)) q.fill(g.goal, 4 * s, 4 * s + 4)
  let sweeps = 0, delta = Infinity
  while (delta > tol && sweeps < cap) {
    delta = 0; sweeps++
    for (let s = 0; s < S; s++) {
      if (!acts(g, s)) continue
      for (let a = 0; a < 4; a++) {
        const o = move(g, s, a)
        let m = -Infinity
        for (let b = 0; b < 4; b++) m = Math.max(m, q[4 * o.t + b])
        const v = o.r + g.gamma * m
        delta = Math.max(delta, Math.abs(v - q[4 * s + a])); q[4 * s + a] = v
      }
    }
  }
  return {q, sweeps, converged: delta <= tol}
}
/** Cells reachable from the start (to warn about a goal that cannot be reached). */
export function reachable(g: Grid) {
  const seen = new Set([startOf(g)]), todo = [startOf(g)]
  while (todo.length) {
    const s = todo.pop()!
    if (!acts(g, s)) continue
    for (let a = 0; a < 4; a++) {const t = move(g, s, a).t; if (!seen.has(t)) {seen.add(t); todo.push(t)}}
  }
  return seen
}

// ------------------------------------------------------------------ control: Q-learning, Sarsa, Expected Sarsa, Double Q
export type Method = 'q' | 'sarsa' | 'expected' | 'double'
export const METHOD_NAME: Record<Method, string> = {q: 'Q-learning', sarsa: 'Sarsa', expected: 'Expected Sarsa', double: 'Double Q-learning'}
export type Params = {alpha: number, epsilon: number, method: Method}
/** One recorded update, with every number that went into it. */
export type Update = {
  i: number, episode: number, s: number, a: number, r: number, t: number, fell: boolean, done: boolean, explored: boolean,
  next?: number, nextValues: number[], cont: number, contHow: string, old: number, target: number, delta: number, updated: number,
  table: 1 | 2, alpha: number, gamma: number, method: Method
}
export class Learner {
  Q: Float64Array; Q2: Float64Array; visits: Uint32Array
  s: number; a = -1; episode = 0; steps = 0; updates = 0; ret = 0; epLen = 0
  returns: number[] = []; lengths: number[] = []; falls: number[] = []; fallsNow = 0
  last?: Update; trail: number[] = []; lastTrail: number[] = []
  g: Grid; p: Params; r: Rand; cap: number
  constructor(g: Grid, p: Params, r: Rand, cap = 2000) {
    this.g = g; this.p = p; this.r = r; this.cap = cap
    const n = g.rows * g.cols * 4
    this.Q = new Float64Array(n); this.Q2 = new Float64Array(n); this.visits = new Uint32Array(n)
    for (let s = 0; s < g.rows * g.cols; s++) if (isFinal(g, s)) {this.Q.fill(g.goal, 4 * s, 4 * s + 4); this.Q2.fill(g.goal, 4 * s, 4 * s + 4)}
    this.s = startOf(g); this.trail = [this.s]
  }
  /** Values the behaviour policy ranks: Q, or Q1 + Q2 for Double Q-learning. */
  private behaviour(s: number) {
    const v = [0, 1, 2, 3].map(b => this.Q[4 * s + b] + (this.p.method === 'double' ? this.Q2[4 * s + b] : 0))
    return v
  }
  /** ε-greedy: with probability ε a uniformly random action, otherwise a greedy one (ties at random). */
  choose(s: number): [number, boolean] {
    if (this.r() < this.p.epsilon) return [Math.floor(this.r() * 4), true]
    return [argmaxRandom(this.behaviour(s), this.r), false]
  }
  /** Probability the ε-greedy policy picks each action at s (greedy mass split among tied winners). */
  policy(s: number, table = this.Q) {
    const v = [0, 1, 2, 3].map(b => table[4 * s + b]), m = Math.max(...v), k = v.filter(x => x === m).length
    return v.map(x => this.p.epsilon / 4 + (x === m ? (1 - this.p.epsilon) / k : 0))
  }
  /** Take one real step and make one update. Returns the record of that update. */
  step(): Update {
    const {g, p} = this, Q = this.Q
    if (this.a < 0 || p.method !== 'sarsa') {const [a, e] = this.choose(this.s); this.a = a; this.explored = e}
    const s = this.s, a = this.a, explored = this.explored
    const o = move(g, s, a)
    let cont = 0, contHow = '', next: number | undefined, nextValues = [0, 1, 2, 3].map(b => Q[4 * o.t + b]), table: 1 | 2 = 1
    let target: number, old: number, upd: number
    const gm = g.gamma
    if (p.method === 'double') {
      table = this.r() < .5 ? 1 : 2
      const A = table === 1 ? this.Q : this.Q2, B = table === 1 ? this.Q2 : this.Q
      const star = argmaxRandom(A, this.r, 4 * o.t, 4)
      cont = B[4 * o.t + star]; next = star
      nextValues = [0, 1, 2, 3].map(b => A[4 * o.t + b])
      contHow = 'Q' + (table === 1 ? 2 : 1) + '[t, argmax_b Q' + table + '[t,b]] = Q' + (table === 1 ? 2 : 1) + '[t, ' + ACTIONS[star] + ']'
      old = A[4 * s + a]; target = o.r + gm * cont; upd = old + p.alpha * (target - old); A[4 * s + a] = upd
    } else {
      if (p.method === 'q') {
        cont = Math.max(...nextValues); contHow = 'max_b Q[t,b]'
      } else if (p.method === 'sarsa') {
        if (o.done) {next = 0; cont = Q[4 * o.t]}
        else {const [a2, e2] = this.choose(o.t); next = a2; this.nextExplored = e2; cont = Q[4 * o.t + a2]}
        contHow = 'Q[t, a_{i+1}]'
      } else {
        const pi = this.policy(o.t); cont = pi.reduce((sum, x, b) => sum + x * Q[4 * o.t + b], 0); contHow = 'Σ_b π(b|t) Q[t,b]'
      }
      old = Q[4 * s + a]; target = o.r + gm * cont; upd = old + p.alpha * (target - old); Q[4 * s + a] = upd
    }
    this.visits[4 * s + a]++
    const u: Update = {i: this.updates, episode: this.episode, s, a, r: o.r, t: o.t, fell: o.fell, done: o.done, explored, next, nextValues, cont, contHow,
      old, target, delta: target - old, updated: upd, table, alpha: p.alpha, gamma: gm, method: p.method}
    this.updates++; this.steps++; this.epLen++; this.ret += o.r; if (o.fell) this.fallsNow++
    this.last = u
    this.s = o.t; this.trail.push(o.t)
    if (p.method === 'sarsa') {this.a = next ?? -1; this.explored = this.nextExplored}
    else this.a = -1
    if (o.done || this.epLen >= this.cap) this.endEpisode()
    return u
  }
  private explored = false; private nextExplored = false
  endEpisode() {
    this.returns.push(this.ret); this.lengths.push(this.epLen); this.falls.push(this.fallsNow); this.lastTrail = this.trail
    this.episode++; this.ret = 0; this.epLen = 0; this.fallsNow = 0
    this.s = startOf(this.g); this.a = -1; this.trail = [this.s]
  }
  episodeRun() {const e = this.episode; let guard = 0; while (this.episode === e && guard++ < this.cap + 1) this.step()}
  run(episodes: number) {for (let k = 0; k < episodes; k++) this.episodeRun()}
  /** Values shown: Q, or the average of Q1 and Q2 for Double Q-learning. */
  value(i: number) {return this.p.method === 'double' ? (this.Q[i] + this.Q2[i]) / 2 : this.Q[i]}
}
/** Greedy path from the start under a table (stops at the goal, a repeat, or the cap). */
export function greedyPath(g: Grid, value: (i: number) => number, cap = 200) {
  const path = [startOf(g)], seen = new Set(path), actions: number[] = []
  let s = path[0], fell = false, reached = false
  for (let k = 0; k < cap; k++) {
    if (!acts(g, s)) break
    let best = -Infinity, a = 0
    for (let b = 0; b < 4; b++) {const v = value(4 * s + b); if (v > best) {best = v; a = b}}
    const o = move(g, s, a)
    actions.push(a)
    if (o.fell) {fell = true; break}
    path.push(o.t)
    if (o.done) {reached = true; break}
    if (seen.has(o.t)) break
    seen.add(o.t); s = o.t
  }
  return {path, actions, fell, reached}
}
/** Many independent runs of one method on one grid: mean return per episode. */
export function compare(g: Grid, method: Method, alpha: number, epsilon: number, episodes: number, runs: number, seed: number) {
  const mean = new Float64Array(episodes), pathCount = new Map<string, number>()
  let last: Learner | undefined
  for (let k = 0; k < runs; k++) {
    const L = new Learner(g, {alpha, epsilon, method}, rng(seed + 7919 * k))
    L.run(episodes)
    for (let e = 0; e < episodes; e++) mean[e] += L.returns[e] / runs
    const key = greedyPath(g, i => L.value(i)).path.join(',')
    pathCount.set(key, (pathCount.get(key) ?? 0) + 1)
    last = L
  }
  return {mean: Array.from(mean), last: last!, pathCount}
}
export function smooth(xs: number[], w: number) {
  return xs.map((_, i) => {let s = 0, n = 0; for (let j = Math.max(0, i - w + 1); j <= i; j++) {s += xs[j]; n++} return s / n})
}

// ------------------------------------------------------------------ prediction: the random walk (S&B Example 6.2)
export const WALK = ['A', 'B', 'C', 'D', 'E']
export const walkTruth = [1, 2, 3, 4, 5].map(k => k / 6)
/** One episode from C: list of [state, reward, next] with next = −1 (left end) or 5 (right end). */
export function walkEpisode(r: Rand) {
  const ep: [number, number, number][] = []
  let s = 2
  while (s >= 0 && s <= 4) {
    const t = r() < .5 ? s - 1 : s + 1
    ep.push([s, t === 5 ? 1 : 0, t]); s = t
  }
  return ep
}
const vOf = (V: ArrayLike<number>, t: number) => t < 0 || t > 4 ? 0 : V[t]
export function rms(V: ArrayLike<number>) {let e = 0; for (let i = 0; i < 5; i++) e += (V[i] - walkTruth[i]) ** 2; return Math.sqrt(e / 5)}
/** TD(0): v_WIP(S_t) += α (R_{t+1} + γ v_WIP(S_{t+1}) − v_WIP(S_t)) at every step. */
export function tdEpisode(V: Float64Array, ep: [number, number, number][], alpha: number) {
  for (const [s, r, t] of ep) V[s] += alpha * (r + vOf(V, t) - V[s])
}
/** Constant-α every-visit MC: v_WIP(S_t) += α (G_t − v_WIP(S_t)) after the episode (γ = 1). */
export function mcEpisode(V: Float64Array, ep: [number, number, number][], alpha: number) {
  let G = 0
  for (let k = ep.length - 1; k >= 0; k--) {G += ep[k][1]; V[ep[k][0]] += alpha * (G - V[ep[k][0]])}
}
/** Learning curves: RMS error after 0..episodes walks, averaged over runs (one shared set of walks per run). */
export function walkCurves(alphaTD: number, alphaMC: number, episodes: number, runs: number, seed: number) {
  const td = new Float64Array(episodes + 1), mc = new Float64Array(episodes + 1)
  for (let k = 0; k < runs; k++) {
    const r = rng(seed + 104729 * k), A = new Float64Array(5).fill(.5), B = new Float64Array(5).fill(.5)
    td[0] += rms(A) / runs; mc[0] += rms(B) / runs
    for (let e = 1; e <= episodes; e++) {
      const ep = walkEpisode(r)
      tdEpisode(A, ep, alphaTD); mcEpisode(B, ep, alphaMC)
      td[e] += rms(A) / runs; mc[e] += rms(B) / runs
    }
  }
  return {td: Array.from(td), mc: Array.from(mc)}
}
export type Ep = [number, number, number][]
/** Batch MC fixed point: the sample mean of the returns that followed each state (every visit). */
export function batchMC(eps: Ep[], n: number, init = .5) {
  const sum = new Float64Array(n), cnt = new Float64Array(n)
  for (const ep of eps) {let G = 0; for (let k = ep.length - 1; k >= 0; k--) {G += ep[k][1]; sum[ep[k][0]] += G; cnt[ep[k][0]]++}}
  return Array.from(sum, (x, i) => cnt[i] ? x / cnt[i] : init)
}
/** Batch TD(0) fixed point: the certainty-equivalence estimate. Fit the maximum-likelihood Markov model
 *  (transition fractions, mean reward per transition) and solve v = r̄ + P v exactly (γ = 1, terminals 0). */
export function certaintyEquivalence(eps: Ep[], n: number, init = .5) {
  const N = Array.from({length: n}, () => new Map<number, [number, number]>()), out = new Float64Array(n)
  for (const ep of eps) for (const [s, r, t] of ep) {const m = N[s], e = m.get(t) ?? [0, 0]; e[0]++; e[1] += r; m.set(t, e)}
  const seen = N.map(m => m.size > 0)
  // Solve (I − P) v = b by Gaussian elimination over the visited states.
  const idx = seen.map((x, i) => x ? i : -1).filter(i => i >= 0), k = idx.length
  const M = idx.map(() => new Float64Array(k + 1))
  idx.forEach((s, row) => {
    let tot = 0; for (const [c] of N[s].values()) tot += c
    M[row][row] += 1
    for (const [t, [c, rs]] of N[s]) {
      M[row][k] += rs / tot
      const col = idx.indexOf(t)
      if (col >= 0) M[row][col] -= c / tot
    }
  })
  for (let c = 0; c < k; c++) {
    let p = c; for (let r = c + 1; r < k; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    ;[M[c], M[p]] = [M[p], M[c]]
    for (let r = 0; r < k; r++) if (r !== c) {const f = M[r][c] / M[c][c]; for (let j = c; j <= k; j++) M[r][j] -= f * M[c][j]}
  }
  idx.forEach((s, row) => out[s] = M[row][k] / M[row][row])
  return Array.from(out, (x, i) => seen[i] ? x : init)
}
/** Batch updating as the book describes it: sum the increments over the whole batch, apply once, repeat. */
export function batchIterate(eps: Ep[], n: number, kind: 'td' | 'mc', alpha = .001, tol = 1e-10, cap = 200000) {
  const V = new Float64Array(n).fill(.5)
  for (let it = 0; it < cap; it++) {
    const inc = new Float64Array(n)
    for (const ep of eps) {
      if (kind === 'td') for (const [s, r, t] of ep) inc[s] += alpha * (r + (t < 0 || t >= n ? 0 : V[t]) - V[s])
      else {let G = 0; for (let k = ep.length - 1; k >= 0; k--) {G += ep[k][1]; inc[ep[k][0]] += alpha * (G - V[ep[k][0]])}}
    }
    let big = 0; for (let s = 0; s < n; s++) {V[s] += inc[s]; big = Math.max(big, Math.abs(inc[s]))}
    if (big < tol) return {V: Array.from(V), sweeps: it + 1}
  }
  return {V: Array.from(V), sweeps: cap}
}
/** Figure 6.2: after each new walk, refit all walks so far to the batch answer; RMS averaged over runs. */
export function batchCurves(episodes: number, runs: number, seed: number) {
  const td = new Float64Array(episodes), mc = new Float64Array(episodes)
  for (let k = 0; k < runs; k++) {
    const r = rng(seed + 15485863 * k), eps: Ep[] = []
    for (let e = 0; e < episodes; e++) {
      eps.push(walkEpisode(r))
      td[e] += rms(certaintyEquivalence(eps, 5)) / runs
      mc[e] += rms(batchMC(eps, 5)) / runs
    }
  }
  return {td: Array.from(td), mc: Array.from(mc)}
}
/** Example 6.4, "You are the predictor": A,0,B,0 then six B,1 and one B,0. States A = 0, B = 1. */
export const predictorEpisodes: Ep[] = [[[0, 0, 1], [1, 0, -1]], ...Array.from({length: 6}, () => [[1, 1, -1]] as Ep), [[1, 0, -1]]]

// ------------------------------------------------------------------ the drive home (S&B Example 6.1)
export const drive = {
  states: ['leaving office', 'reach car', 'exiting highway', '2ndary road', 'home street', 'arrive home'],
  short: ['office', 'car', 'exit', '2ndary', 'street', 'home'],
  elapsed: [0, 5, 20, 30, 40, 43], toGo: [30, 35, 15, 10, 3, 0]
}
export const predictedTotal = drive.elapsed.map((e, i) => e + drive.toGo[i])
/** Error recommended at each state: MC uses the actual outcome G_t, TD the next prediction (γ = 1). */
export function driveErrors(kind: 'mc' | 'td') {
  const n = drive.elapsed.length, actual = drive.elapsed[n - 1]
  return drive.toGo.slice(0, n - 1).map((v, i) => kind === 'mc' ? (actual - drive.elapsed[i]) - v : (drive.elapsed[i + 1] - drive.elapsed[i]) + drive.toGo[i + 1] - v)
}
/** Slide 11 / Exercise 6.2: a new office feeding the same car park. Legs are random; the old states are already learned. */
export const legs = {mean: [8, 15, 10, 7, 3], sd: [1.5, 5, 4, 3, 1]}
export function newOffice(days: number, runs: number, alpha: number, seed: number, guess = 30) {
  const truthAfter = legs.mean.map((_, i) => legs.mean.slice(i).reduce((a, b) => a + b, 0))
  const vTrue = truthAfter[0], known = truthAfter[1]
  const td = new Float64Array(days + 1), mc = new Float64Array(days + 1)
  for (let k = 0; k < runs; k++) {
    const r = rng(seed + 7 * k + 1)
    let a = guess, b = guess
    td[0] += (a - vTrue) ** 2 / runs; mc[0] += (b - vTrue) ** 2 / runs
    for (let d = 1; d <= days; d++) {
      const L = legs.mean.map((m, i) => Math.max(.5, m + legs.sd[i] * normal(r)))
      const G = L.reduce((x, y) => x + y, 0)
      a += alpha * (L[0] + known - a)       // TD: first leg, then the old, reliable estimate for the car park
      b += alpha * (G - b)                  // MC: the whole noisy drive
      td[d] += (a - vTrue) ** 2 / runs; mc[d] += (b - vTrue) ** 2 / runs
    }
  }
  return {td: Array.from(td, Math.sqrt), mc: Array.from(mc, Math.sqrt), vTrue, known}
}

// ------------------------------------------------------------------ maximization bias (S&B Example 6.7)
/** A: right ends with 0; left goes to B with 0. B: nB actions, each ends with a reward drawn from N(−0.1, 1).
 *  Returns the fraction of runs that chose left from A in each episode, and B's final estimates of the last run. */
export function maxBias(double: boolean, episodes: number, runs: number, nB: number, alpha: number, epsilon: number, seed: number) {
  const left = new Float64Array(episodes)
  let lastB: number[] = [], lastA: number[] = [], lastB2: number[] = []
  const meanB = new Float64Array(episodes)
  for (let k = 0; k < runs; k++) {
    const r = rng(seed + 31 * k + 3)
    const A1 = [0, 0], A2 = [0, 0], B1 = new Float64Array(nB), B2 = new Float64Array(nB)
    const pickA = () => {
      if (r() < epsilon) return Math.floor(r() * 2)
      return argmaxRandom(double ? [A1[0] + A2[0], A1[1] + A2[1]] : A1, r)
    }
    const pickB = () => {
      if (r() < epsilon) return Math.floor(r() * nB)
      return argmaxRandom(double ? Array.from(B1, (x, i) => x + B2[i]) : B1, r)
    }
    for (let e = 0; e < episodes; e++) {
      const a = pickA()
      if (a === 1) {
        // right: terminal, reward 0
        if (double && r() >= .5) A2[1] += alpha * (0 - A2[1]); else A1[1] += alpha * (0 - A1[1])
      } else {
        left[e] += 1 / runs
        // left: to B with reward 0, then update with B's values
        if (double) {
          if (r() < .5) {const b = argmaxRandom(B1, r); A1[0] += alpha * (0 + B2[b] - A1[0])}
          else {const b = argmaxRandom(B2, r); A2[0] += alpha * (0 + B1[b] - A2[0])}
        } else {
          let m = -Infinity; for (const x of B1) m = Math.max(m, x)
          A1[0] += alpha * (0 + m - A1[0])
        }
        const b = pickB(), rew = -.1 + normal(r)
        if (double && r() >= .5) B2[b] += alpha * (rew - B2[b]); else B1[b] += alpha * (rew - B1[b])
      }
      let m = -Infinity; for (let i = 0; i < nB; i++) m = Math.max(m, double ? (B1[i] + B2[i]) / 2 : B1[i])
      meanB[e] += m / runs
    }
    if (k === runs - 1) {lastB = Array.from(B1); lastB2 = Array.from(B2); lastA = double ? [(A1[0] + A2[0]) / 2, (A1[1] + A2[1]) / 2] : A1.slice()}
  }
  return {left: Array.from(left), maxB: Array.from(meanB), lastB, lastB2, lastA}
}

// ------------------------------------------------------------------ the update checker
export type Check = {method: 'td' | 'sarsa' | 'q' | 'expected', alpha: number, gamma: number, old: number, r: number, next: number[], nextAction: number, epsilon: number, final: boolean}
export function checkUpdate(c: Check) {
  let cont = 0, how = ''
  const m = Math.max(...c.next)
  if (c.final) {cont = 0; how = 'the next state is terminal, so its value is 0'}
  else if (c.method === 'td') {cont = c.next[0]; how = 'v_WIP(t) = ' + trim(cont)}
  else if (c.method === 'sarsa') {cont = c.next[c.nextAction]; how = 'Q[t, a_{i+1}] = Q[t, ' + (c.nextAction + 1) + '] = ' + trim(cont)}
  else if (c.method === 'q') {cont = m; how = 'max_b Q[t,b] = ' + trim(m)}
  else {
    const k = c.next.filter(x => x === m).length, n = c.next.length
    const pi = c.next.map(x => c.epsilon / n + (x === m ? (1 - c.epsilon) / k : 0))
    cont = pi.reduce((s, p, b) => s + p * c.next[b], 0)
    how = 'Σ_b π(b|t) Q[t,b] = ' + pi.map((p, b) => trim(p, 4) + '·' + trim(c.next[b])).join(' + ') + ' = ' + trim(cont, 4)
  }
  const target = c.r + c.gamma * cont, delta = target - c.old, updated = c.old + c.alpha * delta
  return {cont, how, target, delta, updated}
}

// ------------------------------------------------------------------ the statistics behind maximization bias (S&B §6.7)
/** nB actions, all truly worth mean; each estimate is the average of n rewards drawn from N(mean, 1).
 *  Two independent sets: the max of set 1 is biased upward; set 2 evaluated at set 1's argmax is not. */
export function noisyEstimates(nB: number, n: number, seed: number, mean = -.1) {
  const r = rng(seed)
  const draw = () => Array.from({length: nB}, () => {let t = 0; for (let k = 0; k < n; k++) t += mean + normal(r); return t / n})
  const q1 = draw(), q2 = draw(), pick = q1.indexOf(Math.max(...q1))
  return {q1, q2, pick, max: q1[pick], other: q2[pick]}
}
export function noisyAverages(nB: number, n: number, draws: number, seed: number, mean = -.1) {
  let m = 0, o = 0
  for (let d = 0; d < draws; d++) {const e = noisyEstimates(nB, n, seed + 7 * d, mean); m += e.max / draws; o += e.other / draws}
  return {max: m, other: o}
}
