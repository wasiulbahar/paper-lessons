/* Part I widgets: the idea, the context window, attention, the causal mask, ALiBi, retrieval and the answer metric.
   Paper numbers come from window.PD (paper-data.js); anything else is computed here and says so. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, PD = window.PD;
  const ORD = function (n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  const LH = window.LH = window.LH || {}; LH.ORD = ORD;

  // a stack of k documents with the gold one marked, plus the measured accuracy there
  function stack(host, k, gold, opt) {
    const w = 640, h = 92, s = U.svg(host, w, h, 360), cw = (w - 20) / k;
    for (let i = 0; i < k; i++) {
      const g = i === gold, x = 10 + i * cw;
      Book.svg('rect', { x: x + 1, y: 14, width: cw - 2, height: 46, rx: 3, fill: g ? C.orange : 'var(--panel)', stroke: g ? C.orange : 'var(--line)' }, s);
      for (let l = 0; l < 4; l++) Book.svg('line', { x1: x + 4, x2: x + cw - 5, y1: 24 + l * 9, y2: 24 + l * 9, stroke: g ? '#fff' : 'var(--line)', 'stroke-width': 1.5 }, s);
      if (k <= 20 || i % 5 === 0 || i === k - 1) U.text(s, x + cw / 2, 76, String(i + 1), { s: 10 });
    }
    U.text(s, 10, 9, 'start of the input', { a: 'start', s: 10.5 }); U.text(s, w - 10, 9, 'end, then the question →', { a: 'end', s: 10.5 });
    return s;
  }

  W.heroDemo = function (host) {
    Book.head(host, 'Move the answer through twenty documents', 'GPT-3.5-Turbo, 20 documents, one holds the answer. The slider steps through the five places the paper measured. Paper numbers (arXiv Table 6, Table 1).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host), T = PD.qa[20], m = 'GPT-3.5-Turbo';
    let i = 0;
    Book.slider(ctr, 'answer document at', 0, T.idx.length - 1, 1, i, function (v) { i = +v; draw(); }, function (v) { return ORD(T.idx[v] + 1) + ' of 20'; });
    function draw() {
      box.innerHTML = ''; stack(box, 20, T.idx[i]);
      const a = T.rows[m][i], cb = PD.cb[m];
      note.innerHTML = 'Accuracy with the answer document ' + ORD(T.idx[i] + 1) + ': <b>' + U.f(a, 1) + '%</b>. With no documents at all (closed book): ' + U.f(cb, 1) + '%. ' +
        (a < cb ? '<b style="color:' + C.red + '">Here the documents make it worse than none.</b>' : 'Here the documents help by ' + U.f(a - cb, 1) + ' points (computed).');
    }
    draw();
  };

  W.ideaGap = function (host) {
    Book.head(host, 'Best place, worst place, no documents', 'Each model with 20 documents: accuracy at its best and worst measured position, and with no documents (closed book). Paper numbers; the gaps are computed.');
    const box = el('div', null, host), note = U.out(host), T = PD.qa[20], rows = [];
    Object.keys(T.rows).forEach(function (m) {
      const v = T.rows[m], hi = Math.max.apply(null, v), lo = Math.min.apply(null, v);
      rows.push({ label: m + ': best', value: hi, color: C.green, note: U.f(hi, 1) + '% (' + ORD(T.idx[v.indexOf(hi)] + 1) + ')' });
      rows.push({ label: 'worst', value: lo, color: C.red, note: U.f(lo, 1) + '% (' + ORD(T.idx[v.indexOf(lo)] + 1) + '), gap ' + U.f(hi - lo, 1) });
      rows.push({ label: 'closed book', value: PD.cb[m], color: C.grey, note: U.f(PD.cb[m], 1) + '%' });
    });
    U.hbars(box, rows, { lw: 200, min: 0, max: 85, ticks: [0, 20, 40, 60, 80], rowH: 21 });
    note.innerHTML = 'Every model is best at the 1st or 20th position. GPT-3.5-Turbo’s worst (53.8%) is below its closed-book 56.1%; the largest gap is GPT-3.5-Turbo’s, 22.0 points (computed).';
  };

  W.ctxCount = function (host) {
    Book.head(host, 'Does the input fit?', 'Tokens per input for each experiment (arXiv Tables 2–4: average ± spread, and the longest), against each model’s context window (§2.2). 4K means 4,096 tokens here.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    const S = [['cb', 'closed book'], ['oracle', 'oracle (1 document)'], ['d10', '10 documents'], ['d20', '20 documents'], ['d30', '30 documents'], ['kv75', '75 key-value pairs'], ['kv140', '140 key-value pairs'], ['kv300', '300 key-value pairs']];
    // model, its window, and which tokenizer row (App. F: MPT-30B and -Instruct share one; GPT-3.5 and Claude counts are the same)
    const M = [['LongChat-13B (16K)', 16384, 0], ['MPT-30B-Instruct', 8192, 1], ['GPT-3.5-Turbo', 4096, 2], ['GPT-3.5-Turbo (16K)', 16384, 2], ['Claude-1.3', 8192, 3], ['Claude-1.3 (100K)', 100000, 3]];
    let s = 'd30';
    Book.select(ctr, 'experiment:', S.map(function (x) { return { value: x[0], label: x[1] }; }), s, function (v) { s = v; draw(); });
    function draw() {
      const T = PD.tok[s];
      U.table((box.innerHTML = '', box), ['model', 'window', 'tokens: average ± sd', 'longest', 'fits?'], M.map(function (m) {
        const t = T[m[2]], ok = t[2] <= m[1];
        return { cls: ok ? '' : 'hi', cells: [m[0], U.int(m[1]), U.f(t[0], 1) + ' ± ' + U.f(t[1], 1), U.int(t[2]), ok ? 'yes' : '<b style="color:' + C.red + '">no</b>'] };
      }));
      const no = M.filter(function (m) { return T[m[2]][2] > m[1]; }).map(function (m) { return m[0]; });
      note.innerHTML = no.length ? 'Too long for: <b>' + no.join(', ') + '</b>. Those models could not be run on every input of this setting.' : 'Every input fits every model.';
    }
    draw();
  };

  W.attnLookup = function (host) {
    Book.head(host, 'One right key among many near-misses', 'The query matches the gold key with score s_gold and each distractor with s_dist. Softmax shares out the attention. Computed live; the scores are illustrative.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    let g = 3, d = 1, n = 19;
    Book.slider(ctr, 's_gold', 0, 6, 0.1, g, function (v) { g = +v; draw(); }, function (v) { return U.f(v, 1); });
    Book.slider(ctr, 's_dist', 0, 6, 0.1, d, function (v) { d = +v; draw(); }, function (v) { return U.f(v, 1); });
    Book.slider(ctr, 'distractors', 1, 299, 1, n, function (v) { n = +v; draw(); });
    function wg(nn) { return Math.exp(g) / (Math.exp(g) + nn * Math.exp(d)); }
    function draw() {
      const pts = []; for (let k = 1; k <= 300; k += (k < 30 ? 1 : 5)) pts.push([k, wg(k)]);
      U.lines(box, [{ name: 'weight on the gold key', color: C.orange, points: pts }, { name: 'you are here', color: C.purple, points: [[n, wg(n)]], marker: 'circle' }],
        { xmin: 1, xmax: 300, ymin: 0, ymax: 1, xlabel: 'number of distractors', ylabel: 'weight', yfmt: function (v) { return U.pct(v); } });
      note.innerHTML = 'w_gold = e^' + U.f(g, 1) + ' / (e^' + U.f(g, 1) + ' + ' + n + ' × e^' + U.f(d, 1) + ') = <b>' + U.f(wg(n), 3) + '</b>; each distractor gets ' + U.f(Math.exp(d) / (Math.exp(g) + n * Math.exp(d)), 4) + '. ' +
        (wg(n) < 0.5 ? 'The distractors together outweigh the gold key: the output is mostly a blend of wrong values.' : 'The gold key still holds most of the weight.');
    }
    draw();
  };

  W.causalMask = function (host) {
    Book.head(host, 'Who can see the question?', 'A prompt of documents and a question, read left to right. Each row is a position; shaded cells are what it may attend to. Rows that can see the question are marked.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    let place = 'after';
    Book.select(ctr, 'question placed:', [{ value: 'after', label: 'after the documents (standard)' }, { value: 'both', label: 'before and after (query-aware)' }], place, function (v) { place = v; draw(); });
    function draw() {
      const seg = (place === 'both' ? ['Q'] : []).concat(['D1', 'D2', 'D3', 'D4', 'D5', 'Q']), n = seg.length, c = 34, lw = 46, s = U.svg((box.innerHTML = '', box), lw + n * c + 150, 30 + n * c, 320);
      seg.forEach(function (t, j) { U.text(s, lw + j * c + c / 2, 18, t, { s: 12, b: t === 'Q' }); });
      let seen = 0;
      seg.forEach(function (t, i) {
        U.text(s, lw - 8, 30 + i * c + c / 2 + 4, t, { a: 'end', s: 12, b: t === 'Q' });
        let sees = false;
        seg.forEach(function (u, j) {
          const ok = j <= i; if (ok && u === 'Q') sees = true;
          Book.svg('rect', { x: lw + j * c + 2, y: 30 + i * c + 2, width: c - 4, height: c - 4, rx: 3, fill: ok ? (u === 'Q' ? C.orange : U.rgba('#6b3fa0', 0.35)) : 'var(--panel)', stroke: 'var(--line)' }, s);
        });
        if (t !== 'Q' && sees) seen++;
        U.text(s, lw + n * c + 10, 30 + i * c + c / 2 + 4, t === 'Q' ? '' : sees ? '✓ has seen the question' : '✗ question not seen yet', { a: 'start', s: 11 });
      });
      note.innerHTML = place === 'after' ? 'No document position can see the question: the model builds its picture of every document before it knows what will be asked.' : 'All ' + seen + ' document positions have already read the question, so they can be shaped by it. This is the paper’s query-aware contextualization (§4.2).';
    }
    draw();
  };

  W.alibiBias = function (host) {
    Book.head(host, 'ALiBi’s built-in preference for recent tokens', 'Each head subtracts slope × distance from its scores. With equal content scores, how much attention can one token d positions back get, among n tokens? Computed live from the ALiBi formula.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    let A = 8, n = 2000, d = 1000;
    Book.select(ctr, 'heads:', [{ value: 4, label: '4 (the book’s toy)' }, { value: 8, label: '8' }], A, function (v) { A = +v; draw(); });
    Book.slider(ctr, 'tokens n', 50, 8000, 50, n, function (v) { n = +v; if (d >= n) d = n - 1; draw(); }, U.int);
    Book.slider(ctr, 'distance d', 0, 7999, 1, d, function (v) { d = Math.min(+v, n - 1); draw(); }, U.int);
    function share(m, dd) { // e^{-m dd} / sum_{j=0}^{n-1} e^{-m j}  (geometric series)
      const r = Math.exp(-m); return Math.exp(-m * dd) * (1 - r) / (1 - Math.pow(r, n));
    }
    function draw() {
      const sl = []; for (let h = 1; h <= A; h++) sl.push(Math.pow(2, -8 * h / A));
      const ser = sl.map(function (m, h) { const pts = []; for (let k = 0; k <= 60; k++) { const dd = Math.round(k * (n - 1) / 60); pts.push([dd, Math.log10(Math.max(1e-12, share(m, dd) * n))]); } return { name: 'slope 1/' + U.int(1 / m), color: [C.red, C.orange, C.gold, C.green, C.teal, C.blue, C.purple, C.pink][h], points: pts }; });
      U.lines(box, ser, { xmin: 0, xmax: n - 1, ymin: -6, ymax: 2, xlabel: 'distance back (tokens)', ylabel: 'share × n (log)', yfmt: function (v) { return U.p10(Math.round(v)); } });
      note.innerHTML = 'A token ' + U.int(d) + ' back gets, per head: ' + sl.map(function (m) { const v = share(m, d) * n; return '1/' + U.int(1 / m) + ': <b>' + (v < 0.001 ? '&lt;0.001' : U.f(v, 3)) + '×</b>'; }).join(', ') +
        ' its fair share 1/n. Steep heads all but ignore distant tokens; only the flattest heads give far tokens a fair hearing, unless the content score is much higher.';
    }
    draw();
  };

  W.ragPipe = function (host) {
    Book.head(host, 'Retrieve, then read: a real example', 'A real NaturalQuestions question and its 20 passages from the paper’s released data: the gold passage and the retriever’s top 19 passages without an answer. Pick how many go into the prompt.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host), RQ = window.RQ;
    let e = 0, k = 10;
    Book.select(ctr, 'question:', RQ.ex.map(function (x, i) { return { value: i, label: x.q }; }), e, function (v) { e = +v; draw(); });
    Book.slider(ctr, 'passages in prompt', 1, 20, 1, k, function (v) { k = +v; draw(); });
    function draw() {
      const x = RQ.ex[e]; box.innerHTML = '';
      el('div', { class: 'note', html: '<b>Question:</b> ' + U.esc(x.q) + '<br><b>Accepted answers:</b> ' + x.a.map(U.esc).join(' · ') }, box);
      const rows = x.docs.map(function (d, i) { return { cls: i < k ? (i === 0 ? 'hi' : '') : '', cells: [i < k ? '✓' : '', i === 0 ? '<b>gold</b>' : 'distractor ' + i, U.esc(d[0]), U.int(d[1].split(/\s+/).length) + ' words'] }; });
      U.table(box, ['in prompt', 'passage', 'title', 'length'], rows);
      const words = x.docs.slice(0, k).reduce(function (a, d) { return a + d[1].split(/\s+/).length; }, 0);
      note.innerHTML = k + ' passages, ' + U.int(words) + ' words of reading (computed). The gold passage is in, because the paper always includes it; a real retriever would have to rank it high enough first.';
    }
    draw();
  };

  // SQuAD-style normalisation, as in metrics.py normalize_answer (L8–27), then best_subspan_em (L30–37)
  const PUNCT = /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/g;
  LH.norm = function (s) {
    return s.toLowerCase().replace(PUNCT, '').replace(/(?<![\p{L}\p{N}_])(a|an|the)(?![\p{L}\p{N}_])/gu, ' ').split(/\s+/).filter(Boolean).join(' ');
  };
  W.emLab = function (host) {
    Book.head(host, 'The paper’s answer check', 'Type a model output and the accepted answers (separate them with |). The check normalises both, then tests for a substring, as metrics.py does.');
    const ctr = el('div', { class: 'controls', style: 'flex-direction:column;align-items:stretch' }, host), box = el('div', null, host), note = U.out(host);
    const out = el('input', { type: 'text', value: 'The first Nobel Prize in Physics went to Wilhelm Röntgen.', style: 'width:100%' }, ctr);
    const gold = el('input', { type: 'text', value: 'Wilhelm Conrad Röntgen | Röntgen', style: 'width:100%' }, ctr);
    [out, gold].forEach(function (i) { i.addEventListener('input', draw); });
    function draw() {
      const p = LH.norm(out.value), gs = gold.value.split('|').map(function (g) { return g.trim(); }).filter(Boolean);
      const rows = gs.map(function (g) { const n = LH.norm(g), hit = n.length > 0 && p.indexOf(n) >= 0; return [U.esc(g), '<code>' + U.esc(n) + '</code>', hit ? '<b style="color:' + C.green + '">found</b>' : 'not found']; });
      box.innerHTML = ''; el('div', { class: 'note', html: 'Normalised output: <code>' + U.esc(p) + '</code>' }, box);
      U.table(box, ['accepted answer', 'normalised', 'in the output?'], rows);
      const ok = rows.some(function (r) { return /found<\/b>/.test(r[2]); });
      note.innerHTML = 'Score: <b>' + (ok ? 1 : 0) + '</b>. ' + (ok ? 'At least one accepted answer appears, so the output counts as correct.' : 'No accepted answer appears exactly, so the output counts as wrong, even if a person would accept it.');
    }
    draw();
  };
})();
