/* Part IV widgets: the paper's tables (paper-data.js, numbers only from the paper) and the authors' released GPT-3 runs (realruns.js). */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, RH = window.RH;
  const GCOL = { none: C.grey, reason: C.blue, act: C.orange, both: '#2f7d5b', combo: C.purple };
  function pd(host) { if (!window.PD) { GC.bad(host, 'paper-data.js is missing'); return null; } return window.PD; }

  W.t1Bars = function (host) {
    Book.head(host, 'Table 1, drawn', 'PaLM-540B prompting results. Colour: what the method uses (grey nothing, blue reasoning, orange acting, green both, purple combinations). Click two bars to get their gap.');
    const P = pd(host); if (!P) return;
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = U.out(host); let task = 'hq', sel = ['ReAct', 'Act'];
    Book.select(ctr, 'task:', [{ value: 'hq', label: 'HotpotQA (exact match)' }, { value: 'fv', label: 'Fever (accuracy)' }], task, function (v) { task = v; draw(); });
    Book.button(ctr, 'show supervised SoTA', function () { sota = !sota; draw(); }); let sota = false;
    function draw() {
      const rows = P.t1.map(function (r) { return { label: r.m, value: r[task], color: GCOL[r.g], bold: sel.indexOf(r.m) >= 0 }; });
      if (sota) rows.push({ label: 'supervised SoTA', value: P.t1sota[task], color: C.grey });
      U.hbars(chart, rows, { lw: 150, min: 0, max: sota ? 100 : (task === 'hq' ? 40 : 70), ticks: sota ? [0, 25, 50, 75, 100] : task === 'hq' ? [0, 10, 20, 30, 40] : [0, 20, 40, 60] });
      chart.querySelectorAll('text').forEach(function (t) { const r = P.t1.find(function (x) { return x.m === t.textContent; }); if (r) { t.style.cursor = 'pointer'; t.addEventListener('click', function () { sel = [r.m, sel[0]]; draw(); }); } });
      const a = P.t1.find(function (x) { return x.m === sel[0]; }), b = P.t1.find(function (x) { return x.m === sel[1]; }), d = a[task] - b[task];
      out.innerHTML = '<b>' + a.m + '</b> ' + a[task] + ' vs <b>' + b.m + '</b> ' + b[task] + ': ' + (d >= 0 ? '+' : '') + U.f(d, 1) + ' points (computed). Click a method name to compare it with the last one picked.';
    }
    draw();
  };

  W.t2Modes = function (host) {
    Book.head(host, 'Table 2: how they succeed and fail', 'Shares of 50 human-labelled HotpotQA trajectories per cell (200 in all). Counts are computed as share × 50.');
    const P = pd(host); if (!P) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host); let part = 'failure';
    Book.select(ctr, 'show:', [{ value: 'failure', label: 'failures (wrong answers)' }, { value: 'success', label: 'successes (right answers)' }], part, function (v) { part = v; draw(); });
    function draw() {
      box.innerHTML = '';
      const rows = []; P.t2[part].forEach(function (r) {
        rows.push({ label: r.k + ' · ReAct', value: r.ra, note: r.ra == null ? '' : r.ra + '% (≈' + Math.round(r.ra / 2) + ')', color: '#2f7d5b' });
        rows.push({ label: r.k + ' · CoT', value: r.cot, note: r.cot == null ? 'n/a' : r.cot + '% (≈' + Math.round(r.cot / 2) + ')', color: C.blue });
      });
      U.hbars(el('div', null, box), rows, { lw: 210, min: 0, max: 100, ticks: [0, 25, 50, 75, 100] });
      U.table(box, ['mode', 'definition (Table 2)'], P.t2[part].map(function (r) { return [r.k, r.d]; }));
    }
    draw();
  };

  // ---------- released Fever runs ----------
  function fv(host) { if (!window.RR) { GC.bad(host, 'realruns.js is missing'); return null; } return window.RR.fever; }
  W.feverRuns = function (host) {
    Book.head(host, '500 Fever runs, counted', 'From the released GPT-3 run. Left: how many steps episodes took, coloured by right and wrong. Right: accuracy for each gold label.');
    const F = fv(host); if (!F) return;
    const g = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px' }, host), a = el('div', null, g), b = el('div', null, g), out = U.out(host);
    const max = Math.max.apply(null, F.map(function (e) { return e.n; })), hist = [];
    for (let n = 1; n <= max; n++) { const es = F.filter(function (e) { return e.n === n; }); hist.push({ label: String(n), value: es.length, note: es.length ? es.length + '' : '', color: es.length && es.filter(function (e) { return e.em; }).length / es.length >= 0.5 ? '#2f7d5b' : C.orange }); }
    Book.chart.bars(a, hist, { height: 220, ylabel: 'episodes' });
    el('div', { class: 'wd', text: 'steps per episode (green: at least half right, orange: mostly wrong)' }, a);
    const labs = ['SUPPORTS', 'REFUTES', 'NOT ENOUGH INFO'];
    U.hbars(b, labs.map(function (l) { const es = F.filter(function (e) { return e.gold === l; }), r = es.filter(function (e) { return e.em; }).length; return { label: l, value: 100 * r / es.length, note: r + ' / ' + es.length + ' = ' + U.pct(r / es.length), color: '#2f7d5b' }; }), { lw: 130, min: 0, max: 100, ticks: [0, 50, 100], width: 420 });
    const right = F.filter(function (e) { return e.em; }).length, noans = F.filter(function (e) { return e.k.indexOf('finish') < 0; }).length, bad = F.filter(function (e) { return e.bad; }).length;
    const ksum = {}; F.forEach(function (e) { e.k.forEach(function (k) { ksum[k] = (ksum[k] || 0) + 1; }); });
    const mean = function (es) { return es.reduce(function (s, e) { return s + e.n; }, 0) / es.length; };
    out.innerHTML = 'Right: <b>' + right + ' of ' + F.length + ' = ' + U.pct(right / F.length, 1) + '</b>. Episodes without a Finish action (step limit): ' + noans + '. Episodes where the model broke the Thought/Action format at least once: ' + bad + '. Actions over all episodes: ' + Object.keys(ksum).map(function (k) { return k + ' ' + ksum[k]; }).join(', ') + '. Mean steps: right ' + U.f(mean(F.filter(function (e) { return e.em; })), 2) + ', wrong ' + U.f(mean(F.filter(function (e) { return !e.em; })), 2) + '.';
  };
  W.feverBrowse = function (host) {
    Book.head(host, 'Read a real trajectory', 'The first 40 released Fever episodes, word for word. Filter by outcome.');
    const F = fv(host); if (!F) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host); let only = 'all', k = 0;
    const list = function () { return F.filter(function (e) { return e.tr && (only === 'all' || (only === 'right') === !!e.em); }); };
    Book.select(ctr, 'show:', [{ value: 'all', label: 'all' }, { value: 'right', label: 'right only' }, { value: 'wrong', label: 'wrong only' }], only, function (v) { only = v; k = 0; draw(); });
    Book.button(ctr, '◀', function () { k = (k + list().length - 1) % list().length; draw(); });
    Book.button(ctr, '▶', function () { k = (k + 1) % list().length; draw(); });
    function draw() {
      const L = list(), e = L[k]; box.innerHTML = ''; if (!e) return;
      el('div', { class: 'wd', html: 'Episode ' + (k + 1) + ' of ' + L.length + ' · gold <b>' + e.gold + '</b> · answer <b>' + (e.ans || 'none') + '</b> · ' + (e.em ? '<b style="color:' + C.green + '">right</b>' : '<b style="color:' + C.red + '">wrong</b>') }, box);
      const t = el('div', { class: 'traj' }, box); el('div', { class: 'tQ', text: 'Claim: ' + e.claim }, t);
      e.tr.forEach(function (s, i) { el('div', { class: 'tT', text: 'Thought ' + (i + 1) + ': ' + s[0] }, t); el('div', { class: 'tA', text: 'Action ' + (i + 1) + ': ' + s[1] }, t); if (s[2]) el('div', { class: 'tO', text: 'Observation ' + (i + 1) + ': ' + s[2] }, t); });
    }
    draw();
  };

  W.t3Grid = function (host) {
    Book.head(host, 'Table 3: ALFWorld success by task type', 'Success rates (%) on the 134 unseen games. Cell colour = success. Pick a row to compare against ReAct (best of 6); the gain column is computed.');
    const P = pd(host); if (!P) return;
    const ctr = el('div', { class: 'controls' }, host), tab = el('div', null, host), out = U.out(host); let base = 'Act (best of 6)';
    Book.select(ctr, 'compare ReAct (best of 6) with:', P.t3.filter(function (r) { return r.m !== 'ReAct (best of 6)'; }).map(function (r) { return r.m; }), base, function (v) { base = v; draw(); });
    function draw() {
      tab.innerHTML = '';
      const t = U.table(tab, ['method'].concat(P.t3cols), P.t3.map(function (r) { return [r.m].concat(r.v.map(String)); }));
      t.querySelectorAll('tr').forEach(function (tr, i) { if (!i) return; tr.querySelectorAll('td').forEach(function (td, j) { if (j) td.style.background = U.rgba('#2f7d5b', 0.08 + 0.6 * (+td.textContent) / 100); }); });
      const R = P.t3.find(function (r) { return r.m === 'ReAct (best of 6)'; }).v, B = P.t3.find(function (r) { return r.m === base; }).v;
      out.innerHTML = 'ReAct (best of 6) minus ' + base + ', points: ' + P.t3cols.map(function (c, i) { const d = R[i] - B[i]; return c + ' <b>' + (d >= 0 ? '+' : '') + d + '</b>'; }).join(' · ') + '. The abstract’s “+34%” is the All column against BUTLER: 71 − 37 = 34 points. The paper reports a relative gain of ReAct over Act between ' + P.setup.gain.lo + '% and ' + P.setup.gain.hi + '% (average ' + P.setup.gain.avg + '%) across the six controlled trials, whose individual numbers are not printed.';
    }
    draw();
  };

  W.t4Bars = function (host) {
    Book.head(host, 'Table 4: WebShop', 'Score (attribute coverage) and success rate on 500 test instructions.');
    const P = pd(host); if (!P) return;
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host); let k = 'sr';
    Book.select(ctr, 'metric:', [{ value: 'sr', label: 'success rate' }, { value: 'score', label: 'score' }], k, function (v) { k = v; draw(); });
    function draw() { U.hbars(ch, P.t4.map(function (r) { return { label: r.m, value: r[k], color: r.m === 'ReAct' ? '#2f7d5b' : r.m === 'Human Expert' ? C.grey : C.orange }; }), { lw: 120, min: 0, max: 100, ticks: [0, 25, 50, 75, 100] }); }
    draw();
  };

  W.webshopRuns = function (host) {
    Book.head(host, 'The released WebShop run', 'Each of 500 GPT-3 ReAct episodes: score recovered from the printed running averages, against how many actions it took. Choose what to group by.');
    if (!window.RR) return GC.bad(host, 'realruns.js is missing');
    const E = window.RR.webshop, ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host); let by = 'n';
    Book.select(ctr, 'group by:', [{ value: 'n', label: 'number of actions' }, { value: 'search', label: 'number of searches' }, { value: 'think', label: 'number of thoughts' }], by, function (v) { by = v; draw(); });
    function draw() {
      const keys = Array.from(new Set(E.map(function (e) { return e[by]; }))).sort(function (a, b) { return a - b; });
      U.hbars(ch, keys.map(function (k) { const es = E.filter(function (e) { return e[by] === k; }), sr = es.filter(function (e) { return e.s === 1; }).length; return { label: k + ' (' + es.length + ' episodes)', value: 100 * sr / es.length, note: U.pct(sr / es.length) + ' success, mean score ' + U.f(es.reduce(function (s, e) { return s + e.s; }, 0) / es.length, 2), color: '#2f7d5b' }; }), { lw: 140, min: 0, max: 100, ticks: [0, 50, 100], rowH: 22 });
      const sc = E.reduce(function (s, e) { return s + e.s; }, 0) / E.length, sr = E.filter(function (e) { return e.s === 1; }).length;
      out.innerHTML = 'All 500: mean score <b>' + U.f(100 * sc, 1) + '</b>, success rate <b>' + U.f(100 * sr / E.length, 1) + '%</b> (' + sr + ' episodes with score 1). The README reports a success rate of 35.8 for GPT-3, which these episodes reproduce; Table 4’s 66.6 and 40.0 are PaLM-540B.';
    }
    draw();
  };

  W.gpt3Table = function (host) {
    Book.head(host, 'One method, several reported numbers', 'ReAct prompting results as given in Table 1, Table 3, Table 5 and the code’s README. Cells that disagree with another source for the same model and task are marked.');
    const P = pd(host); if (!P) return;
    const rows = [
      ['HotpotQA EM', 'PaLM-540B', P.t1[4].hq, P.t5.hq.palm, P.readme.palm.hq],
      ['HotpotQA EM', 'GPT-3', null, P.t5.hq.gpt3, P.readme.gpt3.hq],
      ['Fever acc.', 'PaLM-540B', P.t1[4].fv, null, P.readme.palm.fv],
      ['Fever acc.', 'GPT-3', null, null, P.readme.gpt3.fv],
      ['ALFWorld success', 'PaLM-540B', P.t3[2].v[6], P.t5.alf.palm, P.readme.palm.alf],
      ['ALFWorld success', 'GPT-3', null, P.t5.alf.gpt3, P.readme.gpt3.alf],
      ['WebShop SR', 'PaLM-540B', P.t4[1].sr, null, P.readme.palm.ws],
      ['WebShop SR', 'GPT-3', null, null, P.readme.gpt3.ws]
    ];
    U.table(host, ['task', 'model', 'Table 1 / 3 / 4', 'Table 5', 'README'], rows.map(function (r) {
      const v = r.slice(2).filter(function (x) { return x != null; }), diff = v.some(function (x) { return Math.abs(x - v[0]) > 0.05; });
      return [r[0], r[1]].concat(r.slice(2).map(function (x) { return x == null ? '–' : diff ? '<b style="color:' + C.red + '">' + x + '</b>' : String(x); }));
    }));
    U.note(host, 'Red = differs from another source in the same row. ALFWorld “Table 3” is the best of six prompts, rounded to 71; Table 5 gives 70.9.');
  };
})();
