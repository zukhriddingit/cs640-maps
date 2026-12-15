import type {Block, Path, Ref, XYZ, Detail} from '../../../engine/types.ts'
import {signedColor} from '../../../engine/appearance.ts'
import {Predictor, Controller, Search, playHand, Rand, PI20, PROBE, PROBE_Q, EXACT, OPTIMAL, QSTAR, SOFT13_V, HIT, STICK,
  unpack, stateName, cardName, add, dealerFrom, incremental, stats, batches, SE_SIZES, isBench, isCheckpoints, IS_COLS, IS_ROWS, binValue,
  loopRuns, loopCheckpoints, LOOP_COLS, parseEpisode, episodeReturns, accuracy, BUDGETS, LEAVES, LEVEL, OFFSET, DEPTH, MINIMAX, MOVES,
  nodeId, nodeOf, nodeName, fmt, type Hand, type Method, type Rule} from './model.ts'

export const GREEN = '#2E7D5B', VERMILION = '#E2452B'
export type State = {
  hands: number, kind: number, show: number, strip: number, gamma: number,
  probeA: number, probeN: number, v0: number,
  method: number, eps: number, ep: number, sel: number, view: number,
  it: number, alpha: number, informed: number, rule: number, phase: number
}
export const METHODS: Method[] = ['es', 'soft', 'off', 'fixed', 'greedy', 'esfixed']
export function initial(): State {
  return {hands: 500000, kind: 0, show: 0, strip: 0, gamma: 1, probeA: HIT, probeN: 200, v0: 0,
    method: 0, eps: .1, ep: 500000, sel: PROBE, view: 0, it: 4096, alpha: 1, informed: 0, rule: 0, phase: 4}
}
export const custom = {text: 'A 1, B 0, A 2, B -1, C 3', error: ''}
export const EX55 = 'S 1, S 1, S 1, S 1, S 1, S 1, S 1, S 1, S 1, S 1'

export type Note = {id: string, at: XYZ, text: string, kind: 'value' | 'tag' | 'axis' | 'title' | 'big',
  color?: string, overview?: boolean, priority?: number, hide?: boolean}
export type Zone = {id: string, title: string, at: XYZ, step: string}
// The table, seen from the player's side. Front row, left to right: one hand, many hands averaged
// into the value landscape (the landmark), then the choice between actions. Back row, right to
// left: what the noise costs, then the tree that stores early decisions.
export const ZONE = {hand: [-32, 0, 6] as XYZ, land: [0, 0, 4] as XYZ, choose: [33, 0, 6] as XYZ, noise: [37, 0, -21] as XYZ, tree: [0, 0, -25] as XYZ}
export const COMB_Y = 4.6, COMB_K = 4
export const TREE_W = 34, TREE_Z = [-35, -30.5, -26, -21.5, -17], OUT_Z = -14.4

// ------------------------------------------------------------------ cached computations
const cache: {pred?: Predictor, ctrl?: Controller, ctrlKey?: string, search?: Search, searchKey?: string,
  probe?: Hand[][], se?: ReturnType<typeof batches>, is?: ReturnType<typeof isBench>, loop?: ReturnType<typeof loopRuns>,
  acc: Map<string, Float64Array>} = {acc: new Map()}
export function predictor(n: number) {
  if (!cache.pred || cache.pred.hands > n) cache.pred = new Predictor(1)
  return cache.pred.run(n)
}
export function controller(s: State) {
  const key = s.method + ',' + s.eps
  if (!cache.ctrl || cache.ctrlKey !== key || cache.ctrl.episodes > s.ep) {cache.ctrl = new Controller(METHODS[s.method], s.eps, 3); cache.ctrlKey = key}
  return cache.ctrl.run(s.ep)
}
export function search(s: State) {
  const key = s.alpha + ',' + s.informed
  if (!cache.search || cache.searchKey !== key || cache.search.log.length > s.it) {cache.search = new Search(s.alpha, !!s.informed, 1); cache.searchKey = key}
  return cache.search.run(s.it)
}
export function probeHands(a: number) {
  if (!cache.probe) {
    cache.probe = [STICK, HIT].map(x => {const R = new Rand(17 + x); return Array.from({length: 400}, () => playHand(R, PI20, {s: PROBE, a: x}))})
  }
  return cache.probe[a]
}
export const seData = () => cache.se ??= batches(5, HIT, 200)
export const isData = () => cache.is ??= isBench(9, 100, 10000)
export const loopData = () => cache.loop ??= loopRuns(4, 10, 1_000_000)
export function accData(s: State) {
  const key = s.alpha + ',' + s.informed + ',' + s.rule
  let a = cache.acc.get(key)
  if (!a) {a = accuracy(s.alpha, !!s.informed, (['visits', 'mean'] as Rule[])[s.rule], 120); cache.acc.set(key, a)}
  return a
}

