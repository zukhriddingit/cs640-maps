// The walkthrough. Slides give the order and notation; the readings give most of the substance.
import type {Chapter,Step,View,XYZ} from '../../../engine/index.ts'
import {groups,SRC} from './scene.ts'
import {lab,hooks,resetAgent,startRun,type Board} from './lab.ts'
import {defaults,type Config,type Strategy} from './bandit.ts'
import {checker} from './widgets.ts'

export type Zone='overview'|'gate'|'plan'|'rewards'|'bandit'|'ctx'
export type Meta={zone:Zone,enter?:()=>void}
export const meta=new Map<string,Meta>()

const g=groups
const OV:XYZ=[.05,.62,1]
export const overview:View={direction:OV,padding:1}
const pier=(extra:string[]=[]):View=>({ids:[...g.pier,...extra],direction:[.12,.42,1],padding:1.12})
const boards=(which:string[]=['board-reward','board-optimal','board-regret']):View=>({ids:[...which,...which.map(b=>b.replace('board','marks'))],direction:[0,.12,1],padding:1.06})
const pierBoards:View={ids:[...g.pier,...g.boards],direction:[.05,.33,1],padding:1.04}
const ring:View={ids:[...g.plan],direction:[.42,.42,1],padding:1.1}

function bandit(c:Partial<Config>,board:Board='live',pulls=0,truth=false){
  return ()=>{
    lab.cfg={...defaults,...c,means:(c.means??defaults.means).slice()}
    lab.board=board;lab.truth=truth;resetAgent()
    for(let i=0;i<pulls;i++)lab.agent.pull()
  }
}
const live=(c:Partial<Config>,M=2000,T=1000)=>()=>{bandit(c,'live',20,true)();lab.runs=[];startRun(M,T)}
let pulled=-1
/** Replays the visible agent to n pulls; deterministic from its seed, so scrubbing backwards works. */
function pullsTo(n:number){
  if(n===pulled&&lab.agent.history.length===n)return
  if(n<lab.agent.history.length)resetAgent()
  while(lab.agent.history.length<n)lab.agent.pull()
  pulled=n;hooks.update()
}
function S(zone:Zone,title:string,source:string,terms:string[],body:string,takeaway:string,view:View,o:Partial<Step>&{enter?:()=>void,deeper?:string}={}):Step{
  meta.set(title,{zone,enter:o.enter})
  const {enter:_e,...rest}=o
  return {title,source,terms,body,takeaway,view,...rest}
}

