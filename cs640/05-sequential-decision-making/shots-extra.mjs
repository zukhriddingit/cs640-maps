// Extra headless captures for this map: orbit, hover cards, live controls, hand checks, quiz, narrow window.
// Usage (from maps/): node cs640/05-sequential-decision-making/shots-extra.mjs
import {chromium} from 'playwright'
import http from 'node:http'
import {readFileSync, existsSync, mkdirSync, writeFileSync, rmSync} from 'node:fs'
import {resolve, extname, join, dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, 'review/site')
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.svg':'image/svg+xml'}
const server = http.createServer((q, r) => {
  let p = join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'
  if (!p.startsWith(root) || !existsSync(p)) { r.writeHead(404); return r.end() }
  r.writeHead(200, {'content-type': types[extname(p)] ?? 'application/octet-stream'}); r.end(readFileSync(p))
}).listen(0)
const base = `http://127.0.0.1:${server.address().port}/index.html`
const out = join(here, 'review/extra'); rmSync(out, {recursive: true, force: true}); mkdirSync(out, {recursive: true})
const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
const errors = []
const shot = (page, name) => page.screenshot({path: join(out, name + '.jpg'), type: 'jpeg', quality: 75})
async function open(mode = 'light', size = {width: 1440, height: 900}, hash = '') {
  const page = await browser.newPage({viewport: size})
  page.on('pageerror', e => errors.push(`[${mode}] pageerror ${e}`))
  page.on('console', m => m.type() === 'error' && errors.push(`[${mode}] console ${m.text()}`))
  await page.goto(base + hash); await page.waitForTimeout(2500)
  if (mode === 'night') { await page.getByRole('button', {name: /night/i}).first().click(); await page.waitForTimeout(700) }
  return page
}
async function go(page, n) {
  // walk with the keyboard from step 1
  await page.evaluate(() => document.activeElement?.blur())
  const cur = await page.evaluate(() => +document.body.innerText.match(/\b(\d+)\s*\/\s*35\b/)[1])
  for (let i = cur; i < n; i++) await page.locator('body').press('ArrowRight')
  for (let i = cur; i > n; i--) await page.locator('body').press('ArrowLeft')
  await page.waitForTimeout(2200)
}
const stage = async page => (await page.locator('.stage canvas').first().boundingBox())

for (const mode of ['light', 'night']) {
  const page = await open(mode)
  await shot(page, `${mode}-overview`)
  // orbit: drag the stage
  const b = await stage(page)
  for (const [i, dx] of [[1, 260], [2, -520]].entries()) {
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + dx[1], b.y + b.height / 2 - 40, {steps: 12}); await page.mouse.up()
    await page.waitForTimeout(900); await shot(page, `${mode}-orbit-${i}`)
  }
  await page.close()
}
{
  const page = await open('light')
  // Bandit lab: incremental-update check, pull ×10, run 2000 agents
  await go(page, 19)
  await page.locator('.checker input').first().fill('0.5')
  await page.getByRole('button', {name: 'Check', exact: true}).first().click(); await page.waitForTimeout(400)
  await shot(page, 'check-incremental-wrong')
  const prompt = await page.locator('.checker .prompt').first().innerText()
  const m = prompt.match(/Q = ([\d.]+) after (\d+) pulls?\. Pull \d+ gives R = ([\d.\-]+)/)
  if (m) { const q = +m[1], n = +m[2], r = +m[3]; await page.locator('.checker input').first().fill((q + (r - q) / (n + 1)).toFixed(3)) }
  await page.getByRole('button', {name: 'Check', exact: true}).first().click(); await page.waitForTimeout(400)
  await shot(page, 'check-incremental-right')
  await page.locator('.dock button', {hasText: '×10'}).first().click(); await page.waitForTimeout(700)
  await page.locator('.dock button', {hasText: 'Run 2000 agents'}).first().click(); await page.waitForTimeout(1500)
  await shot(page, 'controls-run-midway')
  await page.waitForTimeout(6000)
  await shot(page, 'controls-run-done')
  // hover a pillar
  const b = await stage(page)
  let hovered = false
  for (let y = 0.25; y < 0.7 && !hovered; y += 0.05) for (let x = 0.3; x < 0.7 && !hovered; x += 0.05) {
    await page.mouse.move(b.x + b.width * x, b.y + b.height * y); await page.waitForTimeout(60)
    hovered = await page.locator('.inspect:not([hidden])').count().then(c => c > 0).catch(() => false)
  }
  await page.waitForTimeout(400); await shot(page, 'hover-pier')
  // UCB hand check
  await go(page, 27)
  await page.locator('.checker .buttons button').first().click(); await page.waitForTimeout(400)
  await shot(page, 'check-ucb')
  // planner: A* and a new goal
  await go(page, 9)
  await page.locator('.dock button', {hasText: 'A*'}).first().click(); await page.waitForTimeout(700)
  await page.locator('select[title="Goal"]').selectOption({index: 5}); await page.waitForTimeout(900)
  await shot(page, 'controls-planner-astar')
  await go(page, 11)
  for (let k = 0; k < 1; k++) await page.locator('input[type=range]').first().press('ArrowRight')
  await page.waitForTimeout(900); await shot(page, 'controls-csp-k3')
  // Where rewards come from: the step note and the collapsed Go deeper
  await go(page, 13)
  await shot(page, 'rewards-note')
  await page.locator('details.more summary').first().click(); await page.waitForTimeout(400)
  await page.locator('details.more').first().scrollIntoViewIfNeeded(); await shot(page, 'rewards-deeper-open')
  // LinUCB late round
  await go(page, 34)
  await page.locator('input[type=range]').first().fill('250'); await page.waitForTimeout(900)
  await shot(page, 'controls-linucb-250')
  // quiz
  await page.getByRole('tab', {name: /Check yourself/}).click().catch(async () => page.getByText('Check yourself').first().click())
  await page.waitForTimeout(500)
  await page.getByRole('button', {name: 'False'}).first().click().catch(() => {}); await page.waitForTimeout(400)
  await shot(page, 'quiz')
  await page.close()
}
{
  const page = await open('light', {width: 1100, height: 760})
  await shot(page, 'narrow-overview')
  await go(page, 20); await shot(page, 'narrow-bandit')
  await page.close()
}
{
  // URL state round trip: load a saved hash
  const page = await open('light')
  await go(page, 25)
  const url = page.url()
  const p2 = await browser.newPage({viewport: {width: 1440, height: 900}})
  p2.on('pageerror', e => errors.push(`[restore] pageerror ${e}`))
  await page.close(); await p2.goto(url, {waitUntil: 'domcontentloaded', timeout: 90000}); await p2.waitForTimeout(5000); await p2.screenshot({path: join(out, 'restore.jpg'), type: 'jpeg', quality: 75})
  writeFileSync(join(out, 'restore-url.txt'), url)
  await p2.close()
}
writeFileSync(join(out, 'errors.txt'), errors.join('\n') || 'no errors')
console.log(errors.length ? errors.join('\n') : 'no browser errors')
await browser.close(); server.close()
