> **Design update (orchestrator, 14 Dec):** the look is changing. Read `maps/DESIGN.md` before choosing any colour, font or material for your map and follow it: light "paper model" default, colour reserved for data values, one family hue per map. The engine's theme defaults are being updated to match by the pilot's author; the API stays backward-compatible.

# A CS640 map in ten minutes

Start in `maps/`. Each worker owns one folder under `cs640/`. The Vite config finds every `cs640/*/index.html` on startup. Keep all data, styles, tests and map-specific logic with your lecture. No changes to the engine or Vite config are needed.

## 1. Make an entry

Create `cs640/<your-slug>/index.html` and `src/main.ts`. Use one module tag. The root page links back from each map via the default relative home URL.

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Two paths</title></head>
<body><script type="module" src="./src/main.ts"></script></body></html>
```

## 2. Connect real computations

Here is a complete two-event softmax experiment. The scores are the first two entries from SLP3 Fig. 7.17, restricted to a two-word vocabulary for this example. Replace the score vector with an import from your own simulation.

```ts
import {mount, slider, familyHue, paper} from '../../../engine/index.ts'

const x = [1.2, .9], words = ['all','the']
const ink = familyHue(21)
const source = 'SLP3 Fig. 7.17 · two-event subset'
const title = 'Change the odds'
const app = mount({
  title: 'Two paths', number: '21',
  theme: {accent:ink, ...paper.light},
  legend: [],
  chapters: [{title:'Decoding', steps:[{
    title, source, terms:['Temperature','Softmax'],
    body:'Cool the [scores](u) and compare the [probabilities](p).',
    takeaway:'Positive temperature preserves the ranking.',
    deeper:'The ratio is $e^{(u_1-u_2)/T}$.',
    view:{ids:['u','p'], direction:[.2,.8,1]}, sweep:['u','p']
  }]}],
  questions:[{step:title,source,prompt:'Cooling flips the winner.',
    truth:false,answer:'A positive divisor preserves order.'}]
}, ({world,dock,refresh}) => {
  world.block({id:'u', label:'Logits', quantity:'signed', color:ink, at:[0,0,0],
    size:[6,2], cols:2, values:x, source,
    detail:i=>({name:words[i],value:String(x[i]),how:'Given score'})})
  function compute(T:number) {
    const e=x.map(a=>Math.exp(a/T)), z=e[0]+e[1], p=e.map(a=>a/z)
    world.block({id:'p', label:'Softmax', quantity:'share', color:ink, at:[0,4,0],
      size:[6,2], cols:2, values:p, height:(_,v)=>3*v, source,
      caption:i=>words[i],
      detail:i=>({name:words[i],value:p[i].toFixed(4),
        how:'exp('+x[i]+' / '+T+') divided by '+z.toFixed(4),
        inputs:x.map((_,index)=>({id:'u',index}))})})
    refresh()
  }
  compute(1)
  x.forEach((_,index)=>world.path({id:'wire'+index,
    from:{id:'u',index},to:{id:'p',index},color:ink}))
  slider(dock,'Temperature',1,.1,2,.1,compute)
})
```

Run `npm run dev` from maps and open the printed local address with `/cs640/<your-slug>/` appended. Run `npm run build` for strict checking and every production entry, then `npm run preview`. For a single-file copy per page without a server, `node offline.mjs` additionally writes `offline/` for entries using the module tag above. This helper is for bundled data, styles and code. Runtime fetches still require a server.

## Adopting the paper look

Read [DESIGN.md](../DESIGN.md). The default shell chooses a family hue from the lecture number, uses a 22° perspective camera and remembers light/night mode in local storage. A dark `sky`, `panel` or `ink` in older configurations is superseded by the paper tokens. Set `theme.custom:true` to keep a legacy palette, including its `accent`, block colours and category key. With that opt-out, the panel colour selects the starting mode and the other mode uses the standard tokens. Explicit `display` and `flow` still override the typeface and flow dots. Optional `theme.family` overrides the mark and progress hue.

* Add `quantity` to a block or node. Use `'signed'` for weights, activations and scores, `'share'` for probabilities, `'count'` for frequencies, `'error'` for loss or failure, and `'rest'` for labels or structure. Set `max` for a fixed scale across updates. Signed scales span ± peak, shares default to 0–1 and counts run from zero to peak. Hover to read a block’s scale. Use `legend:[]` for automatic scales alone. Any supplied legend entries remain visible.
* Without `quantity`, explicit `tint`, `negative` or a custom theme selects the old colour encoding. Otherwise negative samples imply signed, nonnegative data up to one imply shares, and larger values imply counts. Set `quantity:'custom'` for individual exceptions. A declared numeric quantity takes precedence over tint. Keep the existing required `color` field, e.g. `color:familyHue(20)`.
* For charts import `signedColor(value, peak=1)`, `shareColor(value, max=1, mode='light')`, `familyHue(number)` and `paper` from the engine. The colour helpers return clamped sRGB hex from OKLab interpolation. Read `root.dataset.mode` for the live mode. Style controls with `--panel`, `--sky`, `--ink`, `--dim`, `--line`, `--focus`, `--family`, `--display`, `--ui` and `--mono`. Omit path colour for the default family connector.

## 3. Scene contract

Import public functions and types from `engine/index.ts`. See [types.ts](types.ts) for exact fields. One mount owns a page and its keyboard. The optional third argument is the parent element. The return value exposes `root`, `world`, `refresh()`, `go(zeroBasedStep, instant?)` and `select({id,index?})`.

* **Addresses.** Pick stable unique strings using letters, digits, dots, underscores or hyphens. A Ref is `{id,index?}`. Zero-based indices address the flat buffer in row-major order regardless of the displayed math. A bare ID points at the center of the object. Declare endpoints before paths. Supply `detail(i)` with human-readable `name`, `value`, `how`, and optional `inputs:Ref[]`, `source`. Keep the actual unrounded values in the buffer. Use input references for dependencies, including those whose weights are zero. The inspector outlines inputs in yellow and a clickable list. It draws up to 4,096 highlights at once.
* **Matrices and tables.** `world.block(b)` creates or updates one instanced mesh per ID. Supply a nonempty finite numeric ArrayLike, positive `cols`, `at:[x,y,z]` and `size:[width,depth]`. Y points up. In the default XZ plane, columns go right and rows toward +Z. In `plane:'xy'`, rows go down and thickness extends along Z. The last row may be partial. Use one block per tensor slice or chart level. Keep impossible values as a separate mask in your model and supply a finite sentinel, explicit tint and truthful hover text. Use `cell(block,index)` for home position and dimensions.
* **Encoding.** In custom mode use six-digit hex for colours. `negative` gives a second hue, `max` fixes the brightness scale across iterations and `tint(i,v)` overrides hue. Custom brightness uses absolute magnitude. `gap` is the fractional gutter. Supply `thickness` for slabs, signed `height(i,v)` for bars rising from the plane, or `shape:'sphere'` for a dense bank of nodes. `caption(i,v)` overrides automatic numeric text when zoomed in. High `priority` wins label collisions. `order:'column'` changes the animation order of rectangular buffers.
* **Graphs.** `world.node({id,label,color,at,radius,value,detail})` adds a sphere. `world.tree(nodes)` also joins nodes with a `parent` ID using paths named `edge-<child ID>`. Supply `edge:{label,detail,strength,color}` on the child for an inspectable edge. Provide explicit positions from your layout algorithm. For a graph or lattice use `world.path({id,from,to,via?,color?,strength?,flow?,label?,detail?})`. Intermediate XYZ points define a spline. Use strength in [0,1] and put the actual weight in detail. Omit detail for plain wires. Set `flow:false` for static edges. Up to 2,048 pulses are visible simultaneously.
* **Updates.** Update only changed IDs, then call `refresh()` once. Reuse a `version` only if all visual data for that block is identical. It skips GPU uploads, while the detail callback can still change. Call `world.remove(id)` for obsolete paths before removing endpoints. Rebuild changing topology in a single transaction. Keep step IDs available across variants. `world.info(ref)`, `world.label(id)`, `world.ids()` (blocks), and `world.has(id)` are read helpers.
* **Camera.** `world.frame(view,instant?)` fits the projected bounding boxes of `ids`, or everything by default. `direction` points from target to camera, `padding` is a span multiplier. Supply a separate `focus` array to light more or fewer objects. Optional `layout:{id:[x,y,z]}` moves existing blocks to absolute exploded positions during the flight. Paths follow and straighten until the blocks return home. Omit layout on a later step to return them. Use `world.zoom(factor)`, `world.frameInputs(ref)`, or `world.light(ref?)` for custom UI. Use app.select to open the inspector. Let the shell own world event handlers and the render loop.

## 4. Write the study experience

Each chapter has a title and ordered steps. Give steps unique titles. Keep `body` short, use `[visible text](object-id)` for two-way links, single dollar delimiters for inline math and double for displays. Escape backslashes in TS strings. Use `source`, `takeaway`, optional `deeper` and searchable `terms`. The index searches titles, source, chapter, terms, prose, takeaway and deeper text. Questions link via exact step title. Supply a boolean `truth` for T/F, omit it for short answers. Use `attribution` for answer provenance.

* A step's `seconds` defaults to 45. Supply `sweep` in dataflow order to trace outputs and their inputs. For an EM iteration, parser transition or branching search use `onTime(fraction)` instead or alongside it. Compute the desired frame from the absolute fraction, including zero. It must support jumping backwards. Only rebuild when that frame changes. Use `sweep:[]` to disable automatic scanning.
* `extra(host)` mounts step-specific controls below prose. It is recreated whenever the lesson reopens. Keep model state outside the callback. `dock` persists below the viewport. Helpers return native elements. Use `el(tag,host,class?,text?)`, `button(host,text,run,class?)`, `choose(host,label,items,index,onIndex)`, `slider(host,label,value,min,max,step,onNumber,format?)` or `toggle(host,label,initial,onBoolean)`. Scope lecture CSS to a unique class. Theme includes optional `ink`, `display` (CSS font family) and `flow`.
* Hash uses one-based chapter and step plus optional object and zero-based cell. To persist a run, provide `state.encode()` returning a compact string and `state.restore(string)` that validates it, updates widgets, rebuilds and refreshes. Hash contents are shareable. Keep private data out.
* Mouse drag orbits, right drag pans, wheel zooms. Click a cell to pin, F frames, Escape returns. Space toggles play, arrows step and / searches. Inputs retain their native keys.

For examples see the pilot’s [numerics](../cs640/21-large-language-models/src/model.ts), [scene builder](../cs640/21-large-language-models/src/tower.ts) and [camera cues](../cs640/21-large-language-models/src/views.ts). Keep the computation pure so you can assert every address and compare it to Python separately from browser review.
