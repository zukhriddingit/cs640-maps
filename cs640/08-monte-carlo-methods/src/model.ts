// Every number on the map is computed here, live, from the rules of the game. Pure functions and
// small classes only; sim/check.ts runs them under node against sim/mc.py's reference numbers.

// ------------------------------------------------------------------ random numbers
/** Seedable generator (mulberry32), so a run can be replayed and scrubbed backwards. */
export class Rand {
  private a: number
  constructor(seed: number) {this.a = (seed * 2654435761) >>> 0 || 1}
  next() {
    let t = this.a += 0x6D2B79F5
    t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61)
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
  int(n: number) {return Math.floor(this.next() * n)}
}

// ------------------------------------------------------------------ blackjack, S&B Example 5.1
/** Infinite deck: 13 ranks equally likely, face cards count 10, an ace counts 11 whenever safe. */
export const draw = (R: Rand) => Math.min(1 + R.int(13), 10)
export const add = (p: number, u: number, c: number): [number, number] => {
  p += c
  if (c === 1 && p <= 11) {p += 10; u = 1}
  if (p > 21 && u) {p -= 10; u = 0}
  return [p, u]
}
/** 200 decision states: usable ace (0/1) × player sum 12–21 × dealer showing A–10. */
export const stateOf = (p: number, u: number, d: number) => u * 100 + (p - 12) * 10 + (d - 1)
export const unpack = (s: number) => ({p: Math.floor(s / 10) % 10 + 12, u: Math.floor(s / 100), d: s % 10 + 1})
export const cardName = (c: number) => c === 1 ? 'A' : String(c)
export const stateName = (s: number) => {const {p, u, d} = unpack(s); return (u ? 'soft ' : 'hard ') + p + ' v ' + cardName(d)}
export const STICK = 0, HIT = 1
export const PI20 = (s: number) => unpack(s).p < 20 ? HIT : STICK

// Exact values by recursion over the rules: our check on the simulation, never used by the agent.
const lawMemo = new Map<string, number[]>()
/** Dealer's final total distribution [17, 18, 19, 20, 21, bust] from the hand (h, u). */
export function law(h: number, u: number): number[] {
  if (h > 21) return [0, 0, 0, 0, 0, 1]
  if (h >= 17) return [17, 18, 19, 20, 21].map(t => +(t === h))
  const key = h + ',' + u
  const hit = lawMemo.get(key)
  if (hit) return hit
  const out = [0, 0, 0, 0, 0, 0]
  for (let r = 1; r <= 13; r++) law(...add(h, u, Math.min(r, 10))).forEach((x, i) => out[i] += x / 13)
  lawMemo.set(key, out)
  return out
}
export function dealerFrom(d: number) {
  const out = [0, 0, 0, 0, 0, 0], [h, u] = add(0, 0, d)
  for (let r = 1; r <= 13; r++) law(...add(h, u, Math.min(r, 10))).forEach((x, i) => out[i] += x / 13)
  return out
}
export function stickValue(p: number, d: number) {
  const L = dealerFrom(d)
  let v = L[5]
  for (let i = 0; i < 5; i++) v += L[i] * Math.sign(p - (17 + i))
  return v
}
const vMemo = new Map<string, number>()
export function exactV(p: number, u: number, d: number, mode: 'pi20' | 'opt'): number {
  if (p > 21) return -1
  const key = p + ',' + u + ',' + d + mode
  const hit = vMemo.get(key)
  if (hit !== undefined) return hit
  const v = mode === 'pi20' ? (p >= 20 ? stickValue(p, d) : exactHit(p, u, d, mode)) : Math.max(stickValue(p, d), exactHit(p, u, d, mode))
  vMemo.set(key, v)
  return v
}
export function exactHit(p: number, u: number, d: number, mode: 'pi20' | 'opt') {
  let v = 0
  for (let r = 1; r <= 13; r++) v += exactV(...add(p, u, Math.min(r, 10)), d, mode) / 13
  return v
}
export const EXACT = Array.from({length: 200}, (_, s) => {const {p, u, d} = unpack(s); return exactV(p, u, d, 'pi20')})
export const QSTAR = Array.from({length: 200}, (_, s) => {const {p, u, d} = unpack(s); return [stickValue(p, d), exactHit(p, u, d, 'opt')]})
export const OPTIMAL = QSTAR.map(q => q[1] > q[0] ? HIT : STICK)

