// Pure numerics for the lecture 13 map. Mirrors sim/core.py so sim/check.ts can compare them.

export function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ t >>> 15, t | 1)
    t ^= t + Math.imul(t ^ t >>> 7, t | 61)
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
export function gauss(r: () => number) {
  const u = 1 - r(), v = r()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}
export function shuffle(n: number, r: () => number) {
  const a = Array.from({length: n}, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    const t = a[i]; a[i] = a[j]; a[j] = t
  }
  return a
}

// ------------------------------------------------------------------ the two 2-parameter problems
/** Writes the per-example gradient into g and returns the per-example loss. */
export type Term = (p0: number, p1: number, x: number, y: number, g: number[]) => number
/** Slide 30: h = θ0 + θ1 x, per-example ½(h − y)², so the mean over examples is J(θ). */
export const linTerm: Term = (p0, p1, x, y, g) => {
  const r = p0 + p1 * x - y
  g[0] = r; g[1] = r * x
  return .5 * r * r
}
export function gaborF(p0: number, p1: number, x: number) {
  const z = p0 + .06 * p1 * x
  return Math.sin(z) * Math.exp(-z * z / 32)
}
/** UDL eq. 6.8–6.9 per example (f − y)². The map averages over examples, like the slides’ 1/n. */
export const gaborTerm: Term = (p0, p1, x, y, g) => {
  const z = p0 + .06 * p1 * x
  const e = Math.exp(-z * z / 32)
  const f = Math.sin(z) * e
  const d = e * (Math.cos(z) - z * Math.sin(z) / 16)
  const r = f - y
  const q = 2 * r * d
  g[0] = q; g[1] = q * .06 * x
  return r * r
}
export type Problem = {x: number[], y: number[], term: Term}
export function meanLoss(P: Problem, p0: number, p1: number) {
  const g = [0, 0]
  let l = 0, g0 = 0, g1 = 0
  for (let i = 0; i < P.x.length; i++) {l += P.term(p0, p1, P.x[i], P.y[i], g); g0 += g[0]; g1 += g[1]}
  const n = P.x.length
  return {loss: l / n, g0: g0 / n, g1: g1 / n}
}
export function lossAt(P: Problem, p0: number, p1: number) {
  const g = [0, 0]
  let l = 0
  for (let i = 0; i < P.x.length; i++) l += P.term(p0, p1, P.x[i], P.y[i], g)
  return l / P.x.length
}
function batchGrad(P: Problem, p0: number, p1: number, idx: number[], out: number[]) {
  const g = [0, 0]
  let g0 = 0, g1 = 0
  for (const i of idx) {P.term(p0, p1, P.x[i], P.y[i], g); g0 += g[0]; g1 += g[1]}
  out[0] = g0 / idx.length; out[1] = g1 / idx.length
}

export type Opt = 'gd' | 'sgd' | 'momentum' | 'nesterov' | 'rmsprop' | 'adam' | 'sign' | 'line'
export const OPTS: Opt[] = ['gd', 'sgd', 'momentum', 'nesterov', 'rmsprop', 'adam', 'sign', 'line']
export const OPT_NAME: Record<Opt, string> = {gd: 'Gradient descent', sgd: 'SGD', momentum: 'Momentum', nesterov: 'Nesterov', rmsprop: 'RMSProp', adam: 'Adam', sign: 'Normalised', line: 'Line search'}
export type RunSpec = {opt: Opt, alpha: number, batch: number, start: [number, number], steps: number, seed: number,
  beta?: number, gamma?: number, eps?: number, decay?: number, every?: number}
export type Run = {path: Float64Array, n: number, diverged: boolean, batches: number[][], grads: Float64Array, epochs: number}

