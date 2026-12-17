{
  const P = window.PN;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Pastel wing colour and spot colour for each species label.
  const WING = {
    A: ['#F9A8D4', '#FFFFFF'], B: ['#7DD3FC', '#FFFFFF'], C: ['#FDE047', '#FFFFFF'], D: ['#86EFAC', '#FFFFFF'],
    E: ['#C4B5FD', '#FFFFFF'], F: ['#FDBA74', '#FFFFFF'], G: ['#5EEAD4', '#FFFFFF'],
  };

  // The solver tab can always solve this pair: the simulated example data/simulated/one_reticulation_3taxa,
  // benchmark case demo-normal. Until the player has answered a question it is the only one it shows.
  const DEMO = { id: 'demo', t1: '((A,C),B);', t2: '(A,(B,C));', name: 'Câu ví dụ', bench: 'demo-normal' };

  // ---------- the quiz ----------
  // Twenty questions. Trees grow from 3 to 6 butterflies, and the wrong networks come closer to right
  // as the run goes on (PN.quizOptions describes the three tiers).
  const TOTAL = 20;
  const sizeOf = (i) => (i < 3 ? 3 : i < 8 ? 4 : i < 14 ? 5 : 6);
  const tierOf = (i) => (i < 7 ? 'easy' : i < 14 ? 'medium' : 'hard');
  const TIER_NAME = { easy: 'dễ', medium: 'vừa', hard: 'khó' };

  // Questions on 5 and 6 butterflies take these kinds of case in turn, read from the single solution.
  // `hyb` and `donor` count the butterflies under the hybrid's and the donor's branch; `dist` counts the
  // tree edges between the two branches (3 is a swap with a neighbour).
  const KINDS = [
    (k) => k.hyb === 1 && k.donor >= 3, // the donor is a group of three or more
    (k) => k.hyb >= 2 && k.donor >= 2, // a group takes genes from a group
    (k) => k.hyb >= 3 && k.donor === 1, // a hybrid of three or more
    (k) => k.hyb === 2 && k.donor === 1 && k.dist === 3, // a pair swaps with its neighbour
    (k) => k.hyb === 1 && k.donor === 1 && k.dist >= 5, // one butterfly moves far away
  ];

  const SVG = (inner, cls = 'icon', fill) => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"${fill ? ' style="fill:currentColor;stroke:none"' : ''}>${inner}</svg>`;
  const IC = {
    ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    no: '<path d="M6 6l12 12M18 6L6 18"/>',
    play: '<path d="M8 5v14l11-7z"/>',
    pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>',
  };
  const GATES = [
    { key: 'structure', name: 'Vẽ đúng luật', tech: 'structure' },
    { key: 'normal', name: 'Cấu trúc hợp lệ', tech: 'normal' },
    { key: 'time', name: 'Đúng thời gian', tech: 'time consistency' },
    { key: 'displayed', name: 'Tái tạo đúng hai cây', tech: 'displayed trees' },
  ];
  const STAGE_LABEL = { structure: 'vẽ sai luật', normal: 'cấu trúc sai', time: 'sai thời gian', displayed: 'sai cây', ok: 'lời giải' };
  const GATE_NAME = Object.fromEntries(GATES.map((g) => [g.key, g.name]));
  const STATUS = { found_h1: 'Tìm thấy, chắc chắn', no_solution: 'Không có lời giải, chắc chắn', incomplete: 'Chưa kiểm tra hết' };

  // The four steps of the solver tab, in the order guided_search runs them.
  const STEPS = [
    { name: 'Sinh phương án lai', tech: 'candidate networks', desc: 'Thử mọi cách đặt một mũi tên lai lên cây thứ nhất.' },
    { name: 'Chấm điểm cấu trúc', tech: 'structural scoring', desc: 'Chấm điểm từng phương án rồi xếp hạng.' },
    { name: 'Giữ lại k phương án', tech: 'beam pruning', desc: 'Chỉ giữ k phương án điểm cao nhất.' },
    { name: 'Kiểm tra đầy đủ', tech: 'full validation', desc: 'Xét 4 điều kiện cho từng phương án được giữ.' },
  ];

  // ---------- state ----------
  // run: the current 20 questions ({t1, t2, options, answer} each), the player's picks and the question shown.
  const KEY = 'butterflai.v2';
  let G = { run: null, best: 0, introDone: false };
  let tab = 'play';
  const solver = { beam: 8, step: 0, timer: null, sel: null, open: 1, lv: null, demo: false };
  const race = { step: 0, timer: null };
  let lastAct = null, kbd = false, fresh = false, draftPick = null;
  const openRules = new Set();
  const cache = new Map();

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) { /* storage unavailable */ } };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };

  // Light or dark page: the player's choice overrides the system setting and is remembered.
  const THEME_KEY = 'butterflai.theme';
  const root = document.documentElement;
  const theme = () => (root && root.dataset.theme) || (typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  function setTheme(t) {
    if (!root) return;
    root.dataset.theme = t;
    try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* storage unavailable */ }
  }

  // Every candidate of a pair of trees, with its filter result and its guided_search score.
  function data(lv) {
    if (cache.has(lv.id)) return cache.get(lv.id);
    const t1 = P.parseNewick(lv.t1), t2 = P.parseNewick(lv.t2);
    const c1 = P.canon(t1), c2 = P.canon(t2);
    const cl1 = P.nontrivialClusters(t1), cl2 = P.nontrivialClusters(t2);
    const { tnet, list } = P.enumerateCandidates(t1);
    for (const c of list) {
      c.res = P.checkCandidate(c.net, c1, c2);
      c.score = P.guidedScore(c.net, c1, c2, cl1, cl2);
    }
    const ranked = [...list].sort((a, b) => P.cmpScore(b, a));
    const sol = ranked.find((c) => c.res.stage === 'ok') || null;
    const ex = P.exhaustiveSearch(t1, t2);
    const d = { t1, t2, c1, c2, cl1, cl2, tnet, list, ranked, sol, ex, same: c1 === c2, g: {} };
    d.only1 = [...cl1].filter((x) => !cl2.has(x)).sort();
    d.only2 = [...cl2].filter((x) => !cl1.has(x)).sort();
    d.solPos = sol ? ranked.indexOf(sol) + 1 : 0;
    d.exFirst = ex.list.findIndex((c) => c.res.stage === 'ok') + 1;
    cache.set(lv.id, d);
    return d;
  }
  const guided = (d, beam) => d.g[beam] || (d.g[beam] = P.guidedSearch(d.t1, d.t2, beam));
  const pct = (x) => Math.round(x / 10);
  const firstHit = (seq) => seq.findIndex((c) => c.res && c.res.stage === 'ok') + 1;

  // ---------- edges and names ----------
  const edgeId = (e) => (e[0] === P.STEM ? P.STEM : e[1]);
  function under(net, v) {
    const { ch } = P.adj(net);
    const out = [v];
    for (let i = 0; i < out.length; i++) out.push(...ch[out[i]]);
    return [...new Set(out.filter((x) => net.labels[x] !== undefined).map((x) => net.labels[x]))].sort();
  }
  const who = (g) => (g.length === 1 ? 'bướm ' + g[0] : 'nhóm ' + g.join(', '));
  const hybName = (d, c) => (c === P.STEM ? 'cả đàn (thân cây)' : who(under(d.tnet, c)));
  const donorName = (d, c) => (c === P.STEM ? 'thân cây, tổ tiên chung của cả đàn' : 'dòng của ' + who(under(d.tnet, c)));
  const edgeShort = (d, c) => { if (c === P.STEM) return 'thân'; const g = under(d.tnet, c); return g.length === 1 ? g[0] : '{' + g.join(',') + '}'; };
  const bridgeShort = (d, c) => `${edgeShort(d, edgeId(c.e1))} → ${edgeShort(d, edgeId(c.e2))}`;
  const pickOf = (c) => ({ v: edgeId(c.e2), u: edgeId(c.e1), order: c.order });

  // Where the single solution puts the hybrid and the donor on the first tree, or null.
  function caseOf(t1, t2) {
    const ex = P.exhaustiveSearch(t1, t2);
    if (ex.solutions.length !== 1) return null;
    const s = ex.solutions[0], v = edgeId(s.e2), u = edgeId(s.e1);
    if (v === P.STEM || u === P.STEM) return null;
    const { pa } = P.adj(ex.tnet);
    const up = (x) => { const o = [x]; while (pa[o[o.length - 1]] && pa[o[o.length - 1]].length) o.push(pa[o[o.length - 1]][0]); return o; };
    const a = up(v), b = up(u), meet = a.find((x) => b.includes(x));
    return { hyb: under(ex.tnet, v).length, donor: under(ex.tnet, u).length, dist: a.indexOf(meet) + b.indexOf(meet) };
  }

  // ---------- drawing ----------
  // A tree as a garden tree with a butterfly on each leaf; `pick` adds the arrow u -> v of a candidate.
  function garden(tnet, o = {}) {
    const L = P.layout(tnet);
    const { ch, pa } = P.adj(tnet);
    const GX = 96, GY = 82, TOP = 86, PADX = 58, TRUNK = 62, GROUND = 34;
    const X = (v) => PADX + L.x[v] * GX;
    const Y = (v) => TOP + (L.height - L.y[v]) * GY;
    const W = PADX * 2 + (L.width - 1) * GX;
    const rx = X(tnet.root), rootY = Y(tnet.root);
    const H = rootY + TRUNK + GROUND;
    const below = {};
    for (const v of [...P.topo(tnet)].reverse()) below[v] = ch[v].length ? ch[v].flatMap((c) => below[c]) : [tnet.labels[v]];
    const n = below[tnet.root].length;
    const bz = (c) => {
      if (c === P.STEM) return [[rx, rootY + TRUNK], [rx - 6, rootY + TRUNK * 0.6], [rx + 6, rootY + TRUNK * 0.3], [rx, rootY]];
      const p = pa[c][0], x0 = X(p), y0 = Y(p), x1 = X(c), y1 = Y(c), dy = y0 - y1;
      return [[x0, y0], [x0, y0 - dy * 0.5], [x1, y1 + dy * 0.5], [x1, y1]];
    };
    const pt = (b, t) => { const m = 1 - t; return [0, 1].map((i) => m * m * m * b[0][i] + 3 * m * m * t * b[1][i] + 3 * m * t * t * b[2][i] + t * t * t * b[3][i]); };
    const f = (p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    const path = (b) => `M${f(b[0])} C${f(b[1])} ${f(b[2])} ${f(b[3])}`;
    let s = `<ellipse class="ground" cx="${W / 2}" cy="${H - GROUND + 12}" rx="${W * 0.46}" ry="22"/><ellipse class="ground2" cx="${rx}" cy="${H - GROUND + 6}" rx="${Math.min(W * 0.4, Math.max(56, W * 0.22))}" ry="9"/>`;
    const edges = [...tnet.nodes.filter((v) => v !== tnet.root).sort((a, b) => below[a].length - below[b].length), P.STEM];
    const pk = o.pick || {};
    const dot = (p, label, cls) => `<g class="dot ${cls}" transform="translate(${f(p).replace(' ', ',')})"><circle r="12"/><text y="5">${label}</text></g>`;
    // Curved arrow from the donor point to the hybrid point, stopping short of the v dot.
    const arrow = (pu, pv) => {
      const dx = pv[0] - pu[0];
      const ctrl = Math.abs(dx) < 10 ? [pu[0] + 60, (pu[1] + pv[1]) / 2] : [(pu[0] + pv[0]) / 2, Math.min(pu[1], pv[1]) - 36 - Math.abs(dx) * 0.12];
      const tx = pv[0] - ctrl[0], ty = pv[1] - ctrl[1], tl = Math.hypot(tx, ty) || 1;
      const end = [pv[0] - (tx / tl) * 17, pv[1] - (ty / tl) * 17];
      return `M${f(pu)} Q${f(ctrl)} ${f(end)}`;
    };
    for (const c of edges) {
      const w = c === P.STEM ? 7 + 3 * Math.sqrt(n) : 4 + 2.6 * Math.sqrt(below[c].length);
      const d = path(bz(c));
      if (c !== P.STEM && o.differences?.has([...below[c]].sort().join(','))) {
        s += `<path class="different-branch" d="${d}" stroke-width="${w + 11}"/>`;
      }
      const cls = ['br', pk.v === c ? 'pv' : '', pk.u === c ? 'pu' : ''].join(' ');
      s += `<g class="${cls}"><path class="glow" d="${d}" stroke-width="${(w + 14).toFixed(0)}"/><path class="wood" d="${d}" stroke-width="${w.toFixed(1)}"/><path class="grain" d="${d}" stroke-width="${(w * 0.32).toFixed(1)}"/></g>`;
    }
    for (const v of tnet.nodes) if (ch[v].length) s += `<circle class="knot" cx="${X(v)}" cy="${Y(v)}" r="${v === tnet.root ? 7 : 5.5}"/>`;
    if (pk.v) {
      const same = pk.u && pk.u === pk.v, vab = pk.order === 'v_above_u';
      const pv = pt(bz(pk.v), same ? (vab ? 0.3 : 0.68) : 0.5);
      if (pk.u) {
        const pu = pt(bz(pk.u), same ? (vab ? 0.68 : 0.3) : 0.5);
        s += `<path class="bridge" d="${arrow(pu, pv)}" marker-end="url(#arrB)"/>`;
        s += dot(pu, 'u', 'du');
      }
      s += dot(pv, 'v', 'dv');
    }
    for (const v of tnet.nodes) {
      if (ch[v].length) continue;
      const lab = tnet.labels[v];
      const [w1, w2] = WING[lab] || ['#E9D5FF', '#FFFFFF'];
      s += `<g class="bf" transform="translate(${X(v)},${TOP - 24})"><g class="flap"><use href="#bfly" x="-34.5" y="-31.1" width="69" height="62.1" style="--w1:${w1};--w2:${w2}"/></g><g class="tag" transform="translate(0,-46)"><rect x="-20" y="-15" width="40" height="30" rx="15"/><text y="8">${esc(lab)}</text></g></g>`;
    }
    const label = o.aria ? `role="img" aria-label="${esc(o.aria)}"` : 'aria-hidden="true"';
    return `<svg class="garden" viewBox="0 0 ${W} ${H}" style="max-width:${Math.round(W * (o.size || 0.6))}px" ${label}>${s}</svg>`;
  }
  const miniTree = (t, aria, size) => garden(P.treeToNet(t, 'k'), { aria, size });

  // ---------- a candidate drawn as a network ----------
  // The hybrid node v is its own node: two dashed branches meet there, pink from the hybrid's old parent
  // (dropping the violet one gives the first tree) and violet from the donor u (dropping the pink one gives
  // the other tree), and a wooden branch grows from v up to the hybrid. Rows follow the longest path from
  // the root, so v sits one row above its higher parent.
  //
  // The leaf order is chosen per network: every way of flipping the forks is tried (at most 64 with six
  // butterflies), and the one kept has the fewest dashed-over-wood crossings, then puts v between its
  // two parents, then stays closest to the first tree's order, then has the shortest dashed branches. Results are cached per network.
  const NG = { GX: 96, GY: 74, TOP: 86, PADX: 58, TRUNK: 58, GROUND: 34 };
  const netCache = new Map();
  const bzOf = (a, b) => { const dy = a[1] - b[1]; return [a, [a[0], a[1] - dy * 0.5], [b[0], b[1] + dy * 0.5], b]; };
  const bzPt = (b, t) => { const m = 1 - t; return [0, 1].map((i) => m * m * m * b[0][i] + 3 * m * m * t * b[1][i] + 3 * m * t * t * b[2][i] + t * t * t * b[3][i]); };
  const polyOf = (b) => Array.from({ length: 11 }, (_, i) => bzPt(b, i / 10));
  // Proper crossing of two segments (touching at an end does not count).
  const cross2 = (p, q, r, s) => {
    const o = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    return o(p, q, r) * o(p, q, s) < 0 && o(r, s, p) * o(r, s, q) < 0;
  };
  const polysCross = (A, B) => { for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < B.length - 1; j++) if (cross2(A[i], A[i + 1], B[j], B[j + 1])) return true; return false; };

  function netLayout(net, prefer) {
    const { ch, pa } = P.adj(net);
    const order = P.topo(net);
    const row = {};
    for (const x of order) row[x] = pa[x].length ? Math.max(...pa[x].map((q) => row[q] + 1)) : 0;
    const inner = net.nodes.filter((x) => ch[x].length);
    const top = Math.max(...inner.map((x) => row[x])) + 1;
    for (const x of net.nodes) if (!ch[x].length) row[x] = top;
    const hyb = net.nodes.find((x) => pa[x].length === 2);
    const isDash = (a, b) => b === hyb;
    const Y = (x) => NG.TOP + (top - row[x]) * NG.GY;
    const forks = inner.filter((x) => ch[x].length === 2);
    const rank = new Map(prefer.map((l, i) => [l, i]));
    let best = null;
    for (let mask = 0; mask < 1 << forks.length; mask++) {
      const flip = new Set(forks.filter((_, i) => (mask >> i) & 1));
      const seen = new Set(), seq = [];
      (function dfs(x) {
        if (seen.has(x)) return;
        seen.add(x);
        if (!ch[x].length) { seq.push(x); return; }
        (flip.has(x) ? [...ch[x]].reverse() : ch[x]).forEach(dfs);
      })(net.root);
      const X = {};
      seq.forEach((x, i) => { X[x] = NG.PADX + i * NG.GX; });
      for (const x of [...order].reverse()) if (ch[x].length) X[x] = ch[x].reduce((s, w) => s + X[w], 0) / ch[x].length;
      const pt = (x) => [X[x], Y(x)];
      const dash = net.edges.filter(([a, b]) => isDash(a, b)).map(([a, b]) => ({ a, b, poly: polyOf(bzOf(pt(a), pt(b))) }));
      const wood = net.edges.filter(([a, b]) => !isDash(a, b)).map(([a, b]) => ({ a, b, poly: polyOf(bzOf(pt(a), pt(b))) }));
      let crossings = 0;
      for (const e of dash) for (const w of wood) if (e.a !== w.a && e.a !== w.b && e.b !== w.a && e.b !== w.b && polysCross(e.poly, w.poly)) crossings++;
      // The two dashed branches may only meet at v.
      if (dash.length === 2 && polysCross(dash[0].poly.slice(0, -1), dash[1].poly.slice(0, -1))) crossings++;
      const labs = seq.map((x) => rank.get(net.labels[x]) ?? 0);
      let inv = 0;
      for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) if (labs[i] > labs[j]) inv++;
      const len = dash.reduce((s, e) => s + Math.abs(X[e.a] - X[e.b]), 0) / NG.GX;
      // The hybrid should stand between its two parents, as the user asked: off-centre costs more than any reordering.
      const px = pa[hyb].map((q) => X[q]);
      const outside = X[hyb] < Math.min(...px) - 1 || X[hyb] > Math.max(...px) + 1 ? 1 : 0;
      const score = crossings * 1e6 + outside * 1e4 + inv * 100 + len;
      if (!best || score < best.score) best = { score, X, crossings, outside };
    }
    return { X: best.X, Y, row, top, hyb, ch, pa, crossings: best.crossings, outside: best.outside, width: NG.PADX * 2 + (net.nodes.filter((x) => !ch[x].length).length - 1) * NG.GX };
  }

  function netGarden(key, net, prefer, o = {}) {
    if (!netCache.has(key)) netCache.set(key, netLayout(net, prefer));
    const L = netCache.get(key);
    const { X, Y, ch, pa, hyb } = L;
    const W = L.width;
    const f = (p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    const path = (b) => `M${f(b[0])} C${f(b[1])} ${f(b[2])} ${f(b[3])}`;
    const rootY = Y(net.root), rx = X[net.root];
    const H = rootY + NG.TRUNK + NG.GROUND;
    // Wood is as thick as the number of butterflies it carries along tree edges; the hybrid's butterflies
    // count only from v up.
    const carry = {};
    for (const x of [...P.topo(net)].reverse()) carry[x] = ch[x].length ? ch[x].filter((w) => w !== hyb).reduce((s, w) => s + carry[w], 0) : 1;
    const n = net.nodes.filter((x) => !ch[x].length).length;
    const width = (k) => 4 + 2.6 * Math.sqrt(Math.max(1, k));
    const wood = (d, w) => `<path class="wood" d="${d}" stroke-width="${w.toFixed(1)}"/><path class="grain" d="${d}" stroke-width="${(w * 0.32).toFixed(1)}"/>`;
    let s = `<ellipse class="ground" cx="${W / 2}" cy="${H - NG.GROUND + 12}" rx="${W * 0.46}" ry="22"/><ellipse class="ground2" cx="${rx}" cy="${H - NG.GROUND + 6}" rx="${Math.min(W * 0.4, Math.max(56, W * 0.22))}" ry="9"/>`;
    s += `<g class="br">${wood(path([[rx, rootY + NG.TRUNK], [rx - 6, rootY + NG.TRUNK * 0.6], [rx + 6, rootY + NG.TRUNK * 0.3], [rx, rootY]]), 7 + 3 * Math.sqrt(n))}</g>`;
    const pt = (x) => [X[x], Y(x)];
    for (const [a, b] of net.edges) if (b !== hyb) s += `<g class="br${a === hyb ? ' hy' : ''}">${wood(path(bzOf(pt(a), pt(b))), width(carry[b]))}</g>`;
    for (const x of net.nodes) if (ch[x].length === 2 && x !== 'u') s += `<circle class="knot" cx="${X[x]}" cy="${Y(x)}" r="${x === net.root ? 7 : 5.5}"/>`;
    // The two branches into v: the donor's in violet, the old parent's in pink, drawn over the wood.
    for (const p of pa[hyb]) s += `<path class="reti ${p === 'u' ? 'ru' : 'rp'}" d="${path(bzOf(pt(p), pt(hyb)))}"/>`;
    const dot = (x, label, cls, r) => `<g class="dot ${cls}" transform="translate(${X[x].toFixed(1)},${Y(x).toFixed(1)})"><circle r="${r}"/><text y="5">${label}</text></g>`;
    if (pa.u) s += dot('u', 'u', 'du', 13);
    s += dot(hyb, 'v', 'dv', 15);
    const hybLeaves = new Set(under(net, hyb));
    for (const x of net.nodes) {
      if (ch[x].length) continue;
      const lab = net.labels[x];
      const [w1, w2] = WING[lab] || ['#E9D5FF', '#FFFFFF'];
      s += `<g class="bf${hybLeaves.has(lab) ? ' hyb' : ''}" transform="translate(${X[x]},${NG.TOP - 24})"><g class="flap"><use href="#bfly" x="-34.5" y="-31.1" width="69" height="62.1" style="--w1:${w1};--w2:${w2}"/></g><g class="tag" transform="translate(0,-46)"><rect x="-20" y="-15" width="40" height="30" rx="15"/><text y="8">${esc(lab)}</text></g></g>`;
    }
    const label = o.aria ? `role="img" aria-label="${esc(o.aria)}"` : 'aria-hidden="true"';
    return `<svg class="garden net" viewBox="0 0 ${W} ${H}" style="max-width:${Math.round(W * (o.size || 0.6))}px" ${label}>${s}</svg>`;
  }
  // A candidate that passes the structure check is drawn as its network; one that fails it (a cycle,
  // or u and v on one branch) cannot be laid out that way and keeps the arrow drawn on the first tree.
  const candDrawing = (d, key, c, o) => (c.res.stage === 'structure' ? garden(d.tnet, { ...o, pick: pickOf(c) }) : netGarden(key, c.net, P.leafNames(d.t1), o));
  // A copy of a tree whose children follow the first tree's leaf order, so a species keeps its column in every drawing.
  function likeBoard(t, d) {
    const rank = new Map(P.leafNames(d.t1).map((x, i) => [x, i]));
    const lo = (x) => Math.min(...P.leafNames(x).map((y) => rank.get(y)));
    const sort = (x) => (x.name !== undefined ? x : { kids: x.kids.map(sort).sort((a, b) => lo(a) - lo(b)) });
    return sort(t);
  }
  const narrow = () => typeof matchMedia === 'function' && matchMedia('(max-width: 920px)').matches;
  const fmtCl = (x) => '{' + x.split(',').join(', ') + '}';
  // Clusters of one input tree: yellow when the other tree lacks them, green when both trees have them.
  const diffChips = (set, other) => (set.size ? [...set].sort().map((x) => `<span class="chip ${other.has(x) ? 'same' : 'diff'}">${esc(fmtCl(x))}</span>`).join('') : '<span class="chip none">không có nhóm nào</span>');
  // The punctuation after the last chip stays on its line.
  const listChips = (xs, cls, tail = '') => xs.map((x, i) => (i === xs.length - 1 ? `<span class="nw"><span class="chip ${cls}">${esc(fmtCl(x))}</span>${tail}</span>` : `<span class="chip ${cls}">${esc(fmtCl(x))}</span>`)).join(' ');
  // A project term shown next to a game word; a tap opens the handbook at its entry.
  const TERM = {
    structure: 'structure', normal: 'normal', 'time consistency': 'time', 'displayed trees': 'displayed', Jaccard: 'jaccard',
    'beam width': 'beam', 'structure-guided search': 'guided', 'exhaustive search': 'exhaustive',
    'candidate networks': 'candidate', 'structural scoring': 'score', 'beam pruning': 'pruning', 'full validation': 'validate',
  };
  const tech = (label) => (TERM[label] ? `<button class="tech" data-act="term:${TERM[label]}" title="Xem trong Sổ tay">${esc(label)}</button>` : `<span class="tech">${esc(label)}</span>`);

  // ---------- the run ----------
  function newRun() {
    draftPick = null;
    G.run = { id: Date.now().toString(36), qs: [], picks: [], i: 0 };
    ensureQuestion();
  }
  // Each question is made when the player reaches it, so the page never waits for twenty at once.
  function ensureQuestion() {
    const r = G.run;
    if (r.i >= TOTAL || r.qs[r.i]) return;
    const asked = new Set(r.qs.flatMap((q) => [q.t1 + q.t2, q.t2 + q.t1]));
    const fit = r.i >= 8 ? KINDS[(r.i - 8) % KINDS.length] : null;
    const accept = fit ? (t1, t2) => { const k = caseOf(t1, t2); return !!k && fit(k); } : undefined;
    const n = sizeOf(r.i), tier = tierOf(r.i);
    r.qs[r.i] = P.quizQuestion(n, tier, Math.random, asked, accept) || P.quizQuestion(n, tier, Math.random, new Set());
  }
  const scoreOf = (r) => (r ? r.picks.filter((p, j) => p === r.qs[j].answer).length : 0);
  const qLevel = (r, j) => ({ id: `${r.id}-${j}`, t1: r.qs[j].t1, t2: r.qs[j].t2, name: `Câu ${j + 1}`, opts: r.qs[j].options, ans: r.qs[j].answer });
  // The solver never sees the question being answered, so it cannot give the answer away.
  const lastAnswered = () => (G.run ? G.run.picks.length - 1 : -1);
  const solveLv = () => (solver.demo || lastAnswered() < 0 ? DEMO : qLevel(G.run, lastAnswered()));

  function answer(j) {
    const r = G.run;
    if (tab !== 'play' || r.i >= TOTAL || r.picks[r.i] !== undefined) return;
    r.picks[r.i] = j;
    fresh = true;
    solver.demo = false;
  }
  function nextQ() {
    const r = G.run;
    if (r.picks[r.i] === undefined) return;
    r.i++;
    draftPick = null;
    if (r.i >= TOTAL) G.best = Math.max(G.best || 0, scoreOf(r));
    else ensureQuestion();
  }

  // ---------- play view ----------
  function dots(r) {
    return Array.from({ length: TOTAL }, (_, j) => {
      const p = r.picks[j];
      const st = p === undefined ? (j === r.i ? 'now' : '') : p === r.qs[j].answer ? 'ok' : 'bad';
      const word = { ok: 'đúng', bad: 'sai', now: 'đang làm', '': 'chưa làm' }[st];
      return `<li class="qd ${st}" title="Câu ${j + 1}: ${word}"${st === 'now' ? ' aria-current="step"' : ''}><span class="sr">Câu </span>${j + 1}<span class="sr">: ${word}</span></li>`;
    }).join('');
  }

  function taskCard(d, title) {
    const fig = (label, t, cl, other) => {
      const differences = new Set([...cl].filter((group) => !other.has(group)));
      return `<figure><figcaption>${label}</figcaption>
        ${garden(P.treeToNet(likeBoard(t, d)), { aria: label, differences })}
        <div class="chips">${diffChips(cl, other)}</div></figure>`;
    };
    const shared = [...d.cl1].some((x) => d.cl2.has(x));
    const diff = d.only1.length
      ? `Hai cây khác nhau ở chỗ tô vàng. Cây thứ nhất có ${listChips(d.only1, 'diff', ',')} cây thứ hai có ${listChips(d.only2, 'diff', '.')} Loài đổi nhóm giữa hai cây có thể là con lai.${shared ? ' Nhóm tô xanh thì cả hai cây đều có.' : ''}`
      : 'Hai cây có cùng các nhóm loài, nên không có chỗ tô vàng.';
    const open = openRules.has('diff');
    return `<section class="card task" id="taskCard" aria-label="Hai cây của đề bài">${title}
      ${!G.quizTipDone ? `<aside class="quiz-tip" aria-label="Gợi ý cách bắt đầu">
        <p><b>Bi gợi ý</b> Hãy tìm nhóm có cành vàng khác nhau giữa Cây 1 và Cây 2. Sau đó so bốn mạng bên dưới.</p>
        <button data-act="dismissQuizTip" aria-label="Đóng gợi ý cách bắt đầu">Đã hiểu</button>
      </aside>` : ''}
      <div class="paths">${fig('Cây thứ nhất', d.t1, d.cl1, d.cl2)}${fig('Cây thứ hai', d.t2, d.cl2, d.cl1)}</div>
      <details class="diffd" data-rule="diff" ${open ? 'open' : ''}><summary>Hai cây khác nhau ở đâu?</summary><p class="diffline">${diff} <button class="qlink" data-act="term:read">Chưa quen đọc cây?</button></p></details></section>`;
  }

  function answerReview(d, c, picked, correct, last) {
    const shown = c.res.displayed || [];
    const purple = shown.find((tree) => tree.keep.some(([parent, node]) => parent === 'u' && node === 'v'));
    const pink = shown.find((tree) => tree !== purple);
    const clues = {
      structure: 'Cách nối này có vòng lặp hoặc chỗ phân nhánh sai luật.',
      normal: c.res.shortcuts?.length
        ? 'Mạng có đường tắt: có hai đường khác nhau nối cùng một cặp điểm.'
        : 'Có chỗ tách chỉ dẫn đến đỉnh lai, thiếu một nhánh con thường.',
      time: 'Hai dòng tổ tiên đi vào điểm lai không thể cùng tồn tại tại thời điểm lai.',
      displayed: 'Cây tạo được sau khi bỏ một nhánh chưa khớp với cây mẫu tương ứng.',
    };
    const rows = [[pink, d.c1, 'Bỏ nhánh tím', 1], [purple, d.c2, 'Bỏ nhánh hồng', 2]];
    return `<div class="qbar ${correct ? 'ok' : 'bad'} ${fresh ? 'pop' : ''}" id="qbar" role="status">
      <div class="quiz-result">
        <strong>${correct ? 'Đúng · +1 điểm' : `Chưa đúng. Đáp án là Mạng ${picked + 1}.`}</strong>
        <p>${correct ? 'Mạng bạn chọn tạo lại cả hai cây và qua đủ bốn điều kiện.' : `Mạng bạn chọn trượt “${GATE_NAME[c.res.stage]}”. ${clues[c.res.stage]}`}</p>
        <ul aria-label="Đối chiếu mạng bạn chọn">${rows.map(([tree, canon, how, n]) =>
          `<li>${how} <b>${tree ? (tree.canon === canon ? 'Khớp' : 'Khác') + ' Cây ' + n : 'Chưa tạo được cây'}</b></li>`).join('')}</ul>
      </div>
      <div class="row"><button class="textbtn" data-act="term:conds">Bốn điều kiện</button><button class="textbtn" data-act="solveQ">Xem máy giải câu này</button><button class="main" data-act="nextQ" id="nextQ">${last ? 'Xem điểm' : 'Câu tiếp'}</button></div>
    </div>`;
  }

  function viewQuiz() {
    const r = G.run;
    if (r.i >= TOTAL) return endCard(r);
    ensureQuestion();
    const q = r.qs[r.i], d = data(qLevel(r, r.i));
    const pick = r.picks[r.i], done = pick !== undefined;
    const n = P.leafNames(d.t1).length;
    const title = `<div class="qh"><h2>Câu ${r.i + 1}/${TOTAL}</h2><span class="qmeta">${n} bướm · mức ${TIER_NAME[tierOf(r.i)]}</span></div>`;
    const cards = q.options.map((k, j) => {
      const c = d.list[k - 1], p = pickOf(c);
      const right = j === q.answer, chosen = done ? j === pick : j === draftPick;
      const cls = ['opt', done && right ? 'right' : '', chosen ? 'chosen' : '', done && chosen && !right ? 'wrong' : ''].join(' ');
      const tag = !done ? (chosen ? '<span class="badge">Đang chọn</span>' : '') : right ? `<span class="badge ok">${SVG(IC.ok)} Đáp án đúng</span>` : chosen ? `<span class="badge bad">${SVG(IC.no)} Bạn chọn</span>` : '';
      const state = !done ? '' : right ? (chosen ? ', bạn chọn, đúng' : ', đáp án đúng') : chosen ? ', bạn chọn, sai' : '';
      const aria = `Mạng ${j + 1}: ${hybName(d, p.v)} là con lai, nhận thêm gen từ ${donorName(d, p.u)}${state}`;
      return `<button class="${cls}" data-act="pickAnswer:${j}" aria-pressed="${chosen}" aria-label="${esc(aria)}"${done ? ' aria-disabled="true"' : ''}><span class="oh"><b>Mạng ${j + 1}</b>${tag}</span>${candDrawing(d, `${r.id}-${r.i}:${k}`, c, { size: 1 })}</button>`;
    }).join('');
    const last = r.i === TOTAL - 1;
    const bar = done
      ? answerReview(d, d.list[q.options[pick] - 1], q.answer, pick === q.answer, last)
      : draftPick === null
        ? '<p class="sub">Bấm vào một mạng để chọn. Bạn có thể đổi lựa chọn trước khi chốt.</p>'
        : `<div class="qbar commit-answer" id="qbar"><p>Đã chọn <b>Mạng ${draftPick + 1}</b>. Bạn có thể đổi mạng trước khi chốt.</p>
            <button class="main" data-act="confirmAnswer">Chốt đáp án</button></div>`;
    return `<div class="qwrap">${taskCard(d, title)}
      <section class="card" id="answers" aria-label="Bốn mạng"><h2 class="qq">Mạng nào tái tạo được cả hai cây?</h2>
        <p class="sub"><b>Bỏ nhánh tím</b> để đọc Cây 1. <b>Bỏ nhánh hồng</b> để đọc Cây 2. Mạng đúng còn phải qua đủ bốn điều kiện.</p>
        ${done || draftPick === null ? bar : ''}
        <div class="opts ${n >= 5 ? 'big' : ''}">${cards}</div>
        ${!done && draftPick !== null ? bar : ''}
        <details class="more"><summary>Cách đọc một mạng</summary>
          <p>Hai nhánh nét đứt chụm vào vòng tròn <b>v</b>. Nhánh hồng đến từ bố mẹ cũ, nhánh tím đến từ dòng cho gen <b>u</b>. Chỉ giữ một nhánh vào v để đọc từng cây. Bướm có thể đổi chỗ trái phải trong hình mà nhóm loài vẫn giữ nguyên.</p>
          <button class="qlink" data-act="term:conds">Xem bốn điều kiện</button>
        </details>
      </section></div>`;
  }

  function endCard(r) {
    const s = scoreOf(r);
    const miss = { easy: 0, medium: 0, hard: 0 };
    r.picks.forEach((p, j) => { if (p !== r.qs[j].answer) miss[tierOf(j)]++; });
    const wrong = TOTAL - s;
    const why = !wrong ? 'Bạn không sai câu nào.'
      : `Bạn sai ${miss.easy} câu dễ, ${miss.medium} câu vừa và ${miss.hard} câu khó.` + (miss.hard ? ' Ở mức khó, có mạng sai vẫn cho ra đủ hai cây nhưng trượt điều kiện cấu trúc hợp lệ. Từ điển trong Sổ tay có giải thích điều kiện này.' : '');
    return `<section class="card endc" aria-label="Kết quả lượt chơi">
      <svg class="bi" viewBox="-28 -26 56 50" aria-hidden="true"><g class="bf"><g class="flap" style="animation:flap .45s ease-in-out infinite alternate"><use href="#bfly" x="-28" y="-26" width="56" height="50" style="--w1:#F9A8D4;--w2:#FFFFFF"/></g></g></svg>
      <h2>Bạn được <span class="big">${s}/${TOTAL}</span> điểm</h2>
      <p>Bạn chọn đúng ${s} trên ${TOTAL} câu. Điểm cao nhất của bạn là ${G.best}/${TOTAL}.</p>
      <p>${esc(why)}</p>
      <div class="row" style="justify-content:center"><button data-act="solveQ">Xem máy giải câu ${TOTAL}</button><button class="main" data-act="newRun" id="newRunBtn">Chơi lượt mới</button></div></section>`;
  }

  // ---------- solver view: the four steps of guided search ----------
  function statusText(run, d, k) {
    const s = run.stats, N = s.generated;
    if (run.status === 'found_h1') return ['Tìm thấy lời giải, chắc chắn', `Máy kiểm tra cả ${N} phương án, không bỏ qua phương án nào, nên kết quả chắc chắn. Câu này có ${s.unique} lời giải khác nhau.`];
    if (run.status === 'no_solution') return ['Không có lời giải', `Máy kiểm tra cả ${N} phương án và không phương án nào qua đủ 4 điều kiện.`];
    if (s.unique) return ['Có lời giải, nhưng chưa kiểm tra hết', `Máy gặp lời giải ở lần kiểm tra thứ ${firstHit(run.kept)}. Máy đã bỏ qua ${s.pruned} phương án điểm thấp, nên có thể còn lời giải khác chưa thấy.`];
    if (d.sol) return ['Bỏ sót lời giải', `Lời giải thật đứng hạng ${d.solPos}, dưới vạch giữ lại k = ${k}, nên máy không kiểm tra tới. Tăng k lên ít nhất ${d.solPos} để máy gặp nó.`];
    return ['Chưa kiểm tra hết', `Máy không thấy lời giải trong ${run.kept.length} phương án được giữ. Còn ${s.pruned} phương án bị bỏ qua, nên chưa thể nói là không có lời giải.`];
  }

  const verdict = (c, unique = c.unique) => (c.res.stage === 'ok' ? (unique === false ? 'qua đủ 4 điều kiện nhưng trùng một lời giải đã có' : 'qua đủ 4 điều kiện, đây là lời giải') : `trượt điều kiện “${GATE_NAME[c.res.stage]}”`);
  const scoreWords = (c) => (c.score[0] < 0 ? 'vẽ sai luật, điểm −1' : `đúng ${c.score[0]}/2 cây`);

  // Bi tells what the machine is doing at this point of the validation.
  function narrate(d, run, nCheck) {
    const kept = run.kept.length;
    if (nCheck === 0) return `Máy có ${kept} phương án được giữ. Bấm Chạy để xem máy kiểm tra từng phương án, từ hạng 1 trở xuống. Bấm Từng bước để xem chậm.`;
    const c = run.kept[nCheck - 1], left = kept - nCheck;
    return `Hạng ${nCheck} (${bridgeShort(d, c)}, ${scoreWords(c)}) ${verdict(c)}. ` + (left ? `Còn ${left} phương án chờ kiểm tra.` : `Máy đã kiểm tra hết ${kept} phương án được giữ. Kết luận nằm ở ô Kết quả.`);
  }

  // The grid of candidates: in the order they are made (step 1), ranked (step 2), with the cut (step 3),
  // or with the checks done so far (step 4). The four networks of the question carry their name.
  function tilesHtml(d, run, lv, mode, nCheck) {
    const N = d.list.length, k = solver.beam, kept = run.kept.length;
    const optOf = new Map((lv.opts || []).map((key, j) => [key, j + 1]));
    const out = [];
    // Step 4 shows only the kept candidates; the cut was made at step 3.
    const seq = mode === 1 ? d.list : mode === 4 ? run.kept : run.order;
    seq.forEach((c, i) => {
      if (mode === 3 && i === kept && kept < N) out.push(`<div class="cut" role="separator">Vạch giữ lại k = ${k}. Máy bỏ qua ${N - kept} phương án bên dưới.</div>`);
      const isKept = mode >= 3 && i < kept, pruned = mode >= 3 && !isKept, isDone = mode === 4 && isKept && i < nCheck;
      const lab = mode === 4 ? (isDone ? (c.res.stage === 'ok' && !c.unique ? 'trùng' : STAGE_LABEL[c.res.stage]) : isKept ? 'chờ kiểm tra' : 'bị bỏ qua') : mode === 3 ? (isKept ? 'được giữ' : 'bị bỏ qua') : '';
      const cls = ['tile', isDone ? 's-' + c.res.stage : '', pruned ? 'skip' : isKept ? 'kept' : '', isDone && i === nCheck - 1 ? 'cur' : '', solver.sel === c.k ? 'sel' : ''].join(' ');
      const same = c.e1[0] === c.e2[0] && c.e1[1] === c.e2[1];
      const o = optOf.get(c.k);
      const num = mode === 1 ? '#' + c.k : i + 1;
      const sc = mode >= 2 ? `<span class="tsc ${c.score[0] < 0 ? 'bad' : ''}">${c.score[0] < 0 ? 'điểm −1' : `đúng ${c.score[0]}/2 cây`}</span>` : '';
      const aria = `${mode === 1 ? 'Phương án ' + c.k : 'Hạng ' + (i + 1)}: ${bridgeShort(d, c)}${o ? ', Mạng ' + o + ' của câu hỏi' : ''}${mode >= 2 ? ', ' + scoreWords(c) : ''}${lab ? ', ' + lab : ''}`;
      out.push(`<button class="${cls}" data-act="sel:${c.k}" aria-label="${esc(aria)}"><span class="tt"><b>${num}</b>${o ? `<span class="topt">Mạng ${o}</span>` : ''}</span><span class="ar">${esc(bridgeShort(d, c))}</span>${same ? `<span class="tsame">cùng cành, ${c.order === 'v_above_u' ? 'v' : 'u'} gần gốc</span>` : ''}${sc}${lab ? `<span class="r">${lab}</span>` : ''}</button>`);
    });
    const rest = mode === 4 && kept < N ? `<p class="small">Máy đã bỏ qua ${N - kept} phương án ở bước 3, nên không kiểm tra chúng.</p>` : '';
    return `<div class="tiles ${mode < 4 && N > 40 ? 'tall' : ''}">${out.join('')}</div>${rest}`;
  }

  function inspectCard(d, run, lv, mode, nCheck) {
    const kept = run.kept.length, N = d.list.length;
    const sel = solver.sel || (mode === 4 && nCheck ? run.kept[nCheck - 1].k : mode >= 2 ? run.order[0].k : null);
    const c = sel ? d.list[sel - 1] : null;
    const head = '<h2>Đang xét</h2>';
    if (!c) return `<section class="card inspect" id="inspect">${head}<p class="empty">Bấm một ô để xem phương án đó ở đây.</p></section>`;
    const rc = run.order.find((x) => x.k === c.k);
    const pos = run.order.indexOf(rc);
    const isKept = pos < kept, isDone = mode === 4 && isKept && pos < nCheck;
    const failAt = c.res.stage === 'ok' ? 4 : GATES.findIndex((g) => g.key === c.res.stage);
    const gc = GATES.map((g, i) => {
      const st = i < failAt ? 'pass' : i === failAt ? 'fail' : 'skip';
      return `<span class="gc ${st}">${st === 'pass' ? SVG(IC.ok) : st === 'fail' ? SVG(IC.no) : '–&nbsp;'}${g.name}</span>`;
    }).join('');
    const o = (lv.opts || []).indexOf(c.k);
    const opt = o >= 0 ? `<p class="ins-o">Đây là Mạng ${o + 1} trong câu hỏi${o === lv.ans ? ', đáp án đúng' : ''}.</p>` : '';
    const score = `<p class="ins-s">${c.score[0] < 0 ? 'Điểm −1 vì mạng sai luật.' : `Đúng ${c.score[0]}/2 cây · giống cây thứ nhất ${pct(c.score[2])}% · giống cây thứ hai ${pct(c.score[3])}%`}</p>`;
    const where = mode === 1 ? `Phương án #${c.k} theo thứ tự liệt kê.`
      : mode === 2 ? `Hạng ${pos + 1} trong ${N} phương án.`
      : !isKept ? `Hạng ${pos + 1}, nằm dưới vạch k = ${solver.beam}, nên máy bỏ qua không kiểm tra.${c.res.stage === 'ok' ? ' Đây lại là lời giải thật, và máy đã bỏ sót nó.' : ''}`
      : mode === 3 ? `Hạng ${pos + 1}, nằm trên vạch, nên được giữ lại để kiểm tra.`
      : isDone ? `Hạng ${pos + 1}. Máy đã kiểm tra, phương án này ${verdict(c, rc.unique)}.` : `Hạng ${pos + 1}. Phương án được giữ lại, đang chờ kiểm tra.`;
    const reveal = isDone ? `<div class="gcs">${gc}</div>` : `<details class="more"><summary>${mode >= 3 && !isKept ? 'Nếu kiểm tra thì sao?' : 'Xem trước kết quả kiểm tra'}</summary><div class="gcs">${gc}</div></details>`;
    return `<section class="card inspect" id="inspect">${head}
      <p class="ins-t"><b>${esc(bridgeShort(d, c))}</b> · ${esc(donorName(d, edgeId(c.e1)))} → ${esc(hybName(d, edgeId(c.e2)))}</p>
      ${candDrawing(d, `${lv.id}:${c.k}`, c, { size: 0.95, aria: 'Phương án ' + bridgeShort(d, c) })}
      ${opt}${mode >= 2 ? score : ''}<p class="ins-w">${where}</p>${reveal}</section>`;
  }

  function resultCard(d, run, nCheck) {
    const k = solver.beam, kept = run.kept.length, N = d.list.length, finished = nCheck >= kept;
    const cnt = { structure: 0, normal: 0, time: 0, displayed: 0, ok: 0, dup: 0 };
    for (const c of run.kept.slice(0, nCheck)) { if (c.res.stage === 'ok' && !c.unique) cnt.dup++; else cnt[c.res.stage]++; }
    const rows = [['Tổng số phương án', N, 'var(--violet)'], ['Giữ lại (k)', kept, 'var(--violet)'], ['Đã kiểm tra', nCheck, 'var(--bridge)'], ['Lời giải khác nhau', cnt.ok, 'var(--ok)']];
    const funnel = rows.map(([name, v, col]) => `<div class="fr"><span>${name}</span><span class="bar"><span style="width:${(v / N) * 100}%;background:${col}"></span></span><b>${v}</b></div>`).join('');
    const fails = [['Trượt “Vẽ đúng luật”', cnt.structure], ['Trượt “Cấu trúc hợp lệ”', cnt.normal], ['Trượt “Đúng thời gian”', cnt.time], ['Trượt “Tái tạo đúng hai cây”', cnt.displayed], ['Qua đủ nhưng trùng lời giải đã có', cnt.dup]].map(([a, v]) => `<li><span>${a}</span><b>${v}</b></li>`).join('');
    const [st, sx] = finished ? statusText(run, d, k) : nCheck ? ['Đang kiểm tra…', `Đã kiểm tra ${nCheck}/${kept} phương án được giữ.`] : ['Chưa chạy', 'Bấm Chạy để máy kiểm tra lần lượt các phương án được giữ.'];
    const lv = solveLv();
    const bench = lv.bench && finished ? `<p class="src">${[1, 8, 128].includes(k) ? 'Kết quả này khớp với số liệu thực nghiệm trong báo cáo của nhóm.' : 'Báo cáo của nhóm có số liệu thực nghiệm cho câu này với k = 1, 8 và 128.'}</p>` : '';
    return `<section class="card" id="result" aria-label="Kết quả"><h2>Kết quả</h2><div class="status ${finished ? 'st-' + run.status : ''}" role="status"><h3>${st}</h3>${esc(sx)}</div>
      <div class="funnel">${funnel}</div>
      <details class="more"><summary>Trượt ở từng điều kiện</summary><ul class="fails">${fails}</ul></details>${bench}</section>`;
  }

  function beamControls(N) {
    const k = solver.beam;
    return `<div class="ctl"><div class="grp" role="group" aria-label="Số phương án được giữ lại"><span class="lbl">Giữ lại k phương án ${tech('beam width')}</span><div class="stepper"><button data-act="beamDec" aria-label="Giảm k">−</button><b aria-live="polite">${k}</b><button data-act="beamInc" aria-label="Tăng k">+</button></div>
      <div class="seg" role="group" aria-label="Giá trị k có sẵn">${[1, 3, 8, 128].map((b) => `<button data-act="beam:${b}" aria-pressed="${k === b}">${b}</button>`).join('')}</div></div>${k >= N ? `<span class="small">k không nhỏ hơn ${N}, nên máy giữ cả ${N} phương án.</span>` : ''}</div>`;
  }

  function stepDetail(d, run, lv, nCheck) {
    const N = d.list.length, k = solver.beam, kept = run.kept.length, open = solver.open;
    const s = STEPS[open - 1];
    const head = `<h3 class="dh"><span class="sn">${open}</span>${s.name} ${tech(s.tech)}</h3>`;
    const optNote = lv.opts ? ' Ô có nhãn Mạng 1 tới Mạng 4 là bốn mạng trong câu hỏi.' : '';
    let body = '';
    if (open === 1) {
      const slots = d.tnet.edges.length + 1;
      body = `<p class="lead">Mỗi phương án là cây thứ nhất có thêm một mũi tên lai. Máy chọn một đoạn cành cho chấm v (con lai) và một đoạn cành cho chấm u (dòng cho gen), rồi nối mũi tên từ u tới v.</p>
        <p class="lead">Cây thứ nhất có ${slots} đoạn cành, tính cả thân cây. Máy thử mọi cách chọn hai đoạn, kể cả khi hai chấm nằm cùng một đoạn. Khi đó máy thử cả hai cách xếp trên dưới. Tổng cộng có ${N} phương án.</p>
        <p class="small">Mỗi ô ghi dòng cho gen → con lai. Bấm một ô để xem mạng ở ô Đang xét.${optNote}</p>${tilesHtml(d, run, lv, 1, 0)}`;
    } else if (open === 2) {
      body = `<p class="lead">Máy chấm mỗi phương án bằng ba con số. Việc này không cần kiểm tra 4 điều kiện, nên rất nhanh.</p>
        <ol class="scorelist"><li>Mạng tái tạo đúng mấy cây trong hai cây của đề bài.</li><li>Cây tái tạo giống cây thứ nhất bao nhiêu phần trăm.</li><li>Cây tái tạo giống cây thứ hai bao nhiêu phần trăm.</li></ol>
        <p class="lead">Máy so con số thứ nhất trước. Nếu bằng nhau, máy so tổng hai con số còn lại. Điểm giống nhau ${tech('Jaccard')} đếm xem hai cây có chung bao nhiêu nhóm loài.</p>
        <p class="small">Điểm cao ở trên. Số trên ô là hạng.${optNote}</p>${tilesHtml(d, run, lv, 2, 0)}`;
    } else if (open === 3) {
      const warn = !d.sol ? '' : d.solPos > kept
        ? `<p class="msg bad">Lời giải thật đứng hạng ${d.solPos}, nằm dưới vạch. Với k = ${k}, máy sẽ bỏ sót nó.</p>`
        : `<p class="msg ok">Lời giải thật đứng hạng ${d.solPos}, nằm trên vạch. Máy sẽ gặp nó khi kiểm tra.</p>`;
      body = `<p class="lead">Máy chỉ đem k phương án đứng đầu bảng đi kiểm tra. Phần còn lại bị bỏ qua. k nhỏ thì máy làm nhanh, nhưng có thể bỏ sót lời giải.</p>
        ${beamControls(N)}<p class="lead">Với k = ${k}, máy giữ ${kept} phương án và bỏ qua ${N - kept} phương án.</p>${warn}${tilesHtml(d, run, lv, 3, 0)}`;
    } else {
      const finished = nCheck >= kept;
      const conds = GATES.map((g) => `<li><b>${g.name}</b> ${tech(g.tech)}</li>`).join('');
      body = `<p class="lead">Máy xét từng phương án được giữ, từ hạng 1 trở xuống. Mỗi phương án phải qua 4 điều kiện, theo thứ tự này. Máy dừng ở điều kiện đầu tiên bị trượt.</p>
        <ol class="conds">${conds}</ol>
        <div class="ctl"><div class="grp" role="group" aria-label="Chạy máy"><button class="main" data-act="run">${solver.timer ? SVG(IC.pause, 'icon', true) + ' Tạm dừng' : SVG(IC.play, 'icon', true) + (finished && nCheck ? ' Chạy lại' : ' Chạy')}</button>
        <button data-act="stepOne" ${finished ? 'disabled' : ''}>Từng bước</button><button data-act="runAll" ${finished ? 'disabled' : ''}>Xem kết quả</button></div>
        <button class="textbtn" data-act="restart">Làm lại</button><span class="small">Đang giữ k = ${k}. Đổi k ở bước 3.</span></div>
        <div class="say" id="narrate"><svg class="mini-bi" viewBox="-28 -26 56 50" aria-hidden="true"><use href="#bfly" x="-28" y="-26" width="56" height="50" style="--w1:#F9A8D4;--w2:#FFFFFF"/></svg><p aria-live="polite">${esc(narrate(d, run, nCheck))}</p></div>
        ${tilesHtml(d, run, lv, 4, nCheck)}
        <details class="more" data-rule="race" ${openRules.has('race') ? 'open' : ''}><summary>So với vét cạn</summary>${compareCard(d)}</details>`;
    }
    return `<section class="card detail" id="detail" aria-label="Bước ${open}">${head}${body}</section>`;
  }

  function viewSolver() {
    const lv = solveLv(), d = data(lv), N = d.list.length;
    if (solver.lv !== lv.id) { solver.lv = lv.id; solver.step = 0; solver.sel = null; race.step = 0; stopTimers(); }
    const run = guided(d, solver.beam), kept = run.kept.length;
    const nCheck = Math.min(solver.step, kept);
    const j = lastAnswered(), r = G.run;
    const pending = r && r.i < TOTAL && r.picks[r.i] === undefined;
    const which = lv === DEMO || lv.id === DEMO.id
      ? (j < 0 ? 'Bạn chưa trả lời câu nào, nên máy giải một câu ví dụ.' : 'Máy đang giải câu ví dụ.')
      : `Máy đang giải câu ${j + 1}, câu bạn vừa trả lời.` + (pending ? ` Trả lời xong câu ${r.i + 1}, máy sẽ giải câu đó.` : '');
    const pickQ = j >= 0 ? `<div class="seg" role="group" aria-label="Chọn câu cho máy giải"><button data-act="solveOf:last" aria-pressed="${!solver.demo}">Câu ${j + 1}</button><button data-act="solveOf:demo" aria-pressed="${solver.demo}">Câu ví dụ</button></div>` : '';
    const figs = `<div class="paths sm">${[['Cây thứ nhất', d.t1], ['Cây thứ hai', d.t2]].map(([name, t]) => `<figure><figcaption>${name}</figcaption>${miniTree(likeBoard(t, d), name + ': ' + P.canon(t), 0.42)}</figure>`).join('')}</div>`;
    const sfig = [`${N} phương án`, `hạng 1: ${bridgeShort(d, run.order[0])}`, `giữ ${kept}, bỏ qua ${N - kept}`, nCheck ? `đã kiểm tra ${nCheck}/${kept}` : `${kept} phương án chờ`];
    const steps = STEPS.map((s, i) => `<li><button class="stp" data-act="open:${i + 1}" aria-pressed="${solver.open === i + 1}"><span class="sn">${i + 1}</span><b>${s.name}</b><span class="tech">${s.tech}</span><small>${s.desc}</small><span class="sf">${esc(sfig[i])}</span></button></li>`).join('');
    const head = `<section class="card">
      <div class="shead"><div><h2>Máy dẫn đường</h2><p class="sub">Máy tìm mạng đúng qua 4 bước. Bấm vào một bước để xem chi tiết. <button class="qlink" data-act="term:guided">Cách này tên là gì?</button></p>
      <p class="which">${which}</p>${pickQ}</div>${figs}</div>
      <ol class="steps">${steps}</ol></section>`;
    return head + `<div class="solver-cols">${stepDetail(d, run, lv, nCheck)}
      <div class="col">${inspectCard(d, run, lv, solver.open, nCheck)}${solver.open === 4 ? resultCard(d, run, nCheck) : ''}</div></div>`;
  }

  function compareCard(d) {
    const N = d.list.length, k = solver.beam, run = guided(d, k), kept = run.kept.length;
    const s = Math.min(race.step, N), gDone = Math.min(s, kept);
    const exHit = d.exFirst, gHit = firstHit(run.kept);
    const cells = (seq, lim, upto) => seq.map((c, i) => {
      const cut = i === lim && lim < N ? '<i class="cell cutm" title="vạch giữ lại"></i>' : '';
      return `${cut}<i class="${['cell', i < upto ? 's-' + c.res.stage : '', i >= lim ? 'skip' : ''].join(' ')}"></i>`;
    }).join('');
    const exText = `Đã kiểm tra ${s}/${N}` + (exHit && s >= exHit ? ` · gặp lời giải ở lần thứ ${exHit}` : '') + (s >= N ? ' · xong, chắc chắn' : '');
    const gText = `Đã kiểm tra ${gDone}/${kept}` + (gHit && gDone >= gHit ? ` · gặp lời giải ở lần thứ ${gHit}` : '') + (gDone >= kept ? (kept < N ? ` · dừng, bỏ qua ${N - kept} phương án` : ' · xong, chắc chắn') : '');
    const beams = [...new Set([1, 3, 8, 128, k])].sort((a, b) => a - b);
    const trs = beams.map((b) => {
      const r = guided(d, b), hit = firstHit(r.kept);
      return `<tr class="${b === k ? 'on' : ''}"><th scope="row">Dẫn đường, giữ ${b}</th><td>${r.kept.length}</td><td>${hit || '—'}</td><td>${r.stats.unique}</td><td>${STATUS[r.status]}</td></tr>`;
    }).join('');
    const key = [['s-structure', 'vẽ sai luật'], ['s-normal', 'cấu trúc sai'], ['s-displayed', 'sai cây'], ['s-ok', 'lời giải'], ['', 'chưa kiểm tra'], ['skip', 'bị bỏ qua']].map(([c, t]) => `<span><i class="cell ${c}"></i>${t}</span>`).join('');
    // Who wins stays hidden until the race shows it.
    const gEnd = gDone >= kept, exEnd = s >= N;
    const vs = (name, checks, hit, status, main, upto, end) => `<div class="vsc ${main ? 'main' : ''}"><h3>${name}</h3><p><b>${checks}</b> phương án phải kiểm tra</p><p>Gặp lời giải ở lần <b>${hit && upto >= hit ? hit : end ? '—' : '?'}</b></p><p class="vk">${end ? STATUS[status] : 'Bấm Đua để xem'}</p></div>`;
    const winner = !gEnd || !exEnd || !exHit ? '' : !gHit ? `Máy dẫn đường bỏ sót lời giải vì k nhỏ quá. Vét cạn gặp lời giải ở lần thứ ${exHit}.` : gHit < exHit ? `Máy dẫn đường gặp lời giải trước, ở lần thứ ${gHit}. Vét cạn phải tới lần thứ ${exHit}.` : gHit === exHit ? `Hai cách gặp lời giải cùng lúc, ở lần thứ ${gHit}.` : `Lần này vét cạn gặp lời giải trước, ở lần thứ ${exHit}. Máy dẫn đường gặp ở lần thứ ${gHit}.`;
    return `<div class="compare" id="compare">
      <p class="sub">Vét cạn kiểm tra lần lượt cả ${N} phương án, không chấm điểm trước. Bấm Đua để hai cách chạy cùng lúc, mỗi nhịp kiểm tra một phương án. <button class="qlink" data-act="term:exhaustive">Xem trong Sổ tay</button></p>
      <div class="vs">${vs(`Máy dẫn đường · giữ ${k}`, kept, gHit, run.status, true, gDone, gEnd)}${vs('Vét cạn', N, exHit, d.ex.status, false, s, exEnd)}</div>${winner ? `<p class="msg ok" role="status">${winner}</p>` : ''}
      <div class="row" style="margin-top:14px"><button class="main" data-act="race">${race.timer ? SVG(IC.pause, 'icon', true) + ' Tạm dừng' : SVG(IC.play, 'icon', true) + (s >= N ? ' Đua lại' : ' Đua')}</button><button data-act="raceAll" ${s >= N ? 'disabled' : ''}>Xem kết quả</button><button data-act="raceReset">Làm lại</button></div>
      <div class="lane"><div class="lh"><b>Máy dẫn đường · giữ ${k}</b><span>${gText}</span></div><div class="cells" aria-hidden="true">${cells(run.order, kept, gDone)}</div></div>
      <div class="lane"><div class="lh"><b>Vét cạn</b><span>${exText}</span></div><div class="cells" aria-hidden="true">${cells(d.ex.list, N, s)}</div></div>
      <div class="key">${key}</div>
      <details class="more"><summary>So sánh với nhiều giá trị k</summary><div class="tablewrap"><table class="cmp"><thead><tr><th scope="col">Cách tìm</th><th scope="col">Phương án phải kiểm tra</th><th scope="col">Gặp lời giải ở lần</th><th scope="col">Lời giải tìm được</th><th scope="col">Kết luận</th></tr></thead>
        <tbody><tr><th scope="row">Vét cạn</th><td>${N}</td><td>${exHit || '—'}</td><td>${d.ex.stats.unique}</td><td>${STATUS[d.ex.status]}</td></tr>${trs}</tbody></table></div></details>
      <p class="small">Máy dẫn đường thường gặp lời giải sớm hơn và kiểm tra ít hơn. Nhưng nó chỉ chắc chắn khi giữ lại đủ ${N} phương án. Vét cạn luôn chắc chắn, đổi lại phải kiểm tra hết.</p></div>`;
  }

  // ---------- handbook drawer and how-to card ----------
  function bookTab(name) {
    document.querySelectorAll('#book [data-tab]').forEach((x) => { x.hidden = x.dataset.tab !== name; });
    document.querySelectorAll('#book [role=tab]').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.act === 'bookTab:' + name)));
  }
  function openBook(name, term) {
    bookTab(name);
    $('#book').hidden = false;
    if (document.body) document.body.classList.add('noscroll');
    // The asked-for entry stays marked until another one is opened.
    document.querySelectorAll('#book .term.on').forEach((x) => x.classList.remove('on'));
    const el = term && document.getElementById && document.getElementById('g-' + term);
    if (el) { el.classList.add('on'); el.scrollIntoView({ block: 'center' }); }
    else $('#book .panel').scrollTop = 0;
    $('#bookClose').focus({ preventScroll: true });
  }
  function closeBook() {
    if ($('#book').hidden) return;
    $('#book').hidden = true;
    if (document.body) document.body.classList.remove('noscroll');
    ($('#intro').hidden ? $('#bookBtn') : $('#introGo')).focus({ preventScroll: true });
  }
  function showIntro() {
    const r = G.run, going = !!r && r.picks.length > 0 && r.i < TOTAL;
    $('#introGo').textContent = going ? 'Chơi tiếp' : 'Bắt đầu';
    $('#introNew').hidden = !going;
    $('#intro').hidden = false;
    $('#introGo').focus();
  }
  function hideIntro() {
    if ($('#intro').hidden) return;
    $('#intro').hidden = true;
    G.introDone = true;
    save();
  }

  // ---------- actions ----------
  function stopTimers() {
    if (solver.timer) { clearInterval(solver.timer); solver.timer = null; }
    if (race.timer) { clearInterval(race.timer); race.timer = null; }
  }
  const seqLen = () => guided(data(solveLv()), solver.beam).kept.length;
  function runToggle() {
    if (solver.timer) { clearInterval(solver.timer); solver.timer = null; return; }
    if (solver.step >= seqLen()) solver.step = 0;
    solver.sel = null;
    solver.timer = setInterval(() => {
      solver.step++;
      if (solver.step >= seqLen()) { clearInterval(solver.timer); solver.timer = null; }
      render(false);
    }, 380);
  }
  function raceToggle() {
    const N = data(solveLv()).list.length;
    if (race.timer) { clearInterval(race.timer); race.timer = null; return; }
    if (race.step >= N) race.step = 0;
    race.timer = setInterval(() => {
      race.step++;
      if (race.step >= N) { clearInterval(race.timer); race.timer = null; }
      render(false);
    }, 160);
  }
  function setBeam(b) {
    solver.beam = b;
    solver.step = 0;
    race.step = 0;
    stopTimers();
  }

  function act(a) {
    const i = a.indexOf(':');
    const k = i < 0 ? a : a.slice(0, i), arg = i < 0 ? '' : a.slice(i + 1);
    lastAct = a;
    const N = data(solveLv()).list.length;
    switch (k) {
      case 'pickAnswer':
        if (G.run.picks[G.run.i] !== undefined) return;
        draftPick = +arg;
        break;
      case 'confirmAnswer':
        if (draftPick === null) return;
        answer(draftPick);
        G.quizTipDone = true;
        draftPick = null;
        break;
      case 'dismissQuizTip': G.quizTipDone = true; break;
      case 'requestNewRun': $('#restartQuiz').showModal(); return;
      case 'nextQ': nextQ(); break;
      case 'newRun': hideIntro(); newRun(); tab = 'play'; stopTimers(); break;
      case 'solveQ': tab = 'solver'; solver.demo = false; stopTimers(); break;
      case 'solveOf': solver.demo = arg === 'demo'; stopTimers(); break;
      case 'tab': tab = arg; stopTimers(); break;
      case 'open': solver.open = +arg; solver.sel = null; stopTimers(); break;
      case 'beam': setBeam(+arg); break;
      case 'beamDec': setBeam(Math.max(1, Math.min(solver.beam, N) - 1)); break;
      case 'beamInc': setBeam(solver.beam >= N ? solver.beam : solver.beam + 1); break;
      case 'run': runToggle(); break;
      case 'stepOne': solver.step = Math.min(seqLen(), solver.step + 1); solver.sel = null; break;
      case 'runAll': if (solver.timer) { clearInterval(solver.timer); solver.timer = null; } solver.step = seqLen(); solver.sel = null; break;
      case 'restart': stopTimers(); solver.step = 0; solver.sel = null; break;
      case 'sel': solver.sel = +arg; break;
      case 'race': raceToggle(); break;
      case 'raceAll': if (race.timer) { clearInterval(race.timer); race.timer = null; } race.step = N; break;
      case 'raceReset': if (race.timer) { clearInterval(race.timer); race.timer = null; } race.step = 0; break;
      case 'theme': setTheme(theme() === 'dark' ? 'light' : 'dark'); break;
      case 'intro': showIntro(); return;
      case 'introClose': hideIntro(); return;
      case 'book': openBook('read'); return;
      case 'faq': openBook('faq'); return;
      case 'bookTab': bookTab(arg); return;
      case 'bookClose': closeBook(); return;
      case 'term': openBook(arg === 'read' ? 'read' : 'words', arg === 'read' ? null : arg); return;
      default: return;
    }
    render(true);
    fresh = false;
    // A new question, a new run or the solver starts at the top of the page.
    if (k === 'nextQ' || k === 'newRun' || k === 'solveQ' || k === 'tab') scrollTo(0, 0);
    // After an answer the verdict and the next button come into view, even on a narrow screen.
    if (k === 'pickAnswer') {
      const submit = $('[data-act="confirmAnswer"]');
      if (submit && submit.getBoundingClientRect().bottom > innerHeight) submit.scrollIntoView({ block: 'nearest' });
    }
    if (k === 'confirmAnswer') {
      const bar = $('#qbar');
      if (bar && bar.getBoundingClientRect().top < 0) bar.scrollIntoView({ block: 'nearest' });
      const next = $('#nextQ');
      if (next) next.focus({ preventScroll: true });
    }
  }

  // ---------- render ----------
  function render(user) {
    const r = G.run;
    $('#scoreTotal').textContent = `${scoreOf(r)}/${TOTAL}`;
    document.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.act === 'tab:' + tab)));
    $('#dots').innerHTML = dots(r);
    const th = $('#themeBtn');
    if (th) th.textContent = theme() === 'dark' ? 'Nền sáng' : 'Nền tối';
    $('#view').innerHTML = tab === 'play' ? viewQuiz() : viewSolver();
    // Keyboard players get focus back on the control they used; after a mouse tap nothing stays lit.
    if (user && lastAct && kbd && lastAct !== 'confirmAnswer') {
      const el = [...document.querySelectorAll('#view [data-act], .tabs [data-act]')].find((x) => x.dataset.act === lastAct);
      if (el) el.focus({ preventScroll: true });
      else if (lastAct === 'nextQ' || lastAct === 'newRun') { const first = $('#view [data-act^="pickAnswer"]') || $('#newRunBtn'); if (first) first.focus({ preventScroll: true }); }
    }
    save();
  }

  // ---------- events ----------
  $('#restartQuiz').addEventListener('close', (event) => {
    if (event.target.returnValue === 'restart') act('newRun');
    else if (!$('#intro').hidden) $('#introNew').focus();
  });
  document.addEventListener('click', (e) => {
    if (e.target.id === 'intro') { hideIntro(); return; }
    if (e.target.id === 'book') { closeBook(); return; }
    const el = e.target.closest('[data-act]');
    if (el && !el.disabled) act(el.dataset.act);
  });
  addEventListener('pointerdown', () => { kbd = false; }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') kbd = true;
    if (e.key === 'Escape') { if ($('#restartQuiz').open) return; if (!$('#book').hidden) closeBook(); else hideIntro(); }
  });
  document.addEventListener('toggle', (e) => {
    const key = e.target.dataset && e.target.dataset.rule;
    if (!key) return;
    if (e.target.open) openRules.add(key); else openRules.delete(key);
  }, true);

  // A saved run is kept only if every question in it has its four networks.
  const validRun = (r) => !!r && Array.isArray(r.qs) && Array.isArray(r.picks) && r.i >= 0 && r.i <= TOTAL
    && r.qs.every((q) => q && typeof q.t1 === 'string' && typeof q.t2 === 'string' && Array.isArray(q.options) && q.options.length === 4);

  function start(hot) {
    const saved = (hot && hot.G) || load();
    if (saved) G = { ...G, ...saved };
    try { const t = localStorage.getItem(THEME_KEY); if (root && (t === 'light' || t === 'dark')) root.dataset.theme = t; } catch (e) { /* storage unavailable */ }
    if (!validRun(G.run)) newRun();
    else ensureQuestion();
    render(false);
    if (!G.introDone) showIntro();
  }
  window.claude?.hot?.snapshot?.(() => ({ G }));
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
