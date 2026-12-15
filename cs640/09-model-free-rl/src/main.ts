import * as T from 'three'
import {mount, button, el, choose, slider, toggle} from '../../../engine/index.ts'
import type {View, Block} from '../../../engine/types.ts'
import {build, PLUM, type Scene} from './scene.ts'
import {initial, editor, gridOf, isDefaultGrid, METHODS, type State} from './live.ts'
import {lessons, chapters, directions, type Place} from './study.ts'
import {questions} from './quiz.ts'
import {overlay} from './overlay.ts'
import {ACTIONS, ARROWS, CLIFF, WALL, GOAL, START, PLAIN, METHOD_NAME, cliffWorld, checkUpdate, drive, predictedTotal, driveErrors, trim, type Check} from './rl.ts'
import './style.css'

document.body.classList.add('mfrl09')
const overview: View = {direction: directions.overview[0], padding: directions.overview[1]}
const s = initial()
const keys = Object.keys(s) as (keyof State)[]
let scene: Scene = build(s), restored = false, current = -1, night = false
let ui = () => {}, update = (_: Partial<State>) => {}

const state = {
  encode: () => keys.map(k => s[k]).join(',') + '|' + editor.cells.join(''),
  restore: (v: string) => {
    const [nums, cells] = v.split('|')
    const a = (nums ?? '').split(',').map(Number)
    if (a.length !== keys.length || a.some(x => !Number.isFinite(x))) return
    const next = {...s}
    keys.forEach((k, i) => next[k] = a[i])
    const clamp = (k: keyof State, lo: number, hi: number) => next[k] = Math.max(lo, Math.min(hi, next[k]))
    clamp('method', 0, 3); clamp('alpha', .05, 1); clamp('gamma', .5, 1); clamp('eps', 0, 1); clamp('ep', 0, 5000); clamp('upd', 0, 2000)
    clamp('dAlpha', .05, 1); clamp('oAlpha', .02, 1); clamp('wEp', 0, 100); clamp('duEp', 0, 500); clamp('biasEp', 0, 300); clamp('nB', 1, 50); clamp('draw', 1, 9999); clamp('nS', 1, 50)
    clamp('stepR', -10, 10); clamp('cliffR', -1000, 0); clamp('goalR', -100, 100); clamp('duA', .05, 1); clamp('duE', 0, .5)
    if (cells && /^[0-4]{48}$/.test(cells) && cells.split('').filter(c => c === '4').length === 1) editor.cells = cells.split('').map(Number)
    Object.assign(s, next); restored = true
  }
}

// ------------------------------------------------------------------ steps and their cameras
const stations: [string, string][] = [['Backups', 'Three ways to back up a value'], ['Drive home', 'Predicting the drive home'], ['Random walk', 'A random walk'],
  ['Q landscape', 'Learn q* instead'], ['Cliff duel', 'Safe path or optimal path'], ['Max bias', 'A max of noisy estimates'], ['Afterstates', 'Afterstates'], ['Update checker', 'Check your own update']]