/** UDL §6.1–6.4. Batches without replacement, reshuffled each epoch; full batch means plain GD. */
export function optimize(P: Problem, s: RunSpec): Run {
  const n = P.x.length, batch = Math.max(1, Math.min(n, s.batch))
  const beta = s.beta ?? .9, gamma = s.gamma ?? .999, eps = s.eps ?? 1e-8, decay = s.decay ?? 1, every = s.every ?? 0
  const r = mulberry(s.seed)
  let p0 = s.start[0], p1 = s.start[1], m0 = 0, m1 = 0, v0 = 0, v1 = 0
  const path = new Float64Array((s.steps + 1) * 2), grads = new Float64Array(s.steps * 2)
  path[0] = p0; path[1] = p1
  let order: number[] = [], pos = n, epoch = 0, count = 0, diverged = false
  const g = [0, 0], batches: number[][] = []
  for (let t = 0; t < s.steps; t++) {
    if (pos >= n) {order = batch >= n ? Array.from({length: n}, (_, i) => i) : shuffle(n, r); pos = 0; epoch++}
    const idx = order.slice(pos, pos + batch)
    pos += batch
    if (batches.length < 400) batches.push(idx)
    const a = s.alpha * (every ? Math.pow(decay, Math.floor((epoch - 1) / every)) : 1)
    if (s.opt === 'nesterov') batchGrad(P, p0 - a * beta * m0, p1 - a * beta * m1, idx, g)
    else batchGrad(P, p0, p1, idx, g)
    grads[2 * t] = g[0]; grads[2 * t + 1] = g[1]
    switch (s.opt) {
      case 'gd': case 'sgd': p0 = p0 - a * g[0]; p1 = p1 - a * g[1]; break
      case 'momentum': case 'nesterov':
        m0 = beta * m0 + (1 - beta) * g[0]; m1 = beta * m1 + (1 - beta) * g[1]
        p0 = p0 - a * m0; p1 = p1 - a * m1; break
      case 'line': {
        // Slide 32 / UDL Fig. 6.10: golden-section search for the lowest loss along −g in [0, α].
        const f = (q: number) => lossAt(P, p0 - q * g[0], p1 - q * g[1])
        let lo = 0, hi = a
        const k = (Math.sqrt(5) - 1) / 2
        let c = hi - k * (hi - lo), d = lo + k * (hi - lo), fc = f(c), fd = f(d)
        for (let it = 0; it < 80; it++) {
          if (fc < fd) {hi = d; d = c; fd = fc; c = hi - k * (hi - lo); fc = f(c)}
          else {lo = c; c = d; fc = fd; d = lo + k * (hi - lo); fd = f(d)}
        }
        const q = (lo + hi) / 2
        p0 = p0 - q * g[0]; p1 = p1 - q * g[1]; break
      }
      case 'sign':
        p0 = p0 - a * g[0] / (Math.sqrt(g[0] * g[0]) + eps); p1 = p1 - a * g[1] / (Math.sqrt(g[1] * g[1]) + eps); break
      case 'rmsprop':
        v0 = gamma * v0 + (1 - gamma) * g[0] * g[0]; v1 = gamma * v1 + (1 - gamma) * g[1] * g[1]
        p0 = p0 - a * g[0] / (Math.sqrt(v0) + eps); p1 = p1 - a * g[1] / (Math.sqrt(v1) + eps); break
      case 'adam': {
        m0 = beta * m0 + (1 - beta) * g[0]; m1 = beta * m1 + (1 - beta) * g[1]
        v0 = gamma * v0 + (1 - gamma) * g[0] * g[0]; v1 = gamma * v1 + (1 - gamma) * g[1] * g[1]
        const cb = 1 - Math.pow(beta, t + 1), cg = 1 - Math.pow(gamma, t + 1)
        p0 = p0 - a * (m0 / cb) / (Math.sqrt(v0 / cg) + eps)
        p1 = p1 - a * (m1 / cb) / (Math.sqrt(v1 / cg) + eps)
        break
      }
    }
    path[2 * t + 2] = p0; path[2 * t + 3] = p1
    count = t + 1
    if (!Number.isFinite(p0) || !Number.isFinite(p1) || Math.max(Math.abs(p0), Math.abs(p1)) > 1e6) {diverged = true; break}
  }
  return {path, n: count, diverged, batches, grads, epochs: epoch}
}

// ------------------------------------------------------------------ slide 8: population loss for the line
export const mu = (x: number) => .35 + .75 * x + .2 * Math.sin(4 * x)
export const sdev = (x: number) => .05 + .12 * x
/** L_pop(h) for x ~ U[0,2], trapezoid on 2001 points (same rule as the sim). */
export function popLoss(t0: number, t1: number) {
  let s = 0, prev = 0
  for (let i = 0; i <= 2000; i++) {
    const x = i * .001
    const v = (t0 + t1 * x - mu(x)) ** 2 + sdev(x) ** 2
    if (i) s += (prev + v) / 2 * .001
    prev = v
  }
  return s / 2
}
export function mse(t0: number, t1: number, xs: number[], ys: number[]) {
  let s = 0
  for (let i = 0; i < xs.length; i++) s += (t0 + t1 * xs[i] - ys[i]) ** 2
  return s / xs.length
}
export const normal = (y: number, m: number, s: number) => Math.exp(-((y - m) ** 2) / (2 * s * s)) / Math.sqrt(2 * Math.PI * s * s)
export const sig = (z: number) => 1 / (1 + Math.exp(-z))
export function softmax(z: number[]) {
  const top = Math.max(...z), e = z.map(v => Math.exp(v - top)), s = e.reduce((a, b) => a + b, 0)
  return e.map(v => v / s)
}

