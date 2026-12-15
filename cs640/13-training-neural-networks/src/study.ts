import type {Step, Chapter, XYZ} from '../../../engine/index.ts'
import type {State} from './scene.ts'
import {LR, GB, MLP, lin, gab} from './scene.ts'
import {mse, popLoss, optimize, lossAt, fmt} from './model.ts'

const R = String.raw
export type Place = 'overview' | 'board' | 'boardBowl' | 'tt' | 'decomp' | 'bells' | 'lik' | 'rule' | 'bern' | 'soft' |
  'bowl' | 'terrains' | 'gab' | 'gabBoard' | 'graph' | 'net' | 'deep'
export type Widget = 'checker' | 'slide31' | 'epochs' | 'code'
export type Lesson = Step & {place: Place, set?: Partial<State>, drive?: 'bT' | 'gT' | 'walkT' | 'train', widget?: Widget}

// Numbers quoted in the prose, computed from the same data the scene draws.
const fit = LR.fit
const trF = mse(fit[0], fit[1], LR.x, LR.y), teF = mse(fit[0], fit[1], LR.xt, LR.yt), popF = popLoss(fit[0], fit[1])
const gdRun = optimize(gab, {opt: 'gd', alpha: 3, batch: 99, start: GB.start as [number, number], steps: 400, seed: 1})
const gdEnd = [gdRun.path[2 * gdRun.n], gdRun.path[2 * gdRun.n + 1]], gdLoss = lossAt(gab, gdEnd[0], gdEnd[1])
const glob = GB.mins[0]
const crit = 2 / LR.eig[1]
const slow = optimize(lin, {opt: 'gd', alpha: .05, batch: 99, start: LR.start as [number, number], steps: 200, seed: 1})
const c0 = MLP.curves['0.0'], c2 = MLP.curves['0.01']
const pct = Math.round(GB.walkers.won / GB.walkers.n * 100)
const tagUDL5 = 'UDL Ch. 5', tagUDL6 = 'UDL Ch. 6'
void tagUDL5; void tagUDL6

const L = (o: Omit<Lesson, 'view'> & {view?: Lesson['view']}): Lesson => ({view: {}, ...o})
const ch1: Lesson[] = [
  L({title: 'Data, losses, landscapes, walkers', place: 'overview', source: 'Slides 1–2 · the whole map', terms: ['overview', 'plan'],
    set: {bells: 0, test: false, family: false, resid: true, bSet: ['gd'], bT: 10, gSet: ['gd'], gT: 400, walkers: false, marks: 1},
    body: 'Five places on one table, in the lecture’s order. Front left, twelve [training points](lr-board) and the losses measured on them. Next to them the same points read as [likelihoods](lik). At the back, two loss landscapes where gradient descent walks: a smooth [bowl](bowl-base) for a straight line and a [rugged terrain](gab-base) for a wiggly model, with the [little network](g-z) that computes its height in front. Front right, a [network](mlp-grid) trains while its [loss curves](mlp-board) draw.\n\nOne rule ties it together: every point of a landscape is one model of the data in front of it.',
    takeaway: 'Learning = choose a loss that says how wrong a model is, then search for the parameters that make it small.',
    deeper: 'The lecture has three parts: what learning is, where loss functions come from, and gradient descent. The assigned readings are Prince, Understanding Deep Learning (UDL) Ch. 5 (loss functions) and Ch. 6 (fitting models); most chapters here draw on them. Anything taken from a reading carries its tag under the title. UDL writes the weights as ϕ and the number of examples as I; the slides write θ and n (or m). The map uses the slides’ notation except on the rugged terrain, which is UDL’s own example.'}),
  L({title: 'Learning is picking a function', place: 'board', source: 'Slides 3–4', terms: ['hypothesis', 'function family', 'learning'],
    set: {family: true, resid: false, test: false, bells: 0},
    body: 'Twelve (x, y) pairs sit on the [board](lr-board). Learning means choosing, from a family of functions we are willing to consider, the one that best matches them. The faint lines are a few members of the family of straight lines; the dark line is the current pick.\n\nSo two choices come before any data: which functions to consider, and what “best” means.',
    takeaway: 'A model is a family of functions; learning picks one member using data.'}),
  L({title: 'How wrong is a line?', place: 'tt', source: 'Slide 5', terms: ['loss function', 'squared error', 'mean squared error', 'training loss'],
    set: {family: false, resid: true},
    body: R`A loss function puts a number on the model’s mistakes. For one point the squared error is $l(\hat y,y)=(\hat y-y)^2$: the square of each vermilion [residual](lr-board). Averaged over the n training points it is the training loss

$$L_{train}(h)=\frac1n\sum_{i=1}^n l\big(h(x^{(i)}),y^{(i)}\big)$$

shown as the first bar of [train · test · population](tt). Move θ0 and θ1 in the dock and watch the residuals and the bar move together.`,
    takeaway: 'The loss measures the cost of mistakes; training loss is the average loss over the training examples.'}),
  L({title: 'Parameters pick the function', place: 'boardBowl', source: 'Slide 6 · UDL §6.1.1', terms: ['parameters', 'parameter space', 'y = mx + b'],
    set: {resid: true, bSet: ['gd'], bT: 0},
    body: R`Fix the family to lines $y=mx+b$ and the question becomes: which two numbers? The slides call them $\theta=(\theta_0,\theta_1)=(b,m)$. Every pair is one line on the [board](lr-board) and one point on the [bowl](bowl-base) behind it; the black pin on the bowl is the line you see. The height there is the loss of that line.

Drag θ in the dock: the pin slides over the bowl while the line swings on the board. The best line is the lowest point.`,
    takeaway: 'Given a function family, learning = finding the parameter values with the lowest loss.',
    deeper: 'UDL Fig. 6.1 makes the same link: a heatmap of the loss over (intercept, slope) next to the lines each point stands for.'}),
  L({title: 'Empirical risk minimisation', place: 'board', source: 'Slide 7', terms: ['empirical risk minimization', 'ERM', 'risk', 'iid assumption', 'overfitting'],
    set: {test: false, resid: true},
    body: 'Risk means expected loss; empirical risk is the loss on the training data. Empirical risk minimisation (ERM) is the principle that models should be optimised to reduce the empirical risk, because such models are most likely to perform well on similar data.\n\nIt rests on an explicit assumption: the “real” data will have the same distribution as the training data. And the slide raises the worry straight away: overfitting.',
    takeaway: 'ERM minimises training loss and assumes future data are drawn from the same distribution as the training data.'}),
  L({title: 'Training loss is skewed low', place: 'tt', source: 'Slide 9', terms: ['test loss', 'train/test split', 'held-out data', 'generalization'],
    set: {test: true, t0: fit[0], t1: fit[1]},
    body: 'Twelve grey [test points](lr-board) come from the same source but were never used to fit. The line now is the least-squares fit: the line with the lowest training loss. Its training loss is ' + fmt(trF) + ', its test loss ' + fmt(teF) + ', and its exact loss on all future data ' + fmt(popF) + ' ([bars](tt)).\n\nWhy is the training loss low? The line was chosen to suit exactly those twelve points, noise included. Best practice: train on some data, test on different data. If training and test loss differ a lot, the model has fitted quirks of its sample that do not carry over.',
    takeaway: 'Judge a model on data it was not trained on; a large train–test gap signals overfitting.'}),
  L({title: 'Four reasons for error', place: 'decomp', source: 'Slide 8', terms: ['error decomposition', 'irreducible error', 'approximation error', 'optimization error', 'generalization gap'],
    set: {test: true, truth: true, t0: LR.hhat[0], t1: LR.hhat[1]},
    body: R`The slide splits the loss of our learned model $\hat h$ on the whole population into four pieces:

$$\begin{aligned}L_{pop}(\hat h)=\;&L_{pop}(f^*)+\big(L_{train}(h^*_{train})-L_{pop}(f^*)\big)\\&+\big(L_{train}(\hat h)-L_{train}(h^*_{train})\big)+\big(L_{pop}(\hat h)-L_{train}(\hat h)\big)\end{aligned}$$

[Noise](dec0) no model can remove (the dashed curve is the true $f^*$); [approximation](dec1): how well the best line $h^*_{train}$ fits the training data; [optimisation](dec2): what our optimiser has not yet squeezed out (this line stopped after 10 steps of gradient descent); and the [generalisation gap](dec3). They stack to [L_pop](dec4). The data were simulated, so every term is exact. Press “least-squares fit” in the dock: the optimisation bar vanishes.`,
    takeaway: 'Population loss of the learned model = irreducible error + approximation error + optimisation error + generalisation gap.',
    deeper: 'Here the true mean is 0.35 + 0.75x + 0.2 sin 4x and the noise sd is 0.05 + 0.12x, x uniform on [0, 2]. The approximation term compares training loss with the noise floor, so it can come out negative when the best line happens to fit the noise of this particular sample.'}),
]

