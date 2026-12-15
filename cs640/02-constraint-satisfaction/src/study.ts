import type {Step,Chapter,Question,XYZ} from '../../../engine/types.ts'
import type {State} from './model.ts'

export type Anim = 'maze' | 'gt' | 'bt' | 'gac' | 'sp' | 'walk'
export type Lesson = Step & {
  place: string[] | 'all', csp?: number, anim?: Anim, defaults?: Partial<State>, orderSeq?: number[],
  dir?: XYZ, pad?: number, widget?: 'hand' | 'edit', walkStart?: number[]
}
// preset indices
const COURIER = 0, CHAIN = 1, FIVE = 2, TRIANGLE = 3, CROSS = 4, SUDOKU = 5
const S = (place: Lesson['place'], extra: Partial<Lesson>, step: Omit<Step, 'view'>): Lesson => ({...step, view: {}, place, ...extra})

const ch1: Lesson[] = [
  S('all', {csp: FIVE}, {
    title: 'Two grounds, one problem',
    source: 'Slides 1–2 · AIFCA ch. 4 overview',
    terms: ['Overview', 'Constraint satisfaction', 'Complete vs partial assignment'],
    body: 'At the back stands a raised terrace of complete things: every cell of the [slide-3 maze](maze), every [possible world](worlds) of a scheduling problem, and a [lab](rtd) for methods that wander among them. On the floor in front are the solvers that build answers piece by piece: a [search tree](bt-0), the [constraint network](todo) at the centre with its to-do list, and [splitting and elimination](sp-0). The violet route runs once round both grounds in lecture order. The [scoreboard](score) counts how many assignments each one tried on the same problem. Change the problem in the dock and everything recomputes.',
    takeaway: 'Complete-assignment methods (generate-and-test, local search) live at the back; partial-assignment methods (backtracking, arc consistency, splitting, elimination) in front.',
    deeper: 'The chapter’s opening claim is the reason for the whole lecture: describe states by features (variables), and reason with those features and the constraints between them, rather than with an explicit list of states.'
  }),
  S(['maze'], {anim: 'maze', defaults: {w: 0}, dir: [0, 1.05, .62], pad: 1.12}, {
    title: 'Search with a sense of direction',
    source: 'Slides 3–4',
    terms: ['Uninformed search', 'BFS', 'DFS', 'Iterative deepening', 'Best-first search', 'Heuristic'],
    body: 'Breadth-first, depth-first and iterative deepening know nothing about where the [goal](maze-goal) is. Play this step: with $w = 0$ the search spreads evenly from the [start](maze-start) and expands most of the open cells before it reaches the corner. Switch the dock to $w = 1$ and it heads for the goal instead. The difference is a heuristic: a guess $h(n)$ of the cost still to go. Ordering the frontier by a score like this is best-first search.',
    takeaway: 'Uninformed search ignores the goal’s location; a heuristic $h(n)$ estimates the remaining cost and lets best-first search expand far fewer nodes.',
    deeper: 'On this grid every step costs 1, so uniform-cost search ($w=0$) expands in the same rings as BFS. Greedy best-first search orders by $h$ alone; it is fast but its path can be longer, as the $w = 5$ bar shows.'
  }),
  S(['maze'], {anim: 'maze', defaults: {w: 1}, dir: [0, 1.05, .62], pad: 1.12}, {
    title: 'Admissible: never overestimate',
    source: 'Slides 5–6 · sample midterm Q5',
    terms: ['Admissible heuristic', 'f(n) = g(n) + h(n)', 'Manhattan distance', 'Inflated heuristic'],
    body: 'A* orders the frontier by $f(n) = g(n) + h(n)$: the best path cost found so far from $s$ to $n$, plus a lower bound on the cost from $n$ to the goal. Here $h$ is the Manhattan distance, which can never exceed the true number of steps, so it is admissible. Hover any open cell for its $g$, $h$ and $f$. Now set the dock to $w = 2$: the [bars](maze-work) show fewer expansions, but the path cost rises from 83 to 87. Multiplying $h$ makes it overestimate, and the guarantee is gone.',
    takeaway: 'Admissible means $h(n)$ never overestimates the true cost to the goal (it may underestimate). Straight-line distance ÷ the top speed limit is admissible for driving time.',
    deeper: 'Sample midterm Q5: $f(p)$ = straight-line distance ÷ 65 mph with speed limits 20–65 mph. Any real route is at least the straight-line length and can be driven no faster than 65 mph, so the true time is at least $f(p)$: admissible. Dividing by 20 mph instead would overestimate.'
  }),
  S(['maze'], {anim: 'maze', defaults: {w: 1}, dir: [0, 1.05, .62], pad: 1.12}, {
    title: 'What A* knows when it pops',
    source: 'Slide 6 · hw02 problem 1',
    terms: ['A* optimality', 'Key invariant', 'Non-negative edge costs'],
    body: 'When A* pops a node $n$ off the frontier, two things hold: $g(n)$ is the best path cost from $s$ to $n$, and no unexplored path can reach the goal more cheaply than $f(n)$. So when the [goal](maze-goal) itself is popped, its cost is optimal. Both facts need edge costs that are non-negative and an admissible $h$. Compare the [expansion counts](maze-work): A* expands fewer cells than uniform cost and still returns the same 83-step path.',
    takeaway: 'A* returns an optimal path when edge costs are non-negative and $h$ never overestimates. It stops when the goal is popped, not when it is first generated.',
    deeper: 'With a merely admissible (not consistent) heuristic a node may need to be re-opened when a cheaper path to it is found; on this grid the Manhattan heuristic is also consistent, so each cell is expanded once.'
  })
]

