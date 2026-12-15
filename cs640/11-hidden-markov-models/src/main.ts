import {mount, button, el, choose, slider, toggle} from '../../../engine/index.ts'
import type {View, Block} from '../../../engine/types.ts'
import {build, initial, presets, trace, bwData, skipFn, trellisModel, sweepCells, DIARY8, HUE, type State, type Scene} from './scene.ts'
import {lessons, chapters, directions, type Place} from './study.ts'
import {questions} from './quiz.ts'
import {overlay} from './overlay.ts'
import {paper} from './paper.ts'
import {run, fmt, pct, clone, sample, parseDiary, STATES, NAMES, EISNER, type HMM} from './model.ts'
import './style.css'

document.body.classList.add('hmm11')
const overview: View = {direction: [0, .5, 1], padding: 1.04}
const s = initial()
let scene: Scene = build(s), restored = false, current = -1, night = false
let ui = () => {}, update = (_: Partial<State>) => {}

// ------------------------------------------------------------------ state in the URL
const ints: (keyof State)[] = ['preset', 'algo', 'fill', 'back', 'skip', 'cut', 'hl', 'kind', 'data', 'init', 'iter', 'lens', 'visible', 'book']
const state = {
  encode: () => s.obs.join('') + '|' + [s.m.pi, ...s.m.A, ...s.m.B].flat().map(x => +x.toFixed(5)).join(',') + '|' + ints.map(k => s[k]).join(','),
  restore: (v: string) => {
    const [o, mm, nn] = v.split('|')
    const obs = parseDiary(o ?? ''), mv = (mm ?? '').split(',').map(Number), iv = (nn ?? '').split(',').map(Number)
    if (typeof obs === 'string' || mv.length !== 12 || mv.some(x => !(x >= 0 && x <= 1)) || iv.length !== ints.length || iv.some(x => !Number.isFinite(x))) return
    s.obs = obs
    s.m = {pi: mv.slice(0, 2), A: [mv.slice(2, 4), mv.slice(4, 6)], B: [mv.slice(6, 9), mv.slice(9, 12)]}
    ints.forEach((k, i) => (s as unknown as Record<string, number>)[k] = Math.round(iv[i]))
    s.data = Math.max(0, Math.min(2, s.data)); s.init = Math.max(0, Math.min(24, s.init)); s.iter = Math.max(0, Math.min(60, s.iter))
    restored = true
  }
}

// ------------------------------------------------------------------ steps and their cameras
const stations: [string, string][] = [['Markov chain', 'Tomorrow depends on today'], ['The model λ', 'Behind the glass'], ['Three questions', 'Questions a hidden world asks'],
  ['Every hidden path', 'Add up every story'], ['Backward pass', 'Start from the end'], ['Forward pass', 'Forward: the same lattice, left to right'],
  ['Viterbi', 'Max instead of sum'], ['Baum–Welch', 'Count what you cannot see'], ['Check your own cell', 'Check your own cell']]
