# Model specification: two rooted trees, at most one reticulation

[Tiếng Việt](model_specification.vi.md) | English

Version 1, 2026-12-09. This document formalizes Section 4 of the
[project proposal](../proposal/proposal.md). It is the acceptance contract for
the network validators, displayed-tree extraction and search algorithms.
The validators and extractor are implemented; see the
[implementation guide](network_implementation.md) for APIs, commands and checks.

## 1. Problem and scope

Given two rooted binary trees T1 and T2 on the same finite set X of species
labels, find a rooted binary network N that:

1. has exactly the leaf labels X;
2. is normal;
3. is time-consistent under Section 5;
4. has h(N) in {0, 1}, where h(N) counts reticulation vertices;
5. displays both input trees under Section 6.

Minimize h(N). Return all optimal solutions up to directed graph isomorphism
that preserves the root and each leaf label. Internal vertex names have no
biological meaning and must not distinguish solutions.

Only topology is used. Sequence alignment, tree inference from sequences,
branch-length fitting, inheritance probabilities and networks with two or more
reticulations are outside this model. A failure in this class is not evidence
that hybridization is absent or that no larger network exists.

## 2. Tree input contract

- Each input file contains exactly one Newick tree terminated by `;`.
- The supplied outermost node is the root. No biological root is inferred,
  and an explicit unrooted marker `[&U]` is rejected.
- There are at least two leaves. Every internal node, including the root,
  has exactly two children. Unary nodes and multifurcations are rejected,
  rather than suppressed or resolved during input loading.
- Each leaf has a nonempty string label, unique within its tree. Labels are
  case-sensitive and must match exactly between trees; no automatic aliasing,
  species removal or intersection of leaf sets is performed.
- Child order, branch lengths, comments, internal labels and support values
  do not participate in topology comparison.

For example, `(A,(B,C));` and `((C:0.3,B:0.2)95:0.1,A:0.4);` are the same
rooted topology. `(B,(A,C));` is different. Identical unrooted relationships
alone do not establish identical rooted topology.

The existing implementation is [src/phylo_network/io.py](../../src/phylo_network/io.py).
Its canonical topology recursively sorts the encodings of the two children
and quotes leaf labels, ignoring all non-topological annotations.

## 3. Network structure and node degrees

N = (V, E) is a finite directed simple graph: no self-loop and no duplicate
ordered edge. It must be acyclic, have exactly one root rho, and every vertex
must be reachable from rho. Its allowed vertex types are:

| Vertex type | Indegree | Outdegree | Leaf label |
|---|---:|---:|---|
| Root rho | 0 | 2 | None |
| Internal tree vertex | 1 | 2 | None |
| Reticulation (hybridization) vertex | 2 | 1 | None |
| Leaf | 1 | 0 | Exactly one member of X |

Every vertex must fit exactly one row. Leaves are in bijection with X:
no duplicate labels, extra labels, missing labels or unlabelled sinks.
There is at most one reticulation and no permanent (1,1) vertices in the
source network. Temporary (1,1) vertices are allowed during tree extraction.

An edge's type is determined by its **target**. An edge entering a reticulation
is a reticulation edge; every other edge is a tree edge. Vertex IDs and leaf
labels are different concepts, even if an example uses the same strings.

For JSON data, the existing example stores this graph under `network`, using
`nodes`, `edges`, `root`, and `leaf_labels` (vertex ID to species label).
An optional `time_assignment` stores a certificate; times are not needed to
define the input topology. Check duplicate edges before conversion to a graph
representation that would silently merge them.
Vertex IDs must be unique, the declared root and all edge endpoints must exist,
and `leaf_labels` must map exactly the leaves. If a supplied time certificate
is checked, it must cover every vertex with a real value and satisfy every
edge constraint in Section 5.

## 4. Normality

### Tree-child condition

Every non-leaf vertex v must have at least one child w with indegree(w) = 1.
The child can be an ordinary tree vertex or a labelled leaf. This applies
to the root and reticulations as well as other internal vertices.

### No shortcuts

An edge (u,v) is a shortcut when another directed path from u to v exists
after that edge is removed. In a valid simple DAG this alternative path
has at least two edges. The network is shortcut-free if no edge is a shortcut.

An implementation can test each edge by checking reachability from u to v
in N minus that edge. Restore the edge before testing the next one.

### Combined requirement

Normal(N) = TreeChild(N) AND ShortcutFree(N), after the structural conditions
in Section 3 have passed. A DAG by itself does not establish normality.
These definitions follow the normal-network terminology in [1, Section 2].

## 5. Time consistency

Require a function t: V -> R satisfying, for every edge (u,v):

- t(u) = t(v) if v is a reticulation;
- t(u) < t(v) otherwise.

In particular, both parents of a reticulation and the reticulation itself
have the same time. Time increases from ancestors toward descendants on
tree edges. It is a relative ordering, not a molecular-clock estimate.
Leaves do not have to share one time. Ordinary DAG topological numbering
does not suffice because it makes reticulation edges increase as well.

This is the project's explicit convention from the proposal. Do not replace
it by a different temporal convention when interpreting an external data set.

### Decision procedure and certificate

1. Form equivalence classes by merging each reticulation with each parent.
   Take the transitive closure of these equalities.
2. For every tree edge (u,v), add a strict edge [u] -> [v] between classes.
3. A strict edge within one class is a contradiction: reject.
4. A directed cycle among classes is a contradiction: reject.
5. Otherwise assign each class its position in a topological ordering and
   give each original vertex its class's value. Return this assignment as
   a certificate.