function idsFor(place: Place): string[] {
  const g = scene.groups
  switch (place) {
    case 'overview': return []
    case 'backups': return g.backups
    case 'two': return ['qgrid', 'walkTD', 'walkMC', 'walkLine', 'walkWall', 'drive', 'office']
    case 'drive': return ['drive', 'road']
    case 'office': return ['office', 'drive', 'road']
    case 'walkBars': return ['walkLine', 'walkTD', 'walkMC']
    case 'walk': return ['walkWall', 'walkTD', 'walkMC', 'walkLine']
    case 'pred': return ['pred', 'predMC', 'predData']
    case 'land': return ['qgrid', 'qaxis', 'agent', 'goalMark']
    case 'landUpdate': case 'landClose': return ['agent']
    case 'landGoal': return ['goalMark']
    case 'landLeft': case 'landBack': case 'landTop': case 'landRight': return ['qgrid', 'qaxis', 'agent', 'goalMark']
    case 'duel': return g.duel
    case 'duelTables': return ['duelS', 'duelE', 'duelQ']
    case 'duelWall': return ['duelWall']
    case 'ctl': return g.duel.filter(id => id.startsWith('k') || id.startsWith('ek'))
    case 'bias': return ['mbWall']
    case 'biasBars': return ['mbQ', 'mbD', 'mbStates']
    case 'after': return ['ttt1', 'ttt2', 'ttt3', 'aft1', 'aft2']
  }
}
function views() {
  for (const l of lessons) {
    l.sweep = []
    if (l.place === 'overview') {Object.assign(l.view, overview, {ids: undefined, focus: undefined}); continue}
    const [direction, padding] = directions[l.place], have = new Set(scene.blocks.map(b => b.id))
    const ids = idsFor(l.place).flatMap(id => have.has(id + 'Cap') ? [id, id + 'Cap'] : [id])
    const focus = ['landUpdate', 'landClose', 'landGoal'].includes(l.place) ? ['qgrid', 'qaxis', 'agent', 'goalMark'] : l.place === 'bias' ? ['mbWall', 'mbStates'] : undefined
    Object.assign(l.view, {ids, direction, padding, focus})
  }
}
let flying = () => false
for (const [i, l] of lessons.entries()) {
  l.onTime = f => {
    if (!f || current !== i || flying()) return
    if (l.drive === 'episodes') update({ep: Math.round(f * (l.span ?? 100)), upd: 0})
    if (l.drive === 'walk') update({wEp: Math.round(f * 100)})
    if (l.drive === 'duel') update({duEp: Math.round(f * (l.span ?? 500))})
    if (l.drive === 'bias') update({biasEp: Math.round(f * (l.span ?? 300))})
    if (l.drive === 'draws') update({draw: 1 + Math.min(l.span ?? 40, Math.floor(f * (l.span ?? 40)))})
    if (l.drive === 'alpha') update({dAlpha: Math.round((1 - .9 * f) * 20) / 20})
  }
}

