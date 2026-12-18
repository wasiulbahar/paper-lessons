/* Part III widgets: the toy's query sets, the toy Contriever (stored curves, live training, gradient check), the toy writer
   (sampling, live instruction tuning), and the paper's experiments rerun on the toy from the stored runs (toy-results.js,
   window.HYR: [mean, sd] over seeds), plus live temperature sweeps, a PCA picture and a free-text playground. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, WK = window.WK, RG = window.RG, BT = window.BT, HY = window.HY, T5M = window.T5M;
  const C = W.C, need = W.need, mark = W.mark, ord = W.ord, answers = W.answers;
  const R = function () { return L.R; };
  const needR = function (host) { if (L.R && L.R.main) return true; U.note(host, 'The stored toy results did not load.'); return false; };
  const pm = function (a, d) { return U.f(100 * a[0], d == null ? 1 : d) + ' <small class="muted">± ' + U.f(100 * a[1], 1) + '</small>'; };
  const METRICS = [{ value: 'ndcg10', label: 'nDCG@10' }, { value: 'map', label: 'mAP' }, { value: 'mrr', label: 'MRR' }, { value: 'r20', label: 'Recall@20' }];
  const TN = { qa: 'questions', claim: 'claims', list: 'lists' };

  // ---------- the three toy query sets ----------
  W.querySets = function (host) {
    Book.head(host, 'Three kinds of toy search', 'Browse the toy’s test query sets on Tiny Wiki. Each query lists its relevant passages; the counts are computed from hyde.js’s query builder.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, ''); let task = 'qa', page = 0;
    W.taskSel(ctr, task, function (v) { task = v; page = 0; draw(); });
    Book.button(ctr, 'more', function () { page++; draw(); });
    function draw() {
      const Q = L.QS[task], s = (page * 5) % Q.length;
      out.innerHTML = '';
      U.table(out, ['query', 'relevant passage(s)'], Q.slice(s, s + 5).map(function (q) { return [L.esc(q.q) + (q.label ? ' <small class="muted">(' + q.label + ')</small>' : ''), q.rel.slice(0, 4).map(function (id) { return L.pHtml(L.P[id], answers(task, q)); }).join('<br>') + (q.rel.length > 4 ? '<br><small>… ' + (q.rel.length - 4) + ' more</small>' : '')]; }));
      const n = Q.map(function (q) { return q.rel.length; }), tot = n.reduce(function (a, b) { return a + b; }, 0);
      note.innerHTML = Q.length + ' ' + TN[task] + '; relevant passages per query: ' + Math.min.apply(null, n) + '–' + Math.max.apply(null, n) + ' (mean ' + U.f(tot / Q.length, 1) + ').' + (task === 'claim' ? ' ' + Q.filter(function (q) { return q.label === 'supports'; }).length + ' true and ' + Q.filter(function (q) { return q.label === 'refutes'; }).length + ' false claims; the relevant passage is the same either way.' : '');
    }
    draw();
  };

  // ---------- the toy Contriever: stored training ----------
  W.encCurve = function (host) {
    Book.head(host, 'Training the toy Contriever', 'The stored runs: the contrastive loss and in-batch accuracy (does each crop pick its partner out of the batch?) every 100 steps, seed 1; and the encoder’s search quality before and after, averaged over 3 seeds (toy).');
    if (!needR(host)) return;
    const r = R(), box = el('div', null, host);
    U.lines(el('div', null, box), [{ name: 'loss, crops of the searched Tiny Wiki', color: C.rel, points: r.encCurve.map(function (p) { return [p[0], p[1]]; }) }, { name: 'loss, crops of another Tiny Wiki', color: C.base, dash: true, points: r.encBCurve.map(function (p) { return [p[0], p[1]]; }) }], { xlabel: 'step', ylabel: 'InfoNCE loss (nats)', ymin: 0, height: 200 });
    U.lines(el('div', null, box), [{ name: 'in-batch accuracy', color: C.rel, points: r.encCurve.map(function (p) { return [p[0], p[2]]; }) }], { xlabel: 'step', ylabel: 'accuracy', ymin: 0, ymax: 1, yfmt: function (v) { return U.pct(v); }, height: 160 });
    const T = r.encT;
    U.table(box, ['questions, nDCG@10 (toy)', 'before (lesson 21’s BERT)', 'after'], [['f(query)', pm(T.before.q.ndcg10), pm(T.after.q.ndcg10)], ['f(hand-made passage with the true answer)', pm(T.before.oracle.ndcg10), pm(T.after.oracle.ndcg10)], ['f(hand-made passage with a wrong answer)', pm(T.before.wrong.ndcg10), pm(T.after.wrong.ndcg10)]]);
  };

  // ---------- the toy Contriever: live training ----------
  W.liveContrastive = function (host) {
    Book.head(host, 'Train a toy Contriever in your browser', 'Start from lesson 21’s toy BERT and train it on pairs of random crops of Tiny Wiki articles (InfoNCE, in-batch negatives, τ = 0.2, batch 16). Then score 60 test questions with the query vector and with a hand-made passage stating the true answer. The stored model trained ' + (L.R ? L.R.encSteps : 4000) + ' steps with batch 32 (toy).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let steps = 300, job;
    Book.select(ctr, 'steps', [100, 300, 600].map(function (v) { return { value: v, label: String(v) }; }), steps, function (v) { steps = +v; });
    Book.button(ctr, 'train', go); Book.button(ctr, 'stop', function () { if (job) job.stop(); });
    function go() {
      if (!need(host)) return; if (job) job.stop();
      const enc = L.freshEnc('base'); enc.o.tau = 0.2; const tr = HY.trainer(enc, L.W.arts, { steps: steps, batch: 16, lr: 1e-3, seed: 11 }); let phase = 0, idx, qi = 0; const acc = { q: [], o: [] }, rr = BT.rng(5);
      job = U.run(function () {
        if (phase === 0) { if (tr.next()) return true; phase = 1; idx = L.P.map(function (p) { return enc.embed(HY.pToks(p)); }); return true; }
        if (qi >= 60) return false; const q = L.QS.qa[qi++];
        acc.q.push(HY.metrics(HY.rank(enc.embed(HY.qToks(q.q)), idx).ids, q.rel).ndcg10); acc.o.push(HY.metrics(HY.rank(enc.embed(HY.fakeDoc(L.W, q, false, rr)), idx).ids, q.rel).ndcg10);
      }, draw);
      function draw() {
        const sm = []; let s = 0, a = 0; tr.hist.forEach(function (h, i) { s += h[0]; a += h[1]; if ((i + 1) % 20 === 0) { sm.push([i + 1, s / 20, a / 20]); s = 0; a = 0; } });
        box.innerHTML = '';
        U.lines(el('div', null, box), [{ name: 'loss (mean of 20 steps)', color: C.rel, points: sm.map(function (p) { return [p[0], p[1]]; }) }, { name: 'in-batch accuracy', color: C.ok, points: sm.map(function (p) { return [p[0], p[2] * 3]; }) }], { xlabel: 'step', ylabel: 'loss / 3 × accuracy', ymin: 0, xmin: 0, xmax: steps, height: 200 });
        const m = function (x) { return x.length ? U.f(100 * x.reduce(function (p, c) { return p + c; }, 0) / x.length, 1) : '…'; };
        note.innerHTML = phase === 0 ? 'step ' + tr.step + ' of ' + steps : 'Trained ' + steps + ' steps. On ' + acc.q.length + ' test questions, nDCG@10: query vector <b>' + m(acc.q) + '</b>, true-answer passage <b>' + m(acc.o) + '</b> (lesson 21’s BERT before training: ' + (L.R ? U.f(100 * L.R.encT.before.q.ndcg10[0], 1) + ' and ' + U.f(100 * L.R.encT.before.oracle.ndcg10[0], 1) + ' on all questions' : '—') + ').';
      }
    }
  };

  // ---------- gradient check in the browser ----------
  W.gradCheck = function (host) {
    Book.head(host, 'Check the gradient of mean pooling + InfoNCE', 'Pick random weights of a fresh toy BERT (among those the loss depends on) and compare the gradient the code computes (backpropagation through mean pooling and the contrastive loss) with a finite difference, (L(w + h) − L(w − h)) / 2h with h = 10⁻⁵, on a batch of 4 crop pairs.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host); let seed = 1;
    Book.button(ctr, 'check 12 weights', function () { seed++; go(); });
    function go() {
      if (!need(host)) return;
      const enc = L.freshEnc('base'); enc.o.tau = 0.2; const pairs = HY.batch(L.W.arts, BT.rng(seed), 4), f = function (g) { return enc.loss(pairs, { grad: g }); };
      const o = f(true); enc.m.P.zero(); o.tp.backward(o.loss); const r = BT.rng(seed * 7), rows = [];
      // weights that cannot affect this loss (the key bias cancels in the softmax; the pooler and masked-word head are unused) have zero gradient: skip them
      const live = enc.m.P.list.filter(function (t) { return t.g && !/bk|pool|mlm/.test(t.name); });
      for (let k = 0; k < 12; k++) {
        let t, i, tries = 0; do { t = r.pick(live); i = r.int(t.v.length); } while (Math.abs(t.g[i]) < 1e-6 && ++tries < 50);
        const old = t.v[i], h = 1e-5, an = t.g[i];
        t.v[i] = old + h; const lp = f(false).loss.v[0]; t.v[i] = old - h; const lm = f(false).loss.v[0]; t.v[i] = old;
        const num = (lp - lm) / (2 * h); rows.push([t.name + '[' + i + ']', an.toExponential(4), num.toExponential(4), (Math.abs(num - an) / Math.max(1e-12, Math.abs(num) + Math.abs(an))).toExponential(1)]);
      }
      out.innerHTML = ''; U.table(out, ['weight', 'backprop', 'finite difference', 'relative error'], rows);
    }
    go();
  };

  // ---------- the toy writer: sampling ----------
  W.writerPlay = function (host) {
    Book.head(host, 'What the toy writer writes', 'Pick a kind and a test query, and a temperature. The writer drafts 8 passages (most likely first). Marks: whether the draft names the query’s person or town, and (questions) whether it states the true answer. The relevant passage is shown for comparison (toy).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, ''); let task = 'qa', qi = 0, temp = 0.7, seed = 1, sel;
    W.taskSel(ctr, task, function (v) { task = v; qi = 0; menu(); draw(); });
    function menu() { if (sel) sel.parentNode.remove(); sel = Book.select(ctr, 'query', L.qMenu(task, 20), 0, function (v) { qi = +v; draw(); }); }
    menu();
    Book.select(ctr, 'τ', [0.3, 0.7, 1, 1.5].map(function (v) { return { value: v, label: String(v) }; }), temp, function (v) { temp = +v; draw(); });
    Book.button(ctr, 'resample', function () { seed++; draw(); });
    function draw() {
      const q = L.QS[task][qi], D = L.write(task, qi, { temp: temp, seed: seed }), ent = task === 'list' ? q.title : q.title, ans = answers(task, q);
      let a = 0, e = 0;
      out.innerHTML = '';
      U.table(out, ['draft', 'names ' + L.esc(ent) + '?', task === 'qa' ? 'true answer?' : ''], D.map(function (d) {
        const s = ' ' + d.text + ' ', he = s.indexOf(' ' + ent + ' ') >= 0, ha = ans.length && s.indexOf(' ' + ans[0] + ' ') >= 0; if (he) e++; if (ha) a++;
        return [L.dHtml(d.text, ans), he ? '<span class="ok">✓</span>' : '·', task === 'qa' ? (ha ? '<span class="ok">✓</span>' : '<span class="bad">✗</span>') : ''];
      }));
      note.innerHTML = 'Relevant: ' + L.pHtml(L.P[q.rel[0]], ans) + (q.rel.length > 1 ? ' (+ ' + (q.rel.length - 1) + ' more)' : '') + '<br>' + e + ' of 8 drafts name ' + L.esc(ent) + (task === 'qa' ? '; ' + a + ' of 8 state the true answer' : '') + '.';
    }
    draw();
  };

  // ---------- the toy writer: live instruction tuning ----------
  W.liveWriter = function (host) {
    Book.head(host, 'Instruction-tune a small writer in your browser', 'Train a fresh 16-dimensional writer on the instruction data (another Tiny Wiki, seed 7) and watch its draft for one test question change as the loss falls. The stored main writer is 48-dimensional and trained much longer (toy).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let job, steps = 400;
    Book.select(ctr, 'steps', [200, 400, 800].map(function (v) { return { value: v, label: String(v) }; }), steps, function (v) { steps = +v; });
    Book.button(ctr, 'train', go); Book.button(ctr, 'stop', function () { if (job) job.stop(); });
    let data;
    function go() {
      if (!need(host)) return; if (job) job.stop(); data = data || HY.instData([7]);
      const g = new T5M.Model(Object.assign({ V: RG.V, seed: 3, bos: RG.BOS, eos: RG.EOS }, RG.GEN, { d: 16, f: 64 })), tr = HY.genTrainer(g, data, { steps: steps, batch: 16, lr: 3e-3, seed: 3 }), q = L.QS.qa[0], snaps = [];
      job = U.run(function () { if (!tr.next()) return false; if (tr.step % 100 === 0) snaps.push([tr.step, RG.text(HY.sample(g, HY.gInput('qa', q.q), BT.rng(1), { temp: 0 }).ids)]); }, draw);
      function draw() {
        const sm = []; let s = 0; tr.hist.forEach(function (h, i) { s += h; if ((i + 1) % 20 === 0) { sm.push([i + 1, s / 20]); s = 0; } });
        box.innerHTML = '';
        U.lines(el('div', null, box), [{ name: 'training loss (nats per token, mean of 20 steps)', color: C.hyde, points: sm }], { xlabel: 'step', ylabel: 'loss', ymin: 0, xmin: 0, xmax: steps, height: 180 });
        U.table(box, ['step', 'most likely draft for “' + L.esc(q.q) + '”'], snaps.map(function (x) { return [x[0], L.dHtml(x[1], q.answers)]; }));
        note.innerHTML = 'step ' + tr.step + ' of ' + steps + ' (' + data.length + ' training examples). True answer: <mark>' + L.esc(q.answers[0]) + '</mark>.';
      }
    }
  };

  // ---------- the main toy table ----------
  W.mainTable = function (host) {
    Book.head(host, 'The toy’s Table 1', 'Every system on the toy’s three query sets (mean ± sd over 3 seeds where trained; BM25 and lesson 21’s models are single fixed models). Pick a metric. Red: HyDE; blue: no labels; grey: supervised on Tiny Wiki questions (toy).');
    if (!needR(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host); let met = 'ndcg10', task = 'qa';
    Book.select(ctr, 'metric', METRICS, met, function (v) { met = v; draw(); });
    W.taskSel(ctr, task, function (v) { task = v; draw(); });
    function rows() {
      const r = R(), b = r.base, m = r.main, one = function (x) { return [x, 0]; };
      return [['BM25', 'no labels', function (t) { return one(b[t].bm25[met]); }], ['toy Contriever, query alone', 'no labels', function (t) { return m.enc[t].q[met]; }], ['HyDE (Eq. 8)', 'HyDE', function (t) { return m.enc[t].n8q[met]; }],
        ['toy DPR (lesson 21)', 'supervised', function (t) { return one(b[t].dpr[met]); }], ['toy Contriever-ft', 'supervised', function (t) { return m.ft[t].q[met]; }]];
    }
    function draw() {
      const rs = rows(), col = { 'no labels': '#2b6cb0', HyDE: '#c0392b', supervised: '#718096' };
      U.hbars(box, rs.map(function (r) { const v = r[2](task); return { label: r[0], value: 100 * v[0], note: U.f(100 * v[0], 1), color: col[r[1]] }; }), { max: 100, ticks: [0, 25, 50, 75, 100], width: 600, lw: 200 });
      tab.innerHTML = '';
      U.table(tab, ['system', 'questions', 'claims', 'lists'], rs.map(function (r) { return [r[0] + ' <small class="muted">' + r[1] + '</small>'].concat(['qa', 'claim', 'list'].map(function (t) { const v = r[2](t); return v[1] ? pm(v) : U.f(100 * v[0], 1); })); }));
    }
    draw();
  };

  // ---------- right and wrong facts ----------
  W.factsChart = function (host) {
    Book.head(host, 'Does the fake have to be right?', 'Toy questions set, nDCG@10 with the toy Contriever, for different search keys: the query; a hand-made passage in a random fact wording with a wrong answer; the writer’s 8 drafts (HyDE, Eq. 7 and Eq. 8); a hand-made passage with the true answer. Mean ± sd over 3 seeds (toy).');
    if (!needR(host)) return;
    const r = R(), T = r.encT, e = r.main.enc.qa, f = r.main.facts;
    const rows = [['query alone', T.after.q.ndcg10, C.q], ['passage, wrong answer', T.after.wrong.ndcg10, C.base], ['HyDE, 8 drafts (Eq. 7)', e.n8.ndcg10, C.hyde], ['HyDE, 8 drafts + query (Eq. 8)', e.n8q.ndcg10, C.hyde], ['passage, true answer', T.after.oracle.ndcg10, C.rel]];
    U.hbars(el('div', null, host), rows.map(function (x) { return { label: x[0], value: 100 * x[1][0], note: U.f(100 * x[1][0], 1) + ' ± ' + U.f(100 * x[1][1], 1), color: x[2] }; }), { max: 100, ticks: [0, 25, 50, 75, 100], width: 600, lw: 220 });
    U.note(host, 'In the writer’s drafts for the test questions, <b>' + U.pct(f.entity[0], 1) + '</b> name the question’s person or town, and <b>' + U.pct(f.answer[0], 1) + '</b> state the true answer (mean over seeds). The hand-made passages use one of the corpus’s fact wordings chosen at random, so they may still be worded differently from the relevant passage.');
  };

  // ---------- generated examples (seed 1) ----------
  W.examplesTable = function (host) {
    Book.head(host, 'Drafts from the stored run', 'The first test queries of each kind with three of the 8 drafts the seed-1 writer produced in the stored evaluation, and its most likely (greedy) draft (toy).');
    if (!needR(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host); let task = 'qa';
    W.taskSel(ctr, task, function (v) { task = v; draw(); });
    function draw() {
      out.innerHTML = '';
      U.table(out, ['query', 'three sampled drafts, then the greedy draft'], R().examples[task].map(function (x, i) { const q = L.QS[task][i]; return [L.esc(x.q), x.text.map(function (t) { return L.dHtml(t, answers(task, q)); }).join('<br>') + '<br><i>greedy:</i> ' + L.dHtml(x.greedy, answers(task, q))]; }));
    }
    draw();
  };

  // ---------- N and the query ----------
  W.nCurve = function (host) {
    Book.head(host, 'How many drafts, and with the query or not?', 'nDCG@10 against the number of drafts N, averaging the first N of 8 (Eq. 7, solid) or the first N plus the query (Eq. 8, dashed). The flat line is the query alone. Mean of 3 seeds; pick a query set (toy).');
    if (!needR(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let task = 'qa';
    W.taskSel(ctr, task, function (v) { task = v; draw(); });
    function draw() {
      const e = R().main.enc[task], NS = [1, 2, 4, 8];
      U.lines(box, [{ name: 'Eq. 7: drafts only', color: C.hyde, points: NS.map(function (n) { return [n, 100 * e['n' + n].ndcg10[0]]; }) }, { name: 'Eq. 8: drafts + query', color: C.hyde, dash: true, points: NS.map(function (n) { return [n, 100 * e['n' + n + 'q'].ndcg10[0]]; }) }, { name: 'query alone', color: C.q, points: [[1, 100 * e.q.ndcg10[0]], [8, 100 * e.q.ndcg10[0]]] }, { name: 'greedy draft + query', color: C.base, dash: true, points: [[1, 100 * e.greedyQ.ndcg10[0]], [8, 100 * e.greedyQ.ndcg10[0]]] }], { xlabel: 'N (drafts)', ylabel: 'nDCG@10', xmin: 1, xmax: 8, xticks: [1, 2, 4, 8], ymin: 0, ymax: 100, height: 240 });
      note.innerHTML = TN[task] + ': N = 1 → 8 adds ' + U.f(100 * (e.n8.ndcg10[0] - e.n1.ndcg10[0]), 1) + ' points (Eq. 7); adding the query at N = 8 changes it by ' + U.f(100 * (e.n8q.ndcg10[0] - e.n8.ndcg10[0]), 1) + '.';
    }
    draw();
  };

  // ---------- writers of different sizes (the toy's Table 4) ----------
  W.writerLadder = function (host) {
    Book.head(host, 'The toy’s Table 4: other writers', 'HyDE on the toy Contriever with four writers: 16-, 32- and 48-dimensional writers instruction-tuned from scratch, and the 48-dimensional writer of lesson 22 (pre-trained on the searched Tiny Wiki’s text, then instruction-tuned). nDCG@10, mean ± sd over 3 seeds; final instruction-tuning loss and share of drafts with the true answer (toy).');
    if (!needR(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host); let task = 'qa';
    W.taskSel(ctr, task, function (v) { task = v; draw(); });
    const NAME = { d16: '16-dim writer', d32: '32-dim writer', d48: '48-dim writer (main)', K: '48-dim, pre-trained on the corpus' };
    function draw() {
      const r = R(), rows = [['toy Contriever alone', r.main.enc[task].q.ndcg10, C.q]].concat(['d16', 'd32', 'd48', 'K'].map(function (g) { return [NAME[g], r.wr[g].enc[task].n8q.ndcg10, C.hyde]; }));
      U.hbars(box, rows.map(function (x) { return { label: x[0], value: 100 * x[1][0], note: U.f(100 * x[1][0], 1) + ' ± ' + U.f(100 * x[1][1], 1), color: x[2] }; }), { max: 100, ticks: [0, 25, 50, 75, 100], width: 600, lw: 240 });
      tab.innerHTML = '';
      U.table(tab, ['writer', 'parameters', 'final loss (nats/token)', 'drafts with the true answer'], ['d16', 'd32', 'd48', 'K'].map(function (g) { return [NAME[g], r.genParams[g], U.f(r.genFinal[g][0]), U.pct(r.wr[g].facts.answer[0], 1)]; }));
    }
    draw();
  };

  // ---------- HyDE on fine-tuned encoders (the toy's Table 6) ----------
  W.ftTable = function (host) {
    Book.head(host, 'The toy’s Table 6: HyDE on supervised encoders', 'Each encoder alone and with HyDE vectors from the same drafts (Eq. 8): the unsupervised toy Contriever, the toy Contriever-ft (fine-tuned on Tiny Wiki training questions) and lesson 21’s toy DPR (whose question encoder is replaced by its passage encoder for the drafts). nDCG@10, mean ± sd over 3 seeds (toy).');
    if (!needR(host)) return;
    const m = R().main, enc = [['toy Contriever', 'enc'], ['toy Contriever-ft', 'ft'], ['toy DPR', 'dpr']];
    U.table(host, ['encoder', 'questions', '+ HyDE', 'claims', '+ HyDE', 'lists', '+ HyDE'], enc.map(function (e) { return [e[0]].concat([].concat.apply([], ['qa', 'claim', 'list'].map(function (t) { return [pm(m[e[1]][t].q.ndcg10), pm(m[e[1]][t].n8q.ndcg10)]; }))); }));
    const box = el('div', null, host);
    U.hbars(box, [].concat.apply([], enc.map(function (e) { const a = m[e[1]].qa.q.ndcg10[0], b = m[e[1]].qa.n8q.ndcg10[0]; return [{ label: e[0] + ': HyDE gain (questions)', value: 100 * (b - a) + 50, note: (b >= a ? '+' : '') + U.f(100 * (b - a), 1), color: b >= a ? C.ok : C.bad }]; })), { min: 0, max: 100, ref: 50, width: 600, lw: 260 });
    U.note(host, 'Bars are centred on 0 (the dashed line); right is a gain.');
  };

  // ---------- corpus access ----------
  W.corpusTable = function (host) {
    Book.head(host, 'Does the encoder need to have read the corpus?', 'Two toy Contrievers with the same recipe: one trained on crops of the searched Tiny Wiki, one on crops of another Tiny Wiki (seed 7; same names, other facts), alone and with HyDE (Eq. 8, the main writer). nDCG@10, mean ± sd over 3 seeds (toy).');
    if (!needR(host)) return;
    const r = R(), rows = [['trained on the searched corpus', r.main.enc], ['trained on another Tiny Wiki', r.wB.enc]];
    U.table(host, ['encoder', 'questions', '+ HyDE', 'claims', '+ HyDE', 'lists', '+ HyDE'], rows.map(function (x) { return [x[0]].concat([].concat.apply([], ['qa', 'claim', 'list'].map(function (t) { return [pm(x[1][t].q.ndcg10), pm(x[1][t].n8q.ndcg10)]; }))); }));
    const T = r.encBT;
    U.note(host, 'Hand-made true-answer passages on questions: ' + U.f(100 * r.encT.after.oracle.ndcg10[0], 1) + ' with the first encoder, ' + U.f(100 * T.after.oracle.ndcg10[0], 1) + ' with the second.');
  };

  // ---------- temperature, live ----------
  W.tempSweep = function (host) {
    Book.head(host, 'Sampling temperature, measured', 'Press run: for the first 40 test queries of the chosen kind, the main writer drafts 8 passages at each temperature, and HyDE (Eq. 8) is scored with the toy Contriever. Computed in your browser; one seed (toy).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let task = 'qa', job;
    W.taskSel(ctr, task, function (v) { task = v; });
    Book.button(ctr, 'run', go);
    const TS = [0, 0.3, 0.7, 1, 1.5];
    function go() {
      if (job) job.stop(); const n = Math.min(40, L.QS[task].length), acc = TS.map(function () { return []; }); let k = 0;
      job = U.run(function () {
        if (k >= n * TS.length) return false; const ti = k % TS.length, qi = Math.floor(k / TS.length), q = L.QS[task][qi]; k++;
        const D = TS[ti] === 0 ? [1, 2, 3, 4, 5, 6, 7, 8].map(function () { return L.write(task, qi, { n: 1, temp: 0 })[0]; }) : L.write(task, qi, { temp: TS[ti] });
        acc[ti].push(HY.metrics(L.hyde('enc', q.q, D, true).rank.ids, q.rel).ndcg10);
      }, draw);
      function draw() {
        const m = acc.map(function (a) { return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; });
        U.hbars(box, TS.map(function (t, i) { return { label: 'τ = ' + t + (t === 0 ? ' (greedy)' : t === 0.7 ? ' (paper)' : ''), value: m[i] == null ? null : 100 * m[i], note: m[i] == null ? '' : U.f(100 * m[i], 1), color: t === 0.7 ? C.hyde : C.rel }; }), { max: 100, ticks: [0, 50, 100], width: 560, lw: 150 });
        note.innerHTML = Math.min(n, Math.ceil(k / TS.length)) + ' of ' + n + ' queries done (nDCG@10). At τ = 0 all 8 drafts are the same greedy passage.';
      }
    }
  };

  // ---------- PCA picture ----------
  W.pcaPlot = function (host) {
    Book.head(host, 'The toy’s Figure 3, with PCA', 'The same points as the t-SNE widget of Part IV (query green, HyDE red, drafts pink, relevant blue, nearby passages grey), projected onto their two main directions of variation by PCA. PCA is linear and repeatable: distances on the page are true distances within that plane.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let task = 'list', qi = 0, sel;
    W.taskSel(ctr, task, function (v) { task = v; qi = 0; menu(); draw(); });
    function menu() { if (sel) sel.parentNode.remove(); sel = Book.select(ctr, 'query', L.qMenu(task, 20), 0, function (v) { qi = +v; draw(); }); }
    menu();
    function draw() {
      const F = W.figPoints(task, qi), Y = HY.pca2(F.V); W.scatter(box, Y, F.kinds, F.labels);
      const ri = F.kinds.indexOf('r'), d = function (a, b) { let s = 0; for (let i = 0; i < F.V[a].length; i++) { const x = F.V[a][i] - F.V[b][i]; s += x * x; } return Math.sqrt(s); };
      note.innerHTML = 'Distances in the full space (unit vectors): query → relevant <b>' + U.f(d(0, ri)) + '</b>, HyDE → relevant <b>' + U.f(d(1, ri)) + '</b>. Relevant passages: ' + F.q.rel.length + '.';
    }
    draw();
  };

  // ---------- playground ----------
  W.playground = function (host) {
    Book.head(host, 'Ask Tiny Wiki anything', 'Type a query in Tiny Wiki’s words (people like “kaze”, “momi”; towns like “portton”, “belby”; words like “lives”, “born”, “works”, “river”). Pick the kind of instruction. The toy writer drafts 8 passages; compare the top 5 for BM25, the toy Contriever alone, and HyDE.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, ''); let task = 'qa';
    const inp = el('input', { type: 'text', value: 'who lives in ' + L.W.world.towns[0].name + ' ?', style: 'width:min(420px,100%)' }, ctr);
    W.taskSel(ctr, task, function (v) { task = v; });
    Book.button(ctr, 'search', go);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    function go() {
      const unk = WK.unknown(inp.value), q = WK.basic(inp.value).filter(function (w) { return unk.indexOf(w) < 0; }).join(' ');
      if (!q) { note.innerHTML = 'Type a query in Tiny Wiki’s words.'; return; }
      const D = HY.generate(L.gen('d48'), task, q, 8, BT.rng(Date.now() % 1e6), { temp: 0.7 }).map(function (d) { return { ids: d.ids, toks: HY.dToks(d.ids), text: RG.text(d.ids) }; });
      const h = L.hyde('enc', q, D, true), a = L.queryRank('enc', q), b = L.bm().rank(q).map(function (x) { return x[1]; });
      out.innerHTML = '';
      el('div', { html: '<b>Drafts</b> (3 of 8):' }, out); const ul = el('ul', null, out); D.slice(0, 3).forEach(function (d) { el('li', { html: L.dHtml(d.text) }, ul); });
      U.table(out, ['rank', 'BM25', 'toy Contriever', 'HyDE'], [0, 1, 2, 3, 4].map(function (i) { const c = function (id) { return L.esc(L.P[id].title + ' / ' + L.P[id].text); }; return ['#' + (i + 1), c(b[i]), c(a.ids[i]), c(h.rank.ids[i])]; }));
      note.innerHTML = 'Searched for: <code>' + L.esc(q) + '</code>' + (unk.length ? '. Words Tiny Wiki does not know were dropped: ' + L.esc(unk.join(', ')) : '') + '. Nothing is marked relevant here: your query has no judgements.';
    }
    go();
  };
})();
