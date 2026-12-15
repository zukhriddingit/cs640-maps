// Pure computation for lecture 04. No DOM, no three.js: sim/check.ts runs this file under node
// and compares every result with sim/solve.py.

// ------------------------------------------------------------------ game trees
export type Raw = number | null | Raw[]
export type GNode = {
  id: number, parent: number, kids: number[], depth: number, max: boolean,
  leaf: boolean, value: number, hole: boolean, name: string, path: string
}
export type Tree = { nodes: GNode[], rootMax: boolean, depth: number, leafIds: number[] }

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
export const INF = Infinity

export function fromRaw(raw: Raw, rootMax = true): Tree {
  const nodes: GNode[] = []
  function add(r: Raw, parent: number, depth: number, max: boolean, path: string): number {
    const id = nodes.length
    const leaf = !Array.isArray(r)
    nodes.push({ id, parent, kids: [], depth, max, leaf, value: leaf ? (r === null ? NaN : r as number) : NaN, hole: r === null, name: '', path })
    if (Array.isArray(r)) nodes[id].kids = r.map((c, i) => add(c, id, depth + 1, !max, path + i))
    return id
  }
  add(raw, -1, 0, rootMax, '')
  // Internal nodes get letters breadth first, as in AIFCA Fig. 14.6. Leaves are L1…Ln in input order.
  const queue = [0]; let k = 0
  while (queue.length) {
    const n = nodes[queue.shift()!]
    if (!n.leaf) { n.name = k < 26 ? LETTERS[k] : 'n' + k; k++ }
    queue.push(...n.kids)
  }
  const leafIds = dfsLeaves(nodes, 0)
  leafIds.forEach((id, i) => nodes[id].name = 'L' + (i + 1))
  return { nodes, rootMax, depth: Math.max(...nodes.map(n => n.depth)), leafIds }
}

function dfsLeaves(nodes: GNode[], id: number): number[] {
  const n = nodes[id]
  return n.leaf ? [id] : n.kids.flatMap(k => dfsLeaves(nodes, k))
}
/** Leaves in the order they are drawn (the current child order). */
export function displayLeaves(t: Tree) { return dfsLeaves(t.nodes, 0) }

export function toRaw(t: Tree, id = 0): Raw {
  const n = t.nodes[id]
  return n.leaf ? (n.hole ? null : n.value) : n.kids.map(k => toRaw(t, k))
}
export function toText(t: Tree, id = 0): string {
  const n = t.nodes[id]
  if (n.leaf) return n.hole ? '?' : String(n.value)
  return '(' + n.kids.map(k => toText(t, k)).join(', ') + ')'
}

/** Bracket notation: ((3, 12, 8), (2, 4, 6), (14, 5, 2)). Square brackets also work; ? is an unknown leaf. */
export function parse(text: string): { raw?: Raw, error?: string } {
  const s = text.replace(/\[/g, '(').replace(/\]/g, ')').replace(/\s+/g, '')
  let i = 0, count = 0
  function tree(depth: number): Raw {
    if (depth > 7) throw Error('Trees deeper than 7 plies are not drawn')
    if (++count > 160) throw Error('Keep it under 160 nodes')
    if (s[i] === '(') {
      i++
      const kids: Raw[] = [tree(depth + 1)]
      while (s[i] === ',') { i++; kids.push(tree(depth + 1)) }
      if (s[i] !== ')') throw Error('Expected ) or , at character ' + (i + 1))
      i++
      if (kids.length > 9) throw Error('At most 9 children per node')
      return kids
    }
    if (s[i] === '?') { i++; return null }
    const m = s.slice(i).match(/^-?\d+(\.\d+)?/)
    if (!m) throw Error('Expected a number, ? or ( at character ' + (i + 1))
    i += m[0].length
    return Number(m[0])
  }
  try {
    if (!s) throw Error('Type a tree such as ((3,12,8),(2,4,6),(14,5,2))')
    const raw = tree(0)
    if (i !== s.length) throw Error('Unexpected text after the tree at character ' + (i + 1))
    if (!Array.isArray(raw)) throw Error('A tree needs at least one move')
    return { raw }
  } catch (e) { return { error: (e as Error).message } }
}

