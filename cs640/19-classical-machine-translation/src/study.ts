import type {Chapter,Step,XYZ} from '../../../engine/types.ts'
export const chapters:Chapter[]=[]
const front:XYZ=[.09,.17,1],side:XYZ=[-.17,.23,1]
const book='SLP3 §12.',k='K&C ',intro=k+'Intro ',two=k+'D2 ',three=k+'D3 ',five=k+'D5 '
const chapter=(title:string)=>chapters.push({title,steps:[]})
function lesson(title:string,source:string,terms:string,ids:string,body:string,takeaway:string,deeper:string,direction:XYZ=front,padding=1.31){
  const keys=ids.split(' ').filter(Boolean)
  const step:Step={title,body,takeaway,deeper,terms:terms.split(' | '),source,seconds:36,
    view:{ids:keys,direction,padding},sweep:keys}
  chapters.at(-1)!.steps.push(step)
  return step
}
chapter('What survives translation?')
const start=lesson('Where did “he” come from?','Slides 1–5 · SLP3 opening','Adequacy | fluency | purpose | CAT | localization | digital divide','',
'Follow the [Japanese words](letter) into [English](letterE). The translator has to supply a subject. A sentence can sound perfect and still put the wrong person in the story.\n\nThe French controls below run a small translator. Try a different sentence, then follow its [word links](post) to the [winning path](out).',
'Preserve meaning, sound natural and respect context and purpose.',
'“Out of sight, out of mind” becoming “Invisible lunatic” and the spirit becoming vodka are cautionary anecdotes on slide 4. A round trip also introduces a second translator.\n\nSLP3 distinguishes information access across the digital divide, human post-editing of drafts in computer-aided translation (CAT) for localization, incremental interpreting and camera OCR followed by MT. Literary work remains difficult. K&C means Koehn and Callison-Burch. Hover to trace inputs in yellow, click to pin, Escape to return.',[.28,.32,1],1.13)
start.sweep='bitext lex fr post opts b0 b1 b2 b3 b4 b5 out matches bleu'.split(' ')
lesson('The verb goes last','Slide 5 · '+book+'1.1 · Practice 4 T/F 4','Typology | SVO SOV VSO | WALS | prepositions | postpositions','letter letterE',
'Start at [kaita](letter) and trace it back to “wrote”. Japanese and Hindi tend toward subject–object–verb. English, German, French and Mandarin are SVO in the chapter’s basic clauses. Irish and Arabic illustrate VSO.\n\nEven “to a friend” reverses. Japanese puts ni after tomodachi.',
'Word order differences require reordering. Statistical translation can learn across groups.',
'Typology studies systematic differences. WALS catalogs them. Universals may be absolute or statistical, from asking questions to shared communicative needs. VO often goes with prepositions and OV with postpositions. Russian order varies. Fig. 12.2 shows German verb-second and Mandarin preverbal goals. Spanish and Hebrew often put the adjective after a noun, unlike English and Mandarin. In the UN example the date and conference phrase move, English adds articles, capitals and a relative clause, and Chinese “various” signals plurality.')
lesson('Four legs, four choices','Slides 5–6 · '+book+'1.2 · Practice 4 T/F 5','Lexical gap | specialization | word sense disambiguation | xiào','sense senseE',
'A [leg](sense) of a journey becomes étape. A chair gets pied, an animal patte and a person jambe. Context selects a sense.\n\nNow try Mandarin xiào. “Filial piety” gets close, but English lacks a compact exact equivalent. That is a lexical gap.',
'Distinguish choosing among existing senses from needing a longer explanation.',
'Japanese oyakōkō is another gap. Specialization can force an English speaker to distinguish bass the fish (lubina) from the instrument (bajo), inside Wand from outside Mauer, or older gege from younger didi. “Dog” varies idiosyncratically. “Bank” needs context. Choosing tu or vous for “you” also calls for pragmatic knowledge.',side)
lesson('Which word carries motion?',book+'1.2 · Slide 5','Talmy | verb-framed | satellite-framed | semantic roles | gustar','motion motionE',
'Follow [out](motion). Spanish puts the direction in [salió](motionE), “exited”. Flotando adds the manner. In English the verb floated gives manner and the particle out gives direction.',
'Verb-framed languages put path on the verb. Satellite-framed ones put it elsewhere.',
'Talmy groups Spanish with other Romance languages, Japanese and Tamil, and English with Chinese and Russian. Roles can move too. In “Me gusta el libro”, the book is the grammatical subject, roughly “The book pleases me”. English “I like the book” switches subjects.')
lesson('How much fits in a word?',book+'1.3 · '+five+'3','Morphology | isolating | polysynthetic | fusion | agglutinative','form formE',
'German Autos packs [a lemma and plural information](form) into one word. Count two different things. How many meaningful parts fit into a word? How cleanly can you separate them?\n\nRussian -om in stolom bundles case, number and declension together.',
'Isolating to polysynthetic measures packing. Agglutinative to fusional measures separability.',
'Vietnamese and Cantonese tend toward one morpheme per word. Siberian Yupik can fit a sentence into one. Turkish often has clean affix boundaries. French may require adjective gender and English noun number even when the source leaves them open. The lower alternatives are the reading’s possible surface forms.',side)
lesson('The missing subject',book+'1.4 · Practice 4 T/F 6','Pro-drop | zero pronoun | referential density | hot and cold languages','letter letterE',
'Which [Japanese word](letter) gives you [He](letterE)? None. English often needs a pronoun where Japanese, Chinese or Spanish can omit one. Finding the omission and recovering its referent takes extra work.',
'Fewer source words can mean more inference. Pro-drop varies in degree.',
'The Spanish boss finds a book, then “Mostró…” leaves the subject implicit. English restores “He showed…”. Japanese and Chinese tend to omit more than Spanish. Bickel calls sparse, inference-heavy languages cold and more explicit, referentially dense languages hot.',side)
lesson('When a guess adds a bias',book+'7 · Fig. 12.12','Gender bias | WinoMT | Prates | confidence | abstention','jobs gender',
'The [job cues](jobs) all accompany the same neutral Hungarian pronoun, ő. Inspect the [reported choices](gender) for nurse and CEO. Prates and colleagues found that translations amplified stereotypes beyond employment patterns. WinoMT found worse performance for counter-stereotypical roles.',
'Fluency can conceal an unsupported inference. High stakes call for confidence estimates and abstention.',
'The doctor asked the nurse to help her. Which person does “her” refer to? A model can lean on occupation instead of evidence. Spanish pro-drop creates another opening for bias. The planner is a wedding planner. The lower row records reported outputs, not predictions of our French model.',front,1.18)
chapter('How far to analyze')
lesson('Climb the Vauquois triangle','Slides 7–8 · SLP3 Fig. 12.13','Analysis | transfer | generation | Vauquois triangle','direct transfer meaning gen',
'For “the red houses”, [look up forms](direct), move the adjective in a [structure](transfer), or identify [what is red](meaning). Each step up asks the analyzer to understand more before generating French.',
'Deeper analysis reduces language-pair transfer work but can be harder than translating.',
'Analysis identifies words, morphology, syntax and possibly meaning. Transfer changes representation. Generation realizes the right order and forms. Follow the short crossing at the base for direct translation. Higher routes use grammar or shared concepts. These are explicit rules for this one noun phrase.',side)
lesson('A dictionary needs help','Slides 10–11 · SLP3 Historical Notes','Direct translation | local agreement | ambiguity | idioms','direct gen',
'[Lookup](direct) gives les rouges maisons. A local adjective swap gives [les maisons rouges](gen). Agreement also needs plural feminine forms.\n\nNow try “The chicken is ready to eat.” Is it hungry, or is dinner ready? Nearby words alone may never tell you.',
'Direct rules are directional. Local fixes miss distant attachment, world knowledge and idioms.',
'Direct entries can themselves be little programs. Reversing an English-to-French dictionary does not reverse its decisions. Controlled language restricts inputs and example-based translation reuses examples, two other approaches listed by K&C Intro p. 3.')
lesson('Move a constituent','Slide 12 · K&C Lopez pp. 87–92','Syntactic transfer | dependencies | parsing | Korean SOV','transfer direct gen',
'Parse the source to find the modifier and its noun. [Transfer](transfer) moves the adjective as a unit. Generate the [target forms](gen) after the move. The same idea can move a Korean object before its verb into English object-after-verb order.',
'Transfer transforms a source parse into a target structure using pair-specific rules.',
'In 오늘 불고기를 먹었어요 the verb follows bulgogi. English typically needs a subject too. Bojar & Lopez §2 contrast brackets in John (loves Mary) with word dependencies. Lift constituent heads so loves governs John and Mary. An unordered rooted dependency tree has no linear order and therefore no projectivity test.',[-.2,.1,1])
lesson('Add another language','Slides 13–15 · SLP3 Historical Notes','Interlingua | knowledge engineering | directed transfers | discharge','pairs shared',
'Move the language count. [Directed transfers](pairs) preserve pair-specific nuances. A [shared meaning](shared) needs one analyzer and one generator per language.\n\nBut should “discharge” mean release from service, fluid, a legal obligation or electricity? Even its part of speech can change.',
'Count $N(N-1)$ directed transfers versus $N$ analyzers and $N$ generators.',
'No interlingual transfer rule connects a particular pair. Building dictionaries, morphology, grammars and semantics by hand is expensive. Fixes interact and a new domain adds senses. After early enthusiasm over Georgetown–IBM, limited dictionary storage and doubts about quality preceded the critical 1966 ALPAC report and US cuts. Météo weather forecasts and Systran persisted.')
chapter('Finding training examples')
lesson('What counts as a pair?','Slides 17–18 · '+book+'2.2 · '+intro+'20–21','Parallel corpus | bitext | domain | Och | Hansard | Europarl','bitext mono',
'Hover a [training pair](bitext). Now try an [English sentence](mono). Only the paired data shows cross-language correspondences. Many more English sentences can teach fluency.\n\nOch’s Arabic–English experiment improved BLEU as English language-model data grew.',
'More relevant observations help estimation. Parliamentary speech and subtitles teach different patterns.',
'Bitext includes Hansard, Europarl, UN records, OpenSubtitles and ParaCrawl. The lecture also mentions the Rosetta Stone, Bible, manuals and web translations. Hansard then the web helped statistical MT take off. K&C argue for fast, portable prototypes given sentence and word segmentation plus bitext. The two collections shown here are small constructed examples.',side)
lesson('One sentence becomes two',book+'2.2 · Fig. 12.4','Sentence alignment | Gale–Church | cosine similarity | dynamic programming | cleanup','doc docE',
'In Le Petit Prince, [F2](doc) matches [E2 and E3](docE). F5 disappears entirely. First score pairs of spans, then use dynamic programming to find a low-cost alignment through the documents.',
'Sentence alignment allows splits and omissions. It does not supply word links.',
'Older methods used length and word cues. Thompson–Koehn multiply one minus multilingual embedding cosine by both span lengths in sentences, then normalize with opposite-document random samples. Long spans are discouraged. Filter extreme lengths, differing URLs, copies and low similarity. The pictured links come from the book’s hypothetical alignment.')
lesson('Build or prune pieces?',book+'2.1 · Bostrom & Durrett','BPE | WordPiece | unigram | SentencePiece | subwords | tokenization','form formE',
'The [plural forms](formE) share pieces. Shared subwords learned on both languages help copy names and handle scripts without spaces. BPE merges frequent pairs. WordPiece favors likelihood gain. Unigram starts large and removes weak pieces.',
'BPE and WordPiece build up. Unigram prunes down and can keep more meaningful boundaries.',
'The chapter’s WordPiece starts with characters and unknown, refits an n-gram model and merges to vocabulary size V. The headline splits Jet and feud. Kudo’s unigram uses EM over segmentations. SentencePiece is a wrapper with unigram as default. Compare corrupt / ed with BPE cor / rupted, or suggestion / s with suggest / ions. Our word-level decoder keeps surface forms.')
lesson('Run the translator backward',book+'5.1 · Edunov et al.','Backtranslation | synthetic source | data augmentation | low resource','mono bitext',
'Suppose Navajo → English lacks data. Train English → Navajo on real [pairs](bitext), translate extra [English](mono) into synthetic Navajo and add the pairs. Retrain forward.\n\nEven a well-resourced language can lack data in one domain.',
'Backtranslation for training keeps the target natural and synthesizes the source.',
'Edunov and colleagues estimated about two thirds of the gain from equally much natural bitext in their setting. Reverse generation can use greedy, beam or sampling. Upsample authentic pairs to adjust the mix. This is an explanation of the recipe, not a claim our study bitext is synthetic.')
lesson('Who builds the bitext?',book+'5.2–3 · Nekoto et al.','Multilingual transfer | language tokens | participation | Kreutzer | Galician','doc docE bitext',
'Multilingual training shares examples across pairs. Spanish can help Galician. A source language tag goes into the encoder and a target tag guides the decoder.\n\nKreutzer’s audit found many corpora less than half usable. [Pairs](bitext) need review by speakers who know the language.',
'Sharing can help low-resource languages. Repeated boilerplate and wrong translations can hurt.',
'English-centric collections overlook other directions. Nekoto’s participatory African-language work involves speakers in selection, technology and evaluation with mentoring and infrastructure. Minimal post-edits help distinguish errors from legitimate variation and were easier to teach.',side)
chapter('Reverse the channel')
lesson('Fluent but irrelevant','Slides 19–20 · '+intro+'4–11 · Practice 4 T/F 1','Bayes | noisy channel | translation model | language model | probabilistic inference','bitext mono',
'“I like bungee jumping off high bridges” sounds fine in English. It hardly explains a French report on farming. Rank English candidates $e$ for a fixed French observation $f$.\n\n[Paired data](bitext) teaches $P(f\\mid e)$, adequacy. [English alone](mono) teaches $P(e)$, fluency.',
'The noisy channel maximizes $P(e\\mid f)$ by scoring in the reverse direction times a prior.',
'Bayes gives $P(e\\mid f)=P(f\\mid e)P(e)/P(f)$. Every contender faces the same observed sentence, so its denominator cannot change the ranking. Preprocessing precedes global search and postprocessing follows it. Speech recognition inspired the channel.',[.12,.09,1])
lesson('Break a tie','Slide 20 · '+intro+'5–10','Prior | argmax | conditional independence | length','bad good bayes',
'Switch off the English prior. Model 1 gives [the houses red](bad) and [the red houses](good) the same channel likelihood. Both contain the same words. Switch the prior back on to break the [tie](bayes).',
'$$\\hat e=\\arg\\max_e P(f\\mid e)P(e)$$',
'This comparison conditions on sentence lengths. Each French word gets the mean of its lexical probabilities over English positions including NULL. Multiply those means. A permutation of English positions leaves the result unchanged. The phrase decoder later uses a weighted score instead.')
lesson('One unseen trigram',intro+'6–10 · Practice 4 T/F 2','Trigram | backoff | interpolation | sparsity | PCFG','mono bad good',
'Inspect “red” after “the houses”. An unseen [trigram](bad) would zero the entire product. Mix shorter histories in so one missing triple needn’t rule it out. [The other order](good) gets stronger local support.',
'A trigram conditions on two previous tokens. Historically standard does not mean sufficient for state of the art.',
'Divide each n-gram count by its history count, using total tokens for unigrams. Multiply through end of sentence. Our normalized mix uses 80% trigram, 15% bigram and 5% unigram, falling back for absent histories. K&C illustrate a small floor instead. They also mention a probabilistic grammar. A trigram alone cannot see distant context.',side)
chapter('Learn hidden links')
lesson('Why counting fails','Slide 21 · '+intro+'11–13 · Practice 4 T/F 3, P1','Novel sentences | hidden alignment | count | maximum likelihood','fr post en',
'None of the six full [French probes](fr) occurs in our bitext. Whole-sentence counts cannot tell us how to translate them. Words recur. But even a paired [reference](en) leaves the [links](post) hidden.',
'Reuse small units across sentences and infer their alignments from repeated co-occurrence.',
'Sum over hidden alignments $P(f\\mid e)=\\sum_a P(f,a\\mid e)$. With observed links, relative counts would work. K&C give 13 oeuvré links per 100 worked occurrences. Their Haus table favors house over building, home, household and shell, but a snail changes the answer. Red and white in different contexts help distinguish rouge and blanche.')
lesson('Give each word one vote',two+'10–28 · Slide 22','IBM Model 1 | E step | posterior | responsibilities | NULL','fr post en',
'Set EM to zero. Every [French row](post) splits one vote equally among [English positions](en) including NULL. Advance a few rounds. Within a row, divide each lexical probability by their sum. The strongest parent now gets more credit.',
'The E step assigns fractional counts to possible parents. It keeps alternatives alive.',
'We learn $t(f\\mid e)$ for the channel. Day 2 writes $t(e\\mid f)$ for the other direction, which we also train. This grid applies the model to a held-out pair. Only training pairs contribute to updates. With $m$ French words and $n$ English words, conditioning on lengths,\n$$P(f\\mid e)=\\prod_{j=1}^m \\frac{\\sum_{i=0}^n t(f_j\\mid e_i)}{n+1}.$$\nIndependent choices turn $(n+1)^m$ products into a product of sums. The omitted length factor is ε in K&C.',[-.12,.16,1],1.25)
lesson('Count, then normalize',two+'13–30','M step | expected counts | expectation maximization | EM | la maison','counts next',
'Across training pairs, add each vote to a [count](counts). Divide by all French counts for that English word. The [updated dictionary](next) is ready for another E step. Only the probe’s word types are shown.',
'The M step normalizes across generated types. The E step normalized across possible parents.',
'Reset counts every round. Repeated occurrences count again. In K&C, la maison, la maison bleue and la fleur let the shared article explain “the”. Identical occurrence patterns may stay indistinguishable. Their two-word illustration omits NULL. Straight, both to la, both to maison and crossed have weights .56, .035, .08 and .005. Normalize by .68. The posterior for the straight alignment is about .824.',side)
lesson('What Model 1 misses','Slide 22 · '+two+'31–33 · SLP3 Historical Notes','Candide | position | fertility | distortion | deficiency | IBM 1–5','lex curve',
'Slide through EM. Each English row of [the dictionary](lex) concentrates on a few French types. The [training objective](curve) improves, but Model 1 ignores position. IBM 2 adds absolute position, 3 adds fertility, 4 models relative movement and 5 repairs wasted probability mass.',
'Fertility counts generated children. Distortion concerns where they land.',
'Brown’s Candide models build on earlier stages. Model 1 admits global maximization, not a unique dictionary guarantee. Better training likelihood need not improve held-out BLEU. From Model 3 the simple factorization breaks and training samples likely alignments. Model 4 can use nearby word classes. A dropped word has no children. In K&C “very small” can share klitzeklein, “just” can choose NULL. Slide notes also mention HMM alignment.',[.16,.24,1])
lesson('When one parent is too few',two+'32–38 · Slide 21','Bidirectional | GIZA++ | intersection | union | grow-diag-final | symmetrization','witch witchE',
'Trace [did not](witchE) to no and slap to [several words](witch). One directional function gives every generated word one parent. Run it both ways, start with shared links and grow from the union.',
'Several children may share one parent. Symmetrization allows many-to-many links.',
'The Spanish example uses the reading’s links. Did can disappear in the generation story while “did not” aligns as a group here. Our French table implements D2 slide 37 literally. Grow to an eight-neighbor union link if both endpoints are free, then sweep each direction with either endpoint free. GIZA++ is the reading’s aligner. Alternatives include symmetry during training and supervised or semi-supervised learning.',front,1.21)
lesson('Grow a missing link',two+'37 · live training pair','Hard alignment | NULL | union | intersection | symmetrize','grow growE',
'Compare both directions on [a pris](grow). When [made](growE) chooses, it gets one French parent at the default setting. Reverse the direction and two French words can point to made. Compare agreement alone with the grown set.',
'Intersection favors precision. Adding links can recover missing coverage.',
'These hard links come from the training pair at your selected EM round. Each word takes its highest posterior parent, with ties broken by position. NULL choices leave no visible thread. Our grow rule uses the handout’s two-free-endpoints test during growth and either endpoint free for the final sweep. At uniform initialization expect many ties.',side)
chapter('Build phrases')
lesson('Why “I have hunger” loses','Slide 23 · '+three+'38–41 · Practice 4 P2','Phrases | non-compositional idioms | local context | many-to-many','opts',
'“J’ai faim” works as one unit meaning “I’m hungry”. Switch from words to phrases. Look for [a pris](opts) in the decision example. “Made” can now compete with “has taken”.',
'Contiguous spans needn’t be grammatical constituents. They capture context, idioms and local reordering.',
'Unlike word-by-word composition, a phrase directly relates groups on both sides. More data supports longer spans. K&C show unter Kontrolle as under control or in check, and several readings for das Thema and den Vorschlag. This table counts every consistent extraction with this French span. It scores $\\phi(\\bar e\\mid\\bar f)$, the forward alternative in D3 49. The Bayes example used the reverse channel.',[.06,.29,1],1.23)
lesson('Does a link escape?',three+'42–49','Consistency | phrase extraction | rectangle | unaligned edges','links rects',
'Each column is Spanish, each row English. Try cutting part of slap away. Brackets mark the proposed span. A × marks a [link](links) with just one endpoint inside. Now try bruja verde. Both links cross inside and the [pair](rects) survives.',
'Keep a nonempty link set and reject any link escaping in either direction.',
'Enumerate contiguous spans on both sides, allowing unaligned boundary words. The six smallest blocks include no / did not, daba una bofetada / slap and a la / the. Adjacent consistent unions give the larger rectangles. The two rejected probes sit alongside every valid extraction. Relative frequency can be computed in either direction or supplemented by lexical weights.')
lesson('Keep the known form',five+'3–42','Factored models | generation | lemma | morphology | POS | agreement','form formE',
'If car and cars are unrelated entries, evidence is wasted. Translate [lemma and tag](form) across languages. Generate a [surface form](formE) within the target. But replacing known words with lemmas lost information in the experiments.',
'Pure morphological generation hurt. Keeping the surface route with a factored fallback beat baseline.',
'Align and extract annotated phrases, e.g. ADV V NNP → ADV NNP V. Count target words and tags like man/NN on monolingual text. Precompute mapping alternatives and prune them before ordinary decoding. High-order tag models helped sparse data. German das schwarze Himmel exposes gender disagreement despite plausible bigrams. Adding morphology sharply reduced long noun-phrase agreement errors with only a small BLEU gain.')
lesson('Why syntax still matters',five+'43–50 · Lopez pp. 85–98','SCFG | inversion transduction | lexicalized reordering | syntax | case','witch witchE',
'The [green witch](witchE) swap is local. A distant verb is harder. Synchronous grammars pair rules with shared slots so a whole subtree can move. Decoding becomes parsing. Another approach keeps phrases and adds linguistic features.',
'More structure can generalize, but strict tree matching rules out valid translations.',
'Binary straight or inverted combinations parse in polynomial time but cannot produce ABCD → bdac. In the 2008 comparison syntax edged ahead for Chinese–English and lagged for Arabic–English. LM choice mattered more. Hierarchical phrases put slots inside phrases.\n\nEnglish subject/object tags guided Greek case and reduced inflection errors despite modest BLEU changes. POS-based orientation showed early gains. Longer syntactic templates over short word mappings cost more. Bojar–Lopez §§2–3 describe nonprojective gaps such as Dutch cross-serial dependencies. Czech input gaps must be understood even when Czech output could be reordered. Rigid reordering can hurt topic and focus or second-position clitics.\n\nGap degree counts interruptions in a subtree’s yield. Zero means projective. Well-nested disjoint subtrees never interleave. Czech trees with gaps are common but most respect well-nestedness and at most one gap. Tree substitution grammar replaces frontier nonterminals. Tree adjoining grammar also splices trees at internal nodes. It can handle some nonprojective structures in polynomial time.',side,1.21)
chapter('Search and score')
lesson('Cover the source once','Slide 24 · '+three+'4–19','Segmentation | coverage vector | distortion | monotone | jump','b0 b1 b2 b3 b4 b5',
'Start at zero with an empty output. Each thread picks an uncovered phrase and appends English on the right. Columns count French words covered. A long phrase can skip a column. Follow the stars to the [best complete path](b5).',
'Segment, translate and reorder. A complete path covers every source word exactly once.',
'Inspect a cell for the full prefix. Labels give retained / proposed counts. Backtrack the best survivor. In er geht ja nicht nach Hause, “he / does not / go / home” jumps ahead then returns. Monotone decoding forbids phrase jumps but still allows internal phrase reversals. Bounds speed search and can improve weak models.',[.11,.24,1],1.26)
lesson('What wins a stack?',three+'39, 50–52 · '+five+'52–58','Log-linear model | feature weights | language model | distortion | penalty','cover features',
'Read across a [score row](features). Phrase evidence and English fluency compete with jump and phrase costs. The [mask](cover) shows the matching source coverage. Change the English weight or forbid jumps.',
'Generative components estimate probabilities. A weighted sum of features ranks alternatives.',
'$$S=\\log\\phi+\\lambda\\log P(e)-dJ-0.15I$$\nHere φ multiplies forward phrase probabilities, I counts phrases and J sums absolute start − previous end − 1 jumps (one-based inclusive). A weighted product becomes a sum of weighted logs. Scores need not normalize. Lexicalized orientation learns monotone, swap or discontinuous tendencies for particular pairs using neighboring links. Word counts, domain and extra LMs are possible features.',[.045,.09,1],1.14)
lesson('Tune on which data?',five+'56–66 · SLP3 Historical Notes','MERT | development set | discriminative | MaxEnt | ordinal regression','features',
'Try changing the LM weight. The ranking can stay put and then flip. Och’s minimum error rate training repeatedly builds n-best lists on development sentences and adjusts [weights](features) to improve a metric such as BLEU.',
'Fit components on training data, tune on development data and reserve test data for evaluation.',
'Our controls illustrate reranking, not an optimizer. The reading’s Mary list has one exact reference. MERT searches one coordinate at a time from multiple starts. The objective is rugged, runs vary and more features hurt stability. IBM MaxEnt is related to logistic regression and matches feature expectations. Ordinal regression can separate top from bottom candidates.',side)
lesson('Can a better answer be reached?',five+'66–76','Perceptron | surrogate reference | overfitting | jackknife | early update','opts',
'Limit the [table](opts) to single words. Can “made” still be generated for the first probe? Some answers are outside the model. Others are possible but pruned. Skipping unreachable references biased training toward shorter examples.',
'In the Czech–English experiment a close surrogate beat skipping, though surrogates can distort learning.',
'Large-scale discriminative training can fit many features. A perceptron starts at zero and adds reference features minus predicted features on a mistake. Missing references break that recipe. Use a high smoothed-BLEU surrogate or update the prefix when the reference falls out, as in Najaf → unknown. Rare long phrases memorize noise. Limit length or jackknife by separating extraction and fitting.',side)
lesson('Prune with care','Slide 25 · '+three+'20–36','Stack decoding | histogram pruning | threshold | recombination | future cost | A* | lattice','b0 b1 b2 b3 b4 b5',
'Try the narrow and wide runs below. Each [stack](b3) groups equal source coverage counts. Keeping only the top $k$ saves work but can kill a future winner. A stack can also keep everything within a threshold of its best score.',
'Pruning risks search error. Recombination is safe for one-best only when future options and scores agree.',
'For this trigram model check identical coverage masks, last two English tokens and previous source end. A lattice can retain losing paths for n-best reranking and training. Moses supports phrase and factored models. Unrestricted decoding has an NP-complete decision problem.\n\nAn easy span can inflate a prefix score. Estimate remaining costs with isolated LM and translation scores, ignoring jumps. Dynamic programming picks the best subdivision per gap. Add costs for maximal uncovered spans. Safe A* pruning against a complete path needs a lower bound on remaining cost. Our beam uses plain histogram pruning.',[-.12,.19,1])
lesson('The tempting first word',book+'4 · Figs. 12.7–10 · Slide 25','Greedy vs token beam | global top k | EOS | length normalization','first second',
'Greedy starts with [yes](first). Its best continuation gives .50 × .40 = .20. Let ok survive and [ok ok](second) reaches .40 × .70 = .28. A × marks excluded alternatives.\n\nToken beams compare equal output lengths. Phrase stacks compare source coverage.',
'Keep the best $k$ extensions globally. Two children of the same parent may both survive.',
'With vocabulary V, score up to $k|V|$ extensions by adding log probabilities. In the witch example “the green” and “the witch” both beat extensions of “arrived”. Fig. 12.10 sets completed EOS paths aside and reduces width. Return one or all. Divide final log scores by length to counter short-output bias. Long dependencies generally defeat a small Viterbi state. Exhaustive fixed-length search grows as $|V|^T$.')
lesson('Ask the other candidates',book+'4.1 · Eq. 12.17','Minimum Bayes risk | MBR | utility | consensus','mbr',
'What if the highest score is an outlier? Minimum Bayes risk decoding looks for low expected error. Treat candidate translations as stand-ins for unknown references. The starred [row](mbr) has the highest total agreement.',
'Consensus under a utility function can differ from maximum model probability.',
'The book approximates $\\arg\\max_y \\sum_c \\mathrm{util}(y,c)$ with sampled candidates. Utility could be chrF, BLEU or BERTScore. Here we weight distinct final beam strings equally and use chrF with two orders. A single survivor has no competition. Ties go to the higher ranked string. MBR was also used in speech recognition.',side)
chapter('Test the output')
lesson('Would a reader accept it?',book+'6.1 · K&C Evaluation pp. 22–28','Human ratings | fidelity | intelligibility | DLPT-CRT | WER | post-editing','out events',
'Does the [winner](out) preserve the source? Does it read naturally? A bilingual rater can check both. A monolingual rater needs a good reference for adequacy. [High English probability](events) alone cannot settle the question.',
'People are the standard. A round trip confounds two translators.',
'Train raters to separate fluency and adequacy, check outliers and adjust for scale differences. Use ratings, pairwise preference, minimal post-edit effort or comprehension tests. DLPT-CRT progresses from simple announcements to specialist text. Carroll distinguished fidelity and intelligibility. Word error rate uses minimum insertions, deletions and substitutions. Valid reorderings and paraphrases make one transcription a poor target.',side)
lesson('Count phrases, clip repeats',book+'6.2 · K&C Evaluation pp. 28–36','BLEU | precision | brevity penalty | SacreBLEU | references','matches bleu',
'Each [row](matches) is a probe. Pool clipped word matches by order across all six. [BLEU](bleu) combines precisions for one through four words and penalizes short output. Change the beam and watch all six translations update.',
'BLEU uses a geometric mean of precisions and a brevity penalty. It has no explicit recall term.',
'Clip repeated guesses to available reference counts. Multiple references can credit alternatives. K&C’s second Party translation matches more and longer spans like “guide to action”. Scores alone do not count errors. Tokenization and morphology matter, so standardize with SacreBLEU. NIST compared systems with human judgments. Metrics can steer research toward phrases and MERT. This tiny corpus score is unsmoothed.')
lesson('A comma changes the answer',book+'6.2 · Exercise 12.1','chrF | precision and recall | character n-grams | Popović','grams cf',
'Try the witness examples with two orders. Remove spaces but keep punctuation. Compare [character hits](grams) with candidate totals for precision and reference totals for recall. Average each across orders before combining them in [chrF](cf).',
'chrF uses precision and recall. With $\\beta=2$ it favors recall.',
'$$\\mathrm{chrF}_2=\\frac{5PR}{4P+R}$$\nAgainst “witness for the past,” the first alternative ends with a comma and gives about .86. “past witness” has no comma. Its 11 singles and 9 pairs give about .62. The book often uses six orders. A × marks a missed character.',side)
lesson('What overlap misses',book+'6.2–3 · Fig. 12.11','METEOR | COMET | BLEURT | BERTScore | paired bootstrap | significance','matches bleu',
'Would “freezing” get credit for “cold”? [Exact matches](matches) miss paraphrases and can overlook discourse or long moves. BERTScore matches each contextual token to its closest counterpart. COMET and BLEURT instead learn from human ratings.',
'Prefer human checks across very different systems. Test small changes on the same examples.',
'METEOR permits synonyms. BERTScore averages best cosine matches from reference to candidate for recall, and in reverse for precision, optionally weighting by IDF. No embedding metric runs here.\n\nFor paired bootstrap draw sentences with replacement, use identical draws for both systems and compare wins. Drop 2.5% at each end for a single-score 95% percentile interval. Randomization is another option. Standardize data and metrics and inspect errors.',[-.12,.25,1])
chapter('One conditional model')
lesson('What if a link was wrong?','Slides 26–27 · '+book+'2–3','Bottlenecks | encoder-decoder | end-to-end | conditional model | attention','causal cross',
'A bad early alignment can erase a phrase before search begins. A neural translator learns $P(e\\mid f)$ directly instead. Every target step can consult the whole source through [cross-attention](cross) and only its prefix through [self-attention](causal).',
'The encoder sees the whole input. Decoder queries use keys and values from the final encoder output.',
'SLP3 writes x for f and y for e. We model sentences independently. The context has one row per source token. A decoder projection and softmax predict the next word. A decoder block combines causal attention, cross-attention and feedforward layers with normalization and residuals.\n$$\\mathrm{softmax}(QK^T/\\sqrt{d_k})V$$\nThe chapter compares encoder context to an interlingua with direct access through attention. These are actual weights from a single-head toy transformer trained on the same pairs. Reading examples include The green witch arrived → Llegó la bruja verde.')
lesson('Which prefix does it see?',book+'3 · Eqs. 12.11–13 · Slide 27','Teacher forcing | cross-entropy | gold prefix | autoregression | supervised','cross loss',
'Inspect a [loss](loss) for a gold token. Even after a wrong guess, training supplies the correct previous token. A small probability on the right answer gives a large loss. At inference the model must continue its own choices.',
'Teacher forcing uses the true prefix. Neural and classical translation can both require search.',
'The cells show held-out scoring with gold prefixes, including the end marker. Loss is $-\\log P(e_t\\mid e_{<t}, f)$. The five columns of the [cross grid](cross) follow French word order. Reading history runs from neural LMs in statistical systems to CNN/RNN encoder–decoders, Bahdanau attention and the transformer. Inference can use greedy, beam, temperature or nucleus sampling.',side)
export const steps=chapters.flatMap(c=>c.steps)