// ------------------------------------------------------------------ small MLP 2 → H → H → 1 (ReLU), BCE
export type Net = {W: Float64Array[], b: Float64Array[], dims: [number, number][]}
export function mlpInit(H: number, seed: number): Net {
  const r = mulberry(seed), dims: [number, number][] = [[2, H], [H, H], [H, 1]]
  const W = dims.map(([fi, fo]) => {
    const s = Math.sqrt(2 / fi), w = new Float64Array(fi * fo)
    for (let i = 0; i < fi * fo; i++) w[i] = gauss(r) * s
    return w
  })
  return {W, b: dims.map(([, fo]) => new Float64Array(fo)), dims}
}
export function cloneNet(n: Net): Net {return {W: n.W.map(w => w.slice()), b: n.b.map(c => c.slice()), dims: n.dims}}
/** Returns the logit for one input; fills hidden activations when given. */
export function mlpLogit(n: Net, x0: number, x1: number, keep?: {pre: Float64Array[], act: Float64Array[]}) {
  let h = new Float64Array([x0, x1])
  for (let k = 0; k < 3; k++) {
    const [fi, fo] = n.dims[k], W = n.W[k], z = new Float64Array(fo)
    for (let j = 0; j < fo; j++) {
      let s = n.b[k][j]
      for (let i = 0; i < fi; i++) s += h[i] * W[i * fo + j]
      z[j] = s
    }
    if (keep) {keep.act[k] = h; keep.pre[k] = z}
    h = k < 2 ? z.map(v => v > 0 ? v : 0) : z
  }
  return h[0]
}
export const bceLogit = (z: number, y: number) => Math.max(z, 0) - z * y + Math.log1p(Math.exp(-Math.abs(z)))
export function mlpLoss(n: Net, X: number[][], Y: number[]) {
  let s = 0
  for (let i = 0; i < X.length; i++) s += bceLogit(mlpLogit(n, X[i][0], X[i][1]), Y[i])
  return s / X.length
}
/** Gradient of mean BCE + lam·Σw² over the given rows. */
export function mlpGrad(n: Net, X: number[][], Y: number[], lam: number, rows: number[]) {
  const gW = n.W.map(w => new Float64Array(w.length)), gb = n.b.map(c => new Float64Array(c.length))
  const keep = {pre: [] as Float64Array[], act: [] as Float64Array[]}
  for (const i of rows) {
    const z = mlpLogit(n, X[i][0], X[i][1], keep)
    let d = new Float64Array([(sig(z) - Y[i]) / rows.length])
    for (let k = 2; k >= 0; k--) {
      const [fi, fo] = n.dims[k], a = keep.act[k], W = n.W[k], G = gW[k]
      for (let p = 0; p < fi; p++) for (let q = 0; q < fo; q++) G[p * fo + q] += a[p] * d[q]
      for (let q = 0; q < fo; q++) gb[k][q] += d[q]
      if (k) {
        const nd = new Float64Array(fi), pre = keep.pre[k - 1]
        for (let p = 0; p < fi; p++) {
          let s = 0
          for (let q = 0; q < fo; q++) s += d[q] * W[p * fo + q]
          nd[p] = pre[p] > 0 ? s : 0
        }
        d = nd
      }
    }
  }
  for (let k = 0; k < 3; k++) for (let i = 0; i < gW[k].length; i++) gW[k][i] += 2 * lam * n.W[k][i]
  return {gW, gb}
}
export type Trainer = {net: Net, t: number, mW: Float64Array[], vW: Float64Array[], mb: Float64Array[], vb: Float64Array[], r: () => number, order: number[], pos: number}
export function trainer(net: Net, seed = 1): Trainer {
  const z = (a: Float64Array[]) => a.map(w => new Float64Array(w.length))
  return {net, t: 0, mW: z(net.W), vW: z(net.W), mb: z(net.b), vb: z(net.b), r: mulberry(seed), order: [], pos: 1e9}
}
/** One optimiser step. opt 'adam' uses UDL eq. 6.15–6.17; 'sgd' plain; 'momentum' eq. 6.11. */
export function trainStep(T: Trainer, X: number[][], Y: number[], o: {lr: number, lam: number, batch: number, opt: 'adam' | 'sgd' | 'momentum'}) {
  const n = X.length, B = Math.max(1, Math.min(n, o.batch))
  if (T.pos >= n) {T.order = B >= n ? Array.from({length: n}, (_, i) => i) : shuffle(n, T.r); T.pos = 0}
  const rows = T.order.slice(T.pos, T.pos + B)
  T.pos += B
  const {gW, gb} = mlpGrad(T.net, X, Y, o.lam, rows)
  const beta = .9, gamma = .999, eps = 1e-8
  T.t++
  const cb = 1 - Math.pow(beta, T.t), cg = 1 - Math.pow(gamma, T.t)
  const upd = (P: Float64Array, G: Float64Array, M: Float64Array, V: Float64Array) => {
    for (let i = 0; i < P.length; i++) {
      if (o.opt === 'sgd') {P[i] = P[i] - o.lr * G[i]; continue}
      M[i] = beta * M[i] + (1 - beta) * G[i]
      if (o.opt === 'momentum') {P[i] = P[i] - o.lr * M[i]; continue}
      V[i] = gamma * V[i] + (1 - gamma) * G[i] ** 2
      P[i] = P[i] - o.lr * (M[i] / cb) / (Math.sqrt(V[i] / cg) + eps)
    }
  }
  for (let k = 0; k < 3; k++) {upd(T.net.W[k], gW[k], T.mW[k], T.vW[k]); upd(T.net.b[k], gb[k], T.mb[k], T.vb[k])}
  return T.pos >= n
}

