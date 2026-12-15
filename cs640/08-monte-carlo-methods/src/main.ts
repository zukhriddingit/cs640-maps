import {mount, button, el, choose, slider} from '../../../engine/index.ts'
import type {View, Block} from '../../../engine/types.ts'
import {build, initial, custom, EX55, METHODS, isData, loopData, seData, type State, type Scene} from './scene.ts'
import {lessons, chapters, directions, type Place} from './study.ts'
import {questions} from './quiz.ts'
import {overlay} from './overlay.ts'
import {parseEpisode, episodeReturns, fmt, stateName, cardName, unpack, PROBE_Q, SOFT13_V, isCheckpoints, MOVES, HIT, STICK, OPTIMAL} from './model.ts'
import './style.css'

document.body.classList.add('mc08')
const overview: View = {direction: [0, 1.0, 1], padding: 1.05}
const s = initial()
let scene: Scene = build(s), restored = false, current = -1, night = false
let ui = () => {}, update = (_: Partial<State>) => {}
const keys = Object.keys(s) as (keyof State)[]

const state = {
  encode: () => keys.map(k => s[k]).join(',') + '|' + custom.text,
  restore: (v: string) => {
    const [nums, ...text] = v.split('|')
    const a = (nums ?? '').split(',').map(Number)
    if (a.length !== keys.length || a.some(x => !Number.isFinite(x))) return
    const next = {...s}
    keys.forEach((k, i) => next[k] = a[i])
    next.hands = clamp(Math.round(next.hands), 1, 500000); next.ep = clamp(Math.round(next.ep), 1, 500000); next.it = clamp(Math.round(next.it), 1, 4096)
    next.probeN = clamp(Math.round(next.probeN), 1, 200); next.method = clamp(Math.round(next.method), 0, METHODS.length - 1); next.sel = clamp(Math.round(next.sel), 0, 199)
    next.phase = clamp(Math.round(next.phase), 0, 4); next.alpha = clamp(next.alpha, 0, 3); next.eps = clamp(next.eps, .01, 1); next.gamma = clamp(next.gamma, 0, 1)
    next.strip = clamp(Math.round(next.strip), 0, 2); next.v0 = clamp(next.v0, -1, 1)
    for (const k of ['kind', 'show', 'probeA', 'view', 'informed', 'rule'] as const) next[k] = next[k] ? 1 : 0
    if (text.length) custom.text = text.join('|').slice(0, 300)
    Object.assign(s, next); restored = true
  }
}
function clamp(x: number, lo: number, hi: number) {return Math.max(lo, Math.min(hi, x))}

// ------------------------------------------------------------------ cameras for each place
function idsFor(place: Place): string[] {
  const tree = ['B0', 'B1', 'B2', 'B3', 'B4', 'T0', 'T1', 'T2', 'T3', 'T4', 'out', 'uct']
  switch (place) {
    case 'overview': return []
    case 'hand': return ['dealerC', 'playerC', 'tiles', 'gbars', 'fanS', 'fanH']
    case 'strip': return ['dealerC', 'playerC', 'tiles', 'gbars']
    case 'probe': return ['outc', 'comb']
    case 'comb': return ['comb']
    case 'land': return ['v0', 'v1']
    case 'landStrip': return ['v0', 'v1', 'tiles', 'gbars']
    case 'choose': return ['p0', 'p1', 'pair']
    case 'pair': return ['pair', 'p0', 'p1']
    case 'se': return ['se']
    case 'is': return ['iso', 'isw', 'isoM', 'iswM']
    case 'loop': return ['loopB', 'loopS', 'loopT']
    case 'tree': return tree
    case 'treeTop': return ['T0', 'T1', 'T2', 'B0', 'B1', 'B2', 'uct']
    case 'acc': return ['acc']
  }
}
function views() {
  for (const l of lessons) {
    if (l.place === 'overview') {Object.assign(l.view, overview, {ids: undefined, focus: undefined}); continue}
    const [direction, padding] = directions[l.place], have = new Set(scene.blocks.map(b => b.id))
    Object.assign(l.view, {ids: idsFor(l.place).filter(id => have.has(id)), direction, padding, focus: undefined})
  }
}
for (const [i, l] of lessons.entries()) {
  l.onTime = f => {
    if (!f || current !== i) return
    if (l.drive === 'hands') update({hands: Math.max(1, Math.round(500000 ** f))})
    if (l.drive === 'probe') update({probeN: Math.max(1, Math.round(1 + f * 199))})
    if (l.drive === 'ep') update({ep: Math.max(1, Math.round(500000 ** f))})
    if (l.drive === 'it') update({it: Math.max(1, Math.round(4096 ** f))})
    if (l.drive === 'phase') update({phase: Math.min(4, Math.floor(f * 5))})
  }
}
views()

