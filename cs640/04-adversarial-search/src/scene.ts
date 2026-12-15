import type {Block, Path, Ref, XYZ, Detail} from '../../../engine/types.ts'
import {signedColor} from '../../../engine/appearance.ts'
import {fromRaw, reorder, alphabeta, snapshot, minimax, principal, fmt, describe, displayLeaves, leafCount, parse,
  depthLimited, winner, toMove, search, uniformCosts, analyze, expected, frac, vcg, commons, sharing, INF,
  type Tree, type Trace, type Game, type Raw} from './model.ts'
import {trees, games, hawkDove, solvedData as S} from './presets.ts'

export const FOREST = '#3F7D4E', SLATE = '#77726A', VERMILION = '#E2452B'
export type State = {
  tree: number, rootMin: number, order: number, seed: number, step: number, mode: number, win: number, f: number,
  board: string, depth: number, game: number, R: number, D: number, learn: number,
  plan: number, bribe: number, lie: number, pay: number, drivers: number, tax: number, b: number, d: number
}
export const EXERCISE = S.position.board
export function initial(): State {
  return {tree: 0, rootMin: 0, order: 0, seed: 1, step: 0, mode: 0, win: 0, f: 6, board: EXERCISE, depth: 3, game: 0, R: 2, D: 2,
    learn: 420, plan: 3, bribe: 0, lie: 8, pay: 1, drivers: 100, tax: 0, b: 3, d: 4}
}
/** Text of a student's own tree; kept beside the numeric state. */
export const custom = {text: '((3, 12, 8), (2, 4, 6), (14, 5, 2))', error: ''}

export type Note = {id: string, at: XYZ, text: string, kind: 'value' | 'tag' | 'axis' | 'glyph' | 'title' | 'big',
  color?: string, dy?: number, overview?: boolean, overviewOnly?: boolean, priority?: number, strike?: boolean, faint?: boolean}
export type Zone = {id: string, title: string, at: XYZ, step: string}
// Positions on the drafting table. The game tree stands at the back centre with the board at its
// foot; the matrix it folds into is front right. Strategies, search cost and many agents are wings.
export const ZONE = {
  games: [0, 0, -2] as XYZ, strategies: [-38, 0, -14] as XYZ, tree: [0, 0, -14] as XYZ,
  cost: [-26, 0, 12] as XYZ, matrix: [34, 0, 0] as XYZ, agents: [30, 0, 16] as XYZ
}

const R = (id: string, index?: number): Ref => ({id, index})
const log = (x: number) => Math.log10(Math.max(1, x))
const group = (o: Record<string, string[]>, k: string, ...ids: string[]) => (o[k] ??= []).push(...ids)

// Cached heavy results: the whole tic-tac-toe game is searched once.
let tttCache: Record<string, {calls: number, leaves: number, value: number}> | undefined
function ttt() {
  if (tttCache) return tttCache
  tttCache = {}
  for (const m of ['minimax', 'ab', 'best', 'first'] as const) {
    const c = {calls: 0, leaves: 0}
    const value = search('.........', m, c)
    tttCache[m] = {...c, value}
  }
  return tttCache
}
let deepCache: ReturnType<typeof depthLimited>[] | undefined
function deepening() {
  return deepCache ??= Array.from({length: 9}, (_, i) => depthLimited('.........', i + 1))
}
const uniformCache = new Map<string, ReturnType<typeof uniformCosts>>()

export function currentTree(s: State): {t: Tree, base: Tree, preset: {name: string, source: string, note: string}} {
  let raw: Raw, rootMax: boolean, preset
  if (s.tree === -1) {
    const p = parse(custom.text)
    custom.error = p.error ?? ''
    raw = p.raw ?? [[0]]; rootMax = !s.rootMin
    preset = {name: 'Your tree', source: 'Your input', note: p.error ? 'Error: ' + p.error : 'Leaves L1… are numbered in the order you typed them.'}
  } else if (s.tree === -2) {
    // A 2-ply tree from the penalty-kick table: who commits first decides maximin or minimax.
    const K = S.kick.M
    raw = s.rootMin ? [[K[0][0], K[1][0]], [K[0][1], K[1][1]]] : K as Raw; rootMax = !s.rootMin
    preset = {name: s.rootMin ? 'Keeper commits first' : 'Kicker commits first', source: 'Slides 12–14 · AIFCA Fig. 14.8',
      note: s.rootMin ? 'MIN (keeper) chooses first and the kicker replies knowing it: the minimax value v̄.' : 'MAX (kicker) chooses first and the keeper replies knowing it: the maximin value v̲.'}
  } else if (s.tree === -3) {
    raw = boardRaw(s.board); rootMax = toMove(s.board) === 'X'
    preset = {name: 'Tree of the board', source: 'Your board', note: 'Grown from the board on the left. +1 X wins, 0 draw, −1 O wins.'}
  } else {
    const p = trees[s.tree]
    raw = p.raw; rootMax = p.rootMax !== !!s.rootMin
    preset = p
  }
  const base = fromRaw(raw, rootMax)
  const how = (['input', 'shuffle', 'best', 'worst'] as const)[s.order]
  return {t: reorder(base, how, s.seed), base, preset}
}
function boardRaw(p: string): Raw {
  const blanks = [...p].filter(c => c === '.').length
  if (winner(p) !== null || blanks > 4) return [[winner(p) ?? 0]]
  const go = (q: string): Raw => {
    const w = winner(q)
    if (w !== null) return w
    const out: Raw[] = []
    for (let i = 0; i < 9; i++) if (q[i] === '.') out.push(go(q.slice(0, i) + toMove(q) + q.slice(i + 1)))
    return out
  }
  return go(p)
}
export function windowOf(s: State): [number, number] {
  return s.win === 1 ? [s.f - 1, s.f] : s.win === 2 ? [s.f, s.f + 1] : [-INF, INF]
}
/** A game the student edited in the payoff table. */
export const edited: {game?: Game} = {}
export function gameOf(s: State): Game {
  if (s.game === -1 && edited.game) return edited.game
  return s.game === 2 ? hawkDove(s.R, s.D) : games[Math.max(0, s.game)]
}

