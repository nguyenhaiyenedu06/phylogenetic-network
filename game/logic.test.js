// Run with: node --test game/logic.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const PN = require('./logic.js');

const fixture = (name) => {
  const raw = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'tests', 'fixtures', 'networks', name), 'utf8'));
  return { root: raw.root, nodes: raw.nodes, edges: raw.edges, labels: raw.leaf_labels };
};
const tree = (s) => PN.parseNewick(s);

test('canonical topology ignores child order, lengths and support', () => {
  assert.strictEqual(PN.canon(tree('(A,(B,C));')), PN.canon(tree('((C:0.3,B:0.2)95:0.1,A:0.4);')));
  assert.notStrictEqual(PN.canon(tree('(A,(B,C));')), PN.canon(tree('(B,(A,C));')));
  assert.throws(() => tree('(A,B,C);'));
  assert.throws(() => tree('(A,(B,C))'));
});

test('one_reticulation fixture is normal, time-consistent and displays both trees', () => {
  const net = fixture('one_reticulation.json');
  assert.deepStrictEqual(PN.checkStructure(net), []);
  assert.deepStrictEqual(PN.treeChildViolations(net), []);
  assert.deepStrictEqual(PN.shortcuts(net), []);
  const tc = PN.timeCheck(net);
  assert.ok(tc.ok);
  assert.strictEqual(tc.time.u, tc.time.h);
  assert.strictEqual(tc.time.v, tc.time.h);
  const shown = PN.displayedTrees(net).map((d) => d.canon).sort();
  assert.deepStrictEqual(shown, ['((A,C),B)', '(A,(B,C))'].sort());
});

test('shortcut fixture: shortcut edge, no time assignment, both choices give (A,B)', () => {
  const net = fixture('shortcut.json');
  assert.deepStrictEqual(PN.shortcuts(net), [['r', 'h']]);
  assert.deepStrictEqual(PN.treeChildViolations(net), []);
  assert.strictEqual(PN.timeCheck(net).ok, false);
  assert.deepStrictEqual(PN.displayedTrees(net).map((d) => d.canon), ['(A,B)', '(A,B)']);
});

test('time cycle and not-tree-child fixtures', () => {
  const cyc = fixture('time_cycle_two_reticulations.json');
  const tc = PN.timeCheck(cyc);
  assert.strictEqual(tc.ok, false);
  assert.strictEqual(tc.reason, 'cycle');
  assert.ok(PN.checkStructure(cyc).some((p) => p.code === 'toomany'));
  assert.deepStrictEqual(PN.checkStructure(cyc, 2), []);
  const ntc = fixture('not_tree_child.json');
  assert.deepStrictEqual(PN.treeChildViolations(ntc), ['p']);
  assert.ok(PN.timeCheck(ntc).ok);
});

test('solver statuses', () => {
  assert.strictEqual(PN.solve(tree('((A,C),B);'), tree('(A,(B,C));')).status, 'h1');
  assert.strictEqual(PN.solve(tree('(A,(B,C));'), tree('((C,B),A);')).status, 'h0');
  assert.strictEqual(PN.solve(tree('((A,B),(C,D));'), tree('((A,C),(B,D));')).status, 'none');
  const r = PN.solve(tree('(((A,C),B),D);'), tree('((A,B),(C,D));'));
  assert.strictEqual(r.status, 'h1');
  for (const s of r.solutions) assert.ok(s.ev.ok);
});

test('random puzzles are solvable or provably not', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 20; k++) {
    const p = PN.randomPuzzle(5, rnd, false);
    assert.strictEqual(PN.solve(p.t1, p.t2).status, 'h1');
  }
  const q = PN.randomPuzzle(4, rnd, true);
  assert.strictEqual(PN.solve(q.t1, q.t2).status, 'none');
});

test('JS search ports reproduce results/tables/search_benchmark.csv', () => {
  const cases = {
    'demo-normal': ['((A,C),B);', '(A,(B,C));'],
    'general-regression': ['(A,(B,C));', '((A,B),C);'],
    'normal-negative': ['(((A,B),C),D);', '(((B,C),D),A);'],
  };
  const csv = fs.readFileSync(path.join(__dirname, '..', 'results', 'tables', 'search_benchmark.csv'), 'utf8').trim().split(/\r?\n/);
  const head = csv[0].split(',');
  const rows = csv.slice(1).map((line) => Object.fromEntries(line.split(',').map((v, i) => [head[i], v]))).filter((r) => r.repeat === '1');
  assert.ok(rows.length >= 12);
  for (const r of rows) {
    const [a, b] = cases[r.case_id];
    const t1 = tree(a), t2 = tree(b);
    const res = r.method === 'exhaustive' ? PN.exhaustiveSearch(t1, t2, r.mode) : PN.guidedSearch(t1, t2, +r.beam_width, r.mode);
    const label = `${r.case_id} ${r.method} ${r.beam_width}`;
    assert.strictEqual(res.status, r.status, label);
    assert.strictEqual(res.stats.unique, +r.solutions, label);
    assert.strictEqual(res.stats.generated, +r.candidates_generated, label);
  }
});

