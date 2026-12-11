/* Part III widgets: the toy encyclopedia "Atlas" and the small models trained in this book on all four answer styles (the paper's
   finetuning set-up, §3.2, in miniature). Stored results come from _work/rexp.py (toy-results.js, window.GR); live widgets run the
   stored weights in the browser (common.js). Every number here is a toy number. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, RH = window.RH;
  const SC = { STD: C.grey, COT: C.blue, ACT: C.orange, RCT: '#2f7d5b' };
  const ST = ['STD', 'COT', 'ACT', 'RCT'];
  function gr(host, key) { const G = window.GR; if (!G || (key && !G.exp[key])) { GC.bad(host, 'the stored toy results (toy-results.js) are missing'); return null; } return G; }
  function words(ws) { return RH.join(ws); }
  function top(lp, k) { const ix = Array.from(lp.keys()).sort(function (a, b) { return lp[b] - lp[a]; }).slice(0, k); return ix.map(function (i) { return [AT.VOCAB[i], Math.exp(lp[i])]; }); }

  W.atlasBrowse = function (host) {
    Book.head(host, 'The toy encyclopedia', 'Every page in Atlas. A person’s page has four sentences in a fixed, person-specific order; search returns only the first two, so the needed fact is sometimes behind a lookup. The count is how many training trajectories asked about that person.');
    const G = gr(host); if (!G) return;
    const Wd = G.world, ctr = el('div', { class: 'controls' }, host), page = el('div', { class: 'traj' }, host), out = U.out(host), hist = el('div', null, host);
    const all = Wd.people.concat(Wd.cities); let x = Wd.people[0];
    const inp = el('input', { type: 'text', value: x, style: 'width:70px' }, ctr);
    Book.button(ctr, 'random person', function () { x = Wd.people[Math.floor(Math.random() * Wd.people.length)]; inp.value = x; draw(); });
    Book.button(ctr, 'random city', function () { x = Wd.cities[Math.floor(Math.random() * Wd.cities.length)]; inp.value = x; draw(); });
    inp.addEventListener('input', function () { x = inp.value.trim(); draw(); });
    function draw() {
      page.innerHTML = ''; out.innerHTML = '';
      if (all.indexOf(x) < 0) { const o = new AT.Env(Wd).step(['search', '['].concat(x.split(''), [']'])); el('div', { class: 'tO', text: 'search[' + x + '] → ' + words(o) }, page); return; }
      AT.page(Wd, x).forEach(function (s, k) { el('div', { class: k < AT.NPAGE ? 'tO' : '', text: (k + 1) + '. ' + words(s) + (k < AT.NPAGE ? '   ← returned by search' : '   ← only by lookup') }, page); });
      if (Wd.P[x]) { const c = G.count[x] || 0, b = Wd.P[x].born; out.innerHTML = '<b>' + x + '</b>: asked about ' + (c ? U.int(c) + ' times' : '<b>never</b>') + ' in training. Born in ' + b + ', which is in ' + Wd.C[b].in + '.' + (Wd.P[x].order.indexOf(0) >= AT.NPAGE ? ' The birth city is <b>not</b> in the first two sentences: ReAct needs lookup[born].' : ''); }
      else out.innerHTML = 'City <b>' + x + '</b>, in country ' + Wd.C[x].in + '. ' + Wd.people.filter(function (p) { return Wd.P[p].born === x; }).length + ' people were born here.';
    }
    const bk = [[0, 0, 'never'], [1, 9, '1–9'], [10, 39, '10–39'], [40, 159, '40–159'], [160, 639, '160–639'], [640, 1e9, '640+']];
    Book.chart.bars(hist, bk.map(function (b) { const n = Wd.people.filter(function (p) { const c = G.count[p] || 0; return c >= b[0] && c <= b[1]; }).length; return { label: b[2], value: n }; }), { height: 190, ylabel: 'people' });
    el('div', { class: 'wd', text: 'People by how often training asked about them (' + Wd.people.length + ' people, ' + Wd.cities.length + ' cities, 6 countries A–F).' }, hist);
    draw();
  };

  W.styleText = function (host) {
    Book.head(host, 'One question, four training texts', 'What the toy is trained on. The tag after “|” picks the style. The loss is on everything the model would write (coloured) and on observations (grey); the question is given.');
    const G = gr(host); if (!G) return;
    const Wd = G.world, ctr = el('div', { class: 'controls' }, host), box = el('div', null, host); let kind = 'country', a = Wd.people[60], b = Wd.people[61];
    Book.select(ctr, 'question:', [{ value: 'country', label: 'country of birth' }, { value: 'older', label: 'who was born first' }], kind, function (v) { kind = v; draw(); });
    Book.button(ctr, 'another person', function () { a = Wd.people[40 + Math.floor(Math.random() * 200)]; do { b = Wd.people[40 + Math.floor(Math.random() * 200)]; } while (b === a || Wd.P[a].year === Wd.P[b].year); draw(); });
    function draw() {
      box.innerHTML = ''; const q = kind === 'country' ? ['country', a] : ['older', a, b];
      ST.forEach(function (st) {
        const segs = AT.traj(Wd, q, st), items = []; segs.forEach(function (s) { s.w.forEach(function (w) { items.push({ w: w, k: s.k }); }); });
        const n = items.length, ml = items.filter(function (i) { return i.k !== 'q'; }).length;
        el('div', { html: '<b>' + AT.STYLE[st] + '</b> · ' + n + ' tokens, loss on ' + ml, style: 'font:13px var(--font-ui);margin-top:6px' }, box);
        RH.show(box, items, { numbers: false });
      });
    }
    draw();
  };

  W.trainCurves = function (host) {
    Book.head(host, 'Training, style by style', 'Greedy accuracy on a fixed set of training-distribution questions, measured 20 times during training. Pick a model size.');
    const G = gr(host); if (!G) return;
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host); let r = G.main;
    Book.select(ctr, 'model:', Object.keys(G.runs).map(function (k) { return { value: k, label: k + ' (' + U.int(G.runs[k].params) + ' weights)' }; }), r, function (v) { r = v; draw(); });
    function draw() {
      const L = G.runs[r].log;
      U.lines(ch, ST.map(function (st) { return { name: AT.STYLE[st], color: SC[st], points: L.map(function (e) { return [e.docs / 1000, e[st]]; }) }; }), { ymin: 0, ymax: 1, xticks: [0, 50, 100, 150, 200], xlabel: 'training trajectories (thousands)', ylabel: 'accuracy', yfmt: function (v) { return U.pct(v); } });
      const e = L[L.length - 1]; out.innerHTML = 'Final loss ' + U.f(e.loss, 3) + ' per token. These checks use questions drawn like the training data (mostly common people), so they are higher than the uniform tests in the next chapters.';
    }
    draw();
  };

  W.agentLive = function (host) {
    Book.head(host, 'Drive the toy yourself', 'Any person, any question, any style, greedy or sampled. After the run, click a token the model wrote to see the five words it considered most likely at that point.');
    const box = el('div', null, host); if (!RH.need(box)) return;
    const Wd = RH.world(), ctr = el('div', { class: 'controls' }, box), ctr2 = el('div', { class: 'controls' }, box), tr = el('div', { style: 'font:12.5px/2 var(--font-mono);margin:6px 0' }, box), out = U.out(box), alt = U.out(box);
    let a = Wd.people[3], b = Wd.people[100], kind = 'country', st = 'RCT', T = 0, seed = 1, job = null;
    const ia = el('input', { type: 'text', value: a, style: 'width:60px' }, ctr), ib = el('input', { type: 'text', value: b, style: 'width:60px' }, ctr);
    Book.select(ctr, 'question:', [{ value: 'country', label: 'country of the first' }, { value: 'older', label: 'who was born first' }], kind, function (v) { kind = v; go(); });
    Book.select(ctr, 'style:', ST.map(function (s) { return { value: s, label: AT.STYLE[s] }; }), st, function (v) { st = v; go(); });
    Book.slider(ctr2, 'temperature', 0, 1.5, 0.1, T, function (v) { T = v; go(); }, function (v) { return v ? U.f(v, 1) : '0 (greedy)'; });
    Book.button(ctr2, 'new sample', function () { seed++; go(); });
    [ia, ib].forEach(function (i) { i.addEventListener('change', go); });
    function go() {
      if (job) job.stop(); a = ia.value.trim(); b = ib.value.trim(); tr.innerHTML = ''; alt.innerHTML = '';
      if (!Wd.P[a] || (kind === 'older' && (!Wd.P[b] || a === b))) { out.innerHTML = 'Type people who exist in Atlas (3 letters from a–p, e.g. ' + Wd.people.slice(0, 4).join(', ') + ').'; return; }
      const q = kind === 'country' ? ['country', a] : ['older', a, b], ag = new GC.Agent(GC.model(), q, st, { T: T, seed: seed });
      ag.items.forEach(function (it) { el('span', { text: it.w + ' ', style: 'color:var(--muted)' }, tr); });
      job = U.run(function () {
        if (ag.done) return false; const lp = ag.lp, n0 = ag.items.length; ag.next();
        ag.items.slice(n0).forEach(function (it, j) {
          const s = el('span', { text: it.w, style: 'padding:0 2px;margin:0 1px;border-radius:3px;' + (it.k === 'm' ? 'background:' + U.rgba('#2f7d5b', 0.12 + 0.5 * it.p) + ';cursor:pointer' : 'color:var(--muted)') }, tr);
          if (it.k === 'm' && j === 0) { const tp = top(lp, 5); s.title = 'p = ' + U.f(it.p, 3); s.addEventListener('click', function () { alt.innerHTML = 'At this point the toy’s top five: ' + tp.map(function (t) { return '<b>' + U.esc(t[0]) + '</b> ' + U.pct(t[1], 1); }).join(' · '); }); }
          tr.appendChild(document.createTextNode(' '));
        });
        return !ag.done;
      }, null, function () {
        out.innerHTML = AT.qtext(q) + ' ' + RH.truth(q) + ' The toy answered <b>' + (ag.answer() === null ? 'nothing (' + ag.end + ')' : ag.answer()) + '</b>: ' + (ag.right() ? '<b style="color:' + C.green + '">right</b>' : '<b style="color:' + C.red + '">wrong</b>') + '. ' + a + ' was asked about ' + (RH.seen(a) ? U.int(RH.seen(a)) + ' times' : 'never') + ' in training.';
      });
    }
    go();
  };

  W.freqCurve = function (host) {
    Book.head(host, 'Memory fades with rarity; search does not', 'Accuracy of each style on 200 questions per group, grouped by how often training asked about the person. Toy numbers, greedy decoding.');
    const G = gr(host, 'freq'); if (!G) return;
    const F = G.exp.freq, ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host); let kind = 'country';
    const names = Object.keys(F.buckets).filter(function (k) { return F.buckets[k]; });
    Book.select(ctr, 'question:', [{ value: 'country', label: 'country of birth (bridge)' }, { value: 'older', label: 'who was born first (comparison)' }], kind, function (v) { kind = v; draw(); });
    function draw() {
      U.lines(ch, ST.map(function (st) { return { name: AT.STYLE[st], color: SC[st], points: names.map(function (n, i) { return [i, F.acc[kind + '|' + n + '|' + st]]; }) }; }), { ymin: 0, ymax: 1, xticks: names.map(function (n, i) { return i; }), xfmt: function (i) { return names[i]; }, xlabel: 'times asked about in training', ylabel: 'accuracy', yfmt: function (v) { return U.pct(v); } });
      out.innerHTML = names.map(function (n) { return n + ' (' + F.buckets[n] + ' people): ' + ST.map(function (st) { return AT.STYLE[st] + ' ' + U.pct(F.acc[kind + '|' + n + '|' + st]); }).join(', '); }).join('<br>');
    }
    draw();
  };

  W.halluc = function (host) {
    Book.head(host, 'Ask five times', 'The same question, sampled five times at temperature 0.7 (as CoT-SC does). CoT has to name a birth city from memory; ReAct looks it up. Below, from the stored experiment: how often CoT’s thought names the true birth city.');
    const box = el('div', null, host); if (!RH.need(box)) return;
    const G = window.GR, Wd = G.world, opts = RH.peopleOptions(10), ctr = el('div', { class: 'controls' }, box), grid = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px' }, box), out = U.out(box), ch = el('div', null, box);
    let who = opts[0].value, job = null;
    Book.select(ctr, 'person:', opts, who, function (v) { who = v; go(); });
    function cityOf(ag) { const w = ag.words(), k = w.indexOf('born', w.indexOf('T')); return k < 0 ? '?' : w.slice(k + 1, k + 3).join(''); }
    function go() {
      if (job) job.stop(); grid.innerHTML = ''; const q = ['country', who], m = GC.model(), runs = [];
      ['COT', 'RCT'].forEach(function (st) { for (let s = 0; s < 5; s++) runs.push(new GC.Agent(m, q, st, { T: 0.7, seed: 11 + s })); });
      job = U.run(function () { let more = false; runs.forEach(function (a) { if (!a.done) { a.next(); more = true; } }); return more; }, null, function () {
        ['COT', 'RCT'].forEach(function (st, j) {
          const c = el('div', null, grid); el('b', { text: AT.STYLE[st] }, c);
          runs.slice(5 * j, 5 * j + 5).forEach(function (a) { el('div', { class: 'traj', style: 'margin:3px 0', html: U.esc(words(a.words().slice(a.words().indexOf('?') + 1))) + ' ' + (a.right() ? '✓' : '✗') }, c); });
        });
        const cot = runs.slice(0, 5), cities = cot.map(cityOf), uniq = Array.from(new Set(cities));
        out.innerHTML = RH.truth(q) + ' CoT named ' + uniq.length + ' different birth cit' + (uniq.length > 1 ? 'ies' : 'y') + ' (' + uniq.join(', ') + ') and was right ' + cot.filter(function (a) { return a.right(); }).length + ' of 5 times; ReAct ' + runs.slice(5).filter(function (a) { return a.right(); }).length + ' of 5.';
      });
    }
    go();
    if (G.exp.freq && G.exp.freq.cotfact) {
      const F = G.exp.freq, ks = Object.keys(F.cotfact);
      U.hbars(ch, ks.map(function (k) { return { label: k, value: 100 * F.cotfact[k], note: U.pct(F.cotfact[k]) + ' true city · ' + (F.cotright_wrongfact[k] || 0) + ' right answers from a wrong city', color: C.blue }; }), { lw: 90, min: 0, max: 100, ticks: [0, 50, 100] });
      el('div', { class: 'wd', text: 'Stored experiment: share of 200 greedy CoT runs per group whose thought names the true birth city; and how many reached the right country from a wrong city (the toy’s “false positive”, like Table 2’s hallucinated successes).' }, ch);
    }
  };

  W.outdatedLive = function (host) {
    Book.head(host, 'The world changed after training', 'Move a well-known person’s birth city to another country, without retraining. Memory-based styles still give the old answer; search-based ones read the new page.');
    const box = el('div', null, host); if (!RH.need(box)) return;
    const G = window.GR, Wd = G.world, ctr = el('div', { class: 'controls' }, box), grid = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px' }, box), out = U.out(box), tab = el('div', null, box);
    const famous = Wd.people.slice().sort(function (a, b) { return (G.count[b] || 0) - (G.count[a] || 0); }).slice(0, 12);
    let who = famous[0], to = null, job = null;
    Book.select(ctr, 'person:', famous.map(function (p) { return { value: p, label: p + ' (asked about ' + U.int(G.count[p]) + '×)' }; }), who, function (v) { who = v; to = null; go(); });
    Book.button(ctr, 'move to another city', function () { const old = Wd.C[Wd.P[who].born].in, cs = Wd.cities.filter(function (c) { return Wd.C[c].in !== old; }); to = cs[Math.floor(Math.random() * cs.length)]; go(); });
    function go() {
      if (job) job.stop(); grid.innerHTML = '';
      const W2 = JSON.parse(JSON.stringify(Wd)); if (to) W2.P[who].born = to;
      const q = ['country', who], ags = ST.map(function (st) { return new GC.Agent(GC.model(), q, st, { W: W2 }); });
      job = U.run(function () { let m = false; ags.forEach(function (a) { if (!a.done) { a.next(); m = true; } }); return m; }, null, function () {
        ags.forEach(function (a, i) { const c = el('div', null, grid); el('b', { text: AT.STYLE[ST[i]] + ': ' + (a.answer() || '—') }, c); RH.show(c, a.items.filter(function (x) { return x.k !== 'q'; }), { numbers: false }); });
        const oldc = Wd.C[Wd.P[who].born].in, newc = W2.C[W2.P[who].born].in;
        out.innerHTML = to ? who + ' now born in <b>' + to + '</b> (country ' + newc + '); before: ' + Wd.P[who].born + ' (' + oldc + '). Answers: ' + ags.map(function (a, i) { return AT.STYLE[ST[i]] + ' ' + (a.answer() === newc ? '<b>new</b>' : a.answer() === oldc ? 'old' : 'other'); }).join(', ') + '.' : 'Unchanged world: press “move”.';
      });
    }
    go();
    if (G.exp.outdated) { const O = G.exp.outdated; U.table(tab, ['style', 'new answer', 'old answer', 'other'], ST.map(function (st) { return [AT.STYLE[st], O[st].new + ' of ' + O.n, O[st].old + ' of ' + O.n, (O.n - O[st].new - O[st].old) + '']; })); U.note(tab, 'Stored experiment: ' + O.n + ' frequent people moved to a city in another country, greedy decoding.'); }
  };

  W.actReact = function (host) {
    Book.head(host, 'Act and ReAct side by side', 'Same model, same tool; Act writes no thoughts. The chart counts ReAct thoughts that restate a different birth city from the observation just read. Below, run both on any person: rarely seen people show the miscopy most often.');
    const G = gr(host, 'modes'); if (!G) return;
    const M = G.exp.modes, tab = el('div', null, host);
    U.table(tab, ['style', 'all', 'country', 'born first', 'people seen in training', 'never seen'], ST.map(function (st) { const m = M[st]; return [AT.STYLE[st], U.pct(m.acc), U.pct(m.by_kind.country), U.pct(m.by_kind.older), U.pct(m.by_seen.seen), U.pct(m.by_seen.never)]; }));
    U.note(tab, 'Stored: 400 questions with every person equally likely, greedy. “Never seen” rows count questions whose people were all never asked about in training.');
    if (G.exp.contra) {
      const K = G.exp.contra.buckets, ks = Object.keys(K).filter(function (k) { return K[k].n; });
      U.hbars(el('div', null, host), ks.map(function (k) { return { label: k === 'never' ? 'never seen' : k + '×', value: 100 * K[k].contra / K[k].n, note: K[k].contra + ' of ' + K[k].n + ' (' + K[k].contra_wrong + ' end wrong)', color: '#2f7d5b' }; }), { lw: 90, min: 0, max: 100, ticks: [0, 50, 100] });
      el('div', { class: 'wd', text: 'Stored: 200 ReAct bridge questions per group (by how often training asked about the person); episodes where a thought restates the person’s birth city differently from the observation. Groups with no observed city are left out of n.' }, host);
    }
    RH.multi(el('div', null, host), ['ACT', 'RCT']);
  };

  W.toyModes = function (host) {
    Book.head(host, 'The toy’s Table 2', 'Every failure of the stored 400-question test, sorted with the paper’s categories, done by a program instead of by hand.');
    const G = gr(host, 'modes'); if (!G) return;
    const M = G.exp.modes, ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), ex = el('div', null, host); let st = 'RCT';
    Book.select(ctr, 'style:', [{ value: 'RCT', label: 'ReAct' }, { value: 'ACT', label: 'Act' }, { value: 'COT', label: 'CoT (country questions)' }], st, function (v) { st = v; draw(); });
    function draw() {
      const m = M[st].modes, tot = Object.keys(m).reduce(function (s, k) { return s + m[k]; }, 0), ks = Object.keys(m).sort(function (a, b) { return m[b] - m[a]; });
      U.hbars(ch, ks.map(function (k) { return { label: k, value: m[k], note: m[k] + ' (' + U.pct(m[k] / tot) + ')', color: k === 'success' ? C.green : SC[st] }; }), { lw: 150, min: 0 });
      ex.innerHTML = '';
      (M[st].examples || []).forEach(function (s) { const items = s.split(' ').map(function (w) { return { w: w, k: 'm' }; }); RH.show(el('div', { style: 'margin:4px 0' }, ex), items, { numbers: false }); });
      if (M[st].examples) U.note(ex, 'The first failures, as the toy wrote them. Rules: a search for a name not in Atlas is a <i>search error</i>; repeating an action or hitting the step limit is a <i>loop</i>; anything else is a <i>reasoning error</i>. For CoT the rule checks whether the thought’s birth city is true.');
    }
    draw();
  };

  W.scCurve = function (host) {
    Book.head(host, 'Figure 2, in the toy', 'Accuracy against the number of CoT samples (temperature 0.7) on 400 uniform questions, for CoT-SC alone and both back-off rules. Dashed: greedy ReAct and CoT.');
    const G = gr(host, 'sc'); if (!G) return;
    const S = G.exp.sc, ns = Object.keys(S.curve).map(Number).sort(function (a, b) { return a - b; }), ch = el('div', null, host), out = U.out(host);
    const ser = function (k, name, c) { return { name: name, color: c, points: ns.map(function (n) { return [n, S.curve[n][k]]; }) }; };
    U.lines(ch, [ser('sc', 'CoT-SC', C.blue), ser('sc2react', 'CoT-SC → ReAct', C.purple), ser('react2sc', 'ReAct → CoT-SC', C.pink),
      { name: 'ReAct', color: '#2f7d5b', dash: true, points: [[1, S.react], [ns[ns.length - 1], S.react]] }, { name: 'CoT', color: C.grey, dash: true, points: [[1, S.cot], [ns[ns.length - 1], S.cot]] }],
      { ymin: 0, ymax: 1, xticks: [1, 5, 10, 15, 21], xlabel: 'CoT-SC samples', ylabel: 'accuracy', yfmt: function (v) { return U.pct(v); } });
    const last = S.curve[ns[ns.length - 1]];
    out.innerHTML = 'At ' + ns[ns.length - 1] + ' samples: CoT-SC ' + U.pct(last.sc, 1) + ', CoT-SC → ReAct ' + U.pct(last.sc2react, 1) + ' (backed off on ' + last.backoff + ' of ' + S.n + ' questions), ReAct → CoT-SC ' + U.pct(last.react2sc, 1) + ' (ReAct did not finish on ' + S.react_nofinish + '). Greedy ReAct ' + U.pct(S.react, 1) + ', CoT ' + U.pct(S.cot, 1) + '.';
  };

  W.thoughtEdit = function (host) {
    Book.head(host, 'Edit a thought, steer the agent', 'Figure 5 of the paper: a human rewrites one thought and the model carries on from there. Here you choose the first thought (shown in red); the toy writes everything after it.');
    const box = el('div', null, host); if (!RH.need(box)) return;
    const Wd = RH.world(), opts = RH.peopleOptions(10), ctr = el('div', { class: 'controls' }, box), grid = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px' }, box), out = U.out(box);
    let who = opts[4].value, pick = 'wrong', job = null;
    Book.select(ctr, 'person:', opts, who, function (v) { who = v; go(); });
    Book.select(ctr, 'first thought:', [{ value: 'plan', label: 'the usual plan' }, { value: 'wrong', label: 'a false birth city' }, { value: 'other', label: 'plan to search someone else' }], pick, function (v) { pick = v; go(); });
    function thought() {
      const c = Wd.P[who].born, w = who.split('');
      if (pick === 'plan') return ['T'].concat(w, ['born', '?', 'then', 'in', '?', '.']);
      if (pick === 'wrong') { const f = Wd.cities.find(function (x) { return Wd.C[x].in !== Wd.C[c].in; }); return ['T'].concat(w, ['born'], f.split(''), [',', 'search'], f.split(''), ['.']); }
      const o = Wd.people.find(function (p) { return p !== who; }); return ['T'].concat(o.split(''), ['born', '?', 'then', 'in', '?', '.']);
    }
    function go() {
      if (job) job.stop(); grid.innerHTML = ''; const q = ['country', who], m = GC.model();
      const a0 = new GC.Agent(m, q, 'RCT'), a1 = new GC.Agent(m, q, 'RCT', { prefix: thought() });
      job = U.run(function () { let more = false; [a0, a1].forEach(function (a) { if (!a.done) { a.next(); more = true; } }); return more; }, null, function () {
        [['as written by the toy', a0], ['with your thought', a1]].forEach(function (x) { const c = el('div', null, grid); el('b', { text: x[0] + ': ' + (x[1].answer() || '—') + (x[1].right() ? ' ✓' : ' ✗') }, c); RH.show(c, x[1].items.filter(function (i) { return i.k !== 'q'; }), { numbers: false }); });
        out.innerHTML = RH.truth(q) + (pick === 'wrong' ? ' The false city sends the toy to the wrong page; whether it recovers shows how much it trusts its own context over the observations.' : '');
      });
    }
    go();
  };

  W.sizeBars = function (host) {
    Book.head(host, 'Does size matter?', 'Every trained toy on the same 400 uniform questions, greedy. Width = hidden size, L = layers.');
    const G = gr(host); if (!G) return;
    const rs = Object.keys(G.runs).filter(function (k) { return G.runs[k].uni; }), ch = el('div', null, host), tab = el('div', null, host); if (!rs.length) return GC.bad(host, 'no size results');
    const rows = []; rs.forEach(function (r) { ST.forEach(function (st) { rows.push({ label: r + ' · ' + AT.STYLE[st], value: 100 * G.runs[r].uni[st].all, note: U.pct(G.runs[r].uni[st].all), color: SC[st] }); }); });
    U.hbars(ch, rows, { lw: 130, min: 0, max: 100, ticks: [0, 25, 50, 75, 100], rowH: 20 });
    U.table(tab, ['toy', 'hidden', 'layers', 'weights', 'never-seen, country: CoT / ReAct'], rs.map(function (r) { const R = G.runs[r], u = R.uni; const g = function (st) { const v = u[st]['country|never']; return v ? U.pct(v[0]) : '–'; }; return [r, R.cfg.H, R.cfg.L, U.int(R.params), g('COT') + ' / ' + g('RCT')]; }));
  };
})();
