// Headless screenshots of ONE built map: every walkthrough step, light and night, plus console errors.
// Copied from tools/shots.mjs for lecture 02 and extended with --extras: the hand trace, an inspected
// tile, an edited problem, dock controls and an orbit. Run from maps/.
// Usage (from maps/): node tools/build_one.mjs <slug> && node tools/shots.mjs <slug> [--only=light] [--steps=1,5,9]
// Output: cs640/<slug>/review/shots/{light,night}/step-NN.jpg, sheet-*.jpg contact sheets, errors.txt
// For custom captures (hover, controls, orbit) copy this file into your own folder and extend it.
import {chromium} from 'playwright'
import http from 'node:http'
import {readFileSync, existsSync, mkdirSync, writeFileSync, rmSync} from 'node:fs'
import {resolve, extname, join} from 'node:path'
const slug = process.argv[2]
const opt = Object.fromEntries(process.argv.slice(3).map(a => a.replace(/^--/, '').split('=')))
const root = resolve(`cs640/${slug}/review/site`)
if (!slug || !existsSync(join(root, 'index.html'))) { console.error('build first: node tools/build_one.mjs <slug>'); process.exit(2) }
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'}
const server = http.createServer((q, r) => {
  let p = join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'
  if (!p.startsWith(root) || !existsSync(p)) { r.writeHead(404); return r.end() }
  r.writeHead(200, {'content-type': types[extname(p)] ?? 'application/octet-stream'}); r.end(readFileSync(p))
}).listen(0)
const url = `http://127.0.0.1:${server.address().port}/index.html`
const out = resolve(`cs640/${slug}/review/shots`); rmSync(out, {recursive: true, force: true})
const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
const errors = []
for (const mode of (opt.only ? [opt.only] : ['light', 'night'])) {
  const page = await browser.newPage({viewport: {width: 1440, height: 900}})
  page.on('pageerror', e => errors.push(`[${mode}] pageerror ${e}`))
  page.on('console', m => m.type() === 'error' && errors.push(`[${mode}] console ${m.text()}`))
  await page.goto(url); await page.waitForTimeout(2500)
  if (mode === 'night') { await page.getByRole('button', {name: /night/i}).first().click().catch(() => errors.push('no night toggle found')); await page.waitForTimeout(600) }
  const total = await page.evaluate(() => { const m = document.body.innerText.match(/\b1\s*\/\s*(\d+)\b/); return m ? +m[1] : 0 })
  if (!total) errors.push(`[${mode}] could not read step count "1 / N" from the footer`)
  const want = opt.steps ? opt.steps.split(',').map(Number) : Array.from({length: total || 1}, (_, i) => i + 1)
  mkdirSync(join(out, mode), {recursive: true})
  const files = []
  for (let s = 1; s <= (total || 1); s++) {
    if (want.includes(s)) { const f = join(out, mode, `step-${String(s).padStart(2, '0')}.jpg`); await page.screenshot({path: f, type: 'jpeg', quality: 72}); files.push(f) }
    if (s < total) { await page.locator('body').press('ArrowRight'); await page.waitForTimeout(1900) }
  }
  // contact sheets, 9 per sheet
  for (let i = 0; i < files.length; i += 9) {
    const imgs = files.slice(i, i + 9).map(f => `<figure><img src="data:image/jpeg;base64,${readFileSync(f).toString('base64')}"><figcaption>${mode} ${f.split('/').pop()}</figcaption></figure>`).join('')
    const sheet = await browser.newPage({viewport: {width: 1620, height: 1010}})
    await sheet.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:6px;font:13px monospace;color:#ddd">${imgs}<style>figure{margin:0}img{width:100%;display:block}</style>`)
    await sheet.screenshot({path: join(out, `sheet-${mode}-${String(i / 9 + 1).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 70, fullPage: true}); await sheet.close()
  }
  console.log(mode, files.length, 'steps captured of', total)
  await page.close()
}
if (opt.extras) {
  const page = await browser.newPage({viewport: {width: 1440, height: 900}})
  page.on('pageerror', e => errors.push(`[extras] pageerror ${e}`))
  page.on('console', m => m.type() === 'error' && errors.push(`[extras] console ${m.text()}`))
  const dir = join(out, 'extras'); mkdirSync(dir, {recursive: true})
  const shot = async name => { await page.waitForTimeout(1500); await page.screenshot({path: join(dir, name + '.jpg'), type: 'jpeg', quality: 76}) }
  const at = async (chapter, step, extra = '') => { await page.goto(url + '#chapter=' + chapter + '&step=' + step + extra); await page.waitForTimeout(2600) }
  // 1 · the hand trace: pick A = 4 on the first arc, check, apply, then a wrong pick on the next arc
  await at(4, 4)
  await shot('01-hand-start')
  await page.getByRole('button', {name: 'A = 4', exact: true}).click()
  await page.getByRole('button', {name: 'Check', exact: true}).click()
  await shot('02-hand-checked')
  await page.getByRole('button', {name: /Apply in the map/}).click()
  await page.getByRole('button', {name: 'Check', exact: true}).click()
  await shot('03-hand-next-wrong')
  // 2 · an inspected pruned tile (five deliveries, B = 3) and a live one with its supports
  await at(4, 7, '&object=var-1&cell=2'); await shot('04-pinned-pruned-tile')
  await at(4, 7, '&object=var-0&cell=3'); await shot('05-pinned-live-tile')
  // 3 · hover on the backtracking tree
  await at(3, 3)
  const box = await page.locator('.stage canvas').first().boundingBox()
  for (const [fx, fy] of [[.5, .55], [.35, .62], [.6, .45]]) { await page.mouse.move(box.x + box.width * fx, box.y + box.height * fy); await page.waitForTimeout(400) }
  await shot('06-hover-tree')
  // 4 · edit the problem: remove X2 = 9 from the courier and watch GAC empty a domain
  await at(4, 6)
  await page.locator('details.editor summary').click()
  await page.getByRole('button', {name: '9', exact: true}).first().click()
  await shot('07-edited-courier')
  await page.getByRole('button', {name: 'Restore the original problem'}).click()
  // 5 · dock controls: GAC order switched, step back three
  await at(4, 5)
  await page.getByRole('combobox', {name: 'To-do order'}).selectOption({index: 1})
  for (let i = 0; i < 3; i++) await page.getByRole('button', {name: '−', exact: true}).click()
  await shot('08-gac-back-three-fifo')
  // 6 · local search walk with restarts, annealing, the crossword and sudoku presets
  await at(6, 3); await shot('09-walk-restarts')
  await at(4, 6); await page.getByRole('combobox', {name: 'Problem'}).selectOption({index: 4}); await shot('10-crossword-gac')
  await at(3, 3); await page.getByRole('combobox', {name: 'Problem'}).selectOption({index: 4}); await shot('11-crossword-tree')
  // 7 · orbit the whole map
  await at(1, 1)
  await page.mouse.move(box.x + box.width * .5, box.y + box.height * .6); await page.mouse.down()
  await page.mouse.move(box.x + box.width * .62, box.y + box.height * .5, {steps: 12}); await page.mouse.up()
  await shot('12-orbit')
  // 8 · questions tab and index tab
  await at(1, 1); await page.getByRole('button', {name: 'Check yourself'}).click(); await page.getByRole('button', {name: 'False', exact: true}).click(); await shot('13-quiz')
  await page.getByRole('button', {name: /Index/}).click(); await page.keyboard.type('arc consistent'); await shot('14-index')
  // 9 · playback: the GAC step and the backtracking step animate from their start while playing
  await at(4, 5); await page.locator('body').press(' '); await page.waitForTimeout(9000); await shot('15-playing-gac')
  await page.locator('body').press(' ')
  await at(3, 3); await page.locator('body').press(' '); await page.waitForTimeout(12000); await shot('16-playing-tree')
  await page.locator('body').press(' ')
  await page.close()
  console.log('extras captured')
}
writeFileSync(join(out, 'errors.txt'), errors.join('\n') || 'no errors')
console.log(errors.length ? errors.join('\n') : 'no browser errors')
await browser.close(); server.close()
