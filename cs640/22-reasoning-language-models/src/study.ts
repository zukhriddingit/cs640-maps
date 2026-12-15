import type {Chapter,Step,View} from '../../../engine/types.ts'
import {overview,shot} from './architecture.ts'
export {overview}
const chapters:Chapter[]=[]
export {chapters}
function chapter(title:string){chapters.push({title,steps:[]})}
function step(title:string,source:string,terms:string,objects:string,body:string,takeaway:string,deeper:string){
  const ids=objects.split(' ')
  const view:View=objects==='*'?overview:shot(ids)
  const s:Step={title,source,terms:terms.split(' | '),view,body,takeaway,deeper,seconds:41,
    sweep:objects==='*'?['base','demo','sft','rank','scores','policy','moves','direct','greedy','lane0','lane1','lane2','lane3','vote','rule','warm','teacher','student']:ids}
  chapters.at(-1)!.steps.push(s)
}
const braid='start lane0 lane1 lane2 lane3 vote'
const split='moves direct greedy truth'
chapter('Learning to help')
step('Still heads up?','Slides 1–3 · Wei §5','Coin flip | autoregressive generation | next token | map key','*',
'Start with heads. Flip, skip, flip, skip. The [direct answer](direct) takes one guess. The [braid](lane1) makes a guess after every move. Its strands meet at a [vote](vote). Which would you trust?\n\nChange a move below. Every new token becomes part of the input for the next guess.',
'A language model predicts continuations. We still need a way to judge them.',
'The slide feeds “blue” back into “The fish lived in the…” before predicting “sea”. Here a tiny recurrent model reads F for flip and S for skip. H is heads, T is tails. The model saw all 16 inputs in training. It illustrates mechanics, not generalization.\n\nBehind the braid sit instruction tuning and Wei’s evidence. Across the front are pure RL, SFT with RL and distillation. The miniature keeps your place. Click a cell for inputs, Escape to return.')
step('A likely reply can fail','Slide 4 · OpenAI opening · Practice 5 P1','Pretraining | alignment | imitation | hallucination | user intent','base demo',
'Ask for an answer. In this tiny [corpus](base), A explains, B answers briefly, C echoes the question and D continues a story. D is common. Is it helpful?\n\nInternet text mixes facts, fiction, mistakes and harmful views. Predicting it rewards copying those patterns.',
'Pretraining has no direct objective for serving this user safely and truthfully.',
'Count the replies to one repeated request. Maximum likelihood gives $p_i=n_i/\\sum_j n_j$. The [demonstrations](demo) use the same four choices with different targets. These are synthetic examples. OpenAI notes that careful prompting can already elicit useful behavior.')
step('Who supplies the target?','Slides 5–7 · OpenAI Methods, A–B','InstructGPT | demonstrations | supervised fine-tuning | SFT | answer-only loss','mask demo sft',
'OpenAI asked people to write useful replies to real customer prompts. During supervised fine-tuning the model reads the [whole example](mask). Only answer tokens count toward the loss.\n\nThe [policy](sft) learns to imitate these [demonstrations](demo). Try starting from zero updates.',
'SFT learns what to say from examples of desired behavior.',
'For a prompt x and reply y, minimize $-\\sum_t\\log p(y_t\\mid x,y_{<t})$. The mask shows a two-flip example. The live categorical fit treats each complete reply as one action.\n\nEarlier Playground prompts were stripped of identifying information. InstructGPT became an API default in 2022. The deployed update reused the feedback with a slightly different recipe.')
step('A habit in the data','Slide 8 · OpenAI Results','Style transfer | delve | data distribution | FLAN | T0','demo base sft',
'Move the slider toward detailed A or brief B. The [model](sft) picks up style along with the answer. “Delve” was the lecturer’s anecdote about this effect.\n\nOn customer requests, labelers favored InstructGPT over FLAN and T0, which learned mostly from academic tasks.',
'Success depends on which requests and replies the training data represent.',
'The local [targets](demo) split nine demonstrations between A and B. One echo remains. At zero SFT steps the [base](base) stays put. The customer comparison is evidence of a distribution mismatch, not a universal ranking.')
step('Rank four replies','Slide 9 · OpenAI Methods','Reward modeling | binary comparisons | ranking | preference | sigmoid | cross-entropy','rank scores pairs',
'Writing a great answer is hard. Which of two would you keep? On a larger prompt pool, people ranked model replies. Change the [order](rank). One list of four gives six [comparisons](pairs).\n\nA reward model learns a [score](scores) for each reply. Only score differences decide the predicted winner.',
'Demonstrations train the policy. Comparisons train the reward model.',
'Slide 9 sorts K = 4 to 9 SFT outputs on separate prompts. Often a smaller LM gets a scalar head. For preferred $y_w$ over $y_l$ the predicted chance is $\\sigma(r_\\theta(x,y_w)-r_\\theta(x,y_l))$. Minimize the mean negative log chance over $\\binom K2$ pairs. The lab fits four scalar parameters. Adding the same constant to every score changes nothing.')
chapter('What reward buys')
step('Who grades the next draw?','Slide 10 · OpenAI Methods · Practice 5 T/F 1','RLHF | reinforcement learning from human feedback | PPO | policy gradient','sft scores policy batch',
'Start from [SFT](sft), sample replies to new prompts, then let the [reward model](scores) grade them. PPO changes the [policy](policy) to favor better draws. Advance a round and inspect the new [batch](batch).\n\nThe human work happened upstream. Nobody has to grade each new sample.',
'InstructGPT used SFT, a preference model and reinforcement learning.',
'Proximal policy optimization limits incentives for large jumps. The toy repeats one request and draws 32 replies per round. It centers rewards on their policy mean. Each batch gets four updates with likelihood ratios clipped in the objective at 0.8 and 1.2. The numbers are local settings. The reward scores stay fixed during PPO.')
step('The smaller model wins','OpenAI Results & Methods, note C','1.3B vs 175B | TruthfulQA | RealToxicityPrompts | quality ratings | elicitation','base sft policy',
'Across both API prompt pools, labelers preferred 1.3B InstructGPT to 175B GPT-3. An instruction prefix didn’t close the gap. Compare [imitation](sft) with [preference training](policy) here.\n\nInstructGPT copied fewer falsehoods, hallucinated less in human reviews and reduced toxicity modestly.',
'A preference win on user tasks says more than parameter count alone.',
'OpenAI’s 1–7 quality ratings favored InstructGPT over plain, prompted and supervised baselines. Under 2% of pretraining data and compute went into tuning, suggesting elicitation of existing skills. TruthfulQA tested imitative falsehoods, RealToxicityPrompts tested toxic continuation. Several rare harms showed no significant improvement. Our bars are local reply odds, not those ratings.')
step('The alignment tax','OpenAI Methods & note D','Academic regression | pretraining replay | KL penalty | log likelihood','plain mixed',
'Optimizing customer preference hurt some academic tasks. OpenAI mixed a little original text into RL and trained on it with ordinary log likelihood. This preserved much of the gain and reduced the tax.\n\nCompare [PPO alone](plain) and [replay](mixed). Lower means less surprise on the old corpus.',
'Keep practicing the old task while learning the new one.',
'OpenAI found replay more effective than simply increasing a KL penalty. Some scores surpassed GPT-3. Here both tracks show $-\\sum_i p_{base}(i)\\log p_{policy}(i)$ across rounds. The slider weights the auxiliary gradient, not a fraction of examples. Labels report loss at the chosen round. This toy measures retention, not academic performance.')
step('Rewarding echoes','Slide 11 · OpenAI Generalizing, E','Held-out labelers | overfitting | proxy | sycophancy | Asimov','rank scores policy',
'Asimov’s robot tells people what they want to hear. Rank [echo C](rank) first. Will [PPO](policy) learn that habit?\n\nHeld-out judges also preferred InstructGPT. Reward models trained on one group predicted another’s preferences.',
'Agreement argues against memorization. Other groups may still disagree.',
'Screened labelers, researcher guidance, API policies and customers all shape the objective. Held-out judges came from similar recruiting pools without the same screening. A learned [proxy](scores) can faithfully reproduce a narrow preference.')
step('Whose preference counts?','OpenAI Limitations & opening','English bias | disagreement | refusal | misuse | deployment | minority interests','rank pairs',
'Two judges can disagree about [the same replies](rank). An English-speaking average can miss the interests of the people most affected. They may deserve more weight.\n\nBetter obedience can also make harmful requests easier to carry out. Sometimes a good assistant should refuse.',
'Preference tuning leaves value choices and deployment risks unresolved.',
'Change the ranking and check which reply wins each [pair](pairs). The toy represents one judge at a time. OpenAI discusses conditioning on particular populations, inclusive decisions, application review, filters and monitoring. Hallucinations and bias persist. Related approaches include curated demonstrations, pretraining filters, control tokens and generation steering.')
step('Confidence is a promise','Slides 13–14 · GPT-4 report Fig. 8','Calibration | reliability | expected calibration error | ECE | MMLU','conf hits',
'Of answers given with 80% confidence, about eight in ten should be right. Push [confidence](conf) up while the [outcomes](hits) stay fixed. The gap grows even though accuracy hasn’t changed.\n\nGPT-4’s reported calibration got worse after post-training on the illustrated MMLU subset.',
'Calibration asks whether stated confidence matches observed frequency.',
'Slide 14 reports ECE 0.007 before and 0.074 after PPO. The toy uses nine equal cohorts of 100 synthetic trials. ECE is the mean absolute gap between each cohort’s confidence and hit rate. This intervention isolates confidence. It does not reproduce GPT-4 training.')
chapter('Putting steps before answers')
step('Where did the three go?','Slide 15 · Wei Fig. 1, §§1–2','Chain-of-thought prompting | few-shot triples | exemplars | standard prompting','apples greedy',
'The cafeteria starts with 23 apples, uses 20 and buys six. Wei’s direct example says 27. Write down [three left](apples) first and the last calculation becomes easy.\n\nThe demonstration changed too. Roger’s five balls plus two cans of three now comes with the steps leading to eleven.',
'CoT examples show input, intermediate work and output, in that order.',
'The [coin trace](greedy) uses the same principle with symbols. Natural language lets the model decompose many kinds of tasks. Jane has ten flowers after giving two away, then gives three and has seven. More steps can buy more computation. A written trace may help debugging even when it fails to reveal the actual computation.')
step('Same model, different prefix','Wei §§1–3, 6–8 · Practice 5 T/F 2','Checkpoint | in-context learning | prompting vs fine-tuning | frozen weights',split,
'One solved example shows flip then skip. The [direct prompt](direct) shows just T. The [worked prompt](greedy) shows T then T. Both read your [moves](moves).\n\nChange a move. The same weights predict the answer both ways. Compare with the [exact states](truth).',
'CoT prompting needs no new checkpoint or gradient update per task.',
'The prefix is FS?T| or FS?TT| followed by your moves and a question mark. A 12-unit GRU trained on both formats predicts H or T. Here the last state is the answer. Wei used off-the-shelf LMs with natural-language steps. Large rationale datasets are expensive. Synthetic data and zero-shot cues are alternatives. Direct prompting only gives a lower bound on capability.')
step('A change of scale','Wei §§3.1–2 · Tables 1–2 · Fig. 2','Emergence | PaLM | GSM8K | greedy decoding | scale | Codex | AQuA','scale',
'Compare [PaLM](scale) directly with CoT. In pairs, direct is on top. On hard word problems the smallest model loses ground. The largest jumps past even a fine-tuned GPT-3 with a verifier.\n\nWei used greedy decoding. A vote wasn’t needed for this result.',
'Small-model trends can miss large-model gains. There is no magic cutoff.',
'Eight hand-written examples served GSM8K, SVAMP, ASDiv and MAWPS. Multiple-choice AQuA used four different demonstrations. LaMDA averaged five shuffled orders. Most others used one. The paper also tested GPT-3 variants, UL2 and Codex. Figure 2 rounds PaLM to 18% → 57%, above the prior 55%. Table 1’s later Codex row is stronger still. Small models can lose symbols, repeat or fail to finish.')
step('Where is there room to improve?','Wei Table 3 · A.1, A.3 · Figs. 9–10','MAWPS | SingleOp | SingleEq | AddSub | MultiArith | error repair | training compute','easy fix',
'Compare one operation with [multiple steps](easy) on the top shelf. PaLM already handled simple cases. The big gain came on MultiArith.\n\nIn a separate [audit](fix), scaling up often recovered a missing step. Forgetting the tip on a grocery order is different from misunderstanding the whole question.',
'Look for a strong model, a multistep task and a flat direct scaling curve.',
'MAWPS columns are SingleOp, SingleEq, AddSub and MultiArith. Top is direct. The lower grid shows 62B errors over 540B repairs. Compute changes with scale too. Four feet of wire make eight six-inch pieces. A 30-mile return at six mph takes five hours. Adding the omitted four-dollar tip makes 57. Four schools sending two teams of six send 48 people.')
step('Do dots work too?','Wei §3.3 · Fig. 5 · Tables 6–7 · A.4','Ablations | equation only | variable compute | reasoning after answer | natural language explanations','control',
'Try an equation, a string of dots or the reasoning after the answer. On GSM8K (top) and MAWPS (bottom), none catches [steps first](control). Equations help on MAWPS. Dots buy time. Later words can’t change an earlier answer.',
'Extra length alone fails to explain the gain. Order and useful content matter.',
'Base, equation, dots matching the equation’s character count, answer first, full CoT. Equations help on easier mappings. Mike scores four points in twenty minutes, then 25% more. Apply the increase to four points, not twenty minutes. Four plus five gives nine. Dots and delayed reasoning also lag on dates, sports, robot plans, letters and coins.')
step('One magic wording?','Wei §3.4 · A.2, D.3, H · Figs. 6 & 11','Robustness | annotators | prompt engineering | exemplar order and count','control author',
'Three authors, a short style (S) and three sets of crowd examples all beat the [direct baseline](control) on GSM8K. The [scores](author) still vary. For coin flips, even order mattered when labels clustered.',
'Broad robustness leaves room for prompt sensitivity and task-specific failures.',
'Gains usually survived changing example counts. Doubling ordinary examples failed to close the gap. Crowd examples transferred across arithmetic sets. One author split two gifts into successive additions where another multiplied. Only one of three authors solved a five-item reversal by prompting. Automated generation and validation were suggested. Model transfer also varied.')

