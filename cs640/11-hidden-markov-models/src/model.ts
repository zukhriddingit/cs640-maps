// Pure HMM algorithms, no DOM. Mirrors sim/hmm.py; sim/check.ts compares the two.
// State order: 0 = H (hot), 1 = C (cold). Symbols: ice-cream counts 1, 2, 3 stored as 1, 2, 3.
// Lecture time is zero-based: O = [o_0 … o_{T−1}].

export type HMM = {pi: number[], A: number[][], B: number[][]}
export const STATES = ['H', 'C']
export const NAMES = ['hot', 'cold']
export const N = 2, M = 3

export const EISNER: HMM = {pi: [.8, .2], A: [[.6, .4], [.5, .5]], B: [[.2, .4, .4], [.5, .4, .1]]}

export type Run = {
  T: number, o: number[],
  /** emission factor actually used at day t (1 when that day is ignored) */
  e: number[][],
  /** α(t,i) = Pr[o_0..o_t, q_t = i] — book α_{t+1}(i); lecture p_F(t,i)·b_{i,o_t} */
  alpha: number[][],
  /** lecture p_F(t,i) = Pr[o_0..o_{t−1}, q_t = i], t = 0..T */
  pF: number[][],
  /** lecture p_b(t,i) = Pr[o_t..o_{T−1} | q_t = i], t = 0..T */
  pb: number[][],
  /** book β_{t+1}(i) = Pr[o_{t+1}..o_{T−1} | q_t = i] */
  beta: number[][],
  L: number,
  /** v(t,i) = lecture p_V(t+1,i) = book v_{t+1}(i) */
  v: number[][], ptr: number[][], path: number[], best: number,
  gamma: number[][], xi: number[][][]
}

export function run(o: number[], m: HMM, skip?: (t: number) => boolean): Run {
  const T = o.length
  const e = o.map((k, t) => m.B.map(row => skip?.(t) ? 1 : row[k - 1]))
  const alpha: number[][] = [], pF: number[][] = [m.pi.slice()]
  for (let t = 0; t < T; t++) {
    alpha.push(pF[t].map((p, i) => p * e[t][i]))
    pF.push([0, 1].map(j => alpha[t].reduce((s, a, i) => s + a * m.A[i][j], 0)))
  }
  const pb: number[][] = Array.from({length: T + 1}, () => [1, 1])
  for (let t = T - 1; t >= 0; t--) pb[t] = [0, 1].map(i => e[t][i] * m.A[i].reduce((s, a, j) => s + a * pb[t + 1][j], 0))
  const beta = Array.from({length: T}, (_, t) => [0, 1].map(i => m.A[i].reduce((s, a, j) => s + a * pb[t + 1][j], 0)))
  const L = T ? alpha[T - 1][0] + alpha[T - 1][1] : 1
  const v: number[][] = [], ptr: number[][] = []
  if (T) {v.push(m.pi.map((p, i) => p * e[0][i])); ptr.push([0, 0])}
  for (let t = 1; t < T; t++) {
    const row: number[] = [], back: number[] = []
    for (let j = 0; j < N; j++) {
      let bi = 0, bv = -1
      for (let i = 0; i < N; i++) {const c = v[t - 1][i] * m.A[i][j] * e[t][j]; if (c > bv) {bv = c; bi = i}}
      row.push(bv); back.push(bi)
    }
    v.push(row); ptr.push(back)
  }
  const path: number[] = []
  if (T) {
    path.push(v[T - 1][0] >= v[T - 1][1] ? 0 : 1)
    for (let t = T - 1; t > 0; t--) path.unshift(ptr[t][path[0]])
  }
  const best = T ? Math.max(...v[T - 1]) : 1
  const gamma = alpha.map((a, t) => a.map((x, i) => x * beta[t][i] / L))
  const xi = Array.from({length: Math.max(0, T - 1)}, (_, t) => [0, 1].map(i => [0, 1].map(j => alpha[t][i] * m.A[i][j] * pb[t + 1][j] / L)))
  return {T, o, e, alpha, pF, pb, beta, L, v, ptr, path, best, gamma, xi}
}

/** Every hidden path with its prior, emission likelihood and joint (Eq. A.8). */
export function enumerate(o: number[], m: HMM, skip?: (t: number) => boolean) {
  const T = o.length, out: {q: number[], name: string, prior: number, emit: number, joint: number}[] = []
  for (let k = 0; k < N ** T; k++) {
    const q = Array.from({length: T}, (_, t) => (k >> (T - 1 - t)) & 1)
    let prior = m.pi[q[0]], emit = 1
    for (let t = 1; t < T; t++) prior *= m.A[q[t - 1]][q[t]]
    for (let t = 0; t < T; t++) emit *= skip?.(t) ? 1 : m.B[q[t]][o[t] - 1]
    out.push({q, name: q.map(s => STATES[s]).join(''), prior, emit, joint: prior * emit})
  }
  return out
}

