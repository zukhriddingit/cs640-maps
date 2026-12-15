// Run from this lecture directory. Same Vite bundling settings as maps/offline.mjs.
import {build} from 'vite'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const html=readFileSync('index.html','utf8')
const tag=html.match(/<script type="module" src="([^"]+)"><\/script>/)
const result=await build({configFile:false,base:'./',logLevel:'error',build:{
  write:false,assetsInlineLimit:Infinity,cssCodeSplit:false,
  rolldownOptions:{input:resolve(tag[1]),output:{codeSplitting:false}}}})
const output=result.output
const code=output.find(x=>x.type==='chunk').code.replaceAll('</script','<\\/script')
const css=output.filter(x=>x.fileName.endsWith('.css')).map(x=>x.source).join('\n')
const ready=html.replace(tag[0],()=>'<script type="module">'+code+'</script>').replace('</head>',()=>'<style>'+css+'</style></head>')
writeFileSync('review/offline.html',ready)
const tags='<script src="../../../node_modules/fflate/umd/index.js"></script><script src="../sim/capture.js"></script>'
writeFileSync('review/sweep.html',ready.replace('</body>',()=>tags+'</body>'))

