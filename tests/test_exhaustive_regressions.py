"""Regression cases for root suppression, profiling ownership and CLI modes."""

from pathlib import Path
import subprocess
import sys
import tracemalloc

from Bio.Phylo.BaseTree import Tree
import pytest

import phylo_network.exhaustive as search_module
from phylo_network.displayed import displays_trees
from phylo_network.exhaustive import _is_isomorphic_network, exhaustive_search
from phylo_network.io import network_from_dict, parse_newick
from phylo_network.validators import validate_structure


ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "tests" / "fixtures"


def test_general_search_recovers_above_root_network_in_both_input_orders():
    first = parse_newick("(A,(B,C));")
    second = parse_newick("((A,B),C);")
    expected = network_from_dict({
        "root": "r", "nodes": ["r", "u", "v", "h", "A", "B", "C"],
        "edges": [["r", "u"], ["r", "h"], ["u", "A"], ["u", "v"],
                  ["v", "B"], ["v", "h"], ["h", "C"]],
        "leaf_labels": {"A": "A", "B": "B", "C": "C"},
    })
    validate_structure(expected)
    assert displays_trees(expected, first, second)
    forward = exhaustive_search(first, second, class_mode="general")
    reverse = exhaustive_search(second, first, class_mode="general")
    for result in (forward, reverse):
        assert result.status == "found_h1" and result.optimal_h == 1
        assert any(_is_isomorphic_network(expected, graph) for graph in result.solutions)
        for graph in result.solutions:
            validate_structure(graph)
            assert displays_trees(graph, first, second)
        assert not any(
            _is_isomorphic_network(left, right)
            for index, left in enumerate(result.solutions)
            for right in result.solutions[index + 1:]
        )
    assert len(forward.solutions) == len(reverse.solutions)
    assert all(any(_is_isomorphic_network(a, b) for b in reverse.solutions) for a in forward.solutions)


@pytest.mark.parametrize("identical", [True, False])
def test_search_preserves_callers_existing_memory_trace(identical):
    first = parse_newick("(A,(B,C));")
    second = first if identical else parse_newick("((A,B),C);")
    tracemalloc.start()
    try:
        allocation = bytearray(1_000_000)
        previous_peak = tracemalloc.get_traced_memory()[1]
        result = exhaustive_search(first, second)
        assert tracemalloc.is_tracing()
        assert tracemalloc.get_object_traceback(allocation) is not None
        assert tracemalloc.get_traced_memory()[1] >= previous_peak
        # The caller's session peak cannot be reported as search-only memory.
        assert result.stats.peak_memory_bytes is None
    finally:
        tracemalloc.stop()


@pytest.mark.parametrize("already_tracing", [False, True])
@pytest.mark.parametrize("invalid_tree", [False, True])
def test_input_errors_preserve_initial_tracing_state(already_tracing, invalid_tree):
    first = Tree(rooted=False) if invalid_tree else parse_newick("(A,B);")
    second = parse_newick("(A,C);")
    if already_tracing:
        tracemalloc.start()
    try:
        with pytest.raises(ValueError):
            exhaustive_search(first, second)
        assert tracemalloc.is_tracing() == already_tracing
    finally:
        tracemalloc.stop()


@pytest.mark.parametrize("already_tracing", [False, True])
def test_unexpected_search_error_restores_initial_tracing_state(monkeypatch, already_tracing):
    first, second = parse_newick("(A,(B,C));"), parse_newick("((A,B),C);")

    def fail_generation(base):
        raise RuntimeError("generation failed")

    monkeypatch.setattr(search_module, "_generate_one_reticulation_candidates", fail_generation)
    if already_tracing:
        tracemalloc.start()
    try:
        with pytest.raises(RuntimeError, match="generation failed"):
            exhaustive_search(first, second)
        assert tracemalloc.is_tracing() == already_tracing
    finally:
        tracemalloc.stop()


def test_search_measures_its_own_memory_session():
    tree = parse_newick("(A,B);")
    result = exhaustive_search(tree, tree)
    assert not tracemalloc.is_tracing()
    assert isinstance(result.stats.peak_memory_bytes, int)
    assert result.stats.peak_memory_bytes > 0
    assert result.stats.runtime_sec >= 0


@pytest.mark.parametrize("mode", ["normla", "", None])
def test_invalid_class_mode_is_rejected(mode):
    with pytest.raises(ValueError, match="class_mode"):
        exhaustive_search(parse_newick("(A,(B,C));"), parse_newick("((A,B),C);"), class_mode=mode)


def run_cli(*args):
    return subprocess.run([sys.executable, "-m", "phylo_network", *map(str, args)], capture_output=True, text=True)


@pytest.mark.parametrize("with_trees", [False, True])
def test_cli_rejects_combined_search_and_network_modes(with_trees):
    trees = [FIXTURES / "tree_a.nwk", FIXTURES / "tree_b.nwk"] if with_trees else []
    result = run_cli(*trees, "--search", "exhaustive", "--network", FIXTURES / "networks/one_reticulation.json")
    assert result.returncode == 2
    assert "not allowed" in result.stderr
    assert "Valid network" not in result.stdout
    assert "Status:" not in result.stdout


def test_cli_search_requires_two_trees():
    result = run_cli("--search", "exhaustive")
    assert result.returncode == 2
    assert "two Newick files" in result.stderr


@pytest.mark.parametrize("second, status", [
    ("tree_a_reordered.nwk", "found_h0"), ("tree_b.nwk", "found_h1"),
])
def test_cli_search_still_handles_zero_and_one_reticulation(second, status):
    result = run_cli(FIXTURES / "tree_a.nwk", FIXTURES / second, "--search", "exhaustive")
    assert result.returncode == 0, result.stderr
    assert f"Status: {status}" in result.stdout
    assert "Unique solutions: 1" in result.stdout
