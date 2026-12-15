# Lecture 21 · large language models

[Unit directory](../../offline/index.html) · [Open the offline pilot](../../offline/cs640/21-large-language-models/index.html) · [Review captures](review/final/)

## Study route

The tour has 31 steps at 44 seconds each, or 22 min 44 s at normal speed before pauses. It follows the source slide numbers. All 38 exported images and the 49-slide text outline were checked. The image export combines or omits some source slides, particularly the matrix derivation and token tradeoffs. For those I used the outline and the two assigned texts. Agenda and discussion breaks have no separate stops.

| Chapter | Global steps | Places to inspect | Slide order |
|---|---|---|---|
| Attention as routing | 1–5 | prompt to output loop, projected Q/K/V, scores, weighted values | 1–14 |
| Inside a transformer | 6–11 | two blocks, heads, FFN, position ablation, residuals, normalization | 15–28 |
| Three architectures | 12–15 | access masks and trained causal heads | 29–36 |
| From text to scores | 16–19 | byte merges, embedding table, observed targets, logits and probabilities | 37–46 |
| How training works | 20–23 | teacher forcing, future mask, checkpoint selector, train and test curves | 47–49 and SLP3 §7.7 |
| Choosing a continuation | 24–27 | top eight and remaining ranks, two-step beam, temperature, truncation | expands generation in 34, 43–46 |
| Scale and prompting | 28–31 | KV projections, parameter banks, held-out prompt pair, objective versus user goal | SLP3 §7.8 and course problems |

The default layer emphasizes conceptual distinctions. The header colors identify the kinds of quantities. Within each grid brightness represents magnitude. The hover card carries the sign and more precision than a cell caption. Gold marks contributing cells and white marks the inspected result. Click, then choose Frame inputs or Inspect inputs for distant dependencies. Drag to orbit, right-drag to pan, wheel to zoom, Escape to return, F to frame, arrows to step, Space to play, / to search. A shared fragment includes the visible token IDs, checkpoint and sampling and ablation settings. Use nonprivate study examples. Earlier, truncated text and the free-camera angle are not saved.

## Instructor questions

I checked the problem and solution text where present and the page images for HW09, HW10, Practice 4, Practice 5 and the sample midterm. HW10 and Practice 5 have no supplied key. All seven relevant prompts are marked Instructor and every reveal says “Worked answer, not the official key”. The 21 additional questions cover both readings. The answer links open the associated step.

| Item | Answer and map evidence |
|---|---|
| HW10 T/F 3 | False. Step 20 places true prefixes directly below shifted targets even when the model guessed wrong. |
| HW10 T/F 4 | False. Steps 12–15 show a bidirectional encoder producing contextual states and a causal decoder producing next-token predictions. |
| HW10 T/F 5 | True in the intended sense of possible improvement. Step 30 reverses two demonstrations without changing weights. No guarantee of improvement on every prompt. |
| HW10 T/F 6 | True for ordinary pretraining. Step 31 distinguishes plausible continuation from truth. Hallucination has other contributing causes and this objective does not check facts. |
| HW10 Problem 2 | Steps 20–22 show web and higher-quality text, tokens as their own labels, teacher forcing, parallel masking and gradient updates from average CE. |
| HW10 Problem 3 | Steps 12–15 map full source and previous target to generated translation, visible text to contextual states for classification, and prefix to a next-token distribution for autoregressive generation. |
| Practice 5 Problem 1 | Step 31 connects the mixed purposes in web text to why next-token training does not directly optimize the user's goal. |

HW10 T/F 1–2 and Problem 1 test the two-LSTM paper in lecture 20. Practice 5 T/F 1–5 concern InstructGPT, CoT and reasoning models. T/F 6 and the remaining problems concern geometry, Hanoi or verifier reliability. Those belong to 22–23. I used the other sets for question style. The listed 3Blue1Brown video was unavailable. No external examples were fetched.

## Reading audit

A = Jay Alammar, *The Illustrated Transformer*. J = Jurafsky & Martin, *Speech and Language Processing* draft dated 19 August 2026, chapter 7, *Transformers and Pretraining*. Numbers in the location column are the global step counter above. This follows the exam notebook headings and breaks out distinct claims and examples from the supplied texts. Technical variants named in the tour are comparisons unless explicitly marked as running here.

