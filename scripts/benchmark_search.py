"""Benchmark exhaustive search and guided search on the same tree pairs.

Pairs (built in memory, nothing is written to data/):
  * Synthetic, seeded (master seed 20261215): 39 pairs on 3-6 taxa, grouped
    3-4 and 5-6 taxa. Positives are the two displayed trees of a random normal,
    time-consistent source network with one reticulation; the completed
    exhaustive search must recover that network. Negatives are kept only when
    a completed exhaustive search returns no_solution.
  * Heliconius: published BPP MAP species trees from supplementary tables S6/S7
    (data/raw/heliconius/supplement/tables.xlsx, checked against the download
    manifest's SHA-256); 10 pairs chosen for topology diversity, starting with
    tree i vs tree ii.

Configurations: exhaustive, and guided with beam width 1, 8, 16, 64, 128;
each runs 3 times per pair. Runtime comes from a call without tracemalloc
(the package's search body), peak memory from a separate traced call.
Summaries take the median runtime of the repeats per pair, then the mean
over pairs; recall uses pairs whose ground truth is determined.

Outputs (old files in that folder are deleted first):
    docs/results/tables/benchmark_runs.csv      one row per run, incl. the pair list
    docs/results/tables/summary_synthetic.csv
    docs/results/tables/summary_heliconius.csv
    docs/results/tables/summary_all.csv

This script no longer writes the older results/tables/search_benchmark.csv.

Run from the repository root:
    .venv/Scripts/python.exe scripts/benchmark_search.py
    .venv/Scripts/python.exe scripts/benchmark_search.py --repeats 1 --only syn-4t   (quick check)
"""

import argparse
from collections import defaultdict
import csv
import gc
import hashlib
from itertools import combinations
import json
from math import comb
from pathlib import Path
import posixpath
import random
import re
from statistics import mean, median
import time
import xml.etree.ElementTree as ET
import zipfile

from phylo_network.displayed import displayed_trees
from phylo_network.exhaustive import (
    SearchStats,
    _is_isomorphic_network,
    _search_validated,
    exhaustive_search,
)
from phylo_network.guided import _guided_search_validated, _nontrivial_clusters, guided_search
from phylo_network.io import canonical_topology, network_from_dict, parse_newick, validate_tree
from phylo_network.validators import validate_network

ROOT = Path(__file__).resolve().parents[1]
BEAM_WIDTHS = (1, 8, 16, 64, 128)
CONFIGS = [("exhaustive", None)] + [("guided", width) for width in BEAM_WIDTHS]
CLASS_MODE = "normal"
FOUND, PROVEN_NONE, INCOMPLETE = "found_solution", "proven_no_solution", "incomplete"

# --------------------------------------------------------------------------- synthetic data
MASTER_SEED = 20261215
PLAN = [  # (taxa, kind, count); no 3-taxon negative exists
    (3, "positive", 3),
    (4, "positive", 6), (4, "negative_spr1", 3), (4, "negative_random", 3),
    (5, "positive", 6), (5, "negative_spr1", 3), (5, "negative_random", 3),
    (6, "positive", 6), (6, "negative_spr1", 3), (6, "negative_random", 3),
]


def taxon_labels(count):
    return [chr(ord("A") + index) for index in range(count)]


def _preorder(tree):
    nodes = [tree]
    if isinstance(tree, tuple):
        for child in tree:
            nodes.extend(_preorder(child))
    return nodes


def _replace_at(tree, index, replace):
    counter = -1

    def walk(node):
        nonlocal counter
        counter += 1
        if counter == index:
            return replace(node)
        if isinstance(node, tuple):
            return tuple(walk(child) for child in node)
        return node

    return walk(tree)


def random_tree(labels, rng):
    """Uniform rooted binary topology by random attachment on every edge incl. the root stem."""
    order = list(labels)
    rng.shuffle(order)
    tree = (order[0], order[1])
    for label in order[2:]:
        target = rng.randrange(len(_preorder(tree)))
        tree = _replace_at(tree, target, lambda node, new=label: (node, new))
    return tree


def _remove_at(tree, index):
    pruned = []
    counter = -1

    def walk(node):
        nonlocal counter
        counter += 1
        if counter == index:
            pruned.append(node)
            return None
        if not isinstance(node, tuple):
            return node
        kept = [child for child in (walk(child) for child in node) if child is not None]
        return kept[0] if len(kept) == 1 else tuple(kept)

    remainder = walk(tree)
    return remainder, pruned[0]


