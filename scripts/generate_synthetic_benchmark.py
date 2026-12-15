"""Generate the seeded synthetic benchmark: positive and negative tree pairs.

Positive pairs are the two displayed trees of a random normal, time-consistent
source network with one reticulation; the completed exhaustive search must
recover that network. Negative pairs are kept only when the completed
exhaustive search returns no_solution. Labels A-F are placeholders, not
Heliconius species.

Run from the repository root:
    .venv/Scripts/python.exe scripts/generate_synthetic_benchmark.py
"""

from datetime import datetime, timezone
import csv
import json
from pathlib import Path
import platform
import random
import shutil
import subprocess
import sys

from phylo_network.exhaustive import _is_isomorphic_network, exhaustive_search
from phylo_network.io import canonical_topology, parse_newick
from phylo_network.synthetic import (
    canonical_newick,
    plain_newick,
    random_one_reticulation_network,
    random_spr,
    random_tree,
    taxon_labels,
    to_newick,
)


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data" / "simulated" / "benchmark"
GENERATOR_VERSION = 1
MASTER_SEED = 20261215
# (taxa, kind, count). Every pair of distinct 3-taxon trees has a normal
# one-reticulation network, so negative 3-taxon cases do not exist.
PLAN = [
    (3, "positive", 3),
    (4, "positive", 6), (4, "negative_spr1", 3), (4, "negative_random", 3),
    (5, "positive", 6), (5, "negative_spr1", 3), (5, "negative_random", 3),
    (6, "positive", 6), (6, "negative_spr1", 3), (6, "negative_random", 3),
]
MAX_ATTEMPTS = 20_000


def taxa_group(taxa: int) -> str:
    return "3-4 taxa" if taxa <= 4 else "5-6 taxa"