const ch2: Lesson[] = [
  L({title: 'Is there a principled loss?', place: 'board', source: 'Slides 11–12', terms: ['mean squared error', 'L2 loss', 'mean absolute error', 'L1 loss', 'cross entropy', 'point estimate'],
    set: {bells: 0, test: false, truth: false, resid: true, t0: fit[0], t1: fit[1]},
    body: 'Mean squared error (L2), mean absolute error (L1), binary and multi-class cross-entropy: which one, and why? So far the model gave a point estimate, one y per x, as if the real values had no variation. Judged by exact equality it would be “always wrong”; the loss only measured how wrong.\n\nWhat is our actual model of the data, or what should it be?',
    takeaway: 'A point-estimate loss hides an assumption about the noise; stating it tells you which loss to use.'}),
  L({title: 'Predict a distribution', place: 'bells', source: 'Slide 13 · UDL §5.1, Fig. 5.1', terms: ['conditional distribution', 'Pr(y|x)', 'distribution parameters'],
    set: {bells: 1, resid: false},
    body: 'Instead of one number per x, predict a distribution over y. The [bells](lr-board) now stand on the board: at each training input the model predicts a normal distribution whose mean is the line.\n\nUDL makes this the general view: the model computes a conditional distribution Pr(y | x), and the network’s outputs are the parameters of that distribution (here the mean). UDL writes the network weights as ϕ and the distribution’s parameters as θ; the slides use θ for the weights.',
    takeaway: 'In maximum likelihood the model outputs a distribution over y; the network predicts that distribution’s parameters (hw 7 T/F 4: true).'}),
  L({title: 'Likelihood', place: 'lik', source: 'Slides 14–15 · UDL §5.1.2', terms: ['likelihood', 'maximum likelihood', 'P(D|θ)', 'argmax'],
    set: {bells: 1},
    body: R`Maximum likelihood picks the parameters that make the observed data most probable: $\arg\max_\theta P(D\mid\theta)$. The ochre stalk at each point is its likelihood: the height of its own bell at its observed y. The same twelve numbers stand in a [row](lik) on the bench.

A subtlety from both sources: as a function of y with θ fixed, $P(y\mid\theta)$ is a distribution; as a function of θ with the data fixed, it is a likelihood, and it need not sum to one.`,
    takeaway: 'Likelihood = probability (density) of the observed data given the parameters, viewed as a function of the parameters.'}),
  L({title: 'Independent points multiply', place: 'lik', source: 'Slide 16 · UDL eq. 5.2', terms: ['iid', 'independent and identically distributed', 'product'],
    body: R`Assume the data are independent and identically distributed (iid): loosely, points do not interact, and the noise on one says nothing about another. Then the likelihood of the whole set is a product:

$$P(D\mid\theta)=\prod_i P(D_i\mid\theta)$$

the product of the twelve [bars](lik). UDL names the two assumptions: every output has the same form of distribution, and outputs are conditionally independent given their inputs. The slide adds: not 100% true in practice, especially for “close” data points.`,
    takeaway: 'Under the iid assumption the likelihood of the dataset is the product of the per-point likelihoods.'}),
  L({title: 'Products underflow', place: 'rule', source: 'Slides 17–18 · UDL §5.1.3', terms: ['underflow', 'floating point', 'log likelihood', 'numerical representation'],
    set: {rows: 1075}, widget: 'code',
    body: R`Multiply enough numbers below one and the result vanishes. A million rows at probability 0.5 give $2^{-1000000}\approx10^{-301030}$, while the smallest 64-bit number is about $2.2\times10^{-308}$. On the [ruler](rule) the product of halves falls one notch per row; in this browser it becomes exactly 0 at 1,075 rows. Slide the rows in the dock.

The fix: take logs. Log turns the product into a sum, $\sum_i\log P(D_i\mid\theta)$, which for a million halves is just −693,147.`,
    takeaway: 'Training uses log-likelihoods because the product of many probabilities underflows to zero; the sum of logs does not (hw 7 Q2).',
    deeper: 'Strictly, 2.2 × 10⁻³⁰⁸ is the smallest normal double; subnormal numbers continue down to 4.9 × 10⁻³²⁴ with less precision, which is why the halves last until 1,074 rows.'}),
  L({title: 'Negative log-likelihood is a cost', place: 'lik', source: 'Slides 18–20 · UDL §5.1.3–5.1.4', terms: ['negative log likelihood', 'NLL', 'monotonic', 'cost function'],
    body: R`Log is monotonically increasing, so it never moves the maximum: all three forms pick the same θ.

$$\arg\max_\theta\prod_i P(D_i\mid\theta)=\arg\max_\theta\sum_i\log P(D_i\mid\theta)=\arg\min_\theta-\sum_i\log P(D_i\mid\theta)$$

The last step multiplies by −1 so that maximising becomes minimising: the negative log-likelihood is an ordinary cost function. Each point contributes −log of its [stalk](lik); hover a bar to read it.`,
    takeaway: 'Maximising the likelihood = minimising the negative log-likelihood; log keeps the argmax and minus turns it into a cost.'}),
  L({title: 'Gaussian noise gives least squares', place: 'bells', source: 'Slides 21–23 · UDL §5.3.1, Fig. 5.4', terms: ['Gaussian noise', 'normal distribution', 'least squares', 'maximum likelihood'],
    set: {bells: 1, resid: true},
    body: R`Suppose $y^{(i)}\sim N(h_\theta(x^{(i)}),\sigma^2)$: the line predicts the mean and the error is normal with mean 0 and standard deviation σ. Then each point costs

$$-\log P(y^{(i)}\mid\theta,\sigma)=\tfrac12\log 2\pi\sigma^2+\frac{(y^{(i)}-h_\theta(x^{(i)}))^2}{2\sigma^2}$$

The first term and the factor $1/2\sigma^2$ do not depend on θ, so the argmin is $\arg\min_\theta\sum_i(y^{(i)}-h_\theta(x^{(i)}))^2$: least squares. Move the line: as a residual shortens, its bell lifts its stalk.`,
    takeaway: 'Least squares = maximum likelihood when the noise is independent Gaussian and the model predicts the mean.',
    deeper: 'UDL then adds the inference step (§5.1.5): to predict, return the whole distribution or its most probable y. For the normal that is the mean, so the prediction is the line itself. The four-step recipe (§5.2): choose a distribution over the output domain, let the model predict its parameters, minimise the NLL on the training pairs, and at test time return the distribution or its maximum. The slide’s point (25): modelling assumptions drive the loss.'}),
  L({title: 'How wide is the bell?', place: 'bells', source: 'UDL §5.3.3–5.3.4, Fig. 5.5', terms: ['variance', 'homoscedastic', 'heteroscedastic', 'uncertainty'],
    set: {bells: 2},
    body: 'Least squares never needed σ, but it can be learned too. With the line fixed, the NLL is lowest when σ² equals the mean squared residual (here σ = ' + fmt(LR.sigma) + '). That model is homoscedastic: one spread everywhere.\n\nThis data’s noise grows with x. A heteroscedastic model predicts the spread as a second output, σ(x) = f₂(x), squared so the variance stays positive. The [bells](lr-board) now narrow on the left and widen on the right, and the [likelihoods](lik) change with them. Switch between the two in the dock.',
    takeaway: 'The model can also predict the uncertainty: constant σ (homoscedastic) or input-dependent σ(x) (heteroscedastic).',
    deeper: 'UDL keeps the variance positive by squaring the second output, σ² = f₂². The map uses σ(x) = exp(c + dx), another positive map, because with only twelve points a squared linear σ can shrink to zero at one point and make the likelihood unbounded (it did here). Fitted by maximum likelihood: mean ' + fmt(LR.het[0], 3) + ' + ' + fmt(LR.het[1], 3) + 'x, σ(x) = exp(' + fmt(LR.het[2], 2) + ' + ' + fmt(LR.het[3], 2) + 'x).'}),
  L({title: 'Binary labels: Bernoulli', place: 'bern', source: 'Slide 24 · UDL §5.4', terms: ['Bernoulli', 'binary classification', 'logistic sigmoid', 'binary cross-entropy', 'BCE'],
    set: {bells: 1},
    body: R`For labels y ∈ {0, 1} the right distribution is Bernoulli: $P(y=1)=\lambda$, $P(y=0)=1-\lambda$, or in one line $(1-\lambda)^{1-y}\lambda^y$. A network output can be any real number, so it is squashed into [0, 1] by the logistic sigmoid $\lambda=\mathrm{sig}(f)=1/(1+e^{-f})$. The negative log-likelihood is the binary cross-entropy

$$L=\sum_i -(1-y_i)\log(1-\lambda_i)-y_i\log\lambda_i$$

Each ochre stalk on the [board](bern-board) is the probability the fitted curve gives the observed label. To predict, output 1 when λ > 0.5.`,
    takeaway: 'Binary labels → Bernoulli likelihood → sigmoid output → binary cross-entropy loss.',
    deeper: 'Slide 24’s question: what single p maximises the likelihood of 0–1 data? Setting the derivative of Σ[y log p + (1 − y) log(1 − p)] to zero gives p = the fraction of ones. For a Gaussian, the ML mean is the sample mean and the ML variance divides by n. Here the 20 points are UDL problem 6.4’s: 10 from N(−1, 1) labelled 0, 10 from N(1, 1) labelled 1.'}),
  L({title: 'Many classes: softmax', place: 'soft', source: 'UDL §5.5, eq. 5.22–5.24', terms: ['categorical distribution', 'softmax', 'multiclass cross-entropy', 'logits'],
    body: R`For one of K classes use the categorical distribution: K probabilities, each in [0, 1], summing to one. The network produces K raw [scores](soft-z); softmax exponentiates them (positive) and divides by their sum (total one):

$$\mathrm{softmax}_k(z)=\frac{e^{z_k}}{\sum_{k'}e^{z_{k'}}}$$

giving the [probabilities](soft-p). The loss for a labelled example is −log of the true class’s probability, which equals $\log\sum_k e^{z_k}-z_y$: the multiclass cross-entropy. Change the scores in the dock.`,
    takeaway: 'K classes → categorical likelihood → softmax output → multiclass cross-entropy.'}),
  L({title: 'Any output, the same recipe', place: 'lik', source: 'UDL §5.5.1, §5.6, Fig. 5.11', terms: ['Laplace', 'Poisson', 'von Mises', 'beta', 'multiple outputs', 'recipe'],
    body: 'The recipe works for any kind of output: pick a distribution defined on the output’s domain and minimise its negative log-likelihood. UDL’s table: real numbers → normal (or Laplace / t for robust regression; Laplace gives mean absolute error and predicts the median); positive reals → exponential or gamma; proportions in [0, 1] → beta; counts → Poisson; angles → von Mises; rankings → Plackett–Luce.\n\nSeveral outputs at once (say, a molecule’s melting and boiling points) are usually treated as independent, so the likelihood multiplies and the NLL adds one term per output (UDL eq. 5.26).',
    takeaway: 'Choose the distribution by the output’s domain; independent outputs add their NLL terms.'}),
  L({title: 'Cross-entropy is the same loss', place: 'bells', source: 'UDL §5.7, Fig. 5.12', terms: ['cross-entropy', 'KL divergence', 'empirical distribution'],
    set: {bells: 1},
    body: R`Where does the name cross-entropy come from? Treat the data as an empirical distribution q: a spike of mass 1/I at each observed y. Make the model’s distribution p close to it by minimising the KL divergence

$$D_{KL}(q\Vert p)=\int q\log q-\int q\log p$$

The first term does not depend on the parameters. The second, $-\int q\log p$, is the cross-entropy; with q made of spikes it is exactly the average negative log-likelihood. So minimising cross-entropy and maximising likelihood are the same criterion.`,
    takeaway: 'Cross-entropy loss = negative log-likelihood: both come from fitting the model distribution to the data’s empirical distribution.'}),
]

