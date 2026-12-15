import { readdirSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
const entries = ['index.html', ...readdirSync('cs640').map(s => 'cs640/'+s+'/index.html').filter(s=>existsSync(s))]
export default defineConfig({
  base: './',
  build: {chunkSizeWarningLimit: 950, rolldownOptions: {input: entries.map(s=>resolve(s))}}
})
