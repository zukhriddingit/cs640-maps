import {chromium} from 'playwright'
import http from 'node:http'
import {readFileSync, existsSync, readdirSync} from 'node:fs'
import {resolve, extname, join} from 'node:path'
const root = resolve('dist')
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.jpg':'image/jpeg'}
const miss = []
const server = http.createServer((q, r) => {
  let p = join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'
  if (!p.startsWith(root) || !existsSync(p)) { miss.push(q.url); r.writeHead(404); return r.end() }
  r.writeHead(200, {'content-type': types[extname(p)] ?? 'application/octet-stream'}); r.end(readFileSync(p))
}).listen(0)
const base = `http://127.0.0.1:${server.address().port}/`
const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
for (const path of ['index.html', ...readdirSync('dist/cs640').map(s => `cs640/${s}/index.html`)]) {
  const page = await browser.newPage({viewport: {width: 1440, height: 900}}); const errs = []
  page.on('pageerror', e => errs.push('pageerror ' + e)); page.on('console', m => m.type() === 'error' && errs.push(m.text()))
  page.on('request', q => { if (!q.url().startsWith(base) && !q.url().startsWith('data:') && !q.url().startsWith('blob:')) errs.push('EXTERNAL ' + q.url()) })
  await page.goto(base + path); await page.waitForTimeout(3000)
  if (path !== 'index.html') { await page.locator('body').press('ArrowRight'); await page.waitForTimeout(1200) }
  const steps = await page.evaluate(() => (document.body.innerText.match(/\b\d+\s*\/\s*(\d+)\b/) || [])[1])
  console.log(path, 'steps', steps, errs.length ? errs.join(' | ') : 'ok'); await page.close()
}
console.log('404s:', miss.join(' ') || 'none')
await browser.close(); server.close()
