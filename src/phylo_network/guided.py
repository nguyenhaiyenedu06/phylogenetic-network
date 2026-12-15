from typing import Literal
import time
import tracemalloc
import heapq

from Bio.Phylo.BaseTree import Clade, Tree
import networkx as nx

from .displayed import displayed_trees
from .exhaustive import (
    SearchResult,
    SearchStats,
    _iter_one_reticulation_candidates,
    _is_isomorphic_network,
)
from .io import canonical_topology, parse_newick, same_topology, validate_tree
from .validators import validate_normality, validate_structure, validate_time_consistency


def _leaf_clusters(tree: Tree) -> set[frozenset[str]]:
    clusters: set[frozenset[str]] = set()

    def walk(clade: Clade) -> frozenset[str]:
        if not clade.clades:
            cluster = frozenset({clade.name})
        else:
            parts = [walk(child) for child in clade.clades]
            cluster = frozenset().union(*parts)
        if cluster:
            clusters.add(cluster)
        return cluster

    walk(tree.root)
    return clusters


def _find_common_subtrees(first: Tree, second: Tree) -> set[frozenset[str]]:
    first_clusters = _leaf_clusters(first)
    second_clusters = _leaf_clusters(second)
    leaf_count = len(validate_tree(first))
    return {
        cluster
        for cluster in first_clusters & second_clusters
        if len(cluster) not in (1, leaf_count)
    }


def _nontrivial_clusters(tree: Tree) -> set[frozenset[str]]:
    clusters = _leaf_clusters(tree)
    leaf_count = len(validate_tree(tree))
    return {
        cluster
        for cluster in clusters
        if len(cluster) not in (1, leaf_count)
    }


def _cluster_similarity(
    target_clusters: set[frozenset[str]],
    displayed_clusters: set[frozenset[str]],
) -> float:
    if not target_clusters:
        return 1.0
    union = target_clusters | displayed_clusters
    if not union:
        return 1.0
    return len(target_clusters & displayed_clusters) / len(union)


def _candidate_guidance_score(
    candidate: nx.DiGraph,
    target_topologies: set[str],
    first_clusters: set[frozenset[str]],
    second_clusters: set[frozenset[str]],
    display_cache: dict[int, dict[str, object]],
) -> tuple[int, int, int, int]:
    try:
        topologies = displayed_trees(candidate)
    except ValueError:
        return (-1, 0, 0, 0)
    display_cache[id(candidate)] = topologies

    candidate_cluster_sets = [
        _nontrivial_clusters(parse_newick(topology))
        for topology in topologies
    ]
    candidate_cluster_sets = [clusters for clusters in candidate_cluster_sets if clusters]
    if not candidate_cluster_sets:
        candidate_cluster_sets = [set()]

    first_similarities = [
        _cluster_similarity(first_clusters, candidate_clusters)
        for candidate_clusters in candidate_cluster_sets
    ]
    second_similarities = [
        _cluster_similarity(second_clusters, candidate_clusters)
        for candidate_clusters in candidate_cluster_sets
    ]

    first_similarity = max(first_similarities)
    second_similarity = max(second_similarities)
    exact_count = len(set(topologies) & target_topologies)
    combined_similarity = round((first_similarity + second_similarity) * 1000)
    return (
        exact_count,
        combined_similarity,
        round(first_similarity * 1000),
        round(second_similarity * 1000),
    )
    for topology in topologies:
        candidate_clusters.update(_leaf_clusters(parse_newick(topology)))

    target_matches = sum(
        topology in target_topologies
        for topology in topologies
    )
    common_matches = len(candidate_clusters & common_subtrees)
    exact_display_match = int(
        canonical_topology(first) in topologies
        and canonical_topology(second) in topologies
    )
    return (exact_display_match, target_matches, common_matches)


def _biopython_to_digraph(tree: Tree) -> nx.DiGraph:
    validate_tree(tree)
    graph = nx.DiGraph()
    counter = 0

    def walk(clade: Clade) -> str:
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


def guided_search(
    first: Tree,
    second: Tree,
    *,
    class_mode: Literal["normal", "general"] = "normal",
    beam_width: int = 128,
    trace_memory: bool = True,
) -> SearchResult:
    """Score every candidate, keep the top beam_width, validate only those.

    With trace_memory=False tracemalloc is never started, so runtime_sec has
    no tracing overhead and peak_memory_bytes stays None.
    """
    if class_mode not in ("normal", "general"):
        raise ValueError("class_mode must be 'normal' or 'general'.")
    if isinstance(beam_width, bool) or not isinstance(beam_width, int) or beam_width <= 0:
        raise ValueError("beam_width must be a positive integer.")

    labels_1 = validate_tree(first)
    labels_2 = validate_tree(second)
    if labels_1 != labels_2:
        raise ValueError("Input trees must share the exact same leaf label set.")

    stats = SearchStats(method="guided", class_mode=class_mode)
    owns_tracing = trace_memory and not tracemalloc.is_tracing()
    if owns_tracing:
        tracemalloc.start()
    t0 = time.perf_counter()
    try:
        return _guided_search_validated(first, second, labels_1, stats, beam_width)
    finally:
        stats.runtime_sec = time.perf_counter() - t0
        if owns_tracing:
            _, stats.peak_memory_bytes = tracemalloc.get_traced_memory()
            tracemalloc.stop()


