/* Part I widgets (and the cover demo). Toy models come from toy-weights.js through lab.js; paper numbers from paper-data.js. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, SB = window.SB, NW = window.NW, TW = window.TW, PD = window.PD, BT = window.BT;
  const GC = { dog: '#2b6cb0', cat: '#c0392b', bird: '#2f855a', cow: '#b7791f', duck: '#6b46c1', food: '#1f7a7a', film: '#d53f8c', park: '#718096', game: '#dd7a1f', book: '#4a5568' };
  const textInput = function (parent, value, onchange, w) {
    const i = el('input', { type: 'text', value: value, style: 'width:' + (w || 300) + 'px;max-width:100%;font:13px var(--font-mono)' }, parent);
    i.addEventListener('change', function () { onchange(i.value.trim().toLowerCase()); }); return i;
  };
  const unknown = function (text) { return TW.tokenize(text).filter(function (t) { return TW.idx[t] == null; }); };
  W.unknownNote = unknown;
  const topk = function (key, q, k) {
    const E = L.embedFn(key), qv = E(q);
    return L.sentences.filter(function (s) { return s.text !== q; }).map(function (s) { return { s: s, c: SB.cos(qv, E(s.text)) }; }).sort(function (a, b) { return b.c - a.c; }).slice(0, k);
  };
  const QUERIES = ['the dog barks .', 'tom does not like the cat .', 'ann was upset because the film was awful .', 'the duck can not swim .', 'the game was very fun .', 'the cow eats the grass .'];

  W.heroDemo = function (host) {
    Book.head(host, 'Ask the toy SBERT', 'Every sentence of a small toy collection was embedded once. Pick or type a query (Tiny World words only): it is embedded once and compared with every stored sentence by cosine. Left: the toy SBERT (trained on toy NLI, then toy STS); right: plain averaged toy BERT, before fine-tuning.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'cols2' }, host), note = U.note(host, '');
    let q = QUERIES[2];
    const inp = textInput(ctr, q, function (v) { q = v; draw(); }, 330);
    Book.select(ctr, '', QUERIES, q, function (v) { q = v; inp.value = v; draw(); });
    function col(parent, key, title) {
      const d = el('div', null, parent); el('div', { html: '<b>' + title + '</b>', style: 'font:12.5px var(--font-ui);margin-bottom:3px' }, d);
      U.hbars(d, topk(key, q, 5).map(function (x) { return { label: x.s.text, value: x.c, text: U.f(x.c, 3), color: GC[x.s.group] }; }), { min: Math.min(0, Math.min.apply(null, topk(key, q, 5).map(function (x) { return x.c; }))), max: 1, lw: 300, width: 520, rowH: 22 });
    }
    function draw() {
      out.innerHTML = ''; const bad = unknown(q);
      if (bad.length) { note.innerHTML = '<span class="bad">Not in the toy vocabulary: ' + U.esc(bad.join(', ')) + '</span>. Try one of the listed sentences.'; return; }
      col(out, 'nlists', 'toy SBERT-NLI-STS'); col(out, 'base', 'avg. toy BERT (no fine-tuning)');
      note.innerHTML = 'One embedding for the query, then ' + L.sentences.length + ' cosines. Colours mark the animal or thing a sentence is about. Plain BERT gives 1.00 to every sentence built the same way, whatever it is about: it ranks by shared words. The toy SBERT ranks by meaning and pushes unrelated sentences far down.';
    }
    draw();
  };

  W.ideaSearch = function (host) {
    Book.head(host, 'Two ways to search', 'Find the stored sentences most similar to a query. The cross-encoder (toy BERT fine-tuned on toy similarity scores) reads the query with each stored sentence: one pass per pair. The toy SBERT embeds each sentence once. Both are timed in your browser.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'cols2' }, host), note = U.note(host, '');
    let q = QUERIES[0];
    Book.select(ctr, 'query', QUERIES, q, function (v) { q = v; note.innerHTML = ''; out.innerHTML = ''; });
    Book.button(ctr, 'Search', function () { note.innerHTML = 'Searching…'; U.later(draw); }, 'primary');
    function draw() {
      const C = L.model('cross').cross, N = L.sentences.length, M = L.model('nlists');
      const tc = L.timeit(function () { return L.sentences.map(function (s) { return { s: s, c: C.score(q, s.text) }; }).sort(function (a, b) { return b.c - a.c; }).slice(0, 5); });
      const te = L.timeit(function () { return L.sentences.map(function (s) { return SB.embedder(M.m, 'mean')(s.text); }); });
      const tq = L.timeit(function () { const qv = SB.embedder(M.m, 'mean')(q); return te.r.map(function (v, i) { return { s: L.sentences[i], c: SB.cos(qv, v) }; }).sort(function (a, b) { return b.c - a.c; }).slice(0, 5); });
      out.innerHTML = '';
      const a = el('div', null, out), b = el('div', null, out);
      el('div', { html: '<b>cross-encoder</b>: ' + N + ' pair passes, ' + U.f(tc.ms, 0) + ' ms', style: 'font:12.5px var(--font-ui)' }, a);
      U.table(a, ['sentence', 'score 0–5'], tc.r.map(function (x) { return [U.esc(x.s.text), U.f(x.c, 2)]; }));
      el('div', { html: '<b>toy SBERT</b>: ' + N + ' sentence passes once (' + U.f(te.ms, 0) + ' ms), then 1 + ' + N + ' cosines (' + U.f(tq.ms, 1) + ' ms)', style: 'font:12.5px var(--font-ui)' }, b);
      U.table(b, ['sentence', 'cosine'], tq.r.map(function (x) { return [U.esc(x.s.text), U.f(x.c, 3)]; }));
      note.innerHTML = 'For one query the two cost about the same, because both need about ' + N + ' passes. For the next query SBERT reuses its stored embeddings and needs one pass; the cross-encoder needs ' + N + ' again. To compare all ' + N + ' sentences with each other the cross-encoder needs ' + U.int(N * (N - 1) / 2) + ' passes.';
    }
  };

  W.pointsPlot = function (host) {
    Book.head(host, 'Toy sentences as points', 'Each dot is one sentence embedding (32 numbers) flattened to two numbers by principal component analysis. Colour = what the sentence is about. Hover a dot to read it. Switch the model to see what fine-tuning changed.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let key = 'nlists';
    Book.select(ctr, 'model', [{ value: 'nlists', label: 'toy SBERT-NLI-STS' }, { value: 'nli', label: 'toy SBERT-NLI' }, { value: 'base', label: 'avg. toy BERT' }, { value: 'glove', label: 'avg. toy GloVe' }], key, function (v) { key = v; draw(); });
    function draw() {
      const S = L.sentences, V = S.map(function (s) { return L.embedFn(key)(s.text); }), pc = L.pca2(V), P = pc.P;
      const xs = P.map(function (p) { return p[0]; }), ys = P.map(function (p) { return p[1]; });
      const x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      box.innerHTML = ''; const svg = U.svg(box, 640, 380, 320);
      P.forEach(function (p, i) {
        const c = Book.el.call(null, 'span'); void c;
        const x = 30 + 580 * (p[0] - x0) / (x1 - x0 || 1), y = 350 - 320 * (p[1] - y0) / (y1 - y0 || 1);
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('cx', x); dot.setAttribute('cy', y); dot.setAttribute('r', 5); dot.setAttribute('fill', GC[S[i].group]); dot.setAttribute('fill-opacity', 0.85);
        const t = document.createElementNS('http://www.w3.org/2000/svg', 'title'); t.textContent = S[i].text; dot.appendChild(t); svg.appendChild(dot);
      });
      const leg = el('div', null, box); U.legend(leg, Object.keys(GC).map(function (g) { return { name: g, color: GC[g] }; }));
      note.innerHTML = 'The two directions shown hold ' + U.pct(pc.share[0] + pc.share[1]) + ' of the spread of these ' + S.length + ' embeddings (' + U.pct(pc.share[0]) + ' + ' + U.pct(pc.share[1]) + ').';
    }
    draw();
  };

  W.cosineToy = function (host) {
    Book.head(host, 'Cosine similarity of two arrows', 'Set the angle and length of two arrows in the plane. The dot product changes with length; the cosine does not.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    let a1 = 20, r1 = 1.5, a2 = 70, r2 = 1;
    Book.slider(ctr, 'angle u', 0, 360, 1, a1, function (v) { a1 = v; draw(); }, function (v) { return v + '°'; });
    Book.slider(ctr, 'length u', 0.2, 2, 0.05, r1, function (v) { r1 = v; draw(); }, function (v) { return U.f(v, 2); });
    Book.slider(ctr, 'angle v', 0, 360, 1, a2, function (v) { a2 = v; draw(); }, function (v) { return v + '°'; });
    Book.slider(ctr, 'length v', 0.2, 2, 0.05, r2, function (v) { r2 = v; draw(); }, function (v) { return U.f(v, 2); });
    function draw() {
      const u = [r1 * Math.cos(a1 * Math.PI / 180), r1 * Math.sin(a1 * Math.PI / 180)], v = [r2 * Math.cos(a2 * Math.PI / 180), r2 * Math.sin(a2 * Math.PI / 180)];
      box.innerHTML = ''; const svg = U.svg(box, 300, 300, 220), c = 150, k = 65;
      U.arrow(svg, 10, c, 290, c, { color: 'var(--line)', w: 1 }); U.arrow(svg, c, 290, c, 10, { color: 'var(--line)', w: 1 });
      U.arrow(svg, c, c, c + k * u[0], c - k * u[1], { color: U.C.blue, w: 2.5 }); U.text(svg, c + k * u[0] * 1.12, c - k * u[1] * 1.12, 'u', { b: 1, c: U.C.blue });
      U.arrow(svg, c, c, c + k * v[0], c - k * v[1], { color: U.C.orange, w: 2.5 }); U.text(svg, c + k * v[0] * 1.12, c - k * v[1] * 1.12, 'v', { b: 1, c: U.C.orange });
      const dot = u[0] * v[0] + u[1] * v[1], cos = SB.cos(u, v);
      out.innerHTML = 'u = (' + U.f(u[0]) + ', ' + U.f(u[1]) + '), v = (' + U.f(v[0]) + ', ' + U.f(v[1]) + ')<br>u·v = ' + U.f(u[0]) + '·' + U.f(v[0]) + ' + ' + U.f(u[1]) + '·' + U.f(v[1]) + ' = <b>' + U.f(dot, 3) + '</b>; ‖u‖ = ' + U.f(r1) + ', ‖v‖ = ' + U.f(r2) + '<br>cos(u, v) = ' + U.f(dot, 3) + ' / (' + U.f(r1) + ' · ' + U.f(r2) + ') = <b>' + U.f(cos, 3) + '</b> (angle ' + U.f(Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI, 0) + '°)';
    }
    draw();
  };

  W.stsScale = function (host) {
    Book.head(host, 'The similarity scale, on toy pairs', 'Toy sentence pairs drawn at random and sorted by their toy gold score (0–5), computed from the meanings the sentences were written from. Draw again for new pairs.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let seed = 5;
    Book.button(ctr, 'Draw new pairs', function () { seed++; draw(); });
    function draw() {
      const r = BT.rng(seed), by = {};
      for (let i = 0; i < 400; i++) { const p = NW.stsPair(r); (by[p.y] = by[p.y] || []).push(p); }
      const lv = Object.keys(by).map(Number).sort(function (a, b) { return b - a; });
      out.innerHTML = ''; U.table(out, ['gold', 'sentence A', 'sentence B'], lv.map(function (y) { const p = by[y][0]; return [U.f(y, 1), U.esc(p.a), U.esc(p.b)]; }));
      note.innerHTML = 'Levels that occurred in 400 draws: ' + lv.map(function (y) { return U.f(y, 1) + ' (' + by[y].length + ')'; }).join(', ') + '. The real STS scores are averages of several people’s judgements.';
    }
    draw();
  };

  W.spearmanToy = function (host) {
    Book.head(host, 'Pearson against Spearman', 'Twelve pairs with gold scores. The “model” score is the gold score plus noise, then optionally squeezed into 0.90–1.00 by a curve that keeps the order. Spearman uses ranks only, so the squeeze does not change it; Pearson does change.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    let noise = 0.8, squeeze = true, seed = 3;
    Book.slider(ctr, 'noise', 0, 3, 0.1, noise, function (v) { noise = v; draw(); }, function (v) { return U.f(v, 1); });
    const cb = el('label', null, ctr), chk = el('input', { type: 'checkbox' }, cb); chk.checked = squeeze; cb.appendChild(document.createTextNode(' squeeze into 0.90–1.00'));
    chk.addEventListener('change', function () { squeeze = chk.checked; draw(); });
    Book.button(ctr, 'New noise', function () { seed++; draw(); });
    function draw() {
      const r = BT.rng(seed), gold = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.4, 4.8, 5];
      const raw = gold.map(function (g) { return g + noise * r.normal(); }), score = raw.map(function (x) { return squeeze ? 0.9 + 0.1 / (1 + Math.exp(-(x - 2.5) * 3)) : x; });
      const rg = SB.ranks(gold), rs = SB.ranks(score);
      box.innerHTML = ''; U.table(box, ['pair', 'gold', 'model score', 'rank (gold)', 'rank (model)'], gold.map(function (g, i) { return [i + 1, U.f(g, 1), U.f(score[i], 3), U.f(rg[i], 1), U.f(rs[i], 1)]; }));
      out.innerHTML = 'Pearson r = <b>' + U.f(SB.pearson(score, gold), 3) + '</b> · Spearman ρ = Pearson of the ranks = <b>' + U.f(SB.spearman(score, gold), 3) + '</b>';
    }
    draw();
  };

  W.pairGrid = function (host) {
    Book.head(host, 'Counting pairs on a grid', 'Rows and columns are the n sentences; each cell is an ordered pair. Grey: a sentence with itself. Light: the mirror image of a pair already counted. Dark: the pairs a cross-encoder must actually score.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    let n = 8;
    Book.slider(ctr, 'n', 2, 24, 1, n, function (v) { n = v; draw(); });
    function draw() {
      box.innerHTML = ''; const c = Math.min(22, Math.floor(400 / n)), svg = U.svg(box, n * c + 4, n * c + 4, 160); let k = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('x', 2 + j * c); r.setAttribute('y', 2 + i * c); r.setAttribute('width', c - 1); r.setAttribute('height', c - 1); r.setAttribute('fill', i === j ? '#a0aec0' : j > i ? 'var(--accent)' : 'var(--accent-soft)'); svg.appendChild(r); if (j > i) k++; }
      out.innerHTML = n + ' × ' + n + ' = ' + n * n + ' cells − ' + n + ' diagonal = ' + (n * n - n) + ', halved = <b>' + k + '</b> = n(n−1)/2 = ' + n + '·' + (n - 1) + '/2.';
    }
    draw();
  };

  W.tiesRank = function (host) {
    Book.head(host, 'Ranks with ties', 'Type numbers separated by spaces. Each gets its rank (smallest = 1); equal values share the average of the ranks they occupy, as SciPy’s spearmanr does.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host);
    let txt = '0.91 0.95 0.95 0.80 0.99 0.95';
    textInput(ctr, txt, function (v) { txt = v; draw(); }, 320);
    function draw() {
      const x = txt.split(/[\s,]+/).filter(Boolean).map(Number).filter(function (v) { return isFinite(v); });
      out.innerHTML = ''; if (!x.length) return;
      const r = SB.ranks(x); U.table(out, ['value'].concat(x.map(function (v) { return U.f(v, 3); })), [['rank'].concat(r.map(function (v) { return U.f(v, 1); }))]);
    }
    draw();
  };

  W.bertTokens = function (host) {
    Book.head(host, 'What the toy BERT outputs', 'One row per token, the first 16 of its 32 output numbers (orange positive, blue negative). Change one word and watch rows far away from it change too: attention mixes the whole sentence into every row.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let s = 'the dog barks .';
    Book.select(ctr, 'sentence', ['the dog barks .', 'the cat barks .', 'the dog can run .', 'tom likes the dog .', 'the film was great .', 'the film was awful .'], s, function (v) { s = v; draw(); });
    function draw() {
      const x = NW.sent(s), X = L.model('base').m.run(x.ids, x.segs).X, rows = L.rows(X), mx = Math.max.apply(null, rows.map(function (r) { return Math.max.apply(null, r.slice(0, 16).map(Math.abs)); }));
      box.innerHTML = ''; const svg = U.svg(box, 120 + 16 * 26, 20 + rows.length * 24, 300);
      rows.forEach(function (r, i) {
        U.text(svg, 110, 20 + i * 24 + 16, x.toks[i], { a: 'end', m: 1 });
        r.slice(0, 16).forEach(function (v, j) { const R = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); R.setAttribute('x', 118 + j * 26); R.setAttribute('y', 20 + i * 24); R.setAttribute('width', 24); R.setAttribute('height', 22); R.setAttribute('fill', U.heat(v / mx)); svg.appendChild(R); });
      });
      note.innerHTML = rows.length + ' tokens in, ' + rows.length + ' vectors of 32 numbers out. To get one vector for the sentence, they must be pooled (Chapter on pooling).';
    }
    draw();
  };

  W.crossDemo = function (host) {
    Book.head(host, 'The toy cross-encoder', 'The pair goes in as one input, “[CLS] A [SEP] B [SEP]”, with segment 0 for A and 1 for B. A linear layer on the pooled [CLS] output predicts the toy similarity score. Draw pairs and compare with the toy gold score.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let seed = 11;
    Book.button(ctr, 'New pairs', function () { seed++; draw(); });
    function draw() {
      const C = L.model('cross').cross, r = BT.rng(seed), P = []; for (let i = 0; i < 6; i++) P.push(NW.stsPair(r));
      box.innerHTML = ''; const x = C.input(P[0]);
      el('div', { html: 'Input of the first pair: <code>' + U.esc(TW.tokenize(P[0].a).length ? ['[CLS]'].concat(TW.tokenize(P[0].a), ['[SEP]'], TW.tokenize(P[0].b), ['[SEP]']).join(' ') : '') + '</code><br>segments: <code>' + x.segs.join(' ') + '</code>', style: 'font:12.5px var(--font-ui);margin:4px 0' }, box);
      U.table(box, ['sentence A', 'sentence B', 'gold', 'cross-encoder'], P.map(function (p) { return [U.esc(p.a), U.esc(p.b), U.f(p.y, 1), U.f(C.score(p.a, p.b), 2)]; }));
      note.innerHTML = 'Each row is one full pass of the toy BERT over both sentences. Toy numbers.';
    }
    draw();
  };

  W.costCalc = function (host) {
    Book.head(host, 'How the cost grows', 'Pick the number of sentences. Paper rates: about 65 hours for the 49,995,000 BERT pair passes of 10,000 sentences (a V100), about 5 s to embed 10,000 sentences with SBERT and about 0.01 s for all their cosines. The button also times the toy models in your browser.');
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host), chart = el('div', null, host), meas = U.note(host, '');
    let e = 4;
    Book.slider(ctr, 'sentences n = 10^', 1, 7, 0.1, e, function (v) { e = v; draw(); }, function (v) { return U.int(Math.pow(10, v)); });
    Book.button(ctr, 'Time the toy models (n = 40)', function () { meas.innerHTML = 'Timing…'; U.later(measure); });
    const perPair = PD.cost.bertHours * 3600 / PD.cost.pairs, perSent = PD.cost.sbertSec / PD.cost.n, perCos = PD.cost.cosSec / PD.cost.pairs;
    const fmtT = function (s) { return s < 1 ? U.f(s * 1000, 1) + ' ms' : s < 120 ? U.f(s, 1) + ' s' : s < 7200 ? U.f(s / 60, 1) + ' min' : s < 172800 ? U.f(s / 3600, 1) + ' h' : s < 3.2e7 ? U.f(s / 86400, 1) + ' days' : U.f(s / 3.15e7, 1) + ' years'; };
    function draw() {
      const n = Math.round(Math.pow(10, e)), pairs = n * (n - 1) / 2;
      out.innerHTML = 'n = ' + U.int(n) + ' sentences → n(n−1)/2 = <b>' + U.int(pairs) + '</b> pairs.<br>Cross-encoder: ' + U.int(pairs) + ' passes ≈ <b>' + fmtT(pairs * perPair) + '</b>.<br>SBERT: ' + U.int(n) + ' passes ≈ ' + fmtT(n * perSent) + ', plus ' + U.int(pairs) + ' cosines ≈ ' + fmtT(pairs * perCos) + ' → <b>' + fmtT(n * perSent + pairs * perCos) + '</b>.';
      const pts = []; for (let x = 1; x <= 7.001; x += 0.25) { const m = Math.pow(10, x); pts.push(x); }
      U.lines(chart, [
        { name: 'cross-encoder (paper rate)', color: U.C.red, points: pts.map(function (x) { const m = Math.pow(10, x); return [x, Math.log10(m * (m - 1) / 2 * perPair + 1e-9)]; }) },
        { name: 'SBERT: embed + cosines (paper rate)', color: U.C.blue, points: pts.map(function (x) { const m = Math.pow(10, x); return [x, Math.log10(m * perSent + m * (m - 1) / 2 * perCos)]; }) }
      ], { xmin: 1, xmax: 7, ymin: -5, ymax: 11, xlabel: 'log₁₀ sentences', ylabel: 'log₁₀ seconds' });
    }
    function measure() {
      const S = L.sentences.slice(0, 40).map(function (s) { return s.text; }), C = L.model('cross').cross, M = L.model('nli').m, n = S.length;
      const tc = L.timeit(function () { for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) C.score(S[i], S[j]); });
      const te = L.timeit(function () { const V = S.map(SB.embedder(M, 'mean')); for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) SB.cos(V[i], V[j]); });
      meas.innerHTML = 'Toy, in this browser, n = ' + n + ': cross-encoder ' + U.int(n * (n - 1) / 2) + ' pair passes in ' + U.f(tc.ms, 0) + ' ms; toy SBERT ' + n + ' passes + ' + U.int(n * (n - 1) / 2) + ' cosines in ' + U.f(te.ms, 0) + ' ms (' + U.f(tc.ms / te.ms, 1) + '× faster). The gap grows with n.';
    }
    draw();
  };

  W.naiveFail = function (host) {
    Book.head(host, 'Averaged BERT under cosine (toy)', 'Toy test pairs grouped by their gold score. Bars: the average cosine each embedding gives the pairs of that score level. A useful embedding gives clearly higher cosines to higher levels.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.note(host, '');
    let key = 'base', same = true;
    Book.select(ctr, 'embedding', [{ value: 'base', label: 'avg. toy BERT' }, { value: 'cls', label: 'toy BERT [CLS]' }, { value: 'glove', label: 'avg. toy GloVe' }, { value: 'nli', label: 'toy SBERT-NLI' }], key, function (v) { key = v; draw(); });
    const cb = el('label', null, ctr), chk = el('input', { type: 'checkbox' }, cb); chk.checked = same; cb.appendChild(document.createTextNode(' only pairs of the same kind'));
    chk.addEventListener('change', function () { same = chk.checked; draw(); });
    const pairs = NW.stsSet(600, 101);
    function draw() {
      const P = pairs.filter(function (p) { return !same || p.fa.kind === p.fb.kind; }), E = L.embedFn(key), s = P.map(function (p) { return SB.cos(E(p.a), E(p.b)); }), by = {};
      P.forEach(function (p, i) { (by[p.y] = by[p.y] || []).push(s[i]); });
      const lv = Object.keys(by).map(Number).sort(function (a, b) { return a - b; });
      U.hbars(chart, lv.map(function (y) { const m = by[y].reduce(function (a, b) { return a + b; }) / by[y].length; return { label: 'gold ' + U.f(y, 1) + ' (' + by[y].length + ' pairs)', value: m, text: U.f(m, 3) }; }), { min: Math.min(0, Math.min.apply(null, s)), max: 1, lw: 150, ticks: [0, 0.5, 1] });
      note.innerHTML = 'Spearman ρ × 100 over these ' + P.length + ' pairs: <b>' + U.f(100 * SB.spearman(s, P.map(function (p) { return p.y; })), 1) + '</b>. Cosine range: ' + U.f(Math.min.apply(null, s), 2) + ' to ' + U.f(Math.max.apply(null, s), 2) + '. “Same kind” keeps pairs that are both animal facts, both person–animal or both about a day, where shared words mislead most.';
    }
    draw();
  };

  W.gloveAvg = function (host) {
    Book.head(host, 'Averaged toy GloVe vectors', 'Toy GloVe word vectors (32 numbers, trained in this book on the lesson 9 corpus with the GloVe objective) averaged over a sentence. Word order does not matter to an average.');
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host);
    let a = 'tom fed the dog .', b = 'the dog fed tom .';
    textInput(ctr, a, function (v) { a = v; draw(); }, 220); textInput(ctr, b, function (v) { b = v; draw(); }, 220);
    function draw() {
      const bad = unknown(a).concat(unknown(b)); if (bad.length) { out.innerHTML = '<span class="bad">Not in the toy vocabulary: ' + U.esc(bad.join(', ')) + '</span>'; return; }
      const g = SB.cos(L.glove(a), L.glove(b)), s = SB.cos(L.embed('nlists', a), L.embed('nlists', b)), m = SB.cos(L.embed('base', a), L.embed('base', b));
      out.innerHTML = 'cosine with averaged toy GloVe: <b>' + U.f(g, 4) + '</b><br>cosine with averaged toy BERT: ' + U.f(m, 4) + '<br>cosine with toy SBERT-NLI-STS: ' + U.f(s, 4) + (Math.abs(g - 1) < 1e-9 ? '<br>Same words, same average: GloVe cannot tell these apart.' : '');
    }
    draw();
  };

  W.nliExamples = function (host) {
    Book.head(host, 'Toy NLI pairs', 'Each toy NLI pair starts from a meaning (the premise) and changes it in a controlled way. Draw a few.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let seed = 2;
    Book.button(ctr, 'Draw 8 pairs', function () { seed++; draw(); });
    function draw() {
      const r = BT.rng(seed), P = []; for (let i = 0; i < 8; i++) P.push(NW.nli(r));
      out.innerHTML = ''; U.table(out, ['premise', 'hypothesis', 'label'], P.map(function (p) { return [U.esc(p.a), U.esc(p.b), '<b>' + NW.LABELS[p.y] + '</b>']; }));
      note.innerHTML = 'Entailment: the same meaning restated (another adjective of the same mood, “fed” for “feeds”, or less said). Contradiction: a negation, a flipped mood, or another animal’s attribute. Neutral: another relation, thing, person or animal.';
    }
    draw();
  };
})();
