"""Load rooted binary Newick trees and compare leaf-labelled topologies."""

from io import StringIO
import json
from pathlib import Path
import re

import networkx as nx

from Bio import Phylo
from Bio.Phylo.BaseTree import Clade, Tree
from Bio.Phylo.NewickIO import NewickError

from .validators import validate_structure


_TOKEN = re.compile(
    r"\s*(?:(?P<comment>\[[^\[\]]*\])|(?P<punct>[(),;])|"
    r"(?P<length>:\s*[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)|"
    r"(?P<name>'(?:[^']|'')*'|[^\s\[\](),:;']+))"
)


def _check_syntax(text: str) -> None:
    """Reject incomplete syntax that the permissive Biopython parser accepts."""
    tokens = []
    position = 0
    while position < len(text):
        match = _TOKEN.match(text, position)
        if match is None:
            raise ValueError(f"Invalid Newick syntax near character {position + 1}.")
        position = match.end()
        if match.lastgroup == "comment":
            if match.group("comment").strip().upper() == "[&U]":
                raise ValueError("Unrooted trees are not supported; supply a rooted tree.")
        else:
            tokens.append((match.lastgroup, match.group(match.lastgroup)))

    index = 0

    def take(kind: str, value: str | None = None) -> bool:
        nonlocal index
        if index < len(tokens) and tokens[index][0] == kind:
            if value is None or tokens[index][1] == value:
                index += 1
                return True
        return False

    def subtree() -> None:
        if take("punct", "("):
            subtree()
            while take("punct", ","):
                subtree()
            if not take("punct", ")"):
                raise ValueError("Invalid Newick syntax: expected ')'.")
            take("name")
        elif not take("name"):
            raise ValueError("Invalid Newick syntax: expected a leaf label or '('.")
        take("length")

    subtree()
    if not take("punct", ";") or index != len(tokens):
        raise ValueError("Supply exactly one Newick tree ending in ';'.")


def validate_tree(tree: Tree) -> frozenset[str]:
    """Require a rooted binary tree with at least two uniquely labelled leaves."""
    if not tree.rooted:
        raise ValueError("Tree must be rooted.")
    labels = set()
    for clade in tree.find_clades():
        if clade.clades:
            if len(clade.clades) != 2:
                raise ValueError("Every internal node, including the root, must have two children.")
        else:
            if not clade.name or not clade.name.strip():
                raise ValueError("Every leaf must have a nonempty label.")
            if clade.name in labels:
                raise ValueError(f"Duplicate leaf label: {clade.name!r}.")
            labels.add(clade.name)
    if len(labels) < 2:
        raise ValueError("A tree must contain at least two leaves.")
    return frozenset(labels)


def parse_newick(text: str) -> Tree:
    """Parse one tree, treating its outermost node as the supplied root.

    Branch lengths, internal labels, support values and comments are retained
    by Biopython, but ignored when comparing topology. No rerooting is done.
    """
    text = text.strip()
    _check_syntax(text)
    try:
        tree = Phylo.read(StringIO(text), "newick", rooted=True)
    except (NewickError, ValueError) as exc:
        raise ValueError(f"Invalid Newick tree: {exc}") from exc
    validate_tree(tree)
    return tree


def load_newick(path: str | Path) -> Tree:
    """Read one UTF-8 Newick file; report validation failures with its path."""
    path = Path(path)
    try:
        return parse_newick(path.read_text(encoding="utf-8-sig"))
    except ValueError as exc:
        raise ValueError(f"{path}: {exc}") from exc


def load_tree_pair(first: str | Path, second: str | Path) -> tuple[Tree, Tree]:
    """Read two valid trees and require identical leaf-label sets."""
    trees = load_newick(first), load_newick(second)
    left, right = (validate_tree(tree) for tree in trees)
    if left != right:
        raise ValueError(
            "Trees must have the same leaf labels. "
            f"Only in first: {sorted(left - right)}; only in second: {sorted(right - left)}."
        )
    return trees


def canonical_topology(tree: Tree) -> str:
    """Return deterministic Newick with sorted children and quoted leaf labels."""
    validate_tree(tree)

    def encode(clade: Clade) -> str:
        if not clade.clades:
            return "'" + clade.name.replace("'", "''") + "'"
        return "(" + ",".join(sorted(encode(child) for child in clade.clades)) + ")"

    return encode(tree.root) + ";"


def same_topology(first: Tree, second: Tree) -> bool:
    """Compare rooted topology and leaf labels, ignoring child order."""
    return canonical_topology(first) == canonical_topology(second)


def network_from_dict(data: dict) -> nx.DiGraph:
    """Build a structurally valid network without silently merging bad input.

    Accept the 'network' object from our simulated JSON format. Vertex IDs
    must be nonempty strings. Normality/time consistency are checked separately.
    """
    if not isinstance(data, dict):
        raise ValueError("Network JSON must be an object.")
    nodes, edges = data.get("nodes"), data.get("edges")
    root, labels = data.get("root"), data.get("leaf_labels")
    if not isinstance(nodes, list) or not all(isinstance(node, str) and node.strip() for node in nodes):
        raise ValueError("Network nodes must be a list of nonempty string IDs.")
    if len(nodes) != len(set(nodes)):
        raise ValueError("Duplicate vertex IDs in network input.")
    if not isinstance(root, str) or root not in nodes:
        raise ValueError("Network must declare an existing root vertex.")
    if not isinstance(labels, dict) or not set(labels) <= set(nodes):
        raise ValueError("leaf_labels must map existing vertex IDs to species labels.")
    if not isinstance(edges, list):
        raise ValueError("Network edges must be a list of [parent, child] pairs.")
    checked_edges = []
    seen = set()
    for edge in edges:
        if not isinstance(edge, (list, tuple)) or len(edge) != 2 or not all(isinstance(node, str) for node in edge):
            raise ValueError("Each edge must contain exactly two string vertex IDs.")
        pair = tuple(edge)
        if not set(pair) <= set(nodes):
            raise ValueError(f"Edge references an unknown vertex: {pair!r}.")
        if pair in seen:
            raise ValueError(f"Duplicate edge in network input: {pair!r}.")
        seen.add(pair)
        checked_edges.append(pair)
    network = nx.DiGraph(root=root)
    network.add_nodes_from(nodes)
    network.add_edges_from(checked_edges)
    nx.set_node_attributes(network, labels, "label")
    if "time_assignment" in data:
        if not isinstance(data["time_assignment"], dict):
            raise ValueError("time_assignment must be an object mapping vertices to times.")
        network.graph["time_assignment"] = data["time_assignment"].copy()
    validate_structure(network)
    return network


def _unique_json_object(pairs: list[tuple[str, object]]) -> dict:
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate JSON key: {key!r}.")
        result[key] = value
    return result


def load_network(path: str | Path) -> nx.DiGraph:
    """Load a raw network object or a dataset JSON containing 'network'."""
    path = Path(path)
    try:
        data = json.loads(path.read_text(encoding="utf-8-sig"), object_pairs_hook=_unique_json_object)
        if isinstance(data, dict) and "network" in data:
            data = data["network"]
        return network_from_dict(data)
    except ValueError as exc:
        raise ValueError(f"{path}: {exc}") from exc
