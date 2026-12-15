import type {Chapter,Step,Question} from '../../../engine/types.ts'
import type {State} from './scene.ts'

export type Place='all'|'tables'|'gammon'|'alphago'|'tiers'|'dial'|'corridor'|'dune'|'duneSide'|'theorem'|'bench'|'fan'|'variance'|'gauss'|'dqn'|'maxbias'
export type Lesson=Step&{place:Place,defaults:Partial<State>,anim?:'dune'|'gauss'|'replay'|'dq',tool?:'drill'|'switch'|'bench'|'baseline'|'methods'|'gauss'|'bias'|'dq'|'critic'}
export const lessons:Lesson[]=[]
export const chapters:Chapter[]=[]
function chapter(title:string){chapters.push({title,steps:[]})}
type Opt={anim?:Lesson['anim'],tool?:Lesson['tool'],deeper?:string,seconds?:number}
function stop(title:string,place:Place,defaults:Partial<State>,source:string,terms:string,body:string,takeaway:string,o:Opt={}){
  const step:Lesson={title,place,defaults,source,terms:terms.split(' | '),body,takeaway,deeper:o.deeper,view:{},seconds:o.seconds??40,anim:o.anim,tool:o.tool}
  lessons.push(step);chapters.at(-1)!.steps.push(step)
}
const START:[number,number]=[0,Math.log(19)]          // Pr(right) = .05
const BEST:[number,number]=[.34657,0]                 // Pr(right) = 2 − √2
const MID:[number,number]=[-.8473,0]                  // Pr(right) = .30

chapter('From tables to functions')
stop('One table, the whole lecture','all',{theta:START,method:'r13'},'Slides 1–2 · S&B ch. 13','Policy gradient | overview | J(θ)',
'Six places, left to right in lecture order. On the left, the step [from tables to functions](board). In front, the book’s [short corridor](corridor) and the [dial](probs) that is the policy. In the middle stands the landmark: the [dune](dune) of performance $J(\\theta)$, which every method here climbs; each rust thread on it is one learning run. To the right, the [noisy gradient estimates](hR), a [Gaussian policy](bell) for real-valued actions, and [deep Q-learning](replay).',
'Policy gradient methods learn a parameterised policy and climb its performance J(θ) by stochastic gradient ascent.',
{deeper:'Everything is computed live in your browser from the chapter’s equations: the corridor is solved exactly, the hundred runs per method are real REINFORCE and actor–critic runs (1000 episodes each), and the histograms are 2000 sampled episodes. Hover anything to read its number and where it came from. sim/check.ts compares this code with an independent Python run (139 checks).'})
stop('Tables memorise, functions generalise','gammon',{},'Slides 3–8','Generalisation | tabular | function approximation | Deep Blue | TD-Gammon | TD(λ)',
'Tabular Q-learning learns every state on its own: states only interact through sampled next states, so nothing learned in one state helps a similar one. Closer to memorisation. A function of features shares what it learns. [Deep Blue](deepblue) scored positions with a linear function of more than 8000 features; [TD-Gammon](gammon) used a network with one hidden layer. Both trained on [millions of games](scale) with under 30K parameters: far more data than parameters, so no room to overfit.',
'Parameterised functions let learning in one state carry over to similar states; that needs many more training examples than parameters.',
{deeper:'TD-Gammon’s update, slide 8: $$w_{t+1}-w_t=\\alpha\\,(Y_{t+1}-Y_t)\\sum_{k=1}^{t}\\lambda^{t-k}\\nabla_w Y_k$$ One TD error $(Y_{t+1}-Y_t)$ moves the weights along a [decaying memory](trace) of past gradients (an eligibility trace; λ = 0.7 is our example value). The same trace idea reappears in actor–critic with traces (S&B §13.5). Both programs learned by self-play, which starts out bad and improves alongside its adversary, so convergence is more complicated than value iteration.'})
stop('Three things you could learn','tiers',{theta:MID},'Slides 9, 12 · S&B ch. 13 intro','State values | action values | policy | model | invalid action',
'Learn $v(s)$ and you must look one step ahead to act, so you need the actions and the transitions. Learn $q(s,a)$ — the grey bars, [left](qL) and [right](qR), in each cell — and you need the list of actions to take the argmax. Learn the [policy](probs) $\\pi(a|s)$ and you sample an action directly: you trade knowing which actions are available for some chance of choosing an invalid one.',
'V needs a model, Q needs the action list, π needs neither; a value function may still help train π but is not needed to act.',
{deeper:'Sutton & Barto: almost all earlier methods were action-value methods, whose policies would not exist without the value estimates. A policy gradient method can still learn a value function (actor–critic), but uses it to learn θ, not to select actions.'})
stop('AlphaGo: why not all of them?','alphago',{},'Slides 11–14 · Silver et al. 2016','AlphaGo | supervised policy | rollout policy | RL policy | value network | self-play',
'Go was out of reach: a huge state space and a high branching factor. AlphaGo learned four networks. A [supervised policy](slnet) imitates expert moves; a small fast [rollout policy](rollnet) comes from it; an [RL policy](rlnet) starts from the supervised one and improves by policy gradient in self-play; a [value network](vnet) learns to predict who wins the RL policy’s self-play games, which allows consistency checks.',
'AlphaGo learned policies and a value function together: supervised imitation, then policy gradient by self-play, then a value net from the RL policy’s games.',
{deeper:'S&B cite AlphaGo as a major application of policy gradient methods (§13 historical remarks, §16.6). The slide’s figure draws the rollout policy from human positions; slide 14 describes it as trained from the supervised policy. Either way it trades accuracy for speed so that many quick games can be played to the end.'})