const ch2: Lesson[] = [
  S(['worlds'], {csp: FIVE, anim: 'gt', dir: [0, .95, .8], pad: 1.1}, {
    title: 'Why reason with variables?',
    source: 'Slide 9 · AIFCA §4.1.1, ex. 4.5',
    terms: ['Features', 'Possible world', 'Total assignment', 'Exponential state space'],
    body: 'Each block in the [field](worlds) is one possible world: a value for every variable. Five delivery times with four choices each make $4^5 = 1024$ worlds, but you only need 5 variables and 4 values each to describe them. That is the trade: space linear in the number of variables instead of states. A 9×9 Sudoku has 81 variables and $9^{81}$ configurations; 30 binary variables already describe more than a billion states.',
    takeaway: 'The number of worlds is the product of the domain sizes ($d^n$). Variables describe them in space linear in $n$; explicit state search would face all $d^n$.',
    deeper: 'AIFCA: 10, 20, 30 and 100 binary variables describe $2^{10}=1024$, about a million, about a billion and $2^{100}$ states. Slide 17’s table writes the 9×9 count as $81^{81}$; with nine values per cell it is $9^{81} \\approx 2^{257}$, as slide 9 says. Either way it is hopeless to enumerate.'
  }),
  S(['net'], {csp: FIVE, defaults: {t: {maze: 1, gt: 1, bt: 1, gac: 0, sp: 1, walk: 1}}, dir: [0, .8, 1], pad: 1.18}, {
    title: 'Variables, domains, assignments',
    source: 'Slide 10 · AIFCA §4.1.1',
    terms: ['Variable', 'Domain', 'Assignment', 'Partial assignment', 'Discrete variable', 'Boolean variable', 'Continuous variable', 'Clarity principle'],
    body: 'Write $X = \\{X_1, \\dots, X_n\\}$ with $X_i \\in D_i$. Each [tower](var-0) is a variable and its tiles are its domain. An assignment picks one value per variable; it is total if every variable gets one and partial otherwise. Domains can be discrete (finite or countable), binary, Boolean ({false, true}) or continuous, like a range of real numbers.',
    takeaway: 'A total assignment gives every variable a value from its domain; a partial one covers only some. Number of total assignments = product of domain sizes.',
    deeper: 'AIFCA’s clarity principle: an omniscient agent must be able to determine each variable’s value, so “Hagrid’s height” needs a unit and a time. The book writes the domain of $X$ as $dom(X)$ where the slides write $D_i$.'
  }),
  S(['net'], {csp: FIVE, defaults: {t: {maze: 1, gt: 1, bt: 1, gac: 0, sp: 1, walk: 1}}, dir: [0, .8, 1], pad: 1.18}, {
    title: 'Constraints and their scopes',
    source: 'Slide 11 · AIFCA §4.1.2, ex. 4.6–4.7',
    terms: ['Constraint', 'Scope', 'Unary', 'Binary', 'k-ary', 'Intension', 'Extension'],
    body: 'A constraint names a set of variables, its scope, and says which combinations of their values are allowed. [B ≠ 3](con-0) is unary, [A ≠ B](con-2) binary, $A + B = C$ would be ternary. It can be given by intension (a formula such as $A < B$) or by extension (a table of the allowed tuples). A constraint is satisfied by an assignment that covers its scope and makes it true; extra variables are ignored.',
    takeaway: 'Unary, binary or $k$-ary by scope size. Intensional = formula; extensional = list of allowed tuples.',
    deeper: 'AIFCA ex. 4.7: on dates 1–4, the formula $(A \\le B) \\wedge (B<3) \\wedge (B<C) \\wedge \\neg(A=B \\wedge C \\le 3)$ has the extension {224, 114, 123, 124} (values of A, B, C). Ex. 4.6 schedules casting, drilling and bolting with $D<B$, $C \\ne D$ and $B = C + 3$.'
  }),
  S(['net'], {csp: COURIER, defaults: {t: {maze: 1, gt: 1, bt: 1, gac: 0, sp: 1, walk: 1}}, dir: [0, .6, 1], pad: 1.2}, {
    title: 'A CSP is a triple',
    source: 'Slides 12–13 · AIFCA §4.1.3',
    terms: ['CSP', '⟨X, D, C⟩', 'Solution', 'Hard constraint', 'Courier example', 'Count solutions'],
    body: 'A CSP is $\\langle X, D, C \\rangle$; a solution is a total assignment that satisfies every hard constraint. The courier problem: [X1](var-0) is the courier, [X2](var-1) the pickup time, [X3](var-2) the delivery time. Courier 1 sleeps in, the trip takes two hours, and delivery must be by 11. Of the [8 worlds](worlds) exactly one carries the violet solution mark: $X_1 = 2, X_2 = 9, X_3 = 11$.',
    takeaway: 'Solution = total assignment satisfying all hard constraints. Tasks: decide if one exists, find one, count, enumerate, find a best one.',
    deeper: 'Slide 13 prints the sleep-in rule as “if $X_1 = 1$, $X_1 \\ge 10$”; the intended rule is $X_1 = 1 \\Rightarrow X_2 \\ge 10$, used here. Read literally it would simply forbid $X_1 = 1$, and the unique solution is the same. AIFCA adds one more task: decide whether some statement holds in every solution.'
  }),
  S(['net'], {csp: CROSS, anim: 'gac', dir: [0, 2.2, 1], pad: 1.06}, {
    title: 'Modeling choices matter',
    source: 'Slides 14–15 · AIFCA ex. 4.3, 4.8, ex. 4.1',
    terms: ['Crossword', 'Sudoku', 'Representation', 'Word variables', 'Letter variables'],
    body: 'A crossword can be modelled two ways. Here each [word slot](var-0) is a variable whose domain is a word list, and each [crossing](con-0) is a binary constraint: the shared letters must match. The alternative makes each square a variable with domain a–z, and each run of squares must spell a word, giving fewer values but bigger constraints. Play this step: arc consistency alone cuts the six 18-word domains to 3, 2, 4, 3, 2 and 4 words. The dock’s Sudoku preset is the other classic model: each cell a variable, with 4-ary row, column and box constraints.',
    takeaway: 'Choice of variables decides how many constraints there are and how hard they are. Crossword: word variables + letter-equality constraints, or letter variables + “is a word” constraints.',
    deeper: 'This grid is AIFCA exercise 4.1 (fig. 4.14): six three-letter words from 18. Its numbering (1, 2, 3 down; 1, 4, 5 across) fixes a full 3×3 grid. GAC alone cuts the 18-word domains to 3, 2, 4, 3, 2, 4 words, and the two solutions are the same grid read across or down.'
  })
]

