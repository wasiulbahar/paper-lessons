/* Part III widgets (attention, §3.2): softLookup, fig2left, sdpaStepper, dkVariance, saturation, matrixForm, dotVsAdd, maskViz, fig2right,
   multiHead, headCost, threeUses. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;
  const mat = function (parent, M, o) { // a small numeric matrix as a table; o: {rows, cols, hi(i,j), fmt, title, neg: '−∞' cells}
    o = o || {}; const wrap = el('div', { style: 'display:inline-block;vertical-align:top;margin:4px 10px 4px 0' }, parent);
    if (o.title) el('div', { html: o.title, style: 'font:600 12px var(--font-ui);margin-bottom:2px' }, wrap);
    const t = el('table', { class: 'mtab', style: 'font:12px var(--font-mono)' }, wrap);
    if (o.cols) { const h = el('tr', null, t); el('th', { text: '' }, h); o.cols.forEach(function (c) { el('th', { text: c }, h); }); }
    M.forEach(function (r, i) {
      const tr = el('tr', null, t); if (o.cols || o.rows) el('th', { text: o.rows ? o.rows[i] : '' }, tr);
      r.forEach(function (v, j) { const td = el('td', { class: 'num', text: v === -Infinity ? '−∞' : (o.fmt || function (x) { return U.f(x); })(v) }, tr); if (o.hi && o.hi(i, j)) td.style.background = 'var(--accent-soft)'; if (o.heat) td.style.background = U.rgba('#b4532a', Math.max(0, Math.min(1, v)) * 0.8); });
    });
    return wrap;
  };
  U.mat = mat;

  // Ch. 15: a soft dictionary lookup in 2-D
  W.softLookup = function (host) {
    Book.head(host, 'A soft dictionary lookup', 'Four stored items, each with a key (a point) and a value (a number: here, a made-up price). Move the query. Its dot product with each key, times the sharpness, goes through a softmax; the answer is the weighted average of the values.');
    const K = [{ n: 'apple', k: [1.5, 0.4], v: 2 }, { n: 'cherry', k: [1.2, 1.1], v: 10 }, { n: 'bread', k: [-1.0, 1.0], v: 3 }, { n: 'cheese', k: [-1.2, -0.8], v: 15 }];
    const q = [1.2, 0.2]; let sharp = 1.5;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'query x', -2, 2, 0.05, q[0], function (v) { q[0] = v; draw(); }, function (v) { return v.toFixed(2); });
    Book.slider(ctr, 'query y', -2, 2, 0.05, q[1], function (v) { q[1] = v; draw(); }, function (v) { return v.toFixed(2); });
    Book.slider(ctr, 'sharpness', 0, 6, 0.1, sharp, function (v) { sharp = v; draw(); }, function (v) { return v.toFixed(1); });
    const g = el('div', { class: 'grid2' }, host), a = el('div', null, g), b = el('div', null, g), out = U.out(host);
    function draw() {
      const s = K.map(function (x) { return sharp * TF.dot(q, x.k); }), al = TF.softmax(s), o = al.reduce(function (t, w, j) { return t + w * K[j].v; }, 0);
      a.innerHTML = ''; const svg = U.svg(a, 240, 240), X = function (x) { return 120 + x * 50; }, Y = function (y) { return 120 - y * 50; };
      Book.svg('line', { x1: 10, x2: 230, y1: 120, y2: 120, stroke: 'var(--line)' }, svg); Book.svg('line', { x1: 120, x2: 120, y1: 10, y2: 230, stroke: 'var(--line)' }, svg);
      K.forEach(function (x, j) { Book.svg('circle', { cx: X(x.k[0]), cy: Y(x.k[1]), r: 5 + 14 * al[j], fill: U.rgba('#2b6cb0', 0.25 + 0.6 * al[j]), stroke: C.blue }, svg); U.text(svg, X(x.k[0]), Y(x.k[1]) - 12 - 10 * al[j], x.n + ' (' + x.v + ')', { s: 11 }); });
      U.arrow(svg, 120, 120, X(q[0]), Y(q[1]), { color: C.orange, w: 3 }); U.text(svg, X(q[0]) + 10, Y(q[1]) + 14, 'q', { c: C.orange, b: true });
      U.hbars(b, K.map(function (x, j) { return { label: x.n + '  α=' + al[j].toFixed(2), value: al[j], note: al[j].toFixed(2) + ' × ' + x.v, color: C.blue }; }), { labelW: 120, max: 1, width: 320, rowH: 26 });
      out.innerHTML = 'Output = ' + al.map(function (w, j) { return w.toFixed(2) + '×' + K[j].v; }).join(' + ') + ' = <b>' + U.f(o) + '</b>. With sharpness 0 every weight is ¼ and the answer is the plain average ' + U.f((2 + 10 + 3 + 15) / 4) + '; with large sharpness it becomes the value of the single best-matching key.';
    }
    draw();
  };

  // Figure 2 (left), redrawn; click a box for its role
  W.fig2left = function (host) {
    Book.head(host, 'Figure 2 (left), redrawn: scaled dot-product attention', 'The paper’s recipe, bottom to top. Click a box to see what it does and the formula piece it computes.');
    const boxes = [
      { t: 'MatMul', y: 210, c: '#c7b8ea', d: 'Q Kᵀ: the dot product of every query with every key (n_q × n_k scores).' },
      { t: 'Scale', y: 170, c: '#f6eaa3', d: '÷ √d_k: keeps the scores’ spread near 1 whatever the dimension (Chapter 17).' },
      { t: 'Mask (opt.)', y: 130, c: '#f3b6c8', d: 'Adds −∞ to forbidden pairs (future positions in the decoder, padding). Optional: the encoder’s self-attention only masks padding.' },
      { t: 'SoftMax', y: 90, c: '#bfe3c4', d: 'Row by row: turns each query’s scores into weights that add up to 1.' },
      { t: 'MatMul', y: 50, c: '#c7b8ea', d: '· V: each query’s weights mix the value vectors.' }];
    let cur = 0;
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      box.innerHTML = ''; const svg = U.svg(box, 360, 290, 300);
      boxes.forEach(function (b, i) {
        const r = U.box(svg, 110, b.y, 120, 26, { fill: b.c, stroke: i === cur ? '#b4532a' : '#555', sw: i === cur ? 3 : 1.2, t: b.t, c: '#222', b: true });
        r.style.cursor = 'pointer'; r.addEventListener('click', function () { cur = i; draw(); });
        if (i < boxes.length - 1) U.arrow(svg, 170, b.y, 170, boxes[i + 1].y + 26, { w: 1.4 });
      });
      U.arrow(svg, 170, 50, 170, 18, { w: 1.4 });
      [['Q', 140], ['K', 200]].forEach(function (p) { U.text(svg, p[1], 278, p[0], { b: true }); U.arrow(svg, p[1], 264, p[1], 238, { w: 1.4 }); });
      U.text(svg, 280, 278, 'V', { b: true }); Book.svg('polyline', { points: '280,264 280,63 236,63', fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.4 }, svg); U.arrow(svg, 240, 63, 232, 63, { w: 1.4 });
      out.innerHTML = '<b>' + boxes[cur].t + '</b>: ' + boxes[cur].d;
    }
    draw();
  };

  // Ch. 16: Eq. 1 step by step on 3 × 4 matrices
  W.sdpaStepper = function (host) {
    Book.head(host, 'Eq. (1), one box at a time', 'Three tokens with hand-picked queries, keys and values (d_k = d_v = 4). Step through MatMul → Scale → Mask → SoftMax → MatMul. Switch the causal mask on to see the decoder’s version.');
    const Q = [[1, 0, 1, 0], [0, 2, 0, 1], [1, 1, 1, 1]], K = [[1, 1, 0, 0], [0, 1, 1, 0], [1, 0, 0, 2]], V = [[1, 0, 0, 0], [0, 10, 0, 0], [0, 0, 100, 0]];
    let st = 0, causal = false;
    const names = ['inputs', '① Q Kᵀ', '② ÷ √d_k', '③ mask', '④ softmax (rows)', '⑤ · V'];
    const ctr = el('div', { class: 'controls' }, host);
    Book.button(ctr, '◂ Back', function () { st = Math.max(0, st - 1); draw(); });
    Book.button(ctr, 'Step ▸', function () { st = Math.min(5, st + 1); draw(); });
    const cb = el('input', { type: 'checkbox' }, el('label', { text: 'causal mask ' }, ctr)); cb.addEventListener('change', function () { causal = cb.checked; draw(); });
    const box = el('div', { class: 'scroll-x' }, host), out = U.out(host);
    const tok = ['t1', 't2', 't3'];
    function draw() {
      const r = TF.attend(Q, K, V, { mask: causal ? 'causal' : 'none' }); box.innerHTML = '';
      el('div', { html: '<b>' + names[st] + '</b>', style: 'font:13px var(--font-ui);margin-bottom:4px' }, box);
      if (st === 0) { mat(box, Q, { title: 'Q', rows: tok, fmt: String }); mat(box, K, { title: 'K', rows: tok, fmt: String }); mat(box, V, { title: 'V', rows: tok, fmt: String }); out.innerHTML = 'Each row is one token. V’s rows are chosen so the output shows the mix: 1 unit of token 1, 10 of token 2, 100 of token 3.'; return; }
      if (st >= 1) mat(box, r.S, { title: 'Q Kᵀ', rows: tok, cols: ['k1', 'k2', 'k3'], fmt: function (x) { return U.f(x, 0); } });
      if (st >= 2) mat(box, r.Ss, { title: '÷ √4 = ÷ 2', rows: tok, cols: ['k1', 'k2', 'k3'] });
      if (st >= 3) mat(box, r.M, { title: causal ? '+ causal mask' : 'mask (none)', rows: tok, cols: ['k1', 'k2', 'k3'] });
      if (st >= 4) mat(box, r.A, { title: 'weights α', rows: tok, cols: ['k1', 'k2', 'k3'], fmt: function (x) { return x.toFixed(3); }, heat: true });
      if (st >= 5) mat(box, r.O, { title: 'output α V', rows: tok, fmt: function (x) { return x.toFixed(2); } });
      const msg = ['', 'Entry (1, 3) is q₁·k₃ = 1×1 + 0×0 + 1×0 + 0×2 = 1. Row 2 shows that q₂ matches k₁ and k₂ (both 2) and k₃ (1).', 'd_k = 4, so every score is halved.', causal ? 'Everything above the diagonal is −∞: token 1 may only look at itself, token 2 at tokens 1–2.' : 'No mask: every score survives (the encoder’s case).', 'Each row now sums to 1: ' + r.A.map(function (a) { return a.reduce(function (s, v) { return s + v; }, 0).toFixed(3); }).join(', ') + '.', 'Row 3 = ' + r.A[2][0].toFixed(3) + '·v₁ + ' + r.A[2][1].toFixed(3) + '·v₂ + ' + r.A[2][2].toFixed(3) + '·v₃ = (' + r.O[2].map(function (x) { return x.toFixed(2); }).join(', ') + '). Because v₁, v₂, v₃ sit in different columns (sizes 1, 10, 100), you can read each token’s share straight off the output.'];
      out.innerHTML = msg[st];
    }
    draw();
  };

  // Ch. 17: variance of q·k grows with d_k (footnote 4)
  W.dkVariance = function (host) {
    Book.head(host, 'The spread of a dot product grows with d_k', 'Each draw makes two random vectors q and k (every number from a normal distribution, mean 0, variance 1) and computes q·k. Histograms of 2,000 draws: raw (grey) and divided by √d_k (orange).');
    let dk = 64, seed = 1;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'd_k', 1, 512, 1, dk, function (v) { dk = v; draw(); });
    Book.button(ctr, 'New draws', function () { seed++; draw(); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      const r = TF.rng(seed * 97 + 3), N = 2000, raw = [];
      for (let t = 0; t < N; t++) { let s = 0; for (let i = 0; i < dk; i++) s += r.normal() * r.normal(); raw.push(s); }
      const sc = raw.map(function (x) { return x / Math.sqrt(dk); });
      const v = function (a) { const m = a.reduce(function (s, x) { return s + x; }, 0) / a.length; return a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / a.length; };
      const lim = Math.max(4, 3.5 * Math.sqrt(dk)), bins = 41, hist = function (a) { const h = new Array(bins).fill(0); a.forEach(function (x) { const k = Math.floor((x + lim) / (2 * lim) * bins); if (k >= 0 && k < bins) h[k]++; }); return h.map(function (c, k) { return [-lim + (k + 0.5) * 2 * lim / bins, c / N]; }); };
      U.lines(box, [{ name: 'q·k', color: C.grey, points: hist(raw), marker: 'none' }, { name: 'q·k / √d_k', color: C.orange, points: hist(sc), marker: 'none' }], { xmin: -lim, xmax: lim, ymin: 0, xticks: [-lim, -lim / 2, 0, lim / 2, lim].map(function (x) { return +x.toFixed(0); }), xlabel: 'value', ylabel: 'share of draws', height: 230, ydec: 2 });
      out.innerHTML = 'Measured variance of q·k: <b>' + U.f(v(raw), 1) + '</b> (footnote 4 predicts d_k = ' + dk + '). After ÷ √d_k: <b>' + U.f(v(sc)) + '</b> (predicted 1). Typical raw size √d_k = ' + U.f(Math.sqrt(dk), 1) + '; at the paper’s d_k = 64 that is 8.';
    }
    draw();
  };

  // Ch. 17: softmax saturation and its gradient, scaled versus unscaled
  W.saturation = function (host) {
    Book.head(host, 'Large scores freeze the softmax', 'One random query against 10 random keys, many times over, for each d_k. Plotted: the average largest attention weight (left) and the average size of the softmax’s gradient (right), without (grey) and with (orange) the ÷ √d_k. A weight near 1 with a gradient near 0 is a frozen softmax.');
    const box = el('div', { class: 'grid2' }, host), a = el('div', null, box), b = el('div', null, box), out = U.out(host);
    const dks = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512];
    const r = TF.rng(5), stat = dks.map(function (dk) {
      let mxU = 0, mxS = 0, gU = 0, gS = 0; const T = 60;
      for (let t = 0; t < T; t++) {
        const q = [], K = []; for (let i = 0; i < dk; i++) q.push(r.normal()); for (let j = 0; j < 10; j++) { const k = []; for (let i = 0; i < dk; i++) k.push(r.normal()); K.push(k); }
        const z = K.map(function (k) { return TF.dot(q, k); });
        [[1, 0], [1 / Math.sqrt(dk), 1]].forEach(function (cfg) {
          const p = TF.softmax(z.map(function (x) { return x * cfg[0]; }));
          let jac = 0; for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { const d = (i === j ? p[i] : 0) - p[i] * p[j]; jac += d * d; }
          if (cfg[1]) { mxS += Math.max.apply(null, p); gS += Math.sqrt(jac); } else { mxU += Math.max.apply(null, p); gU += Math.sqrt(jac); }
        });
      }
      return { dk: dk, mxU: mxU / T, mxS: mxS / T, gU: gU / T, gS: gS / T };
    });
    const X = function (s) { return Math.log2(s.dk); };
    U.lines(a, [{ name: 'unscaled', color: C.grey, points: stat.map(function (s) { return [X(s), s.mxU]; }) }, { name: '÷ √d_k', color: C.orange, points: stat.map(function (s) { return [X(s), s.mxS]; }) }], { ymin: 0, ymax: 1, xticks: [0, 3, 6, 9], xfmt: function (v) { return Math.pow(2, v); }, xlabel: 'd_k', ylabel: 'largest weight', height: 220, ydec: 1 });
    U.lines(b, [{ name: 'unscaled', color: C.grey, points: stat.map(function (s) { return [X(s), s.gU]; }) }, { name: '÷ √d_k', color: C.orange, points: stat.map(function (s) { return [X(s), s.gS]; }) }], { ymin: 0, xticks: [0, 3, 6, 9], xfmt: function (v) { return Math.pow(2, v); }, xlabel: 'd_k', ylabel: 'gradient size ‖∂α/∂z‖', height: 220, ydec: 2 });
    const s64 = stat[6];
    out.innerHTML = 'At d_k = 64: unscaled, the largest weight averages <b>' + s64.mxU.toFixed(2) + '</b> and the gradient size <b>' + s64.gU.toFixed(3) + '</b>; scaled, <b>' + s64.mxS.toFixed(2) + '</b> and <b>' + s64.gS.toFixed(3) + '</b>. The gradient size is the Frobenius norm of the softmax’s Jacobian, ∂α_i/∂z_j = α_i(δ_ij − α_j). Random vectors, not a trained model.';
  };

  // Ch. 18: row view vs matrix view
  W.matrixForm = function (host) {
    Book.head(host, 'One row per query, one matrix for all', 'Click an output row. Only that row of Q is used, together with all of K and V. Since no row needs another, all rows can be computed at the same time.');
    const n = 4, Q = [[1, 0, 1], [0, 1, 1], [1, 1, 0], [0, 0, 1]], K = [[1, 1, 0], [0, 1, 0], [1, 0, 1], [0, 1, 1]], V = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 1]];
    let row = 1, len = 50, d = 64;
    const ctr = el('div', { class: 'controls' }, host);
    for (let i = 0; i < n; i++) (function (i) { Book.button(ctr, 'row ' + (i + 1), function () { row = i; draw(); }); })(i);
    Book.slider(ctr, 'cost for n =', 2, 200, 1, len, function (v) { len = v; draw(); });
    const box = el('div', { class: 'scroll-x' }, host), out = U.out(host);
    function draw() {
      box.innerHTML = ''; const r = TF.attend(Q, K, V, {});
      mat(box, Q, { title: 'Q', fmt: String, hi: function (i) { return i === row; } }); mat(box, K, { title: 'K (all)', fmt: String, hi: function () { return true; } }); mat(box, V, { title: 'V (all)', fmt: String, hi: function () { return true; } });
      mat(box, r.A, { title: 'weights', fmt: function (x) { return x.toFixed(2); }, hi: function (i) { return i === row; } }); mat(box, r.O, { title: 'output', fmt: function (x) { return x.toFixed(2); }, hi: function (i) { return i === row; } });
      out.innerHTML = 'Output row ' + (row + 1) + ' = Σ_j α_' + (row + 1) + 'j v_j used Q row ' + (row + 1) + ' only. For n = ' + len + ' tokens and d_k = d_v = ' + d + ': QKᵀ costs ' + len + '·' + len + '·' + d + ' = ' + U.int(len * len * d) + ' multiplications, αV the same again: O(n²·d) [Table 1], all of it parallel.';
    }
    draw();
  };

  // Ch. 19: operation counts and real timing in the browser
  W.dotVsAdd = function (host) {
    Book.head(host, 'Dot-product versus additive, counted and timed', 'For n queries and n keys of dimension d (additive attention with d′ = d hidden units), count the multiplications, then time both in your browser on random numbers. Dot-product attention computes all scores as one matrix product QKᵀ.');
    let n = 64, d = 64;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'n', 8, 256, 8, n, function (v) { n = v; out.innerHTML = 'press Time it'; draw(); });
    Book.slider(ctr, 'd', 8, 256, 8, d, function (v) { d = v; out.innerHTML = 'press Time it'; draw(); });
    Book.button(ctr, 'Time it', function () { out.innerHTML = 'timing…'; U.later(time); });
    const box = el('div', null, host), out = U.out(host);
    function counts() { return { dot: n * n * d, add: 2 * n * d * d + n * n * d + n * n * d }; }
    function draw() {
      const c = counts();
      U.hbars(box, [{ label: 'dot product: n²·d', value: c.dot, note: U.int(c.dot), color: C.teal }, { label: 'additive: projections 2·n·d·d′, then per pair d′ adds, tanh and d′ products', value: c.add, note: U.int(c.add), color: C.purple }], { labelW: 330, width: 680, rowH: 30 });
    }
    function time() {
      const r = TF.rng(3), mk = function (a, b) { const m = new Float64Array(a * b); for (let i = 0; i < m.length; i++) m[i] = r.normal(); return m; };
      const Qm = mk(n, d), Km = mk(n, d), Wa = mk(d, d), Ua = mk(d, d), va = mk(1, d), S = new Float64Array(n * n);
      const t0 = performance.now();
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { let s = 0; for (let t = 0; t < d; t++) s += Qm[i * d + t] * Km[j * d + t]; S[i * n + j] = s; }
      const t1 = performance.now();
      const P = new Float64Array(n * d), R = new Float64Array(n * d);
      for (let i = 0; i < n; i++) for (let t = 0; t < d; t++) { let s = 0, u = 0; for (let k = 0; k < d; k++) { s += Qm[i * d + k] * Wa[k * d + t]; u += Km[i * d + k] * Ua[k * d + t]; } P[i * d + t] = s; R[i * d + t] = u; }
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { let s = 0; for (let t = 0; t < d; t++) s += va[t] * Math.tanh(P[i * d + t] + R[j * d + t]); S[i * n + j] = s; }
      const t2 = performance.now();
      out.innerHTML = 'In your browser (one thread, plain JavaScript): dot product <b>' + (t1 - t0).toFixed(1) + ' ms</b>, additive <b>' + (t2 - t1).toFixed(1) + ' ms</b>. On a GPU the gap grows, because QKᵀ is a single call to “highly optimized matrix multiplication code” [§3.2.1] while additive attention needs an n × n × d′ tensor of tanh inputs. Timings vary from run to run.';
    }
    draw(); out.innerHTML = 'press Time it';
  };

  // Ch. 20: causal and padding masks on a weight matrix
  W.maskViz = function (host) {
    Book.head(host, 'Masks in the weight matrix', 'Scores (left) and the softmax weights after masking (right). Rows are queries, columns are keys. Masked scores become −∞ and their weights exactly 0; each row still sums to 1.');
    let mode = 'causal', n = 6, real = 4;
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'mask:', [{ value: 'none', label: 'none (encoder)' }, { value: 'causal', label: 'causal (decoder self-attention)' }, { value: 'pad', label: 'padding' }, { value: 'both', label: 'causal + padding' }], mode, function (v) { mode = v; draw(); });
    Book.slider(ctr, 'length', 2, 9, 1, n, function (v) { n = v; real = Math.min(real, n); draw(); });
    Book.slider(ctr, 'real tokens (rest padding)', 1, 9, 1, real, function (v) { real = Math.min(v, n); draw(); });
    const box = el('div', { class: 'scroll-x' }, host), out = U.out(host);
    function draw() {
      const r = TF.rng(11), S = []; for (let i = 0; i < n; i++) { S.push([]); for (let j = 0; j < n; j++) S[i].push(+(r.normal() * 1.2).toFixed(1)); }
      const ok = function (i, j) { const c = mode === 'causal' || mode === 'both' ? j <= i : true, p = mode === 'pad' || mode === 'both' ? j < real : true; return c && p; };
      const M = S.map(function (row, i) { return row.map(function (v, j) { return ok(i, j) ? v : -Infinity; }); }), A = M.map(function (row) { return TF.softmax(row); });
      const lab = []; for (let i = 0; i < n; i++) lab.push(i < real || (mode !== 'pad' && mode !== 'both') ? 'p' + (i + 1) : 'pad');
      box.innerHTML = ''; mat(box, M, { title: 'scores + mask', rows: lab, cols: lab, fmt: function (x) { return U.f(x, 1); } }); mat(box, A, { title: 'weights', rows: lab, cols: lab, fmt: function (x) { return x.toFixed(2); }, heat: true });
      const zeros = A.reduce(function (s, row) { return s + row.filter(function (v) { return v === 0; }).length; }, 0);
      out.innerHTML = zeros + ' of ' + n * n + ' weights are exactly 0. ' + (mode === 'causal' || mode === 'both' ? 'Causal: row i keeps columns 1…i (lower triangle). ' : '') + (mode === 'pad' || mode === 'both' ? 'Padding: the columns of the ' + (n - real) + ' padding slots are hidden from every query. (Rows of padding queries still get computed; their outputs are thrown away later.) ' : '') + 'Random toy scores.';
    }
    draw();
  };

  // Figure 2 (right), redrawn, with h adjustable
  W.fig2right = function (host) {
    Book.head(host, 'Figure 2 (right), redrawn: multi-head attention', 'V, K and Q each pass through h different linear projections; h scaled dot-product attentions run in parallel; their outputs are concatenated and projected once more. Change h to see the stack of heads and the widths.');
    let h = 8;
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'h:', ['1', '2', '4', '8', '16'], '8', function (v) { h = +v; draw(); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      box.innerHTML = ''; const svg = U.svg(box, 420, 330, 320), sh = Math.min(h, 8);
      U.box(svg, 160, 18, 90, 26, { fill: '#e3e3e3', t: 'Linear W^O', c: '#222', b: true });
      U.box(svg, 160, 68, 90, 26, { fill: '#f6eaa3', t: 'Concat', c: '#222', b: true });
      for (let k = sh - 1; k >= 0; k--) U.box(svg, 90 + k * 4, 128 - k * 4, 200, 40, { fill: '#c7b8ea', stroke: '#555', t: k === 0 ? 'Scaled Dot-Product Attention' : '', c: '#222', b: true });
      ['V', 'K', 'Q'].forEach(function (nm, i) { const x = 70 + i * 100; for (let k = Math.min(sh, 4) - 1; k >= 0; k--) U.box(svg, x + k * 3, 210 - k * 3, 70, 26, { fill: '#e3e3e3', t: k === 0 ? 'Linear' : '', c: '#222', b: true }); U.text(svg, x + 35, 305, nm, { b: true }); U.arrow(svg, x + 35, 290, x + 35, 238, { w: 1.4 }); U.arrow(svg, x + 35, 208, x + 35, 170, { w: 1.4 }); });
      U.arrow(svg, 205, 126 - (sh - 1) * 4, 205, 96, { w: 1.4 }); U.arrow(svg, 205, 66, 205, 46, { w: 1.4 }); U.arrow(svg, 205, 18, 205, 2, { w: 1.4 });
      U.text(svg, 300 + sh * 4, 150, 'h = ' + h, { a: 'start', b: true });
      const dk = 512 / h;
      out.innerHTML = 'With d_model = 512 and h = ' + h + ': each Linear maps 512 → d_k = d_v = ' + dk + ' per head; Concat gives ' + h + ' × ' + dk + ' = 512 numbers per token; W^O maps 512 → 512. Projections per layer: 3 · h · 512 · ' + dk + ' + 512 · 512 = ' + U.int(3 * 512 * 512 + 512 * 512) + ' weights, the same for every h.';
    }
    draw();
  };

  // Ch. 21: the toy's real heads, side by side
  W.multiHead = function (host) {
    Book.head(host, 'The toy’s four heads, side by side', 'Encoder self-attention of the trained toy Transformer (h = 4, d_k = 8). Each grid is one head: row = the word asking, column = the word looked at. The last grid is their average, which is what a single head would be forced to produce if it had to do all jobs with one weighting.');
    let layer = 0;
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'layer:', [{ value: '0', label: 'layer 1' }, { value: '1', label: 'layer 2' }], '0', function (v) { layer = +v; pk.go(); });
    const box = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px' }, host), out = U.out(host);
    const pk = TU.sentencePicker(ctr, TB.EX.adj, draw);
    function draw(words) {
      box.innerHTML = ''; if (TU.toyErr(out, words)) return;
      const m = TB.model('base'), tr = TB.translate(m, words, 1), t = TB.trace(m, words, tr.fr), A = t.keep['e' + layer + '.sa.A'];
      const ent = []; A.forEach(function (H, k) { const c = el('div', null, box); el('div', { text: 'head ' + (k + 1), style: 'font:600 12px var(--font-ui)' }, c); U.heatmap(c, H, t.en, t.en, { gray: false, color: Book.palette[k], cell: 16 }); let e = 0; H.forEach(function (row) { row.forEach(function (p) { if (p > 0) e -= p * Math.log(p); }); }); ent.push(e / H.length); });
      const avg = A[0].map(function (row, i) { return row.map(function (_, j) { return A.reduce(function (s, H) { return s + H[i][j]; }, 0) / A.length; }); });
      const c = el('div', null, box); el('div', { text: 'average of the heads', style: 'font:600 12px var(--font-ui)' }, c); U.heatmap(c, avg, t.en, t.en, { gray: false, color: '#718096', cell: 16 });
      out.innerHTML = 'Average spread of each head’s rows (entropy, in nats; 0 = looks at one word, ' + Math.log(t.en.length).toFixed(2) + ' = looks everywhere equally): ' + ent.map(function (e, k) { return 'head ' + (k + 1) + ' ' + e.toFixed(2); }).join(', ') + '. Toy model; its heads are not the paper’s.';
    }
    pk.go();
  };

  // Ch. 22: same total cost for any h; Table 3 (A)
  W.headCost = function (host) {
    Book.head(host, 'More heads, same cost', 'd_model = 512 is split among h heads, each of width d_k = d_v = 512/h. For n tokens, count the multiplications of one multi-head attention layer. Table 3 row (A) shows what the paper measured for some of these h.');
    let h = 8, n = 30;
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'h:', ['1', '2', '4', '8', '16', '32', '64'], '8', function (v) { h = +v; draw(); });
    Book.slider(ctr, 'n', 5, 200, 5, n, function (v) { n = v; draw(); });
    const box = el('div', null, host), out = U.out(host);
    const tab = { 1: [5.29, 24.9], 4: [5.00, 25.5], 8: [4.92, 25.8], 16: [4.91, 25.8], 32: [5.01, 25.4] };
    function draw() {
      const d = 512, dk = d / h, proj = 3 * n * d * dk * h, sc = h * n * n * dk, mix = h * n * n * dk, outp = n * d * d;
      U.hbars(box, [{ label: 'Q, K, V projections', value: proj, note: U.int(proj) }, { label: 'scores QKᵀ, all heads', value: sc, note: U.int(sc) }, { label: 'weights × V, all heads', value: mix, note: U.int(mix) }, { label: 'output W^O', value: outp, note: U.int(outp) }].map(function (r, i) { r.color = Book.palette[i]; return r; }), { labelW: 190, width: 640, max: Math.max(proj, sc) * 1.15 });
      const t = tab[h];
      out.innerHTML = 'h = ' + h + ', d_k = d_v = ' + dk + '. Total: <b>' + U.int(proj + sc + mix + outp) + '</b> multiplications, identical for every h. ' + (t ? 'Paper, Table 3' + (h === 8 ? ' (base)' : ' (A)') + ': dev perplexity <b>' + t[0] + '</b>, BLEU <b>' + t[1] + '</b> on newstest2013.' : 'The paper did not run h = ' + h + '.');
    }
    draw();
  };

  // Ch. 23: the three uses of attention, on the toy
  W.threeUses = function (host) {
    Book.head(host, 'Three attentions in one translator', 'The trained toy translating one sentence, teacher-forced on its own output. Left: encoder self-attention (English × English). Middle: masked decoder self-attention (French × French; the upper triangle is empty). Right: encoder–decoder attention (French queries × English keys). Last layer, heads averaged.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px' }, host), out = U.out(host);
    const avg = function (A) { return A[0].map(function (row, i) { return row.map(function (_, j) { return A.reduce(function (s, H) { return s + H[i][j]; }, 0) / A.length; }); }); };
    const pk = TU.sentencePicker(ctr, TB.EX.man, draw);
    function draw(words) {
      box.innerHTML = ''; if (TU.toyErr(out, words)) return;
      const m = TB.model('base'), tr = TB.translate(m, words, 1), t = TB.trace(m, words, tr.fr), L = m.cfg.N - 1;
      [['encoder self-attention', 'Q, K, V: encoder', avg(t.keep['e' + L + '.sa.A']), t.en, t.en, C.blue], ['masked decoder self-attention', 'Q, K, V: decoder', avg(t.keep['d' + L + '.sa.A']), t.din, t.din, C.green], ['encoder–decoder attention', 'Q: decoder · K, V: encoder', avg(t.keep['d' + L + '.ca.A']), t.en, t.din, '#b4532a']].forEach(function (p) {
        const c = el('div', null, box); el('div', { html: '<b>' + p[0] + '</b><br><span style="color:var(--muted)">' + p[1] + '</span>', style: 'font:12px var(--font-ui)' }, c); U.heatmap(c, p[2], p[3], p[4], { gray: false, color: p[5], cell: 16 });
      });
      out.innerHTML = 'Decoder rows are labelled by the decoder’s <em>input</em> at each position (“&lt;s&gt;” then the French so far): row i predicts the next French word. The masked grid is lower-triangular, exactly as in Chapter 20. Toy model.';
    }
    pk.go();
  };
})();
