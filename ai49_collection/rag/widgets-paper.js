/* Part IV and V widgets: every table of the paper (paper-data.js, window.PD), the hot-swap experiment, FEVER retrieval overlap,
   Figure 3 against the toy's K sweep, limits seen on the toy, later work and a recall quiz. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, PD = window.PD, RG = window.RG, WK = window.WK;
  const C = W.C;
  const v = function (x) { return x == null ? '—' : U.f(x, 1); };

  W.t7Data = function (host) {
    Book.head(host, 'The eight datasets', 'Instances per split (Table 7, Appendix I). Choose a split to compare sizes. * = a hidden subset of this data is used for evaluation (Table 7’s footnote).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host); let s = 1;
    Book.select(ctr, 'split', [{ value: 1, label: 'train' }, { value: 2, label: 'dev' }, { value: 3, label: 'test' }], s, function (x) { s = +x; draw(); });
    function draw() {
      const rows = PD.t7.map(function (r) { const n = typeof r[s] === 'number' ? r[s] : parseInt(r[s], 10); return { label: r[0], value: n, text: U.int(n) + (typeof r[s] === 'string' ? '*' : ''), color: /FEVER/.test(r[0]) ? C.prior : /Jeopardy|MARCO/.test(r[0]) ? C.tok : C.seq }; });
      U.hbars(box, rows, { min: 0, lw: 200 });
    }
    draw();
  };

  W.t1Chart = function (host) {
    Book.head(host, 'Open-domain QA, test exact match', 'Table 1. Pick a dataset. Closed-book models in orange, retrieve-and-extract in grey, RAG in blue. TriviaQA has two test sets: the standard open-domain one and the TQA-Wiki one T5 used; “—” = not reported.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let k = 0;
    Book.select(ctr, 'dataset', PD.t1cols.map(function (c, i) { return { value: i, label: c }; }), 0, function (x) { k = +x; draw(); });
    function draw() {
      U.hbars(box, PD.t1.map(function (r) { return { label: r[1], value: r[2][k], text: v(r[2][k]), color: r[0] === 'RAG' ? C.seq : r[0] === 'Closed book' ? C.closed : C.prior, bold: r[0] === 'RAG' }; }), { min: 0, max: 75, lw: 130, ticks: [0, 25, 50, 75] });
      const best = PD.t1.filter(function (r) { return r[2][k] != null; }).sort(function (a, b) { return b[2][k] - a[2][k]; });
      note.innerHTML = 'Best on ' + PD.t1cols[k] + ': <b>' + best[0][1] + '</b> (' + v(best[0][2][k]) + ')' + (best[1] ? ', ahead of ' + best[1][1] + ' (' + v(best[1][2][k]) + ').' : '.') + (k === 1 ? ' On the standard TriviaQA test set DPR’s extractive system stays ahead; the paper claims the state of the art for TriviaQA only on the T5-comparable split.' : '');
    }
    draw();
  };

  W.t2Chart = function (host) {
    Book.head(host, 'Generation and classification, test scores', 'Table 2. Pick a column. SotA systems marked * use gold context or evidence that RAG does not get. For FEVER one number is given for both RAG models, because a one-token label makes them identical.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let k = 0;
    Book.select(ctr, 'column', PD.t2cols.map(function (c, i) { return { value: i, label: c }; }), 0, function (x) { k = +x; draw(); });
    function draw() {
      U.hbars(box, PD.t2.map(function (r) { return { label: r[0], value: r[1][k], text: r[1][k] == null ? '—' : U.f(r[1][k], 1) + (r[2] && r[2][k] ? '*' : ''), color: r[0] === 'BART' ? C.closed : r[0] === 'SotA' ? C.prior : r[0] === 'RAG-Token' ? C.tok : C.seq }; }), { min: 0, max: 100, lw: 130, ticks: [0, 50, 100] });
      const b = PD.t2[1][1][k], t = PD.t2[2][1][k], s = PD.t2[3][1][k];
      note.innerHTML = 'Against BART: RAG-Token ' + (t - b >= 0 ? '+' : '') + U.f(t - b, 1) + ', RAG-Sequence ' + (s - b >= 0 ? '+' : '') + U.f(s - b, 1) + '.' + (k === 0 ? ' On Jeopardy BLEU-1, RAG-Sequence is below BART; on Q-BLEU-1, the metric the paper prefers for questions, both beat it.' : '');
    }
    draw();
  };

  W.t3Examples = function (host) {
    Book.head(host, 'Four inputs, three models', 'Table 3. “?” marks a generation the paper judges factually incorrect, “*” partially correct. Pick an input.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host); let k = 0;
    Book.select(ctr, 'input', PD.t3.map(function (t, i) { return { value: i, label: t[0] + ': ' + t[1] }; }), 0, function (x) { k = +x; draw(); });
    function draw() {
      const t = PD.t3[k]; box.innerHTML = '';
      U.table(box, ['model', 'generation', 'judgement'], t[2].map(function (r) { return [r[0], U.esc(r[1]), r[2] === '?' ? '<span class="bad">? factually incorrect</span>' : r[2] === '*' ? '* partially correct' : '']; }));
    }
    draw();
  };

  W.t4Bars = function (host) {
    Book.head(host, 'Human judgements, BART against RAG-Token', 'Table 4: annotators compared ' + PD.t4pairs + ' pairs of Jeopardy questions written by BART and by RAG-Token, for factuality and for specificity.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let k = 1;
    Book.select(ctr, 'criterion', [{ value: 1, label: 'factuality' }, { value: 2, label: 'specificity' }], k, function (x) { k = +x; draw(); });
    function draw() {
      U.hbars(box, PD.t4.map(function (r) { return { label: r[0], value: r[k], text: U.f(r[k], 1) + '%', color: r[0] === 'RAG better' ? C.tok : r[0] === 'BART better' ? C.closed : C.prior }; }), { min: 0, max: 50, lw: 120, ticks: [0, 25, 50] });
      const s = PD.t4.reduce(function (a, r) { return a + r[k]; }, 0);
      note.innerHTML = 'The five rows add up to ' + U.f(s, 1) + '%. ' + (k === 1 ? 'The text of §4.3 says both were factual “in a further 17%” of cases; the table’s “both good” row says ' + PD.t4[2][1] + '% (17.7% is the “both poor” row). The table is the primary source here.' : 'RAG-Token is judged more specific in ' + PD.t4[1][2] + '% of pairs, BART in ' + PD.t4[0][2] + '%.');
    }
    draw();
  };

  W.t5Bars = function (host) {
    Book.head(host, 'Distinct tri-grams', 'Table 5: distinct tri-grams ÷ all tri-grams over a model’s generations. Low values mean the model repeats itself across outputs. Pick a task.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host); let k = 2;
    Book.select(ctr, 'task', [{ value: 1, label: 'MS-MARCO' }, { value: 2, label: 'Jeopardy question generation' }], k, function (x) { k = +x; draw(); });
    function draw() { U.hbars(box, PD.t5.map(function (r) { return { label: r[0], value: r[k], text: U.f(r[k], 1) + '%', color: r[0] === 'Gold' ? C.prior : r[0] === 'BART' ? C.closed : r[0] === 'RAG-Token' ? C.tok : C.seq }; }), { min: 0, max: 100, lw: 120, ticks: [0, 50, 100] }); }
    draw();
  };

  W.t6Chart = function (host) {
    Book.head(host, 'Retrieval ablations, dev set', 'Table 6. BM25 = word-overlap retrieval with its scores as logits; Frozen = the DPR retriever not fine-tuned; plain = the full model with a trained question encoder. Pick a column.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let k = 0;
    Book.select(ctr, 'column', PD.t6cols.map(function (c, i) { return { value: i, label: c }; }), 0, function (x) { k = +x; draw(); });
    function draw() {
      U.hbars(box, PD.t6.map(function (r) { return { label: r[0], value: r[1][k], text: U.f(r[1][k], 1), color: /BM25/.test(r[0]) ? C.bm : /Frozen/.test(r[0]) ? C.prior : /Token/.test(r[0]) ? C.tok : C.seq }; }), { min: 0, max: 100, lw: 170, ticks: [0, 50, 100] });
      const g = function (n) { return PD.t6.filter(function (r) { return r[0] === n; })[0][1][k]; };
      note.innerHTML = 'Learned minus frozen: Token ' + U.f(g('RAG-Token') - g('RAG-Token-Frozen'), 1) + ', Sequence ' + U.f(g('RAG-Sequence') - g('RAG-Sequence-Frozen'), 1) + '. Learned minus BM25: Token ' + U.f(g('RAG-Token') - g('RAG-Token-BM25'), 1) + ', Sequence ' + U.f(g('RAG-Sequence') - g('RAG-Sequence-BM25'), 1) + '.' + (k >= 8 ? ' FEVER: one number per retriever, shared by both models; BM25 is best.' : '') + (k === 6 || k === 7 ? ' MS-MARCO dev scores are not comparable with the test scores of Table 2.' : '');
    }
    draw();
  };

  W.swapMatrix = function (host) {
    Book.head(host, 'Swap the index, update the answers', '§4.5: 82 world leaders who changed between December 2016 and December 2018, asked “Who is {position}?”. The same NQ RAG model answers with a 2016 or a 2018 Wikipedia index. Left: the paper. Right: the same experiment on the toy, where every town’s mayor changes (toy).');
    const box = el('div', { style: 'display:flex;flex-wrap:wrap;gap:16px' }, host), note = U.note(host, ''), S = PD.swap;
    const grid = function (title, cells, lab) {
      const d = el('div', { style: 'flex:1;min-width:240px' }, box); el('div', { html: '<b>' + title + '</b>', style: 'font:13px var(--font-ui);margin-bottom:4px' }, d);
      U.table(d, ['', lab[0], lab[1]], [[lab[2], cells[0], cells[1]], [lab[3], cells[2], cells[3]]]);
    };
    const pc = function (x) { return '<b>' + x + '%</b>'; };
    grid('paper (' + S.leaders + ' leaders)', [pc(S.oldOld), pc(S.oldIdxNewLeaders), pc(S.newIdxOldLeaders), pc(S.newNew)], ['2016 leaders', '2018 leaders', '2016 index', '2018 index']);
    const R = window.TR && window.TR.agg && window.TR.agg['qa-seq-dpr'];
    if (R && R.swap) { const s = R.swap; grid('toy RAG-Sequence (' + (window.TR.cfg.swapQs || '') + ' questions)', [pc(U.f(100 * s.oldIdxOld[0], 1)), pc(U.f(100 * s.oldIdxNew[0], 1)), pc(U.f(100 * s.newIdxOld[0], 1)), pc(U.f(100 * s.newIdxNew[0], 1))], ['old mayors', 'new mayors', 'old index', 'new index']); }
    note.innerHTML = 'Matched index and question year: high on the diagonal. Mismatched: low. Nothing was retrained between the two columns; only the index changed.';
  };

  W.feverOverlap = function (host) {
    Book.head(host, 'Does RAG retrieve FEVER’s evidence?', '§4.4: the overlap of article titles between RAG’s top retrieved documents and FEVER’s gold evidence, next to label accuracy against BART and the state of the art (Table 2). The toy row comes from the stored toy FEVER runs (toy).');
    const box = el('div', null, host), note = U.note(host, ''), F = PD.fever, t2 = PD.t2;
    const rows = [['paper', F.top1Gold + '%', F.top10Gold + '%', U.f(t2[2][1][4], 1) + ' / ' + U.f(t2[2][1][5], 1), U.f(t2[1][1][4], 1) + ' / ' + U.f(t2[1][1][5], 1)]];
    const A = window.TR && window.TR.agg;
    if (A && A['fever-rag-dpr']) { const r = A['fever-rag-dpr'], c = A['fever-closed']; rows.push(['toy (2-way only)', U.pct(r.goldTop1[0], 1), U.pct(r.goldTop10[0], 1), U.f(100 * r.test[0], 1), c ? U.f(100 * c.test[0], 1) : '—']); }
    U.table(box, ['', 'top-1 from a gold article', 'gold article in top 10', 'RAG label accuracy (3-way / 2-way)', 'BART / closed book'], rows);
    note.innerHTML = 'RAG is ' + F.within3 + ' points below the 3-way state of the art and ' + F.within2 + ' below the 2-way model, which reads the gold evidence sentence; RAG retrieves its own.';
  };

  W.fig3Compare = function (host) {
    Book.head(host, 'More documents at test time', 'Figure 3 (left) of the paper gives no table, only curves: on NQ, RAG-Sequence improves monotonically as K grows to 50, RAG-Token peaks at K = 10. The chart shows the toy’s version: exact match of the stored toy models (trained with K = 5) when K changes only at test time (toy).');
    const T = window.TR && window.TR.agg; if (!T || !T['qa-seq-dpr']) { U.note(host, 'The stored toy runs did not load.'); return; }
    const box = el('div', null, host), note = U.note(host, ''), KS = window.TR.cfg.ks;
    const pts = function (k) { return KS.map(function (K, i) { return [K, T[k].testK[i][0]]; }); };
    U.lines(box, [{ name: 'toy RAG-Sequence', color: C.seq, points: pts('qa-seq-dpr') }, { name: 'toy RAG-Token', color: C.tok, points: pts('qa-tok-dpr') }], { ymin: 0, ymax: 1, xlabel: 'K at test time', ylabel: 'test exact match', yfmt: function (y) { return U.pct(y); } });
    const best = function (k) { let b = 0; T[k].testK.forEach(function (x, i) { if (x[0] > T[k].testK[b][0]) b = i; }); return KS[b]; };
    note.innerHTML = 'Toy best K: RAG-Sequence ' + best('qa-seq-dpr') + ', RAG-Token ' + best('qa-tok-dpr') + '. Means over seeds. Tiny Wiki’s passages are short and each fact sits in one passage, so the toy cannot show the paper’s gains from K = 50.';
  };

  // ---------- Part V ----------
  W.limitsToy = function (host) {
    Book.head(host, 'Where the toy RAG goes wrong', 'Wrong test answers of the stored toy RAG-Sequence (first seed), sorted by whether the retriever found a passage with the answer. Errors with the answer retrieved are the generator’s; errors without it are the retriever’s (toy).');
    const R = window.TR && window.TR.runs && window.TR.runs['qa-seq-dpr@1']; if (!R || !L.has('qa-seq')) { U.note(host, 'The stored toy runs did not load.'); return; }
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let k = 'gen';
    const m = L.model('qa-seq'), wrong = [];
    L.T.qa.test.forEach(function (q, i) { if (!RG.em(R.predsTest[i], q.answers)) wrong.push({ q: q, pred: R.predsTest[i] }); });
    let done = false;
    Book.select(ctr, 'errors', [{ value: 'gen', label: 'answer was retrieved' }, { value: 'ret', label: 'answer not retrieved' }], k, function (x) { k = x; draw(); });
    function draw() {
      if (!done) { wrong.forEach(function (w) { w.inDocs = m.prepare(w.q.x, 5).ids.some(function (id) { return WK.hasAnswer(L.P[id], w.q.answers); }); }); done = true; }
      const sel = wrong.filter(function (w) { return (k === 'gen') === w.inDocs; });
      box.innerHTML = ''; U.table(box, ['question', 'true', 'toy RAG said'], sel.slice(0, 12).map(function (w) { return [U.esc(w.q.x), U.esc(w.q.y), '<span class="bad">' + U.esc(w.pred) + '</span>']; }));
      note.innerHTML = wrong.length + ' of ' + L.T.qa.test.length + ' test answers are wrong; ' + wrong.filter(function (w) { return w.inDocs; }).length + ' of them had the answer among the 5 retrieved passages.';
    }
    draw();
  };

  W.afterTimeline = function (host) {
    Book.head(host, 'Before and after RAG', 'Retrieval-augmented models in order of their papers. Click one to read what it changed. Lessons of this collection are linked.');
    const box = el('div', null, host), out = U.out(host);
    const T = [
      [2017, 'DrQA', 'Retrieve Wikipedia with TF-IDF, extract the answer with a neural reader.', ''],
      [2019, 'ORQA', 'Learned retriever trained through a latent passage, with inverse cloze pre-training; extractive.', ''],
      [2020, 'REALM', 'Latent retrieval inside masked language model pre-training; asynchronous index refresh.', ''],
      [2020, 'DPR', 'Dense bi-encoder trained on question-passage pairs; RAG’s retriever.', '../dpr/'],
      [2020, 'RAG', 'Generator + retriever, passage marginalised, trained end to end with a fixed index.', ''],
      [2020, 'FiD', 'Fusion-in-Decoder: the decoder attends to many passages at once instead of marginalising.', ''],
      [2021, 'RETRO', 'Retrieval from a trillion-token database inside a decoder-only language model (chunked cross-attention).', ''],
      [2022, 'Atlas', 'Retriever and generator pre-trained jointly; strong few-shot results.', ''],
      [2022, 'HyDE', 'Search with the embedding of a generated hypothetical answer.', '../hyde/'],
      [2023, 'REPLUG', 'Retrieval for a black-box language model: prepend each passage, ensemble the outputs.', ''],
      [2023, 'Self-RAG', 'The model decides when to retrieve and critiques its own generations with special tokens.', '']];
    const svg = U.svg(box, 640, 120, 520), x = function (y) { return 40 + (y - 2017) * 92; };
    U.arrow(svg, 30, 60, 625, 60, { color: 'var(--muted)', head: 6 });
    [2017, 2018, 2019, 2020, 2021, 2022, 2023].forEach(function (y) { U.text(svg, x(y), 82, String(y), { a: 'middle', s: 11, c: 'var(--muted)' }); });
    const cnt = {}, tot = {}; T.forEach(function (t) { tot[t[0]] = (tot[t[0]] || 0) + 1; });
    T.forEach(function (t, i) {
      const k = cnt[t[0]] = (cnt[t[0]] || 0) + 1, n = tot[t[0]], xx = x(t[0]) + (k - (n + 1) / 2) * 18, ty = [44, 30, 16][(k - 1) % 3];
      const c = Book.svg('circle', { cx: xx, cy: 60, r: t[1] === 'RAG' ? 7 : 5, fill: t[1] === 'RAG' ? C.seq : 'var(--muted)' }, svg); c.style.cursor = 'pointer';
      c.addEventListener('click', function () { show(i); });
      if (n > 1) Book.svg('line', { x1: xx, y1: ty + 3, x2: xx, y2: 55, stroke: 'var(--muted)', 'stroke-width': 0.6, opacity: 0.6 }, svg);
      const tx = U.text(svg, xx, ty, t[1], { a: 'middle', s: 10, b: t[1] === 'RAG' }); tx.style.cursor = 'pointer'; tx.addEventListener('click', function () { show(i); });
    });
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'system', T.map(function (t, i) { return { value: i, label: t[1] + ' (' + t[0] + ')' }; }), 4, function (vv) { show(+vv); });
    function show(i) { const t = T[i]; out.innerHTML = '<b>' + t[1] + '</b> (' + t[0] + '): ' + U.esc(t[2]) + (t[3] ? ' <a href="' + t[3] + '">Open the lesson.</a>' : ''); }
    show(4);
  };

  W.onePageQuiz = function (host) {
    Book.head(host, 'Recall the numbers', 'A self-test on the paper’s key numbers. Guess, then reveal. All are from the paper.');
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host);
    const F = [
      ['Natural Questions test exact match: RAG-Sequence vs DPR vs T5-11B', '44.5 vs 41.5 vs 34.5', 'Table 1'],
      ['Wikipedia passages in the index, and words per passage', '21 million, 100 words', '§3'],
      ['Retrieved documents during training', '5 or 10, no significant difference', '§3, §4.5'],
      ['Trainable parameters of RAG', '626 million (BART 406M + BERT-base encoders)', 'Appendix G'],
      ['NQ answers right when no retrieved document contains them', '11.8%', '§4.1'],
      ['MS-MARCO: RAG-Sequence’s gain over BART', '2.6 BLEU and 2.6 ROUGE-L', '§4.2'],
      ['Human judges: RAG more factual vs BART more factual', '42.7% vs 7.1%', 'Table 4'],
      ['Hot-swap: matched-index accuracy (2016 / 2018)', '70% / 68%', '§4.5'],
      ['Index memory on CPU, raw and compressed', '≈ 100 GB, 36 GB', 'Appendix C'],
      ['FEVER: top-1 document from a gold article', '71%', '§4.4']];
    let i = 0;
    const show = function (rev) { const f = F[i]; out.innerHTML = '<b>' + (i + 1) + '/' + F.length + '.</b> ' + U.esc(f[0]) + '?' + (rev ? '<br>→ <b>' + U.esc(f[1]) + '</b> (Paper ' + f[2] + ')' : ''); };
    Book.button(ctr, 'Reveal', function () { show(true); });
    Book.button(ctr, 'Next', function () { i = (i + 1) % F.length; show(false); });
    show(false);
  };
})();
