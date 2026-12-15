# 18 · Language structure and ambiguity

[Open the standalone copy](review/site/index.html) · [Review images](review/final/) · [Contact sheets](review/final-sheets/)

[Opening in light](review/final/light-step-01.jpg) · [Opening at night](review/final/night-step-01.jpg)

The sentence forms the base. Each level of the CKY pyramid spans one more word, so eight words give eight terraces and 36 cells. Both the width and the depth narrow as the spans grow. The top S packs two parses of the opening sentence. Their bars rise in proportion to their shares above a common baseline. The two trees stand above those bars, with node positions derived from the span and subtree depth. Try changing the VP rule weight until the other tree wins.

A dotted moss route connects seven clickable chapter stops. Follow it up the left wing through the tagger and word links, across to the right wing for parsing and grammar, then into the pyramid and up to the trees. The wings use separate examples from the readings. The route indicates study order. Solid edges carry dependencies inside examples. Other exercises sit behind the front rows and separate during an orbit. The locator highlights the current region and returns to the whole view on click. The inspector and the study panel scroll independently.

Empty cells are paper white in light mode. Ink density shows magnitude, with the unit’s blue-to-red ramp for signed scores. A separate black selection mark identifies the Viterbi traceback, chosen heads, current parser action and winning tree. Selected tags and edges project farther forward. The star marks a maximum-probability parse. Night mode reverses the ink contrast. Red underlines mark misses and heavier moss strokes in the paired close-up indicate changed branches. Hover or pin to recover the underlying values and inputs.

## Study route

38 stops at 39 seconds each give 24 minutes 42 seconds before pauses. The slide order is the spine. All 24 images, the extracted slide text, all three supplied SLP3 chapters, the film notebook and all five assigned problem sets including their page images were checked. Title, agenda and discussion breaks share adjacent stops.

| Chapter | Steps | Slide anchor | Experiment |
|---|---|---|---|
| Words that travel together | 1–3 | 1–6 | Compare two roles for chicken, trace a nested object and substitute both NPs |
| Label a sequence | 4–10 | 4–6, expanded with SLP3 ch. 18 | Change BIO boundaries, compare exact entity scores, ignore odd observations in Viterbi |
| Follow the head | 11–13 | 7 | Follow a path from dog and find a crossing in JetBlue |
| Build a dependency tree | 14–20 | 7–8, SLP3 ch. 20 | Switch arc systems, scrub the stack and break a greedy cycle |
| Rules and search | 21–26 | 9–13 | Walk the robot derivation in both directions, inspect all strings from slide 10 |
| Share work, keep alternatives | 27–31 | 14–18 | Replay each span, unpack Houston and add PPs |
| Choose an interpretation | 32–38 | 19–24 | Reverse the PCFG preference, try a trained span model, score brackets and translate duck |

The quiz begins with HW09, then has 29 original reading questions. Source labels distinguish the official short answers, the instructor’s true/false decisions and my explanations. The strikeouts survive only in the page image. Practice 4 is translation, HW10 is sequence models and LMs, Practice 5 is post-training and reasoning. The older sample midterm targets other units including generic HMM inference. Its even-observation variation is playable at step 8.

| Instructor item | Key and where to see why |
|---|---|
| T/F 1 | True · 3. A whole NP fits where an isolated preposition cannot. Replace both dog and ball groups. |
| T/F 2 | False · 21. NP and VP are non-terminals. The lexical leaves are terminals. |
| T/F 3 | True · 23. Treebanks pair sentences with trees, often by human correction of automatic output. Read rules from a tree. |
| T/F 4 | False · 11. A directed edge states grammar and need not change a word’s meaning. |
| T/F 5 | False · 12. Subtrees can suggest groups. Graph structure alone omits explicit intermediate constituents and their labels. |
| T/F 6 | False · 13, 17–18. The assumed rooted trees are acyclic. Crossings can be legal. A locally selected cycle needs repair. |
| Problem 1 | 21. Symbols and productions. The key’s “only inputs” refers to bottom-up grouping. In top-down rewrite notation a terminal can occur on the right but cannot be rewritten. |
| Problem 2 | 11. A path indicates grammatical dependency. Follow the subject dog to small. |
| Problem 3 | 12. Word relationships versus grouping into grammatical units. Compare the branches in 2 to the typed links in 12. |

## Reading coverage

