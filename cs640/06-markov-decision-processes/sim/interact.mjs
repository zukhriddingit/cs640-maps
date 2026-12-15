// Interaction captures for this map: hover cards, panel checkers, controls, zone pills, URL state, orbit.
// Usage (from maps/): node cs640/06-markov-decision-processes/sim/interact.mjs
// Output: cs640/06-markov-decision-processes/review/interact/*.jpg and log.txt
import {chromium} from 'playwright'
import http from 'node:http'
import {readFileSync, existsSync, mkdirSync, writeFileSync, rmSync} from 'node:fs'
import {resolve, extname, join} from 'node:path'
const slug = '06-markov-decision-processes'
const root = resolve(`cs640/${slug}/review/site`)
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'}
const server = http.createServer((q, r) => {
  let p = join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'
  if (!p.startsWith(root) || !existsSync(p)) { r.writeHead(404); return r.end() }
  r.writeHead(200, {'content-type': types[extname(p)] ?? 'application/octet-stream'}); r.end(readFileSync(p))
}).listen(0)
const url = `http://127.0.0.1:${server.address().port}/index.html`
const out = resolve(`cs640/${slug}/review/interact`); rmSync(out, {recursive: true, force: true}); mkdirSync(out, {recursive: true})
const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
const log = []
const page = await browser.newPage({viewport: {width: 1440, height: 900}})
page.on('pageerror', e => log.push(`pageerror ${e}`))
page.on('console', m => m.type() === 'error' && log.push(`console ${m.text()}`))
const shot = async name => { await page.waitForTimeout(900); await page.screenshot({path: join(out, name + '.jpg'), type: 'jpeg', quality: 74}) }
const step = async n => { await page.goto(url); await page.waitForTimeout(2200); for (let i = 1; i < n; i++) { await page.locator('body').press('ArrowRight'); await page.waitForTimeout(250) } await page.waitForTimeout(2000) }
const text = async sel => (await page.locator(sel).first().innerText().catch(() => '')).trim()

// 1 · zone pill click in the overview
await step(1)
await page.mouse.click(748, 278); await page.waitForTimeout(2200)
log.push('pill click → ' + await text('h1')); await shot('01-pill-gridworld')

// 2 · hover the Beacon wake row 0 and the Grove rod
await step(14)
for (const [x, y, n] of [[230, 520, 'a'], [470, 200, 'b'], [700, 280, 'c']]) { await page.mouse.move(x, y); await shot('02-hover-wake-' + n) }

// 3 · play the reveal: mid-animation frame
await step(6)
await page.locator('body').press('Space'); await page.waitForTimeout(9000); await shot('03-reveal-mid')

// 4 · return checker: right, then wrong
await step(11)
const g0 = page.getByLabel('Your G₀')
await g0.fill('2'); await page.getByRole('button', {name: 'Check', exact: true}).first().click(); await page.waitForTimeout(400)
log.push('return check (2): ' + await text('.extra .kit-out .good, .extra .kit-out .bad')); await shot('04-return-right')
await page.getByLabel('Rewards').fill('2, 7, 7, 7'); await page.getByLabel('γ', {exact: true}).last().fill('0.9'); await g0.fill('20')
await page.getByRole('button', {name: 'Check', exact: true}).first().click(); await page.waitForTimeout(400)
log.push('return check (20 for 2,7,7,7 γ .9): ' + await text('.extra .kit-out pre')); await shot('05-return-wrong')

// 5 · one-step backup checker with the student's answer
await step(15)
await page.getByLabel('Your v(s)').fill('8.34'); await page.getByRole('button', {name: 'Check', exact: true}).first().click(); await page.waitForTimeout(400)
log.push('backup check: ' + (await text('.extra .kit-out')).replace(/\n/g, ' | ')); await shot('06-backup-check')

// 6 · small value solve checker: a two-state problem (Cinder made a dead self-loop)
await step(16)
const cells = page.locator('.extra .grid-in input')
const twoState = [[.5, .5, 0, 1], [.2, .8, 0, 0], [0, 0, 1, 0]]
const g = page.locator('.extra .kit label.field input').first(); await g.fill('0.9')
for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) await cells.nth(i * 5 + j).fill(String(twoState[i][j]))
await page.getByRole('button', {name: 'Check', exact: true}).first().click(); await page.waitForTimeout(400)
log.push('solve check: ' + (await text('.extra .kit-out')).replace(/\n/g, ' | ')); await shot('07-solve-check')

// 7 · γ slider: wakes and rods rescale
await step(14)
const gs = page.locator('.dock input[type=range]').first()
await gs.fill('0.5'); await gs.dispatchEvent('input'); await page.waitForTimeout(800)
log.push('γ .5 summary: ' + await text('.summary')); log.push('hash: ' + await page.evaluate(() => location.hash))
await shot('08-gamma-05')
const hash = await page.evaluate(() => location.hash)
await page.goto(url + hash); await page.waitForTimeout(2500)
log.push('after reload summary: ' + await text('.summary') + ' · h1 ' + await text('h1')); await shot('09-hash-restore')

// 8 · policy: optimal rule in "A rule at every island"
await step(21)
await page.locator('.dock select').nth(2).selectOption({index: 2}); await page.waitForTimeout(800)
log.push('optimal policy summary: ' + await text('.summary')); await shot('10-policy-optimal')

// 9 · bad transition row
await step(5)
const pin = page.locator('.extra .grid-in input').first(); await pin.fill('0.5'); await pin.dispatchEvent('change'); await page.waitForTimeout(400)
log.push('bad row: ' + await text('.extra .kit-out')); await shot('11-bad-row')
await page.getByRole('button', {name: 'Normalize rows'}).click(); await page.waitForTimeout(800)
log.push('normalized summary: ' + await text('.summary')); await shot('12-normalized')

// 10 · history test with momentum, then augmented state
await step(3)
await page.locator('.extra select').first().selectOption({index: 2}); await page.waitForTimeout(1200)
log.push('augmented: ' + await text('.extra .kit-out')); await shot('13-history-augmented')

// 11 · robot: β low makes searching when low lose
await step(19)
const beta = page.locator('.extra input[type=range]').nth(1); await beta.fill('0.1'); await beta.dispatchEvent('input'); await page.waitForTimeout(800)
log.push('robot β .1: ' + (await text('.extra pre.kit-out')).replace(/\n/g, ' | ')); await shot('14-robot-beta')

// 12 · quiz and index tabs, night mode, orbit
await step(1)
await page.getByRole('tab', {name: /check yourself/i}).click().catch(() => page.getByText('Check yourself').click()); await shot('15-quiz')
await page.getByText('Index', {exact: false}).first().click(); await shot('16-index')
await step(1)
await page.getByRole('button', {name: /night/i}).first().click(); await shot('17-night-overview')
await page.mouse.move(500, 450); await page.mouse.down(); await page.mouse.move(650, 380, {steps: 12}); await page.mouse.up(); await shot('18-orbit')
await step(31); await shot('19-night-grid')

writeFileSync(join(out, 'log.txt'), log.join('\n'))
console.log(log.join('\n'))
await browser.close(); server.close()
