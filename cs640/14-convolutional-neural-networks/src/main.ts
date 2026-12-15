import {mount, el, button, choose, slider} from '../../../engine/index.ts'
import type {Block, Path} from '../../../engine/types.ts'
import {lessons, chapters, overview, type Lesson, type Kit} from './study.ts'
import {questions} from './quiz.ts'
import {build, compute, MOSS, LENS_PRESETS, type State, type Computed, type Scene} from './scene.ts'
import {overlay, type Look} from './overlay.ts'
import {D, N, trained, fmt, pct, group, conv1d, outSize, receptive, convParams, field} from './model.ts'
import './style.css'

document.body.classList.add('cnn14')
const ex0 = D.examples.findIndex(e => e.label === 7)
const st: State = {
  img: Float64Array.from(D.examples[ex0].x), dx: 0, dy: 0, W: trained(), rev: 0,
  probe: 5 * 16 + 6, probeCh: 0,
  k1: [.33, .33, .33], k1name: 'smooth', K1: 3, s1: 1, p1: 1, d1: 1, pos1: 4,
  lens: {k: 3, s: 2, p: 1, d: 1, preset: 1}, lad: {layer: 2, pos: 5}, pool: {ch: 0, r: 4, c: 4}
}
let c: Computed = compute(st)
let scene: Scene = build(st, c)
const look: Look = {window: false, lens: false, route: true, yolo: false}
let current = -1, restored = false
let syncs: (() => void)[] = []
let apply = () => {}
const redraw = (input = false) => { if (input) st.rev++; apply() }
const num = (s: string) => s.trim() === '' ? NaN : Number(s.replace(/[−–]/g, '-').replace(/,/g, '.').trim())

// ---------------------------------------------------------------- hash state: drawing, shift
const enc = () => {
  const q = Array.from(st.img, v => Math.round(v * 15).toString(16)).join('')
  return q + '.' + st.dx + '.' + st.dy
}
const state = {
  encode: enc,
  restore: (t: string) => {
    const [q, dx, dy] = t.split('.')
    if (!q || q.length !== 256 || !/^[0-9a-f]+$/.test(q)) return
    st.img = Float64Array.from(q, ch => parseInt(ch, 16) / 15)
    st.dx = Math.max(-3, Math.min(3, Number(dx) || 0)); st.dy = Math.max(-3, Math.min(3, Number(dy) || 0))
    restored = true; redraw(true)
  }
}
// ---------------------------------------------------------------- per-step drives on the tour clock
for (const [i, l] of lessons.entries()) {
  const d = l.scene.drive
  if (d) l.onTime = f => {
    if (current !== i || f === 0) return
    if (d === 'slide2d') { const p = Math.min(255, Math.floor(f * 256)); if (p !== st.probe) { st.probe = p; touch() } }
    if (d === 'slide1d') { const n = conv1d(D.slide20.x, st.k1, st.s1, st.p1, st.d1).n, p = Math.min(n - 1, Math.floor(f * n)); if (p !== st.pos1) { st.pos1 = p; redraw() } }
    if (d === 'ladder') { const L = 1 + Math.min(3, Math.floor(f * 4)); if (L !== st.lad.layer) { st.lad = {layer: L, pos: L >= 3 ? 2 : 5}; redraw() } }
  }
}
let touch = () => {}

