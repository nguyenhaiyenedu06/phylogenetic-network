# Network fixtures

[Tiếng Việt](README.vi.md) | English

- `one_reticulation.json`: a valid normal, time-consistent network with
  displayed trees `((A,C),B);` and `(A,(B,C));`. These are the topologies of
  `../tree_b.nwk` and `../tree_a.nwk`, respectively.
- `shortcut.json`: valid binary structure with one reticulation, but the edge
  r->h duplicates r->u->h. It is tree-child, not normal, and time-inconsistent.
  Both switchings display `(A,B);`; the second switching needs unary-root
  suppression. Used to test deduplication and preservation of both witnesses.
- `duplicate_edge.json`: reject at the JSON boundary before a DiGraph can
  silently merge its repeated edge.
- `time_cycle_two_reticulations.json`: a structurally binary normal DAG with
  two reticulations. Time equalities merge {p,b,h1} and {q,a,h2}; strict edges
  p->a and q->b induce a cycle between these classes. Reject from the project
  model for its reticulation count; use independent checks to test the temporal
  cycle case without confusing it with a cycle in the original graph.
- `not_tree_child.json`: a binary DAG with two reticulations. Vertex p has
  only hybrid children, violating tree-child. It has a valid time assignment.
  Also outside the project's one-reticulation bound.

The larger fixtures test individual validators on intermediate graphs. They
do not extend the accepted model or displayed-tree extraction beyond h <= 1.
