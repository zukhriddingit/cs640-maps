# 02 · Constraint satisfaction: build notes

**Architecture.** One scheduling problem on two grounds. A raised back terrace holds the spaces of complete states and complete assignments: the slide-3 maze, the field of every possible world (where generate-and-test fills in and local search walks), and the local-search lab. The back row, left to right, is the lab, the maze, and the worlds. On the front floor are the solvers that build partial assignments and prune domains. Left to right: splitting and elimination (with the scoreboard of assignments tried), the constraint network with its to-do list (the landmark, at the centre), and the backtracking tree. The six zones form a ring, so the tour route runs once round the perimeter in lecture order: maze, worlds, down the right side, tree, network, splitting, then up the left side to the lab. Each zone's name stands on the route where the route passes that zone.

Why this shape: the lecture turns on one distinction, total versus partial assignments. Generate-and-test and local search work on total assignments; backtracking, GAC, splitting and VE work on partial ones. Putting the first kind on a raised terrace and the second on the floor makes that distinction physical. The lecture's order (search → propagation → tactics → local search) becomes the walking route. Every zone recomputes from the same CSP, which the student picks or edits in the dock.

## What runs

Everything is computed live in TypeScript (`src/csp.ts`) on the CSP selected in the dock. `sim/run.py` is an independent Python reference, and `sim/check.mjs` compares the two.

| Zone | Live computation |
|---|---|
| 1 Informed search | A* on the slide-3 maze. Walls were read from the slide image by `sim/run.py` into `data/maze.json` (35×50). Weights w = 0, 1, 2, 5 give 1476, 1087, 99 and 95 expansions, with path cost 83 for w ≤ 1 and 87 for w ≥ 2. |
| 2 Possible worlds | Every total assignment, with height = number of violated constraints and solutions in violet (a violet band on large cells) (up to 4096 worlds; otherwise a fixed sample of 4096). Generate-and-test is animated over it, and the local-search walk (last 24 states, restarts dashed) is drawn on it. |
| 3 Backtracking | Fig. 4.1 DFS solver for all solutions under a chosen variable order. Nodes are drawn in depth-first order (first 360). Failed nodes get a vermilion cross. Hovering a node gives its path, the broken constraint and the ancestor inputs. |
| 4 Arc consistency | The bipartite network: towers of domain tiles (pencil-mark grids for Sudoku and the crossword), constraint plates, and arcs. GAC (fig. 4.4) runs step by step with the to-do list as standing cards and a revise card. Re-added arcs go to the front (AIFCA ex. 4.18) or the back. Pruned tiles say which arc removed them; live tiles outline their supports. |
| 5 Splitting · elimination | GAC + domain splitting (fig. 4.6, halves or one value per branch); VE (fig. 4.7) with the first join drawn and every projected table; the scoreboard of assignments tried by each method on log-height bars. |
| 6 Local search | Run-time distributions (300 runs; 60 for problems with more than 5 variables) for greedy, any-conflict, mix and annealing; the table 4.1 acceptance grid; the four ex. 4.30 soft-constraint tables with branch and bound. |

Presets:
- Courier (slides 13–28)
- Chain A<B<C (AIFCA 4.12–4.22)
- Five deliveries (AIFCA 4.9/4.19)
- Triangle A=B, B=C, A≠C (AIFCA 4.20)
- Crossword (AIFCA exercise 4.1, fig. 4.14)
- Sudoku 4×4 (slides 8, 14)

Each preset can be edited in the dock: toggle domain values, switch constraints off, or add `X op Y + k` or `X op k`. Edits are kept per preset and stored in the URL hash.

The hand trace ("Your turn: revise one arc"): the panel names the next arc on the to-do list and shows the domains. The student ticks the unsupported values and presses Check, which is graded against the live GAC step and says which arcs get re-queued. Apply then runs that step in the network. This works on any preset, edited or not.

Tour: 7 chapters, 36 steps. The 22 animated steps are timed at 50 s and the other 14 at 40 s, which comes to about 28 minutes at 1×.

1. Informed search (4 steps)
2. Variables instead of states (5)
3. Search-based solutions (5)
4. Constraint propagation (9)
5. Splitting and elimination (3)
6. Local search (6)
7. Hardness and preferences (4)

## Instructor questions

Sources: `content/cs640/problems/hw02` (problems, official solution, page image) and the sample midterm. practice1 has nothing on CSPs. hw02 T/F 1, T/F 3 and problem 2 (DFS, bidirectional search, dynamic programming) belong to lecture 01 and are not in this map.

