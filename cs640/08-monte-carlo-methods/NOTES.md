# 08 · Monte Carlo methods: map notes

## Architecture

**A blackjack table seen from the player's side: the value landscape that many hands average into is the large centrepiece; one hand is dealt in a wing to its left and the actions are compared in a wing to its right; behind it rises the search tree that stores early decisions, with the cost of noise in a smaller wing at the back right.**

The route is a snake: front row left to right (1 One hand, 2 Many hands, 3 Which move), then back row right to left (4 Noise, 5 Search tree, centred behind the landscape). Four dashed floor routes in family green carry the verbs ("average many hands", "compare the actions", "count the cost", "store early decisions"). The zone names are numbered chips you can click.

Everything on the table is computed live in TypeScript (`src/model.ts`). Nothing is precomputed, and the Python script is only a cross-check:

- **Blackjack (S&B Example 5.1):** infinite deck, 200 decision states, naturals with no decision, dealer sticks from 17. `Predictor` deals hands one at a time and credits the return to each visited state, first-visit and every-visit, up to 500,000 hands. Exact values come from a recursion over the rules (`EXACT`, `QSTAR`, `OPTIMAL`) and are used only as a check (dock RMS error, red dots, hover cards).
- **Control:** `Controller` runs MC ES, on-policy ε-greedy, off-policy MC control with weighted IS (behaviour probabilities recorded when each action is taken, backward pass stops at the first non-greedy action), and two no-exploration baselines (follow stick-on-20; greedy without exploring starts). A sixth method, exploring starts with the policy fixed at stick-on-20, evaluates Q^π for the "Values of actions" step.
- **Importance sampling:** S&B Example 5.4 (soft 13 v 2, fair-coin behaviour, stick-on-20 target): 100 runs × 10,000 episodes, ordinary and weighted, with the spread across runs shaded on standing panels and MSE bars underneath (Fig. 5.3). Example 5.5 (the one-state loop): 10 runs × 10⁶ episodes, drawn as polylines with the weighted line at 1 (Fig. 5.4).
- **Standard error:** 200 batches of N rollouts (N = 1…1024) from hard 14 v 6 (hit). The shaded spread of batch means sits against the drawn ±σ/√N envelope.
- **MCTS:** a small two-player game made for this map (depth 4, three moves per ply, 81 outcomes of 0/1, minimax-checkable). Move A is a trap: random playouts from A win 74%, yet its minimax value is 0. Only B wins with best play. `Search` is UCT with α, uniform or informed rollouts, and most-visits or best-mean recommendation. Every iteration is logged so the four phases of any iteration can be replayed. The accuracy grid stops 120 searches at budgets 1…4096.

Files: `src/model.ts` (all computation), `src/scene.ts` (blocks, notes, zones, routes), `src/overlay.ts` (own label pass: chips, axes, the true-value lines, the σ/√N envelope, the loop polylines, MCTS phase highlights, red dots and × marks, zone chips, routes, locator), `src/study.ts` (chapters/steps), `src/quiz.ts`, `src/main.ts` (mount, dock controls, the checkers, state in the URL hash).

## Verification of the numbers

- `sim/check.ts` (run `node cs640/08-monte-carlo-methods/sim/check.ts` from `maps/`): **440 checks pass.** It checks the Bellman consistency of the exact values; that the exact soft 13 v 2 value matches S&B's −0.27726 (ours −0.27720); MC prediction against the exact values (RMS 0.051 after 200k hands, unbiased, no repeated states); ES agreeing with the optimal policy in 198/200 states with 0 untried pairs; ε-soft ≥ 170 and off-policy ≥ 160 agreements; mean importance ratio ≈ 1; ordinary vs weighted MSE ordering; weighted loop estimate exactly 1; MCTS accuracy curves matching the Python reference within 0.2; the incremental mean equalling the batch mean; and the episode parser and return computations.
- `sim/mc.py` (`../.venv/bin/python cs640/08-monte-carlo-methods/sim/mc.py`) is an independent Python implementation. It writes `data/reference.json`, which check.ts compares against.
- Numbers quoted in the text were taken from these runs: q(14 v 6) stick −0.154 / hit −0.598; hit-first outcomes about 0.19 / 0.02 / 0.79; MC ES matches 180/200 cells after 10k episodes and 198/200 after 500k; weighted IS MSE 0.25 after 1 episode, 0.47 after 10; batch spread 0.82 → 0.025 from N = 1 to 1024.