const app = mount({
  title: 'Model-free reinforcement learning', number: '09', chapters, questions, state, overview,
  home: location.pathname.includes('/review/site/') ? '../../../../offline/index.html' : undefined,
  theme: {accent: PLUM, sky: '#F3EFE6', panel: '#FBF9F4', family: PLUM, flow: PLUM},
  legend: [[PLUM, 'Learned value · greedy choice · TD'], ['#77726A', 'Monte Carlo · Sarsa · Double Q'], ['#E2452B', 'TD error · cliff · off the scale']]
}, ({world, dock, refresh}) => {
  const root = dock.closest('main')!
  const brand = root.querySelector('.brand')
  if (brand?.lastChild) brand.lastChild.textContent = 'Unit 2'
  const W = world as unknown as {flight?: {time: number}, blocks: Map<string, {spec: Block}>, dirty: Set<string>, links: Map<string, {spec: {from: {id: string}, to: {id: string}}}>, path: (p: unknown) => void, style: () => void, stale: boolean}
  flying = () => !!W.flight && W.flight.time < 1
  // A soft light from the viewer's side, so that white bars read as white paper rather than grey blocks (engine request).
  const front = new T.DirectionalLight(0xffffff, 1.35)
  front.position.set(2, 3, 10); front.layers.enableAll()
  ;(world as unknown as {scene: T.Scene}).scene.add(front)
  const miniBtn = button(dock, '', () => {world.onFree?.(); world.frame(overview)}, 'locator')
  miniBtn.title = 'Frame the whole map'
  const mini = el('canvas', miniBtn)
  mini.width = 380; mini.height = 168
  const lab = el('div', dock, 'lab'), bar = el('div', lab, 'row'), controls = el('div', lab, 'row controls')
  const status = el('div', lab, 'feedback')
  overlay(world, () => scene, mini, title => app.go(lessons.findIndex(l => l.title === title)))
  const jump = choose(bar, 'Jump to a place', ['Go to…', ...stations.map(t => t[0])], 0, i => {
    if (i) app.go(lessons.findIndex(l => l.title === stations[i - 1][1])); jump.selectedIndex = 0
  })
  const caption = el('span', bar, 'sentence')
  button(bar, 'Reset', () => {const l = lessons[current]; editor.cells = cliffWorld().cells.slice(); Object.assign(s, initial(), l.defaults); redraw(true); widgets(); extraRefresh()})
  const appearance = world.appearance.bind(world)
  world.appearance = m => {night = m === 'night'; appearance(m); if (current >= 0) redraw(true)}

  let links: string[] = [], previous = new Map<string, string>()
  const signature = (b: Block) => JSON.stringify([b.at, b.size, b.thickness, b.shape, b.cols, b.gap, b.plane, b.values.length,
    Array.from(b.values, (v, i) => b.tint?.(i, v)), Array.from(b.values, (v, i) => +(b.height?.(i, v) ?? 0).toFixed(4))])
  function saveRun() {
    const p = new URLSearchParams(location.hash.slice(1))
    p.set('run', state.encode()); history.replaceState(null, '', '#' + p)
  }
  /** Rebuild the scene. A full refresh re-frames the camera; a light one only updates geometry, so orbiting survives. */
  function redraw(full = false) {
    scene = build(s, night)
    views()
    const keep = new Set(scene.paths.map(p => p.id)), blocks = new Set(scene.blocks.map(b => b.id))
    const same = !full && links.length === keep.size && links.every(id => keep.has(id)) && world.ids().length === blocks.size + keep.size && world.ids().every(id => blocks.has(id) || keep.has(id))
    for (const id of links) if (!keep.has(id)) world.remove(id)
    links = [...keep]
    for (const id of world.ids()) if (!blocks.has(id) && !keep.has(id)) {world.remove(id); previous.delete(id)}
    for (const b of scene.blocks) {
      const sig = signature(b)
      b.version = previous.get(b.id) === sig ? W.blocks.get(b.id)?.spec.version : {}
      previous.set(b.id, sig)
      world.block(b)
    }
    if (same) {
      for (const p of scene.paths) {const old = W.links.get(p.id); if (!old || W.dirty.has(p.from.id) || W.dirty.has(p.to.id)) world.path(p); else (old as {spec: unknown}).spec = p}
      W.dirty.clear(); W.style(); W.stale = true; saveRun()
    } else {
      for (const p of scene.paths) world.path(p)
      refresh()
    }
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
    function dial(label: string, key: keyof State, min: number, max: number, step: number, format = (v: number) => String(v)) {
      const e = slider(controls, label, s[key], min, max, step, v => update({[key]: v}), format)
      sync.push(() => {e.value = String(s[key]); (e.previousElementSibling as HTMLOutputElement).value = format(s[key])})
      return e
    }
    function flag(label: string, get: () => boolean, set: (on: boolean) => void) {
      const t = toggle(controls, label, get(), set)
      t.classList.add('flag')
      sync.push(() => t.setAttribute('aria-pressed', String(get())))
    }
    caption.textContent = l.title
    if (g === 'drive' || g === 'office') {
      if (g === 'office') {
        sel('Step size', ['α 0.05', 'α 0.1', 'α 0.2', 'α 0.5'], () => [.05, .1, .2, .5].indexOf(s.oAlpha), i => update({oAlpha: [.05, .1, .2, .5][i]}))
        note(() => {const o = scene.charts.find(c => c.id === 'office')!; const td = o.curves[1].pts, mc = o.curves[0].pts
          return 'New office, α ' + s.oAlpha + '   /   RMS error after 10 days: TD ' + trim(td[10][1], 2) + ' min, MC ' + trim(mc[10][1], 2) + ' min   /   after 30 days: TD ' + trim(td[30][1], 2) + ', MC ' + trim(mc[30][1], 2)})
      } else {
        sel('Target', ['Monte Carlo: the actual outcome', 'TD: the next prediction'], () => s.dMode, i => update({dMode: i}))
        dial('Step size α', 'dAlpha', .05, 1, .05, v => v.toFixed(2))
        note(() => {const e = driveErrors(s.dMode ? 'td' : 'mc')
          return (s.dMode ? 'TD errors ' : 'MC errors ') + e.join(', ') + ' (sum ' + e.reduce((a, b) => a + b, 0) + ')   /   new predictions to go: ' + drive.toGo.slice(0, 5).map((v, i) => trim(v + s.dAlpha * e[i], 2)).join(', ')})
      }
    } else if (g === 'pred') {
      note(() => 'Batch TD: V(A) = 0.75, V(B) = 0.75   /   batch MC: V(A) = 0, V(B) = 0.75   /   8 episodes')
    } else if (g === 'walk' || g === 'walkBars' || g === 'backups') {
      dial('Walks seen', 'wEp', 0, 100, 1)
      btn('Next walk', () => update({wEp: Math.min(100, s.wEp + 1)}))
      {
        sel('TD α', ['TD α 0.05', 'TD α 0.1', 'TD α 0.15'], () => [.05, .1, .15].indexOf(s.aTD), i => update({aTD: [.05, .1, .15][i]}))
        sel('MC α', ['MC α 0.01', 'MC α 0.02', 'MC α 0.03', 'MC α 0.04'], () => [.01, .02, .03, .04].indexOf(s.aMC), i => update({aMC: [.01, .02, .03, .04][i]}))
        flag('Batch updating', () => !!s.batch, on => update({batch: on ? 1 : 0}))
      }
      note(() => {
        const w = scene.charts.find(c => c.id === 'walkWall')!, k = Math.min(s.wEp, 100)
        const td = w.curves[1].pts.find(p => p[0] === k)?.[1], mc = w.curves[0].pts.find(p => p[0] === k)?.[1]
        const last = scene.blocks.find(b => b.id === 'walkTD')
        return (s.batch ? 'Batch' : 'Online') + '   /   ' + s.wEp + ' walks   /   RMS over 100 runs: TD ' + (td === undefined ? '—' : trim(td, 3)) + ', MC ' + (mc === undefined ? '—' : trim(mc, 3)) + (last ? '   /   hover a bar for its value' : '')
      })
    } else if (g.startsWith('land')) {
      sel('Method', METHODS.map(m => METHOD_NAME[m]), () => s.method, i => update({method: i, ep: 0, upd: 0}))
      dial('α', 'alpha', .05, 1, .05, v => v.toFixed(2))
      dial('ε', 'eps', 0, .5, .01, v => v.toFixed(2))
      dial('γ', 'gamma', .5, 1, .05, v => v.toFixed(2))
      btn('One update', () => {const L = scene.land.L; update(L.epLen + 1 >= L.cap ? {ep: s.ep + 1, upd: 0} : {upd: s.upd + 1}); syncUpdate()}, 'Take one step and make one update')
      btn('Episode', () => update({ep: s.ep + 1, upd: 0}), 'Finish this episode')
      btn('+100', () => update({ep: s.ep + 100, upd: 0}), 'Run 100 more episodes')
      btn('+1000', () => update({ep: s.ep + 1000, upd: 0}), 'Run 1,000 more episodes')
      btn('Restart', () => update({ep: 0, upd: 0}), 'Start again from Q = 0')
      btn('New seed', () => update({seed: s.seed % 997 + 1, ep: 0, upd: 0}), 'Same settings, different random numbers')
      note(() => {
        const L = scene.land.L, R = L.returns, k = Math.min(50, R.length)
        const avg = k ? R.slice(-k).reduce((a, b) => a + b, 0) / k : NaN
        return METHOD_NAME[METHODS[s.method]] + '   /   episode ' + (L.episode + 1) + ', step ' + (L.epLen + 1) + '   /   ' + L.updates.toLocaleString() + ' updates' +
          (k ? '   /   return, last ' + k + ' episodes: ' + trim(avg, 1) : '') + (scene.status.land ? '   /   ' + scene.status.land : '') + (isDefaultGrid() ? '' : '   /   your grid')
      })
    } else if (g.startsWith('duel') || g === 'ctl') {
      dial('Episodes', 'duEp', 0, 500, 1)
      sel('Step size', ['α 0.1', 'α 0.3', 'α 0.5', 'α 0.7', 'α 1'], () => [.1, .3, .5, .7, 1].indexOf(s.duA), i => update({duA: [.1, .3, .5, .7, 1][i]}))
      sel('Exploration', ['ε 0.01', 'ε 0.05', 'ε 0.1', 'ε 0.2'], () => [.01, .05, .1, .2].indexOf(s.duE), i => update({duE: [.01, .05, .1, .2][i]}))
      sel('Board', ['Reward per episode', 'Reward against α (Fig. 6.3)'], () => s.duWall, i => update({duWall: i}))
      note(() => 'After ' + s.duEp + ' episodes   /   Sarsa: ' + scene.status.sarsa + '   /   Q-learning: ' + scene.status.q + '   /   Expected: ' + scene.status.expected)
    } else if (g === 'biasBars') {
      btn('Draw again', () => update({draw: s.draw % 9999 + 1}), 'Draw a fresh set of noisy estimates')
      sel('Actions', ['2 actions', '5 actions', '10 actions', '30 actions'], () => [2, 5, 10, 30].indexOf(s.nB), i => update({nB: [2, 5, 10, 30][i]}))
      sel('Rewards per estimate', ['1 reward each', '5 rewards each', '20 rewards each'], () => [1, 5, 20].indexOf(s.nS), i => update({nS: [1, 5, 20][i]}))
      note(() => scene.status.bias)
    } else if (g === 'bias') {
      dial('Episodes', 'biasEp', 0, 300, 1)
      sel('Actions at B', ['2 actions', '5 actions', '10 actions', '30 actions'], () => [2, 5, 10, 30].indexOf(s.nB), i => update({nB: [2, 5, 10, 30][i]}))
      note(() => {const c = scene.charts.find(x => x.id === 'mbWall')!, q = c.curves[0].pts, d = c.curves[1].pts, k = Math.max(1, Math.min(300, s.biasEp)) - 1
        return 'Episode ' + (k + 1) + '   /   left from A: Q-learning ' + Math.round(100 * q[k][1]) + '%, Double Q ' + Math.round(100 * d[k][1]) + '%   /   optimal ε-greedy 5%   /   ' + s.nB + ' actions at B   /   ' + (s.nB === 10 ? '10,000 runs' : '1,000 live runs')})
    } else if (g === 'after') {
      note(() => 'Two position–move pairs, one afterstate   /   X at square 1 then square 9, or square 9 then square 1')
    } else {
      note(() => 'Drag to orbit · scroll to zoom · click any bar for its value and how it was computed')
    }
    ui = () => {sync.forEach(f => f()); extraSync()}
    ui()
  }

  // ---------------------------------------------------------------- the panel
  let extraSync = () => {}, extraHost: HTMLElement | undefined, syncUpdate = () => {}
  function extraRefresh() {if (extraHost) {extraHost.replaceChildren(); panel(extraHost)}}
  function panel(host: HTMLElement) {
    extraSync = () => {}; syncUpdate = () => {}
    const l = lessons[current], g = l.place
    if (g === 'drive') driveTable(host)
    if (g.startsWith('land')) {
      if (l.title === 'Check your own update') checker(host)
      else {lastUpdate(host); gridEditor(host)}
    }
    extraSync()
  }
  function driveTable(host: HTMLElement) {
    const t = el('table', host, 'drive')
    const head = el('tr', t)
    ;['State', 'Elapsed', 'To go', 'Total', 'MC error', 'TD error'].forEach(h => el('th', head, '', h))
    const mc = driveErrors('mc'), td = driveErrors('td')
    drive.states.forEach((n, i) => {
      const r = el('tr', t)
      ;[n, String(drive.elapsed[i]), String(drive.toGo[i]), String(predictedTotal[i]), i < 5 ? String(mc[i]) : '', i < 5 ? String(td[i]) : ''].forEach((x, j) => el('td', r, j >= 4 ? 'err' : '', x))
    })
    el('p', host, 'treenote', 'Sutton & Barto Example 6.1 (slide 9). Errors are actual-or-next minus current prediction of the time to go; with α they become changes of α × error.')
  }
  function lastUpdate(host: HTMLElement) {
    const box = el('div', host, 'update')
    syncUpdate = () => {
      box.replaceChildren()
      const u = scene.lastUpdate
      if (!u) {el('p', box, 'treenote', 'No update yet. Press “One update” in the dock.'); return}
      const g = scene.land.g, name = (st: number) => '(' + (Math.floor(st / g.cols) + 1) + ',' + (st % g.cols + 1) + ')'
      el('div', box, 'cap', 'The last update · episode ' + (u.episode + 1) + (u.method === 'double' ? ' · table Q' + u.table : ''))
      const rows: [string, string][] = [
        ['s_i, a_i', name(u.s) + ', ' + ACTIONS[u.a] + ' ' + ARROWS[u.a] + (u.explored ? ' (random, ε)' : ' (greedy)')],
        ['r_i, t_i', u.r + ', ' + name(u.t) + (u.fell ? ' (fell, back to S)' : u.done ? ' (goal)' : '')],
        ['Q[t_i, ·]', u.nextValues.map((v, b) => ARROWS[b] + ' ' + trim(v, 2)).join('  ')],
        [u.contHow.replace('Q[t, a_{i+1}]', 'Q[t, a′]'), trim(u.cont, 3) + (u.method === 'sarsa' && u.next !== undefined ? '  (a′ = ' + ACTIONS[u.next] + ')' : '')],
        ['target', u.r + ' + ' + trim(u.gamma) + ' × ' + trim(u.cont, 3) + ' = ' + trim(u.target, 3)],
        ['old Q[s_i, a_i]', trim(u.old, 3)],
        ['TD error δ', trim(u.target, 3) + ' − ' + trim(u.old, 3) + ' = ' + trim(u.delta, 3)],
        ['new value', trim(u.old, 3) + ' + ' + trim(u.alpha) + ' × ' + trim(u.delta, 3) + ' = ' + trim(u.updated, 3)]]
      const t = el('table', box, 'calc')
      for (const [a, b] of rows) {const r = el('tr', t); el('th', r, '', a); el('td', r, a === 'TD error δ' ? 'err' : a === 'new value' ? 'new' : '', b)}
    }
    const old = extraSync
    extraSync = () => {old(); syncUpdate()}
  }
  function gridEditor(host: HTMLElement) {
    const more = el('details', host, 'calls')
    el('summary', more, '', 'Edit the gridworld')
    const kinds = ['Plain', 'Cliff', 'Wall', 'Goal', 'Start']
    const pick = choose(more, 'Paint', kinds.map(k => 'Paint: ' + k), editor.paint, i => editor.paint = i)
    pick.classList.add('paint')
    const grid = el('div', more, 'gridedit')
    const cells: HTMLButtonElement[] = []
    for (let i = 0; i < 48; i++) {
      const b = button(grid, '', () => {
        const k = editor.paint
        if (editor.cells[i] === START && k !== START) return
        if (k === START) editor.cells = editor.cells.map(c => c === START ? PLAIN : c)
        editor.cells[i] = k
        s.ep = 0; s.upd = 0; redraw(); ui()
      })
      b.ariaLabel = 'Cell row ' + (Math.floor(i / 12) + 1) + ', column ' + (i % 12 + 1)
      cells.push(b)
    }
    const sync = () => cells.forEach((b, i) => {b.dataset.k = String(editor.cells[i]); b.textContent = ['', '', '', 'G', 'S'][editor.cells[i]]})
    const rewards = el('div', more, 'rewards')
    const num = (label: string, key: 'stepR' | 'cliffR' | 'goalR') => {
      const w = el('label', rewards, '', label)
      const inp = el('input', w); inp.inputMode = 'decimal'; inp.value = String(s[key])
      inp.onchange = () => {const v = Number(inp.value); if (!Number.isFinite(v)) {inp.value = String(s[key]); return}; update({[key]: v, ep: 0, upd: 0})}
    }
    num('Step', 'stepR'); num('Cliff', 'cliffR'); num('Goal', 'goalR')
    button(more, 'Restore the cliff world', () => {editor.cells = cliffWorld().cells.slice(); Object.assign(s, {stepR: -1, cliffR: -100, goalR: 0, ep: 0, upd: 0}); redraw(true); ui(); extraRefresh()})
    el('p', more, 'treenote', 'Click cells to paint them. The start cannot be erased, only moved. Changing the grid restarts learning; the ruler’s range follows q* of your grid.')
    const old = extraSync
    extraSync = () => {old(); sync()}
  }
  function checker(host: HTMLElement) {
    const box = el('div', host, 'checker')
    const methods: Check['method'][] = ['td', 'sarsa', 'q', 'expected']
    const names = ['TD(0) state value', 'Sarsa', 'Q-learning', 'Expected Sarsa (ε-greedy)']
    let m = 2
    const pick = choose(box, 'Method', names, m, i => {m = i; shape()})
    void pick
    const field = (label: string, value: string, hint = '') => {
      const w = el('label', box, '', label); const inp = el('input', w); inp.value = value; inp.inputMode = 'decimal'; if (hint) inp.placeholder = hint; return {w, inp}
    }
    const fa = field('α', '0.5'), fg = field('γ', '1'), fo = field('Current estimate, Q[s, a] or v(s)', '-2'), fr = field('Reward r', '-1')
    const fn = field('Next state’s values Q[t, ·] (or v(t) for TD)', '-3, -1.5, -4, -2', 'comma separated')
    const fx = field('Sarsa: next action a′ (1 = first value)', '4'), fe = field('Expected Sarsa: ε', '0.1')
    const term = el('label', box, 'inline'); const tbox = el('input', term); tbox.type = 'checkbox'; term.append(' Next state is terminal')
    const fy = field('Your new estimate', '', 'e.g. −2.25')
    const out = el('div', box, 'verdict')
    function shape() {fx.w.hidden = methods[m] !== 'sarsa'; fe.w.hidden = methods[m] !== 'expected'; fn.w.firstChild!.textContent = methods[m] === 'td' ? 'Next state’s value v(t)' : 'Next state’s values Q[t, ·]'}
    shape()
    const num = (v: string) => Number(v.replace(/[−–]/g, '-').trim())
    const buttons = el('div', box, 'buttons')
    button(buttons, 'Use the last update', () => {
      const u = scene.lastUpdate
      if (!u) {out.textContent = 'No update on the Q table yet.'; return}
      m = ({q: 2, sarsa: 1, expected: 3, double: 2} as Record<string, number>)[u.method]; pick.selectedIndex = m; shape()
      fa.inp.value = String(u.alpha); fg.inp.value = String(u.gamma); fo.inp.value = String(+u.old.toFixed(4)); fr.inp.value = String(u.r)
      fn.inp.value = u.nextValues.map(v => String(+v.toFixed(4))).join(', '); fx.inp.value = String((u.next ?? 0) + 1); fe.inp.value = String(s.eps)
      tbox.checked = false; fy.inp.value = ''
      out.textContent = u.method === 'double' ? 'Double Q-learning values its next action with the other table; the checker treats it as Q-learning on the shown values.' : ''
    })
    button(buttons, 'Check my update', () => {
      const next = fn.inp.value.split(/[,\s]+/).filter(Boolean).map(num)
      const c: Check = {method: methods[m], alpha: num(fa.inp.value), gamma: num(fg.inp.value), old: num(fo.inp.value), r: num(fr.inp.value), next, nextAction: Math.round(num(fx.inp.value)) - 1, epsilon: num(fe.inp.value), final: tbox.checked}
      out.replaceChildren()
      const bad = [c.alpha, c.gamma, c.old, c.r, ...next].some(x => !Number.isFinite(x)) || !next.length || (c.method === 'sarsa' && !tbox.checked && !(c.nextAction >= 0 && c.nextAction < next.length)) || (c.method === 'expected' && !(c.epsilon >= 0 && c.epsilon <= 1))
      if (bad) {el('p', out, 'bad', 'Some fields are not numbers, or the next action is outside the list.'); return}
      const v = checkUpdate(c), mine = num(fy.inp.value), ok = fy.inp.value.trim() !== '' && Math.abs(mine - v.updated) < .005
      el('p', out, ok ? 'ok' : 'bad', fy.inp.value.trim() === '' ? 'Correct value: ' + trim(v.updated, 4) + '.' : ok ? 'Correct: ' + trim(v.updated, 4) + '.' : 'You wrote ' + fy.inp.value + '; the update gives ' + trim(v.updated, 4) + '.')
      el('p', out, '', 'Next-state term: ' + v.how + '.')
      el('p', out, '', 'Target = ' + trim(c.r) + ' + ' + trim(c.gamma) + ' × ' + trim(v.cont, 4) + ' = ' + trim(v.target, 4) + '.  TD error = ' + trim(v.target, 4) + ' − ' + trim(c.old) + ' = ' + trim(v.delta, 4) + '.')
      el('p', out, '', 'New = ' + trim(c.old) + ' + ' + trim(c.alpha) + ' × ' + trim(v.delta, 4) + ' = ' + trim(v.updated, 4) + '.')
    }, 'primary')
    el('p', host, 'treenote', 'The default numbers are the worked example in Check yourself. Answers within 0.005 count as correct.')
  }

  for (const [i, l] of lessons.entries()) l.extra = host => {
    const pin = (world as unknown as {selected?: unknown}).selected
    if (!restored && !pin && current !== i) {
      const keepGrid = editor.cells.slice()
      Object.assign(s, initial(), l.defaults)
      editor.cells = keepGrid
      if (!isDefaultGrid() && !l.place.startsWith('land')) editor.cells = cliffWorld().cells.slice()
    }
    restored = false; current = i
    redraw(true)
    widgets()
    extraHost = host; panel(host)
  }
  void GOAL; void CLIFF; void WALL; void gridOf
  redraw(true)
})
