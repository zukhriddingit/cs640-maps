# CS640 · 22 · Reasoning language models

[Offline map](review/offline.html) · [Tour](src/study.ts) · [Practice](src/quiz.ts) · [Experiments](sim/train.py) · [Browser calculations](src/lab.ts)

## Design and route

One coin opens into a braid of sampled answers and closes into two vote counts. The student reads time from left to right. A direct prediction under the starting coin makes the alternative easy to compare. Four upright columns show the actual sampled states, sorted by H or T at each move. Small probability arcs surround the states. Hover a state or use Trace next at step 24 to isolate one path all the way to the vote.

[Light overview](review/final/light-step-01.jpg) · [Night overview](review/final/night-step-01.jpg) · [Vote](review/final/light-step-24.jpg) · [Trace](review/final/paths.jpg) · [Preference training](review/final/light-step-07.jpg) · [Length transfer](review/final/light-step-19.jpg)

Six zones share one floor. At the rear, demonstrations → SFT, reward model and PPO form one connected pipeline. Wei’s CoT experiments stand apart on the right. The braid is route 1, inference-time scaling. Three separate groups in front are routes 2–4, pure RL, SFT + RL and distillation. Selecting a lesson lifts the relevant sheets out for a comparison. The surrounding model stays faint in the scene. The miniature marks their home locations even when a close view puts those zones outside the camera. Pin a cell and use Frame inputs to compare it with its sources.

Two deliberate interpretations of DESIGN.md apply here. The crossing strands inside the braid are the observations. Removing crossings would hide which samples change state. Only two permanent connectors outside the braid link the training stages. In the light theme the faces are white with plum gauges. Night uses the document’s charcoal rest material and a lighter plum for contrast. Face darkness never codes a value. A horizontal gauge shows magnitude, signed bars start at the midpoint, and the two loss histories use heights on a shared scale. At overview distance only the starting face and final counts need letters. Step 24 labels each state.

The seven chapters total **23 min 55 s** at 1×, 35 steps at 41 seconds. Questions and deeper notes are optional. Numbering below follows the global counter. The tour follows the slide outline and 32 images. Breaks have no separate stop.

| Chapter | Steps | Slides | Where to play |
|---|---|---|---|
| Learning to help | 1–5 | 1–9 | Change demonstrations, fit a preference order |
| What reward buys | 6–11 | 10–14 | Advance PPO, mix in the corpus, change confidence |
| Putting steps before answers | 12–17 | 15 | Compare prompts, scale, difficulty and ablations |
| Evidence and errors | 18–22 | 15–16 | Change names and coin moves, diagnose errors |
| Spending more at test time | 23–26 | 17–20 | Hide displayed work, resample, change temperature and beam |
| What earns a reward? | 27–30 | 21–26 | Break the reasoning, toggle each check, test roots |
| Four routes, different costs | 31–35 | 27–32 | Compare starts and change the teacher corpus |

### Instructor questions

Checked problems, supplied solutions and page images for Practice 4–5, HW09–10 and the sample midterm. Practice 5 has no supplied solution. Its six relevant prompts come first with the label “Worked answer, not the official key”. The other 32 questions are original and attributed to the relevant source sections. Practice 5 T/F 6 and problems 2–3 are for lecture 23.

| Practice 5 | Answer and evidence |
|---|---|
| T/F 1 | False. 3–6. Demonstrations → SFT, rankings → reward model, policy → PPO. |
| T/F 2 | False. 13. The same GRU has two prefixes. Wei used a frozen model. |
| T/F 3 | False. 20. The pie trace reverses roles while getting 26. A written trace cannot establish genuine reasoning. |
| T/F 4 | False. 15 and 35. The tendency is reversed. Complex tasks offer room for decomposition, simple ones can suffer from overthinking. |
| T/F 5 | False. 28–29. The wrong first state and correct ending can score both points. Accepting this as proof can contaminate training. |
| Problem 1 | 2. Mixed internet text rewards prediction and imitation. No direct objective requires helping the user safely or truthfully. |

## Reading coverage table

O = OpenAI, *Aligning language models to follow instructions*. W = Wei et al., *Chain-of-Thought Prompting Elicits Reasoning in Large Language Models*, supplied v6. R = Sebastian Raschka, *Understanding Reasoning LLMs*. All three extracts, including W appendices and prompts, were read alongside the film's READING_NOTES.md. The rows follow the digest and split out additional claims. Locations are step numbers and named objects. “Left out” means excluded from the tour and inspector.