const ch3: Lesson[] = [
  L({title: 'Walk downhill', place: 'boardBowl', source: 'Slide 28 · UDL §6.1', terms: ['gradient descent', 'learning rate', 'gradient', 'iterative'],
    set: {bSet: ['gd'], bT: 0, bStart: [LR.start[0], LR.start[1]], grad: true, resid: true, bells: 0}, drive: 'bT', seconds: 50,
    body: R`How do we find the lowest point? Start from an arbitrary choice of parameters and repeatedly make small changes that reduce the cost. UDL’s two steps, repeated:

1. compute the derivatives of the loss with respect to the parameters, $\partial L/\partial\phi$;
2. update $\phi\leftarrow\phi-\alpha\,\partial L/\partial\phi$.

The gradient points uphill, so we step against it, scaled by the learning rate α. Press play: the walk crosses the [bowl](bowl-base) and each step’s line appears on the [board](lr-board).`,
    takeaway: 'Gradient descent: compute the gradient of the loss, then move the parameters a step of size α in the opposite direction (hw 7 T/F 5, Q3).'}),
  L({title: 'Training in four lines', place: 'bowl', source: 'Slide 29 · UDL §6.1', terms: ['implementation', 'pseudocode', 'stopping criterion'],
    widget: 'code', set: {bSet: ['gd'], bT: 200},
    body: 'This loop is all of training. Predict, measure the losses, compute the gradient, step. α is the learning rate.\n\nWhen does it stop? At a minimum the surface is flat, so the gradient is zero and the parameters stop changing. In practice we stop when the gradient magnitude becomes very small (UDL). Hover the bowl near the [least-squares point](bowl-base) to watch |∇J| shrink.',
    takeaway: 'Each iteration: predictions → losses → gradient → θ ← θ − α·gradient; stop when the gradient is tiny.'}),
  L({title: 'Deriving the gradient', place: 'bowl', source: 'Slide 30 · UDL eq. 6.6–6.7', terms: ['gradient', 'partial derivative', 'linear regression', 'J(θ)'],
    set: {grad: true, bT: 0},
    body: R`For $h_\theta(\mathbf x)=\theta^\top\mathbf x$ (with $x_0=1$, so θ0 is the intercept) and

$$J(\theta)=\frac1{2m}\sum_{i=1}^m(\theta^\top\mathbf x^{(i)}-y^{(i)})^2$$

$$\frac{\partial J}{\partial\theta_j}=\frac1m\sum_{i=1}^m(\theta^\top\mathbf x^{(i)}-y^{(i)})x_j^{(i)}$$

so $\nabla_\theta J=\frac1m\sum_i(\theta^\top\mathbf x^{(i)}-y^{(i)})\mathbf x^{(i)}$: each point’s residual times its input, averaged. The vermilion [arrow](bowl-base) is −∇J at the pin. The gradient of a sum is the sum of the per-example gradients (UDL eq. 6.6), which is what makes minibatches possible later.`,
    takeaway: 'For linear regression ∇J = (1/m) Σ (θᵀx⁽ⁱ⁾ − y⁽ⁱ⁾) x⁽ⁱ⁾: residual times input, averaged over examples.',
    deeper: 'UDL sums instead of averaging and drops the ½: ∂ℓᵢ/∂ϕ = 2(ϕ0 + ϕ1xᵢ − yᵢ)·(1, xᵢ). The 1/(2m) only rescales the gradient, so it changes which α works but not where the minimum is.'}),
  L({title: 'Will α = 1 work?', place: 'bowl', source: 'Slide 31', terms: ['learning rate', 'oscillation', 'φ²'],
    widget: 'slide31', set: {bSet: ['gd'], bA: {gd: 1.15, sgd: .3, momentum: .8, nesterov: .8, rmsprop: .05, adam: .05, sign: .05, line: 4}, bT: 0, grad: false}, drive: 'bT',
    body: R`Slide 31’s question, on the simplest loss $L(\phi)=\phi_0^2$. Its gradient is $2\phi_0$, so one step with α = 1 gives $\phi_0-2\phi_0=-\phi_0$: from 3 to −3 to 3, forever. It never converges. Any α above 1 makes it grow; α = 0.5 lands exactly on 0 in one step. Try it in the box below.

The [bowl](bowl-base) does the same in two dimensions: at α = 1.15 the walk bounces across the steep side of the valley.`,
    takeaway: 'α = 1 on φ² flips φ to −φ forever: too large a learning rate oscillates or diverges.'}),
  L({title: 'Too small, too large', place: 'bowl', source: 'Slides 31–32', terms: ['learning rate', 'divergence', 'convergence speed'],
    set: {bSet: ['gd'], bA: {gd: .05, sgd: .3, momentum: .8, nesterov: .8, rmsprop: .05, adam: .05, sign: .05, line: 4}, bT: 200},
    body: 'A tiny α is safe but slow: at α = 0.05 the walk is still short of the floor after 200 steps (J = ' + fmt(lossAt(lin, slow.path[400], slow.path[401]), 4) + ' against the minimum ' + fmt(lossAt(lin, fit[0], fit[1]), 4) + '). Raise α in the dock. The valley is steep across (curvature ' + fmt(LR.eig[1], 2) + ') and shallow along (' + fmt(LR.eig[0], 2) + '); past α ≈ 2 / ' + fmt(LR.eig[1], 2) + ' = ' + fmt(crit, 2) + ' each step overshoots further than the last and the walk diverges off the bowl.\n\nThe slide’s practical answer: pick a learning rate that is right-sized for speed while still converging.',
    takeaway: 'Too small α: slow. Too large: oscillation, then divergence. Pick the largest α that still converges.',
    deeper: 'For a quadratic loss with Hessian H, fixed-step gradient descent converges exactly when α < 2/λmax(H). Here H = XᵀX/m of the twelve inputs. A line search (next step) sidesteps the choice.'}),
  L({title: 'Search along the line', place: 'bowl', source: 'Slide 32 · UDL §6.1, Fig. 6.10', terms: ['line search', 'golden-section search', 'bisection', 'bracketing', 'zigzag'],
    set: {bSet: ['line'], bT: 12}, drive: 'bT',
    body: 'The slide’s “naive algorithm”: at each step search along the gradient direction for the lowest loss (golden-section, Fibonacci or bisection search), move there, and repeat with the new gradient. UDL calls this line search; its bracketing version evaluates two interior points and throws away the side with the higher loss.\n\nWatch it on the [bowl](bowl-base): each move lands where the loss along the line is lowest, so the next gradient is perpendicular to the last. Down a narrow valley that means zigzags (UDL problem 6.7).',
    takeaway: 'Line search picks the step length by minimising the loss along the gradient direction; exact line search zigzags in narrow valleys.'}),
  L({title: 'Convex or not', place: 'terrains', source: 'Slides 32–33 · UDL §6.1.2', terms: ['convex', 'convexity', 'global minimum', 'non-convex', 'differentiable'],
    set: {bSet: ['gd'], bA: {gd: .5, sgd: .3, momentum: .8, nesterov: .8, rmsprop: .05, adam: .05, sign: .05, line: 4}, bT: 200, gSet: ['gd'], gT: 400, marks: 1},
    body: 'A loss is convex if every chord, the segment between two points on the surface, lies above it. Then there is one minimum, and walking downhill from anywhere reaches it within the desired tolerance. The least-squares loss of linear regression is convex: the [bowl](bowl-base). The loss surfaces of shallow and deep networks are not, as the [rugged terrain](gab-base) shows.\n\nGradient descent applies to most learning problems: it only needs a differentiable loss. Properties like convexity are what guarantee it finds the optimum.',
    takeaway: 'Least squares for linear regression is convex, so gradient descent reaches the global minimum from any start; network losses are non-convex (hw 7 T/F 6: true).',
    deeper: 'UDL’s test: if the Hessian (matrix of second derivatives) has only positive eigenvalues everywhere, the function is convex. For linear regression the Hessian is XᵀX/m, positive definite whenever there are two different x values (UDL problem 6.2).'}),
  L({title: 'One step by hand', place: 'bowl', source: 'Exam practice · UDL eq. 6.3, 6.11, 6.15–6.17', terms: ['hand computation', 'gradient step', 'momentum step', 'Adam step', 'practice'],
    widget: 'checker', set: {bSet: ['gd'], bT: 1},
    body: 'Exams ask for one gradient-descent or momentum step by hand. A fresh problem is in the box below: compute the gradient, then the new parameters, type your numbers and check. “New problem” draws another.',
    takeaway: 'GD: φ − α∇L. Momentum (UDL form, m₀ = 0): m₁ = (1 − β)∇L, then φ − α m₁. Adam’s first step moves each coordinate by about α against the sign of its gradient.'}),
]

