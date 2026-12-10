/* Part III widgets (before BERT): elmoConcat, featVsFine, leftOnly, seeItself, fig3. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, S = function (t, a, p) { return Book.svg(t, a, p); };

  // Ch. 18: ELMo = [left-to-right state ; right-to-left state]
  W.elmoConcat = function (host) {
    Book.head(host, 'ELMo: two one-way readers, glued together', 'Click a word. Red arrows: the left-to-right LSTM, which has read everything up to that word. Blue arrows: the right-to-left LSTM, which has read everything from the end back to it. The word’s ELMo vector is the two states side by side; nowhere inside do the two sides mix.');
    const words = ['ann', 'feeds', 'the', 'cat', 'fish', '.'], n = words.length;
    let k = 1;
    const box = el('div', null, host), note = U.out(host);
    function draw() {
      box.innerHTML = ''; const w = 560, h = 250, dx = w / n, svg = U.svg(box, w, h, 420);
      words.forEach(function (t, i) {
        const x = dx * i + dx / 2;
        U.text(svg, x, h - 8, t, { s: 13, b: i === k });
        const f = U.box(svg, x - 22, 150, 44, 26, { t: '→', fill: i <= k ? U.rgba(C.red, 0.18) : 'var(--panel)', stroke: i <= k ? C.red : 'var(--line)' });
        const b = U.box(svg, x - 22, 100, 44, 26, { t: '←', fill: i >= k ? U.rgba(C.blue, 0.18) : 'var(--panel)', stroke: i >= k ? C.blue : 'var(--line)' });
        U.arrow(svg, x, h - 26, x, 178, { color: 'var(--muted)', w: 1 });
        if (i < n - 1) U.arrow(svg, x + 22, 163, x + dx - 22, 163, { color: i < k ? C.red : 'var(--line)' });
        if (i > 0) U.arrow(svg, x - 22, 113, x - dx + 22, 113, { color: i > k ? C.blue : 'var(--line)' });
        [f, b].forEach(function (r) { r.style.cursor = 'pointer'; r.addEventListener('click', function () { k = i; draw(); }); });
      });
      const x = dx * k + dx / 2;
      U.box(svg, x - 50, 22, 100, 30, { t: '[ → ; ← ]', fill: 'var(--accent-soft)', stroke: 'var(--accent)', b: true });
      U.arrow(svg, x - 10, 150, x - 18, 54, { color: C.red }); U.arrow(svg, x + 10, 100, x + 18, 54, { color: C.blue });
      svg.querySelectorAll('text').forEach(function (t, i) { if (i < n * 3) t.style.cursor = 'pointer'; });
      note.innerHTML = 'ELMo vector of “' + words[k] + '”: left half from “' + words.slice(0, k + 1).join(' ') + '”, right half from “' + words.slice(k).join(' ') + '”. Each half saw only one side. (The real ELMo uses 2 LSTM layers per direction and a learned weighted sum of layers.)';
    }
    host.addEventListener('click', function (e) { const t = e.target; if (t.tagName === 'text' && words.indexOf(t.textContent) >= 0) { k = words.indexOf(t.textContent); draw(); } });
    draw();
  };

  // Ch. 19: what is trained in each approach
  W.featVsFine = function (host) {
    Book.head(host, 'Feature-based or fine-tuning: what gets trained on the task?', 'Switch approach. Grey parts are frozen during the task; coloured parts are trained on the task’s labelled data. Counts are for BERT-Base and a 3-label task such as MNLI.');
    let mode = 'fine';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'approach:', [{ value: 'fine', label: 'fine-tuning (GPT, BERT)' }, { value: 'feat', label: 'feature-based (ELMo; BERT in §5.3)' }], mode, function (v) { mode = v; draw(); });
    // 2-layer BiLSTM, 768 units per direction, on 768-number inputs: 4·(h·(d_in + h) + h) per direction per layer
    const lstm = function (din, h) { return 4 * (h * (din + h) + h); }, bil = 2 * lstm(768, 768) + 2 * lstm(1536, 768);
    function draw() {
      box.innerHTML = ''; const svg = U.svg(box, 560, 230, 400), fine = mode === 'fine';
      U.box(svg, 40, 120, 220, 70, { t: 'pre-trained BERT (110M)', fill: fine ? U.rgba(C.orange, 0.25) : 'var(--panel)', stroke: fine ? C.orange : 'var(--line)', b: true });
      if (fine) { U.box(svg, 100, 40, 100, 34, { t: 'W: 3 × 768', fill: U.rgba(C.green, 0.25), stroke: C.green }); U.arrow(svg, 150, 120, 150, 76); }
      else {
        U.box(svg, 330, 110, 190, 50, { t: '2-layer BiLSTM (task model)', fill: U.rgba(C.green, 0.25), stroke: C.green });
        U.box(svg, 375, 30, 100, 34, { t: 'classifier', fill: U.rgba(C.green, 0.25), stroke: C.green });
        U.arrow(svg, 262, 150, 328, 140, { color: 'var(--muted)' }); U.text(svg, 295, 132, 'features', { s: 11 }); U.arrow(svg, 425, 110, 425, 66);
      }
      U.text(svg, 150, 215, fine ? 'everything trained end to end' : 'frozen: run once, store the vectors', { s: 12 });
      note.innerHTML = fine ? 'Trained on the task: all 109,482,240 BERT parameters + 2,304 new weights (and 3 biases). Designed by hand for the task: almost nothing.' : 'Trained on the task: the task model only. If, as an illustration, the BiLSTM has 768 units per direction on 768-number inputs, that is ' + U.int(bil) + ' parameters, all learned from scratch, plus the classifier; BERT’s 110M are frozen. Designed by hand: the whole task model. Benefit: BERT runs once per example, not once per training step (§5.3).';
    }
    draw();
  };

  // Ch. 20: left-only vs both sides, on the two stored toys
  W.leftOnly = function (host) {
    Book.head(host, 'Fill the blank: left context only, or both sides?', 'Two toys pre-trained on the same Tiny World text. Left: the left-to-right model (GPT-style) predicts the blank from the words before it. Right: the toy BERT sees both sides. Pick a sentence whose clue sits after the blank.');
    const ex = ['the [MASK] barks . it eats the bone .', 'the [MASK] eats the seed .', 'ann feeds the [MASK] . it can swim .', '[MASK] was upset because the film was awful .', 'the cat sleeps in the [MASK] .'];
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { style: 'display:flex;flex-wrap:wrap;gap:10px' }, host), note = U.out(host);
    const pk = TB.picker(ctr, ex, ex[0], draw, 'sentence:');
    function draw(text) {
      out.innerHTML = ''; const x = TB.parse(text), pos = TB.masks(x);
      if (TB.err(note, x.toks.filter(function (t) { return t !== '[MASK]'; }))) return;
      if (pos.length !== 1) { note.innerHTML = '⚠ Put exactly one [MASK] in the sentence.'; return; }
      const i = pos[0], ltr = TB.model('ltr'), pl = ltr.fillMask(x.ids.slice(0, i), x.segs.slice(0, i), [i - 1])[0], pb = TB.fill(TB.model('base'), x)[0];
      const a = TU.topBars(out, pl, 5, 'left-to-right toy sees: <code>' + U.esc(x.toks.slice(0, i).join(' ')) + '</code>');
      const b = TU.topBars(out, pb, 5, 'toy BERT sees: <code>' + U.esc(x.toks.join(' ')) + '</code>');
      note.innerHTML = 'Left-only best guess: <b>' + U.esc(a[0].t) + '</b> (' + U.pct(a[0].p) + '); both sides: <b>' + U.esc(b[0].t) + '</b> (' + U.pct(b[0].p) + '). Where the clue comes after the blank, the left-only model can only guess what usually comes next. Toy models.';
    }
    pk.go();
  };

  // Ch. 21: information flow — does token i reach output i?
  W.seeItself = function (host) {
    Book.head(host, 'How a word “sees itself” in two layers', 'A 2-layer network over 5 tokens. Pick a target position and a training set-up. Orange paths carry information from the target’s own input token to its output in layer 2. If any path exists, predicting the target is trivial.');
    let mode = 'bi', k = 2; const n = 5;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'set-up:', [{ value: 'bi', label: 'bidirectional LM, only i → i blocked' }, { value: 'ltr', label: 'left-to-right LM (predict i from 1…i−1)' }, { value: 'mlm', label: 'masked LM (input i replaced by [MASK])' }], mode, function (v) { mode = v; draw(); });
    Book.slider(ctr, 'output position:', 1, n, 1, k + 1, function (v) { k = v - 1; draw(); });
    function draw() {
      box.innerHTML = ''; const w = 520, h = 250, dx = w / n, ys = [220, 135, 50], svg = U.svg(box, w, h, 360);
      const X = function (i) { return dx * i + dx / 2; };
      // the target token comes from input src and is predicted at output out
      const src = mode === 'ltr' ? k + 1 : k, out = k;
      const edge = function (i, j) { return mode === 'bi' ? !(i === j && j === src) : mode === 'ltr' ? i <= j : true; };
      const reach = [[], [], []]; for (let i = 0; i < n; i++) reach[0][i] = i === src && mode !== 'mlm';
      for (let l = 1; l <= 2; l++) for (let j = 0; j < n; j++) { reach[l][j] = false; for (let i = 0; i < n; i++) if (reach[l - 1][i] && edge(i, j)) reach[l][j] = true; }
      for (let l = 1; l <= 2; l++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (edge(i, j)) { const hot = reach[l - 1][i] && reach[l][j] && (l < 2 || j === out); S('line', { x1: X(i), y1: ys[l - 1] - 10, x2: X(j), y2: ys[l] + 10, stroke: hot ? C.orange : 'var(--line)', 'stroke-width': hot ? 2.2 : 0.7 }, svg); }
      for (let l = 0; l <= 2; l++) for (let i = 0; i < n; i++) S('circle', { cx: X(i), cy: ys[l], r: 10, fill: reach[l][i] ? U.rgba(C.orange, 0.5) : 'var(--panel)', stroke: i === out && l === 2 ? C.red : 'var(--muted)', 'stroke-width': i === out && l === 2 ? 2.5 : 1 }, svg);
      for (let i = 0; i < n; i++) U.text(svg, X(i), h - 4, mode === 'mlm' && i === src ? '[MASK]' : 'x' + (i + 1), { s: 12, b: i === src });
      U.text(svg, X(out), 30, src < n ? 'predict x' + (src + 1) + ' here' : 'nothing to predict', { s: 11, c: C.red });
      const leak = src < n && reach[2][out];
      note.innerHTML = leak ? '⚠ Leak: x' + (src + 1) + ' reaches the output that must predict it through a neighbour (layer 1: a neighbour reads x' + (src + 1) + '; layer 2: position ' + (out + 1) + ' reads that neighbour). The model could simply copy the answer.' : mode === 'ltr' ? 'No leak: output ' + (out + 1) + ' predicts the next token x' + (out + 2 > n ? '?' : out + 2) + ' and reads only x1…x' + (out + 1) + '. Safe, but the right side is never used.' : 'No leak: the answer is not in the input at all, so every token may attend everywhere, in both layers. This is BERT’s masked LM.';
    }
    draw();
  };

  // Ch. 22: Figure 3, interactive
  W.fig3 = function (host) {
    Book.head(host, 'Figure 3: BERT, OpenAI GPT and ELMo', 'Pick a model and click one of the outputs T₁…T₅ on top. Highlighted units and arrows are everything that output depends on. (After the paper’s Figure 3, redrawn.)');
    let model = 'bert', k = 1; const n = 5;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'model:', [{ value: 'bert', label: 'BERT (bidirectional Transformer)' }, { value: 'gpt', label: 'OpenAI GPT (left-to-right Transformer)' }, { value: 'elmo', label: 'ELMo (LTR + RTL LSTMs)' }], model, function (v) { model = v; draw(); });
    function draw() {
      box.innerHTML = ''; const w = 560, h = 270, dx = w / n, svg = U.svg(box, w, h, 420), X = function (i) { return dx * i + dx / 2; }, ys = [235, 165, 95, 30];
      // dependency sets per layer: dep[l][i] true if unit i at layer l influences output k
      const dep = [[], [], [], []], fwd = [[], [], []], bwd = [[], [], []];
      if (model !== 'elmo') {
        for (let i = 0; i < n; i++) dep[3][i] = i === k;
        for (let l = 2; l >= 0; l--) for (let i = 0; i < n; i++) { dep[l][i] = false; for (let j = 0; j < n; j++) if (dep[l + 1][j] && (model === 'bert' || i <= j)) dep[l][i] = true; }
        for (let l = 0; l < 3; l++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (model === 'bert' || i <= j) { const hot = dep[l][i] && dep[l + 1][j]; S('line', { x1: X(i), y1: ys[l] - 11, x2: X(j), y2: ys[l + 1] + 11, stroke: hot ? 'var(--accent)' : 'var(--line)', 'stroke-width': hot ? 1.8 : 0.6 }, svg); }
        for (let l = 0; l < 4; l++) for (let i = 0; i < n; i++) { const r = U.box(svg, X(i) - 22, ys[l] - 11, 44, 22, { t: l === 0 ? 'E' + (i + 1) : l === 3 ? 'T' + (i + 1) : 'Trm', fill: dep[l][i] ? 'var(--accent-soft)' : 'var(--panel)', stroke: dep[l][i] ? 'var(--accent)' : 'var(--line)', s: 11 }); if (l === 3) { r.style.cursor = 'pointer'; (function (i) { r.addEventListener('click', function () { k = i; draw(); }); })(i); } }
      } else {
        // forward LSTM chain (2 layers) and backward chain; output k = concat of fwd top at k and bwd top at k
        for (let l = 0; l < 3; l++) for (let i = 0; i < n; i++) { fwd[l][i] = i <= k; bwd[l][i] = i >= k; }
        const yF = [235, 175, 125], yB = [235, 85, 135];
        for (let l = 1; l < 3; l++) for (let i = 0; i < n; i++) {
          const xf = X(i) - 18, xb = X(i) + 18;
          if (i < n - 1) { S('line', { x1: xf + 14, y1: [0, 175, 125][l], x2: X(i + 1) - 32, y2: [0, 175, 125][l], stroke: fwd[l][i] && i < k ? C.red : 'var(--line)', 'stroke-width': 1.4 }, svg); }
          if (i > 0) { S('line', { x1: xb - 14, y1: [0, 85, 135][l] === 135 ? 155 : 105, x2: X(i - 1) + 32, y2: [0, 85, 135][l] === 135 ? 155 : 105, stroke: bwd[l][i] && i > k ? C.blue : 'var(--line)', 'stroke-width': 1.4 }, svg); }
        }
        for (let i = 0; i < n; i++) {
          U.box(svg, X(i) - 32, 165, 28, 20, { t: 'L', fill: fwd[1][i] ? U.rgba(C.red, 0.2) : 'var(--panel)', stroke: fwd[1][i] ? C.red : 'var(--line)', s: 10 });
          U.box(svg, X(i) - 32, 115, 28, 20, { t: 'L', fill: fwd[2][i] ? U.rgba(C.red, 0.2) : 'var(--panel)', stroke: fwd[2][i] ? C.red : 'var(--line)', s: 10 });
          U.box(svg, X(i) + 4, 145, 28, 20, { t: 'L', fill: bwd[1][i] ? U.rgba(C.blue, 0.2) : 'var(--panel)', stroke: bwd[1][i] ? C.blue : 'var(--line)', s: 10 });
          U.box(svg, X(i) + 4, 95, 28, 20, { t: 'L', fill: bwd[2][i] ? U.rgba(C.blue, 0.2) : 'var(--panel)', stroke: bwd[2][i] ? C.blue : 'var(--line)', s: 10 });
          U.box(svg, X(i) - 22, 224, 44, 22, { t: 'E' + (i + 1), fill: 'var(--accent-soft)', stroke: 'var(--accent)', s: 11 });
          const r = U.box(svg, X(i) - 22, 19, 44, 22, { t: 'T' + (i + 1), fill: i === k ? 'var(--accent-soft)' : 'var(--panel)', stroke: i === k ? 'var(--accent)' : 'var(--line)', s: 11 });
          r.style.cursor = 'pointer'; (function (i) { r.addEventListener('click', function () { k = i; draw(); }); })(i);
        }
        U.arrow(svg, X(k) - 18, 115, X(k) - 6, 43, { color: C.red }); U.arrow(svg, X(k) + 18, 95, X(k) + 6, 43, { color: C.blue });
      }
      note.innerHTML = model === 'bert' ? 'T' + (k + 1) + ' depends on every input, through every layer: jointly conditioned on left and right context.' : model === 'gpt' ? 'T' + (k + 1) + ' depends only on E1…E' + (k + 1) + ': left context only.' : 'T' + (k + 1) + ' = [left-to-right state ; right-to-left state]: the red half saw E1…E' + (k + 1) + ', the blue half saw E' + (k + 1) + '…E5, but no layer combines both sides.';
    }
    draw();
  };
})();
