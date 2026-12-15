// Local copy of tools/shots.mjs, extended with hover, control and orbit captures (review/shots/extra/). Longer waits for camera flights on a loaded machine.
// Headless screenshots of ONE built map: every walkthrough step, light and night, plus console errors.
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
    if (s < total) { await page.locator('body').press('ArrowRight'); await page.waitForTimeout(+(opt.wait??3800)) }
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

// ---- extra captures: hover, controls, orbit (light mode)
if (!opt.noextra) {
  const page = await browser.newPage({viewport: {width: 1440, height: 900}})
  page.on('pageerror', e => errors.push(`[extra] pageerror ${e}`))
  page.on('console', m => m.type() === 'error' && errors.push(`[extra] console ${m.text()}`))
  const dir = join(out, 'extra'); mkdirSync(dir, {recursive: true})
  const shot = async name => page.screenshot({path: join(dir, name + '.jpg'), type: 'jpeg', quality: 72})
  const goStep = async n => { const [c, st] = n.split('/'); await page.goto(url + '#chapter=' + c + '&step=' + st); await page.reload(); await page.waitForTimeout(4500) }
  const pick = async (label, index) => { await page.locator(`.dock select[aria-label="${label}"]`).selectOption({index}); await page.waitForTimeout(2500) }
  await page.goto(url); await page.waitForTimeout(3000)
  // hover the middle of the stage on several steps
  const stage = page.locator('.stage canvas').first(); const box = await stage.boundingBox()
  for (const [hash, name, fx, fy] of [['1/2', 'hover-garden', .3, .6], ['2/1', 'hover-ganfloor', .48, .62], ['4/7', 'hover-slice', .5, .45]]) {
    await goStep(hash); await page.mouse.move(box.x + box.width * fx, box.y + box.height * fy); await page.waitForTimeout(1200); await shot(name)
  }
  await goStep('1/2'); await shot('step02-direct')
  await goStep('3/3'); await pick('VAE KL weight', 0); await shot('vae-beta0'); await pick('VAE KL weight', 2); await shot('vae-beta6'); await pick('VAE KL weight', 1)
  await page.mouse.click(box.x + box.width * .62, box.y + box.height * .3); await page.waitForTimeout(2500); await shot('vae-click-tile')
  await goStep('2/10'); await page.locator('.dock select[aria-label="GAN run"]').selectOption({index: 1}); await page.waitForTimeout(2500); await shot('gan-collapsed')
  await goStep('4/1'); await pick('Diffusion sampler', 6); await shot('df-onejump'); await pick('Diffusion sampler', 3); await shot('df-ddim10')
  // orbit the overview
  await goStep('1/1')
  await page.mouse.move(box.x + box.width * .5, box.y + box.height * .5); await page.mouse.down(); await page.mouse.move(box.x + box.width * .25, box.y + box.height * .42, {steps: 12}); await page.mouse.up(); await page.waitForTimeout(1500); await shot('orbit-overview')
  await page.close()
}
writeFileSync(join(out, 'errors.txt'), errors.join('\n') || 'no errors')
console.log(errors.length ? errors.join('\n') : 'no browser errors')
await browser.close(); server.close()
