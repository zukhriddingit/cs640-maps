# 14 · Convolutional neural networks: map notes

**Architecture sentence.** The student's own drawing is the ground. A real trained CNN stands on it
as a stepped tower: each storey is one layer's stack of feature maps, its footprint shrinking
(resolution) while the stack grows taller (channels), up to ten class scores at the top. Any unit
near the top therefore casts a widening cone back down onto the pixels it sees.

**Why this architecture.** The lecture's single picture is "spatial size goes down, channels go
up, a dense head decides" (hw08 problem 3). A tower makes that the shape of the landmark. It is
also what the exam asks students to compute: output sizes are the footprints, parameter counts sit
on the weight shelves beside each storey, and receptive fields are the cones. Every cell holds a
real activation of a network trained in `sim/train.py`, and it is recomputed live in TypeScript
(`src/model.ts`) whenever the student draws, shifts the input or edits a filter.

## Layout

| Place | What stands there | Steps |
|---|---|---|
| Centre: the tower | input 16×16×1 → conv 1 16×16×4 → pool 1 8×8×4 → conv 2 8×8×8 → pool 2 4×4×8 → dense 128×10 → 10 scores. Conv-1 filters and biases sit on a shelf at +x, conv-2 filters at +x higher up, and the top-6 test patches of each conv-2 channel on a gallery at −x. | chapters 1, 2, 4, 6, 7, 8 |
| 1 · Why not dense? (back left) | weight ledger (log scale), accuracy with and without a pixel shuffle, small-data bars (ours + MNIST-1D from the book), the permuted digit | Too many weights, Shuffle the pixels, A restriction that helps |
| 2 · Shift test (left) | the unshifted reference digit, change bars per storey (invariance), after-undoing bars (equivariance) | ch. 2, Partial invariance |
| 3 · 1D workshop (front left) | slide 20's twelve-sample signal, the sliding kernel, outputs, the same layer as a dense matrix; the receptive-field ladder of UDL Fig. 10.6 with real activations | ch. 3, ch. 5 |
| 4 · The tower | (see above); the 2D "lens" with any K, S, P, D at the front right of the base | ch. 6, ch. 8 |
| 5 · Down and up (front right) | a real 4×4 patch of conv 1 → subsample / max / mean → duplicate / max-unpool / bilinear | ch. 7 |
| 6 · Real networks (back right) | your digit under slide 32's augmentations, each read by the tower; AlexNet and VGG-19 drawn to one scale from the book's figures; parameter bars | ch. 9 |

Tour: 9 chapters, 37 steps. At the engine's default 45 s per step that is about 28 minutes.

Reference network (sim/train.py, torch, 2 threads, about a minute): procedural digits 0–9 rendered
from stroke templates at 16×16 (6,000 train, seed 1; 2,000 test, seed 2). CNN with 1,626 parameters:
test 99.85%. Dense 256→64→10 with 17,098 parameters: 99.70%. With a fixed pixel shuffle the CNN
falls to 89.25% and the dense net stays at 99.80%. With 300 training digits: CNN 97.85%, dense 85.55%.
`sim/check.ts` reruns the TypeScript forward pass against the torch trace and checks every formula
and worked number in the map: "1369 checks passed; worst |TS − torch| = 4.40e-5; examples 30/30".
`sim/check_study.ts` checks that step titles are unique, that every quiz item and zone points at a
real step, and that every hot link and view id names a real block.

## Instructor questions

There is no published solution for hw08. Every answer below is a worked answer, marked as such in
the map. practice3 and the sample midterm contain no CNN items.

| Question | Answer (short) | Step | Key |
|---|---|---|---|
| hw08 T/F 4: conv layer is a special case of FC with most weights zero and the rest shared | True | A dense layer with rules | worked |
| hw08 T/F 5: "valid" convolution pads with zeros to keep the size | False: valid pads nothing, output shrinks | What happens at the edges | worked |
| hw08 T/F 6: up/downsampling change the channel count | False: they change resolution; 1×1 conv changes channels | Three ways up | worked |
| hw08 P2a: three properties of images that make FC unsuitable | high-dimensional; nearby pixels related; meaning stable under shifts | Too many weights | worked |
| hw08 P2b: how conv layers address them | local patches + shared weights: few parameters, locality, learn once anywhere | Learn once, recognise anywhere | worked |
| hw08 P3a: spatial size and channels through a CNN | size ↓ (halved), channels ↑ (doubled) | Smaller and deeper | worked |
| hw08 P3b: role of the final layers | FC layers integrate across the whole input and produce the output (softmax) | The head decides | worked |
| hw08 T/F 1 (RNN lecture, names CNNs): fixed-size in/out and fixed steps | True; matches slide 17's "variable size: no, rescale" | Local and shared | worked |

