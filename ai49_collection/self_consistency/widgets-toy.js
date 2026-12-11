/* Widgets for Part III (Clock World). Offline results come from toy-results.js (window.GR, made by _work/mkresults.py from recorded samples);
   the signature widget re-votes those recorded samples live, and liveBatch samples new ones with the stored toy. All numbers are toy numbers. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;
  const MS = [1, 5, 10, 20, 40];
  const has = function (host, key) { if (!window.GR || !GR[key]) { GC.bad(host, 'The offline toy results did not load.'); return false; } return true; };
  const kSel = function (ctr, v, on) { return Book.select(ctr, 'steps per question:', Object.keys(GR.main).map(function (k) { return { value: k, label: k + ' steps' }; }), String(v), on); };
  const dec = function (ch) { return ch === '-' ? null : ch.charCodeAt(0) - 97; };
  // expected correctness of a plurality vote with random tie-breaking (same rule as mkresults.vote_credit)
  function credit(ans, gold) {
    const c = {}; let top = 0; ans.forEach(function (a) { if (a != null) { c[a] = (c[a] || 0) + 1; if (c[a] > top) top = c[a]; } });
    if (!top) return 0; const tied = Object.keys(c).filter(function (a) { return c[a] === top; });
    return tied.indexOf(String(gold)) >= 0 ? 1 / tied.length : 0;
  }
  const yp = function (v) { return U.pct(v); };

  // ---------- Clock World ----------
  W.worldExplorer = function (host) {
    Book.head(host, 'One clock question, many correct solutions', 'Type a start hour (0–19) and steps. Every order of the steps is a correct worked answer, and all of them end at the same hour. Computed here.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    const inp = el('input', { type: 'text', value: '17 -3 +5 +6', style: 'width:13em;font-family:var(--font-mono)', 'aria-label': 'question' }, ctr);
    inp.addEventListener('input', draw);
    function fact(n) { return n <= 1 ? 1 : n * fact(n - 1); }
    function draw() {
      const q = CW.read(inp.value); box.innerHTML = '';
      if (!q) return GC.bad(note, 'Write a start hour 0–19 followed by steps like +3 or -7 (1 to 9).');
      if (q.ops.length > 7) return GC.bad(note, 'Up to 7 steps, please (7 steps already have 5,040 orders).');
      const seen = {}, list = [];
      CW.orders(q.ops.length).forEach(function (o) { const w = CW.item(q, 'cot', o).slice(q.ops.length + 4), key = w.join(' '); if (!seen[key]) { seen[key] = 1; list.push(w); } });
      list.slice(0, 6).forEach(function (w) { GC.chips(box, w); });
      const mult = {}; q.ops.forEach(function (o) { mult[o] = (mult[o] || 0) + 1; });
      const den = Object.keys(mult).reduce(function (a, o) { return a * fact(mult[o]); }, 1);
      note.innerHTML = 'Answer: (' + q.start + ' ' + q.ops.join(' ') + ') mod 20 = <b>' + CW.answer(q) + '</b>. Distinct correct worked answers: <b>' + list.length + '</b> = ' + q.ops.length + '! / ' + den + (list.length > 6 ? ' (first 6 shown)' : '') + '. Each has ' + (5 * q.ops.length + 3) + ' tokens.';
    }
    draw();
  };

  W.toyTrain = function (host) {
    if (!has(host, 'models')) return;
    Book.head(host, 'Training the toys', 'Next-token loss on training pages, and the greedy solve rate on 40 questions of 5 steps with the worked prompt, during pre-training. Toy numbers.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host); let what = 'loss';
    Book.select(ctr, 'show:', [{ value: 'loss', label: 'training loss' }, { value: 'cot5', label: 'greedy solve rate, 5 steps' }], what, function (v) { what = v; draw(); });
    const col = { sc32: C.purple, sc48: C.blue, sc64: C.green, fixed64: C.orange };
    function draw() {
      const names = Object.keys(GR.models);
      U.lines(box, names.map(function (n) { return { name: GC.short(n) + (GR.models[n].fixed ? ' (fixed order)' : ''), color: col[n] || C.grey, points: GR.models[n].log.map(function (e) { return [e.docs / 1000, e[what]]; }) }; }), { xmin: 0, ymin: 0, ymax: what === 'loss' ? 4.2 : 1, xlabel: 'training pages (thousands)', ylabel: what === 'loss' ? 'loss' : 'solve rate', yfmt: what === 'loss' ? null : yp });
      tab.innerHTML = ''; U.table(tab, ['toy', 'width', 'weights', 'pages', 'worked pages', 'minutes'], names.map(function (n) { const m = GR.models[n]; return [GC.short(n), m.H, U.int(m.params), U.int(m.docs), m.fixed ? 'steps in question order' : 'steps in random order', U.f(m.time / 60, 0)]; }));
    }
    draw();
  };

  // ---------- the signature widget: accuracy vs number of sampled paths ----------
  W.voteSim = function (host) {
    if (!has(host, 'main')) return;
    Book.head(host, 'Self-consistency vs number of sampled paths', 'For every toy question 40 solutions were sampled (T = 0.7) and recorded. Pick m: each question votes over m of its samples, drawn at random. The curve averages 10 draws per m, like the paper’s 10 runs; the grid shows one draw. Toy numbers, recomputed live.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), grid = el('div', null, host), note = U.out(host);
    let k = String(GR.K), m = 5, seed = 1;
    kSel(ctr, k, function (v) { k = v; draw(true); });
    Book.slider(ctr, 'm', 1, 40, 1, m, function (v) { m = v; draw(false); });
    Book.button(ctr, 'new draw', function () { seed++; draw(false); });
    let curve = null;
    function vote(q, mm, r) { const idx = r.shuffle(Array.from({ length: 40 }, function (_, i) { return i; })).slice(0, mm); return credit(idx.map(function (i) { return dec(q.s[i]); }), q.g); }
    function draw(full) {
      const R = GR.main[k].raw;
      if (full || !curve) { const r = GP.rng(7); curve = []; for (let mm = 1; mm <= 40; mm++) { let a = 0; R.forEach(function (q) { if (mm === 40) a += credit(q.s.split('').map(dec), q.g); else for (let t = 0; t < 10; t++) a += vote(q, mm, r) / 10; }); curve.push([mm, a / R.length]); } }
      const g = GR.main[k].greedy;
      const ch = U.lines(box, [{ name: 'self-consistency, m samples', color: C.green, points: curve }, { name: 'greedy decoding', color: C.grey, dash: true, points: [[1, g], [40, g]] }], { xmin: 1, xmax: 40, ymin: 0, ymax: 1, xlabel: 'm, sampled paths per question', ylabel: 'solve rate', yfmt: yp });
      if (ch && ch.X) Book.svg('circle', { cx: ch.X(m), cy: ch.Y(curve[m - 1][1]), r: 5, fill: C.green, stroke: 'var(--bg)', 'stroke-width': 2 }, ch.svg);
      const r = GP.rng(seed * 977); grid.innerHTML = ''; const wrap = el('div', { style: 'display:flex;flex-wrap:wrap;gap:2px;margin:8px 0' }, grid); let right = 0, fixed = 0, broke = 0;
      R.forEach(function (q, i) {
        const v = vote(q, m, r), gr = q.r === q.g; right += v; if (v === 1 && !gr) fixed++; if (v === 0 && gr) broke++;
        el('span', { title: 'question ' + (i + 1) + ': greedy ' + (gr ? 'right' : 'wrong') + ', vote ' + (v === 1 ? 'right' : v > 0 ? 'tied' : 'wrong'), style: 'width:11px;height:11px;border-radius:2px;display:inline-block;background:' + (v === 1 ? C.green : v > 0 ? C.gold : U.rgba(C.red, 0.55)) + ';' + (gr ? 'outline:1.5px solid var(--text);outline-offset:-1.5px' : '') }, wrap);
      });
      el('div', { class: 'note', html: 'Each square is one question: green = vote right, gold = tie with the right answer in it, red = vote wrong; outlined = greedy decoding was right.' }, grid);
      note.innerHTML = k + ' steps, ' + R.length + ' questions. Greedy: <b>' + yp(g) + '</b>. One sample: ' + yp(curve[0][1]) + '. Vote of ' + m + ': <b>' + yp(curve[m - 1][1]) + '</b> on average (this draw ' + yp(right / R.length) + '). In this draw the vote fixes ' + fixed + ' questions greedy got wrong and breaks ' + broke + ' that greedy got right.';
    }
    draw(true);
  };

  // ---------- live: sample new solutions and vote, for a batch of questions ----------
  W.liveBatch = function (host) {
    if (!GC.has()) return GC.bad(host, 'The stored toy models did not load.');
    Book.head(host, 'Run the experiment yourself', 'New random questions, new samples, all computed in your browser by the stored toy: greedy decoding vs a vote of m samples (T = 0.7). It takes a few seconds.');
    const ctr = el('div', { class: 'controls' }, host), bars = el('div', null, host), note = U.out(host);
    let n = 20, m = 10, k = GR.K || 5, seed = 1, job = null;
    Book.slider(ctr, 'questions', 5, 40, 5, n, function (v) { n = v; });
    Book.slider(ctr, 'samples m', 1, 20, 1, m, function (v) { m = v; });
    Book.slider(ctr, 'steps', 2, 7, 1, k, function (v) { k = v; });
    Book.button(ctr, 'run', function () { run(); });
    function run() {
      if (job) job.stop(); const r = GP.rng(seed++ * 4099), mod = GC.model(); let i = 0, g = 0, v = 0, s1 = 0;
      note.textContent = 'sampling…';
      job = U.run(function () {
        if (i >= n) return false;
        const q = CW.problem(r, k), d = new GC.Dec(mod, CW.ids(CW.prompt(GC.fixed(), 'cot', q))), gold = CW.answer(q), mx = GC.maxnew(k), ans = [];
        g += GC.sample(d, { T: 0, maxnew: mx }).answer === gold ? 1 : 0;
        for (let j = 0; j < m; j++) ans.push(GC.sample(d, { T: 0.7, rng: r, maxnew: mx }).answer);
        v += credit(ans, gold); s1 += ans[0] === gold ? 1 : 0; i++;
      }, function () {
        U.hbars(bars, [{ label: 'greedy decoding', value: g / Math.max(i, 1), color: C.grey, note: g + '/' + i }, { label: 'one sample', value: s1 / Math.max(i, 1), color: C.orange, note: s1 + '/' + i }, { label: 'vote of ' + m + ' samples', value: v / Math.max(i, 1), color: C.green, note: U.f(v, 1) + '/' + i }], { lw: 160, min: 0, max: 1.15, rowH: 26 });
        note.textContent = i < n ? 'sampling… ' + i + '/' + n : '';
      }, function () { note.innerHTML = n + ' new ' + k + '-step questions. Solve rates: greedy ' + yp(g / n) + ', one sample ' + yp(s1 / n) + ', vote of ' + m + ' <b>' + yp(v / n) + '</b> (ties count as a fraction). Small batches are noisy: run it again. Toy numbers.'; });
    }
    run();
  };

  // ---------- Table 1 on the toy ----------
  W.toyAgg = function (host) {
    if (!has(host, 'main')) return;
    Book.head(host, 'Table 1 on the toy: five ways to aggregate 40 samples', 'The same 40 recorded samples per question, aggregated by each rule of the paper’s Table 1. Toy numbers.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host); let k = String(GR.K);
    kSel(ctr, k, function (v) { k = v; draw(); });
    const N = { vote: 'Unweighted sum (majority vote)', sumN: 'Weighted sum (normalized)', sumU: 'Weighted sum (unnormalized)', avgN: 'Weighted avg (normalized)', avgU: 'Weighted avg (unnormalized)' };
    function draw() {
      const a = GR.main[k].agg, g = GR.main[k].greedy;
      U.hbars(box, [{ label: 'Greedy decode', value: g, color: C.grey, note: yp(g) }].concat(['avgU', 'avgN', 'sumU', 'sumN', 'vote'].map(function (x) { return { label: N[x], value: a[x], color: x === 'vote' ? C.green : x.indexOf('avg') === 0 ? C.red : C.blue, note: U.pct(a[x], 1) }; })), { lw: 220, min: 0, max: 1.1, ref: g });
      note.innerHTML = k + ' steps: vote ' + U.pct(a.vote, 1) + ', normalised weighted sum ' + U.pct(a.sumN, 1) + ', unnormalised weighted sum ' + U.pct(a.sumU, 1) + ', weighted averages ' + U.pct(a.avgN, 1) + ' and ' + U.pct(a.avgU, 1) + '. Compare the order with the paper’s Table 1.';
    }
    draw();
  };

  // ---------- generic "curve over m" widget for several toy experiments ----------
  function curves(host, series, o) {
    U.lines(host, series.map(function (s) { return { name: s.name, color: s.color, dash: s.dash, points: s.v.map(function (y, i) { return [s.x ? s.x[i] : MS[i], y]; }) }; }), Object.assign({ xmin: 0, xmax: 40, ymin: 0, ymax: 1, xlabel: 'samples (or beams, or prompts)', ylabel: 'solve rate', yfmt: yp }, o || {}));
  }
  const pick = function (a) { return MS.map(function (m) { return a[m - 1]; }); };

  W.toyTemp = function (host) {
    if (!has(host, 'temps')) return;
    Book.head(host, 'Sampling settings on the toy', 'Vote accuracy at 1, 5, 10, 20 and 40 samples for each sampling setting; dashed: greedy. The bar list shows how often a single sample is right. Toy numbers, ' + GR.K + '-step questions.');
    const box = el('div', null, host), bars = el('div', null, host), note = U.out(host), T = GR.temps;
    const keys = Object.keys(T).filter(function (x) { return x !== 'greedy'; }).sort(), col = [C.purple, C.blue, C.green, C.orange, C.red, C.teal, C.gold, C.pink];
    const lab = function (x) { return x.replace(/^T([\d.]+)k(\d+)$/, 'T = $1, top-k $2').replace(/^T([\d.]+)$/, 'T = $1').replace(/^p([\d.]+)$/, 'nucleus p = $1'); };
    curves(box, keys.map(function (x, i) { return { name: lab(x), color: col[i % col.length], v: T[x].sc }; }).concat([{ name: 'greedy', color: C.grey, dash: true, v: [T.greedy, T.greedy], x: [1, 40] }]));
    U.hbars(bars, keys.map(function (x, i) { return { label: lab(x), value: T[x].right, color: col[i % col.length], note: U.pct(T[x].right, 1) + ' of samples right' }; }), { lw: 150, min: 0, max: 1.2 });
    const best = keys.slice().sort(function (a, b) { return T[b].sc[4] - T[a].sc[4]; });
    note.innerHTML = 'At 40 samples the best setting is ' + lab(best[0]) + ' (' + U.pct(T[best[0]].sc[4], 1) + '), the worst ' + lab(best[best.length - 1]) + ' (' + U.pct(T[best[best.length - 1]].sc[4], 1) + '); greedy ' + U.pct(T.greedy, 1) + '. Low temperature gives little variety; high temperature gives variety but more wrong samples.';
  };

  W.toyRank = function (host) {
    if (!has(host, 'main')) return;
    Book.head(host, 'Sample-and-rank on the toy', 'The same recorded samples, two ways: keep the answer of the single most probable sample (by plain or length-normalised log-probability), or vote. Toy numbers.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host); let k = String(GR.K);
    kSel(ctr, k, function (v) { k = v; draw(); });
    function draw() {
      const R = GR.main[k], g = R.greedy;
      curves(box, [{ name: 'self-consistency (vote)', color: C.green, v: pick(R.sc) }, { name: 'sample-and-rank, normalised', color: C.blue, v: R.rankN }, { name: 'sample-and-rank, unnormalised', color: C.purple, v: R.rankU }, { name: 'greedy', color: C.grey, dash: true, v: [g, g], x: [1, 40] }], { xlabel: 'samples' });
      note.innerHTML = k + ' steps, 40 samples: vote ' + U.pct(R.sc[39], 1) + ', ranked by normalised probability ' + U.pct(R.rankN[4], 1) + ', by plain probability ' + U.pct(R.rankU[4], 1) + ', greedy ' + U.pct(g, 1) + '.';
    }
    draw();
  };

  W.toyBeam = function (host) {
    if (!has(host, 'beam')) return;
    Book.head(host, 'Beam search on the toy', 'Top beam, a vote over all b beams, and a vote over b samples, at the same budget b. The bars count how many different answers the b beams contain. Toy numbers, ' + GR.K + '-step questions.');
    const box = el('div', null, host), bars = el('div', null, host), note = U.out(host), B = GR.beam;
    curves(box, [{ name: 'beam search (top beam)', color: C.red, v: B.top, x: B.w }, { name: 'self-consistency using beam search', color: C.orange, v: B.vote, x: B.w }, { name: 'self-consistency using sampling', color: C.green, v: B.sc, x: B.w }], { xlabel: 'beam size / paths' });
    U.hbars(bars, B.w.map(function (w, i) { return { label: 'beam ' + w, value: B.distinct[i], color: C.orange, note: U.f(B.distinct[i], 2) + ' different answers' }; }), { lw: 80, min: 0, max: Math.max.apply(null, B.distinct) * 1.3 });
    const i = B.w.length - 1;
    note.innerHTML = 'At ' + B.w[i] + ': top beam ' + U.pct(B.top[i], 1) + ', vote over beams ' + U.pct(B.vote[i], 1) + ', vote over samples ' + U.pct(B.sc[i], 1) + '.';
  };

  W.toyEns = function (host) {
    if (!has(host, 'perm')) return;
    Book.head(host, 'Prompt-order ensembles on the toy', 'Shuffle the four exemplars into random orders, decode each prompt greedily, and vote over the answers; compare with a vote over samples of one prompt. Toy numbers, ' + GR.K + '-step questions.');
    const box = el('div', null, host), note = U.out(host), P = GR.perm, M = GR.main[String(GR.K)];
    curves(box, [{ name: 'self-consistency (samples)', color: C.green, v: pick(M.sc) }, { name: 'ensemble of prompt orders', color: C.blue, v: P.curve }, { name: 'greedy, book’s order', color: C.grey, dash: true, v: [M.greedy, M.greedy], x: [1, 40] }], { xlabel: 'samples or prompt orders' });
    note.innerHTML = 'With 40: prompt-order ensemble ' + U.pct(P.curve[4], 1) + ', self-consistency ' + U.pct(M.sc[39], 1) + ', greedy ' + U.pct(M.greedy, 1) + '. On average ' + U.pct(P.agree) + ' of the 40 prompt orders give the most common answer: reshuffling the prompt changes the toy’s greedy answer far less than sampling does.';
  };

  W.toyConf = function (host) {
    if (!has(host, 'main')) return;
    Book.head(host, 'Consistency as confidence (Figure 5 on the toy)', 'Questions grouped by consistency: the share of the 40 samples that agree with the winning answer. Bars: how often the vote is right in each group. Toy numbers.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host); let k = String(GR.K);
    kSel(ctr, k, function (v) { k = v; draw(); });
    function draw() {
      const B = GR.main[k].conf;
      U.hbars(box, B.map(function (b) { return { label: U.pct(b.lo) + '–' + U.pct(b.hi) + ' agree', value: b.acc, color: C.green, note: b.acc == null ? 'no questions' : U.pct(b.acc) + ' right (' + b.n + ' questions)' }; }), { lw: 130, min: 0, max: 1.3 });
      const lo = B.filter(function (b) { return b.n && b.acc != null; });
      note.innerHTML = lo.length ? 'Least consistent group with questions: ' + U.pct(lo[0].acc) + ' right; most consistent: ' + U.pct(lo[lo.length - 1].acc) + ' right. A low share of agreeing samples flags an answer to distrust.' : '';
    }
    draw();
  };

  W.toyStyle = function (host) {
    if (!has(host, 'styles')) return;
    Book.head(host, 'Prompt styles and diversity (Table 8 on the toy)', 'Greedy vs a vote of 40 samples, for four prompts and for the toy trained only on worked answers in question order. Bars on the right: how many of 8 recorded samples were different texts. Toy numbers, ' + GR.K + '-step questions.');
    const box = el('div', null, host), bars = el('div', null, host), note = U.out(host), S = GR.styles, keys = Object.keys(S);
    const rows = []; keys.forEach(function (x) { rows.push({ label: S[x].name + ': greedy', value: S[x].greedy, color: C.grey, note: U.pct(S[x].greedy, 1) }); rows.push({ label: S[x].name + ': vote of 40', value: S[x].sc[4], color: C.green, note: U.pct(S[x].sc[4], 1) + ' (' + (S[x].sc[4] - S[x].greedy >= 0 ? '+' : '−') + U.f(Math.abs(100 * (S[x].sc[4] - S[x].greedy)), 1) + ')' }); });
    U.hbars(box, rows, { lw: 280, min: 0, max: 1.2, width: 700, rowH: 22 });
    U.hbars(bars, keys.map(function (x) { return { label: S[x].name, value: S[x].distinct, color: C.orange, note: U.f(S[x].distinct, 1) + ' of 8 different' }; }), { lw: 280, min: 0, max: 9.5, width: 700, rowH: 22 });
    note.innerHTML = 'The vote needs samples that are right often and differ: the fixed-order toy’s samples are near-copies (few different texts) and gain little; the answer-only and expression-only samples differ but are guesses (chance level), so there is nothing to amplify.';
  };

  W.toyScale = function (host) {
    if (!has(host, 'scale') || !GR.scale.length) return GC.bad(host, 'The offline toy results did not load.');
    Book.head(host, 'Model size and training (Figure 4, right, on the toy)', 'Greedy vs a vote of 40 samples for the toys of different widths and for the main toy part-way through its training. Toy numbers, ' + GR.K + '-step questions.');
    const box = el('div', null, host), note = U.out(host), L = GR.scale.slice().sort(function (a, b) { return a.params - b.params || a.docs - b.docs; });
    const rows = []; L.forEach(function (s) { const lab = GC.short(s.name) + ' after ' + U.int(s.docs / 1000) + 'k pages'; rows.push({ label: lab + ': greedy', value: s.greedy, color: C.grey, note: U.pct(s.greedy, 1) }); rows.push({ label: lab + ': vote of 40', value: s.sc[4], color: C.green, note: U.pct(s.sc[4], 1) + ' (' + (s.sc[4] - s.greedy >= 0 ? '+' : '−') + U.f(Math.abs(100 * (s.sc[4] - s.greedy)), 1) + ')' }); });
    U.hbars(box, rows, { lw: 300, min: 0, max: 1.2, width: 720, rowH: 22 });
    note.innerHTML = 'Toys at chance level gain nothing: the vote has no right answer to amplify. Once a toy is right often enough, the vote adds a lot.';
  };

  W.toyFail = function (host) {
    if (!has(host, 'main')) return;
    Book.head(host, 'Where the vote goes wrong', 'Every toy question placed by how many of its 40 samples were right. Green: the vote of 40 is right; red: wrong (or a tie). Toy numbers.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host); let k = GR.main['8'] ? '8' : String(GR.K);
    kSel(ctr, k, function (v) { k = v; draw(); });
    function draw() {
      const R = GR.main[k].raw, bins = []; for (let i = 0; i < 10; i++) bins.push({ ok: 0, bad: 0 });
      let gRvW = 0, lowWin = 0;
      R.forEach(function (q) {
        const s = q.s.split('').map(dec), nr = s.filter(function (a) { return a === q.g; }).length, v = credit(s, q.g);
        const b = bins[Math.min(9, Math.floor(nr / 4))]; if (v === 1) b.ok++; else b.bad++;
        if (q.r === q.g && v < 1) gRvW++; if (v === 1 && nr < 20) lowWin++;
      });
      box.innerHTML = ''; const s = U.svg(box, 620, 230, 420), mx = Math.max.apply(null, bins.map(function (b) { return b.ok + b.bad; })) || 1;
      bins.forEach(function (b, i) {
        const x = 40 + i * 56, h1 = 170 * b.ok / mx, h2 = 170 * b.bad / mx;
        Book.svg('rect', { x: x, y: 190 - h1, width: 46, height: h1, fill: C.green }, s); Book.svg('rect', { x: x, y: 190 - h1 - h2, width: 46, height: h2, fill: U.rgba(C.red, 0.7) }, s);
        U.text(s, x + 23, 206, (i * 4) + '–' + (i * 4 + 3 + (i === 9 ? 1 : 0)), { s: 10.5 }); if (b.ok + b.bad) U.text(s, x + 23, 186 - h1 - h2, String(b.ok + b.bad), { s: 10 });
      });
      U.text(s, 310, 225, 'samples right, out of 40', { s: 11.5 });
      note.innerHTML = 'The vote is right on ' + lowWin + ' questions where <b>fewer than half</b> the samples were right (the wrong ones split), and wrong on ' + gRvW + ' questions where greedy decoding was right. In the middle bins the vote is right only when the wrong answers split more than the right ones.';
    }
    draw();
  };
})();