def to_newick(tree, rng=None):
    def encode(node):
        if not isinstance(node, tuple):
            return node
        children = [encode(child) for child in node]
        if rng is not None:
            rng.shuffle(children)
        return "(" + ",".join(children) + ")"

    return encode(tree) + ";"


def canonical_newick(tree):
    return canonical_topology(parse_newick(to_newick(tree)))


def random_spr(tree, rng):
    original = canonical_newick(tree)
    for _ in range(1000):
        remainder, subtree = _remove_at(tree, rng.randrange(1, len(_preorder(tree))))
        target = rng.randrange(len(_preorder(remainder)))
        moved = _replace_at(remainder, target, lambda node, s=subtree: (node, s))
        if canonical_newick(moved) != original:
            return moved
    raise RuntimeError("No topology-changing SPR move found.")


def _tree_edges(tree):
    edges, labels, counter = [], {}, 0

    def walk(node):
        nonlocal counter
        if not isinstance(node, tuple):
            labels[node] = node
            return node
        node_id = f"v{counter}"
        counter += 1
        for child in node:
            edges.append((node_id, walk(child)))
        return node_id

    return walk(tree), edges, labels


def random_network(labels, rng, max_attempts=10_000):
    """Random tree + one edge (donor u on a tree edge or the root stem, hybrid h on another tree edge),
    kept only if validate_network accepts it (normal, time-consistent, h = 1) and it displays two trees."""
    for _ in range(max_attempts):
        old_root, edges, leaf_labels = _tree_edges(random_tree(labels, rng))
        stem = ("rho", old_root)
        donor = rng.choice([stem, *edges])
        hybrid = rng.choice([edge for edge in edges if edge != donor])
        new_edges = [edge for edge in [stem, *edges] if edge not in (donor, hybrid)]
        new_edges += [(donor[0], "u"), ("u", donor[1]), (hybrid[0], "h"), ("h", hybrid[1]), ("u", "h")]
        root_edge = next(edge for edge in new_edges if edge[0] == "rho")
        new_edges.remove(root_edge)
        nodes = sorted({node for edge in new_edges for node in edge})
        data = {"root": root_edge[1], "nodes": nodes, "edges": [list(e) for e in sorted(new_edges)],
                "leaf_labels": dict(sorted(leaf_labels.items()))}
        try:
            graph = network_from_dict(data)
            validate_network(graph, expected_labels=labels)
        except ValueError:
            continue
        topologies = list(displayed_trees(graph))
        if len(topologies) == 2:
            return graph, topologies
    raise RuntimeError("No valid network found.")


def make_positive(taxa, seed):
    rng = random.Random(seed)
    graph, topologies = random_network(taxon_labels(taxa), rng)
    rng.shuffle(topologies)
    first, second = (topology.replace("'", "") for topology in topologies)
    result = exhaustive_search(parse_newick(first), parse_newick(second))
    if result.status != "found_h1" or [_is_isomorphic_network(s, graph) for s in result.solutions] != [True]:
        raise RuntimeError(f"Exhaustive search did not recover the source network (seed {seed}).")
    return {"tree_1": first, "tree_2": second, "expected_status": "found_h1", "source_graph": graph}


def make_negative(taxa, kind, seed):
    rng = random.Random(seed)
    first = random_tree(taxon_labels(taxa), rng)
    second = random_spr(first, rng) if kind == "negative_spr1" else random_tree(taxon_labels(taxa), rng)
    if canonical_newick(first) == canonical_newick(second):
        return None
    first_text, second_text = to_newick(first, rng), to_newick(second, rng)
    result = exhaustive_search(parse_newick(first_text), parse_newick(second_text))
    if result.status != "no_solution" or not result.complete:
        return None  # a negative is accepted only from a completed exhaustive search
    return {"tree_1": first_text, "tree_2": second_text, "expected_status": "no_solution", "source_graph": None}


