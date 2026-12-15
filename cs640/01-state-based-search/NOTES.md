# 01 · State-based search — map notes

**Architecture (one sentence).** The state graph is the floor of the lab; every path a search considers stands above the state where it ends, as high as its cost (or its number of arcs); the frontier waits as a rack of cards at the front edge, and each algorithm is a different rule for which card to take next.

Dominant axis: height (third dimension) = path cost or arcs. The landmark is the frontier lab at the centre of the table. Four zones, left to right in lecture order, with the race at the front edge:

| Zone | Where | What it holds |
|---|---|---|
| 1 Robot in C-space | x ≈ −40 | Winston's triangle robot: white field, extruded pentagon and octagon, grown obstacles (vermilion outline), visibility graph (20 corners, 56 clear moves), A* route, 12 θ-slices stacked above the field |
| 2 The frontier lab (landmark) | centre | Editable state graph on the floor (4 presets), live search tree above it, frontier rack, height ruler, dashed tide plane for BFS / LCFS, DP policy arrows, island route |
| 3 Heuristics | x ≈ +40 | Bench of h(n) bars beside exact cost_to_goal(n) bars for the lab's current graph; the road map for the sample-midterm 65 mph question with its own bars and a speed slider |
| 4 The race | front, z ≈ 25 | 9 strategies × states matrix (how often each state was expanded), plus bars for paths expanded and largest frontier, and the returned cost per lane |

Everything on the table is computed live in TypeScript (`src/search.ts`) from the graph the student edits: start, goal, arc costs, h values, h × scale, pruning, tie-breaking, backward direction, island waypoint. `sim/search.py` is an independent Python reference; `sim/build.py` asserts the book's worked examples (Ex 3.9, 3.11, 3.12, 3.13, 3.16, 3.21, 3.22) and writes `data/*.json`; `sim/check.ts` replays 168 runs and compares every event and frontier with the TS code (last run: 168 runs, 8543 events, 0 mismatches).

Presets: *Delivery robot* (AIFCA Fig 3.3 arcs and book h; our layout), *Delivery + return ferry* (Fig 3.10: F→B added), *Harbour · 28 islands* (ours, undirected, rough-water arcs ×2.6, straight-line h, consistent), *Inconsistent trap* (ours, 5 nodes, admissible but inconsistent h).

## Study route (33 steps × 40 s ≈ 22 min)

| # | Chapter | Step | Main object |
|---|---|---|---|
| 1 | Robot path planning | One table, the whole lecture | whole table (harbour A*) |
| 2 | | Steer one corner | field, grown obstacles |
| 3 | | Only the corners matter | visibility graph |
| 4 | | A straight line guides A* | route rv0→rv1 |
| 5 | | Let it rotate | θ-slice stack (animated) |
| 6 | Search as a universal algorithm | States, arcs, costs | delivery floor (t = 0) |
| 7 | | A path is a plan | A* tree, solution |
| 8 | | Nobody writes the graph down | harbour BFS canopy |
| 9 | The generic search | The frontier holds paths | rack after 3 selections (animated) |
| 10 | Uninformed search | Breadth-first: a queue | BFS tree, tide plane |
| 11 | | Depth-first: a stack | DFS tree, stack rack |
| 12 | | When depth-first never comes back | loops preset, DFS stopped at 2000 |
| 13 | | Iterative deepening | ID tree, depth bound |
| 14 | | Lowest-cost-first: a priority queue | LCFS tree by cost |
| 15 | Pruning the search | Cycle pruning | loops preset + cycle pruning |
| 16 | | Multiple-path pruning | harbour BFS, three pruning buttons |
| 17 | Heuristics | What a heuristic knows | h vs cost_to_goal bars |
| 18 | | Greedy best-first | loops greedy; harbour; H-DFS buttons |
| 19 | | Admissible: never too high | h × 2, vermilion excess outlines |
| 20 | | Relax the problem | road map, 65 mph |
| 21 | A* search | f = g + h | A* on delivery (animated) |
| 22 | | Why the first goal is optimal | A* solution |
| 23 | | A better h, less work | harbour A*, h × 0 / ½ / 1 / 2 + race |
| 24 | | Consistency and the closed list | trap preset |
| 25 | | Depth-first branch and bound | harbour DF B&B |
| 26 | The race | Nine strategies, one harbour | race matrix + bars |
| 27 | | Time against space | ID in lab + race |
| 28 | Which way to search | Search backwards | inverse delivery graph |
| 29 | | Meet in the middle | harbour bi-BFS 3 → 27 |
| 30 | | Two divers rarely meet | harbour bi-DFS 22 → 25 + race |
| 31 | | Islands | island 24 route |
| 32 | | Dynamic programming: cost to goal | policy arrows + bars |
| 33 | | Whose cost is it? | whole table |