test('with one reticulation, every time-inconsistent candidate already fails normality', () => {
  for (const [a, b] of [['((A,C),B);', '(A,(B,C));'], ['(((A,(D,E)),B),C);', '((A,B),(C,(D,E)));'], ['((A,B),(C,D));', '((A,C),(B,D));']]) {
    const r = PN.exhaustiveSearch(tree(a), tree(b));
    assert.strictEqual(r.stats.normal, r.stats.time);
    for (const c of r.list) {
      if (c.res.stage !== 'structure') assert.ok(PN.shortcuts(c.net).length || PN.timeCheck(c.net).ok);
    }
  }
});

test('guided ranking: where the first solution sits decides the smallest beam that finds it', () => {
  const firstSolution = (a, b) => {
    const t1 = tree(a), t2 = tree(b);
    const run = PN.guidedSearch(t1, t2, 1e9);
    return run.order.findIndex((c) => c.res.stage === 'ok') + 1;
  };
  assert.strictEqual(firstSolution('((A,C),B);', '(A,(B,C));'), 3);
  assert.strictEqual(firstSolution('(((A,C),B),D);', '((A,B),(C,D));'), 1);
  const demo = (beam) => PN.guidedSearch(tree('((A,C),B);'), tree('(A,(B,C));'), beam);
  assert.strictEqual(demo(2).stats.unique, 0);
  assert.strictEqual(demo(3).stats.unique, 1);
  assert.strictEqual(demo(3).status, 'incomplete');
  assert.ok(PN.compareScores([2, 2000, 1000, 1000], [1, 2000, 1000, 1000]) > 0);
  assert.strictEqual(PN.compareScores([1, 1333, 1000, 333], [1, 1333, 1000, 333]), 0);
});

test('a passing candidate keeps its time assignment: v and both parents share one time', () => {
  const t1 = tree('((A,C),B);'), t2 = tree('(A,(B,C));');
  const { list } = PN.enumerateCandidates(t1);
  const ok = list.map((c) => ({ c, r: PN.checkCandidate(c.net, PN.canon(t1), PN.canon(t2)) })).filter((x) => x.r.stage === 'ok');
  assert.strictEqual(ok.length, 1);
  const { c, r } = ok[0];
  const parents = PN.adj(c.net).pa.v;
  assert.strictEqual(parents.length, 2);
  for (const p of parents) assert.strictEqual(r.time.time[p], r.time.time.v);
});

test('quiz questions: one solution and three distinct wrong networks, harder by tier', () => {
  let s = 20261216;
  const rnd = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let nearMiss = 0;
  for (const tier of ['easy', 'medium', 'hard']) {
    for (let n = 3; n <= 6; n++) {
      const asked = new Set();
      for (let i = 0; i < (n === 3 ? 6 : 20); i++) {
        const q = PN.quizQuestion(n, tier, rnd, asked);
        assert.ok(q, `${tier} n=${n}`);
        asked.add(q.t1 + q.t2);
        const t1 = tree(q.t1), t2 = tree(q.t2), c1 = PN.canon(t1), c2 = PN.canon(t2);
        const { list } = PN.enumerateCandidates(t1);
        const cl1 = PN.nontrivialClusters(t1), cl2 = PN.nontrivialClusters(t2);
        const opts = q.options.map((k) => list[k - 1]);
        assert.strictEqual(opts.length, 4);
        const stages = opts.map((c) => PN.checkCandidate(c.net, c1, c2).stage);
        assert.deepStrictEqual(stages.map((x, j) => x === 'ok' ? j : -1).filter((j) => j >= 0), [q.answer]);
        assert.ok(!stages.includes('structure'));
        assert.strictEqual(new Set(opts.map((c) => PN.canonNet(c.net))).size, 4);
        for (const [j, c] of opts.entries()) {
          if (j === q.answer) continue;
          const sc = PN.guidedScore(c.net, c1, c2, cl1, cl2);
          if (tier !== 'hard') assert.ok(sc[0] < 2, `${tier} n=${n} distractor shows both trees`);
          else if (sc[0] === 2) nearMiss++;
        }
      }
      assert.strictEqual(asked.size, n === 3 ? 6 : 20);
    }
  }
  assert.ok(nearMiss > 0, 'hard questions include networks that display both trees');
});
