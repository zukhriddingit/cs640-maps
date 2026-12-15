# 00 Introduction: notes

## Architecture in one sentence

AI's seventy-year road runs left to right across the table along a time ruler (one tick a year,
0.42 units a year, decades labelled): four lanes drawn in the family hue run its length, named on
their left ("Is this AI?", the imitation game, search and learning, built-in knowledge), dated tags
lie flat on the lanes, the definitions and scorecard stations stand in front of the ruler, and
Sutton's and Brooks's towers (14 units tall) stand at the right end, where the search lane runs
into Sutton's tower and the knowledge lane into Brooks's.

Why: the lecture is an argument about history (what has been called AI, how it was tested, what won
over seventy years), so time is the dominant axis. The two towers are the examinable landmark: most
exam questions for this lecture are "who claimed what" between McCarthy, Sutton and Brooks. Each of
Sutton's four cases (speech, chess, vision, Go) is a pair of tags on the same date, the knowledge
tag on the front lane and the computation tag on the back lane, with the computation itself
standing between them (Viterbi trellis, chess tree, 144-position grid, chess-vs-Go bars).
Milestones without data are small flat tags in context, never upright boards.

Zones (overview chips, in tour order): 1 Is this AI? · 2 Imitation game · 3 Four definitions ·
4 Scorecard · 5 Two builders · 6 Bitter vs Better.

## Chapters and tour

6 chapters, 37 steps, 34 check-yourself questions. Tour length at 1×: 35 steps × 40 s + 2 × 45 s
= 1,490 s, about 25 minutes.

1. What counts as AI? (5): overview + logistics and grade table in "go deeper"; spell checker;
   fiction and machines; tools that feel smart; the AI effect.
2. Can a machine pass for human? (5): imitation game; one-sided test; ELIZA; Chinese room;
   Eugene and ChatGPT.
3. Four definitions (6): the 2×2; where the examples sit; general framing; McCarthy's
   definition; mechanisms; which fits this course.
4. How would we know? (6): no IQ for machines; four boxes; accuracy can lie; slide the
   threshold; worse than a coin; which mistake costs more.
5. The Bitter Lesson (8): seventy years one lesson; chess 1997; strength without human mechanisms;
   Go; speech; MYCIN; vision; the pattern in four steps.
6. A Better Lesson (7): who built the invariance; red means stop; sleight of hand; billions vs a
   handful; physics pushes back; the better lesson; how we frame the process (slide 38).

Chapter 4 (evaluation) is not in the slides. It comes from `materials/cs640/blackboard/Evaluation_Metrics.pdf`,
which the sample midterm Q1 draws on, and is tagged "Evaluation handout" throughout.

## Real data (sim/build.py → data/intro.json, all asserted)

- Chess perft from the opening position with a legal move generator written for this map, en
  passant included: 20, 400, 8,902, 197,281, 4,865,609 (asserted against the known values). The
  20×20 tree block is every (white first move, black reply) pair; bar height = positions at ply 4
  below it, and the 400 bars sum to 197,281. McCarthy's 200 M positions/s is shown beside it.
- Spell checker: every single-letter insert/replace/delete/swap of the typo, checked against
  `/usr/share/dict/words`. "atificial" (slide 14) → 502 candidates, only "artificial" is a word;
  "accurcacy" (handout) → "accuracy"; "inteligence" → "intelligence"; "russel" (slides 30–34)
  is itself in the list, so it is not flagged.
- Brooks's translational invariance: 144 frame positions, a pattern lands at a random position
  per example (seed 640). Separate detectors need every position hit: complete at example 973
  (coupon-collector expectation n·Hₙ ≈ 799). One shared (convolutional) detector: 1 example.
- Toy stop-sign detector for the scorecard: logistic regression (small L2 penalty) on mean
  sign colour, trained in daylight, tested under dusk-to-noon, warm-to-cool light. Raw colour vs
  grey-world colour constancy (divide by scene mean). AUC raw / constancy: balanced 500/500 set
  0.847 / 0.993; rare 10/990 set 0.910 / 0.998. Assert: constancy beats raw by > 0.1.