## Instructor questions

| Question (source) | Answer | Step | Key |
|---|---|---|---|
| DFS frontier is LIFO, space linear in transitions to the current state (HW2 T/F 1) | True | 11 Depth-first: a stack | official (solution page) |
| Admissible h never *under*estimates (HW2 T/F 2) | False: never overestimates | 19 Admissible: never too high | official |
| DFS in both directions is a reliable bidirectional search (HW2 T/F 3) | False: small DFS frontiers likely pass; BFS both ways guaranteed to meet | 30 Two divers rarely meet | official |
| When is A* guaranteed to converge / be optimal? (HW2 P1) | Non-negative edge costs and h never overestimating (book: finite branching, costs ≥ ε, admissible h) | 22 Why the first goal is optimal | official |
| How does DP compute cost_to_goal? (HW2 P2a) | Backwards from the goal; min over arcs of cost + successor's cost_to_goal | 32 Dynamic programming | official |
| How is the policy derived? (HW2 P2b) | Pick the arc minimizing cost + successor's cost_to_goal | 32 Dynamic programming | official |
| Describe bidirectional search, start S, single goal G (sample midterm Q4) | Forward from S, backward from G on reversed arcs, join at the first intersection; ≈ 2b^{k/2} vs b^k; not necessarily optimal | 29 Meet in the middle | worked answer, not the official key |
| Straight-line distance ÷ 65 mph with limits 20–65: admissible? (sample midterm Q5) | Yes: roads ≥ straight line and speed ≤ 65, so true time ≥ estimate | 20 Relax the problem | worked answer, not the official key |

Playable checks: on the road map the estimate stays admissible down to 59.1 mph and overestimates below it (the slider shows which towns go red). Bidirectional search: pick any start and goal on the harbour and compare Bi-BFS and Bi-DFS lanes in the race (e.g. 22 → 25: Bi-BFS 5 expansions, cost 16; Bi-DFS 9 expansions, cost 54; 1 → 28: Bi-BFS returns 44 against optimal 42).

18 further questions (T/F and short answer) cover §§3.4, 3.5.1–3.5.4, 3.6, 3.6.1–3.6.3, 3.7.1–3.7.3, 3.8.1 and the robot slides; each is marked "Worked answer · not the official key" and links to its step. 26 questions in total.

## Reading coverage

AIFCA ch. 3 (Poole & Mackworth, 3rd ed.) via `READING_NOTES.md`. Layer: **exam** = default walkthrough text; **deeper** = "Go deeper"; **out** = left out.

