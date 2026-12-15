// Build a file:// companion to the normal multi-page Vite production site.
// Bundle entries separately so there are no cross-origin imports under file://.
import {build} from 'vite'
import {readFileSync,readdirSync,existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
const entries=['index.html',...readdirSync('cs640').map(s=>'cs640/'+s+'/index.html').filter(f=>existsSync(f))]
for(const page of entries){
  const html=readFileSync(page,'utf8')
  const match=html.match(/<script type="module" src="([^"]+)"><\/script>/)
  if(!match)throw Error('Expected one local module entry in '+page)
  const input=resolve(dirname(page),match[1])
  const result=await build({configFile:false,base:'./',logLevel:'error',build:{
    write:false,assetsInlineLimit:Infinity,cssCodeSplit:false,
    rolldownOptions:{input,output:{codeSplitting:false}}}})
  const output=result.output
  const code=output.find(x=>x.type==='chunk').code.replaceAll('</script','<\\/script')
  const css=output.filter(x=>x.fileName.endsWith('.css')).map(x=>x.source).join('\n')
  const ready=html.replace(match[0],()=>'<script type="module">'+code+'</script>').replace('</head>',()=>'<style>'+css+'</style></head>')
  const name=resolve('offline',page)
  mkdirSync(dirname(name),{recursive:true})
  writeFileSync(name,ready)
  console.log(name)
}