- Go legal move sequences from the empty 19×19 board: 361; 129,960; 46,655,640; 16,702,716,256 at
  plies 1–4 (the ply-4 count removes white's suicides into a corner flanked by two black stones).
  The closed formula is asserted against a brute-force count with capture and suicide rules on a
  5×5 board. Shown beside chess's 20 / 400 / 8,902 / 197,281: about 85,000 times as many lines at
  four plies. Neither reading gives these numbers; the map says so.
- A hidden Markov model on letters for Sutton's speech case: 27 states (a–z, space), transitions
  from 27,209 letter pairs counted in McCarthy's essay, keyboard-neighbour emissions (0.8 same key,
  0.2 spread over neighbours). Viterbi decodes the typed "stztistics" as "statistics" (asserted).
  The trellis shows every state's best-path score relative to the column best; the winning path is
  in the family hue. Labelled as letters standing in for sounds.
- Imitation game: 4 rounds, 12 messages. The machine's replies are produced live by the ELIZA
  rules of the next step (e.g. "Are you a machine?" → "Do computers worry you?"); the person's
  replies are written for the map and labelled so.
- Chinese room: a 5-rule exact-match rule book (4 Chinese question/answer pairs and a fallback),
  5 notes to pass in; the matched rule lights and the reply note changes. Illustration, labelled.
- Handout confusion matrix: TP 9, FN 1, FP 91, TN 899 → accuracy 0.908, all-negative 0.990,
  recall 0.9, precision 0.09, F1 0.164 (asserted against the handout).
- Grade table (slide 7): exam average needed = (threshold − 20) / 0.8, checked for all rows.

## Instructor questions

| Question | Answer | Step | Status |
|---|---|---|---|
| HW1 T/F 1: McCarthy says chess programs use the same mechanisms as humans | False | Strength without human mechanisms | Official (HW1 solution) |
| HW1 T/F 2: Sutton says human domain knowledge is most effective long-term | False | The pattern, in four steps | Official |
| HW1 T/F 3: Kasparov 1997 beaten by massive deep search | True | Chess, 1997 | Official |
| HW1 T/F 4: Brooks: CNN front end designed by humans for translational invariance | True | Who built the invariance? | Official |
| HW1 T/F 5: Brooks: taped stop sign read as 45 mph shows missing colour constancy | True | Red means stop | Official |
| HW1 T/F 6: Brooks: humans learn from a handful, networks need billions | True | Billions versus a handful | Official |
| HW1 P1: McCarthy on whether intelligence is one thing (mechanisms) | Official answer text | Not a yes-or-no question | Official |
| HW1 P2a: central thesis of the Bitter Lesson | Official answer text | Seventy years, one lesson | Official |
| HW1 P2b: why Sutton believes it holds (chess, HMM speech, deep learning) | Official answer text | The pattern, in four steps | Official |
| HW1 P3: Brooks's better lesson | Official answer text | The better lesson | Official |
| Sample midterm Q1: TPR < FPR meaning and an improvement | Anti-correlated, worse than chance; invert outputs | Worse than a coin (live: "Flip output") | Worked answer, not the official key |
| Sample midterm Q2: example of one of Suresh & Guttag's 7 biases | Representation-bias example | Accuracy can lie | Worked; flagged in the question as not in this lecture's materials |

No other problem set or exam in `materials/` touches lecture 00.

## Reading coverage

Item codes follow `videos/cs640/00-introduction-v2/READING_NOTES.md`.

