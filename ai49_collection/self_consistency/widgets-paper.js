/* Widgets drawn from the paper's own numbers (window.PD, paper-data.js): the setup and Tables 2, 3, 5, 6, 7, 8, 10 and 11.
   Every number shown comes from the paper; differences and averages are computed here and say so. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, PD = window.PD;
  const sgn = function (x) { return (x > 0.05 ? '+' : x < -0.05 ? '−' : '±') + U.f(Math.abs(x), 1); };
  const gcol = function (g) { return g > 0.05 ? C.green : g < -0.05 ? C.red : 'var(--muted)'; };

  W.setupTable = function (host) {
    Book.head(host, 'The four models and how they were sampled', 'From §3.1. Pick a model to see its sampling settings and the size of the self-consistency run.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host); let i = 4;
    Book.select(ctr, 'model:', PD.models.map(function (m, j) { return { value: j, label: m.name }; }), i, function (v) { i = +v; draw(); });
    function draw() {
      box.innerHTML = ''; U.table(box, ['model', 'parameters', 'sampling (§3.1)'], PD.models.map(function (m, j) { return { cls: j === i ? 'hi' : '', cells: [m.name, U.int(m.params / 1e9) + ' billion', m.samp] }; }));
      const m = PD.models[i], tok = PD.setup.paths * PD.setup.runs;
      note.innerHTML = m.name + ': ' + m.samp + '. Each question gets ' + PD.setup.paths + ' sampled solutions per run and ' + PD.setup.runs + ' runs, so ' + tok + ' solutions per question in total (computed). Greedy decoding needs 1.';
    }
    draw();
  };

  // Tables 2 and 3: CoT vs self-consistency for each model on one benchmark, or every benchmark for one model
  function bigTable(T, title, desc) {
    return function (host) {
      Book.head(host, title, desc);
      const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host), note = U.out(host);
      let mode = 'model', mi = 4, ci = T.cols.length - 1;
      Book.select(ctr, 'view:', [{ value: 'model', label: 'one model, every benchmark' }, { value: 'bench', label: 'one benchmark, every model' }], mode, function (v) { mode = v; draw(); });
      Book.select(ctr, 'model:', PD.models.map(function (m, j) { return { value: j, label: m.name }; }), mi, function (v) { mi = +v; draw(); });
      Book.select(ctr, 'benchmark:', T.cols.map(function (c, j) { return { value: j, label: c }; }), ci, function (v) { ci = +v; draw(); });
      function draw() {
        const rows = mode === 'model' ? T.cols.map(function (c, j) { const r = T[PD.models[mi].key]; return { label: c, a: r.cot[j], b: r.sc[j] }; })
          : PD.models.map(function (m) { const r = T[m.key]; return { label: m.name.replace('GPT-3 ', ''), a: r.cot[ci], b: r.sc[ci] }; });
        box.innerHTML = ''; const s = U.svg(box, 640, rows.length * 34 + 30, 420), X = function (v) { return 190 + 3.9 * v; };
        [0, 25, 50, 75, 100].forEach(function (t) { Book.svg('line', { x1: X(t), x2: X(t), y1: 4, y2: rows.length * 34 + 6, stroke: 'var(--line)' }, s); U.text(s, X(t), rows.length * 34 + 22, t + '%', { s: 11 }); });
        rows.forEach(function (r, j) {
          const y = 8 + j * 34; U.text(s, 182, y + 18, r.label, { a: 'end', s: 12 });
          Book.svg('rect', { x: X(0), y: y + 2, width: X(r.a) - X(0), height: 12, rx: 2, fill: C.grey }, s);
          Book.svg('rect', { x: X(0), y: y + 15, width: X(r.b) - X(0), height: 12, rx: 2, fill: C.green }, s);
          U.text(s, X(r.b) + 6, y + 25, U.f(r.b, 1) + ' (' + sgn(r.b - r.a) + ')', { a: 'start', s: 11, b: true });
        });
        U.legend(box, [{ name: 'chain of thought, greedy', color: C.grey }, { name: 'self-consistency, 40 paths', color: C.green }]);
        tab.innerHTML = ''; if (mode === 'bench') U.table(tab, ['', T.cols[ci]], [['previous state of the art', T.sota[ci]]]);
        const g = rows.map(function (r) { return r.b - r.a; }), best = g.indexOf(Math.max.apply(null, g));
        note.innerHTML = 'Largest gain here: <b>' + rows[best].label + ' ' + sgn(g[best]) + '</b> points; mean gain ' + U.f(g.reduce(function (a, b) { return a + b; }, 0) / g.length, 1) + ' (gains and mean computed from the paper’s table). ' + (Math.min.apply(null, g) < 0.05 ? 'Some rows do not move: a vote cannot help where the model never reaches the right answer.' : 'Every row improves.');
      }
      draw();
    };
  }
  W.paperT2 = bigTable(PD.t2, 'Table 2: arithmetic reasoning', 'Accuracy (%) with chain-of-thought prompting and greedy decoding (grey) and with self-consistency over 40 sampled paths (green). Numbers from the paper.');
  W.paperT3 = bigTable(PD.t3, 'Table 3: commonsense and symbolic reasoning', 'Same layout as Table 2. Letter (4) and Coinflip (4): prompts with 2 letters or flips, tests with 4. Numbers from the paper.');

  W.paperPaths = function (host) {
    Book.head(host, 'Table 6: accuracy vs number of sampled paths (UL2-20B)', 'Self-consistency with sampling at 1, 5, 10, 20 and 40 paths, mean ± standard deviation over 10 runs; dashed: greedy decoding (beam size 1). Numbers from the paper.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host); let t = 'AQuA';
    Book.select(ctr, 'benchmark:', [{ value: 'AQuA', label: 'AQuA' }, { value: 'MultiArith', label: 'MultiArith' }], t, function (v) { t = v; draw(); });
    function draw() {
      const d = PD.t6[t], xs = PD.t6.sizes, mean = d.scSample.map(function (v, i) { return [xs[i], v[0]]; });
      const hi = d.scSample.map(function (v, i) { return [xs[i], v[0] + v[1]]; }), lo = d.scSample.map(function (v, i) { return [xs[i], v[0] - v[1]]; });
      const ymax = Math.ceil(Math.max.apply(null, hi.map(function (p) { return p[1]; })) / 5) * 5 + 5;
      U.lines(box, [{ name: 'self-consistency (mean)', color: C.green, points: mean }, { name: '± 1 standard deviation', color: U.rgba(C.green, 0.45), dash: true, points: hi }, { name: '', color: U.rgba(C.green, 0.45), dash: true, points: lo }, { name: 'greedy decoding', color: C.grey, dash: true, points: [[1, d.beam[0]], [40, d.beam[0]]] }], { xmin: 0, xmax: 40, ymin: 0, ymax: ymax, xlabel: 'sampled paths', ylabel: 'accuracy (%)' });
      note.innerHTML = t + ': 1 path ' + U.f(d.scSample[0][0], 1) + ' ± ' + U.f(d.scSample[0][1], 1) + ', 40 paths ' + U.f(d.scSample[4][0], 1) + ' ± ' + U.f(d.scSample[4][1], 1) + '; greedy ' + U.f(d.beam[0], 1) + '. Going from 1 to 10 paths adds ' + U.f(d.scSample[2][0] - d.scSample[0][0], 1) + ' points, from 10 to 40 another ' + U.f(d.scSample[4][0] - d.scSample[2][0], 1) + ' (computed).';
    }
    draw();
  };

  W.paperT5 = function (host) {
    Book.head(host, 'Table 5: when chain of thought hurts (PaLM-540B)', 'Standard prompting (no rationale), chain-of-thought prompting, and self-consistency. Numbers from the paper.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host); let c = 3;
    Book.select(ctr, 'task:', PD.t5.cols.map(function (x, i) { return { value: i, label: x }; }), c, function (v) { c = +v; draw(); });
    function draw() {
      const r = PD.t5.rows, col = [C.blue, C.grey, C.green];
      U.hbars(box, r.map(function (x, i) { return { label: x.name, value: x.v[c], color: col[i], note: U.f(x.v[c], 1) }; }), { lw: 220, min: 0, max: 100, ref: r[0].v[c] });
      const d1 = r[1].v[c] - r[0].v[c], d2 = r[2].v[c] - r[1].v[c];
      note.innerHTML = PD.t5.cols[c] + ': chain of thought ' + (d1 < 0 ? '<b>hurts</b> (' : 'helps (') + sgn(d1) + ' vs standard); self-consistency ' + sgn(d2) + ' over chain of thought and ' + sgn(r[2].v[c] - r[0].v[c]) + ' over standard (computed).';
    }
    draw();
  };

  W.paperT6 = function (host) {
    Book.head(host, 'Table 6: beam search vs self-consistency (UL2-20B)', 'Three decoders at the same budget: the top beam of beam search, a vote over the b beams, and a vote over b samples. Numbers from the paper (± over 10 runs).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host), note = U.out(host); let t = 'AQuA';
    Book.select(ctr, 'benchmark:', [{ value: 'AQuA', label: 'AQuA' }, { value: 'MultiArith', label: 'MultiArith' }], t, function (v) { t = v; draw(); });
    function draw() {
      const d = PD.t6[t], xs = PD.t6.sizes, f = function (a) { return a.map(function (v, i) { return [xs[i], Array.isArray(v) ? v[0] : v]; }); };
      U.lines(box, [{ name: 'beam search (top beam)', color: C.red, points: f(d.beam) }, { name: 'self-consistency using beam search', color: C.orange, points: f(d.scBeam) }, { name: 'self-consistency using sampling', color: C.green, points: f(d.scSample) }], { xmin: 0, xmax: 40, ymin: 0, ymax: t === 'AQuA' ? 30 : 16, xlabel: 'beam size / paths', ylabel: 'accuracy (%)' });
      tab.innerHTML = ''; const pm = function (v) { return Array.isArray(v) ? U.f(v[0], 1) + (v[1] != null ? ' ± ' + U.f(v[1], 1) : '') : U.f(v, 1); };
      U.table(tab, ['size'].concat(xs), [['top beam'].concat(d.beam.map(pm)), ['SC, beams'].concat(d.scBeam.map(pm)), ['SC, samples'].concat(d.scSample.map(pm))]);
      note.innerHTML = 'At 40: top beam ' + U.f(d.beam[4], 1) + ', vote over beams ' + U.f(d.scBeam[4][0], 1) + ', vote over samples <b>' + U.f(d.scSample[4][0], 1) + '</b>. The beams are near-copies of each other, so a vote over them has little to work with.';
    }
    draw();
  };

  W.paperEns = function (host) {
    Book.head(host, 'Ensembles vs self-consistency', 'Pick a table. Table 7: LaMDA-137B, prompt ensembles vs 40 samples. Table 10: PaLM-540B GSM8K, ensembles of different models. Table 11: PaLM-540B GSM8K, combinations. Numbers from the paper.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host); let t = 't7', c = 1;
    Book.select(ctr, 'table:', [{ value: 't7', label: 'Table 7 (LaMDA prompt ensembles)' }, { value: 't10', label: 'Table 10 (model ensembles)' }, { value: 't11', label: 'Table 11 (combinations)' }], t, function (v) { t = v; draw(); });
    const cs = Book.select(ctr, 'Table 7 benchmark:', PD.t7.cols.map(function (x, i) { return { value: i, label: x }; }), c, function (v) { c = +v; draw(); });
    function draw() {
      cs.parentNode.style.display = t === 't7' ? '' : 'none';
      let rows;
      if (t === 't7') rows = PD.t7.rows.map(function (r, i) { return { label: r.name, value: r.v[c], color: i === 0 ? C.grey : i === 3 ? C.green : C.blue, note: U.f(r.v[c], 1) + (r.sd ? ' ± ' + U.f(r.sd[c], 1) : '') }; });
      else rows = PD[t].map(function (r) { const sc = /elf-consistency/.test(r.name); return { label: r.name, value: r.v, color: sc ? C.green : /greedy|^Different|^Prompt/.test(r.name) ? C.grey : C.blue, note: U.f(r.v, 1) + (r.sd ? ' ± ' + U.f(r.sd, 1) : '') }; });
      U.hbars(box, rows, { lw: 300, min: 0, max: Math.max.apply(null, rows.map(function (r) { return r.value; })) * 1.15, rowH: 26, width: 700 });
      note.innerHTML = t === 't7' ? PD.t7.cols[c] + ': the best ensemble gains ' + sgn(Math.max(PD.t7.rows[1].v[c], PD.t7.rows[2].v[c]) - PD.t7.rows[0].v[c]) + ', self-consistency ' + sgn(PD.t7.rows[3].v[c] - PD.t7.rows[0].v[c]) + ' over greedy chain of thought (computed).'
        : t === 't10' ? 'Every mix that includes a weaker model scores below PaLM-540B’s own greedy 56.5: with 2 or 3 voters the weaker models decide many votes.'
          : 'Adding prompt variety on top of self-consistency changes little (75.4 and 73.8 vs 74.4): the sampled reasoning already supplies the variety.';
    }
    draw();
  };

  W.paperT8 = function (host) {
    Book.head(host, 'Table 8: imperfect prompts, equations, zero-shot', 'GSM8K accuracy (%). Each “+ self-consistency” row votes over 40 paths under the prompt above it. Numbers from the paper.');
    const box = el('div', null, host), note = U.out(host);
    U.hbars(box, PD.t8.map(function (r) { const sc = r.name.indexOf('+') === 0; return { label: r.model.replace('-137B', '').replace('-540B', '') + ': ' + r.name, value: r.v, color: sc ? C.green : C.grey, note: U.f(r.v, 1) }; }), { lw: 330, min: 0, max: 80, rowH: 26, width: 720 });
    note.innerHTML = 'Gains from self-consistency (computed): imperfect prompt ' + sgn(23.4 - 14.9) + ', equations ' + sgn(6.5 - 5.0) + ', zero-shot CoT ' + sgn(69.2 - 43.0) + '. Imperfect prompt + self-consistency (23.4) beats the correct prompt with greedy decoding (17.1).';
  };
})();
