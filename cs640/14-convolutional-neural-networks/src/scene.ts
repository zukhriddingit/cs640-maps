// Builds the world for one state: the tower (a trained CNN standing on the student's drawing) and
// the five benches around it. Pure function of State; main.ts diffs and uploads.
import type {Block, Path, Ref, XYZ, Detail} from '../../../engine/types.ts'
import {D, N, fmt, pct, group, forward, shift, shiftTest, conv1d, asMatrix, outSize, conv2d, map3, down2, up2, field, AUGMENT, type Weights, type Forward, type Map3, type Layer} from './model.ts'

export const MOSS = '#5A7D2E'
export type Tone = 'moss' | 'pale' | 'ink' | 'rest' | 'vermilion'
export type State = {
  img: Float64Array, dx: number, dy: number, W: Weights, rev: number,
  probe: number, probeCh: number,                       // sliding window: conv1 unit index (0..255) and channel
  k1: number[], k1name: string, K1: number, s1: number, p1: number, d1: number, pos1: number,
  lens: {k: number, s: number, p: number, d: number, preset: number},
  lad: {layer: number, pos: number},                    // 1D receptive-field ladder
  pool: {ch: number, r: number, c: number},             // 4×4 patch of conv1 for the down/up bench
}
export const LENS_PRESETS: {name: string, k: (K: number) => number[]}[] = [
  {name: 'Box blur', k: K => Array(K * K).fill(1 / (K * K))},
  {name: 'Vertical edge', k: K => Array.from({length: K * K}, (_, i) => { const c = i % K - (K - 1) / 2; return c === 0 ? 0 : Math.sign(c) / K })},
  {name: 'Horizontal edge', k: K => Array.from({length: K * K}, (_, i) => { const r = Math.floor(i / K) - (K - 1) / 2; return r === 0 ? 0 : Math.sign(r) / K })},
  {name: 'Trained filter 1 (K = 3 only)', k: K => K === 3 ? [] : Array(K * K).fill(0)},
]
// Geometry of the tower. Each storey's channels stack upward as thin slabs; footprints halve at each pool.
export const U = .55
export const STOREY = {
  x: {y: .15, side: 16, n: 1}, c1: {y: 3.3, side: 16, n: 4}, p1: {y: 6.9, side: 8, n: 4},
  c2: {y: 10.1, side: 8, n: 8}, p2: {y: 16.0, side: 4, n: 8}
} as const
export const GAP = .62, SCORE_Y = 22.6
export const slabY = (k: keyof typeof STOREY, c: number) => STOREY[k].y + c * GAP
export const zones: {id: string, title: string, at: XYZ, route?: XYZ, step: string}[] = [
  {id: 'zone-0', title: 'Why not dense?', at: [-21, 0, -9] as XYZ, step: 'Too many weights'},
  {id: 'zone-1', title: 'Shift test', at: [-21, 0, 6] as XYZ, step: 'The same answer after a shift'},
  {id: 'zone-2', title: '1D workshop', at: [-8, 0, 15] as XYZ, step: 'Local and shared'},
  {id: 'zone-3', title: 'The tower', at: [0, 25.6, 0] as XYZ, route: [0, 0, 6.2] as XYZ, step: 'Slide a 3×3 window'},
  {id: 'zone-4', title: 'Down and up', at: [13, 0, 12] as XYZ, step: 'Max pooling'},
  {id: 'zone-5', title: 'Real networks', at: [22, 0, -9] as XYZ, step: 'Augment the data'},
]
// Bench anchors.
const DENSE = [-21, 0, -4] as XYZ, SHIFTB = [-19, 0, 9.5] as XYZ, ONE = [-9.5, 0, 10.5] as XYZ, LAD = [-23, 0, 15] as XYZ
const DOWN = [12.5, 0, 7.5] as XYZ, HALL = [10, 0, -15] as XYZ, AUG = [13, 0, -6] as XYZ, LENS = [8.6, 0, 1.2] as XYZ

export type Computed = {f: Forward, base: Forward, test: ReturnType<typeof shiftTest>, input: Float64Array, augF: Forward[], augX: Float64Array[]}
export function compute(s: State): Computed {
  const input = shift(s.img, s.dx, s.dy)
  const f = forward(input, s.W), base = forward(s.img, s.W)
  const augX = AUGMENT.map(a => a.run(input)), augF = augX.map(x => forward(x, s.W))
  return {f, base, test: shiftTest(base, f, s.dx, s.dy), input, augF, augX}
}
const LNAME: Record<Layer, string> = {x: 'x', c1: 'conv 1', p1: 'pool 1', c2: 'conv 2', p2: 'pool 2'}
export const DIMS: Record<Layer, string> = {x: '16 × 16 × 1', c1: '16 × 16 × 4', p1: '8 × 8 × 4', c2: '8 × 8 × 8', p2: '4 × 4 × 8'}