export const chapters:Chapter[]=[
{title:'Pick, observe, pick',steps:[
S('overview','One more pull','Slides 1–2 · the whole map',['overview','sequential decision making','map'],
String.raw`A row of levers, each paying out at random. You learn about a lever only by pulling it. This map is that one loop (act, observe, update), followed in the lecture’s order along the dashed route. (1) [The loop](agent) itself, in front. (2) [Rob’s ring](tower): the world is known, so the agent can plan. (3) [Where rewards come from](objectives). (4) The [bandit pier](Q), the centre of the lecture: the world is unknown, so the agent must pull to learn. (5) Its [scoreboard](board-optimal), where 2000 agents run at once. (6) The [contextual deck](dess-est): a clue says which situation the agent is in.`,
'Sequential decision making: pick, observe, pick again. Each choice may use everything observed so far.',overview,
{enter:()=>{bandit({},'live',24,true)();if(!lab.runs.length&&!lab.running)startRun(2000,1000)},sweep:[]}),
S('gate','The loop','Slides 3–4',['agent','environment','state','action','reward','history','uncertainty'],
String.raw`Many problems cannot be solved completely beforehand. Some details of the environment are unknown, and some outcomes are random. So we pick, observe what happened, and pick again. The environment is described by states, actions and rewards. The [agent](agent) sends an [action](loop-act); the [environment](env) answers with a [reward and a new state](loop-obs); the [history](history) grows. Press “Pull” in the dock a few times and watch it fill.`,
'Uncertainty (unknown details or randomness) is why we decide step by step and adapt, instead of fixing every choice in advance.',
{ids:[...g.gate,'arms','Q','Qcap'],direction:[.05,.34,1],padding:1.02},{enter:bandit({},'live',6),sweep:['history'],
 onTime:f=>{if(f)pullsTo(6+Math.floor(f*12))}}),
S('gate','What a policy reads','Slide 5',['policy','π','history','state'],
String.raw`A policy picks actions. Most generally it reads all available data: $\pi(\text{history})\to\text{action}$. Next lecture adds assumptions under which the current state is enough: $\pi(\text{state})\to\text{action}$. A bandit agent already compresses its [history](history) into two numbers per arm, a count and an [average](Q). Those are all it needs to choose.`,
'A policy maps what the agent knows (in general the whole history; under the right assumptions just the state) to an action.',
{ids:[...g.gate,'Q','arms'],direction:[.05,.45,1],padding:1.08},{enter:bandit({},'live',12)}),
S('plan','Search is the deterministic case','Slide 6 · '+SRC.pm+' intro',['search problem','determinism','planning','assumptions','negative cost'],
String.raw`Search problems fit the same loop. Search states become environment states, each outgoing edge is an action, and rewards are negative costs. The extra assumption is determinism: the same state and action always give the same next state. Poole and Mackworth’s chapter 6 makes this its starting point: one agent, deterministic actions it can predict, no exogenous events, a fully observable state, discrete time, and goals that are predicates of states. Then the agent can plan the whole sequence before acting. Their running example is Rob, a [delivery robot](rob) on a [ring of four rooms](loc-cs).`,
'Search is sequential decision making with a known, deterministic model, so the whole plan can be computed offline before acting.',ring,{enter:()=>{lab.reveal=1;lab.robAt=-1}}),
S('gate','Dice, unknowns and opponents','Slides 7–9',['probabilistic environment','known environment','unknown environment','adversarial','nonstationary','average reward'],
String.raw`Randomness (backgammon’s dice) makes things harder: a choice must account for variation, so we maximize a measure such as average reward. An environment may also be unknown: the agent does not know how its actions work and must learn by trying. That is the [bandit pier](arms): random and unknown. An adversary’s choices can be folded into the [environment](env). If the opponent plays well, badly or learns, that looks like randomness or like an environment that changes over time (nonstationarity).`,
'Random: optimize an average. Unknown: learn by trying. An opponent can be treated as part of a possibly nonstationary environment.',
{ids:[...g.gate,'arms','Q'],direction:[.05,.38,1],padding:1.05},{enter:bandit({},'live',12)}),
]},
{title:'Planning when the world is known',steps:[
S('plan','Rob’s world in 64 states',SRC.pm+' §6.1–6.1.1',['delivery robot','features','RLoc','RHC','SWC','MW','RHM','explicit state space','state-space graph'],
String.raw`Rob’s state is five features: location RLoc (coffee shop cs, Sam’s office off, lab, mail room mr), and four booleans: Rob has coffee (RHC), Sam wants coffee (SWC), mail is waiting (MW), Rob has mail (RHM). That gives $4\times2^4=64$ states, one cell each in the [state tower](tower): a storey for every setting of the four bits, a face toward each room. Six actions: move clockwise (mc), counterclockwise (mcc), pick up and deliver coffee (puc, dc) and mail (pum, dm). Writing every state–action–next-state triple out explicitly fails three ways: too many states, one new feature (battery charge) changes every entry, and the table hides structure (most actions never touch SWC).`,
'An explicit state-space table is huge, brittle and blind to structure; describe states by features instead.',ring,{enter:()=>{lab.reveal=0;lab.robAt=-1},deeper:String.raw`An action is a partial function from states to states: not every action can be done in every state. The precondition says where it is defined; the effect says what the resulting state is.`}),
S('plan','STRIPS: preconditions and effects',SRC.pm+' §6.1.2',['STRIPS','precondition','effect','STRIPS assumption','conditional effect','Shakey','primitive feature','derived feature'],
String.raw`STRIPS (the planner of Shakey the robot) is action-centric. Each action lists a precondition, the feature values that must hold, and an effect, the primitive features it changes. Pick up coffee: precondition $\{cs,\neg rhc\}$, effect $\{rhc\}$. Deliver coffee: precondition $\{off, rhc\}$, effect $\{\neg rhc,\neg swc\}$, whether or not Sam wanted it. The STRIPS assumption: every primitive feature not mentioned in the effect keeps its value. STRIPS cannot write conditional effects, so “move clockwise” becomes four actions, one per starting room. Hover a [tower cell](tower) to see which actions are legal there.`,
'STRIPS lists only what an action needs and what it changes; everything unmentioned persists (the STRIPS assumption).',ring,{enter:()=>{lab.reveal=0}}),
S('plan','Causal rules, frame rules and goals',SRC.pm+' §6.1.3–6.1.4',['feature-based representation','causal rule','frame rule','achievement goal','maintenance goal','transient goal','resource goal','non-local effect'],
String.raw`The feature-based representation is feature-centric: for each feature, rules say its next value. A causal rule says when it gets a new value, $rhc' \leftarrow Act=puc$. A frame rule says when it keeps its value, $rhc' \leftarrow rhc \land Act\neq dc$ (so coffee is never dropped or stolen). It can state conditional effects (where mc leads depends on where Rob is) and non-local ones (every action except wash makes the robot dirty), at the price of writing the frame rules STRIPS leaves implicit. Goals come in four kinds: achievement (true at the end), maintenance (true throughout, e.g. safety), transient (true at some point) and resource (minimize fuel or time). The chapter plans for achievement goals.`,
'Feature-based rules (causal + frame) can express conditional and non-local effects that STRIPS cannot; STRIPS keeps frames implicit.',ring),
S('plan','Forward planning climbs the tower',SRC.pm+' §6.2',['forward planner','state-space search','branching factor','heuristic','A*','multiple-path pruning'],
String.raw`A forward planner searches the state-space graph from the initial state. Nodes are complete world states, arcs are legal actions, and the goal test asks whether a state satisfies the goal. Start as in Fig 6.2: Rob in the coffee shop, Sam wants coffee, mail waiting. Branching is 3 here and at most 4 elsewhere. Press play: cells light in the order the search [expands](tower) them, then the plan threads through. Change the start or the goal in the dock, or switch on A* with Example 6.10’s heuristic and compare the expansion count.`,
'Forward planning: search complete states from the initial state until one satisfies the goal; the goal is only a test and a heuristic.',ring,
{enter:()=>{lab.reveal=1;lab.robAt=-1},sweep:[],onTime:f=>{if(!f)return;const r=Math.min(1,f*1.6);if(Math.abs(lab.reveal-r)>.01){lab.reveal=r;lab.robAt=r>=1?Math.floor((f*1.6-1)/.6*8):-1;hooks.update()}},
 deeper:String.raw`Example 6.10 (unit costs): take the larger of (a) the ring distance to a required location and (b) the distance to the coffee shop plus 3 when Sam wants coffee and Rob has none. Each part is a lower bound, and the maximum of lower bounds is still admissible. A node can store a whole world description (fast to query) or the action path from the start (cheap to create, slower to query).`}),
S('plan','Regression hangs from the goal',SRC.pm+' §6.3',['regression planner','subgoal','useful action','possible action','backward search','weakest precondition'],
String.raw`Regression searches backwards. Nodes are subgoals, partial assignments; the start node is the goal; an arc picks the last action. An action is useful if it achieves part of the subgoal, and possible if it undoes none of it and $pre(a)\cup(g\setminus eff(a))$ is consistent. Example 6.12: from $\{\neg swc\}$ only dc is useful, giving $\{off, rhc\}$. Picking up coffee cannot be the last step before $\{off,rhc\}$, because puc happens in cs. Stop when the [initial state satisfies a subgoal](subgoals). Reverse the actions to execute.`,
'Regression planning starts from the goal and works backwards over partial subgoals; forward planning starts from the initial state over complete states.',
{ids:['subgoals','tower'],direction:[-.25,.3,1],padding:1.12},{deeper:String.raw`Example 6.13: for $\{\neg swc, rhc\}$ the last action cannot be dc (it makes $\neg rhc$), so it must be puc, leaving $\{\neg swc, cs\}$. The search graph does not depend on the initial state, which serves only as stopping test and heuristic source. Unreachable subgoals (an object in two places) can be hard to detect without extra domain knowledge. A subgoal that is a superset of one on its own path can be pruned.`}),
S('plan','Planning as a CSP',SRC.pm+' §6.4',['CSP planning','horizon','state variable','action variable','precondition constraint','effect constraint','frame constraint','factored actions','mutex'],
String.raw`Fix a horizon $k$. There is a state variable per feature per time ($n(k+1)$ of them) and an action variable per step ($k$). Constraints: precondition (state at $t$ allows Action$_t$), effect (Action$_t$ sets state at $t+1$), frame (untouched features copy over), initial state at time 0, goal at time $k$, and optional state constraints. Now the start and the goal both prune. Example 6.15: Sam wants coffee, Rob has none. With $k=2$ there is [no plan](csp); with $k=3$ every solution starts in cs: puc, mc, dc. Raise $k$ until a solution appears. With factored actions (pick up and move in one stage), $k=2$ is enough.`,
'As a CSP the initial state prunes what is unreachable and the goal prunes what is useless; search over horizons k = 0, 1, 2, … for the shortest plan.',
{ids:[...g.csp],direction:[.22,.38,1],padding:1.45},{enter:()=>{lab.start={loc:0,RHC:false,SWC:true,MW:false,RHM:false};lab.goal={SWC:false};lab.k=2;lab.factored=false},
 onTime:f=>{const k=f<.5?2:3;if(f&&lab.k!==k){lab.k=k;hooks.update()}}}),
S('plan','Partial-order planning',SRC.pm+' §6.5–6.6',['partial-order planner','nonlinear planner','action instance','causal link','threat','start','finish','GOAP','HTN'],
String.raw`Forward and regression planners commit to a total order; the CSP commits to times. A partial-order planner orders two actions only when forced. It works with action instances, a start that achieves the initial facts and a finish that requires the goal. Each precondition gets a [causal link](pop) from the action that achieves it, and any action that would undo that fact must be ordered before the producer or after the consumer. Example 6.18: deliver coffee and clear the waiting mail, starting in the lab. A move to the mail room would break the link that puts Rob in the office for dc, so collecting mail is pushed first. The only consistent order: mc, pum, mc, puc, mc, dc.`,
'A partial-order plan adds ordering constraints only to protect causal links; any total order consistent with them solves the goal.',
{ids:['pop'],direction:[0,.85,.75],padding:1.15},{deeper:String.raw`Video games use planners too: F.E.A.R. (2005) used goal-oriented action planning (GOAP), a simplified STRIPS; Killzone 2 (2009) used hierarchical task networks (HTN), which decompose compound tasks into primitive ones. STRIPS is due to Fikes and Nilsson; PDDL extends it with conditional effects, durations and constraints on intermediate states.`}),
]},
{title:'Where rewards come from',steps:[
S('rewards','Easy and hard objectives','Slide 10 · Go deeper: not from the course materials; Russell’s chapter could not be obtained',['objective','reward shaping','easy case','hard case','human satisfaction','Russell 2022'],
String.raw`So far rewards were simply given. Where do they come from? In the easy case we start with a [clear objective](objectives) that is already a number to optimize: dollars, clicks, engagement. In the hard case we have a more abstract goal, such as “drive there safely,” and someone has to turn it into rewards. The slide calls that general problem reward shaping. Its general answer, citing Russell (2022): optimize for human satisfaction.`,
'Rewards are easy when the objective is already a number; for an abstract goal they must be designed (reward shaping). The slide’s general answer: optimize for human satisfaction (Russell, 2022).',
{ids:['objectives'],direction:[.08,.42,1],padding:1.25},
{extra:h=>{const n=document.createElement('p');n.className='srcnote';n.textContent='The slides cite Russell (2022) only for “optimize for human satisfaction”. Go deeper below summarises more of his argument. That summary is not from the course materials; Russell’s chapter could not be obtained, and no practice question depends on it.';h.append(n)},
 deeper:String.raw`Not from the course materials; Russell’s chapter could not be obtained. This is a summary of his published argument from memory, for background only. Russell calls the usual recipe the standard model: a machine is intelligent to the extent that its actions can be expected to achieve the objectives we give it. The flaw is that we cannot write objectives completely and correctly; King Midas got exactly what he asked for. His replacement rests on three principles: the machine’s only objective is the realization of human preferences; it is initially uncertain what those are; and human behaviour is the ultimate source of information about them. Uncertainty gives the machine a reason to defer to a human who can switch it off. As a toy calculation of our own: if the machine’s belief about the human’s utility $U$ for its plan is uncertain, acting now is worth $E[U]$, while deferring to a human who blocks the plan when $U<0$ is worth $E[\max(U,0)]\ge\max(E[U],0)$, and the gap vanishes when the machine is certain.`}),
S('rewards','Faulty reward functions','Slide 11 · OpenAI 2016 (linked on the slide)',['faulty reward function','boat race','reward hacking','reward shaping'],
String.raw`Slide 11 shows a clip from OpenAI’s 2016 post on faulty reward functions, linked on the slide. A boat-racing agent was rewarded with the game’s points rather than for finishing. It found a [loop](track) where it could keep hitting [targets](track) that come back, which scored more than finishing, so it never finished the race. Nothing was wrong with the learning. The agent optimized the reward it was given, and the reward was not the goal.`,
'The agent optimizes the reward you wrote, not the goal you meant.',
{ids:['track'],direction:[.4,.8,1],padding:1.12}),
]},
{title:'The k-armed bandit',steps:[
S('bandit','k levers, one situation','Slides 13–14 · '+SRC.sb+' §2.1',['k-armed bandit','action value','q*','expected reward','estimate','evaluative feedback','instructive feedback','stationary','[0,1] rewards'],
String.raw`You face the same choice among $k$ actions again and again. Each action pays a reward drawn from its own fixed distribution, and the goal is the largest total reward over many steps. The value of an action is its expected reward, $q_*(a)=E[R_t\mid A_t=a]$, the slides’ $\mu_a$. The agent never sees it. It keeps an estimate $Q_t(a)$, the [pillar heights](Q). Sutton and Barto stress that the feedback is evaluative: it scores only the action taken, never says which would have been best. That is why the agent must explore. The slides bound rewards to $[0,1]$ so that guarantees such as UCB1’s regret bound hold. Reveal $q_*$ in the dock to see the [true values](truth).`,
'The value of an action is its expected reward given that it is selected; the agent only sees samples from arms it pulls.',pier(),{enter:bandit({},'live',20,true)}),
S('bandit','Exploit or explore',SRC.sb+' §2.1 · Slide 15 · HW3',['exploit','explore','greedy action','exploration–exploitation','applications','content selection'],
String.raw`At every step at least one arm has the largest estimate: a greedy action. Choosing it is exploiting what you know. Choosing any other arm is exploring: it improves that arm’s estimate in case it was underestimated and is really the best. One pull cannot do both. Which is right depends on the estimates, how uncertain they are, and how many pulls remain. The same trade-off shows up in which article goes on a home page, which headline to run, and how Google or Netflix order results.`,
'Exploit = take the action with the highest estimated value; explore = take another to improve its estimate, in case it is really better.',pier(),{enter:bandit({},'live',20,true)}),
S('bandit','The 10-armed testbed',SRC.sb+' §2.3 · Fig 2.1',['10-armed testbed','Gaussian rewards','2000 runs','best possible reward'],
String.raw`To compare methods, Sutton and Barto generate 2000 random 10-armed problems. In each, $q_*(a)\sim N(0,1)$ and rewards are $N(q_*(a),1)$, so rewards are not bounded to $[0,1]$. A method runs 1000 steps on each problem and the curves average the runs. Here the [pier](Q) shows one such problem with its [true values](truth). Averaged over problems, the best arm is worth about 1.54, the ceiling for every curve on the [scoreboard](board-reward).`,
'Algorithms are compared by averaging their learning curves over many randomly generated problems.',pier(),{enter:bandit({testbed:true,sweep:false,strategy:'eps',eps:.1},'fig22',30,true)}),
]},
{title:'Greedy, and the fix',steps:[
S('bandit','Greedy locks in','Slides 16–17 · '+SRC.sb+' §2.2',['greedy algorithm','sample average','lock-in','historically best'],
String.raw`The slides’ greedy algorithm: try every action once, then always take the one with the best historical average. The historically best action may change as data arrives, but only among arms it keeps pulling. Watch this agent. If the best arm’s first pulls are unlucky, its [estimate](Q) sits low and greedy never pulls it again. Compare the [pull counts](count) with the [true values](truth).`,
'Greedy never revisits an arm whose early samples were unlucky, so it can lock onto a suboptimal arm forever.',pier(['history']),
{enter:bandit({strategy:'greedy',means:[.42,.55,.36,.7,.5]},'live',5,true),onTime:f=>{if(f)pullsTo(5+Math.floor(f*60))}}),
S('bandit','The incremental update',SRC.sb+' §2.4',['incremental implementation','sample average','step size','error','NewEstimate'],
String.raw`An average need not store every reward. After the $n$-th reward from an arm,
$$Q_{n+1}=Q_n+\frac{1}{n}\left[R_n-Q_n\right]$$
holds even for $n=1$, where $Q_2=R_1$ whatever $Q_1$ was. It is an instance of the pattern the whole book uses: NewEstimate ← OldEstimate + StepSize [Target − OldEstimate]. The bracket is the error; the target is the new reward. Memory: one count and one estimate per arm. Pull below, then check the arithmetic yourself.`,
'Sample averages update in constant time: move the estimate toward the new reward by 1/n of the error.',pier(['history']),
{enter:bandit({strategy:'eps',eps:.1},'live',8),extra:h=>checker(h,'incremental')}),
S('bandit','ε-greedy','Slide 18 · '+SRC.sb+' §2.2 · Ex 2.1–2.2',['epsilon-greedy','ε','law of large numbers','random action','decreasing ε'],
String.raw`How do we avoid picking the wrong arm forever? Permanently give an $\epsilon$-fraction of choices to uniformly random actions (any arm, the greedy one included) and act greedily the rest of the time. By the law of large numbers every estimate is eventually fixed. The cost: a permanent $\epsilon$ share of poor choices. Shrinking $\epsilon$ slowly over time is slightly better. Exercise 2.1: with two arms and $\epsilon=0.5$ the greedy arm is picked with probability $0.5+0.5\cdot\tfrac12=0.75$.`,
'ε-greedy samples every arm infinitely often, so estimates converge, at the price of ε of choices made at random forever.',pier(['history']),
{enter:bandit({strategy:'eps',eps:.1},'live',12,true),onTime:f=>{if(f)pullsTo(12+Math.floor(f*60))},extra:h=>checker(h,'ex22')}),
S('bandit','Two thousand agents',SRC.sb+' §2.3 · Fig 2.2 · Ex 2.3',['learning curve','% optimal action','average reward','ε = 0.01','ε = 0.1','greedy plateau'],
String.raw`One agent proves little. On the [scoreboard](board-optimal), our rerun of Fig 2.2: 2000 testbed problems. Greedy improves fastest at first, then plateaus near reward 1.0 and finds the best arm in only about a third of the problems (35% here). With $\epsilon=0.1$ it reaches 80% by step 1000 but can never exceed $1-0.1+0.1/10=91\%$. $\epsilon=0.01$ learns more slowly and eventually wins on both measures (limit 99.1%). Noisier rewards favour exploring more; with deterministic rewards greedy might do best; if the arms change, exploration is needed even then. Run your own ensembles from the dock.`,
'More exploration finds the best arm sooner but caps long-run performance; noisy or changing tasks need more exploration.',boards(),{enter:bandit({testbed:true,sweep:false,strategy:'eps',eps:.1},'fig22')}),
]},
{title:'Remember, forget, start high',steps:[
S('bandit','Tracking a moving target',SRC.sb+' §2.5 · Ex 2.5 · HW3',['nonstationary','constant step size','α','exponential recency-weighted average','convergence conditions','stochastic approximation'],
String.raw`If the arms drift, old rewards mislead. Use a constant step size $\alpha\in(0,1]$:
$$Q_{n+1}=Q_n+\alpha\left[R_n-Q_n\right]=(1-\alpha)^nQ_1+\sum_{i=1}^n\alpha(1-\alpha)^{n-i}R_i$$
The weights sum to one and decay exponentially with age: an exponential recency-weighted average. Convergence with probability 1 needs $\sum\alpha_n=\infty$ (steps big enough to overcome the start) and $\sum\alpha_n^2<\infty$ (eventually small). $1/n$ meets both; a constant fails the second, so it never settles, which is exactly what tracking needs. The [boards](board-optimal) rerun Exercise 2.5: random-walk arms, 10,000 steps, $1/n$ against $\alpha=0.1$.`,
'A constant step size weights recent rewards exponentially more and never fully converges, which suits nonstationary problems.',boards(['board-reward','board-optimal']),{enter:bandit({testbed:true,sweep:false,strategy:'eps',eps:.1,alpha:.1,drift:.01},'ex25'),
 deeper:String.raw`Exercise 2.4: with varying steps, reward $R_i$ gets weight $\alpha_i\prod_{j=i+1}^n(1-\alpha_j)$ and $Q_1$ gets $\prod_{j=1}^n(1-\alpha_j)$. Exercise 2.7 removes the initial bias of a constant step with $\beta_n=\alpha/\bar o_n$, $\bar o_n=\bar o_{n-1}+\alpha(1-\bar o_{n-1})$.`}),
S('bandit','Optimistic initial values',SRC.sb+' §2.6 · Fig 2.3 · HW3',['optimistic initial values','Q₁ = 5','bias','temporary exploration','nonstationary'],
String.raw`Every method so far depends on the initial estimates $Q_1(a)$. Sample averages forget them after the first pull; a constant step only shrinks their weight. Start them all at +5, far above any real value. Each pull disappoints, so even pure greedy moves on and tries everything several times. On the [board](board-optimal) (Fig 2.3, both with $\alpha=0.1$), optimistic greedy is worse early and better later. But the drive to explore is temporary. If the task changes later, nothing restarts it, so optimism is not suited to nonstationary problems. The beginning of time happens only once.`,
'Optimistic initial estimates make even greedy explore, but only early on, so the trick does not help when the task changes.',boards(['board-optimal']),{enter:bandit({testbed:true,sweep:false,strategy:'optimistic',q1:5,alpha:.1},'fig23',0),
 deeper:'Exercise 2.6: the early spikes in Fig 2.3 come from runs that exhaust their untried arms at about the same step, all pick their best-looking arm, then get disappointed together.'}),
]},
{title:'Regret',steps:[
S('bandit','Who are we comparing against?','Slides 19–20',['regret','worst case','clairvoyant','best fixed action','gap Δ'],
String.raw`Judge an algorithm against the best possible action for each choice and every algorithm looks terrible: an opponent can make whatever you picked be the loser each time. Regret compares against the best possible action for all choices instead, the single best arm in hindsight:
$$E[R_T]=T\mu^*-E\Big[\sum_{t=1}^T r_t\Big]=\sum_i \Delta_i\,E[n_i],\qquad \Delta_i=\mu^*-\mu_i$$
The [regret board](board-regret) adds up the gap of every pull, averaged over 2000 agents on your arms.`,
'Regret is the expected reward lost relative to always playing the single best arm; it adds up the gaps of the arms actually pulled.',pierBoards,
{enter:live({strategy:'greedy'}),onTime:f=>{if(f)hooks.update()}}),
S('bandit','Linear regret of ε-greedy','Slide 21',['ε-greedy regret','Θ(εT)','linear regret','mean gap'],
String.raw`Slide 21: $E[R_T]=\Theta(\epsilon T)$. What is the constant? On every exploring pull ($\epsilon$ of them) the arm is uniform over all $k$ arms, so the expected loss is the average gap $\tfrac1k\sum_i\Delta_i$, with the best arm’s gap 0. The [dashed line](board-regret) is $\epsilon\cdot\overline{\Delta}\cdot T$. Run ε-greedy and compare the late slope. Greedy’s regret is also linear when it locks onto a bad arm. Any fixed $\epsilon$ pays forever.`,
'Fixed-ε exploration gives regret linear in T, about ε times the average gap per pull.',pierBoards,{enter:live({strategy:'eps',eps:.1})}),
]},
{title:'Optimism under uncertainty: UCB',steps:[
S('bandit','Pull the arm that could be best','Slide 22 · '+SRC.sb+' §2.7 · HW3',['upper confidence bound','UCB','optimism','uncertainty','confidence level'],
String.raw`ε-greedy explores blindly: a nearly-best arm and a hopeless one get the same random share. Better: estimate a likely upper bound for each arm’s average reward (think of a 90th-percentile prediction, as intuition rather than the actual math) and pick the arm with the highest bound. An arm gets pulled because its estimate is high or because it is still uncertain. Either the pull confirms that it is good, or it shrinks the bound and refutes it. The [whiskers](bonus) above the pillars are the bonuses.`,
'UCB picks the arm whose plausible value is highest (optimism under uncertainty), so exploration targets arms that might still be best.',pier(),{enter:bandit({strategy:'ucb',c:Math.SQRT2},'live',8,true),onTime:f=>{if(f)pullsTo(8+Math.floor(f*50))}}),
S('bandit','UCB1, term by term','Slide 23 · '+SRC.sb+' eq. 2.10 · HW3',['UCB1','exploration bonus','ln n','n_j','c'],
String.raw`UCB1 pulls the arm $j$ with the largest
$$\bar x_j+\sqrt{\frac{2\ln n}{n_j}}$$
where $\bar x_j$ is its average, $n_j$ its pull count and $n$ the total pulls so far. The [bonus](bonus) falls each time arm $j$ is pulled ($n_j$ grows). It grows while other arms are pulled ($n$ grows, $n_j$ does not), but only logarithmically, so every arm is retried, less and less often. Sutton and Barto write $Q_t(a)+c\sqrt{\ln t/N_t(a)}$ and pull untried arms first; $c=\sqrt2$ is UCB1. Compute the next choice yourself below.`,
'The bonus is large for rarely tried arms, shrinks with each pull of that arm, and creeps up (logarithmically) while it is ignored.',pier(),{enter:bandit({strategy:'ucb',c:Math.SQRT2},'live',14,true),extra:h=>checker(h,'ucb')}),
S('bandit','Logarithmic regret','Slides 24–25',['UCB1 regret','gap-dependent bound','gap-independent bound','O(√(KT log T))','slide 25 example'],
String.raw`For rewards in $[0,1]$, UCB1’s regret has a gap-dependent bound
$$E[R_T]\le 8\sum_{i:\mu_i<\mu^*}\frac{\ln n}{\Delta_i}+\Big(1+\frac{\pi^2}{3}\Big)\sum_{j=1}^K\Delta_j$$
and a gap-independent one, $O(\sqrt{KT\log T})$. Logarithmic in $T$ for fixed gaps, against ε-greedy’s linear growth. On the [regret board](board-regret) the live UCB1 curve stays far under the dashed bound and bends over. Small gaps make the bound loose: those arms are hard to tell apart, but confusing them costs little.`,
'UCB1’s regret grows logarithmically in T for fixed gaps, versus linearly for fixed-ε exploration.',boards(),{enter:live({strategy:'ucb',c:Math.SQRT2})}),
S('bandit','Slide 25, one agent','Slide 25',['UCB1 example','averages and bounds','two arms'],
String.raw`Slide 25 plots one UCB1 run on two arms with close means: solid lines are the arms’ averages, dashed lines their bounds, over 20 and then 100 rounds. Our rerun on two Bernoulli arms ($q_*$ = 0.5 and 0.4) is on the [board](board-reward). The bounds stay close to each other: whenever one arm’s bound is higher it gets pulled and its bound drops. The averages settle while the bounds keep falling, roughly like $\sqrt{\ln n/n_j}$.`,
'UCB1 keeps the two bounds close: pulling an arm lowers its bound, so the arms take turns until their averages separate.',boards(['board-reward']),
{enter:bandit({strategy:'ucb',c:Math.SQRT2,means:[.5,.4]},'agent',20),onTime:f=>{if(f)pullsTo(20+Math.floor(f*80))}}),
S('bandit','UCB on the testbed, and its limits',SRC.sb+' §2.7 · Fig 2.4 · Ex 2.8',['UCB c = 2','step 11 spike','nonstationary','large state spaces','function approximation'],
String.raw`On the 10-armed testbed UCB with $c=2$ beats $\epsilon=0.1$ after the first $k$ steps, during which it tries each arm once ([board](board-reward)). Our rerun shows the book’s spike at step 11: every arm has one sample and an equal bonus, so step 11 picks the best single sample, then that arm’s bonus drops and others get turns (Exercise 2.8). The book’s caveat: UCB is harder than ε-greedy to extend beyond bandits. Nonstationary problems need more complex methods, and counts are hard to define in large state spaces with function approximation.`,
'UCB usually beats ε-greedy on stationary bandits, but its count-based bonus is hard to extend to nonstationary problems and large state spaces.',boards(['board-reward']),{enter:bandit({testbed:true,sweep:false,strategy:'ucb',c:2},'fig24',0)}),
]},
{title:'Preferences instead of values',steps:[
S('bandit','Gradient bandits',SRC.sb+' §2.8 · Fig 2.5',['gradient bandit','preference H','softmax','baseline','stochastic gradient ascent','Gibbs','Boltzmann'],
String.raw`A different idea: learn a preference $H_t(a)$ per arm, with no reward units, and choose by softmax, $\pi_t(a)=e^{H_t(a)}/\sum_b e^{H_t(b)}$. Adding 1000 to every preference changes nothing. After each reward:
$$H_{t+1}(a)=H_t(a)+\alpha\,(R_t-\bar R_t)\,(\mathbb 1_{a=A_t}-\pi_t(a))$$
A reward above the baseline $\bar R_t$ (the average so far) raises the chosen arm and lowers the rest. The [pillars](Q) now show $\pi_t(a)$. In expectation the update equals the gradient of expected reward, so this is stochastic gradient ascent. Any baseline that does not depend on the action leaves that expectation unchanged but changes the variance. The [board](board-optimal) is Fig 2.5: means near +4, and without the baseline learning is much slower.`,
'Gradient bandits learn relative preferences through a softmax; the baseline does not bias the expected update but reduces its variance.',{ids:[...g.pier,'board-optimal','marks-optimal'],direction:[.05,.3,1],padding:1.05},
{enter:bandit({strategy:'gradient',alpha:.1,baseline:true},'fig25',30),onTime:f=>{if(f)pullsTo(30+Math.floor(f*80))},
 deeper:String.raw`Exercise 2.9: with two actions, $\pi(1)=1/(1+e^{-(H(1)-H(2))})$, the logistic function. The proof uses $\partial\pi(x)/\partial H(a)=\pi(x)(\mathbb 1_{a=x}-\pi(a))$; these derivatives sum to zero over $x$, which is why a baseline can be subtracted.`}),
S('bandit','Comparing fairly',SRC.sb+' §2.10 · Fig 2.6',['parameter study','inverted U','sensitivity','Thompson sampling','Gittins index','Bayesian'],
String.raw`Each method has a parameter, so compare whole ranges. Fig 2.6 summarizes each learning curve by its average reward over 1000 steps (the area under it) and sweeps the parameter by factors of two. Our rerun on the [board](board-reward): every method has an inverted U, best at an intermediate value, and works over about an order of magnitude. On this testbed UCB peaks highest (1.50), then optimistic greedy (1.48), gradient (1.43) and ε-greedy (1.35).`,
'Compare methods across their parameter ranges; all show an inverted U, and UCB did best on the 10-armed testbed.',boards(['board-reward']),{enter:bandit({testbed:true,sweep:false},'fig26',0),
 deeper:'Bayesian methods keep a posterior over each arm’s value. Thompson (posterior) sampling picks each arm with its posterior probability of being best and often matches the best methods here. Gittins indices are optimal in special cases but need a known prior. Planning exactly over posteriors (the information state) is intractable: two actions and two rewards over 1000 steps give a tree with $2^{2000}$ leaves.'}),
]},
{title:'Clues: contextual bandits',steps:[
S('ctx','A clue changes the game',SRC.sb+' §2.9 · Ex 2.10 · HW3',['associative search','contextual bandit','policy','situation','immediate reward','full reinforcement learning'],
String.raw`Suppose the bandit changes at random from step to step. Without a hint it looks like one stationary bandit. Now let a display colour tell you which bandit you face, without telling you its values. You can learn a policy, a map from situations to actions: “red, pull 1; green, pull 2.” This is associative search, now called a contextual bandit. It sits between the k-armed bandit and full reinforcement learning: like RL it learns a policy, like a bandit each action affects only the immediate reward. If actions also changed the next situation, it would be full RL. Exercise 2.10: [cases A and B](caseB). Without the clue both actions are worth [50](blind); with it, $0.5\cdot20+0.5\cdot90=55$.`,
'Contextual bandits learn a situation→action policy, but each action affects only the immediate reward, not the next situation.',{ids:[...g.clue],direction:[0,.3,1],padding:1.2},{extra:h=>checker(h,'ex210'),enter:()=>{lab.clue=true},
 onTime:f=>{if(!f)return;const c=f>=.4;if(c!==lab.clue){lab.clue=c;hooks.update()}}}),
S('ctx','LinUCB: borrowing evidence','Slides 27–32',['linear contextual bandit','LinUCB','features','ridge regression','δ','α','context vector','peach crisp'],
String.raw`Can we do better than treating each action as a one-off? Assume an action’s expected reward is a linear function of its features. The coefficients are unknown, so are the variance and distribution, and rewards are still in $[0,1]$. Desserts here have two features, fruit and preparation. Let $D$ hold the context vectors served so far and $z$ a new one. Fit $\hat\theta$ by ridge regression, pick a failure probability $\delta$, and score
$$\text{bound}=z^\top\hat\theta+\alpha\sqrt{z^\top(D^\top D+I_d)^{-1}z}$$
$$\alpha=1+\sqrt{\ln(2/\delta)/2}$$
Every [bound](dess-bonus) starts at $\alpha\sqrt2=3.15$. Peach crisp is never served, yet its bound falls because apple crisp and peach pie share its features.`,
'LinUCB shares evidence through features, so an action that has never been tried still gets a sharper estimate.',{ids:[...g.ctx],direction:[.28,.42,1],padding:1.1},
{enter:()=>{lab.round=1;lab.delta=.1},onTime:f=>{const n=Math.max(1,Math.round(250*f*f));if(f&&n!==lab.round){lab.round=n;hooks.update()}}}),
S('overview','The whole harbour','Summary',['summary','known model','unknown model','next lecture','MDP'],
String.raw`Read the map left to right. Where the model is known and deterministic, [plan](tower): forward, by regression, as a CSP, or partially ordered. Where it is unknown, [learn by pulling](Q) and balance exploring against exploiting with greedy, ε-greedy, optimism, UCB or preferences, and judge them on the [scoreboard](board-regret) by regret. Where a clue arrives, [learn a policy over contexts](dess-est). The missing piece is actions that change the next state. That is the full problem: Markov decision processes, next lecture.`,
'Known model: plan. Unknown model: balance exploration and exploitation. A clue: learn a context→action policy.',overview,{enter:()=>{bandit({},'live',24,true)();if(!lab.runs.length&&!lab.running)startRun(2000,1000)}}),
]},
]

export const steps=chapters.flatMap(c=>c.steps)
export function zoneOf(i:number){return meta.get(steps[i]?.title)?.zone??'overview'}
export const STRATEGIES:Strategy[]=['greedy','eps','optimistic','ucb','gradient']