def synthetic_cases():
    cases, seen = [], set()
    for taxa, kind, count in PLAN:
        stream = random.Random(f"{MASTER_SEED}:{taxa}:{kind}")
        made = 0
        for _ in range(20_000):
            if made == count:
                break
            seed = stream.randrange(2**32)
            case = make_positive(taxa, seed) if kind == "positive" else make_negative(taxa, kind, seed)
            if case is None:
                continue
            key = frozenset(canonical_topology(parse_newick(case[name])) for name in ("tree_1", "tree_2"))
            if key in seen:
                continue
            seen.add(key)
            made += 1
            short = {"positive": "pos", "negative_spr1": "neg-spr1", "negative_random": "neg-rand"}[kind]
            cases.append({
                "case_id": f"syn-{taxa}t-{short}-{made:02d}", "dataset": "synthetic", "taxa": taxa,
                "taxa_group": "3-4 taxa" if taxa <= 4 else "5-6 taxa", "kind": kind,
                "pair_source": f"seed {seed} (master {MASTER_SEED})", **case,
            })
        if made != count:
            raise RuntimeError(f"Only {made}/{count} cases for {taxa} taxa, {kind}.")
    return cases


# --------------------------------------------------------------------------- Heliconius data
SHEETS = {"S6-msc-a01-b100": "b100", "S7-msc-a01-b200": "b200"}
ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"]
TAXA = {"Dem", "Sar", "Era", "Him", "Sia", "Tel"}
_MAIN = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
_REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
_PKG = "{http://schemas.openxmlformats.org/package/2006/relationships}"


def read_xlsx(path):
    def column(reference):
        index = 0
        for letter in re.match(r"[A-Z]+", reference).group(0):
            index = index * 26 + ord(letter) - 64
        return index - 1

    with zipfile.ZipFile(path) as archive:
        shared = []
        for item in ET.fromstring(archive.read("xl/sharedStrings.xml")).findall(f"{_MAIN}si"):
            shared.append("".join(t.text or "" for t in item.iter(f"{_MAIN}t")))
        targets = {rel.get("Id"): rel.get("Target") for rel in
                   ET.fromstring(archive.read("xl/_rels/workbook.xml.rels")).findall(f"{_PKG}Relationship")}
        sheets = {}
        for sheet in ET.fromstring(archive.read("xl/workbook.xml")).find(f"{_MAIN}sheets"):
            target = targets[sheet.get(f"{_REL}id")]
            member = target.lstrip("/") if target.startswith("/") else posixpath.join("xl", target)
            rows = []
            for row in ET.fromstring(archive.read(member)).iter(f"{_MAIN}row"):
                values = {}
                for cell in row.findall(f"{_MAIN}c"):
                    raw = cell.find(f"{_MAIN}v")
                    if raw is None:
                        value = None
                    elif cell.get("t") == "s":
                        value = shared[int(raw.text)]
                    elif cell.get("t") in ("str", "e"):
                        value = raw.text
                    else:
                        number = float(raw.text)
                        value = int(number) if number.is_integer() else number
                    values[column(cell.get("r"))] = value
                rows.append([values.get(i) for i in range(max(values, default=-1) + 1)])
            sheets[sheet.get("name")] = rows
    return sheets


