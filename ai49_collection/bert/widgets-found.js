/* Part I widgets (foundations) and the hero: heroDemo, taskGallery, tokenIds, wordpieceStepper, vocabSize, dotSim, embedLookup, geluPlot,
   xentDemo, nextWord, dataScale, metricsLab. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;

  // probability bars for the top predictions at one masked position
  function topBars(parent, p, k, label, gold) {
    const box = el('div', { style: 'flex:1;min-width:220px' }, parent);
    if (label) el('div', { html: label, style: 'font:600 12.5px var(--font-ui);margin:2px 0' }, box);
    const top = TB.top(p, k || 5, true);
    U.hbars(box, top.map(function (t) { return { label: t.t, value: t.p, note: U.pct(t.p, 1), color: gold && t.t === gold ? C.green : 'var(--accent)' }; }), { width: 360, lw: 80, max: 1, rowH: 22 });
    return top;
  }
  TU.topBars = topBars;

  // Hero: the stored toy BERT fills in the blanks; click any word to hide it
  W.heroDemo = function (host) {
    Book.head(host, 'A tiny BERT fills in the blanks, using both sides', 'This toy BERT (2 layers, pre-trained on this book’s made-up “Tiny World”) never saw these sentences. Click any word to hide it behind [MASK], or pick an example; the bars are the model’s guesses for each hidden word. Notice how often the clue is to the <em>right</em> of the blank.');
    const ctr = el('div', { class: 'controls' }, host), row = el('div', { class: 'tokrow', style: 'margin:6px 0' }, host), bars = el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px' }, host), note = U.out(host);
    let toks = [], hidden = {};
    const pk = TB.picker(ctr, Object.keys(TB.EX).map(function (k) { return TB.EX[k]; }), TB.EX.mask1, function (t) { load(t); });
    function load(text) {
      const x = TB.parse(text); hidden = {}; toks = x.toks.slice();
      toks.forEach(function (t, i) { if (t === '[MASK]') hidden[i] = '?'; });
      draw();
    }
    function draw() {
      row.innerHTML = ''; bars.innerHTML = ''; note.innerHTML = '';
      if (TB.err(note, toks.filter(function (t) { return t !== '[MASK]'; }))) return;
      toks.forEach(function (t, i) {
        const special = t === '[CLS]' || t === '[SEP]', hid = hidden[i] != null;
        const b = el('button', { class: 'chip', text: hid ? '[MASK]' : t, title: special ? '' : (hid ? 'click to show “' + (hidden[i] === '?' ? '?' : hidden[i]) + '” again' : 'click to hide'), style: 'cursor:' + (special ? 'default' : 'pointer') + ';' + (hid ? 'background:var(--accent);color:#fff;border-color:var(--accent)' : special ? 'opacity:.6' : '') }, row);
        if (!special) b.addEventListener('click', function () { if (hid) { if (hidden[i] !== '?') toks[i] = hidden[i]; delete hidden[i]; } else { hidden[i] = toks[i]; } draw(); });
      });
      const pos = Object.keys(hidden).map(Number).sort(function (a, b) { return a - b; });
      if (!pos.length) { note.innerHTML = 'Click a word to hide it.'; return; }
      const x = TB.pack(toks.map(function (t, i) { return hidden[i] != null ? '[MASK]' : t; }), segA(toks));
      const P = TB.fill(TB.model('base'), x, pos);
      pos.forEach(function (i, k) { topBars(bars, P[k], 5, 'position ' + i + (hidden[i] !== '?' ? ' (hidden: <b>' + U.esc(hidden[i]) + '</b>)' : ''), hidden[i] !== '?' ? hidden[i] : null); });
      note.innerHTML = 'Toy model, toy vocabulary of ' + TW.V + ' word pieces. Green = the word that was really there.';
    }
    function segA(t) { const s = t.indexOf('[SEP]'); return s >= 0 && s < t.length - 1 ? s - 1 : null; }
    pk.go();
  };

  // Ch. 1: the four task shapes of Figure 4
  W.taskGallery = function (host) {
    Book.head(host, 'Four shapes of language tasks', 'Each task gives the model some text and expects a certain kind of answer. Pick a shape; the examples are made up in the style of the paper’s datasets.');
    const T = [
      { k: 'one sentence → one label', ex: [['the film was a joy from start to finish .', 'positive (SST-2: sentiment)'], ['the more you eat , the less you want .', 'acceptable (CoLA: grammar)'], ['book the was red .', 'unacceptable (CoLA)']], a: 'Sentence', b: null },
      { k: 'two sentences → one label', ex: [['a man is playing a guitar on stage . | a person performs music .', 'entailment (MNLI)'], ['a man is playing a guitar on stage . | the stage is empty .', 'contradiction (MNLI)'], ['how do i learn to cook ? | what is the best way to learn cooking ?', 'same question (QQP)']], a: 'Sentence A', b: 'Sentence B' },
      { k: 'question + paragraph → answer span', ex: [['where do ducks sleep ? | ducks are birds . at night they sleep on the pond , close to the reeds .', 'on the pond (SQuAD)'], ['who wrote the letter ? | the letter , written by ann in may , arrived late .', 'ann (SQuAD)']], a: 'Question', b: 'Paragraph' },
      { k: 'one sentence → one label per word', ex: [['ann visited paris with ben .', 'B-PER O B-LOC O B-PER O (CoNLL-2003: names)'], ['the united nations met in new york .', 'O B-ORG I-ORG O O B-LOC I-LOC O']], a: 'Sentence', b: null }
    ];
    let k = 0, e = 0;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host);
    Book.select(ctr, 'shape:', T.map(function (t, i) { return { value: i, label: t.k }; }), 0, function (v) { k = +v; e = 0; draw(); });
    Book.button(ctr, 'Next example ▸', function () { e = (e + 1) % T[k].ex.length; draw(); });
    function draw() {
      out.innerHTML = ''; const t = T[k], ex = t.ex[e], parts = ex[0].split(' | ');
      const g = el('div', { style: 'display:grid;grid-template-columns:110px 1fr;gap:6px 10px;align-items:center;margin:8px 0;font:14px var(--font-ui)' }, out);
      el('b', { text: t.a }, g); el('div', { text: parts[0], style: 'font-family:var(--font-mono);font-size:13px' }, g);
      if (t.b) { el('b', { text: t.b }, g); el('div', { text: parts[1], style: 'font-family:var(--font-mono);font-size:13px' }, g); }
      el('b', { text: 'Output' }, g);
      if (k === 2) { const d = el('div', { style: 'font-family:var(--font-mono);font-size:13px' }, g); const ans = ex[1].split(' (')[0]; const s = parts[1].indexOf(ans); d.innerHTML = U.esc(parts[1].slice(0, s)) + '<mark style="background:var(--accent-soft);padding:1px 3px;border-radius:3px">' + U.esc(ans) + '</mark>' + U.esc(parts[1].slice(s + ans.length)) + ' <span style="color:var(--muted)">(' + U.esc(ex[1].split(' (')[1]) + '</span>'; }
      else if (k === 3) { const d = el('div', { class: 'tokrow' }, g); const w = parts[0].split(' '), tg = ex[1].split(' ('); const tags = tg[0].split(' '); w.forEach(function (x, i) { const c = el('span', { class: 'chip', style: 'display:inline-flex;flex-direction:column;align-items:center;line-height:1.2' }, d); el('span', { text: x }, c); el('span', { text: tags[i] || 'O', style: 'font-size:10.5px;color:' + (tags[i] && tags[i] !== 'O' ? 'var(--accent)' : 'var(--muted)') }, c); }); if (tg[1]) el('span', { text: '(' + tg[1], style: 'color:var(--muted);font-size:12px' }, d); }
      else el('div', { html: '<b style="color:var(--accent)">' + U.esc(ex[1]) + '</b>' }, g);
      U.note(out, ['Sequence-level: BERT will read this from its [CLS] vector C.', 'Sequence-level, on a pair: [CLS] A [SEP] B [SEP], read from C.', 'Token-level: BERT scores every paragraph token as a possible start and end of the answer.', 'Token-level: one classifier decision per token vector Tᵢ.'][k] + ' (Paper Fig. 4)');
    }
    draw();
  };

  // Ch. 2: word-level tokens and ids
  W.tokenIds = function (host) {
    Book.head(host, 'Words → ids', 'Type a sentence. Each word that is in the toy word-level vocabulary gets its id (its row number in the list); every other word becomes [UNK].');
    const words = TW.vocab.filter(function (w) { return w.indexOf('##') < 0; }), idx = {}; words.forEach(function (w, i) { idx[w] = i; });
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    const inp = el('input', { type: 'text', value: 'The dog eats the bone. My dog is barking!', style: 'flex:1;min-width:240px;font:13px var(--font-mono);padding:4px 6px' }, ctr);
    inp.addEventListener('input', draw);
    function draw() {
      out.innerHTML = ''; const w = TW.basic(inp.value); let unk = 0;
      const row = el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin:6px 0' }, out);
      w.forEach(function (t) { const ok = idx[t] != null; if (!ok) unk++; const c = el('div', { style: 'display:flex;flex-direction:column;align-items:center;border:1px solid var(--line);border-radius:6px;padding:3px 7px;' + (ok ? '' : 'background:var(--accent-soft)') }, row); el('span', { text: ok ? t : '[UNK]', style: 'font:13px var(--font-mono)' }, c); el('span', { text: ok ? idx[t] : idx['[UNK]'], style: 'font:11px var(--font-mono);color:var(--muted)' }, c); if (!ok) c.title = '“' + t + '” is not in the vocabulary'; });
      note.innerHTML = w.length + ' tokens, ' + unk + ' unknown. Vocabulary: ' + words.length + ' entries (5 special tokens, then words). Lower-casing and splitting off punctuation come first, as in BERT’s BasicTokenizer.' + (unk ? ' Words like “barking” are lost even though “bark” is known: the next chapter fixes that.' : '');
    }
    draw();
  };

  // an illustrative English WordPiece vocabulary (hand-made, small) for the stepper
  const ENG = ('[PAD] [UNK] [CLS] [SEP] [MASK] the a an my he she it they we you i is are was were be been and or but of to in on at for with by from as this that ' +
    'dog dogs cat bird man woman people store milk gallon penguin birds flight hair cute play like likes went bought go run walk talk read write sing jump ' +
    'un re in dis over under pre happy kind able fair aff love ful less ness ly ing ed er est s y able ment tion ation ize ise ' +
    'transform token piece word language model deep learn bi direction al rep resent pre train fine tune ' +
    '##s ##es ##ed ##ing ##er ##est ##ly ##y ##ful ##less ##ness ##ment ##tion ##ation ##able ##ible ##al ##ize ##ise ##aff ##happy ##kind ##fair ##love ' +
    '##er ##ers ##or ##ize ##ization ##ional ##ion ##ive ##ity ##ize ##d ##e ##a ##i ##o ##u ##n ##t ##r ##l ##m ##p ##k ##g ##h ##b ##c ##f ##v ##w ##x ##z ##q ##j ' +
    'a b c d e f g h i j k l m n o p q r s t u v w x y z ##train ##tune ##direction ##word ##piece ##resent ##ing . , ! ? ;').split(' ');
  const ENGIDX = {}; ENG.forEach(function (w, i) { if (ENGIDX[w] == null) ENGIDX[w] = i; });

  // Ch. 3: greedy longest-match-first, step by step
  W.wordpieceStepper = function (host) {
    Book.head(host, 'WordPiece, one try at a time', 'Type a word. Each step shows a candidate piece the tokenizer looks up: red if it is not in the vocabulary, green if it is (then it is kept and the search starts again after it). Two vocabularies: a small hand-made English one with common prefixes and endings, and the book’s Tiny World one.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    let voc = 'eng', step = 0, trace = [], result = [];
    const inp = el('input', { type: 'text', value: 'unaffable', style: 'width:180px;font:13px var(--font-mono);padding:4px 6px' }, el('label', { text: 'word: ' }, ctr));
    Book.select(ctr, 'vocabulary:', [{ value: 'eng', label: 'small English (' + Object.keys(ENGIDX).length + ')' }, { value: 'toy', label: 'Tiny World (' + TW.V + ')' }], voc, function (v) { voc = v; reset(); });
    Book.button(ctr, 'Step ▸', function () { step = Math.min(trace.length, step + 1); draw(); });
    Book.button(ctr, 'All', function () { step = trace.length; draw(); });
    Book.button(ctr, 'Restart', function () { step = 0; draw(); });
    const quick = el('div', { class: 'controls' }, host);
    ['unaffable', 'playing', 'unhappiness', 'barks', 'transformer', 'bidirectional', 'zzz', 'café'].forEach(function (w) { Book.button(quick, w, function () { inp.value = w; reset(); }); });
    inp.addEventListener('input', reset);
    function reset() { const w = TW.basic(inp.value)[0] || ''; trace = []; result = w ? TW.wordpiece(w, trace, voc === 'eng' ? ENGIDX : TW.idx) : []; step = 0; draw(); }
    function draw() {
      out.innerHTML = ''; const w = TW.basic(inp.value)[0] || '';
      if (!w) { note.innerHTML = 'Type a word.'; return; }
      const list = el('div', { style: 'display:flex;flex-wrap:wrap;gap:4px;margin:6px 0;max-height:220px;overflow:auto' }, out);
      trace.slice(0, step).forEach(function (t, i) { el('span', { class: 'tkn', text: t.t, style: 'border-color:' + (t.hit ? C.green : C.red) + ';color:' + (t.hit ? C.green : C.red) + (i === step - 1 ? ';font-weight:700' : '') }, list); });
      const kept = trace.slice(0, step).filter(function (t) { return t.hit; }).map(function (t) { return t.t; });
      const r = el('div', { style: 'margin:6px 0' }, out); el('b', { text: 'kept so far: ' }, r); kept.forEach(function (t) { el('span', { class: 'tkn', text: t }, r); });
      if (step >= trace.length) {
        const f = el('div', { style: 'margin:6px 0' }, out); el('b', { text: 'result: ' }, f); result.forEach(function (t) { el('span', { class: 'tkn', text: t, style: t === '[UNK]' ? 'background:var(--accent-soft)' : '' }, f); });
        note.innerHTML = result[0] === '[UNK]' ? 'Some letter has no matching piece, so the whole word becomes [UNK] (is_bad in tokenization.py).' : trace.length + ' look-ups, ' + result.length + ' piece' + (result.length > 1 ? 's' : '') + '. The longest match is taken first, even if a different cut would give fewer pieces.';
      } else note.innerHTML = 'Step ' + step + ' of ' + trace.length + '.';
    }
    reset();
  };

  // Ch. 3: vocabulary size vs sequence length (merges on a tiny corpus)
  W.vocabSize = function (host) {
    Book.head(host, 'How big should the vocabulary be?', 'A tiny corpus is split into pieces with a growing vocabulary (built by repeatedly gluing the most frequent neighbouring pair, as in byte-pair encoding, a close cousin of WordPiece). More vocabulary = fewer tokens per word, but more rows in the embedding table.');
    const corpus = { the: 60, dog: 12, dogs: 6, play: 9, playing: 7, played: 6, player: 4, cat: 10, cats: 5, happy: 8, unhappy: 3, happiness: 2, walk: 6, walking: 5, walked: 4, kind: 5, unkind: 2, kindness: 2, bark: 6, barking: 4, barked: 3 };
    const total = Object.keys(corpus).reduce(function (s, w) { return s + corpus[w]; }, 0);
    const chars = {}; Object.keys(corpus).forEach(function (w) { w.split('').forEach(function (c) { chars[c] = 1; }); });
    const base = Object.keys(chars).length, merges = [];
    (function build() { for (let k = 0; k < 60; k++) { const p = pairs(); if (!p.length) break; merges.push(p[0]); } })();
    function seg(w, n) { let s = w.split(''); for (let k = 0; k < n; k++) { const m = merges[k], o = []; for (let i = 0; i < s.length; i++) { if (i < s.length - 1 && s[i] === m[0] && s[i + 1] === m[1]) { o.push(m[0] + m[1]); i++; } else o.push(s[i]); } s = o; } return s; }
    function pairs() { const c = {}; Object.keys(corpus).forEach(function (w) { const s = seg(w, merges.length); for (let i = 0; i + 1 < s.length; i++) { const k = s[i] + '\u0001' + s[i + 1]; c[k] = (c[k] || 0) + corpus[w]; } }); return Object.keys(c).sort(function (a, b) { return c[b] - c[a] || (a < b ? -1 : 1); }).map(function (k) { return k.split('\u0001'); }); }
    const pts = []; for (let n = 0; n <= merges.length; n++) { let t = 0; Object.keys(corpus).forEach(function (w) { t += seg(w, n).length * corpus[w]; }); pts.push([base + n, t / total]); }
    let n = 20;
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), ex = el('div', { style: 'margin:6px 0' }, host), note = U.out(host);
    Book.slider(ctr, 'merges:', 0, merges.length, 1, n, function (v) { n = v; draw(); });
    function draw() {
      U.lines(chart, [{ name: 'tokens per word (toy corpus)', color: C.blue, points: pts }, { name: 'you are here', color: C.orange, points: [[base + n, pts[n][1]]], marker: 'circle' }], { height: 200, xticks: [base, base + 20, base + 40, base + 60], ymin: 1, ymax: 6, ydec: 1, xfmt: function (v) { return v; } });
      ex.innerHTML = ''; ['playing', 'unhappy', 'kindness', 'barked', 'dogs'].forEach(function (w) { const d = el('span', { style: 'margin-right:14px;white-space:nowrap' }, ex); seg(w, n).forEach(function (p) { el('span', { class: 'tkn', text: p }, d); }); });
      note.innerHTML = 'Vocabulary: <b>' + (base + n) + '</b> symbols (' + base + ' letters + ' + n + ' merges) · average <b>' + pts[n][1].toFixed(2) + '</b> tokens per word. BERT’s 30,522-entry vocabulary × 768 numbers = 23.4M parameters, a fifth of BERT-Base; halving the vocabulary would save about 11.7M but lengthen every sequence.';
    }
    draw();
  };

  // Ch. 4: dot products between hand-made word vectors
  W.dotSim = function (host) {
    Book.head(host, 'Which words point the same way?', 'Hand-made 4-number vectors (made up for this widget: animal-ness, food-ness, happiness, size). Pick a word; the bars rank every other word by cosine similarity.');
    const V = { dog: [0.9, 0.1, 0.2, 0.5], cat: [0.9, 0.1, 0.1, 0.3], cow: [0.85, 0.05, 0.0, 0.9], bone: [0.3, 0.8, 0.0, 0.2], fish: [0.5, 0.8, 0.0, 0.2], bread: [0.0, 0.9, 0.1, 0.2], happy: [0.0, 0.0, 0.95, 0.1], lovely: [0.0, 0.1, 0.9, 0.2], awful: [0.0, 0.1, -0.9, 0.2], upset: [0.0, 0.0, -0.95, 0.1] };
    let w = 'dog';
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'word:', Object.keys(V), w, function (v) { w = v; draw(); });
    function cos(a, b) { return BT.dot(a, b) / Math.sqrt(BT.dot(a, a) * BT.dot(b, b)); }
    function draw() {
      const rows = Object.keys(V).filter(function (k) { return k !== w; }).map(function (k) { return { k: k, c: cos(V[w], V[k]), d: BT.dot(V[w], V[k]) }; }).sort(function (a, b) { return b.c - a.c; });
      U.hbars(out, rows.map(function (r) { return { label: r.k, value: r.c, note: U.f(r.c, 2), color: r.c < 0 ? C.blue : 'var(--accent)' }; }), { min: -1, max: 1, ticks: [-1, 0, 1], width: 520, lw: 80 });
      note.innerHTML = '“' + w + '” = (' + V[w].map(function (x) { return U.f(x, 2); }).join(', ') + '). Its dot product with “' + rows[0].k + '” is ' + U.f(rows[0].d, 2) + ', cosine ' + U.f(rows[0].c, 2) + '. Real models learn such vectors; nobody writes them by hand.';
    }
    draw();
  };

  // Ch. 5: the toy's real token embedding table
  W.embedLookup = function (host) {
    Book.head(host, 'Look up a row of the embedding table', 'The stored toy BERT’s token table has ' + TW.V + ' rows of 32 numbers (orange positive, blue negative). Pick a token: its id selects a row, and the row is its vector. The list ranks other tokens by cosine similarity of their rows.');
    const m = TB.model('base'), E = m.p('tok');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'grid2' }, host), note = U.out(host);
    let t = 'dog';
    Book.select(ctr, 'token:', TW.vocab.filter(function (w) { return !TW.isSpecial(w); }), t, function (v) { t = v; draw(); });
    function row(i) { return Array.from(E.v.subarray(i * E.c, (i + 1) * E.c)); }
    function cos(a, b) { return BT.dot(a, b) / Math.sqrt(BT.dot(a, a) * BT.dot(b, b) + 1e-12); }
    function draw() {
      out.innerHTML = ''; const id = TW.idx[t], v = row(id), a = el('div', null, out), b = el('div', null, out);
      el('div', { html: 'id <b>' + id + '</b> → row ' + id + ' of the table:', style: 'font:13px var(--font-ui);margin:4px 0' }, a);
      const tab = el('div', { style: 'font:11px var(--font-mono)' }, a);
      [id - 2, id - 1, id, id + 1, id + 2].forEach(function (i) { if (i < 0 || i >= TW.V) return; const r = el('div', { style: 'display:flex;align-items:center;gap:6px;' + (i === id ? 'outline:2px solid var(--accent);border-radius:3px' : 'opacity:.45') }, tab); el('span', { text: String(i).padStart(2, ' ') + ' ' + TW.vocab[i], style: 'width:80px;white-space:pre' }, r); U.strip(r, row(i), { cell: 8, max: 0.25 * Math.sqrt(32) * 0.6, maxw: 260 }); });
      const sims = TW.vocab.map(function (w, i) { return { w: w, c: cos(v, row(i)) }; }).filter(function (s) { return s.w !== t && !TW.isSpecial(s.w); }).sort(function (x, y) { return y.c - x.c; }).slice(0, 6);
      U.hbars(b, sims.map(function (s) { return { label: s.w, value: s.c, note: U.f(s.c, 2) }; }), { max: 1, width: 320, lw: 70 });
      note.innerHTML = 'Toy model. The first few numbers of “' + t + '”: ' + v.slice(0, 4).map(function (x) { return U.f(x, 3); }).join(', ') + ', … BERT-Base’s rows have 768 numbers and its table 30,522 rows.';
    }
    draw();
  };

  // Ch. 6: GELU vs ReLU, and the tanh approximation of the code
  W.geluPlot = function (host) {
    Book.head(host, 'GELU, ReLU and the code’s approximation', 'Move x. The chart shows ReLU (grey), exact GELU = x·Φ(x) (orange) and the tanh formula of modeling.py (dashed blue, almost on top of it).');
    let x = -0.75;
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'x =', -4, 4, 0.05, x, function (v) { x = v; draw(); }, function (v) { return v.toFixed(2); });
    const xs = []; for (let v = -4; v <= 4.001; v += 0.05) xs.push(v);
    let maxErr = 0; xs.forEach(function (v) { maxErr = Math.max(maxErr, Math.abs(BT.geluF(v) - BT.geluExact(v))); });
    function draw() {
      U.lines(chart, [
        { name: 'ReLU max(0, x)', color: C.grey, points: xs.map(function (v) { return [v, Math.max(0, v)]; }) },
        { name: 'GELU exact', color: C.orange, points: xs.map(function (v) { return [v, BT.geluExact(v)]; }) },
        { name: 'GELU tanh (code)', color: C.blue, dash: true, points: xs.map(function (v) { return [v, BT.geluF(v)]; }) },
        { name: '', color: C.red, points: [[x, BT.geluExact(x)]], marker: 'circle' }
      ], { height: 230, xmin: -4, xmax: 4, ymin: -1, ymax: 4, xticks: [-4, -2, 0, 2, 4], ydec: 0 });
      note.innerHTML = 'x = ' + U.f(x, 2) + ': ReLU ' + U.f(Math.max(0, x), 4) + ' · Φ(x) = ' + U.f(0.5 * (1 + BT.erf(x / Math.SQRT2)), 4) + ' · GELU ' + U.f(BT.geluExact(x), 4) + ' · tanh formula ' + U.f(BT.geluF(x), 4) + '. Largest gap between the two GELUs on [−4, 4]: ' + maxErr.toExponential(1) + '.';
    }
    draw();
  };

  // Ch. 7: cross-entropy
  W.xentDemo = function (host) {
    Book.head(host, 'The price of being wrong', 'Three labels with scores you set. Softmax makes probabilities; the loss is −log of the probability of the right label (label A here).');
    const z = [1.0, 0.5, -0.5];
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    ['A (right)', 'B', 'C'].forEach(function (n, i) { Book.slider(ctr, 'score ' + n + ':', -4, 4, 0.1, z[i], function (v) { z[i] = v; draw(); }, function (v) { return v.toFixed(1); }); });
    const curve = []; for (let p = 0.01; p <= 1.0001; p += 0.01) curve.push([p, -Math.log(p)]);
    const ch = el('div', null, host);
    function draw() {
      const p = BT.softmax(z), L = -Math.log(p[0]);
      U.hbars(out, ['A', 'B', 'C'].map(function (n, i) { return { label: n, value: p[i], note: U.pct(p[i], 1), color: i === 0 ? C.green : 'var(--accent)' }; }), { max: 1, width: 480, lw: 40 });
      U.lines(ch, [{ name: 'loss = −log p(right)', color: C.red, points: curve }, { name: '', color: C.orange, points: [[p[0], L]], marker: 'circle' }], { height: 180, xmin: 0, xmax: 1, ymin: 0, ymax: 5, xticks: [0, 0.25, 0.5, 0.75, 1], ydec: 0 });
      note.innerHTML = 'p(A) = ' + U.f(p[0], 3) + ' → loss ' + U.f(L, 3) + '. Raising the right label’s score always lowers the loss; adding the same number to all three changes nothing.';
    }
    draw();
  };

  // Ch. 9: a left-to-right language model by counting (bigrams on Tiny World)
  W.nextWord = function (host) {
    Book.head(host, 'Guess the next token from the left', 'A counting language model built from 3,000 Tiny World documents: it predicts the next word piece from the previous one only. Click a guess to append it, or type.');
    const docs = TW.corpus(3000, 5), cnt = {};
    docs.forEach(function (d) { const t = ['[CLS]'].concat([].concat.apply([], d.sents)); for (let i = 0; i + 1 < t.length; i++) { const a = t[i]; cnt[a] = cnt[a] || {}; cnt[a][t[i + 1]] = (cnt[a][t[i + 1]] || 0) + 1; } });
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    const inp = el('input', { type: 'text', value: 'the dog', style: 'flex:1;min-width:220px;font:13px var(--font-mono);padding:4px 6px' }, ctr);
    Book.button(ctr, 'Clear', function () { inp.value = ''; draw(); });
    inp.addEventListener('input', draw);
    function draw() {
      out.innerHTML = ''; const toks = TW.tokenize(inp.value); if (TB.err(note, toks)) return;
      const last = toks.length ? toks[toks.length - 1] : '[CLS]', c = cnt[last] || {}, tot = Object.keys(c).reduce(function (s, k) { return s + c[k]; }, 0);
      const top = Object.keys(c).map(function (k) { return { k: k, p: c[k] / tot }; }).sort(function (a, b) { return b.p - a.p; }).slice(0, 8);
      U.words(out, toks.map(function (t, i) { return { w: t, style: i === toks.length - 1 ? 'border-color:var(--accent);font-weight:700' : 'opacity:.55' }; }), 'context');
      if (!top.length) { note.innerHTML = 'The counting model never saw anything after “' + U.esc(last) + '”.'; return; }
      U.words(out, top.map(function (t) { return { w: t.k + ' ' + U.pct(t.p), on: function () { inp.value = TW.detok(toks.concat([t.k])); draw(); } }; }), 'next?');
      note.innerHTML = 'Only “' + U.esc(last) + '” is used (a bigram model). A neural left-to-right model such as GPT uses all tokens to the left, but never any to the right. Toy data.';
    }
    draw();
  };

  // Ch. 10: how much data each task has, against pre-training
  W.dataScale = function (host) {
    Book.head(host, 'Labelled examples are scarce, text is not', 'Training-set sizes of the paper’s tasks (Table 1, §4) against the 3.3 billion words of pre-training text (§3.1), on a logarithmic scale: each grid line is 10× the previous.');
    const rows = [['RTE', 2.5e3], ['MRPC', 3.5e3], ['STS-B', 5.7e3], ['CoLA', 8.5e3], ['SST-2', 67e3], ['SQuAD v1.1', 1e5], ['QNLI', 108e3], ['SWAG', 113e3], ['QQP', 363e3], ['MNLI', 392e3], ['BooksCorpus (words)', 8e8], ['Wikipedia (words)', 2.5e9]];
    const out = el('div', null, host), note = U.out(host);
    U.hbars(out, rows.map(function (r) { return { label: r[0], value: Math.log10(r[1]), note: r[1] >= 1e6 ? (r[1] / 1e6).toLocaleString() + 'M' : (r[1] / 1e3) + 'k', color: r[0].indexOf('words') > 0 ? C.green : 'var(--accent)' }; }), { min: 3, max: 10, ticks: [3, 4, 5, 6, 7, 8, 9, 10], tickFmt: function (t) { return U.p10(t); }, width: 640, lw: 150 });
    note.innerHTML = 'Green: unlabelled text (words). Orange: labelled examples. MNLI, the largest labelled set, is still about 8,000 times smaller than the pre-training corpus in raw count, and each of its examples took human effort.';
  };

  // Ch. 11: confusion matrix and span scores
  W.metricsLab = function (host) {
    Book.head(host, 'Score a classifier, then score an answer span', 'Set the four counts of a yes/no classifier, and type a predicted and a reference answer.');
    const s = { tp: 40, fp: 10, fn: 20, tn: 130 };
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host);
    [['tp', 'true pos'], ['fp', 'false pos'], ['fn', 'false neg'], ['tn', 'true neg']].forEach(function (k) { Book.slider(ctr, k[1] + ':', 0, 200, 1, s[k[0]], function (v) { s[k[0]] = v; draw(); }); });
    const c2 = el('div', { class: 'controls' }, host), out2 = U.out(host);
    const pr = el('input', { type: 'text', value: 'in the pond', style: 'width:160px;font:13px var(--font-mono);padding:3px 6px' }, el('label', { text: 'predicted: ' }, c2));
    const gd = el('input', { type: 'text', value: 'the pond', style: 'width:160px;font:13px var(--font-mono);padding:3px 6px' }, el('label', { text: 'reference: ' }, c2));
    pr.addEventListener('input', span); gd.addEventListener('input', span);
    function draw() {
      const n = s.tp + s.fp + s.fn + s.tn, acc = n ? (s.tp + s.tn) / n : 0, P = s.tp + s.fp ? s.tp / (s.tp + s.fp) : 0, R = s.tp + s.fn ? s.tp / (s.tp + s.fn) : 0, F = P + R ? 2 * P * R / (P + R) : 0;
      const den = Math.sqrt((s.tp + s.fp) * (s.tp + s.fn) * (s.tn + s.fp) * (s.tn + s.fn)), mcc = den ? (s.tp * s.tn - s.fp * s.fn) / den : 0;
      U.hbars(out, [{ label: 'accuracy', value: acc, note: U.pct(acc, 1) }, { label: 'precision', value: P, note: U.pct(P, 1) }, { label: 'recall', value: R, note: U.pct(R, 1) }, { label: 'F1', value: F, note: U.pct(F, 1), color: C.green }, { label: 'Matthews', value: Math.max(0, mcc), note: U.f(mcc, 3), color: C.purple }], { max: 1, width: 520, lw: 90 });
    }
    function span() { out2.innerHTML = 'normalised: “' + U.esc(FT.normalize(pr.value).join(' ')) + '” vs “' + U.esc(FT.normalize(gd.value).join(' ')) + '” → <b>EM ' + FT.em(pr.value, gd.value) + '</b>, <b>F1 ' + U.f(FT.f1(pr.value, gd.value), 3) + '</b> (the official SQuAD scoring: lower case, no punctuation, no a/an/the).'; }
    draw(); span();
  };
})();