/** What the strip shows: the latest hand dealt (blackjack) or the student's own episode. */
export type Item = {label: string, sub: string, reward: number, G: number, first: boolean, end: boolean, state: string}
export function stripItems(s: State, hand: Hand | undefined) {
  if (s.strip === 1) {
    const p = parseEpisode(custom.text)
    custom.error = p.error ?? ''
    const steps = p.steps ?? [{state: 'S', reward: 0}]
    const r = episodeReturns(steps, s.gamma)
    const items: Item[] = steps.map((v, t) => ({label: 'S' + sub(t) + ' = ' + v.state, sub: 'R' + sub(t + 1) + ' = ' + fmt(v.reward), reward: v.reward, G: r.G[t],
      first: r.firstAt.has(t), end: false, state: v.state}))
    items.push({label: 'terminal', sub: 'T = ' + steps.length, reward: 0, G: 0, first: false, end: true, state: ''})
    return {items, r, hand: undefined}
  }
  const h = hand!
  const items: Item[] = h.steps.map((st, t) => ({label: stateName(st.s), sub: st.a === HIT ? 'hit · draws ' + cardName(st.card!) : 'stick',
    reward: t === h.steps.length - 1 ? h.g : 0, G: h.g, first: true, end: false, state: stateName(st.s)}))
  const result = h.g > 0 ? 'win +1' : h.g < 0 ? 'lose −1' : 'draw 0'
  const last = h.steps[h.steps.length - 1]
  items.push({label: h.natural ? 'natural' : last?.a === HIT ? 'bust' : 'dealer ' + (h.dealerTotal > 21 ? 'busts' : h.dealerTotal), sub: result, reward: 0, G: 0, first: false, end: true, state: ''})
  return {items, r: undefined, hand: h}
}
const sub = (t: number) => String(t).split('').map(c => '₀₁₂₃₄₅₆₇₈₉'[+c]).join('')