chapter('A policy with dials')
stop('π(a | s, θ)','dial',{theta:START},'Slide 16 · S&B §13.1','Parameterised policy | θ ∈ ℝᵈ | differentiable policy',
'A policy with parameters: $\\pi(a|s,\\theta)=\\Pr[A_t=a\\mid S_t=s,\\theta_t=\\theta]$, with $\\theta\\in\\mathbb{R}^d$. The functional form is a design choice for the problem: Deep Blue’s was linear, TD-Gammon’s a small network, AlphaGo’s a deep network. The only requirement is that $\\pi$ be differentiable in $\\theta$. Here $\\theta$ has two numbers, the [preferences](prefs) for right and left.',
'A policy gradient method can select actions without consulting a value function; it needs only a policy differentiable in θ.',
{deeper:'S&B write the policy parameter as $\\theta\\in\\mathbb{R}^{d\'}$ and keep $d$ for the weights $w$ of a learned value function $\\hat v(s,w)$; the slides write $d$ for θ.'})
stop('Softmax in action preferences','dial',{theta:START},'Slides 18–19 · S&B eq. 13.2–13.3','Softmax | action preferences | logits | h(s,a,θ)',
'Give each action a [preference](prefs) $h(s,a,\\theta)\\in\\mathbb{R}$, then $$\\pi(a|s,\\theta)=\\frac{e^{h(s,a,\\theta)}}{\\sum_b e^{h(s,b,\\theta)}}.$$ Here $h=\\theta^\\top x(s,a)$ with one-hot features, so $h(s,\\text{right})=\\theta_R$ and $h(s,\\text{left})=\\theta_L$. At $\\theta=(0,\\ln 19)$: $\\pi(\\text{right})=1/(1+19)=0.05$. Drag the slider and watch the [probabilities](probs).',
'Softmax turns any real preferences into a distribution: positive, sums to one, differentiable.',
{tool:'switch',deeper:'Only differences of preferences matter: adding the same number to every $h$ leaves π unchanged. With two actions, softmax is the logistic function: $\\pi(\\text{right})=1/(1+e^{-(\\theta_R-\\theta_L)})$ — exactly S&B’s Bernoulli-logistic unit (Exercise 13.5).'})
stop('Never 0, never 1, never a jump','dial',{theta:[1.2,0],greedy:true},'Slides 17, 19 · S&B §§13.1–13.2','Exploration | ε-greedy | determinism | smooth policy | convergence',
'Training tries actions in proportion to the current policy: probability 0 is never explored, probability 1 shuts the others out. With finite preferences softmax stays strictly between, yet it can get arbitrarily close: preferences can grow without bound. Compare ε-greedy on action values (the inset): an arbitrarily small change in Q that flips the argmax swings the probabilities from 0.05 to 0.95. Softmax moves smoothly.',
'Softmax policies approach determinism smoothly; ε-greedy always keeps ε random and jumps when the best action changes. Smoothness is why policy gradients have stronger convergence guarantees.',
{tool:'switch',deeper:'S&B: softmax over action *values* also cannot approach determinism, because accurate values differ by finite amounts; a temperature schedule could, but choosing it needs prior knowledge of the values. Preferences are different: they do not converge to particular values; they are driven to produce the optimal stochastic policy, infinitely far apart if the optimum is deterministic.'})
stop('The short corridor','corridor',{theta:START},'S&B Example 13.1, Exercise 13.1','Short corridor | switched actions | stochastic optimal policy | ε-greedy | function approximation',
'Three cells and a goal, −1 per step. In the [middle cell](corridor) the actions are switched. The agent cannot tell the cells apart, so it has one number: Pr(right). ε-greedy with ε = 0.1 can only pick 0.95 or 0.05: J = −44.2 or −82.1. The best stochastic policy, Pr(right) = 2 − √2 ≈ 0.586, takes 11.66 steps: J = −11.66. Slide the probability and watch the [dune](dune)’s front edge, which is this curve.',
'With imperfect state information the best policy can be stochastic; action-value methods with ε-greedy cannot represent it, a policy method can.',
{deeper:'Exact solution: with $T_i$ the expected steps from cell $i$, $T_0=1+(1-p)T_0+pT_1$, $T_1=1+pT_0+(1-p)T_2$, $T_2=1+(1-p)T_1$. So $J(p)=-T_0=-\\dfrac{4-2p}{p(1-p)}$, maximised at $p^*=2-\\sqrt2$, $J^*=-11.657$. The q bars in each cell show why no deterministic choice works: right is good in S and in cell 3, bad in cell 2.'})
stop('Why learn the policy itself?','dune',{theta:BEST},'S&B §13.1, §13.8','Stochastic policy | bluffing | determinism | simpler policy | prior knowledge',
'Four reasons from the book. A policy can learn specific probabilities, like the corridor’s 0.586 or a bluff in poker. Softmax preferences can approach a deterministic policy, which ε-greedy cannot. Sometimes the policy is a simpler function than the values (Tetris). And the form of the policy is a way to inject prior knowledge, often the most important reason.',
'Policy methods learn stochastic optimal policies, approach determinism, can be simpler to approximate, and let you build in prior knowledge.',
{deeper:'Action-value methods have no natural way to find stochastic optimal policies: the mapping from values to probabilities (greedy, ε-greedy, softmax with some temperature) is a choice bolted on afterwards, not learned.'})