| Item and source section | Depth | Location or reason |
|---|---|---|
| O opening, Methods, Fig. pipeline. Prediction, harmful imitation, subjective intent, demonstrations, comparisons, PPO, upstream human role | exam-grain | 2–6 · corpus, mask, ranking, six pairs and live policy |
| O opening, notes A–B. Playground origin, redaction, API default and deployment update | go-deeper | 3 · mask |
| O Methods. Under 2% compute and data suggests elicitation | go-deeper | 7 · policy |
| O Methods, D. Alignment tax, likelihood mix, relative to stronger KL, some gains above base | exam-grain | 8 · two corpus loss tracks, KL detail folded |
| O Results. 1.3B vs 175B, prefix and SFT comparisons on both pools, 1–7 ratings, FLAN/T0 | exam-grain | 4, 7 · demonstrations, SFT and PPO. Ratings folded |
| O Results and note C. TruthfulQA, RealToxicityPrompts, human reviews, limits on rare harms | exam-grain | 7 · policy and deeper note |
| O note C individual rare-harm categories | left out | Study the lack of significant improvement, no list memorization |
| O Generalizing, E. Screened labelers, policy, guidance, unscreened held-out judges and cross-subset prediction | exam-grain | 9 · rankings and scores. Recruitment details folded, vendor names omitted |
| O Limitations. English bias, affected groups, disagreement, conditioning, inclusive decisions | exam-grain | 10 · ranking and comparisons |
| O Limitations. Misuse, refusal, residual toxicity, bias and hallucinations, review, filters, monitoring | exam-grain | 7, 10 · policy and ranking, deployment measures folded |
| O opening and Next steps. Curated demonstrations, filtering, control tokens and generation steering | go-deeper | 10 · other ways to influence the outputs |
| O prior preference research, summary ranking, PALMS attribution, recruitment links | left out | Bibliography and product chronology beyond the core comparison |
| W §§1–2, 6–8, Figs. 1–2. Pair vs triple, natural-language steps before answers, variable compute, debugging and generality | exam-grain | 12–13 · cafeteria, Roger example and two coin prefixes |
| W §2 Jane’s flowers, §§6–8 lower bound, annotation and inference cost, synthetic or zero-shot alternatives | go-deeper | 12–13, 22, 26 · greedy states and cue |
| W §6 and checklist. Faithfulness, chance answers, factuality, limits of evidence for reasoning | exam-grain | 20–21, 28 · pie and probe |
| R definition, Figs. 1–3. Specialization, ordinary models, capital vs train, displayed vs hidden processing | exam-grain | 23, 35 · worked display, train in deeper note |
| R use, Fig. 4. Novel tasks, proofs, decisions vs translation, summary, fact recall, verbosity, latency and overthinking | exam-grain | 35 · direct, worked and vote |
| R approach 1, Figs. 6–7 and W §3.1 citing Wang. Cue, voting and inference cost without training | exam-grain | 22–26 · golf, braid and vote |
| R §1 beam, process rewards, MCTS attempts, app-level search, implicit longer generation, unknown o1/o3 details | go-deeper | 25–26 · beam and all paths |
| R Figs. 5, 8–9. V3, pure RL, accuracy and format, no preliminary SFT, checking rather than merely writing tags | exam-grain | 27–30 · six strings, checks, roots. Disagreement on grader noted at 28 |
| R Figs. 10–11. Cold-start data vs no SFT, consistency, repeated SFT and RL, R1 improvement over Zero | exam-grain | 31–32 · warm start and two-source pool |
| R §3. Intermediate checkpoint 600k, V3 200k, tune base anew then rules and preferences | exam-grain | 32 · cited pool and reward types |
| R Figs. 12–14. Sequence vs classical logits distillation, Qwen and Llama, efficiency, dependence on teacher | exam-grain | 32–33, 35 · teacher and student |
| R §4. Students vs Zero, R1 and o1-mini, Qwen-32B comparison, QwQ reference and missing controls | go-deeper | 33 · student. Reference model name omitted, comparison and both missing controls retained |
| R pipeline and §4. Exact Llama sizes and conflicting Qwen ranges | left out | Two incompatible size lists. Use only the explicit 32B comparison |
| R conclusion. Four approaches, combined inference and training, practical tradeoffs and pure RL emergence | exam-grain | 23–35 · each route, synthesis in 35 |
| R Figs. 15–17. Sky-T1 supervised budget, TinyZero pure RL and missing comparisons, journey vs shortcut | exam-grain | 34 · generated traces, limitations folded |
| R cost and Thoughts. V3 final run vs R1 development, potential inference tradeoffs and closed-model uncertainty | go-deeper | 26, 34 · direct and teacher |
| R dollar claims on small runs, MIT terms, GPU rate, conjectures about MoE, weaker bases and o1-mini training | left out | Anecdotes, licensing and unsupported implementation guesses |
| W §§3.1–2, Tables 1–3, Figs. 2–4. Shared eight, multiple-choice exception, greedy protocol and prior verifier best | exam-grain | 14 · scale, protocol in deeper note |
| W §3.1 model families, LaMDA shuffled orders, later Codex vs early headline | go-deeper | 14 · scale |
| W App B Table 1 external calculator and string propagation, imperfect gains | go-deeper | 21 · calculator-only repair |
| W App B Tables 1–3 all checkpoint, seed and benchmark rows including UL2/Codex and calculator scores | left out | Selected comparisons replace exhaustive table recall |
| W Fig. 4, Tables 2–3, A.1, A.3. Emergence, rough scale threshold, arithmetic and completion failures, headroom, single vs multistep | exam-grain | 14–15 · scale and MAWPS |
| W §3.2 individual prior-best rankings on SVAMP, ASDiv, AQuA and MAWPS | left out | GSM8K verifier comparison conveys the key result |
| W §3.3, Fig. 5, Tables 6–7, A.4. Equation, dots, delayed answer explanation, easier mappings, Mike’s points, transfer | exam-grain | 16 · controls. Worked points and transfers folded |
| W §3.4, A.2, D.3, H, Figs. 6, 11. Authors, concise, crowd examples, order, labels, count, reversal, prompt optimization | exam-grain | 17 · variants. Reversal and doubling direct examples folded |
| W A.2 filtering cutoffs, SST-2 percentages, variation by seed and absolute context length | left out | Protocol minutiae, direction taught in 17 |
| W A.1 Figs. 9–10. Semantic, omitted and other errors repaired at scale, compute confound, wire, ship, groceries and teams | go-deeper | 15, 21 · PaLM repair cells and worked corrections |
| W §4 Figs. 3, 7, Table 4. Five commonsense tests, example sourcing, PaLM direction, human sports, mixed GPT results | exam-grain | 18 · common grid, protocol folded |
| W §5 Figs. 3, 8, Table 5. Name endings, parity, shift to longer tests, partial success, small models and PaLM ceiling | exam-grain | 1, 19, 24 · live names, exact coin and published paired rates |
| W §5 source census and first-letter pilot | left out | Auxiliary dataset generation and tiny probe |
| W D.1 Tables 8–9. Chance, inverted semantics, flawed free response vs binary | exam-grain | 20 · pie, penguins folded |
| W D.1 sprints, phones, lollipops, windows, unrelated age, cashback units, elves | left out | Additional instances of the same logic checks |
| W D.2 Tables 10–11. 50 wrong, calculator, symbols, missing step, major semantics or incoherence, verifier | exam-grain | 21 · repair grid, thorns, coaching and recipes |
| W D.2 extra arithmetic-error incidence, coins and dancers | left out | Secondary percentages and further examples of major errors |
| W D.3 Table 12. House, DVD, balls, tower, caps, bars, roses and apples | left out | Dataset illustrations. MAWPS subtask contrasts appear at 15 |
| W F Tables 13–14. Friedman and invented flip | go-deeper | 19 · letters and coin states |
| W F Table 15. Momentum, hamburger, dog, waiting-room label | left out | Extra CSQA examples. Label reversal already demonstrated by pie |
| W F Table 16. Horror, centuries, booking, sophist | left out | StrategyQA mechanism taught with pear at 18 |
| W F Table 17. Ten years, year rollover, appointment, palindrome | left out | Additional date cases beyond transfer test |
| W F Table 18. Soccer, basketball, hockey mismatches | left out | Additional instances of sports plausibility |
| W F Table 19. Closed inventory, Sprite, spill, compost, salty request | exam-grain | 18 · impossible Sprite plan. Other plans omitted as repetition |
| W G–H Tables 20, 29–30. Same problems with alternate decompositions | go-deeper | 14, 17 · actual shared set vs Roger, gifts example. Other seven examples omitted |
| W G Table 21. Mean shift, substitution, distance and keystrokes | left out | Multiple-choice exception at 14 suffices |
| W G Tables 22–23. Name pairs and flip/skip examples | exam-grain | 1, 13, 19 · FS prefix, live names and coin program. Full prompt lists omitted |
| W G Table 24. Blotter, cable, fox label mismatch, crowds, grapes, atlas and divorce | left out | Prompt inventory with a contradictory label |
| W G Table 25. StrategyQA bridges | exam-grain | 18 · pear, other five omitted as repetition |
| W G Table 26. Six date prompts including inconsistent 36-hour example | left out | Avoid presenting unreliable date arithmetic as a target |
| W G Table 27. Eight sports prompts | left out | Task and outcome at 18, no roster recall |
| W G Table 28. Inventory and primitive plan order | go-deeper | 18 · SayCan. Individual object sequences and disputed demonstration count omitted |
| W §7, C.1–2. Input instruction vs output decomposition, later NLE vs problem solving | exam-grain | 12, 16, 22 · cue and ordering controls |
| W §7, C.1–5. Learned prefixes, chained prompts, Ling and Cobbe, Nye scratchpads, executable operations, graphs, rules, modular arithmetic, cross-domain supervision | left out | Related-work survey. Only fine-tuning, verification and the prompting contrast are needed for these questions |
| W E and checklist. Versions, endpoints, exact predictions, TPU details, licenses, synthetic data | left out | Reproduction metadata for external experiments. Greedy protocol and model families covered at 14 |


