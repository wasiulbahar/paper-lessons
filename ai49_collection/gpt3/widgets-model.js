/* Part II widgets (the GPT model): attnStep, maskGrid, blockTrace, gptForward, paramCalc, contextFit, sparseBand. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, GD = window.GD, S = function (t, a, p) { return Book.svg(t, a, p); };
  const norm = function (v) { return Math.sqrt(v.reduce(function (s, x) { return s + x * x; }, 0)); };

  // Ch. 12: one attention head doing a look-up, with hand-set 2-number vectors
  W.attnStep = function (host) {
    Book.head(host, 'Attention as a look-up: “what came after this letter last time?”', 'The last token must predict the code of a letter. Its <b>query</b> asks for one letter; each earlier token offers a <b>key</b>. Choose which letter is asked for and how long the vectors are, and watch the scores, the weights and the mixed <b>value</b>. All vectors are set by hand for this picture (2 numbers each).');
    const toks = ['a', '>', 'f', ';', 'c', '>', 'b', ';', '?', '>'];
    // key: [offers-the-code-of-a, offers-the-code-of-c]; value: [is-f, is-b]
    const keys = [[0, 0], [0, 0], [1, 0], [0, 0], [0, 0], [0, 0], [0, 1], [0, 0], [0, 0], [0, 0]];
    const vals = [[0, 0], [0, 0], [1, 0], [0, 0], [0, 0], [0, 0], [0, 1], [0, 0], [0, 0], [0, 0]];
    let ask = 'a', len = 3;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'the last line asks for the code of:', [{ value: 'a', label: 'a' }, { value: 'c', label: 'c' }], ask, function (v) { ask = v; draw(); });
    Book.slider(ctr, 'vector length s', 0, 6, 0.5, len, function (v) { len = v; draw(); }, function (v) { return v.toFixed(1); });
    function draw() {
      box.innerHTML = ''; const t = toks.slice(); t[8] = ask;
      const q = ask === 'a' ? [len, 0] : [0, len], dk = 2;
      const sc = keys.map(function (k) { return (q[0] * k[0] * len + q[1] * k[1] * len) / Math.sqrt(dk); });
      const w = GP.softmax(sc), out = [0, 0]; w.forEach(function (a, j) { out[0] += a * vals[j][0]; out[1] += a * vals[j][1]; });
      U.table(box, ['position'].concat(t.map(function (x, i) { return (i + 1) + ': <code>' + U.esc(x) + '</code>'; })), [
        ['key k'].concat(keys.map(function (k) { return '[' + U.f(k[0] * len, 1) + ', ' + U.f(k[1] * len, 1) + ']'; })),
        ['score q·k/√2'].concat(sc.map(function (v) { return U.f(v, 2); })),
        { cls: 'hi', cells: ['weight (softmax)'].concat(w.map(function (v) { return '<b>' + U.pct(v, 0) + '</b>'; })) },
        ['value v'].concat(vals.map(function (v) { return '[' + v[0] + ', ' + v[1] + ']'; }))
      ]);
      U.alphaBars(box, t.map(function (x, i) { return x; }), w, { fmt: function (v) { return U.pct(v, 0); }, cw: 44, h: 80 });
      const best = out[0] > out[1] ? 'f' : out[1] > out[0] ? 'b' : 'neither';
      note.innerHTML = 'Query q = [' + U.f(q[0], 1) + ', ' + U.f(q[1], 1) + ']. Output = Σ weight × value = [' + U.f(out[0], 2) + ', ' + U.f(out[1], 2) + '] (first number: “it is f”, second: “it is b”). ' +
        (len === 0 ? 'With vectors of length 0 every score is 0, so all ten positions get the same weight, 10% each, and the output says almost nothing.' : 'The head reads out <b>' + best + '</b> with weight ' + U.pct(Math.max(w[2], w[6]), 0) + ' on the matching position. Longer vectors make the scores larger and the softmax sharper.') +
        ' Position ' + (ask === 'a' ? 3 : 7) + ' holds the letter that followed “' + ask + ' &gt;” earlier, and its key was built to say so.';
    }
    draw();
  };

  // Ch. 13: the causal mask
  W.maskGrid = function (host) {
    Book.head(host, 'Who may look at whom', 'Rows are the token doing the looking, columns the token looked at. Switch between a model that sees everything (BERT-style) and GPT’s causal mask, and click a row to see how the mask changes that token’s attention weights. The raw scores are random numbers with a fixed seed.');
    const toks = ['a', 'b', 'c', '>', 'd', 'f', 'a', ';'], n = toks.length, r = GP.rng(11), raw = [];
    for (let i = 0; i < n; i++) { raw.push([]); for (let j = 0; j < n; j++) raw[i].push(r() * 4 - 2); }
    let mode = 'causal', row = 4;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'mask:', [{ value: 'causal', label: 'causal (GPT): only itself and earlier tokens' }, { value: 'full', label: 'none (BERT): every token' }], mode, function (v) { mode = v; draw(); });
    function draw() {
      box.innerHTML = ''; const A = [];
      for (let i = 0; i < n; i++) { const z = raw[i].map(function (v, j) { return v + (mode === 'causal' && j > i ? -1e10 : 0); }); A.push(GP.softmax(z)); }
      U.heatmap(box, A, toks, toks, { gray: false, numbers: true, cell: 30, row: row, onCell: function (i) { row = i; draw(); } });
      const allowed = mode === 'causal' ? n * (n + 1) / 2 : n * n, z = raw[row].map(function (v, j) { return mode === 'causal' && j > row ? '−10¹⁰' : U.f(v, 1); });
      note.innerHTML = 'Row ' + (row + 1) + ' (“' + toks[row] + '”): scores after the mask = [' + z.join(', ') + ']. After softmax a score of −10¹⁰ becomes a weight of exactly 0%, so the token cannot read anything to its right. ' +
        'Allowed pairs: <b>' + allowed + '</b> of ' + (n * n) + (mode === 'causal' ? ' (n(n+1)/2 with n = ' + n + '). For GPT-3’s 2,048-token window the same formula gives ' + U.int(2048 * 2049 / 2) + ' allowed pairs out of ' + U.int(2048 * 2048) + ' (our calculation).' : '. A model like this cannot be trained to predict the next token: the answer would be visible.');
    }
    draw();
  };

  // shared: a seeded Code World prompt for the stored toy
  function promptBar(ctr, st, redraw) {
    Book.select(ctr, 'cipher:', GC.CIPHERS, st.which, function (v) { st.which = v; redraw(); });
    Book.slider(ctr, 'examples K', 0, GW.MAXK, 1, st.K, function (v) { st.K = v; redraw(); });
    Book.button(ctr, 'New words', function () { st.seed++; redraw(); });
  }
  function build(st) { const p = GC.sample(st.which, st.K, st.seed); p.ids = GW.prompt(p.map, p.demos, p.query, null); p.truth = GW.encode(p.map, p.query); return p; }

  // Ch. 14: the sub-steps of one block on the stored toy
  W.blockTrace = function (host) {
    Book.head(host, 'One block, step by step, inside the toy GPT', 'A Code World prompt runs through the stored toy GPT (introduced fully in Part IV). Pick a block and click a token: each strip is that token’s vector after one sub-step. Orange cells are positive numbers, blue negative; ‖·‖ is the vector’s length.');
    if (!GC.has(GC.MAIN)) { U.note(host, 'The stored toy model is missing.'); return; }
    const m = GC.model(), st = { which: 'random', K: 3, seed: 4 }; let layer = 0, pos = -1;
    const ctr = el('div', { class: 'controls' }, host), chips = el('div', null, host), box = el('div', null, host), note = U.out(host);
    promptBar(ctr, st, function () { pos = -1; draw(); });
    Book.select(ctr, 'block:', Array.from({ length: m.cfg.L }, function (_, i) { return { value: i, label: 'block ' + (i + 1) + ' of ' + m.cfg.L }; }), layer, function (v) { layer = +v; draw(); });
    function draw() {
      const p = build(st), keep = {}; m.probs(p.ids, keep); if (pos < 0 || pos >= p.ids.length) pos = p.ids.length - 1;
      chips.innerHTML = ''; const hi = {}; hi[pos] = U.rgba(C.orange, 0.35); GC.chips(chips, p.ids, { hi: hi, on: function (i) { pos = i; draw(); } });
      box.innerHTML = ''; const s = keep.steps[layer], mx = Math.max.apply(null, s.out[pos].map(Math.abs).concat(s.x[pos].map(Math.abs))) || 1;
      [['x', 'x: the vector entering the block'], ['ln1', 'ln_1(x): normalised copy'], ['attn', 'attn(ln_1(x)): what attention fetched from other tokens'], ['mid', 'x + attn(…): added back (residual)'], ['ln2', 'ln_2(…): normalised copy'], ['mlp', 'mlp(ln_2(…)): 4× wide GELU layer'], ['out', 'output = previous sum + mlp(…)']].forEach(function (k) {
        const v = s[k[0]][pos]; U.strip(box, v, { cell: 13, max: k[0] === 'ln1' || k[0] === 'ln2' ? 2.5 : mx, label: k[1] + '   ‖·‖ = ' + U.f(norm(v), 2), cols: Math.min(v.length, 32), maxw: 32 * 13 + 2 });
      });
      const ra = norm(s.attn[pos]) / (norm(s.x[pos]) || 1), rm = norm(s.mlp[pos]) / (norm(s.mid[pos]) || 1);
      note.innerHTML = 'Token ' + (pos + 1) + ' (“' + U.esc(GW.vocab[p.ids[pos]]) + '”), block ' + (layer + 1) + '. Attention adds a vector ' + U.pct(ra, 0) + ' as long as x; the MLP then adds one ' + U.pct(rm, 0) + ' as long as its input. The two normalised copies have length close to √' + m.cfg.H + ' ≈ ' + U.f(Math.sqrt(m.cfg.H), 1) + ' when the gains are 1; the residual stream x itself is never normalised inside the block, only read through a normalised copy. (Toy model, width ' + m.cfg.H + '.)';
    }
    draw();
  };

  // Ch. 15: tokens → vectors → blocks → ln_f → logits → probabilities
  W.gptForward = function (host) {
    Book.head(host, 'From tokens to next-token probabilities, on the toy GPT', 'Build a Code World prompt and click any token. You see that position’s vector at every stage, and the probabilities the toy gives to each possible next token. The last strip is multiplied with every row of the token-embedding table to get the scores (weight tying).');
    if (!GC.has(GC.MAIN)) { U.note(host, 'The stored toy model is missing.'); return; }
    const m = GC.model(), st = { which: 'next', K: 2, seed: 2 }; let pos = -1;
    const ctr = el('div', { class: 'controls' }, host), chips = el('div', null, host), box = el('div', null, host), bars = el('div', null, host), note = U.out(host);
    promptBar(ctr, st, function () { pos = -1; draw(); });
    function draw() {
      const p = build(st), keep = {}, pr = m.probs(p.ids, keep); if (pos < 0 || pos >= p.ids.length) pos = p.ids.length - 1;
      chips.innerHTML = ''; const hi = {}; hi[pos] = U.rgba(C.orange, 0.35); GC.chips(chips, p.ids, { hi: hi, on: function (i) { pos = i; draw(); } });
      box.innerHTML = ''; const H = m.cfg.H, o = { cell: 12, cols: Math.min(H, 32), maxw: 32 * 12 + 2 }, mx = Math.max.apply(null, keep.layers[m.cfg.L - 1][pos].map(Math.abs)) || 1;
      U.strip(box, keep.tok[pos], Object.assign({ max: 0.4, label: 'token embedding: row ' + p.ids[pos] + ' of wte (“' + GW.vocab[p.ids[pos]] + '”)' }, o));
      U.strip(box, keep.pos[pos], Object.assign({ max: 0.4, label: 'position embedding: row ' + pos + ' of wpe' }, o));
      U.strip(box, keep.emb[pos], Object.assign({ max: 0.4, label: 'sum h₀ = wte[token] + wpe[position]' }, o));
      keep.layers.forEach(function (L, l) { U.strip(box, L[pos], Object.assign({ max: mx, label: 'after block ' + (l + 1) }, o)); });
      U.strip(box, keep.final[pos], Object.assign({ max: 2.5, label: 'after the final LayerNorm ln_f' }, o));
      const q = pr[pos], order = q.map(function (_, i) { return i; }).sort(function (a, b) { return q[b] - q[a]; }).slice(0, 6);
      const next = pos + 1 < p.ids.length ? p.ids[pos + 1] : null;
      U.hbars(bars, order.map(function (i) { return { label: 'P(“' + (i === GW.END ? '⏎' : GW.vocab[i]) + '”)', value: q[i], note: U.pct(q[i], 1) + (i === next ? '  ← the token that really follows' : ''), color: i === next ? C.green : 'var(--accent)' }; }), { max: 1.15, labelW: 90 });
      const role = pos % GW.LINE, isAns = role > GW.WL && role <= 2 * GW.WL;
      note.innerHTML = 'Position ' + (pos + 1) + ' of ' + p.ids.length + '. The model predicts token ' + (pos + 2) + ' from tokens 1–' + (pos + 1) + ' only. ' + (pos === p.ids.length - 1 ? 'This is the end of the prompt: the right continuation is “' + GW.LETTERS[p.truth[0]] + '” (cipher: ' + GC.tableHtml(p.map) + ').' : isAns ? 'Here the next token is a code letter, which the examples above can reveal.' : 'Here the next token is ' + (role === 2 * GW.WL + 1 ? 'the end-of-line mark, which is fully predictable.' : role === GW.WL ? 'the arrow, which is fully predictable.' : 'a letter of a new random word: nothing in the context can reveal it, so the best possible answer is 1/8 = 12.5% for each letter.')) + ' Toy model: ' + GC.label(GC.MAIN) + '.';
    }
    draw();
  };

  // Ch. 16: parameter counts. Rows: Paper Table 2.1 (name, n_params as printed, n_layers, d_model, n_heads, d_head, batch, lr) + Table D.1 params (millions)
  const T21 = [['GPT-3 Small', '125M', 12, 768, 12, 64, '0.5M', '6.0 × 10⁻⁴', 125], ['GPT-3 Medium', '350M', 24, 1024, 16, 64, '0.5M', '3.0 × 10⁻⁴', 356], ['GPT-3 Large', '760M', 24, 1536, 16, 96, '0.5M', '2.5 × 10⁻⁴', 760], ['GPT-3 XL', '1.3B', 24, 2048, 24, 128, '1M', '2.0 × 10⁻⁴', 1320],
    ['GPT-3 2.7B', '2.7B', 32, 2560, 32, 80, '1M', '1.6 × 10⁻⁴', 2650], ['GPT-3 6.7B', '6.7B', 32, 4096, 32, 128, '2M', '1.2 × 10⁻⁴', 6660], ['GPT-3 13B', '13.0B', 40, 5140, 40, 128, '2M', '1.0 × 10⁻⁴', 12850], ['GPT-3 175B (“GPT-3”)', '175.0B', 96, 12288, 96, 128, '3.2M', '0.6 × 10⁻⁴', 174600]];
  W.T21 = T21;
  const big = function (x) { return x >= 1e9 ? U.f(x / 1e9, 2) + ' billion' : x >= 1e6 ? U.f(x / 1e6, 1) + ' million' : U.int(x); };
  W.paramCalc = function (host) {
    Book.head(host, 'Count the weights of any GPT-3 size', 'Pick one of the paper’s eight models, or move the sliders. The count uses the GPT-2 layout (the paper gives no formula): per layer 12·d² + 13·d, plus (50,257 + 2,048)·d for the two embedding tables and 2·d for the final LayerNorm. Compare with the sizes the paper prints.');
    let L = 96, d = 12288, sel = 7;
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host), tab = el('div', null, host);
    const s = Book.select(ctr, 'model:', T21.map(function (r, i) { return { value: i, label: r[0] }; }).concat([{ value: -1, label: 'my own' }]), sel, function (v) { sel = +v; if (sel >= 0) { L = T21[sel][2]; d = T21[sel][3]; sl.value = L; sd.value = d; sl.dispatchEvent(new Event('input')); sd.dispatchEvent(new Event('input')); } draw(); });
    const sl = Book.slider(ctr, 'layers n_layers', 1, 96, 1, L, function (v) { L = v; chk(); draw(); });
    const sd = Book.slider(ctr, 'width d_model', 64, 12288, 4, d, function (v) { d = v; chk(); draw(); }, U.int);
    function chk() { sel = -1; T21.forEach(function (r, i) { if (r[2] === L && r[3] === d) sel = i; }); s.value = sel; }
    function draw() {
      const layer = 12 * d * d + 13 * d, emb = (50257 + 2048) * d, tot = GP.count(L, d, 50257, 2048);
      out.innerHTML = 'One layer: attention 4·d² + 4·d = ' + big(4 * d * d + 4 * d) + ', MLP 8·d² + 5·d = ' + big(8 * d * d + 5 * d) + ', two LayerNorms 4·d = ' + U.int(4 * d) + ' → <b>' + big(layer) + '</b>. ' + L + ' layers: ' + big(L * layer) + '. Embeddings: ' + big(emb) + '. <b>Total: ' + big(tot) + '</b> weights (our calculation).' +
        (sel >= 0 ? ' The paper prints ' + T21[sel][1] + ' in Table 2.1 and ' + U.int(T21[sel][8]) + ' million in Table D.1.' + (sel === 6 ? ' Table 2.1 lists d_model = 5140 for this model; with 5120 (= 40 heads × 128) the formula gives ' + big(GP.count(40, 5120, 50257, 2048)) + ', the value of Table D.1. The paper does not comment on this.' : '') : '') +
        ' The embeddings are ' + U.pct(emb / tot, emb / tot < 0.01 ? 2 : 1) + ' of the total.';
      tab.innerHTML = '';
      U.table(tab, ['Model (Table 2.1)', 'n_params', 'n_layers', 'd_model', 'n_heads', 'd_head', 'batch', 'learning rate', 'our count', 'heads × d_head'], T21.map(function (r, i) {
        const hd = r[4] * r[5]; return { cls: i === sel ? 'hi' : '', cells: [r[0], r[1], r[2], U.int(r[3]), r[4], r[5], r[6], r[7], big(GP.count(r[2], r[3], 50257, 2048)), U.int(hd) + (hd === r[3] ? ' ✓' : ' ≠ d_model')] };
      }));
    }
    draw();
  };

  // Ch. 17: how many examples fit into 2,048 tokens (K column of Table H.1)
  W.contextFit = function (host) {
    Book.head(host, 'How many examples fit in the window?', 'Everything the model is told must fit into n_ctx = 2,048 tokens: the task description, K examples and the new question. Set the length of one example and see how many fit; then compare with the K the paper used for each benchmark (the K column of Table H.1).');
    let per = 40, desc = 10, ctx = 2048;
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host), box = el('div', null, host), bars = el('div', null, host);
    Book.slider(ctr, 'tokens per example', 4, 1000, 1, per, function (v) { per = v; draw(); });
    Book.slider(ctr, 'tokens of task description', 0, 100, 1, desc, function (v) { desc = v; draw(); });
    Book.select(ctr, 'window n_ctx:', [{ value: 2048, label: '2,048 (GPT-3)' }, { value: 1024, label: '1,024 (GPT-2 code default)' }], ctx, function (v) { ctx = +v; draw(); });
    const rows = GD.H1.filter(function (r) { return r.K != null; }), seen = {}, list = [];
    rows.forEach(function (r) { if (!seen[r.name]) { seen[r.name] = 1; list.push(r); } });
    function draw() {
      const K = Math.max(0, Math.floor((ctx - desc - per) / per)), used = desc + (K + 1) * per;
      out.innerHTML = 'With ' + per + ' tokens per example and ' + desc + ' for the description, <b>K = ' + K + '</b> examples fit next to the new question (' + U.int(Math.min(used, ctx)) + ' of ' + U.int(ctx) + ' tokens used). At about 0.7 words per token, one example is about ' + Math.round(per * 0.7) + ' words (our calculation from the paper’s average).';
      box.innerHTML = ''; const svg = U.svg(box, 600, 46, 300), w = 580 / ctx;
      S('rect', { x: 10, y: 8, width: 580, height: 22, fill: 'var(--panel)', stroke: 'var(--line)' }, svg);
      S('rect', { x: 10, y: 8, width: Math.min(580, desc * w), height: 22, fill: C.purple }, svg);
      for (let k = 0; k <= K && k < 400; k++) S('rect', { x: 10 + (desc + k * per) * w + 0.4, y: 8, width: Math.max(0.6, per * w - 0.8), height: 22, fill: k === K ? C.orange : 'var(--accent)' }, svg);
      U.text(svg, 10, 43, 'purple: description · teal: examples · orange: the new question', { a: 'start', s: 11 });
      U.hbars(bars, list.map(function (r) { return { label: r.name, value: r.K, note: 'K = ' + r.K + ' → at most ' + Math.floor(2048 / (r.K + 1)) + ' tokens each', color: r.K <= K ? 'var(--accent)' : C.grey }; }), { max: 135, labelW: 130, rowH: 17, ticks: [0, 25, 50, 75, 100] });
    }
    draw();
  };

  // Ch. 18: dense and locally banded attention; counts, and an experiment on the stored toy
  W.sparseBand = function (host) {
    Book.head(host, 'Dense layers and banded layers', 'A banded layer lets a token look only at the last w tokens. Left: a dense causal layer; right: a banded one. Set the band width, then run the experiment: the stored toy GPT (trained with dense layers only) answers 6-example prompts while some of its layers are forced to be banded. This is a toy experiment, not a result of the paper, which does not report its band width.');
    let w = 8, n = 24;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host), ctr2 = el('div', { class: 'controls' }, host), res = el('div', null, host);
    Book.slider(ctr, 'band width w (tokens)', 1, 48, 1, w, function (v) { w = v; draw(); });
    function grid(svg, x0, band, title) {
      const c = 7; U.text(svg, x0 + n * c / 2, 12, title, { s: 12, b: true });
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const ok = j <= i && (!band || i - j < band); S('rect', { x: x0 + j * c, y: 18 + i * c, width: c - 0.6, height: c - 0.6, fill: ok ? 'var(--accent)' : 'var(--panel)', stroke: 'var(--line)', 'stroke-width': 0.3 }, svg); }
    }
    function pairs(N, band) { let s = 0; for (let i = 0; i < N; i++) s += band ? Math.min(i + 1, band) : i + 1; return s; }
    function draw() {
      box.innerHTML = ''; const svg = U.svg(box, 2 * n * 7 + 50, n * 7 + 24, 300); grid(svg, 4, 0, 'dense'); grid(svg, n * 7 + 40, w, 'banded, w = ' + w);
      const N = 2048, W2 = Math.min(N, w * 32), d = pairs(N, 0), b = pairs(N, W2);
      out.innerHTML = 'In this ' + n + '-token picture: dense ' + pairs(n, 0) + ' pairs, banded ' + pairs(n, w) + '. Scaled to GPT-3’s window of 2,048 tokens with a band of ' + U.int(W2) + ' tokens (32 × the slider, our choice for illustration): dense ' + U.int(d) + ' pairs, banded ' + U.int(b) + ', that is ' + U.pct(b / d, 0) + ' of the work. All numbers here are our calculation.';
    }
    const ok = GC.has(GC.MAIN);
    if (ok) Book.button(ctr2, 'Run the toy experiment at this band width', function () {
      const m = GC.model(), L = m.cfg.L, conds = [{ name: 'all layers dense (as trained)', o: null }];
      for (let l = 0; l < L; l++) conds.push({ name: 'only block ' + (l + 1) + ' banded', o: { band: w, bandLayers: [l] } });
      conds.push({ name: 'every block banded', o: { band: w } });
      res.innerHTML = ''; const note = U.note(res, 'computing…'), acc = [], wAtRun = w; let i = 0;
      U.run(function () { if (i >= conds.length) return false; acc.push(GW.curve(m, { which: 'random', n: 40, seed: 31, opts: conds[i].o })[Math.min(6, GW.MAXK)]); i++; return i < conds.length; }, null, function () {
        res.innerHTML = ''; U.hbars(res, conds.map(function (c, k) { return { label: c.name, value: acc[k], note: U.pct(acc[k], 0), color: k ? C.orange : 'var(--accent)' }; }), { max: 1.15, labelW: 210, ticks: [0, 0.5, 1], tickFmt: function (t) { return U.pct(t); } });
        U.note(res, 'Exact-match accuracy of ' + GC.label(GC.MAIN) + ' on 40 random-cipher prompts with ' + Math.min(6, GW.MAXK) + ' examples, band width ' + wAtRun + ' tokens (one line of Code World is ' + GW.LINE + ' tokens, so ' + Math.min(6, GW.MAXK) + ' examples reach back ' + Math.min(6, GW.MAXK) * GW.LINE + ' tokens). A layer hurts when banded only if the model uses it to look far back. Toy result.');
      });
    });
    else U.note(res, 'The stored toy model is missing, so the experiment cannot run.');
    draw();
  };
})();
