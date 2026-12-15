// Pure dynamic programming for a finite gridworld MDP (Sutton & Barto ch. 4, lecture 07).
// No DOM. Everything the map shows is computed here; sim/check.ts compares it with sim/solve.py.

export type Kind = '.' | '#' | 'x'
export const ACT = ['N', 'E', 'S', 'W'] as const
export const ARROW = ['↑', '→', '↓', '←']
const MOVE: [number, number][] = [[-1, 0], [0, 1], [1, 0], [0, -1]]

export type GridSpec = {
  name: string, source: string, H: number, W: number,
  /** row-major cell kinds: '.' open, '#' wall, 'x' exit (terminal) */
  kinds: Kind[],
  /** reward for entering each exit cell (ignored for other cells) */
  exitR: number[],
  gamma: number, slip: number, rStep: number
}
export type Out = {j: number, p: number, r: number}
export type MDP = {
  spec: GridSpec, n: number, gamma: number,
  /** live: an open cell, where actions are taken */
  live: boolean[], states: number[],
  /** out[s*4+a]: outcomes of action a in s, merged by destination */
  out: Out[][], R: number[]
}
export type Policy = number[][]   // n × 4 action probabilities; rows of dead cells are zero

export function makeMDP(spec: GridSpec): MDP {
  const {H, W, kinds, slip, gamma} = spec, n = H * W
  const live = kinds.map(k => k === '.'), states = kinds.flatMap((k, i) => k === '#' ? [] : [i])
  const reward = (j: number) => kinds[j] === 'x' ? spec.exitR[j] : spec.rStep
  const step = (i: number, a: number) => {
    const r = Math.floor(i / W) + MOVE[a][0], c = i % W + MOVE[a][1]
    return r < 0 || r >= H || c < 0 || c >= W || kinds[r * W + c] === '#' ? i : r * W + c
  }
  const out: Out[][] = [], R: number[] = []
  for (let i = 0; i < n; i++) for (let a = 0; a < 4; a++) {
    const list: Out[] = []
    if (live[i]) for (const [b, p] of [[a, 1 - slip], [(a + 1) % 4, slip / 2], [(a + 3) % 4, slip / 2]] as [number, number][]) {
      if (p <= 0) continue
      const j = step(i, b), o = list.find(x => x.j === j)
      if (o) o.p += p; else list.push({j, p, r: reward(j)})
    }
    out.push(list); R.push(list.reduce((t, o) => t + o.p * o.r, 0))
  }
  return {spec, n, gamma, live, states, out, R}
}

/** R_s^a + γ E[v(S_{t+1}) | S_t = s, A_t = a]: the one-step lookahead, the lecture's common subexpression. */
export function q(m: MDP, v: ArrayLike<number>, s: number, a: number) {
  let t = 0
  for (const o of m.out[s * 4 + a]) t += o.p * (o.r + m.gamma * v[o.j])
  return t
}
export function qAll(m: MDP, v: ArrayLike<number>, s: number) {return [0, 1, 2, 3].map(a => q(m, v, s, a))}
/** E[v(S_{t+1}) | s, a] alone */
export function nextMean(m: MDP, v: ArrayLike<number>, s: number, a: number) {
  let t = 0
  for (const o of m.out[s * 4 + a]) t += o.p * v[o.j]
  return t
}
export function backup(m: MDP, v: ArrayLike<number>, s: number, op: 'max' | 'eval', pi?: Policy) {
  if (!m.live[s]) return 0
  const qs = qAll(m, v, s)
  return op === 'max' ? Math.max(...qs) : qs.reduce((t, x, a) => t + pi![s][a] * x, 0)
}

