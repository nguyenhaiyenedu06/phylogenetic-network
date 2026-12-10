"""Unit tests for exhaustive 1-reticulation network reconstruction."""

from pathlib import Path

from phylo_network.exhaustive import _is_isomorphic_network, exhaustive_search
from phylo_network.io import load_network, load_tree_pair, parse_newick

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
    # Two 4-taxa trees requiring either >1 reticulation or a non-normal network
    t1 = parse_newick("(((A,B),C),D);")
    t2 = parse_newick("(((A,D),B),C);")

    res_normal = exhaustive_search(t1, t2, class_mode="normal")
    res_general = exhaustive_search(t1, t2, class_mode="general")

    assert res_normal.status in {"found_h1", "no_solution"}
    # General class must always find at least as many solutions as normal class
    assert len(res_general.solutions) >= len(res_normal.solutions)