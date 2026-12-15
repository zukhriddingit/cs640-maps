# 07 · Optimizing finite MDPs — map notes

**Organising sentence.** Value is built upward: one gridworld is the ground, every sweep of the Bellman backup lays a new storey of values on the last, and each new cell is computed by a one-step lookahead reaching down to its neighbours one storey below. Two towers (value iteration on the left, policy iteration on the right) share that lookahead, Rₛᵃ + γ E[v(Sₜ₊₁) | Sₜ = s, Aₜ = a], which stands between them as the landmark.

Dominant axis: vertical (iterations stack upward). Family hue amber `#B5731C`. Header label overridden to "Unit 2".

## Zones

| # | Zone | Where | What stands there |
|---|---|---|---|
| 1 | One-step lookahead | centre (landmark) | root sphere (max / Σπ / argmax), four action spheres, 3 × 3 neighbourhood of next states with probability-weighted branches, the shelf of four q bars titled with the expression itself (hoverable) |
| 2 | Policy → MRP | front | editable 5 × 5 gridworld with policy arrows (white tiles; exits carry an amber band, vermilion if negative, and an “exit +1” caption); π(a\|s) as an n × 4 table of white cells each holding an amber bar of height π(a\|s); P^π (22 × 22 share grid); R^π (signed column); (I − γP^π)⁻¹ (count grid, flagged when singular) |
| 3 | Value iteration | left | tower of storeys v₀, v₁, …, roof v* (or v_π); greedy arrows on each storey, flips in amber; backup tent from the selected cell; contraction funnel (two runs from ±30, dashed γᵏ envelopes) |
| 4 | The book’s worlds | back, smaller (a quieter wing) | Fig. 4.1 tower (k = 0, 1, 2, 3, 10, ∞); Jack’s π₀…π₄ slabs and v_π₄ terrain (white, height = value); gambler ribbons (sweeps 1–3 white, v* amber) and stakes (white) |
| 5 | Policy iteration | right | one storey per policy π₀…π₅ with its values and arrows, evaluation-sweep bars (amber once evaluated, white before); GPI board with the real (v, π) path |

Zones are numbered in the order the lecture first visits them (lookahead step 2, policy → MRP step 4, value iteration step 7, the book’s 4 × 4 grid step 9, policy iteration step 18). In the overview a dashed amber route with chevrons runs 1 → 2 → 3 → 4 → 5 along the floor.

## Architecture

- `src/model.ts` — the MDP (grid kinds, exits paid on entry, slip split sideways, bounces), q / backup, greedy with incumbent kept on ties, sweeps (two arrays, in place, random single states) with partial sweeps, sweeps to Δ < θ, P^π / R^π / Gauss–Jordan inverse, policy iteration with warm or cold evaluation, truncated policy iteration and its GPI path, the gambler. Everything on screen is computed here, live, from the grid the student edits.
- `src/scene.ts` — builds every block, path, note and arrow from the state; `src/overlay.ts` replaces the engine’s label pass (cell values, arrows, the lookahead’s operator/chips/probabilities, the expression chip registered as a pick target, funnel envelopes, GPI board, axes, zone chips, locator plan); `src/main.ts` — dock widgets per place, panel extras (grid editor, sweep log, VI vs PI table, truncation table, cost table, sweep checker), hash state (all numbers plus the edited grid), redraw diffing; `src/study.ts` tour; `src/quiz.ts` questions.
- `sim/solve.py` (numpy) is the independent reference: Harbour grid VI/PI, slide-21 brute force (expectimax) for i < 4, slide-22 bound, contraction ratio, visits matrix = Σ(γP)ᵗ, Fig. 4.1 values and Ex. 4.1/4.2, gambler (v(50) = 0.4, stake 50 at 50), Jack’s car rental (policy iteration, five policies). Writes `data/reference.json` and `data/jack.json` (Jack is too slow to run live; the map animates its trace).
- `sim/check.ts` compares the TypeScript model with the reference: **40 checks passed, 0 failed** (re-run after the last change).

## Tour

29 steps × 45 s ≈ 22 min.

| Chapter | Steps |
|---|---|
| 1 The question | Build value upward · Optimal value, one step at a time · The common subexpression |
| 2 Policies and their values | A policy is a table · MDP + policy = MRP · Best at every state at once |
| 3 Iterative policy evaluation | Turn the equation into an update · Two arrays or one · The book’s 4 × 4 grid |
| 4 Why not just solve it? | Expected discounted visits · What does the solve cost? |
| 5 Value iteration | Value iteration: start from zero · One cell, real numbers · vᵢ is the best i-step return · How far from v*? · Two starts, squeezed together · Act greedily · The gambler |
| 6 Policy iteration | Judge the policy, then redraw it · Why improvement never hurts · Warm starts · Fewer iterations, more work each · Jack’s car rental · Stop evaluating early · Two processes, one goal |
| 7 When does DP apply? | Asynchronous DP · Efficiency and the curse of dimensionality · What DP needs · Check your own sweep |

