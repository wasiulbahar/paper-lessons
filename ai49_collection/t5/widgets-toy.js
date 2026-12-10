/* Part IV widgets and toy re-runs of the study: heroDemo, zooWorld, toyTrain (live training in the page), toyBaseline, toyAsk,
   and toy versions of the study tables: toyArch, toyObj, toySpan, toyRate, toyRepeat, toyMix, toyMT.
   Offline results come from toy-results.js (window.TR, written by _work/mkresults.py from _work/runs/*.json). */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, Z = window.ZOO, TC = window.TC;
  const TASKS = [['ask', 'ask (facts about unseen animals)'], ['gram', 'gram (acceptable or not)'], ['trans', 'trans (into Zooish)']];
  function R() { return (window.TR && window.TR.runs) || {}; }
  function run(n) { return R()[n]; }
  function mean(a) { return a.reduce(function (s, x) { return s + x; }, 0) / a.length; }
  function sd(a) { const m = mean(a); return Math.sqrt(a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / a.length); }
  function missing(host) { el('div', { class: 'out', text: 'Toy results are missing.' }, host); }

  // a bar chart of toy runs for one task: rows [{label, run}] (or {label, value})
  function toyBars(name, title, desc, rowsFn, o) {
    o = o || {};
    return function (host) {
      Book.head(host, title, desc + ' Toy numbers: accuracy on the held-out test set of each Tiny Zoo task, best checkpoint, one run each unless stated.');
      const rows0 = rowsFn(); if (!rows0.length || rows0.some(function (r) { return r.run && !run(r.run); })) { missing(host); return; }
      const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let t = o.task || 'ask', view = 'bars';
      Book.select(ctr, 'task:', TASKS.map(function (x) { return { value: x[0], label: x[1] }; }), t, function (x) { t = x; draw(); });
      Book.select(ctr, 'view:', [{ value: 'bars', label: 'bars' }, { value: 'table', label: 'all three tasks' }], view, function (x) { view = x; draw(); });
      const noise = window.TR.noise || {};
      function v(r, task) { return r.value != null ? r.value : run(r.run).ft[task]; }
      function draw() {
        box.innerHTML = ''; const rows = rowsFn();
        if (view === 'table') {
          U.table(box, ['toy variant'].concat(TASKS.map(function (x) { return x[0]; })).concat(o.extra ? [o.extra[0]] : []), rows.map(function (r) { return { cls: r.base ? 'hi' : '', cells: [U.esc(r.label)].concat(TASKS.map(function (x) { return TC.pctf(v(r, x[0])); })).concat(o.extra ? [o.extra[1](r)] : []) }; }));
        } else {
          const best = Math.max.apply(null, rows.map(function (r) { return v(r, t); })), cut = best - 2 * (noise[t] || 0);
          U.hbars(box, rows.map(function (r) { const x = v(r, t); return { label: r.label, value: 100 * x, note: TC.pctf(x) + (noise[t] && x >= cut - 1e-9 ? ' ●' : ''), bold: r.base, color: r.color || (r.base ? C.blue : x >= cut - 1e-9 ? C.green : C.grey) }; }), { max: 100, ticks: [0, 25, 50, 75, 100], labelW: o.lw || 230, rowH: 21, ref: o.ref ? 100 * v(o.ref(), t) : null });
        }
        out.innerHTML = (noise[t] ? '● = within 2 toy sd (' + TC.pctf(noise[t]) + ', from 5 seeds of the toy baseline) of the best. ' : '') + (o.note ? o.note(t) : '');
      }
      draw();
    };
  }

  // ---------- cover: the toy answers ----------
  W.heroDemo = function (host) {
    Book.head(host, 'A tiny T5, live', 'Pre-trained on Tiny Zoo sentences, fine-tuned on questions about 8 of its 16 animals. Ask it about any animal: text in, text out.');
    if (!TC.has('ask')) { missing(host); return; }
    const m = TC.model('ask'), ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'out' }, host); let A = 'emu', at = 'home';
    Book.select(ctr, '', Z.ANIMALS.map(function (a) { return { value: a, label: a }; }), A, function (x) { A = x; draw(); });
    Book.select(ctr, '', ['color', 'size', 'home', 'food'].map(function (x) { return { value: x, label: x }; }), at, function (x) { at = x; draw(); });
    function draw() {
      const q = 'ask : what ' + at + ' is the ' + A + ' ?', a = TC.out(m.greedy(TC.enc(q), 6).ids), ok = a === Z.KB[A][at];
      out.innerHTML = '<code>' + U.esc(q) + '</code> → <b>' + U.esc(a) + '</b> ' + (ok ? '✓' : '✗ (the fact table says ' + Z.KB[A][at] + ')') + (Z.ANIMALS.indexOf(A) >= 8 ? '<br>It was never asked about the ' + A + ' in fine-tuning; it read about it in pre-training.' : '');
    }
    draw();
  };

  // ---------- Ch. 31: the world ----------
  W.zooWorld = function (host) {
    Book.head(host, 'Tiny Zoo', 'The hidden fact table, the text the toy pre-trains on, and the three tasks. Press “new document” to see more pre-training text; switch tabs to see task examples.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let tab = 'facts', seed = 1;
    Book.select(ctr, 'show:', [{ value: 'facts', label: 'the fact table' }, { value: 'text', label: 'pre-training text' }, { value: 'ask', label: 'task: ask' }, { value: 'gram', label: 'task: gram' }, { value: 'trans', label: 'task: trans' }], tab, function (x) { tab = x; draw(); });
    Book.button(ctr, 'new document / examples', function () { seed++; draw(); });
    function draw() {
      box.innerHTML = ''; const r = Z.rng(seed);
      if (tab === 'facts') { U.table(box, ['animal', 'color', 'size', 'home', 'food', 'used in'], Z.ANIMALS.map(function (a, i) { const f = Z.KB[a]; return { cls: i < 8 ? '' : 'hi', cells: [a, f.color, f.size, f.home, f.food, i < 8 ? 'ask fine-tuning' : 'ask test only'] }; })); out.innerHTML = 'The table is never shown to the model. It only sees sentences written from it. Highlighted animals are never asked about during fine-tuning.'; return; }
      if (tab === 'text') { for (let k = 0; k < 3; k++) { const d = Z.document(r); el('pre', { text: d.join(' '), style: 'font:12.5px/1.5 var(--font-mono);white-space:pre-wrap;background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:6px 9px;margin:4px 0' }, box); } out.innerHTML = 'Documents of 1 to 30 words, built from 8 sentence patterns. The grammar can write ' + Z.SENTS.size + ' distinct true sentences. Facts recur in many forms: “the fox is blue”, “a blue fox sees …”, “the small blue fox sleeps”.'; return; }
      const T = Z.TASKS[tab], pick = function (a, n) { const o = []; for (let k = 0; k < n; k++) o.push(a[r.int(a.length)]); return o; };
      U.table(box, ['split', 'input', 'target'], pick(T.train, 4).map(function (x) { return ['train', U.esc(x[0]), U.esc(x[1].replace(/~/g, ''))]; }).concat(pick(T.test, 3).map(function (x) { return { cls: 'hi', cells: ['test', U.esc(x[0]), U.esc(x[1].replace(/~/g, ''))] }; })));
      out.innerHTML = { ask: '32 training questions (8 animals × 4 attributes), 32 test questions about the other 8 animals. Without pre-training the test answers are guesses.', gram: '256 training and 256 test sentences, half true, half spoiled by a swap or a deleted word; test sentences never appear in training. A CoLA-like task.', trans: '256 training and 128 test sentences into Zooish: each word spelled backwards and adjectives moved after the noun. A translation-like task the pre-training text says nothing about.' }[tab] + ' (' + T.train.length + ' train / ' + T.test.length + ' test)';
    }
    draw();
  };

  // ---------- Ch. 32: live training ----------
  W.toyTrain = function (host) {
    Book.head(host, 'Fine-tune a tiny T5 in your browser', 'Choose the starting point and a task, then press “train”. Each step: 8 training examples, teacher-forced loss, backpropagation, one Adafactor step (constant rate 0.003, as the toy’s offline fine-tuning). Every 20 steps the model answers test examples by greedy decoding (all 32 for ask, the first 64 for gram and trans). Run it twice, once from the pre-trained toy and once from random weights, and compare the curves.');
    if (!TC.has('pre')) { missing(host); return; }
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), acc = el('div', null, host), out = el('div', { class: 'out' }, host);
    let start = 'pre', task = 'ask', job = null; const curves = [];
    Book.select(ctr, 'start from:', [{ value: 'pre', label: 'the pre-trained toy' }, { value: 'fresh', label: 'random weights (no pre-training)' }], start, function (x) { start = x; });
    Book.select(ctr, 'task:', TASKS.map(function (x) { return { value: x[0], label: x[1] }; }), task, function (x) { task = x; });
    const go = Book.button(ctr, 'train 200 steps', function () { train(); }, 'primary');
    Book.button(ctr, 'stop', function () { if (job) job.stop(); job = null; go.disabled = false; });
    Book.button(ctr, 'clear curves', function () { curves.length = 0; draw(); });
    function evaluate(m, data) { let ok = 0; data.forEach(function (x) { if (TC.out(m.greedy(TC.enc(x[0]), 12).ids) === x[1].replace(/~/g, '')) ok++; }); return ok / data.length; }
    function train() {
      if (job) return; go.disabled = true;
      const m = start === 'pre' ? TC.model('pre').clone() : TC.fresh(1), opt = new T5M.Adafactor(m.P), r = Z.rng(curves.length + 5), T = Z.TASKS[task], test = T.test.slice(0, 64);
      const cv = { name: (start === 'pre' ? 'pre-trained' : 'random start') + ' · ' + task, color: [C.green, C.grey, C.blue, C.orange, C.purple, C.red][curves.length % 6], dash: start !== 'pre', loss: [], acc: [[0, evaluate(m, test)]] }; curves.push(cv);
      let n = 0, lsum = 0; const t0 = performance.now();
      job = U.run(function () {
        m.P.zero(); let L = 0;
        for (let b = 0; b < 8; b++) { const ex = T.train[r.int(T.train.length)], res = m.loss(TC.enc(ex[0]), TC.enc(ex[1])); res.tp.backward(res.loss, 1 / 8); L += res.loss.v[0] / 8; }
        opt.step(0.003); n++; lsum += L;
        if (n % 10 === 0) { cv.loss.push([n, lsum / 10]); lsum = 0; }
        if (n % 20 === 0) cv.acc.push([n, evaluate(m, test)]);
        return n < 200;
      }, function () { draw(n, performance.now() - t0); }, function () { job = null; go.disabled = false; draw(n, performance.now() - t0); });
    }
    function draw(n, ms) {
      box.innerHTML = ''; acc.innerHTML = '';
      if (!curves.length) { out.innerHTML = 'No runs yet.'; return; }
      U.lines(box, curves.map(function (c) { return { name: c.name + ' (loss)', color: c.color, dash: c.dash, points: c.loss }; }), { xmin: 0, xmax: 200, ymin: 0, ymax: 4, xlabel: 'step', ylabel: 'training loss', height: 200 });
      U.lines(acc, curves.map(function (c) { return { name: c.name + ' (test accuracy)', color: c.color, dash: c.dash, points: c.acc.map(function (p) { return [p[0], 100 * p[1]]; }) }; }), { xmin: 0, xmax: 200, ymin: 0, ymax: 100, xlabel: 'step', ylabel: 'test accuracy (%)', height: 200 });
      const c = curves[curves.length - 1], last = c.acc[c.acc.length - 1];
      out.innerHTML = (n != null ? 'Step ' + n + (ms ? ' (' + U.f(ms / Math.max(1, n), 0) + ' ms per step)' : '') + '. ' : '') + c.name + ': test accuracy ' + TC.pctf(last[1]) + ' at step ' + last[0] + ', best ' + TC.pctf(Math.max.apply(null, c.acc.map(function (p) { return p[1]; }))) + ' (toy).' + (task === 'trans' ? ' Translation needs more steps than this widget runs; the offline toy used 600.' : '');
    }
    draw();
  };

  // ---------- Ch. 33: the toy's Table 1 ----------
  W.toyBaseline = function (host) {
    Book.head(host, 'The toy’s Table 1', 'The toy baseline (encoder-decoder, i.i.d. denoising at 15%, 2,000 pre-training steps) over 5 seeds, against the same network fine-tuned from random weights (3 seeds). Mean ± sd, held-out test accuracy (toy).');
    const B = ['b_s1', 'b_s2', 'b_s3', 'b_s4', 'b_s5'], N = ['n_s1', 'n_s2', 'n_s3'];
    if (B.concat(N).some(function (k) { return !run(k); })) { missing(host); return; }
    const box = el('div', null, host), out = el('div', { class: 'out' }, host), rows = [];
    TASKS.forEach(function (t) { const b = B.map(function (k) { return run(k).ft[t[0]]; }), n = N.map(function (k) { return run(k).ft[t[0]]; }); rows.push([t[1], TC.pctf(mean(b)) + ' ± ' + U.f(100 * sd(b), 1), TC.pctf(mean(n)) + ' ± ' + U.f(100 * sd(n), 1), '+' + U.f(100 * (mean(b) - mean(n)), 0) + ' points']); });
    U.table(box, ['toy task', 'pre-trained (5 seeds)', 'from scratch (3 seeds)', 'gain'], rows);
    const g = TASKS.map(function (t) { return mean(B.map(function (k) { return run(k).ft[t[0]]; })) - mean(N.map(function (k) { return run(k).ft[t[0]]; })); });
    out.innerHTML = 'Pre-training adds about ' + U.f(100 * g[0], 0) + ' points on ask, whose test animals appear only in the pre-training text, and ' + U.f(100 * g[1], 0) + ' on gram, whose 256 training sentences are too few to learn the grammar from. It adds least to trans (' + U.f(100 * g[2], 0) + '), the task the pre-training text says nothing about, as WMT English to French, with the most task data, gains least in Table 1. Pre-training took ' + U.f(run('b_s1').pre_time / 60, 1) + ' minutes on one CPU core for this 237,184-weight toy.';
  };

  // ---------- Ch. 33: which facts transferred ----------
  W.toyAsk = function (host) {
    Book.head(host, 'Every question, answered by the stored toy', 'The fine-tuned toy answers all 64 questions. Left 8 animals: the fine-tuning questions. Right 8: never asked about, so every correct answer there was learned from plain sentences in pre-training. Green = correct; hover for the answer.');
    if (!TC.has('ask')) { missing(host); return; }
    const m = TC.model('ask'), box = el('div', null, host), out = el('div', { class: 'out' }, host), ATT = ['color', 'size', 'home', 'food'];
    const svg = U.svg(box, 640, 140, 420); let ok = [0, 0];
    Z.ANIMALS.forEach(function (A, i) {
      const x = 20 + i * 38 + (i >= 8 ? 14 : 0); U.text(svg, x + 16, 14, A, { s: 10.5 });
      ATT.forEach(function (at, k) {
        const a = TC.out(m.greedy(TC.enc('ask : what ' + at + ' is the ' + A + ' ?'), 6).ids), good = a === Z.KB[A][at]; if (good) ok[i >= 8 ? 1 : 0]++;
        const r = Book.svg('rect', { x: x, y: 22 + k * 26, width: 32, height: 22, rx: 3, fill: good ? U.rgba(C.green, 0.55) : U.rgba(C.red, 0.35) }, svg); Book.svg('title', { text: A + ' ' + at + ': said “' + a + '”, truth “' + Z.KB[A][at] + '”' }, r);
      });
    });
    ATT.forEach(function (at, k) { U.text(svg, 4, 37 + k * 26, at[0], { s: 10, a: 'start' }); });
    out.innerHTML = 'Fine-tuning animals: ' + ok[0] + '/32 correct. Unseen animals: <b>' + ok[1] + '/32</b> (toy). Sizes are easiest to guess (2 options); colours, homes and foods have 4.';
  };

  // ---------- toy re-runs of the study tables ----------
  const base = { label: 'baseline: enc-dec, i.i.d. replace spans 15%', run: 'b_s1', base: true };
  W.toyArch = toyBars('toyArch', 'Toy Table 2: architectures', 'The five shapes of §3.2.2 at toy size, each pre-trained with denoising (i.i.d. replace spans) and with a language-modelling objective (prefix LM; plain LM for the decoder-only model), then fine-tuned.', function () {
    return [base, { label: 'enc-dec, shared · denoising', run: 'a_shared' }, { label: 'enc-dec, 1 + 1 layers · denoising', run: 'a_small' }, { label: 'language model · denoising', run: 'a_lm' }, { label: 'prefix LM · denoising', run: 'a_plm' }, { label: 'enc-dec · LM objective', run: 'al_ed', color: C.blue }, { label: 'enc-dec, shared · LM objective', run: 'al_shared', color: C.blue }, { label: 'enc-dec, 1 + 1 · LM objective', run: 'al_small', color: C.blue }, { label: 'language model · LM objective', run: 'al_lm', color: C.blue }, { label: 'prefix LM · LM objective', run: 'al_plm', color: C.blue }];
  }, { lw: 260, extra: ['weights', function (r) { return U.int(run(r.run).params); }], note: function () { return 'Blue: language-modelling objective. Weights: 237,184 (2 + 2), 138,624 (shared), 122,176 (1 + 1), 105,536 (single stack).'; } });
  W.toyObj = toyBars('toyObj', 'Toy Tables 4 and 5: objectives', 'The objectives of Table 3 on Tiny Zoo, same network and steps.', function () {
    return [{ label: 'no pre-training', run: 'n_s1', color: C.red }, { label: 'prefix language modelling', run: 'o_prefix' }, { label: 'BERT-style', run: 'o_bert' }, { label: 'deshuffling', run: 'o_deshuf' }, { label: 'MASS-style', run: 'o_mass' }, base, { label: 'i.i.d. noise, drop tokens', run: 'o_drop' }, { label: 'random spans, mean 3', run: 'o_span3' }];
  }, { extra: ['target tokens per step', function (r) { const x = run(r.run); return x.tok_tgt ? U.int(x.tok_tgt / x.cfg.steps) : '–'; }], note: function () { return 'Switch to “all three tasks” to see how many target tokens each objective makes the decoder write per step (cost).'; } });
  W.toySpan = toyBars('toySpan', 'Toy Table 7: span length', 'Span corruption at 15% with mean span lengths 2, 3, 5 and 10, against i.i.d. corruption.', function () {
    return [base, { label: 'mean span 2', run: 'o_span2' }, { label: 'mean span 3', run: 'o_span3' }, { label: 'mean span 5', run: 'o_span5' }, { label: 'mean span 10', run: 'o_span10' }];
  }, { extra: ['target tokens per step', function (r) { const x = run(r.run); return U.int(x.tok_tgt / x.cfg.steps); }] });
  W.toyRate = toyBars('toyRate', 'Toy Table 6: corruption rate', 'The toy baseline objective with 10%, 15%, 25% and 50% corruption.', function () {
    return [{ label: '10%', run: 'r_10' }, { label: '15% (baseline)', run: 'b_s1', base: true }, { label: '25%', run: 'r_25' }, { label: '50%', run: 'r_50' }];
  }, { extra: ['target tokens per step', function (r) { const x = run(r.run); return U.int(x.tok_tgt / x.cfg.steps); }] });
  W.toyMix = toyBars('toyMix', 'Toy Table 11: multi-task mixing', 'One toy trained for 2,600 steps on a mixture of the unsupervised task and the three tasks (no separate fine-tuning), best checkpoint per task. Toy data set sizes: unlabeled 2¹⁶, ask 32, gram 256, trans 256.', function () {
    return [base, { label: 'equal mixing', run: 'm_equal' }, { label: 'examples-proportional, K = 256', run: 'm_p256' }, { label: 'examples-proportional, K = 1,024', run: 'm_p1024' }, { label: 'examples-proportional, K = 4,096', run: 'm_p4096' }, { label: 'temperature T = 2', run: 'm_t2' }, { label: 'temperature T = 4', run: 'm_t4' }];
  }, { lw: 250, extra: ['share of unlabeled text', function (r) { const x = run(r.run); return x.rates ? TC.pctf(x.rates.unsup) : '–'; }] });
  W.toyMT = toyBars('toyMT', 'Toy Table 12: multi-task pre-training', 'Pre-train on a mixture (examples-proportional, K = 1,024), then fine-tune each task as usual.', function () {
    return [base, { label: 'multi-task pre-training + fine-tuning', run: 't_mtft' }, { label: 'leave-one-out (ask left out)', run: 't_leave' }, { label: 'supervised multi-task pre-training', run: 't_sup' }];
  }, { lw: 270, note: function (t) { return t === 'ask' ? 'Leave-one-out: ask was not in this run’s pre-training mixture; compare its ask score with the full mixture.' : 'The leave-one-out row is only meaningful for ask.'; } });
  W.toyRepeat = toyBars('toyRepeat', 'Toy Table 9: repeated pre-training data', 'The toy reads 64,000 documents during pre-training (2,000 steps × 32). Limit the pool to 1,000, 250, 62 or 16 documents and the data repeats about 64, 256, 1,024 and 4,096 times, as in Table 9.', function () {
    return [{ label: 'fresh documents (no repeats)', run: 'b_s1', base: true }, { label: '1,000 documents (64 repeats)', run: 'c_1000' }, { label: '250 documents (256 repeats)', run: 'c_250' }, { label: '62 documents (~1,032 repeats)', run: 'c_62' }, { label: '16 documents (4,000 repeats)', run: 'c_16' }];
  }, { lw: 250 });
  // the loss curves, as in Figure 6
  W.toyRepeatLoss = function (host) {
    Book.head(host, 'Toy Figure 6: pre-training loss', 'Training loss of the toy during pre-training for each pool size (toy). Repeated pools reach far lower loss than fresh text: the toy memorises them.');
    const names = [['b_s1', 'fresh documents', C.blue], ['c_1000', '1,000 documents', C.green], ['c_250', '250', C.orange], ['c_62', '62', C.purple], ['c_16', '16', C.red]];
    if (names.some(function (x) { return !run(x[0]); })) { missing(host); return; }
    const box = el('div', null, host), out = el('div', { class: 'out' }, host);
    U.lines(box, names.map(function (x) { return { name: x[1], color: x[2], points: run(x[0]).pre }; }), { xmin: 0, xmax: 2000, ymin: 0, xlabel: 'pre-training step', ylabel: 'training loss (toy)', ymax: Math.ceil(Math.max.apply(null, names.map(function (x) { return run(x[0]).pre[0][1]; }))), height: 240 });
    out.innerHTML = 'Final loss: ' + names.map(function (x) { const p = run(x[0]).pre; return x[1] + ' ' + U.f(p[p.length - 1][1], 2); }).join(', ') + '.';
  };
})();