## Chapters and tour

12 chapters, 30 steps, 40 s of playback each: about 20 minutes, longer with the checkers and the quiz.

1. Sample instead of sweep: Five places on one table · Sweep or sample
2. One rollout: What is a rollout? · The return is a random variable (driven: rollouts dealt one by one)
3. Average the returns: Average the returns (driven: 1 → 500,000 hands) · First visit or every visit (episode checker) · Reading the landscape · No bootstrapping
4. A running mean: Incremental updates (V₀ slider, ±σ/√n band)
5. Values of actions: Values of actions · Maintaining exploration (counts view, × on untried pairs)
6. Choose by rollouts: Rollout-based action selection · Generalized policy iteration (driven: episodes 1 → 500,000) · ε-soft policies
7. What a rollout costs: σ/√N chart
8. Off-policy learning: Target and behaviour (behaviour episodes with ρ, ratio calculator) · Ordinary versus weighted · Infinite variance · Off-policy control
9. Grow a tree: Why build a search tree? · Counts and values per node · Four phases (driven: phase by phase)
10. Explore or exploit: Inside and outside the tree · Upper confidence bounds for trees (α slider)
11. Converging, then choosing: Converging to minimax (driven: iterations 1 → 4096) · Most visits, not best mean (accuracy grid)
12. When search helps: Anytime · The rollout policy matters (informed toggle) · When does more search help? · What rollouts leave unresolved

## Instructor's questions

No hand-computation questions on Monte Carlo exist in hw05 or practice2 (practice2 is policy gradients, lecture 10). The checkers were built anyway, as the brief asked, and their example questions are marked as worked answers.

| Question | Answer | Step | Status |
|---|---|---|---|
| HW5 T/F 1: without a model, state values alone suffice for a good policy | False | Values of actions | Official truth value; explanation ours |
| HW5 T/F 2: exploring starts give every pair nonzero start probability, so all pairs are visited infinitely often | True | Maintaining exploration | Official truth value; explanation ours |
| HW5 T/F 3: ε-greedy picks the max most of the time, random with probability ε | True | ε-soft policies | Official truth value; explanation ours |
| HW5 T/F 4: MC waits for episode end, TD updates after one step | True | What rollouts leave unresolved | Official truth value; explanation ours |
| HW5 Problem 1: MC prediction; first-visit vs every-visit | Official text quoted verbatim | First visit or every visit | Official |
| HW5 Problem 2: MC vs TD(0) targets | Official text quoted verbatim | What rollouts leave unresolved | Official |
| HW3 Problem 2b: behaviour of the UCB exploration term (bandit lecture; UCT uses the same score) | Official text quoted | Upper confidence bounds for trees | Official (from lecture 6 homework) |
| Sample midterm Q8 (α down-weights older samples) | Referenced in the go-deeper of Incremental updates | Incremental updates | Pointer only (lecture 9 material) |
| Worked: first/every-visit returns for A 1, B 0, A 2, B −1, C 3 | A 5 / 4.5, B 4 / 3, C 3 / 3 | First visit or every visit (checker) | Worked answer, not the official key |
| Worked: ρ for π/b = 1/0.5, 1/0.25 with G = 1 | ρ = 8; ordinary 8, weighted 1 | Target and behaviour (calculator) | Worked answer, not the official key |

The quiz holds 36 items: the 7 instructor items, then T/F (each with a one-clause trap) and short answers for every reading section and slide group, all linked to their steps.

## Reading coverage (S&B chapter 5; items from READING_NOTES.md)

