# Vườn Bướm Lai

A browser game that illustrates the project's main method, the
structure-guided search of `src/phylo_network/guided.py`, with exhaustive
search (`exhaustive.py`) as the baseline it is compared against. There is no
build step; the only external resource is Google Fonts.

## How it plays

The player sees tree T1 as a garden tree, with a butterfly on each leaf, and
tree T2 as the target. A bridge is one hybridization: the first tap picks the
hybrid (the branch that receives genes, point `v`), the second tap picks the
donor lineage (point `u`), and the game adds the edge `u -> v`. This is the
candidate `_build_candidate_from_edge_pair` builds; the trunk below the root
is the stem edge of its "Mode B".

Play follows the two phases of `guided_search`:

1. **Score.** Every bridge is scored at once, for free, the way
   `_candidate_guidance_score` does it: how many of T1 and T2 appear among the
   two displayed trees ("without the bridge" and "across the bridge"), then the
   cluster (Jaccard) similarity to T1 and to T2. The card shows both trees with
   their clusters, the score and the bridge's rank among all candidates. The
   player's own bridges are kept in a list sorted by score, like the heap.
2. **Check.** Sending a bridge through the four gates costs one ticket, as
   the search only validates its top `beam_width` candidates. The gates run in
   the order of the code (structure, normality, time consistency, display of
   both trees) and each one states its question, why this bridge passed or
   failed, and, on request, the rule it applies. Stars depend on tickets used.

Two buttons cover the other outcomes: "Hai cây giống nhau" (`found_h0`) and
"Một cầu là không đủ" (`no_solution`). A first-visit tutorial, led by the
mascot Bi, walks through level 1 and can be replayed with "Hướng dẫn".

The "Máy dẫn đường" tab replays guided search on the current level: generate,
score and rank all candidates, cut at beam `k` (1, 3, 8, 128 or any value), and
validate the kept ones step by step, with a filter funnel and the final status
(`found_h1`, `no_solution` or `incomplete`, including when the solution was
ranked below the beam). A "So với vét cạn" panel races guided search against
exhaustive search one check at a time and tabulates, for exhaustive search and
several beams, how many candidates are checked, when the first solution is
met and what can be concluded. Tapping a candidate loads it onto the tree.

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
- `app.js`: levels, drawing, scoring and gate explanations, guided-search replay, comparison with exhaustive search, tutorial.
- `logic.js`: Newick parsing, network checks, displayed trees, both searches and the guidance score.
- `logic.test.js`: tests against the project fixtures and benchmark table.

## Run

```powershell
python -m http.server 8765 --directory game
node --test game/logic.test.js
```

Then open http://127.0.0.1:8765. Opening `index.html` directly also works.
Progress is kept in the browser's `localStorage`.
