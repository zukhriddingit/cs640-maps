**One table, one inference engine: the facts stand in a row on a plinth; the bottom-up tower rises from them, each card one storey above the cards it rests on, so height is proof depth; beside it the top-down tree hangs from the question down to "yes".**

# 03 · Rule-based systems — map notes

## Architecture

- **Silhouette (after the orchestrator's design reviews, see Passes 3 and 4):** the proof row is the landmark. In the middle, the propositional tower and the top-down tree stand upright side by side on one continuous plinth (one bench), drawn 2.1 times the wings' scale. A dashed brick route joins the six zones in lecture order. They are the two tallest structures, and their cards face the camera. The worlds field lies flat in front of the middle of the bench. Three named wings surround them: assumptions front-left, individuals & relations right (its own smaller tower and tree on the same row, tables lying in front), and Cyc as the back row (its pieces behind the propositional row, its argument tower behind the relational one).
- **Dominant axis:** height. Up means a longer proof: the tower climbs with proof depth, and the tree descends with search depth. Lecture order runs front-centre (worlds) to centre (tower, then tree), then front-left (assumptions), right (relations), and back (Cyc).
- **Six numbered zones:**
  1. Worlds: every interpretation of the current propositional KB. Each world shows its truth assignment on its face, one mark per atom: brick filled when true, hollow when false. Models are raised. Every block is white.
  2. Bottom-up tower: the facts are the bottom row and each derived atom stands one storey above its highest premise. A ⊢/⊨ strip in front compares derived atoms with entailed ones, and a no-proof tray holds atoms outside the fixed point.
  3. Top-down tree: the SLD search, standing upright with the query at the top, MGUs on its edges and "yes" at the bottom.
  4. Assumptions bench: minimal conflicts, diagnoses and abductive explanations.
  5. Individuals & relations: relation tables plus a second, smaller tower and tree, driven by the same engine.
  6. Cyc: the smile argument run as a tower by the same engine, the 16-desiderata plaques, the expressiveness ladder, the EL slab with HL bars in the family hue, contexts, and the LLM⇄Cyc bridge with five labelled synergies.
- **Encoding:** blocks are white matte with ink labels, sized to the text they carry. "True, derived, in the set" means two things together: the block is raised and it carries a small solid brick marker (on a world, the per-atom marks). False cells stay white and low. Vermilion appears only as small failure marks. There is no solid black or grey block anywhere.
- **Why this shape:**
  - The exam's central distinction is ⊨ (semantics, the flat worlds) against ⊢ (proof, the standing tower).
  - Forward against backward chaining sits side by side on one row.
  - The midterm's left-recursion question needs both a tower that terminates and a tree that does not, built from the same program.
- **Engine:**
  - `src/logic.ts` is a real inference engine in TypeScript. It has:
    - a Prolog/PM-syntax parser;
    - unification with an optional occurs check;
    - fair or unfair bottom-up forward chaining with stratified negation as failure;
    - depth-first SLD with renaming apart, MGUs, NAF sub-proofs, delayed negation and floundering detection, and a node and depth budget;
    - brute-force models;
    - the Fig 15.4 unification trace;
    - conflicts, diagnoses and explanations.
  - Every card, table cell, tree node and status line is computed from the program text. The student edits programs (dock → Program…), steps or runs bottom-up, types queries, and watches budgets cut off non-terminating searches.
- **Verification:**
  - `sim/programs.py` holds the 23 programs in one place.
  - `sim/run.py` is an independent Python implementation. It asserts the textbook results (Ex 5.10 models and fixed point, Ex 5.11–5.13, Fig 5.8 conflicts and 7 diagnoses, Ex 5.29, 5.31–5.32, 15.19–15.22, 15.28–15.30, Fig 15.2 counts, the 16-pair ancestor closure, the smile argument needing all six rules).
  - `sim/check.ts` (`node sim/check.ts`) runs the TypeScript engine on all of them and compares: **258 checks, 0 mismatches**.
- **Files:**
  - `src/scene.ts`: zones, layout, overlay painter, minimap.
  - `src/study.ts`: the walkthrough.
  - `src/quiz.ts`: the questions.
  - `src/main.ts`: dock, editor, per-step tools, URL state.
  - `shots.mjs`: extended review captures.

## Chapters and tour length

There are 8 chapters and 39 steps at 42 s each, about **27 minutes** at 1×. Lecture order is kept, with readings woven in at the point where they belong:

| # | Chapter | Steps | Slides | Readings |
|---|---|---|---|---|
| 1 | Propositions and worlds | 5 | 1–8, 11–13 | PM §5.1, §5.3 |
| 2 | Bottom-up: forward chaining | 5 | 18–19 | PM §5.3.2, §5.2 |
| 3 | Top-down: backward chaining | 5 | 14–17 | PM §5.3.2, §5.4–5.5 |
| 4 | Assumptions: conflicts, diagnosis, abduction | 3 | (readings only) | PM §5.6, §5.8–5.9 |
| 5 | Individuals and relations | 6 | 9–16 | PM §15.1–15.6 |
| 6 | The ancestor question | 3 | sample midterm Q3 | |
| 7 | Limits of rules | 5 | 20–25 | PM §5.7, §15.8–15.9 |
| 8 | Cyc and trustworthy AI | 6 | 26–30 | Lenat & Marcus §§1–4 |

Interactive per-step tools:
- broken-prover chooser (unsound or incomplete);
- "axioms told" slider;
- preset and query buttons;
- occurs-check and fair-order toggles;
- A1–A6 rule switches for the Cyc argument;
- Fig 15.4 unification bench.

## Instructor questions

No official solutions exist in the materials, so every answer is a **worked answer, not the official key**. Each is marked so in Check yourself.

| Question | Answer (short) | Step |
|---|---|---|
| Practice 1 T/F 1: empty-body clause is a fact | True | Definite clauses, written the Prolog way |
| Practice 1 T/F 2: sound means KB ⊨ g ⇒ KB ⊢ g | False: that is completeness | Soundness: what is derived is entailed |
| Practice 1 T/F 3: open-world assumption concludes false when unprovable | False: that is the closed world | Only positive facts: negation as failure |
| Practice 1 T/F 4: higher-order logic most expressive and fastest | False: expressiveness costs speed; Cyc uses EL + HL | Expressive and fast: EL and HL |
| Practice 1 SA 1a: what is soundness | Everything derived is entailed | Soundness: what is derived is entailed |
| Practice 1 SA 1b: what is completeness | Everything entailed is derived | Completeness: what is entailed is derived |
| Practice 1 SA 2: bottom-up versus top-down | Data-driven fixed point, linear; goal-directed search, can repeat work or loop | Forward or backward? |
| Practice 1 SA 3: one way Cyc and an LLM work together | LLM drafts CycL, Cyc repairs and checks it (plus the other four synergies) | Five ways Cyc and an LLM could work together |
| Sample midterm Q3: explain how to answer ?- ancestor(mary, john) | Logically yes via parent(mary,jim), parent(jim,john); depth-first Prolog loops on the left-recursive first clause; bottom-up or reordering finds it | The midterm program, as written (also the next two steps) |

- hw02 and hw03 have no items for this lecture (they are search/CSP and bandits/planning).
- Practice 1 items 5–6 (minimax, α–β) belong to lecture 04.
- Original questions cover every reading. Check yourself has 39 items: the 9 above, 13 on PM ch 5, 8 on PM ch 15, 7 on Lenat & Marcus and 2 on the slides.

## Reading coverage

Sources: PM = Poole & Mackworth 3e; LM = Lenat & Marcus 2023. One row per item of `videos/cs640/03-rule-based-systems-v2/READING_NOTES.md`.

| # | Item (READING_NOTES) | Source | Grain | Where in the map / why left out |
|---|---|---|---|---|
| 1.1 | Syntax, precedence, interpretations | PM §5.1.1 | exam-grain | Atoms, connectives, interpretations (precedence in Go deeper) |
| 1.2 | Fig 5.1 truth tables, Ex 5.1 | PM §5.1.1 | go-deeper | Truth tables in Go deeper of the same step; Ex 5.1 (fun/happy/light) left out for time |
| 1.3 | Axioms conjoined; refute entailment with one model | PM §5.1.2 | exam-grain | A knowledge base rules out worlds; Example 5.10 step (live worlds grid) |
| 1.4 | Designer's view, intended interpretation, Leibniz | PM §5.1.2 | go-deeper | Steps 1 and 3 Go deeper; the Leibniz remark is left out |
| 1.5 | Definite clause = one positive literal; fact | PM §5.3 | exam-grain | Definite clauses, written the Prolog way |
| 1.6 | Fig 5.2 house wiring, Ex 5.8 | PM §5.3 | exam-grain | House preset (How much work does it take?, debugging step); lit_l1, lit_l2, light_l6 queries |
| 2.1 | Proof, ⊢, sound, complete | PM §5.3.2 | exam-grain | Soundness and Completeness steps with ⊢/⊨ strip and broken provers |
| 2.2 | Prove_DC_BU, d,e,c,b,a, linear time | PM §5.3.2 Fig 5.3 | exam-grain | Forward chaining stacks the tower; How much work (trace order verified in check.ts) |
| 2.3 | Soundness and completeness proofs | PM §5.3.2 | go-deeper | Go deeper of steps 8 and 9 |
| 2.4 | Prove_DC_TD, SLD, answer clauses | PM §5.3.2 Fig 5.4 | exam-grain | Asking a question: answer clauses |
| 2.5 | Ex 5.11 derivation, Fig 5.5 search graph, correspondence | PM Ex 5.11–5.12 | exam-grain | Answer clauses; Choosing a clause is a search; Forward or backward? |
| 2.6 | Ex 5.13 loop; a timeout is no negative answer | PM Ex 5.13 | exam-grain | A loop that bottom-up survives |
| 3.1 | Datalog, universal variables, joins, Ex 15.11 live(X) | PM §15.3 | exam-grain | Facts and rules about individuals; the enrolled/scheduled join and Ex 15.11 rules left out (same idea, time) |
| 3.2 | South America Figs 15.2–3 | PM Ex 15.12 | exam-grain | Bottom-up with variables: grounding (geo preset, 12 borders, 4 Spanish); capital/name/"Santiago" left out |
| 3.3 | Substitutions, normal form, instances | PM §15.5 | go-deeper | Unification step, Go deeper |
| 3.4 | Unifiers and MGUs | PM §15.5.1 | exam-grain | Unification and the most general unifier |
| 3.5 | Fig 15.4 algorithm, Ex 15.21 | PM Fig 15.4 | exam-grain | Live unification bench (trace of E and S) in that step |
| 3.6 | Fig 15.5–15.6 Shakira, renaming apart | PM Ex 15.22 | exam-grain | SLD with variables: where was Shakira born? |
| 3.7 | Bottom-up grounding, Ex 15.19–15.20, Herbrand model | PM §15.5.2 | exam-grain | Grounding step (Ex 15.20 and Herbrand in Go deeper; Ex 15.19's own KB not loaded) |
| 4.1 | Closed world, Clark completion | PM §5.7 | exam-grain | Only positive facts: negation as failure |
| 4.2 | Acyclic programs, a←∼b, a←∼a | PM §5.7 | go-deeper | foo(X) :- not foo(X) |
| 4.3 | Monotonic vs defaults, Ex 5.28 beach | PM §5.7.1 | exam-grain | Birds fly, penguins don't (beach example in Go deeper) |
| 4.4 | Prove_NAF_BU/TD, Ex 5.29 | PM §5.7 | exam-grain | Negation-as-failure step (pm529 loaded); ∼ items shown in card explanations |
| 4.5 | Predicate completion with equality, Clark normal form | PM §15.9 | left out | Beyond the lecture's grain; completion itself is covered at 4.1 |
| 4.6 | Floundering Ex 15.45 (and 15.46) | PM §15.9 | exam-grain | Floundering, equality and unique names (15.45 live); 15.46 left out |
| 5.1 | LLMs untrustworthy; System 1/2 | LM §1 | exam-grain | Why LLMs are not yet trustworthy |
| 5.2 | Fig 1 smile argument A0–A6, NQ | LM §3 | exam-grain | Is the parent smiling? (live tower, A1–A6 switches) |
| 5.3 | EL/HL, 20 → 1,100 reasoners, footnote 9 | LM §3 | exam-grain | Expressive and fast: EL and HL |
| 5.4 | Acquisition: 50 people, 2,000 person-years, Linnaean default | LM §3 | exam-grain | Knowledge by hand (wet-head/horse example left out) |
| 5.5 | Microtheories, pro/con, Fred in Vitoria | LM §3 | exam-grain | Knowledge by hand (contexts block) |
| 5.6 | Sixteen desiderata | LM §2 | exam-grain | Sixteen desiderata (one plaque each, gloss on hover) |
| 5.7 | Five hybrid proposals | LM §4 | exam-grain | Five ways Cyc and an LLM could work together (five labelled paths) |
| 6.1 | Askables | PM §5.4 | go-deeper | Asking the user and debugging a KB |
| 6.2 | Knowledge-level debugging Ex 5.15–5.16 | PM §5.5 | exam-grain | Same step; buggy house preset |
| 6.3 | Integrity constraints, Horn, Ex 5.17–5.19 | PM §5.6 | exam-grain | Integrity constraints and Horn clauses |
| 6.4 | Assumables, conflicts, Fig 5.8 diagnoses | PM §5.6.2 | exam-grain | Conflicts and consistency-based diagnosis (computed live: 2 conflicts, 7 diagnoses) |
| 6.5 | ATMS Fig 5.9–5.10 | PM §5.6.2 | go-deeper | Named in Go deeper only, not simulated |
| 7.1 | Individuals and relations | PM §15.1 | go-deeper | Facts and rules about individuals |
| 7.2 | Conceptualization, ontology, syntax | PM §15.2 | go-deeper | Same step, Go deeper |
| 7.3 | Interpretations ⟨D,ϕ,π⟩, assignments, quantifiers | PM §15.3 | go-deeper | Same step, Go deeper (Kim/room example left out) |
| 7.4 | Equality, unique names | PM §15.8 | exam-grain | Floundering, equality and unique names |
| 7.5 | Disequality under UNA | PM §15.8 | go-deeper | Same step; \= works in the engine |
| 8.1 | Abduction, explanation, Peirce | PM §5.8 | exam-grain | Abduction: assume to explain |
| 8.2 | Wheezing and alarm, explaining away | PM Ex 5.31–5.32 | exam-grain | Same step, live presets with Observe box |
| 8.3 | Consistency vs abductive diagnosis | PM §5.8 | go-deeper | Same step |
| 8.4 | Causal models and intervention, Eq 5.1 | PM §5.9 | go-deeper | Same step (Eq 5.1 not shown) |
| 9.1 | SAT and clauses; CSP encoding | PM §5.2 | go-deeper | How much work does it take? (CSP encoding left out) |
| 9.2 | DPLL, local search | PM §5.2 | go-deeper | Same step |
| 9.3 | SAT applications, bounded model checking | PM §5.2 | left out | Applications, not lecture grain |
| 9.4 | Function symbols, dates, trees | PM §15.6 | exam-grain | Function symbols, lists and the occurs check (dates/trees left out) |
| 9.5 | Lists and append | PM Ex 15.30–15.31 | exam-grain | append preset in the same step |
| 9.6 | Turing completeness, fairness Ex 15.28, occurs check Ex 15.29 | PM §15.6 | exam-grain | Same step: fair-order and occurs-check toggles, presets |
| 9.7 | First vs second order, semidecidability | PM §15.6 | go-deeper | Same step |
| 10 | Natural language, DCGs, Figs 15.8–15.12 | PM §15.7, §15.10 | left out | Not in the lecture; READING_NOTES ranks it "further practice" |
| 11 | Exercises and historical pointers | PM §5.11–5.13, §15.11–15.13 | left out | Exercises are practice material; Kowalski and Colmerauer named in step 5 |

## What I verified by looking

- **Run 0 (first light set).** All 39 steps. Found:
  - the overview framed one block;
  - benches were never computed at start, so the tower was empty;
  - tree boards were big grey vertical walls;
  - the tower slab was far wider than its cards;
  - the legend showed meaningless "Share 0–1" and "count 0–1100" scales;
  - bridge labels piled up.

  All were fixed before pass 1.
- **Pass 1** (light sheets 01–05 after the layout rework):
  - Trees now lie flat with readable cards. Chain trees got wider cards; trays got a minimum size.
  - The tower uses adaptive columns, with SX/SZ spacing raised for the house.
  - The assumptions bench packs only non-empty sets.
  - The ⊢/⊨ strip no longer flags negation-as-failure programs as unsound; it explains the completion instead.
  - The Cyc wall lies flat with short captions; the ladder was widened.
  - The semantics view got a lower angle.
- **Extra captures** (`review/extra/`, `shots.mjs`), looked at every image:
  - hover on a derived card (premises outlined, clause named);
  - clicking world 0 (strip and inspector agree: clause 2, fact d, is false there);
  - unsound prover (g and f derived, both circled) and incomplete prover (stops at c, d, e);
  - editor open on the exact midterm program;
  - the midterm Run, midway and finished ("gave up" after the goal list grows each step);
  - hover deep in the spine (answer clause with renamed variables and MGU);
  - orbit by drag;
  - nine manual Steps on the ancestor tower with the tables filling;
  - an edited program (a :- a.) looping, then restored from the URL hash alone;
  - Cyc with A4 off (no smile, "no (finite failure)");
  - unification failure trace;
  - explaining away (alarm, smoke → only fire);
  - quiz items, index search, 1280×720, and night mode for the tower and tables.
- **Pass 2:** see the section below. It was recorded after the final full light and night run.

## Pass 2 (final full run, light and night)

The final full run (`node tools/shots.mjs 03-rule-based-systems`) captured all 39 steps in light and night. I opened all ten sheets (light 01–05, night 01–05). The extra captures were taken just before the last two fixes below, which only change the step 8 wording and the strip size.

Checked on every sheet:
- every zone label;
- the text on every card readable at the step's framing, or deliberately hidden when below 13 px;
- that numbers in prose match the engine.

Numbers checked against the engine:

| Claim in prose | Engine value |
|---|---|
| Example 5.10 models | 3 of 128 |
| pm510 derived atoms | 5 |
| House derived atoms | 19, on 6 storeys |
| ancestor(mary,john) | storey 3 |
| Ancestor atoms | 16 |
| Smile argument | false on storey 5 |
| Fig 5.8 | 2 conflicts, 7 diagnoses |
| Spanish-speaking countries | 4 |
| Ordered borders | 12 |

Fixes in this pass:
- the Cyc query reported "budget reached" because the SLD depth default (12) was below what the smile proof needs (13); defaults are now 16 (A), 12 (B), 24 (C) and every Cyc step shows "yes";
- the foo(X) step framed an empty tree tray; it now frames the relational bench, where the refused stratification shows;
- overview padding raised so zone badges are not clipped;
- wording of the unsound-prover step (it now names both wrongly derived atoms, g and f, as the strip shows);
- a larger ⊢/⊨ strip so its captions show.

Remaining, accepted: crowded edges on the house and geo towers (see Doubts); empty space beside small trees (Questions, answers and variables; occurs check) because the tray keeps a minimum size.

`review/shots/errors.txt` reads "no errors".

## Pass 3 (orchestrator design review, DESIGN.md addendum)

The orchestrator rejected the look after pass 2, for three reasons:
- the overview was a scatter of small islands with no landmark;
- large atoms, worlds and facts were solid black blocks, with beige as a third colour;
- trees sat on large empty trays (steps 20–22, 24).

Content and interaction are unchanged. Every number shown is still the engine's: `node sim/check.ts` gives 258 checks, 0 mismatches.

What changed:
1. **Composition.**
   - Towers and trees now stand upright in one vertical plane each, cards facing the camera. A tower storey is a row of cards placed above the mean of their premises. The tree hangs from the query card at the top, children below, "yes" at the bottom.
   - The propositional tower and tree stand side by side on one plinth in the centre, sized by their programs and centred on x = 0. They are the two largest structures: a pm510 tower about 11 units tall, a tree about 14.
   - The worlds field and the ⊢/⊨ strip lie flat in front of the tower. Assumptions sit front-left and relations to the right, on the same row (smaller tower and tree, tables in front). Cyc is the back row.
   - The overview camera looks down at 45°. The scene fills about 95% of the stage width and 80% of its height at 1440×900.
   - Zone badges sit above tall zones. Badges of zones out of focus are hidden in step views.
   - Premise links are drawn only on small towers. On large ones they crossed, so premises show on hover instead.
   - Bridge labels are hidden when the bridge is too small to read.
2. **No black or grey masses.**
   - All grids use white for false. True cells are raised, carry a solid brick marker drawn on the overlay, and have a faint brick tint (`#F6E7E3` light, `#352D2E` night).
   - The beige off colour is gone.
   - The HL reasoner bars are now family-hue bars, as the addendum allows for a value shown as a bar.
   - Standing white cards were lit mid-grey by the engine's key light, so a local frontal fill light was added (Engine request 7).
   - The legend now reads "Brick: true or derived (raised, marked); inference links".
3. **No empty trays.**
   - Trees no longer have trays. Each stands on a 2.1-deep plinth exactly as wide as the tree.
   - Tree and tower views frame the cards themselves (`*` prefixes in `view()`), from a near-frontal camera, so small searches fill the frame.
4. **Smaller fixes found on the new sheets.**
   - A stale "more than 12 atoms" label stayed on the worlds field after leaving the house program. The label is now cleared.
   - The last step reloads pm510 and ancestor so the closing overview matches the opening one.
   - The contexts block moved next to the ladder, so the "Knowledge by hand" view is compact.
   - The bridge view frames only the two blocks and their arcs.

What I looked at:
- light step 1 at 1440×900 after each layout change (seven iterations);
- one full light and night run, all ten sheets;
- a final full run after the label fix;
- the extra captures (`review/extra/`).

The final run happened after the label fix. It rebuilt the map, then took the 22 extra captures and the standard 39 light and 39 night steps. There were no browser errors, and `review/shots/errors.txt` reads "no errors".

I opened these and found no new faults:
- light sheets 01 and 05 (overview, opening steps, Cyc steps, closing overview);
- all three extra sheets (hover, editor, runs, orbit, A4 off, unification, quiz, index, 1280×720, night).

Light sheets 02–04 and night sheets 01–05 from the previous full run (identical apart from the label fix) were also opened.

The "Remaining, accepted" note in Pass 2 about trays no longer applies.

## Pass 4 (orchestrator review of pass 3: blank boards, landmark, route)

Found (orchestrator, light sheet 01 and step 1 at full size): eight huge empty world cubes and three huge atom boxes with one small name each; a tower of large blank cards each carrying one small letter; a pale-pink tint on true blocks; in the overview the tower and tree were no bigger than the wings, there was no route, and the rotated "1989 / today" labels overlapped the tree's badge.

Fixed:
- **Worlds show their interpretation.** Each world cell carries one mark per atom in the strip's order (brick filled = true, hollow = false), with the atom's initial under it when there is room. Models are raised (half a cell, down from 1.1 cells, so a raised model no longer covers the row behind). On the 128-world grid the marks are drawn while they are at least 4 px. Otherwise the cell falls back to the single brick marker.
- **Tower cards carry their clause.** Each card shows the derived atom large and, beneath it in mono, the clause instance that produced it (`a ← b ∧ c`, facts `d.`, negation written `∼r`). Cards are as wide as the longer of the two lines needs, and storey height follows card height. The storey number stays on the ruler. On the relational and Cyc towers the atom gets more room so it stays whole at the smallest font.
- **Tree cards sized to their answer clause,** capped by their slot.
- **Atom strip tiles sized to their names.**
- **The pale tint is gone:** true blocks are white, raised and marked.
- **Landmark.** The propositional bench is drawn at 2.1 times the wings' scale. Tower and tree stand on one continuous plinth (a joining block fills the gap, so it reads as one bench). The worlds now lie in front of the middle of the bench. Assumptions sit front-left. The Cyc wing is drawn at 0.62 scale and moved behind the relational wing (right-back), so nothing hides behind the tall pair.
- **Route.** Five dashed brick routes in lecture order, each with a small serif label: worlds → tower ("least model = fixed point"), tower → tree ("same KB, asked top-down"), tree → assumptions ("assume to explain"), assumptions → relations ("add individuals and variables"), relations → Cyc ("can rules be trusted?"). They are drawn only in the overview (when nothing is dimmed).
- **Rotated label.** Grid column labels that would need rotating are now dropped for the HL bars (flag `flat`). The HL bars moved to the back of the EL slab so they no longer cover "EL · CycL".
- **Badges.** Badges no longer cover each other: a badge that would overlap one already placed moves by one badge height. Flat zones put their badge under the front edge, and badges are clamped inside the top of the canvas.
- Relation-table cells are slightly larger (up to 1.1 from 0.85).

What I looked at: full light sheets 01–05 and night sheets 01 and 05 after the first pass-4 run (B and C tower atoms truncated on steps 19, 26 and 35; HL caption over the EL label on step 36; Worlds badge over the first strip tile on steps 2–3). I fixed these and checked the fixes in single captures (steps 1, 2, 19, 22, 29, 35, 36, 37) before the final run.

Final run: `node sim/check.ts` gives 258 checks and 0 mismatches. The build passes, including tsc. Standard shots captured 39/39 light and 39/39 night with no browser errors, and `review/shots/errors.txt` reads "no errors". `shots.mjs` produced 22 extra captures with no browser errors. I opened light sheets 01–04, night sheet 03 and all three extra sheets from the final run. Light sheet 05 and night sheets 01 and 05 were opened from the first pass-4 run; the only later changes are table-cell size and B/C card width.

Remaining, accepted:
- In steps 2–3 the Worlds badge touches the lower-left corner of the first strip tile.
- The abduction view (step 18) is still a large slab with two small sets on it: the slab is sized for the longest preset.
- House-wiring tower cards (step 10) show only the atom at that distance; the clause shows on hover or zoom.


1. **Unit label.** The header brand is hard-coded "Unit 4". I patch `.brand` text after `mount` to read "Unit 1". The engine should take `unit` in MapSpec.
2. **Family hue.** `familyHue()` only knows lectures 18–23, so `theme.family` is set explicitly to `#A14A3B`.
3. **Step-entry hook.** There is no `onEnter` for steps. Loading a step's programs is done as a side effect of `step.extra`, guarded by the step title so re-renders keep user edits. A real hook would be cleaner.
4. **Boolean grids in the legend.** The legend auto-builds Share/count scales. Boolean grids (true / derived / in a set) therefore use `quantity:'custom'` with a light/night-aware tint, and the legend reads "Brick: true or derived (raised, marked); inference links".
5. **Private fields.** Like maps 18 and 23:
   - the overlay painter replaces `world.paint` and reads private World fields through a cast;
   - test hooks `window.rb03.screenOf(id, cell)` (screen positions for `shots.mjs` hover captures) and `window.rb03.bounds()` (world bounds per zone, used to tune the layout).
6. **Instant reframe on commit.** `world.commit()` reframes instantly. Live runs therefore keep frame ids stable (zone plinths) and extend the focus set with new cards, so cards never appear dimmed.
7. **Upright blocks are lit mid-grey.** The key light at (-5, 10, 3) leaves faces that look at the camera (+z) at about a quarter of full light, so white standing cards rendered mid-grey. `attach()` adds one soft frontal fill light to this map's scene only (intensity 1.15 from (2, 5, 12)). An engine option for a frontal fill, or a light placed relative to the camera, would serve every map with standing objects.
8. **Views framed by id prefix.** `View.ids` takes exact ids. My `view()` helper accepts entries ending in `*` and expands them, so a step frames the cards of a tower or tree, not just the plinth.

## Doubts

- **Worked answers only.** The midterm Q3 and Practice 1 answers are mine and are marked as worked, not official.
- **Negation as failure, bottom-up.**
  - The engine evaluates NAF by strata. It refuses unstratified programs (foo) with a status message, where PM's Prove_NAF_BU would still derive what it can.
  - Negative literals (∼r, ∼s) are not shown as cards, only in explanations.
- **Delayed negation.** Top-down delays a non-ground negated goal (PM's advice). Standard Prolog does not, so in a real Prolog `p(X) :- \+ q(X), r(X)` simply fails. The step says the engine delays.
- **Budgets.** Non-termination is shown as a budget cut. A real Prolog would run until the stack overflows. The budget and depth defaults are mine.
- **Illustrative provers.** The "unsound" prover (affirming the consequent) and the "incomplete" prover (skipping rules with two or more body atoms) are my illustrations, not from the readings.
- **Expressiveness ladder.** The order of graphs, propositional and description logic is approximate. The detail text says so. The paper only says such systems trade expressiveness for speed.
- **Variable names.** Fig 15.6 numbers the renamed variables differently from the engine's suffixes. The step says the engine uses its own numbering.
- **Small presets.** The smile program uses Skolem constants p, d, e and paraphrased predicate names for A1–A6. The family preset merges the slides' separate examples into one KB.
- **Tower layout.** Every storey is one row in the tower's plane, so wide programs (house, 10 facts; geo, 11) make a long, low tower. Premise links are drawn only up to 20 events (14 on the relational and Cyc benches). Above that they would cross, so the premises are shown on hover instead.
- **Two chain-shaped trees.** A tree that is one long chain (the midterm spine, Ex 5.13) is a tall thin column, readable only when framed alone.
- **Pale brick top.** Removed in Pass 4: true cells are white, raised, and marked.
- **Relational and Cyc tower cards.** On the B and C towers the views are far enough that cards show only the atom, not the clause line (the clause shows on hover and when zoomed in). Long atoms can still be cut with an ellipsis on the widest storeys.
- **Overview scale.** The A bench is drawn at 2.1 times the wings' scale so it dominates the overview. Close-up views frame by id, so they are unchanged in reading size, but the A row is now large in world units and orbiting from it to the wings is a long flight.
- **Route labels.** The five route labels are my one-line summaries of the transitions in the lecture, not quotations.
