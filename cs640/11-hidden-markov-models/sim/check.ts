// Live TypeScript model against the Python reference. Run from maps/:
//   node cs640/11-hidden-markov-models/sim/check.ts
import {readFileSync} from 'node:fs'
import {run, enumerate, baumWelch, countVisible, chainProb, EISNER, type HMM} from '../src/model.ts'
const D = JSON.parse(readFileSync(new URL('../data/hmm.json', import.meta.url), 'utf8'))
let n = 0
function close(a: unknown, b: unknown, what: string, tol = 1e-9) {
  const fa = [a].flat(4) as number[], fb = [b].flat(4) as number[]
  if (fa.length !== fb.length) throw Error(what + ': shape ' + fa.length + ' ≠ ' + fb.length)
  fa.forEach((x, i) => {if (Math.abs(x - fb[i]) > tol * Math.max(1, Math.abs(fb[i]))) throw Error(what + '[' + i + ']: ' + x + ' ≠ ' + fb[i])})
  n++
}
const hmm = (x: {pi: number[], A: number[][], B: number[][]}): HMM => ({pi: x.pi, A: x.A, B: x.B})
function compare(o: number[], ref: any, m: HMM, what: string) {
  const r = run(o, m)
  for (const k of ['alpha', 'pF', 'pb', 'beta', 'v', 'gamma', 'xi'] as const) close(r[k], ref[k], what + ' ' + k)
  close(r.L, ref.L, what + ' L'); close(r.path, ref.path, what + ' path')
  if (ref.paths.length) {
    const e = enumerate(o, m)
    close(e.map(p => p.joint), ref.paths.map((p: any) => p.joint), what + ' joints')
    if (e.map(p => p.name).join() !== ref.paths.map((p: any) => p.q).join()) throw Error(what + ' path names')
    n++
  }
  return r
}
const r = compare([3, 1, 3], D.r313, EISNER, '313')
close(r.alpha[1], [.0404, .069], 'Fig A.5 second column')
close(r.v[1], [.0384, .064], 'Fig A.8 second column')
close(r.L, .028562, 'likelihood of 3 1 3')
if (r.path.join() !== '0,1,0') throw Error('Viterbi of 3 1 3 should be H C H'); n++
compare([1], D.r1, EISNER, 'single 1')
compare(D.diary8.obs, D.diary8.r, EISNER, 'diary8')
// Forward total equals the brute-force sum, and Viterbi equals the brute-force max, for every 4-day diary.
for (let k = 0; k < 81; k++) {
  const o = [0, 1, 2, 3].map(t => Math.floor(k / 3 ** t) % 3 + 1), x = run(o, EISNER), e = enumerate(o, EISNER)
  close(x.L, e.reduce((s, p) => s + p.joint, 0), 'sum ' + o)
  close(x.best, Math.max(...e.map(p => p.joint)), 'max ' + o)
}
// Both forward conventions. Lecture: p_F(0,i) = π_i, p_F(t,j) = Σ_i p_F(t−1,i) b_{i,o_{t−1}} a_ij, L = Σ_i p_F(T,i).
// Book (SLP3): α(t,i) = p_F(t,i) b_{i,o_t}, L = Σ_i α(T−1,i). Pairings: Σ p_F·p_b = L and Σ α·β = L at every t.
close(r.pF[1], [.202, .138], 'lecture p_F(1,·) for 3 1 3')
close(r.pF[2], [.05874, .05066], 'lecture p_F(2,·) for 3 1 3')
close(r.pF[3], [.0166306, .0119314], 'lecture p_F(3,·) for 3 1 3')
for (let k = 0; k < 81; k++) {
  const o = [0, 1, 2, 3].map(t => Math.floor(k / 3 ** t) % 3 + 1), x = run(o, EISNER), T = o.length
  const b = (i: number, t: number) => EISNER.B[i][o[t] - 1]
  const pF: number[][] = [EISNER.pi.slice()]
  for (let t = 1; t <= T; t++) pF.push([0, 1].map(j => [0, 1].reduce((s, i) => s + pF[t - 1][i] * b(i, t - 1) * EISNER.A[i][j], 0)))
  close(x.pF, pF, 'lecture recursion ' + o)
  close(x.alpha, pF.slice(0, T).map((p, t) => p.map((v, i) => v * b(i, t))), 'α = p_F·b ' + o)
  close(pF[T][0] + pF[T][1], x.L, 'Σ p_F(T) = L ' + o)
  close(x.alpha[T - 1][0] + x.alpha[T - 1][1], x.L, 'Σ α(T−1) = L ' + o)
  for (let t = 0; t < T; t++) {
    close(x.pF[t][0] * x.pb[t][0] + x.pF[t][1] * x.pb[t][1], x.L, 'lecture cut ' + t + ' ' + o)
    close(x.alpha[t][0] * x.beta[t][0] + x.alpha[t][1] * x.beta[t][1], x.L, 'book cut ' + t + ' ' + o)
  }
}
// Every-other-observation variant: skipping odd days equals enumeration with those emissions set to 1.
{
  const skip = (t: number) => t % 2 === 1, o = [3, 1, 3, 2, 1]
  const x = run(o, EISNER, skip), e = enumerate(o, EISNER, skip)
  close(x.best, Math.max(...e.map(p => p.joint)), 'skip max'); close(x.L, e.reduce((s, p) => s + p.joint, 0), 'skip sum')
}
// Baum–Welch on the sampled 60-day diary from the fixed start, all 61 iterations.
const tr = baumWelch([D.train.obs], hmm(D.em.init), 60)
D.em.trace.forEach((t: any, k: number) => {
  close(tr[k].ll, t.ll, 'em ll ' + k, 1e-7)
  close([tr[k].m.pi, tr[k].m.A, tr[k].m.B], [t.pi, t.A, t.B], 'em params ' + k, 1e-7)
})
for (let k = 1; k < tr.length; k++) if (tr[k].ll < tr[k - 1].ll - 1e-9) throw Error('EM decreased at ' + k)
n++
D.restarts.forEach((s: any, k: number) => close(baumWelch([D.train.obs], hmm(s), 60).at(-1)!.ll, s.ll, 'restart ' + k, 1e-7))
// The three visible pages of §A.5 and the same pages with the weather hidden.
const pages = D.pages.obs.map((s: string) => [...s].map(Number)), weather = D.pages.weather.map((w: string) => [...w].map(c => 'HC'.indexOf(c)))
const vis = countVisible(pages, weather)
close([vis.m.pi, vis.m.A, vis.m.B], [D.pages.pi, D.pages.A, D.pages.B], 'visible counts')
const hid = baumWelch(pages, hmm(D.em.init), 40)
D.pages.hidden.forEach((t: any, k: number) => close(hid[k].ll, t.ll, 'pages em ' + k, 1e-7))
close(chainProb(D.chain.pi, D.chain.A, [0, 0, 0, 0]), .0216, 'chain HHHH')
close(chainProb(D.chain.pi, D.chain.A, [1, 0, 1, 0]), .0007, 'chain CHCH')
console.log(n + ' checks passed')
