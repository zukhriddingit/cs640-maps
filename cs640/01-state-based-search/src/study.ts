import type {Chapter,Step,Question} from '../../../engine/types.ts'
import type {State} from './model.ts'

export type Place='all'|'floor'|'robot'|'lab'|'heur'|'road'|'race'|'labrace'|'labheur'
export type Lesson=Step&{place:Place,defaults:Partial<State>,anim?:number,buttons?:[string,Partial<State>][]}
export const lessons:Lesson[]=[]
export const chapters:Chapter[]=[]
function chapter(title:string){chapters.push({title,steps:[]})}
type Opt={anim?:number,buttons?:[string,Partial<State>][],deeper?:string,seconds?:number}
function stop(title:string,place:Place,defaults:Partial<State>,source:string,terms:string,body:string,takeaway:string,o:Opt={}){
  const step:Lesson={title,place,defaults,source,terms:terms.split(' | '),body,takeaway,deeper:o.deeper,view:{},seconds:o.seconds??40,anim:o.anim,buttons:o.buttons}
  lessons.push(step);chapters.at(-1)!.steps.push(step)
}
// Delivery graph indices: A0 B1 C2 D3 E4 F5 G6 H7 J8. Harbour island k has index k-1.
const D={preset:'delivery' as const,start:0,goal:6}
const L={preset:'loops' as const,start:0,goal:6}
const H={preset:'harbour' as const,start:7,goal:13,prune:'mpp' as const}

chapter('Robot path planning')
stop('One table, the whole lecture','all',{...H,algo:'astar'},'Slides 1–2 · AIFCA ch. 3','State space | search | frontier | overview',
'Four places, left to right in lecture order. Winston’s [robot](field) turns a picture into a graph. In the lab every algorithm runs live on a [graph](s0) you can edit: each path it considers stands above the state where it ends, and the [frontier](rack) waits at the front edge. Then a bench that tests [heuristics](hpair), and the [race](race) where all of them compete on the same graph.',
'Search finds a path in a graph. A strategy is only a rule for which waiting path to extend next.',
{deeper:'Drag to orbit, scroll to zoom, click anything to read its number and where it came from. The numbered chips fly to each place. Every number on the table comes from a real run of the algorithm in your browser, and the same code was checked against the textbook’s worked frontiers (Examples 3.9–3.17).'})
stop('Steer one corner','robot',{stage:1},'Slides 3–8 · Winston ch. 5, Figs 5.6–5.8','Configuration space | state | valid states | obstacle growing',
'What is a state for a triangle that slides without turning? Just where one corner is. So describe it by its lower-left corner. Now trace the triangle around the pentagon: its corner draws a bigger outline. Inside that red outline the triangle would overlap the rock. Everything outside is a valid state.',
'A state holds exactly what you need to predict the effect of an action and test the goal. Collisions turn into forbidden regions of the state space.',
{deeper:'The grown region is the Minkowski sum of the obstacle with the reflected robot: every obstacle corner minus every robot corner, then the convex hull. We computed it for both rocks in sim/build.py and checked that the triangle never touches either rock along the route.'})
stop('Only the corners matter','robot',{stage:2},'Slides 9–12 · Winston Fig 5.9','Visibility graph | transitions | discretization',
'Infinitely many valid positions is not a graph yet. But a shortest route only bends where it wraps a corner. Keep the start, the goal and the grown corners. Join two of them when the straight move between them stays clear. That leaves 20 [points](rv0) and 56 clear moves.',
'Modelling picks the states and the transitions. Here the continuous plane becomes a finite visibility graph, and only then does search begin.')
stop('A straight line guides A*','robot',{stage:3},'Slides 13–14 · Winston Fig 5.10','Heuristic | straight-line distance | A*',
'Which corner looks most promising? Straight-line distance to the [goal](rv1) ignores the rocks, so it can only be too low, never too high. A* expands 3 corners and returns a route of 112.6 units. The straight line would be 112.4, but it runs through rock.',
'Straight-line distance is a safe guess for distance: removing obstacles can only make the trip shorter.')
stop('Let it rotate','robot',{stage:4,theta:3},'Slides 15–17 · Zhao et al. 2020','Rotation | degrees of freedom | state dimension | configuration space',
'Now let the triangle turn. One corner no longer says where the rest of it is, so the state becomes $(x,y,\\theta)$. Each angle grows the rocks differently: here are twelve slices stacked by angle. A two-arm medical robot needs one coordinate per joint.',
'Each extra degree of freedom adds a state variable. The state space grows exponentially with the number of variables.',
{anim:11,deeper:'Scrub the angle in the dock. The red slice is the forbidden region at that angle; a path in this 3D space must avoid the whole twisted column, not just one slice.'})

