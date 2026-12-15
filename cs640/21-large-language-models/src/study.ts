import {direct} from "./views.ts"
import type {Chapter,Step,Question,XYZ} from '../../../engine/types.ts'
import {model,softmax,pct} from './model.ts'
import {el,slider} from '../../../engine/widgets.ts'

const wide:XYZ=[.23,.42,1],above:XYZ=[.14,1.4,1],front:XYZ=[.13,.52,1]
function step(title:string,source:string,terms:string,ids:string,body:string,takeaway:string,deeper:string,direction:XYZ=above,extra?:Step['extra']):Step{
  const objects=ids.split(' ').filter(Boolean)
  return {title,source,terms:terms.split(' | '),view:{ids:objects,direction,padding:objects.length?1.42:1.12},sweep:objects,body,takeaway,deeper,extra,seconds:44}
}
function temperature(host:HTMLElement){
  const display=el('div',host,'exercise')
  const show=(v:number)=>{display.textContent='SLP3 Fig. 7.17 · '+softmax([1.2,.9,.1,-.5],v).map((p,i)=>['all','the','your','that'][i]+' '+pct(p)).join('   ')}
  slider(host,'Book example · τ',1,.1,2,.1,show)
  show(1)
}
export const chapters:Chapter[]=[
{title:'Attention as routing',steps:[
step('What comes after “the”?','Slides 1–3 · SLP3 Figs. 7.1–2','Bottleneck | Bahdanau | soft alignment | next token','',
'“The fish lived in the…” could end in several ways. Follow the [prompt](ids) up to the [odds](draw). How does “fish” get a say so late in the sentence?\n\nAn RNN translator once had to squeeze the source into one fixed state. Bahdanau’s decoder could look back at all the source states each time it needed a clue.',
'Attention gives each output a fresh way to read the input.',
'This decoder trained on '+model.train.length+' short examples. Wires trace dependencies. Blue is negative, red positive. Hover a slab to read its scale. Denser ink means a larger share. Hover a cell, then click to trace inputs. Escape returns here.\n\nSLP3 Historical Notes · Graves used soft alignment for handwriting. Bahdanau used it for translation. Later work moved the lookup inside one sequence.',wide),
step('Three jobs for one vector','Slides 4–6 · SLP3 §7.1.1 · Alammar, Detail','Query | key | value | linear projections | memory networks','n0 q0 k0 v0',
'A [query](q0) asks a question. A [key](k0) determines the match. The [value](v0) carries the information you collect. Change the query and you can read the same keys and values in different proportions.',
'Queries and keys set the weights. Values get averaged.',
'Originally an RNN supplied the query. Self-attention projects all three from one sequence. For example, $q_n=\\beta_q+\\Omega_q x_n$ and similarly for k and v. No ReLU on values. Our prenorm tower normalizes the projection input first. SLP3 Historical Notes traces the names to associative memory networks.',front),
step('Whose “it” is it?','SLP3 §7.1 · Alammar, Self-Attention','Contextual vs static | coreference | word2vec | agreement | senses','v0 a00 mix0',
'The chicken didn’t cross the road because it was too… tired? Wide? One ending points to the chicken, the other to the road. At “it”, a causal [head](a00) can draw on both nouns. It can’t read the adjective yet.',
'A static embedding stays fixed. Attention builds a representation in context.',
'The book’s “keys to the cabinet” needs a plural verb despite “cabinet”. A pond suggests the shore sense of “bank”. In a full encoder Alammar’s “it” can even use “tired”. These are reading examples. This GPT learned fish sentences, so inspect its actual mixtures here.',front),
step('A match becomes a share','Slides 7–11 · SLP3 §7.1.1 · Alammar, Detail','Similarity | scaled dot product | saturation | softmax | Thinking Machines','q0 k0 s00 a00',
'Compare one query with every allowed key. Large [dot products](s00) can push softmax so close to a single winner that gradients shrink. Divide by the square root of the key width first. [Softmax](a00) turns the scores into shares that sum to one.',
'Scale before softmax. A token needn’t attend most to itself.',
'Alammar’s Thinking Machines example divides 112 and 96 by √64 to get 14 and 12. Softmax gives '+softmax([14,12]).map(pct).join(' and ')+'. In the simplified SLP3 head, the third vector compares directly with the first three vectors and averages those same vectors. Learned projections separate the jobs.',front),
step('Read down a column','Slides 6–13 · SLP3 §7.3 · Alammar, Matrix Calculation','Matrix form | weighted sum | notation | parallelism | quadratic cost','s00 a00 v0 mix0',
'Each column of the [attention grid](a00) answers one query. Read down it for the shares, multiply each [value](v0) by its share and add. One matrix multiply can compare every pair at once.',
'Parallel comparisons still cost quadratically in sequence length.',
'Slides put N tokens in columns of X with D features. Both readings use rows and write xW where slides use Ωx, often dropping the bias. Their αᵢⱼ is our a[xᵢ,xⱼ], row j of column i. Before the output projection,\n$$\\mathrm{Sa}[X]=V\\,\\mathrm{softmax}_{\\rm cols}\\!\\left(\\frac{K^TQ}{\\sqrt{d_k}}+M^T\\right).$$\nA D-wide block returns N vectors of width D.',front)
]},
{title:'Inside a transformer',steps:[
step('Trade recurrence for depth','Slides 15–18 · Alammar, A High-Level Look','Vaswani | input embeddings | stacking | parallel training | GNMT','emb x n0 a00 h0 h1',
'Vaswani’s transformer drops the recurrent step. [Dense embeddings](emb) enter once, then each [block](h0) passes along the same shape. All positions can be processed together within a layer.',
'Layers repeat a design. Each depth learns its own parameters.',
'Alammar reports improvements over Google Neural Machine Translation on specific tasks and emphasizes parallel training. The original used six encoders and six decoders, each with distinct weights. His two-level drawing simplifies the stack. Our two layers are decoder-only.',[.24,.72,1]),
step('Two ways to pay attention','Slides 18–20 · SLP3 §7.1.1 · Alammar, Many Heads','Multi-head | representation subspaces | concatenation | output projection','a00 a01 mix0 o0',
'Compare [head one](a00) with [head two](a01). Separate projections can favor different positions or relationships. In Alammar’s encoder, one head links “it” to the animal while another attends to “tired”.',
'Concatenate the head outputs, then project back to model width.',
'Each head has its own Q, K and V weights. Query and key widths must match. Value width may differ. In reading notation the concatenation has width $A d_v$ and $W^O$ maps that to $D$. The original splits 512 across eight heads. Our two use eight features each. Superimposing heads can obscure their roles.',front),
step('Which tokens can talk?','Slides 16–21 · SLP3 §7.2.1 · Alammar, Encoding','Position-wise FFN | ReLU | GLU | SwiGLU | factual associations','r0 up0 relu0 down0',
'Attention mixes tokens. Here each token goes through the same [expansion](up0), [nonlinearity](relu0) and [contraction](down0) on its own. Sharing weights across positions still lets different tokens produce different results.',
'Only attention moves information between positions inside this block.',
'Plain FFNs often expand fourfold. Most plain block weights sit here. SLP3 cites evidence for factual associations in them. A GLU multiplies a value by a gate feature by feature. SwiGLU uses $\\mathrm{Swish}_\\beta(z)=z\\sigma(\\beta z)$ on the gate branch. SLP3 reports advantages over ReLU. The extra projection often leads to narrower hidden layers.',[.1,2,1]),
step('Who ate whom?','Slides 22–25 · SLP3 §7.4 · Alammar, Order','Permutation equivariance | Π | absolute position | sinusoidal | RoPE','emb P x',
'Switch between the two “ate” examples. The man and fish trade roles. Plain unmasked self-attention without positions simply permutes its outputs when you permute the inputs. Adding a [position vector](P) tells the block where each token sits.',
'The causal mask itself supplies order information. Test both switches separately.',
'Slide 24 illustrates adding Π to V, K and Q. Our GPT follows Fig. 7.14 and adds position once before projection, as in “Janet will back the bill”. Learned absolute slots near the limit see fewer examples. Sine and cosine codes extend to unseen lengths and relate nearby positions. Tensor2Tensor joins two halves, the paper interleaves them. RoPE encodes relative position inside attention.',front),
step('Keep the old value','Slide 26 · SLP3 §7.2 · Alammar, Residuals','Residual stream | prenorm | postnorm | skip connections','x o0 add0 down0 h0',
'Inspect a [residual sum](add0). A token keeps its old state and adds what attention wrote. It does the same with the [feedforward result](down0). Each sublayer learns a change, which helps gradients travel through a deep stack.',
'The stream carries the original embedding plus accumulated writes.',
'The slides and Alammar show postnorm, normalizing after addition. This tower follows the chapter’s prenorm, normalizing both branch inputs, then once at the stack exit.\n$$O=X+\\mathrm{MHA}(\\mathrm{LN}(X))$$ $$H=O+\\mathrm{FFN}(\\mathrm{LN}(O))$$\nLower levels represent the current token. Higher levels increasingly anticipate its successor.',front),
step('Normalize what, exactly?','Slides 26–27 · SLP3 §7.2.2','LayerNorm | gain and shift | RMSNorm | gradient stability','x n0 n0.weight n0.bias',
'Pick one [normalized cell](n0). The highlighted inputs come from a single token. Standardizing its features controls extreme values and helps keep training stable. A learned gain and offset then adjust each feature.',
'LayerNorm uses features within one token. RMSNorm skips mean centering.',
'Before the learned affine step the ideal standardized vector has zero mean and unit variance. Here ε provides stability.\n$$\\gamma\\odot\\frac{x-\\mu}{\\sqrt{\\sigma^2+\\epsilon}}+\\beta$$\nRMSNorm divides by the square root of the mean squared feature value.',front)
]},
{title:'Three architectures',steps:[
step('Who sees what?','Slides 29–31 · Alammar, Decoder Side','Encoder–decoder | translation | summarization | question answering','enc dec cross',
'These grids show access rules. In translation the [encoder](enc) sees the whole source. The [decoder](dec) has only the target prefix. It can consult the full source through [cross-attention](cross) to generate a translation, summary or answer.',
'Encoder–decoder takes a source and prior outputs and generates a target sequence.',
'Cells with more ink are permitted query–key pairs. The cross grid shows up to three target positions against the current source. These are binary masks for comparison. The tower itself implements the decoder-only case.'),
step('Where does the query start?','Slide 32 · Alammar, Decoder Side','Cross-attention | encoder memory | target prefix | EOS','dec cross enc',
'The decoder asks what it needs using its own [target state](dec). The top [encoder output](enc) supplies keys and values to every decoder layer. The [lookup](cross) sits between masked self-attention and the feedforward network.',
'Cross-attention takes Q from the decoder and K, V from the encoder.',
'Embed and position generated tokens at the bottom of the decoder. The source stays fixed while the target grows until an end symbol. Q, K and V in self-attention instead come from one sequence.',[.35,2,1]),
step('Fill the blank','Slide 33 · SLP3 §7.1 & Historical Notes','BERT | encoder-only | bidirectional | masked language modeling | classification','enc',
'Hide one word in a sentence. BERT can use evidence on both sides to recover it. An [encoder](enc) returns a contextual vector at every input position. A classifier can turn those vectors into a label.',
'Masking a word for BERT and masking future attention for GPT are different operations.',
'BERT learns from masked token prediction. A prediction head can score vocabulary items at a blank even though this encoder is not the standard left-to-right generator. The access grid depicts the sequence after corruption.',[.12,2,1]),
step('Grow a single prefix','Slides 34–36 · SLP3 §§7.5–6','Decoder-only | GPT | causal self-attention | diffusion | RNN','dec a00 a01',
'A decoder-only model treats input and generated output as one growing sequence. Each [query](a00) can use itself and earlier tokens. Append “blue” from the default prediction strip and watch the candidates change.',
'A causal decoder maps a prefix to next-token probabilities for generation.',
'The lecture uses “language model” mainly for generative decoders. It mentions attempts to scale recurrent models despite their bottleneck, and diffusion research aiming for faster generation at similar quality. The access grid stays causal even when you disable the model mask for comparison.',front)
]},
{title:'From text to scores',steps:[
step('How big is a piece?','Slides 37–41 · SLP3 §7.4','Bits | bytes | characters | words | sentences | BPE | SentencePiece','ids',
'Try the misspelled “fisch” example. Bytes can spell anything, but take many steps. Whole words carry more meaning, yet even a huge vocabulary misses new spellings. [Tokens](ids) keep a byte fallback and merge frequent pieces.',
'Common long tokens save generation steps without closing the vocabulary to new words.',
'Bits, bytes, characters, words and even sentences are possible units. Here byte-pair encoding learns the most frequent adjacent pair inside each piece, merges it, then repeats. The dot marks a space. Inspect an ID to see its final merge. SLP3 also names SentencePiece. Only the last '+model.context+' tokens fit here. BOS starts a sequence.'),
step('Pick a column of E','Slide 42 · SLP3 §7.4 · Alammar, Tensors','Embedding lookup | one-hot | Ωₑ T | learned similarity','ids E.weight emb',
'Click a [token vector](emb). Its ID selects one entry per feature in [the table](E.weight). A one-hot vector would pick exactly the same column. Training can bring tokens used in similar contexts closer together.',
'An ID is an address. Its dense embedding is a learned vector of model width.',
'Use $\\Omega_e T$ in slide orientation. The book stores $E$ as vocabulary rows and multiplies one-hot rows by E. Its example assigns “Thanks” index 5 and selects row 5. Vocabulary V and the attention values V are different. The first embedding is static until context enters.',front),
step('Multiply the guesses','Slides 43–45 · SLP3 §7.7.1','GPT-3 | chain rule | likelihood | autoregressive factorization','ids loss',
'Load “It takes great courage…” and look at the [surprise](loss) on the right. The probability of the [observed sequence](observed) is the product of each token’s probability given its true prefix. Each bar measures a single factor on a negative log scale.',
'Autoregressive factorization conditions on all available earlier tokens.',
'$$P(t_1,\\ldots,t_N)=P(t_1)\\prod_{n=2}^N P(t_n\\mid t_{<n})$$\nThe first prediction uses BOS here. The display height compresses loss with log(1 + loss). “Autoregressive” refers to conditioning on prior choices, without assuming a linear time-series model.',[.17,.6,1]),
step('Turn features into odds','Slide 46 · SLP3 §7.5 · Alammar, Final Linear','Unembedding | weight tying | language modeling head | logits | softmax','final u prob draw',
'Try “Thanks for all the”. The [final state](final) scores every possible token, even an unlikely one. [Logits](u) can be negative. Softmax gives positive [probabilities](prob) summing to one before cutoffs.',
'The language modeling head scores the vocabulary. Attention heads mix context.',
'The same table learns both jobs. In the book’s row notation, $U=E^T$, $u=h_N^L E^T$ after final normalization and $y=\\mathrm{softmax}(u)$. Alammar illustrates 10,000 scores. This GPT has '+(258+model.merges.length)+'. The wide tables put vocabulary across and positions down. In generation only the last position is needed.',front)
]},
{title:'How training works',steps:[
step('The text supplies the labels','Slide 47 · SLP3 §7.7, Fig. 7.22 · HW10','Self-supervision | pretraining data | teacher forcing | shifted targets','prob loss train',
'Pretraining mixes large web crawls with higher-quality text. Tokenize it and shift by one. “So long and thanks for” predicts “long and thanks for all”. Even after a bad guess, the next [training target](target) is scored using the true history.',
'Teacher forcing uses the correct prefix. Ordinary text supplies its own labels.',
'SLP3 Historical Notes · Rosenfeld used distant n-grams and trigger pairs. LSA compressed term-document counts with SVD. Bengio learned embeddings jointly with prediction. Mikolov’s RNN beat strong five-grams and simplification led to word2vec.\n\nThe context window determines accessible tokens. The batch collects positions for an update. Short documents can be packed with end-of-text separators. Real runs can use trillions of tokens. Here the chart covers the entire small corpus. Prefix bars score your typed sequence, excluding its last unobserved continuation.',front),
step('Why can’t it cheat?','Slide 48 · SLP3 §7.3 & Ex. 7.2 · Alammar, Decoder','Causal mask | diagonal | negative infinity | parallel targets','s00 a00 a01',
'All answers are already present during training. Switch “Causal mask” off and compare the [attention triangle](a00). A position could now read its own target. Mask every layer to score all positions together without that leak.',
'Use negative infinity before softmax. A zero logit still gets positive weight.',
'We keep the diagonal because the target is shifted. Book queries are rows, so its mask blocks the upper triangle. Here queries are columns, so future keys lie below the diagonal. Adding zero changes nothing. Replacing a score by zero still gives $e^0=1$, whereas $e^{-\\infty}=0$. Generation must wait for each chosen token. Restore the mask afterwards.'),
step('Which mistake hurts most?','SLP3 §7.7 · Alammar, Recap & Loss','Cross-entropy | backpropagation | gradient descent | one-hot targets | KL','loss train test',
'Compare update zero and update 500 in the controls. The [training loss](train) falls as gradients adjust the whole model, including embeddings. Only the probability of the true next token enters its loss. A confident mistake costs more. The curves show the full run.',
'Average the negative log probabilities, then backpropagate through all weights.',
'$$L_t=-\\sum_w y_t[w]\\ln\\hat y_t[w]$$ $$=-\\ln\\hat y_t[t_{t+1}]$$\nAlammar maps merci to thanks. In [a, am, i, thanks, student, EOS], “am” has only the second slot on. For je suis étudiant the successive peaks should be i, am, a, student, EOS. His subtraction intuition fits the logit gradient ŷ − y. Cross-entropy differs from KL by target entropy.',[.2,.4,1]),
step('Can it handle new text?','SLP3 §7.7.1 · Ex. 7.3–4 · Alammar, Loss','Perplexity | geometric mean | nats | held-out | evaluation | MMLU','train test',
'The [training curve](train) can improve while [held-out loss](test) gets worse. A memorized translation proves little. Raw likelihood also shrinks with length, so compare per-token surprise on unseen text using the same tokenizer.',
'Lower perplexity means better prediction on comparable data. It doesn’t measure every task.',
'With natural logs, mean cross-entropy is in nats. Taking logs turns the product into a sum, so\n$$\\mathrm{PPL}=\\left(\\prod_t p_t\\right)^{-1/T}=e^{\\overline{L}}.$$\nFor “It was a dream”, the book gives 0.0001, 0.0002, 0.000005 and 0.0000001. Their product is $10^{-20}$ and perplexity is '+Math.round(Math.pow(.0001*.0002*.000005*.0000001,-.25)).toLocaleString('en-US')+'. Tokenization changes both events and length. QA uses tests like MMLU. Translation, retrieval and speech also need their own measures.',[.35,.88,1])
]},
{title:'Choosing a continuation',steps:[
step('Choose or draw?','SLP3 §§7.6.1–2 · Figs. 7.17–19','Greedy | argmax | multinomial sampling | long tail | EOS','draw tail',
'Reset the controls. Greedy always takes the [highest bar](draw), which can make text repetitive. Sample instead and an unlikely word sometimes wins. Together, many tiny chances in the [tail](tail) can add up.',
'A local winner needn’t start the most probable sequence.',
'The book’s four logits for all, the, your, that are 1.2, 0.9, 0.1, −0.5. Greedy picks all while the illustrated sample picks the. Draw, append and repeat to EOS or a length limit. The method goes back to Shannon and to Miller and Selfridge. Our strip shows the top five candidates. The tower splits ranks one through eight from the rest.',front),
step('Keep two futures alive','Alammar, Loss Function · SLP3 §7.6.1','Beam search | cumulative scores | beam size | top beams','draw prob',
'Suppose a translation could begin with “I” or “a”. Beam search keeps promising [partial translations](beam0), [extends each](beam1) and [prunes](beam2) by the score of the whole prefix. A weaker first word can still win later.',
'Beam width controls live hypotheses. The return count controls final results.',
'∎ means EOS. Alammar keeps two partial translations and returns two. With a source constraining the answer, search can help. The tower shows the top two extensions of each live prefix under the raw model. No lower extension can enter a width-two beam. Sample itself makes one draw.',front),
step('Cool the distribution','SLP3 §7.6.3 · Figs. 7.20–21 · Ex. 7.5','Temperature τ | quality and diversity | uniform limit','u draw',
'Lower τ in the controls and watch the [winner](draw) pull away. Heating flattens the odds. Cooler choices often improve coherence at the cost of diversity. The second slider repeats the book’s four-word example separately.',
'Divide logits by temperature before softmax. The ranking stays the same.',
'$$P(i)=\\frac{e^{u_i/\\tau}}{\\sum_j e^{u_j/\\tau}}$$\nOdds change as $e^{(u_i-u_j)/\\tau}$. At one you recover the original probabilities. Near zero the unique winner takes all, with exact ties sharing mass. At very high temperature the four finite scores approach quarters. Like a hot physical system, more states become accessible.',front,temperature),
step('A count or a mass?','SLP3 §7.6.4 · Eq. 7.52','Top-k | top-p | nucleus sampling | renormalization | Holtzman','draw tail',
'Set k to one. There’s your greedy decoder. Now reopen k and lower p. Nucleus sampling keeps the shortest ranked prefix whose total reaches p, including the token that crosses it. Compare the [survivors](draw) after “the” and after “blue”.',
'Top-k fixes a count. Top-p adapts the count to confidence. Both renormalize.',
'A fixed set of ten words might capture almost everything in one context and very little in another. Here we apply temperature first, truncate at k, normalize that pool, then take its top-p nucleus and normalize again. Sampling from the survivors still favors higher probabilities.',front)
]},
{title:'Scale and prompting',steps:[
step('What can we reuse?','SLP3 §7.8 · Fig. 7.23','KV cache | inference | grouped-query attention | quantization | mixture of experts','q1 k1 v1 s10',
'Append one token with the causal mask on. Earlier [keys](k1) and [values](v1) can’t depend on it. Cache them per layer, append the new pair and compare just the new [query](q1) with all keys.',
'A KV cache spends memory to save recomputation. Generation stays sequential.',
'At step four reuse the first three key–value pairs and form a single score column here, a row in SLP3. The map recomputes the full trace for inspection. Cache equivalence assumes an unchanged prefix and positions, before the window slides. The chapter also names mixture of experts, grouped-query attention and quantization as efficiency techniques.',front),
step('Where do the weights go?','SLP3 §7.8 · Fig. 7.24 · Ex. 7.1','Model scale | context length | attention cost | parameter count | n-grams','up0.weight down0.weight q0.weight k0.weight v0.weight o0.weight',
'The wide [feedforward tables](up0.weight) hold more weights per block than attention. Increasing depth adds blocks. Increasing width enlarges both sides of big matrices. Extending context is different again. It adds token pairs to compare.',
'At fixed model width, splitting into more narrow heads needn’t add parameters.',
'For $d_k=d_v=D/A$, Q, K, V and output use $4D^2$ weights. Two FFN maps use $8D^2$. A plain stack is roughly $12LD^2$ before biases, norms and embeddings. This whole toy has '+model.count.toLocaleString('en-US')+' parameters. SLP3’s approximate GPT-3 has 96 layers and 175 billion parameters. Gating and shared projections change the estimate. N-grams use just n − 1 previous tokens. Extended transformer windows can reach millions.',front),
step('Change the examples, freeze the model','HW10 T/F 5 · SLP3 Historical Notes','Prompting | in-context learning | few-shot | zero-shot | fine-tuning | foundation models','ids draw',
'Reset. Under Examples, pick “red=A sea=B red=” and then swap A and B. The preferred [answer](draw) flips. Compare the raw bars for [A first](demoA) and [B first](demoB). Both prompts were held out. Only the [context](ids) changed. Related patterns were in training.',
'In-context learning can improve performance without a gradient update.',
'The toy illustrates a learned pattern, not general instruction following. Zero-shot uses no task demonstrations. SLP3 reports GPT-2 zero-shot summarization and QA. Fine-tuning changes weights. Earlier ELMo adapted a pretrained bidirectional LSTM, froze it and added task heads. Foundation models extend the idea to speech, vision and genetics.',wide),
step('Confident and wrong','HW10 T/F 6 · Practice 5 Problem 1 · SLP3 §7.7','Hallucination | alignment | user interests | post-training | truth','prob draw loss',
'Try typing a factual question. Our [distribution](prob) still has a winner even though the training sentences can’t answer it. Predicting plausible text can produce a false statement. That’s hallucination. Cooling the sampler can make the same error more confidently.',
'Pretraining rewards predicting the text. Serving a user’s goals and telling the truth require more.',
'Web text reflects many authors and purposes. A likely continuation may repeat a misconception or continue a question instead of helping. Post-training can target instruction following and preferences. Neither fluency nor a low prediction loss certifies a particular claim.',front)
]}
]

