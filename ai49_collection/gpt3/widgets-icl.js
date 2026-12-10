/* Part IV widgets (in-context learning). Text-only widgets: promptBuilder, choiceScore, beamSearch.
   Toy widgets (stored Code World GPT): twoLoops and the rest, further below. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU;

  // ---------- Ch. 28: the paper's Figure 2.1 example in four settings ----------
  const TASKS = {
    fr: { desc: 'Translate English to French:', ex: [['sea otter', 'loutre de mer'], ['peppermint', 'menthe poivrée'], ['plush girafe', 'girafe peluche']], q: 'cheese', src: 'Fig. 2.1' },
    add: { desc: 'Add the two numbers:', ex: [['5 + 8', '13'], ['7 + 2', '9'], ['1 + 0', '1'], ['3 + 4', '7'], ['5 + 9', '14']], q: '9 + 8', src: 'Fig. 1.1' },
    spell: { desc: 'Correct the spelling:', ex: [['gaot', 'goat'], ['sakne', 'snake'], ['brid', 'bird'], ['fsih', 'fish'], ['dcuk', 'duck']], q: 'cmihp', src: 'Fig. 1.1' }
  };
  const xt = function (mx) { const st = [1, 2, 5].map(function (b) { return b * Math.pow(10, Math.floor(Math.log10(Math.max(mx, 1) / 4))); }).find(function (q) { return mx / q <= 6; }) || mx; const t = []; for (let v = 0; v <= mx + 1e-9; v += st) t.push(v); return t; };
  const PCT = function (v) { return Math.round(v * 100) + '%'; };
  W.promptBuilder = function (host) {
    Book.head(host, 'What the model is given, in each setting', 'Pick a setting and a task. The box shows the exact text the model receives; the model must continue it after the last “=&gt;”. The examples are those printed in the paper’s Figures 2.1 and 1.1 (the instructions for the last two tasks are ours; Figure 1.1 shows no instruction).');
    let set = 'few', task = 'fr', K = 3;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'setting:', [{ value: 'zero', label: 'zero-shot' }, { value: 'one', label: 'one-shot' }, { value: 'few', label: 'few-shot' }, { value: 'ft', label: 'fine-tuning' }], set, function (v) { set = v; draw(); });
    Book.select(ctr, 'task:', [{ value: 'fr', label: 'English → French (Fig. 2.1)' }, { value: 'add', label: 'sums (Fig. 1.1)' }, { value: 'spell', label: 'misspellings (Fig. 1.1)' }], task, function (v) { task = v; draw(); });
    const kS = Book.slider(ctr, 'K (few-shot)', 2, 5, 1, K, function (v) { K = v; draw(); });
    function draw() {
      const t = TASKS[task], k = set === 'zero' || set === 'ft' ? 0 : set === 'one' ? 1 : Math.min(K, t.ex.length);
      const lines = [t.desc].concat(t.ex.slice(0, k).map(function (e) { return e[0] + ' => ' + e[1]; }), [t.q + ' =>']);
      box.innerHTML = '';
      if (set === 'ft') {
        const tr = el('div', { class: 'note' }, box);
        tr.innerHTML = '<b>Before use, training on labelled pairs (weights change):</b><br>' + t.ex.map(function (e, i) { return '<code>' + U.esc(e[0] + ' => ' + e[1]) + '</code> → gradient update ' + (i + 1); }).join('<br>') + '<br>… thousands more pairs in a real fine-tuning run.';
        el('pre', { class: 'mono', text: t.q + ' =>' }, box);
      } else el('pre', { class: 'mono', text: lines.join('\n') }, box);
      const text = set === 'ft' ? t.q + ' =>' : lines.join('\n'), words = text.split(/\s+/).filter(Boolean).length;
      note.innerHTML = '<b>' + { zero: 'Zero-shot', one: 'One-shot', few: 'Few-shot', ft: 'Fine-tuning' }[set] + '</b>: ' + k + ' solved example' + (k === 1 ? '' : 's') + ' in the prompt' + (set === 'ft' ? '; the ' + t.ex.length + ' examples went into the weights by gradient descent, and the prompt holds only the new case (no instruction is needed: the model was trained for this one task)' : ', no weight changes') +
        '. The prompt has ' + words + ' words, about ' + Math.round(words / 0.7) + ' tokens at the paper’s average of 0.7 words per token (our estimate; numbers and rare words take more). It leaves about ' + U.int(2048 - Math.round(words / 0.7)) + ' of the 2,048 tokens unused.';
      kS.parentNode.style.display = set === 'few' ? '' : 'none';
    }
    draw();
  };

  // ---------- Ch. 36: a small character model of our own, used for scoring and decoding ----------
  // A character trigram model with add-k smoothing, trained on these sentences (ours, written for this book).
  const CORPUS = [
    'the cat sat on the mat.', 'the dog sat on the rug.', 'a cat is a small animal.', 'a whale is a large animal.',
    'the sun is a star.', 'the moon is not a star.', 'paris is the capital of france.', 'rome is the capital of italy.',
    'berlin is the capital of germany.', 'madrid is the capital of spain.', 'water is wet.', 'fire is hot.', 'ice is cold.',
    'the sky is blue.', 'grass is green.', 'snow is white.', 'coal is black.', 'a bird can fly.', 'a fish can swim.',
    'a dog can run.', 'a cat can climb.', 'the cat ate the fish.', 'the dog ate the bone.', 'the bird ate the seed.',
    'two and two is four.', 'one and one is two.', 'three and one is four.', 'the answer is yes.', 'the answer is no.',
    'the answer is the cat.', 'the answer is paris.', 'it is a cat.', 'it is a dog.', 'it is a bird.', 'it is the sun.',
    'a lion is a large cat.', 'a lion is a wild animal.', 'a cow is a farm animal.', 'a horse can run fast.',
    'the train is fast.', 'the snail is slow.', 'a mountain is tall.', 'a river is long.', 'the sea is deep.',
    'the capital of france is paris.', 'the capital of italy is rome.', 'the capital of spain is madrid.',
    'the capital of germany is berlin.', 'the largest animal is the whale.', 'the fastest animal is the cheetah.'
  ];
  const ALPHA = 'abcdefghijklmnopqrstuvwxyz .', KS = 0.1;
  const counts = {};
  CORPUS.forEach(function (s) { const t = '^^' + s; for (let i = 2; i < t.length; i++) { const c = t.slice(i - 2, i); (counts[c] = counts[c] || {})[t[i]] = (counts[c][t[i]] || 0) + 1; } });
  // log P(ch | previous two characters)
  function lp(ctx2, ch) { const r = counts[ctx2] || {}; let tot = 0; for (const k in r) tot += r[k]; return Math.log(((r[ch] || 0) + KS) / (tot + KS * ALPHA.length)); }
  function clean(s) { return String(s).toLowerCase().replace(/[^a-z .]/g, '').slice(0, 80); }
  function logp(ctx, cont) { let t = ('^^' + ctx).slice(-2), s = 0; for (const ch of cont) { s += lp(t, ch); t = (t + ch).slice(-2); } return s; }

  W.choiceScore = function (host) {
    Book.head(host, 'Three ways to rank answer choices', 'A toy character model (trigrams, trained here on 50 short sentences of our own) scores each candidate ending of the context. Compare the total log-probability, the per-character average, and the paper’s normalised score. Edit any box (lower-case letters, spaces and full stops).');
    const st = { ctx: 'the capital of france is', opts: [' paris.', ' a cat.', ' the largest animal is the whale.', ' it.'] };
    const ctr = el('div', { class: 'controls' }, host);
    const inC = el('input', { type: 'text', value: st.ctx, 'aria-label': 'context', style: 'width:100%' }, el('label', { text: 'context: ' }, ctr));
    const ins = st.opts.map(function (o, i) { return el('input', { type: 'text', value: o, 'aria-label': 'choice ' + (i + 1), style: 'width:100%' }, el('label', { text: 'choice ' + (i + 1) + ': ' }, ctr)); });
    const box = el('div', null, host), note = U.out(host);
    function draw() {
      const ctx = clean(inC.value), opts = ins.map(function (x) { return clean(x.value); }).filter(function (o) { return o.length; });
      box.innerHTML = '';
      if (!ctx || !opts.length) { GC.bad(note, 'Type a context and at least one choice.'); return; }
      const rows = opts.map(function (o) { const tot = logp(ctx, o), base = logp('answer:', o); return { o: o, tot: tot, per: tot / o.length, norm: tot - base }; });
      const best = function (k) { let b = 0; rows.forEach(function (r, i) { if (r[k] > rows[b][k]) b = i; }); return b; };
      const bt = best('tot'), bp = best('per'), bn = best('norm');
      U.table(box, ['choice', 'characters', 'total log P', 'per character', 'log P(c | context) − log P(c | “answer:”)'], rows.map(function (r, i) {
        const m = function (v, k, b) { return (i === b ? '<b>' : '') + U.f(v, 2) + (i === b ? ' ✓</b>' : ''); };
        return ['<code>' + U.esc(r.o) + '</code>', r.o.length, m(r.tot, 'tot', bt), m(r.per, 'per', bp), m(r.norm, 'norm', bn)];
      }));
      note.innerHTML = 'Winners: total → <code>' + U.esc(rows[bt].o) + '</code>; per character → <code>' + U.esc(rows[bp].o) + '</code>; normalised → <code>' + U.esc(rows[bn].o) + '</code>. ' +
        'The total punishes every extra character (each adds a negative log-probability). The last column is the log of the paper’s ratio P(c | context) / P(c | answer_context): how much the question raises the choice’s probability. Toy model and toy numbers; the paper applies these rules to GPT-3’s token probabilities.';
    }
    inC.addEventListener('input', draw); ins.forEach(function (x) { x.addEventListener('input', draw); });
    draw();
  };

  W.beamSearch = function (host) {
    Book.head(host, 'Greedy decoding versus beam search', 'The same toy character model writes an ending for the context, one character at a time, until it writes a full stop (at most 30 characters). Width 1 is greedy decoding. The paper uses width 4 and α = 0.6.');
    let width = 4, alpha = 0.6, ctx = 'the capital of spain';
    const ctr = el('div', { class: 'controls' }, host);
    const inC = el('input', { type: 'text', value: ctx, 'aria-label': 'context', style: 'width:100%' }, el('label', { text: 'context: ' }, ctr));
    Book.slider(ctr, 'beam width', 1, 6, 1, width, function (v) { width = v; draw(); });
    Book.slider(ctr, 'length penalty α', 0, 1.5, 0.1, alpha, function (v) { alpha = v; draw(); }, function (v) { return v.toFixed(1); });
    const box = el('div', null, host), note = U.out(host);
    const pen = function (n) { return Math.pow((5 + n) / 6, alpha); };
    function search(c) {
      let beams = [{ y: '', s: 0 }]; const done = [], trace = [];
      for (let step = 0; step < 30 && beams.length; step++) {
        const cand = [];
        beams.forEach(function (b) { const t = ('^^' + c + b.y).slice(-2); for (const ch of ALPHA) cand.push({ y: b.y + ch, s: b.s + lp(t, ch) }); });
        cand.sort(function (a, b) { return b.s - a.s; });
        beams = [];
        for (const x of cand) { if (beams.length >= width) break; if (x.y.slice(-1) === '.') done.push(x); else beams.push(x); }
        // stop when no live beam can still beat the best finished answer even with the most favourable penalty
        if (done.length >= width) beams = [];
        if (step < 8) trace.push(beams.map(function (b) { return b.y; }));
      }
      done.forEach(function (d) { d.score = d.s / pen(d.y.length); });
      done.sort(function (a, b) { return b.score - a.score; });
      return { done: done.slice(0, 6), trace: trace };
    }
    function draw() {
      const c = clean(inC.value); box.innerHTML = '';
      if (!c) { GC.bad(note, 'Type a context (lower-case letters and spaces).'); return; }
      const r = search(c);
      U.table(box, ['step'].concat(r.trace.map(function (_, i) { return i + 1; })), [['kept'].concat(r.trace.map(function (bs) { return bs.map(function (y) { return '<code>' + U.esc(y) + '</code>'; }).join('<br>'); }))]);
      if (!r.done.length) { note.innerHTML = 'No candidate reached a full stop within 30 characters.'; return; }
      U.table(box, ['finished answer', 'characters', 'log P', 'penalty ((5+n)/6)^α', 'score = log P ÷ penalty'], r.done.map(function (d, i) { return [(i ? '' : '<b>') + '<code>' + U.esc(d.y) + '</code>' + (i ? '' : '</b>'), d.y.length, U.f(d.s, 2), U.f(pen(d.y.length), 2), (i ? '' : '<b>') + U.f(d.score, 2) + (i ? '' : '</b>')]; }));
      note.innerHTML = 'Chosen: <code>' + U.esc(c + r.done[0].y) + '</code>. ' + (width === 1 ? 'Width 1 keeps only the best partial answer at every step: greedy decoding.' : 'Width ' + width + ' keeps the ' + width + ' best partial answers at every step, so an answer whose first character was not the single best can still win.') +
        ' With α = 0 the raw log-probability decides and short answers are favoured; larger α divides long answers’ scores by more. Toy model, toy numbers.';
    }
    inC.addEventListener('input', draw);
    draw();
  };

  // ---------- Ch. 27: pre-train a fresh toy GPT live ----------
  W.toyTrain = function (host) {
    Book.head(host, 'Pre-train a toy GPT, live', 'A fresh 2-block GPT (width 32, 4 heads) reads Code World documents and takes an Adam step after every batch, with the paper’s optimiser settings, warm-up and cosine decay. The curves show the loss and the share of answers it gets right on new documents of three kinds.');
    let lr = 0.003, B = 4, docs = 20000, h = null, m, opt, rnd, step, steps, hist, lrs;
    const ctr = el('div', { class: 'controls' }, host);
    Book.slider(ctr, 'peak learning rate', 0.0005, 0.006, 0.0005, lr, function (v) { lr = v; }, function (v) { return v.toFixed(4); });
    Book.select(ctr, 'documents to read:', [{ value: '5000', label: '5,000' }, { value: '20000', label: '20,000' }, { value: '60000', label: '60,000' }], String(docs), function (v) { docs = +v; });
    const go = Book.button(ctr, 'Train', function () { if (h) { h.stop(); h = null; go.textContent = 'Continue'; return; } if (!m || step >= steps) reset(); go.textContent = 'Pause'; h = U.run(tick, draw, function () { h = null; go.textContent = 'Train again'; draw(); }); });
    const box = el('div', null, host), box2 = el('div', null, host), note = U.out(host);
    function reset() { m = GC.fresh({ seed: 3 }); opt = new GP.Adam(m.P); rnd = GP.rng(42); step = 0; steps = Math.floor(docs / B); hist = []; lrs = []; }
    function evalNow() {
      const K = GW.MAXK, c = function (o) { return GW.curve(m, Object.assign({ n: 24, seed: 5 }, o))[K]; };
      return { desc: c({ which: 'next', desc: true }), named: c({ which: 'next' }), random: c({ which: 'random' }) };
    }
    function tick() {
      if (step >= steps) return false;
      m.P.zero(); let l = 0;
      for (let b = 0; b < B; b++) { const d = GW.doc(rnd), o = m.lm(d.ids); o.tp.backward(o.loss); l += o.loss.v[0] / B; }
      const r = GP.lr(step, lr, Math.max(1, Math.floor(steps * 0.02)), steps * 0.9); opt.step(r, B); step++;
      const last = hist[hist.length - 1], run = last ? 0.95 * last.run + 0.05 * l : l, e = { docs: step * B, loss: l, run: run };
      if (step === 1 || step % Math.max(1, Math.floor(steps / 25)) === 0 || step === steps) Object.assign(e, evalNow());
      hist.push(e); lrs.push([step * B, r]);
      return step < steps;
    }
    function draw() {
      if (!hist || !hist.length) { note.innerHTML = 'Press <b>Train</b>. The model starts from random weights (seed 3); every run with the same settings gives the same curves.'; return; }
      const ev = hist.filter(function (e) { return e.desc != null; });
      U.lines(box, [{ name: 'loss (running mean)', color: U.C.blue, points: hist.map(function (e) { return [e.docs, e.run]; }) }], { xlabel: 'documents read', ylabel: 'loss (nats per token)', ymin: 0, ymax: 3, xticks: xt(hist[hist.length - 1].docs), xfmt: U.int });
      U.lines(box2, [
        { name: 'described (“next:” first)', color: U.C.green, points: ev.map(function (e) { return [e.docs, e.desc]; }) },
        { name: 'named code, no description', color: U.C.orange, points: ev.map(function (e) { return [e.docs, e.named]; }) },
        { name: 'random code, no description', color: U.C.red, points: ev.map(function (e) { return [e.docs, e.random]; }) }
      ], { xlabel: 'documents read', ylabel: 'answer right, line ' + (GW.MAXK + 1), ymin: 0, ymax: 1, yfmt: PCT, xticks: xt(hist[hist.length - 1].docs), xfmt: U.int });
      const e = hist[hist.length - 1], v = ev[ev.length - 1];
      note.innerHTML = 'Step ' + U.int(step) + ' of ' + U.int(steps) + ' (' + U.int(e.docs) + ' documents, batches of ' + B + '), learning rate now ' + lrs[lrs.length - 1][1].toExponential(2) + ', loss ' + U.f(e.run, 3) + '. On the last line of fresh documents (24 of each kind): described ' + U.pct(v.desc) + ', named without description ' + U.pct(v.named) + ', random code ' + U.pct(v.random) + ' (guessing: 13%). Toy numbers.';
    }
    reset(); draw();
  };

  // ---------- Ch. 30: Code World ----------
  const KINDS = [{ value: 'random', label: 'random code, no description' }, { value: 'held', label: 'held-out code (never in training)' }, { value: 'next+', label: 'named code “next”, described' }, { value: 'flip', label: 'named code “flip”, not described' }];
  function makeDoc(kind, seed) {
    const r = GP.rng(seed), which = kind.replace('+', ''), map = GW.pick(r, which), ws = [];
    for (let k = 0; k <= GW.MAXK; k++) ws.push(GW.word(r));
    return { map: map, words: ws, ids: GW.prompt(map, ws, null, kind.slice(-1) === '+' ? GW.named(which).tok : null) };
  }
  W.toyTokens = function (host) {
    Book.head(host, 'A Code World document, as the model sees it', 'Pick a kind of document and draw new ones. Each chip is one token. The hidden code is shown under the document.');
    let kind = 'random', seed = 1;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'document:', KINDS, kind, function (v) { kind = v; draw(); });
    Book.button(ctr, 'Draw another', function () { seed++; draw(); });
    function draw() {
      const d = makeDoc(kind, seed); box.innerHTML = '';
      GC.chips(box, d.ids);
      const seen = {}, rep = d.words.filter(function (w) { const k = w.join(); const was = seen[k]; seen[k] = 1; return was; }).length;
      note.innerHTML = 'Code: ' + GC.tableHtml(d.map) + (GW.nameOf(d.map) ? ' (the named code “' + GW.nameOf(d.map) + '”)' : GW.isHeld(d.map) ? ' (held out: no training document uses it)' : '') + '. ' +
        U.int(d.ids.length) + ' tokens: 1 start token, then ' + (GW.MAXK + 1) + ' lines of ' + GW.LINE + ' tokens. Vocabulary: ' + GW.V + ' tokens (8 letters, “&gt;”, end of line ⏎, “^”, and 4 descriptions). In this document ' + rep + ' line' + (rep === 1 ? '' : 's') + ' repeat an earlier ' + (GW.WL === 1 ? 'letter' : 'word') + '.';
    }
    draw();
  };
  W.lookupLearner = function (host) {
    Book.head(host, 'The best possible reader', 'Accuracy of the look-up learner on line k + 1 of a document with a random code, against the number k of earlier lines. Computed exactly as the formula says, by simulating 4,000 documents per point with a fixed seed.');
    const box = el('div', null, host), note = U.out(host), pts = [], first = [];
    for (let k = 0; k <= GW.MAXK; k++) { pts.push([k, GW.ideal(k)]); first.push([k, Math.pow(1 - Math.pow(7 / 8, k), GW.WL)]); }
    U.lines(box, [{ name: 'look-up learner (seen letters, plus elimination)', color: U.C.green, points: pts }, { name: 'only letters seen before', color: U.C.grey, dash: true, points: first }, { name: 'guessing', color: U.C.red, dash: true, points: pts.map(function (p) { return [p[0], Math.pow(1 / 8, GW.WL)]; }) }],
      { xlabel: 'earlier lines k', ylabel: 'answer right', ymin: 0, ymax: 1, yfmt: PCT, xticks: [0, 1, 2, 3, 4, 5, 6, 7, 8] });
    note.innerHTML = 'With 0 lines read: ' + U.pct(pts[0][1], 1) + '; with ' + GW.MAXK + ': ' + U.pct(pts[GW.MAXK][1], 1) + '. The gap between the two upper curves is what ruling out used codes adds. This curve is a property of Code World, not of any model.';
  };
  W.youAreModel = function (host) {
    Book.head(host, 'You are the model', 'Each document uses its own random code. Lines appear one at a time with the code hidden: click the letter you think it is. Your accuracy per line is collected over all the documents you play.');
    let seed = 100, d, line, tally = [], cur;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), keys = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    Book.button(ctr, 'New document', function () { seed++; start(); });
    Book.button(ctr, 'Reset my scores', function () { tally = []; start(); });
    GW.LETTERS.forEach(function (L, i) { Book.button(keys, L, function () { guess(i); }); });
    for (let k = 0; k <= GW.MAXK; k++) tally.push([0, 0]);
    function start() { if (!tally.length) for (let k = 0; k <= GW.MAXK; k++) tally.push([0, 0]); d = makeDoc('random', seed); line = 0; cur = []; draw(); }
    function guess(i) {
      if (line > GW.MAXK) return; cur.push(i);
      if (cur.length < GW.WL) { draw(); return; }
      const ok = cur.join() === GW.encode(d.map, d.words[line]).join(); tally[line][0] += ok ? 1 : 0; tally[line][1]++; line++; cur = []; draw();
    }
    function draw() {
      box.innerHTML = '';
      const rows = []; for (let k = 0; k < Math.min(line + 1, GW.MAXK + 1); k++) {
        const w = GW.show(d.words[k]), c = GW.show(GW.encode(d.map, d.words[k]));
        rows.push(k < line ? '<code>' + w + '&gt;' + c + ';</code>' : '<code>' + w + '&gt;' + (cur.length ? GW.show(cur) : '') + '?</code>');
      }
      el('div', { class: 'mono', html: rows.join('<br>') }, box);
      const done = tally.filter(function (t) { return t[1]; });
      U.lines(out, [{ name: 'you', color: U.C.blue, points: tally.map(function (t, k) { return [k, t[1] ? t[0] / t[1] : NaN]; }) }, { name: 'look-up learner', color: U.C.green, dash: true, points: tally.map(function (_, k) { return [k, GW.ideal(k)]; }) }], { xlabel: 'earlier lines k', ylabel: 'answer right', ymin: 0, ymax: 1, yfmt: PCT, xticks: [0, 1, 2, 3, 4, 5, 6, 7, 8] });
      const n = tally.reduce(function (s, t) { return s + t[1]; }, 0);
      note.innerHTML = line > GW.MAXK ? 'Document finished. Its code was ' + GC.tableHtml(d.map) + '. Press <b>New document</b> to play another (' + n + ' answers so far).' : 'Line ' + (line + 1) + ' of ' + (GW.MAXK + 1) + '. ' + (done.length ? n + ' answers recorded so far.' : 'Your score per line appears on the chart.');
    }
    start();
  };

  // ---------- stored-toy widgets (Chs. 29, 31–35 and the cover) ----------
  const R = function () { return window.GR || {}; };
  const need = function (host, what) { if (GC.has(GC.MAIN) && (!what || R()[what])) return true; U.note(host, 'The stored toy results are missing, so this widget cannot run.'); return false; };
  const LBL = { random: 'random code', held: 'held-out code' };
  const kAxis = { xlabel: 'examples in the prompt (K)', ylabel: 'answer right', ymin: 0, ymax: 1, yfmt: PCT, xticks: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
  // the model's distribution over the 8 letters for the code of `query` after the example lines
  function ask(m, map, demos, query, desc, o) {
    const ids = GW.prompt(map, demos, query, desc), pr = m.next(ids, o), s = pr.slice(0, 8).reduce(function (a, b) { return a + b; }, 0);
    return { ids: ids, p: pr.slice(0, 8).map(function (v) { return v / Math.max(s, 1e-12); }), rest: 1 - s };
  }
  function letterBars(box, p, truth) {
    const order = p.map(function (_, i) { return i; }).sort(function (a, b) { return p[b] - p[a]; }).slice(0, 5);
    U.hbars(box, order.map(function (i) { return { label: '“' + GW.LETTERS[i] + '”', value: p[i], note: U.pct(p[i], 1) + (i === truth ? '  ← right' : ''), color: i === truth ? U.C.green : 'var(--accent)' }; }), { max: 1.15, labelW: 60, rowH: 22 });
  }
  const lineLabels = function (ids) { return ids.map(function (i) { return i === GW.END ? '⏎' : GW.vocab[i]; }); };

  // the cover
  W.heroDemo = function (host) {
    Book.head(host, 'A tiny GPT that learns from its prompt', 'Every prompt uses a fresh secret code for the letters a–h. Add solved examples and watch a toy GPT, trained only to predict the next token, start reading the code off them, as GPT-3 does with a few examples of a task.');
    if (!need(host)) return;
    const m = GC.model(); let K = 4, seed = 1, which = 'random';
    const ctr = el('div', { class: 'controls' }, host), chips = el('div', null, host), bars = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'examples K', 0, GW.MAXK, 1, K, function (v) { K = v; draw(); });
    Book.select(ctr, 'code:', [{ value: 'random', label: 'a random code' }, { value: 'held', label: 'a code never seen in training' }], which, function (v) { which = v; draw(); });
    Book.button(ctr, 'New prompt', function () { seed++; draw(); });
    const gen = function (sd) { const r = GP.rng(sd * 7 + 1), map = GW.pick(r, which), demos = []; for (let k = 0; k < K; k++) demos.push(GW.word(r)); return { map: map, demos: demos, q: GW.word(r) }; };
    const isSeen = function (g) { return g.demos.some(function (w) { return w[0] === g.q[0]; }); };
    while (!isSeen(gen(seed))) seed++;   // open on a prompt whose query letter is in the examples
    function draw() {
      const g = gen(seed), map = g.map, demos = g.demos, q = g.q;
      const a = ask(m, map, demos, q, null), t = map[q[0]], seen = isSeen(g);
      chips.innerHTML = ''; GC.chips(chips, a.ids); letterBars(bars, a.p, t);
      note.innerHTML = 'The prompt ends with “' + GW.LETTERS[q[0]] + ' &gt;”: what is the code of ' + GW.LETTERS[q[0]] + '? ' + (seen ? 'It appears in an example above, so a careful reader knows it is “' + GW.LETTERS[t] + '”.' : K ? 'It does not appear in the examples, so even a perfect reader can only rule out the codes already used.' : 'With no examples nobody can know: 1 chance in 8.') +
        ' The toy gives the right letter ' + U.pct(a.p[t], 0) + '. ' + GC.label(GC.MAIN) + '; GPT-3 has 175 billion weights.';
    }
    draw();
  };

  // Ch. 29: inner loop (along one document) × outer loop (training checkpoints)
  W.twoLoops = function (host) {
    Book.head(host, 'Inner loop and outer loop on the toy', 'One Code World document with a random code. Bars: the probability the toy gives to the correct code on each line (the inner loop, read left to right). Slider: the same model at different points of its pre-training (the outer loop).');
    if (!need(host)) return;
    const st = GC.info(GC.MAIN), snaps = Object.keys(st.snaps || {}).map(Number).sort(function (a, b) { return a - b; }), pts = snaps.concat([st.docs]), models = {};
    let at = pts.length - 1, seed = 3;
    const get = function (i) { if (models[i]) return models[i]; if (i === pts.length - 1) return (models[i] = GC.model()); const mm = new GP.Model(Object.assign({}, st.cfg)); GP.unpack(mm, st.snaps[pts[i]]); return (models[i] = mm); };
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'outer loop: training documents read', 0, pts.length - 1, 1, at, function (v) { at = v; draw(); }, function (v) { return U.int(pts[v]); });
    Book.button(ctr, 'Another document', function () { seed++; draw(); });
    function draw() {
      const m = get(at), r = GP.rng(seed), map = GW.cipher(r, false), ws = []; for (let k = 0; k <= GW.MAXK; k++) ws.push(GW.word(r));
      const ids = GW.prompt(map, ws, null, null), pr = m.probs(ids), ps = [], lab = [];
      for (let k = 0; k <= GW.MAXK; k++) { const j = 1 + k * GW.LINE + GW.WL + 1; ps.push(pr[j - 1][ids[j]]); lab.push(GW.show(ws[k]) + '>' + GW.show(GW.encode(map, ws[k]))); }
      box.innerHTML = ''; U.alphaBars(box, lab, ps, { fmt: function (v) { return U.pct(v, 0); }, cw: 52, h: 110 });
      const seen = ws.map(function (w, k) { return ws.slice(0, k).some(function (v) { return v[0] === w[0]; }); });
      const avg = function (f) { let s = 0, n = 0; ps.forEach(function (p, k) { if (f(k)) { s += p; n++; } }); return n ? U.pct(s / n, 0) : '— (none in this document)'; };
      note.innerHTML = 'Checkpoint after ' + U.int(pts[at]) + ' training documents. Mean probability of the right code on lines whose letter appeared earlier: <b>' + avg(function (k) { return seen[k]; }) + '</b>; on lines with a new letter: <b>' + avg(function (k) { return !seen[k]; }) + '</b>. A perfect reader gets 100% on the first kind; on the second, between 12.5% and 100%, depending on how many codes are already used. Code: ' + GC.tableHtml(map) + '. Toy numbers.';
    }
    draw();
  };

  // Ch. 31: your own prompt
  W.toyPrompt = function (host) {
    Book.head(host, 'Prompt the toy yourself', 'Write example lines as pairs like <code>c f</code> (“c is written f”), separated by commas; choose a description and a query letter, and read the toy’s answer. You can make the examples contradict the description.');
    if (!need(host)) return;
    const m = GC.model(); let desc = '', q = 'c';
    const ctr = el('div', { class: 'controls' }, host);
    const inp = el('input', { type: 'text', value: 'a f, d b, g c', 'aria-label': 'examples', style: 'width:100%' }, el('label', { text: 'examples: ' }, ctr));
    Book.select(ctr, 'description:', [{ value: '', label: 'none (^)' }].concat(GW.NAMED.map(function (c) { return { value: c.tok, label: c.tok }; })), desc, function (v) { desc = v; draw(); });
    Book.select(ctr, 'query letter:', GW.LETTERS.map(function (l) { return { value: l, label: l }; }), q, function (v) { q = v; draw(); });
    const chips = el('div', null, host), bars = el('div', null, host), note = U.out(host);
    inp.addEventListener('input', draw);
    const fail = function (msg) { chips.innerHTML = ''; bars.innerHTML = ''; GC.bad(note, msg); };
    function draw() {
      const parts = inp.value.toLowerCase().split(/[,;\n]+/).map(function (x) { return x.trim(); }).filter(Boolean), pairs = [], code = {}, used = {};
      for (const x of parts) {
        const mm = /^([a-h])\s*(?:>|=>|\s)\s*([a-h])$/.exec(x);
        if (!mm) return fail('Could not read “' + U.esc(x) + '”. Write each example as two letters from a–h, such as “c f”, separated by commas.');
        const a = GW.idx[mm[1]], b = GW.idx[mm[2]];
        if ((code[a] != null && code[a] !== b) || (used[b] != null && used[b] !== a)) return fail('These examples break the rules of a code: each letter has one code and no two letters share one (“' + U.esc(x) + '”).');
        code[a] = b; used[b] = a; pairs.push([a, b]);
      }
      if (pairs.length > GW.MAXK) return fail('At most ' + GW.MAXK + ' examples fit into the toy’s window.');
      let ids = [desc ? GW.idx[desc] : GW.START]; pairs.forEach(function (p) { ids = ids.concat([p[0], GW.ARROW, p[1], GW.END]); }); ids = ids.concat([GW.idx[q], GW.ARROW]);
      const pr = m.next(ids), s = pr.slice(0, 8).reduce(function (a, b) { return a + b; }, 0), p = pr.slice(0, 8).map(function (v) { return v / s; }), qi = GW.idx[q];
      chips.innerHTML = ''; GC.chips(chips, ids); letterBars(bars, p, code[qi] != null ? code[qi] : -1);
      const best = GP.argmax(p), dn = desc ? GW.named(desc.replace(':', '')) : null;
      note.innerHTML = 'Toy’s answer: <b>“' + GW.LETTERS[best] + '”</b> (' + U.pct(p[best], 0) + ' of the probability it gives to letters; ' + U.pct(1 - s, 1) + ' went to other tokens). ' +
        (code[qi] != null ? 'Your examples say ' + q + ' → ' + GW.LETTERS[code[qi]] + '. ' : 'Your examples do not show ' + q + '. ') + (dn ? 'The description “' + desc + '” says ' + q + ' → ' + GW.LETTERS[dn.map[qi]] + '. ' : '') + 'Toy model: ' + GC.label(GC.MAIN) + '.';
    }
    draw();
  };

  // Ch. 31: accuracy against K
  W.toyCurve = function (host) {
    Book.head(host, 'How accuracy grows with the number of examples', 'Share of right answers on the line after K examples, measured on 400 fresh documents per point (stored results, computed offline with this page’s model code). The look-up learner is the ceiling for random codes.');
    if (!need(host, 'curves')) return;
    let which = 'random';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'documents:', [{ value: 'random', label: 'random codes, no description' }, { value: 'held', label: 'held-out codes' }].concat(GW.NAMED.map(function (c) { return { value: c.name, label: 'named code “' + c.name + '”' }; })), which, function (v) { which = v; draw(); });
    function draw() {
      const c = R().curves[GC.MAIN], ks = c.random.map(function (_, k) { return k; }), ser = [];
      if (c[which]) ser.push({ name: 'toy, ' + LBL[which], color: U.C.blue, points: ks.map(function (k) { return [k, c[which][k]]; }) });
      else { const n = c.named[which]; ser.push({ name: 'with the description “' + which + ':”', color: U.C.green, points: ks.map(function (k) { return [k, n.desc[k]]; }) }, { name: 'without it', color: U.C.orange, points: ks.map(function (k) { return [k, n.plain[k]]; }) }); }
      ser.push({ name: 'look-up learner (random code)', color: U.C.grey, dash: true, points: ks.map(function (k) { return [k, R().ideal[k]]; }) });
      U.lines(box, ser, kAxis);
      note.innerHTML = c[which] ? 'With 0 examples: ' + U.pct(c[which][0], 0) + ' (guessing is 12.5%); with ' + GW.MAXK + ': ' + U.pct(c[which][GW.MAXK], 0) + ', against ' + U.pct(R().ideal[GW.MAXK], 0) + ' for a perfect reader. ' + GC.label(GC.MAIN) + '. Toy result.' :
        'A named code is stored in the weights: with its description the toy is right from the first line (' + U.pct(c.named[which].desc[0], 0) + '); without it, the toy must first recognise the code from the examples (' + U.pct(c.named[which].plain[0], 0) + ' at K = 0, ' + U.pct(c.named[which].plain[1], 0) + ' at K = 1, ' + U.pct(c.named[which].plain[2], 0) + ' at K = 2). Toy result.';
    }
    draw();
  };

  // Ch. 32: the paper's Figure 1.2, redrawn from approximate read-offs
  const F12 = { K: [0, 1, 3, 5, 10, 30, 100], p175: [8, 46, 52, 57, 60, 65, 67], n175: [0, 26, 44, 54, 60, null, null], p13: [1, 6, 10, null, 14, null, 25], p1: [0, 1, 2, null, 3, null, 4.5] };
  W.fig12 = function (host) {
    Book.head(host, 'Figure 1.2 of the paper, redrawn', 'Accuracy on the paper’s random-insertion task (remove random symbols from a word) against the number of examples K, for three model sizes, with and without a task description. Values are read off the published figure by eye, so they are approximate (about ±2 points); points the figure does not make readable are left out.');
    let show = 'all';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host), x = function (k) { return Math.log10(k + 1); };
    Book.select(ctr, 'show:', [{ value: 'all', label: 'all curves' }, { value: '175', label: '175B only: description or not' }, { value: 'size', label: 'with description: three sizes' }], show, function (v) { show = v; draw(); });
    const ser = function (name, arr, color, dash) { return { name: name, color: color, dash: dash, points: F12.K.map(function (k, i) { return [x(k), arr[i] == null ? NaN : arr[i] / 100]; }) }; };
    function draw() {
      const all = { a: ser('175B, with description', F12.p175, U.C.blue), b: ser('175B, no description', F12.n175, U.C.blue, true), c: ser('13B, with description', F12.p13, U.C.orange), d: ser('1.3B, with description', F12.p1, U.C.grey) };
      const pick = show === '175' ? [all.a, all.b] : show === 'size' ? [all.a, all.c, all.d] : [all.a, all.b, all.c, all.d];
      U.lines(box, pick, { xlabel: 'examples K (log scale)', ylabel: 'accuracy', ymin: 0, ymax: 1, yfmt: PCT, xticks: [0, 1, 3, 10, 30, 100].map(x), xfmt: function (v) { return String(Math.round(Math.pow(10, v) - 1)); } });
      const gain = function (arr) { return arr[4] - arr[0]; };
      note.innerHTML = 'From K = 0 to K = 10 (approximate): 175B gains ' + gain(F12.p175) + ' points, 13B ' + gain(F12.p13) + ', 1.3B ' + gain(F12.p1) + '. The description matters most with few examples: at K = 1 it is worth about ' + (F12.p175[1] - F12.n175[1]) + ' points for 175B; by K = 10 the two 175B curves meet. Source: the paper’s Figure 1.2 (arXiv v4, p. 4).';
    }
    draw();
  };

  // Ch. 32: the same picture for the toy sizes
  W.toySizes = function (host) {
    Book.head(host, 'Bigger toys use the examples better', 'Accuracy against K for the stored toys of four widths, all with 2 blocks, plus a 1-block toy. Stored results, 400 documents per point.');
    if (!need(host, 'curves')) return;
    let what = 'random';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'documents:', [{ value: 'random', label: 'random codes' }, { value: 'held', label: 'held-out codes' }, { value: 'next', label: '“next”, with and without description' }], what, function (v) { what = v; draw(); });
    const names = GC.SIZES.concat(['one']).filter(function (n) { return R().curves[n] && GC.has(n); }), cols = [U.C.grey, U.C.orange, U.C.purple, U.C.blue, U.C.red];
    function draw() {
      const ser = [];
      names.forEach(function (n, i) {
        const c = R().curves[n], ks = c.random.map(function (_, k) { return k; });
        if (what === 'next') ser.push({ name: GC.label(n) + ', described', color: cols[i], points: ks.map(function (k) { return [k, c.named.next.desc[k]]; }) }, { name: GC.short(n) + ', not described', color: cols[i], dash: true, points: ks.map(function (k) { return [k, c.named.next.plain[k]]; }) });
        else ser.push({ name: GC.label(n), color: cols[i], points: ks.map(function (k) { return [k, c[what][k]]; }) });
      });
      U.lines(box, ser, kAxis);
      note.innerHTML = 'At K = ' + GW.MAXK + ': ' + names.map(function (n) { const c = R().curves[n]; return GC.short(n) + ' ' + U.pct((what === 'next' ? c.named.next.plain : c[what])[GW.MAXK], 0); }).join(', ') + '. All were trained on the same ' + U.int(GC.info(GC.MAIN).docs) + ' documents with the same settings. Toy results.';
    }
    draw();
  };

  // Ch. 33: what attention looks at
  W.attnInspect = function (host) {
    Book.head(host, 'Where the toy looks when it answers', 'The prompt ends with “letter &gt;”. Pick a block and a head to see how strongly the last position attends to every earlier token, or let the widget find the head that points at the earlier code of the same letter.');
    if (!need(host)) return;
    const m = GC.model(); let layer = m.cfg.L - 1, head = Math.min(1, m.cfg.A - 1), seed = 5, K = 6;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    const opts = function (l, a) { return Array.from({ length: a }, function (_, i) { return { value: String(i), label: l + ' ' + (i + 1) }; }); };
    const sL = Book.select(ctr, 'block:', opts('block', m.cfg.L), String(layer), function (v) { layer = +v; draw(); });
    const sH = Book.select(ctr, 'head:', opts('head', m.cfg.A), String(head), function (v) { head = +v; draw(); });
    Book.slider(ctr, 'examples K', 1, GW.MAXK, 1, K, function (v) { K = v; draw(); });
    Book.button(ctr, 'Another prompt', function () { seed++; draw(); });
    Book.button(ctr, 'Find the look-up head', function () { const s = score(); let b = [0, 0]; s.forEach(function (row, l) { row.forEach(function (v, h) { if (v > s[b[0]][b[1]]) b = [l, h]; }); }); layer = b[0]; head = b[1]; set(sL, layer); set(sH, head); draw(); });
    function set(s, v) { const e = s && s.tagName === 'SELECT' ? s : host.querySelectorAll('select')[s === sL ? 0 : 1]; if (e) e.value = String(v); }
    function prompt() { const r = GP.rng(seed * 13), map = GW.cipher(r, false), demos = []; for (let k = 0; k < K; k++) demos.push(GW.word(r)); const q = demos[Math.floor(r() * K)]; return { map: map, demos: demos, q: q, ids: GW.prompt(map, demos, q, null) }; }
    const targets = function (demos, q) { const t = []; demos.forEach(function (w, k) { if (w[0] === q[0]) t.push(1 + k * GW.LINE + GW.WL + 1); }); return t; };
    // mean attention of the last position on the earlier code(s) of the query letter, over 30 prompts
    function score() {
      const out = []; for (let l = 0; l < m.cfg.L; l++) out.push(new Array(m.cfg.A).fill(0));
      for (let t = 0; t < 30; t++) {
        const r = GP.rng(900 + t), map = GW.cipher(r, false), demos = []; for (let k = 0; k < 6; k++) demos.push(GW.word(r));
        const q = demos[Math.floor(r() * 6)], ids = GW.prompt(map, demos, q, null), keep = {}, tg = targets(demos, q); m.probs(ids, keep);
        keep.att.forEach(function (As, l) { As.forEach(function (A, h) { const row = A[ids.length - 1]; out[l][h] += tg.reduce(function (s, j) { return s + row[j]; }, 0) / 30; }); });
      }
      return out;
    }
    function draw() {
      const p = prompt(), keep = {}, pr = m.probs(p.ids, keep), row = keep.att[layer][head][p.ids.length - 1], tg = targets(p.demos, p.q);
      box.innerHTML = ''; U.alphaBars(box, lineLabels(p.ids), row, { fmt: function (v) { return v > 0.05 ? U.pct(v, 0) : ''; }, cw: 26, h: 110 });
      const onT = tg.reduce(function (s, j) { return s + row[j]; }, 0), ans = GP.argmax(pr[p.ids.length - 1].slice(0, 8));
      note.innerHTML = 'Block ' + (layer + 1) + ', head ' + (head + 1) + ' puts <b>' + U.pct(onT, 0) + '</b> of the last position’s attention on the code' + (tg.length > 1 ? 's' : '') + ' written after “' + GW.LETTERS[p.q[0]] + '” earlier (position' + (tg.length > 1 ? 's ' : ' ') + tg.map(function (j) { return j + 1; }).join(', ') + '). The toy answers “' + GW.LETTERS[ans] + '” (right: “' + GW.LETTERS[p.map[p.q[0]]] + '”). ' + GC.label(GC.MAIN) + '.';
    }
    draw();
  };

  // Ch. 33: knock out one head at a time
  W.headAblate = function (host) {
    Book.head(host, 'Switch off one head at a time', 'Accuracy on the line after ' + GW.MAXK + ' examples with a random code, when one attention head’s output is set to zero. Stored results on 400 documents; the button re-measures one head live on 60 documents.');
    if (!need(host, 'ablate')) return;
    const a = R().ablate, m = GC.model(); let pick = '0,0';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host), live = U.out(host); live.style.display = 'none';
    const opts = []; for (let l = 0; l < m.cfg.L; l++) for (let h = 0; h < m.cfg.A; h++) opts.push({ value: l + ',' + h, label: 'block ' + (l + 1) + ', head ' + (h + 1) });
    Book.select(ctr, 'head:', opts, pick, function (v) { pick = v; });
    Book.button(ctr, 'Re-measure live', function () {
      const lh = pick.split(',').map(Number); live.style.display = ''; live.innerHTML = 'measuring…';
      U.later(function () { const c = GW.curve(m, { which: 'random', n: 60, seed: 41, opts: { ablate: { layer: lh[0], head: lh[1] } } }), b = GW.curve(m, { which: 'random', n: 60, seed: 41 }); live.innerHTML = 'Live, 60 documents: block ' + (lh[0] + 1) + ', head ' + (lh[1] + 1) + ' off → ' + U.pct(c[GW.MAXK], 0) + ' (all heads on: ' + U.pct(b[GW.MAXK], 0) + '). Small samples move by several points.'; });
    });
    const rows = [{ label: 'all heads on', value: a.base, note: U.pct(a.base, 0), color: U.C.green, bold: true }];
    a.acc.forEach(function (r, l) { r.forEach(function (v, h) { rows.push({ label: 'block ' + (l + 1) + ', head ' + (h + 1) + ' off', value: v, note: U.pct(v, 0), color: v < a.base - 0.15 ? U.C.red : 'var(--accent)' }); }); });
    U.hbars(box, rows, { max: 1.1, labelW: 150, ticks: [0, 0.5, 1], tickFmt: function (t) { return U.pct(t); }, ref: 0.125 });
    note.innerHTML = 'Dashed line: guessing (12.5%). A head whose removal pulls accuracy towards guessing is needed for the look-up. Toy results, ' + GC.label(GC.MAIN) + '.';
  };

  // Ch. 34: held-out codes and conflicting descriptions
  W.heldOut = function (host) {
    Book.head(host, 'Codes the toy has never seen', 'Accuracy against K on random codes drawn from those used in training and on held-out codes, which never appeared in any training document. Stored results, 400 documents per point.');
    if (!need(host, 'curves')) return;
    let size = GC.MAIN;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'model:', GC.SIZES.filter(function (n) { return GC.has(n) && R().curves[n]; }).map(function (n) { return { value: n, label: GC.label(n) }; }), size, function (v) { size = v; draw(); });
    function draw() {
      const c = R().curves[size], ks = c.random.map(function (_, k) { return k; });
      U.lines(box, [{ name: 'codes used in training', color: U.C.blue, points: ks.map(function (k) { return [k, c.random[k]]; }) }, { name: 'held-out codes', color: U.C.red, points: ks.map(function (k) { return [k, c.held[k]]; }) }, { name: 'look-up learner', color: U.C.grey, dash: true, points: ks.map(function (k) { return [k, R().ideal[k]]; }) }], kAxis);
      const mx = Math.max.apply(null, ks.map(function (k) { return Math.abs(c.random[k] - c.held[k]); }));
      note.innerHTML = 'Largest gap between the two curves: ' + U.pct(mx, 0) + ' (with 400 documents per point, chance alone moves a point by up to about 5). In training the toy read about ' + U.int(GC.info(size).docs / 2) + ' random-code documents, drawn from roughly 32,000 allowed codes, so it saw each code only a few times. Toy result.';
    }
    draw();
  };
  W.promptVsContext = function (host) {
    Book.head(host, 'When the description and the examples disagree', 'Each prompt starts with the description of one named code, but its examples follow a different named code. Which one does the toy follow on the next line? Stored results over all 12 mismatched pairs, 400 documents per point.');
    if (!need(host, 'lie')) return;
    const L = R().lie, box = el('div', null, host), note = U.out(host), ks = L.follow.map(function (_, k) { return k; });
    U.lines(box, [{ name: 'answers that follow the examples', color: U.C.blue, points: ks.map(function (k) { return [k, L.follow[k]]; }) }, { name: 'answers that follow the description', color: U.C.orange, points: ks.map(function (k) { return [k, L.desc[k]]; }) }], kAxis);
    const cross = ks.filter(function (k) { return L.follow[k] > L.desc[k]; })[0];
    note.innerHTML = 'With no examples the toy obeys the description (' + U.pct(L.desc[0], 0) + '). ' + (cross != null ? 'From K = ' + cross + ' on, the examples win (' + U.pct(L.follow[GW.MAXK], 0) + ' at K = ' + GW.MAXK + ').' : 'The description keeps winning up to K = ' + GW.MAXK + '.') + ' Two named codes can agree on a letter, so the curves need not add up to 100%. Toy result.';
  };

  // Ch. 35: fine-tuning against few-shot on the same examples
  W.ftVsFew = function (host) {
    Book.head(host, 'Fine-tuning or few-shot, with the same K examples', 'A random code and K examples. Few-shot: the K examples go into the prompt. Fine-tuning: a copy of the toy takes Adam steps on the K examples (each as a one-line document) and is then asked with no examples in the prompt. Both are tested on all 8 letters.');
    if (!need(host)) return;
    const base = GC.model(); let K = 4, steps = 40, lr = 0.001, seed = 1, busy = null;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host), box2 = el('div', null, host);
    Book.slider(ctr, 'examples K', 1, GW.MAXK, 1, K, function (v) { K = v; });
    Book.slider(ctr, 'fine-tuning steps', 10, 200, 10, steps, function (v) { steps = v; });
    Book.slider(ctr, 'learning rate', 0.0002, 0.005, 0.0002, lr, function (v) { lr = v; }, function (v) { return v.toFixed(4); });
    Book.button(ctr, 'Run both', function () { seed++; run(); });
    if (R().ftfs) { const f = R().ftfs; U.lines(box2, [{ name: 'few-shot', color: U.C.blue, points: f.K.map(function (k, j) { return [k, f.few[j]]; }) }, { name: 'fine-tuned (' + f.steps + ' steps, learning rate ' + f.lr + ')', color: U.C.orange, points: f.K.map(function (k, j) { return [k, f.ft[j]]; }) }], { xlabel: 'examples K', ylabel: 'right, over all 8 letters', ymin: 0, ymax: 1, yfmt: PCT, xticks: [1, 2, 4, 8] }); U.note(box2, 'Stored averages over ' + f.n + ' random codes (toy result).'); }
    function run() {
      if (busy) busy.stop();
      const r = GP.rng(seed * 31), map = GW.cipher(r, false), demos = []; while (demos.length < K) { const w = GW.word(r); if (!demos.some(function (d) { return d[0] === w[0]; })) demos.push(w); }
      const test = function (m, withEx) { const res = []; for (let q = 0; q < 8; q++) { const p = ask(m, map, withEx ? demos : [], [q], null).p; res.push({ ok: GP.argmax(p) === map[q], seen: demos.some(function (d) { return d[0] === q; }) }); } return res; };
      const few = test(base, true), ft = base.clone(), opt = new GP.Adam(ft.P), S = steps, LR = lr; let i = 0;
      note.innerHTML = 'fine-tuning…';
      busy = U.run(function () { ft.P.zero(); demos.forEach(function (w) { const o = ft.lm(GW.prompt(map, [w], null, null)); o.tp.backward(o.loss); }); opt.step(LR, demos.length); i++; return i < S; }, null, function () {
        busy = null;
        const after = test(ft, false), zero = test(base, false), acc = function (rs, f) { const x = rs.filter(f); return x.length ? x.filter(function (q) { return q.ok; }).length + ' of ' + x.length : '—'; };
        box.innerHTML = ''; U.table(box, ['', 'letters in the examples', 'other letters', 'weights changed?'], [
          ['zero-shot (no examples, no training)', acc(zero, function (q) { return q.seen; }), acc(zero, function (q) { return !q.seen; }), 'no'],
          ['few-shot (examples in the prompt)', acc(few, function (q) { return q.seen; }), acc(few, function (q) { return !q.seen; }), 'no'],
          ['fine-tuned for ' + S + ' steps, then zero-shot', acc(after, function (q) { return q.seen; }), acc(after, function (q) { return !q.seen; }), 'yes']]);
        note.innerHTML = 'Code: ' + GC.tableHtml(map) + '; examples: ' + demos.map(function (w) { return GW.show(w) + '→' + GW.show(GW.encode(map, w)); }).join(', ') + '. One code, a toy experiment; press <b>Run both</b> for another.';
      });
    }
    run();
  };
})();
