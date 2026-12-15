// The live TypeScript against the Python reference (sim/mc.py). Run from maps/:
//   node cs640/08-monte-carlo-methods/sim/check.ts
import {readFileSync} from 'node:fs'
import {EXACT, QSTAR, OPTIMAL, PROBE_Q, SOFT13_V, dealerFrom, Predictor, Controller, probeReturns, incremental, stats, batches,
  isBench, loopRuns, parseEpisode, episodeReturns, Search, accuracy, MINIMAX, LEAVES, BUDGETS, OFFSET, isCheckpoints} from '../src/model.ts'
const D = JSON.parse(readFileSync(new URL('../data/reference.json', import.meta.url), 'utf8'))
let n = 0
function ok(cond: boolean, what: string) {if (!cond) throw Error('FAILED: ' + what); n++}
const close = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol

// Exact values agree with the independent Python recursion.
EXACT.forEach((v, s) => ok(close(v, D.exactV[s], 1e-12), 'exact V ' + s))
QSTAR.forEach((q, s) => ok(close(q[0], D.qstar[s][0], 1e-12) && close(q[1], D.qstar[s][1], 1e-12), 'Q* ' + s))
ok(OPTIMAL.every((a, s) => a === D.optPolicy[s]), 'optimal policy')
ok(close(PROBE_Q[0], D.q14.stick, 1e-12) && close(PROBE_Q[1], D.q14.hit, 1e-12), 'q(14 v 6)')
ok(close(SOFT13_V, D.soft13, 1e-12) && close(SOFT13_V, -0.27726, 2e-4), 'soft 13 v 2 = −0.27726 (S&B)')
for (let d = 1; d <= 10; d++) ok(dealerFrom(d).every((x, i) => close(x, D.dealerLaw[d][i], 1e-12)), 'dealer law ' + d)
ok(Object.values(D.dealerLaw as Record<string, number[]>).every(L => close(L.reduce((a, b) => a + b, 0), 1, 1e-12)), 'dealer laws sum to one')

// First-visit prediction converges to the DP values; every-visit is identical in blackjack.
const P = new Predictor(7).run(200_000)
console.log('prediction rms', P.rms().toFixed(4), 'python', D.prediction.rms.toFixed(4), 'repeats', P.repeats, 'naturals', P.naturals)
ok(P.rms() < .065 && P.repeats === 0, 'prediction converges')
ok(P.first.n.every((x, s) => x === P.every.n[s] && P.first.sum[s] === P.every.sum[s]), 'every-visit = first-visit in blackjack')
ok(close(P.naturals / P.hands, 2 * 4 / 169, .003), 'naturals 8/169 of hands')

// Probe and incremental rule.
const g = probeReturns(3, 1, 40000), st = stats(g)
ok(close(st.mean, PROBE_Q[1], .015), 'probe hit mean ' + st.mean)
const inc = incremental(g.subarray(0, 500), 123)
ok(close(inc[0], g[0], 1e-12), 'first sample replaces the initial guess')
ok(close(inc[499], stats(g.subarray(0, 500)).mean, 1e-9), 'incremental = sample mean')
const B = batches(5, 1, 200)
ok(B.spread.every((sd, k) => k === 0 || close(sd * Math.sqrt([1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024][k]), st.sd, .2)), 'σ/√N')

// Control: exploring starts reproduces the optimal policy; greedy without ES leaves pairs untried.
const es = new Controller('es', 0, 11).run(300_000)
console.log('ES agreement', es.agreement(), 'of 200; untried', es.untried())
ok(es.agreement() >= 188 && es.untried() === 0, 'MC ES')
const greedy = new Controller('greedy', 0, 11).run(50_000)
console.log('greedy without exploration: untried pairs', greedy.untried())
ok(greedy.untried() > 20, 'greedy leaves pairs untried')
const fixed = new Controller('fixed', 0, 11).run(50_000)
ok(fixed.untried() === 200, 'a deterministic policy observes one action per state')
const soft = new Controller('soft', .1, 11).run(300_000)
console.log('ε-soft agreement', soft.agreement())
ok(soft.agreement() >= 170 && soft.untried() === 0, 'ε-soft')
const off = new Controller('off', .3, 11).run(300_000)
console.log('off-policy agreement', off.agreement())
ok(off.agreement() >= 160, 'off-policy control')

// Importance sampling: E_b[ρ] = 1, ordinary unbiased, weighted lower error early.
const I = isBench(9, 100, 10000)
const k10 = isCheckpoints.findIndex(x => x >= 10), kEnd = isCheckpoints.length - 1
console.log('mean ratio', I.meanRatio.toFixed(3), 'MSE@10 ord', I.mseO[k10].toFixed(3), 'wt', I.mseW[k10].toFixed(3), '@10000', I.mseO[kEnd].toFixed(5), I.mseW[kEnd].toFixed(5))
ok(close(I.meanRatio, 1, .03), 'E_b[ρ] = 1')
ok(I.mseW[k10] < I.mseO[k10] && I.mseW[kEnd] < .01 && I.mseO[kEnd] < .01, 'Fig. 5.3 shape')
ok(close(I.meanO[kEnd], SOFT13_V, .02), 'ordinary unbiased')
ok([...I.ord].reduce((a, b) => a + b, 0) - 40 < 1e-9, 'density columns sum to one')
const L = loopRuns(4, 10, 1_000_000)
ok(L.wt.every(r => r[r.length - 1] === 1), 'weighted IS is exactly 1 after the first success')
console.log('loop ordinary after 1e6', L.ord.map(r => r[r.length - 1].toFixed(3)).join(' '), 'largest ρG', L.biggest)

// The homework-style episode: S&B Exercise 5.5 (ten +1 steps in one state).
const e = parseEpisode('S +1, S +1, S +1, S +1, S +1, S +1, S +1, S +1, S +1, S +1')
const r = episodeReturns(e.steps!, 1)
ok(r.first.get('S') === 10 && r.every.get('S') === 5.5, 'Ex. 5.5: first 10, every 5.5')
const e2 = episodeReturns(parseEpisode('A 3, B −1, A 2, C 0, B 4').steps!, .5)
ok(close(e2.G[0], 3 - .5 + .25 * 2 + 0 + 4 / 16, 1e-12), 'discounted return')
ok(!!parseEpisode('A three').error, 'parse error')

// MCTS: minimax, convergence and the rollout-policy effect.
ok(MINIMAX[0] === 1 && [1, 2, 3].map(k => MINIMAX[k]).join() === D.game.rootMinimax.join(), 'minimax')
ok(LEAVES.join() === D.game.leaves.join() && OFFSET[4] + 81 === 121, 'leaves')
const S = new Search(1, false, 1).run(4096)
ok(S.pick('visits') === 1 && S.N[0] === 4096, 'search finds B')
ok(S.log.every(it => it.path.length + it.rollout.length === 5), 'every iteration reaches an outcome')
for (const informed of [false, true]) {
  const acc = accuracy(1, informed, 'visits', 120), py = D.game.accuracy[informed ? 'informed' : 'uniform'].visits
  const mine = BUDGETS.map((_, c) => acc[1 * BUDGETS.length + c])
  console.log(informed ? 'informed' : 'uniform ', 'P(B) ts', mine.map(x => x.toFixed(2)).join(' '), '\n          py', py.map((x: number) => x.toFixed(2)).join(' '))
  ok(mine[12] > .95 && mine.every((x, c) => close(x, py[c], .2)), 'accuracy curve ' + informed)
}
console.log(n, 'checks passed')