const ch3: Lesson[] = [
  S(['worlds'], {csp: FIVE, anim: 'gt', dir: [0, .95, .8], pad: 1.1}, {
    title: 'Generate and test',
    source: 'Slide 17 · AIFCA §4.2, ex. 4.10',
    terms: ['Generate and test', 'Brute force', 'O(e dⁿ)'],
    body: 'The simplest solver: generate every total assignment and test each against all constraints. Play the step and watch the [field](worlds) fill in, one world at a time, until the single violet solution appears. With five variables it tests $4^5 = 1024$ worlds; with fifteen it would be about a billion. For $n$ variables of domain size $d$ and $e$ constraints, it does $O(e\\,d^n)$ constraint tests.',
    takeaway: 'Generate-and-test assigns all variables before checking any constraint: $d^n$ worlds. Fine for 1024, hopeless for a 9×9 Sudoku.',
    deeper: 'The chapter’s point is that constraints only mention a few variables, so they can be tested before everything is assigned; that observation becomes backtracking.'
  }),
  S(['net'], {csp: COURIER, defaults: {t: {maze: 1, gt: 1, bt: 1, gac: 0, sp: 1, walk: 1}}, dir: [0, .8, 1], pad: 1.2}, {
    title: 'The constraint network',
    source: 'Slide 18 · AIFCA §4.3, ex. 4.14–4.15',
    terms: ['Constraint network', 'Bipartite graph', 'Arc', 'Variable node', 'Constraint node'],
    body: 'Draw a node for each variable and a node for each constraint, and join each constraint to the variables in its scope. This bipartite graph is the constraint network. Each line is an arc $\\langle X, c \\rangle$: [X3](pl-2) has two arcs, one to [X3 ≥ X2+2](con-1) and one to [X3 ≤ 11](con-2). A unary constraint has one arc, $X + Y = Z$ would have three.',
    takeaway: 'Constraint network: bipartite, variable nodes and constraint nodes; one arc ⟨X, c⟩ per variable in each constraint’s scope.',
    deeper: 'The slides sometimes write an arc as $\\langle X_i, X_j \\rangle$, meaning the binary constraint between them. AIFCA keeps $\\langle X, c \\rangle$ and stores the current domains in a dictionary $dom[X]$, initially the full domain.'
  }),
  S(['tree'], {csp: COURIER, anim: 'bt', defaults: {order: 0}, dir: [0, .32, 1], pad: 1.1}, {
    title: 'Backtracking: test as soon as you can',
    source: 'Slides 19, 21 · AIFCA fig. 4.1, ex. 4.11',
    terms: ['Backtracking', 'Depth-first CSP solver', 'Partial assignment', 'Pruning'],
    body: 'Assign one variable at a time. After each assignment, test every constraint whose variables are now all assigned. If one fails, that partial assignment is dead: undo it and try the next value; when no value is left, back up further. Play the step and watch the [tree](bt-0) grow in depth-first order; failed nodes get a red cross and every extension below them is skipped.',
    takeaway: 'Backtracking = depth-first search over partial assignments that fails a branch as soon as a fully assigned constraint is violated. If the first variable’s values all fail, there is no solution.',
    deeper: 'Slide 21’s solve(assignment) returns the first solution. AIFCA’s DFS_solver returns all solutions that extend the context; turning off the early checks gives back generate-and-test. All solution paths have length $n$, so other search orders gain little.'
  }),
  S(['tree'], {csp: COURIER, anim: 'bt', orderSeq: [1, 0, 2], dir: [0, .32, 1], pad: 1.1}, {
    title: 'What if X2 = 10?',
    source: 'Slide 20',
    terms: ['Late failure', 'Courier backtracking'],
    body: 'Slide 20 asks what happens after choosing $X_2 = 10$. The order here is $X_2, X_1, X_3$. With $X_2 = 10$ the travel rule needs $X_3 \\ge 12$, but the deadline needs $X_3 \\le 11$. Backtracking cannot see that until $X_3$ is assigned, so it tries both couriers and fails at the bottom each time. Hover the crossed [leaves](bt-3) to see which constraint broke.',
    takeaway: 'Backtracking only notices a conflict when the last variable of the constraint is assigned, so a doomed early choice can be explored many times.',
    deeper: 'Arc consistency would delete 10 from $D_2$ before any search, using just $X_3 \\ge X_2 + 2$ and $X_3 \\le 11$. That is the motivation for constraint propagation.'
  }),
  S(['tree'], {csp: FIVE, anim: 'bt', defaults: {order: 0}, dir: [0, .32, 1], pad: 1.08}, {
    title: 'Variable order changes the work',
    source: 'Slide 22 · AIFCA §4.2, ex. 4.12',
    terms: ['Variable ordering', 'Static ordering', 'Dynamic ordering', 'Search tree size'],
    body: 'Same five deliveries, different orders. Listed order A, B, C, D, E tries 164 partial assignments; reversed (E first) tries 56; most-constraints-first tries 72. Pick orders in the dock and read the [scoreboard](score). The solutions found never change, only the size of the tree. Good orders put variables that take part in many constraints, or have few values, early, so failures show up high in the tree.',
    takeaway: 'Variable order changes the tree size and the first solution found, not the set of solutions. Fail early: constrained variables first.',
    deeper: 'AIFCA ex. 4.12 (A<B<C on 1–4): with a good dynamic order the search generates 8 total and 16 partial assignments, against 64 for generate-and-test. A static order is fixed in advance; a dynamic order picks the next variable from the current state and is usually better, but the best one is harder to compute.'
  })
]