chapter('Climbing J(θ)')
stop('Gradient ascent','dune',{theta:START,method:'r13',fan:true},'Slide 20 · S&B eq. 13.1','Gradient ascent | performance measure | J(θ) | step size | unbiased estimate',
'Pick a performance measure $J(\\theta)$ to maximise and climb it: $$\\theta_{t+1}=\\theta_t+\\alpha\\,\\hat g_t,\\qquad \\mathbb{E}[\\hat g_t]\\approx\\nabla J(\\theta_t).$$ Ascent, not descent: we go uphill on [the dune](dune). The slides write the estimate $\\hat g_t$ as $\\nabla J$ with a hat over it: a stochastic estimate from experience, ideally unbiased. The arrows stacked above the policy point are 30 single-episode estimates there; vermilion ones point downhill. Their mean, the bold rust arrow, points uphill.',
'Policy gradient methods do stochastic gradient ASCENT on J(θ) with an estimate of the gradient whose expectation approximates the true one.',
{deeper:'S&B call every method of this form a policy gradient method, whether or not it also learns a value function; methods that learn both are actor–critic methods (“actor” = policy, “critic” = value function).'})
stop('What should J measure?','theorem',{theta:START},'Slides 21–22 · S&B eq. 13.4','Performance measure | J(θ) = v(s₀) | episodic | state distribution',
'Probability of winning, score, dollars? In an episodic task with a start state, use its value: $J(\\theta)=v_{\\pi_\\theta}(s_0)$. Intuitive, but tricky: the policy changes the actions, which changes which states are visited, which changes the actions taken there and the rewards. Move the slider: the [visit shares μ(s)](mu) shift as well as the probabilities.',
'Episodic J(θ) is the value of the start state under π_θ; it depends on θ both through the actions and through the distribution of states visited.',
{deeper:'S&B assume γ = 1 in the text and include discounting in the boxed algorithms. In the continuing case J is the average reward per step instead (§13.6, later in this map).'})
stop('The policy gradient theorem','theorem',{theta:START},'Slides 23–24 · S&B §13.2, eq. 13.5','Policy gradient theorem | on-policy distribution μ | q_π | ∇π | no derivative of the state distribution',
'The effect of θ on the state distribution depends on the environment and is unknown. The theorem says you never need it: $$\\nabla J(\\theta)\\propto\\sum_s\\mu(s)\\sum_a q_\\pi(s,a)\\,\\nabla\\pi(a|s,\\theta).$$ Weight each cell by [μ(s)](mu), multiply its action values by how θ changes each action’s probability, add. At Pr(right) = 0.05, weighted by visits, the three cells give +39.0, −22.1 and +59.0: the switched cell pulls the other way. They sum to 75.9, the dune’s true slope in $u=\\theta_R-\\theta_L$.',
'The gradient of J needs only μ, q_π and ∇π — no derivative of the state distribution with respect to θ.',
{deeper:'Slide 23 (Sutton et al. 1999) writes it with $d_\\pi(s)$, the expected (discounted) number of visits; with γ = 1 that is η(s), whose sum is the mean episode length. Slide 24 normalises to $\\mu=\\eta/\\sum\\eta$, which drops that constant: hence ∝. Episodic constant = mean episode length; continuing case = 1, an equality. The proof (S&B p. 325) unrolls $\\nabla v_\\pi(s)=\\sum_a[\\nabla\\pi\\,q_\\pi+\\pi\\nabla q_\\pi]$ and $\\nabla q_\\pi=\\sum_{s\'}p(s\'|s,a)\\nabla v_\\pi(s\')$: rewards and transitions do not depend on θ. The numbers shown are η(s)·Σₐ q ∂π/∂u for u = θ_R − θ_L; check.ts verifies their sum equals dJ/du by calculus.'})
stop('From a sum to a sample','fan',{theta:START,fan:true},'Slide 25 · S&B eq. 13.6–13.8','Sampling | expectation | all-actions | E[G_t | S_t, A_t] = q_π | REINFORCE estimate',
'μ is the distribution you visit while following π, so the sum over states is an expectation: sample $S_t$. Multiply and divide by $\\pi(a|S_t)$ and the sum over actions is an expectation too: sample $A_t$. Finally replace $q_\\pi(S_t,A_t)$ by the return $G_t$, whose expectation it is: $$\\nabla J\\propto\\mathbb{E}_\\pi\\!\\left[G_t\\,\\frac{\\nabla\\pi(A_t|S_t,\\theta)}{\\pi(A_t|S_t,\\theta)}\\right].$$ Every [episode](hR) gives one noisy estimate; their mean is the true slope.',
'REINFORCE’s estimate is unbiased: its expectation is (proportional to) the true gradient, because E[G_t | S_t, A_t] = q_π(S_t, A_t).',
{deeper:'Stopping after the state sample gives the all-actions method (eq. 13.7): $\\theta\\leftarrow\\theta+\\alpha\\sum_a\\hat q(S_t,a,w)\\nabla\\pi(a|S_t,\\theta)$, which needs a learned $\\hat q$ for every action (later called expected policy gradients or mean actor–critic). Without the division by π, frequent actions would be favoured twice.'})