## Reproduction and assumptions

Run from this lecture directory. The Vite entry is `index.html`. The standalone offline file has the same code and inlined assets. Its Unit 4 link expects the shared offline atlas in this checkout.

```sh
../../../.venv/bin/python -B sim/train.py
node sim/check.mjs
node sim/projection.mjs
../../node_modules/.bin/tsc --noEmit
node sim/build.mjs
```

* The Python run writes `data/runs.json`. It trains a 12-unit GRU and a two-class head with two formats, a two-move solved prefix and a four-move question. All 16 questions are training inputs. The intentionally imperfect checkpoint at update 40 gets 11 direct and 13 worked final answers right. These are in-sample results. The first example was chosen to show disagreement. It has two flips, a wrong direct answer, a correct worked answer and a majority for heads that includes faulty paths.
* TypeScript runs the exported GRU equations on every input, samples with fixed uniform tapes, enumerates all 16 possible state paths, searches prefixes, and fits a count student to teacher sequences. The student's only inputs are the previous face and current action. The 16 teacher cells show moves followed by generated states. A filled plum gauge marks a sequence included in the training subset. Click a student probability to see the source sequences. The answer is the last state. The exact coin simulation is independent.
* The preference experiment is a second, categorical model with four replies for one prompt. The corpus, labels, ranking options, calibration cohorts and training settings are synthetic teaching inputs. SFT uses cross-entropy. A Bradley–Terry model fits all six pairs. A sampled one-step PPO policy uses clipped likelihood ratios with an optional corpus gradient. Changing judges changes which replies earn each score. At a fixed number of updates, permuting a total order permutes scores. Replay loss measures retention on this corpus. Confidence stretching holds observed outcomes fixed.
* The checker parses six strings plus a separate editable probe. An exact expected-reward update trains the six-way policy with and without prior demonstrations. The two optimizers share the same round selector for comparison. These small experiments demonstrate mechanisms, with no claim to reproduce commercial training runs. Paper measurements are transcribed separately under `paper`. Gains subtract the direct percentage from the CoT percentage. Source labels distinguish these from the lab.
* The hash records the step, selected object or cell and numerical settings. Temporary name input, path spotlight, orbit and quiz scratch answers stay local to the current view. Reset restores the numerical settings. Click the miniature for the whole map, Escape to return.