/** Exact minimax value of every node. NaN where an unknown leaf makes the value unknown. */
export function minimax(t: Tree): number[] {
  const v = new Array<number>(t.nodes.length)
  function go(id: number): number {
    const n = t.nodes[id]
    if (n.leaf) return v[id] = n.value
    const vals = n.kids.map(go)
    if (vals.some(Number.isNaN)) return v[id] = NaN
    return v[id] = n.max ? Math.max(...vals) : Math.min(...vals)
  }
  go(0)
  return v
}

/** A new tree with the same nodes and names but children in another order. */
export function reorder(t: Tree, how: 'input' | 'shuffle' | 'best' | 'worst', seed = 1): Tree {
  const nodes = t.nodes.map(n => ({ ...n, kids: [...n.kids] }))
  if (how === 'input') nodes.forEach(n => n.kids.sort((a, b) => a - b))
  const v = minimax(t)
  let s = seed >>> 0 || 1
  const rand = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 }
  for (const n of nodes) {
    if (n.leaf) continue
    if (how === 'shuffle') {
      for (let i = n.kids.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1));[n.kids[i], n.kids[j]] = [n.kids[j], n.kids[i]] }
    } else if (how === 'best' || how === 'worst') {
      // Unknown values sort last. Ties keep the input order.
      const key = (k: number) => Number.isNaN(v[k]) ? INF : (n.max === (how === 'best') ? -v[k] : v[k])
      n.kids.sort((a, b) => key(a) - key(b) || a - b)
    }
  }
  return { ...t, nodes }
}

// Alpha–beta exactly as slide 26 writes it (fail-soft): value = max(child, value);
// if value ≥ β: break; α = max(α, value). MIN mirrors it.
export type Event = {
  kind: 'enter' | 'leaf' | 'update' | 'return'
  node: number, alpha: number, beta: number, value: number
  child?: number, cut?: number[], bound?: 'exact' | 'lower' | 'upper'
}
export type Trace = { events: Event[], value: number, visited: number[], pruned: number[], calls: number, error?: string }

export function alphabeta(t: Tree, alpha0 = -INF, beta0 = INF): Trace {
  const events: Event[] = [], visited: number[] = []
  let calls = 0
  function go(id: number, a: number, b: number): number {
    const n = t.nodes[id]
    calls++
    if (n.leaf) {
      if (n.hole) throw Error('The search needs unknown leaf ' + n.name + '. Give it a value.')
      visited.push(id)
      events.push({ kind: 'leaf', node: id, alpha: a, beta: b, value: n.value, bound: 'exact' })
      return n.value
    }
    const a0 = a, b0 = b
    events.push({ kind: 'enter', node: id, alpha: a, beta: b, value: n.max ? -INF : INF })
    let value = n.max ? -INF : INF
    for (let i = 0; i < n.kids.length; i++) {
      const c = n.kids[i]
      const v = go(c, a, b)
      let cut: number[] | undefined
      if (n.max) {
        value = Math.max(v, value)
        if (value >= b) cut = n.kids.slice(i + 1)
        else a = Math.max(a, value)
      } else {
        value = Math.min(v, value)
        if (value <= a) cut = n.kids.slice(i + 1)
        else b = Math.min(b, value)
      }
      events.push({ kind: 'update', node: id, alpha: a, beta: b, value, child: c, cut })
      if (cut) break
    }
    const bound = value <= a0 ? 'upper' : value >= b0 ? 'lower' : 'exact'
    events.push({ kind: 'return', node: id, alpha: a, beta: b, value, bound })
    return value
  }
  try {
    const value = go(0, alpha0, beta0)
    const seen = new Set(visited)
    const pruned = displayLeaves(t).filter(id => !seen.has(id))
    return { events, value, visited, pruned, calls }
  } catch (e) {
    return { events, value: NaN, visited, pruned: [], calls, error: (e as Error).message }
  }
}

export type NodeState = {
  status: 'unseen' | 'open' | 'done' | 'pruned', value: number, alpha: number, beta: number,
  bound?: 'exact' | 'lower' | 'upper', alphaIn: number, betaIn: number
}
/** Replay the first k events. */
export function snapshot(t: Tree, tr: Trace, k: number) {
  const st: NodeState[] = t.nodes.map(() => ({ status: 'unseen', value: NaN, alpha: NaN, beta: NaN, alphaIn: NaN, betaIn: NaN }))
  const prune = (id: number) => { st[id].status = 'pruned'; for (const c of t.nodes[id].kids) prune(c) }
  let leaves = 0
  for (const e of tr.events.slice(0, k)) {
    const s = st[e.node]
    if (e.kind === 'enter') Object.assign(s, { status: 'open', value: e.value, alpha: e.alpha, beta: e.beta, alphaIn: e.alpha, betaIn: e.beta })
    if (e.kind === 'leaf') { Object.assign(s, { status: 'done', value: e.value, alpha: e.alpha, beta: e.beta, alphaIn: e.alpha, betaIn: e.beta, bound: 'exact' }); leaves++ }
    if (e.kind === 'update') { Object.assign(s, { value: e.value, alpha: e.alpha, beta: e.beta }); e.cut?.forEach(prune) }
    if (e.kind === 'return') Object.assign(s, { status: 'done', value: e.value, bound: e.bound })
  }
  const last = tr.events[k - 1]
  return { st, leaves, current: last?.node ?? -1, last }
}