chapter('REINFORCE')
stop('One episode, one update','bench',{theta:START,alphaK:7},'Slides 26–27 · S&B eq. 13.8 · Williams 1992','REINFORCE | return G_t | eligibility vector | update | Monte Carlo',
'Sample an episode with the current dial, then go back over it: $$\\theta_{t+1}=\\theta_t+\\alpha\\,G_t\\,\\nabla\\ln\\pi(A_t|S_t,\\theta).$$ The [tape](tape) holds one cell per step: the action (rust = right) and $G_t$, minus the steps left. The [bars](incs) are each step’s change to $\\theta_R$. Press Apply and the [probabilities](probs) shift. Every return here is negative, so every action taken is pushed down; the less-bad ones less.',
'REINFORCE needs complete returns, so it updates only after the episode ends: a Monte Carlo method.',
{tool:'bench',anim:'replay',seconds:50,deeper:'Slide 26’s three readings of the update: change ∝ $G_t$ (the return after t); ∝ ∇π of the action taken (the direction that most raises its probability); ∝ 1/π (so frequent actions do not win just because they are updated more often).'})
stop('The eligibility vector','bench',{theta:START,alphaK:7},'Slide 27 · S&B eq. 13.9, Exercise 13.3','Eligibility vector | ∇ ln π | log-derivative | score function',
'Slide 27’s tweak: $\\nabla\\ln x=\\nabla x/x$, so $\\nabla\\pi/\\pi=\\nabla\\ln\\pi$, the eligibility vector. For softmax with linear preferences $$\\nabla\\ln\\pi(a|s,\\theta)=x(s,a)-\\sum_b\\pi(b|s,\\theta)\\,x(s,b),$$ the feature taken minus the average feature. Here: right gives $(1-p,\\,-(1-p))$, left gives $(-p,\\,p)$. Hover a [tape cell](tape) to read it.',
'∇ln π points toward making the action taken more likely; it is the only place the policy parameterisation enters REINFORCE.',
{tool:'bench',deeper:'Its expectation under π is zero: $\\sum_a\\pi\\,\\nabla\\ln\\pi=\\nabla\\sum_a\\pi=0$. That is the same fact that makes a baseline harmless (next chapter). Bernoulli-logistic unit (Exercise 13.5): with $P=\\pi(1|s)$, $\\nabla\\ln\\pi(a|s)=(a-P)\\,x(s)$ — our corridor policy with $x=(1,-1)$.'})
stop('The boxed algorithm','bench',{theta:START,alphaK:7},'Slide 28 · S&B §13.3 box','REINFORCE pseudocode | γᵗ | complete return | episodic | stochastic gradient',
'Loop: generate an episode $S_0,A_0,R_1,\\dots,R_T$ following π; for each $t$: $G\\leftarrow\\sum_{k=t+1}^{T}\\gamma^{k-t-1}R_k$, then $\\theta\\leftarrow\\theta+\\alpha\\gamma^t G\\,\\nabla\\ln\\pi(A_t|S_t,\\theta)$. It is defined only for episodic tasks and waits for the end: the [tape](tape) must be complete before the first update.',
'REINFORCE is Monte Carlo stochastic gradient ascent: unbiased, converges to a local optimum for small enough α, but high variance and slow.',
{tool:'bench',deeper:'The extra $\\gamma^t$ makes the discounted case correct (Thomas 2014; S&B Exercise 13.2). The corridor uses γ = 1. Expected update ∥ true gradient, so expected performance improves for small α; convergence to a local optimum under the usual decreasing-step-size conditions.'})
stop('A hundred runs up the dune','dune',{theta:START,method:'r13'},'S&B Figure 13.1','REINFORCE runs | step size | learning curve | local optimum',
'Each rust thread is one REINFORCE run, 1000 episodes, starting at Pr(right) = 0.05 at the front of the [dune](dune) and climbing back along the episode axis. With α = 2⁻¹³ the mean expected return goes from −82.1 to −30.8 after 100 episodes and −12.2 after 1000. Try 2⁻¹² (faster) and 2⁻¹⁴ (slower).',
'With a suitable step size REINFORCE approaches the best stochastic policy; too small is slow, too large is noisy.',
{tool:'methods',anim:'dune',seconds:45,deeper:'Each thread shows J of the run’s current policy, not the noisy return of the episode, so you see where the policy is. Start θ = (0, ln 19) is our choice (the figure starts near −80). Our runs keep u = θ_R − θ_L within ±6 and cut an episode at 3000 steps so that a run that diverges stays finite; REINFORCE never reaches those limits here.'})
stop('Turn the dune sideways','duneSide',{theta:START,method:'r13'},'S&B Figures 13.1–13.2','Learning curve | total reward per episode | v*(s₀)',
'Look along the ribs: every thread becomes a learning curve, height = expected return, left to right = episodes. This is the book’s figure, made of the same hundred runs. The dashed line at −11.66 is the best the corridor allows; all methods are measured against it.',
'A learning curve is the policy’s performance over episodes; the ceiling is v*(s₀) of the best representable policy.',
{tool:'methods'})
stop('Work it by hand','dial',{theta:[.4,-.4]},'Practice set style · S&B eq. 13.2, 13.8–13.9','Softmax computation | REINFORCE step | exam computation',
'Two small computations of the kind the exam can ask, with new numbers each time. First a softmax probability from preferences. Then one REINFORCE step for the two-action dial: eligibility, increment, new θ. Type your answers; each is checked to two decimals.',
'π(a) = e^{h_a}/Σ e^{h_b}; one REINFORCE step adds α G (x(s,A) − Σ π x) to θ.',
{tool:'drill',seconds:60})