| READING_NOTES item | Layer | Source | Where on the map / reason |
|---|---|---|---|
| Graph vocabulary: nodes, arcs, neighbours, path, length, cost, solution, optimal, state-space graph | exam | §§3.3.1, 3.3 | step 6; every state/arc on the floor is inspectable |
| Generic search: frontier of paths, select / expand, goal test on selection, resume, ⊥ | exam | §3.4, Figs 3.4–3.5 | step 9; rack, counters |
| Delivery graph and its arc table, ABFDHG = ACJG = 14, ADHG = 11 | exam | Ex 3.6–3.7, Fig 3.3 | Delivery preset (steps 6–14, 17–22, 28, 32) |
| Cycle, DAG, tree, forward/backward branching factor, b^n nodes | deeper | §3.3.1 | steps 6 and 8 deeper |
| BFS: FIFO, Ex 3.9 frontiers, fewest arcs, exponential space | exam | §3.5.1, Ex 3.9 | step 10; frontiers asserted in `sim/build.py` |
| Fig 3.6 numbered BFS tree | out | Fig 3.6 | shown instead as the live tree on the delivery graph |
| DFS: LIFO, Ex 3.11 order, k(b−1) frontier, linear space, order matters | exam | §3.5.2, Ex 3.10–3.11 | step 11 |
| DFS on cycles never halts (Ex 3.12), n×n grid has exponentially many paths | exam / deeper | Ex 3.12, Fig 3.10 | step 12 (loops preset); grid in step 11 deeper |
| Iterative deepening, hit_depth_bound, overhead b/(b−1) (2 at b=2, 1.5 at b=3) | exam / deeper | §3.5.3, Fig 3.11 | step 13 |
| ID with b = 1 costs Θ(k²) | out | §3.5.3 | corner case, not examinable from the slides |
| LCFS: priority queue by cost, Ex 3.13 order, optimal with costs ≥ ε, Zeno, O(k b^k) | exam / deeper | §3.5.4, Ex 3.13 | step 14; order asserted in `sim/build.py` |
| Book typo in Ex 3.13 (opening line says F) | out | Ex 3.13 | editorial, not a concept |
| Heuristic function, h values A7 B5 C9 D6 E3 F5 G0 H3 J4, exact at H, optimistic at E | exam | §3.6, Ex 3.14 | step 17 bars |
| Heuristic DFS and greedy best-first loop (Ex 3.15), infinitely many low-h nodes | exam / deeper | §3.6, Ex 3.15 | step 18 (H-DFS button), deeper |
| Admissible = never overestimates, zero at goals | exam | §3.6 | step 19; HW2 T/F 2 |
| A* f = cost + h, Ex 3.16 frontiers, C never expanded | exam | §3.6.1, Ex 3.16 | step 21; asserted in `sim/build.py` |
| A* on the cyclic graph (Ex 3.17) | deeper | Ex 3.17 | step 21 deeper (loops preset reproduces it) |
| Proposition 3.1 and proof sketch | exam | §3.6.1 | step 22 |
| A* expands all f < C and some f = C; ties | exam / deeper | §3.6.1, Ex 3.6 | step 23; tie control in the dock |
| Relaxed problems, straight line, parcels max/sum, time = distance ÷ max speed, pattern databases | exam / deeper | §3.6.3, Ex 3.19–3.20 | step 20 (road map), deeper |
| DF branch and bound: bound, prune cost + h ≥ bound, last solution optimal, initial bound | exam / deeper | §3.6.2, Fig 3.14, Ex 3.18 | step 25 |
| Fig 3.15 B&B tree example | out | Fig 3.15 | the live harbour run plays the same role |
| Cycle pruning, constant-time check for DFS | exam | §3.7.1 | step 15 |
| Multiple-path pruning, closed list, three ways to keep optimality, bounded explored set | exam / deeper | §3.7.2, Fig 3.16 | step 16 |
| Consistency, monotone restriction, triangle inequality, Prop 3.2 | exam / deeper | §3.7.2, Fig 3.17 | step 24 (trap preset: A*+MPP 7 vs 5); arcs that break it are drawn vermilion |
| Summary table: complete, optimal, time, space | exam | §3.7.3, Fig 3.18 | steps 26–27, race |
| Comparing algorithms box: O, Ω, Θ, worst case vs every instance | deeper | §3.5.2 box | step 26 deeper |
| Problem specification: states, start, actions, transition, goal, quality criterion; satisficing | exam / deeper | §§3.1–3.2 | step 6 body and deeper |
| Coin robot, parcel robot state | deeper | Ex 3.1, 3.3–3.5 | step 6 deeper |
| Tutoring example | out | Ex 3.5 | adds no new idea beyond the parcel robot |
| Backward search conditions, multiple goals | exam / deeper | §3.8.1 | step 28 (Backward toggle) |
| Bidirectional search, 2b^{k/2}, BFS meets, DFS fronts pass, optimality not guaranteed | exam / deeper | §3.8.1 | steps 29–30; race lanes |
| Island-driven search, hierarchy of abstractions | exam / deeper | §3.8.1 | step 31 (island selector) |
| DP cost_to_goal, Ex 3.21–3.22, policy, when worth it, partial DP heuristic max(c, h) | exam / deeper | §3.8.2, Fig 3.19 | step 32 (policy arrows, cost_to_goal bars); values asserted |
| don't-care vs don't-know nondeterminism, fairness, P and NP | deeper | §3.4 box | step 9 deeper |
| Public-key puzzles, humans settle for good enough | out | §3.1 | context only |
| Social impact: preferences, congestion, residents, privacy | exam | §3.9 | step 33 |
| Chapter review | deeper | §3.10 | step 33 deeper |
| References: Hart et al. 1968, Dijkstra 1959 | deeper | §3.11 | step 21 deeper |
| Other references (Moore, Korf, Lawler & Wood, Pohl, Minsky, Culberson & Schaeffer…) | out | §3.11 | names, not concepts |
| Exercise 6: tie-breaking on f | exam (control) | §3.12 | tie selector in the dock, step 23 |
| Exercise 5: reverse a high fan-out graph | exam (control) | §3.12 | Backward toggle, step 28 |
| Exercises 1–4, 7–11 (Fig 3.20/3.21 grids, video assembly, approximate h, intersection tests, cost-limit B&B) | out | §3.12 | figures not in the extraction / beyond the lecture |
| **Slides** robot path planning (Winston Figs 5.6–5.10), C-space, visibility graph, rotation, multi-arm robots (Zhao et al.) | exam | slides 3–17 | steps 1–5 (our coordinates, Winston's construction) |
| **Slides** search as path finding / planning / rule-based systems | exam / deeper | slides 20–23 | step 7 |
| **Slides** explicit vs implicit graphs, memory challenge | exam | slides 24–26 | step 8 |
| **Slides** A* invariants when n is popped (blanks filled by inference) | deeper | slide 31 | step 22 deeper |
| **Slides** A* grid animation (Wikipedia) | exam | slide 32 | step 23 (harbour, h × scale) |

## Review passes

**Pass 1** (light, all 33 steps; extra captures at 1280×720, hover, controls, orbit, quiz, index, night). Found and fixed:
- Animated steps showed t = 0 when reached by arrow key: a module-level `update` called a `let` defined after `mount()`; moved the binding up. Static steps now default to the finished run.
- Overestimating h bars and non-halting race bars were solid vermilion masses; now teal bars with a vermilion outline around the part above the truth (and a vermilion line at the true cost); race bars teal / grey with the "did not halt" text in vermilion.
- Engine 'custom' blocks darken with value, so small and zero bars went black; bars now use a tiny `max` and an epsilon floor so colour is flat.
- Frontier rack was skewed and its card text cut off; camera for the lab is now frontal, 10 cards instead of 14, header line carries "Frontier · queue/stack/priority queue" and the live counters.
- Zone keys (h vs cost_to_goal, road legend) were drawn under the dock; now a key box pinned to the stage's top right.
- Robot obstacle prisms (custom meshes) showed through in the lab; now only visible in the overview and robot zone.
- Road bars covered the towns; moved forward and lowered. Race bars capped at 3 units high.
- Iterative-deepening restart events (path −1) crashed the tree builder; guarded. 'meet' events now count as expansions (Bi-BFS reported one too few).
- Step 6 (t = 0) framed a tall empty ruler; it now uses a top-down floor view.
- Overview showed the 9-node delivery graph as a small object; it now opens on the harbour with A*'s canopy, so the lab is the landmark. Tour markers are painted first so they are never hidden.
- Dock wrapped to four lines at 1280 px; compact rule below 1380 px.
- Race lanes and lab disagreed for ID ("23 expansions" in text, 427 on screen); ID and DF B&B now use cycle pruning when multiple-path pruning is chosen, in both lab and race, with a note in the dock.

**Pass 2** (light and night, all 33 steps; extra captures again: 1280×720, BFS stepped to 3 selections, switch to A*, hover tooltip on a tree path, raising h(D) until arcs turn inconsistent, bidirectional 1 → 28, road at 45 mph, orbit, locator, robot θ = 210°, quiz T/F and midterm Q4 model answer, index search, night on five places). Found and fixed:
- Race lane labels DFS and LCFS and the ID bar number (717) were being dropped by the label-collision test (rows are 17 px apart); race labels are now always drawn. The race was framed off-centre with costs cut at the right; geometry moved 2 units left, padding adjusted.
- "20 corners" in step 3 counted start and goal; now "20 points".
- Lab framing at 1280×720 clipped the rack under the gesture hint; lab padding raised.
- Checked against the text: every number quoted in a step body was re-derived from `src/search.ts` runs (BFS 9 / ACJG 14, DFS 6, ID 20, LCFS ADHG 11, harbour BFS 2000+ / 427 / 23, greedy 51, A* h×0/½/1/2 = 27/24/16/9, B&B 42 with frontier ≤ 14, ID 717 with frontier ≤ 11, LCFS frontier 32, bi-BFS 3→27 = 5 vs BFS 26, bi-DFS 22→25 = 9 and cost 54 vs bi-BFS 5 and 16, trap 7 vs 5, road critical 59.1 mph, robot 112.6 vs 112.4).
- Remaining look issues I accepted at the time (pass 3 later fixed the first and the last): many small vermilion "discarded" cubes in the pruning and branch-and-bound trees; chips can crowd on the 9-node delivery graph when zoomed out; empty floor in the overview.

**Pass 3** (after orchestrator review of light sheets 01 and 03; full light and night shots and the extra captures re-run):
- Overview. The old one had four small islands across the top third and an empty floor. Now the wings sit close around the lab: robot at x −32, heuristics at x +33, race at z 24. The camera is lower and tighter (direction [0, .52, 1], padding .98). A dashed family-teal route with arrowheads runs in lecture order: Robot in C-space → The frontier lab → Heuristics → The race. Tour markers sit on the route. The lab is the largest object and stays central, with the harbour A* tree standing above it. The whole fills about 95% of the stage width and 70% of its height (`review/shots/light/step-01.jpg`).
- Harbour crowding (steps 1, 8, 16, 23, 25, 27, 29–31). On graphs with more than 12 states, a state is named only if it is one of these: the start, the goal, on the current or returned path, the end of a path shown in the rack, on the island route, or hovered. The same rule applies to h chips. Cost chips appear only on arcs of the current, returned or hovered path, and on arcs that break consistency. Expansion-order numbers are off on big graphs, because they read like island names. Discarded paths are no longer cubes; they are faint dotted strokes from the parent point. Only the frontier paths shown in the rack stay ink; the rest of the frontier is smaller and grey ("waiting"). Stems and tree edges are fainter on big graphs. The 9-node delivery views are unchanged.

Final state: `node tools/build_one.mjs 01-state-based-search` passes typecheck and build; `review/shots/errors.txt` and `review/extra/errors.txt` say "no errors"; `sim/check.ts` 168 runs, 0 mismatches.

## Engine requests

- Header brand text is hard-coded "Unit 4" in `engine/index.ts`; this map patches the DOM to "Unit 1" after mount. Request: `spec.unit`.
- `familyHue('01')` falls back to the lecture-21 teal; this map passes `theme.family`. Request: hues for lectures 00–17.
- `custom` blocks scale brightness by |v|/peak; bars that encode value by height want flat colour. Worked around with `max: 1e-9`. Request: a `flat` flag.
- No polygon / extruded mesh primitive; robot obstacles are raw THREE meshes added through the private scene (bridge cast, as in map 18). Request: `world.prism(points, height)`.
- Overlay paint replaced through the private `paint` (bridge cast, as in map 18).

## Unsure

- Robot zone uses our own coordinates following Winston's construction; the A* route bends only gently (112.6 vs 112.4 straight), which makes the "rocks block the line" point less dramatic than in Winston's figure.
- Slide 31's invariants have blanks; filled by inference ("g(n) is the best path cost from s to n", "no path through n costs less than f(n)") and qualified (the first holds for every node only with a consistent h).
- Sample midterm Q4 and Q5 answers are worked answers; no official key was available.
- Bidirectional search is our own design: alternating one expansion per side, a meet is declared when a newly generated path ends at the end of a waiting path of the other side (or, for BFS, at a node the other side has expanded, or at its root). Other meeting tests give other counts.
- Iterative deepening counts paths cut off at the depth bound as expansions (each was selected and tested); the book's node-generation count would differ.
- Tie-breaking default is "newest first"; the book's Ex 3.16 tie (F before D at f = 10) is broken by smaller h. With the default rule our A* reproduces Ex 3.16's frontiers (asserted); "oldest first" expands A D before A B F but returns the same path after the same 6 expansions. On other graphs expansion counts depend on the tie rule.
- Harbour, trap and road maps are ours; all their numbers are computed, not taken from a source.
