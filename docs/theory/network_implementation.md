# Network validation and displayed-tree extraction

[Tiếng Việt](network_implementation.vi.md) | English

This implements step 4 of the project plan. The
[model specification](model_specification.md) remains the definition of valid
inputs and solutions. Exhaustive and guided reconstruction are not implemented.

## Run the known example

From the repository root, using the installed project environment:

```powershell
.\.venv\Scripts\python.exe -m phylo_network --network data/simulated/one_reticulation_3taxa/network.json
```

This must report a valid normal, time-consistent network with h = 1 and two
distinct displayed trees. Canonical Newick sorts branches and quotes labels,
so the results appear as:

```text
('A',('B','C'));
('B',('A','C'));
```

The second encoding is the same rooted topology as `((A,C),B);`. Child order
does not affect the relationship. Each output also lists its retained and
removed hybrid-parent edges.

To check the supplied network against the two known input trees:

```powershell
$caseDir = 'data/simulated/one_reticulation_3taxa'
.\.venv\Scripts\python.exe -m phylo_network "$caseDir/tree_1.nwk" "$caseDir/tree_2.nwk" --network "$caseDir/network.json"
```

Supplying a valid network that does not display both trees produces an error.
This rejects that candidate; it does not establish that no other network exists.
The original command for comparing two tree files still works without `--network`.

## Representation and loading

[io.py](../../src/phylo_network/io.py) adds `network_from_dict(data)` and
`load_network(path)`. Files can contain either a raw network object or a
dataset object with a `network` field, as in our simulated example.

The in-memory representation is a NetworkX `DiGraph`:

- `network.graph['root']` identifies the root.
- Leaf nodes carry a string `label` attribute; internal nodes have no label.
- Optional `network.graph['time_assignment']` stores the supplied certificate.
- JSON vertex IDs are nonempty strings, separate from species labels.

JSON loading rejects repeated object keys, duplicate vertex IDs and edges,
missing endpoints and malformed fields before constructing a graph. This is
important because `DiGraph` would otherwise merge repeated edges silently.
It then checks binary structure and the one-reticulation limit. Normality and
time consistency are separate checks; successfully loading a graph does not
establish that it satisfies the full model.

## Validator responsibilities

[validators.py](../../src/phylo_network/validators.py) exposes:

| Function | Result on success | Checks |
|---|---|---|
| `validate_structure(network, expected_labels=None)` | Tuple of hybrid vertex IDs | Graph type, self-loops, cycles, root, reachability, degrees, labels and hybrid limit |
| `validate_normality(network)` | `None` | Binary structure, tree-child and absence of shortcuts |
| `validate_time_consistency(network)` | Dictionary of integer times | Equal-time contraction, strict-edge contradictions/cycles and any stored time certificate |
| `validate_network(network, expected_labels=None)` | Dictionary of integer times | All project constraints, including h <= 1 |

Each raises a readable `ValueError` on failure. The full validator fails at
the first violated requirement. The original graph and attributes are not
changed, including on a failed check.

The time certificate uses longest-path levels after equal-time vertices are
merged. For our example this gives r=0, u=v=h=1 and A=B=C=2. A supplied
certificate can use different valid values, including noninteger values;
it must cover exactly the vertices, use finite numbers, and satisfy all edge
constraints. An incorrect supplied certificate is rejected even if another
valid assignment exists. The returned computed certificate is not written
back over the stored one.

`validate_structure(..., max_reticulations=None)` and the independent
normality/time checks can inspect larger binary graphs for diagnostic tests.
The full model validator always uses h <= 1. Displayed-tree extraction also
enforces h <= 1; the larger test fixtures do not extend the project scope.

## Displayed-tree extraction

[displayed.py](../../src/phylo_network/displayed.py) exposes
`displayed_trees(network)` and `displays_trees(network, first, second)`.

`displayed_trees` returns a dictionary whose keys are distinct canonical
Newick strings. Each value lists all `Switching` witnesses for that topology,
with `retained_edges` and `removed_edges` from the original graph.

The extractor validates structure, enumerates hybrid-parent choices, and for
each choice works on a copy. It removes unused incoming edges and branches
without labelled descendants. A reverse topological traversal builds a
Biopython tree, bypassing unary vertices; this also promotes a sole child of
the root. It checks the result is binary and retains exactly the original
species labels, then canonicalizes and deduplicates it. With h=0, the single
empty switching returns the tree itself.

Normality and time consistency are deliberately checked separately from
extraction. A structurally valid comparison-class network may display the
required trees while failing the model. A future search must therefore use
both the full validator and the display comparison:

```python
from phylo_network.io import load_network, load_tree_pair, validate_tree
from phylo_network.validators import validate_network
from phylo_network.displayed import displayed_trees, displays_trees

network = load_network('data/simulated/one_reticulation_3taxa/network.json')
first, second = load_tree_pair(
    'data/simulated/one_reticulation_3taxa/tree_1.nwk',
    'data/simulated/one_reticulation_3taxa/tree_2.nwk',
)
times = validate_network(network, expected_labels=validate_tree(first))
assert displays_trees(network, first, second)
for topology, witnesses in displayed_trees(network).items():
    print(topology, witnesses)
```

## Verification and limits

Tests cover the known network and a zero-hybrid tree, a hybrid carrying a
multi-leaf subtree, invalid structures and JSON, incorrect time certificates,
shortcuts, tree-child failure, temporal cycles created by contraction,
root cleanup, duplicate displayed topologies, switching witnesses, internal
renaming, child order, punctuation in labels, graph immutability and CLI errors.
See [network fixtures](../../tests/fixtures/networks/README.md) for the examples.

For n vertices and m edges, structure and tree-child checks are linear.
The current shortcut check performs a reachability query per edge, costing
O(m(n+m)). Temporal checking uses union-find and a quotient DAG. Extraction
tries at most two switchings in the accepted model; graph cleanup is linear
per choice, followed by the existing canonical tree encoding. That encoding
uses recursive strings and is intended for the project's small tree sizes.

Graph operations use NetworkX 3.6.1, pinned alongside Biopython in
`pyproject.toml`; [NetworkX documentation](https://networkx.org/documentation/networkx-3.6/)
describes the underlying graph APIs. This milestone checks a supplied network;
it does not generate candidates, prove search completeness, infer historical
events from sequence data, or prepare the published Heliconius Newick pair.
