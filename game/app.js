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
  const KEY = 'vuonbuomlai.v3';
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
    for (const v of tnet.nodes) if (ch[v].length) s += `<circle class="knot" ${o.interactive ? `data-fork="${esc([...below[v]].sort().join(','))}" ` : ''}cx="${X(v)}" cy="${Y(v)}" r="${v === tnet.root ? 7 : 5.5}"/>`;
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
  const chips = (set, ref) => (set.size ? [...set].sort().map((x) => `<span class="chip ${ref.has(x) ? 'in' : ''}">${esc(fmtCl(x))}</span>`).join('') : '<span class="chip none">không có nhóm nào</span>');

  // ---------- texts ----------
  function sayText(d, c) {
    if (!play.v) return 'Bấm cành ngay dưới loài bạn nghĩ là con lai, tức loài nhận gen từ hai dòng tổ tiên.';
    if (!play.u) return `Con lai: ${hybName(d, play.v)}. Giờ bấm cành của dòng thứ hai đã cho ${hybName(d, play.v)} gen.`;
    if (!play.checked[c.k]) return `Mũi tên lai: ${donorName(d, play.u)} → ${hybName(d, play.v)}. Xem điểm dẫn đường, thấy hứa hẹn thì bấm Kiểm tra.`;
    if (play.won) return 'Tuyệt vời! Phương án này qua đủ 4 điều kiện.';
    return 'Bấm hai cành khác để thử phương án mới, hoặc chọn lại một phương án trong danh sách đã thử.';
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
      } else out[1] = `${nm(r.treeChild[0])} chỉ còn con là v (con lai), không còn nhánh con thường nào. Luật tree-child cấm điều này.`;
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
    const said = (x) => (x.canon === d.c1 ? ' (= cây thứ nhất)' : x.canon === d.c2 ? ' (= cây thứ hai)' : '');
    const has1 = r.displayed.some((x) => x.canon === d.c1), has2 = r.displayed.some((x) => x.canon === d.c2);
    const miss = [!has1 && 'cây thứ nhất', !has2 && 'cây thứ hai'].filter(Boolean).join(' và ');
    out[3] = `Bỏ mũi tên ra ${old.canon}${said(old)}; theo mũi tên ra ${over.canon}${said(over)}. ` + (miss ? `Thiếu ${miss}${has2 ? '' : ` (cây thứ hai là ${d.c2})`}.` : 'Tái tạo đủ cả hai cây!');
    return out;
  }

  function failMsg(c) {
    const lead = `Trượt điều kiện “${GATE_NAME[c.res.stage]}”.`;
    if (c.score[0] === 2) return `${lead} Phương án này tái tạo đúng cả hai cây mà vẫn trượt: điểm dẫn đường chỉ là dự đoán, bốn điều kiện mới là phán quyết.`;
    return `${lead} Đọc lý do ở điều kiện màu đỏ, rồi thử phương án khác.`;
  }

  // ---------- play view ----------
  function scoreCard(d, c) {
    const head = '<h2>Điểm dẫn đường</h2><p class="sub">Máy dẫn đường chấm điểm mọi phương án trước, rồi chỉ đem những phương án điểm cao nhất đi kiểm tra.</p>';
    if (!c) return `<section class="card" id="scoreCard">${head}<p class="empty">Vẽ một mũi tên lai trên cây thứ nhất để xem điểm của nó.</p></section>`;
    const N = d.list.length, r = rankOf(d, c), ties = tiesOf(d, c);
    const rank = `<p class="rank" id="rankLine">Xếp hạng <b>${r}</b> trong ${N} phương án${ties ? ` · cùng điểm với ${ties} phương án khác` : ''}</p>`;
    const done = play.checked[c.k];
    const btn = `<div class="row checkrow"><button class="main" data-act="check" ${done ? 'disabled' : ''}>${SVG(IC.ticket)} ${done ? 'Đã kiểm tra' : 'Kiểm tra · 1 vé'}</button><span class="src">Xem điểm thì miễn phí, kiểm tra mới tốn vé.</span></div>`;
    if (c.score[0] < 0) return `<section class="card" id="scoreCard">${head}<p class="msg bad">Phương án này làm mạng vẽ sai luật (vòng lặp, hoặc có chỗ tách thiếu nhánh), nên không tái tạo được cây nào: điểm −1, xếp cuối bảng.</p>${rank}${btn}</section>`;
    const over = c.res.displayed.find((x) => x.keep.some(([a, b]) => a === 'u' && b === 'v'));
    const old = c.res.displayed.find((x) => x !== over);
    const badge = (t) => (t.canon === d.c1 ? '<span class="badge ok">= cây thứ nhất</span>' : t.canon === d.c2 ? '<span class="badge ok">= cây thứ hai</span>' : '<span class="badge">khác cả hai</span>');
    const fig = (cap, t) => `<figure><figcaption>${cap} ${badge(t)}</figcaption>${miniTree(t.tree, cap + ': ' + t.canon)}<code>${esc(t.canon)};</code><div class="chips">${chips(P.nontrivialClusters(t.tree), d.cl2)}</div></figure>`;
    const hit = (name, on) => `<span class="hitc ${on ? 'on' : ''}">${SVG(on ? IC.ok : IC.no)}${name}</span>`;
    const shown = new Set(c.res.displayed.map((x) => x.canon));
    return `<section class="card" id="scoreCard">${head}
      <p class="cap">Hai cây được tái tạo <span class="tech">displayed trees</span></p>
      <div class="paths" id="recon">${fig('Bỏ mũi tên', old)}${fig('Theo mũi tên', over)}</div>
      <div class="score" id="scoreLines">
        <div class="sl"><span>① Tái tạo đúng</span><span class="hits">${hit('Cây thứ nhất', shown.has(d.c1))}${hit('Cây thứ hai', shown.has(d.c2))}</span><b>${c.score[0]}/2</b></div>
        <div class="sl"><span>② Giống cây thứ nhất</span><span class="meter"><span style="width:${pct(c.score[2])}%"></span></span><b>${pct(c.score[2])}%</b></div>
        <div class="sl"><span>③ Giống cây thứ hai</span><span class="meter"><span style="width:${pct(c.score[3])}%"></span></span><b>${pct(c.score[3])}%</b></div>
      </div>
      <p class="small">Máy so ① trước, bằng nhau mới so tổng ② + ③. Điểm giống nhau <span class="tech">Jaccard</span> = số nhóm loài chung ÷ số nhóm loài khác nhau của hai cây. Nhóm loài tô xanh là nhóm cũng có trong cây thứ hai.</p>
      ${rank}${btn}</section>`;
  }

  function gatesCard(d, c) {
    const done = c && play.checked[c.k];
    const failAt = done ? (c.res.stage === 'ok' ? 4 : GATES.findIndex((g) => g.key === c.res.stage)) : -1;
    const notes = done ? gateNotes(d, c) : null;
    const items = GATES.map((g, i) => {
      const st = !done ? '' : i < failAt ? 'pass' : i === failAt ? 'fail' : 'skip';
      const res = !done ? '' : st === 'skip' ? 'Không xét: máy đã dừng ở điều kiện trượt phía trên.' : notes[i];
      return `<li class="gate ${st}" style="--i:${i}"><span class="gn">${st === 'pass' ? SVG(IC.ok) : st === 'fail' ? SVG(IC.no) : i + 1}</span>
        <div><div class="gh"><b>${g.name}</b><span class="tech">${g.tech}</span></div><p class="gq">${g.q}</p>${res ? `<p class="gr">${esc(res)}</p>` : ''}
        <details data-rule="${g.key}" ${openRules.has(g.key) ? 'open' : ''}><summary>Cách chấm</summary><p>${g.rule}</p></details></div></li>`;
    }).join('');
    const intro = !c ? 'Vẽ mũi tên lai và xem điểm xong, bấm Kiểm tra để xét 4 điều kiện.' : !done ? 'Phương án này chưa kiểm tra. Bấm “Kiểm tra · 1 vé” ở ô điểm để xem nó qua được mấy điều kiện.' : '';
    const msg = play.msg ? `<p class="msg ${play.msg.kind}" role="status">${esc(play.msg.text)}</p>` : '';
    return `<section class="card" id="gatesCard" aria-label="Bốn điều kiện"><h2>Bốn điều kiện</h2><p class="sub">Máy xét lần lượt từ điều kiện 1; trượt điều kiện nào thì dừng ở đó.</p>
      ${intro ? `<p class="empty">${intro}</p>` : ''}${msg}<ol class="gates ${gatesFresh ? 'fresh' : ''}" id="gates">${items}</ol></section>`;
  }

  function myBoard(d, c) {
    if (!play.scored.length) return '';
    const rows = play.scored.map((k) => d.list[k - 1]).sort((a, b) => P.cmpScore(b, a)).slice(0, 8).map((x) => {
      const st = play.checked[x.k] ? (x.res.stage === 'ok' ? '<span class="pill ok">qua đủ 4 điều kiện</span>' : `<span class="pill bad">trượt: ${GATE_NAME[x.res.stage].toLowerCase()}</span>`) : '<span class="pill">chưa kiểm tra</span>';
      const sc = x.score[0] < 0 ? 'điểm −1' : `đúng ${x.score[0]}/2 cây · giống cây thứ hai ${pct(x.score[3])}%`;
      return `<button class="mrow ${c && c.k === x.k ? 'on' : ''}" data-act="mine:${x.k}" aria-label="Phương án ${esc(bridgeShort(d, x))}, ${sc}"><b>${esc(bridgeShort(d, x))}</b><span class="ms">${sc}</span>${st}</button>`;
    }).join('');
    return `<section class="card" id="myBoard"><h2>Phương án bạn đã thử</h2><p class="sub">Xếp theo điểm, cao ở trên; mỗi dòng ghi u → v. Máy dẫn đường cũng kiểm tra từ trên xuống như vậy. Bấm một dòng để vẽ lại phương án đó.</p><div class="mlist">${rows}</div></section>`;
  }

  const RULES = `<section class="card rules" id="rules"><h2>Luật chơi</h2><ol>
    <li><b>Mục tiêu:</b> vẽ một mũi tên lai để mạng tái tạo được cả cây thứ nhất lẫn cây thứ hai.</li>
    <li><b>Cách vẽ:</b> bấm cành của con lai (v), rồi bấm cành của dòng cho gen (u).</li>
    <li><b>Xem điểm:</b> miễn phí. Mỗi phương án được chấm điểm và xếp hạng ngay.</li>
    <li><b>Kiểm tra:</b> tốn 1 vé. Phương án phải qua đủ 4 điều kiện mới thắng.</li>
    <li><b>Sao:</b> thắng với 1 vé được 3 sao, 2–3 vé được 2 sao, nhiều hơn được 1 sao. Từ gợi ý thứ hai trở đi tối đa 2 sao; lấy phương án từ Máy dẫn đường chỉ được 1 sao.</li>
  </ol></section>`;

  function viewPlay() {
    const lv = level(), d = data(lv);
    const c = current(d);
    const hl = new Set();
    if (d.sol && play.hint >= 2) hl.add(edgeId(d.sol.e2));
    if (d.sol && play.hint >= 3) hl.add(edgeId(d.sol.e1));
    const stage = !play.v ? 1 : !play.u ? 2 : !play.checked[c.k] ? 3 : 4;
    const steps = ['Chọn con lai (v)', 'Chọn dòng cho gen (u)', 'Xem điểm', 'Kiểm tra'].map((t, i) => {
      const isDone = i + 1 < stage || (play.won && stage === 4);
      return `<div class="step ${i + 1 === stage && !isDone ? 'now' : isDone ? 'done' : ''}"><b>${isDone ? SVG(IC.ok) : i + 1}</b><span>${t}</span></div>`;
    }).join('');
    const hint = play.hint ? `<p class="hintbox">${SVG(IC.bulb)}<span>${esc(hintText(lv, d))}</span></p>` : '';
    return `<div class="steps">${steps}</div>
      <div class="cols">
        <div class="col">
          <section class="card board" id="boardCard" aria-label="Cây thứ nhất">
            <div class="bh"><h2>Cây thứ nhất · màn ${G.lv + 1}: ${esc(lv.name)}</h2><span class="tagline">${SVG(IC.ticket)} Vé đã dùng: ${play.tickets}</span></div>
            <div class="say"><svg class="mini-bi" viewBox="-28 -26 56 50" aria-hidden="true"><use href="#bfly" x="-28" y="-26" width="56" height="50" style="--w1:#F9A8D4;--w2:#FFFFFF"/></svg><p>${esc(sayText(d, c))}</p></div>
            ${hint}
            ${garden(d.tnet, { interactive: true, pick: play, hl, party: play.won, aria: 'Cây thứ nhất. Bấm vào cành để vẽ mũi tên lai.' })}
            <div class="chips" id="boardChips">Nhóm loài của cây thứ nhất: ${chips(d.cl1, d.cl2)}</div>
            <p class="legend"><span><i class="lg v">v</i>con lai nhận gen</span><span><i class="lg u">u</i>dòng cho gen</span><span><i class="lg ar"></i>mũi tên lai u → v</span></p>
            <div class="row"><button data-act="clear" ${play.v ? '' : 'disabled'}>Xóa mũi tên</button><button data-act="hint">${SVG(IC.bulb)} Gợi ý${play.hint ? ` (${play.hint}/3)` : ''}</button></div>
            <p class="src">Nguồn: ${esc(lv.src)}</p>
          </section>
          ${myBoard(d, c)}
          ${RULES}
        </div>
        <div class="col">
          <section class="card mini" id="targetCard" aria-label="Cây thứ hai"><h2>Cây thứ hai (mục tiêu)</h2>${miniTree(d.t2, 'Cây thứ hai: ' + d.c2)}<code>${esc(lv.t2)}</code><div class="chips">Nhóm loài: ${chips(d.cl2, d.cl2)}</div></section>
          ${scoreCard(d, c)}
          ${gatesCard(d, c)}
        </div>
      </div>`;
  }

  // ---------- solver view: guided search, with exhaustive search as the baseline ----------
  function statusText(run, d, k) {
    const s = run.stats, N = s.generated;
    if (run.status === 'found_h1') return ['Tìm thấy lời giải, chắc chắn (found_h1)', `Giữ lại cả ${N} phương án (k = ${k} ≥ ${N}) nên không loại bỏ phương án nào: kết quả chắc chắn. Còn ${s.unique} mạng sau khi bỏ trùng.`];
    if (run.status === 'no_solution') return ['Không có lời giải (no_solution)', `Đã giữ và kiểm tra đủ cả ${N} phương án mà không phương án nào qua 4 điều kiện: chắc chắn không có mạng một mũi tên lai nào thỏa.`];
    if (s.unique) return ['Có lời giải nhưng chưa kiểm tra hết (incomplete)', `Gặp lời giải ở lần kiểm tra thứ ${firstHit(run.kept)}. Nhưng ${s.pruned} phương án điểm thấp đã bị loại bỏ, nên chưa chắc đã thấy mọi lời giải.`];
    if (d.sol) return ['Bỏ sót lời giải: chưa kiểm tra hết (incomplete)', `Lời giải thật đứng thứ ${d.solPos} trong bảng xếp hạng, nằm dưới vạch giữ lại k = ${k}. Tăng k lên ít nhất ${d.solPos} để máy gặp nó.`];
    return ['Chưa kiểm tra hết (incomplete)', `Không thấy lời giải trong ${run.kept.length} phương án được giữ, nhưng ${s.pruned} phương án bị loại bỏ chưa xét, nên chưa được nói là không có.`];
  }

  const scoreBar = (c) => (c.score[0] < 0 ? '<span class="sc bad">điểm −1</span>' : `<span class="sc"><i class="${c.score[0] > 0 ? 'on' : ''}"></i><i class="${c.score[0] > 1 ? 'on' : ''}"></i><span class="sb"><span style="width:${c.score[1] / 20}%"></span></span></span>`);

  function viewSolver() {
    const lv = level(), d = data(lv), N = d.list.length, k = solver.beam;
    const title = `<h2>Máy dẫn đường · màn ${G.lv + 1}: ${esc(lv.name)}</h2>`;
    if (d.same) return `<section class="card">${title}<p class="msg ok">Hai cây giống nhau nên máy dừng ngay ở bước đầu (found_h0): không cần mũi tên lai nào.</p></section>`;
    const run = guided(d, k), kept = run.kept.length;
    const step = Math.min(solver.step, 1 + kept), scored = step >= 1, nCheck = Math.max(0, step - 1);
    const finished = step >= 1 + kept;
    const phase = !scored ? 0 : finished ? 4 : 3;
    const pipe = [['Sinh phương án', `${N} phương án lai trên cây thứ nhất`], ['Chấm điểm', 'tái tạo đúng, rồi điểm giống nhau'], ['Giữ lại k', k >= N ? `giữ cả ${N} phương án` : `giữ ${kept}, loại bỏ ${N - kept}`], ['Kiểm tra 4 điều kiện', `chỉ ${kept} phương án được giữ`]]
      .map(([a, b], i) => `<li class="${i < phase ? 'done' : i === phase ? 'now' : ''}"><b>${i + 1}. ${a}</b><small>${b}</small></li>`).join('');
    const head = `<section class="card">${title}
      <p class="sub">Đây là thuật toán chính của bài: tìm kiếm dẫn đường theo cấu trúc <span class="tech">structure-guided search, guided.py</span>. Máy không kiểm tra lần lượt mọi phương án. Nó chấm điểm từng phương án bằng hai cây được tái tạo, xếp hạng, rồi chỉ kiểm tra k phương án điểm cao nhất.</p>
      <ol class="pipe">${pipe}</ol>
      <div class="row ctl"><span class="lbl">Số phương án được giữ lại k <span class="tech">beam width</span></span><div class="stepper"><button data-act="beamDec" aria-label="Giảm k">−</button><b aria-live="polite">${k}</b><button data-act="beamInc" aria-label="Tăng k">+</button></div>
        <div class="seg" role="group" aria-label="Giá trị k có sẵn">${[1, 3, 8, 128].map((b) => `<button data-act="beam:${b}" aria-pressed="${k === b}">${b}</button>`).join('')}</div><span class="src">Benchmark của bài dùng k = 1, 8 và 128.</span></div>
      <div class="row" style="margin-top:12px">
        <button class="main" data-act="run">${solver.timer ? SVG(IC.pause, 'icon', true) + ' Tạm dừng' : SVG(IC.play, 'icon', true) + (finished ? ' Chạy lại' : ' Chạy')}</button>
        <button data-act="stepOne" ${finished ? 'disabled' : ''}>Từng bước</button><button data-act="runAll" ${finished ? 'disabled' : ''}>Xem kết quả</button><button data-act="restart">Làm lại</button></div></section>`;

    const mine = current(d);
    const tiles = [];
    (scored ? run.order : run.list).forEach((c, i) => {
      if (scored && i === kept && kept < N) tiles.push(`<div class="cut" role="separator">Vạch giữ lại k = ${k}: ${N - kept} phương án bên dưới bị loại bỏ, máy không kiểm tra</div>`);
      const isKept = scored && i < kept, isDone = isKept && i < nCheck, pruned = scored && !isKept;
      const lab = !scored ? 'chưa chấm' : isDone ? (c.res.stage === 'ok' && !c.unique ? 'trùng' : STAGE_LABEL[c.res.stage]) : isKept ? 'chờ kiểm tra' : 'bị loại bỏ';
      const cls = ['tile', isDone ? 's-' + c.res.stage : '', pruned ? 'skip' : '', isDone && i === nCheck - 1 ? 'cur' : '', mine && mine.k === c.k ? 'mine' : ''].join(' ');
      const same = c.e1[0] === c.e2[0] && c.e1[1] === c.e2[1];
      tiles.push(`<button class="${cls}" data-act="cand:${c.k}" aria-label="${scored ? 'Hạng ' + (i + 1) : 'Phương án ' + c.k}: u ${esc(edgeShort(d, edgeId(c.e1)))}, v ${esc(edgeShort(d, edgeId(c.e2)))}, ${lab}"><b>${scored ? i + 1 : '#' + c.k}</b><span>${esc(bridgeShort(d, c))}${same ? ' (cùng cành)' : ''}</span>${scored ? scoreBar(c) : ''}<span class="r">${lab}</span></button>`);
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
    const rows = [['Sinh ra', N, 'var(--violet)'], ['Chấm điểm', scored ? N : 0, 'var(--violet)'], ['Giữ lại (k)', scored ? kept : 0, 'var(--violet)'], ['Đã kiểm tra', nCheck, 'var(--bridge)'], ['Vẽ đúng luật', cnt.s, 'var(--bridge)'], ['Cấu trúc hợp lệ', cnt.n, 'var(--bridge)'], ['Đúng thời gian', cnt.t, 'var(--bridge)'], ['Tái tạo đúng hai cây', cnt.d, 'var(--bridge)'], ['Lời giải (bỏ trùng)', cnt.u, 'var(--ok)']];
    const funnel = rows.map(([name, v, col]) => `<div class="fr"><span>${name}</span><span class="bar"><span style="width:${(v / N) * 100}%;background:${col}"></span></span><b>${v}</b></div>`).join('');
    const [st, sx] = finished ? statusText(run, d, k) : scored ? ['Đang kiểm tra…', `Đã kiểm tra ${nCheck}/${kept} phương án được giữ.`] : ['Chưa chạy', 'Bấm Chạy: máy sẽ chấm điểm và xếp hạng cả bảng, rồi kiểm tra từng phương án phía trên vạch giữ lại.'];
    const bench = lv.bench && finished ? `<p class="src">${[1, 8, 128].includes(k) ? `Số liệu trùng dòng ${esc(lv.bench)} · guided · beam ${k} trong results/tables/search_benchmark.csv.` : `Case ${esc(lv.bench)} trong benchmark có các dòng guided với k = 1, 8 và 128.`}</p>` : '';
    return head + `<div class="solver-cols">
        <section class="card" aria-label="Bảng xếp hạng"><h2>${scored ? `Bảng xếp hạng ${N} phương án` : `${N} phương án chưa chấm điểm`}</h2><p class="src">${scored ? 'Điểm cao ở trên; số là thứ tự kiểm tra. Hai chấm là số cây tái tạo đúng, thanh tím là điểm giống nhau.' : 'Các phương án theo thứ tự sinh.'} Bấm một ô để vẽ phương án đó lên cây thứ nhất.</p><div class="tiles">${tiles.join('')}</div></section>
        <section class="card" aria-label="Phễu lọc"><h2>Phễu lọc</h2><div class="funnel">${funnel}</div>
          <div class="status" role="status"><h3>${st}</h3>${esc(sx)}</div>${bench}</section>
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
    return `<section class="card compare" id="compare"><h2>So với vét cạn</h2>
      <p class="sub">Vét cạn <span class="tech">exhaustive search, exhaustive.py</span> không chấm điểm: nó kiểm tra lần lượt cả ${N} phương án theo thứ tự sinh. Bấm Đua để hai máy cùng kiểm tra, mỗi nhịp một phương án.</p>
      <div class="row"><button class="main" data-act="race">${race.timer ? SVG(IC.pause, 'icon', true) + ' Tạm dừng' : SVG(IC.play, 'icon', true) + (s >= N ? ' Đua lại' : ' Đua')}</button><button data-act="raceAll" ${s >= N ? 'disabled' : ''}>Xem kết quả</button><button data-act="raceReset">Làm lại</button></div>
      <div class="lane"><div class="lh"><b>Máy dẫn đường · giữ ${k}</b><span>${gText}</span></div><div class="cells" aria-hidden="true">${cells(run.order, kept, gDone)}</div></div>
      <div class="lane"><div class="lh"><b>Vét cạn</b><span>${exText}</span></div><div class="cells" aria-hidden="true">${cells(d.ex.list, N, s)}</div></div>
      <div class="key">${key}</div>
      <div class="tablewrap"><table class="cmp"><thead><tr><th scope="col">Cách tìm</th><th scope="col">Phương án phải kiểm tra</th><th scope="col">Gặp lời giải ở lần</th><th scope="col">Lời giải tìm được</th><th scope="col">Kết luận</th></tr></thead>
        <tbody><tr><th scope="row">Vét cạn</th><td>${N}</td><td>${exHit || '—'}</td><td>${d.ex.stats.unique}</td><td>${STATUS[d.ex.status]}</td></tr>${trs}</tbody></table></div>
      <p class="small">Máy dẫn đường gặp lời giải sớm và kiểm tra ít hơn, nhưng chỉ chắc chắn khi giữ lại đủ ${N} phương án. Vét cạn luôn chắc chắn, đổi lại phải kiểm tra hết.</p></section>`;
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
      case 'tutNext': if (!TUT[tut.i].wait) tutGo(1); return;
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

  // ---------- tutorial: read the tree, draw the arrow, scoring, conditions, rules ----------
  const CHAP = ['Đọc cây gia phả', 'Vẽ mũi tên lai', 'Máy chấm điểm', 'Bốn điều kiện', 'Luật chơi'];
  const TUT = [
    { ch: 0, text: 'Chào bạn! Mình là Bi. Mình sẽ dẫn bạn đi từng bước: đọc cây gia phả, vẽ một mũi tên lai, xem máy dẫn đường chấm điểm, rồi kiểm tra. Chỉ mất khoảng hai phút thôi.' },
    { ch: 0, sel: '#boardCard', text: 'Đây là cây thứ nhất: cây gia phả của ba loài bướm A, B, C. Hãy đọc từ dưới lên như một cái cây thật: gốc ở dưới, các cành tách dần, mỗi ngọn cành có một loài bướm đang sống ngày nay.' },
    { ch: 0, sel: '[data-fork="A,B,C"]', text: 'Đây là gốc: tổ tiên xa nhất, chung của cả A, B và C. Đi từ gốc lên ngọn là đi từ quá khứ tới hôm nay.' },
    { ch: 0, sel: '[data-fork="A,C"]', text: 'Chỗ cành tách đôi này là tổ tiên chung gần nhất của A và C. Hai loài mọc ra từ cùng một cành là họ hàng gần. Vậy theo cây thứ nhất, C gần A hơn gần B.' },
    { ch: 0, sel: '#boardChips', text: 'Các loài cùng mọc ra từ một cành gọi là một nhóm loài. Cây thứ nhất có nhóm loài {A, C}. Không tính từng loài lẻ và cả đàn, vì cây nào cũng có những nhóm đó.' },
    { ch: 0, sel: '#targetCard', text: 'Đây là cây thứ hai, cũng của A, B, C nhưng dựng từ một đoạn gen khác. Ở đây C lại đi cùng B: nhóm loài là {B, C}. Hai cây kể hai chuyện họ hàng khác nhau!' },
    { ch: 0, text: 'Vì sao hai cây khác nhau? Có thể C là con lai: tổ tiên của C nhận gen từ hai dòng, nên đoạn gen này giống A, đoạn gen kia giống B. Nhiệm vụ của bạn là vẽ một mũi tên lai để một sơ đồ duy nhất kể được cả hai chuyện.' },
    { ch: 1, sel: '[data-edge="C"]', need: 'C', wait: 'pickV', text: 'Bước 1, chọn con lai: bấm vào cành ngay dưới bướm C. Chấm hồng v sẽ hiện ra, đánh dấu chỗ con lai nhận thêm gen.' },
    { ch: 1, sel: '[data-edge="B"]', need: 'B', wait: 'pickU', text: 'Bước 2, chọn dòng cho gen: bấm vào cành ngay dưới bướm B. Chấm tím u sẽ hiện ra trên cành đó.' },
    { ch: 1, sel: '#boardCard', text: 'Mũi tên hồng đi từ u tới v là mũi tên lai: gen chảy từ dòng của B sang C. Cây có thêm mũi tên lai gọi là mạng phát sinh. Mỗi cách chọn hai cành là một phương án lai; với 3 loài có 30 phương án.' },
    { ch: 2, sel: '#recon', text: 'Một mạng có mũi tên lai tái tạo được hai cây. Bỏ mũi tên đi thì C ở lại với A: ra cây thứ nhất. Đi theo mũi tên thì C sang với B. Đó là hai cây được tái tạo.' },
    { ch: 2, sel: '#scoreLines', text: 'Máy dẫn đường chấm điểm phương án. ① Hai cây được tái tạo có đúng là cây thứ nhất và cây thứ hai không. ② ③ Điểm giống nhau: số nhóm loài chung chia cho số nhóm loài khác nhau. Phương án này đúng cả hai cây, giống 100%!' },
    { ch: 2, sel: '#rankLine', text: (d) => { const c = current(d), N = d.list.length; if (!c) return `Máy chấm cả ${N} phương án như vậy rồi xếp hạng.`; const t = tiesOf(d, c); return `Máy chấm cả ${N} phương án như vậy rồi xếp hạng. Phương án của bạn đứng hạng ${rankOf(d, c)}/${N}${t ? `, nhưng còn ${t} phương án khác cùng điểm` : ''}. Điểm cao mới chỉ là dự đoán, chưa chắc đã đúng.`; } },
    { ch: 2, sel: '[data-act="check"]', wait: 'check', text: 'Máy không kiểm tra kỹ mọi phương án. Nó chỉ giữ lại vài phương án điểm cao nhất, còn lại bị loại bỏ. Bấm Kiểm tra để kiểm tra phương án này. Mỗi lần kiểm tra tốn 1 vé.' },
    { ch: 3, sel: '#gates', text: 'Phương án phải qua 4 điều kiện, xét lần lượt từ trên xuống: vẽ đúng luật, cấu trúc hợp lệ, đúng thời gian, tái tạo đúng hai cây. Trượt điều kiện nào thì máy dừng ngay ở đó.' },
    { ch: 3, sel: '#gates .gate', text: 'Mỗi điều kiện có một câu hỏi, và dòng chữ bên dưới giải thích vì sao phương án của bạn qua hay trượt. Bấm “Cách chấm” để xem luật đầy đủ. Chữ nhỏ màu tím là tên gốc trong bài. Lần này cả 4 điều kiện đều xanh!' },
    { ch: 4, sel: '#rules', text: 'Đây là luật chơi. Mỗi màn có một mũi tên lai đúng; hãy tìm nó với càng ít vé càng tốt. Thắng với 1 vé được 3 sao, 2–3 vé được 2 sao, nhiều hơn được 1 sao.' },
    { ch: 4, sel: '#myBoard', text: 'Các phương án bạn đã thử được xếp ở đây theo điểm, giống cách máy xếp hàng. Mẹo: xem điểm thì miễn phí, nên hãy thử vài phương án rồi kiểm tra cái điểm cao trước.' },
    { ch: 4, sel: '[data-act="hint"]', text: 'Bí thì bấm Gợi ý. Gợi ý đầu tiên chỉ là một câu nhắc. Từ gợi ý thứ hai, cành đúng sẽ nhấp nháy, nhưng màn đó chỉ còn tối đa 2 sao.' },
    { ch: 4, sel: '[data-act="tab:solver"]', text: 'Tab Máy dẫn đường cho xem máy tự làm cả quá trình: chấm điểm 30 phương án, giữ lại vài cái, kiểm tra, rồi đua với cách vét cạn (kiểm tra hết từng cái một).' },
    { ch: 4, sel: '#glossary', text: 'Quên một từ? Cuối trang có Từ điển nhỏ giải thích mọi từ trong game, kèm tên gốc trong bài.' },
    { ch: 4, text: 'Xong rồi! Bấm “Chơi thôi” để nhận sao màn 1, rồi sang màn tiếp. Muốn xem lại hướng dẫn thì bấm nút Hướng dẫn ở trên cùng.' },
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
  // Web fonts and late layout shift the page under the spotlight; place it again when they settle.
  if (window.ResizeObserver) new ResizeObserver(() => tutPlace()).observe(document.body);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => tutPlace());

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
