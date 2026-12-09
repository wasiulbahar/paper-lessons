/* Part VI widgets (training, §5): batching, hwCalc, adamBeta2, lrSchedule, dropoutSpots, labelSmooth, liveTrain, toyCurve, toyInspect. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;

  // Ch. 39: padding waste, random vs length-sorted batches
  W.batching = function (host) {
    Book.head(host, 'Batching by length', '200 toy sentence pairs of 4–40 words are cut into batches of about the token budget you set. Each row is a batch; dark = real tokens, light = padding up to the batch’s longest sentence. Compare random order with sorting by length first.');
    let budget = 400, sorted = true;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'tokens per batch', 100, 1200, 50, budget, function (v) { budget = v; draw(); });
    Book.select(ctr, 'order:', [{ value: 's', label: 'sorted by length' }, { value: 'r', label: 'random' }], 's', function (v) { sorted = v === 's'; draw(); });
    const box = el('div', null, host), out = U.out(host);
    const gen = TOY.stream(41, 4, 40), data = []; for (let i = 0; i < 200; i++) data.push(gen().t.length);
    function draw() {
      const L = sorted ? data.slice().sort(function (a, b) { return a - b; }) : data.slice(), batches = []; let cur = [];
      L.forEach(function (n) { const mx = Math.max(n, cur.length ? Math.max.apply(null, cur) : 0); if (cur.length && mx * (cur.length + 1) > budget) { batches.push(cur); cur = []; } cur.push(n); }); if (cur.length) batches.push(cur);
      let real = 0, tot = 0; batches.forEach(function (b) { const mx = Math.max.apply(null, b); real += b.reduce(function (s, x) { return s + x; }, 0); tot += mx * b.length; });
      box.innerHTML = ''; const show = batches.slice(0, 14), rw = 640, svg = U.svg(box, rw, show.length * 16 + 4, 360);
      show.forEach(function (b, i) { const mx = Math.max.apply(null, b), sc = (rw - 10) / budget; let x = 4; b.forEach(function (n) { Book.svg('rect', { x: x, y: 2 + i * 16, width: n * sc, height: 12, fill: U.rgba('#b4532a', 0.85) }, svg); Book.svg('rect', { x: x + n * sc, y: 2 + i * 16, width: (mx - n) * sc, height: 12, fill: U.rgba('#b4532a', 0.18) }, svg); x += mx * sc; }); });
      out.innerHTML = batches.length + ' batches. Padding: <b>' + U.pct(1 - real / tot, 1) + '</b> of all token slots are wasted (' + (sorted ? 'sorted' : 'random order') + '). The paper groups pairs “by approximate sequence length” and fills each batch with about 25,000 source and 25,000 target tokens [§5.1]. (Toy sentences; the first 14 batches drawn.)';
    }
    draw();
  };

  // Ch. 40: time, tokens and FLOPs of the paper's runs
  W.hwCalc = function (host) {
    Book.head(host, 'The training budget', 'Pick a model. Steps × seconds per step gives the wall-clock time; steps × tokens per batch the amount of text seen; time × 8 GPUs × 9.5 TFLOPS (footnote 5’s P100 figure) the estimated floating-point operations.');
    const M = { base: { steps: 100000, sec: 0.4 }, big: { steps: 300000, sec: 1.0 } }; let mdl = 'base';
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'model:', [{ value: 'base', label: 'base (§5.2)' }, { value: 'big', label: 'big (§5.2)' }], mdl, function (v) { mdl = v; draw(); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      const m = M[mdl], s = m.steps * m.sec, tok = m.steps * 25000, fl = s * 8 * 9.5e12;
      U.table(box, ['quantity', 'value'], [['steps', U.int(m.steps)], ['seconds per step (8 P100)', String(m.sec)], ['wall-clock time', U.int(s) + ' s = ' + (s / 3600).toFixed(1) + ' h = ' + (s / 86400).toFixed(2) + ' days'], ['GPU-hours', U.int(8 * s / 3600)], ['target tokens seen (≈ 25,000 per step)', (tok / 1e9).toFixed(1) + ' billion'], ['FLOPs estimate (time × 8 × 9.5 × 10¹²)', fl.toExponential(2)]]);
      out.innerHTML = mdl === 'base' ? '100,000 × 0.4 s is 11.1 hours; the paper rounds it to “12 hours” [§5.2]. Table 2’s 3.3 · 10¹⁸ FLOPs for the base model is 12 h × 8 GPUs × 9.5 TFLOPS (Chapter 49), slightly more than the 3.0 · 10¹⁸ above.' : '300,000 × 1.0 s is 3.47 days; the paper says 3.5 days [§5.2], and Table 2 lists 2.3 · 10¹⁹ FLOPs for the big model.';
    }
    draw();
  };

  // Ch. 41: how fast Adam's second moment reacts, β2 = 0.98 vs 0.999
  W.adamBeta2 = function (host) {
    Book.head(host, 'A short memory reacts faster', 'A simulated stream of gradients for one weight: noisy, with typical size 1 until step 300, then 10 times larger. Adam’s √s (its estimate of the gradient size) with β₂ = 0.98 (orange) and 0.999 (grey). Until √s catches up, Adam’s steps are up to 10 times too large.');
    let jump = 10;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'size jump at step 300 ×', 0.1, 20, 0.1, jump, function (v) { jump = v; draw(); }, function (v) { return v.toFixed(1); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      const r = TF.rng(4), g = []; for (let t = 1; t <= 800; t++) g.push(r.normal() * (t > 300 ? jump : 1));
      const run = function (b2) { let s = 0; const pts = []; g.forEach(function (x, i) { s = b2 * s + (1 - b2) * x * x; pts.push([i + 1, Math.sqrt(s / (1 - Math.pow(b2, i + 1)))]); }); return pts; };
      const a = run(0.98), b = run(0.999);
      U.lines(box, [{ name: 'β₂ = 0.98 (paper)', color: '#b4532a', points: a, marker: 'none' }, { name: 'β₂ = 0.999 (Adam default)', color: C.grey, points: b, marker: 'none' }, { name: 'true size', color: C.green, dash: '4 4', marker: 'none', points: [[1, 1], [300, 1], [301, jump], [800, jump]] }], { xmin: 1, xmax: 800, ymin: 0, ymax: Math.max(1.5, jump * 1.3), xticks: [1, 200, 400, 600, 800], xlabel: 'step', ylabel: '√s', height: 230 });
      const reach = function (pts) { for (let i = 300; i < pts.length; i++) if (pts[i][1] > 0.9 * Math.max(jump, 1) || (jump < 1 && pts[i][1] < 1.1 * jump)) return i + 1 - 300; return '> 500'; };
      out.innerHTML = 'Steps after the jump until √s is within 10% of the new size: β₂ = 0.98 → <b>' + reach(a) + '</b>, β₂ = 0.999 → <b>' + reach(b) + '</b>. Simulated gradients, not the paper’s.';
    }
    draw();
  };

  // Ch. 42: Eq. 3
  W.lrSchedule = function (host) {
    Book.head(host, 'The learning-rate schedule of Eq. (3)', 'lrate = d_model^−0.5 · min(step^−0.5, step · warmup^−1.5). Change d_model and warmup_steps, and move the marker along the training run.');
    let d = 512, warm = 4000, step = 4000, total = 100000;
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'model:', [{ value: '512', label: 'base, d_model = 512 (100K steps)' }, { value: '1024', label: 'big, d_model = 1024 (300K steps)' }, { value: '32', label: 'toy, d_model = 32 (4K steps)' }], '512', function (v) { d = +v; total = d === 1024 ? 300000 : d === 32 ? 4000 : 100000; if (d === 32) warm = 400; draw(); });
    Book.slider(ctr, 'warmup_steps', 100, 16000, 100, warm, function (v) { warm = v; draw(); });
    Book.slider(ctr, 'step', 1, 300000, 1, step, function (v) { step = v; draw(); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      const pts = [], N = 400; for (let i = 1; i <= N; i++) { const s = Math.round(i * total / N); pts.push([s, 1e4 * TF.noam(s, d, warm)]); }
      const st = Math.min(step, total), mk = [[st, 1e4 * TF.noam(st, d, warm)]], peak = TF.noam(warm, d, warm);
      U.lines(box, [{ name: 'lrate × 10⁴', color: '#b4532a', points: pts, marker: 'none' }, { name: 'step ' + U.int(st), color: C.blue, points: mk, noline: true, r: 5 }], { xmin: 0, xmax: total, ymin: 0, ymax: 1e4 * peak * 1.15, xticks: [0, total / 4, total / 2, 3 * total / 4, total], xfmt: function (v) { return v >= 1000 ? (v / 1000) + 'K' : v; }, xlabel: 'training step', ylabel: 'learning rate × 10⁴', height: 240, ydec: 1 });
      out.innerHTML = 'Peak at step ' + U.int(warm) + ': <b>' + peak.toExponential(2) + '</b>. At step ' + U.int(st) + ': ' + TF.noam(st, d, warm).toExponential(2) + ' (' + (st < warm ? 'warming up, linear' : 'decaying as 1/√step') + '). At the end (step ' + U.int(total) + '): ' + TF.noam(total, d, warm).toExponential(2) + '. Formula as printed in the paper; the toy’s own runs multiply it by 2.';
    }
    draw();
  };

  // Ch. 43: where dropout acts, and what it does to a vector
  W.dropoutSpots = function (host) {
    Book.head(host, 'Where the paper drops out', 'Left: one encoder layer; the red ✕ marks are the two kinds of dropout spots of §5.4. Right: dropout with rate p on a vector of 24 numbers (all 1.0): about p of them become 0, the rest are scaled by 1/(1 − p). Resample to draw a new random mask.');
    let p = 0.1, seed = 1;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'P_drop', 0, 0.9, 0.05, p, function (v) { p = v; draw(); }, function (v) { return v.toFixed(2); });
    Book.button(ctr, 'Resample', function () { seed++; draw(); });
    const g = el('div', { class: 'grid2' }, host), a = el('div', null, g), b = el('div', null, g), out = U.out(host);
    function draw() {
      a.innerHTML = ''; const svg = U.svg(a, 260, 300, 220), X = function (svg, x, y) { U.text(svg, x, y, '✕', { c: C.red, b: true, s: 16 }); };
      U.box(svg, 70, 250, 120, 28, { t: 'Embedding + PE', s: 11 }); X(svg, 205, 240); U.arrow(svg, 130, 250, 130, 218);
      U.box(svg, 60, 180, 140, 34, { fill: '#fde0c2', t: 'Self-Attention', s: 11, c: '#222' }); X(svg, 215, 172); U.box(svg, 60, 146, 140, 22, { fill: '#f3f2b6', t: 'Add & Norm', s: 11, c: '#222' }); U.arrow(svg, 130, 180, 130, 170);
      U.box(svg, 60, 92, 140, 34, { fill: '#c9e6f7', t: 'Feed Forward', s: 11, c: '#222' }); X(svg, 215, 84); U.box(svg, 60, 58, 140, 22, { fill: '#f3f2b6', t: 'Add & Norm', s: 11, c: '#222' }); U.arrow(svg, 130, 146, 130, 128); U.arrow(svg, 130, 92, 130, 82); U.arrow(svg, 130, 58, 130, 30);
      U.text(svg, 130, 20, '(layer output)', { s: 11 });
      const r = TF.rng(seed * 13), v = []; for (let i = 0; i < 24; i++) v.push(r() < p ? 0 : 1 / (1 - p));
      b.innerHTML = ''; U.strip(b, v.map(function (x) { return x / 2; }), { cell: 22, cols: 8, max: 1, numbers: false });
      const m = v.reduce(function (s, x) { return s + x; }, 0) / v.length;
      out.innerHTML = 'Zeroed: ' + v.filter(function (x) { return x === 0; }).length + ' of 24; survivors = ' + (p < 1 ? (1 / (1 - p)).toFixed(3) : '—') + '; mean of this draw ' + m.toFixed(3) + ' (expected 1). Table 3 (D): P_drop 0.0 → BLEU 24.6, 0.1 (base) → 25.8, 0.2 → 25.5 on newstest2013.';
    }
    draw();
  };

  // Ch. 44: label smoothing target and the best probability
  W.labelSmooth = function (host) {
    Book.head(host, 'Label smoothing: the best answer is no longer 100%', 'Left: the training target over a small vocabulary. Right: the loss as a function of the probability p the model gives the correct token (the rest spread evenly over wrong tokens), with and without smoothing. With smoothing, the minimum sits at p = 1 − ε.');
    let V = 10, eps = 0.1;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'ε_ls', 0, 0.5, 0.01, eps, function (v) { eps = v; draw(); }, function (v) { return v.toFixed(2); });
    Book.slider(ctr, 'vocabulary V', 3, 40, 1, V, function (v) { V = v; draw(); });
    const g = el('div', { class: 'grid2' }, host), a = el('div', null, g), b = el('div', null, g), out = U.out(host);
    function draw() {
      const q = []; for (let k = 0; k < Math.min(V, 12); k++) q.push(k === 2 ? 1 - eps : eps / (V - 1));
      Book.chart.bars(a, q.map(function (x, k) { return { label: k === 2 ? 'gold' : String(k + 1), value: x, note: x >= 0.01 ? x.toFixed(2) : x.toExponential(0), color: k === 2 ? C.teal : C.grey }; }), { max: 1, height: 200, tickFmt: function (v) { return v.toFixed(2); } });
      const L = function (p, e) { const w = (1 - p) / (V - 1); return -(1 - e) * Math.log(p) - e * Math.log(Math.max(w, 1e-12)); };
      const s0 = [], s1 = []; for (let p = 0.3; p < 0.9999; p += 0.005) { s0.push([p, L(p, 0)]); s1.push([p, L(p, eps)]); }
      U.lines(b, [{ name: 'no smoothing', color: C.grey, points: s0, marker: 'none' }, { name: 'ε = ' + eps.toFixed(2), color: '#b4532a', points: s1, marker: 'none' }], { xmin: 0.3, xmax: 1, ymin: 0, ymax: 3, xticks: [0.4, 0.6, 0.8, 1], xlabel: 'p(correct)', ylabel: 'loss', height: 200 });
      out.innerHTML = 'Target: ' + (1 - eps).toFixed(2) + ' on the gold token, ' + (eps / (V - 1)).toExponential(2) + ' on each of the other ' + (V - 1) + '. The smoothed loss is lowest at p = ' + (1 - eps).toFixed(2) + ' (the unsmoothed one at p = 1). With V = 37,000 and ε = 0.1 each wrong token gets 2.7 × 10⁻⁶ [§5.4]. Only the first 12 tokens are drawn.';
    }
    draw();
  };

  // Ch. 45: train a tiny Transformer live
  W.liveTrain = function (host) {
    Book.head(host, 'Train a Transformer on digits', 'Choose a task and press Train. Every step: 16 random digit lists of length 3–8, forward pass, gradients, one Adam step with the warmup schedule. The loss curve, the accuracy on 50 test lists, and the encoder–decoder attention for the example below update as it learns. Toy model: d_model 32, h 4, d_ff 64, N 1.');
    const cfg = { V: 13, d: 32, h: 4, dff: 64, N: 1, eos: 1, bos: 2, drop: 0, ls: 0.1, seed: 3, maxLen: 16 }, warm = 200, factor = 1;
    let task = 'reverse', m, opt, step, log, run = null, r, ex = '3 1 4 1 5 9 2', head = 'avg';
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'task:', ['copy', 'reverse', 'sort'], task, function (v) { task = v; reset(); });
    const bt = Book.button(ctr, 'Train ▸', function () { if (run) stop(); else go(); }, 'primary');
    Book.button(ctr, 'Reset', function () { reset(); });
    Book.button(ctr, 'Load stored model', function () { stop(); const st = window.TF_W && window.TF_W['fin_' + task]; if (!st) return; m = new TF.Model(Object.assign({}, st.cfg)); TF.unpack(m, st.w); opt = new TF.Adam(m.P); step = 1500; log = (window.TF_R.digits[task] || []).map(function (e) { return { s: e.step, l: e.loss, a: e.acc }; }); draw(true); });
    const ctr2 = el('div', { class: 'controls' }, host);
    const inp = el('input', { type: 'text', value: ex, style: 'width:160px;font:13px var(--font-mono);padding:4px 6px' }, el('label', { text: 'example digits: ' }, ctr2));
    inp.addEventListener('change', function () { ex = inp.value; draw(true); });
    Book.select(ctr2, 'heads:', [{ value: 'avg', label: 'average' }, { value: '0', label: 'head 1' }, { value: '1', label: 'head 2' }, { value: '2', label: 'head 3' }, { value: '3', label: 'head 4' }], head, function (v) { head = v; draw(true); });
    const a = el('div', null, host), b = el('div', { style: 'margin-top:8px' }, host), out = U.out(host);
    const test = []; const rt = TF.rng(999); for (let i = 0; i < 50; i++) test.push(TOY.digits.example(rt, 'copy', 3, 8).a);
    function acc() { let ok = 0; test.forEach(function (xs) { const t = TOY.digits.task[task](xs).map(function (x) { return x + 3; }).concat([1]); const gg = m.greedy(xs.map(function (x) { return x + 3; }).concat([1]), t.length + 2).ids; if (gg.join() === t.join()) ok++; }); return ok / test.length; }
    function reset() { stop(); m = new TF.Model(cfg); opt = new TF.Adam(m.P); step = 0; log = []; r = TF.rng(17); draw(true); }
    function stop() { if (run) run.stop(); run = null; bt.textContent = 'Train ▸'; }
    function go() {
      bt.textContent = 'Pause ❚❚'; if (!r) r = TF.rng(17);
      run = U.run(function () {
        if (step >= 3000) return false;
        step++; const bb = []; for (let i = 0; i < 16; i++) bb.push(TOY.digits.example(r, task, 3, 8));
        const o = m.batchGrad(bb, r); opt.step(TF.noam(step, cfg.d, warm, factor));
        if (step % 10 === 0) log.push({ s: step, l: o.nll, a: step % 100 === 0 ? acc() : null });
        return true;
      }, function () { draw(false); }, function () { stop(); draw(true); });
    }
    function draw(full) {
      const pts = log.map(function (e) { return [e.s, e.l]; }), ac = log.filter(function (e) { return e.a != null; }).map(function (e) { return [e.s, e.a * 2.5]; });
      U.lines(a, [{ name: 'loss (nats/token)', color: '#b4532a', points: pts.length ? pts : [[0, 2.6]], marker: 'none' }, { name: 'test accuracy (top line 2.5 = 100%)', color: C.green, points: ac.length ? ac : [[0, 0]], r: 3 }], { xmin: 0, xmax: Math.max(300, step), ymin: 0, ymax: 2.6, xlabel: 'step', height: 220, ydec: 1 });
      const xs = String(ex).replace(/[^0-9]/g, '').split('').slice(0, 12).map(Number); b.innerHTML = '';
      if (!xs.length) { out.innerHTML = 'Type some digits.'; return; }
      const src = xs.map(function (x) { return x + 3; }).concat([1]), gr = m.greedy(src, xs.length + 3).ids, words = gr.map(TOY.digits.word);
      const o = m.pair(src, gr, { grad: false, keep: true }), A = o.keep['d0.ca.A'];
      const M = A[0].map(function (row, i) { return row.map(function (_, j) { return head === 'avg' ? A.reduce(function (s, H) { return s + H[i][j]; }, 0) / A.length : A[+head][i][j]; }); });
      U.heatmap(b, M, xs.map(String).concat(['<eos>']), ['<s>'].concat(words.slice(0, -1)), { gray: false, color: '#b4532a', cell: 20 });
      const want = TOY.digits.task[task](xs).join(' '), got = words.filter(function (w) { return w.length === 1; }).join(' ');
      const lastA = log.filter(function (e) { return e.a != null; }).slice(-1)[0];
      out.innerHTML = 'Step <b>' + step + '</b>, learning rate ' + TF.noam(Math.max(1, step), cfg.d, warm, factor).toExponential(2) + (log.length ? ', loss ' + log[log.length - 1].l.toFixed(3) : '') + (lastA ? ', test accuracy <b>' + U.pct(lastA.a) + '</b> (whole lists exactly right)' : '') + '. Example: model says <b>' + (got ? U.esc(got) : '(no digits yet)') + '</b>; correct ' + task + ': ' + want + (got === want ? ' ✓' : '') + '. Grid below: encoder–decoder attention (layer 1); rows: decoder input at each step, columns: source digits. Toy results vary from run to run.';
    }
    reset();
  };

  // Ch. 46: the toy translator's training run
  W.toyCurve = function (host) {
    Book.head(host, 'How the toy translator learned', 'The stored toy translator’s training run (offline, same code as this page). Training loss (per token, with dropout on) and loss on 150 held-out toy sentences, plus greedy BLEU on those sentences at a few points.');
    const R = window.TF_R && window.TF_R.base, box = el('div', null, host), out = U.out(host);
    if (!R) { out.textContent = 'toy results missing'; return; }
    const tr = R.log.map(function (e) { return [e.step, e.train]; }), dv = R.log.filter(function (e) { return e.dev != null; }).map(function (e) { return [e.step, e.dev]; });
    U.lines(box, [{ name: 'training loss', color: '#b4532a', points: tr, marker: 'none' }, { name: 'held-out loss', color: C.blue, points: dv }], { xmin: 0, xmax: R.cfg.steps || 4000, ymin: 0, ymax: 3, xticks: [0, 1000, 2000, 3000, 4000], xlabel: 'step', ylabel: 'nats per token', height: 240 });
    const bl = R.log.filter(function (e) { return e.bleu != null; });
    out.innerHTML = 'Toy settings: d_model 32, h 4, d_ff 128, N 2, ' + U.int(R.params) + ' parameters, batches of ≈ 300 target tokens, warmup 400, 4,000 steps, P_drop 0.1, ε_ls 0.1, Adam (0.9, 0.98, 10⁻⁹). Greedy toy BLEU on the held-out set: ' + bl.map(function (e) { return 'step ' + e.step + ': ' + e.bleu.toFixed(1); }).join(', ') + '. Toy numbers.';
  };

  // Ch. 46: translate anything; per-token probabilities; known mistakes
  W.toyInspect = function (host) {
    Book.head(host, 'Try the toy translator', 'Type an English sentence made of toy words. The toy translates it (greedy and beam 4, α = 0.6) and shows the probability it gave each word of the exact toy French. Below: some of its mistakes on held-out sentences.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host), errs = el('div', null, host);
    const pk = TU.sentencePicker(ctr, TB.EX.long, draw);
    function draw(words) {
      box.innerHTML = ''; if (TU.toyErr(out, words)) return;
      const m = TB.model('base'), g = TB.translate(m, words, 1), bm = TB.translate(m, words, 4), ref = TB.ref(words), pr = m.logp(TOY.voc.enc(words).concat([1]), TOY.voc.enc(ref).concat([1]));
      U.alphaBars(box, ref.concat(['<eos>']), pr.map(function (l) { return Math.exp(-l); }), { color: C.teal, fmt: function (q) { return (100 * q).toFixed(0) + '%'; }, cw: 58 });
      const ok = function (x) { return x.join(' ') === ref.join(' ') ? ' ✓' : ' ✗'; };
      out.innerHTML = 'Greedy: <b>' + U.esc(g.fr.join(' ')) + '</b>' + ok(g.fr) + '<br>Beam 4: <b>' + U.esc(bm.fr.join(' ')) + '</b>' + ok(bm.fr) + '<br>Exact toy French: ' + U.esc(ref.join(' ')) + '. Bars: p(correct word | correct words before it, English), toy.';
    }
    const E = window.TF_R && window.TF_R.errors;
    if (E && E.length) { el('div', { html: '<b>Toy mistakes on held-out sentences</b>: greedy decoding gets ' + window.TF_R.devExact + '% of the 150 held-out sentences exactly right; ' + (E.length < 8 ? 'all ' : 'the first ') + E.length + ' mistakes are shown', style: 'font:12.5px var(--font-ui);margin-top:8px' }, errs); U.table(errs, ['English', 'toy output', 'correct'], E.map(function (e) { return [U.esc(e.en), U.esc(e.out), U.esc(e.ref)]; })); }
    pk.go();
  };
})();
