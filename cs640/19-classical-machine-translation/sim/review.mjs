// Run in this lecture folder. Vite options match the single-file companion.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {build} from 'vite'
const result=await build({configFile:false,base:'./',logLevel:'error',build:{
  write:false,assetsInlineLimit:Infinity,cssCodeSplit:false,
  rolldownOptions:{input:resolve('src/main.ts'),output:{codeSplitting:false}}}})
const js=result.output.find(x=>x.type==='chunk').code.replaceAll('</script','<\\/script')
const css=result.output.filter(x=>x.fileName.endsWith('.css')).map(x=>x.source).join('\n')
const html=readFileSync('index.html','utf8').replace(/<script.*<\/script>/,()=>'<script type="module">'+js+'</script>').replace('</head>',()=>'<style>'+css+'</style></head>')
mkdirSync('review',{recursive:true})
writeFileSync('review/offline.html',html)
const zip=readFileSync('../../node_modules/fflate/umd/index.js','utf8')
const capture=readFileSync('sim/capture.js','utf8')
writeFileSync('review/capture.html',html.replace('</body>',()=>'<script>'+zip+'\n'+capture+'</script></body>'))
