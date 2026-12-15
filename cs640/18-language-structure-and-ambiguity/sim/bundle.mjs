import {build} from 'vite'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
const html=readFileSync('index.html','utf8')
const {output}=await build({configFile:false,base:'./',logLevel:'error',build:{
 write:false,assetsInlineLimit:Infinity,cssCodeSplit:false,
 rolldownOptions:{input:resolve('src/main.ts'),output:{codeSplitting:false}}}})
const code=output.find(x=>x.type==='chunk').code.replaceAll('</script','<\\/script')
const css=output.filter(x=>x.fileName.endsWith('.css')).map(x=>x.source).join('\n')
const ready=html.replace(/<script type="module".*?<\/script>/,()=>'<script type="module">'+code+'</script>').replace('</head>',()=>'<style>'+css+'</style></head>')
mkdirSync('review/site',{recursive:true})
writeFileSync('review/site/index.html',ready)
const monitor='<script>window.errors=[];window.onerror=(m,u,l,c)=>errors.push(m+" at "+l+"."+c);window.addEventListener("unhandledrejection",e=>errors.push(String(e.reason)));const error=console.error;console.error=(...a)=>{errors.push(a.join(" "));error(...a)}</script>'
const tail='<script src="../../../node_modules/fflate/umd/index.js"></script><script src="../sim/capture.js"></script>'
writeFileSync('review/test.html',ready.replace('<head>','<head>'+monitor).replace('</body>',tail+'</body>'))
