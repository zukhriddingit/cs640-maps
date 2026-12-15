import {build} from 'vite'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const html=readFileSync('index.html','utf8')
const {output}=await build({configFile:false,base:'./',logLevel:'error',build:{write:false,assetsInlineLimit:Infinity,cssCodeSplit:false,rolldownOptions:{input:resolve('src/main.ts'),output:{codeSplitting:false}}}})
const code=output.find(x=>x.type==='chunk').code.replaceAll('</script','<\\/script')
const css=output.filter(x=>x.fileName.endsWith('.css')).map(x=>x.source).join('\n')
const page=html.replace(/<script type="module".*?<\/script>/,()=>'<script type="module">'+code+'</script>').replace('</head>',()=>'<style>'+css+'</style></head>')
writeFileSync('offline.html',page)
const zip=readFileSync('../../node_modules/fflate/umd/index.js','utf8')
const capture=readFileSync('sim/capture.js','utf8')
writeFileSync('review/browser.html',page.replace('<body class="seq20">',()=>'<body class="seq20"><script>'+zip+'\n'+capture+'</script>'))
