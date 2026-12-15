// Extended review captures for this map (copied from tools/shots.mjs and extended).
// Usage from maps/: node tools/build_one.mjs 03-rule-based-systems && node cs640/03-rule-based-systems/shots.mjs
import {chromium} from 'playwright'
import http from 'node:http'
import {readFileSync, existsSync, mkdirSync, writeFileSync, rmSync} from 'node:fs'
import {resolve, extname, join} from 'node:path'
const slug = '03-rule-based-systems'
const root = resolve(`cs640/${slug}/review/site`)
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.svg':'image/svg+xml'}
const server = http.createServer((q, r) => {
  let p = join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'
  if (!p.startsWith(root) || !existsSync(p)) { r.writeHead(404); return r.end() }
  r.writeHead(200, {'content-type': types[extname(p)] ?? 'application/octet-stream'}); r.end(readFileSync(p))
}).listen(0)
const base = `http://127.0.0.1:${server.address().port}/index.html`
const out = resolve(`cs640/${slug}/review/extra`); rmSync(out, {recursive: true, force: true}); mkdirSync(out, {recursive: true})
const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
const errors = [], files = []
async function open(hash = '', size = {width: 1440, height: 900}) {
  const page = await browser.newPage({viewport: size})
  page.on('pageerror', e => errors.push(`pageerror ${e}`))
  page.on('console', m => m.type() === 'error' && errors.push(`console ${m.text()}`))
  await page.goto(base + hash); await page.waitForTimeout(2600)
  return page
}
const step = (ch, st) => `#chapter=${ch}&step=${st}`
async function shot(page, name) { const f = join(out, name + '.jpg'); await page.screenshot({path: f, type: 'jpeg', quality: 74}); files.push(f) }
async function hover(page, id, index = 0) {
  const p = await page.evaluate(([id, index]) => window.rb03.screenOf(id, index), [id, index])
  if (!p) { errors.push('no block ' + id); return }
  const box = await page.locator('.stage canvas').first().boundingBox()
  await page.mouse.move(box.x + p.x, box.y + p.y); await page.waitForTimeout(500)
}
const dock = page => page.locator('.dock')
let page
// 1 hover a derived card: premises outlined, inspector explains the clause
page = await open(step(2, 1)); await hover(page, 'A-c-a'); await shot(page, '01-hover-tower-card')
// 2 click a world square: the atom strip follows
await page.goto(base + step(1, 4)); await page.waitForTimeout(2200)
const W = await page.evaluate(() => window.rb03.screenOf('A-worlds', 0)); const cb = await page.locator('.stage canvas').first().boundingBox()
await hover(page, 'A-worlds', 0); await page.mouse.click(cb.x + W.x, cb.y + W.y); await page.waitForTimeout(1600); await shot(page, '02-world-0-pinned')
// 3 unsound prover
await page.goto(base + step(2, 3)); await page.waitForTimeout(2200)
await page.locator('.steptools select').selectOption({index: 1}); await page.waitForTimeout(900); await shot(page, '03-unsound-prover')
await page.locator('.steptools select').selectOption({index: 2}); await page.waitForTimeout(900); await shot(page, '04-incomplete-prover')
await page.close()
// 4 the midterm program: editor open, then a live Run caught mid-way and at the end
page = await open(step(6, 1))
await dock(page).getByRole('button', {name: 'Program…'}).click(); await page.waitForTimeout(500); await shot(page, '05-editor-midterm-program')
await page.locator('.edclose').click()
await dock(page).getByRole('button', {name: 'Run', exact: true}).click(); await page.waitForTimeout(1500); await shot(page, '06-midterm-run-midway')
await page.waitForTimeout(4500); await shot(page, '07-midterm-run-done')
// hover a node deep in the spine
await hover(page, 'B-n-6'); await shot(page, '08-midterm-hover-node')
// 5 orbit by dragging
const c2 = await page.locator('.stage canvas').first().boundingBox()
await page.mouse.move(c2.x + c2.width * .5, c2.y + c2.height * .5); await page.mouse.down(); await page.mouse.move(c2.x + c2.width * .3, c2.y + c2.height * .42, {steps: 12}); await page.mouse.up(); await page.waitForTimeout(800)
await shot(page, '09-orbit-after-drag')
await page.close()
// 6 bottom-up Step in the dock from an empty tower
page = await open(step(6, 2))
await dock(page).getByRole('button', {name: 'Clear'}).click(); await page.waitForTimeout(500)
for (let i = 0; i < 9; i++) { await dock(page).getByRole('button', {name: 'Step', exact: true}).first().click(); await page.waitForTimeout(150) }
await page.waitForTimeout(700); await shot(page, '10-ancestor-nine-steps')
// 7 edit the program: break pm510 with b :- a. and query a
await page.close()
page = await open(step(2, 1))
await dock(page).getByRole('button', {name: 'Program…'}).click(); await page.waitForTimeout(400)
const tb = page.locator('.editor textarea'); await tb.fill((await tb.inputValue()).replace('a :- b, c.', 'a :- a.\na :- b, c.'))
await page.locator('.editor').getByRole('button', {name: 'Apply'}).click(); await page.waitForTimeout(400)
await page.locator('.dock input.query').first().fill('a'); await page.locator('.dock input.query').first().press('Enter'); await page.waitForTimeout(5000)
await shot(page, '11-edited-program-loops')
const hash = new URL(page.url()).hash
await page.close()
// 8 restore that edited state from the URL alone
page = await open(hash); await page.waitForTimeout(800); await shot(page, '12-restored-from-url')
await page.close()
// 9 Cyc: switch off A4
page = await open(step(8, 3))
await page.locator('.steptools').getByRole('button', {name: 'A4'}).click(); await page.waitForTimeout(900); await shot(page, '13-cyc-without-A4')
await page.close()
// 10 unification bench
page = await open(step(5, 3))
await page.locator('.unify').getByRole('button', {name: 'p(a,Y,Y) = p(Z,Z,b)'}).click(); await page.waitForTimeout(400); await shot(page, '14-unify-failure')
await page.close()
// 11 abduction with two observations
page = await open(step(4, 3))
const obs = page.locator('.dock input.query').nth(1); await obs.fill('alarm, smoke'); await obs.press('Enter'); await page.waitForTimeout(900); await shot(page, '15-explaining-away')
await page.close()
// 12 check yourself and index
page = await open(step(1, 1))
await page.getByRole('button', {name: 'Check yourself'}).click(); await page.waitForTimeout(400)
await page.getByRole('button', {name: 'False', exact: true}).click(); await page.waitForTimeout(400); await shot(page, '16-quiz-first-item')
await page.locator('.quiznav select').selectOption({index: 8}); await page.waitForTimeout(400)
await page.getByRole('button', {name: 'Show model answer'}).click(); await page.waitForTimeout(400); await shot(page, '17-quiz-midterm')
await page.getByRole('button', {name: /Index/}).click(); await page.waitForTimeout(300); await page.keyboard.type('unif'); await page.waitForTimeout(400); await shot(page, '18-index-search')
await page.close()
// 13 small screen
page = await open(step(1, 1), {width: 1280, height: 720}); await shot(page, '19-1280-overview')
await page.goto(base + step(6, 1)); await page.waitForTimeout(2400); await shot(page, '20-1280-midterm')
await page.close()
// 14 night
page = await open(step(2, 1)); await page.getByRole('button', {name: /night/i}).first().click(); await page.waitForTimeout(700); await shot(page, '21-night-tower')
await page.goto(base + step(6, 2)); await page.waitForTimeout(2300); await shot(page, '22-night-ancestor-tables')
await page.close()
for (let i = 0; i < files.length; i += 9) {
  const imgs = files.slice(i, i + 9).map(f => `<figure><img src="data:image/jpeg;base64,${readFileSync(f).toString('base64')}"><figcaption>${f.split('/').pop()}</figcaption></figure>`).join('')
  const sheet = await browser.newPage({viewport: {width: 1620, height: 1010}})
  await sheet.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:6px;font:13px monospace;color:#ddd">${imgs}<style>figure{margin:0}img{width:100%;display:block}</style>`)
  await sheet.screenshot({path: join(out, `sheet-extra-${String(i / 9 + 1).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 70, fullPage: true}); await sheet.close()
}
writeFileSync(join(out, 'errors.txt'), errors.join('\n') || 'no errors')
console.log(files.length, 'extra captures;', errors.length ? errors.join('\n') : 'no browser errors')
await browser.close(); server.close()
