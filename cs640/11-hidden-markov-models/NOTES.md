# 11 · Hidden Markov models — map notes

**Architecture, in one sentence.** The diary is the ground and the trellis stands on it: each
day's ice-cream count is a tile on the floor, the hidden weather rises above it as a lattice of
states by time, and every algorithm is a way of letting probability flow through that one lattice:
summed (forward), maxed (Viterbi), backwards (backward), and finally re-tuning the lattice itself
(Baum–Welch).

Why this shape: every examinable computation of the lecture (forward, backward, Viterbi, γ, ξ, the
brute-force sum) is a different reading of the *same* n × T grid, and the instructor's questions
(hw06 T/F 3–5, sample midterm Q9–Q10) are all about how those readings differ. So the landmark is
three copies of the lattice stacked as a stepped grandstand: forward (Σ) in front and low, Viterbi
(max) in the middle, backward at the back and highest, with time running left to right across all
three (dominant axis). Each tile carries its real number and a family-hue gauge of its share of
the column, the arcs carry their contribution share as line weight, and Viterbi's arcs show
backpointers and the backtrace in hue. The diary (tiles with scoop spheres) and the per-day
posterior bars stand on the floor in front.

| # | Zone (floor label) | What is there | Tour entry |
|---|---|---|---|
| 1 | Markov chain | SLP3 Fig. A.1a weather chain (HOT, COLD, WARM), FSM toggle, two sequence-probability bars | Tomorrow depends on today |
| 2 | The model λ | H and C spheres, π / A arcs with values, B as bar groups; editable in the panel | Behind the glass |
| 3 | Every hidden path | one bar per hidden path (≤ 64), their sum; n^T against n²T on log bars | Add up every story |
| 4 | The trellis (landmark) | forward, Viterbi, backward tiers; diary; posterior bars | Fold the paths into a lattice |
| 5 | Baum–Welch | log-likelihood per iteration (61 bars), 24 restart finals, π / A / B / expected-count matrices with true-model ticks | Count what you cannot see |

Everything on the trellis and in Baum–Welch is computed live in TypeScript (`src/model.ts`) from the
λ and diary on the table; the student edits π, A, B (rows renormalise) and the diary (1–3, up to
10 days). `sim/hmm.py` is the reference implementation (asserts the lecture's identities, the book's
numbers, monotone EM, label-switch invariance) and writes `data/hmm.json`; `sim/check.ts` compares
the TypeScript against it: **1367 checks passed** (both forward conventions: lecture p_F recursion, α = p_F·b, both totals, both cut pairings, for all 81 four-day diaries) (run from maps/: `node cs640/11-hidden-markov-models/sim/check.ts`).

**Tour:** 6 chapters, 37 steps at 40 s = **about 25 min**. Hidden worlds (7) · Three questions (4) ·
Counting every path (4) · Backward and forward (8) · Decoding: Viterbi (5) · Learning: Baum–Welch (9).
Lecture order kept: backward (slide 23) before forward (slide 24), as in the deck.

## Notation (lecture on screen; the reading's form said once, step "Two ways to write a forward cell")

