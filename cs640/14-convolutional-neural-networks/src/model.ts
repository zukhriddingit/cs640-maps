// Pure numerics for the lecture 14 map. No DOM. sim/check.ts runs this under node against torch.
import data from '../data/cnn.json' with { type: 'json' }

export const D = data
export const N = 16
const flat = (a: unknown): number[] => Array.isArray(a) ? a.flatMap(flat) : [a as number]
export type Weights = { c1w: number[], c1b: number[], c2w: number[], c2b: number[], fcw: number[], fcb: number[] }
export const trained = (): Weights => ({
  c1w: flat(D.weights.c1w), c1b: flat(D.weights.c1b), c2w: flat(D.weights.c2w),
  c2b: flat(D.weights.c2b), fcw: flat(D.weights.fcw), fcb: flat(D.weights.fcb)
})
export const fmt = (x: number, d = 2) => {
  if (!Number.isFinite(x)) return '—'
  const s = (Math.abs(x) < 5e-13 ? 0 : x).toFixed(d).replace(/\.?0+$/, '')
  return (s === '-0' ? '0' : s).replace('-', '−')
}
export const pct = (x: number, d = 1) => (x * 100).toFixed(d) + '%'
export const group = (n: number) => Math.round(n).toLocaleString('en-US')

/** Output length of a convolution or pooling along one axis (UDL §10.2.2–3). */
export const outSize = (n: number, k: number, s = 1, p = 0, d = 1) => Math.floor((n + 2 * p - d * (k - 1) - 1) / s) + 1
/** Weights and biases of a convolutional layer: Ω ∈ ℝ^{Ci×Co×K×K}, β ∈ ℝ^{Co}. dims = 1 or 2. */
export const convParams = (ci: number, co: number, k: number, dims = 2) => ({ weights: ci * co * k ** dims, biases: co })
/** Receptive-field size after each layer, layers = [K, stride, dilation]. */
export function receptive(layers: [number, number, number][]) {
  let R = 1, J = 1
  return layers.map(([k, s, d]) => { R += (k - 1) * d * J; J *= s; return { R, J } })
}

// ------------------------------------------------------------------ 2D convolution, one general routine
export type Map3 = { c: number, h: number, w: number, v: Float64Array }
export const map3 = (c: number, h: number, w: number, v = new Float64Array(c * h * w)): Map3 => ({ c, h, w, v })
/** Cross-correlation as in the lecture: h_ij = β + Σ_m Σ_n ω_mn x_{i+m, j+n} (weights not flipped). */
export function conv2d(x: Map3, w: number[], b: number[], co: number, k: number, stride = 1, pad = 0, dil = 1): Map3 {
  const ho = outSize(x.h, k, stride, pad, dil), wo = outSize(x.w, k, stride, pad, dil)
  const out = map3(co, Math.max(0, ho), Math.max(0, wo))
  for (let o = 0; o < co; o++) for (let i = 0; i < out.h; i++) for (let j = 0; j < out.w; j++) {
    let s = b[o] ?? 0
    for (let c = 0; c < x.c; c++) for (let m = 0; m < k; m++) for (let n = 0; n < k; n++) {
      const r = i * stride - pad + m * dil, q = j * stride - pad + n * dil
      if (r < 0 || q < 0 || r >= x.h || q >= x.w) continue
      s += w[((o * x.c + c) * k + m) * k + n] * x.v[(c * x.h + r) * x.w + q]
    }
    out.v[(o * out.h + i) * out.w + j] = s
  }
  return out
}
export const relu = (m: Map3): Map3 => ({ ...m, v: m.v.map(x => x > 0 ? x : 0) })
export function maxpool(m: Map3, k = 2) {
  const h = Math.floor(m.h / k), w = Math.floor(m.w / k), out = map3(m.c, h, w), arg = new Int32Array(m.c * h * w)
  for (let c = 0; c < m.c; c++) for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) {
    let best = -Infinity, at = 0
    for (let a = 0; a < k; a++) for (let bb = 0; bb < k; bb++) {
      const idx = (c * m.h + i * k + a) * m.w + j * k + bb
      if (m.v[idx] > best) { best = m.v[idx]; at = idx }
    }
    out.v[(c * h + i) * w + j] = best; arg[(c * h + i) * w + j] = at
  }
  return { out, arg }
}
export function softmax(z: number[]) {
  const m = Math.max(...z), e = z.map(v => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0)
  return e.map(v => v / s)
}

