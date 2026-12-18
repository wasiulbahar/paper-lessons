/* Part I widgets: the idea, knowledge-intensive tasks, parametric memory (the pre-trained toy generator), non-parametric memory
   (editing an index passage), the chain rule, teacher forcing, span corruption, the retriever, latent variables, log-sum-exp,
   the top-K approximation, earlier systems and the metrics. Toy models come from toy-weights.js (window.RGW); paper numbers from
   paper-data.js (window.PD). */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, WK = window.WK, RG = window.RG, PD = window.PD, BT = window.BT, DP = window.DP;
  const C = { seq: '#4553b8', tok: '#2f855a', closed: '#b7791f', bm: '#8a5a00', prior: '#718096', post: '#dd7a1f', ok: '#2f855a', bad: '#c0392b' };
  W.C = C;
  const need = function (host, name) { if (L.has(name)) return true; U.note(host, 'The stored toy model did not load.'); return false; };
  W.need = need;
  const sum = function (a) { return a.reduce(function (s, v) { return s + v; }, 0); };
  const fp = function (p) { return p >= 0.001 || p === 0 ? U.f(p, 3) : p.toExponential(1).replace('-', '−'); };
  W.fp = fp;
  const qMenu = function (Qs) { return Qs.map(function (q, i) { return { value: i, label: q.x }; }); };
  W.qMenu = qMenu;
  const ok = function (b) { return b ? '<span class="ok">✓</span>' : '·'; };
  const has = function (id, q) { return WK.hasAnswer(L.P[id], q.answers); };

  // ---------- the idea: one question through the trained toy RAG-Sequence ----------
  W.heroRag = function (host) {
    Book.head(host, 'Retrieve five passages, write one answer', 'Pick a test question about Tiny Wiki, the made-up encyclopaedia of lesson 21 (toy). The trained toy RAG-Sequence retrieves K = 5 passages, weights each with p(z|x), and reads each with its generator. For the true answer y the table shows how likely each passage makes it, and the share of p(y|x) each one contributes: the posterior.');
    if (!need(host, 'qa-seq')) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''), Qs = L.pickQA(15); let qi = 0;
    Book.select(ctr, 'question', qMenu(Qs), 0, function (v) { qi = +v; draw(); });
    function draw() {
      const q = Qs[qi], m = L.model('qa-seq'), r = m.example(q.x, RG.target(q.y), false), g = m.generate(q.x, { K: 5, maxlen: 8 }), pred = RG.text(g.ids);
      const py = r.ll.map(function (row) { return Math.exp(sum(row)); }), tot = sum(py.map(function (v, z) { return v * r.prior[z]; }));
      box.innerHTML = '';
      U.table(box, ['z', 'retrieved passage', 'p(z|x)', 'p(y|x,z)', 'posterior', 'answer?'], r.ids.map(function (id, z) {
        return [z + 1, L.pHtml(L.P[id], has(id, q) ? q.answers : null), U.f(r.prior[z], 3), fp(py[z]), '<b>' + U.f(r.post[z], 3) + '</b>', ok(has(id, q))];
      }));
      note.innerHTML = 'Question: <b>' + U.esc(q.x) + '</b> · true answer <b>' + U.esc(q.y) + '</b>. p(y|x) = Σ_z p(z|x) p(y|x,z) = <b>' + fp(tot) + '</b> (each p(y|x,z) includes the end token). Generated answer: <b>' + U.esc(pred) + '</b> ' + (RG.em(pred, q.answers) ? '<span class="ok">exact match</span>' : '<span class="bad">wrong</span>') + '. ' + (function () { let b = 0; r.post.forEach(function (v, z) { if (v > r.post[b]) b = z; }); return 'The largest posterior (' + U.f(r.post[b], 2) + ') goes to passage ' + (b + 1) + (has(r.ids[b], q) ? ', which states the answer.' : ', which does not contain the answer string.'); })();
    }
    draw();
  };

  // ---------- knowledge-intensive tasks ----------
  W.kiTasks = function (host) {
    Book.head(host, 'Four task families, one model', 'The paper’s four kinds of task, each with its datasets and sizes (Table 7), and the toy task of this book that stands in for it, with real examples drawn from Tiny Wiki.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let k = 0;
    const F = [
      { name: 'open-domain QA', rows: [0, 1, 2, 3], toy: 'qa', out: 'a short answer' },
      { name: 'abstractive QA', rows: [5], toy: null, out: 'a full sentence' },
      { name: 'question generation', rows: [4], toy: 'jeop', out: 'a Jeopardy clue' },
      { name: 'fact verification', rows: [6, 7], toy: 'fever', out: 'one label token' }];
    let seed = 1;
    Book.select(ctr, 'task family', F.map(function (f, i) { return { value: i, label: f.name }; }), 0, function (v) { k = +v; draw(); });
    Book.button(ctr, 'other examples', function () { seed++; draw(); });
    function draw() {
      const f = F[k]; box.innerHTML = '';
      U.table(box, ['paper dataset', 'train', 'dev', 'test'], f.rows.map(function (i) { const t = PD.t7[i]; return [t[0], U.int(t[1]), U.int(t[2]), typeof t[3] === 'number' ? U.int(t[3]) : t[3]]; }));
      if (!f.toy) { note.innerHTML = 'Output: ' + f.out + '. MS-MARCO has no toy counterpart here: Tiny Wiki’s sentences are too uniform for free-form answers to say anything. * = a hidden subset is used for evaluation (Table 7).'; return; }
      const D = L.T[f.toy], r = BT.rng(seed), ex = r.shuffle(D.train.slice()).slice(0, 4);
      el('div', { html: '<b>Toy task</b> · ' + D.train.length + ' / ' + D.dev.length + ' / ' + D.test.length + ' train / dev / test examples (toy)', style: 'font:13px var(--font-ui);margin:8px 0 2px' }, box);
      U.table(box, ['input x', 'output y'], ex.map(function (e) { return ['<code>' + U.esc(e.x) + '</code>', '<code>' + U.esc(e.y) + '</code>']; }));
      note.innerHTML = 'Output: ' + f.out + '. ' + (f.toy === 'jeop' ? 'The toy input names an entity and two relations; the clue must state both facts, which sit in different sentences, often different passages.' : f.toy === 'fever' ? 'Claims use one of the fact wordings with the true value (supports) or a wrong one (refutes).' : 'Questions use wordings unlike the passages, as in lesson 21.');
    }
    draw();
  };

  // ---------- parametric memory: the pre-trained toy generator fills in a fact ----------
  W.paramProbe = function (host) {
    Book.head(host, 'What the toy generator remembers', 'The toy generator was pre-trained with T5’s span corruption on Tiny Wiki’s articles (toy). Mask one fact of an article with the sentinel &lt;x0&gt; and ask it to fill the gap, with nothing retrieved: the answer can only come from its weights.');
    if (!need(host, 'pre')) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const facts = []; L.W.arts.forEach(function (a) { a.sents.forEach(function (s) { if (s.ans && WK.ASK.indexOf(s.rel) >= 0 && facts.length < 400) facts.push({ a: a, s: s }); }); });
    const pick = facts.filter(function (_, i) { return i % 9 === 0; }).slice(0, 30); let fi = 0;
    const gen = L.gen('pre');
    Book.select(ctr, 'fact', pick.map(function (f, i) { return { value: i, label: f.s.text + ' (' + f.a.entity.split + ')' }; }), 0, function (v) { fi = +v; draw(); });
    function draw() {
      const f = pick[fi], toks = WK.tokenize(f.s.text), at = WK.tokenize(f.s.ans), i = toks.findIndex(function (t, k) { return at.every(function (u, j) { return toks[k + j] === u; }); });
      const inp = WK.tokenize(f.a.title).concat(['/'], toks.slice(0, i), ['<x0>'], toks.slice(i + at.length));
      const ids = RG.ids(inp), out = RG.toks(gen.greedy(ids, 8).ids), d = RG.nextDist(gen, ids, [RG.idx['<x0>']]);
      const top = d.map(function (p, j) { return [p, j]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 6);
      const right = out[0] === '<x0>' && at.every(function (u, j) { return out[1 + j] === u; });
      box.innerHTML = '';
      el('div', { html: 'input: <code>' + U.esc(inp.join(' ')) + '</code><br>output: <code>' + U.esc(out.join(' ')) + '</code> ' + (right ? '<span class="ok">✓</span>' : '<span class="bad">✗</span>') + ' (true: <code>' + U.esc(at.join(' ')) + '</code>)', style: 'font-size:13.5px;margin:4px 0 8px' }, box);
      U.hbars(el('div', null, box), top.map(function (t) { return { label: RG.vocab[t[1]], value: t[0], text: U.pct(t[0], 1), color: RG.vocab[t[1]] === at[0] ? C.ok : C.prior }; }), { min: 0, max: 1, lw: 110, ticks: [0, 0.5, 1] });
      const pr = window.TR && window.TR.probe;
      note.innerHTML = 'Bars: the generator’s distribution for the first token of the gap (green = the true first piece). ' + (pr ? 'Over all asked facts the stored pre-trained generator fills <b>' + U.pct(pr.train[0] / pr.train[1]) + '</b> of the train-split entities’ gaps correctly, ' + U.pct(pr.test[0] / pr.test[1]) + ' for test-split entities (toy). Pre-training saw every article, so “test” here only means the entities that the fine-tuning questions do not cover.' : '');
    }
    draw();
  };

  // ---------- non-parametric memory: edit one passage, re-index it, ask again ----------
  W.nonparamEdit = function (host) {
    Book.head(host, 'Edit the index, change the answer', 'Pick a town and give it a new mayor. The widget rewrites that sentence in the town’s passage, recomputes that passage’s vector with the fixed passage encoder, and asks the trained toy RAG-Sequence and the closed-book toy again. No weights change (toy).');
    if (!need(host, 'qa-seq') || !need(host, 'qa-closed')) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const towns = L.W.world.towns, people = L.W.world.people.slice(0, 40).map(function (p) { return p.name; }); let ti = 0, ni = 3;
    Book.select(ctr, 'town', towns.map(function (t, i) { return { value: i, label: t.name + ' (mayor ' + t.mayor + ')' }; }), 0, function (v) { ti = +v; draw(); });
    Book.select(ctr, 'new mayor', people.map(function (n, i) { return { value: i, label: n }; }), ni, function (v) { ni = +v; draw(); });
    function draw() {
      const t = towns[ti], nm = people[ni], q = WK.QUESTIONS.mayor[0].replace('{n}', t.name), m = L.model('qa-seq');
      const p0 = L.P.filter(function (p) { return p.title === t.name && p.rels.indexOf('mayor') >= 0; })[0];
      const text = p0.text.split(' ').map(function (w) { return w === t.mayor ? nm : w; }).join(' ');
      const p1 = Object.assign({}, p0, { text: text, toks: WK.tokenize(p0.title).concat(['[SEP]'], WK.tokenize(text)) });
      const P2 = L.P.slice(); P2[p0.id] = p1;
      const D2 = L.D().slice(); D2[p0.id] = new DP.BiEncoder(L.pEnc(), L.pEnc()).embedP(p1);
      const m2 = new RG.Model(m.gen, L.dense(m.ret.q, D2), P2, { mode: 'seq', K: 5 });
      const a0 = RG.text(m.generate(q, { maxlen: 8 }).ids), a1 = RG.text(m2.generate(q, { maxlen: 8 }).ids), ac = RG.text(L.model('qa-closed').generate(q, { maxlen: 8 }).ids);
      box.innerHTML = '';
      U.table(box, ['', 'passage in the index', 'toy RAG answers', 'closed-book answers'], [
        ['before', L.pHtml(p0, [t.mayor]), '<b>' + U.esc(a0) + '</b>', U.esc(ac)],
        ['after the edit', L.pHtml(p1, [nm]), '<b>' + U.esc(a1) + '</b> ' + (a1 === nm ? '<span class="ok">follows the edit</span>' : '<span class="bad">does not follow</span>'), U.esc(ac) + ' (unchanged)']]);
      note.innerHTML = 'Question: <b>' + U.esc(q) + '</b>. One vector of ' + L.P.length + ' was recomputed. ' + (t.split === 'train' ? 'This town is in the training split: the fine-tuning questions asked about its mayor, so the closed-book model has memorised the old name.' : 'This town is in the ' + t.split + ' split: no fine-tuning question asked about it.');
    }
    draw();
  };

  // ---------- the chain rule on the closed-book toy ----------
  const altAnswers = function (q) {
    const w = L.W.world, pool = q.rel === 'job' ? WK.JOBS : q.rel === 'river' ? w.rivers : q.rel === 'mayor' ? w.people.map(function (p) { return p.name; }) : w.towns.map(function (t) { return t.name; });
    const out = [q.y]; for (let i = 0; out.length < 4 && i < pool.length; i++) { const c = pool[(i * 7 + q.x.length) % pool.length]; if (out.indexOf(c) < 0) out.push(c); }
    return out;
  };
  W.chainRule = function (host) {
    Book.head(host, 'A sentence is a product of token probabilities', 'The closed-book toy (the generator fine-tuned on question → answer, nothing retrieved) scores four candidate answers. Each answer’s probability is the product of one factor per token, the end token &lt;/s&gt; included (toy).');
    if (!need(host, 'qa-closed')) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''), Qs = L.pickQA(15); let qi = 0;
    Book.select(ctr, 'question', qMenu(Qs), 0, function (v) { qi = +v; draw(); });
    function draw() {
      const q = Qs[qi], gen = L.model('qa-closed').gen, inp = RG.closedInput(q.x), rows = [], bars = [];
      altAnswers(q).forEach(function (a, k) {
        const y = RG.target(a), r = gen.loss(inp, y, { grad: false }), lp = r.loss.nll.map(function (v) { return -v; }), toks = RG.toks(y).concat(['</s>']);
        rows.push([(k === 0 ? '<b>' : '') + U.esc(a) + (k === 0 ? '</b> (true)' : ''), toks.map(function (t, i) { return '<code>' + U.esc(t) + '</code> ' + U.f(Math.exp(lp[i]), 3); }).join(' × '), U.f(sum(lp), 2), fp(Math.exp(sum(lp)))]);
        bars.push({ label: a, value: Math.exp(sum(lp)), text: fp(Math.exp(sum(lp))), color: k === 0 ? C.ok : C.prior });
      });
      box.innerHTML = ''; U.table(box, ['candidate y', 'p(y_i | x, y_<i) per token', 'log p(y|x)', 'p(y|x)'], rows);
      U.hbars(el('div', null, box), bars, { min: 0, max: 1, lw: 110, ticks: [0, 0.5, 1] });
      note.innerHTML = 'Question: <b>' + U.esc(q.x) + '</b>. The log-probability column is the sum of the logs of the factors. A multi-piece name such as “bel ##ford” needs every piece to be likely.';
    }
    draw();
  };

  // ---------- teacher forcing ----------
  W.teacherForce = function (host) {
    Book.head(host, 'Training feeds the truth, generation feeds itself', 'Left: one teacher-forced pass of the closed-book toy over the true answer: at every position the decoder sees the true prefix, and the loss adds −log p(true token). Right: free greedy generation, where each step feeds back the model’s own choice (toy).');
    if (!need(host, 'qa-closed')) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''), Qs = L.pickQA(15).concat(L.T.qa.test.slice(40, 55)); let qi = 0;
    Book.select(ctr, 'question', qMenu(Qs), 0, function (v) { qi = +v; draw(); });
    function draw() {
      const q = Qs[qi], gen = L.model('qa-closed').gen, inp = RG.closedInput(q.x), y = RG.target(q.y), r = gen.loss(inp, y, { grad: false }), V = gen.cfg.V, rows = [];
      const toks = RG.toks(y).concat(['</s>']);
      toks.forEach(function (t, i) {
        const row = Array.from(r.probs.subarray(i * V, (i + 1) * V)); let b = 0; row.forEach(function (p, j) { if (p > row[b]) b = j; });
        rows.push([i + 1, '<code>' + U.esc(['<s>'].concat(toks.slice(0, i)).join(' ')) + '</code>', '<code>' + U.esc(t) + '</code>', U.f(row[RG.idx[t]], 3), U.f(-Math.log(row[RG.idx[t]]), 3), '<code>' + U.esc(RG.vocab[b]) + '</code>' + (RG.vocab[b] === t ? '' : ' <span class="bad">≠</span>')]);
      });
      const g = RG.text(gen.greedy(inp, 8).ids);
      box.innerHTML = ''; U.table(box, ['i', 'decoder input (true prefix)', 'true y_i', 'p(y_i)', '−log p', 'model’s top token'], rows);
      note.innerHTML = 'Loss for this pair: <b>' + U.f(sum(r.loss.nll), 3) + '</b> nats, computed in one pass. Free greedy generation outputs <b>' + U.esc(g) + '</b> ' + (RG.em(g, q.answers) ? '<span class="ok">(right)</span>' : '<span class="bad">(wrong: once a step goes wrong, later steps see the wrong prefix)</span>') + '. Question: ' + U.esc(q.x) + '.';
    }
    draw();
  };

  // ---------- span corruption ----------
  W.spanCorrupt = function (host) {
    Book.head(host, 'How the toy generator was pre-trained', 'T5’s span corruption (lesson 11), the pre-training of this book’s toy generator: random spans of a piece of article are replaced by sentinels &lt;x0&gt;, &lt;x1&gt;, … in the input, and the target lists each sentinel followed by the tokens it hid. BART’s noising differs: it reconstructs the whole text.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let ai = 0, noise = 0.15, seed = 1;
    Book.select(ctr, 'article', L.W.arts.slice(0, 30).map(function (a, i) { return { value: i, label: a.title }; }), 0, function (v) { ai = +v; draw(); });
    Book.slider(ctr, 'noise', 0.05, 0.5, 0.05, noise, function (v) { noise = v; draw(); }, function (v) { return U.pct(v); });
    Book.button(ctr, 'new draw', function () { seed++; draw(); });
    function draw() {
      const a = L.W.arts[ai], toks = WK.tokenize(a.title).concat(['/'], WK.tokenize(a.sents.slice(0, 3).map(function (s) { return s.text; }).join(' '))), c = RG.corrupt(toks, BT.rng(seed), noise);
      const show = function (t) { return t.map(function (x) { return /^<x\d>$/.test(x) ? '<mark>' + U.esc(x) + '</mark>' : U.esc(x); }).join(' '); };
      box.innerHTML = '';
      U.table(box, ['', 'tokens'], [['original (' + toks.length + ')', '<code>' + U.esc(toks.join(' ')) + '</code>'], ['encoder input (' + c[0].length + ')', '<code>' + show(c[0]) + '</code>'], ['decoder target (' + c[1].length + ')', '<code>' + show(c[1]) + '</code>']]);
      note.innerHTML = Math.round(toks.length * noise) + ' of ' + toks.length + ' tokens hidden in ' + c[1].filter(function (x) { return /^<x\d>$/.test(x); }).length + ' span(s). The toy was pre-trained this way at 15% noise on windows of 2–5 sentences (toy).';
    }
    draw();
  };

  // ---------- the retriever ----------
  W.retrieverRecap = function (host) {
    Book.head(host, 'Scores, top K, softmax', 'The toy DPR question encoder (lesson 21) turns the question into a vector q(x); every passage already has a stored vector d(z). The dot products rank all ' + L.P.length + ' passages; RAG keeps the top K and turns their scores into p(z|x) with a softmax over those K (toy).');
    if (!need(host, 'pre')) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''), Qs = L.pickQA(15); let qi = 0, K = 5;
    Book.select(ctr, 'question', qMenu(Qs), 0, function (v) { qi = +v; draw(); });
    Book.slider(ctr, 'K', 1, 8, 1, K, function (v) { K = v; draw(); });
    function draw() {
      const q = Qs[qi], R = L.dense(L.dprQ()).retrieve(q.x, 8, false), pr = RG.softmax(R.s.slice(0, K));
      box.innerHTML = '';
      U.table(box, ['rank', 'passage', 'd(z)ᵀq(x)', 'p(z|x) over top ' + K, 'answer?'], R.ids.map(function (id, i) { return { cls: i < K ? '' : 'dim', cells: [i + 1, L.pHtml(L.P[id], has(id, q) ? q.answers : null), U.f(R.s[i], 2), i < K ? U.f(pr[i], 3) : '—', ok(has(id, q))] }; }));
      note.innerHTML = 'Question: <b>' + U.esc(q.x) + '</b>. Gap between the first two scores: ' + U.f(R.s[0] - R.s[1], 2) + ', a probability ratio of e^' + U.f(R.s[0] - R.s[1], 2) + ' = ' + U.f(Math.exp(R.s[0] - R.s[1]), 1) + '. Ranks beyond K (grey) get no weight at all.';
    }
    draw();
  };

  // ---------- latent variables: a mixture of three passages ----------
  W.mixture = function (host) {
    Book.head(host, 'Prior, likelihood, posterior', 'Three passages. Set the retriever’s weight for each (normalised to add up to 1: the prior) and how likely each makes the answer (the likelihood). The marginal p(y|x) adds prior × likelihood; the posterior is each passage’s share of it.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const pr = [0.6, 0.3, 0.1], li = [0.05, 0.8, 0.2];
    [0, 1, 2].forEach(function (i) { Book.slider(ctr, 'weight z' + (i + 1), 0.01, 1, 0.01, pr[i], function (v) { pr[i] = v; draw(); }); });
    [0, 1, 2].forEach(function (i) { Book.slider(ctr, 'p(y|x,z' + (i + 1) + ')', 0, 1, 0.01, li[i], function (v) { li[i] = v; draw(); }); });
    function draw() {
      const s = sum(pr), p = pr.map(function (v) { return v / s; }), j = p.map(function (v, i) { return v * li[i]; }), m = sum(j), post = j.map(function (v) { return m ? v / m : 0; });
      const rows = []; [0, 1, 2].forEach(function (i) { rows.push({ label: 'z' + (i + 1) + ' prior', value: p[i], text: U.f(p[i], 3), color: C.prior }); rows.push({ label: 'z' + (i + 1) + ' posterior', value: post[i], text: U.f(post[i], 3), color: C.post }); });
      U.hbars(box, rows, { min: 0, max: 1, lw: 110, ticks: [0, 0.5, 1] });
      note.innerHTML = 'p(y|x) = ' + p.map(function (v, i) { return U.f(v, 2) + '·' + U.f(li[i], 2); }).join(' + ') + ' = <b>' + U.f(m, 3) + '</b>. ' + (m ? 'The passage whose likelihood is highest relative to the others gains posterior weight; one with likelihood 0 loses all of it.' : 'Every likelihood is 0, so the answer is impossible and the posterior is undefined.');
    }
    draw();
  };

  // ---------- log-sum-exp ----------
  W.lseDemo = function (host) {
    Book.head(host, 'Adding tiny probabilities', 'Three sequence log-probabilities a₁, a₂, a₃. The naive formula log(e^a₁ + e^a₂ + e^a₃) breaks once e^a underflows to 0 in double precision (below about e^−745); the shifted formula does not.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), a = [-1000, -1001, -1003];
    [0, 1, 2].forEach(function (i) { Book.slider(ctr, 'a' + (i + 1), -1200, 0, 1, a[i], function (v) { a[i] = v; draw(); }); });
    function draw() {
      const naive = Math.log(sum(a.map(Math.exp))), m = Math.max.apply(null, a), sh = m + Math.log(sum(a.map(function (v) { return Math.exp(v - m); })));
      box.innerHTML = '';
      U.table(box, ['', 'value'], [['e^a₁, e^a₂, e^a₃ as stored', a.map(function (v) { return Math.exp(v) === 0 ? '<span class="bad">0</span>' : Math.exp(v).toExponential(2); }).join(', ')], ['naive log Σ e^a', isFinite(naive) ? U.f(naive, 4) : '<span class="bad">−∞</span>'], ['m = max a', U.f(m, 0)], ['m + log Σ e^(a − m)', '<b>' + U.f(sh, 4) + '</b>'], ['posterior weights e^(a − lse)', a.map(function (v) { return U.f(Math.exp(v - sh), 3); }).join(', ')]]);
    }
    draw();
  };

  // ---------- the top-K approximation: how much softmax mass the top K hold ----------
  W.topkMass = function (host) {
    Book.head(host, 'How much of the sum does top-K keep?', 'For every test question, a softmax over the scores of all ' + L.P.length + ' passages, then the share of that total held by the top K. Compare the toy DPR’s question encoder with the one fine-tuned inside the toy RAG-Sequence (toy).');
    if (!need(host, 'qa-seq')) return;
    const box = el('div', null, host), note = U.note(host, 'computing…');
    U.later(function () {
      const KS = [1, 2, 3, 5, 8, 10, 15, 20], res = {};
      ['dpr', 'qa-seq'].forEach(function (n) {
        const ret = L.dense(L.qOf(n)), acc = KS.map(function () { return 0; });
        L.T.qa.test.forEach(function (q) { const all = ret.retrieve(q.x, 1, false).all, p = RG.softmax(all).sort(function (a, b) { return b - a; }); let c = 0; KS.forEach(function (k, j) { c = sum(p.slice(0, k)); acc[j] += c / L.T.qa.test.length; }); });
        res[n] = acc;
      });
      U.lines(box, [{ name: 'toy DPR encoder', color: C.prior, points: KS.map(function (k, j) { return [k, res.dpr[j]]; }) }, { name: 'after RAG fine-tuning', color: C.seq, points: KS.map(function (k, j) { return [k, res['qa-seq'][j]]; }) }], { ymin: 0, ymax: 1, xlabel: 'K', ylabel: 'softmax mass in top K', yfmt: function (v) { return U.pct(v); } });
      note.innerHTML = 'Mean over ' + L.T.qa.test.length + ' test questions. With K = 5 the top passages hold ' + U.pct(res.dpr[3], 1) + ' (toy DPR) and ' + U.pct(res['qa-seq'][3], 1) + ' (fine-tuned) of the full softmax; the rest is what the approximation drops before renormalising.';
    });
  };

  // ---------- before RAG ----------
  W.beforeTimeline = function (host) {
    Book.head(host, 'Retrieve-and-extract, latent retrieval, closed book', 'Systems the paper compares with or builds on. Exact match on Natural Questions comes from the paper’s Table 1 where it reports one.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const S = [
      ['DrQA', 2017, 'TF-IDF retriever + extractive reader', null, 'Answers are spans copied from retrieved Wikipedia text; retriever not trained.'],
      ['ORQA', 2019, 'learned retriever + extractive reader, latent passage', null, 'Pre-trains the retriever with the inverse cloze task, then trains both through a latent passage.'],
      ['REALM', 2020, 'latent retrieval during masked-LM pre-training + extractive reader', 40.4, 'Re-indexes Wikipedia asynchronously during pre-training; salient span masking.'],
      ['DPR', 2020, 'supervised bi-encoder + extractive reader', 41.5, 'Lesson 21. Retriever trained with gold passages; reader re-ranks and extracts.'],
      ['T5-11B', 2020, 'closed book: answers from the weights', 34.5, 'Fine-tuned on question → answer with nothing retrieved; 36.6 with salient span masking.'],
      ['RAG-Sequence', 2020, 'DPR retriever + BART generator, latent passage', 44.5, 'Generates answers; trains the question encoder through the generator’s likelihood.']];
    let k = 5;
    Book.select(ctr, 'system', S.map(function (s, i) { return { value: i, label: s[0] + ' (' + s[1] + ')' }; }), k, function (v) { k = +v; draw(); });
    function draw() {
      U.hbars(box, S.map(function (s, i) { return { label: s[0] + ' · ' + s[1], value: s[3], text: s[3] == null ? '' : U.f(s[3], 1), bold: i === k, color: i === 5 ? C.seq : i === 4 ? C.closed : C.prior }; }), { min: 0, max: 50, lw: 150, ticks: [0, 25, 50] });
      note.innerHTML = '<b>' + S[k][0] + '</b>: ' + S[k][2] + '. ' + S[k][4] + (S[k][3] == null ? ' (No Natural Questions number in the RAG paper.)' : '');
    }
    draw();
  };

  // ---------- metrics ----------
  const toks = function (s) { return RG.norm(s).split(' ').filter(Boolean); };
  const bleu1 = function (h, r) {
    const H = toks(h), R = toks(r); if (!H.length) return 0; const cnt = {}; R.forEach(function (w) { cnt[w] = (cnt[w] || 0) + 1; });
    let m = 0; H.forEach(function (w) { if (cnt[w]) { m++; cnt[w]--; } });
    return (m / H.length) * (H.length < R.length ? Math.exp(1 - R.length / H.length) : 1);
  };
  const rougeL = function (h, r, beta) {
    const H = toks(h), R = toks(r); if (!H.length || !R.length) return 0;
    const T = []; for (let i = 0; i <= H.length; i++) T.push(new Array(R.length + 1).fill(0));
    for (let i = 1; i <= H.length; i++) for (let j = 1; j <= R.length; j++) T[i][j] = H[i - 1] === R[j - 1] ? T[i - 1][j - 1] + 1 : Math.max(T[i - 1][j], T[i][j - 1]);
    const l = T[H.length][R.length], p = l / H.length, rc = l / R.length; if (!l) return 0;
    return (1 + beta * beta) * p * rc / (rc + beta * beta * p);
  };
  W.bleu1 = bleu1; W.rougeL = rougeL;
  W.metricsDemo = function (host) {
    Book.head(host, 'Score a prediction', 'Type a prediction and a reference, or pick an example. Exact match after normalisation, BLEU-1 (unigram precision with the brevity penalty) and ROUGE-L (longest common subsequence; β = 1.2 weights recall a little more, as in the COCO scorer MS-MARCO’s evaluation uses). Here both are computed on the normalised words.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host);
    const EX = [['The Pound sterling.', 'pound sterling'], ['pound', 'pound sterling'], ['The middle ear includes the tympanic cavity and the three ossicles.', 'The middle ear is the portion of the ear internal to the eardrum.'], ['a farmer who comes from belford', 'a farmer who comes from belford']];
    const h = el('input', { type: 'text', value: EX[0][0], 'aria-label': 'prediction', style: 'width:100%;margin:4px 0' }, box), r = el('input', { type: 'text', value: EX[0][1], 'aria-label': 'reference', style: 'width:100%;margin:4px 0' }, box), out = el('div', null, box);
    Book.select(ctr, 'example', EX.map(function (e, i) { return { value: i, label: e[0].slice(0, 40) }; }), 0, function (v) { h.value = EX[+v][0]; r.value = EX[+v][1]; draw(); });
    h.addEventListener('input', draw); r.addEventListener('input', draw);
    function draw() {
      out.innerHTML = '';
      U.table(out, ['', 'value'], [['normalised prediction', '<code>' + U.esc(RG.norm(h.value)) + '</code>'], ['normalised reference', '<code>' + U.esc(RG.norm(r.value)) + '</code>'], ['exact match', RG.em(h.value, [r.value]) ? '<b>1</b>' : '<b>0</b>'], ['BLEU-1', U.f(bleu1(h.value, r.value), 3)], ['ROUGE-L (β = 1.2)', U.f(rougeL(h.value, r.value, 1.2), 3)]]);
    }
    draw();
  };
})();
