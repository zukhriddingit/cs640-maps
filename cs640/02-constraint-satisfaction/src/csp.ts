// Live constraint solvers for the map. Pure functions; sim/check.mjs compares them with sim/run.py.
// Notation follows the slides: variables X, domains D, constraints C; arcs are ⟨X, c⟩ (AIFCA §4.3).
export type V = number | string
export type Op = '<' | '≤' | '=' | '≠' | '>' | '≥'
export type Rule = { a: number, op: Op, b: number | null, k: number }
export type Con = { id: string, scope: number[], label: string, test: (...v: V[]) => boolean, rule?: Rule, source?: string }
export type CSP = {
  key: string, name: string, source: string, vars: string[], dom: V[][], cons: Con[],
  /** plan positions for the constraint network, unit square, optional */
  plan?: [number, number][], note: string
  /** plan positions of constraint plates by constraint id, unit square, optional */
  conPlan?: Record<string, [number, number]>
}
export type Arc = [x: number, k: number]
export type Edits = { off: string[], masks: Record<number, number>, added: Rule[] }

export const ops: Op[] = ['<', '≤', '=', '≠', '>', '≥']
export function compare(op: Op, x: number, y: number) {
  switch (op) {
    case '<': return x < y
    case '≤': return x <= y
    case '=': return x === y
    case '≠': return x !== y
    case '>': return x > y
    default: return x >= y
  }
}
function ruleLabel(r: Rule, vars: string[]) {
  const rhs = r.b === null ? String(r.k) : vars[r.b] + (r.k ? (r.k > 0 ? '+' : '−') + Math.abs(r.k) : '')
  return vars[r.a] + ' ' + r.op + ' ' + rhs
}
export function fromRule(r: Rule, vars: string[], id: string, source?: string): Con {
  const label = ruleLabel(r, vars)
  if (r.b === null) return { id, scope: [r.a], label, rule: r, source, test: x => compare(r.op, Number(x), r.k) }
  return { id, scope: [r.a, r.b], label, rule: r, source, test: (x, y) => compare(r.op, Number(x), Number(y) + r.k) }
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const R = (a: number, op: Op, b: number | null, k = 0): Rule => ({ a, op, b, k })

// ------------------------------------------------------------------ presets
function courier(): CSP {
  const vars = ['X1', 'X2', 'X3']
  return {
    key: 'courier', name: 'Courier (slides 13–28)', source: 'Slides 13, 18–22, 28', vars,
    dom: [[1, 2], [9, 10], [11, 12]],
    cons: [
      { id: 'c0', scope: [0, 1], label: 'X1=1 ⇒ X2≥10', test: (x1, x2) => x1 !== 1 || Number(x2) >= 10 },
      fromRule(R(2, '≥', 1, 2), vars, 'c1'),
      fromRule(R(2, '≤', null, 11), vars, 'c2')
    ],
    plan: [[.18, .2], [.5, .2], [.82, .2]],
    note: 'X1 is the courier, X2 the pickup time, X3 the delivery time. Courier 1 sleeps in.'
  }
}
function chain(): CSP {
  const vars = ['A', 'B', 'C']
  return {
    key: 'chain', name: 'Chain A<B<C (AIFCA 4.12)', source: 'AIFCA ex. 4.12, 4.14, 4.18, 4.21, 4.22', vars,
    dom: [[1, 2, 3, 4], [1, 2, 3, 4], [1, 2, 3, 4]],
    cons: [fromRule(R(0, '<', 1), vars, 'c0', 'AIFCA'), fromRule(R(1, '<', 2), vars, 'c1', 'AIFCA')],
    plan: [[.18, .2], [.5, .2], [.82, .2]],
    note: 'The chapter’s running example for search trees, GAC, splitting and elimination.'
  }
}
function triangle(): CSP {
  const vars = ['A', 'B', 'C']
  return {
    key: 'triangle', name: 'Triangle A=B, B=C, A≠C (AIFCA 4.20)', source: 'AIFCA ex. 4.20', vars,
    dom: [[1, 2, 3, 4], [1, 2, 3, 4], [1, 2, 3, 4]],
    cons: [fromRule(R(0, '=', 1), vars, 'c0'), fromRule(R(1, '=', 2), vars, 'c1'), fromRule(R(0, '≠', 2), vars, 'c2')],
    plan: [[.18, .1], [.5, .1], [.82, .1]],
    note: 'Arc consistent, yet it has no solution.'
  }
}
function five(): CSP {
  const vars = ['A', 'B', 'C', 'D', 'E']
  const [A, B, C, D, E] = [0, 1, 2, 3, 4]
  const rules: Rule[] = [R(B, '≠', null, 3), R(C, '≠', null, 2), R(A, '≠', B), R(B, '≠', C), R(C, '<', D), R(A, '=', D),
    R(E, '<', A), R(E, '<', B), R(E, '<', C), R(E, '<', D), R(B, '≠', D)]
  return {
    key: 'five', name: 'Five deliveries (AIFCA 4.9)', source: 'AIFCA ex. 4.9, 4.19, 4.23, 4.24, 4.28', vars,
    dom: range(5).map(() => [1, 2, 3, 4]),
    cons: rules.map((r, i) => fromRule(r, vars, 'c' + i)),
    // a pentagon, as fig. 4.5 draws it
    plan: range(5).map(i => [.5 + .44 * Math.sin(i * 2 * Math.PI / 5), .52 - .46 * Math.cos(i * 2 * Math.PI / 5)] as [number, number]),
    note: 'Five delivery activities A–E, each at time 1–4.'
  }
}
export const WORDS = 'add age aid aim air are arm art bad bat bee boa dim ear eel eft lee oaf'.split(' ')
function crossword(): CSP {
  const vars = ['1-across', '4-across', '5-across', '1-down', '2-down', '3-down']
  const cons: Con[] = []
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
    cons.push({ id: 'c' + (r * 3 + c), scope: [r, 3 + c], label: vars[r].split('-')[0] + 'a[' + (c + 1) + ']=' + vars[3 + c].split('-')[0] + 'd[' + (r + 1) + ']',
      test: (a, d) => String(a)[c] === String(d)[r] })
  return {
    key: 'crossword', name: 'Crossword (AIFCA ex. 4.1)', source: 'AIFCA ex. 4.1, fig. 4.14 · ex. 4.3, 4.8', vars,
    dom: range(6).map(() => [...WORDS]), cons,
    plan: [[.08, .3], [.08, .55], [.08, .8], [.33, .05], [.58, .05], [.83, .05]],
    conPlan: Object.fromEntries(range(9).map(i => ['c' + i, [.33 + .25 * (i % 3), .3 + .25 * Math.floor(i / 3)] as [number, number]])),
    note: 'Word variables, letter-equality constraints where words cross.'
  }
}
export const SUDOKU_GIVENS = [1, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 2, 0]
function sudoku(): CSP {
  const vars = range(16).map(i => 'r' + (Math.floor(i / 4) + 1) + 'c' + (i % 4 + 1))
  const groups = [...range(4).map(r => range(4).map(c => r * 4 + c)), ...range(4).map(c => range(4).map(r => r * 4 + c)),
    ...[0, 1, 2, 3].map(b => [0, 1, 4, 5].map(o => o + (b >> 1) * 8 + (b & 1) * 2))]
  const names = [...range(4).map(i => 'row ' + (i + 1)), ...range(4).map(i => 'col ' + (i + 1)), ...range(4).map(i => 'box ' + (i + 1))]
  const cons: Con[] = []
  // givens are unary constraints so that they show up as rules, not hidden in the domains
  SUDOKU_GIVENS.forEach((g, i) => { if (g) cons.push(fromRule(R(i, '=', null, g), vars, 'g' + i)) })
  groups.forEach((g, i) => cons.push({ id: 'a' + i, scope: g, label: names[i], test: (...v) => new Set(v).size === v.length }))
  return {
    key: 'sudoku', name: 'Sudoku 4×4 (slides 8, 14)', source: 'Slides 8–9, 14, 17', vars,
    dom: range(16).map(() => [1, 2, 3, 4]), cons,
    plan: range(16).map(i => [.1 + .22 * (i % 4) + (i % 4 > 1 ? .04 : 0), .08 + .2 * Math.floor(i / 4) + (i > 7 ? .04 : 0)] as [number, number]),
    conPlan: Object.fromEntries([
      ...range(4).map(r => ['a' + r, [1.0, .1 + .2 * r + (r > 1 ? .04 : 0)]]),
      ...range(4).map(c => ['a' + (4 + c), [.1 + .22 * c + (c > 1 ? .04 : 0), .96]]),
      ...range(4).map(b => ['a' + (8 + b), [.21 + .48 * (b & 1), .18 + .44 * (b >> 1)]]),
      ...range(16).map(i => ['g' + i, [.1 + .22 * (i % 4) + (i % 4 > 1 ? .04 : 0), .185 + .2 * Math.floor(i / 4) + (i > 7 ? .04 : 0)]])
    ] as [string, [number, number]][]),
    note: 'Four givens; rows, columns and boxes are 4-ary alldiff constraints.'
  }
}
export const presets = [courier, chain, five, triangle, crossword, sudoku]
export const presetNames = presets.map(p => p().name)

export function emptyEdits(): Edits { return { off: [], masks: {}, added: [] } }
/** The preset with the student's edits applied. */
export function build(p: number, e: Edits): CSP {
  const base = presets[p]()
  const dom = base.dom.map((d, i) => e.masks[i] === undefined ? d : d.filter((_, j) => e.masks[i] >> j & 1))
  const cons = base.cons.filter(c => !e.off.includes(c.id))
  e.added.forEach((r, i) => {
    if (r.a < base.vars.length && (r.b === null || r.b < base.vars.length && r.b !== r.a)) cons.push(fromRule(r, base.vars, 'u' + i))
  })
  return { ...base, dom, cons, key: base.key + (e.off.length || e.added.length || Object.keys(e.masks).length ? '*' : '') }
}

// ------------------------------------------------------------------ basics
export const holds = (c: Con, a: V[]) => c.test(...c.scope.map(v => a[v]))
export function worldCount(csp: CSP) { return csp.dom.reduce((n, d) => n * d.length, 1) }
export function conflicts(csp: CSP, a: V[]) {
  let n = 0
  for (const c of csp.cons) if (!holds(c, a)) n++
  return n
}
/** Mixed-radix row/column split of the variables for drawing every world as one grid. */
export function grid(csp: CSP) {
  let best = { k: 0, rows: 1, cols: worldCount(csp), score: Infinity }
  for (let k = 0; k <= csp.vars.length; k++) {
    const rows = csp.dom.slice(0, k).reduce((n, d) => n * d.length, 1), cols = worldCount(csp) / rows
    const score = Math.abs(Math.log(cols / rows / 4))
    if (score < best.score) best = { k, rows, cols, score }
  }
  return best
}
/** World number i (row-major, last variable fastest) as value indices. */
export function decode(csp: CSP, i: number) {
  const out = new Array<number>(csp.vars.length)
  for (let v = csp.vars.length - 1; v >= 0; v--) { const n = csp.dom[v].length; out[v] = i % n; i = Math.floor(i / n) }
  return out
}
export function encode(csp: CSP, idx: number[]) { return idx.reduce((n, j, v) => n * csp.dom[v].length + j, 0) }
export const values = (csp: CSP, idx: number[]) => idx.map((j, v) => csp.dom[v][j])
/** Conflicts of every world when there are at most `limit` of them. */
export function worlds(csp: CSP, limit = 4096) {
  const n = worldCount(csp)
  if (n > limit || n === 0) return null
  const out = new Uint8Array(n)
  for (let i = 0; i < n; i++) out[i] = conflicts(csp, values(csp, decode(csp, i)))
  return out
}
export function solutionsBrute(csp: CSP) {
  const n = worldCount(csp), out: V[][] = []
  for (let i = 0; i < n; i++) { const a = values(csp, decode(csp, i)); if (!conflicts(csp, a)) out.push(a) }
  return out
}
export const allArcs = (csp: CSP): Arc[] => csp.cons.flatMap((c, k) => c.scope.map(x => [x, k] as Arc))
export const arcName = (csp: CSP, [x, k]: Arc) => '⟨' + csp.vars[x] + ', ' + csp.cons[k].label + '⟩'

// ------------------------------------------------------------------ generalized arc consistency (fig. 4.4)
/** Values of X with a supporting tuple for constraint k, given the current domains. */
export function revise(csp: CSP, dom: V[][], x: number, k: number) {
  const c = csp.cons[k], others = c.scope.filter(v => v !== x)
  let checks = 0
  const keep = dom[x].filter(val => {
    const a: V[] = []
    a[x] = val
    const rec = (i: number): boolean => {
      if (i === others.length) { checks++; return holds(c, a) }
      for (const w of dom[others[i]]) { a[others[i]] = w; if (rec(i + 1)) return true }
      return false
    }
    return rec(0)
  })
  return { keep, checks }
}
export type GacStep = { arc: Arc, before: V[], removed: V[], added: Arc[], queue: Arc[], dom: V[][], checks: number }
export function gac(csp: CSP, start?: V[][], todo?: Arc[], front = true) {
  const dom = (start ?? csp.dom).map(d => [...d])
  let queue = [...(todo ?? allArcs(csp))]
  const steps: GacStep[] = []
  let checks = 0
  const same = (a: Arc, b: Arc) => a[0] === b[0] && a[1] === b[1]
  while (queue.length) {
    const arc = queue.shift()!, [x, k] = arc
    const r = revise(csp, dom, x, k)
    checks += r.checks
    const added: Arc[] = []
    if (r.keep.length !== dom[x].length) {
      csp.cons.forEach((c2, k2) => {
        if (k2 === k || !c2.scope.includes(x)) return
        for (const z of c2.scope) if (z !== x && !queue.some(q => same(q, [z, k2])) && !added.some(q => same(q, [z, k2]))) added.push([z, k2])
      })
      queue = front ? [...added, ...queue] : [...queue, ...added]
    }
    const before = dom[x]
    dom[x] = r.keep
    steps.push({ arc, before, removed: before.filter(v => !r.keep.includes(v)), added, queue: [...queue], dom: dom.map(d => [...d]), checks: r.checks })
  }
  return { dom, steps, checks }
}
export function outcome(dom: V[][]) {
  if (dom.some(d => !d.length)) return 'empty'
  if (dom.every(d => d.length === 1)) return 'unique'
  return 'open'
}

// ------------------------------------------------------------------ backtracking (fig. 4.1, slide 21)
export type TreeNode = { parent: number, depth: number, var: number, val: V, status: 'ok' | 'fail' | 'sol', checks: number, broken?: string }
export function orderNames(csp: CSP) {
  const deg = (v: number) => csp.cons.filter(c => c.scope.includes(v)).length
  const listed = range(csp.vars.length)
  const named: [string, number[]][] = [['As listed', listed], ['Reversed', [...listed].reverse()],
    ['Most constraints first', [...listed].sort((a, b) => deg(b) - deg(a) || a - b)],
    ['Smallest domain first', [...listed].sort((a, b) => csp.dom[a].length - csp.dom[b].length || deg(b) - deg(a) || a - b)]]
  if (csp.vars.length <= 3) for (const o of permutations(listed)) {
    const name = o.map(v => csp.vars[v]).join(', ')
    if (!named.some(([, p]) => p.join() === o.join())) named.push([name, o])
  }
  return named.map(([name, o]) => [name + (name.includes(',') ? '' : '  (' + o.map(v => csp.vars[v]).join(', ') + ')'), o] as [string, number[]])
}
function permutations(a: number[]): number[][] {
  if (a.length < 2) return [a]
  return a.flatMap((x, i) => permutations([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p]))
}
export function backtrack(csp: CSP, order: number[], limit = 60000) {
  const nodes: TreeNode[] = [{ parent: -1, depth: 0, var: -1, val: '', status: 'ok', checks: 0 }]
  const sols: V[][] = []
  const a: V[] = []
  let checks = 0, first = -1, truncated = false
  const rec = (i: number, parent: number) => {
    if (i === order.length) { sols.push(order.map((_, v) => a[v])); return }
    const x = order[i], done = new Set(order.slice(0, i + 1))
    for (const val of csp.dom[x]) {
      if (nodes.length > limit) { truncated = true; return }
      a[x] = val
      let broken: string | undefined, local = 0
      for (const c of csp.cons) if (c.scope.includes(x) && c.scope.every(v => done.has(v))) {
        local++
        if (!holds(c, a)) { broken = c.label; break }
      }
      checks += local
      const id = nodes.length
      const sol = !broken && i === order.length - 1
      nodes.push({ parent, depth: i + 1, var: x, val, status: broken ? 'fail' : sol ? 'sol' : 'ok', checks: local, broken })
      if (sol && first < 0) first = id
      if (!broken) rec(i + 1, id)
    }
    delete a[x]
  }
  rec(0, 0)
  return { nodes, solutions: sols, checks, first, truncated }
}

// ------------------------------------------------------------------ domain splitting with GAC (fig. 4.6, slide 30)
export type SplitNode = { parent: number, depth: number, dom: V[][], status: 'fail' | 'sol' | 'split', var: number, part: V[], revisions: number }
export function degree(csp: CSP, v: number) { return csp.cons.filter(c => c.scope.includes(v)).length }
export function splitSolve(csp: CSP, halves = true, limit = 3000) {
  const nodes: SplitNode[] = []
  const sols: V[][] = []
  let revisions = 0, truncated = false
  const rec = (start: V[][], todo: Arc[] | undefined, parent: number, depth: number, v: number, part: V[]) => {
    if (nodes.length >= limit) { truncated = true; return }
    const r = gac(csp, start, todo)
    revisions += r.steps.length
    const id = nodes.length
    const o = outcome(r.dom)
    nodes.push({ parent, depth, dom: r.dom, status: o === 'empty' ? 'fail' : o === 'unique' ? 'sol' : 'split', var: v, part, revisions: r.steps.length })
    if (o === 'empty') return
    if (o === 'unique') { sols.push(r.dom.map(d => d[0])); return }
    const x = range(r.dom.length).filter(i => r.dom[i].length > 1)
      .sort((a, b) => r.dom[a].length - r.dom[b].length || degree(csp, b) - degree(csp, a) || a - b)[0]
    const d = r.dom[x], parts = halves ? [d.slice(0, d.length >> 1), d.slice(d.length >> 1)] : d.map(w => [w])
    const td: Arc[] = csp.cons.flatMap((c, k) => c.scope.includes(x) ? c.scope.filter(z => z !== x).map(z => [z, k] as Arc) : [])
    for (const p of parts) rec(r.dom.map((dd, i) => i === x ? p : [...dd]), td, id, depth + 1, x, p)
  }
  rec(csp.dom, undefined, -1, 0, -1, [])
  return { nodes, solutions: sols, revisions, truncated }
}

// ------------------------------------------------------------------ variable elimination (fig. 4.7)
export type Relation = { scope: number[], rows: V[][] }
export type VeStep = { x: number, joined: string[], R: Relation, NR: Relation }
function join(a: Relation, b: Relation): Relation {
  const scope = [...a.scope, ...b.scope.filter(v => !a.scope.includes(v))]
  const rows: V[][] = []
  for (const x of a.rows) for (const y of b.rows) {
    const m = new Map<number, V>(a.scope.map((v, i) => [v, x[i]]))
    if (b.scope.every((v, i) => !m.has(v) || m.get(v) === y[i])) {
      b.scope.forEach((v, i) => m.set(v, y[i]))
      rows.push(scope.map(v => m.get(v)!))
    }
  }
  return { scope, rows }
}
export function eliminationOrders(csp: CSP) {
  const n = csp.vars.length, listed = range(n)
  const out: [string, number[]][] = [['As listed', listed], ['Reversed', [...listed].reverse()]]
  if (csp.key.startsWith('five')) out.unshift(['A, C, D, E, then B (AIFCA 4.23)', [0, 2, 3, 4, 1]], ['B, C, A, E, then D (AIFCA 4.23)', [1, 2, 0, 4, 3]])
  if (csp.key.startsWith('chain')) out.unshift(['B first (AIFCA 4.22)', [1, 0, 2]])
  return out.map(([s, o]) => [s + (s.includes('AIFCA') ? '' : '  (' + o.map(v => csp.vars[v]).join(', ') + ')'), o] as [string, number[]])
}
/** Unary constraints are applied to the domains first, as fig. 4.5 is drawn. Tables are capped for display. */
export function eliminate(csp: CSP, order: number[], cap = 20000) {
  const dom = csp.dom.map(d => [...d])
  for (const c of csp.cons) if (c.scope.length === 1) dom[c.scope[0]] = dom[c.scope[0]].filter(v => c.test(v))
  type Named = Relation & { name: string }
  let rels: Named[] = []
  for (const c of csp.cons) if (c.scope.length > 1) {
    const rows: V[][] = []
    const rec = (i: number, t: V[]) => {
      if (rows.length > cap) return
      if (i === c.scope.length) { if (c.test(...t)) rows.push([...t]); return }
      for (const v of dom[c.scope[i]]) rec(i + 1, [...t, v])
    }
    rec(0, [])
    rels.push({ scope: [...c.scope], rows, name: c.label })
  }
  dom.forEach((d, v) => rels.push({ scope: [v], rows: d.map(x => [x]), name: 'dom(' + csp.vars[v] + ')' }))
  const steps: VeStep[] = [], saved: Relation[] = []
  let made = 0, tooBig = false
  for (const x of order) {
    const mine = rels.filter(r => r.scope.includes(x))
    rels = rels.filter(r => !r.scope.includes(x))
    let Rj: Relation = mine[0]
    for (const r of mine.slice(1)) { Rj = join(Rj, r); if (Rj.rows.length > cap) { tooBig = true; break } }
    if (tooBig) break
    const keep = Rj.scope.filter(v => v !== x).sort((a, b) => a - b), idx = keep.map(v => Rj.scope.indexOf(v))
    const seen = new Set<string>(), rows: V[][] = []
    for (const row of Rj.rows) { const t = idx.map(i => row[i]), key = t.join('\u0001'); if (!seen.has(key)) { seen.add(key); rows.push(t) } }
    rows.sort((p, q) => p.map(String).join(' ').localeCompare(q.map(String).join(' '), undefined, { numeric: true }))
    const name = keep.length ? 'c' + (++made) + '(' + keep.map(v => csp.vars[v]).join(',') + ')' : 'true'
    steps.push({ x, joined: mine.filter(r => !r.name.startsWith('dom(')).map(r => r.name), R: Rj, NR: { scope: keep, rows } })
    saved.push(Rj)
    if (keep.length) rels.push({ scope: keep, rows, name })
    else if (!rows.length) rels.push({ scope: [], rows: [], name: 'false' })
  }
  let solutions: V[][] | null = null
  if (!tooBig) {
    let S: Relation = { scope: [], rows: [[]] }
    for (const r of rels) S = join(S, r)
    for (const r of [...saved].reverse()) S = join(S, r)
    solutions = S.rows.map(row => range(csp.vars.length).map(v => row[S.scope.indexOf(v)]))
      .sort((p, q) => p.map(String).join(' ').localeCompare(q.map(String).join(' '), undefined, { numeric: true }))
  }
  return { steps, solutions, tooBig, dom }
}

// ------------------------------------------------------------------ local search (§4.6)
export function rng(seed: number) {
  let s = seed >>> 0
  return () => { s = s + 0x6D2B79F5 >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
}
export type Walker = 'steepest' | 'best' | 'any' | 'mix' | 'anneal' | 'random'
export const walkers: [Walker, string][] = [['steepest', 'Iterative best improvement (all neighbours)'], ['best', 'Greedy descent (most-conflicted variable)'], ['any', 'Any-conflict'], ['mix', 'Mix: greedy ½, any-conflict ½'],
  ['anneal', 'Simulated annealing'], ['random', 'Random walk']]
export type Walk = { states: number[][], evals: number[], restarts: number[], temps: number[], accepted: boolean[] }
/** One try of local search. Every step changes one variable's value (fig. 4.8 line 14). */
export function walk(csp: CSP, kind: Walker, seed: number, steps = 200, opts: { restartAfter?: number, T0?: number, cool?: number, start?: number[] } = {}): Walk {
  const r = rng(seed), n = csp.vars.length
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const fresh = () => csp.dom.map(d => Math.floor(r() * d.length))
  let cur = opts.start ? [...opts.start] : fresh()
  const evalOf = (idx: number[]) => conflicts(csp, values(csp, idx))
  const out: Walk = { states: [[...cur]], evals: [evalOf(cur)], restarts: [], temps: [], accepted: [] }
  const consOf = range(n).map(v => csp.cons.filter(c => c.scope.includes(v)))
  let T = opts.T0 ?? 10, since = 0
  for (let s = 0; s < steps && out.evals.at(-1)! > 0; s++) {
    if (opts.restartAfter && since >= opts.restartAfter) {
      cur = fresh(); since = 0; out.restarts.push(out.states.length)
      out.states.push([...cur]); out.evals.push(evalOf(cur)); out.temps.push(T); out.accepted.push(true); continue
    }
    since++
    if (kind === 'steepest') {
      // every one-variable change is a neighbour; move to a best one even if it is no better (AIFCA §4.6.1)
      let best = Infinity, moves: [number, number][] = []
      for (let v = 0; v < n; v++) for (let j = 0; j < csp.dom[v].length; j++) {
        if (j === cur[v]) continue
        const t = [...cur]; t[v] = j
        const e = evalOf(t)
        if (e < best) { best = e; moves = [[v, j]] } else if (e === best) moves.push([v, j])
      }
      if (!moves.length) { out.states.push([...cur]); out.evals.push(out.evals.at(-1)!); out.temps.push(T); out.accepted.push(false); continue }
      const [v, j] = pick(moves); cur[v] = j
      out.states.push([...cur]); out.evals.push(best); out.temps.push(T); out.accepted.push(true)
      continue
    }
    const a = values(csp, cur)
    const bad = csp.cons.filter(c => !holds(c, a))
    let x: number
    if (kind === 'anneal' || kind === 'random') x = Math.floor(r() * n)
    else if (kind === 'best' || kind === 'mix' && r() < .5) {
      const counts = range(n).map(v => consOf[v].filter(c => bad.includes(c)).length)
      const top = Math.max(...counts)
      x = pick(range(n).filter(v => counts[v] === top))
    } else x = pick(pick(bad).scope)
    const others = range(csp.dom[x].length).filter(j => j !== cur[x])
    if (!others.length) { out.states.push([...cur]); out.evals.push(out.evals.at(-1)!); out.temps.push(T); out.accepted.push(false); continue }
    let next: number, accepted = true
    if (kind === 'anneal' || kind === 'random') {
      next = pick(others)
      if (kind === 'anneal') {
        const t = [...cur]; t[x] = next
        const delta = evalOf(t) - out.evals.at(-1)!
        accepted = delta <= 0 || r() < Math.exp(-delta / T)
        T = Math.max(.01, T * (opts.cool ?? .97))
      }
    } else {
      const scores = others.map(j => { const t = [...cur]; t[x] = j; return evalOf(t) })
      const m = Math.min(...scores)
      next = pick(others.filter((_, i) => scores[i] === m))
    }
    if (accepted) cur[x] = next
    out.states.push([...cur]); out.evals.push(accepted ? evalOf(cur) : out.evals.at(-1)!); out.temps.push(T); out.accepted.push(accepted)
  }
  return out
}
export const BUCKETS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]
/** Empirical run-time distribution: share of runs solved within each step budget (fig. 4.10). */
export function runtime(csp: CSP, kind: Walker, runs = csp.vars.length > 5 ? 60 : 300, limit = 1000, seed = 640) {
  const solvedAt: (number | null)[] = []
  for (let i = 0; i < runs; i++) {
    const w = walk(csp, kind, seed * 7919 + i, limit, kind === 'anneal' ? { T0: 3, cool: .995 } : {})
    solvedAt.push(w.evals.at(-1) === 0 ? w.evals.length - 1 : null)
  }
  const shares = BUCKETS.map(b => solvedAt.filter(s => s !== null && s <= b).length / runs)
  const done = solvedAt.filter((s): s is number => s !== null).sort((a, b) => a - b)
  return { shares, median: done.length >= runs / 2 ? done[Math.floor(runs / 2)] : null, solved: done.length / runs, runs }
}
export const restartSuccess = (p: number, n: number) => 1 - Math.pow(1 - p, n)
export const accept = (k: number, T: number) => Math.exp(-k / T)

// ------------------------------------------------------------------ A* on the slide-3 maze (slides 3–6)
export function astar(walls: Uint8Array, rows: number, cols: number, start: number, goal: number, w: number) {
  const gy = Math.floor(goal / cols), gx = goal % cols
  const h = (i: number) => Math.abs(gy - Math.floor(i / cols)) + Math.abs(gx - i % cols)
  const g = new Float64Array(rows * cols).fill(Infinity), parent = new Int32Array(rows * cols).fill(-1), closed = new Uint8Array(rows * cols)
  // binary heap of [f, serial, cell]
  const heap: [number, number, number][] = []
  const push = (e: [number, number, number]) => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (less(heap[p], heap[i])) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p } }
  const less = (a: [number, number, number], b: [number, number, number]) => a[0] < b[0] || a[0] === b[0] && a[1] < b[1]
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && less(heap[l], heap[m])) m = l; if (r < heap.length && less(heap[r], heap[m])) m = r; if (m === i) break;[heap[m], heap[i]] = [heap[i], heap[m]]; i = m } } return top }
  let serial = 0
  g[start] = 0; push([w * h(start), 0, start])
  const order: number[] = []
  while (heap.length) {
    const [, , p] = pop()
    if (closed[p]) continue
    closed[p] = 1; order.push(p)
    if (p === goal) break
    const y = Math.floor(p / cols), x = p % cols
    for (const [dy, dx] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const ny = y + dy, nx = x + dx
      if (ny < 0 || nx < 0 || ny >= rows || nx >= cols) continue
      const v = ny * cols + nx
      if (walls[v] || g[p] + 1 >= g[v]) continue
      g[v] = g[p] + 1; parent[v] = p
      push([g[v] + w * h(v), ++serial, v])
    }
  }
  const path: number[] = []
  for (let p = goal; p >= 0; p = parent[p]) path.unshift(p)
  return { order, path, cost: path.length - 1, h, g }
}

