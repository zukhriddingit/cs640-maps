import type {Theme} from './types.ts'

export const paper={
  light:{sky:'#F3EFE6',panel:'#FBF9F4',ink:'#1C1B19',dim:'#6B675F',rest:'#FFFFFF',focus:'#FFB800'},
  night:{sky:'#131518',panel:'#1A1D21',ink:'#ECE8DF',dim:'#9A968D',rest:'#262A30',focus:'#FFC53D'}
}
export type Mode=keyof typeof paper
export function familyHue(lecture:number|string){
  return ['#4F7A3A','#B07A1E','#3C5A99','#0F6E6E','#7A3E6E','#9A4A2C'][Number(lecture)-18]??'#0F6E6E'
}
function lab(hex:string){
  const [r,g,b]=[1,3,5].map(i=>{
    const v=parseInt(hex.slice(i,i+2),16)/255
    return v<=.04045?v/12.92:((v+.055)/1.055)**2.4
  })
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b)
  const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b)
  const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b)
  return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s]
}
function byte(c:number){
  const x=c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055
  return Math.round(Math.min(1,Math.max(0,x))*255).toString(16).padStart(2,'0')
}
// Tabulate once, outside the per-cell update loop.
function ramp(start:string,end:string){
  const a=lab(start),b=lab(end)
  const stops=Array.from({length:1025},(_,i)=>{
    const [L,A,B]=a.map((v,j)=>v+(b[j]-v)*i/1024)
    const l=(L+.3963377774*A+.2158037573*B)**3
    const m=(L-.1055613458*A-.0638541728*B)**3
    const s=(L-.0894841775*A-1.291485548*B)**3
    return '#'+byte(4.0767416621*l-3.3077115913*m+.2309699292*s)
      +byte(-1.2684380046*l+2.6097574011*m-.3413193965*s)
      +byte(-.0041960863*l-.7034186147*m+1.707614701*s)
  })
  return (t:number)=>stops[Math.round(1024*Math.min(1,Math.max(0,t)))]
}
const zero='#F1EEE7'
const negative=ramp(zero,'#1F4FD8'),positive=ramp(zero,'#E2452B')
const density={light:ramp(zero,paper.light.ink),night:ramp(paper.night.rest,paper.night.ink)}
export const signedColor=(value:number,peak=1)=>(value<0?negative:positive)(Math.abs(value)/(peak||1))
export const shareColor=(value:number,max=1,mode:Mode='light')=>density[mode](value/(max||1))

function preferred(theme?:Theme):Mode{
  if(!theme?.custom)return 'light'
  const channels=theme.panel.match(/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i)
  if(!channels)return 'light'
  return channels.slice(1).reduce((sum,c,i)=>sum+parseInt(c,16)*[.213,.715,.072][i],0)<128?'night':'light'
}
export function palette(mode:Mode,theme?:Theme){
  const base=paper[mode]
  if(!theme?.custom||mode!==preferred(theme))return base
  return {...base,sky:theme.sky,panel:theme.panel,ink:theme.ink??base.ink}
}
export function modeSwitch(root:HTMLElement,head:HTMLElement,apply:(mode:Mode)=>void,theme?:Theme){
  const toggle=document.createElement('button')
  toggle.className='mode'
  head.append(toggle)
  let mode=preferred(theme)
  const key=theme?.custom?'cs640-custom-'+theme.sky:'cs640-appearance'
  try{
    const stored=localStorage.getItem(key)
    if(stored==='light'||stored==='night')mode=stored
  }catch{}
  function update(){
    const night=mode==='night'
    root.dataset.mode=mode
    for(const [k,v] of Object.entries(palette(mode,theme)))root.style.setProperty('--'+k,v)
    root.style.setProperty('--line','color-mix(in srgb,var(--ink) '+(night?16:14)+'%,transparent)')
    root.style.colorScheme=night?'dark':'light'
    toggle.title=toggle.ariaLabel=night?'Switch to light mode':'Switch to night mode'
    const path=night?'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0':'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z'
    toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="'+path+'"/></svg><span>'+(night?'Light':'Night')+'</span>'
    apply(mode)
  }
  toggle.onclick=()=>{
    mode=mode==='light'?'night':'light'
    try{localStorage.setItem(key,mode)}catch{}
    update()
  }
  update()
  return toggle
}