// ------------------------------------------------------------------ the scene
export function build(s: State, night = false) {
  const blocks: Block[] = [], paths: Path[] = [], notes: Note[] = [], groups: Record<string, string[]> = {}
  const routes: {pts: XYZ[], label: string, at: number, above?: boolean}[] = []
  const ink = night ? '#ECE8DF' : '#1C1B19', rest = night ? '#262A30' : '#FFFFFF', faint = night ? '#1E2126' : '#ECE7DC'
  const green = night ? '#5DB088' : GREEN, grey = night ? '#6E6A62' : '#A9A397'
  const add_ = (g: string, b: Block) => {blocks.push(b); (groups[g] ??= []).push(b.id)}
  const note = (n: Note) => notes.push(n)
  const R = (id: string, index?: number): Ref => ({id, index})

  // ---------------------------------------------------------------- 1 · One hand
  const pred = predictor(s.hands)
  const probe = probeHands(s.probeA)
  const hand = s.strip === 2 ? probe[Math.max(0, s.probeN - 1)] : pred.last ?? playHand(new Rand(5), PI20)
  const strip = stripItems(s, hand)
  {
    const [x, , z] = ZONE.hand, n = strip.items.length, pitch = 3.3, W = n * pitch, BH = s.strip === 1 ? 2 : .85, Y = BH + .1, TZ = z + 5.9, GZ = z + 4.1
    const peak = Math.max(1, ...strip.items.map(i => Math.abs(i.G)))
    const barH = (G: number) => Math.sign(G || 1) * Math.max(.05, Math.abs(G) / peak * BH)
    // The cards themselves: dealer row behind, player row in front (latest hand or probe rollout).
    if (s.strip !== 1 && hand) {
      const CP = 2.2, x0 = x - 8
      const rows: [string, number[], number, string, string[]][] = [
        ['dealerC', [hand.up, ...hand.dealer], z - 1.6, 'dealer', ['up', 'hole', ...hand.dealer.slice(1).map(() => 'draws')]],
        ['playerC', hand.player, z + 1.2, 'player', hand.player.map((_, i) => s.strip === 2 ? 'hit' : i < 2 ? 'dealt' : 'hit')]]
      for (const [id, cards, cz, who, tags] of rows) {
        if (!cards.length) continue
        const w = cards.length * CP
        add_('hand', {id, label: who === 'dealer' ? 'Dealer’s cards' : 'Player’s cards', at: [x0 + w / 2, 0, cz], size: [w, 2.5], cols: cards.length, values: cards.map(() => 1),
          thickness: .12, gap: .16, quantity: 'custom', color: green, tint: () => rest, priority: 4, source: 'S&B Example 5.1',
          detail: i => ({name: who + ' card ' + (i + 1), value: cardName(cards[i]), how: who === 'dealer'
            ? (i === 0 ? 'The dealer’s face-up card: part of the state.' : i === 1 ? 'The hole card, revealed when the player sticks.' : 'The dealer hits below 17.')
            : (s.strip === 2 ? 'A card drawn after the probe’s first action.' : i < 2 ? 'Dealt to the player.' : 'A hit: drawn automatically below 12, or chosen by the policy from 12 up.')})})
        cards.forEach((c, i) => {
          note({id, at: [x0 + (i + .5) * CP, .14, cz - .45], text: cardName(c), kind: 'value', priority: 9})
          note({id, at: [x0 + (i + .5) * CP, .14, cz + .55], text: tags[i], kind: 'axis', priority: 5})
        })
        note({id, at: [x0 - 1.7, .1, cz], text: who, kind: 'axis', priority: 6})
      }
    }
    add_('hand', {id: 'tiles', label: s.strip === 1 ? 'Your episode' : 'Decisions', at: [x, 0, TZ], size: [W, 1.9], cols: n, values: strip.items.map(() => 1),
      thickness: .16, gap: .1, quantity: 'custom', color: green, tint: i => strip.items[i].end ? faint : rest, priority: 4,
      source: s.strip === 1 ? 'Your input' : 'S&B Example 5.1',
      detail: i => {
        const it = strip.items[i]
        if (it.end) return {name: 'Terminal', value: it.label, how: s.strip === 1 ? 'The episode ends after the last reward.' : 'The episode ends: ' + it.label + ', ' + it.sub + '. In blackjack the only nonzero reward arrives here.'}
        return {name: 'Step ' + i + ' · ' + it.state, value: it.sub, how: 'S' + sub(i) + ', its action and the reward R' + sub(i + 1) + ' = ' + fmt(it.reward) + ' that follows it.'}
      }})
    add_('hand', {id: 'gbars', label: 'Returns G_t', at: [x, Y, GZ], size: [W, .3], cols: n, values: strip.items.map(i => i.end ? 0 : i.G), gap: .74,
      quantity: 'custom', color: green, tint: i => strip.items[i].end ? faint : strip.items[i].first ? green : grey,
      height: (i, v) => strip.items[i].end ? .004 : barH(v), source: 'Slide 4 · S&B §5.1',
      detail: i => {
        const it = strip.items[i]
        if (it.end) return {name: 'Terminal', value: '—', how: 'No return is recorded for the terminal state.'}
        const later = strip.items.slice(i, n - 1).map((v, k) => fmt(v.reward) + (k ? '·γ' + (k > 1 ? '^' + k : '') : '')).join(' + ')
        return {name: 'G' + sub(i), value: fmt(it.G), how: 'G' + sub(i) + ' = ' + later + (s.strip === 1 ? ' with γ = ' + s.gamma : ' with γ = 1') + '. ' +
          (it.first ? 'First visit to ' + it.state + ' in this episode: first-visit MC uses this return.' : 'A repeat visit to ' + it.state + ': only every-visit MC uses this return.'),
          inputs: strip.items.slice(i, n - 1).map((_, k) => R('tiles', i + k))}
      }})
    strip.items.forEach((it, i) => {
      const cx = x - W / 2 + (i + .5) * pitch
      note({id: 'tiles', at: [cx, .17, TZ - .4], text: it.label, kind: 'value', priority: 8, overview: i === 0})
      note({id: 'tiles', at: [cx, .17, TZ + .5], text: it.sub, kind: 'axis', priority: 7})
      if (!it.end) {const h = barH(it.G); note({id: 'gbars', at: [cx + 1.05, Y + h / 2, GZ], text: 'G' + sub(i) + ' ' + fmt(it.G), kind: 'tag', priority: 9, color: it.first ? green : undefined})}
    })
    note({id: 'tiles', at: [x - W / 2 - 1.7, .1, TZ], text: s.strip === 1 ? 'S, R' : 'state, action', kind: 'axis', priority: 3})
    note({id: 'gbars', at: [x - W / 2 - 1.2, Y, GZ], text: 'G', kind: 'axis', priority: 3})

    // What DP would need for hard 14 against each dealer card (S&B p. 94): lose, draw and win
    // probabilities when sticking, from the exact dealer recursion.
    const L = Array.from({length: 10}, (_, k) => dealerFrom(k + 1))
    const fan = [0, 1, 2].flatMap(r => L.map(l => r === 2 ? l[5] : r === 1 ? 0 : 1 - l[5]))  // rows: lose (back), draw, win (front)
    const fx = x - 1, fz = z - 7.4, hx = x - 1
    add_('hand', {id: 'fanS', label: 'Stick on 14: p(r | s, a)', at: [fx, 0, fz], size: [11, 3], cols: 10, values: fan, quantity: 'custom', color: green, gap: .14,
      tint: i => i >= 20 ? green : i >= 10 ? rest : grey, height: (_, v) => .06 + v * 3.2, source: 'S&B §5.1, p. 94',
      detail: i => {const d = i % 10 + 1, r = Math.floor(i / 10); return {name: ['Lose', 'Draw', 'Win'][r] + ' · hard 14 sticks v ' + cardName(d), value: fmt(fan[i], 4),
        how: r === 2 ? 'Probability the dealer busts from ' + cardName(d) + ' (14 beats no unbusted dealer total, which is always 17 or more).' : r === 1 ? 'A draw needs the dealer to finish on 14: impossible, the dealer stands only from 17.' : 'The dealer finishes between 17 and 21: ' + fmt(1 - L[d - 1][5], 4) + '.'}}})
    ;['lose −1', 'draw 0', 'win +1'].forEach((t, r) => note({id: 'fanS', at: [fx + 6.7, .2, fz - 1 + r], text: t, kind: 'axis', priority: 4}))
    for (let k = 0; k < 10; k++) note({id: 'fanS', at: [fx - 4.95 + 1.1 * k, .1, fz + 2.1], text: cardName(k + 1), kind: 'axis', priority: 3})
    // Hitting from hard 14: the distribution over the next state.
    const nexts = new Map<string, number>()
    for (let r = 1; r <= 13; r++) {const [p] = add(14, 0, Math.min(r, 10)); const k = p > 21 ? 'bust' : String(p); nexts.set(k, (nexts.get(k) ?? 0) + 1 / 13)}
    const nk = [...nexts.keys()], nv = [...nexts.values()], hz = z - 12
    add_('hand', {id: 'fanH', label: 'Hit on 14: p(s′ | s, a)', at: [hx, 0, hz], size: [nk.length * 1.15, 1.2], cols: nk.length, values: nv, quantity: 'custom', color: green,
      tint: () => green, gap: .2, height: (_, v) => .06 + v * 6, source: 'S&B §5.1',
      detail: i => ({name: 'Hard 14 hits → ' + nk[i], value: fmt(nv[i], 4), how: nk[i] === 'bust' ? '8, 9, 10, J, Q or K: six ranks of thirteen.' : 'One rank of thirteen makes ' + nk[i] + '.'})})
    nk.forEach((k, i) => note({id: 'fanH', at: [hx - nk.length * .575 + (i + .5) * 1.15, .1, hz + 1.2], text: k, kind: 'axis', priority: 3}))

    // One state, many rollouts: outcomes and the running mean (slides 5–7).
    const g = probe.map(h => h.g), N = Math.max(1, Math.min(400, s.probeN)), head = g.slice(0, N)
    const shares = [-1, 0, 1].map(v => head.filter(x => x === v).length / N)
    const ox = x - 9.5, oz = z + 10.4
    add_('hand', {id: 'outc', label: 'Outcomes of ' + N + ' rollouts', at: [ox, 0, oz], size: [6, 2], cols: 3, values: shares, quantity: 'custom', color: green, tint: () => green, gap: .3,
      height: (_, v) => .05 + v * 6, source: 'Slide 5',
      detail: i => ({name: 'G = ' + ['−1', '0', '+1'][i], value: fmt(shares[i], 3), how: Math.round(shares[i] * N) + ' of the first ' + N + ' rollouts from hard 14 v 6, first action ' + (s.probeA ? 'hit' : 'stick') + ', then stick only on 20 or 21.'})})
    ;['−1', '0', '+1'].forEach((t, i) => note({id: 'outc', at: [ox - 2 + 2 * i, .1, oz + 1.5], text: t, kind: 'axis', priority: 4}))
    shares.forEach((v, i) => note({id: 'outc', at: [ox - 2 + 2 * i, .05 + v * 6 + .5, oz], text: fmt(v, 2), kind: 'tag', priority: 6}))
    const run = incremental(g.slice(0, 200), s.v0), C = 200
    const cx0 = x + 4.5
    add_('hand', {id: 'comb', label: 'Running estimate V(s)', at: [cx0, COMB_Y, oz], size: [14, .5], cols: C, values: run, quantity: 'custom', color: green, gap: .5,
      tint: (i, v) => i < N ? signedColor(v * .55, 1) : faint, height: (i, v) => i < N ? Math.sign(v || 1) * Math.max(.03, Math.abs(v) * COMB_K) : .01, source: 'Slides 6–7 · S&B §5.1',
      detail: i => {
        if (i >= N) return {name: 'n = ' + (i + 1), value: '—', how: 'Not sampled yet: move the rollouts slider.'}
        const prev = i ? run[i - 1] : s.v0
        return {name: 'V after ' + (i + 1) + ' samples', value: fmt(run[i], 4),
          how: 'V ← V + (G − V)/N = ' + fmt(prev, 4) + ' + (' + fmt(g[i]) + ' − ' + fmt(prev, 4) + ')/' + (i + 1) + '. Exact Q^π = ' + fmt(PROBE_Q[s.probeA], 4) + '.',
          inputs: i ? [R('comb', i - 1)] : []}
      }})
    note({id: 'comb', at: [cx0 - 7.8, COMB_Y, oz], text: 'V', kind: 'axis', priority: 3})
    for (const k of [1, 50, 100, 200]) note({id: 'comb', at: [cx0 - 7 + (k - .5) * 14 / C, COMB_Y + .4, oz + .9], text: 'n=' + k, kind: 'axis', priority: 2})
  }

  // ---------------------------------------------------------------- 2 · Many hands: the value landscape
  {
    const [x, , z] = ZONE.land, k = s.kind ? 'every' : 'first'
    const value = (st: number) => s.show ? EXACT[st] : pred.value(st, k)
    for (const u of [0, 1]) {
      const id = 'v' + u, cx = x + (u ? 10 : -10), LS = 18, cell = LS / 10
      // cell index: row r = 21 − p (21 at the back), column c = d − 1 (A at the left)
      const st = (i: number) => u * 100 + (21 - Math.floor(i / 10) - 12) * 10 + i % 10
      const vals = Array.from({length: 100}, (_, i) => value(st(i)))
      add_('land', {id, label: u ? 'Usable ace' : 'No usable ace', at: [cx, 0, z], size: [LS, LS], cols: 10, values: vals, quantity: 'custom', color: green, gap: .1, priority: 5,
        // Saturation grows with the number of returns averaged: one hand's return is a pale bar, not a verdict.
        tint: (i, v) => s.show ? signedColor(v, 1) : pred.first.n[st(i)] ? signedColor(v * Math.min(1, Math.sqrt(pred.first.n[st(i)] / 400)), 1) : faint,
        height: (i, v) => s.show || pred.first.n[st(i)] ? .1 + (v + 1) * 3.2 : .04, source: 'S&B Fig. 5.1',
        detail: i => {
          const S = st(i), n = pred.first.n[S], e = pred.every.n[S]
          return {name: stateName(S), value: fmt(vals[i], 3),
            how: (s.show ? 'Exact value by recursion over the rules (our check; the agent never sees it). ' : 'Average of ' + n.toLocaleString() + ' returns from first visits' + (s.kind ? ' (every-visit: ' + e.toLocaleString() + ', identical, because no hand revisits a state)' : '') + '. ') +
              'Exact v_π = ' + fmt(EXACT[S], 3) + '. Policy: stick only on 20 or 21.'}
        }})
      note({id, at: [cx, .1, z + LS / 2 + 1.7], text: u ? 'usable ace' : 'no usable ace', kind: 'title', overview: true, priority: 9})
      for (let c = 0; c < 10; c++) note({id, at: [cx - LS / 2 + (c + .5) * cell, .05, z + LS / 2 + .6], text: cardName(c + 1), kind: 'axis', priority: 2})
      for (const p of [12, 15, 18, 21]) note({id, at: [cx - LS / 2 - .8, .05, z - LS / 2 + (21 - p + .5) * cell], text: String(p), kind: 'axis', priority: 2})
    }
    note({id: 'v0', at: [x - 10, .05, z + 11.6], text: 'dealer showing →', kind: 'axis', priority: 1})
    note({id: 'v0', at: [x - 21.2, .05, z], text: 'player sum', kind: 'axis', priority: 1})
  }

  // ---------------------------------------------------------------- 3 · Which move
  const ctrl = controller(s)
  {
    const [x, , z] = ZONE.choose
    const counted = (st: number) => Math.min(ctrl.visits[st][0], ctrl.visits[st][1]), total = (st: number) => ctrl.visits[st][0] + ctrl.visits[st][1]
    const peak = Math.log(1 + Math.max(1, ...ctrl.visits.flat()))
    for (const u of [0, 1]) {
      const id = 'p' + u, cx = x + (u ? 5.9 : -5.9)
      const st = (i: number) => u * 100 + (21 - Math.floor(i / 10) - 12) * 10 + i % 10
      const vals = Array.from({length: 100}, (_, i) => s.view ? Math.log(1 + total(st(i))) / peak : ctrl.policy[st(i)] === STICK ? 1 : 0)
      add_('choose', {id, label: u ? 'Policy · usable ace' : 'Policy · no usable ace', at: [cx, 0, z - 1], size: [10.4, 10.4], cols: 10, values: vals, quantity: 'custom', color: green, gap: .1,
        tint: (i, v) => s.view ? (counted(st(i)) ? rest : faint) : v ? green : rest, height: (_, v) => s.view ? .12 + v * 2.4 : v ? .55 : .22, source: 'S&B Fig. 5.2 · §§5.3–5.4',
        detail: i => {
          const S = st(i), q = ctrl.Q[S], c = ctrl.C[S], vis = ctrl.visits[S]
          const off = METHODS[s.method] === 'off'
          return {name: stateName(S), value: ctrl.policy[S] === STICK ? 'stick' : 'hit',
            how: 'Q(s, stick) = ' + fmt(q[0]) + ' from ' + (off ? 'weight ' + fmt(c[0], 1) : c[0].toLocaleString() + ' returns') + '; Q(s, hit) = ' + fmt(q[1]) + ' from ' + (off ? 'weight ' + fmt(c[1], 1) : c[1].toLocaleString() + ' returns') + '. ' +
              'Pair visits: stick ' + vis[0].toLocaleString() + ', hit ' + vis[1].toLocaleString() + '. Exact optimum (our check): ' + (OPTIMAL[S] === STICK ? 'stick' : 'hit') + ', q* = ' + fmt(QSTAR[S][0]) + ' / ' + fmt(QSTAR[S][1]) + '.'}
        }})
      note({id, at: [cx, .1, z + 5.5], text: u ? 'usable ace' : 'no usable ace', kind: 'title', overview: true, priority: 9})
      for (let c = 0; c < 10; c += 1) note({id, at: [cx - 5.2 + (c + .5) * 1.04, .05, z + 4.75], text: cardName(c + 1), kind: 'axis', priority: 1})
      for (const p of [12, 15, 18, 21]) note({id, at: [cx - 5.85, .05, z - 1 - 5.2 + (21 - p + .5) * 1.04], text: String(p), kind: 'axis', priority: 1})
    }
    const S = s.sel, q = ctrl.Q[S], greedyA = ctrl.policy[S]
    add_('choose', {id: 'pair', label: 'Q(s, a) for ' + stateName(S), at: [x, 2.6, z + 9], size: [5.2, 1.8], cols: 2, values: [q[0], q[1]], quantity: 'custom', color: green, gap: .35,
      tint: i => i === greedyA ? green : grey, height: (_, v) => Math.sign(v || 1) * Math.max(.05, Math.abs(v) * 3), source: 'Slides 8–9 · S&B §5.2',
      detail: i => ({name: 'Q(' + stateName(S) + ', ' + (i ? 'hit' : 'stick') + ')', value: fmt(q[i], 4),
        how: (METHODS[s.method] === 'off' ? 'Weighted importance-sampling average, total weight ' + fmt(ctrl.C[S][i], 2) : 'Average of ' + ctrl.C[S][i].toLocaleString() + ' returns that began with this action in this state') + '. ' +
          (i === greedyA ? 'The greedy policy picks this action (arg max).' : 'Not the greedy choice.') + ' Exact q* = ' + fmt(QSTAR[S][i], 4) + '.',
        inputs: [R('p' + Math.floor(S / 100), (21 - unpack(S).p) * 10 + unpack(S).d - 1)]})})
    ;['stick', 'hit'].forEach((t, i) => {
      const h = Math.sign(q[i] || 1) * Math.max(.05, Math.abs(q[i]) * 3)
      note({id: 'pair', at: [x - 1.3 + 2.6 * i, 2.6 + (h > 0 ? h + .5 : h - .45), z + 9], text: t + ' ' + fmt(q[i]), kind: 'tag', priority: 9, color: i === greedyA ? green : undefined})
    })
  }

  // ---------------------------------------------------------------- 4 · Noise: standard error and importance sampling
  {
    const [x, , z] = ZONE.noise
    const se = seData(), rows = se.bins
    const sx = x - 14.2, SW = 5.6
    add_('noise', {id: 'se', label: 'Batch means vs N', at: [sx, 3.6, z], size: [SW, 5.6], cols: SE_SIZES.length, values: se.grid, quantity: 'custom', color: green, gap: .08, plane: 'xy', thickness: .25,
      tint: (_, v) => mix(rest, green, Math.sqrt(v) * 1.15), source: 'Slide 10',
      detail: i => {const c = i % SE_SIZES.length, r = Math.floor(i / SE_SIZES.length), lo = 1 - (r + .5) * 2 / (rows - 1)
        return {name: 'N = ' + SE_SIZES[c] + ' · mean ≈ ' + fmt(lo, 2), value: fmt(se.grid[i], 3), how: 'Share of 200 independent batches of ' + SE_SIZES[c] + ' rollouts (hard 14 v 6, hit) whose average falls here. Spread across batches: ' + fmt(se.spread[c], 3) + '.'}}})
    SE_SIZES.forEach((n, c) => {if (c % 2 === 0) note({id: 'se', at: [sx - SW / 2 + (c + .5) * SW / SE_SIZES.length, .5, z + .3], text: String(n), kind: 'axis', priority: 2})})
    note({id: 'se', at: [sx, 7.1, z], text: 'σ/√N', kind: 'title', overview: true, priority: 6})
    const I = isData()
    for (const [id, data, mse, cx, name] of [['iso', I.ord, I.mseO, x - 6, 'ordinary'], ['isw', I.wt, I.mseW, x + 3.6, 'weighted']] as const) {
      const IW = 8.6
      add_('noise', {id, label: name[0].toUpperCase() + name.slice(1) + ' importance sampling', at: [cx, 4.5, z], size: [IW, 6], cols: IS_COLS, values: data, quantity: 'custom', color: green, gap: .06, plane: 'xy', thickness: .2,
        tint: (_, v) => mix(rest, green, Math.sqrt(v) * 1.15),
        source: 'S&B Example 5.4 · Fig. 5.3',
        detail: i => {const c = i % IS_COLS, r = Math.floor(i / IS_COLS)
          return {name: name + ' · ' + isCheckpoints[c].toLocaleString() + ' episodes · estimate ≈ ' + fmt(binValue(r), 1), value: fmt(data[i], 2),
            how: 'Share of 100 independent runs whose ' + name + ' estimate of v_π(soft 13 v 2) lies in this band. True value ' + fmt(SOFT13_V, 4) + '. MSE across runs here: ' + fmt(mse[c], 4) + '.'}}})
      add_('noise', {id: id + 'M', label: 'Mean squared error · ' + name, at: [cx, 0, z + 2.6], size: [IW, .6], cols: IS_COLS, values: Array.from(mse), quantity: 'custom', color: green, gap: .2,
        tint: () => name === 'weighted' ? green : grey, height: (_, v) => .03 + Math.max(0, Math.log10(Math.max(v, 1e-4)) + 4) * .25, source: 'S&B Fig. 5.3',
        detail: i => ({name: name + ' · ' + isCheckpoints[i].toLocaleString() + ' episodes', value: fmt(mse[i], 5), how: 'Mean over 100 runs of (estimate − ' + fmt(SOFT13_V, 4) + ')². Bar height is logarithmic.'})})
      note({id, at: [cx, 8.1, z], text: name, kind: 'title', overview: true, priority: 7})
      for (const n of [1, 10, 100, 1000, 10000]) {
        const c = isCheckpoints.findIndex(v => v >= n)
        note({id, at: [cx - IW / 2 + (c + .5) * IW / IS_COLS, 1.2, z + .3], text: n.toLocaleString(), kind: 'axis', priority: 3})
      }
    }
    const lx = x + 13, L = loopData(), LW = 7.2
    add_('noise', {id: 'loopB', label: 'Infinite variance · 10 runs', at: [lx, 3.6, z], size: [LW, 5.6], cols: LOOP_COLS, values: Array(LOOP_COLS).fill(1), quantity: 'custom', color: green, gap: 0,
      tint: () => rest, plane: 'xy', thickness: .14, source: 'S&B Example 5.5 · Fig. 5.4',
      detail: i => ({name: loopCheckpoints[i].toLocaleString() + ' episodes', value: L.ord.map(r => fmt(r[i], 2)).join(' · '),
        how: 'Ordinary importance-sampling estimates of v_π(s) = 1 from ten independent runs. Weighted importance sampling gives exactly 1 in every run once one episode has nonzero weight.'})})
    note({id: 'loopB', at: [lx, 7.1, z], text: 'infinite variance', kind: 'title', overview: true, priority: 6})
    for (const n of [1, 1000, 1000000]) {
      const c = loopCheckpoints.findIndex(v => v >= n)
      note({id: 'loopB', at: [lx - LW / 2 + (c + .5) * LW / LOOP_COLS, .55, z + .3], text: n >= 1e6 ? '10⁶' : n.toLocaleString(), kind: 'axis', priority: 3})
    }
    // The one-state MDP of Example 5.5 drawn in front of its chart.
    add_('noise', {id: 'loopS', label: 'State s', at: [lx - 1.2, .55, z + 3.4], size: [1.1, 1.1], cols: 1, values: [1], quantity: 'custom', color: green, tint: () => rest, shape: 'sphere', thickness: 1.1, source: 'S&B Example 5.5',
      detail: () => ({name: 's', value: 'v_π(s) = 1', how: 'Target π always goes left; behaviour b goes left or right with probability ½. Left returns to s with probability 0.9 (reward 0) or ends with +1; right ends with 0.'})})
    add_('noise', {id: 'loopT', label: 'Terminal', at: [lx + 2.6, .3, z + 3.4], size: [2.2, .6], cols: 2, values: [1, 1], quantity: 'custom', color: green, tint: () => faint, thickness: .6, gap: .5, source: 'S&B Example 5.5',
      detail: i => ({name: i ? 'End via left' : 'End via right', value: i ? '+1' : '0', how: i ? 'Left, then the 0.1 chance of ending: reward +1.' : 'Right ends at once with reward 0. Its ratio π/b is 0.'})})
    paths.push({id: 'loopR', from: R('loopS'), to: R('loopT', 0), via: [[lx + .6, .9, z + 4.4]], color: grey, flow: false, label: 'right', detail: () => ({name: 'right', value: 'b = ½, π = 0', how: 'Ends with reward 0. Any episode that goes right has ratio 0.'})})
    paths.push({id: 'loopL', from: R('loopS'), to: R('loopT', 1), via: [[lx + 1, 1.2, z + 2.6]], color: green, label: 'left · 0.1', detail: () => ({name: 'left, then end', value: '+1', how: 'With probability 0.1 a left ends the episode with +1.'})})
    paths.push({id: 'loopSelf', from: R('loopS'), to: R('loopS'), via: [[lx - 2.6, 1.6, z + 2.6], [lx - 2.4, 2.2, z + 4.2], [lx - 1.6, 1.4, z + 4.6]], color: green, label: 'left · 0.9',
      detail: () => ({name: 'left, back to s', value: 'reward 0', how: 'With probability 0.9 a left returns to s. Each left multiplies the ratio by π/b = 1/½ = 2.'})})
  }

  // ---------------------------------------------------------------- 5 · Search tree
  const S = search(s)
  const shown = Math.min(s.it, S.log.length)
  // While stepping through the phases of the latest iteration, undo its backup until the last phase.
  const cur = S.log[shown - 1]
  const N = S.N.slice(), Wn = S.W.slice(), inTree = S.inTree.slice()
  if (cur && s.phase < 3) {for (const k of cur.path) {N[k]--; Wn[k] -= cur.reward}}
  if (cur && s.phase < 1 && cur.expanded >= 0) inTree[cur.expanded] = 0
  {
    const [x] = ZONE.tree, W = TREE_W
    const gap = [.955, .9, .7, .4, .2], depth = [1.6, 1.3, 1.1, .8, .34]
    for (let d = 0; d <= DEPTH; d++) {
      const cols = LEVEL[d], idx = (i: number) => OFFSET[d] + i
      const sz: [number, number] = [W, depth[d] / (1 - gap[d])]
      add_('tree', {id: 'B' + d, label: 'Level ' + d, at: [x, 0, TREE_Z[d]], size: sz, cols, values: Array(cols).fill(1), quantity: 'custom', color: green, gap: gap[d], thickness: .05,
        tint: i => inTree[idx(i)] ? rest : faint, source: 'Slides 13–14',
        detail: i => nodeDetail(idx(i))})
      add_('tree', {id: 'T' + d, label: d ? 'Visits N(s), depth ' + d : 'Root · N(s)', at: [x, .05, TREE_Z[d]], size: sz, cols, values: Array.from({length: cols}, (_, i) => N[idx(i)]),
        quantity: 'custom', color: green, gap: gap[d], priority: d ? 3 - d : 6,
        tint: i => d === 1 && i === S.pick(['visits', 'mean'][s.rule] as Rule) && shown ? green : inTree[idx(i)] ? rest : faint,
        height: (i, v) => inTree[idx(i)] ? .25 + .95 * Math.log2(1 + v) : .002, source: 'Slides 13–14 · Kocsis & Szepesvári 2006',
        detail: i => nodeDetail(idx(i))})
    }
    function nodeDetail(id: number): Detail {
      const {d, i} = nodeOf(id)
      const who = d === DEPTH ? 'outcome' : d % 2 ? 'MIN to move' : 'MAX to move'
      if (!inTree[id]) return {name: nodeName(d, i) + ' · ' + who, value: 'not in the tree', how: 'No rollout has expanded this position yet. Positions outside the tree keep no statistics.'}
      const q = N[id] ? Wn[id] / N[id] : 0
      return {name: nodeName(d, i) + ' · ' + who, value: fmt(Wn[id], 0) + '/' + fmt(N[id], 0),
        how: 'N = ' + fmt(N[id], 0) + ' visits; MAX won ' + fmt(Wn[id], 0) + ' of them, so the empirical value is ' + fmt(q, 3) + '. Minimax value of this position: ' + MINIMAX[id] + '.'}
    }
    // Edges on the floor between pads, only for positions in the tree.
    for (let d = 1; d <= DEPTH; d++) for (let i = 0; i < LEVEL[d]; i++) {
      const id = OFFSET[d] + i, parent = OFFSET[d - 1] + Math.floor(i / 3)
      if (!inTree[id]) continue
      const share = N[parent] ? N[id] / N[parent] : 0
      paths.push({id: 'e' + id, from: R('B' + (d - 1), Math.floor(i / 3)), to: R('B' + d, i), color: green, strength: .25 + .75 * share, flow: cur?.path.includes(id) ?? false,
        label: 'N(s, a)', detail: () => ({name: nodeName(d - 1, Math.floor(i / 3)) + ' → ' + nodeName(d, i), value: 'N(s, a) = ' + fmt(N[id], 0),
          how: 'Action count from the parent: ' + fmt(N[id], 0) + ' of its ' + fmt(N[parent], 0) + ' visits went this way. Q(s, a) = ' + (N[id] ? fmt(Wn[id] / N[id], 3) : '—') + ' (MAX wins).'})})
    }
    add_('tree', {id: 'out', label: 'Outcomes · 1 = MAX wins', at: [x, 0, OUT_Z], size: [W, .9], cols: 81, values: LEAVES, quantity: 'custom', color: green, gap: .16,
      tint: (_, v) => v ? green : rest, height: (_, v) => v ? .4 : .12, source: 'Game made for this map',
      detail: i => ({name: nodeName(DEPTH, i), value: String(LEAVES[i]), how: LEAVES[i] ? 'MAX wins: reward 1.' : 'MIN wins: reward 0.'})})
    for (let j = 0; j < 3; j++) note({id: 'T1', at: [x - W / 3 + j * W / 3, .1, TREE_Z[1] - 1.4], text: MOVES[j], kind: 'big', overview: true, priority: 10})
    ;['MAX', 'MIN', 'MAX', 'MIN', 'outcome'].forEach((t, d) => note({id: 'B' + d, at: [x - W / 2 - 2, .05, d === DEPTH ? OUT_Z : TREE_Z[d]], text: t, kind: 'axis', priority: 4}))
    // UCT parts for the root's moves: empirical mean X_j and the exploration bonus.
    const kids = [1, 2, 3], n = N[0]
    const parts = kids.flatMap(k => {
      if (!N[k] || !n) return [0, 0]
      return [Wn[k] / N[k], s.alpha * Math.sqrt(2 * Math.log(n) / N[k])]
    })
    const ux = x - W / 2 - 5.2
    add_('tree', {id: 'uct', label: 'UCT at the root', at: [ux, 0, TREE_Z[0] + 1.5], size: [6, 1], cols: 6, values: parts, quantity: 'custom', color: green, gap: .25,
      tint: i => i % 2 ? grey : green, height: (_, v) => .04 + Math.min(v, 2) * 2.6, source: 'Slide 19',
      detail: i => {
        const k = kids[Math.floor(i / 2)], m = MOVES[k - 1]
        if (!N[k]) return {name: m, value: 'untried', how: 'n_j = 0: an untried move is chosen before any score is compared.'}
        return i % 2 ? {name: 'Bonus for ' + m, value: fmt(parts[i], 4), how: 'α √(2 ln n / n_j) = ' + s.alpha + ' × √(2 ln ' + fmt(n, 0) + ' / ' + fmt(N[k], 0) + '). Grows slowly with the parent count n, shrinks as this move is tried.'}
          : {name: 'X_j for ' + m, value: fmt(parts[i], 4), how: 'Empirical mean: ' + fmt(Wn[k], 0) + ' wins in ' + fmt(N[k], 0) + ' visits. UCT_j = ' + fmt(parts[i] + parts[i + 1], 4) + '.'}
      }})
    kids.forEach((k, j) => note({id: 'uct', at: [ux - 2 + j * 2, .1, TREE_Z[0] + 2.6], text: MOVES[k - 1], kind: 'value', priority: 6}))
    note({id: 'uct', at: [ux, .1, TREE_Z[0] + 3.4], text: 'X_j  +  bonus', kind: 'axis', priority: 5})
    // Anytime answers from 120 independent searches.
    const A = accData(s)
    add_('tree', {id: 'acc', label: 'Recommended move by budget', at: [x, 0, -9.6], size: [BUDGETS.length * .95, 3 * .95], cols: BUDGETS.length, values: A, quantity: 'custom', color: green, gap: .1,
      tint: (_, v) => v > 0 ? mix(rest, green, .25 + v * .75) : rest, height: (_, v) => .1 + v * 2.2,
      source: 'Slides 21, 23–25 · 120 searches',
      detail: i => {const c = i % BUDGETS.length, m = Math.floor(i / BUDGETS.length)
        return {name: 'Move ' + MOVES[m] + ' after ' + BUDGETS[c].toLocaleString() + ' iterations', value: fmt(A[i], 3),
          how: 'Share of 120 independent searches (α = ' + s.alpha + ', ' + (s.informed ? 'informed' : 'uniform random') + ' rollouts) that recommend ' + MOVES[m] + ' by ' + (s.rule ? 'best mean' : 'most visits') + ' when stopped here. Minimax: only B wins.'}}})
    ;['A', 'B', 'C'].forEach((t, m) => note({id: 'acc', at: [x - BUDGETS.length * .475 - .8, .1, -9.6 - .95 + m * .95], text: t, kind: 'axis', priority: 4}))
    for (const c of [0, 4, 8, 12]) note({id: 'acc', at: [x - BUDGETS.length * .475 + (c + .5) * .95, .1, -9.6 + 2], text: BUDGETS[c].toLocaleString(), kind: 'axis', priority: 3})
  }

  // ---------------------------------------------------------------- routes and zones
  const fl = .02
  routes.push({pts: [[-24, fl, 16.8], [-15, fl, 16.8]], label: 'average many hands', at: 0})
  routes.push({pts: [[15, fl, 16.8], [24, fl, 16.8]], label: 'compare the actions', at: 0})
  routes.push({pts: [[47.5, fl, 1], [47.5, fl, -14]], label: 'count the cost', at: 0})
  routes.push({pts: [[21, fl, -12.2], [11, fl, -12.2]], label: 'store early decisions', at: 0, above: true})
  const zones: Zone[] = [
    {id: 'zone-hand', title: 'One hand', at: [ZONE.hand[0], .1, 19.6], step: 'What is a rollout?'},
    {id: 'zone-land', title: 'Many hands', at: [0, .1, 20], step: 'Average the returns'},
    {id: 'zone-choose', title: 'Which move', at: [ZONE.choose[0], .1, 20.6], step: 'Values of actions'},
    {id: 'zone-noise', title: 'Noise', at: [ZONE.noise[0], 10.4, ZONE.noise[2]], step: 'What a rollout costs'},
    {id: 'zone-tree', title: 'Search tree', at: [ZONE.tree[0] - 15, 13.5, TREE_Z[0]], step: 'Why build a search tree?'},
  ]
  // The engine dims a custom tint by |v| / peak. Every custom colour here is chosen explicitly, so
  // hand it values that never dim, and give the closures the true values.
  for (const b of blocks) if (b.quantity === 'custom') {
    const orig = Array.from(b.values), h = b.height, t = b.tint
    b.values = orig.map(v => v === 0 ? 1e-9 : v)
    if (h) b.height = i => h(i, orig[i])
    if (t) b.tint = i => t(i, orig[i])
    b.max = 1e-12
  }
  return {blocks, paths, notes, groups, routes, zones, strip, pred, ctrl, S, shown, cur, N, Wn, inTree, hand}
}
/** Paper-to-hue mix for shares on large cells, where ink density would make solid dark blocks. */
export function mix(a: string, b: string, t: number) {
  const x = Math.max(0, Math.min(1, t)), p = (c: string, k: number) => parseInt(c.slice(1 + 2 * k, 3 + 2 * k), 16)
  return '#' + [0, 1, 2].map(k => Math.round(p(a, k) + (p(b, k) - p(a, k)) * x).toString(16).padStart(2, '0')).join('')
}
export type Scene = ReturnType<typeof build>
