"""Compare two Newick files: python -m phylo_network first.nwk second.nwk."""

import argparse

from .displayed import displayed_trees
from .io import canonical_topology, load_network, load_tree_pair, same_topology, validate_tree
from .validators import validate_network


def main() -> None:
    parser = argparse.ArgumentParser(description="Compare rooted binary trees or validate a supplied network.")
    parser.add_argument("first", nargs="?", help="First Newick file")
    parser.add_argument("second", nargs="?", help="Second Newick file")
    parser.add_argument("--network", help="Network JSON to validate and extract displayed trees from")
    args = parser.parse_args()
    if bool(args.first) != bool(args.second):
        parser.error("Supply both Newick files together.")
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
    print(f"First:  {canonical_topology(first)}")
    print(f"Second: {canonical_topology(second)}")
    if same_topology(first, second):
        print("Same rooted topology: the tree itself is the h = 0 solution.")
    else:
        print("Different rooted topologies: network reconstruction is the next step.")


if __name__ == "__main__":
    main()
