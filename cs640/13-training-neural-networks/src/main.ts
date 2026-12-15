import * as T from 'three'
import {mount, button, el, choose, slider, toggle, type Ref} from '../../../engine/index.ts'
import type {View} from '../../../engine/types.ts'
import {Scene, initial, LR, GB, MLP, BERN, lin, gab, FAM, hue, optStyle, type State} from './scene.ts'
import {lessons, chapters, views, type Lesson} from './study.ts'
import {questions} from './quiz.ts'
import {overlay} from './overlay.ts'
import {optimize, lossAt, meanLoss, mse, popLoss, fmt, OPT_NAME, OPTS, mulberry, sig, type Opt} from './model.ts'
import type {Hover} from './layer.ts'
import './style.css'

document.body.classList.add('tnn13')
const overview: View = {direction: [0, 1, 1], padding: 1.07}
const s = initial()
let sc: Scene, current = -1, restored = false
let paint: (what: string[]) => void = () => {}, update: (c: Partial<State>) => void = () => {}
const keys = Object.keys(s) as (keyof State)[]

const state = {
  encode: () => JSON.stringify(keys.map(k => s[k])),
  restore: (v: string) => {
    try {
      const a = JSON.parse(v)
      if (!Array.isArray(a) || a.length !== keys.length) return
      const next = {...s} as Record<string, unknown>
      keys.forEach((k, i) => {if (typeof a[i] === typeof s[k] && Array.isArray(a[i]) === Array.isArray(s[k])) next[k] = a[i]})
      const n = next as State
      n.bSet = n.bSet.filter(o => OPTS.includes(o)); n.gSet = n.gSet.filter(o => OPTS.includes(o))
      if (!n.bSet.length) n.bSet = ['gd']
      if (!n.gSet.length) n.gSet = ['gd']
      n.depth = Math.max(2, Math.min(20, Math.round(n.depth))); n.rows = Math.max(1, Math.min(1200, Math.round(n.rows)))
      n.H = [4, 8, 16, 32].includes(n.H) ? n.H : 16; n.epochs = Math.max(0, Math.min(3000, Math.round(n.epochs)))
      n.graphI = Math.max(0, Math.min(27, Math.round(n.graphI)))
      Object.assign(s, n); restored = true
    } catch { /* ignore a malformed hash */ }
  }
}

// What each lesson looks at.
for (const l of lessons) {
  l.seconds ??= l.drive ? 50 : 30
  const v = views[l.place]
  l.view = l.place === 'overview' ? {...overview} : {ids: v.ids, direction: v.dir, padding: v.pad}
}
const driveMax = (l: Lesson) => l.drive === 'bT' ? s.bSteps : l.drive === 'gT' ? s.gSteps : l.drive === 'walkT' ? 600 : 1500
for (const [i, l] of lessons.entries()) {
  l.onTime = f => {
    if (!f || current !== i || !l.drive) return
    const k = Math.round(driveMax(l) * Math.pow(f, l.drive === 'train' ? 1.25 : 1.7))
    if (l.drive === 'train') {
      if (k < s.epochs) {sc.mlpReset(); s.epochs = 0}
      if (k > s.epochs) {sc.mlpTrain(k - s.epochs); paint(['mlp'])}
    } else update({[l.drive]: k})
  }
}

const sentences: Record<string, string> = {
  overview: 'Every point of a loss landscape is one model of the data in front of it; training is the walk across it.',
}

