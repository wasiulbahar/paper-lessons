/* Part III widgets: the toy tasks, the generator's pre-training, live RAG training in the browser, and the paper's experiments
   rerun on Tiny Wiki (stored runs in toy-results.js, window.TR; models in toy-weights.js). Every number here is a toy number. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, WK = window.WK, RG = window.RG, BT = window.BT, DP = window.DP;
  const C = W.C, need = W.need, qMenu = W.qMenu, fp = W.fp;
  const TR = window.TR, A = function (c) { return TR && TR.agg[c]; };
  const pm = function (x) { return x ? U.f(100 * x[0], 1) + (x[1] ? ' ± ' + U.f(100 * x[1], 1) : '') : '—'; };
  const needTR = function (host) { if (TR && TR.agg) return true; U.note(host, 'The stored toy runs did not load.'); return false; };
  const has = function (id, q) { return WK.hasAnswer(L.P[id], q.answers); };
  const bar = function (label, x, color, bold) { return { label: label, value: x ? x[0] : null, text: pm(x), color: color, bold: bold }; };

  // ---------- the toy world and tasks ----------
  W.toyWorld = function (host) {
    Book.head(host, 'Tiny Wiki and three toy tasks', 'Lesson 21’s made-up encyclopaedia: people with a job, a home town and a birth town; towns with a river, a region and a mayor. Pick an article to see its passages and every toy example built from it (toy).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let ai = 0;
    const arts = L.W.arts.filter(function (a) { return a.entity.split !== 'train'; }).slice(0, 12).concat(L.W.arts.slice(0, 8));
    Book.select(ctr, 'article', arts.map(function (a, i) { return { value: i, label: a.title + ' (' + a.entity.kind + ', ' + a.entity.split + ')' }; }), 0, function (v) { ai = +v; draw(); });
    function draw() {
      const a = arts[ai], sp = a.entity.split, rows = [];
      L.P.filter(function (p) { return p.title === a.title; }).forEach(function (p) { rows.push(['passage ' + p.id, L.pHtml(p)]); });
      ['qa', 'jeop', 'fever'].forEach(function (t) { L.T[t][sp].filter(function (e) { return e.title === a.title; }).forEach(function (e) { rows.push([t === 'qa' ? 'question' : t === 'jeop' ? 'clue task' : 'claim', '<code>' + U.esc(e.x) + '</code> → <code>' + U.esc(e.y) + '</code>']); }); });
      box.innerHTML = ''; U.table(box, ['', 'text'], rows);
      note.innerHTML = 'Split: <b>' + sp + '</b>. Totals: ' + L.P.length + ' passages; question answering ' + L.T.qa.train.length + ' / ' + L.T.qa.dev.length + ' / ' + L.T.qa.test.length + ', clues ' + L.T.jeop.train.length + ' / ' + L.T.jeop.dev.length + ' / ' + L.T.jeop.test.length + ', claims ' + L.T.fever.train.length + ' / ' + L.T.fever.dev.length + ' / ' + L.T.fever.test.length + ' (train / dev / test). Dev and test examples are about people and towns that no training example covers.';
    }
    draw();
  };

  // ---------- generator pre-training ----------
  W.pretrainCurve = function (host) {
    Book.head(host, 'Pre-training the toy generator', 'Span-corruption loss over pre-training (mean per 250 steps), and how many asked facts the finished generator fills in correctly from memory, per entity split (toy).');
    if (!needTR(host)) return;
    const box = el('div', null, host), bars = el('div', null, host), note = U.note(host, '');
    U.lines(box, [{ name: 'span-corruption loss', color: C.seq, points: TR.genCurve }], { xlabel: 'step', ylabel: 'loss (nats per target token)', ymin: 0 });
    const p = TR.probe;
    U.hbars(bars, ['train', 'dev', 'test'].map(function (s) { return { label: s + ' entities', value: p[s][0] / p[s][1], text: U.pct(p[s][0] / p[s][1], 1) + ' of ' + p[s][1], color: C.closed }; }), { min: 0, max: 1, lw: 120, ticks: [0, 0.5, 1] });
    note.innerHTML = TR.cfg.genSteps.toLocaleString('en-US') + ' steps of batch 16. Every article was in the pre-training text, so the split only says which entities the fine-tuning questions will not cover. Whatever the generator recalls here is its parametric memory.';
  };

  // ---------- live training in the browser ----------
  W.liveTrain = function (host) {
    Book.head(host, 'Train a toy RAG in your browser', 'Start from the pre-trained toy generator and the toy DPR, then fine-tune both on toy questions with the RAG-Sequence or RAG-Token loss. The curve is the training loss; at the end, exact match on 30 dev questions, before and after (toy).');
    if (!need(host, 'pre')) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let mode = 'seq', steps = 120, lrG = (TR && TR.cfg.lrG) || 3e-3, run = null;
    Book.select(ctr, 'model', [{ value: 'seq', label: 'RAG-Sequence' }, { value: 'tok', label: 'RAG-Token' }], mode, function (v) { mode = v; });
    Book.slider(ctr, 'steps (batch 4)', 20, 400, 20, steps, function (v) { steps = v; });
    Book.slider(ctr, 'generator lr', 0.0005, 0.006, 0.0005, lrG, function (v) { lrG = v; }, function (v) { return v.toExponential(1); });
    const go = Book.button(ctr, 'train', function () { start(); });
    const dev = L.T.qa.dev.slice(0, 30);
    const em = function (m) { let s = 0; dev.forEach(function (q) { s += RG.em(RG.text(m.generate(q.x, { maxlen: 8 }).ids), q.answers); }); return s / dev.length; };
    function start() {
      if (run) run.stop();
      const m = L.untrained(mode, true), before = em(m), tr = RG.trainer(m, L.T.qa.train, { task: 'qa', steps: steps, batch: 4, lrG: lrG, lrQ: (TR && TR.cfg.lrQ) || 1e-4, seed: 7 });
      const total = steps, pts = []; let n = 0;
      go.disabled = true;
      run = U.run(function () { if (n >= total) return false; if (!tr.next()) return false; n++; pts.push([n, tr.hist[tr.hist.length - 1]]); return true; }, function () {
        const sm = pts.map(function (p, i) { const w = pts.slice(Math.max(0, i - 9), i + 1); return [p[0], w.reduce(function (s, x) { return s + x[1]; }, 0) / w.length]; });
        U.lines(box, [{ name: 'training loss (mean of last 10 steps)', color: mode === 'seq' ? C.seq : C.tok, points: sm }], { xlabel: 'step', ylabel: '−log p(y|x)', ymin: 0 });
        note.innerHTML = 'step ' + n + ' / ' + total + ' · exact match on 30 dev questions before training: ' + U.pct(before, 0);
      }, function () { const after = em(m); go.disabled = false; note.innerHTML = 'Done: ' + n + ' steps. Dev exact match (30 questions): <b>' + U.pct(before, 0) + ' → ' + U.pct(after, 0) + '</b>. The stored toys trained for ' + ((TR && TR.cfg.epochs) || 10) + ' epochs of batch 8 (' + (A('qa-seq-dpr') ? A('qa-seq-dpr').steps : '') + ' steps).'; });
    }
    U.note(box, 'Press “train”. About ' + U.f(0.3 * steps, 0) + ' s for ' + steps + ' steps on a typical laptop.');
  };

  // ---------- toy Table 1 ----------
  W.toyT1 = function (host) {
    Book.head(host, 'Closed book against RAG, toy test set', 'Exact match on the toy test questions, mean ± sd over seeds. Closed book: the same pre-trained generator fine-tuned on question → answer with nothing retrieved. Pick a relation or all (toy).');
    if (!needTR(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let rel = 'all';
    Book.select(ctr, 'relation', [{ value: 'all', label: 'all questions' }].concat(WK.ASK.map(function (r) { return { value: r, label: r }; })), rel, function (v) { rel = v; draw(); });
    function draw() {
      const g = function (c) { const a = A(c); return rel === 'all' ? a.test : a.byRel && a.byRel[rel]; };
      U.hbars(box, [bar('closed book', g('qa-closed'), C.closed), bar('RAG-Token', g('qa-tok-dpr'), C.tok), bar('RAG-Sequence', g('qa-seq-dpr'), C.seq, true)], { min: 0, max: 1, lw: 130, ticks: [0, 0.5, 1], tickFmt: function (t) { return U.pct(t); } });
      note.innerHTML = 'Closed book ' + pm(A('qa-closed').test) + ', RAG-Token ' + pm(A('qa-tok-dpr').test) + ', RAG-Sequence ' + pm(A('qa-seq-dpr').test) + ' (all questions).';
    }
    draw();
  };

  // ---------- answers outside the retrieved passages ----------
  W.toyOutDocs = function (host) {
    Book.head(host, 'Right without the answer in the passages', 'For each toy RAG configuration: how often none of the 5 retrieved passages contains the answer, and how often the model is still right in those cases. An extractive reader would score 0 there (toy).');
    if (!needTR(host)) return;
    const box = el('div', null, host), rows = [];
    ['qa-seq-dpr', 'qa-tok-dpr', 'qa-seq-frozen', 'qa-tok-frozen', 'qa-seq-bm25', 'qa-tok-bm25'].forEach(function (c) { const a = A(c); if (a) rows.push([c, pm(a.recall), pm(a.outDocs), '<b>' + pm(a.outDocsRight) + '</b>']); });
    U.table(box, ['configuration', 'answer in top 5', 'answer in none', 'right when in none'], rows);
    U.note(host, 'The paper: 11.8% right on NQ when no retrieved document contains the answer [§4.1]. In the toy the fallback is the generator’s memory of Tiny Wiki from pre-training.');
  };

  // ---------- toy Table 6 ----------
  W.toyT6 = function (host) {
    Book.head(host, 'Learned, frozen and BM25 retrieval, toy test set', 'The same RAG models with three retrievers: the toy DPR question encoder fine-tuned with RAG (learned), the toy DPR kept fixed (frozen), and BM25 scores used as logits (toy).');
    if (!needTR(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let k = 'test';
    Book.select(ctr, 'measure', [{ value: 'test', label: 'exact match' }, { value: 'recall', label: 'answer in top 5' }], k, function (v) { k = v; draw(); });
    function draw() {
      const rows = []; ['seq', 'tok'].forEach(function (m) { ['bm25', 'frozen', 'dpr'].forEach(function (r) { const a = A('qa-' + m + '-' + r); rows.push(bar((m === 'seq' ? 'RAG-Sequence' : 'RAG-Token') + ' · ' + (r === 'dpr' ? 'learned' : r === 'bm25' ? 'BM25' : 'frozen'), a && a[k], r === 'bm25' ? C.bm : r === 'frozen' ? C.prior : m === 'seq' ? C.seq : C.tok, r === 'dpr')); }); });
      U.hbars(box, rows, { min: 0, max: 1, lw: 190, ticks: [0, 0.5, 1], tickFmt: function (t) { return U.pct(t); } });
      note.innerHTML = 'The paper (NQ dev, RAG-Sequence): learned 44.0, frozen 41.2, BM25 31.8 [Table 6].';
    }
    draw();
  };

  // ---------- learning to retrieve from an untrained question encoder ----------
  W.toyLatent = function (host) {
    Book.head(host, 'Learning to retrieve from scratch', 'Runs whose question encoder starts from the pre-trained toy BERT, which was never trained to retrieve, while the index keeps the toy DPR passage vectors. Left of each arrow: before RAG training; right: after. The only signal is the generator’s likelihood (toy).');
    if (!needTR(host)) return;
    const box = el('div', null, host), note = U.note(host, ''), rows = [];
    ['qa-seq-qbase', 'qa-tok-qbase', 'qa-seq-dpr', 'qa-tok-dpr'].forEach(function (c) { const a = A(c); if (a && a.recall0) rows.push([c.replace('qbase', 'untrained start').replace('dpr', 'DPR start'), pm(a.recall0) + ' → <b>' + pm(a.recallK[3]) + '</b>', pm(a.test)]); });
    U.table(box, ['configuration', 'answer in top 5 (before → after)', 'test exact match'], rows);
    const c1 = TR.curves['qa-seq-qbase'], c2 = TR.curves['qa-seq-dpr'];
    if (c1 && c2) U.lines(el('div', null, host), [{ name: 'RAG-Sequence, untrained start', color: C.prior, points: c1.map(function (p) { return [p[0], p[2]]; }) }, { name: 'RAG-Sequence, DPR start', color: C.seq, points: c2.map(function (p) { return [p[0], p[2]]; }) }], { xlabel: 'training step (seed 1)', ylabel: 'dev exact match', ymin: 0, ymax: 1, yfmt: function (v) { return U.pct(v); } });
    note.innerHTML = 'RAG starts from DPR’s retriever, which was trained with retrieval supervision; the paper does not test a start without it. These runs ask what the RAG loss alone can teach a retriever.';
  };

  // ---------- K at test time and retrieval recall ----------
  W.toyK = function (host) {
    Book.head(host, 'How many passages to read', 'Left: exact match of the toy models (trained with K = 5) as K changes at test time. Right: answer recall in the top K for each retriever, like Figure 3 (centre) of the paper (toy).');
    if (!needTR(host)) return;
    const box = el('div', { class: 'cols2' }, host), a = el('div', null, box), b = el('div', null, box), note = U.note(host, ''), KS = TR.cfg.ks, RK = TR.cfg.rks;
    U.lines(a, [['qa-seq-dpr', 'RAG-Sequence', C.seq], ['qa-tok-dpr', 'RAG-Token', C.tok]].map(function (x) { return { name: x[1], color: x[2], points: KS.map(function (k, i) { return [k, A(x[0]).testK[i][0]]; }) }; }), { xlabel: 'K at test time', ylabel: 'test exact match', ymin: 0, ymax: 1, yfmt: function (v) { return U.pct(v); } });
    U.lines(b, [['qa-seq-dpr', 'learned (RAG-Seq)', C.seq], ['qa-tok-dpr', 'learned (RAG-Tok)', C.tok], ['qa-seq-frozen', 'fixed DPR', C.prior], ['qa-seq-bm25', 'BM25', C.bm]].map(function (x) { return { name: x[1], color: x[2], points: RK.map(function (k, i) { return [k, A(x[0]).recallK[i][0]]; }) }; }), { xlabel: 'K', ylabel: 'answer recall @ K', ymin: 0, ymax: 1, yfmt: function (v) { return U.pct(v); } });
    note.innerHTML = 'The paper: RAG-Sequence improves up to K = 50 on NQ, RAG-Token peaks at 10; learned retrieval has the highest recall at every K [Figure 3].';
  };

  // ---------- two-fact clues (Jeopardy stand-in) ----------
  W.toyJeop = function (host) {
    Book.head(host, 'Writing two-fact clues', 'Input: a name and two relations, e.g. “kelwick river mayor”; output: a clue stating both facts. The two facts sit in different sentences, often in different passages. Scores on the toy test set: whole clue exactly right, each fact right, and distinct tri-grams (Table 5’s measure) (toy).');
    if (!needTR(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), ex = el('div', null, host); let k = 'facts', ei = 0;
    Book.select(ctr, 'measure', [{ value: 'facts', label: 'facts right' }, { value: 'test', label: 'whole clue right' }, { value: 'distinct3', label: 'distinct tri-grams' }], k, function (v) { k = v; draw(); });
    Book.button(ctr, 'other example', function () { ei++; draw(); });
    function draw() {
      U.hbars(box, [bar('closed book', A('jeop-closed')[k], C.closed), bar('RAG-Sequence', A('jeop-seq-dpr')[k], C.seq), bar('RAG-Token', A('jeop-tok-dpr')[k], C.tok)], { min: 0, max: 1, lw: 130, ticks: [0, 0.5, 1], tickFmt: function (t) { return U.pct(t); } });
      const i = (ei * 7) % L.T.jeop.test.length, e = L.T.jeop.test[i];
      ex.innerHTML = ''; U.table(ex, ['', 'clue for <code>' + U.esc(e.x) + '</code>'], [['true', U.esc(e.y)]].concat(['jeop-closed', 'jeop-seq-dpr', 'jeop-tok-dpr'].map(function (c) { const r = TR.runs[c + '@1'], p = r && r.predsTest ? r.predsTest[i] : '—'; return [c.replace('jeop-', '').replace('-dpr', ''), (p === e.y ? '<span class="ok">' : '') + U.esc(p) + (p === e.y ? '</span>' : '')]; })));
    }
    draw();
  };

  // ---------- Figure 2 on the toy ----------
  W.toyFig2 = function (host) {
    Book.head(host, 'Which passage each word came from', 'The toy RAG-Token writes a clue; for every generated token, the posterior over its 5 passages (Figure 2’s plot). Darker = more weight. Pick an example (toy, stored from the seed-1 model).');
    if (!needTR(host) || !TR.trace) { if (TR && !TR.trace) U.note(host, 'No stored trace.'); return; }
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let k = 0;
    Book.select(ctr, 'input', TR.trace.map(function (t, i) { return { value: i, label: t.x }; }), 0, function (v) { k = +v; draw(); });
    function draw() {
      const t = TR.trace[k], cell = function (p) { return '<span style="display:inline-block;min-width:30px;text-align:center;border-radius:3px;background:' + U.rgba('#5b4bb7', 0.06 + 0.88 * p) + ';color:' + (p > 0.55 ? '#fff' : 'inherit') + '">' + U.f(p, 2) + '</span>'; };
      box.innerHTML = '';
      U.table(box, ['passage', 'prior'].concat(t.toks.map(function (x) { return '<code>' + U.esc(x) + '</code>'; })), t.ids.map(function (id, z) { return [L.pHtml(L.P[id]), U.f(t.prior[z], 2)].concat(t.post.map(function (p) { return cell(p[z]); })); }));
      note.innerHTML = 'True clue: <b>' + U.esc(t.y) + '</b>. When the prior is concentrated, every column looks alike; when it is spread, compare the fact words with the template words.';
    }
    draw();
  };

  // ---------- claim verification ----------
  W.toyFever = function (host) {
    Book.head(host, 'Verifying claims', 'Label accuracy on the toy test claims (supports or refutes), and how often the top retrieved passage, or one of the top 10, comes from the claim’s own article, like §4.4’s gold-article overlap (toy).');
    if (!needTR(host)) return;
    const box = el('div', null, host), rows = [];
    [['fever-closed', 'closed book'], ['fever-rag-bm25', 'RAG · BM25'], ['fever-rag-frozen', 'RAG · frozen DPR'], ['fever-rag-dpr', 'RAG · learned']].forEach(function (x) { const a = A(x[0]); if (a) rows.push(['<b>' + x[1] + '</b>', pm(a.test), pm(a.goldTop1), pm(a.goldTop10)]); });
    U.table(box, ['model', 'label accuracy', 'top-1 from the claim’s article', 'article in top 10'], rows);
    U.note(host, 'The paper: 89.5 (2-way); BM25 is its best FEVER retriever [Table 6]; top-1 from a gold article 71%, top 10 90% [§4.4].');
  };

  // ---------- index hot-swap, live ----------
  W.toySwap = function (host) {
    Book.head(host, 'Swap the whole index', 'A second Tiny Wiki in which every town’s mayor moved to the next town (' + (TR ? TR.cfg.swapPass : '') + ' passages change). The toy RAG-Sequence, unchanged, answers “who is the mayor of …?” with either index; the closed-book toy has only its weights. Left table: stored results over all towns; below: one town, live (toy).');
    if (!needTR(host) || !need(host, 'qa-seq')) return;
    const box = el('div', null, host), ctr = el('div', { class: 'controls' }, host), live = el('div', null, host), rows = [];
    [['qa-seq-dpr', 'RAG-Sequence · learned'], ['qa-tok-dpr', 'RAG-Token · learned'], ['qa-seq-bm25', 'RAG-Sequence · BM25']].forEach(function (x) { const s = A(x[0]) && A(x[0]).swap; if (s) rows.push([x[1], pm(s.oldIdxOld), pm(s.newIdxNew), pm(s.newIdxOld), pm(s.oldIdxNew)]); });
    const cs = A('qa-closed') && A('qa-closed').swap; if (cs) rows.push(['closed book', pm(cs.old), pm(cs.new) + ' (no index)', '—', '—']);
    U.table(box, ['model', 'old index, old mayors', 'new index, new mayors', 'new index, old mayors', 'old index, new mayors'], rows);
    const B2 = RG.swapWorld(L.W), D2 = new DP.BiEncoder(L.pEnc(), L.pEnc()), towns = L.W.world.towns; let ti = 0, V2 = null;
    Book.select(ctr, 'town', towns.map(function (t, i) { return { value: i, label: t.name }; }), 0, function (v) { ti = +v; draw(); });
    function draw() {
      if (!V2) V2 = B2.passages.map(function (p, i) { return p.text === L.P[i].text ? L.D()[i] : D2.embedP(p); });
      const m = L.model('qa-seq'), q = 'who is the mayor of ' + towns[ti].name + ' ?', m2 = new RG.Model(m.gen, L.dense(m.ret.q, V2), B2.passages, { mode: 'seq', K: 5 });
      live.innerHTML = '';
      U.table(live, ['index', 'mayor in the index', 'toy RAG answers'], [['old', towns[ti].mayor, '<b>' + U.esc(RG.text(m.generate(q, { maxlen: 8 }).ids)) + '</b>'], ['new', B2.world.towns[ti].mayor, '<b>' + U.esc(RG.text(m2.generate(q, { maxlen: 8 }).ids)) + '</b>']]);
    }
    draw();
  };

  // ---------- playground ----------
  W.playground = function (host) {
    Book.head(host, 'Ask the toys anything', 'Type a question about Tiny Wiki (word pieces outside its vocabulary become [UNK]) or pick one. Compare the closed-book toy with the two RAG toys and change K (toy).');
    if (!need(host, 'qa-seq')) return;
    const ctr = el('div', { class: 'controls' }, host), inp = el('input', { type: 'text', value: L.T.qa.test[0].x, 'aria-label': 'question', style: 'width:100%;margin:4px 0' }, host), box = el('div', null, host), note = U.note(host, ''); let K = 5;
    Book.select(ctr, 'example', qMenu(L.pickQA(15)), 0, function (v) { inp.value = L.pickQA(15)[+v].x; draw(); });
    Book.slider(ctr, 'K', 1, 10, 1, K, function (v) { K = v; draw(); });
    Book.button(ctr, 'ask', function () { draw(); });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') draw(); });
    function draw() {
      const x = WK.tokenize(inp.value.toLowerCase()).length ? inp.value.toLowerCase() : '?';
      const g = { closed: RG.text(L.model('qa-closed').generate(x, { maxlen: 8 }).ids), seq: L.model('qa-seq').generate(x, { K: K, maxlen: 8 }), tok: L.model('qa-tok').generate(x, { K: K, maxlen: 8 }) };
      box.innerHTML = '';
      U.table(box, ['model', 'answer', 'top passages (p(z|x))'], [['closed book', '<b>' + U.esc(g.closed) + '</b>', '—'], ['RAG-Sequence', '<b>' + U.esc(RG.text(g.seq.ids)) + '</b>', g.seq.docs.slice(0, 3).map(function (id, z) { return U.esc(L.P[id].title) + ' (' + U.f(g.seq.prior[z], 2) + ')'; }).join(', ')], ['RAG-Token', '<b>' + U.esc(RG.text(g.tok.ids)) + '</b>', g.tok.docs.slice(0, 3).map(function (id, z) { return U.esc(L.P[id].title) + ' (' + U.f(g.tok.prior[z], 2) + ')'; }).join(', ')]]);
      const unk = WK.unknown(x); note.innerHTML = unk.length ? 'Not in Tiny Wiki’s vocabulary: ' + unk.map(U.esc).join(', ') + '.' : 'All words known to the toy tokenizer.';
    }
    draw();
  };
})();