export type Forward = { x: Map3, z1: Map3, c1: Map3, p1: Map3, a1: Int32Array, z2: Map3, c2: Map3, p2: Map3, a2: Int32Array, logits: number[], prob: number[], top: number }
/** The tower: conv 3×3 (4) → ReLU → max 2×2 → conv 3×3 (8) → ReLU → max 2×2 → dense 128 → 10 → softmax. */
export function forward(img: ArrayLike<number>, W: Weights): Forward {
  const x = map3(1, N, N, Float64Array.from(img))
  const z1 = conv2d(x, W.c1w, W.c1b, 4, 3, 1, 1), c1 = relu(z1)
  const { out: p1, arg: a1 } = maxpool(c1)
  const z2 = conv2d(p1, W.c2w, W.c2b, 8, 3, 1, 1), c2 = relu(z2)
  const { out: p2, arg: a2 } = maxpool(c2)
  const logits = W.fcb.map((b, o) => { let s = b; for (let i = 0; i < 128; i++) s += W.fcw[o * 128 + i] * p2.v[i]; return s })
  const prob = softmax(logits)
  return { x, z1, c1, p1, a1, z2, c2, p2, a2, logits, prob, top: prob.indexOf(Math.max(...prob)) }
}

// ------------------------------------------------------------------ the input: shifts and augmentations
export function shift(img: ArrayLike<number>, dx: number, dy: number) {
  const out = new Float64Array(N * N)
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const r = i - dy, c = j - dx
    if (r >= 0 && c >= 0 && r < N && c < N) out[i * N + j] = img[r * N + c]
  }
  return out
}
const sample = (img: ArrayLike<number>, y: number, x: number) => {
  const y0 = Math.floor(y), x0 = Math.floor(x), fy = y - y0, fx = x - x0
  const at = (r: number, c: number) => r >= 0 && c >= 0 && r < N && c < N ? img[r * N + c] : 0
  return (1 - fy) * ((1 - fx) * at(y0, x0) + fx * at(y0, x0 + 1)) + fy * ((1 - fx) * at(y0 + 1, x0) + fx * at(y0 + 1, x0 + 1))
}
/** Inverse-mapped warp about the image centre: (y, x) of the output pulls from f(y, x). */
function warp(img: ArrayLike<number>, f: (y: number, x: number) => [number, number]) {
  const out = new Float64Array(N * N), c = (N - 1) / 2
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const [y, x] = f(i - c, j - c); out[i * N + j] = sample(img, y + c, x + c)
  }
  return out
}
export const AUGMENT: { name: string, run: (img: ArrayLike<number>) => Float64Array }[] = [
  { name: 'Original', run: img => Float64Array.from(img) },
  { name: 'Flip', run: img => warp(img, (y, x) => [y, -x]) },
  { name: 'Rotate 15°', run: img => { const a = 15 * Math.PI / 180; return warp(img, (y, x) => [Math.cos(a) * y - Math.sin(a) * x, Math.sin(a) * y + Math.cos(a) * x]) } },
  { name: 'Vertical stretch', run: img => warp(img, (y, x) => [y / 1.25, x]) },
  { name: 'Contrast', run: img => Float64Array.from(img, v => Math.min(1, .25 + .55 * v)) },
  { name: 'Blur', run: img => { const m = conv2d(map3(1, N, N, Float64Array.from(img)), Array(9).fill(1 / 9), [0], 1, 3, 1, 1); return m.v } },
  { name: 'Vignette', run: img => Float64Array.from(img, (v, k) => { const y = Math.floor(k / N) - 7.5, x = k % N - 7.5; return v * Math.max(0, 1 - (x * x + y * y) / 110) }) },
  { name: 'Pincushion', run: img => warp(img, (y, x) => { const r2 = (x * x + y * y) / 64; return [y / (1 + .18 * r2), x / (1 + .18 * r2)] }) },
]

/** Compare the tower on x and on x shifted by (dx, dy): invariance and equivariance at each storey. */
export function shiftTest(base: Forward, moved: Forward, dx: number, dy: number) {
  const rel = (a: Float64Array, b: Float64Array) => {
    let num = 0, den = 0
    for (let i = 0; i < a.length; i++) { num += (a[i] - b[i]) ** 2; den += a[i] ** 2 }
    return den ? Math.sqrt(num / den) : 0
  }
  /** Shift a map by (dx, dy)/f cells, compared on cells whose window stays inside the image both times. */
  const aligned = (a: Map3, b: Map3, f: number, margin: number) => {
    if (dx % f || dy % f) return NaN
    const sx = dx / f, sy = dy / f
    let num = 0, den = 0
    for (let c = 0; c < a.c; c++) for (let i = margin; i < a.h - margin; i++) for (let j = margin; j < a.w - margin; j++) {
      const r = i - sy, q = j - sx
      if (r < margin || q < margin || r >= a.h - margin || q >= a.w - margin) continue
      const u = a.v[(c * a.h + r) * a.w + q], v = b.v[(c * a.h + i) * a.w + j]
      num += (u - v) ** 2; den += u ** 2
    }
    return den ? Math.sqrt(num / den) : 0
  }
  const unchanged = (a: Map3, b: Map3) => {
    let n = 0, same = 0
    for (let i = 0; i < a.v.length; i++) if (a.v[i] > 1e-9) { n++; if (Math.abs(a.v[i] - b.v[i]) < 1e-9) same++ }
    return n ? same / n : 1
  }
  const rows = ([['c1', 1, 1], ['p1', 2, 1], ['c2', 2, 1], ['p2', 4, 1]] as const).map(([k, f, m]) => ({
    key: k, factor: f, change: rel(base[k].v, moved[k].v), aligned: aligned(base[k], moved[k], f, m), unchanged: unchanged(base[k], moved[k])
  }))
  const p = rel(Float64Array.from(base.prob), Float64Array.from(moved.prob))
  return { rows, prob: p, same: base.top === moved.top }
}

