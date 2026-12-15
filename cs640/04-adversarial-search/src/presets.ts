import type {Game, Raw} from './model.ts'
import solved from '../data/solved.json' with {type: 'json'}

export type TreePreset = {name: string, raw: Raw, rootMax: boolean, source: string, note: string}
export const trees: TreePreset[] = [
  {name: 'Slide 25 tree', raw: solved.deck.tree as Raw, rootMax: true, source: 'Slide 25 · after Wikipedia',
    note: 'Four plies, fourteen leaves. The slide greys out five of them.'},
  {name: 'AIFCA Fig. 14.6', raw: solved.book.tree as Raw, rootMax: true, source: 'AIFCA Fig. 14.6 · Ex. 14.7–14.8',
    note: 'Seven leaves are printed. ? marks leaves the book leaves blank. The 12 under j is our fill: any value ≥ 11 gives the same trace.'},
  {name: 'Tic-tac-toe, X to move', raw: solved.position.tree as Raw, rootMax: true, source: 'AIFCA Ex. 14.2 style · real position',
    note: 'X makes its fourth move with three blanks left. +1 X wins, 0 draw, −1 O wins. Leaves sit where the game ends.'},
  {name: 'Textbook 3 × 3', raw: [[3, 12, 8], [2, 4, 6], [14, 5, 2]], rootMax: true, source: 'Classic hand-trace exercise',
    note: 'Two plies, nine leaves. A standard warm-up for tracing by hand.'},
  {name: 'QBF ∀x ∃y ∀z (x∧(y∨z))', raw: solved.qbf.tree as Raw, rootMax: false, source: 'Slides 17–18',
    note: 'AND = min (∀), OR = max (∃), TRUE = 1, FALSE = 0. Leaves are the formula for each assignment of x, y, z.'},
  {name: 'Uniform b = 3, d = 3', raw: [[[4, 9, 2], [7, 1, 5], [8, 3, 6]], [[2, 6, 9], [5, 7, 1], [3, 8, 4]], [[6, 1, 7], [9, 4, 3], [2, 5, 8]]], rootMax: true,
    source: 'Our example', note: '27 distinct-ish leaves. Shuffle and sort the children to watch pruning change.'},
]

const pair = (a: number[][], b: number[][]) => a.map((r, i) => r.map((x, j) => [x, b[i][j]] as [number, number]))
const zero = (a: number[][]) => pair(a, a.map(r => r.map(x => +(-x).toFixed(4) + 0)))

export function hawkDove(R: number, D: number): Game {
  return {name: 'Hawk–dove', rows: ['dove', 'hawk'], cols: ['dove', 'hawk'], players: ['Agent 1', 'Agent 2'],
    u: [[[R / 2, R / 2], [0, R]], [[R, 0], [-D, -D]]], source: 'AIFCA Ex. 14.11 · Exercise 14.3',
    note: 'Resource worth R, destruction costs D. Change both below.'}
}
export const games: Game[] = [
  {name: 'Penalty kick', rows: ['kick left', 'kick right'], cols: ['jump left', 'jump right'], players: ['Kicker', 'Keeper'],
    u: zero([[.6, .2], [.3, .9]]), source: 'AIFCA Fig. 14.8 · Ex. 14.9–14.10, 14.16',
    note: 'Cells are the probability of a goal for the kicker. The keeper’s payoff is its negative, so the game is zero-sum.'},
  {name: 'Rock–paper–scissors', rows: ['rock', 'paper', 'scissors'], cols: ['rock', 'paper', 'scissors'], players: ['Alice', 'Bob'],
    u: zero([[0, -1, 1], [1, 0, -1], [-1, 1, 0]]), source: 'AIFCA Fig. 14.1 · Ex. 14.1, 14.4'},
  hawkDove(2, 2),
  {name: 'Football or shopping', rows: ['football', 'shopping'], cols: ['football', 'shopping'], players: ['Agent 1', 'Agent 2'],
    u: [[[2, 1], [0, 0]], [[0, 0], [1, 2]]], source: 'AIFCA Ex. 14.12 · Exercise 14.5'},
  {name: 'Take or give (prisoner’s dilemma)', rows: ['take', 'give'], cols: ['take', 'give'], players: ['Player 1', 'Player 2'],
    u: [[[100, 100], [1100, 0]], [[0, 1100], [1000, 1000]]], source: 'AIFCA Ex. 14.13'},
  {name: 'Elimination (Ex. 14.15)', rows: ['a₁', 'b₁', 'c₁'], cols: ['d₂', 'e₂', 'f₂'], players: ['Agent 1', 'Agent 2'],
    u: [[[3, 5], [5, 1], [1, 2]], [[1, 1], [2, 9], [6, 4]], [[2, 6], [4, 7], [0, 8]]], source: 'AIFCA Ex. 14.15'},
  {name: 'Exercise 14.4(a)', rows: ['a1', 'b1'], cols: ['a2', 'b2'], players: ['Player 1', 'Player 2'],
    u: [[[10, 10], [110, 0]], [[0, 110], [100, 100]]], source: 'AIFCA Exercise 14.4a'},
  {name: 'Exercise 14.4(b)', rows: ['a1', 'b1'], cols: ['a2', 'b2'], players: ['Player 1', 'Player 2'],
    u: [[[10, 10], [11, 20]], [[0, 11], [20, 1]]], source: 'AIFCA Exercise 14.4b'},
  {name: 'Exercise 14.4(c)', rows: ['a1', 'b1'], cols: ['a2', 'b2'], players: ['Player 1', 'Player 2'],
    u: [[[10, 20], [5, 10]], [[7, 11], [20, 12]]], source: 'AIFCA Exercise 14.4c'},
  {name: 'Exercise 14.6', rows: ['A', 'B', 'C'], cols: ['D', 'E', 'F'], players: ['Row', 'Column'],
    u: [[[40, 40], [120, 10], [60, 30]], [[30, 60], [110, 60], [90, 90]], [[30, 110], [100, 100], [70, 120]]], source: 'AIFCA Exercise 14.6'},
  {name: 'Exercise 14.7(i)', rows: ['A', 'B', 'C'], cols: ['D', 'E', 'F'], players: ['Row', 'Column'],
    u: [[[2, 11], [10, 10], [3, 12]], [[5, 7], [12, 1], [6, 5]], [[6, 5], [13, 2], [4, 6]]], source: 'AIFCA Exercise 14.7i'},
  {name: 'Exercise 14.7(ii)', rows: ['A', 'B', 'C'], cols: ['D', 'E', 'F'], players: ['Row', 'Column'],
    u: [[[80, 130], [20, 10], [130, 80]], [[130, 80], [30, 20], [80, 130]], [[20, 10], [100, 100], [30, 20]]], source: 'AIFCA Exercise 14.7ii'},
]
export const solvedData = solved
