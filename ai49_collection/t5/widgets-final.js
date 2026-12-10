/* Part VI widgets (T5 and after): recipe, beamLab, table14, table15, takeaways, legacyTimeline. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, TD = window.TD;

  // ---------- Ch. 54: the recipe ----------
  const REC = [
    ['Objective', 'span corruption, mean span 3, 15%', 'i.i.d. replace spans, 15%', 'Table 7: slightly better, shorter sequences (§3.3.4)'],
    ['Pre-training length', '1M steps × 2,048 × 512 ≈ 1T tokens', '2¹⁹ steps × 128 × 512 ≈ 34B tokens', 'Table 13: more training helps; Table 9: so keep the data large (§3.6, §3.4.2)'],
    ['Data', 'C4', 'C4', 'Table 8 vs Table 9: in-domain sets are too small to repeat for 1T tokens'],
    ['Model sizes', 'Small 60M → 11B', 'Base 220M', 'Table 13: bigger models help most (§3.6)'],
    ['Training strategy', 'multi-task pre-training, then fine-tune', 'unsupervised pre-training, then fine-tune', 'Table 12: matches the baseline and lets them watch task scores during pre-training (§3.5.3)'],
    ['Fine-tuning', 'each GLUE/SuperGLUE task separately, batch 8, checkpoint every 1,000 steps', 'GLUE and SuperGLUE as single tasks, batch 128', 'avoid over-fitting small tasks (§3.7)'],
    ['Decoding', 'beam 4, α = 0.6 for WMT and CNN/DM', 'greedy', 'standard for long outputs (§3.7)'],
    ['Evaluation', 'test sets via the benchmark servers (SQuAD: validation)', 'validation sets', 'comparable with other systems (§3.7)']
  ];
  W.recipe = function (host) {
    Book.head(host, 'From the study to T5', 'Each ingredient of the final models, what the baseline did, and the evidence. Click a row.');
    const box = el('div', null, host), out = el('div', { class: 'out' }, host); let cur = 0;
    function draw() {
      box.innerHTML = ''; const wrap = el('div', { class: 'scroll-x' }, box), t = el('table', { class: 'mtab' }, wrap), h = el('tr', null, t);
      ['ingredient', 'final T5', 'baseline'].forEach(function (c) { el('th', { text: c }, h); });
      REC.forEach(function (r, i) { const tr = el('tr', { class: i === cur ? 'hi' : '', style: 'cursor:pointer' }, t); [r[0], r[1], r[2]].forEach(function (c, k) { el('td', { html: k ? U.esc(c) : '<b>' + U.esc(c) + '</b>', style: 'white-space:normal' }, tr); }); tr.addEventListener('click', function () { cur = i; draw(); }); });
      out.innerHTML = '<b>' + REC[cur][0] + '</b>: ' + U.esc(REC[cur][3]) + '.';
    }
    draw();
  };

  // ---------- Ch. 55: beam search ----------
  // a small hand-made next-word model: P(next | last word)
  const LM = {
    '<s>': { The: 0.5, A: 0.4, This: 0.1 }, The: { cat: 0.45, dog: 0.4, end: 0.15 }, A: { cat: 0.9, dog: 0.1 }, This: { cat: 0.5, '</s>': 0.5 },
    cat: { sat: 0.5, '</s>': 0.3, ran: 0.2 }, dog: { barked: 0.95, '</s>': 0.05 }, sat: { down: 0.6, '</s>': 0.4 }, ran: { away: 0.7, '</s>': 0.3 }, barked: { loudly: 0.5, '</s>': 0.5 }, down: { '</s>': 1 }, away: { '</s>': 1 }, loudly: { '</s>': 1 }, end: { '</s>': 1 }
  };
  W.beamLab = function (host) {
    Book.head(host, 'Greedy vs beam search', 'A tiny hand-made model of next words. Beam search keeps the B best partial sentences; finished ones are ranked by log-probability divided by the length penalty ((5 + |Y|)/6)^α.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let B = 4, a = 0.6;
    Book.slider(ctr, 'beam width B', 1, 4, 1, B, function (v) { B = v; draw(); }); Book.slider(ctr, 'α', 0, 2, 0.1, a, function (v) { a = v; draw(); }, function (v) { return U.f(v, 1); });
    const lp = function (n) { return Math.pow((5 + n) / 6, a); };
    function draw() {
      let beam = [{ w: ['<s>'], lp: 0 }]; const done = [], log = [];
      for (let s = 0; s < 6 && beam.length; s++) {
        const cand = []; beam.forEach(function (h) { const d = LM[h.w[h.w.length - 1]]; Object.keys(d).forEach(function (n) { cand.push({ w: h.w.concat([n]), lp: h.lp + Math.log(d[n]) }); }); });
        cand.sort(function (x, y) { return y.lp - x.lp; }); beam = [];
        cand.slice(0, B).forEach(function (c) { if (c.w[c.w.length - 1] === '</s>') done.push(c); else beam.push(c); });
        log.push('step ' + (s + 1) + ': ' + cand.slice(0, B).map(function (c) { return c.w.slice(1).join(' ') + ' (' + U.f(c.lp, 2) + ')'; }).join(' | '));
      }
      done.forEach(function (d) { const n = d.w.length - 1; d.score = d.lp / lp(n); });
      done.sort(function (x, y) { return y.score - x.score; });
      box.innerHTML = ''; el('pre', { text: log.join('\n'), style: 'font:12px/1.5 var(--font-mono);white-space:pre-wrap;background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:6px 9px' }, box);
      U.table(box, ['finished candidate', 'log P', 'length', 'score = log P / lp'], done.map(function (d, i) { return { cls: i === 0 ? 'hi' : '', cells: [U.esc(d.w.slice(1, -1).join(' ')), U.f(d.lp, 3), String(d.w.length - 1), U.f(d.score, 3)] }; }));
      out.innerHTML = done.length ? 'Output: <b>' + U.esc(done[0].w.slice(1, -1).join(' ')) + '</b>. ' + (B === 1 ? 'Width 1 is greedy decoding: it took “The” (0.5) and could not see that “A cat …” has higher total probability.' : 'Raise α to favour longer finished sentences.') : 'No candidate finished within 6 steps.';
    }
    draw();
  };

  // ---------- Ch. 56: Table 14 ----------
  W.table14 = function (host) {
    Book.head(host, 'Table 14: the final T5 models', 'Five sizes on every task (test sets; SQuAD validation), with the previous best as of October 24, 2019 (dashed) and human performance where the paper quotes it (dotted).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let k = 0;
    Book.select(ctr, 'task:', TD.T14.map(function (r, i) { return { value: String(i), label: r[0] + ' · ' + r[1] }; }), '0', function (x) { k = +x; draw(); });
    function draw() {
      const r = TD.T14[k], hum = TD.HUMAN[r[0] + '|' + r[1]], vals = r.slice(3), hi = Math.max.apply(null, vals.concat([r[2], hum || 0])), lo = Math.min.apply(null, vals.concat([r[2]]));
      const series = [{ name: 'T5', color: C.green, marker: 'circle', points: vals.map(function (v, i) { return [i, v]; }) }, { name: 'previous best ' + r[2], color: C.grey, dash: true, points: [[0, r[2]], [4, r[2]]] }];
      if (hum != null) series.push({ name: 'human ' + hum, color: C.purple, dash: '2 3', points: [[0, hum], [4, hum]] });
      const ymin = Math.max(0, Math.floor((lo - (hi - lo) * 0.15) / 5) * 5), ymax = Math.ceil((hi + (hi - lo) * 0.1 + 0.5) / 5) * 5;
      U.lines(box, series, { xmin: 0, xmax: 4, xticks: [0, 1, 2, 3, 4], xfmt: function (v) { return TD.SIZES14[Math.round(v)].replace('T5-', ''); }, ymin: ymin, ymax: ymax, xlabel: 'model', ylabel: r[1], height: 250 });
      const beat = vals[4] > r[2];
      out.innerHTML = r[0] + ' ' + r[1] + ': ' + vals.map(function (v, i) { return TD.SIZES14[i].replace('T5-', '') + ' ' + v; }).join(', ') + '. T5-11B ' + (beat ? '<b>beats</b>' : vals[4] === r[2] ? 'ties' : 'does not beat') + ' the previous best (' + r[2] + ')' + (hum != null ? '; humans: ' + hum : '') + '.';
    }
    draw();
  };

  // ---------- Ch. 57: Table 15 ----------
  W.table15 = function (host) {
    Book.head(host, 'Table 15: scale vs the study’s other choices', 'Baseline (34B tokens), Baseline-1T (same model, ~1T tokens) and T5-Base (same size and tokens, plus the study’s choices). The bars split each improvement into “more tokens” and “other choices”.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let b = 0;
    Book.select(ctr, 'benchmark:', TD.BENCH.map(function (x, i) { return { value: String(i), label: TD.BENCH_LONG[i] }; }), '0', function (x) { b = +x; draw(); });
    function draw() {
      const v = TD.T15.map(function (r) { return r[1 + b]; }), more = v[1] - v[0], other = v[2] - v[1];
      U.hbars(box, [{ label: 'Baseline', value: v[0], note: v[0].toFixed(2), color: C.grey }, { label: 'Baseline-1T', value: v[1], note: v[1].toFixed(2), color: C.blue }, { label: 'T5-Base', value: v[2], note: v[2].toFixed(2), color: C.green }], { min: Math.floor(v[0] - 3), max: Math.ceil(v[2] + 1), labelW: 110 });
      out.innerHTML = TD.BENCH_LONG[b] + ': +' + more.toFixed(2) + ' from 30× more tokens, then +' + other.toFixed(2) + ' from the non-scaling choices (our subtractions). Every benchmark gains from both.';
    }
    draw();
  };

  // ---------- Ch. 58: takeaways ----------
  const TK = [
    ['Text-to-text', 'One model, loss and decoding for every task; it worked about as well as task-specific heads.', 'Part I, ch-idea; Table 14', '§4.1'],
    ['Architectures', 'The original encoder-decoder worked best; sharing its two stacks’ weights cost little.', 'Table 2', '§3.2.4'],
    ['Unsupervised objectives', 'Denoising beats language modelling; among denoising variants choose by cost: short targets, e.g. span corruption.', 'Tables 4–7, Fig. 5', '§3.3.5'],
    ['Data sets', 'Clean data helps (C4 vs unfiltered); in-domain data can help more but is small; avoid many repeats.', 'Tables 8–9', '§3.4'],
    ['Training strategies', 'Fine-tuning all weights is best; multi-task pre-training then fine-tuning matches unsupervised pre-training.', 'Tables 10–12', '§3.5'],
    ['Scaling', 'Bigger models and longer training both help; ensembles help differently; costs after training differ.', 'Table 13', '§3.6'],
    ['Pushing the limits', 'Combining the findings at 11B parameters and 1T tokens set records on 18 of 24 tasks.', 'Table 14', '§3.7']
  ];
  W.takeaways = function (host) {
    Book.head(host, 'The paper’s conclusions in seven cards', 'Click a card.');
    const grid = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px' }, host), out = el('div', { class: 'out' }, host); let cur = 0;
    function draw() { grid.innerHTML = ''; TK.forEach(function (t, i) { Book.button(grid, t[0], function () { cur = i; draw(); }, i === cur ? 'primary' : ''); }); const t = TK[cur]; out.innerHTML = '<b>' + t[0] + '</b>: ' + t[1] + '<br>Evidence: ' + t[2] + ' (' + t[3] + ').'; }
    draw();
  };

  // ---------- Ch. 59: after T5 (book's own summary) ----------
  const TL = [
    ['2019', 'T5 and C4 released', 'Code, the C4 data set and checkpoints from Small to 11B (this paper).'],
    ['2020', 'T5.1.1 checkpoints', 'An updated recipe released in the T5 repository: GEGLU feed-forward layers, no dropout in pre-training, pre-training on C4 only, no shared input/output embedding.'],
    ['2020', 'mT5', 'The same recipe on a 101-language version of C4 (Xue et al.), addressing the “language-agnostic models” direction of §4.2.'],
    ['2021', 'ByT5', 'T5 reading raw bytes instead of SentencePiece pieces (Xue et al.): no fixed vocabulary.'],
    ['2021', 'T0', 'T5 fine-tuned on many tasks phrased as natural-language prompts (Sanh et al.), generalising to unseen tasks.'],
    ['2022', 'Flan-T5', 'T5 instruction-tuned on over a thousand tasks (Chung et al.); widely used as a strong small model.'],
    ['2022', 'UL2', 'A mixture of denoising objectives, continuing §3.3’s search for better unsupervised objectives (Tay et al.).']
  ];
  W.legacyTimeline = function (host) {
    Book.head(host, 'What came directly after', 'Our short summary of later work built on T5 (not from the paper). Click a milestone.');
    const box = el('div', null, host), out = el('div', { class: 'out' }, host); let cur = 0;
    function draw() {
      box.innerHTML = ''; const svg = U.svg(box, 680, 90, 420), x = function (i) { return 40 + i * 100; };
      Book.svg('line', { x1: 20, x2: 660, y1: 45, y2: 45, stroke: 'var(--line)', 'stroke-width': 2 }, svg);
      TL.forEach(function (t, i) { const c = Book.svg('circle', { cx: x(i), cy: 45, r: i === cur ? 9 : 6, fill: i === cur ? 'var(--accent)' : C.grey, style: 'cursor:pointer' }, svg); c.addEventListener('click', function () { cur = i; draw(); }); U.text(svg, x(i), 25, t[0], { s: 11 }); U.text(svg, x(i), 72, t[1], { s: 11, b: i === cur }); });
      out.innerHTML = '<b>' + TL[cur][0] + ' · ' + TL[cur][1] + '</b>: ' + TL[cur][2];
    }
    draw();
  };
})();
