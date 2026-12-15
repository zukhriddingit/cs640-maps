import {mount, button, el, choose, slider} from '../../../engine/index.ts'
import type {View, Block} from '../../../engine/types.ts'
import {build, initial, actOf, D, TEAL, XS, f3, num, sub, type State, type Scene} from './scene.ts'
import {lessons, chapters, directions, type Place} from './study.ts'
import {questions} from './quiz.ts'
import {overlay, type Lens} from './overlay.ts'
import {ACTS, ACT_NAME, shallow, backprop, gdStep, paramCount, zaslavsky} from './model.ts'
import './style.css'

document.body.classList.add('nn12')
const overview: View = {direction: [0, .82, 1], padding: 1.0}
const s = initial()
let scene: Scene = build(s), restored = false, current = -1, night = false
let ui = () => {}
const lens = new Set<Lens>()

// ------------------------------------------------------------------ shareable state in the URL hash
const flat = () => [s.act, s.xi, s.param, s.preset, s.w2, s.D, s.run, s.K, s.stage, s.bxi, s.bt, s.steps, ...s.theta.flat(), ...s.phi, ...s.theta2.flat(), ...s.phi2]
const state = {
  encode: () => flat().map(v => +(+v).toFixed(4)).join(','),
  restore: (v: string) => {
    const a = v.split(',').map(Number)
    if (a.some(x => !Number.isFinite(x))) return
    const n2 = a.length - 12 - 10
    if (n2 !== 13 && n2 !== 9) return
    const [act, xi, param, preset, w2, Dn, run, K, stage, bxi, bt, steps] = a
    const cl = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(x)))
    Object.assign(s, {act: cl(act, 0, 6), xi: cl(xi, 0, 40), param: cl(param, 0, 9), preset: cl(preset, 0, 1), w2: cl(w2, 0, 12), D: cl(Dn, 1, 40), run: cl(run, 0, 19),
      K: cl(K, 1, 3), stage: cl(stage, 0, 4), bxi: cl(bxi, 0, 40), bt: Math.max(-1.5, Math.min(1.5, bt)), steps: cl(steps, 0, 999)})
    const r = a.slice(12)
    s.theta = [[r[0], r[1]], [r[2], r[3]], [r[4], r[5]]]; s.phi = r.slice(6, 10)
    const u = n2 === 13 ? 3 : 2, t2 = r.slice(10)
    s.theta2 = Array.from({length: u}, (_, d) => t2.slice(3 * d, 3 * d + 3)); s.phi2 = t2.slice(3 * u)
    restored = true
  }
}

