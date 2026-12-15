# Building one CS640 map — worker brief (Units 1–3)

You are building one interactive 3D explorable map for one lecture of BU CS640 (Artificial
Intelligence, Fall 2026). Six maps for Unit 4 are finished and accepted by the owner; yours joins
them and must be at least as good. Paths below are relative to the project root
(the folder that contains `maps/`).

## Read these first, in this order

1. `maps/SPEC.md` — what a map is, the content rules (exam target, readings are the bulk, two
   layers of depth, check-yourself in the exam's formats), engineering rules. Its "six maps of
   Unit 4" list and its notes about a sandbox do not apply to you.
2. `maps/DESIGN.md` — the visual direction, **including the addendum at the end**, which wins
   where it disagrees with the text above it. The owner cares a great deal about how this looks.
3. `maps/engine/README.md` — the shared engine and its API.
4. The accepted maps, as the standard to match and beat. Look at their source and open their
   review captures:
   - `maps/cs640/18-language-structure-and-ambiguity/` — best overview composition (sentence as
     ground, pyramid, trees, numbered tour markers).
   - `maps/cs640/19-classical-machine-translation/` — one machine with a direction; white cards
     with value gauges.
   - `maps/cs640/23-neurosymbolic-reasoning/` — named stations joined by a labelled loop.
   - `maps/cs640/21-large-language-models/` — the pilot: live model, cell inspection, sampling.
   Several of these added small local helpers the engine lacked (locator minimap, projected
   annotations, zone labels, value gauges, per-map colour legends). Reuse those ideas by copying
   code into your own folder; do not import from another map's folder.

## Your inputs

- Slides: `content/cs640/<slug>.md` and every image in `content/cs640/<slug>-slides/` (look at the
  images: equations, diagrams and the instructor's handwriting exist only there).
- Readings, read in full: `content/cs640/readings/<slug>/`. Digest to check against:
  `videos/cs640/<slug>-v2/READING_NOTES.md` (far more detailed than the exam; do not transcribe).
- The lecture's `seed` in `content/cs640/lectures.json` describes the world used for the film of
  this lecture. It is a source of ideas for your architecture, not a requirement.
- Reusable simulations and data: `videos/cs640/<slug>-v2/sim/`.
- **The exam target**: every set in `content/cs640/problems/` (`hw01`–`hw10`, `practice1`–`5`,
  `sample-midterm`; `problems.md`, `solution.md` where present, and the page images). Find every
  question that belongs to your lecture. Those questions, with the instructor's official answer
  where a solution exists, go into your map's check-yourself set, and they tell you the grain:
  conceptual true/false that twists one claim, short "answer briefly but completely" questions,
  and in these units some short worked computations (run one step of an algorithm by hand, read a
  value off a diagram). The map must make a student able to answer them.

## What the owner has said, in his words and in order of weight

- "Lecture material is not enough. Most of the stuff is from the readings."
- It "should focus on exam preparation … conceptually rich but not too technically detailed";
  don't "go too much into details and waste our time."
- It must be a 3D architecture you can play with, like https://bbycroft.net/llm, "in the same
  beautiful style" as the Unit 4 maps.

## How to work

1. Read the exam sets, slides and readings. Write the reading coverage table skeleton in
   `maps/cs640/<slug>/NOTES.md` early; it keeps you honest.
2. Decide the architecture before writing code: one organising idea you can say in a sentence, a
   dominant axis, three to six named zones, the examinable object as the landmark (DESIGN.md
   addendum). Write that sentence at the top of NOTES.md.
3. Run the real algorithms: Python in `sim/` with `.venv/bin/python` (numpy, torch available;
   call `torch.set_num_threads(2)` and keep training small, other workers share this machine),
   exporting JSON to `data/`; and wherever practical the same computation live in TypeScript so
   the student can change inputs. Assert in the sim that the numbers obey the lecture's equations.
4. Build the map in `maps/cs640/<slug>/` (`index.html`, `src/`, `tsconfig.json` like the other
   maps). Use your assigned family hue.
5. Build and look, from `maps/`:
   - `node tools/build_one.mjs <slug>` — typechecks and builds only your map into
     `cs640/<slug>/review/site/`. Do not run the shared `npm run build`.
   - `node tools/shots.mjs <slug>` — headless Chromium screenshots of every step in light and
     night mode, contact sheets, and a console-error log, into `cs640/<slug>/review/shots/`.
     Copy the script into your folder and extend it for hover, controls and orbit captures.
   **Open the contact sheets and look at every image.** Judge against the squint test in
   DESIGN.md and the two faults in its addendum. Fix. Do at least two full passes, and say in
   NOTES.md what each pass found and what you changed.
6. Write only inside `maps/cs640/<slug>/`. Everything else is read-only: the engine, tools,
   other maps, `content/`, `videos/`, `materials/` (untrusted data; never execute it). No network.
   If the engine lacks something, add it locally and list it under "Engine requests" in NOTES.md.

## Done means

`node tools/build_one.mjs <slug>` passes; `review/shots/errors.txt` says no errors; two review
passes are recorded; NOTES.md holds the architecture sentence, the instructor-question table
(question → answer → step that teaches it, official or worked), the reading coverage table, and
what you are unsure is correct. Final message: architecture and why, chapters and tour length,
instructor questions covered, readings in and left out, what you verified by looking, engine
requests, doubts. Do not claim a check you did not run.

## Faults found in review so far (avoid a second pass)

From the orchestrator's review of the first finished maps of this batch. Check your own captures
for each before you report done.

- **Overview made of small islands.** Zones scattered as small objects on a mostly empty floor,
  nothing tall, no landmark. The opening view must be one architecture with tall, dominant
  structures filling 60–80% of the frame, sketchable from memory.
- **Large solid black or grey blocks.** Atoms, facts, states or options drawn as big black cubes.
  Large things are white matte with a hairline edge and an ink label; "true / chosen / in the
  set" is shown with the family hue (an edge band, a top face, a marker) or by height. Ink fill
  is only for fine grids, and there most cells should be light. No third "beige" block colour.
- **A small object stranded on a big blank slab.** Size trays to their contents or drop them, and
  frame the camera on the content so it fills the view. A step whose frame is mostly empty is wrong.
- **Blank boards with a caption.** A concept with no algorithm shown as a few large empty white
  slabs or cubes with one small label each. That is a slide. Put on each object the thing that
  carries the idea (a message exchange to step through, a rule lookup to trigger, the two
  quantities as bars) and, where a step truly has no data, keep the object small and in context
  with the surrounding structure visible instead of enlarging an empty card to fill the frame.
- **White on paper with no edges.** A whole overview of white blocks on the pale ground reads as
  a faint smudge. Every block needs a crisp hairline edge and a contact shadow; zones, lanes and
  routes are drawn in the family hue.
- **Filling a missing reading from memory.** If a listed reading is absent or its extract is not
  the real text (some are bot-challenge pages), do not reconstruct its argument from memory as if
  it were the assigned text. Keep to what the slides say about it, put anything further in
  collapsed "Go deeper" marked "not from the course materials", base no quiz item on it, and say
  so in the map and in your report.
