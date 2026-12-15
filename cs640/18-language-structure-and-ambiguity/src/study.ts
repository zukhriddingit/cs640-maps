import type {Chapter,Step,Question} from '../../../engine/types.ts'
import type {State} from './model.ts'
export type Lesson=Step&{place:string,defaults:Partial<State>}
export const lessons:Lesson[]=[]
export const chapters:Chapter[]=[]
function chapter(title:string){chapters.push({title,steps:[]})}
function stop(title:string,place:string,defaults:Partial<State>,source:string,terms:string,body:string,takeaway:string,deeper:string){
 const step={title,place,defaults,source,terms:terms.split(' | '),body,takeaway,deeper,view:{},seconds:39}
 lessons.push(step);chapters.at(-1)!.steps.push(step)
}
chapter('Words that travel together')
stop('Who gets dinner?','all',{},'Slides 1–3 · Fowler · SLP3 §§18–20','Structural ambiguity | roles | syntax',
'“The chicken is ready to eat.” Put it at the table or on the plate? Both readings fit. The missing role changes everything.\n\nTry the telescope below. One [sentence](words) feeds the [chart](c1) and two trees. Follow “with” to see who has it. The surrounding examples test other clues.',
'The same words can support more than one analysis.',
'Drag to orbit, click a cell to trace its inputs in gold, Escape to return. The small map below tracks your position. The wings use separate textbook examples. A star marks a most probable parse under our small grammar. Its preferences can be wrong.')
stop('Who opened what?','left',{sample:11},'Slides 4–5 · SLP3 §§19.1–2','Constituent | nested NP and VP | semantic roles | yield',
'The [words](tokensA) still read left to right. Climb to the first NP. “The curious student” acts as one unit. The other NP, “the old book”, sits inside the VP headed by “opened”. Together the two top branches make a [sentence](A).',
'An NP is a grammatical unit. Being the agent or the object describes a role in this event.',
'Brackets and branches say the same thing. S immediately dominates its NP and VP and dominates all their descendants. Read the terminal leaves for the yield. Parsing can support grammar checking, meaning analysis and extraction.')
stop('Replace the entire dog','left',{sample:8},'Slides 5–6 · SLP3 §19.1 · HW09','Distribution | substitution test | pro-form | Harris',
'Replace both noun phrases with “it”. [The sentence](A) shrinks to “It chased it” without losing either grammatical slot. The meaning can change.\n\n“Three parties from Brooklyn” can stand before “arrive”. Try putting just “from” there.',
'The distribution of the whole group is evidence for constituency, even if its parts fail the same test.',
'Harris substituted “man” for “intense young man”. Runyon’s “they” and “the Broadway coppers” fill NP slots too. An asterisk marks an unacceptable string such as *from arrive. Pullum points out how rare nonconstituent titles like Because the Night are.')
chapter('Label a sequence')
stop('A small, busy minority','hmm',{},'SLP3 §§18.1–2 · Figs. 18.1–4','POS | open and closed classes | types vs tokens | majority baseline | Penn | UD',
'“Book that flight” makes book a verb. “Hand me that book” makes it a noun. POS tagging gives each token one label using distribution and inflection.\n\nCompare [types and tokens](stats), WSJ first, Brown second. Few distinct forms are ambiguous, but we use them constantly.',
'Always compare with the most frequent training tag for each word. It already gets about 92% on WSJ.',
'Accuracy counts token matches against gold. Strong English systems and humans reach about 97%. Wu and Dredze report over 97% across 15 languages. Open classes admit coinages like fax. Closed classes such as articles and auxiliaries change slowly.\n\nUD’s 17 include NOUN, PROPN, VERB, ADJ, ADV, INTJ, ADP, AUX, DET, NUM, PART, PRON, CCONJ, SCONJ, PUNCT, SYM and X. Count goats versus mass snow. “Home”, “extremely”, “quickly” and “yesterday” can all be adverbs. Korean property words can behave like verbs.\n\nPenn’s 36 core tags split verb forms and distinguish existential There/EX from locative there/RB. Back can be JJ in back seat, NN in the back, VBP after senators, VB after to, RP in buy back and RB in back then. The sample trellis uses seven Penn tags.')
stop('Where does a name end?','ner',{},'SLP3 §§18.3, 18.5.2 · Figs. 18.5–7, 16','NER | BIO IO BIOES | PER ORG LOC GPE | gazetteer',
'“Washington” was born, won a game, welcomed a visitor or passed a law. Proper noun fits all four. Person, team, location and government are different answers.\n\nInspect [Jane Villanueva](names). A place list includes Villanueva. The [whole name](gold) still refers to a person.',
'NER finds boundaries and a semantic type. POS tagging alone supplies neither full answer.',
'BIO marks beginnings, inside tokens and a shared outside O. For n types that takes $2n+1$ tags. IO merges adjacent names of one type. BIOES adds E for ends and S for singletons. Toggle the encoding below.\n\nPER, ORG, LOC and GPE cover people, organizations, locations and political entities. JFK could indicate a person or airport. The fare story includes money and times too. Domain types include artwork and genes. Applications include sentiment targets, stance, entity linking, question answering and event extraction.')
stop('One missing surname','ner',{ner:1},'SLP3 §§18.3, 18.6–7','Exact span | precision | recall | F1 | entity boundaries | paired bootstrap',
'The prediction stops at Jane. Count the damage before you read the [scores](entityScore). Jane alone is a false positive. Missing Jane Villanueva costs a false negative. Try dropping Chicago entirely.',
'Training can use token labels while evaluation requires a whole, correctly typed entity.',
'Precision divides exact matches by predictions. Recall divides by gold mentions. F1 is their harmonic mean. Outside words earn no entity credit. Use paired bootstrap or randomization to compare systems. OntoNotes supplies English, Chinese and Arabic entities. Specialized corpora cover biomedical and literary text.')
stop('Which way is “given”?','prob',{},'SLP3 §§18.4.1–3 · Figs. 18.8–9, 12–13','Hidden Markov model | Markov assumption | output independence | MLE | emission | transition',
'Pick MD in the [transition table](trans). Out of all modals, how many lead to a base verb? Now ask how many modals appear as “will” in the [emissions](emit). Both questions start from a tag. Neither asks which tag “will” most likely has.',
'A first-order HMM conditions each tag on the previous tag and each word on its own tag.',
'Q lists states, π gives initial probabilities. The first A row here is π. Remaining rows follow NNP MD VB JJ NN RB DT, also the column order. B uses these tags down and Janet will back the bill across. These are slices. Full rows sum to one.\n\nFrom labeled counts, $P(VB|MD)=10471/13124$ and $P(\\text{will}|MD)=4046/13124$. Table entries use the printed precision. A word chain is a bigram model. In the weather chain a low initial chance of HOT can compete with COLD via repeated self-transitions.')
stop('Back changes its mind','hmm',{},'SLP3 §§18.4.4–6 · Figs. 18.10–14','Viterbi | decoding | Bayes | backpointer | best joint prefix',
'In column three, compare RB with VB. The adverb has a stronger prefix. Follow the green [path](vit) to “the bill”. The verb wins the complete race.\n\nKeep the best prefix per ending tag. At the last column follow pointers backward.',
'Viterbi maximizes a whole path. A column winner can lose later.',
'Bayes lets us drop the fixed word evidence. Cells store joint prefix maxima, not sums or normalized posteriors. $v_1(j)=π_j b_j(o_1)$. Then\n$$v_t(j)=\\max_i v_{t-1}(i)a_{ij}b_j(o_t).$$\nFig. 18.14 rounds early. We use Figs. 18.12–13 unchanged. For the sample midterm variation, keep transitions on every step and replace ignored observation factors by one. Here even means one-based positions 2 and 4.')
stop('Let the tagger look ahead','vit obs',{},'SLP3 §18.5 · Eqs. 18.21–33','Conditional random field | discriminative vs generative | partition function | forward–backward',
'Could the word “bill” help tag “back” directly? In a linear-chain CRF a feature can see the entire input, including “will” and “bill”. It can still touch only adjacent output labels. That’s why the same [trellis](vit) works.',
'HMM models joint probability. A CRF directly normalizes over complete label sequences given the input.',
'The live lattice shows the HMM. Imagine replacing products by sums of weighted features such as VB after MD. $F_k=\\sum_i f_k(y_{i-1},y_i,X,i)$ uses fixed weights at every length. $P(Y|X)=\\exp(w·F)/Z(X)$. Z sums over candidate sequences. Drop it and the monotone exponential for decoding. Train regularized log likelihood by stochastic gradients with forward–backward. Ordinary logistic regression predicts one class. Distant output features require more general inference.')
stop('A word you’ve never seen','names gold shapes guess',{},'SLP3 §§18.5–7 · Historical Notes','Unknown words | shape | morphology | Constraint Grammar | SystemT | EM',
'Hover over the [words](names). A new name can still have a familiar capital pattern, suffix or neighboring tag. A gazetteer supplies a clue. It can also lead you astray.\n\nRich inflection creates more unseen forms. A morphological analyzer can split off known endings even on an unfamiliar stem.',
'Generate possible analyses, then use context to choose. Extra features help when word counts fail.',
'DC10-30 becomes XXdd-dd, shortened to Xd-d. I.M.F. stays X.X.X. “well-dressed” gives x-x and suffix ed. NER also uses nearby embeddings, POS, lists and affixes up to four characters. Training can prune rare features.\n\nTurkish izin can mean trace, your print or permission. Case, gender and possession can require bundles of features. Turkish and Hungarian show more types than equal-sized English corpora. Constraint Grammar prunes morphological candidates. IBM SystemT compiles declarative rules. A cascade can start with precise names, find substrings, add lists and feed matches into a supervised tagger.\n\nMerialdo found fully unsupervised EM weak. Manning attributes many residual errors to annotation disagreement and some to missing linguistic context or underspecification. Character and word BiLSTMs and BERT also tag sequences.')
chapter('Follow the head')
stop('What does an arrow say?','dep',{dep:2,time:14},'Slide 7 · SLP3 §20.1 · HW09','Head → dependent | nsubj | obj | modifier | grammatical function',
'Trace [chased](arcs) to dog, quickly and ball. Each arrow states a grammatical relation. The path from dog to small stays inside the subject. It says nothing by itself about how much the adjective changes the meaning.',
'A directed path signals grammatical dependence. Even a direct edge needn’t imply a change of meaning.',
'Heads organize dependents. Typed labels include nsubj for nominal subject, obj for object, iobj for indirect object, ccomp for a clausal complement. Modifiers include det, amod, compound, nmod, case and appos. Conj and cc handle coordination. UD has 37 relations. Nodes can include punctuation or even stems and affixes.')
stop('Where did the NP go?','dep',{dep:3,time:14},'SLP3 §§19.9, 20.1 · Fig. 20.1 · HW09','Constituency vs dependency | lexicalization | head percolation | free word order',
'“Prefer” points straight to its arguments I and flight. No VP node sits between them. [Flight](arcs) points to Denver, which points to through. You can collect descendants, but the links don’t tell you every intermediate phrase boundary and label.',
'Constituency groups words into nested units. Dependency connects words by grammatical roles.',
'Direct links help extraction and question answering. Czech can reorder an object and adverbial while preserving links. A phrase tree can pass a chosen child’s head upward. In Collins’s example dumped heads VP and S, sacks and bin head NPs and into heads PP. UD instead links the noun to its case marker.\n\nChoose heads in grammar rules or walk the tree using a head percolation table. Collins and Magerman search NP children from the right for nominal tags after checking final POS. VP priorities begin TO, VBD and VBN, searching from the left. Conventions can differ.')
stop('Crossing is legal','jet',{},'SLP3 §§20.1.1–3 · Eq. 20.3 · HW09','Projectivity | connected rooted tree | acyclic | JetBlue | nonprojective',
'Follow the long [flight → late](jet) arc. “This morning” intervenes, yet flight has no path to morning. The heavy links cross. Try following their directions. You still can’t get back to where you began.',
'Crossing breaks projectivity. A cycle would break the tree itself.',
'ROOT has no incoming arc. Every other vertex has one and must have a unique path from ROOT. One incoming alone can hide a disconnected cycle. Projectivity requires every intervening word to descend from the arc’s head. Contiguous phrase-tree conversion and basic arc-standard parsing miss crossings. Graph search can admit them.\n\nUD annotation illustrates Spanish al split into a and el, Basque ergative and absolutive with a final auxiliary, and a Chinese verb compound. Shared relations survive different ordering and morphology.')
chapter('Build a dependency tree')
stop('Keep the head on top','dep',{dep:1,time:2},'SLP3 §20.2 · Figs. 20.4–6','Shift reduce | arc-standard | LEFTARC RIGHTARC | configuration',
'The [stack](stack) now ends in Book, me. RIGHTARC makes Book the head and removes me. SHIFT the next word from the [buffer](buffer). Later, LEFTARC keeps flight and removes morning. Try predicting the next move.',
'Arc-standard uses the top two stack entries. Each word shifts once and leaves once.',
'Start with ROOT alone, all tokens waiting and no arcs. Finish with ROOT alone and an empty buffer. Never remove ROOT. Two labeled arc actions per relation plus SHIFT give $2r+1$ choices. Linear decisions suffice. Ordinary CFG shift-reduce replaces children with a parent. This reduction records a word link.')
stop('The right edge, too soon','dep',{time:4},'SLP3 §§20.2.1–3 · Figs. 20.7–8','Oracle | training pairs | features vs neural classifier | greedy',
'Book really is the head of flight. Yet a RIGHTARC now would pop flight off the [stack](stack). Who could then take Houston as its dependent? The training oracle chooses SHIFT. Step forward and watch when that changes.',
'Simulate a reference tree to turn each configuration into a labeled training example.',
'Take a gold LEFTARC when possible. Take a gold RIGHTARC only after all children of the top have attached. Otherwise shift. The trace uses that oracle. A learned predictor can make irreversible mistakes.\n\nA feature classifier uses forms, lemmas, POS, case and existing links, e.g. canceled/VBD, flights/NNS and upcoming to/TO. Logistic regression or an SVM can use these templates. A neural classifier concatenates contextual encodings of the top two and first waiting word, then uses a feedforward net, softmax and cross-entropy.')
stop('Attach now, pop later','dep',{time:3,eager:1},'SLP3 §20.2.4 · Figs. 20.9–10','Arc-eager | REDUCE | beam search | pruning',
'At move 3 arc-eager can link Book to flight. RIGHTARC brings flight from [buffer](buffer) onto the stack, still available for Houston. Switch to standard. The same link waits for move 8.\n\nA separate choice is how many histories to keep.',
'Eager changes the moves. Beam search changes how many alternatives survive.',
'Eager LEFTARC makes the buffer front head and pops the stack top. SHIFT pushes. REDUCE pops. Other systems allow crossings or jointly assign tags and roles.\n\nBeam search expands valid moves at each depth, adds transition scores to history starting at zero and retains the best width configurations. Width one is greedy. A pruned optimum may be lost. Multiple histories can produce the same tree.')
stop('One parent is not enough','graph',{phase:0},'SLP3 §§20.3–3.1 · Figs. 20.11–13','Maximum spanning tree | edge factoring | cycle | Chu–Liu/Edmonds',
'In this reconstruction, give each word its strongest [incoming edge](edges). That and flight choose each other. ROOT can’t reach them. The high local total buys an invalid analysis. Raise Book → flight above the rival and watch the cycle disappear.',
'If the local winners already form a rooted spanning tree, no competing tree can score higher.',
'Add outgoing ROOT edges to all directed word pairs excluding self-links. Score a tree by summing arc scores. The chapter reports an advantage for global search on long sentences with distant heads. These editable scores reconstruct the printed cycle and cost differences. B, t and f stand for Book, that and flight.')
stop('Break the cheapest link','graph',{phase:2},'SLP3 §20.3.1 · Figs. 20.12–13','Reduced costs | contract | expand | optimal branching',
'Subtract each destination’s best incoming score. Every valid tree loses the same total. Collapse the cycle to a [pair](heads). At the original weights Book can enter at flight for a loss of one. Expand to see which edge disappears.',
'Keep the new entering edge and drop the cycle edge aimed at that same destination.',
'Chu–Liu/Edmonds recurses on the contracted graph, retaining original endpoints and excluding internal edges. Restore the other cycle edges. This version takes $O(mn)$ time or cubic time on a dense graph. Gabow and colleagues give a faster implementation.')
stop('Who scores a link?','graph',{},'SLP3 §§20.3.2–3 · Fig. 20.14','Perceptron | biaffine | Dozat and Manning | label scorer',
'The [scores](edges) here reconstruct the book’s example. How could a parser learn them? A linear model can weight distance, direction, POS and nearby words. A biaffine parser gives Book two representations. Use its head version with the dependent version of flight.',
'Score candidate heads, decode a tree, then classify the relation on each selected edge.',
'In inference-based perceptron training, parse each training sentence. Leave matches alone and penalize features specific to wrong predictions. Neural scoring learns interactions $x^T U y + W(x\\oplus y)+b$ after separate projections of encoder states. Softmax over candidate heads per dependent supports cross-entropy training. A second softmax ranges over relation labels.')
stop('Half-right attachments','eval',{},'SLP3 §20.4 · Fig. 20.15','UAS LAS LS | confusion matrix | exact match',
'Book still heads flight, but the proposed label is wrong. The [middle row](grade) charges an error the top row forgives. The chapter reports five correct heads and four correct labeled links out of six.',
'UAS checks the head, LAS checks both head and label, LS checks only the label.',
'Exact sentence match hides partial improvements. Per-relation precision and recall and a confusion matrix expose recurring errors. The illustration preserves the chapter totals. The extracted picture loses the wrong arrow to me, reconstructed here with flight as head.')
chapter('Rules and search')
stop('What can be rewritten?','top bottom',{},'Slide 9 · SLP3 §§19.2–2.1 · HW09','CFG | phrase structure | BNF | terminals and non-terminals | productions',
'Start with S. [Expand](top) NP into Det N. Now replace Det with A. There’s no rule for expanding the word “A” further. Read the [other column](bottom) upward in abstraction, using the words as inputs to build categories.',
'A CFG has symbols and production rules. Only a non-terminal can stand on the left of a rewrite.',
'The official answer uses the bottom-up sense of “inputs”. In generative notation terminals can appear on the right. $G=(N,Σ,R,S)$ names disjoint variables and terminals, productions and a start variable. Here the slide’s noun N is one member of the book’s variable set N. The lexicon introduces words under preterminals. Context-free means $αAγ⇒αβγ$ wherever $A→β$. BNF is equivalent.')
stop('Could a box see?','derive',{},'Slide 10 · SLP3 §19.2 · Figs. 19.1–4','Generative grammar | derivation | formal language | ATIS | grammaticality',
'Scan the [generated strings](language). Even “the box sees” gets in. Choose robot or box, sees or moves, then omit the object or use either noun again. This grammar checks structure. It has no test for eyesight.',
'Generative means defining which strings can be derived from S. No probabilities are required.',
'$L(G)=\\{w∈Σ^* : S\\Rightarrow^*w\\}$. A production uses →, a single application ⇒, zero or more ⇒*. Different expansion orders can give one tree. Human acceptability also depends on context.\n\nIn ATIS L₀, “I prefer a morning flight” uses NP → Det Nominal and Nominal → Nominal Noun. The inner Nominal contains morning. VP can take just a verb, an NP, a PP or both. PP → Preposition NP can specify location, time, airline or topic and can nest.')
stop('Who supplies the rules?','left',{sample:12},'Slide 11 · SLP3 §§19.3, 20.1.3 · HW09','Treebank | Penn | gold labels | production extraction',
'Parsing asks whether a [tree](A) yields these exact words. Turn that around. Given a human-corrected tree, read each parent and its ordered children as one production. A collection of such sentences implicitly supplies a grammar.',
'A treebank annotates each sentence with a parse, often by correcting a parser’s first pass.',
'Use separate trees for training and gold evaluation, or study linguistic patterns. Dependency trees can also be annotated directly or converted by head rules. Penn’s parenthesized trees mark functions such as -SBJ, -PRD and -TMP. Strip these to extract rules. The cold empty sky example yields NP → DT JJ , JJ NN. The flight example yields VP → MD VP. Flat annotation creates thousands of VP alternatives.')
stop('Guess from the top','top bottom',{},'Slide 12 · SLP3 §19.2','Top-down parsing | backtracking | leftmost derivation',
'Cover the [right column](bottom). Predict a form for S, then for NP. What if you guessed NP → N and found “A” waiting? You might have to undo the guess. The [left trace](top) shows the successful branch.',
'Top-down search starts with a goal and must eventually match the words.',
'The slide’s heading sentence mentions a sleeping dog, but its derivation spells A robot moves. The trace follows that derivation and separates lexical rewrites. Left recursion can keep expanding before reaching any word.')
stop('Climb from the words','bottom top',{},'Slide 13 · SLP3 §19.6','Bottom-up parsing | reduction | lexical ambiguity',
'Read the [reductions](bottom) downward. Det N is evidence for NP. V can become VP. Now those two pieces can make S. But a word like “book” can start as N or V. You still have choices.',
'Bottom-up search starts with observations. It can also build fragments that never reach S.',
'The rendering uses the slide’s upward grouping convention for reductions. In generative notation NP → Det N licenses the reverse combination. A chart lets both possibilities survive.')
stop('Two children at a time','chart',{sample:5},'SLP3 §§19.4, 19.6.1 · Figs. 19.8–10','Chomsky normal form | weak vs strong equivalence | unit rules | X2',
'Inspect [Book](c1). A surprising S appears over a single word. In the original grammar S could become VP, then Verb, then book. Removing unit rules promotes that lexical option all the way up. [X2](c3) bundles a verb with an NP.',
'CNF keeps two non-terminal children or a single word. Equivalent strings needn’t have identical trees.',
'Strong equivalence also preserves phrase structure up to renaming. For an ε-free grammar keep legal rules, lift mixed terminals with TO → to, copy every non-unit exit along unit chains, then factor long rules with fresh helpers. S → X1 VP uses X1 → Aux NP. VP → X2 PP remembers the old three-child rule. Remove helpers after parsing. Unary closure with pointers can preserve unit chains. Chomsky adjunction A → A B with a base case covers repeated modifiers compactly.')
chapter('Share work, keep alternatives')
stop('Read the gaps','chart',{},'Slide 14 · SLP3 §§19.6.2–4','CKY | chart parsing | dynamic programming | fenceposts | split k',
'Look at [the two-word spans](c2). NP(0,2) covers The student. NP(3,5) covers the professor. Now open [PP(5,8)](c3). It joins “with” to NP(6,8). Either interpretation can reuse all three pieces.',
'Cache a category and span once. A context-free parent can use it regardless of its internal history.',
'The book’s [i,j] uses gaps, covering indices i through j−1. An i·j tile means no match. The slide’s second NP beside PP(5,8) appears to be a typo.\n\nCocke–Kasami–Younger fills increasing right boundary j, then decreasing i and tries each $i<k<j$. For $A→B C$ combine B(i,k) and C(k,j). The left child is in an earlier column, the right lower in this column. The triangle rotates that table so longer spans rise. Fixed grammar gives cubic split work and quadratic membership space.')
stop('One S, three trees','chart',{sample:5},'SLP3 §19.6 · Figs. 19.11–14','Recognition vs parsing | packed forest | backpointers | Houston',
'Open the [top span](c5). S proves recognition. To recover trees, keep each split and both child pointers. Split after Book for a longer NP. Split after flight and either VP or X2 can join PP. Cycle through the [alternatives](odds).',
'One root label can hide many derivations. A recognizer can discard exactly what a parser needs.',
'The L₁ chart keeps the lexical rules as well as promoted ones. Houston completes PP(3,5), Nom(2,5) and NP(1,5). X2 preserves a flat production. Three derivations needn’t mean three distinct situations. We assign uniform probabilities among the alternatives of each left side for exploration. These probabilities are ours.')
stop('Who has the telescope?','pair',{sample:1},'Slide 16 · SLP3 §19.5 · Fig. 19.9','Attachment ambiguity | prepositional phrase | Groucho Marx',
'In [A](A) the PP joins a VP. I used the telescope. In [B](B) it joins an NP. The student has it. Follow the thicker branches until they first differ. The words at the bottom never move.',
'Attachment ambiguity changes the parent of a phrase while preserving its yield.',
'Groucho Marx’s pajamas can go with the shooting or with the elephant. In “We saw the Eiffel Tower flying to Paris”, a gerundive phrase can attach high or predicate flight of the tower. Plausibility can make a legal analysis nearly invisible.')
stop('Four different forks','pair',{sample:6},'Slide 17 · SLP3 §§18.2, 19.5','Part of speech | coordination | scope | quantifiers | attachment',
'“They can fish.” Is can an auxiliary or a verb meaning preserve? Compare [both branches](B). Now try a fork with pizza. That changes where a PP attaches.\n\nAre the women in “old men and women” necessarily old? Must every student who read a book have read the same one?',
'Word class, attachment, grouping of equals and quantifier scope are distinct sources of ambiguity.',
'Coordination gives [old [men and women]] or [[old men] and women]. Scope permits one shared book or a potentially different book per student. Only the fish and PP examples are parsed here. In the Kennedy address example nationwide can modify TV alone or TV and radio. Even absurd attachments to people or night survive syntax.')
stop('Add one more PP','growth',{sample:16},'Slide 18 · SLP3 §§19.5–6','Combinatorial growth | Catalan | PP nesting | shared substructure',
'Start with “I saw the man”. Add the dog, the park and a telescope. Each new PP can modify different earlier phrases. Hover on the [bars](growth) to compare complete trees with cached intervals. Try the chart for the longest sentence.',
'Tree counts can grow much faster than the chart that represents them.',
'Bars start at zero added PPs and use log height. For this binary grammar the count for k PPs is Catalan number k+1, computed by summing products of left and right counts. The chart has $n(n+1)/2$ nonempty intervals. Materializing all trees still costs output time. We expose up to three PPs as actual trees.')
chapter('Choose an interpretation')
stop('Turn a grammar dial','pair',{sample:2},'Slide 19 · SLP3 §19.5','PCFG | rule probability | best parse | normalization',
'The slide gives VP → VP PP probability 0.7 and NP → NP PP probability 0.3. Change the VP probability. Watch the star switch sides. Both [trees](A) use the same words and share every other factor.',
'Multiply production probabilities to rank trees. Normalize over parses of this sentence to compare shares.',
'The two rules have different left sides. They needn’t sum to one. NP attachment stays at 0.3. The slider redistributes remaining VP mass among five base choices. Other alternatives within a group share equally. For these two trees the VP share is $p/(p+0.3)$. The miniature grammar extends the slide with explicit lexical choices.')
stop('Eat with mushrooms?','pair',{sample:3},'Slide 20 · SLP3 §§19.5, 19.7','Global preferences | lexical context | selection | PP ambiguity',
'Swap mushrooms for a fork. Would you attach “with” to exactly the same thing? At the default weights [A](A) wins both. A global rule preference has no idea which items make good utensils.',
'A larger grammar probability is evidence under that model, never a guarantee of intended meaning.',
'The lexical factors change across sentences but cancel between the two trees for each one. A model that scores spans in context can prefer the food reading for mushrooms and the instrument reading for fork.')
stop('Learn scores, keep splits','chart',{sample:3,neural:1},'SLP3 §19.7 · Fig. 19.15 · Gaddy et al.','Neural CKY | span classifier | Kitaev | contextual vectors | greedy',
'Switch fork and mushrooms again. Green links join the best nested spans under a small trained [scorer](c2). Each span proposes a label. Greedy choices could cross, even though Gaddy and colleagues found 95% valid bracketings. CKY makes the splits fit.',
'Neural CKY adds learned span scores and enforces nesting without a handwritten combination test.',
'Kitaev’s system pools subwords by first, last or sum, optionally refining with Transformer layers. Concatenate forward and backward fencepost differences. A two-layer MLP with LayerNorm and ReLU scores labels. Add the best label to the best pair of children over splits.\n\nOur small MLP uses directional word counts and boundary words. It learned these five examples. The live score is the best real label logit minus the empty label logit, plus child scores. Negative scores are allowed. Side trees and odds remain the grammar’s.')
stop('Count a bracket once','left',{sample:1},'SLP3 §19.8 · PARSEVAL','Labeled precision and recall | crossing brackets | evalb',
'Use B as the reference and [A](A) as the proposal. A bracket earns credit only if its start, end and label all agree. The [scores](parseval) count internal nodes. Compare the shared phrases with the competing NP and VP.',
'PARSEVAL compares labeled spans. Crossing brackets measure incompatible boundaries.',
'For a check against a real parser use hand-labeled gold trees. This comparison uses two calculated alternatives. ((A B) C) crosses (A (B C)). Canonicalization can strip details like auxiliaries or infinitival to. The standard implementation is evalb. Shallow chunking by sequence labeling finds local groups without building the full tree.')
stop('Too large or too small?','pair',{sample:3},'Slide 21 · SLP3 §19.5','Coreference | world knowledge | semantics | pronouns',
'The trophy didn’t fit in the suitcase because it was too large. What was too large? Now change just “large” to “small”. Your answer probably moved from trophy to suitcase.\n\nCompare that with the [pizza trees](B). There you could move a branch. Here the syntax can stay put.',
'Resolving “it” can require knowledge of the world even with a perfect parse.',
'The trophy pair is a reference test in the panel, outside the toy grammar. The speaker’s likely explanation changes because we know how objects fit into containers. Neither syntax nor a single adjective logically forces an antecedent.')
stop('When rules run out','cat',{sample:12},'Slide 22 · SLP3 §§18.7, 19.7, Ex. 19.4','Handwritten grammar | learned representation | noisy input | passive',
'Try the cat sentences against this [tiny grammar](slots). Follow the [accepted prefix](prefix) up to its first failure. Passive wording and casual spellings can express a familiar relationship yet fail a rigid test.',
'A failed parse may reveal a missing rule. Learned representations can generalize, with no guarantee.',
'The cat test accepts only “the” plus cat or mat, “sat on the”, then cat or mat. It is a controlled grammar test. A passive needs extra rules. Noise may call for spelling alternatives or training on similar text. A learned model also depends on its training domain.')
stop('Translate “her duck”','pair',{sample:7},'Slide 23 · SLP3 §§18.2, 19.5','Machine translation | lexical ambiguity | French | Korean | small clause',
'“I saw her duck.” Follow duck up to a noun in one [tree](A) and a verb in the [other](B). In French, “J’ai vu son canard” gives her a bird. “Je l’ai vue baisser la tête” has her lower her head. Which one would you send?',
'A target language can force a choice the source leaves open. A separate explicit parser is optional.',
'The Korean contrast on the slide is 나는 그녀의 오리를 보았다 versus 나는 그녀가 고개를 숙이는 것을 보았다. Our grammar uses Det N versus a small clause with Pro and V. The translations come from the slide. The PCFG has no translation model.')
const questions:Question[]=[]
export {questions}
function q(n:number,src:string,prompt:string,answer:string,truth?:boolean){
 const hw=src.startsWith('HW09')
 questions.push({step:lessons[n-1].title,source:hw?'Instructor · '+src:src+' · Original practice',prompt,answer,truth,attribution:hw?(truth===undefined?'HW09 · Official solution':'HW09 · Official verdict, explanation added'):undefined})
}
q(3,'HW09 T/F 1','Evidence that a group of words forms a constituent includes the fact that the whole group can appear in a syntactic slot (such as before a verb) where the individual words that make it up cannot.','The group can behave as a unit. “From” alone cannot replace “three parties from Brooklyn” before “arrive”.',true)
q(21,'HW09 T/F 2','In a context-free grammar, the terminal symbols are the abstract category labels such as NP and VP, while the non-terminals correspond to the actual words of the language.','This reverses the two. NP and VP expand. Words are terminals.',false)
q(23,'HW09 T/F 3','A treebank is a corpus in which every sentence is annotated with a parse tree, typically built by running a parser over each sentence and then having human linguists hand-correct the results.','That is a standard construction method. Direct annotation is possible too.',true)
q(11,'HW09 T/F 4','A directed edge in a dependency analysis implies that the meaning of one word is affected by the other word.','It asserts a grammatical relation. It makes no necessary claim about a change of meaning.',false)
q(12,'HW09 T/F 5','Phrases can be extracted solely by analyzing the graph structure from a dependency analysis.','Descendants can suggest groups, but the graph omits phrase nodes. Several constituent structures can share word links.',false)
q(13,'HW09 T/F 6','Complex sentence structure can result in dependency graphs with cycles.','The course assumes rooted dependency trees. A crossing is possible, a directed cycle is not.',false)
q(21,'HW09 Problem 1','What are the two components of a context-free grammar, and what distinguishes terminal from non-terminal symbols?','Symbols and production rules. Production rules describe how to form non-terminal symbols from other symbols. Terminal symbols are only inputs, never outputs, of production rules.')
q(11,'HW09 Problem 2','In a dependency analysis, what does it mean if there is a directed path from the subject of a sentence to another word?','A directed path indicates a grammatical dependency between the words.')
q(12,'HW09 Problem 3','What is the difference between dependency analyses and constituent analyses?','Dependency analyses focus on relationships between words, while constituent analyses focus on grouping words into grammatical units.')
q(4,'SLP3 §18.2','Since most word types are unambiguous, most tokens in Brown also have just one possible tag.','The ambiguous types are disproportionately frequent. They account for most running tokens.',false)
q(4,'SLP3 §§18.1–2','Why is a per-word majority tag a strong baseline?','Common ambiguous words often have sharply skewed tag counts. Choosing the most frequent training tag for each word already resolves many occurrences correctly.')
q(5,'SLP3 §18.3','Explain what IO loses compared with BIO.','Two adjacent names of one type look like one long name under IO. A B tag marks the second beginning explicitly.')
q(6,'SLP3 §18.6','Finding Jane alone earns half an entity match for Jane Villanueva.','Exact typed spans get credit. This yields one spurious prediction and one missed entity.',false)
q(7,'SLP3 §18.4','The emission for will under MD is the proportion of all occurrences of will that are modals.','The denominator counts all modals. This is the likelihood of will given MD.',false)
q(8,'SLP3 §18.4','Why can Viterbi discard all but one best prefix per tag?','Future factors depend on the ending tag. Any continuation of a losing prefix is available to the winner with at least the same resulting score.')
q(9,'SLP3 §18.5','A linear-chain CRF feature may depend on a word two positions ahead but cannot directly depend on an output label two positions ahead.','Input access is unrestricted. The local output scope is an adjacent pair.',true)
q(9,'SLP3 §18.5','Why does decoding omit the CRF partition function while training needs it?','All label sequences for a fixed input share that denominator, so it leaves their ranking unchanged. Likelihood training compares normalized probabilities as weights change.')
q(10,'SLP3 §18.7','How does rich morphology complicate POS tagging?','Many inflected forms make unseen words common, and case or gender distinctions enlarge tag inventories. Analyze possible stems and affix bundles before disambiguating in context.')
q(10,'SLP3 Historical Notes 18','Merialdo found that fully unsupervised EM removed the practical need for tagged data.','The unsupervised results were weak. Labeled examples remained valuable.',false)
q(13,'SLP3 §20.1','One incoming edge per nonroot and none into ROOT suffice for a dependency tree.','A disconnected cycle satisfies these counts. Each word must be reachable from ROOT.',false)
q(13,'SLP3 §20.1','What property of JetBlue’s flight → late arc breaks projectivity?','This and morning lie under that arc but are not descendants of flight. The arc crosses canceled → morning in surface order.')
q(14,'SLP3 §20.2','In arc-standard, LEFTARC removes the stack top and keeps the second item.','The top is the head. The second item leaves.',false)
q(15,'SLP3 §20.2.1','Why can’t we train an action classifier directly on the treebank’s final trees?','The classifier needs configurations paired with actions. Simulate a reference-guided oracle and record those pairs, delaying a right reduction until all dependents are attached.')
q(16,'SLP3 §20.2.4','Arc-eager can assign a head to a word before seeing all its right dependents.','A right arc pushes the dependent onto the stack. REDUCE can remove it later.',true)
q(16,'SLP3 §20.2.4','A beam of width two guarantees the best complete transition sequence.','An initially weak prefix can still be pruned. Scores accumulate across the entire history.',false)
q(17,'SLP3 §20.3','Why might a graph-based parser help on a long sentence?','A greedy transition may remove a head long before a distant dependent is processed. Global tree search scores competing attachments together and can allow nonprojective links.')
q(18,'SLP3 §20.3.1','Why may we subtract a different constant for each dependent during cycle contraction?','Every spanning tree has exactly one incoming edge per nonroot. Each total therefore drops by the same sum of constants.')
q(19,'SLP3 §20.3.3','The biaffine parser trains a single softmax over dependency labels and uses it to choose heads.','Head selection normalizes over candidate heads. A separate classifier labels decoded edges.',false)
q(20,'SLP3 §20.4','Can LAS exceed UAS when evaluated on the same tokens?','No. Every labeled match requires a correct head, while a head match alone can have a wrong label.')
q(22,'SLP3 §19.2','A generative CFG must assign each permitted string a sampling probability.','Generation here defines a language by derivability. Probabilities are extra.',false)
q(23,'SLP3 §19.3','Why can a flat treebank yield many VP productions?','Each distinct child sequence becomes a rule. Changes to adverb order or the number of PPs therefore produce separate expansions.')
q(26,'SLP3 §19.4','Converting an ε-free grammar to CNF guarantees strong equivalence.','Helpers and promoted unit exits can change tree shapes. Preserving the strings suffices for weak equivalence.',false)
q(27,'SLP3 §19.6','Where does CKY get its cubic time bound for a fixed grammar?','Two boundaries determine a span. A third index tries every possible split while previously computed children are reused.')
q(28,'SLP3 §19.6','Storing S once in the full-span cell proves that the input has a unique parse.','It proves recognition only. Multiple splits and child derivations can share that root.',false)
q(29,'SLP3 §19.5','Why can ambiguity be hard to notice in fluent text?','Several attachments can satisfy the grammar. World knowledge silently rules out unlikely interpretations such as a flying Eiffel Tower.')
q(34,'SLP3 §19.7','A neural span scorer makes structural decoding unnecessary since its independent decisions always form a tree.','Independent brackets can cross. CKY maximizes the sum under compatible splits.',false)
q(35,'SLP3 §19.8','When does a proposed constituent earn labeled PARSEVAL credit?','Both fenceposts and the non-terminal label must agree. Precision and recall divide matches by proposed and reference counts respectively.')
q(12,'SLP3 §19.9','How can a phrase tree give rise to dependency links?','Choose a head child for each constituent and pass its lexical head upward. Connect heads of the other children to that head under the chosen convention.')
