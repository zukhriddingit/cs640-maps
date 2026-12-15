// Compare the live TypeScript solvers with the Python reference (sim/run.py).
// Run from maps/cs640/02-constraint-satisfaction:  node sim/check.mjs
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as M from '../src/csp.ts'
const ref = JSON.parse(readFileSync(new URL('../data/reference.json', import.meta.url)))
const maze = JSON.parse(readFileSync(new URL('../data/maze.json', import.meta.url)))
const eq = assert.deepEqual
const sortRows = a => [...a].map(r => r.map(String)).sort((p, q) => p.join(' ').localeCompare(q.join(' '), undefined, {numeric: true}))
const keys = M.presets.map(p => p().key)
const P = k => M.build(keys.indexOf(k), M.emptyEdits())

for (const k of ['courier', 'chain', 'triangle', 'five']) {
  const csp = P(k), r = ref[k]
  const g = M.gac(csp)
  eq(g.dom, r.gac, k + ' gac')
  eq(M.gac(csp, undefined, undefined, false).dom, r.gac, k + ' gac fifo')
  eq(sortRows(M.solutionsBrute(csp)), sortRows(r.solutions), k + ' brute')
  const bt = M.backtrack(csp, csp.vars.map((_, i) => i))
  eq(bt.nodes.length - 1, r.backtrack, k + ' backtracking nodes')
  eq(sortRows(bt.solutions), sortRows(r.solutions))
  const sp = M.splitSolve(csp)
  eq(sp.nodes.length, r.split, k + ' split nodes'); eq(sortRows(sp.solutions), sortRows(r.solutions))
  eq(M.splitSolve(csp, false).nodes.length, r.splitValues, k + ' split per value')
  const ve = M.eliminate(csp, csp.vars.map((_, i) => i))
  eq(sortRows(ve.solutions), sortRows(r.solutions), k + ' ve')
  eq(Array.from(M.worlds(csp)), r.worlds, k + ' world conflicts')
  for (const [o, n] of Object.entries(r.orders)) {
    // Python's courier constraint X3>=X2+2 has scope (X2,X3); the node count does not depend on scope order
    eq(M.backtrack(csp, [...o].map(Number)).nodes.length - 1, n, k + ' order ' + o)
  }
}
// AIFCA ex. 4.18 in the book's order
eq(M.gac(P('chain')).steps.map(s => [s.arc[0], s.arc[1], s.removed]), ref.chain.gacTrace.map(t => t.slice(0, 3)))
// ex. 4.22 / 4.23 elimination scopes
const ch = M.eliminate(P('chain'), [1, 0, 2]).steps[0]
eq(ch.NR.scope, [0, 2]); eq(ch.NR.rows, [[1, 3], [1, 4], [2, 4]])
eq(M.eliminate(P('five'), [0, 2, 3, 4, 1]).steps.map(s => [s.x, s.NR.scope, s.R.rows.length, s.NR.rows.length]), ref.veFive.map(s => [s[0], s[2], s[3], s[4]]))
eq(M.eliminate(P('five'), [1, 2, 0, 4, 3]).steps.map(s => [s.x, s.NR.scope, s.R.rows.length, s.NR.rows.length]), ref.veFiveB.map(s => [s[0], s[2], s[3], s[4]]))
// crossword and sudoku
const cw = P('crossword')
eq(M.gac(cw).dom.map(d => d.length), ref.crossword.gac.map(d => d.length))
eq(sortRows(M.backtrack(cw, [0, 1, 2, 3, 4, 5], 1e7).solutions), sortRows(ref.crossword.solutions))
const sd = P('sudoku')
eq(M.SUDOKU_GIVENS, ref.sudoku.givens)
eq(M.gac(sd).dom, ref.sudoku.gac)
eq(M.splitSolve(sd).solutions, [ref.sudoku.solution])
// ex. 4.24 walk evaluations
const five = P('five')
eq(ref.walk.states.map(s => M.conflicts(five, s)), ref.walk.evals)
// table 4.1 and restarts
for (const [T, ps] of Object.entries(ref.anneal)) ps.forEach((p, i) => assert(Math.abs(M.accept(i + 1, Number(T)) - p) < 1e-12))
for (const [key, v] of Object.entries(ref.restart)) { const [p, n] = key.split(',').map(Number); assert(Math.abs(M.restartSuccess(p, n) - v) < 1e-12) }
// run-time distributions: same algorithm, different random streams; compare the shape
const any = M.runtime(five, 'any', 400), best = M.runtime(five, 'best', 400)
assert(any.shares.at(-1) > .97 && best.shares.at(-1) < .75, 'any-conflict solves almost all runs; greedy stalls: ' + any.shares.at(-1) + ' ' + best.shares.at(-1))
assert(Math.abs(best.shares.at(-1) - ref.rtd.best.at(-1)) < .1)
// soft constraints
const bb = M.branchBound()
eq(bb.bound, ref.soft.best); eq([bb.best.A, bb.best.B, bb.best.C, bb.best.D], ref.soft.optima[0]); eq(bb.worst, ref.soft.worst)
assert(bb.nodes < 1 + 2 + 6 + 12 + 24, 'branch and bound prunes')
// maze: same expansions as Python for every weight
const walls = Uint8Array.from(maze.walls, c => +c), cols = maze.cols, start = maze.start[0] * cols + maze.start[1], goal = maze.goal[0] * cols + maze.goal[1]
for (const w of [0, 1, 2, 5]) {
  const r = M.astar(walls, maze.rows, cols, start, goal, w)
  const py = JSON.parse(readFileSync(new URL('../data/reference.json', import.meta.url))).maze
  if (py) eq([r.order.length, r.cost], py[String(w)])
}
const a1 = M.astar(walls, maze.rows, cols, start, goal, 1)
eq(a1.cost, maze.optimal)
console.log('all checks passed')
