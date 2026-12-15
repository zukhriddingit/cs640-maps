# 10 · Policy gradients — map notes

**Architecture (one sentence).** Performance is a hill: the policy's parameters say where you stand, J(θ) is the height, and every method in the lecture is a way of finding uphill from samples — so the landmark is a sliced-rib "dune" of the short corridor's J over Pr(right), extruded back along an episode axis, with a hundred real learning runs climbing it as rust threads.

Dominant axis: height = J (expected return). Seen from the front the dune is Example 13.1's graph; seen from the side the threads are Figures 13.1–13.2. Family hue rust `#B4572A`; vermilion only for errors (σ ≤ 0, a blind critic's biased lane, single-episode arrows pointing downhill, runs falling off the cliff).

| Zone | Where | What it holds |
|---|---|---|
| 1 From tables to functions | left, x ≈ −36 | Deep Blue as a linear function (80 feature cells, each = 100 features), TD-Gammon net, log-scale bars (millions of games vs < 30K params), λ-trace bars; AlphaGo: Go board + SL, rollout, RL (rust) and value nets with routed links |
| 2 The corridor and the dial | front centre, z ≈ 15 | Example 13.1 corridor (switched middle cell), per-cell μ(s) bars and grey q(s,left)/q(s,right) bars, the softmax dial (preferences → probabilities), the episode tape with per-step Δθ bars |
| 3 The J dune (landmark) | centre | 64 white ribs of J(p); 100 runs per method as threads; crest at p* = 2−√2; policy point; arrow fan of single-episode gradient estimates |
| 4 Noisy arrows | right front | Histograms of 2000 single-episode estimates: REINFORCE, with baseline b, actor–critic (or blind critic) |
| 5 Continuous actions | right middle | J landscape over (θ_μ, θ_σ) as a hill of white cells, the Gaussian density bell, reward curve, the learning path; σ = θ_σ direct mode with the σ ≤ 0 band |
| 6 Deep Q | right back | Replay memory (TD-error shading, minibatch in rust), online and target Q bars with q* ticks, loss sparkline; maximization-bias histograms (single max vs double estimator) |

Everything is computed live in TypeScript (`src/model.ts`): the corridor is solved exactly (η, μ, v, q by linear solves), the 100 runs × 1000 episodes for each of six methods, 2000-episode estimator histograms, the Gaussian REINFORCE run, max-bias trials, and a tiny DQN. `sim/corridor.py` is an independent Python reference that asserts the closed forms (J(p) = −(4−2p)/(p(1−p)), p* = 0.5858, J* = −11.657, ε-greedy −82.105 / −44.211), checks the PG theorem against finite differences, the estimators' unbiasedness and variance order, the Gaussian eligibility and J, max bias, and Q*; it writes `data/reference.json`. `sim/check.ts` compares the TS model against it: **139 checks, 0 failures** (last run).

## Study route (33 steps, 22.9 min at 1×)

| # | Chapter | Step | Main object |
|---|---|---|---|
| 1 | From tables to functions | One table, the whole lecture | whole table |
| 2 | | Tables memorise, functions generalise | Deep Blue / TD-Gammon / scale / trace |
| 3 | | Three things you could learn | corridor with q bars and the dial |
| 4 | | AlphaGo: why not all of them? | board + four nets |
| 5 | A policy with dials | π(a \| s, θ) | dial |
| 6 | | Softmax in action preferences | dial + softmax vs ε-greedy inset |
| 7 | | Never 0, never 1, never a jump | dial + inset |
| 8 | | The short corridor | corridor + dune front |
| 9 | | Why learn the policy itself? | dune at p* |
| 10 | Climbing J(θ) | Gradient ascent | dune + arrow fan |
| 11 | | What should J measure? | corridor μ + dune |
| 12 | | The policy gradient theorem | corridor μ, q + dune slope |
| 13 | | From a sum to a sample | dune fan + histograms |
| 14 | REINFORCE | One episode, one update | episode tape (sample / apply / ×20) |
| 15 | | The eligibility vector | tape |
| 16 | | The boxed algorithm | tape |
| 17 | | A hundred runs up the dune | dune threads (animated), α 2⁻¹²/2⁻¹³/2⁻¹⁴ |
| 18 | | Turn the dune sideways | dune from the side = learning curves |
| 19 | | Work it by hand | drills: softmax, one REINFORCE step |
| 20 | Taming the variance | Noisy arrows | histograms |
| 21 | | Subtract a baseline | histograms, b slider |
| 22 | | REINFORCE with baseline | dune threads (Fig 13.2) |
| 23 | | Actor–critic | histograms (critic lane) |
| 24 | | A critic adds bias | dune threads, blind critic falls off the cliff |
| 25 | | No episodes: the continuing case | corridor μ at p* |
| 26 | | Since then | dune |
| 27 | Continuous actions | Learn the statistics, not a table | Gaussian hill + bell |
| 28 | | Why σ needs special handling | learn with exp vs direct σ (animated) |
| 29 | | Density is not probability | learned bell (density ≈ 3.1) |
| 30 | Deep Q-learning | Parameterised Q: DQN | replay, Q bars, loss (animated) |
| 31 | | Maximization bias | single-max histogram |
| 32 | | Double Q-learning | double-estimate histogram |
| 33 | | Values or policies? | whole table |

