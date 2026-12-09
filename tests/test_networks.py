from copy import deepcopy
import json
from pathlib import Path
import subprocess
import sys

import networkx as nx
import pytest

from phylo_network.displayed import displayed_trees, displays_trees
from phylo_network.io import (
    canonical_topology, load_network, load_tree_pair, network_from_dict, parse_newick,
)
from phylo_network.validators import (
    validate_network, validate_normality, validate_structure, validate_time_consistency,
)


ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "tests" / "fixtures" / "networks"
DEMO = ROOT / "data" / "simulated" / "one_reticulation_3taxa"


@pytest.fixture
def network():
    return load_network(FIXTURES / "one_reticulation.json")


def unrestricted_fixture(name):
    # Deliberately build graphs outside the one-reticulation input bound to
    # exercise the independent predicates, not to bypass the model validator.
    data = json.loads((FIXTURES / name).read_text(encoding="utf-8"))
    graph = nx.DiGraph(root=data["root"])
    graph.add_nodes_from(data["nodes"])
    graph.add_edges_from(data["edges"])
    nx.set_node_attributes(graph, data["leaf_labels"], "label")
    return graph


def test_demo_passes_model_and_matches_both_known_trees():
    graph = load_network(DEMO / "network.json")
    before = deepcopy(graph)
    times = validate_network(graph, {"A", "B", "C"})
    assert times == {"r": 0, "u": 1, "v": 1, "h": 1, "A": 2, "B": 2, "C": 2}
    first, second = load_tree_pair(DEMO / "tree_1.nwk", DEMO / "tree_2.nwk")
    assert displays_trees(graph, first, second)
    results = displayed_trees(graph)
    assert set(results) == {canonical_topology(first), canonical_topology(second)}
    assert len(results) == 2
    for topology, witnesses in results.items():
        assert len(witnesses) == 1
        witness = witnesses[0]
        assert set(witness.retained_edges + witness.removed_edges) == {("u", "h"), ("v", "h")}
        assert len(witness.retained_edges) == len(witness.removed_edges) == 1
        expected = first if witness.retained_edges == (("u", "h"),) else second
        assert topology == canonical_topology(expected)
    assert nx.utils.graphs_equal(graph, before)


def test_zero_reticulation_tree_and_no_clock_assumption():
    graph = network_from_dict({
        "nodes": ["r", "u", "A", "B", "C"], "root": "r",
        "edges": [["r", "u"], ["r", "C"], ["u", "A"], ["u", "B"]],
        "leaf_labels": {"A": "A", "B": "B", "C": "C"},
    })
    times = validate_network(graph)
    assert times["A"] == 2 and times["C"] == 1
    results = displayed_trees(graph)
    assert list(results) == [canonical_topology(parse_newick("((A,B),C);"))]
    witness = next(iter(results.values()))[0]
    assert witness.retained_edges == witness.removed_edges == ()


def test_hybrid_can_have_a_multileaf_subtree(network):
    network.remove_edge("h", "C")
    network.add_edges_from([("h", "w"), ("w", "C"), ("w", "D")])
    network.nodes["D"]["label"] = "D"
    validate_network(network)
    assert set(displayed_trees(network)) == {
        canonical_topology(parse_newick("((A,(C,D)),B);")),
        canonical_topology(parse_newick("(A,(B,(C,D)));")),
    }


def test_shortcut_rejected_but_switching_cleanup_and_deduplication_work():
    graph = load_network(FIXTURES / "shortcut.json")
    before = deepcopy(graph)
    assert validate_structure(graph) == ("h",)
    with pytest.raises(ValueError, match="Shortcut edge"):
        validate_normality(graph)
    with pytest.raises(ValueError, match="equal-time class"):
        validate_time_consistency(graph)
    with pytest.raises(ValueError, match="Shortcut edge"):
        validate_network(graph)
    results = displayed_trees(graph)
    assert list(results) == [canonical_topology(parse_newick("(A,B);"))]
    assert len(next(iter(results.values()))) == 2
    assert {w.retained_edges for w in next(iter(results.values()))} == {(("r", "h"),), (("u", "h"),)}
    assert nx.utils.graphs_equal(graph, before)


