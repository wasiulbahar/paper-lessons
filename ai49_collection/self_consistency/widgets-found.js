/* Widgets for Parts I and II: decoding, sampling, sequence probability, voting and the method itself.
   Live widgets run the stored toy models (common.js); offline ones read the toy samples in toy-results.js (window.GR); paper numbers come from paper-data.js. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, PD = window.PD;
  const ex = function () { return GC.fixed(); };
  const ansTxt = function (a) { return a == null ? 'no answer' : String(a); };
  // a question picker: text box + "random" button. on(q) gets {start, ops}.
  function qPicker(ctr, init, on, kk) {
    const inp = el('input', { type: 'text', value: init, style: 'width:13em;font-family:var(--font-mono)', 'aria-label': 'question' }, ctr);
    let seed = 11;
    Book.button(ctr, 'random question', function () { const q = CW.problem(GP.rng(seed++ * 7919), kk || 4); inp.value = [q.start].concat(q.ops).join(' '); on(q); });
    inp.addEventListener('change', function () { on(CW.read(inp.value)); });
    return inp;
  }
  // votes as bars, right answer green
  function tally(host, counts, gold, o) {
    o = o || {}; const keys = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }), tot = keys.reduce(function (s, k) { return s + counts[k]; }, 0);
    if (!tot) { host.innerHTML = '<span class="note">no answers yet</span>'; return; }
    U.hbars(host, keys.slice(0, o.max || 8).map(function (k) { return { label: 'answer ' + k + (+k === gold ? ' ✓' : ''), value: counts[k], color: +k === gold ? C.green : C.grey, note: counts[k] + (o.of ? ' of ' + tot : '') }; }), { lw: 100, max: Math.max.apply(null, keys.map(function (k) { return counts[k]; })) * 1.15, rowH: 22 });
  }

  // ---------- cover: ask the toy ten times ----------
  W.heroDemo = function (host) {
    if (!GC.has()) return GC.bad(host, 'The stored toy models did not load.');
    Book.head(host, 'Ask a tiny model the same question ten times', 'A toy language model (trained for this book on sums on a 20-hour clock) answers by writing out steps. Greedy decoding gives one answer; ten sampled answers give a vote. Toy model, live in your browser.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), bars = el('div', null, host), note = U.out(host);
    let q = CW.read(GR.hero || '7 +8 -9 +5 +6 -2 +4'), seed = 1;
    qPicker(ctr, [q.start].concat(q.ops).join(' '), function (v) { if (!v) return GC.bad(note, 'Write a start hour 0–19 and steps like +3 or -7.'); q = v; go(); }, 7);
    Book.button(ctr, 'sample again', function () { seed++; go(); });
    function go() {
      const m = GC.model(), d = new GC.Dec(m, CW.ids(CW.prompt(ex(), 'cot', q))), gold = CW.answer(q), mx = GC.maxnew(q.ops.length);
      const g = GC.sample(d, { T: 0, maxnew: mx }), r = GP.rng(seed * 101), s = [];
      for (let i = 0; i < 10; i++) s.push(GC.sample(d, { T: 0.7, rng: r, maxnew: mx }));
      out.innerHTML = ''; el('div', { class: 'note', text: 'Greedy decoding:' }, out); GC.chips(out, g.words);
      el('div', { class: 'note', text: 'Three of the ten samples:' }, out); s.slice(0, 3).forEach(function (x) { GC.chips(out, x.words); });
      const v = GC.vote(s.map(function (x) { return x.answer; })); tally(bars, v.counts, gold, { of: true });
      note.innerHTML = 'Right answer ' + gold + '. Greedy says <b>' + ansTxt(g.answer) + '</b> (' + (g.answer === gold ? 'right' : 'wrong') + '); the vote of ten samples says <b>' + ansTxt(v.top) + '</b> (' + (v.top === gold ? 'right' : 'wrong') + '). Toy numbers.';
    }
    go();
  };

  // ---------- Figure 1: the paper's three sampled paths ----------
  W.duckPaths = function (host) {
    Book.head(host, 'Figure 1: three sampled solutions, one vote', 'The paper’s own example. Untick a solution to drop it from the vote; the tally is recomputed.');
    const P = [
      { t: 'She has 16 - 3 - 4 = 9 eggs left. So she makes $2 * 9 = $18 per day.', a: 18 },
      { t: 'This means she she sells the remainder for $2 * (16 - 4 - 3) = $26 per day.', a: 26 },
      { t: 'She eats 3 for breakfast, so she has 16 - 3 = 13 left. Then she bakes muffins, so she has 13 - 4 = 9 eggs left. So she has 9 eggs * $2 = $18.', a: 18 }];
    const on = [true, true, true], box = el('div', null, host), note = U.out(host);
    el('div', { class: 'note', html: 'Greedy decode: “This means she uses 3 + 4 = 7 eggs every day. She sells the remainder for $2 per egg, so in total she sells 7 * $2 = $14 per day. The answer is $14.” (wrong)' }, host);
    P.forEach(function (p, i) {
      const lab = el('label', { style: 'display:flex;gap:8px;align-items:flex-start;margin:6px 0' }, box);
      const cb = el('input', { type: 'checkbox' }, lab); cb.checked = true; cb.addEventListener('change', function () { on[i] = cb.checked; draw(); });
      el('span', { html: 'Sampled path ' + (i + 1) + ': “' + p.t + ' The answer is $' + p.a + '.” ' + (p.a === 18 ? '<b style="color:' + C.green + '">✓</b>' : '<b style="color:' + C.red + '">✗</b>') }, lab);
    });
    function draw() {
      const v = GC.vote(P.filter(function (_, i) { return on[i]; }).map(function (p) { return p.a; })), ks = Object.keys(v.counts);
      const tie = ks.filter(function (k) { return v.counts[k] === v.counts[v.top]; }).length > 1;
      note.innerHTML = !ks.length ? 'No solutions selected.' : 'Votes: ' + ks.map(function (k) { return '$' + k + ' × ' + v.counts[k]; }).join(', ') + '. ' + (tie ? 'A <b>tie</b>: the vote cannot decide (the paper’s runs with 40 samples rarely tie).' : 'Majority answer: <b>$' + v.top + '</b> (' + (v.top === 18 ? 'right' : 'wrong') + ').');
    }
    draw();
  };

  // ---------- next-token distribution ----------
  W.nextDist = function (host) {
    if (!GC.has()) return GC.bad(host, 'The stored toy models did not load.');
    Book.head(host, 'The toy model’s next-token probabilities', 'The prompt is the book’s four worked exemplars plus your question, ending in “A”. Bars: the 12 most likely first tokens of the answer. Toy model, live.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    let q = CW.read('3 +4 -2'), name = GC.MAIN;
    qPicker(ctr, '3 +4 -2', function (v) { if (!v) return GC.bad(note, 'Write a start hour 0–19 and steps like +3 or -7.'); q = v; draw(); }, 3);
    GC.sizeSel(ctr, name, function (v) { name = v; draw(); });
    function draw() {
      const d = new GC.Dec(GC.model(name), CW.ids(CW.prompt(ex(), 'cot', q))), p = Array.from(d.lp).map(Math.exp);
      const idx = p.map(function (_, i) { return i; }).sort(function (a, b) { return p[b] - p[a]; }).slice(0, 12);
      U.hbars(box, idx.map(function (i) { return { label: '“' + CW.VOCAB[i] + '”', value: p[i], color: i === idx[0] ? C.orange : 'var(--accent)', note: U.pct(p[i], 1) }; }), { lw: 70, max: 1.1, rowH: 20 });
      let H = 0; p.forEach(function (x) { if (x > 0) H -= x * Math.log2(x); });
      note.innerHTML = 'The top token “' + CW.VOCAB[idx[0]] + '” has ' + U.pct(p[idx[0]], 1) + '. The first token of a worked answer should be the start hour, ' + q.start + '. All ' + CW.V + ' probabilities add up to ' + U.f(p.reduce(function (a, b) { return a + b; }, 0), 3) + '; spread (entropy) ' + U.f(H, 2) + ' bits. Toy numbers.';
    }
    draw();
  };

  // ---------- greedy misses the likeliest answer ----------
  W.greedyTrap = function (host) {
    Book.head(host, 'A two-step tree where greedy goes wrong', 'Step 1 picks a branch, step 2 picks a final answer. Each answer’s total probability is the sum over the paths that reach it. Drag the sliders. Hand-made numbers, not a model.');
    const ctr = el('div', { class: 'controls' }, host), svgBox = el('div', null, host), bars = el('div', null, host), note = U.out(host);
    let pA = 0.55, a1 = 0.4, b5 = 0.9;
    Book.slider(ctr, 'P(branch A)', 0.05, 0.95, 0.05, pA, function (v) { pA = v; draw(); }, function (v) { return U.f(v, 2); });
    Book.slider(ctr, 'A → 7', 0.1, 1, 0.05, a1, function (v) { a1 = v; draw(); }, function (v) { return U.f(v, 2); });
    Book.slider(ctr, 'B → 5', 0.1, 1, 0.05, b5, function (v) { b5 = v; draw(); }, function (v) { return U.f(v, 2); });
    function draw() {
      const rest = (1 - a1) / 2, paths = [['A', 7, pA * a1, a1], ['A', 3, pA * rest, rest], ['A', 9, pA * rest, rest], ['B', 5, (1 - pA) * b5, b5], ['B', 7, (1 - pA) * (1 - b5), 1 - b5]];
      const tot = {}; paths.forEach(function (p) { tot[p[1]] = (tot[p[1]] || 0) + p[2]; });
      const first = pA >= 0.5 ? 'A' : 'B', second = paths.filter(function (p) { return p[0] === first; }).sort(function (x, y) { return y[3] - x[3]; })[0][1];
      const best = Object.keys(tot).sort(function (x, y) { return tot[y] - tot[x]; })[0];
      svgBox.innerHTML = ''; const s = U.svg(svgBox, 560, 190, 420);
      U.box(s, 10, 80, 70, 30, { t: 'question' });
      [['A', 50, pA], ['B', 140, 1 - pA]].forEach(function (b) {
        U.arrow(s, 80, 95, 180, b[1] + 15, { color: b[0] === first ? C.orange : undefined, w: b[0] === first ? 2.6 : 1.4 }); U.text(s, 128, b[1] + (b[0] === 'A' ? 40 : 2), U.f(b[2], 2), { s: 11 });
        U.box(s, 180, b[1], 70, 30, { t: 'branch ' + b[0] });
      });
      paths.forEach(function (p, i) {
        const y = 10 + i * 36, y0 = p[0] === 'A' ? 65 : 155, on = p[0] === first && p[1] === second;
        U.arrow(s, 250, y0, 380, y + 12, { color: on ? C.orange : undefined, w: on ? 2.6 : 1.2 }); U.text(s, 320, (y0 + y + 12) / 2 - 3, U.f(p[3], 2), { s: 10.5 });
        U.box(s, 380, y, 170, 26, { t: 'answer ' + p[1] + '  path ' + U.f(p[2], 3), s: 11.5 });
      });
      U.hbars(bars, Object.keys(tot).map(function (k) { return { label: 'P(answer ' + k + ')', value: tot[k], color: k === best ? C.green : +k === second ? C.orange : C.grey, note: U.f(tot[k], 3) }; }), { lw: 110, max: 1, rowH: 22 });
      note.innerHTML = 'Greedy (orange) takes branch ' + first + ', then answer <b>' + second + '</b>, whose total probability is ' + U.f(tot[second], 3) + '. The most probable answer is <b>' + best + '</b> (' + U.f(tot[best], 3) + ')' + (+best === second ? ': here greedy happens to find it.' : ': greedy misses it, because branch ' + first + ' splits its probability over several answers.');
    }
    draw();
  };

  // ---------- temperature / top-k / nucleus on a real distribution ----------
  W.samplerKnobs = function (host) {
    if (!GC.has()) return GC.bad(host, 'The stored toy models did not load.');
    Book.head(host, 'Temperature, top-k and nucleus on the toy’s real probabilities', 'The toy has just written “A 3” and must choose which step to do first; any of the question’s steps is correct. Grey: the model’s own probabilities (T = 1). Coloured: what the sampler actually draws from. Toy model, live.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    let T = 0.7, k = 0, p = 1;
    Book.slider(ctr, 'temperature T', 0, 2, 0.05, T, function (v) { T = v; draw(); }, function (v) { return v ? U.f(v, 2) : '0 (greedy)'; });
    Book.slider(ctr, 'top-k', 0, 20, 1, k, function (v) { k = v; draw(); }, function (v) { return v ? v : 'off'; });
    Book.slider(ctr, 'nucleus p', 0.5, 1, 0.01, p, function (v) { p = v; draw(); }, function (v) { return v >= 1 ? 'off' : U.f(v, 2); });
    const q = { start: 3, ops: ['+4', '-2', '+6'] }, words = CW.prompt(ex(), 'cot', q).concat(['3']);
    const lp = new GC.Dec(GC.model(), CW.ids(words)).lp, base = Array.from(lp).map(Math.exp);
    function draw() {
      const d = GC.dist(lp, { T: T, k: k || null, p: p < 1 ? p : null }), idx = base.map(function (_, i) { return i; }).sort(function (a, b) { return base[b] - base[a]; }).slice(0, 10);
      box.innerHTML = ''; const s = U.svg(box, 600, 250, 420), bw = 52;
      idx.forEach(function (i, j) {
        const x = 20 + j * 57, h0 = 180 * base[i], h1 = 180 * d[i], good = q.ops.indexOf(CW.VOCAB[i]) >= 0;
        Book.svg('rect', { x: x, y: 200 - h0, width: bw / 2 - 2, height: Math.max(0.5, h0), fill: 'var(--line)' }, s);
        Book.svg('rect', { x: x + bw / 2, y: 200 - h1, width: bw / 2 - 2, height: Math.max(0.5, h1), fill: good ? C.green : C.orange }, s);
        U.text(s, x + bw / 2, 216, '“' + CW.VOCAB[i] + '”', { s: 11.5, m: true }); U.text(s, x + bw / 2, 232, U.pct(d[i], 0), { s: 10.5 });
      });
      let H = 0, kept = 0, good = 0; d.forEach(function (x, i) { if (x > 0) { H -= x * Math.log2(x); kept++; if (q.ops.indexOf(CW.VOCAB[i]) >= 0) good += x; } });
      note.innerHTML = 'Tokens that can be drawn: <b>' + kept + '</b> of ' + CW.V + '. Spread (entropy) ' + U.f(H, 2) + ' bits. Probability of drawing a correct first step (green: +4, −2 or +6): <b>' + U.pct(good, 1) + '</b>. ' + (T === 0 ? 'T = 0 is greedy decoding: one token gets everything, so every sample is the same.' : T > 1.3 ? 'High temperature also gives wrong tokens real chances.' : '') + ' Toy numbers.';
    }
    draw();
  };

  // ---------- probability of a whole solution ----------
  W.seqProb = function (host) {
    if (!GC.has()) return GC.bad(host, 'The stored toy models did not load.');
    Book.head(host, 'Scoring a whole solution', 'Sample a toy solution, then read each token’s probability under the model, the summed log-probability, and the two scores the paper weights votes with. Toy model, live.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), tab = el('div', null, host), note = U.out(host);
    let q = CW.read('12 -5 +8'), seed = 3;
    qPicker(ctr, '12 -5 +8', function (v) { if (!v) return GC.bad(note, 'Write a start hour 0–19 and steps like +3 or -7.'); q = v; go(); }, 3);
    Book.button(ctr, 'new sample', function () { seed++; go(); });
    function go() {
      const d = new GC.Dec(GC.model(), CW.ids(CW.prompt(ex(), 'cot', q))), s = GC.sample(d, { T: 0.7, rng: GP.rng(seed * 31), maxnew: GC.maxnew(q.ops.length) });
      const d2 = d.fork(), lps = []; s.words.forEach(function (w, i) { lps.push(d2.lp[CW.ID[w]]); if (i < s.words.length - 1) d2.step(CW.ID[w]); });
      out.innerHTML = ''; GC.chips(out, s.words);
      tab.innerHTML = ''; U.table(tab, ['token', 'P(token | before)', 'log P'], s.words.map(function (w, i) { return [w, U.f(Math.exp(lps[i]), 3), U.f(lps[i], 3)]; }));
      const sum = lps.reduce(function (a, b) { return a + b; }, 0), K = lps.length;
      note.innerHTML = 'K = ' + K + ' tokens. Sum of log P = ' + U.f(sum, 3) + '. Unnormalised probability e<sup>sum</sup> = <b>' + Math.exp(sum).toExponential(3) + '</b>. Length-normalised (Equation 1) e<sup>sum/K</sup> = <b>' + U.f(Math.exp(sum / K), 4) + '</b>, the geometric mean of the column of probabilities. Answer: ' + ansTxt(s.answer) + ' (right: ' + CW.answer(q) + '). Toy numbers.';
    }
    go();
  };

  // ---------- why voting works ----------
  W.voteMath = function (host) {
    Book.head(host, 'When does a vote beat a single attempt?', 'Each attempt is right with probability p. Its wrong answers: one “favourite” wrong answer with probability q, the rest spread evenly over W other wrong numbers. Curve: chance that a plurality vote of m attempts is right, from 3,000 simulated votes per point (fixed seed).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    let p = 0.4, q = 0.15, Wn = 6;
    Book.slider(ctr, 'p (right)', 0.05, 0.95, 0.05, p, function (v) { p = v; draw(); }, function (v) { return U.f(v, 2); });
    Book.slider(ctr, 'q (favourite wrong)', 0, 0.9, 0.05, q, function (v) { q = v; draw(); }, function (v) { return U.f(v, 2); });
    Book.slider(ctr, 'W (other wrong answers)', 1, 15, 1, Wn, function (v) { Wn = v; draw(); });
    function sim(pp, qq, w, m, r) {
      let ok = 0; const n = 3000, cnt = new Int32Array(w + 2);
      for (let t = 0; t < n; t++) {
        cnt.fill(0);
        for (let i = 0; i < m; i++) { const u = r(); cnt[u < pp ? 0 : u < pp + qq ? 1 : 2 + Math.min(w - 1, Math.floor((u - pp - qq) / ((1 - pp - qq) / w)))]++; }
        let top = 0, ties = 1; for (let j = 1; j < cnt.length; j++) { if (cnt[j] > cnt[top]) { top = j; ties = 1; } else if (cnt[j] === cnt[top]) ties++; }
        if (cnt[0] === cnt[top]) ok += 1 / ties;
      }
      return ok / n;
    }
    function draw() {
      const qq = Math.min(q, 1 - p), r = GP.rng(42), ms = [1, 2, 3, 5, 7, 10, 15, 20, 30, 40], pts = ms.map(function (m) { return [m, sim(p, qq, Wn, m, r)]; });
      U.lines(box, [{ name: 'vote of m attempts', color: C.green, points: pts }, { name: 'one attempt (p)', color: C.grey, dash: true, points: [[1, p], [40, p]] }], { xmin: 1, xmax: 40, ymin: 0, ymax: 1, xlabel: 'm, attempts per question', ylabel: 'P(vote is right)', yfmt: function (v) { return U.pct(v); } });
      const other = (1 - p - qq) / Wn, rival = Math.max(qq, other);
      note.innerHTML = (q > 1 - p ? 'q is capped at 1 − p = ' + U.f(1 - p, 2) + '. ' : '') + 'Right answer ' + U.f(p, 2) + ', strongest wrong answer ' + U.f(rival, 3) + '. ' + (p > rival + 1e-9 ? 'The right answer is the single most likely one, so the vote climbs towards 100%: <b>' + U.pct(pts[pts.length - 1][1]) + '</b> at m = 40.' : p < rival - 1e-9 ? 'A wrong answer is more likely than the right one, so the vote falls towards 0%: <b>' + U.pct(pts[pts.length - 1][1]) + '</b> at m = 40. More samples make it surely wrong.' : 'Right and wrong are equally likely: the vote stays a coin toss.') + ' Simulated numbers.';
    }
    draw();
  };

  // ---------- the recipe, live ----------
  W.recipe = function (host) {
    if (!GC.has()) return GC.bad(host, 'The stored toy models did not load.');
    Book.head(host, 'Self-consistency, one sample at a time', 'Step 1: the prompt (four worked exemplars + your question). Step 2: each click samples solutions (T = 0.7). Step 3: each final answer is parsed and counted. Toy model, live.');
    const ctr = el('div', { class: 'controls' }, host), pr = el('details', null, host), last = el('div', null, host), bars = el('div', null, host), note = U.out(host);
    el('summary', { text: 'show the prompt' }, pr); const prBox = el('div', null, pr);
    let q = CW.read('5 +9 -3 +7 -6'), d, all = [], r = GP.rng(5), T = 0.7;
    qPicker(ctr, '5 +9 -3 +7 -6', function (v) { if (!v) return GC.bad(note, 'Write a start hour 0–19 and steps like +3 or -7.'); q = v; reset(); }, 5);
    Book.button(ctr, 'sample 1', function () { add(1); }); Book.button(ctr, 'sample 10', function () { add(10); }); Book.button(ctr, 'reset', function () { reset(); });
    Book.slider(ctr, 'T', 0.1, 1.5, 0.1, T, function (v) { T = v; reset(); }, function (v) { return U.f(v, 1); });
    function reset() { const w = CW.prompt(ex(), 'cot', q); d = new GC.Dec(GC.model(), CW.ids(w)); prBox.innerHTML = ''; GC.chips(prBox, w); all = []; last.innerHTML = ''; draw(); }
    function add(n) { let s; for (let i = 0; i < n; i++) { s = GC.sample(d, { T: T, rng: r, maxnew: GC.maxnew(q.ops.length) }); all.push(s.answer); } last.innerHTML = '<div class="note">latest sample:</div>'; GC.chips(last, s.words); draw(); }
    function draw() {
      const v = GC.vote(all), gold = CW.answer(q); tally(bars, v.counts, gold, { of: true });
      const cg = all.filter(function (a) { return a === gold; }).length;
      note.innerHTML = all.length ? all.length + ' samples; ' + cg + ' reached the right answer ' + gold + '. Majority vote: <b>' + ansTxt(v.top) + '</b> (' + (v.top === gold ? 'right' : 'wrong') + '). Toy numbers.' : 'Press “sample 1” or “sample 10”.';
    }
    reset();
  };

  // ---------- vote shares estimate P(answer) ----------
  function exPick(ctr, on) {
    const E = GR.examples || [];
    return Book.select(ctr, 'toy question:', E.map(function (e, i) { return { value: i, label: e.label }; }), 0, function (v) { on(E[+v]); });
  }
  W.margEst = function (host) {
    const E = GR.examples || []; if (!E.length) return GC.bad(host, 'The offline toy results did not load.');
    Book.head(host, 'Vote shares settle as m grows', 'The 40 solutions sampled offline (T = 0.7) for one toy question. With m of them, each answer’s share of the votes estimates its probability under the model. Toy numbers.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    let e = E[0], m = 5;
    exPick(ctr, function (v) { e = v; draw(); });
    Book.slider(ctr, 'm', 1, 40, 1, m, function (v) { m = v; draw(); });
    function draw() {
      const c = {}; e.s.slice(0, m).forEach(function (x) { const a = x[0] == null ? '—' : x[0]; c[a] = (c[a] || 0) + 1; });
      const keys = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; });
      U.hbars(box, keys.slice(0, 8).map(function (k) { return { label: 'answer ' + k + (+k === e.gold ? ' ✓' : ''), value: c[k] / m, color: +k === e.gold ? C.green : C.grey, note: c[k] + '/' + m + ' = ' + U.pct(c[k] / m) }; }), { lw: 100, max: 1.1, rowH: 22 });
      const all = e.s.filter(function (x) { return x[0] === e.gold; }).length;
      note.innerHTML = 'Question “' + e.label + '”, right answer ' + e.gold + ', greedy answer ' + ansTxt(e.greedy) + '. Over all 40 samples the right answer has ' + all + '/40 = ' + U.pct(all / 40) + '. With m = ' + m + ' the vote picks <b>' + keys[0] + '</b>.';
    }
    draw();
  };

  // ---------- the five aggregation rules on real toy samples ----------
  W.aggCalc = function (host) {
    const E = GR.examples || []; if (!E.length) return GC.bad(host, 'The offline toy results did not load.');
    Book.head(host, 'Five ways to aggregate the same samples', 'Each of the m samples has an answer, a summed log-probability and a length (all recorded when the toy wrote it). The table computes every answer’s score under each rule of Table 1; the winner of each column is bold. Toy numbers.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    let e = E[0], m = 40;
    exPick(ctr, function (v) { e = v; draw(); });
    Book.slider(ctr, 'm', 1, 40, 1, m, function (v) { m = v; draw(); });
    function draw() {
      const S = {}; e.s.slice(0, m).forEach(function (x) {
        if (x[0] == null) return; const a = x[0], s = S[a] = S[a] || { n: 0, wu: 0, wn: 0 };
        s.n++; s.wu += Math.exp(x[1]); s.wn += Math.exp(x[1] / x[2]);
      });
      const keys = Object.keys(S); if (!keys.length) { box.innerHTML = ''; note.textContent = 'None of these samples has a parsable answer.'; return; }
      const cols = [['vote', function (s) { return s.n; }], ['sum, unnorm.', function (s) { return s.wu; }], ['sum, norm.', function (s) { return s.wn; }], ['avg, unnorm.', function (s) { return s.wu / s.n; }], ['avg, norm.', function (s) { return s.wn / s.n; }]];
      const win = cols.map(function (c) { return keys.slice().sort(function (a, b) { return c[1](S[b]) - c[1](S[a]); })[0]; });
      box.innerHTML = ''; U.table(box, ['answer'].concat(cols.map(function (c) { return c[0]; })), keys.sort(function (a, b) { return S[b].n - S[a].n; }).map(function (a) {
        return [a + (+a === e.gold ? ' ✓' : '')].concat(cols.map(function (c, j) { const v = c[1](S[a]), t = j === 0 ? String(v) : v < 1e-3 ? v.toExponential(2) : U.f(v, 3); return win[j] === a ? '<b>' + t + '</b>' : t; }));
      }));
      note.innerHTML = 'Winners: ' + cols.map(function (c, j) { return c[0] + ' → <b>' + win[j] + '</b>' + (+win[j] === e.gold ? ' ✓' : ''); }).join('; ') + '. Right answer ' + e.gold + '. The “avg” rules ignore how many samples agree; the unnormalised weights favour short solutions.';
    }
    draw();
  };
  W.paperT1 = function (host) {
    Book.head(host, 'Table 1: aggregation rules on PaLM-540B', 'Accuracy (%) with 40 sampled paths, for each rule. Pick a benchmark. Numbers from the paper.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host); let c = 0;
    Book.select(ctr, 'benchmark:', PD.t1.cols.map(function (x, i) { return { value: i, label: x }; }), 0, function (v) { c = +v; draw(); });
    function draw() {
      const rs = PD.t1.rows;
      U.hbars(box, rs.map(function (r, i) { return { label: r.name, value: r.v[c], color: i === 0 ? C.grey : i === rs.length - 1 ? C.green : r.name.indexOf('avg') >= 0 ? C.red : C.blue, note: U.f(r.v[c], 1) + (r.sd ? ' ± ' + U.f(r.sd[c], 1) : '') }; }), { lw: 220, min: 0, max: 105, ref: rs[0].v[c] });
      note.innerHTML = PD.t1.cols[c] + ': majority vote ' + U.f(rs[5].v[c], 1) + ' vs normalised weighted sum ' + U.f(rs[4].v[c], 1) + ' (difference ' + U.f(rs[5].v[c] - rs[4].v[c], 1) + '); greedy ' + U.f(rs[0].v[c], 1) + ' (dashed line). The weighted rows have ± 0.0 in the paper.';
    }
    draw();
  };

  // ---------- the answer parser ----------
  W.parser = function (host) {
    Book.head(host, 'The paper’s answer parser', 'Arithmetic answers: the first number after “The answer is ” (footnote 1). Type any model output. Computed here.');
    const ta = el('textarea', { rows: 3, style: 'width:100%;box-sizing:border-box;font-family:var(--font-mono)', 'aria-label': 'model output' }, host), note = U.out(host);
    ta.value = 'She has 16 - 3 - 4 = 9 eggs left. So she makes $2 * 9 = $18 per day. The answer is $18.';
    function go() {
      const t = ta.value, i = t.indexOf('The answer is ');
      if (i < 0) { note.innerHTML = 'No “The answer is ” in the text: <b>no answer</b>; this sample casts no vote.'; return; }
      const m = t.slice(i + 14).match(/-?\d[\d,]*(\.\d+)?/);
      note.innerHTML = m ? 'Parsed answer: <b>' + U.esc(m[0].replace(/,/g, '')) + '</b> (from “…' + U.esc(t.slice(i, i + 14 + m.index + m[0].length)) + '”).' : '“The answer is ” is followed by no number: <b>no answer</b>.';
    }
    ta.addEventListener('input', go); go();
  };

  // ---------- compute cost ----------
  W.costCalc = function (host) {
    Book.head(host, 'What do m samples cost?', 'Rough count: about 2 multiply-adds per weight per generated token. The shared prompt is read once if its key/value cache is reused. Computed here; not a figure from the paper.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    let mi = 4, K = 100, m = 40, Pp = 800;
    Book.select(ctr, 'model:', PD.models.map(function (x, i) { return { value: i, label: x.name }; }), mi, function (v) { mi = +v; draw(); });
    Book.slider(ctr, 'tokens per solution K', 20, 300, 10, K, function (v) { K = v; draw(); });
    Book.slider(ctr, 'prompt tokens', 100, 2000, 100, Pp, function (v) { Pp = v; draw(); });
    Book.slider(ctr, 'samples m', 1, 40, 1, m, function (v) { m = v; draw(); });
    function draw() {
      const N = PD.models[mi].params, one = 2 * N * (Pp + K), shared = 2 * N * (Pp + m * K), naive = m * one;
      U.hbars(box, [{ label: 'greedy (1 solution)', value: one, color: C.grey, note: one.toExponential(2) }, { label: m + ' samples, shared prompt', value: shared, color: C.green, note: shared.toExponential(2) + ' (' + U.f(shared / one, 1) + '×)' }, { label: m + ' samples, prompt re-read', value: naive, color: C.red, note: naive.toExponential(2) + ' (' + U.f(naive / one, 1) + '×)' }], { lw: 190, rowH: 26 });
      note.innerHTML = PD.models[mi].name + ' (N = ' + U.int(N / 1e9) + ' billion weights): one solution ≈ 2N(prompt + K) = ' + one.toExponential(2) + ' multiply-adds. Self-consistency with m = ' + m + ' costs ' + U.f(shared / one, 1) + '× greedy decoding with a shared prompt.';
    }
    draw();
  };
})();
