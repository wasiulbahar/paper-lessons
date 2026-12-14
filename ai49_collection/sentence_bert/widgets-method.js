/* Part II widgets: the method. Live computations on the stored toy models (lab.js) and the book's SBERT code (sbert.js). */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, SB = window.SB, NW = window.NW, TW = window.TW, PD = window.PD, BT = window.BT;
  const S = function (tag, attrs, parent) { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); } if (parent) parent.appendChild(e); return e; };
  const PAIRS = [['tom was happy because the film was great .', 'the film was good .'], ['the cat can not jump .', 'the cat can jump .'], ['the dog barks .', 'the dog can run .'], ['ann likes the cow .', 'ben likes the cow .'], ['the bird eats the seed .', 'the bird eats the bone .']];
  const pairOpts = PAIRS.map(function (p, i) { return { value: i, label: p[0] + ' | ' + p[1] }; });
  const vecStrip = function (svg, x, y, v, mx, cw) { v.forEach(function (a, j) { S('rect', { x: x + j * cw, y: y, width: cw - 1, height: 16, fill: U.heat(a / mx) }, svg); }); };
  const maxAbs = function (vs) { let m = 1e-9; vs.forEach(function (v) { v.forEach(function (a) { m = Math.max(m, Math.abs(a)); }); }); return m; };

  W.siameseDiagram = function (host) {
    Book.head(host, 'The siamese set-up (redrawn from the paper’s Figures 1 and 2)', 'Both sentences go through the same toy BERT and the same pooling. Switch between training (Figure 1, classifier on (u, v, |u−v|)) and inference (Figure 2, cosine). The strips are the real 32-number embeddings of the toy SBERT-NLI.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let pi = 0, mode = 'train';
    Book.select(ctr, 'pair', pairOpts, pi, function (v) { pi = +v; draw(); });
    Book.select(ctr, 'view', [{ value: 'train', label: 'training (Fig. 1)' }, { value: 'infer', label: 'inference (Fig. 2)' }], mode, function (v) { mode = v; draw(); });
    function draw() {
      const M = L.model('nli'), a = PAIRS[pi][0], b = PAIRS[pi][1], u = L.embed('nli', a), v = L.embed('nli', b), d = u.map(function (x, j) { return Math.abs(x - v[j]); }), mx = maxAbs([u, v]);
      box.innerHTML = ''; const svg = U.svg(box, 660, 330, 360);
      [[a, 30, u, 'u'], [b, 350, v, 'v']].forEach(function (t) {
        const x = t[1];
        U.text(svg, x + 140, 22, t[0].length > 40 ? t[0].slice(0, 38) + '…' : t[0], { s: 11.5, m: 1 });
        U.box(svg, x + 70, 40, 140, 44, { t: 'toy BERT', b: 1, fill: 'var(--accent-soft)' }); U.arrow(svg, x + 140, 28, x + 140, 40);
        U.box(svg, x + 80, 104, 120, 30, { t: 'MEAN pooling' }); U.arrow(svg, x + 140, 84, x + 140, 104);
        U.arrow(svg, x + 140, 134, x + 140, 152); vecStrip(svg, x + 140 - 16 * 4.5, 154, t[2], mx, 4.5); U.text(svg, x + 140 - 16 * 4.5 - 10, 167, t[3], { b: 1 });
      });
      U.text(svg, 330, 66, '⇄ tied weights', { s: 12, c: 'var(--accent)', b: 1 });
      if (mode === 'train') {
        U.arrow(svg, 170, 175, 290, 205); U.arrow(svg, 490, 175, 370, 205);
        vecStrip(svg, 330 - 48 * 4.5, 210, u.concat(v, d), maxAbs([u, v, d]), 4.5); U.text(svg, 330, 245, '(u, v, |u − v|): 96 numbers', { s: 11.5 });
        const o = M.net.loss('softmax', { a: a, b: b, y: 0 }, { grad: false }).out;
        U.box(svg, 230, 256, 200, 30, { t: 'softmax(W_t · …)' }); U.arrow(svg, 330, 250, 330, 256);
        U.text(svg, 330, 310, NW.LABELS.map(function (n, i) { return n + ' ' + U.pct(o[i]); }).join(' · '), { s: 12, b: 1 });
        note.innerHTML = 'Training view. The classifier W_t (3 × 96, plus a bias of 3) reads the concatenation and gives the three NLI probabilities. It is thrown away after training.';
      } else {
        U.arrow(svg, 170, 175, 300, 230); U.arrow(svg, 490, 175, 360, 230);
        U.box(svg, 250, 232, 160, 34, { t: 'cosine-sim(u, v)' });
        U.text(svg, 330, 296, 'cos = ' + U.f(SB.cos(u, v), 4) + '  (range −1 … 1)', { s: 13, b: 1 });
        note.innerHTML = 'Inference view: only the two embeddings and their cosine. This is also the set-up of the regression objective, which trains the cosine directly.';
      }
    }
    draw();
  };

  W.poolingLab = function (host) {
    Book.head(host, 'MEAN, MAX and CLS on real token outputs', 'Rows: the toy BERT’s output for each token (first 12 of 32 numbers). Below: the three pooled vectors. For MAX, the outlined cell in each column is the token that supplied the maximum.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let s = 'tom was happy because the film was great .';
    Book.select(ctr, 'sentence', ['tom was happy because the film was great .', 'the dog barks .', 'the cat can not jump .', 'ann likes the cow .'], s, function (v) { s = v; draw(); });
    function draw() {
      const x = NW.sent(s), rows = L.rows(L.model('base').m.run(x.ids, x.segs).X).map(function (r) { return r.slice(0, 12); }), T = rows.length;
      const mean = rows[0].map(function (_, j) { return rows.reduce(function (a, r) { return a + r[j]; }, 0) / T; });
      const arg = rows[0].map(function (_, j) { let b = 0; rows.forEach(function (r, i) { if (r[j] > rows[b][j]) b = i; }); return b; });
      const mx = rows[0].map(function (_, j) { return rows[arg[j]][j]; }), cls = rows[0], m = maxAbs(rows), cw = 34;
      box.innerHTML = ''; const H = 30 + (T + 4) * 22, svg = U.svg(box, 140 + 12 * cw, H, 320);
      const row = function (i, label, v, y, hl) { U.text(svg, 130, y + 15, label, { a: 'end', m: 1, b: hl }); v.forEach(function (a, j) { S('rect', { x: 138 + j * cw, y: y, width: cw - 2, height: 20, fill: U.heat(a / m) }, svg); if (i != null && arg[j] === i) S('rect', { x: 138 + j * cw, y: y, width: cw - 2, height: 20, fill: 'none', stroke: '#dd7a1f', 'stroke-width': 2 }, svg); }); };
      rows.forEach(function (r, i) { row(i, x.toks[i], r, 10 + i * 22); });
      const y0 = 20 + T * 22;
      row(null, 'MEAN', mean, y0, 1); row(null, 'MAX', mx, y0 + 22, 1); row(null, 'CLS', cls, y0 + 44, 1);
      const counts = {}; arg.forEach(function (i) { counts[x.toks[i]] = (counts[x.toks[i]] || 0) + 1; });
      note.innerHTML = 'MAX takes its 12 shown entries from these tokens: ' + Object.keys(counts).map(function (t) { return t + ' ×' + counts[t]; }).join(', ') + '. Cosine between pooled vectors over all 32 numbers: MEAN–CLS ' + U.f(SB.cos(L.embed('base', s), L.embed('base', s, 'cls')), 3) + ', MEAN–MAX ' + U.f(SB.cos(L.embed('base', s), L.embed('base', s, 'max')), 3) + '.';
    }
    draw();
  };

  W.maskDemo = function (host) {
    Book.head(host, 'Padding with and without the mask', 'The sentence is padded with [PAD] up to the chosen length and run through the toy BERT. The table compares each variant’s MEAN-pooled embedding with the unpadded one.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let s = 'the dog barks .', pad = 6;
    Book.select(ctr, 'sentence', ['the dog barks .', 'tom likes the cat .', 'the film was great .'], s, function (v) { s = v; draw(); });
    Book.slider(ctr, '[PAD] tokens', 0, 20, 1, pad, function (v) { pad = v; draw(); });
    function draw() {
      const m = L.model('base').m, x = NW.sent(s), n = x.ids.length, ids = x.ids.concat(new Array(pad).fill(TW.idx['[PAD]']));
      const ref = L.rows(m.run(x.ids, x.segs).X), meanOf = function (R, k) { const D = R[0].length, o = new Array(D).fill(0); for (let i = 0; i < k; i++) for (let j = 0; j < D; j++) o[j] += R[i][j] / k; return o; };
      const truth = meanOf(ref, n), A = L.rows(L.encodeMasked(m, ids, n, true)), B = L.rows(L.encodeMasked(m, ids, n, false));
      const dist = function (v) { return Math.sqrt(v.reduce(function (a, x, j) { return a + (x - truth[j]) * (x - truth[j]); }, 0)); };
      const rows = [['attention mask + pooling mask', meanOf(A, n)], ['attention mask, pooling over padding too', meanOf(A, n + pad)], ['no mask at all', meanOf(B, n + pad)]];
      out.innerHTML = ''; U.table(out, ['variant', 'cosine to unpadded', 'distance to unpadded'], rows.map(function (r) { return [r[0], U.f(SB.cos(r[1], truth), 6), U.f(dist(r[1]), 6)]; }));
      note.innerHTML = 'With both masks the padded sentence gets exactly its unpadded embedding (differences at the level of rounding), whatever the padding. Without them the embedding depends on how long the other sentences in the batch were.';
    }
    draw();
  };

  W.softmaxObj = function (host) {
    Book.head(host, 'The classification objective, computed', 'The trained toy SBERT-NLI on one pair: u, v and |u − v| (32 numbers each), the three scores W_t x + b, the softmax and the cross-entropy for the label you pick.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    let pi = 1, y = 0;
    Book.select(ctr, 'pair', pairOpts, pi, function (v) { pi = +v; draw(); });
    Book.select(ctr, 'gold label', NW.LABELS.map(function (n, i) { return { value: i, label: n }; }), y, function (v) { y = +v; draw(); });
    function draw() {
      const M = L.model('nli'), a = PAIRS[pi][0], b = PAIRS[pi][1], u = L.embed('nli', a), v = L.embed('nli', b), d = u.map(function (x, j) { return Math.abs(x - v[j]); });
      const Wt = M.m.p('sm.W'), bt = M.m.p('sm.b'), x = u.concat(v, d), z = [0, 1, 2].map(function (c) { let s = bt.v[c]; for (let j = 0; j < x.length; j++) s += Wt.v[c * x.length + j] * x[j]; return s; }), o = BT.softmax(z);
      box.innerHTML = ''; const svg = U.svg(box, 600, 84, 300), mx = maxAbs([u, v, d]);
      [['u', u], ['v', v], ['|u−v|', d]].forEach(function (t, i) { U.text(svg, 50, 16 + i * 26, t[0], { a: 'end', m: 1 }); vecStrip(svg, 58, 4 + i * 26, t[1], mx, 16); });
      out.innerHTML = 'z = W_t x + b = (' + z.map(function (q) { return U.f(q, 2); }).join(', ') + ') for (' + NW.LABELS.join(', ') + ')<br>o = softmax(z) = (' + o.map(function (q) { return U.f(q, 3); }).join(', ') + ')<br>cross-entropy for “' + NW.LABELS[y] + '” = −ln ' + U.f(o[y], 3) + ' = <b>' + U.f(-Math.log(o[y]), 3) + '</b>';
    }
    draw();
  };

  W.concatGeometry = function (host) {
    Book.head(host, 'Why |u − v| helps a linear classifier', 'Synthetic data for one embedding entry: each point is a pair (u_j, v_j), labelled “same” (orange) if they are within the band width of each other. A logistic regression is trained live, once on (u_j, v_j) and once on (u_j, v_j, |u_j − v_j|).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', { class: 'cols2' }, host), out = U.out(host);
    let band = 0.5, seed = 2;
    Book.slider(ctr, 'band width', 0.2, 1.2, 0.05, band, function (v) { band = v; draw(); }, function (v) { return U.f(v, 2); });
    Book.button(ctr, 'New points', function () { seed++; draw(); });
    function draw() {
      const r = BT.rng(seed), P = []; for (let i = 0; i < 300; i++) { const a = 4 * r() - 2, b = 4 * r() - 2; P.push({ a: a, b: b, y: Math.abs(a - b) < band ? 1 : 0 }); }
      const f2 = SB.logreg(P.map(function (p) { return [p.a, p.b]; }), P.map(function (p) { return p.y; }), 2, { iters: 300 });
      const f3 = SB.logreg(P.map(function (p) { return [p.a, p.b, Math.abs(p.a - p.b)]; }), P.map(function (p) { return p.y; }), 2, { iters: 300 });
      const acc2 = P.filter(function (p) { return f2([p.a, p.b]) === p.y; }).length / P.length, acc3 = P.filter(function (p) { return f3([p.a, p.b, Math.abs(p.a - p.b)]) === p.y; }).length / P.length;
      box.innerHTML = '';
      [['(u_j, v_j)', function (a, b) { return f2([a, b]); }], ['(u_j, v_j, |u_j − v_j|)', function (a, b) { return f3([a, b, Math.abs(a - b)]); }]].forEach(function (t) {
        const d = el('div', null, box); el('div', { html: '<b>features ' + t[0] + '</b>', style: 'font:12.5px var(--font-ui)' }, d);
        const svg = U.svg(d, 220, 220, 180);
        for (let i = 0; i < 22; i++) for (let j = 0; j < 22; j++) { const a = -2 + 4 * (i + 0.5) / 22, b = -2 + 4 * (j + 0.5) / 22; S('rect', { x: i * 10, y: 220 - (j + 1) * 10, width: 10, height: 10, fill: t[1](a, b) ? U.rgba('#dd7a1f', 0.18) : U.rgba('#2b6cb0', 0.10) }, svg); }
        P.forEach(function (p) { S('circle', { cx: (p.a + 2) * 55, cy: 220 - (p.b + 2) * 55, r: 2.6, fill: p.y ? '#dd7a1f' : '#2b6cb0' }, svg); });
      });
      out.innerHTML = 'Training accuracy with (u_j, v_j): <b>' + U.pct(acc2, 1) + '</b> · with |u_j − v_j| added: <b>' + U.pct(acc3, 1) + '</b>. Shaded: what each trained classifier predicts. A straight line cannot cut out a band; a threshold on |u_j − v_j| can.';
    }
    draw();
  };

  W.gradFlow = function (host) {
    Book.head(host, 'Gradients through both towers', 'The toy SBERT-NLI, one pair, gold label as chosen. The loss is backpropagated three times: through u only (v held fixed), through v only (u held fixed), and through both. For every weight, the full gradient equals the sum of the two paths.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let pi = 0, y = 1;
    Book.select(ctr, 'pair', pairOpts, pi, function (v) { pi = +v; draw(); });
    Book.select(ctr, 'gold label', NW.LABELS.map(function (n, i) { return { value: i, label: n }; }), y, function (v) { y = +v; draw(); });
    function grads(M, ex, which) {
      const P = M.m.P; P.zero(); const tp = new BT.Tape(true), sa = NW.sent(ex.a), sb = NW.sent(ex.b), ctx = { drop: 0 };
      const enc = function (s, live) { if (live) return M.net.enc(tp, s, ctx); const c = new BT.T(1, M.m.cfg.H); c.v.set(M.net.enc(new BT.Tape(false), s, ctx).v); return c; };
      const u = enc(sa, which !== 'v'), v = enc(sb, which !== 'u');
      const Lg = tp.bias(tp.mmT(M.net.features(tp, u, v), M.m.p('sm.W')), M.m.p('sm.b')), loss = tp.xent(Lg, [ex.y]); tp.backward(loss);
      const g = {}; P.list.forEach(function (t) { if (t.g && !/^(sm|mlm|nsp|pool)/.test(t.name)) g[t.name] = Float64Array.from(t.g); }); P.zero(); return { g: g, loss: loss.v[0] };
    }
    function draw() {
      const M = L.model('nli'), ex = { a: PAIRS[pi][0], b: PAIRS[pi][1], y: y }, A = grads(M, ex, 'u'), B = grads(M, ex, 'v'), F = grads(M, ex, 'both');
      const nrm = function (v) { let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * v[i]; return Math.sqrt(s); };
      const groups = [['tok', 'word embeddings'], ['pos', 'position embeddings'], ['l0.Wq', 'layer 1 query weights'], ['l0.W1', 'layer 1 feed-forward'], ['l1.Wo', 'layer 2 attention output'], ['l1.W2', 'layer 2 feed-forward']];
      let worst = 0; Object.keys(F.g).forEach(function (k) { const f = F.g[k], a = A.g[k], b = B.g[k]; for (let i = 0; i < f.length; i++) worst = Math.max(worst, Math.abs(f[i] - a[i] - b[i])); });
      out.innerHTML = ''; U.table(out, ['weights', '‖grad via u‖', '‖grad via v‖', '‖full grad‖'], groups.map(function (gq) { return [gq[1], U.f(nrm(A.g[gq[0]]), 4), U.f(nrm(B.g[gq[0]]), 4), U.f(nrm(F.g[gq[0]]), 4)]; }));
      note.innerHTML = 'Loss ' + U.f(F.loss, 4) + '. Largest difference, over all ' + Object.keys(F.g).length + ' weight tensors of the encoder, between the full gradient and (via u) + (via v): <b>' + worst.toExponential(1) + '</b>. The norms do not add (the two paths point in different directions); the gradients do.';
    }
    draw();
  };

  W.regressionObj = function (host) {
    Book.head(host, 'Training the cosine directly', 'A copy of the toy SBERT-NLI is trained on this one pair with the regression objective, (cos(u, v) − score/5)², by plain gradient steps. Watch the cosine move to the target.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = U.out(host);
    let pi = 2, score = 1, lr = 0.02;
    Book.select(ctr, 'pair', pairOpts, pi, function (v) { pi = +v; run(); });
    Book.slider(ctr, 'target score', 0, 5, 0.5, score, function (v) { score = v; run(); }, function (v) { return U.f(v, 1) + ' → ' + U.f(v / 5, 2); });
    Book.slider(ctr, 'step size', 0.005, 0.1, 0.005, lr, function (v) { lr = v; run(); }, function (v) { return U.f(v, 3); });
    function run() {
      const net = new SB.Siamese(L.model('nli').m.clone()), ex = { a: PAIRS[pi][0], b: PAIRS[pi][1], y: score }, pts = [];
      for (let t = 0; t <= 30; t++) {
        net.m.P.zero(); const r = net.loss('cosine', ex, {}); pts.push([t, r.out]); if (t === 30) break; r.tp.backward(r.loss);
        net.m.P.list.forEach(function (T) { if (T.g) for (let i = 0; i < T.v.length; i++) T.v[i] -= lr * T.g[i]; });
      }
      U.lines(chart, [{ name: 'cos(u, v)', color: U.C.blue, points: pts }, { name: 'target score / 5', color: U.C.orange, dash: true, points: [[0, score / 5], [30, score / 5]] }], { xmin: 0, xmax: 30, ymin: -0.2, ymax: 1.05, xlabel: 'gradient step', ylabel: 'cosine' });
      out.innerHTML = 'start cos ' + U.f(pts[0][1], 3) + ' → after 30 steps ' + U.f(pts[30][1], 3) + ' (target ' + U.f(score / 5, 2) + ', squared error ' + U.f(Math.pow(pts[30][1] - score / 5, 2), 4) + ').';
    }
    run();
  };

  W.tripletObj = function (host) {
    Book.head(host, 'The triplet loss in the plane', 'The anchor a sits at the centre. Move the positive p and the negative n. The loss is max(‖a − p‖ − ‖a − n‖ + ε, 0); the arrows show which way the gradient moves p and n (a gradient step goes against the gradient).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    let pd = 1.6, pa = 30, nd = 2.0, na = 200, eps = 1;
    Book.slider(ctr, '‖a − p‖', 0, 3, 0.05, pd, function (v) { pd = v; draw(); }, function (v) { return U.f(v, 2); });
    Book.slider(ctr, 'angle p', 0, 360, 5, pa, function (v) { pa = v; draw(); }, function (v) { return v + '°'; });
    Book.slider(ctr, '‖a − n‖', 0, 3, 0.05, nd, function (v) { nd = v; draw(); }, function (v) { return U.f(v, 2); });
    Book.slider(ctr, 'angle n', 0, 360, 5, na, function (v) { na = v; draw(); }, function (v) { return v + '°'; });
    Book.slider(ctr, 'margin ε', 0, 2, 0.1, eps, function (v) { eps = v; draw(); }, function (v) { return U.f(v, 1); });
    function draw() {
      const k = 60, c = 200, P = [pd * Math.cos(pa * Math.PI / 180), pd * Math.sin(pa * Math.PI / 180)], N = [nd * Math.cos(na * Math.PI / 180), nd * Math.sin(na * Math.PI / 180)];
      const inside = pd - nd + eps, loss = Math.max(inside, 0);
      box.innerHTML = ''; const svg = U.svg(box, 400, 400, 260);
      S('circle', { cx: c, cy: c, r: k * pd, fill: 'none', stroke: U.C.green, 'stroke-dasharray': '4 3' }, svg);
      S('circle', { cx: c, cy: c, r: k * Math.max(0, pd + eps), fill: 'none', stroke: U.C.red, 'stroke-dasharray': '2 3' }, svg);
      S('circle', { cx: c, cy: c, r: 6, fill: 'var(--ink)' }, svg); U.text(svg, c + 12, c - 8, 'a', { b: 1 });
      const px = c + k * P[0], py = c - k * P[1], nx = c + k * N[0], ny = c - k * N[1];
      S('circle', { cx: px, cy: py, r: 6, fill: U.C.green }, svg); U.text(svg, px + 12, py - 8, 'p', { b: 1, c: U.C.green });
      S('circle', { cx: nx, cy: ny, r: 6, fill: U.C.red }, svg); U.text(svg, nx + 12, ny - 8, 'n', { b: 1, c: U.C.red });
      if (loss > 0) { if (pd > 0) U.arrow(svg, px, py, px - 30 * P[0] / pd, py + 30 * P[1] / pd, { color: U.C.green, w: 2.2 }); if (nd > 0) U.arrow(svg, nx, ny, nx + 30 * N[0] / nd, ny - 30 * N[1] / nd, { color: U.C.red, w: 2.2 }); }
      out.innerHTML = 'loss = max(' + U.f(pd) + ' − ' + U.f(nd) + ' + ' + U.f(eps, 1) + ', 0) = max(' + U.f(inside) + ', 0) = <b>' + U.f(loss) + '</b>. ' + (loss > 0 ? 'The negative is inside the red circle (positive distance + margin): pull p in, push n out.' : 'The negative is outside the red circle: this triplet teaches nothing.');
    }
    draw();
  };

  W.warmupLR = function (host) {
    Book.head(host, 'Warm-up, then linear decay', 'The learning rate at every step for the paper’s set-up (about 1,000,000 NLI pairs, batch 16, one epoch, peak 2·10⁻⁵, 10% warm-up) and for your settings. The decay to zero is the code’s WarmupLinear schedule.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = U.out(host);
    let pairs = PD.train.snli + PD.train.mnli, batch = PD.train.batch, warm = PD.train.warm, epochs = 1;
    Book.slider(ctr, 'batch size', 4, 64, 4, batch, function (v) { batch = v; draw(); });
    Book.slider(ctr, 'warm-up %', 0, 50, 1, warm, function (v) { warm = v; draw(); }, function (v) { return v + '%'; });
    Book.slider(ctr, 'epochs', 1, 4, 1, epochs, function (v) { epochs = v; draw(); });
    function draw() {
      const T = Math.ceil(pairs / batch) * epochs, w = Math.ceil(T * warm / 100), peak = 2e-5, lr = function (t) { return t < w ? peak * t / Math.max(1, w) : peak * Math.max(0, (T - t) / Math.max(1, T - w)); };
      const pts = []; for (let i = 0; i <= 200; i++) { const t = Math.round(T * i / 200); pts.push([t / 1000, lr(t) * 1e5]); }
      U.lines(chart, [{ name: 'learning rate (× 10⁻⁵)', color: U.C.teal, points: pts }], { xmin: 0, xmax: T / 1000, ymin: 0, ymax: 2.1, xlabel: 'step (thousands)', ylabel: 'lr × 10⁵' });
      out.innerHTML = U.int(pairs) + ' pairs / ' + batch + ' per batch × ' + epochs + ' epoch(s) = <b>' + U.int(T) + '</b> steps; warm-up <b>' + U.int(w) + '</b> steps (ceil of ' + warm + '%, as in the example script).';
    }
    draw();
  };

  W.adamStep = function (host) {
    Book.head(host, 'AdamW as configured in the code', 'One weight w on the loss (w − 3)²/2 with a noisy gradient, starting at w = 0. Compare Adam with bias correction against the code’s setting without it, and see the effect of clipping and weight decay. Learning rate 0.1 for visibility.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = U.out(host);
    let clip = 1, wd = 0.01, seed = 1;
    Book.slider(ctr, 'clip norm', 0.2, 5, 0.1, clip, function (v) { clip = v; draw(); }, function (v) { return U.f(v, 1); });
    Book.slider(ctr, 'weight decay λ', 0, 0.3, 0.01, wd, function (v) { wd = v; draw(); }, function (v) { return U.f(v, 2); });
    Book.button(ctr, 'New noise', function () { seed++; draw(); });
    function run(bc) {
      const r = BT.rng(seed), b1 = 0.9, b2 = 0.999, eps = 1e-6, lr = 0.1; let w = 0, m = 0, s = 0; const pts = [[0, 0]];
      for (let t = 1; t <= 80; t++) {
        let g = (w - 3) + 0.5 * r.normal(); if (Math.abs(g) > clip) g = clip * Math.sign(g);
        m = b1 * m + (1 - b1) * g; s = b2 * s + (1 - b2) * g * g;
        const mh = bc ? m / (1 - Math.pow(b1, t)) : m, sh = bc ? s / (1 - Math.pow(b2, t)) : s;
        w -= lr * (mh / (Math.sqrt(sh) + eps) + wd * w); pts.push([t, w]);
      }
      return pts;
    }
    function draw() {
      const A = run(true), B = run(false);
      U.lines(chart, [{ name: 'Adam with bias correction', color: U.C.blue, points: A }, { name: 'as in the code (no bias correction)', color: U.C.orange, points: B }, { name: 'minimum w = 3', color: U.C.grey, dash: true, points: [[0, 3], [80, 3]] }], { xmin: 0, xmax: 80, ymin: -0.5, ymax: 4, xlabel: 'step', ylabel: 'w' });
      out.innerHTML = 'w after 10 steps: ' + U.f(A[10][1], 3) + ' (corrected) vs ' + U.f(B[10][1], 3) + ' (code). Without correction the first step is about ' + U.f((1 - 0.9) / Math.sqrt(1 - 0.999), 2) + '× the size of a corrected one: m₁ = 0.1 g but √s₁ ≈ 0.032 |g|, so m₁/√s₁ ≈ 3.16 (corrected: 1). In the real training, warm-up keeps the first steps small anyway. With weight decay the weight settles a little below 3.';
    }
    draw();
  };

  W.searchDemo = function (host) {
    Book.head(host, 'Embed once, then search', 'All toy sentences are embedded once with the toy SBERT-NLI (timed). Then each query costs one embedding and one cosine per stored sentence. Type your own query with Tiny World words.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let q = 'tom does not like the dog .', idx = null, t0 = 0;
    const inp = el('input', { type: 'text', value: q, style: 'width:300px;max-width:100%;font:13px var(--font-mono)' }, ctr);
    inp.addEventListener('change', function () { q = inp.value.trim().toLowerCase(); draw(); });
    Book.select(ctr, '', ['tom does not like the dog .', 'the film was dull .', 'the bird can fly .', 'sam fed the duck .', 'the park was very lovely .'], q, function (v) { q = v; inp.value = v; draw(); });
    function draw() {
      if (!idx) { const t = L.timeit(function () { return L.sentences.map(function (s) { return L.embed('nlists', s.text); }); }); idx = t.r; t0 = t.ms; }
      const bad = W.unknownNote(q); if (bad.length) { out.innerHTML = ''; note.innerHTML = '<span class="bad">Not in the toy vocabulary: ' + U.esc(bad.join(', ')) + '</span>'; return; }
      const t = L.timeit(function () { const qv = SB.embedder(L.model('nlists').m, 'mean')(q); return idx.map(function (v, i) { return { s: L.sentences[i].text, c: SB.cos(qv, v) }; }).sort(function (a, b) { return b.c - a.c; }); });
      out.innerHTML = ''; U.table(out, ['rank', 'stored sentence', 'cosine'], t.r.slice(0, 6).map(function (x, i) { return [i + 1, U.esc(x.s), U.f(x.c, 3)]; }));
      note.innerHTML = 'Index: ' + L.sentences.length + ' sentences embedded once (' + U.f(t0, 0) + ' ms, cached in the page). This query: 1 embedding + ' + L.sentences.length + ' cosines in ' + U.f(t.ms, 1) + ' ms.';
    }
    draw();
  };

  W.smartBatch = function (host) {
    Book.head(host, 'Smart batching: padding saved', 'A mix of sentence lengths (tokens). Each batch is padded to its longest sentence. Compare random batches with batches of sentences sorted by length; the work is counted in token positions processed.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = U.out(host);
    let batch = 16, spread = 1, seed = 4;
    Book.slider(ctr, 'batch size', 2, 64, 2, batch, function (v) { batch = v; draw(); });
    Book.slider(ctr, 'length spread', 0.2, 2, 0.1, spread, function (v) { spread = v; draw(); }, function (v) { return U.f(v, 1); });
    Book.button(ctr, 'New sentences', function () { seed++; draw(); });
    function draw() {
      const r = BT.rng(seed), lens = []; for (let i = 0; i < 2000; i++) lens.push(Math.max(3, Math.round(Math.exp(2.6 + spread * 0.5 * r.normal())) + 2));
      const cost = function (order) { let tot = 0; for (let i = 0; i < order.length; i += batch) { const b = order.slice(i, i + batch); tot += b.length * Math.max.apply(null, b); } return tot; };
      const real = lens.reduce(function (a, b) { return a + b; }), rnd = cost(r.shuffle(lens.slice())), srt = cost(lens.slice().sort(function (a, b) { return a - b; }));
      U.hbars(chart, [{ label: 'real tokens', value: real, text: U.int(real) }, { label: 'random batches', value: rnd, text: U.int(rnd) + ' (' + U.pct(rnd / real - 1) + ' padding)', color: U.C.red }, { label: 'sorted batches', value: srt, text: U.int(srt) + ' (' + U.pct(srt / real - 1) + ' padding)', color: U.C.green }], { lw: 130, min: 0 });
      out.innerHTML = 'Sorting cuts the positions processed by <b>' + U.pct(1 - srt / rnd, 0) + '</b>, a speed-up of about ' + U.pct(rnd / srt - 1, 0) + ' if time is proportional to positions. (Attention cost grows faster than linearly in length, so real savings can be larger; the paper measured +89% on CPU and +48% on GPU.)';
    }
    draw();
  };

  W.codeMap = function (host) {
    Book.head(host, 'One sentence through the modules', 'The path of a sentence through the toy pipeline, named after the release’s modules, with the real shapes and the first numbers at each stage.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host);
    let s = 'the cat can not jump .';
    Book.select(ctr, 'sentence', ['the cat can not jump .', 'tom was happy because the film was great .', 'ann likes the duck .'], s, function (v) { s = v; draw(); });
    function draw() {
      const x = NW.sent(s), M = L.model('nli'), X = M.m.run(x.ids, x.segs).X, u = L.embed('nli', s), f = function (v) { return '(' + v.slice(0, 4).map(function (q) { return U.f(q, 2); }).join(', ') + ', …)'; };
      out.innerHTML = ''; U.table(out, ['stage', 'release', 'this book', 'output'], [
        ['tokenise, add [CLS]/[SEP]', 'models/BERT.py <code>get_sentence_features</code>', 'toy.js <code>TW.tokenize</code>', '<code>' + U.esc(x.toks.join(' ')) + '</code>'],
        ['token ids', 'BERT tokenizer', '<code>TW.ids</code>', '<code>' + x.ids.join(' ') + '</code>'],
        ['BERT encoder', 'models/BERT.py <code>forward</code>', 'bert.js <code>Model.encode</code>', X.r + ' × ' + X.c + ' token outputs'],
        ['pooling', 'models/Pooling.py (MEAN)', 'sbert.js <code>SB.pool</code>', '1 × ' + u.length + ': ' + f(u)],
        ['training head', 'losses/SoftmaxLoss.py', 'sbert.js <code>Siamese.loss</code>', 'Linear ' + 3 * u.length + ' → 3, then cross-entropy'],
        ['inference', 'SentenceTransformer.<code>encode</code>', 'sbert.js <code>embed</code>', 'the 1 × ' + u.length + ' vector, compared by cosine']]);
    }
    draw();
  };
})();
