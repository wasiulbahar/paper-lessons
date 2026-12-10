/* Part VI widgets (fine-tuning): fig4, clsHead, liveFinetune, gridSearch, glueTable, spanScorer, squadTable, nullThreshold, squad2Table,
   swagScorer, swagTable. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;
  const segBg = function (s) { return s ? U.rgba(C.orange, 0.15) : U.rgba(C.blue, 0.10); };

  // Ch. 38: Figure 4, the four task shapes on BERT
  W.fig4 = function (host) {
    Book.head(host, 'Figure 4: four ways to put BERT to work', 'Pick a panel. The input row is what BERT reads (blue = segment A, orange = segment B); the top row is where the task’s new output layer reads. Examples follow the paper’s Figure 4.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    const P = [
      { k: '(a) sentence-pair classification: MNLI, QQP, QNLI, STS-B, MRPC, RTE, SWAG', a: ['a', 'man', 'plays', 'guitar'], b: ['a', 'person', 'makes', 'music'], read: 'C', out: 'entailment', n: 'A classifier on C gives one label for the pair.' },
      { k: '(b) single-sentence classification: SST-2, CoLA', a: ['the', 'film', 'was', 'a', 'joy'], b: null, read: 'C', out: 'positive', n: 'Same classifier on C; sentence B is empty.' },
      { k: '(c) question answering: SQuAD v1.1', a: ['who', 'feeds', 'the', 'duck', '?'], b: ['ann', 'feeds', 'the', 'duck', '.'], read: 'span', out: null, n: 'Every token vector Tᵢ of the paragraph is scored as a start (S·Tᵢ) and as an end (E·Tᵢ).' },
      { k: '(d) single-sentence tagging: CoNLL-2003 NER', a: ['ann', 'visited', 'par', '##is'], b: null, read: 'tag', out: ['B-PER', 'O', 'B-LOC', 'X'], n: 'A classifier on every Tᵢ gives one tag per token. Only the first piece of each word is labelled; “##is” is marked X and ignored (App. A.5 / §5.3).' }
    ];
    let k = 0;
    Book.select(ctr, 'panel:', P.map(function (p, i) { return { value: i, label: p.k }; }), 0, function (v) { k = +v; draw(); });
    function draw() {
      out.innerHTML = ''; const p = P[k], toks = ['[CLS]'].concat(p.a, ['[SEP]'], p.b ? p.b.concat(['[SEP]']) : []), n = toks.length, w = 62, x0 = 10, Wd = n * w + 20;
      const svg = U.svg(out, Wd, 250, Math.min(Wd, 560));
      toks.forEach(function (t, i) {
        const x = x0 + i * w, seg = p.b && i > p.a.length + 1 ? 1 : 0;
        U.box(svg, x + 2, 200, w - 4, 26, { fill: segBg(seg), t: t, s: 11, m: true });
        U.arrow(svg, x + w / 2, 198, x + w / 2, 168, { head: 4, w: 1 });
        U.box(svg, x + 2, 82, w - 4, 26, { fill: U.rgba(C.purple, 0.1), t: i === 0 ? 'C' : 'T' + i, s: 12, b: true });
        U.arrow(svg, x + w / 2, 110, x + w / 2, 84, { head: 0.01, w: 0.01 });
        let hi = false;
        if (p.read === 'C' && i === 0) hi = true;
        if (p.read === 'span' && seg === 1 && t !== '[SEP]') hi = true;
        if (p.read === 'tag' && i > 0 && t !== '[SEP]') hi = true;
        if (hi) { U.arrow(svg, x + w / 2, 80, x + w / 2, 50, { color: C.red, head: 5 }); const lab = p.read === 'C' ? p.out : p.read === 'span' ? (t === 'ann' ? 'start·end' : '·') : p.out[i - 1]; U.text(svg, x + w / 2, 40, lab, { s: 11.5, b: true, c: lab === 'start·end' || p.read === 'C' ? C.red : undefined }); }
      });
      U.box(svg, x0, 116, n * w, 50, { fill: U.rgba(C.teal, 0.12), stroke: C.teal, t: 'BERT', s: 18, b: true });
      note.innerHTML = p.n + ' The encoder in the middle is the same pre-trained BERT in all four panels.';
    }
    draw();
  };

  // Ch. 39: the classification head, in two dimensions
  W.clsHead = function (host) {
    Book.head(host, 'softmax(C Wᵀ): one row per label', 'A two-number stand-in for C (BERT’s has 768). Drag the black dot C; each coloured arrow is one row of W, one label. A label’s score is the dot product of its row with C; softmax turns scores into probabilities.');
    const ctr = el('div', { class: 'controls' }, host), wrap = el('div', { style: 'display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start' }, host), box = el('div', { style: 'flex:0 0 300px' }, wrap), bars = el('div', { style: 'flex:1;min-width:260px' }, wrap), note = U.out(host);
    let K = 3, c = [0.8, 0.4];
    const LAB = { 2: ['negative', 'positive'], 3: ['entailment', 'neutral', 'contradiction'] };
    const ROWS = { 2: [[-1.2, 0.3], [1.2, 0.3]], 3: [[1.3, 0.2], [-0.3, 1.2], [-1, -1]] };
    const COL = [C.green, C.gold, C.red];
    Book.select(ctr, 'labels:', [{ value: 3, label: 'K = 3 (MNLI)' }, { value: 2, label: 'K = 2 (SST-2)' }], 3, function (v) { K = +v; draw(); });
    const S = 120, s = 50;
    function draw() {
      box.innerHTML = ''; const svg = U.svg(box, 2 * S, 2 * S, 240);
      Book.svg('line', { x1: 0, x2: 2 * S, y1: S, y2: S, stroke: 'var(--line)' }, svg); Book.svg('line', { y1: 0, y2: 2 * S, x1: S, x2: S, stroke: 'var(--line)' }, svg);
      ROWS[K].forEach(function (w, i) { U.arrow(svg, S, S, S + w[0] * s, S - w[1] * s, { color: COL[K === 2 ? i * 2 : i], w: 2.4 }); U.text(svg, S + w[0] * s * 1.18, S - w[1] * s * 1.18 + 4, LAB[K][i], { s: 11, c: COL[K === 2 ? i * 2 : i], b: true }); });
      const dot = Book.svg('circle', { cx: S + c[0] * s, cy: S - c[1] * s, r: 8, fill: 'var(--ink)', style: 'cursor:grab' }, svg);
      U.text(svg, S + c[0] * s + 14, S - c[1] * s - 8, 'C', { s: 13, b: true });
      let drag = false;
      const pt = function (e) { const r = svg.getBoundingClientRect(), t = e.touches ? e.touches[0] : e; return [((t.clientX - r.left) / r.width * 2 * S - S) / s, -((t.clientY - r.top) / r.height * 2 * S - S) / s]; };
      dot.addEventListener('pointerdown', function (e) { drag = true; dot.setPointerCapture(e.pointerId); });
      dot.addEventListener('pointermove', function (e) { if (!drag) return; const p = pt(e); c = [Math.max(-2.3, Math.min(2.3, p[0])), Math.max(-2.3, Math.min(2.3, p[1]))]; draw(); });
      dot.addEventListener('pointerup', function () { drag = false; });
      svg.addEventListener('click', function (e) { if (e.target === dot) return; c = pt(e); draw(); });
      const sc = ROWS[K].map(function (w) { return w[0] * c[0] + w[1] * c[1]; }), p = BT.softmax(sc);
      bars.innerHTML = '';
      U.table(bars, ['label', 'score C·W_k', 'P'], LAB[K].map(function (l, i) { return ['<b style="color:' + COL[K === 2 ? i * 2 : i] + '">' + l + '</b>', U.f(sc[i]), U.pct(p[i], 1)]; }));
      U.hbars(el('div', null, bars), LAB[K].map(function (l, i) { return { label: l, value: p[i], note: U.pct(p[i], 1), color: COL[K === 2 ? i * 2 : i] }; }), { width: 360, lw: 100, max: 1, rowH: 22 });
      note.innerHTML = 'C = (' + U.f(c[0]) + ', ' + U.f(c[1]) + '). C points most like the row of “' + LAB[K][p.indexOf(Math.max.apply(null, p))] + '”. Fine-tuning moves both: the rows of W and, through all of BERT’s weights, where C lands for each input. In BERT-Base W is K × 768.';
    }
    draw();
  };

  // Ch. 40: live fine-tuning, pre-trained vs from scratch
  W.liveFinetune = function (host) {
    Book.head(host, 'Fine-tune: pre-trained toy vs from scratch', 'Both models get the same new classifier and the same 64 labelled reviews (adjectives: good, great, lovely / bad, awful, dull). Then both are tested on 200 reviews with six other adjectives that never had a label.');
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), res = el('div', null, host), note = U.out(host);
    let seed = 1, lr = 1e-3, ep = 8, job = null;
    Book.select(ctr, 'seed:', [1, 2, 3, 4, 5], seed, function (v) { seed = +v; });
    Book.select(ctr, 'learning rate:', [{ value: 3e-4, label: '3e-4' }, { value: 1e-3, label: '1e-3' }, { value: 3e-3, label: '3e-3' }], lr, function (v) { lr = +v; });
    Book.slider(ctr, 'epochs', 2, 16, 1, ep, function (v) { ep = v; });
    const go = Book.button(ctr, '▶ Fine-tune both', run);
    const train = TW.sentiment(64, 11, 'train'), test = TW.sentiment(200, 12, 'test'), seen = TW.sentiment(200, 13, 'train');
    function run() {
      if (job) job.stop(); go.disabled = true;
      const mp = TB.copy('base'), ms = TB.fresh({ init: (window.BR && BR.init) || 0.02, seed: 5 }); mp.addHead('cls', 2, seed); ms.addHead('cls', 2, seed);
      const tp = FT.trainer(mp, 'cls', train, { lr: lr, epochs: ep, batch: 8, seed: seed }), ts = FT.trainer(ms, 'cls', train, { lr: lr, epochs: ep, batch: 8, seed: seed });
      job = U.run(function () { const a = tp.next(), b = ts.next(); return a || b; }, function () { draw(tp, ts); }, function () {
        job = null; go.disabled = false; draw(tp, ts);
        const r = [[mp, 'pre-trained toy BERT'], [ms, 'from scratch']].map(function (q) { return { n: q[1], u: FT.accuracy(q[0], test), s: FT.accuracy(q[0], seen) }; });
        res.innerHTML = '';
        U.hbars(el('div', null, res), [{ label: 'pre-trained, unseen adj.', value: r[0].u, note: U.pct(r[0].u, 1), color: 'var(--accent)', bold: true }, { label: 'scratch, unseen adj.', value: r[1].u, note: U.pct(r[1].u, 1), color: C.grey, bold: true }, { label: 'pre-trained, training adj.', value: r[0].s, note: U.pct(r[0].s, 1), color: U.rgba('#1f7a7a', 0.55) }, { label: 'scratch, training adj.', value: r[1].s, note: U.pct(r[1].s, 1), color: U.rgba('#718096', 0.55) }], { width: 620, lw: 190, max: 1, ref: 0.5, rowH: 24 });
        note.innerHTML = 'Toy result for seed ' + seed + '. Dashed line: chance (50%). The scratch model can learn the six labelled adjectives but knows nothing about the others; the pre-trained one brings what masked-LM training taught it.';
      });
    }
    function sm(l) { const o = []; let s = null; l.forEach(function (v, i) { s = s == null ? v : 0.8 * s + 0.2 * v; o.push([i + 1, s]); }); return o; }
    function draw(tp, ts) { U.lines(ch, [{ points: sm(tp.losses), color: 'var(--accent)', name: 'pre-trained' }, { points: sm(ts.losses), color: C.grey, name: 'from scratch' }], { xlabel: 'fine-tuning step (batch 8)', ylabel: 'training loss', ymin: 0, height: 200 }); }
    note.innerHTML = 'Press the button: about ' + Math.ceil(64 / 8) * ep + ' steps each, a few seconds.';
  };

  // Ch. 41: a small hyperparameter grid on the toy
  W.gridSearch = function (host) {
    Book.head(host, 'A small grid search, on the toy', 'Fine-tune the pre-trained toy for every learning rate × epochs pair, score each on a toy Dev set (unseen adjectives), and keep the best. Change the seed to see how much a small dataset wobbles.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    const LR = [3e-4, 1e-3, 3e-3], EP = [2, 4, 8]; let seed = 1, n = 32, job = null;
    Book.select(ctr, 'seed:', [1, 2, 3], seed, function (v) { seed = +v; });
    Book.select(ctr, 'labelled examples:', [16, 32, 64], n, function (v) { n = +v; });
    const go = Book.button(ctr, '▶ Run the 9 fine-tunings', run);
    const dev = TW.sentiment(120, 31, 'test');
    function run() {
      if (job) job.stop(); go.disabled = true; const train = TW.sentiment(n, 30 + seed, 'train'), R = {}; let cell = 0, t = null, m = null;
      job = U.run(function () {
        if (!t) { if (cell >= 9) return false; m = TB.copy('base'); m.addHead('cls', 2, seed); t = FT.trainer(m, 'cls', train, { lr: LR[cell % 3], epochs: EP[Math.floor(cell / 3)], batch: 8, seed: seed }); }
        if (!t.next()) { R[cell] = FT.accuracy(m, dev); cell++; t = null; }
        return true;
      }, function () { draw(R); }, function () { job = null; go.disabled = false; draw(R, true); });
    }
    function draw(R, done) {
      out.innerHTML = ''; let best = -1, bk = -1; Object.keys(R).forEach(function (k) { if (R[k] > best) { best = R[k]; bk = +k; } });
      U.table(out, ['epochs \\ lr'].concat(LR.map(function (l) { return l.toExponential(0); })), EP.map(function (e, r) { return ['<b>' + e + '</b>'].concat(LR.map(function (_, c) { const k = r * 3 + c, v = R[k]; return v == null ? '…' : '<span style="padding:2px 6px;border-radius:4px;background:' + U.rgba('#1f7a7a', Math.max(0.05, (v - 0.4) * 1.5)) + (k === bk && done ? ';outline:2px solid ' + C.red : '') + '">' + U.pct(v, 1) + '</span>'; })); }));
      note.innerHTML = done ? 'Best on Dev: ' + U.pct(best, 1) + ' (red outline). Toy model, toy Dev set; the paper’s grid is batch {16, 32} × lr {5e-5, 3e-5, 2e-5} × epochs {2, 3, 4} [App. A.3].' : 'Running…';
    }
    note.innerHTML = 'Press the button (each cell is one short fine-tuning).';
  };

  // Ch. 42: Table 1 (GLUE)
  const GLUE = {
    tasks: ['MNLI-m', 'MNLI-mm', 'QQP', 'QNLI', 'SST-2', 'CoLA', 'STS-B', 'MRPC', 'RTE', 'Average'],
    size: ['392k', '392k', '363k', '108k', '67k', '8.5k', '5.7k', '3.5k', '2.5k', '–'],
    rows: [
      ['Pre-OpenAI SOTA', [80.6, 80.1, 66.1, 82.3, 93.2, 35.0, 81.0, 86.0, 61.7, 74.0]],
      ['BiLSTM+ELMo+Attn', [76.4, 76.1, 64.8, 79.8, 90.4, 36.0, 73.3, 84.9, 56.8, 71.0]],
      ['OpenAI GPT', [82.1, 81.4, 70.3, 87.4, 91.3, 45.4, 80.0, 82.3, 56.0, 75.1]],
      ['BERT-Base', [84.6, 83.4, 71.2, 90.5, 93.5, 52.1, 85.8, 88.9, 66.4, 79.6]],
      ['BERT-Large', [86.7, 85.9, 72.1, 92.7, 94.9, 60.5, 86.5, 89.3, 70.1, 82.1]]
    ]
  };
  W.glueTable = function (host) {
    Book.head(host, 'Table 1: GLUE test results', 'Scores from the GLUE evaluation server, as printed in the paper (F1 for QQP and MRPC, Spearman for STS-B, Matthews correlation for CoLA, accuracy elsewhere). Pick a task for the bar chart, or switch to the gain over OpenAI GPT.');
    const ctr = el('div', { class: 'controls' }, host), tb = el('div', null, host), ch = el('div', null, host), note = U.out(host);
    let t = 9, view = 'raw';
    Book.select(ctr, 'task:', GLUE.tasks.map(function (x, i) { return { value: i, label: x + ' (' + GLUE.size[i] + ')' }; }), t, function (v) { t = +v; draw(); });
    Book.select(ctr, 'show:', [{ value: 'raw', label: 'scores' }, { value: 'gpt', label: 'gain over OpenAI GPT' }], view, function (v) { view = v; draw(); });
    function draw() {
      tb.innerHTML = ''; ch.innerHTML = '';
      const gpt = GLUE.rows[2][1];
      U.table(tb, ['System'].concat(GLUE.tasks.map(function (x, i) { return x + '<br><small>' + GLUE.size[i] + '</small>'; })), GLUE.rows.map(function (r) {
        return { cls: r[0] === 'BERT-Large' ? 'hi' : '', cells: ['<b>' + r[0] + '</b>'].concat(r[1].map(function (v, i) { const best = Math.max.apply(null, GLUE.rows.map(function (q) { return q[1][i]; })); const d = v - gpt[i]; return (v === best ? '<b>' : '') + (view === 'gpt' && r[0].indexOf('BERT') === 0 ? (d >= 0 ? '+' : '') + d.toFixed(1) : v.toFixed(1)) + (v === best ? '</b>' : ''); })) };
      }));
      const rows = GLUE.rows.map(function (r, i) { const v = view === 'gpt' ? r[1][t] - gpt[t] : r[1][t]; return { label: r[0], value: view === 'gpt' ? Math.max(0, v) : v, note: view === 'gpt' ? (v >= 0 ? '+' : '') + v.toFixed(1) : r[1][t].toFixed(1), color: i >= 3 ? 'var(--accent)' : C.grey }; });
      U.hbars(el('div', null, ch), rows, { width: 600, lw: 160, min: view === 'gpt' ? 0 : Math.min.apply(null, GLUE.rows.map(function (r) { return r[1][t]; })) - 5, rowH: 24 });
      note.innerHTML = 'Paper’s numbers [Table 1]. ' + GLUE.tasks[t] + ': BERT-Large ' + GLUE.rows[4][1][t].toFixed(1) + ' vs OpenAI GPT ' + gpt[t].toFixed(1) + ' (' + (GLUE.rows[4][1][t] - gpt[t] >= 0 ? '+' : '') + (GLUE.rows[4][1][t] - gpt[t]).toFixed(1) + '). The bars start ' + (view === 'gpt' ? 'at 0 (no gain)' : 'a little below the lowest score, to show the gaps') + '. Average excludes WNLI.';
    }
    draw();
  };

  // Ch. 43: span scoring on the stored QA toy
  W.spanScorer = function (host) {
    Book.head(host, 'Find the answer span', 'The toy BERT fine-tuned on Tiny World questions. Pick a question (or type your own, with the passage after “|”). Top: P_start and P_end over the passage tokens. Bottom: the score S·Tᵢ + E·Tⱼ of every span with j ≥ i, best span outlined.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    const qs = TW.qaSet(12, 404), gold = {}, right = {};
    qs.forEach(function (x) { const k = x.q + ' | ' + x.passage; gold[k] = x.ans; right[k] = FT.em(FT.answer(TB.model('qa'), TW.qaBuild(x.q, x.passage, x.ans)).text, x.ans) ? 1 : 0; });
    const items = Object.keys(gold).sort(function (a, b) { return right[b] - right[a]; });  // questions the toy gets right first; the ones it gets wrong are kept
    const pk = TB.picker(ctr, items, items[0], draw, 'question | passage:');
    function draw(text) {
      out.innerHTML = ''; note.innerHTML = '';
      const parts = String(text).split('|'); if (parts.length < 2) { note.innerHTML = 'Write “question | passage”.'; return; }
      const ex = TW.qaBuild(parts[0].trim(), parts[1].trim(), gold[text] || ''); if (TB.err(note, ex.toks)) return;
      const m = TB.model('qa'), lg = FT.spanLogits(m, ex), from = ex.off, to = ex.toks.length - 2;
      const P = { s: BT.softmax(lg.start.slice(from, to + 1)), e: BT.softmax(lg.end.slice(from, to + 1)) }, words = ex.toks.slice(from, to + 1);
      const b = FT.bestSpan(lg, from, to, 10), ans = TW.detok(ex.toks.slice(b.i, b.j + 1));
      U.alphaBars(el('div', null, out), words, P.s, { color: C.green, cw: 46, h: 70, fmt: function (q) { return q >= 0.01 ? (100 * q).toFixed(0) : ''; } });
      U.alphaBars(el('div', null, out), words, P.e, { color: C.red, cw: 46, h: 70, fmt: function (q) { return q >= 0.01 ? (100 * q).toFixed(0) : ''; } });
      const n = words.length, A = [], mx = b.score, mn = Math.min.apply(null, lg.start.slice(from, to + 1)) + Math.min.apply(null, lg.end.slice(from, to + 1));
      for (let i = 0; i < n; i++) { const row = []; for (let j = 0; j < n; j++) row.push(j < i || j - i >= 10 ? 0 : (lg.start[from + i] + lg.end[from + j] - mn) / (mx - mn + 1e-9)); A.push(row); }
      el('div', { text: 'span scores: row = start token i, column = end token j', style: 'font:600 12px var(--font-ui);margin-top:8px' }, out);
      U.heatmap(out, A, words, words, { gray: false, cell: 20, hi: { i: b.i - from, j: b.j - from } });
      const g = gold[text];
      note.innerHTML = 'Answer: <b>' + U.esc(ans) + '</b> (score ' + U.f(b.score) + ')' + (g ? ' · gold: <b>' + U.esc(g) + '</b> · EM ' + FT.em(ans, g) + ', F1 ' + U.f(FT.f1(ans, g)) : '') + '. Green bars: start probabilities (%), red: end. Toy model; at most 10-token spans here (30 in run_squad.py).' + (window.BR && BR.qaStored ? ' On 300 held-out toy questions it scores EM ' + U.f(BR.qaStored.em, 1) + ', F1 ' + U.f(BR.qaStored.f1, 1) + ', so later examples in the list include some it gets wrong.' : '');
    }
    pk.go();
  };

  function simpleTable(host, title, desc, head, rows, col, hiRows, note2) {
    Book.head(host, title, desc);
    const ctr = el('div', { class: 'controls' }, host), tb = el('div', null, host), ch = el('div', null, host), note = U.out(host);
    let c = col;
    const cols = head.slice(1).map(function (h, i) { return { value: i, label: h.replace(/<[^>]+>/g, ' ') }; });
    Book.select(ctr, 'bars for:', cols, c, function (v) { c = +v; draw(); });
    function draw() {
      tb.innerHTML = ''; ch.innerHTML = '';
      U.table(tb, head, rows.map(function (r) { return { cls: hiRows.indexOf(r[0]) >= 0 ? 'hi' : '', cells: ['<b>' + r[0] + '</b>'].concat(r[1].map(function (v) { return v == null ? '–' : v.toFixed(1); })) }; }));
      const vals = rows.filter(function (r) { return r[1][c] != null; });
      const lo = Math.min.apply(null, vals.map(function (r) { return r[1][c]; }));
      U.hbars(el('div', null, ch), vals.map(function (r) { return { label: r[0], value: r[1][c], note: r[1][c].toFixed(1), color: hiRows.indexOf(r[0]) >= 0 ? 'var(--accent)' : /Human|Expert|annotation/.test(r[0]) ? C.gold : C.grey }; }), { width: 620, lw: 200, min: Math.max(0, lo - 8), rowH: 22 });
      note.innerHTML = note2;
    }
    draw();
  }
  // Ch. 43: Table 2 (SQuAD 1.1)
  W.squadTable = function (host) {
    simpleTable(host, 'Table 2: SQuAD v1.1', 'Exact match (EM) and F1 on Dev and Test, as printed in the paper. Leaderboard rows are from 10 December 2018; “–” means not reported.',
      ['System', 'Dev EM', 'Dev F1', 'Test EM', 'Test F1'],
      [['Human', [null, null, 82.3, 91.2]], ['#1 Ensemble – nlnet', [null, null, 86.0, 91.7]], ['#2 Ensemble – QANet', [null, null, 84.5, 90.5]], ['BiDAF+ELMo (single)', [null, 85.6, null, 85.8]], ['R.M. Reader (ensemble)', [81.2, 87.9, 82.3, 88.5]], ['BERT-Base (single)', [80.8, 88.5, null, null]], ['BERT-Large (single)', [84.1, 90.9, null, null]], ['BERT-Large (ensemble)', [85.8, 91.8, null, null]], ['BERT-Large (sgl.+TriviaQA)', [84.2, 91.1, 85.1, 91.8]], ['BERT-Large (ens.+TriviaQA)', [86.2, 92.2, 87.4, 93.2]]],
      3, ['BERT-Large (sgl.+TriviaQA)', 'BERT-Large (ens.+TriviaQA)', 'BERT-Base (single)', 'BERT-Large (single)', 'BERT-Large (ensemble)'],
      'Paper’s numbers [Table 2]. Best Test F1: BERT ensemble + TriviaQA 93.2 vs the top leaderboard ensemble 91.7 (+1.5); single 91.8 vs 90.5 (+1.3) [§4.2]. Pick “Dev F1” to compare BERT rows without TriviaQA.');
  };
  // Ch. 44: Table 3 (SQuAD 2.0)
  W.squad2Table = function (host) {
    simpleTable(host, 'Table 3: SQuAD v2.0', 'EM and F1 as printed in the paper; the rows other than BERT are the top leaderboard and published systems of 10 December 2018, none using BERT.',
      ['System', 'Dev EM', 'Dev F1', 'Test EM', 'Test F1'],
      [['Human', [86.3, 89.0, 86.9, 89.5]], ['#1 Single – MIR-MRC (F-Net)', [null, null, 74.8, 78.0]], ['#2 Single – nlnet', [null, null, 74.2, 77.1]], ['unet (ensemble)', [null, null, 71.4, 74.9]], ['SLQA+ (single)', [null, 71.4, null, 74.4]], ['BERT-Large (single)', [78.7, 81.9, 80.0, 83.1]]],
      3, ['BERT-Large (single)'], 'Paper’s numbers [Table 3]. BERT-Large single 83.1 Test F1, +5.1 over the best previous system (78.0) [§4.3], still 6.4 below humans.');
  };
  // Ch. 45: Table 4 (SWAG)
  W.swagTable = function (host) {
    simpleTable(host, 'Table 4: SWAG', 'Accuracy on Dev and Test as printed in the paper. “Human” rows are measured with the SWAG paper’s protocol.',
      ['System', 'Dev', 'Test'],
      [['ESIM+GloVe', [51.9, 52.7]], ['ESIM+ELMo', [59.1, 59.2]], ['OpenAI GPT', [null, 78.0]], ['BERT-Base', [81.6, null]], ['BERT-Large', [86.6, 86.3]], ['Human (expert)', [null, 85.0]], ['Human (5 annotations)', [null, 88.0]]],
      1, ['BERT-Base', 'BERT-Large'], 'Paper’s numbers [Table 4]. BERT-Large Test 86.3: +27.1 over ESIM+ELMo (59.2), +8.3 over OpenAI GPT (78.0), and above one expert human (85.0) [§4.4].');
  };

  // Ch. 44: the no-answer threshold on a toy Dev set
  W.nullThreshold = function (host) {
    Book.head(host, 'The no-answer threshold τ', 'A toy BERT fine-tuned on Tiny World questions where one in three asks about an animal that is not in the passage (answer: the [CLS] span). For each Dev question, compare the best real span’s score ŝ with the null score s_null = S·C + E·C. Answer only if ŝ > s_null + τ.');
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), tb = el('div', null, host), note = U.out(host);
    let tau = 0, data = null;
    Book.slider(ctr, 'τ', -6, 6, 0.25, tau, function (v) { tau = v; draw(); }, function (v) { return U.f(v); });
    Book.button(ctr, 'best τ on Dev', function () { let best = -1, bt = 0; for (let t = -6; t <= 6.001; t += 0.25) { const s = score(t); if (s.f1 > best) { best = s.f1; bt = t; } } tau = bt; sl.value = bt; sl.dispatchEvent(new Event('input')); });
    const sl = ctr.querySelector('input[type=range]');
    function prep() {
      if (data) return data; const m = TB.model('qa2');
      data = TW.qaSet2(150, 505).map(function (ex) {
        const lg = FT.spanLogits(m, ex), b = FT.bestSpan(lg, ex.off, ex.toks.length - 2, 10);
        return { ex: ex, diff: b.score - (lg.start[0] + lg.end[0]), ans: TW.detok(ex.toks.slice(b.i, b.j + 1)) };
      }); return data;
    }
    function score(t) {
      let em = 0, f1 = 0, hasN = 0, hasF = 0, noN = 0, noOk = 0;
      prep().forEach(function (d) { const pred = d.diff > t ? d.ans : ''; const e = FT.em(pred, d.ex.ans), f = FT.f1(pred, d.ex.ans); em += e; f1 += f; if (d.ex.ans) { hasN++; hasF += f; } else { noN++; noOk += e; } });
      const n = data.length; return { em: 100 * em / n, f1: 100 * f1 / n, has: 100 * hasF / hasN, no: 100 * noOk / noN };
    }
    function draw() {
      const D = prep(), s = score(tau); ch.innerHTML = ''; tb.innerHTML = '';
      const svg = U.svg(ch, 640, 120, 360), lo = -12, hi = 12, X = function (v) { return 20 + 600 * (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo); };
      Book.svg('line', { x1: X(tau), x2: X(tau), y1: 5, y2: 100, stroke: C.red, 'stroke-width': 2 }, svg); U.text(svg, X(tau), 115, 'τ = ' + U.f(tau), { s: 11, c: C.red, b: true });
      D.forEach(function (d, i) { Book.svg('circle', { cx: X(d.diff), cy: 15 + (i % 9) * 9 + (d.ex.ans ? 0 : 2), r: 3.6, fill: d.ex.ans ? C.green : C.purple, opacity: 0.8 }, svg); });
      U.text(svg, 22, 112, 'ŝ − s_null →', { a: 'start', s: 11 });
      U.table(tb, ['', 'overall EM', 'overall F1', 'answerable F1', 'unanswerable correct'], [['τ = ' + U.f(tau), U.f(s.em, 1), U.f(s.f1, 1), U.f(s.has, 1), U.f(s.no, 1) + '%']]);
      note.innerHTML = 'Dots: 150 toy Dev questions; <span style="color:' + C.green + '">●</span> answerable, <span style="color:' + C.purple + '">●</span> unanswerable. Right of the red line, the model answers; left, it says “no answer”. Toy model and data; the paper tunes τ on the real Dev set [§4.3].';
    }
    draw();
  };

  // Ch. 45: SWAG-style scoring of four endings
  W.swagScorer = function (host) {
    Book.head(host, 'Four endings, one softmax', 'One context, four candidate continuations. Each “[CLS] context [SEP] ending [SEP]” is run through the toy BERT; its score here is the NSP head’s IsNext logit (a stand-in for a fine-tuned vector V). Softmax over the four gives the choice.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    const SETS = [
      ['the dog barks .', ['it eats the bone .', 'the film was dull .', 'the park was bad and ann was upset .', 'the book was very good .']],
      ['the duck can swim .', ['it sleeps in the pond .', 'the game was very fun .', 'tom was happy because the park was nice .', 'the park was poor .']],
      ['sam was upset because the food was nasty .', ['the film was very awful .', 'the cow moos .', 'it can fly .', 'the cat eats the fish .']]
    ];
    let k = 0;
    Book.select(ctr, 'context:', SETS.map(function (s, i) { return { value: i, label: s[0] }; }), 0, function (v) { k = +v; draw(); });
    function draw() {
      out.innerHTML = ''; const m = TB.model('base'), S = SETS[k];
      const sc = S[1].map(function (e) { const x = TB.input(S[0], e), tp = new BT.Tape(false), X = m.encode(tp, x.ids, x.segs, { drop: 0 }).X, L = m.nspLogits(tp, X); return L.v[0] - L.v[1]; });
      const p = BT.softmax(sc);
      U.hbars(el('div', null, out), S[1].map(function (e, i) { return { label: e, value: p[i], note: U.pct(p[i], 1) + ' (score ' + U.f(sc[i]) + ')', color: i === 0 ? C.green : C.grey }; }), { width: 640, lw: 250, max: 1, rowH: 24 });
      note.innerHTML = 'Toy model, not fine-tuned on SWAG: the score is the toy’s IsNext − NotNext logit difference. The first ending (green) is the one the toy world makes plausible. BERT on SWAG learns a new vector V instead [§4.4].';
    }
    draw();
  };
})();
