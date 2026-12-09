/* Part I widgets (foundations) and the hero: heroDemo, taskDemo, bpeDemo, dotMatch, matmulShapes, embedLookup, softmaxTemp, reluLayer,
   xentDemo, autoregDemo, bigO. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;

  // a sentence picker + free text box for the toy language; calls on(words) with a valid English word list
  function sentencePicker(ctr, start, on, label) {
    const opts = Object.keys(TB.EX).map(function (k) { return TB.EX[k]; });
    let cur = start || opts[0];
    const sel = Book.select(ctr, label || 'English:', opts, cur, function (v) { cur = v; inp.value = v; go(); });
    const inp = el('input', { type: 'text', value: cur, style: 'flex:1;min-width:200px;font:13px var(--font-mono);padding:4px 6px' }, ctr);
    inp.addEventListener('change', function () { cur = inp.value; go(); });
    function go() { on(TB.split(cur)); }
    sel.style.maxWidth = '100%';
    return { go: go };
  }
  TU.sentencePicker = sentencePicker;
  TU.toyErr = function (out, words) {
    const e = !words.length ? 'type a toy sentence first' : TB.check(words); if (!e) { const t = TOY.translate(words); if (t.error) { out.innerHTML = '⚠ ' + U.esc(t.error) + '. Toy words: the, a noun (cat, dog, man, woman, house, tree, car, city, area, bank, school, plane, book, agreement, or a plural), adjectives (green, red, black, white, European, economic, French), verbs (sees/see, likes/like, finds/find, wants/want), with, in, and, “.”.'; return true; } return false; }
    out.innerHTML = '⚠ ' + U.esc(e) + '.'; return true;
  };

  // Hero: the toy Transformer translates; the heat map shows where each French word looked (encoder–decoder attention, last layer)
  W.heroDemo = function (host) {
    Book.head(host, 'A Transformer translates, and shows where it looked', 'A tiny Transformer (toy: 2 layers, trained on this book’s made-up English–French language) translates the sentence. Each row of the grid is one French word it wrote; the darker a cell, the more attention that word paid to an English word. Pick a sentence or type your own from the toy words.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    let head = 'avg';
    Book.select(ctr, 'heads:', [{ value: 'avg', label: 'average of 4' }, { value: '0', label: 'head 1' }, { value: '1', label: 'head 2' }, { value: '2', label: 'head 3' }, { value: '3', label: 'head 4' }], head, function (v) { head = v; pk.go(); });
    const pk = sentencePicker(ctr, TB.EX.area, draw);
    function draw(words) {
      out.innerHTML = '';
      if (U.toyErr(note, words)) return;
      const m = TB.model('base'), tr = TB.translate(m, words, 1), t = TB.trace(m, words, tr.fr), L = m.cfg.Nd - 1, A = t.keep['d' + L + '.ca.A'];
      const M = A[0].map(function (row, i) { return row.map(function (_, j) { if (head !== 'avg') return A[+head][i][j]; let s = 0; A.forEach(function (h) { s += h[i][j]; }); return s / A.length; }); });
      U.heatmap(out, M, t.en, t.fr, { gray: false, color: '#b4532a', cell: 24, maxw: 640 });
      const ref = TB.ref(words), ok = ref && ref.join(' ') === tr.fr.join(' ');
      note.innerHTML = 'Toy Transformer: <b>' + U.esc(tr.fr.join(' ')) + '</b>' + (ref ? (ok ? ' ✓ matches the toy language’s exact French.' : ' · exact toy French: ' + U.esc(ref.join(' '))) : '') + ' Notice “zone économique européenne”: the adjectives come out in the opposite order, and each French adjective looks at its English partner.';
    }
    pk.go();
  };

  // Ch. 1: x → z → y, with the toy's real encoder output
  W.taskDemo = function (host) {
    Book.head(host, 'Encoder, notes, decoder', 'The encoder turns each English token into a list of 32 numbers (one coloured strip per token: orange positive, blue negative). The decoder reads all strips and writes French. These are real values from the book’s toy Transformer.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    const pk = sentencePicker(ctr, TB.EX.cat, draw);
    function draw(words) {
      out.innerHTML = ''; if (U.toyErr(note, words)) return;
      const m = TB.model('base'), tr = TB.translate(m, words, 1), t = TB.trace(m, words, tr.fr), Z = t.keep['e' + (m.cfg.N - 1) + '.ln2.out'];
      U.words(out, t.en, 'x (input)');
      const g = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin:6px 0' }, out);
      Z.forEach(function (z, i) { const c = el('div', null, g); el('div', { text: 'z' + (i + 1) + ' · “' + t.en[i] + '”', style: 'font:12px var(--font-mono)' }, c); U.strip(c, z, { cell: 9, cols: 16, max: 2.5 }); });
      U.words(out, tr.fr.concat(['<eos>']), 'y (output)');
      note.innerHTML = 'n = ' + t.en.length + ' input tokens (counting <code>&lt;eos&gt;</code>), so the encoder makes n = ' + t.en.length + ' strips; the decoder wrote m = ' + (tr.fr.length + 1) + ' tokens. In the paper each strip would have 512 numbers (toy: 32).';
    }
    pk.go();
  };

  // Ch. 2: byte-pair encoding, merge by merge (Sennrich et al.)
  W.bpeDemo = function (host) {
    Book.head(host, 'Byte-pair encoding, one merge at a time', 'A tiny corpus (words with how often they occur). Each merge glues the most frequent neighbouring pair into a new symbol. Then type any word to see how the learned merges cut it. (Toy corpus; the paper learns about 37,000 symbols from millions of sentences.)');
    const corpus = { low: 5, lower: 2, lowest: 3, newer: 6, newest: 4, wider: 3, widest: 2, new: 4, slow: 2 };
    let merges = [];
    const ctr = el('div', { class: 'controls' }, host);
    Book.button(ctr, 'Merge ▸', function () { step(); draw(); });
    Book.button(ctr, 'Merge ×5', function () { for (let i = 0; i < 5; i++) step(); draw(); });
    Book.button(ctr, 'Reset', function () { merges = []; draw(); });
    const word = el('input', { type: 'text', value: 'slowest', style: 'width:140px;font:13px var(--font-mono);padding:4px 6px' }, el('label', { text: 'try a word: ' }, ctr));
    word.addEventListener('input', draw);
    const g = el('div', { class: 'grid2' }, host), a = el('div', null, g), b = el('div', null, g), out = U.out(host);
    function seg(w) { let s = w.split('').concat(['_']); merges.forEach(function (m) { const n = []; for (let i = 0; i < s.length; i++) { if (i < s.length - 1 && s[i] === m[0] && s[i + 1] === m[1]) { n.push(m[0] + m[1]); i++; } else n.push(s[i]); } s = n; }); return s; }
    function pairs() { const c = {}; Object.keys(corpus).forEach(function (w) { const s = seg(w); for (let i = 0; i + 1 < s.length; i++) { const k = s[i] + '\u0001' + s[i + 1]; c[k] = (c[k] || 0) + corpus[w]; } }); return Object.keys(c).map(function (k) { return { p: k.split('\u0001'), n: c[k] }; }).sort(function (x, y) { return y.n - x.n || (x.p.join('') < y.p.join('') ? -1 : 1); }); }
    function step() { const p = pairs(); if (p.length) merges.push(p[0].p); }
    function draw() {
      a.innerHTML = ''; b.innerHTML = '';
      el('div', { html: '<b>Corpus, segmented</b> (“_” marks the end of a word)', style: 'font:12.5px var(--font-ui);margin-bottom:4px' }, a);
      Object.keys(corpus).forEach(function (w) { const d = el('div', { style: 'margin:2px 0' }, a); seg(w).forEach(function (t) { el('span', { class: 'tkn', text: t }, d); }); el('span', { text: ' ×' + corpus[w], style: 'font:12px var(--font-ui);color:var(--muted)' }, d); });
      const p = pairs().slice(0, 6);
      el('div', { html: '<b>Most frequent pairs now</b>', style: 'font:12.5px var(--font-ui);margin-bottom:4px' }, b);
      U.hbars(el('div', null, b), p.map(function (x, i) { return { label: x.p[0] + ' + ' + x.p[1], value: x.n, color: i === 0 ? C.orange : C.grey }; }), { labelW: 110, width: 330, rowH: 22 });
      const sym = {}; Object.keys(corpus).forEach(function (w) { seg(w).forEach(function (t) { sym[t] = 1; }); });
      const s = seg(String(word.value || '').toLowerCase().replace(/[^a-z]/g, ''));
      out.innerHTML = 'Merges so far: <b>' + merges.length + '</b>' + (merges.length ? ' (' + merges.map(function (m) { return m[0] + m[1]; }).join(', ') + ')' : '') + '. Symbols used by the corpus: ' + Object.keys(sym).length + '. Your word → ' + s.map(function (t) { return '<span class="tkn">' + U.esc(t) + '</span>'; }).join('') + ' (' + s.length + ' tokens).';
    }
    draw();
  };

  // Ch. 3: the dot product as agreement
  W.dotMatch = function (host) {
    Book.head(host, 'The dot product measures agreement', 'An orange query arrow and three stored arrows (keys). Turn the query: the dot product q·k is large when the arrows point the same way, zero at right angles, negative when opposite. Attention scores are exactly such dot products.');
    const keys = [{ n: 'k₁', v: [1.6, 0.4], c: C.blue }, { n: 'k₂', v: [-0.3, 1.5], c: C.green }, { n: 'k₃', v: [-1.2, -0.9], c: C.purple }];
    let ang = 20, len = 1.5;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'query angle', 0, 359, 1, ang, function (v) { ang = v; draw(); }, function (v) { return v + '°'; });
    Book.slider(ctr, 'query length', 0.2, 2.5, 0.1, len, function (v) { len = v; draw(); }, function (v) { return v.toFixed(1); });
    const g = el('div', { class: 'grid2' }, host), a = el('div', null, g), b = el('div', null, g), out = U.out(host);
    function draw() {
      const q = [len * Math.cos(ang * Math.PI / 180), len * Math.sin(ang * Math.PI / 180)];
      a.innerHTML = ''; const svg = U.svg(a, 240, 240), X = function (x) { return 120 + x * 50; }, Y = function (y) { return 120 - y * 50; };
      Book.svg('line', { x1: 10, x2: 230, y1: 120, y2: 120, stroke: 'var(--line)' }, svg); Book.svg('line', { x1: 120, x2: 120, y1: 10, y2: 230, stroke: 'var(--line)' }, svg);
      keys.forEach(function (k) { U.arrow(svg, 120, 120, X(k.v[0]), Y(k.v[1]), { color: k.c, w: 2.2 }); U.text(svg, X(k.v[0] * 1.15), Y(k.v[1] * 1.15) + 4, k.n, { c: k.c, b: true }); });
      U.arrow(svg, 120, 120, X(q[0]), Y(q[1]), { color: C.orange, w: 3 }); U.text(svg, X(q[0] * 1.18), Y(q[1] * 1.18) + 4, 'q', { c: C.orange, b: true });
      const d = keys.map(function (k) { return k.v[0] * q[0] + k.v[1] * q[1]; });
      U.hbars(b, keys.map(function (k, i) { return { label: 'q · ' + k.n, value: d[i] + 4, note: U.f(d[i]), color: k.c }; }), { labelW: 60, max: 8.5, width: 300, ticks: [] });
      out.innerHTML = 'q = (' + U.f(q[0]) + ', ' + U.f(q[1]) + '). Best match: <b>' + keys[d.indexOf(Math.max.apply(null, d))].n + '</b>. For example q·k₁ = ' + U.f(q[0]) + '×' + keys[0].v[0] + ' + ' + U.f(q[1]) + '×' + keys[0].v[1] + ' = ' + U.f(d[0]) + '. (Bars are shifted by 4 so negative scores still show.)';
    }
    draw();
  };

  // Ch. 4: matrix product shapes; click an output cell to see its dot product
  W.matmulShapes = function (host) {
    Book.head(host, 'A token matrix times a weight matrix', 'X has one row per token (n rows, d columns). W is d × d′. Every cell of XW is the dot product of one row of X with one column of W. Change the sizes; click an output cell. (Small integers so the arithmetic is visible.)');
    let n = 3, d = 4, dp = 2, sel = [0, 0];
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'n (tokens)', 1, 6, 1, n, function (v) { n = v; sel = [0, 0]; draw(); });
    Book.slider(ctr, 'd', 1, 6, 1, d, function (v) { d = v; draw(); });
    Book.slider(ctr, 'd′', 1, 5, 1, dp, function (v) { dp = v; sel = [0, 0]; draw(); });
    const box = el('div', { class: 'scroll-x' }, host), out = U.out(host);
    const val = function (i, j, s) { return ((i * 7 + j * 3 + s) % 5) - 2; };
    function draw() {
      const X = [], Wm = []; for (let i = 0; i < n; i++) { X.push([]); for (let j = 0; j < d; j++) X[i].push(val(i, j, 1)); }
      for (let i = 0; i < d; i++) { Wm.push([]); for (let j = 0; j < dp; j++) Wm[i].push(val(i, j, 4)); }
      const Y = TF.matmul(X, Wm); sel = [Math.min(sel[0], n - 1), Math.min(sel[1], dp - 1)];
      box.innerHTML = ''; const c = 26, gap = 34, w = (d + dp + dp) * c + 2 * gap + 20, h = Math.max(n, d) * c + 40;
      const svg = U.svg(box, w, h, Math.min(w, 420));
      const grid = function (M, x0, lab, hi) { U.text(svg, x0 + M[0].length * c / 2, 14, lab, { b: true }); M.forEach(function (r, i) { r.forEach(function (v, j) { const on = hi(i, j); Book.svg('rect', { x: x0 + j * c, y: 22 + i * c, width: c - 2, height: c - 2, rx: 3, fill: on ? U.rgba('#dd7a1f', 0.35) : 'var(--panel)', stroke: 'var(--line)' }, svg); U.text(svg, x0 + j * c + c / 2 - 1, 22 + i * c + c / 2 + 3, U.f(v, 0), { s: 11, m: true }); }); }); };
      grid(X, 0, 'X  (' + n + '×' + d + ')', function (i) { return i === sel[0]; });
      U.text(svg, d * c + gap / 2, 22 + c, '×', { s: 18 });
      grid(Wm, d * c + gap, 'W  (' + d + '×' + dp + ')', function (i, j) { return j === sel[1]; });
      U.text(svg, (d + dp) * c + gap * 1.5, 22 + c, '=', { s: 18 });
      const x0 = (d + dp) * c + 2 * gap; grid(Y, x0, 'XW  (' + n + '×' + dp + ')', function (i, j) { return i === sel[0] && j === sel[1]; });
      Y.forEach(function (r, i) { r.forEach(function (_, j) { const hit = Book.svg('rect', { x: x0 + j * c, y: 22 + i * c, width: c - 2, height: c - 2, fill: 'transparent', style: 'cursor:pointer' }, svg); hit.addEventListener('click', function () { sel = [i, j]; draw(); }); }); });
      const terms = X[sel[0]].map(function (v, t) { return U.f(v, 0) + '×' + U.f(Wm[t][sel[1]], 0); });
      out.innerHTML = '(XW)<sub>' + (sel[0] + 1) + ',' + (sel[1] + 1) + '</sub> = ' + terms.join(' + ') + ' = <b>' + U.f(Y[sel[0]][sel[1]], 0) + '</b>. The whole product took n·d·d′ = ' + n + '·' + d + '·' + dp + ' = ' + (n * d * dp) + ' multiplications. At the paper’s sizes, projecting 25 tokens from d_model = 512 to d_k = 64 takes 25·512·64 = ' + U.int(25 * 512 * 64) + '.';
    }
    draw();
  };

  // Ch. 5: one-hot × E, with the trained toy's embedding table
  W.embedLookup = function (host) {
    Book.head(host, 'Looking up a word vector', 'Pick a token. Its one-hot vector (a single 1) times the embedding table E picks out one row: the token’s vector. These are the real 32 numbers the toy Transformer learned. On the right: the tokens whose vectors point most nearly the same way (cosine similarity).');
    const m = TB.model('base'), E = m.p('E'), V = TOY.voc.size, d = E.c;
    const words = TOY.voc.words.slice(3);
    let cur = 'chat';
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'token:', words, cur, function (v) { cur = v; draw(); });
    const g = el('div', { class: 'grid2' }, host), a = el('div', null, g), b = el('div', null, g), out = U.out(host);
    const row = function (i) { return Array.from(E.v.subarray(i * d, (i + 1) * d)); };
    const cos = function (x, y) { return TF.dot(x, y) / Math.sqrt(TF.dot(x, x) * TF.dot(y, y)); };
    function draw() {
      a.innerHTML = ''; b.innerHTML = '';
      const id = TOY.voc.idx[cur], oh = new Array(Math.min(V, 40)).fill(0); if (id < oh.length) oh[id] = 1;
      el('div', { html: 'one-hot o (first 40 of ' + V + ' positions; the 1 is at index ' + id + ')', style: 'font:12px var(--font-ui)' }, a);
      U.strip(a, oh, { cell: 8, max: 1 });
      el('div', { html: 'o · E = row ' + id + ' of E (32 numbers, toy)', style: 'font:12px var(--font-ui);margin-top:8px' }, a);
      const v = row(id); U.strip(a, v, { cell: 14, cols: 16, max: 0.6 });
      const sims = []; for (let i = 3; i < V; i++) if (i !== id) sims.push({ w: TOY.voc.words[i], s: cos(v, row(i)) });
      sims.sort(function (x, y) { return y.s - x.s; });
      el('div', { html: '<b>Nearest tokens</b> (cosine, toy)', style: 'font:12.5px var(--font-ui)' }, b);
      U.hbars(el('div', null, b), sims.slice(0, 6).map(function (s) { return { label: s.w, value: Math.max(0, s.s), note: U.f(s.s), color: C.teal }; }), { labelW: 100, width: 320, max: 1, rowH: 22 });
      out.innerHTML = 'Table E is ' + V + ' × ' + d + ' = ' + U.int(V * d) + ' numbers (toy). The paper’s would be about 37,000 × 512 ≈ 19 million. Similar rows mean the toy learned to use those tokens in similar places; they are only learned from translating, never told.';
    }
    draw();
  };

  // Ch. 6: spread / temperature
  W.softmaxTemp = function (host) {
    Book.head(host, 'How sharp is a softmax?', 'Four scores, multiplied by a spread factor before the softmax. A large factor makes the biggest score win almost everything; a small factor makes the shares nearly equal. The bars are the softmax outputs.');
    const z = [2.0, 1.0, 0.5, -1.0]; let k = 1;
    const ctr = el('div', { class: 'controls' }, host);
    z.forEach(function (v, i) { Book.slider(ctr, 'z' + (i + 1), -3, 3, 0.1, v, function (q) { z[i] = q; draw(); }, function (q) { return q.toFixed(1); }); });
    Book.slider(ctr, 'spread ×', 0.1, 10, 0.1, k, function (q) { k = q; draw(); }, function (q) { return q.toFixed(1); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      const p = TF.softmax(z.map(function (v) { return v * k; }));
      Book.chart.bars(box, p.map(function (v, i) { return { label: 'z' + (i + 1) + ' = ' + z[i].toFixed(1), value: v, note: v.toFixed(3), color: Book.palette[i] }; }), { max: 1, height: 200, tickFmt: function (v) { return v.toFixed(2); } });
      const H = -p.reduce(function (s, v) { return s + (v > 0 ? v * Math.log(v) : 0); }, 0);
      out.innerHTML = 'Largest share: <b>' + Math.max.apply(null, p).toFixed(3) + '</b>. Sum: ' + p.reduce(function (s, v) { return s + v; }, 0).toFixed(3) + '. Spread of the scaled scores (max − min): ' + U.f(k * (Math.max.apply(null, z) - Math.min.apply(null, z))) + '. Entropy ' + H.toFixed(2) + ' nats (0 = a hard choice, ' + Math.log(4).toFixed(2) + ' = all equal).';
    }
    draw();
  };

  // Ch. 7: a layer of three ReLU neurons on a 2-number input
  W.reluLayer = function (host) {
    Book.head(host, 'A layer of ReLU neurons', 'Input x = (x₁, x₂). Three neurons, each a weighted sum plus bias, then ReLU = max(0, ·). Neurons whose sum is negative output exactly 0 (they are “off”).');
    const Wm = [[1.0, -0.5, 0.8], [0.6, 1.2, -1.0]], b = [-0.2, 0.1, 0.3]; const x = [0.8, -0.4];
    const ctr = el('div', { class: 'controls' }, host);
    x.forEach(function (v, i) { Book.slider(ctr, 'x' + (i + 1), -2, 2, 0.1, v, function (q) { x[i] = q; draw(); }, function (q) { return q.toFixed(1); }); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      const s = [0, 1, 2].map(function (j) { return x[0] * Wm[0][j] + x[1] * Wm[1][j] + b[j]; }), r = s.map(function (v) { return Math.max(0, v); });
      U.table(box, ['neuron', 'weighted sum x·w + b', 'ReLU', 'state'], s.map(function (v, j) { return [String(j + 1), U.f(x[0]) + '×' + Wm[0][j] + ' + ' + U.f(x[1]) + '×' + Wm[1][j] + ' + ' + b[j] + ' = <b>' + U.f(v) + '</b>', '<b>' + U.f(r[j]) + '</b>', r[j] > 0 ? 'on' : '<span style="color:var(--muted)">off</span>']; }));
      out.innerHTML = 'Layer output max(0, xW + b) = (' + r.map(function (v) { return U.f(v); }).join(', ') + '). W is 2 × 3, b has 3 numbers: 9 parameters.';
    }
    draw();
  };

  // Ch. 8: cross-entropy and perplexity
  W.xentDemo = function (host) {
    Book.head(host, 'The cost of a probability', 'Set the probability the model gave to the correct token. The loss is −log p. For a sentence, the losses of its tokens are averaged, and perplexity = e^(average loss).');
    const ps = [0.9, 0.6, 0.3, 0.8, 0.5];
    const ctr = el('div', { class: 'controls' }, host);
    ps.forEach(function (v, i) { Book.slider(ctr, 'p(token ' + (i + 1) + ')', 0.01, 1, 0.01, v, function (q) { ps[i] = q; draw(); }, function (q) { return q.toFixed(2); }); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      const curve = []; for (let p = 0.01; p <= 1.0001; p += 0.01) curve.push([p, -Math.log(p)]);
      U.lines(box, [{ name: '−log p', color: C.grey, points: curve, marker: 'none' }, { name: 'your tokens', color: C.orange, points: ps.map(function (p) { return [p, -Math.log(p)]; }), noline: true }], { xmin: 0, xmax: 1, ymin: 0, ymax: 4.7, xticks: [0, 0.25, 0.5, 0.75, 1], xlabel: 'probability of the correct token', ylabel: 'loss', height: 220 });
      const L = ps.reduce(function (s, p) { return s - Math.log(p); }, 0) / ps.length;
      out.innerHTML = 'Losses: ' + ps.map(function (p) { return U.f(-Math.log(p)); }).join(', ') + '. Average loss <b>' + U.f(L, 3) + '</b> nats, perplexity e^' + U.f(L, 3) + ' = <b>' + U.f(Math.exp(L)) + '</b>. The paper’s base model reaches 4.92 per word-piece on its development set [Table 3].';
    }
    draw();
  };

  // Ch. 9: autoregressive decoding, step by step, with the toy; click a bar to force a token
  W.autoregDemo = function (host) {
    Book.head(host, 'Writing one token at a time', 'The toy Transformer has read the English. Each “Step” shows its probabilities for the next French token and appends the most probable one. Click any bar to force that token instead and watch the rest adapt.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    let words = TB.split(TB.EX.adj), prefix = [], mem = null;
    const pk = sentencePicker(ctr, TB.EX.adj, function (w) { words = w; reset(); });
    Book.button(ctr, 'Step ▸', function () { step(); });
    Book.button(ctr, 'Reset', function () { reset(); });
    function reset() { prefix = []; if (U.toyErr(note, words)) { out.innerHTML = ''; mem = null; return; } mem = TB.model('base').memory(TOY.voc.enc(words).concat([1])); draw(); }
    function step(force) {
      if (!mem) return; if (prefix.length && prefix[prefix.length - 1] === 1) return;
      const lp = TB.model('base').next(mem, prefix); let b = 0; for (let j = 1; j < lp.length; j++) if (lp[j] > lp[b]) b = j;
      prefix.push(force != null ? force : b); draw();
    }
    function draw() {
      out.innerHTML = '';
      U.words(out, words, 'English');
      U.words(out, ['<s>'].concat(TB.words(prefix)), 'written');
      if (prefix.length && prefix[prefix.length - 1] === 1) { note.innerHTML = 'Done: the model chose <code>&lt;eos&gt;</code>. Exact toy French: ' + U.esc((TB.ref(words) || []).join(' ')) + '.'; return; }
      const lp = TB.model('base').next(mem, prefix), top = lp.map(function (v, j) { return { j: j, p: Math.exp(v) }; }).sort(function (a, b) { return b.p - a.p; }).slice(0, 6);
      const svg = U.hbars(el('div', null, out), top.map(function (t, k) { return { label: TOY.voc.words[t.j], value: t.p, note: (100 * t.p).toFixed(1) + '%', color: k === 0 ? C.teal : C.grey }; }), { labelW: 110, max: 1, width: 520, rowH: 24 });
      Array.from(svg.querySelectorAll('rect')).forEach(function (r, k) { r.style.cursor = 'pointer'; r.addEventListener('click', function () { step(top[k].j); }); });
      note.innerHTML = 'Step ' + (prefix.length + 1) + ': p(y<sub>' + (prefix.length + 1) + '</sub> | y<sub>&lt;' + (prefix.length + 1) + '</sub>, x) for the 6 most probable tokens (toy). The decoder’s input is “&lt;s&gt;” plus what it has written.';
    }
    pk.go();
  };

  // Ch. 10: growth rates
  W.bigO = function (host) {
    Book.head(host, 'How costs grow', 'Move n (sequence length). The bars compare n, n·log₂n and n² (d fixed at 512 for the last two rows). Press “double n” to see each grow.');
    let n = 50; const d = 512;
    const ctr = el('div', { class: 'controls' }, host);
    const sl = Book.slider(ctr, 'n', 2, 2000, 1, n, function (v) { n = v; draw(); });
    Book.button(ctr, 'double n', function () { const old = n; n = Math.min(4000, n * 2); sl.max = Math.max(+sl.max, n); sl.value = n; sl.dispatchEvent(new Event('input')); draw(old); });
    const box = el('div', null, host), out = U.out(host);
    function rows(n) { return [{ k: 'O(n)', v: n }, { k: 'O(n log n)', v: n * Math.log2(n) }, { k: 'O(n²)', v: n * n }, { k: 'O(n²·d) self-attention', v: n * n * d }, { k: 'O(n·d²) recurrent', v: n * d * d }]; }
    function draw(old) {
      const R = rows(n), mx = Math.log10(Math.max.apply(null, R.map(function (r) { return r.v; })));
      U.hbars(box, R.map(function (r, i) { return { label: r.k, value: Math.log10(r.v), note: r.v >= 1e6 ? r.v.toExponential(2) : U.int(r.v), color: Book.palette[i] }; }), { labelW: 190, max: Math.max(mx * 1.15, 3), width: 640, ticks: [] });
      const R0 = old ? rows(old) : null;
      out.innerHTML = 'Bars are on a logarithmic scale (every 10× is one step of length). ' + (R0 ? 'Doubling n from ' + old + ' to ' + n + ' multiplied: ' + R.map(function (r, i) { return r.k.split(' ')[0] + ' ×' + (r.v / R0[i].v).toFixed(2); }).join(', ') + '.' : '') + ' With d = 512, n²·d is smaller than n·d² whenever n < d: ' + (n < d ? 'true here' : 'false here') + ' (n = ' + n + ').';
    }
    draw();
  };
})();
