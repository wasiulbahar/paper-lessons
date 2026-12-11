/* Part IV widgets: the paper's results. Printed numbers come from paper-data.js (PD); curves and per-problem data are recomputed
   from the released logs (realruns.js, RR), which the widgets say each time. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;
  const need = function (host) { if (!window.RR || !window.PD) { GC.bad(host, 'realruns.js or paper-data.js is missing'); return false; } return true; };

  /* ---------------- ALFWorld, Figure 3 ---------------- */
  W.alfCurve = function (host) {
    Book.head(host, 'ALFWorld: 134 rooms, trial after trial', 'Figure 3(a) recomputed from the released logs (alfworld_runs/root): the share of the 134 environments solved by each trial, once solved counted as solved. Paper, §4.1: Reflexion reaches 130 of 134; ReAct alone stops improving between trials 6 and 7.');
    if (!need(host)) return;
    const ch = el('div', null, host), out = U.out(host), A = RR.alf, n = PD.alf.envs;
    const pts = function (c) { return c.map(function (v, t) { return [t + 1, 100 * v / n]; }); };
    U.lines(ch, [{ name: 'ReAct + Reflexion (heuristic evaluator)', color: C.blue, points: pts(A.refl.cum) }, { name: 'ReAct only (retry, no memory)', color: C.grey, points: pts(A.base.cum) }], { xlabel: 'trial', ylabel: '% of 134 solved', ymin: 60, ymax: 100, xticks: [1, 3, 5, 7, 9, 11, 13, 15], height: 240 });
    const i130 = A.refl.cum.indexOf(130);
    out.innerHTML = 'Logs: ReAct + Reflexion ' + A.refl.cum[0] + ' → ' + A.refl.cum[A.refl.cum.length - 1] + ' over ' + A.refl.cum.length + ' trials, 130 at trial ' + (i130 + 1) + '; ReAct only ' + A.base.cum[0] + ' → ' + A.base.cum[A.base.cum.length - 1] + ' over ' + A.base.cum.length + ' trials. The released run has more trials than the paper’s figure (12); the paper’s 130/134 matches trial ' + (i130 + 1) + ' of the log.';
  };

  /* ---------------- ALFWorld, the stored reflections ---------------- */
  W.alfMemory = function (host) {
    Book.head(host, 'What the ALFWorld agent wrote to itself', 'The released memory of each environment (text-davinci-003), and the trial in which it was solved. Pick an environment that needed many trials.');
    if (!need(host)) return;
    const A = RR.alf, idx = A.mem.map(function (m, i) { return i; }).filter(function (i) { return A.mem[i].length; }).sort(function (a, b) { return A.mem[b].length - A.mem[a].length; });
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host); let k = 0;
    Book.select(ctr, 'environment', idx.slice(0, 30).map(function (i) { return { value: String(i), label: 'env ' + (i + 1) + ' (' + A.mem[i].length + ' reflections)' }; }), String(idx[0]), function (v) { k = +v; draw(); });
    k = idx[0];
    function draw() {
      const m = A.mem[k], f = A.refl.first[k];
      out.innerHTML = '<div class="small">Environment ' + (k + 1) + ': ' + (f ? 'solved in trial <b>' + f + '</b>' : '<b>never solved</b>') + '. Each line is written after a failed trial; the actor reads the last 3.</div><div class="traj" style="max-height:340px">' + m.map(function (s, i) { return '<b>after trial ' + (i + 1) + ':</b> ' + U.esc(s); }).join('\n\n') + '</div>';
    }
    draw();
  };

  /* ---------------- HotpotQA, Figure 4 ---------------- */
  W.hotCurves = function (host) {
    Book.head(host, 'HotpotQA: 100 questions, retried', 'Figure 4 recomputed from the released logs (hotpotqa_runs/root): questions answered right after each trial, out of 100.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host), H = RR.hot; let v = 'react';
    Book.select(ctr, 'agent', [{ value: 'react', label: '(a) ReAct, searching Wikipedia' }, { value: 'cot', label: '(b) CoT, no context' }, { value: 'gt', label: '(c) CoT with the gold context' }], v, function (x) { v = x; draw(); });
    function cum(c) { let best = 0; return c.map(function (x, t) { best = Math.max(best, x); return [t + 1, x]; }); }
    function draw() {
      let S, note;
      if (v === 'react') { S = [{ name: 'ReAct + Reflexion', color: C.blue, points: cum(H.react_refl.correct) }, { name: 'ReAct only', color: C.grey, points: cum(H.react_base.correct) }]; note = 'Logs: ReAct + Reflexion ' + H.react_refl.correct[0] + ' → ' + H.react_refl.correct[H.react_refl.correct.length - 1] + '; ReAct only stays at ' + H.react_base.correct[0] + '. Paper (§4.2): a 20% gain; ReAct alone never solves a question it got wrong.'; }
      else if (v === 'cot') { S = [{ name: 'CoT + Reflexion', color: C.blue, points: cum(H.cot_nc_refl.correct) }, { name: 'CoT only', color: C.grey, points: cum(H.cot_nc_base.correct) }]; note = 'Logs: CoT + Reflexion ' + H.cot_nc_refl.correct[0] + ' → ' + H.cot_nc_refl.correct[H.cot_nc_refl.correct.length - 1] + '; CoT only ' + H.cot_nc_base.correct[0] + ' → ' + H.cot_nc_base.correct[H.cot_nc_base.correct.length - 1] + ' (it is sampled again each trial).'; }
      else { S = [{ name: 'CoT (GT) + Reflexion', color: C.blue, points: cum(H.cot_gt_refl.correct) }]; note = 'Logs: ' + H.cot_gt_refl.correct[0] + ' → ' + H.cot_gt_refl.correct[H.cot_gt_refl.correct.length - 1] + ' over ' + H.cot_gt_refl.correct.length + ' trials. Paper: with the gold paragraphs CoT still gets 39% wrong at first; Reflexion lifts accuracy by 14%, so the gain is not from finding the facts but from reasoning about them.'; }
      U.lines(ch, S, { xlabel: 'trial', ylabel: 'right, of 100', ymin: 20, ymax: 80, xticks: [1, 2, 3, 4, 5, 6, 7, 8], height: 230 });
      out.innerHTML = note;
    }
    draw();
  };

  /* ---------------- HotpotQA, every question ---------------- */
  W.hotGrid = function (host) {
    Book.head(host, 'Every question, every trial', 'The 100 questions of the released ReAct + Reflexion run, one row of 7 cells per question: right (blue), wrong answer (orange), halted without answering (red), absent from the log (grey). Hover a row for its status string.');
    if (!need(host)) return;
    const Q = RR.hot.react_q, col = { C: C.blue, I: C.orange, H: C.red, '-': C.grey }, box = el('div', { style: 'display:grid;grid-template-columns:repeat(10,1fr);gap:4px' }, host), out = U.out(host);
    Q.forEach(function (s, i) {
      const r = el('div', { title: 'question ' + (i + 1) + ': ' + s, style: 'display:flex;gap:1px' }, box);
      s.split('').forEach(function (c) { el('span', { style: 'flex:1;height:12px;background:' + col[c] }, r); });
    });
    const first = Q.filter(function (s) { return s[0] === 'C'; }).length, last = Q.filter(function (s) { return s[s.length - 1] === 'C'; }).length, flip = Q.filter(function (s) { return s[0] !== 'C' && s.indexOf('C') > 0; }).length, lost = Q.filter(function (s) { const a = s.indexOf('C'); return a >= 0 && s.slice(a).indexOf('I') >= 0; }).length;
    out.innerHTML = 'Right in trial 1: <b>' + first + '</b>. Wrong in trial 1 and right later: <b>' + flip + '</b>. Right at the end: <b>' + last + '</b>. A question once right stays right in the log (a solved question is not run again), so cells after the first blue are blue: ' + (lost ? lost + ' exceptions.' : 'no exceptions.');
  };

  /* ---------------- HotpotQA, Table 5 ---------------- */
  W.table5 = function (host) {
    Book.head(host, 'Table 5: three models, two agents', 'Pass@1 on 100 HotpotQA questions without and with Reflexion. Numbers printed in Appendix D.');
    if (!need(host)) return;
    const ch = el('div', null, host), rows = [];
    PD.t5.forEach(function (r) { rows.push({ label: r.m, value: 100 * r.base, note: U.f(100 * r.base, 0) + '%', color: C.grey }); rows.push({ label: '  + Reflexion', value: 100 * r.refl, note: U.f(100 * r.refl, 0) + '% (+' + U.f(100 * (r.refl - r.base), 0) + ')', color: C.blue, bold: true }); });
    U.hbars(ch, rows, { lw: 210, min: 0, max: 100, ticks: [0, 25, 50, 75, 100], tickFmt: function (t) { return t + '%'; } });
  };

  /* ---------------- HotpotQA, Figure 4(c) ---------------- */
  W.epmReal = function (host) {
    Book.head(host, 'Figure 4(c) from the released logs', 'CoT (GT) on 100 HotpotQA questions: with only its last attempt in the prompt (episodic memory), and with the last attempt plus a reflection. Correct answers after each trial, out of 100.');
    if (!need(host)) return;
    const H = RR.hot, ch = el('div', null, host), out = U.out(host), p = function (c) { return c.map(function (v, t) { return [t + 1, v]; }); };
    U.lines(ch, [{ name: 'EPM + Reflexion', color: C.blue, points: p(H.epm_refl) }, { name: 'EPM (last attempt only)', color: C.orange, points: p(H.epm) }], { xlabel: 'trial', ylabel: 'right, of 100', ymin: 55, ymax: 80, xticks: [1, 2, 3, 4, 5], height: 220 });
    const k = Math.min(H.epm.length, H.epm_refl.length) - 1;
    out.innerHTML = 'Logs: EPM ' + H.epm[0] + ' → ' + H.epm[k] + ', EPM + Reflexion ' + H.epm_refl[0] + ' → ' + H.epm_refl[k] + ' by trial ' + (k + 1) + ': a gap of ' + (H.epm_refl[k] - H.epm[k]) + ' points, the paper’s “8% absolute boost”.';
  };

  /* ---------------- programming, Table 1 ---------------- */
  W.table1 = function (host) {
    Book.head(host, 'Table 1: pass@1 on code', 'The paper’s numbers next to what the released logs give (programming_runs/root). “SOTA” is GPT-4 writing one program; Reflexion is GPT-4 with its own tests and reflections.');
    if (!need(host)) return;
    const P = RR.prog, rows = PD.t1.map(function (r) {
      const b = P[r.log[0]], f = P[r.log[1]];
      return [r.b, r.prev == null ? '–' : U.f(r.prev, 1) + ' (' + r.prevBy + ')', U.f(r.sota, 1), '<b>' + U.f(r.refl, 1) + '</b>', b ? U.f(100 * b.solved / b.n, 1) + ' (' + b.solved + '/' + b.n + ')' : '–', f ? U.f(100 * f.solved / f.n, 1) + ' (' + f.solved + '/' + f.n + ')' : '–'];
    });
    U.table(host, ['benchmark', 'previous best', 'GPT-4', 'Reflexion', 'log: base', 'log: Reflexion'], rows);
    U.note(host, 'Paper and logs agree on Reflexion for HumanEval Python (91.5 vs 91.0) and Rust (68.0), MBPP Python (77.1) and Rust (75.7 vs 75.4) to within rounding; the base logs differ more (HumanEval Python 86.0 vs the 80.1 the paper quotes from the GPT-4 report). MBPP Python is the one benchmark where Reflexion is below the base model.');
  };

  /* ---------------- programming, Table 2: what the model's own tests say ---------------- */
  /* Table 2's four rates are conditioned on the test result: TP + FP = 1 (tests passed) and FN + TN = 1 (tests failed).
     The first program's accuracy is then base = q·TP + (1 − q)·FN, where q = P(its own tests pass), so q = (base − FN)/(TP − FN).
     Programs whose tests pass are submitted unchanged; only the others are reflected on, ending right with probability f:
     Reflexion = q·TP + (1 − q)·f, so f = (Reflexion − q·TP)/(1 − q). Both q and f are derived here from the printed row. */
  W.table2 = function (host) {
    Book.head(host, 'Table 2: when the model’s own tests lie', 'For the first program GPT-4 writes, its own tests either pass or fail. TP and FP split the passed cases (program right / wrong); FN and TN split the failed cases (right / wrong). The paper’s numbers, and what follows from them.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host); let i = 1, fp = null, f = null, sl = {};
    Book.select(ctr, 'benchmark', PD.t2.map(function (r, k) { return { value: String(k), label: r.b }; }), String(i), function (v) { i = +v; fp = f = null; draw(); });
    sl.fp = Book.slider(ctr, 'FP (wrong, tests pass)', 0, 0.5, 0.01, PD.t2[i].fp, function (v) { fp = +v; draw(); }, function (v) { return (+v).toFixed(2); });
    sl.f = Book.slider(ctr, 'f (right after reflecting)', 0, 1, 0.01, 0.4, function (v) { f = +v; draw(); }, function (v) { return (+v).toFixed(2); });
    function setS(inp, v) { inp.value = v; if (inp.nextSibling) inp.nextSibling.textContent = (+v).toFixed(2); }   // move a slider without firing it
    function draw() {
      const r = PD.t2[i], q = (r.base - r.fn) / (r.tp - r.fn), f0 = (r.refl - q * r.tp) / (1 - q);
      if (fp === null) { fp = r.fp; f = f0; setS(sl.fp, fp); setS(sl.f, f); }
      const pass = q * (1 - fp), fin = pass + (1 - q) * f, base = pass + (1 - q) * r.fn;
      U.hbars(ch, [{ label: 'tests pass, right', value: 100 * q * (1 - fp), note: U.f(100 * q * (1 - fp), 1) + '% (kept)', color: C.teal }, { label: 'tests pass, wrong', value: 100 * q * fp, note: U.f(100 * q * fp, 1) + '% (submitted wrong)', color: C.red },
        { label: 'tests fail', value: 100 * (1 - q), note: U.f(100 * (1 - q), 1) + '%: ' + U.f(100 * r.fn, 0) + '% of them were right already', color: C.orange },
        { label: 'base model', value: 100 * base, note: U.f(100 * base, 1) + '%', color: C.grey }, { label: 'Reflexion', value: 100 * fin, note: U.f(100 * fin, 1) + '%', color: C.blue, bold: true }],
        { lw: 130, min: 0, max: 100, ticks: [0, 50, 100] });
      out.innerHTML = 'From the printed row: the tests pass on q = (' + U.f(r.base, 2) + ' − ' + U.f(r.fn, 2) + ') / (' + U.f(r.tp, 2) + ' − ' + U.f(r.fn, 2) + ') = <b>' + U.f(q, 2) + '</b> of first programs, and after reflecting, f = <b>' + U.f(f0, 2) + '</b> of the rest end right (it was ' + U.f(r.fn, 2) + ' before reflecting). '
        + 'Reflexion helps exactly when f exceeds FN. The programs with passing tests are submitted unchanged, so FP caps the best possible score at ' + U.f(100 * (q * (1 - fp) + 1 - q), 1) + '%. '
        + 'The paper blames MBPP Python’s loss on its false-positive rate (' + PD.fpRate.mbpp + '% against ' + PD.fpRate.he + '% for HumanEval); the arithmetic shows a second cause too: on MBPP Python, ' + U.f(100 * PD.t2[1].fn, 0) + '% of the programs that failed their own tests were right, and reflecting on them made some wrong.';
    }
    draw();
  };

  /* ---------------- programming, Table 3 ---------------- */
  W.table3 = function (host) {
    Book.head(host, 'Table 3: which half does the work?', 'HumanEval Rust, the 50 hardest problems, GPT-4. Remove the tests (reflect without feedback) or the reflection (retry with test feedback only). Paper numbers; the logs give the same four values.');
    if (!need(host)) return;
    const ch = el('div', null, host), P = RR.prog;
    U.hbars(ch, PD.t3.map(function (r) { const g = P[r.log]; return { label: r.a, value: 100 * r.acc, note: U.f(100 * r.acc, 0) + '% (log ' + (g ? g.solved + '/' + g.n : '–') + ')', color: r.a === 'Reflexion' ? C.blue : C.grey, bold: r.a === 'Reflexion' }; }), { lw: 190, min: 0, max: 100, ticks: [0, 25, 50, 75, 100], tickFmt: function (t) { return t + '%'; } });
    U.note(host, 'Without tests, reflections are blind and hurt (60 → 52). Without reflections, test results alone add nothing (60 → 60). Only the two together help (68).');
  };

  /* ---------------- programming, real reflections ---------------- */
  W.codeRefl = function (host) {
    Book.head(host, 'A program, its reflection, the next program', 'Real HumanEval Python problems from the released Reflexion run (GPT-4).');
    if (!need(host)) return;
    const X = RR.prog.he_py_ex, ctr = el('div', { class: 'controls' }, host), out = el('div', null, host); let i = 0;
    Book.button(ctr, 'next problem', function () { i = (i + 1) % X.length; draw(); });
    function draw() {
      const e = X[i];
      out.innerHTML = '<b>' + e.id + '</b>: ' + (e.ok ? '<span class="ok">solved</span>' : '<span class="bad">not solved</span>') + ' after ' + e.nrefl + ' reflection(s).<div class="traj" style="max-height:200px">' + U.esc(e.prompt) + '</div><div class="small">reflection(s):</div><div class="traj"><i>' + e.refl.map(U.esc).join('\n\n') + '</i></div><div class="small">final program:</div><div class="traj" style="max-height:240px">' + U.esc(e.solution) + '</div><div class="small">HumanEval: MIT licence (OpenAI).</div>';
    }
    draw();
  };

  /* ---------------- WebShop, Figure 6 ---------------- */
  W.webshop = function (host) {
    Book.head(host, 'WebShop: where it did not help', 'Appendix B.1, Figure 6 recomputed from the released logs: 100 shopping tasks, 4 trials. The paper stopped after 4 trials because nothing improved. One real reflection below.');
    if (!need(host)) return;
    const Wb = RR.web, ch = el('div', null, host), out = U.out(host), p = function (c) { return c.map(function (v, t) { return [t + 1, v]; }); };
    U.lines(ch, [{ name: 'ReAct + Reflexion (run 1)', color: C.blue, points: p(Wb.reflexion_run_logs_1) }, { name: 'ReAct + Reflexion (run 2)', color: C.teal, points: p(Wb.reflexion_run_logs_2) }, { name: 'ReAct only', color: C.grey, points: p(Wb.base_run_logs_2) }], { xlabel: 'trial', ylabel: 'solved, of 100', ymin: 20, ymax: 50, xticks: [1, 2, 3, 4], height: 210 });
    out.innerHTML = 'A reflection it wrote: <i>' + U.esc(Wb.mem[0][0]) + '</i><br>The paper’s reading: WebShop needs varied, creative searches, and the reflections did not produce them.';
  };
})();
