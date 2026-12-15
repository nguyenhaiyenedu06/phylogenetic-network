import csv
import time
import tracemalloc
from pathlib import Path

from phylo_network.exhaustive import _is_isomorphic_network, exhaustive_search
from phylo_network.guided import guided_search
from phylo_network.io import parse_newick


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "results" / "tables" / "search_benchmark.csv"
CASES = [
    ("demo-normal", "((A,C),B);", "(A,(B,C));", "normal"),
    ("general-regression", "(A,(B,C));", "((A,B),C);", "general"),
    ("normal-negative", "(((A,B),C),D);", "(((B,C),D),A);", "normal"),
]


def solution_recall(reference, result) -> float:
    if not reference.solutions:
        return 1.0 if not result.solutions else 0.0
    if not result.solutions:
        return 0.0
    matched = sum(
        any(
            _is_isomorphic_network(candidate, reference_solution)
            for reference_solution in reference.solutions
        )
        for candidate in result.solutions
    )
    return matched / len(reference.solutions)


def run_once(first, second, mode, method, beam_width):
    tracemalloc.start()
    started = time.perf_counter()
    if method == "exhaustive":
        result = exhaustive_search(first, second, class_mode=mode)
    else:
        result = guided_search(
            first,
            second,
            class_mode=mode,
            beam_width=beam_width,
        )
    runtime = time.perf_counter() - started
    _, peak_memory = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    return result, runtime, peak_memory


def main() -> None:
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=[
            "case_id",
            "method",
            "mode",
            "beam_width",
            "repeat",
            "status",
            "complete",
            "solutions",
            "candidates_generated",
            "candidates_scored",
            "candidates_examined",
            "branches_pruned",
            "runtime_sec",
            "peak_memory_bytes",
            "solution_recall",
            "generation_sec",
            "scoring_sec",
            "validation_sec",
            "displayed_check_sec",
        ])
        writer.writeheader()

        for case_id, first_text, second_text, mode in CASES:
            first = parse_newick(first_text)
            second = parse_newick(second_text)
            reference = exhaustive_search(first, second, class_mode=mode)

            for method, beam_width in [
                ("exhaustive", None),
                ("guided", 128),
                ("guided", 8),
                ("guided", 1),
            ]:
                for repeat in range(1, 4):
                    result, runtime, peak_memory = run_once(
                        first,
                        second,
                        mode,
                        method,
                        beam_width,
                    )
                    writer.writerow({
                        "case_id": case_id,
                        "method": method,
                        "mode": mode,
                        "beam_width": "" if beam_width is None else beam_width,
                        "repeat": repeat,
                        "status": result.status,
                        "complete": result.complete,
                        "solutions": result.stats.unique_solutions,
                        "candidates_generated": result.stats.candidates_generated,
                        "candidates_scored": result.stats.candidates_scored,
                        "candidates_examined": result.stats.candidates_examined,
                        "branches_pruned": result.stats.branches_pruned,
                        "runtime_sec": f"{runtime:.6f}",
                        "peak_memory_bytes": peak_memory,
                        "solution_recall": f"{solution_recall(reference, result):.3f}",
                        "generation_sec": f"{result.stats.generation_sec:.6f}",
                        "scoring_sec": f"{result.stats.scoring_sec:.6f}",
                        "validation_sec": f"{result.stats.validation_sec:.6f}",
                        "displayed_check_sec": f"{result.stats.displayed_check_sec:.6f}",
                    })

    print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    main()
