/* Part II widgets (why a new architecture): rnnSequential, additiveRecap, convPath, selfIdea. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;

  // Ch. 11: time steps of an RNN versus one self-attention layer
  W.rnnSequential = function (host) {
    Book.head(host, 'Waiting in line versus all at once', 'Press Play. Each tick, a parallel machine computes everything that is ready. The recurrent layer (top) can only finish one hidden state per tick, because h_t needs h_{t−1}. The self-attention layer (bottom) needs only the inputs, so it finishes all positions in one tick.');
    let n = 8, tick = 0, timer = null;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'tokens n', 3, 16, 1, n, function (v) { n = v; tick = 0; draw(); });
    Book.button(ctr, 'Play ▸', function () { stop(); tick = 0; timer = setInterval(function () { tick++; draw(); if (tick >= n) stop(); }, 450); });
    Book.button(ctr, 'Tick', function () { tick = Math.min(n, tick + 1); draw(); });
    Book.button(ctr, 'Reset', function () { stop(); tick = 0; draw(); });
    function stop() { if (timer) clearInterval(timer); timer = null; }
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      box.innerHTML = ''; const cw = 44, w = n * cw + 110, svg = U.svg(box, w, 210, Math.min(w, 360));
      U.text(svg, 4, 48, 'recurrent', { a: 'start', b: true }); U.text(svg, 4, 158, 'self-attention', { a: 'start', b: true });
      for (let i = 0; i < n; i++) {
        const x = 100 + i * cw, done = i < tick;
        U.box(svg, x, 30, cw - 10, 28, { fill: done ? U.rgba('#c0392b', 0.25) : 'var(--panel)', t: 'h' + (i + 1), s: 11 });
        U.text(svg, x + (cw - 10) / 2, 86, 'x' + (i + 1), { s: 11 }); U.arrow(svg, x + (cw - 10) / 2, 76, x + (cw - 10) / 2, 60, { w: 1 });
        if (i) U.arrow(svg, x - 10, 44, x, 44, { w: 1.2, color: done ? C.red : 'var(--muted)' });
        const d2 = tick >= 1;
        U.box(svg, x, 140, cw - 10, 28, { fill: d2 ? U.rgba('#2f855a', 0.25) : 'var(--panel)', t: 'z' + (i + 1), s: 11 });
        U.text(svg, x + (cw - 10) / 2, 196, 'x' + (i + 1), { s: 11 }); U.arrow(svg, x + (cw - 10) / 2, 186, x + (cw - 10) / 2, 170, { w: 1 });
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && tick >= 1 && (i + j) % 3 === 0) Book.svg('line', { x1: 100 + i * cw + 17, y1: 140, x2: 100 + j * cw + 17, y2: 128, stroke: U.rgba('#2f855a', 0.25) }, svg);
      out.innerHTML = 'Tick ' + tick + ': recurrent layer has finished <b>' + Math.min(tick, n) + ' of ' + n + '</b> states; self-attention has finished <b>' + (tick >= 1 ? n : 0) + ' of ' + n + '</b>. Sequential operations: O(n) = ' + n + ' versus O(1) = 1 [Table 1]. (Both layers still do real work per position; the point is how much of it can happen at the same time.)';
    }
    draw();
  };

  // Ch. 12: additive versus dot-product scores on the same 2-D vectors
  W.additiveRecap = function (host) {
    Book.head(host, 'Two ways to score a match', 'A decoder state (orange) is scored against four source vectors. Left: additive attention v_aᵀ tanh(W_a s + U_a h) with fixed small toy weights. Right: a plain dot product s · h. Both are turned into weights by a softmax. Turn the state and compare.');
    const H = [[1.4, 0.3], [0.2, 1.3], [-1.1, 0.6], [-0.4, -1.2]], Wa = [[0.9, -0.3, 0.5], [0.2, 0.8, -0.6]], Ua = [[0.7, 0.4, -0.5], [-0.2, 0.9, 0.6]], va = [1.2, 0.9, -1.0];
    let ang = 30;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'state angle', 0, 359, 1, ang, function (v) { ang = v; draw(); }, function (v) { return v + '°'; });
    const g = el('div', { class: 'grid2' }, host), a = el('div', null, g), b = el('div', null, g), out = U.out(host);
    function draw() {
      const s = [1.3 * Math.cos(ang * Math.PI / 180), 1.3 * Math.sin(ang * Math.PI / 180)];
      const add = H.map(function (h) { let e = 0; for (let k = 0; k < 3; k++) e += va[k] * Math.tanh(s[0] * Wa[0][k] + s[1] * Wa[1][k] + h[0] * Ua[0][k] + h[1] * Ua[1][k]); return e; });
      const dot = H.map(function (h) { return TF.dot(s, h); });
      const pa = TF.softmax(add), pd = TF.softmax(dot), names = ['h₁', 'h₂', 'h₃', 'h₄'];
      el('div', { html: '<b>additive</b> (tanh network, 3 hidden units)', style: 'font:12.5px var(--font-ui)' }, (a.innerHTML = '', a));
      U.hbars(el('div', null, a), pa.map(function (p, i) { return { label: names[i] + '  e=' + U.f(add[i]), value: p, note: p.toFixed(2), color: C.purple }; }), { labelW: 110, max: 1, width: 300, rowH: 24 });
      el('div', { html: '<b>dot product</b> s · h', style: 'font:12.5px var(--font-ui)' }, (b.innerHTML = '', b));
      U.hbars(el('div', null, b), pd.map(function (p, i) { return { label: names[i] + '  e=' + U.f(dot[i]), value: p, note: p.toFixed(2), color: C.teal }; }), { labelW: 110, max: 1, width: 300, rowH: 24 });
      const ops = 2 * 3 + 2 * 3 + 3 + 3;
      out.innerHTML = 's = (' + U.f(s[0]) + ', ' + U.f(s[1]) + '). Additive needs a small network per pair (here ' + ops + ' multiplications plus 3 tanh); the dot product needs 2 multiplications. With d numbers per vector, both are “similar in theoretical complexity”, but only the dot product turns into one big matrix product [§3.2.1]. Toy weights, chosen by hand.';
    }
    draw();
  };

  // Ch. 13: receptive field of stacked convolutions (contiguous or dilated)
  W.convPath = function (host) {
    Book.head(host, 'How many layers until two words meet?', 'Each convolution layer lets a position see a window of k consecutive positions of the layer below (here, itself and the k − 1 before it). Coloured cells are the positions the last word can “hear” after each layer. Dilated convolutions skip 1, k, k², … positions.');
    let n = 13, k = 3, dil = false;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'n', 4, 32, 1, n, function (v) { n = v; draw(); });
    Book.slider(ctr, 'kernel k', 2, 5, 1, k, function (v) { k = v; draw(); });
    Book.select(ctr, 'type:', [{ value: 'c', label: 'contiguous' }, { value: 'd', label: 'dilated' }], 'c', function (v) { dil = v === 'd'; draw(); });
    const box = el('div', null, host), out = U.out(host);
    function draw() {
      const layers = []; let reach = 0, L = 0;
      while (reach < n - 1 && L < 40) { const step = (k - 1) * (dil ? Math.pow(k, L) : 1); reach = Math.min(n - 1, reach + step); layers.push(reach); L++; }
      box.innerHTML = ''; const c = Math.min(22, 600 / n), w = n * c + 70, rows = Math.min(layers.length, 14), svg = U.svg(box, w, (rows + 1) * (c + 4) + 10, Math.min(w, 300));
      for (let l = 0; l <= rows; l++) {
        const y = 4 + (rows - l) * (c + 4), r = l === 0 ? 0 : layers[l - 1];
        U.text(svg, 4, y + c * 0.7, l === 0 ? 'input' : 'layer ' + l, { a: 'start', s: 10 });
        for (let i = 0; i < n; i++) { const on = i >= n - 1 - r; Book.svg('rect', { x: 60 + i * c, y: y, width: c - 2, height: c, rx: 2, fill: on ? U.rgba('#c0392b', l === 0 ? 0.9 : 0.15 + 0.5 * l / rows) : 'var(--panel)', stroke: 'var(--line)' }, svg); }
      }
      out.innerHTML = 'The last position hears all ' + n + ' positions after <b>' + layers.length + '</b> ' + (dil ? 'dilated' : 'contiguous') + ' layers (' + (dil ? 'O(log_k n): log_' + k + ' ' + n + ' ≈ ' + (Math.log(n) / Math.log(k)).toFixed(1) : 'O(n/k): (n − 1)/(k − 1) = ' + ((n - 1) / (k - 1)).toFixed(1)) + '). One self-attention layer connects every pair: 1 layer [Table 1].' + (layers.length > rows ? ' (Only the first ' + rows + ' layers are drawn.)' : '');
    }
    draw();
  };

  // Ch. 14: self-attention arcs from a clicked word (hand-set weights, an illustration)
  W.selfIdea = function (host) {
    Book.head(host, 'Every word looks at every word', 'Click a word. Arcs show how much attention it pays to each word of the same sentence (thicker = more). These weights are set by hand to illustrate the idea; Chapter 51 shows what the toy’s trained heads really do.');
    const words = ['the', 'animal', 'didn’t', 'cross', 'the', 'street', 'because', 'it', 'was', 'too', 'tired'];
    const links = { 7: { 1: 5, 10: 1.6, 7: 1 }, 10: { 7: 3, 1: 2.5, 8: 1.5 }, 3: { 1: 2.5, 5: 2.8, 2: 1.5 }, 1: { 0: 2, 3: 1.8, 10: 1.5 }, 5: { 4: 2, 3: 2.4 }, 2: { 3: 3, 1: 1 } };
    let cur = 7;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host);
    function weights(i) { const lk = links[i] || {}; return TF.softmax(words.map(function (_, j) { return (lk[j] || 0) + (j === i ? 0.8 : 0); })); }
    function draw() {
      box.innerHTML = ''; ctr.innerHTML = '';
      const cw = 66, w = words.length * cw + 20, svg = U.svg(box, w, 170, 560), a = weights(cur);
      words.forEach(function (wd, j) {
        const x = 10 + j * cw + cw / 2;
        const t = U.text(svg, x, 150, wd, { s: 13, b: j === cur, c: j === cur ? C.orange : null }); t.style.cursor = 'pointer'; t.addEventListener('click', function () { cur = j; draw(); });
        if (j !== cur && a[j] > 0.015) { const x0 = 10 + cur * cw + cw / 2, h = 18 + Math.abs(j - cur) * 11; Book.svg('path', { d: 'M' + x0 + ',132 C' + x0 + ',' + (132 - h) + ' ' + x + ',' + (132 - h) + ' ' + x + ',132', fill: 'none', stroke: C.orange, 'stroke-width': 0.5 + 12 * a[j], opacity: 0.75 }, svg); }
      });
      words.forEach(function (wd, j) { Book.button(ctr, wd, function () { cur = j; draw(); }, j === cur ? 'primary' : ''); });
      const top = a.map(function (v, j) { return [v, j]; }).sort(function (x, y) { return y[0] - x[0]; }).slice(0, 3);
      out.innerHTML = '“' + words[cur] + '” attends most to: ' + top.map(function (t) { return '“' + words[t[1]] + '” ' + (100 * t[0]).toFixed(0) + '%'; }).join(', ') + '. Its new vector will be that weighted mix of all ' + words.length + ' word vectors (illustrative weights).';
    }
    draw();
  };
})();
