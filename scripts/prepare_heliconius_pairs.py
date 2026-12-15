"""Extract published Heliconius species trees and select benchmark tree pairs.

Source: supplementary tables S6 and S7 of Thawornwattana et al. (2022),
downloaded by scripts/download_heliconius.py into
data/raw/heliconius/supplement/tables.xlsx. The rows are MAP species trees
that the authors estimated with BPP (MSC, analysis A01) for genomic blocks
of 100 and 200 loci. Tree indices 1-10 are the roman indices i-x of the
paper's Figure 2 (Table S5 note). Nothing here edits, resolves or reroots a
tree; the outermost Newick node is the root of the BPP species tree.

Selection keeps the proposal's pair (tree i: autosomal majority, tree ii:
Z-chromosome majority), then greedily adds pairs that cover unused
topologies and new rooted Robinson-Foulds distances. It never looks at
search results, so the choice does not depend on which pairs have solutions.

Run from the repository root (standard library + this package only):
    .venv/Scripts/python.exe scripts/prepare_heliconius_pairs.py
"""

from collections import defaultdict
import csv
import hashlib
from itertools import combinations
import json
from math import comb
from pathlib import Path
import posixpath
import re
import shutil
import xml.etree.ElementTree as ET
import zipfile

from phylo_network.guided import _nontrivial_clusters
from phylo_network.io import canonical_topology, parse_newick, validate_tree


ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "heliconius"
TABLES = RAW / "supplement" / "tables.xlsx"
MANIFEST = RAW / "download_manifest.json"
OUTPUT = ROOT / "data" / "processed" / "heliconius"
SHEETS = {"S6-msc-a01-b100": "b100", "S7-msc-a01-b200": "b200"}
TARGET_PAIRS = 10
FIRST_PAIR = (1, 2)  # tree i (autosomes) vs tree ii (Z chromosome), as in the proposal
ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii"]
SPECIES = {
    "Era": "Heliconius erato demophoon",
    "Him": "Heliconius himera",
    "Sia": "Heliconius hecalesia formosus",
    "Tel": "Heliconius telesiphe telesiphe",
    "Dem": "Heliconius demeter",
    "Sar": "Heliconius sara magdalena",
}

_MAIN = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
_REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
_PKG_REL = "{http://schemas.openxmlformats.org/package/2006/relationships}"


def verify_source(path: Path = TABLES, manifest_path: Path = MANIFEST) -> str:
    """Require the workbook bytes recorded by the downloader's manifest."""
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    entry = next(item for item in manifest["files"] if item["path"] == "supplement/tables.xlsx")
    sha256 = hashlib.sha256(path.read_bytes()).hexdigest()
    if sha256 != entry["sha256"]:
        raise ValueError(f"{path} does not match the SHA-256 in {manifest_path}; re-run the downloader.")
    return sha256


def _column_index(reference: str) -> int:
    letters = re.match(r"[A-Z]+", reference).group(0)
    index = 0
    for letter in letters:
        index = index * 26 + ord(letter) - ord("A") + 1
    return index - 1


def _cell_value(cell: ET.Element, shared: list[str]):
    kind = cell.get("t")
    if kind == "inlineStr":
        return "".join(node.text or "" for node in cell.iter(f"{_MAIN}t"))
    value = cell.find(f"{_MAIN}v")
    if value is None or value.text is None:
        return None
    if kind == "s":
        return shared[int(value.text)]
    if kind in ("str", "e"):
        return value.text
    if kind == "b":
        return value.text == "1"
    number = float(value.text)
    return int(number) if number.is_integer() else number


