/* Part IV and V widgets: the paper's tables (paper-data.js) and a few calculators; the anisotropy and retrieval widgets use the toy models. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, SB = window.SB, NW = window.NW, PD = window.PD, BT = window.BT;
  const fam = function (name) { return /SRoBERTa/.test(name) ? U.C.purple : /SBERT/.test(name) ? 'var(--accent)' : /^BERT-/.test(name) ? U.C.red : U.C.grey; };

  W.table1 = function (host) {
    Book.head(host, 'Table 1: STS without STS training', 'Spearman ρ × 100 between cosine and gold scores. Pick a column to rank the models; pick two rows to compute their difference.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), tab = el('div', null, host), out = U.out(host);
    let col = 7, a = 8, b = 3;
    const names = PD.t1.map(function (r, i) { return { value: i, label: r[0] }; });
    Book.select(ctr, 'column', PD.stsCols.map(function (c, i) { return { value: i, label: c }; }), col, function (v) { col = +v; draw(); });
    Book.select(ctr, 'row A', names, a, function (v) { a = +v; draw(); });
    Book.select(ctr, 'row B', names, b, function (v) { b = +v; draw(); });
    function draw() {
      const rows = PD.t1.map(function (r) { return { label: r[0], value: r[1][col], text: U.f(r[1][col]), color: fam(r[0]) }; }).sort(function (x, y) { return y.value - x.value; });
      U.hbars(chart, rows, { min: 0, max: 90, lw: 210, ticks: [0, 30, 60, 90] });
      tab.innerHTML = ''; U.table(tab, ['Model'].concat(PD.stsCols), PD.t1.map(function (r) { const best = function (j) { return Math.max.apply(null, PD.t1.map(function (q) { return q[1][j]; })); }; return [r[0]].concat(r[1].map(function (x, j) { return x === best(j) ? '<b>' + U.f(x) + '</b>' : U.f(x); })); }));
      out.innerHTML = PD.stsCols[col] + ': ' + PD.t1[a][0] + ' − ' + PD.t1[b][0] + ' = ' + U.f(PD.t1[a][1][col]) + ' − ' + U.f(PD.t1[b][1][col]) + ' = <b>' + U.f(PD.t1[a][1][col] - PD.t1[b][1][col]) + '</b> points.';
    }
    draw();
  };

  W.anisotropy = function (host) {
    Book.head(host, 'Cosines of random pairs, and what centring does (toy)', 'Cosines of 400 random toy sentence pairs. “Centred” subtracts the mean embedding of 2,000 toy sentences before the cosine. Spearman ρ × 100 on the toy STS test pairs is shown for each.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = U.out(host);
    let key = 'base', centre = false;
    Book.select(ctr, 'embedding', [{ value: 'base', label: 'avg. toy BERT' }, { value: 'cls', label: 'toy BERT [CLS]' }, { value: 'nli', label: 'toy SBERT-NLI' }], key, function (v) { key = v; draw(); });
    const cb = el('label', null, ctr), chk = el('input', { type: 'checkbox' }, cb); cb.appendChild(document.createTextNode(' centre (subtract the mean)'));
    chk.addEventListener('change', function () { centre = chk.checked; draw(); });
    const pool = NW.stsSet(1000, 104).flatMap(function (p) { return [p.a, p.b]; }), test = NW.stsSet(600, 101);
    function draw() {
      const E0 = L.embedFn(key), V = pool.map(E0), D = V[0].length, mu = new Array(D).fill(0); V.forEach(function (v) { v.forEach(function (x, j) { mu[j] += x / V.length; }); });
      const E = centre ? function (t) { return E0(t).map(function (x, j) { return x - mu[j]; }); } : E0;
      const r = BT.rng(9), cs = []; for (let i = 0; i < 400; i++) cs.push(SB.cos(E(pool[Math.floor(r() * pool.length)]), E(pool[Math.floor(r() * pool.length)])));
      const bins = new Array(20).fill(0); cs.forEach(function (c) { bins[Math.min(19, Math.floor((c + 1) * 10))]++; });
      Book.chart.bars(chart, bins.map(function (n, i) { return { label: i % 2 ? '' : U.f(-1 + i * 0.1, 1), value: n, note: n ? n : '' }; }), { color: 'var(--accent)' });
      const rho = SB.stsEval(E, test).spearman, mc = cs.reduce(function (a, b) { return a + b; }) / cs.length, mn = Math.sqrt(mu.reduce(function (a, b) { return a + b * b; }, 0)), vn = V.reduce(function (a, v) { return a + Math.sqrt(v.reduce(function (s, x) { return s + x * x; }, 0)); }, 0) / V.length;
      out.innerHTML = 'Mean cosine of random pairs: <b>' + U.f(mc, 3) + '</b>. Length of the mean vector: ' + U.f(mn, 2) + ' (average embedding length ' + U.f(vn, 2) + '). Toy STS Spearman: <b>' + U.f(rho, 1) + '</b>. Bins run from −1 to 1 in steps of 0.1.';
    }
    draw();
  };

  W.dimContrib = function (host) {
    Book.head(host, 'Which dimensions make the cosine? (toy)', 'cos(u, v) is a sum over dimensions of u_j v_j / (‖u‖‖v‖). The bars show the 10 largest terms for one pair. When a few dimensions are large in every sentence, they dominate every cosine, whatever the pair.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = U.out(host);
    let key = 'base', pi = 0;
    const PAIRS = [['the dog barks .', 'the film was great .'], ['the cat can jump .', 'the cat can not jump .'], ['tom likes the cow .', 'tom likes the cow .']];
    Book.select(ctr, 'embedding', [{ value: 'base', label: 'avg. toy BERT' }, { value: 'nli', label: 'toy SBERT-NLI' }], key, function (v) { key = v; draw(); });
    Book.select(ctr, 'pair', PAIRS.map(function (p, i) { return { value: i, label: p[0] + ' | ' + p[1] }; }), pi, function (v) { pi = +v; draw(); });
    function draw() {
      const E = L.embedFn(key), u = E(PAIRS[pi][0]), v = E(PAIRS[pi][1]), nu = Math.sqrt(u.reduce(function (a, b) { return a + b * b; }, 0)), nv = Math.sqrt(v.reduce(function (a, b) { return a + b * b; }, 0));
      const t = u.map(function (x, j) { return { j: j, c: x * v[j] / (nu * nv) }; }), tot = t.reduce(function (a, b) { return a + b.c; }, 0), top = t.slice().sort(function (a, b) { return Math.abs(b.c) - Math.abs(a.c); });
      U.hbars(chart, top.slice(0, 10).map(function (d) { return { label: 'dim ' + d.j, value: Math.abs(d.c), text: U.f(d.c, 3), color: d.c >= 0 ? U.C.orange : U.C.blue }; }), { min: 0, lw: 70 });
      const top3 = top.slice(0, 3).reduce(function (a, b) { return a + b.c; }, 0);
      out.innerHTML = 'cos = sum of all 32 terms = <b>' + U.f(tot, 3) + '</b>; the 3 largest terms alone give ' + U.f(top3, 3) + '. Largest dimensions here: ' + top.slice(0, 3).map(function (d) { return d.j; }).join(', ') + '. Try the first pair (unrelated) on both embeddings.';
    }
    draw();
  };

  W.table2 = function (host) {
    Book.head(host, 'Table 2: the STS benchmark test set', 'Spearman ρ × 100; trained rows are mean ± standard deviation over 10 seeds (the whiskers). Red: BERT cross-encoder; teal: SBERT; purple: SRoBERTa; grey: not trained for STS.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    let size = 'base';
    Book.select(ctr, 'model size', ['base', 'large'], size, function (v) { size = v; draw(); });
    function draw() {
      const rows = []; PD.t2.forEach(function (g, gi) { g[1].forEach(function (r) { if (gi === 0 || r[0].indexOf(size) >= 0) rows.push({ g: g[0], n: r[0], v: r[1], sd: r[2] }); }); });
      box.innerHTML = ''; const lw = 210, Wd = 640, rh = 24, H = rows.length * rh + 30, svg = U.svg(box, Wd, H, 360), X = function (v) { return lw + (Wd - lw - 60) * (v - 40) / 50; };
      [40, 50, 60, 70, 80, 90].forEach(function (t) { U.text(svg, X(t), H - 6, t, { s: 11 }); });
      rows.forEach(function (r, i) {
        const y = 6 + i * rh; U.text(svg, lw - 8, y + 15, r.n, { a: 'end', s: 11.5 });
        const bar = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); bar.setAttribute('x', lw); bar.setAttribute('y', y + 3); bar.setAttribute('width', Math.max(1, X(r.v) - lw)); bar.setAttribute('height', rh - 8); bar.setAttribute('rx', 3); bar.setAttribute('fill', fam(r.n)); svg.appendChild(bar);
        if (r.sd) { const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line'); ln.setAttribute('x1', X(r.v - r.sd)); ln.setAttribute('x2', X(r.v + r.sd)); ln.setAttribute('y1', y + rh / 2); ln.setAttribute('y2', y + rh / 2); ln.setAttribute('stroke', 'var(--ink)'); ln.setAttribute('stroke-width', 2); svg.appendChild(ln); }
        U.text(svg, X(r.v + (r.sd || 0)) + 6, y + 15, U.f(r.v) + (r.sd ? ' ± ' + U.f(r.sd) : ''), { a: 'start', s: 11 });
      });
      const g = function (gi, re) { return PD.t2[gi][1].filter(function (r) { return re.test(r[0]) && r[0].indexOf(size) >= 0; })[0][1]; };
      const bS = g(1, /^BERT-/), sS = g(1, /^SBERT-/), bN = g(2, /^BERT-/), sN = g(2, /^SBERT-/);
      out.innerHTML = size + ': NLI first adds ' + U.f(sN - sS) + ' points to SBERT (' + U.f(sS) + ' → ' + U.f(sN) + ') and ' + U.f(bN - bS) + ' to the BERT cross-encoder (' + U.f(bS) + ' → ' + U.f(bN) + '). With both data sets the cross-encoder leads by <b>' + U.f(bN - sN) + '</b>.';
    }
    draw();
  };

  W.table3 = function (host) {
    Book.head(host, 'Table 3: Argument Facet Similarity', 'Pearson r and Spearman ρ (× 100). Pick the measure; the note computes the gap between the BERT cross-encoder and SBERT in each set-up.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = U.out(host);
    let m = 2;
    Book.select(ctr, 'measure', [{ value: 2, label: 'Spearman ρ' }, { value: 1, label: 'Pearson r' }], m, function (v) { m = +v; draw(); });
    function draw() {
      const rows = []; PD.t3.forEach(function (g) { rows.push({ label: '— ' + g[0] + ' —', value: null, bold: true }); g[1].forEach(function (r) { rows.push({ label: r[0], value: r[m], text: r[m] == null ? '–' : U.f(r[m]), color: fam(r[0]) }); }); });
      U.hbars(chart, rows, { min: 0, max: 90, lw: 210, ticks: [0, 30, 60, 90] });
      const gap = function (gi, sz) { const R = PD.t3[gi][1], b = R.filter(function (r) { return r[0] === 'BERT-AFS-' + sz; })[0], s = R.filter(function (r) { return r[0] === 'SBERT-AFS-' + sz; })[0]; return b[m] - s[m]; };
      out.innerHTML = 'BERT − SBERT, 10-fold: base ' + U.f(gap(1, 'base')) + ', large ' + U.f(gap(1, 'large')) + ' · cross-topic: base <b>' + U.f(gap(2, 'base')) + '</b>, large <b>' + U.f(gap(2, 'large')) + '</b>.';
    }
    draw();
  };

  W.table4 = function (host) {
    Book.head(host, 'Table 4: Wikipedia section triplets', 'Accuracy on 222,957 test triplets (is the positive closer to the anchor than the negative?). The note converts accuracy differences into triplets.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = U.out(host);
    let a = 3;
    Book.select(ctr, 'compare with Dor et al.', PD.t4.map(function (r, i) { return { value: i, label: r[0] }; }), a, function (v) { a = +v; draw(); });
    function draw() {
      U.hbars(chart, PD.t4.map(function (r) { return { label: r[0], value: r[1], text: String(r[1]), color: fam(r[0]) }; }), { min: 0.5, max: 0.85, lw: 180, ticks: [0.5, 0.6, 0.7, 0.8] });
      const d = PD.t4[a][1] - 0.74;
      out.innerHTML = PD.t4[a][0] + ' − Dor et al. = ' + U.f(d, 4) + ' → about <b>' + U.int(Math.abs(d) * PD.wiki.test) + '</b> more test triplets ' + (d >= 0 ? 'right' : 'wrong') + ' out of ' + U.int(PD.wiki.test) + '. Chance is 0.5.';
    }
    draw();
  };

  W.table5 = function (host) {
    Book.head(host, 'Table 5: SentEval', 'Accuracy of a logistic regression trained on frozen embeddings (10-fold cross-validation). Pick a task; the table bolds the best per column and counts how many tasks each model wins.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), tab = el('div', null, host);
    let col = 7;
    Book.select(ctr, 'task', PD.seCols.map(function (c, i) { return { value: i, label: c }; }), col, function (v) { col = +v; draw(); });
    function draw() {
      U.hbars(chart, PD.t5.map(function (r) { return { label: r[0], value: r[1][col], text: U.f(r[1][col]), color: fam(r[0]) }; }).sort(function (x, y) { return y.value - x.value; }), { min: 60, max: 100, lw: 210, ticks: [60, 70, 80, 90, 100] });
      const best = PD.seCols.map(function (_, j) { return Math.max.apply(null, PD.t5.map(function (r) { return r[1][j]; })); });
      tab.innerHTML = ''; U.table(tab, ['Model'].concat(PD.seCols, ['wins (of 7)']), PD.t5.map(function (r) { return [r[0]].concat(r[1].map(function (x, j) { return x === best[j] ? '<b>' + U.f(x, j === 5 ? 1 : 2) + '</b>' : U.f(x, j === 5 ? 1 : 2); }), [r[1].slice(0, 7).filter(function (x, j) { return x === best[j]; }).length]); }));
    }
    draw();
  };

  W.table6 = function (host) {
    Book.head(host, 'Table 6: the ablation', 'STSb development set, Spearman ρ × 100, mean of 10 seeds. Left: pooling, for both objectives. Right: the classifier’s input features (NLI, MEAN pooling).');
    const box = el('div', { class: 'cols2' }, host), out = U.out(host);
    const a = el('div', null, box), b = el('div', null, box);
    const rows = []; PD.t6pool.forEach(function (r) { rows.push({ label: r[0] + ' · NLI', value: r[1], text: U.f(r[1]), color: 'var(--accent)' }); rows.push({ label: r[0] + ' · STSb', value: r[2], text: U.f(r[2]), color: U.C.orange }); });
    U.hbars(a, rows, { min: 60, max: 90, lw: 110, width: 420, ticks: [60, 70, 80, 90] });
    U.hbars(b, PD.t6cat.map(function (r) { return { label: r[0], value: r[1], text: U.f(r[1]), bold: r[0] === '(u, v, |u − v|)' }; }), { min: 60, max: 85, lw: 170, width: 460, ticks: [60, 70, 80] });
    const g = function (k) { return PD.t6cat.filter(function (r) { return r[0] === k; })[0][1]; };
    out.innerHTML = 'Adding |u − v| to (u, v): +' + U.f(g('(u, v, |u − v|)') - g('(u, v)')) + '. Adding u ∗ v to (u, v, |u − v|): ' + U.f(g('(u, v, |u − v|, u ∗ v)') - g('(u, v, |u − v|)')) + '. MAX against MEAN: NLI ' + U.f(PD.t6pool[1][1] - PD.t6pool[0][1]) + ', STSb regression ' + U.f(PD.t6pool[1][2] - PD.t6pool[0][2]) + '.';
  };

  W.table7 = function (host) {
    Book.head(host, 'Table 7: speed', 'Sentences per second on the paper’s hardware. Pick a collection size to turn the rates into time; pick two methods to compute “x% faster” as the paper does (ratio of speeds minus one).');
    const ctr = el('div', { class: 'controls' }, host), tab = el('div', null, host), out = U.out(host);
    let e = 6, dev = 2, a = 4, b = 1;
    Book.slider(ctr, 'sentences = 10^', 3, 8, 0.5, e, function (v) { e = v; draw(); }, function (v) { return U.int(Math.pow(10, v)); });
    Book.select(ctr, 'device', [{ value: 1, label: 'CPU' }, { value: 2, label: 'GPU' }], dev, function (v) { dev = +v; draw(); });
    Book.select(ctr, 'A', PD.t7.map(function (r, i) { return { value: i, label: r[0] }; }), a, function (v) { a = +v; draw(); });
    Book.select(ctr, 'B', PD.t7.map(function (r, i) { return { value: i, label: r[0] }; }), b, function (v) { b = +v; draw(); });
    const fmtT = function (s) { return s < 120 ? U.f(s, 1) + ' s' : s < 7200 ? U.f(s / 60, 1) + ' min' : s < 172800 ? U.f(s / 3600, 1) + ' h' : U.f(s / 86400, 1) + ' days'; };
    function draw() {
      const n = Math.pow(10, e);
      tab.innerHTML = ''; U.table(tab, ['Model', 'CPU (sent/s)', 'GPU (sent/s)', 'time for ' + U.int(n) + ' on ' + (dev === 1 ? 'CPU' : 'GPU')], PD.t7.map(function (r) { return [r[0], r[1] == null ? '–' : U.int(r[1]), r[2] == null ? '–' : U.int(r[2]), r[dev] == null ? '–' : fmtT(n / r[dev])]; }));
      const A = PD.t7[a][dev], B = PD.t7[b][dev];
      out.innerHTML = A == null || B == null ? 'No ' + (dev === 1 ? 'CPU' : 'GPU') + ' number for one of the two.' : PD.t7[a][0] + ' / ' + PD.t7[b][0] + ' = ' + U.int(A) + ' / ' + U.int(B) + ' = ' + U.f(A / B, 3) + ' → <b>' + (A >= B ? U.pct(A / B - 1) + ' faster' : U.pct(B / A - 1) + ' slower (B is faster by this much)') + '</b>.';
    }
    draw();
  };

  W.limitsQuiz = function (host) {
    Book.head(host, 'Retrieve, then re-rank', 'A common answer to the speed–accuracy trade-off: SBERT finds the top k candidates among n stored sentences, then a cross-encoder re-scores only those k. Time per query at the paper’s rates (V100: about 4.7 ms per BERT pair pass from “65 hours for 49,995,000 pairs”, 1/2,042 s per SBERT sentence).');
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host);
    let e = 6, k = 100;
    Book.slider(ctr, 'stored sentences = 10^', 3, 8, 0.5, e, function (v) { e = v; draw(); }, function (v) { return U.int(Math.pow(10, v)); });
    Book.slider(ctr, 're-rank top k', 0, 1000, 10, k, function (v) { k = v; draw(); });
    function draw() {
      const n = Math.pow(10, e), pp = PD.cost.bertHours * 3600 / PD.cost.pairs, ps = 1 / PD.t7[4][2], pc = PD.cost.cosSec / PD.cost.pairs;
      const cross = n * pp, bi = ps + n * pc, both = bi + k * pp;
      const f = function (s) { return s < 1 ? U.f(s * 1000, 1) + ' ms' : s < 7200 ? U.f(s, 1) + ' s' : U.f(s / 3600, 1) + ' h'; };
      out.innerHTML = 'Cross-encoder over all ' + U.int(n) + ': <b>' + f(cross) + '</b> per query.<br>SBERT only (stored embeddings, 1 query embedding + ' + U.int(n) + ' cosines): <b>' + f(bi) + '</b>.<br>SBERT, then cross-encoder on the top ' + k + ': <b>' + f(both) + '</b>.<br>(Cosine time scaled from the paper’s “0.01 s for 49,995,000 cosines”; a vector index would avoid most of them.)';
    }
    draw();
  };

  W.afterMap = function (host) {
    Book.head(host, 'Dense retrieval in the toy', 'Treat each toy test sentence as a query and its toy paraphrase (gold 5, other wording) as the one relevant item among ' + 'all stored sentences. Recall@k: how often the paraphrase is among the k nearest by cosine. This is the measure retrieval papers like DPR report.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.note(host, '');
    let k = 1;
    Book.slider(ctr, 'k', 1, 10, 1, k, function (v) { k = v; draw(); });
    const P = NW.stsSet(1500, 101).filter(function (p) { return p.y === 5 && p.a !== p.b; }).slice(0, 60);
    function draw() {
      const store = P.map(function (p) { return p.b; }).concat(L.sentences.map(function (s) { return s.text; }));
      const rows = ['glove', 'base', 'nli', 'nlists'].map(function (key) {
        const E = L.embedFn(key), SV = store.map(E); let hit = 0;
        P.forEach(function (p, i) { const q = E(p.a), sc = SV.map(function (v) { return SB.cos(q, v); }), mine = sc[i]; let better = 0; sc.forEach(function (c, j) { if (j !== i && store[j] !== p.b && c > mine) better++; }); if (better < k) hit++; });
        return { label: L.NAMES[key], value: hit / P.length, text: U.pct(hit / P.length, 0) };
      });
      U.hbars(chart, rows, { min: 0, max: 1, lw: 150, ticks: [0, 0.5, 1], tickFmt: function (t) { return U.pct(t); } });
      note.innerHTML = P.length + ' queries, ' + store.length + ' stored sentences. Toy numbers; some stored sentences are themselves equivalent to the query, which counts against every model equally.';
    }
    draw();
  };

  W.summaryCard = function (host) {
    Book.head(host, 'All three objectives on one example', 'The trained toy SBERT-NLI computes all three losses for the same sentences: classification (with the gold NLI label), regression (with a gold score) and triplet (with a negative).');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host);
    let i = 0;
    const EX = [
      { a: 'the dog barks .', b: 'the dog does not bark .', y: 0, s: 2.5, n: 'ann was upset because the game was dull .' },
      { a: 'tom was happy because the film was great .', b: 'the film was lovely .', y: 1, s: 5, n: 'the cow eats the grass .' },
      { a: 'the bird can fly .', b: 'the bird sleeps in the tree .', y: 2, s: 2, n: 'the duck can swim .' }];
    Book.select(ctr, 'example', EX.map(function (e, j) { return { value: j, label: e.a + ' | ' + e.b }; }), i, function (v) { i = +v; draw(); });
    function draw() {
      const net = L.model('nli').net, e = EX[i];
      const c = net.loss('softmax', { a: e.a, b: e.b, y: e.y }, { grad: false }), r = net.loss('cosine', { a: e.a, b: e.b, y: e.s }, { grad: false }), t = net.loss('triplet', { a: e.a, p: e.b, n: e.n }, { grad: false });
      out.innerHTML = ''; U.table(out, ['objective', 'inputs', 'model output', 'loss'], [
        ['classification', 'gold: ' + NW.LABELS[e.y], NW.LABELS.map(function (n, j) { return n.slice(0, 6) + ' ' + U.pct(c.out[j]); }).join(', '), U.f(c.loss.v[0], 4)],
        ['regression', 'gold score ' + e.s + ' → ' + U.f(e.s / 5, 2), 'cos = ' + U.f(r.out, 4), U.f(r.loss.v[0], 4)],
        ['triplet (ε = 1)', 'negative: ' + U.esc(e.n), '‖a−p‖ = ' + U.f(t.out[0], 3) + ', ‖a−n‖ = ' + U.f(t.out[1], 3), U.f(t.loss.v[0], 4)]]);
    }
    draw();
  };
})();
