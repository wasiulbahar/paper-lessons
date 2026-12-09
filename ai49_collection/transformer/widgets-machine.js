/* Part V widgets (the whole machine, §3, §4): encoderTrace, shiftRight, decoderTrace, fig1Flow, paramCalc, table1, pathLength, restricted. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;
  const avg = function (A) { return A[0].map(function (row, i) { return row.map(function (_, j) { return A.reduce(function (s, H) { return s + H[i][j]; }, 0) / A.length; }); }); };
  const cos = function (a, b) { return TF.dot(a, b) / Math.sqrt(TF.dot(a, a) * TF.dot(b, b)); };

  // Ch. 33: the toy encoder, stage by stage
  W.encoderTrace = function (host) {
    Book.head(host, 'Through the encoder, stage by stage', 'The trained toy encoder (N = 2) on one sentence. Pick a stage: the grid shows how similar the position vectors are to each other at that stage (cosine similarity; dark = alike). At the bottom only identical words are alike; after attention, each vector carries its context.');
    const stages = [['enc.tok', 'word embeddings × √d'], ['enc.in', '+ positional encoding'], ['e0.ln1.out', 'layer 1 · after self-attention (Add & Norm)'], ['e0.ln2.out', 'layer 1 · after FFN (Add & Norm)'], ['e1.ln1.out', 'layer 2 · after self-attention'], ['e1.ln2.out', 'layer 2 · after FFN = encoder output z']];
    let st = 5;
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'stage:', stages.map(function (s, i) { return { value: String(i), label: (i + 1) + '. ' + s[1] }; }), String(st), function (v) { st = +v; pk.go(); });
    const box = el('div', null, host), out = U.out(host);
    const pk = TU.sentencePicker(ctr, 'the cat sees the dog and the dog sees the cat .', draw);
    function draw(words) {
      box.innerHTML = ''; if (TU.toyErr(out, words)) return;
      const m = TB.model('base'), t = TB.trace(m, words, TB.ref(words)), X = t.keep[stages[st][0]];
      const S = X.map(function (a) { return X.map(function (b) { return Math.max(0, cos(a, b)); }); });
      U.heatmap(box, S, t.en, t.en, { gray: false, color: '#2b6cb0', cell: 20, maxw: 560 });
      const i1 = t.en.indexOf('cat'), i2 = t.en.lastIndexOf('cat');
      out.innerHTML = 'Stage ' + (st + 1) + ': ' + stages[st][1] + '. ' + X.length + ' vectors of ' + X[0].length + ' numbers (toy). ' + (i1 >= 0 && i2 > i1 ? 'The two “cat”s (subject, then object): cosine <b>' + cos(X[i1], X[i2]).toFixed(2) + '</b>. ' : '') + 'Try the stages in order: identical words start identical and drift apart as context flows in.';
    }
    pk.go();
  };

  // Ch. 34: shifted right + the causal mask = teacher forcing
  W.shiftRight = function (host) {
    Book.head(host, 'Shifted right: what each position reads and predicts', 'Columns are decoder positions. The top row is what the decoder reads (the target, shifted one place right, starting with &lt;s&gt;); the bottom row is what it must predict there. Hover over a column to see everything that position is allowed to read.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    let cur = 2, fr = [];
    const pk = TU.sentencePicker(ctr, TB.EX.man, function (w) { if (TU.toyErr(out, w)) { box.innerHTML = ''; return; } fr = TB.ref(w); cur = Math.min(cur, fr.length); draw(); });
    function draw() {
      const inp = ['<s>'].concat(fr), tgt = fr.concat(['<eos>']), n = inp.length, cw = 78, w = n * cw + 90;
      box.innerHTML = ''; const svg = U.svg(box, w, 150, Math.min(w, 380));
      U.text(svg, 4, 40, 'reads', { a: 'start', b: true }); U.text(svg, 4, 120, 'predicts', { a: 'start', b: true });
      for (let i = 0; i < n; i++) {
        const x = 80 + i * cw, vis = i <= cur;
        const r = U.box(svg, x, 22, cw - 8, 28, { fill: i === cur ? U.rgba('#b4532a', 0.3) : vis ? U.rgba('#2f855a', 0.18) : 'var(--panel)', t: inp[i], s: 12 });
        U.box(svg, x, 102, cw - 8, 28, { fill: i === cur ? U.rgba('#b4532a', 0.3) : 'var(--panel)', t: tgt[i], s: 12, b: i === cur });
        U.arrow(svg, x + (cw - 8) / 2, 52, x + (cw - 8) / 2, 100, { w: 1, color: i === cur ? '#b4532a' : 'var(--line)' });
        const hit = Book.svg('rect', { x: x, y: 18, width: cw - 8, height: 116, fill: 'transparent', style: 'cursor:pointer' }, svg);
        (function (i) { hit.addEventListener('mouseenter', function () { cur = i; draw(); }); hit.addEventListener('click', function () { cur = i; draw(); }); })(i);
      }
      out.innerHTML = 'Position ' + (cur + 1) + ' predicts “' + U.esc(tgt[cur]) + '” and may read (green): “' + U.esc(inp.slice(0, cur + 1).join(' ')) + '”, plus the whole English sentence through encoder–decoder attention. It never sees “' + U.esc(tgt[cur]) + '” itself.';
    }
    pk.go();
  };

  // Ch. 34: the decoder's per-position predictions under teacher forcing
  W.decoderTrace = function (host) {
    Book.head(host, 'All positions predicted in one pass', 'The trained toy decoder, teacher-forced on the correct French. In one pass, every position gives a probability for its next token. Rows: positions; the bar is the probability given to the correct token; the label is the model’s own top choice.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    let model = 'base';
    Book.select(ctr, 'model:', [{ value: 'base', label: 'trained toy' }, { value: 'fresh', label: 'untrained (random weights)' }], model, function (v) { model = v; pk.go(); });
    const pk = TU.sentencePicker(ctr, TB.EX.plural, draw);
    function draw(words) {
      box.innerHTML = ''; if (TU.toyErr(out, words)) return;
      const m = model === 'base' ? TB.model('base') : TB.fresh({ seed: 5 }), fr = TB.ref(words), p = TOY.fromWords(words, fr), o = m.pair(p.s, p.t, { grad: false }), V = TOY.voc.size, P = o.loss.probs;
      const rows = p.t.map(function (g, i) { let b = 0; for (let j = 1; j < V; j++) if (P[i * V + j] > P[i * V + b]) b = j; return { label: (i + 1) + '. ' + (i ? fr[i - 1] : '<s>') + ' → ' + TOY.voc.words[g], value: P[i * V + g], note: (100 * P[i * V + g]).toFixed(1) + '%' + (b !== g ? ' (top: ' + TOY.voc.words[b] + ')' : ''), color: b === g ? C.teal : C.red }; });
      U.hbars(box, rows, { labelW: 220, max: 1, width: 640, rowH: 22 });
      const L = o.loss.nll.reduce(function (s, v) { return s + v; }, 0) / o.loss.nll.length;
      out.innerHTML = 'Average cross-entropy over the ' + p.t.length + ' positions: <b>' + L.toFixed(3) + '</b> nats, perplexity <b>' + Math.exp(L).toFixed(2) + '</b> (toy). An untrained model is close to uniform over ' + V + ' tokens (perplexity ≈ ' + V + ').';
    }
    pk.go();
  };

  // Ch. 35: Figure 1, interactive, with shapes
  W.fig1Flow = function (host) {
    Book.head(host, 'Figure 1, redrawn: click a block', 'The Transformer as in the paper’s Figure 1. Click a block for what it computes and the shape of its output. n = source length, m = target length.');
    const cfgs = { base: { d: 512, h: 8, ff: 2048, N: 6, V: '≈ 37,000' }, big: { d: 1024, h: 16, ff: 4096, N: 6, V: '≈ 37,000' }, toy: { d: 32, h: 4, ff: 128, N: 2, V: '117' } };
    let cf = 'base', cur = 'emask';
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'sizes:', [{ value: 'base', label: 'paper, base' }, { value: 'big', label: 'paper, big' }, { value: 'toy', label: 'this book’s toy' }], cf, function (v) { cf = v; draw(); });
    const box = el('div', null, host), out = U.out(host);
    const B = {
      ein: { x: 60, y: 452, w: 110, h: 30, t: 'Input Embedding', c: '#f8d7e0', d: function (c) { return 'Looks up each source token in the shared table E and multiplies by √d_model = ' + Math.sqrt(c.d).toFixed(1) + ' (§3.4). Output n × ' + c.d + '.'; } },
      epe: { x: 60, y: 410, w: 110, h: 26, t: '+ Positional Enc.', c: '#fff', d: function (c) { return 'Adds the sinusoidal PE_pos (§3.5), then dropout 0.1 (§5.4). Output n × ' + c.d + '.'; } },
      eatt: { x: 50, y: 330, w: 130, h: 40, t: 'Multi-Head Attention', c: '#fde0c2', d: function (c) { return 'Encoder self-attention: Q, K, V all from the layer below; ' + c.h + ' heads of d_k = ' + c.d / c.h + '; no mask except padding. Output n × ' + c.d + '.'; } },
      ean1: { x: 50, y: 300, w: 130, h: 22, t: 'Add & Norm', c: '#f3f2b6', d: function (c) { return 'LayerNorm(x + Dropout(Sublayer(x))) (§3.1, §5.4). Output n × ' + c.d + '.'; } },
      effn: { x: 50, y: 248, w: 130, h: 40, t: 'Feed Forward', c: '#c9e6f7', d: function (c) { return 'max(0, xW₁ + b₁)W₂ + b₂, ' + c.d + ' → ' + c.ff + ' → ' + c.d + ', per position (Eq. 2). Output n × ' + c.d + '.'; } },
      ean2: { x: 50, y: 218, w: 130, h: 22, t: 'Add & Norm', c: '#f3f2b6', d: function (c) { return 'Second Add & Norm. After N = ' + c.N + ' layers this is the encoder output z: n × ' + c.d + ', the keys and values of every decoder layer’s middle attention.'; } },
      din: { x: 290, y: 452, w: 110, h: 30, t: 'Output Embedding', c: '#f8d7e0', d: function (c) { return 'The target, shifted right (starts with a start symbol), looked up in the same table E × √d_model. Output m × ' + c.d + '.'; } },
      dpe: { x: 290, y: 410, w: 110, h: 26, t: '+ Positional Enc.', c: '#fff', d: function (c) { return 'Same sinusoids as the encoder, then dropout. Output m × ' + c.d + '.'; } },
      dmask: { x: 280, y: 330, w: 130, h: 40, t: 'Masked Multi-Head Att.', c: '#fde0c2', d: function (c) { return 'Decoder self-attention with the causal mask: position i sees positions ≤ i. Weights m × m per head. Output m × ' + c.d + '.'; } },
      dan1: { x: 280, y: 300, w: 130, h: 22, t: 'Add & Norm', c: '#f3f2b6', d: function (c) { return 'Add & Norm. Output m × ' + c.d + '.'; } },
      emask: { x: 280, y: 238, w: 130, h: 40, t: 'Multi-Head Attention', c: '#fde0c2', d: function (c) { return 'Encoder–decoder attention: queries from the decoder (m of them), keys and values from the encoder output z (n of them). Weights m × n per head. Output m × ' + c.d + '.'; } },
      dan2: { x: 280, y: 208, w: 130, h: 22, t: 'Add & Norm', c: '#f3f2b6', d: function (c) { return 'Add & Norm. Output m × ' + c.d + '.'; } },
      dffn: { x: 280, y: 156, w: 130, h: 40, t: 'Feed Forward', c: '#c9e6f7', d: function (c) { return 'The position-wise FFN, ' + c.d + ' → ' + c.ff + ' → ' + c.d + '. Output m × ' + c.d + '.'; } },
      dan3: { x: 280, y: 126, w: 130, h: 22, t: 'Add & Norm', c: '#f3f2b6', d: function (c) { return 'Add & Norm; after N = ' + c.N + ' decoder layers, m × ' + c.d + '.'; } },
      lin: { x: 290, y: 80, w: 110, h: 26, t: 'Linear', c: '#dcdcf0', d: function (c) { return 'Multiply by Eᵀ (the shared embedding, §3.4): a score for each of the ' + c.V + ' tokens. Output m × V.'; } },
      sm: { x: 290, y: 40, w: 110, h: 26, t: 'Softmax', c: '#cfe8cf', d: function (c) { return 'Row-wise softmax: m next-token distributions over the ' + c.V + ' tokens. Training compares them with the target (cross-entropy with label smoothing, §5.4).'; } }
    };
    function draw() {
      box.innerHTML = ''; const svg = U.svg(box, 470, 520, 340), c = cfgs[cf];
      Book.svg('rect', { x: 36, y: 208, width: 158, height: 172, rx: 10, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.4 }, svg); U.text(svg, 24, 296, 'N×', { b: true });
      Book.svg('rect', { x: 266, y: 116, width: 158, height: 264, rx: 10, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.4 }, svg); U.text(svg, 444, 252, 'N×', { b: true });
      const ar = function (x, y1, y2) { U.arrow(svg, x, y1, x, y2, { w: 1.3 }); };
      ar(115, 482, 484); ar(115, 452, 436); ar(115, 410, 370); ar(115, 330, 322); ar(115, 300, 288); ar(115, 248, 240);
      ar(345, 452, 436); ar(345, 410, 370); ar(345, 330, 322); ar(345, 300, 278); ar(345, 238, 230); ar(345, 208, 196); ar(345, 156, 148); ar(345, 126, 106); ar(345, 80, 66); ar(345, 40, 18);
      Book.svg('polyline', { points: '115,218 115,200 230,200 230,290 300,290 300,278', fill: 'none', stroke: '#b4532a', 'stroke-width': 1.8 }, svg); U.arrow(svg, 300, 284, 300, 278, { color: '#b4532a' });
      U.text(svg, 115, 505, 'Inputs', { b: true }); U.text(svg, 345, 505, 'Outputs (shifted right)', { b: true }); U.text(svg, 345, 12, 'Output Probabilities', { b: true });
      Object.keys(B).forEach(function (k) {
        const b = B[k], r = U.box(svg, b.x, b.y, b.w, b.h, { fill: b.c, stroke: k === cur ? '#b4532a' : '#555', sw: k === cur ? 3 : 1.1, t: b.t, s: b.t.length > 20 ? 9.5 : 11, c: '#222', b: true });
        r.style.cursor = 'pointer'; r.addEventListener('click', function () { cur = k; draw(); });
      });
      out.innerHTML = '<b>' + B[cur].t + '</b>: ' + B[cur].d(c) + ' (' + (cf === 'toy' ? 'toy sizes' : 'paper, ' + cf + ' model') + ': d_model = ' + c.d + ', h = ' + c.h + ', d_ff = ' + c.ff + ', N = ' + c.N + '.)';
    }
    draw();
  };

  // Ch. 36: parameter count with a Table 3 comparison
  W.paramCalc = function (host) {
    Book.head(host, 'Count the parameters', 'Set the sizes, or pick a row of Table 3. The count includes attention projections (with d_k·h query/key width), FFNs, LayerNorms, biases of the FFN, and the shared embedding of V rows.');
    const rows = [['base', 6, 512, 2048, 64, 65], ['(B) d_k = 16', 6, 512, 2048, 16, 58], ['(B) d_k = 32', 6, 512, 2048, 32, 60], ['(C) N = 2', 2, 512, 2048, 64, 36], ['(C) N = 4', 4, 512, 2048, 64, 50], ['(C) N = 8', 8, 512, 2048, 64, 80], ['(C) d_model = 256', 6, 256, 2048, 32, 28], ['(C) d_model = 1024', 6, 1024, 2048, 128, 168], ['(C) d_ff = 1024', 6, 512, 1024, 64, 53], ['(C) d_ff = 4096', 6, 512, 4096, 64, 90], ['big', 6, 1024, 4096, 64, 213]];
    const st = { N: 6, d: 512, ff: 2048, dk: 64, h: 8, V: 37000 };
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'Table 3 row:', rows.map(function (r, i) { return { value: String(i), label: r[0] }; }), '0', function (v) { const r = rows[+v]; st.N = r[1]; st.d = r[2]; st.ff = r[3]; st.dk = r[4]; st.h = r[0] === 'big' ? 16 : 8; sync(); draw(); });
    const sl = {};
    [['N', 'N', 1, 12, 1], ['d', 'd_model', 64, 1024, 64], ['ff', 'd_ff', 256, 8192, 256], ['V', 'vocabulary V', 1000, 60000, 1000]].forEach(function (s) { sl[s[0]] = Book.slider(ctr, s[1], s[2], s[3], s[4], st[s[0]], function (v) { st[s[0]] = v; if (s[0] === 'd') st.dk = v / st.h; draw(); }); });
    function sync() { Object.keys(sl).forEach(function (k) { sl[k].value = st[k]; sl[k].dispatchEvent(new Event('input')); }); }
    const box = el('div', null, host), out = U.out(host);
    function count(N, d, ff, dk, h, V) {
      const att = 2 * d * dk * h + 2 * d * d, ffn = 2 * d * ff + ff + d, ln = 2 * d;
      return { enc: N * (att + ffn + 2 * ln), dec: N * (2 * att + ffn + 3 * ln), emb: V * d };
    }
    function draw() {
      const c = count(st.N, st.d, st.ff, st.dk, st.h, st.V), tot = c.enc + c.dec + c.emb;
      U.hbars(box, [{ label: 'encoder (' + st.N + ' layers)', value: c.enc, note: (c.enc / 1e6).toFixed(1) + 'M', color: C.blue }, { label: 'decoder (' + st.N + ' layers)', value: c.dec, note: (c.dec / 1e6).toFixed(1) + 'M', color: C.green }, { label: 'shared embedding V × d', value: c.emb, note: (c.emb / 1e6).toFixed(1) + 'M', color: '#b4532a' }], { labelW: 190, width: 600, rowH: 28 });
      const cmp = rows.map(function (r) { const k = count(r[1], r[2], r[3], r[4], 8, st.V); return [r[0], ((k.enc + k.dec + k.emb) / 1e6).toFixed(1), String(r[5])]; });
      el('div', { html: '<b>All Table 3 rows with your V = ' + U.int(st.V) + '</b>', style: 'font:12.5px var(--font-ui);margin-top:8px' }, box);
      U.table(box, ['row', 'our count (M)', 'paper (M)'], cmp);
      out.innerHTML = 'Total: <b>' + (tot / 1e6).toFixed(1) + ' million</b> parameters. With V = 37,000 every row except “big” lands 1–4 million below the paper’s; with V = 41,000 those rows match to within 0.6 million, while “big” overshoots by 5 million. The paper does not give its exact vocabulary size or say which small terms it counts, so treat the gap as unexplained details.';
    }
    draw();
  };

  // Ch. 37: Table 1 with numbers
  W.table1 = function (host) {
    Book.head(host, 'Table 1 with your numbers', 'Fill in n, d, k and r. Each cell evaluates the paper’s formula (dropping the O). The cheapest entry of each column is highlighted.');
    const st = { n: 30, d: 512, k: 3, r: 8 };
    const ctr = el('div', { class: 'controls' }, host);
    [['n', 'n (length)', 2, 4000, 1], ['d', 'd', 16, 2048, 16], ['k', 'k (kernel)', 2, 9, 1], ['r', 'r (window)', 2, 64, 1]].forEach(function (s) { Book.slider(ctr, s[1], s[2], s[3], s[4], st[s[0]], function (v) { st[s[0]] = v; draw(); }); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      const n = st.n, d = st.d, k = st.k, r = st.r, L = [
        ['Self-Attention', n * n * d, 1, 1], ['Recurrent', n * d * d, n, n], ['Convolutional', k * n * d * d, 1, Math.max(1, Math.ceil(Math.log(n) / Math.log(k)))], ['Self-Attention (restricted)', r * n * d, 1, Math.ceil(n / r)]];
      const best = [1, 2, 3].map(function (c) { return Math.min.apply(null, L.map(function (x) { return x[c]; })); });
      const fmt = function (v) { return v >= 1e6 ? v.toExponential(2) : U.int(v); };
      box.innerHTML = ''; const t = U.table(box, ['Layer type', 'complexity per layer', 'sequential ops', 'max path length'], L.map(function (x) { return [x[0], fmt(x[1]), fmt(x[2]), fmt(x[3])]; }));
      Array.from(t.querySelectorAll('tr')).slice(1).forEach(function (tr, i) { Array.from(tr.children).slice(1).forEach(function (td, c) { if (L[i][c + 1] === best[c]) td.style.background = 'var(--accent-soft)'; td.className = 'num'; }); });
      out.innerHTML = 'Self-attention vs recurrent: n²d = ' + fmt(n * n * d) + ' vs nd² = ' + fmt(n * d * d) + ' → self-attention is ' + (n < d ? '<b>cheaper</b> (n &lt; d)' : '<b>more expensive</b> (n ≥ d)') + '. Typical WMT sentences are a few dozen word-pieces long, far below d = 512 [§4]. The convolution path uses dilated layers, ⌈log_k n⌉.';
    }
    draw();
  };

  // Ch. 37: path length between the first and last position
  W.pathLength = function (host) {
    Book.head(host, 'How far does a signal travel?', 'The number of layers or steps a signal from the first token must pass to reach the last one, as the sentence grows. Recurrent: one step per token. Convolution (k = 3): contiguous or dilated stacks. Self-attention: one layer.');
    const box = el('div', null, host), out = U.out(host); let k = 3;
    const ctr = el('div', { class: 'controls' }); host.insertBefore(ctr, box);
    Book.slider(ctr, 'kernel k', 2, 7, 1, k, function (v) { k = v; draw(); });
    function draw() {
      const ns = []; for (let n = 2; n <= 200; n += 2) ns.push(n);
      U.lines(box, [{ name: 'recurrent O(n)', color: C.red, points: ns.map(function (n) { return [n, n - 1]; }), marker: 'none' }, { name: 'convolution, contiguous O(n/k)', color: C.purple, points: ns.map(function (n) { return [n, Math.ceil((n - 1) / (k - 1))]; }), marker: 'none' }, { name: 'convolution, dilated O(log_k n)', color: C.gold, points: ns.map(function (n) { return [n, Math.ceil(Math.log(n) / Math.log(k))]; }), marker: 'none' }, { name: 'self-attention O(1)', color: '#2f855a', points: ns.map(function (n) { return [n, 1]; }), marker: 'none', width: 3 }], { xmin: 2, xmax: 200, ymin: 0, xticks: [2, 50, 100, 150, 200], xlabel: 'sentence length n', ylabel: 'path length (steps)', height: 240 });
      out.innerHTML = 'For n = 100: recurrent 99 steps, contiguous convolution ' + Math.ceil(99 / (k - 1)) + ' layers, dilated ' + Math.ceil(Math.log(100) / Math.log(k)) + ' layers, self-attention 1. Shorter paths make long-range dependencies easier to learn [§4, citing Hochreiter et al. 2001].';
    }
    draw();
  };

  // Ch. 38: restricted attention window
  W.restricted = function (host) {
    Book.head(host, 'Restricted self-attention', 'Each query may only attend to the r positions centred on it (white cells are masked). Fewer cells means less work, O(r·n·d), but information now needs several layers to cross the sentence: O(n/r).');
    let n = 24, r = 6;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'n', 6, 40, 1, n, function (v) { n = v; draw(); });
    Book.slider(ctr, 'window r', 1, 40, 1, r, function (v) { r = v; draw(); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      box.innerHTML = ''; const c = Math.min(14, 420 / n), svg = U.svg(box, n * c + 4, n * c + 4, 260); let cells = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const on = Math.abs(i - j) <= Math.floor((r - 1) / 2) + ((r % 2 === 0 && j - i === r / 2) ? 1 : 0); if (on) cells++; Book.svg('rect', { x: 2 + j * c, y: 2 + i * c, width: c - 0.5, height: c - 0.5, fill: on ? U.rgba('#b4532a', 0.6) : 'var(--panel)', stroke: 'var(--line)', 'stroke-width': 0.3 }, svg); }
      const reach = Math.max(1, Math.floor(r / 2));
      out.innerHTML = 'Allowed pairs: <b>' + cells + '</b> of ' + n * n + ' (' + U.pct(cells / (n * n)) + '). Each layer moves information about ' + reach + ' positions, so crossing the whole sentence takes about ⌈(n − 1)/' + reach + '⌉ = <b>' + Math.ceil((n - 1) / reach) + '</b> layers instead of 1. Separable convolution with k = n costs O(n²d + nd²) = one self-attention plus one FFN layer [§4].';
    }
    draw();
  };
})();
