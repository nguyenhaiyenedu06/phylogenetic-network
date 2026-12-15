"""Exhaustive search for rooted binary networks with at most one reticulation."""

from dataclasses import dataclass, field
from itertools import product
import time
import tracemalloc
from typing import Literal

from Bio.Phylo.BaseTree import Tree
import networkx as nx
from networkx.algorithms import isomorphism

from .displayed import displays_trees
from .io import canonical_topology, same_topology, validate_tree
from .validators import validate_network, validate_structure


@dataclass
class SearchStats:
    """Metrics collected during exhaustive search for benchmarking."""

    method: str = "exhaustive"
    class_mode: str = "normal"
    candidates_generated: int = 0
    candidates_scored: int = 0
    candidates_examined: int = 0
    branches_pruned: int = 0
    common_subtrees_found: int = 0
    states_generated: int = 0
    states_expanded: int = 0
    passed_structure: int = 0
    passed_normality: int = 0
    passed_time: int = 0
    matched_displayed: int = 0
    unique_solutions: int = 0
    runtime_sec: float = 0.0
    peak_memory_bytes: int | None = None
    filtered_reasons: dict[str, int] = field(default_factory=dict)
    generation_sec: float = 0.0
    scoring_sec: float = 0.0
    validation_sec: float = 0.0
    displayed_check_sec: float = 0.0


@dataclass
class SearchResult:
    """Result container matching docs/theory/model_specification.md Section 7."""

    status: Literal["found_h0", "found_h1", "no_solution", "incomplete"]
    optimal_h: int | None
    solutions: list[nx.DiGraph]
    canonical_tree: str | None = None
    stats: SearchStats = field(default_factory=SearchStats)
    complete: bool = True


def _biopython_to_digraph(tree: Tree) -> nx.DiGraph:
    """Convert a validated rooted binary Biopython Tree into project DiGraph format."""
    validate_tree(tree)
    graph = nx.DiGraph()
    counter = 0

    def walk(clade) -> str:
        nonlocal counter
        if not clade.clades:
            node_id = f"leaf_{clade.name}"
            graph.add_node(node_id, label=clade.name)
            return node_id
        node_id = f"v{counter}"
        counter += 1
        graph.add_node(node_id)
        for child in clade.clades:
            child_id = walk(child)
            graph.add_edge(node_id, child_id)
        return node_id

    root_id = walk(tree.root)
    graph.graph["root"] = root_id
    return graph


def _is_isomorphic_network(g1: nx.DiGraph, g2: nx.DiGraph) -> bool:
    """Check directed isomorphism preserving root and exact leaf species labels."""
    if g1.number_of_nodes() != g2.number_of_nodes() or g1.number_of_edges() != g2.number_of_edges():
        return False

    r1, r2 = g1.graph["root"], g2.graph["root"]

    def node_match(attrs1: dict, attrs2: dict) -> bool:
        return attrs1.get("label") == attrs2.get("label")

    # Tag roots temporarily via a shallow copy of attributes or custom matcher
    # Using DiGraphMatcher with a wrapper check on root mapping
    matcher = isomorphism.DiGraphMatcher(g1, g2, node_match=node_match)
    return any(mapping.get(r1) == r2 for mapping in matcher.isomorphisms_iter())


def _build_candidate_from_edge_pair(
    base_tree: nx.DiGraph,
    edge1: tuple[str, str],
    edge2: tuple[str, str],
    same_edge_order: Literal["u_above_v", "v_above_u"] | None = None,
) -> nx.DiGraph:
    """Subdivide edge1 with u, edge2 with v (reticulation), and add edge u -> v."""
    cand = base_tree.copy()
    u, v = "_u_src", "_v_hyb"

    if edge1 != edge2:
        p1, c1 = edge1
        p2, c2 = edge2
        cand.remove_edges_from([edge1, edge2])
        cand.add_edges_from([(p1, u), (u, c1), (p2, v), (v, c2), (u, v)])
    else:
        p, c = edge1
        cand.remove_edge(p, c)
        if same_edge_order == "u_above_v":
            # p -> u -> v -> c and shortcut u -> v (creates parallel edge u -> v)
            cand.add_edges_from([(p, u), (u, v), (v, c)])
        else:
            # p -> v -> u -> c and back-edge u -> v (creates cycle u <-> v)
            cand.add_edges_from([(p, v), (v, u), (u, c), (u, v)])

    return cand


def _generate_one_reticulation_candidates(base_tree: nx.DiGraph) -> list[nx.DiGraph]:
    return list(_iter_one_reticulation_candidates(base_tree))


