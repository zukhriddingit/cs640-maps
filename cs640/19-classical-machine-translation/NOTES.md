# Classical machine translation · 19

[Open the self-contained map](review/offline.html) in Chrome. [Vite entry](index.html) · [Review sheets](review/sheets/) · [Full captures](review/final/)

## A translation loom

French enters on the left and English leaves on the right. Above the French strip, the parallel corpus feeds a raised Model 1 grid stretched between two rollers. The dark diagonal and off-diagonal marks are computed t(f | e) values. The noisy channel scores French given English even though we translate in the other direction. Below, an independent English corpus supplies the language model. Follow the two ochre routes from the phrase table and fluency bars into the fan of beam stacks. Only the winning path is drawn from a distance. Evaluation hangs below the English output, beyond the decoder's reach.

The opening has six named zones. The split between parallel and monolingual training data and their convergence at search is deliberate. The tour opens individual plates from the stacks in depth. Correspondence threads split when one sentence translates into two and vanish when a subject goes unspoken. Nearby geometry stays faint. The clickable plan at bottom left gives the full layout during close work.

In light mode a large card is white with a hairline edge. The night theme uses a matte surface a little lighter than its ground to preserve dark adaptation. Value never controls that surface. Ochre gauges measure shares against one, counts and losses against the block peak, log score magnitudes against a shared beam peak or feature peak, and paired Bayes scores against the better score. Log likelihood bars show improvement since initialization. Ink density is confined to small grid cells. A red corner marks a rejected item, cut link, mismatch or wrong top prediction. A star follows the winning path.

**Quick route.** Use Check yourself for the first eight questions. Each answer has an Explore link. For a two-minute experiment select Narrow and Wide on stop 34. Only the width differs between these presets. One path commits to “houses red” while the wider search keeps “red houses” alive. On stop 26 try Words and Phrases to change the set of reachable translations itself. Hover to read a cell. Pin it and frame or inspect its actual inputs. Escape returns. Use / to search, F to frame, arrows to step and space to play.

The 42 stops take 25 min 12 s at 1×, excluding practice and optional depth. The 40 questions comprise eight from Practice 4 and 32 additional questions. Both readings contribute throughout.

|Chapter|Global stops|Starts|Focus|
|---|---|---|---|
|What survives translation?|1–7|00:00|Divergences, omitted subjects, bias|
|How far to analyze|8–11|04:12|Direct, transfer, interlingua|
|Finding training examples|12–16|06:36|Bitext, segmentation, low-resource methods|
|Reverse the channel|17–19|09:36|Fluency, adequacy, Bayes, smoothing|
|Learn hidden links|20–25|11:24|Model 1, EM, model ladder, grow-diag-final|
|Build phrases|26–29|15:00|Idioms, consistency, factors, syntax|
|Search and score|30–36|17:24|Coverage, weights, tuning, pruning, beam and risk|
|Test the output|37–40|21:36|Human judgment, BLEU, chrF, semantic metrics|
|One conditional model|41–42|24:00|Teacher forcing and real attention traces|

## Practice 4

The supplied set has no official key. The UI labels these as worked answers. Other sets and the midterm inform format, not attribution.

|Question|Worked answer and map evidence|
|---|---|
|T/F 1|False. The monolingual pile fits the LM. The bitext fits cross-language probabilities. Stops 12, 17.|
|T/F 2|False on a literal reading. The LM helps order words. K&C call trigrams standard in their historical setting, which does not establish general sufficiency for state of the art. Stop 19 shows exactly two preceding words. This is the most interpretation-sensitive answer.|
|T/F 3|True in the intended word-model account. Novel sentences defeat raw whole-pair counting. Repeated components support hidden alignment. Stops 20–22. This is not a universal claim about all modern translation.|
|T/F 4|False. The chapter's basic SVO/SOV distinction does not prevent learned reordering. Follow kaita on stop 2, then reorder on 30.|
|T/F 5|True. A compact exact equivalent may be missing even when an explanation exists. Stop 3 contrasts xiào with sense selection.|
|T/F 6|False. A missing pronoun can force recovery of a referent. He has no source token on stop 6.|
|Problem 1|Whole pairs rarely repeat. Reuse word or phrase translations learned by inferring links from recurring partial evidence. Stops 20–25.|
|Problem 2|Phrases handle many-to-many links, local context and order. Critically, an idiom can have a meaning as a unit. Compare J’ai faim and the learned a pris alternatives on 26–27.|