| Item | Grain | Source | Where in the map / why left out |
|---|---|---|---|
| M1 AI and intelligence defined (computational part of achieving goals) | exam | McCarthy §1 | McCarthy's definition (step + 2 questions) |
| M1 no settled characterisation; degrees; "somewhat intelligent" | exam | McCarthy §1 | Not a yes-or-no question; mech wall |
| M1 biological vs phenomenal; non-biological methods allowed | exam | McCarthy §§1, 4 | McCarthy's definition; question on "biologically observable" |
| M1 goal-achievement vs deck's "maximise expected performance" | exam | McCarthy / slide 33 | Which definition fits this course? (worked, not official) |
| M2 Turing test: teletype, persuade vs fool, sufficient not necessary | exam | McCarthy §1 | The imitation game; A one-sided test (+ T/F question) |
| M2 Dennett partial tests, easily fooled judges | exam | McCarthy §1 | A one-sided test |
| M2 original man/woman game | exam | Slide 24 | The imitation game |
| S1 falling cost of computation, generalised Moore's law; fixed budgets | exam | Sutton | Seventy years, one lesson |
| S1 short-term gain, plateau, bitterness | exam | Sutton | The pattern, in four steps (4-storey tower) + "why bitter" question |
| S1 search and learning scale; meta-methods; minds' contents irredeemably complex | exam | Sutton | The pattern, in four steps (+ 2 questions) |
| S1 approaches compatible in principle but compete | go deeper | Sutton | Left out (no natural place; implied by the pattern step) |
| S2 Chess 1997 (deep search, objections) + McCarthy's 200 M/s | exam | Sutton, McCarthy §3 | Chess, 1997 (perft tree + 200 M/s bar) |
| S2 Go: search + self-play value function ~20 years later; McCarthy 2007 "very bad" | exam | Sutton, McCarthy §1 | Go, twenty years later (two cards) |
| S2 Speech: 1970s DARPA, HMMs beat knowledge; then deep learning | exam | Sutton | Speech: statistics win |
| S2 Vision: edges, cylinders, SIFT → convolution and invariances | exam | Sutton | Vision: edges to convolution |
| B1 accepts cases, disputes inference; NAS workshop | exam | Brooks | The better lesson |
| B1 translational invariance designed in; relearning costs orders of magnitude | exam | Brooks | Who built the invariance? (live 144-position experiment) |
| B1 colour constancy; taped stop sign → 45 mph | exam | Brooks | Red means stop (live detector + ROC) |
| B1 labels, architecture, training regime are human work | exam | Brooks | Sleight of hand (5-storey tower) |
| B2 billions vs a handful; budgets; carbon footprint | exam | Brooks | Billions versus a handful |
| B2 doubling 1 → 20 years; Dennard 2006; 2,500 W vs 20 W | exam | Brooks | Physics pushes back (bars) |
| B2 special chips lock in structure; total cost | exam | Brooks | Physics pushes back; The better lesson |
| B2 76-word sign-off | go deeper | Brooks | Detail on the Sutton→Brooks connector |
| M3 IQ, digit span, Jensen | exam | McCarthy §1 | No IQ for machines (+ question) |
| M3 Kronrod's Drosophila of AI | exam | McCarthy §3 | Strength without human mechanisms |
| M4 branches: logical AI, search, patterns, representation, inference, common sense, learning, planning, epistemology, ontology, heuristics, genetic programming | exam (names) / go deeper (detail) | McCarthy §2 | 12-tile mechanisms wall, one-line hover each; default/penguin and Cyc in "go deeper" |
| M4 circumscription, Koza's group by name | left out | McCarthy §2 | Too fine for this lecture |
| M5 MYCIN, ontology in/out | exam | McCarthy §3 | Knowledge engineering: MYCIN (9 ontology tiles, 3 inside) |
| M5 heuristic classification (credit-card purchase) | go deeper | McCarthy §3 | Which mistake costs more? |
| M5 United Airlines speech; words ≠ understanding | go deeper | McCarthy §3 | Speech: statistics win (deeper) |
| M5 one patient per interaction; 2D images of a 3D world | left out | McCarthy §3 | Minor |
| M6.1 computability, Penrose | go deeper | McCarthy §1 | The Chinese room (deeper) |
| M6.2–4 complexity, algorithmic complexity, logic programming | left out | McCarthy §1 | Not in slides or homework; no place in the argument |
| M7 Turing 1947 lecture, programming | exam | McCarthy §1 | Turing lecture card; The imitation game |
| M7 Searle / Dreyfus / Weizenbaum objections | exam | McCarthy §1 | Objections cards; The Chinese room (+ question) |
| M7 timing unpredictable, new ideas needed, child machines, parallel machines, 30-year-old hardware | left out | McCarthy §1 | Opinion of 2007; not asked anywhere |
| M8 study recommendations, organisations, texts | left out | McCarthy §4 | Orientation only |
| Fourth reading, "It's Not the Algorithm, It's the Data" | left out | — | The extract in `content/` is a Cloudflare challenge page, not the article; the map says so in step 1's "go deeper" |
| Evaluation handout (not a reading): confusion matrix, accuracy, recall/precision/specificity/F1, type I/II, threshold, cost of errors | exam | Evaluation_Metrics.pdf | Chapter 4, live instrument |

