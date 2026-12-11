/* Part I widgets: twoPrompts, heroCompare, tokenizer, lossLab, nextToken, greedyLab, fewShotBuilder, solveRate.
   Refreshers r_vectors, r_neuron, r_softmax, r_descent, r_trainNet come from ../shared/widgets/refreshers.js. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;
  const need = function (host) { if (GC.has()) return true; U.note(host, 'The stored toy models are missing.'); return false; };

  // Ch. 1: the paper's Figure 1, as a step-through (text quoted from the paper's Figure 1)
  W.twoPrompts = function (host) {
    Book.head(host, 'Figure 1 of the paper: the same question, two prompts', 'Both prompts hold one solved example and then the cafeteria question. Only the example’s answer differs. Step through what the model wrote (PaLM-style output quoted from the paper’s Figure 1).');
    const ex = 'Q: Roger has 5 tennis balls. He buys 2 more cans of tennis balls. Each can has 3 tennis balls. How many tennis balls does he have now?';
    const q = 'Q: The cafeteria had 23 apples. If they used 20 to make lunch and bought 6 more, how many apples do they have?';
    const A = { std: ['A: The answer is 11.', ['A: The answer is 27.']], cot: ['A: Roger started with 5 balls. 2 cans of 3 tennis balls each is 6 tennis balls. 5 + 6 = 11. The answer is 11.', ['A: The cafeteria had 23 apples originally.', 'They used 20 to make lunch.', 'So they had 23 - 20 = 3.', 'They bought 6 more apples, so they have 3 + 6 = 9.', 'The answer is 9.']] };
    let style = 'cot', step = 99;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'prompt:', [{ value: 'std', label: 'standard prompting' }, { value: 'cot', label: 'chain-of-thought prompting' }], style, function (v) { style = v; step = 99; draw(); });
    Book.button(ctr, 'Step', function () { step = step >= A[style][1].length ? 1 : step + 1; draw(); });
    function draw() {
      box.innerHTML = ''; const a = A[style], n = Math.min(step, a[1].length);
      el('div', { class: 'mono', style: 'background:var(--panel);padding:8px;border-radius:6px;margin:4px 0', html: '<b>Model input</b><br>' + ex + '<br><span style="color:' + C.green + '">' + a[0] + '</span><br><br>' + q }, box);
      el('div', { class: 'mono', style: 'background:' + U.rgba(C.orange, 0.12) + ';padding:8px;border-radius:6px;margin:4px 0', html: '<b>Model output</b><br>' + a[1].slice(0, n).join(' ') }, box);
      const words = a[1].join(' ').split(/\s+/).length;
      note.innerHTML = style === 'std' ? 'The model answers straight away and is wrong: 23 − 20 + 6 = 9, not 27. Its answer is ' + words + ' words long.' : 'Sentence ' + n + ' of ' + a[1].length + '. The model wrote ' + words + ' words in total, each one more step it can build on, and reached 9, the right answer.';
    }
    draw();
  };

  // Ch. 1: the toy, standard vs chain of thought on the same question
  W.heroCompare = function (host) {
    Book.head(host, 'Try it on this book’s toy model', 'A tiny language model trained in this book’s made-up Step World. It is given eight solved examples, then a new question. Pick a question length and compare the two prompt styles. Every number here is toy.');
    if (!need(host)) return;
    let k = 4, seed = 3;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'steps in the question', 1, 6, 1, k, function (v) { k = v; draw(); });
    Book.button(ctr, 'New question', function () { seed++; draw(); });
    function draw() {
      box.innerHTML = ''; const m = GC.model(), q = GC.random(seed * 101 + k, k), truth = q.vals[q.vals.length - 1];
      ['std', 'cot'].forEach(function (st) {
        const r = GC.ask(m, q, st), ok = r.answer === truth;
        el('div', { style: 'font:600 13px var(--font-ui);margin-top:6px', text: (st === 'std' ? 'Standard prompt' : 'Chain-of-thought prompt') + ' → ' + (r.answer == null ? 'no answer' : r.answer) + (ok ? ' ✓' : ' ✗') }, box);
        GC.chips(box, SW.question(q).concat(r.words), { from: SW.question(q).length });
      });
      note.innerHTML = 'The question: start at ' + q.start + ', then ' + q.ops.join(', ') + '. The right answer is <b>' + truth + '</b> (' + q.vals.join(' → ') + '). Orange chips are what ' + GC.label(GC.MAIN) + ' wrote. Overall accuracies over 400 questions are in Part IV.';
    }
    draw();
  };

  // Ch. 2: the toy tokenizer
  W.tokenizer = function (host) {
    Book.head(host, 'Turn a Step World line into token ids', 'Type a problem (a start number 0–19, then steps such as +4, -3, x2, /2). The widget writes it in a prompt style and shows every token with its id in the 50-token vocabulary.');
    let text = '3 +4 x2 -5', style = 'cot';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    const inp = el('input', { type: 'text', value: text, style: 'width:14em;font-family:var(--font-mono)' }, ctr);
    inp.addEventListener('input', function () { text = inp.value; draw(); });
    GC.styleSel(ctr, style, function (v) { style = v; draw(); });
    function draw() {
      box.innerHTML = ''; const p = SW.read(text); if (typeof p === 'string') { GC.bad(note, p); return; }
      const w = SW.item(p, style), ids = SW.ids(w);
      GC.chips(box, w, { title: function (i) { return 'id ' + ids[i]; } });
      el('div', { class: 'mono', style: 'font-size:12.5px;color:var(--muted)', text: 'ids: ' + ids.join(' ') }, box);
      note.innerHTML = w.length + ' tokens in the style “' + SW.NAMES[style] + '”. Ids 0–9 are marks, 10–29 the numbers 0–19 (number n has id n + 10), 30–49 the steps. The model only ever sees the id list.';
    }
    draw();
  };

  // Ch. 6: cross-entropy on a real toy prediction
  W.lossLab = function (host) {
    Book.head(host, 'The loss of a real prediction', 'Drag the probability the model gives the right next token, or let the stored toy predict the tokens of a worked line and see its loss at every position.');
    let p = 0.5, seed = 1;
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), box = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'probability of the right token', 0.01, 1, 0.01, p, function (v) { p = v; draw(); }, function (v) { return v.toFixed(2); });
    Book.button(ctr, 'New toy line', function () { seed++; draw(); });
    function draw() {
      const curve = []; for (let x = 0.01; x <= 1.0001; x += 0.01) curve.push([x, -Math.log(x)]);
      U.lines(chart, [{ name: 'loss = −ln p', color: C.red, points: curve }, { name: 'your p', color: C.orange, points: [[p, -Math.log(p)]], marker: 'circle', r: 5 }], { height: 170, xmin: 0, xmax: 1, ymin: 0, ymax: 5, xticks: [0, 0.25, 0.5, 0.75, 1], yticks: 5, ydec: 0, xlabel: 'probability given to the right token', ylabel: 'loss' });
      box.innerHTML = '';
      if (GC.has()) {
        const m = GC.model(), q = GC.random(seed, 3), w = ['|'].concat(SW.item(q, 'cot')), ids = SW.ids(w), pr = m.probs(ids), L = [];
        for (let i = 1; i < ids.length; i++) L.push(-Math.log(pr[i - 1][ids[i]]));
        const hi = {}; L.forEach(function (l, i) { hi[i + 1] = U.rgba(C.red, Math.min(0.6, l / 5)); });
        GC.chips(box, w, { hi: hi, title: function (i) { return i ? 'loss ' + U.f(L[i - 1], 2) : 'start'; } });
        const qn = SW.question(q).length, qL = L.slice(0, qn).reduce(function (a, b) { return a + b; }, 0) / qn, aL = L.slice(qn).reduce(function (a, b) { return a + b; }, 0) / (L.length - qn);
        note.innerHTML = 'At p = ' + p.toFixed(2) + ' the loss is ' + U.f(-Math.log(p), 3) + '. On the toy line (redder = larger loss; hover for values): average loss on the question tokens ' + U.f(qL, 2) + ', on the worked answer ' + U.f(aL, 2) + '. Questions are random, so they cannot be predicted; the worked steps can.';
      } else note.innerHTML = 'At p = ' + p.toFixed(2) + ' the loss is ' + U.f(-Math.log(p), 3) + '.';
    }
    draw();
  };

  // Ch. 8: next-token probabilities of the toy
  W.nextToken = function (host) {
    Book.head(host, 'What does the toy think comes next?', 'Click any chip of a worked toy line. The bars show the stored toy’s probabilities for the next token, given everything up to and including that chip.');
    if (!need(host)) return;
    let seed = 2, pos = -1;
    const ctr = el('div', { class: 'controls' }, host), chips = el('div', null, host), bars = el('div', null, host), note = U.out(host);
    Book.button(ctr, 'New line', function () { seed++; pos = -1; draw(); });
    function draw() {
      const m = GC.model(), q = GC.random(seed * 7, 3), w = ['|'].concat(SW.item(q, 'cot')), ids = SW.ids(w), pr = m.probs(ids);
      if (pos < 0) pos = w.indexOf('=');
      chips.innerHTML = ''; const hi = {}; hi[pos] = U.rgba(C.orange, 0.35); GC.chips(chips, w, { hi: hi, on: function (i) { pos = i; draw(); } });
      const pp = pr[pos], ord = pp.map(function (_, i) { return i; }).sort(function (a, b) { return pp[b] - pp[a]; }).slice(0, 6), nxt = pos + 1 < ids.length ? ids[pos + 1] : null;
      U.hbars(bars, ord.map(function (i) { return { label: '“' + SW.VOCAB[i] + '”', value: pp[i], color: i === nxt ? C.green : 'var(--accent)', note: U.pct(pp[i], 1) + (i === nxt ? ' ← really next' : '') }; }), { min: 0, max: 1, lw: 80 });
      note.innerHTML = 'After “' + w.slice(Math.max(0, pos - 3), pos + 1).join(' ') + '”: the top guess is “' + SW.VOCAB[ord[0]] + '” at ' + U.pct(pp[ord[0]], 1) + '. ' + (nxt != null ? (ord[0] === nxt ? 'That is what really comes next.' : 'The real next token “' + SW.VOCAB[nxt] + '” gets ' + U.pct(pp[nxt], 1) + '.') : '') + ' Right after “=” the toy has to do one step of arithmetic.';
    }
    draw();
  };

  // Ch. 9: greedy decoding, token by token
  W.greedyLab = function (host) {
    Book.head(host, 'Greedy decoding, one token at a time', 'The stored toy continues a chain-of-thought prompt. Each press of Step takes the most probable token, appends it, and asks again. The bars are the probabilities at the current step.');
    if (!need(host)) return;
    let seed = 5, k = 3, out = [], probs = null;
    const ctr = el('div', { class: 'controls' }, host), chips = el('div', null, host), bars = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'steps in the question', 1, 5, 1, k, function (v) { k = v; reset(); });
    Book.button(ctr, 'Step', function () { step(); draw(); });
    Book.button(ctr, 'Finish', function () { for (let i = 0; i < 40 && !done(); i++) step(); draw(); });
    Book.button(ctr, 'New question', function () { seed++; reset(); });
    let q, prompt;
    function reset() { q = GC.random(seed * 13 + k, k); prompt = SW.prompt(GC.fixed(), 'cot', q); out = []; probs = null; draw(); }
    function done() { const n = out.length; return n >= 3 && out[n - 1] === '.' && out[n - 3] === 'so'; }
    function step() { if (done()) return; const m = GC.model(); probs = m.next(SW.ids(prompt.concat(out))); out.push(SW.VOCAB[GP.argmax(probs)]); }
    function draw() {
      chips.innerHTML = ''; GC.chips(chips, SW.question(q).concat(out), { from: SW.question(q).length });
      if (probs) { const ord = probs.map(function (_, i) { return i; }).sort(function (a, b) { return probs[b] - probs[a]; }).slice(0, 5); U.hbars(bars, ord.map(function (i, j) { return { label: '“' + SW.VOCAB[i] + '”', value: probs[i], color: j ? 'var(--muted)' : C.orange, note: U.pct(probs[i], 1) }; }), { min: 0, max: 1, lw: 80 }); } else bars.innerHTML = '';
      const ans = SW.parse(out), truth = q.vals[q.vals.length - 1];
      note.innerHTML = 'Question: ' + q.start + ' ' + q.ops.join(' ') + ' (answer ' + truth + '). ' + out.length + ' tokens written. ' + (done() ? 'Done: the toy answered ' + ans + (ans === truth ? ' ✓.' : ' ✗.') : probs ? 'Greedy took “' + out[out.length - 1] + '”, the tallest bar.' : 'Press Step.') + ' The prompt before the question holds the eight fixed exemplars.';
    }
    reset();
  };

  // Ch. 10: build a few-shot prompt from the fixed exemplars
  W.fewShotBuilder = function (host) {
    Book.head(host, 'Build a few-shot prompt', 'Choose how many of the eight fixed exemplars to include and in which style. The widget shows the prompt the toy reads, its length in tokens, and the toy’s answer.');
    if (!need(host)) return;
    let K = 4, style = 'cot', seed = 9;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'exemplars K', 0, 8, 1, K, function (v) { K = v; draw(); });
    GC.styleSel(ctr, style, function (v) { style = v; draw(); }, ['std', 'cot']);
    Book.button(ctr, 'New question', function () { seed++; draw(); });
    function draw() {
      box.innerHTML = ''; const ex = GC.fixed().slice(0, K), q = GC.random(seed, 3), r = GC.ask(GC.model(), q, style, ex);
      GC.chips(box, r.prompt.concat(r.words), { from: r.prompt.length });
      const truth = q.vals[q.vals.length - 1];
      note.innerHTML = 'Prompt: ' + r.prompt.length + ' tokens (' + K + ' exemplar' + (K === 1 ? '' : 's') + ' + the question). The toy answered ' + (r.answer == null ? 'nothing parsable' : r.answer) + '; the right answer is ' + truth + (r.answer === truth ? ' ✓' : ' ✗') + '. ' + (K === 0 ? 'With no exemplars the toy has no cue which style to use.' : '');
    }
    draw();
  };

  // Ch. 12: solve rate and parsing
  W.solveRate = function (host) {
    Book.head(host, 'Score ten toy answers yourself', 'Ten toy questions are answered with chain-of-thought prompting. The scorer only reads the number after “so”. Pick a size and see which ones count.');
    if (!need(host)) return;
    let seed = 1, n = GC.MAIN;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    GC.sizeSel(ctr, n, function (v) { n = v; draw(); });
    Book.button(ctr, 'Ten new questions', function () { seed++; draw(); });
    function draw() {
      box.innerHTML = ''; let ok = 0, rightChain = 0; const m = GC.model(n), rs = [];
      for (let i = 0; i < 10; i++) {
        const q = GC.random(seed * 1000 + i, 2 + i % 3), r = GC.ask(m, q, 'cot'), truth = q.vals[q.vals.length - 1], gold = SW.answer(q, 'cot').join(' ');
        const good = r.answer === truth, chainOk = r.words.join(' ') === gold; ok += good; rightChain += good && chainOk;
        rs.push([q.start + ' ' + q.ops.join(' '), '<span class="mono">' + U.esc(r.words.join(' ')) + '</span>', r.answer == null ? '—' : r.answer, truth, good ? '✓' : '✗']);
      }
      U.table(box, ['question', 'toy output', 'parsed', 'right', ''], rs);
      note.innerHTML = 'Solve rate on these ten: <b>' + ok + '/10 = ' + ok * 10 + '%</b>. Of the right answers, ' + rightChain + ' have a chain identical to the reference chain. With only ten questions one answer is worth 10 points; Part V uses 400 per cell.';
    }
    draw();
  };
})();
