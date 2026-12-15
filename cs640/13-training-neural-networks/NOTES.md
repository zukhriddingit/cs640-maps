# 13 · Training neural networks — map notes

## Architecture (one sentence)

Every point of a loss landscape is one model of the data in front of it: the front row holds the
data and the losses measured on it, the back row holds the landscapes those losses make, and
training is the walk across them.

Why this shape: the lecture's three parts (what learning is, where the loss comes from, gradient
descent) and the two readings (UDL Ch. 5 losses, Ch. 6 fitting) all meet in one object, the loss
surface over the parameters. So the landmark is a real loss surface (UDL's Gabor model, 28 points,
computed on a 150×125 grid and drawn as a contoured white terrain model), with optimiser paths
running across it and the small computational graph that produces its height standing in front.
A second, smaller convex bowl (linear regression, the slides' own example) sits beside it, so
"convex vs non-convex" is a glance from one to the other. The data boards in front are linked to
the surfaces behind them: moving the pin on the bowl swings the line on the board; the lead walker
on the terrain draws its Gabor curve on the board in front.

Zones (numbered pills, ochre dashed route in lecture order):

1. **What is learning?** — data board (12 train + 12 test points, current line, residuals, true
   mean), train/test/population bars and the slide-8 four-term decomposition (white bars with a
   vermilion top band, exact values from the simulated population).
2. **Loss from likelihood** — Gaussian bells standing on the zone-1 board with ochre likelihood
   stalks (homo/heteroscedastic), the row of 12 likelihood bars, the float64 underflow ruler,
   a Bernoulli board (UDL problem 6.4's 20 points, sigmoid, per-point stalks, BCE), and softmax
   score/probability bars.
3. **Descent on a bowl** — J(θ) over (θ0, θ1) as a contoured terrain; GD, SGD, momentum,
   Nesterov, RMSProp, Adam, normalised gradient and golden-section line search all run live;
   gradient arrow; click to set the start; divergence above α = 2/λmax = 1.18.
4. **A rugged landscape** (landmark) — Gabor loss L[φ], 18 minima rings and 37 saddles from the
   sim, optimiser race, 256 SGD walkers, LR schedule, the φ → z → f → ℓ → L chain with forward
   values and backward derivatives for any of the 28 points (lecture 12 recap), Gabor data board.
5. **Did it learn?** — a 2→16→16→1 ReLU net trains in the browser on a noisy two-moons set
   (40 train, 400 validation), 34×34 signed logit grid, train/validation BCE curves on a board,
   hidden units / weight decay / optimiser / α / batch controls; behind it the per-layer gradient
   bars for an 11-layer sigmoid vs ReLU net (log scale) and Adam's first step per layer.

Files: `src/model.ts` (all maths, mirrored in `sim/core.py`), `src/scene.ts` (layout, engine
blocks, custom objects), `src/layer.ts` (terrain shader, Line2 trails, instanced dots, picking),
`src/overlay.ts` (labels, ticks, zone pills, locator), `src/study.ts` (45 steps),
`src/quiz.ts` (40 questions), `src/main.ts` (state, dock, panel widgets, hash state),
`sim/build.py` → `data/*.json` + `sim/checks.txt`, `sim/check.ts` (TS vs Python).

## Verification of numbers

- `.venv/bin/python sim/build.py`: 32 checks pass (`sim/checks.txt`): slide-8 terms sum, slide-30
  gradient vs finite differences and vs (1/m)Xᵀ(Xθ−y), GD converges below and diverges above
  2/λmax, golden-section step equals the exact quadratic step and consecutive gradients are
  orthogonal, slide 31 flip 3, −3, …, Gaussian NLL argmin = least squares, ML σ = RMS residual,
  heteroscedastic fit better, 0.5¹⁰⁷⁴ > 0 and 0.5¹⁰⁷⁵ = 0, 2⁻¹⁰⁰⁰⁰⁰⁰ ≈ 10⁻³⁰¹⁰³⁰, BCE = Bernoulli
  NLL, −log softmax = logsumexp − z_y, Gabor gradient vs finite differences, minima/saddles by
  Hessian eigenvalues, GD trapped from (−2, 5), 127/256 SGD walkers reach the global minimum, MLP
  backprop vs finite differences, overfitting at λ = 0 and gap closing at λ = 0.01, sigmoid
  first-layer gradient > 1000× smaller than last, ReLU within one order of magnitude.
- `node sim/check.ts`: 3889 comparisons between the TypeScript and Python implementations agree
  (worst relative difference 4.3e-8, from the line search's golden-section tolerance; everything
  else ≤ 1e-9): PRNG, Gaussian draws, loss grids, 12 optimiser runs of every kind, 16 walker end
  points, population loss, MLP initialisation, gradient and 120 Adam epochs, deep-net gradients.

## Instructor questions (homework 7; hw08 and practice 3 have none for this lecture)

| Question | Answer | Step | Key |
|---|---|---|---|
| hw7 T/F 4: ML framework, network predicts the distribution's parameters | True | Predict a distribution | official |
| hw7 T/F 5: GD steps opposite the gradient, scaled by α | True | Walk downhill | official |
| hw7 T/F 6: least squares convex, GD reaches global min regardless of init; networks non-convex | True | Convex or not | official |
| hw7 T/F 2 (lecture 12): layers/units are "parameters" chosen before learning | False (hyperparameters) | Hyperparameters | official |
| hw7 Q2: why NLL rather than maximising the likelihood | avoid underflow to zero of the product | Products underflow | official |
| hw7 Q3: two steps of GD and the role of α | gradient; Θ = Θ − α∇L; α controls how fast parameters move | Walk downhill | official |
| Hand-computed GD / momentum / Adam step (the brief's homework style) | random problem, checked to 1e-3 relative, worked solution shown | One step by hand | worked |

The official answers were read from `hw07/solution-page-01.jpg` (circled/struck True/False) and
the solution text. 34 further questions (T/F and short answer) cover every step, each marked
"Worked answer, not the official key".

## Reading coverage

Readings: UDL Ch. 5 and Ch. 6 (both present as real text in `content/cs640/readings/13-…/`;
read in full). Items are those of `videos/cs640/13-training-neural-networks-v2/READING_NOTES.md`
plus a few from the text.

| # | Item (source) | Layer | Where |
|---|---|---|---|
| 1 | Output space → distribution → NLL objective; log keeps the argmax; inference (§5.1–5.2, 5.8) | exam-grain | Predict a distribution; Likelihood; Independent points multiply; Negative log-likelihood is a cost; Gaussian → least squares (deeper: recipe, inference) |
| 2 | Bernoulli + sigmoid → BCE; categorical + softmax → multiclass CE (§5.4–5.5) | exam-grain | Binary labels: Bernoulli; Many classes: softmax (live boards) |
| 3 | Regression, Gaussian → least squares, ML variance, homo/heteroscedastic (§5.3) | exam-grain | Gaussian noise gives least squares; How wide is the bell? (live bells, fitted σ(x)) |
| 4 | Gradient of the linear-regression loss, loss surface (§6.1.1, Fig. 6.1, problems 6.1–6.2) | exam-grain | Parameters pick the function; Deriving the gradient; Convex or not (deeper: Hessian test) |
| 4b | Problem 6.5 backprop exercise on a 3-unit net | left out | Gabor chain used instead (problem 6.3) as the one-step lecture-12 recap |
| 5 | Gabor model, local/global minima, saddles, start decides (§6.1.2–3, Figs. 6.2–6.5a, problem 6.3) | exam-grain | A model with two knobs; The network behind the height; Many valleys; Saddle points; Where you start decides |
| 6 | SGD: batches, epochs, without replacement, properties, LR schedule (§6.2, eq. 6.10, problem 6.9) | exam-grain | Batches and epochs (+ epochs calculator); Noise that helps (256 walkers); Why SGD is the default |
| 7 | Momentum, Nesterov (§6.3, eqs. 6.11–6.12, problem 6.10) | exam-grain | Momentum: a heavy ball; Nesterov: look, then step |
| 8 | Normalised gradient, Adam with bias correction, depth balancing (§6.4, eqs. 6.13–6.18) | exam-grain | Steep one way, flat the other; Adam; Adam evens out the layers |
| 9 | Cross-entropy = KL = NLL (§5.7) | exam-grain | Cross-entropy is the same loss |
| 10 | Multiple outputs, independence → sum of NLLs (§5.6) | exam-grain | Any output, the same recipe |
| 11 | Choose the distribution by domain: Laplace, t, exponential, gamma, beta, Poisson, von Mises, Plackett–Luce (§5.5.1, Fig. 5.11) | exam-grain (list) / go-deeper | Any output, the same recipe; quiz item. Mixture density networks, quantile regression, focal/hinge losses, von Mises density formula: left out (notes-level detail) |
| 12 | Extra derivations: line search bracketing (Fig. 6.10), Newton's method, Hessian size, logistic midpoint (Ch. 6 Notes, problems 6.4, 6.11) | go-deeper / partly in | Line search is live (golden-section, zigzag, problem 6.7); Hessian test in Convex or not deeper; Newton's method and Hessian size left out (not examinable at this grain) |
| 13 | Research context: AdaGrad, RMSProp, AdaDelta, AMSGrad, AdamW, warm-up, SWATS, SGD vs Adam generalisation, batch/LR ratio, wide minima (Ch. 6 Notes, §6.6) | go-deeper | Adam deeper (AdaGrad/RMSProp/AdaDelta; RMSProp is runnable); The race on rugged ground (SGD vs Adam debate); Hyperparameters deeper (batch/LR ratio, wide minima). AMSGrad, warm-up, SWATS left out |
| x | Hyperparameters: algorithm, batch, schedule, momentum; "more art than science" (§6.5) | exam-grain | Hyperparameters |
| x | Underflow detail: subnormals below 2.2e-308 (slide 17's number is the smallest normal double) | go-deeper | Products underflow deeper |
| x | UDL sums over the batch; slides/map average (eq. 6.10) | go-deeper | Batches and epochs deeper; Deriving the gradient deeper |

Material the brief listed that is **not in this lecture's slides or readings**: dropout, early
stopping, normalisation layers, weight initialisation schemes, train/validation/test split as a
procedure beyond slide 9 and UDL §6.5's "validation data". These are left out, except:
- **Weight decay** is shown (step "Other costs: weight decay") because slide 19 promises
  "other costs" and UDL Ch. 6 Notes mention L2/AdamW; its go-deeper says plainly that the form
  λΣw² and the name are standard additions not from the course materials.
- **Vanishing gradients** (sigmoid vs ReLU bars) are shown because UDL §6.4 says gradient size
  depends on depth and Adam compensates, and §6.6 previews that initialisation makes gradients
  large or small. The sigmoid ¼ slope and the He scale are marked "not from the course materials"
  in go-deeper. One quiz item (sigmoid first-layer gradient smaller) rests on this demonstration.

## Notation

Slides' θ, J(θ) = 1/(2m) Σ (θᵀx − y)², L_train, L_pop, h, f* throughout zones 1–3; UDL's φ and
L[φ] on the Gabor terrain because it is UDL's own example. Said once (step 1 go-deeper and
"Predict a distribution") that UDL writes the weights as ϕ and uses θ for distribution parameters.
Momentum uses UDL's (1 − β) form; the go-deeper notes the library form.

## Engine requests

- A supported way to add custom 3D objects (terrain mesh, Line2 trails, instanced dots) that join
  the engine's focus/dimming and hover/click card. I reached into private fields through a cast
  (`scene`, `cam`, `focus`, `mode`, `pick`, `labels`, `paint`, `blocks`) and wrapped `pick`,
  `info`, `label`, `onSelect`, `tick`, `appearance`. Works, but brittle against engine changes.
- `frame()` fits only blocks; custom geometry cannot contribute to the camera fit (I used axis
  posts as blocks so terrain heights are inside the fit).
- Header brand text is hard-coded "Unit 4" (patched to "Unit 3" in `main.ts`).
- A per-block "capped" style (white bar with a hue top) would remove the line-drawn caps here.

## Review passes

Captures: `review/shots/{light,night}/step-NN.jpg`, contact sheets `review/shots/sheet-*.jpg`,
interaction captures `review/shots/extra/*.jpg` from `review/extra.mjs` (hover card on the
terrain and on a likelihood bar, click-to-move start, the race while playing, orbit, α past the
divergence limit, the network mid-training while playing, weight decay, the hand-computation
checker with entries, the quiz tab, underflow ruler and overview in night mode).

**Pass 0 (first spot captures, before the full run).**
- Terrains drew no top surface (triangle winding faced down; only walls showed). Fixed winding.
- Zone 1 loss bars and the deep-gradient tower were large solid vermilion / blue / ochre masses.
  Now white bars with a hairline top band in the meaning hue (vermilion loss, ochre ReLU, ink
  sigmoid, cobalt Adam); loss scale halved (14 units per unit loss).
- Overview: landmark too small, wide empty top. Gabor terrain enlarged (44×34, 19 units per unit
  loss, capped at 0.85), bowl enlarged, camera raised to 45°, loss-curve board laid flat so it no
  longer hid the gradient tower, route redrawn as one ochre dashed line through zones 1→5.
- Softmax bars overlapped the Bernoulli board: moved right.
- Minima rings floated or were cut by hillsides: now draped on the surface.
- Bowl framing cut the front: J-axis post moved to the high front-left corner so the fit sees it.

**Pass 1 (all 45 steps, light and night; `errors.txt`: no errors).**
- Overview pills cut at the left/right edges → padding 1.07. Locator minimap was dark solid
  blocks → drawn at low alpha, focus in ochre.
- Loss-curve board and decision map were blank/flat red at epoch 0 on the overview, Hyperparameters
  and final step ("blank board" fault) → the network now arrives trained (600 or 1500 epochs);
  driven steps rest on their finished state and replay from zero on play.
- Step 15 "How wide is the bell?" showed an empty frame: the heteroscedastic ML fit with
  σ = |c + dx| had collapsed σ to 0 at the leftmost point (unbounded likelihood), so one bar was
  astronomically tall and the camera fitted it. Refit with σ(x) = exp(c + dx); noted in go-deeper
  (UDL squares the output instead). Checks rerun: 32 pass; TS/Python agreement unchanged.
- Step 7 decomposition and step 22 gradient equations overflowed the panel → split over lines.
- Step 2 candidate lines ran off the board → clipped to the board's y range; residuals clamped.
- Step 24 prose said the α = 0.05 walk "has not reached the floor" while the picture looks close
  → now quotes the computed J after 200 steps against the minimum.
- Bowl steps cropped the far side → higher camera, padding 1.4.
- Walkers nearly invisible, especially at night → larger, lifted, finishers in ochre.
- Decision map saturated red/blue → signed scale peak 14 so most cells are light.
- Loss-curve chips ran off the right edge at 1500 epochs → placed left of the curve end.
- Hover card on terrain read "L[φ] = L[φ] = …" → value is now "0.1820 at φ = (…)".
- Night: terrain, bars, trails and labels all legible; no change needed beyond the walkers.

**Pass 2 (all 45 steps light and night again, plus the 12 interaction captures).**
- Confirmed fixed: step 15 bells, split equations (steps 7, 22), clipped candidate lines, bowl
  framing (steps 20–27, 36–39), trained network on overview/hyperparameters/final step, lighter
  decision map, chips inside the frame, walkers visible.
- Interaction captures: hover card on the terrain reads correctly; clicking the terrain moves
  the start and reruns every optimiser; the race and the network both animate while playing
  (epoch counter, curves and decision map move together); α = 1.3 on the bowl diverges and is
  flagged "left the map" in vermilion; the checker marks wrong entries and prints the worked
  solution; the quiz opens on the homework-7 item.
- The first orbit capture dragged the camera under the table (engine allows it; the terrain then
  shows its underside); recaptured with a horizontal drag, which gives a clean side profile of the
  landmark.
- Underflow ruler read as a blank white column → hairline ticks every 50 decades and a filled bar
  (ochre, vermilion once the product hits 0) from 10⁰ down to the current product.
- Header legend swatch for gradient descent was ink-on-dark at night → mid grey.
- One headless light run read the step count as "1 / 31" from page text at load and captured
  only 31 steps; rerun captured all 45. Not reproducible in a probe; the engine's footer said
  "1 / 45".

**Final run** after the pass-2 fixes: `build_one` passes; `tools/shots.mjs` captured 45/45 steps
in light and night with no browser errors (`review/shots/errors.txt`); `review/extra.mjs` captured
all 12 interaction shots with no errors. Tour length at 1×: about 27 minutes (30 s per reading
step, 50–55 s per played step).

## Doubts

- Weight decay and the sigmoid/ReLU gradient tower go beyond what the slides and readings state
  (marked in their go-deeper as "not from the course materials"); one quiz item (sigmoid
  first-layer gradient is smaller) rests on that demonstration. Remove it if the exam scope must
  be strict.
- The heteroscedastic fit uses σ = exp(c + dx) instead of UDL's squared output, because the
  squared-linear version collapses on twelve points. The concept is the same; the parameterisation
  differs and is said so in go-deeper.
- hw7 T/F answers were read from the struck-through/bold markings on the solution page image;
  T/F 2 belongs to lecture 12 but is about hyperparameters, so it sits on this map's
  Hyperparameters step.
- Momentum in UDL's (1 − β) form: a hand calculation in the library form (m ← βm + g) gives a
  different m₁; the checker says which form it expects.
- The decision-map logits are clipped to ±8 before colouring; hover shows the clipped value for
  extreme corners.
- The custom layer depends on engine private fields (see Engine requests); an engine refactor
  could break hover/dimming without a type error.
