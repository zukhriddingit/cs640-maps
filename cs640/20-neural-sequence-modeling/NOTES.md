# CS640 · 20 · Neural sequence modeling

[Open the self-contained map](offline.html) · [Captures](review/final/) · [Source entry](index.html)

## Why two timelines

Read both timelines left to right, with English under the encoder and Spanish under the decoder. Above, the entire history must fit through the narrow final state. The twelve converging lines represent the transfer of a vector. They do not imply independent coordinates in the decoder. Below, attention can retrieve a different mixture of source states at each prediction. Each span follows a real attention weight, with extra stroke width for the chosen target. The overview suppresses weights below 1.2% to keep the words legible. Steps 27–28 retain all the links and the full weight matrix.

The transformer has its own wing on the right, with separate grids for full, causal and cross-attention. The lower row holds bitext, search and evaluation. Support tensors sit behind the main rows. In close views, faint neighbors and the clickable locator preserve the original positions. A cell's input list gives its dependencies in detail.

Choose a sentence, update and prefix policy in the dock. The token buttons pick a prediction and report its probability and the dominant source key in the attention LSTM. Gold shows separate top guesses under true histories, which need not form a possible greedy translation. Greedy stops at EOS or the nine-step safety limit. The fixed-state comparison switches both weights and source order together. The transformer always runs with the gold prefix. Reset restores the original example and every switch. The URL stores the run, chapter, step and pin. It omits the camera orbit and quiz answers.

The 34 steps run 42 seconds each, **23 min 48 s** in total at normal speed. The 34 check-yourself prompts link back to evidence. The four instructor prompts come first. Use / to search, arrows to navigate, Space to play, F to frame and Escape to return.

| Chapter | Steps | Study target |
|---|---|---|
| One prediction at a time | 1–5 | Sequence shapes, probabilities, EOS, handoff |
| What translation must learn | 6–11 | Divergence, training pairs, scarce resources, bias |
| Learning across time | 12–16 | Reversal, paper results, LSTM gates, representation |
| Training and decoding | 17–21 | Gold prefix, beam, rescoring, risk |
| Does it mean the same thing? | 22–24 | Human and automatic evaluation |
| Opening the bottleneck | 25–29 | Capacity, alignment and query, key, value roles |
| From routing to a transformer | 30–34 | Self-attention, mask, cross-attention, feedforward |

## Instructor questions

The supplied HW10 folder has no answer key. All four are labeled “Worked answer, not the official key”. I checked all five requested sets, page images and the supplied HW09 solution for scope and style. Later HW10 questions on LLMs are outside the requested subset.

| HW10 | Worked answer and evidence |
|---|---|
| T/F 1 | **True.** Step 5 follows one LSTM’s final encoding v into a distinct conditional decoder. This claim concerns the 2014 model. |
| T/F 2 | **True.** Steps 12–13 compare the shorter minimum lag and the paper’s higher BLEU and lower perplexity. “When testing” describes the observed performance. They trained and tested on reversed sources. A test-only switch would be a different experiment. |
| T/F 3 | **False.** At step 17 try Early mistake, then Greedy. Teacher forcing supplies the gold previous word even after the wrong guess. Greedy stops at the premature EOS. |
| Problem 1 | Step 14 shows separate encoder and decoder weights and the order switch. The three changes in §2 are separate LSTMs, four layers and reversing the source words only. The live model is deliberately shallower. |

## Reading coverage

S = Sutskever, Vinyals & Le, *Sequence to Sequence Learning with Neural Networks*. J = Jurafsky & Martin, *Speech and Language Processing*, August 19, 2026 draft. The file labeled “RNNs and LSTMs” actually contains chapter 13, *Machine Translation*. I used its contents. The video listed in the lecture manifest has no local text. The audit follows the numbered sections and additional items of the film notebook. “Go-deeper” identifies collapsed material. Step numbers refer to the global tour.

