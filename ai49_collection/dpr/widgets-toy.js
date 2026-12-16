/* Toy widgets: Tiny Wiki, the toy BM25, the toy DPR (stored runs in toy-results.js, weights in toy-weights.js) and live training. Every number here is a toy number. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, WK = window.WK, BT = window.BT, DP = window.DP, TR = window.TR;
  const C = W.C, pText = W.pText, KS = TR.cfg.ks, ki = function (k) { return KS.indexOf(k); };
  const A = function (c) { return TR.agg[c]; };
  const pm = function (x) { return x ? U.f(100 * x[0], 1) + (x[1] ? ' ± ' + U.f(100 * x[1], 1) : '') : '—'; };
  const need = function (host) { if (L.has('dpr')) return true; U.note(host, 'The stored toy DPR did not load.'); return false; };
  const qMenu = function (Q, n) { return L.pickQs(Q, n || 15).map(function (q, i) { return { value: i, label: q.q }; }); };
  const rankOf = function (ids, q) { for (let i = 0; i < ids.length; i++) if (WK.hasAnswer(L.P[ids[i]], q.answers)) return i + 1; return '>' + ids.length; };
  const top3 = function (box, title, ids, q, color) {
    const d = el('div', { style: 'margin:6px 0' }, box);
    el('div', { html: '<b style="color:' + color + '">' + title + '</b> · first passage with the answer at rank <b>' + rankOf(ids, q) + '</b>', style: 'font:13px var(--font-ui)' }, d);
    ids.slice(0, 3).forEach(function (id, i) { const p = L.P[id], ok = WK.hasAnswer(p, q.answers); el('div', { html: (i + 1) + '. ' + (ok ? '✓ ' : '✗ ') + pText(p, ok ? q.answers : null), style: 'font-size:13.5px;margin:2px 0 2px 10px;color:' + (ok ? 'inherit' : 'var(--muted)') }, d); });
  };

  // ---------- hero and Part I opener ----------
  W.heroDemo = function (host) {
    Book.head(host, 'Two retrievers, one question', 'Pick a question about Tiny Wiki, a made-up world of ' + TR.cfg.people + ' people and ' + TR.cfg.towns + ' towns split into ' + TR.cfg.passages + ' passages. BM25 counts shared words; the toy DPR compares learned vectors. ✓ marks a passage that contains the answer.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), Qs = L.pickQs(L.W.test, 15); let qi = 0;
    Book.select(ctr, 'question', qMenu(L.W.test), 0, function (v) { qi = +v; draw(); });
    function draw() { const q = Qs[qi]; box.innerHTML = ''; top3(box, 'BM25', L.rank('bm25', q.q), q, C.bm); top3(box, 'toy DPR', L.rank('dpr', q.q), q, C.dpr); }
    draw();
  };

  W.ideaCompare = function (host) {
    Book.head(host, 'Same fact, two wordings', 'The passage about a person’s job says it one way; the question may ask it another way. For each test question the widget finds the rank of the first passage that contains the answer under BM25 and under the toy DPR. Pick a relation and compare.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let rel = 'job';
    Book.select(ctr, 'relation', Object.keys(L.REL).map(function (k) { return { value: k, label: L.REL[k] }; }), rel, function (v) { rel = v; draw(); });
    function draw() {
      const Q = L.W.test.filter(function (q) { return q.rel === rel; }), r = { bm25: [0, 0], dpr: [0, 0] };
      Q.forEach(function (q) { ['bm25', 'dpr'].forEach(function (h) { const x = rankOf(L.rank(h, q.q), q); if (x === 1) r[h][0]++; if (x <= 3) r[h][1]++; }); });
      U.hbars(box, [{ label: 'BM25 · top-1', value: r.bm25[0] / Q.length, text: U.pct(r.bm25[0] / Q.length, 0), color: C.bm }, { label: 'toy DPR · top-1', value: r.dpr[0] / Q.length, text: U.pct(r.dpr[0] / Q.length, 0), color: C.dpr }, { label: 'BM25 · top-3', value: r.bm25[1] / Q.length, text: U.pct(r.bm25[1] / Q.length, 0), color: C.bm }, { label: 'toy DPR · top-3', value: r.dpr[1] / Q.length, text: U.pct(r.dpr[1] / Q.length, 0), color: C.dpr }], { min: 0, max: 1, lw: 140, ticks: [0, 0.5, 1] });
      note.innerHTML = Q.length + ' test questions about the ' + L.REL[rel] + ' (toy). Example: “' + U.esc(Q[0].q) + '”. BM25 finds the person’s passages by the name but cannot tell which of them states the asked fact when the question uses other words.';
    }
    draw();
  };

  // ---------- Part III: the toy ----------
  W.wikiBrowser = function (host) {
    Book.head(host, 'Tiny Wiki', 'Every article of the toy encyclopedia, cut into passages of two sentences, each passage starting with its article title, as in the paper. Pick a person or town.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const titles = []; L.P.forEach(function (p) { if (titles.indexOf(p.title) < 0) titles.push(p.title); });
    let t = titles[0];
    Book.select(ctr, 'article', titles.map(function (x) { return { value: x, label: x }; }), t, function (v) { t = v; draw(); });
    function draw() {
      const ps = L.P.filter(function (p) { return p.title === t; }); box.innerHTML = '';
      ps.forEach(function (p) { el('div', { html: '<span style="color:var(--muted)">#' + p.id + '</span> ' + pText(p) + ' <span style="color:var(--muted)">(' + p.toks.length + ' tokens)</span>', style: 'font-size:13.5px;margin:3px 0' }, box); });
      note.innerHTML = '“' + U.esc(t) + '” has ' + ps.length + ' passages. The corpus: ' + TR.cfg.arts + ' articles, ' + TR.cfg.passages + ' passages, a vocabulary of ' + TR.cfg.vocab + ' word pieces.';
    }
    draw();
  };

  W.qStyles = function (host) {
    Book.head(host, 'Two kinds of toy question', 'Reworded questions ask for a fact in words the passage does not use (like Natural Questions). Copied questions take the passage’s own sentence and swap the answer for a question word (like SQuAD, whose annotators wrote questions while reading the passage).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host);
    const Qs = L.W.test.filter(function (q) { return q.style === 'para'; }).slice(0, 40), Cs = L.W.testCopy;
    let i = 0;
    Book.select(ctr, 'example', Cs.slice(0, 12).map(function (q, j) { return { value: j, label: q.q }; }), 0, function (v) { i = +v; draw(); });
    function draw() {
      const c = Cs[i], p = L.P[c.gold], para = Qs.filter(function (q) { return q.gold === c.gold; })[0] || L.W.test.filter(function (q) { return q.title === c.title && q.rel === c.rel; })[0];
      const pw = {}; p.words.forEach(function (w) { pw[w] = 1; });
      const ov = function (q) { const w = WK.tokenize(q.q).filter(function (x) { return x.indexOf('##') < 0 && WK.STOP.indexOf(x) < 0; }); return w.filter(function (x) { return pw[x]; }).length + ' of ' + w.length; };
      box.innerHTML = '';
      U.table(box, ['', 'text', 'content words shared with the passage'], [['passage', pText(p, c.answers), ''], ['copied', U.esc(c.q), ov(c)]].concat(para ? [['reworded', U.esc(para.q), ov(para)]] : []));
    }
    draw();
  };

  W.toyBm25 = function (host) {
    Book.head(host, 'The toy BM25 baseline', 'Top-k accuracy of BM25 (k₁ = 0.9, b = 0.4, as in the paper) on the toy test sets: the share of questions with an answer-bearing passage among the top k. Change k₁ and b to see how much tuning matters here.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let k1 = 0.9, b = 0.4;
    Book.slider(ctr, 'k₁', 0, 3, 0.1, k1, function (v) { k1 = v; draw(); });
    Book.slider(ctr, 'b', 0, 1, 0.05, b, function (v) { b = v; draw(); });
    function draw() {
      const r = L.topk('bm25', L.W.test, KS, { k1: k1, b: b }), c = L.topk('bm25', L.W.testCopy, KS, { k1: k1, b: b });
      U.lines(box, [{ name: 'reworded test', color: C.bm, points: KS.map(function (k, i) { return [k, 100 * r[i]]; }) }, { name: 'copied test', color: C.gray, dash: '5 4', points: KS.map(function (k, i) { return [k, 100 * c[i]]; }) }], { xmin: 1, xmax: 10, ymin: 0, ymax: 100, xlabel: 'k', ylabel: 'top-k accuracy (%)' });
      note.innerHTML = 'Reworded: top-1 ' + U.pct(r[0], 1) + ', top-3 ' + U.pct(r[ki(3)], 1) + ', top-5 ' + U.pct(r[ki(5)], 1) + '. Copied: top-1 ' + U.pct(c[0], 1) + '. Each person has several passages; BM25 almost always finds them by the rare name, so top-5 is nearly perfect, but on reworded questions it often ranks the wrong one of them first.';
    }
    draw();
  };

  W.pretrainCurve = function (host) {
    Book.head(host, 'Pre-training the toy BERT', 'Before any retrieval training, both encoders start as a small BERT (2 layers, 4 heads, hidden size 32) pre-trained on the Tiny Wiki articles with masked language modelling and next-sentence prediction, lesson 9’s recipe. The curve is the stored run.');
    const box = el('div', null, host), note = U.note(host, ''), lg = TR.pretrainLog, sm = function (j) { return lg.map(function (r, i) { const a = lg.slice(Math.max(0, i - 4), i + 1); return [r[0], a.reduce(function (s, x) { return s + x[j]; }, 0) / a.length]; }); };
    U.lines(box, [{ name: 'masked-LM loss', color: C.dpr, points: sm(2) }, { name: 'next-sentence loss', color: C.bm, points: sm(3) }], { xmin: 0, xmax: lg[lg.length - 1][0], ymin: 0, ymax: Math.ceil(Math.max.apply(null, lg.map(function (r) { return r[2]; }))), xlabel: 'step', ylabel: 'loss (5-point average)' });
    note.innerHTML = TR.cfg.pretrainSteps.toLocaleString('en-US') + ' steps of 16 sentence pairs. The paper starts from Google’s BERT-base, pre-trained on books and Wikipedia; here the toy BERT reads only its own small world.';
  };

  W.liveTrain = function (host) {
    Book.head(host, 'Train a toy DPR here', 'Starts from the pre-trained toy BERT (two copies: question encoder and passage encoder) and trains with Eq. (2): in-batch negatives plus one BM25 negative per question, Adam with warm-up and linear decay as in the code. After every epoch, all passages are re-encoded and dev top-1 accuracy is measured. A few minutes.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = U.out(host);
    let ep = 10, B = 32, hard = 1, lr = 3e-3, job = null;
    Book.slider(ctr, 'epochs', 2, 30, 1, ep, function (v) { ep = v; });
    Book.select(ctr, 'batch', [8, 16, 32], B, function (v) { B = +v; });
    Book.select(ctr, 'BM25 negatives', [0, 1, 2], hard, function (v) { hard = +v; });
    const go = Book.button(ctr, 'Train', function () { start(); }, 'primary');
    Book.button(ctr, 'Stop', function () { if (job) job.stop(); go.disabled = false; });
    const pools = DP.pools(L.W.train, L.P, L.bm());
    function start() {
      if (job) job.stop(); go.disabled = true;
      const net = new DP.BiEncoder(L.base().clone(), L.base().clone()), tr = DP.trainer(net, L.W.train, pools, L.P, { batch: B, epochs: ep, lr: lr, hard: hard, seed: 5 });
      const per = Math.floor(L.W.train.length / B), loss = [], dev = [[0, 100 * DP.evalQs(net, DP.index(net, L.P), L.W.dev, L.P, [1]).topk[0]]], t0 = performance.now();
      job = U.run(function () {
        if (!tr.next()) return false;
        if (tr.step % 5 === 0) { const h = tr.hist.slice(-5); loss.push([tr.step, h.reduce(function (s, x) { return s + x[0]; }, 0) / h.length]); }
        if (tr.step % per === 0) dev.push([tr.step, 100 * DP.evalQs(net, DP.index(net, L.P), L.W.dev, L.P, [1]).topk[0]]);
      }, draw, function () { go.disabled = false; draw(); });
      function draw() {
        U.lines(chart, [{ name: 'loss × 20', color: C.bad, points: loss.map(function (p) { return [p[0], 20 * p[1]]; }) }, { name: 'dev top-1 (%)', color: C.dpr, points: dev }, { name: 'BM25 dev top-1', color: C.bm, dash: '5 4', points: [[0, 100 * TR.bm25.dev[0]], [tr.total, 100 * TR.bm25.dev[0]]] }], { xmin: 0, xmax: tr.total, ymin: 0, ymax: 100, xlabel: 'step', ylabel: '' });
        out.innerHTML = 'step ' + tr.step + ' / ' + tr.total + ' · loss ' + (loss.length ? U.f(loss[loss.length - 1][1], 3) : '–') + ' · dev top-1 ' + U.f(dev[dev.length - 1][1], 1) + '% (start ' + U.f(dev[0][1], 1) + '%, BM25 ' + U.f(100 * TR.bm25.dev[0], 1) + '%) · ' + U.f((performance.now() - t0) / 1000, 0) + ' s';
      }
    }
  };

  W.trainCurves = function (host) {
    Book.head(host, 'The stored training run', 'The toy DPR used across this book (seed 1): training loss, in-batch accuracy (share of questions whose positive scores highest in the batch) and dev top-1 accuracy, logged every five epochs.');
    const box = el('div', null, host), note = U.note(host, ''), c = TR.curves.main;
    U.lines(box, [{ name: 'loss × 20', color: C.bad, points: c.map(function (r) { return [r[0], 20 * r[1]]; }) }, { name: 'in-batch accuracy (%)', color: C.gray, points: c.map(function (r) { return [r[0], 100 * r[2]]; }) }, { name: 'dev top-1 (%)', color: C.dpr, points: c.map(function (r) { return [r[0], 100 * r[3]]; }) }], { xmin: 0, xmax: c[c.length - 1][0], ymin: 0, ymax: 100, xlabel: 'step', ylabel: '' });
    note.innerHTML = A('main').steps + ' steps of batch ' + 32 + ' (' + A('main').nTrain + ' training questions). The in-batch accuracy is measured on training batches, which contain one BM25 negative per question, so it is a harder test than it looks.';
  };

  W.toyMain = function (host) {
    Book.head(host, 'Toy Table 2', 'Top-k accuracy (%) on the toy test sets, mean ± standard deviation over ' + TR.cfg.seeds + ' training seeds. The hybrid uses BM25 + λ·sim with λ chosen on dev.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host); let set = 'test';
    Book.select(ctr, 'test set', [{ value: 'test', label: 'reworded (' + TR.cfg.test + ')' }, { value: 'testCopy', label: 'copied (' + TR.cfg.testCopy + ')' }], set, function (v) { set = v; draw(); });
    function draw() {
      const m = A('main'), hy = set === 'test' ? m.hybTest : m.hybTestCopy, b = TR.bm25[set], d = m[set];
      U.lines(box, [{ name: 'BM25', color: C.bm, points: KS.map(function (k, i) { return [k, 100 * b[i]]; }) }, { name: 'toy DPR', color: C.dpr, points: KS.map(function (k, i) { return [k, 100 * d[i][0]]; }) }, { name: 'hybrid', color: C.hy, points: KS.map(function (k, i) { return [k, 100 * hy[i][0]]; }) }], { xmin: 1, xmax: 10, ymin: 0, ymax: 100, xlabel: 'k', ylabel: 'top-k accuracy (%)' });
      tab.innerHTML = ''; U.table(tab, ['retriever', 'top-1', 'top-3', 'top-5', 'top-10'], [['BM25'].concat([1, 3, 5, 10].map(function (k) { return U.f(100 * b[ki(k)], 1); })), ['toy DPR'].concat([1, 3, 5, 10].map(function (k) { return pm(d[ki(k)]); })), ['hybrid'].concat([1, 3, 5, 10].map(function (k) { return pm(hy[ki(k)]); }))]);
    }
    draw();
  };

  W.toyCopy = function (host) {
    Book.head(host, 'The toy SQuAD effect', 'Top-1 accuracy (%) on reworded and on copied test questions, for BM25, the toy DPR trained on reworded questions, and a toy DPR trained on copied questions. Mean over seeds.');
    const box = el('div', null, host), note = U.note(host, ''), m = A('main'), c = A('copytrain');
    const rows = [{ label: 'reworded · BM25', value: TR.bm25.test[0], color: C.bm }, { label: 'reworded · DPR', value: m.test[0][0], color: C.dpr }, { label: 'copied · BM25', value: TR.bm25.testCopy[0], color: C.bm }, { label: 'copied · DPR', value: m.testCopy[0][0], color: C.dpr }];
    if (c) rows.push({ label: 'copied · DPR trained on copied', value: c.testCopy[0][0], color: '#6b46c1' }, { label: 'reworded · DPR trained on copied', value: c.test[0][0], color: '#6b46c1' });
    U.hbars(box, rows.map(function (r) { r.text = U.f(100 * r.value, 1); return r; }), { min: 0, max: 1, lw: 230, ticks: [0, 0.5, 1], tickFmt: function (t) { return 100 * t; } });
    note.innerHTML = 'When the question repeats the passage’s words, counting words is enough: BM25 gets ' + U.f(100 * TR.bm25.testCopy[0], 1) + '% top-1. Like SQuAD in the paper, this is the setting where a learned retriever has least to add.';
  };

  W.toySample = function (host) {
    Book.head(host, 'Toy Figure 1: how many training questions?', 'Toy DPR trained on random subsets of the ' + TR.cfg.train + ' training questions (same number of updates each), test top-k accuracy (%) against BM25. Mean over seeds.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let k = 1;
    Book.select(ctr, 'k', [1, 3, 5], k, function (v) { k = +v; draw(); });
    const N = ['n50', 'n100', 'n200', 'n400', 'main'].filter(A);
    function draw() {
      const pts = N.map(function (c) { return [A(c).nTrain, 100 * A(c).test[ki(k)][0]]; });
      U.lines(box, [{ name: 'toy DPR', color: C.dpr, points: pts }, { name: 'BM25', color: C.bm, dash: '5 4', points: [[0, 100 * TR.bm25.test[ki(k)]], [TR.cfg.train, 100 * TR.bm25.test[ki(k)]]] }], { xmin: 0, xmax: TR.cfg.train, ymin: 0, ymax: 100, xlabel: 'training questions', ylabel: 'test top-' + k + ' (%)' });
      note.innerHTML = N.map(function (c) { return A(c).nTrain + ': ' + pm(A(c).test[ki(k)]); }).join(' · ') + ' (BM25 ' + U.f(100 * TR.bm25.test[ki(k)], 1) + ').';
    }
    draw();
  };

  W.toySchemes = function (host) {
    Book.head(host, 'Toy Table 3: which negatives?', 'Test top-k accuracy (%) of toy DPRs trained with different negatives, mean over seeds. “no IB”: each question is scored only against its own positive and 7 negatives. “IB”: in-batch negatives, plus 0, 1 or 2 BM25 negatives per question.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host); let k = 1;
    Book.select(ctr, 'k', [1, 3, 5], k, function (v) { k = +v; draw(); });
    const R = [['noib-rand', 'no IB · 7 random'], ['noib-bm25', 'no IB · 7 BM25'], ['noib-gold', 'no IB · 7 gold'], ['ib-b8', 'IB · batch 8'], ['ib-b16', 'IB · batch 16'], ['nohard', 'IB · batch 32'], ['ib-b64', 'IB · batch 64'], ['main', 'IB · batch 32 + 1 BM25'], ['ib-hard2', 'IB · batch 32 + 2 BM25']].filter(function (r) { return A(r[0]); });
    const col = function (c) { return c.indexOf('noib') === 0 ? C.gray : c === 'main' || c === 'ib-hard2' ? C.hy : C.dpr; };
    function draw() { U.hbars(box, R.map(function (r) { const v = A(r[0]).test[ki(k)]; return { label: r[1], value: v[0], text: pm(v), color: col(r[0]) }; }), { min: 0, max: 1, lw: 200, ticks: [0, 0.5, 1], tickFmt: function (t) { return 100 * t; } }); }
    draw();
  };

  W.toySimLoss = function (host) {
    Book.head(host, 'Toy Table 6: similarity and loss', 'Test top-k accuracy (%) of toy DPRs trained with dot product, negated squared L2 distance or cosine, and with Eq. (2)’s NLL or a triplet loss (margin 1). All with in-batch plus one BM25 negative; mean over seeds.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host); let k = 1;
    Book.select(ctr, 'k', [1, 3, 5], k, function (v) { k = +v; draw(); });
    const R = [['main', 'DP · NLL'], ['sim-l2', 'L2 · NLL'], ['sim-cos', 'cosine · NLL'], ['tri-dot', 'DP · triplet'], ['tri-l2', 'L2 · triplet']].filter(function (r) { return A(r[0]); });
    function draw() { U.hbars(box, R.map(function (r) { const v = A(r[0]).test[ki(k)]; return { label: r[1], value: v[0], text: pm(v), color: r[0] === 'main' ? C.dpr : C.gray }; }), { min: 0, max: 1, lw: 150, ticks: [0, 0.5, 1], tickFmt: function (t) { return 100 * t; } }); }
    draw();
  };

  W.toyExtras = function (host) {
    Book.head(host, 'More toy ablations', 'Test top-k accuracy (%), mean over seeds: the main toy DPR against versions trained without pre-training, with distantly supervised positives, and with a second round of hard negatives mined by the model itself (as ANCE later did).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host); let k = 1;
    Book.select(ctr, 'k', [1, 3, 5], k, function (v) { k = +v; draw(); });
    const R = [['main', 'toy DPR'], ['scratch', 'no pre-training'], ['distant', 'distant positives'], ['ance', '+ self-mined negatives']].filter(function (r) { return A(r[0]); });
    function draw() { U.hbars(box, R.map(function (r) { const v = A(r[0]).test[ki(k)]; return { label: r[1], value: v[0], text: pm(v), color: r[0] === 'main' ? C.dpr : C.gray }; }).concat([{ label: 'BM25', value: TR.bm25.test[ki(k)], text: U.f(100 * TR.bm25.test[ki(k)], 1), color: C.bm }]), { min: 0, max: 1, lw: 170, ticks: [0, 0.5, 1], tickFmt: function (t) { return 100 * t; } }); }
    draw();
  };

  W.embedMap = function (host) {
    Book.head(host, 'The passage space', 'All ' + TR.cfg.passages + ' passage vectors of a toy encoder, projected on their two main directions (PCA). Colour by what the passage is about. Compare the pre-trained toy BERT with the trained toy DPR.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), leg = el('div', null, host), box = el('div', null, host), note = U.note(host, ''); let which = 'dpr';
    Book.select(ctr, 'encoder', [{ value: 'dpr', label: 'toy DPR passage encoder' }, { value: 'base', label: 'pre-trained toy BERT' }], which, function (v) { which = v; draw(); });
    const kind = function (p) { return L.W.world.towns.some(function (t) { return t.name === p.title; }) ? 'town' : 'person'; };
    function draw() {
      let V; if (which === 'dpr') V = L.index('dpr'); else { const m = L.base(), n = new DP.BiEncoder(m, m); V = L.P.map(function (p) { return n.embedP(p); }); }
      const X = L.pca2(V), xs = X.map(function (x) { return x[0]; }), ys = X.map(function (x) { return x[1]; });
      const x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      box.innerHTML = ''; const svg = U.svg(box, 560, 340, 320);
      X.forEach(function (x, i) { const c = Book.svg('circle', { cx: 20 + 520 * (x[0] - x0) / (x1 - x0 || 1), cy: 20 + 300 * (x[1] - y0) / (y1 - y0 || 1), r: 2.6, fill: kind(L.P[i]) === 'town' ? C.bm : C.dpr, opacity: 0.7 }, svg); const t = Book.svg('title', null, c); t.textContent = L.P[i].title + ': ' + L.P[i].text; });
      leg.innerHTML = ''; U.legend(leg, [{ name: 'person passage', color: C.dpr }, { name: 'town passage', color: C.bm }]);
      // nearest neighbour by cosine over all 32 dimensions: same article? same kind?
      const N = V.map(function (v) { const l = Math.sqrt(v.reduce(function (s, x) { return s + x * x; }, 0)) || 1; return v.map(function (x) { return x / l; }); });
      let same = 0, kin = 0;
      N.forEach(function (a, i) { let b = -1, bs = -Infinity; N.forEach(function (c, j) { if (j === i) return; let d = 0; for (let k = 0; k < a.length; k++) d += a[k] * c[k]; if (d > bs) { bs = d; b = j; } }); if (L.P[b].title === L.P[i].title) same++; if (kind(L.P[b]) === kind(L.P[i])) kin++; });
      note.innerHTML = 'Measured in all 32 dimensions (cosine): the nearest other passage is about the <b>same person or town</b> for ' + U.pct(same / N.length, 1) + ' of passages, and of the <b>same kind</b> (person or town) for ' + U.pct(kin / N.length, 1) + '. Hover a dot to read its passage (toy). Two dimensions keep only part of the picture; the search uses all 32.';
    }
    draw();
  };

  W.toyErrors = function (host) {
    Book.head(host, 'Where the toy DPR goes wrong', 'For each test question, is the top-1 passage about the right entity (the person or town asked about), and does it contain the answer? A wrong entity usually means the rare name was missed.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), list = el('div', null, host); let how = 'dpr';
    Book.select(ctr, 'retriever', [{ value: 'dpr', label: 'toy DPR' }, { value: 'bm25', label: 'BM25' }, { value: 'hybrid:dpr', label: 'hybrid' }], how, function (v) { how = v; draw(); });
    function draw() {
      const Q = L.W.test, n = [0, 0, 0], bad = [];
      Q.forEach(function (q) { const p = L.P[L.rank(how, q.q)[0]], e = p.title === q.title, a = WK.hasAnswer(p, q.answers); if (a) n[0]++; else if (e) n[1]++; else { n[2]++; if (bad.length < 4) bad.push([q, p]); } });
      U.hbars(box, [{ label: 'answer in top-1', value: n[0] / Q.length, text: U.pct(n[0] / Q.length, 1), color: C.ok }, { label: 'right entity, wrong passage', value: n[1] / Q.length, text: U.pct(n[1] / Q.length, 1), color: C.bm }, { label: 'wrong entity', value: n[2] / Q.length, text: U.pct(n[2] / Q.length, 1), color: C.bad }], { min: 0, max: 1, lw: 190, ticks: [0, 0.5, 1] });
      list.innerHTML = bad.length ? '<b>Wrong-entity examples</b>' : '';
      bad.forEach(function (x) { el('div', { html: '“' + U.esc(x[0].q) + '” → ' + pText(x[1]), style: 'font-size:13.5px;margin:3px 0' }, list); });
    }
    draw();
  };

  W.searchPlay = function (host) {
    Book.head(host, 'Search Tiny Wiki yourself', 'Type any question using Tiny Wiki’s words (names, towns, jobs, rivers…). Unknown words become [UNK]. See the top 5 of BM25, the toy DPR and the hybrid.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host);
    const inp = el('input', { type: 'text', value: L.W.test[0].q, style: 'flex:1;min-width:240px;font:14px var(--font-ui);padding:4px 6px', 'aria-label': 'question' }, ctr);
    Book.button(ctr, 'Search', function () { draw(); }, 'primary');
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') draw(); });
    function draw() {
      const q = inp.value.toLowerCase().trim(); if (!q) return; box.innerHTML = '';
      const toks = WK.tokenize(q); el('div', { html: 'Tokens: ' + toks.map(function (t) { return t === '[UNK]' ? '<b style="color:' + C.bad + '">[UNK]</b>' : U.esc(t); }).join(' '), style: 'font:12.5px var(--font-ui);color:var(--muted)' }, box);
      [['BM25', 'bm25', C.bm], ['toy DPR', 'dpr', C.dpr], ['hybrid', 'hybrid:dpr', C.hy]].forEach(function (r) {
        const d = el('div', { style: 'margin:6px 0' }, box); el('div', { html: '<b style="color:' + r[2] + '">' + r[0] + '</b>' }, d);
        L.rank(r[1], q).slice(0, 5).forEach(function (id, i) { el('div', { html: (i + 1) + '. ' + pText(L.P[id]), style: 'font-size:13.5px;margin:1px 0 1px 10px' }, d); });
      });
    }
    draw();
  };

  W.limitsToy = function (host) {
    Book.head(host, 'Names against meaning, in the toy', 'Share of toy test questions whose top-1 passage is about the right entity, and share whose top-1 contains the answer. Mean over seeds for the DPRs.');
    const box = el('div', null, host), note = U.note(host, ''), m = A('main');
    U.hbars(box, [{ label: 'BM25 · right entity', value: TR.bm25.ent1, text: U.pct(TR.bm25.ent1, 1), color: C.bm }, { label: 'toy DPR · right entity', value: m.ent1[0], text: U.pct(m.ent1[0], 1), color: C.dpr }, { label: 'BM25 · answer', value: TR.bm25.test[0], text: U.pct(TR.bm25.test[0], 1), color: C.bm }, { label: 'toy DPR · answer', value: m.test[0][0], text: U.pct(m.test[0][0], 1), color: C.dpr }], { min: 0, max: 1, lw: 190, ticks: [0, 0.5, 1] });
    note.innerHTML = 'BM25 nearly always lands on the right person or town, because the name is a rare word. The toy DPR is better at picking the passage that states the asked fact, but more often misses the entity: the toy version of Appendix C’s “Thoros of Myr”.';
  };
})();
