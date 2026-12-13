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
    { id: 'demo', t1: '((A,C),B);', t2: '(A,(B,C));', name: 'C đổi bạn', bench: 'demo-normal', src: 'data/simulated/one_reticulation_3taxa', hint: 'Ở T1, C ngồi cạnh A. Ở T2, C ngồi cạnh B. Cho C bay qua cầu sang B.' },
    { id: 'twins', t1: '(A,(B,C));', t2: '((C:0.3,B:0.2)95:0.1,A:0.4);', name: 'Sinh đôi', src: 'tests/fixtures/tree_a.nwk và tree_a_reordered.nwk', hint: 'Hai cây chỉ khác thứ tự cành, độ dài nhánh và con số hỗ trợ. Topology có gốc có khác không?' },
    { id: 'swap', t1: '(A,(B,C));', t2: '(B,(A,C));', name: 'A hay B?', src: 'tests/fixtures/tree_a.nwk và tree_b.nwk', hint: 'Ở T2, A và C thành một đôi. Bướm nào cần bay sang ai?' },
    { id: 'flip', t1: '(A,(B,C));', t2: '((A,B),C);', name: 'Lật bộ ba', src: 'cặp cây của case general-regression trong benchmark, chơi ở lớp normal', hint: 'Ở T2, A và B thành đôi còn C đứng riêng.' },
    { id: 'four', t1: '(((A,C),B),D);', t2: '((A,B),(C,D));', name: 'Bốn bướm', src: 'ví dụ dựng tay', hint: 'Bỏ bướm C đi thì hai cây giống hệt nhau. Vậy C cần bay đi đâu?' },
    { id: 'neg', t1: '(((A,B),C),D);', t2: '(((B,C),D),A);', name: 'Bẫy đường tắt', bench: 'normal-negative', src: 'case normal-negative trong results/tables/search_benchmark.csv', hint: 'Muốn A đứng ngoài cùng như T2, cầu phải xuất phát từ thân cây. Thử xem cổng normal nói gì.' },
    { id: 'flock', t1: '(((A,(D,E)),B),C);', t2: '((A,B),(C,(D,E)));', name: 'Cả đàn bay', src: 'ví dụ dựng tay', hint: 'Nhánh bay qua cầu có thể là cả một nhóm: thử cành ngay dưới cụm D và E.' },
    { id: 'cross', t1: '((A,B),(C,D));', t2: '((A,C),(B,D));', name: 'Chéo cánh', src: 'ví dụ dựng tay', hint: 'Có bướm hay nhóm bướm nào mà bỏ đi thì hai cây giống nhau không?' },
  ];
  const levels = [...LEVELS];

  const SVG = (inner, cls = 'icon', fill) => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"${fill ? ' style="fill:currentColor;stroke:none"' : ''}>${inner}</svg>`;
  const IC = {
    blocks: '<rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/><rect x="8" y="3" width="8" height="8" rx="2"/>',
    fork: '<path d="M12 21v-8M12 13L6 6M12 13l6-7"/><circle cx="6" cy="4.5" r="1.8"/><circle cx="18" cy="4.5" r="1.8"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
    eye: '<path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    no: '<path d="M6 6l12 12M18 6L6 18"/>',
    dash: '<path d="M7 12h10"/>',
    play: '<path d="M8 5v14l11-7z"/>',
    pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>',
  };
  const STAR = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" style="fill:${on ? 'var(--gold)' : 'var(--line)'}"/></svg>`;
  const GATES = [
    { key: 'structure', name: 'Cấu trúc', icon: IC.blocks },
    { key: 'normal', name: 'Normal', icon: IC.fork },
    { key: 'time', name: 'Thời gian', icon: IC.clock },
    { key: 'displayed', name: 'Biểu diễn', icon: IC.eye },
  ];
  const STAGE_LABEL = { structure: 'trượt cấu trúc', normal: 'trượt normal', time: 'trượt thời gian', displayed: 'sai cây', ok: 'nghiệm' };

  // ---------- state ----------
  const KEY = 'vuonbuomlai.v1';
  let G = { lv: 0, stars: {}, tutDone: false };
  let tab = 'play';
  const fresh = () => ({ v: null, u: null, order: null, tries: 0, hint: 0, msg: null, won: false, peek: false });
  let play = fresh();
  const solver = { algo: 'ex', beam: 8, step: 0, timer: null };
  let lastAct = null, gatesFresh = false, pendingWin = null, tut = null;
  const cache = new Map();

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ lv: Math.min(G.lv, LEVELS.length - 1), stars: G.stars, tutDone: G.tutDone })); } catch (e) { /* storage unavailable */ } };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };

  const level = () => levels[G.lv];

  function data(lv) {
    if (cache.has(lv.id)) return cache.get(lv.id);
    const t1 = P.parseNewick(lv.t1), t2 = P.parseNewick(lv.t2);
    const c1 = P.canon(t1), c2 = P.canon(t2);
    const { tnet, list } = P.enumerateCandidates(t1);
    for (const c of list) c.res = P.checkCandidate(c.net, c1, c2);
    const d = { t1, t2, c1, c2, tnet, list, ex: P.exhaustiveSearch(t1, t2), same: c1 === c2, g: {} };
    cache.set(lv.id, d);
    return d;
  }
  const guided = (d, beam) => d.g[beam] || (d.g[beam] = P.guidedSearch(d.t1, d.t2, beam));

  // ---------- edges and names ----------
  const edgeId = (e) => (e[0] === P.STEM ? P.STEM : e[1]);
  function under(net, v) {
    const { ch } = P.adj(net);
    const out = [v];
    for (let i = 0; i < out.length; i++) out.push(...ch[out[i]]);
    return [...new Set(out.filter((x) => net.labels[x] !== undefined).map((x) => net.labels[x]))].sort();
  }
  const edgeName = (d, c) => (c === P.STEM ? 'thân cây' : 'cành dưới ' + under(d.tnet, c).join(', '));
  const edgeShort = (d, c) => (c === P.STEM ? 'thân' : under(d.tnet, c).join(''));
  function edgeOf(d, c) {
    if (c === P.STEM) return [P.STEM, d.tnet.root];
    return [P.adj(d.tnet).pa[c][0], c];
  }
  function findCand(d, v, u, order) {
    const e1 = edgeOf(d, u), e2 = edgeOf(d, v);
    return d.list.find((c) => c.e1[0] === e1[0] && c.e1[1] === e1[1] && c.e2[0] === e2[0] && c.e2[1] === e2[1] && (u !== v || c.order === (order || 'u_above_v')));
  }
  const current = (d) => (play.v && play.u ? findCand(d, play.v, play.u, play.order) : null);
  function nodeName(net, v) {
    if (v === 'u' || v === 'v') return 'đỉnh ' + v;
    if (v === net.root) return 'gốc';
    if (net.labels[v] !== undefined) return 'bướm ' + net.labels[v];
    return 'điểm rẽ của ' + under(net, v).join(', ');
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

  // ---------- play view ----------
  function stepText(d) {
    if (!play.v) return 'Bấm một cành để chọn nhánh sẽ bay qua cầu. Chỗ đó thành đỉnh lai v.';
    if (!play.u) return `Nhánh bay: ${edgeName(d, play.v)}. Giờ bấm cành của bố mẹ thứ hai, đỉnh u.`;
    return `Cầu u → v nối ${edgeName(d, play.u)} sang ${edgeName(d, play.v)}. Bấm cành khác để bắc cầu mới.`;
  }

  function hintText(lv, d) {
    const sol = d.ex.solutions[0];
    if (play.hint === 1 || d.same && play.hint) return lv.hint;
    if (!sol) return play.hint === 2 ? `Máy vét cạn sẽ thử ${d.list.length} cách đặt cầu. Bắc thử vài cầu và xem cổng nào luôn chặn lại.` : 'Gợi ý cuối: không có cầu nào qua đủ cả 4 cổng.';
    if (play.hint === 2) return `Nhánh bay qua cầu là ${edgeName(d, edgeId(sol.e2))}. Cành đó đang nhấp nháy.`;
    return `Cầu đúng nối ${edgeName(d, edgeId(sol.e1))} sang ${edgeName(d, edgeId(sol.e2))}.`;
  }

  function explain(d, c) {
    const r = c.res, net = c.net;
    if (r.stage === 'structure') {
      if (c.e1[0] === c.e2[0] && c.e1[1] === c.e2[1]) return 'Hai đầu cầu nằm trên cùng một cành, nên mạng không còn nhị phân hoặc có vòng. Hãy chọn hai cành khác nhau.';
      if (r.probs.some((p) => p.code === 'cycle' || p.code === 'root')) return 'Cầu này chạy ngược từ con cháu lên tổ tiên của chính nó, tạo thành vòng lặp. Mạng phải không có chu trình.';
      return r.probs[0].msg;
    }
    if (r.stage === 'normal') {
      if (r.shortcuts.length) {
        const [a, b] = r.shortcuts[0];
        if (b === 'v') return `Một bố mẹ của đỉnh lai v (${nodeName(net, a)}) lại là tổ tiên của bố mẹ còn lại, nên cạnh ${a === 'u' ? 'u' : 'cũ'} → v thành đường tắt. Bướm không thể lai với tổ tiên của chính mình!`;
        return `Có cạnh tắt: từ ${nodeName(net, a)} đã có một đường khác đi tới ${nodeName(net, b)}. Mạng normal không cho phép điều này.`;
      }
      return `${nodeName(net, r.treeChild[0])} chỉ còn con là đỉnh lai, vi phạm điều kiện tree-child.`;
    }
    if (r.stage === 'time') return 'Hai bố mẹ của đỉnh lai v phải sống cùng lúc, nhưng ở đây một bên là tổ tiên của bên kia. Bướm không thể lai với tổ tiên của chính mình!';
    if (r.stage === 'displayed') {
      const t = r.displayed.find((x) => x.keep.some(([a, b]) => a === 'u' && b === 'v'));
      return `Đi qua cầu ra cây ${t.canon}; nhưng T2 là ${d.c2}; Thử cành khác nhé.`;
    }
    return '';
  }

  function viewPlay() {
    const lv = level(), d = data(lv);
    const cur = current(d);
    const sol = d.ex.solutions[0];
    const hl = new Set();
    if (sol && play.hint >= 2) hl.add(edgeId(sol.e2));
    if (sol && play.hint >= 3) hl.add(edgeId(sol.e1));
    const stage = !play.v ? 1 : !play.u ? 2 : 3;
    const steps = ['Chọn nhánh bay (v)', 'Chọn bố mẹ thứ hai (u)', 'Qua 4 cổng'].map((t, i) => `<div class="step ${i + 1 === stage ? 'now' : i + 1 < stage ? 'done' : ''}"><b>${i + 1 < stage ? SVG(IC.ok) : i + 1}</b><span>${t}</span></div>`).join('');
    const say = play.hint ? hintText(lv, d) : stepText(d);
    const failAt = cur ? (cur.res.stage === 'ok' ? 4 : GATES.findIndex((g) => g.key === cur.res.stage)) : -1;
    const gates = GATES.map((g, i) => {
      const st = !cur ? '' : i < failAt ? 'pass' : i === failAt ? 'fail' : 'skip';
      return `<div class="gate ${st}" style="--i:${i}"><span class="gi">${SVG(g.icon, 'icon gi')}</span>${g.name}<span class="gs">${st === 'pass' ? SVG(IC.ok) : st === 'fail' ? SVG(IC.no) : st === 'skip' ? SVG(IC.dash) : ''}</span></div>`;
    }).join('');
    let paths = '<p class="empty">Bắc cầu xong, hai con đường sẽ hiện ở đây.</p>';
    if (cur && cur.res.displayed) {
      const over = cur.res.displayed.find((x) => x.keep.some(([a, b]) => a === 'u' && b === 'v'));
      const old = cur.res.displayed.find((x) => x !== over);
      const badge = (t) => (t.canon === d.c2 ? '<span class="badge ok">= T2</span>' : t.canon === d.c1 ? '<span class="badge">= T1</span>' : '<span class="badge">khác T2</span>');
      const sim = Math.round(P.jaccard(P.nontrivialClusters(d.t2), P.nontrivialClusters(over.tree)) * 100);
      paths = `<div class="paths" id="paths">
        <figure><figcaption>Bỏ cầu ${badge(old)}</figcaption>${miniTree(old.tree, 'Cây khi bỏ cầu: ' + old.canon)}<code>${esc(old.canon)};</code></figure>
        <figure><figcaption>Qua cầu ${badge(over)}</figcaption>${miniTree(over.tree, 'Cây khi đi qua cầu: ' + over.canon)}<code>${esc(over.canon)};</code>
        <div class="meter" title="Độ giống cụm loài với T2"><span style="width:${sim}%"></span></div><small>Giống T2 ${sim}% (độ giống cụm mà tìm kiếm dẫn đường dùng)</small></figure></div>`;
    } else if (cur) paths = '<p class="empty" id="paths">Cầu này làm hỏng cấu trúc nên chưa có đường nào để đi.</p>';
    if (!paths.includes('id="paths"')) paths = paths.replace('<p class="empty"', '<p class="empty" id="paths"');
    const msg = play.msg ? `<p class="msg ${play.msg.kind}" role="status">${esc(play.msg.text)}</p>` : '<p class="msg" role="status">Chưa có cầu nào. Hãy bấm hai cành trên cây T1.</p>';
    return `<div class="steps">${steps}</div>
      <div class="cols">
        <div class="right">
        <section class="card board" id="boardCard" aria-label="Cây T1">
          <div class="bh"><h2>Cây T1 · màn ${G.lv + 1}: ${esc(lv.name)}</h2><span class="tagline">Đang bắc: ${play.v ? 'v ' + esc(edgeShort(d, play.v)) : '…'}${play.u ? ' ← u ' + esc(edgeShort(d, play.u)) : ''}</span></div>
          <div class="say"><svg class="mini-bi" viewBox="-28 -26 56 50" aria-hidden="true"><use href="#bfly" x="-28" y="-26" width="56" height="50" style="--w1:#F9A8D4;--w2:#FFFFFF"/></svg><p>${esc(say)}</p></div>
          ${garden(d.tnet, { interactive: true, pick: play, hl, party: play.won, aria: 'Cây T1. Bấm vào cành để bắc cầu lai.' })}
          <div class="row"><button data-act="clear" ${play.v ? '' : 'disabled'}>Xóa cầu</button><button data-act="hint">Gợi ý${play.hint ? ` (${play.hint}/3)` : ''}</button><span class="src">Lượt thử: ${play.tries}</span></div>
          <p class="src">Nguồn: ${esc(lv.src)}</p>
        </section>
        <section class="card claims" id="claims"><h2>Không cần bắc cầu?</h2><p>Khi hai cây vốn giống nhau, hoặc khi một cầu lai không thể làm cả hai cây cùng đúng.</p>
            <div class="row"><button data-act="claim:h0">Hai cây giống nhau</button><button data-act="claim:none">Một cầu là không đủ</button></div></section>
        </div>
        <div class="right">
          <section class="card mini" id="targetCard" aria-label="Cây T2 mục tiêu"><h2>Cây T2 mục tiêu</h2>${miniTree(d.t2, 'Cây T2: ' + d.c2)}<code>${esc(lv.t2)}</code></section>
          <section class="card" aria-label="Kết quả kiểm tra"><h2>Bốn cổng kiểm tra</h2>
            <div class="gates ${gatesFresh ? 'fresh' : ''}" id="gates">${gates}</div>${msg}${paths}</section>
        </div>
      </div>`;
  }

  // ---------- solver view ----------
  function statusText(run, d) {
    const s = run.stats;
    if (run.status === 'found_h1') return ['Tìm thấy nghiệm, h = 1', `${s.unique} mạng sau khi loại trùng. ${solver.algo === 'ex' ? `Vét cạn đã xét đủ cả ${s.generated} ứng viên nên kết quả chắc chắn.` : `Beam ${solver.beam} giữ đủ mọi ứng viên nên kết quả cũng chắc chắn.`}`];
    if (run.status === 'no_solution') return ['Không có nghiệm (no_solution)', `Đã xét đủ ${s.generated} ứng viên, không cái nào qua cả 4 cổng. Kết luận chắc chắn trong lớp mạng normal, nhất quán thời gian, h ≤ 1.`];
    const missed = d.ex.status === 'found_h1' && !s.unique;
    return ['Chưa chắc chắn (incomplete)', `Đã cắt tỉa ${s.pruned} ứng viên điểm thấp. ${s.unique ? 'Vẫn tìm được nghiệm, nhưng không chứng minh được là đã xét đủ.' : missed ? 'Nghiệm thật nằm trong phần bị cắt tỉa nên máy bỏ sót. Thử tăng beam.' : 'Không thấy nghiệm, nhưng chưa xét hết nên chưa được kết luận là không có.'}`];
  }

  function viewSolver() {
    const lv = level(), d = data(lv);
    const head = `<section class="card"><h2>Máy giải · màn ${G.lv + 1}: ${esc(lv.name)}</h2>
      <p class="algo-note"><b>Vét cạn</b> sinh mọi cách đặt cầu u → v trên cây T1 (mọi cặp cành, kể cả thân cây), rồi đưa từng ứng viên qua 4 cổng. <b>Dẫn đường</b> chấm điểm trước: số cây khớp chính xác, rồi độ giống cụm loài với T1 và T2; nó chỉ kiểm tra k ứng viên điểm cao nhất (beam).</p>
      <div class="row" style="margin-top:12px"><div class="seg" role="group" aria-label="Thuật toán">
        <button data-act="algo:ex" aria-pressed="${solver.algo === 'ex'}">Vét cạn</button><button data-act="algo:guided" aria-pressed="${solver.algo === 'guided'}">Dẫn đường</button></div>
        ${solver.algo === 'guided' ? `<div class="seg" role="group" aria-label="Beam">${[1, 4, 8, 128].map((b) => `<button data-act="beam:${b}" aria-pressed="${solver.beam === b}">beam ${b}</button>`).join('')}</div>` : ''}
      </div>`;
    if (d.same) return head + '<p class="msg ok">Hai cây cùng topology có gốc, nên cả hai thuật toán dừng ngay ở bước đầu: trạng thái found_h0, h = 0, không sinh ứng viên nào.</p></section>';
    const run = solver.algo === 'ex' ? d.ex : guided(d, solver.beam);
    const seq = solver.algo === 'ex' ? run.list : run.kept;
    const order = solver.algo === 'ex' ? run.list : run.order;
    const step = Math.min(solver.step, seq.length);
    const done = seq.slice(0, step);
    const doneK = new Set(done.map((c) => c.k)), keptK = new Set(seq.map((c) => c.k));
    const mine = current(d);
    const cnt = { s: 0, n: 0, t: 0, d: 0, u: 0 };
    const rank = { structure: 0, normal: 1, time: 2, displayed: 3, ok: 4 };
    for (const c of done) {
      const r = rank[c.res.stage];
      if (r >= 1) cnt.s++;
      if (r >= 2) cnt.n++;
      if (r >= 3) cnt.t++;
      if (r === 4) { cnt.d++; if (c.unique) cnt.u++; }
    }
    const gen = run.stats.generated;
    const rows = [['Sinh ra', gen], ...(solver.algo === 'guided' ? [['Được xét (top k)', seq.length]] : []), ['Đã xét', step], ['Qua cấu trúc', cnt.s], ['Qua normal', cnt.n], ['Qua thời gian', cnt.t], ['Kể được T1 và T2', cnt.d], ['Nghiệm (loại trùng)', cnt.u]];
    const funnel = rows.map(([name, v], i) => `<div class="fr"><span>${name}</span><span class="bar"><span style="width:${gen ? (v / gen) * 100 : 0}%;background:${i === rows.length - 1 ? 'var(--ok)' : i < 2 ? 'var(--violet)' : 'var(--bridge)'}"></span></span><b>${v}</b></div>`).join('');
    const tiles = order.map((c) => {
      const isDone = doneK.has(c.k), skip = solver.algo === 'guided' && !keptK.has(c.k);
      const cls = ['tile', isDone ? 's-' + c.res.stage : '', skip ? 'skip' : '', done[done.length - 1] === c ? 'cur' : '', mine && mine.k === c.k ? 'mine' : ''].join(' ');
      const same = c.e1[0] === c.e2[0] && c.e1[1] === c.e2[1];
      const lab = isDone ? (c.res.stage === 'ok' && !c.unique ? 'trùng' : STAGE_LABEL[c.res.stage]) : skip ? 'bỏ qua' : 'chờ';
      const sc = solver.algo === 'guided' ? `<span class="sc"><span style="width:${Math.max(0, c.score[1]) / 20}%"></span></span>` : '';
      return `<button class="${cls}" data-act="cand:${c.k}" aria-label="Ứng viên ${c.k}: v ${esc(edgeName(d, edgeId(c.e2)))}, u ${esc(edgeName(d, edgeId(c.e1)))}, ${lab}"><b>#${c.k}</b><span>v ${esc(edgeShort(d, edgeId(c.e2)))} · u ${esc(edgeShort(d, edgeId(c.e1)))}${same ? ' (cùng cành)' : ''}</span>${sc}<span class="r">${lab}</span></button>`;
    }).join('');
    const finished = step >= seq.length;
    const [st, sx] = finished ? statusText(run, d) : ['Đang chạy…', `Đã xét ${step}/${seq.length} ứng viên.`];
    const bench = lv.bench && finished ? `<p class="src">Số ứng viên và kết quả trùng với dòng ${esc(lv.bench)} trong results/tables/search_benchmark.csv.</p>` : '';
    return head + `<div class="row" style="margin-top:12px">
        <button class="main" data-act="run">${solver.timer ? SVG(IC.pause, 'icon', true) + ' Tạm dừng' : SVG(IC.play, 'icon', true) + (finished ? ' Chạy lại' : ' Chạy')}</button>
        <button data-act="stepOne" ${finished ? 'disabled' : ''}>Từng bước</button><button data-act="runAll" ${finished ? 'disabled' : ''}>Xem kết quả</button><button data-act="restart">Làm lại</button></div></section>
      <div class="solver-cols">
        <section class="card" aria-label="Các ứng viên"><h2>${gen} ứng viên ${solver.algo === 'guided' ? '(xếp theo điểm, thanh tím là điểm)' : '(theo thứ tự sinh)'}</h2><p class="src">Bấm một ô để đặt cầu đó lên cây T1.</p><div class="tiles">${tiles}</div></section>
        <section class="card" aria-label="Phễu lọc"><h2>Phễu lọc</h2><div class="funnel">${funnel}</div>
          <div class="status" role="status"><h3>${st}</h3>${esc(sx)}</div>${bench}</section>
      </div>`;
  }

  // ---------- actions ----------
  function judge() {
    const d = data(level());
    const c = current(d);
    gatesFresh = true;
    if (c.res.stage !== 'ok') { play.msg = { kind: 'bad', text: explain(d, c) }; return; }
    if (d.same) { play.msg = { kind: 'bad', text: 'Cầu này qua được 4 cổng nhưng thừa: hai cây vốn giống nhau nên không cần cầu lai nào (h = 0).' }; return; }
    win('Cả 4 cổng đều xanh! Mạng normal, nhất quán thời gian và kể được cả T1 lẫn T2.');
  }

  function win(text) {
    play.msg = { kind: 'ok', text };
    if (play.won) return;
    play.won = true;
    const lv = level();
    let stars = play.peek ? 1 : play.tries <= 1 ? 3 : play.tries <= 3 ? 2 : 1;
    if (play.hint >= 2) stars = Math.min(stars, 2);
    if (!lv.random) G.stars[lv.id] = Math.max(G.stars[lv.id] || 0, stars);
    const d = data(lv);
    const n = d.same ? 'Máy dừng ngay vì hai cây giống nhau.' : `Bạn thử ${play.tries} lần; máy vét cạn xét ${d.list.length} ứng viên.`;
    pendingWin = { stars, text: text + ' ' + n };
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
      if (d.same) return win('Đúng! Hai cây chỉ khác thứ tự cành, độ dài nhánh và số hỗ trợ. Topology có gốc giống nhau nên h = 0.');
      play.tries++;
      play.msg = { kind: 'bad', text: 'Hai cây này khác nhau đấy. So xem mỗi bướm ngồi cạnh ai ở T1 và ở T2.' };
      return;
    }
    if (d.ex.status === 'no_solution') {
      const s = d.ex.stats;
      return win(`Chính xác! Máy vét cạn thử cả ${s.generated} ứng viên: ${s.generated - s.structure} trượt cấu trúc, ${s.structure - s.normal} trượt normal, ${s.normal - s.time} trượt thời gian, ${s.time - s.displayed} không kể được cả hai cây. Cần nhiều hơn một cầu lai, nằm ngoài mô hình h ≤ 1.`);
    }
    play.tries++;
    play.msg = { kind: 'bad', text: d.same ? 'Hai cây giống nhau nên không cần cầu nào cả.' : 'Vẫn có một cầu lai qua được cả 4 cổng. Thử tiếp nhé!' };
  }

  function pickEdge(c) {
    if (tut) {
      const s = TUT[tut.i];
      if (!s.need) return nudge('Bấm “Tiếp” trước đã nhé.');
      if (c !== s.need) return nudge(`Ối, đó là cành khác. Hãy bấm cành ngay dưới bướm ${s.need}.`);
    }
    if (!play.v || play.u) { play.v = c; play.u = null; play.order = null; play.msg = null; tutEvent('pickV'); return; }
    play.u = c;
    play.order = c === play.v ? 'u_above_v' : null;
    play.tries++;
    judge();
    tutEvent('pickU');
  }

  function loadCandidate(k) {
    const d = data(level());
    const c = d.list[k - 1];
    play.v = edgeId(c.e2); play.u = edgeId(c.e1); play.order = c.order; play.peek = true;
    stopTimer();
    tab = 'play';
    judge();
  }

  function addRandom() {
    const rnd = Math.random;
    const p = P.randomPuzzle(rnd() < 0.5 ? 4 : 5, rnd, rnd() < 0.25) || P.randomPuzzle(4, rnd, false);
    const k = levels.filter((l) => l.random).length + 1;
    levels.push({ id: 'rand-' + Date.now(), t1: P.canon(p.t1) + ';', t2: P.canon(p.t2) + ';', name: 'Ngẫu nhiên ' + k, src: 'sinh ngẫu nhiên trong trình duyệt', hint: 'Tìm bướm hay nhóm bướm ngồi ở hai chỗ khác nhau trong T1 và T2.', random: true });
    goLevel(levels.length - 1);
  }

  function goLevel(i) { G.lv = i; play = fresh(); solver.step = 0; stopTimer(); hideWin(); }
  function stopTimer() { if (solver.timer) { clearInterval(solver.timer); solver.timer = null; } }
  function seqLen() {
    const d = data(level());
    if (d.same) return 0;
    return solver.algo === 'ex' ? d.ex.list.length : guided(d, solver.beam).kept.length;
  }
  function runToggle() {
    if (solver.timer) return stopTimer();
    if (solver.step >= seqLen()) solver.step = 0;
    solver.timer = setInterval(() => {
      solver.step++;
      if (solver.step >= seqLen()) stopTimer();
      render(false);
    }, 280);
  }

  function act(a) {
    const i = a.indexOf(':');
    const k = i < 0 ? a : a.slice(0, i), arg = i < 0 ? '' : a.slice(i + 1);
    lastAct = a;
    gatesFresh = false;
    switch (k) {
      case 'edge': pickEdge(arg); break;
      case 'clear': play.v = play.u = play.order = null; play.msg = null; break;
      case 'hint': play.hint = Math.min(3, play.hint + 1); break;
      case 'claim': claim(arg); break;
      case 'lv': if (tut) tutEnd(); goLevel(+arg); break;
      case 'rand': if (tut) tutEnd(); addRandom(); break;
      case 'tab': if (tut && arg === 'solver') tutEnd(); tab = arg; stopTimer(); break;
      case 'next': hideWin(); if (G.lv < levels.length - 1) goLevel(G.lv + 1); else addRandom(); tab = 'play'; lastAct = null; break;
      case 'seeSolver': hideWin(); tab = 'solver'; solver.step = 0; lastAct = null; break;
      case 'algo': solver.algo = arg; solver.step = 0; stopTimer(); break;
      case 'beam': solver.beam = +arg; solver.step = 0; stopTimer(); break;
      case 'run': runToggle(); break;
      case 'stepOne': solver.step++; break;
      case 'runAll': stopTimer(); solver.step = seqLen(); break;
      case 'restart': stopTimer(); solver.step = 0; break;
      case 'cand': loadCandidate(+arg); lastAct = null; break;
      case 'tut': tutStart(); return;
      case 'tutNext': tutGo(1); return;
      case 'tutBack': tutGo(-1); return;
      case 'tutSkip': tutEnd(); return;
      default: return;
    }
    render(true);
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
    { text: 'Chào bạn! Mình là Bi. Nhà bướm có hai cuốn gia phả, tức hai cây gen, kể hai chuyện khác nhau. Cùng xem một lần lai có giải thích được cả hai không nhé!' },
    { sel: '#boardCard', text: 'Đây là cây T1. Gốc ở dưới, mỗi bướm đậu trên một ngọn cành. Bướm C đang chung cành với A.' },
    { sel: '#targetCard', text: 'Còn cây T2 lại nói C là họ hàng gần của B. Mục tiêu: làm cho cây T1 kể được cả chuyện của T2.' },
    { sel: '[data-edge="C"]', need: 'C', wait: 'pickV', text: 'Bước 1: bấm vào cành ngay dưới bướm C. Đây là nhánh sẽ bay qua cầu, gọi là đỉnh lai v.' },
    { sel: '[data-edge="B"]', need: 'B', wait: 'pickU', text: 'Bước 2: bấm cành ngay dưới bướm B. Đây là bố mẹ thứ hai, đỉnh u. Cầu lai sẽ nối u sang v.' },
    { sel: '#gates', text: 'Cầu được kiểm tra qua 4 cổng, đúng thứ tự của thuật toán vét cạn: cấu trúc, normal, thời gian, biểu diễn. Cả 4 xanh là thắng!' },
    { sel: '#paths', text: 'Mạng có cầu kể được hai chuyện: bỏ cầu thì ra T1, đi qua cầu thì C dời sang cạnh B, đúng như T2.' },
    { sel: '#claims', text: 'Có màn hai cây vốn giống nhau, có màn một cầu là không đủ. Khi đó hãy dùng hai nút này.' },
    { sel: '[data-act="tab:solver"]', text: 'Tò mò máy tính giải ra sao? Tab Máy giải cho xem vét cạn và tìm kiếm dẫn đường chạy từng bước.' },
    { text: 'Xong rồi! Bí thì bấm Gợi ý, muốn xem lại thì bấm Hướng dẫn. Chúc bạn chơi vui!' },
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
    $('#tutText').textContent = s.text;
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
