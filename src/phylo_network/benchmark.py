"""Helpers for benchmarking exhaustive and guided search on the same tree pairs.

Outcomes separate three conclusions that must not be conflated:
  found_solution      the method returned at least one validated network;
  proven_no_solution  the method examined its whole candidate space and found none;
  incomplete          nothing was found, but candidates were pruned, so no conclusion.
"""

from collections.abc import Iterable, Sequence
from statistics import mean, median

import networkx as nx

from .exhaustive import SearchResult, _is_isomorphic_network

FOUND = "found_solution"
PROVEN_NONE = "proven_no_solution"
INCOMPLETE = "incomplete"


def classify_outcome(result: SearchResult) -> str:
    if result.solutions:
        return FOUND
    return PROVEN_NONE if result.complete else INCOMPLETE


def matched_truth(truth: Sequence[nx.DiGraph], found: Sequence[nx.DiGraph]) -> int:
    """Number of ground-truth networks found up to label-preserving isomorphism."""
    return sum(any(_is_isomorphic_network(candidate, expected) for candidate in found) for expected in truth)


def solution_recall(truth: Sequence[nx.DiGraph] | None, found: Sequence[nx.DiGraph]) -> float | None:
    """Recall over ground-truth solutions; None when truth is unknown or empty."""
    if not truth:
        return None
    return matched_truth(truth, found) / len(truth)


def solutions_outside_truth(truth: Sequence[nx.DiGraph] | None, found: Sequence[nx.DiGraph]) -> int | None:
    if truth is None:
        return None
    return sum(not any(_is_isomorphic_network(candidate, expected) for expected in truth) for candidate in found)


def conclusion_check(outcome: str, truth_has_solution: bool | None) -> str:
    """Compare a run's conclusion with the ground truth (if any)."""
    if truth_has_solution is None:
        return "no_ground_truth"
    if outcome == INCOMPLETE:
        return "inconclusive"
    if (outcome == FOUND) == truth_has_solution:
        return "correct"
    return "wrong"


def _same(values: Iterable, what: str, key: tuple):
    values = list(values)
    if any(value != values[0] for value in values):
        raise ValueError(f"Repeats disagree on {what} for {key}: {values}")
    return values[0]


def pair_level(rows: Sequence[dict]) -> list[dict]:
    """Collapse repeats: median runtime/memory per (case, method, beam width).

    Search outcomes and candidate counts are deterministic, so repeats must
    agree on them; a disagreement is reported instead of averaged away.
    """
    groups: dict[tuple, list[dict]] = {}
    for row in rows:
        groups.setdefault((row["case_id"], row["method"], row["beam_width"]), []).append(row)
    pairs = []
    for key, runs in groups.items():
        first = runs[0]
        memory = [run["peak_memory_bytes"] for run in runs if run["peak_memory_bytes"] is not None]
        recall = _same((run["recall"] for run in runs), "recall", key)
        pairs.append({
            "case_id": key[0],
            "method": key[1],
            "beam_width": key[2],
            "dataset": first["dataset"],
            "taxa": first["taxa"],
            "taxa_group": first["taxa_group"],
            "truth_status": first["truth_status"],
            "repeats": len(runs),
            "outcome": _same((run["outcome"] for run in runs), "outcome", key),
            "all_complete": all(run["complete"] for run in runs),
            "conclusion": _same((run["conclusion"] for run in runs), "conclusion", key),
            "candidates_generated": _same((run["candidates_generated"] for run in runs), "generated", key),
            "candidates_scored": _same((run["candidates_scored"] for run in runs), "scored", key),
            "candidates_examined": _same((run["candidates_examined"] for run in runs), "examined", key),
            "c_base": first["c_base"],
            "solutions": _same((run["solutions"] for run in runs), "solutions", key),
            "recall": recall,
            "runtime_median_sec": median(run["runtime_sec"] for run in runs),
            "peak_memory_median_bytes": median(memory) if memory else None,
        })
    return pairs


def summarize(pairs: Sequence[dict], method: str, beam_width) -> dict:
    """Aggregate pair-level rows of one configuration (means are over pairs)."""
    chosen = [pair for pair in pairs if pair["method"] == method and pair["beam_width"] == beam_width]
    if not chosen:
        raise ValueError(f"No pairs for {method} beam={beam_width}.")
    recalls = [pair["recall"] for pair in chosen if pair["recall"] is not None]
    memory = [pair["peak_memory_median_bytes"] for pair in chosen if pair["peak_memory_median_bytes"] is not None]
    reductions = [
        100 * (1 - pair["candidates_examined"] / pair["c_base"])
        for pair in chosen if pair["c_base"]
    ]
    return {
        "pairs": len(chosen),
        "c_mean": mean(pair["candidates_examined"] for pair in chosen),
        "generated_mean": mean(pair["candidates_generated"] for pair in chosen),
        "scored_mean": mean(pair["candidates_scored"] for pair in chosen),
        "runtime_mean_sec": mean(pair["runtime_median_sec"] for pair in chosen),
        "found": sum(pair["outcome"] == FOUND for pair in chosen),
        "proven_none": sum(pair["outcome"] == PROVEN_NONE for pair in chosen),
        "incomplete": sum(pair["outcome"] == INCOMPLETE for pair in chosen),
        "recall_mean": mean(recalls) if recalls else None,
        "recall_pairs": len(recalls),
        "complete_pairs": sum(pair["all_complete"] for pair in chosen),
        "wrong_conclusions": sum(pair["conclusion"] == "wrong" for pair in chosen),
        "peak_memory_mean_kib": mean(memory) / 1024 if memory else None,
        "reduction_mean_pct": mean(reductions) if reductions else None,
    }