export function build(s: State, night = false) {
  const blocks: Block[] = [], paths: Path[] = [], notes: Note[] = [], groups: Record<string, string[]> = {}
  const arrows: {from: XYZ, to: XYZ, id: string, label?: string}[] = []
  const routes: {pts: XYZ[], label: string, at: number}[] = []
  const ink = night ? '#ECE8DF' : '#1C1B19', rest = night ? '#262A30' : '#FFFFFF'
  const grey = night ? '#3B4047' : '#DDD7CB', closed = night ? '#30353C' : '#E4DED1'
  const forest = night ? '#79B888' : FOREST, slate = night ? '#B5AFA4' : SLATE
  const edgeInk = night ? '#6E6A62' : '#A9A397'
  const add = (g: string, b: Block) => {blocks.push(b); group(groups, g, b.id)}
  const one = (id: string, label: string, at: XYZ, size: [number, number], thick: number, tint: string, detail: () => Detail, opt: Partial<Block> = {}): Block =>
    ({id, label, at, size, thickness: thick, cols: 1, values: [1], quantity: 'custom', color: tint, tint: () => tint, gap: 0, plane: 'xy', detail: () => detail(), ...opt})
  const note = (n: Note) => notes.push(n)

  let boardBest = 0, share = sharing([true, true, true], false)
  // ------------------------------------------------------------ Zone 1 · games: the board and the four kinds of game
  {
    const [x, , z] = ZONE.games
    const dl = depthLimited(s.board, s.depth), side = toMove(s.board), w = winner(s.board)
    boardBest = dl.best
    const vals = [...s.board].map((c, i) => c === '.' && dl.cells[i] !== null ? dl.cells[i]! : 0)
    add('games', {id: 'board', label: 'Board', at: [x, .45, z + 1], size: [8.4, 8.4], cols: 3, values: vals.map(() => 1), thickness: .9, gap: .07,
      quantity: 'custom', color: forest, tint: i => s.board[i] === '.' && i === dl.best && w === null ? (night ? '#3A4A3E' : '#E3EDE5') : rest, source: 'AIFCA Ex. 14.2 · slides 9, 20–22',
      detail: i => {
        const c = s.board[i]
        if (c !== '.') return {name: 'Square ' + (i + 1), value: c, how: 'Already played.'}
        const v = dl.cells[i]
        return {name: 'Square ' + (i + 1) + ' for ' + side, value: v === null ? '—' : fmt(v),
          how: 'Depth-limited minimax to depth ' + s.depth + ' after ' + side + ' plays here. Frontier positions use our evaluation: lines open for X minus lines open for O, over 8. Wins count +1, losses −1.'}
      }})
    for (let i = 0; i < 9; i++) {
      const cx = x + (i % 3 - 1) * 2.8, cz = z + 1 + (Math.floor(i / 3) - 1) * 2.8
      if (s.board[i] !== '.') note({id: 'board', at: [cx, .95, cz], text: s.board[i], kind: 'glyph', overview: true, priority: 6})
      else if (dl.cells[i] !== null && w === null) note({id: 'board', at: [cx, .95, cz], text: fmt(+dl.cells[i]!.toFixed(3)), kind: 'value', priority: 5, color: i === dl.best ? ink : undefined})
    }
    note({id: 'board', at: [x, .9, z + 5.6], kind: 'tag', priority: 4,
      text: w !== null ? (w > 0 ? 'X has won' : w < 0 ? 'O has won' : 'Draw') : side + ' to move · depth ' + s.depth + ' · best square ' + (dl.best + 1) + ' · value ' + fmt(+dl.value.toFixed(3))})
    // Four kinds of game, after slide 4: a flat 2 × 2 table, with example games standing on it.
    // Examples in the deck's spirit; AIFCA names chess, checkers, Go and poker.
    const kinds = [['Full information', 'no chance', 'chess · checkers · Go'], ['Full information', 'chance', 'backgammon · dice games'],
      ['Partial information', 'no chance', 'Stratego · rock–paper–scissors'], ['Partial information', 'chance', 'poker · bridge']]
    const kx = x - 15, kz = z + 1, top = .35
    add('kinds', {id: 'kinds', label: 'Kinds of game', at: [kx, .2, kz], size: [12, 9], cols: 2, values: [1, 1, 1, 1], thickness: .3, gap: .05,
      quantity: 'custom', color: forest, tint: () => rest, source: 'Slide 4 · AIFCA §§14.1–14.2',
      detail: i => ({name: kinds[i][0] + ', ' + kinds[i][1], value: kinds[i][2],
        how: i < 2 ? 'Perfect information: every player sees the state when it moves. Game trees with single-node information sets.' : 'Imperfect information: some state is hidden, or moves are simultaneous. Information sets group nodes a player cannot tell apart.'})})
    const q = (i: number): [number, number] => [kx + (i % 2 ? 3 : -3), kz + (i < 2 ? -2.25 : 2.25)]
    note({id: 'kinds', at: [kx - 3, top, kz - 5.1], text: 'No chance', kind: 'tag', priority: 4})
    note({id: 'kinds', at: [kx + 3, top, kz - 5.1], text: 'Chance', kind: 'tag', priority: 4})
    note({id: 'kinds', at: [kx - 7.6, top, kz - 2.25], text: 'Full info', kind: 'tag', priority: 4})
    note({id: 'kinds', at: [kx - 7.6, top, kz + 2.25], text: 'Partial info', kind: 'tag', priority: 4})
    const dark = night ? '#5C6168' : '#3A3834'
    const icon = (id: string, label: string, b: Partial<Block>, how: string) =>
      add('kinds', {id, label, cols: 1, values: [1], quantity: 'custom', color: forest, tint: () => rest, gap: 0, source: 'Slide 4',
        detail: () => ({name: label, value: kinds[+id.slice(-1)][0] + ', ' + kinds[+id.slice(-1)][1], how}), ...b} as Block)
    {// Full information, no chance: a board where everything is on view.
      const [cx, cz] = q(0)
      icon('kChess0', 'Chess board', {at: [cx, top + .12, cz - .3], size: [2.8, 2.8], cols: 6, values: Array(36).fill(1), thickness: .24, gap: .03,
        tint: k => ((k % 6) + Math.floor(k / 6)) % 2 ? dark : rest}, 'Both players see every piece. No dice: the next position depends only on the moves.')
      note({id: 'kChess0', at: [cx, top, cz + 1.75], text: 'chess · Go', kind: 'axis', priority: 3})
    }
    {// Full information, chance: two dice.
      const [cx, cz] = q(1), face = [[0, 2, 4, 6, 8], [0, 4, 8]]
      icon('kDice1', 'Dice', {at: [cx, top + .55, cz - .3], size: [2.6, 1.3], cols: 2, values: [1, 1], thickness: 1.1, gap: .16},
        'Everything is on view, but the dice decide what moves are possible. Nature is an agent that acts at random.')
      for (const d of [0, 1]) icon('kPips' + d + '1', 'Dice', {at: [cx + (d ? .65 : -.65), top + 1.11, cz - .3], size: [.9, .9], cols: 3, values: Array(9).fill(1), thickness: .03, gap: .5,
        tint: k => face[d].includes(k) ? dark : rest}, 'A roll of the dice: nature’s move.')
      note({id: 'kDice1', at: [cx, top, cz + 1.75], text: 'backgammon', kind: 'axis', priority: 3})
    }
    {// Partial information, no chance: pieces whose faces the opponent cannot see.
      const [cx, cz] = q(2)
      for (const k of [0, 1, 2]) {
        const px = cx + (k - 1) * 1.15, pz = cz - .5 + (k === 1 ? -.35 : 0)
        icon('kPiece' + k + '2', 'Hidden piece', {at: [px, top + .6, pz], size: [.85, 1.2], plane: 'xy', thickness: .42},
          'Stratego pieces face their owner, so the opponent sees only blank backs. Simultaneous moves hide information the same way.')
        note({id: 'kPiece' + k + '2', at: [px, top + .6, pz + .25], text: '?', kind: 'glyph', priority: 2})
      }
      note({id: 'kPiece12', at: [cx, top, cz + 1.75], text: 'Stratego', kind: 'axis', priority: 3})
    }
    {// Partial information, chance: a dealt hand of cards.
      const [cx, cz] = q(3)
      ;[0, 1, 2].forEach(k => {
        const px = cx + (k - 1) * .95, pz = cz - .3 + (1 - k) * .35
        icon('kCard' + k + '3', 'Card', {at: [px, top + .75, pz], size: [1.05, 1.5], plane: 'xy', thickness: .05},
          'Cards are dealt at random (chance) and each player sees only their own hand (partial information).')
        if (k === 0) note({id: 'kCard03', at: [px, top + .75, pz + .1], text: 'K♠', kind: 'glyph', priority: 2})
      })
      note({id: 'kCard13', at: [cx, top, cz + 1.75], text: 'poker', kind: 'axis', priority: 3})
    }
    group(groups, 'games', ...groups.kinds)
  }

  // ------------------------------------------------------------ Zone 2 · strategies: the sharing game and a decision network
  {
    const [x, , z] = ZONE.strategies
    const plan = [0, 1, 2].map(i => !!(s.plan >> i & 1))
    const g = sharing(plan, !!s.bribe)
    share = g
    add('strategies', one('sA', 'Andy chooses', [x, 11.5, z], [1.5, 1.5], 1.5, rest, () => ({name: 'Andy', value: g.offers[g.choice],
      how: 'Andy compares his own payoff at the three Barb nodes: ' + g.node.map((u, i) => g.offers[i] + ' ' + fmt(u[0])).join(', ') + '. He keeps the first strict best, as GameTreeSearch does.',
      inputs: [0, 1, 2].map(i => R('sB' + i))}), {source: 'AIFCA Ex. 14.2–14.3, 14.6'}))
    note({id: 'sA', at: [x, 13.1, z], text: 'Andy · (' + g.value.map(fmt).join(', ') + ')', kind: 'value', overview: true, priority: 6})
    for (let i = 0; i < 3; i++) {
      const bx = x + (i - 1) * 5.6
      const id = 'sB' + i
      add('strategies', one(id, 'Barb replies to ' + g.offers[i], [bx, 7.2, z], [1.35, 1.35], 1.35, rest, () => ({name: 'Barb after ' + g.offers[i], value: plan[i] ? 'yes' : 'no',
        how: 'Her plan says ' + (plan[i] ? 'accept' : 'reject') + ', giving (' + g.node[i].map(fmt).join(', ') + '). Accepting pays her ' + fmt(g.accept[i][1]) + ', rejecting 0.' + (g.accept[i][1] === 0 ? ' She is indifferent.' : ''),
        inputs: [R('sL' + i, 0), R('sL' + i, 1)]}), {shape: 'sphere', source: 'AIFCA Ex. 14.2'}))
      paths.push({id: 'sE' + i, from: R(id), to: R('sA'), color: i === g.choice ? forest : edgeInk, strength: i === g.choice ? 1 : .55, flow: i === g.choice})
      note({id: 'sA', at: [x + (i - 1) * 3.3, 9.7, z], text: g.offers[i], kind: 'axis', priority: 4})
      note({id, at: [bx, 5.7, z], text: plan[i] ? 'yes ✓' : 'no', kind: 'tag', priority: 4, color: plan[i] ? forest : undefined})
      for (const [k, yes] of [[0, true], [1, false]] as const) {
        const u = yes ? g.accept[i] : [0, 0]
        const lid = 'sL' + i + (k ? 'n' : '')
        const lx = bx + (k ? 1.7 : -1.7)
        add('strategies', {id: lid, label: (yes ? 'Accept ' : 'Reject ') + g.offers[i], at: [lx, 1.4, z], size: [1.8, .8], cols: 2, values: [1, 1], quantity: 'custom', color: forest,
          tint: j => j ? slate : forest, height: j => .15 + u[j] * 1.5, gap: .18, source: 'AIFCA Fig. 14.2',
          detail: j => ({name: (j ? 'Barb' : 'Andy') + ' if ' + (yes ? 'accepted' : 'rejected'), value: fmt(u[j]), how: 'Leaf utility for ' + (j ? 'Barb' : 'Andy') + '. Bar height is the payoff.'})})
        paths.push({id: 'sF' + i + k, from: R(lid), to: R(id), color: yes === plan[i] ? forest : edgeInk, strength: yes === plan[i] ? .9 : .4, flow: false})
        note({id: lid, at: [lx, .4, z + 1.2], text: '(' + u.map(fmt).join(', ') + ')', kind: 'value', priority: 3})
      }
    }
    note({id: 'sA', at: [x, 15.2, z], kind: 'tag', priority: 5, color: g.perfect ? forest : VERMILION,
      text: (g.nash ? 'Nash' : 'Not Nash') + ' · ' + (g.perfect ? 'subgame perfect' : 'not subgame perfect') + ' · Barb has 2³ = 8 plans, 24 profiles'})
    // Multiagent decision network for the fire alarm, AIFCA Ex. 14.5.
    const dz = z + 6.6, x0 = x
    const madn: [string, string, XYZ, 'sphere' | 'box' | 'slab'][] = [
      ['mFire', 'Fire', [x0, 2.6, dz], 'sphere'], ['mA1', 'Alarm₁', [x0 - 5, 2.6, dz + 1.5], 'sphere'], ['mA2', 'Alarm₂', [x0 + 5, 2.6, dz + 1.5], 'sphere'],
      ['mC1', 'Call₁', [x0 - 5, 2.6, dz + 5], 'box'], ['mC2', 'Call₂', [x0 + 5, 2.6, dz + 5], 'box'], ['mW', 'Call works', [x0, 2.6, dz + 6.5], 'sphere'],
      ['mD', 'Fire dept comes', [x0, 2.6, dz + 9.5], 'sphere'], ['mU1', 'U₁', [x0 - 6.5, 2.6, dz + 9], 'slab'], ['mU2', 'U₂', [x0 + 6.5, 2.6, dz + 9], 'slab']]
    for (const [id, label, at, kind] of madn) {
      add('madn', one(id, label, at, kind === 'slab' ? [1.6, 1] : [1.1, 1.1], kind === 'slab' ? .4 : 1.1, rest, () => ({name: label,
        value: kind === 'box' ? 'decision' : kind === 'slab' ? 'utility' : 'chance',
        how: kind === 'box' ? 'Each agent sees only its own alarm, the parent of its call.' : kind === 'slab' ? 'Each agent has its own utility node: fire, whether the department comes and its own call.' : 'A random variable.'}),
      {shape: kind === 'sphere' ? 'sphere' : 'box', plane: 'xz', source: 'AIFCA §14.2.3 · Ex. 14.5'}))
      note({id, at: [at[0], at[1] + .6, at[2] - 1.25], text: label, kind: 'axis', priority: 2})
    }
    for (const [a, b] of [['mFire', 'mA1'], ['mFire', 'mA2'], ['mA1', 'mC1'], ['mA2', 'mC2'], ['mC1', 'mW'], ['mC2', 'mW'], ['mW', 'mD'], ['mFire', 'mU1'], ['mFire', 'mU2'], ['mD', 'mU1'], ['mD', 'mU2'], ['mC1', 'mU1'], ['mC2', 'mU2']]) {
      paths.push({id: 'mE' + a + b, from: R(a), to: R(b), color: edgeInk, strength: .7, flow: false})
      const pa = madn.find(m => m[0] === a)![2], pb = madn.find(m => m[0] === b)![2]
      arrows.push({from: pa, to: pb, id: a})
    }
    group(groups, 'strategies', ...groups.madn ?? [])
  }

  // ------------------------------------------------------------ Zone 3 · the game tree (landmark) and the α–β window
  const {t, base, preset} = currentTree(s)
  const v = minimax(t)
  const [w0, w1] = windowOf(s)
  const tr: Trace = s.mode === 1 ? {events: [], value: v[0], visited: [], pruned: [], calls: 0} : alphabeta(t, w0, w1)
  const total = tr.events.length
  const step = Math.max(0, Math.min(s.step, total))
  const snap = snapshot(t, tr, step)
  const order = displayLeaves(t)
  const pv = new Set(principal(t, v))
  const done = step === total
  // Minimax-only mode reveals values level by level from the leaves up: s.step counts levels.
  const levels = t.depth + 1, shown = Math.min(s.step, levels)
  const minimaxShown = (id: number) => s.mode === 1 && t.depth - t.nodes[id].depth < shown
  const tree = (() => {
    const [cx, , cz] = ZONE.tree
    const n = order.length
    const W = Math.min(44, Math.max(14, (n - 1) * 3.2)), gapX = n > 1 ? W / (n - 1) : 0
    const top = 28, bottom = 2.6, dy = t.depth ? (top - bottom) / t.depth : 0
    const size = Math.max(.62, Math.min(1.9, (gapX || 2) * .58, dy * .42))
    const pos: XYZ[] = new Array(t.nodes.length)
    const place = (id: number): number => {
      const nd = t.nodes[id]
      let x: number
      if (nd.leaf) x = cx - W / 2 + order.indexOf(id) * gapX
      else {const xs = nd.kids.map(place); x = (xs[0] + xs[xs.length - 1]) / 2}
      pos[id] = [x, top - nd.depth * dy, cz]
      return x
    }
    place(0)
    return {pos, size, W, top, bottom}
  })()
  for (const nd of t.nodes) {
    const st = snap.st[nd.id], id = 'n' + nd.id
    const pruned = s.mode === 0 && (st.status === 'pruned' || done && nd.leaf && tr.pruned.includes(nd.id))
    const tint = pruned ? grey : rest
    const role = nd.leaf ? 'Leaf ' + nd.name : (nd.max ? 'MAX ' : 'MIN ') + nd.name
    add('tree', one(id, role, tree.pos[nd.id], [tree.size, tree.size], tree.size, tint, () => {
      const kids = nd.kids.map(k => t.nodes[k])
      const how = nd.leaf ? (nd.hole ? 'A leaf the book leaves blank. Alpha–beta never needs it.' : 'Result of the game here, from MAX’s point of view.')
        : (nd.max ? 'MAX takes the largest child: max(' : 'MIN takes the smallest child: min(') + kids.map(k => fmt(v[k.id])).join(', ') + ') = ' + fmt(v[nd.id]) + '.'
      const ab = s.mode === 0 && st.status !== 'unseen' ? ' Alpha–beta so far: ' + (st.status === 'pruned' ? 'pruned, never visited.' : st.status === 'open' ? 'open, running value ' + fmt(st.value) + ', α ' + fmt(st.alpha) + ', β ' + fmt(st.beta) + '.' : 'returned ' + (st.bound === 'lower' ? '≥ ' : st.bound === 'upper' ? '≤ ' : '') + fmt(st.value) + (st.bound === 'exact' ? ' (exact).' : ' (a bound).')) : ''
      return {name: role + (nd.leaf ? '' : ' · depth ' + nd.depth), value: fmt(v[nd.id]), how: how + ab, inputs: nd.kids.map(k => R('n' + k))}
    }, {shape: nd.max || nd.leaf ? 'box' : 'sphere', source: preset.source, priority: nd.depth === 0 ? 3 : 1}))
    // The number on the node: leaves always, internal nodes once the search has produced them.
    let text = '', faint = false, strike = false
    if (nd.leaf) {text = nd.hole ? '?' : fmt(nd.value); faint = s.mode === 0 ? st.status === 'unseen' || pruned : !minimaxShown(nd.id); strike = pruned}
    else if (s.mode === 1) text = minimaxShown(nd.id) ? fmt(v[nd.id]) : ''
    else if (st.status === 'done') text = (st.bound === 'lower' ? '≥' : st.bound === 'upper' ? '≤' : '') + fmt(st.value)
    else if (st.status === 'open' && Number.isFinite(st.value)) {text = fmt(st.value); faint = true}
    if (text) note({id, at: [tree.pos[nd.id][0], tree.pos[nd.id][1], tree.pos[nd.id][2] + tree.size * .5], text, kind: 'value', overview: true, priority: nd.leaf ? 6 : 8, faint, strike})
    if (!nd.leaf) note({id, at: [tree.pos[nd.id][0], tree.pos[nd.id][1] + tree.size * .9, tree.pos[nd.id][2]], text: nd.name, kind: 'axis', priority: 2})
    else note({id, at: [tree.pos[nd.id][0], tree.pos[nd.id][1] - tree.size * .95, tree.pos[nd.id][2]], text: nd.name, kind: 'axis', priority: 1})
    if (nd.parent >= 0) {
      const pst = snap.st[nd.parent]
      const cut = s.mode === 0 && pruned && pst.status !== 'pruned'
      const onPV = done && pv.has(nd.id) && pv.has(nd.parent) || s.mode === 1 && shown === levels && pv.has(nd.id)
      paths.push({id: 'e' + nd.id, from: R(id), to: R('n' + nd.parent), color: cut ? VERMILION : onPV ? forest : edgeInk,
        strength: cut ? .9 : onPV ? 1 : pruned ? .25 : .62, flow: onPV, label: 'Move to ' + nd.name,
        detail: () => ({name: t.nodes[nd.parent].name + ' → ' + nd.name, value: cut ? 'pruned' : fmt(v[nd.id]),
          how: cut ? 'Alpha–beta cut this branch: its parent already proved it will not be chosen.' : 'A move. Values travel up this edge from ' + nd.name + ' to ' + t.nodes[nd.parent].name + '.'})})
    }
  }
  // The window rail: one cell per distinct leaf value, plus −∞ and +∞ at the ends.
  const ticks = [INF, ...[...new Set(t.nodes.filter(n => n.leaf && !n.hole).map(n => n.value))].sort((a, b) => b - a), -INF]
  const ev = snap.last
  const alpha = ev ? (ev.kind === 'return' || ev.kind === 'leaf' ? snap.st[ev.node].alphaIn : ev.alpha) : w0
  const beta = ev ? (ev.kind === 'return' || ev.kind === 'leaf' ? snap.st[ev.node].betaIn : ev.beta) : w1
  const railX = ZONE.tree[0] + Math.max(tree.W / 2 + 3.4, 9), railH = tree.top - tree.bottom + 1
  const inside = (x: number) => alpha < x && x < beta
  if (s.mode === 0) {
    add('tree', {id: 'rail', label: 'α–β window', at: [railX, (tree.top + tree.bottom) / 2, ZONE.tree[2]], size: [1.5, railH], cols: 1, plane: 'xy',
      values: ticks.map(() => 1), thickness: .9, gap: .1, quantity: 'custom', color: forest, tint: i => inside(ticks[i]) ? rest : closed, source: 'Slides 26, 29',
      detail: i => ({name: 'Value ' + fmt(ticks[i]), value: inside(ticks[i]) ? 'inside the window' : 'outside',
        how: 'Current window (α, β) = (' + fmt(alpha) + ', ' + fmt(beta) + '). A value strictly inside could still change the decision above. At or beyond a bound, the node above has a better alternative already.'})})
  }
  const railY = (x: number) => {
    const i = ticks.indexOf(x)
    const cell = railH / ticks.length
    return (tree.top + tree.bottom) / 2 + railH / 2 - (i + .5) * cell
  }
  const railRange = (x: number) => {
    // y of a value between ticks (for α/β markers): the boundary below the tick of that value.
    if (x === INF) return railY(INF) + railH / ticks.length / 2
    if (x === -INF) return railY(-INF) - railH / ticks.length / 2
    const i = ticks.findIndex(k => k <= x)
    return i < 0 ? railY(-INF) : railY(ticks[i])
  }

  // ------------------------------------------------------------ Zone 4 · search cost
  {
    const [x, , z] = ZONE.cost
    const key = s.b + ',' + s.d
    let u = uniformCache.get(key)
    if (!u) {u = uniformCosts(s.b, s.d); uniformCache.set(key, u)}
    const U = [u.all, u.shuffle, u.best, u.worst]
    const uNames = ['Minimax, every leaf', 'Alpha–beta, shuffled (mean of 30)', 'Alpha–beta, best first', 'Alpha–beta, worst first']
    const hk = .95
    add('cost', {id: 'costU', label: 'Uniform tree · b ' + s.b + ', d ' + s.d, at: [x - 14, 0, z], size: [8, 1.6], cols: 4, values: U.map(() => 1), height: i => .12 + log(U[i]) * hk,
      quantity: 'custom', color: forest, tint: () => forest, gap: .2, source: 'Slides 19, 27–28 · live',
      detail: i => ({name: uNames[i], value: (+U[i].toFixed(1)).toLocaleString() + ' leaves',
        how: 'A random tree with branching ' + s.b + ' and depth ' + s.d + '. b^d = ' + u.all.toLocaleString() + ', b^(3d/4) ≈ ' + Math.round(u.threeQuarter).toLocaleString() + ', b^(d/2) ≈ ' + (+u.half.toFixed(1)).toLocaleString() + '. Perfect ordering examines exactly b^⌈d/2⌉ + b^⌊d/2⌋ − 1 = ' + u.perfect + '. Bar height is log₁₀ of the count.'})})
    U.forEach((c, i) => note({id: 'costU', at: [x - 14 + (i - 1.5) * 2, .3 + log(c) * hk + .55, z], text: (+c.toFixed(0)).toLocaleString(), kind: 'value', priority: 5}))
    note({id: 'costU', at: [x - 14, 0, z + 3], text: 'Uniform tree · b ' + s.b + ' · d ' + s.d, kind: 'tag', priority: 4})
    ;['all', 'random', 'best', 'worst'].forEach((t, i) => note({id: 'costU', at: [x - 14 + (i - 1.5) * 2, 0, z + 1.3], text: t, kind: 'axis', priority: 3}))
    const T = ttt(), tk = ['minimax', 'ab', 'best', 'first'] as const
    const tNames = ['Minimax, whole game', 'Alpha–beta, square order', 'Alpha–beta, hindsight order', 'MAX always takes its first square']
    add('cost', {id: 'costT', label: 'Tic-tac-toe from the empty board', at: [x - 4, 0, z], size: [8, 1.6], cols: 4, values: tk.map(() => 1), height: i => .12 + log(T[tk[i]].calls) * hk,
      quantity: 'custom', color: forest, tint: i => i === 3 ? slate : forest, gap: .2, source: 'Slides 19, 24 · live search',
      detail: i => ({name: tNames[i], value: T[tk[i]].calls.toLocaleString() + ' positions', how: T[tk[i]].leaves.toLocaleString() + ' of them end the search (terminal). Root value ' + fmt(T[tk[i]].value) + (i === 3 ? '. Cheap, but O can now force a win: the guarantee drops from 0 to −1.' : '. Every full search agrees the game is a draw.')})})
    tk.forEach((k, i) => note({id: 'costT', at: [x - 4 + (i - 1.5) * 2, .3 + log(T[k].calls) * hk + .55, z], text: T[k].calls.toLocaleString(), kind: 'value', priority: 5}))
    note({id: 'costT', at: [x - 4, 0, z + 3], text: 'Tic-tac-toe, whole game', kind: 'tag', priority: 4})
    ;['minimax', 'α–β', 'best', 'first'].forEach((t, i) => note({id: 'costT', at: [x - 4 + (i - 1.5) * 2, 0, z + 1.3], text: t, kind: 'axis', priority: 3}))
    const Dp = deepening()
    add('cost', {id: 'costD', label: 'Iterative deepening', at: [x + 9.2, 0, z], size: [14.4, 1.6], cols: 9, values: Dp.map(() => 1), height: i => .12 + log(Dp[i].calls) * hk,
      quantity: 'custom', color: forest, tint: i => i + 1 === s.depth ? ink : forest, gap: .22, source: 'Slide 22 · live search',
      detail: i => ({name: 'Depth limit ' + (i + 1), value: Dp[i].calls.toLocaleString() + ' positions', how: 'Best first square ' + (Dp[i].best + 1) + ', estimated value ' + fmt(+Dp[i].value.toFixed(3)) + '. Iterative deepening runs depth 1, 2, 3 … and keeps the answer of the last finished depth.'})})
    Dp.forEach((r, i) => {
      note({id: 'costD', at: [x + 9.2 + (i - 4) * 1.6, .3 + log(r.calls) * hk + .5, z], text: r.calls >= 1000 ? Math.round(r.calls / 1000) + 'k' : String(r.calls), kind: 'value', priority: 4})
      note({id: 'costD', at: [x + 9.2 + (i - 4) * 1.6, 0, z + 1.3], text: 'd' + (i + 1), kind: 'axis', priority: 3})
    })
    note({id: 'costD', at: [x + 9.2, 0, z + 3], text: 'Iterative deepening · positions per depth', kind: 'tag', priority: 4})
  }

  // ------------------------------------------------------------ Zone 5 · simultaneous moves: matrix, information set and surface
  const g = gameOf(s), A = analyze(g)
  const m = g.rows.length, n = g.cols.length
  const [mx, , mz] = ZONE.matrix
  const cell = 4
  const all = g.u.flat(2), lo = Math.min(0, ...all), hi = Math.max(...all), span = hi - lo || 1
  const removed = (pl: 0 | 1, i: number) => A.steps.find(d => d.player === pl && d.index === i)
  const nePure = new Set(A.pure.map(([i, j]) => i * n + j))
  const barH = (k: number) => .14 + (g.u[Math.floor(k / (2 * n))][Math.floor(k % (2 * n) / 2)][k % 2] - lo) / span * 1.8
  {
    const tile = (i: number, j: number) => removed(0, i) || removed(1, j) ? grey : rest
    add('matrix', {id: 'mxBase', label: 'Payoff matrix', at: [mx, .15, mz], size: [n * cell, m * cell], cols: n, values: Array(m * n).fill(1), thickness: .3, gap: .05,
      quantity: 'custom', color: forest, tint: k => tile(Math.floor(k / n), k % n), source: g.source,
      detail: k => {
        const i = Math.floor(k / n), j = k % n, [a, b] = g.u[i][j]
        return {name: g.rows[i] + ' / ' + g.cols[j], value: '(' + fmt(a) + ', ' + fmt(b) + ')',
          how: g.players[0] + ' gets ' + fmt(a) + ', ' + g.players[1] + ' gets ' + fmt(b) + '. ' + (A.rowBest[i][j] ? g.rows[i] + ' is a best reply to ' + g.cols[j] + '. ' : '') + (A.colBest[i][j] ? g.cols[j] + ' is a best reply to ' + g.rows[i] + '. ' : '') + (nePure.has(k) ? 'Both: a pure Nash equilibrium.' : ''),
          inputs: [R('mxBars', i * 2 * n + 2 * j), R('mxBars', i * 2 * n + 2 * j + 1)]}
      }})
    add('matrix', {id: 'mxBars', label: 'Payoffs', at: [mx, .3, mz], size: [n * cell, m * cell], cols: 2 * n, values: g.u.flat(2).map(() => 1), quantity: 'custom', color: forest,
      tint: k => k % 2 ? slate : forest, height: k => barH(k), gap: .5, source: g.source,
      detail: k => {
        const i = Math.floor(k / (2 * n)), j = Math.floor(k % (2 * n) / 2), p = k % 2
        return {name: g.players[p] + ' · ' + g.rows[i] + ' / ' + g.cols[j], value: fmt(g.u[i][j][p]),
          how: 'Bar height is the payoff measured up from ' + fmt(lo) + ', the floor of this table. Green is the row player, grey the column player.'}
      }})
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) for (const p of [0, 1]) {
      const k = i * 2 * n + 2 * j + p
      const at: XYZ = [mx - n * cell / 2 + (2 * j + p + .5) * cell / 2, .3 + barH(k) + .5, mz + (i - (m - 1) / 2) * cell]
      note({id: 'mxBars', at, text: fmt(+g.u[i][j][p].toFixed(3)), kind: 'value', priority: nePure.has(i * n + j) ? 8 : 6,
        strike: !!(removed(0, i) || removed(1, j)), color: p ? slate : undefined})
    }
    g.rows.forEach((r, i) => note({id: 'mxBase', at: [mx - n * cell / 2 - .5, .3, mz + (i - (m - 1) / 2) * cell], text: r, kind: 'axis', priority: 5, strike: !!removed(0, i), dy: 0}))
    g.cols.forEach((c, j) => note({id: 'mxBase', at: [mx + (j - (n - 1) / 2) * cell, .3, mz - m * cell / 2 - .6], text: c, kind: 'axis', priority: 5, strike: !!removed(1, j)}))
    note({id: 'mxBase', at: [mx - n * cell / 2 - 1.6, .3, mz - m * cell / 2 - .6], text: g.players[0] + ' ↓ · ' + g.players[1] + ' →', kind: 'axis', priority: 4})
    // Row player's margins: row minima give maximin, column maxima give minimax (slides 12–14).
    A.rowMin.forEach((x, i) => note({id: 'mxBase', at: [mx + n * cell / 2 + 1.1, .3, mz + (i - (m - 1) / 2) * cell], text: 'min ' + fmt(x) + (x === A.maximin ? ' ◂' : ''), kind: 'axis', priority: 3}))
    A.colMax.forEach((x, j) => note({id: 'mxBase', at: [mx + (j - (n - 1) / 2) * cell, .3, mz + m * cell / 2 + .9], text: 'max ' + fmt(x) + (x === A.minimax ? ' ▴' : ''), kind: 'axis', priority: 3}))
    const eqText = A.equilibria.map(e => e.pure ? g.rows[e.p.indexOf(1)] + ' / ' + g.cols[e.q.indexOf(1)] : 'mixed ' + e.p.map(frac).join(':') + ' vs ' + e.q.map(frac).join(':')).join(' · ')
    note({id: 'mxBase', at: [mx, .3, mz - m * cell / 2 - 1.8], text: 'Nash: ' + (eqText || 'none found'), kind: 'tag', priority: 7})
    note({id: 'mxBase', at: [mx, .3, mz - m * cell / 2 - 3.0], text: 'maximin ' + fmt(A.maximin) + ' ≤ minimax ' + fmt(A.minimax) + (A.zeroSum ? ' · zero-sum' : ' · general-sum'), kind: 'axis', priority: 6})
  }
  // The same game as a tree: the column player's nodes form one information set.
  {
    const fz = mz - m * cell / 2 - 4.9, top = 10.5, mid = 7.2, leafY = 3.9
    const wide = Math.min(16, m * n * 1.6)
    add('matrix', one('fR', g.players[0] + ' moves', [mx, top, fz], [1.3, 1.3], 1.3, rest, () => ({name: g.players[0], value: g.rows.join(' / '),
      how: 'The row player moves first in the drawing, but the column player cannot see the move: the loop is an information set.'}), {source: 'AIFCA §14.2.2 · Fig. 14.3'}))
    for (let i = 0; i < m; i++) {
      const cx = mx + (i - (m - 1) / 2) * wide / m
      add('matrix', one('fC' + i, g.players[1] + ' after ' + g.rows[i], [cx, mid, fz], [1.15, 1.15], 1.15, rest, () => ({name: g.players[1] + ' (cannot tell)', value: g.cols.join(' / '),
        how: 'All ' + m + ' nodes are in one information set. A strategy picks one action, or one distribution, for the whole set.'}), {shape: 'sphere', source: 'AIFCA Fig. 14.3'}))
      paths.push({id: 'fE' + i, from: R('fC' + i), to: R('fR'), color: edgeInk, strength: .7, flow: false})
      note({id: 'fR', at: [(mx + cx) / 2 - .4, (top + mid) / 2 + .2, fz], text: g.rows[i], kind: 'axis', priority: 2})
    }
    add('matrix', {id: 'fL', label: 'Outcomes', at: [mx, leafY, fz], size: [wide, .9], cols: m * n, values: Array(m * n).fill(1), plane: 'xy', thickness: .5, gap: .25,
      quantity: 'custom', color: forest, tint: () => rest, source: 'AIFCA Fig. 14.3',
      detail: k => ({name: g.rows[Math.floor(k / n)] + ' then ' + g.cols[k % n], value: '(' + g.u[Math.floor(k / n)][k % n].map(fmt).join(', ') + ')', how: 'The same outcome as the matrix cell.', inputs: [R('mxBase', k)]})})
    for (let k = 0; k < m * n; k++) {
      const lx = mx - wide / 2 + (k + .5) * wide / (m * n)
      paths.push({id: 'fF' + k, from: R('fL', k), to: R('fC' + Math.floor(k / n)), color: edgeInk, strength: .45, flow: false})
      if (m * n <= 9) note({id: 'fL', at: [lx, leafY - .9, fz], text: fmt(g.u[Math.floor(k / n)][k % n][0]), kind: 'axis', priority: 1})
    }
    group(groups, 'fold', 'fR', 'fL', ...Array.from({length: m}, (_, i) => 'fC' + i))
  }
  // Expected payoff surface for 2 × 2 games: rows of the grid are P(row player's second action).
  const surf = {on: m === 2 && n === 2, N: 21, at: [mx - 12.5, 0, mz] as XYZ, size: 9, lo: 0, hi: 1, H: 4.2, ne: undefined as undefined | {p: number, q: number, u: number}}
  if (surf.on) {
    const N = surf.N, E: number[] = []
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) E.push(expected(g, [1 - r / (N - 1), r / (N - 1)], [1 - c / (N - 1), c / (N - 1)])[0])
    surf.lo = Math.min(...E); surf.hi = Math.max(...E)
    const mixed = A.equilibria.find(e => !e.pure) ?? A.equilibria[0]
    const ref = mixed ? mixed.u[0] : (surf.lo + surf.hi) / 2
    if (mixed) surf.ne = {p: mixed.p[1], q: mixed.q[1], u: mixed.u[0]}
    const peak = Math.max(surf.hi - ref, ref - surf.lo) || 1
    add('surface', {id: 'surf', label: 'Expected payoff · ' + g.players[0], at: surf.at, size: [surf.size, surf.size], cols: N, values: E.map(() => 1), gap: .06,
      height: k => .1 + (E[k] - surf.lo) / ((surf.hi - surf.lo) || 1) * surf.H, quantity: 'custom', color: forest, tint: k => signedColor((E[k] - ref) / peak, 1), source: g.source + ' · Fig. 14.9',
      detail: k => {
        const r = Math.floor(k / N) / (N - 1), c = k % N / (N - 1)
        return {name: 'P(' + g.rows[1] + ') ' + r.toFixed(2) + ' · P(' + g.cols[1] + ') ' + c.toFixed(2), value: fmt(+E[k].toFixed(4)),
          how: g.players[0] + '’s expected payoff when both mix independently. Colour is the payoff minus ' + fmt(+ref.toFixed(4)) + (mixed ? ', the equilibrium value: red above, blue below.' : '.')}
      }})
    const S2 = surf.size / 2
    note({id: 'surf', at: [surf.at[0], 0, surf.at[2] + S2 + 1], text: 'P(' + g.cols[1] + ') → 1', kind: 'axis', priority: 4})
    note({id: 'surf', at: [surf.at[0] - S2 - 1.2, 0, surf.at[2]], text: 'P(' + g.rows[1] + ') ↓', kind: 'axis', priority: 4})
    if (surf.ne) note({id: 'surf', at: [surf.at[0] - S2 + surf.ne.q * surf.size, .1 + (surf.ne.u - surf.lo) / ((surf.hi - surf.lo) || 1) * surf.H + 1.3, surf.at[2] - S2 + surf.ne.p * surf.size],
      text: 'Nash ' + frac(surf.ne.p) + ', ' + frac(surf.ne.q) + ' · ' + fmt(+surf.ne.u.toFixed(4)), kind: 'tag', priority: 7})
  }

  // ------------------------------------------------------------ Zone 6 · many agents
  {
    const [x, , z] = ZONE.agents
    const people = ['Alice', 'Bob', 'Cory'], days = ['Mon', 'Tue', 'Wed']
    const TRUE = S.vcg.true as number[][]
    const declared = TRUE.map((r, i) => r.map((u, j) => i === 0 && j === 1 ? s.lie : u))
    const V = vcg(declared)
    const pay = s.pay ? V.pay : [0, 0, 0]
    const net = TRUE.map((r, i) => r[V.day] - pay[i])
    const vx = x - 5, vz = z - 2
    add('agents', {id: 'vcgU', label: 'Declared values', at: [vx, 0, vz], size: [7.2, 6], cols: 3, values: declared.flat().map(() => 1), quantity: 'custom', color: forest,
      tint: k => k % 3 === V.day ? forest : slate, height: k => .12 + declared[Math.floor(k / 3)][k % 3] * .22, gap: .55, source: 'AIFCA Ex. 14.18–14.19',
      detail: k => ({name: people[Math.floor(k / 3)] + ' · ' + days[k % 3], value: String(declared[Math.floor(k / 3)][k % 3]),
        how: (k === 1 && s.lie !== 8 ? 'Declared ' + s.lie + '; her true value is 8. ' : '') + 'The mechanism adds declared values per day and picks the largest sum.'})})
    add('agents', {id: 'vcgS', label: 'Sum per day', at: [vx, 0, vz + 4.6], size: [7.2, 1.6], cols: 3, values: V.sums.map(() => 1), quantity: 'custom', color: forest,
      tint: j => j === V.day ? forest : slate, height: j => .12 + V.sums[j] * .1, gap: .55, source: 'AIFCA Ex. 14.18',
      detail: j => ({name: days[j] + ' total', value: String(V.sums[j]), how: 'Sum of declared values. ' + (j === V.day ? 'The largest: the meeting is on ' + days[j] + '.' : ''), inputs: [0, 1, 2].map(i => R('vcgU', i * 3 + j))})})
    for (let i = 0; i < 3; i++) {
      note({id: 'vcgU', at: [vx - 4.6, 0, vz + (i - 1) * 2], text: people[i] + (s.pay ? ' pays ' + pay[i] : '') + ' · net ' + net[i], kind: 'axis', priority: 5, color: i === 0 && s.lie !== 8 ? ink : undefined})
      for (let j = 0; j < 3; j++) note({id: 'vcgU', at: [vx + (j - 1) * 2.4, .4 + declared[i][j] * .22, vz + (i - 1) * 2], text: String(declared[i][j]), kind: 'value', priority: 4})
    }
    days.forEach((d, j) => {
      note({id: 'vcgS', at: [vx + (j - 1) * 2.4, .4 + V.sums[j] * .1, vz + 4.6], text: d + ' ' + V.sums[j], kind: 'value', priority: 5, color: j === V.day ? ink : undefined})
    })
    note({id: 'vcgU', at: [vx, 0, vz - 4.2], text: (s.pay ? 'VCG · ' : 'No payments · ') + 'meeting on ' + days[V.day] + (s.lie !== 8 ? ' · Alice declares Tue = ' + s.lie : ''), kind: 'tag', priority: 6})
    // Condorcet cycle, Example 14.17.
    const cx = x + 6.5, cz = z - 4.5
    const spots: [string, XYZ][] = [['X', [cx, 1, cz - 2.6]], ['Y', [cx + 3, 1, cz + 2.2]], ['Z', [cx - 3, 1, cz + 2.2]]]
    for (const [k, at] of spots) {
      add('agents', one('cd' + k, 'Destination ' + k, at, [1.6, 1.6], 1.6, rest, () => ({name: 'Destination ' + k, value: 'beats ' + ({X: 'Y', Y: 'Z', Z: 'X'} as Record<string, string>)[k] + ' 2 to 1',
        how: 'Alice X ≻ Y ≻ Z, Bob Y ≻ Z ≻ X, Cory Z ≻ X ≻ Y. Pairwise majorities form a cycle, so the group preference is not transitive.'}), {plane: 'xz', source: 'AIFCA Ex. 14.17'}))
      note({id: 'cd' + k, at: [at[0], 2.2, at[2]], text: k, kind: 'glyph', priority: 5})
    }
    for (const [a, b] of [['X', 'Y'], ['Y', 'Z'], ['Z', 'X']]) {
      const pa = spots.find(p => p[0] === a)![1], pb = spots.find(p => p[0] === b)![1]
      paths.push({id: 'cdE' + a, from: R('cd' + a), to: R('cd' + b), color: forest, strength: .9, flow: true})
      arrows.push({from: pa, to: pb, id: 'cd' + a, label: '2–1'})
    }
    note({id: 'cdX', at: [cx, 0, cz + 4.6], text: 'Majority: X ≻ Y ≻ Z ≻ X', kind: 'tag', priority: 5})
    // Tragedy of the commons, Example 14.22.
    const ox = x + 6.5, oz = z + 4.5
    const C = commons(s.drivers, s.tax ? 99 : 0)
    add('agents', {id: 'commons', label: '100 people', at: [ox, .15, oz], size: [5, 5], cols: 10, values: Array(100).fill(1), thickness: .3, gap: .14, quantity: 'custom', color: forest,
      tint: k => k < s.drivers ? (night ? '#8C877C' : '#5E594F') : rest, source: 'AIFCA Ex. 14.22',
      detail: k => k < s.drivers ? {name: 'Driver', value: fmt(C.driver), how: '10 for driving, minus 1 for each of the ' + s.drivers + ' drivers' + (s.tax ? ', minus a tax of 99' : '') + '.'} : {name: 'Walker', value: fmt(C.walker), how: '1 for walking, minus 1 for each of the ' + s.drivers + ' drivers.'}})
    add('agents', {id: 'commonsB', label: 'Utility', at: [ox + 4.6, 0, oz], size: [1.4, 4.2], cols: 1, values: [1, 1, 1], quantity: 'custom', color: forest,
      tint: i => [forest, slate, night ? '#D9D4CA' : '#A9A397'][i], height: i => .1 + Math.max(0, [C.driver, C.walker, C.total / 100][i] + 100) / 110 * 3, gap: .25, source: 'AIFCA Ex. 14.22',
      detail: i => ({name: ['One more driver', 'One more walker', 'Average person'][i], value: fmt([C.driver, C.walker, C.total / 100][i]), how: 'Bar height measured from −100. A driver always gets 9 more than a walker unless a tax charges the 99 her car costs everyone else.'})})
    note({id: 'commons', at: [ox, 0, oz + 3.4], text: s.drivers + ' drive · each person ' + fmt(C.total / 100) + ' · total ' + C.total.toLocaleString(), kind: 'tag', priority: 5})
  }

  // ------------------------------------------------------------ levels, routes and zone labels
  // Level tags beside the tree: whose turn each row of nodes is.
  for (let d = 0; d <= t.depth; d++) {
    const nd = t.nodes.find(k => k.depth === d && !k.leaf)
    note({id: 'n0', at: [ZONE.tree[0] - tree.W / 2 - 2.4, tree.top - d * (tree.top - tree.bottom) / (t.depth || 1), ZONE.tree[2]],
      text: nd ? (nd.max ? 'MAX' : 'MIN') : 'leaves', kind: 'tag', overview: true, overviewOnly: true, priority: 7, color: nd?.max ? forest : undefined})
  }
  // Two routes in the family hue: a position grows the tree, and the tree folds into the matrix.
  {
    const z = ZONE.tree[2], top = tree.top, root = tree.pos[0], L = ZONE.tree[0] - tree.W / 2 - 6, Rx = railX + 5
    const bz = ZONE.games[2] + 1 - 4.6
    const arch = top + 3.4
    routes.push({pts: [[ZONE.games[0], .3, bz], [ZONE.games[0], .3, z + 6], [L, .3, z + 6], [L, .3, z], [L, arch, z], [root[0] - .5, arch, z], [root[0] - .5, top + tree.size * .7, z]],
      label: 'a position grows a tree', at: 4})
    const fz = mz - m * cell / 2 - 4.9, fTop = 10.5
    routes.push({pts: [[root[0] + .5, top + tree.size * .7, z], [root[0] + .5, arch, z], [Rx, arch, z], [Rx, fTop, z], [Rx, fTop, fz], [mx - 1.2, fTop, fz]],
      label: 'moves made at once fold it', at: 2})
  }
  const zones: Zone[] = [
    {id: 'zone-games', title: 'Games', at: [ZONE.games[0], .3, ZONE.games[2] + 7.4], step: 'Your move, and theirs'},
    {id: 'zone-strategies', title: 'Strategies', at: [ZONE.strategies[0], 18, ZONE.strategies[2]], step: 'A strategy answers every question'},
    {id: 'zone-tree', title: 'Game tree', at: [ZONE.tree[0], tree.top + 7, ZONE.tree[2]], step: 'Values climb from the leaves'},
    {id: 'zone-cost', title: 'Search cost', at: [ZONE.cost[0] - 4, 8.5, ZONE.cost[2]], step: 'b to the d'},
    {id: 'zone-matrix', title: 'Simultaneous moves', at: [ZONE.matrix[0], 14.5, mz - m * cell / 2 - 4.9], step: 'A table instead of a tree'},
    {id: 'zone-agents', title: 'Many agents', at: [ZONE.agents[0] + 2, .3, ZONE.agents[2] + 9.5], step: 'Voting can go in circles'},
  ]
  const matrixIds = groups.matrix
  group(groups, 'all', ...blocks.map(b => b.id))
  return {blocks, paths, notes, groups, arrows, routes, zones, t, base, preset, v, tr, snap, step, total, tree, ticks, alpha, beta, railX, railY, railRange,
    g, A, surf, matrixIds, pv, boardBest, share, describe: () => describe(t, snap.last), leafCount: (id: number) => leafCount(t, id), done}
}
export type Scene = ReturnType<typeof build>
