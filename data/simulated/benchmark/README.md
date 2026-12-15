# Synthetic benchmark dataset

[Tiếng Việt](README.vi.md) | English

Seeded artificial tree pairs for comparing exhaustive and guided search.
Labels A–F are placeholders and do **not** represent Heliconius species.

Regenerate (replaces the `syn-*` folders, `manifest.json` and `cases.csv`;
README files are kept):

```powershell
.\.venv\Scripts\python.exe scripts/generate_synthetic_benchmark.py
```

39 pairs: 3 taxa (3 positive), 4/5/6 taxa (6 positive, 3 SPR-1 negative,
3 random negative each). Groups: 3–4 taxa and 5–6 taxa. No 3-taxon negative
exists: every pair of distinct 3-taxon trees has a normal one-reticulation network.

- Positive (`pos`): a random normal, time-consistent network with one
  reticulation is built from a random tree plus one edge and kept only when
  `validate_network` accepts it and it displays two distinct trees. The source
  network in `case.json` is the ground truth; the completed exhaustive search
  must recover it up to isomorphism. This generator does not reuse the search
  candidate generator.
- Negative (`neg-spr1`: one rooted SPR move apart; `neg-rand`: independent
  random trees): accepted **only** when a completed exhaustive search in the
  normal class returns `no_solution`. Guided search never labels a negative.

`manifest.json` stores the master seed, plan, code revision and every case
(trees, per-case seed, source network, verification). Each `syn-*` folder
holds `tree_1.nwk`, `tree_2.nwk` and `case.json`.