def _guided_search_validated(
    first: Tree,
    second: Tree,
    labels: frozenset[str],
    stats: SearchStats,
    beam_width: int,
) -> SearchResult:
    if same_topology(first, second):
        tree_net = _biopython_to_digraph(first)
        stats.unique_solutions = 1
        stats.states_generated = 1
        stats.states_expanded = 1
        stats.candidates_examined = 0
        return SearchResult(
            status="found_h0",
            optimal_h=0,
            solutions=[tree_net],
            canonical_tree=canonical_topology(first),
            stats=stats,
        )

    common_subtrees = _find_common_subtrees(first, second)
    stats.common_subtrees_found = len(common_subtrees)
    base_graph = _biopython_to_digraph(first)

    target_topologies = {
        canonical_topology(first),
        canonical_topology(second),
    }
    first_clusters = _nontrivial_clusters(first)
    second_clusters = _nontrivial_clusters(second)
    display_cache: dict[int, dict[str, object]] = {}

    top_candidates: list[tuple[tuple[int, int, int, int], int, nx.DiGraph]] = []
    candidate_iterator = iter(_iter_one_reticulation_candidates(base_graph))
    serial = 0
    while True:
        generation_started = time.perf_counter()
        try:
            candidate = next(candidate_iterator)
        except StopIteration:
            break
        stats.generation_sec += time.perf_counter() - generation_started
        stats.candidates_generated += 1

        scoring_started = time.perf_counter()
        score = _candidate_guidance_score(
            candidate,
            target_topologies,
            first_clusters,
            second_clusters,
            display_cache,
        )
        stats.candidates_scored += 1
        stats.scoring_sec += time.perf_counter() - scoring_started

        heapq.heappush(top_candidates, (score, serial, candidate))
        if len(top_candidates) > beam_width:
            heapq.heappop(top_candidates)
        serial += 1

    top_candidates.sort(key=lambda item: item[0], reverse=True)
    examined = [candidate for _, _, candidate in top_candidates]
    stats.candidates_examined = len(examined)
    stats.branches_pruned = stats.candidates_generated - stats.candidates_examined
    stats.states_generated = stats.candidates_generated
    stats.states_expanded = stats.candidates_examined

    unique_solutions: list[nx.DiGraph] = []

    validation_started = time.perf_counter()
    for candidate in examined:
        try:
            validate_structure(candidate, expected_labels=labels, max_reticulations=1)
        except ValueError as exc:
            reason = f"structure: {exc}"
            stats.filtered_reasons[reason] = stats.filtered_reasons.get(reason, 0) + 1
            continue
        stats.passed_structure += 1

        if stats.class_mode == "normal":
            try:
                validate_normality(candidate)
            except ValueError as exc:
                reason = f"normality: {exc}"
                stats.filtered_reasons[reason] = stats.filtered_reasons.get(reason, 0) + 1
                continue
            stats.passed_normality += 1

            try:
                times = validate_time_consistency(candidate)
                candidate.graph["time_assignment"] = times
            except ValueError as exc:
                reason = f"time: {exc}"
                stats.filtered_reasons[reason] = stats.filtered_reasons.get(reason, 0) + 1
                continue
            stats.passed_time += 1

        try:
            displayed_started = time.perf_counter()
            topologies = display_cache.get(id(candidate))
            if topologies is None:
                topologies = displayed_trees(candidate)
                display_cache[id(candidate)] = topologies
            if (
                canonical_topology(first) not in topologies
                or canonical_topology(second) not in topologies
            ):
                stats.filtered_reasons["displayed_mismatch"] = (
                    stats.filtered_reasons.get("displayed_mismatch", 0) + 1
                )
                stats.displayed_check_sec += time.perf_counter() - displayed_started
                continue
        except ValueError as exc:
            reason = f"displayed_error: {exc}"
            stats.filtered_reasons[reason] = stats.filtered_reasons.get(reason, 0) + 1
            stats.displayed_check_sec += time.perf_counter() - displayed_started
            continue
        stats.displayed_check_sec += time.perf_counter() - displayed_started
        stats.matched_displayed += 1

        if not any(
            _is_isomorphic_network(candidate, existing)
            for existing in unique_solutions
        ):
            unique_solutions.append(candidate)

    stats.validation_sec = time.perf_counter() - validation_started
    stats.unique_solutions = len(unique_solutions)
    if unique_solutions:
        return SearchResult(
            status="incomplete" if stats.branches_pruned else "found_h1",
            optimal_h=1,
            solutions=unique_solutions,
            stats=stats,
            complete=stats.branches_pruned == 0,
        )
    if stats.branches_pruned:
        return SearchResult(
            status="incomplete",
            optimal_h=None,
            solutions=[],
            stats=stats,
            complete=False,
        )
    return SearchResult(
        status="no_solution",
        optimal_h=None,
        solutions=[],
        stats=stats,
    )
