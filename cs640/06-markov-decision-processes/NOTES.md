# 06 · Markov decision processes — map notes

## Architecture

Three islands sit at the front of a harbour, and behind each one its wake stretches into the future. The wake is a deck showing where the probability is k steps ahead, with a rising staircase of discounted expected cargo beside it. The staircase levels off at the island's value, and a thin ink rod marks the height set by the linear solve (I − γP)⁻¹ℛ. Time recedes away from the viewer and value is height.

The model is one small MDP that the student can edit: Beacon, Grove and Cinder, with actions drift and steer, γ = 0.8. It is the same world as the lecture's film. Everything on the table is computed live in TypeScript from that model (`src/model.ts`, `src/state.ts`). The Python reference run (`sim/mdp.py` → `data/reference.json`, `sim/checks.txt`) checks the TypeScript: `node cs640/06-markov-decision-processes/sim/check.ts` passes 311 checks, and the seeded Monte Carlo matches the Python run exactly.

Six zones share one table, numbered in the overview in lecture order (click a number to fly there):

| Zone | Where | What is in it |
|---|---|---|
| 1 Islands | front centre | three white plinths, arched channels (thickness = p), the 3 × 3 transition matrix as bars, the history test (40,000-step run) |
| 2 Voyages | front left | the voyage ledger (Rₜ₊₁, γᵏ, γᵏR, Gₜ), filled backwards; Monte Carlo running means on bleacher risers, converging on the ink rods |
| 3 Wakes | centre back, the landmark | per island: a 16-row share deck (mass after k steps), a staircase of partial sums, and the rod at v |
| 4 Helm | front right | backup diagram for any island (π- or max-weighted edges, q at the action nodes), policy league (all 8 deterministic rules, v* row, your π row), recycling-robot transition graph |
| 5 Gridworld | back right | S&B Fig. 3.2 (signed ramp) and Fig. 3.5 v* with arrows for every optimal move |
| 6 Golf | back left | schematic course: v_putt terraces and q*(s, driver), contour bands alternating marine/pale |

Colour code: marine bar height is a value or a probability. Pale marine means a negative value. Light marine marks rows that are not chosen (league rules, γᵏ weights). Thin ink rods are the exact solve. The grey density on the wakes is probability mass. Vermilion appears only where the history test finds a mismatch, and on the book's signed ramp for the gridworld under the random policy. The focus yellow is the engine's.

Panel kits, which appear only in the steps that need them: a transition-row editor with validation and Normalize; an expected-cargo editor; a ledger with presets (Ex. 3.8, Ex. 3.9, +1 forever, maze, pole, episodic and continuing); a **return checker** that takes any reward list, γ and your G₀, and shows the backward recursion; a **one-step backup checker** (average over π, or max for v*), where you fill the values from the map or type your homework's numbers and then enter your answer; a **small value-solve checker** that shows I − γP, v and the residual and marks each of your values ✓/✗; a policy slider for each island; the history-test wind selector (Markov, momentum, momentum with the last move added to the state); and recycling-robot sliders (α, β, r_search, r_wait, γ). The dock holds γ, the island, the policy preset, the number of voyages, New voyages and Reset. The whole state, including edits, round-trips through the URL hash. That was verified: a reload restored γ = 0.5 and the same step.

## Tour

7 chapters, 33 steps at 40 s each, about 22 minutes. Three steps animate on play: the wake rows pour in (*Pour and watch it settle*, *The expected cargo of each step*), Monte Carlo checkpoints accumulate (*Thousands of voyages*), and the returns fill backwards (*Work backwards*).

| Chapter | Steps |
|---|---|
| 1 Only the present matters | Where will the boat be next? (overview) · Only the present matters · Put enough in the state · Choosing what goes in a state |
| 2 Markov chains | Each island pours its row · Pour and watch it settle |
| 3 Rewards and returns | Cargo on departure · Say what, not how · Add up the future · Cargo that spoils · Work backwards · One notation for both kinds of task |
| 4 Value of a reward process | Thousands of voyages · The expected cargo of each step · One step, then the rest · Solve it in one shot |
| 5 Decisions | The agent and its environment · Actions change the odds · The recycling robot · MDPs versus search · A rule at every island |
| 6 Value of a policy | State values and action values · Backup diagrams · Two halves of one backup · Gridworld under a random policy · Golf with only the putter |
| 7 Optimal value | Better in every state · Choose, then average · q*: the lookahead, cached · Golf with a driver first · Solving the gridworld · The robot's two equations · Why not just solve it? |

