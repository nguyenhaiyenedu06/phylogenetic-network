/*
 * Pure logic for the ButterflAI game.
 *
 * Mirrors docs/theory/model_specification.md: rooted binary trees in Newick,
 * networks with at most one reticulation, normality (tree-child + no shortcut),
 * time consistency (Section 5) and displayed-tree extraction (Section 6).
 *
 * Works in the browser (window.PN) and in Node (module.exports) so it can be tested.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PN = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- Trees ----------
  // A tree is {name} for a leaf or {kids: [left, right]} for an internal vertex.

  function parseNewick(text) {
    let s = String(text).replace(/\s+/g, '');
    if (!s.endsWith(';')) throw new Error('Newick phải kết thúc bằng ;');
    s = s.slice(0, -1);
    let i = 0;
    const skipMeta = () => { while (i < s.length && !',()'.includes(s[i])) i++; };
    function node() {
      if (s[i] === '(') {
        i++;
        const kids = [node()];
        while (s[i] === ',') { i++; kids.push(node()); }
        if (s[i] !== ')') throw new Error('Thiếu dấu )');
        i++;
        skipMeta();
        if (kids.length !== 2) throw new Error('Mỗi đỉnh trong phải có đúng hai con');
        return { kids };
      }
      const start = i;
      while (i < s.length && !',():'.includes(s[i])) i++;
      const name = s.slice(start, i);
      skipMeta();
      if (!name) throw new Error('Lá thiếu nhãn');
      return { name };
    }
    const t = node();
    if (i !== s.length) throw new Error('Ký tự thừa sau cây');
    const names = leafNames(t);
    if (new Set(names).size !== names.length) throw new Error('Nhãn lá bị trùng');
    if (names.length < 2) throw new Error('Cây cần ít nhất hai lá');
    return t;
  }

  const isLeaf = (t) => t.name !== undefined;
  function leafNames(t) { return isLeaf(t) ? [t.name] : t.kids.flatMap(leafNames); }
  function minLeaf(t) { return leafNames(t).sort()[0]; }

  // Canonical rooted topology: children ordered by their smallest leaf label.
  function canon(t) {
    if (isLeaf(t)) return t.name;
    const k = [...t.kids].sort((a, b) => (minLeaf(a) < minLeaf(b) ? -1 : 1));
    return '(' + k.map(canon).join(',') + ')';
  }

  function treeToNet(t, prefix) {
    const p = prefix || 't';
    let n = 0;
    const net = { root: null, nodes: [], edges: [], labels: {} };
    function walk(x) {
      if (isLeaf(x)) { net.nodes.push(x.name); net.labels[x.name] = x.name; return x.name; }
      const id = p + n++;
      net.nodes.push(id);
      for (const k of x.kids) net.edges.push([id, walk(k)]);
      return id;
    }
    net.root = walk(t);
    return net;
  }

  // ---------- Graph helpers ----------

  function adj(net) {
    const ch = {}, pa = {};
    for (const v of net.nodes) { ch[v] = []; pa[v] = []; }
    for (const [a, b] of net.edges) {
      if (ch[a]) ch[a].push(b);
      if (pa[b]) pa[b].push(a);
    }
    return { ch, pa };
  }

  function topo(net) {
    const { ch, pa } = adj(net);
    const deg = {};
    for (const v of net.nodes) deg[v] = pa[v].length;
    const q = net.nodes.filter((v) => deg[v] === 0);
    for (let k = 0; k < q.length; k++) for (const w of ch[q[k]]) if (--deg[w] === 0) q.push(w);
    return q.length === net.nodes.length ? q : null;
  }

  function hybrids(net) {
    const { pa } = adj(net);
    return net.nodes.filter((v) => pa[v].length === 2);
  }

  const isHybridEdge = (net, e) => adj(net).pa[e[1]].length === 2;

  // ---------- Section 3: structure ----------

  function checkStructure(net, maxH) {
    const limit = maxH === undefined ? 1 : maxH;
    const probs = [];
    const ids = new Set(net.nodes);
    if (ids.size !== net.nodes.length) probs.push({ code: 'dupnode', msg: 'Mã đỉnh bị trùng.' });
    const seen = new Set();
    for (const [a, b] of net.edges) {
      if (!ids.has(a) || !ids.has(b)) probs.push({ code: 'missing', msg: `Cạnh ${a}→${b} có đầu mút không tồn tại.` });
      if (a === b) probs.push({ code: 'loop', msg: `Khuyên tại ${a}.`, nodes: [a] });
      const k = a + '\u0000' + b;
      if (seen.has(k)) probs.push({ code: 'dupedge', msg: `Cạnh ${a}→${b} bị lặp.`, edges: [[a, b]] });
      seen.add(k);
    }
    if (probs.length) return probs;
    const { ch, pa } = adj(net);
    if (!ids.has(net.root) || pa[net.root].length !== 0) probs.push({ code: 'root', msg: 'Gốc không hợp lệ.' });
    const roots = net.nodes.filter((v) => pa[v].length === 0);
    if (roots.length > 1) probs.push({ code: 'root', msg: `Có ${roots.length} đỉnh không có cha; chỉ được có một gốc.`, nodes: roots });
    if (!topo(net)) probs.push({ code: 'cycle', msg: 'Đồ thị có chu trình có hướng.' });
    for (const v of net.nodes) {
      const i = pa[v].length, o = ch[v].length, lab = net.labels[v] !== undefined;
      let ok;
      if (v === net.root) ok = i === 0 && o === 2 && !lab;
      else if (o === 0) ok = i === 1 && lab;
      else ok = !lab && ((i === 1 && o === 2) || (i === 2 && o === 1));
      if (!ok) probs.push({ code: 'degree', msg: `Đỉnh ${v} có bậc (vào ${i}, ra ${o}) không hợp lệ.`, nodes: [v] });
    }
    const labs = Object.values(net.labels);
    if (new Set(labs).size !== labs.length) probs.push({ code: 'labels', msg: 'Nhãn lá bị trùng.' });
    const h = hybrids(net);
    if (h.length > limit) probs.push({ code: 'toomany', msg: `Có ${h.length} đỉnh lai; mô hình cho phép tối đa ${limit}.`, nodes: h });
    return probs;
  }

  // ---------- Section 4: normal = tree-child AND shortcut-free ----------

  function treeChildViolations(net) {
    const { ch, pa } = adj(net);
    return net.nodes.filter((v) => ch[v].length > 0 && !ch[v].some((w) => pa[w].length === 1));
  }

  function shortcuts(net) {
    const { ch } = adj(net);
    return net.edges.filter(([a, b]) => {
      const stack = ch[a].filter((w) => w !== b);
      const seen = new Set(stack);
      while (stack.length) {
        const x = stack.pop();
        if (x === b) return true;
        for (const y of ch[x]) if (!seen.has(y)) { seen.add(y); stack.push(y); }
      }
      return false;
    });
  }

  // ---------- Section 5: time consistency ----------

  function timeCheck(net) {
    const { pa } = adj(net);
    const parent = {};
    for (const v of net.nodes) parent[v] = v;
    const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    for (const [a, b] of net.edges) if (pa[b].length === 2) parent[find(a)] = find(b);
    const groups = () => {
      const g = {};
      for (const v of net.nodes) (g[find(v)] = g[find(v)] || []).push(v);
      return Object.values(g).filter((x) => x.length > 1);
    };
    const reps = [...new Set(net.nodes.map(find))];
    const out = {}, indeg = {};
    for (const r of reps) { out[r] = new Set(); indeg[r] = 0; }
    for (const [a, b] of net.edges) {
      if (pa[b].length === 2) continue;
      const x = find(a), y = find(b);
      if (x === y) return { ok: false, reason: 'self', edge: [a, b], classes: groups() };
      if (!out[x].has(y)) { out[x].add(y); indeg[y]++; }
    }
    const t = {};
    const q = reps.filter((r) => indeg[r] === 0);
    for (const r of q) t[r] = 0;
    for (let k = 0; k < q.length; k++) {
      for (const y of out[q[k]]) {
        t[y] = Math.max(t[y] === undefined ? 0 : t[y], t[q[k]] + 1);
        if (--indeg[y] === 0) q.push(y);
      }
    }
    if (q.length < reps.length) {
      // Keep only class edges x -> y that lie on a cycle (y reaches x), not those merely downstream of one.
      const stuck = new Set(reps.filter((r) => indeg[r] > 0));
      const reaches = (from, to) => {
        const st = [from], seen = new Set(st);
        while (st.length) {
          const z = st.pop();
          if (z === to) return true;
          for (const w of out[z]) if (stuck.has(w) && !seen.has(w)) { seen.add(w); st.push(w); }
        }
        return false;
      };
      const edges = net.edges.filter(([a, b]) => pa[b].length !== 2 && stuck.has(find(a)) && stuck.has(find(b)) && reaches(find(b), find(a)));
      return { ok: false, reason: 'cycle', edges, classes: groups() };
    }
    const time = {};
    for (const v of net.nodes) time[v] = t[find(v)];
    return { ok: true, time, classes: groups() };
  }

  // ---------- Section 6: displayed trees ----------

  function cartesian(lists) {
    return lists.reduce((acc, l) => acc.flatMap((a) => l.map((x) => [...a, x])), [[]]);
  }

  function displayedTrees(net) {
    const { ch, pa } = adj(net);
    const hs = net.nodes.filter((v) => pa[v].length === 2);
    return cartesian(hs.map((h) => pa[h].map((p) => [p, h]))).map((keep) => {
      const removed = [];
      for (const h of hs) for (const p of pa[h]) if (!keep.some(([a, b]) => a === p && b === h)) removed.push([p, h]);
      const cut = new Set(removed.map(([a, b]) => a + '>' + b));
      const build = (v) => {
        if (ch[v].length === 0) return net.labels[v] !== undefined ? { name: net.labels[v] } : null;
        const kids = ch[v].filter((w) => !cut.has(v + '>' + w)).map(build).filter(Boolean);
        if (kids.length === 0) return null;
        if (kids.length === 1) return kids[0];
        return { kids };
      };
      const tree = build(net.root);
      return { keep, removed, tree, canon: tree ? canon(tree) : '' };
    });
  }

  // ---------- Reconstruction (h <= 1) ----------

  function descendants(v, ch) {
    const out = [v];
    for (let k = 0; k < out.length; k++) out.push(...ch[out[k]]);
    return out;
  }

  // Detach the clade under `cut` and suppress its parent. Returns the backbone and the clade.
  function splitAt(tnet, cut) {
    const { ch, pa } = adj(tnet);
    if (cut === tnet.root) throw new Error('Không thể cắt toàn bộ cây');
    const p = pa[cut][0];
    const sib = ch[p].find((w) => w !== cut);
    const inSub = new Set(descendants(cut, ch));
    const back = { root: p === tnet.root ? sib : tnet.root, nodes: [], edges: [], labels: {} };
    const sub = { root: cut, nodes: [...inSub], edges: [], labels: {} };
    for (const v of tnet.nodes) {
      if (inSub.has(v)) { if (tnet.labels[v] !== undefined) sub.labels[v] = tnet.labels[v]; continue; }
      if (v === p) continue;
      back.nodes.push(v);
      if (tnet.labels[v] !== undefined) back.labels[v] = tnet.labels[v];
    }
    for (const [a, b] of tnet.edges) {
      if (inSub.has(a)) { sub.edges.push([a, b]); continue; }
      if (inSub.has(b) || a === p) continue;
      back.edges.push(b === p ? [a, sib] : [a, b]);
    }
    return { back, sub };
  }

  // Insert parent u above backbone vertex c1 and v above c2 (u above v when equal), then h -> clade.
  function attach(back, sub, c1, c2) {
    const net = { root: back.root, nodes: [...back.nodes], edges: back.edges.map((e) => [...e]), labels: { ...back.labels } };
    const above = (c, x) => {
      net.nodes.push(x);
      const e = net.edges.find(([, b]) => b === c);
      if (e) { e[1] = x; net.edges.push([x, c]); } else { net.edges.push([x, c]); net.root = x; }
    };
    above(c1, 'u');
    above(c2, 'v');
    net.nodes.push('h', ...sub.nodes);
    net.edges.push(['u', 'h'], ['v', 'h'], ['h', sub.root], ...sub.edges);
    Object.assign(net.labels, sub.labels);
    return net;
  }

  function evaluate(net, targets) {
    const structure = checkStructure(net, 1);
    if (structure.length) return { ok: false, structure, treeChild: [], shortcuts: [], time: null, displayed: [], shows: targets.map(() => false) };
    const treeChild = treeChildViolations(net);
    const sc = shortcuts(net);
    const time = timeCheck(net);
    const displayed = displayedTrees(net);
    const canons = new Set(displayed.map((d) => d.canon));
    const shows = targets.map((t) => canons.has(t));
    const ok = !treeChild.length && !sc.length && time.ok && shows.every(Boolean);
    return { ok, structure, treeChild, shortcuts: sc, time, displayed, shows };
  }

  // Exhaustive search over every clade of T1 and every pair of attachment edges.
  // Every binary network with one reticulation arises this way, so the search is complete.
  function solve(t1, t2) {
    const c1 = canon(t1), c2 = canon(t2);
    const l1 = leafNames(t1).sort().join(), l2 = leafNames(t2).sort().join();
    if (l1 !== l2) return { status: 'invalid', solutions: [], nearMiss: [], tried: 0 };
    if (c1 === c2) return { status: 'h0', solutions: [], nearMiss: [], tried: 0 };
    const tn = treeToNet(t1);
    const solutions = [], nearMiss = [];
    let tried = 0;
    for (const cut of tn.nodes) {
      if (cut === tn.root) continue;
      const { back, sub } = splitAt(tn, cut);
      for (let i = 0; i < back.nodes.length; i++) {
        for (let j = i; j < back.nodes.length; j++) {
          tried++;
          const net = attach(back, sub, back.nodes[i], back.nodes[j]);
          const ev = evaluate(net, [c1, c2]);
          const rec = { cut, a: back.nodes[i], b: back.nodes[j], net, ev };
          if (ev.ok) solutions.push(rec);
          else if (ev.shows.every(Boolean)) nearMiss.push(rec);
        }
      }
    }
    return { status: solutions.length ? 'h1' : 'none', solutions, nearMiss, tried };
  }

  // ---------- Project search algorithms (src/phylo_network/exhaustive.py, guided.py) ----------

  const STEM = '^';

  // Edges in the order networkx lists them for the tree built by _biopython_to_digraph.
  function pyEdges(tnet) {
    const { ch } = adj(tnet);
    return tnet.nodes.flatMap((v) => ch[v].map((c) => [v, c]));
  }

  // _build_candidate_from_edge_pair: subdivide e1 with u, e2 with v (the reticulation), add u -> v.
  // Edges form a set, as in nx.DiGraph, so a repeated u -> v collapses.
  function buildCandidate(tnet, e1, e2, order) {
    const lifted = e1[0] === STEM || e2[0] === STEM;
    const nodes = [...tnet.nodes];
    const base = tnet.edges.map((e) => [...e]);
    let root = tnet.root;
    if (lifted) { base.push([STEM, root]); nodes.push(STEM); root = STEM; }
    const key = (a, b) => a + '>' + b;
    const set = new Map(base.map(([a, b]) => [key(a, b), [a, b]]));
    const add = (a, b) => set.set(key(a, b), [a, b]);
    const same = e1[0] === e2[0] && e1[1] === e2[1];
    set.delete(key(e1[0], e1[1]));
    set.delete(key(e2[0], e2[1]));
    if (!same) { add(e1[0], 'u'); add('u', e1[1]); add(e2[0], 'v'); add('v', e2[1]); add('u', 'v'); }
    else if (order === 'u_above_v') { add(e1[0], 'u'); add('u', 'v'); add('v', e1[1]); }
    else { add(e1[0], 'v'); add('v', 'u'); add('u', e1[1]); add('u', 'v'); }
    nodes.push('u', 'v');
    const net = { root, nodes, edges: [...set.values()], labels: { ...tnet.labels } };
    if (lifted) {
      net.root = net.edges.find(([a]) => a === STEM)[1];
      net.edges = net.edges.filter(([a]) => a !== STEM);
      net.nodes = net.nodes.filter((v) => v !== STEM);
    }
    return net;
  }

  // _iter_one_reticulation_candidates: Mode A over T1's edges, Mode B with a stem above the root.
  function enumerateCandidates(t1) {
    const tnet = treeToNet(t1);
    const E = pyEdges(tnet);
    const top = [STEM, tnet.root];
    const list = [];
    const push = (e1, e2, order, mode) => list.push({ k: list.length + 1, e1, e2, order, mode, net: buildCandidate(tnet, e1, e2, order) });
    for (const e1 of E) {
      for (const e2 of E) {
        if (e1 === e2) { push(e1, e2, 'u_above_v', 'A'); push(e1, e2, 'v_above_u', 'A'); } else push(e1, e2, null, 'A');
      }
    }
    const lifted = [...E, top];
    for (const e1 of lifted) {
      for (const e2 of lifted) {
        if (e1 !== top && e2 !== top) continue;
        if (e1 === e2) { push(e1, e2, 'u_above_v', 'B'); push(e1, e2, 'v_above_u', 'B'); } else push(e1, e2, null, 'B');
      }
    }
    return { tnet, list };
  }

  // The filter chain of exhaustive_search: structure, normality, time, displayed trees.
  function checkCandidate(net, c1, c2, mode) {
    const probs = checkStructure(net, 1);
    if (probs.length) return { stage: 'structure', probs };
    let time = null;
    if (mode !== 'general') {
      const treeChild = treeChildViolations(net), sc = shortcuts(net);
      if (treeChild.length || sc.length) return { stage: 'normal', treeChild, shortcuts: sc, displayed: displayedTrees(net) };
      time = timeCheck(net);
      if (!time.ok) return { stage: 'time', time, displayed: displayedTrees(net) };
    }
    const displayed = displayedTrees(net);
    const shown = new Set(displayed.map((d) => d.canon));
    if (!shown.has(c1) || !shown.has(c2)) return { stage: 'displayed', displayed, time };
    return { stage: 'ok', displayed, time };
  }

  // Canonical form up to isomorphism preserving root and leaf labels (one reticulation).
  function canonNet(net) {
    const { ch, pa } = adj(net);
    const enc = (v) => {
      if (!ch[v].length) return net.labels[v];
      const s = '(' + ch[v].map(enc).sort().join(',') + ')';
      return pa[v].length === 2 ? '#H' + s : s;
    };
    return enc(net.root);
  }

  const PASSED = { structure: 0, normal: 1, time: 2, displayed: 3, ok: 4 };

  function runChecks(seq, c1, c2, mode) {
    const stats = { generated: 0, structure: 0, normal: 0, time: 0, displayed: 0, unique: 0 };
    const seen = new Set();
    const solutions = [];
    for (const c of seq) {
      if (!c.res) c.res = checkCandidate(c.net, c1, c2, mode);
      const p = PASSED[c.res.stage];
      if (p >= 1) stats.structure++;
      if (mode !== 'general' && p >= 2) stats.normal++;
      if (mode !== 'general' && p >= 3) stats.time++;
      if (p === 4) {
        stats.displayed++;
        const key = canonNet(c.net);
        c.unique = !seen.has(key);
        if (c.unique) { seen.add(key); solutions.push(c); }
      }
    }
    stats.unique = solutions.length;
    return { stats, solutions };
  }

  function exhaustiveSearch(t1, t2, mode) {
    const c1 = canon(t1), c2 = canon(t2);
    if (c1 === c2) return { status: 'found_h0', list: [], order: [], stats: { generated: 0, structure: 0, normal: 0, time: 0, displayed: 0, unique: 1 }, solutions: [] };
    const { tnet, list } = enumerateCandidates(t1);
    const { stats, solutions } = runChecks(list, c1, c2, mode);
    stats.generated = list.length;
    return { status: solutions.length ? 'found_h1' : 'no_solution', tnet, list, order: list, stats, solutions };
  }

  // Python's round(): ties go to the even integer.
  function pyRound(x) {
    const f = Math.floor(x), d = x - f;
    if (d === 0.5) return f % 2 === 0 ? f : f + 1;
    return Math.round(x);
  }

  function nontrivialClusters(t) {
    const n = leafNames(t).length;
    const out = new Set();
    (function walk(x) {
      const leaves = isLeaf(x) ? [x.name] : x.kids.flatMap(walk);
      if (leaves.length !== 1 && leaves.length !== n) out.add([...leaves].sort().join(','));
      return leaves;
    })(t);
    return out;
  }

  function jaccard(target, shown) {
    if (!target.size) return 1;
    const union = new Set([...target, ...shown]);
    if (!union.size) return 1;
    let both = 0;
    for (const x of target) if (shown.has(x)) both++;
    return both / union.size;
  }

  // _candidate_guidance_score: (exact matches, combined cluster similarity, T1 similarity, T2 similarity).
  function guidedScore(net, c1, c2, cl1, cl2) {
    if (checkStructure(net, Infinity).length) return [-1, 0, 0, 0];
    const topos = [...new Set(displayedTrees(net).map((d) => d.canon))];
    let sets = topos.map((t) => nontrivialClusters(parseNewick(t + ';'))).filter((s) => s.size);
    if (!sets.length) sets = [new Set()];
    const f = Math.max(...sets.map((s) => jaccard(cl1, s)));
    const s = Math.max(...sets.map((x) => jaccard(cl2, x)));
    const exact = topos.filter((t) => t === c1 || t === c2).length;
    return [exact, pyRound((f + s) * 1000), pyRound(f * 1000), pyRound(s * 1000)];
  }

  // Compare two score tuples the way Python compares tuples.
  function compareScores(a, b) {
    for (let i = 0; i < 4; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  }
  // Heap order of guided_search: score first, then the serial (later candidates win ties).
  const cmpScore = (a, b) => compareScores(a.score, b.score) || a.k - b.k;

  // guided_search: score every candidate, keep the beam_width best, validate only those.
  function guidedSearch(t1, t2, beam, mode) {
    const c1 = canon(t1), c2 = canon(t2);
    if (c1 === c2) return { status: 'found_h0', list: [], order: [], kept: [], stats: { generated: 0, structure: 0, normal: 0, time: 0, displayed: 0, unique: 1, pruned: 0 }, solutions: [] };
    const { tnet, list } = enumerateCandidates(t1);
    const cl1 = nontrivialClusters(t1), cl2 = nontrivialClusters(t2);
    for (const c of list) c.score = guidedScore(c.net, c1, c2, cl1, cl2);
    const ranked = [...list].sort((a, b) => cmpScore(b, a));
    const kept = ranked.slice(0, beam);
    const { stats, solutions } = runChecks(kept, c1, c2, mode);
    stats.generated = list.length;
    stats.pruned = list.length - kept.length;
    const status = solutions.length ? (stats.pruned ? 'incomplete' : 'found_h1') : (stats.pruned ? 'incomplete' : 'no_solution');
    return { status, tnet, list, order: ranked, kept, stats, solutions };
  }

  // ---------- Random puzzles ----------

  function randomTree(labels, rnd) {
    const pool = labels.map((name) => ({ name }));
    while (pool.length > 1) {
      const a = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      const b = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      pool.push({ kids: [a, b] });
    }
    return pool[0];
  }

  function randomPuzzle(n, rnd, wantNone) {
    const labels = 'ABCDEFG'.slice(0, n).split('');
    for (let tries = 0; tries < 500; tries++) {
      if (wantNone) {
        const t1 = randomTree(labels, rnd), t2 = randomTree(labels, rnd);
        if (canon(t1) !== canon(t2) && solve(t1, t2).status === 'none') return { t1, t2 };
        continue;
      }
      const tn = treeToNet(randomTree(labels, rnd));
      const cuts = tn.nodes.filter((v) => v !== tn.root);
      const { back, sub } = splitAt(tn, cuts[Math.floor(rnd() * cuts.length)]);
      const pick = () => back.nodes[Math.floor(rnd() * back.nodes.length)];
      const net = attach(back, sub, pick(), pick());
      if (checkStructure(net).length || treeChildViolations(net).length || shortcuts(net).length || !timeCheck(net).ok) continue;
      const d = displayedTrees(net);
      if (d[0].canon !== d[1].canon) return { t1: d[0].tree, t2: d[1].tree };
    }
    return null;
  }

  // ---------- Quiz questions ----------
  // Four networks drawn on T1: the best-ranked solution and three wrong ones. Wrong networks fail a check
  // other than structure (so each one draws as a plain arrow), are pairwise non-isomorphic and are not
  // isomorphic to any solution. The tier decides how close the wrong ones come:
  //   easy:   random networks whose arrow does not give T2 (score[0] < 2);
  //   medium: the same, taken among the six best-scored ones;
  //   hard:   networks that display both trees but fail normality first, then the best-scored others.
  function quizOptions(t1, t2, tier, rnd) {
    const c1 = canon(t1), c2 = canon(t2);
    if (c1 === c2) return null;
    const { list } = enumerateCandidates(t1);
    const cl1 = nontrivialClusters(t1), cl2 = nontrivialClusters(t2);
    for (const c of list) {
      c.res = checkCandidate(c.net, c1, c2);
      c.score = guidedScore(c.net, c1, c2, cl1, cl2);
    }
    const ranked = [...list].sort((a, b) => cmpScore(b, a));
    const answer = ranked.find((c) => c.res.stage === 'ok');
    if (!answer) return null;
    const solved = new Set(ranked.filter((c) => c.res.stage === 'ok').map((c) => canonNet(c.net)));
    const seen = new Set(solved);
    const pool = [];
    for (const c of ranked) {
      if (c.res.stage === 'ok' || c.res.stage === 'structure') continue;
      const key = canonNet(c.net);
      if (seen.has(key)) continue;
      seen.add(key);
      pool.push(c);
    }
    const take = (from, n) => {
      const xs = [...from], out = [];
      while (out.length < n && xs.length) out.push(xs.splice(Math.floor(rnd() * xs.length), 1)[0]);
      return out;
    };
    const far = pool.filter((c) => c.score[0] < 2);
    let wrong;
    if (tier === 'hard') {
      wrong = take(pool.filter((c) => c.score[0] === 2), 3);
      for (const c of pool) if (wrong.length < 3 && !wrong.includes(c)) wrong.push(c);
    } else {
      wrong = take(tier === 'medium' ? far.slice(0, 6) : far, 3);
      for (const c of pool) if (wrong.length < 3 && !wrong.includes(c)) wrong.push(c);
    }
    if (wrong.length < 3) return null;
    const opts = take([answer, ...wrong], 4);
    return { options: opts.map((c) => c.k), answer: opts.indexOf(answer) };
  }

  // A random puzzle on n butterflies with its four networks. `avoid` holds the canon pairs already asked;
  // `accept(t1, t2)`, when given, is tried first and dropped after half the tries.
  function quizQuestion(n, tier, rnd, avoid, accept) {
    const asked = avoid || new Set();
    for (let tries = 0; tries < 400; tries++) {
      const p = randomPuzzle(n, rnd, false);
      if (!p) continue;
      const a = canon(p.t1) + ';', b = canon(p.t2) + ';';
      const [s1, s2] = rnd() < 0.5 ? [a, b] : [b, a];
      if (asked.has(s1 + s2)) continue;
      const t1 = parseNewick(s1), t2 = parseNewick(s2);
      if (accept && tries < 200 && !accept(t1, t2)) continue;
      const q = quizOptions(t1, t2, tier, rnd);
      if (q) return { t1: s1, t2: s2, ...q };
    }
    return null;
  }

  // ---------- Layout ----------

  function longestDepth(net) {
    const { ch } = adj(net);
    const d = {};
    const order = topo(net) || net.nodes;
    for (const v of order) d[v] = d[v] || 0;
    for (const v of order) for (const w of ch[v]) d[w] = Math.max(d[w] || 0, d[v] + 1);
    return d;
  }

  // x: leaf order from a depth-first walk, parents centred over children. y: time rows.
  function layout(net, rows) {
    const { ch } = adj(net);
    const order = [], seen = new Set();
    (function dfs(v) {
      if (seen.has(v)) return;
      seen.add(v);
      if (!ch[v].length) { order.push(v); return; }
      ch[v].forEach(dfs);
    })(net.root);
    const x = {};
    order.forEach((v, i) => { x[v] = i; });
    const tp = topo(net) || net.nodes;
    for (const v of [...tp].reverse()) if (ch[v].length) x[v] = ch[v].reduce((s, w) => s + x[w], 0) / ch[v].length;
    let y;
    if (rows) y = { ...rows };
    else {
      const tc = topo(net) ? timeCheck(net) : { ok: false };
      y = tc.ok ? { ...tc.time } : longestDepth(net);
      const inner = net.nodes.filter((v) => ch[v].length);
      const bottom = Math.max(0, ...inner.map((v) => y[v])) + 1;
      for (const v of net.nodes) if (!ch[v].length) y[v] = bottom;
    }
    const height = Math.max(0, ...net.nodes.map((v) => y[v]));
    return { x, y, width: Math.max(1, order.length), height };
  }

  return {
    parseNewick, canon, leafNames, treeToNet, adj, topo, hybrids, isHybridEdge,
    checkStructure, treeChildViolations, shortcuts, timeCheck, displayedTrees,
    splitAt, attach, evaluate, solve, randomTree, randomPuzzle, longestDepth, layout,
    STEM, pyEdges, buildCandidate, enumerateCandidates, checkCandidate, canonNet,
    exhaustiveSearch, guidedSearch, guidedScore, compareScores, cmpScore, nontrivialClusters, jaccard, pyRound,
    quizOptions, quizQuestion,
  };
});