| Reading item and section | Depth | Step and object or reason |
|---|---|---|
| J opening, Figs. 7.1–2, single stream and whole window | exam-grain | 1, 6, 10, 19 · X → H → final → u |
| J opening, distinction between pretraining, instruction tuning and preferences | exam-grain | 20, 31 · loss and output |
| J §7.7 Fig. 7.22, data, self-supervision, So long… → long…all | exam-grain | 20 · observed and target rows, load the preset |
| J §7.7, window vs batch, document packing, end of text and corpus scale | go-deeper | 20 · observed row |
| J §7.7, GPT-3 batch count | left out | Batch-size trivia adds no conceptual distinction |
| J §7.7, teacher forcing vs inference and parallel targets | exam-grain | 20–21 · target, a00, a01 |
| J Eqs. 7.53–55, one-hot CE and averaging, confident errors, all weights including E | exam-grain | 22 · per-position loss and checkpoint selector, algebra folded |
| A Recap of Training, six-item vocabulary and one-hot “am” | go-deeper | 22 · loss |
| A Loss Function, merci, je suis étudiant through EOS, random initialization, subtraction vs KL and CE | go-deeper | 22 · loss, update zero |
| A Loss Function, positive mass on unlikely words and memorization | exam-grain | 19, 23 · prob and held-out curve |
| J §7.7.1 Eqs. 7.56–58, length bias, likelihood, lower perplexity, compatible tokenization | exam-grain | 18, 23 · loss, train and test |
| J Ex. 7.3–4, It was a dream, inverse geometric mean, exp of mean CE and nats | go-deeper | 23 · worked calculation and hover PPL |
| J §7.7.1, MMLU and task-specific QA, translation, retrieval and speech metrics | go-deeper | 23 · held-out loss |
| J §7.1.1 Eqs. 7.6–8, raw vectors as keys, queries and values for third token | go-deeper | 4 · scores |
| J §7.1.1 Fig. 7.5 Eqs. 7.9–14 and A Self-Attention in Detail, learned projections, dot products, scaling, softmax, weighted sum and reshape | exam-grain | 2, 4–5, 7 · q0, k0, v0, s00, a00, mix0, o0 |
| A Thinking Machines worked scores, 512 → 64 choice and stable gradients | go-deeper | 4 and 7 · s00, a00, mix0 |
| J §7.1.1 and A Detail, self-match often strong but no guarantee | exam-grain | 4 · a00 |
| J §7.1.1 dimensions of q/k versus v, head and output shapes | go-deeper | 5 and 7 · mix0 and o0 |
| J §§7.1.1, 7.3 and A Matrix Calculation, row vs column notation, α, Ω, bias and projection conventions | go-deeper | 2 and 5 · grid indexed key down, query across |
| J §7.3 Figs. 7.9–11 Eqs. 7.33–38, parallel scoring, mask, multiplication and quadratic cost | exam-grain | 5 and 21 · scores, weights and value mixtures |
| J Ex. 7.2, mask orientation, zero vs negative infinity, diagonal preserved | exam-grain | 21 · toggle causal mask |
| J Fig. 7.6 and A Beast With Many Heads, separate subspaces, concatenate and project, specialization | exam-grain | 7 · a00 and a01, mix0 and o0 |
| J Ex. 7.1, attention count at fixed width vs FFN and stack estimate | go-deeper | 29 · q/k/v/o and up/down weights |
| J §7.6, autoregression as conditioning, sequence direction, past vs future | exam-grain | 14–15, 18 and 24 · dec, enc and draw |
| J §7.6 footnote on linear time-series usage | go-deeper | 18 · loss |
| J Figs. 7.17–19 Eqs. 7.49–50, greedy vs multinomial sampling, tail risk, EOS | exam-grain | 24 · draw and tail, book vocabulary in detail |
| J §7.6.2, Shannon and Miller & Selfridge | go-deeper | 24 · draw |
| J §7.6.3 Figs. 7.20–21 and Ex. 7.5, divide logits by τ, quality vs diversity | exam-grain | 26 · live model and separate four-logit control, includes 0.2 and 2 |
| J §7.6.3, odds ratio, heat analogy, limits near zero and infinity | go-deeper | 26 · u and draw |
| J Fig. 7.21, tabulating every temperature, including 10 and 100 | left out | The limits and interactive recalculation carry the result |
| J §7.6.4 Eq. 7.52, top-k, greedy special case, nucleus, crossing token, combined cutoffs | exam-grain | 27 · sampler, retained count and ranked probabilities |
| A closing beam example, I vs a, width vs top beams and J §7.6.1 constrained translation | exam-grain | 25 · beam0 → beam1 → beam2, raw cumulative probability |
| J §7.1 examples 7.1–3, Figs. 7.3–4, static word2vec vs contextual, chicken or road and inclusive prefix | exam-grain | 3, 15 · a00, mix0 and decoder access |
| J §7.1 examples 7.4–5, keys/cabinet agreement and bank/pond | go-deeper | 3 · mix0 |
| A Self-Attention at a High Level and Many Heads, animal and tired, interpretability | exam-grain | 3 and 7 · bidirectional comparison vs causal heads |
| J §§7.2–7.3 Figs. 7.7–8 and Eqs. 7.27–32, 7.39–46, token mixing, running sum and fixed width | exam-grain | 6, 8 and 10 · residual stream |
| J prenorm and final norm vs A Residuals and original postnorm, shift toward next token | go-deeper | 10 · add0, h0 and stack exit |
| J §7.2.1 and A Now We’re Encoding, position-wise weights, expansion, activation, contraction | exam-grain | 8 · up0, relu0, down0 |
| J §7.2.1 Geva and Meng, role of FFN in factual associations | go-deeper | 8 · FFN weights |
| J Eqs. 7.21–22, GLU, Swish, SwiGLU, advantage over ReLU and hidden size | go-deeper | 8 · compares to live ReLU |
| J §7.2.2 Eqs. 7.23–26, per-token statistics, learned gain and shift, RMSNorm | exam-grain | 11 · n0 and its parameters, algebra folded |
| J §7.4 Figs. 7.12–13, BPE/SentencePiece, one-hot selection, learned E, vocabulary vs value | exam-grain | 16–17 · ids, E.weight, emb |
| J illustrative IDs for Thanks for all the | go-deeper | 17 · index 5 illustrates selection, remaining illustrative IDs omitted in favor of actual ones |
| J Fig. 7.14, Janet will back the bill, absolute positions and sparse training near limit | go-deeper | 9 · P and x |
| J §7.4 and A Representing Order, sinusoidal relationships, extrapolation, concatenation vs interleaving and RoPE | go-deeper | 9 · position toggle and comparison |
| A width-four and 20 × 512 sinusoid plots | left out | The tower uses learned absolute positions, no claim to reproduce the plots |
| A Bringing the Tensors, embed once and pass fixed-width outputs onward | exam-grain | 6 · emb through h1 |
| J §7.5 Eqs. 7.47–48 Figs. 7.15–16, Thanks…fish, unembedding and tying, final norm, LM head vs attention head | exam-grain | 19 · final, u, prob, draw, E referenced on inspection |
| J §7.5, n-gram vs transformer window, long-context extensions | go-deeper | 29 · scale |
| A Final Linear and Softmax, scores vs probabilities, illustrative 10,000 and greedy choice | exam-grain | 19 and 24 · u, prob, draw |
| A training vocabulary ranges | left out | Memorizing typical vocabulary counts does not help distinguish scores and probabilities |
| A introduction, High-Level Look and Encoding, GNMT comparison, six layers, sharing and parallelism | exam-grain | 6 · block outputs, historical numbers folded |
| A Decoder Side, memory into each layer, cross placement, fed-back positioned outputs, future mask and EOS | exam-grain | 12–15, 21 and 24 · three visibility grids and draw |
| J §7.8 Fig. 7.23 Eq. 7.59, KV reuse and memory cost | exam-grain | 28 · q1, k1, v1 and s10, step-four example folded |
| J §7.8, MoE, GQA and quantization | go-deeper | 28 · names and efficiency purpose only, as in source |
| J Fig. 7.24, width, depth, heads, FF width, vocabulary, context, model scale | go-deeper | 29 · approximate GPT-3 vs actual network |
| J Fig. 7.24 individual GPT-2, Qwen and Llama configuration rows | left out | Reading marks estimates approximate. No closed-book table recall |
| J §7.9 summary | exam-grain | Revisits 1–29, no distinct new method |
| J Historical Notes, independent IBM and CMU n-grams, acoustic contrast, SRILM and KenLM | left out | Historical names and tooling beyond the comparison in 29 |
| J Historical Notes, Rosenfeld triggers, LSA/LSI and SVD, Bengio joint embedding | go-deeper | 20 · self-supervision |
| J Historical Notes, attribution of the term embedding, LSA hybrid systems | left out | Bibliographic history only |
| J Historical Notes, Mikolov RNN vs five-gram, word2vec, model reuse and ELMo | go-deeper | 20 and 30 · forecasting vs reusing fixed parameters |
| J Historical Notes, Graves, Bahdanau, within-sequence attention and associative memory terminology | go-deeper | 1–2 · prompt and Q/K/V |
| J Historical Notes, Vaswani, BERT, GPT-2 zero-shot QA and summarization, foundation models across domains | go-deeper | 6, 14 and 30 · access and demo probes |
| A update and Go Forth, multi-query mention, notebooks and follow-up paper titles | left out | Link list with no additional worked algorithms. RoPE is covered at 9 |