chapter('Search as a universal algorithm')
stop('States, arcs, costs','floor',{...D,algo:'bfs',t:0},'Slide 19 · AIFCA §§3.2–3.3, Ex 3.6, Fig 3.3','State space | directed graph | arc cost | path | solution | optimal solution | state-space problem',
'The textbook’s delivery robot: nine locations, one-way doors, travel times on the arcs. [A](s0) is the start, [G](s6) the goal. Three paths reach G: A B F D H G and A C J G cost 14, A D H G costs 11. That one is optimal.\n\nA state-space problem needs states, a start, actions with their results, a goal test and a quality criterion.',
'Nodes are states, arcs are actions, a solution is a path from the start to a goal, an optimal one has the lowest total arc cost.',
{deeper:'Poole & Mackworth assume full observability, deterministic actions and a goal you can recognize. Their coin game shows how much a state can hold: (x, y, fuel, c1, c2, c3, c4), and the goal (1,1,?,t,t,t,t) lets any fuel count. The parcel robot needs its position, what it carries and where the other parcels are; floor colour is left out because it never matters. A satisficing solution is one that is good enough, for example within 10% of optimal. A DAG has no cycles; this graph is one. The forward branching factor of A is 3, its backward branching factor 0.'})
stop('A path is a plan','lab',{...D,algo:'astar',t:-1},'Slides 20–23 · AIFCA §3.1','Path finding | planning | solving | rule-based systems',
'Search only reports the states it reached. But reaching [G](s6) means a path exists, and the arcs along it, read in order, are the plan. Change the meaning of a node and search solves other things: a node can be a partial solution, or the set of facts proved so far, with an arc for each new fact.',
'Finding a goal node gives a path; the actions on its arcs are the plan to reach the goal.',
{deeper:'Is search a good fit for rule-based reasoning? Adding facts in different orders reaches the same set by many paths, so the graph is full of joins: exactly the case multiple-path pruning (§3.7.2) handles.'})
stop('Nobody writes the graph down','lab',{...H,algo:'bfs'},'Slides 24–26 · AIFCA §3.3','Implicit graph | successor function | branching factor | memory',
'Search needs only a start, a goal test and a way to list a node’s neighbours. The 28-island harbour is small, but with branching factor $b$ there are $b^n$ paths $n$ arcs out. Watch the canopy of waiting paths spread from [island 8](s7) as it searches.',
'An explicit graph is easy; real problems give an implicit one (a successor function), and the full graph may be too big to store.',
{anim:0,deeper:'Forward branching factor counts out-arcs, backward branching factor in-arcs. The complexities in this chapter assume the branching factor is bounded.'})

chapter('The generic search')
stop('The frontier holds paths','lab',{...D,algo:'bfs',t:3},'AIFCA §3.4 · Fig 3.5','Generic search | frontier | expand | goal test | ⊥',
'Here is the whole algorithm. Keep a [frontier](rack) of paths, starting with just ⟨A⟩. Select one and remove it. If it ends at a goal, return it. Otherwise add every one-arc extension. If the frontier empties, return ⊥: no solution.\n\nThe goal test waits until a path is selected, so an expensive last arc cannot win early.',
'Every strategy in this chapter is the same loop. Only the choice of which path to select on line 13 changes.',
{anim:4,deeper:'Testing at selection matters for two reasons: a costly arc into the goal should not be accepted while a cheaper solution may exist, and the goal test itself can be expensive. The return can be treated as temporary; retrying continues the loop to find the next solution.\n\nThe book’s word select marks don’t-care nondeterminism (any choice is correct, efficiency differs; fairness avoids starvation). Choose marks don’t-know nondeterminism: an oracle would pick right. NP problems are those an oracle could solve in polynomial time, equivalently those with solutions checkable in polynomial time.'})

