/* Part II widgets: the method. Algorithm 1 one line at a time on the toy; the three evaluators (heuristic, exact match, unit tests);
   the self-reflection prompt and real reflections; memory and Ω; the released prompts. Real text comes from realruns.js (RR) and
   realprompts.js (RP); the toy runs live (GC). */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, T = window.TR, RH = window.RH;

  /* ---------------- Algorithm 1, one line at a time ---------------- */
  W.alg1Step = function (host) {
    Book.head(host, 'Algorithm 1, one line at a time', 'The highlighted line runs when you press step. Actor, evaluator and self-reflection are the toy (actor at temperature 0.7, reflection greedy); the evaluator is the room’s reward. Toy numbers.');
    if (!GC.has()) { GC.bad(host, 'the stored toy (toy-weights.js) is missing'); return; }
    const ctr = el('div', { class: 'controls' }, host), wrap = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px' }, host);
    const code = el('div', { class: 'traj', style: 'font-size:13px' }, wrap), side = el('div', null, wrap), memBox = el('div', { class: 'traj', style: 'margin-top:6px' }, side), out = U.out(side);
    const L = ['generate τ_t using π_θ (the actor reads mem)', 'evaluate τ_t using M_e (reward 1 or 0)', 'if it passed: stop', 'generate self-reflection sr_t using M_sr', 'append sr_t to mem (keep the last Ω = 3)', 't ← t + 1, back to the top'];
    let run, line, cur, seed = 1, MAXT = 8;
    const pk = RH.picker(ctr, reset, 7);
    Book.button(ctr, 'step', step); Book.button(ctr, 'run to the end', function () { let k = 0; while (line !== -1 && k++ < 80) step(); });
    Book.button(ctr, 'reseed', function () { seed++; reset(); });
    function reset() { run = new GC.Run(GC.model(), pk.get(), { mode: 'reflexion', seed: seed }); line = 0; cur = null; out.innerHTML = 'Trial 1 is about to start. mem is empty.'; draw(); }
    function draw() {
      code.innerHTML = '<b>while not passed and t &lt; ' + MAXT + ':</b>\n' + L.map(function (s, i) { return '<span style="' + (i === line ? 'background:var(--accent-soft,#ffe9b3);font-weight:600' : '') + '">  ' + (i + 1) + '. ' + s + '</span>'; }).join('\n');
      const mem = T.memWords('reflexion', run.refl, null);
      memBox.innerHTML = '<b>mem</b> (what the actor reads):\n' + (run.refl.length ? run.refl.slice(-3).map(function (r, i) { return (run.refl.length - Math.min(3, run.refl.length) + i + 1) + '. ' + r.join(' '); }).join('\n') : '(empty)') + (run.refl.length > 3 ? '\n<span class="dim">' + (run.refl.length - 3) + ' older reflection(s) dropped</span>' : '') + '\n<span class="dim">prompt: ' + U.esc(T.actPrompt(run.room.target, mem).join(' ')) + '</span>';
    }
    function step() {
      if (line === -1) return;
      if (line === 0) {
        const o = run.o, mem = T.memWords('reflexion', run.refl, null, o.omega), r = GC.trial(run.m, run.room, mem, o.T, run.rand);
        cur = { tr: r.trial }; run.t++; out.innerHTML = '<b>trial ' + run.t + '</b>\n<div class="traj">' + RH.traj(r.trial.words, run.room) + '</div>'; line = 1;
      } else if (line === 1) { out.innerHTML += 'reward = <b>' + (cur.tr.ok ? 1 : 0) + '</b>' + (cur.tr.ok ? '' : ' (' + cur.tr.kind() + ')'); line = 2; }
      else if (line === 2) { if (cur.tr.ok) { run.solved = run.t; out.innerHTML += '<br><b class="ok">passed in trial ' + run.t + '. Done.</b>'; line = -1; } else line = 3; }
      else if (line === 3) { cur.refl = GC.reflect(run.m, run.room.target, cur.tr.words, 0).w; out.innerHTML += '<br>sr_' + run.t + ' = <i>' + cur.refl.join(' ') + '</i>'; line = 4; }
      else if (line === 4) { run.refl.push(cur.refl); line = 5; }
      else if (line === 5) { if (run.t >= MAXT) { out.innerHTML += '<br><b class="bad">max trials reached.</b>'; line = -1; } else line = 0; }
      draw();
    }
    reset();
  };

  /* ---------------- three evaluators ---------------- */
  W.evaluators = function (host) {
    Book.head(host, 'Three evaluators', 'What M_e is in each task of the paper, applied to inputs you can change. The ALFWorld heuristic and HotpotQA exact match run here as in the released code; the code tests are the released HumanEval tests the model wrote for itself.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host); let task = 'alf';
    Book.select(ctr, 'task', [{ value: 'alf', label: 'ALFWorld: a heuristic' }, { value: 'hot', label: 'HotpotQA: exact match' }, { value: 'code', label: 'Programming: its own unit tests' }], task, function (v) { task = v; draw(); });
    function norm(s) { return s.toLowerCase().replace(/[!-\/:-@[-`{-~]/g, '').replace(/\b(a|an|the)\b/g, ' ').replace(/\s+/g, ' ').trim(); }
    function draw() {
      out.innerHTML = '';
      if (task === 'alf') {
        el('div', { class: 'small', html: 'Type one action per line. The released code (<code>env_history.py</code>) stops a trial when the same action is written twice in a row; the paper describes the heuristic as the same action and response repeated more than 3 times, or more than 30 actions. Both are checked.' }, out);
        const ta = el('textarea', { rows: 7, style: 'width:100%;font:13px var(--font-mono)', 'aria-label': 'actions' }, out); ta.value = 'go to countertop 1\ntake spraybottle 1 from countertop 1\ngo to countertop 1\ngo to countertop 1\ngo to countertop 1\ngo to countertop 1';
        const o = U.out(out);
        const f = function () {
          const a = ta.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean); let code = -1, run = 1, paper = -1;
          for (let i = 1; i < a.length; i++) { if (a[i] === a[i - 1]) { if (code < 0) code = i + 1; run++; if (run > 3 && paper < 0) paper = i + 1; } else run = 1; }
          if (a.length > 30 && paper < 0) paper = 31;
          o.innerHTML = a.length + ' actions. Code rule: ' + (code > 0 ? '<b class="bad">stop at action ' + code + '</b>' : 'no stop') + '. Paper’s rule: ' + (paper > 0 ? '<b class="bad">stop at action ' + paper + '</b>' : 'no stop') + '. A stop is a failed trial: the self-reflection model is called.';
        };
        ta.addEventListener('input', f); f();
      } else if (task === 'hot') {
        el('div', { class: 'small', html: 'The agent’s answer counts only if it matches the gold answer after normalising: lower case, no punctuation, no a/an/the, single spaces (<code>hotpotqa_runs/agents.py</code> normalize_answer and EM). Answer and gold below are editable.' }, out);
        const a = el('input', { type: 'text', value: 'The novelist', style: 'width:45%', 'aria-label': 'agent answer' }, out), g = el('input', { type: 'text', value: 'novelist', style: 'width:45%;margin-left:6px', 'aria-label': 'gold answer' }, out), o = U.out(out);
        const f = function () { const x = norm(a.value), y = norm(g.value); o.innerHTML = '“' + U.esc(x) + '” vs “' + U.esc(y) + '”: ' + (x === y ? '<b class="ok">reward 1</b>' : '<b class="bad">reward 0</b>: a reflection is written. A right answer in other words (“Jonathan Craig” for “Jonny Craig”) also gets 0; the paper’s reflection prompt mentions such “phrasing discrepancy”.'); };
        a.addEventListener('input', f); g.addEventListener('input', f); f();
      } else {
        const X = window.RR && RR.prog && RR.prog.testacc_ex; if (!X) { GC.bad(out, 'the released runs (realruns.js) are missing'); return; }
        let i = 0; const c2 = el('div', { class: 'controls' }, out), o = el('div', null, out);
        Book.button(c2, 'next problem', function () { i = (i + 1) % X.length; f(); });
        const f = function () {
          const e = X[i]; o.innerHTML = '<b>' + e.id + '</b>: the tests GPT-4 wrote for itself, as stored in the released test-accuracy log (<code>programming_runs/root/testacc_humaneval_py</code>):<div class="traj">' + e.tests.map(U.esc).join('\n') + '</div>' + (e.ok ? '<span class="ok">All of them pass on the reference solution: the tests are right.</span>' : '<span class="bad">At least one fails on the reference solution: a wrong test. A wrong test can fail a right program (a false negative), and a too-weak set can pass a wrong one (a false positive).</span>') + '<div class="small">Over all 164 HumanEval problems, ' + RR.prog.testacc.solved + ' of ' + RR.prog.testacc.n + ' generated test sets pass on the reference solution.</div>';
        };
        f();
      }
    }
    draw();
  };

  /* ---------------- the reflection prompt and real reflections ---------------- */
  W.reflectPrompt = function (host) {
    Book.head(host, 'What the self-reflection model is asked', 'The released instruction for each task (verbatim, from the code at the pinned commit), and a real reflection the model wrote in the released runs.');
    if (!window.RP || !window.RR) { GC.bad(host, 'realprompts.js or realruns.js is missing'); return; }
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host); let task = 'alf', k = 0;
    Book.select(ctr, 'task', [{ value: 'alf', label: 'ALFWorld' }, { value: 'hot', label: 'HotpotQA (ReAct)' }, { value: 'code', label: 'Programming (Python)' }], task, function (v) { task = v; k = 0; draw(); });
    Book.button(ctr, 'another real reflection', function () { k++; draw(); });
    function draw() {
      let ins, src, refl, from;
      if (task === 'alf') { ins = RP.alf_query.split('Here are two examples')[0]; src = 'alfworld_runs/generate_reflections.py'; const M = RR.alf.mem.filter(function (m) { return m.length; }); const m = M[k % M.length]; refl = m[0]; from = 'ALFWorld environment ' + (RR.alf.mem.indexOf(m) + 1) + ', after trial 1'; }
      else if (task === 'hot') { ins = RP.hot.REFLECT_INSTRUCTION.split('Here are some examples')[0]; src = 'hotpotqa_runs/prompts.py'; const e = RR.hot.react_ex[k % RR.hot.react_ex.length]; refl = e.refl[e.refl.length - 1]; from = 'question: ' + e.q; }
      else { ins = RP.py.PY_SELF_REFLECTION_CHAT_INSTRUCTION; src = 'programming_runs/generators/py_generate.py'; const X = RR.prog.he_py_ex.filter(function (e) { return e.refl.length; }), e = X[k % X.length]; refl = e.refl[0]; from = e.id; }
      out.innerHTML = '<div class="small">Instruction (<code>' + src + '</code>):</div><div class="traj">' + U.esc(ins.trim()) + '</div><div class="small">A reflection it wrote (' + U.esc(from) + '):</div><div class="traj"><i>' + U.esc(refl) + '</i></div>';
    }
    draw();
  };

  /* ---------------- memory: Ω ---------------- */
  W.omegaDemo = function (host) {
    Book.head(host, 'Memory with a window of Ω', 'mem keeps only the last Ω reflections. One room the toy keeps failing; each trial adds a reflection; the actor reads the last Ω. Change Ω and watch which places stay remembered as empty. Toy numbers.');
    if (!GC.has()) { GC.bad(host, 'the stored toy (toy-weights.js) is missing'); return; }
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host); let om = 3;
    Book.slider(ctr, 'Ω', 1, 6, 1, om, function (v) { om = +v; draw(); });
    const R = RH.rooms(), room = R.filter(function (r) { return r.rank >= 7; })[0] || R[0];
    function draw() {
      const run = new GC.Run(GC.model(), room, { mode: 'reflexion', omega: om, seed: 4 }); const rows = [];
      for (let t = 0; t < 8 && !run.solved; t++) {
        const e = run.step(), sk = T.skips(e.mem, room.target);
        rows.push([String(e.t), Object.keys(sk.sk).length + ' places', T.visited(e.traj).join(', '), e.kind === 'ok' ? '✓' : '✗ ' + e.kind]);
      }
      out.innerHTML = '<div class="small">Find the ' + room.target + ' (it is in ' + room.loc + ', the ' + (room.rank + 1) + 'th most likely place).</div>'; U.table(out, ['trial', 'known empty from mem', 'places visited', 'result'], rows);
      el('div', { class: 'small', html: run.solved ? 'Solved in trial <b>' + run.solved + '</b> with Ω = ' + om + '.' : 'Not solved in 8 trials with Ω = ' + om + '.' }, out);
    }
    draw();
  };

  /* ---------------- the actor's prompt with memory, real ---------------- */
  W.realPrompts = function (host) {
    Book.head(host, 'How memory enters the actor’s prompt', 'The released code puts the reflections into the actor’s prompt with a fixed header. Real headers and real reflections.');
    if (!window.RP || !window.RR) { GC.bad(host, 'realprompts.js or realruns.js is missing'); return; }
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host); let task = 'alf';
    Book.select(ctr, 'task', [{ value: 'alf', label: 'ALFWorld' }, { value: 'hot', label: 'HotpotQA' }], task, function (v) { task = v; draw(); });
    function draw() {
      if (task === 'alf') {
        const m = RR.alf.mem.find(function (x) { return x.length >= 3; }) || [];
        out.innerHTML = '<div class="small"><code>alfworld_runs/env_history.py</code>, with memory[-3:]:</div><div class="traj">&lt;few-shot examples…&gt;\n\nYour memory for the task below:' + m.slice(-3).map(function (s, i) { return '\nTrial ' + i + ':\n' + U.esc(s); }).join('') + '\nHere is the task:\n&lt;the room and the task&gt;\n&gt;</div>';
      } else {
        const e = RR.hot.react_ex[0];
        out.innerHTML = '<div class="small"><code>hotpotqa_runs/prompts.py</code> REFLECTION_HEADER, then the reflections:</div><div class="traj">' + U.esc(RP.hot.REFLECTION_HEADER) + 'Reflections:\n' + e.refl.map(function (r) { return '- ' + U.esc(r); }).join('\n') + '\n\nQuestion: ' + U.esc(e.q) + '\nThought 1:</div>';
      }
    }
    draw();
  };

  /* ---------------- episodic memory vs reflection, real ---------------- */
  W.failWinReal = function (host) {
    Book.head(host, 'A failure, its reflection, the next try', 'Real HotpotQA questions from the released ReAct + Reflexion run (GPT-3.5 era, Wikipedia API). The trial before, the reflection written about it, the trial that then got it right.');
    const X = window.RR && RR.hot && RR.hot.react_ex; if (!X || !X.length) { GC.bad(host, 'the released runs (realruns.js) are missing'); return; }
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host); let i = 0, kind = 'react';
    Book.select(ctr, 'agent', [{ value: 'react', label: 'ReAct (search Wikipedia)' }, { value: 'cot', label: 'CoT, no context' }], kind, function (v) { kind = v; i = 0; draw(); });
    Book.button(ctr, 'next question', function () { i++; draw(); });
    function draw() {
      const L = kind === 'react' ? RR.hot.react_ex : RR.hot.cot_ex, e = L[i % L.length];
      out.innerHTML = '<b>Q:</b> ' + U.esc(e.q) + ' <span class="small">(gold: ' + U.esc(e.ans) + ')</span>' +
        '<div class="small">trial ' + (e.trial - 1) + ', failed:</div><div class="traj" style="max-height:220px">' + U.esc(e.fail) + '</div>' +
        '<div class="small">reflection:</div><div class="traj"><i>' + e.refl.map(U.esc).join('\n') + '</i></div>' +
        '<div class="small">trial ' + e.trial + ', right:</div><div class="traj" style="max-height:220px">' + U.esc(e.win) + '</div>' +
        '<div class="small">Wikipedia text in observations: CC BY-SA 3.0.</div>';
    }
    draw();
  };
})();
