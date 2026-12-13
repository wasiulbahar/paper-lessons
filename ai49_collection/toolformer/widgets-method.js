/* Part II widgets: the paper's pipeline (§2) run live on a stored plain toy: call format, p_i and the kept positions,
   sampled calls, execution, the weights w_t, the three losses and the filter, prefix against inline scoring, building
   x* and C*, decoding with tools, the top-k rule, and the reimplementation's departures. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, T = window.TW, TH = window.TH;
  const base = function () { return GC.model(GC.BASE); };

  /* ---------------- format ---------------- */
  W.callFormat = function (host) {
    Book.head(host, 'A call, three ways', 'The text’s own call written as e(c, r), e(c, ε) and e(c), with the call’s parts named. Edit the input to see the result change, or vanish.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'traj' }, host);
    let d; const inp = el('input', { type: 'text', style: 'width:150px' }, ctr);
    TH.docPicker(ctr, function (x) { d = x; inp.value = d.slots[0][2].join(' '); draw(); }, { types: ['math', 'fact', 'day'] });
    inp.addEventListener('input', draw);
    function draw() {
      const s = d.slots[0], args = inp.value.trim() ? inp.value.trim().split(/\s+/) : [], res = T.execute(s[1], args, d);
      const x = d.w.slice(0, s[0]).concat(res ? T.callWords(s[1], args, res) : T.callWords(s[1], args, null, true), d.w.slice(s[0]));
      out.innerHTML = 'a_c = <b>' + s[1] + '</b>   i_c = <b>' + U.esc(args.join(' ') || 'ε') + '</b>   r = <b>' + (res ? U.esc(res.join(' ')) : '— (no result)') + '</b>\n' +
        'e(c)    = ' + U.esc(T.callWords(s[1], args).join(' ')) + '\ne(c, ε) = ' + U.esc(T.callWords(s[1], args, null, true).join(' ')) + '\ne(c, r) = ' + (res ? U.esc(T.callWords(s[1], args, res).join(' ')) : '—') +
        '\n\nin the text at position i = ' + (s[0] + 1) + ':\n' + TH.html(x);
    }
  };

  /* ---------------- p_i and the kept positions ---------------- */
  W.positionProbs = function (host) {
    Book.head(host, 'Where would the toy open a call?', 'p_i = p(“[” | “| ann :”, x_1..x_{i−1}) for every word of the text, from the plain toy. Positions above τs are kept, at most k of them (the paper: τs = 0.05, k = 5). Live.');
    if (!TH.need(host, [GC.BASE])) return;
    const ctr = el('div', { class: 'controls' }, host), bars = el('div', null, host), note = U.note(host, '');
    let d, ts = 0.05, k = 5, P;
    TH.docPicker(ctr, function (x) { d = x; P = GC.apiProbs(base(), d.w); draw(); });
    Book.slider(ctr, 'τs', 0, 0.5, 0.01, ts, function (v) { ts = v; draw(); }, function (v) { return v.toFixed(2); });
    Book.slider(ctr, 'k', 1, 10, 1, k, function (v) { k = v; draw(); });
    function draw() {
      const order = P.map(function (p, i) { return i; }).filter(function (i) { return P[i] > ts; }).sort(function (a, b) { return P[b] - P[a]; }).slice(0, k);
      U.hbars(bars, d.w.map(function (w, i) { return { label: 'before “' + w + '”' + (d.slots.length && i === d.slots[0][0] ? ' ◆' : ''), value: P[i], text: U.pct(P[i], 1), color: order.indexOf(i) >= 0 ? 'var(--accent)' : '#a0aec0' }; }), { max: 1, lw: 140, rowH: 19, ref: ts });
      note.innerHTML = 'Kept: <b>' + (order.length ? order.map(function (i) { return '“' + U.esc(d.w[i]) + '”'; }).join(', ') : 'none') + '</b> (I has ' + order.length + ' position' + (order.length === 1 ? '' : 's') + '). ◆ marks where the text’s own call belongs. Toy numbers.';
    }
  };

  /* ---------------- sampling calls ---------------- */
  W.sampleCalls = function (host) {
    Book.head(host, 'Sample m calls at a position', 'The plain toy is given “| ann :”, the text up to position i and “[”, and writes until “->” or “]”, m times at temperature 1. Each sample is parsed and run. Live.');
    if (!TH.need(host, [GC.BASE])) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'traj' }, host), note = U.note(host, '');
    let d, i = 0, m = 5, seed = 1, sel;
    TH.docPicker(ctr, function (x) { d = x; const P = GC.apiProbs(base(), d.w); i = P.indexOf(Math.max.apply(null, P)); if (sel) fill(); draw(); });
    const lab = el('label', null, ctr); lab.appendChild(document.createTextNode('position ')); sel = el('select', null, lab);
    sel.addEventListener('change', function () { i = +sel.value; draw(); });
    Book.slider(ctr, 'm', 1, 10, 1, m, function (v) { m = v; draw(); });
    Book.button(ctr, 'sample again', function () { seed++; draw(); });
    function fill() { sel.innerHTML = ''; d.w.forEach(function (w, j) { el('option', { value: j, text: 'before “' + w + '”', selected: j === i }, sel); }); }
    fill();
    function draw() {
      const rand = GC.rng(seed * 31 + i), rows = []; let ok = 0;
      for (let t = 0; t < m; t++) {
        const s = GC.sampleCall(base(), d.w, i, 1, rand), c = GC.parseCall(s), res = c ? T.execute(c.tool, c.args, d) : null;
        if (res) ok++;
        rows.push('[ ' + U.esc(s.join(' ')) + '   ' + (!c ? '<span class="bad">not a well-formed call: discarded</span>' : res ? '<span class="ok">→ ' + U.esc(res.join(' ')) + '</span>' : '<span class="bad">tool returns nothing</span>'));
      }
      out.innerHTML = U.esc(d.w.slice(0, i).join(' ')) + ' <b>[</b> …\n\n' + rows.join('\n');
      note.innerHTML = ok + ' of ' + m + ' samples ran and returned a result; the filter will decide which of them help. Toy numbers.';
    }
  };

  /* ---------------- executing a batch of calls ---------------- */
  W.executeCalls = function (host) {
    Book.head(host, 'Run every candidate', 'The full sampling step (τs = 0.05, k = 5, m = 5) on 12 texts of the toy world, then every candidate call is executed. Counted by tool: how many came back with a result. Live.');
    if (!TH.need(host, [GC.BASE])) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let seed = 1; const go = Book.button(ctr, 'annotate 12 texts', run);
    Book.button(ctr, 'other texts', function () { seed++; run(); });
    function run() {
      go.disabled = true; const r = GC.rng(seed * 101), cnt = {}, docs = []; for (let j = 0; j < 12; j++) docs.push(T.doc(r));
      let j = 0, total = 0, bad = 0;
      U.run(function () {
        const d = docs[j], P = GC.apiProbs(base(), d.w), I = P.map(function (p, i) { return i; }).filter(function (i) { return P[i] > 0.05; }).sort(function (a, b) { return P[b] - P[a]; }).slice(0, 5);
        I.forEach(function (i) { for (let t = 0; t < 5; t++) { const c = GC.parseCall(GC.sampleCall(base(), d.w, i, 1, r)); total++; if (!c) { bad++; continue; } const q = cnt[c.tool] = cnt[c.tool] || [0, 0]; q[1]++; if (T.execute(c.tool, c.args, d)) q[0]++; } });
        return ++j < docs.length;
      }, null, function () {
        go.disabled = false; out.innerHTML = '';
        U.table(out, ['tool', 'calls sampled', 'returned a result'], T.TOOLS.map(function (t) { const q = cnt[t] || [0, 0]; return [t, q[1], q[0] + ' (' + (q[1] ? U.pct(q[0] / q[1]) : '–') + ')']; }));
        note.innerHTML = total + ' samples in all; ' + bad + ' were not well-formed calls and are dropped. Toy numbers.';
      });
    }
  };

  /* ---------------- the weights ---------------- */
  W.weightsDemo = function (host) {
    Book.head(host, 'w_t: how far a call reaches', 'w~_t = max(0, 1 − s·t), normalised to sum to 1. The paper fixes the slope s = 0.2. Change it to see how many following words count and how much the first one weighs.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let s = 0.2;
    Book.slider(ctr, 'slope s', 0.05, 1, 0.05, s, function (v) { s = v; draw(); }, function (v) { return v.toFixed(2); });
    function draw() {
      const wt = []; for (let t = 0; t < 20; t++) { const v = Math.max(0, 1 - s * t); if (v <= 0) break; wt.push(v); }
      const sum = wt.reduce(function (a, b) { return a + b; }, 0);
      U.hbars(out, wt.map(function (v, t) { return { label: 't = ' + t + (t === 0 ? ' (first word)' : ''), value: v / sum, text: U.f(v / sum, 3) + '  (w~ = ' + U.f(v, 2) + ')' }; }), { max: 1, lw: 120, rowH: 20 });
      note.innerHTML = wt.length + ' word' + (wt.length === 1 ? '' : 's') + ' after the call count; Σ w~ = ' + U.f(sum, 2) + (Math.abs(s - 0.2) < 1e-9 ? ' — the paper’s setting: (1, 0.8, 0.6, 0.4, 0.2)/3.' : '.');
    }
    draw();
  };

  /* ---------------- the filter (signature widget) ---------------- */
  TH.callEditor = function (ctr, d0, cb) {
    let tool = d0.slots.length ? d0.slots[0][1] : 'Calc';
    const ts = Book.select(ctr, 'tool', T.TOOLS, tool, function (v) { tool = v; cb(); });
    const inp = el('input', { type: 'text', style: 'width:130px' }, ctr); inp.addEventListener('input', cb);
    return { get: function () { return { tool: tool, args: inp.value.trim() ? inp.value.trim().split(/\s+/) : [] }; }, set: function (t, a) { tool = t; ts.value = t; inp.value = a.join(' '); } };
  };
  TH.lossTable = function (parent, f) {
    const rows = f.Leps.terms.map(function (t, q) {
      const v = function (L) { return L ? U.f(-L.terms[q].lp) : '—'; };
      return ['x<sub>i+' + q + '</sub> = ' + U.esc(t.word), U.f(t.w, 3), v(f.Leps), v(f.Lempty), v(f.Lp)];
    });
    rows.push({ cls: 'hi', cells: ['<b>L_i(z) = Σ w · (−log p)</b>', '', '<b>' + U.f(f.Leps.L) + '</b>', '<b>' + U.f(f.Lempty.L) + '</b>', '<b>' + (f.Lp ? U.f(f.Lp.L) : '—') + '</b>'] });
    U.table(parent, ['word', 'w', 'z = ε (no call)', 'z = e(c, ε)', 'z = e(c, r)'], rows);
  };
  W.filterDemo = function (host) {
    Book.head(host, 'Does the call help? The filter, live', 'Pick a text and a call (the text’s own call is filled in; try a wrong input or another tool). The plain toy scores the next five words three ways; the call is kept if L− − L+ ≥ τf. Toy numbers.');
    if (!TH.need(host, [GC.BASE])) return;
    const ctr = el('div', { class: 'controls' }, host), ctr2 = el('div', { class: 'controls' }, host), txt = el('div', { class: 'traj' }, host), tab = el('div', null, host), verdict = U.note(host, '');
    let d, tf = 0.2, ed;
    TH.docPicker(ctr, function (x) { d = x; if (ed) { ed.set(d.slots[0][1], d.slots[0][2]); draw(); } }, { types: ['math', 'fact', 'day'] });
    ed = TH.callEditor(ctr2, d, draw); ed.set(d.slots[0][1], d.slots[0][2]);
    Book.slider(ctr2, 'τf', 0, 2, 0.05, tf, function (v) { tf = v; draw(); }, function (v) { return v.toFixed(2); });
    function draw() {
      const c = ed.get(), i = d.slots[0][0], f = GC.filter(base(), d, i, c.tool, c.args, 'prefix');
      txt.innerHTML = TH.html(f.res ? T.callWords(c.tool, c.args, f.res) : T.callWords(c.tool, c.args, null, true)) + '   ⟶ prefix of:  ' + TH.html(d.w, { mark: i });
      tab.innerHTML = ''; TH.lossTable(tab, f);
      if (!f.res) { verdict.innerHTML = '<span class="bad">The tool returns nothing for this call, so there is no L+: the call is dropped.</span>'; return; }
      const keep = f.score >= tf;
      verdict.innerHTML = 'L− = min(' + U.f(f.Leps.L) + ', ' + U.f(f.Lempty.L) + ') = <b>' + U.f(f.Lminus) + '</b>; L+ = <b>' + U.f(f.Lp.L) + '</b>; L− − L+ = <b>' + U.f(f.score) + '</b> ' + (keep ? '≥' : '<') + ' τf = ' + U.f(tf) + ' → ' + (keep ? '<span class="ok">kept</span>' : '<span class="bad">dropped</span>') + '. The paper uses τf = 1; Part III explains why the toy needs a smaller τf.';
    }
    draw();
  };

  /* ---------------- prefix against inline ---------------- */
  W.prefixInline = function (host) {
    Book.head(host, 'Score the call in front, or in place?', 'For 30 texts, the text’s right call and a call with a wrong input are scored (L− − L+) two ways by the plain toy: as a prefix (footnote 3) and inserted at position i. Each dot is one call. Computed live.');
    if (!TH.need(host, [GC.BASE])) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let seed = 1; const go = Book.button(ctr, 'score 30 texts', run);
    Book.button(ctr, 'other texts', function () { seed++; run(); });
    function wrong(r, d) { const s = d.slots[0]; if (s[1] === 'Calc') { const a = s[2].slice(); a[2] = String(Math.max(1, (+a[2] + 1 + Math.floor(r() * 9)) % 60)); return a; } if (s[1] === 'QA') return [T.COUNTRIES[Math.floor(r() * T.NC)]]; return []; }
    function run() {
      go.disabled = true; const r = GC.rng(seed * 53), S = { prefix: [[], []], inline: [[], []] }; let n = 0;
      U.run(function () {
        let d; do { d = T.doc(r); } while (!d.slots.length || d.type === 'day' && r() < .5);
        const s = d.slots[0], wa = wrong(r, d);
        ['prefix', 'inline'].forEach(function (mode) {
          const a = GC.filter(base(), d, s[0], s[1], s[2], mode); if (a.score != null) S[mode][0].push(a.score);
          if (s[1] !== 'Cal') { const b = GC.filter(base(), d, s[0], s[1], wa, mode); if (b.score != null) S[mode][1].push(b.score); }
        });
        return ++n < 30;
      }, null, function () {
        go.disabled = false; out.innerHTML = '';
        const svg = U.svg(out, 640, 170), X = function (v) { return 120 + (Math.max(-3, Math.min(2, v)) + 3) / 5 * 500; };
        [-3, -2, -1, 0, 1, 2].forEach(function (t) { U.text(svg, X(t), 165, t === -3 ? '≤ −3' : String(t), { s: 11 }); });
        [['prefix', 30], ['inline', 95]].forEach(function (row) {
          U.text(svg, 60, row[1] + 18, row[0], { b: true });
          S[row[0]][0].forEach(function (v, q) { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('cx', X(v)); c.setAttribute('cy', row[1] + 8 + (q % 4) * 3); c.setAttribute('r', 4); c.setAttribute('fill', TH.GOOD); c.setAttribute('opacity', .7); svg.appendChild(c); });
          S[row[0]][1].forEach(function (v, q) { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('cx', X(v)); c.setAttribute('cy', row[1] + 28 + (q % 4) * 3); c.setAttribute('r', 4); c.setAttribute('fill', TH.BAD); c.setAttribute('opacity', .7); svg.appendChild(c); });
        });
        const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line'); ln.setAttribute('x1', X(0)); ln.setAttribute('x2', X(0)); ln.setAttribute('y1', 20); ln.setAttribute('y2', 150); ln.setAttribute('stroke', 'var(--muted)'); ln.setAttribute('stroke-dasharray', '4 3'); svg.appendChild(ln);
        const med = function (a) { const b = a.slice().sort(function (x, y) { return x - y; }); return b.length ? b[b.length >> 1] : NaN; };
        note.innerHTML = '<span style="color:' + TH.GOOD + '">●</span> right call, <span style="color:' + TH.BAD + '">●</span> wrong input. Median score of right calls: prefix <b>' + U.f(med(S.prefix[0])) + '</b>, inline <b>' + U.f(med(S.inline[0])) + '</b>; of wrong calls: prefix ' + U.f(med(S.prefix[1])) + ', inline ' + U.f(med(S.inline[1])) + '. Toy numbers.';
      });
    }
  };

  /* ---------------- C*: the whole pipeline on one text ---------------- */
  W.cstarDemo = function (host) {
    Book.head(host, 'From x to x*', 'The paper’s four steps on one text, by the plain toy: positions (τs = 0.05, k = 5), m = 5 calls each, execution, filtering. The best kept call is written into the text: that is x*, one example of C*. Live.');
    if (!TH.need(host, [GC.BASE])) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'traj', style: 'max-height:420px' }, host), note = U.note(host, '');
    let d, tf = 0.2, seed = 1;
    TH.docPicker(ctr, function (x) { d = x; draw(); });
    Book.slider(ctr, 'τf', 0, 1.5, 0.05, tf, function (v) { tf = v; draw(); }, function (v) { return v.toFixed(2); });
    Book.button(ctr, 'sample again', function () { seed++; draw(); });
    function draw() {
      const r = GC.rng(seed * 977), P = GC.apiProbs(base(), d.w), I = P.map(function (p, i) { return i; }).filter(function (i) { return P[i] > 0.05; }).sort(function (a, b) { return P[b] - P[a]; }).slice(0, 5);
      let log = '<b>1. positions</b> I = {' + I.map(function (i) { return '“' + U.esc(d.w[i]) + '” ' + U.pct(P[i]); }).join(', ') + '}\n<b>2–3. calls, run and scored</b>\n', best = null; const seen = {};
      I.forEach(function (i) {
        for (let t = 0; t < 5; t++) {
          const c = GC.parseCall(GC.sampleCall(base(), d.w, i, 1, r)); if (!c) continue;
          const key = i + ' ' + c.tool + ' ' + c.args.join(' '); if (seen[key]) continue; seen[key] = 1;
          const f = GC.filter(base(), d, i, c.tool, c.args, 'prefix');
          const keep = f.res && f.score >= tf;
          log += '  before “' + U.esc(d.w[i]) + '”: ' + U.esc(T.callWords(c.tool, c.args, f.res, !f.res).join(' ')) + '  ' + (f.res ? 'L− − L+ = ' + U.f(f.score) : 'no result') + (keep ? ' <span class="ok">kept</span>' : ' <span class="bad">dropped</span>') + '\n';
          if (keep && (!best || f.score > best.f.score)) best = { i: i, c: c, f: f };
        }
      });
      log += '<b>4. x*</b>\n' + (best ? TH.html(d.w.slice(0, best.i).concat(T.callWords(best.c.tool, best.c.args, best.f.res), d.w.slice(best.i))) : '<span class="dim">no call kept: this text does not enter C*</span>');
      out.innerHTML = log;
      note.innerHTML = 'The toy keeps one call per text, the best-scoring, at the toy’s τf (the paper merges all kept calls of a text). Toy numbers.';
    }
  };

  /* ---------------- decoding with a tool ---------------- */
  W.decodeStep = function (host) {
    Book.head(host, 'Decoding with a tool, step by step', 'The Toolformer toy continues a text greedily (with the top-k rule, k = 10). Each row is one step: the word written, and the five words it found most likely. At “->” the page runs the tool and writes its answer.');
    if (!TH.need(host, [GC.MAIN])) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host);
    let d; TH.docPicker(ctr, function (x) { d = x; draw(); }, { types: ['math', 'fact', 'day'] });
    function draw() {
      const prompt = ['|'].concat(d.w.slice(0, TH.slot(d))), r = GC.decode(GC.model(GC.MAIN), prompt, d, { k: 10, maxnew: 3 });
      out.innerHTML = ''; el('div', { class: 'traj', html: U.esc(prompt.slice(1).join(' ')) + ' <b>' + TH.html(r.words) + '</b>' }, out);
      U.table(out, ['step', 'written', 'five most likely next words'], r.steps.map(function (s, q) {
        return [q + 1, s.tool ? '<i>' + U.esc(s.word) + '</i> <span class="small">(from the tool)</span>' : '<b>' + U.esc(s.word) + '</b>' + (s.forced ? ' <span class="small">(“[” was rank ' + s.rankApi + ': top-k rule)</span>' : ''), s.top ? s.top.map(function (t) { return U.esc(t[0]) + ' ' + U.pct(t[1]); }).join(', ') : '—'];
      }));
    }
  };

  /* ---------------- top-k ---------------- */
  W.topkDemo = function (host) {
    Book.head(host, 'How willing to call? The k of top-k', 'The same text, decoded by the Toolformer toy with k from 1 (plain greedy) to 10. Shown: where “[” ranks among the next words at each position, and whether a call is made. Live.');
    if (!TH.need(host, [GC.MAIN])) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let d; TH.docPicker(ctr, function (x) { d = x; draw(); }, { types: ['fact', 'math', 'day', 'filler'] });
    function draw() {
      const prompt = ['|'].concat(d.w.slice(0, TH.slot(d))), m = GC.model(GC.MAIN), rows = [];
      [1, 2, 3, 5, 10].forEach(function (k) { const r = GC.decode(m, prompt, d, { k: k, maxnew: 3 }); rows.push(['k = ' + k, TH.html(r.words), r.call ? '<span class="ok">' + r.call.tool + '</span>' : '—', GC.answer(r.words) === (d.slots.length ? d.slots[0][3][0] : null) ? '<span class="ok">✓</span>' : d.slots.length ? '<span class="bad">✗</span>' : '']); });
      const dec = new GC.Dec(m); let lp; prompt.forEach(function (w) { lp = dec.feed(T.ID[w]); });
      const rank = Array.from(lp).filter(function (v) { return v > lp[T.ID['[']]; }).length + 1;
      out.innerHTML = ''; U.table(out, ['decoding', 'written', 'call', 'answer'], rows);
      note.innerHTML = 'At the gap, “[” is the toy’s rank-<b>' + rank + '</b> next word (probability ' + U.pct(Math.exp(lp[T.ID['[']]), 1) + '): every k ≥ ' + rank + ' makes the call here. Toy numbers.';
    }
  };

  /* ---------------- the reimplementation's choices, measured ---------------- */
  W.codeDiff = function (host) {
    Book.head(host, 'Same call, paper rules against reimplementation rules', 'One text’s right call and a wrong one, scored by the plain toy under the paper’s rules (normalised weights, prefix) and the reimplementation’s (unnormalised weights, in place, threshold 1). Live.');
    if (!TH.need(host, [GC.BASE])) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let d; TH.docPicker(ctr, function (x) { d = x; draw(); }, { types: ['math', 'fact', 'day'] });
    function draw() {
      const s = d.slots[0], calls = [['right call', s[2]]];
      if (s[1] === 'Calc') calls.push(['wrong input', [s[2][0], s[2][1], String((+s[2][2] % 50) + 3)]]);
      if (s[1] === 'QA') calls.push(['wrong input', [T.COUNTRIES[(T.COUNTRIES.indexOf(s[2][0]) + 7) % T.NC]]]);
      const rows = calls.map(function (c) {
        const p = GC.filter(base(), d, s[0], s[1], c[1], 'prefix'), q = GC.filter(base(), d, s[0], s[1], c[1], 'inline');
        return [c[0] + ': <code>' + U.esc(T.callWords(s[1], c[1]).join(' ')) + '</code>', p.score == null ? '—' : U.f(p.score), q.score == null ? '—' : U.f(3 * q.score) + (3 * q.score >= 1 ? ' <span class="ok">kept</span>' : ' <span class="bad">dropped</span>')];
      });
      out.innerHTML = ''; U.table(out, ['call', 'paper: L− − L+ (prefix, Σw = 1)', 'reimplementation: ×3, in place, ≥ 1?'], rows);
      U.table(out, ['', 'paper (arXiv v1)', 'toolformer-pytorch @ 27e6332'], [
        ['weights', 'w~_t / Σ w~ (sum 1)', 'max(0, 1 − 0.2t), not divided (sum 3)'], ['where the call is scored', 'prefix (footnote 3)', 'in place'], ['positions', 'p_i > τs, top k; m calls each', 'whole text rewritten at temperature 0.9; first call only'],
        ['finetuning text', 'x* with e(c, r)', 'text with the call, without its result'], ['tools', 'QA, BM25 Wikipedia, calculator, NLLB MT, calendar', 'ColBERTv2 Wikipedia, calculator, MT, calendar, Wolfram Alpha, web search']]);
      note.innerHTML = 'Unnormalised weights multiply every loss by 3, so the reimplementation’s default threshold 1 is τf = 1/3 on the paper’s scale. Toy numbers.';
    }
  };
  /* ---------------- L_i by hand ---------------- */
  W.weightedSum = function (host) {
    Book.head(host, 'L_i by hand', 'Set the probability of each of the five words after a call, without the call and with it. The page computes L_i both ways with the paper’s weights, and the reduction a filter would compare with τf.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    const a = [0.1, 0.8, 0.5, 0.9, 0.9], b = [0.9, 0.8, 0.6, 0.9, 0.9];
    a.forEach(function (v, i) { Book.slider(ctr, 'word ' + (i + 1) + ', p without', 0.01, 1, 0.01, v, function (x) { a[i] = x; draw(); }, function (x) { return x.toFixed(2); }); Book.slider(ctr, 'with', 0.01, 1, 0.01, b[i], function (x) { b[i] = x; draw(); }, function (x) { return x.toFixed(2); }); });
    function draw() {
      let La = 0, Lb = 0; const rows = GC.W.map(function (w, t) { La -= w * Math.log(a[t]); Lb -= w * Math.log(b[t]); return ['t = ' + t, w.toFixed(3), (-Math.log(a[t])).toFixed(3), (-Math.log(b[t])).toFixed(3), (w * (Math.log(b[t]) - Math.log(a[t]))).toFixed(3)]; });
      rows.push({ cls: 'hi', cells: ['<b>L_i</b>', '1', '<b>' + La.toFixed(3) + '</b>', '<b>' + Lb.toFixed(3) + '</b>', '<b>' + (La - Lb).toFixed(3) + '</b>'] });
      out.innerHTML = ''; U.table(out, ['word', 'w_t', '−log p without', '−log p with', 'w_t × saving'], rows);
      note.innerHTML = 'Reduction <b>' + (La - Lb).toFixed(3) + '</b>: ' + (La - Lb >= 1 ? 'kept' : 'dropped') + ' at the paper’s τf = 1. Most of it comes from the first word, which carries a third of the weight.';
    }
    draw();
  };
})();