/** One hand, with every card kept so the strip can show it. */
export type Step = {s: number, a: number, card?: number}
export type Hand = {up: number, hidden: number, player: number[], dealer: number[], steps: Step[], g: number, natural: boolean, dealerTotal: number}
/** Dealer reveals the hidden card and hits below 17. */
function dealerPlays(R: Rand, up: number, hidden: number, p: number) {
  const dealer = [hidden]
  let [h, u] = add(...add(0, 0, up), hidden)
  while (h < 17) {const c = draw(R); dealer.push(c); [h, u] = add(h, u, c)}
  return {dealer, h, g: h > 21 || p > h ? 1 : p < h ? -1 : 0}
}
/**
 * Play one hand. `policy(s)` gives the action in a decision state. With `start` the episode
 * begins in that state and action (exploring starts, or a probe that fixes the first move).
 */
export function playHand(R: Rand, policy: (s: number) => number, start?: {s: number, a: number}): Hand {
  let up: number, hidden: number, player: number[], p: number, u: number
  if (start) {
    const x = unpack(start.s); up = x.d; hidden = draw(R); player = []; p = x.p; u = x.u
  } else {
    up = draw(R); hidden = draw(R); player = [draw(R), draw(R)]
    ;[p, u] = add(...add(0, 0, player[0]), player[1])
    if (p === 21) {
      const dealerNatural = (up === 1 && hidden === 10) || (up === 10 && hidden === 1)
      return {up, hidden, player, dealer: [hidden], steps: [], g: dealerNatural ? 0 : 1, natural: true, dealerTotal: dealerNatural ? 21 : 0}
    }
    while (p < 12) {const c = draw(R); player.push(c); [p, u] = add(p, u, c)}
  }
  const steps: Step[] = []
  let first = start?.a
  for (;;) {
    const s = stateOf(p, u, up), a = first ?? policy(s)
    first = undefined
    if (a === STICK) {
      steps.push({s, a})
      const D = dealerPlays(R, up, hidden, p)
      return {up, hidden, player, dealer: D.dealer, steps, g: D.g, natural: false, dealerTotal: D.h}
    }
    const c = draw(R); player.push(c); steps.push({s, a, card: c})
    ;[p, u] = add(p, u, c)
    if (p > 21) return {up, hidden, player, dealer: [hidden], steps, g: -1, natural: false, dealerTotal: 0}
  }
}

// ------------------------------------------------------------------ prediction: S&B §5.1, Fig. 5.1
/** First-visit and every-visit MC prediction of stick-on-20, run side by side on the same hands. */
export class Predictor {
  hands = 0; naturals = 0; repeats = 0
  first = {n: new Float64Array(200), sum: new Float64Array(200)}
  every = {n: new Float64Array(200), sum: new Float64Array(200)}
  last?: Hand
  private R: Rand
  readonly seed: number
  constructor(seed = 1) {this.seed = seed; this.R = new Rand(seed)}
  run(target: number) {
    for (; this.hands < target; this.hands++) {
      const h = playHand(this.R, PI20)
      if (h.natural) this.naturals++
      const seen = new Set<number>()
      // Backwards through the episode: G ← γG + R. Only the last reward is nonzero, γ = 1.
      let G = 0
      for (let t = h.steps.length - 1; t >= 0; t--) {
        G = (t === h.steps.length - 1 ? h.g : 0) + G
        const s = h.steps[t].s
        this.every.n[s]++; this.every.sum[s] += G
      }
      h.steps.forEach((st, t) => {
        if (seen.has(st.s)) {this.repeats++; return}
        seen.add(st.s)
        void t
        this.first.n[st.s]++; this.first.sum[st.s] += h.g
      })
      this.last = h
    }
    return this
  }
  value(s: number, kind: 'first' | 'every' = 'first') {const k = this[kind]; return k.n[s] ? k.sum[s] / k.n[s] : 0}
  rms(kind: 'first' | 'every' = 'first') {
    let e = 0, m = 0
    for (let s = 0; s < 200; s++) if (this[kind].n[s]) {e += (this.value(s, kind) - EXACT[s]) ** 2; m++}
    return m ? Math.sqrt(e / m) : NaN
  }
}