// ------------------------------------------------------------------ cameras
function idsFor(place: Place): string[] {
  const L = (...p: string[]) => scene.blocks.map(b => b.id).filter(id => p.some(q => id.startsWith(q)))
  switch (place) {
    case 'overview': return []
    case 'net': case 'bp': return L('L-')
    case 'netlow': return ['L-plate0', 'L-plate1', 'L-plate2', 'L-x', 'L-z0', 'L-z1', 'L-z2', 'L-h0', 'L-h1', 'L-h2', 'L-nx', 'L-nh0', 'L-nh1', 'L-nh2']
    case 'netmid': return ['L-plate1', 'L-plate2', 'L-plate3', 'L-z0', 'L-z1', 'L-z2', 'L-h0', 'L-h1', 'L-h2', 'L-w0', 'L-w1', 'L-w2', 'L-nh0', 'L-nh1', 'L-nh2']
    case 'nettop': return ['L-plate3', 'L-plate4', 'L-w0', 'L-w1', 'L-w2', 'L-y', 'L-mask', 'L-ny', 'L-h0', 'L-plate2']
    case 'roof': return ['L-plate4', 'L-y', 'L-mask', 'L-ny']
    case 'spine': return L('L-')
    case 'bench': return L('A-')
    case 'outputs': return ['I-oplate', 'I-o0', 'I-o1']
    case 'surface': return ['I-y', 'I-splate', 'I-h0', 'I-h1', 'I-h2', 'I-hplate']
    case 'xor': return ['I-y', 'I-splate', 'I-h0', 'I-h1']
    case 'inputs': return L('I-')
    case 'ua': return ['U-fit', 'U-plate', 'U-gd']
    case 'uaerr': return ['U-fit', 'U-err', 'U-cplate', 'U-plate']
    case 'gd': return ['U-fit', 'U-gd', 'U-runs', 'U-plate', 'U-cplate']
    case 'deep': return ['D-plate0', 'D-plate1', 'D-plate2', 'D-h0', 'D-h1', 'D-h2', 'D-y1', 'D-y2', 'D-f2', 'D-f2plate']
    case 'matrices': return ['D-W0', 'D-b0', 'D-W1', 'D-b1', 'D-W2', 'D-b2', 'D-mplate', 'D-y1', 'D-y2', 'D-plate1', 'D-plate2']
    case 'saw': return ['D-saw', 'D-splate', 'D-count']
  }
}
function views() {
  for (const l of lessons) {
    if (l.place === 'overview') {Object.assign(l.view, overview, {ids: undefined, focus: undefined}); continue}
    const [direction, padding] = directions[l.place]
    const ids = idsFor(l.place)
    // the spine view and the backprop view also light the graph's arrows
    const focus = l.place === 'spine' || l.place === 'bp' || l.place.startsWith('net') ? [...ids, ...scene.paths.map(p => p.id)] : undefined
    Object.assign(l.view, {ids, direction, padding, focus})
    l.sweep = []
  }
}
for (const [i, l] of lessons.entries()) {
  l.onTime = f => {
    if (!f || current !== i) return
    if (l.drive === 'probe') update({xi: Math.min(40, Math.floor(f * 41))})
    if (l.drive === 'D') update({D: Math.min(40, 1 + Math.floor(f * 40))})
    if (l.drive === 'K') update({K: Math.min(3, 1 + Math.floor(f * 3))})
    if (l.drive === 'stage') update({stage: Math.min(4, Math.floor(f * 5))})
    if (l.drive === 'runs') update({run: Math.min(19, Math.floor(f * 20))})
  }
}
let update = (_: Partial<State>) => {}

