// Live TypeScript against the numpy reference. Run from maps/: node cs640/12-neural-networks/sim/check.ts
import {readFileSync} from 'node:fs'
import {ACTS, act, shallow, shallow2, backprop, gdStep, regionTable, regions1d, patterns2, chord, maxError, target, net1,
  composeWeights, sawK, paramCount, zaslavsky, shallowParams, deepParams, layerParams} from '../src/model.ts'
const D = JSON.parse(readFileSync(new URL('../data/nn.json', import.meta.url), 'utf8'))
let n = 0
function near(a: number, b: number, what: string, tol = 1e-5) {
  if (!(Math.abs(a - b) <= tol)) throw Error(what + ': ' + a + ' vs ' + b)
  n++
}
function same(a: unknown, b: unknown, what: string) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(what + ': ' + JSON.stringify(a) + ' vs ' + JSON.stringify(b))
  n++
}
// activations
ACTS.forEach(a => D.acts.z.forEach((z: number, i: number) => near(act(a, z), D.acts.values[a][i], 'act ' + a)))
// the shallow network of Fig. 3.3 for every activation
const S = D.shallow
for (const a of ACTS) S.x.forEach((x: number, i: number) => near(shallow(x, a, S.theta, S.phi).y, S.by_act[a][i], 'y ' + a + ' @' + x))
S.x.forEach((x: number, i: number) => {
  const r = shallow(x, 'relu', S.theta, S.phi)
  for (let d = 0; d < 3; d++) {near(r.z[d], S.z[d][i], 'z'); near(r.h[d], S.h[d][i], 'h'); near(r.w[d], S.w[d][i], 'w')}
})
const tab = regionTable(S.theta, S.phi, 'relu', 0, 2)
tab.joints.forEach((j, i) => near(j, S.joints[i], 'joint'))
tab.rows.forEach((r, i) => {same(r.mask, S.masks[i], 'mask'); near(r.slope, S.slopes[i], 'slope', 1e-6); near(r.intercept, S.intercepts[i], 'intercept', 1e-6)})
same(regions1d(x => shallow(x, 'relu', S.theta, S.phi).y, 0, 2), 4, 'four regions')
same(regions1d(x => shallow(x, 'none', S.theta, S.phi).y, 0, 2), 1, 'no activation: one line')
// backprop and one step
const B = D.backprop, g = backprop(B.x, B.t, 'relu', S.theta, S.phi)
near(g.y, B.y, 'bp y'); near(g.loss, B.loss, 'bp loss'); near(g.dy, B.dy, 'bp dy')
g.dphi.forEach((v, i) => near(v, B.dphi[i], 'dphi' + i)); g.dz.forEach((v, i) => near(v, B.dz[i], 'dz' + i))
g.dtheta.forEach((r, i) => r.forEach((v, j) => near(v, B.dtheta[i][j], 'dtheta' + i + j)))
const st = gdStep(B.x, B.t, 'relu', S.theta, S.phi, B.alpha)
near(shallow(B.x, 'relu', st.theta, st.phi).y, B.y_after, 'y after one step')
// finite differences for every activation that has a derivative
for (const a of ['relu', 'sigmoid', 'tanh', 'leaky', 'square', 'none'] as const) {
  const gg = backprop(.8, .3, a, S.theta, S.phi), e = 1e-6
  for (let i = 0; i < 4; i++) {
    const p = [...S.phi], q = [...S.phi]; p[i] += e; q[i] -= e
    near(((shallow(.8, a, S.theta, p).y - .3) ** 2 - (shallow(.8, a, S.theta, q).y - .3) ** 2) / 2 / e, gg.dphi[i], 'fd phi ' + a, 1e-5)
  }
}
// two inputs
const P = D.plane, G = P.grid.length
P.grid.forEach((x2: number, r: number) => P.grid.forEach((x1: number, c: number) => near(shallow2(x1, x2, 'relu', P.theta, P.phi).y, P.y[r * G + c], 'plane')))
same(patterns2(P.theta, -.25, 1.25).map(p => parseInt(p.key, 2)).sort((a, b) => a - b), P.regions, 'seven patterns')
const X = D.xor
X.grid = P.grid
P.grid.forEach((x2: number, r: number) => P.grid.forEach((x1: number, c: number) => near(shallow2(x1, x2, 'relu', X.theta, X.phi).y, X.y[r * G + c], 'xor surface')))
const acc = X.points.filter((p: number[], i: number) => (shallow2(p[0], p[1], 'relu', X.theta, X.phi).y > .5) === (X.target[i] > .5)).length / X.points.length
same(acc, 1, 'xor accuracy')
// universal approximation
D.ua.x.forEach((x: number, i: number) => near(target(x), D.ua.target[i], 'target'))
for (const k of [1, 3, 10, 20, 40]) {
  const c = chord(k)
  near(maxError(x => shallow(x, 'relu', c.theta, c.phi).y), D.ua.err[k - 1], 'ua err ' + k, 2e-6)
}
// gradient descent runs: final loss recomputed from the saved weights
for (const r of D.gd.runs) {
  const l = D.gd.x.reduce((s: number, x: number, i: number) => s + (shallow(x, 'relu', r.theta, r.phi).y - D.gd.y[i]) ** 2, 0) / D.gd.x.length
  near(l, r.loss, 'gd loss', 2e-6)
}
const c10 = chord(10)
near(D.gd.x.reduce((s: number, x: number, i: number) => s + (shallow(x, 'relu', c10.theta, c10.phi).y - D.gd.y[i]) ** 2, 0) / D.gd.x.length, D.gd.chord_loss, 'chord loss', 2e-7)
// deep
const DP = D.deep
DP.x.forEach((x: number, i: number) => {
  const y1 = net1(x, DP.TA, DP.PA).y
  near(y1, DP.y1[i], 'y1', 1e-4); near(net1(y1, DP.TB, DP.PB).y, DP.y2[i], 'y2', 1e-4)
})
same(regions1d(x => net1(net1(x, DP.TA, DP.PA).y, DP.TB, DP.PB).y, -1, 1), 9, 'nine regions')
const cw = composeWeights(DP.TA, DP.PA, DP.TB)
cw.psi0.forEach((v, i) => near(v, DP.psi0[i], 'psi0')); cw.Psi.forEach((r, i) => r.forEach((v, j) => near(v, DP.Psi[i][j], 'Psi')))
for (const K of [1, 2, 3]) {
  same(regions1d(x => sawK(x, K), 0, 1, 200001), DP.saw_regions[K - 1], 'saw regions ' + K)
  for (let i = 0; i <= 256; i += 16) near(sawK(i / 256, K), DP.saw[K][i], 'saw ' + K, 2e-5)
}
// counts
same([paramCount(1, 3, 1), paramCount(1, 4, 2), paramCount(2, 3, 1), paramCount(3, 3, 2)], [10, 18, 13, 20], 'param counts')
same([zaslavsky(3, 2), zaslavsky(5, 2), zaslavsky(3, 3), zaslavsky(3, 1)], [7, 16, 8, 4], 'zaslavsky')
same([shallowParams(95), deepParams(10, 5), deepParams(5, 10)], [286, 286, 471], 'params per depth')
same([layerParams([3, 4, 2, 3, 2]), layerParams([5, 20, 10, 7, 4])], [43, 439], 'Fig. 4.6 and P4.4')
console.log(n + ' checks passed')