export const fmt = (x: number) => x === INF ? '+∞' : x === -INF ? '−∞' : Number.isNaN(x) ? '?' : String(+x.toFixed(3)).replace('-', '−')

/** One line of prose for an event, in the slide's vocabulary. */
export function describe(t: Tree, e: Event | undefined): string {
  if (!e) return 'Before the first call. The root starts with α = −∞ and β = +∞.'
  const n = t.nodes[e.node], who = n.leaf ? 'leaf ' + n.name : (n.max ? 'MAX ' : 'MIN ') + n.name
  const w = ' · α ' + fmt(e.alpha) + '  β ' + fmt(e.beta)
  if (e.kind === 'enter') return 'Call ' + who + w
  if (e.kind === 'leaf') return who + ' returns its result ' + fmt(e.value)
  if (e.kind === 'update') {
    const c = t.nodes[e.child!]
    const head = who + ' hears ' + fmt(e.value === undefined ? NaN : e.value) + ' via ' + c.name
    if (e.cut) return head + (n.max ? ' · value ≥ β, ' : ' · value ≤ α, ') + (e.cut.length ? 'prune ' + e.cut.map(k => t.nodes[k].name).join(', ') : 'nothing left to prune') + w
    return head + w
  }
  return who + ' returns ' + (e.bound === 'lower' ? '≥ ' : e.bound === 'upper' ? '≤ ' : '') + fmt(e.value) + (e.bound === 'exact' ? ' (exact)' : ' (a bound)')
}

/** Count subtree leaves, so a cut can say how much it skipped. */
export function leafCount(t: Tree, id: number): number {
  const n = t.nodes[id]
  return n.leaf ? 1 : n.kids.reduce((s, k) => s + leafCount(t, k), 0)
}

/** Principal variation by exact minimax: the chosen child at each node from the root. */
export function principal(t: Tree, v = minimax(t)): number[] {
  const path = [0]
  let id = 0
  while (!t.nodes[id].leaf) {
    const n = t.nodes[id]
    const k = n.kids.find(c => v[c] === v[id])
    if (k === undefined) break
    path.push(k); id = k
  }
  return path
}

/** Leaves examined by alpha–beta on a uniform random tree, as in slides 27–28. */
export function uniformCosts(b: number, d: number, seed = 7, shuffles = 30) {
  let s = seed
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
  const build = (k: number): Raw => k === 0 ? rand() : Array.from({ length: b }, () => build(k - 1))
  const t = fromRaw(build(d))
  const count = (x: Tree) => alphabeta(x).visited.length
  let total = 0
  for (let i = 0; i < shuffles; i++) total += count(reorder(t, 'shuffle', 97 + i * 31))
  return {
    all: b ** d, best: count(reorder(t, 'best')), worst: count(reorder(t, 'worst')), shuffle: total / shuffles,
    perfect: b ** Math.ceil(d / 2) + b ** Math.floor(d / 2) - 1, half: b ** (d / 2), threeQuarter: b ** (3 * d / 4)
  }
}

