# 16 · Generative models — map notes

**Architecture, one sentence.** Noise above and data below: three machines that carry points from
one noise deck (height 10) down to one data floor stand side by side in a row. They are the
adversarial pair (GAN), the autoencoder arch (AE/VAE) and the diffusion stair, the landmark. The
real garden they all learn sits front-left and the sample bench where their outputs are compared
sits front-right.

**Dominant axis.** Vertical. Noise z ~ N(0, I) is up and data x is down, for every machine. The
diffusion stair makes the axis literal: six slices of q(z_t) climb from t = 0 on the floor to
t = 100 at deck height. Ink threads go up (forward, fixed) and crimson threads come down (reverse,
learned).

**Zones and tour route.** The route follows the lecture order and runs as a U.

| # | Zone | Objects | Lecture part |
|---|---|---|---|
| 1 | Garden (front-left) | density terrain p(x) (36×36), 600 data dots and k-means centres, latent petal bars p(k) | slides 3–8 |
| 2 | Adversarial pair (back-left) | noise deck z, threads z→G(z), floor coloured D(x) − ½ (40×40), G and D layer columns, D(G(z)) bar, petal shares real/fake | slides 9–14, Goodfellow |
| 3 | Autoencoder arch (back-centre) | 12×12 input picture → encoder 64 → 32 → latent mosaic (11×11 decoded tiles, deck height) → decoder 32 → 64 → reconstruction | slide 16, slide 23 (VAE), UDL intro |
| 4 | Diffusion stair (back-right, landmark) | 6 exact q(z_t) slices, forward/reverse dots and threads, √α / √(1−α) gauges, shared ε-network column; the slide-20 rug (1-D, p = 0.01, 3,000 runs × 500 steps) lies on the floor at front-centre | slides 17–33, UDL ch. 18 |
| 5 | Sample bench (front-right) | GAN samples and diffusion samples over faint real data, petal shares | slide 23, UDL Notes, Goodfellow §6 |

**Tour.** 4 chapters (4 + 10 + 8 + 9 = 31 steps), about 23 minutes at the default 40–45 s per step.

**Colour code.** Ink dots are real data. Crimson (family hue `#A8425E`) dots and threads are
generated. Grey dots are noise or latent codes. The GAN floor uses the signed ramp for D(x) − ½:
vermilion means "real", cobalt means "fake", paper means undecided. Densities and pixel
intensities use the share ramp. Yellow marks the probe.

## Live models (trained in `sim/`, run in TypeScript, checked against torch)

| Model | Training (sim/) | Live in the map | Check |
|---|---|---|---|
| GAN 2→48→48→2 / 2→48→48→1, non-saturating, Alg. 1 with k = 1 | `gan.py`: fair run with 19 checkpoints to 5,000 it; collapse run (D frozen from 1,300, 11 checkpoints); detective-only run (7 checkpoints) | G(z) for 420 noise draws, D on a 40×40 floor, D* lens from 4,000 fakes, V(D, G), probe layers | `sim/check.ts`: G and D vs torch reference outputs; C(G) = −log 4 + 2·JSD on every checkpoint |
| AE / VAE 144→64→32→(μ, log σ²) / 2→32→64→144 | `vae.py`: β ∈ {0, 1, 6}, 4,000 steps on 12×12 petal pictures | encoder for the chosen picture (clean or noisy), decoder for any code, 121-tile mosaic | μ, log σ² and decoded pixels vs torch |
| Diffusion ε-network [z, emb16(t)]→64→64→64→2, SiLU, T = 100, linear β 2e-4→0.12 | `diffusion.py`: 40k steps | forward run (300 points × 100 steps), ancestral and DDIM samplers (300 points), training probe | ε̂ vs torch; full ancestral path with torch's noise (tol 5e-3); DDIM10; α bookkeeping; kernel vs iterated steps; densities integrate to 1 |

`node cs640/16-generative-models/sim/check.ts` (from `maps/`) prints **999 checks passed**.
Python asserts in each sim check the GAN identities, that the collapse run collapses (more than
80 % in one petal) while the fair run covers every petal (each above 5 %), the VAE ordering
(KL falls and reconstruction rises with β), and the diffusion forward-kernel variance.