def heliconius_cases(repo, target=10):
    raw = repo / "data" / "raw" / "heliconius"
    tables = raw / "supplement" / "tables.xlsx"
    manifest = json.loads((raw / "download_manifest.json").read_text(encoding="utf-8"))
    expected = next(f["sha256"] for f in manifest["files"] if f["path"] == "supplement/tables.xlsx")
    if hashlib.sha256(tables.read_bytes()).hexdigest() != expected:
        raise RuntimeError("tables.xlsx does not match download_manifest.json; re-run the downloader.")
    sheets = read_xlsx(tables)
    trees, stats = {}, {}
    for sheet, dataset in SHEETS.items():
        rows = [r + [None] * 9 for r in sheets[sheet][1:] if any(v is not None for v in r)]
        per_topology = defaultdict(int)
        for row in rows:
            tree = parse_newick(row[2])
            if validate_tree(tree) != TAXA:
                raise RuntimeError(f"Unexpected taxa: {row[2]}")
            index = int(row[3])
            entry = trees.setdefault(index, {"newick": row[2].strip(), "canonical": canonical_topology(tree),
                                             "b100": 0, "b200": 0})
            if entry["canonical"] != canonical_topology(tree):
                raise RuntimeError(f"Tree index {index} has two topologies.")
            entry[dataset] += int(row[4])
            per_topology[index] += int(row[4])
        blocks = sum(per_topology.values())
        stats[dataset] = {"rows": len(rows), "block_trees": blocks, "topologies": len(per_topology),
                          "block_pairs_same_taxa": comb(blocks, 2),
                          "block_pairs_different_topology": comb(blocks, 2) - sum(comb(n, 2) for n in per_topology.values())}
    pairs = []
    for a, b in combinations(sorted(trees), 2):
        rf = len(_nontrivial_clusters(parse_newick(trees[a]["newick"])) ^ _nontrivial_clusters(parse_newick(trees[b]["newick"])))
        pairs.append({"a": a, "b": b, "rf": rf, "support": min(trees[a]["b100"], trees[b]["b100"])})
    stats["topologies_total"] = len(trees)
    stats["topology_pairs_same_taxa"] = len(pairs)
    # Greedy diversity: start with tree i vs ii (proposal pair), then pairs covering unused
    # topologies, then the least represented RF distance, then block support, then larger RF.
    chosen = [next(p for p in pairs if (p["a"], p["b"]) == (1, 2))]
    covered, counts = {1, 2}, defaultdict(int, {chosen[0]["rf"]: 1})
    remaining = [p for p in pairs if p is not chosen[0]]
    while len(chosen) < target:
        best = min(remaining, key=lambda p: (-len({p["a"], p["b"]} - covered), counts[p["rf"]],
                                             -p["support"], -p["rf"], p["a"], p["b"]))
        chosen.append(best)
        covered |= {best["a"], best["b"]}
        counts[best["rf"]] += 1
        remaining.remove(best)
    cases = []
    for p in chosen:
        first, second = trees[p["a"]], trees[p["b"]]
        cases.append({
            "case_id": f"hel-{ROMAN[p['a'] - 1]}-{ROMAN[p['b'] - 1]}", "dataset": "heliconius", "taxa": 6,
            "taxa_group": "Heliconius 6 taxa", "kind": f"published pair, RF {p['rf']}",
            "pair_source": f"tables.xlsx S6/S7 tree {ROMAN[p['a'] - 1]} vs {ROMAN[p['b'] - 1]} (Figure 2 indices)",
            "tree_1": first["newick"], "tree_2": second["newick"], "expected_status": None, "source_graph": None,
        })
    return cases, stats


# --------------------------------------------------------------------------- benchmark
def classify(result):
    if result.solutions:
        return FOUND
    return PROVEN_NONE if result.complete else INCOMPLETE


def timed_search(method, beam_width, first, second, labels):
    """Untraced run of the package's own search body (what runtime_sec measures, without tracemalloc)."""
    gc.collect()
    stats = SearchStats(method=method, class_mode=CLASS_MODE)
    started = time.perf_counter()
    if method == "exhaustive":
        result = _search_validated(first, second, labels, stats)
    else:
        result = _guided_search_validated(first, second, labels, stats, beam_width)
    stats.runtime_sec = time.perf_counter() - started
    return result


def traced_search(method, beam_width, first, second):
    gc.collect()
    if method == "exhaustive":
        return exhaustive_search(first, second, class_mode=CLASS_MODE)
    return guided_search(first, second, class_mode=CLASS_MODE, beam_width=beam_width)


def examined(method, result):
    # exhaustive_search validates every generated candidate but leaves candidates_examined at 0.
    return result.stats.candidates_generated if method == "exhaustive" else result.stats.candidates_examined