chapter('Uninformed search')
stop('Breadth-first: a queue','lab',{...D,algo:'bfs'},'Slide 28 · AIFCA §3.5.1 · Ex 3.9','Breadth-first search | FIFO queue | fewest arcs | exponential space',
'Oldest path out first. The frontier fills layer by layer: one arc, then two, then three. The dashed horizon is the layer being emptied. A C J G is returned with 3 arcs, 9 paths expanded, but it costs 14: breadth-first never looked at the costs.',
'BFS uses a FIFO queue, is complete with finite branching, finds a path with the fewest arcs, and needs time and space exponential in that number.',
{anim:0,deeper:'If the next path has $n$ arcs, the frontier holds at least $b^{n-1}$ paths, all with $n$ or $n+1$ arcs. Use BFS when space is not a problem and the fewest arcs is what you want; avoid it when all solutions are long or heuristic knowledge exists.'})
stop('Depth-first: a stack','lab',{...D,algo:'dfs'},'Slide 28 · AIFCA §3.5.2 · Ex 3.11 · HW2','Depth-first search | LIFO stack | backtracking | linear space',
'Newest path out first. It dives A, B, E, finds a dead end, backs up, dives B, F, D, H, G. Only 6 expansions, but A C and A D are still waiting and the answer costs 14. Look at the [stack](rack): it holds the current path plus the untried siblings along it.',
'DFS uses a LIFO stack and needs space linear in the length of the current path, at most $k(b-1)$ waiting paths at depth $k$. It is not guaranteed to find the cheapest or the shortest path.',
{anim:0,deeper:'Children are pushed in reverse so the first (alphabetical) one is on top. If the first branch holds a solution, time is linear in its length; on a finite tree with depth $k$ the worst case is $O(b^k)$. DFS suits restricted space, many solutions, or a neighbour order that is tuned to find solutions first. It is poor when solutions are shallow, the graph has cycles, or many paths reach the same node (an $n\\times n$ right/down grid has exponentially many paths but only $n^2$ nodes).'})
stop('When depth-first never comes back','lab',{...L,algo:'dfs',t:14},'AIFCA §3.5.2 · Ex 3.12','Cycles | infinite paths | neighbour order | completeness',
'Add one return ferry, from F back to B. Depth-first now goes A B F B E, then B F B F… forever. A D was the right idea all along and it never gets a turn. Step it and watch the tree climb above the same two states.',
'On a graph with cycles or infinitely many nodes, plain DFS may never halt even when a solution exists.',
{anim:40,deeper:'The run here is stopped at 2000 selections; the stack then holds 670 paths. The frontiers match Example 3.12 step for step.'})
stop('Iterative deepening','lab',{...D,algo:'id'},'Slide 28 · AIFCA §3.5.3 · Fig 3.11','Iterative deepening | depth bound | hit_depth_bound | recomputation',
'Can we get breadth-first’s answer with depth-first’s memory? Run depth-first with a depth bound of 0, then 1, then 2, throwing everything away each time. Each restart regrows the tree one level taller. It returns A C J G after 20 expansions, the same answer as breadth-first, with a stack that never held more than 4 paths.',
'Iterative deepening finds a path with the fewest arcs in linear space, at the price of regenerating the shallow levels each round.',
{anim:0,deeper:'It must tell a failure caused by the bound (retry deeper) from natural failure (no solution at any depth): that is the hit_depth_bound flag. With constant branching $b$, nodes at depth $k-i$ are regenerated $i+1$ times, a total below $b^k\\left(\\frac{b}{b-1}\\right)^2$. The overhead over one breadth-first pass is a factor of about $b/(b-1)$: 2 for $b=2$, 1.5 for $b=3$. No uninformed strategy is asymptotically better than $O(b^k)$.'})
stop('Lowest-cost-first: a priority queue','lab',{...D,algo:'lcfs'},'AIFCA §3.5.4 · Ex 3.13','Lowest-cost-first | uniform-cost | priority queue | bounded arc costs | Zeno',
'Cheapest path out first. Now the height of a path is its cost, and the horizon rises through cost levels like a tide: 0, 2, 3, 4… The first goal it selects, A D H G at 11, is optimal, because any cheaper solution would have come out earlier.',
'Lowest-cost-first is optimal and complete when the branching factor is finite and every arc costs at least some ε > 0.',
{anim:0,deeper:'Why the lower bound on costs? Arcs costing ½, ¼, ⅛… form an infinite path that never reaches cost 1, so a goal at cost 1 is never selected: Zeno’s paradox. With arc costs ≥ ε and optimal cost c, paths have at most $k=c/\\epsilon$ arcs and time and space are $O(kb^k)$. It expands every path cheaper than the solution and some of equal cost. Ties between the two 11s decide whether A D H G comes out next or one step later.'})

chapter('Pruning the search')
stop('Cycle pruning','lab',{...L,algo:'dfs',prune:'cycle'},'AIFCA §3.7.1','Cycle pruning | loop pruning',
'Same return ferry, one rule added: never extend a path to a node already on it. B F B is never created, depth-first halts after 6 expansions with A B F D H G.',
'Cycle pruning guarantees termination on finite graphs and cannot lose a lowest-cost path. For depth-first it costs only a constant per step.',
{deeper:'Depth-first can keep the nodes of its current path in a set, so the check is constant time. Strategies that store many paths must walk back up the path, linear in its length.'})
stop('Multiple-path pruning','lab',{...H,algo:'bfs',prune:'mpp'},'AIFCA §3.7.2 · Fig 3.16','Multiple-path pruning | explored set | closed list',
'On the harbour every ferry runs both ways. With no pruning breadth-first is still going after 2000 selections; cycle pruning needs 427; keeping an explored set needs 23. Once a node is expanded, every later path to it is thrown away when selected.',
'Multiple-path pruning keeps a closed list of expanded nodes. It subsumes cycle pruning and suits breadth-first methods, but it makes depth-first use exponential space.',
{buttons:[['No pruning',{prune:'none',t:-1}],['Cycle pruning',{prune:'cycle',t:-1}],['Multiple-path',{prune:'mpp',t:-1}]],
deeper:'To stay optimal you must make sure the first path found to any node is a lowest-cost one, or remove paths that used a worse route to a node, or splice the better prefix in. Lowest-cost-first satisfies the first condition. A* does too, but only with a consistent heuristic (step 24). Depth-first branch and bound uses cycle pruning for the same space reason. A bounded explored set keeping only recent nodes is a compromise.'})

