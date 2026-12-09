"""Extract distinct displayed trees from a binary network with h <= 1."""

from collections.abc import Hashable
from dataclasses import dataclass
from itertools import product

from Bio.Phylo.BaseTree import Clade, Tree
import networkx as nx

from .io import canonical_topology, validate_tree
from .validators import validate_structure


@dataclass(frozen=True)
class Switching:
    """The original edges selected/deleted for one displayed-tree embedding."""

    retained_edges: tuple[tuple[Hashable, Hashable], ...]
    removed_edges: tuple[tuple[Hashable, Hashable], ...]


def displayed_trees(network: nx.DiGraph) -> dict[str, list[Switching]]:
    """Map canonical Newick topologies to all their switching witnesses.

    Require valid binary structure and h <= 1, but not normality or temporal
    consistency: extraction can also inspect comparison-class candidates.
    The source graph and its attributes are never modified.
    """
    hybrids = validate_structure(network)
    expected_labels = {data["label"] for node, data in network.nodes(data=True) if network.out_degree(node) == 0}
    parents = [tuple(network.predecessors(hybrid)) for hybrid in hybrids]
    results = {}
    for choices in product(*parents):
        retained = tuple(zip(choices, hybrids))
        removed = tuple((parent, hybrid) for hybrid, chosen in zip(hybrids, choices)
                        for parent in network.predecessors(hybrid) if parent != chosen)
        switched = network.copy()
        switched.remove_edges_from(removed)
        root = network.graph["root"]
        reachable = nx.descendants(switched, root) | {root}
        useful = set()
        for leaf in network:
            if network.out_degree(leaf) == 0:
                useful.update(nx.ancestors(switched, leaf) | {leaf})
        switched = switched.subgraph(reachable & useful)
        if root not in switched:
            raise ValueError("Displayed-tree extraction lost the root and required leaves.")

        clades = {}
        for node in reversed(list(nx.topological_sort(switched))):
            children = [clades[child] for child in switched.successors(node)]
            if not children:
                label = network.nodes[node].get("label")
                if label is None:
                    raise ValueError("Displayed-tree extraction produced an unlabelled leaf.")
                clades[node] = Clade(name=label)
            elif len(children) == 1:
                # Suppress unary nodes, including repeated unary roots.
                clades[node] = children[0]
            else:
                clades[node] = Clade(clades=children)
        tree = Tree(root=clades[root], rooted=True)
        if validate_tree(tree) != expected_labels:
            raise ValueError("Displayed-tree extraction changed the species set.")
        topology = canonical_topology(tree)
        results.setdefault(topology, []).append(Switching(retained, removed))
    return dict(sorted(results.items()))


def displays_trees(network: nx.DiGraph, first: Tree, second: Tree) -> bool:
    """Test whether both rooted trees are displayed; model checks are separate."""
    topologies = displayed_trees(network)
    return canonical_topology(first) in topologies and canonical_topology(second) in topologies