chapter('Taming the variance')
stop('Noisy arrows','variance',{theta:START,b:null},'S&B §13.3–13.4','Variance | single-episode estimate | Monte Carlo noise',
'At Pr(right) = 0.05 we sampled 2000 episodes and computed each one’s REINFORCE estimate $\\sum_t G_t\\nabla\\ln\\pi$. Their [spread](hR) is huge: sd 219 around a true slope of 75.9, and many point downhill. Averaged, they are right. One at a time, they shove the policy about: that is why REINFORCE is slow.',
'REINFORCE is unbiased but high-variance: individual episode estimates scatter widely, some pointing downhill.',
{tool:'baseline'})
stop('Subtract a baseline','variance',{theta:START,b:null},'S&B §13.4, eq. 13.10–13.11','Baseline | variance reduction | unbiased | b(s)',
'Compare each return with a baseline $b(s)$: $$\\theta_{t+1}=\\theta_t+\\alpha\\,(G_t-b(S_t))\\,\\nabla\\ln\\pi(A_t|S_t,\\theta).$$ It adds no bias: $\\sum_a b(s)\\nabla\\pi(a|s)=b(s)\\nabla\\sum_a\\pi(a|s)=b(s)\\nabla 1=0$. Drag b: the [histogram](hB)’s mean stays on the true slope while its width changes. At b = v_π(S) the sd falls from 219 to 141.',
'A baseline that does not depend on the action leaves the expected update unchanged and can greatly reduce its variance.',
{tool:'baseline',deeper:'b can be any function of the state, even a random variable, as long as it does not vary with the action. In an MDP it should vary with state: where all actions are good you need a high baseline to tell them apart. A natural choice is a learned $\\hat v(S_t,w)$, trained alongside θ with its own step size $\\alpha_w$; the policy step size is harder to set, since it depends on the reward scale. A bad baseline can increase variance — try a large b.'})
stop('REINFORCE with baseline','dune',{theta:START,method:'base'},'S&B Figure 13.2, §13.4 box','REINFORCE with baseline | learned state value | v̂(s,w) | two step sizes',
'The book’s box: δ ← G − v̂(S_t,w); w ← w + α_w δ ∇v̂; θ ← θ + α_θ γᵗ δ ∇ln π. In the corridor v̂(s,w) = w, one number. With α_θ = 2⁻⁹ and α_w = 2⁻⁶ the hundred [threads](dune) reach −12.2 within 100 episodes, where plain REINFORCE at its best 2⁻¹³ is still at −30.8.',
'A learned state-value baseline lets REINFORCE use a larger step size and learn much faster, still without bias.',
{tool:'methods',anim:'dune',deeper:'The two curves use different step sizes, so the figure alone does not isolate variance at a fixed θ; the histograms do. The baseline estimates the value of the state the action is taken from, made before the action, so it cannot judge the action itself.'})
stop('Actor–critic','variance',{theta:START,method:'ac',blind:false},'S&B §13.5, eq. 13.12–13.14 · slide 29','Actor–critic | critic | TD error δ | one-step return | online | bootstrapping',
'Use the value function on the next state too: replace $G_t$ by the one-step return $R_{t+1}+\\gamma\\hat v(S_{t+1},w)$. The TD error $\\delta_t=R_{t+1}+\\gamma\\hat v(S_{t+1},w)-\\hat v(S_t,w)$ now criticises the action just taken. The [actor–critic lane](hC) is narrow: sd 1.9 against 219. And it updates every step, online, like TD(0).',
'Actor = the policy; critic = a learned state-value function whose TD error assesses each action. Fully online and low variance, but biased.',
{tool:'critic',deeper:'One-step actor–critic box: A ~ π(·|S); observe S′, R; δ ← R + γv̂(S′) − v̂(S) (v̂(terminal) = 0); w ← w + α_w δ ∇v̂(S); θ ← θ + α_θ I δ ∇ln π(A|S); I ← γI; S ← S′. Here the critic has one weight per cell and the lane uses the true v_π, so its mean is the true slope. n-step returns and λ-returns trade bias for variance; the backward view keeps two traces, $z^w$ and $z^\\theta$. Slide 29: actor–critic estimates values alongside the policy, like policy iteration.'})
stop('A critic adds bias','dune',{theta:START,method:'acBlind',blind:true},'S&B §13.5, §13.8','Bias | critic | function approximation | bootstrapping',
'Give the critic the actor’s blindness: one number for every cell. Now δ is −1 on every step but the last, which pays −1 + its whole estimate. The [lane](hC)’s mean slides off the true slope, and the [runs](dune) climb, overshoot the crest and fall off the right cliff. A critic trades variance for bias.',
'The critic introduces bias into the actor’s gradient estimate (not from bootstrapping as such: even a Monte Carlo-trained critic would bias it), in exchange for much lower variance.',
{tool:'critic',anim:'dune',deeper:'Why it fails here: with v̂(s) = w everywhere, δ = −1 for each non-terminal step, which averages out over actions (E[∇ln π] = 0), and δ = −1 − w ≈ (mean length − 1) at the final step, which always rewards pressing right in cell 3. So the gradient estimate always says “more right”, past the optimum. Compare the sighted critic, which converges to −11.67.'})
stop('No episodes: the continuing case','theorem',{theta:BEST},'S&B §13.6, eq. 13.15–13.17','Continuing task | average reward r(π) | steady-state distribution | differential return',
'Without episodes, J is the average reward per step, $J(\\theta)=r(\\pi)=\\sum_s\\mu(s)\\sum_a\\pi(a|s)\\sum_{s\',r}p(s\',r|s,a)\\,r$, with μ the steady-state distribution. Values use the differential return $G_t=R_{t+1}-r(\\pi)+R_{t+2}-r(\\pi)+\\dots$ and the theorem holds with constant 1. Make the corridor continuing (+1 on reaching G, then back to S): [μ](mu) is exactly the visit-share bars, and r(π) = 1/11.66 = 0.0858 per step at the best p.',
'For continuing problems J is the average reward rate; the policy gradient theorem still holds (as an equality) with the stationary distribution μ.',
{deeper:'Continuing actor–critic with traces: δ ← R − R̄ + v̂(S′) − v̂(S); R̄ ← R̄ + α_R̄ δ; then the same two trace updates without γ and I. The proof differentiates the differential Bellman equation and uses stationarity, $\\sum_s\\mu(s)\\sum_a\\pi(a|s)p(s\'|s,a)=\\mu(s\')$, so the successor terms cancel.'})
stop('Since then','dune',{theta:BEST,method:'ac'},'Slide 29 · S&B historical remarks','PPO | A2C | natural gradient | entropy regularisation',
'Most later methods try to make training smoother and faster. Actor–critic estimates values alongside the policy (often called advantage actor–critic, A2C). PPO, proximal policy optimisation, limits how much the policy may change per step, for stability. The book also names natural-gradient, deterministic and off-policy policy gradients, and entropy regularisation.',
'Modern policy gradient methods (actor–critic, PPO) keep the same core update and add variance reduction or limits on step size.')

chapter('Continuous actions')
stop('Learn the statistics, not a table','gauss',{gmu:-1,gts:0,gmode:'exp',gstep:0},'S&B §13.7, eq. 13.18–13.20','Continuous actions | Gaussian policy | mean μ(s,θ) | standard deviation σ(s,θ)',
'With infinitely many actions, learn the statistics of a distribution instead of one probability per action. A [normal density](bell) over a real action: $$\\pi(a|s,\\theta)=\\frac{1}{\\sigma(s,\\theta)\\sqrt{2\\pi}}\\exp\\!\\left(-\\frac{(a-\\mu(s,\\theta))^2}{2\\sigma(s,\\theta)^2}\\right),$$ with $\\mu(s,\\theta)=\\theta_\\mu^\\top x_\\mu(s)$ and $\\sigma(s,\\theta)=\\exp(\\theta_\\sigma^\\top x_\\sigma(s))$. The task: reward peaks at a = 1.5. The [landscape](gland) is J over the two parameters.',
'For real-valued actions, a policy outputs the mean and standard deviation of a Gaussian; all the chapter’s algorithms then apply unchanged.',
{tool:'gauss',deeper:'Eligibility (Exercise 13.4): $\\nabla_{\\theta_\\mu}\\ln\\pi=\\frac{a-\\mu}{\\sigma^2}x_\\mu(s)$ and $\\nabla_{\\theta_\\sigma}\\ln\\pi=\\left(\\frac{(a-\\mu)^2}{\\sigma^2}-1\\right)x_\\sigma(s)$. A rewarded action far from μ widens σ; a rewarded close one narrows it. Here $x_\\mu=x_\\sigma=1$ (one state), and REINFORCE uses a running-average baseline.'})
stop('Why σ needs special handling','gauss',{gmode:'exp',gstep:0},'Practice 2 Q3 · S&B §13.7','Standard deviation | positivity | exp parameterisation | σ = exp(θ_σᵀx)',
'The mean can be any real number, so a linear function is fine. The standard deviation must stay positive, so it is the exponential of a linear function. Press Learn with σ = exp(θ_σ): the policy narrows onto the peak and stays valid. Switch to σ = θ_σ directly and learn again: near the peak the updates to σ scale like 1/σ, and one step drives σ below zero — not a distribution.',
'σ must be positive: parameterise it as exp(θ_σᵀx_σ(s)); the mean can be linear.',
{tool:'gauss',anim:'gauss',seconds:50})
stop('Density is not probability','gauss',{gmode:'exp',gstep:600},'S&B §13.7, eq. 13.18','Probability density | area | p(x) > 1',
'After learning, σ ≈ 0.13 and the [bell](bell) peaks at a density of about 3.1: a density, not a probability. It can exceed 1; only areas under it are probabilities, and the total area is 1. The policy has become nearly deterministic, which a Gaussian can approach but never reach.',
'A probability density can exceed 1; the probability of an interval is the area under it.')