## Instructor questions → answer → step

There is no official solution for Practice 3, so every answer below is a worked answer, marked as
such in the map. hw08, hw09 and practice4 contain nothing on this lecture. Practice 3 T/F 4–6 and
Problem 3 (score functions, guidance) belong to lecture 17. hw10 T/F 4 (BERT) belongs to lectures
20 and 21.

| Question | Answer (worked) | Step that teaches it |
|---|---|---|
| Practice 3 T/F 1: the decoder approximates each reverse step with a normal distribution whose mean a network computes | True (UDL eq. 18.16) | Ch4 "Each step back is nearly Gaussian" |
| Practice 3 T/F 2: in diffusion the decoder is the fixed noising process and the encoder is learned | False, the roles are swapped | Ch3 "Destroy on purpose, learn to undo" |
| Practice 3 T/F 3: one U-Net is shared over all steps through a sinusoidal time embedding | True (UDL §18.6.1, slide 28) | Ch4 "One network for every step" |
| Practice 3 Problem 1: describe the GAN minimax game | min_G max_D of E log D(x) + E log(1 − D(G(z))). D separates real from fake; G makes D(G(z)) large | Ch2 "The minimax game" (plus "The best possible detective" and "Where the game ends") |
| Practice 3 Problem 2: trade-offs in the number of sampling steps | more steps: better Gaussian approximation and quality, but slow serial U-Net passes; fewer steps: fast but coarse; DDIM gets ~50 | Ch4 "How many steps?" (live: every sampler, scored) |

28 further items (19 true/false, 9 short answer) in the same style are in `src/quiz.ts`. Each one is
linked to its step and attributed "written for this map".

## Reading coverage

Rocca 2022 ("Understanding Diffusion Probabilistic Models", Medium) was **not fetched**. Its
content enters the map only through slides 17–33, which reproduce its figures. No quiz item and
no "Go deeper" text reconstructs it.

### Goodfellow et al. 2014, "Generative Adversarial Nets"

| Item | Grain | Where in the map |
|---|---|---|
| Counterfeiters and police analogy, §1 | exam | Ch2 "A forger and a detective" |
| Value function V(D, G), eq. 1 | exam | Ch2 "The minimax game", Practice 3 P1, value kit |
| G implicit p_g, no explicit density, §3 / §6 | exam | Ch2 "Noise in, sample out" |
| D outputs P(real), a discriminative objective (§4.1 phrasing as conditional log-likelihood) | exam | Ch2 "The detective is a classifier" |
| Algorithm 1: k steps of D, one of G; k = 1; don't optimise D to completion | exam | Ch2 "Take turns" |
| Saturation of log(1 − D(G(z))), non-saturating fix, §3 | exam | Ch2 "When the gradient vanishes" (gradient bars live) |
| Proposition 1, D* = p_data / (p_data + p_g) | exam | Ch2 "The best possible detective" (D* lens live) |
| Theorem 1, C(G) = −log 4 + 2·JSD, optimum p_g = p_data, D = ½ | exam | Ch2 "Where the game ends" (C(G) curve over checkpoints) |
| Helvetica scenario / mode collapse, §6 | exam | Ch2 "Mode collapse" (real collapse run) |
| Advantages and disadvantages, §6 | exam | Ch2 "What a GAN buys and costs" |
| Fig. 1, G contracts or expands to match p_data | go deeper | Ch2 "Noise in, sample out" (deeper) |
| Proposition 2, convergence in function space and why it doesn't hold for θ_g | go deeper | Ch2 "Where the game ends" (deeper) |
| Parzen-window evaluation, Table 1 | go deeper | Ch2 "What a GAN buys and costs" |
| Table 2, comparison of model families | go deeper | Ch2 "What a GAN buys and costs" (deeper), Ch3 "Four ways across" |
| §7 extensions (conditional GAN, learned inference, semi-supervised) | go deeper | Ch2 "What a GAN buys and costs" |
| §2 related work (RBM, DBM, DBN, NCE, GSN, score matching) | left out | too technical for the exam grain |
| §5 experiment details (maxout, dropout, datasets, Table 1 numbers, Figs. 2–3) | left out | only the evaluation idea is kept |

