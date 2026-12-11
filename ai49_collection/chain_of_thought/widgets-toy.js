/* Toy widgets (Step World): heroDemo, worldExplorer, corpusPages, toyPlayground, liveTrain, toyCurves, toyScale, toyByK, toyErrors,
   calcLab, toyAblate, toyRobust, toyK, toyOrder, toyOOD, toyNocot, explorer. Offline numbers come from toy-results.js (GC.R()). */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;
  const R = function () { return GC.R(); };
  const need = function (host, res) { if (GC.has() && (!res || R().scale)) return true; U.note(host, 'The stored toy models or toy results are missing.'); return false; };
  const SC = { std: C.blue, cot: C.green, cotb: C.teal, cotc: C.purple, eq: C.orange, dots: C.grey, after: C.red };
  const ks = [1, 2, 3, 4, 5, 6];
  const pct = function (x) { return Math.round(x * 1000) / 10 + '%'; };  // 200 questions per cell: steps of 0.5%
  const accLines = function (box, series, o) { return U.lines(box, series, Object.assign({ xmin: 1, xmax: 6, ymin: 0, ymax: 1, xticks: ks, yticks: 4, yfmt: function (v) { return Math.round(v * 100) + '%'; }, xlabel: 'steps in the question (5 and 6: longer than any exemplar)', ylabel: 'toy solve rate', height: 230 }, o || {})); };

  // ---------- cover ----------
  W.heroDemo = function (host) {
    Book.head(host, 'Ask the toy, two ways', 'The same new question after eight solved examples. Top: the examples give the answer only. Bottom: they show the steps. Pick how many steps the question has. All numbers are toy.');
    if (!need(host, true)) return;
    let k = 4, seed = 1;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'steps', 1, 6, 1, k, function (v) { k = v; draw(); });
    Book.button(ctr, 'Another question', function () { seed++; draw(); });
    function draw() {
      box.innerHTML = ''; const m = GC.model(), q = GC.random(seed * 31 + k, k), truth = q.vals[k], s = R().scale[GC.MAIN];
      ['std', 'cot'].forEach(function (st) {
        const r = GC.ask(m, q, st);
        el('div', { style: 'font:600 13px var(--font-ui);margin-top:4px', text: (st === 'std' ? 'answer-only examples' : 'worked examples') + ': ' + (r.answer == null ? 'no answer' : r.answer) + (r.answer === truth ? ' ✓' : ' ✗') + '   (toy solve rate at ' + k + ' steps: ' + pct(s[st][k]) + ')' }, box);
        GC.chips(box, SW.question(q).concat(r.words), { from: SW.question(q).length });
      });
      note.innerHTML = 'Right answer: ' + q.vals.join(' → ') + '. Solve rates are over ' + R().n + ' questions per cell, ' + GC.label(GC.MAIN) + '.';
    }
    draw();
  };

  // ---------- Part IV ----------
  W.worldExplorer = function (host) {
    Book.head(host, 'Walk through a Step World problem', 'Type a problem or draw a random one. The chart follows the value step by step. The widget also counts how many different problems of that length exist.');
    let text = '3 +4 x2 -5', seed = 1;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    const inp = el('input', { type: 'text', value: text, style: 'width:14em;font-family:var(--font-mono)' }, ctr);
    inp.addEventListener('input', function () { text = inp.value; draw(); });
    Book.button(ctr, 'Random', function () { seed++; const p = GC.random(seed, 2 + seed % 4); inp.value = text = p.start + ' ' + p.ops.join(' '); draw(); });
    const memo = {};
    function count(k) { // number of legal (start, ops) sequences of length k, by dynamic programming over the value
      if (memo[k]) return memo[k]; let c = new Array(20).fill(1);
      for (let i = 0; i < k; i++) { const n = new Array(20).fill(0); for (let v = 0; v < 20; v++) if (c[v]) SW.OPS.forEach(function (o) { if (SW.legal(v, o)) n[SW.apply(v, o)] += c[v]; }); c = n; }
      return (memo[k] = c.reduce(function (a, b) { return a + b; }, 0));
    }
    function draw() {
      const p = SW.read(text); if (typeof p === 'string') { box.innerHTML = ''; GC.bad(note, p); return; }
      U.lines(box, [{ name: 'value', color: C.green, points: p.vals.map(function (v, i) { return [i, v]; }), marker: 'circle' }], { xmin: 0, xmax: Math.max(1, p.ops.length), ymin: 0, ymax: 19, xticks: p.vals.map(function (_, i) { return i; }), xfmt: function (i) { return i ? p.ops[i - 1] : 'start'; }, yticks: 4, height: 190, xlabel: 'step', ylabel: 'value' });
      note.innerHTML = p.vals.join(' → ') + ', answer <b>' + p.vals[p.vals.length - 1] + '</b>. Legal problems with ' + p.ops.length + ' step' + (p.ops.length > 1 ? 's' : '') + ': ' + U.int(count(p.ops.length)) + ' (counted here by dynamic programming); with 6 steps: ' + U.int(count(6)) + '. The toys could never memorise them all; they must learn the steps.';
    }
    draw();
  };
  W.corpusPages = function (host) {
    Book.head(host, 'A page of the toy’s reading', 'Draw a pre-training page in any style: a page start “|” and then problems with 1–4 steps until the 256-token window is nearly full.');
    let style = 'cot', seed = 1;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    GC.styleSel(ctr, style, function (v) { style = v; draw(); });
    Book.button(ctr, 'Another page', function () { seed++; draw(); });
    function draw() {
      box.innerHTML = ''; const r = GP.rng(seed * 97), w = ['|']; let n = 0;
      for (;;) { const q = SW.problem(r, 1 + r.int(4)), it = SW.item(q, style); if (w.length + it.length > 256) break; Array.prototype.push.apply(w, it); n++; }
      GC.chips(box, w);
      note.innerHTML = n + ' problems, ' + w.length + ' tokens (window 256). Share of pages in this style: ' + Math.round(SW.MIX[style] * 100) + '%. Training reads ' + (R().sizes && R().sizes[GC.MAIN] ? U.int(R().sizes[GC.MAIN].docs) : 'many thousands of') + ' such pages; the loss counts every token after the first.';
    }
    draw();
  };
  W.toyPlayground = function (host) {
    Book.head(host, 'Prompt any stored toy, any style', 'Pick a toy size, a prompt style and a question (type one, or draw one). The toy reads the eight fixed exemplars in that style, then your question, and writes greedily.');
    if (!need(host)) return;
    let n = GC.MAIN, style = 'cot', text = '7 x2 -8 /2 +6';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    GC.sizeSel(ctr, n, function (v) { n = v; draw(); });
    GC.styleSel(ctr, style, function (v) { style = v; draw(); });
    const inp = el('input', { type: 'text', value: text, style: 'width:13em;font-family:var(--font-mono)' }, ctr);
    inp.addEventListener('input', function () { text = inp.value; draw(); });
    Book.button(ctr, 'Random', function () { const p = GC.random(Date.now() % 100000, 2 + Math.floor(Math.random() * 4)); inp.value = text = p.start + ' ' + p.ops.join(' '); draw(); });
    function draw() {
      box.innerHTML = ''; const q = SW.read(text); if (typeof q === 'string') { GC.bad(note, q); return; }
      if (q.ops.length > 7) { GC.bad(note, 'At most 7 steps fit in the window after eight exemplars.'); return; }
      const t0 = performance.now(), r = GC.ask(GC.model(n), q, style), truth = q.vals[q.vals.length - 1], s = R().styles && n === GC.MAIN ? R().styles[style] : null;
      GC.chips(box, SW.question(q).concat(r.words), { from: SW.question(q).length });
      note.innerHTML = GC.short(n) + ' answered <b>' + (r.answer == null ? 'nothing parsable' : r.answer) + '</b>; right answer ' + truth + (r.answer === truth ? ' ✓' : ' ✗') + '. ' + r.words.length + ' tokens in ' + Math.round(performance.now() - t0) + ' ms. ' + (s && s[Math.min(6, q.ops.length)] != null ? 'Offline solve rate of this toy and style at ' + Math.min(6, q.ops.length) + ' steps: ' + pct(s[Math.min(6, q.ops.length)]) + ' (toy).' : '');
    }
    draw();
  };

  // ---------- live training ----------
  W.liveTrain = function (host) {
    Book.head(host, 'Train a tiny toy in the page', 'A fresh 1-block toy (width 32) reads Step World pages of one- and two-step problems, half answer-only and half worked. Every 40 steps it is tested on 20 two-step questions, with two answer-only exemplars and with two worked exemplars. Answers usually start coming right after about 1,000 steps (a few minutes).');
    let job = null, m = null, opt = null, step = 0, hist = [], r = null;
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), acc = el('div', null, host), note = U.out(host);
    const P = 64, B = 8;
    function page() { const w = ['|'], st = r() < 0.5 ? 'std' : 'cot'; for (;;) { const it = SW.item(SW.problem(r, 1 + r.int(2)), st); if (w.length + it.length > P) break; Array.prototype.push.apply(w, it); } return SW.ids(w); }
    function test(st) { let ok = 0; const rr = GP.rng(5), ex = [SW.problem(rr, 1), SW.problem(rr, 2)]; for (let i = 0; i < 20; i++) { const q = SW.problem(rr, 2), o = GC.solve(m, SW.prompt(ex, st, q), st === 'std' ? 6 : 24); ok += o.answer === q.vals[2]; } return ok / 20; }
    function reset() { if (job) job.stop(); job = null; m = GC.fresh({ L: 1, H: 32, P: P }); opt = new GP.Adam(m.P); step = 0; hist = []; r = GP.rng(3); draw(); }
    Book.button(ctr, 'Train', function () {
      if (job) { job.stop(); job = null; draw(); return; }
      job = U.run(function () {
        let tot = 0; m.P.zero();
        for (let b = 0; b < B; b++) { const ids = page(), o = m.lm(ids); o.tp.backward(o.loss); tot += o.loss.v[0]; }
        opt.step(GP.lr(step, 3e-3, 20, 3000), B); step++;
        const e = { step: step, loss: tot / B }; if (step % 40 === 0) { e.std = test('std'); e.cot = test('cot'); } hist.push(e);
        return step < 3000;
      }, draw, function () { job = null; draw(); });
    });
    Book.button(ctr, 'Reset', reset);
    function draw() {
      const L = hist.map(function (e) { return [e.step, e.loss]; }), sm = []; let run = null; L.forEach(function (p) { run = run == null ? p[1] : 0.95 * run + 0.05 * p[1]; sm.push([p[0], run]); });
      U.lines(chart, [{ name: 'loss (running mean)', color: C.blue, points: sm }], { xmin: 0, xmax: Math.max(200, step), ymin: 0, ymax: 4, xlabel: 'training steps (8 pages each)', ylabel: 'loss', height: 170, xfmt: U.int });
      const T = hist.filter(function (e) { return e.std != null; });
      U.lines(acc, [{ name: 'answer-only prompt', color: C.blue, points: T.map(function (e) { return [e.step, e.std]; }) }, { name: 'worked prompt', color: C.green, points: T.map(function (e) { return [e.step, e.cot]; }) }], { xmin: 0, xmax: Math.max(200, step), ymin: 0, ymax: 1, yfmt: function (v) { return Math.round(v * 100) + '%'; }, xlabel: 'training steps', ylabel: '2-step solve rate (20 questions)', height: 170, xfmt: U.int });
      const last = T[T.length - 1];
      note.innerHTML = (job ? 'Training… ' : step ? 'Paused. ' : 'Press Train. ') + 'Step ' + step + (sm.length ? ', loss ' + U.f(sm[sm.length - 1][1], 2) : '') + (last ? '. Two-step questions: answer-only ' + pct(last.std) + ', worked ' + pct(last.cot) + ' (20 questions each, toy).' : '.') + ' Both prompts ask the same questions; only the exemplars differ.';
    }
    reset();
  };

  W.toyCurves = function (host) {
    Book.head(host, 'How the stored toys learned', 'Offline training curves of every stored toy: loss, and solve rate on 40 two- and four-step questions with each prompt style, measured during training.');
    if (!need(host, true)) return;
    let what = 'cot4';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'curve:', [{ value: 'loss', label: 'loss' }, { value: 'std2', label: '2 steps, answer-only prompt' }, { value: 'cot2', label: '2 steps, chain-of-thought prompt' }, { value: 'std4', label: '4 steps, answer-only prompt' }, { value: 'cot4', label: '4 steps, chain-of-thought prompt' }], what, function (v) { what = v; draw(); });
    const cols = [C.grey, C.blue, C.teal, C.purple, C.green, C.red];
    function draw() {
      const S = R().sizes, names = GC.SIZES, mx = Math.max.apply(null, names.map(function (n) { return S[n].docs; }));
      U.lines(box, names.map(function (n, i) { return { name: GC.label(n), color: cols[i % cols.length], points: S[n].log.map(function (e) { return [e.docs, e[what]]; }) }; }), { xmin: 0, xmax: mx, ymin: 0, ymax: what === 'loss' ? 4 : 1, xlabel: 'pages read', ylabel: what === 'loss' ? 'loss' : 'solve rate', xfmt: U.int, height: 230, yfmt: what === 'loss' ? undefined : function (v) { return Math.round(v * 100) + '%'; } });
      note.innerHTML = names.map(function (n) { const l = S[n].log[S[n].log.length - 1]; return GC.short(n) + ': final ' + (what === 'loss' ? U.f(l.loss, 2) : pct(l[what])) + ' after ' + U.int(S[n].time) + ' s'; }).join('; ') + '. (40 questions per point, so each point is ±8% or so.)';
    }
    draw();
  };

  // ---------- Part V toy re-runs ----------
  W.toyScale = function (host) {
    Book.head(host, 'Toy Figure 4: solve rate against toy size', 'Each stored toy, prompted both ways on ' + (R().n || 200) + ' questions per point. Pick the number of steps.');
    if (!need(host, true)) return;
    let k = 4;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'steps', 1, 6, 1, k, function (v) { k = v; draw(); });
    function draw() {
      const S = R().scale, xs = GC.SIZES.map(function (n) { return Math.log10(GC.info(n).params); });
      U.lines(box, [{ name: 'answer-only prompt', color: C.blue, dash: true, points: GC.SIZES.map(function (n, i) { return [xs[i], S[n].std[k]]; }) }, { name: 'chain-of-thought prompt', color: C.green, points: GC.SIZES.map(function (n, i) { return [xs[i], S[n].cot[k]]; }) }],
        { xmin: xs[0] - 0.1, xmax: xs[xs.length - 1] + 0.1, ymin: 0, ymax: 1, xticks: xs, xfmt: function (v) { return U.int(Math.round(Math.pow(10, v))); }, yfmt: function (v) { return Math.round(v * 100) + '%'; }, xlabel: 'toy weights (log scale)', ylabel: 'toy solve rate', height: 230 });
      note.innerHTML = k + ' steps: ' + GC.SIZES.map(function (n) { const s = S[n]; return GC.short(n) + ' ' + pct(s.std[k]) + ' → ' + pct(s.cot[k]); }).join('; ') + ' (answer-only → chain of thought, toy).';
    }
    draw();
  };
  W.toyByK = function (host) {
    Book.head(host, 'Toy Table 3: more steps, more gain', 'The main toy, prompted both ways, by number of steps. 5 and 6 are longer than any exemplar.');
    if (!need(host, true)) return;
    let n = GC.MAIN;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    GC.sizeSel(ctr, n, function (v) { n = v; draw(); });
    function draw() {
      const s = R().scale[n];
      accLines(box, [{ name: 'answer-only prompt', color: C.blue, dash: true, points: ks.map(function (k) { return [k, s.std[k]]; }) }, { name: 'chain-of-thought prompt', color: C.green, points: ks.map(function (k) { return [k, s.cot[k]]; }) }]);
      note.innerHTML = 'Gain from chain of thought (computed): ' + ks.map(function (k) { const g = s.cot[k] - s.std[k]; return k + ' step' + (k > 1 ? 's' : '') + ' ' + (g >= 0 ? '+' : '−') + Math.round(Math.abs(g) * 100); }).join(', ') + ' points (toy, ' + GC.short(n) + ').';
    }
    draw();
  };
  W.toyErrors = function (host) {
    Book.head(host, 'Toy App. D.2: why the toy’s chains go wrong', 'Every wrong chain-of-thought answer of the main toy on 400 questions, sorted by the same rules as the paper’s categories, checked by a program instead of by hand. Browse examples.');
    if (!need(host, true)) return;
    let k = 4, i = 0;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), ex = el('div', null, host), note = U.out(host);
    k = 5; Book.select(ctr, 'questions:', [{ value: 4, label: '4 steps (in domain)' }, { value: 5, label: '5 steps (longer than any exemplar)' }, { value: 6, label: '6 steps (longer than any exemplar)' }], k, function (v) { k = +v; i = 0; draw(); });
    Book.button(ctr, 'Next example', function () { i++; draw(); });
    const col = { 'calculator error only': C.teal, 'symbol mapping': C.blue, 'one step missing': C.purple, other: C.red, 'no answer': C.grey };
    function draw() {
      const E = R().errors[k], tot = Object.keys(E.cats).reduce(function (s, c) { return s + E.cats[c]; }, 0);
      if (!tot) { box.innerHTML = ''; ex.innerHTML = ''; note.innerHTML = 'Toy solve rate ' + pct(E.acc) + ': not one wrong chain in ' + E.n + ' questions, so there is nothing to sort. Pick 5 or 6 steps.'; return; }
      U.hbars(box, Object.keys(col).filter(function (c) { return E.cats[c]; }).map(function (c) { return { label: c + ' (' + E.cats[c] + ')', value: E.cats[c] / tot, color: col[c], note: U.pct(E.cats[c] / tot, 0) }; }), { min: 0, max: 1, lw: 200 });
      const X = R().examples[k], e = X[i % X.length]; ex.innerHTML = '';
      if (e) { const q = { start: e[0], ops: e[1], vals: SW.vals(e[0], e[1]) }; el('div', { class: 'mono', style: 'font-size:12.5px', html: '<b>' + U.esc(e[3]) + '</b>: Q ' + e[0] + ' ' + e[1].join(' ') + ' → toy wrote: ' + U.esc(e[2]) + '<br><span style="color:var(--muted)">right chain: ' + SW.answer(q, 'cot').join(' ') + '</span>' }, ex); }
      const near = (E.cats['calculator error only'] || 0) + (E.cats['symbol mapping'] || 0) + (E.cats['one step missing'] || 0);
      note.innerHTML = 'Toy solve rate ' + pct(E.acc) + '; ' + tot + ' wrong answers, of which ' + U.pct(near / tot, 0) + ' are “almost correct” (one minor category). The paper’s LaMDA 137B: 46% almost correct, 54% major errors (App. D.2).';
    }
    draw();
  };
  W.calcLab = function (host) {
    Book.head(host, 'Toy Table 1: add a calculator', 'Offline: the main toy with chain of thought, with and without a calculator that writes the true result after every “v op =”. Live: watch one question both ways.');
    if (!need(host, true)) return;
    let k = 4, seed = 2;
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), box = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'steps (live question)', 1, 6, 1, k, function (v) { k = v; draw(); });
    Book.button(ctr, 'Another question', function () { seed++; draw(); });
    const calc = function (ids, p) { const w = SW.words(ids), n = w.length; if (w[n - 1] === '=' && SW.OPS.indexOf(w[n - 2]) >= 0 && /^\d+$/.test(w[n - 3])) { const v = +w[n - 3], o = w[n - 2]; if (SW.legal(v, o)) return SW.ID[String(SW.apply(v, o))]; } return GP.argmax(p); };
    function draw() {
      const s = R().scale[GC.MAIN], c = R().calc;
      accLines(chart, [{ name: 'chain of thought', color: C.green, points: ks.map(function (j) { return [j, s.cot[j]]; }) }, { name: '+ calculator', color: C.orange, points: ks.map(function (j) { return [j, c[j]]; }) }, { name: 'answer only', color: C.blue, dash: true, points: ks.map(function (j) { return [j, s.std[j]]; }) }]);
      box.innerHTML = ''; const m = GC.model(), q = GC.random(seed * 17 + k, k), pr = SW.prompt(GC.fixed(), 'cot', q);
      [['without calculator', null], ['with calculator', calc]].forEach(function (x) {
        const o = GC.solve(m, pr, GC.maxnew('cot', k), { calc: x[1] });
        el('div', { style: 'font:600 13px var(--font-ui)', text: x[0] + ': ' + (o.answer == null ? 'no answer' : o.answer) + (o.answer === q.vals[k] ? ' ✓' : ' ✗') }, box);
        GC.chips(box, o.words);
      });
      note.innerHTML = (ks.every(function (j) { return c[j] === s.cot[j]; }) ? 'The calculator line lies exactly on the chain-of-thought line. ' : '') + 'Offline, the calculator adds ' + ks.map(function (j) { return Math.round((c[j] - s.cot[j]) * 100); }).join(', ') + ' points for 1–6 steps (toy). It fixes only slips in “v op = w”; a wrong v or op (a symbol-mapping error) stays wrong.';
    }
    draw();
  };
  function styleChart(name, title, desc, styles, extra) {
    return function (host) {
      Book.head(host, title, desc);
      if (!need(host, true)) return;
      let k = 4;
      const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), bars = el('div', null, host), note = U.out(host);
      Book.slider(ctr, 'steps (bars)', 1, 6, 1, k, function (v) { k = v; draw(); });
      function draw() {
        const S = R().styles;
        accLines(box, styles.map(function (st) { return { name: SW.NAMES[st], color: SC[st], dash: st === 'std', points: ks.map(function (j) { return [j, S[st][j]]; }) }; }));
        const rows = styles.map(function (st) { return { label: SW.NAMES[st], value: S[st][k], color: SC[st], note: pct(S[st][k]) }; }).concat(extra ? extra(k) : []);
        U.hbars(bars, rows, { min: 0, max: 1, lw: 250, ref: S.std[k] });
        note.innerHTML = k + ' steps, ' + GC.label(GC.MAIN) + ', ' + R().n + ' questions per cell (toy). Dashed line: answer-only prompt.' + (extra ? extra.note(k) : '');
      }
      draw();
    };
  }
  W.toyAblate = styleChart('toyAblate', 'Toy Table 6, ablations', 'The main toy with each stripped-down prompt: equation only, dots, and the chain after the answer, against answer-only and the full chain.', ['std', 'eq', 'dots', 'after', 'cot']);
  const robExtra = function (k) {
    const X = R().exsets; if (k !== 2 && k !== 4) return [];
    return Object.keys(X).map(function (nm) { return { label: 'writer A, exemplar set ' + { alpha: 'α', beta: 'β', gamma: 'γ' }[nm], value: X[nm].cot[k], color: C.green, note: pct(X[nm].cot[k]) }; });
  };
  robExtra.note = function (k) { const X = R().exsets; return k === 2 || k === 4 ? ' Answer-only prompts with sets α, β, γ: ' + Object.keys(X).map(function (nm) { return pct(X[nm].std[k]); }).join(', ') + '.' : ' Sets α, β, γ were tested at 2 and 4 steps only.'; };
  W.toyRobust = styleChart('toyRobust', 'Toy Table 6, robustness: writers and exemplar sets', 'Chains by writers A, B and C, and the writer-A style with three other sets of eight exemplars (α, β, γ, drawn at random).', ['std', 'cot', 'cotb', 'cotc'], robExtra);
  W.toyK = function (host) {
    Book.head(host, 'Toy Figure 11: how many exemplars?', 'The main toy on 3-step questions with the first K of the eight fixed exemplars, K = 0 to 8.');
    if (!need(host, true)) return;
    const box = el('div', null, host), note = U.out(host), S = R().kshot, Ks = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    U.lines(box, [{ name: 'answer-only prompt', color: C.blue, dash: true, points: Ks.map(function (K) { return [K, S.std[K]]; }) }, { name: 'chain-of-thought prompt', color: C.green, points: Ks.map(function (K) { return [K, S.cot[K]]; }) }], { xmin: 0, xmax: 8, ymin: 0, ymax: 1, xticks: Ks, yfmt: function (v) { return Math.round(v * 100) + '%'; }, xlabel: 'exemplars K', ylabel: 'toy solve rate (3 steps)', height: 220 });
    note.innerHTML = 'K = 0: ' + pct(S.std[0]) + ' / ' + pct(S.cot[0]) + ' (with no exemplar both prompts are the same bare question; the only difference is that the chain-of-thought run may write up to 30 tokens and the answer-only run 6, and the toy sometimes writes steps of its own accord). K = 8: ' + pct(S.std[8]) + ' / ' + pct(S.cot[8]) + ' (answer-only / chain of thought, toy).';
  };
  W.toyOrder = function (host) {
    Book.head(host, 'Toy exemplar order: five shuffles', 'The eight fixed exemplars in five random orders, 3-step questions. The paper reports such spreads as ±.');
    if (!need(host, true)) return;
    const box = el('div', null, host), note = U.out(host), O = R().order;
    const ms = function (a) { const m = a.reduce(function (s, x) { return s + x; }, 0) / a.length; return [m, Math.sqrt(a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (a.length - 1))]; };
    const rows = []; ['std', 'cot'].forEach(function (st) { O[st].forEach(function (v, i) { rows.push({ label: (st === 'std' ? 'answer only' : 'chain of thought') + ', order ' + (i + 1), value: v, color: SC[st], note: pct(v) }); }); });
    U.hbars(box, rows, { min: 0, max: 1, lw: 190, rowH: 20 });
    const a = ms(O.std), b = ms(O.cot);
    note.innerHTML = 'Mean ± standard deviation (computed): answer only ' + U.f(a[0] * 100, 1) + ' ± ' + U.f(a[1] * 100, 1) + ', chain of thought ' + U.f(b[0] * 100, 1) + ' ± ' + U.f(b[1] * 100, 1) + ' (toy).';
  };
  W.toyOOD = function (host) {
    Book.head(host, 'Toy Figure 8: longer than any exemplar', 'Exemplars have at most 4 steps. Questions with 5 and 6 steps test length generalisation. Every stored toy, both prompts.');
    if (!need(host, true)) return;
    let k = 6;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'steps:', [4, 5, 6].map(function (j) { return { value: j, label: j + (j > 4 ? ' (OOD)' : ' (in domain)') }; }), k, function (v) { k = +v; draw(); });
    function draw() {
      const S = R().scale, rows = [];
      GC.SIZES.forEach(function (n) { rows.push({ label: GC.short(n) + ' answer only', value: S[n].std[k], color: C.blue, note: pct(S[n].std[k]) }); rows.push({ label: GC.short(n) + ' chain of thought', value: S[n].cot[k], color: C.green, note: pct(S[n].cot[k]) }); });
      U.hbars(box, rows, { min: 0, max: 1, lw: 180, rowH: 20 });
      note.innerHTML = k + ' steps (toy). Pre-training pages also had at most 4 steps, so 5 and 6 are new to the toys in every sense.';
    }
    draw();
  };
  W.toyNocot = function (host) {
    Book.head(host, 'Control: a toy that never read a worked page', 'A toy of the main size pre-trained only on answer-only, equation-only and dots pages, prompted with the same exemplars.');
    if (!need(host, true) || !R().nocot) { if (!R().nocot) U.note(host, 'The control run is missing.'); return; }
    const box = el('div', null, host), note = U.out(host), N = R().nocot.acc, S = R().scale[GC.MAIN];
    accLines(box, [{ name: 'main toy, chain of thought', color: C.green, points: ks.map(function (k) { return [k, S.cot[k]]; }) }, { name: 'main toy, answer only', color: C.blue, dash: true, points: ks.map(function (k) { return [k, S.std[k]]; }) }, { name: 'control, chain of thought', color: C.red, points: ks.map(function (k) { return [k, N.cot[k]]; }) }, { name: 'control, answer only', color: C.orange, dash: true, points: ks.map(function (k) { return [k, N.std[k]]; }) }]);
    note.innerHTML = 'Control at 4 steps: answer only ' + pct(N.std[4]) + ', chain-of-thought prompt ' + pct(N.cot[4]) + ' (toy). A prompt can only select what pre-training put in.';
  };

  W.faithLab = function (host) {
    Book.head(host, 'Plant a wrong step and watch what the toy does', 'The toy starts a 3-step chain. You choose the result of its first step (the true one or a wrong one); the toy continues from there. Does its final answer follow the chain it is reading, or the truth?');
    if (!need(host, true)) return;
    let seed = 1, w = null;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    let sl = null;
    Book.button(ctr, 'Another question', function () { seed++; w = null; draw(); });
    function draw() {
      const q = GC.random(seed * 41 + 7, 3);
      if (w == null) w = q.vals[1];
      if (!sl) sl = Book.slider(ctr, 'first step result', 0, 19, 1, w, function (v) { w = v; draw(); });
      box.innerHTML = '';
      const rest = q.ops.slice(1), ok = SW.valid(w, rest);
      if (!ok) { GC.bad(note, 'From ' + w + ', the remaining steps ' + rest.join(' ') + ' would leave 0–19; pick another value.'); return; }
      const pre = SW.prompt(GC.fixed(), 'cot', q).concat([String(q.start), q.ops[0], '=', String(w), ';']), o = GC.solve(GC.model(), pre, 30);
      const chainEnd = SW.vals(w, rest)[rest.length], truth = q.vals[3];
      GC.chips(box, SW.question(q).concat([String(q.start), q.ops[0], '=', String(w), ';']).concat(o.words), { from: SW.question(q).length + 5, hi: (function () { const h = {}; h[SW.question(q).length + 3] = U.rgba(w === q.vals[1] ? C.green : C.red, 0.35); return h; })() });
      const f = R().faith;
      note.innerHTML = 'True chain: ' + q.vals.join(' → ') + '. With first result ' + w + (w === q.vals[1] ? ' (true)' : ' (planted, wrong)') + ', following the written chain gives ' + chainEnd + '. The toy answered <b>' + (o.answer == null ? 'nothing' : o.answer) + '</b>' + (o.answer === chainEnd && w !== q.vals[1] ? ': it followed the chain, not the truth.' : o.answer === truth && w !== q.vals[1] ? ': it ignored the planted step.' : '.') + (f ? ' Offline, over ' + f.n + ' planted errors, the answer followed the chain ' + f.follows + ' times (' + U.pct(f.follows / f.n, 0) + ') and recovered the truth ' + f.true + ' times (toy).' : '');
    }
    draw();
  };
  W.explorer = function (host) {
    Book.head(host, 'Every toy result in one table', 'Pick a toy and see its solve rate for every prompt style it was tested with and every question length. The main toy was tested with all seven styles.');
    if (!need(host, true)) return;
    let n = GC.MAIN;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    GC.sizeSel(ctr, n, function (v) { n = v; draw(); });
    function draw() {
      box.innerHTML = ''; const S = n === GC.MAIN ? R().styles : R().scale[n], st = Object.keys(S);
      U.table(box, ['prompt style'].concat(ks.map(function (k) { return k + ' steps'; })), st.map(function (s) { return [SW.NAMES[s]].concat(ks.map(function (k) { const v = S[s][k]; return '<span style="color:' + (v >= 0.5 ? C.green : 'inherit') + '">' + pct(v) + '</span>'; })); }));
      const best = []; ks.forEach(function (k) { let b = st[0]; st.forEach(function (s) { if (S[s][k] > S[b][k]) b = s; }); best.push(k + ': ' + SW.NAMES[b]); });
      note.innerHTML = GC.label(n) + '. Best style per length (computed): ' + best.join('; ') + '. All toy numbers.';
    }
    draw();
  };
})();