chapter('Heuristics')
stop('What a heuristic knows','heur',{...D,algo:'astar'},'Slide 29 · AIFCA §3.6 · Ex 3.14','Heuristic function | h(n) | estimate of cost to goal | heuristic knowledge',
'A heuristic $h(n)$ guesses the cost of the cheapest path from $n$ to a goal, using only cheap information. Compare each teal [estimate](hpair) with the true cost beside it. H is exact (3). B looks close but the only route is long (5 against 12). E looks closest of all, 3, yet has no path to G at all.',
'A heuristic estimates remaining cost from information that is readily available. Better estimates usually cost more to compute.')
stop('Greedy best-first','lab',{...L,algo:'greedy',t:20},'Slide 29 · AIFCA §3.6 · Ex 3.15','Greedy best-first | heuristic depth-first | incomplete | not optimal',
'Always pick the path whose end looks closest to the goal. With the return ferry, B, E and F all look close, so greedy circles B E F B E F and never halts. On the harbour it does halt, but returns cost 51 when 42 was possible.',
'Greedy best-first ignores the cost paid so far. It is neither complete nor optimal; heuristic depth-first, which only orders siblings by h, has the same problems.',
{anim:40,buttons:[['Loops',{preset:'loops',start:0,goal:6,algo:'greedy',prune:'none',t:20}],['Harbour',{preset:'harbour',start:7,goal:13,algo:'greedy',prune:'mpp',t:-1}],['Heuristic DFS',{algo:'hdfs',t:-1}]],
deeper:'Even with cycle detection, a graph with infinitely many distinct nodes all having h below 6 would trap both greedy and heuristic depth-first search.'})
stop('Admissible: never too high','heur',{...D,algo:'astar',hscale:2},'Slide 30 · AIFCA §3.6 · HW2 T/F 2','Admissible heuristic | underestimate | optimistic',
'A heuristic is admissible if it never overestimates: $h(n)\\le$ the true lowest cost from $n$ to a goal, for every $n$. Here the book’s h has been doubled. Every red [bar](hpair) now stands above its true cost. Set the scale back to × 1 in the dock and the red disappears.',
'Admissible = never overestimates (always ≤ the true cost). “Never underestimates” is the trap: that is the opposite.',
{buttons:[['h × 1',{hscale:1}],['h × 2',{hscale:2}],['h × 0',{hscale:0}]],
deeper:'An admissible h is zero at every goal. h = 0 is admissible but tells you nothing; A* with it is lowest-cost-first.'})
stop('Relax the problem','road',{speed:65},'AIFCA §3.6.3 · Ex 3.20 · sample midterm Q5','Relaxed problem | straight-line distance | time heuristic | pattern database',
'The fastest drive, with limits between 20 and 65 mph. Guess the time as straight-line miles ÷ 65. Can that ever be too much? Roads are never shorter than the straight line, and you never drive faster than 65, so no. Now divide by 45 in the dock and watch the [bars](rpair) go red.',
'Solve a simpler problem with constraints removed: its optimal cost can never exceed the real one, so it is admissible. For time, divide distance by the maximum speed.',
{deeper:'On this map the estimate overestimates as soon as you divide by less than 59.1 mph, because a 65 mph road runs nearly straight to the destination. For several parcels the book takes the maximum single delivery (a maximum, since all must be done); with a one-parcel robot it sums the carrying distances plus the distance to the nearest parcel. Caching the exact costs of a simplified problem gives a pattern database.'})