const app = mount({
  title: 'Convolutional neural networks', number: '14', chapters, questions, state, overview,
  home: location.pathname.includes('/review/site/') ? '../../../../offline/index.html' : undefined,
  theme: {accent: MOSS, sky: '#F3EFE6', panel: '#FBF9F4', family: MOSS, flow: MOSS},
  legend: [[MOSS, 'Bar height = value · moss = chosen, live']]
}, ({world, dock, refresh}) => {
  const root = dock.closest('main')!
  // One signed scale and one share scale in the header: the engine lists one per block kind and truncates them.
  const scale = world.onScale
  world.onScale = list => { const seen = new Set<string>(); scale?.(list.filter(q => q.kind !== 'count' && !seen.has(q.kind) && seen.add(q.kind)).map(q => ({...q, label: q.kind === 'signed' ? 'Value' : q.label}))) }
  const brand = root.querySelector('header .brand')
  if (brand?.lastChild) brand.lastChild.textContent = 'Unit 3'
  // ------------------------------------------------------------ dock: locator, drawing pad, examples, shift
  const miniBtn = button(dock, '', () => { world.onFree?.(); world.frame(overview) }, 'locator')
  miniBtn.title = 'Frame the whole map'
  const mini = el('canvas', miniBtn); mini.width = 300; mini.height = 200
  const paint = overlay(world, () => ({s: st, c, scene, look}), mini, title => app.go(lessons.findIndex(l => l.title === title)))
  const padWrap = el('div', dock, 'pad')
  const pad = el('canvas', padWrap); pad.width = pad.height = 16 * 7
  pad.title = 'Draw a digit (drag). Right-drag erases.'
  el('span', padWrap, 'padcap', 'draw here')
  const lab = el('div', dock, 'lab'), row1 = el('div', lab, 'row'), row2 = el('div', lab, 'row')
  const pick = choose(row1, 'Pick a test digit', ['Pick a test digit…', ...D.examples.map((e, i) => 'Digit ' + e.label + ' · example ' + (i % 3 + 1))], 0, i => {
    if (!i) return
    st.img = Float64Array.from(D.examples[i - 1].x); pick.selectedIndex = 0; redraw(true)
  })
  button(row1, 'Clear', () => { st.img = new Float64Array(N * N); hi.fill(0); redraw(true) })
  const pred = el('span', row1, 'pred')
  el('span', row2, 'cap', 'Shift')
  const arrows: [string, number, number][] = [['←', -1, 0], ['→', 1, 0], ['↑', 0, -1], ['↓', 0, 1]]
  for (const [t, ax, ay] of arrows) button(row2, t, () => { st.dx = Math.max(-3, Math.min(3, st.dx + ax)); st.dy = Math.max(-3, Math.min(3, st.dy + ay)); redraw(true) }, 'arrow').title = 'Shift the input one pixel ' + t
  button(row2, 'No shift', () => { st.dx = st.dy = 0; redraw(true) })
  const shiftOut = el('span', row2, 'cap mono')
  // Drawing: a 64×64 stroke buffer box-filtered to 16×16, the same rendering as the training digits.
  const hi = new Float32Array(64 * 64)
  const fromImg = () => { for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) hi[i * 64 + j] = st.img[(i >> 2) * 16 + (j >> 2)] }
  let last: [number, number] | null = null, erase = false, pending = false
  const stamp = (x: number, y: number) => {
    const r = erase ? 5 : 2.9
    for (let i = Math.max(0, Math.floor(y - r - 1)); i <= Math.min(63, Math.ceil(y + r + 1)); i++)
      for (let j = Math.max(0, Math.floor(x - r - 1)); j <= Math.min(63, Math.ceil(x + r + 1)); j++) {
        const d = Math.hypot(j + .5 - x, i + .5 - y), a = Math.max(0, Math.min(1, r + .5 - d))
        hi[i * 64 + j] = erase ? hi[i * 64 + j] * (1 - a) : Math.max(hi[i * 64 + j], a)
      }
  }
  const settle = () => {
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
      let s = 0
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) s += hi[(i * 4 + a) * 64 + j * 4 + b]
      st.img[i * 16 + j] = s / 16
    }
    if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; redraw(true) }) }
  }
  const at = (e: PointerEvent): [number, number] => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 64, (e.clientY - r.top) / r.height * 64] }
  pad.oncontextmenu = e => e.preventDefault()
  pad.onpointerdown = e => { fromImg(); erase = e.button === 2; pad.setPointerCapture(e.pointerId); last = at(e); stamp(...last); settle() }
  pad.onpointermove = e => {
    if (!last) return
    const p = at(e), n = Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / .7)
    for (let k = 1; k <= n; k++) stamp(last[0] + (p[0] - last[0]) * k / n, last[1] + (p[1] - last[1]) * k / n)
    last = p; settle()
  }
  pad.onpointerup = pad.onpointercancel = () => { last = null }
  const drawPad = () => {
    const g = pad.getContext('2d')!, night = root.dataset.mode === 'night', s = pad.width / 16
    g.fillStyle = night ? '#262A30' : '#FFFFFF'; g.fillRect(0, 0, pad.width, pad.height)
    for (let i = 0; i < 256; i++) {
      const v = st.img[i]
      if (v < .02) continue
      const t = night ? Math.round(38 + v * 198) : Math.round(255 - v * 227)
      g.fillStyle = `rgb(${t},${t},${night ? t : t - 2})`; g.fillRect((i % 16) * s, Math.floor(i / 16) * s, s, s)
    }
    g.strokeStyle = night ? 'rgba(236,232,223,.12)' : 'rgba(28,27,25,.08)'; g.lineWidth = 1
    for (let k = 1; k < 16; k++) { g.beginPath(); g.moveTo(k * s + .5, 0); g.lineTo(k * s + .5, pad.height); g.moveTo(0, k * s + .5); g.lineTo(pad.width, k * s + .5); g.stroke() }
  }
  // ------------------------------------------------------------ the transaction: rebuild, diff, upload
  let blocks = new Set<string>(), links = new Set<string>()
  apply = () => {
    c = compute(st); scene = build(st, c)
    const nb = new Set(scene.blocks.map((b: Block) => b.id)), nl = new Set(scene.paths.map((p: Path) => p.id))
    for (const id of links) if (!nl.has(id)) world.remove(id)
    for (const id of blocks) if (!nb.has(id)) world.remove(id)
    for (const b of scene.blocks) world.block(b)
    for (const p of scene.paths) world.path(p)
    blocks = nb; links = nl
    refresh(); paint.recolor()
    drawPad()
    pred.textContent = 'Tower reads ' + c.f.top + ' · ' + pct(c.f.prob[c.f.top])
    shiftOut.textContent = st.dx || st.dy ? '(' + st.dx + ', ' + st.dy + ') px' : ''
    syncs.forEach(f => f())
  }
  touch = () => { (world as unknown as {stale: boolean}).stale = true; syncs.forEach(f => f()) }
  root.querySelector('.mode')?.addEventListener('click', () => { paint.recolor(); drawPad() })

  // ------------------------------------------------------------ panel kits
  for (const [i, l] of lessons.entries()) l.extra = host => {
    if (current !== i && !restored) enter(l)
    restored = false; current = i
    look.window = !!l.scene.window; look.yolo = !!l.scene.yolo
    redraw()
    kits(host, l.scene.kit ?? [])
    if (l.scene.pick) world.select(l.scene.pick)
  }
  function enter(l: Lesson) {
    const p = l.scene.patch
    // The tour shows the unshifted drawing except in steps that are about shifting it.
    if (p?.dx === undefined && !l.scene.kit?.includes('shift')) { if (st.dx || st.dy) { st.dx = st.dy = 0; st.rev++ } }
    if (!p) return
    if (p.dx !== undefined) st.dx = p.dx
    if (p.dy !== undefined) st.dy = p.dy
    if (p.k1) { st.k1 = [...p.k1]; st.k1name = p.k1name ?? 'custom' }
    if (p.s1 !== undefined) st.s1 = p.s1
    if (p.p1 !== undefined) st.p1 = p.p1
    if (p.d1 !== undefined) st.d1 = p.d1
    if (p.lad) st.lad = {...p.lad}
    if (p.lens) st.lens = {...p.lens}
    st.pos1 = Math.min(st.pos1, Math.max(0, conv1d(D.slide20.x, st.k1, st.s1, st.p1, st.d1).n - 1))
    st.rev++
  }
  function kits(host: HTMLElement, list: Kit[]) {
    syncs = []
    for (const k of list) {
      const box = el('div', host, 'kit')
      ;({slide2d, filter, conv1d: oneD, params, rf, lens, shift: shiftKit, pool, arch, ladder, aug: () => {}} as Record<Kit, (b: HTMLElement) => void>)[k](box)
    }
    syncs.forEach(f => f())
  }
  const head = (box: HTMLElement, t: string, note?: string) => { el('b', box, 'kit-title', t); if (note) el('p', box, 'kit-note', note) }
  const field_ = (host: HTMLElement, label: string, value = '', w = '') => {
    const lb = el('label', host, 'field' + (w ? ' ' + w : ''), label), inp = el('input', lb); inp.value = value; return inp
  }
  const verdict = (out: HTMLElement, good: boolean, text: string) => { out.replaceChildren(); el('p', out, good ? 'good' : 'bad', text) }
  // 2D sliding window with the real numbers.
  function slide2d(box: HTMLElement) {
    head(box, 'The window, one stop', 'Arrows move the window; play scans all 256 positions.')
    const r = el('div', box, 'kit-row')
    choose(r, 'Filter', [1, 2, 3, 4].map(k => 'Filter ' + k), st.probeCh, k => { st.probeCh = k; touch() })
    for (const [t, d] of [['←', -1], ['→', 1], ['↑', -16], ['↓', 16]] as [string, number][]) button(r, t, () => { st.probe = (st.probe + d + 256) % 256; touch() }, 'arrow')
    const pos = el('span', r, 'mono cap')
    const tab = el('table', box, 'dot')
    const sum = el('pre', box, 'kit-out')
    const yr = el('div', box, 'kit-row'), you = field_(yr, 'Your h¹ =')
    const out = el('div', box)
    button(yr, 'Check', () => {
      const h = c.f.c1.v[st.probeCh * 256 + st.probe], y = num(you.value)
      verdict(out, Math.abs(y - h) < .01, Number.isFinite(y) ? (Math.abs(y - h) < .01 ? 'Correct: ' + fmt(h, 3) : 'Not quite: h¹ = ' + fmt(h, 3) + ' (check the ReLU and the bias)') : 'Type a number.')
    }, 'primary-s')
    syncs.push(() => {
      const i = Math.floor(st.probe / 16), j = st.probe % 16, k = st.probeCh, W = st.W
      pos.textContent = 'position (' + i + ', ' + j + ')'
      tab.replaceChildren()
      const hr = el('tr', tab); ['', 'x', '×', 'ω', '=', ''].forEach(t => el('th', hr, '', t))
      let s = 0
      for (let m = 0; m < 3; m++) {
        const tr = el('tr', tab)
        el('th', tr, '', 'row ' + (m - 1 >= 0 ? '+' : '') + (m - 1))
        const xs: string[] = [], ws: string[] = [], ps: string[] = []
        for (let n = 0; n < 3; n++) {
          const rr = i - 1 + m, cc = j - 1 + n, x = rr >= 0 && cc >= 0 && rr < N && cc < N ? c.input[rr * N + cc] : 0, w = W.c1w[k * 9 + m * 3 + n]
          xs.push(rr >= 0 && cc >= 0 && rr < N && cc < N ? fmt(x, 2) : 'pad'); ws.push(fmt(w, 2)); ps.push(fmt(x * w, 3)); s += x * w
        }
        el('td', tr, 'mono', xs.join('  ')); el('td', tr, '', '·'); el('td', tr, 'mono', ws.join('  ')); el('td', tr, '', '→'); el('td', tr, 'mono', ps.join('  '))
      }
      const z = s + W.c1b[k]
      sum.textContent = 'Σ products = ' + fmt(s, 4) + '\n+ β = ' + fmt(W.c1b[k], 4) + '  →  z = ' + fmt(z, 4) + '\nReLU(z) = h¹ = ' + fmt(Math.max(0, z), 4)
    })
  }
  // Editable conv 1 filters.
  function filter(box: HTMLElement) {
    head(box, 'Edit a conv 1 filter', 'Type weights or load a preset. Everything above conv 1 is recomputed.')
    let k = 0
    const r = el('div', box, 'kit-row')
    choose(r, 'Filter', [1, 2, 3, 4].map(q => 'Filter ' + q), 0, q => { k = q; sync() })
    const g = el('div', box, 'grid3')
    const cells = Array.from({length: 9}, (_, t) => { const inp = el('input', g); inp.setAttribute('aria-label', 'weight ' + t); inp.onchange = () => { const v = num(inp.value); if (Number.isFinite(v) && Math.abs(v) <= 5) { st.W.c1w[k * 9 + t] = v; st.k1name = 'edit' + Math.random(); redraw(true) } }; return inp })
    const br = el('div', box, 'kit-row'), bias = field_(br, 'β')
    bias.onchange = () => { const v = num(bias.value); if (Number.isFinite(v) && Math.abs(v) <= 5) { st.W.c1b[k] = v; redraw(true) } }
    const T0 = trained()
    const presets: [string, number[], number][] = [['Trained', [], 0], ['Vertical edge', [-1, 0, 1, -1, 0, 1, -1, 0, 1], 0], ['Horizontal edge', [-1, -1, -1, 0, 0, 0, 1, 1, 1], 0], ['Blur', Array(9).fill(1 / 9), 0], ['Identity', [0, 0, 0, 0, 1, 0, 0, 0, 0], 0]]
    const pr = el('div', box, 'kit-row')
    for (const [name, w, b] of presets) button(pr, name, () => {
      const ww = name === 'Trained' ? T0.c1w.slice(k * 9, k * 9 + 9) : w, bb = name === 'Trained' ? T0.c1b[k] : b
      ww.forEach((v, t) => st.W.c1w[k * 9 + t] = v); st.W.c1b[k] = bb; st.k1name = name + k + Math.random(); redraw(true)
    })
    button(pr, 'Reset all four', () => { st.W = trained(); st.k1name = 'reset' + Math.random(); redraw(true) })
    const out = el('p', box, 'kit-out')
    const sync = () => {
      cells.forEach((inp, t) => { if (document.activeElement !== inp) inp.value = fmt(st.W.c1w[k * 9 + t], 2).replace('−', '-') })
      if (document.activeElement !== bias) bias.value = fmt(st.W.c1b[k], 3).replace('−', '-')
      out.textContent = 'Tower now reads ' + c.f.top + ' (' + pct(c.f.prob[c.f.top]) + ').'
    }
    syncs.push(sync)
  }
  // 1D workshop.
  function oneD(box: HTMLElement) {
    head(box, 'Slide 20 signal', 'Choose a kernel and the settings; the matrix and outputs update.')
    const r = el('div', box, 'kit-row')
    const kern = choose(r, 'Kernel', ['Average [0.33, 0.33, 0.33]', 'Difference [−0.5, 0, 0.5]', 'Custom…'], st.k1name === 'smooth' ? 0 : st.k1name === 'diff' ? 1 : 2, i => {
      if (i === 0) { st.k1 = [.33, .33, .33]; st.k1name = 'smooth' }
      if (i === 1) { st.k1 = [-.5, 0, .5]; st.k1name = 'diff' }
      if (i === 2) { custom.focus(); return }
      fix(); redraw()
    })
    const custom = field_(el('div', box, 'kit-row'), 'Custom kernel (odd length ≤ 7)', st.k1.map(v => String(v)).join(', '), 'wide')
    custom.onchange = () => {
      const w = custom.value.split(/[,\s]+/).filter(Boolean).map(num)
      if (w.length % 2 === 1 && w.length <= 7 && w.every(Number.isFinite)) { st.k1 = w; st.k1name = 'custom'; kern.selectedIndex = 2; fix(); redraw() }
    }
    const r2 = el('div', box, 'kit-row')
    const sS = choose(r2, 'Stride', ['stride 1', 'stride 2', 'stride 3'], st.s1 - 1, i => { st.s1 = i + 1; fix(); redraw() })
    const sP = choose(r2, 'Padding', ['valid · P = 0', 'P = 1', 'P = 2', 'P = 3'], st.p1, i => { st.p1 = i; fix(); redraw() })
    const sD = choose(r2, 'Dilation', ['dilation 1', 'dilation 2', 'dilation 3'], st.d1 - 1, i => { st.d1 = i + 1; fix(); redraw() })
    const r3 = el('div', box, 'kit-row')
    button(r3, '◀', () => { st.pos1 = Math.max(0, st.pos1 - 1); redraw() }, 'arrow')
    button(r3, '▶', () => { st.pos1 = Math.min(conv1d(D.slide20.x, st.k1, st.s1, st.p1, st.d1).n - 1, st.pos1 + 1); redraw() }, 'arrow')
    const pos = el('span', r3, 'mono cap')
    const out = el('pre', box, 'kit-out')
    const yr = el('div', box, 'kit-row'), yn = field_(yr, 'Your output length'), yz = field_(yr, 'Your z at this stop')
    const res = el('div', box)
    button(yr, 'Check', () => {
      const R = conv1d(D.slide20.x, st.k1, st.s1, st.p1, st.d1), n = num(yn.value), z = num(yz.value)
      res.replaceChildren()
      if (Number.isFinite(n)) el('p', res, n === R.n ? 'good' : 'bad', n === R.n ? 'Length ' + R.n + ': correct.' : 'Length is ' + R.n + ' = ⌊(12 + 2·' + st.p1 + ' − ' + st.d1 + '·(' + st.k1.length + ' − 1) − 1)/' + st.s1 + '⌋ + 1.')
      if (Number.isFinite(z)) { const t = R.out[st.pos1]; el('p', res, Math.abs(z - t) < .01 ? 'good' : 'bad', Math.abs(z - t) < .01 ? 'z = ' + fmt(t, 3) + ': correct.' : 'z = ' + fmt(t, 3) + '.') }
      if (!res.childElementCount) el('p', res, 'bad', 'Type a length or a value.')
    }, 'primary-s')
    function fix() { const n = conv1d(D.slide20.x, st.k1, st.s1, st.p1, st.d1).n; st.pos1 = Math.max(0, Math.min(n - 1, st.pos1)) }
    syncs.push(() => {
      sS.selectedIndex = st.s1 - 1; sP.selectedIndex = st.p1; sD.selectedIndex = st.d1 - 1
      kern.selectedIndex = st.k1name === 'smooth' ? 0 : st.k1name === 'diff' ? 1 : 2
      if (document.activeElement !== custom) custom.value = st.k1.map(v => String(v)).join(', ')
      const R = conv1d(D.slide20.x, st.k1, st.s1, st.p1, st.d1), x = D.slide20.x
      if (!R.n) { pos.textContent = ''; out.textContent = 'No output: the kernel does not fit.'; return }
      pos.textContent = 'output z' + (st.pos1 + 1) + ' of ' + R.n
      const t = R.taps[st.pos1]
      out.textContent = 'z' + (st.pos1 + 1) + ' = ' + t.map((q, j) => fmt(st.k1[j], 2) + '·' + (q >= 0 && q < 12 ? 'x' + (q + 1) : '0')).join(' + ') + '\n   = ' + t.map((q, j) => fmt(st.k1[j], 2) + '·' + (q >= 0 && q < 12 ? fmt(x[q], 1) : '0')).join(' + ') + '\n   = ' + fmt(R.out[st.pos1], 4) +
        '\nparameters: ' + st.k1.length + ' weights + 1 bias (a dense layer: ' + R.n * 12 + ' + ' + R.n + ')'
    })
  }
  // Parameter calculator.
  function params(box: HTMLElement) {
    head(box, 'Count a layer', 'Enter a layer from a homework, then your counts.')
    const r = el('div', box, 'kit-row')
    const ci = field_(r, 'Cᵢ', '3'), co = field_(r, 'Cₒ', '10'), kk = field_(r, 'K', '5')
    const dims = choose(r, 'Dimensions', ['2D (K × K)', '1D (K)'], 0, () => {})
    const yr = el('div', box, 'kit-row'), yw = field_(yr, 'Your weights'), yb = field_(yr, 'Your biases')
    const out = el('div', box)
    button(yr, 'Check', () => {
      const a = num(ci.value), b = num(co.value), k = num(kk.value), d = dims.selectedIndex ? 1 : 2
      if (![a, b, k].every(v => Number.isInteger(v) && v > 0)) { verdict(out, false, 'Cᵢ, Cₒ and K must be positive whole numbers.'); return }
      const P = convParams(a, b, k, d), w = num(yw.value), bb = num(yb.value)
      out.replaceChildren()
      el('p', out, w === P.weights ? 'good' : 'bad', (w === P.weights ? 'Weights correct: ' : 'Weights: ') + a + ' × ' + b + ' × ' + k + (d === 2 ? ' × ' + k : '') + ' = ' + group(P.weights))
      el('p', out, bb === P.biases ? 'good' : 'bad', (bb === P.biases ? 'Biases correct: ' : 'Biases: ') + 'one per output channel = ' + P.biases)
      el('p', out, 'kit-note', 'A dense layer on a 224×224 input with the same channels would need ' + group(224 * 224 * a * 224 * 224 * b) + ' weights.')
    }, 'primary-s')
  }
  // Receptive field calculator.
  function rf(box: HTMLElement) {
    head(box, 'Receptive field of a stack', 'One layer per line: K, stride, dilation. Then your answer for the last layer.')
    const ta = el('textarea', box, 'mono'); ta.value = '3, 1, 1\n3, 1, 1\n3, 2, 1\n3, 1, 1'; ta.rows = 4
    const yr = el('div', box, 'kit-row'), y = field_(yr, 'Your field for the last layer')
    const out = el('div', box)
    button(yr, 'Check', () => {
      const layers = ta.value.trim().split('\n').map(l => l.split(/[,\s]+/).filter(Boolean).map(num)) as [number, number, number][]
      if (!layers.length || layers.some(l => l.length !== 3 || !l.every(v => Number.isInteger(v) && v > 0))) { verdict(out, false, 'Each line needs three positive whole numbers.'); return }
      const R = receptive(layers), last = R.at(-1)!.R, g = num(y.value)
      out.replaceChildren()
      if (Number.isFinite(g)) el('p', out, g === last ? 'good' : 'bad', g === last ? 'Correct: ' + last + '.' : 'The field is ' + last + '.')
      el('pre', out, 'kit-out', R.map((r, i) => 'layer ' + (i + 1) + ': R = ' + r.R + '   (jump ' + r.J + ')').join('\n'))
    }, 'primary-s')
  }
  // The 1D ladder.
  function ladder(box: HTMLElement) {
    head(box, 'Pick a unit', 'All layers use K = 3; H₃ has stride 2.')
    const r = el('div', box, 'kit-row')
    const L = choose(r, 'Layer', ['H₁', 'H₂', 'H₃', 'H₄'], st.lad.layer - 1, i => { st.lad = {layer: i + 1, pos: Math.min(st.lad.pos, i >= 2 ? 4 : 10)}; redraw() })
    const P = slider(r, 'position', st.lad.pos + 1, 1, 11, 1, v => { st.lad = {...st.lad, pos: Math.min(v - 1, st.lad.layer >= 3 ? 4 : 10)}; redraw() })
    const out = el('p', box, 'kit-out')
    syncs.push(() => {
      L.selectedIndex = st.lad.layer - 1; P.max = String(st.lad.layer >= 3 ? 5 : 11); P.value = String(st.lad.pos + 1)
      const size = [3, 5, 7, 11][st.lad.layer - 1]
      out.textContent = 'H' + st.lad.layer + ' position ' + (st.lad.pos + 1) + ': receptive field ' + size + ' (fewer at the edges, where zero padding sits outside the input).'
    })
  }
  // The 2D lens: any K, stride, padding, dilation.
  function lens(box: HTMLElement) {
    head(box, 'The lens', 'One filter over your drawing, 16 × 16.')
    const r = el('div', box, 'kit-row')
    const ks = [1, 3, 5, 7]
    const pS = choose(r, 'Filter', LENS_PRESETS.map(p => p.name), st.lens.preset, i => { st.lens = {...st.lens, preset: i}; redraw() })
    const r2 = el('div', box, 'kit-row')
    const kS = choose(r2, 'K', ks.map(k => 'K = ' + k), ks.indexOf(st.lens.k), i => { st.lens = {...st.lens, k: ks[i]}; redraw() })
    const sS = choose(r2, 'Stride', ['S = 1', 'S = 2', 'S = 3'], st.lens.s - 1, i => { st.lens = {...st.lens, s: i + 1}; redraw() })
    const pP = choose(r2, 'Padding', ['P = 0', 'P = 1', 'P = 2', 'P = 3'], st.lens.p, i => { st.lens = {...st.lens, p: i}; redraw() })
    const dS = choose(r2, 'Dilation', ['D = 1', 'D = 2'], st.lens.d - 1, i => { st.lens = {...st.lens, d: i + 1}; redraw() })
    const yr = el('div', box, 'kit-row'), y = field_(yr, 'Your output side')
    const out = el('div', box)
    const info = el('p', box, 'kit-note')
    button(yr, 'Check', () => {
      const n = outSize(16, st.lens.k, st.lens.s, st.lens.p, st.lens.d), g = num(y.value)
      verdict(out, g === n, g === n ? 'Correct: ' + n + ' × ' + n + '.' : 'The side is ⌊(16 + 2·' + st.lens.p + ' − ' + st.lens.d + '·(' + st.lens.k + ' − 1) − 1)/' + st.lens.s + '⌋ + 1 = ' + n + '.')
    }, 'primary-s')
    syncs.push(() => {
      pS.selectedIndex = st.lens.preset; kS.selectedIndex = ks.indexOf(st.lens.k); sS.selectedIndex = st.lens.s - 1; pP.selectedIndex = st.lens.p; dS.selectedIndex = st.lens.d - 1
      const n = outSize(16, st.lens.k, st.lens.s, st.lens.p, st.lens.d)
      info.textContent = (n > 0 ? 'Output ' + n + ' × ' + n + '. ' : 'The kernel does not fit. ') + 'Parameters: ' + st.lens.k * st.lens.k + ' weights + 1 bias, whatever the stride or padding.'
    })
  }
  // Shift test.
  function shiftKit(box: HTMLElement) {
    head(box, 'Shift test', 'Move the drawing; compare every storey with the unshifted run.')
    const r = el('div', box, 'kit-row')
    for (const [t, ax, ay] of arrows) button(r, t, () => { st.dx = Math.max(-3, Math.min(3, st.dx + ax)); st.dy = Math.max(-3, Math.min(3, st.dy + ay)); redraw(true) }, 'arrow')
    button(r, 'No shift', () => { st.dx = st.dy = 0; redraw(true) })
    const tab = el('table', box, 'dot')
    syncs.push(() => {
      tab.replaceChildren()
      const hr = el('tr', tab); ['storey', 'change', 'after undoing', 'unchanged units'].forEach(t => el('th', hr, '', t))
      const names = ['conv 1', 'pool 1', 'conv 2', 'pool 2']
      c.test.rows.forEach((row, i) => {
        const tr = el('tr', tab); el('th', tr, '', names[i])
        el('td', tr, 'mono', fmt(row.change, 3)); el('td', tr, 'mono', Number.isNaN(row.aligned) ? '— (not whole cells)' : fmt(row.aligned, 3)); el('td', tr, 'mono', pct(row.unchanged, 0))
      })
      const tr = el('tr', tab); el('th', tr, '', 'scores'); el('td', tr, 'mono', fmt(c.test.prob, 3)); el('td', tr, '', c.test.same ? 'same top class' : 'top class changed'); el('td', tr, 'mono', c.base.top + ' → ' + c.f.top)
    })
  }
  // Down and up bench.
  function pool(box: HTMLElement) {
    head(box, 'Which patch?', 'A 4 × 4 patch of conv 1, aligned with the pooling blocks.')
    const r = el('div', box, 'kit-row')
    const ch = choose(r, 'Channel', [1, 2, 3, 4].map(k => 'channel ' + k), st.pool.ch, k => { st.pool = {...st.pool, ch: k}; redraw() })
    const rr = slider(r, 'row', st.pool.r, 0, 12, 2, v => { st.pool = {...st.pool, r: v}; redraw() })
    const cc = slider(r, 'col', st.pool.c, 0, 12, 2, v => { st.pool = {...st.pool, c: v}; redraw() })
    button(r, 'Busiest patch', () => {
      let best = -1, at = {ch: 0, r: 0, c: 0}
      for (let k = 0; k < 4; k++) for (let i = 0; i <= 12; i += 2) for (let j = 0; j <= 12; j += 2) {
        let s = 0; for (let t = 0; t < 16; t++) s += c.f.c1.v[k * 256 + (i + (t >> 2)) * 16 + j + (t & 3)]
        if (s > best) { best = s; at = {ch: k, r: i, c: j} }
      }
      st.pool = at; redraw()
    })
    syncs.push(() => { ch.selectedIndex = st.pool.ch; rr.value = String(st.pool.r); cc.value = String(st.pool.c) })
  }
  // Architecture table.
  function arch(box: HTMLElement) {
    head(box, 'AlexNet, layer by layer', 'Shapes from UDL Fig. 10.16; parameters computed (no channel groups).')
    const tab = el('table', box, 'dot')
    const hr = el('tr', tab); ['layer', 'output', 'parameters'].forEach(t => el('th', hr, '', t))
    for (const L of D.alexnet.layers) {
      const tr = el('tr', tab)
      el('th', tr, '', L.kind === 'conv' ? 'conv ' + ('k' in L ? L.k + '×' + L.k + ((L.s ?? 1) > 1 ? ' /' + L.s : '') : '') : L.kind === 'pool' ? 'max pool' : 'FC')
      el('td', tr, 'mono', L.kind === 'fc' ? String(L.c) : L.side + '×' + L.side + '×' + L.c)
      el('td', tr, 'mono', L.weights ? group(L.weights + L.biases) : '0')
    }
    el('p', box, 'kit-note', 'Total ' + group(D.alexnet.total) + ' (' + group(D.alexnet.grouped) + ' with the original two-GPU groups). VGG-19: ' + group(D.vgg.total) + '. This tower: ' + group(D.runs.cnn.params) + '.')
  }
  void field
  apply()
})
void app