// ------------------------------------------------------------------ 1D convolution (slides 18–20, UDL §10.2)
export type Conv1D = { out: number[], centres: number[], taps: number[][], n: number }
/** z_i = Σ_j ω_j x[c_i + d(j − (K−1)/2)] with c_i the window centre; valid when pad = 0. Indices are 0-based. */
export function conv1d(x: number[], w: number[], stride = 1, pad = 0, dil = 1): Conv1D {
  const K = w.length, n = outSize(x.length, K, stride, pad, dil), out: number[] = [], centres: number[] = [], taps: number[][] = []
  for (let i = 0; i < Math.max(0, n); i++) {
    const start = i * stride - pad, idx = w.map((_, j) => start + j * dil)
    out.push(idx.reduce((s, t, j) => s + (t >= 0 && t < x.length ? w[j] * x[t] : 0), 0))
    taps.push(idx); centres.push(start + (K - 1) * dil / 2)
  }
  return { out, centres, taps, n: Math.max(0, n) }
}
/** The same operator written as a dense matrix (UDL Fig. 10.4): row i holds the kernel at its taps. */
export function asMatrix(len: number, w: number[], stride = 1, pad = 0, dil = 1) {
  const r = conv1d(Array(len).fill(0), w, stride, pad, dil)
  const M = r.taps.map(t => { const row = Array(len).fill(0); t.forEach((q, j) => { if (q >= 0 && q < len) row[q] += w[j] }); return row })
  return { M, rows: r.n }
}

// ------------------------------------------------------------------ down- and upsampling (UDL §10.4)
export function down2(p: number[]) {
  // p is 4×4 row-major; returns the three 2×2 results and the arg-max positions.
  const blocks = [0, 1, 2, 3].map(b => { const r = 2 * (b >> 1), c = 2 * (b & 1); return [r * 4 + c, r * 4 + c + 1, (r + 1) * 4 + c, (r + 1) * 4 + c + 1] })
  const sub = blocks.map(b => p[b[0]])
  const arg = blocks.map(b => b.reduce((a, i) => p[i] > p[a] ? i : a, b[0]))
  const max = arg.map(i => p[i])
  const mean = blocks.map(b => b.reduce((s, i) => s + p[i], 0) / 4)
  return { blocks, sub, max, mean, arg }
}
export function up2(q: number[], arg: number[]) {
  const dup = Array.from({ length: 16 }, (_, k) => q[(Math.floor(k / 8)) * 2 + Math.floor((k % 4) / 2)])
  const unpool = Array(16).fill(0); arg.forEach((i, b) => unpool[i] = q[b])
  // Bilinear with the coarse samples at block centres (0.5, 2.5 in fine coordinates), edges clamped.
  const at = (r: number, c: number) => q[Math.min(1, Math.max(0, r)) * 2 + Math.min(1, Math.max(0, c))]
  const bil = Array.from({ length: 16 }, (_, k) => {
    const y = (Math.floor(k / 4) - .5) / 2, x = (k % 4 - .5) / 2
    const y0 = Math.floor(y), x0 = Math.floor(x), fy = Math.min(1, Math.max(0, y - y0)), fx = Math.min(1, Math.max(0, x - x0))
    const yy = y < 0 ? 0 : fy, xx = x < 0 ? 0 : fx
    return (1 - yy) * ((1 - xx) * at(y0, x0) + xx * at(y0, x0 + 1)) + yy * ((1 - xx) * at(y0 + 1, x0) + xx * at(y0 + 1, x0 + 1))
  })
  return { dup, unpool, bil }
}

// ------------------------------------------------------------------ receptive field of a tower unit
export type Layer = 'x' | 'c1' | 'p1' | 'c2' | 'p2'
/** Input rows/cols seen by unit (i, j) of a storey, clipped to the image: [r0, r1, c0, c1] inclusive. */
export function field(layer: Layer, i: number, j: number) {
  const spec: Record<Layer, [number, number, number]> = {
    // size R, jump J, offset of the first unit's window start
    x: [1, 1, 0], c1: [3, 1, -1], p1: [4, 2, -1], c2: [8, 2, -3], p2: [10, 4, -3]
  }
  const [R, J, o] = spec[layer]
  const r0 = o + i * J, c0 = o + j * J
  return { size: R, raw: [r0, r0 + R - 1, c0, c0 + R - 1], clip: [Math.max(0, r0), Math.min(N - 1, r0 + R - 1), Math.max(0, c0), Math.min(N - 1, c0 + R - 1)] }
}