const app = mount({
  title: 'Training neural networks', number: '13', chapters, questions, state, overview,
  home: location.pathname.includes('/review/site/') ? '../../../../offline/index.html' : undefined,
  theme: {accent: FAM, sky: '#F3EFE6', panel: '#FBF9F4', family: FAM, flow: FAM},
  legend: [['#77726A', 'Gradient descent · data'], ['#3F7D4E', 'Momentum'], ['#1F4FD8', 'Adam'], ['#E2452B', 'Loss · error']]
}, ({world, dock, refresh}) => {
  const root = dock.closest('main')!
  const brand = root.querySelector('.brand')
  if (brand?.lastChild) brand.lastChild.textContent = 'Unit 3'
  const miniBtn = button(dock, '', () => {world.onFree?.(); world.frame(overview)}, 'locator')
  miniBtn.title = 'Frame the whole map'
  const mini = el('canvas', miniBtn)
  mini.width = 380; mini.height = 180
  const lab = el('div', dock, 'lab'), bar = el('div', lab, 'row'), controls = el('div', lab, 'row controls')
  const status = el('div', lab, 'feedback')
  sc = new Scene(world, s, refresh, (which, p) => {
    if (which === 'bowl') update({bStart: p, bT: s.bSteps}); else {sc.walk = []; update({gStart: p, gT: s.gSteps})}
  })
  const zoneStep = ['Data, losses, landscapes, walkers', 'Likelihood', 'Walk downhill', 'Many valleys', 'Train a network, watch the gap']
  overlay(world, sc, mini, z => app.go(lessons.findIndex(l => l.title === (z === 0 ? 'How wrong is a line?' : zoneStep[z]))))
  const jumps: [string, string][] = [['Learning', 'Learning is picking a function'], ['Likelihood', 'Likelihood'], ['Underflow', 'Products underflow'], ['Cross-entropy', 'Binary labels: Bernoulli'],
    ['Gradient descent', 'Walk downhill'], ['Learning rate', 'Too small, too large'], ['Rugged landscape', 'A model with two knobs'], ['SGD walkers', 'Noise that helps'],
    ['Momentum · Adam', 'Adam'], ['Vanishing gradients', 'Adam evens out the layers'], ['Overfitting', 'Train a network, watch the gap'], ['Weight decay', 'Other costs: weight decay']]
  const jump = choose(bar, 'Jump to a place', ['Go to…', ...jumps.map(j => j[0])], 0, i => {
    if (i) app.go(lessons.findIndex(l => l.title === jumps[i - 1][1])); jump.selectedIndex = 0
  })
  const caption = el('span', bar, 'sentence')
  button(bar, 'Reset', () => {enter(lessons[current], true); widgets(); extraRefresh()})
  const appearance = world.appearance.bind(world)
  world.appearance = m => {appearance(m); sc.setMode(m)}

  // ---------------------------------------------------------------- hover and click on the custom layer
  const B = world as unknown as {pick: (x: number, y: number) => Ref | undefined, labels: {x: number, y: number, w: number, id: string}[],
    blocks: Map<string, {mesh: T.InstancedMesh}>, cam: T.PerspectiveCamera, w: number, h: number}
  const enginePick = B.pick.bind(world)
  let hovered: {hover: Hover, click?: () => void} | undefined
  const ray = new T.Raycaster()
  B.pick = (x, y) => {
    const label = B.labels.find(l => x >= l.x && x <= l.x + l.w && Math.abs(y - l.y) < 14)
    if (label) return {id: label.id}
    const ref = enginePick(x, y)
    const mine = sc.layer.pick(x, y)
    let use = !!mine
    if (mine && ref) {
      const e = B.blocks.get(ref.id)
      if (e) {
        ray.setFromCamera(new T.Vector2(2 * x / B.w - 1, 1 - 2 * y / B.h), B.cam)
        const d = ray.intersectObject(e.mesh, false)[0]?.distance ?? Infinity
        use = mine.hit.distance < d - .05
      }
    }
    if (use && mine) {
      const hv = mine.it.hover?.(mine.hit)
      if (hv) {
        const hit = mine.hit
        hovered = {hover: hv, click: mine.it.click ? () => mine.it.click!(hit) : undefined}
        return {id: '~' + mine.hit.object.name, index: mine.hit.instanceId}
      }
    }
    return ref
  }
  const info = world.info.bind(world)
  world.info = r => {
    if (!r.id.startsWith('~')) return info(r)
    if (!hovered) return
    const h = hovered.hover
    return {label: h.title, source: h.source, name: h.title.split(' · ')[0], value: h.value, how: h.how, inputs: undefined}
  }
  const label = world.label.bind(world)
  world.label = id => id.startsWith('~') ? hovered?.hover.title ?? '' : label(id)
  const select = world.onSelect
  world.onSelect = r => {
    if (r.id.startsWith('~')) {hovered?.click?.(); return}
    select?.(r)
  }

  // ---------------------------------------------------------------- state changes
  const parts: Record<string, string[]> = {
    t0: ['z1', 'z2', 'bowl'], t1: ['z1', 'z2', 'bowl'], bells: ['z1', 'z2'], test: ['z1'], family: ['z1'], truth: ['z1'], resid: ['z1'], decomp: ['z1'],
    rows: ['z2'], soft: ['z2'], softY: ['z2'], bern: ['z2'],
    bStart: ['bowl'], bSet: ['bowl'], bT: ['bowl'], bSteps: ['bowl'], bA: ['bowl'], bBatch: ['bowl'], beta: ['bowl', 'gab'], grad: ['bowl'],
    gStart: ['gab', 'walk', 'graph'], gSet: ['gab', 'graph'], gT: ['gab', 'graph'], gSteps: ['gab'], gA: ['gab', 'walk'], gBatch: ['gab', 'walk'], gSeed: ['gab'],
    walkers: ['walk'], walkT: ['walk'], decay: ['gab', 'walk'], marks: ['gab'], graphI: ['graph'], graphBack: ['graph'],
    H: ['mlp'], lam: ['mlp'], mlr: ['mlp'], mbatch: ['mlp'], mopt: ['mlp'], epochs: ['mlp'], val: ['mlp'],
    act: ['deep'], depth: ['deep'], adamRow: ['deep'], slice: []
  }
  paint = what => {
    const w = new Set(what)
    if (w.has('z1')) sc.zone1()
    if (w.has('z2')) sc.zone2()
    if (w.has('bowl')) sc.bowlRace()
    if (w.has('gab')) sc.gabRace()
    if (w.has('walk')) sc.walkers()
    if (w.has('graph') || w.has('gab')) sc.graph()
    if (w.has('mlp')) sc.mlpDraw()
    if (w.has('deep')) sc.deepDraw()
    refresh(); ui()
  }
  /** The line on the board follows the lead walker on the bowl. */
  function follow() {
    const o = s.bSet[s.bSet.length - 1], r = optimize(lin, sc.spec('bowl', o))
    const k = Math.min(s.bT, r.n), a = r.path[2 * k], b = r.path[2 * k + 1]
    if (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) < 50 && Math.abs(b) < 50) {s.t0 = a; s.t1 = b}
  }
  update = change => {
    const changed = (Object.keys(change) as (keyof State)[]).filter(k => JSON.stringify(s[k]) !== JSON.stringify(change[k]))
    if (!changed.length) return
    Object.assign(s, change)
    const what = new Set(changed.flatMap(k => parts[k] ?? []))
    if (changed.some(k => ['gA', 'gBatch', 'gStart', 'decay'].includes(k))) sc.walk = []
    if (changed.some(k => ['H', 'lam', 'mlr', 'mbatch', 'mopt'].includes(k))) retrain()
    if (changed.some(k => k[0] === 'b' && k !== 'bells' && k !== 'bern' || k === 'beta') && !('t0' in change)) {follow(); what.add('z1'); what.add('z2')}
    paint([...what])
  }
  function retrain() {const n = s.epochs; sc.mlpReset(); if (n) sc.mlpTrain(n)}
  function enter(l: Lesson, reset = false) {
    if (reset || !restored) {
      const keep = {gSeed: s.gSeed}
      Object.assign(s, initial(), l.set ?? {})
      if (!l.set || !('gSeed' in l.set)) s.gSeed = keep.gSeed
      // A driven step rests on its finished state; pressing play replays it from zero.
      if (l.drive === 'bT') s.bT = s.bSteps
      if (l.drive === 'gT') s.gT = s.gSteps
      if (l.drive === 'walkT') s.walkT = 600
      if (l.drive === 'train') s.epochs = 1500
    }
    restored = false
    sc.walk = []
    const target = s.epochs
    sc.mlpReset(); if (target) sc.mlpTrain(target)
    if (!l.set || !('t0' in l.set)) follow()
    sc.all()
  }

  // ---------------------------------------------------------------- the dock
  let ui = () => {}
  function widgets() {
    const l = lessons[current], g = l.place
    controls.replaceChildren(); status.replaceChildren()
    const sync: (() => void)[] = []
    const note = (f: () => string) => sync.push(() => status.textContent = f())
    const btn = (t: string, run: () => void, title = '') => {const b = button(controls, t, run); if (title) b.title = b.ariaLabel = title; return b}
    function sel<V>(label: string, items: [string, V][], get: () => V, set: (v: V) => void) {
      const idx = () => Math.max(0, items.findIndex(([, v]) => JSON.stringify(v) === JSON.stringify(get())))
      const e = choose(controls, label, items.map(i => i[0]), idx(), i => set(items[i][1]))
      sync.push(() => e.selectedIndex = idx()); return e
    }
    function dial(label: string, get: () => number, set: (v: number) => void, min: number, max: () => number, step: number, format = (v: number) => String(v)) {
      const e = slider(controls, label, get(), min, max(), step, set, format)
      sync.push(() => {e.max = String(max()); e.value = String(get()); (e.previousElementSibling as HTMLOutputElement).value = format(get())})
      return e
    }
    function flag(label: string, get: () => boolean, set: (on: boolean) => void) {
      const t = toggle(controls, label, get(), set)
      t.classList.add('flag')
      sync.push(() => t.setAttribute('aria-pressed', String(get())))
    }
    caption.textContent = sentences[g] ?? l.title
    const theta = () => {
      dial('θ0', () => s.t0, v => update({t0: v}), -1, () => 1.9, .01, v => fmt(v, 2))
      dial('θ1', () => s.t1, v => update({t1: v}), -.7, () => 2.2, .01, v => fmt(v, 2))
    }
    if (g === 'overview') {
      note(() => 'Hover anything for its value and where it comes from. Click a numbered zone to go there. Drag to orbit, scroll to zoom.')
    } else if (['board', 'tt', 'decomp', 'boardBowl'].includes(g)) {
      theta()
      btn('Least-squares fit', () => update({t0: LR.fit[0], t1: LR.fit[1]}), 'The line with the lowest training loss')
      btn('ĥ: 10 GD steps', () => update({t0: LR.hhat[0], t1: LR.hhat[1]}), 'Gradient descent, α = 0.5, 10 steps from the start')
      flag('Test points', () => s.test, on => update({test: on}))
      flag('True mean f*', () => s.truth, on => update({truth: on}))
      flag('Candidate lines', () => s.family, on => update({family: on}))
      note(() => {
        const tr = mse(s.t0, s.t1, LR.x, LR.y), te = mse(s.t0, s.t1, LR.xt, LR.yt), pop = popLoss(s.t0, s.t1)
        return 'h(x) = ' + fmt(s.t0, 3) + ' + ' + fmt(s.t1, 3) + 'x   /   L_train ' + fmt(tr, 4) + '   /   L_test ' + fmt(te, 4) + '   /   L_pop ' + fmt(pop, 4) + '   /   J = L_train / 2 = ' + fmt(tr / 2, 4)
      })
    } else if (g === 'bells' || g === 'lik') {
      sel('Noise model', [['No bells', 0], ['Constant σ (homoscedastic)', 1], ['σ grows with x (heteroscedastic)', 2]], () => s.bells, v => update({bells: v as 0 | 1 | 2}))
      theta()
      btn('Least-squares fit', () => update({t0: LR.fit[0], t1: LR.fit[1]}))
      note(() => {
        const het = s.bells === 2
        let nll = 0, prod = 1
        LR.x.forEach((x, i) => {
          const m = het ? LR.het[0] + LR.het[1] * x : s.t0 + s.t1 * x, sd = het ? Math.exp(LR.het[2] + LR.het[3] * x) : LR.sigma
          const p = Math.exp(-((LR.y[i] - m) ** 2) / (2 * sd * sd)) / Math.sqrt(2 * Math.PI * sd * sd)
          prod *= p; nll -= Math.log(p)
        })
        return (het ? 'μ(x) = ' + fmt(LR.het[0], 3) + ' + ' + fmt(LR.het[1], 3) + 'x, σ(x) = exp(' + fmt(LR.het[2], 3) + ' + ' + fmt(LR.het[3], 3) + 'x)' : 'mean = the line, σ = ' + fmt(LR.sigma, 4)) +
          '   /   ∏ P(yᵢ) = ' + prod.toPrecision(4) + '   /   NLL = Σ −log P = ' + fmt(nll, 3)
      })
    } else if (g === 'rule') {
      dial('Rows n', () => s.rows, v => update({rows: v}), 1, () => 1200, 1, v => v.toLocaleString())
      for (const n of [10, 100, 1000, 1074, 1075]) btn(n.toLocaleString(), () => update({rows: n}))
      note(() => {
        let prod = 1
        for (let i = 0; i < s.rows; i++) prod *= .5
        return 'n = ' + s.rows + '   /   0.5ⁿ in float64 = ' + (prod === 0 ? '0 (underflow)' : prod.toExponential(3)) + '   /   Σ log 0.5 = ' + fmt(s.rows * Math.log(.5), 2) + '   /   a million rows: 10^' + (-Math.round(1e6 * Math.log10(2))).toLocaleString() + ', log-sum ' + Math.round(1e6 * Math.log(.5)).toLocaleString()
      })
    } else if (g === 'bern' || g === 'soft') {
      dial('φ0', () => s.bern[0], v => update({bern: [v, s.bern[1]]}), -3, () => 3, .01, v => fmt(v, 2))
      dial('φ1', () => s.bern[1], v => update({bern: [s.bern[0], v]}), -1, () => 6, .01, v => fmt(v, 2))
      btn('ML fit', () => update({bern: [BERN.fit[0], BERN.fit[1]]}), 'Minimises the binary cross-entropy')
      ;[0, 1, 2].forEach(k => dial('z' + (k + 1), () => s.soft[k], v => {const z = [...s.soft] as [number, number, number]; z[k] = v; update({soft: z})}, -4, () => 4, .1, v => fmt(v, 1)))
      sel('True class', [['Class 1', 0], ['Class 2', 1], ['Class 3', 2]], () => s.softY, v => update({softY: v}))
      note(() => {
        let bce = 0
        BERN.x.forEach((x, i) => {const l = sig(s.bern[0] + s.bern[1] * x); bce -= BERN.y[i] ? Math.log(l) : Math.log(1 - l)})
        const ez = s.soft.map(Math.exp), Z = ez.reduce((a, b) => a + b)
        return 'BCE = ' + fmt(bce, 4) + ' (ML fit ' + fmt(BERN.fit[0], 3) + ', ' + fmt(BERN.fit[1], 3) + ')   /   softmax = (' + ez.map(e => fmt(e / Z, 3)).join(', ') + ')   /   CE = log Σ e^z − z_y = ' + fmt(Math.log(Z) - s.soft[s.softY], 4)
      })
    } else if (g === 'bowl' || g === 'terrains') {
      optimiserControls('bowl')
      flag('−∇J arrow', () => s.grad, on => update({grad: on}))
    } else if (g === 'gab' || g === 'gabBoard') {
      optimiserControls('gab')
      flag('256 SGD walkers', () => s.walkers, on => update({walkers: on, walkT: on ? 600 : s.walkT}))
      flag('LR schedule ×0.5 / 15 steps', () => s.decay, on => update({decay: on}))
      sel('Marks', [['No marks', 0], ['Minima', 1], ['Minima and saddles', 2]], () => s.marks, v => update({marks: v as 0 | 1 | 2}))
    } else if (g === 'graph') {
      dial('Data point', () => s.graphI + 1, v => update({graphI: v - 1}), 1, () => 28, 1)
      sel('Pass', [['Forward values', false], ['Backward: derivatives', true]], () => s.graphBack, v => update({graphBack: v}))
      dial('Step on the terrain', () => s.gT, v => update({gT: v}), 0, () => s.gSteps, 1)
      note(() => {
        const [a, b] = sc.gabParams(), m = meanLoss(gab, a, b)
        return 'φ = (' + fmt(a, 3) + ', ' + fmt(b, 3) + ')   /   L = ' + fmt(m.loss, 4) + '   /   ∇L = mean of 28 per-point gradients = (' + fmt(m.g0, 4) + ', ' + fmt(m.g1, 4) + ')'
      })
    } else if (g === 'net') {
      sel('Hidden units', [['H = 4', 4], ['H = 8', 8], ['H = 16', 16], ['H = 32', 32]], () => s.H, v => update({H: v}))
      sel('Weight decay', [['λ = 0', 0], ['λ = 0.001', .001], ['λ = 0.003', .003], ['λ = 0.01', .01], ['λ = 0.03', .03]], () => s.lam, v => update({lam: v}))
      sel('Optimiser', [['Adam', 'adam'], ['SGD', 'sgd'], ['Momentum', 'momentum']], () => s.mopt, v => update({mopt: v as State['mopt'], mlr: v === 'adam' ? .01 : .3}))
      sel('Learning rate', [['α = 0.003', .003], ['α = 0.01', .01], ['α = 0.03', .03], ['α = 0.1', .1], ['α = 0.3', .3], ['α = 1', 1]], () => s.mlr, v => update({mlr: v}))
      sel('Batch', [['Full batch (40)', 40], ['Batch 8', 8], ['Batch 1', 1]], () => s.mbatch, v => update({mbatch: v}))
      btn('+100 epochs', () => {sc.mlpTrain(100); paint(['mlp'])})
      btn('+500', () => {sc.mlpTrain(500); paint(['mlp'])})
      btn('Restart', () => {sc.mlpReset(); paint(['mlp'])})
      flag('Validation points', () => s.val, on => update({val: on}))
      note(() => {
        const tr = sc.curves.train, va = sc.curves.val, k = va.indexOf(Math.min(...va))
        return 'epoch ' + s.epochs + '   /   train BCE ' + fmt(tr[tr.length - 1], 4) + '   /   validation BCE ' + fmt(va[va.length - 1], 4) + '   /   best validation ' + fmt(va[k], 4) + ' at epoch ' + k * 5 + '   /   gap ' + fmt(va[va.length - 1] - tr[tr.length - 1], 3)
      })
    } else if (g === 'deep') {
      dial('Depth (hidden layers)', () => s.depth, v => update({depth: v}), 2, () => 20, 1)
      flag('Adam’s first step', () => s.adamRow, on => update({adamRow: on}))
      note(() => {
        const a = sc.deep.sigmoid.norms, r = sc.deep.relu.norms
        return 'sigmoid: first layer ' + a[0].toExponential(1) + ', last ' + a[a.length - 1].toExponential(1) + ' (×' + (a[a.length - 1] / a[0]).toExponential(0) + ')   /   ReLU: first ' + r[0].toExponential(1) + ', last ' + r[r.length - 1].toExponential(1)
      })
    }
    function optimiserControls(w: 'bowl' | 'gab') {
      const bowl = w === 'bowl', set = () => bowl ? s.bSet : s.gSet, race = bowl ? ['gd', 'momentum', 'sign', 'adam'] : ['gd', 'sgd', 'momentum', 'adam']
      const items: [string, Opt[]][] = [...OPTS.filter(o => bowl || o !== 'line').map(o => [OPT_NAME[o], [o]] as [string, Opt[]]), ['Race: ' + race.map(o => OPT_NAME[o as Opt].split(' ')[0]).join(' · '), race as Opt[]]]
      if (!items.some(([, v]) => JSON.stringify(v) === JSON.stringify(set()))) items.push([set().map(o => OPT_NAME[o]).join(' vs '), set()])
      sel('Optimiser', items, set, v => {update(bowl ? {bSet: v} : {gSet: v}); widgets()})
      const lead = () => set()[set().length - 1]
      if (set().length === 1) {
        const o = lead(), A = () => bowl ? s.bA : s.gA
        const lo = o === 'line' ? .5 : bowl ? .01 : .02, hi = o === 'line' ? 10 : bowl ? 1.4 : 6
        dial(o === 'line' ? 'Search bracket' : 'α', () => A()[o], v => update(bowl ? {bA: {...s.bA, [o]: v}} : {gA: {...s.gA, [o]: v}}), lo, () => hi, bowl ? .01 : .01, v => fmt(v, 2))
        if (bowl && o === 'sgd') dial('Batch', () => s.bBatch, v => update({bBatch: v}), 1, () => 12, 1)
        if (['momentum', 'nesterov', 'adam'].includes(o)) dial('β', () => s.beta, v => update({beta: v}), 0, () => .99, .01, v => fmt(v, 2))
      }
      if (!bowl) {
        dial('Batch', () => s.gBatch, v => update({gBatch: v}), 1, () => 28, 1)
        btn('New seed', () => update({gSeed: s.gSeed % 997 + 1}), 'Shuffle the batches differently')
      }
      btn('◀', () => update(bowl ? {bT: Math.max(0, s.bT - 1)} : {gT: Math.max(0, s.gT - 1)}), 'Previous step')
      dial('Step', () => bowl ? s.bT : s.gT, v => update(bowl ? {bT: v} : {gT: v}), 0, () => bowl ? s.bSteps : s.gSteps, 1)
      btn('▶', () => update(bowl ? {bT: Math.min(s.bSteps, s.bT + 1)} : {gT: Math.min(s.gSteps, s.gT + 1)}), 'Next step')
      btn('Reset start', () => {sc.walk = []; update(bowl ? {bStart: [LR.start[0], LR.start[1]]} : {gStart: [GB.start[0], GB.start[1]]})}, 'Back to the default start; click the surface to pick another')
      note(() => {
        const runs = bowl ? sc.bowlRuns : sc.gabRuns, P = bowl ? lin : gab, k = bowl ? s.bT : s.gT
        const parts = [...runs.entries()].map(([o, r]) => {
          const j = Math.min(k, r.n), a = r.path[2 * j], b = r.path[2 * j + 1]
          return OPT_NAME[o] + ' ' + (r.diverged && j >= r.n ? 'diverged' : fmt(lossAt(P, a, b), 4))
        })
        const r = runs.get(lead())
        const epoch = !bowl && r ? '   /   epoch ' + (1 + Math.floor(Math.min(k, r.n) * Math.min(28, s.gBatch) / 28)) : ''
        return 'step ' + k + epoch + '   /   ' + (bowl ? 'J ' : 'L ') + parts.join(' · ') + '   /   start (' + (bowl ? s.bStart : s.gStart).map(v => fmt(v, 2)).join(', ') + ') — click the surface to move it'
      })
    }
    ui = () => sync.forEach(f => f())
    ui()
  }

  // ---------------------------------------------------------------- the panel widgets
  let extraHost: HTMLElement | undefined
  function extraRefresh() {if (extraHost) {extraHost.replaceChildren(); panel(extraHost)}}
  function panel(host: HTMLElement) {
    const l = lessons[current]
    if (l.widget === 'checker') checker(host)
    if (l.widget === 'slide31') slide31(host)
    if (l.widget === 'epochs') epochs(host)
    if (l.widget === 'code' && l.place === 'bowl') code(host)
    if (l.widget === 'code' && l.place === 'rule') underflowTable(host)
  }
  function code(host: HTMLElement) {
    const box = el('div', host, 'box')
    el('div', box, 'boxhead', 'Slide 29, runnable as written')
    el('pre', box, 'code', 'repeat until the gradient is tiny:\n  predictions = model(params, X)\n  losses = loss(predictions, y)\n  gradients = d losses / d params\n  params = params − α · gradients')
    const k = s.bSteps, r = optimize(lin, sc.spec('bowl', 'gd'))
    const g = (t: number) => {const m = meanLoss(lin, r.path[2 * t], r.path[2 * t + 1]); return Math.hypot(m.g0, m.g1)}
    const p = el('p', box, 'small')
    const stop = Array.from({length: r.n + 1}, (_, t) => t).find(t => g(t) < 1e-3)
    p.textContent = 'On the bowl with α = ' + s.bA.gd + ': |∇J| starts at ' + fmt(g(0), 3) + ', is ' + fmt(g(Math.min(10, r.n)), 3) + ' after 10 steps' + (stop !== undefined ? ' and first drops below 0.001 at step ' + stop + '.' : ' and is still above 0.001 after ' + k + ' steps.')
  }
  function underflowTable(host: HTMLElement) {
    const box = el('div', host, 'box')
    el('div', box, 'boxhead', 'Computed in this browser (float64)')
    const t = el('table', box, 'nums'), h = el('tr', t)
    for (const c of ['rows', '∏ 0.5', 'Σ log 0.5']) el('th', h, '', c)
    for (const n of [10, 100, 1000, 1074, 1075, 1000000]) {
      let p = 1
      for (let i = 0; i < Math.min(n, 1100); i++) p *= .5
      const tr = el('tr', t)
      el('td', tr, '', n.toLocaleString()); el('td', tr, p === 0 ? 'bad' : '', p === 0 ? '0' : p.toExponential(2)); el('td', tr, '', fmt(n * Math.log(.5), 1))
    }
  }
  function slide31(host: HTMLElement) {
    const box = el('div', host, 'box')
    el('div', box, 'boxhead', 'L(φ) = φ₀², start φ₀ = 3')
    const row = el('div', box, 'buttons')
    const out = el('p', box, 'seq')
    const run = (a: number) => {
      const seq = [3]
      for (let i = 0; i < 7; i++) seq.push(seq[seq.length - 1] - a * 2 * seq[seq.length - 1])
      out.textContent = 'α = ' + a + ':  ' + seq.map(v => Math.abs(v) > 1e4 ? v.toExponential(1) : fmt(+v.toFixed(4), 4)).join(' → ') +
        (a === 1 ? '   flips sign forever' : a > 1 ? '   diverges' : a === .5 ? '   lands on 0 in one step' : '   converges')
    }
    for (const a of [.1, .5, .9, 1, 1.1]) button(row, 'α = ' + a, () => run(a))
    run(1)
  }
  function epochs(host: HTMLElement) {
    const box = el('div', host, 'box')
    el('div', box, 'boxhead', 'Iterations, batches, epochs (UDL problem 6.9)')
    const mk = (label: string, v: number) => {const w = el('label', box, 'field', label); const i = el('input', w); i.type = 'number'; i.value = String(v); i.min = '1'; return i}
    const N = mk('Training examples', 100), Bt = mk('Batch size', 20), I = mk('Iterations', 1000)
    const out = el('p', box, 'seq')
    const calc = () => {
      const n = +N.value, b = +Bt.value, it = +I.value
      if (!(n > 0 && b > 0 && it > 0)) {out.textContent = 'Enter positive numbers.'; return}
      const per = n / b
      out.textContent = per + ' iterations per epoch, so ' + it + ' iterations = ' + fmt(it / per, 2) + ' epochs.' + (Number.isInteger(per) ? '' : ' (The last batch of each epoch is smaller.)')
    }
    for (const i of [N, Bt, I]) i.oninput = calc
    calc()
  }
  // A fresh hand-computation each time: GD, momentum and Adam on L = aφ0² + bφ1².
  let seed = 1
  function checker(host: HTMLElement) {
    const r = mulberry(seed * 7919 + 13)
    const pick = <V,>(xs: V[]) => xs[Math.floor(r() * xs.length)]
    const a = pick([1, 2, 3]), b = pick([.5, 1, 2]), p0 = pick([-2, -1, 1, 2, 3]), p1 = pick([-3, -2, 1, 2, 4]), alpha = pick([.1, .05, .25]), beta = .9
    const g = [2 * a * p0, 2 * b * p1]
    const gd = [p0 - alpha * g[0], p1 - alpha * g[1]]
    const m1 = [(1 - beta) * g[0], (1 - beta) * g[1]], mom = [p0 - alpha * m1[0], p1 - alpha * m1[1]]
    const adam = [p0 - alpha * g[0] / (Math.abs(g[0]) + 1e-8), p1 - alpha * g[1] / (Math.abs(g[1]) + 1e-8)]
    const box = el('div', host, 'box checker')
    el('div', box, 'boxhead', 'L(φ) = ' + a + 'φ₀² + ' + b + 'φ₁²,   φ = (' + p0 + ', ' + p1 + '),   α = ' + alpha + ',   β = 0.9,   m₀ = 0')
    const ask: [string, number[]][] = [['∇L at φ', g], ['Gradient descent: new φ', gd], ['Momentum (UDL 6.11): m₁', m1], ['Momentum: new φ', mom], ['Adam, first step: new φ (ε ≈ 0)', adam]]
    const inputs = ask.map(([label]) => {
      const row = el('label', box, 'pair', label)
      const x = el('input', row), y = el('input', row)
      x.inputMode = y.inputMode = 'decimal'; x.placeholder = 'first'; y.placeholder = 'second'
      return [x, y]
    })
    const out = el('div', box, 'verdict')
    const buttons = el('div', box, 'buttons')
    button(buttons, 'Check', () => {
      out.replaceChildren()
      ask.forEach(([label, want], i) => {
        const got = inputs[i].map(e => Number(e.value.replace('−', '-')))
        const blank = inputs[i].some(e => e.value.trim() === '')
        const ok = !blank && got.every((v, j) => Math.abs(v - want[j]) < 1e-6 + 1e-3 * Math.abs(want[j]))
        el('p', out, blank ? '' : ok ? 'ok' : 'bad', label + ': ' + (blank ? 'left blank' : ok ? 'correct' : 'not quite') + ' — (' + want.map(v => fmt(+v.toFixed(6), 4)).join(', ') + ')')
      })
      el('p', out, 'small', 'Worked: ∇L = (2·' + a + '·' + p0 + ', 2·' + b + '·' + p1 + ') = (' + g.map(v => fmt(v, 3)).join(', ') + '). GD: φ − α∇L. Momentum: m₁ = 0.9·0 + 0.1·∇L, φ − α m₁. Adam: m̃ = m₁/(1 − 0.9) = ∇L and ṽ = v₁/(1 − 0.999) = ∇L², so the step is α·∇L/|∇L| = α per coordinate, against the sign.')
    }, 'primary')
    button(buttons, 'New problem', () => {seed++; extraRefresh()})
  }

  // ---------------------------------------------------------------- steps
  for (const [i, l] of lessons.entries()) l.extra = host => {
    const pin = (world as unknown as {selected?: unknown}).selected
    const same = current === i
    current = i
    if (!same && !pin) enter(l)
    widgets()
    extraHost = host; panel(host)
  }
  sc.mlpReset()
  sc.all()
})
// The engine sets its clock after setup; the custom layer follows focus and mode every frame.
const tick = app.world.tick
app.world.tick = dt => {tick?.(dt); sc.layer.sync()}
void hue; void optStyle; void MLP