On top of these there are 26 new items (T/F with one clause flipped, and short answers), one or
more per reading section: invariance vs equivariance, cross-correlation, dilation, stride, output
length, dense vs conv counts, channels, UDL problems 10.8, 10.9, 10.11 and 10.14, receptive field vs
channels, MNIST-1D inductive bias, partial invariance, pooling per channel, 1×1 conv, max unpooling,
AlexNet parameter location, VGG and depth, augmentation, YOLO, encoder–decoder.

## Reading coverage

The one assigned reading is UDL chapter 10 (Prince). Its extract is the real text, so nothing was
filled in from memory. Item numbers follow `videos/cs640/14-…-v2/READING_NOTES.md`.

| Reading item | Source | Depth | Where in the map |
|---|---|---|---|
| CNN = mainly conv layers; classification, detection, segmentation | ch. 10 intro, slides 1–5 | exam grain | A tower that reads digits |
| 150,528² > 22 billion weights; cost in data, memory, compute | intro | exam grain | Too many weights (ledger) |
| Dense layer indifferent to a fixed pixel permutation | intro | exam grain + our experiment | Shuffle the pixels |
| Meaning stable under translation; re-learning at every position | intro | exam grain | Learn a pattern once |
| Invariance f[t[x]] = f[x], Eq. 10.1 | §10.1 | exam grain, live | The same answer after a shift |
| Equivariance/covariance f[t[x]] = t[f[x]], Eq. 10.2 | §10.1 | exam grain, live (residual 0 on the interior) | The output moves with the input |
| 1D convolution Eq. 10.3, kernel, weighted sum | §10.2.1 | exam grain, live | A kernel of three |
| Cross-correlation vs convolution (no flip) | §10.2.1 footnote | go deeper + T/F | A kernel of three |
| Zero / circular / reflection padding; valid convolution | §10.2.2, Fig. 10.2c–d | exam grain, live | What happens at the edges |
| Stride, kernel size, dilation (atrous); output-length formula | §10.2.3, Fig. 10.3, problems 10.2–10.4 | exam grain, live + check | Stride, size and dilation |
| Conv as a dense matrix with most weights zero, tied (Eqs. 10.4–10.5, Fig. 10.4) | §10.2.4 | exam grain, live matrix | A dense layer with rules |
| Channels / feature maps; information loss motivates several kernels | §10.2.5, Fig. 10.5 | exam grain | One input, four channels; Four channels in, one out |
| Ω ∈ ℝ^{Ci×Co×K}, β ∈ ℝ^{Co}; problems 10.8, 10.14 | §10.2.5, §10.3 | exam grain + calculator | Count the parameters |
| Receptive field; growth with depth and stride; Fig. 10.6; problems 10.9–10.11 | §10.2.6 | exam grain, ladder + calculator | How far one unit sees; Influence compounds |
| Channels do not widen the field | slides 25, 29 | exam grain | Channels do not widen the view |
| ⊗ support argument; only support survives with ReLUs | slide 27, §10.2.6 | go deeper | Influence compounds |
| MNIST-1D: 2,050 vs 59,065 params, about 17% vs 40% test error, inductive bias, regularizer view | §10.2.7, Figs. 10.7–10.8 | exam grain (+ our 300-digit replication) | A restriction that helps |
| 2D convolution Eq. 10.6, Fig. 10.9 | §10.3 | exam grain, live window + check | Slide a 3×3 window |
| RGB 3×3×3 = 27 products; Ci·Co·K² + Co | §10.3, Fig. 10.10 | exam grain | Colour images and stacks |
| Subsample, max pool, mean pool; per channel; partial invariance | §10.4.1, Fig. 10.11 | exam grain, live bench | Max pooling; Three ways down; Partial invariance |
| Duplicate, max unpooling, bilinear; transposed convolution | §10.4.2, Figs. 10.12–10.13 | exam grain (transposed in prose) | Three ways up |
| 1×1 convolution changes channels | §10.4.3, Fig. 10.14 | exam grain | A 1×1 convolution |
| Spatial ↓ channels ↑; FC head integrates; decoder for image outputs; depth → residual motivation | §10.6 | exam grain | Smaller and deeper; The head decides; VGG |
| ImageNet, top-5 error, about 25% in 2011 | §10.5.1 | go deeper | AlexNet |
| AlexNet: 5 conv + 3 FC, ReLU, about 60 M params, dropout, weight decay, 16.4% / 38.1% | §10.5.1, Fig. 10.16 | exam grain + computed layer table | AlexNet |
| Augmentation ×2,048; test-time crops and mirrors | §10.5.1, slide 32 | exam grain, live on your digit | Augment the data |
| VGG: 19 layers, 144 M, 6.8%, depth matters | §10.5.1, Fig. 10.17 | exam grain, drawn to scale | VGG: deeper is better, until it is not |
| YOLO: 448², 24 conv, 7×7 grid, boxes + confidence, suppression, pretrain then fine-tune | §10.5.2, Fig. 10.18 | exam grain; grid drawn over your digit (illustration) | Detect and segment |
| Segmentation encoder–decoder (Noh), 224²×21, greedy regions | §10.5.3, Figs. 10.19–10.20 | exam grain (prose + up-sampling bench) | Detect and segment |
| Max-blur-pooling (Zhang) | Notes | go deeper | Partial invariance |
| PixelShuffle, checkerboard artefacts | Notes | go deeper | Three ways up |
| Network-in-network; 1×1 to match branches | Notes, §10.4.3 | go deeper | A 1×1 convolution |
| LeNet (1998): 28² digits, sigmoid, average pooling | Notes | prose | AlexNet; Three ways down |
| GoogLeNet / inception; normalization | Notes | go deeper | VGG step |
| Visualisation: Erhan, Zeiler & Fergus, Mahendran & Vedaldi, network dissection (Bau) | Notes | go deeper + our top-patch gallery | Edges, then strokes, then digits |
| R-CNN family vs one-pass YOLO | Notes | go deeper | Detect and segment |
| Fig. 10.15 ImageNet difficulty examples (rigidity, clutter …) | §10.5.1 | left out: needs photographs | — |
| He/Xavier init for conv (problem 19), ConvolutionOrthogonal | Notes | left out: training detail, not lecture grain | — |
| Dropout variants (spatial dropout, cutout), stochastic pooling | Notes | left out: minutiae | — |
| Depthwise, grouped, separable, partial, gated, squeeze-and-excitation, deformable conv | Notes | left out except AlexNet's groups (go deeper count) | — |
| Group CNNs, harmonic networks, polar transformers (other symmetries) | Notes | left out: beyond lecture grain | — |
| U-Net, feature pyramids, surveys | Notes | left out (U-Net belongs with lecture on residual/encoder nets) | — |
| 1D/3D applications (audio, ECG, video, volumes) | §10.3, Notes | left out: list only | — |
| UDL problems 10.5–10.7, 10.13, 10.15–10.18 (matrix forms, AlexNet receptive field) | problems | left out; the matrix view and AlexNet table cover the idea | — |