J refers to Jurafsky and Martin, Speech and Language Processing, supplied August 19, 2026 draft. Locations use the global step counter. Items marked go-deeper are optional material in expandable text, cell detail or supplementary controls. The rows follow the five sections of the lecture’s READING_NOTES. Historical acknowledgments and similar lists are grouped where they have the same disposition.

| J section and item | Depth | Step and object or omission rationale |
|---|---|---|
| 19 intro, parsing and applications | exam-grain | 2, 23 · yield and tree |
| 19.2–2.1 CFG, BNF, N Σ R S, disjoint alphabets, rewrite direction, lexicon and preterminals | exam-grain | 21 · top and bottom, tuple folded |
| 19.2.1 context independence, ⇒ and ⇒*, formal language and real acceptability, expansion orders | go-deeper | 21–22 · derivation and language |
| 19.2 Figs. 19.1–4 dominance, brackets, ATIS L₀, Nominal recursion, VP alternatives, PP functions | go-deeper | 2, 22 · A and language, plus Houston lexical cells in 26 |
| 19.2 full ATIS lexicon, unused categories, every time and place example | left out | Vocabulary enumeration adds no new test |
| 19.4 strong and weak equivalence, ε-free CNF, binary expansion | exam-grain | 26 · X2 and Book |
| 19.4, 19.6.1 Figs. 19.8, 10 L₁ imperatives, questions, recursive adjunction, promoted words, mixed terminals, unit chains, helper removal and unary recovery | go-deeper | 26, 28 · c1, c3, c5, complete Fig. 19.10 grammar in data |
| 19.6 Figs. 19.11–13 CKY fenceposts, ordering, paired split lookups, cubic work and quadratic membership | exam-grain | 27 · chart fill, complexity folded |
| 19.6.3–4 recognition vs returning derivations, shared pointers, alternatives and CNF reconstruction | exam-grain | 26–28 · chart, odds and paired trees |
| 19.6 Fig. 19.14 Houston column, three S derivations including flat X2 | exam-grain | 28 · switch trees and inspect c5 |
| 20 intro, 20.1 graph vertices, typed arcs, grammatical functions as proxies for arguments, free order and uses | exam-grain | 11–12 · arcs, dog and Denver |
| 20.1 Figs. 20.1–3 UD inventory, United, indirect object, coordination, modifiers | go-deeper | 11, 14–15 · selectable examples and relation labels |
| 20.1.1 tree axioms, reachability, cycles | exam-grain | 13, 17 · jet and heads |
| 20.1.2 projectivity and conversion limits, JetBlue counterexample | exam-grain | 13 · crossing arcs |
| 20.1.3 UD treebank sources and uses, Spanish, Basque and Mandarin | go-deeper | 13, 23 · jet and A |
| 20.1.3 language counts and complete foreign examples | left out | Changes over time, no need to memorize translations |
| 20.2 Figs. 20.4–6 configuration, actions, conditions, labels, linear moves, greedy ambiguity | exam-grain | 14–16 · stack, buffer and moves |
| 20.2 Eq. 20.7 Book me the morning flight | exam-grain | 14 · full trace including indirect object |
| 20.2.1 Fig. 20.7 gold action generation and Houston delay | exam-grain | 15 · move 4 and 8 |
| 20.2.2–3 Fig. 20.8 features, templates, SVM or logistic, encoded stack and buffer, classifier loss | go-deeper | 15 · United option, simulated oracle compared with learned prediction |
| 20.2.4 Fig. 20.9 arc-eager versus standard and REDUCE, other systems | exam-grain | 16 · eager menu, extensions folded |
| 20.2.4 Fig. 20.10 beam, cumulative scores, pruning, greedy width | exam-grain | 16 · contrast with one oracle history, no beam implementation claimed |
| 20.3 global vs local, long dependencies, edge factoring, directed spanning trees | exam-grain | 17 · head candidates |
| 20.3.1 Figs. 20.11–13 strongest incoming, fixed decrement, contraction, recursive expansion, Book that flight, complexity | exam-grain | 17–18 · edges, four phases, runtime folded |
| 20.3.2 hand features, inference-based perceptron | go-deeper | 19 · edge scores |
| 20.3.3 Fig. 20.14 biaffine roles, interactions, head and relation softmax, cross-entropy | exam-grain | 19 · Book → flight, equation folded, no neural edge training claimed |
| 18 intro, 18.1–2 sequence labeling, book and that, six uses of back | exam-grain | 4, 8 · vit, obs, examples folded |
| 18.2 Fig. 18.4 type/token contrast, token accuracy, majority baseline, Wu and Dredze and human comparison | exam-grain | 4 · stats, exact counts on hover |
| 18.4.1 Fig. 18.8 Q, π, A, word bigram and HOT vs COLD | go-deeper | 7 · trans |
| 18.4.1 exact weather products | left out | Text extraction omits arrow endpoints |
| 18.4.2–3 HMM hidden states and observations, Markov and output independence, labeled MLE and will conditioning | exam-grain | 7 · trans, emit and MD shortcuts |
| 18.4.4–5 Eqs. 18.12–19 Bayes cancellation, max product Viterbi, initialization and traceback | exam-grain | 8 · vit and route |
| 18.4.6 Figs. 18.11–14 Janet lattice, zero entries, early rounding and RB prefix | exam-grain | 7–8 · full supplied matrices, paths |
| 18.3 Figs. 18.5–6 NER vs POS, entity types, ambiguity of JFK and Washington, applications, domain extensions | exam-grain | 5 · names, gold |
| 18.3 fare story counts and all example proper names | left out | Illustrative lists, no numerical recall |
| 18.3 Fig. 18.7 BIO, IO, BIOES, tag cardinality, adjacent names, Jane and United Airlines Holding | exam-grain | 5–6 · scheme selector and guess |
| 18.5 Eqs. 18.21–26 logistic vs CRF vs HMM, global normalization, local dependence, feature sum | exam-grain | 9 · vit, mathematical form folded |
| 18.5.1 templates, VB after MD, distant will and bill context, shapes and affixes, pruning | go-deeper | 9–10 · vit and names |
| 18.5.1 template IDs, exact frequency threshold and all example signatures | left out | Implementation particulars |
| 18.5.2 Figs. 18.15–16 NER features, gazetteer ambiguity, shape, dictionaries and embedding features | exam-grain | 5, 10 · hover Villanueva and Chicago |
| 18.5.2 complete L’Occitane prefix and suffix list | left out | Redundant with shape and affix examples |
| 18.5.3 Eqs. 18.27–33 additive Viterbi, exp and Z, log likelihood, regularization, forward–backward | go-deeper | 9 · contrast to HMM calculation |
| 18.6 entity vs token units, segmentation error, P/R/F1, paired significance | exam-grain | 6 · entityScore, significance folded |
| 19.8 PARSEVAL, crossing brackets, canonicalization, evalb | exam-grain | 35 · parseval, implementation folded |
| 20.4 Fig. 20.15 exact match, UAS, LAS, LS, per-relation diagnosis and confusion | exam-grain | 20 · grade and gradeWords |
| 19.3 Figs. 19.5–7 Penn treebank, parenthesized functions, Brown and ATIS rules, flat VP inventory | exam-grain | 23 · A, tree examples folded |
| 19.9 Fig. 19.16 lexicalized workers example, rule vs percolation, head convention | go-deeper | 12 · Denver links |
| 19.9 Fig. 19.17 NP and VP priorities | go-deeper | 12 · representative tests |
| 19.9 exhaustive percolation lists for all categories | left out | Lookup table rather than conceptual recall |
| 19.7.1 Fig. 19.15 subword pooling, extra layers, directional fenceposts, span difference and MLP | go-deeper | 34 · learned triangle |
| 19.7.2 tree triples, label and split maximization, Gaddy result and structural guarantee | exam-grain | 34–35 · neural path and PARSEVAL |
| 19.10 shallow chunks vs full structure | go-deeper | 35 · parseval |
| 19.1 Runyon distribution, asterisk and Pullum titles | exam-grain | 3 · substitution, rare titles folded |
| 19.5 Fig. 19.9 pajamas, Eiffel Tower, coordination, Kennedy broadcast and implausibility | exam-grain | 29–30 · pair, literary examples folded |
| 18.1 Fig. 18.1 open vs closed, UD categories, count and mass, adverbs, property words | go-deeper | 4 · POS examples |
| 18.1 universal noun/verb debate, exhaustive inflections, function word and phrasal verb inventories | left out | The map uses representative distinctions in contexts |
| 18.1 Fig. 18.2 Penn core tags, existential there and verb morphology | go-deeper | 4 · seven-tag slice |
| 18.1 full 36-tag table and complete preliminary findings example | left out | Tag dictionary recall |
| 18.7 UD, Penn, OntoNotes, specialized corpora, SystemT, staged NER and Constraint Grammar | go-deeper | 6, 10, 23 · names and tree |
| 18.7.2 morphology, Hungarian and Turkish type growth, izin, bundles and unknown stems | exam-grain | 10 · names, languages folded |
| 18 Historical Notes, Merialdo, Manning, labeling reliability, BiLSTMs and BERT | go-deeper | 10 · unknowns |
| 18 Historical Notes, Thrax, TDAP, Klein–Simmons, TAGGIT, CLAWS, PARTS, Brants, MXPOST, MEMM, clustering and co-training chronology | left out | Historical timeline and implementation lineage outside question focus |
| 19 Historical Notes, Harris substitution, BNF and CKY naming | go-deeper | 3, 21, 27 |
| 19 Historical Notes, Pāṇini, Wundt, Bloomfield, ALGOL chronology, WFST, Earley, memoization and early statistical and neural parser history | left out | Background, shared computation and span scoring taught directly |
| 20 Historical Notes, shift-reduce vs arc operations | go-deeper | 14 · moves |
| 20 Historical Notes, Tesnière, Hays, early systems, Eisner, Nivre, neural and MST chronology, Prague, UD origins, CoNLL and DEPENDABLE | left out | Names and benchmark history, algorithms taught in 14–20 |
| Ex. 18.1–10 tagging repair, comparing annotations, majority and HMM, shapes, adjacent entities, title NER | go-deeper | 4–10 · methods and traps, no corpus collection or implementation assignments |
| Ex. 19.1–5 conversion, CKY, unary rules, noise and evaluation | go-deeper | 26–28, 35, 37 · concepts and computed examples. No evalb comparison |
| Ch. 20 exercises | left out | Empty heading in local source |