const ch4: Lesson[] = [
  S(['tree'], {csp: CHAIN, anim: 'bt', defaults: {order: 0}, dir: [0, .32, 1], pad: 1.1}, {
    title: 'Rediscovering the same dead end',
    source: 'Slide 24 · AIFCA ex. 4.13',
    terms: ['Repetitive pruning', 'Thrashing'],
    body: 'In the chain $A<B<C$, $A = 4$ can never work: no $B$ is bigger. Backtracking learns this only after trying $B = 1, 2, 3, 4$ under $A = 4$, and it learns similar facts again under other branches. Count the red crosses in the [tree](bt-2): many are the same conflict found again. Poor variable orders push this work down to the bottom of the tree.',
    takeaway: 'Search can rediscover the same local conflict in many branches. Deleting the bad value once, before search, avoids that.',
    deeper: 'AIFCA: “this inefficiency can be avoided by the simple expedient of deleting 4 from dom(A), once and for all. This idea is the basis for the consistency algorithms.”'
  }),
  S(['net'], {csp: CHAIN, defaults: {t: {maze: 1, gt: 1, bt: 1, gac: 0, sp: 1, walk: 1}}, dir: [0, .55, 1], pad: 1.25}, {
    title: 'Prune a value with no partner',
    source: 'Slide 25',
    terms: ['Pruning', 'Support', 'Binary constraint pruning'],
    body: 'Take a binary constraint $C_k$ on $X_i$ and $X_j$. Any solution using $X_i = v_i$ needs at least one $v_j \\in D_j$ with $X_i = v_i, X_j = v_j$ satisfying $C_k$. If no such $v_j$ exists, $v_i$ can be pruned from $D_i$: it will never appear in a solution. Hover [A = 4](var-0) and [A = 1](var-0): the yellow outline shows a supporting value of B when one exists.',
    takeaway: 'A value with no supporting value in the other variable’s domain can be deleted; it cannot be part of any solution.',
    deeper: 'A deleted value is gone for good in this subproblem, which is why the pruning is safe: every real solution brings its own supporting values, so no solution is lost.'
  }),
  S(['net'], {csp: CHAIN, defaults: {t: {maze: 1, gt: 1, bt: 1, gac: 0, sp: 1, walk: 1}}, dir: [0, .55, 1], pad: 1.25}, {
    title: 'Arc consistency, defined',
    source: 'Slide 26 · AIFCA §4.3, ex. 4.16–4.17 · hw02 problem 3a',
    terms: ['Arc consistency', 'Domain consistency', 'Consistent CSP'],
    body: 'An arc $\\langle X_i, C_k \\rangle$ is consistent if and only if for every $v_i \\in D_i$ there is a satisfying assignment to the other variables of $C_k$ using $X_i = v_i$. If it is not, $D_i$ can be pruned. A CSP is arc consistent when all its arcs are. In the chain, none of the four arcs is consistent yet: [A](var-0) has 4, [B](var-1) has 1 and 4, [C](var-2) has 1 without support.',
    takeaway: '⟨X, c⟩ is arc consistent when every value left in dom(X) can be extended, using the other variables’ current domains, to satisfy c.',
    deeper: 'For a unary constraint the same test is called domain consistency: every value must satisfy it, so $B \\ne 3$ simply removes 3. For a $k$-ary constraint the supporting values must work together in one tuple.'
  }),
  S(['net'], {csp: CHAIN, widget: 'hand', defaults: {t: {maze: 1, gt: 1, bt: 1, gac: 0, sp: 1, walk: 1}}, dir: [0, .55, 1], pad: 1.25}, {
    title: 'Your turn: revise one arc',
    source: 'Slides 26–27 · AIFCA ex. 4.18',
    terms: ['Hand trace', 'Revise', 'GAC step'],
    body: 'Before the map shows it, do the step yourself. The panel below shows the [next arc](todo) on the to-do list and the current domains. Tick the values of its variable that have no support, then check. After each check, Apply runs that step in the [network](var-1) and the next arc comes up. Try to predict which arcs get put back.',
    takeaway: 'To revise ⟨X, c⟩: for each value of X, look for one combination of the other variables’ values that satisfies c; delete the values with none.',
    deeper: 'The exam asks this kind of trace directly. The trap is the re-queue rule: only arcs of other constraints that involve the pruned variable go back, never the arc just revised.'
  }),
  S(['net'], {csp: CHAIN, anim: 'gac', dir: [0, .55, 1], pad: 1.25}, {
    title: 'GAC and its to-do list',
    source: 'Slide 27 · AIFCA fig. 4.4, ex. 4.18 · hw02 problem 3b',
    terms: ['Generalized arc consistency', 'GAC', 'To-do list', 'Re-queue arcs'],
    body: 'GAC puts every arc on the [to-do list](todo). It pops one, prunes the unsupported values of its variable, and if it pruned anything it puts back each arc $\\langle Z, c\' \\rangle$ where $c\'$ is a different constraint that involves the pruned variable. Play it: A loses 4, B loses 1, then B loses 4 and puts $\\langle A, A<B \\rangle$ back; A loses 3, C loses 1 and 2. Result: A ∈ {1, 2}, B ∈ {2, 3}, C ∈ {3, 4}.',
    takeaway: 'Inconsistent arc → remove the unsupported values of X, then re-queue the arcs of other constraints on X. An arc stays consistent until a neighbour’s domain shrinks.',
    deeper: 'Whatever order arcs are popped in, GAC ends with the same domains (switch the dock between front and back of the queue). For binary constraints with $c$ constraints and domain size $d$ it runs in $O(cd^3)$ time, linear in the number of constraints, and $O(nd)$ space.'
  }),
  S(['net'], {csp: COURIER, anim: 'gac', dir: [0, .6, 1], pad: 1.22}, {
    title: 'GAC solves the courier',
    source: 'Slide 28',
    terms: ['GAC example', 'Courier GAC'],
    body: 'Run GAC on the courier. The deadline prunes 12 from [X3](var-2). Then the travel rule prunes 10 from [X2](var-1): it would need $X_3 \\ge 12$. With $X_2$ stuck at 9, the sleep-in rule prunes courier 1 from [X1](var-0). Every domain is a single value, so GAC has solved the problem without any search.',
    takeaway: 'Propagation alone can solve a CSP: here every domain ends as a singleton, X1 = 2, X2 = 9, X3 = 11.',
    deeper: 'Compare with slide 20: the value $X_2 = 10$ that backtracking explored twice is deleted here by one revision of one arc.'
  }),
  S(['net'], {csp: FIVE, anim: 'gac', dir: [0, .7, 1], pad: 1.18}, {
    title: 'Five deliveries collapse to one',
    source: 'AIFCA ex. 4.19, fig. 4.5',
    terms: ['Delivery scheduling', 'Unique solution', 'Propagation cascade'],
    body: 'The chapter’s five-activity schedule has eleven constraints. Play GAC and watch the cascade: the unary rules remove B = 3 and C = 2; $C<D$ removes C = 4 and D = 1; $A = D$ then removes A = 1; $E<A$ removes E = 4; and so on, thirteen prunings in all, until every [tower](var-4) holds one tile: A = 4, B = 2, C = 3, D = 4, E = 1. Hover a pruned tile to see which arc removed it.',
    takeaway: 'A single pruning can trigger a cascade through the network; here GAC alone proves there is exactly one solution.',
    deeper: 'The book’s trace starts from the domain-consistent network (3 already gone from B, 2 from C) and processes arcs in an arbitrary order; ours includes the unary arcs and uses the dock’s queue rule. The final domains agree.'
  }),
  S(['net'], {csp: TRIANGLE, anim: 'gac', dir: [0, .55, 1], pad: 1.25}, {
    title: 'Three ways GAC can end',
    source: 'Slide 29 · AIFCA §4.3, ex. 4.20',
    terms: ['Empty domain', 'Singleton domains', 'Arc consistent but unsolvable', 'Path consistency'],
    body: 'When the to-do list is empty, three things can be true. A domain is empty: no solution. Every domain is a single value: a unique solution. Otherwise more work is needed. This triangle, $A = B$, $B = C$, $A \\ne C$, is the trap: every value has support on every arc, so GAC prunes nothing, yet there is no solution. The [field](worlds) has no violet block.',
    takeaway: 'Empty domain ⇒ no solution. All singletons ⇒ unique solution. Otherwise unknown: an arc-consistent network may still have no solution.',
    deeper: 'Arc consistency looks at one constraint at a time. Path consistency and other higher-order methods look at several variables together and would catch this triangle, but they usually cost more than GAC plus search. Once any domain empties, GAC empties every connected domain before stopping.'
  }),
  S(['sptree'], {csp: CHAIN, anim: 'sp', defaults: {halves: false}, dir: [0, .3, 1], pad: 1.15}, {
    title: 'Propagate, then search',
    source: 'Slide 30 · AIFCA §4.4',
    terms: ['Maintaining arc consistency', 'Incremental pruning', 'GAC + backtracking'],
    body: 'Slide 30’s complete method: run GAC; if the problem is not solved, assign a variable and run GAC again, starting only from the arcs that the assignment could affect. Each [case](sp-0) here shows the domains after GAC. On the chain, GAC leaves 12 | 23 | 34; assigning B = 2 forces A = 1, and B = 3 forces C = 4. Seven cases find all four solutions, against 44 nodes for plain backtracking on the [scoreboard](score).',
    takeaway: 'Run GAC first; if domains are not all singletons, branch and re-run GAC from the arcs touching the assigned variable after each assignment.',
    deeper: 'The slide says “backpropagation”; it means backtracking search. Re-running GAC needs only the arcs ⟨Z, c⟩ with the assigned variable in c and Z ≠ it, not every arc.'
  })
]