| Question | Answer | Step that teaches it | Status |
|---|---|---|---|
| hw02 T/F 2: "admissible when it never underestimates" | False: never **over**estimates | Admissible: never overestimate | official |
| hw02 P1: when is A* optimal? | Non-negative edge costs and a heuristic that always underestimates | What A* knows when it pops | official |
| Sample midterm Q5: straight-line distance ÷ 65 mph with limits 20–65 mph, admissible? | Yes: route ≥ straight line and speed ≤ 65, so the true time ≥ f | Admissible: never overestimate | worked, not the official key (none exists) |
| hw02 T/F 4: finite CSP is NP-complete, no known better-than-exponential worst case | True | NP-complete, yet often easy | official |
| hw02 T/F 5: "VE removes values, AC removes variables" | False: the other way round | Elimination order and treewidth | official |
| hw02 T/F 6: local search starts from a total assignment, no guarantee, cannot prove none | True | Start from a complete assignment | official |
| hw02 P3a: when is ⟨X,c⟩ arc consistent? | Every value of X has a satisfying assignment for c with the other variables' remaining domains | Arc consistency, defined | official |
| hw02 P3b: what does GAC do with an inconsistent arc? | Remove the inconsistent values from X, then re-queue the other constraints on X with their other variables | GAC and its to-do list (practised in "Your turn") | official |

There are also 23 new questions in the same two formats (true/false with one flipped clause, and short answer), one or more per section. Each is marked "Worked answer, not the official key" and links to its step.

## Reading coverage (AIFCA ch. 4, read in full)

Rows follow `videos/cs640/02-constraint-satisfaction-v2/READING_NOTES.md` in order, followed by other items from the full text. Grain: **exam** = in a step body, takeaway or question; **deeper** = in a "Go deeper" panel or a hover detail; **out** = left out.

