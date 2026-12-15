// Extra review captures for map 10, extending tools/shots.mjs: settled step shots (longer waits than the
// shared tool, whose 1.9 s is shorter than a camera flight under software WebGL), hovers, the dock controls,
// orbit, a small window, the quiz and index tabs, and night mode.
// Usage (from maps/): node cs640/10-policy-gradients/tools/shots-extra.mjs [--part=steps|extra|all] [--steps=1,2]
import {chromium} from 'playwright'
import http from 'node:http'
import {readFileSync, existsSync, mkdirSync, writeFileSync, rmSync, readdirSync} from 'node:fs'
import {resolve, extname, join} from 'node:path'
const opt = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')))
const part = opt.part ?? 'all'
const root = resolve('cs640/10-policy-gradients/review/site')
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.svg':'image/svg+xml'}
const server = http.createServer((q, r) => {
  let p = join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'
  if (!p.startsWith(root) || !existsSync(p)) { r.writeHead(404); return r.end() }
  r.writeHead(200, {'content-type': types[extname(p)] ?? 'application/octet-stream'}); r.end(readFileSync(p))
}).listen(0)
const base = `http://127.0.0.1:${server.address().port}/index.html`
const out = resolve('cs640/10-policy-gradients/review/extra')
const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
const errors = []
async function open(width = 1440, height = 900) {
  const page = await browser.newPage({viewport: {width, height}})
  page.on('pageerror', e => errors.push(`pageerror ${e}`))
  page.on('console', m => m.type() === 'error' && errors.push(`console ${m.text()}`))
  return page
}
async function sheet(files, name) {
  for (let i = 0; i < files.length; i += 9) {
    const imgs = files.slice(i, i + 9).map(f => `<figure><img src="data:image/jpeg;base64,${readFileSync(f).toString('base64')}"><figcaption>${f.split('/').pop()}</figcaption></figure>`).join('')
    const b2 = await chromium.launch()   // a clean browser: the WebGL one may refuse further captures
    const s = await b2.newPage({viewport: {width: 1620, height: 1060}})
    await s.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:6px;font:13px monospace;color:#ddd">${imgs}<style>figure{margin:0}img{width:100%;display:block}</style>`)
    await s.screenshot({path: join(out, `sheet-${name}-${String(i / 9 + 1).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 70}); await b2.close()
  }
}
const shot = async (page, dir, name) => { const f = join(out, dir, name + '.jpg'); await page.screenshot({path: f, type: 'jpeg', quality: 78}); return f }
// steps through the hash, settled: one load per step so every shot is the step's own default state
async function steps(mode) {
  mkdirSync(join(out, mode), {recursive: true})
  // A fresh page per chapter: one long software-WebGL session eventually fails to capture.
  const fresh = async (hash) => {
    const page = await open()
    await page.goto(base + (hash ? '#' + hash : '')); await page.waitForTimeout(2500)
    if (mode === 'night') { await page.getByRole('button', {name: /night/i}).first().click(); await page.waitForTimeout(500) }
    return page
  }
  let page = await fresh('')
  const chapters = await page.evaluate(() => [...document.querySelector('select.chapter').options].length)
  const files = []
  let k = 0
  const want = opt.steps ? opt.steps.split(',').map(Number) : null
  for (let c = 1; c <= chapters; c++) {
    if (c > 1) { await page.close(); page = await fresh(`chapter=${c}&step=1`) }
    for (let s = 1; ; s++) {
      await page.evaluate(([c, s]) => { location.hash = `chapter=${c}&step=${s}` }, [c, s])
      await page.waitForTimeout(400)
      const ok = await page.evaluate(([c, s]) => document.querySelectorAll('.stops button').length >= s && document.querySelector('select.chapter').selectedIndex === c - 1, [c, s])
      if (!ok) break
      k++
      if (want && !want.includes(k)) continue
      await page.waitForTimeout(3800)
      files.push(await shot(page, mode, `step-${String(k).padStart(2, '0')}`))
    }
  }
  await page.close()
  await sheet(files, mode)
  console.log(mode, files.length)
}
async function extra() {
  mkdirSync(join(out, 'ui'), {recursive: true})
  const files = []
  const page = await open()
  const go = async (hash, wait = 4200) => { await page.goto(base + '#' + hash); await page.waitForTimeout(wait) }
  const hover = async (id, i, name) => {
    const at = await page.evaluate(([id, i]) => window.pg10.screenOf(id, i), [id, i])
    if (!at) { errors.push('no screen position for ' + id); return }
    const box = await page.locator('.stage canvas').first().boundingBox()
    await page.mouse.move(box.x + at[0], box.y + at[1]); await page.waitForTimeout(1200)
    files.push(await shot(page, 'ui', name))
  }
  // hovers on the main objects
  await go('chapter=2&step=4'); await hover('corridor', 1, 'hover-corridor-cell2')
  await go('chapter=3&step=3'); await hover('mu', 0, 'hover-mu-S')
  await go('chapter=3&step=1'); await hover('dune', 37, 'hover-dune-rib')
  await go('chapter=5&step=1'); await hover('hR', 22, 'hover-lane-bin')
  await go('chapter=6&step=1'); await hover('gland', 300, 'hover-gauss-land')
  await go('chapter=7&step=1'); await hover('replay', 20, 'hover-replay')
  // controls: sample and apply an episode, then twenty more
  await go('chapter=4&step=1')
  await page.getByRole('button', {name: 'Sample an episode'}).click(); await page.waitForTimeout(5000)
  files.push(await shot(page, 'ui', 'bench-sampled'))
  await hover('tape', 3, 'hover-tape')
  await page.getByRole('button', {name: 'Apply update'}).click(); await page.waitForTimeout(1500)
  files.push(await shot(page, 'ui', 'bench-applied'))
  await page.getByRole('button', {name: 'Sample and apply × 20'}).click(); await page.waitForTimeout(2500)
  files.push(await shot(page, 'ui', 'bench-applied-20'))
  // the baseline slider and the blind critic
  await go('chapter=5&step=2')
  await page.getByRole('button', {name: 'b = 0'}).click(); await page.waitForTimeout(2500)
  files.push(await shot(page, 'ui', 'baseline-b0'))
  await page.getByRole('button', {name: 'Critic blind like the actor'}).click(); await page.waitForTimeout(2500)
  files.push(await shot(page, 'ui', 'baseline-blind'))
  // Pr(right) slider to the best policy, dune view
  await go('chapter=3&step=1')
  await page.getByRole('button', {name: 'best 0.586'}).click(); await page.waitForTimeout(2500)
  files.push(await shot(page, 'ui', 'dune-best'))
  // method replay at a third of the way
  await page.getByRole('button', {name: 'Replay the runs'}).click(); await page.waitForTimeout(2600)
  files.push(await shot(page, 'ui', 'dune-replaying'))
  // Gaussian: learn with exp, then direct σ
  await go('chapter=6&step=2')
  await page.getByRole('button', {name: 'Learn 600 episodes'}).click(); await page.waitForTimeout(9000)
  files.push(await shot(page, 'ui', 'gauss-exp-learned'))
  await page.locator('select').filter({hasText: 'σ = θ_σ directly'}).selectOption({index: 1}); await page.waitForTimeout(1500)
  await page.getByRole('button', {name: 'Learn 600 episodes'}).click(); await page.waitForTimeout(9000)
  files.push(await shot(page, 'ui', 'gauss-direct-failed'))
  // DQN from scratch, midway
  await go('chapter=7&step=1')
  await page.getByRole('button', {name: 'Train from scratch'}).click(); await page.waitForTimeout(2000)
  files.push(await shot(page, 'ui', 'dqn-training'))
  // max bias with more actions
  await go('chapter=7&step=2')
  await page.evaluate(() => { const r = [...document.querySelectorAll('.dock input[type=range]')][0]; r.value = '20'; r.dispatchEvent(new Event('input', {bubbles: true})) }); await page.waitForTimeout(2500)
  files.push(await shot(page, 'ui', 'maxbias-K20'))
  // the drill: wrong then the worked answer
  await go('chapter=4&step=6')
  await page.locator('.drill input').first().fill('0.5'); await page.locator('.drill .q').first().getByRole('button', {name: 'Check'}).click()
  await page.locator('.drill details').first().evaluate(d => d.open = true); await page.waitForTimeout(600)
  files.push(await shot(page, 'ui', 'drill-checked'))
  // orbit the overview
  await go('chapter=1&step=1')
  const box = await page.locator('.stage canvas').first().boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 - 260, box.y + box.height / 2 - 60, {steps: 12}); await page.mouse.up(); await page.waitForTimeout(2500)
  files.push(await shot(page, 'ui', 'orbit'))
  // the tabs
  await go('chapter=1&step=1')
  await page.getByRole('button', {name: /Check yourself/}).first().click(); await page.waitForTimeout(1000)
  files.push(await shot(page, 'ui', 'quiz'))
  await page.getByRole('button', {name: /Index/}).first().click(); await page.waitForTimeout(1000)
  files.push(await shot(page, 'ui', 'index'))
  await page.close()
  // a smaller window
  const small = await open(1280, 720)
  await small.goto(base); await small.waitForTimeout(4500)
  files.push(await shot(small, 'ui', 'small-overview'))
  await small.goto(base + '#chapter=3&step=1'); await small.waitForTimeout(4500)
  files.push(await shot(small, 'ui', 'small-dune'))
  await small.close()
  await sheet(files, 'ui')
  console.log('extra', files.length)
}
if (part === 'sheets') for (const d of ['light', 'night', 'ui']) if (existsSync(join(out, d))) await sheet(readdirSync(join(out, d)).sort().map(f => join(out, d, f)), d)
if (part === 'all' || part === 'steps') { rmSync(join(out, 'light'), {recursive: true, force: true}); await steps('light') }
if (part === 'all' || part === 'night') { rmSync(join(out, 'night'), {recursive: true, force: true}); await steps('night') }
if (part === 'all' || part === 'extra') { rmSync(join(out, 'ui'), {recursive: true, force: true}); await extra() }
writeFileSync(join(out, `errors-${part}.txt`), errors.join('\n') || 'no errors')
console.log(errors.length ? errors.join('\n') : 'no browser errors')
await browser.close(); server.close()