const app = mount({
  title: 'Monte Carlo methods', number: '08', chapters, questions, state, overview,
  home: location.pathname.includes('/review/site/') ? '../../../../offline/index.html' : undefined,
  theme: {accent: '#2E7D5B', sky: '#F3EFE6', panel: '#FBF9F4', family: '#2E7D5B', flow: '#2E7D5B'},
  legend: [['#2E7D5B', 'Stick · chosen · first visit'], ['#A9A397', 'Other action · repeat visit'], ['#E2452B', 'Off the optimum · untried']]
}, ({world, dock, refresh}) => {
  const root = dock.closest('main')!
  const brand = root.querySelector('.brand')
  if (brand?.lastChild) brand.lastChild.textContent = 'Unit 2'
  const miniBtn = button(dock, '', () => {world.onFree?.(); world.frame(overview)}, 'locator')
  miniBtn.title = 'Frame the whole table'
  const mini = el('canvas', miniBtn)
  mini.width = 380; mini.height = 210
  const lab = el('div', dock, 'lab'), bar = el('div', lab, 'row'), controls = el('div', lab, 'row controls')
  const status = el('div', lab, 'feedback')
  overlay(world, () => ({scene, s}), mini, title => app.go(lessons.findIndex(l => l.title === title)))
  // Clicking a policy cell chooses the state whose two action values the pair gauge shows.
  const picked = world.onSelect
  world.onSelect = r => {
    if ((r.id === 'p0' || r.id === 'p1') && r.index !== undefined) update({sel: +r.id[1] * 100 + (21 - Math.floor(r.index / 10) - 12) * 10 + r.index % 10})
    picked?.(r)
  }
  const stations: [string, string][] = [['One hand', 'What is a rollout?'], ['Many hands', 'Average the returns'], ['Which move', 'Values of actions'],
    ['Noise', 'What a rollout costs'], ['Importance sampling', 'Ordinary versus weighted'], ['Search tree', 'Why build a search tree?'], ['Anytime answers', 'Most visits, not best mean']]
  const jump = choose(bar, 'Jump to a place', ['Go to…', ...stations.map(t => t[0])], 0, i => {
    if (i) app.go(lessons.findIndex(l => l.title === stations[i - 1][1])); jump.selectedIndex = 0
  })
  const caption = el('span', bar, 'sentence')
  button(bar, 'Reset', () => {const l = lessons[current]; if (l.text) custom.text = l.text; Object.assign(s, initial(), l.defaults); redraw(); widgets(); extraRefresh()})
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
    refresh()
  }
  update = change => {
    if (!Object.entries(change).some(([k, v]) => s[k as keyof State] !== v)) return
    Object.assign(s, change); redraw(); ui()
  }

  // ---------------------------------------------------------------- the dock
  const logSlider = (label: string, key: 'hands' | 'ep' | 'it', max: number) => {
    const toK = (n: number) => Math.round(Math.log(Math.max(1, n)) / Math.log(max) * 1000)
    const e = slider(controls, label, toK(s[key]), 0, 1000, 1, k => update({[key]: Math.max(1, Math.round(max ** (k / 1000)))}), k => Math.max(1, Math.round(max ** (k / 1000))).toLocaleString())
    return {e, sync: () => {e.value = String(toK(s[key])); (e.previousElementSibling as HTMLOutputElement).value = s[key].toLocaleString()}}
  }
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
    }
    caption.textContent = l.title
    if (['hand', 'strip', 'probe', 'comb', 'landStrip'].includes(g)) {
      sel('What the strip shows', ['Latest hand dealt', 'Your episode', 'Rollouts from hard 14 v 6'], () => s.strip, i => {update({strip: i}); widgets()})
      if (s.strip === 0) {
        btn('Deal 1 hand', () => update({hands: Math.min(500000, s.hands + 1)}))
        btn('Deal 100', () => update({hands: Math.min(500000, s.hands + 100)}))
      } else if (s.strip === 2) {
        sel('First action', ['First action: stick', 'First action: hit'], () => s.probeA, i => update({probeA: i}))
        dial('Rollouts', 'probeN', 1, 200, 1)
        dial('Initial guess V₀', 'v0', -1, 1, .1, v => fmt(v, 1))
      } else dial('Discount γ', 'gamma', 0, 1, .05, v => fmt(v, 2))
      note(() => {
        if (s.strip === 1) return custom.error || 'Your episode · γ = ' + s.gamma + ' · green: first visits, grey: repeat visits · edit it in the panel'
        if (s.strip === 2) {
          const g = scene.strip.hand!, n = s.probeN
          return 'Rollout ' + n + ' from hard 14 v 6: ' + (g.natural ? 'natural' : g.player.map(cardName).join(' ') || '—') + ' · G = ' + fmt(g.g) + '   /   running mean ' + fmt(scene.blocks.find(b => b.id === 'comb')!.values[n - 1], 3) + ', exact ' + fmt(PROBE_Q[s.probeA], 3)
        }
        const h = scene.hand!
        return 'Hand ' + s.hands.toLocaleString() + ': dealer shows ' + cardName(h.up) + (h.natural ? ' · natural, no decision' : ' · ' + h.steps.length + ' decision' + (h.steps.length > 1 ? 's' : '')) + ' · G = ' + fmt(h.g) + '   /   one hand updates every state it visits'
      })
    }
    if (g === 'land' || g === 'landStrip') {
      const ls = logSlider('Hands dealt', 'hands', 500000); sync.push(ls.sync)
      btn('10,000', () => update({hands: 10000})); btn('500,000', () => update({hands: 500000}))
      sel('Visit rule', ['First-visit MC', 'Every-visit MC'], () => s.kind, i => update({kind: i}))
      sel('Show', ['Show the estimate', 'Show the exact values (check)'], () => s.show, i => update({show: i}))
      note(() => {
        const P = scene.pred
        return P.hands.toLocaleString() + (P.hands === 1 ? ' hand · ' : ' hands · ') + (P.naturals).toLocaleString() + ' naturals with no decision · RMS error vs exact ' + fmt(P.rms(s.kind ? 'every' : 'first'), 3) + '   /   states visited twice in one hand: ' + P.repeats
      })
    }
    if (g === 'choose' || g === 'pair') {
      sel('Method', ['Exploring starts, greedy (MC ES)', 'On-policy ε-greedy', 'Off-policy, weighted IS', 'Follow stick-on-20, no exploration', 'Greedy, no exploring starts', 'Exploring starts, evaluate stick-on-20'],
        () => s.method, i => {update({method: i}); widgets()})
      if ([1, 2].includes(s.method)) dial('ε', 'eps', .05, .5, .05, v => fmt(v, 2))
      const ls = logSlider('Episodes', 'ep', 500000); sync.push(ls.sync)
      sel('View', ['View: policy', 'View: pair counts'], () => s.view, i => update({view: i}))
      note(() => {
        const C = scene.ctrl, S = s.sel, q = C.Q[S]
        return C.episodes.toLocaleString() + ' episodes · policy agrees with the optimum in ' + C.agreement() + ' of 200 states · untried pairs ' + C.untried() +
          '   /   ' + stateName(S) + ': Q(stick) ' + fmt(q[0]) + ', Q(hit) ' + fmt(q[1]) + ' → ' + (C.policy[S] === STICK ? 'stick' : 'hit') + ' · click a cell to inspect another state'
      })
    }
    if (g === 'se') note(() => {const se = seData(); return 'Spread of batch means: N = 1 ' + fmt(se.spread[0], 3) + ' · N = 4 ' + fmt(se.spread[2], 3) + ' · N = 16 ' + fmt(se.spread[4], 3) + ' · N = 1024 ' + fmt(se.spread[10], 3) + '   /   each ×4 in N halves it'})
    if (g === 'is') note(() => {
      const I = isData(), k10 = isCheckpoints.findIndex(x => x >= 10), kE = isCheckpoints.length - 1
      return '100 runs × 10,000 episodes · mean ρ ' + fmt(I.meanRatio, 3) + ' (should be 1) · ρ > 0 in ' + Math.round(I.positive * 100) + '% of episodes   /   MSE at 10: ordinary ' + fmt(I.mseO[k10], 3) + ', weighted ' + fmt(I.mseW[k10], 3) + ' · at 10,000: ' + fmt(I.mseO[kE], 4) + ', ' + fmt(I.mseW[kE], 4)
    })
    if (g === 'loop') note(() => {const L = loopData(); return 'After 10⁶ episodes, ordinary runs end at ' + L.ord.map(r => fmt(r[r.length - 1], 2)).join(', ') + '   /   largest single ρG ' + L.biggest.toLocaleString() + '   /   weighted: 1 in every run'})
    if (['tree', 'treeTop', 'acc'].includes(g)) {
      if (g !== 'acc') {
        btn('◀', () => update({it: Math.max(1, s.it - 1), phase: 4}), 'Previous iteration')
        const ls = logSlider('Iterations', 'it', 4096); sync.push(ls.sync)
        btn('▶', () => update({it: Math.min(4096, s.it + 1), phase: 4}), 'Next iteration')
        sel('Phase', ['Phase: selection', 'Phase: expansion', 'Phase: simulation', 'Phase: backpropagation', 'Iteration complete'], () => s.phase, i => update({phase: i}))
      }
      dial('α', 'alpha', 0, 2, .1, v => fmt(v, 1))
      sel('Rollout policy', ['Uniform random rollouts', 'Informed rollouts'], () => s.informed, i => update({informed: i}))
      sel('Final move', ['Final move: most visits', 'Final move: best mean'], () => s.rule, i => update({rule: i}))
      note(() => {
        const N = scene.N, W = scene.Wn
        const parts = [1, 2, 3].map(k => MOVES[k - 1] + ' ' + fmt(W[k], 0) + '/' + fmt(N[k], 0))
        const pick = scene.S.pick(s.rule ? 'mean' : 'visits')
        const it = scene.cur
        const phase = s.phase < 4 && it ? ['selection', 'expansion', 'simulation', 'backpropagation'][s.phase] + ' of iteration ' + s.it + ' · reward ' + it.reward + '   /   ' : ''
        return phase + 'iteration ' + s.it.toLocaleString() + ' · ' + parts.join(' · ') + ' · nodes stored ' + scene.inTree.reduce((a, b) => a + b, 0) + ' of 121 · recommends ' + (pick >= 0 ? MOVES[pick] : '—') + ' (minimax: B)'
      })
    }
    ui = () => {sync.forEach(f => f())}
    ui()
  }

  // ---------------------------------------------------------------- the panel: episode checker, ratio calculator
  let extraHost: HTMLElement | undefined
  function extraRefresh() {if (extraHost) {extraHost.replaceChildren(); panel(extraHost)}}
  function panel(host: HTMLElement) {
    const l = lessons[current]
    if (l.title === 'First visit or every visit') episodeChecker(host)
    if (l.title === 'Target and behaviour') ratioChecker(host)
  }
  function episodeChecker(host: HTMLElement) {
    const box = el('div', host, 'checker')
    el('label', box, '', 'Your episode: each state with the reward that follows it, separated by commas.')
    const area = el('textarea', box)
    area.value = custom.text; area.rows = 2; area.spellcheck = false
    const gam = el('label', box, 'inline', 'γ ')
    const gin = el('input', gam); gin.value = String(s.gamma); gin.inputMode = 'decimal'; gin.ariaLabel = 'Discount γ'
    const err = el('div', box, 'error')
    const row = el('div', box, 'buttons')
    const draw = () => {
      const p = parseEpisode(area.value), gm = Number(gin.value)
      if (p.error) {err.textContent = p.error + '. The strip is unchanged.'; return}
      if (!(gm >= 0 && gm <= 1)) {err.textContent = 'γ must be between 0 and 1.'; return}
      custom.text = area.value; err.textContent = ''
      update({strip: 1, gamma: gm}); s.strip = 1; redraw(); widgets(); extraRefresh()
    }
    button(row, 'Draw on the strip', draw, 'primary')
    button(row, 'S&B Exercise 5.5 loop', () => {area.value = EX55; gin.value = '1'; draw()})
    button(row, 'Homework style', () => {area.value = 'A 1, B 0, A 2, B -1, C 3'; gin.value = '1'; draw()})
    const p = parseEpisode(custom.text)
    if (!p.steps) return
    const r = episodeReturns(p.steps, s.gamma), names = [...r.first.keys()]
    el('label', box, '', 'Your answers for this episode (γ = ' + s.gamma + '):')
    const table = el('table', box, 'answers')
    const head = el('tr', table); for (const t of ['state', 'first-visit', 'every-visit']) el('th', head, '', t)
    const fields = names.map(n => {
      const tr = el('tr', table); el('th', tr, '', n)
      const a = el('input', el('td', tr)), b = el('input', el('td', tr))
      a.inputMode = b.inputMode = 'decimal'; a.ariaLabel = 'First-visit estimate for ' + n; b.ariaLabel = 'Every-visit estimate for ' + n
      return [a, b]
    })
    const out = el('div', box, 'verdict')
    button(box, 'Check my returns', () => {
      out.replaceChildren()
      names.forEach((n, k) => {
        const want = [r.first.get(n)!, r.every.get(n)!]
        const got = fields[k].map(f => Number(f.value))
        const okA = fields[k][0].value.trim() !== '' && Math.abs(got[0] - want[0]) < 1e-3, okB = fields[k][1].value.trim() !== '' && Math.abs(got[1] - want[1]) < 1e-3
        el('p', out, okA && okB ? 'ok' : 'bad', n + ': first-visit ' + (okA ? 'correct, ' : 'should be ') + fmt(want[0]) + '; every-visit ' + (okB ? 'correct, ' : 'should be ') + fmt(want[1]) +
          ' = mean of ' + r.all.get(n)!.map(x => fmt(x)).join(', ') + '.')
      })
      el('p', out, '', 'Returns, computed backward with G ← R + γG: ' + r.G.map((g, t) => 'G' + t + ' = ' + fmt(g)).join(', ') + '.')
    }, 'primary')
  }
  function ratioChecker(host: HTMLElement) {
    const I = isData()
    const list = el('details', host, 'calls')
    list.open = true
    el('summary', list, '', 'The first behaviour episodes of run 1, with their ratios')
    const ol = el('ol', list, 'log')
    for (const e of I.sample) {
      const acts = e.steps.map(st => {const {p, u} = unpack(st.s); return (u ? 's' : '') + p + (st.a === HIT ? ' hit' : ' stick') + (st.a === (p < 20 ? HIT : STICK) ? '' : '✗')}).join(' → ')
      el('li', ol, e.rho ? 'keep' : '', acts + '   G ' + fmt(e.g) + '   ρ ' + e.rho)
    }
    const box = el('div', host, 'checker')
    el('label', box, '', 'Ratio calculator: one episode per line, each step as π/b, then ; and the return G.')
    const area = el('textarea', box)
    area.value = '1/0.5 1/0.25 ; 1\n1/0.5 0/0.5 ; -1\n1/0.5 1/0.5 1/0.5 ; -1'; area.rows = 3; area.spellcheck = false
    const out = el('div', box, 'verdict')
    button(box, 'Compute ρ, ordinary and weighted', () => {
      out.replaceChildren()
      let num = 0, den = 0, n = 0
      for (const line of area.value.split('\n').map(x => x.trim()).filter(Boolean)) {
        const [left, right] = line.split(';')
        const G = Number((right ?? '').trim().replace('−', '-'))
        const fr = (left ?? '').trim().split(/\s+/).filter(Boolean).map(t => t.split('/').map(Number))
        if (!Number.isFinite(G) || !fr.length || fr.some(f => f.length !== 2 || !f.every(Number.isFinite) || f[1] <= 0)) {el('p', out, 'bad', 'Could not read “' + line + '”.'); return}
        const rho = fr.reduce((a, [p, b]) => a * p / b, 1)
        num += rho * G; den += rho; n++
        el('p', out, '', 'Episode ' + n + ': ρ = ' + fr.map(([p, b]) => p + '/' + b).join(' × ') + ' = ' + fmt(rho, 4) + ', ρG = ' + fmt(rho * G, 4))
      }
      el('p', out, 'ok', 'Ordinary: Σ ρG / n = ' + fmt(num, 4) + ' / ' + n + ' = ' + fmt(num / n, 4) + '.   Weighted: Σ ρG / Σ ρ = ' + (den ? fmt(num, 4) + ' / ' + fmt(den, 4) + ' = ' + fmt(num / den, 4) : '0 (no episode with positive weight)') + '.')
    }, 'primary')
    el('p', host, 'treenote', 'Reference: v_π(soft 13 v 2) = ' + fmt(SOFT13_V, 5) + ' by exact recursion; S&B report −0.27726.')
  }

  for (const [i, l] of lessons.entries()) l.extra = host => {
    const pin = (world as unknown as {selected?: unknown}).selected
    if (!restored && !pin && current !== i) {Object.assign(s, initial(), l.defaults); if (l.text) custom.text = l.text}
    restored = false; current = i
    redraw(); widgets()
    extraHost = host; panel(host)
  }
  void OPTIMAL
  redraw()
})
