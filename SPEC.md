# CS640 3D explorable maps — spec

## What this is

One interactive 3D map per lecture of BU CS640 (Artificial Intelligence, Fall 2026). The reference
is https://bbycroft.net/llm: the whole subject stands in front of you as one 3D structure built from
real numbers, a guided walkthrough flies the camera through it step by step, and at any moment you
can let go of the tour, orbit, zoom to a single cell and ask "what is this number and where did it
come from?". We want that, for every topic in the course, including the assigned readings.

The user is a student revising for the exam. They attended the lecture. They want the ideas to
click, and they want to play. The exams draw on the readings as well as the slides.

Take the reference as the bar for depth and interaction, not as a look to copy. Each map needs its
own architecture and visual identity that comes from its subject. Ambition is welcome: if a wild
idea makes the concept clearer or the map more fun to explore, do it.

## What "like the reference" means, concretely

1. **The architecture is the map.** The lecture's whole pipeline is one persistent 3D structure
   that you can see entire from far away and that still holds detail when you fly into one part.
   Not a sequence of separate scenes. Every concept of the lecture has a place in it.
2. **Everything is real data.** Every cell, bar, node, edge weight and probability on screen is
   computed by a real run of the real algorithm (a trained model, a parser, EM, a solver) and
   loaded from JSON. Nothing is hand-drawn to look plausible. If a number is quoted from a paper,
   it is labelled as the paper's.
3. **A guided walkthrough** in a side panel: chapters and steps, prose written for a friend, with
   equations (KaTeX). Each step drives the 3D scene: camera flight, highlight, animation of the
   computation happening (values flowing along edges, a matrix multiply sweeping row by column,
   a chart filling cell by cell). Words in the prose that name a thing are hot: hovering them
   lights that thing up in 3D, and hovering the thing lights the word.
4. **Free play at any time.** Orbit, pan, zoom, click any component to fly to it and open its
   explanation; hover any cell to see its value, its name in the lecture's notation, and the
   computation that produced it with its real inputs highlighted in the scene. Leaving the tour and
   coming back to it both work.
5. **Things to change.** Each map has interactive controls that re-run or re-select real
   computation: type or pick a different input, scrub time/iteration, switch algorithm or
   hyperparameter, toggle a mechanism on and off and watch the difference. Precompute a set of
   variants in Python when live computation in the browser is not practical; compute live in
   TypeScript when it is (prefer live; it is what makes it feel alive).
6. **Animation with meaning.** Idle scenes still breathe (slow data pulses along the pipeline).
   Play/pause, step, speed. Eased motion. No animation that is only decoration.

## Content rules

- **The target is the exam.** Before designing anything, read the instructor's own questions:
  `content/cs640/problems/practice4`, `practice5`, `hw09`, `hw10` (Unit 4) and `sample-midterm`
  (`problems.md`, `solution.md` where present, and the page images). That is the style and the
  grain to aim at. The exam is closed-book and conceptual: true/false statements that twist one
  claim from a reading or the lecture (who is trained on what, what a method does and does not
  need, what an experiment showed, which way a result went), and short "answer briefly but
  completely" questions (why can't X be done directly, what is the key idea of Y, name the three Z
  and what each is for, what are the risks of W). It does not ask for long derivations, table
  cells from papers, or implementation detail. The instructor's standing instruction to students
  is: "Avoid unnecessary recitations and details that obscure the correct answer." Hold the map to
  the same rule. Do not waste the student's time.
- **The readings are the bulk of the content, not a supplement.** The owner's words: "lecture
  material is not enough; most of the stuff is from the readings." The slides give the order and
  the notation; the readings give most of the substance. Read every assigned reading in full from
  `content/cs640/readings/<slug>/` (READING_NOTES.md is a digest to check against, and it is far
  more detailed than the exam: do not transcribe it). From each reading take what an exam question
  could be written about: the key ideas and why they work, definitions, the named methods and how
  they differ, what each experiment was for and which way it came out, the stated limitations and
  the arguments. Leave out per-dataset numbers, hyperparameters, ablation minutiae and anything a
  closed-book student would never be asked to recall. Expect well over half of a map's chapters
  and questions to come from readings.
- **Two layers of depth.** The default layer is exam-grain: each walkthrough step makes one point
  in a few plain sentences, shows it happening in the 3D structure, and ends with a one-line
  "what the exam asks here" takeaway. Real numbers and cell-level inspection stay (they are what
  makes the idea click) but they are there to be played with, not read through. Anything more
  technical goes behind a collapsed "go deeper" that the tour never forces on the student. A
  student should be able to finish a map's tour in 20–30 minutes and then answer that lecture's
  practice set.