| Item | Section | Grain | Where in the map / why left out |
|---|---|---|---|
| Constraint network: variable ovals, constraint rectangles, one arc per scope variable | §4.3 ex. 4.14–15 | exam | The constraint network; network zone |
| Fig. 4.3 chain arcs, A=4 never works | §4.3 ex. 4.16–17 | exam | Rediscovering the same dead end; Arc consistency, defined |
| Ex. 4.18 GAC trace, result 12 \| 23 \| 34 | §4.3 | exam | GAC and its to-do list (live trace with the same order), Your turn |
| Five deliveries and its GAC cascade | §4.1.3 ex. 4.9, fig. 4.5, ex. 4.19 | exam | Five deliveries collapse to one (13 prunings to 42341) |
| Three outcomes; triangle arc consistent without a solution; emptiness propagates | §4.3 ex. 4.20 | exam | Three ways GAC can end |
| O(cd³) time, O(nd) space | §4.3 | deeper | GAC and its to-do list |
| Path consistency and higher-order consistency | §4.3 | deeper | Three ways GAC can end |
| Domain splitting with GAC; re-queue only arcs into the split variable | §4.4 fig. 4.6 | exam | Domain splitting; Propagate, then search |
| Chain split on B: 4 solutions 123, 124, 134, 234 | §4.4 ex. 4.21 | exam | Propagate, then search (live tree) |
| Counting by components, 100 × 20 = 2000; fig. 4.16 separator | §4.4, ex. 4.11–12 | deeper / out | The multiplication rule is in Domain splitting, deeper. The fig. 4.16 separator construction is left out (exercise-level). |
| Features, variables, Vs/dom/Cs vs the slides' X, D, C; assignment, total vs partial | §4.1.1 | exam | Variables, domains, assignments (notation note in deeper) |
| Clarity principle | §4.1.1 | deeper | Variables, domains, assignments |
| Constraint scope, unary/binary/k-ary, intension vs extension; ex. 4.7 = {224, 114, 123, 124} | §4.1.2 ex. 4.7 | exam | Constraints and their scopes |
| Ex. 4.6 manufacturing constraints | §4.1.2 | deeper | Constraints and their scopes |
| Crossword: word variables vs letter variables | ex. 4.3, 4.8 | exam | Modeling choices matter, crossword preset |
| Ex. 4.4 tourism representation change | §4.1.1 | out | Representation-change example; the crossword already makes the modelling point |
| Ex. 4.5 six worlds; 10/20/30/100 binary variables | §4.1.1 | exam / deeper | Why reason with variables? (counts in body and deeper) |
| CSP tasks: satisfiability, find, count, enumerate, optimize, entailment | §4.1.3 | exam | A CSP is a triple (entailment in deeper) |
| NP-complete, structure can make instances easy | §4.1.3 | exam | NP-complete, yet often easy |
| Generate and test, O(e dⁿ), 1024 / 4¹⁵ | §4.2 ex. 4.10 | exam | Generate and test (live field) |
| Fig. 4.1 DFS solver, early checks, all solution paths length n | §4.2 ex. 4.11 | exam | Backtracking: test as soon as you can |
| Ex. 4.12 order: 8 total and 16 partial vs 64; static vs dynamic order | §4.2 | exam / deeper | Variable order changes the work |
| VE join and project, chain AC = 13, 14, 24 with multiplicities 1, 2, 1 | §4.5 ex. 4.22 | exam | Variable elimination: join, then project (live join and projection tables) |
| VE orders on five deliveries: BDE, BDE, BE, B vs ACDE…; width, treewidth, NP-hard to optimise; complexity vs DFS | §4.5 ex. 4.23 | exam | Elimination order and treewidth (both AIFCA orders are in the dock) |
| Min-factor, minimum deficiency (min-fill); VE + GAC | §4.5 | deeper | Elimination order and treewidth |
| Fig. 4.8 local search; tries, random sampling, random walk | §4.6 | exam | Start from a complete assignment |
| Iterative best improvement, greedy descent / hill climbing, conflicts, local vs global minima; ex. 4.24 walk | §4.6.1 | exam | Greedy descent and local minima (the map's walker gets stuck exactly where the book's walk took a non-best step) |
| Restarts vs random steps, fig. 4.9 landscapes | §4.6.2 | exam | Escaping: random steps and restarts |
| Tabu search and tenure; two-stage choice; any-conflict | §4.6.3 | deeper / exam | Escaping (two-stage and any-conflict are live walkers) |
| Simulated annealing, table 4.1, geometric cooling | §4.6.3 | exam | Simulated annealing (table computed live) |
| Run-time distributions, why mean and median fail, dominance, algorithm portfolios | §4.6.4 ex. 4.25–26 | exam | Judging randomized solvers (our own runs in the fig. 4.10 setup) |
| Restart success 1−(1−p)ⁿ | §4.6.5 ex. 4.27 | exam | Judging randomized solvers |
| Beam, stochastic beam, genetic algorithm, crossover/mutation, ex. 4.28 parents 22311 × 42344 | §4.7 fig. 4.11 | exam | Populations: beam and genetic search (4, 4 and 0 conflicts computed) |
| Tournament selection, crossover depends on order | §4.7 | deeper | Populations |
| Optimization, hard vs soft, sum of costs, hard as infinite cost | §4.8 ex. 4.29–31 | exam | Hard and soft constraints (live tables) |
| UBC exam scheduling (30,000 students, 1700 sections, 52 slots) | §4.8 | exam | Branch and bound, and what to optimize |
| Branch and bound, non-negative costs, estimate never overestimates | §4.8.1 fig. 4.12 ex. 4.32 | exam | Branch and bound (live: min 4 at A=1, B=3, C=2, D=1, nodes counted) |
| Strict / weak domination | §4.8.1 ex. 4.33 | deeper | Branch and bound (strict only; weak domination left out) |
| Local search for optimization; large penalty instead of infinity | §4.8.2 | deeper | Hard and soft constraints |
| Gradient descent, continuous variables | §4.8.3 ex. 4.34–35 | deeper | Branch and bound (update rule only; the worked derivative examples are left out) |
| Social impact: whose costs, explicit trade-offs | §4.9 | deeper | Branch and bound |
| Review / synthesis | §4.10–11 | deeper | Which method for which job |
| Exercise 4.1 crossword (fig. 4.14) | §4.12 | exam | Crossword preset, Modeling choices matter |
| Exercise 4.2 vowel puzzle, 4.3 (fig. 4.15), 4.4 SEND+MORE=MONEY, 4.8 four-slot puzzle, 4.14 (fig. 4.17) | §4.12 | out | Exercises with their own puzzles. The student can rebuild 4.8-style binary puzzles in the dock's editor. The fig. 4.15/4.17 grids are incomplete in the extraction. |
| Exercises 4.6, 4.9–4.13 (VE orders, proving failure, counting) | §4.12 | exam | Covered by the VE, splitting and comparison steps and their questions |
| Falen verse, meaning of symbols | ch. 4 intro, §4.1.1 | out | Not examinable content |
| Slides 3–6 A* opener (not in ch. 4) | slides | exam | Chapter 1 of the map |
| Slide 32 NP-completeness by reduction from ILP | slides | exam | NP-complete, yet often easy |