## Reproduction and limits

Run from the project root with `.venv/bin/python -B maps/cs640/21-large-language-models/sim/train.py`. The supplied CPU run reproduced the original model JSON byte for byte. The script uses a fixed seed, a tiny purpose-built corpus including repeated prefixes, and AdamW. There are 82 training sequences, 3 held-out sequences, 353 IDs including two special markers, 16 context slots, width 16, two 8-wide heads in each of two blocks, and 12,496 parameters. The model is for studying mechanics. Its examples do not establish general reasoning, semantic understanding, task accuracy or factual reliability. The demo pair tests a learned copy pattern on a new combination. No comparison to a real large model’s performance is intended.

The exported full checkpoints are at 0, 25, 100 and 500 updates. The history records mean CE every five updates. The reference trace contains all 37 activation tensors for the default prompt at update 500. The TypeScript forward pass recomputes live variants, shifted losses, the two alternative prompts and the beam branches. Only the actual decoder has trained weights. The architecture comparison computes binary visibility, not learned encoder or cross-attention. The cache lesson shows reusable projections, while the browser computes the full pass for inspection. Ablations switch off masking or position without retraining. The one-token BOS-only state has no observed target. An incomplete byte sequence may display a replacement character in the prompt, with exact byte IDs retained in the chips. Sampling uses the final position, positive temperature, k then p. A special EOS stops sampling until you edit or reset.