// ------------------------------------------------------------------ tic-tac-toe
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
export function winner(p: string): number | null {
  for (const [a, b, c] of LINES) if (p[a] !== '.' && p[a] === p[b] && p[a] === p[c]) return p[a] === 'X' ? 1 : -1
  return p.includes('.') ? null : 0
}
export const toMove = (p: string) => (p.split('X').length === p.split('O').length ? 'X' : 'O')
export function moves(p: string): [number, string][] {
  if (winner(p) !== null) return []
  const s = toMove(p), out: [number, string][] = []
  for (let i = 0; i < 9; i++) if (p[i] === '.') out.push([i, p.slice(0, i) + s + p.slice(i + 1)])
  return out
}
/** Our evaluation function, a design choice: lines still open for X minus lines open for O, over 8. */
export function evaluate(p: string) {
  const w = winner(p)
  if (w !== null) return w
  let s = 0
  for (const L of LINES) {
    const cells = L.map(i => p[i]).join('')
    s += (cells.includes('O') ? 0 : 1) - (cells.includes('X') ? 0 : 1)
  }
  return s / 8
}
const exact = new Map<string, number>()
export function solve(p: string): number {
  const hit = exact.get(p)
  if (hit !== undefined) return hit
  const w = winner(p)
  const v = w !== null ? w : (toMove(p) === 'X' ? Math.max : Math.min)(...moves(p).map(([, q]) => solve(q)))
  exact.set(p, v); return v
}
export type Count = { calls: number, leaves: number }
/** mode: plain minimax, alpha–beta in square order, alpha–beta with hindsight order, or MAX fixed to its first legal square. */
export function search(p: string, mode: 'minimax' | 'ab' | 'best' | 'first', c: Count, depth = 99, a = -INF, b = INF): number {
  c.calls++
  if (winner(p) !== null || depth <= 0) { c.leaves++; return evaluate(p) }
  const mx = toMove(p) === 'X'
  let ks = moves(p).map(m => m[1])
  if (mode === 'best') ks.sort((x, y) => mx ? solve(y) - solve(x) : solve(x) - solve(y))
  if (mode === 'first' && mx) ks = ks.slice(0, 1)
  let best = mx ? -INF : INF
  const prune = mode === 'ab' || mode === 'best'
  for (const q of ks) {
    const v = search(q, mode, c, depth - 1, a, b)
    if (mx) { best = Math.max(best, v); if (prune) { if (best >= b) break; a = Math.max(a, best) } }
    else { best = Math.min(best, v); if (prune) { if (best <= a) break; b = Math.min(b, best) } }
  }
  return best
}
/** Depth-limited minimax value of each legal square (slide 21), from X's point of view. */
export function depthLimited(p: string, d: number) {
  const cells: (number | null)[] = Array(9).fill(null)
  const c: Count = { calls: 0, leaves: 0 }
  for (const [i, q] of moves(p)) cells[i] = search(q, 'minimax', c, d - 1)
  const mx = toMove(p) === 'X'
  let best = -1
  cells.forEach((v, i) => { if (v !== null && (best < 0 || (mx ? v > cells[best]! : v < cells[best]!))) best = i })
  return { cells, best, value: best < 0 ? (winner(p) ?? 0) : cells[best]!, calls: c.calls, leaves: c.leaves }
}
export function boardTree(p: string): Raw {
  const ks = moves(p)
  return ks.length ? ks.map(([, q]) => boardTree(q)) : winner(p)!
}

// ------------------------------------------------------------------ normal-form games
export type Game = { name: string, rows: string[], cols: string[], u: [number, number][][], players: [string, string], source: string, note?: string }
export type Domination = { player: 0 | 1, index: number, by: { pure: number } | { mix: [number, number, number] }, strict: boolean }
export type Equilibrium = { p: number[], q: number[], u: [number, number], pure: boolean }
const EPS = 1e-9

