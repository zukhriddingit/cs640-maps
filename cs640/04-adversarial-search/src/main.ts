import {mount, button, el, choose, slider, toggle} from '../../../engine/index.ts'
import type {View, Block} from '../../../engine/types.ts'
import {build, initial, custom, edited, gameOf, type State, type Scene} from './scene.ts'
import {lessons, chapters, directions, type Place} from './study.ts'
import {questions} from './quiz.ts'
import {overlay} from './overlay.ts'
import {trees, games, solvedData as S} from './presets.ts'
import {fmt, toMove, winner, frac, parse, fromRaw, alphabeta, minimax, type Game} from './model.ts'
import './style.css'

document.body.classList.add('adv04')
const overview: View = {direction: [0, .6, 1], padding: 1.03}
const s = initial()
const numeric = (Object.keys(s) as (keyof State)[]).filter(k => k !== 'board')
let scene: Scene = build(s), restored = false, current = -1, night = false
let ui = () => {}, update = (_: Partial<State>) => {}
const history: string[] = []

const state = {
  encode: () => numeric.map(k => s[k]).join(',') + '|' + s.board + '|' + custom.text,
  restore: (v: string) => {
    const [nums, board, ...text] = v.split('|')
    const a = (nums ?? '').split(',').map(Number)
    if (a.length !== numeric.length || a.some(x => !Number.isFinite(x)) || !/^[XO.]{9}$/.test(board ?? '')) return
    const next = {...s, board}
    numeric.forEach((k, i) => (next as Record<string, number | string>)[k] = a[i])
    next.tree = Math.max(-3, Math.min(trees.length - 1, Math.round(next.tree)))
    next.game = Math.max(edited.game ? -1 : 0, Math.min(games.length - 1, Math.round(next.game)))
    next.b = Math.max(2, Math.min(5, next.b)); next.d = Math.max(2, Math.min(cap(next.b), next.d))
    next.depth = Math.max(1, Math.min(9, next.depth)); next.drivers = Math.max(0, Math.min(100, next.drivers))
    next.learn = Math.max(0, Math.min(S.learn.path.length, next.learn)); next.lie = Math.max(0, Math.min(12, next.lie))
    next.order = Math.max(0, Math.min(3, next.order)); next.win = Math.max(0, Math.min(2, next.win)); next.mode = next.mode ? 1 : 0
    if (text.length) custom.text = text.join('|').slice(0, 600)
    Object.assign(s, next); restored = true
  }
}
/** Deepest uniform tree the cost bars will search for a branching factor. */
const cap = (b: number) => ({2: 7, 3: 6, 4: 5, 5: 4} as Record<number, number>)[b] ?? 4

// ------------------------------------------------------------------ steps and their cameras
const stations: [string, string][] = [['Games', 'Your move, and theirs'], ['Strategies', 'A strategy answers every question'], ['Game tree', 'Values climb from the leaves'],
  ['Alpha–beta', 'Carry a window down'], ['Search cost', 'b to the d'], ['Payoff matrix', 'A table instead of a tree'], ['Equilibria', 'Nash equilibrium'], ['Many agents', 'Voting can go in circles'], ['Your own tree', 'Check your own trace']]