## Verification

* The Python script checks row sums, blocked attention entries, prefix invariance, selected-logit CE and the reading’s perplexity example. From this folder run `node sim/check.mjs` with Node 24+ for the independent implementation checks. Worst absolute Torch versus TS error over the reference trace was 0.000002351 or less. All four train and test losses agreed within 0.000002. The tests also check invariance to future tokens, unmasked position-free permutation equivariance, BPE round trips including non-BMP characters, both held-out label directions, 288 sampling combinations, KaTeX parsing, question links and 98,765 per-cell inspections across four window lengths. The latter counts repeated checks across runs.
* In maps, `npm run build` passed strict TypeScript and Vite. There is a size warning for the bundle that embeds the model. `node offline.mjs` builds self-contained HTML entries. Both Playwright Chromium launch modes failed in this sandbox. Headless shell reported macOS MachPortRendezvous permission denied. Loopback listen was denied with EPERM, so vite preview serving was not verified.
* I used the installed desktop Chrome on local files. I inspected the atlas and full tower in the browser. For repeatable review, the Vite production module and CSS were inlined locally, skipping the server-only module preload shim. A browser harness captured the real WebGL and label canvases, then composited them with the serialized DOM and CSS at 1280 × 720 via SVG foreignObject. These are browser-rendered composites, not Playwright screenshots. Native form-control appearance, scroll position and fonts in these copies can differ from the live page. The capture log monitors page errors and console.error during the sweep, not the entire startup console.
* Pass 1 covered all 31 steps, three orbits and inspection, quiz and controls. Review found labels on top of other grids, cramped vertical projections, sparse long-distance loss views and a missed synthetic hover. I changed label collision avoidance, pointer coordinates and the hover probe, introduced exploded views of the same cells and added shifted target, beam and held-out comparison tracks.
* Pass 2 covered the entire revised tour and three orbits again. I inspected every image. The hover now identified a query and 33 inputs. The architecture panels nearly touched and the sampling popup covered the chart. I adjusted spacing, limited broad-view labels, moved key controls into lessons and added current-cell and input markers to the scrubber. An interim test caught the engine copying step callbacks before the controls were installed. That was corrected before the final capture.
* The [final set](review/final/) contains all 31 steps, three free views and seven interaction views. I reviewed all 41 images. The harness checked prompt editing, greedy append, top-p interaction, arrow navigation, play/pause, scrubbing, search focus and result, pinning and a quiz reveal. The [log](review/final/review.txt) has no reported errors. The short idle requestAnimationFrame sample is a browser callback rate, not a sustained GPU benchmark. I did not profile every interaction or test future workers’ maps.
* I also opened the packaged offline atlas in Chrome, followed the lecture link, checked the default 38.47% sea prediction, pinned the third token (fish, ID 269), reloaded to verify fragment restoration, and returned to the opening view. To repeat the visual sweep on the self-contained bundle, run `node offline.mjs` and `node cs640/21-large-language-models/sim/review.mjs` from maps. Open the resulting local review page in desktop Chrome and save the generated archive into the review directory. No server is needed.