## Instructor questions

| Question | Answer | Step | Kind |
|---|---|---|---|
| Sample midterm Q6: what the Markov property means for the rewards of an MDP | The next reward's distribution depends only on (Sₜ, Aₜ), not on earlier history | Cargo on departure | worked (no official key) |
| Sample midterm Q7: meaning of ℛᵃₛ + γE[vᵢ(Sₜ₊₁) \| s, a] | The value of action a in s, q(s,a), as a one-step lookahead on the current estimate | q*: the lookahead, cached | worked (no official key) |
| hw04 T/F 1: reward hypothesis | True | Say what, not how | official |
| hw04 T/F 2: v_π(s) is the immediate reward, independent of the policy | False | State values and action values | official |
| hw04 T/F 3: Bellman optimality averages over actions weighted by π | False | Choose, then average | official |
| hw04 Problem 1: how to get an optimal policy from q*, and why that is simpler than from v* | Official text quoted: argmax q*; v* needs the transition probabilities | q*: the lookahead, cached | official |
| hw06 T/F 1 (HMM set, same Markov definition) | True | Only the present matters | official |
| Hand computations in the homework style: a return, a one-step Bellman backup, a small value solve | The student enters the numbers and the map checks them | Work backwards · One step, then the rest / Backup diagrams / Choose, then average · Solve it in one shot | checkers |

The remaining items of hw04 (T/F 4–6, Problems 2–3) are about value iteration and policy iteration, so they belong to lecture 07 and are left to that map. Practice 2, which the brief names, is the policy-gradient set (lecture 10). It has no MDP-definition question, so nothing from it is used here.

The quiz has 31 items in all. Seven are the instructor's, as listed above. The other 24 are new, written in the instructor's style and labelled "Written for this map": true/false items with one flipped clause, and short answers. Each is linked to a step.

## Reading coverage (Sutton & Barto ch. 3, using the film's READING_NOTES sections)

