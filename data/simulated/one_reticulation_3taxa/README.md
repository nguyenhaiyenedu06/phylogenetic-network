# Three-species network with one reticulation

[Tiếng Việt](README.vi.md) | English

This is a synthetic example with a known answer, not biological evidence.
`A`, `B` and `C` are placeholder species labels. The generator constructs a
network first, then derives both trees by choosing one incoming edge at `h`.

## Files and reproduction

- `network.json`: the source graph, a time assignment, switching choices,
  generator information and expected answer.
- `tree_1.nwk`: `((A,C),B);` — A and C form a clade.
- `tree_2.nwk`: `(A,(B,C));` — B and C form a clade.

From the repository root, after installing the project:

```powershell
.\.venv\Scripts\python.exe scripts/generate_demo_data.py
.\.venv\Scripts\python.exe -m phylo_network data/simulated/one_reticulation_3taxa/tree_1.nwk data/simulated/one_reticulation_3taxa/tree_2.nwk
```

The generator overwrites these three generated files with the same content.
It uses no randomness, so `random_seed` is `null`. Its configuration is the
explicit source graph and time assignment in the script and JSON. Generator
version 1 and the repository revision identify the construction. No branch
lengths, sequence data or inheritance probabilities are provided.

## Source network

```mermaid
flowchart TD
    r((r)) --> u((u))
    r --> v((v))
    u --> A[A]
    v --> B[B]
    u --> h{h}
    v --> h
    h --> C[C]
```

The graph has seven vertices and seven directed edges. `r` is the root.
`u` and `v` are ordinary tree nodes. `h` is the only reticulation: it has
two parents and one child. Its descendant is C.

| Node | Parents | Children | Relative time |
|---|---|---|---:|
| r | none | u, v | 0 |
| u | r | A, h | 1 |
| v | r | B, h | 1 |
| h | u, v | C | 1 |
| A | u | none | 2 |
| B | v | none | 2 |
| C | h | none | 2 |

## Why the source network meets the model

- It is acyclic and every vertex is reachable from r.
- The root has degree (in=0, out=2), u and v have (1,2), h has (2,1),
  and each labelled leaf has (1,0).
- It is tree-child: r has ordinary tree children, u has leaf A, v has leaf B,
  and h has leaf C. Each internal node therefore has a child of indegree one.
- It has no shortcut: no edge has another directed route between its endpoints.
  Together with tree-child, this makes it normal under the proposal's definition.
- It is time-consistent: both edges entering h join nodes at time 1; every
  other edge strictly increases time. These numbers certify relative order,
  not evolutionary dates or branch lengths.

## How its two trees are obtained

1. Retain `u -> h` and remove `v -> h`. Suppress the resulting unary nodes h
   and v. The result is `((A,C),B);`.
2. Retain `v -> h` and remove `u -> h`. Suppress the resulting unary nodes h
   and u. The result is `(A,(B,C));`.

There are exactly two switching choices because h is the only reticulation
and it has two incoming edges. Both choices give different rooted trees.

## Expected reconstruction result

The minimum number of reticulations is **one**. A network with zero
reticulations is a tree and cannot display both of these distinct rooted
topologies. The supplied network displays both and satisfies the model,
so it supplies a solution with one reticulation.

Use `tree_1.nwk` and `tree_2.nwk` as reconstruction inputs. Keep `network.json`
as the known answer for checking the result; internal node names may change.
The reconstruction should preserve the root, directed connections and leaf
labels up to graph isomorphism. The current CLI validates supplied networks
and extracts their displayed trees, as well as comparing input trees:

```powershell
.\.venv\Scripts\python.exe -m phylo_network --network data/simulated/one_reticulation_3taxa/network.json
```

Initial exhaustive reconstruction is now available:

```powershell
.\.venv\Scripts\python.exe -m phylo_network data/simulated/one_reticulation_3taxa/tree_1.nwk data/simulated/one_reticulation_3taxa/tree_2.nwk --search exhaustive
```

It recovers one normal solution isomorphic to this source network. See the
[implementation guide](../../../docs/theory/network_implementation.md).

This single case checks a basic positive example. It does not establish
algorithm completeness, performance or behavior on real species data.
