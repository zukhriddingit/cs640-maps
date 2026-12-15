// Compare the TypeScript model with the Python reference. Run from maps/:
//   node cs640/07-optimizing-finite-mdps/sim/check.ts
import {readFileSync} from 'node:fs'
import {makeMDP, preset, sweeps, sweepsToTheta, policyIteration, qAll, solve, uniform, oneHot, gambler, truncated, greedy} from '../src/model.ts'

const ref = JSON.parse(readFileSync(new URL('../data/reference.json', import.meta.url), 'utf8'))
let ok = 0, bad = 0
function near(name: string, a: number[], b: number[], tol = 1e-6) {
  const d = Math.max(...a.map((x, i) => Math.abs(x - b[i])))
  if (a.length === b.length && d <= tol) ok++
  else {bad++; console.log('FAIL', name, d, a.slice(0, 6), b.slice(0, 6))}
}
function same(name: string, a: unknown, b: unknown) {
  if (JSON.stringify(a) === JSON.stringify(b)) ok++
  else {bad++; console.log('FAIL', name, JSON.stringify(a), JSON.stringify(b))}
}

// Harbour: value iteration sweeps, v*, stopping rule, PI sequence, contraction, lookahead, visits.
const m = makeMDP(preset(0)), H = ref.harbour
const run = sweeps(m, new Array(m.n).fill(0), 'max', undefined, 'two', 400)
near('v1', run.storeys[1], H.v1); near('v2', run.storeys[2], H.v2); near('v3', run.storeys[3], H.v3)
near('v*', run.storeys[400], H.vstar, 1e-6)
same('VI sweeps to θ', sweepsToTheta(m, new Array(m.n).fill(0), 'max', undefined, 'two', 1e-3).k, H.viSweeps)
const W = m.live.map(l => l ? 3 : -1)
const pis = policyIteration(m, W, 1e-3, true)
same('PI count', pis.length, H.pi.length)
pis.forEach((p, i) => {
  same('PI pi ' + i, p.pi.map(a => Math.max(0, a)), H.pi[i].pi)
  same('PI sweeps ' + i, [p.sweeps, p.cold], [H.pi[i].sweeps, H.pi[i].cold])
})
const hi = sweeps(m, m.live.map(l => l ? 50 : 0), 'max', undefined, 'two', 19)
const lo = sweeps(m, m.live.map(l => l ? -50 : 0), 'max', undefined, 'two', 19)
near('gap', hi.storeys.map((v, k) => Math.max(...v.map((x, s) => Math.abs(x - lo.storeys[k][s])))), H.gap)
near('q(s=10) on v3', qAll(m, run.storeys[3], 10), H.q10)
const sol = solve(m, uniform(m))
const row = sol.N![m.states.indexOf(10)], full = new Array(m.n).fill(0)
m.states.forEach((s, i) => full[s] = row[i])
near('visits row', full, H.visits10, 1e-8)
// Every policy-iteration value is no worse than the last (policy improvement theorem, eq. 4.8).
for (let i = 1; i < pis.length; i++) same('monotone ' + i, pis[i].exact!.every((x, s) => x >= pis[i - 1].exact![s] - 1e-9), true)
// Truncated PI with one sweep per improvement ends at the same greedy policy as value iteration.
const t1 = truncated(m, W, 1, 1e-6)
same('truncated(1) = VI policy', t1.pi, greedy(m, run.storeys[400]))
const tInf = truncated(m, W, 1e9, 1e-6)
same('truncated(∞) = PI policy', tInf.pi, greedy(m, run.storeys[400]))

// Figure 4.1: random policy evaluation, two arrays.
const f = makeMDP(preset(1)), fr = sweeps(f, new Array(16).fill(0), 'eval', uniform(f), 'two', 2000)
for (const k of ['0', '1', '2', '3', '10']) near('fig 4.1 k=' + k, fr.storeys[+k], ref.fig41[k])
near('fig 4.1 k=∞', fr.storeys[2000], ref.fig41.inf, 1e-6)
near('q(11, down), q(7, down)', [qAll(f, fr.storeys[2000], 11)[2], qAll(f, fr.storeys[2000], 7)[2]], [-1, -15], 1e-6)
const exact = solve(f, uniform(f)).v!
near('fig 4.1 linear solve', exact, ref.fig41.inf, 1e-6)
void oneHot

// Gambler, p_h = 0.4, in place.
const g = gambler(.4), G = ref.gambler40
same('gambler sweeps', g.sweeps, G.sweeps); near('gambler v1', g.early[0], G.v1); near('gambler v', g.final, G.vfinal, 1e-9)
same('gambler stakes', g.stakes, G.stakes)
console.log(ok + ' checks passed, ' + bad + ' failed')
if (bad) process.exit(1)