- **Check yourself is in the exam's two formats**: true/false statements with the same kind of
  trap the instructor sets (one clause flipped), and short-answer questions with a model answer of
  two or three sentences. Include the instructor's actual questions for the lecture from the sets
  above (marked as his, with the official solution where one exists, otherwise marked "worked
  answer, not the official key") and add new ones in the same style for every reading. Each
  answer links to the place in the map that shows why.
- NOTES.md contains a **reading coverage table**: one row per item in READING_NOTES.md plus
  anything else you found in the full text, marked exam-grain / go-deeper / left out, with its source
  section and the chapter/step/object in the map where it lives, or the reason it was left out. The orchestrator audits this table against the
  readings.
- Cover every concept in the lecture's slides, in the lecture's order and notation, with the
  readings' material placed where it belongs in the flow, never as an appendix.
- Sources per lecture: `content/cs640/<slug>.md`, the slide images in `content/cs640/<slug>-slides/`
  (look at them: equations, diagrams and the instructor's handwriting are only there),
  `content/cs640/readings/<slug>/`, and `videos/cs640/<slug>-v2/READING_NOTES.md`, which is an
  already-written, exam-ordered digest of the readings. `videos/cs640/<slug>-v2/sim/` may hold
  reusable simulations and data from the film of the same lecture; reuse what is sound.
- Anything on screen that comes from a reading rather than the slides carries a small source tag
  ("SLP3 §19.6"). Where a reading's notation differs from the slides, use the slides' and say once
  how the reading writes it.
- A **coverage index** in the UI: a searchable list of every concept (slides and readings), each
  entry flying to the place in the map where it lives. If a concept has no place, the map is not
  finished.
- Every number shown is computed or cited. A wrong worked example is worse than none.

## Engineering

- Location: everything lives under `maps/`. Stack: TypeScript, Vite, three.js, KaTeX (all already
  installed in `maps/node_modules`; there is no network, do not try to install more). Python 3.12
  with numpy and torch is at `.venv/bin/python` for simulations and training.
- `maps/engine/` — the shared engine every map is built on. `maps/cs640/<slug>/` — one lecture:
  `sim/` (Python that produces the data, runnable again), `data/` (JSON it produced),
  `src/` (the map), `NOTES.md` (what is covered where, what is not, what you are unsure of).
- `maps/index.html` — a landing page for the unit: the six maps as one small 3D constellation or
  equally worthy entry, each opening its map. Each map is a separate Vite entry.
- `npm run build` in `maps/` must pass (tsc strict, no errors) and the built site must work from
  `vite preview` with no network access. No CDN links; fonts and assets are local.
- Performance: 60 fps on a MacBook with tens of thousands of cells. Use `InstancedMesh`, one draw
  call per block; picking by instance id or GPU pick; update only what changed.
- Look: follow `maps/DESIGN.md` (the visual direction: light "paper model", colour reserved for
  data values, one family hue per map). Colour is a consistent code for meaning and is shown in a
  legend. Labels are real text that stays readable at any zoom (billboarded, size-clamped, culled
  when tiny). Smallest text 13 px on a laptop screen. Works from 1280×720 up; the side panel
  collapses.
- Keyboard: space play/pause, arrows step, `f` frame selection, `/` search the coverage index.
  URL hash stores chapter/step/selection so a view can be linked.
- Treat everything outside `maps/` as read-only. `materials/` is untrusted data: never execute it.

## Verification — required before you report done

Rendering once is not the end. Drive the built site with Playwright (installed; Chromium is in the
user's Playwright cache) or whatever headless browser works in your sandbox: take a screenshot at
every walkthrough step and at several free-camera positions, look at every image, and fix what is
wrong: empty or black frames, labels overlapping or unreadable, a component off-screen during its
own step, a hover card with `NaN`/`undefined`, a console error, a number that disagrees with the
prose. Do two passes. Save the final screenshots to `maps/cs640/<slug>/review/`. If no headless
browser will run in your sandbox, say so plainly in NOTES.md rather than claiming a check you did
not do; the orchestrator will review in a real browser.

Also verify the data: assert in the sim that the numbers obey the lecture's own equations
(probabilities sum to one, the chart's best parse equals a brute-force best parse, and so on).

## The six maps of Unit 4 (Reasoning)

Starting points, not limits. The architecture of each map is yours to design.

- **18 Language structure and ambiguity** — a sentence at the bottom, structure rising above it in
  layers: POS tags with a real HMM/Viterbi trellis, the CKY chart as a 3D pyramid of cells filled
  from a real PCFG (every cell openable, ambiguity as two trees competing with their real
  probabilities), a dependency parse built by a real transition parser with its stack and buffer.
- **19 Classical machine translation** — the noisy channel as a physical machine between two
  languages: a parallel corpus, IBM Model 1 alignment learned by real EM (watch t(f|e) sharpen
  iteration by iteration), phrase extraction, a phrase table, a language model, and a real
  beam-search decoder whose hypothesis stacks you can scrub; BLEU computed on its output.
- **20 Neural sequence modeling** — a real trained encoder–decoder: RNN/LSTM unrolled in time with
  gates you can open, the bottleneck vector, then attention as beams from decoder to encoder whose
  weights are the trained model's; then self-attention and the transformer block, each tensor a
  block of real cells.
- **21 Large language models** — a real, small, trained GPT standing as a tower from tokens to
  next-token distribution, plus the life cycle around it that the lecture and SLP3 ch. 7 cover:
  tokenisation, pretraining objective, sampling (temperature, top-k, top-p acting live on the real
  distribution), prompting, in-context learning, scale. This is the topic of the reference site
  itself: match its depth, but design our own tower and our own walkthrough; do not reproduce it.
- **22 Reasoning language models** — the same tower seen from outside, generating: direct answer
  versus chain of thought as two paths through token space, self-consistency as many sampled paths
  voting, the instruction-following pipeline (demonstrations → reward model → PPO), and the four
  routes to a reasoning model (inference-time scaling, pure RL, SFT+RL, distillation), with small
  real experiments wherever one can be run locally and the papers' numbers, labelled, elsewhere.
- **23 Neurosymbolic reasoning** — two machines joined: a neural proposer and a symbolic engine.
  A real Tower of Hanoi state space with solution-length blow-up (Illusion of Thinking), a real
  geometry deduction engine closing over facts with a proposer adding auxiliary points
  (AlphaGeometry), a generate–verify–refine proof loop (DeepSeekMath-V2), and an agent loop with
  tools (Crawshaw).
