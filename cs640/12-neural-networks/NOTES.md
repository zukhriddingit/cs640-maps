# Lecture 12 · Neural networks — map notes

## Architecture

**Sentence.** One small shallow network stands in the middle as a four-storey building, read from
the ground up: three lines, clipped, weighted and summed into a piecewise-linear roof. The wings
around it rebuild the same machine with other activations, with two inputs (a faceted surface), with
more units (any function), and with two networks stacked (a folded deep network).

**Why this shape.** The examinable object of the lecture is UDL Fig. 3.3: a 1-3-1 ReLU network seen
one intermediate quantity at a time. Slides 13–17 already show it as a vertical sequence of panels
(lines → clipped → weighted → summed), so a building with one storey per panel lets the student
follow the dependency upward. Every bar is a real value at one of 41 inputs x ∈ [0, 2]. The
network's diagram (slides 20–21) is drawn as a node graph up the building's left edge, so the
abstract drawing and the concrete numbers share one object. The dominant axis is height, the order
of the forward pass. The four wings each change one thing about the landmark, and the dashed teal
routes say which: "bend every unit" (activation bench), "more inputs" (two inputs and two outputs),
"more units" (universal approximation), "more layers" (going deep). The activation chooser is global:
choosing "none" flattens the building, the 2D surface, XOR and the deep towers at once. That makes
HW 7 problem 1 visible everywhere.

Zones (numbered pills in the overview, all clickable):

1. **Activation functions** (left): seven fences over z ∈ [−2, 2] on two plinths. The back row holds
   none, z², sigmoid and tanh; the front row holds ReLU, leaky ReLU and step. The one in use is
   underlined in teal.
2. **The shallow network** (centre, landmark): the plates are input x, storey 1 (pre-activations, three
   lanes), storey 2 (activations), storey 3 (ϕ·h) and the roof (y plus the activation-pattern strip).
   The node graph x → h₁ h₂ h₃ → y runs up the left edge.
3. **Inputs and outputs** (right front): a 1-4-2 network (two outputs sharing joints). There are
   three clipped-plane reliefs h₁ h₂ h₃ over [−.25, 1.25]² and the 25×25 output surface. A preset
   swaps the 3-unit surface (7 regions) for the trained 2-unit XOR network.
4. **Universal approximation** (right back): the construction fit (81 bars) over the dashed target,
   the GD-trained fit, the log error chart for D = 1..40 and the 20 GD runs against the construction
   line.
5. **Going deep** (left back): network 1 (three hidden fences and its 3-piece output y), network 2
   (3 pieces), the composed 9-piece output, the weight matrices Ω₀ β₀ Ω₁ (= Ψ) β₁ Ω₂ β₂ as cell grids,
   the P4.8 sawtooth chained K = 1–3 times (4, 16, 64 pieces) and the region-count bars for 286 and
   471 parameters (log scale).

## Chapters and tour

31 steps × 42 s ≈ **22 minutes** at 1× (play runs `onTime` drives: x sweep, D sweep, K, backprop
stage, GD runs).

| # | Chapter | Steps | Deck / reading |
|---|---|---|---|
| 1 | From a line to a network | One building, the whole lecture · A line is not enough · Ten parameters, one family | slides 1–4, 10; UDL §3.1, P3.1 |
| 2 | Activation functions | Why bend at all? · Sigmoid and tanh · ReLU · Variants, and the perceptron | slides 5–9; UDL ch. 3 notes, Fig. 3.13 |
| 3 | Inside the shallow network | Three lines · Clip at zero · Weight and sum · Piecewise linear, one joint per unit · Activation pattern · Follow one input up (forward checker) · Drawing the network · Many settings, one function | slides 13–21; UDL §§3.1–3.2, 3.5, P3.2–3.10 |
| 4 | More inputs, more outputs | Two outputs share joints · Two inputs: planes and creases · Counting regions · XOR: one line is not enough · The general shallow network (count checker) | slides 22–24; UDL §§3.3–3.5, Figs. 3.6–3.12, P3.11–3.18 |
| 5 | Universal approximation | One unit, one more piece · Any continuous function · What the theorem promises | slides 25–29; UDL §3.2, ch. 3–4 notes |
| 6 | Going deep | Feed one network into another · Folding the input · Two hidden layers · Matrices and hyperparameters · More regions per parameter · Why go deep, and the limits | UDL ch. 4 (all sections) |
| 7 | Training is not guaranteed | Exists is not found · Preview: the chain rule runs backwards (gradient checker) | slide 30; preview of lecture 13 |

