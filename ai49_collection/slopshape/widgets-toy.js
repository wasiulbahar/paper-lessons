/* Part III widgets: the toy study. TR = the full toy run (node _work/runexp.js, seed 19); live widgets recompute in the page. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, SS = window.SS;
  const slotNames = function (k) { return k === 'thesis' || k === 'roadmap' ? ['no', 'yes'] : SW.SLOTS[k]; };
  const SLOTK = ['open', 'thesis', 'roadmap', 'unit', 'close', 'voice', 'len', 'form'];

  W.houseExplorer = function (host) {
    Book.head(host, 'Company habits (toy)', 'Every toy company draws its own “house style” around a shared human base: for each slot, a Dirichlet draw with concentration c. Lower c makes companies more different from each other. Pick a slot and c; five companies are drawn.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let k = 'unit', c = SW.HOUSE_CONC, seed = 3;
    Book.select(ctr, 'slot', SLOTK, k, function (v) { k = v; draw(); });
    Book.slider(ctr, 'concentration c', 1, 100, 1, c, function (v) { c = v; draw(); });
    Book.button(ctr, 'New companies', function () { seed++; draw(); });
    function draw() {
      const base = SW.HUMAN_BASE[k], names = slotNames(k), r = SW.rng(seed), cos = [0, 1, 2, 3, 4].map(function () { return SW.dirichlet(r, base.map(function (p) { return Math.max(.02, p) * c; })); });
      out.innerHTML = ''; U.table(out, ['value', 'human base'].concat(cos.map(function (_, i) { return 'company ' + (i + 1); })), names.map(function (n, i) { return [n, U.pct(base[i])].concat(cos.map(function (q) { return U.pct(q[i]); })); }));
      const sd = names.map(function (_, i) { return ML.std(cos.map(function (q) { return q[i]; })); });
      note.innerHTML = 'Average spread across the five companies: ±' + U.pct(ML.mean(sd), 1) + ' per value. The toy study uses c = ' + SW.HOUSE_CONC + '. Split by company and a model cannot learn a test company’s habits from training data.';
    }
    draw();
  };

  W.tiltDemo = function (host) {
    Book.head(host, 'How a toy model is made', 'A toy model starts from the pretraining distribution (counted from 3,000 toy human posts) and tilts it toward a shared “tidy” reward plus its own fingerprint: p ∝ exp((log p_ref + w·r/β)/T). Pick a slot and model and move w and T.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.note(host, '');
    let k = 'close', m = 0, w = 1, T = SW.MODELS[0].T;
    Book.select(ctr, 'slot', SLOTK, k, function (v) { k = v; draw(); });
    Book.select(ctr, 'model', SW.MODELS.map(function (x, i) { return { value: i, label: SS.NAMES[i + 1] }; }), m, function (v) { m = +v; T = SW.MODELS[m].T; tS.value = T; draw(); });
    Book.slider(ctr, 'reward weight w', 0, 2, .05, w, function (v) { w = v; draw(); }, function (v) { return U.f(v, 2); });
    const tS = Book.slider(ctr, 'temperature T', .3, 2, .05, T, function (v) { T = v; draw(); }, function (v) { return U.f(v, 2); });
    function draw() {
      const P = SS.world().W.Pref, D = SW.tilt(P, SW.MODELS[m], { reward: w, T: T }), names = slotNames(k);
      const rows = []; names.forEach(function (n, i) { rows.push({ label: n + ' · human', value: 100 * P[k][i], text: U.pct(P[k][i]), color: SS.COL[0] }); rows.push({ label: n + ' · ' + SS.NAMES[m + 1], value: 100 * D[k][i], text: U.pct(D[k][i]), color: SS.COL[m + 1] }); });
      U.hbars(chart, rows, { lw: 200, max: 100, rowH: 18 });
      const H = function (p) { return -p.reduce(function (s, x) { return s + (x > 0 ? x * Math.log2(x) : 0); }, 0); };
      note.innerHTML = 'Entropy of this slot: human ' + U.f(H(P[k]), 2) + ' bits, model ' + U.f(H(D[k]), 2) + ' bits. Reward r for each value: ' + names.map(function (n) { const r = ((SW.TIDY[k] || {})[n] || 0) + ((SW.MODELS[m].fp[k] || {})[n] || 0); return r ? n + ' ' + (r > 0 ? '+' : '') + r : ''; }).filter(Boolean).join(', ') + '. w = 0 and T = 1 give back the human distribution exactly.';
    }
    draw();
  };

  W.toyDetect = function (host) {
    Book.head(host, 'Toy detection results', 'Macro-F1 on the toy’s company-disjoint test split for every feature set and baseline in the toy study (seed 19, ' + TR.corpus.split[2] + ' test posts).');
    const out = el('div', null, host), note = U.note(host, ''), V = TR.variants, B = TR.baselines;
    const rows = [['structural (' + V.structural.n + ' questions)', V.structural.f1, 'var(--accent)'], ['style only (' + V.style.n + ')', V.style.f1, '#dd7a1f'], ['all', V.all.f1, '#718096'], ['core values only', V.core ? V.core.f1 : 0, '#2c7a6b'], ['TF-IDF words', B.tfidf.f1, '#a0aec0'], ['length only', B.length.f1, '#a0aec0'], ['call everything AI', B.allAI, '#cbd5e0']];
    U.hbars(out, rows.map(function (r) { return { label: r[0], value: 100 * r[1], text: U.f(100 * r[1], 1), color: r[2] }; }), { lw: 210, max: 100 });
    note.innerHTML = 'Structural 95% CI by company ' + U.f(100 * TR.ci.lo, 1) + '–' + U.f(100 * TR.ci.hi, 1) + '; structural minus style ' + U.f(100 * (V.structural.f1 - V.style.f1), 1) + ' (CI ' + U.f(100 * TR.gapCI.lo, 1) + ' to ' + U.f(100 * TR.gapCI.hi, 1) + '). Errors: structural ' + TR.overlap.structural + ', style ' + TR.overlap.style + ', both ' + TR.overlap.both + '.';
  };

  W.toyReword = function (host) {
    Book.head(host, 'Toy rewording', 'Every toy AI test post replaced by a plain rewording of the same structure; the frozen models are scored again.');
    const out = el('div', null, host), out2 = el('div', null, host), note = U.note(host, ''), R = TR.reword, V = TR.variants;
    U.table(out, ['model', 'original', 'reworded', 'change'], [['structural', V.structural.f1, R.structural.f1], ['style only', V.style.f1, R.style.f1], ['all', V.all.f1, R.all.f1], ['TF-IDF', TR.baselines.tfidf.f1, R.tfidf.f1]].map(function (r) { const d = 100 * (r[2] - r[1]); return [r[0], U.f(100 * r[1], 1), U.f(100 * r[2], 1), (d >= 0 ? '+' : '−') + U.f(Math.abs(d), 1)]; }));
    U.hbars(out2, R.perModel.map(function (v, i) { return { label: SS.NAMES[i + 1] + ' reworded', value: 100 * v, text: U.f(100 * v, 1), color: SS.COL[i + 1] }; }), { lw: 170, max: 100 });
    note.innerHTML = 'Answers changed by rewording: ' + U.pct(R.answerChange, 1) + ' against ' + U.pct(R.answerNoise, 1) + ' between two readings of the same text. 5-word sequences surviving: ' + U.pct(R.surviving5, 1) + '. Per-model F1 is computed on that model’s reworded posts plus all human test posts.';
  };

  W.toyConfusion = function (host) {
    Book.head(host, 'Toy six-source confusion', 'The toy six-source model on the test split: rows are true sources, columns predictions, as counts.');
    const out = el('div', null, host), note = U.note(host, ''), C = TR.six.conf;
    U.table(out, ['true \\ predicted'].concat(SS.NAMES), C.map(function (r, i) { return [SS.NAMES[i]].concat(r.map(function (v, j) { return i === j ? '<b>' + v + '</b>' : v ? String(v) : '·'; })); }));
    const off = []; C.forEach(function (r, i) { r.forEach(function (v, j) { if (i !== j) off.push([v, i, j]); }); }); off.sort(function (a, b) { return b[0] - a[0]; });
    note.innerHTML = 'Accuracy ' + U.pct(TR.six.acc, 1) + ' (chance 16.7%); macro-F1 ' + U.f(100 * TR.six.f1, 1) + '. Per-class F1: ' + TR.six.perClass.map(function (v, i) { return SS.NAMES[i] + ' ' + U.f(v, 2); }).join(', ') + '. Largest confusion: ' + SS.NAMES[off[0][1]] + ' → ' + SS.NAMES[off[0][2]] + ' (' + off[0][0] + ').';
  };

  W.toyShap = function (host) {
    Book.head(host, 'Toy feature importance', 'Mean |SHAP| of each column of the toy structural model, over 400 training and validation posts (TreeSHAP, ml.js). Top 15.');
    const out = el('div', null, host), note = U.note(host, ''), S = TR.shap, idx = S.mean.map(function (_, i) { return i; }).sort(function (a, b) { return S.mean[b] - S.mean[a]; }).slice(0, 15), core = TR.core.values;
    U.hbars(out, idx.map(function (j) { return { label: S.cols[j], value: S.mean[j], text: U.f(S.mean[j], 3), color: core.indexOf(S.cols[j]) >= 0 ? 'var(--accent)' : '#a0aec0' }; }), { lw: 220 });
    const tot = S.mean.reduce(function (a, b) { return a + b; }, 0);
    note.innerHTML = 'Highlighted: the ' + core.length + ' core values. The top 5 columns carry ' + U.pct(idx.slice(0, 5).reduce(function (s, j) { return s + S.mean[j]; }, 0) / tot) + ' of all attribution.';
  };
  W.toyCore = function (host) {
    Book.head(host, 'The toy’s core values', 'Values that passed all four tests, with the class they point to and the human–AI gap. Compare with the slots the toy’s shared reward pushes on.');
    const out = el('div', null, host), note = U.note(host, ''), rows = TR.core.rows.filter(function (r) { return r.core; }).sort(function (a, b) { return b.gap - a.gap; });
    U.table(out, ['value', 'leans', 'gap', 'mean |SHAP|'], rows.map(function (r) { return [r.col, r.lean, U.f(r.gap, 3), U.f(r.mean, 3)]; }));
    note.innerHTML = rows.length + ' values on ' + TR.core.features.length + ' features carry ' + U.pct(TR.core.share, 1) + ' of attribution; a classifier on these features alone scores ' + (TR.variants.core ? U.f(100 * TR.variants.core.f1, 1) : '–') + '. The tidy reward favours a thesis, a roadmap, mechanism and legacy units, a summary close and “we”: the core recovers part of that design from the posts alone.' + (function () { const top = TR.core.rows.filter(function (r) { return !r.core; }).sort(function (a, b) { return b.mean - a.mean; })[0], why = []; if (top.mean < TR.core.q75) why.push('importance'); if (top.stab < .55 || top.top < .6) why.push('stability'); if (top.mean <= top.null95) why.push('the null'); if (top.gap < .2) why.push('a gap of only ' + U.f(top.gap, 2)); if (top.spread > .35) why.push('the AI models disagree: their rates differ by ' + U.f(top.spread, 2) + ' (limit 0.35)'); return ' The most important column that is <em>not</em> core, ' + top.col + ' (human–AI gap ' + U.f(top.gap, 2) + '), fails on ' + why.join(' and ') + '.'; })();
  };

  W.toyRarity = function (host) {
    Book.head(host, 'Toy rarity', 'Each toy post’s 25-NN rarity percentile in z-scored structural space (reference: training and validation posts). Histogram per source.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.note(host, ''), R = TR.rarity, on = [true, true, true, true, true, true];
    SS.NAMES.forEach(function (n, i) { const l = el('label', null, ctr), c = el('input', { type: 'checkbox' }, l); c.checked = true; l.appendChild(document.createTextNode(' ' + n)); c.addEventListener('change', function () { on[i] = c.checked; draw(); }); });
    function draw() {
      U.lines(chart, R.hist.map(function (h, i) { const n = h.reduce(function (a, b) { return a + b; }, 0); return on[i] ? { name: SS.NAMES[i], color: SS.COL[i], points: h.map(function (v, b) { return [b * 10 + 5, 100 * v / n]; }) } : null; }).filter(Boolean), { xmin: 0, xmax: 100, ymin: 0, xlabel: 'rarity percentile', ylabel: '% of the source’s posts' });
      note.innerHTML = 'Mean percentile: human <b>' + U.f(R.human, 3) + '</b>, AI <b>' + U.f(R.ai, 3) + '</b>; Cohen’s d ' + U.f(R.d, 2) + '; AUC ' + U.f(R.auc, 3) + '; the human post is the rarest of its prompt ' + U.pct(R.rarestOfPrompt, 1) + ' of the time; above the reference 99th percentile: ' + R.tail1[0] + ' human, ' + R.tail1[1] + ' AI. Per source: ' + R.perSource.map(function (v, i) { return SS.NAMES[i] + ' ' + U.f(v, 2); }).join(', ') + '.';
    }
    draw();
  };
  W.tempRarity = function (host) {
    Book.head(host, 'Why sharper models write more alike', 'For one toy model, the chance that two of its posts share the same opening, thesis, roadmap and close, computed exactly from its slot distributions as T changes. Human posts (from the pretraining distribution) are the reference.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.note(host, '');
    let m = 0; Book.select(ctr, 'model', SW.MODELS.map(function (x, i) { return { value: i, label: SS.NAMES[i + 1] }; }), m, function (v) { m = +v; draw(); });
    const coll = function (D) { return ['open', 'thesis', 'roadmap', 'close'].reduce(function (s, k) { return s * D[k].reduce(function (a, p) { return a + p * p; }, 0); }, 1); };
    function draw() {
      const P = SS.world().W.Pref, pts = []; for (let T = .3; T <= 2.001; T += .05) pts.push([T, 100 * coll(SW.tilt(P, SW.MODELS[m], { T: T }))]);
      const h = 100 * coll(P), mine = 100 * coll(SW.tilt(P, SW.MODELS[m]));
      U.lines(chart, [{ name: SS.NAMES[m + 1], color: SS.COL[m + 1], points: pts }, { name: 'human (pretraining)', color: SS.COL[0], dash: '5 4', points: [[.3, h], [2, h]] }], { xmin: .3, xmax: 2, ymin: 0, xlabel: 'temperature T', ylabel: '% same opening, thesis, roadmap, close' });
      note.innerHTML = 'At its own T = ' + SW.MODELS[m].T + ', two ' + SS.NAMES[m + 1] + ' posts share these four moves ' + U.pct(mine / 100, 1) + ' of the time; two human posts ' + U.pct(h / 100, 1) + ' (' + U.f(mine / h, 1) + '×). Probability Σp² per slot, multiplied over slots (they are drawn independently).';
    }
    draw();
  };

  W.toyAgreement = function (host) {
    Book.head(host, 'Toy reliability and gold agreement', 'The reliability filter’s result for every toy question (α over five scoring runs), and κ between two simulated annotators and the scorer.');
    const out = el('div', null, host), out2 = el('div', null, host), note = U.note(host, ''), Rl = TR.reliability, F = TR.format;
    U.table(out, ['question', 'α', 'reliability', 'format TVD max / threshold', 'kept'], SW.FEATURES.map(function (f) { const r = Rl[f.id], fm = F[f.id], kept = TR.kept.indexOf(f.id) >= 0;
      return { cls: kept ? '' : 'dim', cells: [f.id + (f.style ? ' (style)' : ''), r.alpha == null || isNaN(r.alpha) ? '–' : U.f(r.alpha, 3), r.reason || 'ok', U.f(Math.max.apply(null, Object.values(fm.tvd)), 3) + ' / ' + U.f(fm.thr, 3) + (fm.flag ? ' ✗' : ''), kept ? '✓' : ''] }; }));
    U.hbars(out2, [{ label: 'annotator A vs B', value: TR.gold.hh, text: U.f(TR.gold.hh, 3) }, { label: 'A vs scorer', value: TR.gold.am, text: U.f(TR.gold.am, 3) }, { label: 'B vs scorer', value: TR.gold.bm, text: U.f(TR.gold.bm, 3) }], { lw: 170, max: 1, ref: .6 });
    note.innerHTML = 'Kept ' + TR.kept.length + ' of ' + SW.FEATURES.length + ' questions. Repeatability of the kept questions: α = ' + U.f(TR.repeat.alpha, 3) + ', exact agreement ' + U.f(TR.repeat.exact, 3) + '. Gold: ' + TR.gold.items + ' items per annotator.';
  };
  W.toyLearning = function (host) {
    Book.head(host, 'Toy learning curve', 'Structural macro-F1 when only 25–100% of the training and validation companies are used.');
    const chart = el('div', null, host);
    U.lines(chart, [{ name: 'toy structural macro-F1', color: 'var(--accent)', points: TR.learning.map(function (p) { return [p[0], 100 * p[1]]; }) }, { name: 'paper (structural)', color: '#a0aec0', dash: '5 4', points: PD.learning }], { xmin: 0, xmax: 100, ymin: 70, ymax: 100, xlabel: '% of training companies', ylabel: 'macro-F1' });
    U.note(host, 'The toy curve moves by ' + U.f(100 * (Math.max.apply(null, TR.learning.map(function (p) { return p[1]; })) - Math.min.apply(null, TR.learning.map(function (p) { return p[1]; }))), 1) + ' points; with ' + TR.corpus.split[2] + ' test posts, differences of a few points are within noise (the CI is ' + U.f(100 * (TR.ci.hi - TR.ci.lo), 1) + ' points wide).');
  };

  W.liveRun = function (host) {
    Book.head(host, 'Run the whole toy study', 'Builds a smaller toy world with your settings, scores it, filters questions, fits the tuned models and reports the headline numbers. It runs in a background thread and takes about one to two minutes.');
    const ctr = el('div', { class: 'controls' }, host), log = el('pre', { class: 'log' }, host), out = el('div', null, host);
    const cfg = { seed: 7, domains: 30, runs: 3, bootB: 200, shapB: 5 }; let worker = null;
    Book.slider(ctr, 'seed', 1, 99, 1, cfg.seed, function (v) { cfg.seed = v; });
    Book.slider(ctr, 'companies', 20, 60, 5, cfg.domains, function (v) { cfg.domains = v; });
    Book.button(ctr, 'Run', go);
    function show(R) {
      out.innerHTML = ''; U.table(out, ['result', 'this run', 'stored run (seed 19, 80 companies)'], [['structural macro-F1', U.f(100 * R.variants.structural.f1, 1), U.f(100 * TR.variants.structural.f1, 1)], ['style macro-F1', U.f(100 * R.variants.style.f1, 1), U.f(100 * TR.variants.style.f1, 1)], ['structural after rewording', U.f(100 * R.reword.structural.f1, 1), U.f(100 * TR.reword.structural.f1, 1)], ['six-way accuracy', U.pct(R.six.acc, 1), U.pct(TR.six.acc, 1)], ['rarity human / AI', U.f(R.rarity.human, 2) + ' / ' + U.f(R.rarity.ai, 2), U.f(TR.rarity.human, 2) + ' / ' + U.f(TR.rarity.ai, 2)], ['seconds', U.f(R.seconds, 0), U.f(TR.seconds, 0)]]);
    }
    function go() {
      if (worker) worker.terminate(); log.textContent = ''; out.innerHTML = '';
      const base = location.href.replace(/[^/]*$/, ''), src = 'importScripts(' + ['slopworld.js', 'ml.js', 'exp.js'].map(function (f) { return JSON.stringify(base + f); }).join(',') + ');self.window=self;onmessage=function(e){var R=EX.run(e.data,function(s){postMessage({log:s});});EX.last=null;postMessage({R:R});};';
      try { worker = new Worker(URL.createObjectURL(new Blob(['self.window=self;' + src], { type: 'text/javascript' }))); }
      catch (e) { worker = null; }
      if (!worker) { log.textContent = 'Background threads are not available here; running in the page (it will pause until done)…\n'; setTimeout(function () { const R = EX.run(Object.assign({}, cfg), function (s) { log.textContent += s + '\n'; }); show(R); }, 30); return; }
      worker.onmessage = function (e) { if (e.data.log) log.textContent += e.data.log + '\n'; if (e.data.R) { show(e.data.R); worker.terminate(); worker = null; } };
      worker.onerror = function () { log.textContent += 'The background thread failed to load the scripts (open the book over http to use it).\n'; };
      worker.postMessage(Object.assign({}, cfg)); log.textContent = 'running…\n';
    }
  };
})();
