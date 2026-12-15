import {mount,button,el,choose,slider} from '../../../engine/index.ts'
import type {View,Block} from '../../../engine/types.ts'
import type {Mode} from '../../../engine/appearance.ts'
import * as M from './csp.ts'
import {build,type Built,type Zone} from './scene.ts'
import {initial,derive,editsOf,setEdits,encodeState,decodeState,WEIGHT_NAMES,type State} from './model.ts'
import {lessons,chapters,questions,type Lesson,type Anim} from './study.ts'
import {lens} from './lens.ts'
import {fmt} from './look.ts'
import './csp.css'

const s = initial()
let mode: Mode = 'light', built: Built = build(s, mode), restored = false, current = -1
let ui = () => {}
const overview: View = {direction: [0, 1.3, 1], padding: 1.02}
const state = {
  encode: () => encodeState(s),
  restore: (text: string) => { const v = decodeState(text); if (v) { Object.assign(s, v); restored = true } }
}
const quantum = (a: Anim) => {
  const D = built.D
  return {maze: D.maze.order.length, gt: Math.min(4096, D.count), bt: Math.min(360, D.bt.nodes.length), gac: D.gac.steps.length, sp: Math.min(40, D.split.nodes.length), walk: D.walk.states.length}[a]
}
let setProgress = (_a: Anim, _t: number) => {}
for (const [i, l] of lessons.entries()) {
  l.seconds = l.anim ? 50 : 40
  l.sweep = []
  l.onTime = f => {
    if (current !== i || !l.anim) return
    const n = quantum(l.anim)
    setProgress(l.anim, f > 0 ? Math.max(1, Math.ceil(f * n)) / n : 1)
  }
}