The deck ends at slide 31 (training not guaranteed). Chapter 6 is reading-only (UDL ch. 4 is assigned
for this lecture); slide 30 is the cue for chapter 7.

## Instructor questions

Searched: every problem set, solution and practice exam under `materials/` for neural-network items.
Only HW 7 has questions for this lecture. HW 7 T/F 4–6 and problems 2–3 are about loss, gradient
descent and backpropagation in detail, so they belong to lecture 13. Practice 3 covers generative
models.

| Question | Answer | Step | Status |
|---|---|---|---|
| HW 7 T/F 1: values after the ReLU are pre-activations, before are activations | **False** (swapped) | Clip at zero | official (circled F on the solution) |
| HW 7 T/F 2: "parameters" such as the number of layers and units are chosen before learning | **False**: they are hyperparameters | Matrices and hyperparameters | official |
| HW 7 T/F 3: after folding, the second network must define a separate function per copy | **False**: one function, replicated (possibly flipped) | Folding the input | official |
| HW 7 problem 1: why must the activation be nonlinear? | "A linear activation function makes the whole neural network a linear function." | Why bend at all? | official answer quoted; worked detail added (affine composition; polynomials only give polynomials, slide 5) |

All four are in Check yourself, marked "Instructor's question (HW 7)". There are 30 further items
(T/F and short answer), marked "Written for this map … worked answer". Each links to its step.

## Reading coverage

Readings: Prince, *Understanding Deep Learning*, chapter 3 (shallow networks) and chapter 4 (deep
networks), read in full from `content/cs640/readings/12-neural-networks/`, and the film's
`READING_NOTES.md`. Depth: **exam** means it is in a step's body or takeaway; **deeper** means it is in
a "Go deeper" section, a hover card or a checker; **out** means it is not used.