export function analyze(g: Game) {
  const m = g.rows.length, n = g.cols.length, U = g.u
  const u1 = (i: number, j: number) => U[i][j][0], u2 = (i: number, j: number) => U[i][j][1]
  const rowBest = U.map((r, i) => r.map((_, j) => u1(i, j) >= Math.max(...U.map((_, k) => u1(k, j))) - EPS))
  const colBest = U.map((r, i) => r.map((_, j) => u2(i, j) >= Math.max(...r.map((_, l) => u2(i, l))) - EPS))
  const pure: [number, number][] = []
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) if (rowBest[i][j] && colBest[i][j]) pure.push([i, j])
  // Iterated elimination of strictly dominated pure strategies, by a pure strategy or a two-way mixture.
  let R = [...Array(m).keys()], C = [...Array(n).keys()]
  const steps: Domination[] = []
  const pay = (pl: 0 | 1, s: number, o: number) => pl === 0 ? u1(s, o) : u2(o, s)
  function dominatedBy(pl: 0 | 1, s: number, mine: number[], theirs: number[]): Domination | undefined {
    for (const k of mine) if (k !== s && theirs.every(o => pay(pl, k, o) > pay(pl, s, o) + EPS)) return { player: pl, index: s, by: { pure: k }, strict: true }
    for (const k of mine) for (const l of mine) {
      if (k >= l || k === s || l === s) continue
      // p·u(k) + (1−p)·u(l) > u(s) for every opposing action: an interval of p.
      let lo = 0, hi = 1, ok = true
      for (const o of theirs) {
        const a = pay(pl, k, o) - pay(pl, l, o), c = pay(pl, l, o) - pay(pl, s, o) // need a·p + c > 0
        if (Math.abs(a) < EPS) { if (c <= EPS) ok = false }
        else if (a > 0) lo = Math.max(lo, -c / a + EPS)
        else hi = Math.min(hi, -c / a - EPS)
      }
      if (ok && lo <= hi) {
        const p = Math.abs(lo - (1 - hi)) < 1e-6 ? .5 : (lo + hi) / 2
        const nice = [.5, 1 / 3, 2 / 3, .25, .75].find(x => x >= lo && x <= hi) ?? p
        return { player: pl, index: s, by: { mix: [k, l, nice] }, strict: true }
      }
    }
  }
  for (let changed = true; changed;) {
    changed = false
    for (const s of R) { const d = dominatedBy(0, s, R, C); if (d) { steps.push(d); R = R.filter(x => x !== s); changed = true; break } }
    if (changed) continue
    for (const s of C) { const d = dominatedBy(1, s, C, R); if (d) { steps.push(d); C = C.filter(x => x !== s); changed = true; break } }
  }
  // Weak domination among all pure strategies, reported separately (it can lose equilibria).
  const weak: Domination[] = []
  for (const pl of [0, 1] as const) {
    const mine = pl === 0 ? [...Array(m).keys()] : [...Array(n).keys()], theirs = pl === 0 ? [...Array(n).keys()] : [...Array(m).keys()]
    for (const s of mine) for (const k of mine) {
      if (k === s) continue
      const ge = theirs.every(o => pay(pl, k, o) >= pay(pl, s, o) - EPS), gt = theirs.some(o => pay(pl, k, o) > pay(pl, s, o) + EPS)
      const strictly = theirs.every(o => pay(pl, k, o) > pay(pl, s, o) + EPS)
      if (ge && gt && !strictly && !weak.some(w => w.player === pl && w.index === s)) weak.push({ player: pl, index: s, by: { pure: k }, strict: false })
    }
  }
  // A dominant strategy is a best response to everything the other player can do.
  const dominant: [number | null, number | null] = [null, null]
  for (let i = 0; i < m; i++) if (rowBest[i].every(Boolean)) { dominant[0] = i; break }
  for (let j = 0; j < n; j++) if (colBest.every(r => r[j])) { dominant[1] = j; break }
  const equilibria = supportEnumeration(g)
  const rowMin = U.map((_, i) => Math.min(...U[i].map((_, j) => u1(i, j))))
  const colMax = U[0].map((_, j) => Math.max(...U.map((_, i) => u1(i, j))))
  const sums = U.flat().map(c => c[0] + c[1])
  const zeroSum = sums.every(s => Math.abs(s - sums[0]) < 1e-9)
  // Profiles that every player strictly prefers to a given equilibrium.
  const better = (e: Equilibrium) => {
    const out: [number, number][] = []
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) if (u1(i, j) > e.u[0] + EPS && u2(i, j) > e.u[1] + EPS) out.push([i, j])
    return out
  }
  return {
    rowBest, colBest, pure, steps, remaining: [R, C] as [number[], number[]], weak, dominant, equilibria, zeroSum, constant: sums[0],
    rowMin, colMax, maximin: Math.max(...rowMin), minimax: Math.min(...colMax), better
  }
}

