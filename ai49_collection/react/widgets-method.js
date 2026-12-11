/* Part II widgets: the method. They compute on the released prompts (realprompts.js) and on numbers stated in the paper. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, RH = window.RH;

  // ---------- baselines by deletion ----------
  RH.derive = function (ex, target) {  // one ReAct exemplar → the same exemplar in another format
    const L = ex.split('\n');
    if (target === 'Act') return L.filter(function (l) { return !/^Thought/.test(l); }).join('\n').trim();
    if (target === 'Standard') { const m = ex.match(/Finish\[(.*)\]/); return L[0] + '\nAnswer: ' + (m ? m[1] : ''); }
    return [L[0]].concat(L.filter(function (l) { return /^Thought/.test(l); })).join('\n');  // CoT: keep the thoughts
  };
  RH.words = function (s) { return s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean); };
  W.ablate = function (host) {
    Book.head(host, 'Delete, then compare', 'The widget deletes lines from the released ReAct exemplars and compares the result with the released prompt for that method, exemplar by exemplar.');
    const RP = window.RP; if (!RP) return GC.bad(host, 'realprompts.js is missing');
    const ctr = el('div', { class: 'controls' }, host), tab = el('div', null, host), side = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px' }, host), note = U.out(host);
    let task = 'hq', meth = 'Act', k = 0;
    Book.select(ctr, 'task:', [{ value: 'hq', label: 'HotpotQA' }, { value: 'fv', label: 'Fever' }], task, function (v) { task = v; k = 0; draw(); });
    Book.select(ctr, 'delete to get:', [{ value: 'Act', label: 'Act (delete thoughts)' }, { value: 'Standard', label: 'Standard (keep question + answer)' }, { value: 'CoT', label: 'CoT (delete actions and observations)' }], meth, function (v) { meth = v; draw(); });
    function draw() {
      const R = RH.exemplars(RP[task].ReAct, task), T = RH.exemplars(RP[task][meth], task); tab.innerHTML = ''; side.innerHTML = '';
      const rows = R.map(function (r, i) {
        const d = RH.derive(r, meth), t = (T[i] || '').trim(), same = d === t;
        let how;
        if (same) how = '<b style="color:' + C.green + '">identical</b>';
        else if (meth === 'CoT') { const a = RH.words(t), b = {}; RH.words(d).forEach(function (w) { b[w] = 1; }); const sh = a.filter(function (w) { return b[w]; }).length / a.length; how = 'rewritten: ' + U.pct(sh) + ' of the released CoT words occur in the ReAct thoughts; ' + RH.words(d).length + ' → ' + a.length + ' words'; }
        else { const dl = d.split('\n'), tl = t.split('\n'), diff = []; dl.forEach(function (l, j) { if (l !== tl[j]) diff.push('“' + U.esc(l.slice(-24)) + '” vs “' + U.esc((tl[j] || '').slice(-24)) + '”'); }); how = 'differs: ' + diff.join('; '); }
        return ['<a href="#" data-i="' + i + '">' + (i + 1) + '</a>', U.esc(r.split('\n')[0].slice(0, 70)) + '…', how];
      });
      U.table(tab, ['#', 'exemplar', 'deleted ReAct vs released ' + meth], rows);
      tab.querySelectorAll('a[data-i]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); k = +a.dataset.i; draw(); }); });
      const b1 = el('div', null, side), b2 = el('div', null, side);
      el('b', { text: 'ReAct exemplar ' + (k + 1) + ' after deletion' }, b1); el('div', { class: 'traj', text: RH.derive(R[k], meth) }, b1);
      el('b', { text: 'released ' + meth + ' exemplar ' + (k + 1) }, b2); el('div', { class: 'traj', text: (T[k] || '').trim() }, b2);
      const same = R.filter(function (r, i) { return RH.derive(r, meth) === (T[i] || '').trim(); }).length;
      note.innerHTML = same + ' of ' + R.length + ' exemplars match exactly. Click a number to compare one exemplar side by side.';
    }
    draw();
  };

  // ---------- kinds of thought ----------
  const KINDS = [
    ['decompose / plan', /\b(I need to|I should|need to search|then find|find (if|the|their|out))\b/i],
    ['extract a fact', /\b(is a|was a|was started|is an|says|mention|does not|doesn't|only|has |had |was born|were)\b/i],
    ['compare / arithmetic', /(<|>|\b\d{3,4}\b.*\b\d{3,4}\b|\bsame\b|\bnot\b.*\bso\b)/i],
    ['handle a failure / reformulate', /\b(instead|not found|could not|cannot find|maybe|not sure)\b/i],
    ['conclude', /\b(so the answer|so the claim|the answer is|so .* (first|same|yes|no))\b/i]
  ];
  W.thoughtKinds = function (host) {
    Book.head(host, 'What the thoughts in the real prompts do', 'Every thought in the released HotpotQA and Fever ReAct prompts, matched against the book’s keyword rules. Click a kind to list its thoughts.');
    const RP = window.RP; if (!RP) return GC.bad(host, 'realprompts.js is missing');
    const th = [];
    ['hq', 'fv'].forEach(function (t) { RP[t].ReAct.split('\n').forEach(function (l) { const m = l.match(/^Thought \d+: (.*)$/); if (m) th.push({ t: t, s: m[1] }); }); });
    const tags = th.map(function (x) { return KINDS.filter(function (k) { return k[1].test(x.s); }).map(function (k) { return k[0]; }); });
    const bars = el('div', null, host), list = el('div', { class: 'traj', style: 'max-height:260px' }, host), note = U.out(host);
    let pick = KINDS[0][0];
    function draw() {
      U.hbars(bars, KINDS.map(function (k, i) { const n = tags.filter(function (t) { return t.indexOf(k[0]) >= 0; }).length; return { label: k[0], value: n, note: n + ' of ' + th.length, color: k[0] === pick ? C.green : U.rgba('#2f7d5b', 0.45) }; }), { lw: 200, max: th.length });
      bars.querySelectorAll('text').forEach(function (t) { const k = KINDS.find(function (x) { return x[0] === t.textContent; }); if (k) { t.style.cursor = 'pointer'; t.addEventListener('click', function () { pick = k[0]; draw(); }); } });
      list.innerHTML = ''; th.forEach(function (x, i) { if (tags[i].indexOf(pick) >= 0) el('div', { text: (x.t === 'hq' ? 'HotpotQA: ' : 'Fever: ') + x.s }, list); });
      const none = tags.filter(function (t) { return !t.length; }).length, multi = tags.filter(function (t) { return t.length > 1; }).length;
      note.innerHTML = th.length + ' thoughts in 9 exemplars (' + th.filter(function (x) { return x.t === 'hq'; }).length + ' HotpotQA, ' + th.filter(function (x) { return x.t === 'fv'; }).length + ' Fever); ' + multi + ' match more than one kind, ' + none + ' match none. Rules (case-insensitive): ' + KINDS.map(function (k) { return '<i>' + k[0] + '</i> <code>' + U.esc(String(k[1]).slice(1, 60)) + '…</code>'; }).join('; ') + '.';
    }
    draw();
  };

  // ---------- the back-off rules ----------
  W.voteRule = function (host) {
    Book.head(host, 'Which method answers?', 'Set how many CoT samples were drawn, how many voted for the most common answer, and how many steps ReAct needed. The widget applies both rules of §3.2.');
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host), viz = el('div', null, host);
    let n = 21, top = 9, steps = 4, lim = 7;
    const s1 = Book.slider(ctr, 'samples n', 1, 41, 1, n, function (v) { n = v; if (top > n) { top = n; s2.value = n; } s2.max = n; draw(); });
    const s2 = Book.slider(ctr, 'votes for the top answer', 1, 21, 1, top, function (v) { top = Math.min(v, n); draw(); });
    Book.slider(ctr, 'ReAct steps needed (8 = never finished)', 1, 8, 1, steps, function (v) { steps = v; draw(); });
    Book.select(ctr, 'task:', [{ value: 7, label: 'HotpotQA (limit 7)' }, { value: 5, label: 'Fever (limit 5)' }], lim, function (v) { lim = +v; draw(); });
    function draw() {
      const conf = top >= n / 2, fin = steps <= lim; viz.innerHTML = '';
      const s = U.svg(viz, 640, 60, 360), w = 600 / n;
      for (let i = 0; i < n; i++) U.box(s, 20 + i * w, 14, w - 2, 26, { fill: i < top ? C.green : 'var(--line)', r: 2 });
      const x = 20 + 600 * 0.5; s.appendChild(Book.svg('line', { x1: x, x2: x, y1: 6, y2: 50, stroke: C.red, 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
      U.text(s, x, 58, 'n/2 = ' + U.f(n / 2, 1), { s: 11, c: C.red });
      out.innerHTML = '<b>CoT-SC → ReAct</b>: the top answer has ' + top + ' of ' + n + ' votes, ' + (conf ? 'at least' : 'fewer than') + ' n/2 = ' + U.f(n / 2, 1) + ' → ' + (conf ? 'answer with the <b>CoT-SC majority</b>.' : '<b>back off to ReAct</b>.') +
        '<br><b>ReAct → CoT-SC</b>: ReAct ' + (steps > 7 ? 'never finished' : 'needed ' + steps + ' step' + (steps > 1 ? 's' : '')) + ', limit ' + lim + ' → ' + (fin ? 'answer with <b>ReAct</b>.' : '<b>back off to CoT-SC</b> (majority of the samples).');
    }
    draw();
  };

  // ---------- finetuning arithmetic ----------
  W.ftBudget = function (host) {
    Book.head(host, 'How much does finetuning show the model?', 'Steps × batch = training examples seen. Divided by the 3,000 bootstrapped trajectories, it says how many times each one is seen (App. B.1).');
    const S = window.PD && window.PD.setup.ft; if (!S) return GC.bad(host, 'paper-data.js is missing');
    const out = el('div', null, host);
    const rows = [['PaLM-8B', 'ReAct / Act', S.steps8.ra], ['PaLM-8B', 'Standard / CoT', S.steps8.std], ['PaLM-62B', 'ReAct / Act', S.steps62.ra], ['PaLM-62B', 'Standard / CoT', S.steps62.std]];
    U.table(out, ['model', 'method', 'steps', 'examples seen (× ' + S.batch + ')', 'passes over ' + U.int(S.traj)], rows.map(function (r) { const n = r[2] * S.batch; return [r[0], r[1], U.int(r[2]), U.int(n), U.f(n / S.traj, 1)]; }));
    U.note(host, 'Computed from the paper’s numbers. Trajectories are not all the same length, so “passes” counts trajectories, not tokens. Standard and CoT were stopped earlier because they “degrade soon after finetuning”.');
  };

  // ---------- ALFWorld prompts ----------
  W.alfPrompts = function (host) {
    Book.head(host, 'Sparse thoughts in the ALFWorld prompts', 'Counts over the 36 released ALFWorld trajectories (3 per task type, ReAct and Act versions). Below, the “clean” prompt the paper prints in App. C.4.');
    const RP = window.RP; if (!RP || !RP.alf) return GC.bad(host, 'realprompts.js is missing');
    const types = ['put', 'clean', 'heat', 'cool', 'examine', 'puttwo'], tab = el('div', null, host), ctr = el('div', { class: 'controls' }, host), box = el('div', { class: 'traj', style: 'max-height:300px' }, host);
    const rows = types.map(function (t) {
      let ra = 0, th = 0, ac = 0, ok = 0;
      [0, 1, 2].forEach(function (i) { const r = RP.alf['react_' + t + '_' + i], a = RP.alf['act_' + t + '_' + i]; if (!r || !a) return; ra += r.actions; th += r.thoughts; ac += a.actions; ok += (r.actions - r.thoughts === a.actions); });
      return [t, U.int(ra), U.int(th), U.pct(th / ra), U.int(ac), ok + ' of 3'];
    });
    U.table(tab, ['task type', 'ReAct lines (actions + thoughts)', 'thoughts', 'share thoughts', 'Act actions', 'Act = ReAct − thoughts'], rows);
    let which = 'react_clean_1';
    Book.select(ctr, 'show:', [{ value: 'react_clean_1', label: 'ReAct, clean task' }, { value: 'act_clean_1', label: 'Act, clean task' }], which, function (v) { which = v; box.textContent = RP.alfText[v]; });
    box.textContent = RP.alfText[which];
  };
})();