const app = mount({title: 'Constraint satisfaction', number: '02', chapters, questions, state, overview,
  home: location.pathname.includes('/review/site/') ? '../../../../offline/index.html' : undefined,
  theme: {accent: '#6B4FA0', sky: '#F3EFE6', panel: '#FBF9F4', family: '#6B4FA0'},
  legend: [['#6B4FA0', 'Network · route · solution'], ['#E2452B', 'Pruned · failed']]
}, ({world, dock, refresh}) => {
  const root = dock.closest('main')!
  // The engine's header names a fixed unit; this lecture belongs to Unit 1.
  const brand = root.querySelector('.brand')
  if (brand) for (const n of brand.childNodes) if (n.nodeType === 3) n.textContent = 'Unit 1'
  const miniBtn = button(dock, '', () => { world.onFree?.(); world.frame(overview) }, 'locator')
  miniBtn.title = 'Frame the whole map'
  const mini = el('canvas', miniBtn)
  mini.width = 384; mini.height = 152
  const lab = el('div', dock, 'lab'), bar = el('div', lab, 'row'), controls = el('div', lab, 'row controls')
  const status = el('div', lab, 'feedback')
  const editor = el('details', lab, 'editor')
  const entry: Record<string, string> = {maze: 'Search with a sense of direction', worlds: 'Generate and test', tree: 'Backtracking: test as soon as you can', net: 'GAC and its to-do list', split: 'Domain splitting', lab: 'Judging randomized solvers'}
  lens(world, () => built, mini, z => { const k = lessons.findIndex(l => l.title === entry[z]); if (k >= 0) app.go(k) })

  const presetPick = choose(bar, 'Problem', M.presetNames, s.p, p => { update({p, order: 0, ve: 0}); widgets(); editor.open = false; edit() })
  presetPick.className = 'pick'
  const caption = el('span', bar, 'caption')
  button(bar, 'Reset step', () => { const l = lessons[current]; enter(l, true); redraw(); widgets(); edit() })

  let paths: string[] = [], previous = new Map<string, [string, object]>()
  const signature = (b: Block) => JSON.stringify([b.at, b.size, b.cols, b.thickness, b.plane, b.values.length, b.gap,
    Array.from(b.values, (v, i) => [b.height?.(i, v) ?? 0, b.tint?.(i, v) ?? ''])])
  function views() {
    for (const [i, l] of lessons.entries()) {
      const view = l.view
      if (l.place === 'all') { Object.assign(view, overview); view.ids = undefined; continue }
      const ids = l.place.flatMap(z => built.meta.zones[z] ?? [])
      Object.assign(view, {ids, direction: l.dir ?? [0, .7, 1], padding: l.pad ?? 1.15})
      l.sweep!.splice(0, 999, ...(l.anim || l.widget ? [] : ids.filter(id => !id.startsWith('arc-') && !id.startsWith('pl-') && id !== 'worlds')))
      void i
    }
  }
  function redraw() {
    built = build(s, mode); views()
    const keep = new Set(built.paths.map(p => p.id))
    for (const id of paths) if (!keep.has(id)) world.remove(id)
    paths = [...keep]
    const ids = new Set(built.blocks.map(b => b.id))
    for (const id of world.ids()) if (!ids.has(id)) world.remove(id)
    const next = new Map<string, [string, object]>()
    for (const b of built.blocks) {
      const sig = signature(b), old = previous.get(b.id)
      b.version = old && old[0] === sig ? old[1] : {}
      next.set(b.id, [sig, b.version as object])
      world.block(b)
    }
    previous = next
    for (const p of built.paths) world.path(p)
    const frame = (world as unknown as {view?: View}).view
    if (frame?.ids?.length && !frame.ids.some(id => world.has(id)) && current >= 0) world.frame(lessons[current].view, true)
    refresh()
  }
  const update = (change: Partial<State>) => {
    if (!Object.entries(change).some(([k, v]) => JSON.stringify(s[k as keyof State]) !== JSON.stringify(v))) return
    Object.assign(s, change); redraw(); ui()
  }
  setProgress = (a, t) => { if (s.t[a] !== t) update({t: {...s.t, [a]: t}}) }
  new MutationObserver(() => {
    const m = (root.dataset.mode === 'night' ? 'night' : 'light') as Mode
    if (m !== mode) { mode = m; redraw() }
  }).observe(root, {attributes: true, attributeFilter: ['data-mode']})
  mode = root.dataset.mode === 'night' ? 'night' : 'light'

  function enter(l: Lesson, force = false) {
    const keep = {p: s.p, edits: s.edits}
    Object.assign(s, initial(), {edits: keep.edits}, l.csp !== undefined ? {p: l.csp} : {p: keep.p}, l.defaults ?? {})
    if (l.defaults?.t) s.t = {...initial().t, ...l.defaults.t}
    s.start = l.walkStart ?? null
    s.walkOn = l.anim === 'walk'
    if (l.orderSeq) { const k = derive(s).orders.findIndex(o => o[1].join() === l.orderSeq!.join()); s.order = Math.max(0, k) }
    if (force) s.edits = keep.edits
  }

  // ------------------------------------------------------------- context controls
  function widgets() {
    const parent: Record<string, Zone> = {sptree: 'split', ve: 'split', score: 'split', rtd: 'lab', soft: 'lab'}
    const l = lessons[current], place = [...new Set((l.place === 'all' ? ['net'] : l.place).map(z => parent[z] ?? z as Zone))]
    controls.replaceChildren(); status.replaceChildren()
    presetPick.selectedIndex = s.p
    const D = built.D
    caption.textContent = D.csp.note
    const sync: (() => void)[] = []
    const sel = (label: string, items: string[], index: () => number, act: (i: number) => void) => {
      const e = choose(controls, label, items, index(), i => { act(i); widgets() })
      sync.push(() => e.selectedIndex = index()); return e
    }
    const progress = (label: string, a: Anim, unit: string) => {
      const n = quantum(a)
      const e = slider(controls, label, Math.round(s.t[a] * n), 0, n, 1, v => update({t: {...s.t, [a]: v / n}}), v => v + ' / ' + n + ' ' + unit)
      sync.push(() => { const v = Math.round(s.t[a] * quantum(a)); e.value = String(v); (e.previousElementSibling as HTMLOutputElement).value = v + ' / ' + quantum(a) + ' ' + unit })
      const back = button(controls, '−', () => update({t: {...s.t, [a]: Math.max(0, Math.round(s.t[a] * n) - 1) / n}}))
      const fwd = button(controls, '+', () => update({t: {...s.t, [a]: Math.min(n, Math.round(s.t[a] * n) + 1) / n}}))
      back.title = 'One step back'; fwd.title = 'One step forward'
      sync.push(() => { const v = Math.round(s.t[a] * n); back.disabled = !v; fwd.disabled = v >= n })
    }
    const lines: (() => string)[] = []
    if (l.widget === 'hand') {
      sel('To-do order', ['Re-added arcs to the front (AIFCA)', 'Re-added arcs to the back'], () => +!s.front, i => update({front: !i}))
      progress('GAC step', 'gac', 'steps')
      lines.push(() => built.meta.status.net)
    } else for (const z of place) {
      if (z === 'maze') {
        sel('Heuristic weight', WEIGHT_NAMES, () => s.w, w => update({w}))
        if (l.anim === 'maze') progress('Expanded', 'maze', 'cells')
        lines.push(() => built.meta.status.maze)
      } else if (z === 'worlds') {
        if (l.anim === 'walk' || current >= lessons.findIndex(x => x.title === 'Start from a complete assignment') && l.anim !== 'gt') {
          sel('Local search', M.walkers.map(w => w[1]), () => M.walkers.findIndex(w => w[0] === s.walker), i => update({walker: M.walkers[i][0]}))
          sel('Restarts', ['Never restart', 'Restart every 10 steps', 'Restart every 25 steps', 'Restart every 50 steps'], () => [0, 10, 25, 50].indexOf(s.restart), i => update({restart: [0, 10, 25, 50][i]}))
          button(controls, 'New random start', () => update({seed: s.seed + 1, start: null}))
          if (s.walker === 'anneal') {
            const e = slider(controls, 'Start temperature', s.T0, .5, 10, .5, v => update({T0: v}), v => 'T₀ = ' + v)
            sync.push(() => { e.value = String(s.T0) })
          }
          progress('Walk', 'walk', 'states')
          lines.push(() => walkStatus())
        } else {
          progress('Tested', 'gt', 'worlds')
          lines.push(() => built.meta.status.worlds)
        }
      } else if (z === 'tree') {
        sel('Variable order', D.orders.map(o => o[0]), () => Math.min(s.order, D.orders.length - 1), order => update({order}))
        progress('Visited', 'bt', 'nodes')
        lines.push(() => built.meta.status.tree)
      } else if (z === 'net') {
        sel('To-do order', ['Re-added arcs to the front (AIFCA)', 'Re-added arcs to the back'], () => +!s.front, i => update({front: !i}))
        progress('GAC step', 'gac', 'steps')
        lines.push(() => built.meta.status.net)
      } else if (z === 'split') {
        sel('Split', ['Halves (AIFCA)', 'One value per branch (slide 30)'], () => +!s.halves, i => update({halves: !i}))
        sel('Elimination order', D.veOrders.map(o => o[0]), () => Math.min(s.ve, D.veOrders.length - 1), ve => update({ve}))
        if (l.anim === 'sp') progress('Cases', 'sp', 'cases')
        lines.push(() => built.meta.status.split, () => built.meta.status.ve, () => built.meta.status.score)
      } else if (z === 'lab') {
        lines.push(() => built.meta.status.lab, () => 'Restarts: 1 − (1 − p)ⁿ  ·  p = 0.5, n = 5 → ' + M.restartSuccess(.5, 5).toFixed(3) + '  ·  p = 0.1, n = 44 → ' + M.restartSuccess(.1, 44).toFixed(3) +
          '  ·  branch and bound: minimum cost ' + D.soft.bound + ' after ' + D.soft.nodes + ' nodes (worst total ' + D.soft.worst + ')')
      }
    }
    const rows = lines.map(() => el('div', status, ''))
    sync.push(() => lines.forEach((f, i) => rows[i].textContent = f()))
    ui = () => sync.forEach(f => f()); ui()
  }
  function walkStatus() {
    const w = built.D.walk, k = Math.max(1, Math.round(w.states.length * s.t.walk))
    const csp = built.D.csp, a = M.values(csp, w.states[k - 1])
    return M.walkers.find(x => x[0] === s.walker)![1] + '  ·  step ' + (k - 1) + ' / ' + (w.states.length - 1) + '  ·  now ' + csp.vars.map((v, i) => v.replace('-across', 'a').replace('-down', 'd') + '=' + a[i]).join(' ') +
      '  ·  ' + w.evals[k - 1] + ' conflict' + (w.evals[k - 1] === 1 ? '' : 's') + (w.restarts.length ? '  ·  ' + w.restarts.filter(r => r < k).length + ' restarts' : '') +
      (s.walker === 'anneal' && k > 1 ? '  ·  T = ' + w.temps[k - 2].toFixed(2) : '') + (w.evals.at(-1) === 0 && k === w.states.length ? '  ·  solved' : w.evals.at(-1) ? '  ·  not solved in 200 steps' : '')
  }

  // ------------------------------------------------------------- the problem editor
  function edit() {
    editor.replaceChildren()
    const base = M.presets[s.p](), e = editsOf(s), csp = built.D.csp
    const sum = el('summary', editor, '', 'Edit this problem  ·  ' + csp.vars.length + ' variables, ' + csp.cons.length + ' constraints, ' + fmt(M.worldCount(csp)) + ' worlds' + (csp.key.endsWith('*') ? '  ·  edited' : ''))
    void sum
    const save = (n: M.Edits) => { setEdits(s, n); redraw(); widgets(); edit(); editor.open = true }
    const grid = el('div', editor, 'domains')
    base.vars.forEach((v, i) => {
      const row = el('div', grid, 'var')
      el('span', row, 'name', v)
      base.dom[i].forEach((val, j) => {
        const mask = e.masks[i] ?? (1 << base.dom[i].length) - 1, on = !!(mask >> j & 1)
        const b = button(row, String(val), () => {
          const m = {...e.masks, [i]: mask ^ (1 << j)}
          if (m[i] === (1 << base.dom[i].length) - 1) delete m[i]
          save({...e, masks: m})
        }, 'chip')
        b.setAttribute('aria-pressed', String(on)); b.title = (on ? 'Remove ' : 'Restore ') + v + ' = ' + val
      })
    })
    const cons = el('div', editor, 'cons')
    for (const c of base.cons) {
      const off = e.off.includes(c.id)
      const b = button(cons, c.label, () => save({...e, off: off ? e.off.filter(x => x !== c.id) : [...e.off, c.id]}), 'chip con')
      b.setAttribute('aria-pressed', String(!off)); b.title = (off ? 'Switch on ' : 'Switch off ') + c.label
    }
    e.added.forEach((r, i) => {
      const c = M.fromRule(r, base.vars, 'u' + i)
      button(cons, c.label + '  ×', () => save({...e, added: e.added.filter((_, j) => j !== i)}), 'chip con added').title = 'Remove this constraint'
    })
    if (base.dom.every(d => d.every(v => typeof v === 'number'))) {
      const add = el('div', editor, 'add')
      let a = 0, op: M.Op = '<', b: number | null = base.vars.length > 1 ? 1 : null, k = 0
      choose(add, 'Variable', base.vars, 0, i => a = i)
      choose(add, 'Relation', M.ops, 0, i => op = M.ops[i])
      choose(add, 'Right-hand variable', [...base.vars, '(none)'], b ?? base.vars.length, i => b = i < base.vars.length ? i : null)
      el('span', add, '', '+')
      const num = el('input', add)
      Object.assign(num, {type: 'number', value: '0', min: -20, max: 20, step: 1}); num.setAttribute('aria-label', 'Constant')
      num.oninput = () => k = Math.max(-20, Math.min(20, Math.round(+num.value || 0)))
      button(add, 'Add constraint', () => { if (b !== a) save({...e, added: [...e.added, {a, op, b, k}]}) })
    }
    button(editor, 'Restore the original problem', () => save(M.emptyEdits()), 'reset')
  }

  // ------------------------------------------------------------- the hand trace
  function hand(host: HTMLElement) {
    const box = el('div', host, 'hand')
    const draw = () => {
      box.replaceChildren()
      const g = built.D.gac, csp = built.D.csp, n = g.steps.length, k = Math.round(s.t.gac * n)
      const dom = k ? g.steps[k - 1].dom : csp.dom
      const queue = k ? g.steps[k - 1].queue : M.allArcs(csp)
      el('b', box, '', 'Your turn · step ' + (k + 1) + ' of ' + n)
      if (k >= n) {
        el('p', box, '', 'The to-do list is empty: the network is arc consistent. Domains: ' + csp.vars.map((v, i) => v + ' = {' + dom[i].join(', ') + '}').join(', ') + '.')
        button(box, 'Start again', () => { update({t: {...s.t, gac: 0}}); draw() })
        return
      }
      const [x, c] = queue[0], con = csp.cons[c], step = g.steps[k]
      el('p', box, '', 'Next arc on the to-do list: ' + M.arcName(csp, queue[0]) + '. Current domains: ' + con.scope.map(v => csp.vars[v] + ' = {' + dom[v].join(', ') + '}').join(', ') + '. Tick every value of ' + csp.vars[x] + ' with no support in ' + con.label + ', then check.')
      const picks = new Set<M.V>()
      const row = el('div', box, 'row')
      for (const v of dom[x]) {
        const b = button(row, csp.vars[x] + ' = ' + v, () => { picks.has(v) ? picks.delete(v) : picks.add(v); b.setAttribute('aria-pressed', String(picks.has(v))) }, 'chip')
        b.setAttribute('aria-pressed', 'false')
      }
      const out = el('div', box, 'verdict')
      const act = el('div', box, 'row')
      button(act, 'Check', () => {
        const want = new Set(step.removed), right = want.size === picks.size && [...want].every(v => picks.has(v))
        out.replaceChildren()
        el('b', out, right ? 'ok' : 'no', right ? 'Correct.' : 'Not quite.')
        el('span', out, '', ' ' + (step.removed.length ? 'Prune ' + step.removed.map(v => csp.vars[x] + ' = ' + v).join(', ') + ': no value of the other variable' + (con.scope.length > 2 ? 's' : '') + ' satisfies ' + con.label + ' with ' + (step.removed.length > 1 ? 'them' : 'it') + '.' : 'Nothing to prune: every value of ' + csp.vars[x] + ' already has support.') +
          (step.added.length ? ' Because ' + csp.vars[x] + ' shrank, these go back on the to-do list: ' + step.added.map(a => M.arcName(csp, a)).join(', ') + '.' : step.removed.length ? ' No arcs need to be added back (they are already waiting or there are none).' : ''))
        apply.disabled = false
      })
      const apply = button(act, 'Apply in the map  →', () => { update({t: {...s.t, gac: (k + 1) / n}}); draw() })
      apply.disabled = true
      button(act, 'Reset', () => { update({t: {...s.t, gac: 0}}); draw() })
    }
    draw()
    const sync = ui
    ui = () => { sync(); if (box.isConnected) draw() }
  }

  for (const [i, l] of lessons.entries()) l.extra = host => {
    const pin = (world as unknown as {selected?: unknown}).selected
    if (current !== i) editor.open = false
    if (!restored && !pin && current !== i) enter(l)
    restored = false; current = i; redraw(); widgets(); edit()
    if (l.widget === 'hand') hand(host)
  }
  redraw(); edit()
})
void app