// ------------------------------------------------------------------ deep net: gradient of every layer at init
export function deepGrads(depth: number, width: number, act: 'sigmoid' | 'relu', seed: number, batch = 64) {
  const r = mulberry(seed)
  const X = Array.from({length: batch}, () => Array.from({length: width}, () => gauss(r)))
  const y = Array.from({length: batch}, () => gauss(r))
  const W: number[][][] = []
  for (let k = 0; k <= depth; k++) {
    const fo = k === depth ? 1 : width, s = Math.sqrt(2 / width)
    W.push(Array.from({length: width}, () => Array.from({length: fo}, () => gauss(r) * s)))
  }
  const acts: number[][][] = [X], pre: number[][][] = []
  let h = X
  for (let k = 0; k <= depth; k++) {
    const fo = W[k][0].length
    const z = h.map(row => Array.from({length: fo}, (_, j) => {let s = 0; for (let i = 0; i < width; i++) s += row[i] * W[k][i][j]; return s}))
    pre.push(z)
    h = k < depth ? z.map(row => row.map(v => act === 'sigmoid' ? 1 / (1 + Math.exp(-v)) : Math.max(v, 0))) : z
    acts.push(h)
  }
  let d = acts[depth + 1].map((row, i) => [(row[0] - y[i]) / batch])
  const norms = new Array<number>(depth + 1).fill(0), adam = new Array<number>(depth + 1).fill(0)
  for (let k = depth; k >= 0; k--) {
    const fo = W[k][0].length, a = acts[k]
    let s = 0, sa = 0
    for (let i = 0; i < width; i++) for (let j = 0; j < fo; j++) {
      let g = 0
      for (let b = 0; b < batch; b++) g += a[b][i] * d[b][j]
      s += g * g
      // Adam's first step on this weight: corrected m / (√corrected v + ε) = g / (|g| + ε)
      const step = g / (Math.abs(g) + 1e-8)
      sa += step * step
    }
    norms[k] = Math.sqrt(s); adam[k] = Math.sqrt(sa)
    if (k) {
      d = d.map((row, b) => Array.from({length: width}, (_, i) => {
        let t = 0
        for (let j = 0; j < fo; j++) t += row[j] * W[k][i][j]
        const av = acts[k][b][i]
        return t * (act === 'sigmoid' ? av * (1 - av) : (pre[k - 1][b][i] > 0 ? 1 : 0))
      }))
    }
  }
  return {norms, adam, sizes: W.map(w => w.length * w[0].length)}
}

export const fmt = (v: number, d = 3) => {
  if (!Number.isFinite(v)) return v > 0 ? '∞' : v < 0 ? '−∞' : '—'
  const s = Math.abs(v) >= 1e4 || (Math.abs(v) < 1e-3 && v !== 0) ? v.toExponential(2) : v.toFixed(d)
  return s.replace('-', '−')
}
