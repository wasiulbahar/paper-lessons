/* Part III widgets: the toy. Training texts and curves, the experiments of _work/rexp.py (toy-results.js, GR.exp) and live runs of
   the stored toys in the page (GC). Every number here is a toy number. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, T = window.TR, RH = window.RH;
  const MODES = [['none', 'retry, no memory', C.grey], ['epm', 'last trajectory (EPM)', C.orange], ['reflexion', 'Reflexion: its own reflections', C.blue], ['script', 'Reflexion with perfect reflections', C.teal]];
  const pct = function (x) { return +(100 * x).toFixed(1) + '%'; };   // one decimal: 99.5% must not print as 100%
  const ok = function (host) { if (!window.GR || !GR.exp || !GR.exp.m64) { GC.bad(host, 'the toy results (toy-results.js) are missing'); return false; } return true; };
  const pts = function (a) { return a.map(function (v, t) { return [t + 1, 100 * v]; }); };
  const modelSel = function (ctr, cb) { let m = 'm64'; Book.select(ctr, 'toy', [{ value: 'm64', label: 'm64 (main)' }, { value: 's32', label: 's32 (small)' }], m, function (v) { m = v; cb(m); }); return function () { return m; }; };

  /* ---------------- the training texts ---------------- */
  W.toyText = function (host) {
    Book.head(host, 'What the toy reads and writes', 'Training texts made by the scripted agent (toyroom.js, the same rules as _work/rx.py). Bold: the words the toy is trained to write. Everything else is the prompt or the room’s answer.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'traj' }, host); let seed = 1, kind = 'act';
    Book.select(ctr, 'text', [{ value: 'act', label: 'actor, no memory' }, { value: 'mem', label: 'actor, reflections in memory' }, { value: 'epm', label: 'actor, last trajectory in memory' }, { value: 'refl', label: 'self-reflection' }], kind, function (v) { kind = v; draw(); });
    Book.button(ctr, 'another', function () { seed++; draw(); });
    function draw() {
      const r = GC.rng(seed * 101), room = T.newRoom(r); let mem = [], refl = [], last = [];
      const nfail = kind === 'act' ? 0 : 1 + Math.floor(r() * 2);
      for (let i = 0; i < nfail; i++) { const tr = T.scripted(r, room, kind === 'epm' ? T.memWords('epm', [], last) : T.memWords('reflexion', refl, null)); if (tr.ok) break; refl.push(T.reflection(room.target, tr.words)); last = tr.words; }
      mem = kind === 'epm' ? T.memWords('epm', [], last) : (kind === 'act' ? [] : T.memWords('reflexion', refl, null));
      const B = function (w) { return '<b>' + U.esc(w.join(' ')) + '</b>'; };
      if (kind === 'refl') {
        let tr = T.scripted(r, room, []); for (let k = 0; k < 30 && tr.ok; k++) tr = T.scripted(r, room, []);   // reflections are written only on failures
        if (tr.ok) { out.innerHTML = 'The scripted agent kept succeeding in this room, so there is nothing to reflect on. Press “another”.'; return; }
        out.innerHTML = U.esc(T.reflPrompt(room.target, tr.words).join(' ')) + ' ' + B(T.reflection(room.target, tr.words).concat(['END']));
      } else {
        const tr = T.scripted(r, room, mem), st = T.steps(tr.words);
        out.innerHTML = U.esc(T.actPrompt(room.target, mem).join(' ')) + ' ' + st.map(function (s) { return B(s[0].split(' ').concat(['>'])) + ' ' + U.esc(s[1]) + ' .'; }).join(' ');
      }
      out.innerHTML += '\n\n<span class="dim">The ' + room.target + ' is in ' + room.loc + ', the ' + (room.rank + 1) + (room.rank === 0 ? 'st' : room.rank === 1 ? 'nd' : room.rank === 2 ? 'rd' : 'th') + ' most likely place for it.</span>';
    }
    draw();
  };

  /* ---------------- training curves ---------------- */
  W.toyTrain = function (host) {
    Book.head(host, 'Training the two toys', 'Measured during training (_work/rtrain.py) on 100 fixed rooms: success in trial 1, success within 4 trials with the toy’s own reflections, and the share of its reflections that equal the true one exactly. Toy numbers.');
    if (!ok(host)) return;
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host); let k = 't4';
    Book.select(ctr, 'measure', [{ value: 't1', label: 'solved in trial 1' }, { value: 't4', label: 'solved within 4 trials (Reflexion)' }, { value: 'refl', label: 'reflections exactly right' }, { value: 'loss', label: 'training loss' }], k, function (v) { k = v; draw(); });
    function draw() {
      const S = ['m64', 's32'].map(function (n, i) { const L = GR.runs[n].log; return { name: n + ' (' + GR.runs[n].params.toLocaleString() + ' weights)', color: i ? C.orange : C.blue, points: L.map(function (e) { return [e.docs / 1000, k === 'loss' ? e.loss : 100 * e[k]]; }) }; });
      U.lines(ch, S, { xlabel: 'training texts seen (thousands)', ylabel: k === 'loss' ? 'loss' : '%', ymin: k === 'loss' ? undefined : 0, ymax: k === 'loss' ? undefined : 100, height: 220 });
      out.innerHTML = 'm64 trained for ' + Math.round(GR.runs.m64.time / 60) + ' minutes on ' + GR.runs.m64.docs.toLocaleString() + ' texts, s32 for ' + Math.round(GR.runs.s32.time / 60) + ' minutes, on one laptop CPU.';
    }
    draw();
  };

  /* ---------------- Figure 3(a) on the toy ---------------- */
  W.toyCurves = function (host) {
    Book.head(host, 'The toy’s learning curves', 'Share of the ' + ((window.GR && GR.rooms) ? GR.rooms.length : 200) + ' test rooms solved by each trial, for four kinds of memory (_work/rexp.py, actor at temperature 0.7). The toy’s version of the paper’s Figure 3(a). Toy numbers.');
    if (!ok(host)) return;
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host), m = modelSel(ctr, draw);
    function draw() {
      const E = GR.exp[m()];
      U.lines(ch, MODES.map(function (x) { return { name: x[1], color: x[2], points: pts(E[x[0]].cum), dash: x[0] === 'script' }; }), { xlabel: 'trial', ylabel: '% of rooms solved', ymin: 40, ymax: 100, xticks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], height: 240 });
      out.innerHTML = MODES.map(function (x) { return x[1] + ': ' + pct(E[x[0]].cum[0]) + ' → ' + pct(E[x[0]].cum[9]); }).join(' · ');
    }
    draw();
  };

  /* ---------------- Figure 3(b) on the toy ---------------- */
  W.toyKinds = function (host) {
    Book.head(host, 'Why the failures fail', 'Of all test rooms, the share whose trial t failed by hallucination (took an object it had not seen) or by running out of actions. The paper’s Figure 3(b), on the toy. Toy numbers.');
    if (!ok(host)) return;
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host), m = modelSel(ctr, draw); let k = 'hal';
    Book.select(ctr, 'failure', [{ value: 'hal', label: 'hallucination' }, { value: 'ine', label: 'out of actions' }], k, function (v) { k = v; draw(); });
    function draw() {
      const E = GR.exp[m()];
      U.lines(ch, MODES.slice(0, 3).map(function (x) { return { name: x[1], color: x[2], points: pts(E[x[0]][k]) }; }), { xlabel: 'trial', ylabel: '% of rooms', ymin: 0, xticks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], height: 220 });
      out.innerHTML = (k === 'hal' ? 'Hallucination' : 'Running out of actions') + ' at trial 10: retry ' + pct(E.none[k][9]) + ', EPM ' + pct(E.epm[k][9]) + ', Reflexion ' + pct(E.reflexion[k][9]) + '.';
    }
    draw();
  };

  /* ---------------- the toy's reflections ---------------- */
  W.toyRefl = function (host) {
    Book.head(host, 'How good are the toy’s reflections?', 'Each reflection the toy wrote during the Reflexion run, compared with the true reflection of the same trajectory (toyroom.js TR.reflection). Browse real logs from the experiment. Toy numbers.');
    if (!ok(host)) return;
    const ctr = el('div', { class: 'controls' }, host), sum = U.out(host), out = el('div', null, host), m = modelSel(ctr, function () { i = 0; draw(); }); let i = 0;
    Book.button(ctr, 'next room', function () { i++; draw(); });
    function draw() {
      const E = GR.exp[m()], S = E.show.filter(function (s) { return s.log.length > 1; }), s = S[i % S.length], room = T.room(s.room);
      sum.innerHTML = m() + ': ' + pct(E.refl_exact) + ' of ' + E.refl_n + ' reflections exactly right; ' + pct(E.refl_places) + ' list the right places; ' + pct(E.refl_warn) + ' warn (or do not) exactly when they should.';
      out.innerHTML = '<div class="small">Room: find the ' + room.target + ' (in ' + room.loc + ').</div><div class="traj" style="max-height:380px">' + s.log.map(function (e, t) {
        const tru = e.refl ? T.reflection(room.target, e.traj) : null, same = tru && tru.join(' ') === e.refl.join(' ');
        return '<b>trial ' + (t + 1) + '</b>\n' + RH.traj(e.traj, room) + (e.refl ? '\ntoy wrote: <i>' + e.refl.join(' ') + '</i> ' + (same ? '<span class="ok">✓</span>' : '<span class="bad">≠ true: ' + tru.join(' ') + '</span>') : '\n<span class="ok">✓ solved</span>');
      }).join('\n\n') + '</div>';
    }
    draw();
  };

  /* ---------------- reflection vs episodic memory ---------------- */
  W.toyEpm = function (host) {
    Book.head(host, 'Reflection against the last attempt', 'The toy’s version of the paper’s EPM ablation (Figure 4c): the same toy reads either its own reflections (up to 3) or only its previous trajectory. Right: of its searches after trial 1, the share that go to a place an earlier trial already found empty (what it has forgotten). Toy numbers.');
    if (!ok(host)) return;
    const ctr = el('div', { class: 'controls' }, host), wrap = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px' }, host), a = el('div', null, wrap), b = el('div', null, wrap), out = U.out(host), m = modelSel(ctr, draw);
    function draw() {
      const E = GR.exp[m()];
      U.lines(a, [{ name: 'EPM', color: C.orange, points: pts(E.epm.cum) }, { name: 'Reflexion', color: C.blue, points: pts(E.reflexion.cum) }], { xlabel: 'trial', ylabel: '% solved', ymin: 40, ymax: 100, xticks: [1, 4, 7, 10], height: 200 });
      U.hbars(b, MODES.map(function (x) { return { label: x[0] === 'script' ? 'perfect refl.' : x[0] === 'none' ? 'no memory' : x[0] === 'epm' ? 'EPM' : 'Reflexion', value: 100 * E[x[0]].revisit, note: pct(E[x[0]].revisit), color: x[2] }; }), { lw: 100, min: 0, max: 100, ticks: [0, 50, 100], tickFmt: function (t) { return t + '%'; } });
      out.innerHTML = 'By trial 10: EPM ' + pct(E.epm.cum[9]) + ', Reflexion ' + pct(E.reflexion.cum[9]) + '. EPM keeps pace at trial 2 (' + pct(E.epm.cum[1]) + ' against ' + pct(E.reflexion.cum[1]) + '): one raw trajectory is all it needs then. Later it holds only the last trial, so it goes back to places found empty two trials ago; the reflections keep three trials’ lessons.';
    }
    draw();
  };

  /* ---------------- Ω ---------------- */
  W.toyOmega = function (host) {
    Book.head(host, 'How much memory?', 'The same toy with Ω = 1, 2 or 3 reflections in its prompt. Toy numbers.');
    if (!ok(host)) return;
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host), m = modelSel(ctr, draw);
    function draw() {
      const E = GR.exp[m()], S = [['omega1', 'Ω = 1', C.orange], ['omega2', 'Ω = 2', C.teal], ['reflexion', 'Ω = 3', C.blue]];
      U.lines(ch, S.map(function (x) { return { name: x[1], color: x[2], points: pts(E[x[0]].cum) }; }), { xlabel: 'trial', ylabel: '% solved', ymin: 40, ymax: 100, xticks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], height: 220 });
      out.innerHTML = S.map(function (x) { return x[1] + ': ' + pct(E[x[0]].cum[3]) + ' by trial 4, ' + pct(E[x[0]].cum[9]) + ' by trial 10'; }).join(' · ');
    }
    draw();
  };

  /* ---------------- the two sizes ---------------- */
  W.toySize = function (host) {
    Book.head(host, 'Small toy, big toy', 'Solved by trial 10, for each kind of memory, for both toys; and how far apart five repeated runs of the same 200 rooms land (the randomness of sampling). Toy numbers.');
    if (!ok(host)) return;
    const ch = el('div', null, host), out = U.out(host), rows = [];
    MODES.forEach(function (x) { ['m64', 's32'].forEach(function (n) { const v = GR.exp[n][x[0]].cum[9]; rows.push({ label: n + ': ' + x[1], value: 100 * v, note: pct(v), color: x[2], bold: n === 'm64' }); }); });
    U.hbars(ch, rows, { lw: 230, min: 0, max: 100, ticks: [0, 50, 100], tickFmt: function (t) { return t + '%'; } });
    const r = function (n, k) { const a = GR.exp[n].repeats[k].map(function (c) { return c[9]; }); return pct(Math.min.apply(null, a)) + '–' + pct(Math.max.apply(null, a)); };
    out.innerHTML = 'Five repeats, solved by trial 10: m64 retry ' + r('m64', 'none') + ', Reflexion ' + r('m64', 'reflexion') + '; s32 retry ' + r('s32', 'none') + ', Reflexion ' + r('s32', 'reflexion') + '.';
  };

  /* ---------------- run it yourself ---------------- */
  W.toyLive = function (host) {
    Book.head(host, 'Run the experiment yourself', 'The toy, in your browser, on the first N test rooms, for up to 8 trials. Each room runs the Reflexion loop with the actor at temperature 0.7 and greedy reflections. A new seed gives a new sample. Toy numbers.');
    if (!GC.has() || !ok(host)) { if (!GC.has()) GC.bad(host, 'the stored toy (toy-weights.js) is missing'); return; }
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host); let N = 30, mode = 'reflexion', seed = 1, h = null;
    Book.slider(ctr, 'rooms', 10, 100, 10, N, function (v) { N = +v; });
    Book.select(ctr, 'memory', MODES.map(function (x) { return { value: x[0], label: x[1] }; }), mode, function (v) { mode = v; });
    Book.button(ctr, 'run', function () { seed++; go(); });
    function go() {
      if (h) h.stop(); const R = RH.rooms().slice(0, N), solved = [], base = { none: [] }; let i = 0;
      h = U.run(function () {
        if (i >= R.length) return false;
        const run = new GC.Run(GC.model(), R[i], { mode: mode === 'script' ? 'reflexion' : mode, reflector: mode === 'script' ? 'script' : 'lm', seed: seed * 1000 + i });
        for (let t = 0; t < 8 && !run.solved; t++) run.step();
        solved.push(run.solved); i++; return true;
      }, function () {
        const cum = []; for (let t = 1; t <= 8; t++) cum.push([t, 100 * solved.filter(function (s) { return s && s <= t; }).length / Math.max(solved.length, 1)]);
        const st = GR.exp.m64[mode].cum.slice(0, 8).map(function (v, t) { return [t + 1, 100 * v]; });
        U.lines(ch, [{ name: 'this run (' + solved.length + ' rooms)', color: C.blue, points: cum }, { name: 'stored run (200 rooms)', color: C.grey, points: st, dash: true }], { xlabel: 'trial', ylabel: '% solved', ymin: 0, ymax: 100, xticks: [1, 2, 3, 4, 5, 6, 7, 8], height: 220 });
        out.innerHTML = solved.length + ' of ' + R.length + ' rooms done; solved by trial 8: ' + solved.filter(Boolean).length + '.';
      });
    }
    go();
  };
})();
