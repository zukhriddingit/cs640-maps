# CS640 — 3D maps of the whole course

Interactive 3D explorable maps for BU CS640 (Artificial Intelligence), one per lecture, 24 in all,
across four units: Search (00–04), Planning (05–10), Learning (11–17) and Reasoning (18–23).
Each map turns a lecture and its readings into one 3D structure built from real computed numbers,
with a guided walkthrough, free orbit, cell inspection and exam-style questions.

```bash
npm install
npm run dev      # http://localhost:5640
npm run build    # static site in dist/
```

- `engine/` — shared three.js engine
- `cs640/<NN-slug>/` — one map: `src/`, `sim/` (simulations that produce `data/`), `NOTES.md`
- `SPEC.md`, `DESIGN.md`, `WORKER.md` — what a map is, the look, and the build brief