chapter('Deep Q-learning')
stop('Parameterised Q: DQN','dqn',{dq:0},'Slides 31–32 · Mnih et al. 2015','Deep Q-network | replay memory | target network | loss | semi-gradient',
'Learning Q with a network: many earlier attempts failed. DQN’s loss: $$L_i(\\theta_i)=\\mathbb{E}_{(s,a,r,s\')\\sim U(D)}\\big[(y-Q(s,a|\\theta_i))^2\\big]$$ $$y=r+\\gamma\\max_{a\'}Q(s\',a\'|\\theta_i^-).$$ Transitions are stored in a [replay memory D](replay) and minibatches drawn uniformly; the target uses a frozen copy [θ⁻](qtg), refreshed every C updates. What is the gradient? The target is held fixed: $\\nabla L=-2\\,\\mathbb{E}[(y-Q(s,a|\\theta))\\nabla Q(s,a|\\theta)]$.',
'DQN trains Q by minimising a squared TD error over uniformly replayed transitions, with the target computed by a frozen network.',
{tool:'dq',anim:'dq',seconds:50,deeper:'Our tiny example: the corridor with a Q that can see the cell, six weights, 180 stored transitions from a random policy, minibatches of 16, C = 40, γ = 1. The loss falls from 1.00 to near 0 in 400 updates and Q reaches q*: right, left, right, 3 steps. Replay breaks the correlation between consecutive samples and reuses data; the frozen target keeps the regression target from chasing itself.'})
stop('Maximization bias','maxbias',{K:8,n:5},'Slide 33 · HW5 Q3','Maximization bias | overestimation | max of noisy estimates',
'Q-learning’s target takes a max over estimates. If the estimates are noisy but unbiased, the max favours the ones whose noise is high. Here [8 actions](mS) all have true value 0, each estimated from 5 noisy samples: the max averages +0.64. It happens even in the tabular case, and the bias feeds into every value that bootstraps from it.',
'Taking the max of noisy unbiased estimates is biased upward; Q-learning inherits that bias through its max target.',
{tool:'bias'})
stop('Double Q-learning','maxbias',{K:8,n:5},'Slide 34 · van Hasselt 2010 · HW5 Q3','Double Q-learning | two estimators | decouple selection and evaluation',
'Keep two independent estimates, $q_A$ and $q_B$. When updating $q_A$, pick the action with $q_A$ but use $q_B$’s value for it; and the reverse. The noise that made an action look best is not in the other estimate, so the [double estimate](mD) averages −0.01 against a truth of 0. This substantially reduces the bias and speeds learning.',
'Double Q-learning selects the argmax with one estimator and evaluates it with the other, removing the main source of upward bias.',
{tool:'bias'})
stop('Values or policies?','all',{theta:BEST,method:'ac'},'S&B §13.8','Policy-based vs value-based | summary | on-policy',
'Action-value methods learn Q and derive a policy from it; policy gradient methods learn θ and act from π directly, possibly helped by a critic. Policies can be stochastic, approach determinism, handle continuous actions and carry prior knowledge; the theorem gives an exact gradient with no derivative of the state distribution. REINFORCE is unbiased but noisy; baselines cut variance for free; critics cut more at the price of bias.',
'Policy gradient: learn π(a|s,θ) by stochastic gradient ascent on J(θ), with the policy gradient theorem as the foundation and baselines and critics to tame variance.',
{deeper:'All the methods in this chapter are on-policy: the returns and TD errors come from the policy being improved, so the samples follow μ and π of the current θ. Off-policy policy gradients exist (Degris, White & Sutton 2012) but need corrections.'})

