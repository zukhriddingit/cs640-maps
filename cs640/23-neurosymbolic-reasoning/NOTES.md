# Lecture 23 · What did the checker actually see?

[Open the offline map](review/map.html) in Chrome or use this directory’s index.html through the shared Vite site. Use **Check yourself** for the four instructor questions first. Each answer has an Explore button. Use **/** to find a term, drag to orbit, right-drag to pan, scroll to zoom, click to pin and press **F** to reframe. Escape returns. Space plays or pauses. Arrows step. The miniature returns to the whole table. Reset restores every experiment.

## The proposal and feedback loop

Follow the [overview](review/final/light/step-01.jpg) from left to right. A six-input neural proposer rises through eight hidden units to three midpoint probabilities. The high span carries a proposal to the upright geometry construction. The return curves through the proof reviewer below. The two side stations are the Hanoi state graph and the agent loop. Each of the five names is a target. The loop depicts a recurring strategy across separate experiments. The informal reviewer grades a Hanoi argument. The geometry experiment uses its own symbolic rules.

The underlying positions stay fixed. The five main structures recede to faint silhouettes during close-ups. The little plan view locates details that would be outside the camera frame. Secondary experiments, including the Othello board, benchmark rows and search tree, occupy lower levels and appear on focus. This keeps the overview readable. Use the tour or index to reach these studies.

White faces on warm paper carry ink numbers. Rust bars share a zero baseline for each comparison. [Hanoi lengths](review/final/light/step-05.jpg) run from 1 through 511 on one linear scale. The first few are hairlines at this zoom, so the strip prints every number. Gauges run along the lower edges of individual cells. Hidden activations extend left or right of zero. A small vermilion flag marks a failed check. Othello pieces retain their black and white sides, and a dot in the permissions experiment means absent. Night mode follows the dark rest material in DESIGN.md and brightens the rust marks for contrast.

Hover for values, units and inputs. A neural wire gives the actual product. Pin a cell to inspect or frame its dependencies. Tiny captions disappear as the camera recedes. The index searches titles, terms, sources, prose, takeaways and deeper explanations.

## Tour and slide audit

36 stops at 40 seconds each give **24 minutes** at 1× before free play or practice. The clock sweeps the selected data. Replay, board state, repair, deduction rounds, network training and search visits also advance with time. Controls preserve the experiment as you move between stops. The URL encodes chapter, step, selection and the run parameters. Comparison cursor positions, camera orbit and practice answers are transient.

| Chapter | Stops | Clock | Lecture and experiment |
|---|---|---|---|
| What earns a reward? | 1–3 | 00:00–02:00 | Slides 1–6. R1-Zero, rule components, apparent reflection, SFT, advantages and costs. |
| Can it carry out the plan? | 4–12 | 02:00–08:00 | 8–14. Shojaee, explicit algorithm, octopus and grounding, Othello legality and board probes. |
| Who checks the checker? | 13–22 | 08:00–14:40 | 16–23. Informal verification, incentives and self-correction, labels, training and evaluation. |
| The missing construction | 23–28 | 14:40–18:40 | 25–28. Geometry, neural guesses and symbolic checks, NP analogy and MCTS. |
| Give the agent feedback | 29–33 | 18:40–22:00 | 29. Crawshaw’s definition, permission failure, cost, tools, conventions, review and isolation. |
| What counts as a guarantee? | 34–36 | 22:00–24:00 | 30–35. Scaling, contest timeline, Mathpocalypse, selected results, Lean, search and verification. |

Slides 7, 15, 24 and 36 are transitions. The radical, island emergency and long proof examples are summarized. The local models illustrate the mechanisms. They do not train an LRM, run an Olympiad prover, execute Lean or call external tools. In particular the claims on slides 31–34 about 2026 competitions, open problems, matrix bounds and proof lengths are attributed to the deck and **unverified**. They are background for the question about guarantees.

## Practice 5

All four prompts are transcribed at the front of the 37-question set. There is no official solution for these in the supplied set. The UI marks the responses as worked answers. The remaining 33 questions are original true/false or short-answer practice linked to the map.

| Prompt | Worked answer and experiment |
|---|---|
| T/F 5 | **False.** A correct conclusion can hide a missing step. At 13 the claimed count is right while the recurrence omits the largest transfer. |
| T/F 6 | **True.** AlphaGeometry’s language model suggests a useful point, line or circle. At 23 remove D, propose D and compare deductions. The rules justify the proof. |
| Problem 2 | Supplying the recursion helped little overall and collapse came at about the same complexity. Compare the slide markers at 10. Executing and checking the plan remained hard even when discovery was taken care of. |
| Problem 3 | A missed error can earn reward, block repair, encourage exploitation and be recycled into training. At 14 switch on Blind spot and request the repaired draft. The loop already accepted the faulty one. |

## Reading coverage table

Numbers refer to global stops above. This follows the order of the film’s READING_NOTES.md, splitting grouped results to show the deliberate omissions. “Exam-grain” includes practice and the default lesson. “Go-deeper” includes inspectable details and optional experiments. Shojaee, Shao, Trinh & Luong and Crawshaw refer to the four full extracts in content/cs640/readings/23-neurosymbolic-reasoning. Results and historical assessments belong to those sources.

| Source and section | Item | Level | Stop and object or reason |
|---|---|---|---|
| Shao §§1, 2.1.1 | AIME/HMMT saturation, open problems, generation–verification gap, cheap counterexample vs solving | exam-grain | 13–14 draft and reviewer. Effort proxy in 13 deeper. |
| Shao §2.1.1, A.2, Eqs 1–2 | Analysis of X,Y against rubric, boxed grade, fatal/minor/complete, gated agreement vs additive R1 | exam-grain | 2 rule, 15 reviewer, turn Format off. |
| Shao A.2 | Even citations need justification, expected product and half-credit example | go-deeper | 15 gate. Cells abbreviate expert and predicted scores to s and s′. |
| Shao §2.1.2, A.3, Eq 3 | A correct low grade for an invented reason, multiplying by meta reward | exam-grain | 16 reviewer, Invented and Meta. |
| Shao A.3 | Restatement, factual existence, analysis, expression, consistency, mixed defects, empty complaints, praise, downstream uncertainty | go-deeper | 16 rubric and quiz. The lab varies allegations and holds expression fixed. |
| Shao §2.1.2 | Meta-rated quality 0.85 to 0.96 at level score accuracy | go-deeper | 16 reviewer. Distinguish from proof success. |
| Shao §§2.2.1–2, A.1 | Initial proof reward, Solution Y, Self Evaluation Z, repair or admit remaining gaps | exam-grain | 17 writer. Compare Honest and Claim 1. |
| Shao Eqs 4–6 | Meta-weighted self-score, 0.76/0.24 mixture and honest half-credit example | go-deeper | 17 writer. The same proof earns 0.62 or 0.50 under the stated conditions. |
| Shao §2.3 | Independent analyses, majority per issue, k confirmations at the minimum, no issue, referral | exam-grain | 18 analyses, votes, validity and label. Change k or the panel. |
| Shao §2.3 | Reviewing is easier than discovering, rare defects, expert assistance to spot checks | exam-grain | 18–19 votes and training cycle. |
| Shojaee §§1–2 | Reflective traces, scarce demonstrations and checkable RL | go-deeper | 3 rule and draft. |
| Shojaee §§2–3, Fig 2 | Matched inference tokens, pass@k, MATH-500 vs AIME24/25, prior exposure, fixed puzzle rules | exam-grain | 7 standard and thinking. The visible bars are separately identified Hanoi accuracy. |
| Shojaee §§3, 4.1 | Human vs model direction, matched Claude and DeepSeek pairs, limitations of contamination inference | go-deeper | 7 comparison. |
| Shojaee §§4.1, 4.3, A.2, Fig 7 | Final answers vs thought lists, early success and overthinking, later success, near-total failure | exam-grain | 9 moves. Break a move to separate failures from the legal reference. |
| Shojaee A.2 | Clean assignments or lists, deduplication, simulator, first error, relative position vs absolute bins, sampling and unavailable traces | go-deeper | 4 and 9 moves. The lab checks lists directly. |
| Shojaee A.2 | Tokenizer identifier, temperature and parsing patterns | left out | Implementation specifics add little to the trace/answer distinction. |
| Shojaee §§4.2–5, Figs 1, 4–6 | Three regimes, matched-budget behavior, effort downturn short of budget | exam-grain | 8 accuracy and token rows. |
| Shojaee A.3–4, Figs 6, 13 | Different model thresholds and effort profiles, individual misses and means | go-deeper | 8 effort. No fabricated individual trials. |
| Shojaee Figs 3, 9–10 | Depth within vs across puzzles, 31 moves vs 11 crossings | exam-grain | 5–6 length and histories. |
| Shojaee §4.4, Fig 8 | Supplying pseudocode, discovery vs execution | exam-grain | 10 default and recipe. |
| Shojaee §4.4, Figs 8, 11–12 | Hanoi vs river first failure, nonmonotonic position, pooled spread, exposure conjecture, black-box limits | go-deeper | 10 default and recipe. Output length in 5. |
| Shojaee Figs 10–13 | Individual failure cutoffs, model-by-size scatter and standard deviations | left out | The direction and exceptions answer the conceptual comparison. |
| Shojaee §3.1, A.1.1 | Hanoi pegs, top disks, legal goal vs minimum, recursive triples, exponential depth | exam-grain | 4–5 and 9 graph, pegs, disks and moves. Select three disks for all seven triples. |
| Shojaee A.1.2 | Checker mirror, directions, empty target, slide vs jump, minimum | go-deeper | 6 Checker Jumping. A shortest two-pair history shows both move types. |
| Shojaee A.1.3 | Actor and agent protection in boat and on both banks, capacity and passenger side | exam-grain | 6 River. Three pairs cross in eleven trips. |
| Shojaee A.1.4 | Top-only relocation, empty workspace, interleaving, factorial states vs observed length | go-deeper | 6 Blocks World. AB/CD to DBCA with every intermediate state. |
| Shojaee A.1 | Additional one-pair checker, two-pair river, larger stack examples and related puzzle names | left out | One fully executable history per family covers the constraints. |
| Trinh & Luong, neuro-symbolic approach | Exhaust current rules, suggest auxiliary construction, close again, unbounded options | exam-grain | 23 and 26 triangle, proposal, facts. |
| Trinh & Luong, example figures and slide 25 | Midpoint, equal halves, shared side, SSS, corresponding angles and collinearity | exam-grain | 24 triangle and eight fact cells, rounds 1–5. |
| Trinh & Luong, neuro-symbolic approach | Fast/slow complementarity, chess comparison and condensed 109-step example | go-deeper | 26 proposal and deduction. The long competition proof is summarized. |
| Trinh & Luong, generating synthetic examples | Diagram generation, closure, backward dependency traceback as supervision | exam-grain | 25 inputs, hidden layer, midpoint probabilities and loss. |
| Trinh & Luong, diagram figure | One billion diagrams, deduplication to 100 million examples, nine million with new constructs | go-deeper | 25. The small local training set is labeled separately. |
| Trinh & Luong, opening chart and Pioneering mathematical reasoning | Timed IMO-AG-30, Wu, gold average, computer checks and scope | exam-grain | 27 benchmark. |
| Trinh & Luong, closing discussion | Chen’s readability assessment, bronze years, release and FunSearch | go-deeper | 27 benchmark. |
| Shao §§2.1, 3.1–2 | Verifier first, generator initialization, alternating improvements, expert labels | exam-grain | 19 reviewer, writer and panel. |
| Shao §§2.1, 3.1 | AoPS and refined V3.2-Exp drafts, expert tuples, SFT, meta objective, GRPO and rejection fine-tuning | go-deeper | 19 training sequence. |
| Shao §3.3.1, Fig 1 | CNML one-shot lead by category, partial credit, verifier voting and sampling | exam-grain | 20 three model rows. Hover for reported values. |
| Shao §3.3.1 | Problem counts by topic | left out | Unequal denominators are unnecessary for the per-topic comparison. |
| Shao §3.3.2, Fig 2, A.4 | Context limit, repair, stop criterion, Pass@1 vs Best@32, self-selection vs verifier measurement | exam-grain | 21 both rows, eight caps. |
| Shao §3.3.3, Table 1 | Parallel search, favor critiques, repeated refinement, unanimous stop vs expert judging | exam-grain | 22 search explanation. |
| Shao §3.3.3 | Pool and sample counts, IMO, CMO, Putnam, recognizing unresolved flaws | go-deeper | 22 contest results. |
| Shao §3.3.3, Fig 3 | ProofBench Basic/Advanced reversal and different human judges | exam-grain | 22 and 34 two comparison rows. |
| Shao Table 1 and Fig 3 | Problem IDs, full leaderboard and intermediate ranking values | left out | The reversal and who judged are the relevant distinctions. |
| Shao §§4–5 | Informal correction, formal statements, Lean and Isabelle, AlphaProof, informal sketches in DeepSeek-Prover-V2 and Seed-Prover | go-deeper | 35–36 proof premises and overview. The guarantee itself is exam-grain. |
| Crawshaw, Define Agent and Whiteboard programming | Autonomous command/result loop, C UTF-8 example, missing feedback | exam-grain | 29 tool calls and tests. |
| Crawshaw, Environmental feedback | Search and selective reads, patches, compiler, actual dependencies, regressions, logs, screenshots, review tools | exam-grain | 29–31 calls and feedback. |
| Crawshaw, cost discussion | Latency, token multiplication and cost forecast | go-deeper | 32 calls. The personal dollar amount is left out as anecdotal. |
| Crawshaw, GitHub App auth | Installation vs user, negative test, per-repository cost, relaxing the human requirement and supervision | exam-grain | 30 rights, output, excess, calls and tests. |
| Crawshaw, SQL conventions around JSON | Cookie data, generated constraints, joins, costs, inconsistent examples and comments | go-deeper | 31 tests and SQL practice item. |
| Crawshaw, Asset and debt | Maintenance by project lifetime, deletion and editing, friction and human understanding | go-deeper | 32 feedback. |
| Crawshaw, Why now | Repeated tool choice improves with training, dated model comparisons | exam-grain | 32 calls. |
| Crawshaw, What is next | Local authority and serial work, containers, source copies and extracted commits | exam-grain | 33 rights, output and tests. |
| Crawshaw, IDE and final note | Concurrent screenshot task and rebase, editable diffs, attachment, targeted tests, inline review, practice and team changes | go-deeper | 33 review. |
| All four, supporting material | Full prompts, literature lists, source code listings, release links and individual anecdotes | left out | Retained the mechanisms, qualifications and directions of the reported comparisons. |

## Reproduction and scope

Run in this directory with the installed project environment. The data generator reads the film's local sim/apple.json for the approximate slide 9 marker series. The rest of its kernels and constants are in sim/run.py. It writes data/lab.json here. The standalone export writes review/map.html for study and review/check.html for QA. The latter uses the installed fflate library and sim/capture.js. Save its archive in review, then unpack there. The regular Vite entry remains index.html.

```sh
export TMPDIR="$PWD/review"
../../../.venv/bin/python -B sim/run.py
node sim/check.mjs
../../node_modules/.bin/tsc --noEmit -p .
node sim/review.mjs
```

- Python and TypeScript independently construct all legal edges and BFS distances for one through six disks. The recursive plan gives 1, 3, 7, 15, 31 and 63 moves. The largest graph has 729 states. A separate browser replay rejects the altered instruction. Python also searches the other three puzzle histories, simulates legal Othello games and computes 2,048 UCT rollouts in a small alternating game. The browser recomputes legal captures, visit counts and backed-up payoffs from the traces.
- The Othello **errors** are the slide 13–14 values. The board is a local rules replay. Shojaee’s curves at 7–10 are approximate readings from the slide plots, including the gap at six disks in slide 9. They are separate from the deterministic replay. Shao’s three comparisons and AlphaGeometry’s solved counts are reported figure values. Compared rows use common scales for the same quantity.
- Python generates 360 synthetic isosceles triangles with permuted letters. Each candidate is checked by closure and a backward trace of the goal. These labels train a small 6 → 8 → 3 tanh network. Mean cross-entropy fell from 1.13223 to 0.00419 in 50 full-batch updates. This deliberately simple dataset reveals the relevant equal-leg feature directly. There is no claim of generalization to other diagrams. TypeScript recomputes activations, softmax, midpoint, synchronous closure and proof dependencies. The 3D drawing is a tilted projection of the 2D geometry. Rules use premises, never screen coordinates. A misplaced midpoint can imply extra off-goal facts. The eight tiles show the obligations for the chosen goal.
- The informal proof lab is a deterministic author and critic for one Hanoi induction. It distinguishes an omitted transfer, an unstated base, and a complete recurrence. Agreement on six examples would be insufficient to check an arbitrary proof. Scores, issue votes, rubric gates, writer incentives and revisions run locally. The toy votes are input fixtures. The authorization lab uses five fictional users and nine repositories. The three policies depend on actual membership and call-count tests, with no contact with GitHub. Calls are per request. Leaks count user-repository pairs.
- sim/check.mjs compares the implementations on every Hanoi edge, distance and trace, the legal move lists at 61 board states, 54 reward combinations, 512 voting patterns, both repair runs, all eight feedback policies, and three network inputs at all 51 checkpoints. The maximum absolute probability difference was 2.23 × 10⁻¹⁶ or less. It checks 1,350 geometry configurations, construction/goal equivalence, the proof traceback, hash validation, all quiz targets, KaTeX expressions and 53,661 cell details with their input references over 72 varied runs. Python additionally asserts legal transitions, shortest distances, proof dependencies and normalized probabilities.

## Engine requests

- Per-instance transforms and a cylinder primitive with matching bounds, input outlines, paths and ray picking would simplify the disks, state space, geometry and tree.
- A projected annotation hook with collision reservations would help the five zone labels and the locator. A public way to group and dim inactive structures while hiding lower levels would help at overview scale.
- Optional edge gauges and bars with shared baselines, signed centers and per-row units would let other lectures reuse these comparisons.

All of this work is local. The adapter in src/drafting.ts depends on the engine’s camera, materials, positioning, focus and paint internals. Check those hooks after engine refactors. The engine still runs the tour, controls, input highlights, pinning, themes and practice.

## Verification and visual review

The lecture-only strict TypeScript check and node sim/check.mjs passed. The latter also checks the nine move counts, every gauge and chart range, matching scales and widths for paired comparisons, neutral faces and constant slab thickness. The shared production build passed on retry after a temporary error in lecture 19. The remaining warning concerns chunk size. See [the build log](review/build.log). Output was redirected to a temporary site directory inside this review folder. No shared files were changed.

Headless Chromium was blocked by the macOS sandbox during startup. The three redesign passes used a separate desktop Chrome window with a local offline bundle. Each pass consisted of **94 captures at 1440 × 900**. Both themes covered all 36 stops, three orbits and a scrubbed state. Fourteen additional light views covered hover, pinning, quiz formats, search, broken replay, alternative puzzles, proof errors, stalled geometry, the untrained network, a different apex and excess permissions. I inspected every image on the contact sheets and opened individual frames at full size for closer checks.

| Pass | What I found and changed |
|---|---|
| [1](review/pass1.txt) | Banding on thin indicators, grey tops on plinths, busy network wiring, a wide gap in the joint proof view and ambiguous chart columns. Adjusted depth precision and rim heights, bundled individual weights through ports, brought all neural layers into the combined view, added column captions and reframed the agent loop. |
| [2](review/pass2.txt) | The sixth hidden value was missing in step 26. A feedback line touched the proof score at 14. Adjusted the viewing angle, measured the space between projected cell centers and brought the line in through the side. Clarified the Hanoi and revision cap captions. |
| [3](review/final/review.txt) | All eight hidden activations are legible in [light](review/final/light/step-26.jpg) and [night](review/final/night/step-26.jpg). The [proof score](review/final/light/step-14.jpg) is clear. Rechecked the overall silhouette, all camera stops, the orbits and interaction cases. All three logs have empty error arrays. |

The export composites the rendered WebGL, labels and locator with an HTML/CSS overlay. Native widget rendering and font metrics can differ from a desktop screenshot. The harness watches page errors, rejected promises and console errors. It also checks half-credit outcomes, voting, repair stopping, permission cost, reset, keyboard stepping and play/pause. The reported frame sample is a short scheduling diagnostic. The clean study file opened separately at step 1. I did not time uninterrupted playback, test a server, audit every possible orbit or measure contrast numerically. Dense graphs need zoom or hover for individual states.

The [final captures](review/final/) match the exported archive byte for byte. Regenerate the [contact sheets](review/sheets/) with `../../../.venv/bin/python -B sim/sheets.py final` from this directory. The earlier 1280 × 720 study captures are archived separately in review/previous.
