/* Part I widgets: open-domain QA, passages, sparse retrieval (TF-IDF, BM25, inverted index), vocabulary mismatch, vectors and
   similarity, search cost, cross- vs bi-encoders, softmax, answer matching and top-k accuracy. Everything is computed on Tiny Wiki
   (wiki.js) or from paper-data.js. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, WK = window.WK, PD = window.PD, BT = window.BT;
  const C = { bm: '#b7791f', dpr: '#4553b8', hy: '#2f855a', ok: '#2f855a', bad: '#c0392b', gray: '#718096' };
  W.C = C;
  const mark = function (text, words, cls) { // highlight whole words of `words` in text
    const set = {}; words.forEach(function (w) { set[w] = 1; });
    return text.split(' ').map(function (w) { return set[w.toLowerCase()] ? '<mark class="' + (cls || '') + '">' + U.esc(w) + '</mark>' : U.esc(w); }).join(' ');
  };
  W.mark = mark;
  const pText = function (p, ans) {
    let t = '<b>' + U.esc(p.title) + '</b> <span style="color:var(--muted)">[SEP]</span> ' + U.esc(p.text);
    if (ans) ans.forEach(function (a) { t = t.replace(new RegExp('\\b' + a + '\\b', 'g'), '<mark>' + a + '</mark>'); });
    return t;
  };
  W.pText = pText;
  const qMenu = function (Q) { return L.pickQs(Q, 15).map(function (q, i) { return { value: i, label: q.q }; }); };

  // ---------- open-domain QA: retrieve, then read ----------
  W.odqaFlow = function (host) {
    Book.head(host, 'Retrieve, then read', 'Pick a question about Tiny Wiki. Step 1, the retriever (here BM25) scores all ' + L.P.length + ' passages and keeps the top k. Step 2, a reader would look for the answer only inside those k passages. Passages that contain the answer string are marked ✓.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const Qs = L.pickQs(L.W.test, 15); let qi = 0, k = 3;
    Book.select(ctr, 'question', qMenu(L.W.test), 0, function (v) { qi = +v; draw(); });
    Book.slider(ctr, 'k', 1, 8, 1, k, function (v) { k = v; draw(); });
    function draw() {
      const q = Qs[qi], r = L.bm().rank(q.q).slice(0, k);
      box.innerHTML = '';
      const svg = U.svg(box, 640, 74, 420);
      U.box(svg, 4, 18, 150, 40, { t: 'question' }); U.arrow(svg, 156, 38, 196, 38);
      U.box(svg, 198, 10, 170, 56, { fill: 'var(--accent-soft)' }); U.text(svg, 283, 34, 'retriever', { b: 1 }); U.text(svg, 283, 52, L.P.length + ' → ' + k + ' passages', { s: 11 });
      U.arrow(svg, 370, 38, 410, 38);
      U.box(svg, 412, 10, 130, 56); U.text(svg, 477, 34, 'reader', { b: 1 }); U.text(svg, 477, 52, 'reads ' + k + ' passages', { s: 11 });
      U.arrow(svg, 544, 38, 576, 38); U.text(svg, 606, 42, 'answer', { s: 12 });
      U.table(box, ['rank', 'BM25', 'passage', 'answer?'], r.map(function (x, i) { const p = L.P[x[1]], ok = WK.hasAnswer(p, q.answers); return [i + 1, U.f(x[0], 2), pText(p, ok ? q.answers : null), ok ? '<span class="ok">✓</span>' : '·']; }));
      const hit = r.some(function (x) { return WK.hasAnswer(L.P[x[1]], q.answers); });
      note.innerHTML = 'Question: <b>' + U.esc(q.q) + '</b> (answer: <b>' + U.esc(q.answers[0]) + '</b>). ' + (hit ? 'An answer-bearing passage is in the top ' + k + ', so a perfect reader could answer.' : '<span class="bad">No passage in the top ' + k + ' contains the answer: whatever the reader does, it cannot be right.</span>') + ' The reader never sees the other ' + (L.P.length - k) + ' passages.';
    }
    draw();
  };

  // ---------- passages: articles cut into blocks ----------
  W.passageSplit = function (host) {
    Book.head(host, 'Cutting articles into passages', 'The paper cuts every Wikipedia article into disjoint blocks of 100 words and puts the article title and [SEP] in front of each block. Tiny Wiki uses blocks of sentences. Change the block size and watch the number of passages and the length of each one.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let ai = 0, n = 2;
    Book.select(ctr, 'article', L.W.arts.slice(0, 40).map(function (a, i) { return { value: i, label: a.title + ' (' + a.entity.kind + ')' }; }), 0, function (v) { ai = +v; draw(); });
    Book.slider(ctr, 'sentences per passage', 1, 5, 1, n, function (v) { n = v; draw(); });
    function draw() {
      const a = L.W.arts[ai], rows = [];
      for (let i = 0; i < a.sents.length; i += n) { const t = a.sents.slice(i, i + n).map(function (s) { return s.text; }).join(' '), toks = WK.tokenize(a.title).concat(['[SEP]'], WK.tokenize(t)); rows.push([rows.length + 1, '<b>' + U.esc(a.title) + '</b> [SEP] ' + U.esc(t), toks.length + 2]); }
      box.innerHTML = ''; U.table(box, ['#', 'passage (title [SEP] text)', 'tokens incl. [CLS], [SEP]'], rows);
      let tot = 0, words = 0; L.W.arts.forEach(function (x) { tot += Math.ceil(x.sents.length / n); x.sents.forEach(function (s) { words += WK.basic(s.text).length; }); });
      note.innerHTML = 'This article: ' + a.sents.length + ' sentences → ' + rows.length + ' passages. Whole Tiny Wiki: ' + L.W.arts.length + ' articles, ' + U.int(words) + ' words → <b>' + U.int(tot) + ' passages</b> of ' + n + ' sentence' + (n > 1 ? 's' : '') + '. The book uses 2 sentences (' + L.P.length + ' passages). The paper: ' + U.int(PD.corpus.passages) + ' passages of ' + PD.corpus.words + ' words from the ' + PD.corpus.dump + ' English Wikipedia.';
    }
    draw();
  };

  // ---------- bag of words ----------
  W.bowVec = function (host) {
    Book.head(host, 'A passage as a sparse vector', 'Sparse retrieval turns a text into one count per vocabulary word. Almost all counts are 0. Pick a passage: the bar shows its non-zero entries out of the ' + Object.keys(L.bm().df).length + ' distinct content words of Tiny Wiki (stop words removed).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let pi = 0;
    Book.select(ctr, 'passage', L.P.slice(0, 30).map(function (p, i) { return { value: i, label: p.title + ': ' + p.text.slice(0, 40) + '…' }; }), 0, function (v) { pi = +v; draw(); });
    function draw() {
      const p = L.P[pi], bm = L.bm(), tf = {}; bm.terms(p.title + ' ' + p.text).forEach(function (w) { tf[w] = (tf[w] || 0) + 1; });
      const keys = Object.keys(tf), D = Object.keys(bm.df).length;
      box.innerHTML = ''; U.hbars(box, keys.map(function (w) { return { label: w, value: tf[w], text: tf[w] }; }), { min: 0, max: 3.5, lw: 120, ticks: [0, 1, 2, 3] });
      note.innerHTML = 'Non-zero entries: <b>' + keys.length + ' of ' + D + '</b> (' + U.pct(keys.length / D, 1) + '). The other ' + (D - keys.length) + ' are 0 and are never stored. The title word counts twice when the sentence repeats it, which is why titles help sparse retrieval.';
    }
    draw();
  };

  // ---------- IDF ----------
  W.idfTable = function (host) {
    Book.head(host, 'Rare words weigh more', 'Inverse document frequency: a word that appears in few passages tells you more about a passage than a word that appears in many. Type words (space separated) to see in how many of the ' + L.P.length + ' passages they appear and their IDF.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const inp = el('input', { type: 'text', value: 'lives born river mayor kalo portham painter friend', style: 'width:330px;max-width:100%;font:13px var(--font-mono)' }, ctr);
    inp.addEventListener('change', draw);
    function draw() {
      const bm = L.bm(), ws = WK.basic(inp.value).filter(function (w, i, a) { return a.indexOf(w) === i; });
      const rows = ws.map(function (w) { const n = bm.df[w] || 0; return { w: w, n: n, idf: bm.idf(w) }; }).sort(function (a, b) { return b.idf - a.idf; });
      box.innerHTML = '';
      U.hbars(box, rows.map(function (r) { return { label: r.w + ' (in ' + r.n + ')', value: r.idf, text: U.f(r.idf, 2), color: r.n ? C.bm : C.gray }; }), { min: 0, max: 7, lw: 170, ticks: [0, 2, 4, 6] });
      note.innerHTML = 'IDF(w) = ln(1 + (N − n(w) + 0.5) / (n(w) + 0.5)), with N = ' + L.P.length + ' passages and n(w) the number containing w (Lucene’s form). A word in every passage would get ln(1 + 0.5/(N + 0.5)) ≈ 0; a word in none gets the largest value, ' + U.f(bm.idf('zzz'), 2) + ', but matches nothing.';
    }
    draw();
  };

  // ---------- BM25 term by term ----------
  W.bm25Parts = function (host) {
    Book.head(host, 'BM25, term by term', 'Pick a question and a passage, then move k₁ and b. Each question word found in the passage adds IDF × a saturating function of its count, shortened for long passages. The paper uses k₁ = ' + PD.trainCfg.k1 + ' and b = ' + PD.trainCfg.b + '.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const Qs = L.pickQs(L.W.test, 15); let qi = 0, pr = 0, k1 = PD.trainCfg.k1, b = PD.trainCfg.b;
    Book.select(ctr, 'question', qMenu(L.W.test), 0, function (v) { qi = +v; pr = 0; draw(); });
    Book.slider(ctr, 'passage rank', 1, 6, 1, 1, function (v) { pr = v - 1; draw(); });
    Book.slider(ctr, 'k₁', 0, 3, 0.1, k1, function (v) { k1 = v; draw(); }, function (v) { return v.toFixed(1); });
    Book.slider(ctr, 'b', 0, 1, 0.05, b, function (v) { b = v; draw(); }, function (v) { return v.toFixed(2); });
    function draw() {
      const q = Qs[qi], bm = L.bm(k1, b), r = bm.rank(q.q), id = r[pr][1], p = L.P[id], parts = bm.parts(q.q, id);
      box.innerHTML = '';
      el('div', { class: 'small', html: pText(p, WK.hasAnswer(p, q.answers) ? q.answers : null), style: 'margin:4px 0 6px' }, box);
      U.table(box, ['question word', 'count f in passage', 'IDF', 'f(k₁+1) / (f + k₁(1 − b + b·len/avg))', 'contribution'], parts.map(function (t) {
        const sat = t.f ? t.f * (k1 + 1) / (t.f + k1 * (1 - b + b * t.len / bm.avg)) : 0; return [U.esc(t.w), t.f, U.f(t.idf, 2), U.f(sat, 3), '<b>' + U.f(t.s, 3) + '</b>'];
      }));
      const tot = parts.reduce(function (s, t) { return s + t.s; }, 0);
      note.innerHTML = 'Score = <b>' + U.f(tot, 3) + '</b> (rank ' + (pr + 1) + ' of ' + L.P.length + '). Passage length ' + parts[0].len + ' content words, average ' + U.f(bm.avg, 2) + '. Words like “' + U.esc(parts.filter(function (t) { return !t.f; }).map(function (t) { return t.w; }).join('”, “') || '—') + '” are not in the passage and add nothing.';
    }
    draw();
  };

  W.bm25Curves = function (host) {
    Book.head(host, 'Saturation and length', 'The BM25 term factor f(k₁+1) / (f + k₁(1 − b + b·ℓ)) as a function of the count f, where ℓ = passage length / average length. Larger k₁ lets repeated words keep adding; b decides how much a long passage is penalised.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let k1 = 0.9, b = 0.4;
    Book.slider(ctr, 'k₁', 0.1, 3, 0.1, k1, function (v) { k1 = v; draw(); }, function (v) { return v.toFixed(1); });
    Book.slider(ctr, 'b', 0, 1, 0.05, b, function (v) { b = v; draw(); }, function (v) { return v.toFixed(2); });
    function draw() {
      const series = [[0.5, C.hy, 'half as long as average'], [1, C.dpr, 'average length'], [2, C.bad, 'twice as long']].map(function (s) {
        const pts = []; for (let f = 0; f <= 10; f += 0.25) pts.push([f, f * (k1 + 1) / (f + k1 * (1 - b + b * s[0]))]); return { name: s[2], color: s[1], points: pts };
      });
      series.push({ name: 'raw count f', color: C.gray, dash: true, points: [[0, 0], [10, 10]] });
      U.lines(box, series, { xmin: 0, xmax: 10, ymin: 0, ymax: 4, xlabel: 'count f of the word in the passage', ylabel: 'term factor' });
      note.innerHTML = 'Upper limit as f grows: k₁ + 1 = <b>' + U.f(k1 + 1, 1) + '</b>. One occurrence in an average passage gives ' + U.f((k1 + 1) / (1 + k1), 3) + '; ten give ' + U.f(10 * (k1 + 1) / (10 + k1), 3) + '. With b = 0 length is ignored; with b = 1 the count is fully divided by relative length.';
    }
    draw();
  };

  // ---------- inverted index ----------
  W.invIndex = function (host) {
    Book.head(host, 'The inverted index', 'Why sparse search is fast: for every word, store the list of passages that contain it (its posting list). A query only touches the lists of its own words. Type a question.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const post = {}; L.P.forEach(function (p) { L.bm().terms(p.title + ' ' + p.text).forEach(function (w) { (post[w] = post[w] || []); if (post[w][post[w].length - 1] !== p.id) post[w].push(p.id); }); });
    const inp = el('input', { type: 'text', value: L.W.test[0].q, style: 'width:330px;max-width:100%;font:13px var(--font-mono)' }, ctr);
    inp.addEventListener('change', draw);
    function draw() {
      const ts = L.bm().terms(inp.value), seen = {};
      box.innerHTML = '';
      U.table(box, ['query word', 'posting list (passage ids)', 'length'], ts.map(function (w) { const l = post[w] || []; l.forEach(function (i) { seen[i] = 1; }); return ['<b>' + U.esc(w) + '</b>', l.length ? l.slice(0, 14).join(', ') + (l.length > 14 ? ', …' : '') : '<i>not in any passage</i>', l.length]; }));
      const n = Object.keys(seen).length;
      note.innerHTML = 'Passages touched: <b>' + n + ' of ' + L.P.length + '</b> (' + U.pct(n / L.P.length, 1) + '). Only these get a BM25 score; every other passage scores 0 without being looked at. Building such an index for the paper’s 21 million passages took about ' + PD.speed.luceneMin + ' minutes with Lucene (Paper §5.4).';
    }
    draw();
  };

  // ---------- vocabulary mismatch ----------
  W.mismatch = function (host) {
    Book.head(host, 'When the words do not match', 'The same fact asked two ways. “Copied” questions reuse the passage’s own words (as when annotators write a question while looking at the passage, like SQuAD). “Reworded” questions use other words (as people ask, like Natural Questions). Where does BM25 put the passage that states the fact?');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const pairs = []; L.W.testCopy.forEach(function (c) { const r = L.W.test.filter(function (q) { return q.gold === c.gold && q.rel === c.rel; }); if (r.length && pairs.length < 14) pairs.push([c, r]); });
    let pi = 0;
    Book.select(ctr, 'fact', pairs.map(function (x, i) { return { value: i, label: x[0].title + ': ' + LAB_REL(x[0].rel) }; }), 0, function (v) { pi = +v; draw(); });
    function LAB_REL(r) { return L.REL[r]; }
    function draw() {
      const c = pairs[pi][0], rs = pairs[pi][1], gold = L.P[c.gold], gw = WK.basic(gold.title + ' ' + gold.text);
      const row = function (q, kind) {
        const r = L.bm().rank(q.q), rank = r.findIndex(function (x) { return x[1] === q.gold; }) + 1, ov = L.bm().terms(q.q).filter(function (w) { return gw.indexOf(w) >= 0; });
        return [kind, mark(q.q, ov), ov.length ? U.esc(ov.join(', ')) : '—', '<b>' + rank + '</b>'];
      };
      box.innerHTML = '';
      el('div', { class: 'small', html: 'Passage stating the fact: ' + pText(gold, c.answers), style: 'margin:4px 0 6px' }, box);
      U.table(box, ['kind', 'question (shared words marked)', 'content words shared', 'BM25 rank of this passage'], [row(c, 'copied')].concat(rs.map(function (q) { return row(q, 'reworded'); })));
      note.innerHTML = 'Only the name links a reworded question to its passage. The name also appears in every other passage of the same article and in friends’ passages, so BM25 cannot tell which of them states the asked fact. A copied question shares the relation words too and goes to rank 1.';
    }
    draw();
  };

  // ---------- vector geometry ----------
  W.vecGeom = function (host) {
    Book.head(host, 'Dot product, cosine and distance', 'Two 2-D vectors q and p. Turn and stretch p. The dot product grows with length and alignment; the cosine only measures the angle; the squared distance is linked to both by ‖q − p‖² = ‖q‖² + ‖p‖² − 2 q·p.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let ang = 40, len = 1.4;
    Book.slider(ctr, 'angle of p (°)', 0, 180, 1, ang, function (v) { ang = v; draw(); });
    Book.slider(ctr, 'length of p', 0.2, 2.5, 0.05, len, function (v) { len = v; draw(); }, function (v) { return v.toFixed(2); });
    function draw() {
      const q = [1.5, 0], p = [len * Math.cos(ang * Math.PI / 180), len * Math.sin(ang * Math.PI / 180)];
      const dot = q[0] * p[0] + q[1] * p[1], nq = 1.5, cos = dot / (nq * len), d2 = (q[0] - p[0]) * (q[0] - p[0]) + (q[1] - p[1]) * (q[1] - p[1]);
      box.innerHTML = ''; const svg = U.svg(box, 400, 230, 300), o = [200, 190], s = 60, P = function (v) { return [o[0] + s * v[0], o[1] - s * v[1]]; };
      U.arrow(svg, o[0] - 190, o[1], o[0] + 190, o[1], { color: 'var(--line)', head: 1 }); U.arrow(svg, o[0], o[1] + 30, o[0], 10, { color: 'var(--line)', head: 1 });
      let a = P(q); U.arrow(svg, o[0], o[1], a[0], a[1], { color: C.bm, w: 2.4 }); U.text(svg, a[0] + 10, a[1] - 6, 'q', { b: 1, c: C.bm });
      a = P(p); U.arrow(svg, o[0], o[1], a[0], a[1], { color: C.dpr, w: 2.4 }); U.text(svg, a[0] + 8, a[1] - 6, 'p', { b: 1, c: C.dpr });
      const b2 = P(q); U.arrow(svg, a[0], a[1], b2[0], b2[1], { color: C.gray, dash: '4 3', head: 1 });
      U.table(box, ['q · p', 'cos(q, p)', '‖q − p‖²', '‖q‖² + ‖p‖² − 2 q·p'], [[U.f(dot, 3), U.f(cos, 3), U.f(d2, 3), U.f(nq * nq + len * len - 2 * dot, 3)]]);
      note.innerHTML = 'Lengthen p at a fixed angle below 90°: the dot product rises, the cosine stays at ' + U.f(cos, 3) + '. If every p had the same length, ranking by dot product, by cosine and by −distance would agree. DPR ranks by the dot product (Paper §3.1).';
    }
    draw();
  };

  // ---------- cost of exhaustive search ----------
  W.mipsCost = function (host) {
    Book.head(host, 'How much work is one search?', 'Exact maximum inner product search: one dot product of length d with every one of M passage vectors. Change M, d and the machine’s speed.');
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host);
    let lm = Math.log10(PD.corpus.passages), d = PD.model.d, gf = 100;
    Book.slider(ctr, 'passages M', 2, 9, 0.1, lm, function (v) { lm = v; draw(); }, function (v) { return U.int(Math.pow(10, v)); });
    Book.slider(ctr, 'dimension d', 32, 1024, 32, d, function (v) { d = v; draw(); });
    Book.slider(ctr, 'GFLOP/s', 1, 1000, 1, gf, function (v) { gf = v; draw(); });
    function draw() {
      const M = Math.pow(10, lm), fl = 2 * M * d, ms = fl / (gf * 1e9) * 1000, gb = M * d * 4 / 1e9;
      out.innerHTML = 'Multiply-adds: M × d = ' + U.int(M * d) + ' (≈ ' + U.int(fl) + ' floating-point operations). At ' + gf + ' GFLOP/s: <b>' + (ms < 1 ? U.f(ms, 3) : U.int(ms)) + ' ms</b> per question. Memory for the vectors in 32-bit floats: <b>' + U.f(gb, gb < 1 ? 3 : 1) + ' GB</b>.<br>The paper’s setting, 21,015,324 passages × 768 numbers, is about ' + U.f(PD.corpus.passages * 768 * 4 / 1e9, 1) + ' GB. FAISS with an HNSW graph answered ' + PD.speed.dprQps + ' questions per second, top 100 each (Paper §5.4): an approximate search that skips most passages.';
    }
    draw();
  };

  // ---------- cross vs bi ----------
  W.crossBiCost = function (host) {
    Book.head(host, 'Reading together or apart', 'A cross-encoder reads the question and a passage together, so it needs one network pass per (question, passage) pair. A bi-encoder (DPR) encodes every passage once, offline, then one pass per question plus dot products.');
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host);
    let lm = Math.log10(PD.corpus.passages), lq = 3, ms = 5;
    Book.slider(ctr, 'passages M', 2, 8, 0.1, lm, function (v) { lm = v; draw(); }, function (v) { return U.int(Math.pow(10, v)); });
    Book.slider(ctr, 'questions', 0, 6, 1, lq, function (v) { lq = v; draw(); }, function (v) { return U.int(Math.pow(10, v)); });
    Book.slider(ctr, 'ms per network pass', 1, 50, 1, ms, function (v) { ms = v; draw(); });
    function draw() {
      const M = Math.pow(10, lm), Qn = Math.pow(10, lq), cross = M * Qn, bi = M + Qn;
      const t = function (n) { const s = n * ms / 1000; return s < 120 ? U.f(s, 1) + ' s' : s < 7200 ? U.f(s / 60, 1) + ' min' : s < 172800 ? U.f(s / 3600, 1) + ' h' : U.int(s / 86400) + ' days'; };
      out.innerHTML = 'Cross-encoder: ' + U.int(M) + ' × ' + U.int(Qn) + ' = <b>' + U.int(cross) + '</b> passes ≈ <b>' + t(cross) + '</b>.<br>Bi-encoder: ' + U.int(M) + ' passages once + ' + U.int(Qn) + ' questions = <b>' + U.int(bi) + '</b> passes ≈ <b>' + t(bi) + '</b>, plus ' + U.int(cross) + ' dot products (cheap). The paper embedded its 21 million passages in about ' + PD.speed.embedHours + ' hours on ' + PD.speed.gpus + ' GPUs (Paper §5.4): paid once, reused for every question.';
    }
    draw();
  };

  // ---------- softmax and NLL ----------
  W.softmaxNll = function (host) {
    Book.head(host, 'From scores to a loss', 'One positive passage and three negatives, each with a similarity score. Softmax turns scores into probabilities; the loss is −log of the positive’s probability. Move the scores.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    const s = [2, 1, 0.5, -1], names = ['positive p⁺', 'negative 1', 'negative 2', 'negative 3'];
    names.forEach(function (n, i) { Book.slider(ctr, n, -5, 8, 0.1, s[i], function (v) { s[i] = v; draw(); }, function (v) { return v.toFixed(1); }); });
    function draw() {
      const p = BT.softmax(s);
      U.hbars(box, names.map(function (n, i) { return { label: n, value: p[i], text: U.f(p[i], 3), color: i ? C.bad : C.ok }; }), { min: 0, max: 1, lw: 110, ticks: [0, 0.5, 1] });
      out.innerHTML = 'Loss = −log ' + U.f(p[0], 4) + ' = <b>' + U.f(-Math.log(p[0]), 4) + '</b>. Gradient of the loss with respect to each score: p − 1 for the positive (' + U.f(p[0] - 1, 3) + ') and p for each negative (' + p.slice(1).map(function (x) { return U.f(x, 3); }).join(', ') + '). Training raises the positive score and lowers the negatives, the most-confused negative the most.';
    }
    draw();
  };

  // ---------- has_answer ----------
  W.hasAnswerDemo = function (host) {
    Book.head(host, 'Does this passage contain the answer?', 'Top-k accuracy needs a test of whether a passage “contains the answer”. The code normalises and tokenises both, then looks for the answer’s token sequence inside the passage’s. Edit either box.');
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host);
    const a = el('input', { type: 'text', value: 'olra', style: 'width:120px;font:13px var(--font-mono)' }, ctr);
    const t = el('input', { type: 'text', value: 'the river olra runs through portham .', style: 'width:320px;max-width:100%;font:13px var(--font-mono)' }, ctr);
    a.addEventListener('input', draw); t.addEventListener('input', draw);
    function draw() {
      const tw = WK.basic(t.value), aw = WK.basic(a.value), hit = WK.hasAnswer({ words: tw }, [a.value]);
      let at = -1; for (let i = 0; i + aw.length <= tw.length && aw.length; i++) { let ok = true; for (let j = 0; j < aw.length; j++) if (tw[i + j] !== aw[j]) ok = false; if (ok) { at = i; break; } }
      out.innerHTML = 'Passage tokens: ' + tw.map(function (w, i) { return at >= 0 && i >= at && i < at + aw.length ? '<mark>' + U.esc(w) + '</mark>' : U.esc(w); }).join(' · ') + '<br>Answer tokens: ' + aw.map(U.esc).join(' · ') + '<br>Result: <b>' + (hit ? '<span class="ok">contains the answer</span>' : '<span class="bad">does not</span>') + '</b>. Whole tokens must match: “ol” is not found inside “olra”. This is a loose test: a passage can mention the answer string for another reason (try “portham” against a passage about someone else who lives there).';
    }
    draw();
  };

  // ---------- top-k accuracy for BM25 ----------
  W.topkBm25 = function (host) {
    Book.head(host, 'Top-k retrieval accuracy', 'For each test question, rank all ' + L.P.length + ' passages with BM25 and check whether any of the top k contains the answer. The curve is the share of questions that pass, for each k. Toy.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let k1 = PD.trainCfg.k1, b = PD.trainCfg.b;
    Book.slider(ctr, 'k₁', 0.1, 3, 0.1, k1, function (v) { k1 = v; draw(); }, function (v) { return v.toFixed(1); });
    Book.slider(ctr, 'b', 0, 1, 0.05, b, function (v) { b = v; draw(); }, function (v) { return v.toFixed(2); });
    function draw() {
      const ks = [1, 2, 3, 4, 5, 6, 8, 10], a = L.topk('bm25', L.W.test, ks, { k1: k1, b: b }), c = L.topk('bm25', L.W.testCopy, ks, { k1: k1, b: b });
      U.lines(box, [{ name: 'reworded questions (' + L.W.test.length + ')', color: C.bm, points: ks.map(function (k, i) { return [k, 100 * a[i]]; }) }, { name: 'copied questions (' + L.W.testCopy.length + ')', color: C.bm, dash: true, points: ks.map(function (k, i) { return [k, 100 * c[i]]; }) }], { xmin: 1, xmax: 10, ymin: 0, ymax: 100, xlabel: 'k', ylabel: 'top-k accuracy (%)' });
      note.innerHTML = 'Toy BM25, reworded questions: top-1 <b>' + U.f(100 * a[0], 1) + '</b>, top-3 <b>' + U.f(100 * a[2], 1) + '</b>, top-5 <b>' + U.f(100 * a[4], 1) + '</b>. Copied questions: top-1 ' + U.f(100 * c[0], 1) + '. Tiny Wiki has ' + L.P.length + ' passages and each name appears in only a few of them, so the toy’s interesting range is k = 1 to 5, where the paper’s is k = 20 to 100 out of 21 million.';
    }
    draw();
  };
})();
