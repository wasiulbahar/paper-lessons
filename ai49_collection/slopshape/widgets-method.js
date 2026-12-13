/* Part II widgets: the paper's pipeline step by step. Paper numbers from PD; computations run on the toy world (SS.world)
   with the toy study's kept features and chosen settings (TR), fitted in the page by ml.js. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, SS = window.SS;

  /* the toy data as the study sees it: one scoring run, the kept structural features, encoded; a structural model fitted on train+val */
  let D = null;
  SS.data = function () {
    if (D) return D;
    const w = SS.world(), ans = EX.scoreAll(w.rows, 1, EX.CFG.seed)[0], F = SW.FEATURES.filter(function (f) { return TR.struct.indexOf(f.id) >= 0; });
    const cols = ML.columns(F), X = ML.encode(F, ans, cols), y = w.rows.map(function (x) { return x.ai; });
    const fit = w.rows.map(function (x) { return x.split !== 'test'; }), te = w.rows.map(function (_, i) { return i; }).filter(function (i) { return !fit[i]; });
    D = { rows: w.rows, ans: ans, F: F, cols: cols, X: X, y: y, fit: fit, te: te };
    return D;
  };
  SS.model = function () {
    const d = SS.data(); if (d.model) return d.model;
    d.model = ML.fitGBDT(d.X.filter(function (_, i) { return d.fit[i]; }), d.y.filter(function (_, i) { return d.fit[i]; }), TR.variants.structural.hp);
    d.score = d.X.map(function (x) { return ML.predictProba(d.model, x); });
    return d.model;
  };

  /* ---------- corpus ---------- */
  W.funnelTable = function (host) {
    Book.head(host, 'From 15,075 companies to 2,250 posts (Table 1)', 'Each step of the corpus pipeline, with what it checks and what is left. Click a row for the share it keeps where the paper gives both counts.');
    const out = el('div', null, host), note = U.note(host, '');
    U.table(out, ['step', 'what it checks', 'left'], PD.funnel.map(function (r, i) { return { cells: [(i + 1) + '. ' + r[0], r[1], '<b>' + r[2] + '</b>'] }; }));
    const c = PD.corpus;
    note.innerHTML = 'Computed: the 268 domains give ' + U.f(c.human / c.domains, 1) + ' posts each on average (cap 20). ' + U.int(c.human) + ' human posts × 6 sources = ' + U.int(c.human * 6) + ' posts; minus the ' + c.discPosts + ' discovery posts = ' + U.int(c.human * 6 - c.discPosts) + ' classification posts, the ' + U.int(c.matrix[0]) + ' rows of §4.6.';
  };
  W.corpusMix = function (host) {
    Book.head(host, 'What the human corpus is made of (Table A1)', 'Shares of the 2,250 human posts by vertical, by the company list they came from, and by snapshot year.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    const G = [['industry vertical', PD.verticals], ['source list', PD.frames], ['snapshot year', PD.years]]; let g = 0;
    Book.select(ctr, 'by', G.map(function (x, i) { return { value: i, label: x[0] }; }), g, function (v) { g = +v; draw(); });
    function draw() { const rows = G[g][1], s = rows.reduce(function (a, r) { return a + r[1]; }, 0); U.hbars(out, rows.map(function (r) { return { label: r[0], value: r[1], text: U.f(r[1], 1) + '%  ≈ ' + U.int(r[1] / 100 * PD.corpus.human) + ' posts' }; }), { lw: 150, max: 70 }); note.innerHTML = 'Shares add to ' + U.f(s, 1) + '%. Post counts are computed from the shares and rounded.'; }
    draw();
  };
  W.mirrorDemo = function (host) {
    Book.head(host, 'A brief and its five mirrors (toy)', 'In the toy, a brief carries the topic, product and author only. Each toy model writes from it with its own habits. Pick a prompt; the moves of all six posts are shown.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let p = 12; Book.slider(ctr, 'prompt', 0, 359, 1, p, function (v) { p = v; draw(); }, function (v) { return '#' + v; });
    function draw() {
      const pr = SS.world().W.prompts[p]; out.innerHTML = '';
      el('div', { class: 'post', text: 'Brief: ' + JSON.stringify(SW.brief(pr.posts[0])) }, out);
      pr.posts.forEach(function (q, k) { const r = el('div', null, out); el('b', { text: SS.NAMES[k] + ' · ' + SS.words(q.text) + ' words' }, r); SS.chips(r, q.s, k === 0); });
      const same = pr.posts.slice(1).filter(function (q) { return q.s.thesis && q.s.roadmap; }).length;
      note.innerHTML = 'Company: ' + U.esc(pr.company) + ' (' + pr.vertical + '). ' + same + ' of 5 mirrors both state a thesis and announce a roadmap; the human post ' + (pr.posts[0].s.thesis && pr.posts[0].s.roadmap ? 'does too' : 'does not') + '.';
    }
    draw();
  };
  W.lengthsA2 = function (host) {
    Book.head(host, 'How long each source writes (Table A2)', 'Mean words per post, and the share of a model’s mirrors whose length is within 10% of the human source post.');
    const out = el('div', null, host), out2 = el('div', null, host), note = U.note(host, '');
    U.hbars(out, PD.lengths.map(function (r, i) { return { label: r[0], value: r[1], text: U.int(r[1]) + ' (' + (i ? '+' : '') + (i ? U.pct(r[1] / PD.lengths[0][1] - 1) : 'reference') + ')', color: i ? 'var(--accent)' : SS.COL[0] }; }), { lw: 150, max: 1800, ref: PD.lengths[0][1] });
    U.hbars(out2, PD.lengths.slice(1).map(function (r) { return { label: r[0], value: 100 * r[2], text: U.pct(r[2]) + ' within ±10%' }; }), { lw: 150, max: 100 });
    note.innerHTML = 'GPT-5.4 writes 30% longer than the human posts and rarely matches their length; Claude matches it most often. Length alone still separates the classes poorly (45.5 macro-F1, App F), and the headline holds on a length-matched subsample (96.9).';
  };
  W.instrumentDims = function (host) {
    Book.head(host, 'The final instrument (Table C1)', 'The 203 features by dimension and answer type. Pick a type to sort by it; the totals are computed.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    const T = ['categorical', 'binary', 'ordinal', 'scale', 'multi-select']; let k = -1;
    Book.select(ctr, 'sort by', [{ value: -1, label: 'all features' }].concat(T.map(function (t, i) { return { value: i, label: t }; })), k, function (v) { k = +v; draw(); });
    function draw() {
      const rows = PD.dims.slice().sort(function (a, b) { return (k < 0 ? b[1] - a[1] : b[2][k] - a[2][k]); }); out.innerHTML = '';
      const tot = T.map(function (_, i) { return PD.dims.reduce(function (s, d) { return s + d[2][i]; }, 0); }), all = PD.dims.reduce(function (s, d) { return s + d[1]; }, 0);
      U.table(out, ['dimension', 'features'].concat(T), rows.map(function (d) { return { cls: d[0] === 'Writing style' ? 'hi' : '', cells: [d[0], d[1]].concat(d[2]) }; }).concat([{ cells: ['<b>total</b>', '<b>' + all + '</b>'].concat(tot.map(function (t) { return '<b>' + t + '</b>'; })) }]));
      note.innerHTML = 'Total ' + all + ' = ' + (all - 27) + ' structural + 27 style (highlighted). Categorical questions are the most common (' + tot[0] + ', ' + U.pct(tot[0] / all) + ').';
    }
    draw();
  };

  /* ---------- discovery ---------- */
  W.linkageDemo = function (host) {
    Book.head(host, 'Single-linkage at a cosine threshold', 'Forty made-up question vectors, drawn as directions (angles). Two are linked when their cosine is at least θ; linked groups merge. Move θ and count the clusters that would remain as features.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    const r = SW.rng(41), ang = []; for (let c = 0; c < 14; c++) { const a = r() * Math.PI, n = 1 + Math.floor(r() * 4); for (let j = 0; j < n && ang.length < 40; j++) ang.push(a + (r() - .5) * .35); }
    let th = .85; Book.slider(ctr, 'θ', .5, .999, .005, th, function (v) { th = v; draw(); }, function (v) { return U.f(v, 3); });
    function clusters() { const par = ang.map(function (_, i) { return i; }), f = function (i) { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
      for (let i = 0; i < ang.length; i++) for (let j = i + 1; j < ang.length; j++) if (Math.cos(ang[i] - ang[j]) >= th) par[f(i)] = f(j);
      return ang.map(function (_, i) { return f(i); }); }
    function draw() {
      const c = clusters(), ids = Array.from(new Set(c)); out.innerHTML = ''; const s = U.svg(out, 640, 340);
      ang.forEach(function (a, i) { const x = 320 + 280 * Math.cos(a), y = 320 - 280 * Math.sin(a), col = SS.COL[ids.indexOf(c[i]) % 6];
        U.arrow(s, 320, 320, x, y, { color: col }); });
      note.innerHTML = '<b>' + ids.length + '</b> clusters from ' + ang.length + ' vectors at θ = ' + U.f(th, 3) + ' (an angle of ' + U.f(Math.acos(th) * 180 / Math.PI, 1) + '°). Lower θ merges more; the paper’s sweep from 0.70 to 0.95 kept 200 to 282 features.';
    }
    draw();
  };
  W.discoveryFunnel = function (host) {
    Book.head(host, 'From 457 candidates to 203 features', 'Each step and how many questions it removes; the counts after each step are computed from the paper’s numbers.');
    const out = el('div', null, host), note = U.note(host, ''), P = PD.pipe;
    const steps = [['discovered (3 runs)', P.candidates], ['after quality gate (−' + P.gateReject + '%)', P.afterGate], ['after dedup at cosine ' + P.dedupCos, P.afterDedup], ['after reliability filter (−' + P.reliabilityExcl + ')', P.afterDedup - P.reliabilityExcl], ['after format filter (−' + P.formatExcl + ')', P.afterDedup - P.reliabilityExcl - P.formatExcl]];
    U.hbars(out, steps.map(function (s) { return { label: s[0], value: s[1], text: String(s[1]) }; }), { lw: 260, max: 500 });
    note.innerHTML = 'Check: 457 × (1 − 0.383) = ' + U.f(P.candidates * (1 - P.gateReject / 100), 1) + ' ≈ 282; 282 − 266 = 16 merged, ' + U.pct(16 / 282, 1) + ' (the paper: 5.7%); 266 − 52 − 11 = ' + (266 - 52 - 11) + ' = 176 structural + 27 style. The reliability filter split: ' + P.degenerate + ' degenerate, ' + P.offMenu + ' off-menu, ' + P.unstable + ' unstable.';
  };

  /* ---------- reliability ---------- */
  W.alphaCalc = function (host) {
    Book.head(host, 'Krippendorff’s α for one question', 'Simulated: 60 posts scored five times. Set how often the true answer is “yes” and how often the reader errs. α is computed by ml.js from the 300 answers.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let pr = .4, er = .05, seed = 1;
    Book.slider(ctr, 'share of “yes”', .01, .5, .01, pr, function (v) { pr = v; draw(); }, U.pct);
    Book.slider(ctr, 'error rate', 0, .4, .01, er, function (v) { er = v; draw(); }, U.pct);
    Book.button(ctr, 'New sample', function () { seed++; draw(); });
    function draw() {
      const r = SW.rng(seed), units = []; for (let i = 0; i < 60; i++) { const t = r() < pr ? 'yes' : 'no'; units.push([0, 1, 2, 3, 4].map(function () { return r() < er ? (t === 'yes' ? 'no' : 'yes') : t; })); }
      const a = ML.kripp(units), agree = units.reduce(function (s, u) { let c = 0, n = 0; for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) { n++; if (u[i] === u[j]) c++; } return s + c / n; }, 0) / 60;
      out.innerHTML = ''; U.hbars(out, [{ label: 'pairwise agreement', value: agree, text: U.pct(agree, 1) }, { label: 'Krippendorff’s α', value: Math.max(0, a), text: U.f(a, 3), bold: true }], { max: 1, lw: 170, ref: .6 });
      note.innerHTML = 'Dashed line: the 0.6 floor. α ' + (a >= .6 ? 'passes' : '<b>fails</b>') + '. With a rare answer, even high raw agreement can leave α low: chance agreement is already high.';
    }
    draw();
  };
  W.tvdCalc = function (host) {
    Book.head(host, 'The format rule on one question', 'Answer shares of a three-option question before and after a format change, and the scorer’s run-to-run noise. TVD and the threshold are computed.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let a = .5, b = .4, n95 = .03;
    Book.slider(ctr, '“none” before', 0, 1, .01, a, function (v) { a = v; draw(); }, U.pct);
    Book.slider(ctr, '“none” after', 0, 1, .01, b, function (v) { b = v; draw(); }, U.pct);
    Book.slider(ctr, 'noise95', 0, .1, .005, n95, function (v) { n95 = v; draw(); }, function (v) { return U.f(v, 3); });
    function draw() {
      const P = [a, (1 - a) * .6, (1 - a) * .4], Q = [b, (1 - b) * .6, (1 - b) * .4], t = .5 * P.reduce(function (s, p, i) { return s + Math.abs(p - Q[i]); }, 0), thr = 2 * n95 + .05;
      out.innerHTML = ''; U.table(out, ['option', 'before', 'after', '|difference|'], ['none', 'one level', 'two levels'].map(function (o, i) { return [o, U.pct(P[i], 1), U.pct(Q[i], 1), U.f(Math.abs(P[i] - Q[i]), 3)]; }));
      note.innerHTML = 'TVD = ½ × sum = <b>' + U.f(t, 3) + '</b>; threshold 2 × ' + U.f(n95, 3) + ' + 0.05 = <b>' + U.f(thr, 3) + '</b>. The feature is ' + (t > thr ? '<span class="bad">excluded</span>' : '<span class="ok">kept</span>') + '. (The other two options keep a 60:40 ratio here, so the TVD equals the shift in “none”.)';
    }
    draw();
  };

  /* ---------- encoding ---------- */
  W.encodeDemo = function (host) {
    Book.head(host, 'One post, encoded', 'The toy reader’s answers for one post, and the columns they become: one-hot for categories, multi-hot for multi-select, positions for ordered answers, NaN for an answer outside the options.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let i = 5; Book.slider(ctr, 'post', 0, 300, 1, i, function (v) { i = v; draw(); }, function (v) { return '#' + v; });
    function draw() {
      const d = SS.data(), F = SW.FEATURES.filter(function (f) { return !f.note || f.id === 'urgency'; }), cols = ML.columns(F), row = ML.encode(F, [d.ans[i]], cols)[0];
      out.innerHTML = ''; U.table(out, ['question (type)', 'answer', 'columns'], F.map(function (f) {
        const cs = cols.map(function (c, j) { return [c, j]; }).filter(function (z) { return z[0].f === f.id; });
        return [f.id + ' (' + f.type + ')', U.esc(SS.ansText(d.ans[i][f.id])), cs.map(function (z) { const v = row[z[1]]; return (z[0].kind === 'ord' ? 'pos' : z[0].v) + '=' + (isNaN(v) ? 'NaN' : v); }).join(' ')];
      }));
      note.innerHTML = F.length + ' questions became <b>' + cols.length + '</b> columns. The “urgency” question (shown for its off-menu answers) is excluded by the reliability filter in the toy study.';
    }
    draw();
  };

  /* ---------- splits ---------- */
  W.splitLeak = function (host) {
    Book.head(host, 'Company-disjoint against random prompt split (toy)', 'The toy structural model, scored on a company-disjoint test split and on five random prompt splits of the same size, where companies sit on both sides (the original study’s protocol, deviation D6).');
    const out = el('div', null, host), note = U.note(host, ''), L = TR.leak;
    U.hbars(out, [{ label: 'company-disjoint split', value: 100 * L.disjoint, text: U.f(100 * L.disjoint, 1), bold: true }].concat(L.draws.map(function (v, i) { return { label: 'random prompt split ' + (i + 1), value: 100 * v, text: U.f(100 * v, 1), color: '#a0aec0' }; })), { lw: 200, max: 100, min: 50, ticks: [50, 75, 100] });
    const sd = ML.std(L.draws);
    note.innerHTML = 'Toy: random splits average <b>' + U.f(100 * L.random, 1) + '</b> (spread ±' + U.f(100 * sd, 1) + ' across draws) against ' + U.f(100 * L.disjoint, 1) + ' for the company-disjoint split. ' + (Math.abs(L.random - L.disjoint) < 2 * sd ? 'In the toy the difference is within the noise: toy companies share only mild habits.' : 'In the toy, letting companies leak ' + (L.random > L.disjoint ? 'inflates' : 'changes') + ' the score.') + ' The paper adopted the stricter split as a precaution; it did not report the random-split number.';
  };

  /* ---------- trees ---------- */
  W.splitGain = function (host) {
    Book.head(host, 'Choose the first split', 'All toy training posts in one node, with the gradients and hessians of a fresh model (p = 0.5 everywhere). Pick a column: G, H and the gain of splitting on it are computed; “best” finds the column with the largest gain.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    const d = SS.data(); let j = 0, lam = 1; const sel = Book.select(ctr, 'column', d.cols.map(function (c, i) { return { value: i, label: c.name }; }), j, function (v) { j = +v; draw(); });
    Book.slider(ctr, 'λ', 0, 20, .5, lam, function (v) { lam = v; draw(); });
    Book.button(ctr, 'best column', function () { let b = 0, bg = -1; d.cols.forEach(function (_, c) { const g = gain(c).gain; if (g > bg) { bg = g; b = c; } }); j = b; sel.value = b; draw(); });
    function gain(c) {
      const tr = d.rows.map(function (_, i) { return i; }).filter(function (i) { return d.rows[i].split === 'train'; });
      const vals = Array.from(new Set(tr.map(function (i) { return d.X[i][c]; }).filter(function (v) { return !isNaN(v); }))).sort(function (a, b) { return a - b; });
      let best = { gain: 0 };
      for (let k = 0; k + 1 < vals.length; k++) { const t = (vals[k] + vals[k + 1]) / 2; let GL = 0, HL = 0, G = 0, H = 0;
        tr.forEach(function (i) { const g = .5 - d.y[i], h = .25; G += g; H += h; if (d.X[i][c] < t || isNaN(d.X[i][c])) { GL += g; HL += h; } });
        const sc = function (a, b) { return a * a / (b + lam); }, gn = .5 * (sc(GL, HL) + sc(G - GL, H - HL) - sc(G, H));
        if (gn > best.gain) best = { gain: gn, t: t, GL: GL, HL: HL, G: G, H: H }; }
      return best;
    }
    function draw() {
      const b = gain(j); out.innerHTML = '';
      if (b.t == null) { note.innerHTML = 'This column takes one value on the training posts: no split.'; return; }
      U.table(out, ['', 'G (sum of gradients)', 'H (sum of hessians)', 'leaf value −G/(H+λ)'], [['left (value < ' + U.f(b.t, 2) + ')', U.f(b.GL, 1), U.f(b.HL, 2), U.f(-b.GL / (b.HL + lam), 3)], ['right', U.f(b.G - b.GL, 1), U.f(b.H - b.HL, 2), U.f(-(b.G - b.GL) / (b.H - b.HL + lam), 3)], ['whole node', U.f(b.G, 1), U.f(b.H, 2), U.f(-b.G / (b.H + lam), 3)]]);
      note.innerHTML = 'Gain = <b>' + U.f(b.gain, 2) + '</b>. With p = 0.5, g = 0.5 for a human post and −0.5 for an AI post, h = 0.25: G counts humans minus AI posts, halved. A positive leaf value pushes toward AI.';
    }
    draw();
  };
  W.boostLive = function (host) {
    Book.head(host, 'Boosting, tree by tree (toy)', 'Train boosted trees on the toy training companies’ structural answers and watch macro-F1 on training and test companies as trees are added.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.note(host, '');
    let depth = 3, eta = .3, run = null;
    Book.slider(ctr, 'depth', 1, 6, 1, depth, function (v) { depth = v; }); Book.slider(ctr, 'learning rate η', .05, 1, .05, eta, function (v) { eta = v; }, function (v) { return U.f(v, 2); });
    Book.button(ctr, 'Train 60 trees', go);
    function go() {
      if (run) run.stop(); const d = SS.data(), tr = d.rows.map(function (_, i) { return i; }).filter(function (i) { return d.rows[i].split === 'train'; });
      const Xt = tr.map(function (i) { return d.X[i]; }), yt = tr.map(function (i) { return d.y[i]; }), ptsT = [], ptsE = []; let k = 0;
      run = U.run(function () { k += 5; const m = ML.fitGBDT(Xt, yt, { trees: k, depth: depth, eta: eta });
        ptsT.push([k, 100 * ML.macroF1(yt, Xt.map(function (x) { return ML.predict(m, x); }))]); ptsE.push([k, 100 * ML.macroF1(d.te.map(function (i) { return d.y[i]; }), d.te.map(function (i) { return ML.predict(m, d.X[i]); }))]); return k < 60; },
        function () { U.lines(chart, [{ name: 'training companies', color: '#a0aec0', points: ptsT }, { name: 'test companies', color: 'var(--accent)', points: ptsE }], { xmin: 0, xmax: 60, ymin: 40, ymax: 100, xlabel: 'trees', ylabel: 'macro-F1 (toy)' });
          note.innerHTML = ptsE.length ? 'After ' + ptsE[ptsE.length - 1][0] + ' trees: training ' + U.f(ptsT[ptsT.length - 1][1], 1) + ', test ' + U.f(ptsE[ptsE.length - 1][1], 1) + '. A gap between the two curves is overfitting.' : ''; });
    }
    go();
  };
  W.gridSize = function (host) {
    Book.head(host, 'How big is a grid?', 'Choose how many values to try for each setting; the number of models to fit is computed. Defaults are App D’s binary grid.');
    const ctr = el('div', { class: 'controls' }, host), note = U.note(host, '');
    const v = { n_estimators: 3, max_depth: 3, reg_lambda: 3, scale_pos_weight: 4 };
    Object.keys(v).forEach(function (k) { Book.slider(ctr, k, 1, 6, 1, v[k], function (x) { v[k] = x; draw(); }); });
    function draw() { const n = Object.values(v).reduce(function (a, b) { return a * b; }, 1); note.innerHTML = '<b>' + n + '</b> configurations, each fitted on training data and scored on validation. The paper: 108 for the binary task, 27 for the six-source task. The toy study: ' + (EX.GRID.trees.length * EX.GRID.depth.length * EX.GRID.lambda.length * EX.GRID.spw.length) + ' (trees ' + EX.GRID.trees.join('/') + ', depth ' + EX.GRID.depth.join('/') + ', λ ' + EX.GRID.lambda.join('/') + ', scale_pos_weight ' + EX.GRID.spw.join('/') + ').'; }
    draw();
  };

  /* ---------- metrics ---------- */
  W.prCurve = function (host) {
    Book.head(host, 'Precision–recall on the toy test companies', 'The toy structural model’s AI probabilities, sorted. Move the threshold: the confusion counts and the point on the curve follow. Average precision (AUPRC) is computed for the whole curve.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.note(host, '');
    SS.model(); const d = SS.data(), y = d.te.map(function (i) { return d.y[i]; }), s = d.te.map(function (i) { return d.score[i]; });
    const ord = y.map(function (_, i) { return i; }).sort(function (a, b) { return s[b] - s[a]; }), P = y.reduce(function (a, b) { return a + b; }, 0), curve = []; let tp = 0;
    ord.forEach(function (i, k) { if (y[i]) tp++; curve.push([tp / P, tp / (k + 1)]); });
    let th = .5; Book.slider(ctr, 'threshold', 0, 1, .01, th, function (v) { th = v; draw(); }, function (v) { return U.f(v, 2); });
    function draw() {
      const yp = s.map(function (v) { return v >= th ? 1 : 0; }), cm = ML.confusion(y, yp, 2), rec = cm[1][1] / P, pre = cm[1][1] / Math.max(1, cm[1][1] + cm[0][1]);
      U.lines(chart, [{ name: 'precision–recall curve', color: 'var(--accent)', points: curve, marker: 'none' }, { name: 'this threshold', color: '#c0392b', points: [[rec, pre]] }], { xmin: 0, xmax: 1, ymin: .8, ymax: 1, xlabel: 'recall (AI posts found)', ylabel: 'precision' });
      note.innerHTML = 'AUPRC = <b>' + U.f(ML.auprc(y, s), 4) + '</b>. At ' + U.f(th, 2) + ': ' + cm[1][1] + ' AI posts found, ' + cm[0][1] + ' human posts called AI, macro-F1 ' + U.f(100 * ML.macroF1(y, yp), 1) + ' (toy). The curve barely depends on the threshold; macro-F1 does.';
    }
    draw();
  };
  W.bootDemo = function (host) {
    Book.head(host, 'Bootstrap the toy headline', 'Resample the toy test set and recompute macro-F1, 2,000 times. Choose what to resample: whole companies, whole prompts, or single posts. The histogram and the 95% interval are computed.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.note(host, '');
    SS.model(); const d = SS.data(), y = d.te.map(function (i) { return d.y[i]; }), yp = d.te.map(function (i) { return d.score[i] >= .5 ? 1 : 0; }); let unit = 'domain', seed = 1;
    Book.select(ctr, 'resample', [{ value: 'domain', label: 'companies' }, { value: 'prompt', label: 'prompts' }, { value: 'post', label: 'single posts' }], unit, function (v) { unit = v; draw(); });
    Book.button(ctr, 'Run again', function () { seed++; draw(); });
    function draw() {
      const cl = d.te.map(function (i, k) { return unit === 'post' ? k : d.rows[i][unit]; });
      const b = ML.clusterBoot(cl, function (ii) { return ML.macroF1(ii.map(function (q) { return y[q]; }), ii.map(function (q) { return yp[q]; })); }, 2000, SW.rng(seed * 97));
      const lo = Math.min(b.all[0], .7), bins = []; for (let k = 0; k < 30; k++) bins.push([lo + (1 - lo) * (k + .5) / 30, 0]);
      b.all.forEach(function (v) { bins[Math.min(29, Math.floor((v - lo) / (1 - lo) * 30))][1]++; });
      U.lines(chart, [{ name: 'resampled macro-F1', color: 'var(--accent)', points: bins.map(function (p) { return [100 * p[0], p[1]]; }) }], { xmin: 100 * lo, xmax: 100, ymin: 0, xlabel: 'macro-F1 (toy)', ylabel: 'resamples' });
      note.innerHTML = 'Toy point estimate ' + U.f(100 * ML.macroF1(y, yp), 1) + '; 95% interval <b>' + U.f(100 * b.lo, 1) + '–' + U.f(100 * b.hi, 1) + '</b> (width ' + U.f(100 * (b.hi - b.lo), 1) + '). Resampling companies gives the widest interval, because the test set holds only ' + new Set(d.te.map(function (i) { return d.rows[i].domain; })).size + ' companies.';
    }
    draw();
  };

  /* ---------- SHAP ---------- */
  W.shapley3 = function (host) {
    Book.head(host, 'Shapley values by brute force', 'A made-up model of three yes/no answers: AI score = a·[thesis] + b·[roadmap] + c·[thesis and summary close]. The value of each set of known answers is the model’s average over the unknown ones (each 50/50). Every order is enumerated.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    const v = { a: 1, b: .5, c: 1.5 };
    ['a', 'b', 'c'].forEach(function (k) { Book.slider(ctr, k, -2, 3, .25, v[k], function (x) { v[k] = x; draw(); }, function (x) { return U.f(x, 2); }); });
    const x = [1, 1, 1], f = function (z) { return v.a * z[0] + v.b * z[1] + v.c * z[0] * z[2]; };
    const val = function (S) { let s = 0, n = 0; for (let m = 0; m < 8; m++) { const z = [0, 1, 2].map(function (i) { return S.indexOf(i) >= 0 ? x[i] : (m >> i) & 1; }); s += f(z); n++; } return s / n; };
    function draw() {
      const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], phi = [0, 0, 0];
      perms.forEach(function (p) { const S = []; p.forEach(function (i) { const before = val(S); S.push(i); phi[i] += (val(S) - before) / 6; }); });
      out.innerHTML = ''; U.table(out, ['feature', 'φ (average added value)'], [['thesis', U.f(phi[0], 3)], ['roadmap', U.f(phi[1], 3)], ['summary close', U.f(phi[2], 3)], ['base value v(∅)', U.f(val([]), 3)], ['<b>sum</b>', '<b>' + U.f(val([]) + phi[0] + phi[1] + phi[2], 3) + '</b>']]);
      note.innerHTML = 'Prediction f(x) for the post with all three answers “yes” = ' + U.f(f(x), 3) + ': base + Σφ equals it. The interaction term c is shared equally between thesis and summary close.';
    }
    draw();
  };
  W.shapPost = function (host) {
    Book.head(host, 'TreeSHAP for one toy post', 'The toy structural model’s prediction for one test post, split into column contributions by TreeSHAP (ml.js). Orange pushes toward AI, blue toward human. The sum is checked against the model’s margin.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    const m = SS.model(), d = SS.data(); let k = 0;
    Book.slider(ctr, 'test post', 0, d.te.length - 1, 1, k, function (v) { k = v; draw(); }, function (v) { return '#' + v; });
    function draw() {
      const i = d.te[k], sh = ML.shap(m, d.X[i]), mar = ML.margin(m, d.X[i])[0], idx = Array.from(sh.phi.keys()).sort(function (a, b) { return Math.abs(sh.phi[b]) - Math.abs(sh.phi[a]); }).slice(0, 10);
      out.innerHTML = ''; U.hbars(out, idx.map(function (j) { return { label: d.cols[j].name + ' = ' + d.X[i][j], value: Math.abs(sh.phi[j]), text: (sh.phi[j] >= 0 ? '+' : '−') + U.f(Math.abs(sh.phi[j]), 3), color: sh.phi[j] >= 0 ? '#dd7a1f' : '#2b6cb0' }; }), { lw: 230 });
      const sum = sh.base + sh.phi.reduce(function (a, b) { return a + b; }, 0);
      note.innerHTML = SS.NAMES[d.rows[i].src] + ' post. Base ' + U.f(sh.base, 3) + ' + Σφ = ' + U.f(sum, 6) + '; model margin ' + U.f(mar, 6) + ' (difference ' + Math.abs(sum - mar).toExponential(1) + '). P(AI) = ' + U.pct(ML.sig(mar), 1) + '.';
    }
    draw();
  };

  /* ---------- core ---------- */
  W.coreCriteria = function (host) {
    Book.head(host, 'The core tests on the toy', 'Every column of the toy structural model with its four test results from the toy study (20 prompt-resampled refits, 5 label shuffles). Switch tests off to see how many values would pass.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    const on = { imp: true, stab: true, nul: true, gap: true };
    [['imp', 'top quartile'], ['stab', 'stable'], ['nul', 'above null'], ['gap', 'gap and spread']].forEach(function (z) { const l = el('label', null, ctr), c = el('input', { type: 'checkbox' }, l); c.checked = true; l.appendChild(document.createTextNode(' ' + z[1])); c.addEventListener('change', function () { on[z[0]] = c.checked; draw(); }); });
    function draw() {
      const C = TR.core, pass = function (r) { return (!on.imp || r.mean >= C.q75) && (!on.stab || (r.stab >= .55 && r.top >= .6)) && (!on.nul || r.mean > r.null95) && (!on.gap || (r.gap >= .2 && r.spread <= .35)); };
      const rows = C.rows.slice().sort(function (a, b) { return b.mean - a.mean; }).slice(0, 16), np = C.rows.filter(pass).length;
      out.innerHTML = ''; U.table(out, ['value', 'mean |SHAP|', 'stable / top-10', 'null 95th', 'gap', 'AI spread', 'leans', 'passes'], rows.map(function (r) { return { cls: pass(r) ? 'hi' : '', cells: [r.col, U.f(r.mean, 3), U.f(r.stab, 2) + ' / ' + U.f(r.top, 2), U.f(r.null95, 3), U.f(r.gap, 2), U.f(r.spread, 2), r.lean, pass(r) ? '✓' : ''] }; }));
      note.innerHTML = '<b>' + np + '</b> of ' + C.rows.length + ' toy values pass the selected tests (all four: ' + C.values.length + ' values on ' + C.features.length + ' features). The toy uses “top 10 of its ' + TR.columns.structural + ' columns” where the paper uses “top 25 of 840”, and 20 refits where the paper uses 50. Top-quartile cut-off: ' + U.f(C.q75, 3) + '.';
    }
    draw();
  };

  /* ---------- rarity ---------- */
  W.knn2d = function (host) {
    Book.head(host, 'Rarity in two dimensions', 'Made-up posts in a 2-D feature space: 60 “human” points spread widely and 60 “AI” points crowded around a few habits. Each point’s mean distance to its k nearest neighbours becomes a percentile; darker means rarer.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let k = 10, tight = .5;
    Book.slider(ctr, 'k', 1, 30, 1, k, function (v) { k = v; draw(); }); Book.slider(ctr, 'AI crowding', .1, 1.5, .05, tight, function (v) { tight = v; draw(); }, function (v) { return U.f(v, 2); });
    function draw() {
      const r = SW.rng(5), pts = [], g = function () { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()); };
      for (let i = 0; i < 60; i++) pts.push([g() * 1.6, g() * 1.6, 0]);
      const hubs = [[.8, .5], [-.6, .9], [.2, -.7]]; for (let i = 0; i < 60; i++) { const h = hubs[i % 3]; pts.push([h[0] + g() * tight, h[1] + g() * tight, 1]); }
      const ry = ML.rarity(pts.map(function (p) { return [p[0], p[1]]; }), pts.map(function () { return true; }), k), pct = ry.pct;
      out.innerHTML = ''; const s = U.svg(out, 640, 360);
      pts.forEach(function (p, i) { const x = 320 + p[0] * 70, y = 180 - p[1] * 50; if (x < 0 || x > 640 || y < 0 || y > 360) return;
        const ns = 'http://www.w3.org/2000/svg', e = document.createElementNS(ns, p[2] ? 'rect' : 'circle');
        if (p[2]) { e.setAttribute('x', x - 5); e.setAttribute('y', y - 5); e.setAttribute('width', 10); e.setAttribute('height', 10); } else { e.setAttribute('cx', x); e.setAttribute('cy', y); e.setAttribute('r', 5.5); }
        e.setAttribute('fill', U.rgba(p[2] ? '#c0392b' : '#2c7a6b', .15 + .85 * pct[i])); e.setAttribute('stroke', p[2] ? '#c0392b' : '#2c7a6b'); s.appendChild(e); });
      const h = pct.slice(0, 60), a = pct.slice(60);
      note.innerHTML = 'Circles: “human”; squares: “AI”. Mean rarity percentile: human <b>' + U.f(ML.mean(h), 3) + '</b>, AI <b>' + U.f(ML.mean(a), 3) + '</b>; Cohen’s d = ' + U.f(ML.cohenD(h, a), 2) + '; AUC = ' + U.f(ML.auc(pct.map(function (_, i) { return i < 60 ? 1 : 0; }), pct), 3) + '. Every point here is also a reference point (the paper uses train + val as reference).';
    }
    draw();
  };

  /* ---------- agreement ---------- */
  W.kappaCalc = function (host) {
    Book.head(host, 'Cohen’s κ from a 2 × 2 table', 'Two raters answer one yes/no question on 100 items. Set the four cells; observed agreement, chance agreement and κ are computed (ml.js, checked against scikit-learn).');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    const c = { yy: 10, yn: 3, ny: 2, nn: 85 };
    [['yy', 'both yes'], ['yn', 'A yes, B no'], ['ny', 'A no, B yes'], ['nn', 'both no']].forEach(function (z) { Book.slider(ctr, z[1], 0, 100, 1, c[z[0]], function (v) { c[z[0]] = v; draw(); }); });
    function draw() {
      const a = [], b = []; Object.keys(c).forEach(function (k) { for (let i = 0; i < c[k]; i++) { a.push(k[0]); b.push(k[1]); } }); const n = a.length; out.innerHTML = '';
      if (!n) { note.textContent = 'No items.'; return; }
      const po = (c.yy + c.nn) / n, pa = (c.yy + c.yn) / n, pb = (c.yy + c.ny) / n, pe = pa * pb + (1 - pa) * (1 - pb), k = ML.kappa(a, b);
      U.table(out, ['', 'B yes', 'B no'], [['A yes', c.yy, c.yn], ['A no', c.ny, c.nn]]);
      note.innerHTML = 'p<sub>o</sub> = ' + U.f(po, 3) + ', p<sub>e</sub> = ' + U.f(pa, 2) + '·' + U.f(pb, 2) + ' + ' + U.f(1 - pa, 2) + '·' + U.f(1 - pb, 2) + ' = ' + U.f(pe, 3) + ', κ = <b>' + U.f(k, 3) + '</b> on ' + n + ' items. ' + (k >= .6 ? 'Clears' : 'Misses') + ' the paper’s 0.60 bar.';
    }
    draw();
  };

  /* ---------- rewording ---------- */
  W.ngramDemo = function (host) {
    Book.head(host, 'How many n-word sequences survive?', 'A toy AI post and its rewording. For each n, the share of the original’s n-word sequences that still appear in the rewording is computed; the paper reports it for n = 13.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.note(host, '');
    let p = 20, m = 3; Book.slider(ctr, 'prompt', 0, 359, 1, p, function (v) { p = v; draw(); }, function (v) { return '#' + v; });
    Book.select(ctr, 'model', [1, 2, 3, 4, 5].map(function (k) { return { value: k, label: SS.NAMES[k] }; }), m, function (v) { m = +v; draw(); });
    function draw() {
      const a = SS.world().W.prompts[p].posts[m], b = SW.reword(SW.rng(p * 7 + m), a), pts = []; for (let n = 1; n <= 13; n++) pts.push([n, 100 * SS.survive(a.text, b.text, n)]);
      U.lines(chart, [{ name: 'surviving n-grams (toy)', color: 'var(--accent)', points: pts }], { xmin: 1, xmax: 13, ymin: 0, ymax: 100, xlabel: 'n (words)', ylabel: '% surviving' });
      note.innerHTML = 'Single words survive often (' + U.f(pts[0][1], 0) + '%), long sequences hardly at all (13-grams: ' + U.f(pts[12][1], 1) + '%). The paper: 73% of 13-grams changed, so 27% survived on average, with large differences between models (claude .535, gemini .003; App J). The toy’s rewording is harsher than the paper’s.';
    }
    draw();
  };

  /* ---------- code map ---------- */
  W.codeMap = function (host) {
    Book.head(host, 'Where each step lives in the release', 'Scripts of the release that this book cites, by step, with a link to each file at commit fae4c38.');
    const out = el('div', null, host), G = 'https://github.com/pulse-energy-eu/slopshape/blob/fae4c38de897fab203a4b63d86866592afec4725/';
    const rows = [['dedup at cosine 0.85', 'study_b/r3_dedup.py'], ['repeatability α, exact agreement', 'study_b/r5_qa.py'], ['format-sensitivity rule', 'study_b/r8_title_probe.py'], ['grids, headline fit, bootstrap CIs', 'study_b/r6_parity_fixes.py'], ['core values', 'study_b/r6_core_values.py'], ['rarity (25-NN percentile)', 'study_b/rarity.py'], ['rarity summaries, Cohen’s d', 'study_b/r6_rarity.py'], ['gold κ', 'study_b/gold_score.py'], ['stage map of the pipeline', 'code/README.md'], ['exclusion record (all rights reserved)', 'instrument/feature_exclusions.json'], ['methodology notes (all rights reserved)', 'artifacts/METHODOLOGY.md']];
    U.table(out, ['step', 'file'], rows.map(function (r) { return [r[0], '<a href="' + G + r[1] + '"><code>' + r[1] + '</code></a>']; }));
    U.note(host, rows.length + ' files. Code directories: PolyForm Noncommercial 1.0.0; instrument, prompts, artifacts and fetch lists: all rights reserved, for verification.');
  };
})();
