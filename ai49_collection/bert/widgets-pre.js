/* Part V widgets (pre-training): clozeGame, mlmHead, maskSim, signalCount, nspBuilder, pipeline, costCalc, lrSchedule, adamw,
   livePretrain, toyProbe, toyHeads. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;
  const topBars = function () { return U.topBars.apply(null, arguments); };
  function cos(a, b) { return BT.dot(a, b) / Math.sqrt(BT.dot(a, a) * BT.dot(b, b) + 1e-12); }
  function rowsOf(t) { const o = []; for (let i = 0; i < t.r; i++) o.push(Array.from(t.v.subarray(i * t.c, (i + 1) * t.c))); return o; }
  let SENTS = null;
  function sents() { if (SENTS) return SENTS; const seen = {}; SENTS = []; TW.corpus(300, 77).forEach(function (d) { d.sents.forEach(function (s) { const t = TW.detok(s); if (!seen[t] && s.length >= 4) { seen[t] = 1; SENTS.push(s); } }); }); return SENTS; }

  // Ch. 28: the cloze game — you guess, then the toy guesses
  W.clozeGame = function (host) {
    Book.head(host, 'Fill in the blank: you, then the toy BERT', 'A Tiny World sentence with one word piece hidden. Pick your guess from the four options, then see the toy BERT’s guess. Look at where the clue is: before the blank, after it, or both.');
    const ctr = el('div', { class: 'controls' }, host), row = el('div', { class: 'tokrow', style: 'margin:6px 0' }, host), opts = el('div', { class: 'controls' }, host), bars = el('div', null, host), note = U.out(host);
    let seed = 3, you = 0, bert = 0, n = 0, cur = null;
    Book.button(ctr, 'New sentence ▸', function () { seed++; deal(); });
    const score = el('span', { style: 'font:13px var(--font-ui);color:var(--muted)' }, ctr);
    function deal() {
      const r = BT.rng(seed * 13 + 5), S = sents(), s = S[r.int(S.length)], cand = [];
      s.forEach(function (t, i) { if (t !== '.' && t !== 'the' && t !== 'a') cand.push(i); });
      const i = cand[r.int(cand.length)], gold = s[i], pool = TW.normal.filter(function (w) { return w !== gold && w !== '.' && w.indexOf('##') < 0; });
      const choices = r.shuffle([gold].concat(r.shuffle(pool.slice()).slice(0, 3)));
      cur = { s: s, i: i, gold: gold, choices: choices, done: false }; draw();
    }
    function draw() {
      row.innerHTML = ''; opts.innerHTML = ''; bars.innerHTML = ''; note.innerHTML = '';
      U.words(row, ['[CLS]'].concat(cur.s.map(function (t, k) { return k === cur.i ? { w: cur.done ? cur.gold : '[MASK]', style: 'background:var(--accent);color:#fff;border-color:var(--accent)' } : t; }), ['[SEP]']));
      cur.choices.forEach(function (c) {
        const b = Book.button(opts, c, function () { if (!cur.done) guess(c); });
        if (cur.done) { b.disabled = true; if (c === cur.gold) b.style.borderColor = C.green; if (c === cur.pick && c !== cur.gold) b.style.borderColor = C.red; }
      });
      if (!cur.done) { note.innerHTML = 'Your guess?'; return; }
      const x = TB.pack(['[CLS]'].concat(cur.s.map(function (t, k) { return k === cur.i ? '[MASK]' : t; }), ['[SEP]']), null);
      const p = TB.fill(TB.model('base'), x, [cur.i + 1])[0], top = topBars(bars, p, 5, 'toy BERT’s guesses', cur.gold);
      note.innerHTML = 'You: <b>' + U.esc(cur.pick) + '</b> ' + (cur.pick === cur.gold ? '✓' : '✗') + ' · toy BERT: <b>' + U.esc(top[0].t) + '</b> ' + (top[0].t === cur.gold ? '✓' : '✗') + ' · answer: <b>' + U.esc(cur.gold) + '</b>. Toy model on its toy world.';
      score.textContent = 'you ' + you + '/' + n + ' · toy BERT ' + bert + '/' + n;
    }
    function guess(c) {
      cur.done = true; cur.pick = c; n++; if (c === cur.gold) you++;
      const x = TB.pack(['[CLS]'].concat(cur.s.map(function (t, k) { return k === cur.i ? '[MASK]' : t; }), ['[SEP]']), null);
      const top = TB.top(TB.fill(TB.model('base'), x, [cur.i + 1])[0], 1, true)[0]; if (top.t === cur.gold) bert++;
      draw();
    }
    deal();
  };

  // Ch. 29: the MLM output layer, step by step
  W.mlmHead = function (host) {
    Book.head(host, 'Inside the MLM output layer', 'For the first [MASK], follow the toy’s final vector Tᵢ through the transform (dense + GELU + LayerNorm) into h, then the dot product of h with every row of the token embedding table, plus each token’s bias, then softmax. The table shows the 12 highest scores out of all ' + TW.V + '.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    const pk = TB.picker(ctr, [TB.EX.mask1, TB.EX.mask2, TB.EX.mask3, 'the duck can [MASK] .', 'ben feeds the [MASK] . it moos .'], TB.EX.mask2, draw);
    function draw(text) {
      out.innerHTML = ''; note.innerHTML = '';
      const x = TB.parse(text); if (TB.err(note, x.toks)) return;
      const pos = TB.masks(x); if (!pos.length) { note.innerHTML = 'Put a [MASK] in the sentence.'; return; }
      const m = TB.model('base'), k = {}; m.run(x.ids, x.segs, k); const T = k.layers[k.layers.length - 1][pos[0]], H = m.cfg.H;
      const Wt = m.p('mlm.W'), bt = m.p('mlm.b'), g = m.p('mlm.ln.g'), b = m.p('mlm.ln.b'), E = rowsOf(m.p('tok')), bo = m.p('mlm.out').v;
      const z = []; for (let j = 0; j < H; j++) { let s = bt.v[j]; for (let i = 0; i < H; i++) s += T[i] * Wt.v[i * H + j]; z.push(BT.geluF(s)); }
      const mu = z.reduce(function (s, v) { return s + v; }, 0) / H, va = z.reduce(function (s, v) { return s + (v - mu) * (v - mu); }, 0) / H;
      const h = z.map(function (v, j) { return g.v[j] * (v - mu) / Math.sqrt(va + 1e-6) + b.v[j]; });
      const dots = E.map(function (e) { return BT.dot(h, e); }), sc = dots.map(function (d, i) { return d + bo[i]; }), p = BT.softmax(sc);
      const gr = el('div', { style: 'display:grid;grid-template-columns:170px 1fr;gap:4px 10px;align-items:center;font:12px var(--font-mono)' }, out);
      el('div', { text: 'Tᵢ (position ' + pos[0] + ')' }, gr); U.strip(el('div', null, gr), T, { cell: 12, max: Math.max.apply(null, T.map(Math.abs)), maxw: H * 12 + 2 });
      el('div', { text: 'h = LN(GELU(Tᵢ W + b))' }, gr); U.strip(el('div', null, gr), h, { cell: 12, max: Math.max.apply(null, h.map(Math.abs)), maxw: H * 12 + 2 });
      const idx = sc.map(function (_, i) { return i; }).filter(function (i) { return !TW.isSpecial(TW.vocab[i]); }).sort(function (a, c) { return sc[c] - sc[a]; }).slice(0, 12);
      U.table(out, ['token w', 'h · E[w]', '+ bias', '= score z', 'softmax P'], idx.map(function (i, r) {
        return { cls: r === 0 ? 'hi' : '', cells: ['<b>' + U.esc(TW.vocab[i]) + '</b>', U.f(dots[i]), U.f(bo[i]), U.f(sc[i]), U.pct(p[i], 1)] };
      }));
      note.innerHTML = 'Toy model. The same table E that turns ids into vectors at the input scores every token here, so tokens whose input rows point like h win. Probabilities are over all ' + TW.V + ' tokens (the table shows the top 12 ordinary ones).';
    }
    pk.go();
  };

  // Ch. 30: the 80/10/10 masking procedure, once and many times
  W.maskSim = function (host) {
    Book.head(host, 'Run the masking procedure', 'One click masks the sentence once, the way create_pretraining_data.py does: choose round(15% of the tokens) positions, then for each chosen one draw 80% [MASK], 10% random token, 10% unchanged. “Run 10,000 times” counts what happens to the chosen tokens. Move the sliders to try other rules (Table 8 of the paper tries several).');
    const ctr = el('div', { class: 'controls' }, host), ctr2 = el('div', { class: 'controls' }, host), row = el('div', null, host), stats = el('div', null, host), note = U.out(host);
    const EXS = ['my dog is hairy', 'the man went to the store to buy a gallon of milk', 'the cat sleeps in the box . it can jump .'];
    let txt = EXS[2], rate = 0.15, pm = 0.8, ps = 0.1, seed = 1;
    const VOC = ['apple', 'store', 'milk', 'dog', 'cat', 'ran', 'blue', 'the', 'of', 'is', 'penguin', 'house', 'fly', 'box', 'jump'];
    Book.select(ctr, 'sentence:', EXS, txt, function (v) { txt = v; once(); stats.innerHTML = ''; });
    Book.button(ctr, 'Mask once ▸', function () { seed++; once(); });
    Book.button(ctr, 'Run 10,000 times', many);
    Book.slider(ctr2, 'chosen', 0.05, 0.5, 0.05, rate, function (v) { rate = v; once(); }, function (v) { return U.pct(v); });
    const sm = Book.slider(ctr2, '[MASK]', 0, 1, 0.1, pm, function (v) { pm = v; if (pm + ps > 1) { ps = +(1 - pm).toFixed(1); ss.value = ps; ss.dispatchEvent(new Event('input')); } once(); }, function (v) { return U.pct(v); });
    const ss = Book.slider(ctr2, 'same', 0, 1, 0.1, ps, function (v) { ps = Math.min(v, +(1 - pm).toFixed(1)); once(); }, function (v) { return U.pct(Math.min(v, 1 - pm)) + ' · random ' + U.pct(Math.max(0, 1 - pm - Math.min(v, 1 - pm))); });
    function proc(toks, r) {
      const cand = toks.map(function (_, i) { return i; }); r.shuffle(cand);
      const k = Math.max(1, Math.round(toks.length * rate)), chosen = cand.slice(0, k), out = toks.slice(), how = {};
      chosen.forEach(function (i) { const u = r(); if (u < pm) { out[i] = '[MASK]'; how[i] = 'mask'; } else if (u < pm + ps) how[i] = 'same'; else { out[i] = r.pick(VOC.filter(function (w) { return w !== toks[i]; })); how[i] = 'rnd'; } });
      return { out: out, how: how, k: k };
    }
    function once() {
      row.innerHTML = '';
      const toks = TW.basic(txt), res = proc(toks, BT.rng(seed * 7 + 3)), col = { mask: 'var(--accent)', rnd: C.red, same: C.green };
      U.words(row, toks, 'original');
      U.words(row, res.out.map(function (t, i) { return res.how[i] ? { w: t, title: res.how[i], style: 'border:2px solid ' + col[res.how[i]] + ';' + (res.how[i] === 'mask' ? 'background:var(--accent);color:#fff' : '') } : t; }), 'input');
      U.words(row, toks.map(function (t, i) { return res.how[i] ? { w: t, style: 'font-weight:700' } : { w: '·', style: 'opacity:.35' }; }), 'targets');
      note.innerHTML = res.k + ' of ' + toks.length + ' tokens chosen (round(' + U.pct(rate) + ' × ' + toks.length + '), at least 1). Outline: <span style="color:var(--accent)">■</span> [MASK], <span style="color:' + C.red + '">■</span> random, <span style="color:' + C.green + '">■</span> unchanged. Every chosen token is a target, whatever happened to it.';
    }
    function many() {
      const toks = TW.basic(txt), r = BT.rng(99 + seed), cnt = { mask: 0, rnd: 0, same: 0 }, N = 10000; let tot = 0;
      for (let t = 0; t < N; t++) { const res = proc(toks, r); Object.keys(res.how).forEach(function (i) { cnt[res.how[i]]++; }); tot += toks.length; }
      const ch = cnt.mask + cnt.rnd + cnt.same; stats.innerHTML = '';
      U.hbars(el('div', null, stats), [
        { label: 'chosen / all tokens', value: ch / tot, note: U.pct(ch / tot, 1), color: C.grey },
        { label: '[MASK] / chosen', value: cnt.mask / ch, note: U.pct(cnt.mask / ch, 1), color: 'var(--accent)' },
        { label: 'random / chosen', value: cnt.rnd / ch, note: U.pct(cnt.rnd / ch, 1), color: C.red },
        { label: 'unchanged / chosen', value: cnt.same / ch, note: U.pct(cnt.same / ch, 1), color: C.green },
        { label: 'random / ALL tokens', value: cnt.rnd / tot, note: U.pct(cnt.rnd / tot, 2), color: C.red, bold: true }
      ], { width: 600, lw: 170, max: 1, rowH: 24 });
      note.innerHTML = N.toLocaleString() + ' maskings of a ' + toks.length + '-token sentence. With 15% and 80/10/10, random replacement touches about 1.5% of all tokens, the number in Appendix A.1. (On a short sentence, rounding makes the chosen share differ a little from 15%.)';
    }
    once();
    return sm;
  };

  // Ch. 31: how many training signals per batch
  W.signalCount = function (host) {
    Book.head(host, 'Training signals per sequence', 'Every dot is a token. A left-to-right language model predicts the next token at every position; MLM predicts only the chosen ones. Set the length and the masking rate.');
    const ctr = el('div', { class: 'controls' }, host), viz = el('div', null, host), note = U.out(host);
    let n = 64, rate = 0.15, batch = 256, len = 512;
    Book.slider(ctr, 'tokens shown', 16, 128, 16, n, function (v) { n = v; draw(); });
    Book.slider(ctr, 'MLM rate', 0.05, 0.5, 0.05, rate, function (v) { rate = v; draw(); }, function (v) { return U.pct(v); });
    Book.select(ctr, 'batch:', [{ value: '256x128', label: '256 × 128 (first 90%)' }, { value: '256x512', label: '256 × 512 (last 10%)' }], '256x512', function (v) { const p = v.split('x'); batch = +p[0]; len = +p[1]; draw(); });
    function draw() {
      viz.innerHTML = ''; const r = BT.rng(5), k = Math.round(n * rate), ch = {}; const idx = []; for (let i = 0; i < n; i++) idx.push(i); r.shuffle(idx).slice(0, k).forEach(function (i) { ch[i] = 1; });
      const cols = 32, c = 16, svg = U.svg(viz, cols * c + 150, 2 * (Math.ceil(n / cols) * c + 26), 420);
      ['left-to-right LM', 'masked LM'].forEach(function (lab, row) {
        const y0 = row * (Math.ceil(n / cols) * c + 26) + 16; U.text(svg, 4, y0 + 8, lab, { a: 'start', s: 12, b: true });
        for (let i = 0; i < n; i++) { const on = row === 0 || ch[i]; Book.svg('circle', { cx: 150 + (i % cols) * c + c / 2, cy: y0 + Math.floor(i / cols) * c + 4, r: 5, fill: on ? (row ? 'var(--accent)' : C.blue) : 'none', stroke: 'var(--muted)', 'stroke-width': 0.8 }, svg); }
      });
      const pred = Math.round(batch * len * rate);
      note.innerHTML = 'Left-to-right: ' + n + ' predictions. MLM: ' + k + '. Per BERT batch of ' + batch + ' × ' + len + ' = ' + U.int(batch * len) + ' tokens: LTR ' + U.int(batch * len) + ' predictions, MLM about ' + U.int(pred) + (len === 512 ? ' (the code caps at max_predictions_per_seq = 76 per sequence at length 512, so at most ' + U.int(256 * 76) + ')' : ' (cap 20 per sequence at length 128: at most ' + U.int(256 * 20) + ')') + '.';
    }
    draw();
  };

  // Ch. 32: NSP builder
  W.nspBuilder = function (host) {
    Book.head(host, 'Build next-sentence pairs', 'Take a Tiny World document and pick sentence A. Then make B either the real next sentence (IsNext) or a sentence from another random document (NotNext), and ask the toy BERT. “Test 300 pairs” measures the toy on fresh pairs.');
    const ctr = el('div', { class: 'controls' }, host), pair = el('div', null, host), bars = el('div', { style: 'max-width:500px' }, host), note = U.out(host);
    const docs = TW.corpus(400, 4242); let d = 0, a = 0, b = null, lab = 0, seed = 1;
    Book.button(ctr, 'New document', function () { d = (d + 1 + BT.rng(++seed).int(docs.length - 1)) % docs.length; a = 0; real(); });
    Book.button(ctr, 'B = real next (IsNext)', real);
    Book.button(ctr, 'B = random (NotNext)', function () { const r = BT.rng(++seed * 3); let k = r.int(docs.length); if (k === d) k = (k + 1) % docs.length; const od = docs[k]; b = od.sents[r.int(od.sents.length)]; lab = 1; draw(); });
    Book.button(ctr, 'Test 300 pairs', test);
    function real() { const doc = docs[d]; if (a >= doc.sents.length - 1) a = 0; b = doc.sents[a + 1]; lab = 0; draw(); }
    function draw() {
      pair.innerHTML = ''; bars.innerHTML = '';
      const doc = docs[d], sel = el('div', { style: 'font:12.5px var(--font-ui);margin:4px 0' }, pair); sel.innerHTML = '<b>Document</b> (' + U.esc(doc.topic) + '), click a sentence to make it A:';
      doc.sents.forEach(function (s, i) { if (i === doc.sents.length - 1) return; const r = el('div', { class: 'chip', text: TW.detok(s), style: 'display:block;margin:2px 0;cursor:pointer;' + (i === a ? 'border-color:var(--accent);border-width:2px' : '') }, pair); r.addEventListener('click', function () { a = i; real(); }); });
      const x = TB.pack(['[CLS]'].concat(doc.sents[a], ['[SEP]'], b, ['[SEP]']), doc.sents[a].length);
      U.words(pair, x.toks.map(function (t, i) { return { w: t, style: 'background:' + (x.segs[i] ? U.rgba(C.orange, 0.15) : U.rgba(C.blue, 0.1)) }; }), 'input');
      const p = TB.model('base').nspProb(x.ids, x.segs);
      U.hbars(bars, [{ label: 'IsNext', value: p[0], note: U.pct(p[0], 1), color: C.green }, { label: 'NotNext', value: p[1], note: U.pct(p[1], 1), color: C.red }], { width: 480, lw: 80, max: 1, rowH: 24 });
      note.innerHTML = 'True label: <b>' + (lab ? 'NotNext' : 'IsNext') + '</b> · toy says <b>' + (p[1] > p[0] ? 'NotNext' : 'IsNext') + '</b> ' + ((p[1] > p[0] ? 1 : 0) === lab ? '✓' : '✗') + '. (In the code, label 0 = IsNext, 1 = NotNext.)';
    }
    function test() {
      const r = BT.rng(++seed * 11), m = TB.model('base'); let ok = 0, same = 0, sameOk = 0;
      for (let t = 0; t < 300; t++) { const p = TW.pair(r, docs, r.int(docs.length)), x = TB.pack(p.toks, p.toks.indexOf('[SEP]') - 1), q = m.nspProb(x.ids, x.segs), y = q[1] > q[0] ? 1 : 0; if (y === p.nsp) ok++; if (p.nsp && p.topicA === p.topicB) { same++; if (y === 1) sameOk++; } }
      note.innerHTML = 'Toy BERT on 300 fresh pairs: <b>' + U.pct(ok / 300, 1) + '</b> correct. ' + same + ' of the NotNext pairs happened to draw B from a document on the same topic; the toy caught ' + sameOk + ' of them. Toy numbers; the paper’s BERT reaches 97%–98% [fn 5].';
    }
    real();
  };

  // Ch. 33: from documents to training instances
  W.pipeline = function (host) {
    Book.head(host, 'From documents to training examples', 'Step through create_pretraining_data.py on three Tiny World documents. Each step shows what the code does to the data.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    const docs = TW.corpus(3, 515); let step = 0, dupe = 0;
    const STEPS = ['1. documents', '2. tokenise', '3. fill a chunk', '4. split A | B', '5. NotNext swap', '6. mask', '7. dupe_factor'];
    Book.button(ctr, '◂ back', function () { step = Math.max(0, step - 1); draw(); });
    Book.button(ctr, 'next ▸', function () { step = Math.min(STEPS.length - 1, step + 1); draw(); });
    const lab = el('b', { style: 'font:13px var(--font-ui)' }, ctr);
    function draw() {
      out.innerHTML = ''; lab.textContent = STEPS[step];
      const r = BT.rng(31 + dupe), doc = docs[0];
      if (step <= 1) docs.forEach(function (d, k) {
        const box = el('div', { style: 'border:1px solid var(--line);border-radius:6px;padding:6px 8px;margin:6px 0' }, out);
        el('div', { text: 'document ' + (k + 1) + ' (' + d.topic + ')', style: 'font:600 12px var(--font-ui);color:var(--muted)' }, box);
        d.sents.forEach(function (s) { if (step === 0) el('div', { text: TW.detok(s), style: 'font:13px var(--font-mono)' }, box); else U.words(box, s); });
      });
      const target = 20, chunk = []; let len = 0; for (let i = 0; i < doc.sents.length && len < target; i++) { chunk.push(doc.sents[i]); len += doc.sents[i].length; }
      const split = Math.max(1, Math.min(chunk.length - 1, 1 + BT.rng(7).int(Math.max(1, chunk.length - 1))));
      const A = [].concat.apply([], chunk.slice(0, split)), B0 = [].concat.apply([], chunk.slice(split)), B1 = docs[2].sents[0];
      if (step >= 2) { const box = el('div', null, out); U.words(box, [].concat.apply([], chunk), 'chunk'); el('div', { class: 'note', text: 'Sentences of document 1 are collected until the chunk reaches the target length (here ' + target + ' tokens; max_seq_length − 3 in the code, or with probability 0.1 a shorter random target).' }, box); }
      if (step >= 3) { U.words(out, A.map(function (t) { return { w: t, style: 'background:' + U.rgba(C.blue, 0.1) }; }), 'A'); U.words(out, B0.map(function (t) { return { w: t, style: 'background:' + U.rgba(C.orange, 0.14) }; }), 'B (real)'); }
      if (step >= 4) { U.words(out, B1.map(function (t) { return { w: t, style: 'background:' + U.rgba(C.red, 0.12) }; }), 'B (random)'); el('div', { class: 'note', text: 'With probability 0.5 the real B is replaced by text from another random document (here document 3): the pair becomes NotNext. The real B sentences are “put back” to be used in the next chunk.' }, out); }
      if (step >= 5) {
        const toks = ['[CLS]'].concat(A, ['[SEP]'], B0, ['[SEP]']), m = TW.mask(r, toks, {});
        U.words(out, m.toks.map(function (t, i) { return m.how[i] ? { w: t, title: m.how[i] + ' (target: ' + toks[i] + ')', style: 'border:2px solid ' + (m.how[i] === 'mask' ? 'var(--accent)' : m.how[i] === 'rnd' ? C.red : C.green) } : t; }), 'instance');
        el('div', { class: 'note', html: 'Then [CLS]/[SEP] are added, segment ids set, and about 15% of the tokens are chosen for MLM (outlined; hover for the target). The instance is written to disk with its masked positions and labels.' }, out);
      }
      if (step === 6) { const b = Book.button(out, 'mask the same document again (' + (dupe + 1) + ' of 10)', function () { dupe = (dupe + 1) % 10; draw(); }); b.style.marginTop = '6px'; el('div', { class: 'note', text: 'dupe_factor = 10: the whole procedure runs 10 times over the corpus with different random choices, so each document gives 10 differently masked (and differently split) instances. Masking is static per instance: it is decided once, here, not at training time.' }, out); }
      note.innerHTML = 'Step ' + (step + 1) + ' of ' + STEPS.length + '. Toy documents; the real input is a text file with one sentence per line and blank lines between documents.';
    }
    draw();
  };

  // Ch. 34: pre-training cost
  W.costCalc = function (host) {
    Book.head(host, 'The pre-training budget', 'Change the batch, the number of steps and the share of steps at length 128. The cost model counts the matrix products of BERT-Base per token: about 2 × parameters for the dense layers, plus the attention scores, which grow with the length.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    let batch = 256, steps = 1000000, frac = 0.9;
    Book.slider(ctr, 'batch', 32, 1024, 32, batch, function (v) { batch = v; draw(); });
    Book.slider(ctr, 'steps', 100000, 2000000, 100000, steps, function (v) { steps = v; draw(); }, function (v) { return (v / 1e6).toFixed(1) + 'M'; });
    Book.slider(ctr, 'share at length 128', 0, 1, 0.05, frac, function (v) { frac = v; draw(); }, function (v) { return U.pct(v); });
    function flopsPerTok(n) { const L = 12, H = 768; return 2 * 85e6 + 2 * L * 2 * n * H; }      // dense layers ≈ 2·(12 layers' weights); attention: QKᵀ and A·V, 2·n·H each per layer
    function draw() {
      const s128 = steps * frac, s512 = steps - s128, tok = batch * (128 * s128 + 512 * s512), tokPaper = 256 * 512 * 1e6;
      const f = batch * (s128 * 128 * flopsPerTok(128) + s512 * 512 * flopsPerTok(512)), fAll512 = batch * steps * 512 * flopsPerTok(512);
      out.innerHTML = '';
      U.table(out, ['quantity', 'value'], [
        ['tokens per step (at 512)', U.int(batch * 512)],
        ['tokens processed', (tok / 1e9).toFixed(1) + ' billion'],
        ['passes over 3.3B words (paper’s count: 256 × 512 × 1M)', (tokPaper / 3.3e9).toFixed(1) + ' ≈ “40 epochs”'],
        ['your schedule, tokens / 3.3B', (tok / 3.3e9).toFixed(1)],
        ['compute, relative to all steps at 512', U.pct(f / fAll512, 0)]
      ]);
      note.innerHTML = 'The paper counts 1,000,000 steps × 256 × 512 tokens ≈ 131 billion tokens ≈ 40 passes over 3.3B words [App. A.2] (the 90/10 length schedule actually feeds fewer tokens: the paper’s rounding). Training 90% of steps at length 128 cuts the cost of the run to about a quarter: shorter sequences hold fewer tokens and each token’s attention is cheaper. Rough model, ignoring the embeddings and the output layer.';
    }
    draw();
  };

  // Ch. 35: the learning-rate schedule
  W.lrSchedule = function (host) {
    Book.head(host, 'Warmup, then linear decay', 'The learning rate at every step, as optimization.py computes it. Start from the paper’s pre-training values or a typical fine-tuning run, then drag.');
    const ctr = el('div', { class: 'controls' }, host), ctr2 = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.out(host);
    let peak = 1e-4, warm = 10000, total = 1000000, at = 5000;
    const sP = Book.slider(ctr2, 'peak η', -6, -3, 0.1, Math.log10(peak), function (v) { peak = Math.pow(10, v); draw(); }, function (v) { return Math.pow(10, v).toExponential(1); });
    const sW = Book.slider(ctr2, 'warmup %', 0, 50, 1, 1, function (v) { warm = Math.round(total * v / 100); draw(); }, function (v) { return v + '%'; });
    const sA = Book.slider(ctr2, 'look at step %', 0, 100, 0.5, 0.5, function (v) { at = Math.round(total * v / 100); draw(); }, function (v) { return v + '%'; });
    Book.select(ctr, 'preset:', [{ value: 'pre', label: 'pre-training: 1e-4, 10k warmup, 1M steps' }, { value: 'ft', label: 'fine-tuning: 5e-5, 10% warmup, 3 epochs' }], 'pre', function (v) {
      if (v === 'pre') { total = 1000000; peak = 1e-4; set(sP, -4); set(sW, 1); set(sA, 0.5); } else { total = 36816; peak = 5e-5; set(sP, Math.log10(5e-5)); set(sW, 10); set(sA, 5); }
    });
    function set(s, v) { s.value = v; s.dispatchEvent(new Event('input')); }
    function draw() {
      const e = Math.floor(Math.log10(peak) + 1e-9), u = Math.pow(10, e), K = total >= 1e5 ? 1000 : 1;
      const pts = []; for (let i = 0; i <= 200; i++) { const s = Math.round(total * i / 200); pts.push([s / K, BT.lr(Math.max(1, s), peak, Math.max(1, warm), total) / u]); }
      const v = BT.lr(Math.max(1, at), peak, Math.max(1, warm), total);
      U.lines(chart, [{ points: pts, color: 'var(--accent)', name: 'learning rate' }, { points: [[at / K, 0], [at / K, v / u]], color: C.red, dash: true, name: 'step ' + U.int(at) }], { xlabel: K > 1 ? 'step (thousands)' : 'step', ylabel: 'learning rate (× ' + U.p10(e) + ')', ymin: 0, ymax: Math.ceil(peak / u * 1.1), height: 220, width: 640 });
      note.innerHTML = 'Step ' + U.int(at) + ' of ' + U.int(total) + ': η = <b>' + v.toExponential(2) + '</b>. Warmup ' + U.int(warm) + ' steps. ' + (total === 36816 ? '(36,816 steps ≈ 3 epochs of MNLI’s 393k examples at batch 32.)' : 'The paper: 10⁻⁴ peak, 10,000 warmup steps, linear decay over 1M steps [App. A.2].');
    }
    draw();
  };

  // Ch. 35: the three details of AdamWeightDecayOptimizer
  W.adamw = function (host) {
    Book.head(host, 'Three details of BERT’s optimiser', 'Pick a detail. Each panel runs a tiny made-up example of what the code does and what the alternative would do.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.out(host);
    let what = 'bc', g = 4;
    Book.select(ctr, 'detail:', [{ value: 'bc', label: 'no bias correction' }, { value: 'wd', label: 'decoupled weight decay' }, { value: 'clip', label: 'global-norm clipping' }], what, function (v) { what = v; draw(); });
    const gs = Book.slider(ctr, 'gradient norm (clipping)', 0.25, 8, 0.25, g, function (v) { g = v; if (what === 'clip') draw(); });
    function draw() {
      const b1 = 0.9, b2 = 0.999, eps = 1e-6;
      gs.parentNode.style.display = what === 'clip' ? '' : 'none';
      if (what === 'bc') {
        const a = [], b = [], c = []; let m = 0, v = 0;
        for (let t = 1; t <= 4000; t++) { const gr = 1; m = b1 * m + (1 - b1) * gr; v = b2 * v + (1 - b2) * gr * gr; const lr = BT.lr(t, 1, 1000, 20000); if (t > 40 && t % 20) continue;
          a.push([t, m / (Math.sqrt(v) + eps)]); b.push([t, (m / (1 - Math.pow(b1, t))) / (Math.sqrt(v / (1 - Math.pow(b2, t))) + eps)]); c.push([t, lr * m / (Math.sqrt(v) + eps)]); }
        U.lines(chart, [{ points: a, color: 'var(--accent)', name: 'BERT: m/√v, no correction' }, { points: b, color: C.blue, name: 'standard Adam, corrected', dash: true }, { points: c, color: C.green, name: 'BERT step with warmup (η/η_peak · m/√v)' }], { xlabel: 'step (constant gradient 1)', ylabel: 'update size / η', ymin: 0, ymax: 6.5, height: 220, width: 640 });
        note.innerHTML = 'With a constant gradient, standard Adam’s update is 1 × η from the first step. Without correction, m/√v starts at 0.1/√0.001 ≈ 3.2, climbs to almost 6 around step 25 (m fills up within tens of steps, v needs thousands), and comes back down to 1 only after a few thousand steps: the early steps are <em>larger</em>, not smaller. A warmup (green, here 1,000 steps) holds the real step small while m and v settle; BERT’s 10,000 warmup steps cover the whole bump, which is one reason the code can skip the correction.';
      } else if (what === 'wd') {
        const a = [], b = [], c = []; let w1 = 1, w2 = 1, w3 = 0.1, m2 = 0, v2 = 0, m3 = 0, v3 = 0; const lr = 0.01, lam = 0.01 * 50;
        for (let t = 0; t <= 300; t++) {
          a.push([t, w1]); b.push([t, w2]); c.push([t, w3 * 10]);
          w1 -= lr * lam * w1;                                                                   // decoupled: θ ← θ − η λ θ (no gradient)
          const gg = lam * w2; m2 = b1 * m2 + (1 - b1) * gg; v2 = b2 * v2 + (1 - b2) * gg * gg; w2 -= lr * m2 / (Math.sqrt(v2) + eps);   // L2 added to the loss, then Adam
          const g3 = lam * w3; m3 = b1 * m3 + (1 - b1) * g3; v3 = b2 * v3 + (1 - b2) * g3 * g3; w3 -= lr * m3 / (Math.sqrt(v3) + eps);
        }
        U.lines(chart, [{ points: a, color: 'var(--accent)', name: 'decoupled decay (BERT), w₀ = 1' }, { points: b, color: C.blue, dash: true, name: 'L2 in the loss + Adam, w₀ = 1' }, { points: c, color: C.purple, dash: true, name: 'L2 in the loss + Adam, w₀ = 0.1 (×10)' }], { xlabel: 'step (weight with no other gradient)', ylabel: 'weight', ymin: -0.2, ymax: 1.05, height: 220, width: 640 });
        note.innerHTML = 'A weight that gets no gradient from the data. Decoupled decay (BERT’s code) shrinks it by the same fraction every step, so big weights shrink more. If the L2 term is instead added to the loss, Adam divides its gradient by √v and every weight moves by about η per step whatever its size: small and large weights are pulled at the same speed and overshoot. The code’s comment: that “is *not* the correct way of using L2 regularization/weight decay with Adam”. (λ exaggerated to make it visible.)';
      } else {
        const sc = g > 1 ? 1 / g : 1, svg = U.svg(chart, 420, 220, 300), ox = 210, oy = 110, k = 22;
        Book.svg('circle', { cx: ox, cy: oy, r: k, fill: 'none', stroke: 'var(--muted)', 'stroke-dasharray': '4 3' }, svg);
        U.arrow(svg, ox, oy, ox + g * k * 0.8, oy - g * k * 0.6, { color: C.red, w: 2 }); U.arrow(svg, ox, oy, ox + g * sc * k * 0.8, oy - g * sc * k * 0.6, { color: C.green, w: 3 });
        U.text(svg, ox, 210, 'dashed circle: norm 1.0', { s: 11 });
        note.innerHTML = 'Red: the raw gradient (all weights together), norm ' + g.toFixed(2) + '. Green: after <code>clip_by_global_norm(grads, 1.0)</code>: ' + (g > 1 ? 'scaled by 1/' + g.toFixed(2) + ' down to norm 1; the direction is unchanged.' : 'unchanged, since the norm is already ≤ 1.') + ' One huge batch cannot throw the weights far.';
      }
    }
    draw();
  };

  // Ch. 36: live pre-training
  W.livePretrain = function (host) {
    Book.head(host, 'Pre-train a toy BERT, live', 'Start trains a fresh toy BERT (L = 2, H = 32, A = 4) from random weights on Tiny World, with MLM (80/10/10) and NSP, 16 pairs per step. Every 100 steps it is tested on held-out pairs and asked to fill three probe sentences.');
    const ctr = el('div', { class: 'controls' }, host), charts = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px' }, host);
    const c1 = el('div', null, charts), c2 = el('div', null, charts), probes = el('div', null, host), note = U.out(host);
    const PROBES = ['the dog eats the [MASK] .', 'the [MASK] can fly .', 'the film was awful and tom was [MASK] .'];
    let m, opt, r, docs, held, step, curve, acc, job = null, total = 3000, lr = 2e-3;
    const st = Book.button(ctr, '▶ Start', function () { if (job) { job.stop(); job = null; st.textContent = '▶ Continue'; } else go(); });
    Book.button(ctr, 'Reset', reset);
    Book.slider(ctr, 'steps', 500, 20000, 500, total, function (v) { total = v; }, function (v) { return U.int(v); });
    Book.select(ctr, 'peak lr:', [{ value: 1e-3, label: '1e-3' }, { value: 2e-3, label: '2e-3' }, { value: 3e-3, label: '3e-3' }], lr, function (v) { lr = +v; });
    function reset() {
      if (job) { job.stop(); job = null; } st.textContent = '▶ Start';
      m = TB.fresh({ init: (window.BR && BR.init) || 0.02 }); opt = new BT.AdamW(m.P); r = BT.rng(11); docs = TW.corpus(3000, 5); step = 0; curve = []; acc = [];
      const rh = BT.rng(808); const hd = TW.corpus(120, 909); held = []; for (let i = 0; i < 120; i++) held.push(TW.example(rh, hd, { pMask: 1, pSame: 0, pRnd: 0 }));
      evalNow(); draw();
    }
    function evalNow() {
      let ok = 0, n = 0, nsp = 0;
      held.forEach(function (e) { const o = m.pretrain(e, { grad: false }), P = o.mlm.probs, V = TW.V; e.mlab.forEach(function (y, i) { let b = 0; for (let j = 1; j < V; j++) if (P[i * V + j] > P[i * V + b]) b = j; if (b === y) ok++; n++; }); const q = m.nspProb(e.ids, e.segs); if ((q[1] > q[0] ? 1 : 0) === e.nsp) nsp++; });
      acc.push({ step: step, mlm: ok / n, nsp: nsp / held.length });
    }
    function go() {
      st.textContent = '❚❚ Pause'; const mo = { pMask: 0.8, pSame: 0.1, pRnd: 0.1 };
      job = U.run(function () {
        if (step >= total) return false;
        m.P.zero(); let Lm = 0, Ln = 0;
        for (let b = 0; b < 16; b++) { const e = TW.example(r, docs, mo), o = m.pretrain(e, { train: true, r: r }); Lm += o.mlm ? o.mlm.v[0] : 0; Ln += o.nsp.v[0]; o.tp.backward(o.loss, 1 / 16); }
        step++; opt.step(BT.lr(step, lr, Math.round(total / 10), total)); curve.push([step, Lm / 16, Ln / 16]);
        if (step % 100 === 0) evalNow();
        return step < total;
      }, draw, function () { job = null; st.textContent = '▶ Start'; draw(); });
    }
    function smooth(k) { const o = []; let s = null; curve.forEach(function (p) { s = s == null ? p[k] : 0.95 * s + 0.05 * p[k]; if (p[0] % 10 === 0 || p[0] === 1) o.push([p[0], s]); }); return o; }
    function draw() {
      U.lines(c1, [{ points: smooth(1), color: 'var(--accent)', name: 'MLM loss' }, { points: smooth(2), color: C.red, name: 'NSP loss' }, { points: [[0, Math.log(TW.V)], [total, Math.log(TW.V)]], color: C.grey, dash: true, name: 'ln 97 (uniform guess)' }, { points: [[0, Math.log(2)], [total, Math.log(2)]], color: C.grey, dash: '2 3', name: 'ln 2' }], { xlabel: 'step', ylabel: 'loss (smoothed)', ymin: 0, ymax: 5, xmin: 0, xmax: total, height: 200 });
      U.lines(c2, [{ points: acc.map(function (a) { return [a.step, a.mlm]; }), color: 'var(--accent)', name: 'held-out MLM accuracy' }, { points: acc.map(function (a) { return [a.step, a.nsp]; }), color: C.red, name: 'held-out NSP accuracy' }], { xlabel: 'step', ylabel: 'accuracy', ymin: 0, ymax: 1, xmin: 0, xmax: total, height: 200 });
      probes.innerHTML = '';
      const row = el('div', { style: 'display:flex;flex-wrap:wrap;gap:10px' }, probes);
      PROBES.forEach(function (t) { const x = TB.parse(t), p = TB.fill(m, x)[0], top = TB.top(p, 3, true); el('div', { class: 'chip', style: 'display:block', html: U.esc(t.replace('[MASK]', '▢')) + ' → ' + top.map(function (q) { return '<b>' + U.esc(q.t) + '</b> ' + U.pct(q.p); }).join(', ') }, row); });
      const a = acc[acc.length - 1];
      note.innerHTML = 'Step ' + step + ' of ' + total + '. Last test: MLM ' + U.pct(a.mlm, 1) + ', NSP ' + U.pct(a.nsp, 1) + '. A live toy: the stored toy of the next chapter trained longer with the same recipe.';
    }
    reset();
  };

  // Ch. 37: probe the stored toy
  W.toyProbe = function (host) {
    Book.head(host, 'Ask the stored toy BERT', 'Type Tiny World text with one or more [MASK]s. Put “|” between two sentences to also get the next-sentence judgment.');
    const ctr = el('div', { class: 'controls' }, host), bars = el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px' }, host), nsp = el('div', { style: 'max-width:480px' }, host), note = U.out(host);
    const EX = ['the [MASK] meows . | it eats the fish .', 'the bird eats the [MASK] . it can [MASK] .', 'mia feeds the cow . | it sleeps in the [MASK] .', 'the dog barks . | the [MASK] was lovely .', 'sam was happy because the game was [MASK] .'];
    const pk = TB.picker(ctr, EX, EX[0], draw);
    function draw(t) {
      bars.innerHTML = ''; nsp.innerHTML = ''; note.innerHTML = '';
      const x = TB.parse(t); if (TB.err(note, x.toks)) return;
      const m = TB.model('base'), pos = TB.masks(x), P = TB.fill(m, x, pos);
      pos.forEach(function (i, k) { topBars(bars, P[k], 5, 'position ' + i); });
      if (x.nA != null) { const q = m.nspProb(x.ids, x.segs); U.hbars(nsp, [{ label: 'IsNext', value: q[0], note: U.pct(q[0], 1), color: C.green }, { label: 'NotNext', value: q[1], note: U.pct(q[1], 1), color: C.red }], { width: 480, lw: 80, max: 1, rowH: 24 }); }
      note.innerHTML = (pos.length ? '' : 'No [MASK] in the text. ') + 'Toy model; Tiny World only.';
    }
    pk.go();
  };

  // Ch. 37: attention heads and word neighbourhoods of the stored toy
  W.toyHeads = function (host) {
    Book.head(host, 'Its heads and its word map', 'Left: one attention head of the stored toy (rows attend to columns; darker = more). Right: the tokens whose input embeddings are most similar (cosine) to a word you pick.');
    const ctr = el('div', { class: 'controls' }, host), grid = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px' }, host), left = el('div', null, grid), right = el('div', null, grid), note = U.out(host);
    let L = 0, A = 0, word = 'tasty';
    const pk = TB.picker(ctr, ['the dog barks . | it eats the bone .', 'ann was happy because the food was tasty .', 'the duck can swim . it eats the bread .'], 'the dog barks . | it eats the bone .', function () { draw(); });
    Book.select(ctr, 'layer:', [0, 1].map(function (i) { return { value: i, label: String(i + 1) }; }), L, function (v) { L = +v; draw(); });
    Book.select(ctr, 'head:', [0, 1, 2, 3].map(function (i) { return { value: i, label: String(i + 1) }; }), A, function (v) { A = +v; draw(); });
    Book.select(ctr, 'word:', ['tasty', 'awful', 'dog', 'bone', 'swim', 'happy', 'tom', 'tree'], word, function (v) { word = v; draw(); });
    function draw() {
      left.innerHTML = ''; right.innerHTML = ''; note.innerHTML = '';
      const x = TB.parse(pk.get()); if (TB.err(note, x.toks)) return;
      const m = TB.model('base'), k = {}; m.run(x.ids, x.segs, k);
      U.heatmap(left, k.att[L][A], x.toks, x.toks, { gray: false, cell: 20 });
      const E = rowsOf(m.p('tok')), w = TW.idx[word], sims = TW.vocab.map(function (t, i) { return { t: t, s: cos(E[w], E[i]) }; }).filter(function (o) { return o.t !== word && !TW.isSpecial(o.t); }).sort(function (a, b) { return b.s - a.s; }).slice(0, 8);
      U.hbars(right, sims.map(function (o) { return { label: o.t, value: Math.max(0, o.s), note: U.f(o.s), color: C.teal }; }), { width: 380, lw: 80, max: 1, rowH: 22 });
      note.innerHTML = 'Toy model. Nearest neighbours of “' + U.esc(word) + '” by cosine of the token embeddings, learned only from masked-word and next-sentence prediction.';
    }
    pk.go();
  };
})();
