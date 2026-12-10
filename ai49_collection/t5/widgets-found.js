/* Part I widgets (foundations): taskFormatter (signature tool 1), pieceTokenizer, embedLookup, reluPlot, xentLab, transferBars,
   seq2seqFlow, teacherForcing, metricLab, boldRule. Paper numbers come from window.TD (paper-data.js). */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, TD = window.TD;
  function pre(parent, text, label) {
    const box = el('div', { style: 'margin:6px 0' }, parent);
    if (label) el('div', { text: label, style: 'font:600 12px var(--font-ui);color:var(--muted);margin-bottom:2px' }, box);
    el('pre', { text: text, style: 'font:12.5px/1.45 var(--font-mono);background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:7px 10px;margin:0;white-space:pre-wrap;word-break:break-word' }, box);
    return box;
  }
  function field(parent, label, value, on, rows) {
    const lab = el('label', { style: 'display:block;margin:4px 0;font:12.5px var(--font-ui)' }, parent);
    el('span', { text: label, style: 'display:block;color:var(--muted);font-weight:600' }, lab);
    const t = el(rows ? 'textarea' : 'input', rows ? { rows: rows, style: 'width:100%;box-sizing:border-box;font:13px var(--font-mono)' } : { type: 'text', style: 'width:100%;box-sizing:border-box;font:13px var(--font-mono)' }, lab);
    t.value = value; t.addEventListener('input', function () { on(t.value); }); return t;
  }

  // ---------- Ch. 1: the text-to-text formatter (signature tool) ----------
  // Formats follow t5/data/preprocessors.py: glue() joins "name key1: v1 key2: v2" with feature keys sorted by name (as in App. D).
  const TASKS = [
    { id: 'ende', name: 'Translation, English → German (WMT)', f: [['English', 'That is good.'], ['German (target)', 'Das ist gut.']], fmt: function (v) { return ['translate English to German: ' + v[0], v[1]]; } },
    { id: 'sum', name: 'Summarisation (CNN/Daily Mail)', f: [['Article', 'The city council met on Monday and voted to open a new public library in the old train station. Work starts in spring.', 3], ['Summary (target)', 'council votes to turn old station into library.']], fmt: function (v) { return ['summarize: ' + v[0], v[1]]; } },
    { id: 'cola', name: 'Acceptability (CoLA)', f: [['Sentence', 'John made Bill master of himself.'], ['Label', 'acceptable', ['acceptable', 'unacceptable']]], fmt: function (v) { return ['cola sentence: ' + v[0], v[1]]; } },
    { id: 'sst2', name: 'Sentiment (SST-2)', f: [['Sentence', 'a gorgeous, witty, seductive movie.'], ['Label', 'positive', ['positive', 'negative']]], fmt: function (v) { return ['sst2 sentence: ' + v[0], v[1]]; } },
    { id: 'stsb', name: 'Similarity score (STS-B)', f: [['Sentence 1', 'A man is playing a flute.'], ['Sentence 2', 'A man is playing a guitar.'], ['Score 0–5 (raw label)', '2.57']], fmt: function (v) { const x = parseFloat(v[2]); return ['stsb sentence1: ' + v[0] + ' sentence2: ' + v[1], isFinite(x) ? (Math.round(x * 5) / 5).toFixed(1) : '?']; } },
    { id: 'mnli', name: 'Inference (MNLI)', f: [['Premise', 'I hate pigeons.'], ['Hypothesis', 'My feelings towards pigeons are filled with animosity.'], ['Label', 'entailment', ['entailment', 'neutral', 'contradiction']]], fmt: function (v) { return ['mnli hypothesis: ' + v[1] + ' premise: ' + v[0], v[2]]; }, note: 'Keys in sorted order, as the code and Appendix D do. The paper’s §2.4 example writes the premise first; the order is only a convention the model learns.' },
    { id: 'qqp', name: 'Paraphrase (QQP)', f: [['Question 1', 'Why do I easily get bored of my friends?'], ['Question 2', 'Why do I get bored of friends so quickly?'], ['Label', 'duplicate', ['duplicate', 'not_duplicate']]], fmt: function (v) { return ['qqp question1: ' + v[0] + ' question2: ' + v[1], v[2]]; }, note: 'This exact example is the docstring of <code>glue()</code> in preprocessors.py.' },
    { id: 'squad', name: 'Question answering (SQuAD)', f: [['Question', 'Where is the library going?'], ['Context', 'The city council voted to open a new public library in the old train station.', 2], ['Answer (target)', 'the old train station']], fmt: function (v) { return ['question: ' + v[0] + ' context: ' + v[1], v[2]]; } },
    { id: 'wsc', name: 'Pronoun resolution (WSC)', f: [['Text with the pronoun in *stars*', 'The city councilmen refused the demonstrators a permit because *they* feared violence.'], ['Referent (target)', 'The city councilmen']], fmt: function (v) { return ['wsc: ' + v[0], v[1]]; } }
  ];
  W.taskFormatter = function (host) {
    Book.head(host, 'Every task as text in, text out', 'Pick a task and edit its raw fields. Below: the exact input string the encoder reads and the target string the decoder must write, built as the authors’ preprocessing builds them (formats from Appendix D and <code>preprocessors.py</code>).');
    const ctr = el('div', { class: 'controls' }, host), form = el('div', null, host), out = el('div', null, host);
    let cur = TASKS[0], vals;
    Book.select(ctr, 'task:', TASKS.map(function (t) { return { value: t.id, label: t.name }; }), cur.id, function (x) { cur = TASKS.filter(function (t) { return t.id === x; })[0]; build(); });
    function build() {
      form.innerHTML = ''; vals = cur.f.map(function (f) { return f[1]; });
      cur.f.forEach(function (f, i) {
        if (Array.isArray(f[2])) Book.select(form, f[0] + ':', f[2].map(function (x) { return { value: x, label: x }; }), f[1], function (x) { vals[i] = x; draw(); });
        else field(form, f[0], f[1], function (x) { vals[i] = x; draw(); }, f[2]);
      });
      draw();
    }
    function draw() {
      out.innerHTML = ''; const io = cur.fmt(vals);
      pre(out, io[0], 'input (encoder reads)'); pre(out, io[1], 'target (decoder writes)');
      const n = el('div', { class: 'out' }, out);
      n.innerHTML = 'Input: ' + io[0].split(/\s+/).filter(Boolean).length + ' words; target: ' + io[1].split(/\s+/).filter(Boolean).length + ' word(s). The same network, loss and decoding serve every task; only the prefix tells them apart.' + (cur.note ? '<br>' + cur.note : '');
    }
    build();
  };

  // ---------- Ch. 2: a greedy longest-match sub-word tokenizer ----------
  const PIECES = ('▁the ▁a ▁an ▁of ▁to ▁and ▁in ▁is ▁it ▁that ▁for ▁you ▁me ▁your ▁party ▁last ▁week ▁thank ▁invit ▁translat ▁english ▁german ▁summar ▁sentence ▁good ' +
    '▁that ▁this ▁trans ▁form ▁er ▁learn ▁model ▁text ▁un ▁re ▁pre ▁train ▁tun ▁fine ▁data ▁set ▁big ▁small ▁fox ▁cat ▁dog ▁zoo ▁tuba ▁back ▁pack ▁large ▁fit ▁most ' +
    'ing ed er ers s es ly ion ation ize ise able ment ness ful less ize d e t a o i n r l c h u m p g b y k w v f x z j q ' +
    '. , : ? ! ▁ 0 1 2 3 4 5 6 7 8 9').split(' ').filter(Boolean);
  const PSET = new Set(PIECES), PMAX = Math.max.apply(null, PIECES.map(function (p) { return p.length; }));
  const PID = {}; PIECES.forEach(function (p, i) { if (PID[p] == null) PID[p] = i + 3; });
  function tokenize(text) {
    const s = '▁' + text.trim().toLowerCase().replace(/\s+/g, '▁'), out = []; let i = 0;
    while (i < s.length) {
      let L = Math.min(PMAX, s.length - i);
      for (; L > 0; L--) if (PSET.has(s.substr(i, L))) break;
      if (L === 0) { out.push({ p: s[i], unk: true }); i++; } else { out.push({ p: s.substr(i, L) }); i += L; }
    }
    return out;
  }
  W.pieceTokenizer = function (host) {
    Book.head(host, 'Cutting text into sub-word pieces', 'A toy vocabulary of about 130 pieces in SentencePiece style (▁ marks the start of a word). At each position the longest matching piece is taken. Type a sentence with a rare word such as “untranslatable” and count its pieces.');
    const out = el('div', null, host);
    field(host, 'text', 'Thank you for inviting me to your party last week.', draw);
    const res = el('div', null, host);
    function draw(t) {
      res.innerHTML = ''; const toks = tokenize(t);
      U.words(res, toks.map(function (x) { return { w: x.p, title: x.unk ? 'not in the vocabulary: kept as a single character (id 2 = unknown)' : 'id ' + PID[x.p], style: x.unk ? 'border-color:' + C.red : (x.p[0] === '▁' ? 'background:var(--accent-soft)' : '') }; }), 'pieces');
      U.words(res, toks.map(function (x) { return { w: String(x.unk ? 2 : PID[x.p]), style: 'font-family:var(--font-mono);font-size:11.5px' }; }), 'ids');
      const words = t.trim().split(/\s+/).filter(Boolean).length;
      el('div', { class: 'out', html: toks.length + ' pieces for ' + words + ' words (' + U.f(toks.length / Math.max(1, words), 2) + ' per word). Joined back: “' + U.esc(toks.map(function (x) { return x.p; }).join('').replace(/▁/g, ' ').trim()) + '”. Shaded pieces start a word. ' + (toks.some(function (x) { return x.unk; }) ? '<b>Red</b> pieces are characters the toy vocabulary lacks; SentencePiece avoids this by keeping every character it saw in training.' : '') }, res);
    }
    draw('Thank you for inviting me to your party last week.');
    out.remove();
  };

  // ---------- Ch. 3: embedding lookup ----------
  W.embedLookup = function (host) {
    Book.head(host, 'Looking up a token’s vector', 'A tiny embedding table: 8 pieces × 6 numbers (random, as before training). Click a token id to fetch its row. In T5-Base the table is 32,000 × 768.');
    const r = window.ZOO.rng(7), vocab = ['▁the', '▁fox', '▁cat', '▁is', '▁red', '▁blue', '.', '</s>'];
    const E = vocab.map(function () { const v = []; for (let k = 0; k < 6; k++) v.push(+((r() * 2 - 1)).toFixed(2)); return v; });
    const sel = el('div', null, host), tab = el('div', null, host), out = el('div', { class: 'out' }, host); let cur = 1;
    function draw() {
      sel.innerHTML = ''; tab.innerHTML = '';
      U.words(sel, vocab.map(function (w, i) { return { w: i + ' ' + w, on: function () { cur = i; draw(); }, style: i === cur ? 'background:var(--accent);color:#fff' : '' }; }), 'token id');
      U.table(tab, ['id', 'piece'].concat([0, 1, 2, 3, 4, 5].map(function (k) { return 'e' + k; })), E.map(function (v, i) { return { cls: i === cur ? 'hi' : '', cells: [i, U.esc(vocab[i])].concat(v.map(function (x) { return U.f(x); })) }; }));
      out.innerHTML = 'Token ' + cur + ' (“' + U.esc(vocab[cur]) + '”) becomes the vector (' + E[cur].map(function (x) { return U.f(x); }).join(', ') + '). Reading a token is just fetching row ' + cur + '. Training changes these numbers; nothing else about the lookup changes.';
    }
    draw();
  };

  // ---------- Ch. 4: ReLU ----------
  W.reluPlot = function (host) {
    Book.head(host, 'ReLU: negative becomes zero', 'Move z, the weighted sum a neuron computes. ReLU passes positive values unchanged and turns negative ones into 0. Its slope, the factor its gradient is multiplied by, is 1 on the right and 0 on the left.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let z = 1.2;
    Book.slider(ctr, 'z', -3, 3, 0.1, z, function (v) { z = v; draw(); }, function (v) { return U.f(v, 1); });
    function draw() {
      const pts = []; for (let x = -3; x <= 3.001; x += 0.1) pts.push([x, Math.max(0, x)]);
      U.lines(box, [{ name: 'ReLU(z) = max(0, z)', color: C.orange, points: pts }, { name: 'your z', color: C.blue, marker: 'circle', points: [[z, Math.max(0, z)]] }], { xmin: -3, xmax: 3, ymin: -0.5, ymax: 3, xlabel: 'z', ylabel: 'output', height: 230 });
      out.innerHTML = 'ReLU(' + U.f(z, 1) + ') = <b>' + U.f(Math.max(0, z), 1) + '</b>; slope ' + (z > 0 ? '1: a change in z passes straight through' : '0: this neuron is silent, and its weights get no gradient from this example') + '.';
    }
    draw();
  };

  // ---------- Ch. 6: cross-entropy over a short target ----------
  W.xentLab = function (host) {
    Book.head(host, 'The loss of one target sentence', 'The target is “Das ist gut . &lt;/s&gt;”. Drag the probability the model gives the correct token at each step. The loss is the average of −ln p over the steps.');
    const toks = ['Das', 'ist', 'gut', '.', '</s>'], p = [0.6, 0.8, 0.3, 0.95, 0.9], ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host);
    toks.forEach(function (t, i) { Book.slider(ctr, 'P(' + t + ')', 0.01, 1, 0.01, p[i], function (v) { p[i] = v; draw(); }, function (v) { return U.f(v, 2); }); });
    function draw() {
      const c = p.map(function (x) { return -Math.log(x); }), L = c.reduce(function (a, b) { return a + b; }, 0) / c.length;
      U.hbars(box, toks.map(function (t, i) { return { label: 'step ' + (i + 1) + ': ' + t, value: c[i], note: U.f(c[i], 3), color: c[i] > 1 ? C.red : C.blue }; }), { max: 5, ticks: [0, 1, 2, 3, 4, 5], labelW: 120 });
      out.innerHTML = 'Loss = (' + c.map(function (x) { return U.f(x, 3); }).join(' + ') + ') / 5 = <b>' + U.f(L, 3) + '</b>. Probability of the whole target = ' + p.map(function (x) { return U.f(x, 2); }).join(' × ') + ' = ' + U.f(p.reduce(function (a, b) { return a * b; }, 1), 4) + '. A single unlikely token (p near 0) dominates the loss.';
    }
    draw();
  };

  // ---------- Ch. 8: transfer, Table 1 with and without pre-training ----------
  W.transferBars = function (host) {
    Book.head(host, 'Pre-trained vs trained from scratch (Table 1)', 'The baseline after pre-training (average of 10 runs) and the same network trained on each task from random weights for the same 2¹⁸ steps. Choose a view.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let mode = 'both';
    Book.select(ctr, 'show:', [{ value: 'both', label: 'both scores' }, { value: 'gain', label: 'gain from pre-training' }], mode, function (x) { mode = x; draw(); });
    function draw() {
      box.innerHTML = '';
      if (mode === 'both') {
        const rows = []; TD.BENCH.forEach(function (b, i) { rows.push({ label: TD.BENCH_LONG[i] + ', pre-trained', value: TD.BASE[i], color: C.green }); rows.push({ label: 'from scratch', value: TD.NOPRE[i], color: C.grey }); });
        U.hbars(box, rows, { max: 100, ticks: [0, 25, 50, 75, 100], labelW: 230, rowH: 20 });
      } else U.hbars(box, TD.BENCH.map(function (b, i) { const g = TD.BASE[i] - TD.NOPRE[i]; return { label: TD.BENCH_LONG[i], value: g, note: '+' + U.f(g, 2), color: C.green }; }), { max: 35, ticks: [0, 10, 20, 30], labelW: 230 });
      out.innerHTML = 'Biggest gains: SQuAD (+30.57) and SuperGLUE (+18.32), tasks with small training sets. Smallest: English→French (+0.05), whose training set is so large that pre-training barely helps [Table 1, our subtractions].';
    }
    draw();
  };

  // ---------- Ch. 9: encoder-decoder stepping ----------
  W.seq2seqFlow = function (host) {
    Book.head(host, 'Read once, write step by step', 'Press “next step”. The encoder reads all input tokens at once (step 0). Then the decoder writes one token per step, reading the encoder output (green lines) and its own earlier tokens (purple lines).');
    const src = ['translate', 'English', 'to', 'German:', 'That', 'is', 'good.'], tgt = ['Das', 'ist', 'gut.', '</s>'];
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let t = 0;
    Book.button(ctr, 'next step', function () { t = Math.min(tgt.length, t + 1); draw(); }); Book.button(ctr, 'restart', function () { t = 0; draw(); });
    function draw() {
      box.innerHTML = ''; const Wd = 720, svg = U.svg(box, Wd, 250, 520), sx = function (i) { return 30 + i * 96; }, dx = function (i) { return 60 + i * 120; };
      U.text(svg, 10, 22, 'encoder', { a: 'start', b: true, c: C.enc }); U.text(svg, 10, 160, 'decoder', { a: 'start', b: true, c: C.dec });
      src.forEach(function (w, i) { U.box(svg, sx(i), 34, 86, 28, { t: w, s: 11.5, stroke: C.enc }); U.box(svg, sx(i), 84, 86, 22, { t: 'vector', s: 10, fill: U.rgba(C.enc, 0.15) }); U.arrow(svg, sx(i) + 43, 62, sx(i) + 43, 84, { color: C.enc }); });
      const ins = ['<start>'].concat(tgt.slice(0, Math.max(0, t - 1)));
      for (let k = 0; k < Math.min(t, tgt.length); k++) {
        U.box(svg, dx(k), 200, 100, 26, { t: ins[k], s: 11.5, stroke: C.dec });
        U.box(svg, dx(k), 150, 100, 26, { t: tgt[k], s: 12, b: k === t - 1, fill: k === t - 1 ? U.rgba(C.orange, 0.22) : 'var(--panel)', stroke: k === t - 1 ? C.orange : 'var(--line)' });
        U.arrow(svg, dx(k) + 50, 200, dx(k) + 50, 176, { color: C.dec });
        if (k === t - 1) { src.forEach(function (w, i) { U.arrow(svg, sx(i) + 43, 106, dx(k) + 50, 150, { color: U.rgba(C.enc, 0.5), w: 1 }); }); for (let j = 0; j < k; j++) U.arrow(svg, dx(j) + 100, 213, dx(k) + 8, 206, { color: U.rgba(C.dec, 0.55), w: 1 }); }
      }
      out.innerHTML = t === 0 ? 'Step 0: the encoder turns all 7 input tokens into vectors in one pass.' : 'Step ' + t + ': the decoder reads “' + ins.slice(0, t).join(' ') + '” and all encoder vectors, and writes <b>' + U.esc(tgt[t - 1]) + '</b>.' + (t === tgt.length ? ' It wrote the end symbol, so writing stops.' : '');
    }
    draw();
  };

  // ---------- Ch. 10: teacher forcing vs greedy decoding ----------
  W.teacherForcing = function (host) {
    Book.head(host, 'Teacher forcing and greedy decoding', 'A hand-made next-token table for a tiny translator. In training mode each step is fed the correct previous token. In test mode each step is fed the model’s own previous choice. Make step 1 prefer the wrong word and compare.');
    // P(next | previous token); "Dies" is a plausible wrong first word that leads to a different continuation.
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let mode = 'train', pDas = 0.7;
    Book.select(ctr, 'mode:', [{ value: 'train', label: 'training (teacher forcing)' }, { value: 'test', label: 'test (greedy decoding)' }], mode, function (x) { mode = x; draw(); });
    Book.slider(ctr, 'P(“Das”) at step 1', 0.1, 0.9, 0.05, pDas, function (v) { pDas = v; draw(); }, function (v) { return U.f(v, 2); });
    function next(prev) {
      if (prev === '<start>') return { Das: pDas, Dies: 1 - pDas };
      if (prev === 'Das') return { ist: 0.85, war: 0.15 }; if (prev === 'Dies') return { ist: 0.4, Ding: 0.6 };
      if (prev === 'ist' || prev === 'war') return { 'gut.': 0.9, 'schlecht.': 0.1 }; if (prev === 'Ding') return { 'ist': 0.7, '</s>': 0.3 };
      return { '</s>': 1 };
    }
    function draw() {
      box.innerHTML = ''; const gold = ['Das', 'ist', 'gut.', '</s>'], rows = []; let prev = '<start>', L = 0;
      for (let k = 0; k < 6; k++) {
        const d = next(prev), best = Object.keys(d).sort(function (a, b) { return d[b] - d[a]; })[0];
        if (mode === 'train') { if (k >= gold.length) break; const p = d[gold[k]] || 0.001; L -= Math.log(p); rows.push(['step ' + (k + 1), U.esc(prev), U.esc(gold[k]), U.f(p, 2), U.f(-Math.log(p), 3)]); prev = gold[k]; }
        else { rows.push(['step ' + (k + 1), U.esc(prev), '<b>' + U.esc(best) + '</b>', U.f(d[best], 2), Object.keys(d).map(function (w) { return U.esc(w) + ' ' + U.f(d[w], 2); }).join(', ')]); prev = best; if (best === '</s>') break; }
      }
      U.table(box, mode === 'train' ? ['', 'fed in', 'correct next', 'P(correct)', '−ln P'] : ['', 'fed in (own output)', 'chosen', 'P', 'all options'], rows);
      if (mode === 'train') out.innerHTML = 'Loss = ' + U.f(L / gold.length, 3) + ' (average of the last column). Every step was given the correct previous token, so all steps could be computed in one pass.';
      else { const outp = rows.map(function (r) { return r[2].replace(/<\/?b>/g, ''); }).join(' ').replace(/&lt;\/s&gt;/, '').trim(); out.innerHTML = 'Output: <b>' + outp + '</b>. ' + (pDas < 0.5 ? 'The first choice went wrong (“Dies”), and every later step had to continue from it: the error carried forward.' : 'With “Das” most likely at step 1 the greedy output is the correct sentence.'); }
    }
    draw();
  };

  // ---------- Ch. 11: metrics ----------
  function ngrams(ws, n) { const m = {}; for (let i = 0; i + n <= ws.length; i++) { const k = ws.slice(i, i + n).join(' '); m[k] = (m[k] || 0) + 1; } return m; }
  function overlap(a, b) { let s = 0; for (const k in a) if (b[k]) s += Math.min(a[k], b[k]); return s; }
  function count(m) { let s = 0; for (const k in m) s += m[k]; return s; }
  function bleu(hyp, ref) {
    const h = hyp.split(/\s+/).filter(Boolean), r = ref.split(/\s+/).filter(Boolean), ps = [];
    for (let n = 1; n <= 4; n++) { const hn = ngrams(h, n), c = count(hn); ps.push(c ? overlap(hn, ngrams(r, n)) / c : 0); }
    const bp = h.length >= r.length ? 1 : Math.exp(1 - r.length / Math.max(1, h.length));
    return { p: ps, bp: bp, score: ps.some(function (x) { return x === 0; }) ? 0 : 100 * bp * Math.exp(ps.reduce(function (a, x) { return a + Math.log(x); }, 0) / 4) };
  }
  function lcs(a, b) { const d = []; for (let i = 0; i <= a.length; i++) { d.push(new Array(b.length + 1).fill(0)); } for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = a[i - 1] === b[j - 1] ? d[i - 1][j - 1] + 1 : Math.max(d[i - 1][j], d[i][j - 1]); return d[a.length][b.length]; }
  function rouge(hyp, ref) {
    const h = hyp.toLowerCase().split(/\s+/).filter(Boolean), r = ref.toLowerCase().split(/\s+/).filter(Boolean), f = function (o, nh, nr) { const P = nh ? o / nh : 0, R = nr ? o / nr : 0; return P + R ? 2 * P * R / (P + R) : 0; };
    return { r1: f(overlap(ngrams(h, 1), ngrams(r, 1)), h.length, r.length), r2: f(overlap(ngrams(h, 2), ngrams(r, 2)), Math.max(0, h.length - 1), Math.max(0, r.length - 1)), rl: f(lcs(h, r), h.length, r.length) };
  }
  function norm(s) { return s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\b(a|an|the)\b/g, ' ').split(/\s+/).filter(Boolean); }
  function rank(a) { const idx = a.map(function (v, i) { return i; }).sort(function (i, j) { return a[i] - a[j]; }), r = new Array(a.length); let i = 0; while (i < idx.length) { let j = i; while (j + 1 < idx.length && a[idx[j + 1]] === a[idx[i]]) j++; for (let k = i; k <= j; k++) r[idx[k]] = (i + j) / 2 + 1; i = j + 1; } return r; }
  function pearson(x, y) { const n = x.length, mx = x.reduce(function (a, b) { return a + b; }, 0) / n, my = y.reduce(function (a, b) { return a + b; }, 0) / n; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) * (x[i] - mx); sy += (y[i] - my) * (y[i] - my); } return sx && sy ? sxy / Math.sqrt(sx * sy) : 0; }
  W.metricLab = function (host) {
    Book.head(host, 'Scoring rules, computed live', 'Choose a metric and edit the example. Each number is computed here by the rule in the text (BLEU without smoothing, on whitespace tokens; ROUGE as F-measures).');
    const ctr = el('div', { class: 'controls' }, host), form = el('div', null, host), out = el('div', { class: 'out' }, host);
    const M = [
      { id: 'cls', label: 'accuracy, F1, Matthews (yes/no labels)', f: [['gold labels (1 = yes)', '1 1 1 0 0 0 0 0 0 1'], ['predicted', '1 1 0 0 0 0 0 0 1 1']] },
      { id: 'corr', label: 'Pearson and Spearman (STS-B)', f: [['gold scores', '0.4 1.2 2.6 3.0 4.8 5.0'], ['predicted', '0.8 1.0 2.2 3.4 4.2 4.6']] },
      { id: 'em', label: 'exact match and F1 (SQuAD)', f: [['gold answer', 'the old train station'], ['predicted answer', 'old train station in town']] },
      { id: 'bleu', label: 'BLEU (translation)', f: [['reference', 'the cat is on the mat .'], ['output', 'the cat sits on the mat .']] },
      { id: 'rouge', label: 'ROUGE-1, ROUGE-2, ROUGE-L (summaries)', f: [['reference summary', 'council votes to turn old station into library'], ['output summary', 'old station will become a library , council votes']] }
    ];
    let cur = M[0], vals;
    Book.select(ctr, 'metric:', M.map(function (m) { return { value: m.id, label: m.label }; }), cur.id, function (x) { cur = M.filter(function (m) { return m.id === x; })[0]; build(); });
    function build() { form.innerHTML = ''; vals = cur.f.map(function (f) { return f[1]; }); cur.f.forEach(function (f, i) { field(form, f[0], f[1], function (x) { vals[i] = x; draw(); }); }); draw(); }
    function draw() {
      const nums = function (s) { return s.split(/[\s,]+/).filter(Boolean).map(Number); };
      if (cur.id === 'cls') {
        const g = nums(vals[0]), p = nums(vals[1]); if (g.length !== p.length || !g.length) { out.innerHTML = '⚠ Give the same number of gold and predicted labels.'; return; }
        let tp = 0, tn = 0, fp = 0, fn = 0; g.forEach(function (x, i) { if (x && p[i]) tp++; else if (!x && !p[i]) tn++; else if (p[i]) fp++; else fn++; });
        const P = tp + fp ? tp / (tp + fp) : 0, R = tp + fn ? tp / (tp + fn) : 0, F = P + R ? 2 * P * R / (P + R) : 0, den = Math.sqrt((tp + fp) * (tp + fn) * (tn + fp) * (tn + fn));
        out.innerHTML = 'TP ' + tp + ', TN ' + tn + ', FP ' + fp + ', FN ' + fn + '.<br>Accuracy = ' + (tp + tn) + '/' + g.length + ' = <b>' + U.f((tp + tn) / g.length, 3) + '</b>; precision ' + U.f(P, 3) + ', recall ' + U.f(R, 3) + ', F1 = <b>' + U.f(F, 3) + '</b>; Matthews = (TP·TN − FP·FN)/√(…) = <b>' + U.f(den ? (tp * tn - fp * fn) / den : 0, 3) + '</b>. Set every prediction to 0: accuracy stays at ' + U.f(g.filter(function (x) { return !x; }).length / g.length, 2) + ' but Matthews drops to 0.';
      } else if (cur.id === 'corr') {
        const g = nums(vals[0]), p = nums(vals[1]); if (g.length !== p.length || g.length < 2) { out.innerHTML = '⚠ Give at least two pairs, the same number of each.'; return; }
        out.innerHTML = 'Pearson = <b>' + U.f(pearson(g, p), 3) + '</b> (straight-line agreement). Spearman = <b>' + U.f(pearson(rank(g), rank(p)), 3) + '</b> (Pearson on the ranks: only the order matters).';
      } else if (cur.id === 'em') {
        const g = norm(vals[0]), p = norm(vals[1]), common = overlap(ngrams(p, 1), ngrams(g, 1)), P = p.length ? common / p.length : 0, R = g.length ? common / g.length : 0;
        out.innerHTML = 'Normalised (lower case, no punctuation, no a/an/the): “' + g.join(' ') + '” vs “' + p.join(' ') + '”.<br>Exact match = <b>' + (g.join(' ') === p.join(' ') ? 1 : 0) + '</b>; word-overlap F1 = <b>' + U.f(P + R ? 2 * P * R / (P + R) : 0, 3) + '</b> (precision ' + U.f(P, 2) + ', recall ' + U.f(R, 2) + ').';
      } else if (cur.id === 'bleu') {
        const b = bleu(vals[1], vals[0]); out.innerHTML = 'n-gram precisions p₁…p₄ = ' + b.p.map(function (x) { return U.f(x, 3); }).join(', ') + '; brevity penalty ' + U.f(b.bp, 3) + '.<br>BLEU = 100 · BP · (p₁p₂p₃p₄)^¼ = <b>' + U.f(b.score, 1) + '</b>' + (b.score === 0 ? ' (an n-gram precision is 0; real BLEU is computed over a whole test set, where this rarely happens)' : '') + '.';
      } else {
        const r = rouge(vals[1], vals[0]); out.innerHTML = 'ROUGE-1 F = <b>' + U.f(100 * r.r1, 1) + '</b>, ROUGE-2 F = <b>' + U.f(100 * r.r2, 1) + '</b>, ROUGE-L F = <b>' + U.f(100 * r.rl, 1) + '</b>. The paper reports ROUGE-2-F for CNN/DM in its study tables.';
      }
    }
    build();
  };

  // ---------- Ch. 12: the two-sd bold rule ----------
  W.boldRule = function (host) {
    Book.head(host, 'Which scores count as a tie with the best?', 'Pick a column of a study table. A score is bold if it is within 2 × sd of the best, using the baseline’s sd for that benchmark (Table 1).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host);
    const TABS = [{ v: 'T6', l: 'Table 6 (corruption rate)' }, { v: 'T7', l: 'Table 7 (span length)' }, { v: 'T8', l: 'Table 8 (data sets)' }, { v: 'T13', l: 'Table 13 (scaling)' }, { v: 'CB', l: 'CB F1 example (§3.1.5)' }];
    let t = 'T7', b = 0, k = 2;
    Book.select(ctr, 'table:', TABS.map(function (x) { return { value: x.v, label: x.l }; }), t, function (x) { t = x; draw(); });
    Book.select(ctr, 'benchmark:', TD.BENCH.map(function (x, i) { return { value: String(i), label: x }; }), '0', function (x) { b = +x; draw(); });
    Book.slider(ctr, 'threshold (× sd)', 0, 4, 0.5, k, function (v) { k = v; draw(); }, function (v) { return U.f(v, 1); });
    function draw() {
      box.innerHTML = ''; let rows, sd;
      if (t === 'CB') { rows = [['baseline mean', 91.22], ['a run 1 sd above', 94.46], ['a run 1 sd below', 87.98], ['a variant scoring 86.0', 86.0]]; sd = 3.237; }
      else { rows = TD[t].map(function (r) { return [r[0], r[1 + b]]; }); sd = TD.SD[b]; }
      const best = Math.max.apply(null, rows.map(function (r) { return r[1]; })), cut = best - k * sd;
      U.table(box, ['row', 'score', 'bold?'], rows.map(function (r) { const on = r[1] >= cut - 1e-9; return { cls: on ? 'hi' : '', cells: [U.esc(r[0]), on ? '<b>' + r[1].toFixed(2) + '</b>' : r[1].toFixed(2), on ? 'yes' : 'no'] }; }));
      out.innerHTML = 'Best ' + best.toFixed(2) + ', sd ' + sd + ', so every score ≥ ' + best.toFixed(2) + ' − ' + k + ' × ' + sd + ' = <b>' + cut.toFixed(2) + '</b> is bold. ' + (t === 'CB' ? 'On a 56-example set one run can differ from the next by several points.' : 'Bold rows are statistically indistinguishable from the best by the paper’s rule.');
    }
    draw();
  };
})();