export function build(s: State, c: Computed) {
  const blocks: Block[] = [], paths: Path[] = []
  const tints: Record<string, (i: number) => Tone | string | undefined> = {}
  const {f} = c
  const W = s.W
  const tv = s.rev                     // version of everything computed from input and weights
  const peak = (m: Map3) => Math.max(1e-9, ...m.v)
  const P1 = peak(f.c1), P2 = peak(f.c2)
  const add = (b: Omit<Block, 'color'> & {color?: string}) => { blocks.push({color: MOSS, ...b} as Block); return b.id }
  const link = (from: Ref, to: Ref, extra: Partial<Path> = {}) => paths.push({id: 'w-' + from.id + (from.index ?? '') + '-' + to.id + (to.index ?? ''), from, to, color: MOSS, strength: .55, ...extra})
  const inField = (layer: Layer, i: number, j: number): Ref[] => {
    const [r0, r1, c0, c1] = field(layer, i, j).clip, out: Ref[] = []
    for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) out.push({id: 'x', index: r * N + q})
    return out
  }

  // ---------------------------------------------------------------- the tower
  add({id: 'x', label: 'x · your drawing · 16 × 16', at: [0, STOREY.x.y, 0], size: [16 * U, 16 * U], cols: 16, values: c.input,
    quantity: 'share', thickness: .3, priority: 9, version: 'x' + tv,
    detail: i => ({name: 'x[' + Math.floor(i / N) + ', ' + i % N + ']', value: fmt(c.input[i], 3), how: 'Pixel intensity, 0 = paper, 1 = ink.' + (s.dx || s.dy ? ' Shifted by (' + s.dx + ', ' + s.dy + ') from your drawing.' : '')})})
  const unit = (m: Map3, ch: number, i: number) => m.v[ch * m.h * m.w + i]
  for (let k = 0; k < 4; k++) {
    add({id: 'c1_' + k, label: 'conv 1 · channel ' + (k + 1), at: [0, slabY('c1', k), 0], size: [16 * U, 16 * U], cols: 16, values: f.c1.v.subarray(k * 256, k * 256 + 256),
      quantity: 'signed', max: P1, thickness: .12, priority: k === 3 ? 6 : 1, version: 'c1' + tv,
      detail: i => {
        const r = Math.floor(i / 16), q = i % 16, terms: string[] = [], inputs: Ref[] = []
        for (let m = 0; m < 3; m++) for (let n = 0; n < 3; n++) {
          const rr = r - 1 + m, cc = q - 1 + n
          if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue
          const xv = c.input[rr * N + cc], wv = W.c1w[k * 9 + m * 3 + n]
          inputs.push({id: 'x', index: rr * N + cc}, {id: 'w1_' + k, index: m * 3 + n})
          if (xv) terms.push(fmt(wv, 2) + '×' + fmt(xv, 2))
        }
        inputs.push({id: 'b1_' + k, index: 0})
        const z = unit(f.z1, k, i)
        return {name: 'h¹[' + (k + 1) + '][' + r + ', ' + q + ']', value: fmt(unit(f.c1, k, i), 3),
          how: 'ReLU(β + Σ ω·x) over the 3×3 window: ' + fmt(W.c1b[k], 2) + (terms.length ? ' + ' + terms.slice(0, 5).join(' + ') + (terms.length > 5 ? ' + …' : '') : ' + 0 (blank window)') + ' = ' + fmt(z, 3) + (z <= 0 ? ', clipped to 0' : ''), inputs}
      }})
    add({id: 'w1_' + k, label: 'Ω¹ filter ' + (k + 1), at: [6.9, slabY('c1', k) + .05, 0], size: [1.7, 1.7], cols: 3, values: W.c1w.slice(k * 9, k * 9 + 9),
      quantity: 'signed', max: Math.max(...W.c1w.map(Math.abs)), thickness: .1, priority: k === 0 ? 3 : 0, version: 'w1' + s.k1name + JSON.stringify(W.c1w.slice(k * 9, k * 9 + 9)),
      caption: (_, v) => fmt(v, 2),
      detail: i => ({name: 'ω¹[' + (k + 1) + '][' + Math.floor(i / 3) + ', ' + i % 3 + ']', value: fmt(W.c1w[k * 9 + i], 3), how: 'One of 9 weights of filter ' + (k + 1) + '. The same value is used at all 256 positions of the input (weight sharing).'})})
    add({id: 'b1_' + k, label: 'β¹ ' + (k + 1), at: [8.2, slabY('c1', k) + .05, 0], size: [.5, .5], cols: 1, values: [W.c1b[k]], quantity: 'signed', max: 1, thickness: .1, priority: -1,
      detail: () => ({name: 'β¹[' + (k + 1) + ']', value: fmt(W.c1b[k], 3), how: 'Bias of filter ' + (k + 1) + ', added at every position.'})})
    link({id: 'w1_' + k}, {id: 'c1_' + k}, {strength: .3, flow: false})
    add({id: 'p1_' + k, label: 'pool 1 · channel ' + (k + 1), at: [0, slabY('p1', k), 0], size: [8 * U, 8 * U], cols: 8, values: f.p1.v.subarray(k * 64, k * 64 + 64),
      quantity: 'signed', max: P1, thickness: .12, priority: k === 3 ? 5 : 0, version: 'p1' + tv,
      detail: i => {
        const r = Math.floor(i / 8), q = i % 8, src = [0, 1, 2, 3].map(t => (2 * r + (t >> 1)) * 16 + 2 * q + (t & 1))
        const vals = src.map(t => unit(f.c1, k, t)), win = f.a1[k * 64 + i] - k * 256
        return {name: 'pool¹[' + (k + 1) + '][' + r + ', ' + q + ']', value: fmt(unit(f.p1, k, i), 3),
          how: 'max(' + vals.map(v => fmt(v, 2)).join(', ') + '): the 2×2 block of conv 1 below; the winner is cell (' + Math.floor(win / 16) + ', ' + win % 16 + '). Receptive field 4×4 pixels.',
          inputs: [...src.map(t => ({id: 'c1_' + k, index: t})), ...inField('p1', r, q)]}
      }})
  }
  for (let k = 0; k < 8; k++) {
    add({id: 'c2_' + k, label: 'conv 2 · channel ' + (k + 1), at: [0, slabY('c2', k), 0], size: [8 * U, 8 * U], cols: 8, values: f.c2.v.subarray(k * 64, k * 64 + 64),
      quantity: 'signed', max: P2, thickness: .12, priority: k === 7 ? 5 : 0, version: 'c2' + tv,
      detail: i => {
        const r = Math.floor(i / 8), q = i % 8, inputs: Ref[] = []
        for (let ch = 0; ch < 4; ch++) for (let m = 0; m < 3; m++) for (let n = 0; n < 3; n++) {
          const rr = r - 1 + m, cc = q - 1 + n
          if (rr >= 0 && cc >= 0 && rr < 8 && cc < 8) inputs.push({id: 'p1_' + ch, index: rr * 8 + cc})
        }
        const z = unit(f.z2, k, i)
        return {name: 'h²[' + (k + 1) + '][' + r + ', ' + q + ']', value: fmt(unit(f.c2, k, i), 3),
          how: 'ReLU(β + Σ over 4 channels × 3×3 = 36 products) = ReLU(' + fmt(z, 3) + '). Sees an 8×8 patch of the input (outlined).',
          inputs: [...inputs, ...inField('c2', r, q)]}
      }})
    const w2 = Array.from({length: 36}, (_, t) => { const m = Math.floor(t / 12), ch = Math.floor((t % 12) / 3), n = t % 3; return W.c2w[((k * 4 + ch) * 3 + m) * 3 + n] })
    add({id: 'w2_' + k, label: 'Ω² filter ' + (k + 1) + ' · 4 × 3 × 3', at: [6.4, slabY('c2', k) + .05, 0], size: [5.4, 1.35], cols: 12, values: w2,
      quantity: 'signed', max: Math.max(...W.c2w.map(Math.abs)), thickness: .08, priority: k === 0 ? 3 : -1, version: 'w2',
      detail: t => ({name: 'ω²[' + (k + 1) + '][ch ' + (Math.floor((t % 12) / 3) + 1) + '][' + Math.floor(t / 12) + ', ' + t % 3 + ']', value: fmt(w2[t], 3),
        how: 'Filter ' + (k + 1) + ' of conv 2 has one 3×3 slice per input channel: 4 × 3 × 3 = 36 weights, plus one bias.'})})
    link({id: 'w2_' + k}, {id: 'c2_' + k}, {strength: .3, flow: false})
    add({id: 'p2_' + k, label: 'pool 2 · channel ' + (k + 1), at: [0, slabY('p2', k), 0], size: [4 * U, 4 * U], cols: 4, values: f.p2.v.subarray(k * 16, k * 16 + 16),
      quantity: 'signed', max: P2, thickness: .12, priority: k === 7 ? 6 : 0, version: 'p2' + tv,
      detail: i => {
        const r = Math.floor(i / 4), q = i % 4, src = [0, 1, 2, 3].map(t => (2 * r + (t >> 1)) * 8 + 2 * q + (t & 1))
        return {name: 'pool²[' + (k + 1) + '][' + r + ', ' + q + ']', value: fmt(unit(f.p2, k, i), 3),
          how: 'max of 4 conv 2 cells. Receptive field ' + field('p2', r, q).size + ' × ' + field('p2', r, q).size + ' pixels (outlined on x, clipped at the border).',
          inputs: [...src.map(t => ({id: 'c2_' + k, index: t})), ...inField('p2', r, q)]}
      }})
    // Gallery: the test-set patches that excite this channel most (8×8 receptive fields).
    const g = D.gallery[k], gv: number[] = []
    for (let r = 0; r < 8; r++) for (let t = 0; t < 6; t++) for (let q = 0; q < 8; q++) gv.push(g[t].patch[r * 8 + q])
    add({id: 'g_' + k, label: 'Top patches · conv 2 channel ' + (k + 1), at: [-7.2, slabY('c2', k) + .05, 0], size: [6.6, 1.1], cols: 48, values: gv, quantity: 'share', thickness: .06, gap: .04, priority: k === 7 ? 3 : -1, version: 'g',
      detail: i => { const t = Math.floor((i % 48) / 8); return {name: 'Test digit #' + g[t].n + ', unit (' + g[t].i + ', ' + g[t].j + ')', value: 'h² = ' + fmt(g[t].a, 2), how: 'One of the six test-set 8×8 patches (of 2,000 digits) that drive conv 2 channel ' + (k + 1) + ' hardest. Rank ' + (t + 1) + '.'} }})
  }
  add({id: 'fcw', label: 'Dense head · Ω 10 × 128', at: [0, 21.3, -.4], size: [10.2, 2], cols: 128, values: W.fcw, quantity: 'signed', thickness: .06, gap: .02, priority: 2, version: 'fcw',
    detail: i => ({name: 'ω[class ' + Math.floor(i / 128) + '][' + i % 128 + ']', value: fmt(W.fcw[i], 3), how: 'Weight from pool 2 value ' + i % 128 + ' (channel ' + (Math.floor((i % 128) / 16) + 1) + ', cell ' + i % 16 + ') to the score of digit ' + Math.floor(i / 128) + '. 1,280 weights + 10 biases: most of the network\'s 1,626 parameters.'})})
  const order = f.prob.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0])
  add({id: 'scores', label: 'Class scores · softmax', at: [0, SCORE_Y, 0], size: [10.2, 1.2], cols: 10, values: f.prob, height: (_, v) => .12 + v * 4.2, priority: 10, version: 'sc' + tv,
    quantity: 'share', caption: i => String(i),
    detail: i => ({name: 'P(digit ' + i + ')', value: pct(f.prob[i], 2), how: 'softmax of the 10 scores; score ' + i + ' = β + Σ 128 weights × pool 2 values = ' + fmt(f.logits[i], 3) + '. Rank ' + (order.findIndex(o => o[1] === i) + 1) + '.',
      inputs: [...Array.from({length: 128}, (_, t) => ({id: 'fcw', index: i * 128 + t}))]})})
  tints.scores = i => i === f.top ? MOSS : 'pale'
  link({id: 'x'}, {id: 'c1_0'}, {strength: .8}); link({id: 'c1_3'}, {id: 'p1_0'}, {strength: .8}); link({id: 'p1_3'}, {id: 'c2_0'}, {strength: .8})
  link({id: 'c2_7'}, {id: 'p2_0'}, {strength: .8}); link({id: 'p2_7'}, {id: 'fcw'}, {strength: .8}); link({id: 'fcw'}, {id: 'scores'}, {strength: .8})

  // ---------------------------------------------------------------- zone 1 · why not dense
  const R = D.runs
  const pm = Float64Array.from(D.perm, p => c.input[p])
  add({id: 'perm', label: 'Same pixels, shuffled', at: [DENSE[0] - 4.6, .15, DENSE[2] - 3.2], size: [5.2, 5.2], cols: 16, values: pm, quantity: 'share', thickness: .22, priority: 3, version: 'pm' + tv,
    detail: i => ({name: 'position ' + i, value: fmt(pm[i], 3), how: 'Pixel ' + D.perm[i] + ' of x. One fixed random permutation, applied to every training and test image.'})})
  const acc = [R.dense.test, R.dense_perm.test, R.cnn.test, R.cnn_perm.test]
  const accName = ['Dense, pixels in order', 'Dense, pixels shuffled', 'CNN, pixels in order', 'CNN, pixels shuffled']
  add({id: 'acc', label: 'Test accuracy · 2,000 digits', at: [DENSE[0] + 2.4, 0, DENSE[2] - 3.2], size: [5.6, 1.3], cols: 4, values: acc, height: (_, v) => v * 5, quantity: 'share', priority: 4,
    caption: (_, v) => pct(v), version: 'acc',
    detail: i => ({name: accName[i], value: pct(acc[i], 2), how: 'Trained in sim/train.py on 6,000 of our digits (' + (i < 2 ? '17,098 parameters, 256 → 64 → 10' : '1,626 parameters, this tower') + '). Training accuracy ' + pct([R.dense.train, R.dense_perm.train, R.cnn.train, R.cnn_perm.train][i], 2) + '.'})})
  tints.acc = i => i % 2 ? 'pale' : 'moss'
  const ledger = [150528 * 150528, 256 * 1024 + 1024, 40]
  const ledName = ['Dense layer on a 224×224 RGB image (slide 6)', 'Dense layer, 16×16 → 16×16×4', 'conv 1 of the tower']
  add({id: 'ledger', label: 'Weights · log scale', at: [DENSE[0] - 1, 0, DENSE[2] + 1.9], size: [4.2, 1.3], cols: 3, values: ledger.map(Math.log10), height: (_, v) => .12 + v * .5, quantity: 'count', priority: 4,
    caption: i => ['22.7 B', '263 k', '40'][i], version: 'ledger',
    detail: i => ({name: ledName[i], value: group(ledger[i]), how: i === 0 ? '150,528 inputs × 150,528 hidden units: over 22 billion weights (UDL ch. 10 intro).' : i === 1 ? '256 × 1,024 weights + 1,024 biases for the same input and output shapes as conv 1.' : '4 filters × 3 × 3 weights + 4 biases, whatever the image size.'})})
  tints.ledger = i => i === 2 ? 'moss' : 'pale'
  const small = [D.small.cnn.test, D.small.dense.test, 1 - .17, 1 - .40]
  const smName = ['CNN · 300 of our digits', 'Dense · 300 of our digits', 'CNN · MNIST-1D (UDL Fig. 10.8)', 'Dense · MNIST-1D (UDL Fig. 10.8)']
  add({id: 'small', label: 'Few examples · test accuracy', at: [DENSE[0] + 4.2, 0, DENSE[2] + 1.9], size: [5.6, 1.3], cols: 4, values: small, height: (_, v) => v * 5, quantity: 'share', priority: 4,
    caption: (_, v) => pct(v, 0), version: 'small', source: 'UDL §10.2.7',
    detail: i => ({name: smName[i], value: pct(small[i], i < 2 ? 2 : 0), how: i < 2 ? 'Both fit all 300 training digits (100%); tested on 2,000 new ones. Same data, same training.' : 'Book\'s reported test error ≈ ' + (i === 2 ? '17%' : '40%') + ' (2,050 vs 59,065 parameters; both fit the training set). Cited, not rerun.'})})
  tints.small = i => i % 2 ? 'pale' : 'moss'

  // ---------------------------------------------------------------- zone 2 · shift test
  const T = c.test
  add({id: 'ref', label: 'Unshifted drawing', at: [SHIFTB[0] - 4.2, .15, SHIFTB[2]], size: [4.4, 4.4], cols: 16, values: s.img, quantity: 'share', thickness: .2, priority: 3, version: 'ref' + tv,
    detail: i => ({name: 'x[' + Math.floor(i / N) + ', ' + i % N + ']', value: fmt(s.img[i], 3), how: 'Your drawing before the shift. The tower shows it moved by (' + s.dx + ', ' + s.dy + ').'})})
  const chg = [...T.rows.map(r => r.change), T.prob]
  const al = T.rows.map(r => Number.isNaN(r.aligned) ? 0 : r.aligned)
  const sName = ['conv 1', 'pool 1', 'conv 2', 'pool 2', 'class scores']
  add({id: 'inv', label: 'Change ‖f(t[x]) − f(x)‖ / ‖f(x)‖', at: [SHIFTB[0] + 1.8, 0, SHIFTB[2] - 1.1], size: [6, 1.1], cols: 5, values: chg, height: (_, v) => .08 + Math.min(1.6, v) * 3, quantity: 'share', max: 1.6, priority: 4,
    caption: (_, v) => fmt(v, 2), version: 'inv' + tv,
    detail: i => ({name: sName[i] + ' · invariance test', value: fmt(chg[i], 4), how: s.dx || s.dy ? 'Relative change of the whole ' + sName[i] + ' output when x is shifted by (' + s.dx + ', ' + s.dy + '). 0 would be perfectly invariant.' + (i === 4 ? ' Top class ' + (T.same ? 'unchanged.' : 'changed.') : '') : 'Shift the drawing (dock) to run the test.'})})
  tints.inv = () => 'pale'
  add({id: 'eqv', label: 'After undoing the shift ‖f(t[x]) − t[f(x)]‖', at: [SHIFTB[0] + 1.2, 0, SHIFTB[2] + 1.1], size: [4.8, 1.1], cols: 4, values: al, height: (_, v) => .08 + Math.min(1.6, v) * 3, quantity: 'share', max: 1.6, priority: 4,
    caption: i => Number.isNaN(T.rows[i].aligned) ? '—' : fmt(T.rows[i].aligned, 2), version: 'eqv' + tv,
    detail: i => ({name: sName[i] + ' · equivariance test', value: Number.isNaN(T.rows[i].aligned) ? 'undefined' : fmt(T.rows[i].aligned, 4),
      how: Number.isNaN(T.rows[i].aligned) ? 'A shift of (' + s.dx + ', ' + s.dy + ') pixels is not a whole number of ' + sName[i] + ' cells (each covers ' + T.rows[i].factor + ' pixels), so the map cannot be shifted back exactly.' : 'Shift the original ' + sName[i] + ' output by the same amount (÷ ' + T.rows[i].factor + ') and compare, away from the border. 0 = exactly equivariant.'})})
  tints.eqv = () => 'moss'

  // ---------------------------------------------------------------- zone 3 · 1D workshop (slide 20)
  const sig = D.slide20.x, cw = .8, L0 = ONE[0] - 12 * cw / 2
  const r1 = conv1d(sig, s.k1, s.s1, s.p1, s.d1)
  add({id: 'sig', label: 'x · slide 20 signal', at: [ONE[0], 0, ONE[2] - 2], size: [12 * cw, 1], cols: 12, values: sig, height: (_, v) => .1 + v * .3, quantity: 'count', priority: 5, caption: (_, v) => fmt(v, 1), version: 'sig',
    detail: i => ({name: 'x' + (i + 1), value: fmt(sig[i], 1), how: 'The twelve measurements printed on slide 20.'})})
  tints.sig = i => r1.taps[s.pos1]?.includes(i) ? 'moss' : 'pale'
  const n1 = r1.n
  if (n1 > 0) {
    const first = r1.centres[0] + .5 - s.s1 / 2
    add({id: 'z1d', label: 'z = ω ⋆ x · ' + n1 + ' outputs', at: [L0 + (first + n1 * s.s1 / 2) * cw, 0, ONE[2] + .6], size: [n1 * s.s1 * cw, 1], cols: n1, values: r1.out.map(Math.abs), height: (_, v) => .08 + v * .17,
      quantity: 'count', priority: 5, caption: i => fmt(r1.out[i], 2), version: 'z1d' + JSON.stringify([s.k1, s.s1, s.p1, s.d1]),
      detail: i => ({name: 'z' + (i + 1), value: fmt(r1.out[i], 3), how: r1.taps[i].map((t, j) => fmt(s.k1[j], 2) + '×' + (t >= 0 && t < 12 ? fmt(sig[t], 1) : '0 (pad)')).join(' + ') + ' = ' + fmt(r1.out[i], 3) + '. Bar height is |z|; colour is the sign.',
        inputs: r1.taps[i].filter(t => t >= 0 && t < 12).map(t => ({id: 'sig', index: t}))})})
    tints.z1d = i => r1.out[i] < 0 ? '#1F4FD8' : i === s.pos1 ? MOSS : 'pale'
  }
  const K1 = s.k1.length
  const kx = n1 > 0 ? L0 + (r1.centres[Math.min(s.pos1, n1 - 1)] + .5) * cw : ONE[0]
  add({id: 'k1d', label: 'ω · kernel ' + s.k1.map(v => fmt(v, 2)).join(', '), at: [kx, .12, ONE[2] - .55], size: [K1 * cw * s.d1, .7], cols: K1, values: s.k1, quantity: 'signed', max: Math.max(.5, ...s.k1.map(Math.abs)), thickness: .16, priority: 6,
    gap: s.d1 > 1 ? 1 - .91 / s.d1 : .09, caption: (_, v) => fmt(v, 2), version: 'k1' + JSON.stringify(s.k1) + s.d1 + kx,
    detail: j => ({name: 'ω' + (j + 1), value: fmt(s.k1[j], 3), how: 'Kernel weight ' + (j + 1) + ' of ' + K1 + '. The same ' + K1 + ' numbers are used at every output position.' + (s.d1 > 1 ? ' Dilation ' + s.d1 + ': taps are ' + s.d1 + ' samples apart.' : '')})})
  const M = asMatrix(12, s.k1, s.s1, s.p1, s.d1)
  if (M.rows > 0) add({id: 'mat', label: 'Same layer as a ' + M.rows + ' × 12 dense matrix', at: [ONE[0], .04, ONE[2] + 4.2], size: [12 * .5, M.rows * .5], cols: 12, values: M.M.flat(), quantity: 'signed', max: Math.max(.5, ...s.k1.map(Math.abs)), thickness: .08, priority: 4, version: 'mat' + JSON.stringify([s.k1, s.s1, s.p1, s.d1]),
    caption: (_, v) => v ? fmt(v, 2) : '',
    detail: i => ({name: 'Ω[' + (Math.floor(i / 12) + 1) + ', ' + (i % 12 + 1) + ']', value: fmt(M.M[Math.floor(i / 12)][i % 12], 3), how: 'Row ' + (Math.floor(i / 12) + 1) + ' computes output z' + (Math.floor(i / 12) + 1) + '. A dense layer could put any number here (' + M.rows * 12 + ' free weights); the convolution fixes most to 0 and repeats the same ' + K1 + ' values on a diagonal band.'})})
  // Receptive-field ladder (slides 24–29, UDL Fig. 10.6): K = 3 throughout, the third layer has stride 2 with
  // centres on inputs 2, 4, …, 10 (1-based), so that, as in the book, H4's third unit covers all 11 inputs.
  const lad = [{n: 11, c: 1, s: 1}, {n: 11, c: 3, s: 1}, {n: 11, c: 4, s: 1}, {n: 5, c: 4, s: 2}, {n: 5, c: 4, s: 1}]
  const ladName = ['x · input', 'H₁ · 3 channels', 'H₂ · 4 channels', 'H₃ · stride 2', 'H₄']
  // positions seen: walk down from the chosen unit
  const seen: Set<number>[] = lad.map(() => new Set())
  seen[s.lad.layer].add(s.lad.pos)
  for (let l = s.lad.layer; l > 0; l--) for (const p of seen[l]) {
    const st = lad[l].s, ctr = st === 2 ? 2 * p + 1 : p
    for (const o of [-1, 0, 1]) { const q = ctr + o; if (q >= 0 && q < lad[l - 1].n) seen[l - 1].add(q) }
  }
  // Real activations on the ladder: slide 20's first 11 samples, then each channel applies its own fixed 3-tap kernel to the
  // mean of the previous layer's channels (zero padding 1), followed by ReLU.
  const KER = [[.33, .33, .33], [-.5, 0, .5], [.5, 0, -.5], [.25, .5, .25]]
  const lpeak = Math.max(...D.slide20.x.map(Math.abs))
  const acts: number[][][] = [[D.slide20.x.slice(0, 11).map(v => v / lpeak)]]
  for (let l = 1; l < lad.length; l++) {
    const prev = acts[l - 1], mean = prev[0].map((_, i) => prev.reduce((a, ch) => a + ch[i], 0) / prev.length)
    acts.push(Array.from({length: lad[l].c}, (_, k) => Array.from({length: lad[l].n}, (_, p) => {
      const ctr = lad[l].s === 2 ? 2 * p + 1 : p
      return Math.max(0, KER[k].reduce((a, w, j) => { const q = ctr + j - 1; return a + (q >= 0 && q < mean.length ? w * mean[q] : 0) }, 0))
    })))
  }
  lad.forEach((L, l) => {
    add({id: 'lad' + l, label: ladName[l], at: [LAD[0], .08, LAD[2] - l * 1.9], size: [L.n * .62 * (l >= 3 ? 2 : 1), L.c * .42], cols: L.n, values: acts[l].flat(), quantity: 'share', max: 1, height: (_, v) => .06 + v * .9, thickness: .12, caption: () => '', priority: l === 0 || l === s.lad.layer ? 4 : -1,
      version: 'lad' + l + JSON.stringify(s.lad),
      detail: i => {
        const p = i % L.n
        const sz = l === 0 ? 1 : [3, 5, 7, 11][l - 1]
        return {name: ladName[l].split(' ·')[0] + ' position ' + (p + 1) + (L.c > 1 ? ', channel ' + (Math.floor(i / L.n) + 1) : ''), value: fmt(acts[l].flat()[i], 3) + (l === 0 ? '' : ' · RF ' + sz),
          how: l === 0 ? 'Slide 20 sample ' + (p + 1) + ', divided by the largest |x|.' : 'ReLU of kernel ' + JSON.stringify(KER[Math.floor(i / L.n)]) + ' over the mean of the previous layer. ' + 'Every channel at this position sees the same ' + sz + ' input positions (fewer at the edges): the field depends on kernel sizes and strides, not on channels.'}
      }})
    tints['lad' + l] = i => seen[l].has(i % L.n) ? (l === s.lad.layer ? 'moss' : 'pale') : 'rest'
  })

  // ---------------------------------------------------------------- the lens: one filter, any K, stride, padding, dilation
  const {k: lk, s: ls, p: lp, d: ld, preset} = s.lens
  const lw = preset === 3 && lk === 3 ? W.c1w.slice(0, 9) : LENS_PRESETS[preset].k(lk)
  const lo = conv2d(map3(1, N, N, Float64Array.from(c.input)), lw, [0], 1, lk, ls, lp, ld)
  if (lo.h > 0 && lo.w > 0) {
    const cell = Math.min(.42, 6.6 / Math.max(lo.h, lo.w))
    add({id: 'lens', label: 'Lens · ' + lo.h + ' × ' + lo.w + ' output', at: [LENS[0] + lo.w * cell / 2, .1, LENS[2]], size: [lo.w * cell, lo.h * cell], cols: lo.w, values: lo.v, quantity: 'signed', thickness: .12, priority: 5,
      version: 'lens' + tv + JSON.stringify(s.lens),
      detail: i => ({name: 'out[' + Math.floor(i / lo.w) + ', ' + i % lo.w + ']', value: fmt(lo.v[i], 3), how: LENS_PRESETS[preset].name + ', K = ' + lk + ', stride ' + ls + ', padding ' + lp + ', dilation ' + ld + ': ⌊(16 + 2·' + lp + ' − ' + ld + '·(' + lk + ' − 1) − 1) / ' + ls + '⌋ + 1 = ' + lo.h + ' per side.'})})
  }

  // ---------------------------------------------------------------- zone 5 · down and up (UDL §10.4)
  const {ch, r: pr, c: pc} = s.pool
  const patch = Array.from({length: 16}, (_, t) => f.c1.v[ch * 256 + (pr + (t >> 2)) * 16 + pc + (t & 3)])
  const dn = down2(patch), up = up2(dn.max, dn.arg)
  const pk = Math.max(1e-9, ...patch)
  const small2 = (id: string, label: string, at: XYZ, v: number[], how: (i: number) => string, inputs: (i: number) => Ref[], pri = 3) =>
    add({id, label, at, size: [v.length === 4 ? 1.7 : 3.2, v.length === 4 ? 1.7 : 3.2], cols: v.length === 4 ? 2 : 4, values: v, quantity: 'signed', max: pk, thickness: .14, priority: pri, caption: (_, x) => fmt(x, 2), version: id + tv + JSON.stringify(s.pool),
      detail: i => ({name: label.split(' ·')[0] + '[' + (v.length === 4 ? (i >> 1) + ', ' + (i & 1) : (i >> 2) + ', ' + (i & 3)) + ']', value: fmt(v[i], 3), how: how(i), inputs: inputs(i)})})
  small2('dpatch', '4×4 patch of conv 1 · channel ' + (ch + 1), [DOWN[0] - 4.6, .07, DOWN[2]], patch, i => 'conv 1 channel ' + (ch + 1) + ' at (' + (pr + (i >> 2)) + ', ' + (pc + (i & 3)) + ').', i => [{id: 'c1_' + ch, index: (pr + (i >> 2)) * 16 + pc + (i & 3)}], 5)
  const pin = (i: number) => dn.blocks[i].map(t => ({id: 'dpatch', index: t}))
  small2('dsub', 'Subsample · keep top-left', [DOWN[0] - .6, .07, DOWN[2] - 2.4], dn.sub, () => 'Keeps every other row and column: what a stride-2 convolution does without computing the skipped outputs.', i => [{id: 'dpatch', index: dn.blocks[i][0]}])
  small2('dmax', 'Max pooling', [DOWN[0] - .6, .07, DOWN[2]], dn.max, i => 'max of the 2×2 block = ' + fmt(dn.max[i], 3), pin, 5)
  small2('dmean', 'Mean pooling', [DOWN[0] - .6, .07, DOWN[2] + 2.4], dn.mean, i => 'mean of the 2×2 block = ' + fmt(dn.mean[i], 3), pin)
  small2('udup', 'Duplicate', [DOWN[0] + 3.6, .07, DOWN[2] - 3.6], up.dup, () => 'Copy each pooled value into its whole 2×2 block.', i => [{id: 'dmax', index: (i >> 3) * 2 + ((i & 3) >> 1)}])
  small2('uunpool', 'Max unpooling', [DOWN[0] + 3.6, .07, DOWN[2]], up.unpool, i => up.unpool[i] ? 'Back to where the maximum came from.' : 'Zero: this position did not hold the maximum.', i => [{id: 'dmax', index: (i >> 3) * 2 + ((i & 3) >> 1)}], 4)
  small2('ubil', 'Bilinear', [DOWN[0] + 3.6, .07, DOWN[2] + 3.6], up.bil, () => 'Linear interpolation between the four pooled values, along rows and columns.', () => [0, 1, 2, 3].map(t => ({id: 'dmax', index: t})))

  // ---------------------------------------------------------------- zone 6 · real networks
  // Augmented copies of the current input with the tower's prediction on each (slide 32).
  AUGMENT.forEach((a, k) => {
    const pf = c.augF[k]
    add({id: 'aug' + k, label: a.name + ' → ' + pf.top, at: [AUG[0] - 7 + (k % 4) * 3.1, .1, AUG[2] - 1.6 + Math.floor(k / 4) * 3.4], size: [2.5, 2.5], cols: 16, values: c.augX[k], quantity: 'share', thickness: .16, priority: k ? 1 : 3, version: 'aug' + k + tv,
      detail: i => ({name: a.name, value: 'predicts ' + pf.top + ' (' + pct(pf.prob[pf.top]) + ')', how: 'This transformed copy run through the tower. Pixel ' + i + ' = ' + fmt(c.augX[k][i], 3) + '.'})})
  })
  // AlexNet and VGG-19 drawn to one scale: height and depth ∝ spatial size, length ∝ √channels.
  const arch = (name: string, rows: typeof D.alexnet.layers, z: number, input = 224) => {
    let x = HALL[0] - 9
    const boxes: {x: number, len: number, h: number}[] = []
    const draw = [{kind: 'input', side: input, c: 3, weights: 0, biases: 0} as unknown as (typeof rows)[number], ...rows]
    draw.forEach((L, i) => {
      if (L.kind === 'pool') return
      const h = Math.max(.35, L.side / 224 * 5), len = Math.max(.12, Math.sqrt(L.c) * .036)
      const id = name + i
      add({id, label: L.kind === 'input' ? (name === 'alex' ? 'AlexNet' : 'VGG-19') + ' · input 224 × 224 × 3' : L.kind === 'fc' ? 'FC ' + group(L.c) : L.side + '×' + L.side + '×' + L.c, at: [x + len / 2, h / 2, z], size: [len, h], cols: 1, values: [0], quantity: 'rest', thickness: h, priority: i === 0 ? 3 : -1, version: id,
        detail: () => ({name: L.kind === 'input' ? 'Input image' : L.kind === 'fc' ? 'Fully connected, ' + group(L.c) + ' units' : 'Conv ' + ('k' in L ? L.k + '×' + L.k + ' stride ' + L.s : '') + ' → ' + L.side + ' × ' + L.side + ' × ' + L.c, value: L.kind === 'input' ? '150,528 values' : group(L.weights + L.biases) + ' parameters',
          how: L.kind === 'input' ? 'All boxes are drawn to the same scale: height ∝ spatial size, length ∝ √channels.' : L.kind === 'fc' ? 'Weights = inputs × outputs, plus one bias per output.' : 'Ci × Co × K × K weights + Co biases.', source: 'UDL Figs. 10.16–10.17'})})
      boxes.push({x, len, h}); x += len + .22
    })
    return x
  }
  arch('alex', D.alexnet.layers, HALL[2] - 2.8)
  arch('vgg', D.vgg.layers, HALL[2] + 1.8)
  // Parameter bars, one per network, on a common baseline.
  const tot = [D.alexnet.grouped, D.vgg.total, D.runs.cnn.params]
  add({id: 'archp', label: 'Parameters · millions', at: [HALL[0] + 13, 0, HALL[2] - .5], size: [3, 1.1], cols: 3, values: tot.map(v => v / 1e6), height: (_, v) => .1 + v * .035, quantity: 'count', priority: 4,
    caption: i => ['61 M', '144 M', '1,626'][i], version: 'archp',
    detail: i => ({name: ['AlexNet (2012)', 'VGG-19 (2014)', 'This tower'][i], value: group(tot[i]), how: i === 0 ? 'Computed from the book\'s layer sizes with AlexNet\'s two-GPU channel groups; ' + group(D.alexnet.total) + ' without groups. The book says ≈ 60 million, most in the FC layers.' : i === 1 ? '16 conv + 3 FC layers; the book\'s 144 million.' : '40 + 296 + 1,290.', source: 'UDL §10.5.1'})})
  tints.archp = i => i === 2 ? 'moss' : 'pale'
  return {blocks, paths, tints}
}
export type Scene = ReturnType<typeof build>
