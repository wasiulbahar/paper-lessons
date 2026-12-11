/* Part I widgets: agents, trials and feedback in the toy room world (toyroom.js), the toy as a policy (live probabilities),
   learning by changing numbers against learning by remembering, credit assignment, and the cost of memory in the prompt.
   RH: small helpers shared with the other widget files. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, T = window.TR;
  const RH = window.RH = {};
  RH.GOOD = '#2f855a'; RH.BADC = '#c0392b';
  RH.rooms = function () { return (window.GR && GR.rooms) ? GR.rooms.map(T.room) : []; };
  /* a room picker over the stored test rooms (the same 200 as the toy experiments), with a "new random room" button */
  RH.picker = function (ctr, cb, start) {
    const R = RH.rooms(); let i = start || 0, cur = R.length ? R[i] : T.newRoom(GC.rng(1)), seed = 1;
    const lab = el('span', { class: 'small', style: 'min-width:150px' }, ctr);
    function show() { lab.textContent = (i >= 0 ? 'test room ' + (i + 1) : 'a new random room') + ': find the ' + cur.target; }
    Book.button(ctr, 'next test room', function () { i = (i + 1) % Math.max(R.length, 1); cur = R.length ? R[i] : cur; show(); cb(cur); });
    Book.button(ctr, 'new random room', function () { i = -1; seed++; cur = T.newRoom(GC.rng(seed * 7919)); show(); cb(cur); });
    show(); return { get: function () { return cur; } };
  };
  RH.traj = function (words, room) {
    return T.steps(words).map(function (s) {
      const cls = s[1] === 'done' ? 'ok' : (s[1] === 'fail' ? 'bad' : '');
      const hit = room && s[0].indexOf('go ') === 0 && s[1].split(' ').indexOf(room.target) >= 0;
      return '&gt; ' + s[0] + '\n  <span class="' + (cls || (hit ? 'ok' : 'dim')) + '">' + s[1] + '</span>';
    }).join('\n');
  };
  RH.kindTxt = { ok: '<b class="ok">✓ success</b>', hallucination: '<b class="bad">✗ fail: took an object it had not seen</b>', inefficient: '<b class="bad">✗ fail: out of actions</b>' };
  RH.roomMap = function (host, room, seen) {
    const box = el('div', { style: 'display:grid;grid-template-columns:repeat(5,1fr);gap:4px;font:12px var(--font-mono);margin:6px 0' }, host);
    T.PLACES.forEach(function (p) {
      const s = seen && seen[p], has = room.cont[p].indexOf(room.target) >= 0;
      el('div', { html: '<b>' + p + '</b><br>' + (seen && !s ? '?' : (room.cont[p].join(' ') || '–')), style: 'border:1px solid ' + (seen && s && has ? RH.GOOD : 'var(--line)') + ';border-radius:5px;padding:3px 4px;background:' + (seen && !s ? 'var(--bg-soft,transparent)' : 'transparent') }, box);
    });
    return box;
  };

  /* ---------------- cover: the same toy with and without reflections ---------------- */
  W.heroDemo = function (host) {
    Book.head(host, 'Try, fail, reflect, try again', 'A tiny language model trained in this book (Part III) searches a room for an object, with 4 actions per trial. Left: it simply tries again. Right: after each failure it writes a short reflection, which it reads before the next trial. Same model, same room, live. Toy numbers.');
    if (!GC.has()) { GC.bad(host, 'the stored toy (toy-weights.js) is missing'); return; }
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px' }, host);
    let seed = 1;
    const pk = RH.picker(ctr, draw, 15);   // test room 16: one trial cannot solve it, and the run there is typical of the stored results (solved in trial 3)
    Book.button(ctr, 'run again', function () { seed++; draw(); });
    function col(parent, title, mode) {
      const d = el('div', null, parent); el('b', { text: title }, d);
      const run = new GC.Run(GC.model(), pk.get(), { mode: mode, seed: seed }); let html = '';
      for (let t = 0; t < 6 && !run.solved; t++) {
        const e = run.step();
        html += '<b>trial ' + e.t + '</b>\n' + RH.traj(e.traj, pk.get()) + '\n' + (e.kind === 'ok' ? '<span class="ok">✓ found it</span>' : '<span class="bad">✗ ' + (e.kind === 'hallucination' ? 'took what it had not seen' : 'out of actions') + '</span>') + (e.refl ? '\n<i>reflection: ' + e.refl.join(' ') + '</i>' : '') + '\n\n';
      }
      el('div', { class: 'traj', html: html, style: 'max-height:360px' }, d);
      el('div', { class: 'small', html: run.solved ? 'solved in trial <b>' + run.solved + '</b>' : '<b>not solved</b> in 6 trials' }, d);
    }
    function draw() { out.innerHTML = ''; col(out, 'Retry, no memory', 'none'); col(out, 'Reflexion: reflections kept in memory', 'reflexion'); }
    draw();
  };

  /* ---------------- you play the room ---------------- */
  W.playRoom = function (host) {
    Book.head(host, 'You are the agent', 'Find the object in at most 4 actions. The room stays the same between trials. After a failed trial, write yourself a note: it stays on screen for the next trial, like a reflection in memory.');
    const ctr = el('div', { class: 'controls' }, host), acts = el('div', { class: 'controls' }, host), log = el('div', { class: 'traj' }, host), out = U.out(host);
    const notesBox = el('div', null, host); el('div', { class: 'small', text: 'Your notes (your long-term memory):' }, notesBox);
    const notes = el('textarea', { rows: 3, style: 'width:100%;font:13px var(--font-mono)', 'aria-label': 'your notes' }, notesBox);
    let room, tr, trial, seen;
    const pk = RH.picker(ctr, reset, 5);
    Book.button(ctr, 'show the room', function () { const d = el('div', null, null); RH.roomMap(d, room, null); out.innerHTML = 'The whole room (the ' + room.target + ' is in ' + room.loc + '):'; out.appendChild(d); });
    function reset() { room = pk.get(); trial = 0; notes.value = ''; seen = {}; next(); }
    function next() { trial++; tr = new T.Trial(room); log.innerHTML = '<b>trial ' + trial + '</b>: find the ' + room.target + '. You have ' + T.MAXACT + ' actions.\n'; draw(); }
    function draw() {
      acts.innerHTML = '';
      if (!tr.over()) {
        T.PLACES.forEach(function (p) { Book.button(acts, 'go ' + p, function () { act(['go', p]); }); });
        Book.button(acts, 'take ' + room.target, function () { act(['take', room.target]); });
      } else if (!tr.ok) Book.button(acts, 'start trial ' + (trial + 1), next);
      out.innerHTML = tr.ok ? '<b class="ok">✓ found in trial ' + trial + '.</b> The toy, with its own reflections, solves this room in trial ' + (window.GR && GR.rooms ? '…' : '?') : (tr.over() ? '<b class="bad">✗ out of actions.</b> Write a note, then start the next trial.' : (T.MAXACT - tr.n) + ' actions left.');
      if (tr.ok && window.GR && GR.exp && GR.exp.m64) { const i = RH.rooms().findIndex(function (r) { return r === room; }); out.innerHTML = '<b class="ok">✓ found in trial ' + trial + '.</b>'; }
    }
    function act(a) { const o = tr.act(a); if (a[0] === 'go') seen[a[1]] = 1; log.innerHTML += '&gt; ' + a.join(' ') + '\n  ' + (o[0] === 'done' ? '<span class="ok">done</span>' : o[0] === 'fail' ? '<span class="bad">nothing happens: you are not next to a ' + room.target + '</span>' : o.join(' ')) + '\n'; draw(); }
    reset();
  };

  /* ---------------- the toy as a policy ---------------- */
  W.policyDemo = function (host) {
    Book.head(host, 'A language model as a policy', 'The probability the toy gives each place as its first move, computed live: π(action | prompt). Tick places to put a reflection “checked … no ' + 'object” in its memory and watch the probabilities move. Temperature reshapes the same numbers before sampling.');
    if (!GC.has()) { GC.bad(host, 'the stored toy (toy-weights.js) is missing'); return; }
    const ctr = el('div', { class: 'controls' }, host), boxes = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host);
    let tgt = 'key', Tm = 1, sel = {};
    Book.select(ctr, 'find the', T.OBJS.map(function (o) { return { value: o, label: o }; }), tgt, function (v) { tgt = v; draw(); });
    Book.slider(ctr, 'temperature', 0.2, 2, 0.1, Tm, function (v) { Tm = +v; draw(); }, function (v) { return (+v).toFixed(1); });
    T.PLACES.forEach(function (p) { const l = el('label', { class: 'small', style: 'margin-right:6px' }, boxes); const c = el('input', { type: 'checkbox' }, l); l.appendChild(document.createTextNode(' ' + p)); c.addEventListener('change', function () { sel[p] = c.checked; draw(); }); });
    function draw() {
      const ck = T.PLACES.filter(function (p) { return sel[p]; }), mem = ck.length ? ['checked'].concat(ck, ['no', tgt, ';']) : [];
      const pr = T.actPrompt(tgt, mem).concat(['go']), d = new GC.Dec(GC.model()); let lp; pr.forEach(function (w) { lp = d.feed(T.ID[w]); });
      const raw = T.PLACES.map(function (p) { return lp[T.ID[p]] / Tm; }), mx = Math.max.apply(null, raw), ex = raw.map(function (x) { return Math.exp(x - mx); }), s = ex.reduce(function (a, b) { return a + b; });
      U.hbars(ch, T.PLACES.map(function (p, i) { return { label: p, value: 100 * ex[i] / s, note: U.f(100 * ex[i] / s, 1) + '%', color: sel[p] ? C.grey : (T.PRIOR[tgt].indexOf(p) < 3 ? C.blue : C.teal) }; }), { lw: 80, max: 100, ticks: [0, 25, 50, 75, 100], tickFmt: function (t) { return t + '%'; } });
      out.innerHTML = 'Prompt: <code>' + U.esc(pr.join(' ')) + '</code> · next word restricted to the 10 places. Blue: the 3 places the training data names most likely for a ' + tgt + ' (' + T.PRIOR[tgt].slice(0, 3).join(', ') + '). Grey: places your memory says are empty.';
    }
    draw();
  };

  /* ---------------- learning by weights vs learning by memory ---------------- */
  W.rlDemo = function (host) {
    Book.head(host, 'Two ways to learn from trial and error', 'One room, repeated trials, a binary reward (found it or not). Blue: a policy whose numbers are nudged after every trial by the REINFORCE rule (classic reinforcement learning). Orange: an agent that only remembers which places were empty (what a reflection says). Grey: retrying with no learning. Mean over 300 random rooms, simulated here.');
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host); let lr = 1, N = 20, h = null;
    Book.slider(ctr, 'learning rate', 0.1, 5, 0.1, lr, function (v) { lr = +v; go(); }, function (v) { return (+v).toFixed(1); });
    function go() {
      if (h) h.stop(); const R = 300, rand = GC.rng(5), sums = { w: new Array(N).fill(0), m: new Array(N).fill(0), n: new Array(N).fill(0) }; let k = 0;
      h = U.run(function () {
        if (k >= R) return false;
        const room = T.newRoom(rand), pr = T.PRIOR[room.target];
        // policy: softmax over places for each of 3 visits (without repeats); start from the common-sense order
        const th = pr.map(function (p, i) { return -0.5 * i; });
        const sample = function (theta, avoid) {
          const vis = [], logs = [];
          for (let s = 0; s < 3; s++) {
            const z = theta.map(function (x, i) { return avoid[i] || vis.indexOf(i) >= 0 ? -Infinity : x; }), mx = Math.max.apply(null, z), e = z.map(function (x) { return Math.exp(x - mx); }), S = e.reduce(function (a, b) { return a + b; });
            let u = rand() * S, j = 0; while (u > e[j] && j < e.length - 1) { u -= e[j]; j++; }
            vis.push(j); logs.push(e.map(function (x) { return x / S; }));
          }
          return { vis: vis, probs: logs, ok: vis.some(function (j) { return pr[j] === room.loc; }) };
        };
        let solvedW = false, solvedM = false, solvedN = false; const empty = pr.map(function () { return false; }), base = { v: 0.5 };
        for (let t = 0; t < N; t++) {
          if (!solvedW) { const s = sample(th, pr.map(function () { return false; })); if (s.ok) solvedW = true; else { const adv = 0 - base.v; s.vis.forEach(function (j, q) { s.probs[q].forEach(function (pj, i) { th[i] += lr * adv * ((i === j ? 1 : 0) - pj); }); }); base.v = 0.9 * base.v; } }
          if (!solvedM) { const s = sample(pr.map(function (p, i) { return -0.5 * i; }), empty); if (s.ok) solvedM = true; else s.vis.forEach(function (j) { empty[j] = true; }); }
          if (!solvedN) { const s = sample(pr.map(function (p, i) { return -0.5 * i; }), pr.map(function () { return false; })); if (s.ok) solvedN = true; }
          sums.w[t] += solvedW; sums.m[t] += solvedM; sums.n[t] += solvedN;
        }
        k++; return true;
      }, function () {
        if (!k) return; const f = function (a) { return a.map(function (v, t) { return [t + 1, 100 * v / k]; }); };
        U.lines(ch, [{ name: 'REINFORCE on this room', color: C.blue, points: f(sums.w) }, { name: 'remember empty places', color: C.orange, points: f(sums.m) }, { name: 'retry, no learning', color: C.grey, points: f(sums.n) }], { xlabel: 'trial', ylabel: '% of rooms solved', ymin: 0, ymax: 100, xticks: [1, 5, 10, 15, 20], height: 230 });
        out.innerHTML = 'After 5 trials: remembering ' + U.f(100 * sums.m[4] / k, 0) + '%, REINFORCE ' + U.f(100 * sums.w[4] / k, 0) + '%, retry ' + U.f(100 * sums.n[4] / k, 0) + '% (' + k + ' rooms). A failed trial gives REINFORCE one number, 0, shared by all three visits; the memory agent learns which places to skip.';
      });
    }
    go();
  };

  /* ---------------- credit assignment ---------------- */
  W.creditDemo = function (host) {
    Book.head(host, 'Who gets the blame?', 'A failed trajectory of the toy. With a scalar reward, the REINFORCE update gives every action the same signal: the reward minus a baseline, here 0 − 0.5. A reflection names what went wrong. Pick an example.');
    const ctr = el('div', { class: 'controls' }, host), tab = el('div', null, host), out = U.out(host); let seed = 3;
    Book.button(ctr, 'another failed trial', function () { seed++; draw(); });
    function draw() {
      const rand = GC.rng(seed * 31); let room, tr;
      do { room = T.newRoom(rand); tr = T.scripted(rand, room, []); } while (tr.ok);
      const st = T.steps(tr.words); tab.innerHTML = '';
      U.table(tab, ['step', 'action', 'observation', 'REINFORCE signal'], st.map(function (s, i) { return [String(i + 1), s[0], s[1], '0 − 0.5 = −0.5']; }));
      out.innerHTML = 'Reward: <b>0</b> (the ' + room.target + ' was in ' + room.loc + '). Reflection: <i>' + T.reflection(room.target, tr.words).join(' ') + '</i>. The number says “something here was bad”; the sentence says which places to skip' + (tr.badTake ? ', and that taking an unseen object was a mistake' : '') + '.';
    }
    draw();
  };

  /* ---------------- memory costs prompt space ---------------- */
  W.contextBudget = function (host) {
    Book.head(host, 'Memory takes room in the prompt', 'The real ALFWorld reflections from the released run (alfworld_runs/root/reflexion_run_logs): how many words the reflections in the prompt add, if the last Ω are kept, for the environments that failed most often.');
    const R = window.RR && RR.alf; if (!R) { GC.bad(host, 'the released runs (realruns.js) are missing'); return; }
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host); let om = 3;
    Book.slider(ctr, 'Ω (reflections kept)', 1, 14, 1, om, function (v) { om = +v; draw(); });
    function draw() {
      const M = R.mem.filter(function (m) { return m.length >= 5; }), wc = function (s) { return s.split(/\s+/).length; };
      const pts = []; for (let t = 1; t <= 14; t++) { const v = M.filter(function (m) { return m.length >= t; }).map(function (m) { return m.slice(0, t).slice(-om).reduce(function (a, s) { return a + wc(s); }, 0); }); if (v.length) pts.push([t, v.reduce(function (a, b) { return a + b; }) / v.length]); }
      const all = []; for (let t = 1; t <= 14; t++) { const v = M.filter(function (m) { return m.length >= t; }).map(function (m) { return m.slice(0, t).reduce(function (a, s) { return a + wc(s); }, 0); }); if (v.length) all.push([t, v.reduce(function (a, b) { return a + b; }) / v.length]); }
      U.lines(ch, [{ name: 'keep the last Ω', color: C.blue, points: pts }, { name: 'keep everything', color: C.grey, points: all, dash: true }], { xlabel: 'failed trials so far', ylabel: 'words of reflection in the prompt', ymin: 0, xticks: [1, 4, 7, 10, 13], height: 220 });
      const avg = R.mem.flat().map(wc); out.innerHTML = M.length + ' environments failed 5 or more times. A reflection averages ' + U.f(avg.reduce(function (a, b) { return a + b; }) / avg.length, 0) + ' words. The paper keeps Ω = 3 for ALFWorld and HotpotQA and 1 for programming; the code passes memory[-3:].';
    }
    draw();
  };
})();
