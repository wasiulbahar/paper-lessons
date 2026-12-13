/* Part III and Part V widgets: the toy experiments (_work/texp.py, stored in toy-results.js as window.GR) and live
   runs of the stored toys. GR.exp[B]: one base model B (b16, b32, b64) and everything done with it: annotation, scores,
   C*, finetuning (tf*, cc*), evaluation and perplexity. GR.runs[name]: training logs. All numbers here are toy numbers. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, T = window.TW, TH = window.TH;
  const SIZES = ['b16', 'b32', 'b64'], TASKS = ['fact', 'math', 'day'], TNAME = { fact: 'capitals', math: 'arithmetic', day: 'weekday' };
  const has = function (host) { if (!window.GR || !GR.exp) { GC.bad(host, 'the toy results (toy-results.js) are missing'); return false; } return true; };
  const E = function (b) { return GR.exp[b || GC.BASE]; };
  const sizeSel = function (ctr, cb, v) { return Book.select(ctr, 'base model', SIZES.filter(function (b) { return GR.exp[b]; }).map(function (b) { return { value: b, label: b + ' (' + U.int(GR.runs[b].params) + ' weights)' }; }), v || GC.BASE, cb); };
  const med = function (a) { const b = a.slice().sort(function (x, y) { return x - y; }); return b.length ? b[b.length >> 1] : NaN; };

  /* ---------------- the toy world ---------------- */
  W.toyWorld = function (host) {
    Book.head(host, 'The toy’s world', 'Every text the toys read is drawn from five templates. Three have a gap a tool can fill (◆); the share of each kind and how often each country’s capital fact appears are shown below. Draw texts to see them.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'traj' }, host), bars = el('div', null, host), zipf = el('div', null, host);
    let seed = 1;
    Book.button(ctr, 'draw 8 texts', function () { seed++; draw(); });
    U.hbars(bars, T.MIX.map(function (m) { return { label: m[0], value: m[1], text: U.pct(m[1]) }; }), { max: 0.5, lw: 90, rowH: 20 });
    U.logLines(zipf, [{ name: 'expected appearances in 300,000 texts', color: 'var(--accent)', marker: 'none', points: T.ZIPF.map(function (z, i) { return [i + 1, Math.max(0.5, T.seen(i))]; }) }], { xmin: 1, xmax: T.NC, ymin: 1, ymax: 100000, xlabel: 'country rank', ylabel: 'times seen' });
    function draw() {
      const r = GC.rng(seed * 17); let s = '';
      for (let i = 0; i < 8; i++) { const d = T.doc(r), w = d.w.slice(); if (d.slots.length) w.splice(d.slots[0][0], 0, '◆'); s += '<span class="dim">' + d.type + ':</span> ' + U.esc(w.join(' ')) + (d.slots.length ? '   <span class="ok">◆ = ' + U.esc(T.callWords(d.slots[0][1], d.slots[0][2], d.slots[0][3]).join(' ')) + '</span>' : '') + '\n'; }
      out.innerHTML = s;
    }
    draw();
  };

  /* ---------------- the base model's two habits ---------------- */
  W.toyBase = function (host) {
    Book.head(host, 'What the plain toy learned to do', 'Three kinds of training text taught the plain toy what GPT-J brings from the web: ordinary text; text with a note in front (sometimes the right call, sometimes a random one); and “| ann :” lines with calls inserted by an imperfect annotator. Below, live: the toy continues “| ann :” and a text start.');
    if (!TH.need(host, [GC.BASE]) || !has(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'traj' }, host), lg = el('div', null, host);
    let b = GC.BASE, d, seed = 1;
    sizeSel(ctr, function (v) { b = v; draw(); });
    TH.docPicker(ctr, function (x) { d = x; draw(); }, { types: ['math', 'fact', 'day'] });
    Book.button(ctr, 'sample again', function () { seed++; draw(); });
    function draw() {
      if (!d || !GC.has(b)) return;
      const m = GC.model(b), rand = GC.rng(seed), dec = new GC.Dec(m); let lp; const pre = ['|', 'ann', ':'].concat(d.w.slice(0, 3)), w = [];
      pre.forEach(function (x) { lp = dec.feed(T.ID[x]); });
      for (let k = 0; k < 22; k++) { const t = GC.pick(lp, 1, rand), s = T.WORDS[t]; if (s === '|') break; w.push(s); lp = dec.feed(t); }
      out.innerHTML = '<span class="dim">' + U.esc(pre.join(' ')) + '</span> ' + TH.html(w);
      const L = GR.runs[b].log;
      U.lines(lg, [{ name: 'training loss', color: 'var(--accent)', marker: 'none', points: L.map(function (r) { return [r.step, r.loss]; }) },
        { name: 'greedy accuracy on arithmetic gaps', color: '#b7791f', marker: 'none', points: L.map(function (r) { return [r.step, r.math]; }) },
        { name: 'on capital gaps (frequent countries)', color: '#2f855a', marker: 'none', points: L.map(function (r) { return [r.step, r.fact]; }) },
        { name: 'on weekday gaps', color: '#6b46c1', marker: 'none', points: L.map(function (r) { return [r.step, r.day]; }) }], { xlabel: 'training step (32 texts each)', ymin: 0, ymax: 1.2 });
    }
    draw();
  };

  /* ---------------- Table 2 analog ---------------- */
  W.toyTable2 = function (host) {
    Book.head(host, 'The toy’s Table 2', 'The plain toy annotated {{N}} texts (τs = 0.05, k = 5, m = 5, prefix scoring). Texts left with a kept call, by tool and τf, and how many of the kept calls were the text’s right call.'.replace('{{N}}', has(host) ? U.int(E().n_docs) : ''));
    if (!has(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let b = GC.BASE; sizeSel(ctr, function (v) { b = v; draw(); });
    function draw() {
      const e = E(b), taus = GR.TAUS.map(String);
      out.innerHTML = '';
      U.table(out, ['tool', 'candidates'].concat(taus.map(function (t) { return 'texts kept, τf = ' + t; })), T.TOOLS.map(function (t) {
        return [t, U.int(e.cand[t].n)].concat(taus.map(function (q) { const c = e.table2[t][q]; return U.int(c.docs) + ' <span class="small">(' + (c.calls ? U.pct(c.right / c.calls) : '–') + ' right)</span>'; }));
      }));
      note.innerHTML = e.n_sampled + ' calls sampled, ' + U.int(e.n_unique) + ' distinct, ' + U.int(e.n_valid) + ' with a result. Texts with a gap: ' + TASKS.map(function (t) { return U.int(e.types[t]) + ' ' + TNAME[t]; }).join(', ') + ' (of ' + U.int(e.n_docs) + '). Like the paper’s Table 2, larger τf keeps fewer and better calls. Toy numbers.';
    }
    draw();
  };

  /* ---------------- scores: right against other calls, prefix against inline ---------------- */
  W.toyScores = function (host) {
    Book.head(host, 'Do right calls score higher?', 'Every candidate call of the annotation run, scored L− − L+ by the plain toy: calls that are the text’s right call against all others. Choose prefix (the paper) or inline scoring.');
    if (!has(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let b = GC.BASE, key = 'score';
    sizeSel(ctr, function (v) { b = v; draw(); });
    Book.select(ctr, 'scoring', [{ value: 'score', label: 'prefix (footnote 3)' }, { value: 'score_inline', label: 'inline' }], key, function (v) { key = v; draw(); });
    function hist(a, lo, hi, n) { const h = new Array(n).fill(0); a.forEach(function (v) { h[Math.max(0, Math.min(n - 1, Math.floor((v - lo) / (hi - lo) * n)))]++; }); return h.map(function (c) { return c / Math.max(1, a.length); }); }
    function draw() {
      const s = E(b).scores[key], lo = -2, hi = 2, n = 20, hr = hist(s.right, lo, hi, n), ho = hist(s.other, lo, hi, n);
      U.lines(out, [{ name: 'right calls (' + s.right.length + ')', color: TH.GOOD, points: hr.map(function (v, i) { return [lo + (i + .5) * (hi - lo) / n, v]; }) },
        { name: 'other calls (' + s.other.length + ')', color: TH.BAD, points: ho.map(function (v, i) { return [lo + (i + .5) * (hi - lo) / n, v]; }) }], { xmin: lo, xmax: hi, xlabel: 'L− − L+ (clipped to ±2)', ylabel: 'share of calls' });
      const share = function (a, t) { return a.filter(function (v) { return v >= t; }).length / Math.max(1, a.length); };
      note.innerHTML = 'Median: right calls <b>' + U.f(med(s.right)) + '</b>, others <b>' + U.f(med(s.other)) + '</b>. At τf = ' + GR.tauF + ' the filter keeps ' + U.pct(share(s.right, GR.tauF)) + ' of right calls and ' + U.pct(share(s.other, GR.tauF), 1) + ' of the others. Toy numbers.';
    }
    draw();
  };

  /* ---------------- Table 10 analog ---------------- */
  W.toyExamples = function (host) {
    Book.head(host, 'The toy’s Table 10', '40 scored calls from the annotation run, spread from the highest to the lowest score, with the three losses. Move τf to see what would be kept.');
    if (!has(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let b = GC.BASE, tf = GR.tauF;
    sizeSel(ctr, function (v) { b = v; draw(); });
    Book.slider(ctr, 'τf', -1, 2, 0.05, tf, function (v) { tf = v; draw(); }, function (v) { return v.toFixed(2); });
    function draw() {
      out.innerHTML = ''; let kr = 0, ko = 0;
      U.table(out, ['text with the call', 'L(ε)', 'L(e(c,ε))', 'L+', 'L− − L+', 'right?', 'kept'], E(b).examples.map(function (x) {
        const k = x.score >= tf; if (k && x.good) kr++; else if (k) ko++;
        return [U.esc(x.before.join(' ')) + ' ' + TH.html(x.call) + ' ' + U.esc(x.after.slice(0, 6).join(' ')), U.f(x.Leps), U.f(x.Lempty), U.f(x.Lp), '<b>' + U.f(x.score) + '</b>', x.good ? '✓' : '✗', k ? '<b>kept</b>' : '—'];
      })).querySelectorAll('td:first-child').forEach(function (td) { td.style.whiteSpace = 'normal'; });
      note.innerHTML = 'At τf = ' + tf.toFixed(2) + ': ' + kr + ' right and ' + ko + ' other calls kept among these 40. Toy numbers.';
    }
    draw();
  };

  /* ---------------- facts: kept calls where the toy does not know ---------------- */
  W.toyFacts = function (host) {
    Book.head(host, 'Calls where the toy does not know', 'By country rank: how often the plain toy fills in the capital on its own (a held-out test), and the filter’s score L− − L+ for the right QA call put at the gap of that country’s capital texts. The filter would reward a call exactly where the model lacks the fact. Whether the toy ever proposes that call is another matter.');
    if (!has(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let b = 'b32'; sizeSel(ctr, function (v) { b = v; draw(); }, b);   // b64 knows every capital: b32 shows the contrast
    const bin = function (a, w) { const o = []; for (let i = 0; i < a.length; i += w) { const s = a.slice(i, i + w).filter(function (v) { return v != null; }); o.push([i + w / 2, s.length ? s.reduce(function (x, y) { return x + y; }, 0) / s.length : NaN]); } return o; };
    function draw() {
      const e = E(b), fs = e.fact_forced;
      U.lines(out, [{ name: 'plain toy correct without a tool (share, per 20 countries)', color: '#718096', points: bin(e.fact_by_rank.base, 20) },
        { name: 'score of the right QA call (mean, per 20 countries)', color: 'var(--accent)', points: bin(fs, 20) }], { xmin: 0, xmax: T.NC, xlabel: 'country rank (1 = most frequent)', ymin: -0.2, ymax: 1.2 });
      const kn = e.fact_by_rank.base.slice(0, 30).reduce(function (a, v) { return a + v; }, 0), un = e.fact_by_rank.base.slice(150).reduce(function (a, v) { return a + v; }, 0);
      const pr = Object.keys(e.fact_scores).filter(function (c) { return +c >= 100; }).length;
      note.innerHTML = 'The plain toy knows ' + kn + ' of the 30 most frequent capitals and ' + un + ' of the 150 rarest. τf = ' + GR.tauF + '. In the annotation run, the toy proposed a right QA call for ' + pr + ' of the 200 rarer countries (rank above 100). Toy numbers.';
    }
    draw();
  };

  /* ---------------- finetuning ---------------- */
  W.toyFinetune = function (host) {
    Book.head(host, 'Finetuning on C* and on C', 'The plain toy is finetuned twice for the same number of steps: on C* (its texts with kept calls, the Toolformer toy) and on C (the same texts as annotated, without calls, the “+ CC” baseline). Loss during finetuning, and an example of C*.');
    if (!has(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), ex = el('div', { class: 'traj' }, host), note = U.note(host, '');
    let b = GC.BASE, seed = 0; sizeSel(ctr, function (v) { b = v; draw(); });
    Book.button(ctr, 'another C* example', function () { seed++; draw(); });
    function draw() {
      const tf = GR.runs['tf' + b.slice(1)], cc = GR.runs['cc' + b.slice(1)], e = E(b);
      U.lines(out, [{ name: 'on C* (Toolformer toy)', color: 'var(--accent)', marker: 'none', points: tf.log.map(function (r) { return [r.step, r.loss]; }) },
        { name: 'on C (+ CC baseline)', color: '#718096', marker: 'none', points: cc.log.map(function (r) { return [r.step, r.loss]; }) }], { xlabel: 'finetuning step', ylabel: 'loss' });
      const s = e.cstar_examples[seed % e.cstar_examples.length].split(' ');
      ex.innerHTML = TH.html(s);
      const nk = T.TOOLS.reduce(function (a, t) { return a + e.cstar_tools[t]; }, 0);
      note.innerHTML = 'C* has all ' + U.int(e.n_docs) + ' texts of C; ' + U.int(e.n_cstar) + ' of them carry a kept call (' + T.TOOLS.map(function (t) { return U.int(e.cstar_tools[t]) + ' ' + t; }).join(', ') + '), and ' + U.pct(e.cstar_right / Math.max(1, nk)) + ' of those calls are the text’s right call. Toy numbers.';
    }
    draw();
  };

  /* ---------------- results: Tables 3, 4, 7 analog ---------------- */
  const MODELS = [['base', 'plain toy'], ['cc', 'plain + C (“+ CC”)'], ['disabled', 'Toolformer toy, calls disabled'], ['k10', 'Toolformer toy']];
  W.toyResults = function (host) {
    Book.head(host, 'The toy’s Tables 3, 4 and 7', 'Held-out gaps: 300 capitals (one per country, all ranks equally), 300 arithmetic, 300 weekdays. Greedy decoding; the Toolformer toy with the top-k rule, k = 10, at most one call.');
    if (!has(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), bars = el('div', null, host), note = U.note(host, '');
    let b = GC.BASE, task = 'fact';
    sizeSel(ctr, function (v) { b = v; draw(); });
    Book.select(ctr, 'gap', TASKS.map(function (t) { return { value: t, label: TNAME[t] }; }), task, function (v) { task = v; draw(); });
    function draw() {
      const ev = E(b).eval; out.innerHTML = '';
      U.table(out, ['model'].concat(TASKS.map(function (t) { return TNAME[t]; })), MODELS.map(function (m, i) { return { cls: i === 3 ? 'hi' : '', cells: [m[1]].concat(TASKS.map(function (t) { return U.pct(ev[m[0]][t].all, 1); })) }; }));
      U.hbars(bars, MODELS.map(function (m, i) { return { label: m[1], value: ev[m[0]][task].all, text: U.pct(ev[m[0]][task].all, 1), color: ['#a0aec0', '#718096', '#dd7a1f', 'var(--accent)'][i] }; }), { max: 1, lw: 200 });
      const t = ev.k10[task];
      note.innerHTML = 'On ' + TNAME[task] + ' the Toolformer toy called a tool on ' + U.pct(t.called) + ' of gaps (' + T.TOOLS.map(function (q) { return q + ' ' + t.tools[q]; }).join(', ') + '). Toy numbers.';
    }
    draw();
  };

  /* ---------------- Table 9 analog ---------------- */
  W.toyK = function (host) {
    Book.head(host, 'The toy’s Table 9', 'The Toolformer toy decoded with k = 1 (plain greedy), 3 and 10, and with calls disabled (k = 0): accuracy on all gaps, on those where it called (AC) and did not call (NC), and how often it called.');
    if (!has(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let b = GC.BASE, task = 'fact';
    sizeSel(ctr, function (v) { b = v; draw(); });
    Book.select(ctr, 'gap', TASKS.map(function (t) { return { value: t, label: TNAME[t] }; }), task, function (v) { task = v; draw(); });
    function draw() {
      const ev = E(b).eval; out.innerHTML = '';
      const f = function (x) { return x == null ? '–' : U.pct(x, 1); };
      U.table(out, ['k', 'All', 'AC', 'NC', '% calling'], [['0', 'disabled'], ['1', 'k1'], ['3', 'k3'], ['10', 'k10']].map(function (r) { const e = ev[r[1]][task]; return [r[0], f(e.all), f(e.ac), f(e.nc), U.pct(e.called, 1)]; }));
      const k1 = ev.k1[task], k0 = ev.disabled[task];
      note.innerHTML = 'Calibration check (the paper’s §5): at k = 1, gaps without a call score ' + f(k1.nc) + ', against ' + f(k0.all) + ' when no calls are made at all' + (k1.nc != null && k1.nc > k0.all ? ': the toy calls where it would fail.' : '.') + ' Toy numbers.';
    }
    draw();
  };

  /* ---------------- Table 8 analog ---------------- */
  W.toyPpl = function (host) {
    Book.head(host, 'The toy’s Table 8', 'Perplexity on 1,500 held-out plain texts, no calls allowed (for the Toolformer toy, the probability of “[” is set to 0 and the rest renormalised, as the paper does).');
    if (!has(host)) return;
    const out = el('div', null, host);
    U.table(out, ['base model', 'plain toy', 'plain + C (“+ CC”)', 'Toolformer toy (disabled)'], SIZES.filter(function (b) { return GR.exp[b]; }).map(function (b) { const p = E(b).ppl; return [b, U.f(p.base, 3), U.f(p.cc, 3), U.f(p.disabled, 3)]; }));
    U.note(host, 'The paper’s decisive comparison is the last two columns. Toy numbers.');
  };

  /* ---------------- Figure 4 analog ---------------- */
  W.toyScale = function (host) {
    Book.head(host, 'The toy’s Figure 4', 'The whole method repeated with three base models of different width. Accuracy with tools (the Toolformer toy, k = 10) and without (disabled), against the number of weights.');
    if (!has(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let task = 'fact';
    Book.select(ctr, 'gap', TASKS.map(function (t) { return { value: t, label: TNAME[t] }; }), task, function (v) { task = v; draw(); });
    function draw() {
      const bs = SIZES.filter(function (b) { return GR.exp[b]; }), P = function (m) { return bs.map(function (b) { return [GR.runs[b].params / 1000, E(b).eval[m][task].all]; }); };
      U.lines(out, [{ name: 'Toolformer toy', color: 'var(--accent)', points: P('k10') }, { name: 'Toolformer toy (disabled)', color: '#dd7a1f', points: P('disabled') }, { name: 'plain toy', color: '#a0aec0', dash: true, points: P('base') }], { xlabel: 'thousands of weights', ylabel: 'accuracy', ymin: 0, ymax: 1 });
      note.innerHTML = bs.map(function (b) { const e = E(b).eval; return b + ': ' + U.pct(e.k10[task].all) + ' with tools, ' + U.pct(e.disabled[task].all) + ' without'; }).join('; ') + '. Toy numbers.';
    }
    draw();
  };

  /* ---------------- talk to the toys ---------------- */
  W.toyLive = function (host) {
    Book.head(host, 'Talk to the toys', 'Type the start of a sentence in the toy’s words, pick a model and k, and decode. Try a rare country (rank 200 or more is a good test), a sum, or “it is”. The calendar answers with your real weekday.');
    if (!TH.need(host, [GC.MAIN])) return;
    const ctr = el('div', { class: 'controls' }, host), row = el('div', { class: 'controls' }, host), out = el('div', { class: 'traj' }, host), note = U.note(host, '');
    const names = GC.NAMES.filter(function (n) { return /^(tf|cc|b)\d+$/.test(n); });
    let m = GC.MAIN, k = 10;
    Book.select(ctr, 'model', names, m, function (v) { m = v; go(); });
    Book.slider(ctr, 'k', 1, 20, 1, k, function (v) { k = v; go(); });
    const inp = el('input', { type: 'text', value: 'the capital of ' + T.COUNTRIES[240] + ' is', style: 'flex:1;min-width:220px' }, row);
    Book.button(row, 'decode', go);
    Book.button(row, 'random rare country', function () { inp.value = 'the capital of ' + T.COUNTRIES[150 + Math.floor(Math.random() * 150)] + ' is'; go(); });
    function go() {
      const p = TH.parse(inp.value); if (p.err) { out.innerHTML = '<span class="bad">' + p.err + '</span>'; return; }
      const wd = T.DAYS[(new Date().getDay() + 6) % 7], r = GC.decode(GC.model(m), ['|'].concat(p.w), { w: p.w, day: wd }, { k: k, maxnew: 6, allowApi: m[0] === 't' });
      out.innerHTML = U.esc(p.w.join(' ')) + ' <b>' + TH.html(r.words) + '</b>';
      const c = p.w.length >= 2 && T.CAP[p.w[p.w.length - 2]];
      note.innerHTML = (r.call ? 'Called <b>' + r.call.tool + '</b>' + (r.call.res ? ' → ' + U.esc(r.call.res.join(' ')) : ' (no result)') + '. ' : 'No call. ') + (c ? 'The true capital is <b>' + U.esc(c) + '</b> (country rank ' + (T.COUNTRIES.indexOf(p.w[p.w.length - 2]) + 1) + ', seen about ' + U.f(T.seen(T.COUNTRIES.indexOf(p.w[p.w.length - 2])), 1) + ' times in pretraining). ' : '') + (m[0] !== 't' ? 'This model never learned to call.' : '');
    }
    go();
  };

  /* ---------------- Part V: wording, yield, lineage, recap ---------------- */
  W.wordingDemo = function (host) {
    Book.head(host, 'Sensitive to wording', 'The same question asked in different words. For each, the rank of “[” among the Toolformer toy’s next words, and whether it calls at k = 1 and k = 10.');
    if (!TH.need(host, [GC.MAIN])) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let c = T.COUNTRIES[200];
    Book.button(ctr, 'another country', function () { c = T.COUNTRIES[100 + Math.floor(Math.random() * 200)]; draw(); });
    function draw() {
      const vs = [['ana', 'visited', c, '.', 'the', 'capital', 'of', c, 'is'], ['the', 'capital', 'of', c, 'is'], ['capital', 'of', c, 'is'], ['ana', 'visited', c, '.', c, 'capital', 'is'], ['ana', 'visited', c, '.', 'the', 'capital', 'is']];
      const mdl = GC.model(GC.MAIN), a = T.ID['['];
      out.innerHTML = '';
      U.table(out, ['wording', 'rank of “[”', 'calls at k = 1', 'at k = 10'], vs.map(function (w) {
        const d = new GC.Dec(mdl); let lp; ['|'].concat(w).forEach(function (x) { lp = d.feed(T.ID[x]); });
        const rank = Array.from(lp).filter(function (v) { return v > lp[a]; }).length + 1;
        return [U.esc(w.join(' ')), rank, rank === 1 ? 'yes' : 'no', rank <= 10 ? 'yes' : 'no'];
      }));
      note.innerHTML = 'Only the first wording is a template the toy was trained on; the others are small changes. Toy numbers.';
    }
    draw();
  };
  W.yieldDemo = function (host) {
    Book.head(host, 'How much annotation for how little data', 'From texts to kept calls, for each toy base model: texts annotated, calls sampled, calls with a result, texts with a kept call. The paper’s calculator: “more than a million documents” for “a few thousand” useful calls (§7).');
    if (!has(host)) return;
    const out = el('div', null, host);
    U.table(out, ['base model', 'texts', 'calls sampled', 'with a result', 'texts in C*', 'C* per 1,000 texts', 'Calc in C* per 1,000 arithmetic texts'], SIZES.filter(function (b) { return GR.exp[b]; }).map(function (b) {
      const e = E(b); return [b, U.int(e.n_docs), U.int(e.n_sampled), U.int(e.n_valid), U.int(e.n_cstar), U.f(1000 * e.n_cstar / e.n_docs, 0), U.f(1000 * e.cstar_tools.Calc / e.types.math, 0)];
    }));
    U.note(host, 'The toy’s texts were built so that a third have a gap a tool can fill; in web text such places are rare, which is the paper’s problem. Toy numbers.');
  };
  W.lineage = function (host) {
    Book.head(host, 'Ways to teach a model tools', 'The approaches the paper discusses (§1, §6), by what they need. Tick what you can afford; the table shows which approaches remain.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host);
    const rows = [['WebGPT, LaMDA, BlenderBot', 'many human demonstrations or ratings', true, false, true], ['PAL, ReAct (few-shot prompts)', 'a prompt written for each task', false, true, false], ['TALM', 'self-supervised, finetuned per task', false, true, true], ['Toolformer', 'a few demonstrations per tool; self-supervised', false, false, true]];
    const need = { labels: true, task: true };
    [['labels', 'many human labels'], ['task', 'a prompt or finetuning per task']].forEach(function (q) { const lab = el('label', null, ctr), cb = el('input', { type: 'checkbox', checked: true }, lab); lab.appendChild(document.createTextNode(' I can provide ' + q[1])); cb.addEventListener('change', function () { need[q[0]] = cb.checked; draw(); }); });
    function draw() { out.innerHTML = ''; U.table(out, ['approach', 'what it needs', 'model learns tool use'], rows.filter(function (r) { return (need.labels || !r[2]) && (need.task || !r[3]); }).map(function (r) { return [r[0], r[1], r[4] ? 'yes (weights change)' : 'no (prompt only)']; })); }
    draw();
  };
  W.recap = function (host) {
    Book.head(host, 'The whole method, once more', 'Pick a text: the plain toy finds a position, samples calls, runs and filters them, and builds x*; then the Toolformer toy, which learned from thousands of such x*, decodes the same text by itself.');
    if (!TH.need(host, [GC.BASE, GC.MAIN])) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'traj' }, host);
    let d, seed = 1;
    TH.docPicker(ctr, function (x) { d = x; draw(); }, { types: ['fact', 'math', 'day'] });
    Book.button(ctr, 'sample again', function () { seed++; draw(); });
    function draw() {
      const mb = GC.model(GC.BASE), P = GC.apiProbs(mb, d.w), i = P.indexOf(Math.max.apply(null, P)), r = GC.rng(seed);
      let best = null, tried = [];
      for (let t = 0; t < 5; t++) { const c = GC.parseCall(GC.sampleCall(mb, d.w, i, 1, r)); if (!c) continue; const f = GC.filter(mb, d, i, c.tool, c.args, 'prefix'); tried.push(c.tool + '(' + c.args.join(' ') + ')' + (f.res ? ' ' + U.f(f.score) : ' –')); if (f.res && f.score >= GR.tauF && (!best || f.score > best.f.score)) best = { c: c, f: f }; }
      const dec = GC.decode(GC.model(GC.MAIN), ['|'].concat(d.w.slice(0, TH.slot(d))), d, { k: 10, maxnew: 3 });
      out.innerHTML = '<b>1</b> highest p_i: before “' + U.esc(d.w[i]) + '” (' + U.pct(P[i]) + ')\n<b>2–3</b> sampled and scored: ' + U.esc(tried.join(', ') || 'none well-formed') + '\n<b>4</b> x* = ' + (best ? TH.html(d.w.slice(0, i).concat(T.callWords(best.c.tool, best.c.args, best.f.res), d.w.slice(i))) : '<span class="dim">no call passes τf = ' + GR.tauF + '; this text would not enter C*</span>') +
        '\n<b>inference</b> ' + U.esc(d.w.slice(0, TH.slot(d)).join(' ')) + ' <b>' + TH.html(dec.words) + '</b>';
    }
  };
})();
