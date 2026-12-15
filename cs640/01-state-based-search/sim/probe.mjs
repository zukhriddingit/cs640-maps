// Ad-hoc probe: open the built map at a hash and print the dock status + console.
import {chromium} from 'playwright'
import http from 'node:http'
import {readFileSync, existsSync} from 'node:fs'
import {resolve, extname, join} from 'node:path'
const root = resolve('cs640/01-state-based-search/review/site')
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'}
const server = http.createServer((q, r) => { let p = join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'
  if (!p.startsWith(root) || !existsSync(p)) { r.writeHead(404); return r.end() }
  r.writeHead(200, {'content-type': types[extname(p)] ?? 'application/octet-stream'}); r.end(readFileSync(p)) }).listen(0)
const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']})
const page = await browser.newPage({viewport: {width: +(process.env.W ?? 1440), height: +(process.env.H ?? 900)}})
page.on('console', m => console.log('console', m.type(), m.text()))
page.on('pageerror', e => console.log('pageerror', e))
await page.goto(`http://127.0.0.1:${server.address().port}/index.html${process.argv[2] ?? ''}`); await page.waitForTimeout(2000)
for (const a of process.argv.slice(3)) { if (a === 'right') await page.locator('body').press('ArrowRight'); else await page.evaluate(a); await page.waitForTimeout(800) }
console.log(await page.evaluate(() => document.querySelector('.feedback')?.textContent + ' | ' + document.querySelector('.counter')?.textContent + ' | ' + location.hash))
if (process.env.SHOT) await page.screenshot({path: process.env.SHOT})
await browser.close(); server.close()