const ch5: Lesson[] = [
  S(['sptree'], {csp: CHAIN, anim: 'sp', defaults: {halves: true}, dir: [0, .3, 1], pad: 1.15}, {
    title: 'Domain splitting',
    source: 'Slide 31 · AIFCA §4.4, fig. 4.6, ex. 4.21',
    terms: ['Domain splitting', 'Case analysis', 'Con_Solve', 'Counting solutions', 'Disconnected components'],
    body: 'Splitting is case analysis: break one domain into disjoint parts, solve each case, and take the union of the answers. AIFCA splits into two halves; one value per branch is ordinary backtracking. After each split only the arcs into the split variable go back on the to-do list. Switch the dock between halves and single values and compare the number of [cases](sp-1).',
    takeaway: 'Split a domain into disjoint cases, run GAC on each, recurse. Halves can share pruning work across values; single values commit faster. With GAC it can find all solutions or prove there are none.',
    deeper: 'When counting solutions, if the assigned variables disconnect the network, count each component separately and multiply: 100 × 20 = 2000 without listing 2000 solutions.'
  }),
  S(['ve'], {csp: CHAIN, defaults: {ve: 0}, dir: [0, 1.5, 1], pad: 1.15}, {
    title: 'Variable elimination: join, then project',
    source: 'Slide 31 · AIFCA §4.5, ex. 4.22, fig. 4.7',
    terms: ['Variable elimination', 'Join', 'Project', 'Relation'],
    body: 'Arc consistency removes values; variable elimination removes variables. To eliminate B from $A<B$ and $B<C$, [join](ve-join) the two relations into the four rows (A, B, C) = 123, 124, 134, 234, then project B away. The [new constraint](ve-0) on A and C keeps 13, 14, 24: everything B implied about its neighbours. Solve the smaller problem, then join back to recover B.',
    takeaway: 'VE: join all constraints on X, project X out, replace them with the projection; recurse; join back to rebuild solutions.',
    deeper: 'For one solution, pick any row of each saved join on the way back; every row extends to a solution. For counts, carry how many B values support each (A, C) row: 1, 2 and 1 here.'
  }),
  S(['ve'], {csp: FIVE, defaults: {ve: 0}, dir: [0, 1.5, 1], pad: 1.1}, {
    title: 'Elimination order and treewidth',
    source: 'AIFCA §4.5, ex. 4.23 · hw02 T/F 5',
    terms: ['Elimination ordering', 'Treewidth', 'Min-factor', 'Minimum deficiency', 'Min-fill'],
    body: 'For the five deliveries, eliminating A, C, D, E creates [constraints](ve-0) on {B, D, E}, {B, D, E}, {B, E} and {B}. Eliminating B first creates one on {A, C, D, E}: four variables at once. Change the order in the dock and watch the table sizes. The largest scope created is the width of the ordering; the best possible over all orderings is the treewidth.',
    takeaway: 'VE time and space are exponential in the treewidth (and linear in the number of variables); DFS is exponential in $n$ but linear in space. Finding the best order is NP-hard.',
    deeper: 'Heuristics: min-factor eliminates the variable whose new constraint is smallest; minimum deficiency (min-fill) the one that joins the fewest pairs not already constrained together. Min-fill usually gives smaller treewidth but is costlier to compute. VE can be combined with GAC to shrink intermediate tables.'
  })
]

const ch6: Lesson[] = [
  S(['worlds'], {csp: FIVE, anim: 'walk', defaults: {walker: 'random', restart: 0, seed: 3}, dir: [0, .95, .8], pad: 1.1}, {
    title: 'Start from a complete assignment',
    source: 'Slide 31 · AIFCA §4.6, fig. 4.8 · hw02 T/F 6',
    terms: ['Local search', 'Random sampling', 'Random walk', 'Random initialization', 'Incomplete search'],
    body: 'Local search starts from a random total assignment, one [world](worlds), and changes one variable at a time. The line on the field is a random walk: each step moves to a neighbouring world, with no regard for height. Random sampling would instead jump to a brand-new random world every time. Neither systematically covers the space.',
    takeaway: 'Local search improves a total assignment step by step. It can find solutions fast but gives no guarantee of finding one, and can never prove that none exists.',
    deeper: 'Each pass of fig. 4.8’s outer loop is a try: a random initialization, then a walk until success or stop_walk(). Random sampling and random walk are complete only in the weak sense that, given unbounded time, they eventually hit a solution if one exists.'
  }),
  S(['worlds'], {csp: FIVE, anim: 'walk', defaults: {walker: 'steepest', restart: 0, seed: 3}, walkStart: [1, 1, 2, 1, 0], dir: [0, .95, .8], pad: 1.1}, {
    title: 'Greedy descent and local minima',
    source: 'AIFCA §4.6.1, ex. 4.24',
    terms: ['Iterative best improvement', 'Greedy descent', 'Hill climbing', 'Conflict', 'Local minimum', 'Global minimum'],
    body: 'Score each world by its number of violated constraints, its conflicts; a solution scores 0. Iterative best improvement moves to a best neighbour (one variable changed) each step, even if it is no better. The book starts at A=2, B=2, C=3, D=2, E=1 with 3 conflicts and one step reaches 24321, a local minimum with 1 conflict. The line on the field is this map’s own run from the same start: the same first step, then it swings between 24321 and 24121 for all 200 steps, because every neighbour has at least one conflict.',
    takeaway: 'Iterative best improvement picks a best successor even when it is equal or worse. A local minimum is not necessarily a global one, and a positive local minimum tells you nothing about solvability.',
    deeper: 'Minimizing is greedy descent; maximizing is hill climbing (greedy ascent). The book’s walk continues 24321 → 24341 → 44341 → 42341 with evaluations 3, 1, 2, 2, 0 (checked by brute force). Its second step changes D to 4 and rises to 2 conflicts, although changing C to 1 keeps 1: that is not a strictly best move, which is how it escaped. Switch the dock to any-conflict or add restarts and the same start does reach 0.'
  }),
  S(['worlds'], {csp: FIVE, anim: 'walk', defaults: {walker: 'any', restart: 25, seed: 5}, dir: [0, .95, .8], pad: 1.1}, {
    title: 'Escaping: random steps and restarts',
    source: 'AIFCA §4.6.2–4.6.3, fig. 4.9',
    terms: ['Random restart', 'Random step', 'Stochastic local search', 'Tabu search', 'Any-conflict', 'Two-stage choice'],
    body: 'Two ways out of a local minimum. A random step changes one variable at random, cheap and local. A random restart throws everything away and starts from a new random world; dashed jumps on the field mark the restarts. Restarts suit landscapes with a few deep basins separated by high ridges; random steps suit landscapes full of small jagged dips, where a few steps are enough to get out.',
    takeaway: 'Random restart = new random total assignment (global, expensive); random step = one random change (local, cheap). Mixing greedy and random steps is stochastic local search.',
    deeper: 'Tabu search forbids changing a variable changed in the last $t$ steps (the tabu tenure), which stops short cycles. Two-stage choice picks a variable in the most conflicts, then a value; any-conflict picks a random variable from a random violated constraint, cheaper per step.'
  }),
  S(['worlds'], {csp: FIVE, anim: 'walk', defaults: {walker: 'anneal', restart: 0, seed: 7, T0: 3}, dir: [0, .95, .8], pad: 1.1}, {
    title: 'Simulated annealing',
    source: 'AIFCA §4.6.3, table 4.1',
    terms: ['Simulated annealing', 'Temperature', 'Boltzmann distribution', 'Annealing schedule', 'Geometric cooling'],
    body: 'Annealing picks a random variable and a random new value. If the conflicts do not go up, it moves. If they rise by $\\Delta h$, it still moves with probability $e^{-\\Delta h / T}$. At high temperature it is nearly a random walk; as $T$ cools it becomes greedy descent. The [table](anneal) gives the book’s numbers: one worse step is accepted 90% of the time at $T = 10$, 37% at $T = 1$, 0.005% at $T = 0.1$.',
    takeaway: 'Accept worse moves with probability $e^{-(h(A\')-h(A))/T}$: hot ≈ random walk, cold ≈ greedy descent. The temperature is lowered by an annealing schedule.',
    deeper: 'Geometric cooling, e.g. start at 10 and multiply by 0.99 each step, reaches about 0.07 after 500 steps. Finding a good schedule is an art and depends on the problem. This walk starts at the dock’s temperature and multiplies by 0.97 per step.'
  }),
  S(['rtd'], {csp: FIVE, dir: [0, .9, 1], pad: 1.12}, {
    title: 'Judging randomized solvers',
    source: 'AIFCA §4.6.4–4.6.5, fig. 4.10',
    terms: ['Run-time distribution', 'Random restart success', '1 − (1 − p)ⁿ', 'Dominance', 'Algorithm portfolio'],
    body: 'Each row of the [chart](rtd) is a run-time distribution from 300 runs on the five deliveries: the share of runs solved within 1, 2, 5, … 1000 steps. Greedy alone flattens out near half; it gets stuck. Any-conflict and the mix keep climbing to 100%. A row that is above another everywhere dominates it. If one try succeeds with probability $p$, $n$ independent restarts succeed with probability $1 - (1-p)^n$.',
    takeaway: 'Compare randomized solvers by run-time distributions, not by mean or median. Restarts: $1-(1-p)^n$, e.g. $p = 0.5$, five tries ≈ 97%; $p = 0.1$, 44 tries ≈ 99%.',
    deeper: 'Means fail because unsolved runs must be dropped (rewarding a lucky one-step guesser) or counted as infinite; medians can prefer slow-but-51% over fast-but-49%. An algorithm portfolio learns which solver to run on each instance. These curves are this map’s own runs, in the setup of the book’s fig. 4.10.'
  }),
  S(['worlds'], {csp: FIVE, anim: 'walk', defaults: {walker: 'mix', restart: 0, seed: 11}, dir: [0, .95, .8], pad: 1.1}, {
    title: 'Populations: beam and genetic search',
    source: 'AIFCA §4.7, fig. 4.11, ex. 4.28',
    terms: ['Beam search', 'Stochastic beam search', 'Genetic algorithm', 'Crossover', 'Mutation', 'Fitness'],
    body: 'Beam search keeps the $k$ best worlds instead of one. Stochastic beam search samples $k$ survivors with probability proportional to $e^{-h/T}$, keeping diversity. Genetic algorithms add crossover: two parents swap the values after a random cut point. The book’s parents 22311 and 42344 each have 4 conflicts for different reasons; cutting after D gives 42341, the solution at height 0 in the [field](worlds).',
    takeaway: 'Beam: keep the best $k$. Genetic: fitness-proportional selection, crossover of two parents, rare mutation. Crossover combines good parts of two individuals; mutation is a random step.',
    deeper: 'Tournament selection picks the best of $t$ random individuals; larger $t$ is greedier. One-point crossover depends on the variable order, so the order is part of the design. Population methods are still incomplete: they cannot prove there is no solution.'
  })
]

