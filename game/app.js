{
  const P = window.PN;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Pastel wing colour and spot colour for each species label.
  const WING = {
    A: ['#F9A8D4', '#FFFFFF'], B: ['#7DD3FC', '#FFFFFF'], C: ['#FDE047', '#FFFFFF'], D: ['#86EFAC', '#FFFFFF'],
    E: ['#C4B5FD', '#FFFFFF'], F: ['#FDBA74', '#FFFFFF'], G: ['#5EEAD4', '#FFFFFF'],
  };

  // Tree pairs from the project (simulated example, test fixtures, benchmark trees) plus hand-made ones.
  // Every level has one hybridization arrow that passes all four conditions.
  const LEVELS = [
    { id: 'demo', t1: '((A,C),B);', t2: '(A,(B,C));', name: 'C đổi bạn', bench: 'demo-normal', src: 'data/simulated/one_reticulation_3taxa', hint: 'Ở cây thứ nhất, C đi cùng A. Ở cây thứ hai, C đi cùng B. Vậy ai là con lai, và gen thứ hai của nó đến từ dòng nào?' },
    { id: 'swap', t1: '(A,(B,C));', t2: '(B,(A,C));', name: 'A hay B?', src: 'tests/fixtures/tree_a.nwk và tree_b.nwk', hint: 'Ở cây thứ hai, A và C thành một nhóm loài. Con lai là ai, và nó nhận gen từ dòng nào?' },
    { id: 'flip', t1: '(A,(B,C));', t2: '((A,B),C);', name: 'Lật bộ ba', src: 'cặp cây của case general-regression trong benchmark', hint: 'Ở cây thứ hai, A và B thành một nhóm còn C đứng riêng. Ai cần đổi chỗ?' },
    { id: 'four', t1: '(((A,C),B),D);', t2: '((A,B),(C,D));', name: 'Bốn bướm', src: 'ví dụ dựng tay', hint: 'Bỏ bướm C đi thì hai cây giống hệt nhau. Vậy C là con lai; gen thứ hai của C đến từ đâu?' },
    { id: 'flock', t1: '(((A,(D,E)),B),C);', t2: '((A,B),(C,(D,E)));', name: 'Cả đàn bay', src: 'ví dụ dựng tay', hint: 'Con lai có thể là cả một nhóm loài: thử cành ngay dưới nhóm D, E.' },
  ];
  const levels = [...LEVELS];

  const SVG = (inner, cls = 'icon', fill) => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"${fill ? ' style="fill:currentColor;stroke:none"' : ''}>${inner}</svg>`;
  const IC = {
    ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    no: '<path d="M6 6l12 12M18 6L6 18"/>',
    play: '<path d="M8 5v14l11-7z"/>',
    pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>',
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
    ticket: '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2.4"/>',
  };
  const STAR = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" style="fill:${on ? 'var(--gold)' : 'var(--line)'}"/></svg>`;
  const GATES = [
    { key: 'structure', name: 'Vẽ đúng luật', tech: 'structure', q: 'Mạng có vẽ đúng luật không?', rule: 'Không có vòng lặp: đi theo các cành và mũi tên thì không bao giờ quay lại chỗ cũ. Chỉ đúng một điểm có hai bố mẹ, đó là con lai v. Mọi chỗ tách khác có đúng hai nhánh con, và ngọn nào cũng có bướm.' },
    { key: 'normal', name: 'Cấu trúc hợp lệ', tech: 'normal', q: 'Mạng có gọn, không thừa đường không?', rule: 'Hai luật. Một: chỗ tách nào cũng còn ít nhất một nhánh con không phải con lai (tree-child). Hai: không có cạnh tắt (shortcut), tức là nếu đã đi vòng được từ X xuống Y thì không được có thêm đường thẳng X → Y.' },
    { key: 'time', name: 'Đúng thời gian', tech: 'time consistency', q: 'Hai bố mẹ của con lai có sống cùng lúc không?', rule: 'Gán cho mỗi điểm một mốc thời gian t. Đi xuống một cành thường thì t phải tăng; còn con lai và hai bố mẹ của nó phải cùng một mốc, vì có sống cùng lúc thì mới lai được với nhau.' },
    { key: 'displayed', name: 'Tái tạo đúng hai cây', tech: 'displayed trees', q: 'Mạng có tái tạo được cả cây thứ nhất và cây thứ hai không?', rule: 'Mỗi lần chỉ giữ một bố mẹ của con lai: bỏ mũi tên được một cây, đi theo mũi tên được một cây. Đó là hai cây được tái tạo; chúng phải đúng là cây thứ nhất và cây thứ hai.' },
  ];
  const STAGE_LABEL = { structure: 'vẽ sai luật', normal: 'cấu trúc sai', time: 'sai thời gian', displayed: 'sai cây', ok: 'lời giải' };
  const GATE_NAME = Object.fromEntries(GATES.map((g) => [g.key, g.name]));
  const STATUS = { found_h1: 'Tìm thấy · chắc chắn', no_solution: 'Không có lời giải · chắc chắn', incomplete: 'Chưa kiểm tra hết' };

  // ---------- state ----------
  const KEY = 'butterflai.v1', OLD_KEY = 'vuonbuomlai.v3';
  let G = { lv: 0, stars: {}, tutDone: false };
  let tab = 'play';
  const fresh = () => ({ v: null, u: null, order: null, tickets: 0, hint: 0, msg: null, won: false, peek: false, scored: [], checked: {} });
  let play = fresh();
  const solver = { beam: 8, step: 0, timer: null, sel: null };
  const race = { step: 0, timer: null };
  let lastAct = null, gatesFresh = false, pendingWin = null, tut = null, celebrate = false;
  const openRules = new Set();
  const cache = new Map();

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ lv: Math.min(G.lv, LEVELS.length - 1), stars: G.stars, tutDone: G.tutDone })); } catch (e) { /* storage unavailable */ } };
  // Players of the old "Vườn Bướm Lai" keep their stars and level, and see the new tutorial once.
  const load = () => {
    try {
      const now = localStorage.getItem(KEY);
      if (now) return JSON.parse(now);
      const old = JSON.parse(localStorage.getItem(OLD_KEY) || 'null');
      return old ? { lv: old.lv, stars: old.stars, tutDone: false } : null;
    } catch (e) { return null; }
  };

  // Light or dark page: the player's choice overrides the system setting and is remembered.
  const THEME_KEY = 'butterflai.theme';
  const root = document.documentElement;
  const theme = () => (root && root.dataset.theme) || (typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  function setTheme(t) {
    if (!root) return;
    root.dataset.theme = t;
    try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* storage unavailable */ }
  }

  const level = () => levels[G.lv];

  // Every candidate of the level, with its filter result and its guided_search score.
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
    d.top = ranked.filter((c) => P.compareScores(c.score, ranked[0].score) === 0).length;
    cache.set(lv.id, d);
    return d;
  }
  const guided = (d, beam) => d.g[beam] || (d.g[beam] = P.guidedSearch(d.t1, d.t2, beam));
  const rankOf = (d, c) => 1 + d.list.filter((x) => P.compareScores(x.score, c.score) > 0).length;
  const tiesOf = (d, c) => d.list.filter((x) => x !== c && P.compareScores(x.score, c.score) === 0).length;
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
  function edgeOf(d, c) {
    if (c === P.STEM) return [P.STEM, d.tnet.root];
    return [P.adj(d.tnet).pa[c][0], c];
  }
  function findCand(d, v, u, order) {
    const e1 = edgeOf(d, u), e2 = edgeOf(d, v);
    return d.list.find((c) => c.e1[0] === e1[0] && c.e1[1] === e1[1] && c.e2[0] === e2[0] && c.e2[1] === e2[1] && (u !== v || c.order === (order || 'u_above_v')));
  }
  const current = (d) => (play.v && play.u ? findCand(d, play.v, play.u, play.order) : null);
  function nodeName(d, x) {
    if (x === 'u' || x === 'v') return 'điểm ' + x;
    if (x === d.tnet.root) return 'gốc cây';
    if (d.tnet.labels[x] !== undefined) return 'bướm ' + d.tnet.labels[x];
    return 'chỗ tách của nhóm ' + under(d.tnet, x).join(', ');
  }

  // ---------- drawing ----------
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
    if (!o.mini) {
      for (const [dx, dy] of [[-0.3, 4], [0.24, 8], [0.36, -2]]) {
        const fx = W / 2 + dx * W, fy = H - GROUND + 10 + dy;
        s += `<g class="flower" transform="translate(${fx.toFixed(0)},${fy})">${[0, 72, 144, 216, 288].map((a) => `<circle r="3.6" cx="${(5 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(5 * Math.sin(a * Math.PI / 180)).toFixed(1)}"/>`).join('')}<circle class="c" r="3"/></g>`;
      }
    }
    const edges = [P.STEM, ...tnet.nodes.filter((v) => v !== tnet.root)];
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
    // Once the hybrid is picked, each branch carries a faint preview arrow that CSS shows on hover.
    const ghostOn = o.interactive && pk.v && !pk.u;
    const ghost = (c) => {
      if (!ghostOn) return '';
      const pv = pt(bz(pk.v), 0.5), pu = pt(bz(c), c === pk.v ? 0.18 : 0.5);
      return `<g class="preview" aria-hidden="true"><path class="bridge" d="${arrow(pu, pv)}" marker-end="url(#arrB)"/>${dot(pu, 'u', 'du')}</g>`;
    };
    for (const c of edges) {
      const b = bz(c);
      const w = c === P.STEM ? 7 + 3 * Math.sqrt(n) : 4 + 2.6 * Math.sqrt(below[c].length);
      const name = c === P.STEM ? 'thân cây' : 'cành dưới ' + [...below[c]].sort().join(', ');
      const cls = ['br', pk.v === c ? 'pv' : '', pk.u === c ? 'pu' : '', o.hl && o.hl.has(c) ? 'hint' : ''].join(' ');
      const a = o.interactive ? ` data-act="edge:${esc(c)}" data-edge="${esc(c)}" tabindex="0" role="button" aria-label="${esc('Chọn ' + name)}"` : '';
      const d = path(b);
      s += `<g class="${cls}"${a}>${o.interactive ? `<title>${esc(name)}</title>` : ''}<path class="hit" d="${d}" stroke-width="${(w + 24).toFixed(0)}"/><path class="glow" d="${d}" stroke-width="${(w + 14).toFixed(0)}"/><path class="wood" d="${d}" stroke-width="${w.toFixed(1)}"/><path class="grain" d="${d}" stroke-width="${(w * 0.32).toFixed(1)}"/>${ghost(c)}</g>`;
    }
    for (const v of tnet.nodes) if (ch[v].length) s += `<circle class="knot" ${o.interactive ? `data-fork="${esc([...below[v]].sort().join(','))}" ` : ''}cx="${X(v)}" cy="${Y(v)}" r="${v === tnet.root ? 7 : 5.5}"/>`;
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
    // Butterflies are tappable too: a tap picks the branch right below the butterfly.
    // While a pick is expected, a dashed ring marks each butterfly as a target.
    // Small trees get a larger label and butterfly so the letters stay readable.
    const ring = o.interactive && !pk.u ? '<circle class="ring" r="35"/>' : '';
    const bs = o.mini ? 1.15 : 1;
    const tg = o.mini ? '<g class="tag big" transform="translate(0,-46)"><rect x="-20" y="-15" width="40" height="30" rx="15"/><text y="8">' : '<g class="tag" transform="translate(0,-42)"><rect x="-14" y="-13" width="28" height="24" rx="12"/><text y="5">';
    for (const v of tnet.nodes) {
      if (ch[v].length) continue;
      const lab = tnet.labels[v];
      const [w1, w2] = WING[lab] || ['#E9D5FF', '#FFFFFF'];
      const bf = `<g class="bf" transform="translate(${X(v)},${TOP - 24})">${ring}<g class="flap"><use href="#bfly" x="${-30 * bs}" y="${(-27 * bs).toFixed(1)}" width="${60 * bs}" height="${(54 * bs).toFixed(1)}" style="--w1:${w1};--w2:${w2}"/></g>${tg}${esc(lab)}</text></g></g>`;
      s += o.interactive ? `<g class="bfw" data-act="edge:${esc(v)}" data-bf="${esc(lab)}"><title>${esc('Bướm ' + lab)}</title>${bf}${ghost(v)}</g>` : bf;
    }
    const maxw = o.size ? Math.round(W * o.size) : o.mini ? Math.round(W * 0.6) : Math.round(W * 1.75);
    return `<svg class="garden ${o.party ? 'party' : ''}" viewBox="0 0 ${W} ${H}" style="max-width:${maxw}px" role="${o.interactive ? 'group' : 'img'}" aria-label="${esc(o.aria || 'Cây')}">${s}</svg>`;
  }
  const miniTree = (t, aria) => garden(P.treeToNet(t, 'k'), { mini: true, aria });
  // A copy of a tree whose children follow the board's leaf order, so a species keeps its column in every small tree.
  function likeBoard(t, d) {
    const rank = new Map(P.leafNames(d.t1).map((x, i) => [x, i]));
    const lo = (x) => Math.min(...P.leafNames(x).map((y) => rank.get(y)));
    const sort = (x) => (x.name !== undefined ? x : { kids: x.kids.map(sort).sort((a, b) => lo(a) - lo(b)) });
    return sort(t);
  }
  const narrow = () => typeof matchMedia === 'function' && matchMedia('(max-width: 920px)').matches;
  const fmtCl = (x) => '{' + x.split(',').join(', ') + '}';
  const chips = (set, ref) => (set.size ? [...set].sort().map((x) => `<span class="chip ${ref.has(x) ? 'in' : ''}">${esc(fmtCl(x))}</span>`).join('') : '<span class="chip none">không có nhóm nào</span>');
  // Clusters of one input tree: yellow when the other tree lacks them, green when both trees have them.
  const diffChips = (set, other) => (set.size ? [...set].sort().map((x) => `<span class="chip ${other.has(x) ? 'same' : 'diff'}">${esc(fmtCl(x))}</span>`).join('') : '<span class="chip none">không có nhóm nào</span>');
  const listChips = (xs, cls) => xs.map((x) => `<span class="chip ${cls}">${esc(fmtCl(x))}</span>`).join(' ');
  // A project term shown next to a game word; a tap opens the handbook at its entry.
  const TERM = { structure: 'structure', normal: 'normal', 'time consistency': 'time', 'displayed trees': 'displayed', Jaccard: 'jaccard', 'beam width': 'beam', 'structure-guided search': 'guided', 'exhaustive search': 'exhaustive' };
  const tech = (label) => (TERM[label] ? `<button class="tech" data-act="term:${TERM[label]}" title="Xem trong Sổ tay">${esc(label)}</button>` : `<span class="tech">${esc(label)}</span>`);
  const canHover = typeof matchMedia === 'function' && matchMedia('(hover: hover)').matches;

  // ---------- texts ----------
  function sayText(d, c) {
    // A group of butterflies is picked by its shared branch, so Bi names both ways to pick.
    if (!play.v) return 'Bấm vào bướm bạn đoán là con lai; nếu con lai là cả một nhóm bướm, bấm vào cành chung ngay dưới nhóm đó. Gợi ý: xem nhóm tô vàng ở Đề bài.';
    if (!play.u) return `Con lai là ${hybName(d, play.v)}. Giờ chọn dòng đã cho ${hybName(d, play.v)} thêm gen: bấm vào một bướm, hoặc vào cành chung của một nhóm bướm.${canHover ? ' Rê chuột lên cành để xem trước mũi tên.' : ''}`;
    if (play.won && play.checked[c.k] && c.res.stage === 'ok') return 'Tuyệt vời! Phương án này qua đủ 4 điều kiện.';
    const lead = play.checked[c.k] ? '' : `Mũi tên lai: ${donorName(d, play.u)} → ${hybName(d, play.v)}. `;
    return lead + advice(d, c);
  }

  // What Bi suggests next: before a check it reads the free score, after a failed check it reads the failed condition.
  function advice(d, c) {
    if (!play.checked[c.k]) {
      if (c.score[0] < 0) return 'Mạng này vẽ sai luật nên kiểm tra chắc chắn trượt. Thử cành khác cho đỡ tốn vé.';
      if (c.score[0] < 2) return 'Theo mũi tên chưa ra cây thứ hai (✗ ở ô ③), nên kiểm tra chắc chắn trượt. Thử cành khác trước khi tốn vé.';
      return 'Tái tạo đúng cả hai cây ✓✓. Hứa hẹn đấy: bấm Kiểm tra để xét 4 điều kiện.';
    }
    // After a failed check: a short reason, then what to try.
    const r = c.res, nm = (x) => nodeName(d, x);
    const same = c.e1[0] === c.e2[0] && c.e1[1] === c.e2[1];
    if (r.stage === 'ok') return 'Phương án này qua đủ 4 điều kiện.';
    if (r.stage === 'structure') {
      if (same) return 'Con lai và dòng cho gen nằm trên cùng một cành. Thử dòng cho gen ở cành khác.';
      if (r.probs.some((p) => p.code === 'cycle' || p.code === 'root')) return 'Dòng cho gen nằm dưới con lai nên mũi tên tạo vòng lặp. Thử dòng cho gen ở nhánh khác.';
      return 'Mạng vẽ sai luật. Thử một cặp cành khác.';
    }
    if (r.stage === 'normal') {
      if (r.shortcuts.length) {
        const [a, b] = r.shortcuts[0];
        if (b === 'v' && a !== 'u') return `Có cạnh tắt: ${nm(a)} đã dẫn xuống dòng cho gen. Thử dòng cho gen ở nhánh khác, hoặc đổi con lai.`;
        if (a === 'u' && b === 'v') return 'Có cạnh tắt: dòng cho gen nằm ngay trên đường từ gốc xuống con lai. Thử dòng cho gen ở nhánh bên cạnh.';
        return `Có cạnh tắt ${nm(a)} → ${nm(b)}. Thử một cặp cành khác.`;
      }
      return `${nm(r.treeChild[0])} chỉ còn con lai làm con. Thử đổi dòng cho gen hoặc con lai.`;
    }
    if (r.stage === 'time') return 'Hai bố mẹ của con lai không thể sống cùng lúc. Thử dòng cho gen khác.';
    return 'Mạng hợp lệ nhưng theo mũi tên chưa ra cây thứ hai. So hình “Theo mũi tên” ở ô ③ với cây thứ hai, rồi thử con lai khác.';
  }

  function hintText(lv, d) {
    if (play.hint === 1 || !d.sol) return lv.hint;
    if (play.hint === 2) {
      const lead = d.top === 1 ? 'Chỉ 1 phương án đạt điểm cao nhất' : `Có ${d.top} phương án cùng đạt điểm cao nhất`;
      return `${lead} (tái tạo đúng ${d.ranked[0].score[0]}/2 cây). Con lai của phương án đúng là ${hybName(d, edgeId(d.sol.e2))}; cành đó đang nhấp nháy.`;
    }
    return `Phương án đúng: ${donorName(d, edgeId(d.sol.e1))} → ${hybName(d, edgeId(d.sol.e2))}. Cả hai cành đang nhấp nháy.`;
  }

  // Why the candidate passes or fails each condition, in the order exhaustive_search and guided_search apply them.
  function gateNotes(d, c) {
    const r = c.res, { ch, pa } = P.adj(c.net);
    const nm = (x) => nodeName(d, x);
    const same = c.e1[0] === c.e2[0] && c.e1[1] === c.e2[1];
    const out = ['', '', '', ''];
    if (r.stage === 'structure') {
      if (same && c.order === 'u_above_v') out[0] = 'u và v nằm trên cùng một cành, nên mũi tên u → v trùng với đoạn cành nối hai điểm đó. u chỉ còn một nhánh con, không phải chỗ tách thật.';
      else if (same) out[0] = 'v nằm trên u ở cùng một cành, nên mũi tên u → v quay ngược lên: đi theo v → u → v sẽ chạy vòng mãi.';
      else if (r.probs.some((p) => p.code === 'cycle' || p.code === 'root')) out[0] = 'Dòng cho gen (u) lại nằm bên dưới con lai (v): từ v đi xuống tới u rồi theo mũi tên quay lên v, thành vòng lặp. Con lai không thể nhận gen từ chính con cháu của mình.';
      else out[0] = r.probs[0].msg;
      return out;
    }
    out[0] = `Không có vòng lặp. Chỉ v có hai bố mẹ (${pa.v.map(nm).join(' và ')}); mọi chỗ tách khác có đúng hai nhánh con.`;
    if (r.stage === 'normal') {
      if (r.shortcuts.length) {
        const [a, b] = r.shortcuts[0];
        const p = pa.v.find((x) => x !== 'u');
        if (b === 'v' && a !== 'u') out[1] = `Có cạnh tắt. Từ ${nm(a)} đi thẳng xuống v được, mà đi vòng qua u rồi theo mũi tên cũng tới v, nên đường thẳng ${nm(a)} → v là thừa. Nói cách khác, bố mẹ cũ của con lai lại là tổ tiên của dòng cho gen.`;
        else if (a === 'u' && b === 'v') out[1] = `Có cạnh tắt. Từ u đã đi xuống được ${nm(p)} rồi tới v, nên chính mũi tên u → v là đường tắt thừa: dòng cho gen lại là tổ tiên của bố mẹ cũ của con lai.`;
        else out[1] = `Có cạnh tắt: từ ${nm(a)} đã có đường khác đi tới ${nm(b)}, nên đường ${nm(a)} → ${nm(b)} là thừa.`;
      } else out[1] = `${nm(r.treeChild[0])} chỉ còn con là v (con lai), không còn nhánh con thường nào. Luật yêu cầu chỗ tách nào cũng còn ít nhất một nhánh con thường.`;
      return out;
    }
    out[1] = `Mọi chỗ tách còn ít nhất một nhánh con thường (u còn nhánh tới ${nm(ch.u.find((x) => x !== 'v'))}). Không có cạnh tắt.`;
    if (r.stage === 'time') {
      out[2] = 'Không gán được mốc thời gian: hai bố mẹ của v phải cùng mốc, nhưng một bên lại là tổ tiên của bên kia.';
      return out;
    }
    out[2] = r.time ? `Gán được: v và hai bố mẹ của nó (${pa.v.map(nm).join(', ')}) cùng ở mốc t = ${r.time.time.v}; đi xuống mọi cành thường thì t đều tăng.` : 'Lớp mạng tổng quát không xét điều kiện này.';
    const over = r.displayed.find((x) => x.keep.some(([a, b]) => a === 'u' && b === 'v'));
    const old = r.displayed.find((x) => x !== over);
    // A tree is named when it is one of the two input trees, otherwise described by its groups of species.
    const groups = (t) => { const g = t ? [...P.nontrivialClusters(t)].sort().map(fmtCl) : []; return g.length ? 'nhóm ' + g.join(', ') : 'không nhóm loài nào'; };
    const said = (x) => (x.canon === d.c1 ? 'đúng cây thứ nhất' : x.canon === d.c2 ? 'đúng cây thứ hai' : `một cây có ${groups(x.tree)}`);
    const has1 = r.displayed.some((x) => x.canon === d.c1), has2 = r.displayed.some((x) => x.canon === d.c2);
    const miss = [!has1 && 'cây thứ nhất', !has2 && 'cây thứ hai'].filter(Boolean).join(' và ');
    out[3] = `Bỏ mũi tên ra ${said(old)}; theo mũi tên ra ${said(over)}. ` + (miss ? `Thiếu ${miss}${has2 ? '' : ` (cây có ${groups(d.t2)})`}.` : 'Tái tạo đủ cả hai cây!');
    return out;
  }

  function failMsg(c) {
    const i = GATES.findIndex((g) => g.key === c.res.stage);
    const lead = `Trượt ở điều kiện ${i + 1}: ${GATE_NAME[c.res.stage]}.`;
    if (c.score[0] === 2) return `${lead} Tái tạo đúng cả hai cây mà vẫn trượt: điểm chỉ là dự đoán, 4 điều kiện mới là phán quyết.`;
    return lead;
  }

  // ---------- play view ----------
  // Step of the current round: 1 pick the hybrid, 2 pick the donor, 3 read the score, 4 read the check.
  const stageOf = (c) => (!play.v ? 1 : !play.u ? 2 : !play.checked[c.k] ? 3 : 4);
  const cardState = (n, stage) => (stage === n ? 'now' : stage < n ? 'later' : 'done');
  const badge = (n, stage) => `<i class="no">${cardState(n, stage) === 'done' ? SVG(IC.ok) : n}</i>`;

  function taskCard(lv, d) {
    const fig = (name, t, cl, other) => `<figure><figcaption>${name}</figcaption>${miniTree(likeBoard(t, d), name + ': ' + P.canon(t))}<div class="chips">${diffChips(cl, other)}</div></figure>`;
    const shared = [...d.cl1].some((x) => d.cl2.has(x));
    const diff = d.only1.length
      ? `Chỗ tô vàng là chỗ hai cây khác nhau: cây thứ nhất có ${listChips(d.only1, 'diff')}, cây thứ hai có ${listChips(d.only2, 'diff')}. Loài đổi nhóm giữa hai cây có thể là con lai.${shared ? ' Nhóm tô xanh có ở cả hai cây.' : ''}`
      : 'Hai cây có cùng các nhóm loài, nên không có chỗ tô vàng.';
    // On a phone the comparison folds away so the board comes sooner; the tutorial opens it when it points there.
    const open = !narrow() || tut || openRules.has('diff');
    return `<section class="card task" id="taskCard" aria-label="Đề bài"><h2>Đề bài: tái tạo cả hai cây</h2>
      <p class="sub">Hai cây gia phả của cùng các loài, dựng từ hai đoạn gen khác nhau. Mạng bạn vẽ phải tái tạo được cả hai.</p>
      <div class="paths">${fig('Cây thứ nhất', d.t1, d.cl1, d.cl2)}${fig('Cây thứ hai', d.t2, d.cl2, d.cl1)}</div>
      <details class="diffd" data-rule="diff" ${open ? 'open' : ''}><summary>Hai cây khác nhau ở đâu?</summary><p class="diffline" id="taskChips">${diff} <button class="qlink" data-act="term:read">Chưa quen đọc cây?</button></p></details>
      <details class="more nwk"><summary>Xem dạng Newick</summary><p>Cây thứ nhất: <code>${esc(lv.t1)}</code><br>Cây thứ hai: <code>${esc(lv.t2)}</code></p></details></section>`;
  }

  function scoreCard(d, c, stage) {
    const head = `<h2>${badge(3, stage)}Máy chấm điểm</h2><p class="sub">Máy chấm ngay khi bạn vẽ xong, miễn phí.</p>`;
    const how = `<details class="more"><summary>Máy chấm thế nào?</summary><p>Phương án tái tạo đúng nhiều cây hơn (①) thì đứng trên. Bằng nhau thì so tổng ② + ③. Điểm giống nhau ${tech('Jaccard')} đo hai cây có chung bao nhiêu nhóm loài: chung hết là 100%, không chung nhóm nào là 0%. Nhóm loài tô xanh dưới mỗi hình là nhóm cũng có trong cây thứ hai.</p></details>`;
    const cls = `card ${cardState(3, stage)}`;
    if (!c) return `<section class="${cls}" id="scoreCard">${head}<div class="paths" id="recon"><figure class="ph"><figcaption>Bỏ mũi tên</figcaption><span>?</span></figure><figure class="ph"><figcaption>Theo mũi tên</figcaption><span>?</span></figure></div><p class="empty">Vẽ mũi tên lai để xem hai cây mà mạng của bạn tạo ra.</p></section>`;
    const N = d.list.length, r = rankOf(d, c), ties = tiesOf(d, c);
    const rank = `<p class="rank" id="rankLine">Xếp hạng <b>${r}</b> trong ${N} phương án${ties ? ` · cùng điểm với ${ties} phương án khác` : ''}</p>`;
    if (c.score[0] < 0) return `<section class="${cls}" id="scoreCard">${head}<p class="msg bad" id="recon">Phương án này làm mạng vẽ sai luật (vòng lặp, hoặc có chỗ tách thiếu nhánh), nên không tái tạo được cây nào: điểm −1, xếp cuối bảng.</p>${rank}</section>`;
    const over = c.res.displayed.find((x) => x.keep.some(([a, b]) => a === 'u' && b === 'v'));
    const old = c.res.displayed.find((x) => x !== over);
    // Each picture sits under the input tree it should match: "Bỏ mũi tên" under the first, "Theo mũi tên" under the second.
    const mark = (t, want, wantName) => (t.canon === want ? `<span class="badge ok">${SVG(IC.ok)} khớp ${wantName}</span>` : `<span class="badge bad">${SVG(IC.no)} ${t.canon === d.c1 ? 'vẫn là cây thứ nhất' : 'khác ' + wantName}</span>`);
    const fig = (cap, t, want, wantName) => `<figure class="${t.canon === want ? 'hit' : 'miss'}"><figcaption>${cap}</figcaption>${mark(t, want, wantName)}${miniTree(likeBoard(t.tree, d), cap + ': ' + t.canon)}<div class="chips">${chips(P.nontrivialClusters(t.tree), d.cl2)}</div></figure>`;
    const hit = (name, on) => `<span class="hitc ${on ? 'on' : ''}">${SVG(on ? IC.ok : IC.no)}${name}</span>`;
    const shown = new Set(c.res.displayed.map((x) => x.canon));
    return `<section class="${cls}" id="scoreCard">${head}
      <div class="paths" id="recon">${fig('Bỏ mũi tên', old, d.c1, 'cây thứ nhất')}${fig('Theo mũi tên', over, d.c2, 'cây thứ hai')}</div>
      <div class="score" id="scoreLines">
        <div class="sl"><span>① Tái tạo đúng</span><span class="hits">${hit('Cây thứ nhất', shown.has(d.c1))}${hit('Cây thứ hai', shown.has(d.c2))}</span><b>${c.score[0]}/2</b></div>
        <div class="sl"><span>② Giống cây thứ nhất</span><span class="meter"><span style="width:${pct(c.score[2])}%"></span></span><b>${pct(c.score[2])}%</b></div>
        <div class="sl"><span>③ Giống cây thứ hai</span><span class="meter"><span style="width:${pct(c.score[3])}%"></span></span><b>${pct(c.score[3])}%</b></div>
      </div>${how}<details class="more nwk"><summary>Xem dạng Newick</summary><p>Bỏ mũi tên: <code>${esc(old.canon)};</code><br>Theo mũi tên: <code>${esc(over.canon)};</code></p></details>
      ${rank}</section>`;
  }

  function gatesCard(d, c, stage) {
    const done = c && play.checked[c.k];
    const msg = play.msg ? `<p class="msg ${play.msg.kind}" role="status">${esc(play.msg.text)}</p>` : '';
    const head = `<h2>${badge(4, stage)}Bốn điều kiện</h2>`;
    if (!done) {
      const names = GATES.map((g, i) => `<li class="gate"><span class="gn">${i + 1}</span><div class="gh"><b>${g.name}</b>${tech(g.tech)}</div></li>`).join('');
      return `<section class="card ${cardState(4, stage)}" id="gatesCard" aria-label="Bốn điều kiện">${head}<p class="sub">Bấm Kiểm tra để máy xét 4 điều kiện này, từ trên xuống.</p>${msg}<ol class="gates compact" id="gates">${names}</ol></section>`;
    }
    const failAt = c.res.stage === 'ok' ? 4 : GATES.findIndex((g) => g.key === c.res.stage);
    const notes = gateNotes(d, c);
    const items = GATES.map((g, i) => {
      const st = i < failAt ? 'pass' : i === failAt ? 'fail' : 'skip';
      const res = st === 'skip' ? 'Không xét: máy đã dừng ở điều kiện trượt phía trên.' : notes[i];
      const body = st === 'skip' ? `<p class="gr">${esc(res)}</p>` : `<p class="gq">${g.q}</p><p class="gr">${esc(res)}</p><details data-rule="${g.key}" ${openRules.has(g.key) ? 'open' : ''}><summary>Cách chấm</summary><p>${g.rule}</p></details>`;
      return `<li class="gate ${st}" style="--i:${i}"><span class="gn">${st === 'pass' ? SVG(IC.ok) : st === 'fail' ? SVG(IC.no) : i + 1}</span>
        <div><div class="gh"><b>${g.name}</b>${tech(g.tech)}</div>${body}</div></li>`;
    }).join('');
    return `<section class="card ${play.won && c.res.stage === 'ok' ? 'done' : 'now'}" id="gatesCard" aria-label="Bốn điều kiện">${head}<p class="sub">Máy xét lần lượt từ điều kiện 1; trượt điều kiện nào thì dừng ở đó.</p>
      ${msg}<ol class="gates ${gatesFresh ? 'fresh' : ''}" id="gates">${items}</ol></section>`;
  }

  function myBoard(d, c) {
    const head = '<h2>Phương án bạn đã thử</h2>';
    if (!play.scored.length) return `<section class="card" id="myBoard">${head}<p class="sub">Chưa có phương án nào. Mỗi mũi tên bạn vẽ được ghi ở đây, xếp theo điểm như máy dẫn đường xếp hàng.</p></section>`;
    const rows = play.scored.map((k) => d.list[k - 1]).sort((a, b) => P.cmpScore(b, a)).slice(0, 8).map((x) => {
      const st = play.checked[x.k] ? (x.res.stage === 'ok' ? '<span class="pill ok">qua đủ 4 điều kiện</span>' : `<span class="pill bad">trượt: ${GATE_NAME[x.res.stage].toLowerCase()}</span>`) : '<span class="pill">chưa kiểm tra</span>';
      const sc = x.score[0] < 0 ? 'điểm −1' : `đúng ${x.score[0]}/2 cây · giống cây thứ hai ${pct(x.score[3])}%`;
      return `<button class="mrow ${c && c.k === x.k ? 'on' : ''}" data-act="mine:${x.k}" aria-label="Phương án ${esc(bridgeShort(d, x))}, ${sc}"><b>${esc(bridgeShort(d, x))}</b><span class="ms">${sc}</span>${st}</button>`;
    }).join('');
    return `<section class="card" id="myBoard">${head}<p class="sub">Xếp theo điểm, cao ở trên; mỗi dòng ghi dòng cho gen → con lai. Bấm một dòng để vẽ lại phương án đó.</p><div class="mlist">${rows}</div></section>`;
  }

  const RULES = `<section class="card rules" id="rules"><h2>Luật chơi</h2><ol>
    <li><b>Mục tiêu:</b> vẽ một mũi tên lai để mạng tái tạo được cả hai cây trong Đề bài.</li>
    <li><b>Xem điểm miễn phí:</b> mỗi mũi tên bạn vẽ được chấm điểm và xếp hạng ngay ở ô ③.</li>
    <li><b>Kiểm tra tốn 1 vé:</b> phải qua đủ 4 điều kiện ở ô ④ mới thắng. Càng ít vé, càng nhiều sao.</li>
  </ol><details class="more"><summary>Cách tính sao</summary><p>Thắng với 1 vé được 3 sao, 2–3 vé được 2 sao, nhiều hơn được 1 sao. Từ gợi ý thứ hai trở đi tối đa 2 sao; lấy phương án từ Máy dẫn đường chỉ được 1 sao.</p></details></section>`;

  function viewPlay() {
    const lv = level(), d = data(lv);
    const c = current(d);
    const hl = new Set();
    if (d.sol && play.hint >= 2) hl.add(edgeId(d.sol.e2));
    if (d.sol && play.hint >= 3) hl.add(edgeId(d.sol.e1));
    const stage = stageOf(c);
    // The four steps drawn as a butterfly's flight over four flowers, on the board where the player acts.
    // Stops before `reached` are done; a won round has all four done.
    const reached = play.won && stage === 4 && c.res.stage === 'ok' ? 5 : stage;
    const seg = ['M0 15C25 0 75 0 100 15', 'M100 15C125 30 175 30 200 15', 'M200 15C225 0 275 0 300 15'];
    const stops = ['Chọn con lai', 'Chọn dòng cho gen', 'Xem điểm', 'Kiểm tra'].map((t, i) => {
      const st = i + 1 < reached ? 'done' : i + 1 === reached ? 'now' : '';
      return `<li class="stop ${st}"${st === 'now' ? ' aria-current="step"' : ''}><svg class="fl" aria-hidden="true"><use href="#flower"/></svg><span>${st === 'done' ? '<span class="sr">Xong: </span>' : ''}${t}</span></li>`;
    }).join('');
    const trail = `<div class="trail"><svg class="path" viewBox="0 0 300 30" preserveAspectRatio="none" aria-hidden="true">${seg.map((p, i) => `<path class="${i + 2 <= reached ? 'on' : ''}" d="${p}"/>`).join('')}</svg><ol aria-label="Các bước">${stops}</ol></div>`;
    const hint = play.hint ? `<p class="hintbox">${SVG(IC.bulb)}<span>${esc(hintText(lv, d))}</span></p>` : '';
    const boardState = stage <= 2 ? 'now' : '';
    // The check button sits on the board, which stays in view, so drawing and checking need no scrolling.
    const done = c && play.checked[c.k];
    const checkBtn = `<div class="wait"><button class="main" data-act="check" ${!c || done ? 'disabled' : ''}>${SVG(IC.ticket)} ${done ? 'Đã kiểm tra' : 'Kiểm tra · 1 vé'}</button>${c ? '' : '<small>Vẽ xong mũi tên rồi mới kiểm tra</small>'}</div>`;
    return `<div class="cols">
        <div class="col left">
          <section class="card board ${boardState}" id="boardCard" aria-label="Bàn vẽ: cây thứ nhất">
            <div class="bh"><h2>Màn ${G.lv + 1} · ${esc(lv.name)}</h2><span class="tagline">${SVG(IC.ticket)} Đã dùng ${play.tickets} vé</span></div>
            ${trail}
            <div class="say"><svg class="mini-bi" viewBox="-28 -26 56 50" aria-hidden="true"><use href="#bfly" x="-28" y="-26" width="56" height="50" style="--w1:#F9A8D4;--w2:#FFFFFF"/></svg><p id="say" aria-live="polite">${esc(sayText(d, c))}</p></div>
            ${hint}
            ${garden(d.tnet, { interactive: true, pick: play, hl, party: play.won, aria: 'Cây thứ nhất. Bấm vào bướm hoặc cành để vẽ mũi tên lai.' })}
            <p class="legend"><span><i class="lg v">v</i>con lai</span><span><i class="lg u">u</i>dòng cho gen</span><span><i class="lg ar"></i>mũi tên lai: dòng cho gen → con lai</span></p>
            <div class="row"><button data-act="clear" ${play.v ? '' : 'disabled'}>Xóa mũi tên</button><button data-act="hint">${SVG(IC.bulb)} Gợi ý${play.hint ? ` (${play.hint}/3)` : ''}</button>${checkBtn}</div>
          </section>
        </div>
        <div class="col right">
          ${taskCard(lv, d)}
          ${scoreCard(d, c, stage)}
          ${gatesCard(d, c, stage)}
        </div>
      </div>
      <div class="lower">${myBoard(d, c)}${RULES}</div>`;
  }

  // ---------- solver view: guided search, with exhaustive search as the baseline ----------
  function statusText(run, d, k) {
    const s = run.stats, N = s.generated;
    if (run.status === 'found_h1') return ['Tìm thấy lời giải, chắc chắn', `Máy kiểm tra cả ${N} phương án, không bỏ qua phương án nào, nên kết quả chắc chắn. Gộp các lời giải giống nhau lại thì còn ${s.unique}.`];
    if (run.status === 'no_solution') return ['Không có lời giải', `Máy kiểm tra cả ${N} phương án mà không phương án nào qua đủ 4 điều kiện: chắc chắn không vẽ được mũi tên lai nào cho màn này.`];
    if (s.unique) return ['Có lời giải, nhưng chưa kiểm tra hết', `Máy gặp lời giải ở lần kiểm tra thứ ${firstHit(run.kept)}. Nhưng ${s.pruned} phương án điểm thấp bị bỏ qua, nên có thể còn lời giải khác máy chưa thấy.`];
    if (d.sol) return ['Bỏ sót lời giải', `Lời giải thật đứng hạng ${d.solPos}, nằm dưới vạch giữ lại k = ${k}, nên máy không kiểm tra tới. Tăng k lên ít nhất ${d.solPos} để máy gặp nó.`];
    return ['Chưa kiểm tra hết', `Không thấy lời giải trong ${run.kept.length} phương án được giữ. Còn ${s.pruned} phương án bị bỏ qua chưa xét, nên chưa thể nói là không có.`];
  }

  const verdict = (c, unique = c.unique) => (c.res.stage === 'ok' ? (unique === false ? 'qua đủ 4 điều kiện nhưng trùng một lời giải đã có' : 'qua đủ 4 điều kiện: lời giải!') : `trượt điều kiện “${GATE_NAME[c.res.stage]}”`);
  const scoreWords = (c) => (c.score[0] < 0 ? 'vẽ sai luật, điểm −1' : `đúng ${c.score[0]}/2 cây`);

  // Bi tells what the machine is doing at this step of the replay.
  function narrate(d, run, k, step) {
    const N = d.list.length, kept = run.kept.length, nCheck = Math.max(0, step - 1);
    if (step < 1) return `Máy sẽ chấm điểm cả ${N} phương án trước, rồi chỉ kiểm tra ${Math.min(k, N)} phương án điểm cao nhất (k = ${k}). Bấm Chạy để xem tự động, hoặc Từng bước để đi chậm.`;
    if (nCheck === 0) return `Chấm điểm xong, ${N} phương án đã xếp hạng. ` + (kept < N ? `Chỉ ${kept} phương án trên vạch được giữ lại để kiểm tra; ${N - kept} phương án bên dưới bị loại bỏ, máy không bao giờ xét tới.` : `k = ${k} ≥ ${N} nên giữ lại cả ${N} phương án.`);
    const c = run.kept[nCheck - 1];
    const left = kept - nCheck;
    const v = verdict(c);
    return `Kiểm tra hạng ${nCheck} (${bridgeShort(d, c)}, ${scoreWords(c)}): ${v}${v.endsWith('!') ? '' : '.'} ` + (left ? `Còn ${left} phương án chờ kiểm tra.` : `Đã kiểm tra hết ${kept} phương án được giữ; kết luận ở ô Kết quả.`);
  }

  function inspectCard(d, run, scored, nCheck) {
    const kept = run.kept.length;
    // The level's own list has every check result; the run's copy has the rank and the duplicate flag.
    const sel = solver.sel || (nCheck ? run.kept[nCheck - 1].k : scored ? run.order[0].k : null);
    const c = sel ? d.list[sel - 1] : null;
    const head = '<h2>Đang xét</h2>';
    if (!c) return `<section class="card inspect" id="inspect">${head}<p class="empty">Bấm Chạy hoặc Từng bước. Phương án máy đang kiểm tra sẽ hiện ở đây; bấm một ô trong bảng để xem ô đó.</p></section>`;
    const rc = run.order.find((x) => x.k === c.k);
    const pos = run.order.indexOf(rc);
    const isKept = scored && pos < kept, isDone = isKept && pos < nCheck;
    const failAt = c.res.stage === 'ok' ? 4 : GATES.findIndex((g) => g.key === c.res.stage);
    const gc = GATES.map((g, i) => {
      const st = i < failAt ? 'pass' : i === failAt ? 'fail' : 'skip';
      return `<span class="gc ${st}">${st === 'pass' ? SVG(IC.ok) : st === 'fail' ? SVG(IC.no) : '–&nbsp;'}${g.name}</span>`;
    }).join('');
    const where = !scored ? `Phương án #${c.k} theo thứ tự liệt kê; máy chưa chấm điểm.` : isDone ? `Hạng ${pos + 1}: máy đã kiểm tra, ${verdict(c, rc.unique).replace(/!$/, '')}.` : isKept ? `Hạng ${pos + 1}: được giữ lại, đang chờ kiểm tra.` : `Hạng ${pos + 1}: nằm dưới vạch k = ${solver.beam} nên bị loại bỏ, máy không kiểm tra.${c.res.stage === 'ok' ? ' Đây lại là lời giải thật: máy bỏ sót nó!' : ''}`;
    const reveal = isDone ? `<div class="gcs">${gc}</div>` : `<details class="more"><summary>${scored && !isKept ? 'Nếu kiểm tra thì sao?' : 'Xem trước kết quả kiểm tra'}</summary><div class="gcs">${gc}</div></details>`;
    const pick = { v: edgeId(c.e2), u: edgeId(c.e1), order: c.order };
    return `<section class="card inspect" id="inspect">${head}
      <p class="ins-t"><b>${esc(bridgeShort(d, c))}</b> · ${esc(donorName(d, pick.u))} → ${esc(hybName(d, pick.v))}</p>
      ${garden(d.tnet, { mini: true, size: 0.95, pick, aria: 'Phương án ' + bridgeShort(d, c) })}
      <p class="ins-s">${c.score[0] < 0 ? 'Điểm −1: vẽ sai luật.' : `Đúng ${c.score[0]}/2 cây · giống cây thứ nhất ${pct(c.score[2])}% · giống cây thứ hai ${pct(c.score[3])}%`}</p>
      <p class="ins-w">${where}</p>${reveal}
      <div class="row"><button data-act="cand:${c.k}">Vẽ lên bàn chơi${play.won ? '' : ' (màn còn tối đa 1 sao)'}</button></div></section>`;
  }

  function viewSolver() {
    const lv = level(), d = data(lv), N = d.list.length, k = solver.beam;
    const title = `<h2>Máy dẫn đường giải màn ${G.lv + 1}: ${esc(lv.name)}</h2>`;
    if (d.same) return `<section class="card">${title}<p class="msg ok">Hai cây giống hệt nhau nên máy dừng ngay: không cần mũi tên lai nào.</p></section>`;
    const run = guided(d, k), kept = run.kept.length;
    const step = Math.min(solver.step, 1 + kept), scored = step >= 1, nCheck = Math.max(0, step - 1);
    const finished = step >= 1 + kept;
    const phase = !scored ? 1 : finished ? 4 : 3;
    const pipe = [['Liệt kê phương án', `${N} cách vẽ mũi tên lai trên cây thứ nhất`], ['Chấm điểm', 'tái tạo đúng, rồi điểm giống nhau'], ['Giữ lại k phương án', k >= N ? `giữ cả ${N} phương án` : `giữ ${kept}, loại bỏ ${N - kept}`], ['Kiểm tra 4 điều kiện', `chỉ ${kept} phương án được giữ`]]
      .map(([a, b], i) => `<li class="${i < phase ? 'done' : i === phase ? 'now' : ''}"><b>${i + 1}. ${a}</b><small>${b}</small></li>`).join('');
    const head = `<section class="card">${title}
      <p class="sub">Xem máy tự giải màn này. Cũng như bạn, máy chấm điểm miễn phí cả ${N} phương án và xếp hạng chúng. Rồi máy chỉ kiểm tra k phương án đứng đầu bảng, để đỡ tốn công. Bạn chọn k ở dưới. <button class="qlink" data-act="term:guided">Cách này tên là gì?</button></p>
      <ol class="pipe">${pipe}</ol>
      <div class="ctl"><div class="grp" role="group" aria-label="Số phương án được giữ lại"><span class="lbl">Giữ lại k phương án ${tech('beam width')}</span><div class="stepper"><button data-act="beamDec" aria-label="Giảm k">−</button><b aria-live="polite">${k}</b><button data-act="beamInc" aria-label="Tăng k">+</button></div>
        <div class="seg" role="group" aria-label="Giá trị k có sẵn">${[1, 3, 8, 128].map((b) => `<button data-act="beam:${b}" aria-pressed="${k === b}">${b}</button>`).join('')}</div></div>
        <div class="grp" role="group" aria-label="Chạy máy"><button class="main" data-act="run">${solver.timer ? SVG(IC.pause, 'icon', true) + ' Tạm dừng' : SVG(IC.play, 'icon', true) + (finished ? ' Chạy lại' : ' Chạy')}</button>
        <button data-act="stepOne" ${finished ? 'disabled' : ''}>Từng bước</button><button data-act="runAll" ${finished ? 'disabled' : ''}>Xem kết quả</button></div>
        <button class="textbtn" data-act="restart">Làm lại</button></div>
      <div class="say" id="narrate"><svg class="mini-bi" viewBox="-28 -26 56 50" aria-hidden="true"><use href="#bfly" x="-28" y="-26" width="56" height="50" style="--w1:#F9A8D4;--w2:#FFFFFF"/></svg><p aria-live="polite">${esc(narrate(d, run, k, step))}</p></div></section>`;

    const tiles = [];
    (scored ? run.order : run.list).forEach((c, i) => {
      if (scored && i === kept && kept < N) tiles.push(`<div class="cut" role="separator">Vạch giữ lại k = ${k}: ${N - kept} phương án bên dưới bị loại bỏ, máy không kiểm tra</div>`);
      const isKept = scored && i < kept, isDone = isKept && i < nCheck, pruned = scored && !isKept;
      const lab = !scored ? 'chưa chấm' : isDone ? (c.res.stage === 'ok' && !c.unique ? 'trùng' : STAGE_LABEL[c.res.stage]) : isKept ? 'chờ kiểm tra' : 'bị loại bỏ';
      const cls = ['tile', isDone ? 's-' + c.res.stage : '', pruned ? 'skip' : isKept ? 'kept' : '', isDone && i === nCheck - 1 ? 'cur' : '', solver.sel === c.k ? 'sel' : ''].join(' ');
      const same = c.e1[0] === c.e2[0] && c.e1[1] === c.e2[1];
      tiles.push(`<button class="${cls}" data-act="pick:${c.k}" aria-label="${scored ? 'Hạng ' + (i + 1) : 'Phương án ' + c.k}: ${esc(bridgeShort(d, c))}, ${scored ? scoreWords(c) + ', ' : ''}${lab}"><b>${scored ? i + 1 : '#' + c.k}</b><span class="ar">${esc(bridgeShort(d, c))}</span>${same ? '<span class="tsame">cùng cành</span>' : ''}${scored ? `<span class="tsc ${c.score[0] < 0 ? 'bad' : ''}">${c.score[0] < 0 ? 'điểm −1' : `đúng ${c.score[0]}/2 cây`}</span><span class="r">${lab}</span>` : ''}</button>`);
    });

    const cnt = { structure: 0, normal: 0, time: 0, displayed: 0, ok: 0, dup: 0 };
    for (const c of run.kept.slice(0, nCheck)) { if (c.res.stage === 'ok' && !c.unique) cnt.dup++; else cnt[c.res.stage]++; }
    const rows = [['Sinh ra', N, 'var(--violet)'], scored ? ['Giữ lại (k)', kept, 'var(--violet)'] : ['Sẽ giữ lại (k)', kept, 'repeating-linear-gradient(135deg,var(--violet) 0 5px,transparent 5px 10px)', true], ['Đã kiểm tra', nCheck, 'var(--bridge)'], ['Lời giải (bỏ trùng)', cnt.ok, 'var(--ok)']];
    const funnel = rows.map(([name, v, col, dim]) => `<div class="fr"><span>${name}</span><span class="bar"><span style="width:${(v / N) * 100}%;background:${col}"></span></span><b class="${dim ? 'dim' : ''}">${v}</b></div>`).join('');
    const fails = [['Trượt “Vẽ đúng luật”', cnt.structure], ['Trượt “Cấu trúc hợp lệ”', cnt.normal], ['Trượt “Đúng thời gian”', cnt.time], ['Trượt “Tái tạo đúng hai cây”', cnt.displayed], ['Qua đủ nhưng trùng lời giải đã có', cnt.dup]].map(([a, v]) => `<li><span>${a}</span><b>${v}</b></li>`).join('');
    const [st, sx] = finished ? statusText(run, d, k) : scored ? ['Đang kiểm tra…', `Đã kiểm tra ${nCheck}/${kept} phương án được giữ.`] : ['Chưa chạy', 'Bấm Chạy: máy chấm điểm và xếp hạng cả bảng, rồi kiểm tra lần lượt các phương án trên vạch giữ lại.'];
    const bench = lv.bench && finished ? `<p class="src">${[1, 8, 128].includes(k) ? 'Kết quả này khớp với số liệu thực nghiệm trong báo cáo của nhóm.' : 'Báo cáo của nhóm có số liệu thực nghiệm cho màn này với k = 1, 8 và 128.'}</p>` : '';
    return head + `<div class="solver-cols">
        <section class="card" id="ranking" aria-label="Bảng xếp hạng"><h2>${scored ? `Bảng xếp hạng ${N} phương án` : `${N} phương án chưa chấm điểm`}</h2><p class="src">${scored ? 'Điểm cao ở trên; số là thứ tự kiểm tra. Ô viền đậm được giữ lại, ô gạch chéo bị loại bỏ.' : 'Theo thứ tự liệt kê. Mỗi ô: dòng cho gen → con lai.'} Bấm một ô để xem ở ô Đang xét.</p><div class="tiles">${tiles.join('')}</div></section>
        <div class="col">${inspectCard(d, run, scored, nCheck)}
          <section class="card" id="result" aria-label="Kết quả"><h2>Kết quả</h2><div class="status ${finished ? 'st-' + run.status : ''}" role="status"><h3>${st}</h3>${esc(sx)}</div>
            <div class="funnel">${funnel}</div>
            <details class="more"><summary>Trượt ở từng điều kiện</summary><ul class="fails">${fails}</ul></details>${bench}</section></div>
      </div>${compareCard(d)}`;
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
    const gText = `Đã kiểm tra ${gDone}/${kept}` + (gHit && gDone >= gHit ? ` · gặp lời giải ở lần thứ ${gHit}` : '') + (gDone >= kept ? (kept < N ? ` · dừng, ${N - kept} phương án bị loại bỏ` : ' · xong, chắc chắn') : '');
    const beams = [...new Set([1, 3, 8, 128, k])].sort((a, b) => a - b);
    const trs = beams.map((b) => {
      const r = guided(d, b), hit = firstHit(r.kept);
      return `<tr class="${b === k ? 'on' : ''}"><th scope="row">Dẫn đường, giữ ${b}</th><td>${r.kept.length}</td><td>${hit || '—'}</td><td>${r.stats.unique}</td><td>${STATUS[r.status]}</td></tr>`;
    }).join('');
    const key = [['s-structure', 'vẽ sai luật'], ['s-normal', 'cấu trúc sai'], ['s-displayed', 'sai cây'], ['s-ok', 'lời giải'], ['', 'chưa kiểm tra'], ['skip', 'bị loại bỏ']].map(([c, t]) => `<span><i class="cell ${c}"></i>${t}</span>`).join('');
    const vs = (name, checks, hit, status, main) => `<div class="vsc ${main ? 'main' : ''}"><h3>${name}</h3><p><b>${checks}</b> phương án phải kiểm tra</p><p>Gặp lời giải ở lần <b>${hit || '—'}</b></p><p class="vk">${STATUS[status]}</p></div>`;
    return `<section class="card compare" id="compare"><h2>So với vét cạn</h2>
      <p class="sub">Vét cạn là cách làm không mẹo: không chấm điểm, cứ kiểm tra lần lượt cả ${N} phương án. Bấm Đua để hai cách cùng chạy, mỗi nhịp kiểm tra một phương án. <button class="qlink" data-act="term:exhaustive">Xem trong Sổ tay</button></p>
      <div class="vs">${vs(`Máy dẫn đường · giữ ${k}`, kept, gHit, run.status, true)}${vs('Vét cạn', N, exHit, d.ex.status, false)}</div>
      <div class="row" style="margin-top:14px"><button class="main" data-act="race">${race.timer ? SVG(IC.pause, 'icon', true) + ' Tạm dừng' : SVG(IC.play, 'icon', true) + (s >= N ? ' Đua lại' : ' Đua')}</button><button data-act="raceAll" ${s >= N ? 'disabled' : ''}>Xem kết quả</button><button data-act="raceReset">Làm lại</button></div>
      <div class="lane"><div class="lh"><b>Máy dẫn đường · giữ ${k}</b><span>${gText}</span></div><div class="cells" aria-hidden="true">${cells(run.order, kept, gDone)}</div></div>
      <div class="lane"><div class="lh"><b>Vét cạn</b><span>${exText}</span></div><div class="cells" aria-hidden="true">${cells(d.ex.list, N, s)}</div></div>
      <div class="key">${key}</div>
      <details class="more"><summary>So sánh với nhiều giá trị k</summary><div class="tablewrap"><table class="cmp"><thead><tr><th scope="col">Cách tìm</th><th scope="col">Phương án phải kiểm tra</th><th scope="col">Gặp lời giải ở lần</th><th scope="col">Lời giải tìm được</th><th scope="col">Kết luận</th></tr></thead>
        <tbody><tr><th scope="row">Vét cạn</th><td>${N}</td><td>${exHit || '—'}</td><td>${d.ex.stats.unique}</td><td>${STATUS[d.ex.status]}</td></tr>${trs}</tbody></table></div></details>
      <p class="small">Máy dẫn đường gặp lời giải sớm và kiểm tra ít hơn, nhưng chỉ chắc chắn khi giữ lại đủ ${N} phương án. Vét cạn luôn chắc chắn, đổi lại phải kiểm tra hết.</p></section>`;
  }

  // ---------- handbook drawer ----------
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
    $('#bookBtn').focus({ preventScroll: true });
  }

  // ---------- actions ----------
  function check() {
    if (tut && TUT[tut.i].wait !== 'check') return nudge('Bấm “Tiếp” trước đã nhé.');
    const d = data(level()), c = current(d);
    if (!c || play.checked[c.k]) return;
    play.checked[c.k] = true;
    play.tickets++;
    gatesFresh = true;
    if (c.res.stage !== 'ok') play.msg = { kind: 'bad', text: failMsg(c) };
    else if (d.same) play.msg = { kind: 'bad', text: 'Phương án này qua được 4 điều kiện nhưng thừa: hai cây vốn giống nhau nên không cần mũi tên lai nào.' };
    else win(`Cả 4 điều kiện đều xanh! Bạn dùng ${play.tickets} vé.`);
    tutEvent('check');
  }

  function compareNote(d) {
    if (!d.sol) return '';
    return `Máy dẫn đường gặp lời giải ở lần kiểm tra thứ ${d.solPos}; vét cạn phải kiểm tra ${d.exFirst} phương án mới gặp, và cả ${d.list.length} phương án để chắc chắn.`;
  }

  function win(text) {
    play.msg = { kind: 'ok', text };
    if (play.won) return;
    play.won = true;
    const lv = level();
    let stars = play.peek ? 1 : play.tickets <= 1 ? 3 : play.tickets <= 3 ? 2 : 1;
    if (play.hint >= 2) stars = Math.min(stars, 2);
    if (!lv.random) G.stars[lv.id] = Math.max(G.stars[lv.id] || 0, stars);
    pendingWin = { stars, text: (text + ' ' + compareNote(data(lv))).trim() };
    // The win card waits for the butterflies to take off (see flyOut).
    celebrate = true;
  }

  function showWin() {
    if (!pendingWin) return;
    $('#winStars').innerHTML = [1, 2, 3].map((i) => STAR(i <= pendingWin.stars)).join('');
    $('#winText').textContent = pendingWin.text;
    $('#win').hidden = false;
    pendingWin = null;
    $('#winNext').focus();
  }
  const hideWin = () => { $('#win').hidden = true; };

  // ---------- win flight ----------
  // A won round ends with the board's butterflies taking off, followed by young hybrids that carry
  // the hybrid's wing colour and the donor's spots. Players who prefer less motion go straight to the win card.
  const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function flyOut(done) {
    const board = typeof document.createElement === 'function' && document.querySelector('#boardCard svg.garden');
    if (!board || !board.querySelectorAll || calm() || !document.body.animate) { done(); return; }
    const d = data(level());
    const colorOf = (edge) => (edge === P.STEM ? '#FFFFFF' : (WING[under(d.tnet, edge)[0]] || ['#E9D5FF'])[0]);
    const layer = document.createElement('div');
    layer.className = 'flight';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
    const launch = (x, y, size, w1, w2, frames, delay, duration) => {
      const el = document.createElement('span');
      el.className = 'flyer';
      Object.assign(el.style, { left: x - size / 2 + 'px', top: y - size * 0.45 + 'px', width: size + 'px', height: size * 0.9 + 'px' });
      el.innerHTML = `<svg viewBox="-28 -26 56 50"><g class="flap"><use href="#bfly" x="-28" y="-26" width="56" height="50" style="--w1:${w1};--w2:${w2}"/></g></svg>`;
      layer.appendChild(el);
      el.animate(frames, { duration, delay, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both' });
    };
    // The board's butterflies lift off one after another, sway, and leave through the top of the screen.
    [...board.querySelectorAll('[data-bf]')].forEach((g, i) => {
      const r = g.querySelector('use').getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const side = x < innerWidth / 2 ? -1 : 1, dx = side * (60 + 50 * (i % 3)), dy = -(y + r.height + 60);
      const [w1, w2] = WING[g.dataset.bf] || ['#E9D5FF', '#FFFFFF'];
      launch(x, y, r.width, w1, w2, [
        { transform: 'translate(0,0) rotate(0deg)' },
        { transform: `translate(${-side * 18}px,-28px) rotate(${-side * 8}deg)`, offset: 0.2 },
        { transform: `translate(${dx * 0.5}px,${dy * 0.45}px) rotate(${side * 12}deg)`, offset: 0.55 },
        { transform: `translate(${dx}px,${dy}px) rotate(${side * 4}deg) scale(.8)` },
      ], i * 120, 1700);
    });
    // Young hybrids fan out from the hybrid point v.
    const dv = board.querySelector('.dot.dv');
    if (dv && play.v && play.u) {
      const r = dv.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const w1 = colorOf(play.v), w2 = colorOf(play.u);
      for (let j = 0; j < 7; j++) {
        const a = ((-160 + j * (140 / 6)) * Math.PI) / 180, dist = 220 + 90 * (j % 3);
        const ex = Math.cos(a) * dist, ey = Math.sin(a) * dist - 120;
        launch(x, y, 40, w1, w2, [
          { transform: 'translate(0,0) scale(.1)', opacity: 0 },
          { transform: `translate(${ex * 0.3}px,${ey * 0.3}px) scale(1)`, opacity: 1, offset: 0.25 },
          { transform: `translate(${ex * 0.7}px,${ey * 0.7 - 30}px) rotate(${j % 2 ? 10 : -10}deg)`, opacity: 1, offset: 0.7 },
          { transform: `translate(${ex}px,${ey - 80}px) scale(.8)`, opacity: 0 },
        ], 350 + j * 70, 1500);
      }
    }
    // The board stays empty while they fly, then its butterflies settle back.
    board.classList.add('flown');
    setTimeout(done, 1100);
    setTimeout(() => { layer.remove(); board.classList.remove('flown'); }, 2700);
  }

  function setBridge(c) {
    play.v = edgeId(c.e2); play.u = edgeId(c.e1); play.order = c.order;
    if (!play.scored.includes(c.k)) play.scored.push(c.k);
  }

  function pickEdge(c) {
    if (tut) {
      const s = TUT[tut.i];
      if (!s.need) return nudge('Bấm “Tiếp” trước đã nhé.');
      if (c !== s.need) return nudge(`Ối, đó là cành khác. Hãy bấm cành ngay dưới bướm ${s.need}.`);
    }
    play.msg = null;
    if (!play.v || play.u) { play.v = c; play.u = null; play.order = null; tutEvent('pickV'); return; }
    play.u = c;
    play.order = c === play.v ? 'u_above_v' : null;
    const cand = current(data(level()));
    if (!play.scored.includes(cand.k)) play.scored.push(cand.k);
    tutEvent('pickU');
  }

  function loadCandidate(k) {
    const d = data(level());
    setBridge(d.list[k - 1]);
    stopTimers();
    tab = 'play';
    if (!play.won) {
      play.peek = true;
      play.msg = { kind: '', text: `Đã vẽ phương án ${bridgeShort(d, d.list[k - 1])} từ Máy dẫn đường lên cây. Vì đã xem máy giải nên màn này tối đa 1 sao.` };
    }
  }

  function addRandom() {
    const rnd = Math.random;
    const p = P.randomPuzzle(rnd() < 0.5 ? 4 : 5, rnd, false) || P.randomPuzzle(4, rnd, false);
    const k = levels.filter((l) => l.random).length + 1;
    levels.push({ id: 'rand-' + Date.now(), t1: P.canon(p.t1) + ';', t2: P.canon(p.t2) + ';', name: 'Ngẫu nhiên ' + k, src: 'sinh ngẫu nhiên trong trình duyệt', hint: 'Tìm bướm hay nhóm loài ngồi ở hai chỗ khác nhau trong hai cây.', random: true });
    goLevel(levels.length - 1);
  }

  function goLevel(i) { G.lv = i; play = fresh(); solver.step = 0; solver.sel = null; race.step = 0; stopTimers(); hideWin(); }
  function stopTimers() {
    if (solver.timer) { clearInterval(solver.timer); solver.timer = null; }
    if (race.timer) { clearInterval(race.timer); race.timer = null; }
  }
  function seqLen() {
    const d = data(level());
    return d.same ? 0 : 1 + guided(d, solver.beam).kept.length;
  }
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
    const N = data(level()).list.length;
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
    solver.step = Math.min(solver.step, 1);
    race.step = 0;
    stopTimers();
  }

  const TUT_OK = new Set(['edge', 'check', 'tut', 'tutNext', 'tutBack', 'tutSkip', 'theme']);
  function act(a) {
    const i = a.indexOf(':');
    const k = i < 0 ? a : a.slice(0, i), arg = i < 0 ? '' : a.slice(i + 1);
    if (tut && !TUT_OK.has(k)) return nudge('Đang hướng dẫn: bấm “Tiếp”, hoặc “Bỏ qua hướng dẫn” để chơi luôn.');
    lastAct = a;
    gatesFresh = false;
    const N = data(level()).list.length;
    switch (k) {
      case 'edge': pickEdge(arg); break;
      case 'check': check(); break;
      case 'clear': play.v = play.u = play.order = null; play.msg = null; break;
      case 'hint': play.hint = Math.min(3, play.hint + 1); break;
      case 'mine': setBridge(data(level()).list[+arg - 1]); play.msg = null; break;
      case 'lv': goLevel(+arg); break;
      case 'rand': addRandom(); break;
      case 'tab': tab = arg; stopTimers(); break;
      case 'next': hideWin(); if (G.lv < levels.length - 1) goLevel(G.lv + 1); else addRandom(); tab = 'play'; lastAct = null; break;
      case 'seeSolver': hideWin(); tab = 'solver'; solver.step = 0; solver.sel = null; lastAct = null; break;
      case 'beam': setBeam(+arg); break;
      case 'beamDec': setBeam(Math.max(1, Math.min(solver.beam, N) - 1)); break;
      case 'beamInc': setBeam(solver.beam >= N ? solver.beam : solver.beam + 1); break;
      case 'run': runToggle(); break;
      case 'stepOne': solver.step++; solver.sel = null; break;
      case 'runAll': if (solver.timer) { clearInterval(solver.timer); solver.timer = null; } solver.step = seqLen(); solver.sel = null; break;
      case 'restart': stopTimers(); solver.step = 0; solver.sel = null; break;
      case 'pick': solver.sel = +arg; break;
      case 'race': raceToggle(); break;
      case 'raceAll': if (race.timer) { clearInterval(race.timer); race.timer = null; } race.step = N; break;
      case 'raceReset': if (race.timer) { clearInterval(race.timer); race.timer = null; } race.step = 0; break;
      case 'cand': loadCandidate(+arg); lastAct = null; break;
      case 'theme': setTheme(theme() === 'dark' ? 'light' : 'dark'); break;
      case 'book': openBook('read'); return;
      case 'bookTab': bookTab(arg); return;
      case 'bookClose': closeBook(); return;
      case 'term': openBook(arg === 'read' ? 'read' : 'words', arg === 'read' ? null : arg); return;
      case 'tut': closeBook(); tutStart(); return;
      case 'tutNext': if (!TUT[tut.i].wait) tutGo(1); return;
      case 'tutBack': tutGo(-1); return;
      case 'tutSkip': tutEnd(); return;
      default: return;
    }
    render(true);
    if (k === 'cand') scrollTo(0, 0);
    if (celebrate) { celebrate = false; flyOut(() => { if (!tut) showWin(); }); }
  }

  // ---------- render ----------
  function render(user) {
    const total = LEVELS.reduce((s, l) => s + (G.stars[l.id] || 0), 0);
    $('#starTotal').textContent = `${total}/${LEVELS.length * 3}`;
    document.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.act === 'tab:' + tab)));
    $('#levels').innerHTML = levels.map((l, i) => {
      const n = G.stars[l.id] || 0;
      return `<button class="lvl ${l.random ? 'rand' : ''}" data-act="lv:${i}" ${i === G.lv ? 'aria-current="step"' : ''} aria-label="Màn ${i + 1}: ${esc(l.name)}${n ? `, ${n} sao` : ''}"><span class="num">${i + 1}</span><small>${esc(l.name)}</small>${l.random ? '' : `<span class="st">${[1, 2, 3].map((s) => STAR(s <= n)).join('')}</span>`}</button>`;
    }).join('') + '<button class="lvl rand" data-act="rand" aria-label="Thêm màn ngẫu nhiên"><span class="num">+</span><small>Ngẫu nhiên</small></button>';
    const th = $('#themeBtn');
    if (th) th.textContent = theme() === 'dark' ? 'Nền sáng' : 'Nền tối';
    $('#view').innerHTML = tab === 'play' ? viewPlay() : viewSolver();
    if (user && lastAct) {
      const el = [...document.querySelectorAll('#view [data-act], #levels [data-act], .tabs [data-act]')].find((x) => x.dataset.act === lastAct);
      if (el) el.focus({ preventScroll: true });
    }
    save();
    if (tut) tutPlace();
  }

  // ---------- tutorial: short, one idea per step ----------
  const CHAP = ['Đề bài', 'Vẽ mũi tên', 'Chấm và kiểm tra', 'Mẹo'];
  const TUT = [
    { ch: 0, text: 'Chào bạn, mình là Bi! Hai cây gia phả của cùng ba loài bướm lại kể hai chuyện khác nhau. Việc của bạn: vẽ một mũi tên lai để một sơ đồ kể được cả hai.' },
    { ch: 0, sel: '#taskCard', text: 'Đây là đề bài. Hai loài mọc ra từ cùng một chỗ tách là họ hàng gần. Cây thứ nhất: C gần A. Cây thứ hai: C gần B.' },
    { ch: 0, sel: '#taskChips', text: 'Chỗ tô vàng là chỗ hai cây khác nhau. C “đổi bạn”, nên C có thể là con lai: mang gen của cả dòng A lẫn dòng B.' },
    { ch: 1, sel: '[data-bf="C"]', need: 'C', wait: 'pickV', text: 'Bàn vẽ là cây thứ nhất. Bấm vào bướm C để chọn con lai.' },
    { ch: 1, sel: '[data-bf="B"]', need: 'B', wait: 'pickU', text: 'Giờ bấm vào bướm B: dòng đã cho C thêm gen.' },
    { ch: 2, sel: '#recon', text: 'Mũi tên lai B → C xong. Máy chấm ngay, miễn phí: bỏ mũi tên ra cây thứ nhất ✓, theo mũi tên ra cây thứ hai ✓.' },
    { ch: 2, sel: '#rankLine', text: (d) => { const c = current(d), N = d.list.length; if (!c) return `Máy chấm cả ${N} phương án rồi xếp hạng.`; const t = tiesOf(d, c); return `Máy chấm cả ${N} phương án rồi xếp hạng. Bạn đứng hạng ${rankOf(d, c)}${t ? `, nhưng còn ${t} phương án cùng điểm` : ''}: điểm cao chưa chắc đã đúng.`; } },
    { ch: 2, sel: '[data-act="check"]', wait: 'check', text: 'Bấm Kiểm tra (tốn 1 vé) để máy xét 4 điều kiện.' },
    { ch: 2, sel: '#gates', text: 'Cả 4 điều kiện đều xanh: bạn thắng! Nếu trượt, dòng đỏ cho biết lý do và Bi gợi ý cách sửa.' },
    { ch: 3, sel: '[data-act="tab:solver"]', text: 'Tab Máy dẫn đường cho xem máy tự giải từng bước, rồi đua với cách vét cạn.' },
    { ch: 3, sel: '#bookBtn', text: 'Bí thì bấm Gợi ý. Quên một từ thì mở Sổ tay, hoặc bấm chữ tím cạnh thuật ngữ. Thắng với 1 vé được 3 sao. Chơi thôi!' },
  ];

  function tutStart() {
    hideWin();
    goLevel(0);
    tab = 'play';
    tut = { i: 0 };
    render(false);
    tutShow();
  }
  function tutShow() {
    const s = TUT[tut.i];
    $('#tut').hidden = false;
    $('#tutChap').textContent = `Phần ${s.ch + 1}/${CHAP.length} · ${CHAP[s.ch]}`;
    $('#tutCount').textContent = `${tut.i + 1}/${TUT.length}`;
    $('#tutBar').style.width = ((tut.i + 1) / TUT.length) * 100 + '%';
    $('#tutText').textContent = typeof s.text === 'function' ? s.text(data(level())) : s.text;
    $('#tutNudge').hidden = true;
    $('#tutNext').hidden = !!s.wait;
    $('#tutNext').textContent = tut.i === TUT.length - 1 ? 'Chơi thôi' : 'Tiếp';
    $('#tutBack').disabled = tut.i === 0 || !!TUT[tut.i - 1].wait;
    const el = s.sel && document.querySelector(s.sel);
    // On phones the bubble sits above the target, so scroll the target to just below the bubble.
    if (el && innerWidth < 600) scrollBy(0, el.getBoundingClientRect().top - ($('#tutBox').offsetHeight + 44));
    else if (el) el.scrollIntoView({ block: 'center' });
    tutPlace();
    setTimeout(tutPlace, 420);
    if (!s.wait) $('#tutNext').focus({ preventScroll: true });
  }
  function tutPlace() {
    if (!tut) return;
    const s = TUT[tut.i], box = $('#tutBox'), spot = $('#tutSpot');
    const el = s.sel && document.querySelector(s.sel);
    const bw = box.offsetWidth, bh = box.offsetHeight, vw = innerWidth, vh = innerHeight;
    if (!el) {
      $('#tutDim').hidden = false; spot.hidden = true;
      box.style.left = Math.max(16, (vw - bw) / 2) + 'px';
      box.style.top = Math.max(16, (vh - bh) / 2) + 'px';
      return;
    }
    $('#tutDim').hidden = true; spot.hidden = false;
    const r = el.getBoundingClientRect(), pad = 8, min = 44;
    let { left, top: rt, width, height } = r;
    if (width < min) { left -= (min - width) / 2; width = min; }
    if (height < min) { rt -= (min - height) / 2; height = min; }
    const bottom = rt + height;
    Object.assign(spot.style, { left: left - pad + 'px', top: rt - pad + 'px', width: width + pad * 2 + 'px', height: height + pad * 2 + 'px' });
    let top;
    if (vw < 600) {
      const gap = pad + 10, above = rt - gap - bh, belowTop = bottom + gap;
      top = above >= 12 ? above : belowTop + bh <= vh - 12 ? belowTop : rt + height / 2 > vh / 2 ? 12 : vh - bh - 12;
    } else {
      top = bottom + pad + 14;
      if (top + bh > vh - 12) top = rt - pad - 14 - bh;
      if (top < 12) top = Math.min(vh - bh - 12, Math.max(12, rt + 12));
    }
    box.style.top = top + 'px';
    box.style.left = Math.min(vw - bw - 16, Math.max(16, left)) + 'px';
  }
  function tutGo(dir) {
    tut.i += dir;
    if (tut.i >= TUT.length) return tutEnd();
    tut.i = Math.max(0, tut.i);
    tutShow();
  }
  function tutEvent(name) {
    if (tut && TUT[tut.i].wait === name) { tut.i++; setTimeout(() => tut && tutShow(), 0); }
  }
  function nudge(text) {
    if (!tut) return;
    $('#tutNudge').textContent = text;
    $('#tutNudge').hidden = false;
  }
  function tutEnd() {
    tut = null;
    // The tutorial opened the task card's comparison; on a phone it folds away again at the next render.
    openRules.delete('diff');
    G.tutDone = true;
    $('#tut').hidden = true;
    save();
    showWin();
  }

  // ---------- events ----------
  document.addEventListener('click', (e) => {
    if (e.target.id === 'win') { hideWin(); return; }
    if (e.target.id === 'book') { closeBook(); return; }
    const el = e.target.closest('[data-act]');
    if (el && !el.disabled) act(el.dataset.act);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!$('#book').hidden) closeBook(); else if (tut) tutEnd(); else hideWin(); return; }
    const el = e.target.closest && e.target.closest('[data-act]');
    if (el && el.tagName !== 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(el.dataset.act); }
  });
  document.addEventListener('toggle', (e) => {
    const key = e.target.dataset && e.target.dataset.rule;
    if (!key) return;
    if (e.target.open) openRules.add(key); else openRules.delete(key);
    if (tut) tutPlace();
  }, true);
  addEventListener('resize', () => tutPlace());
  addEventListener('scroll', () => tutPlace(), { passive: true });
  // Web fonts and late layout shift the page under the spotlight; place it again when they settle.
  if (window.ResizeObserver) new ResizeObserver(() => tutPlace()).observe(document.body);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => tutPlace());

  function start(hot) {
    const saved = (hot && hot.G) || load();
    if (saved) G = { ...G, ...saved, stars: saved.stars || {} };
    try { const t = localStorage.getItem(THEME_KEY); if (root && (t === 'light' || t === 'dark')) root.dataset.theme = t; } catch (e) { /* storage unavailable */ }
    if (!(G.lv >= 0 && G.lv < LEVELS.length)) G.lv = 0;
    render(false);
    if (!G.tutDone) tutStart();
  }
  window.claude?.hot?.snapshot?.(() => ({ G: { lv: Math.min(G.lv, LEVELS.length - 1), stars: G.stars, tutDone: G.tutDone } }));
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