## The instructor’s questions

| Question | Answer (short) | Step | Status |
|---|---|---|---|
| Sample midterm Q7: meaning of Rₛᵃ + γE[vᵢ(Sₜ₊₁) \| Sₜ = s, Aₜ = a] | one-step lookahead value of a in s: expected reward plus γ × probability-weighted value of the next state under vᵢ; VI takes its max, PI its argmax | The common subexpression | worked answer, not the official key |
| HW4 T/F 3: optimality equation averages over policy actions | False (that is the expectation equation) | Optimal value, one step at a time | official |
| HW4 T/F 4: policy evaluation = iterative computation from the Bellman equation | True | Turn the equation into an update | official |
| HW4 T/F 5: improvement = greedy w.r.t. current value function | True | Judge the policy, then redraw it | official |
| HW4 T/F 6: VI requires full evaluation before each improvement | False | Stop evaluating early | official |
| HW4 P1: policy from q*; why simpler than v* | argmax over actions; v* needs transition probabilities | Act greedily | official |
| HW4 P2: describe policy evaluation | fixed-horizon values from zeros, extend horizon by one step with the policy’s action distribution; VI with expectation over actions instead of max | Turn the equation into an update | official |
| HW4 P3: what is VI, how does it differ from PI | from an initial estimate, optimise one step at a time; optimal values from better actions rather than optimal ones; slower than PI | Fewer iterations, more work each | official |
| HW5 T/F 1: without a model, state values suffice for a good policy | False | What DP needs | official (belongs to lecture 08; one-line link here) |

No problem set in `materials/` asks for a numeric sweep (hw4 and hw5 read in full; practice problems 1–5 searched for value/policy iteration, policy evaluation, sweep and Bellman, no hits); the hand-computation checker is built anyway, on a 3 × 3 grid sized for paper and on the book’s 4 × 4.

Quiz: 42 questions (9 instructor questions above; 33 written for the map, marked “worked answer, not the official key”), each linked to its step.

## Reading coverage (Sutton & Barto ch. 4, against `READING_NOTES.md`)

| Item | Grain | Source | Where in the map |
|---|---|---|---|
| Joint law p(s′, r \| s, a) vs the slides’ Rₛᵃ and transition probabilities | exam-grain (said once) | ch. 4 opening, (4.1) | Optimal value… (go deeper) |
| Expected vs sample updates; bootstrapping | exam-grain | §4.1, §4.8 | Turn the equation into an update (deeper); What DP needs |
| Four Bellman updates (vπ, v*, qπ, q*), q* with max inside | exam-grain / go deeper | §4.1, §4.4, Ex. 4.10, summary | Act greedily (deeper) + quiz |
| Correction: v_π at the next state in slides 11–13 | exam-grain | §4.1 | MDP + policy = MRP (deeper) |
| Action-value policy iteration (Ex. 4.5) | go deeper | §4.3 | Why improvement never hurts (deeper) + quiz |
| Policy improvement theorem, its proof, strictness, equality ⇒ optimality | exam-grain | §4.2 (4.7)–(4.9) | Why improvement never hurts (bars vs v_π line, live) + quiz |
| Stochastic policies: split only among maximisers | exam-grain | §4.2 end | Why improvement never hurts (deeper) |
| Ties / Ex. 4.4 cycling bug; keep incumbent | exam-grain | §4.3, Ex. 4.4 | Judge the policy (deeper); model keeps incumbent |
| ε-soft policy iteration (Ex. 4.6) | go deeper | §4.3 | Why improvement never hurts (deeper) + quiz |
| Iterative policy evaluation, convergence conditions, Δ < θ | exam-grain | §4.1 (4.5) | Turn the equation into an update (live tower, sweep log) |
| Two arrays vs in place; order matters | exam-grain | §4.1 | Two arrays or one (live, counts per order) |
| Policy iteration algorithm, finitely many policies | exam-grain | §4.3 box | Judge the policy… (live tower) |
| Warm start of evaluation | exam-grain | §4.3 p. 80 | Warm starts (warm/cold bars, toggle) |
| Value iteration (4.10), stopping rule, greedy output | exam-grain | §4.4 | Value iteration: start from zero; Act greedily |
| Truncated / modified PI; VI = one sweep of evaluation | exam-grain | §4.4 | Stop evaluating early (m = 1…∞ table, GPI path) |
| Fig. 4.1 values, greedy arrows at k = 3 already optimal, Ex. 4.1 (q = −1, −15), Ex. 4.2 (v₁₅ = −20) | exam-grain | Ex. 4.1, Fig. 4.1 | The book’s 4 × 4 grid (tower; hover q’s) |
| Gambler: setting, Fig. 4.3 (sweeps 1–3 and final, stakes), ties, Ex. 4.9 p_h = .25/.55, stake 0 excluded | exam-grain | Ex. 4.3, Fig. 4.3 | The gambler (slider for p_h) |
| Jack’s car rental: setting, Fig. 4.2 (π₀…π₄, value surface), Ex. 4.7 | exam-grain (setting, 4 improvements) / go deeper (Ex. 4.7) | Ex. 4.2, Fig. 4.2 | Jack’s car rental |
| Asynchronous DP, every state infinitely often, backgammon 10²⁰, no guaranteed saving | exam-grain | §4.5 | Asynchronous DP (random order live) |
| GPI: two processes compete and cooperate; joint stability ⇒ optimality | exam-grain | §4.6 | Two processes, one goal (real path on the board) |
| Efficiency: polynomial vs kⁿ; LP ~100× smaller; millions of states; no universal winner PI vs VI; curse of dimensionality | exam-grain | §4.7 | Efficiency…; Fewer iterations… |
| Historical attribution (Bellman, Howard, Puterman & Shin, Bertsekas) | go deeper | §4.8 notes | Two processes (deeper), Asynchronous DP (deeper) |
| Minsky, Andreae, Werbos, Williams & Baird, LP references | left out | §4.8 notes | — (not examinable at this grain) |
| Ex. 4.7 with the shuttle and parking charge, solved | left out | Ex. 4.7 | described only; not recomputed |
| Undiscounted asynchronous subtleties; quantisation of continuous spaces | left out | §4.5, §4.7 | one clause in What DP needs (deeper) |