### Prince, Understanding Deep Learning, ch. 18 (Diffusion models)

| Item | Grain | Where in the map |
|---|---|---|
| Chapter intro: GAN / flow / VAE / diffusion comparison | exam | Ch3 "Four ways across", "A code is a distribution" |
| §18.1 encoder fixed, decoder learned; latent the size of the data | exam | Ch3 "Destroy on purpose, learn to undo" |
| §18.2 forward step z_t = √(1−β_t) z_{t−1} + √β_t ε, noise schedule, Markov | exam | Ch3 "One noisy step" |
| §18.2.1 diffusion kernel q(z_t \| x) = N(√α_t x, (1−α_t) I) | exam | Ch3 "Jump to any step" (slices are the exact marginal) |
| §18.2.2 marginal q(z_t) as a mixture, eq. 18.10 | exam | Ch3 "Jump to any step" |
| §18.2.3 reverse q(z_{t−1} \| z_t) intractable / multimodal; normal if β small | exam | Ch4 "Each step back is nearly Gaussian" |
| §18.3 decoder N(f_t[z_t, φ_t], σ_t² I) | exam | Ch4 "Each step back is nearly Gaussian" (Practice 3 T/F 1) |
| §18.4 ELBO, KL per step, closed-form q(z_{t−1} \| z_t, x) | exam (idea) | Ch4 "A bound, like the VAE" |
| §18.5 reparameterisation to noise prediction, eq. 18.40 | exam | Ch4 "Train it to guess the noise" (live probe) |
| Algorithm 18.1 training | exam | Ch4 "Train it to guess the noise" |
| Algorithm 18.2 sampling | exam | Ch4 "Walk the noise home" (live, played) |
| §18.6.1 U-Net, one network with a sinusoidal time embedding, fig. 18.9 | exam | Ch4 "One network for every step" (Practice 3 T/F 3) |
| §18.6.2 slow sampling (1,000 steps), DDIM, ~50 steps | exam | Ch4 "How many steps?" (live samplers) |
| Notes: Dhariwal & Nichol beat GANs; Kingma et al. bounds beat flows / autoregressive models; weak semantic latent | go deeper | Ch3 "Four ways across", Ch4 "Same garden, two machines" |
| Notes: latent diffusion, distillation, ODE speed-ups | go deeper | Ch4 "Same garden, two machines" (deeper) |
| Problem 18.1 variance preservation | go deeper | Ch3 "Every start forgets" via the gauges' hover |
| Full ELBO algebra eqs. 18.20–18.39, completing the square (problems 18.4–18.11) | left out | beyond exam grain; only the chain of ideas is kept |
| §18.6.3 classifier and classifier-free guidance, §18.6.4 learned variances, cascades, text-to-image | left out | lecture 17 (separate map); learned σ_t named once in a deeper |

## Review passes

### Pass 1 (light, all 31 steps, `tools/shots.mjs`, then my copy with longer waits)

I looked at every step image and the four contact sheets. What I found:

1. **Overview was islands.** The GAN layers, AE layers and network column floated as unconnected
   small slabs, and nothing showed that each machine runs from the deck to the floor. The frame
   also left the bottom third empty.
   → I wired each machine with routed family-hue paths (z deck → G → floor → D → D(G(z));
   picture → encoder → latent deck → decoder → picture; the ε-network chain). The AE became a
   true arch. I raised the overview camera (direction 0.03, 0.78, 1) and moved the slide-20
   1-D wall from a standing grey board behind the stair to a rug on the floor at front-centre,
   which fills the empty middle of the front row.
2. **Large solid black and grey blocks (addendum §2).** The √α / √(1−α) gauges were metre-wide
   black and crimson towers. The petal-share bars were tall grey and crimson slabs. D(G(z)) was a
   mid-grey cube. The latent-petal bars p(k) were black and grey.
   → Gauges became thin family-hue pins (√α crimson, √(1−α) pale rose) at 1.7 maximum height.
   Share bars are lower (×3.2 instead of ×7.2), with real shares white and hairline-edged and
   generated shares crimson. D(G(z)) is a slim crimson bar. p(k) bars are white, and their
   height carries the value.