def test_independent_time_check_detects_quotient_cycle_not_original_cycle():
    graph = unrestricted_fixture("time_cycle_two_reticulations.json")
    assert nx.is_directed_acyclic_graph(graph)
    validate_structure(graph, max_reticulations=None)
    validate_normality(graph)
    with pytest.raises(ValueError, match="cycle between equal-time classes"):
        validate_time_consistency(graph)
    with pytest.raises(ValueError, match="limit of 1"):
        validate_network(graph)
    with pytest.raises(ValueError, match="limit of 1"):
        displayed_trees(graph)


def test_tree_child_failure_can_be_time_consistent():
    graph = unrestricted_fixture("not_tree_child.json")
    validate_structure(graph, max_reticulations=None)
    with pytest.raises(ValueError, match="Tree-child condition fails at 'p'"):
        validate_normality(graph)
    assert set(validate_time_consistency(graph)) == set(graph)


@pytest.mark.parametrize("change, message", [
    (lambda g: g.graph.clear(), "existing root"),
    (lambda g: g.graph.update(root="u"), "exactly one root"),
    (lambda g: g.add_edge("u", "u"), "self-loop"),
    (lambda g: g.add_edge("C", "u"), "directed cycle"),
    (lambda g: g.add_node("disconnected"), "exactly one root"),
    (lambda g: (g.remove_edge("u", "A"), g.add_edge("v", "A")), "Invalid node degrees"),
    (lambda g: g.nodes["A"].clear(), "nonempty string label"),
    (lambda g: g.nodes["A"].update(label=" "), "nonempty string label"),
    (lambda g: g.nodes["A"].update(label=7), "nonempty string label"),
    (lambda g: g.nodes["B"].update(label="A"), "Duplicate leaf label"),
    (lambda g: g.nodes["u"].update(label="internal"), "Only leaves may have labels"),
])
def test_invalid_structure_is_rejected_before_extraction(network, change, message):
    change(network)
    with pytest.raises(ValueError, match=message):
        validate_network(network)
    with pytest.raises(ValueError, match=message):
        displayed_trees(network)


@pytest.mark.parametrize("graph", [nx.Graph(), nx.MultiDiGraph()])
def test_wrong_graph_types_are_rejected(graph):
    with pytest.raises(ValueError, match="simple directed graph"):
        validate_structure(graph)


def test_expected_species_set_is_checked(network):
    with pytest.raises(ValueError, match="expected species set"):
        validate_network(network, {"A", "B", "D"})


@pytest.mark.parametrize("bad_times, message", [
    ({}, "cover exactly"),
    (None, "cover exactly"),
    ({"r": 0, "u": 1, "v": 2, "h": 1, "A": 3, "B": 3, "C": 3}, "violates edge"),
    ({"r": 0, "u": 1, "v": 1, "h": 1, "A": 1, "B": 2, "C": 2}, "violates edge"),
    ({"r": 0, "u": 1, "v": 1, "h": 1, "A": float("nan"), "B": 2, "C": 2}, "finite real"),
    ({"r": False, "u": 1, "v": 1, "h": 1, "A": 2, "B": 2, "C": 2}, "finite real"),
])
def test_invalid_supplied_time_certificate_is_not_silently_ignored(network, bad_times, message):
    network.graph["time_assignment"] = bad_times
    with pytest.raises(ValueError, match=message):
        validate_network(network)


def test_valid_noninteger_certificate_and_metadata_are_not_mutated(network):
    times = {"r": -0.5, "u": 0.1, "v": 0.1, "h": 0.1, "A": 0.5, "B": 0.6, "C": 0.7}
    network.graph["time_assignment"] = times.copy()
    assert validate_network(network)["h"] == 1
    displayed_trees(network)
    assert network.graph["time_assignment"] == times


