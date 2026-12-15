import type {Question} from '../../../engine/types.ts'

const OFFICIAL='Official answer · Homework 1 solution'
const WORKED='Worked answer, not the official key'
function q(step:string,source:string,prompt:string,answer:string,truth?:boolean,attribution?:string):Question{
  const his=source.startsWith('Homework')||source.startsWith('Sample')
  return {step,source:(his?'Instructor · ':'Original · ')+source,prompt,answer,truth,attribution}
}

export const questions:Question[]=[
  // Homework 1, true/false (official key: F F T T T T)
  q('Strength without human mechanisms','Homework 1 · T/F 1 · McCarthy','According to McCarthy, present chess programs reach grandmaster level using essentially the same intellectual mechanisms a human chess player uses.',
    'McCarthy says they use limited intellectual mechanisms compared with a human, substituting large amounts of computation for understanding.',false,OFFICIAL),
  q('The pattern, in four steps','Homework 1 · T/F 2 · Sutton','Sutton concludes that leveraging human domain knowledge is the most effective strategy for building AI systems in the long run.',
    'The opposite: general methods that leverage computation (search and learning) win in the long run; built-in knowledge helps only in the short term and then plateaus.',false,OFFICIAL),
  q('Chess, 1997','Homework 1 · T/F 3 · Sutton','The methods that defeated world chess champion Kasparov in 1997 were based on massive, deep search, dismaying chess researchers who had pursued approaches leveraging human understanding of chess.',
    'Sutton’s first case: massive deep search with special hardware and software won, and the knowledge-based researchers were “not good losers”.',true,OFFICIAL),
  q('Who built the invariance?','Homework 1 · T/F 4 · Brooks','Brooks argues that the very essence of a CNN is that its front end is designed by humans to manage translational invariance, so forcing the network to also learn that would be pedantic and drive up computational cost enormously.',
    'Brooks’s first objection, nearly word for word: learning it would seem “pedantic to the extreme” and multiply the cost of learning by orders of magnitude.',true,OFFICIAL),
  q('Red means stop','Homework 1 · T/F 5 · Brooks','Brooks cites a CNN misreading a taped stop sign as a 45 mph speed-limit sign as an example of the harm of not building in color constancy, noting a human avoids the error by knowing stop signs are red.',
    'That is his example: people know stop signs are red and speed-limit signs white; the network was never given colour constancy and could not learn it from its training images.',true,OFFICIAL),
  q('Billions versus a handful','Homework 1 · T/F 6 · Brooks','Brooks points out that humans can learn many things from a handful of examples while today’s networks may need billions.',
    'Brooks: data sets can have billions of examples where a human may need only a handful, so something is missing.',true,OFFICIAL),
  // Homework 1, problems
  q('Not a yes-or-no question','Homework 1 · Problem 1 · McCarthy','How does McCarthy answer whether intelligence is a single thing that lets us ask a simple yes/no question about whether a machine is intelligent?',
    'McCarthy describes intelligence as involving many different mechanisms to tackle problems, and considers AI research to have only found some of them.',undefined,OFFICIAL),
  q('Seventy years, one lesson','Homework 1 · Problem 2a · Sutton','What is the central thesis of “The Bitter Lesson”?',
    'The greatest results in AI have come from setting up processes that leverage lots of computational power, not human insight.',undefined,OFFICIAL),
  q('The pattern, in four steps','Homework 1 · Problem 2b · Sutton','Why does Sutton believe the Bitter Lesson holds?',
    'Sutton gives many examples such as chess, speech recognition with hidden Markov models, and deep learning where the computational approach obsoleted the hand-designed approach.',undefined,OFFICIAL),
  q('The better lesson','Homework 1 · Problem 3 · Brooks','What is the “better lesson” Brooks proposes in place of Sutton’s bitter lesson?',
    'Brooks asserts that the computational wins are enabled by human insight into how to structure the computation.',undefined,OFFICIAL),
  // Sample midterm
  q('Worse than a coin','Sample midterm · Q1 · evaluation','What does it mean when a model has a true positive rate lower than the false positive rate? Give an example improvement to such a model that illustrates the issue.',
    'It labels actual negatives as positive more often than actual positives: its outputs are anti-correlated with the truth, worse than random guessing. Simply inverting its predictions gives TPR′ = 1 − TPR and FPR′ = 1 − FPR, so TPR′ > FPR′ and the inverted model beats chance.',undefined,WORKED),
  q('Accuracy can lie','Sample midterm · Q2 · bias (not in this lecture’s materials)','Suresh and Guttag’s paper mentioned in class listed 7 kinds of biases in machine learning: historical, representation, measurement, learning, aggregation, evaluation, and deployment bias. Give a concrete example of one of those biases.',
    'Example of representation bias: a face detector trained mostly on photos of light-skinned adults misses darker-skinned faces because those groups are under-represented in the training sample. (The paper is not among this lecture’s slides or readings; this answer uses the standard meaning of the term.)',undefined,WORKED),
  // McCarthy
  q('A one-sided test','McCarthy §1','McCarthy says the Turing test works both ways: a machine that fails it should not be considered intelligent.',
    'He calls it one-sided. Passing is sufficient; a machine could be intelligent without knowing enough about humans to imitate one.',false),
  q('McCarthy’s definition','McCarthy §1','McCarthy defines intelligence as the computational part of the ability to achieve goals in the world.',
    'That is his definition, and he adds that varying kinds and degrees of it occur in people, many animals and some machines.',true),
  q('McCarthy’s definition','McCarthy §1','McCarthy holds that AI must confine itself to methods that are biologically observable in people.',
    'AI does not have to confine itself to biologically observable methods; most AI work studies the problems the world presents, and may use far more computation than people can.',false),
  q('No IQ for machines','McCarthy §1','Why does McCarthy say computer programs do not have IQs?',
    'IQ measures how fast intelligence develops in children and assumes shared human mechanisms. Items like digit span predict children’s abilities but are trivial for computers, so a high machine IQ score would say little about usefulness. Programs have speed and memory but lack some mechanisms entirely.'),
  q('Knowledge engineering: MYCIN','McCarthy §3','MYCIN’s ontology included patients, doctors, hospitals and events occurring in time.',
    'It covered bacteria, symptoms and treatments only. Its usefulness depended on users supplying common sense.',false),
  q('Go, twenty years later','McCarthy §1','Writing in 2007, McCarthy described Go programs as very bad players despite considerable effort.',
    'He blamed a missing mechanism for dividing a position into subpositions. Sutton (2019) describes how search at scale and self-play later overtook knowledge-based Go.',true),
  q('The Chinese room','McCarthy §1 · slide 26','How do Searle’s, Dreyfus’s and Weizenbaum’s objections to AI differ, in McCarthy’s summary?',
    'Searle: a non-biological intelligent machine is incoherent (the Chinese room: symbol manipulation is not understanding). Dreyfus: AI is impossible. Weizenbaum: the idea is obscene, anti-human and immoral.'),
  // Sutton
  q('The pattern, in four steps','Sutton 2019','Sutton names search and learning as the two methods that seem to scale arbitrarily with increased computation.',
    'Exactly his words: the two methods that seem to scale arbitrarily in this way are search and learning.',true),
  q('Go, twenty years later','Sutton 2019','In Sutton’s account, learning played a big role in the 1997 program that first beat a world chess champion.',
    'He says learning did not play a big role in that program; self-play learning was important later, in Go.',false),
  q('Speech: statistics win','Sutton 2019','In the 1970s DARPA speech competition, methods built on knowledge of words, phonemes and the vocal tract beat the statistical HMM methods.',
    'The statistical HMM methods, which did much more computation, won.',false),
  q('The pattern, in four steps','Sutton 2019','Sutton recommends building simple models of space, objects, multiple agents and symmetries into AI agents.',
    'He says these are part of the endlessly complex world; build in only meta-methods that can find and capture that complexity.',false),
  q('The pattern, in four steps','Sutton 2019','Why does Sutton call the lesson “bitter”?',
    'Because the eventual success of search and learning comes at the expense of a favoured, human-centric approach: building in how we think we think. Researchers find that hard to digest.'),
  // Brooks
  q('Physics pushes back','Brooks 2019','Brooks reports that self-driving cars need about 2,500 W for computation, compared with 20 W for a human brain.',
    'Those are his figures, used to argue that power, not just computation, limits AI.',true),
  q('Sleight of hand','Brooks 2019','Brooks argues that collecting massive labelled training sets removes human knowledge from the system.',
    'He calls that sleight of hand: the human work moves into the training sets and labels, which is just as much building knowledge in.',false),
  q('Physics pushes back','Brooks 2019','Brooks sees special-purpose chips for trained networks as removing the need for human design.',
    'They lock hardware to particular network structures and again rely on human analysis; they shift where human intelligence is applied.',false),
  q('Sleight of hand','Brooks 2019','Name two places where Brooks says human ingenuity still enters deep learning.',
    'Any two of: the CNN front end built for translational invariance; building massive training sets and encoding the target in their labels; designing the network architecture; designing the training regime; special-purpose chips.'),
  // Evaluation and slides
  q('Four boxes','Evaluation handout','Recall, sensitivity and true positive rate are three names for the same quantity, TP / (TP + FN).',
    'The handout labels sensitivity as “recall = true positive rate”.',true),
  q('Accuracy can lie','Evaluation handout','A classifier with 99% accuracy on a data set where 1% of cases are positive must be useful.',
    'Always answering “negative” already gets 99% there while finding no positives.',false),
  q('Which mistake costs more?','Evaluation handout','For cancer screening, which metric matters most, and why?',
    'Sensitivity (recall): a false negative, a missed cancer, is the costly error, so you want to catch as many true cases as possible, accepting more false positives.'),
  q('The AI effect','Slide 22','The AI effect is the observation that once we understand how something works, we stop considering it intelligent.',
    'Brooks: every time we figure out a piece of it, it stops being magical and we say it is just a computation.',true),
  q('Two questions, four answers','Slides 30–33','An agent that acts rationally must reason the way humans do.',
    'Acting rationally means acting to maximise expected performance, whether or not it thinks like a human.',false),
  q('Eugene and ChatGPT','Slide 27','Eugene Goostman’s reported Turing-test success was helped by its persona of a 13-year-old boy from Odessa.',
    'The slide’s quote says judges could forgive such a persona for not knowing everything and for grammatical slips.',true)
]
