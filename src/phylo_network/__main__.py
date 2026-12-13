"""Compare two Newick files: python -m phylo_network first.nwk second.nwk."""

import argparse

from .displayed import displayed_trees
from .exhaustive import exhaustive_search
from .guided import guided_search
from .io import canonical_topology, load_network, load_tree_pair, same_topology, validate_tree
from .validators import validate_network


def main() -> None:
    parser = argparse.ArgumentParser(description="Compare rooted binary trees or validate a supplied network.")
    parser.add_argument("first", nargs="?", help="First Newick file")
    parser.add_argument("second", nargs="?", help="Second Newick file")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--network", help="Network JSON to validate and extract displayed trees from")
    modes.add_argument(
        "--search", choices=["exhaustive", "guided"],
        help="Reconstruct optimal network (h <= 1) using the specified algorithm",
    )
    parser.add_argument(
        "--class-mode", choices=["normal", "general"], default="normal",
        help="Network class constraint when using --search (default: normal)",
    )
    parser.add_argument(
        "--beam-width", type=int, default=128,
        help="Maximum candidate branch count for --search guided (default: 128)",
    )
    args = parser.parse_args()
    if bool(args.first) != bool(args.second):
        parser.error("Supply both Newick files together.")
    if args.search and not args.first:
        parser.error("Search requires two Newick files.")
    if not args.first and not args.network:
        parser.error("Supply two Newick files, --network JSON, or both.")
    try:
        trees = load_tree_pair(args.first, args.second) if args.first else None
        if args.network:
            network = load_network(args.network)
            times = validate_network(network, validate_tree(trees[0]) if trees else None)
            topologies = displayed_trees(network)
            if trees and not all(canonical_topology(tree) in topologies for tree in trees):
                raise ValueError("The supplied network does not display both input trees.")
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    if args.network:
        reticulations = sum(network.in_degree(node) == 2 for node in network)
        print(f"Valid network: h = {reticulations}; normal; time-consistent.")
        print(f"Time certificate: {times}")
        print(f"Distinct displayed trees: {len(topologies)}")
        for topology, witnesses in topologies.items():
            print(f"  {topology}")
            for witness in witnesses:
                print(f"    Retained: {witness.retained_edges}; removed: {witness.removed_edges}")
        if trees:
            print("The supplied network displays both input trees.")
        return
    first, second = trees
    if args.search:
        if args.search == "exhaustive":
            res = exhaustive_search(first, second, class_mode=args.class_mode)
        else:
            res = guided_search(
                first,
                second,
                class_mode=args.class_mode,
                beam_width=args.beam_width,
            )
        print(f"Status: {res.status} | Optimal h: {res.optimal_h} | Unique solutions: {res.stats.unique_solutions}")
        print(
            f"Stats ({res.stats.class_mode}): generated={res.stats.candidates_generated}, "
            f"examined={res.stats.candidates_examined}, pruned={res.stats.branches_pruned}, "
            f"common_subtrees={res.stats.common_subtrees_found}, "
            f"valid_struct={res.stats.passed_structure}, valid_normal={res.stats.passed_normality}, "
            f"valid_time={res.stats.passed_time}, matched={res.stats.matched_displayed}, "
            f"time={res.stats.runtime_sec:.4f}s"
        )
        print(f"Complete: {res.complete}")
        for idx, sol in enumerate(res.solutions, start=1):
            print(f"--- Solution #{idx} ---")
            print(f"  Root: {sol.graph['root']}")
            print(f"  Edges: {sorted(sol.edges())}")
            if "time_assignment" in sol.graph:
                print(f"  Time certificate: {sol.graph['time_assignment']}")
        return

    print(f"First:  {canonical_topology(first)}")
    print(f"Second: {canonical_topology(second)}")
    if same_topology(first, second):
        print("Same rooted topology: the tree itself is the h = 0 solution.")
    else:
        print("Different rooted topologies: network reconstruction is the next step.")


if __name__ == "__main__":
    main()