chapter('A* search')
stop('f = g + h','lab',{...D,algo:'astar'},'Slide 31 · AIFCA §3.6.1 · Ex 3.16','A* | f(n)=g(n)+h(n) | priority queue by f',
'A* adds what a path has cost so far to what remains, guessed: $f(n)=g(n)+h(n)$. Watch the cards: A B is 2 + 5 = 7. E looks cheap (7) but is a dead end. Then a tie at 10: smaller h wins, F. Then D, H, and A D H G comes out at 11. C at 12 is never expanded: anything behind it would cost at least 12.',
'A* selects the path with the lowest $f=g+h$, where $g$ is the cost so far and $h$ an estimate of the rest.',
{anim:0,deeper:'The book writes $f(p)=cost(p)+h(p)$ for a path $p$; the slides write $g(n)$ for the best discovered cost from the start $s$ to $n$. Same quantity for the path that ends at $n$. With $h=0$ A* is lowest-cost-first (Dijkstra’s algorithm when it also prunes multiple paths); with the cost term dropped it is greedy best-first. A* is due to Hart, Nilsson and Raphael (1968). Example 3.17: pick Delivery + return ferry and A* still returns A D H G at 11, because the cost of going round the B F loop keeps growing.'})
stop('Why the first goal is optimal','lab',{...D,algo:'astar',t:-1},'Slide 31 · AIFCA Prop 3.1 · HW2 Problem 1','Admissibility of A* | optimality | invariants | bounded branching | arc costs ≥ ε',
'Suppose some optimal path exists. Some prefix of it is always waiting on the frontier with $f\\le$ the optimal cost, because h never overestimates. A worse solution has $f$ equal to its own, higher, cost. So it can never be selected before the optimal one.',
'A* returns an optimal solution if the branching factor is finite, arc costs are bounded above zero, and h is admissible.',
{deeper:'The slide’s invariants when n is popped: g(n) is the best path cost from s to n, and no path to the goal through n costs less than f(n). The first holds for every node only with a consistent heuristic (step 24); Proposition 3.1 guarantees it for the goal. A* may still change its mind about which partial path is best along the way.'})
stop('A better h, less work','labrace',{...H,algo:'astar',prune:'mpp'},'Slide 32 · AIFCA §3.6.1 · Ex 3.6','Informedness | f < C | ties | inadmissible speed-up',
'A* must expand every path with $f$ below the optimal cost $C$ and some with $f=C$. Raise h and fewer paths qualify. On the harbour: h × 0 expands 27, h × ½ 24, h × 1 16. Double it and A* expands 9, but returns 51 instead of 42.',
'The closer an admissible h is to the true cost, the fewer paths A* expands. An inadmissible h can be faster but may return a worse path.',
{buttons:[['h × 0',{hscale:0,t:-1}],['h × ½',{hscale:.5,t:-1}],['h × 1',{hscale:1,t:-1}],['h × 2',{hscale:2,t:-1}]],
deeper:'Ties at $f=C$ can make A*’s time and space vary a lot. Try the tie rules in the dock: newest first, oldest first, or smaller h. The slide’s grid animation is this same effect on a larger map.'})
stop('Consistency and the closed list','lab',{preset:'trap',start:0,goal:4,algo:'astar',prune:'mpp'},'AIFCA §3.7.2 · Prop 3.2 · Fig 3.17','Consistent heuristic | monotone restriction | triangle inequality | multiple-path pruning',
'Our own five-node trap. h(A) = 4 is admissible but [A](s1) → [C](s3) breaks the triangle: 4 > 1 + 0. A* reaches C the expensive way first, closes it, then throws the cheap path to C away. It returns S B C G at 7. Switch pruning off: S A C G at 5.',
'Consistency: $h(n)\\le cost(n,n\')+h(n\')$ for every arc. With it, the first path A* selects to any node is a cheapest one, so multiple-path pruning is safe. Admissible alone is not enough for that.',
{buttons:[['Multiple-path pruning',{prune:'mpp',t:-1}],['No pruning',{prune:'none',t:-1}]],
deeper:'Checking each arc (the monotone restriction) guarantees consistency for all pairs. Straight-line distance satisfies the triangle inequality, so it is consistent; so are most heuristics from relaxed problems. With it, f never decreases along a path. The book’s A* includes multiple-path pruning unless it says otherwise.'})
stop('Depth-first branch and bound','lab',{...H,algo:'bnb'},'AIFCA §3.6.2 · Fig 3.14 · Ex 3.18','Branch and bound | bound | prune f ≥ bound | linear space',
'Depth-first, but remember the best solution so far. Any path with cost + h at or above that bound is pruned. Each new solution is cheaper and tightens the bound, so the last one found is optimal: 42 here, in a stack never deeper than 14 paths.',
'Depth-first branch and bound finds an optimal path in linear space, given an admissible h and an initial bound above the optimal cost.',
{anim:0,deeper:'Started at a bound just above the optimum, it expands no more than A*. Started at infinity it can dive down an infinite path first. If it returns ⊥ with a finite initial bound, no solution costs less than that bound; combining it with iterative deepening of the bound fixes that.'})

chapter('The race')
stop('Nine strategies, one harbour','race',{...H,algo:'astar',prune:'mpp'},'AIFCA §3.7.3 · Fig 3.18','Completeness | optimality | time | space | comparison',
'Each row of the [race](race) is one strategy run to completion on the lab’s current graph. Darker cells: states expanded more often. Bars: [paths expanded and the largest frontier](rbars). Only lowest-cost-first, A* and branch and bound guarantee the cheapest path; breadth-first and iterative deepening guarantee the fewest arcs.',
'Complete means guaranteed to find a solution if one exists. DFS and greedy are not; BFS, ID, LCFS, A* and DF B&B are (finite branching, costs ≥ ε). All complete ones take exponential time in the worst case.',
{deeper:'Space (worst case): BFS, greedy, LCFS and A* store $O(b^d)$ paths; DFS, iterative deepening and DF branch and bound store $O(bd)$. Iterative deepening and DF B&B are not instances of the generic loop. Comparing algorithms (book box in §3.5.2): $O(f)$ bounds growth from above, $\\Omega(f)$ from below, $\\Theta(f)$ both, up to constant factors for large inputs; say whether a claim is worst case, average or for every instance. Change the graph, goal or pruning in the dock and the whole race reruns.'})
stop('Time against space','labrace',{...H,algo:'id'},'AIFCA §§3.5.3, 3.7.3','Space complexity | recomputation | memory',
'Iterative deepening is the slowest lane here, 717 expansions against breadth-first’s 23 with an explored set, but it never held more than 11 paths. Lowest-cost-first held 32. On a large problem memory runs out long before time does.',
'Linear-space methods (DFS, ID, DF B&B) trade extra time for memory; exponential-space methods (BFS, LCFS, A*) remember everything they have seen.')

