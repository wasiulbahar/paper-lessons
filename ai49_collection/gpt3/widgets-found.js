/* Part I widgets (foundations): threeWays, bpeTrainer, tokenBudget, embedLookup, geluPlot, lossPerplexity, bigramLM, chainRule,
   samplingLab, sizeLadder, labelsNeeded, metricLab.
   Self-contained: needs only core.js (Book), ui.js (TU) and, for the LAMBADA perplexities, paper-data.js (GD). */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, GD = window.GD || {}, S = function (t, a, p) { return Book.svg(t, a, p); };
  const MONO = 'font:13px var(--font-mono);padding:4px 6px';

  // seeded generator (mulberry32): the same seed always gives the same samples
  function rng(seed) { let a = (seed >>> 0) || 1; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function softmax(z) { const m = Math.max.apply(null, z), e = z.map(function (x) { return Math.exp(x - m); }), s = e.reduce(function (a, b) { return a + b; }, 0); return e.map(function (x) { return x / s; }); }
  function pick(p, r) { let u = r(), i = 0; for (; i < p.length - 1; i++) { u -= p[i]; if (u < 0) break; } return i; }
  function small(x) { return x === 0 ? '0' : x >= 0.001 ? x.toFixed(4) : x.toExponential(2).replace('-', '−'); }
  function setSlider(inp, v) { inp.value = v; inp.dispatchEvent(new Event('input')); }

  // ------------------------------------------------------------------ Ch. 1: Fig. 2.1 as prompts
  W.threeWays = function (host) {
    Book.head(host, 'One task, four ways to give it to a model', 'The translation example of the paper’s Fig. 2.1. Pick a setting. Each line is marked: task description, example (demonstration) or the prompt the model must complete. Watch the number of gradient updates.');
    const EX = [['sea otter', 'loutre de mer'], ['peppermint', 'menthe poivrée'], ['plush girafe', 'girafe peluche']];
    const SET = {
      zero: { label: 'Zero-shot', k: 0, desc: true, say: 'The model sees only a description of the task in plain language, then the prompt. Demonstrations: <b>0</b>. Gradient updates: <b>0</b>.' },
      one: { label: 'One-shot', k: 1, desc: true, say: 'The description, <b>1</b> demonstration, then the prompt. Gradient updates: <b>0</b>.' },
      few: { label: 'Few-shot', k: 3, desc: true, say: 'The description, a few demonstrations (<b>3</b> drawn in the figure; the paper typically uses 10 to 100, as many as fit in the context of 2,048 tokens), then the prompt. Gradient updates: <b>0</b>.' },
      ft: { label: 'Fine-tuning (not used for GPT-3)', k: 3, desc: false, ft: true, say: 'The traditional way. Each example is used to change the weights: the figure draws <b>one gradient update after every example</b>. Real fine-tuning sets hold thousands to hundreds of thousands of labelled examples (§2). Only then is the model given the prompt. The paper does not fine-tune GPT-3.' }
    };
    const ROLE = { desc: ['task description', C.blue], ex: ['example', C.green], prompt: ['prompt', C.orange] };
    let k = 'few';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'setting:', Object.keys(SET).map(function (s) { return { value: s, label: SET[s].label }; }), k, function (v) { k = SET[v] ? v : 'few'; draw(); });
    function line(role, text, upd) {
      const r = el('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:4px 0;padding:5px 8px;border-left:4px solid ' + ROLE[role][1] + ';background:var(--panel);border-radius:4px' }, box);
      el('span', { text: ROLE[role][0], style: 'font:600 11.5px var(--font-ui);color:' + ROLE[role][1] + ';min-width:104px' }, r);
      el('span', { text: text, style: 'font:13.5px var(--font-mono)' }, r);
      if (upd) el('span', { text: '→ gradient update', style: 'font:600 11.5px var(--font-ui);color:' + C.red }, r);
    }
    function draw() {
      box.innerHTML = ''; const s = SET[k];
      el('div', { text: s.ft ? 'What the model is trained on, example by example, and then asked:' : 'The whole input of the model, as one piece of text:', style: 'font:12.5px var(--font-ui);color:var(--muted);margin:4px 0' }, box);
      if (s.desc) line('desc', 'Translate English to French:');
      EX.slice(0, s.k).forEach(function (e) { line('ex', e[0] + ' => ' + e[1], s.ft); });
      line('prompt', 'cheese =>');
      note.innerHTML = '<b>' + s.label + '.</b> ' + s.say + (s.ft ? '' : ' The weights are the same before and after: the model only reads, and continues the text.') + ' (“plush girafe” is the figure’s own spelling.)';
    }
    draw();
  };

  // ------------------------------------------------------------------ Ch. 2: byte-pair encoding, learned live
  const PAT = / ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+/gu;   // the shape of the regex in gpt-2 src/encoder.py L53 (without the contraction cases)
  function chunks(text) { return (String(text).match(PAT) || []).filter(function (w) { return /\S/.test(w); }); }
  function mergeSyms(s, a, b) { const o = []; for (let i = 0; i < s.length; i++) { if (i < s.length - 1 && s[i] === a && s[i + 1] === b) { o.push(a + b); i++; } else o.push(s[i]); } return o; }
  // learn up to n merges on the text; returns {merges: [{a, b, n}], words, next: top pairs at the final state, base}
  function bpeTrain(text, n) {
    const cnt = new Map(); chunks(text).forEach(function (w) { cnt.set(w, (cnt.get(w) || 0) + 1); });
    const words = Array.from(cnt).map(function (e) { return { syms: Array.from(e[0]), c: e[1] }; }), base = new Set(), merges = [];
    words.forEach(function (w) { w.syms.forEach(function (ch) { base.add(ch); }); });
    function pairs() { const p = new Map(); words.forEach(function (w) { for (let i = 0; i + 1 < w.syms.length; i++) { const key = w.syms[i] + '\u0001' + w.syms[i + 1]; p.set(key, (p.get(key) || 0) + w.c); } }); return Array.from(p).sort(function (x, y) { return y[1] - x[1]; }); }   // stable sort: ties keep first-seen order
    let p = pairs();
    while (merges.length < n && p.length) { const ab = p[0][0].split('\u0001'); merges.push({ a: ab[0], b: ab[1], n: p[0][1] }); words.forEach(function (w) { w.syms = mergeSyms(w.syms, ab[0], ab[1]); }); p = pairs(); }
    return { merges: merges, words: words, next: p.slice(0, 5), base: base.size };
  }
  // split one chunk with learned merges, as gpt-2 src/encoder.py L55–94: always apply the earliest-learned merge that is present
  function bpeEncode(chunk, merges) {
    const rank = new Map(); merges.forEach(function (m, i) { rank.set(m.a + '\u0001' + m.b, i); });
    let s = Array.from(chunk);
    for (;;) { let best = -1, bi = Infinity; for (let i = 0; i + 1 < s.length; i++) { const r = rank.get(s[i] + '\u0001' + s[i + 1]); if (r != null && r < bi) { bi = r; best = i; } } if (best < 0) break; s = mergeSyms(s, merges[bi].a, merges[bi].b); }
    return s;
  }
  function vis(t) { return t.replace(/ /g, '_'); }

  W.bpeTrainer = function (host) {
    Book.head(host, 'Learn a BPE vocabulary, one merge at a time', 'Edit the training text, then press “Merge”. Each press glues the most frequent neighbouring pair of symbols into one new symbol. A leading space belongs to the word that follows it and is drawn as “_”. Then type any word to see how the learned merges split it.');
    let n = 0;
    const ta = el('textarea', { rows: 3, maxlength: 1500, style: 'width:100%;box-sizing:border-box;font:13px var(--font-mono);padding:6px' }, host);
    ta.value = 'low lower lowest slow slower slowest new newer newest show shower showing the low slow show is the newest show';
    const ctr = el('div', { class: 'controls' }, host);
    Book.button(ctr, 'Merge ▸', function () { n = Math.min(300, n + 1); draw(); });
    Book.button(ctr, '+10 merges', function () { n = Math.min(300, n + 10); draw(); });
    Book.button(ctr, 'Reset', function () { n = 0; draw(); });
    const inp = el('input', { type: 'text', value: 'slowest shower', style: 'flex:1;min-width:160px;' + MONO }, el('label', { text: 'split this: ', style: 'display:flex;flex:1;align-items:center;gap:6px;min-width:220px' }, ctr));
    const box = el('div', null, host), note = U.out(host);
    ta.addEventListener('input', function () { n = 0; draw(); }); inp.addEventListener('input', draw);
    function chipRow(label, items, hl) { const d = el('div', { class: 'tokrow', style: 'align-items:center;margin:4px 0' }, box); el('span', { text: label, style: 'font:600 12px var(--font-ui);color:var(--muted);min-width:92px' }, d); items.forEach(function (t, i) { el('span', { class: 'chip' + (hl && hl(i) ? ' hl' : ''), text: t }, d); }); return d; }
    function draw() {
      box.innerHTML = '';
      const R = bpeTrain(ta.value, n); n = R.merges.length;
      if (!R.words.length) { note.innerHTML = 'Type some training text first.'; return; }
      let total = 0; R.words.forEach(function (w) { total += w.syms.length * w.c; });
      chipRow('merges so far', R.merges.length ? R.merges.map(function (m, i) { return (i + 1) + ': ' + vis(m.a) + ' + ' + vis(m.b) + ' (' + m.n + '×)'; }).slice(-12) : ['none yet: every symbol is one character'], function (i) { return R.merges.length && i === Math.min(12, R.merges.length) - 1; });
      chipRow('next candidates', R.next.length ? R.next.map(function (p) { return p[0].split('\u0001').map(vis).join(' + ') + ' (' + p[1] + '×)'; }) : ['no pair left: every word is one token'], function (i) { return R.next.length && i === 0; });
      const seq = []; chunks(ta.value).slice(0, 14).forEach(function (w) { bpeEncode(w, R.merges).forEach(function (t) { seq.push(vis(t)); }); });
      chipRow('text as tokens', seq.slice(0, 48));
      const typed = chunks(inp.value).slice(0, 8), out = []; typed.forEach(function (w) { bpeEncode(w, R.merges).forEach(function (t) { out.push(vis(t)); }); });
      chipRow('your word', out.length ? out.slice(0, 40) : ['(type a word)']);
      note.innerHTML = 'Vocabulary: <b>' + (R.base + n) + '</b> symbols = ' + R.base + ' single characters + ' + n + ' merges. The training text is now <b>' + total + '</b> tokens long.' +
        (R.merges.length > 12 ? ' (Showing the last 12 merges.)' : '') +
        ' Toy: GPT-2 and GPT-3 start from the 256 possible byte values instead of the characters of one sentence, so no text is ever “unknown”, and they keep merging on a huge corpus until the vocabulary has 50,257 entries.';
    }
    draw();
  };

  // ------------------------------------------------------------------ Ch. 2: words → tokens → share of the context
  W.tokenBudget = function (host) {
    Book.head(host, 'How much text fits in 2,048 tokens?', 'The paper says its tokens are, on average, about 0.7 words each (§3.9.2), and every GPT-3 model reads at most 2,048 tokens at once (Table 2.1). Set the length of a text, then the length of one demonstration.');
    const WPT = 0.7, CTX = 2048;   // §3.9.2 and Table 2.1
    let n = 500, wd = 30;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'words of text:', 0, 3000, 10, n, function (v) { n = v; draw(); });
    Book.slider(ctr, 'words per demonstration:', 5, 300, 5, wd, function (v) { wd = v; draw(); });
    function draw() {
      box.innerHTML = '';
      const tok = Math.round(n / WPT), frac = tok / CTX, over = tok > CTX, svg = U.svg(box, 600, 58);
      U.box(svg, 10, 8, 580, 24, { r: 4 });
      S('rect', { x: 10, y: 8, width: Math.max(0, 580 * Math.min(1, frac)), height: 24, rx: 4, fill: over ? C.red : 'var(--accent)' }, svg);
      U.text(svg, 10, 50, '0', { a: 'start', s: 11 }); U.text(svg, 590, 50, '2,048 tokens', { a: 'end', s: 11 });
      U.text(svg, 300, 50, U.int(tok) + ' tokens = ' + U.pct(frac, 0) + ' of the context', { s: 12, b: true });
      const per = wd / WPT, K = Math.floor(CTX / per);
      note.innerHTML = U.int(n) + ' words ÷ 0.7 ≈ <b>' + U.int(tok) + ' tokens</b>' + (over ? ', which is ' + U.int(tok - CTX) + ' more than the model can read at once: the text must be cut.' : '.') +
        ' A demonstration of ' + wd + ' words is about ' + Math.round(per) + ' tokens, so about <b>' + K + '</b> of them fill the whole context. The paper typically uses K = 10 to 100 demonstrations (§2). Our calculation from the paper’s average; real texts vary.';
    }
    draw();
  };

  // ------------------------------------------------------------------ Ch. 3: a toy embedding table
  W.embedLookup = function (host) {
    Book.head(host, 'Look up two rows, then compare them', 'A hand-made toy embedding table: 8 tokens, 4 numbers each (orange positive, blue negative). Pick two tokens. Each id selects one row; the dot product and the cosine similarity of the two rows are computed below.');
    const T = [['_cat', [0.9, 0.1, 0.7, -0.2]], ['_dog', [0.8, 0.2, 0.8, -0.1]], ['_lion', [0.9, -0.3, 0.5, -0.4]], ['_Paris', [-0.6, 0.9, 0.1, 0.3]], ['_London', [-0.5, 0.8, 0.2, 0.4]], ['_France', [-0.7, 0.7, -0.1, 0.6]], ['_ran', [0.1, -0.2, -0.8, -0.7]], ['_walked', [0.2, -0.1, -0.7, -0.8]]];
    let a = 0, b = 1;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    const opts = T.map(function (t, i) { return { value: i, label: 'id ' + i + '  ' + t[0] }; });
    function idx(v) { const i = Math.round(+v); return i >= 0 && i < T.length ? i : 0; }
    Book.select(ctr, 'token A:', opts, a, function (v) { a = idx(v); draw(); });
    Book.select(ctr, 'token B:', opts, b, function (v) { b = idx(v); draw(); });
    function draw() {
      box.innerHTML = '';
      T.forEach(function (t, i) {
        const on = i === a || i === b, r = el('div', { style: 'display:flex;align-items:center;gap:8px;margin:2px 0;padding:1px 4px;border-radius:4px;' + (on ? 'outline:2px solid ' + (i === a ? C.orange : C.blue) : 'opacity:.5') }, box);
        el('span', { text: i + '  ' + t[0] + (i === a ? '  ← A' : '') + (i === b ? '  ← B' : ''), style: 'font:12.5px var(--font-mono);width:132px;white-space:pre' }, r);
        U.strip(r, t[1], { cell: 38, max: 1, numbers: true, digits: 1, maxw: 160 });
      });
      const x = T[a][1], y = T[b][1]; let d = 0, xx = 0, yy = 0;
      x.forEach(function (v, i) { d += v * y[i]; xx += v * v; yy += y[i] * y[i]; });
      const cos = d / Math.sqrt(xx * yy);
      note.innerHTML = 'A · B = ' + x.map(function (v, i) { return '(' + U.f(v, 1) + ')(' + U.f(y[i], 1) + ')'; }).join(' + ') + ' = <b>' + U.f(d, 2) + '</b>. Lengths: |A| = ' + U.f(Math.sqrt(xx), 2) + ', |B| = ' + U.f(Math.sqrt(yy), 2) + '. Cosine = ' + U.f(d, 2) + ' ÷ (' + U.f(Math.sqrt(xx), 2) + ' × ' + U.f(Math.sqrt(yy), 2) + ') = <b>' + U.f(cos, 2) + '</b>' +
        (a === b ? ' (a row compared with itself always gives 1).' : cos > 0.7 ? ': the rows point almost the same way.' : cos < -0.2 ? ': the rows point apart.' : ': weakly related.') + ' Toy numbers, written by hand. GPT-3’s real table has 50,257 rows of 12,288 learned numbers.';
    }
    draw();
  };

  // ------------------------------------------------------------------ Ch. 4: GELU (tanh form of gpt-2 src/model.py L25–26) against ReLU
  function gelu(x) { return 0.5 * x * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (x + 0.044715 * x * x * x))); }
  W.geluPlot = function (host) {
    Book.head(host, 'GELU against ReLU', 'Move x. Grey: ReLU, max(0, x). Orange: GELU in the tanh form of the GPT-2 code. They agree far from zero and differ around it, where GELU is smooth and dips below zero.');
    let x = -0.75;
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'x =', -4, 4, 0.05, x, function (v) { x = v; draw(); }, function (v) { return U.f(v, 2); });
    const xs = []; for (let i = 0; i <= 160; i++) xs.push(-4 + i * 0.05);
    let mn = 0, at = 0; for (let v = -4; v <= 0; v += 0.001) if (gelu(v) < mn) { mn = gelu(v); at = v; }
    function draw() {
      U.lines(chart, [
        { name: 'ReLU max(0, x)', color: C.grey, points: xs.map(function (v) { return [v, Math.max(0, v)]; }) },
        { name: 'GELU (tanh form, model.py L26)', color: C.orange, points: xs.map(function (v) { return [v, gelu(v)]; }) },
        { name: 'your x', color: C.red, points: [[x, gelu(x)]], marker: 'circle', r: 5 }
      ], { height: 230, xmin: -4, xmax: 4, ymin: -1, ymax: 4, xticks: [-4, -2, 0, 2, 4], yticks: 5, ydec: 0, xlabel: 'x' });
      const inner = Math.sqrt(2 / Math.PI) * (x + 0.044715 * x * x * x);
      note.innerHTML = 'x = ' + U.f(x, 2) + ' → inside the tanh: ' + U.f(inner, 3) + ' → tanh = ' + U.f(Math.tanh(inner), 4) + ' → GELU = 0.5 · x · (1 + tanh) = <b>' + U.f(gelu(x), 4) + '</b>. ReLU gives <b>' + U.f(Math.max(0, x), 4) + '</b>. The lowest point of GELU is ' + U.f(mn, 3) + ' at x ≈ ' + U.f(at, 2) + ' (computed here).';
    }
    draw();
  };

  // ------------------------------------------------------------------ Ch. 6: loss and perplexity
  W.lossPerplexity = function (host) {
    Book.head(host, 'From one probability to a loss, from a sentence to a perplexity', 'Top: the probability the model gave to the right token, and the loss −ln p it pays. Bottom: a sentence of six tokens. Set the probability the model gave to each right token; the mean loss and the perplexity follow.');
    const TOK = ['The', '_cat', '_sat', '_on', '_the', '_mat'], p = [0.05, 0.02, 0.1, 0.3, 0.4, 0.2];
    let p1 = 0.25; const sl = [];
    const c1 = el('div', { class: 'controls' }, host), chart = el('div', null, host), o1 = U.out(host);
    Book.slider(c1, 'p(right token) =', 0.01, 1, 0.01, p1, function (v) { p1 = v; drawTop(); }, function (v) { return U.f(v, 2); });
    const curve = []; for (let i = 1; i <= 100; i++) curve.push([i / 100, -Math.log(i / 100)]);
    function drawTop() {
      U.lines(chart, [{ name: 'loss = −ln p', color: C.red, points: curve }, { name: 'your p', color: C.orange, points: [[p1, -Math.log(p1)]], marker: 'circle', r: 5 }], { height: 190, xmin: 0, xmax: 1, ymin: 0, ymax: 5, xticks: [0, 0.25, 0.5, 0.75, 1], yticks: 5, ydec: 0, xlabel: 'probability given to the right token' });
      o1.innerHTML = 'p = ' + U.f(p1, 2) + ' → loss = −ln ' + U.f(p1, 2) + ' = <b>' + U.f(-Math.log(p1), 3) + '</b>. That is the surprise of someone choosing among 1 ÷ ' + U.f(p1, 2) + ' = ' + U.f(1 / p1, 1) + ' equally likely options.';
    }
    const c2 = el('div', { class: 'controls' }, host);
    TOK.forEach(function (t, i) { sl.push(Book.slider(c2, 'p(' + t + ')', 0.001, 1, 0.001, p[i], function (v) { p[i] = v; drawBot(); }, function (v) { return U.f(v, 3); })); });
    const c3 = el('div', { class: 'controls' }, host);
    function preset(label, ppl) { Book.button(c3, label, function () { sl.forEach(function (s) { setSlider(s, (1 / ppl).toFixed(3)); }); }); }
    preset('All tokens at 1/20.5 (GPT-3 on PTB)', 20.5); preset('All at 1/35.8 (previous best)', 35.8); preset('All at 1/2', 2);
    const tab = el('div', null, host), o2 = U.out(host), ref = el('div', null, host);
    function drawBot() {
      tab.innerHTML = ''; let sum = 0;
      const rows = TOK.map(function (t, i) { const q = Math.max(0.001, Math.min(1, p[i] || 0.001)), l = -Math.log(q); sum += l; return [t, U.f(q, 3), U.f(l, 3)]; });
      U.table(tab, ['right token', 'probability the model gave it', 'loss −ln p'], rows);
      const mean = sum / TOK.length, ppl = Math.exp(mean);
      o2.innerHTML = 'Mean loss = ' + U.f(sum, 3) + ' ÷ ' + TOK.length + ' = <b>' + U.f(mean, 3) + '</b>. Perplexity = e^' + U.f(mean, 3) + ' = <b>' + U.f(ppl, 2) + '</b>. On average the model was as unsure as if it had to pick among about ' + U.f(ppl, 1) + ' equally likely tokens at every step. Toy sentence, your numbers.';
    }
    // paper values: PTB from Table 3.1; LAMBADA from Table 3.2 (= Table H.1, read from GD when present)
    const L = (GD.H1 || []).filter(function (r) { return r.name === 'LAMBADA' && r.metric === 'ppl'; })[0] || { sota: 8.63, zero: [0, 0, 0, 0, 0, 0, 0, 3.00], one: [0, 0, 0, 0, 0, 0, 0, 3.35], few: [0, 0, 0, 0, 0, 0, 0, 1.92] };
    const REF = [['Penn Tree Bank, previous best (GPT-2), Table 3.1', 35.8], ['Penn Tree Bank, GPT-3 zero-shot, Table 3.1', 20.5], ['LAMBADA, previous best, Table 3.2', L.sota], ['LAMBADA, GPT-3 zero-shot', L.zero[7]], ['LAMBADA, GPT-3 one-shot', L.one[7]], ['LAMBADA, GPT-3 few-shot', L.few[7]]];
    U.table(ref, ['in the paper', 'perplexity', 'mean loss = ln(perplexity), our calculation', 'like choosing among'], REF.map(function (r) { return [r[0], U.f(r[1], 2), U.f(Math.log(r[1]), 2), U.f(r[1], 1) + ' equally likely tokens']; }));
    drawTop(); drawBot();
  };

  // ------------------------------------------------------------------ Ch. 8: a language model made by counting pairs
  const LM_DEFAULT = 'the cat sat on the mat . the dog sat on the rug . the cat saw the dog . the dog saw the cat on the mat . a cat sat on a rug . the dog ran to the cat . a dog ran on the mat .';
  let lmText = LM_DEFAULT;   // shared: chainRule scores sentences with whatever text bigramLM currently holds
  function lmTokens(text) { return String(text).toLowerCase().match(/[\p{L}\p{N}']+|[.!?,;]/gu) || []; }
  // counts of "b follows a"; the text is treated as starting after a full stop
  function lmBuild(text) {
    const t = lmTokens(text).slice(0, 3000), next = new Map(), tot = new Map(), freq = new Map(); let prev = '.';
    t.forEach(function (w) { if (!next.has(prev)) next.set(prev, new Map()); const m = next.get(prev); m.set(w, (m.get(w) || 0) + 1); tot.set(prev, (tot.get(prev) || 0) + 1); freq.set(w, (freq.get(w) || 0) + 1); prev = w; });
    return { n: t.length, next: next, tot: tot, freq: freq, dist: function (a) { const m = next.get(a); return m ? Array.from(m).map(function (e) { return { w: e[0], c: e[1], p: e[1] / tot.get(a) }; }).sort(function (x, y) { return y.c - x.c; }) : []; }, prob: function (a, b) { const m = next.get(a); return m && m.get(b) ? m.get(b) / tot.get(a) : 0; } };
  }

  W.bigramLM = function (host) {
    Book.head(host, 'A language model made by counting', 'Edit the training text. The model counts which token follows which. Click a token to see the probabilities of the next token after it. The generated line starts from that token and samples each next token from those probabilities; change the seed for a different draw.');
    let cur = 'the', seed = 1;
    const ta = el('textarea', { rows: 3, maxlength: 3000, style: 'width:100%;box-sizing:border-box;font:13px var(--font-mono);padding:6px' }, host); ta.value = lmText;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), bars = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'seed:', 1, 30, 1, seed, function (v) { seed = v; draw(); });
    Book.button(ctr, 'Restore the starting text', function () { ta.value = LM_DEFAULT; draw(); });
    ta.addEventListener('input', draw);
    function draw() {
      box.innerHTML = ''; bars.innerHTML = ''; lmText = ta.value;
      const M = lmBuild(lmText);
      if (M.n < 2) { note.innerHTML = 'Type at least two words of training text.'; return; }
      const voc = Array.from(M.freq).sort(function (x, y) { return y[1] - x[1]; }).map(function (e) { return e[0]; });
      if (!M.freq.has(cur)) cur = voc[0];
      U.words(box, voc.slice(0, 28).map(function (w) { return { w: w, cls: w === cur ? 'hl' : '', on: function () { cur = w; draw(); } }; }), 'after…');
      const d = M.dist(cur);
      if (d.length) U.hbars(bars, d.slice(0, 8).map(function (x) { return { label: x.w, value: x.p, note: U.pct(x.p, 0) + '  (' + x.c + ' of ' + M.tot.get(cur) + ')' }; }), { max: 1, labelW: 90, ticks: [0, 0.5, 1] });
      const r = rng(seed * 7919), gen = [cur]; let w = cur;
      for (let i = 0; i < 24; i++) { const dd = M.dist(w); if (!dd.length) break; w = dd[pick(dd.map(function (x) { return x.p; }), r)].w; gen.push(w); }
      note.innerHTML = (d.length ? 'After “' + U.esc(cur) + '” the text continues ' + M.tot.get(cur) + ' times, with ' + d.length + ' different tokens. ' : 'Nothing ever follows “' + U.esc(cur) + '” in this text, so the model has no guess. ') +
        'Sampled with seed ' + seed + ': <b>' + U.esc(gen.join(' ')) + '</b>. ' + M.n + ' training tokens, ' + voc.length + ' different ones. This model looks back one token only (a “bigram” model); GPT-3 can look back over a context of up to 2,048 tokens.';
    }
    draw();
  };

  W.chainRule = function (host) {
    Book.head(host, 'The probability of a whole sentence', 'Type a sentence. The counting model of the widget above (with its current training text) gives each token a probability given the token before it. The sentence’s probability is the product of all of them; its logarithm is the sum of their logarithms.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    const inp = el('input', { type: 'text', value: 'the cat sat on the rug .', style: 'flex:1;min-width:160px;' + MONO }, ctr);
    Book.button(ctr, 'Recompute', draw);
    ['the dog saw the cat .', 'the mat sat on the dog .', 'cat the on sat .'].forEach(function (s) { Book.button(ctr, s, function () { inp.value = s; draw(); }); });
    inp.addEventListener('input', draw);
    function draw() {
      box.innerHTML = '';
      const M = lmBuild(lmText), t = lmTokens(inp.value).slice(0, 30);
      if (M.n < 2) { note.innerHTML = 'The widget above has no training text.'; return; }
      if (!t.length) { note.innerHTML = 'Type a sentence.'; return; }
      let prod = 1, sum = 0, zero = false, prev = '.';
      const rows = t.map(function (w, i) {
        const q = M.prob(prev, w), c = M.next.get(prev) ? (M.next.get(prev).get(w) || 0) : 0, n = M.tot.get(prev) || 0;
        prod *= q; if (q > 0) sum += Math.log(q); else zero = true;
        const row = [String(i + 1), 'P(' + U.esc(w) + ' | ' + U.esc(i ? prev : 'start') + ')', c + ' of ' + n, small(q), q > 0 ? U.f(Math.log(q), 3) : 'not defined', small(prod)];
        prev = w; return row;
      });
      U.table(box, ['i', 'factor', 'count', 'probability', 'ln', 'product so far'], rows);
      note.innerHTML = zero ? 'At least one step was never seen in the training text, so its probability is 0 and the whole product is <b>0</b>. A counting model is that harsh; a neural model gives every token at least a tiny probability.' :
        'Product of the ' + t.length + ' factors = <b>' + small(prod) + '</b>. Sum of the logarithms = <b>' + U.f(sum, 3) + '</b>, and e^' + U.f(sum, 3) + ' = ' + small(Math.exp(sum)) + ', the same number. Mean loss per token = ' + U.f(-sum / t.length, 3) + ', perplexity ' + U.f(Math.exp(-sum / t.length), 2) + '. Toy model; “start” is counted as coming after a full stop.';
    }
    draw();
  };

  // ------------------------------------------------------------------ Ch. 9: temperature, top-k, top-p exactly as gpt-2 src/sample.py
  function topK(logits, k) {   // sample.py L5–22
    if (k === 0) return logits;
    const min = logits.slice().sort(function (a, b) { return b - a; })[Math.min(k, logits.length) - 1];
    return logits.map(function (v) { return v < min ? -1e10 : v; });
  }
  function topP(logits, p) {   // sample.py L25–40
    const sorted = logits.slice().sort(function (a, b) { return b - a; }), pr = softmax(sorted); let cum = 0, cnt = 0;
    pr.forEach(function (q) { cum += q; if (cum <= p + 1e-9) cnt++; });   // 1e-9: rounding guard so that p = 1 keeps everything
    const min = sorted[Math.max(cnt - 1, 0)];
    return logits.map(function (v) { return v < min ? -1e10 : v; });
  }
  W.samplingLab = function (host) {
    Book.head(host, 'Re-shape the distribution, then draw from it', 'A fixed toy distribution for the next word after “The cat sat on the”. Temperature divides the scores; top-k keeps the k best; top-p keeps the best words while their total probability stays within p. Then 200 words are drawn with a seeded generator.');
    const WORDS = ['mat', 'sofa', 'floor', 'bed', 'chair', 'roof', 'table', 'grass', 'moon', 'piano'], Z = [3.2, 2.6, 2.4, 2.0, 1.6, 1.0, 0.7, 0.2, -0.8, -1.5];   // toy scores
    let T = 1, k = 0, p = 1, seed = 1; const N = 200, P0 = softmax(Z);
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'temperature:', 0.1, 2, 0.05, T, function (v) { T = v; draw(); }, function (v) { return U.f(v, 2); });
    Book.slider(ctr, 'top-k:', 0, 10, 1, k, function (v) { k = v; draw(); }, function (v) { return v === 0 ? '0 (off)' : String(v); });
    Book.slider(ctr, 'top-p:', 0.05, 1, 0.05, p, function (v) { p = v; draw(); }, function (v) { return v >= 1 ? '1 (off)' : U.f(v, 2); });
    Book.slider(ctr, 'seed:', 1, 30, 1, seed, function (v) { seed = v; draw(); });
    U.legend(host, [{ name: 'probability after re-shaping', color: C.orange }, { name: 'share of the 200 samples', color: C.green }, { name: 'original probability (temperature 1, nothing cut)', color: C.grey, dash: true }]);
    function draw() {
      box.innerHTML = '';
      const t = Math.max(0.05, T || 1), z = topP(topK(Z.map(function (v) { return v / t; }), Math.max(0, Math.round(k) || 0)), Math.max(0.01, Math.min(1, p || 1))), q = softmax(z);
      const cnt = WORDS.map(function () { return 0; }), r = rng(seed * 104729); for (let i = 0; i < N; i++) cnt[pick(q, r)]++;
      const rh = 30, svg = U.svg(box, 600, WORDS.length * rh + 26, 330), x0 = 70, wmax = 380, X = function (v) { return x0 + wmax * v; };
      [0, 0.25, 0.5, 0.75, 1].forEach(function (v) { S('line', { x1: X(v), x2: X(v), y1: 2, y2: WORDS.length * rh + 4, stroke: 'var(--line)' }, svg); U.text(svg, X(v), WORDS.length * rh + 20, U.pct(v, 0), { s: 11 }); });
      let kept = 0;
      WORDS.forEach(function (w, i) {
        const y = 4 + i * rh, cut = q[i] < 1e-9; if (!cut) kept++;
        U.text(svg, x0 - 8, y + 16, w, { a: 'end', s: 12.5, c: cut ? 'var(--muted)' : '' });
        S('rect', { x: x0, y: y + 3, width: Math.max(0.5, wmax * q[i]), height: 11, rx: 2, fill: C.orange }, svg);
        S('rect', { x: x0, y: y + 16, width: Math.max(0.5, wmax * cnt[i] / N), height: 6, rx: 2, fill: C.green }, svg);
        S('line', { x1: X(P0[i]), x2: X(P0[i]), y1: y + 1, y2: y + 24, stroke: C.grey, 'stroke-width': 2, 'stroke-dasharray': '3 2' }, svg);
        U.text(svg, Math.max(X(q[i]), X(P0[i]), X(cnt[i] / N)) + 8, y + 16, cut ? 'cut' : U.pct(q[i], 1) + ' · ' + cnt[i] + '/' + N, { a: 'start', s: 11.5 });
      });
      let H = 0; q.forEach(function (v) { if (v > 1e-12) H -= v * Math.log(v); });
      note.innerHTML = '<b>' + kept + '</b> of ' + WORDS.length + ' words can still be drawn. The top word has probability ' + U.pct(Math.max.apply(null, q), 1) + ' (it was ' + U.pct(P0[0], 1) + '). The re-shaped distribution is as uncertain as a fair choice among ' + U.f(Math.exp(H), 2) + ' words (its perplexity). ' +
        'Order as in sample.py: divide by the temperature (L64), then top-k (L65), then top-p (L66), then draw (L67). Toy scores; the paper’s own samples use temperature 1 and top-p 0.9.';
    }
    draw();
  };

  // ------------------------------------------------------------------ Ch. 10: model sizes listed in §1 and §7
  W.sizeLadder = function (host) {
    Book.head(host, 'The size race, 2017 to 2020', 'Parameter counts of the language models the paper lists (§1, §7), ending with GPT-3. Switch between a logarithmic scale, where each grid line is 10 times the one before, and a linear scale.');
    // values typed from §1 ("from 100 million parameters … 17 billion") and §7 (213 million for the original Transformer)
    const M = [['Transformer [VSP+17]', 213e6], ['GPT [RNSS18]', 100e6], ['BERT [DCLT18]', 300e6], ['GPT-2 [RWC+19]', 1.5e9], ['Megatron [SPP+19]', 8e9], ['T5 [RSR+19]', 11e9], ['Turing-NLG [Tur20]', 17e9], ['GPT-3 (this paper)', 175e9]];
    let mode = 'log';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'scale:', [{ value: 'log', label: 'logarithmic' }, { value: 'lin', label: 'linear' }], mode, function (v) { mode = v === 'lin' ? 'lin' : 'log'; draw(); });
    function nm(v) { return v >= 1e9 ? (v / 1e9) + ' billion' : (v / 1e6) + ' million'; }
    function draw() {
      const rows = M.map(function (m, i) { return { label: m[0], value: mode === 'log' ? Math.log10(m[1]) : m[1] / 1e9, note: nm(m[1]), color: i === M.length - 1 ? C.red : 'var(--accent)', bold: i === M.length - 1 }; });
      if (mode === 'log') U.hbars(box, rows, { min: 7, max: 12, ticks: [7, 8, 9, 10, 11, 12], tickFmt: function (t) { return U.p10(t); }, labelW: 150 });
      else U.hbars(box, rows, { max: 200, ticks: [0, 50, 100, 150, 200], tickFmt: function (t) { return t + 'B'; }, labelW: 150 });
      note.innerHTML = '175 billion ÷ 17 billion = ' + U.f(175 / 17, 1) + ' (our calculation): GPT-3 has “10x more” parameters “than any previous non-sparse language model” (Abstract). From the first GPT to GPT-3 the factor is ' + U.int(175e9 / 100e6) + '. ' + (mode === 'lin' ? 'On a linear scale every earlier model is a sliver: that is why such charts use a logarithmic scale.' : 'On this scale equal steps are equal factors.');
    }
    draw();
  };

  // ------------------------------------------------------------------ Ch. 10: labelled examples used on SuperGLUE (Fig. 3.8 caption)
  W.labelsNeeded = function (host) {
    Book.head(host, 'How many labelled examples each approach used on SuperGLUE', 'From the caption of the paper’s Fig. 3.8. Bars are on a logarithmic scale. Choose K, the number of examples GPT-3 sees per task in its context, to move the GPT-3 bar.');
    // approximate dev scores read off Fig. 3.8 (right panel), listed in the inventory
    const SC = { 0: 58, 1: 69, 2: 69, 3: 69, 4: 70, 8: 71.5, 16: 72.3, 32: 73.2 };
    let K = 32;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'GPT-3 examples per task, K:', Object.keys(SC).map(function (x) { return { value: x, label: x === '0' ? '0 (zero-shot)' : x === '1' ? '1 (one-shot)' : x + ' (few-shot)' }; }), K, function (v) { K = SC[v] != null ? +v : 32; draw(); });
    function draw() {
      const tot = K * 8;
      const rows = [
        { label: 'BERT++ (fine-tuned)', value: Math.log10(630e3), note: '630,000', color: C.grey },
        { label: 'BERT-Large (fine-tuned)', value: Math.log10(125e3), note: '125,000', color: C.grey },
        { label: 'GPT-3, K = ' + K, value: tot ? Math.log10(tot) : 0, note: tot ? U.int(tot) + ' = ' + K + ' × 8 tasks' : '0 (no bar on a log scale)', color: C.red, bold: true }
      ];
      U.hbars(box, rows, { min: 0, max: 6.6, ticks: [0, 1, 2, 3, 4, 5, 6], tickFmt: function (t) { return U.p10(t); }, labelW: 160 });
      note.innerHTML = 'With K = ' + K + ', GPT-3 reads ' + U.int(tot) + ' labelled examples in all and its weights never change. ' + (tot ? 'Fine-tuned BERT-Large used 125,000, which is ' + U.int(125e3 / tot) + ' times more (our calculation). ' : '') +
        'SuperGLUE dev score of GPT-3 at this K: about ' + SC[K] + ' (read off the figure). Reference lines in the same figure: BERT-Large about 69, BERT++ about 71.5 (read off the figure; those are test-set numbers, so the comparison is not exact, as the caption warns).' + (K === 32 ? ' K = 32 is the paper’s setting: 256 examples over the 8 tasks.' : '');
    }
    draw();
  };

  // ------------------------------------------------------------------ Ch. 11: exact match, token F1, BLEU
  function squadNorm(s) { return String(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\b(a|an|the)\b/g, ' ').split(/\s+/).filter(Boolean); }
  function bleuTok(s) { return String(s).toLowerCase().match(/[\p{L}\p{N}']+|[^\s\p{L}\p{N}]/gu) || []; }
  function bag(a) { const m = new Map(); a.forEach(function (x) { m.set(x, (m.get(x) || 0) + 1); }); return m; }
  function overlap(a, b) { const A = bag(a), B = bag(b); let n = 0; A.forEach(function (c, w) { n += Math.min(c, B.get(w) || 0); }); return n; }
  function grams(t, n) { const o = []; for (let i = 0; i + n <= t.length; i++) o.push(t.slice(i, i + n).join(' ')); return o; }
  W.metricLab = function (host) {
    Book.head(host, 'Score an answer three ways', 'Type what the model wrote and what the reference answer is. Exact match and token F1 are computed as for SQuAD; BLEU is computed on this one pair with n-grams of length 1 to 4 and the brevity penalty. Every step is shown.');
    const ctr = el('div', { class: 'controls' }, host);
    const pr = el('input', { type: 'text', value: 'The cat sat on the mat today.', style: 'flex:1;min-width:160px;' + MONO }, el('label', { text: 'prediction: ', style: 'display:flex;flex:1;align-items:center;gap:6px;min-width:240px' }, ctr));
    const rf = el('input', { type: 'text', value: 'the cat sat on the red mat', style: 'flex:1;min-width:160px;' + MONO }, el('label', { text: 'reference: ', style: 'display:flex;flex:1;align-items:center;gap:6px;min-width:240px' }, ctr));
    const c2 = el('div', { class: 'controls' }, host);
    [['the Eiffel Tower', 'Eiffel Tower'], ['in Paris, France', 'Paris'], ['the cat sat on the red mat', 'the cat sat on the red mat'], ['mat the on sat cat the', 'the cat sat on the mat']].forEach(function (e, i) { Book.button(c2, 'Example ' + (i + 1), function () { pr.value = e[0]; rf.value = e[1]; draw(); }); });
    const box = el('div', null, host), note = U.out(host);
    pr.addEventListener('input', draw); rf.addEventListener('input', draw);
    function draw() {
      box.innerHTML = '';
      const a = squadNorm(pr.value.slice(0, 400)), b = squadNorm(rf.value.slice(0, 400)), c = bleuTok(pr.value.slice(0, 400)), r = bleuTok(rf.value.slice(0, 400));
      if (!c.length || !r.length) { note.innerHTML = 'Type a prediction and a reference answer.'; return; }
      const em = a.join(' ') === b.join(' ') ? 1 : 0, ov = overlap(a, b), P = a.length ? ov / a.length : 0, R = b.length ? ov / b.length : 0, F = !a.length && !b.length ? 1 : P + R ? 2 * P * R / (P + R) : 0;
      U.table(box, ['SQuAD-style scoring', 'value'], [
        ['prediction, normalised', '<code>' + U.esc(a.join(' ') || '(empty)') + '</code>'], ['reference, normalised', '<code>' + U.esc(b.join(' ') || '(empty)') + '</code>'],
        ['exact match', '<b>' + em + '</b>'], ['shared words', String(ov)],
        ['precision = shared ÷ predicted words', ov + ' ÷ ' + a.length + ' = ' + U.f(P, 3)], ['recall = shared ÷ reference words', ov + ' ÷ ' + b.length + ' = ' + U.f(R, 3)],
        ['F1 = 2PR ÷ (P + R)', '<b>' + U.f(F, 3) + '</b>']]);
      let logsum = 0, dead = false; const rows = [];
      for (let n = 1; n <= 4; n++) {
        const g = grams(c, n), m = overlap(g, grams(r, n)), pn = g.length ? m / g.length : 0;
        if (pn > 0) logsum += Math.log(pn) / 4; else dead = true;
        rows.push([n + '-grams', g.length ? m + ' of ' + g.length + ' found in the reference' : 'the prediction is shorter than ' + n + ' tokens', g.length ? U.f(pn, 3) : '0']);
      }
      const bp = c.length > r.length ? 1 : Math.exp(1 - r.length / c.length), bleu = dead ? 0 : bp * Math.exp(logsum);
      rows.push(['brevity penalty', c.length + ' predicted tokens, ' + r.length + ' reference tokens: ' + (c.length > r.length ? 'longer, no penalty' : 'e^(1 − ' + r.length + '/' + c.length + ')'), U.f(bp, 3)]);
      rows.push(['<b>BLEU</b> = penalty × geometric mean of the four precisions', dead ? 'one precision is 0, so the geometric mean is 0' : U.f(bp, 3) + ' × ' + U.f(Math.exp(logsum), 3), '<b>' + U.f(100 * bleu, 1) + '</b> (on the 0 to 100 scale)']);
      U.table(box, ['BLEU, step by step', 'count', 'value'], rows);
      note.innerHTML = 'EM <b>' + em + '</b> · F1 <b>' + U.f(F, 3) + '</b> · BLEU <b>' + U.f(100 * bleu, 1) + '</b>. SQuAD normalisation: lower case, no punctuation, no “a”, “an”, “the”. BLEU here keeps those and is computed on a single sentence without smoothing; the paper’s BLEU scores are computed over a whole test set with the script multi-bleu.perl (Table 3.4), where short n-gram droughts in one sentence do not zero the score.';
    }
    draw();
  };
})();
