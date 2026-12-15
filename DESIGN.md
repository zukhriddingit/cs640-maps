# Visual direction for the CS640 maps

The owner looked at the pilot and said the colours and the whole theme are not good. He is right.
This file replaces the look. It does not change content, interaction or the engine's API.

## What is wrong with the pilot's look

- Navy panels on a navy sky with dim navy cells: the data, which is the whole point, is the
  lowest-contrast thing on screen.
- Five pastel hues (teal, violet, blue, orange, pink) at equal weight, used for *kinds of block*.
  Colour is spent on decoration, so none is left to carry the values. It reads as a generic
  "AI dashboard" template.
- Glowing lines and a blurry textured backdrop add haze, not depth.
- A Georgia headline dropped onto system-sans UI with no typographic system behind it.

## The direction: a paper model on a drafting table

Think of an architect's study model photographed on a pale table, annotated like a good technical
atlas: matte physical blocks, crisp ink, fine hairlines, and colour reserved for the numbers.
Light by default. Calm, exact, a little beautiful. Nothing glows.

### Ground and ink

| Token | Light (default) | Night |
|---|---|---|
| ground (scene background, flat) | `#F3EFE6` | `#131518` |
| panel | `#FBF9F4` | `#1A1D21` |
| ink (text, edges, labels) | `#1C1B19` | `#ECE8DF` |
| ink-2 (secondary text) | `#6B675F` | `#9A968D` |
| hairline | ink at 14% | ink at 16% |
| block rest face (a cell with no value to show) | `#FFFFFF` | `#262A30` |
| focus (selection, picked cell's inputs, hot word) | `#FFB800` | `#FFC53D` |

The scene has a floor: a flat plane in the ground colour with a fine drafting grid (ink at 6%),
and every block casts a soft contact shadow on it. That shadow, not a glow, is what gives depth.
No bloom, no fog, no gradient backdrops, no particle sparkle. Backdrop is the flat ground colour.

### Colour belongs to the data

Structure is neutral; values are coloured. One colormap per kind of quantity, the same in all six
maps, interpolated in OKLab so equal steps look equal, shown as a small scale in the legend with
its real min and max:

- **Signed values** (weights, activations, logits, scores): cobalt `#1F4FD8` ← paper `#F1EEE7` →
  vermilion `#E2452B`. Negative is blue, positive is red, zero is paper.
- **Shares of a whole** (probabilities, attention, alignment, counts): ink density. Paper
  `#F1EEE7` → `#1C1B19`. A confident attention weight is a black square; a spread-out one is grey.
  In night mode the ramp runs `#262A30` → `#ECE8DF`.
- **Error** (loss, a wrong prediction, a pruned or failed branch): vermilion, and only that.
- **Focus**: highlighter yellow `#FFB800`, and only for "this is what you are looking at now" —
  the picked cell gets a 2 px ink outline, its inputs a yellow outline, the hot word a yellow
  underline. Never use yellow as a data colour.

A near-zero cell must still be visible as a block: keep a hairline edge and the contact shadow.
Never rely on hue alone; value also changes lightness in both ramps.

### One family hue per map

Each map has one hue of its own, used only for its mark in the header, its card on the atlas,
its flow dots and edges, and the progress rail. Never for values.

18 moss `#4F7A3A` · 19 ochre `#B07A1E` · 20 cobalt-slate `#3C5A99` · 21 deep teal `#0F6E6E` ·
22 plum `#7A3E6E` · 23 rust `#9A4A2C`

A map's identity comes from its architecture and this one hue, not from a palette of its own.

### Material and camera

Matte blocks (`MeshStandardMaterial`, roughness near 1, no metalness), one soft key light from
upper left plus a hemisphere fill, so top faces are lightest and sides fall off naturally. Small
even gaps between cells. A narrow field of view (20–25°) so the structure reads like an
axonometric model rather than a fly-through. Edges and connectors are thin ink lines, 1–1.5 px.
Flows are small ink dots (family hue) travelling along those lines with eased motion. When a step
focuses on one part, the rest of the structure stays in place at about 25% opacity, desaturated.

### Type

Local system fonts only; there is no network.

- Prose and headlines: `Charter, "Iowan Old Style", "Palatino Linotype", Georgia, serif`.
  Body 17 px / 1.55, measure 60–68 characters. Step headline 32–36 px, weight 600, tight leading.
- Interface: `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`, 13 px, weight 500.
- Every number, token, tensor name and in-scene label: `ui-monospace, "SF Mono", Menlo, monospace`
  with tabular figures. In-scene labels are 12–13 px ink on a small paper chip with a hairline
  border and a thin leader line to the thing they name.
- Small caps-style eyebrows ("EXAM TAKEAWAY") in the interface font, 11 px, letter-spaced, ink-2.

### Interface

Flat and quiet. Panels are paper with one hairline between them and the scene. Corner radius 4 px.
No drop shadows except the hover card. Buttons are text with a hairline border; the one primary
action per screen ("Next step") is solid ink with paper text. The exam takeaway is a block with a
3 px family-hue rule on its left, not a tinted card. Charts in the panel (bars for next-token
probabilities, loss curves) use the same ramps and ink as the scene.

A light/night toggle in the header, stored in `localStorage`, default light. Both modes must pass
4.5:1 contrast for all text and 3:1 for cell values against the ground.

## How to judge it

Squint at a screenshot of any step. The first thing you should see is the data pattern in the
focused block; second, the headline; third, where that block sits in the whole. If the first
thing you see is the interface, a glow, or a wash of mid-tone colour, it is not there yet.
Compare against the pilot's old captures side by side: the same cell values should be far easier
to read off.

## Addendum after reviewing the first five maps (orchestrator, 14 Dec)

All five came back with the same two faults. Both are corrected here; where this addendum and the
text above disagree, the addendum wins.

### 1. The overview must be an architecture, not a table of tiles

At the opening view, four of the maps read as a scatter or wall of small slabs joined by crossing
lines. Nothing says what comes first, what is built from what, or where the important object is.
The reference site works because the model has a silhouette you remember. Each map needs one.

- **One organising idea you can say in a sentence** ("the sentence is the ground and each analysis
  is a storey above it"; "two languages face each other across a channel"), and the composition
  *is* that sentence. A student should be able to sketch the overview from memory after one visit.
- **One dominant axis of flow** (time, pipeline order, or bottom-to-top abstraction), visible
  without reading a label. Use the third dimension for it: real height, real storeys, real spans.
- **Three to six named zones**, clearly separated by generous empty floor, each with one large
  zone label. Inside a zone, detail can be dense; between zones, there is air.
- **The examinable object is the landmark**: the bottleneck vector, the CKY pyramid, the reward
  model, the proposer–engine loop. It is the biggest or most central thing in the scene.
- **Connectors are few and routed**: orthogonal or gently arched paths in the family hue that
  never cross over data, bundled where they run together. If a view needs twenty crossing lines to
  explain itself, the layout is wrong.
- The opening camera frames the whole so it fills 60–80% of the frame, and the tour's route
  through the zones is in the lecture's order.

### 2. Ink is for fine grids only; big things are white

The "shares of a whole → ink density" ramp was written for dense grids of small cells (an
attention matrix, a chart, a translation table). Applied to a handful of large blocks it produces
heavy black and mid-grey boxes that dominate the frame and say nothing. So:

- **A block larger than about 24 px on screen is never filled solid black or mid grey.** Large
  objects (a token, a sentence card, a model stage, a state, an option) are white matte blocks with
  a hairline edge and an ink label. They are *things*, not values.
- **A value attached to a large thing is shown by geometry**, not by filling the thing: a bar
  whose height or length is the value, in the family hue, with the number beside it in mono; or a
  thin fill gauge along one edge. Comparisons sit side by side on a common baseline so the
  difference is visible.
- **The ink and blue–red ramps are for grids of at least a few dozen small cells**, where the
  pattern across cells is the point. There, white means zero and black means one, and most cells
  should be near white so the structure stands out.
- Vermilion marks an error or failure on a specific item (an outline, a small flag, a struck
  path). It is never a large solid mass.
- The overall tone of any screenshot should be light: paper, white blocks, fine ink lines, a
  little family hue, small areas of saturated data. If a frame looks mostly grey or black, it is
  wrong.
