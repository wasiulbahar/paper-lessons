/* Part IV widgets: the paper's tables, from paper-data.js (window.PD), with what can be computed from them:
   gains, averages, the consistency of Table 9's columns, the threshold of Table 10, DATESET questions, Figure 4 redrawn
   with only the points the paper's tables give. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU;
  const COL = ['#a0aec0', '#718096', '#dd7a1f', 'var(--accent)', '#2b6cb0', '#6b46c1'];

  /* Table 2 and App. A */
  W.dataTable2 = function (host) {
    Book.head(host, 'How many examples got a call (Table 2)', 'Examples with API calls in C* for each tool, at the three filtering thresholds of Table 2. Pick τf; the bars show the counts and the share each tool keeps compared with τf = 0.5.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let k = 1;
    Book.select(ctr, 'τf', PD.t2.taus.map(function (t, i) { return { value: i, label: String(t) }; }), k, function (v) { k = +v; draw(); });
    function draw() {
      U.hbars(out, PD.t2.rows.map(function (r) { return { label: r[0], value: r[1][k], text: U.int(r[1][k]) + (k ? '  (' + U.pct(r[1][k] / r[1][0]) + ' of τf = 0.5)' : '') }; }), { lw: 150, max: 230000 });
      const tot = PD.t2.rows.reduce(function (a, r) { return a + r[1][k]; }, 0);
      note.innerHTML = 'Total at τf = ' + PD.t2.taus[k] + ': <b>' + U.int(tot) + '</b> examples. The paper trains on τf = 1 (0.5 for calculator and translation) and uses at most 25,000 examples per API (App. B).';
    }
    draw();
  };

  /* one results table: rows = models, columns = benchmarks; computed gains and averages */
  function resultTable(host, key, title, desc, extra) {
    Book.head(host, title, desc);
    const t = PD[key], ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), bars = el('div', null, host), note = U.note(host, '');
    let c = 0;
    Book.select(ctr, 'benchmark', t.cols.map(function (x, i) { return { value: i, label: x }; }).concat([{ value: -1, label: 'average' }]), c, function (v) { c = +v; draw(); });
    const val = function (r) { return c < 0 ? r.reduce(function (a, b) { return a + b; }, 0) / r.length : r[c]; };
    function draw() {
      out.innerHTML = '';
      U.table(out, ['model'].concat(t.cols, ['average']), PD.models.map(function (m, i) { const r = t.rows[i]; return { cls: i === 3 ? 'hi' : '', cells: [m + (i === 4 ? ' (66B)' : i === 5 ? ' (175B)' : i < 4 ? ' (6.7B)' : '')].concat(r.map(function (v) { return v.toFixed(1); }), [(r.reduce(function (a, b) { return a + b; }, 0) / r.length).toFixed(1)]) }; }));
      U.hbars(bars, PD.models.map(function (m, i) { return { label: m, value: val(t.rows[i]), text: val(t.rows[i]).toFixed(1), color: COL[i] }; }), { lw: 150, max: Math.max.apply(null, t.rows.map(val)) * 1.15 });
      const tf = val(t.rows[3]), best = Math.max(val(t.rows[0]), val(t.rows[1]), val(t.rows[2]));
      note.innerHTML = (c < 0 ? 'Average' : t.cols[c]) + ': Toolformer ' + tf.toFixed(1) + ', the best GPT-J baseline ' + best.toFixed(1) + ' (' + (tf - best >= 0 ? '+' : '') + (tf - best).toFixed(1) + ' points), GPT-3 ' + val(t.rows[5]).toFixed(1) + '. ' + (extra || '');
    }
    draw();
  }
  W.lamaTable = function (host) { resultTable(host, 't3', 'Completing facts (Table 3, LAMA)', 'Accuracy on the SQuAD, Google-RE and T-REx subsets of LAMA (the correct word among the first five words written). Pick a column; the gain is computed against the best of the three GPT-J baselines.', 'Toolformer called the QA tool on ' + PD.t3.use.qa + '% of examples (other tools ' + PD.t3.use.other + '%, none ' + PD.t3.use.none + '%).'); };
  W.mathTable = function (host) { resultTable(host, 't4', 'Arithmetic word problems (Table 4)', 'Accuracy on ASDiv, SVAMP and MAWPS (the first number written is the answer). Pick a column.', 'The calculator was called on ' + PD.t4.use + '% of examples.'); };
  W.qaTable = function (host) { resultTable(host, 't5', 'Open questions (Table 5)', 'Accuracy on WebQuestions, Natural Questions and TriviaQA (the answer among the first 20 words). The QA tool is switched off here; Toolformer may use Wikipedia search.', 'Wikipedia search was called on ' + PD.t5.use + '% of examples; GPT-3 stays ahead on all three.'); };
  W.tempTable = function (host) { resultTable(host, 't7', 'Dates and time (Table 7)', 'Accuracy on TEMPLAMA (facts that change over time) and DATESET (questions about dates relative to today).', 'The calendar was called on ' + PD.t7.useCal.templama + '% of TEMPLAMA and ' + PD.t7.useCal.dateset + '% of DATESET examples: TEMPLAMA’s gain comes mostly from the other tools.'); };

  W.mlqaTable = function (host) {
    resultTable(host, 't6', 'Questions in six languages (Table 6, MLQA)', 'A context paragraph in English and a question in Spanish, German, Hindi, Vietnamese, Chinese or Arabic. The two “All En” rows ask the same questions in English, the target the translator could reach.', 'With the question in English, GPT-J would score ' + PD.t6.allEn['GPT-J (All En)'].map(function (v) { return v.toFixed(1); }).join(', ') + '. The translator was used on ' + PD.t6.use[0] + '–' + PD.t6.use[1] + '% of examples, except Hindi (' + PD.t6.hindi + '%).');
  };

  /* Table 8 */
  W.pplTable = function (host) {
    Book.head(host, 'Does learning tools cost language skill? (Table 8)', 'Perplexity on WikiText and on 10,000 held-out CCNet texts, with no calls allowed. The difference in loss per token is ln of the ratio of perplexities.');
    const out = el('div', null, host);
    U.table(out, ['model', 'WikiText', 'CCNet', 'loss vs GPT-J, WikiText', 'loss vs GPT-J, CCNet'], PD.t8.rows.map(function (r, i) {
      return { cls: i === 2 ? 'hi' : '', cells: [r[0], r[1].toFixed(1), r[2].toFixed(1), i ? '+' + Math.log(r[1] / PD.t8.rows[0][1]).toFixed(3) + ' nats' : '—', i ? Math.log(r[2] / PD.t8.rows[0][2]).toFixed(3).replace('-', '−') + ' nats' : '—'] };
    }));
    U.note(host, 'GPT-J + CC and Toolformer (disabled) have the same perplexities: finetuning on C* instead of C costs nothing. Both lose a little on WikiText, which the paper attributes to CCNet being less like GPT-J’s original training data.');
  };

  /* Figure 4 redrawn: only the GPT-J points are in the tables */
  W.scalingFig = function (host) {
    Book.head(host, 'Model size (Figure 4, redrawn from the tables)', 'Average score for LAMA, the math and the QA benchmarks against model size. Figure 4 also plots four GPT-2 models, but their numbers are not printed in the paper; the only points the tables give are GPT-J’s (6.7B), computed here, and GPT-3 as a reference.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    const sets = { lama: ['LAMA', 't3'], math: ['Math', 't4'], qa: ['QA', 't5'] }; let s = 'lama';
    Book.select(ctr, 'benchmarks', Object.keys(sets).map(function (k) { return { value: k, label: sets[k][0] }; }), s, function (v) { s = v; draw(); });
    const avg = function (r) { return r.reduce(function (a, b) { return a + b; }, 0) / r.length; };
    function draw() {
      const t = PD[sets[s][1]], tf = avg(t.rows[3]), off = avg(t.rows[2]), g3 = avg(t.rows[5]);
      U.lines(out, [
        { name: 'Toolformer', color: 'var(--accent)', points: [[6700, tf]] },
        { name: 'Toolformer (disabled)', color: '#dd7a1f', points: [[6700, off]] },
        { name: 'GPT-3 175B (reference)', color: '#6b46c1', dash: true, marker: 'none', points: [[0, g3], [7000, g3]] }
      ], { xmin: 0, xmax: 7000, ymin: 0, ymax: Math.ceil(Math.max(tf, g3) / 10) * 10 + 5, xlabel: 'model parameters (M)', ylabel: 'average score' });
      note.innerHTML = sets[s][0] + ' at 6.7B: with tools <b>' + tf.toFixed(1) + '</b>, without <b>' + off.toFixed(1) + '</b> (gap ' + (tf - off).toFixed(1) + '); GPT-3 ' + g3.toFixed(1) + '. The paper’s finding for the GPT-2 sizes (124M, 355M, 775M, 1.6B), in words: tool use helps only from about 775M on, except Wikipedia search. Part III repeats the experiment with toy sizes.';
    }
    draw();
  };

  /* Table 9 */
  W.table9 = function (host) {
    Book.head(host, 'The k of top-k decoding (Table 9)', 'For each k: accuracy on all examples, on those where the model called a tool (AC) and those where it did not (NC), and how often it called. Check: All should equal %·AC + (1 − %)·NC.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let b = 'trex';
    Book.select(ctr, 'benchmark', [{ value: 'trex', label: 'T-REx' }, { value: 'webqs', label: 'WebQS' }], b, function (v) { b = v; draw(); });
    function draw() {
      out.innerHTML = '';
      U.table(out, ['k', 'All', 'AC', 'NC', '% calling', 'recomputed All'], PD.t9.k.map(function (k, i) {
        const r = PD.t9[b][i], p = r[3] / 100, re = r[1] == null ? r[2] : r[2] == null ? r[1] : p * r[1] + (1 - p) * r[2];
        return [k, r[0].toFixed(1), r[1] == null ? '–' : r[1].toFixed(1), r[2] == null ? '–' : r[2].toFixed(1), r[3].toFixed(1), re.toFixed(1)];
      }));
      const r0 = PD.t9[b][0], r1 = PD.t9[b][1];
      note.innerHTML = 'At k = 1 the examples without a call score ' + r1[2].toFixed(1) + ', above the ' + r0[0].toFixed(1) + ' of making no calls at all: the model calls on the examples it would get wrong. The paper calls this calibration and notes that it is lost for larger k.';
    }
    draw();
  };

  /* Table 10 */
  W.table10 = function (host) {
    Book.head(host, 'What the filter keeps (Table 10)', 'Ten CCNet texts with a call and its score L− − L+, and whether the authors judged the call useful. Move τf to see which the filter would keep.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let tf = 1;
    Book.slider(ctr, 'τf', -1.5, 6, 0.1, tf, function (v) { tf = v; draw(); }, function (v) { return v.toFixed(1); });
    function draw() {
      out.innerHTML = ''; let tp = 0, fp = 0, fn = 0, tn = 0;
      U.table(out, ['text … call … continuation', 'L− − L+', 'useful', 'kept'], PD.t10.map(function (r) {
        const k = r[4] >= tf; if (k && r[5]) tp++; else if (k) fp++; else if (r[5]) fn++; else tn++;
        return [U.esc(r[0]) + ' <span class="tE">[' + U.esc(r[1]) + ' → ' + U.esc(r[2].length > 60 ? r[2].slice(0, 60) + '…' : r[2]) + ']</span> ' + U.esc(r[3]), r[4].toFixed(2), r[5] ? '✓' : '✗', k ? '<b>kept</b>' : 'dropped'];
      }));
      out.querySelectorAll('td').forEach(function (td) { td.style.whiteSpace = 'normal'; });
      note.innerHTML = 'At τf = ' + tf.toFixed(1) + ': ' + tp + ' useful calls kept, ' + fp + ' useless kept, ' + fn + ' useful dropped, ' + tn + ' useless dropped. Example texts abridged; quoted from Table 10.';
    }
    draw();
  };

  /* DATESET (Table 11) */
  W.dateset = function (host) {
    Book.head(host, 'DATESET: questions only a calendar can answer (Table 11)', 'The paper builds 9,400 questions from seven templates and 500 random “current dates”. Pick today’s date and a past date; the page answers the first template as the calendar-equipped model would have to.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'traj' }, host), tb = el('div', null, host);
    const a = el('input', { type: 'date', value: '2023-01-30' }, ctr), b = el('input', { type: 'date', value: '2022-12-25' }, ctr);
    a.addEventListener('input', draw); b.addEventListener('input', draw);
    U.table(tb, ['template', 'questions'], PD.t11.map(function (r) { return [U.esc(r[0]), U.int(r[1])]; }).concat([['<b>total</b>', '<b>' + U.int(PD.t11.reduce(function (s, r) { return s + r[1]; }, 0)) + '</b>']]));
    function draw() {
      const A = new Date(a.value + 'T00:00:00Z'), B = new Date(b.value + 'T00:00:00Z'); if (isNaN(A) || isNaN(B)) return;
      const days = Math.round((A - B) / 864e5), wd = B.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
      out.textContent = '[Calendar() → Today is ' + A.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) + '.]\n' +
        'Q: How many days ' + (days >= 0 ? 'ago was ' : 'are there until ') + B.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) + '?  A: ' + Math.abs(days) + '\n' +
        'Q: What day of the week was it on that date?  A: ' + wd;
    }
    draw();
  };
})();