| Item | Grain | Where |
|---|---|---|
| Intro: episodic only, MC = averaging complete returns, learn from experience or a generator without distributions | exam | Sweep or sample (body + deeper) |
| Slide 4 cutoff vs complete returns | exam | What is a rollout? deeper |
| §5.1 box: backward G ← γG + R, first-visit check on the prefix | exam | First visit or every visit (deeper + checker output) |
| First-visit iid, unbiased, σ/√n; every-visit correlated; Singh & Sutton 1996; every-visit suits approximation/traces | exam | Average the returns deeper; First visit deeper; What a rollout costs |
| Ex. 5.5 ten-step loop: 10 vs 5.5 | exam | First visit or every visit (one-click button in the checker) |
| Example 5.1 rules, 200 states, naturals, stick-on-20; Fig. 5.1 10k vs 500k | exam | What is a rollout? deeper; Average the returns; Reading the landscape |
| Ex. 5.1 three questions (jump at 20–21, dealer ace, usable ace higher) | exam | Reading the landscape |
| Ex. 5.2 every-visit same in blackjack | exam | Reading the landscape deeper; First visit body; quiz |
| No bootstrapping, independent estimates, cost per state independent of #states, backup diagram vs DP fan | exam | No bootstrapping |
| Less hurt by Markov-property violations | go-deeper | What rollouts leave unresolved deeper |
| §5.2 why action values without a model; visits to pairs | exam | Values of actions |
| Maintaining exploration; exploring starts | exam | Maintaining exploration |
| §5.3 GPI, policy improvement theorem (Eq. 5.1), MC ES, fixed-point argument, open convergence question (Tsitsiklis 2002) | exam | Rollout-based action selection; Generalized policy iteration |
| Example 5.3 / Fig. 5.2, Thorp notch | exam | Generalized policy iteration (driven), deeper |
| Ex. 5.4 incremental pair means | go-deeper | Incremental updates deeper |
| §5.4 ε-soft / ε-greedy probabilities, Eq. 5.2 proof, environment argument, best within the soft class | exam | ε-soft policies (body + deeper) |
| §5.5 target/behaviour, coverage, ρ, transition probabilities cancel, E_b[ρG] = v_π | exam | Target and behaviour; ratio calculator |
| Q-ratios start at t+1 | go-deeper | Target and behaviour deeper |
| Ordinary vs weighted (Eqs. 5.5–5.6), bias/variance, every-visit both biased, ordinary easier with approximation | exam | Ordinary versus weighted |
| Example 5.4 / Fig. 5.3 (−0.27726, 100 runs, log axis), weighted error rising at first | exam | Ordinary versus weighted (panels, MSE bars, deeper with our numbers) |
| Example 5.5 / Fig. 5.4 infinite variance, 0.2 Σ 1.8ᵏ | exam | Infinite variance |
| §5.6 incremental weighted IS (C ← C + W, V ← V + W/C (G − V)) | exam | Ordinary versus weighted deeper |
| §5.7 off-policy MC control, break on non-greedy, W /= b, slow learning from tails | exam | Off-policy control |
| §5.8 discounting-aware IS | go-deeper | Off-policy control deeper (one paragraph) |
| §5.9 per-decision IS | go-deeper | Off-policy control deeper (one paragraph) |
| Example 5.2 soap bubble | go-deeper | No bootstrapping deeper |
| Ex. 5.12 racetrack | left out (named only) | Off-policy control deeper mentions it as practice |
| Historical notes | left out, except the 1940s origin of first-visit | First visit deeper |
| §5.10 summary | exam | What rollouts leave unresolved deeper |

Notation: the slides' V^π, Q^π throughout; the S&B v_π, q_π convention is stated once on step 1 and again on hover cards that quote the book.

## Departures and decisions

- **Slide 9 prints arg min.** Its prose says "choose the largest", and S&B Eq. 5.1 is arg max, so the map uses arg max and says why on the step.
- **MCTS world.** The slides illustrate MCTS with Go/AlphaGo figures. The map uses an 81-leaf game made for it, so that minimax is exactly checkable and the trap-then-refutation story of slide 20 can be watched happening. This is said on the step.
- **"Values of actions" uses exploring starts with the policy held at stick-on-20** (method "Exploring starts, evaluate stick-on-20") so both Q^π(s, a) exist for every state.
- **The every-visit switch changes nothing in blackjack** (no state repeats, which check.ts asserts). The custom-episode strip carries the first/every distinction instead.
- **Maintaining exploration** uses the "follow stick-on-20" baseline, which leaves all 200 pairs with one untried action. "Greedy without exploring starts" leaves only about 39 untried, because zero initial Q acts optimistically when most returns are negative; it remains selectable.

## Review passes

