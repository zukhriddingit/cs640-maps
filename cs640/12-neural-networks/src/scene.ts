// Builds every block and path of the map from the live state. Pure function of State (plus the
// reference data), so a change of any control simply rebuilds and the engine re-uploads what changed.
import type {Block, Path, XYZ} from '../../../engine/types.ts'
import {ACTS, ACT_NAME, act, shallow, shallow2, regionTable, regions1d, patterns2, chord, maxError, target, net1, sawK,
  composeWeights, backprop, type Act, type Theta, type Phi} from './model.ts'
import nn from '../data/nn.json'

export const TEAL = '#0F7C80', TEAL_NIGHT = '#5DB8BB', VERMILION = '#E2452B'
export const D = nn
const UDL3 = 'UDL §3.1', UDL4 = 'UDL ch. 4'

export type State = {
  act: number      // activation used by the shallow networks (index into ACTS)
  xi: number       // the landmark's input, as an index into its 41 samples of x in [0, 2]
  param: number    // which of the ten landmark parameters the dock edits
  theta: Theta, phi: Phi           // the landmark's ten parameters (start at UDL Fig. 3.3)
  preset: number   // two-input network: 0 = Fig. 3.8-style surface, 1 = XOR trained
  w2: number       // which two-input weight the dock edits
  theta2: Theta, phi2: Phi
  D: number        // universal approximation: hidden units
  run: number      // gradient-descent run shown
  K: number        // sawtooth compositions
  stage: number    // backprop stage 0..4
  bxi: number      // backprop example x (index into the 41 samples)
  bt: number       // backprop target
  steps: number    // gradient steps taken on the example
}
export function initial(): State {
  return {act: 0, xi: 15, param: 1, theta: D.shallow.theta.map(r => [...r]), phi: [...D.shallow.phi],
    preset: 0, w2: 0, theta2: D.plane.theta.map(r => [...r]), phi2: [...D.plane.phi],
    D: 5, run: 13, K: 1, stage: 0, bxi: 25, bt: .5, steps: 0}
}
export const actOf = (s: State): Act => ACTS[s.act]

// ------------------------------------------------------------------ formatting
const SUB = '₀₁₂₃₄₅₆₇₈₉'
export const sub = (n: number | string) => String(n).replace(/\d/g, c => SUB[+c])
export const f3 = (v: number, d = 3) => {const r = +v.toFixed(d); return (r < 0 ? '−' : '') + Math.abs(r).toFixed(d)}
export const f2 = (v: number) => f3(v, 2)
export const num = (v: number) => {const r = +v.toFixed(3); return (r < 0 ? '−' : '') + String(Math.abs(r))}

// ------------------------------------------------------------------ layout (world units, Y up)
// The landmark is laid out in its own units (LM0) and then scaled by LS about the origin, so it stands
// clearly taller and wider than the wings. LM and lmX are the scaled, world-space values the overlay uses.
const LM0 = {x0: -8, width: 16.4, k: 2, plates: [0, 5.6, 11.2, 16.8, 22.4], lanes: [-3.2, 0, 3.2], spine: -10.4, base: 2.8}
export const LS = 1.55
export const WS = .78
export const LM = {x0: LM0.x0 * LS, width: LM0.width * LS, k: LM0.k * LS, plates: LM0.plates.map(p => p * LS), lanes: LM0.lanes.map(z => z * LS),
  spine: LM0.spine * LS, base: LM0.base * LS}
export const XS = D.shallow.x as number[]
export const lmX = (x: number) => LM.x0 + 8 * LS * x
export const ZONE = {
  act: {x: -42, z: 2}, inp: {x: 40, z: 1}, ua: {x: 33, z: -34}, deep: {x: -35, z: -34}
}

export type Fence = {id: string, chip: string, at: XYZ, width: number, depth: number, k: number, xs: number[], values: number[], lo: number, hi: number}
export type Grid = {id: string, at: XYZ, size: number, k: number, n: number, lo: number, hi: number, values: number[]}
export type Zone = {id: string, title: string, at: XYZ, step: string}
export type Scene = {
  blocks: Block[], paths: Path[], fences: Map<string, Fence>, grids: Map<string, Grid>, zones: Zone[],
  routes: {pts: XYZ[], label: string, at: number}[],
  table: ReturnType<typeof regionTable>, regions: number | null, fwd: ReturnType<typeof shallow>,
  patterns: ReturnType<typeof patterns2>, regions2: number | null, xorAcc: number,
  chordNow: ReturnType<typeof chord>, chordErr: number, bp: ReturnType<typeof backprop>,
  saw: number, folds: number
}

function heightOf(k: number) {return (_: number, v: number) => {const h = v * k; return Math.abs(h) < .05 ? (h < 0 ? -.05 : .05) : h}}