const ch4: Lesson[] = [
  L({title: 'A model with two knobs', place: 'gabBoard', source: 'UDL §6.1.2, Fig. 6.2–6.4', terms: ['Gabor model', 'non-convex', 'loss surface'],
    set: {gSet: ['gd'], gT: 0, marks: 0, walkers: false},
    body: R`To see a non-convex loss, UDL uses a model with only two parameters, the Gabor model

$$f[x,\phi]=\sin(\phi_0+0.06\phi_1x)\,\exp\!\big(-(\phi_0+0.06\phi_1x)^2/32\big)$$

φ0 shifts the wave and φ1 squeezes it. The 28 noisy points on the [board](gab-board) were made with φ = (0, 16.6). The [terrain](gab-base) is the mean squared error for every (φ0, φ1). Hover it: every point of the terrain is one curve, drawn on the board.`,
    takeaway: 'Nonlinear models give non-convex loss surfaces; each point on the surface is one fitted function.'}),
  L({title: 'The network behind the height', place: 'graph', source: 'Lecture 12 recap · UDL problem 6.3', terms: ['computational graph', 'backpropagation', 'chain rule', 'forward pass', 'backward pass'],
    set: {graphBack: false},
    body: R`Each height is computed by a small chain: φ → $z=\phi_0+0.06\phi_1x$ → $f=\sin z\cdot e^{-z^2/32}$ → $\ell=(f-y)^2$ → L, the mean over 28 points. The forward values sit on the [nodes](g-z).

Switch to the backward pass in the dock. The chain rule starts from $\partial\ell/\partial f=2(f-y)$ and multiplies by each node’s local derivative on the way back, $\partial\ell/\partial z=\partial\ell/\partial f\cdot\partial f/\partial z$, until it reaches φ. That is backpropagation (lecture 12) on the smallest possible network. Averaging the 28 per-point gradients gives ∇L.`,
    takeaway: 'Backpropagation applies the chain rule backward through the computational graph; the loss gradient is the average of the per-example gradients.'}),
  L({title: 'Many valleys', place: 'gab', source: 'UDL §6.1.3, Fig. 6.4', terms: ['local minimum', 'global minimum'],
    set: {marks: 1, gT: 0},
    body: 'Rings mark the minima the simulation found on this window: ' + GB.mins.length + ' local minima, points where the gradient is zero and the loss rises in every direction. The heavy ring is the global minimum, the lowest of all: L = ' + fmt(glob.loss) + ' at φ ≈ (' + fmt(glob.at[0], 2) + ', ' + fmt(glob.at[1], 2) + '), next to the true (0, 16.6).\n\nWith millions of parameters we can neither search exhaustively nor try every start. We find a minimum, with no way to tell from inside it whether a better one exists.',
    takeaway: 'Non-convex losses have many local minima; gradient descent finds one, not necessarily the global one, and cannot tell which.'}),
  L({title: 'Saddle points', place: 'gab', source: 'UDL §6.1.3 · Ch. 6 Notes', terms: ['saddle point', 'Hessian', 'eigenvalues', 'stopping criterion'],
    set: {marks: 2},
    body: 'Vermilion crosses mark saddle points: the gradient is zero, but the loss rises in one direction and falls in another. If gradient descent is near one but not exactly on it, it can escape downhill. The trouble is that the surface around a saddle is flat, so a stopping rule like “gradient small → done” can stop at a saddle that is not a minimum.',
    takeaway: 'At a saddle the gradient is zero but it is not a minimum; flatness near it can fool a small-gradient stopping rule.',
    deeper: 'Classify a point with zero gradient by the eigenvalues of its Hessian: all positive → minimum, all negative → maximum, mixed signs → saddle. The sim checked every marked saddle this way.'}),
  L({title: 'Where you start decides where you end', place: 'gabBoard', source: 'UDL §6.1.3, Fig. 6.5a', terms: ['initialization', 'starting point', 'local minimum', 'gradient descent'],
    set: {gSet: ['gd'], gT: 0, marks: 1, gStart: [GB.start[0], GB.start[1]]}, drive: 'gT',
    body: 'Full-batch gradient descent from the pin settles in the nearest valley: L = ' + fmt(gdLoss) + ' at φ ≈ (' + fmt(gdEnd[0], 2) + ', ' + fmt(gdEnd[1], 2) + '), a poor fit on the [board](gab-board). Click anywhere on the [terrain](gab-base) to start somewhere else: inside the right valley it reaches the global minimum; outside, a local one.\n\nFixed-step gradient descent cannot climb out of a minimum: the gradient there is zero.',
    takeaway: 'For gradient descent the final destination is entirely determined by the starting point.'}),
  L({title: 'Batches and epochs', place: 'gab', source: 'UDL §6.2.1, eq. 6.10', terms: ['stochastic gradient descent', 'SGD', 'minibatch', 'batch', 'epoch', 'full-batch'],
    widget: 'epochs', set: {gSet: ['sgd'], gT: 0, gBatch: 4, gSeed: 1}, drive: 'gT',
    body: R`Stochastic gradient descent uses only a random subset of the data, a minibatch $B_t$, at each step:

$$\phi_{t+1}\leftarrow\phi_t-\alpha\sum_{i\in B_t}\frac{\partial\ell_i[\phi_t]}{\partial\phi}$$

Batches are drawn without replacement until every example has been used once, which is one epoch; then the data are reshuffled. With 28 points and batch 4 an epoch is 7 steps. A batch can be one example or the whole set; the whole set is ordinary (full-batch) gradient descent. The walk on the [terrain](gab-base) now jitters.`,
    takeaway: 'SGD: gradient from a random minibatch each step; one epoch = one pass through all the training data.',
    deeper: 'The map averages over the batch instead of summing (UDL sums); that only rescales α. In expectation over the random batch the gradient equals the full-batch gradient.'}),
  L({title: 'Noise that helps', place: 'gab', source: 'UDL §6.2, Fig. 6.5b, 6.6', terms: ['SGD', 'escape local minima', 'noise', 'walkers'],
    set: {gSet: ['gd'], walkers: true, walkT: 0, gT: 400}, drive: 'walkT', seconds: 55,
    body: '256 SGD walkers leave the same pin with the same α = 2 and batch 4; only the order of their batches differs. Each batch defines its own loss surface, so a step that is downhill for the batch can be uphill on the full loss. That is how walkers hop out of the valley where gradient descent (black) stays stuck. Walkers that finish in the global minimum are ochre.\n\nIn this run ' + GB.walkers.won + ' of 256 walkers (' + pct + '%) end in the global minimum. Press play to watch them spread.',
    takeaway: 'The noise in SGD lets it move uphill occasionally, so it can escape a local minimum that traps full-batch gradient descent (not guaranteed).'}),
  L({title: 'Why SGD is the default', place: 'gab', source: 'UDL §6.2.2', terms: ['learning rate schedule', 'SGD properties', 'generalization'],
    set: {walkers: true, walkT: 600, decay: false},
    body: 'UDL lists SGD’s advantages. Each step still improves the fit to some of the data, so updates are sensible even if not optimal. Sampling without replacement lets every example contribute equally. Each step is cheaper. It can escape local minima and is less likely to stall near saddle points. And there is evidence it finds parameters that generalise well.\n\nIt does not converge in the classical sense. In practice it uses a learning-rate schedule: start with a high α to explore, then cut it by a constant factor every N epochs to fine-tune. Toggle the schedule in the dock.',
    takeaway: 'SGD: cheaper noisy steps, equal use of all examples, can escape minima and saddles; a decaying learning-rate schedule settles it.'}),
]

