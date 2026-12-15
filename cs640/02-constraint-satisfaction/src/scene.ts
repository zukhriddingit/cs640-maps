// The architecture. A raised back terrace holds spaces of complete states (local-search lab, the
// slide-3 maze, every possible world, left to right). The front floor holds the solvers that build
// partial assignments (splitting and elimination, the constraint network as the landmark at the
// centre, the backtracking tree). The six zones form a ring, so the tour route runs once round the
// perimeter in lecture order: maze, worlds, down the right side, tree, network, splitting, up the
// left side to the lab.
import type {Block,Path,XYZ,Detail,Ref} from '../../../engine/types.ts'
import * as M from './csp.ts'
import {derive,maze,runtimes,WEIGHTS,WEIGHT_NAMES,type State} from './model.ts'
import {tones,fmt,type Tones} from './look.ts'
import type {Mode} from '../../../engine/appearance.ts'

export const Y0 = 2.6 // terrace top
export type Zone = 'maze' | 'worlds' | 'tree' | 'net' | 'split' | 'lab'
export const ZONES: [Zone, string, XYZ][] = [
  ['maze', 'Informed search', [-4.5, Y0, -12]],
  ['worlds', 'Possible worlds', [20.5, Y0, -12]],
  ['tree', 'Backtracking', [27, 0, 6]],
  ['net', 'Arc consistency', [0, 0, 5]],
  ['split', 'Splitting · elimination', [-26.5, 0, 6]],
  ['lab', 'Local search', [-24.5, Y0, -12]]
]
export type Line = {points: XYZ[], color: 'family' | 'ink' | 'error', width: number, dashed?: boolean, gaps?: number[]}
export type Meta = {
  zones: Record<string, string[]>   // the six zones, plus sub-groups used as camera targets
  edges: [string, number, string, number, boolean][]   // parent ref, child ref, visible
  struck: [string, number][]                           // pruned tiles: vermilion stroke
  fails: [string, number][]                            // failed nodes: vermilion cross
  lines: Line[]
  active?: [string, string]                            // arc being revised: plinth id, plate id
  notes: [XYZ, string, 'error' | 'ink', string][]      // small projected labels tied to a block, close views only
  status: Record<string, string>
  walkLine?: Line
  caps: Record<string, (i: number, v: number) => string>   // captions the overlay paints itself
  marks: [string, number][]                            // solutions: white block, violet edge band
  front: number                                        // z of the route along the front edge
}
const range = (n: number) => Array.from({length: n}, (_, i) => i)
const short = (v: string) => v.replace('-across', 'a').replace('-down', 'd')
const valText = (v: M.V) => String(v)
const domText = (d: M.V[]) => d.length ? (d.every(v => String(v).length === 1) ? d.join('') : d.length + 'w') : '∅'

/** Exact colours: values at or above max make the engine's custom shade full strength. */
function solid(b: Omit<Block, 'quantity' | 'max' | 'values'> & {n: number, tint: (i: number) => string}): Block {
  return {caption: () => '', ...b, quantity: 'custom', max: 1, values: new Array(b.n).fill(1), tint: (i: number) => b.tint(i)}
}

