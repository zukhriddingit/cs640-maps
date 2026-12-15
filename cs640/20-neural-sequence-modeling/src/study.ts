import type {Chapter,Step,Question} from '../../../engine/types.ts'
export const chapters:Chapter[]=[]
export const steps:Step[]=[]
export const layouts:string[]=[]
const chapter=(title:string)=>chapters.push({title,steps:[]})
function stop(title:string,source:string,terms:string,layout:string,body:string,takeaway:string,deeper:string){
  const s:Step={title,source,terms:terms.split(' | '),body,takeaway,deeper,seconds:42,view:{},sweep:layout?layout.split(/[ /]/):['order','B.h','B.v','B.d','B.pwin','source','h','ctx','pwin']}
  steps.push(s);layouts.push(layout);chapters.at(-1)!.steps.push(s)
}
chapter('One prediction at a time')
stop('Where does “green” go?','Slides 1–3 · SLP3 Fig. 13.5','Sequence modeling | neural MT | conditional generation','',
'The green witch arrived. In Spanish the verb jumps to the front and “green” lands at the end. How can a machine learn both moves from examples?\n\nRead left to right. Above, every word must pass through [one state](B.v). Below, pick a [Spanish guess](pwin) and follow its arc back to [English](source).',
'Sequence models learn to reorder words while predicting the translation.',
'The upper pair of tracks uses a single handoff. Crossing paths below let a second model consult the source repeatedly. The right wing is a transformer. The lower shelves hold data, search and evaluation. The overview shows arcs carrying at least 1.2% of a prediction’s attention. Step 28 includes every weight. All three translators trained on the same small grammar. Click a cell to trace inputs. Escape returns here.')
stop('A guess has rivals','Slide 4 · SLP3 §13.3','Next token | distribution | vocabulary | softmax','p odds',
'After “The cat sat on the”, both mat and floor could work. Pick a Spanish prediction below. Its [column](p) gives a probability to every word the decoder can emit. Even losing words get some mass.',
'Training rewards the probability assigned to the observed next token.',
'The right strip repeats the selected column in vocabulary order. Hover for small probabilities. Softmax exponentiates scores and divides by their sum. Repeated prediction can teach rich linguistic behavior. These probabilities come from our trained LSTM, separate from slide 4’s illustrative guesses.')
stop('When is it done?','Slide 5 · Sutskever Eq. 1 · SLP3 §13.2','Chain rule | conditional probability | EOS | autoregressive','source/previous/pwin',
'“The cat sat” and “The cat was sitting” take different numbers of guesses. Each choice depends on the [source](source) and the [prefix](previous). Multiply those chances until the decoder emits [EOS](pwin).',
'An end symbol makes length part of the prediction.',
'The lecture starts outputs at zero. Both readings start at one. Including the final stop, the lecture’s product is\n$$P(y|x)=\\prod_{t=0}^{T} P(y_t|x,y_{<t}).$$\nBOS starts decoding. Switch to greedy to see the model feed back its own choices. A nine-step display cap stops unfinished runs.')
stop('Which outputs line up?','Slides 6–7 · Sutskever §§1–2','One-to-one | one-to-many | many-to-one | synchronous | CTC | RNN','order/B.h B.d/B.pwin',
'A classifier can take one vector to one label. A captioner can turn one input into many words. One sentence can yield one label or a tag per word. Try the longer example. Its [translation](B.pwin) needs more slots than its [input](order).',
'An RNN with one aligned output per input works when that alignment is known.',
'Fixed feedforward dimensions alone cannot handle arbitrary lengths. Repeat one step with shared weights, for example $h_t=\\sigma(W_{hx}x_t+W_{hh}h_{t-1})$, then $y_t=W_{yh}h_t$. CTC allows unknown timing but assumes monotonic alignment. Compare the [encoder](B.h) with the [decoder](B.d). Sutskever’s ABC → WXYZ cartoon has unequal lengths. In our longer example, “the frog” becomes “a la rana”. Gold prefixes make us score all target slots. Greedy can stop earlier or later.')
stop('One state crosses over','Slides 7–8 · Sutskever §2 · HW10 T/F 1','Two LSTMs | fixed vector v | recurrent language model','B.h B.v B.d',
'Read every source word with one LSTM. Pass its [last state](B.v) to a second LSTM with different weights. That [decoder](B.d) is a language model conditioned on the whole input.',
'True. The original seq2seq translator uses separate encoder and decoder LSTMs.',
'The paper calls the fixed representation v. Our handoff copies both exposed state and cell memory. Slide 7 illustrates characters. The WMT experiment and these tracks use words. Separate weights add capacity at little extra work per step and suit multiple language pairs.')
chapter('What translation must learn')
stop('Who moves the verb?','Slides 8–9 · SLP3 §13.1.1 · Historical Notes','SMT vs NMT | typology | SVO | SOV | VSO | Vauquois triangle','source/target',
'Statistical MT built in alignments, reordering and a fluency score. Neural MT learns these jobs together. Compare [the source](source) with [the reference](target). Even two usually SVO languages can disagree about adjective order.',
'Word order differences demand reordering. They do not rule out statistical translation.',
'English, German, French and Mandarin tend toward SVO. Hindi and Japanese favor SOV, Irish and Arabic VSO. VO often goes with prepositions, OV with postpositions. In Japanese “friend ni” precedes “letter” and “wrote”. German can put an adverb first and the verb second. Mandarin goals can precede the verb. The UN example reorders dates and nested phrases and adds English articles and plural marking.\n\nTypology studies systematic differences and universals. Some patterns hold everywhere, others are statistical tendencies. The Vauquois triangle rises from direct dictionary programs through transfer between parses to an interlingua for shared meaning. Deeper analysis needs less pair-specific transfer. A fixed neural context resembles that top, while attention restores direct access.')
stop('What must be inferred?','Slide 9 · SLP3 §§13.1.2–3','Lexical gap | specialization | pro-drop | referential density | framing','source/target/pwin',
'Compare the [red cat and witch](target). Spanish needs gender agreement. A missing subject can demand still more work. Translating pro-drop Spanish into English may require recovering who acted.',
'Specialization chooses among senses. A lexical gap lacks an exact short equivalent.',
'Bass becomes lubina or bajo. German distinguishes Wand and Mauer, Mandarin older and younger brother. French leg can be étape, patte, jambe or pied. “Filial piety” only approximates xiào or oyakōkō. In English “floated out”, a satellite marks path. Spanish salió flotando puts path on the verb.\n\nIn the boss example English adds “he”. Sparse or cold Japanese and Chinese drop pronouns more often than Spanish. Dense or hot languages give more explicit clues.')
stop('Who supplies the pairs?','SLP3 §13.2.2 · Fig. 13.4','Bitext | sentence alignment | cosine | dynamic programming | filtering','corpus/pairs',
'Parallel documents may split a sentence or drop it. In the [prince example](pairs), read English across and French down. Two English sentences match French sentence two. Five has no partner.',
'Score candidate spans first. Dynamic programming then finds a low-cost alignment.',
'The figure gives the links. Our [training corpus](corpus) already has aligned pairs. The model treats each sentence pair as independent and ignores document context. Europarl, UN, OpenSubtitles and ParaCrawl are sources of bitext. Use multilingual embeddings for cosine similarity. Eq. 13.10 scales cosine distance by both span lengths and normalizes against random sentences. Like edit distance, allow gaps. Remove weak matches, extreme lengths, mismatched URLs and suspicious copies.')
stop('Build up or prune?','SLP3 §13.2.1 · Sutskever §3.1','WordPiece | BPE | unigram | SentencePiece | UNK','source/e',
'Our [word lookup](e) uses a fixed lexicon. Sutskever replaced unseen words with UNK. Shared subwords instead help copy names and work across different spacing conventions. BPE merges frequent pairs. WordPiece seeks a likelihood gain.',
'Unigram starts with many pieces and prunes. Both merge methods grow a vocabulary.',
'WordPiece starts with characters, trains an n-gram model and adds the best concatenation until the target vocabulary size. Boundary markers preserve word starts. Jet can split J + et. Unigram estimates probabilities with EM over segmentations and removes low-contribution pieces. It often preserves meaningful suffixes like corrupt + ed where BPE gives cor + rupted. SentencePiece is a library whose default is unigram. BERT uses WordPiece, ALBERT and T5 use unigram.')
stop('Translate backwards to train','SLP3 §§13.5.1–2','Backtranslation | data augmentation | multilingual | language tokens','target/back/source',
'Suppose real Spanish is plentiful. Train a reverse model on the bitext. Feed it [real Spanish](target) to make [synthetic English](back). Add these pairs to train English → Spanish. Try an early checkpoint to see the noise.',
'Backtranslation synthesizes the source. Source reversal just flips word order.',
'The book uses Navajo → English, building English → Navajo first. It cites about two thirds of the gain of extra real bitext in one study. Choose greedy, beam or samples. Upsample the real pairs so synthetic data cannot swamp them. Our reverse model demonstrates synthesis only, using known targets.\n\nA multilingual model gets source language token ℓs in the encoder and target token ℓt in the decoder. Related Spanish may help Galician. Even a common language can lack data in one domain.')
stop('Who decides what counts?','SLP3 opening · §§13.5.3, 13.7','Participatory design | localization | WinoMT | bias | confidence','corpus/target/pwin',
'The [gold translation](target) is a human choice. A gender-neutral Hungarian pronoun led systems to output “she” for nurse and “he” for CEO. Prates found amplification beyond employment patterns. WinoMT found more errors on counter-stereotypical roles.',
'Involve speakers in collection and evaluation. High token probability cannot certify a safe translation.',
'The local model has no Hungarian data. In many audited web corpora under half of examples passed quality checks. Boilerplate and English-centric collection leave gaps. Nekoto’s African language projects involved native speakers as creators, curators, engineers and judges. Minimal post-edits simplify rater training and avoid penalizing valid variation. Confidence and abstention matter when errors can harm.\n\nInformation access narrows the digital divide. Other uses include human post-editing in computer-aided localization, incremental interpretation and OCR for signs. Literary translation asks for additional creative judgment.')
chapter('Learning across time')
stop('Shorten the first link','Slide 10 · Sutskever §§2, 3.3 · HW10 T/F 2','Reversal | minimal time lag | optimization | gradient','order/lag0 lag1',
'Compare the distances to α, β and γ. Read c b a instead of a b c, and a ends up next to α. Other links get longer. Switch the [fixed model](order) between matched training and test orders.',
'Reverse only the source in training and testing. The minimum lag falls while the mean stays fixed.',
'Without the separator, the lags are 3, 3, 3 versus 1, 3, 5. A separator shifts both equally. Short links may make gradient communication easier. That explanation is a hypothesis. Sutskever could not train the ordinary plain RNN and only conjectured reversal would rescue it.')
stop('Did reversal work?','Sutskever §§3.3, 3.7, 5 · Fig. 3','Perplexity | BLEU | long sentences | rare words','ppl bleu/base/rev',
'Yes. The pale bars show ordinary order. The darker bars show reversed sources. [Perplexity](ppl) fell and [BLEU](bleu) rose. Reversal helped even on long sentences. Below, each bar is the mean training loss at one checkpoint on our tiny grammar.',
'The paper reports a marked improvement. It never claims reversing only at test time works.',
'Section 3.3 gives the paired comparison. Table 1 reports a separate beam-12 comparison with the same direction. Figure 3 shows little deterioration below 35 words and modest decline at the longest lengths. It also groups by word rarity. The Audi and aviation examples retain meaning despite UNK for names. Training loss on our grammar is a different measurement.')
stop('Three changes to remember','Sutskever §§2, 3.4–5 · HW10 Problem 1','Deep vs shallow | four layers | separate weights | gradient clipping','order/B.enc.weight_hh_l0 B.dec.weight_hh_l0/B.pwin',
'Find the [encoder weights](B.enc.weight_hh_l0) and [decoder weights](B.dec.weight_hh_l0). The authors separated them, stacked four layers because deeper worked better, and reversed the input words. The target stayed in its natural order.',
'Separate LSTMs, four layers, reversed source. These are the paper’s three changes.',
'Each extra layer lowered perplexity in their experiment. This display uses one layer per side to expose the gates. The paper used SGD, clipped exploding gradients by rescaling their norm without changing direction, batched similar lengths to reduce padding, and split layers and the large softmax across devices.')
stop('What survives a step?','Slides 10–11 · Sutskever §2 · local LSTM','Long dependency | hidden state | forget gate | input gate | output gate | memory','f c',
'“I bought a red backpack because my favorite color is…” One local guess needs distant evidence. In this encoder [forget](f) controls what survives, [input](i) controls writing, and an output gate exposes part of [memory](c) as h.',
'Gating helps preserve context across many steps. Fixed memory still has limits.',
'The slides name LSTMs. Inspect this implementation through $c_t=f_t\\odot c_{t-1}+i_t\\odot g_t$ and $h_t=o_t\\odot\\tanh(c_t)$. The candidate g uses tanh. Gates use sigmoid. Forcing f to zero deletes direct cell carry but the hidden state still affects new writes. Syntax, meaning, reference and discourse can all matter.')
stop('Same words, different roles','Slides 11–13 · Sutskever §3.8 Fig. 2','PCA | word order | active vs passive | bag of words','order/B.h B.v/B.pwin',
'Swap the animal and the witch. A bag of words stays identical. Watch the [final state](B.v). In the paper, John respecting Mary clustered apart from Mary respecting John, while active and passive paraphrases stayed close.',
'Translation encouraged meaning-sensitive representations. A PCA picture is qualitative evidence.',
'The garden and card examples grouped by giver despite fronting or passive voice. Our local vectors illustrate order sensitivity only. As with Le chat dort → The cat sleeps, a decoder can use a different vocabulary. The same variable-length architecture maps questions to answers and documents to summaries.')
chapter('Training and decoding')
stop('Who feeds the decoder?','Slide 14 · SLP3 §13.3 · HW10 T/F 3','Teacher forcing | gold history | inference | autoregression','target/pwin/previous/loss',
'Try “Early mistake”. The decoder guesses EOS before verde. During training the [next input](previous) still comes from the [gold row](target). Switch to greedy and that early stop ends the translation.',
'False. Teacher forcing supplies the correct previous token. Inference uses the model’s own choices.',
'The loss row always evaluates gold history. For observed word w, $L=-\\log \\hat y[w]$, even when another word wins. Sutskever maximized mean conditional log probability over pairs. The toy minimizes token cross-entropy. A wrong inference choice can change the entire future.')
stop('A tempting first word','SLP3 §13.4 Fig. 13.7','Greedy | argmax | exhaustive | Viterbi','tree/fork/best',
'Yes starts stronger than ok. But yes yes scores only 0.20 while ok ok reaches 0.28. Change beam width. Which [first choice](tree) has to survive for the [winner](best) to be found?',
'Greedy takes the local best. It can miss the best complete sequence.',
'The goal is to maximize the probability of a complete translation given the source. The book gives 0.5 × 0.4 versus 0.4 × 0.7, then certain EOS. Immediate EOS has 0.1. Exhaustive search grows as $|V|^T$. Unlike a limited-state tagger, prefixes ending in the same word can have different futures. Simple Viterbi merging would lose that information.')
stop('Keep two paths alive','SLP3 Figs. 13.8–10 · Sutskever §3.2','Beam search | frontier | log score | length normalization','parents branches',
'Each [retained prefix](parents) proposes every possible [next word](branches). Multiply along each path and keep the best k globally. Both survivors can share one parent. A retained EOS moves to the completed list.',
'Width one is greedy. A wider beam is still approximate.',
'The local view expands one frontier. At each depth the active paths have equal length. The book keeps “arrived” and “the”, then “the green” and “the witch”. Add log probabilities including EOS. Nearer zero wins. At most k times vocabulary size children compete. Evict the worst as needed. Reduce live slots for completed paths until none remain. Divide final log scores by length to counter short-output bias. Sutskever writes B for k. Sampling by temperature or nucleus offers alternatives.')
stop('Decode or rerank?','Sutskever §§3.1–6 · Tables 1–2','WMT14 | rescoring | ensemble | baseline | oracle','paper/B.pwin',
'The [direct ensemble](paper) generated its own French and beat the phrase baseline despite UNK. Rescoring that baseline’s list did better still. Neither beat the leading comparison.',
'Reranking can only select a translation already in the list.',
'The experiment used English → French parallel data. Five reversed networks differed in initialization and batch order. Beam two got most of the gain and was cheaper than one width-twelve search. Rescoring averaged each baseline score with the neural log score on its top thousand. The oracle shows remaining room. The bars are reported cased BLEU. The lower Spanish row is a local direct decoder.')
stop('Choose by agreement','SLP3 §13.4.1 Eq. 13.17','Minimum Bayes risk | MBR | utility | consensus','utility mbr',
'Suppose you care about expected errors instead of exact string probability. Use other plausible translations as stand-ins for unknown references. The [column](utility) with the largest [total similarity](mbr) wins.',
'Minimum Bayes risk can prefer a consensus translation over the most probable string.',
'The reading approximates expected utility with a sum over samples, using chrF, BLEU or BERTScore. Here three constructed variants of the Spanish target illustrate the sum, including self-matches. Switch β to change chrF. MBR can outperform beam or sampling and also applies to speech, summarization, dialogue and captions.')
chapter('Does it mean the same thing?')
stop('Fluent and still wrong','Slide 15 · SLP3 §13.6.1','Adequacy | fluency | fidelity | post-editing','target/pwin/loss',
'The lecture’s fake Wikipedia and algebraic geometry imitate their genres. A sentence can sound right yet switch the actor. Compare [meaning](target) with the [guesses](pwin) at an early checkpoint.',
'Adequacy measures preserved meaning. Fluency measures natural target language.',
'Bilingual raters can use the source and monolingual raters a trusted reference. Train judges to separate the criteria. Use scales, pair rankings or minimal post-edits. Ambiguity, knowledge and scale use cause disagreement. Remove outliers or normalize raters. Humans are the standard, automated proxies are faster.')
stop('One bad join','SLP3 §13.6.2 · Ex. 13.1','chrF | precision | recall | F-score | character overlap','grams0/grams1/metric',
'Compare “witness of the past,” and “past witness” to “witness for the past,”. Ignore spaces and keep the comma. In the shorter version the new [bigram](grams1) tw fails. The missing text costs recall.',
'Average precision and recall over orders separately. Then combine them. β = 2 favors recall.',
'Count clipped matches. Precision divides by proposed grams and recall by reference grams. Here k = 2. The first hypothesis matches 17 unigrams and 13 bigrams, the second 11 and 9.\n$$\\mathrm{chrF}_\\beta=\\frac{(1+\\beta^2)PR}{\\beta^2P+R}.$$\nThe reference has 18 characters and 17 bigrams. This metric correlates well with human judgments in many languages.')
stop('When overlap misleads','SLP3 §§13.6.2–3 · Fig. 13.11','BLEU | SacreBLEU | paired bootstrap | BERTScore | COMET | BLEURT | METEOR','grams1/metric/paper',
'Nearly all internal pairs in “past witness” survive the move. Local [overlap](metric) can miss reordering and discourse errors or penalize good synonyms. BLEU pools clipped word precisions with a brevity penalty. BERTScore instead matches contextual tokens.',
'BERTScore uses best cosine matches. COMET and BLEURT learn from human scores.',
'BLEU uses the geometric mean through four-grams. Morphology and tokenization matter. Standardize with SacreBLEU. Prefer overlap for changes within one system. Paired bootstrap resamples the same test indices with replacement for both systems and counts wins. Trim 2.5% per tail for a 95% interval on one score. Randomization is another test.\n\nMETEOR allows synonyms. Think cold versus freezing. Average best cosine per reference token for BERTScore recall, per candidate for precision, then combine as F1. IDF weighting is optional. A supervised metric can fit a linear rating head on pretrained representations.')
chapter('Opening the bottleneck')
stop('Can a state remember this?','Slides 17–18 · Sutskever §3.7','Fixed-size bottleneck | finite capacity | pigeonhole principle','bits/slots',
'The [password](bits) has 32 hexadecimal digits, four bits each. Store only a [64-bit prefix](slots) and every possible suffix gives the same memory. Even a cleverer encoding must collide somewhere.',
'No 64-bit state can distinguish every 128-bit password.',
'This is a worst-case counting argument, not a claim that one particular string can never be memorized. Natural sentences have structure. The reversed LSTM’s strong long-sentence performance is consistent with this bound.')
stop('Keep every position','Slides 19–20 · Sutskever §4','Variable-size state | memory | soft alignment','h/v mem/ctx',
'The [last state](v) always has the same width. Why discard the other [encoder states](h)? Let each target step fetch its own [context](ctx). Change the sentence length and compare their shapes.',
'Attention keeps a collection whose size grows with the source.',
'Graves used differentiable attention and Bahdanau applied it to translation. Cho’s model struggled with long inputs. Translating smaller pieces was another proposed remedy. Switch off context in the next step to cut the extra route without retraining. The fixed model above was trained separately.')
stop('Where does “bruja” look?','Slides 20–24 · Bahdanau et al.','Attention | heatmap | reordering | soft alignment | relevance','ray/pwin',
'Pick bruja, then verde. The [English row](ray) shows each source’s share for that [prediction](pwin). Follow the thick path. In the trained example even la looks mostly at witch. A source state can carry information about earlier words.',
'Each decoder step can read a different mixture of source states.',
'Slide 23 shows European Economic Area reordering in French. Crossing links need no hard word alignment. The paper diagram uses a bidirectional encoder and an alignment network. This toy uses a forward LSTM and projected dot products. Its links are learned, not labels.')
stop('One column at a time','Slides 21–25','Normalize | weighted sum | context vector | speech recognition','score a/ray',
'Compare the decoder state with every source state. Turn [scores](score) into [shares](a) that sum to one down each column. Weight the source vectors, add, then use that context to predict. Audio frames can play the same source role.',
'Soft alignment works across different kinds of sequences, including sound to text.',
'The strip names the selected column’s keys. Hover to see even tiny shares. Multiple keys can contribute to one prediction, and one key can contribute several times. Audio on slide 25 is an application, not an audio model running here.')
stop('Ask, match, retrieve','Slides 26–27','Query | key | value | dot product | routing','query k h',
'The [query](query) says what the decoder wants. A [key](k) controls the match. A [value](h) supplies the information. Select another output below. The query changes while the bank of source keys and values stays put.',
'Queries and keys decide the weights. Values are what get averaged.',
'The left strip pulls one column from the decoder query bank. Here Q and K are learned affine projections of decoder and encoder states, and the value is the encoder state itself. The transformer next projects all three. Switch the extra context route off to see its effect on predictions.')
chapter('From routing to a transformer')
stop('Turn the lookup inward','Slides 28–31 · SLP3 Fig. 13.6','Self-attention | affine values | Ω | sa | D × N','sN sV sM',
'Now the [input sequence](sN) supplies both questions and answers. Make a [value](sV) at every position. Each [output](sM) is a different weighted sum of those same values. Negative features can pass through.',
'N vectors of width D go in and N come out. There is no ReLU on values.',
'In slide notation $v_n=\\beta_v+\\Omega_v x_n$ and\n$$\\mathrm{sa}[x_n]=\\sum_m a[x_n,x_m]v_m.$$\nHere x is the normalized block input. The slides illustrate three routes. Our real N varies with your example. This transformer is trained with gold histories independently of the recurrent translators.')
stop('Why do the weights move?','Slides 32–33 · SLP3 Eqs. 13.11–12','Similarity | dot product | softmax | scaling | columns','sQ sK/sS sA',
'Change one word. Learned [queries](sQ) and [keys](sK) give new dot products. Compare the [scores](sS) with the [weights](sA). Try the lecture’s raw dot product and the book’s scaled version.',
'Normalize over keys for each query. Attention weights depend on the inputs.',
'$q_n=\\beta_q+\\Omega_q x_n$, likewise for keys. Slide 33 uses $a[x_n,x_m]=\\mathrm{softmax}_m(k_m^Tq_n)$. SLP3 puts tokens in rows and writes $QK^T/\\sqrt{d_k}$ before row softmax. Our grids transpose this to lecture columns. Scaling moderates large scores. Disabling it changes all three attention operations without refitting.')
stop('Which way can it look?','SLP3 §13.3 Figs. 13.5–6','Encoder | causal mask | training leak | target prefix','sA tA/teacher',
'The [encoder](sA) sees the whole source. The [decoder](tA) can see only its prefix. Toggle the mask. With future access it could read the very answer we want it to predict from the [shifted row](teacher).',
'Mask future target keys. Leave the source open.',
'Mask future scores to negative infinity before softmax. A zero score would still get mass. Preserve the diagonal because the target is shifted. The transformer always scores gold prefixes here. The prefix switch below affects the recurrent models.')
stop('Two sequences, one lookup','SLP3 §13.3 Eqs. 13.11–12','Cross-attention | encoder-decoder attention | source attention','xQ xK xV/xA',
'The [decoder asks](xQ). Final encoder states supply [keys](xK) and [values](xV). This [extra lookup](xA) sits after causal self-attention and before the decoder feedforward layer.',
'Self-attention reads its own sequence. Cross-attention reads a different one.',
'With m target queries and n source keys, the book’s m × n score matrix becomes n rows by m columns here. $Q=H_{dec}W^Q$, $K=H_{enc}W^K$, $V=H_{enc}W^V$. Our one-head implementation uses the normalized decoder branch input. The book shows multi-head stacks.')
stop('What reaches the vocabulary?','SLP3 §13.3 Fig. 13.6','Residual | layer normalization | feedforward | unembedding | language modeling head','xR tW tH/tPwin',
'The decoder carries its old features forward and adds each update. A [feedforward network](tW) edits one position at a time. The [final vector](tH) scores the vocabulary. Compare these [guesses](tPwin) with the LSTM below.',
'Attention mixes positions. A shared feedforward layer operates within each position.',
'Both blocks normalize each branch input, project attention, add a residual, then normalize, expand, apply ReLU, contract and add again. The decoder has the extra cross branch. The unembedding and softmax turn features into next-word probabilities. One block per side here exposes the whole route.')
export const questions:Question[]=[]
function q(n:number,source:string,prompt:string,answer:string,truth?:boolean){
  const his=source.startsWith('HW10')
  questions.push({step:steps[n-1].title,source:(his?'Instructor · ':'Practice · ')+source,prompt,truth,answer,attribution:his?'Worked answer, not the official key':undefined})
}
q(5,'HW10 T/F 1','The sequence-to-sequence approach uses one LSTM to encode the input sequence into a fixed-dimensional vector and a second LSTM to decode the target sequence from that vector.','The first LSTM’s final representation initializes the second, a conditional language model.',true)
q(13,'HW10 T/F 2','When testing the sequence-to-sequence approach, reversing the order of the words in the source sentences markedly improved the performance.','Test BLEU rose and perplexity fell. They reversed the source in both training and testing, leaving the target alone.',true)
q(17,'HW10 T/F 3','Under teacher forcing, at each decoder step the model is fed its own predicted word from the previous step rather than the correct word.','The gold previous token is supplied even after a bad prediction. Feeding back a guess describes inference.',false)
q(14,'HW10 Problem 1','Describe three ways that the sequence-to-sequence approach varies from the basic single-LSTM description.','Use separate encoder and decoder LSTMs. Stack four layers instead of one. Reverse the source word order and leave the target order unchanged.')
q(12,'Sutskever §3.3','Reversal helped by reducing the average separation between corresponding words.','The minimum shrinks. Some links get longer and the average stays unchanged in the paper’s example.',false)
q(12,'Sutskever §5','The authors verified experimentally that reversing the source made a plain RNN easy to train.','They suggested this might work but left it unverified.',false)
q(13,'Sutskever §3.7','The reversed system’s advantage disappeared on all long sentences.','The authors were surprised at its strong long-sentence performance. Only the longest group deteriorated modestly.',false)
q(20,'Sutskever §3.6','The direct ensemble beat both the phrase baseline and the leading comparison.','It beat the baseline and trailed the leading system. Rescoring got closer.',false)
q(20,'Sutskever §3.2','How does rescoring differ from direct decoding?','Direct decoding searches for a translation under the neural model. Rescoring combines the baseline and neural scores for each existing candidate and can only choose within that list.')
q(16,'Sutskever Fig. 2','What did the PCA plots suggest about the learned representation?','Swapping participants changed the representation. Changing voice while preserving meaning had relatively little effect.')
q(14,'Sutskever §3.4','An LSTM that reduces vanishing gradients can still require clipping for exploding gradients.','The paper rescaled large gradient norms while preserving direction.',true)
q(3,'Sutskever Eq. 1','Why include EOS when computing translation probability?','EOS assigns probability to stopping at that length. Otherwise a prefix score does not say that the sequence is complete.')
q(4,'Sutskever §2','Why is one aligned recurrent output per input awkward for translation?','Translations can differ in length and reorder words. A separate decoder chooses its own length and timing.')
q(7,'SLP3 §13.1','A pro-drop source makes English translation easier because it contains fewer words.','The translator must often infer a missing referent and insert an appropriate pronoun.',false)
q(6,'SLP3 §13.1.1','Two SVO languages necessarily put adjectives on the same side of a noun.','Compare green witch and bruja verde.',false)
q(8,'SLP3 §13.2.2','How can translated documents yield training pairs when sentence boundaries differ?','Score spans with multilingual embedding similarity. Use dynamic programming to find a good alignment including splits and gaps, then filter noise.')
q(9,'SLP3 §13.2.1','Unigram tokenization starts from single characters and grows by choosing the most frequent merge.','That describes BPE. Unigram starts large and removes low-contribution pieces.',false)
q(10,'SLP3 §13.5','For Navajo to English backtranslation, which side is synthetic?','Train English to Navajo using the available pairs, then translate real English into synthetic Navajo. Add these pairs to train Navajo to English.')
q(10,'SLP3 §13.5.2','How does a multilingual translator know which language to produce?','Use a source-language indicator in the encoder and a target-language indicator in the decoder. Sharing can help lower-resource relatives.')
q(11,'SLP3 §13.7','Employment statistics fully explained the gender patterns Prates observed.','The systems amplified those patterns. WinoMT also found difficulty with counter-stereotypical roles.',false)
q(18,'SLP3 Fig. 13.7','Why might greedy decoding fail even when the first choice is clearly more likely?','A weaker start may have a much stronger continuation. The product for ok ok exceeds that for yes yes.')
q(19,'SLP3 §13.4','A width-two beam must retain one child per parent.','Pruning ranks complete prefixes globally. Both children may come from one parent.',false)
q(19,'SLP3 Eq. 13.16','Why normalize completed log scores by length?','Extra factors at most one tend to hurt longer outputs. Average log probability reduces the resulting short-output preference.')
q(21,'SLP3 §13.4.1','MBR must return the highest probability sequence.','It seeks low expected error, approximated here by high similarity to candidate references.',false)
q(22,'SLP3 §13.6.1','Can a translation be fluent but inadequate?','Yes. A natural sentence can reverse who did what to whom, losing source meaning.')
q(23,'SLP3 §13.6.2','In chrF, recall divides matched counts by candidate counts.','Candidate counts give precision. Recall uses reference counts.',false)
q(24,'SLP3 §13.6.2','A paired bootstrap uses the same resampled test cases for both systems.','Pairing keeps differences in test composition from confounding the comparison.',true)
q(24,'SLP3 §13.6.3','Does BERTScore need a training set of human ratings?','No. It greedily matches contextual tokens by cosine in each direction. COMET and BLEURT can learn to predict human ratings.')
q(25,'Slide 18','Why can a finite state fail even if the model performs well on long natural sentences?','More possible passwords than states force collisions. Natural sentences have structure and need not test every possibility.')
q(27,'Slides 20–24','Every large attention weight identifies a literal translation of one source word.','Source states also encode context. Attention is a soft learned lookup.',false)
q(29,'Slide 26','Which quantities can be reused while translating a fixed source?','The source keys and values stay fixed. Each target step supplies its own query.')
q(30,'Slide 28','Self-attention must rectify its values before averaging them.','Value projections are affine here. Negative features can pass through.',false)
q(32,'SLP3 §13.3','A transformer decoder’s causal mask also hides future words of the source.','The encoder and cross-attention expose the full source. The restriction is on target self-attention.',false)
q(33,'SLP3 §13.3','Where do query, key and value come from in cross-attention?','The decoder supplies the query. Final encoder outputs supply keys and values through separate projections.')