## Engine requests

- `mount` hardcodes "Unit 4" in the header brand. This map overwrites it with "Unit 3" after mount.
- `World.colorize`, `paint`, `labels`, `blocks` are reached through a cast ("Bridge", as 04 and 06
  do) to tint the chosen cells, draw the sliding window, receptive cones, zone pills, the route
  and the YOLO grid. A supported per-map overlay hook would remove the casts.
- The header legend lists one scale per block kind and truncates long block labels. This map
  filters it to one signed and one share scale via `world.onScale`. An engine option for this would help.
- Camera flights between far zones take longer than the shot tool's 1.9 s settle time.
  `sim/shots.mjs` waits 3.4 s.

## Review passes

**Pass 0** (stock `tools/shots.mjs`, light, 37 steps): I looked at all 5 sheets. Steps 17, 28 and 34
were empty frames. That was a timing artefact: the camera was still flying between distant zones
after 1.9 s. Fix: `sim/shots.mjs` waits 3.4 s.

**Pass 1** (`sim/shots.mjs`, light, 37 steps + 8 interaction captures; I looked at every sheet and the extras):
- The overview route ran up to the "The tower" pill at the top of the tower and crossed the whole
  landmark. Fixed: the route passes through the tower's base, and a short dotted stem joins it to the pill.
