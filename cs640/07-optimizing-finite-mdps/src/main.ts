import {mount, button, el, choose, slider, toggle} from '../../../engine/index.ts'
import type {View, Block, Ref} from '../../../engine/types.ts'
import {build, initial, loadPreset, specOf, defaultSel, G, CHECK, THETA, TRUNC, EVAL_POLICIES, PI_STARTS, sub, fmtR, type State, type Scene} from './scene.ts'
import {lessons, chapters, directions, type Place} from './study.ts'
import {questions} from './quiz.ts'
import {overlay} from './overlay.ts'
import {makeMDP, sweeps, sweepsToTheta, qAll, uniform, fmt, ACT, PRESETS, cellName, type Kind} from './model.ts'
import './style.css'

document.body.classList.add('dp07')
const overview: View = {direction: [0, 1, 1], padding: 1.08}
const s = initial()
let scene: Scene = build(s), restored = false, current = -1, night = false
let ui = () => {}, update = (_: Partial<State>) => {}

// ------------------------------------------------------------------ hash state: numbers, then the grid
const keys = Object.keys(s) as (keyof State)[]
const state = {
  encode: () => keys.map(k => +(+s[k]).toFixed(4)).join(',') + '|' + G.H + 'x' + G.W + '|' + G.kinds.join('') + '|' +
    G.exitR.map((r, i) => G.kinds[i] === 'x' ? i + ':' + r : '').filter(Boolean).join(';') + '|' + G.yours.map(a => a < 0 ? '-' : a).join(''),
  restore: (v: string) => {
    const [nums, dims, kinds, exits, yours] = v.split('|')
    const a = (nums ?? '').split(',').map(Number)
    if (a.length !== keys.length || a.some(x => !Number.isFinite(x))) return
    const m = /^(\d)x(\d)$/.exec(dims ?? '')
    if (!m) return
    const H = +m[1], W = +m[2]
    if (H < 2 || H > 6 || W < 2 || W > 6 || !kinds || kinds.length !== H * W || !/^[.#x]+$/.test(kinds)) return
    const next = {...s}
    keys.forEach((k, i) => (next as Record<string, number>)[k] = a[i])
    next.gamma = clamp(next.gamma, .5, 1); next.slip = clamp(next.slip, 0, .6); next.rStep = clamp(next.rStep, -5, 5)
    next.sel = clamp(Math.round(next.sel), 0, H * W - 1); next.evalPol = clamp(Math.round(next.evalPol), 0, 3); next.op = next.op ? 1 : 0
    next.order = clamp(Math.round(next.order), 0, 2); next.K = clamp(Math.round(next.K), 0, 400); next.c = clamp(Math.round(next.c), 0, 36)
    next.phase = clamp(Math.round(next.phase), 0, 40); next.pi0 = clamp(Math.round(next.pi0), 0, 2); next.warm = next.warm ? 1 : 0
    next.m = clamp(Math.round(next.m), 0, TRUNC.length - 1); next.a = clamp(next.a, -100, 100); next.b = clamp(next.b, -100, 100)
    next.ph = clamp(next.ph, .05, .95); next.jack = clamp(Math.round(next.jack), 0, 4); next.bk = next.bk ? 1 : 0
    next.preset = clamp(Math.round(next.preset), 0, PRESETS.length - 1)
    G.H = H; G.W = W; G.kinds = kinds.split('') as Kind[]
    G.exitR = G.kinds.map(() => 0)
    for (const part of (exits ?? '').split(';').filter(Boolean)) {
      const [i, r] = part.split(':').map(Number)
      if (Number.isInteger(i) && i >= 0 && i < H * W && Number.isFinite(r)) G.exitR[i] = clamp(r, -100, 100)
    }
    G.yours = (yours ?? '').length === H * W ? yours.split('').map((ch, i) => G.kinds[i] === '.' ? clamp(+ch || 0, 0, 3) : -1) : G.kinds.map(k => k === '.' ? 3 : -1)
    Object.assign(s, next); restored = true
  }
}
function clamp(x: number, lo: number, hi: number) {return Math.max(lo, Math.min(hi, x))}

// ------------------------------------------------------------------ cameras
const stations: [string, string][] = [['Policy → MRP', 'A policy is a table'], ['One-step lookahead', 'The common subexpression'], ['Value iteration', 'Value iteration: start from zero'],
  ['Contraction', 'Two starts, squeezed together'], ['Policy iteration', 'Judge the policy, then redraw it'], ['GPI board', 'Two processes, one goal'],
  ['Book: 4 × 4 grid', 'The book’s 4 × 4 grid'], ['Book: Jack’s cars', 'Jack’s car rental'], ['Book: gambler', 'The gambler'], ['Check your sweep', 'Check your own sweep']]
const BACKUP = ['bkS', 'bkA0', 'bkA1', 'bkA2', 'bkA3', 'bkT', 'bkQ', 'bkQb']
function idsFor(place: Place): string[] {
  const vi = [...scene.viIds, 'viR'].filter(id => scene.blocks.some(b => b.id === id))
  const pi = [...scene.piIds, ...scene.piIds.map(id => id.replace('pi', 'piS'))]
  switch (place) {
    case 'overview': return []
    case 'backup': return BACKUP
    case 'backupVI': return [...BACKUP, ...scene.viIds.slice(-2)]
    case 'mdp': return ['mdp', 'piM', 'piB']
    case 'mrp': return ['piM', 'piB', 'Pm', 'Rm', 'Nm']
    case 'visits': return ['Pm', 'Rm', 'Nm']
    case 'vi': return vi
    case 'funnel': return ['fnA', 'fnB', 'fnBase']
    case 'pi': return pi
    case 'piBackup': return [...pi, ...BACKUP]
    case 'compare': return [...vi, ...pi, ...BACKUP]
    case 'gpi': return ['gpi']
    case 'fig': return ['fig0', 'fig1', 'fig2', 'fig3', 'fig4', 'fig5']
    case 'jack': return ['jk0', 'jk1', 'jk2', 'jk3', 'jk4', 'jkV']
    case 'gam': return ['gm0', 'gm1', 'gm2', 'gm3', 'gmP']
  }
}
function views() {
  for (const l of lessons) {
    if (l.place === 'overview') {Object.assign(l.view, overview, {ids: undefined, focus: undefined}); continue}
    const [direction, padding] = directions[l.place]
    const ids = idsFor(l.place)
    // the lookahead stays lit (dimmed objects are still pickable through the focus) when a tower is focused
    Object.assign(l.view, {ids, direction, padding, focus: undefined})
    l.sweep = []
  }
}
for (const [i, l] of lessons.entries()) {
  l.onTime = f => {
    if (!f || current !== i) return
    if (l.drive === 'sweeps') {
      const target = Math.min(Math.max(8, Math.min(30, scene.viConv.k)), 30)
      update({K: Math.max(l.defaults.K ?? 0, Math.min(target, Math.round(f * target))), c: 0})
    }
    if (l.drive === 'backups') update({c: Math.min(liveCount(), Math.floor(f * (liveCount() + 1)))})
    if (l.drive === 'phase') update({phase: Math.min(scene.phases - 1, Math.max(l.defaults.phase ?? 0, Math.floor(f * scene.phases)))})
    if (l.drive === 'jack') update({jack: Math.min(4, Math.floor(f * 5))})
  }
}
const liveCount = () => G.kinds.filter(k => k === '.').length

const app = mount({
  title: 'Optimizing finite Markov decision processes', number: '07', chapters, questions, state, overview,
  home: location.pathname.includes('/review/site/') ? '../../../../offline/index.html' : undefined,
  theme: {accent: '#B5731C', sky: '#F3EFE6', panel: '#FBF9F4', family: '#B5731C', flow: '#B5731C'},
  legend: [['#B5731C', 'Greedy flip · best action'], ['#FFB800', 'Lookahead state']]
}, ({world, dock, refresh}) => {
  const root = dock.closest('main')!
  const brand = root.querySelector('.brand')
  if (brand?.lastChild) brand.lastChild.textContent = 'Unit 2'
  const miniBtn = button(dock, '', () => {world.onFree?.(); world.frame(overview)}, 'locator')
  miniBtn.title = 'Frame the whole map'
  const mini = el('canvas', miniBtn)
  mini.width = 380; mini.height = 200
  const lab = el('div', dock, 'lab'), bar = el('div', lab, 'row'), controls = el('div', lab, 'row controls')
  const status = el('div', lab, 'feedback')
  overlay(world, () => ({scene, s}), mini, title => app.go(lessons.findIndex(l => l.title === title)), pickCell)
  const jump = choose(bar, 'Jump to a place', ['Go to…', ...stations.map(t => t[0])], 0, i => {
    if (i) app.go(lessons.findIndex(l => l.title === stations[i - 1][1])); jump.selectedIndex = 0
  })
  const caption = el('span', bar, 'sentence')
  button(bar, 'Reset', () => {const l = lessons[current]; resetTo(l, true); redraw(); widgets(); extraRefresh()})
  const appearance = world.appearance.bind(world)
  world.appearance = m => {night = m === 'night'; appearance(m); if (current >= 0) redraw()}

  // Moving between lessons keeps the student's grid; only a lesson that names a preset (the checker) or
  // the Reset button loads one.
  function resetTo(l: typeof lessons[number], hard = false) {
    const d = {...l.defaults}
    const p = d.preset ?? 0
    if (d.preset !== undefined ? p !== s.preset || G.name !== PRESETS[p] : hard) loadPreset(p, s)
    Object.assign(s, {...initial(), preset: s.preset, gamma: s.gamma, slip: s.slip, rStep: s.rStep, sel: s.sel}, d)
    if (!G.kinds[s.sel] || G.kinds[s.sel] !== '.') s.sel = defaultSel()
  }
  function pickCell(r: Ref) {
    if (r.index === undefined) return false
    const grid = r.id === 'mdp' || /^vi\d$/.test(r.id) || r.id === 'viR' || /^pi\d+$/.test(r.id)
    if (grid && G.kinds[r.index] === '.') {update({sel: r.index}); return true}
    if (r.id === 'bkT') {
      const W = G.W, dr = Math.floor(r.index / 3) - 1, dc = r.index % 3 - 1
      const row = Math.floor(s.sel / W) + dr, col = s.sel % W + dc, x = row * W + col
      if (row >= 0 && row < G.H && col >= 0 && col < W && G.kinds[x] === '.') {update({sel: x}); return true}
    }
    return false
  }

  let links: string[] = []
  const previous = new Map<string, string>()
  const signature = (b: Block) => JSON.stringify([b.at, b.size, b.thickness, b.shape, b.cols, b.gap, b.plane, b.max, Array.from(b.values),
    Array.from(b.values, (v, i) => b.tint?.(i, v)), Array.from(b.values, (v, i) => b.height?.(i, v)), Array.from(b.values, (v, i) => b.caption?.(i, v))])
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

  // ---------------------------------------------------------------- the dock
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
    function dial(label: string, key: keyof State, min: () => number, max: () => number, format = (v: number) => String(v), step = 1, after?: () => void) {
      const e = slider(controls, label, s[key] as number, min(), max(), step, v => {update({[key]: v}); after?.()}, format)
      sync.push(() => {e.min = String(min()); e.max = String(max()); e.value = String(s[key]); (e.previousElementSibling as HTMLOutputElement).value = format(s[key] as number)})
      return e
    }
    function flag(label: string, get: () => boolean, set: (on: boolean) => void) {
      const t = toggle(controls, label, get(), set)
      t.classList.add('flag')
      sync.push(() => t.setAttribute('aria-pressed', String(get())))
    }
    const gridControls = (full = true) => {
      sel('Grid', PRESETS, () => s.preset, i => {loadPreset(i, s); redraw(); widgets(); extraRefresh()})
      if (!full) return
      dial('γ', 'gamma', () => .5, () => 1, v => v.toFixed(2), .01)
      dial('Slip', 'slip', () => 0, () => .6, v => v.toFixed(2), .05)
      dial('Step reward', 'rStep', () => -2, () => 1, v => fmtR(v), .1)
    }
    const backupButtons = () => {
      btn('◀', () => stepBackup(-1), 'Undo one backup')
      btn('▶', () => stepBackup(1), 'Back up the next state')
      dial('Sweeps', 'K', () => 0, () => Math.max(30, Math.min(200, scene.viConv.k)), v => String(v), 1, () => {if (s.c) update({c: 0})})
      btn('Run to Δ < θ', () => update({K: Math.min(400, scene.viConv.k), c: 0}), 'Sweep until the largest change is below θ = 0.001')
    }
    caption.textContent = l.title
    if (g === 'overview' || g === 'mdp' || g === 'mrp' || g === 'visits') {
      sel('Policy', EVAL_POLICIES, () => s.evalPol, i => update({evalPol: i}))
      gridControls(g !== 'overview')   // the whole map keeps a one-row dock; γ, slip and reward live at the grid
      note(() => {
        const sol = scene.evalSolve
        return scene.spec.name + '   /   ' + scene.m.states.length + ' states, ' + liveCount() + ' with actions   /   policy: ' + EVAL_POLICIES[s.evalPol] +
          '   /   ' + (sol.N ? 'v_π' + cellName(scene.spec, s.sel) + ' = ' + fmt(sol.v![s.sel], 3) + ' by linear solve' : 'I − γP^π is singular: no analytic solution')
      })
    } else if (g === 'backup' || g === 'backupVI') {
      sel('Backup', ['max over a (value iteration)', 'Σ π(a|s) (policy evaluation)'], () => s.op, i => update({op: i}))
      backupButtons()
      note(() => 'State ' + cellName(scene.spec, s.sel) + ' reads ' + scene.readK + '   /   ' + scene.qs.map((q, a) => ACT[a] + ' ' + fmt(q)).join('  ') + '   /   ' +
        (scene.bkOp === 'max' ? 'max ' : 'average ') + fmt(scene.newV, 3) + '   /   click any open cell to move here')
    } else if (g === 'vi') {
      sel('Backup', ['max over a (value iteration)', 'Σ π(a|s) (policy evaluation)'], () => s.op, i => {update({op: i, c: 0}); extraRefresh()})
      if (s.op === 1) sel('Policy', EVAL_POLICIES, () => s.evalPol, i => {update({evalPol: i}); extraRefresh()})
      sel('Order', ['Two arrays', 'In place', 'Random states (async)'], () => s.order, i => {update({order: i, c: 0}); extraRefresh()})
      backupButtons()
      note(() => {
        const r = scene.run, d = r.deltas[r.deltas.length - 1]
        const err = scene.target ? Math.max(...scene.m.states.map(x => Math.abs(r.storeys[s.K][x] - scene.target![x]))) : NaN
        return (s.op ? 'Policy evaluation' : 'Value iteration') + ' · ' + ['two arrays', 'in place', 'random order'][s.order] + '   /   sweep ' + s.K + (s.c ? ' + ' + s.c + ' backups' : '') +
          (d !== undefined ? '   /   Δ = ' + fmt(d, 4) : '') + (Number.isFinite(err) ? '   /   max error ' + fmt(err, 4) : '') + '   /   Δ < ' + THETA + ' after ' + (scene.viConv.converged ? scene.viConv.k + ' sweeps' : 'never (no fixed point)')
      })
    } else if (g === 'funnel') {
      dial('Start A', 'a', () => -60, () => 60, v => fmt(v, 0), 5)
      dial('Start B', 'b', () => -60, () => 60, v => fmt(v, 0), 5)
      dial('γ', 'gamma', () => .5, () => .99, v => v.toFixed(2), .01)
      note(() => 'gap ‖vᴬ − vᴮ‖∞:  ' + scene.gaps.slice(0, 6).map(x => fmt(x, 2)).join(' → ') + '   /   ratio per sweep ≤ γ = ' + fmt(s.gamma) +
        '   /   bound γⁱ R_max/(1−γ) at i = 10: ' + fmt(Math.pow(s.gamma, 10) * rmax() / (1 - s.gamma), 2))
    } else if (g === 'pi' || g === 'piBackup' || g === 'compare') {
      sel('Start π₀', PI_STARTS, () => s.pi0, i => {update({pi0: i, phase: 0}); extraRefresh()})
      flag('Warm start', () => !!s.warm, on => {update({warm: on ? 1 : 0}); extraRefresh()})
      btn('◀', () => update({phase: Math.max(0, scene.ph - 1)}), 'Previous phase')
      dial('Phase', 'phase', () => 0, () => scene.phases - 1)
      btn('▶', () => update({phase: Math.min(scene.phases - 1, scene.ph + 1)}), 'Next phase')
      note(() => {
        const p = scene.piRun, i = Math.floor(scene.ph / 2)
        return (scene.ph % 2 ? 'improve π' + sub(i) + ' → π' + sub(i + 1) + ': ' + p[i].changed.length + ' states change' : 'evaluate π' + sub(i) + ': ' + p[i].sweeps + ' sweeps' + (s.warm && i ? ' (warm; ' + p[i].cold + ' cold)' : '')) +
          '   /   ' + p.length + ' policies, ' + p.reduce((t, x) => t + x.sweeps, 0) + ' evaluation sweeps in all   /   value iteration: ' + vstarSweeps() + ' sweeps'
      })
    } else if (g === 'gpi') {
      sel('Start π₀', PI_STARTS, () => s.pi0, i => {update({pi0: i}); extraRefresh()})
      sel('Evaluation sweeps per improvement', TRUNC.map(t => t ? 'm = ' + t + (t === 1 ? ' (value iteration)' : '') : 'until Δ < θ (policy iteration)'), () => s.m, i => {update({m: i}); extraRefresh()})
      note(() => 'm = ' + (TRUNC[s.m] || '∞') + ':  ' + scene.tr.improvements + ' improvements, ' + scene.tr.total + ' evaluation sweeps   /   dots: black after evaluation, amber after improvement')
    } else if (g === 'fig') {
      btn('Step it yourself in the main tower', () => {loadPreset(1, s); Object.assign(s, {op: 1, evalPol: 0, K: 0, c: 0}); app.go(lessons.findIndex(x => x.title === 'Turn the equation into an update'))})
      note(() => 'Random policy · −1 per step · γ = 1   /   k = 0, 1, 2, 3, 10, ∞ (1000 sweeps)   /   hover a cell for its four q values')
    } else if (g === 'jack') {
      dial('Policy', 'jack', () => 0, () => 4, v => 'π' + sub(v))
      note(() => {const J = scene.J, i = s.jack; return 'π' + sub(i) + ': evaluated in ' + J.sweeps[i] + ' sweeps' + (i < 4 ? '   /   improvement changes ' + J.changes[i] + ' of 441 states' : '   /   stable: optimal') + '   /   cars moved: red first → second, blue second → first'})
    } else if (g === 'gam') {
      dial('p_h', 'ph', () => .05, () => .95, v => v.toFixed(2), .05)
      note(() => 'p_h = ' + fmt(s.ph) + '   /   ' + scene.gb.sweeps + ' in-place sweeps to Δ < 10⁻¹⁰   /   v(50) = ' + fmt(scene.gb.final[49], 4) + '   /   stake at 50: ' + scene.gb.stakes[49] + ', at 51: ' + scene.gb.stakes[50])
    }
    ui = () => {sync.forEach(f => f()); extraSync()}
    ui()
  }
  const rmax = () => Math.max(Math.abs(s.rStep), ...G.exitR.map(Math.abs))
  const vstarSweeps = () => {const m = makeMDP(specOf(s)); return sweepsToTheta(m, new Array(m.n).fill(0), 'max', undefined, 'two', THETA).k}
  function stepBackup(d: number) {
    const n = liveCount()
    let K = s.K, c = s.c + d
    if (c > n) {K++; c = c - n}
    if (c === n) {K++; c = 0}
    if (c < 0) {if (K === 0) c = 0; else {K--; c = n + c}}
    // The lookahead follows the state just backed up (sweep order is grid order unless random).
    const open = G.kinds.flatMap((k, i) => k === '.' ? [i] : [])
    update({K, c, sel: c > 0 && s.order !== 2 ? open[c - 1] : s.sel})
  }

  // ---------------------------------------------------------------- panel extras
  let extraSync = () => {}, extraHost: HTMLElement | undefined
  function extraRefresh() {if (extraHost) {extraHost.replaceChildren(); panel(extraHost)}}
  function panel(host: HTMLElement) {
    extraSync = () => {}
    const l = lessons[current]
    if (l.panel === 'editor') editor(host)
    else if (l.panel === 'sweeplog') sweepLog(host)
    else if (l.panel === 'compare') compare(host)
    else if (l.panel === 'gpi') gpiTable(host)
    else if (l.panel === 'checker') checker(host)
    else if (l.panel === 'cost') cost(host)
    extraSync()
  }
  function editor(host: HTMLElement) {
    const box = el('div', host, 'editor')
    el('p', box, 'treenote', 'Edit the grid. Choose a tool, then click cells. Exits are terminal; their reward is paid on entering. “Your arrows” sets the policy used by “Your arrows” in the dock.')
    const tools = el('div', box, 'buttons')
    let tool = 0
    const names = ['Open', 'Wall', 'Exit', 'Your arrows']
    const tb = names.map((t, i) => button(tools, t, () => {tool = i; tb.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)))}))
    tb[0].setAttribute('aria-pressed', 'true')
    const rlab = el('label', box, 'inline', 'Exit reward ')
    const rin = el('input', rlab); rin.value = '10'; rin.inputMode = 'decimal'; rin.ariaLabel = 'Reward for new exits'
    const grid = el('div', box, 'cells')
    grid.style.gridTemplateColumns = 'repeat(' + G.W + ', 44px)'
    const cells: HTMLButtonElement[] = []
    for (let i = 0; i < G.H * G.W; i++) {
      const b = button(grid, '', () => {
        const kinds = G.kinds.slice()
        if (tool === 3) {if (kinds[i] === '.') G.yours[i] = (G.yours[i] + 1) % 4}
        else {
          kinds[i] = (['.', '#', 'x'] as Kind[])[tool]
          if (kinds.filter(k => k === '.').length < 1) return
          if (tool === 2) {const r = Number(rin.value); G.exitR[i] = Number.isFinite(r) ? clamp(r, -100, 100) : 10}
          G.kinds = kinds
          G.yours[i] = kinds[i] === '.' ? Math.max(0, G.yours[i]) : -1
          G.name = 'Your grid'; G.source = 'Your edits'
        }
        if (G.kinds[s.sel] !== '.') s.sel = G.kinds.indexOf('.')
        redraw(); ui()
      })
      b.ariaLabel = 'Cell ' + cellName(specOf(s), i)
      cells.push(b)
    }
    extraSync = () => cells.forEach((b, i) => {
      const k = G.kinds[i]
      b.textContent = k === '#' ? '■' : k === 'x' ? fmtR(G.exitR[i]) : ['↑', '→', '↓', '←'][G.yours[i]] ?? ''
      b.className = 'cell ' + (k === '#' ? 'wall' : k === 'x' ? (G.exitR[i] >= 0 ? 'good' : 'bad') : '') + (i === s.sel ? ' sel' : '')
    })
  }
  function sweepLog(host: HTMLElement) {
    const box = el('div', host, 'log')
    const m = makeMDP(specOf(s)), pi = s.evalPol === 0 ? uniform(m) : undefined
    el('p', box, 'treenote', 'Sweeps until the largest change Δ falls below θ = ' + THETA + ', from v₀ = 0, for each update order:')
    const t = el('table', box, 'counts')
    const head = el('tr', t); ['Order', 'Value iteration', 'Evaluation (random π)'].forEach(x => el('th', head, '', x))
    ;(['two', 'inplace', 'random'] as const).forEach((o, i) => {
      const r = el('tr', t)
      el('td', r, '', ['Two arrays', 'In place', 'Random states'][i])
      const a = sweepsToTheta(m, new Array(m.n).fill(0), 'max', undefined, o, THETA), b = sweepsToTheta(m, new Array(m.n).fill(0), 'eval', pi ?? uniform(m), o, THETA)
      el('td', r, '', a.converged ? String(a.k) : 'diverges'); el('td', r, '', b.converged ? String(b.k) : 'never')
    })
    const list = el('ol', box, 'deltas')
    extraSync = () => {
      list.replaceChildren()
      scene.run.deltas.forEach((d, k) => el('li', list, k === scene.run.deltas.length - 1 ? 'now' : '', 'sweep ' + (k + 1) + '   Δ = ' + fmt(d, 4)))
      if (!scene.run.deltas.length) el('li', list, '', 'No sweeps yet: v₀ = 0 everywhere.')
    }
  }
  function compare(host: HTMLElement) {
    const box = el('div', host, 'log')
    const m = makeMDP(specOf(s))
    const vi = sweepsToTheta(m, new Array(m.n).fill(0), 'max', undefined, 'two', THETA)
    const p = scene.piRun
    const t = el('table', box, 'counts')
    const rows: [string, string, string][] = [
      ['', 'Value iteration', 'Policy iteration'],
      ['Iterations', vi.k + ' sweeps', p.length + ' policies (' + (p.length - 1) + ' improvements)'],
      ['Sweeps of backups', String(vi.k), p.map(x => x.sweeps).join(' + ') + ' = ' + p.reduce((a, x) => a + x.sweeps, 0)],
      ['Cold evaluations', '—', p.map(x => x.cold).join(' + ') + ' = ' + p.reduce((a, x) => a + x.cold, 0)],
      ['Each sweep backs up', liveCount() + ' states × 4 actions', liveCount() + ' states × 1 action (+ 4 to improve)']]
    rows.forEach((r, i) => {const tr = el('tr', t); r.forEach(x => el(i ? 'td' : 'th', tr, '', x))})
    const n = m.states.length
    el('p', box, 'treenote', 'Deterministic policies for this grid: 4^' + liveCount() + ' = ' + (4 ** liveCount()).toExponential(2).replace('e+', ' × 10^') + '. Policy iteration visited ' + p.length + ' of them. Linear solve per evaluation: about n³ = ' + (n ** 3).toLocaleString() + ' operations for n = ' + n + '.')
  }
  function gpiTable(host: HTMLElement) {
    const box = el('div', host, 'log')
    el('p', box, 'treenote', 'Truncated policy iteration from ' + PI_STARTS[s.pi0].toLowerCase() + ': m evaluation sweeps between greedy improvements, stopping when the policy is stable and Δ < θ.')
    const t = el('table', box, 'counts')
    const head = el('tr', t); ['m', 'Improvements', 'Evaluation sweeps'].forEach(x => el('th', head, '', x))
    const trs: HTMLElement[] = []
    TRUNC.forEach((m, i) => {
      const r = el('tr', t); trs.push(r)
      const run = scene.truncRuns[i]
      el('td', r, '', m ? String(m) + (m === 1 ? ' (value iteration)' : '') : '∞ (policy iteration)'); el('td', r, '', String(run.improvements)); el('td', r, '', String(run.total))
      r.onclick = () => update({m: i})
    })
    extraSync = () => trs.forEach((r, i) => r.classList.toggle('now', i === s.m))
  }
  function cost(host: HTMLElement) {
    const box = el('div', host, 'log')
    const n = scene.m.states.length, k = 4, succ = 3
    const t = el('table', box, 'counts')
    const head = el('tr', t); ['States n', 'Inverse ≈ n³', 'One sweep ≈ n·k·3', 'Policies kⁿ'].forEach(x => el('th', head, '', x))
    for (const N of [n, 1000, 1e6]) {
      const r = el('tr', t)
      el('td', r, '', N === n ? n + ' (this grid)' : N.toLocaleString())
      el('td', r, '', sci(N ** 3)); el('td', r, '', sci(N * k * succ)); el('td', r, '', '10^' + Math.round(N * Math.log10(k)).toLocaleString())
    }
    const sw = Math.ceil(Math.log(THETA / rmax()) / Math.log(s.gamma))
    const err = scene.run.storeys.map((v, i) => [i, Math.max(...scene.m.states.map(x => Math.abs(v[x] - scene.vstar.v[x])))])
    el('p', box, 'treenote', 'Sweeps for error below ' + THETA + ' × R_max with γ = ' + fmt(s.gamma) + ': log θ / log γ ≈ ' + (Number.isFinite(sw) ? sw : '∞') + '. Slide 22’s bound after i sweeps from zero, against the real error on this grid:')
    const t2 = el('table', box, 'counts')
    const h2 = el('tr', t2); ['i', 'γⁱ R_max/(1−γ)', 'max |vᵢ − v*|'].forEach(x => el('th', h2, '', x))
    const m = makeMDP(specOf(s)), r = sweeps(m, new Array(m.n).fill(0), 'max', undefined, 'two', 20)
    for (const i of [0, 1, 2, 5, 10, 20]) {
      const tr = el('tr', t2)
      el('td', tr, '', String(i)); el('td', tr, '', s.gamma < 1 ? fmt(Math.pow(s.gamma, i) * rmax() / (1 - s.gamma), 3) : '∞')
      el('td', tr, '', fmt(Math.max(...m.states.map(x => Math.abs(r.storeys[i][x] - scene.vstar.v[x]))), 4))
    }
    void err
  }
  function sci(x: number) {return x < 1e5 ? Math.round(x).toLocaleString() : x.toExponential(1).replace('e+', ' × 10^')}
  function checker(host: HTMLElement) {
    const box = el('div', host, 'checker')
    el('label', box, '', 'Grid')
    const gridSel = choose(box, 'Grid', PRESETS, s.preset, i => {loadPreset(i, s); Object.assign(s, {K: 2, c: 0}); redraw(); widgets(); extraRefresh()})
    gridSel.className = 'wide'
    el('label', box, '', 'Algorithm and sweep')
    const row = el('div', box, 'buttons')
    let alg = s.op, sweep = 1
    const algSel = choose(row, 'Algorithm', ['Value iteration (max)', 'Policy evaluation, random π'], alg, i => {alg = i; update({op: i, evalPol: 0}); out.replaceChildren()})
    const swSel = choose(row, 'Sweep', ['Sweep 1 (v₁ from v₀ = 0)', 'Sweep 2 (v₂ from v₁)'], 0, i => {sweep = i + 1; out.replaceChildren()})
    void algSel; void swSel
    el('p', box, 'treenote', 'γ = ' + fmt(s.gamma) + ', slip ' + fmt(s.slip) + ', step reward ' + fmtR(s.rStep) + '. Exits are terminal (value 0); their reward is paid on entering.')
    const grid = el('div', box, 'cells')
    grid.style.gridTemplateColumns = 'repeat(' + G.W + ', 62px)'
    const inputs: (HTMLInputElement | undefined)[] = []
    for (let i = 0; i < G.H * G.W; i++) {
      const k = G.kinds[i]
      if (k === '.') {const inp = el('input', grid, 'cellin'); inp.inputMode = 'decimal'; inp.placeholder = '?'; inp.ariaLabel = 'Your value for ' + cellName(specOf(s), i); inputs.push(inp)}
      else {el('span', grid, 'cell ' + (k === '#' ? 'wall' : G.exitR[i] >= 0 ? 'good' : 'bad'), k === '#' ? '■' : fmtR(G.exitR[i])); inputs.push(undefined)}
    }
    const out = el('div', box, 'verdict')
    button(box, 'Check my sweep', () => {
      const m = makeMDP(specOf(s)), r = sweeps(m, new Array(m.n).fill(0), alg ? 'eval' : 'max', uniform(m), 'two', sweep)
      const want = r.storeys[sweep], prev = r.storeys[sweep - 1]
      out.replaceChildren()
      const wrong: number[] = [], blank: number[] = []
      inputs.forEach((inp, i) => {
        if (!inp) return
        const t = inp.value.trim().replace('−', '-')
        if (!t) {blank.push(i); inp.classList.remove('ok', 'bad'); return}
        const ok = Math.abs(Number(t) - want[i]) < .011
        inp.classList.toggle('ok', ok); inp.classList.toggle('bad', !ok)
        if (!ok) wrong.push(i)
      })
      const total = inputs.filter(Boolean).length
      el('p', out, wrong.length || blank.length ? 'bad' : 'ok', (total - wrong.length - blank.length) + ' of ' + total + ' cells right' + (blank.length ? ', ' + blank.length + ' blank' : '') + '.')
      for (const i of wrong.slice(0, 4)) {
        const qs = qAll(m, prev, i)
        el('p', out, '', cellName(m.spec, i) + ': ' + (alg ? 'Σ ¼ × (' + qs.map(x => fmt(x, 3)).join(', ') + ')' : 'max(' + qs.map((x, a) => ACT[a] + ' ' + fmt(x, 3)).join(', ') + ')') + ' = ' + fmt(want[i], 3) + '. You wrote ' + inputs[i]!.value + '.')
      }
      if (wrong.length > 4) el('p', out, '', '… and ' + (wrong.length - 4) + ' more.')
      CHECK.k = sweep; CHECK.wrong = wrong
      update({K: sweep, c: 0, op: alg, order: 0, evalPol: 0, sel: wrong[0] ?? s.sel}); redraw()
    }, 'primary')
    button(box, 'Show the answer', () => {
      const m = makeMDP(specOf(s)), r = sweeps(m, new Array(m.n).fill(0), alg ? 'eval' : 'max', uniform(m), 'two', sweep)
      inputs.forEach((inp, i) => {if (inp) {inp.value = fmt(r.storeys[sweep][i], 3).replace('−', '-'); inp.classList.remove('ok', 'bad')}})
      CHECK.k = -1; CHECK.wrong = []
      update({K: sweep, c: 0, op: alg, order: 0, evalPol: 0}); redraw()
    })
  }

  for (const [i, l] of lessons.entries()) l.extra = host => {
    const pin = (world as unknown as {selected?: unknown}).selected
    if (!restored && !pin && current !== i) resetTo(l)
    restored = false; current = i; CHECK.k = -1; CHECK.wrong = []
    redraw()
    widgets()
    extraHost = host; panel(host)
  }
  redraw()
})