Why this works: equality edges force the merges. Any self-edge or cycle of
strict inequalities would require t(a) < t(a). Conversely, a topological
ordering of the remaining class DAG satisfies every strict inequality and
assigns equal values to merged vertices. Integer times therefore suffice
even though the definition allows real values.

Normality and time consistency are named requirements to check explicitly;
do not assume they give independent rejection cases within h <= 1.

## 6. Extracting displayed trees

Validate the source network structure before extraction. For every choice of
one incoming edge at each reticulation, use a fresh copy of the graph:

1. Retain the chosen incoming edge at every reticulation and remove its other
   incoming edge. Retain all other edges initially.
2. Keep only vertices reachable from the root that can also reach a leaf
   labelled in X. Equivalently, remove dead branches with no labelled
   descendant. Never discard a required label to make a comparison succeed.
3. Suppress each vertex of indegree one and outdegree one: replace p -> v -> c
   by p -> c and remove v. Repeat until none remain.
4. If the root has exactly one child, remove it and promote its child to root.
   Repeat if needed. This is cleanup of the switching, not input rerooting.
5. Check that the result is a rooted binary tree on exactly X. An invalid
   result must be reported as an extraction failure, not compared as a tree.
6. Canonicalize its rooted, leaf-labelled topology and remove duplicate trees.

With h = 0 there is one empty switching choice: the network is already a tree.
With h = 1 there are two switching choices, so at most two distinct results.
Do not count the same topology twice if it occurs through different choices.
Keep the retained/removed edge choice alongside each result for debugging.

Write D(N) for the resulting set of distinct canonical trees. The network
displays an input tree Ti exactly when canonical(Ti) belongs to D(N).
This is the full-leaf-set binary specialization of displaying in [1, Section 2].
The project does not compare arbitrary subsets of species or nonbinary trees.

## 7. Optimal answer and interpretation

- If T1 and T2 have the same rooted topology, return that tree as the optimal
  h = 0 solution; searching for a one-reticulation explanation is unnecessary.
- Otherwise h = 0 is impossible. A valid solution with h = 1 is optimal,
  and its display set is exactly {T1,T2}, because two different required
  trees exhaust the at-most-two switching results.
- A binary normal network is determined by its full display set [1, Abstract;
  2, Introduction]. Consequently there is at most one normal h = 1 solution
  for two different input trees, up to root- and leaf-preserving isomorphism.
  Multiple nonisomorphic answers can be studied in the broader comparison
  class only when the normality condition is relaxed.

Distinguish these outcomes in a future search result:

| Outcome | Meaning |
|---|---|
| Invalid input | A tree violates Section 2; search was not run |
| Found, h = 0 | Equal rooted input topologies |
| Found, h = 1 | A network passed every requirement and displays both trees |
| No solution in model | A complete search excluded all candidates in this class |
| Incomplete | Timeout, resource limit or heuristic exhaustion; existence is unresolved |

An incomplete search must never be labelled 'no solution'. Completeness of
the eventual exhaustive candidate generator needs its own argument; this
model specification does not establish that an implementation is complete.

## 8. Worked example and acceptance checks

The [three-species simulated case](../../data/simulated/one_reticulation_3taxa/README.md)
has edges r->u, r->v, u->A, u->h, v->B, v->h, h->C.
Its root is r and its only reticulation is h.

- Tree-child witnesses: r has u, u has A, v has B, and h has C.
- No edge has an alternative route with the same endpoints.
- A time certificate is t(r)=0, t(u)=t(v)=t(h)=1, and t(A)=t(B)=t(C)=2.
- Retaining u->h gives `((A,C),B);`; retaining v->h gives `(A,(B,C));`.
- The input trees differ and the network is valid, so the optimum is h = 1.

The validators/extractor must also reject a self-loop, repeated edge,
cycle, disconnected vertex, wrong node degree, missing or duplicate leaf
label, too many reticulations, a failed tree-child witness, a shortcut, and
inconsistent time constraints. Not all such failures need independent valid
one-reticulation witnesses: validators may be tested on broader intermediate
graphs. Check structure first to avoid misleading higher-level conclusions.

Compare a reconstructed answer with the source by directed graph isomorphism
preserving the root and labels, not by equality of internal IDs. Changing
internal IDs or permuting Newick child order must not change the outcome.

## References and implementation status

1. Bordewich, Linz and Semple, *When is a set of phylogenetic trees displayed
   by a normal network?*, [arXiv:2407.06638](https://arxiv.org/abs/2407.06638).
2. The same authors' [May 2, 2026 manuscript](https://www.math.canterbury.ac.nz/~c.semple/papers/BLS24.pdf),
   Introduction and Section 2. The project uses binary networks, not the
   more general semi-binary class also treated in that paper.
3. [Project proposal](../proposal/proposal.md), Sections 4, 5.1 and 5.4:
   project scope, time convention and planned algorithm.

Implemented: tree loading, tree input validation, canonical topology comparison,
network structure/normality/time validators, displayed-tree extraction for
h <= 1, and a CLI for checking a supplied network against an input tree pair.
`tests/test_demo_data.py` independently checks the fixed example;
`tests/test_networks.py` checks the reusable modules on valid and invalid graphs.
An initial exhaustive search and directed-isomorphism deduplication are now
implemented, with root-suppression and profiling regressions. The Python API
returns found_h0, found_h1, no_solution or incomplete. Guided search uses
top-k candidate pruning and is not a complete search. Automatic timeouts are
not implemented. A general completeness proof remains separate from the
regression tests. An incomplete result may include solutions already found.
See the
[implementation guide](network_implementation.md) for usage and limitations.