const ch5: Lesson[] = [
  L({title: 'Momentum: a heavy ball', place: 'bowl', source: 'UDL §6.3, eq. 6.11, Fig. 6.7', terms: ['momentum', 'β', 'exponential moving average', 'oscillation'],
    set: {walkers: false, bSet: ['gd', 'momentum'], bA: {gd: 1.1, sgd: .3, momentum: 1.1, nesterov: 1.1, rmsprop: .05, adam: .05, sign: .05, line: 4}, bT: 0, beta: .9}, drive: 'bT',
    body: R`Momentum steps along a running average of gradients:

$$m_{t+1}\leftarrow\beta m_t+(1-\beta)g_t,\qquad\phi_{t+1}\leftarrow\phi_t-\alpha\,m_{t+1}$$

Unrolled, $m_t$ is a weighted sum of all past gradients whose weights shrink by β per step back. Where gradients keep pointing the same way they add up and the effective step grows; where they flip back and forth they cancel. On the [bowl](bowl-base), gradient descent at α = 1.1 bounces across the valley; momentum at the same α glides along it.`,
    takeaway: 'Momentum averages gradients over time: faster along consistent directions, damped oscillation across valleys.',
    deeper: 'With m₀ = 0, the weight on the gradient k steps ago is (1 − β)βᵏ (UDL problem 6.10). Many libraries write m ← βm + g instead; that only rescales α by 1/(1 − β).'}),
  L({title: 'Nesterov: look, then step', place: 'bowl', source: 'UDL §6.3.1, eq. 6.12, Fig. 6.8', terms: ['Nesterov accelerated momentum', 'lookahead'],
    set: {bSet: ['momentum', 'nesterov'], bT: 0}, drive: 'bT',
    body: R`Momentum is a rough prediction of where the next step will land. Nesterov accelerated momentum measures the gradient there, at $\phi_t-\alpha\beta m_t$, instead of at the current point, and uses it to correct the path:

$$m_{t+1}\leftarrow\beta m_t+(1-\beta)\,\nabla L(\phi_t-\alpha\beta m_t)$$

On the [bowl](bowl-base) the dashed Nesterov path overshoots less than plain momentum.`,
    takeaway: 'Nesterov momentum evaluates the gradient at the look-ahead point the momentum would reach, then corrects.'}),
  L({title: 'Steep one way, flat the other', place: 'bowl', source: 'UDL §6.4, eq. 6.13–6.14, Fig. 6.9a–c', terms: ['ill-conditioned', 'normalized gradient', 'sign', 'adaptive'],
    set: {bSet: ['gd', 'sign'], bA: {gd: .5, sgd: .3, momentum: 1.1, nesterov: 1.1, rmsprop: .05, adam: .05, sign: .05, line: 4}, bT: 0}, drive: 'bT',
    body: R`A fixed α takes big steps where the gradient is big and small ones where it is small. Across this valley the slope is steep, along it gentle, so an α that is stable across it crawls along it.

A simple fix normalises each gradient component by its own magnitude, $\phi\leftarrow\phi-\alpha\,g/(\sqrt{g^2}+\epsilon)$, keeping only its sign: every coordinate moves α per step. The purple path makes progress in both directions, but never settles: it bounces around the minimum.`,
    takeaway: 'Normalising the gradient per coordinate equalises progress across directions but oscillates around the minimum.'}),
  L({title: 'Adam', place: 'bowl', source: 'UDL §6.4, eq. 6.15–6.18, Fig. 6.9d', terms: ['Adam', 'adaptive moment estimation', 'bias correction', 'β', 'γ', 'ε', 'RMSProp'],
    set: {bSet: ['gd', 'momentum', 'sign', 'adam'], bA: {gd: .5, sgd: .3, momentum: .8, nesterov: .8, rmsprop: .05, adam: .05, sign: .05, line: 4}, bT: 0, beta: .9}, drive: 'bT',
    body: R`Adam (adaptive moment estimation) puts momentum on both the gradient and the squared gradient,

$$m_{t+1}\leftarrow\beta m_t+(1-\beta)g,\quad v_{t+1}\leftarrow\gamma v_t+(1-\gamma)g^2$$

corrects both for starting at zero, $\tilde m=m/(1-\beta^{t+1})$, $\tilde v=v/(1-\gamma^{t+1})$, and steps $\phi\leftarrow\phi-\alpha\,\tilde m/(\sqrt{\tilde v}+\epsilon)$. It is balanced across directions like the normalised step and smooth like momentum, and it converges: the blue path on the [bowl](bowl-base).`,
    takeaway: 'Adam = momentum on the gradient + per-parameter scaling by the root of the averaged squared gradient + bias correction.',
    deeper: 'UDL’s notes: AdaGrad scales each parameter’s rate by its accumulated squared gradients and can stall; RMSProp and AdaDelta use a running average instead; Adam combines that with momentum. RMSProp is in the dock’s optimiser menu. Adam is less sensitive to the initial learning rate and rarely needs a complex schedule.'}),
  L({title: 'Adam evens out the layers', place: 'deep', source: 'UDL §6.4 (last paragraph), §6.6', terms: ['vanishing gradients', 'depth', 'sigmoid', 'ReLU', 'activation function', 'Adam'],
    set: {adamRow: true, act: 'sigmoid', depth: 10},
    body: 'UDL: gradient magnitudes depend on depth, and Adam helps compensate. Two 11-layer nets share their initial weights and differ only in activation. In the [sigmoid](deep-sig) net (slope at most ¼) the gradient shrinks by orders of magnitude toward the first layers: vanishing gradients. In the [ReLU](deep-relu) net it stays within one order of magnitude. Bars are on a log scale.\n\nPlain SGD moves each layer in proportion to its gradient, so the sigmoid net’s first layers barely move. Adam’s first [step](deep-adam) is about ±α on every weight, the same in every layer.',
    takeaway: 'Gradient size can vary hugely with depth (sigmoid nets: vanishing gradients); Adam normalises per parameter, so all layers keep moving.',
    deeper: 'Not from the course materials: the readings only say that gradient size depends on depth (§6.4) and that initialisation can make gradients very large or small (§6.6, previewing Ch. 7, not assigned). The sigmoid’s maximum slope of ¼ and the He weight scale √(2/32) used for both nets here are standard facts added so the demonstration can run; the bars themselves are computed, not drawn.'}),
  L({title: 'The race on rugged ground', place: 'gab', source: 'UDL §6.3–6.4 · Ch. 6 Notes', terms: ['optimizer comparison', 'Adam vs SGD', 'race'],
    set: {adamRow: false, gSet: ['gd', 'sgd', 'momentum', 'adam'], gT: 0, gBatch: 4, gSeed: 1, walkers: false, marks: 1, gStart: [GB.start[0], GB.start[1]]}, drive: 'gT',
    body: 'Same start, batch 4 for all but plain gradient descent. Play the race: each head carries its current loss. Then click a new start, change the seed, or open one optimiser in the dock. No optimiser wins from everywhere; noise, momentum and step scaling each change which valley you reach.\n\nUDL’s notes report a lively debate: some evidence that SGD with momentum finds minima that generalise better than Adam’s, and evidence that a well-tuned Adam does as well and converges faster.',
    takeaway: 'On non-convex losses the result depends on optimiser, learning rate, batch size and start; none dominates everywhere.'}),
]