## Data and reproduction

From this directory with the existing workspace environment and Node 26, run

```sh
../../../.venv/bin/python -B sim/build.py
node sim/check.mjs
node sim/framing.mjs
../../node_modules/.bin/tsc -p .
node sim/bundle.mjs
```

- The Vite entry is index.html. The separate review/site/index.html is a self-contained local copy. Its Unit 4 link expects the shared maps/offline atlas at the usual location. The test wrapper also needs the installed fflate and sim/capture.js. No service, model download or external font is needed.
- The simulator adapts the film's examples and extends them with normalization, charts, traces and training. It generates data/results.json. Complete parse enumeration stays small with the 17 fixed samples. PCFG probabilities outside the two slide rules are teaching choices and the travel grammar uses equal mass per expansion. The slider varies the VP rule alone and renormalizes its siblings. Chart values count derivations across all labels, while the root caption and the shares restrict to S. With three or more alternatives, Cycle trees rotates which alternatives are unpacked. In the learned view the shares above the chart still refer to grammar trees.
- For neural CKY the simulator learns a two-layer classifier with normalized hidden units on 149 labeled spans from five deliberately chosen sentences. It exports logits. The browser recomputes the maximum sum over binary splits and nonempty labels relative to the empty class. The 149/149 result is on those very training spans. This illustrates structured decoding and says nothing about unseen sentences. The directional features are simpler than the book's contextual encoder.
- The tagger uses the printed WSJ slices including rounded zeros. The remaining words and tags have omitted mass, so row sums can be below one. The browser can neutralize odd emissions and retrace. Transition systems execute a reference oracle on five manually annotated examples. They illustrate how to generate training actions. The student can change every phase of the cycle example and one edge weight. Entity and attachment evaluation use labeled test alternatives. The two trophy choices are human interpretations. The separate six-slot cat rule uses a live prefix test checked against a Python regular expression. CRF, beam, biaffine scoring, full neural encoders and translation are study material, with no claim that such models run here.
- Python checks include exhaustive Viterbi, normalized productions, CKY against recursive enumeration, valid action histories, Catalan counts, crossings, a maximum directed tree against exhaustive search, attachment totals and the training fit. The Node checks compare the live calculations against Python, enumerate optima at all twelve edge weights, walk block and link references and inspector values, compile math and check question destinations. The 117,316 cell inspections include repeated cells across runs.