function idsFor(place: Place): string[] {
  const g = scene.groups
  const F = g.F.filter(id => id !== 'PF'), V = g.V.filter(id => id !== 'PV'), B = g.B.filter(id => id !== 'PB')
  switch (place) {
    case 'overview': return []
    case 'chain': return g.C
    case 'model': case 'assume': return g.M
    case 'OQ': return [...F, ...g.D, ...g.G]
    case 'three': case 'fold': return [...g.F, ...g.V, ...g.B, ...g.D]
    case 'evalQ': return [...F, ...B]
    case 'recogQ': return [...V]
    case 'learnQ': case 'bw': return g.W
    case 'enum': return [...g.E, ...F]
    case 'expo': return [...g.X, ...g.E]
    case 'backward': return B
    case 'forward': case 'check': return [...F, 'D']
    case 'total': return [...F, ...B]
    case 'cut': return [...F, ...B]
    case 'posterior': return [...g.G, ...g.D, ...F, ...V]
    case 'viterbi': return V
    case 'sumMax': return [...F, ...V]
    case 'bwVisible': case 'bwM': return ['WA', 'WB', 'Wpi', 'Wxi', 'Wem', 'Wg0']
    case 'bwE': return ['Wxi', 'Wem', 'Wg0']
    case 'bwLL': return ['Wll']
    case 'lens': return [...F, ...g.D, ...g.G]
    case 'restarts': return ['Wll', 'Wr']
  }
}
function views() {
  for (const l of lessons) {
    if (l.place === 'overview') {Object.assign(l.view, overview, {ids: undefined, focus: undefined}); continue}
    const [direction, padding] = directions[l.place]
    Object.assign(l.view, {ids: idsFor(l.place), direction, padding, focus: undefined})
    l.sweep = []
  }
}
const cells = (a = s.algo || 1) => sweepCells(s, a)
for (const [i, l] of lessons.entries()) {
  l.onTime = f => {
    if (!f || current !== i) return
    const T = s.obs.length
    if (l.drive === 'fillF' || l.drive === 'fillB') {const n = cells(l.drive === 'fillF' ? 1 : 3); update({fill: Math.min(n, 2 + Math.floor(f * n))})}
    if (l.drive === 'fillV') {const n = cells(2), k = 2 + Math.floor(f * (n + T - 1)); update({fill: Math.min(n, k), back: Math.max(0, Math.min(T, k - n))})}
    if (l.drive === 'back') update({back: Math.min(T, Math.floor(f * (T + 1)))})
    if (l.drive === 'cut') update({cut: Math.min(T - 1, Math.floor(f * T))})
    if (l.drive === 'iter') update({iter: Math.min(60, Math.round(f * 60))})
    if (l.drive === 'hl') {const n = scene.enumRows.length; if (n) update({hl: Math.min(n - 1, Math.floor(f * n))})}
  }
}

