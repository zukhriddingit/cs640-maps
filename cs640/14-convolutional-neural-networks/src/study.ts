import type {Step, Chapter, View, XYZ} from '../../../engine/types.ts'
import {D, pct, group} from './model.ts'
import {slabY} from './scene.ts'

export type Kit = 'slide2d' | 'filter' | 'conv1d' | 'params' | 'rf' | 'lens' | 'shift' | 'pool' | 'arch' | 'ladder' | 'aug'
export type Lesson = Step & {scene: {
  kit?: Kit[], window?: boolean, yolo?: boolean,
  drive?: 'slide2d' | 'slide1d' | 'ladder',
  patch?: {dx?: number, dy?: number, k1?: number[], k1name?: string, s1?: number, p1?: number, d1?: number, lad?: {layer: number, pos: number}, lens?: {k: number, s: number, p: number, d: number, preset: number}},
  pick?: {id: string, index: number}
}}
const R = D.runs, SIDE: XYZ = [.32, .42, 1], HIGH: XYZ = [.3, .75, 1]
const c1 = ['c1_0', 'c1_1', 'c1_2', 'c1_3'], p1 = ['p1_0', 'p1_1', 'p1_2', 'p1_3']
const c2 = [0, 1, 2, 3, 4, 5, 6, 7].map(k => 'c2_' + k), p2 = [0, 1, 2, 3, 4, 5, 6, 7].map(k => 'p2_' + k)
const w1 = [0, 1, 2, 3].flatMap(k => ['w1_' + k, 'b1_' + k]), w2 = [0, 1, 2, 3, 4, 5, 6, 7].map(k => 'w2_' + k), g = [0, 1, 2, 3, 4, 5, 6, 7].map(k => 'g_' + k)
const tower = ['x', ...c1, ...p1, ...c2, ...p2, 'fcw', 'scores']
const one = ['sig', 'k1d', 'z1d'], lad = ['lad0', 'lad1', 'lad2', 'lad3', 'lad4']
const down = ['dpatch', 'dsub', 'dmax', 'dmean'], up = ['dmax', 'udup', 'uunpool', 'ubil']
const augs = [0, 1, 2, 3, 4, 5, 6, 7].map(k => 'aug' + k)
const drawn = (name: string, rows: {kind: string}[]) => [name + 0, ...rows.flatMap((L, i) => L.kind === 'pool' ? [] : [name + (i + 1)])]
const alex = drawn('alex', D.alexnet.layers), vgg = drawn('vgg', D.vgg.layers)
/** Channels of one storey fanned out side by side, so every map can be read. */
const fan = (ids: string[], y: number, spacing: number, extra: Record<string, XYZ> = {}): Record<string, XYZ> =>
  Object.assign(Object.fromEntries(ids.map((id, k) => [id, [(k - (ids.length - 1) / 2) * spacing, y, 0] as XYZ])), extra)
const fanC1 = (withW = true) => fan(c1, 3.3, 9.4, withW ? Object.fromEntries([0, 1, 2, 3].flatMap(k => [['w1_' + k, [(k - 1.5) * 9.4 - 1.2, 3.3, 6.1] as XYZ], ['b1_' + k, [(k - 1.5) * 9.4 + .6, 3.3, 6.1] as XYZ]])) : {})
const fanC2 = fan(c2, 10.1, 5.9, Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map(k => ['w2_' + k, [(k - 3.5) * 5.9, 10.1, 3.6] as XYZ])))
const fanP1 = fan(p1, 6.9, 5.2)

