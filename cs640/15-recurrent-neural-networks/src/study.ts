import type {Chapter,Step,View,XYZ} from '../../../engine/types.ts'

// Sizes of the current run, refreshed by main.ts after every compute, so each view frames
// whatever the student has typed.
const now={n:25,T:20,t:6}
export function setSizes(n:number,T:number,t:number){now.n=n;now.T=T;now.t=Math.min(t,n-1)}
const seq=(p:string,from=0,to=now.n)=>Array.from({length:Math.max(0,to-from)},(_,i)=>p+(from+i))
export const G={
 street:()=>[...seq('in'),...seq('h'),...seq('w',1),...seq('y'),...seq('L',0,now.n-1)],
 hidden:()=>[...seq('in'),...seq('h'),...seq('w',1)],
 outputs:()=>[...seq('h'),...seq('y'),...seq('L',0,now.n-1)],
 loop:()=>['xA','hA','Wxh','Whh','Why'],
 win:()=>['win','winM'],
 belt:()=>['belt',...seq('c'),...seq('f')],
 cell:()=>['oc-base','oc-cPrev','oc-f','oc-i','oc-g','oc-c','oc-o','oc-h'],
 lane:()=>['rq','ak','gR','gL'],
 acc:()=>['acc'],
 shapes:()=>[0,1,2,3,4].flatMap(s=>['pi'+s,'ps'+s,'po'+s]),
 writing:()=>['next','gen'],
 curve:()=>['curve'],
 dif:()=>['dif'],
 ub:()=>['ub'],
 near:()=>{const a=Math.max(0,Math.min(now.t-3,now.n-7)),z=Math.min(now.n,a+7);return [...seq('in',a,z),...seq('h',a,z),...seq('w',Math.max(1,a),z)]},
 step:()=>{const t=now.t;return t>0?['in'+t,'h'+(t-1),'w'+t,'h'+t,'y'+t]:['in0','h0','y0']},
}
type Group=keyof typeof G
export const overview:View={direction:[.32,.62,1],padding:1.0}
/** Views are live: ids are read at flight time, so they follow the current text length. */
function view(groups:Group[],direction:XYZ,padding:number,focus?:Group[]):View{
 const v={direction,padding} as View
 Object.defineProperty(v,'ids',{get:()=>groups.flatMap(g=>G[g]()),enumerable:true})
 if(focus)Object.defineProperty(v,'focus',{get:()=>focus.flatMap(g=>G[g]()),enumerable:true})
 return v
}
export type Scene={text?:string,t?:number,scale?:number,linear?:boolean,clip?:boolean,unit?:number,flip?:number,window?:number,temp?:number,
 kit?:string[],animate?:'t'|'back'}
