/* Part VII widgets (results, §6–7): beamViz, ckptAvg, bleuCalc, table2, flopsCalc, table3, toyTable3, toyHeads, treeLinear, table4, whereNext. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, ACC = '#b4532a';

  // Ch. 47: beam search on the toy translator, step by step
  W.beamViz = function (host) {
    Book.head(host, 'Beam search, step by step', 'The toy translator decodes the chosen sentence with beam size B and length penalty α. Each column is one step: the B partial translations kept (alive), best first, with their log-probability and penalised score. Finished candidates (ending in &lt;eos&gt;) are listed below the diagram, which scrolls sideways.');
    let B = 4, alpha = 0.6, words = null;
    const ctr = el('div', { class: 'controls' }, host);
    const pk = TU.sentencePicker(ctr, TB.EX.adj, function (w) { words = w; draw(); });
    const ctr2 = el('div', { class: 'controls' }, host);
    Book.slider(ctr2, 'beam size B', 1, 8, 1, B, function (v) { B = v; draw(); });
    Book.slider(ctr2, 'length penalty α', 0, 2, 0.1, alpha, function (v) { alpha = v; draw(); }, function (v) { return v.toFixed(1); });
    const box = el('div', null, host), out = U.out(host), fin = el('div', null, host);
    function draw() {
      box.innerHTML = ''; fin.innerHTML = ''; if (!words || TU.toyErr(out, words)) return;
      const m = TB.model('base'), src = TOY.voc.enc(words).concat([1]), res = m.beam(src, B, alpha, src.length + 10, true), ref = TB.ref(words).join(' ');
      const nm = function (ids) { return TOY.voc.dec(ids).join(' '); };
      const cols = res.steps.slice(0, 30), cw = 170, rh = 34, H = 30 + B * rh, svg = U.svg(box, cols.length * cw + 10, H, cols.length * cw + 10);
      cols.forEach(function (st, t) {
        U.text(svg, t * cw + cw / 2, 16, 'step ' + (t + 1), { s: 11, b: true });
        st.alive.forEach(function (a, k) {
          const y = 26 + k * rh, w = TOY.voc.dec(a.ids.slice(-1))[0];
          U.box(svg, t * cw + 6, y, cw - 12, rh - 6, { fill: k === 0 ? U.rgba(ACC, 0.18) : 'var(--panel)', r: 4 });
          U.text(svg, t * cw + 12, y + 13, (a.ids.length > 1 ? '…' : '') + w, { a: 'start', s: 11.5, m: true, b: k === 0 });
          U.text(svg, t * cw + 12, y + 25, 'log P ' + U.f(a.lp) + ' · score ' + U.f(a.score), { a: 'start', s: 9.5 });
        });
      });
      const all = res.all.slice(0, 6);
      U.table(fin, ['finished candidate', 'tokens', 'log P', 'lp(Y)', 'score'], all.map(function (d, i) { return { cls: i === 0 ? 'hi' : '', cells: [U.esc(nm(d.ids)), d.ids.length, U.f(d.lp, 3), U.f(TF.lp(d.ids.length, alpha), 3), '<b>' + U.f(d.score, 3) + '</b>'] }; }));
      const best = TOY.voc.dec(res.best.ids).filter(function (w) { return w !== '<eos>'; }).join(' '), gr = TB.translate(m, words, 1).fr.join(' ');
      out.innerHTML = 'Beam winner: <b>' + U.esc(best) + '</b> ' + (best === ref ? '✓' : '✗') + '. Greedy (B = 1): ' + U.esc(gr) + ' ' + (gr === ref ? '✓' : '✗') + '. Exact toy French: ' + U.esc(ref) + '. ' + res.steps.length + ' steps' + (res.steps.length > cols.length ? ', first ' + cols.length + ' drawn' : '') + '. ' + (best === gr ? 'Here beam and greedy agree: the toy is usually very sure of each word.' : 'Here they differ: the length penalty can let a longer candidate win, for better or worse; try α = 0 and compare.') + ' The paper tuned B and α on its development set; for this toy they hardly help. Toy model.';
    }
    pk.go();
  };

  // Ch. 47: checkpoint averaging on a noisy 2-D loss
  W.ckptAvg = function (host) {
    Book.head(host, 'Why averaging checkpoints helps', 'A cartoon of late training: the weights (two of them, so we can draw them) jump around the bottom of a valley because every step sees a different random batch. Dots are saved checkpoints; the star is the average of the last k. The ellipses are contour lines of the loss.');
    let k = 5, noise = 1, seed = 1;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'checkpoints averaged k', 1, 20, 1, k, function (v) { k = v; draw(); });
    Book.slider(ctr, 'gradient noise', 0.2, 3, 0.1, noise, function (v) { noise = v; draw(); }, function (v) { return v.toFixed(1); });
    Book.button(ctr, 'New run', function () { seed++; draw(); });
    const box = el('div', null, host), out = U.out(host);
    const loss = function (x, y) { return 0.5 * (x * x / 4 + y * y); };
    function draw() {
      const r = TF.rng(seed * 7 + 3); let x = 2.6, y = -1.4; const pts = [], lr = 0.15;
      for (let t = 0; t < 400; t++) { x -= lr * (x / 4 + noise * r.normal() * 0.7); y -= lr * (y + noise * r.normal() * 0.7); if (t % 20 === 19) pts.push([x, y]); }
      const last = pts.slice(-k), ax = last.reduce(function (s, p) { return s + p[0]; }, 0) / k, ay = last.reduce(function (s, p) { return s + p[1]; }, 0) / k;
      box.innerHTML = ''; const Wd = 420, Hd = 260, sx = function (v) { return Wd / 2 + v * 60; }, sy = function (v) { return Hd / 2 - v * 60; }, svg = U.svg(box, Wd, Hd, 300);
      [0.1, 0.3, 0.6, 1].forEach(function (c) { Book.svg('ellipse', { cx: sx(0), cy: sy(0), rx: Math.sqrt(8 * c) * 60, ry: Math.sqrt(2 * c) * 60, fill: 'none', stroke: 'var(--line)' }, svg); });
      pts.forEach(function (p, i) { const inK = i >= pts.length - k; Book.svg('circle', { cx: sx(p[0]), cy: sy(p[1]), r: inK ? 5 : 3, fill: inK ? C.blue : U.rgba(C.grey, 0.5) }, svg); });
      U.text(svg, sx(ax), sy(ay) + 6, '★', { s: 22, c: ACC });
      const lLast = loss(pts[pts.length - 1][0], pts[pts.length - 1][1]), lAvg = loss(ax, ay), meanL = last.reduce(function (s, p) { return s + loss(p[0], p[1]); }, 0) / k;
      out.innerHTML = 'Loss of the last checkpoint: <b>' + lLast.toFixed(3) + '</b>; average loss of the last ' + k + ' checkpoints: ' + meanL.toFixed(3) + '; loss of their <i>averaged weights</i> (★): <b>' + lAvg.toFixed(3) + '</b>. The minimum is 0 at the centre. A bowl-shaped cartoon, not the real loss surface: averaging works when the checkpoints sit in one basin, as late in training.';
    }
    draw();
  };

  // Ch. 48: BLEU by hand
  W.bleuCalc = function (host) {
    Book.head(host, 'Compute BLEU yourself', 'Edit the system output and the reference. The table counts matching n-grams for n = 1 to 4 (clipped), the brevity penalty compares lengths, and BLEU combines them. Real BLEU is computed over a whole test set at once; here it is one sentence.');
    const ctr = el('div', { class: 'controls', style: 'flex-direction:column;align-items:stretch' }, host);
    const mk = function (lab, v) { const l = el('label', { text: lab, style: 'display:flex;gap:8px;align-items:center' }, ctr); return el('input', { type: 'text', value: v, style: 'flex:1;min-width:0;font:13px var(--font-mono);padding:4px 6px' }, l); };
    const hyp = mk('output:', 'the cat sat on the mat'), ref = mk('reference:', 'the cat is sitting on the mat');
    const pre = el('div', { class: 'controls' }, host);
    [['perfect', 'the cat is sitting on the mat'], ['short', 'the cat'], ['word salad', 'mat the on sitting is cat the'], ['the the the', 'the the the the the the the'], ['close', 'the cat sat on the mat']].forEach(function (p) { Book.button(pre, p[0], function () { hyp.value = p[1]; draw(); }); });
    const box = el('div', null, host), out = U.out(host);
    hyp.addEventListener('input', draw); ref.addEventListener('input', draw);
    function draw() {
      const h = hyp.value.trim().split(/\s+/).filter(Boolean), r = ref.value.trim().split(/\s+/).filter(Boolean);
      if (!h.length || !r.length) { box.innerHTML = ''; out.textContent = 'Type something in both boxes.'; return; }
      const b = TF.bleu([h], [r]);
      U.table(box, ['n', 'matching n-grams', 'n-grams in output', 'precision pₙ'], b.prec.map(function (p, i) { return [String(i + 1), String(b.match[i]), String(b.total[i]), b.total[i] ? p.toFixed(3) : '—']; }));
      out.innerHTML = 'Output length c = ' + b.hl + ', reference length r = ' + b.rl + ', brevity penalty BP = ' + (b.bp).toFixed(3) + '. BLEU = 100 · BP · (p₁p₂p₃p₄)^¼ = <b>' + (isFinite(b.bleu) ? b.bleu.toFixed(1) : '0.0') + '</b>' + (b.prec.some(function (p) { return p === 0; }) ? ' (one precision is 0, so the geometric mean is 0: sentence-level BLEU is harsh, which is why it is computed over a corpus)' : '') + '.';
    }
    draw();
  };

  const T2 = [
    { m: 'ByteNet [15]', de: 23.75, fr: null, cde: null, cfr: null },
    { m: 'Deep-Att + PosUnk [32]', de: null, fr: 39.2, cde: null, cfr: 1.0e20 },
    { m: 'GNMT + RL [31]', de: 24.6, fr: 39.92, cde: 2.3e19, cfr: 1.4e20 },
    { m: 'ConvS2S [8]', de: 25.16, fr: 40.46, cde: 9.6e18, cfr: 1.5e20 },
    { m: 'MoE [26]', de: 26.03, fr: 40.56, cde: 2.0e19, cfr: 1.2e20 },
    { m: 'Deep-Att + PosUnk Ensemble [32]', de: null, fr: 40.4, cde: null, cfr: 8.0e20, ens: true },
    { m: 'GNMT + RL Ensemble [31]', de: 26.30, fr: 41.16, cde: 1.8e20, cfr: 1.1e21, ens: true },
    { m: 'ConvS2S Ensemble [8]', de: 26.36, fr: 41.29, cde: 7.7e19, cfr: 1.2e21, ens: true },
    { m: 'Transformer (base model)', de: 27.3, fr: 38.1, cde: 3.3e18, cfr: 3.3e18, tf: true },
    { m: 'Transformer (big)', de: 28.4, fr: 41.0, cde: 2.3e19, cfr: 2.3e19, tf: true }
  ];

  // Ch. 49: Table 2
  W.table2 = function (host) {
    Book.head(host, 'Table 2, explored', 'BLEU on newstest2014 and estimated training cost for every system in Table 2. Switch language pair and measure. Transformer rows in orange, ensembles (several models combined) striped grey. Cost is on a log scale: each grid step is 10× more compute.');
    let pair = 'de', what = 'bleu';
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'pair:', [{ value: 'de', label: 'English → German' }, { value: 'fr', label: 'English → French' }], pair, function (v) { pair = v; draw(); });
    Book.select(ctr, 'show:', [{ value: 'bleu', label: 'BLEU' }, { value: 'cost', label: 'training cost (FLOPs)' }, { value: 'both', label: 'BLEU vs cost (scatter)' }], what, function (v) { what = v; draw(); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      box.innerHTML = ''; const bk = pair, ck = 'c' + pair, rows = T2.filter(function (r) { return r[bk] != null || r[ck] != null; });
      const col = function (r) { return r.tf ? ACC : r.ens ? U.rgba(C.grey, 0.55) : C.blue; };
      if (what === 'bleu') {
        const rr = rows.filter(function (r) { return r[bk] != null; });
        U.hbars(box, rr.map(function (r) { return { label: r.m, value: r[bk], color: col(r), text: String(r[bk]) }; }), { min: pair === 'de' ? 20 : 36, max: pair === 'de' ? 29 : 42, ticks: pair === 'de' ? [20, 22, 24, 26, 28] : [36, 38, 40, 42], lw: 220 });
      } else if (what === 'cost') {
        const rr = rows.filter(function (r) { return r[ck] != null; });
        U.hbars(box, rr.map(function (r) { return { label: r.m, value: Math.log10(r[ck]), color: col(r), text: r[ck].toExponential(1).replace('e+', ' · 10^') }; }), { min: 18, max: 21.5, ticks: [18, 19, 20, 21], tickFmt: function (v) { return U.p10(v); }, lw: 220 });
      } else {
        const rr = rows.filter(function (r) { return r[bk] != null && r[ck] != null; });
        U.lines(box, rr.map(function (r) { return { name: r.m, color: col(r), points: [[Math.log10(r[ck]), r[bk]]], noline: true, r: 6 }; }), { xmin: 18, xmax: 21.5, ymin: pair === 'de' ? 23 : 37, ymax: pair === 'de' ? 29 : 42, xticks: [18, 19, 20, 21], xfmt: function (v) { return U.p10(v); }, xlabel: 'training cost (FLOPs, log scale)', ylabel: 'BLEU', height: 280 });
      }
      const best = rows.filter(function (r) { return !r.tf && r[bk] != null; }).sort(function (a, b) { return b[bk] - a[bk]; })[0];
      out.innerHTML = pair === 'de' ? 'Best earlier EN-DE result: ' + best.m + ', ' + best[bk] + '. Transformer big: <b>28.4</b> (+' + (28.4 - best[bk]).toFixed(2) + '); base: 27.3, at 3.3 · 10¹⁸ FLOPs, about 23× less than that ensemble’s 7.7 · 10¹⁹.' : 'Best earlier EN-FR result: ' + best.m + ', ' + best[bk] + ' (an ensemble). Transformer big: <b>41.0</b>, the best single model (MoE, 40.56, was the best single model before), at 2.3 · 10¹⁹ FLOPs, “less than 1/4 the training cost of the previous state-of-the-art model” [§6.1]. Later arXiv versions report 41.8.';
    }
    draw();
  };

  // Ch. 49: FLOPs estimate (footnote 5)
  W.flopsCalc = function (host) {
    Book.head(host, 'Estimate a training cost like the paper', 'FLOPs ≈ training time × number of GPUs × sustained single-precision speed of one GPU. Footnote 5 gives the speeds: K80 2.8, K40 3.7, M40 6.0, P100 9.5 TFLOPS (10¹² operations per second).');
    const G = { P100: 9.5, M40: 6.0, K40: 3.7, K80: 2.8 }; let gpu = 'P100', n = 8, hours = 12;
    const ctr = el('div', { class: 'controls' }, host);
    const sG = Book.select(ctr, 'GPU:', ['P100', 'M40', 'K40', 'K80'], gpu, function (v) { gpu = v; draw(); });
    const sN = Book.slider(ctr, 'GPUs', 1, 128, 1, n, function (v) { n = v; draw(); });
    const sH = Book.slider(ctr, 'hours', 1, 24 * 21, 1, hours, function (v) { hours = v; draw(); });
    const pre = el('div', { class: 'controls' }, host);
    const set = function (h) { sG.value = 'P100'; gpu = 'P100'; sN.value = 8; sH.value = h; sN.dispatchEvent(new Event('input')); sH.dispatchEvent(new Event('input')); };
    Book.button(pre, 'base: 12 h on 8 P100', function () { set(12); });
    Book.button(pre, 'big: 3.5 days on 8 P100', function () { set(84); });
    const out = U.out(host);
    function draw() {
      const f = hours * 3600 * n * G[gpu] * 1e12, e = Math.floor(Math.log10(f));
      out.innerHTML = hours + ' h × 3,600 s × ' + n + ' × ' + gpu + ' (' + G[gpu] + ' × 10¹² FLOP/s) = <b>' + (f / Math.pow(10, e)).toFixed(2) + ' · ' + U.p10(e) + ' FLOPs</b>. Table 2: base 3.3 · 10¹⁸, big 2.3 · 10¹⁹. A rough estimate: it assumes every GPU runs at its sustained peak the whole time.';
    }
    draw();
  };

  const T3 = [
    { g: 'base', l: 'base: N 6, d_model 512, d_ff 2048, h 8, d_k 64, P_drop 0.1, ε_ls 0.1, 100K steps', ppl: 4.92, bleu: 25.8, p: 65 },
    { g: 'A', l: 'h = 1, d_k = d_v = 512', ppl: 5.29, bleu: 24.9 }, { g: 'A', l: 'h = 4, d_k = d_v = 128', ppl: 5.00, bleu: 25.5 }, { g: 'A', l: 'h = 16, d_k = d_v = 32', ppl: 4.91, bleu: 25.8 }, { g: 'A', l: 'h = 32, d_k = d_v = 16', ppl: 5.01, bleu: 25.4 },
    { g: 'B', l: 'd_k = 16', ppl: 5.16, bleu: 25.1, p: 58 }, { g: 'B', l: 'd_k = 32', ppl: 5.01, bleu: 25.4, p: 60 },
    { g: 'C', l: 'N = 2', ppl: 6.11, bleu: 23.7, p: 36 }, { g: 'C', l: 'N = 4', ppl: 5.19, bleu: 25.3, p: 50 }, { g: 'C', l: 'N = 8', ppl: 4.88, bleu: 25.5, p: 80 },
    { g: 'C', l: 'd_model = 256, d_k = d_v = 32', ppl: 5.75, bleu: 24.5, p: 28 }, { g: 'C', l: 'd_model = 1024, d_k = d_v = 128', ppl: 4.66, bleu: 26.0, p: 168 },
    { g: 'C', l: 'd_ff = 1024', ppl: 5.12, bleu: 25.4, p: 53 }, { g: 'C', l: 'd_ff = 4096', ppl: 4.75, bleu: 26.2, p: 90 },
    { g: 'D', l: 'P_drop = 0.0', ppl: 5.77, bleu: 24.6 }, { g: 'D', l: 'P_drop = 0.2', ppl: 4.95, bleu: 25.5 }, { g: 'D', l: 'ε_ls = 0.0', ppl: 4.67, bleu: 25.3 }, { g: 'D', l: 'ε_ls = 0.2', ppl: 5.47, bleu: 25.7 },
    { g: 'E', l: 'learned positional embedding', ppl: 4.92, bleu: 25.7 },
    { g: 'big', l: 'big: N 6, d_model 1024, d_ff 4096, h 16, P_drop 0.3, 300K steps', ppl: 4.33, bleu: 26.4, p: 213 }
  ];
  const GN = { all: 'all rows', A: '(A) number of heads', B: '(B) key size', C: '(C) model size', D: '(D) regularisation', E: '(E) positions', big: 'big model' };

  // Ch. 50: Table 3
  W.table3 = function (host) {
    Book.head(host, 'Table 3, explored', 'Each bar is one variant of the base model, trained 100K steps (big: 300K) and scored on newstest2013 (dev). Grey line: the base model. Choose a group and a measure. Lower perplexity is better; higher BLEU is better. Parameters in millions where the paper lists them (unlisted = same as base, 65M).');
    let grp = 'all', meas = 'bleu';
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'rows:', Object.keys(GN).map(function (k) { return { value: k, label: GN[k] }; }), grp, function (v) { grp = v; draw(); });
    Book.select(ctr, 'measure:', [{ value: 'bleu', label: 'BLEU (dev)' }, { value: 'ppl', label: 'perplexity (dev)' }, { value: 'p', label: 'parameters (M)' }], meas, function (v) { meas = v; draw(); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      box.innerHTML = ''; const rows = T3.filter(function (r) { return grp === 'all' || r.g === grp || r.g === 'base'; });
      const val = function (r) { return meas === 'p' ? (r.p || 65) : r[meas]; }, base = val(T3[0]);
      const cfg = meas === 'bleu' ? { min: 23, max: 26.8, ticks: [23, 24, 25, 26] } : meas === 'ppl' ? { min: 4, max: 6.4, ticks: [4, 5, 6] } : { min: 0, max: 230, ticks: [0, 50, 100, 150, 200] };
      U.hbars(box, rows.map(function (r) { const v = val(r), better = meas === 'ppl' ? v < base : meas === 'bleu' ? v > base : false, worse = meas === 'ppl' ? v > base : meas === 'bleu' ? v < base : false; return { label: (r.g === 'base' || r.g === 'big' ? '' : '(' + r.g + ') ') + r.l.split(':')[0], value: v, color: r.g === 'base' ? C.grey : better ? C.green : worse ? C.red : C.blue, text: (meas === 'p' && !r.p ? '(65)' : String(v)) }; }), Object.assign({ lw: 260, ref: base }, cfg));
      const sorted = T3.slice(1, -1).slice().sort(function (a, b) { return b.bleu - a.bleu; });
      out.innerHTML = 'Green: better than base, red: worse. Best single change for BLEU: <b>' + sorted[0].l + '</b> (' + sorted[0].bleu + '); worst: ' + sorted[sorted.length - 1].l + ' (' + sorted[sorted.length - 1].bleu + '). Note ε_ls = 0: lower (better) perplexity but lower BLEU, the trade-off of §5.4. Values from Table 3.';
    }
    draw();
  };

  // Ch. 50: the toy ablation
  W.toyTable3 = function (host) {
    Book.head(host, 'A toy Table 3', 'The book’s toy translator (d_model 32, h 4, N 2) retrained with one change at a time, 2,000 steps each, same data and seed. Held-out loss (lower is better) and greedy BLEU on 150 held-out toy sentences. One run per row: differences of a couple of BLEU points are noise.');
    const R = window.TF_R && window.TF_R.toy3, box = el('div', null, host), out = U.out(host);
    if (!R) { out.textContent = 'toy results missing'; return; }
    let meas = 'bleu';
    const ctr = el('div', { class: 'controls' }, host); host.insertBefore(ctr, box);
    Book.select(ctr, 'measure:', [{ value: 'bleu', label: 'toy BLEU' }, { value: 'dev', label: 'held-out loss' }], meas, function (v) { meas = v; draw(); });
    function draw() {
      box.innerHTML = ''; const base = R[0][meas];
      U.hbars(box, R.map(function (r) { const v = r[meas], better = meas === 'dev' ? v < base - 0.02 : v > base + 2, worse = meas === 'dev' ? v > base + 0.02 : v < base - 2; return { label: r.label, value: v, color: r === R[0] ? C.grey : better ? C.green : worse ? C.red : C.blue, text: meas === 'dev' ? v.toFixed(3) : v.toFixed(1) }; }), meas === 'dev' ? { min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], lw: 300, ref: base } : { min: 0, max: 100, ticks: [0, 25, 50, 75, 100], lw: 300, ref: base });
      out.innerHTML = 'The clearest toy effects: without the 1/√d_k scaling the model learns far more slowly, and halving d_model hurts. As in the paper, ε_ls = 0 gives a lower held-out loss (the paper: lower perplexity) without better BLEU. Other rows move by a few points either way, within the noise of a single toy run; unlike the paper, the toy’s learned positions did as well as or better than sinusoids at these lengths (see Chapter 32 for longer sentences). Toy numbers.';
    }
    draw();
  };

  // Ch. 51: every head of the toy translator
  W.toyHeads = function (host) {
    Book.head(host, 'Every head of the toy', 'Pick a sentence and an attention type. Each small grid is one head (rows: the position reading, columns: the position read). The numbers below each grid are its measured habits: share of attention on the same position, the previous one, the next one, and its entropy (0 = always one position; higher = spread out).');
    let kind = 'e', words = null;
    const ctr = el('div', { class: 'controls' }, host);
    const pk = TU.sentencePicker(ctr, TB.EX.long, function (w) { words = w; draw(); });
    const ctr2 = el('div', { class: 'controls' }, host);
    Book.select(ctr2, 'attention:', [{ value: 'e', label: 'encoder self-attention' }, { value: 'd', label: 'decoder self-attention (masked)' }, { value: 'c', label: 'encoder–decoder attention' }], kind, function (v) { kind = v; draw(); });
    const box = el('div', { style: 'display:flex;flex-wrap:wrap;gap:12px' }, host), out = U.out(host);
    function draw() {
      box.innerHTML = ''; if (!words || TU.toyErr(out, words)) return;
      const m = TB.model('base'), tr = TB.trace(m, words, TB.ref(words)), N = m.cfg.N, lines = [];
      for (let l = 0; l < N; l++) {
        const key = kind === 'e' ? 'e' + l + '.sa.A' : kind === 'd' ? 'd' + l + '.sa.A' : 'd' + l + '.ca.A', A = tr.keep[key];
        const rowsW = kind === 'e' ? tr.en : tr.din, colsW = kind === 'd' ? tr.din : tr.en;
        A.forEach(function (H, h) {
          const cell = el('div', { style: 'font:11.5px var(--font-ui)' }, box);
          el('div', { html: '<b>layer ' + (l + 1) + ', head ' + (h + 1) + '</b>' }, cell);
          U.heatmap(cell, H, colsW, rowsW, { gray: false, color: ACC, cell: 12 });
          let same = 0, prev = 0, next = 0, ent = 0;
          H.forEach(function (row, i) { same += row[i] || 0; prev += i > 0 ? row[i - 1] : 0; next += row[i + 1] || 0; row.forEach(function (p) { if (p > 1e-9) ent -= p * Math.log2(p); }); });
          const n = H.length, s = { same: same / n, prev: prev / n, next: next / n, ent: ent / n };
          el('div', { text: 'same ' + U.pct(s.same) + ' · prev ' + U.pct(s.prev) + ' · next ' + U.pct(s.next) + ' · entropy ' + s.ent.toFixed(2) + ' bits' }, cell);
          lines.push({ l: l, h: h, s: s });
        });
      }
      const top = function (k) { return lines.slice().sort(function (a, b) { return b.s[k] - a.s[k]; })[0]; }, f = function (x) { return 'layer ' + (x.l + 1) + ' head ' + (x.h + 1); };
      out.innerHTML = kind === 'c' ? 'Encoder–decoder heads: look for the diagonal-like pattern of word alignment and for the swapped noun–adjective pairs (French puts most adjectives after the noun). Most focused head: ' + f(lines.slice().sort(function (a, b) { return a.s.ent - b.s.ent; })[0]) + '.' : 'Head most on the previous position: <b>' + f(top('prev')) + '</b> (' + U.pct(top('prev').s.prev) + '); most on the next: ' + f(top('next')) + ' (' + U.pct(top('next').s.next) + '); most on itself: ' + f(top('same')) + ' (' + U.pct(top('same').s.same) + '). Toy model, one sentence: try several.';
    }
    pk.go();
  };

  // Ch. 52: a parse tree as a sequence
  const TREES = [
    '(S (NP (DT the) (NN cat)) (VP (VBD sat) (PP (IN on) (NP (DT the) (NN mat)))) (. .))',
    '(S (NP (PRP she)) (VP (VBZ reads) (NP (JJ old) (NNS books))) (. .))',
    '(S (NP (NNS governments)) (VP (VBD passed) (NP (NP (JJ new) (NNS laws)) (SBAR (WHNP (WDT that)) (S (VP (VBP make) (S (NP (NN voting)) (ADJP (RBR more) (JJ difficult)))))))) (. .))'
  ];
  W.treeLinear = function (host) {
    Book.head(host, 'A tree is a sequence', 'A constituency tree groups words into phrases (NP noun phrase, VP verb phrase, PP prepositional phrase, S sentence; the lowest labels are parts of speech). Written with brackets it becomes a line of symbols, the “translation” the Transformer learns to output. Hover a bracket pair’s label to see its span. Toy examples, not from the Penn Treebank.');
    let k = 0, showPos = true;
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'sentence:', TREES.map(function (t, i) { return { value: String(i), label: 'example ' + (i + 1) }; }), '0', function (v) { k = +v; draw(); });
    Book.select(ctr, 'output style:', [{ value: '1', label: 'with part-of-speech labels' }, { value: '0', label: 'phrases only (words dropped)' }], '1', function (v) { showPos = v === '1'; draw(); });
    const box = el('div', null, host), seq = el('div', { style: 'font:12.5px var(--font-mono);line-height:1.9;word-break:break-word;margin-top:6px' }, host), out = U.out(host);
    function parse(s) { const tk = s.replace(/\(/g, ' ( ').replace(/\)/g, ' ) ').trim().split(/\s+/); let i = 0; function node() { i++; const lab = tk[i++], kids = []; while (tk[i] !== ')') { if (tk[i] === '(') kids.push(node()); else kids.push({ lab: tk[i++], leaf: true }); } i++; return { lab: lab, kids: kids }; } return node(); }
    function draw() {
      const t = parse(TREES[k]); let leaves = 0, depth = 0;
      (function lay(n, d) { depth = Math.max(depth, d); if (n.leaf) { n.x = leaves++; n.d = d; return; } n.kids.forEach(function (c) { lay(c, d + 1); }); n.x = (n.kids[0].x + n.kids[n.kids.length - 1].x) / 2; n.d = d; })(t, 0);
      box.innerHTML = ''; const cw = 64, rh = 40, svg = U.svg(box, leaves * cw + 20, (depth + 1) * rh + 20, Math.min(560, leaves * cw));
      const X = function (n) { return 10 + n.x * cw + cw / 2; }, Y = function (n) { return 20 + (n.leaf ? depth : n.d) * rh; };
      (function drawN(n) { if (n.leaf) return; n.kids.forEach(function (c) { Book.svg('line', { x1: X(n), y1: Y(n) + 4, x2: X(c), y2: Y(c) - 12, stroke: 'var(--line)' }, svg); drawN(c); }); })(t);
      (function lbl(n) { U.text(svg, X(n), Y(n), n.lab, { s: n.leaf ? 12 : 11, b: !n.leaf, c: n.leaf ? null : ACC, m: !n.leaf }); if (!n.leaf) n.kids.forEach(lbl); })(t);
      const toks = []; (function lin(n) { if (n.leaf) { if (showPos) toks.push(n.lab); return; } if (!showPos && n.kids.length === 1 && n.kids[0].leaf) { toks.push('XX'); return; } toks.push('(' + n.lab); n.kids.forEach(lin); toks.push(')'); })(t);
      seq.innerHTML = toks.map(function (x) { return '<span style="padding:1px 3px;border:1px solid var(--line);border-radius:3px;margin-right:3px">' + U.esc(x) + '</span>'; }).join('');
      out.innerHTML = leaves + ' words in, ' + toks.length + ' symbols out. The output is several times longer than the input and must keep every bracket balanced: the structural constraints the paper mentions. ' + (showPos ? '' : 'In this style each part-of-speech-tagged word is replaced by a placeholder XX, a common trick in sequence-to-sequence parsing (Vinyals et al.); the arXiv version does not say which style it used.');
    }
    draw();
  };

  // Ch. 52: Table 4 (arXiv)
  W.table4 = function (host) {
    Book.head(host, 'Table 4 (arXiv version)', 'F1 on Section 23 of the Wall Street Journal treebank, higher is better. Bars grouped by training setting; Transformer rows in orange.');
    const R = [
      ['WSJ only', 'Vinyals & Kaiser et al. (2014)', 88.3], ['WSJ only', 'Petrov et al. (2006)', 90.4], ['WSJ only', 'Zhu et al. (2013)', 90.4], ['WSJ only', 'Dyer et al. (2016)', 91.7], ['WSJ only', 'Transformer (4 layers)', 91.3],
      ['semi-supervised', 'Zhu et al. (2013)', 91.3], ['semi-supervised', 'Huang & Harper (2009)', 91.3], ['semi-supervised', 'McClosky et al. (2006)', 92.1], ['semi-supervised', 'Vinyals & Kaiser et al. (2014)', 92.1], ['semi-supervised', 'Transformer (4 layers)', 92.7],
      ['multi-task', 'Luong et al. (2015)', 93.0], ['generative', 'Dyer et al. (2016)', 93.3]];
    let grp = 'all';
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'setting:', ['all', 'WSJ only', 'semi-supervised', 'multi-task', 'generative'], grp, function (v) { grp = v; draw(); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      box.innerHTML = ''; const rows = R.filter(function (r) { return grp === 'all' || r[0] === grp; });
      U.hbars(box, rows.map(function (r) { return { label: r[1] + (grp === 'all' ? ' · ' + r[0] : ''), value: r[2], color: /Transformer/.test(r[1]) ? ACC : C.blue, text: r[2].toFixed(1) }; }), { min: 86, max: 94, ticks: [86, 88, 90, 92, 94], lw: 300 });
      out.innerHTML = 'Trained on WSJ only (about 40K sentences), the Transformer’s 91.3 beats the Berkeley Parser (Petrov et al., 90.4) and is beaten only by the RNN Grammar (Dyer et al., 91.7). Semi-supervised: 92.7, the best in that group. Numbers from Table 4 of the arXiv version.';
    }
    draw();
  };

  // Ch. 53: where the ideas went
  W.whereNext = function (host) {
    Book.head(host, 'Where the Transformer went next', 'Each card is a later lesson of this collection that grew out of a part of this paper. Click one to open it (planned lessons show the collection page entry).');
    const L = window.AI49 ? window.AI49.lessons : [];
    const cards = [['bert', 'the encoder alone, pre-trained'], ['gpt3', 'the decoder alone, scaled up'], ['vit', 'images as sequences of patches'], ['rope', 'positions as rotations'], ['gqa', 'cheaper decoding memory'], ['flash_attention', 'exact attention, fast on GPUs'], ['mamba', 'a linear-time alternative to attention']];
    const g = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px' }, host);
    cards.forEach(function (c) {
      const l = L.filter(function (x) { return x.slug === c[0]; })[0] || { n: '?', title: c[0], status: 'planned' };
      const a = el('a', { href: l.status === 'ready' ? '../' + c[0] + '/' : '../#' + c[0], style: 'display:block;border:1px solid var(--line);border-radius:8px;padding:10px;text-decoration:none;color:inherit;background:var(--panel)' }, g);
      el('div', { html: '<span style="font:11px var(--font-ui);color:var(--muted)">Lesson ' + l.n + (l.status === 'ready' ? '' : ' · planned') + '</span>' }, a);
      el('div', { html: '<b>' + U.esc(l.title) + '</b>' }, a);
      el('div', { text: c[1], style: 'font-size:13px' }, a);
    });
  };
})();