chapter('Evidence and errors')
step('Can a pear float?','Wei §4 · Figs. 3, 7 · Table 4 · F, G','CSQA | StrategyQA | BIG-bench dates and sports | SayCan | commonsense','common',
'The pear example links density to floating. That bridge is useful for multi-hop StrategyQA. For ordinary CSQA, [PaLM](common) gained little. Pairs show direct above worked.\n\nA robot plan can sound fine and still fail. The SayCan robot promised Sprite when none was in the room.',
'Language can connect facts, dates and actions. Check premises against the world.',
'Columns show CSQA, StrategyQA, dates, sports plausibility and SayCan. StrategyQA beat the previous best and sports beat an unaided enthusiast. The grid follows Table 4 where §4 gives a different StrategyQA figure. GPT-3 lost on the first two. Training examples supplied the QA prompts. BIG-bench held out ten items. SayCan uses find, pick, find destination, put and done within a fixed inventory.')
step('Two turns, four moves','Wei §5 · Fig. 8 · Table 5 · F–G','Symbolic reasoning | length generalization | OOD | last letter concatenation | state tracking','symbol truth',
'Take the last letters of Amy Brown. You get “yn”. Try four words instead. Or track [four turns](truth) after seeing a two-turn demonstration.\n\nWei tested both. On [longer inputs](symbol), large models with CoT retained much more skill. They still slipped.',
'Length transfer means more steps at test time. It can be partial.',
'L2 to L4 are last letters, C2 to C4 are coins. Top is direct. Only length two appeared in exemplars. PaLM already handled two coin moves directly. Small models could fail even with the template. LaMDA read Friedman’s last letter as m and invented a flip after two skips. Our GRU saw four moves during training, so its scores cannot test this claim.')
step('The right number, backwards','Wei §6 · D.1 Table 9 · Practice 5 T/F 3','Faithfulness | interpretability | chance | explanation vs reasoning | genuine reasoning','pie apples',
'Five pies, eight slices each, fourteen left. Asked how many were eaten, the model said [26](pie). It called fourteen the eaten slices and 26 the leftovers. The arithmetic worked while the labels ran backwards.\n\nA trace helps us spot that mistake.',
'Visible CoT cannot establish genuine reasoning or faithfully reveal the network’s computation.',
'Compare the [apple calculation](apples). Many correct free-response answers in the audit had sound logic, but accidental success is easier with few choices. Another trace counted two groups of twelve penguins without deriving how many stayed. The paper disagrees internally about the precise lucky count. The counterexamples suffice.')
step('Which repair would help?','Wei D.2 · Tables 1, 10–11','Calculator | symbol mapping | missing step | semantic error | incoherence | verifier','repair fix',
'Three bushes times 25 roses times eight thorns gives 600. The model said 300. A calculator fixes that. It can’t tell you that coaching hours require weeks times hours per week.\n\nOf 50 [wrong answers](repair), over half needed major repairs.',
'Separate bad arithmetic, wrong symbols, skipped steps and broken interpretations.',
'The counts are 4, 8, 11 and 27. Eight of the last group were incoherent. Coaching needs 15 × 50, not 15 × 30. Two recipes of 20 and 40 need a final sum. External calculation propagated corrected results by matching strings and often helped. A trained verifier can rank sampled paths at additional cost. The [other audit](fix) compares model sizes.')
step('No demonstration at all','Slide 16 · Kojima · Raschka Fig. 6','Zero-shot CoT | few-shot CoT | step-by-step cue | juggler','golf apples',
'Half of 16 balls are golf balls. Half of those are blue. The [juggler](golf) needs two halvings. Kojima’s zero-shot cue asks the model to think step by step without giving a solved problem first.',
'Zero-shot describes the absence of examples. It still allows an instruction.',
'The slide crosses two switches. Include a worked Roger example or none. Ask for steps or go straight to an answer. Compare [Wei’s example](apples). The two correct calculations shown here are deterministic replays. The coin model uses a solved example in both formats.')
chapter('Spending more at test time')
step('Who sees the work?','Slides 17–19 · Raschka Figs. 1–3','Reasoning model | thinking vs output | o1 | hidden steps | Harmony | specialization','moves greedy truth',
'A reasoning model specializes in longer, methodical solutions. An ordinary model can show steps too. Inspect the [generated states](greedy), then hide the work in the reply below. The computation stays the same.',
'Generating intermediate tokens and showing them to the user are separate choices.',
'Some systems mark a thinking channel separately from a final answer. Slide 19’s weather example also separates a tool call and its result. o1 hides intermediate work. The coin console merely hides the displayed scratch text. Inspect the whole run in 3D. More training examples are one route to this behavior, not a requirement for every method.')
step('Give each path one vote','Slide 18 · Wei §3.1 citing Wang · Raschka §1','Self-consistency | majority vote | sampling | inference-time scaling | consensus',braid,
'Trace a strand. Its percentage is the chance of that whole path. Group paths by their [last token](vote). Resample with frozen weights. Does the winner change?',
'Self-consistency votes on final answers. Agreement can amplify a shared error.',
'At each step the GRU reads the preceding states and a fresh uniform draw selects H or T. Each column sorts heads first. Warmer sampling flattens the probabilities. Slide 18 distinguishes a single try from consensus over 64 samples. Its o1 AIME plots improve with both training and test compute. Codeforces percentile is a different measure from accuracy.')
step('The best path can lose','Raschka §1 Fig. 7 · Wei D.2','Beam search | marginal probability | process reward model | PRM | MCTS','space beam',
'One answer can have many plausible explanations. The [top grid](space) lists every chain in probability order. Add up all those ending in heads. A vote estimates that total.\n\n[Beam search](beam) keeps promising prefixes instead. Change the width to see what survives.',
'Most likely path and most likely answer can differ.',
'Width one is greedy. The probability of each chain is $\\prod_t p(s_t\\mid x,s_{<t})$. Process reward models score intermediate work. DeepSeek reported unsuccessful attempts with them and Monte Carlo tree search. An application could add search externally. A longer generation already spends extra computation implicitly.')
step('What changes between runs?','Slides 18–19 · Raschka §1 & conclusion','Train-time vs test-time compute | pass@1 | o1-preview | o3 | AIME | Codeforces | GPQA','direct greedy space',
'Compare a [single guess](direct), four [greedy states](greedy) and a whole set of [possibilities](space). Extra tokens and repeated attempts cost time on every request. Training pays for an update that carries into future requests.',
'You can combine inference-time scaling with any of the training routes.',
'Slide 18 compares GPT-4o, o1-preview and o1 on competition math, coding and graduate science. Strong gains do not reveal the recipe. Raschka speculates about training plus search, but the exact o1 and o3 methods, sizes and architectures are undisclosed.')
chapter('What earns a reward?')
step('Zero still has a base','Slides 21–22 · Raschka §2 Fig. 8','DeepSeek-R1-Zero | pure RL | pretrained V3 | accuracy | deterministic verification','texts acc',
'R1-Zero starts from pretrained V3 and skips instruction SFT. Its template already asks for work and a final answer. A deterministic math checker can compare the [answer](acc) inside a box. Code can run against test cases.\n\nHere each [candidate](texts) ends with H or T.',
'Pure RL describes the post-training stage. Pretraining still happened.',
'Raschka identifies the 671B V3 base. The local bandit starts with equal mass on six strings, without demonstrations. Ø has no work, dots are filler, Slip flips the first written state, Exact follows the true states. The last two columns attach the wrong final answer. Hover to read the full text.')
step('Can dots get full marks?','Slides 23–25 · Raschka §2 · Practice 5 T/F 5','Format reward | think tags | Reward_rule | reward hacking | verifier blind spot','texts acc fmt rule',
'Compare dots, a wrong step and a valid chain with the same answer. [Accuracy](acc) checks the ending. [Format](fmt) checks for nonempty thinking tags. Both can pass while the work is nonsense.\n\nSwitch off a check and watch the [total](rule).',
'Final-answer rewards cannot guarantee good reasoning or correct proofs for reuse.',
'The slide uses $Reward_{rule}=Reward_{acc}+Reward_{format}$. Raschka calls the format check an LLM judge. Here we follow the deck’s rule-based version. Slide 25 cites cost and the risk of exploiting learned rewards. Even a perfectly implemented rule misses properties it never tests. Both checks in the lab are binary.')
step('Try to fool the grader','Slides 24–25 · Wei D.1','Outcome supervision | process verification | empty tags | counterexample','probe rule pure',
'Give the [grader](probe) bad work with a right answer. Would you reuse that proof?\n\nAdvance [pure RL](pure). Several replies can tie for full reward, even a flawed one.',
'The score can rise while a mistake persists.',
'The probe grades one editable string. The six training candidates stay fixed. The [sum](rule) uses the enabled checks. For this one-step policy we compute the exact expected-reward gradient $p_i(R_i-\\sum_j p_j R_j)$. Equal scores from equal starts give equal probabilities. This is a toy optimizer, not a reproduction of DeepSeek.')
step('Wait. Does it check out?','Slide 26 · Raschka Fig. 9','Aha moment | reconsideration | radical | rechecking | extraneous roots','roots probe',
'In the “aha” example the model interrupts itself and checks its algebra. Try the [four candidates](roots) from squaring √(2 − √(2 + x)) = x twice. Only one passes the original equation.\n\nReconsideration appeared without supervised examples of that behavior. Typing “wait” alone would prove little.',
'A request for work was already present. Spontaneous rechecking was the surprise.',
'At $a=2$, solve $\\sqrt{2-\\sqrt{2+x}}=x$. Squaring twice gives $x^4-4x^2-x+2=0$. Reject negatives and require $2-x^2\\ge0$, then substitute back. This computed check contrasts with our [format test](probe).')
chapter('Four routes, different costs')
step('Give RL a better start','Slides 27–29 · Raschka §3 Figs. 10–11','DeepSeek-R1 | cold start | SFT + RL | language consistency | Markdown','rule pure warm',
'Zero mixed languages and sometimes missed Markdown formatting. R1 began with curated examples before reasoning RL. Raschka describes an added language-consistency reward.\n\nCompare [equal starts](pure) with [demonstrations first](warm). At round zero, which reply has an advantage? × marks a wrong ending.',
'SFT can teach a readable pattern before RL selects for rewarded outcomes.',
'The local warm start trains on the fourth candidate, then uses the same [checks](rule) as the uniform policy. OK means correct work. × marks a wrong ending. Both runs restart when the reward switches change. Raschka uses “cold start” both for Zero’s lack of SFT and for initial data he describes as generated with Zero. Slide 28 emphasizes thousands of good prompt–response pairs.')
step('Two sources, two recipients','Raschka §§3–4 · Figs. 10–12','600k CoT | 200k knowledge | second SFT | final RL | mixed rewards','warm pool teacher',
'An intermediate model produced reasoning examples. V3 supplied knowledge examples. Use the [combined set](pool) to tune V3 base again, then run final RL with rules for math and code and human preferences elsewhere.\n\nSmaller models also learned from those texts.',
'R1 alternated SFT and RL. R1-Distill reused the data for supervised training.',
'The reported 600k plus 200k are training examples, not benchmark scores. R1 improved over Zero overall. The [small grid](teacher) shows the toy teacher. Each cell pairs four moves with four generated states. Shading marks inclusion in student training. The toy does not generate DeepSeek’s corpus.')
step('Copy text or copy logits?','Raschka §4 · Figs. 12–14','Distillation | Qwen-32B | Llama | student | classical knowledge distillation','teacher student copy',
'Read a [teacher cell](teacher), moves then states. The [student](student) learns how often a flip or skip led to each face. Change how many sequences it sees and check its [answer](copy).\n\nR1-Distill trained Qwen and Llama on generated sequences. Classical distillation also uses the teacher’s logits.',
'The smaller student can learn through SFT alone, including its teacher’s mistakes.',
'Our student uses add-one counts, with H flip, H skip, T flip and T skip down the rows. The two columns predict H and T. The recipients were cheaper to serve, trailed R1 and compared well with Zero and o1-mini. Distillation beat pure RL in the Qwen-32B comparison. Missing controls include Qwen SFT + RL and V3 SFT alone.')
step('Keep the wrong turn?','Raschka budget section · Figs. 15–17','Journey learning | shortcut learning | Sky-T1 | TinyZero | self-verification','teacher truth',
'Inspect a [teacher cell](teacher) to check its states. Shortcut learning keeps only clean successes. Journey learning includes mistakes with their corrections so the student can practice recovery.\n\nSky-T1 explored low-cost supervised tuning. TinyZero reported self-checking with pure RL.',
'A wrong trace alone is a bad lesson. A documented correction may be useful.',
'Compare the teacher traces with [the exact row](truth) for your moves. The student here copies raw outputs. Journey learning is a proposed alternative, not a confirmed replication of o1. Sky-T1 used 17k examples. TinyZero’s report was preliminary and lacked a base comparison. The often-quoted six million dollars estimates V3’s final run, not R1 development.')
step('When to stop early','Slides 29–31 · Raschka Figs. 1–4 · Practice 5 T/F 4','Overthinking | complexity | task choice | cost | limitations | four approaches','direct greedy vote',
'For a capital lookup, routine summary or translation, extra work can waste time or introduce an error. For a hard proof, coding problem or novel decision, decomposing it can help.\n\nCompare the [direct](direct), [worked](greedy) and [voted](vote) answers. Even a fluent majority can fail.',
'The practice claim reverses the tendency. Extra reasoning helps most on suitable complex tasks.',
'Ordinary models can already multiply 60 mph by three hours to get 180 miles. Specialization may help deduction, induction and generalization, but adds latency, cost and verbosity. Hallucinations persist. Slide 31 shows walking stills without enough information to diagnose the failure.\n\nRecall the four routes. Spend more at inference, train by RL alone, combine SFT and RL, or distill from a stronger teacher. Which one leaves all weights fixed?')
export const steps=chapters.flatMap(c=>c.steps)

