// From maps, after building offline copies of the pilot and atlas.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
const page=readFileSync('offline/cs640/21-large-language-models/index.html','utf8')
const atlas=readFileSync('offline/index.html','utf8')
mkdirSync('.tmp',{recursive:true})
const tags='<script src="../node_modules/fflate/umd/index.js"></script><script src="../cs640/21-large-language-models/sim/capture.js"></script>'
const sheet=atlas.slice(atlas.indexOf('<main'),atlas.indexOf('</body>'))
// Keep the two production bundles independent. The atlas initializes first and stays offscreen.
const extra='<div style="position:absolute;left:-3000px">'+atlas.match(/<style>[\s\S]*?<\/style>/)[0]+sheet+'</div>'
writeFileSync('.tmp/review.html',page.replace('<body>',()=>'<body>'+extra).replace('</body>',()=>tags+'</body>'))
console.log('Open maps/.tmp/review.html in Chrome. After the sweep, choose Save and select the lecture review folder.')