## Review passes

**Pass 1** (first full light run, 36 steps, all sheets checked):
- Markdown `**bold**` printed literally (the engine has no bold). Removed from all 100 places.
- The overview filled about 45% of the stage: the layout was 92 wide. Narrowed it to 78, moved the front row forward and made the camera steeper. It now fills most of the width and about 60% of the height.
- Overview was dominated by vermilion crosses and the yellow active arc. Crosses are now hidden in the overview, strikes are faint, and the active arc shows only up close.
- The random walk drew 400 segments of spaghetti over the field. It is now limited to the last 24 states, and it is drawn only in local-search steps.
- The split zone (split tree, VE tables, scoreboard) was scattered and tiny. Re-laid it out compactly and gave lessons sub-targets (`sptree`, `ve`, `score`, `rtd`, `soft`). The steps on variable order, "CSP is a triple" and "which method" no longer frame two distant zones at once.
- Notes for one zone (run-time row labels) leaked into other zones' views. Notes are now tied to a block and drawn only when it is in focus.

**Pass 2** (after pass 1 fixes; partial runs, then a full light, night and extras run):
- The engine prints the cell value ("1") on any block without a caption. Every white card showed a stray "1". `solid()` now always supplies an empty caption.
- Plate and tile captions were dropped because the engine skips small or steep faces. All cell captions are now painted by the overlay at 13 px, fitted to each face (top face for flat blocks, front face for standing ones).
- Sudoku towers occluded each other and the view switched into overview mode (focus over 60 ids). Sudoku and the crossword now use flat pencil-mark grids viewed from above. The overview test is now `focus.size === 0`.
- Sudoku plate labels did not fit. They are now "row 1", "col 2", "box 3", with "all different" in the detail.
- Crossword across slots overlapped one another. Tiles are now 1.5 × 0.6 with Dp 18, and pruned words carry no caption.
- The revise card hid the plates. It now sits in front of the to-do list, lying flat in the flat layouts.
- The ex. 4.24 greedy walk used the two-stage walker, which took a different route. Added a true iterative-best-improvement walker. It reproduces the book's first step and then oscillates at the local minimum, and the prose now says exactly that.
- Five-deliveries prose was rewritten from the actual live trace (13 prunings). "Which method" prose now quotes the computed median of 15.
- Pruned tiles from unary constraints now say "domain consistency" instead of the binary wording.
- The editor stayed open on preset change. It now closes.
- The first VE join table is now drawn.
- Night mode was checked on steps 1, 3, 12, 21, 23, 31 and 36 and in the final full night run. Colours rebuild through a MutationObserver on the root's data-mode.
- Extras were checked:
  - the hand trace start, correct check, and a wrong pick on the next arc
  - pinned pruned and live tiles
  - hover on the tree
  - the edited courier (removing X2 = 9 empties all domains)
  - GAC FIFO and three steps back
  - restarts
  - the crossword in GAC and in the tree
  - orbit
  - the quiz and the index

- Playback was checked: pressing Space on the GAC and backtracking steps animates them from the start (GAC 2/5 after 9 s; the tree 4/13 nodes after 12 s).