3. **Grey smudges.** The engine's contact shadow grows with height, so the decks at y = 10 cast
   floor-sized grey blurs. → `overlay.ts` hides contact shadows for blocks lifted more than 2.5.
4. **"0" printed on the rest plates** (data plate, noise deck, bench plates). → caption ''.
5. **Diffusion views cut off** (the t = 100 slice and the gauges ran out of the frame), and
   step 19 was captured mid-flight as an empty frame. → wider padding (1.2) from the front-left,
   and my shots copy waits 3.8 s per step (camera flights are slow on this loaded machine).
6. **Rug lines in crimson**, the colour for generated, although they are forward-process runs.
   → ink. Rug scale max set to 0.16 so the bell is visible (the N(0, 1) peak share per bin is
   about 0.13).
7. **Content fault (WORKER.md, newest item).** The VAE reparameterisation trick and the β-weighted
   KL are not in the course materials. → Both are now marked "Not from the course materials"
   in the map. I dropped the quiz item built on β, and the remaining AE-vs-VAE item rests on
   slide 23 and the UDL introduction. (In pass 2 I dropped that item as well: the exam can only ask
   what the materials say.)

### Pass 2 (light and night, all 31 steps, plus extra captures: hover on garden, GAN floor and a q(z_t) slice; β = 0 / 6; clicking a mosaic tile; the collapse run; one-jump and DDIM-5 samplers; an orbit of the overview)

The overview now reads as one architecture. Three machines span deck to floor. The stair rises
left to right as the tallest, most central structure, the AE is an arch, and the route runs in
lecture order. The frame is filled at about 70 %. No black or grey masses remain, and night mode
recolours dots, lines and tints correctly. Hover, inspector, mosaic-click, run switch and sampler
switch all work, with no console errors. What I still found:

1. **Animated steps opened on an empty state.** "One noisy step" showed only slice 0, and "Walk
   the noise home" only t = 100. A GAN step opened at iteration 0. → At rest (f = 0) every animated
   step now shows the finished run, and play replays it from the start. The body text says so.
2. **The rug was too dark** (a black band in the middle). → Scale max 0.24.
3. **Zone pills covered content.** The "Diffusion stair" pill sat on the t = 100 slice and the
   "Garden" pill on the p(k) bars. → Both moved to open floor in front of their zones.
4. **"One network for every step"** framed six slices and a small network column. → The view is
   now the column plus the two top slices.
5. **Step 2 looked framed small.** That was a camera flight captured early, since steps 3–4 have
   the same view and frame correctly. The extra capture `step02-direct` checks it after loading
   the step by its URL.
6. **A claim the data did not support.** Step text said β = 0 prior draws are "mostly holes".
   The measured share of clear petals is 66 % (90 % for β = 1). → The text now gives the measured
   statement. Also corrected: the collapse is 4,068/4,096 fakes in one petal after 100 G steps and
   all of them after 150 (it had said "all within 100"). The fair run covers all petals by
   iteration 150 (it had said 300). I also removed the claim that collapse lands on the petal D
   rates most real, which I had not checked.

### Pass 3 (light and night, all 31 steps, and all extra captures again)

Every step image and all eight contact sheets were looked at again. The pass-2 fixes hold.
Animated steps open on the finished run, the pills sit on open floor, and `step02-direct`
confirms step 2 frames the garden at full size (the tour sheet catches it mid-flight). Night
mode showed one remaining fault: dark rectangles beside the D and G layer columns. These were
contact shadows of blocks lifted about 2 units, which night mode draws at double alpha. →
Contact shadows are now hidden for anything lifted more than 1 unit. I rebuilt and recaptured
once more. `review/shots/errors.txt` reads "no errors".

