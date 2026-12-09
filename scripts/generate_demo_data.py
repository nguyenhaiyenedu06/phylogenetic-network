"""Regenerate the fixed three-species example; this is not a random simulator."""

import json
from pathlib import Path

from phylo_network.io import parse_newick, same_topology


OUTPUT = Path(__file__).resolve().parents[1] / "data" / "simulated" / "one_reticulation_3taxa"


def build_dataset() -> dict[str, str]:
    network = {
        "root": "r",
        "nodes": ["r", "u", "v", "h", "A", "B", "C"],
        "edges": [
            ["r", "u"], ["r", "v"],
            ["u", "A"], ["u", "h"],
            ["v", "B"], ["v", "h"], ["h", "C"],
        ],
        "leaf_labels": {"A": "A", "B": "B", "C": "C"},
        "time_assignment": {"r": 0, "u": 1, "v": 1, "h": 1, "A": 2, "B": 2, "C": 2},
    }
    switches = [
        {"file": "tree_1.nwk", "retained_edge": ["u", "h"], "removed_edge": ["v", "h"]},
        {"file": "tree_2.nwk", "retained_edge": ["v", "h"], "removed_edge": ["u", "h"]},
    ]
    files = {}
    for switch in switches:
        children = {node: [] for node in network["nodes"]}
        for parent, child in network["edges"]:
            if [parent, child] != switch["removed_edge"]:
                children[parent].append(child)

        def encode(node: str) -> str:
            descendants = children[node]
            if not descendants:
                return network["leaf_labels"][node]
            if len(descendants) == 1:
                return encode(descendants[0])
            return "(" + ",".join(encode(child) for child in descendants) + ")"

        files[switch["file"]] = encode(network["root"]) + ";\n"

    first, second = (parse_newick(files[switch["file"]]) for switch in switches)
    if same_topology(first, second):
        raise ValueError("The demonstration must display two different rooted trees.")
    metadata = {
        "dataset_id": "one_reticulation_3taxa",
        "description": "Hand-constructed rooted binary normal, time-consistent network.",
        "source": "Synthetic teaching example; A, B and C are placeholder species labels.",
        "generator": "scripts/generate_demo_data.py",
        "generator_version": 1,
        "random_seed": None,
        "generation_method": "Fixed construction; no randomness or external data.",
        "network": network,
        "displayed_trees": switches,
        "expected": {
            "leaf_count": 3,
            "reticulation_count": 1,
            "normal": True,
            "time_consistent": True,
            "minimum_reticulations": 1,
            "reason": "The trees differ, ruling out h=0; this valid network supplies h=1.",
        },
    }
    files["network.json"] = json.dumps(metadata, indent=2, ensure_ascii=False) + "\n"
    return files


def main() -> None:
    files = build_dataset()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for name, content in files.items():
        (OUTPUT / name).write_text(content, encoding="utf-8")
    print(f"Wrote {len(files)} files to {OUTPUT}")


if __name__ == "__main__":
    main()
