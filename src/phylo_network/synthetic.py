"""Seeded generators for synthetic benchmark trees and one-reticulation networks.

Trees are nested tuples of leaf labels. Random trees use sequential random
attachment over every edge, including the edge above the root, which samples
rooted binary topologies uniformly. Source networks are built directly from a
random tree plus one extra edge and kept only when the model validators accept
them; this does not reuse the search candidate generator.
"""

from collections.abc import Sequence
import random

import networkx as nx

from .displayed import displayed_trees
from .io import canonical_topology, network_from_dict, parse_newick
from .validators import validate_network

NestedTree = str | tuple


def taxon_labels(count: int) -> list[str]:
    """Placeholder labels A, B, C, ...; they carry no biological meaning."""
    if not 2 <= count <= 26:
        raise ValueError("Synthetic trees use between 2 and 26 taxa.")
    return [chr(ord("A") + index) for index in range(count)]


def _preorder(tree: NestedTree) -> list[NestedTree]:
    nodes = [tree]
    if isinstance(tree, tuple):
        for child in tree:
            nodes.extend(_preorder(child))
    return nodes


def _replace_at(tree: NestedTree, index: int, replace) -> NestedTree:
    """Return tree with the node at preorder index replaced by replace(node)."""
    counter = -1

    def walk(node: NestedTree) -> NestedTree:
        nonlocal counter
        counter += 1
        if counter == index:
            return replace(node)
        if isinstance(node, tuple):
            return tuple(walk(child) for child in node)
        return node

    return walk(tree)


def random_tree(labels: Sequence[str], rng: random.Random) -> NestedTree:
    """Uniform random rooted binary topology on the given labels."""
    if len(labels) < 2:
        raise ValueError("A tree needs at least two labels.")
    order = list(labels)
    rng.shuffle(order)
    tree: NestedTree = (order[0], order[1])
    for label in order[2:]:
        target = rng.randrange(len(_preorder(tree)))
        tree = _replace_at(tree, target, lambda node, new=label: (node, new))
    return tree


def _remove_at(tree: NestedTree, index: int) -> tuple[NestedTree, NestedTree]:
    """Prune the non-root subtree at preorder index; suppress its parent."""
    if index == 0:
        raise ValueError("Cannot prune the root.")
    pruned: list[NestedTree] = []
    counter = -1

    def walk(node: NestedTree) -> NestedTree | None:
        nonlocal counter
        counter += 1
        if counter == index:
            pruned.append(node)
            return None
        if not isinstance(node, tuple):
            return node
        kept = [child for child in (walk(child) for child in node) if child is not None]
        return kept[0] if len(kept) == 1 else tuple(kept)

    remainder = walk(tree)
    return remainder, pruned[0]


def random_spr(tree: NestedTree, rng: random.Random) -> NestedTree:
    """Apply one rooted subtree-prune-and-regraft move that changes the topology."""
    original = canonical_newick(tree)
    for _ in range(1000):
        prune_index = rng.randrange(1, len(_preorder(tree)))
        remainder, subtree = _remove_at(tree, prune_index)
        target = rng.randrange(len(_preorder(remainder)))
        moved = _replace_at(remainder, target, lambda node, s=subtree: (node, s))
        if canonical_newick(moved) != original:
            return moved
    raise RuntimeError("Could not find a topology-changing SPR move.")


def to_newick(tree: NestedTree, rng: random.Random | None = None) -> str:
    """Write Newick; with rng, child order is shuffled (topology unchanged)."""

    def encode(node: NestedTree) -> str:
        if not isinstance(node, tuple):
            return node
        children = [encode(child) for child in node]
        if rng is not None:
            rng.shuffle(children)
        return "(" + ",".join(children) + ")"

    return encode(tree) + ";"


def canonical_newick(tree: NestedTree) -> str:
    return canonical_topology(parse_newick(to_newick(tree)))


def plain_newick(canonical: str) -> str:
    """Drop the quotes canonical_topology adds around simple labels."""
    plain = canonical.replace("'", "")
    if canonical_topology(parse_newick(plain)) != canonical:
        raise ValueError("Labels need quoting; keep the canonical form instead.")
    return plain


def _tree_edges(tree: NestedTree) -> tuple[str, list[tuple[str, str]], dict[str, str]]:
    edges: list[tuple[str, str]] = []
    labels: dict[str, str] = {}
    counter = 0

    def walk(node: NestedTree) -> str:
        nonlocal counter
        if not isinstance(node, tuple):
            labels[node] = node
            return node
        node_id = f"v{counter}"
        counter += 1
        for child in node:
            edges.append((node_id, walk(child)))
        return node_id

    root = walk(tree)
    return root, edges, labels


def random_one_reticulation_network(
    labels: Sequence[str], rng: random.Random, *, max_attempts: int = 10_000,
) -> tuple[dict, nx.DiGraph, list[str]]:
    """Sample a normal, time-consistent network with h = 1 and two distinct trees.

    Returns the JSON-ready network object, the validated graph and the two
    displayed canonical topologies. Tree edges and the stem above the root
    are subdivided by the reticulation's donor u; the hybrid h subdivides a
    different tree edge. Candidates the validators reject are discarded.
    """
    for _ in range(max_attempts):
        tree = random_tree(labels, rng)
        old_root, edges, leaf_labels = _tree_edges(tree)
        stem = ("rho", old_root)
        donor_edge = rng.choice([stem, *edges])
        hybrid_edge = rng.choice([edge for edge in edges if edge != donor_edge])
        new_edges = [edge for edge in [stem, *edges] if edge not in (donor_edge, hybrid_edge)]
        new_edges += [
            (donor_edge[0], "u"), ("u", donor_edge[1]),
            (hybrid_edge[0], "h"), ("h", hybrid_edge[1]),
            ("u", "h"),
        ]
        # The stem vertex is only scaffolding: drop it and its single edge.
        root_edge = next(edge for edge in new_edges if edge[0] == "rho")
        new_edges.remove(root_edge)
        root = root_edge[1]
        nodes = sorted({node for edge in new_edges for node in edge})
        data = {
            "root": root,
            "nodes": nodes,
            "edges": [list(edge) for edge in sorted(new_edges)],
            "leaf_labels": dict(sorted(leaf_labels.items())),
        }
        try:
            graph = network_from_dict(data)
            times = validate_network(graph, expected_labels=labels)
        except ValueError:
            continue
        topologies = list(displayed_trees(graph))
        if len(topologies) != 2:
            continue
        data["time_assignment"] = {node: times[node] for node in nodes}
        graph.graph["time_assignment"] = data["time_assignment"]
        return data, graph, topologies
    raise RuntimeError("No valid one-reticulation network found within the attempt limit.")
