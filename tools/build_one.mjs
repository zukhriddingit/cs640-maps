// Typecheck and build ONE map on its own, so a neighbour's half-written code cannot break you.
// Usage (from maps/): node tools/build_one.mjs <slug>
// Output: cs640/<slug>/review/site/  (a complete static site for that map)
import {build} from 'vite'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {existsSync, writeFileSync} from 'node:fs'
const slug = process.argv[2]
if (!slug || !existsSync(`cs640/${slug}/index.html`)) { console.error('usage: node tools/build_one.mjs <slug>  (cs640/<slug>/index.html must exist)'); process.exit(2) }
const tsconfig = `cs640/${slug}/tsconfig.json`
if (!existsSync(tsconfig)) writeFileSync(tsconfig, '{"extends":"../../tsconfig.json","include":["src","../../engine"]}\n')
try { execFileSync('npx', ['tsc', '--noEmit', '-p', tsconfig], {stdio: 'inherit'}) }
catch { console.error('TYPECHECK FAILED'); process.exit(1) }
await build({configFile: false, root: resolve(`cs640/${slug}`), base: './', logLevel: 'warn',
  build: {outDir: resolve(`cs640/${slug}/review/site`), emptyOutDir: true, chunkSizeWarningLimit: 4000}})
console.log('built cs640/' + slug + '/review/site')
