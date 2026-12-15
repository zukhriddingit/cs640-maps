# 04 · Adversarial search and multiagent systems: map notes

## Architecture

**One game, three views on one table. A board at the foot of a tall game tree grows it; values climb from the leaves (minimax, alpha–beta). Made all at once, the same moves fold the tree into a payoff matrix standing opposite, whose equilibrium is the saddle of its surface. Strategies, search cost and many agents are smaller wings.**

The dominant axis is height: the landmark tree (42 units wide, 28 tall) stands at the back centre, and values travel up it. Labels at its side give the level of each row (MAX, MIN, leaves). Two dashed forest routes, drawn only in the overview, carry the flow: from the board up and over the tree into its root ("a position grows a tree"), then out of the root, over and down to the information-set tree and matrix front right ("moves made at once fold it"). The opening view shows the tree solved (minimax values and the principal variation). There are six numbered zones with floor between them. Each name on the table is a clickable link to that zone's first stop.

| # | Zone | Place on the table | What stands there | Live computation |
|---|---|---|---|---|
| 1 | Games | front centre, at the tree's foot | A tic-tac-toe board you can play from the dock: white squares, ink X and O. The best square is tinted and every blank shows its depth-limited value. To its left lies the four-kinds-of-game table: a white 2 × 2 (full or partial information × no chance or chance) with an example on each square. A chess board, two dice, three hidden Stratego pieces and a dealt hand. | `depthLimited` searches from the current board at any depth from 1 to 9. |
| 2 | Strategies | back-left wing | The sharing game (Andy and Barb) in extensive form, with payoff bar pairs at the leaves. In front of it lies the fire-alarm multiagent decision network. | `sharing` gives Andy's choice for Barb's plan and a bribe toggle, and flags Nash and subgame-perfect profiles. |
| 3 | Game tree (landmark) | back centre | The tree stands upright: MAX nodes are boxes, MIN nodes spheres. Next to it stands the α–β window rail. Pruned edges carry vermilion `//` marks, the principal variation is drawn in forest, and a yellow ring marks the current node. | `alphabeta` follows slide 26 (fail-soft) and records an event log. `snapshot` replays any prefix of it. `minimax` can reveal values one level at a time. `reorder` can draw the tree as typed, shuffled, best first or worst first. The root window can be full, [f−1, f] or [f, f+1]. |
| 4 | Search cost | front-left wing | One row of three bar groups on a log scale: a uniform tree (all leaves, random order, best first, worst first), the whole tic-tac-toe game (549,946 / 18,297 / 2,312 / 420 positions), and iterative deepening at depths 1 to 9. | `uniformCosts(b, d)` averages 30 shuffles. `search` runs the full game. |
| 5 | Simultaneous moves | front right | The payoff matrix: white tiles with a forest bar for the row player and a grey bar for the column player. Pure Nash cells are outlined. Dominated rows and columns are struck through in elimination order. The row minima and column maxima sit in the margins. Behind the matrix stands the same game as a tree, with an information-set loop. For 2 × 2 games, a 21 × 21 expected-payoff surface to the matrix's left shows the learning trajectory. | `analyze` finds best responses, pure equilibria, iterated strict dominance (including two-way mixtures), weak dominance and dominant strategies. `supportEnumeration` finds mixed equilibria. `expected` builds the surface. |
| 6 | Many agents | front-right wing | The VCG meeting scheduler (declared values, sums per day, payments), the Condorcet cycle and the commons (100 people). | `vcg`, `commons`. |

**Why this architecture.** The exam asks for hand traces of minimax and alpha–beta (practice 1 T/F 5–6, plus the "check your own trace" request in the brief). It also asks about normal-form reasoning: dominance, Nash equilibrium and mixed strategies. The tree is therefore the landmark at the centre back, and the matrix sits at the opposite corner of the same table.

