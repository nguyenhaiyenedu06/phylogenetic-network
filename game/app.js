{
  const P = window.PN;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Pastel wing colour and spot colour for each species label.
  const WING = {
    A: ['#F9A8D4', '#FFFFFF'], B: ['#7DD3FC', '#FFFFFF'], C: ['#FDE047', '#FFFFFF'], D: ['#86EFAC', '#FFFFFF'],
    E: ['#C4B5FD', '#FFFFFF'], F: ['#FDBA74', '#FFFFFF'], G: ['#5EEAD4', '#FFFFFF'],
  };

  // Tree pairs from the project: simulated example, test fixtures, search benchmark, plus hand-made ones.
  const LEVELS = [
    { id: 'demo', t1: '((A,C),B);', t2: '(A,(B,C));', name: 'C đổi bạn', bench: 'demo-normal', src: 'data/simulated/one_reticulation_3taxa', hint: 'Ở T1, C ngồi cạnh A. Ở T2, C ngồi cạnh B. Vậy ai là con lai, và gen thứ hai của nó đến từ dòng nào?' },
    { id: 'twins', t1: '(A,(B,C));', t2: '((C:0.3,B:0.2)95:0.1,A:0.4);', name: 'Sinh đôi', src: 'tests/fixtures/tree_a.nwk và tree_a_reordered.nwk', hint: 'Hai cây chỉ khác thứ tự cành, độ dài nhánh và con số hỗ trợ. Bỏ những thứ đó đi, hai cây có còn khác nhau không?' },
    { id: 'swap', t1: '(A,(B,C));', t2: '(B,(A,C));', name: 'A hay B?', src: 'tests/fixtures/tree_a.nwk và tree_b.nwk', hint: 'Ở T2, A và C thành một đôi. Con lai là ai, và nó nhận gen từ dòng nào?' },
    { id: 'flip', t1: '(A,(B,C));', t2: '((A,B),C);', name: 'Lật bộ ba', src: 'cặp cây của case general-regression trong benchmark, chơi ở lớp normal', hint: 'Ở T2, A và B thành đôi còn C đứng riêng. Ai cần dời chỗ?' },
    { id: 'four', t1: '(((A,C),B),D);', t2: '((A,B),(C,D));', name: 'Bốn bướm', src: 'ví dụ dựng tay', hint: 'Bỏ bướm C đi thì hai cây giống hệt nhau. Vậy C là con lai; gen thứ hai của C đến từ đâu?' },
    { id: 'neg', t1: '(((A,B),C),D);', t2: '(((B,C),D),A);', name: 'Bẫy đường tắt', bench: 'normal-negative', src: 'case normal-negative trong results/tables/search_benchmark.csv', hint: 'Để A đứng ngoài cùng như T2, cầu phải xuất phát từ thân cây. Xem điểm của cầu đó, rồi xem cổng Normal nói gì.' },
    { id: 'flock', t1: '(((A,(D,E)),B),C);', t2: '((A,B),(C,(D,E)));', name: 'Cả đàn bay', src: 'ví dụ dựng tay', hint: 'Con lai có thể là cả một nhóm: thử cành ngay dưới cụm D, E.' },
    { id: 'cross', t1: '((A,B),(C,D));', t2: '((A,C),(B,D));', name: 'Chéo cánh', src: 'ví dụ dựng tay', hint: 'Xem điểm dẫn đường của vài cầu: có cầu nào khớp đúng 2/2 không? Nếu không có thì sao?' },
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
    { key: 'structure', name: 'Cấu trúc', q: 'Mạng có vẽ đúng luật không?', rule: 'Không có vòng lặp (đi theo mũi tên không bao giờ quay lại chỗ cũ). Chỉ đúng một điểm có hai bố mẹ: con lai v. Mọi điểm tách khác có đúng hai nhánh con, và ngọn nào cũng có bướm.' },
    { key: 'normal', name: 'Normal', q: 'Mạng có gọn, không thừa cạnh không?', rule: 'Hai luật. Tree-child: điểm tách nào cũng còn ít nhất một nhánh con không phải con lai. Không cạnh tắt: nếu đã đi vòng được từ X xuống Y thì không được có thêm cạnh thẳng X → Y.' },
    { key: 'time', name: 'Thời gian', q: 'Hai bố mẹ của con lai có sống cùng lúc không?', rule: 'Gán cho mỗi điểm một mốc thời gian t. Đi xuống một cành thường thì t phải tăng; còn con lai và hai bố mẹ của nó phải cùng một mốc, vì có cùng sống một lúc thì mới lai được.' },
    { key: 'displayed', name: 'Kể lại T1, T2', q: 'Mạng có kể lại được cả hai cây không?', rule: 'Mỗi lần chỉ giữ một bố mẹ của con lai: bỏ cầu được một cây, qua cầu được một cây (displayed trees). Hai cây này phải là T1 và T2.' },
  ];
  const STAGE_LABEL = { structure: 'trượt cấu trúc', normal: 'trượt normal', time: 'trượt thời gian', displayed: 'sai cây', ok: 'nghiệm' };
  const STAGE_GATE = { structure: 'Cấu trúc', normal: 'Normal', time: 'Thời gian', displayed: 'Kể lại T1, T2' };
  const STATUS = { found_h1: 'found_h1 · chắc chắn', no_solution: 'no_solution · chắc chắn', incomplete: 'incomplete · chưa chắc' };

  // ---------- state ----------
  const KEY = 'vuonbuomlai.v2';
  let G = { lv: 0, stars: {}, tutDone: false };
  let tab = 'play';
  const fresh = () => ({ v: null, u: null, order: null, tickets: 0, hint: 0, msg: null, won: false, peek: false, scored: [], checked: {} });
  let play = fresh();
  const solver = { beam: 8, step: 0, timer: null };
  const race = { step: 0, timer: null };
  let lastAct = null, gatesFresh = false, pendingWin = null, tut = null;
  const openRules = new Set();
  const cache = new Map();

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ lv: Math.min(G.lv, LEVELS.length - 1), stars: G.stars, tutDone: G.tutDone })); } catch (e) { /* storage unavailable */ } };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };

  const level = () => levels[G.lv];

  // Every candidate bridge of the level, with its filter result and its guided_search score.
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
  const edgeShort = (d, c) => (c === P.STEM ? 'thân' : under(d.tnet, c).join(''));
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
    return 'chỗ tách nhóm ' + under(d.tnet, x).join(', ');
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
    let k = 0;
    for (const c of edges) {
      const b = bz(c);
      const w = c === P.STEM ? 7 + 3 * Math.sqrt(n) : 4 + 2.6 * Math.sqrt(below[c].length);
      const name = c === P.STEM ? 'thân cây' : 'cành dưới ' + [...below[c]].sort().join(', ');
      const pk = o.pick || {};
      const cls = ['br', pk.v === c ? 'pv' : '', pk.u === c ? 'pu' : '', o.hl && o.hl.has(c) ? 'hint' : ''].join(' ');
      const a = o.interactive ? ` data-act="edge:${esc(c)}" data-edge="${esc(c)}" tabindex="0" role="button" aria-label="${esc('Chọn ' + name)}"` : '';
      const d = path(b);
      s += `<g class="${cls}"${a}>${o.interactive ? `<title>${esc(name)}</title>` : ''}<path class="hit" d="${d}" stroke-width="${(w + 24).toFixed(0)}"/><path class="glow" d="${d}" stroke-width="${(w + 14).toFixed(0)}"/><path class="wood" d="${d}" stroke-width="${w.toFixed(1)}"/><path class="grain" d="${d}" stroke-width="${(w * 0.32).toFixed(1)}"/></g>`;
      if (c !== P.STEM && !o.mini) {
        const [lx, ly] = pt(b, 0.42);
        s += `<path class="lf" d="M0 0C5 -7 14 -7 18 0C14 7 5 7 0 0Z" transform="translate(${lx.toFixed(1)},${ly.toFixed(1)}) rotate(${k++ % 2 ? -40 : 220})"/>`;
      }
    }
    for (const v of tnet.nodes) if (ch[v].length) s += `<circle class="knot" cx="${X(v)}" cy="${Y(v)}" r="${v === tnet.root ? 7 : 5.5}"/>`;
    const pk = o.pick;
    if (pk && pk.v) {
      const same = pk.u && pk.u === pk.v, vab = pk.order === 'v_above_u';
      const pv = pt(bz(pk.v), same ? (vab ? 0.3 : 0.68) : 0.5);
      const dot = (p, label, cls) => `<g class="dot ${cls}" transform="translate(${f(p).replace(' ', ',')})"><circle r="12"/><text y="5">${label}</text></g>`;
      if (pk.u) {
        const pu = pt(bz(pk.u), same ? (vab ? 0.68 : 0.3) : 0.5);
        const dx = pv[0] - pu[0];
        const ctrl = Math.abs(dx) < 10 ? [pu[0] + 60, (pu[1] + pv[1]) / 2] : [(pu[0] + pv[0]) / 2, Math.min(pu[1], pv[1]) - 36 - Math.abs(dx) * 0.12];
        const tx = pv[0] - ctrl[0], ty = pv[1] - ctrl[1], tl = Math.hypot(tx, ty) || 1;
        const end = [pv[0] - (tx / tl) * 17, pv[1] - (ty / tl) * 17];
        s += `<path class="bridge" d="M${f(pu)} Q${f(ctrl)} ${f(end)}" marker-end="url(#arrB)"/>`;
        s += dot(pu, 'u', 'du');
      }
      s += dot(pv, 'v', 'dv');
    }
    for (const v of tnet.nodes) {
      if (ch[v].length) continue;
      const lab = tnet.labels[v];
      const [w1, w2] = WING[lab] || ['#E9D5FF', '#FFFFFF'];
      s += `<g class="bf" transform="translate(${X(v)},${TOP - 24})"><g class="flap"><use href="#bfly" x="-30" y="-27" width="60" height="54" style="--w1:${w1};--w2:${w2}"/></g><g class="tag" transform="translate(0,-42)"><rect x="-14" y="-13" width="28" height="24" rx="12"/><text y="5">${esc(lab)}</text></g></g>`;
    }
    const maxw = o.mini ? Math.round(W * 0.6) : Math.round(W * 1.75);
    return `<svg class="garden ${o.party ? 'party' : ''}" viewBox="0 0 ${W} ${H}" style="max-width:${maxw}px" role="${o.interactive ? 'group' : 'img'}" aria-label="${esc(o.aria || 'Cây')}">${s}</svg>`;
  }
  const miniTree = (t, aria) => garden(P.treeToNet(t, 'k'), { mini: true, aria });
  const fmtCl = (x) => '{' + x.split(',').join(', ') + '}';
  const chips = (set, ref) => (set.size ? [...set].sort().map((x) => `<span class="chip ${ref.has(x) ? 'in' : ''}">${esc(fmtCl(x))}</span>`).join('') : '<span class="chip none">không có cụm</span>');

  // ---------- texts ----------
  function sayText(d, c) {
    if (!play.v) return 'Bấm cành ngay dưới loài bạn nghĩ là con lai, tức loài nhận gen từ hai dòng tổ tiên.';
    if (!play.u) return `Con lai: ${hybName(d, play.v)}. Giờ bấm cành của dòng thứ hai đã cho ${hybName(d, play.v)} gen.`;
    if (!play.checked[c.k]) return `Cầu lai: ${donorName(d, play.u)} → ${hybName(d, play.v)}. Xem điểm dẫn đường, thấy hứa hẹn thì bấm Kiểm tra.`;
    if (play.won) return 'Tuyệt vời! Cầu này qua đủ 4 cổng.';
    return 'Bấm hai cành khác để bắc cầu mới, hoặc chọn lại một cầu trong bảng điểm của bạn.';
  }

  function hintText(lv, d) {
    if (play.hint === 1 || d.same) return lv.hint;
    const N = d.list.length, best = d.ranked[0].score[0];
    if (!d.sol) {
      if (play.hint === 2) return `Mẹo dẫn đường: kiểm tra cầu điểm cao nhất trước. Ở màn này điểm cao nhất là khớp ${best}/2${best < 2 ? ', tức không cầu nào kể lại được T2' : ''}.`;
      return `Máy đã chấm và kiểm tra cả ${N} cầu: không cầu nào qua đủ 4 cổng.`;
    }
    if (play.hint === 2) {
      const lead = d.top === 1 ? 'Chỉ 1 cầu đạt điểm cao nhất' : `Có ${d.top} cầu cùng đạt điểm cao nhất`;
      return `${lead} (khớp ${best}/2). Con lai của cầu đúng là ${hybName(d, edgeId(d.sol.e2))}; cành đó đang nhấp nháy.`;
    }
    return `Cầu đúng: ${donorName(d, edgeId(d.sol.e1))} → ${hybName(d, edgeId(d.sol.e2))}. Cả hai cành đang nhấp nháy.`;
  }

  // Why the bridge passes or fails each gate, in the order exhaustive_search and guided_search apply them.
  function gateNotes(d, c) {
    const r = c.res, { ch, pa } = P.adj(c.net);
    const nm = (x) => nodeName(d, x);
    const same = c.e1[0] === c.e2[0] && c.e1[1] === c.e2[1];
    const out = ['', '', '', ''];
    if (r.stage === 'structure') {
      if (same && c.order === 'u_above_v') out[0] = 'u và v nằm trên cùng một cành, nên cầu u → v trùng với đoạn cành nối hai điểm đó. u chỉ còn một nhánh con, không phải điểm tách thật.';
      else if (same) out[0] = 'v nằm trên u ở cùng một cành, nên cầu u → v quay ngược lên: đi theo mũi tên v → u → v sẽ chạy vòng mãi.';
      else if (r.probs.some((p) => p.code === 'cycle' || p.code === 'root')) out[0] = 'Dòng cho gen (u) lại nằm bên dưới con lai (v): từ v đi xuống tới u rồi theo cầu quay lên v, thành vòng lặp. Con lai không thể nhận gen từ chính con cháu của mình.';
      else out[0] = r.probs[0].msg;
      return out;
    }
    out[0] = `Không có vòng lặp. Chỉ v có hai bố mẹ (${pa.v.map(nm).join(' và ')}); mọi điểm tách khác có đúng hai nhánh con.`;
    if (r.stage === 'normal') {
      if (r.shortcuts.length) {
        const [a, b] = r.shortcuts[0];
        const p = pa.v.find((x) => x !== 'u');
        if (b === 'v' && a !== 'u') out[1] = `Có cạnh tắt. Từ ${nm(a)} đi thẳng xuống v được, mà đi vòng qua u rồi qua cầu cũng tới v, nên cạnh thẳng ${nm(a)} → v là thừa. Nói cách khác, bố mẹ cũ của con lai lại là tổ tiên của dòng cho gen.`;
        else if (a === 'u' && b === 'v') out[1] = `Có cạnh tắt. Từ u đã đi xuống được ${nm(p)} rồi tới v, nên chính cầu u → v là đường tắt thừa: dòng cho gen lại là tổ tiên của bố mẹ cũ của con lai.`;
        else out[1] = `Có cạnh tắt: từ ${nm(a)} đã có đường khác đi tới ${nm(b)}, nên cạnh ${nm(a)} → ${nm(b)} là thừa.`;
      } else out[1] = `${nm(r.treeChild[0])} chỉ còn con là v (con lai), không còn nhánh con thường nào. Luật tree-child cấm điều này.`;
      return out;
    }
    out[1] = `Mọi điểm tách còn ít nhất một nhánh con thường (u còn nhánh tới ${nm(ch.u.find((x) => x !== 'v'))}). Không có cạnh tắt.`;
    if (r.stage === 'time') {
      out[2] = 'Không gán được mốc thời gian: hai bố mẹ của v phải cùng mốc, nhưng một bên lại là tổ tiên của bên kia.';
      return out;
    }
    out[2] = r.time ? `Gán được: v và hai bố mẹ của nó (${pa.v.map(nm).join(', ')}) cùng ở mốc t = ${r.time.time.v}; đi xuống mọi cành thường thì t đều tăng.` : 'Lớp mạng tổng quát không xét cổng này.';
    const over = r.displayed.find((x) => x.keep.some(([a, b]) => a === 'u' && b === 'v'));
    const old = r.displayed.find((x) => x !== over);
    const said = (x) => (x.canon === d.c1 && x.canon === d.c2 ? ' (= T1 = T2)' : x.canon === d.c1 ? ' (= T1)' : x.canon === d.c2 ? ' (= T2)' : '');
    const has1 = r.displayed.some((x) => x.canon === d.c1), has2 = r.displayed.some((x) => x.canon === d.c2);
    const miss = [!has1 && 'T1', !has2 && 'T2'].filter(Boolean).join(' và ');
    out[3] = `Bỏ cầu ra ${old.canon}${said(old)}; qua cầu ra ${over.canon}${said(over)}. ` + (miss ? `Thiếu ${miss}${has2 ? '' : ` (T2 là ${d.c2})`}.` : 'Có đủ cả T1 và T2!');
    return out;
  }

  function failMsg(d, c) {
    const lead = `Trượt cổng ${STAGE_GATE[c.res.stage]}.`;
    if (c.score[0] === 2) return `${lead} Cầu này khớp 2/2 mà vẫn trượt: điểm dẫn đường chỉ là dự đoán, cổng mới là phán quyết.`;
    return `${lead} Đọc lý do ở cổng màu đỏ, rồi thử cầu khác.`;
  }

  // ---------- play view ----------
  function scoreCard(d, c) {
    const head = '<h2>Điểm dẫn đường</h2><p class="sub">Thuật toán dẫn đường chấm điểm mọi cầu trước, rồi chỉ đem những cầu điểm cao nhất đi kiểm tra.</p>';
    if (!c) return `<section class="card" id="scoreCard">${head}<p class="empty">Bắc một cầu trên cây T1 để xem điểm của nó.</p></section>`;
    const N = d.list.length, r = rankOf(d, c), ties = tiesOf(d, c);
    const rank = `<p class="rank" id="rankLine">Xếp hạng <b>${r}/${N}</b>${ties ? ` · cùng điểm với ${ties} cầu khác` : ''}</p>`;
    const done = play.checked[c.k];
    const btn = `<div class="row checkrow"><button class="main" data-act="check" ${done ? 'disabled' : ''}>${SVG(IC.ticket)} ${done ? 'Đã kiểm tra' : 'Kiểm tra · 1 vé'}</button><span class="src">1 vé: 3 sao · 2–3 vé: 2 sao · nhiều hơn: 1 sao</span></div>`;
    if (c.score[0] < 0) return `<section class="card" id="scoreCard">${head}<p class="msg bad">Cầu này làm mạng hỏng (vòng lặp, hoặc có điểm tách thiếu nhánh), nên không tách ra được cây nào: điểm −1, xếp cuối bảng.</p>${rank}${btn}</section>`;
    const over = c.res.displayed.find((x) => x.keep.some(([a, b]) => a === 'u' && b === 'v'));
    const old = c.res.displayed.find((x) => x !== over);
    const badge = (t) => {
      const eq = [t.canon === d.c1 && 'T1', t.canon === d.c2 && 'T2'].filter(Boolean);
      return eq.length ? `<span class="badge ok">= ${eq.join(' = ')}</span>` : '<span class="badge">khác T1, T2</span>';
    };
    const fig = (cap, t) => `<figure><figcaption>${cap} ${badge(t)}</figcaption>${miniTree(t.tree, cap + ': ' + t.canon)}<code>${esc(t.canon)};</code><div class="chips">${chips(P.nontrivialClusters(t.tree), d.cl2)}</div></figure>`;
    const hit = (name, on) => `<span class="hitc ${on ? 'on' : ''}">${SVG(on ? IC.ok : IC.no)}${name}</span>`;
    const shown = new Set(c.res.displayed.map((x) => x.canon));
    return `<section class="card" id="scoreCard">${head}
      <div class="paths">${fig('Bỏ cầu', old)}${fig('Qua cầu', over)}</div>
      <div class="score">
        <div class="sl"><span>① Khớp đúng</span><span class="hits">${hit('T1', shown.has(d.c1))}${hit('T2', shown.has(d.c2))}</span><b>${c.score[0]}/2</b></div>
        <div class="sl"><span>② Giống T1</span><span class="meter"><span style="width:${pct(c.score[2])}%"></span></span><b>${pct(c.score[2])}%</b></div>
        <div class="sl"><span>③ Giống T2</span><span class="meter"><span style="width:${pct(c.score[3])}%"></span></span><b>${pct(c.score[3])}%</b></div>
      </div>
      <p class="small">Máy so ① trước, bằng nhau mới so tổng ② + ③. Cụm là nhóm bướm chung một cành; giống = số cụm chung ÷ số cụm khác nhau của hai cây. Cụm xanh là cụm cũng có trong T2.</p>
      ${rank}${btn}</section>`;
  }

  function gatesCard(d, c) {
    const done = c && play.checked[c.k];
    const failAt = done ? (c.res.stage === 'ok' ? 4 : GATES.findIndex((g) => g.key === c.res.stage)) : -1;
    const notes = done ? gateNotes(d, c) : null;
    const items = GATES.map((g, i) => {
      const st = !done ? '' : i < failAt ? 'pass' : i === failAt ? 'fail' : 'skip';
      const res = !done ? '' : st === 'skip' ? 'Không xét: máy đã dừng ở cổng trượt phía trước.' : notes[i];
      return `<li class="gate ${st}" style="--i:${i}"><span class="gn">${st === 'pass' ? SVG(IC.ok) : st === 'fail' ? SVG(IC.no) : i + 1}</span>
        <div><div class="gh"><b>${g.name}</b><span class="gq">${g.q}</span></div>${res ? `<p class="gr">${esc(res)}</p>` : ''}
        <details data-rule="${g.key}" ${openRules.has(g.key) ? 'open' : ''}><summary>Cách chấm</summary><p>${g.rule}</p></details></div></li>`;
    }).join('');
    const intro = !c ? 'Bắc cầu và xem điểm xong, bấm Kiểm tra để đưa cầu qua 4 cổng.' : !done ? 'Cầu này chưa kiểm tra. Bấm “Kiểm tra · 1 vé” ở ô điểm để xem nó qua được mấy cổng.' : '';
    const msg = play.msg && play.msg.at === 'gates' ? `<p class="msg ${play.msg.kind}" role="status">${esc(play.msg.text)}</p>` : '';
    return `<section class="card" id="gatesCard" aria-label="Bốn cổng kiểm tra"><h2>Bốn cổng kiểm tra</h2><p class="sub">Máy kiểm tra lần lượt từ cổng 1; trượt cổng nào thì dừng ở cổng đó.</p>
      ${intro ? `<p class="empty">${intro}</p>` : ''}${msg}<ol class="gates ${gatesFresh ? 'fresh' : ''}" id="gates">${items}</ol></section>`;
  }

  function myBoard(d, c) {
    if (!play.scored.length) return '';
    const rows = play.scored.map((k) => d.list[k - 1]).sort((a, b) => P.cmpScore(b, a)).slice(0, 8).map((x) => {
      const st = play.checked[x.k] ? (x.res.stage === 'ok' ? '<span class="pill ok">qua 4 cổng</span>' : `<span class="pill bad">trượt ${STAGE_GATE[x.res.stage]}</span>`) : '<span class="pill">chưa kiểm tra</span>';
      const sc = x.score[0] < 0 ? 'điểm −1' : `khớp ${x.score[0]}/2 · giống T2 ${pct(x.score[3])}%`;
      return `<button class="mrow ${c && c.k === x.k ? 'on' : ''}" data-act="mine:${x.k}" aria-label="Cầu ${esc(bridgeShort(d, x))}, ${sc}"><b>${esc(bridgeShort(d, x))}</b><span class="ms">${sc}</span>${st}</button>`;
    }).join('');
    return `<section class="card" id="myBoard"><h2>Bảng điểm của bạn</h2><p class="sub">Các cầu bạn đã bắc, điểm cao ở trên (u → v). Máy dẫn đường cũng kiểm tra từ trên xuống như vậy. Bấm một dòng để đặt lại cầu đó.</p><div class="mlist">${rows}</div></section>`;
  }

  function viewPlay() {
    const lv = level(), d = data(lv);
    const c = current(d);
    const hl = new Set();
    if (d.sol && !d.same && play.hint >= 2) hl.add(edgeId(d.sol.e2));
    if (d.sol && !d.same && play.hint >= 3) hl.add(edgeId(d.sol.e1));
    const stage = !play.v ? 1 : !play.u ? 2 : !play.checked[c.k] ? 3 : 4;
    const steps = ['Chọn con lai (v)', 'Chọn dòng cho gen (u)', 'Xem điểm', 'Kiểm tra 4 cổng'].map((t, i) => {
      const isDone = i + 1 < stage || (play.won && stage === 4);
      return `<div class="step ${i + 1 === stage && !isDone ? 'now' : isDone ? 'done' : ''}"><b>${isDone ? SVG(IC.ok) : i + 1}</b><span>${t}</span></div>`;
    }).join('');
    const hint = play.hint ? `<p class="hintbox">${SVG(IC.bulb)}<span>${esc(hintText(lv, d))}</span></p>` : '';
    const cmsg = play.msg && play.msg.at === 'claims' ? `<p class="msg ${play.msg.kind}" role="status">${esc(play.msg.text)}</p>` : '';
    return `<div class="steps">${steps}</div>
      <div class="cols">
        <div class="col">
          <section class="card board" id="boardCard" aria-label="Cây T1">
            <div class="bh"><h2>Cây T1 · màn ${G.lv + 1}: ${esc(lv.name)}</h2><span class="tagline">${SVG(IC.ticket)} Vé đã dùng: ${play.tickets}</span></div>
            <div class="say"><svg class="mini-bi" viewBox="-28 -26 56 50" aria-hidden="true"><use href="#bfly" x="-28" y="-26" width="56" height="50" style="--w1:#F9A8D4;--w2:#FFFFFF"/></svg><p>${esc(sayText(d, c))}</p></div>
            ${hint}
            ${garden(d.tnet, { interactive: true, pick: play, hl, party: play.won, aria: 'Cây T1. Bấm vào cành để bắc cầu lai.' })}
            <p class="legend"><span><i class="lg v">v</i>con lai nhận gen</span><span><i class="lg u">u</i>dòng cho gen</span><span><i class="lg ar"></i>cầu lai u → v</span></p>
            <div class="row"><button data-act="clear" ${play.v ? '' : 'disabled'}>Xóa cầu</button><button data-act="hint">${SVG(IC.bulb)} Gợi ý${play.hint ? ` (${play.hint}/3)` : ''}</button></div>
            <p class="src">Nguồn: ${esc(lv.src)}</p>
          </section>
          ${myBoard(d, c)}
          <section class="card claims" id="claims"><h2>Không cần bắc cầu?</h2><p>Khi hai cây vốn giống nhau, hoặc khi không cầu nào làm cả hai cây cùng đúng.</p>
            <div class="row"><button data-act="claim:h0">Hai cây giống nhau</button><button data-act="claim:none">Một cầu là không đủ</button></div>${cmsg}</section>
        </div>
        <div class="col">
          <section class="card mini" id="targetCard" aria-label="Cây T2 mục tiêu"><h2>Cây T2 mục tiêu</h2>${miniTree(d.t2, 'Cây T2: ' + d.c2)}<code>${esc(lv.t2)}</code><div class="chips">Cụm của T2: ${chips(d.cl2, d.cl2)}</div></section>
          ${scoreCard(d, c)}
          ${gatesCard(d, c)}
        </div>
      </div>`;
  }

  // ---------- solver view: guided search, with exhaustive search as the baseline ----------
  function statusText(run, d, k) {
    const s = run.stats, N = s.generated;
    if (run.status === 'found_h1') return ['Tìm thấy nghiệm, h = 1 (found_h1)', `Beam ${k} ≥ ${N} nên không cắt tỉa cầu nào: kết quả chắc chắn. Còn ${s.unique} mạng sau khi loại trùng.`];
    if (run.status === 'no_solution') return ['Không có nghiệm (no_solution)', `Beam ${k} giữ đủ cả ${N} cầu mà không cầu nào qua 4 cổng: chắc chắn không có mạng normal, nhất quán thời gian với h ≤ 1.`];
    if (s.unique) return ['Có nghiệm nhưng chưa chắc chắn (incomplete)', `Gặp nghiệm ở lần kiểm tra thứ ${firstHit(run.kept)}. Nhưng ${s.pruned} cầu điểm thấp đã bị cắt tỉa, nên không chứng minh được là đã thấy mọi nghiệm.`];
    if (d.sol) return ['Bỏ sót nghiệm (incomplete)', `Nghiệm thật đứng thứ ${d.solPos} trong bảng xếp hạng, nằm dưới vạch beam ${k}. Tăng beam lên ít nhất ${d.solPos} để máy gặp nó.`];
    return ['Chưa kết luận được (incomplete)', `Không thấy nghiệm trong ${run.kept.length} cầu được giữ, nhưng ${s.pruned} cầu bị cắt tỉa chưa xét, nên chưa được nói là không có.`];
  }

  const scoreBar = (c) => (c.score[0] < 0 ? '<span class="sc bad">điểm −1</span>' : `<span class="sc"><i class="${c.score[0] > 0 ? 'on' : ''}"></i><i class="${c.score[0] > 1 ? 'on' : ''}"></i><span class="sb"><span style="width:${c.score[1] / 20}%"></span></span></span>`);

  function viewSolver() {
    const lv = level(), d = data(lv), N = d.list.length, k = solver.beam;
    const title = `<h2>Máy dẫn đường · màn ${G.lv + 1}: ${esc(lv.name)}</h2>`;
    if (d.same) return `<section class="card">${title}<p class="msg ok">Hai cây cùng topology có gốc, nên máy dẫn đường dừng ngay ở bước đầu với found_h0, h = 0: không sinh, không chấm, không kiểm tra cầu nào. Vét cạn cũng vậy.</p></section>`;
    const run = guided(d, k), kept = run.kept.length;
    const step = Math.min(solver.step, 1 + kept), scored = step >= 1, nCheck = Math.max(0, step - 1);
    const finished = step >= 1 + kept;
    const phase = !scored ? 0 : finished ? 4 : 3;
    const pipe = [['Sinh cầu', `${N} cầu u → v trên cây T1`], ['Chấm điểm', 'khớp đúng, rồi độ giống cụm'], ['Giữ top k', k >= N ? `beam ${k} ≥ ${N}: giữ hết` : `beam ${k}: cắt tỉa ${N - kept} cầu`], ['Kiểm tra 4 cổng', `chỉ ${kept} cầu được giữ`]]
      .map(([a, b], i) => `<li class="${i < phase ? 'done' : i === phase ? 'now' : ''}"><b>${i + 1}. ${a}</b><small>${b}</small></li>`).join('');
    const head = `<section class="card">${title}
      <p class="sub">Đây là thuật toán chính của bài (guided.py). Nó không kiểm tra lần lượt mọi cầu, mà chấm điểm từng cầu bằng hai cây nó kể lại, xếp hạng, rồi chỉ kiểm tra k cầu điểm cao nhất.</p>
      <ol class="pipe">${pipe}</ol>
      <div class="row ctl"><span class="lbl">Beam k</span><div class="stepper"><button data-act="beamDec" aria-label="Giảm beam">−</button><b aria-live="polite">${k}</b><button data-act="beamInc" aria-label="Tăng beam">+</button></div>
        <div class="seg" role="group" aria-label="Beam có sẵn">${[1, 3, 8, 128].map((b) => `<button data-act="beam:${b}" aria-pressed="${k === b}">${b}</button>`).join('')}</div><span class="src">Benchmark dùng beam 1, 8 và 128.</span></div>
      <div class="row" style="margin-top:12px">
        <button class="main" data-act="run">${solver.timer ? SVG(IC.pause, 'icon', true) + ' Tạm dừng' : SVG(IC.play, 'icon', true) + (finished ? ' Chạy lại' : ' Chạy')}</button>
        <button data-act="stepOne" ${finished ? 'disabled' : ''}>Từng bước</button><button data-act="runAll" ${finished ? 'disabled' : ''}>Xem kết quả</button><button data-act="restart">Làm lại</button></div></section>`;

    const mine = current(d);
    const tiles = [];
    (scored ? run.order : run.list).forEach((c, i) => {
      if (scored && i === kept && kept < N) tiles.push(`<div class="cut" role="separator">Vạch beam k = ${k}: ${N - kept} cầu bên dưới bị cắt tỉa, máy không kiểm tra</div>`);
      const isKept = scored && i < kept, isDone = isKept && i < nCheck, pruned = scored && !isKept;
      const lab = !scored ? 'chưa chấm' : isDone ? (c.res.stage === 'ok' && !c.unique ? 'trùng' : STAGE_LABEL[c.res.stage]) : isKept ? 'chờ kiểm tra' : 'cắt tỉa';
      const cls = ['tile', isDone ? 's-' + c.res.stage : '', pruned ? 'skip' : '', isDone && i === nCheck - 1 ? 'cur' : '', mine && mine.k === c.k ? 'mine' : ''].join(' ');
      const same = c.e1[0] === c.e2[0] && c.e1[1] === c.e2[1];
      tiles.push(`<button class="${cls}" data-act="cand:${c.k}" aria-label="${scored ? 'Hạng ' + (i + 1) : 'Cầu ' + c.k}: u ${esc(edgeShort(d, edgeId(c.e1)))}, v ${esc(edgeShort(d, edgeId(c.e2)))}, ${lab}"><b>${scored ? i + 1 : 'cầu ' + c.k}</b><span>${esc(bridgeShort(d, c))}${same ? ' (cùng cành)' : ''}</span>${scored ? scoreBar(c) : ''}<span class="r">${lab}</span></button>`);
    });

    const cnt = { s: 0, n: 0, t: 0, d: 0, u: 0 };
    const rank = { structure: 0, normal: 1, time: 2, displayed: 3, ok: 4 };
    for (const c of run.kept.slice(0, nCheck)) {
      const r = rank[c.res.stage];
      if (r >= 1) cnt.s++;
      if (r >= 2) cnt.n++;
      if (r >= 3) cnt.t++;
      if (r === 4) { cnt.d++; if (c.unique) cnt.u++; }
    }
    const rows = [['Sinh ra', N, 'var(--violet)'], ['Chấm điểm', scored ? N : 0, 'var(--violet)'], ['Giữ lại (top k)', scored ? kept : 0, 'var(--violet)'], ['Đã kiểm tra', nCheck, 'var(--bridge)'], ['Qua cấu trúc', cnt.s, 'var(--bridge)'], ['Qua normal', cnt.n, 'var(--bridge)'], ['Qua thời gian', cnt.t, 'var(--bridge)'], ['Kể lại T1, T2', cnt.d, 'var(--bridge)'], ['Nghiệm (loại trùng)', cnt.u, 'var(--ok)']];
    const funnel = rows.map(([name, v, col]) => `<div class="fr"><span>${name}</span><span class="bar"><span style="width:${(v / N) * 100}%;background:${col}"></span></span><b>${v}</b></div>`).join('');
    const [st, sx] = finished ? statusText(run, d, k) : scored ? ['Đang kiểm tra…', `Đã kiểm tra ${nCheck}/${kept} cầu được giữ.`] : ['Chưa chạy', 'Bấm Chạy: máy sẽ chấm điểm và xếp hạng cả bảng, rồi kiểm tra từng cầu phía trên vạch beam.'];
    const bench = lv.bench && finished ? `<p class="src">${[1, 8, 128].includes(k) ? `Số liệu trùng dòng ${esc(lv.bench)} · guided · beam ${k} trong results/tables/search_benchmark.csv.` : `Case ${esc(lv.bench)} trong benchmark có các dòng guided với beam 1, 8 và 128.`}</p>` : '';
    return head + `<div class="solver-cols">
        <section class="card" aria-label="Bảng xếp hạng"><h2>${scored ? `Bảng xếp hạng ${N} cầu` : `${N} cầu chưa chấm điểm`}</h2><p class="src">${scored ? 'Điểm cao ở trên; số là thứ tự kiểm tra. Hai chấm là số cây khớp đúng, thanh tím là độ giống cụm.' : 'Các cầu theo thứ tự sinh.'} Bấm một ô để đặt cầu đó lên cây T1.</p><div class="tiles">${tiles.join('')}</div></section>
        <section class="card" aria-label="Phễu lọc"><h2>Phễu lọc</h2><div class="funnel">${funnel}</div>
          <div class="status" role="status"><h3>${st}</h3>${esc(sx)}</div>${bench}</section>
      </div>${compareCard(d)}`;
  }

  function compareCard(d) {
    const N = d.list.length, k = solver.beam, run = guided(d, k), kept = run.kept.length;
    const s = Math.min(race.step, N), gDone = Math.min(s, kept);
    const exHit = d.exFirst, gHit = firstHit(run.kept);
    const cells = (seq, lim, upto) => seq.map((c, i) => {
      const cut = i === lim && lim < N ? '<i class="cell cutm" title="vạch beam"></i>' : '';
      return `${cut}<i class="${['cell', i < upto ? 's-' + c.res.stage : '', i >= lim ? 'skip' : ''].join(' ')}"></i>`;
    }).join('');
    const exText = `Đã kiểm tra ${s}/${N}` + (exHit && s >= exHit ? ` · gặp nghiệm ở lần thứ ${exHit}` : '') + (s >= N ? ' · xong, chắc chắn' : '');
    const gText = `Đã kiểm tra ${gDone}/${kept}` + (gHit && gDone >= gHit ? ` · gặp nghiệm ở lần thứ ${gHit}` : '') + (gDone >= kept ? (kept < N ? ` · dừng, ${N - kept} cầu bị cắt tỉa` : ' · xong, chắc chắn') : '');
    const beams = [...new Set([1, 3, 8, 128, k])].sort((a, b) => a - b);
    const trs = beams.map((b) => {
      const r = guided(d, b), hit = firstHit(r.kept);
      return `<tr class="${b === k ? 'on' : ''}"><th scope="row">Dẫn đường, beam ${b}</th><td>${r.kept.length}</td><td>${hit || '—'}</td><td>${r.stats.unique}</td><td>${STATUS[r.status]}</td></tr>`;
    }).join('');
    const key = [['s-structure', 'hỏng cấu trúc'], ['s-normal', 'trượt normal'], ['s-displayed', 'sai cây'], ['s-ok', 'nghiệm'], ['', 'chưa kiểm tra'], ['skip', 'cắt tỉa']].map(([c, t]) => `<span><i class="cell ${c}"></i>${t}</span>`).join('');
    return `<section class="card compare" id="compare"><h2>So với vét cạn</h2>
      <p class="sub">Vét cạn (exhaustive.py) không chấm điểm: nó kiểm tra lần lượt cả ${N} cầu theo thứ tự sinh. Bấm Đua để hai máy cùng kiểm tra, mỗi nhịp một cầu.</p>
      <div class="row"><button class="main" data-act="race">${race.timer ? SVG(IC.pause, 'icon', true) + ' Tạm dừng' : SVG(IC.play, 'icon', true) + (s >= N ? ' Đua lại' : ' Đua')}</button><button data-act="raceAll" ${s >= N ? 'disabled' : ''}>Xem kết quả</button><button data-act="raceReset">Làm lại</button></div>
      <div class="lane"><div class="lh"><b>Dẫn đường · beam ${k}</b><span>${gText}</span></div><div class="cells" aria-hidden="true">${cells(run.order, kept, gDone)}</div></div>
      <div class="lane"><div class="lh"><b>Vét cạn</b><span>${exText}</span></div><div class="cells" aria-hidden="true">${cells(d.ex.list, N, s)}</div></div>
      <div class="key">${key}</div>
      <div class="tablewrap"><table class="cmp"><thead><tr><th scope="col">Cách tìm</th><th scope="col">Cầu phải kiểm tra</th><th scope="col">Gặp nghiệm ở lần</th><th scope="col">Nghiệm tìm được</th><th scope="col">Kết luận</th></tr></thead>
        <tbody><tr><th scope="row">Vét cạn</th><td>${N}</td><td>${exHit || '—'}</td><td>${d.ex.stats.unique}</td><td>${STATUS[d.ex.status]}</td></tr>${trs}</tbody></table></div>
      <p class="small">Dẫn đường gặp nghiệm sớm và kiểm tra ít cầu hơn, nhưng chỉ chắc chắn khi beam ≥ ${N}. Vét cạn luôn chắc chắn, đổi lại phải kiểm tra hết.</p></section>`;
  }

  // ---------- actions ----------
  function check() {
    if (tut && TUT[tut.i].wait !== 'check') return nudge('Bấm “Tiếp” trước đã nhé.');
    const d = data(level()), c = current(d);
    if (!c || play.checked[c.k]) return;
    play.checked[c.k] = true;
    play.tickets++;
    gatesFresh = true;
    if (c.res.stage !== 'ok') play.msg = { at: 'gates', kind: 'bad', text: failMsg(d, c) };
    else if (d.same) play.msg = { at: 'gates', kind: 'bad', text: 'Cầu này qua được 4 cổng nhưng thừa: hai cây vốn giống nhau nên không cần cầu lai nào (h = 0).' };
    else win('gates', `Cả 4 cổng đều xanh! Bạn dùng ${play.tickets} vé.`);
    tutEvent('check');
  }

  function compareNote(d) {
    const N = d.list.length;
    if (d.same) return '';
    if (d.sol) return `Máy dẫn đường gặp nghiệm ở lần kiểm tra thứ ${d.solPos}; vét cạn phải kiểm tra ${d.exFirst} cầu mới gặp, và cả ${N} cầu để chắc chắn.`;
    return `Muốn kết luận chắc chắn, cả hai máy đều phải kiểm tra hết ${N} cầu.`;
  }

  function win(at, text) {
    play.msg = { at, kind: 'ok', text };
    if (play.won) return;
    play.won = true;
    const lv = level();
    let stars = play.peek ? 1 : play.tickets <= 1 ? 3 : play.tickets <= 3 ? 2 : 1;
    if (play.hint >= 2) stars = Math.min(stars, 2);
    if (!lv.random) G.stars[lv.id] = Math.max(G.stars[lv.id] || 0, stars);
    pendingWin = { stars, text: (text + ' ' + compareNote(data(lv))).trim() };
    if (!tut) showWin();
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

  function claim(kind) {
    const d = data(level());
    if (kind === 'h0') {
      if (d.same) return win('claims', 'Đúng! Hai cây chỉ khác thứ tự cành, độ dài nhánh và số hỗ trợ; topology có gốc giống nhau nên h = 0. Máy dẫn đường cũng dừng ngay ở bước đầu (found_h0) mà không chấm cầu nào.');
      play.tickets++;
      play.msg = { at: 'claims', kind: 'bad', text: 'Hai cây này khác nhau đấy (tốn 1 vé). So xem mỗi bướm ngồi cạnh ai ở T1 và ở T2.' };
      return;
    }
    if (d.ex.status === 'no_solution') {
      const s = d.ex.stats, N = s.generated;
      return win('claims', `Chính xác! Trong ${N} cầu: ${N - s.structure} hỏng cấu trúc, ${s.structure - s.normal} trượt normal, ${s.normal - s.time} trượt thời gian, ${s.time - s.displayed} không kể lại được T2. Máy dẫn đường chỉ được kết luận no_solution khi beam ≥ ${N}, tức không cắt tỉa cầu nào; beam nhỏ hơn thì nó chỉ báo incomplete. Cần nhiều hơn một cầu lai.`);
    }
    play.tickets++;
    play.msg = { at: 'claims', kind: 'bad', text: d.same ? 'Hai cây giống nhau nên không cần cầu nào cả (tốn 1 vé).' : 'Vẫn có một cầu lai qua được cả 4 cổng (tốn 1 vé). Thử tiếp nhé!' };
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
    if (!play.won && !d.same) {
      play.peek = true;
      play.msg = { at: 'gates', kind: '', text: `Đã đặt cầu ${bridgeShort(d, d.list[k - 1])} từ máy dẫn đường lên cây. Đã xem máy giải nên màn này tối đa 1 sao.` };
    }
  }

  function addRandom() {
    const rnd = Math.random;
    const p = P.randomPuzzle(rnd() < 0.5 ? 4 : 5, rnd, rnd() < 0.25) || P.randomPuzzle(4, rnd, false);
    const k = levels.filter((l) => l.random).length + 1;
    levels.push({ id: 'rand-' + Date.now(), t1: P.canon(p.t1) + ';', t2: P.canon(p.t2) + ';', name: 'Ngẫu nhiên ' + k, src: 'sinh ngẫu nhiên trong trình duyệt', hint: 'Tìm bướm hay nhóm bướm ngồi ở hai chỗ khác nhau trong T1 và T2.', random: true });
    goLevel(levels.length - 1);
  }

  function goLevel(i) { G.lv = i; play = fresh(); solver.step = 0; race.step = 0; stopTimers(); hideWin(); }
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

  const TUT_OK = new Set(['edge', 'check', 'tut', 'tutNext', 'tutBack', 'tutSkip']);
  function act(a) {
    const i = a.indexOf(':');
    const k = i < 0 ? a : a.slice(0, i), arg = i < 0 ? '' : a.slice(i + 1);
    if (tut && !TUT_OK.has(k)) return nudge('Đang hướng dẫn: bấm “Tiếp” hoặc “Bỏ qua” trước nhé.');
    lastAct = a;
    gatesFresh = false;
    const N = data(level()).list.length;
    switch (k) {
      case 'edge': pickEdge(arg); break;
      case 'check': check(); break;
      case 'clear': play.v = play.u = play.order = null; play.msg = null; break;
      case 'hint': play.hint = Math.min(3, play.hint + 1); break;
      case 'claim': claim(arg); break;
      case 'mine': setBridge(data(level()).list[+arg - 1]); play.msg = null; break;
      case 'lv': goLevel(+arg); break;
      case 'rand': addRandom(); break;
      case 'tab': tab = arg; stopTimers(); break;
      case 'next': hideWin(); if (G.lv < levels.length - 1) goLevel(G.lv + 1); else addRandom(); tab = 'play'; lastAct = null; break;
      case 'seeSolver': hideWin(); tab = 'solver'; solver.step = 0; lastAct = null; break;
      case 'beam': setBeam(+arg); break;
      case 'beamDec': setBeam(Math.max(1, Math.min(solver.beam, N) - 1)); break;
      case 'beamInc': setBeam(solver.beam >= N ? solver.beam : solver.beam + 1); break;
      case 'run': runToggle(); break;
      case 'stepOne': solver.step++; break;
      case 'runAll': if (solver.timer) { clearInterval(solver.timer); solver.timer = null; } solver.step = seqLen(); break;
      case 'restart': stopTimers(); solver.step = 0; break;
      case 'race': raceToggle(); break;
      case 'raceAll': if (race.timer) { clearInterval(race.timer); race.timer = null; } race.step = N; break;
      case 'raceReset': if (race.timer) { clearInterval(race.timer); race.timer = null; } race.step = 0; break;
      case 'cand': loadCandidate(+arg); lastAct = null; break;
      case 'tut': tutStart(); return;
      case 'tutNext': tutGo(1); return;
      case 'tutBack': tutGo(-1); return;
      case 'tutSkip': tutEnd(); return;
      default: return;
    }
    render(true);
    if (k === 'check' && !tut) { const el = $('#gatesCard'); if (el) el.scrollIntoView({ block: 'nearest' }); }
    if (k === 'cand') scrollTo(0, 0);
  }

  // ---------- render ----------
  function render(user) {
    const total = LEVELS.reduce((s, l) => s + (G.stars[l.id] || 0), 0);
    $('#starTotal').textContent = `${total}/${LEVELS.length * 3}`;
    document.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.act === 'tab:' + tab)));
    $('#levels').innerHTML = levels.map((l, i) => {
      const n = G.stars[l.id] || 0;
      return `<button class="lvl ${l.random ? 'rand' : ''}" data-act="lv:${i}" ${i === G.lv ? 'aria-current="step"' : ''} aria-label="Màn ${i + 1}: ${esc(l.name)}${n ? `, ${n} sao` : ''}"><span class="num">${i + 1}</span><span class="st">${l.random ? '' : [1, 2, 3].map((s) => STAR(s <= n)).join('')}</span><small>${esc(l.name)}</small></button>`;
    }).join('') + '<button class="lvl rand" data-act="rand" aria-label="Thêm màn ngẫu nhiên"><span class="num">+</span><span class="st"></span><small>Ngẫu nhiên</small></button>';
    $('#view').innerHTML = tab === 'play' ? viewPlay() : viewSolver();
    if (user && lastAct) {
      const el = [...document.querySelectorAll('#view [data-act], #levels [data-act], .tabs [data-act]')].find((x) => x.dataset.act === lastAct);
      if (el) el.focus({ preventScroll: true });
    }
    save();
    if (tut) tutPlace();
  }

  // ---------- tutorial ----------
  const TUT = [
    { text: 'Chào bạn! Mình là Bi. Mỗi màn có hai cây gia phả, T1 và T2, kể hai chuyện họ hàng khác nhau của cùng một đàn bướm. Nếu trong đàn có một con lai thì cả hai chuyện có thể cùng đúng. Mình cùng đi tìm nhé!' },
    { sel: '#boardCard', text: 'Đây là cây T1. Gốc ở dưới, mỗi bướm đậu trên một ngọn cành. Hai bướm chung một cành là họ hàng gần: ở T1, C gần A nhất.' },
    { sel: '#targetCard', text: 'Cây T2 lại nói C gần B nhất. Có thể C là con lai: một phần gen của C đến từ dòng A, một phần từ dòng B.' },
    { sel: '[data-edge="C"]', need: 'C', wait: 'pickV', text: 'Bước 1, chọn con lai: bấm vào cành ngay dưới bướm C. Một chấm hồng tên v sẽ hiện trên cành đó.' },
    { sel: '[data-edge="B"]', need: 'B', wait: 'pickU', text: 'Bước 2, chọn dòng cho gen: bấm cành ngay dưới bướm B. Mũi tên hồng đi từ u (dòng B) tới v (con lai C) gọi là cầu lai.' },
    { sel: '#scoreCard', text: 'Thuật toán dẫn đường chưa kiểm tra vội. Nó chấm điểm trước: bỏ cầu ra cây nào, qua cầu ra cây nào, và hai cây đó giống T1, T2 bao nhiêu. Cầu này kể lại đúng cả 2 cây!' },
    { sel: '#rankLine', text: (d) => { const c = current(d); if (!c) return 'Máy chấm mọi cầu như vậy rồi xếp hạng.'; const t = tiesOf(d, c); return `Máy chấm mọi cầu như vậy rồi xếp hạng. Cầu này đứng hạng ${rankOf(d, c)}/${d.list.length}${t ? `, nhưng còn ${t} cầu khác cùng điểm` : ''}. Điểm cao chỉ là dự đoán, chưa chắc đã đúng.`; } },
    { sel: '[data-act="check"]', wait: 'check', text: 'Bấm Kiểm tra để đưa cầu qua 4 cổng. Mỗi lần kiểm tra tốn 1 vé, càng ít vé càng nhiều sao. Máy dẫn đường cũng chỉ kiểm tra vài cầu điểm cao nhất.' },
    { sel: '#gates', text: 'Mỗi cổng hỏi một câu và ghi rõ vì sao qua hay trượt. Máy kiểm tra từ cổng 1, trượt cổng nào thì dừng ở đó. Bấm “Cách chấm” để xem luật của từng cổng.' },
    { sel: '#claims', text: 'Có màn hai cây vốn giống nhau, có màn không cầu nào đủ. Khi đó hãy bấm một trong hai nút này.' },
    { sel: '[data-act="tab:solver"]', text: 'Tab Máy dẫn đường cho xem máy chấm điểm cả bảng, giữ top k (beam), kiểm tra, rồi đua với thuật toán vét cạn.' },
    { text: 'Xong rồi! Bí thì bấm Gợi ý, quên cách chơi thì bấm Hướng dẫn. Chúc bạn chơi vui!' },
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
    $('#tutText').textContent = typeof s.text === 'function' ? s.text(data(level())) : s.text;
    $('#tutNudge').hidden = true;
    $('#tutDots').innerHTML = TUT.map((_, i) => `<i class="${i === tut.i ? 'on' : ''}"></i>`).join('');
    $('#tutNext').hidden = !!s.wait;
    $('#tutNext').textContent = tut.i === TUT.length - 1 ? 'Chơi thôi' : 'Tiếp';
    $('#tutBack').disabled = tut.i === 0 || !!TUT[tut.i - 1].wait;
    const el = s.sel && document.querySelector(s.sel);
    if (el) el.scrollIntoView({ block: 'center' });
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
    const r = el.getBoundingClientRect(), pad = 8;
    Object.assign(spot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
    let top;
    if (vw < 600) top = r.top + r.height / 2 > vh / 2 ? 12 : vh - bh - 12;
    else {
      top = r.bottom + pad + 14;
      if (top + bh > vh - 12) top = r.top - pad - 14 - bh;
      if (top < 12) top = Math.min(vh - bh - 12, Math.max(12, r.top + 12));
    }
    box.style.top = top + 'px';
    box.style.left = Math.min(vw - bw - 16, Math.max(16, r.left)) + 'px';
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
    G.tutDone = true;
    $('#tut').hidden = true;
    save();
    showWin();
  }

  // ---------- events ----------
  document.addEventListener('click', (e) => {
    if (e.target.id === 'win') { hideWin(); return; }
    const el = e.target.closest('[data-act]');
    if (el && !el.disabled) act(el.dataset.act);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (tut) tutEnd(); else hideWin(); return; }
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

  function start(hot) {
    const saved = (hot && hot.G) || load();
    if (saved) G = { ...G, ...saved, stars: saved.stars || {} };
    if (!(G.lv >= 0 && G.lv < LEVELS.length)) G.lv = 0;
    render(false);
    if (!G.tutDone) tutStart();
  }
  window.claude?.hot?.snapshot?.(() => ({ G: { lv: Math.min(G.lv, LEVELS.length - 1), stars: G.stars, tutDone: G.tutDone } }));
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
