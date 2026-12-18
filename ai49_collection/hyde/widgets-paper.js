/* Part IV and V widgets: the paper's tables (paper-data.js, window.PD) as charts, Figure 3's t-SNE run on toy vectors,
   the overview of all eleven query sets, the writer's bias on the toy, the labelled-data life cycle on the toy, and the recap. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, WK = window.WK, RG = window.RG, BT = window.BT, HY = window.HY, PD = window.PD;
  const C = W.C, need = W.need;
  const GC = { unsup: '#2b6cb0', sup: '#718096', HyDE: '#c0392b' };
  const colour = function (r) { return /HyDE/.test(r[0]) ? GC.HyDE : GC[r[1]] || '#2b6cb0'; };

  // a table from the paper as a bar chart of one chosen column, plus the full table with each column's best in bold
  function paperTable(host, title, desc, cols, rows, o) {
    o = o || {}; Book.head(host, title, desc);
    const off = o.off == null ? 2 : o.off, ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host); let c = o.col || 0;
    Book.select(ctr, 'column', cols.map(function (n, i) { return { value: i, label: n }; }), c, function (v) { c = +v; draw(); });
    function draw() {
      const vals = rows.map(function (r) { return r[off + c]; }), mx = Math.max.apply(null, vals);
      U.hbars(box, rows.map(function (r) { return { label: r[0] + (o.size && r[1] ? ' (' + r[1] + ')' : ''), value: r[off + c], color: o.colour ? o.colour(r) : colour(r), note: U.f(r[off + c], 1), bold: r[off + c] === mx }; }), { max: Math.ceil(mx / 10) * 10 + 5, ticks: [0, 25, 50, 75, 100].filter(function (t) { return t <= mx + 10; }), width: 600, lw: 190 });
    }
    const best = cols.map(function (_, j) { return Math.max.apply(null, rows.map(function (r) { return r[off + j]; })); });
    U.table(tab, ['system'].concat(cols), rows.map(function (r) { return [r[0] + (o.size && r[1] ? ' <small>(' + r[1] + ')</small>' : '') + (o.group && r[1] ? ' <small class="muted">' + (r[1] === 'sup' ? 'supervised' : 'no labels') + '</small>' : '')].concat(cols.map(function (_, j) { const v = r[off + j]; return v === best[j] ? '<b>' + U.f(v, 1) + '</b>' : U.f(v, 1); })); }));
    if (o.note) U.note(host, o.note);
    draw();
  }

  W.corporaSizes = function (host) {
    Book.head(host, 'How big is each corpus?', 'Corpus sizes as listed in Appendix A.3 of the paper, on a log scale, with the toy’s Tiny Wiki for comparison.');
    const parse = function (s) { const m = /([\d.]+)([KM])/.exec(s); return +m[1] * (m[2] === 'M' ? 1e6 : 1e3); };
    const rows = Object.keys(PD.corpora).map(function (k) { return [k, parse(PD.corpora[k])]; }).concat(PD.t3cols.map(function (k) { return ['Mr.TyDi ' + PD.t3langs[k][0], parse(PD.t3langs[k][1])]; })).sort(function (a, b) { return b[1] - a[1]; });
    rows.push(['Tiny Wiki (toy)', L.P.length]);
    U.hbars(el('div', null, host), rows.map(function (r) { return { label: r[0], value: Math.log10(r[1]), note: r[1] >= 1e6 ? U.f(r[1] / 1e6, 2) + 'M' : r[1] >= 1e3 ? U.f(r[1] / 1e3, 2) + 'K' : String(r[1]), color: /toy/.test(r[0]) ? C.hyde : C.rel }; }), { min: 2, max: 7.5, ticks: [2, 3, 4, 5, 6, 7], tickFmt: function (t) { return U.p10(t); }, width: 600, lw: 170 });
    const big = rows[0];
    U.note(host, 'The largest corpus (' + big[0] + ', ' + PD.corpora[big[0]] + ' documents) is ' + U.int(big[1] / L.P.length) + ' times the toy’s.');
  };

  W.table1 = function (host) { paperTable(host, 'Table 1: web search (TREC DL19, DL20)', 'The paper’s numbers. Red: HyDE; blue: other systems without relevance labels; grey: supervised, fine-tuned on MS MARCO. Pick a column.', PD.t1cols, PD.t1, { col: 1, group: true, note: 'HyDE vs Contriever, DL19 nDCG@10: +' + U.f(61.3 - 44.5, 1) + ' points; vs the best supervised system (ANCE 64.5): ' + U.f(61.3 - 64.5, 1) + '.' }); };
  W.table2ndcg = function (host) { paperTable(host, 'Table 2: BEIR low-resource tasks, nDCG@10', 'The paper’s numbers for seven BEIR datasets. Red: HyDE; blue: no labels; grey: supervised on MS MARCO and transferred.', PD.t2cols, PD.t2ndcg, { col: 2, group: true }); };
  W.table2recall = function (host) { paperTable(host, 'Table 2: BEIR low-resource tasks, Recall@100', 'The same systems, scored by the fraction of relevant documents in the top 100.', PD.t2cols, PD.t2recall, { col: 2, group: true }); };
  W.table3 = function (host) { paperTable(host, 'Table 3: Mr.TyDi, MRR@100', 'Four languages. HyDE uses mContriever as its encoder; the supervised rows were fine-tuned on MS MARCO (mContriever-ft also has retrieval-specific pre-training).', PD.t3cols.map(function (k) { return k + ' (' + PD.t3langs[k][0] + ')'; }), PD.t3, { group: true }); };
  W.table4 = function (host) { paperTable(host, 'Table 4: other writers', 'HyDE on the unsupervised Contriever with three instruction-following writers (sizes from the paper; InstructGPT’s is not given).', PD.t4cols, PD.t4, { col: 1, size: true, colour: function (r) { return /HyDE/.test(r[0]) ? GC.HyDE : GC.unsup; } }); };
  W.table5 = function (host) { paperTable(host, 'Table 5: instructions or three examples', 'HyDE with InstructGPT (instructions) against base GPT-3 prompted with three examples, nDCG@10.', PD.t5cols, PD.t5, { off: 1, colour: function (r) { return /HyDE/.test(r[0]) ? GC.HyDE : GC.unsup; } }); };
  W.table6 = function (host) { paperTable(host, 'Table 6: HyDE on fine-tuned encoders', 'Two supervised encoders with and without HyDE query vectors. The gain is shown below.', PD.t6cols, PD.t6, { col: 1, size: true, colour: function (r) { return /HyDE/.test(r[0]) ? GC.HyDE : GC.sup; }, note: PD.t6cols.map(function (c, j) { return c + ': Contriever-ft +' + U.f(PD.t6[1][2 + j] - PD.t6[0][2 + j], 1) + ', GTR-XL +' + U.f(PD.t6[3][2 + j] - PD.t6[2][2 + j], 1); }).join('; ') + '.' }); };

  // ---------- Figure 3: t-SNE of toy vectors ----------
  function tsne(X, o) {   // exact t-SNE (van der Maaten and Hinton, 2008): perplexity-calibrated P, Student-t Q, gradient descent with momentum
    o = Object.assign({ perp: 5, iters: 400, lr: 50, seed: 1 }, o || {}); const n = X.length, r = BT.rng(o.seed), D = [];
    for (let i = 0; i < n; i++) { D.push([]); for (let j = 0; j < n; j++) { let s = 0; for (let k = 0; k < X[i].length; k++) { const d = X[i][k] - X[j][k]; s += d * d; } D[i].push(s); } }
    const P = []; for (let i = 0; i < n; i++) {
      let lo = 1e-10, hi = 1e10, beta = 1, row;
      for (let it = 0; it < 60; it++) { row = D[i].map(function (d, j) { return j === i ? 0 : Math.exp(-d * beta); }); const z = row.reduce(function (a, b) { return a + b; }, 0) || 1e-12; let H = 0; row = row.map(function (p) { return p / z; }); row.forEach(function (p) { if (p > 1e-12) H -= p * Math.log(p); }); if (H > Math.log(o.perp)) { lo = beta; beta = hi > 1e9 ? beta * 2 : (beta + hi) / 2; } else { hi = beta; beta = (beta + lo) / 2; } }
      P.push(row);
    }
    const Ps = P.map(function (row, i) { return row.map(function (p, j) { return Math.max((p + P[j][i]) / (2 * n), 1e-12); }); });
    let Y = X.map(function () { return [(r() - 0.5) * 1e-2, (r() - 0.5) * 1e-2]; }), V = X.map(function () { return [0, 0]; });
    for (let it = 0; it < o.iters; it++) {
      const ex = it < 100 ? 4 : 1, num = []; let Z = 0;
      for (let i = 0; i < n; i++) { num.push([]); for (let j = 0; j < n; j++) { const q = i === j ? 0 : 1 / (1 + Math.pow(Y[i][0] - Y[j][0], 2) + Math.pow(Y[i][1] - Y[j][1], 2)); num[i].push(q); Z += q; } }
      const mom = it < 100 ? 0.5 : 0.8;
      for (let i = 0; i < n; i++) { const g = [0, 0]; for (let j = 0; j < n; j++) { const m = 4 * (ex * Ps[i][j] - num[i][j] / Z) * num[i][j]; g[0] += m * (Y[i][0] - Y[j][0]); g[1] += m * (Y[i][1] - Y[j][1]); } V[i][0] = mom * V[i][0] - o.lr * g[0]; V[i][1] = mom * V[i][1] - o.lr * g[1]; }
      for (let i = 0; i < n; i++) { Y[i][0] += V[i][0]; Y[i][1] += V[i][1]; }
    }
    return Y;
  }
  W.scatter = function (box, Y, kinds, labels) {   // kinds: 'q' green, 'h' red (HyDE), 'r' blue (relevant), 'd' grey (other), 'g' pink (one document)
    box.innerHTML = ''; const xs = Y.map(function (p) { return p[0]; }), ys = Y.map(function (p) { return p[1]; }), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    const s = U.svg(box, 420, 300), X = function (x) { return 20 + 380 * (x - x0) / ((x1 - x0) || 1); }, Yf = function (y) { return 280 - 260 * (y - y0) / ((y1 - y0) || 1); };
    const col = { q: '#2f855a', h: '#c0392b', r: '#2b6cb0', d: '#a0aec0', g: '#e8a0a0' }, rad = { q: 7, h: 7, r: 6, d: 3.5, g: 4 };
    ['d', 'g', 'r', 'q', 'h'].forEach(function (k) { Y.forEach(function (p, i) { if (kinds[i] !== k) return; const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('cx', X(p[0])); c.setAttribute('cy', Yf(p[1])); c.setAttribute('r', rad[k]); c.setAttribute('fill', col[k]); c.setAttribute('stroke', 'var(--panel)'); if (labels && labels[i]) { const t = document.createElementNS('http://www.w3.org/2000/svg', 'title'); t.textContent = labels[i]; c.appendChild(t); } s.appendChild(c); }); });
    U.legend(box, [{ name: 'query f(q)', color: col.q }, { name: 'HyDE v̂', color: col.h }, { name: 'one hypothetical document', color: col.g }, { name: 'relevant passage', color: col.r }, { name: 'other nearby passage', color: col.d }]);
  };
  W.figPoints = function (task, qi) {   // the toy vectors for one query: q, HyDE, 8 documents, relevant passages, 30 nearest other passages (to either)
    const q = L.QS[task][qi], D = L.write(task, qi), h = L.hyde('enc', q.q, D, true), idx = L.index('enc'), a = L.queryRank('enc', q.q);
    const near = {}; h.rank.ids.slice(0, 15).concat(a.ids.slice(0, 15)).forEach(function (id) { if (q.rel.indexOf(id) < 0) near[id] = 1; });
    const others = Object.keys(near).map(Number), V = [h.vq, h.v].concat(h.vs.slice(0, 8), q.rel.map(function (id) { return idx[id]; }), others.map(function (id) { return idx[id]; }));
    const kinds = ['q', 'h'].concat(D.map(function () { return 'g'; }), q.rel.map(function () { return 'r'; }), others.map(function () { return 'd'; }));
    const labels = ['query: ' + q.q, 'HyDE vector'].concat(D.map(function (d) { return 'hypothetical: ' + d.text; }), q.rel.map(function (id) { return 'relevant: ' + L.P[id].title + ' / ' + L.P[id].text; }), others.map(function (id) { return L.P[id].title + ' / ' + L.P[id].text; }));
    return { V: V.map(HY.norm), kinds: kinds, labels: labels, q: q };
  };
  W.tsne = function (host) {
    Book.head(host, 'A t-SNE picture of toy vectors', 'Like Figure 3, but with the toy: the query vector (green), the HyDE vector (red), its 8 documents (pink), the relevant passage(s) (blue) and the nearest other passages (grey), all unit-normalised, squashed to 2-D by a t-SNE computed in your browser. Change the seed: the picture changes, the neighbourhoods mostly do not. Hover a dot for its text.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let task = 'list', qi = 0, seed = 1, sel;
    W.taskSel(ctr, task, function (v) { task = v; qi = 0; menu(); draw(); });
    function menu() { if (sel) sel.parentNode.remove(); sel = Book.select(ctr, 'query', L.qMenu(task, 20), 0, function (v) { qi = +v; draw(); }); }
    menu();
    Book.button(ctr, 'new seed', function () { seed++; draw(); });
    function draw() {
      box.innerHTML = '<p class="muted">computing…</p>';
      U.later(function () {
        const F = W.figPoints(task, qi), Y = tsne(F.V, { seed: seed, perp: 6 }); W.scatter(box, Y, F.kinds, F.labels);
        const d = function (a, b) { return Math.hypot(Y[a][0] - Y[b][0], Y[a][1] - Y[b][1]); }, ri = F.kinds.indexOf('r');
        const cq = L.cos(F.V[0], F.V[ri]), ch = L.cos(F.V[1], F.V[ri]);
        note.innerHTML = 'In the full space: cosine(query, relevant) = <b>' + U.f(cq) + '</b>, cosine(HyDE, relevant) = <b>' + U.f(ch) + '</b>. On this picture: distance query→relevant ' + U.f(d(0, ri), 1) + ', HyDE→relevant ' + U.f(d(1, ri), 1) + ' (t-SNE units, seed ' + seed + ').';
      });
    }
    draw();
  };

  // ---------- all eleven query sets ----------
  W.overview = function (host) {
    Book.head(host, 'HyDE’s gain on every query set', 'For each of the 11 query sets: HyDE minus its own unsupervised encoder (bars), and the share of the gap to the fine-tuned encoder that HyDE closes, (HyDE − unsup.) / (fine-tuned − unsup.). Headline metric of each collection; numbers from Tables 1–3.');
    const rows = [];
    [['DL19', 1], ['DL20', 4]].forEach(function (d) { rows.push([d[0], PD.t1[1][2 + d[1]], PD.t1[2][2 + d[1]], PD.t1[5][2 + d[1]], 'nDCG@10']); });
    PD.t2cols.forEach(function (c, j) { rows.push([c, PD.t2ndcg[1][2 + j], PD.t2ndcg[2][2 + j], PD.t2ndcg[5][2 + j], 'nDCG@10']); });
    PD.t3cols.forEach(function (c, j) { rows.push(['Mr.TyDi ' + c, PD.t3[1][2 + j], PD.t3[2][2 + j], PD.t3[6][2 + j], 'MRR@100']); });
    U.hbars(el('div', null, host), rows.map(function (r) { return { label: r[0], value: r[2] - r[1], note: '+' + U.f(r[2] - r[1], 1), color: GC.HyDE }; }), { max: 35, ticks: [0, 10, 20, 30], width: 600, lw: 150 });
    U.table(host, ['query set', 'metric', 'unsup.', 'HyDE', 'fine-tuned', 'gap closed'], rows.map(function (r) { const g = (r[2] - r[1]) / (r[3] - r[1]); return [r[0], r[4], U.f(r[1], 1), U.f(r[2], 1), U.f(r[3], 1), g > 1 ? '<b>' + U.pct(g) + '</b>' : U.pct(g)]; }));
    const above = rows.filter(function (r) { return r[2] > r[3]; }).length, mean = rows.reduce(function (s, r) { return s + r[2] - r[1]; }, 0) / rows.length;
    U.note(host, 'Mean gain ' + U.f(mean, 1) + ' points over 11 sets; HyDE beats the fine-tuned encoder on ' + above + ' of them.');
  };

  // ---------- the writer's bias on the toy ----------
  W.biasProbe = function (host) {
    Book.head(host, 'What does the toy writer like to write about?', 'Press run: the toy writer drafts 8 passages for each of the first 40 test questions about places (where someone lives or was born). The chart counts which towns it names in its drafts, against how often each town is the true answer to those questions (toy).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let job;
    Book.button(ctr, 'run', go);
    function go() {
      if (job) job.stop(); const Q = L.QS.qa.filter(function (q) { return q.kind === 'home' || q.kind === 'born'; }).slice(0, 40), towns = L.W.world.towns.map(function (t) { return t.name; }), cw = {}, ct = {}; let i = 0, nd = 0;
      towns.forEach(function (t) { cw[t] = 0; ct[t] = 0; }); Q.forEach(function (q) { if (ct[q.answers[0]] != null) ct[q.answers[0]]++; });
      job = U.run(function () {
        if (i >= Q.length) return false; const q = Q[i++], qi = L.QS.qa.indexOf(q);
        L.write('qa', qi).forEach(function (d) { const s = ' ' + d.text + ' '; nd++; towns.forEach(function (t) { if (s.indexOf(' ' + t + ' ') >= 0) cw[t]++; }); });
      }, draw);
      function draw() {
        const tw = Object.keys(cw).reduce(function (s, k) { return s + cw[k]; }, 0) || 1, tt = Q.length, top = towns.slice().sort(function (a, b) { return cw[b] - cw[a]; }).slice(0, 10);
        box.innerHTML = '';
        U.table(box, ['town', 'share of towns named in drafts', 'share of true answers'], top.map(function (t) { return [t, U.pct(cw[t] / tw, 1), U.pct(ct[t] / tt, 1)]; }));
        const top3 = top.slice(0, 3).reduce(function (s, t) { return s + cw[t]; }, 0) / tw;
        note.innerHTML = i + ' of ' + Q.length + ' questions, ' + nd + ' drafts. The three most-written towns account for <b>' + U.pct(top3) + '</b> of the towns named; they are the answer to ' + U.pct(top.slice(0, 3).reduce(function (s, t) { return s + ct[t]; }, 0) / tt) + ' of these questions.';
      }
    }
    go();
  };

  // ---------- the life cycle: a few labels on the toy ----------
  W.lifecycle = function (host) {
    Book.head(host, 'From HyDE to a supervised retriever', 'The paper’s suggested life cycle, on the toy: start with HyDE, then fine-tune the encoder on the first k labelled training questions (k = 0 is no fine-tuning). Press run to fine-tune the toy Contriever in your browser (100 steps) and compare its plain query vectors with HyDE on the test questions (toy; one seed).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let k = 100, job;
    Book.select(ctr, 'labelled questions k', [0, 25, 100, 400, 1000].map(function (v) { return { value: v, label: String(v) }; }), k, function (v) { k = +v; });
    Book.button(ctr, 'run', go);
    const R = L.R;
    function go() {
      if (job) job.stop(); const enc = L.freshEnc('enc'), Q = L.W.train.slice(0, k).map(function (q) { return { q: q.q, gold: q.gold }; });
      const tr = k ? HY.ftTrainer(enc, Q, L.P, { batch: Math.min(32, k), epochs: Math.max(1, Math.ceil(100 / Math.max(1, Math.floor(k / Math.min(32, k))))), lr: 5e-4 }) : null; let st = 0, phase = 0, idx, qi = 0; const acc = [];
      job = U.run(function () {
        if (phase === 0) { if (tr && st < 100 && tr.next()) { st++; return true; } phase = 1; idx = L.P.map(function (p) { return enc.embed(HY.pToks(p)); }); return true; }
        if (qi >= L.QS.qa.length) return false; const q = L.QS.qa[qi++]; acc.push(HY.metrics(HY.rank(enc.embed(HY.qToks(q.q)), idx).ids, q.rel).ndcg10);
      }, draw);
      function draw() {
        const m = acc.length ? acc.reduce(function (s, x) { return s + x; }, 0) / acc.length : null, hy = R && R.main ? R.main.enc.qa.n8q.ndcg10[0] : null;
        U.hbars(box, [{ label: 'HyDE, no labels (stored, 3 seeds)', value: hy != null ? 100 * hy : null, note: hy != null ? U.f(100 * hy, 1) : '', color: C.hyde }, { label: 'fine-tuned on k = ' + k, value: m != null ? 100 * m : null, note: m != null ? U.f(100 * m, 1) : '', color: C.ft }], { max: 100, ticks: [0, 50, 100], width: 560, lw: 230 });
        note.innerHTML = phase === 0 ? 'fine-tuning: step ' + st + ' of 100…' : 'evaluated ' + acc.length + ' of ' + L.QS.qa.length + ' test questions (nDCG@10).';
      }
    }
  };

  // ---------- the recap: paper and toy side by side ----------
  W.recap = function (host) {
    Book.head(host, 'The paper and the toy, side by side', 'The paper’s headline numbers next to the toy’s (mean of 3 seeds, questions set). Where they agree is the mechanism; the sizes differ by orders of magnitude.');
    const R = L.R; if (!R || !R.main) { U.note(host, 'The stored toy results did not load.'); return; }
    const m = R.main, f = function (x) { return U.f(100 * x[0], 1); }, B = R.base;
    U.table(host, ['', 'paper: DL19 nDCG@10', 'toy: questions nDCG@10'], [
      ['BM25', '50.6', U.f(100 * B.qa.bm25.ndcg10, 1)],
      ['unsupervised encoder alone (Contriever / toy)', '44.5', f(m.enc.qa.q.ndcg10)],
      ['HyDE (InstructGPT / toy writer)', '61.3', f(m.enc.qa.n8q.ndcg10)],
      ['supervised DPR', '62.2', U.f(100 * B.qa.dpr.ndcg10, 1)],
      ['fine-tuned encoder (Contriever-ft / toy)', '62.1', f(m.ft.qa.q.ndcg10)],
      ['fine-tuned encoder + HyDE', '67.4', f(m.ft.qa.n8q.ndcg10)]]);
  };
})();
