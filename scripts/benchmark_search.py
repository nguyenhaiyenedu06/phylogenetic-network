"""Benchmark exhaustive and guided search on the synthetic and Heliconius pairs.

Inputs (create them first):
    scripts/generate_synthetic_benchmark.py -> data/simulated/benchmark/manifest.json
    scripts/prepare_heliconius_pairs.py     -> data/processed/heliconius/selected_pairs.json

Every pair runs exhaustive search and guided search with each beam width,
REPEATS times per configuration. Each repeat makes two calls: one without
tracemalloc for runtime, one with tracemalloc for peak Python memory. The
summaries take the median runtime of the repeats per pair, then the mean
over pairs. Old files in docs/results/tables are deleted before writing.

Run from the repository root:
    .venv/Scripts/python.exe scripts/benchmark_search.py
    .venv/Scripts/python.exe scripts/benchmark_search.py --repeats 1 --only syn-3t  (quick check)
"""

import argparse
import csv
from datetime import datetime, timezone
import gc
import json
from pathlib import Path
import platform
import subprocess
import sys

from phylo_network.benchmark import (
    FOUND,
    classify_outcome,
    conclusion_check,
    pair_level,
    solution_recall,
    solutions_outside_truth,
    summarize,
)
from phylo_network.exhaustive import _is_isomorphic_network, exhaustive_search
from phylo_network.guided import guided_search
from phylo_network.io import network_from_dict, parse_newick


ROOT = Path(__file__).resolve().parents[1]
SYNTHETIC = ROOT / "data" / "simulated" / "benchmark" / "manifest.json"
HELICONIUS = ROOT / "data" / "processed" / "heliconius" / "selected_pairs.json"
RESULTS = ROOT / "docs" / "results"
TABLES = RESULTS / "tables"
BEAM_WIDTHS = (1, 8, 16, 64, 128)
CONFIGS = [("exhaustive", None)] + [("guided", width) for width in BEAM_WIDTHS]
REPEATS = 3
CLASS_MODE = "normal"

RUN_FIELDS = [
    "dataset", "case_id", "taxa", "taxa_group", "kind", "truth_status", "truth_solutions",
    "method", "beam_width", "repeat", "status", "outcome", "complete", "conclusion",
    "optimal_h", "solutions", "recall", "solutions_outside_truth",
    "candidates_generated", "candidates_scored", "candidates_examined", "c_base", "branches_pruned",
    "runtime_sec", "runtime_traced_sec", "peak_memory_bytes",
    "generation_sec", "scoring_sec", "validation_sec", "displayed_check_sec",
]
SUMMARY_FIELDS = [
    "Nhóm dữ liệu", "Số cặp",
    "Phương pháp", "Beam width", "c_guided TB", "Candidate sinh/chấm TB", "Runtime TB (s)",
    "Có nghiệm", "Recall TB", "Cặp hoàn tất",
    "Chứng minh không nghiệm", "Chưa kết luận", "Kết luận sai", "Số cặp tính recall",
    "Candidate sinh TB", "Candidate chấm TB", "Giảm ứng viên TB (%)", "Peak memory TB (KiB)",
]


