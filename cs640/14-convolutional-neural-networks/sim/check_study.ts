// Structural checks: unique step titles, quiz steps exist, every id named in a body, view or layout exists in the scene.
import {lessons} from '../src/study.ts'
import {questions} from '../src/quiz.ts'
import {build, compute, zones, type State} from '../src/scene.ts'
import {D, trained} from '../src/model.ts'
const st: State = {img: Float64Array.from(D.examples[0].x), dx: 0, dy: 0, W: trained(), rev: 0, probe: 0, probeCh: 0,
  k1: [.33, .33, .33], k1name: 'smooth', K1: 3, s1: 1, p1: 1, d1: 1, pos1: 0, lens: {k: 3, s: 2, p: 1, d: 1, preset: 1}, lad: {layer: 2, pos: 5}, pool: {ch: 0, r: 4, c: 4}}
const ids = new Set(build(st, compute(st)).blocks.map(b => b.id))
const bad: string[] = []
const titles = lessons.map(l => l.title)
if (new Set(titles).size !== titles.length) bad.push('duplicate titles')
for (const q of questions) if (!titles.includes(q.step)) bad.push('quiz step missing: ' + q.step)
for (const z of zones) if (!titles.includes(z.step)) bad.push('zone step missing: ' + z.step)
for (const l of lessons) {
  for (const m of l.body.matchAll(/\]\(([^)]+)\)/g)) if (!ids.has(m[1])) bad.push(l.title + ': link ' + m[1])
  for (const id of [...(l.view.ids ?? []), ...(l.view.focus ?? []), ...Object.keys(l.view.layout ?? {})]) if (!ids.has(id)) bad.push(l.title + ': view ' + id)
}
// Ladder (UDL Fig. 10.6d): H4's third unit sees all 11 inputs; H2 sees 5; H3 sees 7.
for (const [layer, pos, want] of [[4, 2, 11], [2, 5, 5], [3, 2, 7], [1, 5, 3]] as const) {
  const sc = build({...st, lad: {layer, pos}}, compute(st)), t = sc.tints.lad0!
  const n = Array.from({length: 11}, (_, i) => t(i, 0)).filter(v => v === 'pale' || v === 'moss').length
  if (n !== want) bad.push('ladder H' + layer + ' pos ' + (pos + 1) + ' sees ' + n + ', expected ' + want)
}
const secs = lessons.reduce((s, l) => s + (l.seconds ?? Math.max(25, l.body.split(/\s+/).length / 3.3)), 0)
console.log(lessons.length, 'steps,', questions.length, 'questions,', questions.filter(q => q.source.includes('hw08')).length, 'from hw08; words/step body avg', Math.round(lessons.reduce((s, l) => s + l.body.split(/\s+/).length, 0) / lessons.length))
console.log(bad.length ? bad.join('\n') : 'study OK')