| Item | Source | Depth | Where |
|---|---|---|---|
| Shallow network eq., 10 parameters, family of functions, inference vs training, least squares | §3.1, Eq. 3.1, Fig. 3.2 | exam | Ten parameters, one family |
| Fig. 3.3 coefficients, joints 0.5, 1, 11/7, 4 regions, masks 001/101/111/110, slopes | §3.1.1, P3.8 | exam | landmark; Activation pattern; hover cards |
| Slope 3 = slope 1 + slope 4 (only three free slopes) | §3.1.1 | exam | Activation pattern |
| Activation pattern; inactive region slope 0 | §3.1.1, P3.9 | exam / deeper | Activation pattern |
| Pre-activation vs activation, hidden unit = neuron, active/inactive | §3.5 | exam | Clip at zero; HW 7 T/F 1 |
| D units → ≤ D joints, ≤ D + 1 regions; capacity; when fewer | §3.2, P3.10 | exam | Piecewise linear, one joint per unit |
| Affine-called-linear; linear activation collapses network | ch. 3 notes, P3.1 | exam | A line is not enough; Why bend at all? |
| Universal approximation, chord construction, Fig. 3.5 | §3.2, Eq. 3.5–3.6 | exam | One unit, one more piece; Any continuous function |
| Cybenko 1989, Hornik 1991, compact set, finite width per accuracy, existence only | ch. 3 notes | exam | What the theorem promises |
| Lu et al. 2017 depth version (width Dᵢ + 4) | ch. 4 notes | deeper | What the theorem promises |
| Width efficiency (Lu et al., Vardi et al.) | ch. 4 notes | deeper (Lu only) | What the theorem promises |
| Two outputs share joints (Fig. 3.6) | §3.3.1 | exam | Two outputs share joints |
| Two inputs: clipped planes, convex polygons, piecewise planar (Figs. 3.7–3.8) | §3.3.2 | exam | Two inputs: planes and creases |
| Polytopes in higher dimensions; outputs share polytopes | §3.4 | deeper | Two inputs (go deeper) |
| Zaslavsky bound, 7 regions for 3 lines, 2^Dᵢ orthants, 10¹⁰⁷ with 51,001 params | §3.3.2, Figs. 3.9–3.10, ch. 3 notes, P3.18 | exam | Counting regions; count checker |
| Parameter count (Dᵢ + 1)D + (D + 1)D_o; 3-3-2 = 20; P3.16 2-4-3 = 27 | §3.4, P3.11, P3.16–3.17 | exam | The general shallow network; count checker |
| Terminology: layers, weights, biases, MLP, shallow/deep, feed-forward, fully connected | §3.5 | exam | The general shallow network |
| Network diagrams hide biases, names, activations (Figs. 3.4, 3.12) | §3.1.2 | exam | Drawing the network |
| Non-negative homogeneity, rescaling, permutation; no unique minimum | P3.5–3.7, P4.3 | exam / deeper | Many settings, one function ("Rescale unit 1" button) |
| Sigmoid, tanh ranges and saturation | slides 6–7, ch. 3 notes | exam | Sigmoid and tanh |
| ReLU, derivative, dying ReLU | Eq. 3.2, ch. 3 notes | exam | ReLU |
| Leaky (0.1), parametric, concatenated ReLU, softplus, GELU, SiLU, ELU, SELU, Swish, HardSwish | ch. 3 notes, Fig. 3.13 | deeper (leaky shown live) | Variants, and the perceptron |
| Step/other activations in the shallow network (P3.8 variants) | P3.8 | deeper (step and z² live) | Variants; activation chooser |
| McCulloch & Pitts, Rosenblatt, Minsky & Papert, backprop in the 1980s | ch. 3 notes | exam | Variants, and the perceptron; XOR |
| Fukushima, Jarrett, Nair & Hinton, Glorot (ReLU history) | ch. 3 notes | deeper | ReLU |
| Composing networks, 3 × 3 = 9 regions vs 7 (Fig. 4.1) | §4.1 | exam | Feed one network into another |
| Folding interpretation (Fig. 4.3) | §4.1 | exam | Folding the input; HW 7 T/F 3 |
| Fig. 4.2: 2D composition 7 → 13 regions | §4.1 | deeper | Feed one network (go deeper) |
| Substitution, Ψ = outer product (rank 1), deep network broader than composition | §4.2, Eq. 4.5–4.6 | exam | Two hidden layers |
| Clipping view: new joints (Fig. 4.5); nested equation is one function | §4.3, Eq. 4.7–4.10 | exam / deeper | Two hidden layers |
| Matrix notation h_{k+1} = a[β_k + Ω_k h_k]; shapes | §4.4, Eq. 4.15–4.16 | exam | Matrices and hyperparameters |
| Hyperparameters K, D_k; family of families | §4.3.1 | exam | Matrices and hyperparameters; HW 7 T/F 2 |
| Fig. 4.6 shapes, 43 parameters | §4.4, Fig. 4.6 | deeper | Matrices (go deeper) |
| P4.4 (439 parameters) | P4.4 | out (asserted in sim only) | — |
| Regions per parameter: (D + 1)^K vs D + 1; 3D + 1 + (K − 1)D(D + 1) | §4.5.2 | exam | More regions per parameter |
| P4.8 sawtooth (4, −12, 9, −6), 4^K pieces | P4.8 | exam | More regions per parameter (K slider) |
| P4.11: 286 parameters, 96 vs 60,466,176 | P4.11 | exam | More regions per parameter |
| Fig. 4.7: 471 params, 161,051 regions; 10,801 params > 10⁴⁰ | Fig. 4.7 | deeper | More regions (go deeper and bars) |
| Depth efficiency; Telgarsky; Eldan & Shamir | §4.5.3, ch. 4 notes | exam / deeper | Why go deep |
| Large structured inputs, training and generalization of deep nets | §§4.5.4–4.5.5 | exam | Why go deep |
| Deep can copy shallow (identity) | §4.5.1 | exam | Why go deep |
| Krizhevsky 2012 drivers (data, compute, ReLU, SGD) | ch. 4 notes | deeper | Why go deep |
| Montúfar et al. bound (Eq. 4.17), Arora, Serra region bounds | ch. 4 notes | out | too technical for the exam grain (memory: no minutiae) |
| P4.5–4.6 (depth 20 width 30; marginal cost of a layer/unit) | P4.5–4.6 | out | — |
| P3.4 redraw of Fig. 3.14, Fig. 4.8 trace exercise | P3.4, Fig. 4.8 | out | plots absent from the extract |
| Cohen, Safran & Shamir, Poggio, Liang & Srikant separations | ch. 4 notes | out | named only in notes |
| Dechter 1986 "deep learning"; Kurenkov/Sejnowski/Schmidhuber histories | ch. 3–4 notes | out | — |