### Source limits

* No Practice 5 answer key was supplied. The six answers are worked interpretations. Slide 31 provides walking stills and an external media reference. I could not establish the intended failure from the stills and left it undiagnosed.
* For format reward I followed slides 23–25. Raschka describes a judge. The lab strictly checks a simplified syntax. “Pure” concerns the stage after pretraining. Raschka uses cold start in more than one sense. The tour names what happened before each RL stage instead. I omitted incompatible Qwen size lists and treated speculation on o1/o3 as speculation.
* Wei's §4 and Table 4 disagree on StrategyQA. The display uses the table. The lucky-answer account in §3.2 differs from D.1, so the lesson uses a concrete counterexample. I omitted inconsistent calculator scores and rankings, full prompt inventories, minor ablations and related-work details with little bearing on the questions. The coverage rows above give the individual decisions.

## Engine requests

No shared files changed. A public per-instance gauge material, a callback for projected captions with selectable anchors, and a view-change event would simplify this implementation. For now `src/paper.ts` attaches a gauge attribute to the existing meshes and extends the shader through Three.js. It accesses engine rendering and label internals. `src/context.ts` wraps `world.frame` for the locator and input layout. Recheck these hooks if the engine changes.

## Verification

The lecture and shared TypeScript checks passed. The shared Vite build with `configLoader: 'runner'` and `build.write: false` included this lecture's HTML. Headless Chromium did not launch in the sandbox. I used a dedicated desktop Chrome window with the self-contained build. I did not test a preview server.

