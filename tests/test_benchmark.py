import csv
from pathlib import Path
import runpy
import tracemalloc

import pytest

from phylo_network.benchmark import (
    FOUND,
    INCOMPLETE,
    PROVEN_NONE,
    classify_outcome,
    conclusion_check,
    pair_level,
    solution_recall,
    summarize,
)
from phylo_network.exhaustive import exhaustive_search
from phylo_network.guided import guided_search
from phylo_network.io import parse_newick


ROOT = Path(__file__).resolve().parents[1]
NEGATIVE = parse_newick("(((A,B),C),D);"), parse_newick("(((B,C),D),A);")
POSITIVE = parse_newick("((A,C),B);"), parse_newick("(A,(B,C));")


def test_outcomes_separate_found_proven_none_and_incomplete():
    assert classify_outcome(exhaustive_search(*POSITIVE)) == FOUND
    assert classify_outcome(exhaustive_search(*NEGATIVE)) == PROVEN_NONE
    assert classify_outcome(guided_search(*NEGATIVE, beam_width=128)) == PROVEN_NONE
    assert classify_outcome(guided_search(*NEGATIVE, beam_width=1)) == INCOMPLETE


def test_conclusions_never_treat_incomplete_as_negative():
    assert conclusion_check(INCOMPLETE, False) == "inconclusive"
    assert conclusion_check(PROVEN_NONE, False) == "correct"
    assert conclusion_check(PROVEN_NONE, True) == "wrong"
    assert conclusion_check(FOUND, None) == "no_ground_truth"


def test_recall_is_undefined_without_truth_solutions():
    found = exhaustive_search(*POSITIVE).solutions
    assert solution_recall(None, found) is None
    assert solution_recall([], found) is None
    assert solution_recall(found, found) == 1.0
    assert solution_recall(found, []) == 0.0


def test_exhaustive_counts_examined_candidates_and_can_skip_tracing():
    result = exhaustive_search(*POSITIVE, trace_memory=False)
    assert result.stats.candidates_examined == result.stats.candidates_generated > 0
    assert result.stats.peak_memory_bytes is None
    assert not tracemalloc.is_tracing()
    guided = guided_search(*POSITIVE, trace_memory=False)
    assert guided.stats.peak_memory_bytes is None
    assert exhaustive_search(*POSITIVE).stats.peak_memory_bytes > 0


def _row(case_id, runtime, outcome=FOUND):
    return {
        "case_id": case_id, "method": "guided", "beam_width": 8, "dataset": "synthetic", "taxa": 4,
        "taxa_group": "3-4 taxa", "truth_status": "has_solution", "outcome": outcome, "complete": False,
        "conclusion": "correct", "candidates_generated": 56, "candidates_scored": 56,
        "candidates_examined": 8, "c_base": 56, "solutions": 1, "recall": 1.0,
        "runtime_sec": runtime, "peak_memory_bytes": 1000,
    }


def test_pair_level_takes_median_then_summary_takes_mean():
    rows = [_row("a", t) for t in (1.0, 9.0, 2.0)] + [_row("b", t) for t in (4.0, 4.0, 4.0)]
    pairs = pair_level(rows)
    assert sorted(pair["runtime_median_sec"] for pair in pairs) == [2.0, 4.0]
    summary = summarize(pairs, "guided", 8)
    assert summary["runtime_mean_sec"] == 3.0
    assert summary["found"] == 2 and summary["complete_pairs"] == 0
    assert summary["reduction_mean_pct"] == pytest.approx(100 * (1 - 8 / 56))


def test_pair_level_rejects_disagreeing_repeats():
    with pytest.raises(ValueError, match="outcome"):
        pair_level([_row("a", 1.0), _row("a", 1.0, outcome=INCOMPLETE)])


def test_benchmark_script_writes_runs_and_summaries(tmp_path, monkeypatch):
    script = runpy.run_path(str(ROOT / "scripts" / "benchmark_search.py"))
    main = script["main"]
    (tmp_path / "stale.csv").write_text("old", encoding="utf-8")
    monkeypatch.setitem(main.__globals__, "TABLES", tmp_path)
    main(["--repeats", "2", "--only", "syn-3t-pos-01"])
    assert not (tmp_path / "stale.csv").exists()
    with (tmp_path / "benchmark_runs.csv").open(encoding="utf-8-sig") as handle:
        runs = list(csv.DictReader(handle))
    assert len(runs) == 6 * 2
    assert {row["outcome"] for row in runs if row["method"] == "exhaustive"} == {FOUND}
    with (tmp_path / "summary_all.csv").open(encoding="utf-8-sig") as handle:
        header = next(csv.reader(handle))
    assert header[2:10] == [
        "Phương pháp", "Beam width", "c_guided TB", "Candidate sinh/chấm TB",
        "Runtime TB (s)", "Có nghiệm", "Recall TB", "Cặp hoàn tất",
    ]
    for name in ("summary_synthetic.csv", "summary_heliconius.csv", "summary.md"):
        assert (tmp_path / name).exists()
