import {paper,shareColor,type Mode} from '../../../engine/appearance.ts'
export const FAMILY = '#6B4FA0'
export const VERMILION = '#E2452B'
const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
/** Straight sRGB blend; used only for the pale violet tint of expanded maze cells. */
export function mix(a: string, b: string, t: number) {
  const x = hex(a), y = hex(b), k = Math.min(1, Math.max(0, t))
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')
}
export function tones(mode: Mode) {
  const p = paper[mode], night = mode === 'night'
  const lo = night ? '#2E2A3A' : '#F0EBF8', hi = night ? '#7A63AD' : '#B6A3DB'
  return { ...p, mode, family: night ? '#A68BD8' : FAMILY,
    ghost: night ? '#22262B' : '#F6F4EF',          // a faint dim of white: pruned, failed, not yet visited
    wall: night ? '#3A3F47' : '#D9D3C7',           // low pale-ink maze walls
    terrace: night ? '#1F2328' : '#FBF8F2',
    error: night ? '#FF7A5C' : VERMILION, share: (v: number) => shareColor(v, 1, mode),
    violet: (t: number) => mix(lo, hi, t) }
}
export type Tones = ReturnType<typeof tones>
export const fmt = (n: number) => n.toLocaleString('en-US')