The Python script checks normalization, a finite-difference reward gradient, the rule score pattern on every task, monotonic expected reward at default settings, parity, transition counts and rejection of three extraneous roots. The final Node check exercised 208 configurations, 80,448 cell and path inspections, input references, vote conservation, beam extremes, exact probability sums, question targets and KaTeX. The largest absolute discrepancy in comparisons with Python was 1.56 × 10⁻⁷ or less. The comparison covers GRU outputs across the 16 inputs at unit temperature and default training trajectories and counts.

The redesign checks also verify gauge ranges, sphere dimensions and the alignment between each bead and the height used to route its strand. `sim/projection.mjs` checks focused block bounds in 630 cases across all 35 steps, three stage sizes, 3/11/15 sampled paths and both evidence modes. These geometry checks do not establish legibility. Calculated contrast on the specified rest colors is 17.2 to 1 for light text-on-face pairs and 11.8 to 1 in night mode. Plum against the ground is 6.7 and 8.4 to 1 respectively. Those ratios describe palette tokens, not every antialiased pixel.

### Redesign review · 14 December

`node sim/build.mjs` produces the offline map and the separate `review/sweep.html` harness. Open the latter in Chrome, save the archive as `review/lecture22.zip`, and run `../../../.venv/bin/python -B sim/sheets.py final`. The harness composites the live WebGL, captions, locator and cloned DOM at 1440 × 900. Native controls and fonts may render slightly differently in the window. It records page errors, unhandled rejections and console errors during the run. The short frame sample is diagnostic only.

I visually reviewed every capture on paired contact sheets, with additional full-size inspections of the overview and individual comparisons. Each sweep included 35 stops and three orbits in each theme. The earlier 1280 × 720 review is archived in [before-redesign](review/before-redesign/).

* [Pass 1](review/design1/) covered 85 images. The training row crowded the braid, long comparisons needed row names, some H/T letters dropped out, and oblique views could clip the floor groups. I moved the training row back, raised the center columns, revised the comparison cameras and label placement, made the faces whiter and zoomed out before the orbit checks.
* [Pass 2](review/design2/) covered 85 images. The overview and steps 7 and 19 separated well. The step 24 view exposed a layout regression. The columns had rotated flat and the letters collided. I restored the upright plane, constrained spheres to stay round even for three paths, and added the alignment checks. I also fixed the signed reward scale, emphasized the entire selected strand and waited for the camera to settle before capturing the search view.
* [Pass 3 and final set](review/final/) covered 86 images. The four move columns, vote labels, row names and bar comparisons are visible. Ten extra views cover hover, pin, input framing, scrub, changed moves with seven paths and a trace, grader, judge, gains, search and quiz. I checked playback, arrow navigation, the quiz link to step 6, search, reset, reward toggles, resampling and the gain switch. The [final log](review/final/review.txt) has an empty error list. I reopened the uninstrumented offline file at the first step.

**Try this before the exam.** At step 25 set Skip, Flip, Flip, Skip and leave temperature at 0.65. The highest-probability path HTTH ends in heads (23.9% for that one path), yet the probability of heads over all paths is only 43.0%. A search for a single path and a vote over many answers can disagree.
