/* Part II widgets: the method of §3 run with exact or programmed parts, so each piece can be seen on its own: sampling vs
   proposing, the value map, voting, Algorithm 1 (BFS) and Algorithm 2 (DFS) step by step, older methods as trees, and the exact
   prompts the released code builds (realprompts.js, RP). */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, T = window.T24, TH = window.TH;

  /* ---------------- sample vs propose ---------------- */
  W.dupMath = function (host) {
    Book.head(host, 'Sampling repeats itself', 'k thoughts drawn independently from a distribution over N possible thoughts, where the most likely one has probability q and the rest share the remainder evenly. Expected number of different thoughts: Σ 1 − (1 − pᵢ)ᵏ. A propose prompt lists k different ones by construction.');
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host);
    let N = 30, q = 0.5;
    Book.slider(ctr, 'N possible thoughts', 2, 200, 1, N, function (v) { N = +v; draw(); });
    Book.slider(ctr, 'q (top thought)', 0.02, 0.95, 0.01, q, function (v) { q = +v; draw(); }, function (v) { return U.pct(+v); });
    function distinct(k) { const ps = [q]; for (let i = 1; i < N; i++) ps.push((1 - q) / (N - 1)); return ps.reduce(function (s, p) { return s + 1 - Math.pow(1 - p, k); }, 0); }
    function draw() {
      const ks = []; for (let k = 1; k <= 20; k++) ks.push(k);
      U.lines(ch, [{ name: 'i.i.d. samples (expected distinct)', color: C.blue, points: ks.map(function (k) { return [k, distinct(k)]; }) },
        { name: 'propose prompt (distinct by construction)', color: C.orange, points: ks.map(function (k) { return [k, Math.min(k, N)]; }) }],
        { xlabel: 'thoughts asked for, k', ylabel: 'different thoughts', ymin: 0, xticks: [1, 5, 10, 15, 20], height: 220 });
      out.innerHTML = 'With k = 5: sampling gives ' + U.f(distinct(5), 2) + ' different thoughts on average. When thoughts are short and one is much likelier (equations, words), samples repeat; when thoughts are whole paragraphs, repeats are rare and sampling is fine.';
    }
    draw();
  };

  /* ---------------- the value map ---------------- */
  W.valueMap = function (host) {
    Book.head(host, 'From words to numbers', 'Five candidate states, each judged three times. Click a judgment to change it. The released code turns words into numbers with sure = 20, likely = 1, impossible = 0.001, sums the three, gives a repeated candidate 0, sorts, and keeps the best b.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    const W3 = ['sure', 'likely', 'impossible'], V = { sure: 20, likely: 1, impossible: 0.001 };
    const cand = [['10 − 4 = 6 (left: 6 9 13)', ['likely', 'likely', 'impossible']], ['13 − 9 = 4 (left: 4 4 10)', ['sure', 'likely', 'sure']], ['4 + 9 = 13 (left: 10 13 13)', ['impossible', 'impossible', 'impossible']],
      ['13 − 9 = 4 (left: 4 4 10)', ['sure', 'likely', 'sure']], ['10 × 13 = 130 (left: 4 9 130)', ['impossible', 'likely', 'impossible']]];
    let b = 2;
    Book.slider(ctr, 'b (keep)', 1, 5, 1, b, function (v) { b = +v; draw(); });
    function draw() {
      box.innerHTML = ''; const seen = {}, vals = cand.map(function (c) { const v = seen[c[0]] ? 0 : c[1].reduce(function (s, w) { return s + V[w]; }, 0); seen[c[0]] = 1; return v; });
      const order = vals.map(function (_, i) { return i; }).sort(function (x, y) { return vals[y] - vals[x] || x - y; }), keep = order.slice(0, b);
      const rows = cand.map(function (c, i) {
        const r = el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0;padding:4px 6px;border-radius:6px;' + (keep.indexOf(i) >= 0 ? 'background:var(--accent-soft)' : '') }, box);
        el('code', { text: c[0], style: 'min-width:230px' }, r);
        c[1].forEach(function (w, j) { const bt = el('button', { text: w, style: 'font-size:12px;padding:2px 6px' }, r); bt.addEventListener('click', function () { c[1][j] = W3[(W3.indexOf(w) + 1) % 3]; draw(); }); });
        el('b', { text: '= ' + U.f(vals[i], 3) + (i > 0 && cand.slice(0, i).some(function (d) { return d[0] === c[0]; }) ? ' (repeat → 0)' : '') + (keep.indexOf(i) >= 0 ? '  · kept #' + (keep.indexOf(i) + 1) : '') }, r);
        return r;
      });
      out.innerHTML = 'Why 20, 1, 0.001? One “sure” outweighs any number of “likely”s, and three “impossible”s (0.003) still rank above a value of exactly 0, so a state is only dropped for a repeat. The paper’s code marks the numbers “TODO: ad hoc”.';
    }
    draw();
  };

  /* ---------------- voting ---------------- */
  W.voteMath = function (host) {
    Book.head(host, 'Five votes for the best plan', 'n candidate plans, one of them truly best. Each of v votes picks the best plan with probability a, otherwise a uniformly random plan. The plan with most votes wins; ties go to the lowest index, as the code’s sort does. Exact, by enumerating every vote outcome.');
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), out = U.out(host);
    let n = 5, v = 5, a = 0.4, pos = 2;
    Book.slider(ctr, 'a (voter accuracy)', 0, 1, 0.05, a, function (x) { a = +x; draw(); }, function (x) { return U.pct(+x); });
    Book.slider(ctr, 'votes v', 1, 9, 1, v, function (x) { v = +x; draw(); });
    Book.slider(ctr, 'position of best plan', 1, 5, 1, pos, function (x) { pos = +x; draw(); });
    function win(vv) {
      const p = []; for (let i = 0; i < n; i++) p.push((1 - a) / n + (i === pos - 1 ? a : 0));
      let tot = 0;
      (function rec(i, left, cnt, pr) {
        if (i === n - 1) { cnt[i] = left; let prob = pr * Math.pow(p[i], left); let best = 0; for (let j = 1; j < n; j++) if (cnt[j] > cnt[best]) best = j; if (best === pos - 1) tot += prob; return; }
        let c = 1; for (let k = 0; k <= left; k++) { cnt[i] = k; rec(i + 1, left - k, cnt, pr * c * Math.pow(p[i], k)); c = c * (left - k) / (k + 1); }
      })(0, vv, new Array(n).fill(0), 1);
      return tot;
    }
    function draw() {
      const vs = [1, 2, 3, 4, 5, 6, 7, 8, 9];
      U.lines(ch, [{ name: 'best plan wins the vote', color: C.blue, points: vs.map(function (k) { return [k, 100 * win(k)]; }) }, { name: 'one random pick', color: C.grey, dash: true, points: [[1, 100 / n], [9, 100 / n]] }],
        { xlabel: 'votes', ylabel: '% best plan chosen', ymin: 0, ymax: 100, xticks: [1, 3, 5, 7, 9], height: 220 });
      out.innerHTML = 'With ' + v + ' votes: the best plan is chosen with probability <b>' + U.pct(win(v), 1) + '</b>. The paper’s writing task uses 5 plans and 5 votes. A tie favours the plan listed first, so position matters a little.';
    }
    draw();
  };

  /* ---------------- shared: exact proposer + chosen evaluator ---------------- */
  function judge(kind, nums, rand) {
    if (kind === 'exact') return T.solv(nums) ? 60 : 0.003;
    if (kind === 'rule') { const big = nums.every(function (x) { return x >= 10; }), small = nums.length === 3 && nums[0] + nums[1] + nums[2] < 24 && nums[0] * nums[1] * nums[2] < 24; if (nums.length === 1) return nums[0] === 24 ? 60 : 0.003; if (nums.length === 2) return T.moves(nums).some(function (m) { return m.r === 24; }) ? 60 : 0.003; return big || small ? 0.003 : 3; }
    return rand();
  }
  const EVS = [{ value: 'exact', label: 'exact (a perfect judge)' }, { value: 'rule', label: 'rules (lookahead for 2 numbers; too big / too small for 3)' }, { value: 'random', label: 'random' }];

  /* ---------------- Algorithm 1 ---------------- */
  W.bfsStepper = function (host) {
    Book.head(host, 'Algorithm 1, one step at a time', 'ToT-BFS on a game (toy rules). The generator proposes k random legal steps from each kept state; the evaluator values each new state; the best b are kept. Press “step” three times.');
    const ctr = el('div', { class: 'controls' }, host), ctr2 = el('div', { class: 'controls' }, host), out = U.out(host), log = el('div', { class: 'traj' }, host);
    let b = 2, k = 6, ev = 'rule', S, t, rand, seed = 1;
    const pk = TH.picker(ctr, reset, { start: 902 });
    Book.slider(ctr2, 'b', 1, 5, 1, b, function (v) { b = +v; reset(); }); Book.slider(ctr2, 'k', 1, 20, 1, k, function (v) { k = +v; reset(); });
    Book.select(ctr2, 'evaluator:', EVS, ev, function (v) { ev = v; reset(); });
    Book.button(ctr2, 'step', step); Book.button(ctr2, 'reset (new draws)', function () { seed++; reset(); });
    function reset() { S = [[]]; t = 0; rand = GC.rng(seed); log.innerHTML = 'S₀ = { ' + pk.get().join(' ') + ' }'; out.innerHTML = 'Step 0 of 3.'; }
    function step() {
      if (t >= 3) return; const g = pk.get(); const cand = [];
      S.forEach(function (y) { const nums = y.length ? y[y.length - 1].left : g, ms = T.moves(nums).slice(); for (let i = ms.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const x = ms[i]; ms[i] = ms[j]; ms[j] = x; } ms.slice(0, k).forEach(function (m) { cand.push(y.concat([m])); }); });
      const v = cand.map(function (c) { return judge(ev, c[c.length - 1].left, rand); });
      const ord = cand.map(function (_, i) { return i; }).sort(function (x, y) { return v[y] - v[x] || x - y; }), keep = ord.slice(0, b);
      t++; S = keep.map(function (i) { return cand[i]; });
      log.innerHTML += '\n\n<b>t = ' + t + '</b>: S′ has ' + cand.length + ' states; V scored them; keep the best ' + b + ':\n' + ord.map(function (i) { const c = cand[i], last = c[c.length - 1], live = T.solv(last.left); return '<span class="' + (keep.indexOf(i) >= 0 ? '' : 'dim') + '">' + (keep.indexOf(i) >= 0 ? '▶ ' : '  ') + T.stepText(last) + '  V = ' + U.f(v[i], 3) + (live ? '  <span class="ok">(live)</span>' : '  <span class="bad">(dead)</span>') + '</span>'; }).slice(0, 12).join('\n') + (cand.length > 12 ? '\n  … ' + (cand.length - 12) + ' more' : '');
      if (t === 3) { const ok = S.some(function (y) { return T.chainOk(g, y); }); out.innerHTML = ok ? '<b class="ok">Solved</b>: ' + T.expr(g, S.find(function (y) { return T.chainOk(g, y); })) + ' = 24' : '<b class="bad">Not solved</b>: no kept state reached 24.'; }
      else out.innerHTML = 'Step ' + t + ' of 3. Live kept states: ' + S.filter(function (y) { return T.solv(y[y.length - 1].left); }).length + ' of ' + S.length + '.';
    }
    reset();
  };

  /* ---------------- Algorithm 2 ---------------- */
  W.dfsStepper = function (host) {
    Book.head(host, 'Algorithm 2, with pruning and backtracking', 'ToT-DFS on a game (toy rules): sort the proposals by value, try the best first, skip any with value ≤ the threshold, and back up when a state runs out of proposals. The log shows every move of the search.');
    const ctr = el('div', { class: 'controls' }, host), ctr2 = el('div', { class: 'controls' }, host), out = U.out(host), log = el('div', { class: 'traj' }, host);
    let k = 6, ev = 'rule', vth = 1, prune = true, seed = 1;
    const pk = TH.picker(ctr, run, { start: 902 });
    Book.slider(ctr2, 'k', 1, 20, 1, k, function (v) { k = +v; run(); });
    Book.select(ctr2, 'evaluator:', EVS, ev, function (v) { ev = v; run(); });
    Book.select(ctr2, 'pruning:', [{ value: 'y', label: 'on (value ≤ 1 pruned)' }, { value: 'n', label: 'off' }], 'y', function (v) { prune = v === 'y'; run(); });
    Book.button(ctr2, 'new draws', function () { seed++; run(); });
    function run() {
      const g = pk.get(), rand = GC.rng(seed), lines = []; let found = null, calls = 0;
      (function go(s, d) {
        if (found || calls >= 100) return;
        const nums = s.length ? s[s.length - 1].left : g;
        if (d === 3) { if (nums[0] === 24) found = s; lines.push('  '.repeat(d) + (nums[0] === 24 ? '<span class="ok">✓ 24</span>' : '<span class="bad">✗ ' + nums[0] + ', back up</span>')); return; }
        calls++; const ms = T.moves(nums).slice(); for (let i = ms.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const x = ms[i]; ms[i] = ms[j]; ms[j] = x; }
        const cand = ms.slice(0, k).map(function (m) { return { m: m, v: judge(ev, m.left, rand) }; }).sort(function (x, y) { return y.v - x.v; });
        for (const c of cand) {
          if (found || calls >= 100) return;
          if (prune && c.v <= vth) { lines.push('  '.repeat(d) + '<span class="dim">✂ ' + T.stepText(c.m) + ' (V = ' + U.f(c.v, 3) + ', pruned)</span>'); continue; }
          lines.push('  '.repeat(d) + '→ ' + T.stepText(c.m) + ' (V = ' + U.f(c.v, 3) + ')'); go(s.concat([c.m]), d + 1);
        }
        if (!found) lines.push('  '.repeat(d) + '<span class="dim">↩ out of proposals at depth ' + d + '</span>');
      })([], 0);
      log.innerHTML = lines.slice(0, 160).join('\n') + (lines.length > 160 ? '\n… (' + (lines.length - 160) + ' more lines)' : '');
      out.innerHTML = (found ? '<b class="ok">Found</b> ' + T.expr(g, found) + ' = 24' : '<b class="bad">Not found</b>') + ' after ' + calls + ' generator calls.' + (T.solv(g) ? '' : ' (This game has no solution under the toy rules.)');
    }
    run();
  };

  /* ---------------- older methods as trees ---------------- */
  W.specialTrees = function (host) {
    Book.head(host, 'IO, CoT and CoT-SC are small trees', 'Each method drawn as a tree of thoughts from the input (top) to outputs (bottom). Set the breadth and depth: depth 1 is IO, depth n with one branch is CoT, k parallel unbranched chains with a vote is CoT-SC, branching with pruning is ToT.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host); let m = 'tot';
    Book.select(ctr, 'method:', [{ value: 'io', label: 'IO' }, { value: 'cot', label: 'CoT' }, { value: 'sc', label: 'CoT-SC (k = 3)' }, { value: 'tot', label: 'ToT (k = 3, b = 2, depth 3)' }], m, function (v) { m = v; draw(); });
    function draw() {
      box.innerHTML = ''; const svg = U.svg(box, 560, 300);
      const nodes = [{ x: 280, y: 24, d: 0, t: 'input' }], edges = []; let gen = 0, kept = 0;
      function add(px, py, x, y, keep) { nodes.push({ x: x, y: y, keep: keep }); edges.push([px, py, x, y, keep]); gen++; if (keep) kept++; }
      if (m === 'io') add(280, 24, 280, 260, true);
      else if (m === 'cot') { add(280, 24, 280, 90, true); add(280, 90, 280, 160, true); add(280, 160, 280, 260, true); }
      else if (m === 'sc') [160, 280, 400].forEach(function (x) { add(280, 24, x, 90, true); add(x, 90, x, 160, true); add(x, 160, x, 230, true); });
      else {
        let lv = [280];
        [90, 160, 230].forEach(function (y, d) {
          const nx = [], span = 520 / (lv.length * 3 + 1); let i = 0;
          lv.forEach(function (px) { for (let j = 0; j < 3; j++) { i++; const x = 20 + span * i, keep = (j === 0 || (j === 1 && d < 2)) && nx.length < 2; add(px, y - 70 < 24 ? 24 : y - 70, x, y, keep); if (keep) nx.push(x); } });
          lv = nx;
        });
      }
      edges.forEach(function (e) { Book.svg('line', { x1: e[0], y1: e[1], x2: e[2], y2: e[3], stroke: e[4] ? 'var(--accent)' : 'var(--line)', 'stroke-width': e[4] ? 2 : 1.2 }, svg); });
      nodes.forEach(function (n, i) { U.box(svg, n.x - 22, n.y - 10, 44, 20, { fill: i === 0 ? 'var(--panel)' : n.keep ? 'var(--accent-soft)' : 'var(--panel)', stroke: n.keep || i === 0 ? 'var(--accent)' : 'var(--line)', t: i === 0 ? 'x' : '', s: 11 }); });
      if (m === 'sc') U.text(svg, 280, 280, 'majority vote over the three outputs', { s: 12 });
      if (m === 'tot') U.text(svg, 280, 280, 'pale boxes: proposed, judged, not kept', { s: 12 });
      out.innerHTML = gen + ' thoughts generated, ' + kept + ' on kept paths. ' + { io: 'Depth 1, breadth 1: the output is one “thought”.', cot: 'Depth 3, breadth 1: a single chain, no choice anywhere.', sc: 'Three independent chains; choice happens only at the end, by vote.', tot: 'Choice at every level: 3 proposals per kept state, 2 kept.' }[m];
    }
    draw();
  };

  /* ---------------- the prompts the code builds ---------------- */
  W.promptWrap = function (host) {
    Book.head(host, 'What the code actually sends', 'Pick a game and how far along a solution the search is. The widget builds the exact prompt the released code would send (propose_prompt_wrap, value_prompt_wrap), filling the released templates with the current numbers.');
    if (!window.RP) { GC.bad(host, 'realprompts.js is missing'); return; }
    const ctr = el('div', { class: 'controls' }, host), ctr2 = el('div', { class: 'controls' }, host), out = U.out(host), pre = el('div', { class: 'traj' }, host);
    let depth = 1, kind = 'propose';
    const pk = TH.picker(ctr, draw, { start: 902 });
    Book.slider(ctr2, 'steps so far', 0, 3, 1, depth, function (v) { depth = +v; draw(); });
    Book.select(ctr2, 'prompt:', [{ value: 'propose', label: 'propose (thought generation)' }, { value: 'value', label: 'value (state evaluation)' }], kind, function (v) { kind = v; draw(); });
    const esc = U.esc || function (s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
    function draw() {
      const g = pk.get(), ch = T.chains(g)[0]; if (!ch) { out.innerHTML = 'No toy-rule solution to walk along for this game.'; pre.innerHTML = ''; return; }
      const y = ch.slice(0, depth).map(function (s) { return s.a + ' ' + s.op + ' ' + s.b + ' = ' + s.r + ' (left: ' + s.left.join(' ') + ')'; }).join('\n') + (depth ? '\n' : '');
      const x = g.join(' '), last = y.trim().split('\n').pop(), cur = depth ? last.split('left: ').pop().split(')')[0] : x;
      let p, why;
      if (kind === 'propose') {
        if (cur === '24') { p = RP.g24.cot_prompt.replace('{input}', x) + 'Steps:' + y; why = 'The numbers left are “24”, so propose_prompt_wrap switches to the CoT prompt and lets the model write the final “Answer:” line (game24.py L68–69).'; }
        else { p = RP.g24.propose_prompt.replace('{input}', cur); why = 'Only the numbers left are sent, not the history: get_current_numbers reads them from “left: …” of the last line (game24.py L9–11, L72).'; }
      } else {
        if (depth === 0) { p = '(the code never values the bare input)'; why = 'Values are computed for new candidates only.'; }
        else { p = RP.g24.value_prompt.replace('{input}', cur); why = 'value_prompt_wrap sends the numbers left; the model’s last line (sure / likely / impossible) is read, three samples are drawn and mapped to 20 / 1 / 0.001 (game24.py L76–92).'; }
      }
      out.innerHTML = why; pre.innerHTML = '<span class="dim">state y so far:</span>\n' + esc(y || '(empty)') + '\n<span class="dim">──── prompt sent ────</span>\n' + esc(p);
    }
    draw();
  };
})();
