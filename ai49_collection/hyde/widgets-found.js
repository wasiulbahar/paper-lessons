/* Part I widgets: the idea, search, BM25, vectors, dense retrieval, the contrastive loss, the transfer gap, Contriever's crops,
   mean pooling, temperature, writing one word at a time, instructions and the metrics. Toy models come from toy-weights.js
   (window.HYW) through lab.js; paper numbers from paper-data.js (window.PD). */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, WK = window.WK, RG = window.RG, BT = window.BT, HY = window.HY;
  const C = { q: '#2f855a', hyde: '#c0392b', rel: '#2b6cb0', bm: '#b7791f', dpr: '#6b46c1', base: '#718096', ft: '#1f7a7a', ok: '#2f855a', bad: '#c0392b' };
  W.C = C;
  const need = function (host) { if (L.has()) return true; U.note(host, 'The stored toy models did not load.'); return false; };
  W.need = need;
  const mark = function (b) { return b ? '<span class="ok">✓ relevant</span>' : ''; };
  W.mark = mark;
  const ord = function (n) { return n > 560 ? 'not found' : '#' + n; };
  W.ord = ord;
  const taskSel = function (ctr, v, on) { return Book.select(ctr, 'kind', L.TASKS, v, on); };
  W.taskSel = taskSel;
  const answers = function (task, q) { return task === 'qa' ? q.answers : []; };
  W.answers = answers;

  // ---------- the idea: HyDE on one toy query ----------
  W.heroHyde = function (host) {
    Book.head(host, 'Write a fake answer, then search with it', 'Pick a kind of search and a test query about Tiny Wiki, the made-up encyclopaedia of lesson 21 (toy). The toy writer drafts 8 hypothetical passages; the toy Contriever encodes them; their average is the search vector (Eq. 8, with the query). Compare where the relevant passage lands with the query alone and with HyDE. True answers are highlighted in the drafts.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let task = 'qa', qi = 0, sel;
    taskSel(ctr, task, function (v) { task = v; qi = 0; menu(); draw(); });
    function menu() { if (sel) sel.parentNode.remove(); sel = Book.select(ctr, 'query', L.qMenu(task, 20), 0, function (v) { qi = +v; draw(); }); }
    menu();
    function draw() {
      out.innerHTML = '<p class="muted">writing…</p>';
      U.later(function () {
        const q = L.QS[task][qi], D = L.write(task, qi), h = L.hyde('enc', q.q, D, true), base = L.queryRank('enc', q.q);
        out.innerHTML = '';
        el('div', { html: '<b>Hypothetical passages</b> (3 of 8, most likely first, toy):' }, out);
        const ul = el('ul', null, out); D.slice(0, 3).forEach(function (d) { el('li', { html: L.dHtml(d.text, answers(task, q)) }, ul); });
        const rq = L.rankOf(base.ids, q.rel), rh = L.rankOf(h.rank.ids, q.rel);
        U.table(out, ['rank', 'top passages with HyDE (toy)', ''], h.rank.ids.slice(0, 5).map(function (id, i) { return ['#' + (i + 1), L.pHtml(L.P[id], answers(task, q)), mark(q.rel.indexOf(id) >= 0)]; }));
        note.innerHTML = 'Best rank of a relevant passage among ' + L.P.length + ': query alone <b>' + ord(rq) + '</b>, HyDE <b>' + ord(rh) + '</b> (toy). nDCG@10: query ' + U.f(HY.metrics(base.ids, q.rel).ndcg10) + ', HyDE ' + U.f(HY.metrics(h.rank.ids, q.rel).ndcg10) + '.';
      });
    }
    draw();
  };

  // ---------- search: ranking by shared words ----------
  W.searchBasics = function (host) {
    Book.head(host, 'A ranking from shared words', 'Pick a test question. The simplest retriever counts the words a passage shares with the question (ignoring “the”, “is”, “?” and the like) and sorts the corpus by that count. Ties are broken by passage number. See where the relevant passage lands (toy).');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, ''); let qi = 0;
    Book.select(ctr, 'question', L.qMenu('qa', 20), 0, function (v) { qi = +v; draw(); });
    function draw() {
      const q = L.QS.qa[qi], terms = L.bm().terms(q.q);
      const sc = L.P.map(function (p, i) { const ws = {}; p.words.forEach(function (w) { ws[w] = 1; }); return [terms.filter(function (t) { return ws[t]; }).length, i]; });
      sc.sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; });
      out.innerHTML = '';
      el('div', { html: 'query words counted: <code>' + L.esc(terms.join(' ')) + '</code>' }, out);
      U.table(out, ['rank', 'passage', 'shared words', ''], sc.slice(0, 8).map(function (s, i) { return ['#' + (i + 1), L.pHtml(L.P[s[1]], terms), s[0], mark(q.rel.indexOf(s[1]) >= 0)]; }));
      const r = L.rankOf(sc.map(function (s) { return s[1]; }), q.rel), tie = sc.filter(function (s) { return s[0] === sc[0][0]; }).length;
      note.innerHTML = 'The relevant passage is at rank <b>' + ord(r) + '</b>. ' + tie + ' passages share the top count (' + sc[0][0] + ' words): word counting cannot tell them apart, and the passage that states the asked fact often uses other words.';
    }
    draw();
  };

  // ---------- BM25, term by term ----------
  W.bm25Explain = function (host) {
    Book.head(host, 'BM25, one term at a time', 'Pick a test question and one of BM25’s top passages. The table shows each query word’s count in the passage (tf), its rarity (idf over the ' + L.P.length + ' passages) and its contribution; the total is the BM25 score (k₁ = 0.9, b = 0.4; toy).');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, ''); let qi = 0, k = 0, pSel;
    Book.select(ctr, 'question', L.qMenu('qa', 20), 0, function (v) { qi = +v; k = 0; menu(); draw(); });
    function menu() {
      if (pSel) pSel.parentNode.remove();
      const rk = L.bm().rank(L.QS.qa[qi].q).slice(0, 6);
      pSel = Book.select(ctr, 'passage', rk.map(function (x, i) { return { value: i, label: '#' + (i + 1) + ' ' + L.P[x[1]].title + ' (' + U.f(x[0]) + ')' }; }), 0, function (v) { k = +v; draw(); });
    }
    menu();
    function draw() {
      const q = L.QS.qa[qi], bm = L.bm(), rk = bm.rank(q.q), id = rk[k][1], parts = bm.parts(q.q, id), tot = parts.reduce(function (s, p) { return s + p.s; }, 0);
      out.innerHTML = '';
      el('div', { html: L.pHtml(L.P[id], parts.filter(function (p) { return p.f; }).map(function (p) { return p.w; })) + ' ' + mark(q.rel.indexOf(id) >= 0) }, out);
      U.table(out, ['query word', 'tf', 'documents with it', 'idf', 'term score'], parts.map(function (p) { return [L.esc(p.w), p.f, bm.df[p.w] || 0, U.f(p.idf), U.f(p.s)]; }).concat([['<b>total</b>', '', '', '', '<b>' + U.f(tot) + '</b>']]));
      note.innerHTML = 'Passage length ' + parts[0].len + ' counted words; average ' + U.f(bm.avg, 1) + '. The relevant passage ranks <b>' + ord(L.rankOf(rk.map(function (x) { return x[1]; }), q.rel)) + '</b> under BM25.';
    }
    draw();
  };

  // ---------- vectors and the inner product ----------
  W.dotProduct = function (host) {
    Book.head(host, 'The inner product of two arrows', 'Set the direction and length of two 2-D vectors. The inner product is computed both ways: entry by entry, and as length × length × cos(angle).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let a1 = 20, l1 = 1.6, a2 = 70, l2 = 1.2;
    Book.slider(ctr, 'u angle', 0, 359, 1, a1, function (v) { a1 = v; draw(); }, function (v) { return v + '°'; });
    Book.slider(ctr, '‖u‖', 0.2, 2, 0.1, l1, function (v) { l1 = v; draw(); }, function (v) { return U.f(v, 1); });
    Book.slider(ctr, 'v angle', 0, 359, 1, a2, function (v) { a2 = v; draw(); }, function (v) { return v + '°'; });
    Book.slider(ctr, '‖v‖', 0.2, 2, 0.1, l2, function (v) { l2 = v; draw(); }, function (v) { return U.f(v, 1); });
    function draw() {
      const r = Math.PI / 180, u = [l1 * Math.cos(a1 * r), l1 * Math.sin(a1 * r)], v = [l2 * Math.cos(a2 * r), l2 * Math.sin(a2 * r)];
      box.innerHTML = ''; const s = U.svg(box, 300, 240), X = function (x) { return 150 + 55 * x; }, Y = function (y) { return 120 - 55 * y; };
      U.arrow(s, X(-2.4), Y(0), X(2.4), Y(0), { color: 'var(--line)', w: 1 }); U.arrow(s, X(0), Y(-2), X(0), Y(2), { color: 'var(--line)', w: 1 });
      U.arrow(s, X(0), Y(0), X(u[0]), Y(u[1]), { color: C.rel, w: 2.4 }); U.text(s, X(u[0] * 1.12), Y(u[1] * 1.12), 'u', { b: 1, c: C.rel });
      U.arrow(s, X(0), Y(0), X(v[0]), Y(v[1]), { color: C.hyde, w: 2.4 }); U.text(s, X(v[0] * 1.12), Y(v[1] * 1.12), 'v', { b: 1, c: C.hyde });
      const dot = u[0] * v[0] + u[1] * v[1], th = ((a2 - a1) % 360 + 360) % 360, cos = Math.cos(th * r);
      note.innerHTML = 'u = (' + U.f(u[0]) + ', ' + U.f(u[1]) + '), v = (' + U.f(v[0]) + ', ' + U.f(v[1]) + ')<br>entry by entry: ' + U.f(u[0]) + '·' + U.f(v[0]) + ' + ' + U.f(u[1]) + '·' + U.f(v[1]) + ' = <b>' + U.f(dot, 3) + '</b><br>‖u‖‖v‖cos θ = ' + U.f(l1, 1) + ' · ' + U.f(l2, 1) + ' · cos ' + th + '° = <b>' + U.f(l1 * l2 * cos, 3) + '</b>';
    }
    draw();
  };

  // ---------- dense retrieval with lesson 21's DPR ----------
  W.denseSpace = function (host) {
    Book.head(host, 'Dense retrieval: one inner product per passage', 'Pick a test question. Lesson 21’s toy DPR encodes it with its question encoder and scores all ' + L.P.length + ' passages by the inner product with their stored vectors (Eq. 1). The question encoder and the passage encoder are different networks trained together on labelled pairs (toy).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, ''); let qi = 0;
    Book.select(ctr, 'question', L.qMenu('qa', 20), 0, function (v) { qi = +v; draw(); });
    function draw() {
      out.innerHTML = '<p class="muted">encoding…</p>';
      U.later(function () {
        const q = L.QS.qa[qi], D = L.dpr(), vq = D.net.embedQ(q.q), rk = HY.rank(vq, D.idx);
        out.innerHTML = '';
        U.table(out, ['rank', 'passage', '⟨v_q, v_d⟩', ''], rk.ids.slice(0, 5).map(function (id, i) { return ['#' + (i + 1), L.pHtml(L.P[id], q.answers), U.f(rk.s[id]), mark(q.rel.indexOf(id) >= 0)]; }));
        const sc = rk.s.slice().sort(function (a, b) { return a - b; });
        note.innerHTML = 'v_q has ' + vq.length + ' numbers. Scores over the corpus run from ' + U.f(sc[0]) + ' to ' + U.f(sc[sc.length - 1]) + ' (median ' + U.f(sc[sc.length >> 1]) + '). The relevant passage scores ' + U.f(rk.s[q.rel[0]]) + ', rank <b>' + ord(L.rankOf(rk.ids, q.rel)) + '</b>.';
      });
    }
    draw();
  };

  // ---------- InfoNCE on a real batch ----------
  W.infonce = function (host) {
    Book.head(host, 'The contrastive loss on a real batch', 'Eight test questions and their relevant passages, encoded by lesson 21’s toy DPR. Cell (i, j) is the softmax probability that question i picks passage j, at temperature τ. The diagonal holds the right answers; the loss is the mean of −log(diagonal) (toy).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, ''); let tau = 1, start = 0;
    Book.slider(ctr, 'τ', 0.05, 5, 0.05, tau, function (v) { tau = v; draw(); }, function (v) { return U.f(v); });
    Book.button(ctr, 'another batch', function () { start = (start + 8) % 160; draw(); });
    function draw() {
      out.innerHTML = '<p class="muted">encoding…</p>';
      U.later(function () {
        const D = L.dpr(), Q = L.QS.qa.slice(start, start + 8), seen = {}, B = Q.filter(function (q) { if (seen[q.rel[0]]) return false; seen[q.rel[0]] = 1; return true; });
        const vq = B.map(function (q) { return D.net.embedQ(q.q); }), vp = B.map(function (q) { return D.idx[q.rel[0]]; });
        let loss = 0, ok = 0; const P = vq.map(function (a, i) {
          const s = vp.map(function (b) { return BT.dot(a, b) / tau; }), m = Math.max.apply(null, s), e = s.map(function (x) { return Math.exp(x - m); }), z = e.reduce(function (x, y) { return x + y; }, 0), p = e.map(function (x) { return x / z; });
          loss -= Math.log(p[i]) / B.length; if (p.indexOf(Math.max.apply(null, p)) === i) ok++; return p;
        });
        out.innerHTML = '';
        U.table(out, ['question'].concat(B.map(function (_, j) { return 'd' + (j + 1); })), P.map(function (row, i) {
          return ['<small>' + L.esc(B[i].q) + '</small>'].concat(row.map(function (p, j) { return '<span style="display:inline-block;min-width:34px;padding:1px 3px;border-radius:3px;background:' + U.rgba(i === j ? '#2f855a' : '#c0392b', 0.08 + 0.85 * p) + (i === j ? ';font-weight:700' : '') + '">' + U.f(p) + '</span>'; }));
        }));
        note.innerHTML = 'B = ' + B.length + ' pairs. Loss = <b>' + U.f(loss, 3) + '</b> nats; a model that cannot tell the passages apart scores log B = ' + U.f(Math.log(B.length), 3) + '. ' + ok + ' of ' + B.length + ' questions put most probability on their own passage.';
      });
    }
    draw();
  };

  // ---------- the transfer gap, recomputed live ----------
  W.transferGap = function (host) {
    Book.head(host, 'A supervised retriever off its home ground', 'Pick a kind of toy search and press run. The browser scores every test query with BM25, with lesson 21’s untrained toy BERT (mean of its token vectors) and with lesson 21’s toy DPR, trained on Tiny Wiki questions only. nDCG@10 averaged over the queries (toy).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let task = 'qa', job;
    taskSel(ctr, task, function (v) { task = v; });
    Book.button(ctr, 'run', go);
    function go() {
      if (job) job.stop(); const Q = L.QS[task], acc = { bm: [], base: [], dpr: [] }; let i = 0;
      const D = L.dpr(), bidx = L.index('base'), bm = L.bm();
      job = U.run(function () {
        if (i >= Q.length) return false; const q = Q[i++];
        acc.bm.push(HY.metrics(bm.rank(q.q).map(function (x) { return x[1]; }), q.rel).ndcg10);
        acc.base.push(HY.metrics(HY.rank(L.enc('base').embed(HY.qToks(q.q)), bidx).ids, q.rel).ndcg10);
        acc.dpr.push(HY.metrics(HY.rank(D.net.embedQ(q.q), D.idx).ids, q.rel).ndcg10);
      }, draw);
      function draw() {
        const m = function (a) { return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : 0; };
        U.hbars(box, [{ label: 'BM25', value: 100 * m(acc.bm), color: C.bm, note: U.f(100 * m(acc.bm), 1) }, { label: 'untrained BERT', value: 100 * m(acc.base), color: C.base, note: U.f(100 * m(acc.base), 1) }, { label: 'toy DPR (supervised)', value: 100 * m(acc.dpr), color: C.dpr, note: U.f(100 * m(acc.dpr), 1) }], { max: 100, ticks: [0, 25, 50, 75, 100], width: 560, lw: 160 });
        note.innerHTML = i + ' of ' + Q.length + ' ' + task + ' queries scored (toy).';
      }
    }
    go();
  };

  // ---------- Contriever's crops ----------
  W.cropPairs = function (host) {
    Book.head(host, 'Two crops of one article make a positive pair', 'Pick an article and draw crops. Each crop is a random span covering 10–50% of the article, with 10% of its words deleted (the toy’s Contriever settings). The toy Contriever scores the pair, and the first crop against a crop of a different article (the negative).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, ''); let ai = 0, seed = 1;
    Book.select(ctr, 'article', L.W.arts.slice(0, 30).map(function (a, i) { return { value: i, label: a.title }; }), 0, function (v) { ai = +v; draw(); });
    Book.button(ctr, 'new crops', function () { seed++; draw(); });
    function draw() {
      const r = BT.rng(seed * 31 + ai), t = HY.artToks(L.W.arts[ai]), c1 = HY.crop(t, r), c2 = HY.crop(t, r), other = L.W.arts[(ai + 1 + r.int(L.W.arts.length - 1)) % L.W.arts.length], cn = HY.crop(HY.artToks(other), r);
      const e = L.enc('enc'), v1 = e.embed(c1), v2 = e.embed(c2), vn = e.embed(cn);
      out.innerHTML = '';
      U.table(out, ['', 'tokens', 'from'], [['crop 1', L.esc(WK.detok(c1)), L.W.arts[ai].title], ['crop 2 (positive)', L.esc(WK.detok(c2)), L.W.arts[ai].title], ['negative', L.esc(WK.detok(cn)), other.title]]);
      note.innerHTML = 'Inner products under the toy Contriever: ⟨crop 1, crop 2⟩ = <b>' + U.f(BT.dot(v1, v2)) + '</b>, ⟨crop 1, negative⟩ = <b>' + U.f(BT.dot(v1, vn)) + '</b>. Cosines: ' + U.f(L.cos(v1, v2)) + ' and ' + U.f(L.cos(v1, vn)) + '. Training pushes the first above the second, for every pair in a batch at once.';
    }
    draw();
  };

  // ---------- mean pooling ----------
  W.meanPool = function (host) {
    Book.head(host, 'One vector from many: mean pooling', 'Pick a passage. The toy Contriever’s Transformer gives one vector per token; the passage vector is their mean. Bars show how closely each token’s vector points along the mean (cosine). Remove one token and see how far the mean moves and where the passage itself then ranks when searched with that vector (toy).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let pi = 0, drop = -1, dSel;
    Book.select(ctr, 'passage', L.P.slice(0, 40).map(function (p, i) { return { value: i, label: p.title + ' / ' + p.text.slice(0, 40) }; }), 0, function (v) { pi = +v; drop = -1; menu(); draw(); });
    function menu() { if (dSel) dSel.parentNode.remove(); const t = HY.pToks(L.P[pi]); dSel = Book.select(ctr, 'remove', [{ value: -1, label: '(nothing)' }].concat(t.map(function (w, i) { return { value: i, label: w }; })), -1, function (v) { drop = +v; draw(); }); }
    menu();
    function draw() {
      const e = L.enc('enc'), toks = HY.pToks(L.P[pi]), full = ['[CLS]'].concat(toks, ['[SEP]']);
      const X = e.m.encode(new BT.Tape(false), WK.ids(full), full.map(function () { return 0; }), { drop: 0 }).X, d = X.c, rows = [];
      for (let i = 0; i < X.r; i++) rows.push(Array.from(X.v.slice(i * d, (i + 1) * d)));
      const mu = HY.mean(rows);
      U.hbars(box, rows.map(function (r, i) { return { label: full[i], value: Math.max(0, L.cos(r, mu)), note: U.f(L.cos(r, mu)), color: i === drop + 1 ? C.hyde : C.rel }; }), { max: 1, ticks: [0, 0.5, 1], width: 520, lw: 90, rowH: 20 });
      if (drop < 0) { note.innerHTML = full.length + ' tokens, ' + d + ' numbers each; the passage vector is their average (each token weighs 1/' + full.length + ').'; return; }
      const t2 = toks.slice(0, drop).concat(toks.slice(drop + 1)), v2 = e.embed(t2), v1 = e.embed(toks), rk = HY.rank(v2, L.index('enc'));
      note.innerHTML = 'Without “' + L.esc(toks[drop]) + '”: cosine to the full vector <b>' + U.f(L.cos(v1, v2), 3) + '</b>; searched with the edited vector, the passage itself ranks <b>' + ord(L.rankOf(rk.ids, [L.P[pi].id])) + '</b> of ' + L.P.length + '.';
    }
    draw();
  };

  // ---------- temperature on the writer's next-word distribution ----------
  W.temperature = function (host) {
    Book.head(host, 'Temperature reshapes a distribution', 'The toy writer, asked a test question, has written the passage title and the first words; the bars are its probabilities for the next word. Temperature τ raises each probability to the power 1/τ and renormalises: the same as dividing the scores by τ before the softmax (toy).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let qi = 0, tau = 0.7;
    Book.select(ctr, 'question', L.qMenu('qa', 20), 0, function (v) { qi = +v; draw(); });
    Book.slider(ctr, 'τ', 0.1, 3, 0.05, tau, function (v) { tau = v; draw(); }, function (v) { return U.f(v); });
    function draw() {
      const q = L.QS.qa[qi], g = L.gen('d48'), x = HY.gInput('qa', q.q), greedy = HY.sample(g, x, BT.rng(1), { temp: 0 }).ids, cut = Math.min(greedy.length, greedy.indexOf(RG.idx['/']) + 3);
      const pre = greedy.slice(0, Math.max(1, cut)), d = RG.nextDist(g, x, pre), w = d.map(function (p) { return Math.pow(Math.max(p, 1e-30), 1 / tau); }), z = w.reduce(function (a, b) { return a + b; }, 0), p = w.map(function (v) { return v / z; });
      const top = p.map(function (v, i) { return [v, i]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 8);
      const H = -p.reduce(function (s, v) { return s + (v > 0 ? v * Math.log(v) : 0); }, 0);
      box.innerHTML = ''; el('div', { html: 'written so far: <code>' + L.esc(RG.text(pre)) + '</code> …' }, box);
      U.hbars(el('div', null, box), top.map(function (t) { return { label: RG.vocab[t[1]], value: t[0], note: U.f(t[0], 3), color: C.hyde }; }), { max: 1, ticks: [0, 0.5, 1], width: 520, lw: 100 });
      note.innerHTML = 'At τ = ' + U.f(tau) + ': top word ' + U.pct(top[0][0], 1) + ', entropy ' + U.f(H) + ' nats (τ = 1 gives the model’s own distribution; HyDE samples at 0.7).';
    }
    draw();
  };

  // ---------- writing one word at a time ----------
  W.writeStep = function (host) {
    Book.head(host, 'Write a passage one word at a time', 'Pick a test question. The toy writer shows its five most likely next words. Take the most likely one, or sample at τ = 0.7, and watch the log-probability of the passage add up (the chain rule). The end marker &lt;/s&gt; finishes the passage (toy).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, ''); let qi = 0, pre = [], lp = 0, done = false, r = BT.rng(7);
    Book.select(ctr, 'question', L.qMenu('qa', 20), 0, function (v) { qi = +v; reset(); });
    Book.button(ctr, 'most likely', function () { step(0); });
    Book.button(ctr, 'sample', function () { step(0.7); });
    Book.button(ctr, 'reset', reset);
    function reset() { pre = []; lp = 0; done = false; draw(); }
    function step(t) {
      if (done) return; const g = L.gen('d48'), x = HY.gInput('qa', L.QS.qa[qi].q), d = RG.nextDist(g, x, pre); let id = 0;
      if (!t) { for (let j = 1; j < d.length; j++) if (d[j] > d[id]) id = j; } else { let z = 0; const w = d.map(function (p) { const v = Math.pow(Math.max(p, 1e-30), 1 / t); z += v; return v; }); let u = r() * z; while (id < w.length - 1 && (u -= w[id]) > 0) id++; }
      lp += Math.log(Math.max(d[id], 1e-30)); if (id === RG.EOS || pre.length > 30) done = true; else pre.push(id); draw();
    }
    function draw() {
      const g = L.gen('d48'), x = HY.gInput('qa', L.QS.qa[qi].q), d = RG.nextDist(g, x, pre), top = d.map(function (v, i) { return [v, i]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 5);
      out.innerHTML = '';
      el('div', { html: 'passage: <code>' + (pre.length ? L.esc(RG.text(pre)) : '(empty)') + (done ? ' &lt;/s&gt;' : ' …') + '</code>' }, out);
      if (!done) U.table(out, ['next word', 'probability'], top.map(function (t) { return [L.esc(RG.vocab[t[1]]), U.f(t[0], 3)]; }));
      note.innerHTML = pre.length + ' words; log p(passage so far | question) = <b>' + U.f(lp, 2) + '</b> nats, so p = ' + (lp > -700 ? Math.exp(lp).toExponential(2) : '≈ 0') + '.' + (done ? ' Finished.' : '');
    }
    reset();
  };

  // ---------- one writer, three instructions ----------
  W.instructions = function (host) {
    Book.head(host, 'One writer, three instructions', 'The toy writer reads an instruction token and a query. Give the same query to each of its three instructions (most likely passage each). The toy instructions stand for “answer the question”, “verify the claim” and “write about one answer to the list question”; the toy learned them from examples on another Tiny Wiki.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, ''); let src = 'qa', qi = 0, sel;
    Book.select(ctr, 'query from', L.TASKS, src, function (v) { src = v; qi = 0; menu(); draw(); });
    function menu() { if (sel) sel.parentNode.remove(); sel = Book.select(ctr, 'query', L.qMenu(src, 20), 0, function (v) { qi = +v; draw(); }); }
    menu();
    function draw() {
      const q = L.QS[src][qi], g = L.gen('d48');
      out.innerHTML = '';
      U.table(out, ['instruction', 'token', 'most likely passage (toy)'], ['qa', 'claim', 'list'].map(function (t) {
        const d = HY.sample(g, HY.gInput(t, q.q), BT.rng(1), { temp: 0 });
        return [L.esc(HY.INST_TEXT[t]) + (t === src ? ' <b>(matches)</b>' : ''), '<code>' + L.esc(HY.INST[t]) + '</code>', L.dHtml(RG.text(d.ids))];
      }));
      note.innerHTML = 'Query: <code>' + L.esc(q.q) + '</code>. Only the instruction token changes between the rows.';
    }
    draw();
  };

  // ---------- the metrics by hand ----------
  W.metricsByHand = function (host) {
    Book.head(host, 'Score a ranking by hand', 'Tick the ranks that hold a relevant document and set how many relevant documents exist in total. The four metrics of the paper’s tables are recomputed (binary relevance, as in the toy).');
    const ctr = el('div', { class: 'controls' }, host), grid = el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin:6px 0' }, host), out = el('div', null, host); let tot = 2; const R = [false, true, false, false, true, false, false, false, false, false];
    Book.slider(ctr, 'relevant documents in total', 1, 10, 1, tot, function (v) { tot = v; draw(); });
    R.forEach(function (_, i) { const lab = el('label', { style: 'font:13px var(--font-ui)' }, grid); const c = el('input', { type: 'checkbox' }, lab); c.checked = R[i]; c.addEventListener('change', function () { R[i] = c.checked; draw(); }); lab.appendChild(document.createTextNode(' #' + (i + 1))); });
    function draw() {
      const n = R.filter(Boolean).length, total = Math.max(tot, n), rel = [], ranked = [];
      for (let i = 0; i < 10; i++) { ranked.push(i); if (R[i]) rel.push(i); }
      for (let k = rel.length; k < total; k++) rel.push(100 + k);   // relevant documents outside the top ten
      const m = HY.metrics(ranked, rel, [5, 10]);
      U.table(out, ['metric', 'value', 'how'], [
        ['nDCG@10', U.f(m.ndcg10, 3), 'DCG ' + U.f(m.ndcg10 * idcg(total), 3) + ' / ideal ' + U.f(idcg(total), 3)],
        ['MRR', U.f(m.mrr, 3), n ? '1 / ' + (R.indexOf(true) + 1) : 'no relevant document in the list'],
        ['AP', U.f(m.map, 3), 'sum of precision at each relevant rank / ' + total],
        ['Recall@5', U.f(m.r5, 3), 'relevant in top 5 / ' + total], ['Recall@10', U.f(m.r10, 3), 'relevant in top 10 / ' + total]]);
    }
    function idcg(t) { let s = 0; for (let i = 0; i < Math.min(t, 10); i++) s += 1 / Math.log2(i + 2); return s; }
    draw();
  };
})();