| Item and section | Depth | Step / object or reason |
|---|---|---|
| 1 · S §§1–2 fixed feedforward dimensions, aligned RNN, variable lengths and long dependencies | exam-grain | 4 and 15 · two time axes, encoder memory |
| S §2 recurrence equation, CTC's monotonicity, ABC → WXYZ | go-deeper | 4 · encoder/decoder, compared with equal-length examples |
| S §§1–2 Fig. 1 last state v, two LSTMs, word vs character | exam-grain | 4–5 · order, B.h, B.v, B.d |
| S §2 separate weights, capacity and multilingual rationale | go-deeper | 5 and 14 · handoff and weight banks |
| S Eq. 1 and J §§13.2–3 Eqs. 7–9, 13 conditional product, EOS, softmax, teacher forcing | exam-grain | 2–5, 17 · p, previous, target, loss |
| S §3.2 mean log probability vs token CE, shifted output indexing | go-deeper | 3, 17 · product, loss |
| J §13.2 sentence independence | go-deeper | 8 · each pair is a separate example |
| J §§13.2–3 green witch, BOS/EOS, encoder array, conditional LM | exam-grain | 1, 3, 26, 32–34 · source, teacher, sH, xA |
| J Fig. 13.6 pre-norm residuals, causal vs full, extra cross layer and head | exam-grain | 30–34 · sA, tA, xA, tW, tH, tPwin |
| J Eqs. 13.11–12 row convention, m × n, scaling vs raw lecture dot | go-deeper | 31–33 · Q, K, V, score and probability grids |
| 2 · S §§2, 3.3 reversal, lag geometry, explanation vs evidence | exam-grain | 12–13 · lag0, lag1, ppl, bleu |
| S §§3.3, 5 separator, later predictions, unverified RNN conjecture | go-deeper | 12–13 · lag strips and WMT bars |
| S §3.7 Fig. 3 length, rarity, good performance despite bounded state | exam-grain | 13, 25 · reported results vs capacity |
| S Table 3 Audi and airborne phone translations, UNK names | go-deeper | 13 · coverage limits |
| S Table 3 full French texts and cremation example | left out | Same long-translation conclusion, no additional method |
| 3 · S Eq. 2 and J §13.4 Fig. 13.7 greedy trap, tree, prefix scores | exam-grain | 18 · tree, fork, best |
| J §13.4 exhaustive cost and obstacle to Viterbi state merging | go-deeper | 18 · alternative paths |
| J Figs. 13.8–10 and S §3.2 beam expansion, global pruning, retained EOS | exam-grain | 19 · parents and branches |
| J Eqs. 13.15–16 log scores, short bias, equal depths, normalization, finished slots and same parent | go-deeper | 19 · one live frontier, explanation of later steps |
| J typical beam widths, Lowerre date, rounded figure totals | left out | No recall of defaults or rounded tables |
| J §13.4.1 Eq. 13.17 MBR utility vs most probable, candidate approximation | exam-grain | 21 · utility, mbr |
| J MBR sampling, utility choices, application outside MT and possible gains | go-deeper | 21 · illustrative constructed set replaces sample-count details |
| 4 · S §3.1 WMT14 English to French, vocabulary cutoff, UNK penalty | exam-grain | 9, 13, 20 · word lookup and paper bars |
| S §3.1 selected subset size, word counts and vocabulary sizes | left out | Dataset trivia |
| S §3.4 depth improvement, four layers | exam-grain | 14 · comparison of weights and paper configuration |
| S §§3.4–5 SGD, clipping, padding, layer and softmax parallelism | go-deeper | 14 · recurrent weights |
| S §§3.4–5 parameter totals, exact schedules, hardware, throughput | left out | Engineering constants outside conceptual scope |
| S §3.6 Tables 1–2 direct vs phrase baseline vs rescore vs best | exam-grain | 20 · paper |
| S §§3.2, 3.6 narrow beam, ensemble diversity, cased BLEU, average of scores, list and oracle ceiling | go-deeper | 20 · paper |
| S §3.6 remaining comparator rows and evaluation script names | left out | Duplicate comparisons and tooling minutiae |
| 5 · J §13.6.1 adequacy vs fluency | exam-grain | 22 · target and guesses |
| J §13.6.1 rater training, ranking vs scales, source vs reference, disagreement and post-editing | go-deeper | 22 · target |
| J exact scale endpoints and normalization divisor | left out | Rater training and normalization suffice |
| J §13.6.2 Eq. 13.20 and Ex. 13.1 chrF, spaces, punctuation, clipped grams, P/R and β | exam-grain | 23 · grams0, grams1, metric, two live hypotheses |
| J §13.6.2 BLEU, precision, brevity, limitations of overlap | exam-grain | 24 · grams1 and paper |
| J §13.6.2 pooled clipped counts, geometric mean, morphology, SacreBLEU, paired bootstrap, intervals and randomization | go-deeper | 24 · BLEU comparison |
| J §13.6.3 learned rating vs greedy cosine similarity | exam-grain | 24 · contrast to exact matches |
| J Eq. 13.21 Fig. 13.11 METEOR, BERTScore directions, F1, IDF, cold/freezing and supervised head | go-deeper | 24 · explanation only, no BERT weights |
| 6 · J §13.2.1 sharing, names, spacing, BPE vs WordPiece vs unigram | exam-grain | 9 · lookup |
| J §13.2.1 n-gram objective, boundary, Jet, EM pruning, corrupt + ed, SentencePiece library, model examples | go-deeper | 9 · lookup |
| J second segmentation example, vocabulary ranges, suffix-tree storage | left out | Redundant example or implementation detail |
| J §13.2.2 parallel corpus, cosine span cost and DP | exam-grain | 8 · corpus and pairs |
| J Fig. 13.4 prince, splits and gaps | exam-grain | 8 · all 56 possible links from the figure |
| J Eq. 13.10 random-distance normalization, length penalty, filtering, Europarl, UN, OpenSubtitles, ParaCrawl | go-deeper | 8 · pairs |
| J corpus counts and full denominator algebra | left out | No corpus table or derivation needed |
| 7 · J §13.5.1 synthetic source and real target | exam-grain | 10 · target → back |
| J Navajo example, mixing, upsampling rationale, decoding and Edunov result | go-deeper | 10 · reverse translator and mixing ratio |
| J §13.5.2 Eqs. 13.18–19 language tags, Spanish/Galician, domain scarcity | go-deeper | 10 · directions, no multilingual checkpoint |
| J §13.5.3 English-centric pairs, Kreutzer audit, Nekoto participation and post-editing | go-deeper | 11 · corpus |
| J §13.7 Fig. 13.12 Hungarian, amplification, WinoMT, confidence and abstention | exam-grain | 11 · observed target vs model choice |
| J complete occupation list, project counts and country details | left out | The direction of the findings is the exam target |
| 8 · J opening information access, digital divide, CAT, localization, simultaneous speech, OCR and literature | go-deeper | 11 · translation use cases |
| J §13.1 universals, structural vs lexical divergence, SVO/SOV/VSO, adpositions | go-deeper | 6 · source and target |
| J Ex. 13.1–4 and Fig. 13.2 letter, adjective, German and Mandarin order, UN example | go-deeper | 6 · contrast to bruja verde |
| J Fig. 13.1 Babel painting, WALS link, language and usage counts | left out | Background illustration and reference links |
| J §13.1.2 specialization, gaps, grammatical gender and number | exam-grain | 7 · red cat vs red witch |
| J Fig. 13.3 bass, wall, brother, leg/foot/paw, xiào and oyakōkō, Talmy framing | go-deeper | 7 · linked examples |
| J §13.1.3 pro-drop and antecedent recovery | exam-grain | 7 · omitted information |
| J Ex. 13.6 boss, referential density, cold vs hot | go-deeper | 7 · English pronoun |
| J language-family inventories and McLuhan media analogy | left out | No additional mechanism |
| S §3.8 Fig. 2 PCA, participant swap vs voice | exam-grain | 16 · B.v, local role reversal |
| S §3.8 garden card, fronting and bag-of-words contrast | go-deeper | 16 · order sensitivity |
| S §§1, 4–5 Graves, Bahdanau, Cho, segmentation | go-deeper | 26–27 · context and beams |
| S §§1, 4 sorting circuit, general learning argument, Auli, Devlin, Kalchbrenner, Hermann and other prior work | left out | Historical detours, no optimization guarantee assumed |
| J Historical Notes Fig. 13.13 Vauquois triangle and attention analogy | go-deeper | 6 · handoff vs direct routes |
| J Historical Notes Weaver, ALPAC, storage, Météo, Systran and funding | left out | History beyond the exam question set |
| J Historical Notes Hansard, IBM, MaxEnt, phrase methods, MERT, tools and synchronous grammars | left out | Lecture 19 background. Step 6 retains the structural contrast |
| J Historical Notes chronology from neural rescoring to transformer, Carroll and early evaluation methods | left out | Relevant mechanisms in 20, 22–24 and 30–34, chronology omitted |
| J §13.8 summary | exam-grain | Reprises ideas in 5–11, 22–24 and 32–33 |