export type Lesson=Step&{scene:Scene}
const front:XYZ=[.18,.42,1],high:XYZ=[.14,.95,1],lane:XYZ=[-.62,.62,1],cellD:XYZ=[.05,.38,1],left:XYZ=[-.45,.5,1]
const K='Karpathy',O='Olah'
function s(title:string,source:string,terms:string,v:View|'all',body:string,takeaway:string,deeper:string,scene:Scene={}):Lesson{
 return {title,source,terms:terms.split(' | '),body,takeaway,deeper,view:v==='all'?overview:v,seconds:42,scene,sweep:[]}
}
export const chapters:Chapter[]=[
{title:'Sequences',steps:[
s('A network that reads','Slides 1–2 · Karpathy · Olah','overview | recurrent neural network | sequence','all',
'One real network reads your text one character at a time. Each tower of the [street](h6) is one step: the character at the floor, the network\'s [hidden state](h6) as a column of 32 real numbers, and above it the odds for the [next character](y6). Between towers sits the [same weight matrix](w6), again and again. In front run the [LSTM belt](belt), the [gradients flowing back](gR) on a memory task, and on the left the [fixed windows](win) that came before.',
'An RNN processes a sequence one element at a time, carrying a fixed-size state forward and using the same weights at every step.',
'Colour code. Blue to red is a signed number (blue negative, paper zero, red positive): hidden states, weights, cell states. White to black is a share of a whole: probabilities and gate values between 0 and 1. Plum bars carry a value on a larger object, and plum marks what is chosen or correct. Vermilion is loss or failure. Hover any cell for its value and the computation that produced it, with its inputs outlined in yellow; click to pin it, F to frame, Escape to return. Type your own text in the dock and the whole street, belt and output recompute in your browser from the trained weights.'),
s('Order matters','Slides 3–5 · Karpathy, Sequences · hw08 T/F 1','sequence data | time series | variable-length input | fixed-size input',view(['hidden'],front,1.02),
'Slide 3 asks: given $x_1,\\dots,x_{t-1}$, predict $x_t$. That assumes time matters and outside factors do not. The catch is length: $\\hat y=f(x_1,\\dots,x_t)$ takes a different number of inputs every day. Karpathy names the limitation: plain and convolutional networks take a fixed-size vector, return a fixed-size vector, and use a fixed number of computational steps. The [street](h0) has no fixed length. Type in the dock and it grows.',
'What RNNs overcome: fixed-size input, fixed-size output, and a fixed number of computational steps. RNNs operate over sequences of vectors.',
'Slide 5 adds that even CNNs work with big fixed-size inputs, more efficiently through weight sharing, but still fixed. Karpathy adds that a sequence formulation helps even when input and output are fixed: one model learns to read house numbers left to right with a moving glance, another paints digits stroke by stroke. “Training vanilla neural nets is optimization over functions; training recurrent nets is optimization over programs.”',
{text:'the clouds are in the sky'}),
s('How large should the window be?','Slides 6–7 · our k-gram counts on the readings','sliding window | fixed window | window size | n-gram | trade-off',view(['win','hidden'],[.06,.62,1],1.0,['win','hidden']),
'A sliding window predicts from the last $k$ values only: $f(x_{t-k},\\dots,x_{t-1})\\approx x_t$. Here each [bar](win) is a real window model: a count table of every $k$-letter context in the readings, scored on held-out text. One to three letters help. Past three it gets worse, because most longer contexts never occurred in training. The plum bracket under the street is the window in use.',
'Small window: cheap but misses information further back. Large window: more history, but more parameters (every extra position adds features), and still a finite limit.',
'On 42K characters the best window, 3 letters, scores 2.43 bits per character. Our 32-unit LSTM [matches it](winM) (2.43) and the vanilla RNN is a little behind (2.60). The point is the cost. A $k$-letter table has up to $30^k$ rows: 27,000 for $k=3$, 24 million for $k=5$, of which only 15,735 were ever seen. The RNN has 3,006 parameters whether it looks back 3 characters or 300. Karpathy links to Yoav Goldberg’s comparison with exactly this kind of counting baseline.',
{text:'the clouds are in the sky',t:9,window:3,kit:['window']}),
s('Carry a state instead','Slides 8–9','state | stateful prediction | h_t = f(h_{t-1}, x_t) | finite memory',view(['hidden'],front,1.02),
'To escape the finite history, carry some state forward: $h_t=f(h_{t-1},x_t)$ and $y_t=g(h_t)$. Each [column](h4) is that state after one more character. Everything the network remembers must fit in these 32 numbers. That fixed size bounds how much can be carried, so $f$ must learn what is worth keeping.',
'A stateful model summarises the whole past in $h_t$. Its fixed size limits how much can be remembered, and what to remember must be learned.',
'Slide 9 asks what a stock-price state should remember, and admits there is no satisfactory answer yet, “but sometimes we can learn something useful.” The last chapter shows what this network learned to keep: unit 25 tracks where you are inside a word.',
{text:'the clouds are in the sky',t:4})
]},
{title:'The recurrent network',steps:[
s('A network with a loop','Slide 11 · Olah, RNNs · Karpathy, RNN computation · hw08 T/F 2','RNN | loop | W_xh | W_hh | W_hy | tanh | step function',view(['loop'],[.1,.45,1],1.14),
'The rolled-up network on the left is the whole model. $$h_t=\\tanh(W_{xh}x_t+W_{hh}h_{t-1}+b_h)$$ $$y_t=W_{hy}h_t+b_y$$ $W_{xh}$ ([input weights](Wxh)) reads the character, $W_{hh}$ ([recurrent weights](Whh)) feeds the old state back through the loop, tanh squashes into $(-1,1)$, and $W_{hy}$ ([output weights](Why)) scores the 30 possible next characters. Olah: a network with a loop that lets information persist.',
'An RNN is a network with a loop: the new state depends on the input and the previous state. Its parameters are $W_{xh}$, $W_{hh}$, $W_{hy}$ and the biases.',
'Karpathy’s API: `y = rnn.step(x)`. The object keeps the hidden vector h (zeros at the start) and updates it on every call, so the output depends on the whole history of inputs. His code drops the biases: $h_t=\\tanh(W_{hh}h_{t-1}+W_{xh}x_t)$. Going deep: stack RNNs like pancakes, the second one reading the first one’s outputs, `y1 = rnn1.step(x); y = rnn2.step(y1)`. RNNs are Turing-complete in principle (with the right weights), but, like universal approximation, that says nothing about learning them.',
{t:6}),
s('Unroll the loop','Slide 12 · Olah, RNNs · hw08 T/F 2','unrolled RNN | unrolling | copies of the same network | depth in time',view(['loop','hidden'],[.12,.5,1],.98),
'Call the loop once per character and draw each call side by side: the [street](h0). Olah: “multiple copies of the same network, each passing a message to a successor.” The unrolled RNN is a deep feed-forward network with one layer per time step, so its depth equals the sequence length. Play the step and watch the [rolled-up column](hA) take each column’s values in turn.',
'Unrolling turns the loop into a chain of identical copies, one per time step: an ordinary deep network that shares its weights across layers.',
'This is why RNNs suit sequences and lists: the chain has exactly as many links as the input has elements. It is also the view in which backpropagation is easiest to see (slide 16).',
{animate:'t'}),
s('One step on real numbers','Slide 11 · homework style','RNN step | hand computation | pre-activation | tanh',view(['near'],[.1,.32,1],1.04,['step']),
'Pick a step with the time slider. Unit $i$ of [this column](h6) $h_t$ adds three numbers: column $x_t$ of $W_{xh}$, row $i$ of $W_{hh}$ times [the previous column](h5) $h_{t-1}$, and $b_i$. Then tanh. Hover any cell of $h_t$: its inputs light up in yellow, including the row of the full $W_{hh}$ it used, back in the loop zone. The [plate](w6) between the towers is that same matrix, drawn as 4 × 4 averages. The panel lists the terms for the largest units, and checks a hand-sized step of your own.',
'One step: pre-activation $=W_{xh}x_t+W_{hh}h_{t-1}+b_h$, then $h_t=\\tanh(\\cdot)$, then $y_t=W_{hy}h_t+b_y$ and softmax for probabilities.',
'With a one-hot $x_t$ the product $W_{xh}x_t$ is just one column of $W_{xh}$. Tanh keeps every unit in $(-1,1)$; its slope $1-h^2$ is what backpropagation multiplies by at this step, and it is small wherever a unit is saturated near ±1.',
{t:6,kit:['step','hand']}),
s('Same weights at every step','Slide 14 · parameter counting','parameter sharing | weight tying | shared across time | parameter count',view(['loop','hidden'],[.1,.62,1],1.0),
'Every [plate](w3) between towers is the same $W_{hh}$ ([recurrent weights](Whh)): the street reuses one set of weights. Slide 14: RNNs learn the same transformation for all time steps. CNNs share weights over space, RNNs over time. So the parameter count does not grow with the length of the input: this network has 3,006 parameters for 5 characters or 5,000.',
'Parameter sharing through time: one $W_{xh}$, $W_{hh}$, $W_{hy}$ for every step. Count: $HD+H^2+H+KH+K$ for input size D, hidden size H, output size K.',
'Slide 14’s phrase “same parameters, different weights” is ambiguous; read it as same parameters, different hidden values at each step. Counting for this street: $W_{xh}$ 32×30 = 960, $W_{hh}$ 32×32 = 1,024, $b_h$ 32, $W_{hy}$ 30×32 = 960, $b_y$ 30: total 3,006. (PyTorch stores the hidden bias twice, $b_{ih}+b_{hh}$, so it reports 3,038.) Doubling H roughly quadruples the $W_{hh}$ term, which Karpathy names as a limitation: representation size and computation per step are coupled.',
{kit:['count']}),
s('How far does one character reach?','Slide 13 · a perturbation experiment','information propagation | finite information | memory span',view(['hidden','dif'],[.1,.42,1],1.02),
'Change only the first character and run the street twice. The [bars](dif) in front show how far each hidden state moved, $\\lVert h_t-h\'_t\\rVert$. The difference is large for a few steps, collapses at the first space, and is below 0.01 after a dozen characters. Slide 13: in theory information can pass an arbitrary number of steps, but only a finite amount of it gets through.',
'In principle an RNN can carry information indefinitely; in practice the fixed-size state is overwritten, and old inputs fade.',
'Try other first letters in the panel, or type a longer text. The experiment runs the trained vanilla RNN twice in your browser; nothing is precomputed. Compare the LSTM belt later: its forget gates can hold a coordinate much longer.',
{text:'the clouds are in the sky',flip:0,kit:['flip']}),
s('Same letter, different prediction','Karpathy, Character-level language models','character-level language model | one-hot | hello | next character | context',view(['street'],[.08,.5,1],1.05),
'Karpathy’s example: train on “hello” with vocabulary h, e, l, o. That is four training examples: e after h, l after he, l after hel, o after hell. The input [l](in2) appears twice but should be followed by l the first time and o the second. A function of the current letter alone cannot do that; the state must keep the context. Here “hello” is in the street: the two [l columns](h2) differ, and so do their [predictions](y3).',
'A character-level language model predicts a distribution over the next character given all previous characters; recurrence is what lets identical inputs get different predictions.',
'Each character is fed as a one-hot vector. The output at each step is a vector of scores, one per character; softmax turns them into probabilities. In Karpathy’s figure the first step gives scores 1.0 (h), 2.2 (e), −3.0 (l), 4.1 (o): training should raise e and lower the rest. Our model was trained on the two readings, not on “hello”, and thinks a space is the likely continuation of “hel”. Hover the two l columns: the input is identical, the hidden state is not.',
{text:'hello',t:3})
]},
{title:'Inputs, outputs and losses',steps:[
s('Five shapes of input and output','Karpathy, Sequences · hw08 P1b','one to many | many to one | many to many | sequence input | sequence output | image captioning | sentiment | translation',view(['shapes'],[.04,.42,1],1.12),
'Karpathy’s five diagrams, as [blocks](ps1): plum is the recurrent state, white the inputs (bottom) and outputs (top). One to one is a plain network (image classification). One to many: an image in, a caption out. Many to one: a sentence in, its sentiment out. Many to many: read English, then write French. Synced many to many: label every frame of a video. None fixes the length, because the same recurrent step can be applied as often as needed.',
'RNNs enable sequence input, sequence output, or both (delayed or synced), with no pre-set limit on lengths.',
'The street is synced many to many: one prediction per character. The gradient lane in front is many to one: a whole sequence in, one answer at the end. Translation with unequal lengths (read, then write) is the encoder–decoder of lecture 20.'),
s('A loss at every step, or one at the end','Slide 15','loss | sequence loss | prediction at every step | one prediction at the end',view(['outputs'],[.08,.4,1],1.04),
'Slide 15 gives two ways to score a sequence. With a prediction at every step, $L=\\sum_{t=1}^{T} l(\\hat y_t,y_t)$: the vermilion [bars](L4) are this street’s per-step losses, $-\\log P(\\text{true next character})$. With one prediction at the end, $L=l(\\hat y_T,y)$: the [task](rq) in front is scored only at its last step.',
'Prediction at every step: sum the per-step losses (language modelling, frame labelling). One prediction at the end: a single loss on $\\hat y_T$ (sentiment, classifying a sequence).',
'Hover a loss bar to see its probability. The biggest losses are where the next character is hard to guess: the ‘k’ after “the s” (5.9 nats), the ‘y’ that ends “sky” (4.7), the ‘l’ after “the c” (4.2), all early in a word. For this text the total is about 47 nats over 24 predictions.',
{text:'the clouds are in the sky'}),
s('Training a character model','Karpathy, Character-level LMs and Evolution of samples','training | softmax | cross-entropy | RMSProp | Adam | samples during training',view(['curve','shapes'],[.04,.55,1],1.1,['curve']),
'Training applies softmax and cross-entropy to every output at once, backpropagates through the whole chain, and nudges every weight. Karpathy uses mini-batch SGD with RMSProp or Adam. The [curve](curve) is this network’s real held-out loss over 4,000 steps; the panel shows a sample taken at each checkpoint. Noise first, then spaces, then short common words, then longer ones.',
'Train by summing cross-entropy over all positions and following the gradient; the model learns local structure (spaces, short words) before long-range structure.',
'Karpathy’s War and Peace run, sampled every 100 iterations: random jumbles at 100, quotes and periods at 300, short words (we, he, his) at 500, English-like fragments at 700, quotation marks and longer words at 1,200, names and dialogue by 2,000. Topics and themes that span many words emerge last. Our run is far smaller (32 units, 42K characters), so it stops at plausible fragments.',
{kit:['snaps']}),
s('Sampling and temperature','Karpathy, test time and Temperature','sampling | temperature | softmax temperature | generation | feed back',view(['writing'],[.04,.85,1],1.06),
'To generate, feed a character, read the [odds for the next one](next), sample one, and feed it back in. Divide the scores by a temperature τ before the softmax. Lower τ makes the model more confident and more conservative; near zero it repeats itself. Higher τ gives more variety and more mistakes. Move τ in the dock and watch the odds and the [sample](gen) change.',
'Sampling feeds each drawn character back as the next input. Low temperature: confident, repetitive. High temperature: diverse, more errors.',
'Karpathy’s Paul Graham model at temperature near zero loops forever: “is that they were all the same thing that was a startup is that they were…”. Temperature changes only sampling, not the trained weights. The sample here is drawn in your browser with a fixed seed so the URL reproduces it.',
{temp:.8,kit:['temp']})
]},
{title:'Backpropagation through time',steps:[
s('Backpropagation through time','Slide 16 · Karpathy (truncated BPTT)','backpropagation through time | BPTT | truncated BPTT | unrolled gradient',view(['lane'],lane,1.12),
'Backpropagation through time is ordinary backpropagation on the unrolled network. The loss at time $t$ depends on the output calculation at $t$ and on every state update before it, so its gradient flows back along the chain. The [lane](rq) is slide 21’s memory task: remember the first symbol, answer after 20 steps. Play the step: the gradient travels back from the loss, one step at a time.',
'BPTT: unroll, backpropagate through every step. Because the weights are shared, each weight’s gradient is the sum of its contributions from all time steps.',
'Truncated BPTT backpropagates only through a fixed number of recent steps, to bound memory and time; Karpathy trains with chunks of 100 characters (50 costs half as much with little loss), and our street was trained on chunks of 64. Anything further back than the truncation length gets no gradient at all.',
{animate:'back',scale:1,linear:false,clip:false}),
s('A product of Jacobians','Slides 17–18','chain rule | Jacobian | product of Jacobians | a^k',view(['lane'],lane,1.12),
'By the chain rule the gradient reaching $k$ steps back is a product: $$\\frac{\\partial h_t}{\\partial h_{t-k}}=\\prod_{j=t-k+1}^{t}\\frac{\\partial h_j}{\\partial h_{j-1}}\\approx a^k.$$ The white [row](ak) is that idealisation, one factor $a$ per step. Set $a$ in the panel: below 1 the bars sink toward nothing, above 1 they climb. For a tanh RNN each factor is $\\mathrm{diag}(1-h_j^2)\\,W_{hh}$.',
'The gradient across $k$ steps is a product of $k$ Jacobians, roughly $a^k$: it shrinks or grows exponentially with distance, depending on whether $|a|<1$ or $|a|>1$.',
'Bar height is logarithmic: the dashed line is 1 (the gradient at the loss), each bar is the gradient at that step divided by it. Everything below $10^{-6}$ sits on the floor.',
{scale:1,linear:false,kit:['ak']}),
s('Vanishing gradients','Slide 19','vanishing gradient | long-term dependency | short-term bias',view(['lane'],lane,1.12),
'Keep 90% per step and $0.9^{10}\\approx0.35$, $0.9^{50}\\approx0.005$. The trained [vanilla RNN](gR) is far worse: tanh saturation and the weights together leave the first step with about $4\\times10^{-8}$ of the gradient at the loss, so its bar sits on the floor. The answer it gives is wrong. Whatever it should learn about step 1 arrives as nothing.',
'Vanishing gradients: early inputs barely affect learning, so training is biased toward short-term correlations and long-term patterns are hard to learn.',
'Slide 19’s three questions and their answers. Early inputs in a long sequence: their gradient is negligible. Short versus long term: the gradient is dominated by nearby steps, so the network learns short-term correlations first and mostly. Long-term patterns: effectively unlearnable for a vanilla RNN past some distance. The tanh slope $1-h^2$ is at most 1, so saturation can only make it worse.',
{scale:1,linear:false,clip:false}),
s('Exploding gradients','Slide 20 and its note · gradient clipping','exploding gradient | gradient clipping | unstable training',view(['lane'],lane,1.12),
'If each step multiplies by more than 1: $1.1^{10}\\approx2.59$, $1.1^{50}\\approx117$. Here the trained $W_{hh}$ is scaled up four times (spectral radius 0.42 → 1.67) and “W_hh only” drops the tanh slope, so each step back multiplies by a matrix that stretches: the first step receives about $10^4$ times the gradient at the loss, and the [bars](gR) climb. Untick “W_hh only” and tanh saturation tames it; slide the scale below about 2.4 and the bars vanish instead. Updates become huge, the loss jumps, and good parameters can be wrecked. The lecture’s fix is damage control: gradient clipping.',
'Exploding gradients make learning erratic: very large updates, unstable loss, decent parameters broken. Clipping rescales the gradient when its norm exceeds a threshold; it limits exploding but does nothing for vanishing.',
'Clipping keeps the direction and caps the length: if $\\lVert g\\rVert>c$, use $g\\cdot c/\\lVert g\\rVert$. Every network in this map was trained with clipping at norm 1. Turn on “clip” in the panel: the whole row is rescaled together, so the shape of the explosion stays, only the size is capped.',
{scale:4,linear:true,clip:false,kit:['scale']}),
s('Easy to hand-code, hard to learn','Slide 21 · Olah, The problem of long-term dependencies · hw08 T/F 3','long-term dependency | long gap | first input | hard to learn',view(['lane','acc'],lane,1.06),
'Slide 21: one output that returns the first input. A human can wire that by hand; gradient descent struggles. The [chart](acc) is real: three training runs per gap. The first symbol is followed by pure noise on the same input lines, so the network must hold it while ignoring everything after. The vanilla RNN learns a gap of 5 every time, 10 once in three runs, and nothing from 15 on (chance is 0.25). The LSTM learns every gap up to 20 in all three runs, and fails at 30 and 40 with this training budget. Olah’s example: “the clouds are in the sky” needs a short gap, “I grew up in France… I speak fluent French” a long one.',
'In theory an RNN can bridge long gaps; in practice vanilla RNNs fail to learn them as the gap grows (Hochreiter 1991, Bengio et al. 1994). LSTMs push the limit much further.',
'In the panel, change the first symbol, the length, or draw new noise. Both networks were trained at length 20 and answer live in your browser: the LSTM is right on all 400 fresh sequences we tried, the vanilla RNN on 28% (chance 25%). Accuracies near 0.5 in the chart are half-solutions: a run that learned to tell apart two of the four symbols. Hover a ~ tile to see its noise.',
{scale:1,linear:false,clip:false,kit:['recall']})
]},
{title:'Long short-term memory',steps:[
s('A conveyor belt with valves','Slides 23–24 · Olah, The core idea behind LSTMs','LSTM | cell state | conveyor belt | gate | hidden state | sigmoid',view(['belt'],[-.5,.42,1],.94),
'An LSTM keeps two state vectors: the [cell state](c6) $c_t$, its memory, and the exposed hidden state $h_t$. Olah calls the cell state a conveyor belt: it runs down the whole chain with only minor linear interactions, so information can ride along unchanged. Gates control it: a sigmoid layer outputs numbers between 0 (let nothing through) and 1 (let everything through), then a pointwise multiply. The [valves](f6) behind the belt are the forget gates, step by step, drawn white (0, wipe) to plum (1, keep); every gate in this chapter uses that code, and the cell strips run white at 0 to cobalt or vermilion.',
'An LSTM separates memory ($c_t$) from output ($h_t$) and controls the memory with three sigmoid gates: forget, input, output.',
'Slide 23: instead of one fully connected layer, the LSTM is structured for easy on/off control; state that is not useful is easily suppressed. That reduces exploding gradients but still allows vanishing ones. The LSTM was introduced by Hochreiter and Schmidhuber (1997). A vanilla RNN’s repeating module has one tanh layer; an LSTM’s has four interacting layers.',
{text:'the clouds are in the sky',t:9}),
s('Forget gate','Slide 25 · Olah, step-by-step walk-through','forget gate | f_t | keep | remove information',view(['cell'],cellD,1.12),
'First decide what to throw away: $f_t=\\sigma(W_f[x_t,h_{t-1}]+b_f)$, one number per coordinate of the cell. 1 means keep this completely, 0 means get rid of it. In the [opened cell](oc-f) the forget column runs white to plum: plum keeps, white wipes. Olah’s example: a language model may store the gender of the current subject, and forget it when a new subject appears.',
'Forget gate: a sigmoid of the current input and previous hidden state; values near 1 keep the old cell content, near 0 erase it.',
'The square brackets mean concatenation: $[x_t,h_{t-1}]$ is the 30-long input and the 32-long previous state stacked into one 62-long vector. Olah writes $[h_{t-1},x_t]$, a capital $C$ for the cell and $*$ for the pointwise product; the slides’ order and $\\odot$ are used here. Average forget-gate values in this street sit between about 0.4 and 0.7, lowest just after a space.',
{text:'the clouds are in the sky',t:9}),
s('Input gate and candidate','Slide 25 · Olah, step-by-step walk-through','input gate | i_t | candidate | c-tilde | tanh layer',view(['cell'],cellD,1.12),
'Next decide what to write. Two layers: the [input gate](oc-i) $i_t=\\sigma(W_i[x_t,h_{t-1}]+b_i)$ chooses which coordinates to update, and a tanh layer proposes [candidate values](oc-g) $\\tilde c_t=\\tanh(W_c[x_t,h_{t-1}]+b_c)$ between −1 and 1. In Olah’s language model, this is where the new subject’s gender is offered.',
'Input gate (sigmoid) decides how much to write; the candidate $\\tilde c_t$ (tanh) is what could be written.',
'The two layers answer different questions: which coordinates (i) and what content (c̃). Their product, not either alone, is what reaches the belt.',
{text:'the clouds are in the sky',t:9}),
s('Update the cell','Slides 24–25 · Olah, step-by-step walk-through','cell update | additive update | c_t = f c_{t-1} + i c-tilde',view(['cell'],cellD,1.12),
'Now do it: $$c_t=f_t\\odot c_{t-1}+i_t\\odot\\tilde c_t.$$ Multiply the [old cell](oc-cPrev) by the forget gate, add the gated candidate, and the [new cell](oc-c) continues along the [belt](c9). Hover any cell of $c_t$ for its arithmetic. The update is additive: old memory is scaled and new content added, not rewritten wholesale.',
'The cell update is a simple additive one: forget part of the old memory, add part of the new candidate.',
'The forget and input values need not add up to 1, so the cell can leave the range (−1, 1); on “the clouds are in the sky” the largest cell magnitude is about 9. The coupled-gate variant forces $i_t=1-f_t$.',
{text:'the clouds are in the sky',t:9}),
s('Output gate','Slide 25 · Olah, step-by-step walk-through','output gate | o_t | exposed hidden state | h_t = o_t tanh(c_t)',view(['cell'],cellD,1.12),
'Finally decide what to show. The [output gate](oc-o) $o_t=\\sigma(W_o[x_t,h_{t-1}]+b_o)$ selects coordinates, and $$h_t=o_t\\odot\\tanh(c_t)$$ is the [exposed state](oc-h) that the next step and the prediction see. Olah: having just seen a subject, the model might expose whether it is singular or plural, in case a verb comes next.',
'Output gate: decides which parts of the (tanh-squashed) cell state become the hidden state $h_t$.',
'Slide 25 prints $h_t=o_t\\odot\\tilde c_t$. Olah, Karpathy (“the gated and tanh’d LSTM cell state”) and every standard LSTM, including the one trained here, use $h_t=o_t\\odot\\tanh(c_t)$: the exposed state reads the accumulated cell, not just this step’s candidate. Slide 24’s “$h_T$” is likewise the time-indexed $h_t$.',
{text:'the clouds are in the sky',t:9}),
s('Why the belt keeps gradients','Slides 23, 26 · the same memory task','LSTM gradient | cell state gradient | forget gate | constant error flow',view(['lane'],lane,1.12),
'Along the belt one step back multiplies the gradient by the forget gate: with the gates held fixed, $\\partial c_t/\\partial c_{t-1}=f_t$. No $W_{hh}$ and no tanh slope on that path. On the memory task the [LSTM row](gL) still loses gradient along the belt (step 1 receives about $1.5\\times10^{-4}$ of it), but that is thousands of times more than the [vanilla row](gR) keeps ($4\\times10^{-8}$), and enough: the LSTM answers correctly.',
'LSTMs ease vanishing gradients because the cell state is updated additively and gated by f: when f ≈ 1 the gradient passes along the belt almost unchanged.',
'This does not make vanishing impossible: a long run of forget values below 1 still multiplies to nothing, as slide 23 warns (“still allows vanishing gradients”), and the chart shows the LSTM failing at gaps 30 and 40 too. The gates also cut off explosion, since every factor on the belt is at most 1.',
{scale:1,linear:false,clip:false}),
s('Vanilla RNN versus LSTM','Slide 26','vanilla RNN vs LSTM | comparison | wholesale change | controlled state',view(['hidden','belt'],[.1,.7,1],1.0),
'Slide 26 in one picture. The vanilla RNN rewrites its one [hidden state](h9) at every step: wholesale change, simpler, hard to learn long dependencies. The LSTM splits its state into a [belt](c9) and an exposed state and changes it deliberately through gates: more complex, easier to learn long dependencies. The price: four weight blocks instead of one, 9,054 parameters against 3,006 at this size.',
'Vanilla: simpler, one state, wholesale rewrites, hard long-term learning. LSTM: more complex, gated split state, deliberate changes, easier long-term learning.',
'Olah: almost all exciting RNN results of the time were achieved with LSTMs. Karpathy uses LSTMs for every experiment in his post and treats “RNN/LSTM” as interchangeable: the interface (state in, state out) is the same, only the update inside step(x) differs.',
{text:'the clouds are in the sky',t:9,kit:['count']}),
s('Variants: peepholes, coupled gates, GRU','Olah, Variants on LSTMs','peephole | coupled gates | GRU | gated recurrent unit | update gate | Greff | Jozefowicz',view(['cell'],cellD,1.12),
'Almost every paper uses a slightly different LSTM. Peephole connections (Gers and Schmidhuber 2000) let the gates look at the cell state. Coupled gates decide forgetting and writing together: only forget when writing something new. The GRU (Cho et al. 2014) merges the forget and input gates into one update gate and merges the cell and hidden states. It is simpler and was growing popular.',
'GRU: an update gate replaces forget + input, and the cell and hidden states are merged. Comparisons (Greff et al. 2015) found the common variants perform about the same.',
'Jozefowicz et al. (2015) tested more than ten thousand RNN architectures and found some that beat LSTMs on certain tasks, so there is no universal winner. Other directions Olah lists: Depth Gated RNNs (Yao et al. 2015) and Clockwork RNNs (Koutnik et al. 2014). A GRU has three weight blocks where an LSTM has four; the counter in the panel does the arithmetic.',
{kit:['count']})
]},
{title:'What the state learns',steps:[
s('Neurons that track something','Karpathy, Visualizing the predictions and neuron firings · slide 9','interpretable neuron | hidden unit | quote detection | URL neuron | end-to-end',view(['hidden','ub'],front,1.02),
'Which of the 32 numbers means anything? Search this network’s states on held-out text: unit 25 (marked in plum, and drawn as the [bars](ub) in front) is high just after a space and falls as a word goes on (correlation −0.64 with letters since the last space). Follow its row along the street. Karpathy found cells that switch on inside URLs, inside [[ ]] brackets, or inside quotes, about 5% of them interpretable.',
'Some hidden units learn interpretable features (inside a quote, position in a word) without being told to; most are not interpretable. The features emerge from end-to-end training on the prediction task.',
'Karpathy: nobody hard-coded “track whether you are inside a quote”; the LSTM decided it was useful for predicting the next character. He adds that these conclusions are hand-wavy: the state is high-dimensional and distributed, and the interesting examples were selected. Our search: the LSTM’s unit 20 correlates 0.66 with “just read a space”; no unit tracks punctuation (|r| < 0.3).',
{text:'the clouds are in the sky',unit:25}),
s('Plausible is not correct','Karpathy, Fun with RNNs','long-term dependency errors | LaTeX | Linux | generated text | plausibility',view(['writing','curve'],[.04,.7,1],1.06),
'Karpathy’s samples look right and are not. Generated LaTeX opens \\begin{proof} and closes \\end{lemma}; generated C uses variables it never declared and returns values from void functions. He blames dependencies that are too long-term: by the end of the proof the model has forgotten it began one. Our tiny model shows the same order of learning in its [sample](gen): local spelling first, meaning never.',
'Char-RNNs learn local syntax (spelling, brackets, indentation) well; errors come from long-term dependencies such as matching an environment opened far back.',
'Other examples from the post: Shakespeare with speaker names and line breaks, Wikipedia markup with a hallucinated URL and valid nested XML, baby names that are mostly new. Larger models made fewer long-range mistakes. Karpathy also notes RNNs memorise training sequences very well but do not always generalise in the right way.',
{temp:.8}),
s('Where this goes next','Karpathy, Further reading · Olah, Conclusion','attention | soft attention | hard attention | Neural Turing Machine | memory',view(['hidden','belt'],[.2,.62,1],1.0),
'Two limits remain. The state is the only memory, and its size is tied to compute: double the hidden size and each step costs about four times as much. Neural Turing Machines add a large external memory read through soft attention: differentiable, but every location is read a little. Hard attention reads one location: efficient, but not differentiable, so it is trained with REINFORCE. Olah’s verdict: the next big step is attention, lecture 20.',
'Attention lets each step look back at a large collection of information instead of squeezing everything into one fixed-size state; soft attention is differentiable but expensive, hard attention efficient but needs RL-style training.',
'Karpathy calls attention “the most interesting recent architectural innovation in neural networks.” Olah points to Xu et al. (2015), where a captioning RNN looks at a different part of the image for each word, and to Grid LSTMs and RNN-based generative models as other threads.')
]}
]
export const lessons=chapters.flatMap(c=>c.steps) as Lesson[]
export {left,high}