export function build(s: State, night = false): Scene {
  const teal = night ? TEAL_NIGHT : TEAL
  const a = actOf(s), A = ACT_NAME[a]
  const blocks: Block[] = [], paths: Path[] = []
  const fences = new Map<string, Fence>(), grids = new Map<string, Grid>()
  const rest = (id: string, label: string, at: XYZ, size: [number, number], thickness: number, detail: string, source = ''): Block =>
    ({id, label, color: teal, quantity: 'rest', at, size, cols: 1, values: [0], thickness, source, priority: -1,
      detail: () => ({name: label, value: '', how: detail})})
  function fence(f: Fence & {label: string, max: number, source: string, detail: (i: number) => {name: string, value: string, how: string, inputs?: {id: string, index: number}[]}, quantity?: Block['quantity'], tint?: Block['tint'], priority?: number}) {
    fences.set(f.id, f)
    blocks.push({id: f.id, label: f.label, color: teal, quantity: f.quantity ?? 'signed', max: f.max, at: f.at, size: [f.width, f.depth],
      cols: f.values.length, values: f.values, height: heightOf(f.k), gap: f.values.length > 60 ? .05 : .14, source: f.source,
      detail: f.detail, tint: f.tint, priority: f.priority})
  }

  // ================================================================ 2 · the landmark: UDL Fig. 3.3 as four storeys
  const P = LM0.plates, Z = LM0.lanes, cx = LM0.x0 + 8
  const rows = XS.map(x => shallow(x, a, s.theta, s.phi))
  P.forEach((y, i) => blocks.push(rest('L-plate' + i, ['Input x', 'Storey 1 · pre-activations', 'Storey 2 · activations (hidden units)', 'Storey 3 · weighted', 'Roof · output y'][i],
    [cx - 1.25, y - .16, 0], [20.6, i === 4 ? 8.6 : 10.6], .3, ['The input axis: x from 0 to 2 in 41 samples.', 'Three linear functions of x, one per hidden unit (slide 14).', 'Each line passed through the activation function (slide 15).', 'Each hidden unit times its output weight ϕ (slide 16).', 'The sum plus the offset ϕ₀: the network’s output (slide 17).'][i], 'Slides 13–18 · UDL Fig. 3.3')))
  blocks.push({id: 'L-x', label: 'Input x', color: teal, quantity: 'rest', at: [cx, 0, 0], size: [LM0.width, 1.6], cols: 41, values: XS,
    height: (_, x) => .18 + .55 * x, gap: .14, source: 'Slide 10',
    detail: i => ({name: 'x', value: num(XS[i]), how: 'One of 41 inputs between 0 and 2. Hover a bar above it to see how this x flows up the building.'})})
  fences.set('L-x', {id: 'L-x', chip: 'x', at: [cx, 0, 0], width: LM0.width, depth: 1.6, k: .55, xs: XS, values: XS.map(x => .33 + x), lo: 0, hi: 2})
  for (let d = 0; d < 3; d++) {
    const t = s.theta[d], D1 = sub(d + 1)
    fence({id: 'L-z' + d, label: 'Pre-activation θ' + D1 + '₀ + θ' + D1 + '₁x', chip: 'θ' + D1 + '₀+θ' + D1 + '₁x', at: [cx, P[1] + LM0.base, Z[d]], width: LM0.width, depth: 1.15, k: LM0.k,
      xs: XS, values: rows.map(r => r.z[d]), lo: 0, hi: 2, max: 1.5, source: 'Slide 14 · UDL Fig. 3.3a–c',
      detail: i => ({name: 'θ' + D1 + '₀ + θ' + D1 + '₁ x at x = ' + num(XS[i]), value: f3(rows[i].z[d]),
        how: num(t[0]) + ' + ' + num(t[1]) + ' × ' + num(XS[i]) + ' = ' + f3(rows[i].z[d]) + '. A pre-activation: the value going into hidden unit ' + (d + 1) + ' before the activation function.',
        inputs: [{id: 'L-x', index: i}]})})
    fence({id: 'L-h' + d, label: 'Activation h' + D1, chip: 'h' + D1, at: [cx, P[2] + LM0.base, Z[d]], width: LM0.width, depth: 1.15, k: LM0.k,
      xs: XS, values: rows.map(r => r.h[d]), lo: 0, hi: 2, max: 1.5, source: 'Slide 15 · UDL Eq. 3.3',
      detail: i => ({name: 'h' + D1 + ' = a[θ' + D1 + '₀ + θ' + D1 + '₁x] at x = ' + num(XS[i]), value: f3(rows[i].h[d]),
        how: A + '(' + f3(rows[i].z[d]) + ') = ' + f3(rows[i].h[d]) + '. An activation: the hidden unit’s value after the activation function' + (a === 'relu' ? (rows[i].z[d] > 0 ? ' (active: passes the input).' : ' (inactive: clipped to zero).') : '.'),
        inputs: [{id: 'L-z' + d, index: i}]})})
    fence({id: 'L-w' + d, label: 'Weighted ϕ' + D1 + 'h' + D1, chip: 'ϕ' + D1 + 'h' + D1, at: [cx, P[3] + LM0.base, Z[d]], width: LM0.width, depth: 1.15, k: LM0.k,
      xs: XS, values: rows.map(r => r.w[d]), lo: 0, hi: 2, max: 1.5, source: 'Slide 16 · UDL Fig. 3.3g–i',
      detail: i => ({name: 'ϕ' + D1 + 'h' + D1 + ' at x = ' + num(XS[i]), value: f3(rows[i].w[d]),
        how: num(s.phi[d + 1]) + ' × ' + f3(rows[i].h[d]) + ' = ' + f3(rows[i].w[d]) + '. Hidden unit ' + (d + 1) + ' scaled by its output weight.',
        inputs: [{id: 'L-h' + d, index: i}]})})
  }
  fence({id: 'L-y', label: 'Output y = ϕ₀ + Σ ϕd hd', chip: 'y', at: [cx, P[4] + 1.2, -.6], width: LM0.width, depth: 2.4, k: LM0.k,
    xs: XS, values: rows.map(r => r.y), lo: 0, hi: 2, max: 1.5, source: 'Slides 17–18 · UDL Fig. 3.3j', priority: 3,
    detail: i => ({name: 'y at x = ' + num(XS[i]), value: f3(rows[i].y),
      how: num(s.phi[0]) + ' + (' + rows[i].w.map(v => f3(v)).join(') + (') + ') = ' + f3(rows[i].y) + '. Offset ϕ₀ plus the three weighted hidden units.',
      inputs: [0, 1, 2].map(d => ({id: 'L-w' + d, index: i}))})})
  // Activation pattern strip on the roof: which hidden units are active at each x (slide 19).
  const mask = [0, 1, 2].flatMap(d => rows.map(r => r.z[d] > 0 ? 1 : 0))
  blocks.push({id: 'L-mask', label: 'Activation pattern', color: teal, quantity: 'custom', at: [cx, P[4] + .02, 2.75], size: [LM0.width, 2.1], cols: 41,
    values: mask.map(() => 1), tint: i => mask[i] ? teal : (night ? '#262A30' : '#FFFFFF'), height: i => mask[i] ? .32 : .06, gap: .16,
    source: 'Slide 19 · UDL §3.1.1',
    detail: i => {const d = Math.floor(i / 41), j = i % 41; return {name: 'unit ' + (d + 1) + ' at x = ' + num(XS[j]), value: mask[i] ? 'active' : 'inactive',
      how: 'Pre-activation ' + f3(rows[j].z[d]) + (mask[i] ? ' > 0: the unit passes its input.' : ' ≤ 0: a ReLU would clip it to zero.') + ' Row ' + (d + 1) + ' of the strip; teal means active.',
      inputs: [{id: 'L-z' + d, index: j}]}}})
  // The network drawn as a graph up the left side: x → h_d → y (Fig. 3.4b, turned upright).
  const sp = LM0.spine
  const node = (id: string, label: string, at: XYZ, r: number, how: string, value = '') => blocks.push({id, label, color: teal, quantity: 'rest', shape: 'sphere',
    at, size: [2 * r, 2 * r], thickness: 2 * r, cols: 1, values: [0], priority: 2, source: 'Slides 20–21 · UDL Fig. 3.4',
    detail: () => ({name: label, value, how})})
  const here = rows[s.xi]
  node('L-nx', 'Input node x', [sp, 1, 0], .62, 'The input. Its value feeds every hidden unit through a slope θd1 (and a bias θd0 from a hidden constant 1).', num(XS[s.xi]))
  for (let d = 0; d < 3; d++) node('L-nh' + d, 'Hidden unit h' + sub(d + 1), [sp, P[2] + LM0.base, Z[d]], .62,
    'h' + sub(d + 1) + ' = a[θ' + sub(d + 1) + '₀ + θ' + sub(d + 1) + '₁x]. A hidden unit, also called a neuron.', f3(here.h[d]))
  node('L-ny', 'Output node y', [sp, P[4] + 1.2, 0], .7, 'y = ϕ₀ + ϕ₁h₁ + ϕ₂h₂ + ϕ₃h₃.', f3(here.y))
  for (let d = 0; d < 3; d++) {
    const D1 = sub(d + 1)
    paths.push({id: 'L-in' + d, from: {id: 'L-nx'}, to: {id: 'L-nh' + d}, via: [[sp, P[1] + LM0.base, Z[d]]], strength: Math.min(1, .25 + Math.abs(s.theta[d][1]) / 1.4),
      label: 'θ' + D1 + '₁', source: 'Slide 20', detail: () => ({name: 'θ' + D1 + '₁ (and bias θ' + D1 + '₀)', value: num(s.theta[d][1]) + ' (' + num(s.theta[d][0]) + ')',
        how: 'Each parameter multiplies its source and adds to its target: θ' + D1 + '₁ multiplies x, θ' + D1 + '₀ multiplies a constant 1, both add into the pre-activation of h' + D1 + '.'})})
    paths.push({id: 'L-out' + d, from: {id: 'L-nh' + d}, to: {id: 'L-ny'}, via: [[sp, P[3] + LM0.base, Z[d]]], strength: Math.min(1, .25 + Math.abs(s.phi[d + 1]) / 1.4),
      label: 'ϕ' + D1, source: 'Slide 20', detail: () => ({name: 'ϕ' + D1, value: num(s.phi[d + 1]),
        how: 'Multiplies h' + D1 + ' and adds the result to y. The offset ϕ₀ = ' + num(s.phi[0]) + ' comes from a constant 1.'})})
  }
  const piecewise = a === 'relu' || a === 'leaky' || a === 'none'
  const table = regionTable(s.theta, s.phi, a, 0, 2)
  const regions = piecewise ? regions1d(x => shallow(x, a, s.theta, s.phi).y, 0, 2, 8001) : null

    // scale the landmark about the origin
  const sc = (p: XYZ): XYZ => [p[0] * LS, p[1] * LS, p[2] * LS]
  for (const blk of blocks) {
    if (!blk.id.startsWith('L-')) continue
    blk.at = sc(blk.at); blk.size = [blk.size[0] * LS, blk.size[1] * LS]
    if (blk.thickness !== undefined) blk.thickness *= LS
    const h = blk.height; if (h) blk.height = (i, v) => h(i, v) * LS
  }
  for (const f of fences.values()) if (f.id.startsWith('L-')) {f.at = sc(f.at); f.width *= LS; f.depth *= LS; f.k *= LS}
  for (const pth of paths) if (pth.via) pth.via = pth.via.map(sc)

  // ================================================================ 1 · activation functions bench (slides 5–9, UDL Fig. 3.13)
  const zz = D.acts.z as number[]
  const order: Act[] = ['none', 'square', 'sigmoid', 'tanh', 'relu', 'leaky', 'step']
  const zx = ZONE.act.x, zz0 = ZONE.act.z
  blocks.push(rest('A-plinth0', 'Activation bench', [zx, .15, zz0 - 4.2], [31.4, 3.4], .3, 'Four activation functions on z from −2 to 2: no activation, a polynomial, sigmoid, tanh.', 'Slides 5–7'))
  blocks.push(rest('A-plinth1', 'Activation bench', [zx, .15, zz0 + 4.2], [24.2, 3.4], .3, 'ReLU and two variants from the reading.', 'Slides 8–9 · UDL ch. 3 notes'))
  const zsmall = zz.filter((_, i) => i >= 10 && i <= 30)  // z in [−2, 2], 21 samples
  order.forEach((name, j) => {
    const row = j < 4 ? 0 : 1, col = row ? j - 4 : j
    const x = zx + (row ? (col - 1) * 7.6 : (col - 1.5) * 7.6), z = zz0 + (row ? 4.2 : -4.2)
    const vals = zsmall.map(v => act(name, v))
    const src = name === 'leaky' || name === 'step' ? 'UDL ch. 3 notes · Fig. 3.13, P3.8' : name === 'none' || name === 'square' ? 'Slide 5 · UDL P3.1' : name === 'relu' ? 'Slide 8 · UDL Eq. 3.2' : 'Slides 6–7'
    fence({id: 'A-' + name, label: ACT_NAME[name], chip: ACT_NAME[name].replace(/ \(.*\)/, ''), at: [x, 2.45, z], width: 6.6, depth: 1.5, k: 1,
      xs: zsmall, values: vals, lo: -2, hi: 2, max: 2, source: src, priority: name === a ? 4 : 1,
      detail: i => ({name: ACT_NAME[name] + ' at z = ' + num(zsmall[i]), value: f3(vals[i]),
        how: ({none: 'a[z] = z: no bend, so the whole network stays linear.', square: 'a[z] = z²: a polynomial; the network stays a polynomial of fixed degree.',
          sigmoid: 'σ(z) = 1 / (1 + e^−z), output in (0, 1).', tanh: 'tanh z = (e^z − e^−z)/(e^z + e^−z), output in (−1, 1).',
          relu: 'ReLU(z) = max(0, z).', leaky: 'z if z > 0, else 0.1 z (Maas et al.).', step: 'Heaviside: 1 if z ≥ 0 else 0, the perceptron’s threshold.'} as Record<Act, string>)[name]})})
  })

  // ================================================================ 3 · more inputs, more outputs (slides 22–24, UDL §3.3)
  const ix = ZONE.inp.x, iz = ZONE.inp.z
  // two outputs sharing four joints (Fig. 3.6)
  const t4 = D.two_out.theta as number[][], p4 = D.two_out.phi as number[][]
  blocks.push(rest('I-oplate', 'Two outputs', [ix - 11.5, .15, iz - 6.2], [14.6, 6.6], .3, '1 input, 4 hidden units, 2 outputs (slide 22).', 'Slide 22 · UDL Fig. 3.6'))
  for (let o = 0; o < 2; o++) {
    const vals = XS.map(x => p4[o][0] + t4.reduce((acc, r, d) => acc + p4[o][d + 1] * Math.max(0, r[0] + r[1] * x), 0))
    fence({id: 'I-o' + o, label: 'Output y' + sub(o + 1), chip: 'y' + sub(o + 1), at: [ix - 11.5, 1.75, iz - 7.7 + o * 3], width: 12.3, depth: 1.2, k: 1.2,
      xs: XS, values: vals, lo: 0, hi: 2, max: 1.5, source: 'Slide 22 · UDL Eq. 3.7–3.8, Fig. 3.6',
      detail: i => ({name: 'y' + sub(o + 1) + ' at x = ' + num(XS[i]), value: f3(vals[i]),
        how: 'ϕ' + sub(o + 1) + '₀ + Σ ϕ' + sub(o + 1) + 'd hd with this output’s own weights (' + p4[o].map(num).join(', ') + '). Both outputs use the same four hidden units, so their joints sit at the same x.'})})
  }
  // two inputs: hidden planes and the faceted surface (Fig. 3.7–3.8), or the trained XOR network
  const T2 = s.theta2, P2 = s.phi2, g = D.plane.grid as number[], G = g.length
  const units = T2.length
  blocks.push(rest('I-hplate', 'Hidden units of the two-input network', [ix + 2.5, .15, iz - 7.2], [26, 8.4], .3, 'Each hidden unit is a plane in (x₁, x₂), clipped at zero.', 'Slide 23 · UDL Fig. 3.8d–f'))
  for (let d = 0; d < 3; d++) {
    const on = d < units, t = T2[Math.min(d, units - 1)]
    const vals = g.flatMap(x2 => g.map(x1 => on ? act(a, t[0] + t[1] * x1 + t[2] * x2) : 0))
    const id = 'I-h' + d, at: XYZ = [ix - 5.5 + d * 8, .32, iz - 7.2]
    grids.set(id, {id, at, size: 6.6, k: 1.1, n: G, lo: g[0], hi: g[G - 1], values: vals})
    blocks.push({id, label: 'Hidden unit h' + sub(d + 1) + '(x₁, x₂)', color: teal, quantity: 'signed', max: 2.6, at, size: [6.6, 6.6], cols: G, values: vals,
      height: (_, v) => on ? Math.max(.04, Math.abs(v) * 1.1) * Math.sign(v || 1) : .03, gap: .1, source: 'Slide 23 · UDL Fig. 3.8d–f',
      detail: i => {const x1 = g[i % G], x2 = g[Math.floor(i / G)]; return on ? {name: 'h' + sub(d + 1) + ' at (' + num(x1) + ', ' + num(x2) + ')', value: f3(vals[i]),
        how: A + '(' + num(t[0]) + ' + ' + num(t[1]) + '·' + num(x1) + ' + ' + num(t[2]) + '·' + num(x2) + ') = ' + f3(vals[i]) + '. Its input is an oriented plane; the activation clips it.'} :
        {name: 'h₃', value: 'unused', how: 'The XOR network has only two hidden units.'}}})
  }
  const surf = g.flatMap(x2 => g.map(x1 => shallow2(x1, x2, a, T2, P2).y))
  const sat: XYZ = [ix + 2.5, 1.65, iz + 6.4]
  blocks.push(rest('I-splate', 'Output surface', [ix + 2.5, .15, iz + 6.4], [13.2, 13.2], .3, 'y(x₁, x₂) for every point of the square.', 'Slide 23 · UDL Fig. 3.8j'))
  grids.set('I-y', {id: 'I-y', at: sat, size: 12, k: 1.5, n: G, lo: g[0], hi: g[G - 1], values: surf})
  blocks.push({id: 'I-y', label: 'Output y(x₁, x₂)', color: teal, quantity: 'signed', max: 1.5, at: sat, size: [12, 12], cols: G, values: surf,
    height: heightOf(1.5), gap: .08, priority: 3, source: s.preset ? 'XOR · trained here · UDL ch. 3 notes (history)' : 'Slide 23 · UDL Fig. 3.8j',
    detail: i => {const x1 = g[i % G], x2 = g[Math.floor(i / G)], r = shallow2(x1, x2, a, T2, P2); return {name: 'y at (' + num(x1) + ', ' + num(x2) + ')', value: f3(r.y),
      how: num(P2[0]) + ' + ' + r.h.map((h, d) => num(P2[d + 1]) + '·' + f3(h)).join(' + ') + ' = ' + f3(r.y) + '. Pattern ' + r.z.map(z => z > 0 ? 1 : 0).join('') + (s.preset ? (r.y > .5 ? ' · classed 1 (y > 0.5)' : ' · classed 0') : ''),
      inputs: r.h.map((_, d) => ({id: 'I-h' + d, index: i}))}}})
  const patterns = patterns2(T2, g[0], g[G - 1], 161)
  const regions2 = a === 'relu' || a === 'leaky' ? patterns.length : a === 'none' ? 1 : null
  const pts = D.xor.points as number[][], tg = D.xor.target as number[]
  const xorAcc = pts.filter((p, i) => (shallow2(p[0], p[1], a, T2, P2).y > .5) === (tg[i] > .5)).length / pts.length

  // ================================================================ 4 · universal approximation (slides 26–30, UDL §3.2)
  const ux = ZONE.ua.x, uz = ZONE.ua.z, XU = D.ua.x as number[]
  const chordNow = chord(s.D)
  const fit = XU.map(x => shallow(x, 'relu', chordNow.theta, chordNow.phi).y)
  const chordErr = maxError(x => shallow(x, 'relu', chordNow.theta, chordNow.phi).y)
  blocks.push(rest('U-plate', 'Function fitting table', [ux - 2, .15, uz + 3.2], [22, 10.4], .3, 'The same target function, fitted two ways: by construction and by gradient descent.', 'Slides 27–30'))
  fence({id: 'U-fit', label: 'Shallow net, ' + s.D + ' units (construction)', chip: s.D + ' units', at: [ux - 2, 1.95, uz + 6], width: 18, depth: 1.5, k: 1.8,
    xs: XU, values: fit, lo: 0, hi: 2, max: 1.2, source: 'Slides 27–28 · UDL §3.2, Fig. 3.5', priority: 3,
    detail: i => ({name: 'f̂(' + num(XU[i]) + ') with D = ' + s.D, value: f3(fit[i]),
      how: 'Target ' + f3(target(XU[i])) + ', error ' + f3(fit[i] - target(XU[i])) + '. Each of the ' + s.D + ' units adds a ReLU ramp at a knot; their sum joins the target’s values at ' + (s.D + 1) + ' knots with straight chords.'})})
  const run = D.gd.runs[s.run]
  const gdv = XU.map(x => shallow(x, 'relu', run.theta, run.phi).y)
  fence({id: 'U-gd', label: 'Shallow net, 10 units (gradient descent, run ' + (s.run + 1) + ')', chip: 'GD run ' + (s.run + 1), at: [ux - 2, 1.95, uz + 1.2], width: 18, depth: 1.5, k: 1.8,
    xs: XU, values: gdv, lo: 0, hi: 2, max: 1.2, source: 'Slide 30 · trained here',
    detail: i => ({name: 'trained f̂(' + num(XU[i]) + ')', value: f3(gdv[i]), how: 'Ten ReLU units after 20,000 full-batch gradient-descent steps (learning rate 0.02) from random start ' + (s.run + 1) + ' of 20. Target ' + f3(target(XU[i])) + '. Final mean squared error ' + run.loss.toFixed(5) + '.'})})
  const err = D.ua.err as number[]
  const errH = err.map(e => Math.max(.05, (Math.log10(e) + 2.6) * 1.25))
  blocks.push(rest('U-cplate', 'Charts', [ux - 1, .15, uz - 5.5], [26, 4.6], .3, 'Error against width, and the twenty training runs.', 'Slides 28–30'))
  blocks.push({id: 'U-err', label: 'Largest error vs number of units (log scale)', color: teal, quantity: 'custom', at: [ux - 6.5, .32, uz - 5.5], size: [13, 1.6], cols: 40,
    values: err.map(() => 1), tint: i => i + 1 === s.D ? teal : (night ? '#3A3F46' : '#FFFFFF'), height: i => errH[i], gap: .2, source: 'Slide 28 · UDL Fig. 3.5 · computed here', priority: 2,
    detail: i => ({name: 'D = ' + (i + 1) + ' units', value: 'max error ' + err[i].toFixed(4), how: 'Largest gap between the chord network and the target on [0, 2]. Bar height is on a log scale: each tick down is ten times smaller.'})})
  const runs = D.gd.runs as {loss: number, dead: number}[]
  const runH = runs.map(r => Math.max(.05, r.loss * 160))
  blocks.push({id: 'U-runs', label: 'Final loss of 20 gradient-descent runs', color: teal, quantity: 'custom', at: [ux + 7.6, .32, uz - 5.5], size: [9, 1.6], cols: 20,
    values: runs.map(() => 1), tint: i => i === s.run ? teal : (night ? '#3A3F46' : '#FFFFFF'), height: i => runH[i], gap: .22, source: 'Slide 30 · trained here', priority: 2,
    detail: i => ({name: 'run ' + (i + 1), value: 'loss ' + runs[i].loss.toFixed(5), how: runs[i].dead + ' of 10 units ended dead (inactive at every training x). The construction with 10 units reaches ' + D.gd.chord_loss.toFixed(5) + '.'})})

  // ================================================================ 5 · going deep (UDL ch. 4)
  const dx = ZONE.deep.x, dz = ZONE.deep.z, XD = D.deep.x as number[]
  const TA = D.deep.TA as Theta, PA = D.deep.PA as Phi, TB = D.deep.TB as Theta, PB = D.deep.PB as Phi
  const Q = [0, 4.5, 9]
  const y1 = XD.map(x => net1(x, TA, PA, a).y), y2 = y1.map(v => net1(v, TB, PB, a).y)
  Q.forEach((y, i) => blocks.push(rest('D-plate' + i, ['Layer 1 · three hidden units', 'First network’s output y', 'Second network’s output y′'][i], [dx, y - .16, dz], [16.4, i ? 3.6 : 8.6], .3,
    ['Three ReLU ramps of x in [−1, 1].', 'y = ϕ₀ + Σϕd hd: three alternating pieces that fold [−1, 1] onto itself three times.', 'y′ = second network applied to y: its three pieces repeated in every fold.'][i], 'UDL §4.1 · Fig. 4.1')))
  for (let d = 0; d < 3; d++) {
    const vals = XD.map(x => act(a, TA[d][0] + TA[d][1] * x))
    fence({id: 'D-h' + d, label: 'Layer 1 unit h' + sub(d + 1), chip: 'h' + sub(d + 1), at: [dx, .3, dz - 2.6 + d * 2.6], width: 14.5, depth: 1.1, k: 1.3,
      xs: XD, values: vals, lo: -1, hi: 1, max: 2, source: 'UDL Eq. 4.1',
      detail: i => ({name: 'h' + sub(d + 1) + ' at x = ' + num(XD[i]), value: f3(vals[i]), how: A + '(' + num(TA[d][0]) + ' + ' + num(TA[d][1]) + '·x).'})})
  }
  fence({id: 'D-y1', label: 'First network y (folds x)', chip: 'y', at: [dx, Q[1] + 1.45, dz], width: 14.5, depth: 1.6, k: 1.3,
    xs: XD, values: y1, lo: -1, hi: 1, max: 1.5, source: 'UDL Fig. 4.1b', priority: 2,
    detail: i => ({name: 'y at x = ' + num(XD[i]), value: f3(y1[i]), how: 'y = ' + PA.map(num).join(', ') + ' applied to (1, h₁, h₂, h₃). Three ranges of x map onto the same range of y.'})})
  fence({id: 'D-y2', label: 'Composed y′ = f₂[f₁[x]]', chip: 'y′', at: [dx, Q[2] + .55, dz], width: 14.5, depth: 1.6, k: 1.3,
    xs: XD, values: y2, lo: -1, hi: 1, max: 1.5, source: 'UDL Fig. 4.1d', priority: 3,
    detail: i => ({name: 'y′ at x = ' + num(XD[i]), value: f3(y2[i]), how: 'The second network applied to y = ' + f3(y1[i]) + '. Its three pieces appear once per fold, flipped where y runs downhill.', inputs: [{id: 'D-y1', index: i}]})})
  // the second network on its own, as a function of y (Fig. 4.1c)
  const YB = XD
  const f2v = YB.map(v => net1(v, TB, PB, a).y)
  blocks.push(rest('D-f2plate', 'Second network', [dx + 13.6, .15, dz + .6], [9.6, 3.2], .3, 'y′ as a function of y alone.', 'UDL Fig. 4.1c'))
  fence({id: 'D-f2', label: 'Second network y′ = f₂[y]', chip: 'f₂[y]', at: [dx + 13.6, 1.25, dz + .6], width: 8.4, depth: 1.4, k: 1.3,
    xs: YB, values: f2v, lo: -1, hi: 1, max: 1.5, source: 'UDL Fig. 4.1c',
    detail: i => ({name: 'f₂ at y = ' + num(YB[i]), value: f3(f2v[i]), how: 'ϕ′ = (' + PB.map(num).join(', ') + '), joints at y = ' + TB.map(r => num(-r[0] / r[1])).join(', ') + '.'})})
  // matrix notation (Eq. 4.11–4.15): the composition written as a two-layer network
  const cw = composeWeights(TA, PA, TB)
  const mats: [string, string, number[], number, XYZ][] = [
    ['D-W0', 'Ω₀ (3×1)', TA.map(r => r[1]), 1, [dx - 4.6, .3, dz + 7.4]], ['D-b0', 'β₀ (3)', TA.map(r => r[0]), 1, [dx - 3.4, .3, dz + 7.4]],
    ['D-W1', 'Ω₁ = Ψ (3×3, rank 1)', cw.Psi.flat(), 3, [dx - .6, .3, dz + 7.4]], ['D-b1', 'β₁ = ψ₀ (3)', cw.psi0, 1, [dx + 2.2, .3, dz + 7.4]],
    ['D-W2', 'Ω₂ (1×3)', PB.slice(1), 3, [dx + 5.0, .3, dz + 6.6]], ['D-b2', 'β₂ (1)', [PB[0]], 1, [dx + 7.2, .3, dz + 6.6]]]
  blocks.push(rest('D-mplate', 'Matrix notation', [dx + 1.2, .15, dz + 7.4], [15, 4.2], .3, 'The composition written as one network with two hidden layers.', 'UDL §4.4'))
  for (const [id, label, vals, cols, at] of mats) {
    const rowsN = Math.ceil(vals.length / cols)
    blocks.push({id, label, color: teal, quantity: 'signed', max: 14, at, size: [cols * .95, rowsN * .95], cols, values: vals, thickness: .25, gap: .12, source: 'UDL Eq. 4.5–4.6, 4.15',
      caption: (_, v) => num(v), detail: i => ({name: label + ' entry ' + (i + 1), value: num(vals[i]),
        how: id === 'D-W1' ? 'Ψ = θ′₁ ⊗ ϕ: every row is a multiple of (' + PA.slice(1).map(num).join(', ') + '), so the composition is a two-layer network whose 3×3 weights are tied. A general deep network frees all nine.' :
          'Weights Ω multiply the previous layer; biases β have the size of the layer they feed.'})})
  }
  // regions per parameter: the sawtooth of P4.8 composed K times
  const XSAW = Array.from({length: 257}, (_, i) => i / 256)
  const saw = XSAW.map(x => sawK(x, s.K))
  blocks.push(rest('D-splate', 'Sawtooth', [dx - 1, .15, dz - 8.4], [17.6, 3.2], .3, 'UDL Problem 4.8: one network that oscillates 0-1-0-1-0, composed with itself.', 'UDL P4.8'))
  fence({id: 'D-saw', label: s.K === 1 ? 'Sawtooth network (P4.8)' : s.K + ' sawtooth networks chained', chip: 'K = ' + s.K, at: [dx - 1, .3, dz - 8.4], width: 16, depth: 1.6, k: 2.2,
    xs: XSAW, values: saw, lo: 0, hi: 1, max: 1, source: 'UDL P4.8 · counted here',
    detail: i => ({name: 'x = ' + num(XSAW[i]), value: f3(saw[i]), how: 'Three units, output weights (4, −12, 9, −6): four pieces. Composed ' + s.K + '×: ' + (4 ** s.K) + ' pieces, counted on a 200,001-point grid.'})})
  const bars = [[286, 96], [286, 60466176], [471, 157], [471, 161051]]
  blocks.push({id: 'D-count', label: 'Maximum linear regions (log scale)', color: teal, quantity: 'custom', at: [dx + 13.6, .32, dz - 8.4], size: [6.8, 1.6], cols: 4,
    values: bars.map(() => 1), tint: i => i % 2 ? teal : (night ? '#3A3F46' : '#FFFFFF'), height: i => Math.log10(bars[i][1]) * .75, gap: .25, source: 'UDL §4.5.2 · P4.11 · Fig. 4.7a',
    detail: i => ({name: [`shallow, 95 units`, `deep, 10 layers × 5 units`, `shallow, 156 units`, `deep, 5 layers × 10 units`][i], value: bars[i][1].toLocaleString('en-US') + ' regions',
      how: bars[i][0] + ' parameters. ' + (i % 2 ? 'Deep: (D + 1)^K regions from 3D + 1 + (K − 1)D(D + 1) parameters.' : 'Shallow: D + 1 regions from 3D + 1 parameters.')})})

  // ================================================================ the wings are drawn at WS of their own size, about each zone's origin,
  // so the landmark is the largest and tallest object on the table
  const origin: Record<string, {x: number, z: number}> = {A: ZONE.act, I: ZONE.inp, U: ZONE.ua, D: ZONE.deep}
  const wing = (k: string, p: XYZ): XYZ => {const o = origin[k]; return [o.x + (p[0] - o.x) * WS, p[1] * WS, o.z + (p[2] - o.z) * WS]}
  for (const blk of blocks) {
    const k = blk.id[0]
    if (!origin[k] || blk.id[1] !== '-') continue
    blk.at = wing(k, blk.at); blk.size = [blk.size[0] * WS, blk.size[1] * WS]
    if (blk.thickness !== undefined) blk.thickness *= WS
    const h = blk.height; if (h) blk.height = (i, v) => h(i, v) * WS
  }
  for (const f of fences.values()) if (origin[f.id[0]] && f.id[1] === '-') {f.at = wing(f.id[0], f.at); f.width *= WS; f.depth *= WS; f.k *= WS}
  for (const g of grids.values()) if (origin[g.id[0]] && g.id[1] === '-') {g.at = wing(g.id[0], g.at); g.size *= WS; g.k *= WS}

  // ================================================================ zones and routes: every route leaves the landmark
  const right = LM.x0 + LM.width, back = -6 * LS
  const zones: Zone[] = [
    {id: 'zone-act', title: 'Activation functions', at: wing('A', [zx + 5, 0, zz0 + 9.2]), step: 'Why bend at all?'},
    {id: 'zone-net', title: 'The shallow network', at: [(cx - 1) * LS, 0, 8.6 * LS], step: 'Three lines'},
    {id: 'zone-inp', title: 'Inputs and outputs', at: wing('I', [ix - 7, 0, iz + 15]), step: 'Two outputs share joints'},
    {id: 'zone-ua', title: 'Universal approximation', at: wing('U', [ux, 0, uz + 10.5]), step: 'One unit, one more piece'},
    {id: 'zone-deep', title: 'Going deep', at: wing('D', [dx, 0, dz + 11.5]), step: 'Feed one network into another'}]
  const routes = [
    {pts: [[LM.spine - 2, .1, 3], wing('A', [zx + 15.5, .1, zz0 + 3])] as XYZ[], label: 'bend every unit', at: 0},
    {pts: [[right + 2, .1, 4], wing('I', [ix - 18, .1, iz + 2])] as XYZ[], label: 'more inputs', at: 0},
    {pts: [[right + 6, .1, back], wing('U', [ux - 15, .1, uz + 2])] as XYZ[], label: 'more units', at: 0},
    {pts: [[LM.spine - 5, .1, back], wing('D', [dx + 17, .1, dz + 2])] as XYZ[], label: 'more layers', at: 0}]

  const bp = backprop(XS[s.bxi], s.bt, a, s.theta, s.phi)
  return {blocks, paths, fences, grids, zones, routes, table, regions, fwd: rows[s.xi], patterns, regions2, xorAcc,
    chordNow, chordErr, bp, saw: 4 ** s.K, folds: 3}
}
export const usedActs = ACTS
export {shallow, shallow2, net1, target}
void UDL3; void UDL4