## Reproduction and limits

From the lecture directory, use the repository Python environment and installed Node dependencies. Only the first command regenerates the training data. The standalone file embeds its scripts, fonts and data. Its Unit 4 link requires the surrounding atlas.

```sh
../../../.venv/bin/python -B sim/train.py
node sim/check.mjs
../../node_modules/.bin/tsc -p .
node sim/build.mjs
```

**Data.** The training script builds 96 English–Spanish sentence pairs and batches by both lengths. The five models are ordinary and reversed fixed-state translators, an attention translator, a Spanish–English translator and a transformer. The recurrent models use separate one-layer, 12-dimensional LSTMs. Attention uses projected queries and keys, encoder states as values and a vocabulary head on the concatenated decoder state and context. The transformer has one pre-normalized block per side, width eight, one head per operation and learned positions. JSON stores parameters at updates 0, 30 and 900, token-weighted loss every ten updates, PyTorch reference tensors, corpus, vocabularies, lags and chrF checks.

**Live computation.** TypeScript runs the forward passes, gates, memory updates, softmaxes, attention, context ablation, greedy generation, a beam frontier, chrF and candidate utility matrix. Cutting context still computes weights and feeds a zero context to the head. Removing scaling or masking changes inference with the same weights. There are 186 instanced blocks and 13,823 cells for the opening example. Active tensors move forward while neighbors stay faint. Large weight arrays use color until zoom makes captions fit.