def git_revision() -> str:
    try:
        commit = subprocess.run(
            ["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True, check=True,
        ).stdout.strip()
        dirty = subprocess.run(
            ["git", "status", "--porcelain", "--", "src", "scripts"],
            cwd=ROOT, capture_output=True, text=True, check=True,
        ).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return "unknown"
    return commit + ("+local-changes" if dirty else "")


def _verify_negative(first_text: str, second_text: str) -> dict:
    first, second = parse_newick(first_text), parse_newick(second_text)
    normal = exhaustive_search(first, second, class_mode="normal")
    general = exhaustive_search(first, second, class_mode="general")
    return {
        "normal": normal,
        "record": {
            "method": "exhaustive",
            "class_mode": "normal",
            "status": normal.status,
            "complete": normal.complete,
            "candidates_generated": normal.stats.candidates_generated,
            "unique_solutions": normal.stats.unique_solutions,
            "general_class_status": general.status,
            "general_class_solutions": general.stats.unique_solutions,
        },
    }


def make_positive(taxa: int, case_seed: int) -> dict:
    rng = random.Random(case_seed)
    labels = taxon_labels(taxa)
    network, graph, topologies = random_one_reticulation_network(labels, rng)
    rng.shuffle(topologies)
    first_text, second_text = (plain_newick(topology) for topology in topologies)
    result = exhaustive_search(parse_newick(first_text), parse_newick(second_text))
    recovered = sum(_is_isomorphic_network(solution, graph) for solution in result.solutions)
    if result.status != "found_h1" or not result.complete or recovered != 1:
        raise RuntimeError(
            f"Exhaustive search did not recover the source network (seed {case_seed}): "
            f"status={result.status}, solutions={len(result.solutions)}, recovered={recovered}."
        )
    return {
        "tree_1": first_text,
        "tree_2": second_text,
        "expected_status": "found_h1",
        "ground_truth": "source_network",
        "source_network": network,
        "verification": {
            "method": "exhaustive",
            "class_mode": "normal",
            "status": result.status,
            "complete": result.complete,
            "candidates_generated": result.stats.candidates_generated,
            "unique_solutions": result.stats.unique_solutions,
            "source_network_recovered": True,
        },
    }


def make_negative(taxa: int, kind: str, case_seed: int) -> dict | None:
    rng = random.Random(case_seed)
    labels = taxon_labels(taxa)
    first = random_tree(labels, rng)
    second = random_spr(first, rng) if kind == "negative_spr1" else random_tree(labels, rng)
    if canonical_newick(first) == canonical_newick(second):
        return None
    first_text, second_text = to_newick(first, rng), to_newick(second, rng)
    checked = _verify_negative(first_text, second_text)
    if checked["normal"].status != "no_solution" or not checked["normal"].complete:
        return None
    return {
        "tree_1": first_text,
        "tree_2": second_text,
        "expected_status": "no_solution",
        "ground_truth": "exhaustive_no_solution",
        "source_network": None,
        "verification": checked["record"],
    }


def build_cases() -> list[dict]:
    cases = []
    seen_pairs = set()
    for taxa, kind, count in PLAN:
        stream = random.Random(f"{MASTER_SEED}:{taxa}:{kind}")
        made = 0
        for _ in range(MAX_ATTEMPTS):
            if made == count:
                break
            case_seed = stream.randrange(2**32)
            case = make_positive(taxa, case_seed) if kind == "positive" else make_negative(taxa, kind, case_seed)
            if case is None:
                continue
            key = frozenset(
                canonical_topology(parse_newick(case[name])) for name in ("tree_1", "tree_2")
            )
            if key in seen_pairs:
                continue
            seen_pairs.add(key)
            made += 1
            short = {"positive": "pos", "negative_spr1": "neg-spr1", "negative_random": "neg-rand"}[kind]
            cases.append({
                "case_id": f"syn-{taxa}t-{short}-{made:02d}",
                "dataset": "synthetic",
                "taxa": taxa,
                "taxa_group": taxa_group(taxa),
                "kind": kind,
                "case_seed": case_seed,
                **case,
            })
        if made != count:
            raise RuntimeError(f"Only {made}/{count} cases for {taxa} taxa, {kind}.")
    return cases


def main() -> None:
    cases = build_cases()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    # Replace earlier generated cases; keep hand-written files such as README.
    for old in OUTPUT.glob("syn-*"):
        if old.is_dir():
            shutil.rmtree(old)
    for case in cases:
        folder = OUTPUT / case["case_id"]
        folder.mkdir()
        (folder / "tree_1.nwk").write_text(case["tree_1"] + "\n", encoding="utf-8")
        (folder / "tree_2.nwk").write_text(case["tree_2"] + "\n", encoding="utf-8")
        (folder / "case.json").write_text(
            json.dumps(case, indent=2, ensure_ascii=False) + "\n", encoding="utf-8",
        )
    manifest = {
        "dataset": "synthetic benchmark",
        "description": "Seeded positive/negative tree pairs; labels are placeholders, not Heliconius.",
        "generator": "scripts/generate_synthetic_benchmark.py",
        "generator_version": GENERATOR_VERSION,
        "master_seed": MASTER_SEED,
        "plan": [{"taxa": taxa, "kind": kind, "count": count} for taxa, kind, count in PLAN],
        "generated_at_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "code_revision": git_revision(),
        "python": sys.version.split()[0],
        "platform": platform.platform(),
        "cases": cases,
    }
    (OUTPUT / "manifest.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8",
    )
    with (OUTPUT / "cases.csv").open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow([
            "case_id", "taxa", "taxa_group", "kind", "expected_status", "case_seed",
            "tree_1", "tree_2", "exhaustive_candidates", "general_class_status",
        ])
        for case in cases:
            writer.writerow([
                case["case_id"], case["taxa"], case["taxa_group"], case["kind"],
                case["expected_status"], case["case_seed"], case["tree_1"], case["tree_2"],
                case["verification"]["candidates_generated"],
                case["verification"].get("general_class_status", ""),
            ])
    positives = sum(case["expected_status"] == "found_h1" for case in cases)
    print(f"Wrote {len(cases)} cases ({positives} positive, {len(cases) - positives} negative) to {OUTPUT}")


if __name__ == "__main__":
    main()
