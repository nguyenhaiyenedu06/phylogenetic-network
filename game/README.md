# ButterflAI

A browser game that illustrates the project's main method, the
structure-guided search of `src/phylo_network/guided.py`, with exhaustive
search (`exhaustive.py`) as the baseline it is compared against. There is no
build step; the only external resource is Google Fonts.

## How it plays

The interface speaks plain Vietnamese and glosses each technical term once
(small violet tag; tapping it opens the handbook at that term):

| In the game | In the project |
|---|---|
| Cây thứ nhất, cây thứ hai | T1, T2 |
| Mũi tên lai | reticulation edge `u -> v` |
| Phương án lai | candidate network |
| Nhóm loài | cluster |
| Cây được tái tạo | displayed trees |
| Điểm giống nhau | Jaccard similarity |
| Chấm điểm cấu trúc | structural scoring (`_candidate_guidance_score`) |
| Giữ lại k phương án | beam pruning (beam width `k`) |
| Kiểm tra đầy đủ | full validation |
| Cấu trúc hợp lệ | normal (tree-child, no shortcut) |
| Chưa kiểm tra hết | incomplete |

### Chơi: a 20-question quiz

Each question shows two input trees, with their clusters (yellow when only one
tree has them) and a sentence naming the difference. Below them are four
networks, "Mạng 1" to "Mạng 4" (not A to D, which name butterflies), each the
candidate `_build_candidate_from_edge_pair` builds, drawn as a network: the
hybrid node v is a ring of its own, two dashed branches meet there (pink from
the hybrid's old parent, violet from the donor u), and a wooden branch grows
from v up to the hybrid, whose name tag is outlined in pink. Dropping the
violet branch gives the first tree, dropping the pink one the other tree.
Rows follow the longest path from the root, so v sits a row above its higher
parent. The butterflies' order is chosen per card (`netLayout` in `app.js`):
all fork flips are tried (at most 64) and the order kept has no dashed branch
crossing wood or the other dashed branch, then puts v between its parents,
then stays closest to the first tree's order, then has the shortest dashed
branches. On 4,600 random candidates no crossing remained, and v was between
its parents whenever neither parent is an ancestor of the other (the others
have a shortcut). A candidate that fails the structure check keeps the old
arrow drawing in the solver. Exactly one of them passes all four
  checks (structure, normality, time consistency, displayed trees). Tap a
  network to select it, then "Chốt đáp án" to submit one answer. The selection
  can be changed before submission. A correct answer earns 1 point.
  After submission the game shows which trees the selected network displays
  and, if it fails, the first failed condition. It outlines the correct
  network in green and an incorrect pick in red, and offers "Câu tiếp" and
  a link to the solver for this question.

Questions are generated in the page when the player reaches them
(`PN.quizQuestion`): questions 1–3 have 3 butterflies, 4–8 have 4, 9–14 have 5,
15–20 have 6. Questions on 5 and 6 butterflies rotate five kinds of case read
from the single solution (donor a group of three or more, group with group,
hybrid of three or more, a pair swapping with its neighbour, one butterfly
moving five or more edges), falling back to any solvable puzzle. A run never
repeats a pair of trees.

The wrong networks (`PN.quizOptions`) never fail the structure check (so each
draws as a plain arrow), are pairwise non-isomorphic and not isomorphic to any
solution. They get harder in three tiers:

- questions 1–7, easy: random networks whose arrow does not give the second
  tree;
- questions 8–14, medium: the same kind, taken among the six best-scored ones;
- questions 15–20, hard: first the networks that display both trees but fail
  normality (high score, still wrong), then the best-scored others.

The right network is the best-ranked solution. The four are shuffled.

A row of 20 numbered dots under the header shows right (green), wrong (red)
and current questions; the header shows the score `x/20`. After question 20 an
end card gives the score, the best score so far, and how many easy, medium and
hard questions were missed, with "Chơi lượt mới" and a link to the solver.

On a first visit a welcome card introduces the project and explains how to
read a network. A dismissible inline cue points out the yellow branches on
the input trees. "Hướng dẫn" reopens the welcome card and offers to restart
the current 20-question run with confirmation, keeping the best score.

### Máy dẫn đường: guided search in four steps

The solver tab solves the question the player last answered, or the example
pair `((A,C),B);` / `(A,(B,C));` (benchmark case `demo-normal`), chosen with
two buttons. The question being answered is never shown, so the solver cannot
give its answer away. Four step cards, each with a one-line description and a
live figure, follow `guided_search`; tapping one opens its detail:

1. **Sinh phương án lai** (candidate networks): how the candidates are made
   (a branch for `v`, a branch for `u`, the trunk included, both orders when
   they share a branch) and all of them in enumeration order.
2. **Chấm điểm cấu trúc** (structural scoring): the three numbers of the score
   and the ranking.
3. **Giữ lại k phương án** (beam pruning): choose `k` (1, 3, 8, 128 or any
   value), see the cut line, and whether the real solution is above or below
   it.
4. **Kiểm tra đầy đủ** (full validation): the four checks, run / step / show
   result over the kept candidates while Bi narrates, a result card with the
   final status and a funnel, and, folded, the race against exhaustive search
   with a table for several `k`.

In every step the four networks of the question carry their "Mạng n" tag, so
the player can see where the wrong answers rank. Tapping a candidate opens it
in "Đang xét" with its drawing, score, rank and check results.

The handbook "Sổ tay" has four tabs: how to read a tree and a network, a
glossary, what the game teaches with the data sources, and "Hỏi nhanh"
(questions and answers about the quiz and the solver).

Progress is stored under `butterflai.v2` (the current run with its questions,
picks and position, the best score, and whether the how-to card has been
seen), so a reload resumes the run. The theme choice ("Nền sáng" / "Nền tối")
is kept under `butterflai.theme`.

## Agreement with the Python code

`logic.js` ports the candidate enumeration, filters and isomorphism
deduplication of `exhaustive.py`, and the scoring and beam selection of
`guided.py`, including Python's rounding and tie-breaking. On nine tree
pairs, covering the five levels of the earlier version and the three benchmark cases, every status and every count
(`candidates_generated`, `passed_structure`, `passed_normality`, `passed_time`,
`matched_displayed`, `unique_solutions`) matches the Python code for exhaustive
search and guided search with beam 1, 8 and 128. The pair `((A,B),(C,D));` /
`(((A,B),C),D);` was checked the same way
(beam 1, 3, 8 and 128) when it was added. `logic.test.js` checks the rows of
`results/tables/search_benchmark.csv`.

A side result shown in the game: with one reticulation, a time-inconsistent
candidate always has a shortcut, so the time condition never rejects a candidate
that passed normality. In the benchmark, `passed_normality` equals
`passed_time` on every row.

## Files

- `index.html`: markup, styles, the butterfly sprite, the how-to card and the handbook panel.
- `app.js`: the quiz run, drawing, and the four-step guided-search view with the comparison against exhaustive search.
- `logic.js`: Newick parsing, network checks, displayed trees, both searches, the guidance score, and quiz question generation.
- `logic.test.js`: tests against the project fixtures and benchmark table, and checks that every quiz question has exactly one right network among four distinct ones.

## Run

```powershell
python -m http.server 8765 --directory game
node --test game/logic.test.js
```

Then open http://127.0.0.1:8765. Opening `index.html` directly also works.
Progress is kept in the browser's `localStorage`.