const official='Worked answer, not the official key'
function item(source:string,step:string,prompt:string,answer:string,truth?:boolean):Question{
  const his=/^(HW10|Practice 5)/.test(source)
  return {source:his?'Instructor · '+source:source+' · Original practice',step,prompt,answer,truth,attribution:his?official:undefined}
}
export const questions=[
item('HW10 T/F 3','The text supplies the labels','Under teacher forcing, at each decoder step the model is fed its own predicted word from the previous step rather than the correct word.','Training supplies the true prefix even when the previous prediction was wrong.',false),
item('HW10 T/F 4','Fill the blank','Encoder models like BERT are generative models used to generate text, whereas decoder models are used only to produce a vector representation of each token.','The roles are reversed. BERT encodes a visible sequence. A causal decoder predicts tokens to extend a prefix.',false),
item('HW10 T/F 5','Change the examples, freeze the model',"In-context learning, the learning that happens during prompting, improves performance without any gradient-based updates to the model's underlying parameters.",'The examples change the context while weights stay fixed. Improvement is possible, never guaranteed on every prompt.',true),
item('HW10 T/F 6','Confident and wrong','Hallucination is when a language model generates false statements, and it arises because the training algorithms make the model produce predictable, coherent text without any way to enforce that the text is correct or true.','For ordinary next-token pretraining, a plausible continuation can be false. The prediction objective has no truth constraint.',true),
item('HW10 Problem 2','The text supplies the labels','How are large language models trained in a self-supervised way before post-training? Specifically, a. What kinds of data are used? b. How is that data used in training examples?','Use large collections of ordinary text such as web crawls supplemented by higher-quality sources. Each true prefix predicts the next token already in the text, so external labels are unnecessary. Minimize average next-token cross-entropy by backpropagation.'),
item('HW10 Problem 3','Who sees what?','Name the three language-model architectures and describe what each takes as input, produces as output, and is typically used for.','Encoder–decoder maps a full source and a target prefix to a target sequence, as in translation. Encoder-only maps visible text to contextual vectors for classification or filling blanks. Decoder-only maps a prefix to next-token probabilities and repeats for generation.'),
item('Practice 5 Problem 1','Confident and wrong','Why are language models not aligned with their users’ interests before post-training?','They learn to predict what follows in a mixed corpus whose authors have many different goals. A likely continuation may ignore a request or repeat falsehoods because the objective supplies no direct reward for helping this user.'),
item('SLP3 §7.1','Whose “it” is it?','The causal representation at “it” can already use the later word “wide” to select the road.','That adjective is still in the future. A bidirectional encoder could use it.',false),
item('Alammar · Detail','Three jobs for one vector','Which vectors determine attention weights, and which ones are combined?','A query scores each key and softmax normalizes the scores. The resulting shares weight the corresponding values.'),
item('SLP3 §7.1.1','A match becomes a share','Why divide a query–key dot product by the square root of its width?','Large scores can saturate softmax and weaken gradients. Scaling the scores before normalization helps keep training stable.'),
item('Alammar · Many Heads','Two ways to pay attention','Every head uses the same learned query matrix but a different softmax temperature.','Heads have separate learned projections and can specialize in different relationships.',false),
item('Alammar · Encoding','Which tokens can talk?','The same feedforward weights operate independently at each position within a layer.','Each position uses that layer’s FFN. A different layer can learn different weights.',true),
item('SLP3 §7.2','Normalize what, exactly?','LayerNorm estimates its mean by pooling all token positions in a batch.','It normalizes the features of one token at a time.',false),
item('Alammar · Residuals / SLP3 §7.2','Keep the old value','How does the chapter’s order of normalization differ from the original transformer?','The original normalizes after a residual addition. The chapter normalizes each branch input before the operation and applies one more norm at the stack exit.'),
item('SLP3 §7.4','Who ate whom?','Why might the last rows of a learned absolute position table be poorly trained?','Few examples reach the end of the window. Fixed sinusoidal codes can be evaluated even at unseen lengths.'),
item('Alammar · Decoder Side','Where does the query start?','In encoder–decoder attention the top encoder provides the queries and the decoder supplies the values.','Decoder queries address encoder keys and retrieve encoder values.',false),
item('SLP3 §7.5','Turn features into odds','Weight tying lets one parameter table serve as both embedding and unembedding.','The input looks up a vector. The output uses the same entries in the reverse orientation to score candidates.',true),
item('SLP3 §7.3','Why can’t it cheat?','Why can pretraining score positions together while generation has to proceed one choice at a time?','Training already has all true prefixes and a causal mask prevents access to future targets. Generation must first choose a token to know the next prefix.'),
item('SLP3 Ex. 7.2','Why can’t it cheat?','Replacing every future logit with zero gives future tokens exactly zero probability.','Zero exponentiates to one. Negative infinity exponentiates to zero.',false),
item('Alammar · Loss','Can it handle new text?','Producing the right translation for a sentence seen during training establishes that the model generalizes.','It may have memorized the pair. Evaluate on unseen examples.',false),
item('SLP3 §7.7.1','Can it handle new text?','Why is lower perplexity hard to interpret across tokenizers?','Changing the tokenizer changes the prediction events and the token count used for normalization. A fair comparison uses the same tokenizer on comparable unseen text.'),
item('SLP3 §7.6','Choose or draw?','Why can unrestricted random sampling go wrong even when each odd token is very unlikely?','The rare tokens can carry considerable total mass. Repeated draws can therefore introduce unlikely continuations surprisingly often.'),
item('Alammar · Loss','Keep two futures alive','A beam size of two forces a decoder to return two translations.','Beam width counts retained partial hypotheses. The requested number of final results is separate.',false),
item('SLP3 §7.6.3','Cool the distribution','Raising a positive temperature flattens a nonuniform distribution without changing the order of its logits.','Dividing by the same positive number preserves order while shrinking gaps as the temperature rises.',true),
item('SLP3 §7.6.4','A count or a mass?','Does a fixed top-p threshold keep the same number of candidates at every step?','No. A sharp distribution may reach the threshold in one candidate, while a flat distribution needs many. Renormalize after truncation.'),
item('SLP3 §7.8','What can we reuse?','What is the cost of a KV cache, and why are its entries safe to reuse?','Stored keys and values consume memory. With fixed positions and causal masking, appending a token cannot change the earlier states that produced them.'),
item('SLP3 Ex. 7.1','Where do the weights go?','Doubling the head count necessarily doubles the number of attention weights at fixed width.','Halving each head’s width can keep the total projection size unchanged.',false),
item('Alammar · Order','Who ate whom?','The paper and Tensor2Tensor both put all sine dimensions before all cosine dimensions.','The implementation described by Alammar joins halves. The original paper interleaves the two signals.',false)
]
direct(chapters)
