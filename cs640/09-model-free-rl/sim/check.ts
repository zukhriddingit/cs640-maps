// Live TypeScript against the Python reference. Run from maps/: node cs640/09-model-free-rl/sim/check.ts
import {readFileSync} from 'node:fs'
import {rng, cliffWorld, valueIteration, Learner, walkCurves, walkEpisode, certaintyEquivalence, batchMC, batchIterate,
  predictorEpisodes, batchCurves, driveErrors, newOffice, maxBias, checkUpdate, greedyPath, type Method, type Ep} from '../src/rl.ts'
const D = JSON.parse(readFileSync(new URL('../data/reference.json', import.meta.url), 'utf8'))
let n = 0
const close = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b))
function eq(a: unknown, b: unknown, what: string, tol = 0) {
  const fa = (a as number[]).flat?.(9) ?? [a], fb = (b as number[]).flat?.(9) ?? [b]
  if (Array.isArray(a) && Array.isArray(b)) {
    if (fa.length !== fb.length) throw Error(what + ': length ' + fa.length + ' ≠ ' + fb.length)
    fa.forEach((x, i) => {if (typeof x === 'number' ? !close(x, fb[i] as number, tol) : x !== fb[i]) throw Error(what + ' [' + i + ']: ' + x + ' ≠ ' + fb[i])})
  } else if (typeof a === 'number' ? !close(a, b as number, tol) : a !== b) throw Error(what + ': ' + a + ' ≠ ' + b)
  n++
}
const r = rng(1); eq(Array.from({length: 5}, r), D.rng, 'mulberry32 seed 1')
eq(driveErrors('mc'), D.drive.mc, 'drive MC errors'); eq(driveErrors('td'), D.drive.td, 'drive TD errors')
const g = cliffWorld(), vi = valueIteration(g)
eq(Array.from(vi.q), D.vi.q, 'value iteration q*')
for (const m of ['q', 'sarsa', 'expected', 'double'] as Method[]) {
  const L = new Learner(g, {alpha: .5, epsilon: .1, method: m}, rng(42)), log: number[][] = []
  const step = L.step.bind(L)
  L.step = () => {const u = step(); log.push([u.s, u.a, u.r, u.t, u.old, u.target, u.updated]); return u}
  L.run(30)
  const T = D.traces[m]
  eq(L.returns, T.returns, m + ' returns, 30 episodes'); eq(L.lengths, T.lengths, m + ' lengths')
  eq(Array.from({length: L.Q.length}, (_, i) => L.value(i)), T.Q, m + ' final table', 1e-12)
  eq(log.slice(0, 60), T.log, m + ' first 60 updates', 1e-12)
}
const w = walkCurves(.1, .02, 100, 100, 5); eq(w.td, D.walk.td, 'random walk TD curve', 1e-12); eq(w.mc, D.walk.mc, 'random walk MC curve', 1e-12)
const eps = D.batchCheck.eps as Ep[]
eq(certaintyEquivalence(eps, 5), D.batchCheck.ce, 'certainty equivalence', 1e-9); eq(batchMC(eps, 5), D.batchCheck.mc, 'batch MC', 1e-12)
eq(batchIterate(eps, 5, 'td', .002).V, D.batchCheck.iterTD, 'iterated batch TD', 1e-9)
eq(certaintyEquivalence(predictorEpisodes, 2), D.predictor.td, 'predictor TD', 1e-12); eq(batchMC(predictorEpisodes, 2), D.predictor.mc, 'predictor MC')
const b = batchCurves(100, 100, 9); eq(b.td, D.batch.td, 'batch TD curve', 1e-9); eq(b.mc, D.batch.mc, 'batch MC curve', 1e-9)
const o = newOffice(30, 2000, .1, 11); eq(o.td, D.newOffice.td, 'new office TD', 1e-9); eq(o.mc, D.newOffice.mc, 'new office MC', 1e-9)
eq(maxBias(false, 50, 40, 10, .1, .1, 3).left, D.maxbiasSeeded.q, 'max bias Q seeded', 1e-12)
eq(maxBias(true, 50, 40, 10, .1, .1, 3).left, D.maxbiasSeeded.double, 'max bias double seeded', 1e-12)
void walkEpisode
// the checker on the book's numbers: exiting the highway, alpha 1/2, MC target 23 → 19
eq(checkUpdate({method: 'td', alpha: .5, gamma: 1, old: 15, r: 10, next: [10], nextAction: 0, epsilon: 0, final: false}).updated, 17.5, 'checker TD drive')
eq(checkUpdate({method: 'q', alpha: .5, gamma: 1, old: 0, r: -1, next: [-2, -3, -5, -1], nextAction: 0, epsilon: 0, final: false}).updated, -1, 'checker Q')
eq(checkUpdate({method: 'expected', alpha: 1, gamma: 1, old: 0, r: 0, next: [1, 0, 0, 0], nextAction: 0, epsilon: .4, final: false}).updated, .7, 'checker expected (1 − ε) max + ε mean', 1e-12)
eq(greedyPath(g, i => vi.q[i]).path.length, 14, 'optimal path has 13 moves')
console.log(n + ' checks passed')