export const TOL = 1e-9
export function argmaxes(qs: number[], tol = TOL) {
  const best = Math.max(...qs)
  return qs.flatMap((x, a) => x >= best - Math.max(tol, Math.abs(best) * 1e-12) ? [a] : [])
}
/** Greedy deterministic policy; keeps the incumbent action when it still ties (S&B exercise 4.4). */
export function greedy(m: MDP, v: ArrayLike<number>, old?: number[]): number[] {
  return Array.from({length: m.n}, (_, s) => {
    if (!m.live[s]) return -1
    const best = argmaxes(qAll(m, v, s), 1e-9)
    return old && best.includes(old[s]) ? old[s] : best[0]
  })
}
export const oneHot = (m: MDP, acts: number[]): Policy => acts.map((a, s) => [0, 1, 2, 3].map(b => m.live[s] && a === b ? 1 : 0))
export const uniform = (m: MDP): Policy => m.live.map(l => l ? [.25, .25, .25, .25] : [0, 0, 0, 0])
export const actsOf = (pi: Policy) => pi.map(r => r.some(x => x > 0) ? r.indexOf(Math.max(...r)) : -1)

// ------------------------------------------------------------------- seeded order for asynchronous DP
export function lcg(seed: number) {
  let x = (seed * 2654435761) >>> 0 || 1
  return () => {x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296}
}

export type Order = 'two' | 'inplace' | 'random'
export type Run = {
  /** storeys[k] = values after k complete sweeps (storeys[0] is the start) */
  storeys: number[][],
  /** largest change in each sweep (deltas[k-1] belongs to sweep k) */
  deltas: number[],
  /** a sweep in progress: values written so far and which states were backed up, in order */
  pending?: {v: number[], done: number[], read: number[]}
}
/**
 * Sweeps of the expected update. `two` reads only the previous sweep (Jacobi / synchronous),
 * `inplace` overwrites as it goes (Gauss–Seidel), `random` backs up n randomly chosen states per "sweep"
 * (asynchronous value iteration, S&B §4.5). `partial` backups of sweep K+1 are also returned.
 */
export function sweeps(m: MDP, start: number[], op: 'max' | 'eval', pi: Policy | undefined, order: Order, K: number, partial = 0, seed = 7): Run {
  const storeys = [start.map((x, s) => m.live[s] ? x : 0)], deltas: number[] = []
  const rnd = lcg(seed), live = m.states.filter(s => m.live[s])
  const pick = () => order === 'random' ? live[Math.floor(rnd() * live.length)] : -1
  let pending: Run['pending']
  for (let k = 0; k <= K; k++) {
    if (k === K && !partial) break
    const prev = storeys[storeys.length - 1], v = prev.slice(), done: number[] = []
    const read = order === 'two' ? prev : v
    let delta = 0
    const steps = k === K ? Math.min(partial, live.length) : live.length
    for (let t = 0; t < steps; t++) {
      const s = order === 'random' ? pick() : live[t]
      const x = backup(m, read === v ? v : prev, s, op, pi)
      delta = Math.max(delta, Math.abs(x - v[s])); v[s] = x; done.push(s)
    }
    if (k === K) {pending = {v, done, read: order === 'two' ? prev : v}; break}
    storeys.push(v); deltas.push(delta)
  }
  return {storeys, deltas, pending}
}
/** Sweeps until the largest change is below θ (the S&B stopping rule), capped. */
export function sweepsToTheta(m: MDP, start: number[], op: 'max' | 'eval', pi: Policy | undefined, order: Order, theta: number, cap = 2000) {
  let v = start.map((x, s) => m.live[s] ? x : 0), k = 0
  const rnd = lcg(7), live = m.states.filter(s => m.live[s])
  while (k < cap) {
    const prev = v.slice(); let delta = 0
    for (let t = 0; t < live.length; t++) {
      const s = order === 'random' ? live[Math.floor(rnd() * live.length)] : live[t]
      const x = backup(m, order === 'two' ? prev : v, s, op, pi)
      delta = Math.max(delta, Math.abs(x - v[s])); v[s] = x
    }
    k++
    if (delta < theta) return {k, v, converged: true}
    if (!v.every(Number.isFinite) || Math.max(...v.map(Math.abs)) > 1e9) return {k, v, converged: false}
  }
  return {k, v, converged: false}
}