def run(cases, repeats):
    rows = []
    for number, case in enumerate(cases, 1):
        first, second = parse_newick(case["tree_1"]), parse_newick(case["tree_2"])
        labels = validate_tree(first)
        reference = exhaustive_search(first, second, class_mode=CLASS_MODE)
        c_base = reference.stats.candidates_generated
        if not reference.complete:
            truth = None
        elif case["source_graph"] is not None:
            if not any(_is_isomorphic_network(case["source_graph"], s) for s in reference.solutions):
                raise RuntimeError(f"{case['case_id']}: exhaustive search lost the source network.")
            truth = [case["source_graph"]]
        else:
            if case["expected_status"] and case["expected_status"] != reference.status:
                raise RuntimeError(f"{case['case_id']}: expected {case['expected_status']}, got {reference.status}.")
            truth = list(reference.solutions)
        truth_status = "unknown" if truth is None else ("has_solution" if truth else "no_solution")
        print(f"[{number}/{len(cases)}] {case['case_id']}: {truth_status}", flush=True)
        for method, width in CONFIGS:
            for repeat in range(1, repeats + 1):
                result = timed_search(method, width, first, second, labels)
                traced = traced_search(method, width, first, second)
                if (result.status, len(result.solutions)) != (traced.status, len(traced.solutions)):
                    raise RuntimeError(f"{case['case_id']}: traced and untraced runs disagree.")
                outcome = classify(result)
                recall = None
                outside = None
                if truth is not None:
                    outside = sum(not any(_is_isomorphic_network(s, t) for t in truth) for s in result.solutions)
                    if truth:
                        recall = sum(any(_is_isomorphic_network(s, t) for s in result.solutions) for t in truth) / len(truth)
                if truth is None:
                    conclusion = "no_ground_truth"
                elif outcome == INCOMPLETE:
                    conclusion = "inconclusive"
                else:
                    conclusion = "correct" if (outcome == FOUND) == bool(truth) else "wrong"
                stats = result.stats
                rows.append({
                    "dataset": case["dataset"], "case_id": case["case_id"], "taxa": case["taxa"],
                    "taxa_group": case["taxa_group"], "kind": case["kind"], "pair_source": case["pair_source"],
                    "tree_1": case["tree_1"], "tree_2": case["tree_2"],
                    "truth_status": truth_status, "truth_solutions": None if truth is None else len(truth),
                    "method": method, "beam_width": width, "repeat": repeat,
                    "status": result.status, "outcome": outcome, "complete": result.complete,
                    "conclusion": conclusion, "optimal_h": result.optimal_h, "solutions": len(result.solutions),
                    "recall": recall, "solutions_outside_truth": outside,
                    "candidates_generated": stats.candidates_generated, "candidates_scored": stats.candidates_scored,
                    "candidates_examined": examined(method, result),
                    "c_guided": stats.candidates_examined if method == "guided" else None,
                    "c_base": c_base, "branches_pruned": stats.branches_pruned,
                    "runtime_sec": stats.runtime_sec, "runtime_traced_sec": traced.stats.runtime_sec,
                    "peak_memory_bytes": traced.stats.peak_memory_bytes,
                    "generation_sec": stats.generation_sec, "scoring_sec": stats.scoring_sec,
                    "validation_sec": stats.validation_sec, "displayed_check_sec": stats.displayed_check_sec,
                })
    return rows


def same(values, what, key):
    values = list(values)
    if any(v != values[0] for v in values):
        raise RuntimeError(f"Repeats disagree on {what} for {key}: {values}")
    return values[0]


def pair_level(rows):
    groups = defaultdict(list)
    for row in rows:
        groups[(row["case_id"], row["method"], row["beam_width"])].append(row)
    pairs = []
    for key, runs in groups.items():
        first = runs[0]
        pairs.append({
            "case_id": key[0], "method": key[1], "beam_width": key[2], "dataset": first["dataset"],
            "taxa": first["taxa"], "truth_status": first["truth_status"],
            "outcome": same((r["outcome"] for r in runs), "outcome", key),
            "all_complete": all(r["complete"] for r in runs),
            "conclusion": same((r["conclusion"] for r in runs), "conclusion", key),
            "generated": same((r["candidates_generated"] for r in runs), "generated", key),
            "scored": same((r["candidates_scored"] for r in runs), "scored", key),
            "examined": same((r["candidates_examined"] for r in runs), "examined", key),
            "c_base": first["c_base"], "recall": same((r["recall"] for r in runs), "recall", key),
            "runtime": median(r["runtime_sec"] for r in runs),
            "memory": median(r["peak_memory_bytes"] for r in runs),
        })
    return pairs


SUMMARY_FIELDS = [
    "Nhóm dữ liệu", "Số cặp",
    "Phương pháp", "Beam width", "c_guided TB", "Candidate sinh/chấm TB", "Runtime TB (s)",
    "Có nghiệm", "Recall TB", "Cặp hoàn tất",
    "Chứng minh không nghiệm", "Chưa kết luận", "Kết luận sai", "Số cặp tính recall",
    "Giảm ứng viên TB (%)", "Peak memory TB (KiB)",
]


