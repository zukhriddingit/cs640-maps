// Landing-page thumbnails: the opening view of every built map in dist/, light and night.
// Usage (from maps/): npm run build && node tools/thumbs.mjs [slug ...]   -> public/thumbs/<slug>-{light,night}.jpg (also copied into dist/thumbs)
import {chromium} from 'playwright'
import http from 'node:http'
import {readFileSync, existsSync, mkdirSync, readdirSync, copyFileSync} from 'node:fs'
import {resolve, extname, join} from 'node:path'
const root = resolve('dist')
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'}
const server = http.createServer((q, r) => {
  let p = join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'
  if (!p.startsWith(root) || !existsSync(p)) { r.writeHead(404); return r.end() }
  r.writeHead(200, {'content-type': types[extname(p)] ?? 'application/octet-stream'}); r.end(readFileSync(p))
}).listen(0)
const slugs = process.argv.length > 2 ? process.argv.slice(2) : readdirSync('cs640').filter(s => existsSync(join(root, 'cs640', s, 'index.html')))
for (const d of ['public/thumbs', 'dist/thumbs']) mkdirSync(d, {recursive: true})
const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
for (const slug of slugs) {
  const page = await browser.newPage({viewport: {width: 1440, height: 900}})
  await page.goto(`http://127.0.0.1:${server.address().port}/cs640/${slug}/index.html`); await page.waitForTimeout(6000)
  for (const mode of ['light', 'night']) {
    if (mode === 'night') { await page.getByRole('button', {name: /night/i}).first().click().catch(() => console.log(slug, 'no night toggle')); await page.waitForTimeout(1500) }
    const f = `public/thumbs/${slug}-${mode}.jpg`
    await page.screenshot({path: f, type: 'jpeg', quality: 70, clip: {x: 56, y: 62, width: 907, height: 605}})
    copyFileSync(f, `dist/thumbs/${slug}-${mode}.jpg`)
  }
  console.log(slug); await page.close()
}
await browser.close(); server.close()
