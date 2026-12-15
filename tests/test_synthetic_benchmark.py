import json
from pathlib import Path
import random
import runpy

import pytest

from phylo_network.displayed import displayed_trees
from phylo_network.exhaustive import _is_isomorphic_network, exhaustive_search
from phylo_network.io import canonical_topology, network_from_dict, parse_newick, validate_tree
from phylo_network.synthetic import (
    canonical_newick,
    random_one_reticulation_network,
    random_spr,
    random_tree,
    taxon_labels,
    to_newick,
)
from phylo_network.validators import validate_network


ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "data" / "simulated" / "benchmark" / "manifest.json"


def test_random_tree_is_rooted_binary_on_all_labels():
    rng = random.Random(1)
    for taxa in range(2, 8):
        labels = taxon_labels(taxa)
        tree = parse_newick(to_newick(random_tree(labels, rng), rng))
        assert validate_tree(tree) == frozenset(labels)


def test_random_tree_reaches_every_three_taxon_topology():
    rng = random.Random(7)
    seen = {canonical_newick(random_tree(taxon_labels(3), rng)) for _ in range(200)}
    assert len(seen) == 3


def test_random_spr_changes_topology_and_keeps_labels():
    rng = random.Random(3)
    labels = taxon_labels(6)
    for _ in range(20):
        tree = random_tree(labels, rng)
        moved = random_spr(tree, rng)
        assert canonical_newick(moved) != canonical_newick(tree)
        assert validate_tree(parse_newick(to_newick(moved))) == frozenset(labels)


@pytest.mark.parametrize("taxa", [3, 4, 5])
def test_random_network_is_valid_and_recovered_by_exhaustive_search(taxa):
    data, graph, topologies = random_one_reticulation_network(taxon_labels(taxa), random.Random(taxa))
    validate_network(network_from_dict(data), expected_labels=taxon_labels(taxa))
    assert len(topologies) == 2 == len(displayed_trees(graph))
    result = exhaustive_search(parse_newick(topologies[0]), parse_newick(topologies[1]))
    assert result.status == "found_h1"
    assert any(_is_isomorphic_network(solution, graph) for solution in result.solutions)


def test_generation_is_reproducible_from_the_case_seed():
    generator = runpy.run_path(str(ROOT / "scripts" / "generate_synthetic_benchmark.py"))
    assert generator["make_positive"](4, 12345) == generator["make_positive"](4, 12345)
    assert generator["make_negative"](5, "negative_random", 99) == generator["make_negative"](5, "negative_random", 99)


def test_committed_cases_have_verified_ground_truth():
    cases = json.loads(MANIFEST.read_text(encoding="utf-8"))["cases"]
    assert {case["taxa"] for case in cases} == {3, 4, 5, 6}
    assert {case["taxa_group"] for case in cases} == {"3-4 taxa", "5-6 taxa"}
    for group in ("3-4 taxa", "5-6 taxa"):
        statuses = {case["expected_status"] for case in cases if case["taxa_group"] == group}
        assert statuses == {"found_h1", "no_solution"}
    pairs = set()
    for case in cases:
        folder = MANIFEST.parent / case["case_id"]
        first = parse_newick((folder / "tree_1.nwk").read_text(encoding="utf-8"))
        second = parse_newick((folder / "tree_2.nwk").read_text(encoding="utf-8"))
        assert canonical_topology(first) == canonical_topology(parse_newick(case["tree_1"]))
        assert canonical_topology(first) != canonical_topology(second)
        pairs.add(frozenset({canonical_topology(first), canonical_topology(second)}))
        result = exhaustive_search(first, second)
        assert result.complete and result.status == case["expected_status"]
        if case["source_network"] is None:
            # A negative case is only accepted from a completed exhaustive search.
            assert case["verification"]["status"] == "no_solution"
            assert case["verification"]["complete"] is True
            assert result.solutions == []
        else:
            source = network_from_dict(case["source_network"])
            validate_network(source)
            assert [_is_isomorphic_network(s, source) for s in result.solutions] == [True]
    assert len(pairs) == len(cases)
