/* Part III widgets: the two toy GPTs trained in this book on Game of 24 text in the paper's four prompt formats
   (_work/toy.py, ttrain.py). Stored results come from _work/texp.py (toy-results.js, window.GR); live widgets run the stored
   weights in the browser (common.js). Every number here is a toy number. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, T = window.T24, TH = window.TH;
  const MC = { m64: C.blue, s32: C.orange }, MN = { m64: 'toy m64', s32: 'toy s32' };
  function gr(host, key) { const G = window.GR; if (!G || (key && !G.exp[key])) { GC.bad(host, 'the stored toy results (toy-results.js) are missing'); return null; } return G; }
  function bits(s) { return s.split('').map(function (c) { return c === '1'; }); }
  function mean(a) { return a.reduce(function (s, x) { return s + (+x); }, 0) / a.length; }
  /* unbiased “at least one of k right” from n samples with c right: 1 − C(n−c, k)/C(n, k) */
  function passk(n, c, k) { if (n - c < k) return 1; let p = 1; for (let i = 0; i < k; i++) p *= (n - c - i) / (n - i); return 1 - p; }
  TH.passk = passk;
  function modelSel(ctr, cb, v) { return Book.select(ctr, 'toy:', [{ value: 'm64', label: 'm64 (width 64)' }, { value: 's32', label: 's32 (width 32)' }], v || 'm64', cb); }

  /* ---------------- the training text ---------------- */
  W.toyText = function (host) {
    Book.head(host, 'What the toy reads', 'One training example of each kind, made here by the same rules as the training script (toy24.js mirrors _work/toy.py). The toy is trained to predict the shaded words, the part after “:”; the prompt part is context only.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host); let seed = 3;
    const pk = TH.picker(ctr, draw, { start: 0 });
    Book.button(ctr, 'new draws', function () { seed++; draw(); });
    function words(kind, g, r) {
      if (kind === 'value') return [g.length === 4 ? T.moves(g)[Math.floor(r() * T.moves(g).length)].left : g, null];
      return [g, null];
    }
    function draw() {
      const g = pk.get(), r = GC.rng(seed); box.innerHTML = '';
      const ch = T.chains(g), ms = T.moves(g);
      const ex = [];
      if (ch.length) {
        const c = ch[Math.floor(r() * ch.length)];
        ex.push(['io', g, T.expr(g, c).split(' ')]);
        ex.push(['cot', g, c.map(function (s, i) { return (i ? [';'] : []).concat(T.stepWords(s)); }).reduce(function (a, b) { return a.concat(b); }, [])]);
      }
      const pick = ms.slice(); for (let i = pick.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = pick[i]; pick[i] = pick[j]; pick[j] = t; }
      ex.push(['propose', g, pick.slice(0, 8).map(function (s, i) { return (i ? [';'] : []).concat(T.stepWords(s)); }).reduce(function (a, b) { return a.concat(b); }, [])]);
      const vs = ms.length ? ms[Math.floor(r() * ms.length)].left : g;
      ex.push(['value', vs, [T.solv(vs) ? 'sure' : 'impossible']]);
      ex.forEach(function (e) {
        const d = el('div', { style: 'display:flex;flex-wrap:wrap;gap:3px;margin:6px 0;font:12.5px var(--font-mono)' }, box);
        T.prompt(e[0], e[1]).forEach(function (w) { el('span', { text: w, style: 'padding:1px 4px;border:1px solid var(--line);border-radius:4px' }, d); });
        e[2].concat(['END']).forEach(function (w) { el('span', { text: w, style: 'padding:1px 4px;border:1px solid var(--accent);border-radius:4px;background:var(--accent-soft)' }, d); });
      });
      out.innerHTML = ch.length ? T.chains(g).length + ' solutions exist under the toy rules; io and cot examples use one at random.' : 'No toy-rule solution, so this game would give no io or cot examples.';
      if (TH.rank(g) > 900 && TH.rank(g) <= 1000) out.innerHTML += ' <b>This is a test game: no io, cot or four-number propose example from it is ever trained on.</b>';
    }
    draw();
  };

  /* ---------------- training curves ---------------- */
  W.trainCurves = function (host) {
    Book.head(host, 'Training the two toys', 'Checks run every 20,000 examples during training (_work/ttrain.py, greedy decoding): CoT and IO success on the 100 test games, value accuracy on held-out states (half can reach 24), and the share of proposed steps that are legal.');
    const G = gr(host); if (!G) return;
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host); let n = 'm64';
    modelSel(ctr, function (v) { n = v; draw(); });
    function draw() {
      const L = G.runs[n].log, X = function (e) { return e.docs / 1000; };
      U.lines(ch, [{ name: 'CoT right (greedy)', color: C.blue, points: L.map(function (e) { return [X(e), 100 * e.cot]; }) }, { name: 'IO right (greedy)', color: C.grey, points: L.map(function (e) { return [X(e), 100 * e.io]; }) },
        { name: 'value judged right', color: C.orange, points: L.map(function (e) { return [X(e), 100 * e.value]; }) }, { name: 'proposed steps legal', color: C.teal, points: L.map(function (e) { return [X(e), 100 * e.legal]; }) }],
        { xlabel: 'training examples (thousands)', ylabel: '%', ymin: 0, ymax: 100, xticks: [0, 100, 200, 300, 400], height: 240 });
      const r = G.runs[n]; out.innerHTML = MN[n] + ': ' + U.int(r.params) + ' weights, ' + r.cfg.L + ' layers, width ' + r.cfg.H + ', ' + r.cfg.A + ' heads, ALiBi positions; ' + U.int(r.docs) + ' examples in batches of ' + r.B + ', peak learning rate ' + r.lr + ', ' + Math.round(r.time / 60) + ' minutes on a laptop CPU. Final training loss ' + U.f(r.log[r.log.length - 1].loss, 3) + '.';
    }
    draw();
  };

  /* ---------------- ask the toy ---------------- */
  W.toyAsk = function (host) {
    Book.head(host, 'Ask the toy', 'Run one prompt through a stored toy, live. Each written word shows its probability. Temperature 0 is greedy; 0.7 is the paper’s sampling temperature. The check below is exact.');
    if (!GC.has()) { GC.bad(host, 'the stored toy (toy-weights.js) is missing'); return; }
    const ctr = el('div', { class: 'controls' }, host), ctr2 = el('div', { class: 'controls' }, host), box = el('div', { class: 'traj' }, host), out = U.out(host);
    let kind = 'cot', Tm = 0.7, n = 'm64', seed = 1;
    const pk = TH.picker(ctr, draw, { testOnly: true, start: 902 });
    Book.select(ctr2, 'prompt:', ['io', 'cot', 'propose', 'value'].map(function (k) { return { value: k, label: k }; }), kind, function (v) { kind = v; draw(); });
    Book.select(ctr2, 'temperature:', [{ value: '0', label: '0 (greedy)' }, { value: '0.7', label: '0.7' }, { value: '1.2', label: '1.2' }], '0.7', function (v) { Tm = +v; draw(); });
    modelSel(ctr2, function (v) { n = v; draw(); });
    Book.button(ctr2, 'sample again', function () { seed++; draw(); });
    function draw() {
      const g = pk.get(), m = GC.model(n), p = T.prompt(kind, g), r = GC.rng(seed), o = GC.gen(m, p, Tm, r, 100);
      box.innerHTML = '<span class="dim">' + p.join(' ') + '</span> ' + o.w.map(function (w, i) { return '<span title="p = ' + U.f(o.p[i], 3) + '" style="opacity:' + (0.45 + 0.55 * o.p[i]).toFixed(2) + '">' + w + '</span>'; }).join(' ');
      if (kind === 'io') out.innerHTML = T.ioOk(g, o.w) ? '<b class="ok">✓ a correct answer</b>' : '<b class="bad">✗ not a correct answer</b>';
      else if (kind === 'cot') { const st = T.splitSteps(o.w).map(T.parse), f = T.failStep(g, st); out.innerHTML = f === 0 && st.length === 3 ? '<b class="ok">✓ three legal steps ending in 24</b>' : '<b class="bad">✗ goes wrong at step ' + f + '</b> (illegal, or leaves numbers that cannot make 24)'; }
      else if (kind === 'propose') { const st = T.splitSteps(o.w).map(T.parse); out.innerHTML = st.length + ' proposals: ' + st.filter(function (s) { return T.stepOk(g, s); }).length + ' legal, ' + st.filter(function (s) { return T.stepOk(g, s) && T.solv(s.left); }).length + ' keep 24 reachable (of ' + T.moves(g).filter(function (m) { return T.solv(m.left); }).length + ' such steps that exist).'; }
      else out.innerHTML = 'Truth: ' + (T.solv(g) ? 'these numbers <b>can</b> reach 24' : 'these numbers <b>cannot</b> reach 24') + ' (toy rules). Type 2 or 3 numbers in the box to ask about a later state.';
      out.innerHTML += ' <span class="dim">Hover a word for its probability.</span>';
    }
    draw();
  };

  /* ---------------- Table 2 on the toy ---------------- */
  W.toyTable2 = function (host) {
    Book.head(host, 'Table 2, on the toy', 'Success over the 100 test games. IO and CoT: mean of 100 samples per game at temperature 0.7. CoT-SC: majority of those 100. ToT: breadth-first with the toy proposing and judging itself, 3 value samples, the top kept state scored. Toy numbers; the paper’s GPT-4 numbers in grey.');
    const G = gr(host, 'm64_naive'); if (!G) return;
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host); let n = 'm64';
    modelSel(ctr, function (v) { n = v; draw(); });
    function draw() {
      const d = G.exp[n + '_naive'], b = G.exp[n + '_bfs'], io = d.io.map(bits), cot = d.cot.map(bits);
      const iom = mean(io.map(mean)), cotm = mean(cot.map(mean));
      const rows = [['IO prompt', 100 * iom, 7.3, C.grey], ['CoT prompt', 100 * cotm, 4.0, C.blue], ['CoT-SC (k=100)', 100 * mean(d.sc), 9.0, C.blue], ['ToT (b=1)', 100 * mean(b['1'].ok), 45, C.teal], ['ToT (b=5)', 100 * mean(b['5'].ok), 74, C.teal],
        ['IO (best of 100)', 100 * mean(io.map(function (r) { return r.some(Boolean); })), 33, C.orange], ['CoT (best of 100)', 100 * mean(cot.map(function (r) { return r.some(Boolean); })), 49, C.orange]];
      const hb = []; rows.forEach(function (r) { hb.push({ label: r[0], value: r[1], note: U.f(r[1], 1) + '%  (paper ' + r[2] + '%)', color: r[3], bold: true }); });
      U.hbars(ch, hb, { lw: 150, max: 140, ticks: [0, 25, 50, 75, 100], tickFmt: function (t) { return t + '%'; } });
      out.innerHTML = 'Toy ToT (b=5) keeps 5 states; “any of the 5 right” is ' + U.f(100 * mean(b['5'].any), 0) + '%. Orange bars are oracles: they need a checker that recognises the right sample, which no real method has.';
    }
    draw();
  };

  /* ---------------- live search ---------------- */
  W.toyBfs = function (host) {
    Book.head(host, 'Watch the toy search', 'ToT-BFS with a stored toy as both generator (propose prompt) and evaluator (value prompt, n samples), live. Each step lists the candidates by value; ▶ marks the kept ones. “live/dead” is the exact truth, which the search never sees.');
    if (!GC.has()) { GC.bad(host, 'the stored toy (toy-weights.js) is missing'); return; }
    const ctr = el('div', { class: 'controls' }, host), ctr2 = el('div', { class: 'controls' }, host), out = U.out(host), log = el('div', { class: 'traj' }, host);
    let b = 5, nv = 3, ev = 'lm', gen = 'm64', seed = 1, S;
    const pk = TH.picker(ctr, reset, { testOnly: true, start: 902 });
    Book.slider(ctr2, 'b', 1, 5, 1, b, function (v) { b = +v; reset(); });
    Book.slider(ctr2, 'value samples', 1, 5, 1, nv, function (v) { nv = +v; reset(); });
    Book.select(ctr2, 'evaluator:', [{ value: 'lm', label: 'the toy itself' }, { value: 'oracle', label: 'exact (oracle)' }, { value: 'random', label: 'random' }], ev, function (v) { ev = v; reset(); });
    modelSel(ctr2, function (v) { gen = v; reset(); });
    Book.button(ctr2, 'step', step); Book.button(ctr2, 'run all', function () { while (!S.done) step(); });
    Book.button(ctr2, 'new seed', function () { seed++; reset(); });
    function reset() { const m = GC.model(gen); S = new GC.BFS(pk.get(), { gen: m, ev: ev === 'lm' ? m : ev, b: b, n: nv, seed: seed }); log.innerHTML = 'input: ' + pk.get().join(' '); out.innerHTML = 'Press step.'; step(); }
    function step() {
      if (S.done) return; const rec = S.step(), g = S.game;
      const ord = rec.cand.map(function (_, i) { return i; }).sort(function (a, c) { return rec.cand[c].v - rec.cand[a].v || a - c; });
      log.innerHTML += '\n\n<b>step ' + S.t + '</b>: ' + rec.cand.length + ' candidates\n' + ord.slice(0, 14).map(function (i) {
        const c = rec.cand[i], s = c.steps[c.steps.length - 1], prev = c.steps.length > 1 ? c.steps[c.steps.length - 2].left : g, legal = T.stepOk(prev, s), live = legal && T.solv(s.left);
        return '<span class="' + (c.keep ? '' : 'dim') + '">' + (c.keep ? '▶ ' : '  ') + T.stepText(s) + '  V=' + U.f(c.v, 3) + (c.said && c.said.length ? ' [' + c.said.join(',') + ']' : '') + (c.dup ? ' repeat' : '') + '  ' + (!legal ? '<span class="bad">illegal</span>' : live ? '<span class="ok">live</span>' : '<span class="bad">dead</span>') + '</span>';
      }).join('\n') + (rec.cand.length > 14 ? '\n  … ' + (rec.cand.length - 14) + ' more' : '');
      log.scrollTop = log.scrollHeight;
      out.innerHTML = S.done ? (S.ok() ? '<b class="ok">✓ top state right</b>' : '<b class="bad">✗ top state wrong</b>') + ' · any kept state right: ' + (S.any() ? 'yes' : 'no') + ' · ' + S.nodes + ' states valued' : 'step ' + S.t + ' of 3 · ' + S.nodes + ' states valued so far';
    }
    reset();
  };

  /* ---------------- Figure 3(a) ---------------- */
  W.toyScale = function (host) {
    Book.head(host, 'More nodes: Figure 3(a) on the toy', 'Success against nodes visited. IO and CoT “best of k”: at least one of k samples right (k nodes; unbiased estimate from 100 samples per game). ToT: b = 1 … 5, nodes = states valued per game. CoT-SC: majority of 100, no oracle. Toy numbers.');
    const G = gr(host, 'm64_naive'); if (!G) return;
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host); let n = 'm64';
    modelSel(ctr, function (v) { n = v; draw(); });
    function draw() {
      const d = G.exp[n + '_naive'], b = G.exp[n + '_bfs'], ks = [1, 2, 3, 5, 8, 12, 20, 30, 45, 60, 80, 100];
      const curve = function (rows) { const cs = rows.map(function (r) { return r.split('').filter(function (c) { return c === '1'; }).length; }); return ks.map(function (k) { return [k, 100 * mean(cs.map(function (c) { return passk(100, c, k); }))]; }); };
      const tot = ['1', '2', '3', '4', '5'].map(function (k) { return [mean(b[k].nodes), 100 * mean(b[k].ok)]; });
      U.lines(ch, [{ name: 'IO (best of k)', color: C.grey, points: curve(d.io) }, { name: 'CoT (best of k)', color: C.blue, points: curve(d.cot) }, { name: 'ToT (b = 1…5)', color: C.teal, points: tot }, { name: 'CoT-SC, 100 samples', color: C.red, points: [[100, 100 * mean(d.sc)]] }],
        { xlabel: 'nodes visited', ylabel: '% solved', ymin: 0, ymax: 100, xticks: [0, 25, 50, 75, 100], height: 250 });
      const at = function (k) { const cs = d.cot.map(function (r) { return r.split('').filter(function (c) { return c === '1'; }).length; }); return 100 * mean(cs.map(function (c) { return passk(100, c, k); })); };
      out.innerHTML = 'At ToT’s ' + Math.round(tot[4][0]) + ' nodes (b = 5): ToT ' + U.f(tot[4][1], 0) + '%, CoT best of ' + Math.round(tot[4][0]) + ' ' + U.f(at(Math.round(tot[4][0])), 0) + '%. Unlike GPT-4, the toy’s CoT is often right (one in ' + U.f(100 / (100 * mean(d.cot.map(function (r) { return mean(bits(r)); }))), 1) + '), so best-of-k with a perfect checker wins here. ToT needs no checker; compare it with CoT-SC, which also needs none.';
    }
    draw();
  };

  /* ---------------- Figure 3(b) ---------------- */
  W.toyFail = function (host) {
    Book.head(host, 'Where chains die: Figure 3(b) on the toy', 'For each CoT sample, the first step that is illegal or leaves numbers that cannot reach 24 (exact test). For ToT (b = 5), the first step at which every kept state is illegal or dead. Toy numbers; the paper’s GPT-4 CoT figure: “around 60%” at step 1.');
    const G = gr(host, 'm64_naive'); if (!G) return;
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host); let n = 'm64';
    modelSel(ctr, function (v) { n = v; draw(); });
    function draw() {
      const fs = [].concat.apply([], G.exp[n + '_naive'].fs), share = function (k) { return Math.round(1000 * fs.filter(function (x) { return x === k; }).length / fs.length) / 10; };
      const b5 = G.exp[n + '_bfs']['5'], tf = b5.top.map(function (txt, i) {
        if (b5.ok[i]) return 0;
        const st = txt ? txt.split(' ; ').map(function (s) { return T.parse(s.split(' ')); }) : []; const f = T.failStep(TH.test()[i], st); return f || 4;
      });
      const tshare = function (k) { return 100 * tf.filter(function (x) { return x === k; }).length / tf.length; };
      Book.chart.bars(ch, [{ label: 'step 1', value: share(1), color: C.blue }, { label: 'step 2', value: share(2), color: C.blue }, { label: 'step 3', value: share(3), color: C.blue }, { label: 'right', value: share(0), color: C.blue },
        { label: 'ToT 1', value: tshare(1), color: C.teal }, { label: 'ToT 2', value: tshare(2), color: C.teal }, { label: 'ToT 3', value: tshare(3), color: C.teal }, { label: 'ToT right', value: tshare(0), color: C.teal }], { height: 220, ylabel: '% of samples / games' });
      out.innerHTML = 'CoT (blue, ' + U.int(fs.length) + ' samples): ' + U.f(share(1), 0) + '% are already lost after the first equation. ToT (teal, the top state of each of 100 games): ' + U.f(tshare(1), 0) + '% lost at step 1. The ToT bars use the top kept state only; another kept state may still be alive.';
    }
    draw();
  };

  /* ---------------- the judge ---------------- */
  W.toyJudge = function (host) {
    Book.head(host, 'How good is the toy’s judgment?', 'Greedy value answers on every distinct state one step (3 numbers) and two steps (2 numbers) into the 100 test games, against the exact truth. Then: what the propose prompt writes at each test game’s root (10 samples per game at temperature 0.7). Toy numbers.');
    const G = gr(host, 'm64_judge'); if (!G) return;
    const ctr = el('div', { class: 'controls' }, host), tab = el('div', null, host), out = U.out(host); let n = 'm64';
    modelSel(ctr, function (v) { n = v; draw(); });
    function draw() {
      const j = G.exp[n + '_judge'], rows = [];
      ['v3', 'v2'].forEach(function (k) { const c = j[k]; rows.push([k === 'v3' ? '3 numbers' : '2 numbers', U.int(c.n), c.tp + ' / ' + (c.tp + c.fn) + ' (' + U.pct(c.tp / (c.tp + c.fn)) + ')', c.tn + ' / ' + (c.tn + c.fp) + ' (' + U.pct(c.tn / (c.tn + c.fp)) + ')']); });
      tab.innerHTML = ''; U.table(tab, ['states', 'count', 'live ones called “sure”', 'dead ones called “impossible”'], rows);
      const P = j.prop, avg = function (i) { return mean(P.map(function (r) { return r[i]; })); };
      out.innerHTML = 'Root proposals: ' + U.f(avg(0), 1) + ' lines per call, ' + U.f(avg(1), 1) + ' legal, ' + U.f(avg(3), 1) + ' different; ' + U.f(avg(2), 2) + ' keep 24 reachable, of ' + U.f(avg(5), 1) + ' such steps that exist (of ' + U.f(avg(4), 1) + ' legal steps). In ' + U.pct(mean(P.map(function (r) { return r[2] > 0; }))) + ' of calls at least one proposal is live: when none is, no evaluator can save the search.';
    }
    draw();
  };

  /* ---------------- generator vs evaluator ---------------- */
  W.toyAbl = function (host) {
    Book.head(host, 'Generator or evaluator?', 'ToT-BFS on the toy with parts swapped: the evaluator replaced by an exact oracle or by random numbers, the number of value samples changed, and the two toys mixed as generator and evaluator (the paper’s App. B.2 mixes GPT-4 and GPT-3.5 the same way). Top kept state scored. Toy numbers.');
    const G = gr(host, 'm64_abl'); if (!G) return;
    const ch = el('div', null, host), out = U.out(host);
    const a = G.exp.m64_abl, m = G.exp.m64_mix, bb = G.exp.m64_bfs, s = G.exp.s32_bfs, pc = function (x) { return 100 * mean(x.ok); };
    const rows = [['m64 judges itself, b=1', pc(bb['1']), C.blue], ['oracle judge, b=1', pc(a.oracle['1']), C.teal], ['random judge, b=1', pc(a.random['1']), C.grey],
      ['m64 judges itself, b=5', pc(bb['5']), C.blue], ['oracle judge, b=5', pc(a.oracle['5']), C.teal], ['random judge, b=5', pc(a.random['5']), C.grey],
      ['1 value sample, b=5', pc(a.n1['5']), C.blue], ['5 value samples, b=5', pc(a.n5['5']), C.blue],
      ['s32 alone, b=5', pc(s['5']), C.orange], ['m64 writes, s32 judges', pc(m.gen_m64['5']), C.orange], ['s32 writes, m64 judges', pc(m.gen_s32['5']), C.orange]];
    U.hbars(ch, rows.map(function (r) { return { label: r[0], value: r[1], note: U.f(r[1], 0) + '%', color: r[2] }; }), { lw: 190, max: 100, ticks: [0, 25, 50, 75, 100], tickFmt: function (t) { return t + '%'; } });
    out.innerHTML = 'Each bar is one run over the 100 games, so differences of a few points are noise (one game is one point). A random judge collapses the search: the evaluator is doing real work. A perfect judge helps a lot at b = 1 and little at b = 5, where the limit is what the generator proposes.';
  };

  /* ---------------- DFS ---------------- */
  W.toyDfs = function (host) {
    Book.head(host, 'Depth-first search on the toy', 'Algorithm 2 with the toy proposing and judging (3 value samples, prune if value ≤ 1, at most 100 generator calls), live on one game; below, the stored run over all 100 test games, with and without pruning. Toy numbers.');
    const G = gr(host, 'm64_dfs'); if (!G) return;
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host), log = el('div', { class: 'traj' }, host);
    let prune = true, seed = 1;
    const pk = TH.picker(ctr, draw, { testOnly: true, start: 902 });
    Book.select(ctr, 'pruning:', [{ value: 'y', label: 'on' }, { value: 'n', label: 'off' }], 'y', function (v) { prune = v === 'y'; draw(); });
    Book.button(ctr, 'new seed', function () { seed++; draw(); });
    const d = G.exp.m64_dfs, pr = d.prune, np = d.noprune;
    U.hbars(ch, [{ label: 'with pruning', value: 100 * mean(pr.map(function (x) { return x[0]; })), note: U.f(100 * mean(pr.map(function (x) { return x[0]; })), 0) + '% · ' + U.f(mean(pr.map(function (x) { return x[1]; })), 1) + ' generator calls per game', color: C.blue },
      { label: 'without pruning', value: 100 * mean(np.map(function (x) { return x[0]; })), note: U.f(100 * mean(np.map(function (x) { return x[0]; })), 0) + '% · ' + U.f(mean(np.map(function (x) { return x[1]; })), 1) + ' generator calls per game', color: C.orange }], { lw: 140, max: 160, ticks: [0, 50, 100], tickFmt: function (t) { return t + '%'; } });
    function draw() {
      const g = pk.get(), r = GC.DFS(GC.model(), g, { prune: prune, seed: seed });
      log.innerHTML = r.events.slice(0, 120).map(function (e) {
        const ind = '  '.repeat(e.steps ? Math.max(0, e.steps.length - (e.kind === 'propose' ? 0 : 1)) : 0), s = e.steps && e.steps.length ? T.stepText(e.steps[e.steps.length - 1]) : '';
        return e.kind === 'propose' ? ind + '<span class="dim">propose from ' + (e.steps.length ? e.steps[e.steps.length - 1].left.join(' ') : g.join(' ')) + ': ' + e.n + ' candidates</span>' : e.kind === 'try' ? ind + '→ ' + s + '  V=' + U.f(e.v, 3) : e.kind === 'prune' ? ind + '<span class="dim">✂ ' + s + '  V=' + U.f(e.v, 3) + '</span>' : e.kind === 'found' ? ind + '<span class="ok">✓ 24 left</span>' : e.kind === 'leaf' ? ind + '<span class="bad">✗ dead end, back up</span>' : '<span class="bad">stopped: nothing left to try</span>';
      }).join('\n') + (r.events.length > 120 ? '\n…' : '');
      out.innerHTML = (r.ok ? '<b class="ok">✓ solved</b>' : '<b class="bad">✗ not solved</b>') + ' after ' + r.calls + ' generator calls. Output: ' + (r.steps.length ? r.steps.map(T.stepText).join(' → ') : '(none)');
    }
    draw();
  };

  /* ---------------- cost ---------------- */
  W.toyCost = function (host) {
    Book.head(host, 'What search costs', 'Words the toy writes per game. IO and CoT: mean words per sample from the stored 100 × 100 runs, times 100 samples. ToT: run live here on the first N test games, counting every word written by proposal and value calls (cached values cost nothing). Toy numbers.');
    const G = gr(host, 'm64_naive'); if (!G) return;
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host); let N = 10, h = null;
    Book.slider(ctr, 'N games', 2, 30, 1, N, function (v) { N = +v; });
    Book.button(ctr, 'run ToT on N games', go);
    const d = G.exp.m64_naive;
    function show(tw, ok) {
      const rows = [{ label: 'IO, best of 100', value: 100 * d.tok.io, note: U.int(100 * d.tok.io) + ' words', color: C.grey }, { label: 'CoT, best of 100', value: 100 * d.tok.cot, note: U.int(100 * d.tok.cot) + ' words', color: C.blue }];
      if (tw != null) rows.push({ label: 'ToT (b = 5)', value: tw, note: U.int(tw) + ' words · ' + ok, color: C.teal });
      U.hbars(ch, rows, { lw: 150 });
    }
    function go() {
      if (h) h.stop(); const games = TH.test().slice(0, N), m = GC.model(); let i = 0, words = 0, solved = 0;
      h = U.run(function () { if (i >= games.length) return false; GC.count = 0; const b = new GC.BFS(games[i], { gen: m, b: 5, seed: i + 1 }).run(); words += GC.count; if (b.ok()) solved++; i++; return i < games.length; },
        function () { out.innerHTML = 'ToT: ' + i + ' of ' + games.length + ' games done…'; },
        function () { show(words / games.length, solved + ' of ' + games.length + ' solved'); out.innerHTML = 'Mean over ' + games.length + ' games. The paper’s GPT-4 runs used 5.5k generated tokens per game for ToT against 6.7k for 100 CoT samples (Table 7); in the toy, a proposal list is long and a value answer is two words.'; });
    }
    show(null); out.innerHTML = 'Press the button to measure ToT live.';
  };
})();