## Departures and scope

- **XOR** is not in the deck, and the reading uses it only implicitly (Minsky & Papert in the history
  notes). It is included as the concrete case of "one linear threshold cannot classify everything",
  is labelled "UDL ch. 3 notes (history) · trained here", and its go-deeper text says the reading does
  not use XOR.
- **Backprop preview** (last step) is labelled "preview of lecture 13". Slide 30 says GD is the
  standard training method; this step shows where its gradient comes from on one example, as the
  assignment asked. No loss-function theory, softmax or cross-entropy (UDL ch. 5 / lecture 13).
- **GD vs construction** experiment (chapter 7) is our own numpy run, labelled "trained here".
- The deck's dashed target curve on slide 28 has no formula; ours is
  0.8 sin(3.3x + 1.4) + 0.15 sin(7.5x).
- The two-output (Fig. 3.6) and two-input (Fig. 3.8) networks use our own weights. Prince gives no
  values. They are chosen to show 4 shared joints and all 7 regions (centre 101, 010 absent, as in the
  reading's Fig. 3.8).

## Checks run

- `sim/build.py` (numpy) asserts the lecture equations it uses:
  - sigmoid and tanh in both forms, and tanh = 2σ(2z) − 1;
  - Fig. 3.3: joints, masks, slopes and intercepts, and slope 3 = slope 1 + slope 4;
  - the collapse with linear or no activation, and that z² gives a polynomial of fixed degree;
  - homogeneity;
  - backprop gradients equal finite differences (abs. 1e-6), and one step reduces |y − t|;
  - Zaslavsky 7/16/8, and more than 10¹⁰⁷ for 500 units on 100 inputs;
  - parameter counts 10, 18, 13, 20, 51,001, 43, 439, 286, 471 and 10,801;
  - 7 regions in the plane, with pattern 101 at the centre and 010 absent;
  - the XOR network classifies all four corners, and the best linear accuracy is 0.75;
  - the chord fit passes every knot, and the error shrinks with D;
  - 3, 3 and 9 composed regions, with Ψ of rank 1;
  - sawtooth 0-1-0-1-0, then 4/16/64 pieces;
  - P4.11: 96 vs 60,466,176, and Fig. 4.7a: 161,051.

  Some numbers are computed and printed but not asserted: XOR succeeded from 17 of 40 seeds, and
  20 of 20 GD runs ended worse than the construction. 27 for P3.16 is checked only in the browser
  checker.
- `sim/check.ts` (run from `maps/`: `node cs640/12-neural-networks/sim/check.ts`): the TypeScript
  forward pass, backprop, region table, 2D patterns, chord construction, composition, sawtooth and
  counts against `data/nn.json`. **2673 checks passed.**
- Browser (interact log `review/interact/log.txt`): the forward checker accepts the Fig. 3.3 values at
  x = 0.75 and rejects h₂ = −0.225. The gradient checker reports ∂L/∂θ₁₁ = 2.2067 (= 1.7654 × 1.25,
  the sim value). One gradient step moves y from −0.179 to 0.566 (sim: 0.566). The count checker
  gives 27 parameters and 11 regions for 2-4-3. XOR reaches 100%, falls to 75% with no activation
  (the best linear accuracy, as in the sim), and falls to 50% with ϕ₂ = −1.2. D = 1/5/20/40 give the
  sim's errors 1.520/0.2875/0.0203/0.0052. K = 2/3 give 16/64. The hash restores edited parameters.

## Engine requests

1. The unit label in the header is hard-coded ("Unit 4"). This map patches the DOM text after mount,
   as 04 does. A `unit` field in the spec would avoid that.
2. Replacing `world.paint` (the overlay pattern used by 04 and here) turns off the engine's own block
   labels and hover chip, so every map re-implements them. An `overlay(ctx, proj)` hook that runs after
   the engine labels would be simpler.
3. Block re-use needs a `version` read from the private `blocks` map (`world as unknown as …`). A
   public `world.version(id)` or a content hash inside `world.block` would remove the cast.
4. Thin plates seen from below (orbit under a storey) render a flat mid-grey underside. A lighter
   underside or ambient fill for `quantity: 'rest'` slabs would keep "big things white".
5. A `slider` with an empty label gives an unlabelled range input to assistive tech. Our dock puts
   the name in the select next to it. An `aria-label` parameter would fix this.

## Review passes

Tools: `node tools/shots.mjs 12-neural-networks` (31 steps, light and night, contact sheets in
`review/shots/`) and `review/tools/interact.mjs`. The second is my extension and writes 39
captures plus `log.txt` to `review/interact/`. It covers activation switching, parameter drags,
hover, orbit, the three checkers, XOR collapse and weight drag, the D, K and stage sliders, a
zone-pill click, the quiz, a hash restore, 1280 × 720 and night. `review/tools/sheet.mjs` tiles them.
I looked at every sheet, and at full size at every frame flagged below.

**Pass 1** (first full build). Found:
1. Overview: the "more layers" route ran straight through the landmark's upper storeys. The zone-3
   pill was cut at the right edge ("More inputs and out…"), and the frame's bottom third was empty.
2. Backprop step: the y/L chip ran off the left edge. At stage 4 the ∂L/∂ϕ and ∂L/∂θ chips of the
   three lanes overlapped, because the lanes differ only in depth and project a few pixels apart.
3. Activation "none": the landmark still drew three dashed joint lines, and the dock said
   "1 linear regions · joints 0.5, 1, 1.571". The 2D surface still drew creases and listed patterns.
4. XOR with "none" or edited weights: the data points were drawn at their target height (0 or 1),
   so they floated off the surface.
5. Backprop stage readout wrapped onto two lines ("∂L/∂ϕ, ∂L/∂h").
6. Sawtooth: the "2× composed" chip sat on the sawtooth's end, and the bars-plus-saw shot filled
   only a middle band. The text's "(bars , log scale)" rendered with a stray space.
7. The forward pass, the XOR collapse to 75%, the D errors, the K counts and the gradient values
   all agreed with the sim (see "Checks run"). No browser errors.

Fixed:
1. The overview camera is higher ([0, .82, 1]). The "more layers" route now arcs behind the
   building, through z = −50. The zone-3 pill is shorter ("Inputs and outputs") and moved inward.
2. Backprop values are drawn as stacks of three chips, 24 px apart, to the right of the building
   where the frame is empty. ∂L/∂y has its own chip under y. Forced chips are clamped inside the
   canvas.
3. Joint lines and creases are drawn only for ReLU and leaky ReLU. The dock says "no activation:
   one straight line, no joints" or "one flat plane, no creases". Step, square and sigmoid each get
   their own sentence.
4. XOR points sit on the network's own surface.
5. Short stage names are used.
6. The chip is centred above the sawtooth and reads "one sawtooth · 4 pieces" or "K sawtooths
   chained · N pieces". The text was rephrased.

**Pass 2** (full light and night shots plus all interaction captures). Found:
1. Night, matrices: the Ω/β cell values were drawn light-on-light with a dark halo, and "−0.333"
   overflowed its cell.
2. Sawtooth shot: the new low camera (padding .94) cut the sawtooth on the left and the 161,051
   bar on the right.
3. Overview at padding .96: the "Activation functions" pill touched the left edge.
4. Orbiting under a storey shows the plates' mid-grey undersides as large grey slabs (engine
   material; see engine request 4).