function idsFor(place: Place): string[] {
  const g = scene.groups
  const strategies = g.strategies.filter(id => !g.madn.includes(id))
  const table = ['mxBase', 'mxBars']
  switch (place) {
    case 'overview': return []
    case 'games': return g.games
    case 'board': return ['board']
    case 'kinds': return [...g.kinds, 'board']
    case 'tree': return g.tree
    case 'treeboard': return g.tree
    case 'strategies': return strategies
    case 'madn': return g.madn
    case 'cost': return g.cost
    case 'costT': return ['costT', 'costU']
    case 'costD': return ['costD']
    case 'costU': return ['costU', 'costT']
    case 'matrix': return table
    case 'fold': return [...g.fold, ...table]
    case 'surface': return scene.surf.on ? ['surf', ...table] : table
    case 'vcg': return ['vcgU', 'vcgS']
    case 'cond': return ['cdX', 'cdY', 'cdZ']
    case 'commons': return ['commons', 'commonsB']
    case 'agents': return g.agents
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
const levelCount = () => scene.t.depth + 1
const maxStep = () => s.mode === 1 ? levelCount() : scene.total
for (const [i, l] of lessons.entries()) {
  l.onTime = f => {
    if (!f || current !== i) return
    if (l.drive === 'trace') update({step: Math.min(scene.total, Math.floor(f * (scene.total + 1)))})
    if (l.drive === 'levels') update({step: Math.min(levelCount(), Math.floor(f * (levelCount() + 1)))})
    if (l.drive === 'depth') update({depth: Math.min(9, 1 + Math.floor(f * 9))})
    if (l.drive === 'learn') update({learn: Math.max(2, Math.min(S.learn.path.length, Math.round(f * S.learn.path.length)))})
    if (l.drive === 'drivers') update({drivers: Math.round(100 - f * 100)})
  }
}

const app = mount({
  title: 'Adversarial search and multiagent systems', number: '04', chapters, questions, state, overview,
  home: location.pathname.includes('/review/site/') ? '../../../../offline/index.html' : undefined,
  theme: {accent: '#3F7D4E', sky: '#F3EFE6', panel: '#FBF9F4', family: '#3F7D4E', flow: '#3F7D4E'},
  legend: [['#3F7D4E', 'MAX · player 1'], ['#77726A', 'Player 2'], ['#E2452B', 'Pruned · eliminated']]
}, ({world, dock, refresh}) => {
  const root = dock.closest('main')!
  const brand = root.querySelector('.brand')
  if (brand?.lastChild) brand.lastChild.textContent = 'Unit 1'
  const miniBtn = button(dock, '', () => {world.onFree?.(); world.frame(overview)}, 'locator')
  miniBtn.title = 'Frame the whole map'
  const mini = el('canvas', miniBtn)
  mini.width = 380; mini.height = 200
  const lab = el('div', dock, 'lab'), bar = el('div', lab, 'row'), controls = el('div', lab, 'row controls')
  const status = el('div', lab, 'feedback')
  overlay(world, () => ({scene, s}), mini, title => app.go(lessons.findIndex(l => l.title === title)))
  const jump = choose(bar, 'Jump to a place', ['Go to…', ...stations.map(t => t[0])], 0, i => {
    if (i) app.go(lessons.findIndex(l => l.title === stations[i - 1][1])); jump.selectedIndex = 0
  })
  const caption = el('span', bar, 'sentence')
  button(bar, 'Reset', () => {const l = lessons[current]; Object.assign(s, initial(), l.defaults); applyDefaults(l.defaults); redraw(); widgets()})
  const appearance = world.appearance.bind(world)
  world.appearance = m => {night = m === 'night'; appearance(m); if (current >= 0) redraw()}

  let links: string[] = [], previous = new Map<string, string>()
  const signature = (b: Block) => JSON.stringify([b.at, b.size, b.thickness, b.shape, b.cols, b.gap, b.plane, Array.from(b.values),
    Array.from(b.values, (v, i) => b.tint?.(i, v)), Array.from(b.values, (v, i) => b.height?.(i, v))])
  function redraw() {
    scene = build(s, night)
    if (s.step > maxStep()) s.step = maxStep()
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
  function applyDefaults(d: Partial<State>) {
    if (d.step === -1) {
      const k = scene.tr.events.findIndex(e => e.cut?.length)
      s.step = k < 0 ? 0 : k + 1
    }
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
    function dial(label: string, key: keyof State, min: () => number, max: () => number, format = (v: number) => String(v), step = 1) {
      const e = slider(controls, label, s[key] as number, min(), max(), step, v => update({[key]: v}), format)
      sync.push(() => {e.min = String(min()); e.max = String(max()); e.value = String(s[key]); (e.previousElementSibling as HTMLOutputElement).value = format(s[key] as number)})
      return e
    }
    function flag(label: string, get: () => boolean, set: (on: boolean) => void) {
      const t = toggle(controls, label, get(), set)
      t.classList.add('flag')
      sync.push(() => t.setAttribute('aria-pressed', String(get())))
    }
    caption.textContent = l.title
    if (g === 'tree' || g === 'treeboard') {
      const ids = [...trees.keys(), -2, -3, -1]
      sel('Tree', [...trees.map(t => t.name), 'Penalty kick as two plies', 'Tree of the board', 'Your tree'], () => ids.indexOf(s.tree), i => {update({tree: ids[i], step: 999}); widgets(); extraRefresh()})
      sel('Root player', ['Root MAX', 'Root MIN'], () => s.rootMin, i => update({rootMin: i, step: 999}))
      sel('Search', ['Alpha–beta', 'Minimax'], () => s.mode, i => {update({mode: i, step: 999}); widgets(); extraRefresh()})
      if (s.mode === 0) {
        sel('Child order', ['Order as drawn', 'Shuffled', 'Best first', 'Worst first'], () => s.order, i => update({order: i, step: 999}))
        btn('Shuffle', () => update({order: 1, seed: s.seed % 9973 + 1, step: 999}), 'Shuffle the children again')
      }
      btn('◀', () => update({step: Math.max(0, s.step - 1)}), 'Previous event')
      dial(s.mode ? 'Level' : 'Event', 'step', () => 0, maxStep)
      btn('▶', () => update({step: Math.min(maxStep(), s.step + 1)}), 'Next event')
      if (s.mode === 0) {
        sel('Root window', ['Window (−∞, +∞)', 'Window [f − 1, f]', 'Window [f, f + 1]'], () => s.win, i => {update({win: i, step: 999}); widgets()})
        if (s.win) dial('f', 'f', () => Math.floor(Math.min(...scene.ticks.filter(Number.isFinite))) - 1, () => Math.ceil(Math.max(...scene.ticks.filter(Number.isFinite))) + 1)
      }
      note(() => {
        const t = scene.t, N = t.leafIds.length
        if (scene.tr.error) return scene.tr.error
        const inner = t.nodes.filter(n => !n.leaf), shape = 'depth ' + t.depth + ' plies · ' + N + ' leaves · average branching ' + +((t.nodes.length - 1) / inner.length).toFixed(2)
        if (s.mode === 1) return shape + '   /   level ' + s.step + ' of ' + levelCount() + '   /   root value ' + (s.step >= levelCount() ? fmt(scene.v[0]) : '…') + '   /   ' + N + ' leaves, all examined by minimax'
        const pruned = scene.snap.st.filter((x, id) => x.status === 'pruned' && t.nodes[id].leaf).length
        const done = scene.done
        return scene.describe() + '   /   ' + scene.snap.leaves + ' of ' + N + ' leaves examined   /   ' + (done ? scene.tr.pruned.length + ' never visited   /   root ' + (s.win ? (scene.tr.value <= scene.alpha ? '≤ ' : scene.tr.value >= scene.beta ? '≥ ' : '') : '') + fmt(scene.tr.value) : pruned + ' pruned so far')
      })
    } else if (['games', 'board', 'kinds'].includes(g)) {
      const grid = el('div', controls, 'ttt')
      for (let i = 0; i < 9; i++) {
        const b = button(grid, '', () => {
          if (s.board[i] !== '.' || winner(s.board) !== null) return
          history.push(s.board)
          update({board: s.board.slice(0, i) + toMove(s.board) + s.board.slice(i + 1)})
        })
        b.ariaLabel = 'Square ' + (i + 1)
        sync.push(() => {b.textContent = s.board[i] === '.' ? '' : s.board[i]; b.disabled = s.board[i] !== '.' || winner(s.board) !== null; b.classList.toggle('best', i === bestSquare() && winner(s.board) === null)})
      }
      btn('Undo', () => {const p = history.pop(); if (p) update({board: p})})
      btn('Empty board', () => {history.push(s.board); update({board: '.........'})})
      btn('Exercise position', () => {history.push(s.board); update({board: S.position.board})})
      dial('Depth limit', 'depth', () => 1, () => 9)
      note(() => {
        const w = winner(s.board)
        if (w !== null) return w > 0 ? 'X has three in a row: +1' : w < 0 ? 'O has three in a row: −1' : 'Board full: draw, 0'
        return toMove(s.board) + ' to move   /   best square ' + (bestSquare() + 1) + '   /   depth ' + s.depth + '   /   click a square to play it'
      })
    } else if (g === 'strategies') {
      ;['keep', 'share', 'give'].forEach((o, i) => flag('Barb accepts ' + o, () => !!(s.plan >> i & 1), on => update({plan: on ? s.plan | 1 << i : s.plan & ~(1 << i)})))
      flag('Bribe: keep pays (1.9, 0.1)', () => !!s.bribe, on => update({bribe: on ? 1 : 0}))
      note(() => {
        const sg = sharingNow()
        return 'Andy offers ' + sg.offers[sg.choice] + ' → (' + sg.value.map(fmt).join(', ') + ')   /   ' + (sg.nash ? 'Nash' : 'not Nash') + '   /   ' + (sg.perfect ? 'subgame perfect' : 'not subgame perfect: an empty threat')
      })
    } else if (g === 'madn') {
      note(() => 'Fire alarm network   /   decisions see only their parents   /   one utility node per agent')
    } else if (g.startsWith('cost')) {
      dial('Branching b', 'b', () => 2, () => 5)
      dial('Depth d', 'd', () => 2, () => cap(s.b))
      sync.push(() => {if (s.d > cap(s.b)) update({d: cap(s.b)})})
      dial('Deepening limit', 'depth', () => 1, () => 9)
      note(() => 'b ' + s.b + ', d ' + s.d + ':  b^d = ' + (s.b ** s.d).toLocaleString() + '   /   perfect ordering b^⌈d/2⌉ + b^⌊d/2⌋ − 1 = ' + (s.b ** Math.ceil(s.d / 2) + s.b ** Math.floor(s.d / 2) - 1) + '   /   b^(3d/4) ≈ ' + Math.round(s.b ** (3 * s.d / 4)))
    } else if (['matrix', 'fold', 'surface'].includes(g)) {
      const names = [...games.map(x => x.name), ...(edited.game ? ['Your edited table'] : [])]
      sel('Game', names, () => s.game < 0 ? games.length : s.game, i => {update({game: i === games.length ? -1 : i}); widgets(); extraRefresh()})
      if (s.game === 2) {dial('Resource R', 'R', () => 1, () => 10); dial('Damage D', 'D', () => 1, () => 10)}
      if (g === 'surface' && s.game === 0) {
        dial('Learning step', 'learn', () => 0, () => S.learn.path.length, v => v < 1 ? 'off' : S.learn.steps[Math.min(S.learn.steps.length, Math.max(2, v)) - 1].toLocaleString())
      }
      note(() => {
        const A = scene.A, gm = scene.g
        const eq = A.equilibria.map(e => e.pure ? '(' + gm.rows[e.p.indexOf(1)] + ', ' + gm.cols[e.q.indexOf(1)] + ')' : 'mixed (' + e.p.map(frac).join(', ') + ' | ' + e.q.map(frac).join(', ') + ')').join('  ·  ')
        return gm.name + '   /   Nash: ' + (eq || 'none') + '   /   ' + (A.steps.length ? A.steps.length + ' strictly dominated' : 'nothing strictly dominated')
      })
    } else if (g === 'vcg' || g === 'agents' || g === 'cond' || g === 'commons') {
      if (g !== 'commons') {
        dial('Alice declares Tue', 'lie', () => 0, () => 12)
        flag('VCG payments', () => !!s.pay, on => update({pay: on ? 1 : 0}))
      }
      if (g === 'commons' || g === 'agents') {
        dial('Drivers', 'drivers', () => 0, () => 100)
        flag('Tax of 99 per driver', () => !!s.tax, on => update({tax: on ? 1 : 0}))
      }
      note(() => {
        if (g === 'commons') return s.drivers + ' drive   /   each person ' + fmt(-s.drivers) + ' from pollution   /   ' + (s.tax ? 'with the tax, walking is better by ' + (99 - 9) : 'driving is better by 9 whatever the others do')
        const days = ['Monday', 'Tuesday', 'Wednesday']
        const V = vcgNow()
        return 'Meeting on ' + days[V.day] + '   /   ' + (s.pay ? 'payments ' + V.pay.join(', ') + '   /   Alice nets ' + (S.vcg.true[0][V.day] - V.pay[0]) : 'no payments   /   Alice gets ' + S.vcg.true[0][V.day])
      })
    }
    ui = () => {sync.forEach(f => f()); extraSync()}
    ui()
  }
  const bestSquare = () => scene.boardBest
  const sharingNow = () => scene.share
  const vcgNow = () => {
    const U = S.vcg.true.map((r, i) => r.map((u, j) => i === 0 && j === 1 ? s.lie : u))
    const sums = U[0].map((_, j) => U.reduce((a, r) => a + r[j], 0)), day = sums.indexOf(Math.max(...sums))
    const pay = U.map(r => {const o = sums.map((x, j) => x - r[j]); return Math.max(...o) - o[day]})
    return {day, pay}
  }

  // ---------------------------------------------------------------- the panel: call log, trace checker, payoff editor
  let extraSync = () => {}, extraHost: HTMLElement | undefined
  function extraRefresh() {if (extraHost) {extraHost.replaceChildren(); panel(extraHost)}}
  function panel(host: HTMLElement) {
    extraSync = () => {}
    const l = lessons[current], g = l.place
    if (g === 'tree' || g === 'treeboard') {
      el('p', host, 'treenote', scene.preset.name + '. ' + scene.preset.note)
      if (s.tree === -1) checker(host)
      if (s.mode === 0) {
        const more = el('details', host, 'calls')
        more.open = l.drive === 'trace' || s.tree === -1
        el('summary', more, '', 'Every call, in order')
        const list = el('ol', more, 'log')
        const items: HTMLElement[] = []
        let built = ''
        extraSync = () => {
          const key = s.tree + ',' + s.order + ',' + s.seed + ',' + s.rootMin + ',' + s.win + ',' + s.f + custom.text
          if (key !== built) {
            built = key; list.replaceChildren(); items.length = 0
            scene.tr.events.forEach((e, k) => {
              if (e.kind === 'update' && !e.cut) return
              const li = el('li', list, e.kind)
              li.textContent = lineFor(k)
              li.onclick = () => update({step: k + 1})
              li.dataset.k = String(k + 1)
              items.push(li)
            })
          }
          let last: HTMLElement | undefined
          for (const li of items) {
            const k = +li.dataset.k!
            li.classList.toggle('future', k > s.step)
            if (k <= s.step) last = li
            li.classList.toggle('now', false)
          }
          last?.classList.add('now')
          if (last && more.open) {
            const box = list.getBoundingClientRect(), r = last.getBoundingClientRect()
            if (r.top < box.top || r.bottom > box.bottom) last.scrollIntoView({block: 'nearest'})
          }
        }
      }
    } else if (['matrix', 'fold', 'surface'].includes(g)) {
      editor(host)
    }
    extraSync()
  }
  function lineFor(k: number) {
    const t = scene.t, e = scene.tr.events[k], n = t.nodes[e.node]
    const depth = '  '.repeat(n.depth)
    const who = n.leaf ? n.name : n.name + (n.max ? ' (MAX)' : ' (MIN)')
    if (e.kind === 'enter') return depth + 'call ' + who + '  α ' + fmt(e.alpha) + '  β ' + fmt(e.beta)
    if (e.kind === 'leaf') return depth + who + ' = ' + fmt(e.value)
    if (e.kind === 'update') return depth + '  cut at ' + n.name + ': value ' + fmt(e.value) + (n.max ? ' ≥ β ' + fmt(e.beta) : ' ≤ α ' + fmt(e.alpha)) + (e.cut!.length ? ', skip ' + e.cut!.map(c => t.nodes[c].name).join(', ') : '')
    return depth + n.name + ' returns ' + (e.bound === 'lower' ? '≥ ' : e.bound === 'upper' ? '≤ ' : '') + fmt(e.value)
  }
  function checker(host: HTMLElement) {
    const box = el('div', host, 'checker')
    el('label', box, '', 'Your tree, leaves left to right. Use ( ) or [ ]; ? for an unknown leaf.')
    const area = el('textarea', box)
    area.value = custom.text; area.rows = 3; area.spellcheck = false
    const err = el('div', box, 'error')
    const draw = el('div', box, 'buttons')
    button(draw, 'Draw tree', () => {const p = parse(area.value); if (p.error) {err.textContent = p.error + '. The tree on the table is unchanged.'; return}; custom.text = area.value; err.textContent = ''; update({tree: -1, step: 999, order: 0}); widgets(); extraRefresh()})
    button(draw, 'Example: textbook 3 × 3', () => {area.value = '((3, 12, 8), (2, 4, 6), (14, 5, 2))'})
    err.textContent = custom.error
    el('label', box, '', 'Your root value')
    const root = el('input', box); root.inputMode = 'decimal'; root.placeholder = 'e.g. 3'
    el('label', box, '', 'Leaves you think alpha–beta never visits (numbers of L1, L2 …)')
    const cut = el('input', box); cut.placeholder = 'e.g. 5, 6 or 9–11'
    const out = el('div', box, 'verdict')
    button(box, 'Check my trace', () => {
      const p = parse(custom.text)
      if (!p.raw) {out.textContent = p.error ?? ''; return}
      const t = fromRaw(p.raw, !s.rootMin), tr = alphabeta(t), v = minimax(t)
      if (tr.error) {out.textContent = tr.error; return}
      const mine = new Set<number>()
      for (const part of cut.value.split(/[,\s]+/).filter(Boolean)) {
        const r = part.replace(/^L/i, '').split(/[-–]/).map(Number)
        if (r.some(x => !Number.isInteger(x))) continue
        for (let k = r[0]; k <= (r[1] ?? r[0]); k++) mine.add(k)
      }
      const truth = new Set(tr.pruned.map(id => +t.nodes[id].name.slice(1)))
      const missed = [...truth].filter(k => !mine.has(k)), extra = [...mine].filter(k => !truth.has(k))
      const rootOk = Math.abs(Number(root.value) - v[0]) < 1e-9 && root.value.trim() !== ''
      out.replaceChildren()
      el('p', out, rootOk ? 'ok' : 'bad', rootOk ? 'Root value ' + fmt(v[0]) + ': correct.' : 'Root value: you wrote ' + (root.value || 'nothing') + '; minimax gives ' + fmt(v[0]) + '.')
      const ok = !missed.length && !extra.length
      el('p', out, ok ? 'ok' : 'bad', ok ? 'Pruned leaves: correct, ' + (truth.size ? [...truth].map(k => 'L' + k).join(', ') : 'none') + '.' :
        (missed.length ? 'Also never visited: ' + missed.map(k => 'L' + k).join(', ') + '. ' : '') + (extra.length ? 'Actually visited: ' + extra.map(k => 'L' + k).join(', ') + '.' : ''))
      el('p', out, '', 'Internal values: ' + t.nodes.filter(n => !n.leaf).map(n => n.name + ' ' + fmt(v[n.id])).join(', ') + '. Alpha–beta looks at ' + tr.visited.length + ' of ' + t.leafIds.length + ' leaves, children left to right.')
      if (s.order !== 0) update({order: 0, step: 999})
      else update({step: 999})
    }, 'primary')
  }
  function editor(host: HTMLElement) {
    const g: Game = gameOf(s)
    el('p', host, 'treenote', g.name + ' · ' + g.source + (g.note ? '. ' + g.note : ''))
    const wrap = el('div', host, 'payoffs')
    const table = el('table', wrap)
    const head = el('tr', table)
    el('th', head, '', g.players[0] + ' \\ ' + g.players[1])
    g.cols.forEach(c => el('th', head, '', c))
    g.u.forEach((row, i) => {
      const tr = el('tr', table)
      el('th', tr, '', g.rows[i])
      row.forEach((cell, j) => {
        const td = el('td', tr)
        cell.forEach((x, p) => {
          const input = el('input', td, p ? 'p2' : 'p1')
          input.value = String(+x.toFixed(4)); input.inputMode = 'decimal'
          input.ariaLabel = g.players[p] + ' payoff at ' + g.rows[i] + ', ' + g.cols[j]
          input.onchange = () => {
            const val = Number(input.value)
            if (!Number.isFinite(val)) {input.value = String(x); return}
            const copy: Game = {...g, name: 'Your edited table', source: 'Edited from ' + g.name.replace('Your edited table', 'your table'), note: undefined, u: g.u.map(r => r.map(c => [...c] as [number, number]))}
            copy.u[i][j][p] = val
            edited.game = copy
            update({game: -1}); widgets(); extraRefresh()
          }
        })
      })
    })
    const sizes = el('div', host, 'buttons')
    const resize = (m: number, n: number) => {
      const u = Array.from({length: m}, (_, i) => Array.from({length: n}, (_, j) => (g.u[i]?.[j] ?? [0, 0]).slice() as [number, number]))
      const rows = Array.from({length: m}, (_, i) => g.rows[i] ?? 'r' + (i + 1)), cols = Array.from({length: n}, (_, j) => g.cols[j] ?? 'c' + (j + 1))
      edited.game = {name: 'Your edited table', rows, cols, u, players: g.players, source: 'Your table'}
      update({game: -1}); widgets(); extraRefresh()
    }
    const m = g.rows.length, n = g.cols.length
    button(sizes, '+ row', () => resize(m + 1, n)).disabled = m >= 4
    button(sizes, '− row', () => resize(m - 1, n)).disabled = m <= 1
    button(sizes, '+ column', () => resize(m, n + 1)).disabled = n >= 4
    button(sizes, '− column', () => resize(m, n - 1)).disabled = n <= 1
    const A = scene.A
    const out = el('div', host, 'analysis')
    const name = (p: 0 | 1, i: number) => (p ? g.cols : g.rows)[i]
    const line = (label: string, text: string) => {const p = el('p', out); el('b', p, '', label + '  '); p.append(text)}
    line('Dominant strategy', [0, 1].map(p => A.dominant[p] === null ? g.players[p] + ': none' : g.players[p] + ': ' + name(p as 0 | 1, A.dominant[p]!)).join('; ') + '.')
    line('Iterated strict elimination', A.steps.length ? A.steps.map((d, k) => (k + 1) + '. ' + name(d.player, d.index) + ' (beaten by ' + ('pure' in d.by ? name(d.player, d.by.pure) : frac(d.by.mix[2]) + ' ' + name(d.player, d.by.mix[0]) + ' + ' + frac(1 - d.by.mix[2]) + ' ' + name(d.player, d.by.mix[1])) + ')').join('  ') + '.' : 'nothing is strictly dominated.')
    if (A.weak.length) line('Weakly dominated', A.weak.map(d => name(d.player, d.index) + ' by ' + ('pure' in d.by ? name(d.player, d.by.pure) : '')).join(', ') + '. Removing these can lose equilibria.')
    line('Nash equilibria', A.equilibria.length ? A.equilibria.map(e => e.pure ? '(' + g.rows[e.p.indexOf(1)] + ', ' + g.cols[e.q.indexOf(1)] + ') pays (' + e.u.map(x => fmt(+x.toFixed(4))).join(', ') + ')' :
      'mixed: ' + g.players[0] + ' ' + e.p.map((x, i) => frac(x) + ' ' + g.rows[i]).filter((_, i) => e.p[i] > 0).join(' + ') + '; ' + g.players[1] + ' ' + e.q.map((x, j) => frac(x) + ' ' + g.cols[j]).filter((_, j) => e.q[j] > 0).join(' + ') + '; pays (' + e.u.map(x => fmt(+x.toFixed(4))).join(', ') + ')').join('. ') + '.' : 'none found by equal-size support enumeration.')
    const better = A.equilibria.flatMap(e => A.better(e).map(([i, j]) => '(' + g.rows[i] + ', ' + g.cols[j] + ')'))
    if (better.length) line('Better for both than an equilibrium', [...new Set(better)].join(', ') + '.')
    line(A.zeroSum ? 'Zero-sum' : 'General-sum', 'pure maximin ' + fmt(A.maximin) + ' ≤ pure minimax ' + fmt(A.minimax) + ' for ' + g.players[0] + '.')
  }

  for (const [i, l] of lessons.entries()) l.extra = host => {
    const pin = (world as unknown as {selected?: unknown}).selected
    if (!restored && !pin && current !== i) Object.assign(s, initial(), l.defaults)
    restored = false; current = i
    redraw(); applyDefaults(l.defaults); if (l.defaults.step === -1) redraw()
    widgets()
    extraHost = host; panel(host)
  }
  redraw()
})