## What is computed

Run from this directory with the existing local environment.

```sh
../../../.venv/bin/python -B sim/run.py
../../../.venv/bin/python -B sim/neural.py
node sim/check.mjs
node sim/review.mjs
```

* The French–English teaching corpus is purpose-built. It has 49 training pairs including lexical anchors, 33 English LM examples and six five-word French probes absent as complete sources from the bitext. Some target strings occur in the LM. This is a controlled demonstration, not a generalization benchmark. Repeated training pairs count repeatedly. The sentence selector is closed-vocabulary.
* Python runs 16 EM updates from uniform in each direction with NULL, conditional on lengths. It saves both lexical histories, training log likelihoods and independent decoder results. TypeScript selects a snapshot, recomputes posteriors, expected counts and the next channel M step from all training occurrences, takes both hard alignments, applies the handout's grow rule, and extracts contiguous phrase pairs. Earliest position wins a tie. The posterior grid shows a **probe**, the count grid uses **training** data restricted for display to the probe types. Normalization uses the full vocabulary. Small probabilities round on faces. Hover for more precision.
* Channel demonstration uses t(f|e) and Bayes. K&C D2 generate e given f. The search engine uses the D3 slide 49 forward variant φ(ē|f̄), a normalized .8/.15/.05 trigram, bigram, unigram mix with shorter-history fallback, absolute jumps and a phrase penalty. It scores the end marker once, groups by coverage count and uses histogram pruning. No hidden future cost, MERT or recombination is applied. Stars trace the surviving optimum of this beam. The LM scores on stop 37 include the end marker.
* TypeScript reruns all six searches, clipped unsmoothed corpus BLEU, character multiset overlap, and equal-weight consensus over distinct beam strings. Consensus illustrates the utility calculation using survivors in place of random samples. The separate yes/ok tree uses J's conditional probabilities. Pruned options are visible as counterfactuals. The chrF exercise retains punctuation. Sentence alignment, lexical contrasts, the occupation outputs and the witch alignment are source examples, not invented model predictions. The arch applies explicit rules to one phrase. Link strengths show posterior weights or relative emphasis on selected paths, not arbitrary probabilities.
* PyTorch trains a one-head, 24-dimensional encoder–decoder on the same bitext. After 250 Adam updates mean training cross-entropy fell from 3.83356 to 0.05672. Switching probes selects stored causal, cross and vocabulary probabilities. The browser calculates gold losses. This is teacher-forced scoring, not a second free-running decoder. The classical sliders change only the classical model.
* Assertions cover normalization, EM monotonicity, small alignment enumeration, complete coverage, exhaustive versus beam scores at the default configuration, extraction consistency, chrF, neural softmax, causal masking and loss. The JS check compares all 16 channel transitions, five Python search configurations × six probes including stack populations, winning strings, scores and corpus BLEU, question targets, KaTeX and 104,192 cell inspections across 102 states. Every reference must resolve. An additional grid of 22,032 searches checks that scores stay finite, coverage completes and corpus BLEU stays in range.

## Reading coverage

Numbers below are global stops. Each row maps an item in the [exam notebook](../../../videos/cs640/19-classical-machine-translation-v2/READING_NOTES.md) or a related point in the two [full readings](../../../content/cs640/readings/19-classical-machine-translation/). K is Koehn & Callison-Burch, ESSLLI 2008. Intro and Evaluation use booklet pages, D2/D3/D5 use day and slide. L and BL are the embedded Lopez and Bojar–Lopez material. J is Jurafsky & Martin, SLP3 chapter 12, January 2026. The final column records deliberate boundaries and omissions.