## Source caveats

- The text extraction loses figure endpoints. The graph in Figs. 20.11–13 is a reconstruction consistent with the cycle and printed cost changes. The wrong head for “me” in Fig. 20.15 is illustrative. The reference scores match the text at 5/6 UAS and 4/6 LAS.
- Slide 12 mentions a dog above a robot derivation. The map follows the robot. At slide 14 the “with” span is PP(5,8). The apparent duplicate NP there conflicts with the phrase and the production. The key's use of “inputs” is explained at 21.

## Engine requests

Public hooks for projecting labeled cells and arrowheads, registering clickable chapter markers, adjusting key lighting for upright faces, applying a selection mask, reading selection and checking the active view would simplify src/lens.ts and src/main.ts. A supported way to replace a selected block that disappears during a live change would also help. The local bridge relies on World internals. No shared files were edited.

## Verification and review

### Architecture revision · 1440 × 900

I checked the standalone page directly in a dedicated desktop Chrome window. Headless Chromium was blocked by the macOS MachPortRendezvous sandbox check. The offline review wrapper runs the same code plus sim/capture.js. It exercises the controls and pointer events and combines the WebGL, overlay and locator canvases with a serialized DOM. Native form controls and font rendering can differ slightly. To repeat, open review/test.html, save syntax18.zip into review, then run `../../../.venv/bin/python -B sim/sheets.py fresh-name` with an unused name.