export function build(s: State, mode: Mode) {
  const T = tones(mode), D = derive(s), {csp} = D
  const blocks: Block[] = [], paths: Path[] = []
  const meta: Meta = {zones: {maze: [], worlds: [], tree: [], net: [], split: [], lab: [], sptree: [], ve: [], score: [], rtd: [], soft: []}, edges: [], struck: [], fails: [], lines: [], notes: [], status: {}, caps: {}, marks: [], front: 18}
  const add = (z: Zone, b: Block, sub?: string) => { blocks.push(b); meta.zones[z].push(b.id); if (sub) meta.zones[sub].push(b.id) }
  const det = (name: string, value: string, how: string, inputs?: Ref[], source?: string): Detail => ({name, value, how, inputs, source})

  // ---------------------------------------------------------------- terrace
  blocks.push(solid({id: 'terrace', label: '', color: T.terrace, n: 1, tint: () => T.terrace, at: [0, Y0 / 2, -12], size: [78, 14.5], cols: 1, thickness: Y0, gap: 0,
    detail: () => det('Back terrace', 'complete states', 'Everything on the terrace is a complete state: a maze cell, a total assignment. The front floor holds solvers that build partial assignments.')}))
  const floor = solid({id: 'floor', label: '', color: T.terrace, n: 1, tint: () => T.terrace, at: [0, -.03, 7], size: [78, 23.5], cols: 1, thickness: .06, gap: 0,
    detail: () => det('Front floor', 'partial assignments', 'The solvers on the floor build an answer one variable or one constraint at a time: splitting and elimination, the constraint network, the backtracking tree.')})
  blocks.push(floor)

  // ---------------------------------------------------------------- 1 · maze (slides 3–6)
  {
    const {rows, cols, walls} = maze, cw = .28, at: XYZ = [-4.5, Y0, -12.6]
    const r = D.maze, shown = Math.max(1, Math.round(r.order.length * s.t.maze))
    const rank = new Int32Array(rows * cols).fill(-1)
    r.order.forEach((c, i) => { if (i < shown) rank[c] = i })
    const done = shown >= r.order.length
    add('maze', solid({id: 'maze', label: 'Slide-3 maze · ' + WEIGHT_NAMES[s.w].split(' · ')[1], color: T.family, n: rows * cols, cols, at, size: [cols * cw, rows * cw], gap: .06, priority: 2,
      height: i => walls[i] ? .14 : .04,
      tint: i => walls[i] ? T.wall : rank[i] >= 0 ? T.violet(rank[i] / Math.max(1, r.order.length - 1)) : T.rest,
      source: 'Slide 3 maze (Wikipedia A* figure), read from the slide image',
      detail: i => {
        const y = Math.floor(i / cols), x = i % cols
        if (walls[i]) return det('cell (' + y + ', ' + x + ')', 'wall', 'Not a state: the search cannot enter it.')
        const g = r.g[i], h = r.h(i)
        return det('cell (' + y + ', ' + x + ')', rank[i] >= 0 ? 'expanded #' + (rank[i] + 1) : 'not expanded',
          'g(n) = ' + (isFinite(g) ? g : '—') + ' steps found so far · h(n) = ' + h + ' (Manhattan distance, never more than the true cost) · f = g + ' + (WEIGHTS[s.w] === 1 ? '' : WEIGHTS[s.w] + '·') + 'h = ' + (isFinite(g) ? g + WEIGHTS[s.w] * h : '—'))
      }}))
    const pos = (c: number): XYZ => [at[0] - cols * cw / 2 + (c % cols + .5) * cw, Y0 + .32, at[2] - rows * cw / 2 + (Math.floor(c / cols) + .5) * cw]
    for (const [id, c, name] of [['maze-start', maze.start, 'start s'], ['maze-goal', maze.goal, 'goal']] as const)
      add('maze', solid({id, label: name, color: T.family, n: 1, tint: () => T.family, at: [pos(c)[0], Y0, pos(c)[2]], size: [cw * 1.4, cw * 1.4], cols: 1, height: () => 1.1, priority: 3,
        detail: () => det(name, id === 'maze-start' ? 'g = 0' : 'h = 0', id === 'maze-start' ? 'The source s. Every g(n) is a path cost measured from here.' : 'The goal. Its heuristic is zero; A* stops when the goal is popped, not when it is first seen.')}))
    if (done) meta.lines.push({points: r.path.map(pos), color: 'family', width: 3})
    const all = D.mazeAll, top = Math.max(...all.map(a => a.order.length))
    add('maze', {id: 'maze-work', label: 'Cells expanded', color: T.family, quantity: 'rest', values: all.map(a => a.order.length), cols: 4,
      at: [-4.5, Y0, -6.4], size: [7.2, 1.1], height: (_, v) => .15 + 2.4 * v / top, gap: .28, priority: 2,
      caption: (_, v) => fmt(v),
      detail: i => det(WEIGHT_NAMES[i], fmt(all[i].order.length) + ' expanded', 'Path cost ' + all[i].cost + (all[i].cost === maze.optimal ? ' (optimal)' : ' — longer than the optimal ' + maze.optimal + ': the inflated h overestimates, so A*’s guarantee is gone') + '.')})
    meta.status.maze = WEIGHT_NAMES[s.w] + '  ·  ' + fmt(shown) + ' / ' + fmt(r.order.length) + ' expanded  ·  path cost ' + r.cost + (r.cost === maze.optimal ? ' (optimal)' : ' (optimal is ' + maze.optimal + ')')
  }

  // ---------------------------------------------------------------- 2 · possible worlds (slides 9, 17; AIFCA §4.1–4.2)
  {
    const at: XYZ = [20.5, Y0, -12.2], W = 30, H = 11
    const sample = D.sample
    const g = sample ? {rows: 32, cols: 128} : D.count ? D.grid : {rows: 1, cols: 1}
    const cell = Math.min(W / g.cols, H / g.rows, 2.4)
    const n = sample ? 4096 : Math.max(1, D.count)
    const conf = sample ? sample.conf : D.worlds ?? new Uint8Array(1)
    const idxOf = (i: number) => sample ? sample.idx[i] : M.decode(csp, i)
    const tested = Math.max(0, Math.round(n * s.t.gt))
    const sols = sample ? 0 : Array.from(conf).filter(c => !c).length
    const top = Math.max(1, ...conf)
    add('worlds', solid({id: 'worlds', label: sample ? 'A sample of 4,096 worlds' : 'Every possible world · ' + fmt(n), color: T.family, n, cols: g.cols, at, size: [g.cols * cell, g.rows * cell], priority: 3,
      gap: g.cols > 40 ? .12 : .08,
      height: i => i >= tested ? .02 : .06 + Math.min(3.2, .3 * conf[i] * (top > 10 ? 10 / top : 1)),
      tint: i => i >= tested ? T.ghost : conf[i] === 0 && cell <= .9 ? T.family : T.rest,
      caption: i => i < tested && cell > .9 ? String(conf[i]) : '',
      source: 'AIFCA §4.1–4.2',
      detail: i => {
        const a = M.values(csp, idxOf(i)), broken = csp.cons.filter(c => !M.holds(c, a))
        return det(csp.vars.map((v, j) => short(v) + '=' + a[j]).join(', '), broken.length ? broken.length + ' conflict' + (broken.length > 1 ? 's' : '') : 'a solution',
          broken.length ? 'Violates ' + broken.map(c => c.label).join(', ') + '. Height = number of violated constraints.' : 'Satisfies every hard constraint: height zero, marked violet.')
      }}))
    if (!sample) for (let i = 0; i < tested; i++) if (conf[i] === 0) meta.marks.push(['worlds', i]) // drawn over taller neighbours, which hide a zero-height cell
    // local search walk drawn across the field
    if (!sample && s.walkOn) {
      const w = D.walk, k = Math.max(1, Math.round(w.states.length * s.t.walk))
      const p = (idx: number[]): XYZ => {
        const i = M.encode(csp, idx), r = Math.floor(i / g.cols), c = i % g.cols
        return [at[0] - g.cols * cell / 2 + (c + .5) * cell, Y0 + .12 + Math.min(3.2, .3 * conf[i] * (top > 10 ? 10 / top : 1)) + .25, at[2] - g.rows * cell / 2 + (r + .5) * cell]
      }
      const from = Math.max(0, k - 24)
      meta.walkLine = {points: w.states.slice(from, k).map(p), color: 'family', width: 2.4, gaps: w.restarts.filter(r => r < k && r > from).map(r => r - from)}
    }
    meta.status.worlds = fmt(D.count) + ' total assignments (' + csp.dom.map(d => d.length).join(' × ') + ')' + (sample ? '' : '  ·  ' + sols + ' solution' + (sols === 1 ? '' : 's') + '  ·  tested ' + fmt(tested))
  }

  // ---------------------------------------------------------------- 3 · backtracking tree (slides 19–22; AIFCA fig. 4.1)
  {
    const bt = D.bt, LIMIT = 360
    const nodes = bt.nodes.slice(0, LIMIT), depth = csp.vars.length
    const shown = Math.max(1, Math.round(nodes.length * s.t.bt))
    const levels = range(depth + 1).map(d => nodes.map((nd, i) => [nd, i] as const).filter(([nd]) => nd.depth === d))
    const slot = new Map<number, [string, number]>()
    const top = 10, gap = depth ? 8.8 / depth : 1, cx = 27, z = 6
    levels.forEach((lv, d) => {
      if (!lv.length) return
      const cw = Math.min(2.4, 20 / lv.length), id = 'bt-' + d
      lv.forEach(([, i], j) => slot.set(i, [id, j]))
      add('tree', solid({id, label: d ? '' : 'Search tree · ' + D.order[0].split('  (')[0], color: T.family, n: lv.length, cols: lv.length, plane: 'xy',
        at: [cx, top - d * gap, z], size: [cw * lv.length, Math.min(1.1, gap * .5)], gap: lv.length > 30 ? .18 : .12, priority: d ? 0 : 2,
        height: j => { const i = lv[j][1]; return i >= shown ? .02 : nodes[i].status === 'fail' ? .08 : .5 },
        tint: j => { const i = lv[j][1], nd = nodes[i]; return i >= shown || nd.status === 'fail' ? T.ghost : T.rest },
        caption: j => { const nd = nodes[lv[j][1]]; return d ? short(csp.vars[nd.var]) + '=' + valText(nd.val) : '{ }' },
        source: 'Slides 19–22 · AIFCA fig. 4.1',
        detail: j => {
          const i = lv[j][1], nd = nodes[i]
          if (!d) return det('root', 'empty assignment', 'solve({}) starts here; each level assigns the next variable in the order ' + D.order[1].map(v => short(csp.vars[v])).join(', ') + '.')
          const path: string[] = []
          for (let k = i; k > 0; k = nodes[k].parent) path.unshift(short(csp.vars[nodes[k].var]) + '=' + nodes[k].val)
          const inputs: Ref[] = []
          for (let k = nodes[i].parent; k > 0; k = nodes[k].parent) { const sl = slot.get(k); if (sl) inputs.push({id: sl[0], index: sl[1]}) }
          return det(path.join(', '), i >= shown ? 'not yet visited' : nd.status === 'fail' ? 'fails ' + nd.broken : nd.status === 'sol' ? 'solution' + (i === bt.first ? ' (the first found)' : '') : 'consistent so far',
            'Node ' + i + ' in depth-first order. ' + (nd.checks ? nd.checks + ' constraint' + (nd.checks > 1 ? 's' : '') + ' became checkable here.' : 'No constraint is fully assigned yet, so nothing can fail.') + (nd.status === 'fail' ? ' Every extension of this partial assignment is pruned.' : ''), inputs)
        }}))
    })
    nodes.forEach((nd, i) => {
      if (i === 0) return
      const a = slot.get(nd.parent), b = slot.get(i)
      if (a && b) meta.edges.push([a[0], a[1], b[0], b[1], i < shown])
      if (b && nd.status === 'fail' && i < shown) meta.fails.push(b)
      if (b && nd.status === 'sol' && i < shown) meta.marks.push(b)
    })
    meta.status.tree = D.order[0].split('  (')[0] + '  ·  ' + fmt(bt.nodes.length - 1) + (bt.truncated ? '+' : '') + ' assignments tried  ·  ' + fmt(bt.checks) + ' constraint checks  ·  ' + bt.solutions.length + ' solution' + (bt.solutions.length === 1 ? '' : 's') + (bt.first > 0 ? '  ·  first found at node ' + bt.first : '') + (bt.nodes.length > LIMIT ? '  ·  first ' + LIMIT + ' nodes drawn' : '')
  }

  // ---------------------------------------------------------------- 4 · constraint network + GAC (slides 18, 24–30; AIFCA §4.3)
  {
    const g = D.gac, steps = g.steps, n = csp.vars.length
    const k = Math.min(steps.length, Math.round(steps.length * s.t.gac)) // steps applied
    const dom = k ? steps[k - 1].dom : csp.dom
    const queue: M.Arc[] = k ? steps[k - 1].queue : M.allArcs(csp)
    const cur = k ? steps[k - 1] : undefined
    const flat = csp.key.startsWith('sudoku') || csp.key.startsWith('crossword') // candidates as pencil marks, read from above
    const W = flat ? 20 : 28, x0 = -W / 2, z0 = flat ? -1.2 : .4, Dp = flat ? 18 : 13.5
    const plan = csp.plan ?? range(n).map(i => [.5 + .44 * Math.sin(i * 2 * Math.PI / n), .52 - .46 * Math.cos(i * 2 * Math.PI / n)] as [number, number])
    const P = (p: [number, number]): [number, number] => [x0 + p[0] * W, z0 + p[1] * Dp]
    const dmax = Math.max(...csp.dom.map(d => d.length), 1)
    const tile = Math.min(2.2, 8.8 / dmax), tw = n > 9 ? 1.8 : 2.8
    const removedAt = (v: number, val: M.V) => { for (let j = 0; j < k; j++) if (steps[j].arc[0] === v && steps[j].removed.includes(val)) return j; return -1 }
    range(n).forEach(v => {
      const [x, z] = P(plan[v]), d = csp.dom[v]
      const fc = d.length > 4 ? 3 : 2, fw = d.length > 4 ? 1.5 : 1.15, fd = d.length > 4 ? .6 : 1.15
      const fs: [number, number] = [fc * fw, Math.max(1, Math.ceil(d.length / fc)) * fd]
      add('net', solid({id: 'pl-' + v, label: '', color: T.family, n: 1, tint: () => T.violet(.45), at: [x, .14, z], size: flat ? [fs[0] + .4, fs[1] + .4] : [tw + .7, 1.6], cols: 1, thickness: .28,
        detail: () => det('variable ' + csp.vars[v], 'dom = {' + dom[v].join(', ') + '}', 'A variable node of the constraint network (AIFCA draws it as an oval). One arc joins it to each constraint whose scope contains ' + csp.vars[v] + '.')}))
      if (!d.length) return
      add('net', solid({id: 'var-' + v, label: flat ? '' : short(csp.vars[v]), color: T.family, n: d.length, priority: 4,
        ...(flat ? {cols: fc, at: [x, .28, z] as XYZ, size: fs, gap: .12, height: (j: number) => dom[v].includes(d[j]) ? .55 : .05}
          : {cols: 1, plane: 'xy' as const, at: [x, .28 + d.length * tile / 2, z - .3] as XYZ, size: [tw, d.length * tile] as [number, number], gap: .1, height: (j: number) => dom[v].includes(d[j]) ? .7 : .1}),
        tint: j => dom[v].includes(d[j]) ? T.rest : T.ghost,
        caption: j => flat && d.length > 4 && !dom[v].includes(d[j]) ? '' : valText(d[j]),
        detail: j => {
          const val = d[j], at = removedAt(v, val)
          if (at >= 0) {
            const st = steps[at]
            const con = csp.cons[st.arc[1]]
            return det(csp.vars[v] + ' = ' + val, 'pruned at step ' + (at + 1), con.scope.length === 1 ? 'The unary constraint ' + con.label + ' rules it out (domain consistency): revising ' + M.arcName(csp, st.arc) + ' removed it.' :
              'Revising ' + M.arcName(csp, st.arc) + ' found no values for the other variables of ' + con.label + ' that work with ' + csp.vars[v] + ' = ' + val + ', so it can never appear in a solution.', undefined, 'Slides 25–26')
          }
          // a witness for every constraint on v: the tiles that support this value
          const inputs: Ref[] = [], why: string[] = []
          csp.cons.forEach(c => {
            if (!c.scope.includes(v) || c.scope.length < 2) return
            const others = c.scope.filter(o => o !== v), a: M.V[] = []
            a[v] = val
            const rec = (i: number): boolean => {
              if (i === others.length) return M.holds(c, a)
              for (const w of dom[others[i]]) { a[others[i]] = w; if (rec(i + 1)) return true }
              return false
            }
            if (rec(0)) {
              others.forEach(o => { const jj = csp.dom[o].indexOf(a[o]); if (jj >= 0) inputs.push({id: 'var-' + o, index: jj}) })
              why.push(c.label + ' with ' + others.map(o => short(csp.vars[o]) + '=' + a[o]).join(', '))
            } else why.push(c.label + ': no support (this arc is not yet consistent)')
          })
          return det(csp.vars[v] + ' = ' + val, 'still in the domain', why.length ? 'Support: ' + why.join(' · ') + '. Yellow outlines show the supporting values.' : 'No binary or larger constraint mentions ' + csp.vars[v] + '.', inputs)
        }}))
      dom[v].length || meta.notes.push([[x, flat ? 1.2 : d.length * tile + .9, z], 'empty domain', 'error', 'pl-' + v])
      d.forEach((val, j) => { if (!dom[v].includes(val)) meta.struck.push(['var-' + v, j]) })
    })
    csp.cons.forEach((c, kk) => {
      const pts = c.scope.map(v => plan[v])
      let p: [number, number] = csp.conPlan?.[c.id] ?? [pts.reduce((s, q) => s + q[0], 0) / pts.length, pts.reduce((s, q) => s + q[1], 0) / pts.length]
      if (!csp.conPlan?.[c.id] && c.scope.length === 1) p = [p[0], p[1] + .14]
      if (!csp.conPlan?.[c.id] && c.scope.length === 2 && csp.key.startsWith('five')) p = [p[0] * .9 + .05, p[1] * .9 + .05]
      const [x, z] = P(p), wid = flat ? Math.max(2.4, c.label.length * .36) : Math.max(2.9, c.label.length * .5)
      const viol = !c.scope.every(v => dom[v].length) ? 'some domain in its scope is empty' : ''
      add('net', solid({id: 'con-' + kk, label: '', color: T.family, n: 1, tint: () => T.rest, at: [x, .13, z], size: [wid, flat ? .78 : 1], cols: 1, thickness: .26,
        caption: () => c.label, priority: 1,
        detail: () => det('constraint ' + c.label, c.scope.length === 1 ? 'unary' : c.scope.length === 2 ? 'binary' : c.scope.length + '-ary',
          (csp.key.startsWith('sudoku') && c.scope.length === 4 ? 'All different. ' : '') + 'Scope {' + c.scope.map(v => csp.vars[v]).join(', ') + '}. A constraint node of the bipartite network; it has ' + c.scope.length + ' arc' + (c.scope.length > 1 ? 's' : '') + ', one per variable in its scope. ' + viol,
          c.scope.map(v => ({id: 'pl-' + v})), c.source)}))
      c.scope.forEach(v => paths.push({id: 'arc-' + v + '-' + kk, from: {id: 'pl-' + v}, to: {id: 'con-' + kk}, color: T.family, strength: .9,
        label: '⟨' + csp.vars[v] + ', ' + c.label + '⟩',
        detail: () => det('arc ⟨' + csp.vars[v] + ', ' + c.label + '⟩', queue.some(q => q[0] === v && q[1] === kk) ? 'on the to-do list' : 'consistent',
          'Arc consistent when every value left in dom(' + csp.vars[v] + ') has values of the other variables of ' + c.label + ' that satisfy it.')}))
    })
    meta.zones.net.push(...paths.map(p => p.id))
    if (cur) meta.active = ['pl-' + cur.arc[0], 'con-' + cur.arc[1]]
    // the to-do list, standing cards in front of the network
    const cols = Math.min(8, Math.max(1, queue.length)), rowsQ = Math.ceil(Math.max(1, queue.length) / cols)
    const cardW = flat ? 2.45 : 3.3, rh = flat ? .84 : 1.1, zq = z0 + Math.max(...plan.map(q => q[1]), ...Object.values(csp.conPlan ?? {}).map(q => q[1])) * Dp + 4.4 + (flat ? 0 : 1.2 * (Math.ceil(M.allArcs(csp).length / 8) - 1)), xq = x0 + W / 2
    add('net', solid({id: 'todo', label: 'to-do list · ' + queue.length + ' arc' + (queue.length === 1 ? '' : 's'), color: T.family, n: Math.max(1, queue.length), cols, plane: flat ? 'xz' : 'xy', priority: 3,
      at: flat ? [xq, 0, zq + rowsQ * rh / 2] : [xq, .25 + rowsQ * rh / 2, zq], size: [cols * cardW, rowsQ * rh], gap: .1,
      height: () => queue.length ? .25 : .05,
      tint: () => T.rest,
      caption: i => queue.length ? short(csp.vars[queue[i][0]]) + ' · ' + csp.cons[queue[i][1]].label : 'empty: arc consistent',
      source: 'Slide 27 · AIFCA fig. 4.4',
      detail: i => queue.length ? det(M.arcName(csp, queue[i]), i === 0 ? 'next to be revised' : 'position ' + (i + 1), 'Arcs that may be inconsistent. GAC pops one, prunes unsupported values of its variable, and if anything was pruned puts back the other arcs ⟨Z, c′⟩ with c′ ≠ c that share the variable.') :
        det('to-do list', 'empty', 'GAC has stopped: every arc is consistent. ' + ({empty: 'A domain is empty, so there is no solution.', unique: 'Every domain is a singleton: a unique solution.', open: 'Some domains still have several values: search (splitting) is needed.'} as Record<string, string>)[M.outcome(dom)])}))
    const verdict = ({empty: 'an empty domain → no solution', unique: 'all singletons → unique solution', open: 'several values left → split or search'} as Record<string, string>)[M.outcome(dom)]
    add('net', solid({id: 'revise', label: '', color: T.family, n: 1, cols: 1, plane: flat ? 'xz' : 'xy', tint: () => T.rest, at: flat ? [xq, 0, zq - .9] : [xq, .8, zq + 1.7], size: [Math.max(flat ? 17 : 16, cols * cardW * .8), flat ? .8 : 1.05], thickness: flat ? .2 : .3,
      caption: () => cur ? 'step ' + k + ' · ' + short(csp.vars[cur.arc[0]]) + ' · ' + csp.cons[cur.arc[1]].label + (cur.removed.length ? ' → removed ' + cur.removed.join(', ') + (cur.added.length ? ' · re-queued ' + cur.added.length : '') : ' → no change') : queue.length ? 'all ' + queue.length + ' arcs queued' : 'nothing to revise',
      detail: () => cur ? det('step ' + k + ' of ' + steps.length, cur.removed.length ? 'pruned ' + cur.removed.join(', ') : 'consistent already',
        'Revised ' + M.arcName(csp, cur.arc) + ' with ' + cur.checks + ' tuple checks. ' + (cur.added.length ? 'Added back to the to-do list: ' + cur.added.map(a => M.arcName(csp, a)).join(', ') + '.' : 'Nothing added.')) : det('GAC', 'not started', 'Every arc starts on the to-do list.')}))
    meta.status.net = 'GAC step ' + k + ' / ' + steps.length + '  ·  ' + fmt(g.checks) + ' tuple checks in all  ·  ' + (k === steps.length ? 'result: ' + verdict : queue.length + ' arcs on the to-do list') + '  ·  domains ' + dom.map(domText).join(' | ')
  }

  // ---------------------------------------------------------------- 5 · splitting and elimination (slides 30–31; AIFCA §4.4–4.5)
  {
    const sp = D.split, nodes = sp.nodes.slice(0, 40), shown = Math.max(1, Math.round(nodes.length * s.t.sp))
    const maxD = Math.max(...nodes.map(n => n.depth))
    const slot = new Map<number, [string, number]>()
    const top = 9, gap = maxD ? Math.min(2, 6 / maxD) : 1, cx = -22, z = 2
    range(maxD + 1).forEach(d => {
      const lv = nodes.map((nd, i) => [nd, i] as const).filter(([nd]) => nd.depth === d)
      if (!lv.length) return
      const cw = Math.min(3.6, 12 / lv.length), id = 'sp-' + d
      lv.forEach(([, i], j) => slot.set(i, [id, j]))
      add('split', solid({id, label: d ? '' : 'Split + GAC', color: T.family, n: lv.length, cols: lv.length, plane: 'xy', priority: d ? 0 : 2,
        at: [cx, top - d * gap, z], size: [cw * lv.length, .8], gap: .12,
        height: j => lv[j][1] >= shown ? .02 : nodes[lv[j][1]].status === 'fail' ? .08 : .45,
        tint: j => { const nd = nodes[lv[j][1]]; return lv[j][1] >= shown || nd.status === 'fail' ? T.ghost : T.rest },
        caption: j => { const nd = nodes[lv[j][1]]; return (d ? short(csp.vars[nd.var]) + '∈' + domText(nd.part) + ' ' : '') + (csp.vars.length <= 5 ? nd.dom.map(domText).join('|') : '') },
        source: 'Slide 30 · AIFCA fig. 4.6',
        detail: j => {
          const i = lv[j][1], nd = nodes[i]
          return det(d ? 'case ' + csp.vars[nd.var] + ' ∈ {' + nd.part.join(', ') + '}' : 'root: GAC on the whole problem', nd.status === 'fail' ? 'a domain became empty' : nd.status === 'sol' ? 'solution' : 'split on the next variable',
            'Domains after GAC: ' + csp.vars.map((v, k) => short(v) + '={' + nd.dom[k].join(',') + '}').join(' ') + ' · ' + nd.revisions + ' arc revisions.')
        }}), 'sptree')
    })
    nodes.forEach((nd, i) => {
      if (i === 0) return
      const a = slot.get(nd.parent), b = slot.get(i)
      if (a && b) meta.edges.push([a[0], a[1], b[0], b[1], i < shown])
      if (b && nd.status === 'fail' && i < shown) meta.fails.push(b)
      if (b && nd.status === 'sol' && i < shown) meta.marks.push(b)
    })
    meta.status.split = (s.halves ? 'Halves (AIFCA)' : 'One value per branch (slide 30)') + '  ·  ' + sp.nodes.length + ' case' + (sp.nodes.length === 1 ? '' : 's') + ' · ' + fmt(sp.revisions) + ' arc revisions · ' + sp.solutions.length + ' solution' + (sp.solutions.length === 1 ? '' : 's')
    // variable elimination tables
    const ve = D.ve
    let x = -37
    const vz = 8 // back edge of the tables, which lie on the floor and read from above
    const first = ve.steps[0]
    if (first && first.R.scope.length && first.R.rows.length) {
      const R0 = first.R, ar = R0.scope.length, rows = Math.min(10, R0.rows.length), cw = csp.key.startsWith('crossword') ? 1.3 : 1, wd = ar * cw
      const vals = R0.rows.slice(0, rows).flat(), name = 'join(' + R0.scope.map(v => short(csp.vars[v])).join(',') + ')'
      add('split', solid({id: 've-join', label: '', color: T.family, n: vals.length, cols: ar, priority: 1,
        at: [x + wd / 2, 0, vz + rows * .29], size: [wd, rows * .58], gap: .08, tint: () => T.rest, height: () => .1,
        caption: i => valText(vals[i]), source: 'AIFCA ex. 4.22',
        detail: () => det('join before eliminating ' + csp.vars[first.x], R0.rows.length + ' row' + (R0.rows.length === 1 ? '' : 's') + ' on (' + R0.scope.map(v => csp.vars[v]).join(', ') + ')',
          'The join of ' + (first.joined.length ? first.joined.join(', ') : 'the domain of ' + csp.vars[first.x]) + ': every combination the constraints on ' + csp.vars[first.x] + ' allow. Projecting ' + csp.vars[first.x] + ' out of it gives the next table.' + (R0.rows.length > rows ? ' First ' + rows + ' rows drawn.' : ''))}), 've')
      meta.notes.push([[x + wd / 2, .3, vz - .45], name, 'ink', 've-join'])
      x += wd + 1.05
    }
    ve.steps.forEach((st, j) => {
      const nr = st.NR, arity = Math.max(1, nr.scope.length), rows = Math.min(10, Math.max(1, nr.rows.length))
      const cw = csp.key.startsWith('crossword') ? 1.3 : 1, wd = arity * cw
      if (x + wd > -16) return
      const vals = nr.scope.length && nr.rows.length ? nr.rows.slice(0, rows).flat() : ['—']
      const id = 've-' + j, name = nr.scope.length ? 'c' + (j + 1) + '(' + nr.scope.map(v => short(csp.vars[v])).join(',') + ')' : 'no variables left'
      add('split', solid({id, label: 'drop ' + short(csp.vars[st.x]), color: T.family, n: vals.length, cols: nr.scope.length && nr.rows.length ? arity : 1, priority: 1,
        at: [x + wd / 2, 0, vz + rows * .29], size: [wd, rows * .58], gap: .08, tint: () => T.rest, height: () => .18,
        caption: i => valText(vals[i]),
        source: 'AIFCA fig. 4.7',
        detail: () => det('eliminate ' + csp.vars[st.x], name + ' · ' + nr.rows.length + ' row' + (nr.rows.length === 1 ? '' : 's'),
          'Join ' + (st.joined.length ? st.joined.join(', ') : 'the domain of ' + csp.vars[st.x]) + ' into a ' + st.R.scope.length + '-variable relation of ' + st.R.rows.length + ' rows, then project ' + csp.vars[st.x] + ' away. ' + (nr.rows.length > rows ? 'First ' + rows + ' rows drawn.' : ''))}), 've')
      meta.notes.push([[x + wd / 2, .3, vz - .45], name, 'ink', id])
      x += wd + 1.05
    })
    meta.status.ve = D.veOrder[0].split('  (')[0] + '  ·  largest new constraint has ' + Math.max(0, ...ve.steps.map(s2 => s2.NR.scope.length)) + ' variables' + (ve.solutions ? '  ·  ' + ve.solutions.length + ' solution' + (ve.solutions.length === 1 ? '' : 's') + ' recovered' : '  ·  table too large')
    // the scoreboard: assignments tried by each method on the same problem
    const lsRuns = s.t.walk >= 0 ? scoreLocal(s) : null
    const work = [D.count, D.bt.nodes.length - 1, D.split.nodes.length, lsRuns ?? 0]
    const names = ['generate & test · total assignments', 'backtracking · partial assignments', 'GAC + splitting · cases', 'local search · median steps']
    add('split', {id: 'score', label: 'Assignments tried', color: T.family, quantity: 'rest', values: work, cols: 4, at: [-33, 0, 3], size: [8, 2.4], gap: .4, priority: 3,
      height: (_, v) => .2 + .9 * Math.log10(Math.max(1, v)),
      caption: (i, v) => i === 3 && lsRuns === null ? 'none' : v >= 1e6 ? (v / 1e6).toFixed(v >= 1e8 ? 0 : 1) + 'M' : fmt(v),
      detail: i => det(names[i], i === 3 && lsRuns === null ? 'did not solve' : fmt(work[i]), [
        'Every total assignment is generated and tested (to enumerate all solutions): the product of the domain sizes.',
        'Nodes of the depth-first tree for the order “' + D.order[0].split('  (')[0] + '” (finding all solutions).' + (D.bt.truncated ? ' Stopped at the node limit.' : ''),
        'Cases in the splitting tree; GAC also did ' + fmt(D.split.revisions) + ' arc revisions inside them.',
        'Median number of one-variable changes over ' + runtimes(s)[1].runs + ' runs of any-conflict local search (each capped at 1000 steps). Local search cannot prove there is no solution.'][i] + ' Bar height is logarithmic.')}, 'score')
    ;['test all', 'backtrack', 'GAC+split', 'local'].forEach((nm, i) => meta.notes.push([[-37 + (i + .5) * 2, -.05, 3 + 1.75], nm, 'ink', 'score']))
    meta.status.score = names.map((nm, i) => nm.split(' · ')[0] + ' ' + (i === 3 && lsRuns === null ? '—' : fmt(work[i]))).join('  ·  ')
  }

  // ---------------------------------------------------------------- 6 · local search lab (AIFCA §4.6–4.8)
  {
    const rt = s.t.walk >= 0 ? runtimes(s) : null
    const kinds = ['greedy', 'any-conflict', 'mix ½', 'annealing']
    if (rt) add('lab', {id: 'rtd', label: 'Run-time distributions', color: T.family, quantity: 'rest', values: rt.flatMap(r => r.shares), cols: M.BUCKETS.length,
      at: [-26.5, Y0, -13.4], size: [11, 5.2], gap: .22, priority: 3,
      height: (_, v) => .04 + 3 * v,
      caption: (_, v) => Math.round(v * 100) + '%',
      source: 'AIFCA §4.6.4, fig. 4.10 setup',
      detail: i => { const a = Math.floor(i / M.BUCKETS.length), b = i % M.BUCKETS.length
        return det(kinds[a] + ' · within ' + M.BUCKETS[b] + ' step' + (b ? 's' : ''), Math.round(rt[a].shares[b] * 1000) / 10 + '% of ' + rt[a].runs + ' runs solved',
          'A cumulative curve read along a row: the share of independent runs that reached zero conflicts within that many steps. ' + (rt[a].median === null ? 'Fewer than half the runs ever solve it.' : 'Median ' + rt[a].median + ' steps.')) }}, 'rtd')
    if (rt) {
      add('lab', solid({id: 'rtd-names', label: '', color: T.family, n: 4, cols: 1, tint: () => T.rest, at: [-33.6, Y0, -13.4], size: [2.9, 5.2], gap: .22, thickness: .08,
        caption: i => kinds[i],
        detail: i => det(kinds[i], Math.round(rt[i].solved * 100) + '% solved within 1000 steps', ['Two-stage greedy: a variable in the most conflicts, then its best other value.', 'Any-conflict: a random variable from a random violated constraint, then its best other value.', 'Half greedy steps, half any-conflict steps.', 'Simulated annealing from T = 3, cooling ×0.995 per step.'][i])}), 'rtd')
      M.BUCKETS.forEach((b, j) => { if ([0, 3, 6, 9].includes(j)) meta.notes.push([[-26.5 - 5.5 + (j + .5) * 1.1, Y0 + .05, -13.4 + 3.1], '≤' + b + ' steps', 'ink', 'rtd']) })
    }
    const temps = [10, 1, .25, .1]
    add('lab', {id: 'anneal', label: 'Accept a worse step', color: T.family, quantity: 'rest', values: temps.flatMap(t => [1, 2, 3].map(k => M.accept(k, t))), cols: 3,
      at: [-17.9, Y0, -13.4], size: [3.9, 5.2], gap: .25, priority: 2,
      height: (_, v) => .04 + 3 * v,
      caption: (_, v) => v >= .01 ? v.toFixed(2) : v.toExponential(0),
      source: 'AIFCA table 4.1',
      detail: i => det('T = ' + temps[Math.floor(i / 3)] + ', ' + (i % 3 + 1) + ' worse', 'p = ' + M.accept(i % 3 + 1, temps[Math.floor(i / 3)]).toPrecision(3),
        'Simulated annealing accepts a step that adds Δh conflicts with probability e^(−Δh/T). Rows run hot (T = 10) to cold (T = 0.1).')}, 'rtd')
    temps.forEach((t, a) => meta.notes.push([[-17.9 + 2.6, Y0 + .1, -13.4 - 2.6 + (a + .5) * 1.3], 'T=' + t, 'ink', 'anneal']))
    ;[1, 2, 3].forEach(k => meta.notes.push([[-17.9 - 1.95 + (k - .5) * 1.3, Y0 + .05, -13.4 + 3.1], 'Δh=' + k, 'ink', 'anneal']))
    // soft constraints, example 4.30
    const bb = D.soft
    Object.entries(M.soft).forEach(([name, c], j) => {
      const vals = c.rows.flat()
      add('lab', solid({id: 'soft-' + name, label: name + '(' + c.scope.join(',') + ')', color: T.family, n: vals.length, cols: 3, plane: 'xy', priority: 1,
        at: [-31 + j * 3.6, Y0 + .25 + c.rows.length * .25, -7.6], size: [2.4, c.rows.length * .5], gap: .1, height: () => .16,
        tint: i => i % 3 === 2 ? T.rest : T.rest,
        caption: i => String(vals[i]),
        source: 'AIFCA ex. 4.30',
        detail: i => { const r = c.rows[Math.floor(i / 3)]
          return det(name + '(' + c.scope[0] + '=' + r[0] + ', ' + c.scope[1] + '=' + r[1] + ')', 'cost ' + r[2],
            'A soft constraint maps each assignment of its scope to a cost. The objective is the sum of the four costs; branch and bound finds the minimum ' + bb.bound + ' at A=' + bb.best!.A + ', B=' + bb.best!.B + ', C=' + bb.best!.C + ', D=' + bb.best!.D + ' after ' + bb.nodes + ' nodes (of ' + (1 + 2 + 6 + 12 + 24) + ').') }}), 'soft')
    })
    meta.status.lab = rt ? kinds.map((k, i) => k + ' ' + Math.round(rt[i].solved * 100) + '%').join('  ·  ') + ' solved within 1000 steps (' + rt[0].runs + ' runs each)' : ''
  }
  let front = 14
  for (const b of blocks) if (b.at[2] > -4 && b.id !== 'floor') front = Math.max(front, b.at[2] + (b.plane === 'xy' ? .6 : b.size[1] / 2))
  floor.size = [78, front + 2.6 + 4.75]; floor.at = [0, -.03, (front + 2.6 - 4.75) / 2]
  meta.front = front + 1.5
  // Cell captions are painted by the overlay at 13 px, fitted to each face as it is seen.
  for (const b of blocks) if (b.caption) { meta.caps[b.id] = b.caption; b.caption = () => '' }
  return {blocks, paths, meta, D}
}

/** Median steps of any-conflict local search for the scoreboard. */
function scoreLocal(s: State) {
  const r = runtimes(s)[1]
  return r.median
}
export type Built = ReturnType<typeof build>
