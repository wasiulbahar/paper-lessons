/* Part I widgets: the Game of 24 under its real rules (fractions, any order), left-to-right commitment, voting, search trees,
   breadth-first and depth-first search, programmed heuristics. Everything is computed exactly in the page from the 1,362 games
   (realruns.js, RR.games) and the rules in toy24.js. TH: small helpers shared with the other widget files. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, T = window.T24;
  const TH = window.TH = {};
  TH.games = function () { return (window.RR && RR.games) || []; };
  TH.nums = function (s) { return s.trim().split(/\s+/).map(Number); };
  TH.test = function () { return TH.games().slice(900, 1000).map(function (g) { return TH.nums(g[0]); }); };
  TH.GOOD = '#2f855a'; TH.BADC = '#c0392b';
  /* a game picker: select among test games / all, plus a free text box. cb(nums) on change. Returns {get, set}. */
  TH.picker = function (ctr, cb, o) {
    o = o || {}; const G = TH.games(); let cur = TH.nums(G[o.start || 900][0]);
    const box = el('input', { type: 'text', value: cur.join(' '), style: 'width:110px', 'aria-label': 'four numbers' }, ctr);
    Book.button(ctr, o.testOnly ? 'another test game' : 'random test game', function () { cur = TH.nums(G[900 + Math.floor(Math.random() * 100)][0]); box.value = cur.join(' '); cb(cur); });
    if (!o.testOnly) Book.button(ctr, 'random easy game', function () { cur = TH.nums(G[Math.floor(Math.random() * 100)][0]); box.value = cur.join(' '); cb(cur); });
    box.addEventListener('change', function () { const n = TH.nums(box.value).filter(function (x) { return x >= 0 && x <= 50 && x === Math.floor(x); }); if (n.length >= 2 && n.length <= 4) { cur = n; cb(cur); } else box.value = cur.join(' '); });
    return { get: function () { return cur; }, set: function (n) { cur = n; box.value = n.join(' '); } };
  };
  TH.rank = function (nums) { const k = T.key(nums), G = TH.games(); for (let i = 0; i < G.length; i++) if (T.key(TH.nums(G[i][0])) === k) return i + 1; return null; };
  TH.chain = function (steps, game) { return steps.map(function (s, i) { return '<span class="' + (game && !T.stepOk(i ? steps[i - 1].left : game, s) ? 'bad' : '') + '">' + T.stepText(s) + '</span>'; }).join('\n'); };

  /* ---------------- cover: toy CoT vs toy ToT ---------------- */
  W.heroDemo = function (host) {
    Book.head(host, 'One chain, or a tree?', 'A tiny language model trained in this book (Part III) plays a hard test game twice: once writing one chain of steps left to right (CoT), once searching a tree of steps it proposes and judges itself (ToT, breadth 5). Toy numbers.');
    if (!GC.has()) { GC.bad(host, 'the stored toy (toy-weights.js) is missing'); return; }
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'grid2', style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px' }, host);
    let seed = 1;
    const pk = TH.picker(ctr, function () { draw(); }, { testOnly: true, start: 902 });
    Book.button(ctr, 'run again', function () { seed++; draw(); });
    function draw() {
      out.innerHTML = '<div class="note">thinking…</div>';
      setTimeout(function () {
        const g = pk.get(), m = GC.model(), r = GC.rng(seed), c = GC.gen(m, T.prompt('cot', g), 0.7, r, 40).w;
        const cs = T.splitSteps(c).map(T.parse), cok = T.chainOk(g, cs.filter(Boolean)) && cs.every(Boolean);
        const b = new GC.BFS(g, { gen: m, b: 5, seed: seed }).run(), ok = b.ok();
        out.innerHTML = '';
        const a = el('div', null, out), d = el('div', null, out);
        el('b', { text: 'Chain of thought: 1 chain, ' + c.length + ' words' }, a);
        el('div', { class: 'traj', html: cs.map(function (s) { return s ? T.stepText(s) : '(unreadable)'; }).join('\n') + '\n<span class="' + (cok ? 'ok' : 'bad') + '">' + (cok ? '✓ reaches 24' : '✗ wrong') + '</span>' }, a);
        el('b', { text: 'Tree of thoughts: ' + b.nodes + ' states judged' }, d);
        el('div', { class: 'traj', html: (b.ys[0] ? TH.chain(b.ys[0], g) : '(no state kept)') + '\n<span class="' + (ok ? 'ok' : 'bad') + '">' + (ok ? '✓ reaches 24' : '✗ wrong') + '</span>' }, d);
      }, 30);
    }
    draw();
  };

  /* ---------------- play the game ---------------- */
  W.play24 = function (host) {
    Book.head(host, 'Play the Game of 24', 'Pick two numbers, then an operation; the two are replaced by the result. Reach 24 with all four used. The bar under the numbers checks, exactly, whether 24 is still reachable from what is left.');
    const ctr = el('div', { class: 'controls' }, host), board = el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin:8px 0' }, host), ops = el('div', { class: 'controls' }, host), st = U.out(host), hist = el('div', { class: 'traj' }, host);
    let nums, sel, steps;
    const pk = TH.picker(ctr, function (g) { start(g); }, { start: 902 });
    Book.button(ctr, 'undo', function () { if (steps.length) { const s = steps.pop(); nums = s.before; sel = []; draw(); } });
    Book.button(ctr, 'show a solution', function () { const s = solve(nums); st.innerHTML = s ? 'One way from here: ' + s.join(', then ') : 'No way to 24 from here: undo.'; });
    ['+', '−', '×', '÷'].forEach(function (o, i) { Book.button(ops, o, function () { apply('+-*/'[i]); }); });
    function solve(ns) {
      if (ns.length === 1) return Math.abs(ns[0] - 24) < 1e-6 ? [] : null;
      const ms = T.realMoves(ns);
      for (const m of ms) { if (T.solveReal(m.left)) { const r = solve(m.left); return [T.fmt(m.a) + ' ' + m.op.replace('*', '×').replace('/', '÷') + ' ' + T.fmt(m.b) + ' = ' + T.fmt(m.r)].concat(r); } }
      return null;
    }
    function start(g) { nums = g.slice(); sel = []; steps = []; draw(); }
    function apply(op) {
      if (sel.length !== 2) { st.innerHTML = 'Pick two numbers first.'; return; }
      const a = nums[sel[0]], b = nums[sel[1]]; let r;
      if (op === '+') r = a + b; else if (op === '-') r = a - b; else if (op === '*') r = a * b; else { if (Math.abs(b) < 1e-12) { st.innerHTML = 'Cannot divide by 0.'; return; } r = a / b; }
      steps.push({ before: nums.slice(), text: T.fmt(a) + ' ' + op.replace('*', '×').replace('/', '÷') + ' ' + T.fmt(b) + ' = ' + T.fmt(r) });
      nums = nums.filter(function (_, i) { return sel.indexOf(i) < 0; }).concat([r]); sel = []; draw();
    }
    function draw() {
      board.innerHTML = '';
      nums.forEach(function (x, i) {
        const b = el('button', { text: T.fmt(x), style: 'min-width:56px;font:600 20px var(--font-mono);padding:8px 10px;' + (sel.indexOf(i) >= 0 ? 'background:var(--accent);color:#fff' : '') }, board);
        b.addEventListener('click', function () { const k = sel.indexOf(i); if (k >= 0) sel.splice(k, 1); else if (sel.length < 2) sel.push(i); draw(); });
      });
      const can = T.solveReal(nums), done = nums.length === 1;
      st.innerHTML = done ? (can ? '<b style="color:' + TH.GOOD + '">24! Solved.</b>' : '<b style="color:' + TH.BADC + '">' + T.fmt(nums[0]) + ', not 24.</b> Undo and try another way.')
        : (can ? '<span style="color:' + TH.GOOD + '">● 24 is still reachable</span>' : '<span style="color:' + TH.BADC + '">● 24 can no longer be reached: this path is dead</span>') + (sel.length === 1 ? ' · first number picked: the first number comes first in − and ÷' : '');
      const rk = TH.rank(pk.get());
      hist.innerHTML = (rk ? 'Game ranked ' + rk + ' of 1,362 by human solving time' + (rk > 900 && rk <= 1000 ? ' (one of the paper’s 100 test games)' : '') + '\n' : '') + (steps.map(function (s) { return s.text; }).join('\n') || 'no steps yet');
    }
    start(pk.get());
  };

  /* ---------------- the 1,362 games ---------------- */
  W.gameStats = function (host) {
    Book.head(host, 'The 1,362 games, easy to hard', 'The games as the authors scraped them from 4nums.com, ranked by how long people took (mean seconds). The paper tests on ranks 901–1,000. Below: for each group, the share of legal first moves after which 24 is still reachable, computed exactly here.');
    const G = TH.games(); if (!G.length) { GC.bad(host, 'realruns.js is missing'); return; }
    const a = el('div', null, host), b = el('div', null, host), out = U.out(host);
    U.lines(a, [{ name: 'mean solving time (s)', color: C.blue, points: G.map(function (g, i) { return [i + 1, g[1]]; }) },
      { name: 'test games 901–1,000', color: C.red, points: G.slice(900, 1000).map(function (g, i) { return [901 + i, g[1]]; }) }],
      { xlabel: 'rank (easy → hard)', ylabel: 'seconds', xticks: [1, 300, 600, 900, 1200, 1362], height: 230 });
    const groups = [['ranks 1–100', 0, 100], ['ranks 401–500', 400, 500], ['test: 901–1,000', 900, 1000], ['ranks 1,263–1,362', 1262, 1362]];
    const rows = groups.map(function (gr) {
      let good = 0, all = 0, solved = 0;
      G.slice(gr[1], gr[2]).forEach(function (g) { const ms = T.realMoves(TH.nums(g[0])); all += ms.length; good += ms.filter(function (m) { return T.solveReal(m.left); }).length; solved += g[2]; });
      return { label: gr[0], value: 100 * good / all, note: U.f(100 * good / all, 1) + '% of first moves keep 24 reachable · people solved ' + U.f(solved / (gr[2] - gr[1]), 0) + '%', color: gr[1] === 900 ? C.red : C.blue };
    });
    U.hbars(b, rows, { lw: 150, max: 60, ticks: [0, 20, 40, 60], tickFmt: function (t) { return t + '%'; } });
    out.innerHTML = 'A first move is any two numbers and any of + − × ÷ in either order (fractions allowed). On the test games most first moves already lose.';
  };

  /* ---------------- left to right commits ---------------- */
  W.commitDemo = function (host) {
    Book.head(host, 'The first step decides', 'Every legal first step of a game, marked by whether 24 can still be reached after it. A writer that picks steps uniformly at random, never looking back, wins with the probability below (exact: the average over its choices, step by step).');
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host), list = el('div', { class: 'traj' }, host);
    const pk = TH.picker(ctr, draw, { start: 902 });
    const memo = {};
    function pwin(ns) {   // probability that uniform random play from ns ends at 24
      const k = ns.map(function (x) { return x.toFixed(6); }).sort().join(' '); if (k in memo) return memo[k];
      if (ns.length === 1) return (memo[k] = Math.abs(ns[0] - 24) < 1e-6 ? 1 : 0);
      const ms = T.realMoves(ns); return (memo[k] = ms.reduce(function (s, m) { return s + pwin(m.left); }, 0) / ms.length);
    }
    function draw() {
      const g = pk.get(), ms = T.realMoves(g), good = ms.filter(function (m) { return T.solveReal(m.left); });
      out.innerHTML = '<b>' + good.length + '</b> of <b>' + ms.length + '</b> first steps keep 24 reachable (' + U.pct(good.length / ms.length) + '). Random play, three steps, never going back: wins with probability <b>' + U.f(100 * pwin(g), 2) + '%</b>.';
      list.innerHTML = ms.map(function (m) { const ok = T.solveReal(m.left); return '<span class="' + (ok ? 'ok' : 'dim') + '">' + (ok ? '● ' : '○ ') + T.fmt(m.a) + ' ' + m.op + ' ' + T.fmt(m.b) + ' = ' + T.fmt(m.r) + '   (left: ' + m.left.map(T.fmt).join(' ') + ')</span>'; }).join('\n');
    }
    draw();
  };

  /* ---------------- self-consistency arithmetic ---------------- */
  W.scMath = function (host) {
    Book.head(host, 'When does a majority vote help?', 'Each sample is right with probability p; wrong samples spread evenly over m wrong answers. CoT-SC returns the most common answer of k samples. Simulated 4,000 times per point (seeded).');
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host);
    let p = 0.04, m = 20;
    Book.slider(ctr, 'p (one sample right)', 0.01, 0.6, 0.01, p, function (v) { p = +v; draw(); }, function (v) { return U.pct(+v); });
    Book.slider(ctr, 'm (wrong answers)', 1, 60, 1, m, function (v) { m = +v; draw(); });
    function sim(k, r) {
      let win = 0;
      for (let t = 0; t < 4000; t++) {
        const c = new Int16Array(m + 1); for (let i = 0; i < k; i++) c[r() < p ? 0 : 1 + Math.floor(r() * m)]++;
        let best = 0; for (let j = 1; j <= m; j++) if (c[j] > c[best]) best = j;
        let ties = 0; for (let j = 0; j <= m; j++) if (c[j] === c[best]) ties++;
        if (best === 0 || (c[0] === c[best] && r() < 1 / ties)) win++;
      }
      return win / 4000;
    }
    function draw() {
      const r = GC.rng(7), ks = [1, 2, 3, 5, 8, 12, 20, 30, 50, 75, 100], pts = ks.map(function (k) { return [k, 100 * sim(k, r)]; });
      U.lines(ch, [{ name: 'majority of k right', color: C.blue, points: pts }, { name: 'one sample right', color: C.grey, dash: true, points: [[1, 100 * p], [100, 100 * p]] },
        { name: 'at least one of k right (needs a checker)', color: C.orange, points: ks.map(function (k) { return [k, 100 * (1 - Math.pow(1 - p, k))]; }) }],
        { xlabel: 'samples k', ylabel: '% right', ymin: 0, ymax: 100, xticks: [1, 20, 40, 60, 80, 100], height: 230 });
      out.innerHTML = 'With k = 100: majority right <b>' + U.f(pts[pts.length - 1][1], 1) + '%</b>. A vote can only find the right answer if it is the <em>most common</em> one; when p is small and wrong answers bunch up (small m), more samples do not help. Ties are broken at random here.';
    }
    draw();
  };

  /* ---------------- the tree ---------------- */
  W.treeCount = function (host) {
    Book.head(host, 'How big is the tree?', 'Every way to play a game, counted exactly: a node is a list of numbers reached by some sequence of steps. “Distinct” merges nodes with the same numbers. Leaves are the lists of one number.');
    const ctr = el('div', { class: 'controls' }, host), tab = el('div', null, host), out = U.out(host); let rule = 'real';
    const pk = TH.picker(ctr, draw, { start: 902 });
    Book.select(ctr, 'rules:', [{ value: 'real', label: 'real (fractions, any order)' }, { value: 'toy', label: 'toy (whole numbers 0–50, bigger first)' }], rule, function (v) { rule = v; draw(); });
    function draw() {
      const mv = rule === 'real' ? T.realMoves : T.moves, can = rule === 'real' ? T.solveReal : T.solv;
      let lv = [pk.get()]; const rows = []; let wins = 0;
      for (let d = 0; d <= 3 && lv.length; d++) {
        const dist = {}; lv.forEach(function (s) { dist[s.map(function (x) { return x.toFixed(4); }).join(' ')] = 1; });
        const alive = lv.filter(can).length;
        if (d === 3) wins = lv.filter(function (s) { return Math.abs(s[0] - 24) < 1e-6; }).length;
        rows.push([d === 0 ? 'start' : 'after step ' + d, U.int(lv.length), U.int(Object.keys(dist).length), U.int(alive) + ' (' + U.pct(alive / lv.length) + ')']);
        const nx = []; if (d < 3) lv.forEach(function (s) { mv(s).forEach(function (m) { nx.push(m.left); }); }); lv = nx;
      }
      tab.innerHTML = ''; U.table(tab, ['depth', 'nodes', 'distinct', 'from which 24 is reachable'], rows);
      out.innerHTML = '<b>' + U.int(wins) + '</b> of the leaves equal 24. A complete game is 3 steps, so every path is short; the difficulty is that the tree is wide and most of it is dead.';
    }
    draw();
  };

  /* ---------------- BFS vs DFS ---------------- */
  W.bfsDfsRace = function (host) {
    Book.head(host, 'Breadth-first or depth-first?', 'Plain search on the full tree of a game (toy rules, moves in a fixed order), counting nodes expanded until the first path to 24. “With a perfect judge” skips every node from which 24 is unreachable, the ideal a learned or prompted heuristic tries to approach.');
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host);
    const pk = TH.picker(ctr, draw, { start: 902 });
    function bfs(g, judge) {
      let lv = [g], n = 0;
      for (let d = 0; d < 3; d++) { const nx = []; for (const s of lv) { n++; for (const m of T.moves(s)) { if (judge && !T.solv(m.left)) continue; if (d === 2 && m.left[0] === 24) return n; nx.push(m.left); } } lv = nx; }
      return n;
    }
    function dfs(g, judge) { let n = 0; (function go(s, d) { n++; for (const m of T.moves(s)) { if (judge && !T.solv(m.left)) continue; if (d === 2) { if (m.left[0] === 24) return true; continue; } if (go(m.left, d + 1)) return true; } return false; })(g, 0); return n; }
    function draw() {
      const g = pk.get(); if (!T.solv(g)) { out.innerHTML = 'This game has no solution under the toy rules.'; ch.innerHTML = ''; return; }
      const rows = [['breadth-first', bfs(g, false), C.blue], ['depth-first', dfs(g, false), C.orange], ['breadth-first, perfect judge', bfs(g, true), C.blue], ['depth-first, perfect judge', dfs(g, true), C.orange]];
      U.hbars(ch, rows.map(function (r) { return { label: r[0], value: r[1], note: r[1] + ' nodes expanded', color: r[2] }; }), { lw: 190 });
      let total = 1, lv = [g]; for (let d = 0; d < 3; d++) { const nx = []; lv.forEach(function (s) { T.moves(s).forEach(function (m) { nx.push(m.left); }); }); total += nx.length; lv = nx; }
      out.innerHTML = 'The whole tree has ' + U.int(total) + ' nodes. A node is “expanded” when its children are generated. The judge costs nothing here because it is exact; a language model’s judgment costs a call per node and is sometimes wrong.';
    }
    draw();
  };

  /* ---------------- programmed heuristic ---------------- */
  W.heurRule = function (host) {
    Book.head(host, 'A programmed heuristic', 'The value prompt’s two common-sense rules, as code: “all too big” (every number ≥ B) and “all too small” (sum and product both under 24). Scored against the exact answer on every three-number state reachable in one step from the 1,362 games (toy rules).');
    const ctr = el('div', { class: 'controls' }, host), tab = el('div', null, host), out = U.out(host);
    let B = 10, useSmall = true;
    Book.slider(ctr, 'B (too big)', 4, 30, 1, B, function (v) { B = +v; draw(); });
    Book.select(ctr, 'too-small rule:', [{ value: 'y', label: 'on' }, { value: 'n', label: 'off' }], 'y', function (v) { useSmall = v === 'y'; draw(); });
    const seen = {}, states = [];
    TH.games().forEach(function (g) { T.moves(TH.nums(g[0])).forEach(function (m) { const k = m.left.join(' '); if (!seen[k]) { seen[k] = 1; states.push(m.left); } }); });
    const truth = states.map(T.solv);
    function draw() {
      let tp = 0, fp = 0, fn = 0, tn = 0, ex = [];
      states.forEach(function (s, i) {
        const big = s.every(function (x) { return x >= B; }), small = useSmall && s[0] + s[1] + s[2] < 24 && s[0] * s[1] * s[2] < 24, imp = big || small;
        if (imp && truth[i]) { fn++; if (ex.length < 4) ex.push(s.join(' ')); } else if (imp) tn++; else if (truth[i]) tp++; else fp++;
      });
      tab.innerHTML = ''; U.table(tab, ['', 'can reach 24', 'cannot'], [['rule says “impossible”', '<b style="color:' + TH.BADC + '">' + fn + '</b> (wrongly pruned)', tn], ['rule says nothing', tp, fp + ' (kept, wasted work)']]);
      out.innerHTML = U.int(states.length) + ' states. The rule catches ' + U.pct(tn / (tn + fp)) + ' of the dead states and wrongly kills ' + U.pct(fn / (fn + tp)) + ' of the live ones' + (ex.length ? ', e.g. ' + ex.join(', ') : '') + '.';
    }
    draw();
  };
})();