Slides are primary: zero-based time, n states, m symbols, $a_{i,j}$, $b_{i,j}$, λ = (A, B, π).
- Lecture $p_F(t,i) = \Pr[o_0..o_{t-1}, q_t=i]$ (stops *before* today's count). SLP3's α includes it.
  The forward tiles show lecture p_F by default (T + 1 columns, p_F(0, ·) = π, last column sums to
  Pr[O|λ]); the formula chip, cell log, hover card and the checker's default quantity are p_F too.
  A dock select "Forward tiles: Lecture p_F / Book α (SLP3)" switches the tiles to α = p_F·b
  (SLP3 Fig. A.5's .32, .0404, .069). Two steps set Book α by default and say why: "Two ways to
  write a forward cell" (states the relation once) and "Sum and max, side by side" (α and p_V both
  include the day's count, so only α lines up cell for cell with Viterbi).
- Lecture $p_b(t,i) = \Pr[o_t..o_{T-1} \mid q_t=i]$ (includes today's count, base $p_b(T,i)=1$). SLP3's
  β excludes it. The backward tier shows lecture p_b (with the extra t = T column of ones).
- Lecture $p_V(t,i)$ counts observations (t = 1..T); its tile sits above day t−1. It has no
  emission offset (it equals SLP3's v), so it has no toggle; the checker asks for p_V(t, i) with t = 1..T.

## Instructor questions (exam target)

Every HMM question in `content/cs640/problems/`: hw06 (all of it) and sample-midterm Q9–Q10.
hw07 and practice3 contain no HMM questions (neural networks, diffusion); hw01's solution mentions
HMMs only in passing. All are in Check yourself, attributed.

| Question | Answer | Step that teaches it | Status |
|---|---|---|---|
| hw06 T/F 1 Markov assumption: only the current state matters | True | Tomorrow depends on today | official |
| hw06 T/F 2 Output independence: observation depends on all prior states/observations | False | Two assumptions | official |
| hw06 T/F 3 Forward is O(N²T) DP folding paths into one trellis | True | Why that cannot scale | official |
| hw06 T/F 4 Viterbi takes the most probable incoming path, keeps backpointers, backtraces | True | Follow the pointers home | official |
| hw06 T/F 5 Viterbi = forward with max instead of sum | True | Sum and max, side by side | official |
| hw06 T/F 6 Baum–Welch needs state-labelled training data | False | Count what you cannot see | official |
| hw06 SA 1 HMM vs Markov chain | states never directly observed; indirect observations | Behind the glass | official |
| hw06 SA 2 Three problems and algorithms | evaluation–forward/backward; recognition–Viterbi; learning–Baum–Welch | Which model wrote it? (and the two before) | official |
| hw06 SA 3a What does Baum–Welch learn? | A, B and π | Re-estimate, repeat | official |
| hw06 SA 3b Why is it EM? | alternates expected state distribution given O and model / re-fit model to it | Count what you cannot see | official |
| Sample midterm Q9 meaning of $p_b(2,3)$ | Pr of $o_2..o_{T-1}$ given state 3 at time 2 | What p_b(2, 3) means | worked (no key) |
| Sample midterm Q10 Viterbi on even-indexed observations only | emission factor 1 on odd t, rest unchanged | Only every other day counts (live toggle) | worked (no key) |

Plus 24 new questions (T/F with a twist, short answers, one worked forward cell) for the reading
sections and slides 3–4, 21, 23–27, 30–33, marked "worked answer, not the official key".
Homework-style hand computation: the **cell checker** (last step) checks α / p_F / p_V / p_b / γ /
Pr[O|λ] for any day and state against the live trellis, under any λ and diary the student enters,
and recognises three typical slips (p_F vs α, summing instead of max).

## Reading coverage (SLP3 Appendix A; rows follow READING_NOTES.md)

| Reading item | Grain | Source | Where in the map |
|---|---|---|---|
| Eisner ice-cream task, 2799 climatologist, one symbol per state | exam | §A.2, Fig. A.2 | Step 1 body; model zone; diary on the floor |
| Fig. A.2 parameters (π .8/.2, A, B) | exam | Fig. A.2 | model zone, editable; preset "Eisner · SLP3 Fig. A.2" |
| Segmental / semi-HMM footnote | go deeper | §A.3 fn | "O on the ground, Q in the air" deeper |
| Pr[O \| Q] = .008 for HHC, Pr[Q] = .192, joint .001536 | exam | Eq. A.6–A.9, Figs A.3–A.4 | "If you knew the weather", "Weather has a price too" (E bar + yellow path) |
| Sum over 8 paths = .028562; path table | exam | Eq. A.10 | "Add up every story": 8 live bars + sum bar |
| n^T vs O(n²T), DP folds prefixes | exam | §A.3 | "Why that cannot scale" (log bars), "Fold the paths into a lattice" |
| α definition, recursion, termination; Fig. A.5 numbers .32/.02/.0404/.069 | exam | Eq. A.11–A.12, Figs A.5–A.7 | forward tier, "Forward …", "One cell, two arcs", cell log |
| α includes current symbol vs lecture p_F | exam (notation) | §A.3 | step "Two ways to write a forward cell", dock toggle, hover cards, checker hints |
| Zero transitions remove terms (Fig A.6) | go deeper | Fig. A.6 | "Hills, not the mountain" deeper (zero stays zero) and λ editor |
| Decoding = best whole sequence; emission-only objective drops the prior; joint = posterior argmax for fixed O; per-day posterior is a different objective | exam | §A.4 | "Three ways to ask 'which weather?'" (diary "1"), posterior bars, 8-day diary disagreement |
| Viterbi recursion, backpointers, backtrace, Figs A.8–A.10; .0384 (book .038 rounded) | exam | Eq. A.13–A.14 | Viterbi tier, "Max instead of sum", "Follow the pointers home" |
| Book prose says HHH, numbers give HCH | flagged | §A.4 | "Follow the pointers home" deeper |
| Viterbi ≈ minimum edit distance; independent discoveries (Kruskal) | go deeper | §A.4, Hist. notes | "Follow the pointers home" deeper |
| Backward β (excludes current emission), base, recursion, total | exam | Eq. A.15, Fig. A.11 | backward tier, "Start from the end" (lecture p_b, β in hover) |
| Σ α β = L at every cut; never mix conventions | exam | Eq. A.21 | "Any day, the same total" (cut slider) |
| ξ (not-quite-ξ then divide), Fig. A.12 | exam | Eq. A.17–A.22 | "Expected steps: ξ" (expected-transition matrix) |
| γ = αβ / L, Fig. A.13 | exam | Eq. A.25–A.27 | posterior bars, "Expected days: γ", checker |
| M-step for A (through T−2) and B (all days), π from γ₀ (lecture) | exam | Eq. A.23, A.24, A.28, Fig. A.14; slide 31 | "Re-estimate, repeat" (live matrices, true-model ticks) |
| Iterate, monotone likelihood, local optimum | exam | §A.5; slides 30, 32 | "The likelihood only climbs", "Hills, not the mountain" |
| Initialisation matters; speech fixes structure by hand, trains B and allowed A | exam | §A.5 | "Hills, not the mountain" body + deeper |
| Visible training example 332/HHC, 112/CCC, 123/CHH → π (1/3, 2/3), stay 2/3, B_C (.6,.4,0), B_H (0,.25,.75) | exam | §A.5 p. 11 | "Count what you can see" (data = three pages, weather visible), page table in panel |
| Hidden-state version of the same pages | go deeper | §A.5 | same step with "Weather visible" off (live EM) |
| Markov chain definition, rows and π sum to 1, π = 0 means never first | exam | §A.1, Eq. A.1 | "Tomorrow depends on today" |
| Fig. A.1a chain; Ex. A.2 HHHH .0216, A.3 CHCH .0007 | exam | Fig. A.1a | chain zone + two bars |
| Fig. A.1b bigram word chain; tagging uses tagged corpora | go deeper | Fig. A.1b; ch. 18 | chain step deeper; "Count what you can see" deeper |
| Output independence; observations still marginally correlated | exam | Eq. A.4–A.5 | "Two assumptions" |
| Book notation Q (state set), N, V, λ = (A, B) | exam (notation) | §A.2 | "Five symbols" deeper |
| Three problems named likelihood / decoding / learning; Rabiner, Ferguson | exam | §A.2, §A.6 | Three questions chapter |
| Markov 1913 (Pushkin); Baum et al. at IDA; Baum 1972; Dempster–Laird–Rubin 1977 | go deeper | Hist. notes | chain deeper; "Count what you cannot see" deeper |
| Jelinek 1997, Rabiner–Juang 1993 on speech training | left out | Hist. notes | bibliographic only |
| Sankoff 1972, Reichert 1973, Forney 1973 by name | left out | Hist. notes | the short list in the Viterbi deeper suffices |
| Pooling several sequences, never joining records with a transition | go deeper | §A.5 | "The lattice re-tunes itself" deeper; sim pools for the three pages |
| Slides 3–4 environment kinds (FSM / Markov / HMM) | exam | slides | "What kind of environment?" with FSM toggle |
| Slides 11–12 applications and questions; slide 15 examples | exam | slides | "Questions a hidden world asks", "How likely is this diary?" deeper |
| Slide 29 Old Faithful EM animation | text only | slide 29 (Wikipedia) | "Count what you cannot see" deeper. No data offline; not reproduced |
| Slide 27 "optimal models never unique due to permutations"; "maybe more than one O" | exam | slide 27 | "Hills, not the mountain" (label swap asserted in sim), "The lattice re-tunes itself" deeper |

## Review passes

**Pass 1** (first full build, 36 light steps; contact sheets sheet-light-01…04 looked at one by one):
- Page error `toPrecision() argument must be between 1 and 100`: `fmt` passed to `.map` got the
  index as its precision. Fixed (`map(x => fmt(x))`); walkthrough then loaded all 36 steps.
- Trellis tiles and plinths rendered mid-grey (key light from above, front faces dark), i.e. the
  "large grey blocks" fault. Added `src/paper.ts` (local shader patch, after map 19's idea): +z faces
  render as flat paper in their own colour, sides keep shading and the hairline.
- Long values (3.7×10⁻⁴) overflowed their tiles and collided. Values now shrink to fit the tile.
- Forward / backward / Viterbi steps opened on empty tiles ("?") before play: drive steps now open
  with the first column computed (fill 2) and play from there.
- Chain zone in FSM mode drew a 23-unit bar (P = .1 under deterministic arcs, scaled by .0216).
  Scaled to the larger of the two.
- Posterior bars stood in front of the diary tiles and hid their labels; moved forward (z 11.8),
  lowered. Fence title chips were clipped at the left edge; clamped.
- "Three ways…" body printed raw `argmax_Q`; rewritten in KaTeX. Its view now includes Viterbi.
- "The total, two ways" and "The lattice re-tunes itself" framed two far-apart zones and came out
  small; reframed on the trellis (hot words still jump to the sum bar and the likelihood curve).
- Dock status line overflowed; the per-day posterior suffix now appears only where it is taught.

**Pass 2** (full rerun light + night, 72 captures, plus `review/tools/interact.mjs`: 21 captures of
hover, dock buttons, sliders, λ edit, diary box, checker, Baum–Welch scrubbing, orbit, zone jump,
night, quiz, 1280 × 720; sheets in `review/shots/sheet-*.jpg`, log in `review/interact/log.txt`):
- Overview: trellis not dominant enough and the zone pills clipped at both edges. Side zones moved
  in (model −43, chain −46/−22, Baum–Welch 39), camera lowered to [0, .5, 1]; all five numbered
  pills and the route now fit, the grandstand is the central and tallest object.
- Matrix bars with value 0 rendered as black squares (the engine darkens `custom` blocks by value).
  Bars now carry their value in height only; every matrix got a name label and H / C row labels.
- "Weather visible" only added a caption: the matrices still showed EM. They now show the counted
  model (π 1/3, 2/3; stay 2/3; B_H 0, .25, .75; B_C .6, .4, 0) and hard counts; the dock says so.
- The likelihood curve's future iterations were white ghosts on paper; now pale hue.
- The sum-of-paths bar was a blank white block; now light hue with its value tag.
- Checker printed "α(1, = …" (label built by string surgery); names are now built explicitly.
  Logged checks: α(1,H) = .0404 correct; .202 flagged as p_F; p_V(2,H) = .0404 flagged as a sum
  (true .0384); p_b(2,H) on 3 1 3 = .4.
- Status line with the every-other-day toggle now says Pr[even-day O | λ].
- Remaining, accepted: the enumeration steps ("If you knew the weather" … "Add up every story")
  frame the path bars and the forward tier together, so the 8 bars are small (labels readable);
  hot words zoom either.
- errors.txt: no errors (light and night); interaction run: no browser errors.

**Pass 3** (after the orchestrator's review; full light + night rerun, 74 captures, interaction run):
- Notation: lecture p_F is now the default on the forward tiles (T + 1 columns, base π, last column
  sums to Pr[O|λ]), in the formula chip, cell log, hover card and checker default. Dock select
  "Forward tiles: Lecture p_F / Book α (SLP3)". New step "Two ways to write a forward cell" states
  α = p_F·b once; "Sum and max, side by side" switches to α and says why (p_V includes the count, like α).
  Viterbi has no offset (p_V = SLP3's v), so it has no toggle; the checker now asks p_V(t, i), t = 1..T.
  `sim/check.ts` extended to both conventions: 1367 checks passed. Hand numbers asserted:
  p_F(1,·) = (.202, .138), p_F(2,·) = (.05874, .05066), p_F(3,·) = (.0166306, .0119314).
  An error caught by that check: my first text gave the last p_F column as SLP3's α values; fixed.
- Framing: day spacing capped at 5.2 (was 7.2) and tiles enlarged, single-tier steps reframed (the
  tier now spans ~85% of the frame width at 3 1 3), value labels up to 24 px. Not-yet-computed cells
  are flat paper-thin cards with only the hairline, no "?" (gauges and values appear when computed).
  A regression found while checking this (tile depth moved, gauge bars hidden inside the tiles) was fixed.
- Baum–Welch: "Re-estimate, repeat" now says why learned ≠ true (small sample, EM maximises this
  diary's likelihood, local hill; −62.48 vs −67.32), and "Hills" says the best restart is further from
  the truth. I checked all 25 starts: none lands closer to the true A than the fixed start (higher
  likelihood goes with a_CC → 0), so the default stays the fixed start.
- Interaction log: checker p_F(1,H) .202 correct; .0404 flagged as α; α(1,H) .0404 correct; p_V(2,H)
  .0404 flagged as a sum (.0384); p_b(2,H) .4 correct; Pr[O|λ] .028562 correct.

## Engine requests

- A per-map unit label for the header brand (it is hard-coded "Unit 4"; patched from `main.ts`).
- Front-face lighting for standing (`plane: 'xy'`) blocks: they render grey under the top key
  light. Patched locally in `src/paper.ts` by wrapping the material's `onBeforeCompile`.
- A public label/annotation pass (overlay replaces the private `paint`, as map 04 does).
- Value labels that shrink to fit their cell (done locally in the overlay).

## What I am unsure of

- **Notation.** Resolved after review: lecture p_F everywhere by default, Book α by toggle. The one
  remaining seam: on "Sum and max, side by side" the forward tiles are set to α, because p_F and
  p_V are offset by one emission and would not compare cell for cell; the step says so.
- **SLP3 §A.4 names HHH as the best sequence for 3 1 3; its own numbers give HCH (.0128 > .009216).**
  The map says so. The film's report found the same.
- The π update (π_i = γ₀(i)) is the lecture's (slide 31); SLP3's Fig. A.14 re-estimates only A and B.
- The fixed EM start on the 60-day diary stops at −62.478, below the best of 24 random starts
  (−60.904). Both are *above* the log-likelihood of the true generating model (−67.317): with 60
  days, maximum likelihood fits this sample better than the truth. That is correct behaviour, but a
  student may find "learned beats true" surprising; the map shows the true-model ticks on A and B
  without dwelling on it. The fixed start also ends with low self-transitions (a_HH .19, a_CC .39
  against the true .6, .5): a different hill, which the "Hills" step is about, but a student who
  compares A to the ticks at iteration 60 sees a poor match. Checked after review: no start lands
  closer to the truth. The higher the likelihood, the further A drifts (the best start, −60.904,
  has a_CC ≈ 0). So the default stays the fixed start, and "Re-estimate, repeat" and "Hills" now say
  why (small sample, EM maximises this diary's likelihood not closeness to the truth, local hills).
- Old Faithful (slide 29) is mentioned in text only.
- Sample-midterm Q9/Q10 answers are mine (no official key).
