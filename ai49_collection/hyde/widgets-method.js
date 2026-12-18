/* Part II widgets: the pipeline step by step (Fig. 1), document-only search (Eq. 2–3), the instructions (Eq. 4, App. A.1 and
   promptor.py), the expectation (Eq. 5), averaging N samples (Eq. 6–7), the query as a hypothesis (Eq. 8), the search (Eq. 9),
   the dense bottleneck, what each model saw, the released code traced on the toy, and the cost per query. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, WK = window.WK, RG = window.RG, BT = window.BT, HY = window.HY, PD = window.PD;
  const C = W.C, need = W.need, mark = W.mark, ord = W.ord, answers = W.answers;
  const qPick = function (ctr, on) {   // kind + query menus; on(task, qi)
    let task = 'qa', qi = 0, sel;
    W.taskSel(ctr, task, function (v) { task = v; qi = 0; menu(); on(task, qi); });
    function menu() { if (sel) sel.parentNode.remove(); sel = Book.select(ctr, 'query', L.qMenu(task, 20), 0, function (v) { qi = +v; on(task, qi); }); }
    menu(); return function () { return [task, qi]; };
  };

  // ---------- Fig. 1 on the toy, one step at a time ----------
  W.pipelineSteps = function (host) {
    Book.head(host, 'HyDE in five steps', 'Pick a query, then step through the pipeline: (1) the instruction and query, (2) the hypothetical documents, (3) their vectors, (4) the average, (5) the nearest real passages. Every object shown is computed by the toy models in your browser.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host); let step = 1;
    const cur = qPick(ctr, function () { step = 1; draw(); });
    Book.button(ctr, 'next step', function () { step = Math.min(5, step + 1); draw(); });
    Book.button(ctr, 'restart', function () { step = 1; draw(); });
    function draw() {
      const tq = cur(), task = tq[0], q = L.QS[task][tq[1]]; out.innerHTML = '';
      const sec = function (n, t) { return el('div', { style: 'margin:8px 0;opacity:' + (n <= step ? 1 : 0.35), html: '<b>' + n + '. ' + t + '</b>' }, out); };
      sec(1, 'instruction + query → writer g'); if (step >= 1) el('div', { html: '<code>' + L.esc(HY.INST[task]) + '</code> (“' + L.esc(HY.INST_TEXT[task]) + '”) + <code>' + L.esc(q.q) + '</code>' }, out);
      sec(2, '8 hypothetical documents d̂₁…d̂₈ (sampled at τ = 0.7)');
      if (step < 2) return;
      const D = L.write(task, tq[1]), ul = el('ul', null, out); D.forEach(function (d) { el('li', { html: L.dHtml(d.text, answers(task, q)) + ' <small class="muted">log p = ' + U.f(d.lp, 1) + '</small>' }, ul); });
      sec(3, 'encode each with f (toy Contriever)'); if (step < 3) return;
      const h = L.hyde('enc', q.q, D, true);
      el('div', { html: 'f(d̂₁) = [' + h.vs[0].slice(0, 6).map(function (x) { return U.f(x); }).join(', ') + ', …] (' + h.vs[0].length + ' numbers); likewise for the other 7, and f(q) for the query.' }, out);
      sec(4, 'average: v̂ = (f(d̂₁) + … + f(d̂₈) + f(q)) / 9 (Eq. 8)'); if (step < 4) return;
      el('div', { html: 'v̂ = [' + h.v.slice(0, 6).map(function (x) { return U.f(x); }).join(', ') + ', …]. Cosine between v̂ and f(q): ' + U.f(L.cos(h.v, h.vq)) + '.' }, out);
      sec(5, 'inner product with all ' + L.P.length + ' passage vectors, top 5 (Eq. 9)'); if (step < 5) return;
      U.table(out, ['rank', 'passage', '⟨v̂, v_d⟩', ''], h.rank.ids.slice(0, 5).map(function (id, i) { return ['#' + (i + 1), L.pHtml(L.P[id], answers(task, q)), U.f(h.rank.s[id]), mark(q.rel.indexOf(id) >= 0)]; }));
    }
    draw();
  };

  // ---------- document-only space: where the relevant passage lands ----------
  W.docSpace = function (host) {
    Book.head(host, 'Query vector or document vector?', 'For one query, every passage gets two scores from the same encoder f: against f(query) and against f(one hypothetical document). The strip shows each score’s rank of the relevant passage(s) among all passages; the table compares the score margins (toy).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const cur = qPick(ctr, draw);
    function draw() {
      const tq = cur(), q = L.QS[tq[0]][tq[1]], e = L.enc('enc'), idx = L.index('enc'), D = L.write(tq[0], tq[1]);
      const a = HY.rank(e.embed(HY.qToks(q.q)), idx), b = HY.rank(e.embed(D[0].toks), idx);
      const z = function (rk) { const s = rk.s, m = s.reduce(function (x, y) { return x + y; }, 0) / s.length, sd = Math.sqrt(s.reduce(function (x, y) { return x + (y - m) * (y - m); }, 0) / s.length) || 1; return (s[q.rel[0]] - m) / sd; };
      box.innerHTML = '';
      U.table(box, ['search key', 'text', 'best relevant rank', 'relevant score in std. dev. above the mean'], [
        ['f(query)', '<code>' + L.esc(q.q) + '</code>', ord(L.rankOf(a.ids, q.rel)), U.f(z(a))],
        ['f(hypothetical)', L.dHtml(D[0].text, answers(tq[0], q)), ord(L.rankOf(b.ids, q.rel)), U.f(z(b))]]);
      note.innerHTML = 'Both use the same f and the same ' + L.P.length + ' stored passage vectors; only the search key differs. A larger margin means the relevant passage stands out more from the rest of the corpus.';
    }
    draw();
  };

  // ---------- the instructions: App. A.1 against promptor.py ----------
  W.promptTable = function (host) {
    Book.head(host, 'The instructions, paper against code', 'Appendix A.1’s instruction for each dataset next to the template in promptor.py at commit 74101c5. Words that differ are highlighted (a word-by-word comparison computed here).');
    const CODE = { 'Web Search': 'Please write a passage to answer the question.', 'SciFact': 'Please write a scientific paper passage to support/refute the claim.', 'Arguana': 'Please write a counter argument for the passage.', 'TREC-COVID': 'Please write a scientific paper passage to answer the question.', 'FiQA': 'Please write a financial article passage to answer the question.', 'DBPedia-Entity': 'Please write a passage to answer the question.', 'TREC-NEWS': 'Please write a news passage about the topic.', 'Climate-Fever': null, 'Mr.TyDi': 'Please write a passage in {} to answer the question in detail.' };
    const diff = function (a, b) {   // longest-common-subsequence word diff; returns a's words with those missing from b marked
      const x = a.split(' '), y = b.split(' '), n = x.length, m = y.length, T = [];
      for (let i = 0; i <= n; i++) { T.push(new Array(m + 1).fill(0)); }
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = x[i] === y[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
      const keep = {}; let i = 0, j = 0; while (i < n && j < m) { if (x[i] === y[j]) { keep[i] = 1; i++; j++; } else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++; }
      return { html: x.map(function (w, k) { return keep[k] ? L.esc(w) : '<mark>' + L.esc(w) + '</mark>'; }).join(' '), same: Object.keys(keep).length === n && n === m };
    };
    let nd = 0;
    U.table(host, ['dataset', 'paper (App. A.1)', 'code (promptor.py)', 'query line'], PD.prompts.map(function (r) {
      const c = CODE[r[0]]; if (c == null) { nd++; return [r[0], L.esc(r[1]), '<i>no template</i>', L.esc(r[2])]; }
      const p = diff(r[1], c), k = diff(c, r[1]); if (!p.same) nd++;
      return [r[0], p.html, k.html, L.esc(r[2])];
    }));
    U.note(host, nd + ' of ' + PD.prompts.length + ' instructions differ between paper and code (wording, punctuation, or a missing template); every one still asks for a document of a given form. Each prompt ends with “' + L.esc(PD.prompts[0][3]) + '” (Arguana: “Counter Argument:”), so the model’s continuation is the document.');
  };

  // ---------- Eq. 5: the mean of a uni-modal and a bi-modal cloud ----------
  W.expectation = function (host) {
    Book.head(host, 'The average of a cloud of samples', 'Each dot is one sample’s vector (2-D for drawing). Move the slider from one cloud to two: the red cross is their average (Eq. 7), the blue square the relevant document. With two clouds, the average falls between them, near neither.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let split = 0, n = 8, seed = 1;
    Book.slider(ctr, 'separation', 0, 3, 0.1, split, function (v) { split = v; draw(); }, function (v) { return U.f(v, 1); });
    Book.slider(ctr, 'N', 1, 32, 1, n, function (v) { n = v; draw(); });
    Book.button(ctr, 'resample', function () { seed++; draw(); });
    function draw() {
      const r = BT.rng(seed), g = function () { let s = 0; for (let k = 0; k < 6; k++) s += r(); return (s - 3) * 0.5; }, rel = [1, 0.6];
      const P = []; for (let k = 0; k < n; k++) { const side = split ? (k % 2 ? 1 : -1) : 0; P.push([rel[0] + 0.35 * g() + side * split * 0.5, rel[1] + 0.35 * g() - side * split * 0.4]); }
      const m = [P.reduce(function (s, p) { return s + p[0]; }, 0) / n, P.reduce(function (s, p) { return s + p[1]; }, 0) / n];
      box.innerHTML = ''; const s = U.svg(box, 340, 240), X = function (x) { return 40 + 90 * x; }, Y = function (y) { return 200 - 90 * y; };
      P.forEach(function (p) { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('cx', X(p[0])); c.setAttribute('cy', Y(p[1])); c.setAttribute('r', 4); c.setAttribute('fill', U.rgba(C.hyde, 0.45)); s.appendChild(c); });
      U.box(s, X(rel[0]) - 6, Y(rel[1]) - 6, 12, 12, { fill: C.rel, stroke: C.rel, r: 2 });
      U.text(s, X(m[0]), Y(m[1]) + 5, '✕', { s: 18, b: 1, c: C.hyde });
      const dist = Math.hypot(m[0] - rel[0], m[1] - rel[1]), near = Math.min.apply(null, P.map(function (p) { return Math.hypot(p[0] - rel[0], p[1] - rel[1]); }));
      note.innerHTML = 'Distance from the average to the relevant document: <b>' + U.f(dist) + '</b>; mean distance of a single sample: ' + U.f(P.reduce(function (s, p) { return s + Math.hypot(p[0] - rel[0], p[1] - rel[1]); }, 0) / n) + ' (closest sample ' + U.f(near) + '). Synthetic 2-D points, not toy model vectors.';
    }
    draw();
  };

  // ---------- Eq. 6–7: N samples ----------
  W.averageN = function (host) {
    Book.head(host, 'More samples, steadier vector', 'For one query, average the first N of the writer’s 8 documents (Eq. 7, no query). The chart shows the rank of the relevant passage for each N, and the cosine between the N-sample average and the 8-sample average (toy).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const cur = qPick(ctr, draw);
    function draw() {
      const tq = cur(), q = L.QS[tq[0]][tq[1]], D = L.write(tq[0], tq[1]), e = L.enc('enc'), vs = D.map(function (d) { return e.embed(d.toks); }), full = HY.mean(vs), idx = L.index('enc');
      const pts = [], cs = [];
      for (let n = 1; n <= 8; n++) { const v = HY.mean(vs.slice(0, n)); pts.push([n, Math.min(50, L.rankOf(HY.rank(v, idx).ids, q.rel))]); cs.push([n, L.cos(v, full)]); }
      box.innerHTML = '';
      U.lines(el('div', null, box), [{ name: 'rank of relevant passage (capped at 50)', color: C.hyde, points: pts }], { xlabel: 'N', ylabel: 'rank', ymin: 1, ymax: 50, xmin: 1, xmax: 8, height: 180 });
      U.lines(el('div', null, box), [{ name: 'cosine to the 8-sample average', color: C.rel, points: cs }], { xlabel: 'N', ylabel: 'cosine', ymin: Math.min(0.8, Math.min.apply(null, cs.map(function (c) { return c[1]; }))), ymax: 1, xmin: 1, xmax: 8, height: 160 });
      note.innerHTML = 'One query is noisy: a single lucky or unlucky sample can move the rank a lot. The toy chapter on N averages over all test queries.';
    }
    draw();
  };

  // ---------- Eq. 8: with the query ----------
  W.withQuery = function (host) {
    Book.head(host, 'Should the query join the average?', 'For one query, compare Eq. 7 (N documents) with Eq. 8 (N documents plus the query, weight 1/(N+1) each) as N varies. Shown: the rank of the relevant passage and nDCG@10 (toy).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host); let n = 8;
    const cur = qPick(ctr, draw);
    Book.slider(ctr, 'N', 1, 8, 1, n, function (v) { n = v; draw(); });
    function draw() {
      const tq = cur(), q = L.QS[tq[0]][tq[1]], D = L.write(tq[0], tq[1]).slice(0, n), a = L.hyde('enc', q.q, D, false), b = L.hyde('enc', q.q, D, true), c = L.queryRank('enc', q.q);
      out.innerHTML = '';
      U.table(out, ['query vector', 'query weight', 'relevant rank', 'nDCG@10'], [
        ['f(q) alone', '1', ord(L.rankOf(c.ids, q.rel)), U.f(HY.metrics(c.ids, q.rel).ndcg10)],
        ['Eq. 7: mean of ' + n + ' documents', '0', ord(L.rankOf(a.rank.ids, q.rel)), U.f(HY.metrics(a.rank.ids, q.rel).ndcg10)],
        ['Eq. 8: documents + query', '1/' + (n + 1) + ' = ' + U.f(1 / (n + 1)), ord(L.rankOf(b.rank.ids, q.rel)), U.f(HY.metrics(b.rank.ids, q.rel).ndcg10)]]);
    }
    draw();
  };

  // ---------- Eq. 9: the search, side by side ----------
  W.searchTop = function (host) {
    Book.head(host, 'Same index, two query vectors', 'The top 10 passages for f(q) (plain toy Contriever) and for the HyDE vector v̂ (Eq. 8), from the same stored passage vectors. Relevant passages are ticked (toy).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    const cur = qPick(ctr, draw);
    function draw() {
      const tq = cur(), q = L.QS[tq[0]][tq[1]], a = L.queryRank('enc', q.q), b = L.hyde('enc', q.q, L.write(tq[0], tq[1]), true).rank, ok = function (id) { return q.rel.indexOf(id) >= 0 ? ' <span class="ok">✓</span>' : ''; };
      out.innerHTML = '';
      U.table(out, ['rank', 'f(q)', 'HyDE v̂'], a.ids.slice(0, 10).map(function (id, i) { const j = b.ids[i]; return ['#' + (i + 1), L.esc(L.P[id].title + ' / ' + L.P[id].text) + ok(id), L.esc(L.P[j].title + ' / ' + L.P[j].text) + ok(j)]; }));
      const ma = HY.metrics(a.ids, q.rel), mb = HY.metrics(b.ids, q.rel);
      note.innerHTML = q.rel.length + ' relevant passage(s). nDCG@10: f(q) ' + U.f(ma.ndcg10) + ', HyDE ' + U.f(mb.ndcg10) + '; Recall@10: ' + U.f(ma.r10) + ' and ' + U.f(mb.r10) + '.';
    }
    draw();
  };

  // ---------- the dense bottleneck: edit one word ----------
  W.bottleneck = function (host) {
    Book.head(host, 'Change one word of a hypothetical document', 'Start from a hand-written hypothetical passage that states the true answer to a test question. Replace the answer word with a wrong one, or blank the person’s name, and see how far the vector moves and where the relevant passage ranks (toy Contriever).');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, ''); let qi = 0, edit = 'none', wSel;
    Book.select(ctr, 'question', L.qMenu('qa', 20), 0, function (v) { qi = +v; edit = 'none'; menu(); draw(); });
    function menu() {
      if (wSel) wSel.parentNode.remove(); const q = L.QS.qa[qi], k = q.kind, pool = k === 'job' ? WK.JOBS : k === 'river' ? L.W.world.rivers : k === 'mayor' ? L.W.world.people.map(function (x) { return x.name; }) : L.W.world.towns.map(function (x) { return x.name; });
      const opts = [{ value: 'none', label: '(true answer)' }, { value: 'noname', label: '(remove the name)' }].concat(pool.filter(function (a) { return a !== q.answers[0]; }).slice(0, 12).map(function (a) { return { value: a, label: 'answer → ' + a }; }));
      wSel = Book.select(ctr, 'edit', opts, 'none', function (v) { edit = v; draw(); });
    }
    menu();
    function draw() {
      const q = L.QS.qa[qi], e = L.enc('enc'), base = HY.fakeDoc(L.W, q, false, BT.rng(qi + 1)), ans = WK.tokenize(q.answers[0]), name = WK.tokenize(q.title);
      let t = base.slice();
      if (edit === 'noname') { const out2 = []; for (let i = 0; i < t.length; i++) { if (name.every(function (w, k) { return t[i + k] === w; })) { i += name.length - 1; continue; } out2.push(t[i]); } t = out2; }
      else if (edit !== 'none') { const rep = WK.tokenize(edit), o2 = []; for (let i = 0; i < t.length; i++) { if (ans.every(function (w, k) { return t[i + k] === w; })) { o2.push.apply(o2, rep); i += ans.length - 1; } else o2.push(t[i]); } t = o2; }
      const v0 = e.embed(base), v1 = e.embed(t), idx = L.index('enc'), r0 = L.rankOf(HY.rank(v0, idx).ids, q.rel), r1 = L.rankOf(HY.rank(v1, idx).ids, q.rel);
      out.innerHTML = '';
      U.table(out, ['', 'hypothetical document', 'relevant rank'], [['original', L.esc(WK.detok(base)), ord(r0)], ['edited', L.esc(WK.detok(t)), ord(r1)]]);
      note.innerHTML = 'Relevant passage: ' + L.pHtml(L.P[q.rel[0]], q.answers) + '<br>Cosine between the two document vectors: <b>' + U.f(L.cos(v0, v1), 3) + '</b>. Cosine to the relevant passage’s vector: original ' + U.f(L.cos(v0, idx[q.rel[0]])) + ', edited ' + U.f(L.cos(v1, idx[q.rel[0]])) + '.';
    }
    draw();
  };

  // ---------- what each model saw ----------
  W.whoSawWhat = function (host) {
    Book.head(host, 'What each model was trained on', 'For the paper’s two models (from the paper) and the toy’s two (counted from the toy’s data): what each saw in training. The last column checks the rule that matters: no test query and no relevance judgement of the searched corpus.');
    const R = L.R, B = WK.build(7), S = HY.querySets(B, ['train', 'dev', 'test'], 30), nInst = S.qa.length + S.claim.length + S.list.length;
    U.table(host, ['model', 'trained on', 'test queries or judgements seen?'], [
      ['InstructGPT (paper)', 'web text; instructions with responses and human feedback (Ouyang et al., 2022)', 'no'],
      ['Contriever (paper)', 'random crops of unlabelled text; BERT-base, 110M parameters [App. A.2]', 'no'],
      ['toy writer g', U.int(nInst) + ' (instruction, query, relevant passage) examples on a <i>different</i> Tiny Wiki (seed 7): same names, other facts', '<span class="ok">no</span>'],
      ['toy Contriever f', (R ? U.int(R.encSteps) + ' steps × ' + R.encBatch + ' article-crop pairs' : 'crop pairs') + ' from the searched Tiny Wiki’s ' + L.W.arts.length + ' articles; no queries', '<span class="ok">no</span> (but it read the corpus text, see the toy chapter on corpus access)']]);
  };

  // ---------- the released code, traced on the toy ----------
  W.codeTrace = function (host) {
    Book.head(host, 'e2e_search, traced', 'Run the toy equivalent of each call that HyDE.e2e_search makes (hyde.py lines 34–39) and see what it returns. Times are measured in your browser.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host);
    const cur = qPick(ctr, function () {});
    Book.button(ctr, 'run e2e_search', go);
    function go() {
      const tq = cur(), q = L.QS[tq[0]][tq[1]], rows = [], t = function () { return performance.now(); }; let t0 = t();
      const prompt = [HY.INST[tq[0]]].concat(WK.tokenize(q.q)); rows.push(['prompt = promptor.build_prompt(query)', '<code>' + L.esc(prompt.join(' ')) + '</code>', U.f(t() - t0, 1)]); t0 = t();
      const D = HY.generate(L.gen('d48'), tq[0], q.q, 8, BT.rng(Date.now() % 1e6), { temp: 0.7 }); rows.push(['hypothesis_documents = generator.generate(prompt)', D.length + ' texts, sorted by summed log-prob; first: ' + L.dHtml(RG.text(D[0].ids)), U.f(t() - t0, 1)]); t0 = t();
      const e = L.enc('enc'), vs = [e.embed(HY.qToks(q.q))].concat(D.map(function (d) { return e.embed(HY.dToks(d.ids)); })), v = HY.mean(vs);
      rows.push(['hyde_vector = self.encode(query, hypothesis_documents)', 'mean of ' + vs.length + ' vectors ([query] + 8 documents) → 1 × ' + v.length, U.f(t() - t0, 1)]); t0 = t();
      const rk = HY.rank(v, L.index('enc')); rows.push(['hits = searcher.search(hyde_vector, k=10)', rk.ids.slice(0, 10).map(function (id) { return (q.rel.indexOf(id) >= 0 ? '<b>' : '') + id + (q.rel.indexOf(id) >= 0 ? '✓</b>' : ''); }).join(', '), U.f(t() - t0, 1)]);
      out.innerHTML = ''; U.table(out, ['call (released code)', 'toy result', 'ms'], rows);
    }
    go();
  };

  // ---------- cost per query ----------
  W.costCalc = function (host) {
    Book.head(host, 'What one HyDE query costs', 'A back-of-envelope model: the writer produces N documents of T tokens at a given speed (tokens per second, all N in parallel or one after another), then the encoder runs N + 1 times. The toy line times the real toy pipeline in your browser.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host); let N = 8, T = 150, tps = 50, par = 1, enc = 10;
    Book.slider(ctr, 'N', 1, 16, 1, N, function (v) { N = v; draw(); });
    Book.slider(ctr, 'tokens per document', 20, 512, 10, T, function (v) { T = v; draw(); });
    Book.slider(ctr, 'writer speed (tokens/s)', 10, 200, 5, tps, function (v) { tps = v; draw(); });
    Book.slider(ctr, 'encoder pass (ms)', 1, 50, 1, enc, function (v) { enc = v; draw(); });
    Book.select(ctr, 'samples', [{ value: 1, label: 'in parallel' }, { value: 0, label: 'one after another' }], 1, function (v) { par = +v; draw(); });
    let toy = null;
    function draw() {
      const gen = (par ? 1 : N) * T / tps * 1000, e = (N + 1) * enc;
      out.innerHTML = '';
      U.hbars(el('div', null, out), [{ label: 'plain dense retrieval', value: enc, note: U.f(enc, 0) + ' ms', color: C.base }, { label: 'HyDE: writing', value: gen, note: U.int(gen) + ' ms', color: C.hyde }, { label: 'HyDE: encoding', value: e, note: U.int(e) + ' ms', color: C.rel }], { width: 560, lw: 170, max: Math.max(gen, e, enc) * 1.15 });
      U.note(out, 'HyDE adds ≈ <b>' + U.f((gen + e - enc) / 1000, 2) + ' s</b> per query in this model (a ' + U.f((gen + e) / enc, 0) + '× slow-down over plain dense retrieval). Illustrative inputs, not measurements of InstructGPT.' + (toy ? ' Toy, measured here: writing 8 documents ' + U.f(toy[0], 0) + ' ms, encoding 9 texts ' + U.f(toy[1], 0) + ' ms.' : ''));
    }
    Book.button(ctr, 'time the toy', function () {
      if (!need(host)) return; const q = L.QS.qa[0]; let t0 = performance.now(); const D = HY.generate(L.gen('d48'), 'qa', q.q, 8, BT.rng(3), {}); const a = performance.now() - t0; t0 = performance.now();
      const e = L.enc('enc'); e.embed(HY.qToks(q.q)); D.forEach(function (d) { e.embed(HY.dToks(d.ids)); }); toy = [a, performance.now() - t0]; draw();
    });
    draw();
  };
})();