## Instructor questions

Practice set 2 holds this lecture's questions; it has **no solution key**, so every answer below from it is a worked answer, marked as such in the map. HW5 Q3 (maximization bias / double learning) has an official solution. HW6 (HMMs) and practice set 3 (diffusion) contain nothing for this lecture.

| Question (source) | Answer | Step | Key |
|---|---|---|---|
| PG methods learn a policy that acts without an action-value function, needing only differentiability (P2 T/F 1) | True | π(a \| s, θ) | worked |
| Action-value methods have unambiguous mappings to action probabilities (P2 T/F 2) | False | Why learn the policy itself? | worked |
| REINFORCE performs stochastic gradient *descent* using complete returns (P2 T/F 3) | False as worded (ascent) | The boxed algorithm | worked — see doubts |
| A baseline independent of the action biases the expected update (P2 T/F 4) | False | Subtract a baseline | worked |
| PG theorem needs no derivative of the state distribution (P2 T/F 5) | True | The policy gradient theorem | worked |
| Continuous actions: learn distribution statistics (P2 T/F 6) | True | Learn the statistics, not a table | worked |
| What does REINFORCE rely on to estimate the gradient? (P2 Q1) | complete sampled returns × ∇ln π, unbiased by the PG theorem | The boxed algorithm | worked |
| Purpose of a baseline; why no bias (P2 Q2) | variance reduction; Σₐ b∇π = b∇1 = 0 | Subtract a baseline | worked |
| Gaussian parameterisation of a scalar-action policy (P2 Q3a) | normal density, μ = θ_μᵀx_μ, σ = exp(θ_σᵀx_σ) | Learn the statistics, not a table | worked |
| Why σ needs special handling (P2 Q3b) | must stay positive → exp of linear | Why σ needs special handling | worked (and shown live: direct σ goes negative at episode 302) |
| Maximization bias and double learning (HW5 Q3) | max of noisy unbiased estimates is biased up; select with one estimator, evaluate with the other | Double Q-learning | **official** |

New questions written for the reading and slides (all marked "worked answer, new item"): 13 T/F (ε-greedy cannot approach determinism; corridor p* ≈ 0.59, J ≈ −11.6; REINFORCE is not per-step; 1/π factor; eligibility is the only policy-specific term; constant = mean episode length vs 1; MC-trained critic is still biased; critic evaluates the second state; density can exceed 1; continuing J = r(π); DQN target is not differentiated; maximization bias also in the tabular case; AlphaGo value net trained on RL-policy games; Deep Blue was linear, not a deep net) and 4 short answers (why policy beats ε-greedy in the corridor; baseline vs critic; DQN replay and target; one REINFORCE step by hand with numbers: π(right) = 0.690 → θ = (0.307, −0.307), π(right) 0.649). Total 29 questions, 20 T/F. Each links to its step by exact title (the engine throws if a title is wrong). Step 19 also has two drills with fresh numbers each time, checked to ±0.005.

## Reading coverage

Single reading: Sutton & Barto ch. 13 (the extract is the real text; read in full). Rows follow `videos/cs640/10-policy-gradients-v2/READING_NOTES.md` items.