// ------------------------------------------------------------------ one state, many rollouts (slides 5–7, 10)
export const PROBE = stateOf(14, 0, 6)
export const PROBE_Q = [stickValue(14, 6), exactHit(14, 0, 6, 'pi20')]
/** Returns of N rollouts from the probe state with a fixed first action, then stick-on-20. */
export function probeReturns(seed: number, a: number, N: number) {
  const R = new Rand(seed), g = new Int8Array(N)
  for (let i = 0; i < N; i++) g[i] = playHand(R, PI20, {s: PROBE, a}).g
  return g
}
/** The incremental rule V ← V + (G − V)/N, step by step, from an arbitrary initial guess. */
export function incremental(g: ArrayLike<number>, v0 = 0) {
  const out: number[] = []
  let v = v0
  for (let n = 1; n <= g.length; n++) {v += (g[n - 1] - v) / n; out.push(v)}
  return out
}
export function stats(g: ArrayLike<number>) {
  let m = 0, q = 0
  for (let i = 0; i < g.length; i++) m += g[i]
  m /= g.length || 1
  for (let i = 0; i < g.length; i++) q += (g[i] - m) ** 2
  return {mean: m, sd: Math.sqrt(q / Math.max(1, g.length - 1))}
}
/** Slide 10: repeat batches of N rollouts; histogram of batch means per N (columns) over [−1, 1]. */
export const SE_SIZES = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024]
export function batches(seed: number, a: number, perSize = 200, bins = 21) {
  const R = new Rand(seed), grid = new Float64Array(SE_SIZES.length * bins), spread: number[] = []
  SE_SIZES.forEach((N, c) => {
    const means: number[] = []
    for (let b = 0; b < perSize; b++) {
      let s = 0
      for (let i = 0; i < N; i++) s += playHand(R, PI20, {s: PROBE, a}).g
      means.push(s / N)
    }
    for (const m of means) {
      const row = Math.min(bins - 1, Math.max(0, Math.round((1 - m) / 2 * (bins - 1))))
      grid[row * SE_SIZES.length + c] += 1 / perSize
    }
    spread.push(stats(means).sd)
  })
  return {grid, spread, bins}
}

// ------------------------------------------------------------------ control: S&B §§5.3, 5.4, 5.7
export type Method = 'es' | 'soft' | 'off' | 'greedy' | 'fixed' | 'esfixed'
/**
 * Monte Carlo control on blackjack. 'es': exploring starts, greedy policy (Fig. 5.2).
 * 'soft': on-policy first-visit with an ε-greedy policy and ordinary deals. 'greedy': the same
 * without exploration (shows the problem of maintaining exploration). 'off': off-policy MC
 * control with weighted importance sampling, behaviour ε-greedy w.r.t. Q, target greedy.
 */
export class Controller {
  episodes = 0
  Q = Array.from({length: 200}, () => [0, 0])
  C = Array.from({length: 200}, () => [0, 0])     // counts (on-policy) or cumulative weights (off-policy)
  visits = Array.from({length: 200}, () => [0, 0]) // pairs that appeared in an episode, any method
  policy = Array.from({length: 200}, (_, s) => PI20(s))
  used = 0   // off-policy: pairs actually updated (nonzero weight)
  last?: Hand
  private R: Rand
  readonly method: Method; readonly eps: number; readonly seed: number
  constructor(method: Method, eps = .1, seed = 1) {this.method = method; this.eps = eps; this.seed = seed; this.R = new Rand(seed)}
  greedy(s: number) {return this.Q[s][HIT] > this.Q[s][STICK] ? HIT : STICK}
  private soft(s: number) {return this.R.next() < this.eps ? this.R.int(2) : this.policy[s]}
  run(target: number) {
    const m = this.method, probs: number[] = []
    for (; this.episodes < target; this.episodes++) {
      let h: Hand
      if (m === 'es' || m === 'esfixed') h = playHand(this.R, s => this.policy[s], {s: this.R.int(200), a: this.R.int(2)})
      else if (m === 'soft') h = playHand(this.R, s => this.soft(s))
      else if (m === 'off') {
        // Behaviour: ε-greedy with respect to the current Q. Keep b(A_t|S_t) as it was when acting.
        probs.length = 0
        h = playHand(this.R, s => {
          const g = this.greedy(s), a = this.R.next() < this.eps ? this.R.int(2) : g
          probs.push(a === g ? 1 - this.eps / 2 : this.eps / 2); return a
        })
      } else if (m === 'fixed') h = playHand(this.R, PI20)
      else h = playHand(this.R, s => this.policy[s])
      this.last = h
      for (const st of h.steps) this.visits[st.s][st.a]++
      if (m === 'off') {
        // Backwards with weight W; stop at the first action the greedy target would not take.
        let W = 1
        for (let t = h.steps.length - 1; t >= 0; t--) {
          const {s, a} = h.steps[t]
          this.C[s][a] += W; this.Q[s][a] += W / this.C[s][a] * (h.g - this.Q[s][a]); this.used++
          this.policy[s] = this.greedy(s)
          if (a !== this.policy[s]) break
          W /= probs[t]   // π(a|s) = 1 for the greedy target, so the ratio is 1 / b(a|s)
        }
      } else {
        // States cannot repeat within a blackjack hand, so every pair is a first visit.
        for (const {s, a} of h.steps) {
          this.C[s][a]++; this.Q[s][a] += (h.g - this.Q[s][a]) / this.C[s][a]
          if (m !== 'fixed' && m !== 'esfixed') this.policy[s] = this.greedy(s)
        }
      }
    }
    return this
  }
  agreement() {let k = 0; for (let s = 0; s < 200; s++) k += +(this.policy[s] === OPTIMAL[s]); return k}
  untried() {let k = 0; for (let s = 0; s < 200; s++) k += +!this.visits[s][0] + +!this.visits[s][1]; return k}
}