chapter('Which way to search')
stop('Search backwards','lab',{...D,algo:'bfs',backward:true},'AIFCA §3.8.1','Backward search | inverse graph | branching factor',
'If the goals can be listed and predecessors generated, search the inverse graph from the goal back to the start. From [G](s6) only one arc comes in per node at first, so the backward tree stays thin. Search in the direction with the smaller branching factor.',
'Backward search swaps start and goal on the reversed graph. Prefer the direction with the smaller branching factor.',
{anim:0,deeper:'With several goals, add a new start node whose backward neighbours are all goal nodes. Backward search is not possible when the goal set is not explicit or the inverse graph cannot be generated.'})
stop('Meet in the middle','lab',{...H,algo:'bibfs',start:2,goal:26},'Sample midterm Q4 · AIFCA §3.8.1','Bidirectional search | frontier intersection | 2b^(k/2)',
'Search forward from [island 3](s2) and backward from [island 27](s26) at once, one step each in turn. Forward paths are cubes, backward paths spheres. When a new path ends where the other side has already been, splice the two halves. Breadth-first alone expands 26 paths here; both directions together, 5.',
'Bidirectional search runs forward from S and backward from G until the frontiers intersect, then joins the two paths. With branching b and depth k it costs about $2b^{k/2}$ instead of $b^k$.',
{anim:0,deeper:'The join is not guaranteed to be optimal; making it so takes extra work. Breadth-first in both directions is guaranteed to meet, because each side stores everything it has seen. Mixing breadth-first one way with depth-first the other also meets, but you must store and search the breadth-first frontier.'})
stop('Two divers rarely meet','labrace',{...H,algo:'bidfs',start:21,goal:24},'AIFCA §3.8.1 · HW2 T/F 3','Bidirectional depth-first | frontiers pass | reliability',
'Now both sides go depth-first. Each keeps only its own stack, so a meeting needs one thin line to land exactly on the other. On this small harbour they collide by luck after 9 expansions and splice a path costing 54. Breadth-first both ways needs 5 and finds 16.',
'Depth-first in both directions is not a reliable bidirectional search: the two small frontiers are likely to pass each other.',
{anim:0,deeper:'On 28 islands two divers cannot avoid each other for long. On a large graph the chance that two thin stacks share a node at the right moment is tiny, which is the book’s point.'})
stop('Islands','lab',{...H,algo:'lcfs',island:23},'AIFCA §3.8.1','Island-driven search | waypoints | hierarchy of abstractions',
'Force the route through a waypoint, like the elevator between two floors, and one hard search becomes two easy ones. The ochre dashes show the route through [island 24](s23). It costs more than the optimum, because the optimal route does not pass there. Pick another island in the dock.',
'Islands split a search into smaller ones. They give up optimality unless the islands lie on an optimal path, and bad islands can make the problem harder or unsolvable.',
{deeper:'Searching in a hierarchy of abstractions generalizes this: solve a coarse problem first, use it as a heuristic for the detailed one, and feed measured costs back up.'})
stop('Dynamic programming: cost to goal','labheur',{...D,algo:'astar',policy:true},'AIFCA §3.8.2 · Ex 3.21–3.22 · HW2 Problem 2','Dynamic programming | cost_to_goal | policy | inverse graph',
'Run lowest-cost-first backwards from [G](s6) with multiple-path pruning and record each node’s cost: G 0, H 3, J 4, D 7, and so on. Those are the white [bars](hpair). From A, compare 2 + 12, 3 + 11 and 4 + 7: go to D. The teal arrows are that choice at every state.',
'cost_to_goal(n) = 0 at a goal, otherwise the minimum over arcs of cost(n,m) + cost_to_goal(m). The policy at n takes the arc achieving that minimum.',
{deeper:'Worth it when the graph is finite and small, goals are explicit and rarely change, and the policy will be reused many times. A new goal means recomputing. A partial table is still useful: it gives a better consistent heuristic, exact within cost c of the goal and max(c, h) elsewhere.'})
stop('Whose cost is it?','all',{...H,algo:'astar'},'AIFCA §3.9 · §3.10','Social impact | cost function | review',
'Every algorithm here optimized the cost it was handed. A route planner that sends everyone the quickest way can fill side streets; one that ignores what users actually prefer, or what residents pay, solves the wrong problem well.',
'Choose the strategy by what you need: fewest arcs (BFS, ID), cheapest (LCFS, A*, DF B&B), little memory (DFS, ID, DF B&B). And check what the cost function leaves out.',
{deeper:'The book’s review: many problems reduce to finding paths in graphs; BFS and DFS need nothing but the graph; A* uses a heuristic and is optimal with an admissible one; pruning saves work; iterative deepening and branch and bound save memory; dynamic programming stores cost_to_goal when the graph is small enough.'})

