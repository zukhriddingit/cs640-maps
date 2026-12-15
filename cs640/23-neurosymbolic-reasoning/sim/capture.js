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
 const css=[...document.querySelectorAll('style')].map(x=>x.textContent).join('\n').replace(/@font-face\{[^}]+\}/g,'').replaceAll('100dvh','900px').replaceAll('33vw','475.2px').replaceAll('2.5vw','36px').replaceAll('2vw','28.8px').replaceAll('max-height:780px','max-width:1px').replaceAll('height<=780px','max-width:1px')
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
    img.style=i===2?'width:154px;height:81px;display:block':'position:absolute;inset:0;width:100%;height:100%'
    copy.querySelector('canvas').replaceWith(img)
  }
  for(const [i,field] of root.querySelectorAll('input').entries())copy.querySelectorAll('input')[i].setAttribute('value',field.value)
  for(const [i,field] of root.querySelectorAll('select').entries())copy.querySelectorAll('select')[i].options[field.selectedIndex].setAttribute('selected','')
  const doc=document.createElement('div')
  doc.append(style.cloneNode(true),copy)
  doc.className='ns23';doc.style='width:1440px;height:900px;overflow:hidden'
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900"><foreignObject width="1440" height="900">'+new XMLSerializer().serializeToString(doc)+'</foreignObject></svg>'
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
  for(const el of [root])if(el.dataset.mode!==mode)el.querySelector('.mode').click()
  if(root.dataset.mode!==mode)errs.push('Toggle')

  for(let i=0;i<+track.max;i++){

    track.value=i;track.dispatchEvent(new Event('input'))
    if(i===0)await new Promise(r=>setTimeout(r,950))
    if(!$('.pages h1')||/NaN|undefined/.test(root.innerText))errs.push('Invalid step '+i)
    await grab('step-'+String(i+1).padStart(2,'0'))
  }

  track.value=3.63;track.dispatchEvent(new Event('input'))
  await grab('scrub');$('.labreset').click()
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
  if(mode==='night'){ $('.labreset').click();continue }
  track.value=15;track.dispatchEvent(new Event('input'))
  await wait()
  seek:for(const Y of [.34,.4,.28,.6,.75,.5])for(let x=170;x<640;x+=23){
    mouse('pointermove',x,rect.height*Y)
    await wait()
    if($('.inspect').textContent&&$('.inspect .inputs'))break seek
  }
  await grab('hover')
  if(!$('.inspect').textContent)errs.push('Hover missed')
  mouse('pointerleave',0,0)
  const shortcut=key=>window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
  const go=i=>{track.value=i-1;track.dispatchEvent(new Event('input'))}
  const pick=(i,n=0)=>{const t=document.querySelectorAll('.labtools select')[n];t.selectedIndex=i;t.dispatchEvent(new Event('change'))}
  const click=i=>document.querySelectorAll('.labtools button')[i].click()
  const check=s=>{if(!$('.labstatus').textContent.includes(s))errs.push(s+' missing '+$('.labstatus').textContent)}
  pick(1,1);check('meta 0');await grab('invented')
  go(14);click(0);check('False pass');await grab('blind')
  go(17);click(0);check('0.62');pick(1);check('0.5')
  go(18);pick(0);check('Label 0');pick(2);check('Label 1')
  go(23);pick(0);check('stalled');await grab('stalled');pick(1);check('proved')
  go(25);const change=(i,v)=>{const s=document.querySelectorAll('.labtools input')[i];s.value=v;s.dispatchEvent(new Event('input'))}
  change(1,0);await grab('untrained');pick(1);change(1,50);check('CA ranks first');await grab('apex-b');pick(0)
  go(30);click(0);check('26 excess');await grab('leaks')
  click(0);click(2);check('1 call /')
  go(6);pick(1);await grab('river');pick(2);await grab('blocks')
  go(4);pick(2);check('27 states');click(0);check('wrong peg')
  await grab('broken')
  $('.labreset').click()
  go(24);$('.lesson .hot').click();await new Promise(r=>setTimeout(r,1100));await grab('pinned')
  if(!$('.pin').textContent)errs.push('Pin')
  shortcut('Escape')
  document.querySelectorAll('nav button')[2].click()
  $('.replies button').click();await grab('quiz')
  if(!$('.take').textContent.includes('official'))errs.push('Attribution')
  const quiz=document.querySelector('.quiznav select')
  quiz.selectedIndex=2;quiz.dispatchEvent(new Event('change'))
  $('.replies button').click()
  if(!$('.take').textContent.includes('algorithm'))errs.push('Short answer')
  await grab('short-answer')
  shortcut('/')
  if(document.activeElement!==$('.search'))errs.push('Search focus')
  $('.search').value='grounding';$('.search').dispatchEvent(new Event('input'));await grab('index')
  if(!$('.result'))errs.push('Index')
  document.activeElement.blur();$('.result').click()
  shortcut('ArrowRight')
  if(!$('.pages h1').textContent.includes('hidden board'))errs.push('Arrow')
  shortcut(' ');for(let i=0;i<16;i++)await wait();shortcut(' ')
  if(!(+track.value>11))errs.push('Play')
  $('.labreset').click();go(1)
  }
  if(root.dataset.mode!==saved)root.querySelector('.mode').click()
  const times=[]
  for(let i=0;i<50;i++)times.push(await wait())
  frames['review.txt']=new TextEncoder().encode(JSON.stringify({errs,hz:49000/(times.at(-1)-times[0])}))
  report.textContent='Save '+Object.keys(frames).length+' files · '+errs.join(' ').slice(0,100)
  report.onclick=async()=>{
    try{
      const file=await showSaveFilePicker({suggestedName:'ns23.zip',types:[{description:'Screenshots',accept:{'application/zip':['.zip']}}]})
      const stream=await file.createWritable()
      await stream.write(fflate.zipSync(frames,{level:0}))
      await stream.close();report.textContent='Saved'
    }catch(e){report.textContent=String(e)}
  }
 }catch(e){report.textContent='Capture failed · '+String(e)}
}
window.addEventListener('load',review)
