import type {Block, Path, Ref, XYZ} from '../../../engine/types.ts'
import {signedColor} from '../../../engine/appearance.ts'
import {makeMDP, preset, sweeps, sweepsToTheta, policyIteration, truncated, solve, qAll, argmaxes, greedy, oneHot, uniform,
  gambler, fmt, ACT, cellName, type GridSpec, type MDP, type Policy, type Run, type PIStep} from './model.ts'
import jackData from '../data/jack.json'

export const AMBER = '#B5731C', VERMILION = '#E2452B'
export type State = {
  preset: number, gamma: number, slip: number, rStep: number,
  sel: number, evalPol: number, op: number, order: number, K: number, c: number,
  phase: number, pi0: number, warm: number, m: number, a: number, b: number, ph: number, jack: number, bk: number
}
export const THETA = 1e-3
/** Cells the sweep checker found wrong, and the storey (sweep number) they belong to. */
export const CHECK = {k: -1, wrong: [] as number[]}
export const TRUNC = [1, 2, 3, 5, 10, 0]   // evaluation sweeps between improvements; 0 = until Δ < θ (policy iteration)
export const EVAL_POLICIES = ['Random (¼ each way)', 'Greedy on v*', 'Always west', 'Your arrows']
export const PI_STARTS = ['Always west', 'Always north', 'Your arrows']

/** The gridworld actually standing on the table: a preset plus the student's edits. */
export const G: {kinds: GridSpec['kinds'], exitR: number[], H: number, W: number, name: string, source: string, yours: number[]} = (() => {
  const p = preset(0)
  return {kinds: p.kinds.slice(), exitR: p.exitR.slice(), H: p.H, W: p.W, name: p.name, source: p.source, yours: p.kinds.map(k => k === '.' ? 3 : -1)}
})()
export function loadPreset(i: number, s: State) {
  const p = preset(i)
  Object.assign(G, {kinds: p.kinds.slice(), exitR: p.exitR.slice(), H: p.H, W: p.W, name: p.name, source: p.source, yours: p.kinds.map(k => k === '.' ? 3 : -1)})
  Object.assign(s, {preset: i, gamma: p.gamma, slip: p.slip, rStep: p.rStep, sel: defaultSel(), K: 0, c: 0, phase: 0})
}
export function defaultSel() {
  const live = G.kinds.flatMap((k, i) => k === '.' ? [i] : [])
  // The cell west of the top-right exit in the harbour; otherwise a middle cell.
  return G.name.startsWith('Harbour') ? 10 : live[Math.floor(live.length / 2)]
}
export function specOf(s: State): GridSpec {
  return {name: G.name, source: G.source, H: G.H, W: G.W, kinds: G.kinds, exitR: G.exitR, gamma: s.gamma, slip: s.slip, rStep: s.rStep}
}
export function initial(): State {
  return {preset: 0, gamma: .9, slip: .2, rStep: 0, sel: 10, evalPol: 0, op: 0, order: 0, K: 3, c: 0,
    phase: 11, pi0: 0, warm: 1, m: 5, a: 30, b: -30, ph: .4, jack: 4, bk: 0}
}

export type Note = {id: string, at: XYZ, text: string, kind: 'value' | 'tag' | 'title' | 'axis' | 'glyph', color?: string, priority?: number, overview?: boolean, dy?: number}
export type Arrow = {id: string, index: number, at: XYZ, dirs: number[], len: number, changed?: boolean[], faint?: boolean}
export type Zone = {id: string, title: string, at: XYZ, step: string}
export type Scene = ReturnType<typeof build>

export const ZONE = {
  mdp: [-11, 0, 14] as XYZ, backup: [0, 0, 0] as XYZ, vi: [-15, 0, -2] as XYZ, funnel: [-31.5, 0, -2] as XYZ,
  pi: [19, 0, -2] as XYZ, gpi: [34, 0, -1] as XYZ, fig: [-13, 0, -37] as XYZ, jack: [2, 0, -37] as XYZ, gam: [19, 0, -37] as XYZ
}
const SPACING = 4.6, TOWER_W = 8.5

// One cache per input signature so that dock moves only recompute what changed.
const memo = new Map<string, unknown>()
function cached<T>(key: string, f: () => T): T {
  if (!memo.has(key)) {if (memo.size > 60) memo.clear(); memo.set(key, f())}
  return memo.get(key) as T
}

