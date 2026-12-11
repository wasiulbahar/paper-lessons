/* Part IV–V widgets: the paper's U curves (arXiv Tables 5–7), extended-context pairs, the cost of more passages, and reordering. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, PD = window.PD, LH = window.LH;
  const COL = { 'GPT-3.5-Turbo': C.green, 'GPT-3.5-Turbo (16K)': C.teal, 'Claude-1.3': C.orange, 'Claude-1.3 (100K)': C.gold, 'MPT-30B-Instruct': C.blue, 'LongChat-13B (16K)': C.purple };

  W.paperU = function (host) {
    Book.head(host, 'The U-shaped curve, from the exact numbers', 'Multi-document QA accuracy against the position of the answer document (arXiv Tables 5–7, the numbers behind Figure 5). Dashed: each model’s closed-book accuracy (Table 1). Click a model in the list to show or hide it.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    let k = '20', on = { 'GPT-3.5-Turbo': 1, 'GPT-3.5-Turbo (16K)': 1, 'Claude-1.3': 1, 'MPT-30B-Instruct': 1, 'LongChat-13B (16K)': 1 }, cb = true;
    Book.select(ctr, 'documents:', [{ value: '10', label: '10 (about 1.5K tokens)' }, { value: '20', label: '20 (about 3K tokens)' }, { value: '30', label: '30 (about 4.4K tokens)' }], k, function (v) { k = v; draw(); });
    Book.select(ctr, 'closed book:', [{ value: 1, label: 'show' }, { value: 0, label: 'hide' }], 1, function (v) { cb = v === '1'; draw(); });
    const pick = el('div', { class: 'controls' }, host);
    Object.keys(COL).forEach(function (m) {
      const b = Book.button(pick, m, function () { on[m] = !on[m]; b.style.opacity = on[m] ? 1 : 0.4; draw(); }); b.style.borderColor = COL[m]; b.style.opacity = on[m] ? 1 : 0.4;
    });
    function draw() {
      const T = PD.qa[k], ser = [];
      Object.keys(T.rows).forEach(function (m) {
        if (!on[m]) return;
        ser.push({ name: m, color: COL[m], points: T.idx.map(function (i, j) { return [i + 1, T.rows[m][j]]; }) });
        if (cb) ser.push({ color: COL[m], dash: true, marker: 'none', points: [[1, PD.cb[m]], [+k, PD.cb[m]]] });
      });
      U.lines(box, ser, { xmin: 1, xmax: +k, ymin: 30, ymax: 80, xlabel: 'position of the answer document', ylabel: 'accuracy (%)', xticks: T.idx.map(function (i) { return i + 1; }), yfmt: function (v) { return v + '%'; } });
      const s = Object.keys(T.rows).map(function (m) { const v = T.rows[m], lo = Math.min.apply(null, v); return { m: m, gap: Math.max.apply(null, v) - lo, below: lo < PD.cb[m] }; });
      const big = s.reduce(function (a, b) { return b.gap > a.gap ? b : a; });
      note.innerHTML = 'With ' + k + ' documents the largest best-to-worst gap is <b>' + U.f(big.gap, 1) + ' points</b> (' + big.m + ', computed). ' +
        (s.filter(function (x) { return x.below; }).length ? 'Falls below its own closed-book accuracy at its worst position: <b>' + s.filter(function (x) { return x.below; }).map(function (x) { return x.m; }).join(', ') + '</b>.' : 'No model falls below its closed-book accuracy.') +
        (k === '30' ? ' GPT-3.5-Turbo (4K) has no row: 30 documents do not fit its window.' : '');
    }
    draw();
  };

  W.extPair = function (host) {
    Book.head(host, 'A model and its extended-context twin', 'Accuracy at every measured position for each pair, on inputs that fit both models (arXiv Tables 5–6). The differences are computed.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    const P = { gpt: ['GPT-3.5-Turbo', 'GPT-3.5-Turbo (16K)'], claude: ['Claude-1.3', 'Claude-1.3 (100K)'] };
    let p = 'gpt', k = '20';
    Book.select(ctr, 'pair:', [{ value: 'gpt', label: 'GPT-3.5-Turbo: 4K vs 16K' }, { value: 'claude', label: 'Claude-1.3: 8K vs 100K' }], p, function (v) { p = v; draw(); });
    Book.select(ctr, 'documents:', [{ value: '10', label: '10' }, { value: '20', label: '20' }], k, function (v) { k = v; draw(); });
    function draw() {
      const T = PD.qa[k], a = T.rows[P[p][0]], b = T.rows[P[p][1]];
      box.innerHTML = '';
      U.table(box, ['answer at'].concat(T.idx.map(function (i) { return LH.ORD(i + 1); })), [
        [P[p][0]].concat(a.map(function (v) { return U.f(v, 1); })), [P[p][1]].concat(b.map(function (v) { return U.f(v, 1); })),
        { cls: 'hi', cells: ['difference'].concat(a.map(function (v, j) { return (b[j] - v >= 0 ? '+' : '') + U.f(b[j] - v, 1); })) }]);
      const mx = Math.max.apply(null, a.map(function (v, j) { return Math.abs(b[j] - v); }));
      note.innerHTML = 'Largest difference at any position: <b>' + U.f(mx, 1) + ' points</b>, against a best-to-worst swing of ' + U.f(Math.max.apply(null, a) - Math.min.apply(null, a), 1) + ' points within one model. The longer window changes almost nothing.';
    }
    draw();
  };

  W.gapBars = function (host) {
    Book.head(host, 'How deep is the U?', 'Best-position minus worst-position accuracy, in points. Six models are computed from arXiv Table 6 (20 documents); the rest are the paper’s own rounded statements in §4.1, §4.3 and App. E.');
    const box = el('div', null, host), note = U.out(host), T = PD.qa[20], X = PD.text, rows = [];
    Object.keys(T.rows).forEach(function (m) { const v = T.rows[m]; rows.push({ label: m, value: Math.max.apply(null, v) - Math.min.apply(null, v), color: COL[m], note: U.f(Math.max.apply(null, v) - Math.min.apply(null, v), 1) + ' (computed)' }); });
    [['MPT-30B (base)', X.mptBaseGap, 'nearly 10 (§4.3)'], ['Llama-2-13B (base)', X.llama13Gap, '20 (App. E)'], ['Llama-2-13B-chat', X.llama13ChatGap, '10 (App. E)'], ['Flan-UL2, within 2,048 tokens', X.ul2Gap, '1.9 (§4.1)']].forEach(function (r) { rows.push({ label: r[0], value: r[1], color: C.grey, note: r[2] }); });
    U.hbars(box, rows, { lw: 220, min: 0, max: 25, ticks: [0, 5, 10, 15, 20, 25], rowH: 22 });
    note.innerHTML = 'Instruction tuning shrinks the gap (MPT-30B: nearly 10 → MPT-30B-Instruct: ' + U.f(Math.max.apply(null, T.rows['MPT-30B-Instruct']) - Math.min.apply(null, T.rows['MPT-30B-Instruct']), 1) + ' computed, “around 4%” in §4.3; Llama-2-13B: 20 → 10) but does not remove it.';
  };

  W.odqaCost = function (host) {
    Book.head(host, 'What more passages cost', 'Input length grows in a straight line with the number of passages: about 147 GPT-3.5 tokens each, fitted from the 10-, 20- and 30-document averages (arXiv Tables 2–4). The accuracy figures are §5’s.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host), d = PD.tok;
    // least-squares line through (10, d10), (20, d20), (30, d30) for the GPT-3.5 tokenizer
    const xs = [10, 20, 30], ys = [d.d10[2][0], d.d20[2][0], d.d30[2][0]], mx = 20, my = (ys[0] + ys[1] + ys[2]) / 3;
    const slope = xs.reduce(function (a, x, i) { return a + (x - mx) * (ys[i] - my); }, 0) / 200, icpt = my - slope * mx;
    let k = 50;
    Book.slider(ctr, 'retrieved passages k', 5, 50, 5, k, function (v) { k = +v; draw(); });
    function tok(n) { return icpt + slope * n; }
    function draw() {
      U.hbars(box, [5, 10, 20, 30, 40, 50].map(function (n) { return { label: n + ' passages', value: tok(n), color: n === k ? C.purple : n <= 20 ? C.green : C.grey, note: U.int(tok(n)) + ' tokens' }; }), { lw: 110, min: 0, max: 7600, rowH: 22 });
      note.innerHTML = 'Fitted: tokens ≈ ' + U.f(icpt, 1) + ' + ' + U.f(slope, 2) + ' × k. ' + k + ' passages ≈ <b>' + U.int(tok(k)) + '</b> tokens, ' + U.f(tok(k) / tok(20), 2) + '× the input of 20 passages. ' +
        (k > 20 ? 'Going from 20 to 50 passages bought only about 1.5 points for GPT-3.5-Turbo and 1 for Claude-1.3 (§5), for 2.5× the reading.' : 'Up to about 20 passages, extra retrieval still paid off in the paper’s case study (Figure 11).');
    }
    draw();
  };

  W.sandwich = function (host) {
    Book.head(host, 'Three ways to order retrieved passages', 'Each box is a retrieved passage, labelled with its retriever rank (1 = judged most relevant; darker = higher). The orders are computed; the paper itself only tested retriever order and random order.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    let k = 10;
    Book.slider(ctr, 'passages', 4, 20, 1, k, function (v) { k = +v; draw(); });
    function orders() {
      const r = []; for (let i = 1; i <= k; i++) r.push(i);
      const front = [], back = []; r.forEach(function (x, i) { (i % 2 ? back : front).push(x); });
      return [['retriever order', r], ['reversed (best last)', r.slice().reverse()], ['sandwich (best at both edges)', front.concat(back.reverse())]];
    }
    function draw() {
      const O = orders(), cw = Math.min(40, 520 / k), lw = 210, s = U.svg((box.innerHTML = '', box), lw + k * cw + 10, O.length * 46 + 24, 360);
      O.forEach(function (o, row) {
        U.text(s, lw - 10, 30 + row * 46, o[0], { a: 'end', s: 12 });
        o[1].forEach(function (rank, i) {
          const t = 1 - (rank - 1) / Math.max(1, k - 1);
          Book.svg('rect', { x: lw + i * cw + 1, y: 12 + row * 46, width: cw - 2, height: 30, rx: 3, fill: U.rgba('#6b3fa0', 0.12 + 0.8 * t), stroke: 'var(--line)' }, s);
          U.text(s, lw + i * cw + cw / 2, 31 + row * 46, String(rank), { s: 11, b: rank <= 2 });
        });
      });
      U.text(s, lw, O.length * 46 + 20, 'start of the input', { a: 'start', s: 10.5 }); U.text(s, lw + k * cw, O.length * 46 + 20, 'end, then the question', { a: 'end', s: 10.5 });
      const sw = O[2][1], mid = sw[Math.floor((k - 1) / 2)];
      note.innerHTML = 'In the sandwich order the top two ranks sit at positions 1 and ' + k + ', and the middle position holds rank ' + mid + ' of ' + k + '. If the retriever’s ranking is good, the weak passages land where the paper found models look least.';
    }
    draw();
  };
})();
