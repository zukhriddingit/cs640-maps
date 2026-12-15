// Headless screenshots of ONE built map: every walkthrough step, light and night, plus console errors.
// Usage (from maps/): node tools/build_one.mjs <slug> && node tools/shots.mjs <slug> [--only=light] [--steps=1,5,9]
// Output: cs640/<slug>/review/shots/{light,night}/step-NN.jpg, sheet-*.jpg contact sheets, errors.txt
// Lecture 14 copy: longer settle time (long camera flights between zones) and extra interaction captures.
// Usage (from maps/): node cs640/14-convolutional-neural-networks/sim/shots.mjs 14-convolutional-neural-networks [--only=light] [--steps=..] [--extras=only]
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
const out = resolve(`cs640/${slug}/review/shots`); if (!opt.keep) rmSync(out, {recursive: true, force: true})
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
  for (let s = 1; s <= (total || 1) && opt.extras !== 'only'; s++) {
    if (want.includes(s)) { const f = join(out, mode, `step-${String(s).padStart(2, '0')}.jpg`); await page.screenshot({path: f, type: 'jpeg', quality: 72}); files.push(f) }
    if (s < total) { await page.locator('body').press('ArrowRight'); await page.waitForTimeout(+(opt.wait ?? 3400)) }
  }
  // contact sheets, 9 per sheet
  for (let i = 0; i < files.length; i += 9) {
    const imgs = files.slice(i, i + 9).map(f => `<figure><img src="data:image/jpeg;base64,${readFileSync(f).toString('base64')}"><figcaption>${mode} ${f.split('/').pop()}</figcaption></figure>`).join('')
    const sheet = await browser.newPage({viewport: {width: 1620, height: 1010}})
    await sheet.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:6px;font:13px monospace;color:#ddd">${imgs}<style>figure{margin:0}img{width:100%;display:block}</style>`)
    await sheet.screenshot({path: join(out, `sheet-${mode}-${String(i / 9 + 1).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 70, fullPage: true}); await sheet.close()
  }

  if (mode === 'light' && opt.extras !== 'no') {
    const ex = join(out, 'extras'); mkdirSync(ex, {recursive: true})
    const shot = async name => { await page.screenshot({path: join(ex, name + '.jpg'), type: 'jpeg', quality: 76}) }
    // Jump with Home then ArrowRight n-1 times.
    const sizes = [4, 3, 6, 3, 4, 4, 5, 4, 4]
    const jump = async n => { let c = 0, k = n; while (k > sizes[c]) k -= sizes[c++]; await page.evaluate(h => { location.hash = h }, 'chapter=' + (c + 1) + '&step=' + k); await page.waitForTimeout(3600) }
    // 1. draw a "1"-ish stroke on the pad and capture the overview response
    await jump(1)
    const pad = page.locator('.pad canvas'); const b = await pad.boundingBox()
    if (b) {
      await page.getByRole('button', {name: 'Clear'}).first().click(); await page.waitForTimeout(400)
      await page.mouse.move(b.x + b.width * .3, b.y + b.height * .25); await page.mouse.down()
      for (let t = 0; t <= 20; t++) await page.mouse.move(b.x + b.width * (.3 + .25 * Math.sin(t / 20 * Math.PI)), b.y + b.height * (.25 + .5 * t / 20))
      await page.mouse.up(); await page.waitForTimeout(1200); await shot('drawn-overview')
    }
    // 2. sliding window playing (step 21)
    await jump(21); await page.locator('body').press(' '); await page.waitForTimeout(4200); await shot('slide-window-playing')
    await page.locator('body').press(' ')
    // 3. filter preset (step 22)
    await jump(22); await page.getByRole('button', {name: 'Vertical edge'}).first().click().catch(() => {}); await page.waitForTimeout(1500); await shot('filter-vertical-edge')
    await page.getByRole('button', {name: 'Reset all four'}).first().click().catch(() => {})
    // 4. hover a deep unit: move the mouse over the tower at step 31
    await jump(31); await shot('cone-selected')
    // 5. receptive-field check, 1D size check (steps 19, 12)
    await jump(12); { const f = page.locator('.kit input').nth(1); await f.fill('6').catch(() => {}); await page.getByRole('button', {name: 'Check'}).first().click().catch(() => {}); await page.waitForTimeout(600); await shot('check-1d-length') }
    // 6. quiz tab and index tab
    await page.getByText('Check yourself', {exact: true}).first().click().catch(() => {}); await page.waitForTimeout(1200); await shot('quiz')
    await page.getByText(/^Index/).first().click().catch(() => {}); await page.waitForTimeout(1200); await shot('index')
    // 7. orbit the overview
    await page.getByText('Walkthrough', {exact: true}).first().click().catch(() => {}); await jump(1)
    await page.mouse.move(400, 400); await page.mouse.down(); await page.mouse.move(640, 360, {steps: 12}); await page.mouse.up(); await page.waitForTimeout(1500); await shot('overview-orbit')
  }
  console.log(mode, files.length, 'steps captured of', total)
  await page.close()
}
writeFileSync(join(out, 'errors.txt'), errors.join('\n') || 'no errors')
console.log(errors.length ? errors.join('\n') : 'no browser errors')
await browser.close(); server.close()