Known residuals I accept: the detective-only and D* views have large saturated red/blue floors.
That is the true D at those checkpoints and is the point of those two steps. The density terrain
in the garden has dark peaks, but it is a fine 36×36 grid with mostly white cells. Step 23 ("Four
ways across") is crowded with chips, because it spans all three machines.

### Pass 4 (orchestrator review: light sheets 01 and 03)

1. **Ink masses in the garden.** The density terrain p_model(x) was drawn as black and dark-grey
   towers. → It is now white matte bars: the height is the density and the top colour mixes
   white → family hue with the value. There is no ink fill.
2. **The stair did not dominate the overview.** → The plates are bigger (4.4 → 6.6), the stair is
   longer (x 11.2 → 32.8), there are 40 threads each way instead of 22, opacity is higher (forward
   0.28 → 0.5, reverse 0.45 → 0.75), and the dots are bigger. The rug is lightened to hairline ink
   on white: 14 thin sample paths at low opacity over cells tinted only faintly (at most 40 % grey) by the share. The ε-network column
   moved right (x = 38.4) to make room.
3. **Small gauge bars in the lower-left of the stair views.** → The single floor row of six gauge
   pairs is gone. Each slice now carries its own √α / √(1 − α) pair (crimson / pale), standing at
   its front-right corner and printing its value when zoomed. The t = 0 pair is labelled
   "signal √α · noise √(1 − α), on every slice". The stair steps frame the slices together with
   their gauges, so the stair fills the frame.
4. **Rocca.** The first diffusion step's source line now reads "Rocca 2022 not obtained: covered
   through the slides only", and its "Go deeper" says the same in a sentence. I also fixed √α₁₀₀:
   it is 0.044, not 0.050.

I ran the full shots again in light and night with the extras and looked at every sheet. What I saw:
the overview (step 1) now has the stair as its largest and densest object, a diagonal that spans
from the middle of the frame to the noise label on the right; the rug reads as a pale hairline
field. Steps 2–4 show white bars with crimson tops, with no dark masses in light or night. Steps
19, 20, 22 and 25 frame the six slices with a gauge pair on each, and the lower-left third
holds the t = 0 slice and its labelled pair instead of a row of small bars.
I found one regression in the same pass: adding the gauges to the rug step's (21) framing pulled
the camera back to an almost empty frame. I put the framing back to the rug alone and captured it
again. In light and night the rug now fills the frame: hairline ink paths on white cells, with
t = 0 and t = 500 marked. sim/check.ts passes again (999 checks; the nets did not change).

## Engine requests

1. **Scattered points and polylines.** The engine draws only grids of cells, nodes and spline
   paths. Generative models are about point clouds, so `src/marks.ts` adds instanced dots and line
   segments to the world's private three.js scene. They dim with the focus by hooking
   `world.tick`. Because the shell installs `world.tick` after `setup` returns, the hook has to
   be attached after `mount()`. A public `world.points()` / `world.lines()` with focus dimming
   would remove both workarounds.
2. **Overlay hooks.** Like the accepted maps, `src/overlay.ts` reaches the private `paint`,
   `colorize`, `labels` and `focus` fields to draw zone pills, the dashed route and chips, and to
   apply per-cell tints. A public "annotation layer" API would make this safe.
3. **Unit label.** The header hardcodes "Unit 4". It is patched in `main.ts`.

## Doubts

- The VAE learns 12×12 pictures of petals, not the 2-D garden points: a 2-D latent of 2-D data
  would show nothing. The pictures are drawn from the same eight angles, so the story still holds.
- The KL weight β ∈ {0, 1, 6} is a teaching dial and is not in the course materials. β = 1 is
  the ELBO. The map says this where the dial appears.
- The diffusion schedule is linear (2e-4 → 0.12). The slides use a constant p. A constant 0.05
  gave blurry samples. The 1-D rug uses the slides' constant p = 0.01.
- JSD is estimated on a 30×30 histogram, so it is biased upward. The fair run's C(G) stops at
  −1.16 rather than −1.386, and the map says why.
- The deck barely develops VAEs, flows or autoregressive models (slide 23 and the UDL
  introduction only), so they are named and compared but not built out. The VAE gets three
  steps because the orchestrator asked for the latent-drag and KL controls.
- Slide 23's table (from Weng's blog) and slide 4's figure (from Prince) were read from the
  slide images.
