/* Part II widgets (inside the model): attnStep, maskGrid, blockTrace, gptForward, depthBudget. Adapted from lesson 10's widgets-model.js. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;
  const norm = function (v) { return Math.sqrt(v.reduce(function (s, x) { return s + x * x; }, 0)); };
  const need = function (host) { if (GC.has()) return true; U.note(host, 'The stored toy models are missing.'); return false; };

  // Ch. 13: attention as a look-up, with hand-set 2-number vectors: "find the number just written"
  W.attnStep = function (host) {
    Book.head(host, 'Attention as a look-up: find the number just written', 'The last position (after “x2 =”) must find two things: the last result written and the step to apply. Here one head looks for the last result. Its <b>query</b> asks for “a result after =”; each earlier token offers a <b>key</b>. Move the vector length and watch the weights.');
    const toks = ['Q', '3', '+4', 'x2', '?', 'A', '3', '+4', '=', '7', ';', '7', 'x2', '='];
    // key[0]: "I am a result after =" ; key[1]: "I am a step token in the chain"
    const keys = toks.map(function (t, i) { return [i === 9 ? 1 : 0, i === 12 ? 1 : 0]; });
    const vals = toks.map(function (t, i) { return i === 9 ? [7, 0] : i === 12 ? [0, 2] : [0, 0]; });
    let ask = 0, len = 3;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'the head looks for:', [{ value: 0, label: 'the last result (after =)' }, { value: 1, label: 'the step to apply' }], ask, function (v) { ask = +v; draw(); });
    Book.slider(ctr, 'vector length s', 0, 6, 0.5, len, function (v) { len = v; draw(); }, function (v) { return v.toFixed(1); });
    function draw() {
      box.innerHTML = ''; const q = ask ? [0, len] : [len, 0];
      const sc = keys.map(function (k) { return (q[0] * k[0] * len + q[1] * k[1] * len) / Math.SQRT2; }), w = GP.softmax(sc), out = [0, 0];
      w.forEach(function (a, j) { out[0] += a * vals[j][0]; out[1] += a * vals[j][1]; });
      U.alphaBars(box, toks, w, { fmt: function (v) { return U.pct(v, 0); }, cw: 40, h: 80 });
      const j = ask ? 12 : 9;
      note.innerHTML = 'Scores q·k/√2: the matching token gets ' + U.f(sc[j], 2) + ', all others 0. After the softmax it gets <b>' + U.pct(w[j], 0) + '</b> of the weight; the other 13 share the rest. Output = Σ weight × value = [' + U.f(out[0], 2) + ', ' + U.f(out[1], 2) + '] (first number: “the result is 7”, scaled by its weight). ' + (len === 0 ? 'At length 0 every token gets 1/14 ≈ 7%: a blur.' : 'Longer vectors give a sharper look-up.');
    }
    draw();
  };

  // Ch. 14: the causal mask
  W.maskGrid = function (host) {
    Book.head(host, 'Who may look at whom', 'Rows: the token looking. Columns: the token looked at. With the causal mask a row cannot see anything to its right. Click a row.');
    const toks = ['Q', '3', 'x2', '?', 'A', '3', 'x2', '=', '6'], n = toks.length, r = GP.rng(11), raw = [];
    for (let i = 0; i < n; i++) { raw.push([]); for (let j = 0; j < n; j++) raw[i].push(r() * 4 - 2); }
    let mode = 'causal', row = 7;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'mask:', [{ value: 'causal', label: 'causal (GPT): itself and earlier' }, { value: 'full', label: 'none: every token' }], mode, function (v) { mode = v; draw(); });
    function draw() {
      box.innerHTML = ''; const A = [];
      for (let i = 0; i < n; i++) A.push(GP.softmax(raw[i].map(function (v, j) { return v + (mode === 'causal' && j > i ? -1e10 : 0); })));
      U.heatmap(box, A, toks, toks, { gray: false, numbers: true, cell: 32, row: row, onCell: function (i) { row = i; draw(); } });
      const allowed = mode === 'causal' ? n * (n + 1) / 2 : n * n;
      note.innerHTML = 'Row ' + (row + 1) + ' (“' + toks[row] + '”) ' + (mode === 'causal' ? 'sees tokens 1–' + (row + 1) + ' only. ' + (row === 7 ? 'Predicting the result after “=”, it can read the written 3 and x2 but not the 6 that follows.' : '') : 'sees all tokens, including the answer it should predict.') + ' Allowed pairs: ' + allowed + ' of ' + n * n + '. Weights shown come from random scores; only the mask is real.';
    }
    draw();
  };

  // a stored-toy worked line
  function line(seed, k) { const q = GC.random(seed, k); return { q: q, w: ['|'].concat(SW.item(q, 'cot')) }; }

  // Ch. 15: one block, sub-step by sub-step
  W.blockTrace = function (host) {
    Book.head(host, 'One block, step by step, inside the toy GPT', 'A worked Step World line runs through the stored toy. Pick a block and click a token: each strip is that token’s vector after one sub-step (orange positive, blue negative).');
    if (!need(host)) return;
    const m = GC.model(); let seed = 4, layer = 0, pos = -1;
    const ctr = el('div', { class: 'controls' }, host), chips = el('div', null, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'block:', Array.from({ length: m.cfg.L }, function (_, i) { return { value: i, label: 'block ' + (i + 1) + ' of ' + m.cfg.L }; }), layer, function (v) { layer = +v; draw(); });
    Book.button(ctr, 'New line', function () { seed++; pos = -1; draw(); });
    function draw() {
      const L = line(seed, 3), keep = {}; m.probs(SW.ids(L.w), keep); if (pos < 0 || pos >= L.w.length) pos = L.w.indexOf('=');
      chips.innerHTML = ''; const hi = {}; hi[pos] = U.rgba(C.orange, 0.35); GC.chips(chips, L.w, { hi: hi, on: function (i) { pos = i; draw(); } });
      box.innerHTML = ''; const s = keep.steps[layer], mx = Math.max.apply(null, s.out[pos].map(Math.abs).concat(s.x[pos].map(Math.abs))) || 1, cols = Math.min(m.cfg.H, 32);
      [['x', 'x: entering the block'], ['ln1', 'LN₁(x)'], ['attn', 'Attn(LN₁(x)): fetched from other tokens'], ['mid', 'x + Attn(…)'], ['ln2', 'LN₂(…)'], ['mlp', 'MLP(LN₂(…)): computed on this token alone'], ['out', 'leaving the block']].forEach(function (k) {
        const v = s[k[0]][pos]; U.strip(box, v, { cell: 12, max: k[0] === 'ln1' || k[0] === 'ln2' ? 2.5 : mx, label: k[1] + '   ‖·‖ = ' + U.f(norm(v), 2), cols: cols, maxw: cols * 12 + 2 });
      });
      note.innerHTML = 'Token ' + (pos + 1) + ' (“' + L.w[pos] + '”), block ' + (layer + 1) + '. Attention added a vector ' + U.pct(norm(s.attn[pos]) / (norm(s.x[pos]) || 1), 0) + ' as long as x; the MLP one ' + U.pct(norm(s.mlp[pos]) / (norm(s.mid[pos]) || 1), 0) + ' as long as its input. Both are added, never substituted.';
    }
    draw();
  };

  // Ch. 16: the whole forward pass
  W.gptForward = function (host) {
    Book.head(host, 'From tokens to next-token probabilities, in the toy GPT', 'Click a token. You see its vector at every stage and the toy’s probabilities for the next token.');
    if (!need(host)) return;
    const m = GC.model(); let seed = 2, pos = -1;
    const ctr = el('div', { class: 'controls' }, host), chips = el('div', null, host), box = el('div', null, host), bars = el('div', null, host), note = U.out(host);
    Book.button(ctr, 'New line', function () { seed++; pos = -1; draw(); });
    function draw() {
      const L = line(seed * 3, 2), ids = SW.ids(L.w), keep = {}, pr = m.probs(ids, keep); if (pos < 0 || pos >= ids.length) pos = L.w.lastIndexOf('so');
      chips.innerHTML = ''; const hi = {}; hi[pos] = U.rgba(C.orange, 0.35); GC.chips(chips, L.w, { hi: hi, on: function (i) { pos = i; draw(); } });
      box.innerHTML = ''; const cols = Math.min(m.cfg.H, 32), o = { cell: 11, cols: cols, maxw: cols * 11 + 2 }, mx = Math.max.apply(null, keep.layers[m.cfg.L - 1][pos].map(Math.abs)) || 1;
      U.strip(box, keep.tok[pos], Object.assign({ max: 0.4, label: 'token embedding (“' + L.w[pos] + '”)' }, o));
      U.strip(box, keep.pos[pos], Object.assign({ max: 0.4, label: 'position embedding ' + pos }, o));
      keep.layers.forEach(function (x, l) { U.strip(box, x[pos], Object.assign({ max: mx, label: 'after block ' + (l + 1) }, o)); });
      U.strip(box, keep.final[pos], Object.assign({ max: 2.5, label: 'after the final LayerNorm' }, o));
      const q = pr[pos], ord = q.map(function (_, i) { return i; }).sort(function (a, b) { return q[b] - q[a]; }).slice(0, 5), nxt = pos + 1 < ids.length ? ids[pos + 1] : null;
      U.hbars(bars, ord.map(function (i) { return { label: '“' + SW.VOCAB[i] + '”', value: q[i], color: i === nxt ? C.green : 'var(--accent)', note: U.pct(q[i], 1) }; }), { min: 0, max: 1, lw: 80 });
      note.innerHTML = 'Position ' + (pos + 1) + ' of ' + ids.length + ': the toy predicts token ' + (pos + 2) + ' from tokens 1–' + (pos + 1) + '. ' + (nxt != null ? 'The real next token “' + SW.VOCAB[nxt] + '” gets ' + U.pct(q[nxt], 1) + '.' : '') + ' ' + GC.label(m.stored) + '.';
    }
    draw();
  };

  // Ch. 17: compute per answer
  W.depthBudget = function (host) {
    Book.head(host, 'How much computation goes into an answer?', 'One forward pass per written token. Pick a model and a number of steps: the widget counts the passes and the multiply-adds that lead up to the final number, for a direct answer and for a chain of thought.');
    const models = (GC.has() ? GC.sizes().map(function (s) { return { label: GC.short(s.name) + ' (' + U.int(s.params) + ' weights)', L: s.cfg.L, d: s.cfg.H }; }) : []).concat([{ label: 'GPT-3 175B (96 layers, width 12,288)', L: 96, d: 12288 }, { label: 'PaLM 540B (118 layers, width 18,432; PaLM paper)', L: 118, d: 18432 }]);
    let mi = 0, k = 4;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'model:', models.map(function (m, i) { return { value: i, label: m.label }; }), mi, function (v) { mi = +v; draw(); });
    Book.slider(ctr, 'steps k', 1, 8, 1, k, function (v) { k = v; draw(); });
    function draw() {
      const m = models[mi], N = 12 * m.L * m.d * m.d, Td = 2, Tc = 5 * k + 2, fd = 2 * N * Td, fc = 2 * N * Tc;
      U.hbars(box, [{ label: 'direct answer', value: Td, color: C.blue, note: Td + ' passes' }, { label: 'chain of thought', value: Tc, color: C.green, note: Tc + ' passes' }], { min: 0, max: 45, lw: 140 });
      const big = function (x) { return x >= 1e12 ? U.f(x / 1e12, 1) + ' trillion' : x >= 1e9 ? U.f(x / 1e9, 1) + ' billion' : x >= 1e6 ? U.f(x / 1e6, 1) + ' million' : U.int(x); };
      note.innerHTML = 'Passes before the answer number is written: direct “so N” = ' + Td + ' (“so”, then the number); chain of thought = 5k + 2 = ' + Tc + '. With N ≈ 12·L·d² = ' + big(N) + ' block weights and 2N multiply-adds per pass, that is ' + big(fd) + ' versus ' + big(fc) + ' (×' + U.f(Tc / Td, 1) + '). Computed here; attention over the context adds a little more.';
    }
    draw();
  };
})();