|Source and topic|Layer|Place or reason|
|---|---|---|
|K Intro 4–14, D2 1–13. Novelty, channel direction, hidden links, irrelevant fluent bungee jump|exam-grain|17–21, corpora and posterior|
|K Intro 11–14. Worked/oeuvré, Haus and snail, MLE if links known|go-deeper|20. Keeps sense argument and worked count, omits frequency table memorization|
|K D2 4–12. Directional function, NULL, dropped words, shared parent, permutation|exam-grain|18, 21, 23–25. Reordering tie and directional switches|
|K D2 10–12. Product of sums, length factor and independent choices|go-deeper|21. Uses channel direction and conditions on lengths|
|K D2 11–12. Diagonal probability and lists of senses|left out|Printed divisor disagrees with the preceding equation. With four conditioning words plus NULL the joint is .1792 ε / 625. No need to memorize alternatives|
|K D2 13–30. EM, fractional votes and re-estimation over types|exam-grain|20–23, post, counts, next, lex, curve. Uses slide 30 normalization|
|K D2 15–19. Shared la, co-occurrence and indistinguishability|go-deeper|22 and the actual training pairs at 12. Later reverse estimates in K are not the trace of those three pairs|
|K D2 22. Four alignments without NULL|go-deeper|22 gives unnormalized weights and straight posterior. The live grid includes NULL|
|K D2 31–36, J history. Candide, IBM 1–5, fertility, distortion and deficiency|exam-grain|23–24. Initialization, optimization and sampling behind disclosure|
|K D2 32–38. Spanish generation vs hand alignment, GIZA++, Och–Ney growth, alternatives|exam-grain|24–25 and 27. Hand example plus real directional and combined links|
|K D2 shared task chronology|left out|Conference dates add no distinction between alignment methods|
|K Intro 14–21, D3 1–19, 38–52. Segmentation, substitution, permutation, phrase ambiguity|exam-grain|26 and 30. Unter Kontrolle, das Thema and den Vorschlag behind disclosure. Omits long option frequencies and redundant Canada itinerary|
|K D3 42–49. Minimal blocks, unions, unaligned endpoints, consistency, relative frequency and lexical scoring|exam-grain|26–27. Two invalid cuts plus every valid pair from the handout alignment|
|K D3 39–41, 50–52. Jump cost, monotone bounds, lexicalized orientation|exam-grain|30–31. Toggle order and jump costs. Orientation classes in depth|
|K D3 4–26, D5 17–29. Stack states, backtracking, German jump example|exam-grain|30–31, 34. Real paths replace illustrative Maria scores and Europarl option totals|
|K D3 20–26. Complexity, equivalence, histogram and threshold pruning|exam-grain|34. Full recombination state and NP-completeness in depth|
|K D3 27–33. Easy prefix bias, span DP, future cost and safe A* bound|go-deeper|34. Omits rounded figure products and restricted-search proofs|
|K D3 34–36. Graph, lattice, n-best, reranking and Moses|go-deeper|32, 34. No software capacity numbers or ranked house list|
|J §12.4 Figs 12.7–10. Greedy, global beam, yes/ok, two children of one prefix|exam-grain|35. Equal output length vs equal coverage on 34|
|J §12.4 Eqs 12.14–16. Exponential space, Viterbi limitation, log addition, EOS and length|go-deeper|35. Typical widths are settings, not a rule|
|J §12.4.1 Eq 12.17. Expected risk, candidate utility and consensus|exam-grain|36. Utility matrix. Other applications and sample sizes omitted|
|K Intro 5–13. Fixed denominator, LM and TM, inference, trigram histories|exam-grain|17–19. Pre/postprocessing, PCFG, count denominators and interpolation in depth. No per-type constant floor|
|J §§12.6–12.6.2, K Evaluation 22–36. Fidelity, fluency, raters, paired judgments, editing and reading tests|exam-grain|37. DLPT-CRT, scale differences, training and outliers in depth. Omits exact scale sizes and hiring uses|
|K Evaluation 26–32. Edit distance, WER, mobile n-grams, multiple references, Party example and NIST|go-deeper|37–38. Keeps ranking argument. Omits dataset sizes and full alternative translations|
|J §12.6.2 Popović and exercise 12.1|exam-grain|39, both alternatives computed live. β and orders explained|
|J §12.6.2 Papineni et al. BLEU, clipping, length, tokenization and SacreBLEU|exam-grain|38–40, matches and bleu|
|J §12.6.2. Paired bootstrap, percentile interval and randomization|go-deeper|40. Same resampled items in both systems|
|J §12.6.3 Fig 12.11 Eq 12.21. METEOR, BERTScore, COMET, BLEURT|exam-grain|40. Best cosine directions and optional IDF in depth. No embedding model run|
|K Evaluation 33–36. Splits, reproducibility, errors and incentives|exam-grain|32, 38, 40|
|J introduction, §12.1. Access, CAT, interpreting, OCR, literature, universals, typology, WALS|go-deeper|1–3. No art history or language count quiz|
|J §12.1.1 Fig 12.2. Basic order, pre/postpositions, adjectives, Japanese, German, Mandarin, UN rearrangements|exam-grain|2, 6. UN example and finer order differences in depth|
|J §12.1.2 Fig 12.3. Specialization, leg/foot/paw, lexical gaps, obligatory distinctions|exam-grain|3, 5. Bass, wall, brother and oyakōkō in depth|
|J §12.1.2. Talmy, manner vs path, floated out and salió flotando|exam-grain|4. Selected language families only|
|J §12.1.3. Packing vs fusion, Yupik, Vietnamese, Turkish, Russian|exam-grain|5. Contrasting examples in depth|
|J §12.1.4. Zero pronouns, Spanish boss and referential density|exam-grain|6. Bickel hot/cold in depth|
|J §12.7 Fig 12.12. Hungarian, Prates, WinoMT, bias, confidence and abstention|exam-grain|7. Hover job cues for the occupations|
|J §12.2.2 Fig 12.4. Bitext sources and alignment of French and English sentences|exam-grain|12–13. All illustrated splits and omissions. Omits corpus-size figures|
|J §12.2.2 Eq 12.10. Gale–Church, Thompson–Koehn, length, embedding cost and filtering|go-deeper|13. The display uses the assigned hypothetical links|
|J §12.5.1. Reverse training, authentic upsampling and Edunov result|exam-grain|15. Navajo example and effect direction. Synthetic training is explained only|
|J §§12.5.2–3 Eqs 12.18–19. Language tags, transfer, Galician, Kreutzer, Nekoto and edits|exam-grain|16. Participation details in depth. Omits model language counts|
|K D5 52–69, J history. Generative estimation vs discriminative ranking, weights, extra features|exam-grain|31–32. Real weighted contributions and total|
|K D5 56–65. MERT, Mary list, random starts, MaxEnt and ordinal regression|exam-grain|32. Mechanisms and instability in depth. No six weight vectors or exact spreads|
|K D5 66–76. Search vs model, unreachable references, Czech experiment and surrogate bias|exam-grain|33–34. Words-only table restricts the model. Beam width limits search|
|K D5 66–76. Perceptron, jackknife, memorization and early update|go-deeper|33. No binary feature templates or optimizer implementation|
|K D5 1–16, 30–50. Factors, cross-language mapping vs generation, Autos, annotation, pruning|exam-grain|5, 28. POS example and option expansion in depth. Omits speed and shortlist counts|
|K D5 34–42. Higher-order tags, agreement and surface vs generation experiments|exam-grain|28. Keeps direction, sparse data and discrepancy between long NP errors and BLEU. Omits exact corpus scores|
|K D5 43–50. Greek case, POS orientation, long templates|go-deeper|29. Direction and tradeoff. No individual inflection counts or full template inventory|
|J §§12.2–3, Figs 12.5–6, Eqs 12.7–13. Conditional mapping, encoder, causal and cross-attention, teacher forcing|exam-grain|41–42. Real attention and loss. Projection and residual details behind disclosure|
|J §12.2.1. Shared pieces, BPE vs WordPiece vs unigram, Kudo, SentencePiece and Bostrom–Durrett|exam-grain|14. Word boundary examples in depth. Omits vocabulary sizes and complete headline|
|L 85–98, BL §1. Synchronous rules, inversion, limits, hierarchical phrases and results|exam-grain|29. Chinese vs Arabic and LM effect in depth|
|L 85–98. Lisp/Unix analogy, other formalisms, higher-arity counterexample, parser score chronology, LM complexity exponent|left out|Historical analogy, duplicate expressivity proof and implementation details would displace the actual syntax comparison|
|BL §§2–2.2 Figs 1–3. Constituents vs dependencies, head lifting, projectivity, Dutch and Czech gaps and well-nestedness|go-deeper|10, 29. Omits exact corpus percentages, Czech protest attachments and extra fronting example|
|BL §§3–3.3 Figs 4–5. TSG, TAG, expressive power, input vs output gaps|go-deeper|29 and question 40. Keeps substitution vs adjunction and direction asymmetry|
|BL §§3–3.3. Gaifman, Kuhlmann–Möhl and Plátek hierarchies, Jurdziński complexity, interleaving algorithms|left out|Formal language results outside the lecture’s translation decisions|
|K Intro 3–4, 20–21. Controlled language, example-based MT, resources and portability|go-deeper|9, 12. Omits parliamentary specimen list and development time estimates|
|J historical notes Fig 12.13. Dictionary programs, ALPAC, surviving systems, Vauquois, Hansard, speech, Candide, GIZA and Moses|go-deeper|8–12, 17, 23–24, 34|
|J history. Neural LM, encoder–decoder, Bahdanau, transformer, Carroll, NIST and return to human assessment|go-deeper|37–42. Skips person-by-person chronology, cloze, TER and early alternative evaluation tasks|

