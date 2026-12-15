const errs=[]
window.addEventListener('error',e=>errs.push(e.message))
window.addEventListener('unhandledrejection',e=>errs.push(String(e.reason)))
const eventlog=console.error
console.error=(...e)=>{errs.push(e.join(' '));eventlog(...e)}
async function review(){
 const $=s=>document.querySelector(s)
 const root=$('.map'), canvas=$('.stage canvas'),track=$('.scrub')
 const w=1280,h=720
 root.style.width=w+'px';root.style.height=h+'px'
 const frames={}
 const wait=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 const report=document.createElement('button')
 report.style='position:fixed;top:0;left:0;z-index:100;padding:14px;background:white;color:black'
 document.body.append(report)
 const css=[...document.querySelectorAll('style')].map(x=>x.textContent).join('\n').replace(/@font-face\{[^}]+\}/g,'').replaceAll('100dvh','720px').replaceAll('33vw','422.4px').replaceAll('2.5vw','32px').replaceAll('2vw','25.6px').replaceAll('max-height:780px','min-width:0px').replaceAll('height<=780px','min-width:0px')
 const style=document.createElement('style')
 style.textContent=css
 document.head.append(style)
 let mode
 const grab=async (name,root=$('.map'))=>{
  name=mode+'/'+name
  report.textContent=name
  await wait();await wait()
  const copy=root.cloneNode(true)
  for(const [i,c] of root.querySelectorAll('canvas').entries()){
    const img=document.createElement('img')
    img.src=c.toDataURL()
    img.style='position:absolute;inset:0;width:100%;height:100%'
    copy.querySelector('canvas').replaceWith(img)
  }
  for(const [i,field] of root.querySelectorAll('input').entries())copy.querySelectorAll('input')[i].setAttribute('value',field.value)
  for(const [i,field] of root.querySelectorAll('select').entries())copy.querySelectorAll('select')[i].options[field.selectedIndex].setAttribute('selected','')
  const doc=document.createElement('div')
  doc.append(style.cloneNode(true),copy)
  doc.style='width:1280px;height:720px;overflow:hidden'
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><foreignObject width="1280" height="720">'+new XMLSerializer().serializeToString(doc)+'</foreignObject></svg>'
  const img=new Image()
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
  await img.decode()
  const out=document.createElement('canvas')
  out.width=w;out.height=h;out.getContext('2d').drawImage(img,0,0)
  frames[name+'.jpg']=new Uint8Array(await (await new Promise(resolve=>out.toBlob(resolve,'image/jpeg',.95))).arrayBuffer())
 }
 try{
  const saved=root.dataset.mode
  for(mode of ['light','night']){
  for(const el of [root,$('.atlas')])if(el.dataset.mode!==mode)el.querySelector('.mode').click()
  if(root.dataset.mode!==mode)errs.push('Toggle')
  if(localStorage.getItem('cs640-appearance')&&localStorage.getItem('cs640-appearance')!==mode)errs.push('Stored mode')
  await grab('atlas',$('.atlas'))
  for(let i=0;i<+track.max;i++){
    track.value=i;track.dispatchEvent(new Event('input'))
    if(i===0)await new Promise(r=>setTimeout(r,950))
    if(!$('.pages h1')||/NaN|undefined/.test(root.innerText))errs.push('Invalid step '+i)
    await grab('step-'+String(i+1).padStart(2,'0'))
  }
  track.value=3.63;track.dispatchEvent(new Event('input'))
  await grab('scrub')
  if(!$('.computing'))errs.push('Scrub')
  track.value=0;track.dispatchEvent(new Event('input'))
  await wait()
  const rect=canvas.getBoundingClientRect()
  function mouse(type,x,y,b=0){
    const event=new PointerEvent(type,{bubbles:true,pointerId:1,pointerType:'mouse',clientX:x+rect.left,clientY:y+rect.top,button:b,buttons:type==='pointerup'?0:1})
    canvas.dispatchEvent(event)
  }
  for(let j=0;j<3;j++){
    mouse('pointerdown',300,200)
    mouse('pointermove',300+[35,-75,31][j],200+[14,-24,35][j])
    mouse('pointerup',335,214)
    await grab('orbit-'+j)
  }
  track.value=1;track.dispatchEvent(new Event('input'))
  await wait()
  seek:for(const Y of [.34,.4,.28,.6,.75,.5])for(let x=170;x<640;x+=23){
    mouse('pointermove',x,rect.height*Y)
    await wait()
    if($('.inspect').textContent&&$('.inspect .inputs'))break seek
  }
  await grab('hover')
  if(!$('.inspect').textContent)errs.push('Hover missed')
  mouse('pointerleave',0,0)
  $('.tokens button').click()
  await new Promise(r=>setTimeout(r,1100))
  await grab('pinned')
  $('.pin button').click()
  await new Promise(r=>setTimeout(r,1050))
  $('.prompt button').click()
  await grab('controls')
  $('.prompt button').click()
  document.querySelectorAll('nav button')[2].click()
  $('.replies button').click()
  await grab('quiz')
  const tabs=document.querySelectorAll('nav button')
  tabs[1].click()
  $('.search').value='perplexity';$('.search').dispatchEvent(new Event('input'))
  await grab('index')
  if(!$('.result'))errs.push('Search failed')
  tabs[0].click()
  $('.prompt input').value='red=B sea=A red=';$('.prompt input').dispatchEvent(new Event('input'))
  if(!$('.ranking button').textContent.includes('95.99'))errs.push('Prompt')
  const sliders=document.querySelectorAll('.sliders input')
  sliders[1].value=1;sliders[1].dispatchEvent(new Event('input'))
  if(!$('.ranking button').textContent.includes('100.00'))errs.push('Top-k')
  $('.prompt .sample').click()
  if(!$('.prompt input').value.endsWith('red=B'))errs.push('Append')
  const shortcut=key=>window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
  shortcut('ArrowRight')
  if(!$('.pages h1').textContent.includes('Whose'))errs.push('Arrow')
  shortcut(' ')
  await wait();await wait()
  shortcut(' ')
  if(!(+track.value>2))errs.push('Play')
  shortcut('/')
  if(document.activeElement!==$('.search'))errs.push('Search focus')
  document.activeElement.blur()
  shortcut('Escape')
  track.value=26;track.dispatchEvent(new Event('input'))
  const dials=$('.experiments').querySelectorAll('input')
  dials[0].value=10;dials[0].dispatchEvent(new Event('input'))
  dials[1].value=.6;dials[1].dispatchEvent(new Event('input'))
  if(!$('.prompt button').textContent.includes('kept'))errs.push('Cutoff')
  await grab('cutoff')
  track.value=0;track.dispatchEvent(new Event('input'))
  $('.switches button:last-child').click()
  }
  for(const el of [root,$('.atlas')])if(el.dataset.mode!==saved)el.querySelector('.mode').click()
  const times=[]
  for(let i=0;i<50;i++)times.push(await wait())
  frames['review.txt']=new TextEncoder().encode(JSON.stringify({errs,hz:49000/(times.at(-1)-times[0])}))
  report.textContent='Save '+Object.keys(frames).length+' files · '+errs.join(' ').slice(0,100)
  report.onclick=async()=>{
    try{
      const file=await showSaveFilePicker({suggestedName:'paper-final.zip',types:[{description:'Screenshots',accept:{'application/zip':['.zip']}}]})
      const stream=await file.createWritable()
      await stream.write(fflate.zipSync(frames,{level:0}))
      await stream.close();report.textContent='Saved'
    }catch(e){report.textContent=String(e)}
  }
 }catch(e){report.textContent='Capture failed · '+String(e)}
}
window.addEventListener('load',review)
