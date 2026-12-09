import json
from pathlib import Path
import runpy

from phylo_network.io import load_tree_pair, parse_newick, same_topology, validate_tree


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "simulated" / "one_reticulation_3taxa"


def test_generated_files_match_committed_example():
    generator = runpy.run_path(str(ROOT / "scripts" / "generate_demo_data.py"))
    for name, expected in generator["build_dataset"]().items():
        assert (DATA / name).read_text(encoding="utf-8") == expected


def test_source_network_is_normal_time_consistent_and_displays_both_trees():
    data = json.loads((DATA / "network.json").read_text(encoding="utf-8"))
    network = data["network"]
    nodes = set(network["nodes"])
    edges = {tuple(edge) for edge in network["edges"]}
    assert len(edges) == len(network["edges"])
    assert all(u in nodes and v in nodes and u != v for u, v in edges)
    children = {node: {v for u, v in edges if u == node} for node in nodes}
    parents = {node: {u for u, v in edges if v == node} for node in nodes}

    def reachable(start, omitted=None):
        seen, pending = set(), [start]
        while pending:
            node = pending.pop()
            if node not in seen:
                seen.add(node)
                pending.extend(v for v in children[node] if (node, v) != omitted)
        return seen

    assert reachable(network["root"]) == nodes
    assert all(u not in reachable(v) for u, v in edges)  # no cycles
    assert all(v not in reachable(u, (u, v)) for u, v in edges)  # no shortcuts
    root, hybrid = network["root"], "h"
    leaves = network["leaf_labels"]
    assert set(leaves.values()) == {"A", "B", "C"}
    for node in nodes:
        expected = (0, 2) if node == root else (2, 1) if node == hybrid else (1, 0) if node in leaves else (1, 2)
        assert (len(parents[node]), len(children[node])) == expected
        if children[node]:
            assert any(len(parents[child]) == 1 for child in children[node])
    times = network["time_assignment"]
    for u, v in edges:
        assert (times[u] == times[v]) if v == hybrid else (times[u] < times[v])

    # Independently recover leaf clusters from each switching, without using
    # the generator's Newick serialization or its unary-node suppression.
    for switch in data["displayed_trees"]:
        removed = tuple(switch["removed_edge"])
        retained = tuple(switch["retained_edge"])
        assert removed in edges and retained in edges and removed != retained
        assert removed[1] == retained[1] == hybrid
        clusters = set()

        def descendants(node):
            if node in leaves:
                result = frozenset({leaves[node]})
            else:
                result = frozenset().union(*(descendants(v) for v in children[node] if (node, v) != removed))
            clusters.add(result)
            return result

        assert descendants(root) == frozenset({"A", "B", "C"})
        tree = parse_newick((DATA / switch["file"]).read_text(encoding="utf-8"))
        observed = {frozenset(leaf.name for leaf in clade.get_terminals()) for clade in tree.find_clades()}
        assert observed == clusters

    first, second = load_tree_pair(DATA / "tree_1.nwk", DATA / "tree_2.nwk")
    assert validate_tree(first) == validate_tree(second) == frozenset({"A", "B", "C"})
    assert same_topology(first, parse_newick("((A,C),B);"))
    assert same_topology(second, parse_newick("(A,(B,C));"))
    assert not same_topology(first, second)
    assert data["expected"]["minimum_reticulations"] == 1