| Reading item | Section | Treatment | Where in the map |
|---|---|---|---|
| v_π, q_π definitions; terminal value 0 | §3.5 (3.12)–(3.13) | exam-grain | State values and action values (+ T/F) |
| v*, q*; partial order; existence; ties share v*, q* | §3.6 (3.15)–(3.16) | exam-grain | Better in every state, policy league (+ 2 T/F) |
| v_π Bellman equation, backup diagram, open/solid circles, self-loop nodes | §3.5 (3.14), p. 59 | exam-grain | Backup diagrams, helm tree, backup checker |
| q_π from v_π and v_π from q_π; q_π Bellman | Ex. 3.17–3.19 | exam-grain | Two halves of one backup (+ T/F) |
| Expected next reward under π | Ex. 3.11 | go deeper | Two halves of one backup |
| Bellman optimality for v* (max then expectation, the arc in the diagram) | §3.6 (3.19), Fig. 3.4 | exam-grain | Choose, then average |
| q* Bellman equation; v* = max q*; π* = argmax q* | (3.20), Ex. 3.25–3.28 | exam-grain / go deeper | q*: the lookahead, cached |
| Greedy on v* is optimal; q* caches the lookahead | §3.6 | exam-grain | q*: the lookahead, cached (+ short answer) |
| Monte Carlo averaging of returns per state | §3.5 | exam-grain | Thousands of voyages |
| Agent–environment interface, trajectory, boundary is control, not knowledge | §3.1, Fig. 3.1 | exam-grain | The agent and its environment (+ T/F) |
| Bioreactor, pick-and-place, driving levels | Ex. 3.1–3.3 | go deeper | The agent and its environment |
| Four-argument p; p(s′\|s,a); r(s,a) | (3.2)–(3.5) | exam-grain | Actions change the odds (+ short answer) |
| r(s,a,s′) | (3.6) | left out | (beyond the slides' ℛᵃₛ; noted only as how the book writes the dynamics) |
| Recycling robot dynamics, transition graph | Ex. 3.3, Ex. 3.4 | exam-grain | The recycling robot, robot graph, robot sliders |
| Recycling robot optimality equations | Ex. 3.9, Ex. 3.23 | exam-grain / go deeper | The robot's two equations |
| Reward hypothesis, reward design (chess captures, maze −1) | §3.2, Ex. 3.7 | exam-grain | Say what, not how (+ 2 T/F) |
| Returns, episodic vs continuing, random T | §3.3 (3.7) | exam-grain | Add up the future |
| Discounting, γ = 0 myopic, finite return for bounded rewards | §3.3 (3.8) | exam-grain | Cargo that spoils (+ T/F) |
| Return recursion; Ex. 3.8 and 3.9 numbers; geometric series | (3.9)–(3.10), Ex. 3.8–3.10 | exam-grain | Work backwards, ledger presets, return checker (+ short answer) |
| Pole balancing, episodic vs continuing | Ex. 3.4, Ex. 3.6 | exam-grain | One notation for both kinds of task (presets) |
| Absorbing state, unified notation (3.11), S⁺ | §3.4, Ex. 3.5 | exam-grain | One notation for both kinds of task (+ T/F) |
| Adding a constant to rewards | Ex. 3.15–3.16 | go deeper | Gridworld under a random policy (+ T/F) |
| γ-dependent optimal choice (left/right loop) | Ex. 3.22 | go deeper | Better in every state (numbers from the sim) |
| Gridworld random policy values, centre check, A < 10 / B > 5 | Ex. 3.5, Fig. 3.2, Ex. 3.14 | exam-grain | Gridworld under a random policy (+ short answer) |
| Gridworld optimal values and policy; v*(A) = 24.4 | Ex. 3.8, Fig. 3.5, Ex. 3.24 | exam-grain | Solving the gridworld |
| Golf: v_putt, q*(s, driver), −3 from the tee | Ex. 3.6–3.7, Fig. 3.3 | exam-grain | Golf zone, two steps (+ T/F) |
| Golf v*, q*(s, putter) | Ex. 3.20–3.21 | go deeper | Golf with a driver first |
| Markov property is a restriction on the state | §3.1 | exam-grain | Put enough in the state (history test) |
| States and actions can be mental or abstract | §3.1 | go deeper | Choosing what goes in a state |
| Bandits versus MDPs: delayed reward, associative choice | ch. 3 opening | go deeper | Where will the boat be next? |
| Exact solution needs dynamics, compute and Markov states; backgammon 10²⁰ | §3.6 | exam-grain | Why not just solve it? (+ short answer) |
| Heuristic search as an unfolded Bellman equation | §3.6 | go deeper | MDPs versus search |
| Tabular vs parameterized; online focus on frequent states; TD-Gammon | §3.7 | exam-grain / go deeper | Why not just solve it? (+ T/F) |
| Historical remarks (Bellman 1957, HJB, Shannon, MENACE …) | §3.8 | left out | not examinable at this grain |
| Optimal policy may randomize over maximizing actions only | §3.6 | left out | the league shows deterministic rules; ties are shown in the gridworld |
| Random reward counts vs means (joint table detail) | Ex. 3.4 | left out | the map keeps expected rewards, as the slides do |

Slides covered in order: 1–6 (sequential decisions, Markov property, state design), 7 and 9–12 (Markov chains), 14–15 (rewards), 16–18 (returns, episodes, discounting), 19 (simulation), 20–22 (Bellman equation for an MRP and the linear solve), 24–26 (MDPs, examples, MDPs vs search), 27 (policies), 28–31 (optimal value, Bellman optimality), 31's open question (how to maximize) is left to lecture 07.

## Review passes

**Pass 1** (first full build; all 33 steps, light and night). What I found:
- The wake rods and the Monte Carlo rods were wide ink plates. From the overview they read as tall black walls, and in *Thousands of voyages* black slabs covered the rows. That is the "large solid black blocks" fault.
- The policy league drew the best rule and the v* row in solid ink. These were large black bars.
- The γᵏ row of the ledger was ink, so a row of black blocks.
- Unused ledger columns kept the default marine and looked like data.
- The ledger was seen too low: the Gₜ row (front, tallest) hid the rows behind it, and engine chips piled up on the row labels.
- The gridworld v* arrows were drawn across the cell captions, and the v* bars made a tall wall.
- Golf terraces were nearly indistinguishable (one low-contrast ramp).
- Takeaways showed raw `Σ_k γ^k` and `p_ij`, and the step title read "v_π and q_π" with a literal underscore.

What I changed:
- Rods are now thin ink rails, 0.3 wide on the wakes and 0.2 deep on the Monte Carlo rows.
- In the league, the best rule and the v* row are full marine and the other rules are light marine. The body text was updated to match.
- γᵏ is light marine, and unused columns are tinted white matte.
- The ledger camera is steep, the bars are lower, the engine chips on the ledger rows are off, and my own row chips use Unicode subscripts.
- The arrows start at 0.42 of the cell and are drawn in the panel colour. v* height is now 0.15 per unit.
- Golf strokes alternate marine and pale, which gives readable contour bands.
- All takeaways use KaTeX or Unicode, and the step is titled "State values and action values".

**Pass 2** (rebuild; all steps again, plus the interaction captures in `review/interact/`). What I found:
- *Thousands of voyages* was still a wall: the back rows hid behind the front rows.
- The league row labels fell outside the frame.
- Hover cards showed `S_{t+0}`.
- The robot output overflowed the panel.
- The γ field in the backup checker floated beside the select.
- An empty "your v" box counted as 0, so the solve checker marked a blank as wrong.

What I changed:
- The Monte Carlo rows now sit on bleacher risers (the back rows are 1.5 and 3 units higher), with a front camera. All three rows and their rods are readable, and the n = 1 / 48 / 2000 marks sit under them.
- League rows carry short codes (D D S) with a key chip "B G C · D drift, S steer", on the right.
- A `pretty()` pass turns `_{…}`/`^{…}` into Unicode in every label and hover card.
- The robot output is split over four lines, and the γ field has its own row.
- An empty input is now NaN.

Interaction captures checked by eye (`review/interact/`, log in `log.txt`):
- Clicking zone pill 5 flies to *Gridworld under a random policy*.
- Hover cards on a wake cell and a stair step show the inputs outlined in yellow.
- Pressing play shows the reveal half-way.
- The return checker reports "Correct: G₀ = 2.000" for Ex. 3.8, and "Not quite. G₀ = 19.073" for 2, 7, 7, 7 at γ = 0.9 (checked by hand: 2 + 6.3 + 5.67 + 5.103).
- The backup checker gives "Correct" for 8.34 at Beacon, and its lines match the numbers in the body text.
- The two-state solve gives v = 3.836, 2.466, which checks by hand.
- With γ = 0.5 every zone rescales, and the hash reload restores the same state.
- The "Optimal rule" preset gives v = v* = 9.29 · 11.75 · 6.07.
- A bad row is rejected with "Beacon's row sums to 1.400", and Normalize then applies it.
- With the momentum wind plus the augmented state, the largest row gap is 0.034, read as Markov.
- With robot β = 0.1, searching when low drops to q* = 3.82 and recharging becomes best.
- The quiz and index tabs work, and so do night mode and orbit.

## Engine requests

- The header unit label is hard-coded as "Unit 4". This map patches the `.brand` text node to read "Unit 2".
- There is no per-instance colour override for custom blocks: the map wraps the private `colorize` (see `src/overlay.ts`). A public `tint(i)` on Block would remove the wrapper.
- There are no path labels: edge chips (π, p, α/β and reward) are drawn by the overlay from the private `links` curves.
- There is no way to suppress the label chip of a block while keeping its hover name. The overlay blanks labels of blocks with priority < 0 through a wrapped `paint`.
- Cell captions are drawn at 12 px (below the 13 px minimum in SPEC), and the legend truncates long block labels.
- A `familyHue('06')` entry: it falls back to #0F6E6E, so this map sets marine #1E7F78 explicitly.

## Doubts

- The golf course is schematic: our geometry, a 24 × 9 grid, green radius 2.6, putt range 4, drive range 9.5. The book gives only the shape of Fig. 3.3, and our numbers were tuned so that the tee reads −6 / −3 as in the book. The terrace pattern is ours.
- The recycling robot's numbers (α 0.7, β 0.4, r_search 2, r_wait 0.5, γ 0.8) are ours. The book keeps them symbolic, and the map says so in the step and the panel.
- Slide 24 prints Pr[Sₜ = j | Sₜ = i, Aₜ = a]. We read it as Sₜ₊₁ and say so in *Actions change the odds*.
- The slides write the MRP's value as v* ("* denotes optimality"). The map follows them in chapters 2–4 and switches to v_π / v* once actions appear. A T/F item covers this.
- The momentum wind in the history test (60% repeat of the last move) is our construction for slide 6's velocity point. It is not from the deck.
- Sample midterm Q6 and Q7 have no official solution in `content/`. The answers given are worked answers.