function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length, M = A.map((r, i) => [...r, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    if (Math.abs(M[p][c]) < 1e-12) return null
    ;[M[c], M[p]] = [M[p], M[c]]
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k] }
  }
  return M.map((r, i) => r[n] / r[i])
}
function subsets(n: number): number[][] {
  const out: number[][] = []
  for (let mask = 1; mask < 1 << n; mask++) out.push([...Array(n).keys()].filter(i => mask >> i & 1))
  return out.sort((a, b) => a.length - b.length)
}
/** AIFCA §14.4.1: try supports from small to large; indifference of one player fixes the other's mix. */
export function supportEnumeration(g: Game): Equilibrium[] {
  const m = g.rows.length, n = g.cols.length, U = g.u, out: Equilibrium[] = []
  for (const S of subsets(m)) for (const T of subsets(n)) {
    if (S.length !== T.length) continue
    const k = S.length
    // Column mix q on T makes every row in S equally good for player 1: unknowns q_T, v.
    const A1 = S.map(i => [...T.map(j => U[i][j][0]), -1]); A1.push([...T.map(() => 1), 0])
    const x = solveLinear(A1, [...S.map(() => 0), 1])
    const A2 = T.map(j => [...S.map(i => U[i][j][1]), -1]); A2.push([...S.map(() => 1), 0])
    const y = solveLinear(A2, [...T.map(() => 0), 1])
    if (!x || !y) continue
    const q = Array(n).fill(0), p = Array(m).fill(0)
    T.forEach((j, a) => q[j] = x[a]); S.forEach((i, a) => p[i] = y[a])
    if (q.some(v => v < -EPS) || p.some(v => v < -EPS) || T.some(j => q[j] <= EPS) || S.some(i => p[i] <= EPS)) continue
    const v1 = x[k], v2 = y[k]
    // No action outside the support may do better.
    const r1 = (i: number) => q.reduce((s, qj, j) => s + qj * U[i][j][0], 0)
    const r2 = (j: number) => p.reduce((s, pi, i) => s + pi * U[i][j][1], 0)
    if ([...Array(m).keys()].some(i => r1(i) > v1 + 1e-7) || [...Array(n).keys()].some(j => r2(j) > v2 + 1e-7)) continue
    const e = { p: p.map(clean), q: q.map(clean), u: [clean(v1), clean(v2)] as [number, number], pure: k === 1 }
    if (!out.some(o => o.p.every((v, i) => Math.abs(v - e.p[i]) < 1e-6) && o.q.every((v, i) => Math.abs(v - e.q[i]) < 1e-6))) out.push(e)
  }
  return out
}
const clean = (x: number) => Math.abs(x - Math.round(x * 1e6) / 1e6) < 1e-9 ? Math.round(x * 1e6) / 1e6 : x
/** Expected payoff to each player of independent mixtures. */
export function expected(g: Game, p: number[], q: number[]): [number, number] {
  let a = 0, b = 0
  g.u.forEach((r, i) => r.forEach(([x, y], j) => { a += p[i] * q[j] * x; b += p[i] * q[j] * y }))
  return [a, b]
}
/** Reads a probability as a short fraction where one fits. */
export function frac(x: number) {
  for (let d = 1; d <= 12; d++) { const n = Math.round(x * d); if (Math.abs(n / d - x) < 1e-7) return d === 1 ? String(n) : n + '/' + d }
  return x.toFixed(3)
}

// ------------------------------------------------------------------ mechanisms and the commons
export function vcg(U: number[][]) {
  const sums = U[0].map((_, j) => U.reduce((s, r) => s + r[j], 0))
  const day = sums.indexOf(Math.max(...sums))
  const pay = U.map(r => {
    const others = sums.map((s, j) => s - r[j])
    return Math.max(...others) - others[day]
  })
  return { day, sums, pay }
}
export function commons(drivers: number, tax: number) {
  const driver = 10 - tax - drivers, walker = 1 - drivers
  return { driver, walker, total: 10 * drivers + (100 - drivers) - 100 * drivers, choice: driver > walker ? 'drive' : 'walk' }
}

// ------------------------------------------------------------------ the sharing game (AIFCA Examples 14.2–14.6, 14.14)
export function sharing(plan: boolean[], bribe: boolean) {
  const offers = ['keep', 'share', 'give']
  const accept: [number, number][] = [bribe ? [1.9, .1] : [2, 0], [1, 1], [0, 2]]
  const node = plan.map((yes, i) => yes ? accept[i] : [0, 0] as [number, number])
  // Andy keeps the first strict improvement, as GameTreeSearch does.
  let choice = 0
  node.forEach((u, i) => { if (u[0] > node[choice][0]) choice = i })
  const barbBest = accept.map(u => u[1] > 0 ? [true] : u[1] === 0 ? [true, false] : [false])
  const perfect = plan.every((y, i) => barbBest[i].includes(y))
  // Nash: Andy's choice is a best response, and Barb cannot gain by changing her reply on the path.
  const barbOnPath = plan[choice] ? accept[choice][1] : 0
  const nash = barbOnPath >= Math.max(accept[choice][1], 0)
  return { offers, accept, node, choice, value: node[choice], perfect, nash }
}