export type EMStep = {m: HMM, ll: number, counts?: {pi: number[], xi: number[][], from: number[], emit: number[][], occ: number[]}}
/** Baum–Welch (lecture slide 31: updates A, B and π), pooled over several sequences. */
export function baumWelch(seqs: number[][], init: HMM, iters: number): EMStep[] {
  const trace: EMStep[] = []
  let m = clone(init)
  for (let it = 0; it <= iters; it++) {
    const runs = seqs.map(s => run(s, m))
    const ll = runs.reduce((s, r) => s + Math.log(r.L), 0)
    const pi = [0, 0], xi = [[0, 0], [0, 0]], from = [0, 0], emit = [[0, 0, 0], [0, 0, 0]], occ = [0, 0]
    runs.forEach((r, k) => {
      for (let i = 0; i < N; i++) pi[i] += r.gamma[0][i] / runs.length
      r.xi.forEach(x => {for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) xi[i][j] += x[i][j]})
      r.gamma.forEach((g, t) => {for (let i = 0; i < N; i++) {occ[i] += g[i]; emit[i][seqs[k][t] - 1] += g[i]; if (t < r.T - 1) from[i] += g[i]}})
    })
    trace.push({m, ll, counts: {pi, xi, from, emit, occ}})
    if (it === iters) break
    m = {pi, A: xi.map((row, i) => row.map(x => x / from[i])), B: emit.map((row, i) => row.map(x => x / occ[i]))}
  }
  return trace
}

/** Maximum-likelihood counts when the weather is visible (§A.5, p. 11). */
export function countVisible(seqs: number[][], weather: number[][]) {
  const pi = [0, 0], A = [[0, 0], [0, 0]], B = [[0, 0, 0], [0, 0, 0]]
  seqs.forEach((s, k) => {
    const q = weather[k]
    pi[q[0]]++
    for (let t = 1; t < q.length; t++) A[q[t - 1]][q[t]]++
    s.forEach((x, t) => B[q[t]][x - 1]++)
  })
  const norm = (r: number[]) => {const z = r.reduce((a, b) => a + b, 0); return r.map(x => z ? x / z : 0)}
  return {counts: {pi, A, B}, m: {pi: norm(pi), A: A.map(norm), B: B.map(norm)} as HMM}
}

/** Markov chain probability of a visible state sequence (Fig. A.1a). */
export function chainProb(pi: number[], A: number[][], q: number[]) {
  let p = pi[q[0]]
  for (let t = 1; t < q.length; t++) p *= A[q[t - 1]][q[t]]
  return p
}

export function clone(m: HMM): HMM {return {pi: m.pi.slice(), A: m.A.map(r => r.slice()), B: m.B.map(r => r.slice())}}

/** Small deterministic generator for samples and random restarts. */
export function rng(seed: number) {
  let a = seed >>> 0 || 1
  return () => {a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296}
}
const pick = (r: () => number, p: number[]) => {let u = r(), k = 0; while (k < p.length - 1 && (u -= p[k]) > 0) k++; return k}
export function sample(m: HMM, T: number, seed: number) {
  const r = rng(seed), q: number[] = [], o: number[] = []
  for (let t = 0; t < T; t++) {q.push(pick(r, t ? m.A[q[t - 1]] : m.pi)); o.push(pick(r, m.B[q[t]]) + 1)}
  return {q, o}
}
function dirichlet(r: () => number, n: number) {
  const g = Array.from({length: n}, () => -Math.log(Math.max(1e-12, r())))
  const z = g.reduce((a, b) => a + b, 0); return g.map(x => x / z)
}
export function randomModel(seed: number): HMM {
  const r = rng(seed * 7919 + 17)
  return {pi: dirichlet(r, 2), A: [dirichlet(r, 2), dirichlet(r, 2)], B: [dirichlet(r, 3), dirichlet(r, 3)]}
}

/** Relabel states so the learned model lines up with a reference (labels are arbitrary, slide 27). */
export function align(m: HMM, ref: HMM): {m: HMM, swapped: boolean} {
  const d = (x: HMM) => x.B.flat().reduce((s, v, k) => s + Math.abs(v - ref.B.flat()[k]), 0)
  const sw: HMM = {pi: [m.pi[1], m.pi[0]], A: [[m.A[1][1], m.A[1][0]], [m.A[0][1], m.A[0][0]]], B: [m.B[1], m.B[0]]}
  return d(sw) < d(m) ? {m: sw, swapped: true} : {m, swapped: false}
}

/** Number formatting for probabilities: short but exact enough to hand-check. */
export function fmt(x: number, digits = 4): string {
  if (!Number.isFinite(x)) return String(x)
  if (x === 0) return '0'
  if (x === 1) return '1'
  const a = Math.abs(x)
  if (a >= .001) return String(+x.toPrecision(digits)).replace(/^0\./, '.').replace(/^-0\./, '−.')
  const s = x.toExponential(Math.max(0, digits - 2)).replace(/e-(\d+)/, (_, d) => '×10⁻' + [...d].map((c: string) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join(''))
  return s
}
export const pct = (x: number) => (100 * x).toFixed(1) + '%'
export function parseDiary(text: string): number[] | string {
  const d = [...text.replace(/[\s,]+/g, '')]
  if (!d.length) return 'Type at least one count'
  if (d.some(c => !'123'.includes(c))) return 'Use the counts 1, 2 and 3 only'
  if (d.length > 10) return 'At most 10 days on the trellis'
  return d.map(Number)
}
