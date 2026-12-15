# Vườn Bướm Lai

A browser game that illustrates the project's main method, the
structure-guided search of `src/phylo_network/guided.py`, with exhaustive
search (`exhaustive.py`) as the baseline it is compared against. There is no
build step; the only external resource is Google Fonts.

## How it plays

The interface speaks plain Vietnamese and glosses each technical term once
(small violet tag, or the glossary "Từ điển nhỏ" at the bottom of the page):

| In the game | In the project |
|---|---|
| Cây thứ nhất, cây thứ hai | T1, T2 |
| Mũi tên lai | reticulation edge `u -> v` |
| Phương án lai | candidate |
| Nhóm loài | cluster |
| Cây được tái tạo | displayed trees |
| Điểm giống nhau | Jaccard similarity |
| Số phương án được giữ lại (k) | beam width |
| Loại bỏ phương án | pruning |
| Cấu trúc hợp lệ | normal (tree-child, no shortcut) |
| Chưa kiểm tra hết | incomplete |

The player sees the first tree as a garden tree, with a butterfly on each
leaf, and the second tree as the target. The first tap picks the hybrid
(point `v`), the second tap the donor lineage (point `u`), and the game draws
the arrow `u -> v`. This is the candidate `_build_candidate_from_edge_pair`
builds; the trunk below the root is the stem edge of its "Mode B".

Play follows the two phases of `guided_search`:

1. **Score, for free.** Each candidate is scored the way
   `_candidate_guidance_score` does it: how many of the two input trees appear
   among its two displayed trees ("bỏ mũi tên" and "theo mũi tên"), then the
   cluster similarity to each tree. The card shows both displayed trees with
   their clusters, the score and the candidate's rank among all candidates.
   The player's candidates are listed sorted by score, like the heap.
2. **Check, one ticket.** Validation costs a ticket, as the search only
   validates its top `beam_width` candidates. The four conditions run in the
   order of the code (structure, normality, time consistency, displayed
   trees); each states its question, why this candidate passed or failed, and
   on request the rule it applies.

Rules are shown next to the board: win with 1 ticket for 3 stars, 2 or 3
tickets for 2 stars, more for 1 star; the second hint caps a level at 2 stars,
and loading a candidate from the solver caps it at 1.

A first-visit tutorial, led by the mascot Bi, has 22 steps in five parts:
reading a tree (root, forks, leaves, clusters), drawing the arrow, scoring and
ranking, the four conditions, and the rules. It waits for the player's taps
where it asks for them, and "Hướng dẫn" replays it.

The "Máy dẫn đường" tab replays guided search on the current level: generate,
score and rank all candidates, keep the top `k` (1, 3, 8, 128 or any value),
and validate the kept ones step by step, with a filter funnel and the final
status, including when the solution was ranked below the cut. The "So với vét
cạn" panel races guided search against exhaustive search one check at a time
and tabulates, for exhaustive search and several `k`, how many candidates are
checked, when the first solution is met and what can be concluded. Tapping a
candidate loads it onto the tree.

## Levels

Every level has a solution; the cases with h = 0 or no solution are not
played (the solver still handles them).

| # | Trees | Source |
|---|---|---|
| 1 | `((A,C),B);` / `(A,(B,C));` | `data/simulated/one_reticulation_3taxa`, benchmark `demo-normal` |
| 2 | `tree_a.nwk` / `tree_b.nwk` | `tests/fixtures` |
| 3 | `(A,(B,C));` / `((A,B),C);` | trees of benchmark `general-regression`, played in the normal class |
| 4 | `(((A,C),B),D);` / `((A,B),(C,D));` | hand-made |
| 5 | `(((A,(D,E)),B),C);` / `((A,B),(C,(D,E)));` | hand-made, a two-leaf clade moves |

The `+` button adds random solvable puzzles. Answers are computed in the page,
never hard-coded.

## Agreement with the Python code

`logic.js` ports the candidate enumeration, filters and isomorphism
deduplication of `exhaustive.py`, and the scoring and beam selection of
`guided.py`, including Python's rounding and tie-breaking. On nine tree
pairs, covering every level and the three benchmark cases, every status and every count
(`candidates_generated`, `passed_structure`, `passed_normality`, `passed_time`,
`matched_displayed`, `unique_solutions`) matches the Python code for exhaustive
search and guided search with beam 1, 8 and 128. `logic.test.js` checks the
rows of `results/tables/search_benchmark.csv`.

A side result shown in the game: with one reticulation, a time-inconsistent
candidate always has a shortcut, so the time condition never rejects a candidate
that passed normality. In the benchmark, `passed_normality` equals
`passed_time` on every row.

## Files

- `index.html`: markup, styles, the butterfly sprite, the tree-reading notes and the glossary.
- `app.js`: levels, drawing, scoring and condition explanations, rules, guided-search replay, comparison with exhaustive search, tutorial.
- `logic.js`: Newick parsing, network checks, displayed trees, both searches and the guidance score.
- `logic.test.js`: tests against the project fixtures and benchmark table.

## Run

```powershell
python -m http.server 8765 --directory game
node --test game/logic.test.js
```

Then open http://127.0.0.1:8765. Opening `index.html` directly also works.
Progress is kept in the browser's `localStorage`.
