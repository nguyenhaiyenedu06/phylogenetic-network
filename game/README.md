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
| Phương án lai | candidate |
| Nhóm loài | cluster |
| Cây được tái tạo | displayed trees |
| Điểm giống nhau | Jaccard similarity |
| Số phương án được giữ lại (k) | beam width |
| Loại bỏ phương án | pruning |
| Cấu trúc hợp lệ | normal (tree-child, no shortcut) |
| Chưa kiểm tra hết | incomplete |

The play tab reads in the order of a round. On the board, a butterfly's
flight path over four flowers ("Ai là con lai?", "Gen từ đâu tới?", "Xem
điểm", "Kiểm tra") shows the current step; it matches the numbered cards ③
and ④, and the card of the current step is outlined. Cards that have nothing
to show yet stay folded to one line:

- **Bàn vẽ** (left, without a card frame, stays in view while the right column
  scrolls on a desktop screen): the first tree as a garden tree with a
  butterfly on each leaf. The first tap picks the hybrid (point `v`), the
  second the donor lineage (point `u`); a tap on a butterfly picks the branch
  right below it, a tap on a fork or on the branch just below it picks the
  whole group that grows from the fork, and a dashed ring marks each butterfly
  while a pick is expected. Once `v` is picked, hovering a branch shows a
  faint preview of the arrow. Under a drawn arrow, a toggle "Bỏ mũi tên / Cả
  mạng / Theo mũi tên" reads the same network as each displayed tree: dropping
  the arrow fades it, following it fades the hybrid's old branch below `v` and
  the hybrid butterflies hop, and a badge says whether that tree matches the
  input tree it should. The check
  button ("Kiểm tra · 1 vé") sits on the board, so drawing and checking need
  no scrolling; until an arrow is drawn it is shown as waiting, with the
  reason. The mascot Bi says what to do next: before a check it reads the free
  score (a candidate that does not display both trees cannot pass), after a
  failed check it gives the reason in a few words and what to try, with a
  link that scrolls to the card it refers to. The arrow
  `u -> v` is the candidate `_build_candidate_from_edge_pair` builds; the
  trunk below the root is the stem edge of its "Mode B".
- **Đề bài**: both input trees side by side with their clusters, the clusters
  only one tree has in yellow, and a sentence naming them. The Newick strings
  sit behind "Xem dạng Newick". On a phone the sentence folds under "Hai cây
  khác nhau ở đâu?" so the board comes sooner.
- **③ Máy chấm điểm**: one line until an arrow is drawn, then the two displayed trees ("bỏ mũi tên", "theo mũi
  tên"), each placed under the input tree it should match and marked ✓ or ✗
  (every small tree keeps the board's leaf order), then the score of
  `_candidate_guidance_score` (exact matches, then cluster similarity) and
  the candidate's rank among all candidates. How the score is computed sits
  behind "Máy chấm thế nào?".
- **④ Bốn điều kiện**: before a check one line, with the four names folded
  under "Xem tên 4 điều kiện"; after it, in the
  order of the code (structure, normality, time consistency, displayed
  trees), each condition's question, why this candidate passed or failed, and
  on request the rule it applies.

A won level ends with the board's butterflies taking off, followed by young
hybrids with the hybrid's wing colour and the donor's spots; with reduced
motion the win card shows at once. The win card says what earned its stars and
how to earn three, and compares with the solver. The first time all five
levels have stars, it closes the course instead: the star total, and a link
to the handbook's lessons. Checking does not scroll the page; clearing the
arrow or loading a row from the list below brings the board back into view.

Play follows the two phases of `guided_search`: scoring is free, a check costs
a ticket, as the search only validates its top `beam_width` candidates. Below
the board, once an arrow has been drawn, the player's candidates are listed
sorted by score, like the heap, next to the folded rules: win with 1 ticket
for 3 stars, 2 or 3 tickets for 2 stars, more for 1 star; the first hint is
free, the second caps a level at 2 stars, and loading a candidate from the
solver caps it at 1. Hints go from a clue about the two trees, to the hybrid,
to the whole arrow.

On a first visit, Bi plays level 1 with the player as a practice round of
eight steps, one action each: name C's closest relative on the first tree,
then on the second (by tapping the butterflies of the task card's trees), pick
C, pick B, press "Theo mũi tên", and check. A wrong tap gets a short nudge; the
bubble is placed beside the lit target so it never covers it. The round can be
skipped at any step, and "Hướng dẫn" replays it. Three one-time tips cover the
rest when the player first meets it: the ranking line, a failed check, and
the solver tab. A tip steps aside at the next tap.

The handbook "Sổ tay" opens on demand as a side panel, from the header
button, from any violet term tag, or from "Chưa quen đọc cây?" in the task
card. It has four tabs: how to read a tree, a glossary pairing each game word
with the project term (including "thân cây" and "cùng cành" from the solver's
ranking), what the game teaches with the data sources, and "Hỏi nhanh", eleven
short questions and answers (tickets, hints, why a 100% score can still fail,
picking a group, the toggle, choosing `k`, starting over). The rules card links
to it.

The "Máy dẫn đường" tab replays guided search on the current level: generate,
score and rank all candidates, keep the top `k` (1, 3, 8, 128 or any value),
and validate the kept ones step by step while Bi narrates each step. The
ranking shows every candidate as `u → v` with its exact-match count; tapping
one opens it in "Đang xét", which draws the network, its rank, whether it was
checked or pruned (and, on request, how it would fare), with a button to load
it onto the board. Same-branch candidates say which point is nearer the root.
"Kết quả" gives the final status, including when the solution was ranked
below the cut, and a four-row funnel. The "So với vét cạn" panel puts guided
search and exhaustive search side by side and races them one check at a time;
when each lane first meets a solution and its final status stay hidden until
the race reaches them, and a line then says which method found it first. It
tabulates several `k` on request.

Progress is stored under `butterflai.v1` (level, stars, whether the practice
round, the closing card and each tip have been seen); stars from the earlier
name (`vuonbuomlai.v3`) carry over and the practice round is shown once. The header
button "Nền sáng" / "Nền tối" switches between the light and dark themes, for
example on a classroom projector, and the choice is kept under
`butterflai.theme`.

## Levels

Every level has a solution; the cases with h = 0 or no solution are not
played (the solver still handles them).

| # | Trees | Source |
|---|---|---|
| 1 | `((A,C),B);` / `(A,(B,C));` | `data/simulated/one_reticulation_3taxa`, benchmark `demo-normal` |
| 2 | `tree_a.nwk` / `tree_b.nwk` | `tests/fixtures` |
| 3 | `((A,B),(C,D));` / `(((A,B),C),D);` | hand-made, the donor is a pair |
| 4 | `(((A,C),B),D);` / `((A,B),(C,D));` | hand-made |
| 5 | `(((A,(D,E)),B),C);` / `((A,B),(C,(D,E)));` | hand-made, a two-leaf clade moves |

The `+` button adds a random solvable puzzle of a kind the numbered levels do
not show. In levels 1 and 2 one butterfly of three swaps with its neighbour, in
level 3 one butterfly takes its gene from a pair, and in levels 4 and 5 one
butterfly or a pair moves a step further, from a single butterfly. Random
levels take five kinds in turn, each named on its level button with its own
first hint: "Gen từ nhóm lớn" (the donor is a group of three or more),
"Nhóm lai với nhóm" (both are groups), "Ba bướm cùng lai"
(a hybrid of three or more), "Nhóm đổi chỗ gần" (a pair swaps with its
neighbour, which guided search with `k = 1` misses) and "Bay thật xa" (one
butterfly moves five or more edges away). A puzzle is drawn on four to six
butterflies, solved by exhaustive search, and kept when its single solution
fits the kind, trying both orders of the two trees; after 300 misses any
solvable puzzle is used. Answers are computed in the page, never hard-coded.

## Agreement with the Python code

`logic.js` ports the candidate enumeration, filters and isomorphism
deduplication of `exhaustive.py`, and the scoring and beam selection of
`guided.py`, including Python's rounding and tie-breaking. On nine tree
pairs, covering every level and the three benchmark cases, every status and every count
(`candidates_generated`, `passed_structure`, `passed_normality`, `passed_time`,
`matched_displayed`, `unique_solutions`) matches the Python code for exhaustive
search and guided search with beam 1, 8 and 128. The pair of level 3, which
replaced the `general-regression` pair as a level, was checked the same way
(beam 1, 3, 8 and 128) when it was added. `logic.test.js` checks the rows of
`results/tables/search_benchmark.csv`.

A side result shown in the game: with one reticulation, a time-inconsistent
candidate always has a shortcut, so the time condition never rejects a candidate
that passed normality. In the benchmark, `passed_normality` equals
`passed_time` on every row.

## Files

- `index.html`: markup, styles, the butterfly sprite, and the handbook panel (tree reading, glossary, lessons, questions and answers).
- `app.js`: levels, drawing, scoring and condition explanations, rules, guided-search replay, comparison with exhaustive search, practice round and tips.
- `logic.js`: Newick parsing, network checks, displayed trees, both searches and the guidance score.
- `logic.test.js`: tests against the project fixtures and benchmark table.

## Run

```powershell
python -m http.server 8765 --directory game
node --test game/logic.test.js
```

Then open http://127.0.0.1:8765. Opening `index.html` directly also works.
Progress is kept in the browser's `localStorage`.