## Review passes

Pass 1 (first full render, light, 37 steps). Found: (a) the first layout put the road at 0.55/yr and
the metrics bars collided with the road; (b) the scorecard views were half empty with lane names
floating over them; (c) "The imitation game": the raised Turing-lecture card sat behind the booth
and the lane name was printed on it; (d) "Speech" seen from behind the cards; (e) "Red means stop"
framed the scorecard and Brooks's tower 40 units apart, so both were tiny; (f) "The AI effect"
almost empty; (g) "Slide the threshold" showed the fixed handout counts, not the live detector;
(h) upright cards were dark and faces unreadable. Changed: rebuilt `scene.ts` on 0.42/yr with foot
plates, stems and a road slab; faces lit from the front; lane names only when their lane is in
focus; per-step presets for the scorecard; re-aimed views for 10 steps.

Pass 2 (light + night, plus `review/extra_shots.mjs` captures). Found: (a) the raw detector's scores
were saturated near 0 and 1, so the threshold slider barely changed anything (TPR 1.0 from 0.3 to
0.9); (b) Sutton's and Brooks's towers stood one behind the other and hid each other in "The better
lesson"; (c) metrics row and ROC plate in the wrong order (cm and metrics far apart); (d) the
"treatments" ontology tile and the MYCIN sub-line dropped their labels for width; (e) overview
chips 2 and 3 overlapped; (f) the previous lit cell of the definitions square and ELIZA's rule wall
kept its tint after the choice changed. Changed: L2 penalty in the detector (scores now spread;
the sweep from 0.95 down trades TPR against FPR visibly); towers side by side (Brooks 6.2 units to
the right); metrics next to the matrix; ontology in two rows, sub-lines shrink to 13 px before
dropping; chips moved along their lanes; block versions include the lit index. Re-shot both modes:
`review/shots/errors.txt` says "no errors"; `review/extra/errors.txt` says "no errors" and the hash
restore keeps step and instrument state.

Final re-shoot after a last framing fix ("Eugene and ChatGPT" padding): all five light and all five
night contact sheets opened; errors.txt "no errors".

