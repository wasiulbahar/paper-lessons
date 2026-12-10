/* Part V widgets (the systematic study): coordAscent, archFlow, archCost, table2, objGallery, table4–table13 (one generic results
   view), targetLen, rateLen, spanMath, objFlow, adapterCalc, unfreezeSched, mixRates, computeSplit, studyExplorer (signature tool 3). */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, TD = window.TD, Z = window.ZOO;
  const S = function (t, a, p) { return Book.svg(t, a, p); };
  const BOPT = TD.BENCH.map(function (b, i) { return { value: String(i), label: TD.BENCH_LONG[i] }; });

  // generic view of one study table: bars for one benchmark with the 2-sd bold rule, or the whole table
  function resultsTable(name, title, desc, rows, o) {
    o = o || {};
    return function (host) {
      Book.head(host, title, desc + ' Bold: within 2 sd of the best (baseline sd, Table 1). Dashed line: the baseline.');
      const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let b = o.bench || 0, view = 'bars';
      Book.select(ctr, 'benchmark:', BOPT, String(b), function (x) { b = +x; draw(); });
      Book.select(ctr, 'view:', [{ value: 'bars', label: 'bars' }, { value: 'table', label: 'whole table' }], view, function (x) { view = x; draw(); });
      function draw() {
        box.innerHTML = ''; const R = typeof rows === 'function' ? rows() : rows, lab = function (r) { return o.label ? o.label(r) : r[0]; }, val = function (r, i) { return r[(o.off || 1) + i]; };
        if (view === 'table') {
          U.table(box, [o.head || 'variant'].concat(TD.BENCH), R.map(function (r, k) {
            return { cls: o.dup === k ? 'hi' : '', cells: [U.esc(lab(r))].concat(TD.BENCH.map(function (bb, i) { const best = Math.max.apply(null, R.map(function (x) { return val(x, i); })), v = val(r, i); return v >= best - 2 * TD.SD[i] ? '<b>' + v.toFixed(2) + '</b>' : v.toFixed(2); })) };
          }));
          out.innerHTML = o.note || ''; return;
        }
        const vals = R.map(function (r) { return val(r, b); }), best = Math.max.apply(null, vals), lo = Math.min.apply(null, vals), cut = best - 2 * TD.SD[b];
        const min = Math.max(0, Math.floor(lo - (best - lo) * 0.3 - 1)), max = Math.ceil(best + (best - lo) * 0.15 + 0.5);
        U.hbars(box, R.map(function (r, k) { const v = val(r, b); return { label: lab(r), value: v, note: v.toFixed(2) + (v >= cut ? ' ●' : ''), bold: v >= cut, color: o.color ? o.color(r, k) : v >= cut ? C.green : C.grey }; }), { min: min, max: max, ref: TD.BASE[b], labelW: o.lw || 230, rowH: 22, ticks: [min, Math.round((min + max) / 2), max] });
        out.innerHTML = TD.BENCH_LONG[b] + ': best ' + best.toFixed(2) + '; ● = within 2 × ' + TD.SD[b] + ' of it (≥ ' + cut.toFixed(2) + '). ' + (o.note || '');
      }
      draw();
    };
  }
  W.table4 = resultsTable('table4', 'Table 4: three disparate objectives', 'Prefix language modelling, BERT-style denoising, deshuffling; encoder-decoder baseline otherwise.', TD.T4);
  W.table5 = resultsTable('table5', 'Table 5: simplifying the BERT objective', 'Reconstruct the whole text (BERT, MASS) or only the corrupted part (replace spans, drop tokens).', TD.T5, { note: 'Drop tokens wins GLUE through CoLA (60.04 vs 53.84) but loses SuperGLUE.' });
  W.table6 = resultsTable('table6', 'Table 6: corruption rate', 'The baseline objective with 10%, 15%, 25% and 50% of tokens corrupted.', TD.T6, { head: 'rate' });
  W.table7 = resultsTable('table7', 'Table 7: mean span length', 'Span corruption at 15% with mean span lengths 2, 3, 5 and 10, against i.i.d. corruption.', TD.T7, { head: 'span length', label: function (r) { return /^\d/.test(r[0]) ? 'mean span ' + r[0] : r[0]; } });
  W.table8 = resultsTable('table8', 'Table 8: pre-training data sets', 'The same 2³⁵ tokens of pre-training from six data sets.', TD.T8, { head: 'data set', label: function (r) { return r[0] + ' (' + TD.T8SIZE[TD.T8.indexOf(r)] + ')'; } });
  W.table9 = resultsTable('table9', 'Table 9: repeating a small data set', 'C4 truncated to 2^N tokens, still trained on 2³⁵ tokens.', TD.T9, { head: 'tokens', label: function (r) { const k = TD.T9.indexOf(r); return k ? r[0] + ' (' + U.int(TD.T9REP[k]) + ' repeats)' : 'full C4 (no repeats)'; } });
  W.table10 = resultsTable('table10', 'Table 10: fine-tuning only part of the network', 'Adapter layers of inner width d, or gradual unfreezing, against fine-tuning all parameters.', TD.T10, { dup: TD.T10DUP, note: 'The highlighted d = 2048 row is printed identical to the d = 128 row in the paper; read it with care.' });
  W.table11 = resultsTable('table11', 'Table 11: multi-task mixing strategies', 'One model trained on all tasks at once (plus the unsupervised task), with different sampling rates.', TD.T11, { lw: 260, note: 'Only the first row is pre-train-then-fine-tune.' });
  W.table12 = resultsTable('table12', 'Table 12: multi-task pre-training', 'Combining multi-task learning with fine-tuning.', TD.T12, { lw: 280 });
  W.table13 = resultsTable('table13', 'Table 13: four times the compute', 'Ways of spending 4× the baseline’s computation (the ensemble of fine-tuned models spends less).', TD.T13, { lw: 230 });

  // ---------- Ch. 37: coordinate ascent ----------
  W.coordAscent = function (host) {
    Book.head(host, 'One factor at a time', 'A made-up score over two settings a and b (darker = better). Coordinate ascent: best a for the current b, then best b for that a, and repeat. Click the map to choose a start. With a diagonal ridge it can stop before the top.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host), N = 21; let ridge = true, start = [3, 17];
    Book.select(ctr, 'surface:', [{ value: 'r', label: 'diagonal ridge (factors interact)' }, { value: 'b', label: 'round hill (no interaction)' }], 'r', function (x) { ridge = x === 'r'; draw(); });
    function f(a, b) { const x = a / (N - 1) * 2 - 1, y = b / (N - 1) * 2 - 1; if (!ridge) return Math.exp(-((x - 0.4) * (x - 0.4) + (y - 0.3) * (y - 0.3)) * 2.5); const u = (x + y) / 1.41, v = (x - y) / 1.41; return Math.exp(-(v * v) * 18 - (u - 0.9) * (u - 0.9) * 0.9); }
    function draw() {
      box.innerHTML = ''; const c = 16, svg = U.svg(box, N * c, N * c, 220); let best = 0;
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const v = f(a, b); best = Math.max(best, v); const r = S('rect', { x: a * c, y: (N - 1 - b) * c, width: c, height: c, fill: U.rgba(C.blue, 0.05 + 0.9 * v), style: 'cursor:pointer' }, svg); r.addEventListener('click', (function (aa, bb) { return function () { start = [aa, bb]; draw(); }; })(a, b)); }
      let p = start.slice(), path = [p.slice()];
      for (let it = 0; it < 12; it++) {
        let ba = p[0]; for (let a = 0; a < N; a++) if (f(a, p[1]) > f(ba, p[1])) ba = a; p = [ba, p[1]]; path.push(p.slice());
        let bb = p[1]; for (let b = 0; b < N; b++) if (f(p[0], b) > f(p[0], bb)) bb = b; const moved = bb !== p[1]; p = [p[0], bb]; path.push(p.slice()); if (!moved && path.length > 3 && path[path.length - 3][0] === p[0]) break;
      }
      for (let i = 1; i < path.length; i++) U.arrow(svg, path[i - 1][0] * c + c / 2, (N - 1 - path[i - 1][1]) * c + c / 2, path[i][0] * c + c / 2, (N - 1 - path[i][1]) * c + c / 2, { color: C.orange, w: 2 });
      out.innerHTML = 'Stopped at score <b>' + U.f(f(p[0], p[1]), 2) + '</b>; the best on the map is ' + U.f(best, 2) + '. ' + (f(p[0], p[1]) < best - 0.02 ? 'Each single-factor move looked like a loss, but a joint move along the ridge would have gained.' : 'Here one factor at a time found the top.');
    }
    draw();
  };

  // ---------- Ch. 38: three architectures ----------
  W.archFlow = function (host) {
    Book.head(host, 'Encoder-decoder, language model, prefix LM', 'Input x₁…x₄, target y₁…y₃ (as in Fig. 4). Lines show which earlier positions each position reads in self-attention (and, for the encoder-decoder, cross-attention). Click a token to see only its connections.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let arch = 'ed', sel = null;
    Book.select(ctr, 'architecture:', [{ value: 'ed', label: 'encoder-decoder' }, { value: 'lm', label: 'language model (causal)' }, { value: 'plm', label: 'prefix LM' }], arch, function (x) { arch = x; sel = null; draw(); });
    const toks = ['x1', 'x2', 'x3', 'x4', 'y1', 'y2', 'y3'];
    function sees(i, j) { if (arch === 'lm') return j <= i; if (arch === 'plm') return j <= i || (i < 4 && j < 4); if (i < 4) return j < 4; if (j < 4) return true; return j <= i; }
    function draw() {
      box.innerHTML = ''; const svg = U.svg(box, 640, 170, 380), X = function (i) { return arch === 'ed' && i >= 4 ? 360 + (i - 4) * 80 : 40 + i * 80; }, yin = 140, yout = 30;
      for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if (sees(i, j) && (sel == null || sel === i)) { const full = (arch === 'ed' && i < 4) || (arch === 'plm' && i < 4 && j < 4) || (arch === 'ed' && i >= 4 && j < 4); S('line', { x1: X(j), y1: yin - 12, x2: X(i), y2: yout + 12, stroke: full ? C.enc : U.rgba(C.dec, 0.55), 'stroke-width': full ? 1.6 : 1.1 }, svg); }
      toks.forEach(function (t, i) { const b1 = U.box(svg, X(i) - 22, yin - 12, 44, 24, { t: t, s: 12, stroke: i < 4 ? C.enc : C.dec }), b2 = U.box(svg, X(i) - 22, yout - 12, 44, 24, { t: 'h(' + t + ')', s: 10.5, fill: sel === i ? U.rgba(C.orange, 0.25) : 'var(--panel)' }); [b1, b2].forEach(function (b) { b.style.cursor = 'pointer'; b.addEventListener('click', function () { sel = sel === i ? null : i; draw(); }); }); });
      if (arch === 'ed') { U.text(svg, 160, 165, 'encoder (input)', { c: C.enc, s: 11 }); U.text(svg, 440, 165, 'decoder (target)', { c: C.dec, s: 11 }); }
      const cnt = function (i) { let n = 0; for (let j = 0; j < 7; j++) if (sees(i, j)) n++; return n; };
      out.innerHTML = 'Green: fully visible connections; purple: causal. x1 reads ' + cnt(0) + ' position(s); y3 reads ' + cnt(6) + '. ' + (arch === 'lm' ? 'Even input token x1 sees only itself: the input is read without look-ahead.' : arch === 'plm' ? 'One stack; the input block is fully visible, the target causal.' : 'Two stacks: the encoder sees the whole input; each decoder position reads the encoder output and earlier target tokens.');
    }
    draw();
  };

  // ---------- Ch. 39: parameters vs compute ----------
  W.archCost = function (host) {
    Book.head(host, 'Weights and work per example', 'Our approximate model of §3.2.2: a layer costs c per token it processes; attention’s quadratic part and the decoder’s cross-attention are ignored. P = weights of an L-layer stack, M = cost of the L + L encoder-decoder.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let L = 12, nx = 512, ny = 128;
    Book.slider(ctr, 'L', 2, 24, 2, L, function (v) { L = v; draw(); }); Book.slider(ctr, 'input length', 16, 1024, 16, nx, function (v) { nx = v; draw(); }); Book.slider(ctr, 'target length', 16, 1024, 16, ny, function (v) { ny = v; draw(); });
    function draw() {
      const M = L * (nx + ny), rows = [['Encoder-decoder (L + L)', 2 * L, L * nx + L * ny], ['Enc-dec, shared', L, L * nx + L * ny], ['Enc-dec, L/2 + L/2', L, L / 2 * nx + L / 2 * ny], ['Language model (L)', L, L * (nx + ny)], ['Prefix LM (L)', L, L * (nx + ny)]];
      box.innerHTML = '';
      U.table(box, ['model', 'layers of weights', 'parameters', 'layer-token passes', 'cost'], rows.map(function (r) { return [r[0], String(r[1]), (r[1] / L === 2 ? '2P' : 'P'), U.int(r[2]), r[2] === M ? 'M' : U.f(r[2] / M, 2) + ' M']; }));
      out.innerHTML = 'Encoder-decoder: L·n_x + L·n_y = ' + U.int(L * nx) + ' + ' + U.int(L * ny) + ' = ' + U.int(M) + '. Language model: L·(n_x + n_y), the same. Twice the weights for the same work: that is why the paper calls the full encoder-decoder 2P but M.';
    }
    draw();
  };

  // ---------- Ch. 40: Table 2 ----------
  W.table2 = function (host) {
    Book.head(host, 'Table 2: architectures × objectives', 'Five architectures, each pre-trained with denoising (green) and with a language-modelling objective (blue). Choose a benchmark.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let b = 0;
    Book.select(ctr, 'benchmark:', BOPT, '0', function (x) { b = +x; draw(); });
    function draw() {
      const rows = [], names = ['Encoder-decoder', 'Enc-dec, shared', 'Enc-dec, 6 layers', 'Language model', 'Prefix LM'];
      names.forEach(function (n) { TD.T2.filter(function (r) { return r[0] === n; }).forEach(function (r) { rows.push({ label: n + ' (' + r[2] + ', ' + r[3] + ') · ' + r[1], value: r[4 + b], note: r[4 + b].toFixed(2), color: r[1] === 'Denoising' ? C.green : C.blue }); }); });
      const vals = rows.map(function (r) { return r.value; }), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), min = Math.max(0, Math.floor(lo - (hi - lo) * 0.2 - 1));
      U.hbars(box, rows, { min: min, max: Math.ceil(hi + 1), ref: TD.BASE[b], labelW: 280, rowH: 20, ticks: [min, Math.ceil(hi + 1)] });
      out.innerHTML = TD.BENCH_LONG[b] + '. In every pair, denoising (green) beats language modelling (blue)' + (TD.T2.filter(function (r) { return r[1] === 'LM'; }).some(function (r, i) { return r[4 + b] > TD.T2[i][4 + b]; }) ? ', with exceptions on this benchmark: compare the pairs' : '') + '. Top: the encoder-decoder with denoising.';
    }
    draw();
  };

  // ---------- Ch. 41: objective gallery (Table 3 live) ----------
  const OBJS = [['prefix', 'Prefix language modeling'], ['bert', 'BERT-style'], ['deshuffle', 'Deshuffling'], ['mass', 'MASS-style'], ['replace', 'I.i.d. noise, replace spans'], ['drop', 'I.i.d. noise, drop tokens'], ['span', 'Random spans (mean 3)']];
  W.objGallery = function (host) {
    Book.head(host, 'Table 3, live', 'Every objective on the same text, with a fresh random draw each press. Sentinels are shown as &lt;X&gt;, &lt;Y&gt;, …; &lt;M&gt; is the shared mask token; a word in italics was swapped in at random (BERT-style).');
    const t = el('textarea', { rows: 2, style: 'width:100%;box-sizing:border-box;font:13px var(--font-mono)' }, host); t.value = 'Thank you for inviting me to your party last week .';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host); let seed = 1, rate = 0.15;
    Book.button(ctr, 'new random draw', function () { seed++; draw(); }, 'primary'); Book.slider(ctr, 'corruption rate', 0.1, 0.5, 0.05, rate, function (v) { rate = v; draw(); }, function (v) { return Math.round(100 * v) + '%'; });
    t.addEventListener('input', draw);
    const SN = ['<X>', '<Y>', '<Z>', '<A>', '<B>', '<C>', '<D>', '<E>'], RAND = ['apple', 'river', 'green', 'quickly', 'seven'];
    function show(ws, orig) { return ws.map(function (w) { if (/^<[A-Z]>$|^<S\d+>$/.test(w)) return '<b style="color:' + (w === '<M>' ? C.purple : C.orange) + '">' + U.esc(w) + '</b>'; if (RAND.indexOf(w) >= 0 && orig.indexOf(w) < 0) return '<i style="color:var(--muted)">' + U.esc(w) + '</i>'; return U.esc(w); }).join(' '); }
    function draw() {
      box.innerHTML = ''; const toks = t.value.replace(/([.,!?;:])/g, ' $1 ').split(/\s+/).filter(Boolean); if (toks.length < 3) return;
      const rows = OBJS.map(function (o, k) { const r = Z.rng(seed * 131 + k), c = Z.corruptWords(toks, o[0], r, { rate: rate, span: 3, name: function (i) { return SN[i] || '<S' + i + '>'; }, random: function (rr) { return RAND[rr.int(RAND.length)]; } }); return [o[1], show(c.inp, toks), show(c.tgt, toks), String(c.inp.length), String(c.tgt.length)]; });
      U.table(box, ['objective', 'inputs', 'targets', 'in', 'out'], rows);
    }
    draw();
  };

  // ---------- Ch. 43: expected lengths ----------
  function lens(kind, n, r, l) {
    if (kind === 'bert' || kind === 'mass') return [n, n];
    if (kind === 'drop') return [n - r * n, r * n];
    const runs = kind === 'span' ? Math.max(1, Math.round(Math.round(n * r) / l)) : n * r * (1 - r);
    return [n - r * n + runs + 1, r * n + runs + 1];
  }
  W.targetLen = function (host) {
    Book.head(host, 'How long are the inputs and targets?', 'Expected lengths in tokens for a text of n tokens with i.i.d. corruption at rate r (our formula in the math box above; the final +1s count the closing sentinel, not &lt;/s&gt;).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let n = 512, r = 0.15;
    Book.slider(ctr, 'n', 32, 1024, 32, n, function (v) { n = v; draw(); }); Book.slider(ctr, 'r', 0.05, 0.5, 0.05, r, function (v) { r = v; draw(); }, function (v) { return Math.round(100 * v) + '%'; });
    function draw() {
      const ks = [['bert', 'BERT-style'], ['mass', 'MASS-style'], ['replace', 'replace corrupted spans'], ['drop', 'drop corrupted tokens']], rows = [];
      ks.forEach(function (k) { const L = lens(k[0], n, r); rows.push({ label: k[1] + ' · input', value: L[0], note: U.f(L[0], 0), color: C.blue }); rows.push({ label: 'target', value: L[1], note: U.f(L[1], 0), color: C.orange }); });
      U.hbars(box, rows, { max: n * 1.15, labelW: 210, rowH: 19 });
      out.innerHTML = 'The decoder’s work grows with the target: replace-spans uses ' + U.f(100 * lens('replace', n, r)[1] / n, 0) + '% of BERT-style’s target length, drop-tokens ' + U.f(100 * r, 0) + '%.';
    }
    draw();
  };
  W.rateLen = function (host) {
    Book.head(host, 'Corruption rate vs sequence lengths', 'Expected input and target lengths of the baseline objective on 512 tokens as the rate changes. The four rates of Table 6 are marked.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let r = 0.15;
    Book.slider(ctr, 'rate', 0.05, 0.6, 0.01, r, function (v) { r = v; draw(); }, function (v) { return Math.round(100 * v) + '%'; });
    function draw() {
      const a = [], b = []; for (let x = 0.05; x <= 0.601; x += 0.01) { const L = lens('replace', 512, x); a.push([x, L[0]]); b.push([x, L[1]]); }
      const L = lens('replace', 512, r);
      U.lines(box, [{ name: 'input', color: C.blue, points: a }, { name: 'target', color: C.orange, points: b }, { name: 'Table 6 rates', color: C.grey, marker: 'circle', points: [0.1, 0.15, 0.25, 0.5].map(function (x) { return [x, lens('replace', 512, x)[1]]; }) }], { xmin: 0.05, xmax: 0.6, ymin: 0, ymax: 520, xticks: [0.1, 0.15, 0.25, 0.5], xfmt: function (v) { return Math.round(100 * v) + '%'; }, xlabel: 'corruption rate', ylabel: 'tokens', height: 240 });
      out.innerHTML = 'At ' + Math.round(100 * r) + '%: input ≈ ' + U.f(L[0], 0) + ', target ≈ ' + U.f(L[1], 0) + ' tokens. At 50% the target is about as long as the input, the most expensive case for the decoder.';
    }
    draw();
  };

  // ---------- Ch. 44: span arithmetic ----------
  W.spanMath = function (host) {
    Book.head(host, 'Span counts and lengths, as the code computes them', 'Choose the input length to fill, the rate and the mean span length. The widget runs the search of random_spans_helper (how much raw text fills the input exactly), then draws one random mask of that length.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let L = 512, r = 0.15, l = 3, seed = 1;
    Book.slider(ctr, 'input length', 64, 1024, 64, L, function (v) { L = v; draw(); }); Book.slider(ctr, 'rate', 0.05, 0.5, 0.05, r, function (v) { r = v; draw(); }, function (v) { return Math.round(100 * v) + '%'; }); Book.slider(ctr, 'mean span ℓ', 1, 10, 1, l, function (v) { l = v; draw(); });
    Book.button(ctr, 'new mask', function () { seed++; draw(); });
    function f(T) { const nn = Math.round(T * r), ns = Math.round(nn / l); return [T - nn + ns + 1, nn + ns + 1, nn, ns]; }
    function draw() {
      let T = L - 1; while (f(T + 1)[0] <= L) T++; const v = f(T);
      box.innerHTML = ''; const m = Z.spanMask(T, r, l, Z.rng(seed), false), c = Math.max(1, 600 / T), svg = U.svg(box, 610, 26, 300);
      m.forEach(function (x, i) { if (x) S('rect', { x: i * c, y: 2, width: Math.max(1, c), height: 20, fill: C.orange }, svg); });
      S('rect', { x: 0, y: 2, width: T * c, height: 20, fill: 'none', stroke: 'var(--line)' }, svg);
      out.innerHTML = 'Raw text: <b>' + T + '</b> tokens → ' + v[2] + ' corrupted in ' + v[3] + ' spans. Input = ' + T + ' − ' + v[2] + ' + ' + v[3] + ' + 1 = <b>' + v[0] + '</b>; target = ' + v[2] + ' + ' + v[3] + ' + 1 = <b>' + v[1] + '</b> (both with &lt;/s&gt;). Orange: the corrupted spans of one random draw.';
    }
    draw();
  };

  // ---------- Ch. 45: Figure 5 as a click-through ----------
  const FLOW = [
    ['High-level approach', ['Language modeling', 'BERT-style ✓', 'Deshuffling'], 'Table 4', 'BERT-style denoising beat prefix language modelling and deshuffling.'],
    ['Corruption strategy', ['Mask', 'Replace spans ✓', 'Drop'], 'Table 5', 'All about equal; replacing spans with sentinels gives short targets and did not lose SuperGLUE like dropping did.'],
    ['Corruption rate', ['10%', '15% ✓', '25%', '50%'], 'Table 6', 'Limited effect up to 25%; 50% hurt. Keep BERT’s 15%.'],
    ['Corrupted span length', ['2', '3 ✓', '5', '10'], 'Table 7', 'Mean 3 slightly but significantly beat i.i.d. corruption and gives shorter sequences. Used for the final T5 (§3.7).']
  ];
  W.objFlow = function (host) {
    Book.head(host, 'Figure 5: how the objective was chosen', 'Click a step to see the options, the evidence and the choice. Redrawn from the paper’s flow chart.');
    const box = el('div', null, host), out = el('div', { class: 'out' }, host); let cur = 0;
    function draw() {
      box.innerHTML = ''; const svg = U.svg(box, 680, 150, 420);
      FLOW.forEach(function (s, i) {
        const x = 10 + i * 170, b = U.box(svg, x, 10, 150, 30, { t: s[0], s: 12, b: i === cur, fill: i === cur ? 'var(--accent-soft)' : 'var(--panel)', stroke: i === cur ? 'var(--accent)' : 'var(--line)' }); b.style.cursor = 'pointer'; b.addEventListener('click', function () { cur = i; draw(); });
        s[1].forEach(function (o, k) { U.box(svg, x + 10, 52 + k * 23, 130, 20, { t: o, s: 11, fill: /✓/.test(o) ? U.rgba(C.green, 0.25) : 'var(--panel)' }); });
        if (i < FLOW.length - 1) U.arrow(svg, x + 150, 25, x + 170, 25);
      });
      out.innerHTML = '<b>' + FLOW[cur][0] + '</b> (' + FLOW[cur][2] + '): ' + FLOW[cur][3];
    }
    draw();
  };

  // ---------- Ch. 48: adapters and unfreezing ----------
  W.adapterCalc = function (host) {
    Book.head(host, 'How many weights do adapters add?', 'One adapter per feed-forward network (12 in the encoder, 12 in the decoder for the baseline), each a d_model → d → d_model dense-ReLU-dense block without biases (our count).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let d = 128;
    Book.select(ctr, 'adapter width d:', [32, 128, 512, 2048].map(function (x) { return { value: String(x), label: String(x) }; }), '128', function (x) { d = +x; draw(); });
    function draw() {
      const per = 2 * 768 * d, tot = 24 * per, base = 222.9e6;
      U.hbars(box, [{ label: 'whole baseline', value: base, note: '≈ 223 million', color: C.grey }, { label: 'trained: adapters', value: tot, note: U.int(tot) + ' (' + U.f(100 * tot / base, 2) + '%)', color: C.green }], { labelW: 150, max: base * 1.1 });
      out.innerHTML = '24 adapters × 2 × 768 × ' + d + ' = <b>' + U.int(tot) + '</b> new weights (plus the layer norms). At d = 32 that is 0.5% of the network; Table 10 shows that is enough for SQuAD but not for translation.';
    }
    draw();
  };
  W.unfreezeSched = function (host) {
    Book.head(host, 'Gradual unfreezing, episode by episode', 'The 2¹⁸ fine-tuning steps split into 12 episodes. Drag the episode: filled layers are trained, in the encoder and decoder alike. The shared embedding is always trained.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let e = 1;
    Book.slider(ctr, 'episode', 1, 12, 1, e, function (v) { e = v; draw(); });
    function draw() {
      box.innerHTML = ''; const svg = U.svg(box, 340, 330, 240);
      ['encoder', 'decoder'].forEach(function (s, k) { U.text(svg, 80 + k * 170, 16, s, { b: true, c: k ? C.dec : C.enc }); for (let l = 12; l >= 1; l--) { const on = l >= 12 - e + 1; U.box(svg, 20 + k * 170, 24 + (12 - l) * 24, 120, 20, { t: 'layer ' + l, s: 11, fill: on ? U.rgba(k ? C.dec : C.enc, 0.5) : 'var(--panel)' }); } });
      U.box(svg, 20, 316 - 6, 290, 18, { t: 'shared embedding (always trained)', s: 10.5, fill: U.rgba(C.orange, 0.35) });
      out.innerHTML = 'Episode ' + e + ' (steps ' + U.int(Math.round((e - 1) * 262144 / 12)) + '–' + U.int(Math.round(e * 262144 / 12)) + '): layers ' + (12 - e + 1) + '–12 trained in both stacks.';
    }
    draw();
  };

  // ---------- Ch. 49: mixing rates ----------
  W.mixRates = function (host) {
    Book.head(host, 'Mixing rates from data set sizes', 'Illustrative sizes (not the paper’s): change K for examples-proportional mixing, or T for temperature scaling (with K = 2²¹ as in the paper). Equal mixing is T → ∞.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host);
    const D = [['unlabeled C4', 1e9], ['WMT En→Fr', 4e7], ['MNLI', 393000], ['SQuAD', 88000], ['CoLA', 8500], ['RTE', 2500]]; let lk = 19, T = 1, mode = 'prop';
    Book.select(ctr, 'rule:', [{ value: 'prop', label: 'examples-proportional, limit K' }, { value: 'temp', label: 'temperature-scaled' }, { value: 'eq', label: 'equal' }], mode, function (x) { mode = x; draw(); });
    Book.slider(ctr, 'K = 2^', 12, 26, 1, lk, function (v) { lk = v; draw(); }, function (v) { return v + ' = ' + U.int(Math.pow(2, v)); });
    Book.slider(ctr, 'T', 1, 8, 1, T, function (v) { T = v; draw(); });
    function draw() {
      const K = mode === 'temp' ? Math.pow(2, 21) : Math.pow(2, lk); let r = D.map(function (d) { return mode === 'eq' ? 1 : Math.min(d[1], K); }); const s = r.reduce(function (a, b) { return a + b; }, 0); r = r.map(function (x) { return x / s; });
      if (mode === 'temp') { r = r.map(function (x) { return Math.pow(x, 1 / T); }); const s2 = r.reduce(function (a, b) { return a + b; }, 0); r = r.map(function (x) { return x / s2; }); }
      U.hbars(box, D.map(function (d, i) { return { label: d[0] + ' (' + U.int(d[1]) + ')', value: 100 * r[i], note: U.f(100 * r[i], 2) + '%', color: i ? C.blue : C.grey }; }), { max: 100, ticks: [0, 25, 50, 75, 100], labelW: 210 });
      out.innerHTML = 'RTE is drawn ' + U.f(100 * r[5], 2) + '% of the time: about ' + U.int(r[5] * 786432 * 128) + ' examples over 786,432 steps of 128, i.e. each of its ' + U.int(2500) + ' examples about ' + U.int(r[5] * 786432 * 128 / 2500) + ' times. Too many repeats means memorising; too few means under-training.';
    }
    draw();
  };

  // ---------- Ch. 51: compute split ----------
  W.computeSplit = function (host) {
    Book.head(host, 'Spending 4× compute', 'Cost ≈ model size × training steps (× batch). Choose a size; the steps you can afford follow. The paper’s rows are marked.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let s = 2;
    Book.select(ctr, 'size multiple:', [1, 2, 4].map(function (x) { return { value: String(x), label: x + '×' }; }), '2', function (x) { s = +x; draw(); });
    function draw() {
      const steps = 4 / s, row = TD.T13.filter(function (r) { return r[0].indexOf(s + '× size') === 0 && (s !== 1 || /steps/.test(r[0])); })[0];
      U.hbars(box, [{ label: 'size', value: s, note: s + '×', color: C.blue }, { label: 'steps', value: steps, note: steps + '×', color: C.orange }, { label: 'compute', value: 4, note: '4×', color: C.grey }], { max: 4.5, ticks: [0, 1, 2, 3, 4], labelW: 90 });
      out.innerHTML = s + '× size, ' + steps + '× steps → Table 13: GLUE ' + row[1].toFixed(2) + ', SuperGLUE ' + row[4].toFixed(2) + ', SQuAD ' + row[3].toFixed(2) + ' (baseline 83.28, 71.36, 80.88).';
    }
    draw();
  };

  // ---------- Ch. 52: study explorer (signature tool 3) ----------
  function allRows() {
    const out = [], add = function (tab, sec, rows, f) { rows.forEach(function (r, k) { const x = f ? f(r, k) : { name: r[0], v: r.slice(1, 8) }; if (x) out.push({ tab: tab, sec: sec, name: x.name, v: x.v, base: x.v.join() === TD.BASE.join() }); }); };
    add('Table 1', '§3.1 baseline', [['Baseline (★)'].concat(TD.BASE), ['No pre-training'].concat(TD.NOPRE)]);
    add('Table 2', '§3.2 architectures', TD.T2, function (r) { return { name: r[0] + ', ' + r[1] + ' objective', v: r.slice(4, 11) }; });
    add('Table 4', '§3.3 objectives', TD.T4); add('Table 5', '§3.3 objectives', TD.T5); add('Table 6', '§3.3 objectives', TD.T6, function (r) { return { name: 'Corruption rate ' + r[0], v: r.slice(1, 8) }; });
    add('Table 7', '§3.3 objectives', TD.T7, function (r) { return { name: /^\d/.test(r[0]) ? 'Span length ' + r[0] : r[0], v: r.slice(1, 8) }; });
    add('Table 8', '§3.4 data', TD.T8, function (r, k) { return { name: 'Data: ' + r[0] + ' (' + TD.T8SIZE[k] + ')', v: r.slice(1, 8) }; });
    add('Table 9', '§3.4 data', TD.T9, function (r, k) { return { name: k ? 'C4 truncated to ' + r[0] + ' tokens (' + TD.T9REP[k] + ' repeats)' : 'Full C4, no repeats', v: r.slice(1, 8) }; });
    add('Table 10', '§3.5 training strategy', TD.T10); add('Table 11', '§3.5 training strategy', TD.T11); add('Table 12', '§3.5 training strategy', TD.T12); add('Table 13', '§3.6 scaling', TD.T13);
    return out;
  }
  W.studyExplorer = function (host) {
    Book.head(host, 'Every row of the study', 'All rows of Tables 1, 2 and 4–13 (validation scores). Filter, sort by any column (click its header), and switch to Δ in sd: (score − baseline) / baseline sd. ★ rows are the baseline, which reappears in most tables.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host), R = allRows(); let sec = 'all', mode = 'score', sortc = 1, desc = true, hideBase = false, q = '';
    Book.select(ctr, 'section:', [{ value: 'all', label: 'all sections' }].concat(Array.from(new Set(R.map(function (r) { return r.sec; }))).map(function (s) { return { value: s, label: s }; })), sec, function (x) { sec = x; draw(); });
    Book.select(ctr, 'cells:', [{ value: 'score', label: 'scores' }, { value: 'sd', label: 'Δ in sd' }], mode, function (x) { mode = x; draw(); });
    Book.select(ctr, 'baseline repeats:', [{ value: 'show', label: 'show' }, { value: 'hide', label: 'hide' }], 'show', function (x) { hideBase = x === 'hide'; draw(); });
    const qi = el('input', { type: 'text', placeholder: 'search rows…', style: 'font:13px var(--font-ui)' }, el('label', null, ctr)); qi.addEventListener('input', function () { q = qi.value.toLowerCase(); draw(); });
    function draw() {
      box.innerHTML = ''; let rows = R.filter(function (r) { return (sec === 'all' || r.sec === sec) && (!hideBase || !r.base || r.tab === 'Table 1') && (!q || r.name.toLowerCase().indexOf(q) >= 0 || r.tab.toLowerCase().indexOf(q) >= 0); });
      rows = rows.slice().sort(function (a, b) { const x = sortc === 0 ? a.name.localeCompare(b.name) : a.v[sortc - 1] - b.v[sortc - 1]; return desc ? -x : x; });
      const wrap = el('div', { class: 'scroll-x' }, box), t = el('table', { class: 'mtab' }, wrap), h = el('tr', null, t);
      ['row'].concat(TD.BENCH).concat(['table']).forEach(function (c, i) { const th = el('th', { text: c + (i === sortc ? (desc ? ' ▼' : ' ▲') : ''), style: i <= 7 ? 'cursor:pointer' : '' }, h); if (i <= 7) th.addEventListener('click', function () { if (sortc === i) desc = !desc; else { sortc = i; desc = i !== 0; } draw(); }); });
      rows.forEach(function (r) {
        const tr = el('tr', r.base ? { class: 'hi' } : null, t); el('td', { text: (r.base ? '★ ' : '') + r.name }, tr);
        r.v.forEach(function (v, i) { const d = (v - TD.BASE[i]) / TD.SD[i]; el('td', { class: 'num', html: mode === 'score' ? v.toFixed(2) : (d >= 2 ? '<b style="color:' + C.green + '">+' + d.toFixed(1) + '</b>' : d <= -2 ? '<span style="color:' + C.red + '">' + d.toFixed(1) + '</span>' : (d >= 0 ? '+' : '') + d.toFixed(1)) }, tr); });
        el('td', { text: r.tab }, tr);
      });
      out.innerHTML = rows.length + ' rows. ' + (mode === 'sd' ? 'Green: at least 2 sd better than the baseline; red: at least 2 sd worse.' : 'Click a column header to sort.');
    }
    draw();
  };
})();