| Reading item | Grain | Section | Where in the map / why out |
|---|---|---|---|
| Baseline theorem Σₐ b∇π = 0 | exam | §13.4 eq. 13.10 | Subtract a baseline (b slider; mean stays on true slope) |
| REINFORCE with baseline box, two step sizes, v̂ = w | exam | §13.4 | REINFORCE with baseline (threads, Fig 13.2 settings) |
| Baseline should vary with state; step-size guidance | deeper | §13.4 | Subtract a baseline → Go deeper |
| Fig 13.2 rates differ, so it does not isolate variance | deeper | §13.4 | REINFORCE with baseline → Go deeper |
| Critic biases even if trained by MC | exam | §13.5 | A critic adds bias (takeaway + T/F) |
| PG theorem, μ, ∝ constant = mean episode length | exam | §13.2 eq. 13.5 | The policy gradient theorem (per-cell numbers at p = .05) |
| Proof sketch (product rule, unrolling) | deeper | §13.2 p. 325 | The policy gradient theorem → Go deeper |
| γᵗ in the boxed algorithm (Ex 13.2, Thomas 2014) | deeper | §13.3 | The boxed algorithm → Go deeper |
| All-actions method | deeper | §13.3 eq. 13.6–7 | From a sum to a sample → Go deeper |
| π/π trick, E[G\|S,A] = q, 1/π avoids double-favouring | exam | §13.3 eq. 13.8 | From a sum to a sample; One episode, one update |
| Eligibility vector, only policy-specific factor | exam | §13.3 | The eligibility vector |
| Convergence for small α; episodes can go downhill | exam | §13.3 | The boxed algorithm; Gradient ascent (downhill arrows counted) |
| Example 13.1 short corridor, closed form, ε-greedy values | exam | §13.1 | The short corridor (+ dune front edge) |
| Fig 13.1 α comparison | exam | §13.3 | A hundred runs up the dune (method select) |
| Softmax eligibility x − Σπx (Ex 13.3) | exam | §13.3 eq. 13.9 | The eligibility vector; drill 2 |
| Bernoulli-logistic unit (Ex 13.5) | deeper | §13.8 | Softmax in action preferences / eligibility → Go deeper |
| Gaussian policy, σ = exp(linear) | exam | §13.7 eq. 13.18–20 | Learn the statistics; Why σ needs special handling |
| Gaussian eligibility (Ex 13.4) | deeper | §13.7 | Learn the statistics → Go deeper |
| Density can exceed 1; p. 335 density plot | exam | §13.7 | Density is not probability (our learned bell, not the book's four curves) |
| One-step actor–critic box | exam | §13.5 | Actor–critic (Go deeper has the box) |
| n-step / λ-returns, two traces | deeper | §13.5 | Actor–critic → Go deeper |
| Continuing case: r(π), differential return, equality | exam | §13.6 | No episodes: the continuing case |
| Continuing actor–critic with traces, R̄ | deeper | §13.6 | Continuing case → Go deeper |
| Four reasons for policy parameterisation (stochastic, determinism, simpler, prior knowledge) | exam | §13.1, §13.8 | Why learn the policy itself?; Never 0, never 1 |
| Softmax over action values cannot approach determinism | exam | §13.1 | Never 0, never 1 → Go deeper + T/F |
| Applications: AlphaGo | exam | intro / remarks | AlphaGo step |
| Later directions (natural, deterministic, off-policy, entropy) | deeper | §13 remarks | Since then; Values or policies? → Go deeper |
| Historical attributions (Williams, Marbach & Tsitsiklis, etc.) | left out | §13 remarks | Names beyond Williams are not exam grain per the owner's guidance |
| Gradient bandits as one-state precursor | left out | §13.4 | Brief; not on the slides and only a cross-reference |
| Helicopter autopilot application | left out | intro | One-line mention, not examinable |
| Extras from the slides, not in the reading: tables vs functions, Deep Blue, TD-Gammon and its update, AlphaGo's four nets, DQN loss and "what is the gradient", maximization bias, double Q | exam | slides 3–14, 31–34 | Chapters 1 and 7 |

Notation: slides' θ ∈ ℝᵈ; the book writes θ ∈ ℝ^{d′} and keeps d for the critic's w (said once in π(a \| s, θ) → Go deeper). The slides' dπ(s) vs the book's η(s)/μ(s) is explained in the theorem step.

## Review passes

**Pass 1** (first full build, `review/shots` + full-resolution looks):
- Overview: table 105 units wide, cut off on both sides, dune only ~30% of width; engine leader labels (SL/RL policy) drawn across the dune. → Re-laid out: dune widened to 40 and raised to 14, right-hand zones stacked front→back in one column (noisy arrows, Gaussian, Deep Q), route redrawn; engine labels limited per place (overlay names the rest, by temporarily blanking unnamed labels during the engine's paint).
- Dune read as a grey mass (ribs too thick). → Rib gap 0.16 → 0.42; the end-face learning curve and v* line only drawn in the side view.
- Histogram lanes: empty bins showed as full rust tiles, lanes overlapped, scale dominated by the actor–critic spike. → Empty bins white, lanes thinner and spaced 4.4 apart, each lane scaled to its own peak (stated in hover), stats under the lane names, header moved in front.
- Deep Blue / TD-Gammon were blank captioned cards (fault list). → Deep Blue is now the feature-weight grid, TD-Gammon a layered net; "1" captions the engine drew on every net layer removed (captions off everywhere; the overlay writes every number).
- Gaussian landscape was a dark ink ramp → white hill of cells with J as height; narrow policies moved to the back so the ridge does not hide the path; near-zero density cells of the bell white.
- DQN: online/target bars overlapped, KaTeX loss overflowed the panel. → Side by side; loss split over two lines; key says bar height = −Q.
- Max-bias labels clipped at left → shorter labels above the lane end, header in front.
- KaTeX `\widehat{\nabla J}` rendered badly → written as ĝ_t with E[ĝ_t] ≈ ∇J and a sentence about the slides' hat notation.
- Performance: every slider rebuilt all blocks, and an 8000-cell Deep Blue grid cut software-GL fps from 14 to 2. → Every block carries a data `version` so unchanged blocks are skipped; Deep Blue drawn as 80 cells of 100 features.

**Pass 2** (settled captures from `tools/shots-extra.mjs`, light + night, plus hovers and controls):
- Shared `shots.mjs` frames are mid-flight on some steps because software WebGL runs at ~3–5 fps and the tool waits 1.9 s (map 01 measures 3 fps in the same harness). Added settled per-step captures (`review/extra/light`, 3.8 s each) to judge framing.
- Gradient-ascent fan was drawn on the floor out of frame → stacked above the policy point on the dune's front face, with "k of 30 point downhill" and the mean-of-2000 chip.
- Side view was a grey wall seen edge-on → oblique side camera (direction [1, .3, .42]); ε chips and policy chip hidden there; J ticks moved to the end face.
- Actor–critic step framed the dune and tiny lanes → moved to the lanes.
- Design check: drill cards had a rounded box with an accent bar → plain top hairline, no box.
- Controls verified by capture: sample / apply / ×20 on the tape, b = 0 and blind critic (lane turns vermilion and shifts), best-p button, run replay, Gaussian learn (exp converges to μ 1.51, σ 0.13; direct σ crosses 0), DQN training mid-run, K = 20 max bias, drill wrong answer and worked solution, orbit, quiz and index tabs, 1280×720.
- Night mode checked on all 33 steps (`review/shots/sheet-night-*`): readable, rust brightened.

## Engine requests

- The brand label is hard-coded "Unit 4"; this map patches the DOM text to "Unit 2" after mount. A `spec.unit` field would be cleaner.
- `familyHue(10)` falls back to teal; this map passes `theme.family`.
- No per-view control of which blocks get leader labels. This map blanks unnamed labels around the engine's private `paint()` (bridge cast). A `labels: string[]` on `View` would replace it.
- `refresh()`/`commit()` re-frames the camera instantly whenever `world.view` is set, so a slider change snaps the camera. This map hides `world.view` around data refreshes. A `refresh({keepCamera:true})` option would help.
- Overlay painting reaches into private `ctx`, `cam`, `labels`, `blocks`, `paint` (bridge cast, as map 01 did).
- `world.tick` is overwritten by `mount` after setup; this map wraps it in a microtask after mount.
- The flight's dt clamp (0.1 s) means camera moves take > 2 s under software WebGL, longer than `shots.mjs` waits.

## Doubts

- Practice set 2 has no key; T/F 3 says "gradient descent" — I marked it False (REINFORCE ascends J). If the instructor meant descent on −J, the intended answer may be True. Flagged in the answer text.
- Learning runs clamp u = θ_R − θ_L to ±6 and cap episodes at 3000 steps so the diverging blind-critic runs stay finite (only that method hits the limits). An implementation choice, said in Go deeper.
- The "sighted" actor–critic (critic with one weight per cell) and the "blind" one are our designs; the book has no actor–critic run on the corridor. Its histogram lane uses the true v_π as the critic.
- Start θ = (0, ln 19) (Pr(right) = 0.05) is our choice; the book's figures start near −80 without stating θ₀.
- λ = 0.7 in the TD-Gammon trace bars is our illustrative value.
- The continuing-corridor variant (+1 on reaching G, back to S) is ours; r(π) = 1/11.66 = 0.0858.
- The Gaussian task (reward peak at a = 1.5, width 0.6) is ours.
- AlphaGo's rollout policy: the slide figure draws it from human positions while the text says it is trained from the SL policy; the map follows the text and notes both.
- TD-Gammon "4 outputs" is not drawn; the net shows three layers without unit counts (slides only say "hundreds of inputs", one hidden layer).
