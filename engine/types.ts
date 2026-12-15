export type XYZ = [number,number,number]
export type Ref = { id:string, index?:number }
export type Detail = {
  name:string
  value:string
  how:string
  inputs?:Ref[]
  source?:string
}
interface Base {
  id:string
  label:string
  color:string
  priority?:number
  source?:string
  detail:(index:number)=>Detail
}
export interface Block extends Base {
  quantity?:'signed'|'share'|'count'|'error'|'rest'|'custom'
  at:XYZ
  values:ArrayLike<number>
  cols:number
  /** full footprint, thickness excluded */
  size:[number,number]
  plane?:'xy'|'xz'
  thickness?:number
  negative?:string
  max?:number
  tint?:(index:number,value:number)=>string
  /** signed height relative to the block's local normal */
  height?:(index:number,value:number)=>number
  shape?:'sphere'|'box'
  version?:unknown
  /** Values printed directly on cells at sufficient zoom */
  caption?:(index:number,value:number)=>string
  gap?:number
  order?: "row" | "column"
}
export interface Path extends Partial<Omit<Base,'id'>> {
  id:string
  from:Ref
  to:Ref
  via?:XYZ[]
  strength?:number
  flow?:boolean
}
export type TreeNode = Omit<Block,'size'|'values'|'cols'> & {radius:number,value:number,parent?:string,edge?:Partial<Path>}
export type View = {ids?:string[], direction?:XYZ, padding?:number, focus?:string[], layout?:Record<string,XYZ>}
export type Step = {
  title:string
  /** [word](id) and $inline math$, $$display math$$. Plain text otherwise. */
  body:string
  terms:string[]
  takeaway:string
  deeper?:string
  view:View
  source:string
  seconds?:number
  /** Ordered computation, swept on the same clock as the scrubber */
  sweep?:string[]
  extra?:(host:HTMLElement)=>void
  onTime?:(fraction:number)=>void
}
export type Chapter = {title:string,steps:Step[]}
export type Question = {
  prompt:string
  truth?:boolean
  answer:string
  /** Exact step title */
  step:string
  source:string
  attribution?:string
}
export type Theme = {accent:string, sky:string, panel:string, ink?:string,display?:string,flow?:string,family?:string,custom?:boolean}
export interface MapSpec {
  title:string
  number:string
  home?:string
  questions:Question[]
  chapters:Chapter[]
  theme:Theme
  legend:[string,string][]
  overview?:View
  state?:{encode:()=>string,restore:(saved:string)=>void}
}