const v = (ids: string[], o: Partial<View> = {}): View => ({ids, direction: o.direction ?? [.34, .62, 1], padding: o.padding ?? 1.15, ...o})
const L = (l: Lesson) => l
export const lessons: Lesson[] = [
  // ---------------------------------------------------------------- 1 pictures are big
  L({title: 'A tower that reads digits', source: 'Slides 1–5 · UDL ch. 10 intro', terms: ['CNN', 'image classification', 'object detection', 'semantic segmentation', 'feature map'],
    body: 'Draw a digit in the box below the map, or pick one. The [tower](scores) is a real convolutional network we trained on 6,000 of our own digits. It stands on your [drawing](x): each storey is a stack of feature maps, and every cell is a real activation. At the top are ten [class scores](scores): image classification, as on slide 3. Detection (slide 4) asks for boxes around objects. Segmentation (slide 5) asks for a label at every pixel. Both use the same convolutional building blocks.',
    takeaway: 'A network made mostly of convolutional layers is a CNN. The standard image tasks are classification, detection and segmentation.',
    deeper: 'The tower has 1,626 parameters and gets ' + pct(R.cnn.test, 2) + ' of 2,000 test digits right. Every hover card shows the numbers that went into a cell. Its layers: conv 3×3 (4 channels) → ReLU → 2×2 max pool → conv 3×3 (8 channels) → ReLU → 2×2 max pool → dense 128 → 10 → softmax.',
    view: {padding: 1.02, direction: [.34, .5, 1]}, scene: {}}),
  L({title: 'Too many weights', source: 'Slides 6–9 · UDL ch. 10 intro', terms: ['fully connected', 'dense layer', '150,528', '22 billion', 'variable size'],
    body: 'A 224×224 colour image has 224 × 224 × 3 = 150,528 numbers. Hidden layers are usually at least as big as the input, so one dense layer needs 150,528² ≈ 22.7 billion [weights](ledger). That costs training data, memory and compute. Real photos are bigger still: slide 7 has 13 million values and slide 8 has 36 million, at a different aspect ratio. Our tower\'s first layer uses 40 parameters, and that count does not change with the image size.',
    takeaway: 'Problem 1 of fully connected networks on images is size: the weight count grows with the square of the number of pixels.',
    deeper: 'Slide 6 prints 150,520 × 150,528. The book squares 150,528. Either way it is over 22 billion. For our 16×16 input, a dense layer with conv 1\'s output shape (16×16×4) would need 256 × 1,024 + 1,024 = 263,168 parameters, against 40.',
    view: v(['ledger', 'acc', 'small', 'perm'], {direction: [.25, .55, 1]}), scene: {}}),
  L({title: 'Shuffle the pixels', source: 'Slide 6 · UDL ch. 10 intro', terms: ['permutation', 'nearby pixels', 'statistically related', 'spatial structure'],
    body: 'Nearby pixels are related, but a dense layer has no idea which pixels are near each other. We tested this. We shuffled the pixel order of every image the same way and [retrained](perm). The dense network does just as well on [shuffled digits](acc) (' + pct(R.dense_perm.test) + ' vs ' + pct(R.dense.test) + '). The CNN drops from ' + pct(R.cnn.test) + ' to ' + pct(R.cnn_perm.test) + ', because shuffling destroys the local patterns it is built to read.',
    takeaway: 'Problem 2: a dense network treats every pair of inputs alike. Permute the pixels and it can be retrained to the same result.',
    view: v(['perm', 'acc'], {direction: [.2, .5, 1], padding: 1.25}), scene: {}}),
  L({title: 'Learn a pattern once', source: 'Slide 6 · UDL ch. 10 intro', terms: ['translation', 'stable under transformations', 're-learn'],
    body: 'A digit shifted by two pixels is still the same digit. But every one of the 256 inputs to a dense layer changes, so a dense network has to learn what a "7" looks like separately at every position. Compare [your drawing](ref) with the [shifted copy](x) the tower is reading now. A convolutional layer uses the same small detector everywhere, so it can learn the pattern once.',
    takeaway: 'Problem 3: the meaning of an image is stable under shifts, but a dense network must re-learn each pattern at every position.',
    view: v(['ref', 'x', 'inv', 'eqv'], {direction: [.1, .6, 1], padding: 1.2}), scene: {patch: {dx: 2, dy: 0}, kit: ['shift']}}),
  // ---------------------------------------------------------------- 2 invariance and equivariance
  L({title: 'The same answer after a shift', source: 'Slides 10–11 · UDL §10.1, Eq. 10.1', terms: ['invariance', 'f[t[x]] = f[x]', 'classification'],
    body: 'A function is invariant to a transformation $t$ if $$\\mathbf{f}[\\mathbf{t}[\\mathbf{x}]]=\\mathbf{f}[\\mathbf{x}].$$ A classifier should be: a mountain shifted left is still a mountain. Shift your digit with the arrows. The [scores](scores) barely move: the last bar of the [change chart](inv) stays small. But [conv 1](c1_0) changes a lot, so the early layers are not invariant.',
    takeaway: 'Invariant: the output stays the same when the input is transformed. Classification needs invariance.',
    view: v(['inv', 'eqv', 'ref', 'x', 'scores', ...c1], {direction: [.05, .4, 1], padding: 1.08}), scene: {patch: {dx: 2, dy: 1}, kit: ['shift']}}),
  L({title: 'The output moves with the input', source: 'Slides 12–13 · UDL §10.1, Eq. 10.2', terms: ['equivariance', 'covariance', 'f[t[x]] = t[f[x]]', 'segmentation'],
    body: 'A function is equivariant (the book also says covariant) if $$\\mathbf{f}[\\mathbf{t}[\\mathbf{x}]]=\\mathbf{t}[\\mathbf{f}[\\mathbf{x}]]:$$ the output moves in the same way as the input. A segmentation mask should follow the room it labels. Shift the drawing and watch [conv 1](c1_3) slide along with it. Shift the old map back and it matches exactly, so the first bar of the [after-undoing chart](eqv) reads 0.',
    takeaway: 'Equivariant: the output is transformed in the same way as the input. Segmentation needs equivariance, and convolution has it.',
    deeper: 'Equivariance is exact away from the border; zero padding breaks it at the edges, and the test compares interior cells only. Pool 1 can only be shifted back by whole pooled cells (2 pixels), so with an odd shift its bar shows "—".',
    view: v(['x', ...c1, 'eqv', 'inv', 'ref'], {direction: [.05, .45, 1], padding: 1.06}), scene: {patch: {dx: 2, dy: 0}, kit: ['shift']}}),
  L({title: 'Learn once, recognise anywhere', source: 'Slides 14–16 · UDL §10.2', terms: ['local patches', 'parameter sharing', 'weight sharing', 'kernel', 'filter'],
    body: 'Can a network learn something once and recognise it anywhere? Slide 16 gives two rules. First, parameters look only at local image patches: each [conv 1 cell](c1_0) reads a 3×3 window of the [input](x). Second, the same parameters are shared across the image: [filter 1](w1_0)\'s nine numbers are reused at all 256 positions. The yellow window shows one position.',
    takeaway: 'Convolutional layers look at local patches and share the same parameters across all positions.',
    view: v(['x', 'c1_0', 'w1_0', 'b1_0'], {direction: [.45, .55, 1], padding: 1.15, focus: ['x', 'c1_0', 'w1_0', 'b1_0']}), scene: {window: true, kit: ['slide2d'], patch: {dx: 0, dy: 0}}}),
  // ---------------------------------------------------------------- 3 convolution in 1D
  L({title: 'Local and shared', source: 'Slides 17–19 · UDL §10.2.1', terms: ['1D convolution', 'kernel size', 'bigger inputs', 'variable size'],
    body: 'Slide 17\'s scorecard: CNNs handle much bigger inputs and use the obvious structure. Variable-size inputs are a "no" for the classification networks shown here, but you can rescale the image as a workaround. Start in one dimension: the twelve numbers from slide 20 are the [signal](sig), a [kernel](k1d) of three weights, and the [outputs](z1d).',
    takeaway: 'CNNs: bigger inputs yes, structure yes, variable size only by rescaling.',
    view: v([...one, 'mat'], {direction: [.2, .8, 1], padding: 1.15}), scene: {kit: ['conv1d'], patch: {k1: [.33, .33, .33], k1name: 'smooth', s1: 1, p1: 1, d1: 1}}}),
  L({title: 'A kernel of three', source: 'Slides 18–19 · UDL Eq. 10.3, Fig. 10.2', terms: ['weighted sum', 'z_i', 'cross-correlation', 'kernel weights ω'],
    body: 'Each output is a weighted sum of the three nearest inputs: $$z_i=\\omega_1x_{i-1}+\\omega_2x_i+\\omega_3x_{i+1}.$$ Press play and the [kernel](k1d) slides one sample at a time. The highlighted [inputs](sig) are multiplied by $\\omega$, and the sum becomes one [output](z1d). The same three weights are used at every stop.',
    takeaway: 'A 1D convolution with kernel size K makes each output a weighted sum of K neighbouring inputs, with the same weights everywhere.',
    deeper: 'Strictly speaking this is cross-correlation. A true convolution flips the kernel (swaps $x_{i-1}$ and $x_{i+1}$). Machine learning calls the unflipped version convolution. The flip changes the sign of the difference kernel\'s output and leaves the symmetric average unchanged. Slide 20\'s code uses the same convention.',
    view: v([...one], {direction: [.15, .75, 1], padding: 1.1}), scene: {kit: ['conv1d'], drive: 'slide1d', patch: {k1: [.33, .33, .33], k1name: 'smooth', s1: 1, p1: 1, d1: 1}}}),
  L({title: 'Smooth or difference', source: 'Slide 20', terms: ['averaging kernel', 'difference kernel', 'edge detector', 'omega'],
    body: 'Slide 20 runs two kernels over the same signal. $\\omega=[0.33,0.33,0.33]$ averages, so the jumps get rounded off. $\\omega=[-0.5,0,0.5]$ takes half the difference between the neighbours on each side. It is near 0 where the signal is flat and large where it jumps: +2.6 going up, −3.45 going down. That is an edge detector. Switch kernels in the panel, or type your own.',
    takeaway: 'The kernel decides what a convolution detects: an averaging kernel smooths, a difference kernel finds edges.',
    view: v([...one], {direction: [.15, .75, 1], padding: 1.1}), scene: {kit: ['conv1d'], patch: {k1: [-.5, 0, .5], k1name: 'diff', s1: 1, p1: 1, d1: 1}}}),
  L({title: 'What happens at the edges', source: 'UDL §10.2.2, Fig. 10.2c–d · hw08', terms: ['zero padding', 'valid convolution', 'circular padding', 'reflection'],
    body: 'At $z_1$ the kernel hangs off the end of the signal. One fix is zero padding: pretend the input is 0 outside and keep all 12 outputs. Others are circular padding and reflection. The other fix is a "valid" convolution: compute only positions where the kernel fits. It adds no made-up values at the edges, but the [output](z1d) shrinks to 10.',
    takeaway: 'Valid convolution does NOT pad: it drops the edge positions, so the output is smaller than the input. Zero padding keeps the size.',
    view: v([...one, 'mat'], {direction: [.15, .75, 1], padding: 1.12}), scene: {kit: ['conv1d'], patch: {k1: [-.5, 0, .5], k1name: 'diff', s1: 1, p1: 0, d1: 1}}}),
  L({title: 'Stride, size and dilation', source: 'UDL §10.2.3, Fig. 10.3', terms: ['stride', 'kernel size', 'dilation', 'atrous', 'output size formula'],
    body: 'Stride 2 evaluates every other position, so there are about half as many [outputs](z1d). A larger kernel covers more input but costs more weights, and it is kept odd so it has a centre. Dilation (atrous, "with holes") spreads the taps apart with zeros in between: more coverage for the same weights. The output length is $$\\left\\lfloor\\frac{N+2P-D(K-1)-1}{S}\\right\\rfloor+1.$$',
    takeaway: 'Stride skips positions; kernel size widens the window at a cost in weights; dilation widens it for free by leaving holes.',
    deeper: 'The dilation rate is the number of zeros between the weights, plus one. UDL problems 10.2–10.4 write these as equations. For stride 2, $z_i=\\omega_1x_{2i-2}+\\omega_2x_{2i-1}+\\omega_3x_{2i}$. For dilation 2, $z_i=\\omega_1x_{i-2}+\\omega_2x_i+\\omega_3x_{i+2}$.',
    view: v([...one, 'mat'], {direction: [.15, .75, 1], padding: 1.12}), scene: {kit: ['conv1d'], patch: {k1: [-.5, 0, .5], k1name: 'diff', s1: 2, p1: 1, d1: 1}}}),
  L({title: 'A dense layer with rules', source: 'UDL Eqs. 10.4–10.5, Fig. 10.4 · hw08', terms: ['special case', 'weight matrix', 'tied weights', 'sparse', 'bias'],
    body: 'A convolutional layer computes $h_i=\\mathbf{a}[\\beta+\\sum_j\\omega_jx_{i+j-2}]$. A dense layer computes $h_i=\\mathbf{a}[\\beta_i+\\sum_j\\omega_{ij}x_j]$, with its own weight for every pair. Write the convolution as a [matrix](mat) and it is a dense matrix with rules: most entries are 0 and the rest repeat along a diagonal band. Twelve outputs from twelve inputs take 144 weights and 12 biases in a dense layer, but only 3 weights and 1 bias here.',
    takeaway: 'A convolutional layer is a special case of a fully connected one: most weights fixed at zero, the rest shared across positions.',
    view: v(['mat', 'sig', 'k1d'], {direction: [.1, .95, .7], padding: 1.15}), scene: {kit: ['conv1d'], patch: {k1: [-.5, 0, .5], k1name: 'diff', s1: 1, p1: 1, d1: 1}}}),
  // ---------------------------------------------------------------- 4 channels and parameters
  L({title: 'One input, four channels', source: 'Slide 21 · UDL §10.2.5, Fig. 10.5a–b', terms: ['channels', 'feature maps', 'multiple kernels', 'information loss'],
    body: 'One convolution loses information: averaging blurs, and ReLU clips everything below zero. So a layer runs several kernels in parallel. Each kernel makes its own feature map, also called a channel. Our first layer has four [filters](w1_0), so the single [input](x) becomes four maps, [channel 1](c1_0) to [channel 4](c1_3). They are fanned out here so you can read them.',
    takeaway: 'Each kernel (with its own bias) produces one channel. Several kernels in parallel give several feature maps.',
    view: {ids: [...c1, ...w1, 'x'], direction: [.06, .7, 1], padding: 1.02, layout: fanC1()}, scene: {}}),
  L({title: 'Four channels in, one out', source: 'Slide 22 · UDL §10.2.5, Fig. 10.5c', terms: ['input channels', 'sum over channels', 'C_i × K'],
    body: 'Once there are several input channels, each output channel sums over all of them. Each [conv 2 filter](w2_0) has one 3×3 slice for each of the four [pool 1 maps](p1_0): 4 × 3 × 3 = 36 weights. Their 36 products plus one bias give one value in [conv 2](c2_0). Hover a conv 2 cell to see its inputs.',
    takeaway: 'An output channel is a weighted sum over all input channels and all K kernel positions, plus one bias.',
    view: {ids: [...p1, 'c2_0', 'w2_0'], direction: [.2, .6, 1], padding: 1.12, layout: fanP1, focus: [...p1, 'c2_0', 'w2_0']}, scene: {}}),
  L({title: 'Count the parameters', source: 'Slide 23 · UDL §10.2.5, §10.3', terms: ['parameter count', 'Ω ∈ ℝ^{Ci×Co×K}', 'β ∈ ℝ^{Co}', 'biases'],
    body: 'With $C_i$ input channels, $C_o$ output channels and kernel size $K$, a 1D layer has $$\\boldsymbol\\Omega\\in\\mathbb{R}^{C_i\\times C_o\\times K},\\quad\\boldsymbol\\beta\\in\\mathbb{R}^{C_o}.$$ In 2D the kernel is $K\\times K$, so there are $C_iC_oK^2$ weights. Read it off the [shelves](w2_0): conv 1 has 1·4·9 + 4 = 40, conv 2 has 4·8·9 + 8 = 296, and the [dense head](fcw) has 1,290. None of these depends on the image size.',
    takeaway: 'Conv weights = Ci × Co × K (× K in 2D), biases = Co, independent of the input size.',
    deeper: 'UDL problem 10.8: 3 → 4 channels with K = 3 needs 36 weights and 4 biases. 4 → 10 channels with K = 5 needs 200 weights and 10 biases. Problem 10.14: 5×5 kernels, 3 → 10 channels in 2D need 750 weights and 10 biases.',
    view: v([...w1, ...w2, ...c1, ...c2], {direction: [.8, .4, 1], padding: 1.04, focus: [...w1, ...w2, ...c1, ...c2]}), scene: {kit: ['params']}}),
  // ---------------------------------------------------------------- 5 receptive fields
  L({title: 'How far one unit sees', source: 'Slides 24–25 · UDL §10.2.6, Fig. 10.6a', terms: ['receptive field', 'neighbouring pixels', 'kernel size 3'],
    body: 'The receptive field of a hidden unit is the part of the original input that can affect it. A unit in [H₁](lad1) with kernel size 3 sees 3 [input](lad0) positions. Pick a unit in the panel. The highlighted positions are worked out from the layers\' kernel sizes and strides.',
    takeaway: 'The receptive field is the region of the input that feeds into a unit. After one K = 3 layer it is 3 wide.',
    view: v(lad, {direction: [.1, .9, .75], padding: 1.15}), scene: {kit: ['ladder'], patch: {lad: {layer: 1, pos: 5}}}}),
  L({title: 'Channels do not widen the view', source: 'Slides 25, 29', terms: ['channels', 'filter size', 'receptive field independence'],
    body: 'H₁ has three channels, each with its own filter weights. But every channel at one position looks at the same three inputs, so adding channels gives more views of the same patch, not a wider one. The receptive field depends only on the kernel sizes (and strides), not on the number of channels.',
    takeaway: 'Receptive field size depends on filter size and stride, not on the number of channels.',
    view: v(lad, {direction: [.1, .9, .75], padding: 1.15}), scene: {kit: ['ladder'], patch: {lad: {layer: 2, pos: 5}}}}),
  L({title: 'Influence compounds', source: 'Slides 26–28 · UDL Fig. 10.6, problems 10.9–10.11', terms: ['growing receptive field', 'stride 2', 'support', '⊗'],
    body: 'An [H₂](lad2) unit takes three H₁ units, and each of those took three inputs, so it sees 5. Two 3-tap kernels in a row have the support of one 5-tap kernel. That is slide 27\'s $[\\omega_1,\\omega_2,\\omega_3]\\otimes[\\omega_4,\\omega_5,\\omega_6]$. [H₃](lad3) has stride 2 and sees 7. By [H₄](lad4) the stride has doubled each step, and one unit covers all 11 inputs. Press play to walk up the ladder.',
    takeaway: 'Receptive fields grow with every layer, and faster after a stride: each step adds (K − 1) × (the product of earlier strides).',
    deeper: 'The rule is to start with $R=1$ and jump $J=1$. For each layer, set $R\\mathrel{+}=(K-1)\\,d\\,J$, then $J\\mathrel{*}=s$. UDL problems: three K = 3 layers give 7 (10.9). Three K = 7 layers give 19 (10.10). (K, s, d) = (5,2,1), (3,1,1), (5,1,2) give 5, 9, 25 (10.11). With ReLUs between layers only the support argument carries over, because the kernels no longer combine into one linear kernel.',
    view: v(lad, {direction: [.1, .9, .75], padding: 1.15}), scene: {kit: ['ladder', 'rf'], drive: 'ladder', patch: {lad: {layer: 4, pos: 2}}}}),
  L({title: 'A restriction that helps', source: 'UDL §10.2.7, Figs. 10.7–10.8', terms: ['MNIST-1D', 'inductive bias', 'generalization', 'regularizer', 'overfitting'],
    body: 'A dense network can represent everything a CNN can, so why is the CNN better? Prince trains both on MNIST-1D. The CNN has 2,050 parameters, the dense net 59,065, and both fit the training data perfectly. But [test error](small) is about 17% for the CNN and 40% for the dense net. We saw the same with only 300 training digits: CNN ' + pct(D.small.cnn.test) + ', dense ' + pct(D.small.dense.test) + '. Forcing every position to be processed the same way is prior knowledge that suits images.',
    takeaway: 'The CNN wins because of its inductive bias, not its parameter count: it searches a smaller family of plausible mappings.',
    deeper: 'Prince argues that parameter count is unlikely to explain it, because overparameterization usually helps. The convolution acts like a regularizer that puts an infinite penalty on most of the functions a dense net can express. MNIST-1D was generated by translating templates, so sharing across positions is the right prior. The dense net also fits the training data faster.',
    view: v(['small', 'acc', 'ledger'], {direction: [.2, .55, 1], padding: 1.2}), scene: {}}),
  // ---------------------------------------------------------------- 6 two dimensions
  L({title: 'Slide a 3×3 window', source: 'Slide 30 · UDL Eq. 10.6, Fig. 10.9', terms: ['2D convolution', '3×3 kernel', 'h_ij', 'dot product', 'sliding window'],
    body: 'In 2D the kernel is a small square. A 3×3 kernel gives $$h_{ij}=\\mathbf{a}\\Big[\\beta+\\sum_{m=1}^{3}\\sum_{n=1}^{3}\\omega_{mn}x_{i+m-2,\\,j+n-2}\\Big].$$ Press play: the yellow window steps across the [input](x) one pixel at a time. At each stop nine products and a bias make one cell of [channel 1](c1_0). The panel shows the real numbers. Try one yourself.',
    takeaway: 'A 2D conv unit is the dot product of the kernel with the 3×3 patch under it, plus a bias, through the activation.',
    view: v(['x', 'c1_0', 'w1_0', 'b1_0'], {direction: [.4, .65, 1], padding: 1.12, focus: ['x', 'c1_0', 'w1_0', 'b1_0']}), scene: {window: true, kit: ['slide2d'], drive: 'slide2d', patch: {dx: 0, dy: 0}}}),
  L({title: 'Edit a filter', source: 'UDL §10.3 · Notes on visualization', terms: ['edge detector', 'filter weights', 'trained filters', 'Sobel'],
    body: 'Training picked these [filters](w1_0). Filters 2 and 4 are positive on top and negative on the bottom row, so they fire just above a stroke\'s lower edge. Filter 1 is an L-shaped corner. Replace one with a vertical-edge or horizontal-edge detector, or type your own nine numbers. The [map](c1_0) changes at once, and so does everything above it, up to the [scores](scores).',
    takeaway: 'A filter is a pattern detector; its output map is high wherever the input locally matches it.',
    view: {ids: [...c1, ...w1, 'x'], direction: [.06, .7, 1], padding: 1.02, layout: fanC1()}, scene: {kit: ['filter']}}),
  L({title: 'Colour images and stacks', source: 'Slide 31 · UDL §10.3, Fig. 10.10', terms: ['RGB', '3×3×3', '27 products', 'Ci × Co × K × K', '3D tensor'],
    body: 'A colour image has three input channels. A 3×3 kernel on it is 3×3×3: 27 products plus a bias for each output. Several kernels make a 3D tensor of hidden units. Our [conv 2](c2_0) does the same over four channels: 36 products per cell. Its eight [filters](w2_0) make eight maps. A layer with $K\\times K$ kernels needs $C_i\\times C_o\\times K\\times K$ weights and $C_o$ biases.',
    takeaway: 'In 2D, each output channel is a weighted sum over Ci × K × K inputs; Co channels need Ci·Co·K² weights and Co biases.',
    view: {ids: [...c2, ...w2], direction: [.05, 1.15, .75], padding: 1.03, layout: fanC2}, scene: {}}),
  L({title: 'Change the lens', source: 'UDL §10.2.2–3 in 2D', terms: ['stride 2D', 'padding 2D', 'output shape', 'kernel size 5'],
    body: 'The [lens](lens) applies one filter to your [drawing](x) with any kernel size, stride, padding and dilation. Its output shape follows the same formula on each axis. Stride 2 halves the side, valid (P = 0) loses K − 1, and padding P = (K − 1)/2 keeps it at 16. Change a setting, predict the size, then check it in the panel.',
    takeaway: 'Output side = ⌊(N + 2P − D(K − 1) − 1)/S⌋ + 1, separately for height and width.',
    view: v(['lens', 'x'], {direction: [.35, .8, 1], padding: 1.15}), scene: {kit: ['lens'], patch: {lens: {k: 3, s: 2, p: 1, d: 1, preset: 1}}}}),
  // ---------------------------------------------------------------- 7 shrinking and growing
  L({title: 'Max pooling', source: 'UDL §10.4.1, Fig. 10.11b', terms: ['max pooling', 'downsampling', '2×2', 'per channel'],
    body: 'Max pooling keeps the largest of each 2×2 block. [Pool 1](p1_0) is conv 1 at half the width and height, with the same four channels, because each channel is pooled on its own. The [bench](dmax) takes a real 4×4 patch of [conv 1](dpatch) and pools it. Pick another patch in the panel.',
    takeaway: 'Pooling downsamples each channel separately: half the width and height, the same number of channels.',
    view: v([...down, ...c1, ...p1], {direction: [.55, .55, 1], padding: 1.05, focus: [...down, 'c1_0', 'p1_0']}), scene: {kit: ['pool']}}),
  L({title: 'Three ways down', source: 'UDL §10.4.1, Fig. 10.11', terms: ['subsampling', 'stride 2', 'mean pooling', 'average pooling'],
    body: 'There are three ways to halve a map. [Subsampling](dsub) keeps every other row and column; a stride-2 convolution does the same and never computes the skipped values. [Max pooling](dmax) keeps the largest value. [Mean pooling](dmean), or average pooling, keeps the average. LeNet used average pooling; max pooling came to dominate.',
    takeaway: 'Downsample by striding (subsampling), max pooling or mean pooling; all reduce resolution, none change the channel count.',
    view: v(down, {direction: [.25, .85, 1], padding: 1.2}), scene: {kit: ['pool']}}),
  L({title: 'Partial invariance', source: 'UDL §10.4.1 · Notes (Zhang 2019)', terms: ['translation invariance', 'pooling', 'small shifts', 'max-blur-pooling'],
    body: 'Shift the input by one pixel and many 2×2 maxima stay the same, because the peak moves but stays inside its block. Across the test digits, ' + pct(D.shift.pool1Same, 0) + ' of the active pool 1 units did not change at all. The tower\'s answer was the same for ' + pct(D.shift.classAgree, 0) + ' of them. Pooling adds some invariance to small shifts on top of convolution\'s equivariance. Only some, though: in the [shift test](inv), the pooled layers still move.',
    takeaway: 'Convolution is equivariant; max pooling adds partial invariance to small translations.',
    deeper: 'Zhang (2019) measured how far CNNs really have these properties and proposed max-blur-pooling: low-pass filter, then subsample, which reduces aliasing.',
    view: v(['inv', 'eqv', 'ref', ...p1, ...p2, 'x'], {direction: [-.1, .45, 1], padding: 1.08}), scene: {kit: ['shift'], patch: {dx: 1, dy: 0}}}),
  L({title: 'Three ways up', source: 'UDL §10.4.2, Figs. 10.12–10.13 · hw08', terms: ['upsampling', 'max unpooling', 'bilinear interpolation', 'transposed convolution', 'deconvolution'],
    body: 'To go back up to a bigger map you can [duplicate](udup) each value into a 2×2 block. Or use [max unpooling](uunpool): put each value back where its maximum came from and fill the rest with 0. Or use [bilinear](ubil) interpolation. Transposed convolution reverses a stride-2 convolution, so each input spreads into three outputs. Every one of these changes the resolution, not the number of channels.',
    takeaway: 'Upsampling increases width and height; changing the number of channels is a different operation (a 1×1 convolution).',
    deeper: 'The weight matrix of a transposed convolution is the transpose of the stride-2 convolution\'s matrix. It has the right shape, but it does not undo the convolution. Odena et al. warn that it can cause checkerboard artefacts. PixelShuffle (Shi et al.) upsamples by rearranging channels into space.',
    view: v(up, {direction: [.25, .85, 1], padding: 1.2}), scene: {kit: ['pool']}}),
  L({title: 'A 1×1 convolution', source: 'UDL §10.4.3, Fig. 10.14', terms: ['1×1 convolution', 'change channels', 'network-in-network', 'pointwise'],
    body: 'To change the number of channels without changing the resolution, use a kernel of size 1. Each output is a weighted sum of all the channels at the same position, with weights of shape $1\\times1\\times C_i\\times C_o$. With a bias and activation, it is the same small dense network run at every pixel. Our conv 2 with K = 1 would turn [pool 1](p1_0)\'s four channels into eight using 4 × 8 + 8 = 40 parameters instead of 296.',
    takeaway: 'A 1×1 convolution mixes channels at each position: it changes the channel count, not the width or height.',
    deeper: 'Network-in-network (Lin et al.) alternated spatial convolutions with these per-position dense layers. They are also used to match channel counts before adding two branches (residual connections, UDL ch. 11).',
    view: v([...c1, ...p1, ...c2, ...w2], {direction: SIDE, padding: 1.05, focus: [...p1, ...c2]}), scene: {}}),
  // ---------------------------------------------------------------- 8 a whole network
  L({title: 'Smaller and deeper', source: 'UDL §10.6 · hw08', terms: ['spatial dimensions decrease', 'channels increase', 'typical CNN', 'downsample by two'],
    body: 'Climb the tower. The footprint halves at each pool, from 16×16 to 8×8 to 4×4, while the stacks get taller, from 1 channel to 4 to 8. This is the standard pattern. Convolutions alternate with downsampling by a factor of two, the spatial size shrinks and the number of channels grows. In big networks the channels double at each step.',
    takeaway: 'Through a typical CNN, width and height go down (usually by 2) while the number of channels goes up (usually by 2).',
    view: v(tower, {direction: SIDE, padding: 1.06}), scene: {}}),
  L({title: 'The cone of a deep unit', source: 'Slides 24–29 in 2D · UDL §10.2.6', terms: ['2D receptive field', 'cone', '10×10', 'integration'],
    body: 'Pick any cell in [pool 2](p2_7) or [conv 2](c2_7). Its receptive field drops onto the [input](x) as a cone. Conv 1 sees 3×3, pool 1 sees 4×4, conv 2 sees 8×8 and pool 2 sees 10×10. Deep units combine information from more and more of the image. The dense head then reads all of them, so the scores depend on every pixel.',
    takeaway: 'Each layer widens the receptive field; deep units see large regions, and the final dense layers see the whole image.',
    view: v(tower, {direction: [.42, .5, 1], padding: 1.04}), scene: {pick: {id: 'p2_7', index: 5}}}),
  L({title: 'Edges, then strokes, then digits', source: 'UDL ch. 10 Notes (visualising networks)', terms: ['feature hierarchy', 'top-activating patches', 'network dissection', 'Erhan', 'Zeiler & Fergus'],
    body: 'What does each conv 2 channel respond to? To the left of each map are the six [8×8 test patches](g_7) that excite it most, out of 2,000 digits. Conv 1\'s filters are 3×3 edge and corner pieces. Conv 2\'s channels prefer bigger parts: stroke ends, curves, crossings. The [head](fcw) combines those parts into digits.',
    takeaway: 'Early layers respond to simple local features; later layers to larger, more object-like parts.',
    deeper: 'Visualization methods in the Notes include the following. Erhan et al. optimize an input to excite one unit. Zeiler & Fergus reconstruct the input from a single unit. Mahendran & Vedaldi invert a whole layer. Bau et al.\'s network dissection correlates units with labelled colours, textures and objects. They found that earlier layers correlate with texture and colour, later ones with object type. The book adds that full understanding of large networks is not yet possible.',
    view: v([...g, ...c2], {direction: [.06, .55, 1], padding: 1.04, focus: [...g, ...c2, ...w2]}), scene: {}}),
  L({title: 'The head decides', source: 'UDL §10.6, §10.2.7 · hw08', terms: ['fully connected head', 'flatten', 'softmax', 'class probabilities', 'global integration'],
    body: 'Pool 2 is 4 × 4 × 8 = 128 numbers. They are flattened into a vector and a [dense layer](fcw) maps them to ten scores. Softmax turns the scores into [probabilities](scores). Every pool 2 value is wired to every score, so information from anywhere in the image can be combined into one decision. If the output had to be an image, a mirrored decoder would upsample instead.',
    takeaway: 'The final fully connected layer(s) integrate information across the whole input and produce the output (class probabilities).',
    view: v([...c2, ...p2, 'fcw', 'scores'], {direction: [.3, .45, 1], padding: 1.04, focus: [...p2, 'fcw', 'scores']}), scene: {}}),
  // ---------------------------------------------------------------- 9 real networks
  L({title: 'Augment the data', source: 'Slide 32 · UDL §10.5.1', terms: ['data augmentation', 'factor of 2048', 'spatial transformations', 'intensity', 'flip'],
    body: 'AlexNet multiplied its training set by 2,048 using spatial transformations and changes to the input intensities, as slide 32 shows. Here are your digit\'s [copies](aug0) under the slide\'s transformations, each run through the tower. Most keep their label. A [flip](aug1) usually does not: a mirrored 2 is not a 2. Choose only transformations that keep the label.',
    takeaway: 'Data augmentation enlarges the training set with label-preserving transformations (spatial and intensity).',
    deeper: 'At test time AlexNet averaged its predictions over five crops of the image and their mirror images. This is test-time augmentation.',
    view: v(augs, {direction: [.2, .85, 1], padding: 1.2}), scene: {}}),
  L({title: 'AlexNet', source: 'UDL §10.5.1, Fig. 10.16 · Notes (LeNet)', terms: ['AlexNet', 'ImageNet', 'ReLU', 'dropout', 'weight decay', 'LeNet', '60 million'],
    body: 'In 2012 AlexNet was the first CNN to do well on ImageNet (1,000 classes, 1.28 million training images). It has eight layers: five [convolutional](alex1) layers starting with 11×11 kernels at stride 4, then three [fully connected](alex9) layers, with ReLU activations. It has about 60 million [parameters](archp), most of them in the dense layers. It used dropout and weight decay, and its top-5 error was 16.4%. Its precursor LeNet (1998) read 28×28 digits like ours, with sigmoid activations and average pooling.',
    takeaway: 'AlexNet (2012): 5 conv + 3 FC layers, ReLU, ~60 M parameters mostly in the FC layers; it kick-started modern deep learning.',
    deeper: 'Shapes from the book: 224² → 55²×96 → pool → 27²×256 → pool → 13²×384 → 13²×384 → 13²×256 → pool → 6²×256 = 9,216 → 4,096 → 4,096 → 1,000. The first layer has 11·11·3·96 + 96 = 34,944 parameters. The three FC layers have 37.7 M, 16.8 M and 4.1 M. Counted without AlexNet\'s two-GPU channel groups the total is ' + group(D.alexnet.total) + '; with them it is ' + group(D.alexnet.grouped) + '. Before deep nets (2011), the best top-5 error was about 25%. Five years after AlexNet, networks beat humans.',
    view: v(alex, {direction: [.12, .42, 1], padding: 1.06}), scene: {kit: ['arch']}}),
  L({title: 'VGG: deeper is better, until it is not', source: 'UDL §10.5.1, Fig. 10.17 · §10.6 · Notes', terms: ['VGG', 'depth', '19 layers', '144 million', 'residual connections', 'GoogLeNet', 'inception'],
    body: '[VGG](vgg1) repeats 3×3 convolutions with max pooling. The spatial size falls as the channels rise, and three FC layers sit at the end. It has 19 layers and 144 million [parameters](archp), and its top-5 error was 6.8%. The main change from AlexNet was depth, and for several years deeper meant better. But past some depth, plain networks get hard to train. Residual connections (next chapter) fix that.',
    takeaway: 'VGG showed that depth matters; beyond a certain depth training breaks down, which motivated residual connections.',
    deeper: 'Other ImageNet milestones in the Notes: network-in-network (1×1 convolutions), Zeiler & Fergus, and GoogLeNet\'s inception blocks. Inception blocks run several kernel sizes in parallel, which in effect lets the network learn its filter size. Normalization layers also help very deep networks train.',
    view: v([...vgg, ...alex], {direction: [.12, .5, 1], padding: 1.05}), scene: {kit: ['arch']}}),
  L({title: 'Detect and segment', source: 'Slides 4–5 · UDL §10.5.2–3, Figs. 10.18–10.20', terms: ['YOLO', 'bounding boxes', '7×7 grid', 'encoder–decoder', 'hourglass', 'semantic segmentation', 'transfer learning'],
    body: 'YOLO (You Only Look Once) resizes the image to 448×448 and runs 24 conv layers down to a 7×7 grid. Each grid cell predicts a class and a few boxes: centre, width, height and a confidence. The grid is drawn over your [drawing](x). Weak boxes are dropped and duplicates suppressed. YOLO is pretrained on ImageNet and then fine-tuned. Segmentation networks go down like VGG and then back up with [unpooling](uunpool) and deconvolution, ending with a 1×1 conv and a per-pixel softmax: an encoder–decoder.',
    takeaway: 'Detection (YOLO) predicts classes and boxes on a coarse grid; segmentation uses an encoder–decoder that upsamples back to a label per pixel.',
    deeper: 'Proposal-based detectors (R-CNN and its successors) propose regions first and then classify them. YOLO does everything in one pass. Noh et al.\'s segmentation network outputs 224×224×21 class probabilities. A greedy step then grows connected regions class by class.',
    view: v(['x', 'uunpool', 'udup', 'ubil', ...c1], {direction: [.4, .6, 1], padding: 1.08, focus: ['x', 'uunpool', 'udup', 'ubil']}), scene: {yolo: true}}),
]
export const chapters: Chapter[] = (() => {
  const names: [string, number][] = [['Pictures are big', 4], ['Invariance and equivariance', 3], ['Convolution in 1D', 6], ['Channels and parameters', 3], ['Receptive fields', 4], ['Two dimensions', 4], ['Shrinking and growing', 5], ['A whole network', 4], ['Real networks', 4]]
  let k = 0
  return names.map(([title, n]) => ({title, steps: lessons.slice(k, k += n)}))
})()
export const overview: View = {padding: 1.02, direction: [.34, .5, 1]}
void slabY; void HIGH