5. Backprop chips now read cleanly at every stage. The XOR, plane, UA, GD and deep shots are fine
   in both themes.

Fixed:
1. Cell values are always dark ink (the cells are light in both themes) and written ±.33.
2. The saw view is [0, .6, 1] with padding 1.12.
3. The overview padding is back to 1.0.
4. The orbit capture is now a shallower drag. The underside itself is left as an engine request.

**Final run** (after the pass 2 fixes, and after moving the zone-1 pill and its route label inward,
which at 1280 × 720 had touched the left edge and the zone-2 pill): build passes, `sim/check.ts`
reports 2673 checks passed, the shots cover all 31 steps in light and night, `errors.txt` says "no
errors", and the interact log has no browser errors. The overview (1280 and 1440), sawtooth, night
matrices and backprop stage 4 were checked again at full size. The pill-click capture (11a) clicks a
fixed screen point; after the overview camera change it misses the pill. Pill clicks were seen
working in pass 1, when that capture landed on "Two outputs share joints".

**Pass 3 (orchestrator review).**

1. Bar hover is now verified.
   - `src/overlay.ts` exposes a test hook, `window.__nn12.bar(id, i)` and `.zone(id)`. It projects a
     fence bar's mid-height, or a zone pill's centre, to client pixels.
   - `interact.mjs` hovers at those exact points and logs the `.inspect` card text. All three cards
     show the right unit, value and formula:
     - roof y[x = 0.75]: "−0.23 + (−0.130) + (0.000) + (0.380) = 0.020", 3 inputs outlined;
     - h₃[0.75]: "ReLU(0.575) = 0.575 … active";
     - θ₂₀ + θ₂₁x [0.75]: "−0.9 + 0.9 × 0.75 = −0.225".
   - Captures are 04a, 04b and 04d. The first try at storey-3 bars picked the roof's pattern strip,
     which sits in front from that camera, so h₃ is used instead. No fix was needed in the map.
   - The pill click now uses `.zone('zone-ua')` and lands on "One unit, one more piece".