const ch6: Lesson[] = [
  L({title: 'Hyperparameters', place: 'net', source: 'UDL §6.5 · Ch. 6 Notes', terms: ['hyperparameters', 'hyperparameter search', 'batch size', 'learning rate schedule', 'parameters vs hyperparameters'],
    set: {gSet: ['gd'], epochs: 600, lam: .003, H: 16, val: true},
    body: 'The choice of learning algorithm, batch size, learning-rate schedule and momentum coefficients are hyperparameters of training. They strongly affect the final model but are not its parameters: they are fixed before training, and the weights and biases are what training learns. The number of layers and hidden units are hyperparameters of the model in the same sense.\n\nChoosing them is “more art than science”: train many models with different settings and keep the best, judged on held-out validation data, never on training loss.',
    takeaway: 'Hyperparameters (optimiser, batch size, α schedule, momentum, number of layers and units) are chosen, not learned; weights and biases are the parameters (hw 7 T/F 2: false).',
    deeper: 'UDL’s notes: the ratio of learning rate to batch size seems to matter for generalisation; SGD tends to find wider minima, which tolerate small parameter errors if the test loss surface resembles the training one. Treat these as observed tendencies.'}),
  L({title: 'Train a network, watch the gap', place: 'net', source: 'Slides 7–9 · UDL §5.4, §6.4', terms: ['overfitting', 'validation loss', 'training curve', 'generalization gap', 'network'],
    set: {epochs: 0, lam: 0, H: 16, val: true}, drive: 'train', seconds: 55,
    body: 'A 2 → 16 → 16 → 1 ReLU network with a sigmoid output (Bernoulli likelihood, binary cross-entropy) trains with Adam on 40 noisy points. Press play. The [training loss](mlp-board) (ink) falls toward zero. The validation loss on 400 fresh points (dashed) falls, bottoms out, then climbs. The [decision map](mlp-grid) bends to wrap single noisy points.\n\nAt 1,500 epochs training BCE is ' + fmt(c0.train[c0.train.length - 1], 4) + ' and validation BCE ' + fmt(c0.val[c0.val.length - 1], 2) + ', against a best of ' + fmt(c0.minVal, 2) + '. That gap is slide 9’s question: the model has fitted its sample, not the source.',
    takeaway: 'Training loss keeps falling while validation loss rises: the model is overfitting; judge on held-out data.'}),
  L({title: 'Other costs: weight decay', place: 'net', source: 'Slide 19 · L2 penalty (UDL Ch. 9, not assigned)', terms: ['regularization', 'weight decay', 'L2 penalty', 'other costs'],
    set: {epochs: 0, lam: .01, H: 16, val: true}, drive: 'train', seconds: 55,
    body: R`Slide 19 promises that we will later “minimize sum of prediction costs and other costs”. The commonest other cost is a penalty on large weights, $L+\lambda\sum w^2$ (L2 regularisation, also called weight decay). Play again with λ = 0.01: training loss stays near ` + fmt(c2.train[c2.train.length - 1], 2) + ', validation loss stays near ' + fmt(c2.val[c2.val.length - 1], 2) + R`, and the decision boundary is smooth. The gap is almost closed. Try other λ in the dock.`,
    takeaway: 'Adding a cost on the weights trades a little training loss for a much smaller train–validation gap.',
    deeper: 'Not from the course materials beyond two pointers: slide 19’s “other costs” and UDL Ch. 6 Notes, which mention L2 regularisation only to say AdamW applies it correctly. The penalty form λΣw² and the name weight decay are standard additions; the full treatment is UDL Ch. 9, not assigned for this lecture. Dropout, early stopping and normalisation are not in this lecture’s slides or readings and are left out.'}),
  L({title: 'What the exam asks', place: 'overview', source: 'hw 7 · the whole map', terms: ['summary', 'exam'],
    set: {epochs: 1500, lam: .003, bells: 1, test: true, walkers: true, walkT: 600, gSet: ['gd', 'sgd', 'momentum', 'adam'], gT: 600, bSet: ['gd', 'momentum', 'sign', 'adam'], bT: 200},
    body: 'The homework questions for this lecture test one claim each. Why NLL rather than likelihood (underflow; log keeps the argmax). The two steps of gradient descent and the role of α. That the network predicts the parameters of a distribution. That least squares is convex while network losses are not. That layer counts are hyperparameters, not parameters.\n\nFrom the readings, expect: which distribution gives which loss, why SGD can escape minima, what momentum and Adam change, and what a saddle point is. The Check yourself tab has all of them.',
    takeaway: 'Know the chain: assumption → likelihood → NLL loss → gradient → optimiser step, and what each optimiser changes.'}),
]

