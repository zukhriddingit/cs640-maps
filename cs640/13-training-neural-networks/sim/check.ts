// Live TypeScript against the Python reference. Run from maps/: node cs640/13-training-neural-networks/sim/check.ts
import {readFileSync} from 'node:fs'
import {mulberry, gauss, optimize, linTerm, gaborTerm, lossAt, popLoss, mlpInit, mlpGrad, trainer, trainStep, mlpLoss, deepGrads, type Problem, type Opt} from '../src/model.ts'
const load = (f: string) => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url), 'utf8'))
const R = load('ref.json'), LR = load('lr.json'), G = load('gabor.json'), M = load('mlp.json')
let n = 0, worst = 0
function close(a: number, b: number, tol: number, what: string) {
  const e = Math.abs(a - b) / Math.max(1, Math.abs(b))
  worst = Math.max(worst, e)
  if (!(e <= tol)) throw Error(what + ': ' + a + ' vs ' + b)
  n++
}
const r = mulberry(640)
R.mulberry640.forEach((v: number, i: number) => close(r(), v, 0, 'mulberry ' + i))
const r9 = mulberry(9)
R.gauss9.forEach((v: number, i: number) => close(gauss(r9), v, 1e-15, 'gauss ' + i))
const lin: Problem = {x: LR.x, y: LR.y, term: linTerm}, gab: Problem = {x: G.x, y: G.y, term: gaborTerm}
for (const [a, b, l] of R.linGrid) close(lossAt(lin, a, b), l, 1e-12, 'J grid')
for (const [a, b, l] of R.gaborGrid) close(lossAt(gab, a, b), l, 1e-12, 'Gabor grid')
for (const run of R.runs) {
  const P = run.prob === 'lin' ? lin : gab
  const out = optimize(P, {opt: run.opt as Opt, alpha: run.alpha, batch: run.batch, start: run.start, steps: run.steps, seed: run.seed})
  if (out.n + 1 !== run.path.length) throw Error('length ' + run.opt + ' ' + out.n)
  run.path.forEach((p: number[], t: number) => {close(out.path[2 * t], p[0], run.opt === 'line' ? 1e-6 : 1e-9, run.prob + ' ' + run.opt + ' t' + t); close(out.path[2 * t + 1], p[1], run.opt === 'line' ? 1e-6 : 1e-9, run.prob + ' ' + run.opt + ' t' + t)})
}
R.walkEnds.forEach((e: number[], s: number) => {
  const out = optimize(gab, {opt: 'sgd', alpha: 2, batch: 4, start: G.start, steps: 600, seed: s + 1})
  close(out.path[1200], e[0], 1e-7, 'walker ' + s); close(out.path[1201], e[1], 1e-7, 'walker ' + s)
})
for (const [t, v] of R.pop) close(popLoss(t[0], t[1]), v, 1e-12, 'population loss')
// MLP: same init, same gradient, same 120 full-batch Adam epochs
const net = mlpInit(16, 7)
R.mlp.W0.flat().forEach((v: number, i: number) => close(net.W[0][i], v, 1e-15, 'init W0'))
const X = M.x as number[][], Y = M.y as number[]
const all = X.map((_, i) => i)
const g = mlpGrad(net, X, Y, .001, all)
R.mlp.grad.forEach((v: number, j: number) => close(g.gW[1][3 * 16 + j], v, 1e-10, 'mlp grad'))
const T = trainer(net)
for (let e = 0; e < R.mlp.epochs; e++) {
  trainStep(T, X, Y, {lr: .01, lam: R.mlp.lam, batch: X.length, opt: 'adam'})
  close(mlpLoss(T.net, X, Y), R.mlp.train[e], 1e-8, 'mlp train ' + e)
  close(mlpLoss(T.net, M.vx, M.vy), R.mlp.val[e], 1e-8, 'mlp val ' + e)
}
for (const act of ['sigmoid', 'relu'] as const) {
  const d = deepGrads(10, 32, act, 5)
  d.norms.forEach((v, k) => close(v, R.deep[act][k], 1e-9, 'deep ' + act + ' ' + k))
}
console.log(n + ' comparisons agree; worst relative difference ' + worst.toExponential(2))