// ------------------------------------------------------------------ soft constraints (AIFCA ex. 4.30–4.33)
export const soft = {
  c1: { scope: ['A', 'B'], rows: [[1, 1, 5], [1, 2, 2], [1, 3, 2], [2, 1, 0], [2, 2, 4], [2, 3, 3]] },
  c2: { scope: ['B', 'C'], rows: [[1, 1, 5], [1, 2, 2], [2, 1, 0], [2, 2, 4], [3, 1, 2], [3, 2, 0]] },
  c3: { scope: ['B', 'D'], rows: [[1, 1, 3], [1, 2, 0], [2, 1, 2], [2, 2, 2], [3, 1, 2], [3, 2, 4]] },
  c4: { scope: ['A', 'C'], rows: [[1, 1, 3], [1, 2, 0], [2, 1, 0], [2, 2, 3]] }
}
function softCost(t: Record<string, number>) {
  let s = 0
  for (const c of Object.values(soft)) {
    if (!c.scope.every(v => v in t)) continue
    s += c.rows.find(r => c.scope.every((v, i) => r[i] === t[v]))![2]
  }
  return s
}
/** Depth-first branch and bound over A, B, C, D (fig. 4.12), h = sum of the cheapest compatible row of each unevaluated factor. */
export function branchBound() {
  const vars = ['A', 'B', 'C', 'D'], dom: Record<string, number[]> = { A: [1, 2], B: [1, 2, 3], C: [1, 2], D: [1, 2] }
  let bound = Infinity, best: Record<string, number> | null = null, nodes = 0, pruned = 0
  const h = (t: Record<string, number>) => Object.values(soft).filter(c => !c.scope.every(v => v in t))
    .reduce((s, c) => s + Math.min(...c.rows.filter(r => c.scope.every((v, i) => !(v in t) || r[i] === t[v])).map(r => r[2])), 0)
  const rec = (i: number, t: Record<string, number>) => {
    nodes++
    const g = softCost(t)
    if (g + h(t) >= bound) { pruned++; return }
    if (i === vars.length) { bound = g; best = { ...t }; return }
    for (const v of dom[vars[i]]) rec(i + 1, { ...t, [vars[i]]: v })
  }
  rec(0, {})
  const all: number[] = []
  for (const A of [1, 2]) for (const B of [1, 2, 3]) for (const C of [1, 2]) for (const D of [1, 2]) all.push(softCost({ A, B, C, D }))
  return { bound, best: best as Record<string, number> | null, nodes, pruned, leaves: all.length, worst: Math.max(...all) }
}
export { softCost }