// ------------------------------------------------------------------ importance sampling, S&B §5.5 Example 5.4
export const SOFT13 = stateOf(13, 1, 2)
export const SOFT13_V = exactV(13, 1, 2, 'pi20')
/** Behaviour: a fair coin for hit or stick. Target: stick only on 20 or 21. Ratio ρ = Π π/b. */
export function offEpisode(R: Rand) {
  const h = playHand(R, () => R.int(2), {s: SOFT13, a: R.int(2)})
  let rho = 1
  for (const {s, a} of h.steps) rho *= (a === PI20(s) ? 1 : 0) / .5
  return {h, rho}
}
export const IS_COLS = 40, IS_ROWS = 30, IS_LO = -3, IS_HI = 3
/** n strictly increasing, then roughly log-spaced, ending exactly at 10^decades. */
export function logSteps(cols: number, decades: number) {
  const out: number[] = []
  for (let k = 0; k < cols; k++) out.push(Math.max(k ? out[k - 1] + 1 : 1, Math.round(10 ** (decades * k / (cols - 1)))))
  return out
}
export const isCheckpoints = logSteps(IS_COLS, 4)
export function isBench(seed: number, runs = 100, episodes = 10000) {
  const R = new Rand(seed)
  const ord = new Float64Array(IS_COLS * IS_ROWS), wt = new Float64Array(IS_COLS * IS_ROWS)
  const mseO = new Float64Array(IS_COLS), mseW = new Float64Array(IS_COLS), meanO = new Float64Array(IS_COLS), meanW = new Float64Array(IS_COLS)
  const sample: {steps: Step[], g: number, rho: number}[] = []
  let ratioSum = 0, positive = 0
  const row = (v: number) => Math.min(IS_ROWS - 1, Math.max(0, Math.floor((IS_HI - v) / (IS_HI - IS_LO) * IS_ROWS)))
  for (let r = 0; r < runs; r++) {
    let num = 0, den = 0, k = 0
    for (let e = 1; e <= episodes; e++) {
      const {h, rho} = offEpisode(R)
      num += rho * h.g; den += rho; ratioSum += rho; positive += +(rho > 0)
      if (r === 0 && sample.length < 14) sample.push({steps: h.steps, g: h.g, rho})
      while (k < IS_COLS && isCheckpoints[k] === e) {
        const o = num / e, w = den > 0 ? num / den : 0
        ord[row(o) * IS_COLS + k] += 1 / runs; wt[row(w) * IS_COLS + k] += 1 / runs
        mseO[k] += (o - SOFT13_V) ** 2 / runs; mseW[k] += (w - SOFT13_V) ** 2 / runs
        meanO[k] += o / runs; meanW[k] += w / runs
        k++
      }
    }
  }
  return {ord, wt, mseO, mseW, meanO, meanW, sample, meanRatio: ratioSum / (runs * episodes), positive: positive / (runs * episodes)}
}
export const binValue = (row: number) => IS_HI - (row + .5) * (IS_HI - IS_LO) / IS_ROWS