**Limits.** These are training examples in a controlled grammar. The models can make errors even on those examples. They do not measure generalization. The four-layer result belongs to the paper. The toy shows separate weights and reversal directly. Fig. 13.4 uses the book’s alignment. Fig. 13.7 uses the book’s small transition distribution. The local beam view expands the first two words. A completed prefix keeps its mass in its EOS slot and the unused slots have zero mass. The risk example uses three constructed variants of the target to illustrate the sum. BLEU and perplexity bars quote the paper. They are separate from local training losses. Learned evaluation metrics, segmentation, multilingual transfer and speech are explained conceptually.

**Slide substitutions.** The opening pair is from the textbook. The grammar gives live examples of reordering and unequal lengths for slides 3–9. Slide 15’s imitations and slide 23’s European Economic Area alignment are discussed in place of reproducing screenshots. The slide 18 bound concerns all possible passwords. One particular string could be memorized. I know of no omitted slide concept.

## Verification

Python checked finite tensors, normalized distributions, manual recurrence against PyTorch, weighted context, transformer masking, prefix invariance, cross-attention products, loss against negative log probability, reversal lags and both chrF examples. All five training runs completed.

Node compared 64 reference tensors from the four forward configurations with maximum absolute difference under 0.000004647. It checked probabilities and causal zeros across all 96 examples at all three checkpoints, recomputed attention training losses and checked all 96 trained reverse translations by decoded output. It also checked 178,134 cell inspections across 12 mixed configurations, references, path endpoints, quiz targets, KaTeX expressions, unequal lengths, the early stop, both gate interventions, context ablation and example alignments.