def _iter_one_reticulation_candidates(base_tree: nx.DiGraph):
    """Enumerate all candidate 1-reticulation graphs obtained by augmenting base_tree.

    Includes an optional dummy edge above the original root so cases where the
    network root becomes unary and gets suppressed in T1 are also covered.
    """
    # Mode A: augment existing edges of T1 directly
    edges_direct = list(base_tree.edges())
    for e1, e2 in product(edges_direct, repeat=2):
        if e1 != e2:
            yield _build_candidate_from_edge_pair(base_tree, e1, e2)
        else:
            yield _build_candidate_from_edge_pair(base_tree, e1, e2, "u_above_v")
            yield _build_candidate_from_edge_pair(base_tree, e1, e2, "v_above_u")

    # Mode B: attach a top edge above T1's root (covers root-suppression cases)
    lifted = base_tree.copy()
    old_root = lifted.graph["root"]
    top_root = "_rho_top"
    lifted.add_edge(top_root, old_root)
    lifted.graph["root"] = top_root

    top_edge = (top_root, old_root)
    edges_lifted = list(lifted.edges())
    for e1, e2 in product(edges_lifted, repeat=2):
        # Only generate pairs that actually use top_edge (others already covered in Mode A)
        if top_edge not in (e1, e2):
            continue
        orders = (None,) if e1 != e2 else ("u_above_v", "v_above_u")
        for order in orders:
            candidate = _build_candidate_from_edge_pair(lifted, e1, e2, order)
            # The artificial stem is not a vertex of the reconstructed network.
            new_root = next(candidate.successors(top_root))
            candidate.remove_node(top_root)
            candidate.graph["root"] = new_root
            yield candidate


def exhaustive_search(
    first: Tree,
    second: Tree,
    *,
    class_mode: Literal["normal", "general"] = "normal",
    trace_memory: bool = True,
) -> SearchResult:
    """Reconstruct optimal network(s) with h <= 1 via exhaustive enumeration.

    Args:
        first: Validated rooted binary Tree T1.
        second: Validated rooted binary Tree T2 on the same leaf set.
        class_mode:
            - "normal": enforce structure + tree-child + shortcut-free + time-consistency.
            - "general": enforce binary structure only (comparison class in Section 4.2).
        trace_memory: When False, never start tracemalloc, so runtime_sec is
            free of tracing overhead and peak_memory_bytes stays None.

    Owns and closes memory tracing only when no tracing session is active.
    If the caller is already tracing, preserve its session and return
    peak_memory_bytes=None rather than report its global peak as search memory.
    """
    if class_mode not in ("normal", "general"):
        raise ValueError("class_mode must be 'normal' or 'general'.")
    labels_1 = validate_tree(first)
    labels_2 = validate_tree(second)
    if labels_1 != labels_2:
        raise ValueError("Input trees must share the exact same leaf label set.")

    stats = SearchStats(method="exhaustive", class_mode=class_mode)
    owns_tracing = trace_memory and not tracemalloc.is_tracing()
    if owns_tracing:
        tracemalloc.start()
    t0 = time.perf_counter()
    try:
        return _search_validated(first, second, labels_1, stats)
    finally:
        stats.runtime_sec = time.perf_counter() - t0
        if owns_tracing:
            _, stats.peak_memory_bytes = tracemalloc.get_traced_memory()
            tracemalloc.stop()


def _search_validated(
    first: Tree, second: Tree, labels: frozenset[str], stats: SearchStats,
) -> SearchResult:
    """Search valid trees; the public entry point owns profiling cleanup."""

    # Case h = 0: identical rooted topologies
    if same_topology(first, second):
        tree_net = _biopython_to_digraph(first)
        stats.unique_solutions = 1
        return SearchResult(
            status="found_h0",
            optimal_h=0,
            solutions=[tree_net],
            canonical_tree=canonical_topology(first),
            stats=stats,
        )

    # Case h = 1: enumerate all candidate augmentations of T1
    base_graph = _biopython_to_digraph(first)
    raw_candidates = _generate_one_reticulation_candidates(base_graph)
    stats.candidates_generated = len(raw_candidates)
    # Every generated candidate goes through the full validation pipeline.
    stats.candidates_examined = len(raw_candidates)

    unique_solutions: list[nx.DiGraph] = []

    for cand in raw_candidates:
        # 1. Structural check
        try:
            validate_structure(cand, expected_labels=labels, max_reticulations=1)
        except ValueError as exc:
            reason = f"structure: {exc}"
            stats.filtered_reasons[reason] = stats.filtered_reasons.get(reason, 0) + 1
            continue
        stats.passed_structure += 1

        # 2. Normality & Time-consistency checks (when class_mode == "normal")
        if stats.class_mode == "normal":
            try:
                times = validate_network(cand, expected_labels=labels)
                cand.graph["time_assignment"] = times
            except ValueError as exc:
                msg = str(exc)
                if "Tree-child" in msg or "Shortcut" in msg:
                    reason = f"normality: {msg}"
                else:
                    stats.passed_normality += 1
                    reason = f"time: {msg}"
                stats.filtered_reasons[reason] = stats.filtered_reasons.get(reason, 0) + 1
                continue
            stats.passed_normality += 1
            stats.passed_time += 1

        # 3. Displayed-trees check
        try:
            if not displays_trees(cand, first, second):
                stats.filtered_reasons["displayed_mismatch"] = (
                    stats.filtered_reasons.get("displayed_mismatch", 0) + 1
                )
                continue
        except ValueError as exc:
            reason = f"displayed_error: {exc}"
            stats.filtered_reasons[reason] = stats.filtered_reasons.get(reason, 0) + 1
            continue
        stats.matched_displayed += 1

        # 4. Isomorphism deduplication
        if not any(_is_isomorphic_network(cand, existing) for existing in unique_solutions):
            unique_solutions.append(cand)

    stats.unique_solutions = len(unique_solutions)

    if unique_solutions:
        return SearchResult(
            status="found_h1",
            optimal_h=1,
            solutions=unique_solutions,
            stats=stats,
        )
    return SearchResult(
        status="no_solution",
        optimal_h=None,
        solutions=[],
        stats=stats,
    )
