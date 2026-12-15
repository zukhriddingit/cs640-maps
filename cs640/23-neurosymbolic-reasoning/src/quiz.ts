import type {Question} from '../../../engine/types.ts'
import {steps} from './study.ts'
function q(i:number,source:string,prompt:string,answer:string,truth?:boolean):Question{
 const his=source.startsWith('Practice')
 return {source:(his?'Instructor · ':'Original · ')+source,prompt,answer,truth,step:steps[i-1].title,
  attribution:his?'Worked answer, not the official key':undefined}
}
export const questions=[
q(13,'Practice 5 · T/F 5','The training of reasoning models leverages the property that correct final answers guarantee the underlying reasoning is correct, allowing final-answer rewards to guarantee high quality correct proofs for further training.','A lucky result or canceling errors can hide invalid steps. An answer-only reward cannot guarantee a valid proof.',false),
q(23,'Practice 5 · T/F 6',"AlphaGeometry's language model predicts useful new geometric constructs (such as points, lines, or circles) to add to a problem diagram, guiding the symbolic engine toward a solution.",'The model proposes a promising addition. The deduction engine establishes what follows.',true),
q(10,'Practice 5 · Problem 2','What did the experiment of putting the explicit solution algorithm in the Tower of Hanoi prompt reveal about reasoning models?','Giving the recursive algorithm produced little overall improvement. Accuracy collapsed at roughly the same complexity, suggesting difficulty with consistent execution and verification even when the strategy was supplied.'),
q(14,'Practice 5 · Problem 3','What are the risks of training a reasoning model with a verifier that misses mistaken reasoning?','Faulty reasoning can earn high reward, encouraging the model to repeat mistakes or exploit blind spots. Bad proofs can be reused as training data and reinforce those errors while apparent scores rise.'),
q(2,'Slide 3','R1-Zero used a learned critique model to score every reasoning step.','It used rule-based accuracy and format rewards.',false),
q(3,'Slides 4–6','Why did DeepSeek bring back supervised fine-tuning?','R1-Zero mixed languages and often failed to use the desired formatting. R1 added good prompt and answer demonstrations to improve usability.'),
q(7,'Shojaee §3','Why compare puzzle variants after comparing MATH-500 and AIME?','Differences in prior exposure and difficulty could both explain the benchmark gaps. Puzzles vary size under fixed rules and allow executable checks of intermediate and final lists.'),
q(8,'Shojaee §4.2','At comparable inference budgets the largest puzzles preserved a clear accuracy advantage for thinkers.','Both collapsed on sufficiently hard instances. The clearest thinking advantage was in the middle.',false),
q(8,'Shojaee Fig 6','Near collapse the models often spent fewer thinking tokens despite having more available.','Effort first rose with complexity and then declined around model-specific thresholds.',true),
q(9,'Shojaee Fig 7','What is the evidence for overthinking on easy problems?','Correct intermediate solutions often appeared early. The model kept exploring, sometimes producing wrong alternatives later.'),
q(9,'Shojaee A.2','An intermediate solution counts as a correct final answer even if the submitted list fails.','The final list determines accuracy. Intermediate candidates diagnose the search.',false),
q(4,'Shojaee A.1','A legal Hanoi solution that reaches the goal in more than the minimum number of moves passes the study’s simulator.','The simulator checks moves and the goal. It does not demand optimality.',true),
q(6,'Shojaee §4.4','Why can’t compositional depth alone explain model accuracy?','Within one puzzle accuracy tends to fall as depth grows. Claude could solve a 31-move Hanoi instance while failing an 11-trip river instance.'),
q(6,'Shojaee A.1.3','If both banks are safe, passengers need no further safety check.','An actor with another agent also needs their own agent aboard the boat.',false),
q(11,'Bender · slides 11–12','Why might a stranded writer discover the impersonation only in an emergency?','A generic friendly answer may fit ordinary exchanges. A new physical situation can require grounded knowledge that the wiretap does not supply.'),
q(12,'Li · slides 13–14','A weak linear probe established that the Othello model had no board information.','A nonlinear probe recovered much more state. A probe’s limitations constrain what a failed decoding test tells us.',false),
q(15,'Shao Eq 2','A malformed critique that predicts the exact expert grade still receives full reward.','The binary format indicator multiplies the agreement score. Failure gives zero.',false),
q(16,'Shao §2.1.2','Why train a meta-verifier if expert grades already supervise the verifier?','A critic can assign the right low score for an invented reason. The meta-verifier checks whether reported defects exist and support that score.'),
q(16,'Shao A.3','A critique alleging no defects can get a perfect meta grade even when the proof is wrong.','Missed errors alone fall outside the alleged-defect check. Expression and grading must still be consistent.',true),
q(17,'Shao §2.2.2','Why reward a generator for admitting a flaw?','A writer can use external feedback yet overrate its own work. Paying for accurate, faithful self-evaluation encourages it to find and fix issues or disclose those that remain.'),
q(18,'Shao §2.3','Two critiques give zero and one gives half. Only one zero and the half are validated. What happens at k = 2?','There is a real objection, so full credit is unavailable. Only one validated critique has the lowest grade, so discard or refer the proof.'),
q(19,'Shao §3.1','The project never needed expert labels because its final rounds used automatic labels.','Experts originally graded proofs and critiques. The last two iterations automated labeling.',false),
q(20,'Shao Fig 1','The CNML category plot reports human-judged percentages of completely correct proofs.','The verifier graded samples, including partial credit. The plot reports mean scores.',false),
q(21,'Shao Fig 2','How does Best@32 differ from Pass@1 on the IMO Shortlist?','Pass@1 averages final proof scores across threads. Best@32 uses self-ratings to choose a thread, then reports the verifier’s assessment.'),
q(22,'Shao Fig 3','DeepSeekMath-V2 Heavy led Deep Think Gold on Basic and Advanced alike.','It led on Basic and trailed on Advanced.',false),
q(22,'Shao §3.3.3','What two kinds of compute did the contest search scale?','Parallel generation explored alternative strategies. Repeated verification exposed subtle errors and supplied critiques for refinement.'),
q(24,'AlphaGeometry · example','Why add D to the isosceles triangle?','A midpoint gives equal half-bases and the median gives a shared side. With the equal legs, SSS yields equal corresponding angles, and collinearity recovers the base angles.'),
q(25,'AlphaGeometry · data','The language model required human demonstrations of useful auxiliary constructions.','The system deduced relationships in generated diagrams and traced proofs backward to recover training labels.',false),
q(26,'AlphaGeometry · hybrid','If the symbolic engine exhausts its current deductions, the conjecture is false.','The rules may lack a useful object. A new construction can unlock another chain of deductions.',false),
q(27,'AlphaGeometry · evaluation','How should one qualify the comparison with gold medalists?','It concerns a timed geometry subset. Human gold medalists averaged slightly more solved problems, and typical Olympiads also include other subjects.'),
q(28,'Slide 28','The branch with the most visits after a finite MCTS run is guaranteed optimal.','Visit allocation reflects sampled outcomes. Eventual convergence requires sufficient exploration.',false),
q(29,'Crawshaw · definition','What distinguishes an agent from an LLM giving code in one reply?','The agent can call a tool and put its result into the next model input without a human relaying it. It can revise the code and run checks repeatedly.'),
q(30,'Crawshaw · GitHub','Fixing user authorization also solved the scaling problem on the first try.','Per-repository checks fixed the access distinction but were expensive. The human revised the token-storage requirement.',false),
q(31,'Crawshaw · SQL','Why did a short schema comment help?','Mixed examples left the normal pattern ambiguous. Naming the single stored JSON column and marking exceptions clarified the desired change where the agent looked.'),
q(32,'Crawshaw · Why now','Connecting tools alone explains the jump in agent usefulness.','The underlying model must reliably choose and use tools repeatedly. Crawshaw credits advances in training.',false),
q(33,'Crawshaw · Containers','What two limitations of local agent execution motivate isolated source copies?','Local tools may reach private services or credentials. A single bespoke checkout also serializes slow tasks that separate containers can run concurrently.'),
q(35,'Slide 34 · Shao §4','Accepting a Lean proof guarantees that the formal statement matches what the author intended.','The checker verifies the encoded result under its assumptions. Faithful formalization and a correct verifier are still necessary.',false)
]
