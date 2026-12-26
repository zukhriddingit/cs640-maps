// Run from the project root with node engine/check-idle.mjs (requires Playwright Chromium).
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const server = await createServer({server:{host:'127.0.0.1',port:0}})
await server.listen()
let browser
try {
  browser = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  const page = await browser.newPage({viewport:{width:1024,height:720}})
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(() => {
    // Count one color-buffer clear per rendered frame, excluding the inter-layer depth clear.
    const gl = WebGL2RenderingContext.prototype, clear = gl.clear
    window.renders = 0
    gl.clear = function(mask) {
      if (mask & this.COLOR_BUFFER_BIT) window.renders++
      return clear.call(this,mask)
    }
    window.sample = async frames => {
      const before = window.renders
      for (let i=0; i<frames; i++) await new Promise(requestAnimationFrame)
      return window.renders-before
    }
  })
  const url = server.resolvedUrls.local[0]
  await page.goto(url+'cs640/00-introduction/#chapter=1&step=2')
  await page.waitForFunction(() => window.renders>0)
  await page.evaluate(() => window.sample(5))
  const idle = await page.evaluate(() => window.sample(30))
  console.log('Introduction map, idle renders in 30 frames:', idle)
  assert.equal(idle, 0)
  const baseline = await page.evaluate(() => window.renders)
  await page.keyboard.press('ArrowRight')
  await page.waitForFunction(start => window.renders>start, baseline)
  assert.ok(await page.evaluate(() => window.sample(4)) > 0, 'camera flight redraws')

  await page.route(url+'fixture', route => route.fulfill({contentType:'text/html', body:'<main style="width:320px;height:220px"></main>'}))
  for (const reducedMotion of ['no-preference','reduce']) {
    await page.emulateMedia({reducedMotion})
    await page.goto(url+'fixture')
    const counts = await page.evaluate(async () => {
      const {World} = await import('/engine/world.ts')
      const world = new World(document.querySelector('main'),'#333333')
      for (const [id,x] of [['a',-1],['b',1]]) {
        world.block({id,at:[x,0,0],values:[1],cols:1,size:[1,1],color:'#aaaaaa',label:id})
      }
      world.path({id:'link',from:{id:'a'},to:{id:'b'}})
      world.frame({},true)
      await window.sample(4)
      const flow = await window.sample(5)
      world.animate(['b'],.1)
      await window.sample(2)
      const paused = await window.sample(5)
      world.animate(['b'],.2) // same cell, new scan uniform
      const scrub = await window.sample(2)
      world.appearance('night')
      const theme = await window.sample(2)
      world.zoom(1.05)
      const zoom = await window.sample(2)
      let hovered = false
      world.onHover = () => { hovered = true }
      document.querySelector('canvas').dispatchEvent(new PointerEvent('pointermove',{clientX:30,clientY:30}))
      await window.sample(2)
      world.animate([],0)
      await window.sample(1)
      const resumed = await window.sample(5)
      return {flow,paused,scrub,theme,zoom,hovered,resumed}
    })
    const active = reducedMotion==='reduce'?0:5
    assert.deepEqual(counts,{flow:active,paused:0,scrub:1,theme:1,zoom:1,hovered:true,resumed:active})
  }
  assert.deepEqual(errors,[])
} finally {
  await browser?.close()
  await server.close()
}