const ch7: Lesson[] = [
  S(['net'], {csp: SUDOKU, anim: 'gac', dir: [0, 2.4, 1], pad: 1.06}, {
    title: 'NP-complete, yet often easy',
    source: 'Slide 32 · AIFCA §4.1.3 · hw02 T/F 4',
    terms: ['NP-completeness', 'Worst case', 'Integer linear programming', 'Structure'],
    body: 'Deciding whether a finite CSP has a solution is NP-complete (slide 32 reduces integer linear programming to it), and no known algorithm avoids exponential time in the worst case. But worst case is not every case. This 4×4 Sudoku has $4^{16} \\approx 4.3$ billion worlds (its four givens are unary constraints). Play GAC: the row, column and box constraints squeeze every [cell](var-1) to one value with no search at all, and the [scoreboard](score) records a single splitting case.',
    takeaway: 'Finite-domain CSP satisfiability is NP-complete: no known better-than-exponential worst-case algorithm. Many real instances still have structure that propagation and good ordering exploit.',
    deeper: 'Practical implications: expect some instances to be hard, measure on the instances you care about, and exploit structure (sparse networks give small treewidth; strong propagation prunes early).'
  }),
  S(['soft'], {csp: FIVE, dir: [0, .4, 1], pad: 1.15}, {
    title: 'Hard and soft constraints',
    source: 'Slide 33 · AIFCA §4.8, ex. 4.30–4.31',
    terms: ['Hard constraint', 'Soft constraint', 'Cost function', 'Optimization', 'Constrained optimization'],
    body: 'Every hard constraint must hold in a solution. A soft constraint is a preference: it maps each assignment of its scope to a cost, and the goal is the total assignment with the smallest sum. The book’s four [cost tables](soft-c1) score A, B, C, D; for example $c_1(A{=}1,B{=}1) + c_2(B{=}1,C{=}2) = 5 + 2 = 7$. A hard constraint can be written as a soft one with infinite cost.',
    takeaway: 'Hard: must hold. Soft: a cost to minimize (sum of costs). Biasing a solver toward preferred solutions does not make hard constraints easier.',
    deeper: 'Optimization is harder to certify than satisfaction: checking a solution needs only the constraints, but checking optimality means comparing with other assignments. Using a large finite penalty instead of infinity lets local search pass through infeasible states.'
  }),
  S(['soft'], {csp: FIVE, dir: [0, .4, 1], pad: 1.15}, {
    title: 'Branch and bound, and what to optimize',
    source: 'AIFCA §4.8.1, §4.9, fig. 4.12, ex. 4.29, 4.32',
    terms: ['Branch and bound', 'Non-negative costs', 'Dominated values', 'Exam scheduling', 'Social impact', 'Gradient descent'],
    body: 'Branch and bound searches partial assignments, adding each soft constraint’s cost once all its variables are set, and prunes a branch when cost so far plus an optimistic estimate of the rest reaches the best total found. On the [four tables](soft-c4) it finds the minimum cost 4 at A=1, B=3, C=2, D=1. Real scheduling is like this: UBC’s exam timetable (30,000 students, 1700 sections, 52 slots) needs soft constraints because zero clashes is impossible.',
    takeaway: 'Branch and bound needs an estimate that never overestimates and non-negative costs (shift each table by its minimum). The hard question is often what to optimize, and for whom.',
    deeper: 'A value is strictly dominated if, for every setting of its neighbours, another value is cheaper; pruning it cannot remove an optimum, and it can be repeated like GAC. For continuous variables, gradient descent steps $v \\leftarrow v - \\eta\\, f\'(v)$. AIFCA §4.9: students asked for days off between exams; making the costs explicit lets them be criticised.'
  }),
  S(['score'], {csp: FIVE, dir: [0, .5, 1], pad: 1.35}, {
    title: 'Which method for which job',
    source: 'Slides 30–31 · AIFCA §4.10, ex. 4.9',
    terms: ['Comparison', 'Completeness', 'Prove no solution', 'Scoreboard'],
    body: 'The [scoreboard](score) counts assignments tried on the same problem: generate-and-test 1024, backtracking 164 in listed order, GAC plus splitting 1 case, any-conflict local search a median of 15 steps. Systematic methods (backtracking, GAC with splitting, elimination) can find all solutions or prove there are none. Local search and genetic algorithms can only find solutions. Pick another problem in the dock and compare.',
    takeaway: 'Can prove “no solution”: GAC + splitting, variable elimination, backtracking. Cannot: stochastic local search, genetic algorithms. Propagation is cheap and often decisive; search finishes the job.',
    deeper: 'AIFCA’s review: reason with variables, combine arc consistency with search, use stochastic local search when solutions are likely to exist and the space is huge, and think about whose preferences a schedule encodes.'
  })
]