const app = mount({
  title: 'Hidden Markov models', number: '11', chapters, questions, state, overview,
  home: location.pathname.includes('/review/site/') ? '../../../../offline/index.html' : undefined,
  theme: {accent: HUE, sky: '#F3EFE6', panel: '#FBF9F4', family: HUE, flow: HUE},
  legend: [[HUE, 'Probability · flow'], ['#1C1B19', 'Backpointer'], ['#FFB800', 'Cell being computed']]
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
  overlay(world, () => scene, mini, title => app.go(lessons.findIndex(l => l.title === title)))
  const jump = choose(bar, 'Jump to a place', ['Go to…', ...stations.map(t => t[0])], 0, i => {
    if (i) app.go(lessons.findIndex(l => l.title === stations[i - 1][1])); jump.selectedIndex = 0
  })
  const caption = el('span', bar, 'sentence')
  button(bar, 'Reset', () => {const l = lessons[current]; Object.assign(s, initial(), l.defaults); redraw(); widgets(); extraRefresh()})
  const appearance = world.appearance.bind(world)
  world.appearance = m => {night = m === 'night'; appearance(m); if (current >= 0) redraw()}

  let links: string[] = []
  const previous = new Map<string, string>()
  const signature = (b: Block) => JSON.stringify([b.at, b.size, b.thickness, b.shape, b.cols, b.gap, b.plane, Array.from(b.values),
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
    paper(world)
    refresh()
  }
  update = change => {
    if (!Object.entries(change).some(([k, v]) => JSON.stringify(s[k as keyof State]) !== JSON.stringify(v))) return
    Object.assign(s, change); redraw(); ui()
  }

  // ---------------------------------------------------------------- the dock
  const trellisPlaces: Place[] = ['model', 'assume', 'OQ', 'three', 'evalQ', 'recogQ', 'fold', 'enum', 'expo', 'backward', 'forward', 'total', 'cut', 'posterior', 'viterbi', 'sumMax', 'check']
  const bwPlaces: Place[] = ['learnQ', 'bwVisible', 'bw', 'bwE', 'bwM', 'bwLL', 'lens', 'restarts']
  function widgets() {
    const l = lessons[current], g = l.place
    controls.replaceChildren(); status.replaceChildren()
    const sync: (() => void)[] = []
    const note = (f: () => string) => sync.push(() => status.textContent = f())
    const btn = (t: string, run: () => void, title = '') => {const b = button(controls, t, run); if (title) b.title = b.ariaLabel = title; return b}
    function sel(label: string, items: string[], get: () => number, set: (i: number) => void) {
      const e = choose(controls, label, items, get(), set)
      sync.push(() => e.selectedIndex = get()); return e
    }
    function dial(label: string, key: keyof State, min: () => number, max: () => number, format = (v: number) => String(v)) {
      const e = slider(controls, label, s[key] as number, min(), max(), 1, v => update({[key]: v}), format)
      sync.push(() => {e.min = String(min()); e.max = String(max()); e.value = String(Math.min(max(), s[key] as number)); (e.previousElementSibling as HTMLOutputElement).value = format(Math.min(max(), s[key] as number))})
      return e
    }
    function flag(label: string, get: () => boolean, set: (on: boolean) => void) {
      const t = toggle(controls, label, get(), set)
      t.classList.add('flag')
      sync.push(() => t.setAttribute('aria-pressed', String(get())))
    }
    caption.textContent = l.title
    if (g === 'chain') {
      sel('Kind of model', ['Markov chain · SLP3 Fig. A.1a', 'Finite state machine · one certain arrow'], () => s.kind, i => update({kind: i}))
      note(() => s.kind ? 'Deterministic: each state has exactly one next state (the most likely one of Fig. A.1a)' :
        'P(hot hot hot hot) = .1 × .6³ = .0216   /   P(cold hot cold hot) = .7 × .1³ = .0007')
    } else if (trellisPlaces.includes(g)) {
      const box = el('input', controls, 'diary'); box.value = s.obs.join(' '); box.ariaLabel = box.title = 'Diary: ice creams per day (1–3), up to 10 days'
      box.onchange = () => {const o = parseDiary(box.value); if (typeof o === 'string') {box.value = s.obs.join(' '); status.textContent = o; return} update({obs: o, hl: -1, cut: Math.min(s.cut, o.length - 1)}); extraRefresh()}
      sync.push(() => {if (document.activeElement !== box) box.value = s.obs.join(' ')})
      btn('3 1 3', () => {update({obs: [3, 1, 3], hl: -1, cut: s.cut >= 0 ? 0 : -1}); extraRefresh()}, 'SLP3’s worked diary')
      btn('8 days', () => {update({obs: DIARY8.slice(), hl: -1}); extraRefresh()}, 'An 8-day diary sampled from Fig. A.2')
      btn('Sample', () => {update({obs: sample(s.m, s.obs.length, Math.floor(Math.random() * 1e9)).o, hl: -1}); extraRefresh()}, 'Draw a new diary of the same length from λ')
      sel('Model λ', [...presets.map(p => p.name), 'Your edited λ'], () => s.preset, i => {if (i < presets.length) {update({m: clone(presets[i].m), preset: i}); extraRefresh()}})
      if (!['model', 'assume', 'expo', 'backward', 'viterbi', 'recogQ'].includes(g))
        sel('Forward tiles', ['Lecture p_F', 'Book α (SLP3)'], () => s.book, i => {update({book: i, fill: s.algo === 1 ? Math.min(s.fill, sweepCells({...s, book: i}, 1)) : s.fill}); extraRefresh()})
      if (['forward', 'backward', 'viterbi', 'check'].includes(g)) {
        const algo = g === 'backward' ? 3 : g === 'viterbi' ? 2 : 1
        if (g === 'check') sel('Sweep', ['Forward Σ', 'Viterbi max', 'Backward'], () => Math.max(0, s.algo - 1), i => update({algo: i + 1, fill: 999}))
        btn('◀', () => update({algo: s.algo || algo, fill: Math.max(0, Math.min(cells(s.algo || algo), s.fill) - 1)}), 'Previous cell')
        dial('Cells', 'fill', () => 0, () => cells(s.algo || algo))
        btn('▶', () => update({algo: s.algo || algo, fill: Math.min(cells(s.algo || algo), s.fill + 1)}), 'Next cell')
        if (g === 'viterbi') {
          dial('Backtrace', 'back', () => 0, () => s.obs.length)
          flag('Ignore odd days', () => !!s.skip, on => update({skip: on ? 1 : 0}))
        }
      }
      if (g === 'cut') dial('Cut at day', 'cut', () => 0, () => s.obs.length - 1)
      if (g === 'enum' && scene.enumRows.length) sel('Path', ['All paths', ...scene.enumRows.map(p => p.name + ' · ' + fmt(p.joint))], () => s.hl + 1, i => update({hl: i - 1}))
      if (g === 'sumMax' || g === 'posterior') flag('Every other day', () => !!s.skip, on => update({skip: on ? 1 : 0}))
      note(() => {
        const r = scene.r, T = s.obs.length
        const head = 'O = ' + s.obs.join(' ') + '   /   Pr[' + (s.skip ? 'even-day O' : 'O') + ' | λ] = ' + fmt(r.L, 6) + '   /   Viterbi ' + r.path.map(i => STATES[i]).join('') + ' (' + fmt(r.best) + ')'
        const post = '   /   per-day posterior ' + r.gamma.map(x => x[0] >= x[1] ? 'H' : 'C').join('')
        const edited = s.preset ? '   /   λ edited: prose numbers are for SLP3’s model' : ''
        if (g === 'enum' || g === 'expo') return head + '   /   ' + (2 ** T).toLocaleString() + ' paths, ' + 4 * T + ' trellis products' + edited
        if (g === 'cut' && s.cut >= 0) return 'cut at day ' + s.cut + ':  Σ p_F·p_b = ' + fmt(r.pF[s.cut][0] * r.pb[s.cut][0] + r.pF[s.cut][1] * r.pb[s.cut][1], 6) + '  =  Pr[O | λ] ' + fmt(r.L, 6)
        return head + (g === 'posterior' || g === 'sumMax' || g === 'three' ? post : '') + edited
      })
    } else if (bwPlaces.includes(g)) {
      sel('Training data', ['60-day diary sampled from Fig. A.2', 'SLP3’s three pages · 332, 112, 123', 'The diary on the trellis'], () => s.data, i => {update({data: i, lens: i === 2 ? 1 : 0}); widgets()})
      sel('Start', ['Fixed start', ...Array.from({length: 24}, (_, k) => 'Random start ' + (k + 1))], () => s.init, i => update({init: i}))
      btn('◀', () => update({iter: Math.max(0, s.iter - 1)}), 'Previous iteration')
      dial('Iteration', 'iter', () => 0, () => 60)
      btn('▶', () => update({iter: Math.min(60, s.iter + 1)}), 'Next iteration')
      if (s.data === 1) flag('Weather visible', () => !!s.visible, on => update({visible: on ? 1 : 0}))
      if (s.data === 2) flag('Show on the trellis', () => !!s.lens, on => update({lens: on ? 1 : 0}))
      note(() => {
        const t = trace(s), k = s.iter, m = t[k].m
        if (s.data === 1 && s.visible) return 'weather visible: π = (1/3, 2/3), A rows (2/3, 1/3) and (1/3, 2/3), B_H = (0, .25, .75), B_C = (.6, .4, 0): plain counts, no EM'
        const best = scene.restarts[scene.restarts.length - 1]
        return 'iteration ' + k + ':  log Pr[O | λ] = ' + t[k].ll.toFixed(3) + '   /   a_HH ' + fmt(m.A[0][0], 3) + '  a_CC ' + fmt(m.A[1][1], 3) +
          '   /   best of 24 starts ' + best.ll.toFixed(3) + ' (start ' + best.k + ')'
      })
    }
    ui = () => {sync.forEach(f => f()); extraSync()}
    ui()
  }

  // ---------------------------------------------------------------- the panel: λ editor, cell log, checker
  let extraSync = () => {}, extraHost: HTMLElement | undefined
  function extraRefresh() {if (extraHost) {extraHost.replaceChildren(); panel(extraHost)}}
  function panel(host: HTMLElement) {
    extraSync = () => {}
    const g = lessons[current].place
    if (g === 'check') checker(host)
    if (['forward', 'backward', 'viterbi', 'check'].includes(g)) log(host, g === 'check')
    if (['model', 'check', 'forward', 'viterbi', 'backward', 'assume', 'enum'].includes(g)) editor(host, g !== 'model' && g !== 'check')
    if (g === 'bwVisible' || g === 'bw') pages(host)
    extraSync()
  }
  function editor(host: HTMLElement, collapsed: boolean) {
    const box = el('details', host, 'lambda'); box.open = !collapsed
    el('summary', box, '', 'Edit λ = (A, B, π)')
    const t = el('table', box)
    const head = el('tr', t)
    for (const h of ['', 'π', '→H', '→C', 'b(1)', 'b(2)', 'b(3)']) el('th', head, '', h)
    const m = s.m
    for (const i of [0, 1]) {
      const tr = el('tr', t)
      el('th', tr, '', STATES[i] + ' ' + NAMES[i])
      const cellIn = (get: () => number, set: (v: number) => void, name: string) => {
        const td = el('td', tr), inp = el('input', td)
        inp.value = String(+get().toFixed(4)); inp.inputMode = 'decimal'; inp.ariaLabel = name
        inp.onchange = () => {
          const v = Number(inp.value)
          if (!(v >= 0 && v <= 1)) {inp.value = String(+get().toFixed(4)); return}
          set(v); update({m: next, preset: presets.length}); extraRefresh()
        }
      }
      const next: HMM = clone(m)
      cellIn(() => m.pi[i], v => {next.pi[i] = v; next.pi[1 - i] = 1 - v}, 'π ' + STATES[i])
      for (const j of [0, 1]) cellIn(() => m.A[i][j], v => {next.A[i][j] = v; next.A[i][1 - j] = 1 - v}, 'a ' + STATES[i] + STATES[j])
      for (const k of [0, 1, 2]) cellIn(() => m.B[i][k], v => {
        next.B[i][k] = v
        const others = [0, 1, 2].filter(x => x !== k), rest = others.reduce((a, x) => a + m.B[i][x], 0)
        others.forEach(x => next.B[i][x] = rest > 0 ? m.B[i][x] * (1 - v) / rest : (1 - v) / 2)
      }, 'b ' + STATES[i] + ' ' + (k + 1))
    }
    el('p', box, 'treenote', 'Rows always sum to 1: changing one entry rescales the rest of its row. π is a single row.')
    const row = el('div', box, 'buttons')
    button(row, 'Back to SLP3 Fig. A.2', () => {update({m: clone(EISNER), preset: 0}); extraRefresh()})
  }
  function log(host: HTMLElement, open: boolean) {
    const more = el('details', host, 'calls'); more.open = open || true
    el('summary', more, '', 'Every cell, in order')
    const list = el('ol', more, 'log')
    let built = ''
    const items: HTMLElement[] = []
    extraSync = () => {
      const a = s.algo || (lessons[current].place === 'backward' ? 3 : lessons[current].place === 'viterbi' ? 2 : 1)
      const key = a + s.obs.join('') + JSON.stringify(trellisModel(s)) + s.skip + s.book
      if (key !== built) {
        built = key; list.replaceChildren(); items.length = 0
        const r = run(s.obs, trellisModel(s), skipFn(s)), m = trellisModel(s), T = s.obs.length
        const lines: string[] = []
        const lecture = a === 1 && !s.book
        for (let k = 0; k < 2 * (lecture ? T + 1 : T); k++) {
          if (lecture) {
            const t = Math.floor(k / 2), j = k % 2
            lines.push('p_F(' + t + ',' + STATES[j] + ') = ' + (t === 0 ? 'π_' + STATES[j] + ' = ' + fmt(m.pi[j]) :
              [0, 1].map(i => fmt(r.pF[t - 1][i]) + '×' + fmt(r.e[t - 1][i]) + '×' + fmt(m.A[i][j])).join(' + ') + ' = ' + fmt(r.pF[t][j])))
          } else if (a === 3) {
            const t = T - 1 - Math.floor(k / 2), i = k % 2
            lines.push('p_b(' + t + ',' + STATES[i] + ') = ' + fmt(r.e[t][i]) + '×(' + [0, 1].map(j => fmt(m.A[i][j]) + '×' + fmt(r.pb[t + 1][j])).join(' + ') + ') = ' + fmt(r.pb[t][i]))
          } else {
            const t = Math.floor(k / 2), j = k % 2, op = a === 2 ? 'max' : ''
            const prev = a === 2 ? r.v : r.alpha, val = a === 2 ? r.v[t][j] : r.alpha[t][j]
            const name = a === 2 ? 'p_V(' + (t + 1) + ',' + STATES[j] + ')' : 'α(' + t + ',' + STATES[j] + ')'
            lines.push(name + ' = ' + (t === 0 ? fmt(m.pi[j]) + '×' + fmt(r.e[0][j]) : op + '(' + [0, 1].map(i => fmt(prev[t - 1][i]) + '×' + fmt(m.A[i][j])).join(a === 2 ? ', ' : ' + ') + ')×' + fmt(r.e[t][j])) + ' = ' + fmt(val) +
              (a === 2 && t ? '  ← ' + STATES[r.ptr[t][j]] : ''))
          }
        }
        lines.push(a === 3 ? 'Pr[O|λ] = ' + [0, 1].map(i => fmt(m.pi[i]) + '×' + fmt(r.pb[0][i])).join(' + ') + ' = ' + fmt(r.L) :
          a === 2 ? 'P* = max(' + r.v[T - 1].map(x => fmt(x)).join(', ') + ') = ' + fmt(r.best) + '  path ' + r.path.map(i => STATES[i]).join('') :
            (lecture ? 'Pr[O|λ] = Σ p_F(' + T + ', i) = ' + r.pF[T].map(x => fmt(x)).join(' + ') : 'Pr[O|λ] = ' + r.alpha[T - 1].map(x => fmt(x)).join(' + ')) + ' = ' + fmt(r.L))
        lines.forEach((text, k) => {const li = el('li', list); li.textContent = text; li.dataset.k = String(k + 1); li.onclick = () => update({algo: a, fill: k + 1}); items.push(li)})
      }
      const f = s.algo === a ? s.fill : 999
      let last: HTMLElement | undefined
      for (const li of items) {const k = +li.dataset.k!; li.classList.toggle('future', k > f); li.classList.remove('now'); if (k <= f) last = li}
      last?.classList.add('now')
    }
  }
  function pages(host: HTMLElement) {
    el('p', host, 'treenote', 'SLP3 §A.5’s three pages, with the weather the book gives for each. Choose them as training data in the dock and toggle “Weather visible”.')
    const t = el('table', host, 'pages')
    const D = ['332', '112', '123'], W = ['HHC', 'CCC', 'CHH']
    D.forEach((d, k) => {const tr = el('tr', t); el('th', tr, '', 'page ' + (k + 1)); [...d].forEach((c, i) => el('td', tr, '', c + ' · ' + W[k][i]))})
  }
  function checker(host: HTMLElement) {
    const box = el('div', host, 'checker')
    el('label', box, '', 'Quantity')
    const kinds = ['p_F(t, i) lecture forward', 'α(t, i) = p_F(t, i)·b (SLP3)', 'p_V(t, i) Viterbi', 'p_b(t, i) backward', 'γ_t(i) posterior', 'Pr[O | λ]']
    const kind = choose(box, 'Quantity', kinds, 0, () => {})
    const pick = el('div', box, 'buttons')
    const day = choose(pick, 'Time t', s.obs.map((_, t) => 't = ' + t).concat(['t = T = ' + s.obs.length]), 1, () => {})
    const st = choose(pick, 'State i', ['H (hot)', 'C (cold)'], 0, () => {})
    el('label', box, '', 'Your value')
    const inp = el('input', box); inp.inputMode = 'decimal'; inp.placeholder = 'e.g. .202'
    const out = el('div', box, 'verdict')
    button(box, 'Check my value', () => {
      const r = run(s.obs, s.m, skipFn(s)), m = s.m, T = s.obs.length
      const t = day.selectedIndex, i = st.selectedIndex, k = kind.selectedIndex
      const bad = (msg: string) => {out.replaceChildren(); el('p', out, 'bad', msg)}
      if ((k === 1 || k === 4) && t >= T) return bad('That quantity exists for t = 0 to ' + (T - 1) + ' only.')
      if (k === 2 && (t < 1 || t > T)) return bad('p_V(t, i) counts observations: t = 1 to ' + T + '.')
      let truth = 0, how = ''
      const ab = (x: number) => fmt(x)
      if (k === 0) {truth = r.pF[t][i]; how = t ? [0, 1].map(j => ab(r.pF[t - 1][j]) + '×' + ab(r.e[t - 1][j]) + '×' + ab(m.A[j][i])).join(' + ') : 'π_' + STATES[i]}
      if (k === 1) {truth = r.alpha[t][i]; how = ab(r.pF[t][i]) + '×' + ab(r.e[t][i])}
      if (k === 2) {const u = t - 1; truth = r.v[u][i]; how = u ? 'max(' + [0, 1].map(j => ab(r.v[u - 1][j]) + '×' + ab(m.A[j][i])).join(', ') + ')×' + ab(r.e[u][i]) + ', backpointer ' + STATES[r.ptr[u][i]] : ab(m.pi[i]) + '×' + ab(r.e[0][i])}
      if (k === 3) {truth = r.pb[t][i]; how = t === T ? 'base case' : ab(r.e[t][i]) + '×(' + [0, 1].map(j => ab(m.A[i][j]) + '×' + ab(r.pb[t + 1][j])).join(' + ') + ')'}
      if (k === 4) {truth = r.gamma[t][i]; how = ab(r.pF[t][i]) + '×' + ab(r.pb[t][i]) + ' / ' + ab(r.L)}
      if (k === 5) {truth = r.L; how = r.pF[T].map(x => ab(x)).join(' + ')}
      const v = Number(inp.value.replace(',', '.'))
      out.replaceChildren()
      if (!inp.value.trim() || !Number.isFinite(v)) {el('p', out, 'bad', 'Type a number first.'); return}
      const ok = Math.abs(v - truth) <= Math.max(5e-6, .005 * Math.abs(truth))
      el('p', out, ok ? 'ok' : 'bad', ok ? 'Correct: ' + fmt(truth, 6) + '.' : 'Not quite: the trellis has ' + fmt(truth, 6) + '; you wrote ' + inp.value + '.')
      el('p', out, '', ['p_F(' + t + ', ' + STATES[i] + ')', 'α(' + t + ', ' + STATES[i] + ')', 'p_V(' + t + ', ' + STATES[i] + ')', 'p_b(' + t + ', ' + STATES[i] + ')', 'γ_' + t + '(' + STATES[i] + ')', 'Pr[O | λ]'][k] + ' = ' + how + ' = ' + fmt(truth, 6))
      const near = (x?: number) => x !== undefined && Math.abs(v - x) < .005 * Math.abs(x)
      if (!ok && k === 0 && near(r.alpha[t]?.[i])) el('p', out, '', 'Your number already includes the count of time t: that is SLP3’s α. The lecture’s p_F(t, i) stops before o_t.')
      if (!ok && k === 1 && near(r.pF[t][i])) el('p', out, '', 'Your number is the lecture’s p_F (before the count of time t). Multiply by b to get α.')
      if (!ok && k === 2 && t > 1 && near(r.alpha[t - 1][i])) el('p', out, '', 'You summed the incoming arcs. Viterbi takes the max.')
      update({algo: k === 2 ? 2 : k === 3 ? 3 : 1, fill: 999, book: k === 1 ? 1 : k === 0 ? 0 : s.book})
    }, 'primary')
    el('p', box, 'treenote', 'Uses the λ and diary currently on the table (edit them below). Time indices are the lecture’s: o₀ is the first count; p_V(t, i) counts observations, t = 1…T.')
  }

  for (const [i, l] of lessons.entries()) l.extra = host => {
    const pin = (world as unknown as {selected?: unknown}).selected
    if (!restored && !pin && current !== i) {const keep = {m: s.m, preset: s.preset}; Object.assign(s, initial(), keep, l.defaults)}
    restored = false; current = i
    redraw(); widgets()
    extraHost = host; panel(host)
  }
  void pct; void bwData
  redraw()
})
