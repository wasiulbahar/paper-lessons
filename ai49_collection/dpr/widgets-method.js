/* Part II widgets: the two encoders, the [CLS] vector, Eq. (2), negatives, in-batch training, the batch layout of the code, gradients,
   positives and distant supervision, the learning-rate schedule, indexing (flat and the HNSW inner-product trick), the hybrid and the reader. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, WK = window.WK, PD = window.PD, BT = window.BT, DP = window.DP;
  const C = W.C, pText = W.pText;
  const need = function (host, name) { if (L.has(name || 'dpr')) return true; U.note(host, 'The stored toy model is missing.'); return false; };

  // ---------- Eq. (1): two encoders ----------
  W.twoTowers = function (host) {
    Book.head(host, 'Two encoders, one dot product', 'Equation (1): sim(q, p) = E_Q(q)ᵀ E_P(p). Pick a question and a passage. The toy question encoder and the toy passage encoder (two separate copies of the toy BERT, trained together) each turn their text into the [CLS] vector, 32 numbers; the score is their dot product.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const Qs = L.pickQs(L.W.test, 15); let qi = 0, pj = 0;
    Book.select(ctr, 'question', Qs.map(function (q, i) { return { value: i, label: q.q }; }), 0, function (v) { qi = +v; draw(); });
    Book.select(ctr, 'passage', [{ value: 0, label: 'its gold passage' }, { value: 1, label: 'another passage of the same article' }, { value: 2, label: 'a passage of another article' }], 0, function (v) { pj = +v; draw(); });
    function draw() {
      const q = Qs[qi], g = L.P[q.gold], net = L.dpr('dpr');
      const same = L.P.filter(function (p) { return p.art === g.art && p.id !== g.id; })[0], other = L.P[(g.id + 97) % L.P.length];
      const p = [g, same || other, other][pj], qv = net.embedQ(q.q), pv = L.index('dpr')[p.id];
      box.innerHTML = '';
      el('div', { class: 'small', html: '<b>E_Q</b>(“' + U.esc(q.q) + '”) =' }, box); U.strip(box, qv, { cell: 15 });
      el('div', { class: 'small', html: '<b>E_P</b>(' + pText(p) + ') =' }, box); U.strip(box, pv, { cell: 15 });
      const prod = qv.map(function (x, i) { return x * pv[i]; });
      el('div', { class: 'small', html: 'entry by entry, q<sub>i</sub> × p<sub>i</sub> (sum = the score):' }, box); U.strip(box, prod, { cell: 15 });
      note.innerHTML = 'sim(q, p) = Σ q<sub>i</sub> p<sub>i</sub> = <b>' + U.f(BT.dot(qv, pv), 2) + '</b>. Its rank among all ' + L.P.length + ' passages for this question: <b>' + (L.search('dpr', q.q).ids.indexOf(p.id) + 1) + '</b>. Toy, d = 32; the paper’s d = ' + PD.model.d + '.';
    }
    draw();
  };

  // ---------- the [CLS] row ----------
  W.clsRow = function (host) {
    Book.head(host, 'Which output is the vector?', 'The encoder returns one 32-number row per token. DPR keeps only the row at [CLS], the first token (hf_models.py L127). Here is the trained toy question encoder on one question: every row, with the [CLS] row outlined.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const Qs = L.pickQs(L.W.test, 15); let qi = 0;
    Book.select(ctr, 'question', Qs.map(function (q, i) { return { value: i, label: q.q }; }), 0, function (v) { qi = +v; draw(); });
    function draw() {
      const x = DP.qInput(Qs[qi].q), X = L.dpr('dpr').q.run(x.ids, x.segs).X, n = x.toks.length, H = X.c;
      box.innerHTML = ''; const cw = 9, lw = 70, svg = U.svg(box, lw + H * cw + 10, n * 16 + 10, 360);
      let mx = 0; for (let i = 0; i < X.v.length; i++) mx = Math.max(mx, Math.abs(X.v[i]));
      for (let i = 0; i < n; i++) {
        U.text(svg, lw - 6, 16 * i + 18, x.toks[i], { a: 'end', s: 11, m: 1 });
        for (let j = 0; j < H; j++) { const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('x', lw + j * cw); r.setAttribute('y', 16 * i + 6); r.setAttribute('width', cw - 1); r.setAttribute('height', 14); r.setAttribute('fill', U.heat(X.v[i * H + j] / mx)); svg.appendChild(r); }
      }
      const o = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); o.setAttribute('x', lw - 2); o.setAttribute('y', 4); o.setAttribute('width', H * cw + 2); o.setAttribute('height', 18); o.setAttribute('fill', 'none'); o.setAttribute('stroke', 'var(--accent)'); o.setAttribute('stroke-width', 2.5); svg.appendChild(o);
      note.innerHTML = n + ' tokens × ' + H + ' numbers; the vector is the first row. Through the attention layers it has read every other token, so it can summarise the whole question. The pooler of BERT (a tanh layer on [CLS]) is not used.';
    }
    draw();
  };

  // ---------- Eq. (2) on a real batch ----------
  W.inbatchMatrix = function (host) {
    Book.head(host, 'The in-batch score matrix', 'A batch of B training questions, each with its positive passage (and, optionally, one BM25 negative). S = Q Pᵀ: one row per question, one column per passage, coloured by the trained toy model’s scores. Each row’s positive is outlined; every other column of that row is a negative. Change B.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let B = 6, hard = 1, seed = 1;
    Book.slider(ctr, 'B', 2, 12, 1, B, function (v) { B = v; draw(); });
    Book.select(ctr, 'BM25 negatives per question', [0, 1, 2], hard, function (v) { hard = +v; draw(); });
    Book.button(ctr, 'New batch', function () { seed++; draw(); });
    const pools = DP.pools(L.W.train, L.P, L.bm());
    function draw() {
      const r = BT.rng(seed), idx = r.shuffle(L.W.train.map(function (_, i) { return i; })).slice(0, B), b = DP.batch(L.W.train, pools, L.P, idx, { hard: hard }, r);
      const net = L.dpr('dpr'), Q = b.qs.map(function (q) { return net.embedQ(q); }), P = b.ps.map(function (p) { return L.index('dpr')[p.id]; });
      const S = Q.map(function (q) { return P.map(function (p) { return BT.dot(q, p); }); }), n = P.length;
      let mx = 0; S.forEach(function (row) { row.forEach(function (v) { mx = Math.max(mx, Math.abs(v)); }); });
      box.innerHTML = ''; const cs = Math.min(34, Math.floor(560 / n)), lw = 230, svg = U.svg(box, lw + n * cs + 10, B * cs + 30, 420);
      b.qs.forEach(function (q, i) {
        U.text(svg, lw - 6, 24 + i * cs + cs / 2 + 4, q.length > 34 ? q.slice(0, 33) + '…' : q, { a: 'end', s: 10.5 });
        S[i].forEach(function (v, j) {
          const rr = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); rr.setAttribute('x', lw + j * cs); rr.setAttribute('y', 22 + i * cs); rr.setAttribute('width', cs - 2); rr.setAttribute('height', cs - 2); rr.setAttribute('fill', U.heat(v / mx));
          if (b.pos[i] === j) { rr.setAttribute('stroke', C.ok); rr.setAttribute('stroke-width', 3); }
          svg.appendChild(rr);
        });
      });
      for (let j = 0; j < n; j++) U.text(svg, lw + j * cs + cs / 2, 16, (b.pos.indexOf(j) >= 0 ? 'p' : 'h') + (j + 1), { s: 9.5 });
      const probs = S.map(function (row) { return BT.softmax(row); }), nll = probs.map(function (p, i) { return -Math.log(p[b.pos[i]]); });
      const ok = S.filter(function (row, i) { return row.indexOf(Math.max.apply(null, row)) === b.pos[i]; }).length;
      note.innerHTML = 'B = ' + B + ' questions, ' + n + ' passages (' + B + ' positives' + (hard ? ' + ' + B * hard + ' BM25 negatives' : '') + '): <b>' + U.int(B * n) + '</b> scored pairs from only ' + U.int(B + n) + ' encoder passes. Each question has <b>' + (n - 1) + '</b> negatives. Loss (Eq. 2, mean over rows) = <b>' + U.f(nll.reduce(function (s, x) { return s + x; }, 0) / B, 3) + '</b>; the positive scores highest in ' + ok + ' of ' + B + ' rows. Column labels: p = some question’s positive, h = a BM25 negative.';
    }
    draw();
  };

  // ---------- the code's batch layout ----------
  W.batchLayout = function (host) {
    Book.head(host, 'How the code lays out a batch', 'create_biencoder_input (biencoder.py L92–162) puts, for each question in turn, its positive, then its “other” (random) negatives, then its hard negatives into one long list of passages. The positive of question i lands at row i × (1 + other + hard). Change the counts.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    let B = 4, other = 0, hard = 1;
    Book.slider(ctr, 'questions B', 1, 8, 1, B, function (v) { B = v; draw(); });
    Book.slider(ctr, 'other negatives', 0, 3, 1, other, function (v) { other = v; draw(); });
    Book.slider(ctr, 'hard negatives', 0, 3, 1, hard, function (v) { hard = v; draw(); });
    function draw() {
      const per = 1 + other + hard, rows = [];
      for (let i = 0; i < B; i++) { const s = i * per; rows.push(['q' + (i + 1), s, other ? (s + 1) + '–' + (s + other) : '—', hard ? (s + 1 + other) + '–' + (s + other + hard) : '—']); }
      box.innerHTML = ''; U.table(box, ['question', 'positive row', 'other negative rows', 'hard negative rows'], rows);
      const n = B * per;
      out.innerHTML = 'Passages in the batch: B × (1 + other + hard) = ' + B + ' × ' + per + ' = <b>' + n + '</b>. Score matrix: ' + B + ' × ' + n + '. Positive indices: [' + rows.map(function (r) { return r[1]; }).join(', ') + ']. Each question has <b>' + (n - 1) + '</b> negatives: its own ' + (per - 1) + ' plus all ' + (n - per) + ' passages of the other questions. The paper’s best: batch ' + PD.trainCfg.batch + ', one BM25 negative each → ' + PD.trainCfg.batch * 2 + ' passages, ' + (PD.trainCfg.batch * 2 - 1) + ' negatives per question.';
    }
    draw();
  };

  // ---------- three kinds of negatives ----------
  W.negKinds = function (host) {
    Book.head(host, 'Random, BM25 and gold negatives', 'For one training question, the three kinds of negative passage of §3.2, picked here exactly as the toy trainer picks them. A good negative is one the model could confuse with the positive.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const Qs = L.pickQs(L.W.train, 15), pools = DP.pools(Qs, L.P, L.bm()); let qi = 0, seed = 3;
    Book.select(ctr, 'question', Qs.map(function (q, i) { return { value: i, label: q.q }; }), 0, function (v) { qi = +v; draw(); });
    Book.button(ctr, 'Draw again', function () { seed++; draw(); });
    function draw() {
      const q = Qs[qi], pl = pools[qi], r = BT.rng(seed), rnd = L.P[r.pick(pl.other)], hard = L.P[pl.hard[0]];
      let g; do { g = L.W.train[r.int(L.W.train.length)]; } while (WK.hasAnswer(L.P[g.gold], q.answers) || g.gold === q.gold);
      box.innerHTML = '';
      const sc = function (p) { return L.has('dpr') ? U.f(BT.dot(L.dpr('dpr').embedQ(q.q), L.index('dpr')[p.id]), 2) : '—'; };
      U.table(box, ['kind', 'passage', 'BM25', 'toy DPR score'], [['positive', pText(L.P[q.gold], q.answers), U.f(L.bm().score(q.q, q.gold), 2), sc(L.P[q.gold])], ['random', pText(rnd), U.f(L.bm().score(q.q, rnd.id), 2), sc(rnd)], ['BM25 (top passage without the answer)', pText(hard), U.f(L.bm().score(q.q, hard.id), 2), sc(hard)], ['gold (another question’s positive)', pText(L.P[g.gold]), U.f(L.bm().score(q.q, g.gold), 2), sc(L.P[g.gold])]]);
      note.innerHTML = 'Question: <b>' + U.esc(q.q) + '</b>. The BM25 negative shares the name and often looks very close to the positive: it is the hardest. Random and gold negatives are usually about someone else and are easy to rule out.';
    }
    draw();
  };

  // ---------- gradient on the question vector ----------
  W.gradPull = function (host) {
    Book.head(host, 'Which way does training push?', 'A 2-D toy: one question vector q (orange), its positive (green) and three negatives (red). The gradient of Eq. (2) with respect to q is Σ_j (P_j − y_j) p_j: towards the positive, away from each negative in proportion to its probability. Drag the slider to step q along the negative gradient.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    const P = [[1.2, 0.9], [1.4, -0.2], [-0.6, 1.1], [0.3, -1.3]]; let steps = 0, lr = 0.3;
    Book.slider(ctr, 'gradient steps', 0, 20, 1, steps, function (v) { steps = v; draw(); });
    Book.slider(ctr, 'learning rate', 0.05, 1, 0.05, lr, function (v) { lr = v; draw(); }, function (v) { return v.toFixed(2); });
    function grad(q) { const s = P.map(function (p) { return BT.dot(q, p); }), pr = BT.softmax(s); return { g: [0, 1].map(function (d) { return P.reduce(function (acc, p, j) { return acc + (pr[j] - (j === 0 ? 1 : 0)) * p[d]; }, 0); }), pr: pr }; }
    function draw() {
      let q = [1.3, -0.9]; const path = [q.slice()];
      for (let t = 0; t < steps; t++) { const g = grad(q).g; q = [q[0] - lr * g[0], q[1] - lr * g[1]]; path.push(q.slice()); }
      const G = grad(q);
      box.innerHTML = ''; const svg = U.svg(box, 360, 260, 280), o = [180, 130], s = 70, X = function (v) { return [o[0] + s * v[0], o[1] - s * v[1]]; };
      U.arrow(svg, 10, o[1], 350, o[1], { color: 'var(--line)', head: 1 }); U.arrow(svg, o[0], 250, o[0], 10, { color: 'var(--line)', head: 1 });
      P.forEach(function (p, j) { const a = X(p); U.arrow(svg, o[0], o[1], a[0], a[1], { color: j ? C.bad : C.ok, w: 2 }); U.text(svg, a[0] + 8, a[1] - 4, j ? 'n' + j : 'p⁺', { s: 11, c: j ? C.bad : C.ok, b: 1 }); });
      for (let i = 1; i < path.length; i++) { const a = X(path[i - 1]), b2 = X(path[i]); U.arrow(svg, a[0], a[1], b2[0], b2[1], { color: C.bm, head: 1, dash: '3 2' }); }
      const a = X(q); U.arrow(svg, o[0], o[1], a[0], a[1], { color: C.bm, w: 2.6 }); U.text(svg, a[0] + 8, a[1] + 12, 'q', { b: 1, c: C.bm });
      out.innerHTML = 'P(positive) = <b>' + U.f(G.pr[0], 3) + '</b>, loss = ' + U.f(-Math.log(G.pr[0]), 3) + '; negatives: ' + G.pr.slice(1).map(function (x) { return U.f(x, 3); }).join(', ') + '. In DPR the same gradient also reaches every passage vector (∂L/∂p_j = (P_j − y_j) q), and from the vectors flows back into both encoders.';
    }
    draw();
  };

  // ---------- positives: gold vs distant supervision ----------
  W.distantPos = function (host) {
    Book.head(host, 'Choosing the positive passage', 'Some datasets name the passage a question came from (gold); others give only the answer. Then the paper takes the highest-ranked BM25 passage that contains the answer, using question + answer as the query (App. A). How often does that pick the gold passage in Tiny Wiki?');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let withAns = true, qi = 0; const Qs = L.pickQs(L.W.train, 15);
    Book.select(ctr, 'query', [{ value: 1, label: 'question + answer (App. A)' }, { value: 0, label: 'question only (TREC, WQ, TriviaQA, §4.2)' }], 1, function (v) { withAns = v === '1'; draw(); });
    Book.select(ctr, 'example', Qs.map(function (q, i) { return { value: i, label: q.q }; }), 0, function (v) { qi = +v; draw(); });
    const pick = function (q, wa) { const r = L.bm().rank(q.q + (wa ? ' ' + q.answers[0] : '')); for (let i = 0; i < 100 && i < r.length; i++) if (WK.hasAnswer(L.P[r[i][1]], q.answers)) return r[i][1]; return -1; };
    function draw() {
      let same = 0, none = 0; L.W.train.forEach(function (q) { const p = pick(q, withAns); if (p === q.gold) same++; if (p < 0) none++; });
      const q = Qs[qi], p = pick(q, withAns);
      box.innerHTML = ''; U.table(box, ['', 'passage'], [['gold', pText(L.P[q.gold], q.answers)], ['distant pick', p < 0 ? '<i>none in the top 100</i>' : pText(L.P[p], q.answers) + (p === q.gold ? ' <span class="ok">= gold</span>' : ' <span class="bad">≠ gold</span>')]]);
      note.innerHTML = 'Over all ' + L.W.train.length + ' toy training questions the distant pick equals the gold passage <b>' + U.pct(same / L.W.train.length, 1) + '</b> of the time; ' + none + ' questions find no answer-bearing passage. A wrong pick is still a passage with the answer string, often a useful positive anyway: in the paper, training on distant positives cost only about 1 point (Table 5: top-20 ' + PD.t5[0][1][2] + ' → ' + PD.t5[1][1][2] + ').';
    }
    draw();
  };

  // ---------- learning-rate schedule ----------
  W.lrSchedule = function (host) {
    Book.head(host, 'Warm-up, then linear decay', 'get_schedule_linear (model_utils.py L95–107): the learning rate rises linearly for the warm-up steps, then falls linearly to 0 at the last step. Defaults below are the README’s NQ recipe: 8 GPUs × batch 16, 40 epochs, 1,237 warm-up steps, peak 2·10⁻⁵, on the 58,880 NQ training questions.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    let warm = 1237, ep = 40, peak = 2e-5;
    Book.slider(ctr, 'warm-up steps', 0, 5000, 1, warm, function (v) { warm = v; draw(); });
    Book.slider(ctr, 'epochs', 1, 100, 1, ep, function (v) { ep = v; draw(); });
    function draw() {
      const per = Math.floor(PD.t1[0][1][1] / 128), total = per * ep, pts = [];
      for (let s = 0; s <= total; s += Math.max(1, Math.floor(total / 200))) pts.push([s, 1e5 * DP.lr(s, peak, warm, total)]);
      U.lines(box, [{ name: 'learning rate × 10⁵', color: C.dpr, points: pts }], { xmin: 0, xmax: total, ymin: 0, ymax: 2.2, xlabel: 'update step', ylabel: 'lr × 10⁵' });
      out.innerHTML = '58,880 / 128 = <b>' + per + '</b> updates per epoch (the last partial batch is dropped), × ' + ep + ' epochs = <b>' + U.int(total) + '</b> updates. Warm-up is ' + U.pct(warm / total, 1) + ' of training. The paper’s text gives 10⁻⁵ ([[§5]]); the code README’s NQ command uses 2·10⁻⁵.'.replace('[[§5]]', 'Paper §5');
    }
    draw();
  };

  // ---------- flat index vs the HNSW transformation ----------
  W.hnswTrick = function (host) {
    Book.head(host, 'Turning inner product into distance', 'HNSW graphs in FAISS search by Euclidean distance, but DPR ranks by inner product. The code adds one coordinate to each passage, √(φ − ‖p‖²) with φ = the largest ‖p‖², and a 0 to the question (faiss_indexers.py L104–158). Then ‖q̃ − p̃‖² = ‖q‖² + φ − 2 q·p: the smallest distance is the largest dot product. Checked here on all toy passages.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const Qs = L.pickQs(L.W.test, 15); let qi = 0;
    Book.select(ctr, 'question', Qs.map(function (q, i) { return { value: i, label: q.q }; }), 0, function (v) { qi = +v; draw(); });
    function draw() {
      const V = L.index('dpr'), qv = L.dpr('dpr').embedQ(Qs[qi].q), nr = V.map(function (v) { return BT.dot(v, v); }), phi = Math.max.apply(null, nr);
      const aug = V.map(function (v, i) { return v.concat([Math.sqrt(phi - nr[i])]); }), qa = qv.concat([0]);
      const dot = V.map(function (v) { return BT.dot(qv, v); }), l2 = aug.map(function (v) { let s = 0; for (let i = 0; i < v.length; i++) s += (qa[i] - v[i]) * (qa[i] - v[i]); return s; });
      const ia = dot.map(function (_, i) { return i; }).sort(function (a, b) { return dot[b] - dot[a]; }), ib = l2.map(function (_, i) { return i; }).sort(function (a, b) { return l2[a] - l2[b]; });
      let agree = 0; for (let i = 0; i < ia.length; i++) if (ia[i] === ib[i]) agree++;
      const raw = V.map(function (v) { let s = 0; for (let i = 0; i < v.length; i++) s += (qv[i] - v[i]) * (qv[i] - v[i]); return s; }), ic = raw.map(function (_, i) { return i; }).sort(function (a, b) { return raw[a] - raw[b]; });
      box.innerHTML = ''; U.table(box, ['rank', 'by q·p', 'by ‖q̃ − p̃‖² (extra coordinate)', 'by ‖q − p‖² (no extra coordinate)'], [0, 1, 2, 3, 4].map(function (r) { return [r + 1, ia[r] + ' (' + U.f(dot[ia[r]], 2) + ')', ib[r] + ' (' + U.f(l2[ib[r]], 2) + ')', ic[r] + (ic[r] === ia[r] ? '' : ' <span class="bad">≠</span>')]; }));
      note.innerHTML = 'φ = ' + U.f(phi, 2) + '. With the extra coordinate the two rankings agree on <b>' + agree + ' of ' + V.length + '</b> positions (ties aside). Plain distance without it would favour short passage vectors and can differ. The paper’s HNSW settings: ' + PD.speed.hnswM + ' neighbours per node, construction depth ' + PD.speed.efC + ', search depth ' + PD.speed.efS + ' (footnote 10).';
    }
    draw();
  };

  // ---------- the hybrid ----------
  W.hybridDemo = function (host) {
    Book.head(host, 'BM25 + λ · sim', 'The hybrid of §5: take each retriever’s top list, pool them, and re-rank the pool by BM25(q, p) + λ · sim(q, p). λ = 0 is BM25 inside the pool; a large λ is DPR. The paper used top-2000 lists and λ = 1.1. Tiny Wiki uses top-20 lists; the chart is toy dev accuracy against λ.');
    if (!need(host)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host), note = U.note(host, '');
    let lam = 1.1; const Qs = L.pickQs(L.W.test, 15); let qi = 0, curve = null;
    Book.slider(ctr, 'λ', 0, 5, 0.1, lam, function (v) { lam = v; draw(); }, function (v) { return v.toFixed(1); });
    Book.select(ctr, 'question', Qs.map(function (q, i) { return { value: i, label: q.q }; }), 0, function (v) { qi = +v; draw(); });
    function draw() {
      if (!curve) { curve = []; for (let l = 0; l <= 5.001; l += 0.25) { const a = L.topk('hybrid:dpr', L.W.dev, [1, 3], { lambda: l }); curve.push([l, 100 * a[0], 100 * a[1]]); } }
      U.lines(box, [{ name: 'hybrid top-1', color: C.hy, points: curve.map(function (c) { return [c[0], c[1]]; }) }, { name: 'hybrid top-3', color: C.hy, dash: true, points: curve.map(function (c) { return [c[0], c[2]]; }) }], { xmin: 0, xmax: 5, ymin: 0, ymax: 100, xlabel: 'λ', ylabel: 'toy dev top-k (%)' });
      const q = Qs[qi], h = DP.hybrid(L.bm(), L.dpr('dpr'), L.index('dpr'), q.q, { lambda: lam }), d = L.search('dpr', q.q), bs = {}; L.bm().rank(q.q).forEach(function (x) { bs[x[1]] = x[0]; });
      tab.innerHTML = ''; U.table(tab, ['rank', 'passage', 'BM25', 'sim', 'BM25 + λ·sim'], h.ids.slice(0, 4).map(function (id, i) { const p = L.P[id], ok = WK.hasAnswer(p, q.answers); return [i + 1, pText(p, ok ? q.answers : null), U.f(bs[id], 2), U.f(d.scores[id], 2), '<b>' + U.f(h.scores[id], 2) + '</b>']; }));
      note.innerHTML = 'The two scores live on different scales (toy BM25 here is about 0–' + U.f(Math.max.apply(null, Object.keys(bs).map(function (k) { return bs[k]; })), 0) + '), so λ also converts units. The paper picked λ on the development set; so can you, from the curve.';
    }
    draw();
  };

  // ---------- the reader's span score (Eqs. 3–5) ----------
  W.readerEqs = function (host) {
    Book.head(host, 'The reader’s three softmaxes', 'Equations (3)–(5): for passage i, P_start,i(s) = softmax(P_i w_start)_s and P_end,i(t) = softmax(P_i w_end)_t over its tokens; P_selected(i) = softmax over the k passages of their [CLS] scores. Span score = P_start(s) × P_end(t). Move the raw scores of a 6-token passage.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    const toks = ['tom', 'lives', 'in', 'port', '##ham', '.'], st = [0, -1, 0, 3, 0.5, -2], en = [0, -1, -1, 1, 3, -2];
    toks.forEach(function (t, i) { Book.slider(ctr, 'start “' + t + '”', -4, 5, 0.1, st[i], function (v) { st[i] = v; draw(); }, function (v) { return v.toFixed(1); }); });
    Book.slider(ctr, 'end “##ham”', -4, 5, 0.1, en[4], function (v) { en[4] = v; draw(); }, function (v) { return v.toFixed(1); });
    function draw() {
      const ps = BT.softmax(st), pe = BT.softmax(en), spans = [];
      for (let s = 0; s < 6; s++) for (let t = s; t < Math.min(6, s + 3); t++) spans.push({ s: s, t: t, v: ps[s] * pe[t] });
      spans.sort(function (a, b) { return b.v - a.v; });
      box.innerHTML = ''; U.table(box, ['token'].concat(toks), [['P_start'].concat(ps.map(function (x) { return U.f(x, 3); })), ['P_end'].concat(pe.map(function (x) { return U.f(x, 3); }))]);
      out.innerHTML = 'Best spans (end ≥ start, at most 3 tokens): ' + spans.slice(0, 3).map(function (x) { return '<b>' + U.esc(WK.detok(toks.slice(x.s, x.t + 1))) + '</b> ' + U.f(x.v, 3); }).join(' · ') + '. The reader first picks the passage with the highest P_selected, then the best span inside it ([[§6.1]]).'.replace('[[§6.1]]', 'Paper §6.1');
    }
    draw();
  };
})();

/* Part II widgets, continued: Eq. (2) for one question, where a batch's loss comes from, and the code map. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, WK = window.WK, PD = window.PD, BT = window.BT, DP = window.DP;
  const C = W.C, pText = W.pText;

  W.eq2One = function (host) {
    Book.head(host, 'Equation (2) for one question', 'One training question, its positive and n negatives of the chosen kind, scored by the trained toy DPR. The bars are the softmax probabilities; the loss is −log of the positive’s. Compare random and BM25 negatives.');
    if (!L.has('dpr')) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const Qs = L.pickQs(L.W.train, 15), pools = DP.pools(Qs, L.P, L.bm()); let qi = 0, n = 7, kind = 'bm25', seed = 1;
    Book.select(ctr, 'question', Qs.map(function (q, i) { return { value: i, label: q.q }; }), 0, function (v) { qi = +v; draw(); });
    Book.select(ctr, 'negatives', [{ value: 'bm25', label: 'BM25' }, { value: 'random', label: 'random' }], kind, function (v) { kind = v; draw(); });
    Book.slider(ctr, 'n', 1, 10, 1, n, function (v) { n = v; draw(); });
    Book.button(ctr, 'Draw again', function () { seed++; draw(); });
    function draw() {
      const q = Qs[qi], pl = pools[qi], r = BT.rng(seed), net = L.dpr('dpr'), qv = net.embedQ(q.q), V = L.index('dpr');
      const negs = kind === 'bm25' ? pl.hard.slice(0, n) : r.shuffle(pl.other.slice()).slice(0, n), ids = [q.gold].concat(negs);
      const s = ids.map(function (id) { return BT.dot(qv, V[id]); }), p = BT.softmax(s);
      box.innerHTML = '';
      U.hbars(box, ids.map(function (id, i) { const P = L.P[id]; return { label: (i ? 'neg ' + i : 'positive') + ': ' + (P.title + ' · ' + P.text).slice(0, 34) + '…', value: p[i], text: U.f(p[i], 3) + '  (s = ' + U.f(s[i], 1) + ')', color: i ? C.bad : C.ok }; }), { min: 0, max: 1, lw: 280, ticks: [0, 0.5, 1] });
      note.innerHTML = 'Loss = −log ' + U.f(p[0], 4) + ' = <b>' + U.f(-Math.log(p[0]), 3) + '</b>; chance level with ' + (n + 1) + ' candidates is ln ' + (n + 1) + ' = ' + U.f(Math.log(n + 1), 3) + '. The ' + n + ' negatives take ' + U.pct(1 - p[0], 1) + ' of the probability; ' + negs.filter(function (id) { return L.P[id].title === L.P[q.gold].title; }).length + ' of them come from the same article as the positive. Switch between BM25 and random negatives and compare how much probability they take (toy).';
    }
    draw();
  };

  W.hardShare = function (host) {
    Book.head(host, 'Where does the loss come from?', 'A batch of B toy training questions, each with its positive and one BM25 negative, scored by a toy model. For each question, the softmax probability not given to its positive is split into: its own BM25 negative, and all other passages of the batch. Switch between the pre-trained toy BERT before DPR training and the trained toy DPR.');
    if (!L.has('dpr')) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let B = 16, which = 'dpr', seed = 2; const pools = DP.pools(L.W.train, L.P, L.bm());
    Book.select(ctr, 'model', [{ value: 'dpr', label: 'trained toy DPR' }, { value: 'base', label: 'toy BERT before training' }], which, function (v) { which = v; draw(); });
    Book.slider(ctr, 'B', 4, 32, 4, B, function (v) { B = v; draw(); });
    Book.button(ctr, 'New batch', function () { seed++; draw(); });
    function draw() {
      const r = BT.rng(seed), idx = r.shuffle(L.W.train.map(function (_, i) { return i; })).slice(0, B), b = DP.batch(L.W.train, pools, L.P, idx, { hard: 1 }, r);
      let net; if (which === 'dpr') net = L.dpr('dpr'); else { const m = L.base(); net = new DP.BiEncoder(m, m); }
      const Q = b.qs.map(function (q) { return net.embedQ(q); }), P = b.ps.map(function (p) { return which === 'dpr' ? L.index('dpr')[p.id] : net.embedP(p); });
      let pos = 0, own = 0, rest = 0;
      Q.forEach(function (q, i) { const pr = BT.softmax(P.map(function (p) { return BT.dot(q, p); })); pos += pr[b.pos[i]] / B; own += pr[b.pos[i] + 1] / B; rest += (1 - pr[b.pos[i]] - pr[b.pos[i] + 1]) / B; });
      box.innerHTML = '';
      U.hbars(box, [{ label: 'own positive', value: pos, text: U.pct(pos, 1), color: C.ok }, { label: 'own BM25 negative', value: own, text: U.pct(own, 1), color: C.bm }, { label: 'the other ' + (2 * B - 2) + ' passages', value: rest, text: U.pct(rest, 1), color: C.gray }], { min: 0, max: 1, lw: 170, ticks: [0, 0.5, 1] });
      const per = rest / (2 * B - 2), k = per > 0 ? own / per : Infinity;
      note.innerHTML = 'Average over the ' + B + ' questions (toy). The positive gets ' + U.pct(pos, 1) + ' (chance would be ' + U.pct(1 / (2 * B), 1) + '). Per passage, the question’s own BM25 negative takes ' + (isFinite(k) ? U.f(k, 1) + ' times' : 'far more than') + ' the probability of an average other passage in the batch' + (k > 1 ? ': it is usually another passage about the same person or town, the hardest kind of candidate.' : '.') + ' Try new batches and both models.';
    }
    draw();
  };

  W.codeMap = function (host) {
    Book.head(host, 'From question to answer, file by file', 'Pick a stage to see which file of facebookresearch/DPR (commit 3d99998) does it, its key function, and the function in this book’s dpr.js or wiki.js that re-implements it for the toy.');
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host);
    const G = 'https://github.com/facebookresearch/DPR/blob/3d99998ac80862e5d0dd1fbab90744fd310ffd27/';
    const S = [
      ['Encode question / passage', 'dpr/models/hf_models.py', 'L117-L130', 'HFBertEncoder.forward: [CLS] row of the last layer', 'BiEncoder.enc'],
      ['Build a training batch', 'dpr/models/biencoder.py', 'L92-L162', 'BiEncoder.create_biencoder_input', 'DP.batch'],
      ['Score matrix and loss', 'dpr/models/biencoder.py', 'L165-L197', 'BiEncoderNllLoss.calc: log_softmax + nll_loss', 'BiEncoder.loss'],
      ['Share negatives across GPUs', 'train_dense_encoder.py', 'L408-L460', '_calc_loss: all_gather_list', '— (one process)'],
      ['Optimiser and schedule', 'dpr/utils/model_utils.py', 'L95-L107', 'get_schedule_linear (+ AdamW in hf_models.py L79–89)', 'DP.Adam, DP.lr'],
      ['Training loop', 'train_dense_encoder.py', 'L297-L366', 'BiEncoderTrainer._train_epoch', 'DP.trainer'],
      ['Validation by average rank', 'train_dense_encoder.py', 'L191-L295', 'validate_average_rank', '—'],
      ['Embed all passages', 'generate_dense_embeddings.py', 'L38-L70', 'gen_ctx_vectors', 'DP.index'],
      ['Index and search', 'dpr/indexer/faiss_indexers.py', 'L72-L158', 'DenseFlatIndexer, DenseHNSWFlatIndexer', 'DP.search'],
      ['Top-k accuracy', 'dpr/data/qa_validation.py', 'L29-L125', 'calculate_matches, has_answer', 'WK.topk, WK.hasAnswer'],
      ['Reader', 'dpr/models/reader.py', 'L30-L95', 'Reader, compute_loss', '— (widget only)']];
    let si = 0;
    Book.select(ctr, 'stage', S.map(function (s, i) { return { value: i, label: s[0] }; }), 0, function (v) { si = +v; draw(); });
    function draw() {
      const s = S[si], href = G + s[1] + (s[2] ? '#' + s[2] : '');
      out.innerHTML = '<b>' + U.esc(s[0]) + '</b><br>File: <a class="cite" href="' + href + '">' + U.esc(s[1]) + (s[2] ? ' ' + s[2].replace('-', '–').replace(/L/g, 'L') : '') + '</a><br>Key code: <code>' + U.esc(s[3]) + '</code><br>In this book: <code>' + U.esc(s[4]) + '</code>';
    }
    draw();
  };
})();