def read_xlsx(path: Path) -> dict[str, list[list]]:
    """Read every sheet's cell values with the standard library only."""
    with zipfile.ZipFile(path) as archive:
        shared = []
        if "xl/sharedStrings.xml" in archive.namelist():
            for item in ET.fromstring(archive.read("xl/sharedStrings.xml")).findall(f"{_MAIN}si"):
                direct = item.find(f"{_MAIN}t")
                runs = item.findall(f"{_MAIN}r/{_MAIN}t")
                shared.append(direct.text or "" if direct is not None else "".join(t.text or "" for t in runs))
        workbook = ET.fromstring(archive.read("xl/workbook.xml"))
        relations = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
        targets = {rel.get("Id"): rel.get("Target") for rel in relations.findall(f"{_PKG_REL}Relationship")}
        sheets = {}
        for sheet in workbook.find(f"{_MAIN}sheets"):
            target = targets[sheet.get(f"{_REL}id")]
            member = target.lstrip("/") if target.startswith("/") else posixpath.join("xl", target)
            rows = []
            for row in ET.fromstring(archive.read(member)).iter(f"{_MAIN}row"):
                values = {}
                for cell in row.findall(f"{_MAIN}c"):
                    values[_column_index(cell.get("r"))] = _cell_value(cell, shared)
                width = max(values, default=-1) + 1
                rows.append([values.get(index) for index in range(width)])
            sheets[sheet.get("name")] = rows
    return sheets


def extract_records(sheets: dict[str, list[list]]) -> list[dict]:
    """One record per (sheet, region, chromosome, tree) row of tables S6/S7."""
    records = []
    for sheet_name, dataset in SHEETS.items():
        rows = sheets[sheet_name]
        header = [str(value).strip() for value in rows[0]]
        expected = ["region", "chr", "tree", "tree index", "n", "proportion", "pr_min", "pr_med", "pr_max"]
        if header[:len(expected)] != expected:
            raise ValueError(f"Unexpected header in {sheet_name}: {header}")
        region = None
        for row in rows[1:]:
            row = row + [None] * (len(expected) - len(row))
            if not any(value is not None for value in row):
                continue
            region = row[0] or region
            tree = parse_newick(row[2])
            if validate_tree(tree) != frozenset(SPECIES):
                raise ValueError(f"Unexpected taxa in {sheet_name}: {row[2]}")
            records.append({
                "sheet": sheet_name,
                "dataset": dataset,
                "region": region,
                "chr": str(row[1]),
                "tree_index": int(row[3]),
                "newick": row[2].strip(),
                "canonical": canonical_topology(tree),
                "n_blocks": int(row[4]),
                "proportion": row[5],
                "pr_min": row[6],
                "pr_med": row[7],
                "pr_max": row[8],
            })
    return records


def summarize_trees(records: list[dict]) -> list[dict]:
    trees = {}
    for record in records:
        tree = trees.setdefault(record["tree_index"], {
            "tree_index": record["tree_index"],
            "figure2_index": ROMAN[record["tree_index"] - 1],
            "newick": record["newick"],
            "canonical": record["canonical"],
            "blocks_b100": 0,
            "blocks_b200": 0,
            "chromosomes": set(),
            "regions": set(),
        })
        if tree["canonical"] != record["canonical"]:
            raise ValueError(f"Tree index {record['tree_index']} has two different topologies.")
        tree["blocks_" + record["dataset"]] += record["n_blocks"]
        tree["chromosomes"].add(record["chr"])
        tree["regions"].add(record["region"])
    canonicals = [tree["canonical"] for tree in trees.values()]
    if len(set(canonicals)) != len(canonicals):
        raise ValueError("Two tree indices share one topology.")
    return [trees[index] for index in sorted(trees)]


def rf_distance(first: str, second: str) -> int:
    """Rooted Robinson-Foulds distance on nontrivial clusters."""
    return len(_nontrivial_clusters(parse_newick(first)) ^ _nontrivial_clusters(parse_newick(second)))


def all_pairs(trees: list[dict]) -> list[dict]:
    pairs = []
    for first, second in combinations(trees, 2):
        pairs.append({
            "pair_id": f"hel-{first['figure2_index']}-{second['figure2_index']}",
            "tree_1_index": first["tree_index"],
            "tree_2_index": second["tree_index"],
            "tree_1_figure2": first["figure2_index"],
            "tree_2_figure2": second["figure2_index"],
            "rf_distance": rf_distance(first["canonical"], second["canonical"]),
            "min_blocks_b100": min(first["blocks_b100"], second["blocks_b100"]),
            "same_taxa": validate_tree(parse_newick(first["newick"])) == validate_tree(parse_newick(second["newick"])),
        })
    return pairs