Folding a tree into a matrix (zone 5's information-set tree, standing behind the matrix) is the lecture's main idea made physical. Perfect information gives a tree you can solve by backing up values; simultaneous moves give a table you solve by equilibrium. The board feeds the tree, so the student meets one real game in both places.

**Colour code** (stated once, in the header legend):

- Forest `#3F7D4E` is MAX, player 1, and the principal variation.
- Grey `#77726A` is player 2.
- Vermilion is used only for pruned edges, eliminated strategies and wrong answers in the checker, always as outlines or strike-throughs.
- Yellow is used only for the current alpha–beta node and hovered or selected objects.
- The signed blue–red ramp appears only on the 441-cell payoff surface.

**Files**

- `sim/solve.py` is the reference solver. It asserts the lecture's equations and writes `data/solved.json`.
- `sim/check.ts` runs the TypeScript model under node and compares it with that JSON. It reports *74 checks passed*.
- `src/model.ts` holds the pure algorithms and has no DOM. `src/presets.ts` holds the trees and games.
- `src/scene.ts` builds the world for a given state. `src/overlay.ts` replaces the engine's label pass with labels that know the subject. `src/study.ts` holds the tour, `src/quiz.ts` the practice items, and `src/main.ts` the dock, the panel extras and the state.

## Tour

There are 39 stops at 40 s each, so the tour is **26 minutes** at 1×.

| Chapter | Stops | Starts at |
|---|---|---|
| 1 What is a game? | Your move, and theirs · Four kinds of game · Opponents adapt · Win, lose or draw | 0:00 |
| 2 Game trees and strategies | From a board to a tree · Branching, depth and ply · A strategy answers every question · Features instead of states | 2:40 |
| 3 Minimax | Values climb from the leaves · Who commits first? · Loops and repeated positions · AND–OR trees and QBF | 5:20 |
| 4 Too big to search | b to the d · Stop early and guess · Answer whenever asked | 8:00 |
| 5 Alpha–beta pruning | What if I stop looking? · Some leaves cannot matter · Carry a window down · The book's tree · Order decides how much you skip · b^(d/2) and b^(3d/4) · Exact inside, bounds outside · MTD(f): guess, then test · Check your own trace | 10:00 |
| 6 Moving at the same time | A table instead of a tree · Bob cannot see Alice's hand · No pure answer to a guessing game · Nash equilibrium · Many equilibria, or a bad one · Threats you would not carry out | 16:00 |
| 7 Finding equilibria | Cross out what never pays · Search the supports | 20:00 |
| 8 Many agents | Voting can go in circles · Design the game · Pay what you cost the others · The tragedy of the commons | 21:20 |
| 9 Learning to play | Learn against the opponent · A policy that wanders · Fictitious play and AlphaZero | 24:00 |

**Scrubbing.** Play drives the step's own quantity.

- Alpha–beta steps step through the event log one event at a time.
- "Values climb" reveals the tree one level at a time.
- Deepening steps raise the depth limit.
- The policy-iteration step draws the learning path.
- The commons step moves the number of drivers.

**Panel extras.**

- Alpha–beta stops have a call log. You can click any line to jump to that event.
- "Check your own trace" has a tree editor. Enter your root value and the leaves you think are never visited; the checker tells you which ones you got wrong.
- Matrix stops have an editable payoff table (cells, plus add or remove rows and columns, up to 4 × 4). The analysis of dominance and equilibria below it is recomputed after each edit.

## Instructor questions

hw03 has no game-tree question. I checked its page images and found no tree. The sample midterm has nothing for this lecture. Practice 3 problem 1 (the GAN minimax) belongs to another lecture. The instructor's questions for this lecture are therefore the two practice 1 true/false items. Neither has an official solution.

| Question | Answer | Step that teaches it | Key |
|---|---|---|---|
| Practice 1 T/F 5: in the minimax formulation of a two-agent zero-sum game, a MAX node is controlled by the agent trying to maximize the value and a MIN node by the agent trying to minimize it. | True | Values climb from the leaves (also Win, lose or draw) | Worked answer, not the official key |
| Practice 1 T/F 6: the amount of pruning achieved by α–β is independent of the order in which children are examined. | False. Order changes the pruning, not the value. | Order decides how much you skip (also b^(d/2) and b^(3d/4)) | Worked answer, not the official key |
| Brief: enter a homework tree's leaf values and check your own minimax and alpha–beta trace. | Tree editor plus checker. It reports the root value, the pruned leaves, every internal value and the full call log. | Check your own trace | Live check |

## Practice set

The "Check yourself" tab has 42 items: the 2 instructor items above plus 40 written for this map. True/false items flip one clause, and short-answer items involve computation.

The 40 cover every chapter: kinds of game, strategies, d^(2ⁿ), maximin versus minimax, QBF, the textbook 3 × 3 trace, the slide-25 pruned leaves, Example 14.8's windows, the Knuth–Moore count, bounds, MTD(f), information sets, the existence of Nash equilibria, the penalty-kick indifference, the prisoner's dilemma, hawk–dove, subgame perfection, iterated elimination in Example 14.15, the support constraints, Arrow, Gibbard–Satterthwaite, the VCG payment, the commons, stochastic policy iteration, fictitious play and multiagent Q-learning.

Each item links to its stop and carries the line "Worked answer, not the official key".

## Reading coverage

Reading: AIFCA 3e chapter 14 (Poole and Mackworth), read in full. Levels: **Exam** means the item is in a stop's body or exam takeaway. **Deeper** means it sits behind "Go deeper". **Out** means left out.

| Source and section | Item | Level | Stop and object, or reason |
|---|---|---|---|
| §14.1 | Agents with their own information and utility; nature; mechanism; strategic agents | Exam | Opponents adapt; Four kinds of game |
| §14.1 | Cooperative, competitive, zero-sum and mixed interests; the two-shops example | Exam | Opponents adapt |
| §14.1 | Chess and Go (perfect information), poker (partial), robot soccer | Deeper | Four kinds of game · `kinds` cards |
| §14.2.1 | Normal (strategic) form: agents, actions, utilities; an action can be a controller | Exam | A table instead of a tree · `mxBase` |
| §14.2.1 Ex. 14.1, Fig. 14.1 | Rock–paper–scissors table | Exam | A table instead of a tree · game preset |
| §14.2.2 | Extensive form, run, strategy, strategy profile, utility of a profile | Exam | From a board to a tree; A strategy answers every question |
| §14.2.2 Ex. 14.2–14.3, Fig. 14.2 | Sharing game; 8 Barb strategies; 24 profiles; the (no, yes, yes) example | Exam | A strategy answers every question · `sA`, `sB*` |
| §14.2.2 | Nature nodes average by probability | Deeper | A strategy answers every question |
| §14.2.2 Ex. 14.4, Fig. 14.3 | Information sets; simultaneous moves as imperfect information | Exam | Bob cannot see Alice's hand · `fR`, `fC*`, dashed loop |
| §14.2.3 Ex. 14.5, Fig. 14.4 | Multiagent decision network (fire alarm); d^(2ⁿ) strategies; other compact representations | Exam / Deeper | Features instead of states · `mFire`…`mU2` |
| §14.2.3 | Perfect information as a totally ordered network with no forgetting | Deeper | Features instead of states |
| §14.3 | Perfect-information games; backward induction | Exam | Values climb from the leaves |
| §14.3 Fig. 14.5 | GameTreeSearch: utility vector, first strict best, returns a path | Exam / Deeper | Values climb from the leaves |
| §14.3 Ex. 14.6 | Barb's tie changes Andy's best move; why one scalar fails outside zero-sum games | Deeper | A strategy answers every question |
| §14.3.1 | Zero-sum minimax; MIN maximizes the negation | Exam | Win, lose or draw; Values climb from the leaves |
| §14.3.1 Ex. 14.7, Fig. 14.6 | The pruning argument does not depend on unseen leaves or subtree size | Exam | Some leaves cannot matter; The book's tree · `n*` |
| §14.3.1 Fig. 14.7, Ex. 14.8 | MinimaxAlphaBeta and its call trace (root 7) | Exam | The book's tree · call log, rail |
| §14.3.1 | α prunes MIN nodes, β prunes MAX nodes; initial call (−∞, ∞) | Exam / Deeper | Carry a window down |
| §14.3.1 | Child ordering; effort spent on ordering in real games | Exam | Order decides how much you skip |
| §14.3.1 | Evaluation function; trade-off between evaluation cost and search depth; an empirical question | Exam | Stop early and guess · `board` |
| Exercise 14.2 | Tic-tac-toe, X's fourth move with three blanks | Exam | From a board to a tree · `.O.XOXOX.` tree |
| §14.4 | Stochastic strategies, support, expected utility of a profile | Exam | No pure answer to a guessing game |
| §14.4 Ex. 14.9–14.10, Fig. 14.8–14.9 | Penalty kick; P(goal) formula; the lines meet at 0.4 and 0.48 | Exam | No pure answer…; Nash equilibrium · `surf` |
| §14.4 | Best response; Nash equilibrium; Nash 1950 existence | Exam | Nash equilibrium |
| §14.4 Ex. 14.11, Exercise 14.3 | Hawk–dove; mixed hawk probability R/(R+2D) | Exam / Deeper | Many equilibria, or a bad one · R and D sliders |
| §14.4 Ex. 14.12, Exercise 14.5 | Football or shopping; mixed 2/3 and 1/3 | Exam / Deeper | Many equilibria… · game preset |
| §14.4 Ex. 14.13 | Take or give (prisoner's dilemma); tit-for-tat; Exercise 14.8 | Exam / Deeper | Many equilibria… · game preset |
| §14.4 Ex. 14.14 | Infinitely many equilibria; the 1.9/0.1 bribe; empty threats; subgame perfection | Exam | Threats you would not carry out · bribe toggle |
| §14.4.1 | Strict and weak domination; iterated elimination; order dependence of weak domination | Exam / Deeper | Cross out what never pays · strikes |
| §14.4.1 Ex. 14.15 | The elimination chain c₁, f₂ (by a mix), b₁, e₂, leaving (a₁, d₂) | Exam | Cross out what never pays · `mxBase` |
| §14.4.1 | Support enumeration; indifference constraints; 2ⁿ − 1 supports | Exam | Search the supports · editor analysis |
| §14.4.1 Ex. 14.16 | Penalty kick solved by indifference (0.4, 0.3) | Exam / Deeper | Nash equilibrium |
| §14.5 Ex. 14.17 | Condorcet paradox | Exam | Voting can go in circles · `cdX`… |
| §14.5 Prop. 14.1 | Arrow's impossibility theorem and its five conditions | Exam / Deeper | Voting can go in circles |
| §14.6 | Mechanism design; dominant-strategy truthful; economically efficient | Exam | Design the game |
| §14.6 Ex. 14.18 | Meeting scheduler; lying moves the meeting | Exam | Design the game · lie slider |
| §14.6 | Revelation principle; Gibbard–Satterthwaite | Deeper | Design the game |
| §14.6 Ex. 14.19 | VCG payments (3, 1, 0); a lie costs Alice 8 | Exam | Pay what you cost the others · `vcgU`, `vcgS` |
| §14.6 | Second-price auction; ascending auction with proxy bids | Deeper | Pay what you cost the others |
| §14.7.1 | Learning in perfect-information zero-sum games; one Q for both sides; a weak opponent teaches bad habits | Exam / Deeper | Learn against the opponent |
| §14.7.2 Fig. 14.10 | Stochastic policy iteration | Exam | A policy that wanders |
| §14.7.2 Ex. 14.20, Fig. 14.11 | Penalty kick run: first point (0.455, 0.545); cycling | Exam / Deeper | A policy that wanders · our seeded run of 20,000 steps |
| §14.7.2 | Convergence in dominance, prisoner's dilemma and coordination games | Deeper | A policy that wanders |
| §14.7.2 Ex. 14.21 | Fictitious play; exploitability | Exam | Fictitious play and AlphaZero (run computed in `solved.json`, not drawn) |
| §14.7.3 | AlphaZero: self-play, value and policy network, MCTS, loss terms | Exam / Deeper | Fictitious play and AlphaZero |
| §14.8 Ex. 14.22 | Tragedy of the commons; the 99 tax | Exam | The tragedy of the commons · `commons` |
| §14.8 | Difficulties of the tax; Perrault et al.; Stackelberg security games | Deeper | The tragedy of the commons |
| §14.10 | History: checkers 1952 and 1961, Deep Blue 1997, AlphaGo 2016, Pluribus | Deeper | Fictitious play and AlphaZero |
| §14.10 | Cicero (Diplomacy), Kramár et al. negotiation, Hanabi (SmartBot versus Other-Play), MAIDs, general game playing, the Hart–Edwards, Knuth–Moore, Pearl and Ballard citations, Hardin and Ostrom | Out (Knuth–Moore kept as the best-case count) | Pointers to further reading, not chapter content an exam can test without the papers |
| Exercise 14.1 | GameTreeSearch with nature nodes | Deeper (one line) | From a board to a tree |
| Exercises 14.4, 14.6, 14.7 | Find the equilibria | Exam | Search the supports · game presets with live answers |
| Exercises 14.9–14.10 | Variants of policy iteration (decayed counts, ε-shifts, off-policy) | Out | Implementation variants without a result in the text; would need their own simulation |
| §14.9 | Review list | — | Covered by the chapter structure above |

**Slides** (all 31): plan (s1–2), what a game is (s3), kinds of game (s4), adversaries (s5–6), results and perspective (s7–8), game trees (s9), measures (s10), minimax and maximin values (s11–14), the minimax algorithm (s15), loops (s16), AND–OR trees (s17), QBF (s18), cost (s19), depth limits and heuristics (s20–21), iterative deepening (s22), the thought experiment (s24), alpha–beta (s23, s25–26), speedups (s27–28), bounds (s29), MTD(f) (s30), summary (s31). Each has a stop. The order of the stops is the deck's order, with the reading's material inserted where it belongs.

## Review passes

All screenshots come from `node tools/shots.mjs 04-adversarial-search`: 39 stops, light and night, 1440 × 900, into `review/shots/`. Interaction captures come from `review/tools/interact.mjs` into `review/interact/`. They cover hover, dock buttons, child order, shuffle, the null window, orbit, the trace checker (wrong answer, right answer, parse error), hash restore, the payoff editor, board play, toggles, a zone-name click, the quiz, and 1280 × 720. `review/tools/probe.mjs` loads one hash for quick looks.

**Pass 1** (first full render; all 10 sheets read).

- *Node values missing in alpha–beta mode.* Value fonts had fractional pixel sizes ("16.52px"), and the collision rectangle parsed them as 52 trillion pixels, so every value was rejected. Fixed: sizes are rounded and the parse accepts decimals.
- *Overview too wide and flat.* The content filled a narrow middle band and the right edge was clipped. The decision network moved beside the sharing tree, the front row moved forward to z = 16–17, the camera was raised to about 42°, and the dashed tour route (which cut through the landmark tree) was removed. The numbered names remain.
- *Search cost occluded itself.* Three rows of bars stood behind each other. Fixed by putting them in one row (uniform tree, whole game, deepening) with axis labels and tags in front.
- *Payoff matrix unreadable.* Tall bar slabs hid the centred "a, b" labels. Bars are now shorter and thinner (gap 0.5, height 1.5), each bar carries its own value on top, and the camera looks down at about 57°. The Nash and maximin tags moved behind the matrix so they stay in frame.
- *Black zero bars.* A custom tint is dimmed by value, so zero payoffs (sharing game) and small counts (cost bars) rendered almost black. All bar blocks now pass constant values, with real numbers in the height closures.
- *VCG bars were dark solid masses* (sum per day in ink). The bars are thinner, the chosen day is forest and the others grey. Alice's lie label was vermilion, which is reserved; it is now ink.
- "From a board to a tree" framed the tree and the far-away board together and both came out tiny. It now frames the tree.
- Learning trajectory default: the Nash stops now hide the path (learn = 0), and the policy stop shows the whole 20,000-step run.
- MADN labels overlapped their spheres (moved toward the back). The smallest canvas text went from 12 px to 13 px.

**Pass 2** (full render after the fixes; all 10 sheets read, plus 17 interaction captures).

- Confirmed fixed: node values and bounds (≤ 4, ≥ 7) render in every alpha–beta stop. The cut marks, rail, α/β chips and yellow ring agree with the call log (checked by reading stop 18: l is called with (5, +∞), β drops to 7, and 4 ≤ α = 5 cuts L5). The overview, cost row, matrices (Ex. 14.15 strikes in order 1–4 with the "beaten by ½·d₂ + ½·e₂" chip), VCG and sharing game all read correctly in light and night.
- *Wrong number in prose.* The "Branching, depth and ply" deeper text said the average branching was 13/10 = 1.3. The dock computed 1.68 = 32/19. The text was wrong and now says 32/19.
- *An unverified number.* "5,478 legal positions" came from memory. It is now checked in `sim/check.ts` with our own move generator (5,478).
- *Toggles showed no state.* The sharing-game and VCG flags are buttons with aria-pressed. A filled check box now shows the state.
- *The checker blanked the tree on a parse error.* It now keeps the current tree and appends "The tree on the table is unchanged."
- Board values were 13 px on 2.8-unit squares; they now scale to 20 px.
- The commons' average-person bar was ink; it is now grey.
- The search-cost cameras were lowered so the bars read as heights (from 0.62 to 0.36–0.40).
- The hover capture at first missed every node (the pointer was over empty floor). It now targets a leaf.

**Pass 3** (verification render after the pass-2 fixes; errors.txt "no errors" for shots and interaction. I looked at light sheets 02 and 05, night sheets 03 and 05, and at full size: hover tooltip, checker parse error, hash restore).

- Confirmed: the cost stops read as bar heights with the lower camera. The hover tooltip names the leaf ("Leaf L6 = 3"). A parse error keeps the previous tree drawn and the verdict panel intact. A copied URL restores the student's own tree, "Worst first" order, and the 24th stop in a fresh tab.
- *Night-mode learning path invisible.* The path was drawn in the theme's ink, which is pale at night, on a pale surface, while the prose says "the black path". It is now near-black over a white halo in both themes. Rebuilt and re-probed at night (stop 38): the path is visible, starts at (0.5, 0.5) and wanders around the equilibrium ring.
- `sim/check.ts`: 74 checks pass after all changes. The new check is the 5,478 count.

**Pass 4** (orchestrator review: the overview undersold the map, the kinds cards were grey slabs, and board squares were beige; all 10 sheets reread afterwards).

- *Overview rebuilt as an architecture.*
  - The tree is 1.4× larger, with nodes up to 1.9 units, and stands at the back centre. The board sits at its foot.
  - The matrix, with its fold tree and surface, stands front right. Strategies (back left), search cost (front left) and many agents (front right) are smaller wings.
  - The two routes run in forest. Level tags are drawn in the overview only. In close-ups they were clipped at random.
  - The opening stop shows the solved tree. The camera was lowered from about 42° to about 31°, so the tree stands up. The content fills about 90% of the scene width and 75% of its height.
- *Kinds of game.* The four mid-grey upright cards became a flat white 2 × 2 table with headers "Full info / Partial info" and "No chance / Chance". Each square has a small object standing on it (chess board, dice with pips, hidden pieces, a K♠ hand) and a one-word name. The camera looks down at about 55°.
- *Board.* Played squares are white with ink X and O; only the best blank square is tinted.
- *"Bob cannot see Alice's hand".* The fold tree is 4.9 units behind the matrix instead of 6.4, and wider (up to 16). The camera is higher (about 40°), and the view now fills the scene from top to bottom.
- The full light and night run after these changes gave "no errors", and so did the interaction run. Two follow-ups:
  - The interaction script's zone-name click had a fixed position that now lands on a tree edge. It clicks "Strategies" instead, and opens that stop.
  - The sharing-game stop lost its leaf payoff labels off the bottom edge, because the narrower tree made it height-limited. Its padding went from 1.22 to 1.36; I re-probed it and the labels are back. The full sheets predate this one-number change.
- Matrix cells are 4 units (was 3.1) and payoff bars rise up to 1.8. Search-cost bars are 0.95 per decade (was 1.15), so the wing sits lower in the overview.

## Engine requests

1. **Unit label.** The `.brand` text is hard-coded to "Unit 4" in `engine/index.ts`. This map patches the DOM after mount to read "Unit 1". A `unit` field on `MapSpec` would remove the patch.
2. **A label hook.** The map overrides the private `paint()` (through a cast, like map 18) to draw node values, the α–β window, cut marks, information sets and zone names. A public "overlay painter" hook that keeps the engine's label-collision bookkeeping would be safer.
3. **Custom quantity brightness.** Custom tints are dimmed by value: brightness is multiplied by (|v|/peak)^0.57. To get flat tints, every block here passes constant values and puts the real numbers in `height` closures. A `flat: true` option, or brightness only on `share`, would make this explicit.
4. **Per-axis gap.** `gap` applies to both axes, so payoff bars cannot be thin in depth while staying wide in x. Separate x and z gaps would help paired bars.

## Doubts

- **AIFCA Fig. 14.6, node j.** The book prints 11 for j's first leaf and nothing for its second. Both of j's children are visited, so the second must be a value of at least 11, and I filled it with 12. Every value of at least 11 gives the same trace. The other blanks are `?` and are never needed.
- **Fail-soft versus fail-hard.** Slide 26 returns the running value after a cut (fail-soft). AIFCA Fig. 14.7 returns α or β on exhaustion and the score at a cut. The cut decisions and the root value agree. Some intermediate returns differ: on the slide-25 tree, a fail-hard search would return the window bound where we show ≤ 4. The call log follows the slide.
- **Slide 14's equality claim.** Slide 14 says maximin equals minimax for zero-sum games. That holds for perfect-information trees. For the simultaneous penalty kick it needs mixed strategies (0.3 ≤ 0.6 pure; 0.48 mixed). The stop says so.
- **The tic-tac-toe evaluation function** (lines open for X minus lines open for O, over 8) is my choice. The slides and the book do not specify one, and the stop says so.
- **The kinds-of-game examples.** Backgammon and dice games for "full information + chance", and Stratego for "partial, no chance", are my examples. Slide 4 shows the 2 × 2 grid.
- **Board positions searched.** "549,946 positions" counts every call from the empty board, including terminal ones (255,168 of them are finished games). Other sources count nodes differently.
- **Support enumeration** uses equal-size supports, which finds every equilibrium of non-degenerate games. A degenerate table edited by the student may hide extra equilibria, and the analysis says so.
- **Policy iteration endpoint.** Our seeded run ends at (0.303, 0.447). The book's sample ends at (0.338, 0.399). The book's own run is random, so only the first step (0.455, 0.545) is compared.
