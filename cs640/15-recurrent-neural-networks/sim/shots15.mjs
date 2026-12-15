// Lecture 15's own captures beyond tools/shots.mjs: hover readouts, panel controls, orbit/zoom, typed input.
// Usage (from maps/): node cs640/15-recurrent-neural-networks/sim/shots15.mjs
// Output: cs640/15-recurrent-neural-networks/review/shots/extra/*.jpg, extra-errors.txt, sheet-extra-NN.jpg
import {chromium} from 'playwright'
import http from 'node:http'
import {readFileSync, existsSync, mkdirSync, writeFileSync, rmSync} from 'node:fs'
import {resolve, extname, join} from 'node:path'
const slug = '15-recurrent-neural-networks'
const root = resolve(`cs640/${slug}/review/site`)
if (!existsSync(join(root, 'index.html'))) { console.error('build first'); process.exit(2) }
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'}
const server = http.createServer((q, r) => {
  let p = join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'
  if (!p.startsWith(root) || !existsSync(p)) { r.writeHead(404); return r.end() }
  r.writeHead(200, {'content-type': types[extname(p)] ?? 'application/octet-stream'}); r.end(readFileSync(p))
}).listen(0)
const url = `http://127.0.0.1:${server.address().port}/index.html`
const out = resolve(`cs640/${slug}/review/shots/extra`); rmSync(out, {recursive: true, force: true}); mkdirSync(out, {recursive: true})
const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
const errors = [], files = []
const only = process.argv[2]?.replace('--only=', '').split(',')
const page = await browser.newPage({viewport: {width: 1440, height: 900}})
page.on('pageerror', e => errors.push(`pageerror ${e}`))
page.on('console', m => m.type() === 'error' && errors.push(`console ${m.text()}`))
async function fresh() { await page.goto(url + '#'); await page.evaluate(() => { location.hash = ''; }); await page.reload(); await page.waitForTimeout(2500) }
async function step(n) {  // from step 1, walk to step n
  await fresh()
  for (let s = 1; s < n; s++) { await page.locator('body').press('ArrowRight'); await page.waitForTimeout(250) }
  await page.waitForTimeout(2200)
}
async function shot(name) { const f = join(out, name + '.jpg'); await page.screenshot({path: f, type: 'jpeg', quality: 72}); files.push(f) }
async function setRange(label, v) {
  await page.evaluate(([label, v]) => {
    const l = [...document.querySelectorAll('label.slider')].find(x => x.firstChild?.textContent?.trim()===label)
    const r = l?.querySelector('input'); if (!r) throw new Error('no slider ' + label)
    r.value = String(v); r.dispatchEvent(new Event('input', {bubbles: true}))
  }, [label, v]); await page.waitForTimeout(900)
}
async function canvasBox() { return page.locator('canvas').first().boundingBox() }
const jobs = {
  async hover() {
    await step(7)
    const b = await canvasBox()
    for (const [i, [fx, fy]] of [[.5, .45], [.42, .55], [.6, .35]].entries()) {
      await page.mouse.move(b.x + b.width * fx, b.y + b.height * fy); await page.waitForTimeout(900); await shot('hover-step7-' + i)
    }
    await page.mouse.click(b.x + b.width * .5, b.y + b.height * .45); await page.waitForTimeout(1200); await shot('click-step7')
  },
  async hand() {
    await step(7)
    const f = page.locator('.field', {hasText: 'Your h_t'}).locator('input'); await f.fill('0.604, 0.080')
    await page.locator('.kit button', {hasText: /^Check$/}).first().click(); await page.waitForTimeout(700)
    await page.locator('.kit-out').last().evaluate(e => e.scrollIntoView({block: 'center'})); await page.waitForTimeout(300); await shot('kit-hand')
  },
  async count() {
    await step(8)
    await page.locator('.field', {hasText: 'Your total'}).locator('input').fill('3006')
    await page.locator('.kit button', {hasText: /^Check$/}).first().click(); await page.waitForTimeout(700); await shot('kit-count')
  },
  async flip() { await step(9); await page.locator('.kit select').first().selectOption({index: 5}); await page.waitForTimeout(1200); await shot('kit-flip') },
  async typed() {
    await step(6)
    const t = page.locator('input.type'); await t.fill('i grew up in france. i speak'); await page.waitForTimeout(1500); await shot('typed-text')
    await setRange('step t', 20); await shot('typed-t20')
  },
  async orbit() {
    await step(1)
    const b = await canvasBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 260, cy - 60, {steps: 12}); await page.mouse.up(); await page.waitForTimeout(900); await shot('orbit-1')
    await page.mouse.move(cx, cy); await page.mouse.wheel(0, -600); await page.waitForTimeout(900); await shot('zoom-in')
  },
  async explode() {
    await step(18); await shot('scale-4-linear')
    await setRange('s', 1); await shot('scale-1-linear')
    await setRange('s', 4); await page.getByRole('button', {name: 'Clip the gradient'}).click(); await page.waitForTimeout(900); await shot('scale-4-clip')
  },
  async recall() {
    await step(19); await setRange('length', 8); await shot('recall-T8')
    await setRange('length', 28); await page.getByRole('button', {name: 'New noise'}).click(); await page.waitForTimeout(900); await shot('recall-T28')
  },
  async temp() { await step(14); await setRange('τ', 0.2); await shot('temp-0.2'); await setRange('τ', 1.6); await shot('temp-1.6') },
  async night() {
    await step(23); await page.getByRole('button', {name: /^(night|light)$/i}).first().click(); await page.waitForTimeout(800); await shot('night-cell')
    await step(1); await page.getByRole('button', {name: /^(night|light)$/i}).first().click(); await page.waitForTimeout(800); await shot('night-overview')
  },
  async questions() {
    await fresh(); await page.getByRole('button', {name: /check yourself|questions/i}).first().click().catch(() => errors.push('no questions tab'))
    await page.waitForTimeout(900); await shot('questions')
  },
}
for (const [name, job] of Object.entries(jobs)) {
  if (only && !only.includes(name)) continue
  try { await job() } catch (e) { errors.push(`${name}: ${e.message.split('\n')[0]}`) }
  console.log('done', name)
}
for (let i = 0; i < files.length; i += 9) {
  const imgs = files.slice(i, i + 9).map(f => `<figure><img src="data:image/jpeg;base64,${readFileSync(f).toString('base64')}"><figcaption>${f.split('/').pop()}</figcaption></figure>`).join('')
  const sheet = await browser.newPage({viewport: {width: 1620, height: 1010}})
  await sheet.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:6px;font:13px monospace;color:#ddd">${imgs}<style>figure{margin:0}img{width:100%;display:block}</style>`)
  await sheet.screenshot({path: join(out, `../sheet-extra-${String(i / 9 + 1).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 70, fullPage: true}); await sheet.close()
}
writeFileSync(join(out, '../extra-errors.txt'), errors.join('\n') || 'no errors')
console.log(errors.length ? errors.join('\n') : 'no errors')
await browser.close(); server.close()