def test_internal_names_edge_order_and_label_punctuation_do_not_change_results(network):
    expected = set(displayed_trees(network))
    rename = {"r": "root2", "u": "p", "v": "q", "h": "hybrid"}
    renamed = nx.relabel_nodes(network, rename)
    renamed.graph["root"] = "root2"
    validate_network(renamed)
    assert set(displayed_trees(renamed)) == expected
    reversed_graph = nx.DiGraph(root="r")
    reversed_graph.add_nodes_from(reversed(list(network.nodes(data=True))))
    reversed_graph.add_edges_from(reversed(list(network.edges)))
    assert set(displayed_trees(reversed_graph)) == expected
    network.nodes["A"]["label"] = "O'Brien (north)"
    validate_network(network)
    for topology in displayed_trees(network):
        assert "O'Brien (north)" in {leaf.name for leaf in parse_newick(topology).get_terminals()}


def test_display_check_returns_false_for_other_relationships_or_labels(network):
    first = parse_newick("(A,(B,C));")
    assert not displays_trees(network, first, parse_newick("((A,B),C);"))
    assert not displays_trees(network, first, parse_newick("(A,(B,D));"))


def test_duplicate_edges_are_rejected_before_graph_construction():
    with pytest.raises(ValueError, match="Duplicate edge"):
        load_network(FIXTURES / "duplicate_edge.json")


@pytest.mark.parametrize("change, message", [
    (lambda d: d["nodes"].append("A"), "Duplicate vertex"),
    (lambda d: d.update(nodes="r,A,B"), "list of nonempty"),
    (lambda d: d.update(root=["r"]), "existing root"),
    (lambda d: d["edges"].append(["u", "missing"]), "unknown vertex"),
    (lambda d: d["edges"].append(["u"]), "exactly two"),
    (lambda d: d.update(edges=None), "edges must be a list"),
    (lambda d: d["leaf_labels"].update(missing="X"), "existing vertex IDs"),
    (lambda d: d.update(time_assignment=[]), "time_assignment must be an object"),
])
def test_malformed_json_network_objects_are_rejected(change, message):
    data = json.loads((FIXTURES / "one_reticulation.json").read_text(encoding="utf-8"))
    change(data)
    with pytest.raises(ValueError, match=message):
        network_from_dict(data)


@pytest.mark.parametrize("text", ["[]", "null", "{broken", '{"root":"r","root":"other"}'])
def test_bad_json_errors_include_path(tmp_path, text):
    path = tmp_path / "bad.json"
    path.write_text(text, encoding="utf-8")
    with pytest.raises(ValueError, match="bad.json:"):
        load_network(path)


def run_cli(*args):
    return subprocess.run([sys.executable, "-m", "phylo_network", *map(str, args)], capture_output=True, text=True)


def test_cli_checks_supplied_network_against_both_input_trees():
    result = run_cli(DEMO / "tree_1.nwk", DEMO / "tree_2.nwk", "--network", DEMO / "network.json")
    assert result.returncode == 0, result.stderr
    assert "normal; time-consistent" in result.stdout
    assert "Distinct displayed trees: 2" in result.stdout
    assert "displays both input trees" in result.stdout


def test_cli_network_only_and_invalid_candidate():
    result = run_cli("--network", FIXTURES / "one_reticulation.json")
    assert result.returncode == 0, result.stderr
    assert "Distinct displayed trees: 2" in result.stdout
    result = run_cli("--network", FIXTURES / "shortcut.json")
    assert result.returncode == 2
    assert "Shortcut edge" in result.stderr
    assert "Traceback" not in result.stderr


def test_cli_rejects_valid_network_that_does_not_display_the_pair(tmp_path):
    other = tmp_path / "other.nwk"
    other.write_text("((A,B),C);", encoding="utf-8")
    result = run_cli(DEMO / "tree_1.nwk", other, "--network", DEMO / "network.json")
    assert result.returncode == 2
    assert "does not display both" in result.stderr
    assert "Traceback" not in result.stderr


def test_cli_requires_a_pair_or_network():
    assert run_cli().returncode == 2
    assert run_cli(DEMO / "tree_1.nwk").returncode == 2
