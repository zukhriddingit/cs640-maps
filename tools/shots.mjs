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
writeFileSync(join(out, 'errors.txt'), errors.join('\n') || 'no errors')
console.log(errors.length ? errors.join('\n') : 'no browser errors')
await browser.close(); server.close()
