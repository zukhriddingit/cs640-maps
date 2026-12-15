# 09 · Model-free reinforcement learning — notes

## Architecture

**Value estimates are heights: every zone stands its states' estimates as bars, and every algorithm of the lecture is a different rule for nudging one bar toward a target built from the next one; the landmark is the cliff world's Q table raised into a landscape of action-value bars.**

The table is laid out back to front in the lecture's order: prediction (one value per state) at the back, control (one value per state and action) in front. Every group of bars has its chart board beside it, never behind it, so no bar hides a curve. A dotted family-hue route joins the six zones in tour order in the overview.

| # | Zone | Objects (ids) | What is live |
|---|---|---|---|
| 1 | Without a model | `bDP*`, `bMC*`, `bTD*` spheres, `bPlate` | DP, MC and TD(0) backups of v(C), with the random-walk zone's current TD values; the MC chain is the latest real walk |
| 2 | Driving home | `drive` (+cap), `road`, `office` board | S&B Example 6.1 table; MC or TD targets as red error arrows; α marks; new-office RMS curves (2,000 runs) |
| 3 | Random walk | `walkLine`, `walkTD`/`walkMC` (+caps), `walkWall`, `pred`/`predMC`/`predData` | TD(0) and constant-α MC learning from the same walks; RMS curves over 100 runs (online or batch); Example 6.4 batch answers |
| 4 | Q landscape (landmark) | `qgrid` (36 × 12 sub-cells: four action bars per cell), `qaxis`, `agent` | Q-learning, Sarsa, Expected Sarsa or Double Q on an editable gridworld, one update at a time or thousands of episodes; greedy path; last update drawn on its own bar (old value, target, δ) |
| 5 | Sarsa and the cliff | `duelS`, `duelE`, `duelQ`, `duelWall`, backup diagrams `k*` | Example 6.6 side by side (one run shown, 30 runs averaged); reward per episode, or reward against α (Fig. 6.3 shape) |
| 6 | Maximization bias | `mbQ`, `mbD`, `mbStates`, `mbWall`, `ttt1–3` | Two independent sets of noisy estimates (max of set 1 vs set 2 at set 1's pick); Fig. 6.5 % left (10,000 runs from `sim/rl.py`, or 1,000 live runs); afterstate boards |

Code: `src/rl.ts` (all numerics, mirrored bit-for-bit by `sim/rl.py`; `node cs640/09-model-free-rl/sim/check.ts` runs 37 cross-checks), `src/live.ts` (caching learners per state), `src/scene.ts` (blocks, paths, annotations), `src/overlay.ts` (custom label and chart painter), `src/study.ts` (tour), `src/quiz.ts` (check yourself), `src/main.ts` (dock, panel, update checker, grid editor, URL state).

Colour code: family plum = learned value, greedy choice, TD; grey = Monte Carlo, Sarsa, Double Q's second set; vermilion = TD error, the cliff, values off the drawn scale. Bars are white matte with a family-hue (or grey) cap; only small objects are filled.

## Tour

33 steps × 40 s = 22 min at 1×.

| Chapter | Steps | Time |
|---|---|---|
| 1 Without a model | Last week you had the map · Three ways to back up a value · Two tables to learn | 2:00 |
| 2 Temporal-difference prediction | Predicting the drive home · Monte Carlo waits for the outcome · TD learns from the next guess · A new office · A sample of the right-hand side · An exponential moving average · The TD error | 4:40 |
| 3 Is TD any good? | A random walk · TD beats Monte Carlo here · Batch updating · You are the predictor · Certainty equivalence | 3:20 |
| 4 Q-learning | Learn q* instead · Reading the landscape · Final states first · One update, by hand · Values flow back from the goal · How big a step? · How to sample: explore · Thousands of episodes · Solving or learning? | 6:00 |
| 5 On-policy and off-policy | Sarsa learns the policy it follows · Safe path or optimal path · Online, the safe path earns more · Expected Sarsa | 2:40 |
| 6 Maximization bias | A max of noisy estimates · Left looks better than it is · Double Q-learning · Afterstates · Check your own update | 3:20 |

26 of 33 steps cite Sutton & Barto ch. 6; 26 of 40 practice items cite it as their source (the rest are the instructor's items and slide-only topics). Steps that play: An exponential moving average (α sweeps 1 → 0.1), A random walk / TD beats MC / Batch updating (walks 0 → 100), Values flow back (episodes 0 → 40), Thousands of episodes (0 → 1,000), Safe path (episodes 0 → 500), A max of noisy estimates (40 fresh draws), Left looks better (episodes 0 → 300). Each still frame shows the finished state; play reruns it from zero.

## Instructor questions

hw06, practice 2 and practice 3 do not cover this lecture. Homework 5 True/False 2–3 are Monte Carlo / ε-greedy items for lecture 08 and are left to that map.

| Question | Answer | Step | Key |
|---|---|---|---|
| HW5 T/F 1: without a model, state values alone suffice for a good policy | False: need q, argmax_a q*(s,a) | Learn q* instead | official |
| HW5 T/F 4: MC waits for the episode end, TD can update after one step | True | TD learns from the next guess | official |
| HW5 T/F 5: Q-learning approximates q* independent of the policy followed | False (the policy decides which pairs are updated) | How to sample: explore | official (see Doubts) |
| HW5 T/F 6: because TD bootstraps it must wait for the end | False | The TD error | official |
| HW5 short 2: contrast MC and TD(0) targets | G_t vs first reward + estimate of the second state | Monte Carlo waits for the outcome | official |
| HW5 short 3: maximization bias and double learning | max of noisy unbiased estimates biased up; pick with one set, value with the other | Double Q-learning | official |
| Sample midterm Q8: why down-weight older samples in Q-learning | targets bootstrap from earlier, worse estimates and the policy changes: nonstationary targets | An exponential moving average | worked answer, not the official key |

## Practice set (Check yourself)

40 items: 7 instructor items above, 33 written for the map (19 True/False with one clause flipped, 14 short answer of two or three sentences), each linked to its step and marked "Worked answer, not the official key". Hand computations (TD with γ = 0.9; one transition computed three ways for Q-learning −2.25, Sarsa −2.5, Expected Sarsa −2.30625; the drive's TD revision at the car) are checked by `checkUpdate` in `src/rl.ts`; the in-map checker uses the same function and defaults to the same transition.

## Reading coverage (Sutton & Barto, chapter 6)

Rows follow `videos/cs640/09-model-free-rl-v2/READING_NOTES.md`, plus items it groups.

| Item | Source | Layer | Where |
|---|---|---|---|
| Notation: V vs v_WIP, (S_t, A_t, R_{t+1}, S_{t+1}) vs (s_i, a_i, r_i, t_i); terminal conventions | §6.1, §6.4–6.5 | exam grain (deeper) | Last week you had the map; Final states first (deeper) |
| GPI framing of control | §6.4 | exam grain | Sarsa learns the policy it follows |
| Sarsa update (eq. 6.7), quintuple, choose a′ before update, on-policy | §6.4 | exam grain | Sarsa learns the policy it follows; landscape method menu; checker |
| Sarsa convergence conditions (GLIE, ε = 1/t) | §6.4 | go deeper | Sarsa learns the policy it follows |
| Q-learning update (eq. 6.8), off-policy, convergence with all pairs updated | §6.5 | exam grain | One update, by hand; How to sample: explore; Thousands of episodes |
| Exercise 6.12: greedy Sarsa vs Q-learning | §6.5 | go deeper | Online, the safe path earns more |
| Expected Sarsa (eq. 6.9), variance, ε-greedy expectation, subsumes Q-learning | §6.6 | exam grain | Expected Sarsa; checker |
| Backup diagrams of Sarsa / Q-learning / Expected Sarsa (Fig. 6.4 style) | §6.4–6.6 | exam grain | Zone 5 backup diagrams (Sarsa learns the policy it follows) |
| Cliff walking: edge vs safe path, online reward under ε-greedy | §6.5 Ex. 6.6 | exam grain | Safe path or optimal path; Online, the safe path earns more |
| Interim and asymptotic performance vs α (Fig. 6.3) | §6.6 | exam grain | Expected Sarsa (board switched to "against α") |
| Windy gridworld; MC can fail when an episode may never end | §6.4 Ex. 6.5 | go deeper (one sentence) | Sarsa learns the policy it follows |
| Exercises 6.9–6.10 (king's moves, stochastic wind) | §6.4 | left out | variations of an example not otherwise used |
| Batch updating procedure | §6.3 | exam grain | Batch updating |
| You are the predictor (A/B) | §6.3 Ex. 6.4 | exam grain | You are the predictor (zone 3 bars and episode plate) |
| Batch MC = minimum squared error; batch TD = certainty equivalence / maximum likelihood; n² and n³ cost | §6.3 | exam grain | Certainty equivalence |
| Fig. 6.2 batch curves | §6.3 | exam grain | Batch updating (re-run: 100 runs, exact fixed points; `sim/rl.py` also iterates passes) |
| Maximization bias: max of unbiased estimates is biased | §6.7 | exam grain | A max of noisy estimates (live draws, averages) |
| A–B example, Fig. 6.5 | §6.7 Ex. 6.7 | exam grain | Left looks better than it is (10,000 runs) |
| Split-sample (bandit) argument and Double Q-learning (eq. 6.10), memory vs computation | §6.7 | exam grain | Double Q-learning; Double Q in the landscape method menu |
| Exercise 6.13 (Double Expected Sarsa) | §6.7 | go deeper (mention) | Double Q-learning |
| Two descriptions of v_π (eqs. 6.3–6.4); MC/DP/TD targets; sample vs expected updates | §6.1 | exam grain | Three ways to back up a value |
| Constant-α MC (eq. 6.1), TD(0) (eq. 6.2), tabular TD(0) | §6.1 | exam grain | Monte Carlo waits…; TD learns from the next guess |
| TD error (eq. 6.5); MC error as sum of TD errors (eq. 6.6); Exercise 6.1 | §6.1 | exam grain / deeper | The TD error (checked on the drive: 10 − 5 + 5 + 3 + 0 = 13) |
| Driving home example, Fig. 6.1, α = 1/2 revision 15 → 19, traffic jam remark, negative minutes for control | §6.1 Ex. 6.1 | exam grain | Predicting the drive home; Monte Carlo waits…; TD learns from the next guess |
| Exercise 6.2 (new office) | §6.1 | exam grain | A new office (simulated; our leg distributions) |
| Advantages of TD: no model, online, long or continuing tasks, exploratory episodes | §6.2 | exam grain | TD learns from the next guess (deeper); TD beats Monte Carlo here |
| Random walk MRP, true values 1/6…5/6 (Ex. 6.6) | §6.2 Ex. 6.2 | exam grain | A random walk |
| Ex. 6.3 (only V(A) changes, 0.5 → 0.45) | §6.2 | go deeper | A random walk (asserted in `sim/rl.py`) |
| Fig. 6.2 right / Ex. 6.4–6.5 (rates, dip and rise) | §6.2 | exam grain / deeper | TD beats Monte Carlo here |
| Convergence of TD(0) in the mean / w.p. 1; no proof of faster | §6.2 | exam grain | TD beats Monte Carlo here |
| Left panel of Fig. 6.2 (one run at 0, 1, 10, 100 walks) | §6.2 | exam grain | A random walk (walks slider; bars show one run) |
| Afterstates, tic-tac-toe, transfer between pairs; queueing; Ex. 6.14 | §6.8 | exam grain / deeper | Afterstates (our example boards) |
| Summary: one-step, tabular, model-free; signposts to n-step, TD(λ), planning, function approximation | §6.9 | exam grain | Two tables to learn (deeper); Solving or learning? |
| History: Sutton 1988, Watkins 1989, Watkins and Dayan 1992, Rummery and Niranjan 1994, John 1994, van Seijen 2009, van Hasselt 2010 | ch. 6 remarks | go deeper | Learn q*; How big a step?; Sarsa; Expected Sarsa; Double Q |
| Early history (Samuel, Klopf, Holland, bucket brigade) | ch. 6 remarks | left out | not exam material |

Slides: every slide is covered. 1–4 Last week…; 4–5 Three ways…; 5–6 Two tables; 8 note in deeper of A sample…; 9–11 drive steps; 12–13 A sample of the right-hand side; 14–15 An exponential moving average; 16 The TD error; 18–20 Learn q* instead; 21 Reading the landscape; 22–23 Values flow back; 23–25 Final states first; 26 One update, by hand; 27 How big a step?; 28 How to sample: explore; 29–30 Solving or learning?. The "???" discussion slides (3, 4, 11, 15, 22, 23, 28, 29, 30) are each answered in the step that carries them.

## Review passes

**Pass 1** (first full build, light, 33 steps; read every sheet):
- Chart boards stood behind their bars: bars hid the curves (new office, RMS, reward, % left). Moved every board beside its bars.
- Tall bars rendered as large grey blocks (front faces unlit by the engine's key light). Added a soft local front light; bars now read as white paper. Coloured bars became white bars with a family-hue cap.
- Overview was a long two-row strip of small islands (≈55% fill). Re-laid into four rows back to front with the landscape dominant; added the tour route; the content now fills roughly three quarters of the frame.
- Backups zone: tiny spheres floating above a blank plate. Spheres doubled, trees lowered onto the plate, formulas on the plate.
- Control backup diagrams overlapped each other in the frontal view (stacked in depth). Put them in a row in front of the reward board.
- Random walk: MC bars hidden behind TD bars. Interleaved them per state.
- Maximization-bias bars: one learning run at B was too noisy to show the bias (at episode 300 the max was below zero). Replaced with the §6.7 statistical argument made live: two independent sets of noisy estimates, max of set 1 against set 2 at that action, with 2,000-draw averages; Fig. 6.5 stays on the board.
- Pred view focused only one bar group; MC bars and episode plate were faded. Fixed ids. Large single-colour dark blocks (black terminal, ink caps, double group max) recoloured.
- The displayed Sarsa run (seed 1000) has a greedy path that loops at the start after 500 episodes; switched the display run to seed 8919 and stated the 30-run counts in the text.

**Pass 2** (light and night, 33 steps each, plus 17 interaction captures in `review/interact/`):
- Still frames of the play-driven steps showed empty boards or flat tables at fraction 0. Defaults now show the finished state; play reruns from zero.
- Landscape camera too low (a forest of bars); raised. "One update, by hand" and the checker framed the whole grid; now close on the agent with values on every bar.
- Office example at α = 0.1 barely separated TD and MC in 30 days; default α = 0.2 and the text quotes the computed RMS values.
- Overview labels (walk letters, duel titles) collided; restricted to zone pills and a few landmarks. Value labels now use a real minus sign. Bias status line shortened, "true −0.1" label moved so it is not dropped.
- Checked: hover card on a landscape bar, pin and frame, three single updates, +1,000 episodes, painted walls, checker correct and "use the last update", playing episodes / walks / draws mid-animation, quiz answered, orbit in night mode, 1280 × 720 overview, landscape and duel board, index search. `errors.txt` in both folders: no errors.

**Final check** after the pass-2 fixes: rebuilt, re-shot light and night (33 + 33) and the 17 interaction captures (`node cs640/09-model-free-rl/review/tools/interact.mjs`); sheets looked at, no browser errors.

**Pass 3** (orchestrator polish; light and night re-shot, 33 + 33, every sheet looked at):
- Drive bars and chart boards still read as mid-grey slabs. Front fill light raised from 0.75 to 1.35, so vertical faces facing the camera now read white; drive bars slimmer (gap 0.30 to 0.42). Every drive bar now carries a plum cap at its prediction level; the actual outcome (home) has a grey cap, so plum means "prediction" and the red arrows stay the errors. Boards (reward, RMS, office, % left) now read white in light mode.
- Landscape steps 20–24 looked alike. Each landscape step has its own camera (Reading the landscape close on the agent; Final states first close on the goal; Values flow back seen from the goal end; How to sample from the left; Thousands from above; Solving from the right). A title over the table states method, episode number and update count, and a second line says what the dashed line is. The dashed ink polyline is the agent's path in the current episode so far (or the last finished episode). Non-greedy arms are white, greedy arms plum.
- Overview: landscape enlarged (cell 4.0 to 4.6, tallest bar 7.5 to 8.5) and now clearly the largest object; backup diagrams larger (nodes 2.2 to 2.9) and their titles hidden at overview distance.

## Engine requests

- Unit label is hard-coded "Unit 4" in the header; patched after mount to "Unit 2".
- Custom paint hook: the map replaces the private `paint` (labels, charts on boards, landscape annotations) as 04 does; an official overlay hook would be safer.
- Custom tint dims colour by |value| / peak; maps that colour by category must pass constant values and keep the real numbers in closures.
- Key light leaves front faces of tall white bars mid-grey; this map adds a soft front directional light locally (`main.ts`). A shared fill-light setting would keep maps consistent.
- `commit()` re-frames the camera instantly; this map updates geometry without commit when only heights change, so orbiting survives a playing animation. An engine "update without reframe" would remove the workaround.
- Floor is placed at the lowest block; signed bars therefore stand from an offset baseline (maximization bias) instead of hanging below zero.
- View focus is per block, so a close-up on one landscape cell frames the agent sphere with a large padding.

## Doubts

- HW5 True/False 5: the official answer is False, while S&B §6.5 uses the phrase "independent of the policy being followed". The map teaches the instructor's answer and explains the condition (every pair must keep being updated).
- Slide 21 prints the recursive q* without γ (the undiscounted case); slide 26 prints r_n for r_i. Both noted in the steps.
- Goal convention: the slides set Q[final, ·] to the final state's reward; the book uses 0 for terminal states and puts the reward on the last transition. With the cliff's goal reward 0 they agree; with a non-zero goal reward the map follows the slides and pays the −1 step reward on entry as well.
- The new-office leg distributions (means 8, 15, 10, 7, 3; sds 1.5, 5, 4, 3, 1) are ours; the book gives none.
- Number of actions at B (10) is ours; the book says "many".
- Fig. 6.3 analogue uses fewer runs than the book (20 runs for the first 100 episodes, 3 for episodes 1,001–2,000), so its long-run curves are noisier; its shape matches.
- The afterstate boards are our example in the spirit of the book's figure.
- Single runs shown on tables (landscape seed 1, duel seed 8919) are representative but individual; the text states the multi-run counts where they matter.