**Pass 3** (orchestrator look review; content and interaction unchanged, apart from colour words in the prose and the camera targets of three steps):
- Maze, steps 2–4:
  - The black wall cubes on grey cells are gone.
  - Walls are now low (0.14) pale-ink blocks (#D9D3C7) and open cells are white.
  - Expanded cells are a pale-to-light violet ramp by expansion order, so the latest expansions are deepest.
  - The path is the strong violet line.
- Overview, step 1:
  - Re-laid it out as a ring so that the route is one loop round the perimeter in lecture order with no crossings over data.
  - Back terrace, left to right: lab, maze, worlds. The terrace is raised to 2.6 and its shaded front face reads as a back wall.
  - Front floor, left to right: splitting and elimination, network, tree. The floor is a new low slab, sized to its contents.
  - Zone names stand on the route, with chevrons showing the direction.
  - The network is the central landmark: 28 wide, domain towers up to 8.8 tall, violet-tinted plinths, arcs at full strength, and value and plate captions plus violet variable names painted in the overview.
  - The camera is now [0, 1.3, 1]. The scene fills the full width and about 60% of the height.
- VE tables now lie flat on the floor in front of the split tree, so they no longer hide it in the overview. Steps 25–26 now view them from above at [0, 1.5, 1].
- Solutions are no longer black (steps 12–15, 23–24, and the worlds field):
  - Tree and split-tree leaves stay white, with a violet edge band and a violet outline.
  - On small world cells a solution is solid violet; large world cells (the courier) get the band.
  - The header legend now reads "Network · route · solution", and the prose says "violet" where it said "black".
- No more beige fills: pruned tiles, failed and unvisited nodes and the empty to-do card use a faint dim of white (#F6F4EF), and the VE join table is white.
- `.csp .hand` is now a plain 3px violet left rule with no box, border or radius, like the engine's takeaway.
- Side effects found and fixed:
  - The wider network made the to-do cards small. Cards are now 3.3 × 1.1 and the revise card is wider.
  - Unary plates (C ≠ 2) sat behind the standing to-do cards. The list now steps forward 1.2 per extra row of the full queue.
  - Plates in close views lost their captions. Non-flat plates are now at least 2.9 wide, and plate captions need a face only 8 px tall.
  - The annealing step framed the lab and the worlds at opposite ends of the terrace. It now frames the worlds, and the table is reached by its link.
  - The "which method" step now frames the scoreboard.
  - The single solution in the 1,024-world field is a zero-height cell, and its taller neighbours hid it (step 10 showed no violet pixel). Solution cells now also get an overlay marker drawn on top; it is a filled violet box when the face is under 12 px.
- Checks: `build_one` passes; `sim/check.mjs` reports "all checks passed". The final full run (36 light, 36 night, 16 extras) reports "no browser errors". Every light and night sheet and the extras were looked at.

The final run (36 light, 36 night, 16 extras) is copied to `review/final/`. `review/shots/errors.txt` reads "no errors".

## Engine requests

- `mount` hardcodes "Unit 4" in the header brand. This map patches the text node after mount to "Unit 1".
- `familyHue('02')` has no entry below lecture 18 and returns teal. This map passes `theme.family: '#6B4FA0'`.
- Engine captions and block labels use 12 px, below the 13 px minimum. This map paints its own cell captions; block labels are still the engine's 12 px.
- A block without `caption` prints its raw value. A `caption: () => ''` default, or no caption for custom-quantity blocks, would avoid surprises.
- The caption culling (`dx < 48` for multi-row blocks unless `theme.custom`) hides captions on small steep faces. A way to opt in per block would help.

## Doubts

- Slide 17's brute-force table writes the 9×9 Sudoku as 81^81. Slide 9 says 9^81. The map uses 9^81 and mentions the discrepancy in a go-deeper.
- Slide 13 prints "if X1 = 1, X1 ≥ 10". The map reads it as X1 = 1 ⇒ X2 ≥ 10. Both readings give the same unique solution (2, 9, 11), and this is said in a go-deeper.
- Slide 32's "direct reduction from Integer Linear Programming" is read as reducing ILP to CSP (hardness). The slide does not say which direction.
- The fig. 4.14 crossword grid is inferred from its numbering (1, 2, 3 down; 1, 4, 5 across on a full 3×3). The extraction has no picture. With this grid there are 2 solutions, the transpose of each other.
- AIFCA ex. 4.24's printed walk is not strictly best-improvement at 24321. The map says so and shows a strict walker stalling there.
- AIFCA ex. 4.23's printed c6 argument list slips. The map follows scope membership; its scopes match BDE, BDE, BE, B and ACDE, ADE, DE, D.
- The run-time distributions are this map's own experiment (300 seeded runs, 60 for large problems) in the setup of fig. 4.10, not the book's data. They are labelled that way.
- No 4×4 Sudoku with 4–6 givens and a unique solution was left unsolved by GAC. The preset is therefore one that GAC solves outright, which the NP-completeness step uses as "worst case is not every case".
- The five-deliveries GAC trace starts with the unary arcs on the to-do list; the book applies unary constraints first. The final domains are identical.
- The scoreboard compares different units: total assignments, tree nodes, splitting cases and local-search steps. It is labelled "assignments tried", and each bar's hover says exactly what it counts.

## Files

- `src/csp.ts`: solvers and presets (pure, checked against Python)
- `src/model.ts`: state, derived cache, hash encode and validate
- `src/scene.ts`: blocks and paths for the six zones
- `src/lens.ts`: overlay (zone labels, route, tree edges, strikes, active arc, walk, captions, minimap)
- `src/study.ts`: 36 steps and 31 questions
- `src/main.ts`: mount, dock, editor, hand trace
- `src/look.ts`, `src/csp.css`
- `sim/run.py`: Python reference, writes `data/`
- `sim/check.mjs`: TS vs Python
- `sim/shots.mjs`: screenshots, extended with `--extras`