- Storey chips were hidden behind zone pills. Fixed: pills are drawn first, and chips skip occupied space.
- The header legend showed three scales with truncated block names ("conv 1 · ch…", "Weights · l…").
  Fixed: it is filtered to one share scale and one signed "Value" scale.
- The receptive-field ladder was white boards with tinted cells, the "blank boards" fault. Fixed:
  each rung now carries real activations computed from slide 20's samples (bar height). The receptive
  field is moss on top of those, and the per-cell captions, which were 4-decimal clutter, are turned off.
- "Detect and segment" claimed a 7×7 grid over the drawing, but none was drawn. Fixed: there is
  now a grid, the cell holding the ink's box centre, a box, and a chip saying it is an illustration.
- "Count the parameters" framed three shelves spread over the tower's whole height, leaving most of
  the frame empty. Fixed: it now frames conv 1 and conv 2 with their shelves. "A 1×1 convolution" and
  "The head decides" were reframed onto the relevant storeys.
- On "Stride, size and dilation" the tall output bars hid the kernel. Fixed: output bars are lower.
- After "Partial invariance" the tour kept the 1-px shift on every later step. Fixed: steps
  without the shift kit reset the shift.
- "Colour images and stacks" was a grazing view of the fanned conv-2 maps. Fixed: steeper view.
- Checked and fine: the sliding window plays (yellow window, dashed padding outline, the output cell and
  its value chip, the products table). Drawing on the pad updates every storey and the prediction (a drawn
  curve changes the reading from 7 to 3). The vertical-edge preset rewrites filter 1 and its map. The receptive cone
  of pool 2 drops a 10×10 square onto the input. The 1D length check works. Quiz and index render.
  errors.txt: no errors.

**Pass 2** (`sim/shots.mjs`, light and night, 37 steps each, plus extras; I looked at all 10 sheets):
- All pass-1 fixes show up: the route runs through the base, the legend is clean, the ladder carries
  bars, the YOLO grid and box are drawn, the shift resets after "Partial invariance", and "Colour
  images and stacks" is readable from above.
- **Correctness fault found:** on "Influence compounds" the ladder's H4 unit 3 covered 10 of the 11
  inputs, while the text (and UDL Fig. 10.6d) says it covers the whole input. The stride-2 layer had
  its centres on inputs 1, 3, 5, … where the book's are on 2, 4, …. Fixed: H3 now has 5 units centred
  on inputs 2, 4, …, 10, so H4's third unit sees all 11. `sim/check_study.ts` now asserts the fields
  3 / 5 / 7 / 11.
- AlexNet and VGG framed the far parameter bars too and left most of the frame empty. Fixed: they now
  frame the architecture boxes. The bars stay visible at the edge and are linked from the text.
- Night mode: every step is legible, the drawing pad inverts, and chips and pills switch to the dark panel.
- errors.txt: no errors.

**Pass 3** (final, light and night, after the pass-2 fixes): I looked at the light sheets for steps 19–37
and at the index extra. The ladder now lights all 11 inputs for H4's third unit, and AlexNet and VGG fill
the frame. Left as is: the 224×224 input slab of AlexNet and VGG is drawn to scale, and from the
frontal camera its shaded side face reads light grey. The kernel on "Stride, size and dilation" still
touches the tallest output bar. errors.txt: no errors.

## Unsure

- Our digits are procedurally generated, not MNIST: the accuracies are ours, measured on our test
  set, and the map says so. The MNIST-1D numbers (2,050 / 59,065, about 17% / 40%) are the book's.
- AlexNet parameter totals: shapes come from UDL Fig. 10.16 as extracted. The extraction omits some
  plate labels (pool sizes), so the computed totals 62,378,344 (no groups) and 60,965,224 (with the
  original two-GPU groups) are ours. Both match "about 60 million".
- VGG-19 total 143,667,240 is computed from the standard configuration; the book says 144 M.
- The YOLO grid in "Detect and segment" is an illustration: a box drawn around the ink and the
  grid cell holding its centre, not a trained detector. The map labels it so.
- The receptive-field ladder uses fixed illustrative kernels (average, ±difference, smoothing) on
  slide 20's samples so the bars carry real computed values. They are not trained weights.
