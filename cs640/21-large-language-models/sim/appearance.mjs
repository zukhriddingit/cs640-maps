import assert from 'node:assert/strict'
import {paper,signedColor,shareColor,familyHue,palette} from '../../../engine/appearance.ts'
import {initial,tower,compute} from '../src/tower.ts'

const lum=hex=>[1,3,5].reduce((sum,offset,i)=>{
 const v=parseInt(hex.slice(offset,offset+2),16)/255
 return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
},0)
function contrast(a,b){
 const x=lum(a),y=lum(b)
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
}
const legacy={sky:'#081120',panel:'#101b2d',accent:'#72e4db'}
assert.equal(palette('light',legacy).sky,paper.light.sky)
assert.equal(palette('night',{...legacy,custom:true}).panel,legacy.panel)
assert.equal(new Set([18,19,20,21,22,23].map(familyHue)).size,6)
assert.equal(familyHue('21'),'#0F6E6E')
assert.deepEqual([-2,0,2].map(v=>signedColor(v,2)),['#1f4fd8','#f1eee7','#e2452b'])
assert.equal(signedColor(9,2),signedColor(1))
assert.equal(shareColor(3,6),shareColor(.5))
for(const [mode,p] of Object.entries(paper)){
 const ratios=[p.ink,p.dim].flatMap(c=>[p.panel,p.sky].map(bg=>contrast(c,bg)))
 assert(Math.min(...ratios)>4.5)
 const lo=shareColor(0,1,mode)
 assert.equal(lo,mode==='light'?'#f1eee7':'#262a30')
 assert.equal(shareColor(1,1,mode),p.ink.toLowerCase())
 console.log(mode,'minimum ink ratio',Math.min(...ratios),'lowest share fill',contrast(lo,p.sky))
}
const run=initial(),{blocks,paths}=tower(run,compute(run))
for(const b of blocks){
 assert(['share','signed','error','rest'].includes(b.quantity))
 if(b.quantity==='share')assert(Array.from(b.values).every(x=>x>=0&&x<=1.0000001))
 if(Array.from(b.values).some(x=>x<0))assert.equal(b.quantity,'signed')
}
for(const p of paths)assert.equal(p.color,familyHue(21))
console.log(blocks.length,'blocks',paths.length,'paths')
