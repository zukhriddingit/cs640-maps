// Extra review captures for this map: small viewport, controls, hover, orbit, quiz, index, night.
// Usage (from maps/): node cs640/01-state-based-search/sim/shots-extra.mjs
// Output: cs640/01-state-based-search/review/extra/*.jpg, a contact sheet and errors.txt
import {chromium} from 'playwright'
import http from 'node:http'
import {readFileSync, existsSync, mkdirSync, writeFileSync, rmSync} from 'node:fs'
import {resolve, extname, join} from 'node:path'
const root = resolve('cs640/01-state-based-search/review/site')
const out = resolve('cs640/01-state-based-search/review/extra'); rmSync(out, {recursive: true, force: true}); mkdirSync(out, {recursive: true})
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf'}
const server = http.createServer((q, r) => { let p = join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'
  if (!p.startsWith(root) || !existsSync(p)) { r.writeHead(404); return r.end() }
  r.writeHead(200, {'content-type': types[extname(p)] ?? 'application/octet-stream'}); r.end(readFileSync(p)) }).listen(0)
const base = `http://127.0.0.1:${server.address().port}/index.html`
const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
const errors = [], files = []
async function open(hash, size = {width: 1440, height: 900}) {
  const page = await browser.newPage({viewport: size})
  page.on('pageerror', e => errors.push(`${hash} pageerror ${e}`))
  page.on('console', m => m.type() === 'error' && errors.push(`${hash} console ${m.text()}`))
  await page.goto(base + hash); await page.waitForTimeout(2200)
  return page
}
async function shot(page, name) { const f = join(out, name + '.jpg'); await page.screenshot({path: f, type: 'jpeg', quality: 72}); files.push(f) }
const step = (c, s) => `#chapter=${c}&step=${s}`
const dock = page => page.locator('.dock')
// Find a spot over the stage where the inspector shows something, then capture it.
async function hover(page, name, box = [80, 120, 900, 640]) {
  for (let y = box[1]; y < box[3]; y += 23) for (let x = box[0]; x < box[2]; x += 29) {
    await page.mouse.move(x, y); await page.waitForTimeout(25)
    if (await page.locator('.inspect').evaluate(e => e.textContent.length > 0)) { await page.waitForTimeout(250); await shot(page, name); return true }
  }
  errors.push(name + ': nothing to hover'); return false
}

// 1. 1280x720: overview and a lab step
for (const [hash, name] of [[step(1, 1), 'small-overview'], [step(4, 1), 'small-bfs'], [step(6, 3), 'small-admissible']]) {
  const p = await open(hash, {width: 1280, height: 720}); await shot(p, name); await p.close()
}
// 2. Stepping the frontier: BFS on the delivery graph, three selections in
{
  const p = await open(step(4, 1))
  await dock(p).getByRole('button', {name: '⏮'}).click(); await p.waitForTimeout(300)
  for (let i = 0; i < 3; i++) { await dock(p).getByRole('button', {name: '+1'}).click(); await p.waitForTimeout(250) }
  await shot(p, 'controls-bfs-step3')
  // switch the algorithm to A* and depth-first while keeping the graph
  await dock(p).getByRole('combobox', {name: 'Algorithm'}).selectOption({label: 'A*'}); await p.waitForTimeout(600)
  await shot(p, 'controls-astar-end')
  await hover(p, 'hover-lab')
  await p.close()
}
// 3. Edit the graph: raise h(B) until A* is fooled, then set a cost
{
  const p = await open(step(7, 1))
  await dock(p).getByRole('combobox', {name: 'Node whose h you edit'}).selectOption({index: 3}); await p.waitForTimeout(200)
  for (let i = 0; i < 6; i++) { await dock(p).getByTitle('Raise h').click(); await p.waitForTimeout(150) }
  await p.waitForTimeout(500); await shot(p, 'edit-h-D')
  await p.close()
}
// 4. Bidirectional with a different start and goal, picked in the dock
{
  const p = await open(step(9, 2))
  await dock(p).getByRole('combobox', {name: 'Start'}).selectOption({index: 0})
  await dock(p).getByRole('combobox', {name: 'Goal'}).selectOption({index: 27}); await p.waitForTimeout(600)
  await shot(p, 'bidirectional-1-to-28')
  await p.close()
}
// 5. Road speed slider at 45 mph
{
  const p = await open(step(6, 4))
  await dock(p).getByRole('button', {name: '45 mph'}).click(); await p.waitForTimeout(600)
  await shot(p, 'road-45mph')
  await hover(p, 'hover-road')
  await p.close()
}
// 6. Orbit: drag across the stage in the lab, and the whole map button
{
  const p = await open(step(7, 1))
  await p.mouse.move(500, 300); await p.mouse.down(); await p.mouse.move(640, 260, {steps: 12}); await p.mouse.up(); await p.waitForTimeout(500)
  await shot(p, 'orbit-astar')
  await p.locator('.locator').click(); await p.waitForTimeout(1200)
  await shot(p, 'locator-whole-map')
  await p.close()
}
// 7. Robot rotation slider
{
  const p = await open(step(1, 5))
  await dock(p).locator('input[type=range]').evaluate(e => { e.value = '7'; e.dispatchEvent(new Event('input')) }); await p.waitForTimeout(600)
  await shot(p, 'robot-theta-210')
  await p.close()
}
// 8. Quiz and index
{
  const p = await open(step(1, 1))
  await p.getByRole('button', {name: 'Check yourself'}).click(); await p.waitForTimeout(300)
  await p.getByRole('button', {name: 'False'}).click(); await p.waitForTimeout(300)
  await shot(p, 'quiz-tf1')
  await p.locator('.quiznav select').selectOption({index: 6}); await p.waitForTimeout(300)
  await p.getByRole('button', {name: 'Show model answer'}).click(); await p.waitForTimeout(400)
  await shot(p, 'quiz-midterm-q4')
  await p.getByRole('button', {name: /Index/}).click(); await p.locator('input.search').fill('admissib'); await p.waitForTimeout(400)
  await shot(p, 'index-admissible')
  await p.close()
}
// 9. Night mode on four places
for (const [hash, name] of [[step(1, 1), 'night-overview'], [step(1, 4), 'night-robot'], [step(7, 1), 'night-astar'], [step(8, 1), 'night-race'], [step(6, 3), 'night-admissible']]) {
  const p = await open(hash)
  await p.getByRole('button', {name: /night/i}).first().click(); await p.waitForTimeout(800)
  await shot(p, name); await p.close()
}
for (let i = 0; i < files.length; i += 9) {
  const imgs = files.slice(i, i + 9).map(f => `<figure><img src="data:image/jpeg;base64,${readFileSync(f).toString('base64')}"><figcaption>${f.split('/').pop()}</figcaption></figure>`).join('')
  const sheet = await browser.newPage({viewport: {width: 1620, height: 1010}})
  await sheet.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:6px;font:13px monospace;color:#ddd">${imgs}<style>figure{margin:0}img{width:100%;display:block}</style>`)
  await sheet.screenshot({path: join(out, `sheet-extra-${i / 9 + 1}.jpg`), type: 'jpeg', quality: 70, fullPage: true}); await sheet.close()
}
writeFileSync(join(out, 'errors.txt'), errors.join('\n') || 'no errors')
console.log(files.length, 'captures;', errors.length ? errors.join('\n') : 'no errors')
await browser.close(); server.close()