Strict TypeScript passed locally and across the shared project. The shared Vite production configuration ran with the runner loader and in-memory output, including the lecture's HTML entry, to avoid writing a shared dist directory. I did not run a preview server. Headless Playwright Chromium could not launch under the sandbox's macOS Mach port restrictions. I used dedicated desktop Chrome windows with local file URLs. Later sweeps ran in Chrome for Testing. I opened the delivered offline.html directly, clicked Jump to HW10, checked its step hash and inspected the desktop view.

I also pinned the 12-cell bottleneck from “one state” in the offline file and selected “verde”. The strongest source was “green” at 99.42%. The Node checks now include registration of the two timelines, attention path endpoints and weights, and proportional heights within each comparison.

### Visual review at 1440 × 900

The last build command above regenerates `review/browser.html`. Open it in a dedicated desktop Chrome window and save the archive in this map’s review folder. Extract into a fresh subdirectory and run `../../../.venv/bin/python -B sim/sheets.py SUBDIRECTORY` from the map folder. Following the pilot, the harness composites WebGL, projected text and locator canvases with a DOM clone in Chrome for Testing. Native controls, scrolling and font metrics can differ from a desktop screenshot. I did not benchmark continuous frame rate or play the full tour at normal speed.

Each sweep covered the overview and remaining 33 steps plus three camera orbits in **each** theme, plus 17 extra states. I looked at every capture on the sheets at thumbnail size and checked selected frames at full size.

| Sweep | Findings and action |
|---|---|
| [First](review/passes/r1/sheets/) | The two timelines had distinct silhouettes. Support tensors still competed with the waist, “arrived” disappeared and the paper headings clipped. Moved detail behind the rows, reserved headroom, brightened night links and expanded the pinned gate. Replaced dark utility cells with small gauges. |
| [Second](review/passes/r2/sheets/) | Both paper comparisons read clearly. In a side orbit the encoder heading competed with the waist. Shortened it when tight and measured word widths for staggering. |
| [Third](review/passes/r3/sheets/) | Verified headings and words from the three angles. The full-size search view still showed a dark retained prefix. Lightened the word faces and added thin probability gauges for the vocabulary choice and search candidates. |
| [Gauge diagnostic](review/passes/r4/sheets/) | Projecting the left endpoint mutated the vector used to find the right endpoint. Fixed the stray lines in steps 2, 18 and 19 by projecting a copy. |
| [Final](review/sheets/) | Verified the corrected gauges, [overview](review/final/light/step-01.jpg), [paper comparison](review/final/light/step-13.jpg) and [night comparison](review/final/night/step-13.jpg). All [91 full-size frames](review/final/) are saved. The [log](review/final/review.json) reports no captured page errors, rejected promises or console errors. |

Paper perplexity and BLEU each have their own zero baseline and scale. Within each pair height is proportional to the quoted value. The red traces below use local training data. The same approach separates standalone values from dense grids for lags, corpus lengths, search, risk and evaluation. A tiny minimum height keeps near-zero token losses pickable. Read the printed value for those losses.

The interaction sweep includes hover, pin, hot text, timed trace, early gold and greedy continuations, quiz reveal, search, reversal, unequal lengths, erasing memory, cutting context, changing query, the second chrF hypothesis, unscaled scores and mask removal. It also exercises arrows, play/pause and search shortcuts. It samples camera positions and controls. Extreme angles can still hide labels.

## Engine requests

1. Expose per-path width on Path for weighted attention spans. The local adapter sets the line material where available.
2. Let View override block size, plane and pin direction. The local wrapper around world.frame expands matrices, stands bars upright and frames pins face-on.
3. Expose projected, pickable labels and a per-view detail visibility option. The local adapter uses paint, project, blocks and links for word baselines, chart annotations, gauges, lighting and context. A public interface would reduce sensitivity to engine changes.
4. Offer a home-position locator. The local locator draws home footprints from the same block records.