// ------------------------------------------------------------------ infinite variance, S&B Example 5.5
/** One state; b picks left or right fairly; π always left. Left: back w.p. .9 (0), else end (+1). Right: end (0). */
export const LOOP_COLS = 36
export const loopCheckpoints = logSteps(LOOP_COLS, 6)
export function loopRuns(seed: number, runs = 10, episodes = 1_000_000) {
  const R = new Rand(seed)
  const ord = Array.from({length: runs}, () => new Float64Array(LOOP_COLS))
  const wt = Array.from({length: runs}, () => new Float64Array(LOOP_COLS))
  let biggest = 0
  for (let r = 0; r < runs; r++) {
    let num = 0, den = 0, k = 0
    for (let e = 1; e <= episodes; e++) {
      let rho = 1, g = 0
      for (;;) {
        if (R.next() < .5) {rho = 0; break}          // right: target never goes right
        rho *= 2
        if (R.next() < .1) {g = 1; break}            // left and out, reward +1
      }
      num += rho * g; den += rho
      if (rho * g > biggest) biggest = rho * g
      while (k < LOOP_COLS && loopCheckpoints[k] === e) {ord[r][k] = num / e; wt[r][k] = den > 0 ? num / den : 0; k++}
    }
  }
  return {ord, wt, biggest}
}