2. The overview now has one dominant landmark.
   - The building is laid out in its own units and scaled by LS = 1.55 about the origin (blocks,
     fences, path vias). The overlay's landmark offsets scale with it.
   - The four wings are scaled by WS = 0.78 about their zone origins (blocks, fences, grids) and
     moved slightly outward.
   - Every dashed teal route now starts at the building ("bend every unit", "more inputs",
     "more units", "more layers"). The two back routes start beside the building, so they no longer
     cross its faces.
   - The overview draws the four storey names (italic teal) beside the building.
   - Result: the building is the tallest and largest object, centred, about 40% of the stage width and
     70% of its height. Checked in light, night and at 1280.
   - Wing close-ups were re-checked on all sheets. Labels still sit on their objects.
   - Full shots: 31 steps, light and night, `errors.txt` "no errors". `sim/check.ts`: 2673 checks
     passed.

## Unsure

- **XOR and backprop are beyond the deck.** XOR is ours, and the reading only names Minsky & Papert.
  Backprop is lecture 13 material. Both are labelled. Cut them if the scope must be the deck alone.
- **"Linear" vs "affine".** We follow Prince and the deck and call ϕ₀ + Σϕz "linear". The go deeper
  under "A line is not enough" notes the distinction.
- **Slide 28's target curve and the Fig. 3.6/3.8 weights are our own.** The reading gives no values.
  The region structure for 3.8 (centre 101, 010 absent, 7 regions) matches the text.
- **The UA error is a maximum over sample points**, not a true supremum. For small D it is not
  monotone (1.52 at D = 1, 0.36 at D = 2, 0.47 at D = 3), because the chord construction is not
  optimal. The chart shows this as it is.
- **GD runs** are one setting (lr 0.02, 20,000 steps, full batch). "20 of 20 worse" depends on it and is
  presented as an experiment, not a theorem.
- **Seen only in headless swiftshader**, at 1440 × 900 and 1280 × 720. No real-GPU or touch check.
