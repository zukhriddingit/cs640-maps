# 05 · Sequential decision making: map notes

**Architecture.** One harbour built around a single decision loop. Each zone is placed by how much the agent knows about its world. On the left is Rob's ring, a known and deterministic world with a 64-state tower that the planners climb. In the centre is the bandit pier, an unknown world: tall estimate pillars, one per arm, that the student pulls. On the right is the contextual deck, where a clue arrives with each choice. Behind the pier stands a raised three-board scoreboard on posts; its curves come from thousands of agents. In front is the loop gate (agent → action → environment → reward → history). The agent is a plinth carrying its live estimates and its policy; the environment is a plinth of sealed crates holding the hidden arm means, which open on "Reveal q*". Between the ring and the pier sits a small "where rewards come from" zone, built only from slides 10–11: the easy and hard objectives, and the boat race of the faulty-reward clip. The six zones carry numbered badges in the lecture's order (1 the loop, 2 Rob's ring, 3 where rewards come from, 4 the bandit pier, 5 the scoreboard, 6 the contextual deck). In the overview, a dashed lake-blue route runs through them in that order, with a short label on each leg.

Why: the lecture's own spine is "pick, observe, pick again" under more and more uncertainty: search (known, deterministic), then bandits (unknown, random), then contextual bandits (a clue). The readings fill each band. AIFCA ch. 6 sits on the known side, SB ch. 2 on the unknown side, and slides 10–11 on the reward that drives the loop. The pillars, the tower and the boards are the tall landmarks. Everything large is white with a hairline edge. State is carried by height and by lake-blue `#2F6DA8` caps, cells, whiskers and curves. Ink is used only for true values (hairline outlines) and secondary curves. The error red marks only the faulty reward (the targets and the loop the boat learned) and an impossible horizon.

## Files

- `sim/bandits.py`: numpy rerun of SB's testbed (2000 tasks × 1000 steps), producing Figs 2.2–2.6 and Exercise 2.5 (500 × 10,000). Output goes to `data/testbed.json`. Asserts pass.
- `sim/planning.py`: Rob's domain in STRIPS, with forward BFS, regression, CSP horizon, factored stages and the partial-order check. Output goes to `data/planning.json`. Asserts check Examples 6.12, 6.13, 6.15, 6.17 and 6.18 and the 64-state, branching-3/4 facts.
- `sim/linucb.py`: deterministic LinUCB reference. `sim/check.mjs` cross-checks the TypeScript ports against the Python (448 planner start/goal pairs; LinUCB to 1e-8; testbed means; incremental = sample average; UCB1 regret under its bound). Run it with `node --experimental-strip-types --no-warnings sim/check.mjs`. Last run: **all checks passed**.
- `src/bandit.ts`, `src/planner.ts` and `src/linucb.ts` are the live engines. `src/scene.ts` builds the harbour; `src/draft.ts` is a local adapter (see Engine requests); `src/study.ts` holds the tour, `src/quiz.ts` the questions, `src/widgets.ts` the hand checks, and `src/main.ts` the dock, URL state and run loop.
- `shots-extra.mjs` captures orbit, hover, live controls, the hand checks, the quiz, a narrow window and a URL round trip into `review/extra/`.

## Chapters and tour

10 chapters, 35 steps at the engine's 45 s default, about **26 minutes**.

1. Pick, observe, pick (slides 1–9). The loop, policies, search as the deterministic case, dice, unknowns and opponents.
2. Planning when the world is known (AIFCA ch. 6, woven in after slide 6's "search is deterministic"). The 64 states, STRIPS, feature-based rules and goal kinds, forward, regression, CSP, partial order.
3. Where rewards come from (slides 10–11 only). Easy and hard objectives and reward shaping (slide 10); faulty reward functions, the boat race (slide 11). Russell's wider argument is only in a collapsed "Go deeper", flagged as not from the course materials (see below).
4. The k-armed bandit (slides 13–15 + SB §2.1, §2.3).
5. Greedy, and the fix (slides 16–18 + SB §2.2–2.4, Fig 2.2).
6. Remember, forget, start high (SB §2.5–2.6, Ex 2.4–2.7, Fig 2.3).
7. Regret (slides 19–21).
8. Optimism under uncertainty: UCB (slides 22–25 + SB §2.7, Fig 2.4).
9. Preferences instead of values (SB §2.8, §2.10).
10. Clues: contextual bandits (SB §2.9 + slides 27–32), and the summary.

Live parts: the student sets the arm means (5 sliders), picks greedy / ε-greedy / optimistic / UCB1 / gradient, and sets each strategy's parameter, the step size (1/n or α = 0.1), drift, and the testbed. They pull one arm at a time, and the dock prints the incremental update on the real numbers. They run 2000 agents × 1000 pulls in the browser and watch average reward, % optimal and regret build. Up to four runs on the same arms are overlaid, with the ε·mean-gap·T line and the UCB1 bound drawn dashed. The planner is editable: start room and bits, seven goals, A* (Ex 6.10), one-hand and clockwise-only variants, horizon k and factored actions. LinUCB has a round scrubber, δ and new diners. Hand checks: one incremental update, Exercise 2.2, the next UCB1 choice, and Exercise 2.10.

## Instructor questions

| Question | Answer (short) | Step that teaches it | Key |
|---|---|---|---|
| HW3 T/F 1: value = expected reward given the action | True | k levers, one situation | official |
| HW3 T/F 2: greedy occasionally picks a random action | False (that is ε-greedy) | Greedy locks in | official |
| HW3 T/F 3: constant α → recency-weighted, suits nonstationary | True | Tracking a moving target | official |
| HW3 T/F 4: optimism's exploration persists, suits nonstationary | False (temporary) | Optimistic initial values | official |
| HW3 T/F 5: contextual bandits are intermediate; only immediate reward | True | A clue changes the game | official |
| HW3 T/F 6: regression searches forward over complete states | False | Regression hangs from the goal | official |
| HW3 P1: exploit vs explore in terms of estimates | Exploit = highest estimate; explore = others, in case they were underestimated | Exploit or explore | official |
| HW3 P2a: idea behind UCB | Try actions that could have higher true value, to confirm or refute | Pull the arm that could be best | official |
| HW3 P2b: how the exploration term behaves | Large for rarely tried actions, shrinks when sampled, grows while ignored | UCB1, term by term (with the live hand check) | official |
| HW3 P3: forward vs regression planning | Forward: from the initial state over complete states; regression: from the goal over subgoals | Regression hangs from the goal | official |
| HW5 T/F 3: ε-greedy definition | True | ε-greedy | official |
| Sample midterm Q8: why down-weight older samples (α) | Moving target: nonstationarity, and in Q-learning targets that change with the policy | Tracking a moving target | worked answer, not the official key |

hw04 and practice2 cover MDPs and policy gradients (lecture 06+), so neither is used here. The brief mentions a hand computation of an incremental update or a UCB choice. Neither appears as a numbered item in these sets, so both are offered as live hand checks: "The incremental update" and "UCB1, term by term".

New questions written for this map: 26, covering the slides (9, three of them on slides 10–11), Sutton & Barto (9) and Poole & Mackworth (8). No question depends on Russell's chapter. Total in the quiz: 38.

## Reading coverage

Rows follow `READING_NOTES.md` in order, then extra items. "Exam-grain" means taught in a step body or takeaway; "go deeper" means it sits in the collapsed section; "left out" gives the reason.

| Item | Source | Grain | Where in the map |
|---|---|---|---|
| Evaluative vs instructive feedback; nonassociative setting | SB ch. 2 intro, §2.1 | exam-grain | k levers, one situation |
| q*(a), Qₜ(a) (slides' μₐ, x̄ₐ); greedy action, ties, exploit/explore trade-off depends on horizon and uncertainty | SB §2.1 | exam-grain | k levers; Exploit or explore |
| Sample-average estimate (Eq. 2.1), ε-greedy over all arms (2.2) | SB §2.2 | exam-grain | Greedy locks in; ε-greedy |
| Incremental update (Eq. 2.3–2.4), NewEstimate ← Old + StepSize [Target − Old] | SB §2.4 | exam-grain + hand check | The incremental update |
| Ex 2.1 (0.75) | SB §2.2 | exam-grain | ε-greedy; quiz |
| Ex 2.2 (steps 4 and 5 random for sure) | SB §2.2 | exam-grain, hand check | ε-greedy widget |
| Consistency under fixed ε; limit 1 − ε + ε/k; uniform exploration costs the average gap | SB §2.2–2.3 | exam-grain | ε-greedy; Two thousand agents; Linear regret of ε-greedy |
| 10-armed testbed, Fig 2.1 | SB §2.3 | exam-grain | The 10-armed testbed (pier in testbed mode) |
| Fig 2.2 (greedy ≈ 1.0 and 35% optimal; ε = 0.1 ≈ 80%; best ≈ 1.54) | SB §2.3 | exam-grain, rerun | Two thousand agents |
| Ex 2.3 (99.1% vs 91%) | SB §2.3 | exam-grain | Two thousand agents; quiz |
| Noise, determinism and drift change the value of exploring; decreasing ε | SB §2.3 | exam-grain | Two thousand agents; ε-greedy |
| Constant α, Eq. 2.5–2.6, exponential recency weighting | SB §2.5 | exam-grain | Tracking a moving target |
| Ex 2.4 (weights for varying αₙ) | SB §2.5 | go deeper | Tracking a moving target |
| Eq. 2.7 convergence conditions | SB §2.5 | exam-grain | Tracking a moving target |
| Ex 2.5 (drifting arms, 1/n vs α = 0.1) | SB §2.5 | exam-grain, rerun | Tracking a moving target (boards) |
| Optimistic initial values, Fig 2.3; not for nonstationary problems | SB §2.6 | exam-grain, rerun | Optimistic initial values |
| Ex 2.6 (early spikes) | SB §2.6 | go deeper | Optimistic initial values |
| Ex 2.7 (unbiased constant step) | SB §2.6 | go deeper | Tracking a moving target |
| UCB Eq. 2.10, untried arms first, c = √2 is UCB1; limits of UCB | SB §2.7 | exam-grain | UCB1, term by term; UCB on the testbed |
| Fig 2.4 and Ex 2.8 (step-11 spike) | SB §2.7 | exam-grain, rerun | UCB on the testbed, and its limits |
| Associative search; position between bandits and full RL | SB §2.9 | exam-grain | A clue changes the game |
| Ex 2.10 (50 vs 55) | SB §2.9 | exam-grain, hand check | A clue changes the game |
| Planning assumptions; actions as partial functions; preconditions and effects | PM intro, §6.1 | exam-grain / go deeper | Search is the deterministic case; Rob's world (deeper) |
| Rob's domain, 64 states, six actions, why explicit tables fail | PM §6.1.1, Fig 6.1, Ex 6.1–6.2 | exam-grain | Rob's world in 64 states (tower) |
| STRIPS, STRIPS assumption, no conditional effects (split moves) | PM §6.1.2, Ex 6.3–6.6 | exam-grain | STRIPS: preconditions and effects |
| Feature-based representation: causal and frame rules; conditional and non-local effects | PM §6.1.3, Ex 6.7–6.8 | exam-grain | Causal rules, frame rules and goals |
| Achievement, maintenance, transient and resource goals | PM §6.1.4 | exam-grain | Causal rules, frame rules and goals |
| Forward planning, Fig 6.2, branching 3/4, Ex 6.9 | PM §6.2 | exam-grain, live | Forward planning climbs the tower |
| Ex 6.10 heuristic (max of lower bounds) | PM §6.2 | go deeper + A* toggle | Forward planning climbs the tower |
| Storing states vs action paths | PM §6.2 | go deeper | Forward planning climbs the tower |
| Regression: subgoals, useful/possible, pre(a) ∪ (g ∖ eff(a)) | PM §6.3 | exam-grain, live | Regression hangs from the goal |
| Ex 6.12, 6.13, Fig 6.3; independence from the start; unreachable subgoals; pruning supersets | PM §6.3 | exam-grain / go deeper | Regression hangs from the goal |
| CSP planning: variables, constraints, horizons, both ends prune; Fig 6.4 and Ex 6.14 | PM §6.4 | exam-grain, live | Planning as a CSP |
| Ex 6.15 (k = 2 none, k = 3 puc, mc, dc) | PM §6.4 | exam-grain, live | Planning as a CSP |
| Factored actions, mutex, Ex 6.16–6.17 (k = 2 suffices) | PM §6.4.1 | exam-grain, live toggle | Planning as a CSP |
| Partial-order planning, causal links, threats, Fig 6.6 | PM §6.5 | exam-grain | Partial-order planning |
| Ex 6.18 (forced order mc, pum, mc, puc, mc, dc) | PM §6.5 | exam-grain | Partial-order planning (cards + causal-link arcs) |
| Gradient bandit: preferences, softmax, update Eq. 2.12, baseline, Fig 2.5 | SB §2.8 | exam-grain, rerun | Gradient bandits |
| Eq. 2.13 derivation, Ex 2.9 (logistic) | SB §2.8 | go deeper | Gradient bandits |
| Fig 2.6 parameter study | SB §2.10 | exam-grain, rerun | Comparing fairly |
| Bayesian methods, Thompson sampling, Gittins, information-state blow-up (2²⁰⁰⁰) | SB §2.10 | go deeper | Comparing fairly |
| Ex 2.11 (nonstationary parameter study, 200,000 steps) | SB §2.10 | left out | A programming exercise with no new idea beyond Ex 2.5 and Fig 2.6; too costly to rerun in the browser |
| PM Exercises 6.1–6.3 (mail actions, one-hand capacity, box) | PM §6.9 | partly live | The mail actions are in the domain; "One hand" toggle in the planner dock. The box extension is left out (needs a new domain) |
| PM Exercises 6.4–6.5 (heuristics, two-room cleaning) | PM §6.9 | left out | Exercises beyond the chapter's worked examples; the heuristic itself is covered |
| PM Exercises 6.6–6.11 (composition, regression bounds, precedence storage) | PM §6.9 | left out | Implementation exercises, below exam grain |
| Planning in games: GOAP (F.E.A.R.), HTN (Killzone 2); STRIPS origin, PDDL | PM §6.6–6.8 | go deeper | Partial-order planning |
| SB and PM historical remarks | SB §2.11, PM §6.8 | left out | Provenance, not examinable content |
| Russell (2022), cited by slide 10 for "optimize for human satisfaction" | slide 10 | exam-grain (that sentence only) | Easy and hard objectives |
| Russell: standard model, King Midas, three principles, off switch | Russell 2022, **not obtained** | go deeper only, flagged | Easy and hard objectives |
| Boat race (OpenAI 2016 "Faulty reward functions", linked on slide 11) | slide 11 | exam-grain | Faulty reward functions |
| Slides: regret definitions, ε-greedy Θ(εT), UCB1 bounds, slide 25 example, LinUCB desserts | slides 19–32 | exam-grain | Regret and UCB chapters; LinUCB |

## Review passes

### Pass 1 (first full render, light and night, all 36 steps + extra captures)

Found:
1. Every non-dashed chart line was missing. The local curve cache skipped the first geometry upload because `LineGeometry` starts with a position attribute. Fixed with an explicit "fresh" flag.
2. The overview did not fill the frame: zones were spread wide and low, and the scoreboard boards read as grey slabs because their front faces were in shade. Fixed by moving zones closer (planning x −25 → −19.5, contextual 23 → 18.5, gate 13.5 → 12), making the boards taller (8.8 × 9.6) and the pier taller (10.2), lowering the camera, and adding a white emissive lift to shaded white faces (`glow` in `draft.ts`). The boards now read as white panels.
3. True values were drawn as solid black plates, which is against the design rules. They are now white hairline plates with an ink outline curve. The history row of black share-ramp cells became white/blue cells. The off-switch "act" bar and the peach-crisp whisker are no longer black.
4. The pier zone label sat on top of the middle board. It is now moved beside the pier.
5. The history captions overlapped the cells. They now sit on the floor in front, and the cells are spaced 0.9 apart.
6. The CSP ladder showed only "·" when no plan existed. It now shows the fixed initial and goal values, "?" for free variables, row names (RLoc, RHC, …) and "Action₀ ?" labels. The view was widened.
7. Toggle buttons in the dock did not reflect state on entry ("Reveal q*" looked off while the truth was shown). The mirror is now run when controls are built.
8. KaTeX radicals rendered as a tiny tick, because the engine's `.map svg{width:18px;height:18px}` overrides KaTeX's own `svg{width:100%}`. Fixed locally in `style.css`; listed below as an engine request.
9. The LinUCB display equation overflowed the panel and was cut off. It is split into two display lines.
10. Engine label chips on the boards covered the curves (for example, the Fig 2.3 title chip sat across the curve). Boards are now "quiet" and carry only their own corner titles.
11. The UCB whiskers for untried or rarely tried arms rose into the scoreboard. They are now capped at 1.3 × the value scale; the printed bonus keeps the true number.

### Pass 2 (after the fixes; see `review/shots/` and `review/extra/`)

Found:
1. A full live run finished in under 1.5 s, so nothing visibly "built", and the camera stayed on the pier, away from the boards. The run is now throttled to about 4 s, and "Run 2000 agents" flies to the pier plus scoreboard.
2. The UCB1 hand check marked only the first of two tied arms as right. Ties are now accepted and explained.
3. LinUCB dessert names were drawn at the plinths and landed on the faces of the pillars in front. The names now sit with the bound at the top of each whisker; menu desserts are in ink and the never-served ones in blue.
4. Restoring a saved URL on a "live" board left the boards empty, because runs are not serialized. Restore now starts a run with the restored configuration.
5. Dessert truth outlines appeared in the overview whenever the pier's "Reveal q*" was on. They now have their own toggle.
6. Hover cards on pillar caps said only "Top of the pillar". The caps now share the pillar's full card.

Also fixed in pass 2: the gate view was too loose (the padding is now 1.02). The partial-order cards now label each causal-link arc with its fact, and the planner dock is hidden on that fixed example. The Exercise 2.10 trays colour the action chosen under the clue, and the step's timeline plays first without and then with the clue. The "Slide 25, one agent" and "Logarithmic regret" views now frame the boards, so the UCB whiskers no longer cut through them. The legend's true-value swatch is now a neutral grey (ink is invisible in night mode).

### Pass 3 (final render: `review/shots/sheet-{light,night}-0{1..4}.jpg`, `review/extra/*`; `errors.txt`: no errors)

I looked at all eight contact sheets and the extra captures (overview and two orbits in both modes, hover card, incremental check wrong and right, UCB check, live run midway and done, planner with A*, CSP at k = 3, off-switch with σ = 0.1, LinUCB at round 250, quiz, a 1100 × 760 window, and a URL round trip). The fixes above hold. What remains, accepted:
- The three-board views are width-bound, so they fill about a third of the canvas height. A triptych of charts cannot be taller at this aspect ratio without hiding one board.
- At LinUCB round 1 all six bounds are equal (3.15, capped), so their name labels crowd at the top. The step's timeline moves off round 1 at once.
- In the overview, the right edge of the contextual deck and the left edge of the regression mast sit close to the frame.
- Headless captures land mid-flight or mid-run on a few steps (live curves partly built). This is expected and does not appear in normal use.

### Pass 4 (orchestrator review: Russell, overview, blank boxes, panels)

**Russell: what I kept.** The slides say only this about Russell: slide 10 gives the general answer "optimize for human satisfaction" (Russell, 2022). The map now teaches exactly slides 10 and 11:
- "Easy and hard objectives" covers slide 10. Easy case: a clear objective (dollars, clicks, engagement). Hard case: an abstract goal ("drive there safely"). The general problem is reward shaping; the general answer is optimize for human satisfaction (Russell, 2022).
- "Faulty reward functions" covers slide 11: the boat race of OpenAI's 2016 post, which the slide links.

I removed the two Russell steps ("The standard model and its flaw", "Three principles and the off switch"), the off-switch board, its μ/σ dock, and the "Off switch" jump. Their content (standard model, King Midas, three principles, the off-switch toy calculation) now sits only in the collapsed "Go deeper" of "Easy and hard objectives". It opens with "Not from the course materials; Russell's chapter could not be obtained". The step's source tag says the same, and a visible note on the step says it too and that no question depends on it.

The two Russell quiz items were replaced by two slide-10/11 items, so the total stays 38. The off-switch helper in `lab.ts` and the μ/σ fields in the URL state are kept, unused, so old links still parse.

**Overview.**
- Numbered zone badges (a hue disc with the number, serif name, hue outline) in lecture order.
- A dashed lake-blue route through the six zones, with an arrowhead per leg. Leg labels: "known model: plan", "who writes the reward?", "2000 agents at once", "add a clue". A leg label is skipped if it would overlap a badge.
- The pier is larger (spacing 3.6, pillar width 2.3, height scale 13), and the scoreboard is raised behind it (board bottom 6).
- The camera is higher (elevation about 32°), so the floor plan and the route read.
- The white emissive lift was reduced (0.3 → 0.22 for all-white parts), so faces keep their shading and the hairline edges and contact shadows read crisper.
- Planning moved to x = −22 and the contextual deck to x = 17.5. The partial-order cards moved back (z = −13.6, spacing 2.2) to make room for zone 3.

**Blank boxes.**
- The agent is a plinth sized to k mini-pillars of its live estimates (or softmax probabilities, for the gradient agent), with their values on the plinth and its policy written in front (for example "π: ε-greedy, ε = 0.10").
- The environment is a plinth of k sealed crates marked "?". With "Reveal q*" on, they become bars of the true means, with their values.
- Each room of Rob's ring is a floor slab sized to its contents, with its name large in front:
  - The coffee shop has a counter with two coffees.
  - Sam's office has a desk and Sam, captioned "wants coffee" or "served" from the state.
  - The mail room has a shelf with mail while mw holds ("mail waiting" or "no mail").
  - The lab is a small slab with only its name, because the chapter puts nothing there.
  - Rob carries a coffee and/or mail when rhc/rhm hold.
- The engine's duplicate label chips on these parts are suppressed.

**Panels.** The hand-check verdicts used a 3 px left bar inside the rounded, bordered checker box. They now use a small coloured dot before "Right." or "Not quite." The new source note on the rewards step has a dashed hairline border and no bar. No panel of this map now combines a border or radius with a thick side bar. The engine's own takeaway bar is unchanged.

**Verified by looking** (final build; full `tools/shots.mjs` re-run, 35 steps light and night, `errors.txt`: no errors; `shots-extra.mjs` re-run, no browser errors):
- I looked at all eight sheets and at the overview, the orbits, the narrow window, the rewards note, the open "Go deeper" and the hand-check verdict captures.
- Found and fixed during this pass:
  - Room and Rob captions leaked into the regression view; they are now tied to their own parts.
  - Zone badges overlapped from a reversed orbit; a later badge now lifts clear.
  - The step-2 loop view was a thin strip over empty floor; it now frames the gate with the pier behind it.
- Accepted: the rewards zone is small in the overview, and its badge sits just above it, over the ring's right-hand arcs.

## Doubts

- **Russell's chapter is not in the local reading folder** (READING_NOTES: the fetched item was an HTML client challenge). The map now teaches only the slides' one-line citation. The collapsed "Go deeper" summary of his wider argument is from memory and is flagged as not from the course materials.
- Slide 11 is only a title and a clip. The narration of what the boat did (circling to hit returning targets instead of finishing) comes from the OpenAI post that the slide links, not from the slide text. It is attributed that way in the source tag.
- LinUCB's true coefficients (apple .30, peach .45, crisp .35, strudel .15, pie .25) are illustrative. The slides give no numbers, and the hover card says so. The bounds and α are computed exactly, and the round-1 bound α√2 = 3.145 at δ = 0.1 matches the formula.
- UCB clock: the slides' UCB1 uses n = total pulls so far, and the live agent uses n = plays so far when choosing (SB's t − 1). Untried arms are played first (SB), where the slides first "try every action once". The two agree after the first k pulls.
- Bernoulli arms are used for "your arms" so rewards lie in [0, 1], as the slides' regret bound requires. The testbed uses SB's Gaussian rewards, so the bound's assumptions do not hold there. The text says this.
- Gradient baseline: the numpy Fig 2.5 rerun on the board follows the book's figures (the baseline includes the current reward). The live TypeScript agent uses the average of *earlier* rewards (R̄₁ = R₁), which is the text's definition. READING_NOTES flags this difference; the qualitative result is the same.
- The TypeScript testbed matches numpy to within Monte-Carlo noise (greedy reward 1.032 vs 1.022; ε = 0.1 1.370 vs 1.362). The board figures show the numpy reruns; the live runs use the TypeScript engine.

## Engine requests

1. `.map svg{width:18px;height:18px}` in `engine/style.css` breaks KaTeX radicals (`\sqrt`) in every map. Scope it to icons (e.g. `.map .icon svg, .map .brand svg`) or add `.map .katex svg{width:100%;height:inherit}`. Patched locally in `src/style.css`.
2. Blocks with explicit per-instance centres and sizes (bar charts in 3D, towers, cards), instead of the grid layout. Done locally in `src/draft.ts` by overriding instance matrices and `position()`.
3. Chart lines as scene geometry (Line2) tied to a block's focus and dimming. Done locally in `draft.ts`.
4. A way to brighten upright white faces (`emissive` per block), so boards facing the camera stay paper-white. Done locally by setting the material's emissive.
5. Projected text labels that are not tied to a block's label chip (axis ticks, card text, zone names that fly to a zone on click). Done locally as an overlay drawn after the engine's `paint()`.
6. The "Unit 4" header label is hard-coded; this map patches it to "Unit 2" in `main.ts`.