export const lessons: Lesson[] = [...ch1, ...ch2, ...ch3, ...ch4, ...ch5, ...ch6]
export const chapters: Chapter[] = [
  {title: 'What is learning?', steps: ch1}, {title: 'Loss from likelihood', steps: ch2}, {title: 'Gradient descent', steps: ch3},
  {title: 'A rugged landscape', steps: ch4}, {title: 'Momentum and Adam', steps: ch5}, {title: 'Choosing and checking', steps: ch6}]

export const views: Record<Place, {ids: string[], dir: XYZ, pad: number}> = {
  overview: {ids: [], dir: [0, 1, 1], pad: 1.07},
  board: {ids: ['lr-board'], dir: [.05, 1.15, 1], pad: 1.08},
  boardBowl: {ids: ['lr-board', 'bowl-base', 'bowl-axis'], dir: [.1, 1.1, 1], pad: 1.12},
  tt: {ids: ['lr-board', 'tt'], dir: [.12, .9, 1], pad: 1.05},
  decomp: {ids: ['lr-board', 'dec0', 'dec1', 'dec2', 'dec3', 'dec4', 'tt'], dir: [.05, .6, 1], pad: 1.04},
  bells: {ids: ['lr-board', 'lik'], dir: [.08, .8, 1], pad: 1.04},
  lik: {ids: ['lr-board', 'lik', 'rule'], dir: [.18, .55, 1], pad: 1.0},
  rule: {ids: ['rule', 'lik'], dir: [.25, .35, 1], pad: 1.15},
  bern: {ids: ['bern-board', 'soft-z', 'soft-p'], dir: [0, 1.1, 1], pad: 1.1},
  soft: {ids: ['soft-z', 'soft-p', 'bern-board'], dir: [.1, .9, 1], pad: 1.1},
  bowl: {ids: ['bowl-base', 'bowl-axis'], dir: [.1, 1.3, 1], pad: 1.4},
  terrains: {ids: ['bowl-base', 'bowl-axis', 'gab-base', 'gab-axis'], dir: [0, 1, 1], pad: 1.08},
  gab: {ids: ['gab-base', 'gab-axis'], dir: [.05, 1.05, 1], pad: 1.08},
  gabBoard: {ids: ['gab-base', 'gab-axis', 'gab-board'], dir: [0, 1.05, 1], pad: 1.02},
  graph: {ids: ['g-phi', 'g-z', 'g-f', 'g-l', 'g-L', 'gab-board'], dir: [0, .7, 1], pad: 1.08},
  net: {ids: ['mlp-grid', 'mlp-board'], dir: [0, 1.25, 1], pad: 1.06},
  deep: {ids: ['deep-sig', 'deep-relu', 'deep-adam'], dir: [.12, .75, 1], pad: 1.3},
}