Slides covered in order: 1–2 (overview), 3–6, 8–10, 11–14, 15–16, 18, 19, 20, 21, 22, 23, 25–26, 27–28, 29, 30, 31. Lecture 06 material is recapped in one step (MDP + policy = MRP; the linear solve).

## Review passes

Screenshots: `review/shots/` (every step, light and night, contact sheets) and `review/interact/` (hover cards, single backups, editor, checker, γ = 1, funnel, PI and GPI controls, gambler, Jack, orbit, zone click, quiz, hash restore, 1280 × 720). Script: `review/tools/interact.mjs`.

**Pass 1 (first full render)** — found and fixed:
- Custom-quantity blocks with value 0 rendered nearly black (engine scales brightness by |v|): gambler ribbons, the stake row, the lookahead spheres. All now pass values of 1 and carry the number in height/tint closures.
- Large grey/beige blocks: walls were a beige third colour, the π matrix and GPI board were standing walls that read grey. Walls are now white and tall; π(a|s) is a flat table of amber bars; P^π, R^π, the inverse and the GPI board lie flat and are viewed from above.
- Tower storeys overlapped and every storey was captioned: spacing 3.7 → 4.3, lower camera, only the top two storeys captioned, storeys shown reduced to v₀, v₁, …, v_{K−1}, v_K with a “⋮ n more” note; no arrows on v₀ (all ties).
- The midterm expression was off-screen in its own step: it is now the title of the q-bar shelf, larger, clamped inside the frame, and registered as a hover target that opens the best action’s arithmetic.
- q bars were scaled by the whole grid’s peak and were tiny; now scaled by their own four values.
- Night mode: captions on light signed cells were light-on-light; caption ink now follows the block’s quantity.
- Raw `R_s^a`, `π_{i+1}` in takeaways and bodies; now KaTeX or Unicode subscripts. MRP equation overflowed the panel; shortened to p^π = Σ π(a|i) Pr[j | i, a].
- Gambler ribbons occluded each other (v* in front); now sweep 1 in front, v* at back, stakes low in front. Gambler moved behind the GPI board so the PI tower no longer hides it in the overview.
- Funnel gap text collided with the hint bar; moved up. Front zone was clipped in the overview; moved and re-padded.

**Pass 2 (after fixes, plus interaction captures)** — found and fixed:
- The γ = 1 demonstration was wrong with slip 0.2 (slipping always escapes, so the inverse exists): the step now says to set slip 0 too; the empty inverse is flagged with a vermilion dashed outline; verified in `12-gamma-one-singular.jpg`.
- Stepping single backups left the lookahead on the same state; it now follows the state just backed up.
- Checker flagged only the first wrong cell on the tower; all wrong cells now get a vermilion dashed outline on the matching storey.
- Lesson changes reloaded the harbour preset, discarding the student’s edits; edits now persist across lessons (Reset reloads the preset), and the hash restores them (`11-hash-restored.jpg`).
- Jack: dimming the unselected slabs left blank white boards; all slabs stay coloured and the selected one gets a yellow outline; axis text moved off the terrain.
- Compare/efficiency views had an empty, dimmed middle; the lookahead now stays lit between the towers.
- Hover cards used `R_s^a`/`v_5`; now Rₛᵃ, v₅.
- Chevrons on large cells sat on the cell edge and overlapped the neighbour’s; moved inward, outlined in white. MDP-grid arrows shortened.