def git_revision() -> str:
    try:
        commit = subprocess.run(
            ["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True, check=True,
        ).stdout.strip()
        dirty = subprocess.run(
            ["git", "status", "--porcelain", "--", "src", "scripts", "data"],
            cwd=ROOT, capture_output=True, text=True, check=True,
        ).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return "unknown"
    return commit + ("+local-changes" if dirty else "")


def load_cases() -> list[dict]:
    missing = [path for path in (SYNTHETIC, HELICONIUS) if not path.exists()]
    if missing:
        raise SystemExit(f"Missing inputs {missing}; run the data scripts listed in this file's docstring.")
    cases = []
    for case in json.loads(SYNTHETIC.read_text(encoding="utf-8"))["cases"]:
        cases.append({
            **case,
            "source_graph": network_from_dict(case["source_network"]) if case["source_network"] else None,
        })
    for pair in json.loads(HELICONIUS.read_text(encoding="utf-8"))["pairs"]:
        cases.append({
            **pair,
            "taxa_group": "Heliconius (6 taxa)",
            "kind": "published_pair",
            "source_graph": None,
        })
    return cases


def ground_truth(case: dict, first, second) -> tuple[list | None, str, int]:
    """Truth networks (None if undetermined), its description and C_base.

    Synthetic positives: the source network, which the completed exhaustive
    search must recover. Synthetic negatives and Heliconius pairs: the result
    of a completed exhaustive search. Guided search never defines the truth.
    """
    reference = exhaustive_search(first, second, class_mode=CLASS_MODE, trace_memory=False)
    c_base = reference.stats.candidates_examined
    if not reference.complete:
        return None, "unknown", c_base
    if case["dataset"] == "synthetic":
        if case["expected_status"] != reference.status:
            raise RuntimeError(f"{case['case_id']}: expected {case['expected_status']}, exhaustive gave {reference.status}.")
        if case["source_graph"] is not None:
            if not any(_is_isomorphic_network(case["source_graph"], s) for s in reference.solutions):
                raise RuntimeError(f"{case['case_id']}: exhaustive search lost the source network.")
            return [case["source_graph"]], "has_solution", c_base
        return [], "no_solution", c_base
    return list(reference.solutions), ("has_solution" if reference.solutions else "no_solution"), c_base


def run_search(method: str, beam_width, first, second, trace_memory: bool):
    gc.collect()
    if method == "exhaustive":
        return exhaustive_search(first, second, class_mode=CLASS_MODE, trace_memory=trace_memory)
    return guided_search(first, second, class_mode=CLASS_MODE, beam_width=beam_width, trace_memory=trace_memory)


def benchmark(cases: list[dict], repeats: int) -> list[dict]:
    rows = []
    for number, case in enumerate(cases, start=1):
        first, second = parse_newick(case["tree_1"]), parse_newick(case["tree_2"])
        truth, truth_status, c_base = ground_truth(case, first, second)
        truth_has_solution = None if truth is None else bool(truth)
        print(f"[{number}/{len(cases)}] {case['case_id']}: truth={truth_status}", flush=True)
        for method, beam_width in CONFIGS:
            for repeat in range(1, repeats + 1):
                timed = run_search(method, beam_width, first, second, trace_memory=False)
                traced = run_search(method, beam_width, first, second, trace_memory=True)
                if (timed.status, len(timed.solutions)) != (traced.status, len(traced.solutions)):
                    raise RuntimeError(f"{case['case_id']}: traced and untraced runs disagree.")
                outcome = classify_outcome(timed)
                stats = timed.stats
                recall = solution_recall(truth, timed.solutions)
                rows.append({
                    "dataset": case["dataset"],
                    "case_id": case["case_id"],
                    "taxa": case["taxa"],
                    "taxa_group": case["taxa_group"],
                    "kind": case["kind"],
                    "truth_status": truth_status,
                    "truth_solutions": None if truth is None else len(truth),
                    "method": method,
                    "beam_width": beam_width,
                    "repeat": repeat,
                    "status": timed.status,
                    "outcome": outcome,
                    "complete": timed.complete,
                    "conclusion": conclusion_check(outcome, truth_has_solution),
                    "optimal_h": timed.optimal_h,
                    "solutions": len(timed.solutions),
                    "recall": recall,
                    "solutions_outside_truth": solutions_outside_truth(truth, timed.solutions),
                    "candidates_generated": stats.candidates_generated,
                    "candidates_scored": stats.candidates_scored,
                    "candidates_examined": stats.candidates_examined,
                    "c_base": c_base,
                    "branches_pruned": stats.branches_pruned,
                    "runtime_sec": stats.runtime_sec,
                    "runtime_traced_sec": traced.stats.runtime_sec,
                    "peak_memory_bytes": traced.stats.peak_memory_bytes,
                    "generation_sec": stats.generation_sec,
                    "scoring_sec": stats.scoring_sec,
                    "validation_sec": stats.validation_sec,
                    "displayed_check_sec": stats.displayed_check_sec,
                })
    return rows


def _fmt(value, digits: int = 3):
    if value is None:
        return ""
    if isinstance(value, float):
        return f"{value:.{digits}f}"
    return value


def summary_rows(pairs: list[dict], groups: list[tuple[str, callable]]) -> list[dict]:
    rows = []
    for name, keep in groups:
        selected = [pair for pair in pairs if keep(pair)]
        if not selected:
            continue
        for method, beam_width in CONFIGS:
            item = summarize(selected, method, beam_width)
            scored = "—" if method == "exhaustive" else f"{item['scored_mean']:.1f}"
            rows.append({
                "Nhóm dữ liệu": name,
                "Số cặp": item["pairs"],
                "Phương pháp": "Exhaustive" if method == "exhaustive" else "Guided",
                "Beam width": "—" if beam_width is None else beam_width,
                "c_guided TB": _fmt(float(item["c_mean"]), 1),
                "Candidate sinh/chấm TB": f"{item['generated_mean']:.1f} / {scored}",
                "Runtime TB (s)": _fmt(item["runtime_mean_sec"], 4),
                "Có nghiệm": item["found"],
                "Recall TB": _fmt(item["recall_mean"], 3),
                "Cặp hoàn tất": item["complete_pairs"],
                "Chứng minh không nghiệm": item["proven_none"],
                "Chưa kết luận": item["incomplete"],
                "Kết luận sai": item["wrong_conclusions"],
                "Số cặp tính recall": item["recall_pairs"],
                "Candidate sinh TB": _fmt(float(item["generated_mean"]), 1),
                "Candidate chấm TB": _fmt(float(item["scored_mean"]), 1),
                "Giảm ứng viên TB (%)": _fmt(item["reduction_mean_pct"], 1),
                "Peak memory TB (KiB)": _fmt(item["peak_memory_mean_kib"], 1),
            })
    return rows


def write_csv(path: Path, rows: list[dict], fields: list[str]) -> None:
    # utf-8-sig so spreadsheet programs show the Vietnamese headers correctly.
    with path.open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        for row in rows:
            writer.writerow({field: _fmt(row.get(field), 6) for field in fields})


def markdown_table(rows: list[dict], fields: list[str]) -> str:
    lines = ["| " + " | ".join(fields) + " |", "|" + "---|" * len(fields)]
    for row in rows:
        lines.append("| " + " | ".join(str(row[field]) for field in fields) + " |")
    return "\n".join(lines)


def main(argv=None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--repeats", type=int, default=REPEATS, help="Repeats per configuration (default 3).")
    parser.add_argument("--only", help="Run only cases whose id starts with this prefix (quick checks).")
    args = parser.parse_args(argv)
    if args.repeats < 1:
        parser.error("--repeats must be positive.")

    cases = load_cases()
    if args.only:
        cases = [case for case in cases if case["case_id"].startswith(args.only)]
        if not cases:
            parser.error(f"No case id starts with {args.only!r}.")
    started = datetime.now(timezone.utc)
    rows = benchmark(cases, args.repeats)
    pairs = pair_level(rows)

    TABLES.mkdir(parents=True, exist_ok=True)
    for old in TABLES.iterdir():
        if old.is_file():
            old.unlink()
    write_csv(TABLES / "benchmark_runs.csv", rows, RUN_FIELDS)

    synthetic_groups = [
        ("Synthetic – tất cả", lambda p: p["dataset"] == "synthetic"),
        ("Synthetic 3–4 taxa", lambda p: p["dataset"] == "synthetic" and p["taxa"] <= 4),
        ("Synthetic 5–6 taxa", lambda p: p["dataset"] == "synthetic" and p["taxa"] >= 5),
        ("Synthetic – ca có nghiệm", lambda p: p["dataset"] == "synthetic" and p["truth_status"] == "has_solution"),
        ("Synthetic – ca không nghiệm", lambda p: p["dataset"] == "synthetic" and p["truth_status"] == "no_solution"),
    ]
    heliconius_groups = [("Heliconius", lambda p: p["dataset"] == "heliconius")]
    all_groups = [
        ("Synthetic", lambda p: p["dataset"] == "synthetic"),
        ("Heliconius", lambda p: p["dataset"] == "heliconius"),
        ("Tất cả", lambda p: True),
    ]
    summaries = {
        "summary_synthetic.csv": summary_rows(pairs, synthetic_groups),
        "summary_heliconius.csv": summary_rows(pairs, heliconius_groups),
        "summary_all.csv": summary_rows(pairs, all_groups),
    }
    for name, summary in summaries.items():
        write_csv(TABLES / name, summary, SUMMARY_FIELDS)

    metadata = {
        "started_at_utc": started.isoformat(timespec="seconds"),
        "finished_at_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "code_revision": git_revision(),
        "python": sys.version.split()[0],
        "platform": platform.platform(),
        "processor": platform.processor(),
        "class_mode": CLASS_MODE,
        "configs": [{"method": method, "beam_width": width} for method, width in CONFIGS],
        "repeats": args.repeats,
        "case_filter": args.only,
        "cases": {
            "synthetic": sum(case["dataset"] == "synthetic" for case in cases),
            "heliconius": sum(case["dataset"] == "heliconius" for case in cases),
        },
        "inputs": [str(SYNTHETIC.relative_to(ROOT)), str(HELICONIUS.relative_to(ROOT))],
        "runtime": "SearchStats.runtime_sec of an untraced call (tracemalloc off): search only, after input validation.",
        "peak_memory": "tracemalloc peak of a separate traced call; Python allocations only, not process RSS.",
        "aggregation": "median of repeats per pair, then mean over pairs.",
    }
    (TABLES / "benchmark_metadata.json").write_text(
        json.dumps(metadata, indent=2, ensure_ascii=False) + "\n", encoding="utf-8",
    )
    shown = SUMMARY_FIELDS[:10]
    report = [
        "# Kết quả benchmark (tự sinh)",
        "",
        f"Sinh bởi `scripts/benchmark_search.py` lúc {metadata['finished_at_utc']} (UTC), "
        f"revision `{metadata['code_revision']}`, Python {metadata['python']}, {metadata['platform']}. "
        f"{args.repeats} lần chạy mỗi cấu hình. Đầy đủ cột: xem các tệp CSV cùng thư mục.",
    ]
    for name, summary in summaries.items():
        report += ["", f"## {name}", "", markdown_table(summary, shown)]
    (TABLES / "summary.md").write_text("\n".join(report) + "\n", encoding="utf-8")
    found = sum(row["outcome"] == FOUND for row in rows)
    print(f"Wrote {len(rows)} runs ({found} with a solution) and summaries to {TABLES}")


if __name__ == "__main__":
    main()
