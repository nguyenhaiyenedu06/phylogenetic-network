"""Validate the rooted binary network model in docs/theory/model_specification.md.

Graphs use graph['root'] and a 'label' attribute on each leaf. Public checks
raise ValueError on failure and never mutate the graph. Independent normality
and time checks allow larger binary networks for testing; validate_network
always enforces the project's maximum of one reticulation.
"""

from collections.abc import Hashable, Iterable, Mapping
from math import isfinite

import networkx as nx


def validate_structure(
    network: nx.DiGraph,
    expected_labels: Iterable[str] | None = None,
    *,
    max_reticulations: int | None = 1,
) -> tuple[Hashable, ...]:
    """Check structure and labels; return the reticulation vertex IDs.

    A DiGraph cannot retain repeated edges: JSON loading must detect those
    before graph construction. MultiDiGraphs are rejected rather than merged.
    """
    if not isinstance(network, nx.DiGraph) or network.is_multigraph():
        raise ValueError("Network must be a simple directed graph (DiGraph).")
    root = network.graph.get("root")
    if root not in network:
        raise ValueError("Network must declare an existing root vertex.")
    if nx.number_of_selfloops(network):
        raise ValueError("Network contains a self-loop.")
    if not nx.is_directed_acyclic_graph(network):
        raise ValueError("Network contains a directed cycle.")
    roots = [node for node, degree in network.in_degree() if degree == 0]
    if roots != [root]:
        raise ValueError("Network must have exactly one root, matching the declared root.")
    if nx.descendants(network, root) | {root} != set(network):
        raise ValueError("Every vertex must be reachable from the root.")

    labels = set()
    reticulations = []
    for node in network:
        indegree, outdegree = network.in_degree(node), network.out_degree(node)
        degree = (indegree, outdegree)
        if node == root:
            valid_degree = degree == (0, 2)
        else:
            valid_degree = degree in {(1, 0), (1, 2), (2, 1)}
        if not valid_degree:
            raise ValueError(f"Invalid node degrees at {node!r}: {degree}.")
        if outdegree == 0:
            label = network.nodes[node].get("label")
            if not isinstance(label, str) or not label.strip():
                raise ValueError(f"Leaf {node!r} must have a nonempty string label.")
            if label in labels:
                raise ValueError(f"Duplicate leaf label: {label!r}.")
            labels.add(label)
        elif "label" in network.nodes[node]:
            raise ValueError(f"Only leaves may have labels; found one on {node!r}.")
        if degree == (2, 1):
            reticulations.append(node)
    if len(labels) < 2:
        raise ValueError("Network must contain at least two labelled leaves.")
    if expected_labels is not None and labels != set(expected_labels):
        raise ValueError("Network leaf labels do not match the expected species set.")
    if max_reticulations is not None and len(reticulations) > max_reticulations:
        raise ValueError(f"Network exceeds the limit of {max_reticulations} reticulation(s).")
    return tuple(reticulations)


def validate_normality(network: nx.DiGraph) -> None:
    """Require binary structure, tree-child and no shortcuts."""
    validate_structure(network, max_reticulations=None)
    for node in network:
        if network.out_degree(node) and not any(
            network.in_degree(child) == 1 for child in network.successors(node)
        ):
            raise ValueError(f"Tree-child condition fails at {node!r}.")
    for edge in network.edges:
        without_edge = nx.subgraph_view(network, filter_edge=lambda u, v, omitted=edge: (u, v) != omitted)
        if nx.has_path(without_edge, *edge):
            raise ValueError(f"Shortcut edge: {edge[0]!r} -> {edge[1]!r}.")


def _check_time_assignment(network: nx.DiGraph, times: Mapping) -> None:
    if not isinstance(times, Mapping) or set(times) != set(network):
        raise ValueError("Time assignment must cover exactly the network's vertices.")
    for node, value in times.items():
        if isinstance(value, bool) or not (
            isinstance(value, int) or isinstance(value, float) and isfinite(value)
        ):
            raise ValueError(f"Time at {node!r} must be a finite real number.")
    for u, v in network.edges:
        valid = times[u] == times[v] if network.in_degree(v) == 2 else times[u] < times[v]
        if not valid:
            raise ValueError(f"Supplied time assignment violates edge {u!r} -> {v!r}.")


def validate_time_consistency(network: nx.DiGraph) -> dict[Hashable, int]:
    """Return integer times proving consistency; also check a stored certificate.

    Equal-time components are merged first. Tree edges must form a DAG between
    components. Longest-path levels in that DAG provide the certificate.
    """
    reticulations = validate_structure(network, max_reticulations=None)
    classes = nx.utils.UnionFind(network)
    for hybrid in reticulations:
        classes.union(hybrid, *network.predecessors(hybrid))
    constraints = nx.DiGraph()
    constraints.add_nodes_from(classes[node] for node in network)
    for u, v in network.edges:
        if network.in_degree(v) != 2:
            first, second = classes[u], classes[v]
            if first == second:
                raise ValueError(f"Time inconsistency: strict edge {u!r} -> {v!r} lies within an equal-time class.")
            constraints.add_edge(first, second)
    if not nx.is_directed_acyclic_graph(constraints):
        raise ValueError("Time inconsistency: strict inequalities form a cycle between equal-time classes.")
    levels = {}
    for component in nx.topological_sort(constraints):
        levels[component] = max((levels[parent] + 1 for parent in constraints.predecessors(component)), default=0)
    if "time_assignment" in network.graph:
        _check_time_assignment(network, network.graph["time_assignment"])
    return {node: levels[classes[node]] for node in network}


def validate_network(
    network: nx.DiGraph, expected_labels: Iterable[str] | None = None,
) -> dict[Hashable, int]:
    """Require every project constraint and return a time certificate."""
    validate_structure(network, expected_labels)
    validate_normality(network)
    return validate_time_consistency(network)
