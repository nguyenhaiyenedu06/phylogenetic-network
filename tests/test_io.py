from pathlib import Path
import subprocess
import sys

from Bio.Phylo.BaseTree import Tree
import pytest

from phylo_network.io import (
    canonical_topology, load_newick, load_tree_pair, parse_newick,
    same_topology, validate_tree,
)


FIXTURES = Path(__file__).parent / "fixtures"


def test_child_order_lengths_and_support_do_not_change_topology():
    first, second = load_tree_pair(FIXTURES / "tree_a.nwk", FIXTURES / "tree_a_reordered.nwk")
    assert same_topology(first, second)
    assert canonical_topology(first) == "('A',('B','C'));"
    assert second.root.clades[0].confidence == 95


def test_different_rooted_relationships_are_different():
    first, second = load_tree_pair(FIXTURES / "tree_a.nwk", FIXTURES / "tree_b.nwk")
    assert not same_topology(first, second)


@pytest.mark.parametrize("text", [
    "", "A;", "(A,A);", "(A,B,C);", "((A),B);", "(,B);", "(' ',B);",
    "(A,B)", "(A,B", "(A,B));", "(A B,C);", "(A:bad,B);", "(A:1:2,B);",
    "(A,B);(A,B);", "(A,B);garbage", "[&U](A,B);", "(A[broken,B);",
])
def test_invalid_inputs_are_rejected(text):
    with pytest.raises(ValueError):
        parse_newick(text)


@pytest.mark.parametrize("text", [
    "(A,B);", "[&R](A[comment],B);", "('A species',B);",
    "('O''Brien',B);", "(A:1e-3,B:-.2)root;", " ( A , B ) ; \n",
    "(1,2);",
])
def test_valid_trees_and_canonical_roundtrip(text):
    tree = parse_newick(text)
    assert tree.rooted
    assert same_topology(tree, parse_newick(canonical_topology(tree)))


def test_mismatched_species_sets_report_both_differences(tmp_path):
    first, second = tmp_path / "first.nwk", tmp_path / "second.nwk"
    first.write_text("(A,B);", encoding="utf-8")
    second.write_text("(A,C);", encoding="utf-8")
    with pytest.raises(ValueError, match="Only in first: \\['B'\\]; only in second: \\['C'\\]"):
        load_tree_pair(first, second)


def test_load_handles_bom_and_includes_path_on_invalid_input(tmp_path):
    path = tmp_path / "tree.nwk"
    path.write_text("(A,B);", encoding="utf-8-sig")
    assert validate_tree(load_newick(path)) == frozenset({"A", "B"})
    path.write_text("(A,A);", encoding="utf-8")
    with pytest.raises(ValueError, match="tree.nwk: Duplicate"):
        load_newick(path)


def test_validator_rejects_unrooted_tree():
    with pytest.raises(ValueError, match="rooted"):
        validate_tree(Tree(rooted=False))


def test_cli_reports_zero_reticulation_solution():
    result = subprocess.run(
        [sys.executable, "-m", "phylo_network", str(FIXTURES / "tree_a.nwk"),
         str(FIXTURES / "tree_a_reordered.nwk")],
        capture_output=True, text=True,
    )
    assert result.returncode == 0, result.stderr
    assert "h = 0" in result.stdout


def test_cli_invalid_file_exits_with_readable_error(tmp_path):
    path = tmp_path / "invalid.nwk"
    path.write_text("(A,A);", encoding="utf-8")
    result = subprocess.run(
        [sys.executable, "-m", "phylo_network", str(path), str(path)],
        capture_output=True, text=True,
    )
    assert result.returncode == 2
    assert "Duplicate leaf label" in result.stderr
    assert "Traceback" not in result.stderr