// ------------------------------------------------------------------ a homework-style episode
export type Visit = {state: string, reward: number}
/** Parse "A +3, B -1, A 2" → states with the reward that follows each one. */
export function parseEpisode(text: string): {steps?: Visit[], error?: string} {
  const parts = text.split(/[,;\n]+/).map(t => t.trim()).filter(Boolean)
  if (!parts.length) return {error: 'Type at least one step, like A +1'}
  if (parts.length > 14) return {error: 'At most 14 steps fit on the strip'}
  const steps: Visit[] = []
  for (const p of parts) {
    const m = p.match(/^([A-Za-z][\w']{0,5})\s*[: ]\s*([+\-−]?\s*\d+(?:\.\d+)?)$/)
    if (!m) return {error: 'Could not read “' + p + '”. Write a state name, a space, then the reward'}
    steps.push({state: m[1], reward: Number(m[2].replace('−', '-').replace(/\s/g, ''))})
  }
  return {steps}
}
/** G_t backwards, then the first-visit and every-visit averages per state for this one episode. */
export function episodeReturns(steps: Visit[], gamma: number) {
  const G = new Array<number>(steps.length)
  let g = 0
  for (let t = steps.length - 1; t >= 0; t--) {g = steps[t].reward + gamma * g; G[t] = g}
  const first = new Map<string, number>(), all = new Map<string, number[]>(), firstAt = new Set<number>()
  steps.forEach((v, t) => {
    if (!first.has(v.state)) {first.set(v.state, G[t]); firstAt.add(t)}
    all.set(v.state, [...all.get(v.state) ?? [], G[t]])
  })
  const every = new Map([...all].map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]))
  return {G, first, every, all, firstAt}
}
export const round = (x: number, d = 4) => +x.toFixed(d)
export const fmt = (x: number, d = 3) => {
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞'
  const v = round(x, d)
  return (v < 0 ? '−' : '') + Math.abs(v).toString()
}

// ------------------------------------------------------------------ Monte Carlo tree search
// A small two-player game made for this map: depth 4, three moves each, MAX at depths 0 and 2,
// MIN at 1 and 3, 81 outcomes (1 = MAX wins). Root move A is a trap, B wins with best play.
const blk = (...c: number[][]) => c.flat()
export const LEAVES = [
  ...blk([1, 1, 1], [1, 1, 0], [1, 0, 1], [1, 1, 1], [1, 0, 1], [1, 1, 0], [1, 1, 0], [1, 0, 1], [0, 1, 1]),
  ...blk([1, 1, 1], [0, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 1], [0, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 1]),
  ...blk([1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [0, 0, 0], [0, 1, 1], [1, 0, 0], [0, 0, 0])]
export const DEPTH = 4, LEVEL = [1, 3, 9, 27, 81], OFFSET = [0, 1, 4, 13, 40], NODES = 121
export const nodeId = (d: number, i: number) => OFFSET[d] + i
export const nodeOf = (id: number) => {let d = 0; while (d < DEPTH && id >= OFFSET[d + 1]) d++; return {d, i: id - OFFSET[d]}}
export const MOVES = ['A', 'B', 'C']
export function nodeName(d: number, i: number) {
  let s = ''
  for (let k = d; k > 0; k--) {s = 'abc'[i % 3] + s; i = Math.floor(i / 3)}
  return d ? s[0].toUpperCase() + s.slice(1) : 'root'
}
export function minimaxOf(d: number, i: number): number {
  if (d === DEPTH) return LEAVES[i]
  const v = [0, 1, 2].map(j => minimaxOf(d + 1, 3 * i + j))
  return d % 2 === 0 ? Math.max(...v) : Math.min(...v)
}
export const MINIMAX = Array.from({length: NODES}, (_, id) => {const {d, i} = nodeOf(id); return minimaxOf(d, i)})
export type Iteration = {path: number[], expanded: number, rollout: number[], reward: number}
export type Rule = 'visits' | 'mean'
/** UCT search with the slide's score X_j + α √(2 ln n / n_j); X_j is the mover's win rate. */
export class Search {
  N = new Float64Array(NODES); W = new Float64Array(NODES); inTree = new Uint8Array(NODES)
  log: Iteration[] = []
  private R: Rand
  readonly alpha: number; readonly informed: boolean; readonly seed: number
  constructor(alpha = 1, informed = false, seed = 1) {this.alpha = alpha; this.informed = informed; this.seed = seed; this.R = new Rand(seed); this.inTree[0] = 1}
  /** Mover's view of a child: MAX nodes want wins, MIN nodes want MAX's losses. */
  x(child: number, parentDepth: number) {const m = this.W[child] / this.N[child]; return parentDepth % 2 ? 1 - m : m}
  bonus(child: number, parent: number) {return this.alpha * Math.sqrt(2 * Math.log(this.N[parent]) / this.N[child])}
  iterate() {
    let d = 0, i = 0
    const path = [0]
    let expanded = -1
    while (d < DEPTH) {
      const kids = [0, 1, 2].map(j => nodeId(d + 1, 3 * i + j)), untried = kids.filter(k => !this.inTree[k])
      const parent = nodeId(d, i)
      let k: number
      if (untried.length) {k = untried[this.R.int(untried.length)]; this.inTree[k] = 1; expanded = k}
      else k = kids.reduce((a, b) => this.x(b, d) + this.bonus(b, parent) > this.x(a, d) + this.bonus(a, parent) ? b : a)
      path.push(k); d++; i = nodeOf(k).i
      if (expanded >= 0) break
    }
    // Simulation beyond the tree with the rollout policy.
    const rollout: number[] = []
    while (d < DEPTH) {
      const kids = [0, 1, 2].map(j => 3 * i + j)
      if (this.informed && d === 3) {
        const losing = kids.filter(c => LEAVES[c] === 0)
        i = losing.length ? losing[this.R.int(losing.length)] : kids[this.R.int(3)]
      } else i = kids[this.R.int(3)]
      d++; rollout.push(nodeId(d, i))
    }
    const reward = LEAVES[i]
    for (const k of path) {this.N[k]++; this.W[k] += reward}
    this.log.push({path, expanded, rollout, reward})
  }
  run(target: number) {while (this.log.length < target) this.iterate(); return this}
  children(id: number) {const {d, i} = nodeOf(id); return d < DEPTH ? [0, 1, 2].map(j => nodeId(d + 1, 3 * i + j)) : []}
  /** The move recommended after search: most visits (Silver et al. 2016) or best mean. */
  pick(rule: Rule) {
    const kids = this.children(0).filter(k => this.N[k] > 0)
    if (!kids.length) return -1
    const key = (k: number) => rule === 'visits' ? this.N[k] + this.W[k] / this.N[k] * 1e-6 : this.W[k] / this.N[k] + this.N[k] * 1e-9
    return kids.reduce((a, b) => key(b) > key(a) ? b : a) - 1
  }
  size() {let k = 0; for (const x of this.inTree) k += x; return k}
}
export const BUDGETS = Array.from({length: 13}, (_, k) => 2 ** k)
/** Share of independent searches recommending each root move after each budget. */
export function accuracy(alpha: number, informed: boolean, rule: Rule, seeds = 120) {
  const share = new Float64Array(3 * BUDGETS.length)
  for (let seed = 1; seed <= seeds; seed++) {
    const S = new Search(alpha, informed, 1000 + seed)
    BUDGETS.forEach((b, c) => {S.run(b); const m = S.pick(rule); if (m >= 0) share[m * BUDGETS.length + c] += 1 / seeds})
  }
  return share
}