const hw='Instructor · HW2 (official key)',mid='Instructor · sample midterm (worked answer, not the official key)',ours='Worked answer · not the official key'
export const questions:Question[]=[
  {prompt:'In depth-first search, the frontier acts as a last-in, first-out (LIFO) stack, and the space used at any point during the search is linear in the number of transitions (edges) to reach the current state.',truth:true,step:'Depth-first: a stack',source:'HW2 T/F 1',attribution:hw,
    answer:'True. The stack holds the current path plus at most $b-1$ untried siblings per level: $k(b-1)$ paths at depth $k$.'},
  {prompt:'A heuristic function h(n) is admissible when it never underestimates the cost of a lowest-cost path from n to a goal.',truth:false,step:'Admissible: never too high',source:'HW2 T/F 2',attribution:hw,
    answer:'False. Admissible means it never **over**estimates: $h(n)\\le$ the true lowest cost.'},
  {prompt:'Running depth-first search in both directions is a reliable way to implement bidirectional search, because the two small search frontiers are very likely to meet.',truth:false,step:'Two divers rarely meet',source:'HW2 T/F 3',attribution:hw,
    answer:'False. Small depth-first frontiers are likely to pass each other. Breadth-first in both directions is guaranteed to meet.'},
  {prompt:'Under what conditions is A* guaranteed to return an optimal solution?',step:'Why the first goal is optimal',source:'HW2 Problem 1',attribution:hw,
    answer:'Official key: when all edge costs are non-negative and the heuristic always underestimates (never overestimates) the best path cost to the goal. The book’s Proposition 3.1 states it as finite branching, arc costs bounded above zero, and an admissible h.'},
  {prompt:'How is dynamic programming used to compute a cost_to_goal function for a finite graph?',step:'Dynamic programming: cost to goal',source:'HW2 Problem 2a',attribution:hw,
    answer:'Work backwards from the goal: a node’s cost_to_goal is computed after the nodes that follow it, as the minimum over its arcs of arc cost + the next node’s cost_to_goal (0 at a goal). The book does this as lowest-cost-first search from the goal on the reversed graph.'},
  {prompt:'How is a policy derived from the cost_to_goal function?',step:'Dynamic programming: cost to goal',source:'HW2 Problem 2b',attribution:hw,
    answer:'At each node choose the arc minimizing arc cost + cost_to_goal of the node it leads to.'},
  {prompt:'Briefly describe how bidirectional search works given a start node S and a single goal state G.',step:'Meet in the middle',source:'Sample midterm Q4',attribution:mid,
    answer:'Search forward from S and backward from G (on reversed arcs) at the same time. When the two frontiers intersect at a node, join the forward path to it with the reverse of the backward path. Meeting halfway costs about $2b^{k/2}$ instead of $b^k$; use breadth-first so the frontiers are sure to meet, and note the joined path need not be optimal.'},
  {prompt:'Consider the heuristic time estimate f(p) = straight-line distance from p to the destination divided by 65 mph, for finding the fastest driving directions. Is this admissible if all relevant speed limits range from 20 to 65 mph?',step:'Relax the problem',source:'Sample midterm Q5',attribution:mid,
    answer:'Yes. Any road route is at least the straight-line distance and is driven at no more than 65 mph, so the true time is at least distance ÷ 65. The estimate never overestimates. (Divide by less than the top speed and it can.)'},
  // Reading questions in the instructor's style
  {prompt:'In the generic search algorithm, a path is tested for being a goal when it is added to the frontier, so that a solution is returned as early as possible.',truth:false,step:'The frontier holds paths',source:'AIFCA §3.4',attribution:ours,
    answer:'False. The goal test happens when a path is selected. Testing on insertion could return a path with a costly last arc while a cheaper solution exists.'},
  {prompt:'Breadth-first search finds a solution with the fewest arcs, which is also a lowest-cost solution whenever arc costs differ.',truth:false,step:'Breadth-first: a queue',source:'AIFCA §3.5.1',attribution:ours,
    answer:'False. Fewest arcs is not cheapest: on the delivery graph BFS returns A C J G at cost 14, while A D H G costs 11.'},
  {prompt:'Iterative deepening combines the space efficiency of depth-first search with breadth-first search’s guarantee of finding a path with the fewest arcs, and its overhead is a factor of about b/(b−1).',truth:true,step:'Iterative deepening',source:'AIFCA §3.5.3',attribution:ours,
    answer:'True. It regenerates the shallow levels, but most nodes are at the deepest level; for $b=2$ the overhead is about 2, for $b=3$ about 1.5.'},
  {prompt:'Why does iterative deepening need to distinguish failing because of the depth bound from failing naturally?',step:'Iterative deepening',source:'AIFCA §3.5.3',attribution:ours,
    answer:'If the bound cut off some path, a deeper bound might find a solution, so retry. If nothing was cut off the space is exhausted and no solution exists; retrying would loop forever on a finite graph.'},
  {prompt:'Lowest-cost-first search is guaranteed to find an optimal solution even when arc costs can be arbitrarily close to zero.',truth:false,step:'Lowest-cost-first: a priority queue',source:'AIFCA §3.5.4',attribution:ours,
    answer:'False. Costs ½, ¼, ⅛… give an infinite path cheaper than 1 (Zeno), so a goal at cost 1 is never selected. Arc costs must be bounded above zero.'},
  {prompt:'Multiple-path pruning subsumes cycle pruning, and it is preferred over cycle pruning for depth-first search because it saves space.',truth:false,step:'Multiple-path pruning',source:'AIFCA §3.7.2',attribution:ours,
    answer:'False. It does subsume cycle pruning, but storing every expanded node makes depth-first search exponential in space, so depth-first methods use cycle pruning.'},
  {prompt:'Greedy best-first search, which always selects the path whose end has the lowest h, is complete but not always optimal.',truth:false,step:'Greedy best-first',source:'AIFCA §3.6',attribution:ours,
    answer:'False. It is not complete either: it can cycle (B, E, F here) or chase infinitely many nodes with low h.'},
  {prompt:'What is the standard way to construct an admissible heuristic, and why is it admissible?',step:'Relax the problem',source:'AIFCA §3.6.3',attribution:ours,
    answer:'Solve a simpler problem with some constraints removed (e.g. ignore walls: straight-line distance). Every solution of the real problem is a solution of the relaxed one, so the relaxed optimum cannot cost more than the real optimum.'},
  {prompt:'A* with an admissible heuristic guarantees that every intermediate node it selects lies on an optimal path.',truth:false,step:'Why the first goal is optimal',source:'AIFCA §3.6.1',attribution:ours,
    answer:'False. Admissibility guarantees only that the first solution found is optimal. A* can select partial paths that turn out not to be optimal, and change its mind.'},
  {prompt:'Replacing an admissible heuristic by a larger one that is still admissible can only reduce the set of paths A* must expand.',truth:true,step:'A better h, less work',source:'AIFCA §3.6.1',attribution:ours,
    answer:'True. A* expands all paths with $f<C$; raising h (while admissible) shrinks that set. On the harbour h × ½ expands 24 paths, h × 1 only 16.'},
  {prompt:'With an admissible but inconsistent heuristic, A* with multiple-path pruning always finds an optimal solution.',truth:false,step:'Consistency and the closed list',source:'AIFCA §3.7.2',attribution:ours,
    answer:'False. Consistency is what makes the first path to every node a cheapest one. On the trap graph A* with pruning returns cost 7 instead of 5.'},
  {prompt:'What does it mean for a heuristic to be consistent, and how can you check it?',step:'Consistency and the closed list',source:'AIFCA §3.7.2',attribution:ours,
    answer:'$h(n)\\le cost(n,n\')+h(n\')$ for all pairs: the triangle inequality. Check the monotone restriction on every arc; it implies consistency. Then f never decreases along a path.'},
  {prompt:'Depth-first branch and bound returns an optimal solution using linear space, provided the heuristic is admissible and the initial bound is above the optimal cost.',truth:true,step:'Depth-first branch and bound',source:'AIFCA §3.6.2',attribution:ours,
    answer:'True. It prunes paths with cost + h ≥ bound and tightens the bound at every new solution; the last solution found is optimal.'},
  {prompt:'Breadth-first search and A* use space linear in the depth of the search.',truth:false,step:'Nine strategies, one harbour',source:'AIFCA §3.7.3 · Fig 3.18',attribution:ours,
    answer:'False. They store $O(b^d)$ paths. Depth-first, iterative deepening and depth-first branch and bound use $O(bd)$.'},
  {prompt:'When should you search backward rather than forward?',step:'Search backwards',source:'AIFCA §3.8.1',attribution:ours,
    answer:'When the goal nodes can be listed and predecessors generated, and the backward branching factor is smaller than the forward one.'},
  {prompt:'Island-driven search keeps optimality no matter which islands are chosen, because each sub-search is solved optimally.',truth:false,step:'Islands',source:'AIFCA §3.8.1',attribution:ours,
    answer:'False. Optimal pieces through a waypoint that is not on an optimal route give a worse overall path, and bad islands can make the problem harder or unsolvable.'},
  {prompt:'In the robot path-planning example, why is it enough to keep only the corners of the grown obstacles?',step:'Only the corners matter',source:'Slides 9–12 · Winston ch. 5',attribution:ours,
    answer:'Shrinking the robot to a point makes obstacles grow; a shortest path among polygons bends only at their corners, so straight clear moves between start, goal and corners (the visibility graph) contain the shortest route.'},
  {prompt:'What changes if the robot can also rotate?',step:'Let it rotate',source:'Slide 15',attribution:ours,
    answer:'The state needs its angle too, (x, y, θ): the configuration space gains a dimension, the forbidden region depends on θ, and the graph to search grows a lot.'},
]
