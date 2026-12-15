async function review(){
 const $=s=>document.querySelector(s)
 const root=$('.map'), canvas=$('.stage canvas'),track=$('.scrub')
 const w=1440,h=900
 root.style.width=w+'px';root.style.height=h+'px'
 const frames={}
 const errs=issues

 const wait=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 const report=document.createElement('button')
 report.style='position:fixed;top:0;left:0;z-index:100;padding:14px;background:white;color:black'
 document.body.append(report)
 const css=[...document.querySelectorAll('style')].map(x=>x.textContent).join('\n').replace(/@font-face\{[^}]+\}/g,'').replaceAll('100dvh','900px').replaceAll('33vw','475.2px').replaceAll('2.5vw','36px').replaceAll('2vw','28.8px').replaceAll('max-height:780px','max-width:0px').replaceAll('height<=780px','max-width:0px')
 const style=document.createElement('style')
 style.textContent=css
 document.head.append(style)
 const original=root.dataset.mode;if(original!=="light")$(".mode").click()
 const grab=async (name,root=$('.map'))=>{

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
  doc.className='reason22';doc.append(style.cloneNode(true),copy)
  doc.style='width:1440px;height:900px;overflow:hidden'
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900"><foreignObject width="1440" height="900">'+new XMLSerializer().serializeToString(doc)+'</foreignObject></svg>'
  const img=new Image()
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
  await img.decode()
  const out=document.createElement('canvas')
  out.width=w;out.height=h;out.getContext('2d').drawImage(img,0,0)
  frames[name+'.jpg']=new Uint8Array(await (await new Promise(resolve=>out.toBlob(resolve,'image/jpeg',.95))).arrayBuffer())
 }
 try{
  for(const mode of ['light','night']){
  if(root.dataset.mode!==mode)$('.mode').click()
  const prefix=mode+'-'
  for(let i=0;i<+track.max;i++){

    track.value=i;track.dispatchEvent(new Event('input'))
    if(i===0)await new Promise(r=>setTimeout(r,950))
    if(!$('.pages h1')||/NaN|undefined/.test(root.innerText))errs.push('Invalid step '+i)
    await grab(prefix+'step-'+String(i+1).padStart(2,'0'))
  }

  track.value=4.63;track.dispatchEvent(new Event('input'))
  if(mode==='light')await grab('scrub')
  if(!$('.computing'))errs.push('Scrub')
  track.value=0;track.dispatchEvent(new Event('input'))
  await wait()
  $('[title=\"Zoom out\"]').click();await wait()
  const rect=canvas.getBoundingClientRect()
  function mouse(type,x,y,b=0){
    const event=new PointerEvent(type,{bubbles:true,pointerId:1,pointerType:'mouse',clientX:x+rect.left,clientY:y+rect.top,button:b,buttons:type==='pointerup'?0:1})
    canvas.dispatchEvent(event)
  }
  for(let j=0;j<3;j++){
    mouse('pointerdown',300,200)
    mouse('pointermove',300+[35,-75,31][j],200+[14,-24,35][j])
    mouse('pointerup',335,214)
    await grab(prefix+'orbit-'+j)
  }
  if(mode==='night')break
  track.value=4;track.dispatchEvent(new Event('input'))
  await wait()
  seek:for(const Y of [.34,.4,.28,.6,.75,.5])for(let x=170;x<640;x+=23){
    mouse('pointermove',x,rect.height*Y)
    await wait()
    if($('.inspect').textContent&&$('.inspect .inputs'))break seek
  }
  await grab('hover')
  if(!$('.inspect').textContent)errs.push('Hover missed')
  mouse('pointerleave',0,0)
  const jump=i=>{track.value=i-1;track.dispatchEvent(new Event('input'))}
  const delay=ms=>new Promise(r=>setTimeout(r,ms))
  const key=key=>window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
  async function settle(){
    // Engine caps animation delta at 100 ms, including backgrounded windows.
    let last=await wait(),elapsed=0
    while(elapsed<1000){const next=await wait();elapsed+=Math.min(100,next-last);last=next}
  }
  $('.outcomes button').click()
  await settle()
  if(!$('.pin strong')||!location.hash.includes('object=direct'))errs.push('pin')
  await grab('pinned')
  Array.from(document.querySelectorAll('.refrow button')).find(b=>b.textContent==='Frame inputs').click()
  await settle()
  await grab('inputs')
  key('Escape')
  jump(24)
  const results=$('.outcomes').innerText
  $('.moves button').click()
  if($('.outcomes').innerText===results)errs.push('Move')
  $('.moves select').selectedIndex=2;$('.moves select').dispatchEvent(new Event('change'))
  $('.moves button:nth-last-child(2)').click()
  if(!$('.outcomes').innerText.includes('/7'))errs.push('paths')
  $('.experiment button').click();await grab('paths')
  $('.moves button:last-child').click()
  jump(14)
  $('.experiment button').click()
  await wait()
  if(!$('.experiment button').textContent.includes('pairs'))errs.push('delta')
  $('.moves button:last-child').click()
  jump(29)
  $('.experiment button').click()
  await grab('grader')
  $('.moves button:last-child').click()
  document.querySelectorAll('nav button')[2].click()
  $('.replies button').click()
  await grab('quiz')
  if(!$('.take').textContent.includes('official'))errs.push('quiz')
  $('.result').click()
  if($('.counter').textContent.split(' ')[0]!=='6')errs.push('quiz link')
  key('/')
  if(document.activeElement!==$('.search'))errs.push('search focus')
  $('.search').value='distillation';$('.search').dispatchEvent(new Event('input'))
  if(!$('.result'))errs.push('search result')
  await settle();await grab('index')
  key('Escape')
  jump(4);key('ArrowRight')
  if(!$('.pages h1').textContent.includes('Rank'))errs.push('arrow')
  key(' ');await delay(350);await wait();key(' ')
  if(+track.value<=4)errs.push('play')
  jump(5)
  $('.experiment select').selectedIndex=2;$('.experiment select').dispatchEvent(new Event('change'))
  await grab('judge')
  $('.moves button:last-child').click()
  jump(14);$('.experiment button').click();await grab('gain');$('.moves button:last-child').click()
  }
  if(original!==root.dataset.mode)$('.mode').click()
  track.value=0;track.dispatchEvent(new Event("input"))
  const times=[]
  for(let i=0;i<35;i++)times.push(await wait())
  frames['review.txt']=new TextEncoder().encode(JSON.stringify({errs,hz:34000/(times.at(-1)-times[0]),mode:root.dataset.mode}))
  report.textContent='Save '+Object.keys(frames).length+' files · '+errs.join(' ').slice(0,100)
  report.onclick=async()=>{
    try{
      const file=await showSaveFilePicker({suggestedName:'lecture22.zip',types:[{description:'Screenshots',accept:{'application/zip':['.zip']}}]})
      const stream=await file.createWritable()
      await stream.write(fflate.zipSync(frames,{level:0}))
      await stream.close();report.textContent='Saved'
    }catch(e){report.textContent=String(e)}
  }
 }catch(e){report.textContent='Capture failed · '+String(e)+' '+e.stack}
}
const issues=[]
const err=console.error
console.error=(...a)=>{issues.push(a.join(' ').slice(0,450));err(...a)}
window.addEventListener('unhandledrejection',e=>issues.push(String(e.reason)))
window.addEventListener('error',e=>issues.push(e.message))
window.addEventListener('load',review)