def select_pairs(pairs: list[dict], target: int = TARGET_PAIRS) -> list[dict]:
    """Deterministic greedy choice for topology diversity.

    Order of preference: pairs covering more unused topologies, then the RF
    distance least represented so far, then better block support (the
    smaller of the two trees' block counts), then larger RF distance.
    """
    by_indices = {(pair["tree_1_index"], pair["tree_2_index"]): pair for pair in pairs}
    first = dict(by_indices[FIRST_PAIR], selection_reason="proposal pair: tree i (autosomes) vs tree ii (Z chromosome)")
    chosen = [first]
    covered = {FIRST_PAIR[0], FIRST_PAIR[1]}
    distance_counts = defaultdict(int, {first["rf_distance"]: 1})
    remaining = [pair for pair in pairs if pair["pair_id"] != first["pair_id"] and pair["same_taxa"]]
    while len(chosen) < target and remaining:
        def key(pair):
            new_trees = len({pair["tree_1_index"], pair["tree_2_index"]} - covered)
            return (
                -new_trees,
                distance_counts[pair["rf_distance"]],
                -pair["min_blocks_b100"],
                -pair["rf_distance"],
                pair["tree_1_index"],
                pair["tree_2_index"],
            )

        best = min(remaining, key=key)
        new_trees = len({best["tree_1_index"], best["tree_2_index"]} - covered)
        reasons = []
        if new_trees:
            reasons.append(f"covers {new_trees} unused topolog{'y' if new_trees == 1 else 'ies'}")
        if distance_counts[best["rf_distance"]] == 0:
            reasons.append(f"new RF distance {best['rf_distance']}")
        elif not new_trees:
            reasons.append(f"balances RF distance {best['rf_distance']}; min support {best['min_blocks_b100']} blocks")
        chosen.append(dict(best, selection_reason="; ".join(reasons)))
        covered |= {best["tree_1_index"], best["tree_2_index"]}
        distance_counts[best["rf_distance"]] += 1
        remaining.remove(best)
    return chosen


def statistics(records: list[dict], trees: list[dict], pairs: list[dict]) -> dict:
    datasets = {}
    for dataset in SHEETS.values():
        rows = [record for record in records if record["dataset"] == dataset]
        blocks = sum(row["n_blocks"] for row in rows)
        per_topology = defaultdict(int)
        for row in rows:
            per_topology[row["tree_index"]] += row["n_blocks"]
        same_topology_pairs = sum(comb(count, 2) for count in per_topology.values())
        datasets[dataset] = {
            "table_rows": len(rows),
            "block_tree_estimates": blocks,
            "distinct_topologies": len(per_topology),
            "chromosomal_regions": len({row["chr"] for row in rows}),
            "block_pairs_same_taxa": comb(blocks, 2),
            "block_pairs_same_taxa_different_topology": comb(blocks, 2) - same_topology_pairs,
        }
    taxa_sets = {tuple(sorted(validate_tree(parse_newick(tree["newick"])))) for tree in trees}
    return {
        "source_file": "data/raw/heliconius/supplement/tables.xlsx",
        "source_sheets": list(SHEETS),
        "datasets": datasets,
        "distinct_topologies_total": len(trees),
        "taxa_per_tree": sorted({len(validate_tree(parse_newick(tree["newick"]))) for tree in trees}),
        "distinct_taxa_sets": len(taxa_sets),
        "taxa": {label: SPECIES[label] for label in sorted(SPECIES)},
        "topology_pairs_total": len(pairs),
        "topology_pairs_same_taxa": sum(pair["same_taxa"] for pair in pairs),
        "rf_distance_histogram": {
            str(distance): sum(pair["rf_distance"] == distance for pair in pairs)
            for distance in sorted({pair["rf_distance"] for pair in pairs})
        },
    }


def build() -> dict:
    sha256 = verify_source()
    records = extract_records(read_xlsx(TABLES))
    trees = summarize_trees(records)
    pairs = all_pairs(trees)
    selected = select_pairs(pairs)
    stats = statistics(records, trees, pairs)
    stats["source_sha256"] = sha256
    stats["selected_pairs"] = len(selected)
    stats["selected_topologies_covered"] = len(
        {pair["tree_1_index"] for pair in selected} | {pair["tree_2_index"] for pair in selected}
    )
    return {"records": records, "trees": trees, "pairs": pairs, "selected": selected, "stats": stats}