const step=(t:string)=>{if(!lessons.some(l=>l.title===t))throw Error('no step '+t);return t}
const P2='Practice set 2 · worked answer, not the official key'
export const questions:Question[]=[
  {step:step('π(a | s, θ)'),source:'Practice set 2, T/F 1',truth:true,attribution:P2,
    prompt:'Policy-gradient methods learn a parameterized policy that can select actions without consulting an action-value function, requiring only that the policy be differentiable with respect to its parameters.',
    answer:'True. S&B ch. 13 opening and §13.1: the policy selects actions on its own; a value function may help learn θ but is not needed to act. The only requirement is that π(a|s,θ) be differentiable in θ.'},
  {step:step('Why learn the policy itself?'),source:'Practice set 2, T/F 2',truth:false,attribution:P2,
    prompt:'Action-value methods have unambiguous mappings to action probabilities.',
    answer:'False. Turning values into action probabilities is a separate choice (greedy, ε-greedy, softmax with some temperature), and none of them can represent a specific stochastic optimum such as the corridor’s 0.586; S&B: action-value methods have no natural way to find stochastic optimal policies.'},
  {step:step('The boxed algorithm'),source:'Practice set 2, T/F 3',truth:false,attribution:P2,
    prompt:'REINFORCE is a Monte Carlo policy-gradient method that performs stochastic gradient descent on the performance measure using complete returns.',
    answer:'False as worded: REINFORCE does stochastic gradient ASCENT on J(θ) (slide 20, eq. 13.1). The rest is right: it is Monte Carlo and uses complete returns G_t. (If your instructor meant “descent on −J”, the intent is the same; on the exam watch for the direction.)'},
  {step:step('Subtract a baseline'),source:'Practice set 2, T/F 4',truth:false,attribution:P2,
    prompt:'Subtracting a baseline that does not depend on the action from the policy-gradient update introduces bias into the expected update.',
    answer:'False. Σ_a b(s)∇π(a|s,θ) = b(s)∇Σ_a π(a|s,θ) = b(s)∇1 = 0, so the expected update is unchanged; only the variance changes (S&B eq. 13.10).'},
  {step:step('The policy gradient theorem'),source:'Practice set 2, T/F 5',truth:true,attribution:P2,
    prompt:'The policy gradient theorem expresses the gradient of the performance measure without requiring the derivative of the state distribution with respect to the policy parameters.',
    answer:'True. ∇J(θ) ∝ Σ_s μ(s) Σ_a q_π(s,a) ∇π(a|s,θ): only μ itself, never ∂μ/∂θ, which depends on the unknown environment (S&B §13.2).'},
  {step:step('Learn the statistics, not a table'),source:'Practice set 2, T/F 6',truth:true,attribution:P2,
    prompt:'For continuous action spaces, policy-based methods should learn the statistics of a probability distribution over actions — for example the mean and standard deviation of a Gaussian — rather than a separate learned probability for each of infinitely many actions.',
    answer:'True. S&B §13.7: learn the statistics of the distribution, e.g. μ(s,θ) and σ(s,θ) of a normal density.'},
  {step:step('The boxed algorithm'),source:'Practice set 2, Problem 1',attribution:P2,
    prompt:'What does the REINFORCE algorithm rely on to estimate the policy gradient?',
    answer:'On complete sampled episodes from the current policy (Monte Carlo): at each step the return G_t, whose expectation is q_π(S_t,A_t), times the eligibility vector ∇ln π(A_t|S_t,θ). By the policy gradient theorem the expectation of G_t∇ln π is proportional to ∇J(θ), so the sample is an unbiased (but high-variance) estimate.'},
  {step:step('Subtract a baseline'),source:'Practice set 2, Problem 2',attribution:P2,
    prompt:'What is the purpose of a baseline in policy-gradient methods, and why does it not bias the update?',
    answer:'It reduces the variance of the gradient estimate (and so speeds learning) by comparing each return with a reference such as v̂(S_t). It does not bias the update because it does not depend on the action: Σ_a b(s)∇π(a|s,θ) = b(s)∇Σ_a π(a|s,θ) = b(s)∇1 = 0.'},
  {step:step('Learn the statistics, not a table'),source:'Practice set 2, Problem 3a',attribution:P2,
    prompt:'Re: policies over real-valued scalar actions, describe how the policy output can be parameterized with a Gaussian distribution.',
    answer:'The policy is the normal density over the action, π(a|s,θ) = exp(−(a−μ(s,θ))²/(2σ(s,θ)²)) / (σ(s,θ)√2π), whose mean and standard deviation are functions of the state with parameters: split θ into θ_μ and θ_σ, e.g. μ(s,θ) = θ_μᵀx_μ(s). Actions are sampled from it.'},
  {step:step('Why σ needs special handling'),source:'Practice set 2, Problem 3b',attribution:P2,
    prompt:'Describe why the standard deviation of that Gaussian distribution needs special handling (e.g. in comparison to the mean of the distribution).',
    answer:'The mean can be any real number, so a linear function works, but σ must always be positive; a gradient step on σ directly could make it zero or negative (no longer a distribution). So σ is the exponential of a linear function, σ(s,θ) = exp(θ_σᵀx_σ(s)), which is positive for every θ.'},
  {step:step('Double Q-learning'),source:'Homework 5, Problem 3 (official solution)',attribution:'Official solution, Homework 5',
    prompt:'What is maximization bias, and how does double learning address it?',
    answer:'Q-learning bases its estimate on the maximum value over a state’s actions. If those estimates are noisy but unbiased, taking the max favours the actions whose noise is on the high side, so the value estimates are biased upward, and so are the Q-values built from them. Double Q-learning keeps two sets of estimates: it picks the action with one set and computes the value from the other, which removes the primary source of upward bias.'},
  // new items in the instructor's style
  {step:step('Never 0, never 1, never a jump'),source:'S&B §13.1',truth:false,attribution:'Worked answer, new item',
    prompt:'With ε-greedy action selection over learned action values, the policy can approach a deterministic policy as learning proceeds.',
    answer:'False. ε-greedy always keeps probability ε of a random action. Softmax in action preferences can approach determinism, because preferences can grow without bound.'},
  {step:step('The short corridor'),source:'S&B Example 13.1',truth:true,attribution:'Worked answer, new item',
    prompt:'In the short-corridor gridworld, the best policy that cannot tell the cells apart selects right with probability about 0.59, achieving a start-state value of about −11.6.',
    answer:'True. p* = 2 − √2 ≈ 0.586 and J = −11.66; ε-greedy (ε = 0.1) gets only −44.2 or −82.1.'},
  {step:step('One episode, one update'),source:'S&B §13.3',truth:false,attribution:'Worked answer, new item',
    prompt:'REINFORCE updates the policy parameters after every time step, as soon as the reward is observed.',
    answer:'False. It needs the complete return G_t, so all updates are made after the episode ends (Monte Carlo). Actor–critic is the online, per-step method.'},
  {step:step('One episode, one update'),source:'Slide 26 · S&B §13.3',truth:true,attribution:'Worked answer, new item',
    prompt:'In the REINFORCE update the change is inversely proportional to the probability of the action taken, so that frequently selected actions do not win merely because they are updated more often.',
    answer:'True. The vector is ∇π(A_t|S_t,θ)/π(A_t|S_t,θ); dividing by π compensates for how often an action is sampled.'},
  {step:step('The eligibility vector'),source:'S&B §13.3',truth:true,attribution:'Worked answer, new item',
    prompt:'The eligibility vector ∇ln π(A_t|S_t,θ) is the only place where the policy parameterization appears in the REINFORCE algorithm.',
    answer:'True (S&B §13.3).'},
  {step:step('The policy gradient theorem'),source:'S&B §13.2',truth:true,attribution:'Worked answer, new item',
    prompt:'In the episodic case the constant of proportionality in the policy gradient theorem is the average episode length; in the continuing case it is 1.',
    answer:'True. Normalising the expected visit counts η(s) into μ(s) divides by their sum, the mean episode length; in the continuing case the theorem is an equality.'},
  {step:step('A critic adds bias'),source:'S&B §13.5',truth:false,attribution:'Worked answer, new item',
    prompt:'If the critic is trained by Monte Carlo instead of by TD, an actor–critic method’s gradient estimate is unbiased.',
    answer:'False. S&B: the bias is not due to bootstrapping as such; the actor would be biased even if the critic were learned by Monte Carlo, because the estimated value of the next state replaces the actual return.'},
  {step:step('Actor–critic'),source:'S&B §13.5',truth:true,attribution:'Worked answer, new item',
    prompt:'In actor–critic methods the learned state-value function is applied to the second state of each transition, so that the one-step return can assess the action just taken.',
    answer:'True. That is the difference from REINFORCE with baseline, whose baseline only evaluates the first state, before the action, and so cannot assess it.'},
  {step:step('Density is not probability'),source:'S&B §13.7',truth:false,attribution:'Worked answer, new item',
    prompt:'The value of a probability density function p(x) can never exceed 1.',
    answer:'False. p(x) is a density; it can exceed 1 (a narrow Gaussian). Only the total area must be 1.'},
  {step:step('No episodes: the continuing case'),source:'S&B §13.6',truth:true,attribution:'Worked answer, new item',
    prompt:'For continuing problems, the performance measure is the average rate of reward per time step under the policy’s steady-state distribution.',
    answer:'True: J(θ) = r(π) = Σ_s μ(s) Σ_a π(a|s) Σ_{s′,r} p(s′,r|s,a) r.'},
  {step:step('Parameterised Q: DQN'),source:'Slide 32',truth:false,attribution:'Worked answer, new item',
    prompt:'When DQN computes the gradient of its loss, it differentiates through the target r + γ max Q(s′,a′|θ⁻) as well as through Q(s,a|θ).',
    answer:'False. The target uses the frozen weights θ⁻ and is treated as a constant: ∇L = −2E[(y − Q(s,a|θ))∇Q(s,a|θ)].'},
  {step:step('Maximization bias'),source:'Slide 33',truth:false,attribution:'Worked answer, new item',
    prompt:'Maximization bias only arises with function approximation; tabular Q-learning is free of it.',
    answer:'False. It happens even in the tabular case: the max over noisy estimates is biased upward (slide 33).'},
  {step:step('AlphaGo: why not all of them?'),source:'Slide 14',truth:true,attribution:'Worked answer, new item',
    prompt:'AlphaGo’s value network was trained on games played by its reinforcement-learning policy.',
    answer:'True. The RL policy (initialised from the supervised policy and improved by policy gradient in self-play) generated the games; the value network learned to predict their outcomes.'},
  {step:step('Tables memorise, functions generalise'),source:'Slides 5–6',truth:false,attribution:'Worked answer, new item',
    prompt:'Deep Blue evaluated chess positions with a deep neural network trained by self-play.',
    answer:'False. Deep Blue used a linear function of more than 8000 hand-crafted features (plus very deep search). TD-Gammon was the one with a (one-hidden-layer) network.'},
  {step:step('The short corridor'),source:'S&B Example 13.1',attribution:'Worked answer, new item',
    prompt:'Why does a policy-based method beat ε-greedy action-value methods in the short corridor?',
    answer:'All three cells look identical, so any method has one choice for all of them. ε-greedy can only choose right or left with probability 1 − ε/2 (J = −44 or −82). A parameterised policy can learn a specific probability of right, and the best one, 0.586, is stochastic (J = −11.66).'},
  {step:step('Actor–critic'),source:'S&B §13.4–13.5',attribution:'Worked answer, new item',
    prompt:'REINFORCE with baseline and one-step actor–critic both learn a state-value function. What does each use it for?',
    answer:'With baseline, v̂(S_t) is subtracted from the full return: it reduces variance without bias but cannot assess the action. In actor–critic, v̂ also evaluates the next state: δ = R + γv̂(S′) − v̂(S) replaces the return, assessing the action online with much lower variance but with bias.'},
  {step:step('Parameterised Q: DQN'),source:'Slides 31–32',attribution:'Worked answer, new item',
    prompt:'In DQN, what are the replay memory and the target network for?',
    answer:'The replay memory stores transitions and samples minibatches uniformly, which breaks the correlation between consecutive samples and reuses data. The target network is a periodically copied, frozen set of weights used in the target r + γ max Q(s′,a′|θ⁻), so the regression target does not move with every update.'},
  {step:step('Work it by hand'),source:'S&B eq. 13.2, 13.8–13.9',attribution:'Worked answer, new item',
    prompt:'A two-action softmax policy has h(s,right) = 0.4 and h(s,left) = −0.4 (one-hot features, θ = (0.4, −0.4)). Right is taken and the return is G = −3. With α = 0.1, what is π(right|s) before the update, and what is θ after one REINFORCE step?',
    answer:'π(right) = 1/(1 + e^{−0.8}) = 0.690. Eligibility for right: (1 − 0.690, −(1 − 0.690)) = (0.310, −0.310). Increment αG∇ln π = 0.1 × (−3) × (0.310, −0.310) = (−0.093, +0.093). New θ = (0.307, −0.307), so π(right) drops to 0.649: with no baseline, a negative return pushes the action taken down.'},
]
