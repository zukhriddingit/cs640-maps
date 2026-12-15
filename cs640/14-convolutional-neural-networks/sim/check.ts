// Live TypeScript against torch. Run from maps/: node cs640/14-convolutional-neural-networks/sim/check.ts
import {D, N, trained, forward, conv1d, asMatrix, outSize, receptive, convParams, shift, shiftTest, down2, up2, field, AUGMENT} from '../src/model.ts'
let n = 0
const ok = (c: boolean, what: string) => { if (!c) throw Error('FAILED ' + what); n++ }
const close = (a: ArrayLike<number>, b: ArrayLike<number>, tol: number, what: string) => {
  ok(a.length === b.length, what + ' length ' + a.length + ' vs ' + b.length)
  let worst = 0
  for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]))
  ok(worst < tol, what + ' worst ' + worst)
  return worst
}
const W = trained()
let worst = 0
for (const t of D.trace) {
  const f = forward(t.x, W)
  worst = Math.max(worst, close(f.c1.v, t.c1, 2e-5, 'c1'), close(f.p1.v, t.p1, 2e-5, 'p1'), close(f.c2.v, t.c2, 5e-5, 'c2'),
    close(f.p2.v, t.p2, 5e-5, 'p2'), close(f.logits, t.z, 2e-4, 'logits'), close(f.prob, t.p, 2e-5, 'prob'))
  ok(Math.abs(f.prob.reduce((a, b) => a + b, 0) - 1) < 1e-12, 'softmax sums to one')
}
// Accuracy of the live forward on the exported examples.
const right = D.examples.filter(e => forward(e.x, W).top === e.label).length
ok(right >= 28, 'examples ' + right + '/30')
// Slide 20: both kernels, K = 3, stride 1, zero padding.
const sm = conv1d(D.slide20.x, [.33, .33, .33], 1, 1), df = conv1d(D.slide20.x, [-.5, 0, .5], 1, 1)
close(sm.out, D.slide20.smooth, 1e-9, 'slide 20 smooth'); close(df.out, D.slide20.diff, 1e-9, 'slide 20 difference')
// Matrix view equals the sliding view (Fig. 10.4), for several settings.
for (const [s, p, d, K] of [[1, 1, 1, 3], [2, 1, 1, 3], [1, 0, 1, 3], [1, 2, 2, 3], [3, 3, 1, 5], [2, 0, 1, 5]]) {
  const w = Array.from({length: K}, (_, j) => j - 1.3)
  const r = conv1d(D.slide20.x, w, s, p, d), M = asMatrix(12, w, s, p, d)
  ok(r.n === outSize(12, K, s, p, d), 'outSize ' + [s, p, d, K])
  close(M.M.map(row => row.reduce((a, m, j) => a + m * D.slide20.x[j], 0)), r.out, 1e-9, 'matrix ' + [s, p, d, K])
}
ok(outSize(224, 11, 4, 2) === 55 && outSize(55, 3, 2) === 27 && outSize(13, 3, 2) === 6, 'AlexNet sizes')
ok(outSize(40, 3, 2) === 19 && outSize(19, 3, 2) === 9 && outSize(9, 3, 2) === 4, 'MNIST-1D sizes')
// Receptive fields: problems 10.9–10.11, Fig. 10.6 and the tower.
ok(receptive([[3, 1, 1], [3, 1, 1], [3, 1, 1]]).at(-1)!.R === 7, 'P10.9')
ok(receptive([[7, 1, 1], [7, 1, 1], [7, 1, 1]]).at(-1)!.R === 19, 'P10.10')
ok(receptive([[5, 2, 1], [3, 1, 1], [5, 1, 2]]).map(r => r.R).join() === '5,9,25', 'P10.11')
ok(receptive([[3, 1, 1], [3, 1, 1], [3, 2, 1], [3, 1, 1]]).map(r => r.R).join() === '3,5,7,11', 'Fig 10.6')
ok(receptive([[3, 1, 1], [2, 2, 1], [3, 1, 1], [2, 2, 1]]).map(r => r.R).join() === '3,4,8,10', 'tower RF')
for (const [l, R] of [['c1', 3], ['p1', 4], ['c2', 8], ['p2', 10]] as const) ok(field(l, 2, 2).size === R, 'field ' + l)
// A pool2 unit's field contains every input pixel that can change it: perturb outside, nothing moves.
{
  const x = Float64Array.from(D.examples[7].x), f0 = forward(x, W)
  const {clip} = field('p2', 1, 2)
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (r >= clip[0] && r <= clip[1] && c >= clip[2] && c <= clip[3]) continue
    const y = Float64Array.from(x); y[r * N + c] += .7
    for (let ch = 0; ch < 8; ch++) ok(forward(y, W).p2.v[ch * 16 + 6] === f0.p2.v[ch * 16 + 6], 'outside field ' + r + ',' + c)
  }
}
// Parameter counts.
const c1 = convParams(1, 4, 3), c2 = convParams(4, 8, 3)
ok(c1.weights + c1.biases + c2.weights + c2.biases + 1290 === D.runs.cnn.params, 'tower params ' + D.runs.cnn.params)
ok(convParams(3, 10, 5).weights === 750 && convParams(3, 4, 3, 1).weights === 36 && convParams(4, 10, 5, 1).weights === 200, 'P10.8, P10.14')
// Translation: conv1 is equivariant on whole-pixel shifts away from the border; pooling only for even shifts.
{
  const x = D.examples[12].x, f = forward(x, W)
  const t1 = shiftTest(f, forward(shift(x, 1, 0), W), 1, 0)
  ok(t1.rows[0].aligned < 1e-12, 'conv1 equivariant, residual ' + t1.rows[0].aligned)
  ok(Number.isNaN(t1.rows[1].aligned), 'pool1 alignment undefined for odd shift')
  const t2 = shiftTest(f, forward(shift(x, 2, 0), W), 2, 0)
  ok(t2.rows[1].aligned < 1e-12, 'pool1 equivariant for even shift ' + t2.rows[1].aligned)
  ok(t2.rows[0].change > .3, 'conv1 changes under shift')
}
// Pooling and unpooling: max keeps the maxima, unpooling puts them back where they came from.
{
  const p = [1, 3, 0, 2, 4, 0, 5, 1, 0, 0, 2, 2, 7, 1, 0, 3], d = down2(p), u = up2(d.max, d.arg)
  ok(d.max.join() === '4,5,7,3' && d.sub.join() === '1,0,0,2' && d.mean.join() === '2,2,2,1.75', 'down2')
  ok(u.unpool.filter(v => v).length === 4 && u.dup.slice(0, 4).join() === '4,4,5,5', 'up2')
}
ok(AUGMENT.every(a => a.run(D.examples[0].x).length === N * N), 'augmentations')
console.log(n + ' checks passed; worst |TS − torch| = ' + worst.toExponential(2) + '; examples ' + right + '/30')
