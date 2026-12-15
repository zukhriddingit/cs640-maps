// Browser-only local file review. Adapted from the lecture 21 canvas + DOM composite.
const errors=[],log=[]
window.addEventListener('error',e=>errors.push(e.message))
window.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)))
const reportError=console.error
console.error=(...a)=>{errors.push(a.join(' '));reportError(...a)}
window.addEventListener('load',async()=>{
  const report=document.createElement('button')
  report.style='position:fixed;left:0;top:0;z-index:9999;background:white;color:black;font-size:16px;padding:15px'
  document.body.append(report)
  const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
  const wait=()=>new Promise(r=>requestAnimationFrame(r)),delay=ms=>new Promise(r=>setTimeout(r,ms))
  const root=$('.map'),track=$('.scrub'),canvas=$('.stage canvas'),frames={}
  try{
    root.style='width:1440px;height:900px;'+root.style.cssText
    const style=document.createElement('style')
    style.textContent=$('style').textContent.replace(/@font-face\{[^}]+\}/g,'').replace(/([\d.]+)vw/g,(_,s)=>14.4*Number(s)+'px').replaceAll('height<=780px','max-width:0px').replaceAll('max-height:780px','max-width:0px')
    document.head.append(style)
    await document.fonts.ready
    const check=(b,k)=>b?log.push(k):errors.push(k)
    async function capture(name){
      report.textContent='CS640 · 20 · '+name
      await wait();await wait()
      const clone=root.cloneNode(true)
      for(const c of root.querySelectorAll('canvas')){
        const img=document.createElement('img')
        img.src=c.toDataURL()
        img.style=c.closest('.stage')?'position:absolute;inset:0;width:100%;height:100%':'display:block;width:100%'
        clone.querySelector('canvas').replaceWith(img)
      }
      for(const [i,e] of all('.map select').entries())clone.querySelectorAll('select')[i].options[e.selectedIndex].setAttribute('selected','')
      for(const [i,e] of all('.map input').entries())clone.querySelectorAll('input')[i].setAttribute('value',e.value)
      const host=document.createElement('div')
      host.className='seq20';host.append(style.cloneNode(true),clone)
      host.style='background:#F3EFE6;font:15px/1.5 -apple-system,Arial,sans-serif'
      const img=new Image()
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900"><foreignObject width="1440" height="900">'+new XMLSerializer().serializeToString(host)+'</foreignObject></svg>')
      await img.decode()
      const out=document.createElement('canvas')
      out.width=1440;out.height=900;out.getContext('2d').drawImage(img,0,0)
      frames[name+'.jpg']=new Uint8Array(await (await new Promise(r=>out.toBlob(r,'image/jpeg',.94))).arrayBuffer())
      if(/NaN|undefined/.test(root.innerText))errors.push(name+' invalid')
    }
    const go=x=>{track.value=x;track.dispatchEvent(new Event('input'))}
    const originalMode=root.dataset.mode
    const rect=canvas.getBoundingClientRect()
    function mouse(type,x,y){
      canvas.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:1,pointerType:'mouse',clientX:x+rect.left,clientY:y+rect.top,button:0,buttons:type==='pointerup'?0:1}))
    }
    $('.knobs button').click()
    go(0);await delay(900)
    for(const mode of ['light','night']){
    if(root.dataset.mode!==mode)$('.mode').click()
    go(1);go(0)
    check(root.dataset.mode===mode,mode)
    await wait()
    for(let i=0;i<+track.max;i++){
      go(i)
      await capture(mode+'/step-'+String(i+1).padStart(2,'0'))
      if(!$('.pages h1'))errors.push('step '+i)
      if($('.take').getBoundingClientRect().bottom>$('.pages').getBoundingClientRect().bottom)log.push('Scroll '+(i+1))
    }
    go(0);await wait()
    for(let j=0;j<3;j++){
      mouse('pointerdown',300,200)
      mouse('pointermove',300+[39,-74,42][j],200+[20,-31,46][j])
      mouse('pointerup',339,220)
      await capture(mode+'/orbit-'+j)
    }
    }
    if(root.dataset.mode!=='light')$('.mode').click()
    go(14.45);await capture('sweep')
    check($('.computing'),'trace')
    go(15);go(14)
    await wait()
    seek:for(let y of [180,220,130,260])for(let x=150;x<700;x+=20){
      mouse('pointermove',x,y);await wait()
      if($('.inspect .inputs')){
        await capture('hover')
        mouse('pointerdown',x,y);mouse('pointerup',x,y)
        break seek
      }
    }
    await delay(1150);await capture('pin')
    check($('.pin').textContent.length>0,'pin '+$('.pin strong')?.textContent)
    go(16);$('.lab button').click();await capture('gold')
    all('.lab button')[2].click();await capture('greedy')
    check(all('.ribbon button').length===4,'early stop')
    $('.knobs button').click()
    go(26);all('.lab button')[1].click();await capture('verde')
    check($('.receipt').innerText.includes('verde'),'query')
    go(31);$('.lab button').click();await capture('unmask');$('.mode').click();await capture('alternate');$('.mode').click()
    $('.knobs button').click()
    all('nav button')[2].click();$('.replies button').click();await capture('quiz')
    check($('.take').textContent.includes('Worked answer'),'reveal')
    all('nav button')[1].click();$('.search').value='reversal';$('.search').dispatchEvent(new Event('input'))
    await capture('search');check($('.result'),'index')
    go(3);all('.lab button')[1].click();await capture('unequal')
    check(all('.ribbon button').length===8,'unequal lengths')
    $('.knobs button').click()
    go(11);$('.lab button').click();await capture('reverse')
    check($('.live').innerText.includes('shortest 1'),'reverse')
    go(14);all('.lab button')[1].click();await capture('erase');check($('.receipt').innerText.includes('f = 0'),'gate')
    $('.knobs button').click()
    go(26);all('.lab button')[2].click();await capture('cut');check($('.receipt').innerText.includes('Context cut'),'context ablation')
    $('.knobs button').click()
    go(22);all('.lab button')[1].click();await capture('past')
    check($('.live').innerText.includes('0.619')||$('.live').innerText.includes('0.62'),'chrF '+$('.live').innerText)
    $('.knobs button').click()
    go(30);$('.lab button').click();await capture('unscaled');check($('.receipt').innerText.includes('unscaled'),'raw dot product')
    $('.knobs button').click()
    go(4);$('.hot').dispatchEvent(new MouseEvent('mouseenter'));await capture('hot');$('.hot').dispatchEvent(new MouseEvent('mouseleave'))
    go(0);const key=key=>window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
    key('ArrowRight');await wait();check(+track.value===1,'arrow')
    key(' ');await delay(230);key(' ');check(+track.value>1,'play')
    key('/');check(document.activeElement===$('.search'),'search shortcut')
    go(0)
    if(root.dataset.mode!==originalMode)$('.mode').click()
    frames['review.json']=new TextEncoder().encode(JSON.stringify({errors,log},null,2))
    const zip=fflate.zipSync(frames,{level:0})
    report.textContent='Save 20 · '+Object.keys(frames).length+' · '+JSON.stringify(errors).slice(0,120)
    report.onclick=async()=>{
      const handle=await showSaveFilePicker({suggestedName:'lecture20.zip'})
      const stream=await handle.createWritable()
      await stream.write(zip);await stream.close()
      report.textContent='Saved lecture 20'
    }
  }catch(e){report.textContent=String(e)+' '+JSON.stringify(errors).slice(0,250)}
})