## Paper redesign review

The numerical model and assessment content are unchanged. The engine now uses a 22° camera, rough instanced surfaces, a directional key and hemisphere fill, a drafting grid, soft projected footprint shadows and an independent desaturated context layer. Overlapping shadows use the strongest contribution. A real-time shadow map of each cell would be unstable at the scale of the complete tower. All 89 pilot blocks declare their quantity. The signed legend names the block whose symmetric limits are shown and follows the pointer. Attention, probability and visibility use the 0–1 scale. The vertical charts encode loss by height and use vermilion.

* Playwright Chromium still could not launch in the sandbox. I used desktop Chrome on the local Vite bundles as above. Each pass includes the atlas, 31 steps, three orbits, hover, pin, controls, quiz, search, scrub and cutoff in both modes. Browser composites use the actual WebGL and label canvases and serialized HTML at 1280 × 720. They can differ from native screenshots in form controls and font rendering. I reviewed the images in contact sheets and inspected individual frames at full size.
* [Pass 1](review/paper-pass1/) showed heavy combined shadows, attention coefficients that crowded their cells, leaders pointing into empty space above loss bars and overview labels across the stack. I limited shadow stacking, reduced background detail, changed the caption threshold, anchored leaders to cells, moved labels outward and increased the size and night contrast of the atlas illustrations.
* [Pass 2](review/paper-pass2/) showed much clearer attention and chart shapes. The depth lesson still showed the top slab almost edge-on, the longest beam was blank and some prefix losses did not fit. I separated the repeated stages for comparison, widened the extension and loss rows and shortened leaders near captions. The original dark captures in [final](review/final/) and [sheets](review/sheets/) are preserved.
* From maps run `node cs640/21-large-language-models/sim/appearance.mjs` to check OKLab endpoints, theme precedence, all default block encodings, family paths and text tokens. Minimum text contrast against the two backgrounds is 4.91:1 in light and 5.74:1 in night. The exact light zero and night low share fills have only 1.01:1 and 1.27:1 contrast against their grounds. I retained the prescribed ramps and used contrasting edges, captions and the inspector. The fills alone cannot meet 3:1. Lines of prose get shorter than the 60–68 character target when the study pane is narrow. Dense cell outlines and figures recede until zoomed in.
* I recaptured and reviewed the [final light](review/paper-final/light/) and [final night](review/paper-final/night/) sets beside their original equivalents. The depth view shows both stages face-on, all four beam extensions have captions and the default prefix losses fit. The [comparison page](review/compare.html) switches between all three revisions. None of the three saved sweeps reported an assertion or console error. The final harness starts error collection before the bundles initialize. The shared production build passed for the atlas and all six lecture entries with chunk size warnings. Only the pilot and atlas received this visual review.