const app = mount({
  title: 'Neural networks', number: '12', chapters, questions, state, overview,
  home: location.pathname.includes('/review/site/') ? '../../../../offline/index.html' : undefined,
  theme: {accent: TEAL, sky: '#F3EFE6', panel: '#FBF9F4', family: TEAL, flow: TEAL},
  legend: [[TEAL, 'Active unit · joint · route']]
}, ({world, dock, refresh}) => {
  const root = dock.closest('main')!
  const brand = root.querySelector('.brand')
  if (brand?.lastChild) brand.lastChild.textContent = 'Unit 3'
  const miniBtn = button(dock, '', () => {world.onFree?.(); world.frame(overview)}, 'locator')
  miniBtn.title = 'Frame the whole map'
  const mini = el('canvas', miniBtn)
  mini.width = 380; mini.height = 210
  const lab = el('div', dock, 'lab'), bar = el('div', lab, 'row'), controls = el('div', lab, 'row controls')
  const status = el('div', lab, 'feedback')
  overlay(world, () => ({scene, s, lens}), mini, title => app.go(lessons.findIndex(l => l.title === title)))
  const stations: [string, string][] = [['Activation functions', 'Why bend at all?'], ['The shallow network', 'Three lines'], ['Activation pattern', 'Activation pattern'],
    ['Forward pass by hand', 'Follow one input up'], ['Two inputs', 'Two inputs: planes and creases'], ['XOR', 'XOR: one line is not enough'],
    ['Universal approximation', 'One unit, one more piece'], ['Going deep', 'Feed one network into another'], ['Hyperparameters', 'Matrices and hyperparameters'],
    ['Training', 'Exists is not found'], ['Backpropagation preview', 'Preview: the chain rule runs backwards']]
  const jump = choose(bar, 'Jump to a place', ['Go to…', ...stations.map(t => t[0])], 0, i => {
    if (i) app.go(lessons.findIndex(l => l.title === stations[i - 1][1])); jump.selectedIndex = 0
  })
  const caption = el('span', bar, 'sentence')
  button(bar, 'Reset', () => {const l = lessons[current]; Object.assign(s, initial(), l.defaults); presetParams(); redraw(); widgets(); extraRefresh()})
  const appearance = world.appearance.bind(world)
  world.appearance = m => {night = m === 'night'; appearance(m); if (current >= 0) redraw()}

  let links: string[] = []
  const previous = new Map<string, string>()
  const signature = (b: Block) => JSON.stringify([b.at, b.size, b.thickness, b.shape, b.cols, b.gap, Array.from(b.values),
    Array.from(b.values, (v, i) => b.tint?.(i, v)), Array.from(b.values, (v, i) => b.height?.(i, v))])
  function redraw() {
    scene = build(s, night)
    views()
    const keep = new Set(scene.paths.map(p => p.id))
    for (const id of links) if (!keep.has(id)) world.remove(id)
    links = [...keep]
    const blocks = new Set(scene.blocks.map(b => b.id))
    for (const id of world.ids()) if (!blocks.has(id)) {world.remove(id); previous.delete(id)}
    const versions = (world as unknown as {blocks: Map<string, {spec: Block}>}).blocks
    for (const b of scene.blocks) {
      const sig = signature(b)
      b.version = previous.get(b.id) === sig ? versions.get(b.id)?.spec.version : {}
      previous.set(b.id, sig)
      world.block(b)
    }
    for (const p of scene.paths) world.path(p)
    refresh()
  }
  update = change => {
    if (!Object.entries(change).some(([k, v]) => s[k as keyof State] !== v)) return
    Object.assign(s, change); redraw(); ui()
  }
  function presetParams() {
    if (s.preset) {s.theta2 = D.xor.theta.map(r => [...r]); s.phi2 = [...D.xor.phi]}
    else {s.theta2 = D.plane.theta.map(r => [...r]); s.phi2 = [...D.plane.phi]}
    s.w2 = Math.min(s.w2, s.theta2.length * 3 + s.phi2.length - 1)
  }

  // ---------------------------------------------------------------- the dock
  const PNAMES = ['ϕ₀', 'ϕ₁', 'ϕ₂', 'ϕ₃', 'θ₁₀', 'θ₁₁', 'θ₂₀', 'θ₂₁', 'θ₃₀', 'θ₃₁']
  const getP = (k: number) => k < 4 ? s.phi[k] : s.theta[Math.floor((k - 4) / 2)][(k - 4) % 2]
  function setP(k: number, v: number) {
    const th = s.theta.map(r => [...r]), ph = [...s.phi]
    if (k < 4) ph[k] = v; else th[Math.floor((k - 4) / 2)][(k - 4) % 2] = v
    s.theta = th; s.phi = ph; redraw(); ui()
  }
  const W2NAMES = () => [...s.theta2.flatMap((_, d) => ['θ' + sub(d + 1) + '₀', 'θ' + sub(d + 1) + '₁', 'θ' + sub(d + 1) + '₂']), ...s.phi2.map((_, i) => 'ϕ' + sub(i))]
  const getW2 = (k: number) => k < s.theta2.length * 3 ? s.theta2[Math.floor(k / 3)][k % 3] : s.phi2[k - s.theta2.length * 3]
  function setW2(k: number, v: number) {
    const th = s.theta2.map(r => [...r]), ph = [...s.phi2]
    if (k < th.length * 3) th[Math.floor(k / 3)][k % 3] = v; else ph[k - th.length * 3] = v
    s.theta2 = th; s.phi2 = ph; redraw(); ui()
  }
  function widgets() {
    const l = lessons[current], g = l.place
    controls.replaceChildren(); status.replaceChildren()
    const sync: (() => void)[] = []
    const note = (f: () => string) => sync.push(() => status.textContent = f())
    const btn = (t: string, run: () => void, title = '') => {const b = button(controls, t, run); if (title) b.title = b.ariaLabel = title; return b}
    function sel(label: string, items: () => string[], get: () => number, set: (i: number) => void) {
      const e = choose(controls, label, items(), get(), set)
      sync.push(() => {const it = items(); if (e.options.length !== it.length || [...e.options].some((o, i) => o.text !== it[i])) {e.replaceChildren(); it.forEach(t => e.add(new Option(t)))} e.selectedIndex = get()})
      return e
    }
    function dial(label: string, get: () => number, set: (v: number) => void, min: number, max: number, step: number, format = (v: number) => String(v)) {
      const e = slider(controls, label, get(), min, max, step, set, format)
      sync.push(() => {e.value = String(get()); (e.previousElementSibling as HTMLOutputElement).value = format(get())})
      return e
    }
    const actSel = () => sel('Activation function', () => ACTS.map(a => ACT_NAME[a]), () => s.act, i => update({act: i}))
    caption.textContent = l.title
    if (g.startsWith('net') || g === 'roof' || g === 'spine' || g === 'overview') {
      actSel()
      sel('Parameter to edit', () => PNAMES, () => s.param, i => {s.param = i; ui()})
      dial('', () => getP(s.param), v => setP(s.param, v), -2, 2, .01, v => f2s(v))
      dial('x', () => s.xi, v => update({xi: v}), 0, 40, 1, v => num(XS[v]))
      if (l.title === 'Many settings, one function') btn('Rescale unit 1 (×2, ϕ₁ ÷ 2)', () => {s.theta = s.theta.map((r, d) => d ? r : r.map(v => v * 2)); s.phi = s.phi.map((v, i) => i === 1 ? v / 2 : v); redraw(); ui()})
      note(() => {
        const r = scene.fwd
        const a = actOf(s)
        return (a === 'none' ? 'no activation: one straight line, no joints' : scene.regions !== null ? scene.regions + ' linear region' + (scene.regions > 1 ? 's' : '') + ' · joints ' + (scene.table.joints.filter(j => j > 0 && j < 2).map(j => f3(j, 3)).join(', ') || 'none') :
          ACT_NAME[a] + (a === 'step' ? ': a staircase, one jump per unit' : a === 'square' ? ': a parabola, whatever the weights' : ': smooth, no sharp joints')) +
          '   /   x = ' + num(XS[s.xi]) + ': z = ' + r.z.map(v => f3(v)).join(', ') + '  h = ' + r.h.map(v => f3(v)).join(', ') + '  y = ' + f3(r.y)
      })
    } else if (g === 'bench') {
      actSel()
      note(() => 'In use on every network of the map: ' + ACT_NAME[actOf(s)] + '   /   roof of the shallow network: ' + (scene.regions !== null ? scene.regions + ' linear region' + (scene.regions > 1 ? 's' : '') : 'no straight pieces'))
    } else if (g === 'bp') {
      actSel()
      btn('◀', () => update({stage: Math.max(0, s.stage - 1)}), 'Previous stage')
      dial('Stage', () => s.stage, v => update({stage: v}), 0, 4, 1, v => ['forward', '∂L/∂y', '∂L/∂ϕ', '∂L/∂z', '∂L/∂θ'][v])
      btn('▶', () => update({stage: Math.min(4, s.stage + 1)}), 'Next stage')
      dial('x', () => s.bxi, v => update({bxi: v}), 0, 40, 1, v => num(XS[v]))
      dial('t', () => s.bt, v => update({bt: v}), -1, 1, .05, v => f2s(v))
      btn('Take one gradient step (α = 0.05)', () => {const st = gdStep(XS[s.bxi], s.bt, actOf(s), s.theta, s.phi, .05); s.theta = st.theta; s.phi = st.phi; s.steps++; redraw(); ui()})
      note(() => {const g2 = scene.bp; return 'y = ' + f3(g2.y) + '   L = ' + f3(g2.loss, 4) + '   ∂L/∂y = ' + f3(g2.dy) + '   /   steps taken ' + s.steps})
    } else if (['outputs', 'surface', 'xor', 'inputs'].includes(g)) {
      actSel()
      sel('Two-input network', () => ['Surface (Fig. 3.8 style, 3 units)', 'XOR (2 units, trained)'], () => s.preset, i => {s.preset = i; presetParams(); redraw(); widgets()})
      sel('Weight to edit', W2NAMES, () => s.w2, i => {s.w2 = i; ui()})
      dial('', () => getW2(s.w2), v => setW2(s.w2, v), -3, 3, .01, v => f2s(v))
      note(() => (actOf(s) === 'none' ? 'no activation: one flat plane, no creases' : scene.regions2 !== null ? scene.regions2 + ' regions (patterns ' + scene.patterns.map(p => p.key).join(' ') + ')' : ACT_NAME[actOf(s)] + ': a smooth surface, no flat facets') +
        (s.preset ? '   /   XOR points right: ' + Math.round(scene.xorAcc * 100) + '% of 60' : '   /   7 is the most three lines can make'))
    } else if (g === 'ua' || g === 'uaerr') {
      dial('Hidden units D', () => s.D, v => update({D: v}), 1, 40, 1)
      note(() => s.D + ' units · ' + (s.D + 1) + ' knots · largest error ' + f3(scene.chordErr, 4) + '   /   ' + paramCount(1, s.D, 1) + ' parameters')
    } else if (g === 'gd') {
      sel('Gradient-descent run', () => D.gd.runs.map((r, i) => 'Run ' + (i + 1) + ' · loss ' + r.loss.toFixed(4)), () => s.run, i => update({run: i}))
      dial('Construction D', () => s.D, v => update({D: v}), 1, 40, 1)
      note(() => {const r = D.gd.runs[s.run]; return 'run ' + (s.run + 1) + ': loss ' + r.loss.toFixed(5) + ', ' + r.dead + ' of 10 units dead   /   construction with 10 units: ' + D.gd.chord_loss.toFixed(5) + '   /   ' + D.gd.worse + ' of 20 runs worse'})
    } else if (g === 'deep' || g === 'matrices') {
      actSel()
      note(() => 'first network 3 pieces → composed 9 pieces · 6 hidden units, 2 layers   /   Ω₀ 3×1, Ω₁ 3×3, Ω₂ 1×3 · ' + (3 + 3 + 9 + 3 + 3 + 1) + ' parameters')
    } else if (g === 'saw') {
      dial('Sawtooths chained K', () => s.K, v => update({K: v}), 1, 3, 1)
      note(() => s.K + ' sawtooth' + (s.K > 1 ? 's chained' : '') + ' → ' + scene.saw + ' pieces (4^K)   /   286 parameters: shallow ≤ 96 regions, deep 10×5 ≤ 60,466,176')
    }
    ui = () => {sync.forEach(f => f()); extraSync()}
    ui()
  }
  const f2s = (v: number) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2)

  // ---------------------------------------------------------------- the panel: checkers
  let extraSync = () => {}, extraHost: HTMLElement | undefined
  function extraRefresh() {if (extraHost) {extraHost.replaceChildren(); panel(extraHost)}}
  function field(box: HTMLElement, label: string) {const w = el('label', box, 'field', label); const i = el('input', w); i.inputMode = 'decimal'; return i}
  const close = (inp: HTMLInputElement, v: number, tol = .006) => {
    const t = inp.value.trim().replace('−', '-'); const x = Number(t)
    const ok = t !== '' && Number.isFinite(x) && Math.abs(x - v) <= tol
    inp.classList.toggle('ok', ok); inp.classList.toggle('bad', !ok); return ok
  }
  function panel(host: HTMLElement) {
    extraSync = () => {}
    const l = lessons[current]
    if (l.check === 'forward') {
      const box = el('div', host, 'checker')
      el('p', box, 'hint', 'Forward pass by hand on the building’s ten parameters. Pick x, fill in every number (3 decimals are enough), then check.')
      const xs = [.25, .75, 1.25, 1.75]
      const pick = choose(box, 'x for the exercise', xs.map(x => 'x = ' + x), 1, i => {update({xi: Math.round(xs[i] / .05)}); out.textContent = ''})
      void pick
      const grid = el('div', box, 'fields')
      const z = [0, 1, 2].map(d => field(grid, 'z' + sub(d + 1)))
      const h = [0, 1, 2].map(d => field(grid, 'h' + sub(d + 1)))
      const y = field(grid, 'y')
      const out = el('div', box, 'verdict')
      button(box, 'Check my forward pass', () => {
        const r = shallow(XS[s.xi], actOf(s), s.theta, s.phi)
        const good = [...z.map((f, d) => close(f, r.z[d])), ...h.map((f, d) => close(f, r.h[d])), close(y, r.y)]
        out.replaceChildren()
        const n = good.filter(Boolean).length
        el('p', out, n === 7 ? 'ok' : 'bad', n === 7 ? 'All seven right.' : n + ' of 7 right. Wrong boxes are outlined in vermilion.')
        el('p', out, '', 'At x = ' + num(XS[s.xi]) + ' with ' + ACT_NAME[actOf(s)] + ': z = ' + r.z.map(v => f3(v, 4)).join(', ') + '; h = ' + r.h.map(v => f3(v, 4)).join(', ') + '; y = ' + num(s.phi[0]) + ' + ' + r.w.map(v => f3(v, 4)).join(' + ') + ' = ' + f3(r.y, 4) + '.')
      }, 'primary')
    } else if (l.check === 'count') {
      const box = el('div', host, 'checker')
      el('p', box, 'hint', 'Count the parameters and the most regions (Zaslavsky) of a shallow ReLU network.')
      const task = {Di: 2, D: 4, Do: 3}
      const t = el('p', box, 'task')
      const show = () => t.textContent = 'Dᵢ = ' + task.Di + ' inputs, D = ' + task.D + ' hidden units, D_o = ' + task.Do + ' outputs'
      show()
      button(box, 'New network', () => {task.Di = 1 + Math.floor(Math.random() * 4); task.D = 2 + Math.floor(Math.random() * 6); task.Do = 1 + Math.floor(Math.random() * 3); show(); out.textContent = ''; pc.value = rg.value = ''})
      const grid = el('div', box, 'fields')
      const pc = field(grid, 'parameters'), rg = field(grid, 'max regions')
      const out = el('div', box, 'verdict')
      button(box, 'Check', () => {
        const P = paramCount(task.Di, task.D, task.Do), Rn = zaslavsky(task.D, task.Di)
        const a = close(pc, P, 0), b = close(rg, Rn, 0)
        out.replaceChildren()
        el('p', out, a ? 'ok' : 'bad', 'Parameters: (Dᵢ + 1)·D + (D + 1)·D_o = ' + (task.Di + 1) + '·' + task.D + ' + ' + (task.D + 1) + '·' + task.Do + ' = ' + P + '.')
        el('p', out, b ? 'ok' : 'bad', 'Max regions: Σ_{j=0}^{' + Math.min(task.Di, task.D) + '} C(' + task.D + ', j) = ' + Rn + (task.Di >= task.D ? ' = 2^D, since every unit can cut its own axis.' : '.'))
      }, 'primary')
    } else if (l.check === 'gradient') {
      const box = el('div', host, 'checker')
      el('p', box, 'hint', 'One gradient by hand, on the example in the dock (x and t). Loss L = (y − t)².')
      const grid = el('div', box, 'fields')
      const dy = field(grid, '∂L/∂y'), dp = field(grid, '∂L/∂ϕ₁'), dt = field(grid, '∂L/∂θ₁₁')
      const out = el('div', box, 'verdict')
      button(box, 'Check my gradients', () => {
        const g = backprop(XS[s.bxi], s.bt, actOf(s), s.theta, s.phi)
        const ok = [close(dy, g.dy, .01), close(dp, g.dphi[1], .01), close(dt, g.dtheta[0][1], .01)]
        out.replaceChildren()
        el('p', out, ok.every(Boolean) ? 'ok' : 'bad', ok.filter(Boolean).length + ' of 3 right.')
        el('p', out, '', 'y = ' + f3(g.y, 4) + ', so ∂L/∂y = 2(y − t) = ' + f3(g.dy, 4) + '. ∂L/∂ϕ₁ = ∂L/∂y · h₁ = ' + f3(g.dy, 4) + ' × ' + f3(g.h[0], 4) + ' = ' + f3(g.dphi[1], 4) +
          '. ∂L/∂θ₁₁ = ∂L/∂y · ϕ₁ · a′(z₁) · x = ' + f3(g.dy, 4) + ' × ' + num(s.phi[1]) + ' × ' + (g.z[0] > 0 ? '1' : '0') + ' × ' + num(XS[s.bxi]) + ' = ' + f3(g.dtheta[0][1], 4) + '.')
      }, 'primary')
    }
    extraSync()
  }

  for (const [i, l] of lessons.entries()) l.extra = host => {
    const pin = (world as unknown as {selected?: unknown}).selected
    if (!restored && !pin && current !== i) {Object.assign(s, initial(), l.defaults); presetParams()}
    restored = false; current = i
    lens.clear(); l.lens.forEach(x => lens.add(x))
    redraw(); widgets()
    extraHost = host; panel(host)
  }
  redraw()
})
void app
