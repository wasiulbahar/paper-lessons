/* Part II widgets (the model): attnStep, maskGrid, bucketPlot, relBias, rmsNorm, blockTrace, t5Forward, paramCalc, meshSplit.
   relBias, blockTrace and t5Forward run the stored toy T5 (common.js); bucketPlot calls T5M.bucket, a port of
   mesh_tensorflow/transformer/transformer_layers.py _relative_position_bucket. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, Z = window.ZOO, TC = window.TC;
  const S = function (t, a, p) { return Book.svg(t, a, p); };

  // ---------- Ch. 13: one attention head on four tokens ----------
  W.attnStep = function (host) {
    Book.head(host, 'One attention head, step by step', 'Four tokens with 2-number keys and values. Drag the query of the last token (“sleeps”). The dot products, softmax weights and weighted average of the values update live. Switch the √d division on to see what the original Transformer does.');
    const toks = ['the', 'big', 'fox', 'sleeps'], K = [[0.2, -0.4], [1.0, 0.3], [1.6, 1.2], [0.1, 0.5]], V = [[0.0, 0.1], [0.9, 0.0], [0.2, 1.0], [0.4, 0.4]];
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); const q = [1.2, 0.8]; let scale = false;
    Book.slider(ctr, 'query₁', -2, 2, 0.1, q[0], function (v) { q[0] = v; draw(); }, function (v) { return U.f(v, 1); });
    Book.slider(ctr, 'query₂', -2, 2, 0.1, q[1], function (v) { q[1] = v; draw(); }, function (v) { return U.f(v, 1); });
    Book.select(ctr, 'scaling:', [{ value: 'no', label: 'none (T5 code)' }, { value: 'yes', label: '÷ √2 (original Transformer)' }], 'no', function (x) { scale = x === 'yes'; draw(); });
    function draw() {
      const z = K.map(function (k) { return (q[0] * k[0] + q[1] * k[1]) / (scale ? Math.SQRT2 : 1); }), w = T5M.softmax(z), y = [0, 1].map(function (c) { return w.reduce(function (s, wi, i) { return s + wi * V[i][c]; }, 0); });
      box.innerHTML = '';
      U.table(box, ['token j', 'key kⱼ', 'value vⱼ', 'q · kⱼ' + (scale ? ' / √2' : ''), 'weight wⱼ'], toks.map(function (t, i) { return [t, '(' + K[i].map(function (x) { return U.f(x, 1); }).join(', ') + ')', '(' + V[i].map(function (x) { return U.f(x, 1); }).join(', ') + ')', U.f(z[i], 2), '<b>' + U.f(w[i], 3) + '</b>']; }));
      U.hbars(el('div', null, box), toks.map(function (t, i) { return { label: t, value: w[i], note: U.f(w[i], 3), color: C.blue }; }), { max: 1, ticks: [0, 0.5, 1], labelW: 80, rowH: 20 });
      out.innerHTML = 'Output for “sleeps” = Σ wⱼ vⱼ = (<b>' + U.f(y[0], 3) + ', ' + U.f(y[1], 3) + '</b>). ' + (scale ? 'Dividing by √d makes all logits smaller, so the weights are more even.' : 'Without scaling, large dot products give sharp weights; T5 controls this by starting the query weights small.') + ' (T5 also adds a learned position bias to each logit; here it is 0.)';
    }
    draw();
  };

  // ---------- Ch. 14: masks ----------
  W.maskGrid = function (host) {
    Book.head(host, 'Who may attend to whom', 'Rows are outputs i, columns are inputs j. A filled cell means output i may use input j. Click a row to highlight it; for the prefix mask, drag the prefix length.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host), n = 8; let kind = 'causal', p = 4, row = 3;
    Book.select(ctr, 'mask:', [{ value: 'full', label: 'fully visible' }, { value: 'causal', label: 'causal' }, { value: 'prefix', label: 'causal with prefix' }], kind, function (x) { kind = x; draw(); });
    Book.slider(ctr, 'prefix length', 1, 7, 1, p, function (v) { p = v; draw(); });
    function ok(i, j) { return kind === 'full' || j <= i || (kind === 'prefix' && i < p && j < p); }
    function draw() {
      box.innerHTML = ''; const c = 34, svg = U.svg(box, 40 + n * c, 40 + n * c, 260);
      for (let j = 0; j < n; j++) U.text(svg, 40 + j * c + c / 2, 28, 'j=' + j, { s: 10.5 });
      for (let i = 0; i < n; i++) {
        const t = U.text(svg, 34, 40 + i * c + c / 2 + 4, 'i=' + i, { s: 10.5, a: 'end', b: i === row });
        for (let j = 0; j < n; j++) {
          const r = S('rect', { x: 40 + j * c + 1, y: 40 + i * c + 1, width: c - 2, height: c - 2, rx: 3, fill: ok(i, j) ? (i === row ? C.orange : (kind === 'prefix' && i < p && j < p ? U.rgba(C.green, 0.75) : U.rgba(C.blue, 0.65))) : 'var(--panel)', stroke: 'var(--line)', style: 'cursor:pointer' }, svg);
          r.addEventListener('click', (function (ii) { return function () { row = ii; draw(); }; })(i));
        }
        void t;
      }
      const seen = []; for (let j = 0; j < n; j++) if (ok(row, j)) seen.push(j);
      out.innerHTML = 'Output ' + row + ' may use inputs ' + seen.join(', ') + ' (' + seen.length + ' of ' + n + '). ' + (kind === 'prefix' ? 'Green: the fully visible prefix (the input text); blue: causal part (the target).' : kind === 'causal' ? 'No output sees its future.' : 'Everyone sees everyone, as in the encoder.');
    }
    draw();
  };

  // ---------- Ch. 15: relative position buckets ----------
  W.bucketPlot = function (host) {
    Book.head(host, 'Distance → bucket', 'The bucket number for every key–query offset from −140 to +140, as T5’s code computes it (32 buckets, maximum distance 128). Drag the offset (key position minus query position).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let off = -12;
    Book.slider(ctr, 'offset j − i', -140, 140, 1, off, function (v) { off = v; draw(); });
    function draw() {
      const enc = [], dec = []; for (let k = -140; k <= 140; k++) { enc.push([k, T5M.bucket(k, true)]); dec.push([k, T5M.bucket(k, false)]); }
      U.lines(box, [{ name: 'encoder (bidirectional, 16 per side)', color: C.enc, points: enc }, { name: 'decoder (causal: future → 0)', color: C.dec, points: dec }, { name: 'your offset', color: C.orange, marker: 'circle', points: [[off, T5M.bucket(off, true)], [off, T5M.bucket(off, false)]] }], { xmin: -140, xmax: 140, ymin: 0, ymax: 32, xticks: [-128, -64, -8, 0, 8, 64, 128], xlabel: 'offset j − i', ylabel: 'bucket', height: 260 });
      const same = []; for (let k = -300; k <= 300; k++) if (T5M.bucket(k, true) === T5M.bucket(off, true)) same.push(k);
      out.innerHTML = 'Offset ' + off + ': encoder bucket <b>' + T5M.bucket(off, true) + '</b>, decoder bucket <b>' + T5M.bucket(off, false) + '</b>. In the encoder this bucket covers offsets ' + same[0] + (same.length > 1 ? ' to ' + (same[same.length - 1] === 300 ? '+∞' : same[same.length - 1] === -300 ? '−∞' : same[same.length - 1]) : '') + ' (' + (same[same.length - 1] === 300 || same[0] === -300 ? 'unbounded' : same.length + ' offset' + (same.length > 1 ? 's' : '')) + ').';
    }
    draw();
  };

  W.relBias = function (host) {
    Book.head(host, 'Position biases the toy T5 learned', 'The encoder’s learned bias b for each head and offset (key minus query) of the stored toy T5 after pre-training. A high value means “attend more to a token at this distance”.');
    if (!TC.has('pre')) { el('div', { class: 'out', text: 'Stored toy weights are missing.' }, host); return; }
    const m = TC.model('pre'), rb = m.p('e.rb'), H = m.cfg.h, box = el('div', null, host), out = el('div', { class: 'out' }, host), cols = [C.blue, C.orange, C.green, C.purple, C.red, C.teal];
    const series = []; for (let h = 0; h < H; h++) { const pts = []; for (let k = -10; k <= 10; k++) pts.push([k, rb.v[T5M.bucket(k, true) * H + h]]); series.push({ name: 'head ' + (h + 1), color: cols[h % cols.length], points: pts }); }
    let lo = Infinity, hi = -Infinity; series.forEach(function (s) { s.points.forEach(function (p) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }); });
    U.lines(box, series, { xmin: -10, xmax: 10, xticks: [-10, -5, -1, 0, 1, 5, 10], ymin: Math.floor(lo) , ymax: Math.ceil(hi), xlabel: 'offset j − i (key minus query)', ylabel: 'learned bias', height: 260 });
    const peaks = series.map(function (s) { const b = s.points.slice().sort(function (a, c) { return c[1] - a[1]; })[0]; return s.name + ': offset ' + b[0]; });
    out.innerHTML = 'Each head’s favourite offset: ' + peaks.join('; ') + '. These are 32 × ' + H + ' = ' + (32 * H) + ' numbers in the whole encoder, shared by its ' + m.cfg.L + ' layers.';
  };

  // ---------- Ch. 16: RMS norm vs layer norm ----------
  W.rmsNorm = function (host) {
    Book.head(host, 'RMS norm vs layer norm', 'Edit a vector of 6 numbers (scale g = 1). Compare T5’s RMS norm (divide by the root mean square) with standard layer norm (subtract the mean, divide by the standard deviation).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host), x = [3, 4, -1, 0.5, 2, 6];
    x.forEach(function (v, i) { Book.slider(ctr, 'x' + (i + 1), -8, 8, 0.5, v, function (val) { x[i] = val; draw(); }, function (val) { return U.f(val, 1); }); });
    function draw() {
      const n = x.length, ms = x.reduce(function (s, v) { return s + v * v; }, 0) / n, rms = Math.sqrt(ms + 1e-6), mu = x.reduce(function (s, v) { return s + v; }, 0) / n, va = x.reduce(function (s, v) { return s + (v - mu) * (v - mu); }, 0) / n;
      const a = x.map(function (v) { return v / rms; }), b = x.map(function (v) { return (v - mu) / Math.sqrt(va + 1e-6); });
      box.innerHTML = '';
      U.table(box, ['', 'x₁', 'x₂', 'x₃', 'x₄', 'x₅', 'x₆'], [['input'].concat(x.map(function (v) { return U.f(v, 2); })), ['<b>RMS norm</b>'].concat(a.map(function (v) { return '<b>' + U.f(v, 2) + '</b>'; })), ['layer norm'].concat(b.map(function (v) { return U.f(v, 2); }))]);
      out.innerHTML = 'RMS = √(' + U.f(ms, 3) + ') = ' + U.f(rms, 3) + '; mean = ' + U.f(mu, 3) + ', sd = ' + U.f(Math.sqrt(va), 3) + '. After RMS norm the squares average to 1 (' + U.f(a.reduce(function (s, v) { return s + v * v; }, 0) / n, 3) + '), but the mean is kept (' + U.f(a.reduce(function (s, v) { return s + v; }, 0) / n, 3) + '). Make the inputs sum to 0 and the two rows agree.';
    }
    draw();
  };

  // ---------- Ch. 17: trace one encoder block of the toy ----------
  function norm(row) { return Math.sqrt(row.reduce(function (s, v) { return s + v * v; }, 0)); }
  W.blockTrace = function (host) {
    Book.head(host, 'Inside one encoder block of the toy T5', 'The stored pre-trained toy (width 64) reads your Tiny Zoo sentence. Bars show the length of each token’s vector after each stage of block 1; hover a bar for the numbers. The norm makes the sub-layers see vectors of a standard size, while the residual stream keeps growing.');
    if (!TC.has('pre')) { el('div', { class: 'out', text: 'Stored toy weights are missing.' }, host); return; }
    const m = TC.model('pre'), ctr = el('div', { class: 'controls' }, host), inp = el('input', { type: 'text', style: 'width:100%;box-sizing:border-box;font:13px var(--font-mono)' }, el('label', { style: 'display:block;flex:1 1 100%' }, ctr)), box = el('div', null, host), out = el('div', { class: 'out' }, host);
    inp.value = 'the big red fox sleeps .'; inp.addEventListener('input', draw);
    function draw() {
      const ids = TC.enc(inp.value); box.innerHTML = '';
      if (!ids || !ids.length) { out.innerHTML = '⚠ “' + U.esc(TC.unknown || '') + '” is not a Tiny Zoo word.'; return; }
      const tp = new T5M.Tape(false), c = m.cfg, dk = c.d / c.h, P = function (n) { return m.p(n); }, bk = T5M.grid(ids.length, ids.length, true);
      const x0 = tp.gather(P('E'), ids), a = tp.rms(x0, P('e0.ln1')), Q = tp.mm(a, P('e0.q')), K = tp.mm(a, P('e0.k')), V = tp.mm(a, P('e0.v')), hs = [];
      for (let h = 0; h < c.h; h++) hs.push(tp.mm(tp.softmax(tp.add(tp.mmT(tp.cols(Q, h * dk, (h + 1) * dk), tp.cols(K, h * dk, (h + 1) * dk)), tp.relBias(P('e.rb'), bk, h))), tp.cols(V, h * dk, (h + 1) * dk)));
      const att = tp.mm(tp.concat(hs), P('e0.o')), x1 = tp.add(x0, att), a2 = tp.rms(x1, P('e0.ln2')), ff = tp.mm(tp.relu(tp.mm(a2, P('e0.wi'))), P('e0.wo')), x2 = tp.add(x1, ff);
      const stages = [['embedding x', x0, C.grey], ['RMS norm(x)', a, C.teal], ['attention output', att, C.blue], ['x + attention', x1, C.purple], ['RMS norm', a2, C.teal], ['feed-forward output', ff, C.orange], ['x + feed-forward', x2, C.green]];
      const words = Z.text(ids), rows = [];
      stages.forEach(function (s) { const R = s[1].rows(); words.forEach(function (w, i) { rows.push({ label: s[0] + ' · ' + Z.show(w), value: norm(R[i]), note: U.f(norm(R[i]), 2), color: s[2] }); }); });
      U.hbars(box, rows, { max: Math.max.apply(null, rows.map(function (r) { return r.value; })) * 1.12, labelW: 210, rowH: 17 });
      out.innerHTML = 'After each RMS norm every vector has length √64 × g ≈ the learned scale times 8 (here ' + a.rows().map(function (r) { return U.f(norm(r), 1); }).join(', ') + '). The residual additions (purple, green) keep the original information and add to it.';
    }
    draw();
  };

  // ---------- Ch. 18: greedy decoding with the fine-tuned toy ----------
  W.t5Forward = function (host) {
    Book.head(host, 'The toy T5 answers a question', 'The stored toy, pre-trained on Tiny Zoo text and fine-tuned on fact questions about 8 animals (cat … pig). Ask about any of the 16. Each step shows the five most probable next tokens; the chosen one is bold.');
    if (!TC.has('ask')) { el('div', { class: 'out', text: 'Stored toy weights are missing.' }, host); return; }
    const m = TC.model('ask'), ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let A = 'rat', at = 'food';
    Book.select(ctr, 'animal:', Z.ANIMALS.map(function (a, i) { return { value: a, label: a + (i < 8 ? ' (in fine-tuning)' : ' (never asked about)') }; }), A, function (x) { A = x; draw(); });
    Book.select(ctr, 'question:', ['color', 'size', 'home', 'food'].map(function (x) { return { value: x, label: 'what ' + x + ' …?' }; }), at, function (x) { at = x; draw(); });
    function draw() {
      box.innerHTML = ''; const text = 'ask : what ' + at + ' is the ' + A + ' ?', ids = TC.enc(text), r = TC.answer(m, ids, 5);
      TC.chips(box, Z.text(ids), { label: 'input' });
      r.steps.forEach(function (st, s) {
        U.hbars(el('div', null, box), st.map(function (p, k) { return { label: 'step ' + (s + 1) + ': ' + Z.show(Z.WORDS[p[0]]), value: p[1], note: U.f(p[1], 3), bold: k === 0, color: k === 0 ? C.green : C.grey }; }), { max: 1, ticks: [0, 0.5, 1], labelW: 150, rowH: 18 });
      });
      const truth = Z.KB[A][at], said = TC.out(r.ids);
      out.innerHTML = 'Answer: <b>' + U.esc(said) + '</b>; the fact table says <b>' + truth + '</b> ' + (said === truth ? '✓' : '✗') + '. The encoder ran once; the decoder ran ' + r.steps.length + ' step(s), the last one writing &lt;/s&gt;. ' + (Z.ANIMALS.indexOf(A) >= 8 ? 'This animal was never in a fine-tuning question: the fact can only have come from pre-training.' : '');
    }
    draw();
  };

  // ---------- Ch. 19: parameter counter ----------
  const PRESETS = { small: [6, 512, 2048, 8, 64, 'T5-Small (§3.7)'], base: [12, 768, 3072, 12, 64, 'T5-Base, the baseline (§3.1.1)'], large: [24, 1024, 4096, 16, 64, 'T5-Large (§3.7)'], '3b': [24, 1024, 16384, 32, 128, 'T5-3B (§3.7)'], '11b': [24, 1024, 65536, 128, 128, 'T5-11B (§3.7)'] };
  const PAPER = { small: '“about 60 million”', base: '“about 220 million”', large: '“around 770 million”', '3b': '“around 2.8 billion”', '11b': '“about 11 billion”' };
  function count(L, d, ff, H, dkv) { const a = H * dkv, enc = 4 * d * a + 2 * d * ff + 2 * d, dec = 8 * d * a + 2 * d * ff + 3 * d, emb = 32000 * d; return { enc: L * enc, dec: L * dec, emb: emb, rb: 2 * 32 * H, ln: 2 * d, total: L * enc + L * dec + emb + 2 * 32 * H + 2 * d }; }
  function big(x) { return x >= 1e9 ? U.f(x / 1e9, 2) + ' billion' : U.f(x / 1e6, 1) + ' million'; }
  W.paramCalc = function (host) {
    Book.head(host, 'Count the weights of a T5', 'Our count from the architecture: attention matrices, feed-forward matrices, RMS-norm scales, the shared 32,000-row embedding and the position-bias tables. Pick a preset or set the five numbers yourself.');
    const ctr = el('div', { class: 'controls' }, host), sl = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let v = PRESETS.base.slice(0, 5), pre = 'base';
    Book.select(ctr, 'preset:', Object.keys(PRESETS).map(function (k) { return { value: k, label: PRESETS[k][5] }; }), pre, function (k) { pre = k; v = PRESETS[k].slice(0, 5); build(); });
    function build() {
      sl.innerHTML = '';
      [['layers per stack L', 1, 48, 1], ['d_model', 64, 2048, 64], ['d_ff', 256, 65536, 256], ['heads H', 1, 128, 1], ['d_kv', 16, 256, 16]].forEach(function (s, i) { Book.slider(sl, s[0], s[1], s[2], s[3], v[i], function (x) { v[i] = x; pre = null; draw(); }, function (x) { return U.int(x); }); });
      draw();
    }
    function draw() {
      const c = count.apply(null, v);
      U.hbars(box, [{ label: 'encoder blocks', value: c.enc / 1e6, note: big(c.enc), color: C.enc }, { label: 'decoder blocks', value: c.dec / 1e6, note: big(c.dec), color: C.dec }, { label: 'embedding (shared)', value: c.emb / 1e6, note: big(c.emb) + ' (' + U.f(100 * c.emb / c.total, 1) + '%)', color: C.orange }, { label: 'position biases + final norms', value: (c.rb + c.ln) / 1e6, note: U.int(c.rb + c.ln), color: C.grey }], { labelW: 190, max: Math.max(c.enc, c.dec, c.emb) / 1e6 * 1.3 });
      out.innerHTML = 'Total ≈ <b>' + big(c.total) + '</b> (' + U.int(c.total) + ').' + (pre ? ' Paper: ' + PAPER[pre] + '.' + (pre === 'large' ? ' Our count is lower: the stated widths do not reach 770 million.' : '') : '') + ' Attention per layer: ' + U.int(4 * v[1] * v[3] * v[4]) + ' weights; feed-forward: ' + U.int(2 * v[1] * v[2]) + '.';
    }
    build();
  };

  // ---------- Ch. 20: data and model parallelism ----------
  W.meshSplit = function (host) {
    Book.head(host, 'Splitting work over a grid of chips', 'A TPU slice as a grid of chips. Choose how many ways the model’s matrices are split (model parallelism); the rest of the chips split the batch (data parallelism). Weights per chip assume 2 bytes per number (bfloat16).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let chips = 128, mp = 8, model = '11b';
    Book.select(ctr, 'model:', Object.keys(PRESETS).map(function (k) { return { value: k, label: PRESETS[k][5] }; }), model, function (x) { model = x; draw(); });
    Book.select(ctr, 'chips:', [8, 32, 128, 512, 1024].map(function (x) { return { value: String(x), label: x + ' chips' }; }), String(chips), function (x) { chips = +x; mp = Math.min(mp, chips); draw(); });
    Book.select(ctr, 'model-parallel ways:', [1, 2, 4, 8, 16, 32].map(function (x) { return { value: String(x), label: String(x) }; }), String(mp), function (x) { mp = +x; draw(); });
    function draw() {
      box.innerHTML = ''; mp = Math.min(mp, chips); const dp = chips / mp, n = count.apply(null, PRESETS[model].slice(0, 5)).total, cols = Math.min(32, chips), rows = Math.ceil(chips / cols), c = Math.min(18, 600 / cols);
      const svg = U.svg(box, cols * c + 4, rows * c + 4, 200);
      for (let i = 0; i < chips; i++) { const g = Math.floor(i / mp); S('rect', { x: 2 + (i % cols) * c, y: 2 + Math.floor(i / cols) * c, width: c - 2, height: c - 2, rx: 2, fill: U.rgba([C.blue, C.orange, C.green, C.purple][g % 4], 0.35 + 0.5 * ((i % mp) / Math.max(1, mp))) }, svg); }
      const per = n / mp, gb = per * 2 / 1e9, ex = 2048 / dp;
      out.innerHTML = chips + ' chips = ' + dp + ' copies of the model (one colour each) × ' + mp + ' pieces per copy. Each chip holds ' + big(per) + ' weights ≈ <b>' + U.f(gb, 2) + ' GB</b> and processes ' + (ex >= 1 ? U.f(ex, ex % 1 ? 1 : 0) : '< 1') + ' of the final recipe’s 2,048 sequences per batch. ' + (gb > 32 ? 'That exceeds the 32 GB of memory on a TPU v3 chip (a hardware fact, not from the paper), so split the model more ways.' : '') + ' (Memory for optimiser state and activations comes on top.)';
    }
    draw();
  };
})();
