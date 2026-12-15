export function el<K extends keyof HTMLElementTagNameMap>(tag:K,host:HTMLElement,cls='',text=''){
  const node=document.createElement(tag)
  node.className=cls;node.textContent=text;host.append(node)
  return node
}
export function button(host:HTMLElement,text:string,run:()=>void,cls=''){
  const b=el('button',host,cls,text)
  b.onclick=run
  return b
}
export function slider(host:HTMLElement,label:string,value:number,min:number,max:number,step:number,apply:(x:number)=>void,format:(x:number)=>string=String){
  const wrap=el('label',host,'slider',label)
  const out=el('output',wrap,'',format(value))
  const r=el('input',wrap)
  Object.assign(r,{type:'range',min,max,step,value})
  r.oninput=()=>{out.value=format(+r.value);apply(+r.value)}
  return r
}
export function choose(host:HTMLElement,label:string,items:string[],index:number,apply:(i:number)=>void){
  const s=el('select',host)
  s.setAttribute('aria-label',label);s.title=label
  items.forEach(t=>s.add(new Option(t)))
  s.selectedIndex=index;s.onchange=()=>apply(s.selectedIndex)
  return s
}
export function toggle(host:HTMLElement,label:string,initial:boolean,apply:(on:boolean)=>void){
  const b=button(host,label,()=>{initial=!initial;b.setAttribute('aria-pressed',String(initial));apply(initial)})
  b.setAttribute('aria-pressed',String(initial))
  return b
}
