// Debug probe: open the built map at a hash, run a few actions, screenshot. Usage (from maps/):
// node cs640/10-policy-gradients/tools/probe.mjs '<hash>' out.jpg [wait-ms] [js]
import {chromium} from 'playwright'
import http from 'node:http'
import {readFileSync, existsSync} from 'node:fs'
import {resolve, extname, join} from 'node:path'
const [hash = '', out = 'probe.jpg', wait = '2500', js = ''] = process.argv.slice(2)
const root = resolve('cs640/10-policy-gradients/review/site')
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2'}
const server = http.createServer((q, r) => {
  let p = join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'
  if (!p.startsWith(root) || !existsSync(p)) { r.writeHead(404); return r.end() }
  r.writeHead(200, {'content-type': types[extname(p)] ?? 'application/octet-stream'}); r.end(readFileSync(p))
}).listen(0)
const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
const page = await browser.newPage({viewport: {width: 1440, height: 900}})
page.on('pageerror', e => console.log('pageerror', e))
page.on('console', m => console.log('console', m.type(), m.text()))
await page.goto(`http://127.0.0.1:${server.address().port}/index.html${hash ? '#' + hash : ''}`)
await page.waitForTimeout(+wait)
if (js) console.log(await page.evaluate(js))
await page.waitForTimeout(800)
await page.screenshot({path: out, type: 'jpeg', quality: 80})
await browser.close(); server.close()
