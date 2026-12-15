// Pure numerics for the lecture 12 map. No DOM, no three.js: sim/check.ts runs this under node
// and compares it with the numpy reference in data/nn.json.

export const ACTS = ['relu', 'sigmoid', 'tanh', 'leaky', 'step', 'square', 'none'] as const
export type Act = typeof ACTS[number]
export const ACT_NAME: Record<Act, string> = {
  relu: 'ReLU', sigmoid: 'Sigmoid', tanh: 'tanh', leaky: 'Leaky ReLU', step: 'Step (perceptron)', square: 'Square (polynomial)', none: 'None (linear)'
}
export function act(a: Act, z: number): number {
  switch (a) {
    case 'relu': return z > 0 ? z : 0
    case 'sigmoid': return 1 / (1 + Math.exp(-z))
    case 'tanh': return Math.tanh(z)
    case 'leaky': return z > 0 ? z : .1 * z
    case 'step': return z >= 0 ? 1 : 0
    case 'square': return z * z
    case 'none': return z
  }
}
export function dact(a: Act, z: number): number {
  switch (a) {
    case 'relu': return z > 0 ? 1 : 0
    case 'sigmoid': {const s = 1 / (1 + Math.exp(-z)); return s * (1 - s)}
    case 'tanh': return 1 - Math.tanh(z) ** 2
    case 'leaky': return z > 0 ? 1 : .1
    case 'step': return 0
    case 'square': return 2 * z
    case 'none': return 1
  }
}
/** Piecewise linear activations: the only ones for which "linear regions" are counted. */
export const PIECEWISE: Act[] = ['relu', 'leaky', 'none']

export type Theta = number[][]   // rows [θd0, θd1, (θd2)]
export type Phi = number[]       // [ϕ0, ϕ1, …]

/** UDL Eq. 3.1 / 3.3–3.4: one input, D hidden units, one output. */
export function shallow(x: number, a: Act, th: Theta, ph: Phi) {
  const z = th.map(r => r[0] + r[1] * x)
  const h = z.map(v => act(a, v))
  const w = h.map((v, d) => ph[d + 1] * v)
  return {z, h, w, y: ph[0] + w.reduce((s, v) => s + v, 0)}
}
/** UDL Eq. 3.9–3.10: two inputs. */
export function shallow2(x1: number, x2: number, a: Act, th: Theta, ph: Phi) {
  const z = th.map(r => r[0] + r[1] * x1 + r[2] * x2)
  const h = z.map(v => act(a, v))
  return {z, h, y: ph[0] + h.reduce((s, v, d) => s + ph[d + 1] * v, 0)}
}
/** Squared loss on one example and every gradient by the chain rule, output to input. */
export function backprop(x: number, t: number, a: Act, th: Theta, ph: Phi) {
  const {z, h, y} = shallow(x, a, th, ph)
  const dy = 2 * (y - t)
  const dphi = [dy, ...h.map(v => dy * v)]
  const dh = ph.slice(1).map(p => dy * p)
  const dz = dh.map((g, d) => g * dact(a, z[d]))
  const dtheta = dz.map(g => [g, g * x])
  return {z, h, y, loss: (y - t) ** 2, dy, dh, dz, dphi, dtheta}
}
export function gdStep(x: number, t: number, a: Act, th: Theta, ph: Phi, alpha: number) {
  const g = backprop(x, t, a, th, ph)
  return {theta: th.map((r, d) => r.map((v, j) => v - alpha * g.dtheta[d][j])), phi: ph.map((v, i) => v - alpha * g.dphi[i])}
}

/** Joints of a one-input shallow network inside [lo, hi], with the region table (UDL §3.1.1). */
export function regionTable(th: Theta, ph: Phi, a: Act, lo: number, hi: number) {
  const joints = th.map(r => r[1] === 0 ? NaN : -r[0] / r[1]).filter(j => j > lo && j < hi).sort((p, q) => p - q)
  const edges = [lo, ...joints, hi]
  const rows = edges.slice(0, -1).map((e, k) => {
    const m = (e + edges[k + 1]) / 2
    const mask = th.map(r => r[0] + r[1] * m > 0 ? 1 : 0)
    const eps = 1e-6
    const slope = (shallow(m + eps, a, th, ph).y - shallow(m - eps, a, th, ph).y) / (2 * eps)
    return {from: e, to: edges[k + 1], mask, slope, intercept: shallow(m, a, th, ph).y - slope * m}
  })
  return {joints, rows}
}