## Verification and limits

* The shared build passed with strict TypeScript and Vite. I ran `npm run build -- --outDir "$out" --configLoader runner` from maps, setting out inside this lecture's scratch folder. The shared build reported a bundle-size warning. The engine and other entries were left alone. The lecture's own entry was emitted. No external assets are required.
* The sandbox denied Playwright's headless Chromium launch (macOS Mach port permissions). It also denied binding a loopback socket, so I did not test a served Vite preview. Instead I ran the inlined Vite bundle in a dedicated desktop Chrome window via file URL and opened the standalone student copy there too. To repeat, run sim/review.mjs, open review/capture.html in desktop Chrome, wait for the Save button, and extract the archive into review/final. The harness uses the pilot's technique of compositing the real WebGL and label canvases with a serialized DOM at 1440×900. These are browser-generated composites. Font rendering, scroll positions, native controls and media queries can differ from an OS screenshot. The answers and optional deeper text scroll in the study panel.
* **Design review, pass 1** — inspected all 107 new captures in [12 sheets](review/pass1-sheets/). The two training routes read as a machine. Backing sheets flickered through white faces, beam jumps left the frame and leader lines crossed scores. Adjusted depth precision, recessed the sheets, limited beam arc height, placed connections behind data and replaced crossing leaders with captions outside the projected bounds.
* **Pass 2** — inspected another 107 captures in [12 sheets](review/pass2-sheets/). The alignment split, visible prior and stacked beams read clearly. Added English row labels to the M step, both axes to the bilingual consistency test, room for scores on early beam columns, a key for the counts under the beam, and the channel name on the rollers.
* **Pass 3** — inspected all [107 captures](review/final/) in [12 sheets](review/sheets/). Includes all 42 stops in both modes including both openings, three additional orbits per mode, the quiz and answer reveal, search, hover and pin, probe change, uniform posterior, EM and stack scrubbing, intersection, valid extraction, word-only table, prior off, narrow and wide search, greedy search and the chrF exercise. The [run log](review/final/review.txt) reports no errors. The script also checked URL pin restoration, question navigation, keyboard play and stepping, all six presets and numerical outcomes for selected controls. The reported rate samples 50 idle animation frames in this browser. It is not a performance guarantee under load or a measurement at tens of thousands of cells.
* The default model has 57 blocks, 1,003 cells and 125 paths. The densest grids, particularly the full dictionary at stop 23, use relief and shade at a distance. Hover or zoom to read individual numbers. Long alternatives can lose face labels when space is tight, especially at unusual zooms or high beam widths. Pinning exposes the full text. No separate small-phone or screen-reader audit.
* Slide order follows the instructional content. Agenda and question breaks have no stops. Bias joins pro-drop, low-resource methods join the bitext and metrics follow decoding. The neural contrast concludes the pipeline. Repeated bad translations and example lists are sampled. No substantive slide topic deliberately skipped. The assigned trigrams claim and the D2 divisor discrepancy above are the main interpretation cautions.

## Engine requests

All adaptations are local. Public hooks for per-instance face materials, routed paths and link visibility, projected captions and a focus-change callback would remove the dependence of src/lens.ts and src/paper.ts on engine internals. An adaptive near plane would protect large layouts from depth artifacts. If the shared shader or the names of private World members change, rerun the visual check. The local annotations use the map's own block labels and the same computed detail values as the inspector.