// ------------------------------------------------------------------- the linear algebra of slides 13–19
/** P^π and R^π over the non-wall states (exits are absorbing with zero rows). */
export function mrp(m: MDP, pi: Policy) {
  const idx = new Map(m.states.map((s, i) => [s, i])), k = m.states.length
  const P = Array.from({length: k}, () => new Array(k).fill(0)), R = new Array(k).fill(0)
  m.states.forEach((s, i) => {
    for (let a = 0; a < 4; a++) {
      const w = pi[s][a]
      if (!w) continue
      R[i] += w * m.R[s * 4 + a]
      for (const o of m.out[s * 4 + a]) P[i][idx.get(o.j)!] += w * o.p
    }
  })
  return {P, R, k}
}
/** Inverse of a k × k matrix by Gauss–Jordan with partial pivoting; undefined if singular. */
export function inverse(A: number[][]): number[][] | undefined {
  const k = A.length, M = A.map((r, i) => [...r, ...Array.from({length: k}, (_, j) => +(i === j))])
  for (let c = 0; c < k; c++) {
    let p = c
    for (let r = c + 1; r < k; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    if (Math.abs(M[p][c]) < 1e-10) return undefined
    ;[M[c], M[p]] = [M[p], M[c]]
    const d = M[c][c]
    for (let j = 0; j < 2 * k; j++) M[c][j] /= d
    for (let r = 0; r < k; r++) if (r !== c && M[r][c]) {
      const f = M[r][c]
      for (let j = 0; j < 2 * k; j++) M[r][j] -= f * M[c][j]
    }
  }
  return M.map(r => r.slice(k))
}
/** v_π = (I − γP^π)^{-1} R^π, and the visits matrix itself. Undefined when I − γP^π is singular. */
export function solve(m: MDP, pi: Policy) {
  const {P, R, k} = mrp(m, pi)
  const A = P.map((r, i) => r.map((x, j) => (i === j ? 1 : 0) - m.gamma * x))
  const N = inverse(A)
  if (!N) return {P, R, N: undefined, v: undefined}
  const vs = N.map(r => r.reduce((t, x, j) => t + x * R[j], 0))
  const v = new Array(m.n).fill(0)
  m.states.forEach((s, i) => v[s] = vs[i])
  return {P, R, N, v}
}

// ------------------------------------------------------------------- policy iteration and GPI
export type PIStep = {pi: number[], v: number[], sweeps: number, cold: number, changed: number[], exact?: number[]}
/** Policy iteration with iterative evaluation to θ, warm-started from the previous values (slide 28, S&B box p. 80). */
export function policyIteration(m: MDP, pi0: number[], theta: number, warm: boolean, cap = 12): PIStep[] {
  const out: PIStep[] = []
  let pi = pi0.slice(), v = new Array(m.n).fill(0)
  for (let i = 0; i < cap; i++) {
    const P = oneHot(m, pi)
    const w = sweepsToTheta(m, warm ? v : new Array(m.n).fill(0), 'eval', P, 'two', theta, 3000)
    const c = sweepsToTheta(m, new Array(m.n).fill(0), 'eval', P, 'two', theta, 3000)
    v = w.v
    const next = greedy(m, v, pi)
    const changed = m.states.filter(s => m.live[s] && next[s] !== pi[s])
    out.push({pi, v, sweeps: w.converged ? w.k : -1, cold: c.converged ? c.k : -1, changed, exact: solve(m, P).v})
    if (!changed.length || !w.converged) break
    pi = next
  }
  return out
}
/** Distance of v from evaluating π, and how far π is from greedy on v (the two lines of GPI). */
export function gpiPoint(m: MDP, v: number[], pi: number[]) {
  const ex = solve(m, oneHot(m, pi)).v
  let e1 = 0, e2 = 0
  for (const s of m.states) {
    if (!m.live[s]) continue
    if (ex) e1 = Math.max(e1, Math.abs(v[s] - ex[s]))
    const qs = qAll(m, v, s)
    e2 = Math.max(e2, Math.max(...qs) - qs[pi[s]])
  }
  return {e1, e2}
}
/** Truncated policy iteration: `evalSweeps` expected-update sweeps between improvements (1 ⇒ value iteration). */
export function truncated(m: MDP, pi0: number[], evalSweeps: number, theta: number, cap = 400) {
  let pi = pi0.slice(), v = new Array(m.n).fill(0), total = 0, improvements = 0
  const path: {e1: number, e2: number, kind: 'start' | 'eval' | 'improve'}[] = [{...gpiPoint(m, v, pi), kind: 'start'}]
  for (let it = 0; it < cap; it++) {
    let delta = Infinity, k = 0
    while (k < evalSweeps && delta >= theta) {
      const prev = v.slice(); delta = 0
      for (const s of m.states) if (m.live[s]) {
        const x = q(m, prev, s, pi[s]); delta = Math.max(delta, Math.abs(x - v[s])); v[s] = x
      }
      k++
    }
    total += k
    path.push({...gpiPoint(m, v, pi), kind: 'eval'})
    const next = greedy(m, v, pi)
    const same = next.every((a, s) => a === pi[s])
    pi = next; improvements++
    path.push({...gpiPoint(m, v, pi), kind: 'improve'})
    if (same && delta < theta) break
  }
  return {pi, v, total, improvements, path}
}

// ------------------------------------------------------------------- S&B Example 4.3: the gambler
export function gambler(ph: number, theta = 1e-10, cap = 5000) {
  const v = new Array(101).fill(0); v[100] = 1
  const keep: number[][] = []
  let k = 0
  while (k < cap) {
    k++
    let delta = 0
    for (let s = 1; s < 100; s++) {
      let best = 0
      for (let a = 1; a <= Math.min(s, 100 - s); a++) best = Math.max(best, ph * v[s + a] + (1 - ph) * v[s - a])
      delta = Math.max(delta, Math.abs(best - v[s])); v[s] = best
    }
    if (k <= 3) keep.push(v.slice(1, 100))
    if (delta < theta) break
  }
  const stakes: number[] = [], ties: number[][] = []
  for (let s = 1; s < 100; s++) {
    const qs: number[] = []
    for (let a = 1; a <= Math.min(s, 100 - s); a++) qs.push(ph * v[s + a] + (1 - ph) * v[s - a])
    const best = Math.max(...qs)
    const all = qs.flatMap((x, i) => x >= best - 1e-9 ? [i + 1] : [])
    stakes.push(all[0]); ties.push(all)
  }
  return {sweeps: k, early: keep, final: v.slice(1, 100), stakes, ties}
}

// ------------------------------------------------------------------- presets
const parse = (rows: string[]) => rows.join('').replace(/\s/g, '').split('') as Kind[]
export function preset(i: number): GridSpec {
  if (i === 1) {
    const kinds = parse(['x...', '....', '....', '...x'])
    return {name: 'S&B Example 4.1 · 4 × 4', source: 'S&B §4.1, Fig. 4.1', H: 4, W: 4, kinds, exitR: kinds.map(k => k === 'x' ? -1 : 0), gamma: 1, slip: 0, rStep: -1}
  }
  if (i === 2) {
    const kinds = parse(['. . x', '. # .', '. . x'])
    const exitR = kinds.map(() => 0); exitR[2] = 10; exitR[8] = -10
    return {name: 'Hand-sized 3 × 3', source: 'Map example', H: 3, W: 3, kinds, exitR, gamma: .9, slip: 0, rStep: -1}
  }
  const kinds = parse(['. . . . x', '. # . # .', '. . . . .', 'x # x . .', '. . . . .'])
  const exitR = kinds.map(() => 0); exitR[4] = 10; exitR[15] = 1; exitR[17] = -10
  return {name: 'Harbour 5 × 5', source: 'Map example', H: 5, W: 5, kinds, exitR, gamma: .9, slip: .2, rStep: 0}
}
export const PRESETS = ['Harbour 5 × 5', 'S&B Example 4.1 · 4 × 4', 'Hand-sized 3 × 3']

export function fmt(x: number, d = 2) {
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞'
  const s = Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 10 ? x.toFixed(Math.min(1, d)) : x.toFixed(d)
  return (s.startsWith('-') ? '−' + s.slice(1) : s).replace(/^−0(\.0+)?$/, '0$1')
}
export const cellName = (spec: GridSpec, s: number) => '(' + Math.floor(s / spec.W) + ',' + (s % spec.W) + ')'