Pass 3 (orchestrator review of light sheets 01 and 03). Found: (a) the overview was a pale smudge,
about 40% of the frame, white on paper with no edges and no visible time axis; (b) many concept
steps were large blank slabs with one label (fiction cards, imitation game booth, Chinese room,
Go, speech); (c) in "Accuracy can lie" the four confusion-matrix boxes were the same size.
Changed: rebuilt `scene.ts` around a time ruler (83 year ticks, decades taller, labelled
1950–2020), four lane bands in the family hue named on a lead-in at their left, milestones as
flat tags on the lanes instead of upright boards, definitions and scorecard stations in front of
the ruler, towers 14 units tall and 5.4 wide at the right end; a key light that gives white blocks
a shaded side (the engine's hairline edges and contact shadows then read). New content in the
blank steps: the imitation game is a 12-message tape the student sends one message at a time,
with the booth hiding who X and Y are until "Reveal the players"; the Chinese room is a five-rule
book with a note picker (note in, matching rule lit, reply out) and the three objections tied by
paths to the part they attack; Go is chess-vs-Go legal-line bars at plies 1–4 (computed); speech
is a Viterbi trellis decoding "stztistics" to "statistics"; vision shows the 144-position grid
and the coverage curve beside the two tags. Confusion-matrix block height is now the count
(TN 899 towers over TP 9), with the actually-negative row at the back so the tall TN never hides
the small cells, and axis words ("actually ±", "says ±") beside it. Overview zone chips moved off
the station faces. Views re-aimed: "Fiction and machines" and "Eugene and ChatGPT" now frame their
tags with the imitation-game and Chinese-room objects around them, "Where the examples sit" shows
the general framing under the square, "Seventy years, one lesson" frames the four case pairs
with the towers.

Pass 4 (light + night re-shoot of all 37 steps after pass 3). Found: (a) the restructure had
dropped the decade labels, the trellis row letters and the confusion-matrix axis words; (b) only
one lane name showed in the overview; (c) chips 3 and 4 sat on the station faces; (d) "Eugene
Goostman" was too long for its tag and printed nothing; (e) "Eugene and ChatGPT" framed a thin
strip with empty space above and below. Changed: restored the three overlays; lanes extended 8.6
units to the left as a lead-in that carries the names; chips moved in front of the stations; a
two-word name on a single tag wraps onto two lines (steps only, not the overview); the Eugene
view looks down more steeply. Re-shot light and night: all ten sheets opened, `errors.txt` "no
errors"; extra captures re-run, "no errors", hash restore intact.

Looked at: every light contact sheet after each pass, every night sheet in the final run, and the 12
extra captures (spell "russel", ELIZA "mother", quad chess engine, constancy ROC, shared detector,
chess selection and hover tooltip, overview orbit, quiz tab, index tab, night "Worse than a coin",
hash restore).

## Engine requests

- The header brand says "Unit 4" in the engine; patched locally in `main.ts` to "Unit 1".
- `familyHue()` has no entry for lectures 00–17 and falls back to teal; set through `theme`.
- `quantity:'custom'` darkens colours by value, so white bars with per-instance tints are done by
  wrapping `style` (as maps 18 and 23 do).
- No way for a step to light a part of a block without changing its version; handled by putting
  the lit index into `version`.

## Unsure

- The person's replies in the imitation-game transcript are written for this map (the machine's
  replies are the live ELIZA rules); labelled as such.
- The Chinese room rule book uses four illustrative Chinese question/answer pairs, not Searle's.
- Which part of the room each objection attacks (Searle: the book; Dreyfus: the book; Weizenbaum:
  the output) is this map's placement; the readings list the objections, not their targets.
- The speech trellis runs on letters standing in for sounds; it shows the method, not 1970s speech
  recognition.
- The Go move counts are computed here (asserted against brute force on 5×5); the readings do not
  give them.

- Eugene Goostman dated 2001 as on slide 27 (that is when the bot was created; the widely reported
  "pass" was 2014).
- Vision (placed at 2009.5) and Go (2017) x-positions are by era; the readings give no dates.
- "Acting rationally fits this course" is my reading of slides 35 and 38, marked as a worked answer.
- The toy detector illustrates Brooks's colour-constancy argument; it is not his experiment and says so.
- The ELIZA rule wall is my own ten-rule DOCTOR-style script, not Weizenbaum's script.
- Sample midterm Q2 (Suresh & Guttag) has no source in any lecture materials; the answer uses the
  standard meaning of representation bias and is flagged.
- The closing overview (step 37) keeps whatever the scorecard was last set to, so vermilion error
  bars from "Red means stop" show in the overview there. Left as is: it is live state, not a bug.
