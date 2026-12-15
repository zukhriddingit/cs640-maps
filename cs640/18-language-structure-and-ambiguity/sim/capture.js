async function review(){
 const $=s=>document.querySelector(s)
 const root=$('.map'), canvas=$('.stage canvas'),track=$('.scrub')
 const w=1440,h=900
 root.style.width=w+'px';root.style.height=h+'px'
 const frames={}
 const errs=window.errors;window.onerror=(msg)=>errs.push(msg)
 const eventlog=console.error
 console.error=(...e)=>{errs.push(e.join(' '));eventlog(...e)}
 const wait=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 const report=document.createElement('button')
 report.style='position:fixed;top:0;left:0;z-index:100;padding:14px;background:white;color:black'
 document.body.append(report)
 const css=[...document.querySelectorAll('style')].map(x=>x.textContent).join('\n').replace(/@font-face\{[^}]+\}/g,'').replaceAll('100dvh','900px').replaceAll('33vw','475.2px').replaceAll('2.5vw','36px').replaceAll('2vw','28.8px').replaceAll('max-height:780px','max-height:1px').replaceAll('height<=780px','max-height:1px')
 const style=document.createElement('style')
 style.textContent=css
 document.head.append(style)
 let mode=''
 const grab=async (name,root=$('.map'))=>{
  report.textContent=name
  await wait();await wait()
  const copy=root.cloneNode(true)
  for(const [i,c] of root.querySelectorAll('canvas').entries()){
    const img=document.createElement('img')
    img.src=c.toDataURL()
    img.style=c.closest('.locator')?'display:block;width:100%;height:auto':'position:absolute;inset:0;width:100%;height:100%'
    copy.querySelector('canvas').replaceWith(img)
  }
  for(const [i,field] of root.querySelectorAll('input').entries())copy.querySelectorAll('input')[i].setAttribute('value',field.value)
  for(const [i,field] of root.querySelectorAll('select').entries())copy.querySelectorAll('select')[i].options[field.selectedIndex].setAttribute('selected','')
  const doc=document.createElement('div');doc.className='syntax'
  doc.append(style.cloneNode(true),copy)
  doc.style='width:1440px;height:900px;overflow:hidden'
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900"><foreignObject width="1440" height="900">'+new XMLSerializer().serializeToString(doc)+'</foreignObject></svg>'
  const img=new Image()
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
  await img.decode()
  const out=document.createElement('canvas')
  out.width=w;out.height=h;out.getContext('2d').drawImage(img,0,0)
  frames[mode+name+'.jpg']=new Uint8Array(await (await new Promise(resolve=>out.toBlob(resolve,'image/jpeg',.95))).arrayBuffer())
 }
 try{
  await new Promise(r=>setTimeout(r,250))
  const initialMode=root.dataset.mode
  if(initialMode!=='light')$('.mode').click()
  const rect=canvas.getBoundingClientRect()
  function mouse(type,x,y,b=0){
    const event=new PointerEvent(type,{bubbles:true,pointerId:1,pointerType:'mouse',clientX:x+rect.left,clientY:y+rect.top,button:b,buttons:type==='pointerup'?0:1})
    canvas.dispatchEvent(event)
  }
  for(const theme of ['light','night']){
  mode=theme+'-'
  if(root.dataset.mode!==theme)$('.mode').click()
  track.value=1;track.dispatchEvent(new Event('input'))
  for(let i=0;i<+track.max;i++){
    canvas.dispatchEvent(new PointerEvent('pointerleave'))
    track.value=i;track.dispatchEvent(new Event('input'))
    if(i===0)await new Promise(r=>setTimeout(r,950))
    if(!$('.pages h1')||/NaN|undefined/.test(root.innerText))errs.push('Invalid step '+i)
    canvas.dispatchEvent(new PointerEvent('pointerleave'));await grab('step-'+String(i+1).padStart(2,'0'))
  }
  track.value=3.63;track.dispatchEvent(new Event('input'))
  await grab('scrub')
  if(!$('.computing'))errs.push('Scrub')
  track.value=0;track.dispatchEvent(new Event('input'))
  await wait()
  // Pull back one zoom increment so the nearest corner remains visible during rotation.
  const zoomOut=$('.stage [title="Zoom out"]')
  zoomOut.click();await wait()
  for(let j=0;j<3;j++){
    mouse('pointerdown',300,200)
    mouse('pointermove',300+[38,-86,28][j],200+[13,-3,39][j])
    mouse('pointerup',335,214)
    await grab('orbit-'+j)
  }
  }
  if(root.dataset.mode!==initialMode)$('.mode').click()
  mode='test-'
  track.value=7;track.dispatchEvent(new Event('input'))
  await wait()
  seek:for(const Y of [.34,.4,.28,.6,.75,.5])for(let x=170;x<640;x+=23){
    mouse('pointermove',x,rect.height*Y)
    await wait()
    if($('.inspect').textContent&&$('.inspect .inputs'))break seek
  }
  await grab('hover')
  if(!$('.inspect').textContent)errs.push('Hover missed')
  mouse('pointerleave',0,0)

  const set=(i,f=0)=>{track.value=i-1+f;track.dispatchEvent(new Event('input'))}
  const change=(e,i)=>{e.selectedIndex=i;e.dispatchEvent(new Event('change'))}
  const dial=i=>{const r=$('.controls input');r.value=i;r.dispatchEvent(new Event('input'))}
  set(15); await wait()
  if(!$('.feedback').textContent.includes('SHIFT'))errs.push('oracle')
  change(document.querySelectorAll('.controls select')[1],1);dial(3)
  if(!$('.feedback').textContent.includes('RIGHTARC'))errs.push('eager')
  await grab('eager')
  set(32);dial(10);await grab('flipped')
  if(!$('.feedback').textContent.includes('75%'))errs.push('prior')
  set(27,.47);await grab('partial')
  const startMode=root.dataset.mode;$('.mode').click();await grab('alternate-mode');$('.mode').click();if(root.dataset.mode!==startMode)errs.push('mode')
  set(8);$('.controls button').click()
  await new Promise(r=>setTimeout(r,1050))
  if(!$('.pin').textContent.includes('VB'))errs.push('pin')
  await grab('pin')
  $('.pin button').click()
  set(1);set(27)
  const tabs=document.querySelectorAll('nav button')
  tabs[2].click();$('.replies button').click();await grab('quiz')
  tabs[1].click();$('.search').value='projectivity';$('.search').dispatchEvent(new Event('input'))
  if(!$('.result'))errs.push('search')
  await grab('index')
  tabs[0].click()
  const press=key=>window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
  press('ArrowRight')
  if(!$('.pages h1').textContent.includes('three trees'))errs.push('arrow')
  press(' ');for(let i=0;i<22;i++)await wait();press(' ')
  const paused=track.value;for(let i=0;i<8;i++)await wait();if(track.value!==paused)errs.push('pause')
  if(!(+track.value>27))errs.push('play')
  set(37);change($('.controls select'),1);await grab('rejected')
  if(!$('.feedback').textContent.includes('word 3'))errs.push('cat')
  set(27);$('.quick button').click();for(let i=0;i<15;i++)await wait()
  if(+track.value<=26||parseInt($('.feedback').textContent)>=36)errs.push('replay')
  set(1)
  await wait();await wait()
  // Confirm that clicking the second chapter marker opens its actual walkthrough.
  const point=$('.stage canvas:last-of-type').dataset.tagging.split(',').map(Number)
  mouse('pointerdown',...point);mouse('pointerup',...point)
  if(+track.value!==3)errs.push('route')
  set(1)
  const times=[]
  for(let i=0;i<50;i++)times.push(await wait())
  frames['review.txt']=new TextEncoder().encode(JSON.stringify({errs,stage:[rect.width,rect.height],hz:49000/(times.at(-1)-times[0])}))
  report.textContent='Save '+Object.keys(frames).length+' files · '+errs.join(' ').slice(0,100)
  report.onclick=async()=>{
    try{
      const file=await showSaveFilePicker({suggestedName:'syntax18.zip',types:[{description:'Screenshots',accept:{'application/zip':['.zip']}}]})
      const stream=await file.createWritable()
      await stream.write(fflate.zipSync(frames,{level:0}))
      await stream.close();report.textContent='Saved'
    }catch(e){report.textContent=String(e)}
  }
 }catch(e){report.textContent='Capture failed · '+e.stack+' '+errors.join(' ').slice(0,300)}
}
window.addEventListener('load',()=>review().catch(e=>{document.title=String(e);document.body.prepend(JSON.stringify(errors)+String(e))}))
