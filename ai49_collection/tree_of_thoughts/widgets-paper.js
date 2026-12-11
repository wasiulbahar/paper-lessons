/* Part IV widgets: the paper's tables (paper-data.js, PD) beside numbers recomputed here from the authors' released
   trajectories (realruns.js, RR, MIT licence). Labels say which is which. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, T = window.T24, TH = window.TH;
  const GC_ = { io: C.grey, cot: C.blue, tot: C.teal, oracle: C.orange };
  function rr(host, k) { if (!window.RR || (k && !RR[k])) { GC.bad(host, 'the released runs (realruns.js) are missing'); return null; } return RR; }
  function mean(a) { return a.reduce(function (s, x) { return s + (+x); }, 0) / a.length; }
  function cnt(s) { return s.split('').filter(function (c) { return c === '1'; }).length; }
  const esc = U.esc;

  /* ---------------- Table 2 ---------------- */
  W.t2Bars = function (host) {
    Book.head(host, 'Table 2: Game of 24', 'Success over the 100 test games, GPT-4, as printed in the paper. Below, the same rows recomputed here from the released logs (logs/game24/).');
    const R = rr(host, 'g24'); if (!R) return;
    const ch = el('div', null, host), tab = el('div', null, host), out = U.out(host);
    U.hbars(ch, PD.t2.map(function (r) { return { label: r.m, value: r.v, note: r.v + '%', color: GC_[r.g], bold: r.g === 'tot' }; }), { lw: 150, max: 100, ticks: [0, 25, 50, 75, 100], tickFmt: function (t) { return t + '%'; } });
    const g = R.g24, io = mean(g.map(function (x) { return cnt(x.io) / 100; })), cot = mean(g.map(function (x) { return cnt(x.cot) / 100; }));
    U.table(tab, ['row', 'paper', 'recomputed from the released logs'], [
      ['IO prompt', '7.3%', U.f(100 * io, 2) + '% (100 samples × 100 games)'], ['CoT prompt', '4.0%', U.f(100 * cot, 2) + '%'],
      ['CoT-SC (k = 100)', '9.0%', U.pct(mean(g.map(function (x) { return x.sc; }))) + ' (most common answer line of the same 100 samples)'],
      ['IO (best of 100)', '33%', U.pct(mean(g.map(function (x) { return cnt(x.io) > 0; })))], ['CoT (best of 100)', '49%', U.pct(mean(g.map(function (x) { return cnt(x.cot) > 0; })))],
      ['ToT (b = 5)', '74%', U.pct(mean(g.map(function (x) { return x.r[0]; }))) + ' top state · ' + U.pct(mean(g.map(function (x) { return x.r.some(Boolean); }))) + ' any of the 5'],
      ['ToT (b = 1), IO + Refine', '45%, 27%', 'no released log']]);
    out.innerHTML = 'Every naive row reproduces. The released ToT log is a re-run made after the paper (the original was a notebook); the README reports its 69%, the “any of the 5 final states” score that run.py prints. The top-ranked state alone scores 62%.';
  };

  /* ---------------- GPT-4's trees ---------------- */
  W.treeBrowse = function (host) {
    Book.head(host, 'Inside GPT-4’s search trees', 'The released ToT run, one test game at a time: at each step, every candidate GPT-4 proposed, the sum of its three value judgments, and the five kept (▶). Step 4 is the final answer line. Pick a game.');
    const R = rr(host, 'g24'); if (!R) return;
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host), box = el('div', { class: 'traj' }, host); let i = 0, only = false;
    const opts = R.g24.map(function (g, k) { return { value: String(k), label: (901 + k) + ': ' + g.x + (g.r[0] ? '  ✓' : g.r.some(Boolean) ? '  (✓ not top)' : '  ✗') }; });
    Book.select(ctr, 'game:', opts, '0', function (v) { i = +v; draw(); });
    Book.select(ctr, 'show:', [{ value: 'all', label: 'all candidates' }, { value: 'kept', label: 'kept only' }], 'all', function (v) { only = v === 'kept'; draw(); });
    function draw() {
      const g = R.g24[i]; let html = '<b>input: ' + g.x + '</b>';
      let prev = [''];
      g.steps.forEach(function (s, t) {
        const ord = s.c.map(function (_, j) { return j; }).sort(function (a, b) { return s.v[b] - s.v[a] || a - b; });
        html += '\n\n<b>step ' + (t + 1) + '</b>: ' + s.c.length + ' candidates from ' + prev.length + ' kept state' + (prev.length > 1 ? 's' : '') + '\n';
        html += ord.filter(function (j) { return !only || s.k.indexOf(j) >= 0; }).slice(0, 40).map(function (j) {
          const kept = s.k.indexOf(j) >= 0; return '<span class="' + (kept ? '' : 'dim') + '">' + (kept ? '▶ ' : '  ') + '[from ' + (s.p[j] + 1) + '] ' + esc(s.c[j] || '(empty line)') + '   v = ' + s.v[j] + '</span>';
        }).join('\n');
        prev = s.k;
      });
      box.innerHTML = html;
      const nodes = g.steps.reduce(function (a, s) { return a + s.c.length; }, 0);
      out.innerHTML = 'Final states: ' + g.r.map(function (r) { return r ? '<b class="ok">✓</b>' : '<span class="bad">✗</span>'; }).join(' ') + ' (top first) · ' + nodes + ' candidates valued · values are sums of three judgments mapped to sure 20, likely 1, impossible 0.001; 0 marks a repeat or an unfinished last step.';
    }
    draw();
  };

  /* ---------------- Figure 3 ---------------- */
  W.fig3Real = function (host) {
    Book.head(host, 'Figure 3, recomputed from the logs', '(a) Success against nodes visited: IO and CoT best of k from the 100 released samples per game (unbiased estimate), and the released ToT run (b = 5). (b) The step where each CoT sample first goes wrong, by an exact solver with fractions; for ToT, the first step at which all five kept states are wrong or dead.');
    const R = rr(host, 'g24'); if (!R) return;
    const a = el('div', null, host), b = el('div', null, host), out = U.out(host), g = R.g24, ks = [1, 2, 3, 5, 8, 12, 20, 30, 45, 60, 80, 100];
    const curve = function (k) { return ks.map(function (kk) { return [kk, 100 * mean(g.map(function (x) { return TH.passk(100, cnt(x[k]), kk); }))]; }); };
    const nodes = mean(g.map(function (x) { return x.steps.slice(0, 3).reduce(function (s, st) { return s + st.c.length; }, 0); }));
    U.lines(a, [{ name: 'IO (best of k)', color: C.grey, points: curve('io') }, { name: 'CoT (best of k)', color: C.blue, points: curve('cot') },
      { name: 'ToT b = 5, top state (released run)', color: C.teal, points: [[nodes, 100 * mean(g.map(function (x) { return x.r[0]; }))]] }, { name: 'ToT b = 5, any of 5', color: C.red, points: [[nodes, 100 * mean(g.map(function (x) { return x.r.some(Boolean); }))]] }],
      { xlabel: 'nodes visited', ylabel: '% solved', ymin: 0, ymax: 80, xticks: [0, 25, 50, 75, 100], height: 240 });
    const fs = [].concat.apply([], g.map(function (x) { return x.fs; })), sh = function (arr, k) { return Math.round(1000 * arr.filter(function (v) { return v === k; }).length / arr.length) / 10; }, tf = g.map(function (x) { return x.tf; });
    Book.chart.bars(b, [1, 2, 3, 4, 0].map(function (k) { return { label: k ? 'step ' + k : 'right', value: sh(fs, k), color: C.blue }; }).concat([1, 2, 3, 4, 0].map(function (k) { return { label: 'ToT ' + (k || 'right'), value: sh(tf, k), color: C.teal }; })), { height: 220, ylabel: '% of samples / games' });
    out.innerHTML = 'Nodes for ToT: candidates valued over the three equation steps, mean ' + U.f(nodes, 1) + ' per game. Blue: CoT samples; teal: ToT games. CoT samples lost at step 1: <b>' + U.f(sh(fs, 1), 1) + '%</b> (paper: “around 60%”). “Step 4” is a chain whose three steps were fine but whose answer line was wrong or absent. The paper’s ToT curve for b = 1…5 has no released log, so only b = 5 is shown.';
  };

  /* ---------------- creative writing ---------------- */
  W.f5Bars = function (host) {
    Book.head(host, 'Figure 5: creative writing', '(a) GPT-4 coherency score (1–10, mean of 5 scores per passage), as printed; IO and CoT recomputed here from the released logs. (b) The blind comparison by a subset of the authors over 100 CoT/ToT passage pairs.');
    const R = rr(host, 'text'); if (!R) return;
    const a = el('div', null, host), b = el('div', null, host), out = U.out(host), F = PD.f5, sc = R.text.scores;
    const io = mean(sc.io.map(mean)), cot = mean(sc.cot.map(mean));
    U.hbars(a, [{ label: 'IO', value: F.io, note: F.io + ' (logs: ' + U.f(io, 2) + ')', color: C.grey }, { label: 'CoT', value: F.cot, note: F.cot + ' (logs: ' + U.f(cot, 2) + ')', color: C.blue }, { label: 'ToT', value: F.tot, note: F.tot + ' (the released ToT log holds no scores)', color: C.teal },
      { label: 'IO + refine', value: F.ioRefine, note: String(F.ioRefine), color: C.grey }, { label: 'ToT + refine', value: F.totRefine, note: String(F.totRefine), color: C.teal }], { lw: 120, min: 0, max: 10, ticks: [0, 2, 4, 6, 8, 10] });
    Book.chart.bars(b, [{ label: 'CoT > ToT', value: F.human.cot, color: C.blue }, { label: 'similar', value: F.human.similar, color: C.grey }, { label: 'ToT > CoT', value: F.human.tot, color: C.teal }], { height: 190, ylabel: 'passage pairs (of 100)' });
    out.innerHTML = 'Recomputed means are over 100 tasks × 10 samples, each the mean of 5 GPT-4 scores. The scores are themselves a GPT-4 judgment, which the paper calls “noisy” and backs up with the human comparison.';
  };

  W.writingBrowse = function (host) {
    Book.head(host, 'Plans, votes and passages', 'The released ToT run on creative writing (first 12 of 100 tasks): the 4 required end sentences, GPT-4’s 5 plans with how many of 5 votes each got, then the 5 passages written from the winning plan and their votes.');
    const R = rr(host, 'text'); if (!R) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', { class: 'traj', style: 'max-height:520px' }, host); let i = 0, part = 'plans';
    Book.select(ctr, 'task:', R.text.show.map(function (_, k) { return { value: String(k), label: 'task ' + (k + 1) }; }), '0', function (v) { i = +v; draw(); });
    Book.select(ctr, 'show:', [{ value: 'plans', label: 'step 1: plans' }, { value: 'pass', label: 'step 2: passages' }], 'plans', function (v) { part = v; draw(); });
    function draw() {
      const s = R.text.show[i], items = part === 'plans' ? s.plans : s.pass, v = part === 'plans' ? s.pv : s.qv, best = v.indexOf(Math.max.apply(null, v));
      box.innerHTML = '<span class="dim">required end sentences: ' + esc(s.x) + '</span>\n\n' + items.map(function (t, k) { return '<b>' + (k === best ? '▶ ' : '') + 'choice ' + (k + 1) + ' · ' + v[k] + ' of 5 votes</b>\n' + esc(t.trim()); }).join('\n\n');
    }
    draw();
  };

  /* ---------------- crosswords ---------------- */
  W.t3Bars = function (host) {
    Book.head(host, 'Table 3: mini crosswords', 'Success (%) on 20 games at three levels: correct letters (of 25), words (of 10), whole games. Paper rows as printed; recomputed here from the released logs where one exists.');
    const R = rr(host, 'cross'); if (!R) return;
    const tab = el('div', null, host), out = U.out(host), X = R.cross;
    const naive = function (k, j) { return 100 * mean(X[k].map(function (g) { return mean(g.map(function (s) { return s[j]; })); })); };
    const deep = function (k) { return X[k].map(function (g) { let b = g[0]; g.forEach(function (s) { if (s[0] > b[0]) b = s; }); return b; }); };
    const best = function (k) { return X[k].map(function (g) { let b = g[0]; g.forEach(function (s) { if (s[3] > b[3]) b = s; }); return b; }); };
    const sc = function (rows) { return [100 * mean(rows.map(function (s) { return s[2]; })), 100 * mean(rows.map(function (s) { return s[3]; })), 100 * mean(rows.map(function (s) { return s[3] === 1; }))]; };
    const f = function (a) { return a.map(function (v) { return U.f(v, 1); }).join(' / '); };
    const rc = { IO: f([naive('io', 0), naive('io', 1), naive('io', 2)]), CoT: f([naive('cot', 0), naive('cot', 1), naive('cot', 2)]), 'ToT (ours)': f(sc(deep('dfs'))), '+best state': f(sc(best('dfs'))), '-prune': f(sc(deep('nop'))), '-backtrack': 'no released log' };
    U.table(tab, ['method', 'paper: letter / word / game', 'recomputed'], PD.t3.map(function (r) { return [r.m, r.l + ' / ' + r.w + ' / ' + r.g, rc[r.m]]; }));
    out.innerHTML = '“ToT”: the deepest state DFS reached in each game (the first one if several), as the paper outputs. “+best state”: the state with most correct words, an oracle choice. Without pruning the search finds ' + best('nop').filter(function (s) { return s[3] === 1; }).length + ' full solutions but its own output rule returns ' + deep('nop').filter(function (s) { return s[3] === 1; }).length + ' (paper: 4 and 1).';
  };

  W.crossBrowse = function (host) {
    Book.head(host, 'A depth-first search on a crossword', 'The released DFS trace for one game: every state visited, in order, indented by depth, with the word just filled in, the share of letters and words right so far, and how the evaluator judged the remaining clues (sure / maybe / impossible).');
    const R = rr(host, 'cross'); if (!R) return;
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host), box = el('div', { class: 'traj' }, host); let i = 0, k = 'dfs';
    Book.select(ctr, 'game:', R.cross.dfs.map(function (_, j) { return { value: String(j), label: 'game ' + (j + 1) }; }), '0', function (v) { i = +v; draw(); });
    Book.select(ctr, 'run:', [{ value: 'dfs', label: 'with pruning' }, { value: 'nop', label: 'without pruning' }], 'dfs', function (v) { k = v; draw(); });
    function draw() {
      const g = R.cross[k][i]; let back = 0, prevd = 0;
      box.innerHTML = g.map(function (s, t) { if (t && s[0] <= prevd) back++; prevd = s[0]; return '  '.repeat(Math.max(0, s[0] - 1)) + (s[1] || '(start)') + '   <span class="dim">letters ' + U.pct(s[2]) + ' · words ' + U.pct(s[3]) + ' · ' + s[4][0] + ' sure, ' + s[4][1] + ' maybe, ' + s[4][2] + ' impossible</span>'; }).join('\n');
      const deep = g.reduce(function (b, s) { return s[0] > b[0] ? s : b; }, g[0]);
      out.innerHTML = g.length + ' states visited, ' + back + ' backtracks; deepest state: ' + deep[0] + ' words filled, ' + U.pct(deep[3]) + ' of words right.';
    }
    draw();
  };

  /* ---------------- more tables ---------------- */
  W.moreTables = function (host) {
    Book.head(host, 'Other models and easier tasks', 'Appendix B, as printed: zero-shot ToT on GSM8K and StrategyQA with GPT-4 (Table 4), GPT-4 against GPT-3.5 on the Game of 24 (Table 5) and creative writing (Table 6), and the generator / evaluator mix.');
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host); let v = 't5';
    Book.select(ctr, 'table:', [{ value: 't4', label: 'Table 4: GSM8K, StrategyQA' }, { value: 't5', label: 'Table 5: Game of 24, GPT-3.5' }, { value: 't6', label: 'Table 6: writing, GPT-3.5' }, { value: 'mix', label: 'App. B.2: mixing models' }], v, function (x) { v = x; draw(); });
    function draw() {
      const rows = [];
      if (v === 't4') PD.t4.forEach(function (r) { rows.push({ label: r.m + ' · GSM8K', value: r.gsm, note: r.gsm + '%', color: C.blue }, { label: r.m + ' · StrategyQA', value: r.sqa, note: r.sqa + '%', color: C.orange }); });
      else if (v === 't5') PD.t5.forEach(function (r) { rows.push({ label: r.m + ' · GPT-4', value: r.g4, note: r.g4 + '%', color: C.blue }, { label: r.m + ' · GPT-3.5', value: r.g35, note: r.g35 + '%', color: C.orange }); });
      else if (v === 't6') PD.t6.forEach(function (r) { rows.push({ label: r.m + ' · GPT-4', value: r.g4, note: String(r.g4), color: C.blue }, { label: r.m + ' · GPT-3.5', value: r.g35, note: String(r.g35), color: C.orange }); });
      else rows.push({ label: 'GPT-4 alone', value: 74, note: '74%', color: C.blue }, { label: 'GPT-4 writes, GPT-3.5 judges', value: PD.mix.gen4eval35, note: PD.mix.gen4eval35 + '%', color: C.teal }, { label: 'GPT-3.5 writes, GPT-4 judges', value: PD.mix.gen35eval4, note: PD.mix.gen35eval4 + '%', color: C.teal }, { label: 'GPT-3.5 alone', value: 19, note: '19%', color: C.orange });
      U.hbars(ch, rows, { lw: 200, max: v === 't6' ? 10 : 100 });
      out.innerHTML = { t4: 'On tasks GPT-4 already does well with CoT, ToT adds little: +4 and +1 points.', t5: 'ToT > CoT > IO for GPT-3.5 too, but 19% is far below GPT-4’s 74% (with a 3-shot propose prompt for GPT-3.5).', t6: 'GPT-3.5 with ToT (6.62) scores above GPT-4 with IO (6.19).', mix: 'Swapping the generator costs far more than swapping the evaluator: the paper concludes that thought generation is the bottleneck here.' }[v];
    }
    draw();
  };

  W.costTable = function (host) {
    Book.head(host, 'Tables 7 and 8: what it cost', 'Generated / prompt tokens and US$ per game or task, as printed, beside the totals recorded in the released logs (usage_so_far at the end of each run, divided by 100). GPT-4 prices at the time: $0.06 per 1k generated and $0.03 per 1k prompt tokens.');
    const R = rr(host, 'g24use'); if (!R) return;
    const tab = el('div', null, host), out = U.out(host), u = R.g24use, tu = R.text.use, k = function (x) { return U.f(x / 100000, 1) + 'k'; };
    const price = function (g, p) { return '$' + U.f(g * 0.06 + p * 0.03, 2); };
    U.table(tab, ['Game of 24', 'paper: tokens gen / prompt, $', 'released log: gen / prompt, $', 'price × paper tokens'], PD.t7.map(function (r, i) {
      const L = [u.io, u.cot, u.tot][i]; return [r.m, r.gen + 'k / ' + r.pr + 'k, $' + r.usd, k(L.completion_tokens) + ' / ' + k(L.prompt_tokens) + ', $' + U.f(L.cost / 100, 2), price(r.gen, r.pr)];
    }));
    U.table(tab, ['Creative writing', 'paper: tokens gen / prompt, $', 'released log (incl. GPT-4 scoring)', 'price × paper tokens'], PD.t8.map(function (r, i) {
      const L = [tu.io, tu.cot, tu.tot][i]; return [r.m, r.gen + 'k / ' + r.pr + 'k, $' + r.usd, k(L.completion_tokens) + ' / ' + k(L.prompt_tokens) + ', $' + U.f(L.cost / 100, 2), price(r.gen, r.pr)];
    }));
    out.innerHTML = 'Two things do not add up in the printed tables. Game of 24 ToT: 5.5k + 1.4k tokens would cost $0.37, not $0.74; the released log’s 13.9k prompt tokens give $0.74, so “1.4k” is most likely 14k. And Table 8’s caption repeats “Game of 24” though it is about creative writing. The released IO and ToT logs match the printed generation tokens and dollars; the CoT log is smaller than the printed CoT row, and the writing logs for IO and CoT include 10 samples and their scoring calls.';
  };
})();
