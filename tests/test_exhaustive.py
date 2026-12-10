"""Unit tests for exhaustive 1-reticulation network reconstruction."""

from pathlib import Path

from phylo_network.displayed import displays_trees
from phylo_network.exhaustive import _is_isomorphic_network, exhaustive_search
from phylo_network.io import load_network, load_tree_pair, parse_newick
from phylo_network.validators import validate_structure

ROOT = Path(__file__).resolve().parents[1]
DEMO_DIR = ROOT / "data" / "simulated" / "one_reticulation_3taxa"


def test_exhaustive_identical_trees_h0() -> None:
    t1 = parse_newick("(A,(B,C));")
    t2 = parse_newick("((C:0.2,B:0.1)95:0.5,A:0.3);")
    res = exhaustive_search(t1, t2, class_mode="normal")
    assert res.status == "found_h0"
    assert res.optimal_h == 0
    assert len(res.solutions) == 1
    assert res.canonical_tree == "('A',('B','C'));"


def test_exhaustive_recovers_demo_network_h1() -> None:
    t1, t2 = load_tree_pair(DEMO_DIR / "tree_1.nwk", DEMO_DIR / "tree_2.nwk")
    expected_net = load_network(DEMO_DIR / "network.json")

    res = exhaustive_search(t1, t2, class_mode="normal")
    assert res.status == "found_h1"
    assert res.optimal_h == 1
    assert len(res.solutions) == 1
    assert _is_isomorphic_network(res.solutions[0], expected_net)


def test_exhaustive_invariance_to_child_order() -> None:
    t1_a = parse_newick("((A,C),B);")
    t2_a = parse_newick("(A,(B,C));")

    t1_b = parse_newick("(B,(C,A));")
    t2_b = parse_newick("((C,B),A);")

    res_a = exhaustive_search(t1_a, t2_a, class_mode="normal")
    res_b = exhaustive_search(t1_b, t2_b, class_mode="normal")

    assert res_a.status == res_b.status == "found_h1"
    assert len(res_a.solutions) == len(res_b.solutions) == 1
    assert _is_isomorphic_network(res_a.solutions[0], res_b.solutions[0])


def test_exhaustive_no_normal_solution_vs_general_class() -> None:
    # Cyclic caterpillars in Bordewich--Linz--Semple, Figure 1 (n=4):
    # one reticulation suffices in the general class, but normal needs n-2.
    t1 = parse_newick("(((A,B),C),D);")
    t2 = parse_newick("(((B,C),D),A);")

    res_normal = exhaustive_search(t1, t2, class_mode="normal")
    res_general = exhaustive_search(t1, t2, class_mode="general")

    assert res_normal.status == "no_solution"
    assert res_normal.optimal_h is None and res_normal.solutions == []
    assert res_general.status == "found_h1" and res_general.optimal_h == 1
    assert res_general.solutions
    for graph in res_general.solutions:
        validate_structure(graph)
        assert displays_trees(graph, t1, t2)
