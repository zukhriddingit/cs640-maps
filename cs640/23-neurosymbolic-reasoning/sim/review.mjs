// Run from the map directory. Like offline.mjs but writes only here.
import {build} from 'vite'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const {output}=await build({configFile:false,base:'./',logLevel:'error',build:{
 write:false,assetsInlineLimit:Infinity,cssCodeSplit:false,
 rolldownOptions:{input:resolve('src/main.ts'),output:{codeSplitting:false}}}})
const code=output.find(x=>x.type==='chunk').code.replaceAll('</script','<\\/script')
const css=output.filter(x=>x.fileName.endsWith('.css')).map(x=>x.source).join('\n')
const page=readFileSync('index.html','utf8').replace(/<script .*?<\/script>/,()=>'<script type="module">'+code+'</script>').replace('</head>',()=>'<style>'+css+'</style></head>')
writeFileSync('review/map.html',page)
const hooks='<script>history.replaceState(null,"",location.pathname);window.errors=[];const oldError=console.error;console.error=(...e)=>{errors.push(e.join(" "));oldError(...e)};window.addEventListener("error",e=>errors.push(e.message));window.addEventListener("unhandledrejection",e=>errors.push(String(e.reason)));</script>'
writeFileSync('review/check.html',page.replace('<head>','<head>'+hooks).replace('</body>','<script src="../../../node_modules/fflate/umd/index.js"></script><script src="../sim/capture.js"></script></body>'))
