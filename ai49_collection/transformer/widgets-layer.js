/* Part IV widgets (the rest of a layer, §3.1, §3.3–3.5): ffnDemo, residualStream, layerNormDemo, addNorm, tiedWeights, embedScale, permutation,
   peExplorer, peHeatmap, peRotation, learnedVsSin. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;
  const norm = function (v) { return Math.sqrt(TF.dot(v, v)); };
  const mean = function (v) { return v.reduce(function (s, x) { return s + x; }, 0) / v.length; };
  const std = function (v) { const m = mean(v); return Math.sqrt(v.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / v.length); };
  const tokenSel = function (ctr, words, cur, on) { return Book.select(ctr, 'token:', words.map(function (w, i) { return { value: String(i), label: (i + 1) + ' · ' + w }; }), String(cur), function (v) { on(+v); }); };

  // Ch. 24: the toy's FFN on one position
  W.ffnDemo = function (host) {
    Book.head(host, 'Inside one feed-forward network', 'The trained toy’s first encoder FFN (d_model = 32 → d_ff = 128 → 32) applied to one position of a sentence. Middle strip: the 128 hidden numbers after ReLU (grey = exactly 0, “off”). The same W₁, b₁, W₂, b₂ are used at every position.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    let words = TB.split(TB.EX.adj), pos = 2, layer = 0;
    const pk = TU.sentencePicker(ctr, TB.EX.adj, function (w) { words = w; pos = Math.max(0, Math.min(pos, w.length - 1)); rebuild(); });
    Book.select(ctr, 'layer:', [{ value: '0', label: 'encoder layer 1' }, { value: '1', label: 'encoder layer 2' }], '0', function (v) { layer = +v; draw(); });
    const tctr = el('div', { class: 'controls' }, host);
    function rebuild() { tctr.innerHTML = ''; if (TB.check(words) || TOY.translate(words).error) { TU.toyErr(out, words); box.innerHTML = ''; return; } tokenSel(tctr, words, pos, function (v) { pos = v; draw(); }); draw(); }
    function draw() {
      if (TB.check(words) || TOY.translate(words).error) return;
      pos = Math.max(0, Math.min(pos, words.length));
      const m = TB.model('base'), t = TB.trace(m, words, TB.ref(words)), pre = 'e' + layer + '.ff.', x = t.keep['e' + layer + '.ln2.x'][pos], d = m.cfg.d, f = m.cfg.dff;
      const W1 = m.p(pre + 'W1'), b1 = m.p(pre + 'b1'), W2 = m.p(pre + 'W2'), b2 = m.p(pre + 'b2');
      const hraw = []; for (let j = 0; j < f; j++) { let s = b1.v[j]; for (let i = 0; i < d; i++) s += x[i] * W1.v[i * f + j]; hraw.push(s); }
      const hh = hraw.map(function (v) { return Math.max(0, v); }), y = []; for (let j = 0; j < d; j++) { let s = b2.v[j]; for (let i = 0; i < f; i++) s += hh[i] * W2.v[i * d + j]; y.push(s); }
      box.innerHTML = '';
      el('div', { html: 'x: the input at position ' + (pos + 1) + ' (“' + U.esc(t.en[pos]) + '”), ' + d + ' numbers', style: 'font:12px var(--font-ui)' }, box); U.strip(box, x, { cell: 14, cols: 32, max: 2.5 });
      el('div', { html: 'max(0, xW₁ + b₁): ' + f + ' hidden numbers', style: 'font:12px var(--font-ui);margin-top:6px' }, box); U.strip(box, hh, { cell: 10, cols: 64, max: 2 });
      el('div', { html: 'FFN(x) = hidden · W₂ + b₂: back to ' + d + ' numbers', style: 'font:12px var(--font-ui);margin-top:6px' }, box); U.strip(box, y, { cell: 14, cols: 32, max: 2.5 });
      const on = hh.filter(function (v) { return v > 0; }).length;
      out.innerHTML = '<b>' + on + ' of ' + f + '</b> hidden units are on for this position (toy). Parameters of this FFN: ' + d + '·' + f + ' + ' + f + ' + ' + f + '·' + d + ' + ' + d + ' = ' + U.int(2 * d * f + f + d) + ' (toy); the paper’s: 512·2048 + 2048 + 2048·512 + 512 = ' + U.int(2 * 512 * 2048 + 2048 + 512) + '.';
    }
    pk.go();
  };

  // Ch. 25: a deep stack with and without residual connections (random layers)
  W.residualStream = function (host) {
    Book.head(host, 'Why the shortcut matters in a deep stack', 'A stack of L random layers x ← tanh(xW) (width 32), with and without the residual form x ← x + tanh(xW)·0.3. We nudge the input slightly and measure how much the output moves (a stand-in for how well a gradient passes through). Random weights, not a trained model.');
    let L = 12, gain = 0.8;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'layers L', 1, 60, 1, L, function (v) { L = v; draw(); });
    Book.slider(ctr, 'weight scale', 0.2, 2, 0.05, gain, function (v) { gain = v; draw(); }, function (v) { return v.toFixed(2); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      const n = 32, r = TF.rng(21), Ws = []; for (let l = 0; l < 60; l++) { const M = []; for (let i = 0; i < n; i++) { M.push([]); for (let j = 0; j < n; j++) M[i].push(r.normal() * gain / Math.sqrt(n)); } Ws.push(M); }
      const x0 = []; for (let i = 0; i < n; i++) x0.push(r.normal()); const v = []; for (let i = 0; i < n; i++) v.push(r.normal() * 1e-4);
      const run = function (x, res, upto) { const tr = [x]; for (let l = 0; l < upto; l++) { const y = TF.matmul([x], Ws[l])[0].map(Math.tanh); x = res ? x.map(function (a, i) { return a + 0.3 * y[i]; }) : y; tr.push(x); } return tr; };
      const sens = function (res) { const pts = []; const a = run(x0, res, L), b = run(x0.map(function (q, i) { return q + v[i]; }), res, L); for (let l = 0; l <= L; l++) pts.push([l, Math.log10(Math.max(1e-12, norm(a[l].map(function (q, i) { return b[l][i] - q; })) / norm(v)))]); return pts; };
      const p0 = sens(false), p1 = sens(true);
      U.lines(box, [{ name: 'plain stack', color: C.grey, points: p0 }, { name: 'residual stack', color: '#b4532a', points: p1 }], { xmin: 0, xmax: L, ymin: -8, ymax: 2, xlabel: 'layer', ylabel: 'log₁₀ (output change / input nudge)', height: 240, yfmt: function (v) { return U.p10(Math.round(v)); } });
      out.innerHTML = 'After ' + L + ' layers a nudge to the input is multiplied by <b>' + Math.pow(10, p0[L][1]).toExponential(1) + '</b> in the plain stack and <b>' + Math.pow(10, p1[L][1]).toExponential(1) + '</b> in the residual stack. A value near 1 (10⁰) means the signal, and the gradient on the way back, passes through intact. The Transformer has 6 + 6 layers with 2–3 residual sub-layers each.';
    }
    draw();
  };

  // Ch. 26: LayerNorm on a small vector
  W.layerNormDemo = function (host) {
    Book.head(host, 'Layer normalisation, step by step', 'Six numbers of one token (grey bars). LayerNorm subtracts their mean, divides by their standard deviation, then applies the gain g and bias b (one value each here; the real layer has one per dimension). Drag the numbers far apart or shift them all: the normalised bars (orange) stay put.');
    const x = [2.5, 0.5, 3.0, -1.0, 1.5, 4.0]; let g = 1, b = 0, shift = 0, scale = 1;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'shift all by', -5, 5, 0.1, shift, function (v) { shift = v; draw(); }, function (v) { return v.toFixed(1); });
    Book.slider(ctr, 'stretch all by', 0.1, 10, 0.1, scale, function (v) { scale = v; draw(); }, function (v) { return v.toFixed(1); });
    Book.slider(ctr, 'gain g', 0, 3, 0.05, g, function (v) { g = v; draw(); }, function (v) { return v.toFixed(2); });
    Book.slider(ctr, 'bias b', -2, 2, 0.05, b, function (v) { b = v; draw(); }, function (v) { return v.toFixed(2); });
    const box = el('div', { class: 'grid2' }, host), a = el('div', null, box), c = el('div', null, box), out = U.out(host);
    function draw() {
      const v = x.map(function (q) { return q * scale + shift; }), m = mean(v), s = std(v), y = v.map(function (q) { return g * (q - m) / Math.sqrt(s * s + 1e-6) + b; });
      Book.chart.bars(a, v.map(function (q, i) { return { label: 'x' + (i + 1), value: Math.abs(q), note: U.f(q, 1), color: q < 0 ? C.blue : C.grey }; }), { height: 200, max: Math.max(6, Math.max.apply(null, v.map(Math.abs)) * 1.15) });
      Book.chart.bars(c, y.map(function (q, i) { return { label: 'y' + (i + 1), value: Math.abs(q), note: U.f(q, 2), color: q < 0 ? C.blue : '#b4532a' }; }), { height: 200, max: 4 });
      out.innerHTML = 'Input: mean μ = ' + U.f(m) + ', standard deviation σ = ' + U.f(s) + '. Output y = g·(x − μ)/√(σ² + ε) + b: mean ' + U.f(mean(y)) + ', standard deviation ' + U.f(std(y)) + ' (= g when b is the same for all). Bars show sizes; blue = negative.';
    }
    draw();
  };

  // Ch. 27: x, Sublayer(x), x + Sublayer(x), LayerNorm(...) on the toy
  W.addNorm = function (host) {
    Book.head(host, 'Add & Norm on a real position', 'For one position in the trained toy’s encoder: the input x, the sub-layer’s output, their sum, and the normalised result that goes on up the stack. Numbers next to each strip: length ‖·‖, mean and standard deviation.');
    const ctr = el('div', { class: 'controls' }, host), tctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    let words = TB.split(TB.EX.cat), pos = 1, which = 'e0.ln1.';
    const pk = TU.sentencePicker(ctr, TB.EX.cat, function (w) { words = w; pos = Math.max(0, Math.min(pos, w.length - 1)); rebuild(); });
    Book.select(ctr, 'sub-layer:', [{ value: 'e0.ln1.', label: 'layer 1 · self-attention' }, { value: 'e0.ln2.', label: 'layer 1 · FFN' }, { value: 'e1.ln1.', label: 'layer 2 · self-attention' }, { value: 'e1.ln2.', label: 'layer 2 · FFN' }], which, function (v) { which = v; draw(); });
    function rebuild() { tctr.innerHTML = ''; if (TB.check(words) || TOY.translate(words).error) { TU.toyErr(out, words); box.innerHTML = ''; return; } tokenSel(tctr, words, pos, function (v) { pos = v; draw(); }); draw(); }
    function draw() {
      if (TB.check(words) || TOY.translate(words).error) return;
      pos = Math.max(0, Math.min(pos, words.length));
      const m = TB.model('base'), t = TB.trace(m, words, TB.ref(words)), x = t.keep[which + 'x'][pos], y = t.keep[which + 'y'][pos], s = x.map(function (q, i) { return q + y[i]; }), z = t.keep[which + 'out'][pos];
      box.innerHTML = '';
      [['x (input to the sub-layer)', x], ['Sublayer(x)', y], ['x + Sublayer(x)', s], ['LayerNorm(x + Sublayer(x))', z]].forEach(function (p) {
        el('div', { html: '<b>' + p[0] + '</b> &nbsp; ‖·‖ = ' + U.f(norm(p[1])) + ', mean ' + U.f(mean(p[1])) + ', std ' + U.f(std(p[1])), style: 'font:12px var(--font-ui);margin-top:6px' }, box); U.strip(box, p[1], { cell: 14, cols: 32, max: 2.5 });
      });
      out.innerHTML = 'Position ' + (pos + 1) + ' (“' + U.esc(t.en[pos]) + '”). The sub-layer’s output is ' + U.f(100 * norm(y) / norm(x), 0) + '% of the size of its input: it writes a correction, not a replacement. (No dropout: the model is not training.) Toy model.';
    }
    pk.go();
  };

  // Ch. 28: output scores are dot products with the shared embedding
  W.tiedWeights = function (host) {
    Book.head(host, 'One matrix, read at both ends', 'The toy decoder’s final vector h at one step of a translation is scored against every row of the shared embedding table E: logits = h Eᵀ. Bars: the top tokens and their probabilities. The same rows E are what the encoder and decoder looked up at the bottom.');
    const ctr = el('div', { class: 'controls' }, host), tctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    let words = TB.split(TB.EX.area), step = 2;
    const pk = TU.sentencePicker(ctr, TB.EX.area, function (w) { words = w; rebuild(); });
    let fr = [];
    function rebuild() { tctr.innerHTML = ''; if (TB.check(words) || TOY.translate(words).error) { TU.toyErr(out, words); box.innerHTML = ''; return; } fr = TB.ref(words); step = Math.min(step, fr.length); Book.select(tctr, 'predicting:', fr.concat(['<eos>']).map(function (w, i) { return { value: String(i), label: 'step ' + (i + 1) + ' → ' + w }; }), String(step), function (v) { step = +v; draw(); }); draw(); }
    function draw() {
      if (TB.check(words) || TOY.translate(words).error) return;
      step = Math.max(0, Math.min(step, fr.length));
      const m = TB.model('base'), t = TB.trace(m, words, fr), h = t.keep.decOut[step], E = m.p('E'), d = m.cfg.d, V = TOY.voc.size;
      const lg = []; for (let k = 0; k < V; k++) { let s = 0; for (let i = 0; i < d; i++) s += h[i] * E.v[k * d + i]; lg.push(s); }
      const p = TF.softmax(lg), top = p.map(function (q, k) { return [q, k]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 6);
      U.hbars(box, top.map(function (q, i) { return { label: TOY.voc.words[q[1]] + '   h·E=' + U.f(lg[q[1]], 1), value: q[0], note: (100 * q[0]).toFixed(1) + '%', color: i ? C.grey : C.teal }; }), { labelW: 190, max: 1, width: 560, rowH: 24 });
      out.innerHTML = 'Decoder input so far: “' + U.esc(t.din.slice(0, step + 1).join(' ')) + '”. Tied weights save two V × d tables: in the toy 2 × ' + V + ' × ' + d + ' = ' + U.int(2 * V * d) + ' numbers; in the paper about 2 × 37,000 × 512 ≈ ' + (2 * 37000 * 512 / 1e6).toFixed(1) + ' million.';
    }
    pk.go();
  };

  // Ch. 28: sizes of the embedding part and the position part, with and without √d
  W.embedScale = function (host) {
    Book.head(host, 'Why multiply by √d_model?', 'A random embedding row (numbers drawn with standard deviation d^-½, as t2t initialises them) and a sinusoidal position vector, for your d_model. Compare their lengths with and without the √d_model factor.');
    let d = 512, on = true;
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'd_model:', ['32', '64', '128', '256', '512', '1024'], '512', function (v) { d = +v; draw(); });
    const cb = el('input', { type: 'checkbox', checked: 'checked' }, el('label', { text: 'multiply embedding by √d_model ' }, ctr)); cb.addEventListener('change', function () { on = cb.checked; draw(); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      const r = TF.rng(d), e = []; for (let i = 0; i < d; i++) e.push(r.normal() / Math.sqrt(d));
      const es = on ? e.map(function (q) { return q * Math.sqrt(d); }) : e, pe = TF.peAt(17, d), sum = es.map(function (q, i) { return q + pe[i]; });
      U.hbars(box, [{ label: 'word part ' + (on ? '√d·E_t' : 'E_t'), value: norm(es), note: U.f(norm(es)), color: '#b4532a' }, { label: 'position part PE_17', value: norm(pe), note: U.f(norm(pe)), color: C.blue }, { label: 'their sum', value: norm(sum), note: U.f(norm(sum)), color: C.grey }], { labelW: 170, width: 560, rowH: 28 });
      const cs = TF.dot(sum, es) / (norm(sum) * norm(es));
      out.innerHTML = 'Lengths: word ≈ ' + (on ? '√d = ' + U.f(Math.sqrt(d), 1) : '1') + ', position = √(d/2) = ' + U.f(Math.sqrt(d / 2), 1) + '. Cosine between the sum and the word part: <b>' + cs.toFixed(2) + '</b> (1 = the word dominates, 0 = the word is lost). Without the factor, the word would be a small fraction of the input vector at d = 512.';
    }
    draw();
  };

  // Ch. 29: permutation equivariance of self-attention
  W.permutation = function (host) {
    Book.head(host, 'Shuffle the words, shuffle the outputs', 'The toy’s first self-attention layer applied to the word vectors, with and without positional encodings. Shuffle the sentence: each word’s output is compared with its output in the original order (cosine similarity; 1.000 = identical).');
    let words = ['the', 'dog', 'sees', 'the', 'man', '.'], order = words.map(function (_, i) { return i; }), seed = 1;
    const ctr = el('div', { class: 'controls' }, host);
    Book.button(ctr, 'Shuffle', function () { seed++; order = TF.rng(seed).shuffle(order.slice()); draw(); });
    Book.button(ctr, 'Swap dog ↔ man', function () { order = [0, 4, 2, 3, 1, 5]; draw(); });
    Book.button(ctr, 'Original order', function () { order = words.map(function (_, i) { return i; }); draw(); });
    const box = el('div', null, host), out = U.out(host);
    function attnOut(ids, pe) {
      const m = TB.model('base'), d = m.cfg.d, E = m.p('E'), X = ids.map(function (id, p) { const row = []; const P = TF.peAt(p, d); for (let i = 0; i < d; i++) row.push(E.v[id * d + i] * Math.sqrt(d) + (pe ? P[i] : 0)); return row; });
      const g = function (n) { const t = m.p(n), M = []; for (let i = 0; i < d; i++) M.push(Array.from(t.v.subarray(i * d, (i + 1) * d))); return M; };
      const Q = TF.matmul(X, g('e0.sa.Wq')), K = TF.matmul(X, g('e0.sa.Wk')), V = TF.matmul(X, g('e0.sa.Wv')), h = m.cfg.h, dk = d / h, O = X.map(function () { return []; });
      for (let k = 0; k < h; k++) { const cut = function (M) { return M.map(function (r) { return r.slice(k * dk, (k + 1) * dk); }); }; const o = TF.attend(cut(Q), cut(K), cut(V), {}).O; o.forEach(function (r, i) { O[i] = O[i].concat(r); }); }
      return TF.matmul(O, g('e0.sa.Wo'));
    }
    function draw() {
      const ids = TOY.voc.enc(words), sh = order.map(function (i) { return ids[i]; });
      const cos = function (a, b) { return TF.dot(a, b) / (norm(a) * norm(b)); };
      const rows = [false, true].map(function (pe) { const A = attnOut(ids, pe), B = attnOut(sh, pe); return order.map(function (orig, newPos) { return cos(A[orig], B[newPos]); }); });
      box.innerHTML = ''; U.words(box, order.map(function (i) { return words[i]; }), 'shuffled');
      U.table(box, ['word (original position → new)', 'no positional encoding', 'with positional encoding'], order.map(function (orig, np) { return [words[orig] + ' (' + (orig + 1) + ' → ' + (np + 1) + ')', rows[0][np].toFixed(3), rows[1][np].toFixed(3)]; }));
      out.innerHTML = 'Without positions every similarity is 1.000: each word gets the same output wherever it stands. With positions, words that moved get different outputs, so the layers above can tell “the dog sees the man” from “the man sees the dog”. Toy weights (layer 1).';
    }
    draw();
  };

  // Ch. 30: one PE vector, plotted over dimensions
  W.peExplorer = function (host) {
    Book.head(host, 'The positional encoding of one position', 'Each dot is one dimension of PE_pos: even dimensions are sines (orange), odd ones cosines (blue). Move pos: the left dimensions spin fast, the right ones barely move.');
    let pos = 5, d = 64;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'pos', 0, 100, 1, pos, function (v) { pos = v; draw(); });
    Book.select(ctr, 'd_model:', ['16', '32', '64', '128', '512'], '64', function (v) { d = +v; draw(); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      const v = TF.peAt(pos, d), s = [], c = [];
      v.forEach(function (q, i) { (i % 2 ? c : s).push([i, q]); });
      U.lines(box, [{ name: 'sin (dimension 2i)', color: '#dd7a1f', points: s, width: 1 }, { name: 'cos (dimension 2i+1)', color: C.blue, points: c, width: 1 }], { xmin: 0, xmax: d - 1, ymin: -1.1, ymax: 1.1, xticks: [0, d / 4, d / 2, 3 * d / 4, d - 1], xlabel: 'dimension', ylabel: 'PE value', height: 220 });
      const wl = function (i) { return 2 * Math.PI * Math.pow(10000, 2 * i / d); };
      out.innerHTML = 'Wavelengths (in positions): pair 0 → ' + U.f(wl(0), 1) + ', pair 1 → ' + U.f(wl(1), 1) + ', … , last pair (i = ' + (d / 2 - 1) + ') → ' + U.int(wl(d / 2 - 1)) + '. Each is the previous one × 10000^(2/d) = ' + Math.pow(10000, 2 / d).toFixed(4) + '. Length of PE_pos: √(d/2) = ' + U.f(Math.sqrt(d / 2)) + ' for every pos.';
    }
    draw();
  };

  // Ch. 30: heat map positions × dimensions
  W.peHeatmap = function (host) {
    Book.head(host, 'Positions as stripes', 'Rows: positions 0–59. Columns: the 64 dimensions of the encoding (d_model = 64 here). Orange is +1, blue −1. Click a row to compare it with every other row: the dot product is largest for nearby positions.');
    const d = 64, n = 60; let sel = 10;
    const box = el('div', null, host), out = U.out(host), plot = el('div', null, host);
    function draw() {
      box.innerHTML = ''; const c = 7, svg = U.svg(box, d * c + 40, n * c + 4, 300);
      const P = TF.pe(n, d);
      P.forEach(function (row, p) {
        row.forEach(function (v, i) { Book.svg('rect', { x: 36 + i * c, y: 2 + p * c, width: c, height: c, fill: U.heat(v) }, svg); });
        const hit = Book.svg('rect', { x: 0, y: 2 + p * c, width: 36 + d * c, height: c, fill: 'transparent', stroke: p === sel ? '#111' : 'none', 'stroke-width': 1.5, style: 'cursor:pointer' }, svg);
        hit.addEventListener('click', function () { sel = p; draw(); });
        if (p % 10 === 0) U.text(svg, 30, 2 + p * c + c, String(p), { a: 'end', s: 9 });
      });
      const dots = P.map(function (row, p) { return [p, TF.dot(row, P[sel])]; });
      U.lines(plot, [{ name: 'PE_' + sel + ' · PE_pos', color: '#b4532a', points: dots, marker: 'none' }], { xmin: 0, xmax: n - 1, xticks: [0, 10, 20, 30, 40, 50], xlabel: 'pos', height: 170, ymin: -5, ymax: 33 });
      out.innerHTML = 'Selected position ' + sel + '. Its dot product with itself is d/2 = 32; it falls off for positions further away, so “how far apart are two words?” is readable from the encodings.';
    }
    draw();
  };

  // Ch. 31: rotation by a fixed angle; relative offsets
  W.peRotation = function (host) {
    Book.head(host, 'Moving k steps is a fixed rotation', 'One (sin, cos) pair of the encoding, drawn as a point on a circle for positions 0, 1, 2, … Moving k positions rotates the point by the same angle ω_i·k from any starting position. Below: the dot product PE_pos · PE_{pos+k}, plotted against k for two different pos: the curves coincide.');
    let i = 2, k = 3, pos = 4; const d = 64;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'pair i', 0, 31, 1, i, function (v) { i = v; draw(); });
    Book.slider(ctr, 'pos', 0, 40, 1, pos, function (v) { pos = v; draw(); });
    Book.slider(ctr, 'offset k', 0, 20, 1, k, function (v) { k = v; draw(); });
    const g = el('div', { class: 'grid2' }, host), a = el('div', null, g), b = el('div', null, g), out = U.out(host);
    function draw() {
      const w = 1 / Math.pow(10000, 2 * i / d), pt = function (p) { return [Math.sin(w * p), Math.cos(w * p)]; };
      a.innerHTML = ''; const svg = U.svg(a, 240, 240), X = function (x) { return 120 + 90 * x; }, Y = function (y) { return 120 - 90 * y; };
      Book.svg('circle', { cx: 120, cy: 120, r: 90, fill: 'none', stroke: 'var(--line)' }, svg);
      for (let p = 0; p <= 40; p++) { const q = pt(p); Book.svg('circle', { cx: X(q[0]), cy: Y(q[1]), r: 2.2, fill: 'var(--muted)' }, svg); }
      const p0 = pt(pos), p1 = pt(pos + k);
      U.arrow(svg, 120, 120, X(p0[0]), Y(p0[1]), { color: C.blue, w: 2.4 }); U.arrow(svg, 120, 120, X(p1[0]), Y(p1[1]), { color: '#b4532a', w: 2.4 });
      U.text(svg, X(p0[0] * 1.12), Y(p0[1] * 1.12) + 4, 'pos', { c: C.blue, b: true, s: 11 }); U.text(svg, X(p1[0] * 1.12), Y(p1[1] * 1.12) + 4, 'pos+k', { c: '#b4532a', b: true, s: 11 });
      const ang = w * k, Mk = [[Math.cos(ang), Math.sin(ang)], [-Math.sin(ang), Math.cos(ang)]], pred = [Mk[0][0] * p0[0] + Mk[0][1] * p0[1], Mk[1][0] * p0[0] + Mk[1][1] * p0[1]];
      const A = TF.peAt(5, d), B = TF.peAt(23, d), c1 = [], c2 = []; for (let kk = 0; kk <= 30; kk++) { c1.push([kk, TF.dot(A, TF.peAt(5 + kk, d))]); c2.push([kk, TF.dot(B, TF.peAt(23 + kk, d))]); }
      U.lines(b, [{ name: 'pos = 5', color: C.blue, points: c1 }, { name: 'pos = 23', color: '#b4532a', points: c2, dash: '5 4', marker: 'none' }], { xmin: 0, xmax: 30, ymin: 0, ymax: 33, xticks: [0, 10, 20, 30], xlabel: 'offset k', ylabel: 'PE_pos · PE_pos+k', height: 230 });
      out.innerHTML = 'Pair ' + i + ': ω = ' + w.toPrecision(3) + ', so k = ' + k + ' rotates by ' + (ang * 180 / Math.PI).toFixed(1) + '°. M_k · PE(pos) = (' + pred[0].toFixed(4) + ', ' + pred[1].toFixed(4) + '); PE(pos + k) = (' + p1[0].toFixed(4) + ', ' + p1[1].toFixed(4) + '): equal, for any pos. (d_model = 64 here.)';
    }
    draw();
  };

  // Ch. 32: toy extrapolation test, sinusoidal vs learned
  W.learnedVsSin = function (host) {
    Book.head(host, 'Learned or sinusoidal: beyond the training lengths', 'Two toy translators, identical except for the positions: sinusoidal or a learned table. Both were trained only on English sentences of 4–12 words, then tested on 40 sentences of each length. Left of the dashed line: lengths seen in training.');
    const R = window.TF_R && window.TF_R.extrap, box = el('div', null, host), out = U.out(host);
    if (!R) { out.textContent = 'toy results missing'; return; }
    let metric = 'bleu';
    const ctr = el('div', { class: 'controls' }); host.insertBefore(ctr, box);
    Book.select(ctr, 'measure:', [{ value: 'bleu', label: 'BLEU (toy)' }, { value: 'exact', label: 'sentences exactly right (%)' }], metric, function (v) { metric = v; draw(); });
    function draw() {
      const ser = [['sin', 'sinusoidal', C.blue], ['learned', 'learned positions', '#b4532a']].map(function (s) { return { name: s[1], color: s[2], points: R.lens.map(function (L, i) { return [L, R[s[0]][metric][i]]; }) }; });
      ser.push({ name: '', color: 'var(--muted)', dash: '4 4', marker: 'none', points: [[12.5, 0], [12.5, 100]] });
      U.lines(box, ser, { xmin: R.lens[0], xmax: R.lens[R.lens.length - 1], ymin: 0, ymax: 100, xticks: R.lens.filter(function (L, i) { return i % 2 === 0; }), xlabel: 'English sentence length (words)', ylabel: metric === 'bleu' ? 'BLEU (toy)' : '% exact (toy)', height: 250 });
      const last = R.lens.length - 1;
      out.innerHTML = 'At length ' + R.lens[last] + ': sinusoidal ' + U.f(R.sin[metric][last], 1) + ', learned ' + U.f(R.learned[metric][last], 1) + '. Within the training lengths the two are close, as in Table 3 (E). Beyond them both fall apart, and here the sinusoids do not help: in this toy the hope of §3.5 is not borne out. Toy result from one training run each, not the paper’s: the paper did not test extrapolation.';
    }
    draw();
  };
})();