I inspected all 93 images on the sheets in each of two passes. Each included the 38 stops, three orbits and a scrub frame in each theme plus nine interaction views. Both review logs recorded zero errors.

| Pass | Evidence | Findings and responses |
|---|---|---|
| 1 | [Sheets](review/wings1-sheets/) · [Log](review/wings1/review.txt) | The tall JetBlue arc met the left tree. A route crossing obscured a probability. The lower grammar stack dipped below the base. The CKY title crowded the bars and two orbits cropped the sentence. Raised and tightened the trees, shortened and spread the arches, raised the grammar stack, moved the route around the bars and anchored the title above their maximum. Reduced diagonal clutter and hid empty span addresses in the overview. Pulled back one zoom increment for the orbit test. |
| 2 | [All captures](review/final/) · [Sheets](review/final-sheets/) · [Log](review/final/review.txt) | Both tree captions and the entire sentence are visible. Checked the separation of the arcs, route and chart, the chart title on the Houston example, both themes’ step framing and the change of winner when the probability slider moves. Nearby structure stays faint where it enters a close-up. At tight zoom the locator supplies the full context. Extreme rotations can hide colliding labels. |

The stage measured 964.8 × 653.9 CSS pixels. At the rounded size, sim/framing.mjs projects the initial 3D cell corners through the perspective camera and checks containment. Their bounding rectangle spans 88.0% of stage width and 82.4% of height, or 72.6% of stage area. This measures framing, including gaps within the silhouette. It excludes the study panel, shadows, lines and labels. The second, smaller stage test measured 68.2%.

The interaction checks exercised route marker 2, arrow navigation, playback, pause, scrubbing, hover, pin, arc-eager, PCFG reversal, partial chart and replay, theme switch, a failed prefix, quiz and index search. The Hz field samples 50 overview animation frames only.

The local strict TypeScript and Node checks passed. The final unit build passed after an earlier export error in lecture 19 cleared. From maps I ran `npm run build -- --configLoader native --outDir cs640/18-language-structure-and-ambiguity/review/build --emptyOutDir`. Vite warned about chunk sizes. I removed that temporary build output. I did not run vite preview.

### Earlier layout · 1280 × 720

These three passes predate the architecture revision. The original review used one alternate-theme capture.

| Pass | Evidence | Findings and responses |
|---|---|---|
| 1 | 49 frames, review/pass1-sheets | Long terminal labels vanished in side-by-side trees and small probabilities were missing. Changed word placement, numeric formatting and text bounds. The console caught an uninitialized instanceColor in the shared outline shader. The engine acquired a fix during development and subsequent checks exercised pinning without that error. Adopted the updated paper design and scale conventions. Chrome initially saved the first archive in another map’s review directory. I moved only that archive back and used a unique destination thereafter. |
| 2 | 50 frames, review/pass2-sheets | Long words and values were visible, but HMM axis chips crowded out alternate labels, the overview scale overflowed and the first capture restored stale form fields. Reduced axis padding, shortened scale labels, initialized navigation before capturing and added a visible cat rule trace. The play assertion after two animation frames failed. At this refresh rate two frames can advance less than half the scrubber’s minimum visible increment. Extended the observation and added a pause check. |
| 3 | 51 frames, review/original-sheets | All 38 steps, three orbit views, hover, pin, partial chart, scrub, alternate theme, eager parser, reversed PCFG preference, rejected sentence, index and quiz. Confirmed complete HMM axes, both long words, visible neighboring geometry and matching values. The final review.txt has zero recorded errors. Arrow navigation, playback, pause, chart replay, quiz answer and search were exercised. |