**Pass 3 (orchestrator polish: light sheets 01 and 03, 1280 × 720)** — found and fixed:
- Overview had no reading order: zones renumbered in lecture order and joined by a dashed amber route with chevrons (drawn under every label, like map 04’s). Camera raised to 45° so the floor route and the back wing read.
- Towers are the dominant group: storeys wider (7.5 → 8.5) and further apart (4.3 → 4.6). The book’s worlds moved back (z −24 → −37), drawn smaller (Fig. 4.1 cells 1.25 → 1.05, Jack 0.38 → 0.30, gambler 12 → 10 wide, lower stacks) and pulled in behind the lookahead so the gambler no longer hides behind the PI tower.
- 1280 × 720 overview: zone chips are kept above the dock (measured from the DOM) and pushed apart vertically when they would overlap; chip type drops to 16 px on a narrow stage; the overview dock keeps one row (policy and grid only; γ, slip and step reward stay at the grid steps), so the front row is no longer under the dock (`interact/01-overview-1280.jpg`).
- Tan / brown fills removed. Grid exits are white with an amber band (vermilion for a negative exit) and an “exit +1” caption. π(a|s) is white cells with an amber bar whose height is the probability (step 6: one bar per row on white, not a stack of brown cubes). Jack’s v_π₄ terrain, gambler sweeps 1–3 and the stake row are white with height carrying the number; the gambler’s v* ribbon, evaluation-effort bars and the best action sphere use a lighter amber (#E2A040) so lit sides do not read brown.
- “Fewer iterations, more work each” / “Efficiency…”: the framing itself was whole (direct load and `interact/02c-compare-arrived.jpg`); the cut in `shots/…/step-22.jpg` was the camera still flying. Headless software rendering draws ~3 frames a second and the engine caps a frame at 0.1 s, so a 0.82 s flight takes ~3 s, longer than the shot tool’s 1.9 s wait. Padding raised 1.12 → 1.18 so the k = … tags have margin.
- Gambler axis labels (“capital 1”, “99”, p_h) were placed off-screen in front of the stakes; moved to the stake row’s front edge. Gambler view re-padded so the ribbon labels fit on the right.

**Still open after pass 3:**
- Fig. 4.1 storeys (book’s 4 × 4 step): at 1440 × 900 the cells are ~40 px, so the one-decimal value and the greedy arrows overlap on each cell; hover reads them cleanly. Unchanged from pass 2.
- Steps reached by a long camera flight may still be captured mid-flight in `shots/` (see above); in a browser with a GPU the flight lands in under a second.

## Engine requests

1. A supported way to set the unit label (the `.brand` text is overwritten here, as in maps 04 and others).
2. A supported overlay hook (this map replaces the private `paint` through a cast, like map 04), and a way to register pick targets for overlay labels with an index.
3. Custom-quantity brightness follows |v|/peak, so white blocks must be fed values of 1; an option for “tint only” would remove the trick.
4. Signed ramp is light in night mode while `rest` is dark; maps need to know which ink to use on which block.
5. Vertical (`plane: 'xy'`) blocks render grey because their faces are side-lit; worth noting in the README.

## Doubts

- Gambler: the book’s figure shows 32 sweeps; this in-place run reaches Δ < 10⁻¹⁰ in 19 sweeps (different sweep order and stopping rule). Its curves match the book’s shape and v(50) = 0.4.
- Jack’s car rental: cars above capacity are clipped and Poisson tails are lumped at the limits (as the reading says); my policy-iteration trace gives five policies like Fig. 4.2, but individual boundary cells may differ from the printed figure.
- Fig. 4.1 values are displayed to one decimal; the book prints −1.7 where the exact value is −1.75 (displayed here as −1.8). Hover cards give three decimals.
- Harbour grid: the warm start sometimes costs more sweeps than a cold start (second evaluation: 45 warm vs 30 cold) because the first improvement changes many arrows; the step says so rather than claiming warm starts always help.
- Truncated PI with m = 1 stops after 21 sweeps whereas plain value iteration stops after 20; the stopping rules differ (policy stable and Δ < θ vs Δ < θ).
- Sample midterm Q7 has no official solution; the answer is mine.
