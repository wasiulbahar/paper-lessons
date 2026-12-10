/* Part II widgets (the Transformer encoder): contextNeed, attnStepper, multiHead, layerTrace, encoderStack, maskCompare. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;
  const SENTS = ['the dog barks . it eats the bone .', 'the cat meows . it eats the fish .', 'ann likes the duck . it can swim .', 'tom was happy because the film was lovely .', 'the bird sleeps in the tree . it can fly .'];
  function cos(a, b) { return BT.dot(a, b) / Math.sqrt(BT.dot(a, a) * BT.dot(b, b) + 1e-12); }

  // plain-array forward pass of one layer of a toy model, keeping every stage (for the trace widget)
  function mat(m, n) { const t = m.p(n); const o = []; for (let i = 0; i < t.r; i++) o.push(Array.from(t.v.subarray(i * t.c, (i + 1) * t.c))); return o; }
  function vec(m, n) { return Array.from(m.p(n).v); }
  function dense(X, Wm, b) { return X.map(function (x) { return Wm[0].map(function (_, j) { let s = b[j]; for (let k = 0; k < x.length; k++) s += x[k] * Wm[k][j]; return s; }); }); }
  function ln(X, g, b) { return X.map(function (x) { const mu = x.reduce(function (s, v) { return s + v; }, 0) / x.length; const va = x.reduce(function (s, v) { return s + (v - mu) * (v - mu); }, 0) / x.length; return x.map(function (v, j) { return g[j] * (v - mu) / Math.sqrt(va + 1e-6) + b[j]; }); }); }
  function add(A, B) { return A.map(function (r, i) { return r.map(function (v, j) { return v + B[i][j]; }); }); }
  TB.layerStages = function (m, x, l) {
    const keep = {}; m.run(x.ids, x.segs, keep); const p = 'l' + l + '.', X = l === 0 ? keep.emb : keep.layers[l - 1];
    const Q = dense(X, mat(m, p + 'Wq'), vec(m, p + 'bq')), K = dense(X, mat(m, p + 'Wk'), vec(m, p + 'bk')), V = dense(X, mat(m, p + 'Wv'), vec(m, p + 'bv'));
    const A = m.cfg.A, dk = m.cfg.H / A, heads = [];
    for (let h = 0; h < A; h++) {
      const sl = function (M) { return M.map(function (r) { return r.slice(h * dk, (h + 1) * dk); }); };
      const at = BT.attendRows(sl(Q), sl(K), sl(V), m.cfg.causal); heads.push(at.O);
    }
    const cat = X.map(function (_, i) { return [].concat.apply([], heads.map(function (H) { return H[i]; })); });
    const att = dense(cat, mat(m, p + 'Wo'), vec(m, p + 'bo')), res1 = add(att, X), ln1 = ln(res1, vec(m, p + 'ln1.g'), vec(m, p + 'ln1.b'));
    const hid = dense(ln1, mat(m, p + 'W1'), vec(m, p + 'b1')).map(function (r) { return r.map(BT.geluF); }), ff = dense(hid, mat(m, p + 'W2'), vec(m, p + 'b2'));
    const res2 = add(ff, ln1), out = ln(res2, vec(m, p + 'ln2.g'), vec(m, p + 'ln2.b'));
    return { X: X, att: att, res1: res1, ln1: ln1, hid: hid, ff: ff, res2: res2, out: out, check: keep.layers[l] };
  };
  BT.attendRows = function (Q, K, V, causal) {
    const dk = K[0].length;
    const S = Q.map(function (q, i) { return K.map(function (k, j) { return causal && j > i ? -1e4 : BT.dot(q, k) / Math.sqrt(dk); }); });
    const A = S.map(function (r) { return BT.softmax(r); });
    const O = A.map(function (a) { return V[0].map(function (_, c) { let s = 0; for (let j = 0; j < a.length; j++) s += a[j] * V[j][c]; return s; }); });
    return { S: S, A: A, O: O };
  };

  // Ch. 12: same token, different contexts
  W.contextNeed = function (host) {
    Book.head(host, 'One token, two contexts', 'The word “it” (or any word you pick) in two Tiny World sentences. Its input embedding is identical in both (apart from position); after the toy BERT’s two layers, its vectors differ. The strips show the 32 numbers; the bars show cosine similarity.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    let a = SENTS[0], b = SENTS[1], w = 'it';
    const ia = el('input', { type: 'text', value: a, style: 'flex:1;min-width:220px;font:13px var(--font-mono);padding:3px 6px' }, el('label', { text: 'A: ' }, ctr));
    const c2 = el('div', { class: 'controls' }, host); host.insertBefore(c2, out);
    const ib = el('input', { type: 'text', value: b, style: 'flex:1;min-width:220px;font:13px var(--font-mono);padding:3px 6px' }, el('label', { text: 'B: ' }, c2));
    const iw = el('input', { type: 'text', value: w, style: 'width:90px;font:13px var(--font-mono);padding:3px 6px' }, el('label', { text: 'token: ' }, c2));
    [ia, ib, iw].forEach(function (i) { i.addEventListener('change', draw); });
    function draw() {
      out.innerHTML = ''; const xa = TB.input(ia.value), xb = TB.input(ib.value), t = iw.value.trim().toLowerCase();
      if (TB.err(note, xa.toks.concat(xb.toks))) return;
      const pa = xa.toks.indexOf(t), pb = xb.toks.indexOf(t);
      if (pa < 0 || pb < 0) { note.innerHTML = '⚠ “' + U.esc(t) + '” must appear in both sentences (as a whole word piece).'; return; }
      const m = TB.model('base'), ka = {}, kb = {}; m.run(xa.ids, xa.segs, ka); m.run(xb.ids, xb.segs, kb);
      const ea = ka.tok[pa], eb = kb.tok[pb], ta = ka.layers[1][pa], tb = kb.layers[1][pb];
      const g = el('div', { class: 'grid2' }, out);
      [['A', ea, ta], ['B', eb, tb]].forEach(function (r) { const d = el('div', null, g); el('div', { text: r[0] + ': token embedding of “' + t + '”', style: 'font:12px var(--font-ui)' }, d); U.strip(d, r[1], { cell: 9, max: 0.06 }); el('div', { text: r[0] + ': final vector T after 2 layers', style: 'font:12px var(--font-ui);margin-top:4px' }, d); U.strip(d, r[2], { cell: 9, max: 2 }); });
      U.hbars(out, [{ label: 'token embeddings', value: cos(ea, eb), note: U.f(cos(ea, eb), 3) }, { label: 'final vectors T', value: Math.max(0, cos(ta, tb)), note: U.f(cos(ta, tb), 3), color: C.green }], { max: 1, width: 520, lw: 130 });
      note.innerHTML = 'The input row is literally the same row of the table (cosine 1). The output depends on the rest of the sentence. Toy model.';
    }
    draw();
  };

  // Ch. 13: scaled dot-product attention, step by step, then the √d_k experiment
  W.attnStepper = function (host) {
    Book.head(host, 'Attention, one step at a time', 'Three tokens with hand-made 2-number queries, keys and values (d_k = 2). Choose which token is asking, then step: scores, scaled scores, softmax weights, weighted sum. Below, see why the scores are divided by √d_k.');
    const words = ['the', 'dog', 'barks'], Q = [[0.2, 0.1], [0.4, 1.2], [1.5, 0.3]], K = [[0.1, 0.2], [1.6, 0.2], [0.2, 1.4]], V = [[0.0, 0.1], [1.0, 0.0], [0.0, 1.0]];
    let who = 2, step = 4;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'asking token:', words.map(function (w, i) { return { value: i, label: w }; }), who, function (v) { who = +v; draw(); });
    Book.button(ctr, '◂ Back', function () { step = Math.max(0, step - 1); draw(); });
    Book.button(ctr, 'Step ▸', function () { step = Math.min(4, step + 1); draw(); });
    function draw() {
      out.innerHTML = ''; const q = Q[who], s = K.map(function (k) { return BT.dot(q, k); }), ss = s.map(function (v) { return v / Math.SQRT2; }), a = BT.softmax(ss);
      const o = [0, 1].map(function (c) { return a.reduce(function (t, w, j) { return t + w * V[j][c]; }, 0); });
      const rows = [['token', words.map(function (w, j) { return '<b>' + w + '</b>'; })], ['key k_j', K.map(function (k) { return '(' + k.map(function (v) { return U.f(v, 1); }).join(', ') + ')'; })], ['value v_j', V.map(function (k) { return '(' + k.map(function (v) { return U.f(v, 1); }).join(', ') + ')'; })]];
      if (step >= 1) rows.push(['q · k_j', s.map(function (v) { return U.f(v, 2); })]);
      if (step >= 2) rows.push(['÷ √2', ss.map(function (v) { return U.f(v, 2); })]);
      if (step >= 3) rows.push(['softmax', a.map(function (v) { return '<b>' + U.f(v, 3) + '</b>'; })]);
      U.table(out, ['', ''].slice(0, 1).concat(words.map(function () { return ''; })), rows.map(function (r) { return ['<i>' + r[0] + '</i>'].concat(r[1]); }));
      if (step >= 3) U.alphaBars(out, words, a, { max: 1 });
      note.innerHTML = 'Query of “' + words[who] + '”: (' + q.map(function (v) { return U.f(v, 1); }).join(', ') + '). ' + ['Press Step to compute the scores.', 'Each score is a dot product of the query with a key.', 'Scaled by 1/√d_k = 1/√2.', 'Softmax: the weights add up to 1.', 'Output = Σ weight × value = (' + o.map(function (v) { return U.f(v, 3); }).join(', ') + '): mostly the value of the best-matching token.'][step];
    }
    draw();
    // √d_k experiment
    const c2 = el('div', { class: 'controls', style: 'margin-top:10px' }, host), out2 = el('div', null, host), note2 = U.out(host);
    let dk = 64, scale = true;
    Book.slider(c2, 'd_k =', 2, 512, 2, dk, function (v) { dk = v; exp(); });
    const cb = el('input', { type: 'checkbox', checked: true }, el('label', { text: 'divide by √d_k ' }, c2)); cb.addEventListener('change', function () { scale = cb.checked; exp(); });
    function exp() {
      const r = BT.rng(dk * 7 + 1), n = 10, q = [], ks = []; for (let i = 0; i < dk; i++) q.push(r.normal());
      for (let j = 0; j < n; j++) { const k = []; for (let i = 0; i < dk; i++) k.push(r.normal()); ks.push(k); }
      const sc = ks.map(function (k) { return BT.dot(q, k) / (scale ? Math.sqrt(dk) : 1); }), a = BT.softmax(sc);
      U.alphaBars(out2, ks.map(function (_, j) { return 'k' + (j + 1); }), a, { max: 1, cw: 46, h: 70 });
      const sd = Math.sqrt(sc.reduce(function (s, v) { return s + v * v; }, 0) / n);
      note2.innerHTML = '10 random keys, one random query, numbers drawn with variance 1. Spread of the scores ≈ ' + U.f(sd, 2) + (scale ? ' (stays near 1).' : ' (grows like √d_k = ' + U.f(Math.sqrt(dk), 1) + ').') + ' Largest weight: ' + U.pct(Math.max.apply(null, a), 0) + '. Without the scale, large d_k makes softmax put almost everything on one key, where its gradient is nearly zero.';
    }
    exp();
  };

  // Ch. 14: the four heads of a toy layer
  W.multiHead = function (host) {
    Book.head(host, 'Four heads, four ways of looking', 'The stored toy BERT has A = 4 heads of size 32/4 = 8 in each of its 2 layers. Each grid shows one head: row = the token that asks, columns = the tokens it attends to, darker = more weight.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px' }, host), note = U.out(host);
    let layer = 0;
    Book.select(ctr, 'layer:', [{ value: 0, label: 'layer 1' }, { value: 1, label: 'layer 2' }], 0, function (v) { layer = +v; pk.go(); });
    const pk = TB.picker(ctr, SENTS, SENTS[0], draw, 'sentence:');
    function draw(text) {
      out.innerHTML = ''; const x = TB.input(text); if (TB.err(note, x.toks)) return;
      const keep = {}; TB.model('base').run(x.ids, x.segs, keep);
      keep.att[layer].forEach(function (A, h) { const d = el('div', null, out); el('div', { text: 'head ' + (h + 1), style: 'font:600 12px var(--font-ui)' }, d); U.heatmap(d, A, x.toks, x.toks, { gray: false, color: Book.palette[h], cell: 16, maxw: 300 }); });
      note.innerHTML = 'Each head computes its own softmax over the same tokens, using its own 8-number slices of Q, K and V. Their outputs are concatenated (4 × 8 = 32) and mixed by W<sup>O</sup>. Toy model.';
    }
    pk.go();
  };

  // Ch. 15: trace one token through one layer
  W.layerTrace = function (host) {
    Book.head(host, 'Follow one token through a layer', 'Pick a sentence, a token and a layer of the stored toy BERT. Each strip is the token’s 32 numbers (the feed-forward middle has 4 × 32 = 128) at one stage of LN(x + FFN(LN(x + Attention(x)))).');
    const ctr = el('div', { class: 'controls' }, host), c2 = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    let layer = 0, tok = 2, text = SENTS[0];
    Book.select(c2, 'layer:', [{ value: 0, label: 'layer 1' }, { value: 1, label: 'layer 2' }], 0, function (v) { layer = +v; draw(); });
    const tsel = el('select', null, el('label', { text: 'token: ' }, c2)); tsel.addEventListener('change', function () { tok = +tsel.value; draw(); });
    const pk = TB.picker(ctr, SENTS, text, function (t) { text = t; const x = TB.input(t); tsel.innerHTML = ''; x.toks.forEach(function (w, i) { el('option', { value: i, text: i + ': ' + w }, tsel); }); tok = Math.min(tok, x.toks.length - 1); tsel.value = tok; draw(); }, 'sentence:');
    function stat(v) { const mu = v.reduce(function (s, a) { return s + a; }, 0) / v.length, sd = Math.sqrt(v.reduce(function (s, a) { return s + (a - mu) * (a - mu); }, 0) / v.length); return 'mean ' + U.f(mu, 2) + ', sd ' + U.f(sd, 2); }
    function draw() {
      out.innerHTML = ''; const x = TB.input(text); if (TB.err(note, x.toks)) return;
      const st = TB.layerStages(TB.model('base'), x, layer), i = Math.min(tok, x.toks.length - 1);
      [['x (layer input)', st.X[i]], ['Attention(x)', st.att[i]], ['x + Attention(x)', st.res1[i]], ['LayerNorm → x′', st.ln1[i]], ['GELU(x′W₁ + b₁): 128 numbers', st.hid[i]], ['FFN(x′) = … W₂ + b₂', st.ff[i]], ['x′ + FFN(x′)', st.res2[i]], ['LayerNorm → layer output', st.out[i]]].forEach(function (r) {
        const d = el('div', { style: 'display:flex;align-items:center;gap:8px;margin:3px 0;flex-wrap:wrap' }, out);
        el('span', { text: r[0], style: 'width:200px;font:12px var(--font-ui)' }, d); U.strip(d, r[1], { cell: r[1].length > 40 ? 4.5 : 9, cols: r[1].length > 40 ? 64 : 32, max: 2, maxw: 300 }); el('span', { text: stat(r[1]), style: 'font:11px var(--font-mono);color:var(--muted)' }, d);
      });
      const err = st.out[i].reduce(function (s, v, j) { return Math.max(s, Math.abs(v - st.check[i][j])); }, 0);
      note.innerHTML = 'After each LayerNorm the numbers have mean ≈ 0 and sd ≈ 1 before the learned gain and offset (here the gain moves them a little). This trace is recomputed step by step with plain arrays and matches the model’s own forward pass to ' + err.toExponential(0) + '. Toy model.';
    }
    pk.go();
  };

  // Ch. 16: layer by layer, token similarities
  W.encoderStack = function (host) {
    Book.head(host, 'Through the stack', 'The toy encoder has 2 layers. Pick a stage: the grid shows the cosine similarity between every pair of token vectors at that stage. Watch tokens that belong together become alike, and repeated tokens become different.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    let stage = 2;
    Book.select(ctr, 'stage:', [{ value: 0, label: 'embeddings (LN)' }, { value: 1, label: 'after layer 1' }, { value: 2, label: 'after layer 2' }], stage, function (v) { stage = +v; pk.go(); });
    const pk = TB.picker(ctr, SENTS, SENTS[0], draw, 'sentence:');
    function draw(text) {
      out.innerHTML = ''; const x = TB.input(text); if (TB.err(note, x.toks)) return;
      const keep = {}; TB.model('base').run(x.ids, x.segs, keep); const X = stage === 0 ? keep.emb : keep.layers[stage - 1];
      const M = X.map(function (a) { return X.map(function (b) { return Math.max(0, cos(a, b)); }); });
      U.heatmap(out, M, x.toks, x.toks, { gray: false, color: '#1d7a6e', cell: 20, maxw: 460 });
      const n = x.toks.length; let s = 0, c = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) { s += cos(X[i], X[j]); c++; }
      note.innerHTML = 'Shape at every stage: ' + n + ' tokens × 32 numbers (BERT-Base: N × 768). Mean similarity between different tokens: ' + U.f(s / c, 2) + '. Toy model.';
    }
    pk.go();
  };

  // Ch. 17: masks
  W.maskCompare = function (host) {
    Book.head(host, 'Who may look at whom', 'Left: the allowed pairs for a mask (row = the token that looks, green = allowed). Right: the real head-averaged attention of layer 1 of the stored toy, bidirectional BERT or left-to-right LM, on the same sentence. Padding adds two [PAD] tokens that nobody may look at.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'grid2' }, host), note = U.out(host);
    let kind = 'bi';
    Book.select(ctr, 'mask:', [{ value: 'bi', label: 'bidirectional (BERT)' }, { value: 'causal', label: 'left-to-right (GPT)' }, { value: 'pad', label: 'BERT with padding' }], kind, function (v) { kind = v; pk.go(); });
    const pk = TB.picker(ctr, SENTS, 'the dog barks . it eats the bone .', draw, 'sentence:');
    function draw(text) {
      out.innerHTML = ''; const x = TB.input(text); if (TB.err(note, x.toks)) return;
      const toks = kind === 'pad' ? x.toks.concat(['[PAD]', '[PAD]']) : x.toks, n = toks.length, real = x.toks.length;
      const allow = toks.map(function (_, i) { return toks.map(function (_, j) { return kind === 'causal' ? (j <= i ? 1 : 0) : (j < real ? 1 : 0); }); });
      const a = el('div', null, out), b = el('div', null, out);
      el('div', { text: 'allowed (score + 0) / blocked (score − 10000)', style: 'font:12px var(--font-ui)' }, a);
      U.heatmap(a, allow, toks, toks, { gray: false, color: '#2f855a', cell: 16, maxw: 320 });
      const m = TB.model(kind === 'causal' ? 'ltr' : 'base'), keep = {}; m.run(x.ids, x.segs, keep);
      const A = keep.att[0], avg = A[0].map(function (r, i) { return r.map(function (_, j) { return A.reduce(function (s, h) { return s + h[i][j]; }, 0) / A.length; }); });
      el('div', { text: (kind === 'causal' ? 'toy LTR model' : 'toy BERT') + ', layer 1, mean of 4 heads', style: 'font:12px var(--font-ui)' }, b);
      U.heatmap(b, avg, x.toks, x.toks, { gray: false, color: '#b4532a', cell: 16, maxw: 320 });
      note.innerHTML = kind === 'causal' ? 'Everything above the diagonal is blocked: token i never sees i+1, i+2, … The first token can only look at itself.' : kind === 'pad' ? 'Padding columns are blocked for every row (the code’s input_mask). Rows of [PAD] tokens are computed but ignored.' : 'Every token may look at every token, in every layer.';
    }
    pk.go();
  };
})();
