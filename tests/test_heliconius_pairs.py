import json
from pathlib import Path
import runpy

from phylo_network.io import load_tree_pair, same_topology


ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "prepare_heliconius_pairs.py"
PROCESSED = ROOT / "data" / "processed" / "heliconius"


def test_extracts_published_trees_and_statistics():
    result = runpy.run_path(str(SCRIPT))["build"]()
    stats = result["stats"]
    assert stats["datasets"]["b100"]["table_rows"] == 132
    assert stats["datasets"]["b200"]["table_rows"] == 91
    # Totals reported in Table S5 of the supplement: 933 noncoding + 749 coding blocks.
    assert stats["datasets"]["b100"]["block_tree_estimates"] == 933 + 749
    assert stats["distinct_topologies_total"] == 10
    assert stats["taxa_per_tree"] == [6]
    assert stats["distinct_taxa_sets"] == 1
    assert stats["topology_pairs_same_taxa"] == 45
    trees = {tree["figure2_index"]: tree["newick"] for tree in result["trees"]}
    assert trees["i"] == "((Dem, Sar), ((Era, Him), (Sia, Tel)));"
    assert trees["ii"] == "((Dem, Sar), (((Era, Him), Sia), Tel));"


def test_selection_is_diverse_and_matches_committed_files():
    result = runpy.run_path(str(SCRIPT))["build"]()
    selected = result["selected"]
    assert 5 <= len(selected) <= 10
    assert selected[0]["pair_id"] == "hel-i-ii"
    covered = {pair["tree_1_index"] for pair in selected} | {pair["tree_2_index"] for pair in selected}
    assert len(covered) == 10
    assert len({pair["rf_distance"] for pair in selected}) == 3
    committed = json.loads((PROCESSED / "selected_pairs.json").read_text(encoding="utf-8"))["pairs"]
    assert [pair["case_id"] for pair in committed] == [pair["pair_id"] for pair in selected]
    for pair in committed:
        first, second = load_tree_pair(
            PROCESSED / "pairs" / pair["case_id"] / "tree_1.nwk",
            PROCESSED / "pairs" / pair["case_id"] / "tree_2.nwk",
        )
        assert not same_topology(first, second)