export const lessons: Lesson[] = [...ch1, ...ch2, ...ch3, ...ch4, ...ch5, ...ch6, ...ch7]
export const chapters: Chapter[] = [
  {title: 'Informed search', steps: ch1},
  {title: 'Variables instead of states', steps: ch2},
  {title: 'Search-based solutions', steps: ch3},
  {title: 'Constraint propagation', steps: ch4},
  {title: 'Splitting and elimination', steps: ch5},
  {title: 'Local search', steps: ch6},
  {title: 'Hardness and preferences', steps: ch7}
]

const HIS = 'Instructor’s question · official solution'
const HIS_WORKED = 'Instructor’s question · worked answer, not the official key'
const OURS = 'Worked answer, not the official key'
export const questions: Question[] = [
  {prompt: 'A heuristic function h(n) is admissible when it never underestimates the cost of a lowest-cost path from n to a goal.', truth: false, step: 'Admissible: never overestimate', source: 'Homework 2 · T/F 2', attribution: HIS,
    answer: 'False. Admissible means h(n) never overestimates the true lowest cost to a goal; underestimating is allowed.'},
  {prompt: 'Under what conditions is A* guaranteed to return an optimal solution?', step: 'What A* knows when it pops', source: 'Homework 2 · problem 1', attribution: HIS,
    answer: 'A* is guaranteed to converge if all the edge costs are non-negative and the heuristic function always underestimates the best possible path cost to the goal.'},
  {prompt: 'Consider the heuristic time estimate for the fastest driving directions f(p) = straight-line distance from p to the destination ÷ 65 mph. Is it admissible, if all relevant speed limits are between 20 and 65 mph?', step: 'Admissible: never overestimate', source: 'Sample midterm · Q5', attribution: HIS_WORKED,
    answer: 'Yes. Any route is at least as long as the straight line and can be driven no faster than 65 mph, so the true time is at least distance ÷ 65: f never overestimates.'},
  {prompt: 'Determining whether a constraint satisfaction problem with finite domains has a solution is NP-complete, and no known algorithm solves such problems in better than exponential time in the worst case.', truth: true, step: 'NP-complete, yet often easy', source: 'Homework 2 · T/F 4', attribution: HIS,
    answer: 'True (AIFCA §4.1.3). Individual instances can still be easy when they have structure to exploit.'},
  {prompt: 'Variable elimination simplifies a constraint network by removing values from variable domains, whereas arc consistency simplifies it by removing variables.', truth: false, step: 'Elimination order and treewidth', source: 'Homework 2 · T/F 5', attribution: HIS,
    answer: 'False: it is the other way round. Arc consistency removes values from domains; variable elimination removes variables, replacing their constraints by a new one on the neighbours.'},
  {prompt: 'Local search methods start from a total assignment and try to improve it, but they do not guarantee finding a solution even when one exists and cannot be used to prove that no solution exists.', truth: true, step: 'Start from a complete assignment', source: 'Homework 2 · T/F 6', attribution: HIS,
    answer: 'True (AIFCA §4.6). They do not search the space systematically, so failing to find a solution proves nothing.'},
  {prompt: 'What does it mean for an arc ⟨X, c⟩ to be arc consistent?', step: 'Arc consistency, defined', source: 'Homework 2 · problem 3a', attribution: HIS,
    answer: 'The arc ⟨X, c⟩ is arc consistent if all allowed values for X have a satisfying assignment for constraint c when combined with the remaining domains of the other variables of c. More casually, all values of X appear to work with c given the other variable domains.'},
  {prompt: 'What does the generalized arc consistency (GAC) algorithm do when it finds an arc that is not consistent?', step: 'GAC and its to-do list', source: 'Homework 2 · problem 3b', attribution: HIS,
    answer: 'It removes from the domain of X the values that are not consistent. Then it checks the other constraints referencing X and re-queues those constraints with their other variables, because those arcs may no longer be consistent.'},
  // ---- new, in the same style
  {prompt: 'Generate-and-test checks each constraint as soon as all the variables in its scope have been assigned.', truth: false, step: 'Generate and test', source: 'AIFCA §4.2', attribution: OURS,
    answer: 'False. Generate-and-test assigns all variables before testing anything. Testing a constraint as soon as its scope is assigned is what backtracking does.'},
  {prompt: 'In a constraint network, each arc joins two variables that share a constraint.', truth: false, step: 'The constraint network', source: 'Slide 18 · AIFCA §4.3', attribution: OURS,
    answer: 'False. The network is bipartite: an arc ⟨X, c⟩ joins a variable node to a constraint node whose scope contains it. (Slides sometimes abbreviate a binary arc as ⟨Xi, Xj⟩.)'},
  {prompt: 'In the courier problem, what happens in backtracking search if X2 = 10 is chosen, and how does arc consistency avoid it?', step: 'What if X2 = 10?', source: 'Slide 20', attribution: OURS,
    answer: 'X3 would need to be at least 12 (two-hour trip) but at most 11 (deadline), so every extension fails, yet backtracking finds out only when X3 is assigned, once per courier. Arc consistency on ⟨X2, X3 ≥ X2+2⟩ deletes 10 from X2’s domain before any search.'},
  {prompt: 'The variable order used by backtracking search changes the set of solutions it finds.', truth: false, step: 'Variable order changes the work', source: 'Slide 22 · AIFCA ex. 4.12', attribution: OURS,
    answer: 'False. The order changes the size of the search tree and which solution is found first, not the set of solutions.'},
  {prompt: 'Once GAC has made an arc consistent, that arc can never become inconsistent again.', truth: false, step: 'GAC and its to-do list', source: 'Slide 27 · AIFCA §4.3', attribution: OURS,
    answer: 'False. An arc stays consistent only while the domains of the other variables in its constraint are not pruned. When one is, GAC puts the arc back on the to-do list.'},
  {prompt: 'Changing the order in which GAC processes the arcs on its to-do list can change the final domains it returns.', truth: false, step: 'GAC and its to-do list', source: 'AIFCA §4.3', attribution: OURS,
    answer: 'False. The order can change the amount of work, but GAC always ends with the same arc-consistent domains.'},
  {prompt: 'Hand trace: chain A<B<C, domains A = {1,2,3}, B = {2,3,4}, C = {1,2,3,4}. GAC pops ⟨B, B<C⟩. What is pruned, and what goes back on the to-do list?', step: 'Your turn: revise one arc', source: 'AIFCA ex. 4.18', attribution: OURS,
    answer: 'B = 4 is pruned, since no value of C is larger than 4. Because B shrank, ⟨A, A<B⟩, the arc of the other constraint on B, is put back on the to-do list. ⟨C, B<C⟩ is not added by this rule (it is the same constraint) but is still waiting from the start.'},
  {prompt: 'If GAC terminates with every domain non-empty, the CSP has a solution.', truth: false, step: 'Three ways GAC can end', source: 'Slide 29 · AIFCA ex. 4.20', attribution: OURS,
    answer: 'False. Only the extremes are decisive. A = B, B = C, A ≠ C on {1,…,4} is arc consistent with full domains but has no solution.'},
  {prompt: 'What are the three possible outcomes when GAC terminates, and what does each tell you?', step: 'Three ways GAC can end', source: 'Slide 29', attribution: OURS,
    answer: 'An empty domain: no solution. All domains singletons: a unique solution. Otherwise (non-empty, some with several values): undecided; search such as domain splitting or backtracking is still needed.'},
  {prompt: 'Domain splitting combined with arc consistency can find all solutions of a finite CSP or show that it has none.', truth: true, step: 'Domain splitting', source: 'AIFCA §4.4', attribution: OURS,
    answer: 'True. The cases are disjoint and cover the domain, so taking the union of the cases’ answers is exhaustive.'},
  {prompt: 'How is domain splitting combined with arc consistency, and which arcs go back on the to-do list after a split?', step: 'Domain splitting', source: 'AIFCA §4.4, fig. 4.6', attribution: OURS,
    answer: 'Run GAC; if some domain is empty fail, if all are singletons return the solution; otherwise split one domain into disjoint parts and recursively solve each case. After splitting X only the arcs ⟨Z, c⟩ with X in c and Z ≠ X need re-checking.'},
  {prompt: 'Variable elimination takes time exponential in the treewidth of the elimination ordering, and its space is also exponential in the treewidth.', truth: true, step: 'Elimination order and treewidth', source: 'AIFCA §4.5', attribution: OURS,
    answer: 'True, and linear in the number of variables. Depth-first search instead takes time exponential in the number of variables with linear space.'},
  {prompt: 'Why does reasoning with variables usually beat reasoning with explicit states?', step: 'Why reason with variables?', source: 'Slide 9 · AIFCA §4.1', attribution: OURS,
    answer: 'The number of states is the product of the domain sizes, exponential in the number of variables, while the variables and constraints take space linear in it. Constraints mention only a few variables, so they can be checked and propagated on partial assignments without listing states.'},
  {prompt: 'Give two ways to represent a crossword puzzle as a CSP and the constraints in each.', step: 'Modeling choices matter', source: 'Slide 15 · AIFCA ex. 4.3, 4.8', attribution: OURS,
    answer: 'Word slots as variables with word lists as domains; constraints that crossing words share the same letter. Or squares as variables with letters as domains; constraints that each run of squares spells a legal word.'},
  {prompt: 'Iterative best improvement always moves to a successor that is better than the current assignment.', truth: false, step: 'Greedy descent and local minima', source: 'AIFCA §4.6.1', attribution: OURS,
    answer: 'False. It moves to a best successor even if that is equal or worse, which is why it can wander among local minima and is not complete.'},
  {prompt: 'Random restarts are the better escape on a landscape full of small jagged local minima, where a few random steps would not help.', truth: false, step: 'Escaping: random steps and restarts', source: 'AIFCA §4.6.2, fig. 4.9', attribution: OURS,
    answer: 'False. On jagged landscapes a few random steps escape a dip; restarts tend to land on another jagged peak. Restarts suit a few deep basins separated by high barriers.'},
  {prompt: 'At a high temperature, simulated annealing behaves almost like greedy descent.', truth: false, step: 'Simulated annealing', source: 'AIFCA §4.6.3, table 4.1', attribution: OURS,
    answer: 'False. At high T, e^(−Δh/T) is close to 1, so worse moves are almost always accepted: it behaves like a random walk. It approaches greedy descent as T goes to zero.'},
  {prompt: 'A randomized algorithm that succeeds independently with probability 0.5 per try finds a solution about 97% of the time if it is restarted up to five times.', truth: true, step: 'Judging randomized solvers', source: 'AIFCA §4.6.5', attribution: OURS,
    answer: 'True: 1 − (1 − 0.5)^5 = 0.96875.'},
  {prompt: 'Why are mean and median run times poor ways to compare randomized local-search algorithms, and what is used instead?', step: 'Judging randomized solvers', source: 'AIFCA §4.6.4', attribution: OURS,
    answer: 'Unsuccessful runs have no run time: dropping them rewards algorithms that rarely succeed, counting them as infinite or as the cutoff distorts the mean, and the median arbitrarily favours 51% success over 49%. Use run-time distributions: the share of runs solved within each time or step budget.'},
  {prompt: 'In a genetic algorithm, crossover creates an offspring by randomly changing a few values of a single individual.', truth: false, step: 'Populations: beam and genetic search', source: 'AIFCA §4.7', attribution: OURS,
    answer: 'False. That is mutation. Crossover combines two parents, e.g. taking the values up to a random cut point from one and the rest from the other.'},
  {prompt: 'A soft constraint maps assignments of its scope to costs, and a hard constraint can be modelled as a soft constraint with infinite cost for violating assignments.', truth: true, step: 'Hard and soft constraints', source: 'Slide 33 · AIFCA §4.8', attribution: OURS,
    answer: 'True. The objective is usually the sum of the soft costs; any finite total means no hard constraint is violated.'},
  {prompt: 'Why is it harder to know that an assignment is optimal than that it satisfies all constraints?', step: 'Branch and bound, and what to optimize', source: 'AIFCA §4.8', attribution: OURS,
    answer: 'Satisfaction can be checked from the assignment and the constraints alone. Optimality depends on every other assignment, so it needs comparison with them or a bound proving none is better (as branch and bound provides).'},
  {prompt: 'Which methods can show that a CSP has no solution: arc consistency with domain splitting, variable elimination, stochastic local search, genetic algorithms?', step: 'Which method for which job', source: 'AIFCA ex. 4.9', attribution: OURS,
    answer: 'Arc consistency with domain splitting and variable elimination (both systematic) can. Stochastic local search and genetic algorithms cannot: not finding a solution proves nothing.'}
]