def _write_csv(path: Path, rows: list[dict], fields: list[str]) -> None:
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        for row in rows:
            writer.writerow({
                key: ";".join(sorted(value)) if isinstance(value, set) else value
                for key, value in row.items()
            })


def main() -> None:
    result = build()
    trees = {tree["tree_index"]: tree for tree in result["trees"]}
    OUTPUT.mkdir(parents=True, exist_ok=True)
    pairs_dir = OUTPUT / "pairs"
    if pairs_dir.exists():
        shutil.rmtree(pairs_dir)
    pairs_dir.mkdir()
    _write_csv(OUTPUT / "tree_records.csv", result["records"], [
        "sheet", "dataset", "region", "chr", "tree_index", "newick", "n_blocks",
        "proportion", "pr_min", "pr_med", "pr_max",
    ])
    _write_csv(OUTPUT / "trees.csv", result["trees"], [
        "tree_index", "figure2_index", "newick", "canonical", "blocks_b100", "blocks_b200",
        "chromosomes", "regions",
    ])
    selected_ids = {pair["pair_id"] for pair in result["selected"]}
    _write_csv(OUTPUT / "all_pairs.csv", [
        dict(pair, selected=pair["pair_id"] in selected_ids) for pair in result["pairs"]
    ], [
        "pair_id", "tree_1_figure2", "tree_2_figure2", "rf_distance", "min_blocks_b100",
        "same_taxa", "selected",
    ])
    selected = []
    for pair in result["selected"]:
        first, second = trees[pair["tree_1_index"]], trees[pair["tree_2_index"]]
        folder = pairs_dir / pair["pair_id"]
        folder.mkdir()
        (folder / "tree_1.nwk").write_text(first["newick"] + "\n", encoding="utf-8")
        (folder / "tree_2.nwk").write_text(second["newick"] + "\n", encoding="utf-8")
        selected.append({
            "case_id": pair["pair_id"],
            "dataset": "heliconius",
            "taxa": len(SPECIES),
            "tree_1_figure2": first["figure2_index"],
            "tree_2_figure2": second["figure2_index"],
            "tree_1": first["newick"],
            "tree_2": second["newick"],
            "rf_distance": pair["rf_distance"],
            "blocks_b100": [first["blocks_b100"], second["blocks_b100"]],
            "blocks_b200": [first["blocks_b200"], second["blocks_b200"]],
            "selection_reason": pair["selection_reason"],
            "expected_status": None,
            "ground_truth": "completed exhaustive search in the benchmark",
        })
    _write_csv(OUTPUT / "selected_pairs.csv", selected, [
        "case_id", "tree_1_figure2", "tree_2_figure2", "tree_1", "tree_2", "rf_distance",
        "selection_reason",
    ])
    (OUTPUT / "selected_pairs.json").write_text(json.dumps({
        "description": "Heliconius tree pairs from published BPP MAP species trees (tables S6/S7).",
        "generator": "scripts/prepare_heliconius_pairs.py",
        "source_sha256": result["stats"]["source_sha256"],
        "selection_rule": (
            "Start with tree i vs tree ii; greedily add pairs that cover unused topologies, "
            "then new RF distances, then larger RF distance, then better block support."
        ),
        "pairs": selected,
    }, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (OUTPUT / "stats.json").write_text(
        json.dumps(result["stats"], indent=2, ensure_ascii=False) + "\n", encoding="utf-8",
    )
    stats = result["stats"]
    print(
        f"{stats['datasets']['b100']['block_tree_estimates']} + {stats['datasets']['b200']['block_tree_estimates']} "
        f"block trees, {stats['distinct_topologies_total']} topologies, "
        f"{stats['topology_pairs_same_taxa']} same-taxa topology pairs; selected {len(selected)} pairs "
        f"covering {stats['selected_topologies_covered']} topologies. Wrote {OUTPUT}"
    )


if __name__ == "__main__":
    main()