def summary(pairs, groups):
    out = []
    for name, keep in groups:
        selected = [p for p in pairs if keep(p)]
        if not selected:
            continue
        for method, width in CONFIGS:
            ps = [p for p in selected if p["method"] == method and p["beam_width"] == width]
            recalls = [p["recall"] for p in ps if p["recall"] is not None]
            out.append({
                "Nhóm dữ liệu": name, "Số cặp": len(ps),
                "Phương pháp": "Exhaustive" if method == "exhaustive" else "Guided",
                "Beam width": "—" if width is None else width,
                "c_guided TB": f"{mean(p['examined'] for p in ps):.1f}",
                "Candidate sinh/chấm TB": f"{mean(p['generated'] for p in ps):.1f} / "
                                          + ("—" if method == "exhaustive" else f"{mean(p['scored'] for p in ps):.1f}"),
                "Runtime TB (s)": f"{mean(p['runtime'] for p in ps):.4f}",
                "Có nghiệm": sum(p["outcome"] == FOUND for p in ps),
                "Recall TB": f"{mean(recalls):.3f}" if recalls else "",
                "Cặp hoàn tất": sum(p["all_complete"] for p in ps),
                "Chứng minh không nghiệm": sum(p["outcome"] == PROVEN_NONE for p in ps),
                "Chưa kết luận": sum(p["outcome"] == INCOMPLETE for p in ps),
                "Kết luận sai": sum(p["conclusion"] == "wrong" for p in ps),
                "Số cặp tính recall": len(recalls),
                "Giảm ứng viên TB (%)": f"{mean(100 * (1 - p['examined'] / p['c_base']) for p in ps):.1f}",
                "Peak memory TB (KiB)": f"{mean(p['memory'] for p in ps) / 1024:.1f}",
            })
    return out


def write_csv(path, rows, fields):
    def fmt(value):
        if value is None:
            return ""
        return f"{value:.6f}" if isinstance(value, float) else value

    with path.open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        for row in rows:
            writer.writerow({field: fmt(row.get(field)) for field in fields})


RUN_FIELDS = [
    "dataset", "case_id", "taxa", "taxa_group", "kind", "pair_source", "tree_1", "tree_2",
    "truth_status", "truth_solutions", "method", "beam_width", "repeat", "status", "outcome", "complete",
    "conclusion", "optimal_h", "solutions", "recall", "solutions_outside_truth",
    "candidates_generated", "candidates_scored", "candidates_examined", "c_guided", "c_base", "branches_pruned",
    "runtime_sec", "runtime_traced_sec", "peak_memory_bytes",
    "generation_sec", "scoring_sec", "validation_sec", "displayed_check_sec",
]


def main():
    parser = argparse.ArgumentParser(description="Benchmark exhaustive and guided search.")
    parser.add_argument("--repeats", type=int, default=3, help="Runs per configuration and pair (default 3).")
    parser.add_argument("--only", help="Only run pairs whose id starts with this prefix (quick checks).")
    args = parser.parse_args()
    if args.repeats < 1:
        parser.error("--repeats must be positive.")
    repo = ROOT
    synthetic = synthetic_cases()
    heliconius, hstats = heliconius_cases(repo)
    print("Heliconius statistics:", json.dumps(hstats), flush=True)
    cases = synthetic + heliconius
    if args.only:
        cases = [c for c in cases if c["case_id"].startswith(args.only)]
        if not cases:
            parser.error(f"No pair id starts with {args.only!r}; existing results were left untouched.")
    rows = run(cases, args.repeats)
    pairs = pair_level(rows)
    tables = repo / "docs" / "results" / "tables"
    tables.mkdir(parents=True, exist_ok=True)
    for old in tables.iterdir():  # delete old result files in this folder
        if old.is_file():
            old.unlink()
    write_csv(tables / "benchmark_runs.csv", rows, RUN_FIELDS)
    syn = lambda p: p["dataset"] == "synthetic"
    hel = lambda p: p["dataset"] == "heliconius"
    write_csv(tables / "summary_synthetic.csv", summary(pairs, [
        ("Synthetic – tất cả", syn),
        ("Synthetic 3–4 taxa", lambda p: syn(p) and p["taxa"] <= 4),
        ("Synthetic 5–6 taxa", lambda p: syn(p) and p["taxa"] >= 5),
        ("Synthetic – ca có nghiệm", lambda p: syn(p) and p["truth_status"] == "has_solution"),
        ("Synthetic – ca không nghiệm", lambda p: syn(p) and p["truth_status"] == "no_solution"),
    ]), SUMMARY_FIELDS)
    write_csv(tables / "summary_heliconius.csv", summary(pairs, [("Heliconius", hel)]), SUMMARY_FIELDS)
    write_csv(tables / "summary_all.csv", summary(pairs, [
        ("Synthetic", syn), ("Heliconius", hel), ("Tất cả", lambda p: True),
    ]), SUMMARY_FIELDS)
    print(f"Wrote {len(rows)} runs to {tables}", flush=True)


if __name__ == "__main__":
    main()
