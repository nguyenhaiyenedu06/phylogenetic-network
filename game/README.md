# Vườn Bướm Lai

A browser game that illustrates the project's reconstruction problem and its two
search methods. There is no build step; the only external resource is Google Fonts.

## How it plays

The player sees tree T1 as a garden tree, with a butterfly on each leaf, and
tree T2 as the target. They tap two branches to build one hybridization
"bridge": the first tap places the reticulation `v`, the second places its
second parent `u`, and the game adds the edge `u -> v`. This is the same
candidate that `_build_candidate_from_edge_pair` builds in `exhaustive.py`,
and the trunk below the root is the stem edge of its "Mode B".

Each bridge goes through four gates, in the order `exhaustive_search` applies
its filters: structure, normality (tree-child and no shortcut), time
consistency, and display of both trees. Two small trees show the displayed
trees: without the bridge (always T1) and across the bridge. A meter gives the
cluster similarity to T2, the measure `guided.py` scores candidates with.

Two buttons cover the other outcomes: "Hai cây giống nhau" (`found_h0`) and
"Một cầu là không đủ" (`no_solution`). A first-visit tutorial, led by the
mascot Bi, walks through level 1 and can be replayed with "Hướng dẫn".

The "Máy giải" tab replays exhaustive search or guided search (beam 1, 4, 8
or 128) on the current level, candidate by candidate, with a filter funnel
and the final status (`found_h1`, `no_solution` or `incomplete`). Tapping a
candidate loads it onto the tree.

## Levels

| # | Trees | Source |
|---|---|---|
| 1 | `((A,C),B);` / `(A,(B,C));` | `data/simulated/one_reticulation_3taxa`, benchmark `demo-normal` |
| 2 | `tree_a.nwk` / `tree_a_reordered.nwk` | `tests/fixtures`, h = 0 |
| 3 | `tree_a.nwk` / `tree_b.nwk` | `tests/fixtures` |
| 4 | `(A,(B,C));` / `((A,B),C);` | trees of benchmark `general-regression`, played in the normal class |
| 5 | `(((A,C),B),D);` / `((A,B),(C,D));` | hand-made |
| 6 | `(((A,B),C),D);` / `(((B,C),D),A);` | benchmark `normal-negative`, no solution |
| 7 | `(((A,(D,E)),B),C);` / `((A,B),(C,(D,E)));` | hand-made, a two-leaf clade moves |
| 8 | `((A,B),(C,D));` / `((A,C),(B,D));` | hand-made, no solution |

The `+` button adds random puzzles. Answers are computed in the page, never
hard-coded.

## Agreement with the Python code

`logic.js` ports the candidate enumeration, filters and isomorphism
deduplication of `exhaustive.py`, and the scoring and beam selection of
`guided.py`, including Python's rounding and tie-breaking. On the eight
level pairs and the general-mode benchmark case, every status and every count
(`candidates_generated`, `passed_structure`, `passed_normality`, `passed_time`,
`matched_displayed`, `unique_solutions`) matches the Python code for exhaustive
search and guided search with beam 1, 8 and 128. `logic.test.js` checks the
rows of `results/tables/search_benchmark.csv`.

A side result shown in the game: with one reticulation, a time-inconsistent
candidate always has a shortcut, so the time gate never rejects a candidate
that passed normality. In the benchmark, `passed_normality` equals
`passed_time` on every row.

## Files

- `index.html`: markup, styles and the butterfly sprite.
- `app.js`: levels, drawing, gates, solver replay and tutorial.
- `logic.js`: Newick parsing, network checks, displayed trees and both searches.
- `logic.test.js`: tests against the project fixtures and benchmark table.

## Run

```powershell
python -m http.server 8765 --directory game
node --test game/logic.test.js
```

Then open http://127.0.0.1:8765. Opening `index.html` directly also works.
Progress is kept in the browser's `localStorage`.