/** Count linear pieces of a scalar function on [lo, hi] from a fine grid: slope changes, runs merged. */
export function regions1d(f: (x: number) => number, lo: number, hi: number, n = 40001) {
  let prev = NaN, changing = false, count = 1
  let y0 = f(lo), x0 = lo
  for (let i = 1; i < n; i++) {
    const x = lo + (hi - lo) * i / (n - 1), y = f(x), s = (y - y0) / (x - x0)
    if (i > 1) {
      const c = Math.abs(s - prev) > 1e-6
      if (c && !changing) count++
      changing = c
    }
    prev = s; y0 = y; x0 = x
  }
  return count
}

/** Distinct activation patterns met on a fine grid of the square (each pattern's set is convex, so this counts regions). */
export function patterns2(th: Theta, lo: number, hi: number, n = 241) {
  const seen = new Map<string, {n: number, x1: number, x2: number}>()
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x1 = lo + (hi - lo) * i / (n - 1), x2 = lo + (hi - lo) * j / (n - 1)
    const key = th.map(r => r[0] + r[1] * x1 + r[2] * x2 > 0 ? '1' : '0').join('')
    const e = seen.get(key)
    if (e) {e.n++; e.x1 += x1; e.x2 += x2} else seen.set(key, {n: 1, x1, x2})
  }
  return [...seen].map(([key, e]) => ({key, x1: e.x1 / e.n, x2: e.x2 / e.n, share: e.n / n / n})).sort((p, q) => p.key < q.key ? -1 : 1)
}

// ------------------------------------------------------------------ universal approximation by chords (UDL §3.2, Fig. 3.5)
export const target = (x: number) => .8 * Math.sin(3.3 * x + 1.4) + .15 * Math.sin(7.5 * x)
/** D ReLU units whose sum interpolates the target at D+1 equally spaced knots on [0, 2]. */
export function chord(D: number): {theta: Theta, phi: Phi, knots: number[]} {
  const knots = Array.from({length: D + 1}, (_, k) => 2 * k / D)
  const s = knots.slice(1).map((k, i) => (target(k) - target(knots[i])) / (k - knots[i]))
  const theta = knots.slice(0, -1).map(k => [-k, 1])
  const phi = [target(0), s[0], ...s.slice(1).map((v, i) => v - s[i])]
  return {theta, phi, knots}
}
export function maxError(f: (x: number) => number, n = 4001) {
  let m = 0
  for (let i = 0; i < n; i++) {const x = 2 * i / (n - 1); m = Math.max(m, Math.abs(f(x) - target(x)))}
  return m
}

// ------------------------------------------------------------------ deep networks (UDL ch. 4)
export function net1(x: number, th: Theta, ph: Phi, a: Act = 'relu') {
  const h = th.map(r => act(a, r[0] + r[1] * x))
  return {h, y: ph[0] + h.reduce((s, v, d) => s + ph[d + 1] * v, 0)}
}
/** Composition as a two-layer network: ψ0 = θ'0 + θ'1 ϕ0 and Ψ = θ'1 ⊗ ϕ (UDL Eq. 4.5–4.6). */
export function composeWeights(TA: Theta, PA: Phi, TB: Theta) {
  return {psi0: TB.map(r => r[0] + r[1] * PA[0]), Psi: TB.map(r => PA.slice(1).map(p => r[1] * p))}
}
export const sawtooth = {theta: [[-1 / 6, 1], [-2 / 6, 1], [4 / 6, -1]] as Theta, phi: [4, -12, 9, -6] as Phi}
export function sawK(x: number, K: number) {for (let k = 0; k < K; k++) x = net1(x, sawtooth.theta, sawtooth.phi).y; return x}

// ------------------------------------------------------------------ counting (UDL §§3.3–3.4, 4.4, 4.5.2)
export const paramCount = (Di: number, D: number, Do: number) => (Di + 1) * D + (D + 1) * Do
export const binom = (n: number, k: number) => {let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r)}
/** Zaslavsky: at most Σ_{j=0}^{Di} C(D, j) regions from D hyperplanes in Di dimensions. */
export const zaslavsky = (D: number, Di: number) => {let s = 0; for (let j = 0; j <= Math.min(D, Di); j++) s += binom(D, j); return s}
export const shallowParams = (D: number) => 3 * D + 1
export const deepParams = (K: number, D: number) => 3 * D + 1 + (K - 1) * D * (D + 1)
export const layerParams = (dims: number[]) => dims.slice(1).reduce((s, d, i) => s + d * dims[i] + d, 0)