**Pass 1** (full light + night sheets after the first build):
- The engine dims `custom` tints by |v|/peak, so hit cells, tree towers and MSE bars rendered near-black. Fixed by giving every custom block non-dimming values while its closures see the true values.
- Share grids with large cells (`acc`, `out`, `fanS`, `se`) went solid black. Changed to family-green bars/density on white.
- Strip tiles floated in front of the return bars and hid them. Tiles now lie on the table; the bars hang from a zero line behind them.
- The "count the cost" route ran off the frame. It now runs between zones.
- The Q(s, a) gauge was too small, and the count view was ink-dark. The gauge is enlarged; the count view now uses height plus × marks.
- The overview was flat islands. The landscape is taller and wider, the policy grids and noise panels larger, the hand zone enlarged; zone chips moved off the titles; route labels moved below their lines.
- The IS panels were near-invisible grey. They now use green density; the panels are raised so the MSE bars no longer cover their axis labels.
- Dock status lines were truncated. They now wrap.

**Pass 2** (full sheets again plus `review/tools/interact.mjs` and `zone.mjs`):
- In night mode, unvisited landscape cells showed bright paper. They are now drawn faint.
- The "First visit or every visit" camera made the strip tiny. That step now frames the strip.
- "Deal 1 hand" did nothing at the 500,000 cap. The rollout step now starts at hand 1, and three clicks reach hand 4 (verified).
- A zone-chip click opens "Average the returns" (verified).
- The checker verdicts (one wrong, then all right), the parse-error message, the hash restore of a γ = 0.5 episode (returns 1.5, 1, 2), the ratio calculator (ρ = 8, 0, 8; ordinary 0, weighted 0), the policy-cell click, all four MCTS phases, UCT α = 0 locking onto A (253/254), the best-mean rule, the quiz, the night overview and 1280 × 720 were all checked by looking at the captures in `review/interact/`.
- `review/shots/errors.txt`: no errors. `review/interact/log.txt`: no errors.

**Pass 3** (orchestrator polish request; full light and night sheets re-run and looked at):
- Overview: the value landscape doubled in footprint (two 18 × 18 layers, bars up to 6.5 tall) and is now central. The search tree is centred behind it as a tall wing; the UCT gauge moved to the tree's left. The noise panels shrank into a back-right wing; the hand and policy zones are side wings. Camera direction (0, 1, 1), padding 1.05. Content fills about 70% of the frame height and the full width.
- "What is a rollout?" now shows the hand itself. The dealer's cards (up, hole, draws) and the player's cards (dealt, hits) are laid out as white cards with large rank labels, above the decision tiles. Each return is a thin bar with its G tag; the solid green slab is gone. The step opens at hand 1, and "Deal 1 hand" adds hands.
- "The return is a random variable" frames only the outcome bars (now with share tags) and the running mean. "Incremental updates" frames the running mean alone, at 4 × the height scale and as a thinner, lighter picket, so it fills the frame instead of reading as a strip.
- "Average the returns": landscape colour saturation now grows with the number of returns averaged in that cell (√(n/400), capped at 1). One hand's return is a pale bar, not vermilion. At 10,000 hands the usable-ace layer is visibly paler (fewer visits); at 500,000 both layers are fully saturated. The exact-values view stays fully saturated.
- `review/shots/errors.txt`: no errors. `sim/check.ts`: 440 checks still pass.

## Unsure / doubts

- The overview: after the polish pass the landscape is the largest object and centred, with the tree as a tall wing behind it. The hand wing is still a set of small charts at overview scale.
- Under CPU load (several workers rendering at once) a full shots run can catch a step mid camera move. Step 18 of the last full run did; re-shot alone it frames correctly (`review/shots/light/step-18-rerun.jpg`).
- Our soft 13 v 2 value is −0.27720 by exact recursion; S&B give −0.27726 from 100 million simulated episodes. The difference is within their simulation error.
- MC ES reaches 198/200 cells. The two remaining differences are hard 12 v 4 and hard 16 v 10, both near-ties in q* (−0.211 vs −0.214 and −0.576 vs −0.569), so they are sampling noise. The map does not try to reproduce the book's usable-ace "Thorp notch"; it only cites it.
- The prediction RMS after 200k hands (0.051) is higher than the Python run's (0.040). It is unbiased (χ²/200 ≈ 0.6, falls as 1/√N); the difference comes from the RNG streams.
- The engine header label is hard-coded "Unit 4"; main.ts overwrites the text node with "Unit 2". This is fragile if the engine's header markup changes.

## Engine requests

- `custom` tints are dimmed by |v|/peak (world.ts colorize). An opt-out (e.g. `dim: false`) would remove the workaround in scene.ts.
- `signedColor` ignores night mode: 0 maps to light paper on the dark ground.
- A brand/unit field in MapSpec instead of overwriting the header text node.