export function build(s: State, night = false) {
  const blocks: Block[] = [], paths: Path[] = [], notes: Note[] = [], arrows: Arrow[] = [], groups: Record<string, string[]> = {}
  const add = (g: string, b: Block) => {blocks.push(b); (groups[g] ??= []).push(b.id)}
  const note = (n: Note) => notes.push(n)
  const rest = night ? '#262A30' : '#FFFFFF'
  const amber = night ? '#E0A050' : AMBER, ink = night ? '#ECE8DF' : '#1C1B19'
  // Bars (probabilities, effort, the gambler's v*) stand in a lighter amber so lit sides do not read brown.
  const barHue = night ? '#E0A050' : '#E2A040'
  const pale = (hex: string, t: number) => mix(rest, hex, t)

  const spec = specOf(s), m = makeMDP(spec), key = JSON.stringify(spec)
  const live = m.live, n = m.n, W = spec.W, H = spec.H
  const zeros = new Array(n).fill(0)
  if (!live[s.sel]) s.sel = live.indexOf(true)
  const sel = s.sel
  const vstar = cached('vstar' + key, () => sweepsToTheta(m, zeros, 'max', undefined, 'two', 1e-10, 5000))
  const piStar = greedy(m, vstar.v)
  const evalPolicy: Policy = s.evalPol === 0 ? uniform(m) : s.evalPol === 1 ? oneHot(m, piStar) : s.evalPol === 2 ? oneHot(m, live.map(l => l ? 3 : -1)) : oneHot(m, G.yours)
  const evalSolve = cached('solve' + key + s.evalPol + G.yours.join(), () => solve(m, evalPolicy))
  const peak = Math.max(1, ...m.states.map(x => Math.abs(vstar.v[x])), ...(evalSolve.v ?? []).map(Math.abs).filter(x => x < 1e6))
  const name = (x: number) => cellName(spec, x)
  const vColor = (v: number) => signedColor(v, peak)

  // ------------------------------------------------------------------ helpers for grid-shaped storeys
  const cs = TOWER_W / Math.max(W, H)
  function storey(g: string, id: string, label: string, at: XYZ, values: number[], opts: {
    detail: (i: number) => {name: string, value: string, how: string, inputs?: Ref[]}, flat?: boolean[], source?: string, cell?: number, priority?: number
  }) {
    const c = opts.cell ?? cs
    add(g, {id, label, at, size: [W * c, H * c], cols: W, values: values.map((v, i) => spec.kinds[i] === '#' ? 0 : v), quantity: 'signed', max: peak, color: amber,
      gap: .06, priority: opts.priority, source: opts.source,
      height: i => spec.kinds[i] === '#' ? Math.min(.75, c * .5) : opts.flat?.[i] ? .05 : .26,
      caption: (i, v) => spec.kinds[i] === '#' || opts.flat?.[i] ? '' : spec.kinds[i] === 'x' ? fmtR(spec.exitR[i]) : fmt(v, Math.abs(v) < 10 ? 2 : 1),
      detail: i => spec.kinds[i] === '#' ? {name: 'Wall ' + name(i), value: '—', how: 'Not a state. Moving into it bounces you back.'}
        : spec.kinds[i] === 'x' ? {name: 'Exit ' + name(i), value: '0', how: 'Terminal state: its value is fixed at 0. Entering it pays ' + fmtR(spec.exitR[i]) + '.'} : opts.detail(i)})
  }
  const cellPos = (at: XYZ, i: number, c = cs, y = .3): XYZ => [at[0] + ((i % W) + .5) * c - W * c / 2, at[1] + y, at[2] + (Math.floor(i / W) + .5) * c - H * c / 2]
  const qLine = (v: number[], x: number) => qAll(m, v, x).map((q, a) => ACT[a] + ' ' + fmt(q)).join(' · ')
  const succ = (x: number) => [...new Set([0, 1, 2, 3].flatMap(a => m.out[x * 4 + a].map(o => o.j)))]

  // ================================================================== Zone 1 · the MDP and its policy (front)
  const [mx, , mz] = ZONE.mdp
  const mc = 8 / Math.max(W, H)
  const evalActs = evalPolicy.map(r => r.some(x => x > 0) ? r.flatMap((p, a) => p > 0 ? [a] : []) : [])
  add('mdp', {id: 'mdp', label: 'Gridworld', at: [mx, 0, mz], size: [W * mc, H * mc], cols: W, values: spec.kinds.map(() => 1), quantity: 'custom', color: amber,
    gap: .05, priority: 6, source: spec.source,
    height: i => spec.kinds[i] === '#' ? mc * .7 : .34,
    tint: () => rest,
    caption: i => spec.kinds[i] === 'x' ? 'exit ' + fmtR(spec.exitR[i]) : '',
    detail: i => spec.kinds[i] === '#' ? {name: 'Wall ' + name(i), value: '—', how: 'Not a state. A move into a wall or off the grid leaves you where you were and still costs the step reward.'}
      : spec.kinds[i] === 'x' ? {name: 'Exit ' + name(i), value: fmtR(spec.exitR[i]), how: 'Terminal state. Entering it pays ' + fmtR(spec.exitR[i]) + ' and the episode ends, so its value is 0.'}
        : {name: 'State ' + name(i), value: 'π: ' + evalActs[i].map(a => ACT[a]).join(' '), how: 'Entering an open cell pays ' + fmtR(spec.rStep) + '. Each action goes its way with probability ' + fmt(1 - spec.slip) +
          (spec.slip ? ' and slips to each side with ' + fmt(spec.slip / 2) : '') + '. Click to make this the state whose backup is shown.'}})
  for (const x of m.states) if (live[x]) arrows.push({id: 'mdp', index: x, at: cellPos([mx, 0, mz], x, mc, .34), dirs: evalActs[x], len: mc * .24})

  // Policy as an n × k table (slide 10), P^π and R^π (slides 13–14), expected discounted visits (slide 18).
  const k = m.states.length, idx = (x: number) => m.states.indexOf(x)
  const pH = 8, pc = pH / k, px = mx + W * mc / 2 + 1.4 + 1.6
  const probs = m.states.flatMap(x => evalPolicy[x])
  const piDetail = (i: number) => {const x = m.states[Math.floor(i / 4)], a = i % 4; return {name: 'π(' + ACT[a] + ' | ' + name(x) + ')', value: fmt(evalPolicy[x][a]),
    how: !live[x] ? 'Exit: no action is taken here.' : 'Row ' + name(x) + ' of the policy table: probability of action ' + ACT[a] + '. Each row sums to 1; a deterministic policy puts all of it on one action.'}}
  // White cells, and in each an amber bar whose height is the probability.
  add('mdp', {id: 'piM', label: 'π as an n × k table', at: [px, .3, mz], size: [3.2, pH], cols: 4, gap: .1, quantity: 'custom', color: amber,
    values: probs.map(() => 1), tint: () => rest, height: () => .06, source: 'Slide 10', detail: piDetail})
  add('mdp', {id: 'piB', label: 'π(a|s) bars', at: [px, .36, mz], size: [3.2, pH], cols: 4, gap: .5, quantity: 'custom', color: amber,
    values: probs.map(() => 1), tint: i => probs[i] > 0 ? barHue : rest, height: i => probs[i] > 0 ? probs[i] * 1.4 : .001, source: 'Slide 10', detail: piDetail})
  const Pm = evalSolve.P, Rm = evalSolve.R
  const Px = px + 1.6 + 1.4 + pH / 2
  add('mdp', {id: 'Pm', label: 'P^π', at: [Px, .3, mz], size: [pH, pH], cols: k, thickness: .12, gap: .06, quantity: 'share', color: amber,
    values: Pm.flat(), source: 'Slides 13–14',
    detail: i => {const a = m.states[Math.floor(i / k)], b = m.states[i % k]; return {name: 'p^π(' + name(a) + ' → ' + name(b) + ')', value: fmt(Pm[Math.floor(i / k)][i % k], 3),
      how: live[a] ? 'Σₐ π(a|s) Pr[S′ = s′ | s, a]. Row ' + name(a) + ' sums to 1.' : 'Exits are absorbing with zero reward, so their rows are zero.'}}})
  add('mdp', {id: 'Rm', label: 'R^π', at: [Px + pH / 2 + 1.1, .3, mz], size: [pc * 1.6, pH], cols: 1, thickness: .12, gap: .06, quantity: 'signed', max: Math.max(1, ...Rm.map(Math.abs)), color: amber,
    values: Rm, source: 'Slide 13', height: (_, v) => .12 + Math.abs(v) / Math.max(1, ...Rm.map(Math.abs)) * 1.2,
    detail: i => ({name: 'R^π(' + name(m.states[i]) + ')', value: fmt(Rm[i], 3), how: 'Expected immediate reward Σₐ π(a|s) Rₛᵃ.'})})
  const Nv = evalSolve.N
  const Nx = Px + pH + 2.2
  const Nmax = Nv ? Math.max(...Nv.flat()) : 1
  add('mdp', {id: 'Nm', label: '(I − γP^π)⁻¹', at: [Nx, .3, mz], size: [pH, pH], cols: k, thickness: .12, gap: .06, quantity: 'count', max: Nmax, color: amber,
    values: Nv ? Nv.flat() : new Array(k * k).fill(0), source: 'Slide 18',
    detail: i => Nv ? ({name: 'visits ' + name(m.states[Math.floor(i / k)]) + ' → ' + name(m.states[i % k]), value: fmt(Nv[Math.floor(i / k)][i % k], 3),
      how: 'Expected γ-discounted number of visits to the column state when starting in the row state: Σₜ γᵗ (P^π)ᵗ. v_π = this matrix times R^π.'})
      : ({name: 'Singular', value: '—', how: 'With γ = 1 some state is visited forever under this policy, I − γP^π has no inverse and the analytic solution fails (slide 18).'})})
  note({id: 'piM', at: [px, .4, mz - pH / 2 - .8], text: 'π(a|s)', kind: 'title', priority: 5})
  note({id: 'piM', at: [px, .4, mz + pH / 2 + .7], text: 'N  E  S  W', kind: 'axis', priority: 4})
  note({id: 'Pm', at: [Px, .4, mz - pH / 2 - .8], text: 'P^π', kind: 'title', priority: 5})
  note({id: 'Rm', at: [Px + pH / 2 + 1.1, .4, mz - pH / 2 - .8], text: 'R^π', kind: 'title', priority: 5})
  note({id: 'Nm', at: [Nx, .4, mz - pH / 2 - .8], text: Nv ? '(I − γP^π)⁻¹' : 'singular: no inverse', kind: 'title', priority: 5, color: Nv ? undefined : VERMILION})

  // ================================================================== Zone 3 · value iteration tower (left)
  const evalOp = s.op === 1 ? 'eval' : 'max'
  const viKey = key + s.op + s.order + s.evalPol + G.yours.join()
  const Kcap = Math.max(s.K, 1)
  const run: Run = cached('vi' + viKey + s.K + '/' + s.c, () => sweeps(m, zeros, evalOp, evalPolicy, (['two', 'inplace', 'random'] as const)[s.order], s.K, s.c))
  const viConv = cached('viconv' + viKey, () => sweepsToTheta(m, zeros, evalOp, evalPolicy, (['two', 'inplace', 'random'] as const)[s.order], THETA, 3000))
  const target = evalOp === 'max' ? vstar.v : evalSolve.v
  const pend = run.pending
  const T = s.K + (pend ? 1 : 0)
  const shown = T <= 3 ? Array.from({length: T + 1}, (_, i) => i) : [0, 1, T - 1, T]
  const valuesAt = (k2: number) => k2 <= s.K ? run.storeys[k2] : pend!.v
  const [vx, , vz] = ZONE.vi
  const viIds: string[] = []
  shown.forEach((k2, j) => {
    const id = 'vi' + j, y = .3 + j * SPACING, isPending = k2 > s.K
    viIds.push(id)
    const v = valuesAt(k2)
    const prevId = j > 0 ? 'vi' + (j - 1) : undefined, prevK = j > 0 ? shown[j - 1] : -1
    const done = new Set(pend?.done ?? [])
    storey('vi', id, 'v' + sub(k2) + (isPending ? ' (in progress)' : ''), [vx, y, vz], v, {
      flat: isPending ? spec.kinds.map((kk, i) => kk === '.' && !done.has(i)) : undefined, priority: j === shown.length - 1 ? 8 : 3,
      source: s.op === 1 ? 'S&B §4.1 (4.5)' : 'Slide 20 · S&B (4.10)',
      detail: i => {
        if (k2 === 0) return {name: 'v₀' + name(i), value: '0', how: 'Value iteration starts from v₀ = [0, …, 0] (slide 20). Zero steps, zero reward.'}
        const read = k2 <= s.K ? run.storeys[k2 - 1] : (pend!.read)
        const qs = qAll(m, read, i), best = argmaxes(qs)
        const how = isPending && !done.has(i) ? 'Not backed up yet in this sweep.' :
          (evalOp === 'max' ? 'max over a of Rₛᵃ + γ E[v' + sub(k2 - 1) + '(S′)]: ' + qs.map((q, a) => ACT[a] + ' ' + fmt(q)).join(' · ') + '. Best ' + best.map(a => ACT[a]).join(' = ') + '.' +
            (spec.gamma < 1 || true ? ' With v₀ = 0 this is the best expected return within ' + k2 + ' steps (slide 21).' : '')
            : 'Σₐ π(a|s) [Rₛᵃ + γ E[v' + sub(k2 - 1) + '(S′)]] with ' + qs.map((q, a) => fmt(evalPolicy[i][a]) + '·' + fmt(q)).join(' + ') + '. Expected update for the fixed policy (S&B 4.5).')
          + (s.order === 1 ? ' In place: neighbours already updated this sweep are read at their new values.' : '')
        return {name: 'v' + sub(k2) + name(i), value: fmt(v[i], 3), how,
          inputs: prevId && prevK === k2 - 1 ? succ(i).map(j2 => ({id: prevId, index: j2})) : undefined}
      }})
    note({id, at: [vx - TOWER_W / 2 - .3, y + .2, vz + TOWER_W / 2], text: 'k = ' + k2 + (isPending ? ' …' : ''), kind: 'tag', priority: 7, overview: j === shown.length - 1})
    if (j > 0 && shown[j - 1] !== shown[j] - 1) note({id, at: [vx - TOWER_W / 2 - .3, y - SPACING / 2 + .2, vz + TOWER_W / 2], text: '⋮ ' + (shown[j] - shown[j - 1] - 1) + ' more', kind: 'axis', priority: 6})
    // Greedy arrows: what you would do if you stopped after this sweep (slide 23). Flips are marked.
    if (!isPending && k2 > 0) {
      const below = j > 0 && !(shown[j - 1] > s.K) ? valuesAt(shown[j - 1]) : undefined
      for (const x of m.states) if (live[x]) {
        const dirs = argmaxes(qAll(m, v, x), 1e-9)
        const old = below ? argmaxes(qAll(m, below, x), 1e-9) : dirs
        arrows.push({id, index: x, at: cellPos([vx, y, vz], x, cs, .3), dirs, len: cs * .3, changed: dirs.map(d => !old.includes(d))})
      }
    }
  })
  // The roof: the fixed point v* (or v_π for evaluation), from a linear solve.
  const roofY = .3 + shown.length * SPACING + 1.2
  if (target) {
    storey('vi', 'viR', evalOp === 'max' ? 'v* (fixed point)' : 'v_π (linear solve)', [vx, roofY, vz], target, {priority: 5, source: evalOp === 'max' ? 'Slides 15, 22' : 'Slide 14',
      detail: i => ({name: (evalOp === 'max' ? 'v*' : 'v_π') + name(i), value: fmt(target[i], 4),
        how: evalOp === 'max' ? 'The fixed point of the Bellman optimality backup: v*(s) = maxₐ Rₛᵃ + γ E[v*(S′)]. ' + qLine(target, i) + '.' : 'The exact solution of v_π = R^π + γ P^π v_π.'})})
    note({id: 'viR', at: [vx - TOWER_W / 2 - .3, roofY + .2, vz + TOWER_W / 2], text: evalOp === 'max' ? 'v*' : 'v_π', kind: 'tag', priority: 7, overview: true})
    for (const x of m.states) if (live[x]) arrows.push({id: 'viR', index: x, at: cellPos([vx, roofY, vz], x, cs, .3), dirs: argmaxes(qAll(m, target, x), 1e-9), len: cs * .3, faint: true})
  }
  // The backup tent inside the tower: top storey's selected cell reaches down to its successors.
  const topJ = shown.length - 1
  if (topJ > 0) for (const j2 of succ(sel)) {
    const fromStorey = 'vi' + topJ, readsSame = s.order !== 0 && pend && pend.done.includes(j2) && j2 !== sel
    paths.push({id: 'viT' + j2, from: {id: fromStorey, index: sel}, to: {id: readsSame ? fromStorey : 'vi' + (topJ - 1), index: j2}, strength: .8, color: amber,
      label: 'backup', detail: () => ({name: 'Reads v(' + name(j2) + ')', value: fmt(valuesAt(shown[topJ - 1])[j2]), how: 'One branch of the one-step lookahead for ' + name(sel) + '.'})})
  }

  // Contraction funnel: two very different starts, the same backup, the gap shrinks by γ per sweep.
  const FN = 24
  const runA = cached('fa' + key + s.a, () => sweeps(m, live.map(l => l ? s.a : 0), 'max', undefined, 'two', FN))
  const runB = cached('fb' + key + s.b, () => sweeps(m, live.map(l => l ? s.b : 0), 'max', undefined, 'two', FN))
  const dev = (v: number[]) => {let best = 0; for (const x of m.states) if (live[x] && Math.abs(v[x] - vstar.v[x]) > Math.abs(best)) best = v[x] - vstar.v[x]; return best}
  const devA = runA.storeys.map(dev), devB = runB.storeys.map(dev)
  const gaps = runA.storeys.map((v, k2) => Math.max(...m.states.map(x => Math.abs(v[x] - runB.storeys[k2][x]))))
  const fmax = Math.max(1e-6, ...devA.map(Math.abs), ...devB.map(Math.abs))
  const [fx, , fz] = ZONE.funnel, fBase = 7.4, fH = 6, fW = 10
  const bar = (v: number) => Math.sign(v) * Math.max(.04, Math.abs(v) / fmax * fH)
  add('funnel', {id: 'fnBase', label: 'v* level', at: [fx, fBase - .06, fz], size: [fW + .6, 2.6], cols: 1, values: [1], quantity: 'custom', color: amber, thickness: .12, tint: () => rest, gap: 0,
    source: 'S&B §4.4 · slide 22', detail: () => ({name: 'Baseline', value: 'v*', how: 'Each bar is the largest signed error max_s (vₖ(s) − v*(s)) of one run after k sweeps.'})})
  for (const [id, devs, start, z] of [['fnA', devA, s.a, -.6], ['fnB', devB, s.b, .6]] as const) {
    add('funnel', {id, label: 'Start ' + (id === 'fnA' ? 'A' : 'B') + ' = ' + fmt(start, 0), at: [fx, fBase, fz + z], size: [fW, .9], cols: FN + 1, values: devs.map(d => d), quantity: 'signed', max: fmax, color: amber, gap: .2,
      height: (_, v) => bar(v), source: 'S&B §4.4 (arbitrary v₀)',
      detail: i => ({name: 'Run ' + (id === 'fnA' ? 'A' : 'B') + ', sweep ' + i, value: fmt(devs[i], 3),
        how: 'Largest error of the run that started at v₀ = ' + fmt(start, 0) + ' everywhere. Gap between the two runs ‖v^A − v^B‖∞ = ' + fmt(gaps[i], 3) +
          (i ? ' = ' + fmt(gaps[i] / gaps[i - 1], 3) + ' × the previous gap (never more than γ = ' + fmt(spec.gamma) + ').' : '.'),
        inputs: i ? [{id, index: i - 1}] : undefined})})
  }

  // ================================================================== Zone 4 · policy iteration tower (right)
  const pi0 = s.pi0 === 0 ? live.map(l => l ? 3 : -1) : s.pi0 === 1 ? live.map(l => l ? 0 : -1) : G.yours.slice()
  const piRun: PIStep[] = cached('pi' + key + s.pi0 + s.warm + G.yours.join(), () => policyIteration(m, pi0, THETA, !!s.warm))
  const phases = 2 * piRun.length - 1   // eval 0, improve 1, eval 1, …
  const ph = Math.max(0, Math.min(phases - 1, s.phase))
  const piShown = Math.floor(ph / 2) + 1    // storeys standing
  const [qx, , qz] = ZONE.pi
  const piIds: string[] = []
  const sweepMax = Math.max(1, ...piRun.map(p => Math.max(p.sweeps, p.cold)))
  for (let i = 0; i < piShown; i++) {
    const p = piRun[i], id = 'pi' + i, y = .3 + i * SPACING
    const evaluated = ph >= 2 * i
    piIds.push(id)
    const v = p.v
    storey('pi', id, 'π' + sub(i) + ' and v_π' + sub(i), [qx, y, qz], v, {priority: i === piShown - 1 ? 8 : 3, source: 'Slides 25–28 · S&B §4.3',
      detail: x => ({name: 'v_π' + sub(i) + name(x), value: fmt(v[x], 3), how: 'π' + sub(i) + '(s) = ' + ACT[p.pi[x]] + '. Evaluated by ' + p.sweeps + ' sweeps of the expected update to Δ < ' + THETA +
        (s.warm && i ? ', warm-started from v_π' + (i - 1) + ' (' + p.cold + ' sweeps from zero)' : '') + '. One-step lookahead on v_π' + i + ': ' + qLine(v, x) + '.'})})
    note({id, at: [qx + TOWER_W / 2 + .3, y + .2, qz + TOWER_W / 2], text: 'π' + sub(i), kind: 'tag', priority: 7, overview: i === piShown - 1})
    const prev = i ? piRun[i - 1].pi : p.pi
    for (const x of m.states) if (live[x]) arrows.push({id, index: x, at: cellPos([qx, y, qz], x, cs, .3), dirs: [p.pi[x]], len: cs * .32, changed: [prev[x] !== p.pi[x]]})
    // Evaluation effort: one bar per storey (warm), and a hairline ghost (cold).
    const L = Math.max(.15, p.sweeps / sweepMax * 6.5)
    add('pi', {id: 'piS' + i, label: 'evaluation sweeps π' + sub(i), at: [qx - TOWER_W / 2 - .7 - L / 2, y + .1, qz + TOWER_W / 2 - .3], size: [L, .45], cols: 1, values: [1], thickness: .45, quantity: 'custom',
      color: amber, tint: () => evaluated ? barHue : rest, gap: 0, source: 'Slides 27–28',
      detail: () => ({name: 'Evaluating π' + sub(i), value: p.sweeps + ' sweeps', how: (s.warm && i ? 'Warm start from v_π' + (i - 1) + '. ' : 'Start from zeros. ') + 'From zeros it would take ' + p.cold + ' sweeps. Stop rule: largest change < ' + THETA + '.'})})
    note({id: 'piS' + i, at: [qx - TOWER_W / 2 - .7 - L - .2, y + .2, qz + TOWER_W / 2 - .3], text: String(p.sweeps), kind: 'value', priority: 6})
  }
  // Improvement tent between the top two storeys while the "improve" phase is showing.
  const improving = ph % 2 === 1
  const piTop = piShown - 1
  if (piTop >= 0) {
    const fromId = 'pi' + piTop
    if (piShown > 1) for (const j2 of succ(sel)) paths.push({id: 'piT' + j2, from: {id: fromId, index: sel}, to: {id: 'pi' + (piTop - 1), index: j2}, strength: .8, color: amber})
  }
  const piStable = piRun[piRun.length - 1]
  const ghostI = improving ? Math.floor(ph / 2) : -1

  // GPI board: the real trajectory between the two lines v = v_π and π = greedy(v).
  const truncRuns = cached('tr' + key + s.pi0 + G.yours.join(), () => TRUNC.map(t => truncated(m, pi0, t || 1e9, THETA)))
  const tr = truncRuns[Math.max(0, Math.min(TRUNC.length - 1, s.m))]
  const [gx, , gz] = ZONE.gpi
  add('gpi', {id: 'gpi', label: 'Generalized policy iteration', at: [gx, .3, gz], size: [10, 10], cols: 1, values: [1], thickness: .2, quantity: 'custom', color: amber, tint: () => rest, gap: 0,
    source: 'Slide 30 (after Silver) · S&B §4.6', priority: 5,
    detail: () => ({name: 'GPI path', value: tr.improvements + ' improvements, ' + tr.total + ' sweeps',
      how: 'Each point is a (v, π) pair. Height: how far v is from v_π (zero on the line v = v_π). Across: how far π is from greedy on v (zero on the line π = greedy(v)). Evaluation drops toward the bottom line; improvement jumps to the left line. Both reach zero only at (v*, π*).'})})

  // ================================================================== Zone 2 · the backup (centre landmark)
  // Source values: VI reads the storey below its top; PI improvement reads v_π of the top storey.
  const bkFromPI = s.bk === 1
  const readV = bkFromPI ? piRun[Math.min(piTop, piRun.length - 1)].v : T > 0 ? (pend ? pend.read : run.storeys[s.K - 1]) : zeros
  const readK = bkFromPI ? 'v_π' + sub(piTop) : 'v' + sub(Math.max(0, T - 1))
  const bkOp = bkFromPI ? 'argmax' : evalOp
  const qs = qAll(m, readV, sel), bestA = argmaxes(qs)
  const newV = bkOp === 'eval' ? qs.reduce((t, x, a) => t + evalPolicy[sel][a] * x, 0) : Math.max(...qs)
  const [bx, , bz] = ZONE.backup
  const rootY = 10.4, actY = 6.4, rad = 3.6
  const dirXZ = [[0, -1], [1, 0], [0, 1], [-1, 0]]
  add('backup', {id: 'bkS', label: bkOp === 'argmax' ? 'π_new(s)' : bkOp === 'max' ? 'v_new(s)' : 'v_new(s)', at: [bx, rootY, bz], size: [1.9, 1.9], cols: 1, values: [1], shape: 'sphere', thickness: 1.9,
    quantity: 'custom', color: amber, tint: () => rest, priority: 9, source: 'Slides 6, 20, 26',
    detail: () => ({name: (bkOp === 'argmax' ? 'π_new' : 'v_new') + name(sel), value: bkOp === 'argmax' ? bestA.map(a => ACT[a]).join(' = ') : fmt(newV, 3),
      how: bkOp === 'max' ? 'Value iteration: the largest of the four lookaheads (Bellman optimality backup).' : bkOp === 'eval' ? 'Policy evaluation: the four lookaheads averaged with weights π(a|s).' :
        'Policy improvement: the action whose lookahead on v_π is largest (greedy).', inputs: [0, 1, 2, 3].map(a => ({id: 'bkA' + a}))})})
  const tile = 2.5
  const nb = [-1, 0, 1].flatMap(dr => [-1, 0, 1].map(dc => {
    const r = Math.floor(sel / W) + dr, c = sel % W + dc
    return r >= 0 && r < H && c >= 0 && c < W ? r * W + c : -1
  }))
  add('backup', {id: 'bkT', label: 'next states S′ (' + readK + ')', at: [bx, .3, bz], size: [3 * tile, 3 * tile], cols: 3, values: nb.map(x => x >= 0 && spec.kinds[x] !== '#' ? readV[x] : 0),
    quantity: 'signed', max: peak, color: amber, gap: .07, source: 'Slide 20',
    height: i => nb[i] < 0 ? .04 : spec.kinds[nb[i]] === '#' ? .9 : .3,
    caption: (i, v) => nb[i] < 0 || spec.kinds[nb[i]] === '#' ? '' : spec.kinds[nb[i]] === 'x' ? 'exit ' + fmtR(spec.exitR[nb[i]]) : fmt(v),
    detail: i => {
      const x = nb[i]
      if (x < 0) return {name: 'Off the grid', value: '—', how: 'A move this way bounces back to s.'}
      if (spec.kinds[x] === '#') return {name: 'Wall ' + name(x), value: '—', how: 'A move this way bounces back to s.'}
      const ways = [0, 1, 2, 3].map(a => m.out[sel * 4 + a].find(o => o.j === x)).map((o, a) => o ? ACT[a] + ' ' + fmt(o.p) : '').filter(Boolean)
      return {name: readK + name(x), value: fmt(readV[x], 3), how: (x === sel ? 'Staying put (a bounce). ' : '') + (ways.length ? 'Reached by ' + ways.join(', ') + '. ' : 'Not reachable in one step. ') +
        'Entering pays ' + fmtR(spec.kinds[x] === 'x' ? spec.exitR[x] : spec.rStep) + '.'}
    }})
  for (let a = 0; a < 4; a++) {
    const [dx, dz] = dirXZ[a]
    const R_ = m.R[sel * 4 + a], E_ = m.out[sel * 4 + a].reduce((t, o) => t + o.p * readV[o.j], 0)
    add('backup', {id: 'bkA' + a, label: 'Rₛᵃ + γ E[v(S′)]  · ' + ACT[a], at: [bx + dx * rad, actY, bz + dz * rad], size: [1.05, 1.05], cols: 1, values: [1], shape: 'sphere', thickness: 1.05,
      quantity: 'custom', color: amber, tint: () => bestA.includes(a) && bkOp !== 'eval' ? barHue : rest, priority: 8, source: 'Sample midterm Q7 · slide 20',
      detail: () => ({name: 'q(' + name(sel) + ', ' + ACT[a] + ') = Rₛᵃ + γ E[' + readK + '(S′) | s, a]', value: fmt(qs[a], 3),
        how: 'Take ' + ACT[a] + ' once, then value wherever you land by ' + readK + '. Rₛᵃ = ' + m.out[sel * 4 + a].map(o => fmt(o.p) + '×' + fmtR(o.r)).join(' + ') + ' = ' + fmt(R_, 3) +
          '; E[v(S′)] = ' + m.out[sel * 4 + a].map(o => fmt(o.p) + '×' + fmt(readV[o.j])).join(' + ') + ' = ' + fmt(E_, 3) + '; so ' + fmt(R_, 3) + ' + ' + fmt(spec.gamma) + '×' + fmt(E_, 3) + ' = ' + fmt(qs[a], 3) + '.',
        inputs: m.out[sel * 4 + a].map(o => ({id: 'bkT', index: nb.indexOf(o.j)})).filter(r => r.index >= 0)})})
    paths.push({id: 'bkE' + a, from: {id: 'bkS'}, to: {id: 'bkA' + a}, strength: bkOp === 'eval' ? .3 + .7 * evalPolicy[sel][a] : bestA.includes(a) ? 1 : .35, color: amber,
      label: ACT[a], detail: () => ({name: bkOp === 'eval' ? 'π(' + ACT[a] + ' | s)' : 'Action ' + ACT[a], value: bkOp === 'eval' ? fmt(evalPolicy[sel][a]) : fmt(qs[a], 3), how: bkOp === 'eval' ? 'The policy’s weight on this branch.' : 'The root takes the maximum over the four branches.'})})
    for (const o of m.out[sel * 4 + a]) {
      const t = nb.indexOf(o.j)
      if (t < 0) continue
      paths.push({id: 'bkO' + a + '_' + t, from: {id: 'bkA' + a}, to: {id: 'bkT', index: t}, strength: o.p, color: amber,
        label: 'p', detail: () => ({name: 'p(' + name(o.j) + ' | ' + name(sel) + ', ' + ACT[a] + ')', value: fmt(o.p), how: 'r = ' + fmtR(o.r) + ', v(s′) = ' + fmt(readV[o.j]) + '. Contributes ' + fmt(o.p) + ' × (' + fmtR(o.r) + ' + ' + fmt(spec.gamma) + ' × ' + fmt(readV[o.j]) + ').'})})
    }
  }
  // q bars on a shelf to the right: the four lookaheads side by side on one baseline.
  const qmax = Math.max(1e-6, ...qs.map(Math.abs))
  add('backup', {id: 'bkQ', label: 'Rₛᵃ + γ E[v(S′) | s, a]', at: [bx + 9.3, 3.4, bz], size: [5.2, 1.3], cols: 4, values: qs, quantity: 'signed', max: qmax, color: amber, gap: .3,
    height: (_, v) => Math.sign(v) * Math.max(.06, Math.abs(v) / qmax * 3), priority: 9, source: 'Sample midterm Q7',
    detail: a => ({name: 'q(' + name(sel) + ', ' + ACT[a] + ')', value: fmt(qs[a], 3), how: 'Expected reward of one step with action ' + ACT[a] + ' plus γ times the expected value of where you land. ' +
      (bkOp === 'eval' ? 'Weighted by π(' + ACT[a] + '|s) = ' + fmt(evalPolicy[sel][a]) + ' in the average.' : bestA.includes(a) ? 'The largest: the max and the argmax pick it.' : 'Not the largest.'), inputs: [{id: 'bkA' + a}]})})
  add('backup', {id: 'bkQb', label: 'baseline 0', at: [bx + 9.3, 3.36, bz], size: [5.6, 1.6], cols: 1, values: [1], thickness: .07, quantity: 'custom', color: amber, tint: () => rest, gap: 0,
    detail: () => ({name: 'Baseline', value: '0', how: 'Bars above are positive lookaheads, below negative.'})})
  const vLevel = bkFromPI ? readV[sel] : undefined

  // ================================================================== Zone 5 · the book's worlds (back row)
  // Figure 4.1: random policy on the 4 × 4 grid, k = 0, 1, 2, 3, 10, ∞, with every greedy arrow.
  const fspec = preset(1), fm = makeMDP(fspec)
  const fr = cached('fig41', () => sweeps(fm, new Array(16).fill(0), 'eval', uniform(fm), 'two', 1000))
  const fks = [0, 1, 2, 3, 10, 1000]
  const [ffx, , ffz] = ZONE.fig
  const fc = 1.05
  fks.forEach((k2, j) => {
    const v = fr.storeys[k2], id = 'fig' + j, y = .3 + j * 2.5
    add('fig', {id, label: 'Fig. 4.1 · k = ' + (k2 === 1000 ? '∞' : k2), at: [ffx, y, ffz], size: [4 * fc, 4 * fc], cols: 4, values: v, quantity: 'signed', max: 22, color: amber, gap: .07, thickness: .24,
      caption: (i, x) => (i === 0 || i === 15) ? '' : fmt(x, 1), source: 'S&B Fig. 4.1', priority: j === 5 ? 6 : 2,
      detail: i => i === 0 || i === 15 ? {name: 'Terminal', value: '0', how: 'The shaded corners are one terminal state.'} :
        {name: 'v' + (k2 === 1000 ? '∞' : sub(k2)) + '(' + i + ')', value: fmt(v[i], 3), how: (k2 === 1000 ? 'v_π for the equiprobable random policy: minus the expected number of steps to the exit. ' : 'Iterative policy evaluation of the random policy, sweep ' + k2 + '. ') +
          'q(' + i + ', ·) = ' + qAll(fm, v, i).map((q, a) => ACT[a] + ' ' + fmt(q, 2)).join(' · ') + '.', inputs: j ? [0, 1, 2, 3].flatMap(a => fm.out[i * 4 + a].map(o => ({id: 'fig' + (j - 1), index: o.j}))) : undefined}})
    for (let x = 1; x < 15; x++) arrows.push({id, index: x, at: [ffx + ((x % 4) + .5) * fc - 2 * fc, y + .24, ffz + (Math.floor(x / 4) + .5) * fc - 2 * fc], dirs: argmaxes(qAll(fm, v, x), 1e-6), len: fc * .3})
    note({id, at: [ffx - 2 * fc - .3, y + .2, ffz + 2 * fc], text: 'k = ' + (k2 === 1000 ? '∞' : k2), kind: 'tag', priority: 5})
  })

  // Jack's car rental: π0 … π4 as stacked 21 × 21 slabs (signed: cars moved), v_π4 as a terrain on top.
  const J = jackData as {policies: number[][][], v: number[][], sweeps: number[], changes: number[]}
  const [jx, , jz] = ZONE.jack
  const jc = .3, jn = 21
  const jShow = Math.max(0, Math.min(J.policies.length - 1, s.jack))
  for (let i = 0; i < J.policies.length; i++) {
    const P = J.policies[i], id = 'jk' + i, y = .3 + i * 2.7
    // rows: cars at first location from 20 (back) to 0 (front); columns: cars at second location 0 → 20
    const vals = Array.from({length: jn * jn}, (_, c) => P[20 - Math.floor(c / jn)][c % jn])
    add('jack', {id, label: 'Jack · π' + sub(i), at: [jx, y, jz], size: [jn * jc, jn * jc], cols: jn, values: vals, quantity: 'signed', max: 5, color: amber, gap: .04, thickness: .18,
      source: 'S&B Ex. 4.2, Fig. 4.2', priority: i === jShow ? 6 : 1,
      caption: (_, v) => v ? String(v) : '',
      detail: c => {const a = 20 - Math.floor(c / jn), b = c % jn; return {name: 'π' + sub(i) + '(' + a + ', ' + b + ')', value: (P[a][b] > 0 ? '+' : '') + P[a][b] + ' cars',
        how: a + ' cars at the first location, ' + b + ' at the second. ' + (P[a][b] > 0 ? 'Move ' + P[a][b] + ' from first to second' : P[a][b] < 0 ? 'Move ' + (-P[a][b]) + ' from second to first' : 'Move none') + ' overnight ($2 a car). ' +
          (i ? (P[a][b] !== J.policies[i - 1][a][b] ? 'Changed from π' + sub(i - 1) + ' (' + J.policies[i - 1][a][b] + ').' : 'Same as π' + sub(i - 1) + '.') : 'π0 never moves cars.')}}})
    note({id, at: [jx - jn * jc / 2 - .3, y + .2, jz + jn * jc / 2], text: 'π' + sub(i), kind: 'tag', priority: 5})
  }
  const jv = J.v, jlo = Math.min(...jv.flat()), jhi = Math.max(...jv.flat()), jval = (c: number) => jv[20 - Math.floor(c / jn)][c % jn]
  add('jack', {id: 'jkV', label: 'Jack · v_π4', at: [jx, .3 + J.policies.length * 2.7, jz], size: [jn * jc, jn * jc], cols: jn, values: new Array(jn * jn).fill(1),
    quantity: 'custom', color: amber, tint: () => rest, gap: .04, source: 'S&B Fig. 4.2',
    height: c => .15 + (jval(c) - jlo) / (jhi - jlo) * 2.2, caption: () => '',
    detail: c => {const a = 20 - Math.floor(c / jn), b = c % jn; return {name: 'v_π4(' + a + ', ' + b + ')', value: '$' + fmt(jv[a][b], 1), how: 'Expected discounted (γ = 0.9) profit of the optimal policy from this end-of-day state. Range on the terrain: $' + fmt(jlo, 0) + ' to $' + fmt(jhi, 0) + '.'}}})

  // The gambler: value after sweeps 1, 2, 3 and at convergence as ribbons of 99 bars, plus the stakes.
  const gb = cached('gam' + s.ph, () => gambler(s.ph))
  const [gbx, , gbz] = ZONE.gam
  const gw = 10, ribbons = [...gb.early.slice(0, 3), gb.final]
  ribbons.forEach((v, r) => {
    const id = 'gm' + r
    add('gam', {id, label: r < 3 ? 'Gambler · sweep ' + (r + 1) : 'Gambler · final (' + gb.sweeps + ' sweeps)', at: [gbx, .3, gbz + 1.6 - r * 1.3], size: [gw, .8], cols: 99, values: v.map(() => 1), quantity: 'custom', color: amber,
      tint: () => r === 3 ? barHue : rest, gap: .15, height: i => .05 + v[i] * 4.5, caption: () => '', source: 'S&B Ex. 4.3, Fig. 4.3', priority: r === 3 ? 4 : 1,
      detail: i => ({name: 'v(' + (i + 1) + ')' + (r < 3 ? ' after sweep ' + (r + 1) : ''), value: fmt(v[i], 4), how: 'Probability of reaching $100 from capital $' + (i + 1) + ' with p_h = ' + fmt(s.ph) + (r < 3 ? ', as estimated after ' + (r + 1) + ' in-place sweeps of value iteration.' : ' (converged).')})})
  })
  add('gam', {id: 'gmP', label: 'Gambler · stake', at: [gbx, .3, gbz + 3.6], size: [gw, .8], cols: 99, values: gb.stakes.map(() => 1), quantity: 'custom', color: amber, tint: () => rest, gap: .15,
    height: i => .05 + gb.stakes[i] / 50 * 2, caption: () => '', source: 'S&B Fig. 4.3', priority: 4,
    detail: i => ({name: 'stake at $' + (i + 1), value: '$' + gb.stakes[i], how: 'The smallest stake that maximises the win probability. ' + (gb.ties[i].length > 1 ? 'Tied stakes: ' + gb.ties[i].join(', ') + ' (any of them is optimal).' : 'No ties here.')})})

  // ------------------------------------------------------------------ zones (numbered in tour order)
  // In the order the lecture first visits them; the route walks the floor between the zones.
  const zones: Zone[] = [
    {id: 'zone-backup', title: 'One-step lookahead', at: [bx + 5, 0, bz + 5.6], step: 'The common subexpression'},
    {id: 'zone-mdp', title: 'Policy → MRP', at: [mx, 0, mz - 5.4], step: 'A policy is a table'},
    {id: 'zone-vi', title: 'Value iteration', at: [vx, 0, vz + 6.4], step: 'Value iteration: start from zero'},
    {id: 'zone-book', title: 'The book’s worlds', at: [jx, 0, jz + 7.5], step: 'The book’s 4 × 4 grid'},
    {id: 'zone-pi', title: 'Policy iteration', at: [qx, 0, qz + 6.4], step: 'Judge the policy, then redraw it'}
  ]
  for (const z of zones) groups[z.id] = []
  const route: XYZ[] = zones.map(z => z.at)

  return {blocks, paths, notes, arrows, groups, zones, route, m, spec, run, viConv, shown, T, pend, target, vstar, piStar, evalPolicy, evalSolve, peak,
    piRun, ph, phases, piShown, improving, ghostI, piStable, tr, truncRuns, qs, bestA, newV, readK, bkOp, vLevel, sel, devA, devB, gaps, fmax,
    fBase, fH, fW, gb, J, viIds, piIds, qmax}
}

export function fmtR(r: number) {return (r > 0 ? '+' : '') + fmt(r, Number.isInteger(r) ? 0 : 2)}
export function sub(i: number) {return String(i).split('').map(d => '₀₁₂₃₄₅₆₇₈₉'[+d]).join('')}
function mix(a: string, b: string, t: number) {
  const p = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
  const [x, y] = [p(a), p(b)]
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
