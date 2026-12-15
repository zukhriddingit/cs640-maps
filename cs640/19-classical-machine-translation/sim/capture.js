async function review(){
 const $=s=>document.querySelector(s)
 const root=$('.map'), canvas=$('.stage canvas'),track=$('.scrub')
 const w=1440,h=900
 root.style.width=w+'px';root.style.height=h+'px'
 const frames={}
 const errs=startup;window.onerror=(msg)=>errs.push(msg)
 const eventlog=console.error
 console.error=(...e)=>{errs.push(e.join(' '));eventlog(...e)}
 const wait=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 const report=document.createElement('button')
 report.style='position:fixed;top:0;left:0;z-index:100;padding:14px;background:white;color:black'
 document.body.append(report)
 const css=[...document.querySelectorAll('style')].map(x=>x.textContent).join('\n').replace(/@font-face\{[^}]+\}/g,'').replaceAll('100dvh','900px').replaceAll('33vw','475.2px').replaceAll('2.5vw','36px').replaceAll('2vw','28.8px')
 const style=document.createElement('style')
 style.textContent=css
 document.head.append(style)

 const grab=async (name,root=$('.map'))=>{

  report.textContent=name
  await wait();await wait()
  const copy=root.cloneNode(true)
  for(const [i,c] of root.querySelectorAll('canvas').entries()){
    const img=document.createElement('img')
    img.src=c.toDataURL()
    img.style=c.closest('.locator')?'width:100%;max-height:110px':'position:absolute;inset:0;width:100%;height:100%'
    copy.querySelector('canvas').replaceWith(img)
  }
  for(const [i,field] of root.querySelectorAll('input').entries())copy.querySelectorAll('input')[i].setAttribute('value',field.value)
  for(const [i,field] of root.querySelectorAll('select').entries())copy.querySelectorAll('select')[i].options[field.selectedIndex].setAttribute('selected','')
  const doc=document.createElement('div')
  doc.className="mt19";doc.append(style.cloneNode(true),copy)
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
  const saved=root.dataset.mode
  if(saved!=='light')$('.mode').click()
  $('.run button:last-child').click()
  for(let i=0;i<+track.max;i++){
    track.value=i;track.dispatchEvent(new Event('input'))
    if(i===0)await new Promise(r=>setTimeout(r,950))
    if(!$('.pages h1')||/NaN|undefined/.test(root.innerText))errs.push('Invalid step '+i)
    await grab('step-'+String(i+1).padStart(2,'0'))
  }
  function go(v){track.value=v;track.dispatchEvent(new Event('input'))}
  function change(field,value){field.value=value;field.dispatchEvent(new Event('input'))}
  function pick(field,index){field.selectedIndex=index;field.dispatchEvent(new Event('change'))}
  function check(ok,msg){if(!ok)errs.push(msg)}
  const pause=ms=>new Promise(r=>setTimeout(r,ms))
  const shortcut=key=>window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
  $('.mode').click()
  for(let i=0;i<+track.max;i++){
    go(i)
    if(!$('.pages h1')||/NaN|undefined/.test(root.innerText))errs.push('Invalid night step '+i)
    await grab('night-'+String(i+1).padStart(2,'0'))
  }
  $('.mode').click()
  go(20.35);await grab('scrub')
  check($('.knobs input').value==='5','EM clock')
  $('.run button:last-child').click()
  go(0);await wait()
  const rect=canvas.getBoundingClientRect()
  function mouse(type,x,y,b=0){
    canvas.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:1,pointerType:'mouse',clientX:x+rect.left,clientY:y+rect.top,button:b,buttons:type==='pointerup'?0:1}))
  }
  for(const mode of ['light','night']){
   if(mode==='night')$('.mode').click()
   go(1);go(0);await wait()
   for(let j=0;j<3;j++){
    mouse('pointerdown',300,200)
    mouse('pointermove',300+[33,-58,21][j],200+[12,-31,35][j])
    mouse('pointerup',335,214)
    await grab('orbit-'+mode+'-'+j)
   }
  }
  $('.mode').click()
  go(20);await wait()
  seek:for(const Y of [.45,.55,.4,.28,.6,.75,.5])for(let x=240;x<600;x+=23){
    mouse('pointermove',x,rect.height*Y)
    await wait()
    if($('.inspect .inputs'))break seek
  }
  await grab('hover')
  check($('.inspect .inputs'),'No hover inputs')
  mouse('pointerleave',0,0)
  $('.winner').click();await pause(970);await grab('pin')
  check(location.hash.includes('object=out'),'Pin')
  const pinned=location.hash
  shortcut('Escape');await pause(940)
  history.replaceState(null,'',pinned);window.dispatchEvent(new Event('hashchange'))
  check($('.pin strong')?.textContent.includes('he'),'Restore pin')
  shortcut('Escape');await pause(940)
  go(20)
  const tabs=document.querySelectorAll('nav button')
  tabs[2].click();$('.replies button').click();await grab('quiz')
  check($('.take').textContent.includes('official key'),'Attribution')
  pick($('.quiznav select'),6);$('.replies button').click();await grab('answer')
  $('.result').click()
  check($('.pages h1').textContent.includes('counting'),'Question link')
  await pause(950);shortcut('/');check(document.activeElement===$('.search'),'Shortcut')
  change($('.search'),'fertility');await grab('index')
  check($('.result'),'Search')
  tabs[0].click()
  go(29.6);await grab('stack-3');check($('.trials input').value==='3','Stack clock')
  go(24);$('.trials button:nth-child(3)').click()
  check($('.response').textContent.includes('3 links'),'Intersection');await grab('intersection')
  $('.trials button:nth-child(4)').click()
  check($('.response').textContent.includes('4 links'),'Grown links')
  go(20)
  for(let i=0;i<6;i++){
    pick($('.run select'),i)
    check(!/NaN|undefined/.test(root.innerText)&&$('.winner').textContent.length>0,'Probe '+i)
  }
  await grab('probe-6')
  change($('.knobs input'),0);await grab('uniform')
  $('.run button:last-child').click()
  go(17);$('.trials button').click();await grab('tie')
  go(34);$('.trials button').click();await grab('greedy')
  go(25);$('.trials button').click();await grab('words')
  go(33);$('.trials button').click();await grab('narrow')
  check($('.winner').textContent.endsWith('houses red'),'Narrow')
  $('.trials button:nth-child(2)').click();await grab('wide')
  check($('.winner').textContent.endsWith('red houses'),'Wide')
  go(26);pick($('.trials select'),1);await grab('valid')
  check($('.response').textContent.includes('Valid'),'Rectangle')
  go(38);pick($('.trials select'),2);await grab('exercise')
  check($('.response').textContent.includes('0.95'),'Exercise')
  shortcut('ArrowRight');check($('.pages h1').textContent.includes('overlap'),'Arrow')
  shortcut(' ');await pause(350);shortcut(' ');check(+track.value>39,'Play '+track.value)
  go(0)
  $('.run button:last-child').click()
  if(root.dataset.mode!==saved)$('.mode').click()
  const times=[]
  for(let i=0;i<50;i++)times.push(await wait())
  frames['review.txt']=new TextEncoder().encode(JSON.stringify({errs,hz:49000/(times.at(-1)-times[0])}))
  report.textContent='Save '+Object.keys(frames).length+' files · '+errs.join(' ').slice(0,100)
  report.onclick=async()=>{
    try{
      const file=await showSaveFilePicker({suggestedName:'mt19.zip',types:[{description:'Screenshots',accept:{'application/zip':['.zip']}}]})
      const stream=await file.createWritable()
      await stream.write(fflate.zipSync(frames,{level:0}))
      await stream.close();report.textContent='Saved'
    }catch(e){report.textContent=String(e)}
  }
 }catch(e){report.textContent='Capture failed · '+String(e)}
}
const startup=[]
window.addEventListener('error',e=>startup.push(e.message))
window.addEventListener('unhandledrejection',e=>startup.push(String(e.reason)))
window.addEventListener('load',review)
