/* Part III widgets (data, tasks, objective, optimiser): c4Filter, dedup3, benchCards, stsbRound, wscFormat, spanCorrupter (signature
   tool 2), vocabMix, adafactorMem, adafactorStep, lrSchedule, tokenBudget, packer, table1. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, TD = window.TD, Z = window.ZOO;
  function area(parent, value, rows, on) { const t = el('textarea', { rows: rows, style: 'width:100%;box-sizing:border-box;font:12.5px/1.45 var(--font-mono)' }, parent); t.value = value; t.addEventListener('input', function () { on(t.value); }); return t; }
  function pre(parent, html, label) {
    const b = el('div', { style: 'margin:6px 0' }, parent); if (label) el('div', { text: label, style: 'font:600 12px var(--font-ui);color:var(--muted)' }, b);
    el('div', { html: html, style: 'font:12.5px/1.6 var(--font-mono);background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:7px 10px;white-space:pre-wrap;word-break:break-word' }, b); return b;
  }

  // ---------- Ch. 21: the C4 rules ----------
  const BAD = ['badword']; // stand-in for the public word list the paper uses; we do not reproduce that list
  W.c4Filter = function (host) {
    Book.head(host, 'Apply the C4 rules to a web page', 'Each line is checked by the line rules; then page rules may discard the whole page. Edit the page: add a “{”, the phrase “lorem ipsum”, or remove sentences until fewer than 5 remain. (“badword” stands in for the public list of offensive words.)');
    const page = 'Home | About | Contact\nPlease enable Javascript to view this site.\nThe old train station will become a public library.\nThe city council voted for the plan on Monday evening.\nWork is expected to start in the spring!\nResidents asked whether the clock tower would stay.\n“It will,” said the mayor.\nRead more\nCopyright 2019';
    const box = el('div', null, host), res = el('div', null, host), out = el('div', { class: 'out' }, host);
    area(box, page, 9, draw);
    function draw(text) {
      res.innerHTML = ''; const lines = text.split('\n'), rows = [], kept = []; const low = text.toLowerCase();
      lines.forEach(function (ln) {
        const t = ln.trim(); let why = '';
        if (!t) return;
        if (!/[.!?"”]$/.test(t)) why = 'no terminal punctuation';
        else if (t.split(/\s+/).length < 3) why = 'fewer than 3 words';
        else if (/javascript/i.test(t)) why = 'contains “Javascript”';
        rows.push({ cls: why ? '' : 'hi', cells: [U.esc(t), why ? '✗ ' + why : '✓ kept'] }); if (!why) kept.push(t);
      });
      U.table(res, ['line', 'line rules'], rows);
      const sents = (kept.join(' ').match(/[^.!?]+[.!?]+["”]?/g) || []).length, page_why = [];
      if (sents < 5) page_why.push('only ' + sents + ' sentence' + (sents === 1 ? '' : 's') + ' after line filtering (needs 5)');
      if (low.indexOf('{') >= 0) page_why.push('contains a curly bracket “{”');
      if (low.indexOf('lorem ipsum') >= 0) page_why.push('contains “lorem ipsum”');
      if (BAD.some(function (w) { return new RegExp('\\b' + w + '\\b', 'i').test(text); })) page_why.push('contains a word from the bad-word list');
      out.innerHTML = page_why.length ? '<b>Page discarded</b>: ' + page_why.join('; ') + '.' : '<b>Page kept</b>: ' + kept.length + ' lines, ' + sents + ' sentences. Two more steps follow in the real pipeline: three-sentence de-duplication across the whole corpus, and the language detector (keep if English with probability ≥ 0.99).';
    }
    draw(page);
  };

  // ---------- Ch. 22: three-sentence de-duplication ----------
  W.dedup3 = function (host) {
    Book.head(host, 'Drop repeated three-sentence spans', 'Three small pages, read in order. Every window of three consecutive sentences is remembered; a window seen before has its sentences struck out. Copy a run of three sentences from page 1 into page 3 and watch it go.');
    const pages = ['The library opens in May. It has a reading room. Children can borrow games. Parking is free.', 'Thank you for visiting. The library opens in May. It has a reading room. Children can borrow games.', 'Thank you for visiting. Our café serves soup. Thank you for visiting.'];
    const boxes = el('div', null, host), res = el('div', null, host), out = el('div', { class: 'out' }, host);
    pages.forEach(function (p, i) { el('div', { text: 'page ' + (i + 1), style: 'font:600 12px var(--font-ui);color:var(--muted)' }, boxes); area(boxes, p, 2, function (v) { pages[i] = v; draw(); }); });
    function draw() {
      res.innerHTML = ''; const seen = new Set(); let dropped = 0, total = 0;
      pages.forEach(function (p, pi) {
        const s = (p.match(/[^.!?]+[.!?]+/g) || []).map(function (x) { return x.trim(); }), kill = new Array(s.length).fill(false);
        for (let i = 0; i + 3 <= s.length; i++) { const k = s.slice(i, i + 3).join(' ').toLowerCase(); if (seen.has(k)) { kill[i] = kill[i + 1] = kill[i + 2] = true; } else seen.add(k); }
        total += s.length; dropped += kill.filter(Boolean).length;
        pre(res, s.map(function (x, i) { return kill[i] ? '<s style="color:var(--muted)">' + U.esc(x) + '</s>' : U.esc(x); }).join(' '), 'page ' + (pi + 1) + ' after de-duplication');
      });
      out.innerHTML = dropped + ' of ' + total + ' sentences removed. “Thank you for visiting.” repeated alone survives: single repeated sentences are not enough to trigger the rule.';
    }
    draw();
  };

  // ---------- Ch. 23: benchmark cards ----------
  const CARDS = [
    ['GLUE · CoLA', 'Is the sentence grammatically acceptable?', 'cola sentence: John made Bill master of himself. → acceptable', 'Matthews correlation'],
    ['GLUE · SST-2', 'Sentiment of a movie-review sentence.', 'sst2 sentence: it confirms fincher ’s status as a film maker … → positive', 'accuracy'],
    ['GLUE · MRPC, QQP', 'Are two sentences (questions) paraphrases?', 'qqp question1: … question2: … → duplicate', 'F1 and accuracy'],
    ['GLUE · STS-B', 'How similar are two sentences, 0–5?', 'stsb sentence1: … sentence2: … → 3.2', 'Pearson and Spearman correlation'],
    ['GLUE · MNLI, QNLI, RTE, WNLI', 'Does one sentence follow from another?', 'mnli hypothesis: … premise: … → contradiction', 'accuracy'],
    ['SuperGLUE · BoolQ, CB, COPA, MultiRC, ReCoRD, RTE, WiC, WSC', 'Harder understanding tasks: yes/no questions, inference, cause and effect, reading comprehension, word sense, pronouns.', 'copa choice1: … choice2: … premise: … question: effect → True', 'accuracy, F1, exact match (by task)'],
    ['CNN/Daily Mail', 'Summarise a news article.', 'summarize: marouane fellaini and adnan januzaj continue to show … → the belgian duo took to the dance floor …', 'ROUGE-1, ROUGE-2, ROUGE-L'],
    ['SQuAD', 'Answer a question from a passage, writing the answer.', 'question: What does increased oxygen … displace? context: Hyperbaric … → carbon monoxide', 'exact match and F1'],
    ['WMT En→De, En→Fr, En→Ro', 'Translate English news text.', 'translate English to German: That is good. → Das ist gut.', 'BLEU (SacreBLEU)']
  ];
  W.benchCards = function (host) {
    Book.head(host, 'The benchmarks at a glance', 'Click a card. Examples are shortened from Appendix D of the paper; “→” separates input from target.');
    const grid = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:6px' }, host), out = el('div', { class: 'out' }, host); let cur = 0;
    function draw() {
      grid.innerHTML = '';
      CARDS.forEach(function (c, i) { Book.button(grid, c[0], function () { cur = i; draw(); }, i === cur ? 'primary' : ''); });
      const c = CARDS[cur]; out.innerHTML = '<b>' + c[0] + '</b>: ' + c[1] + '<br><code>' + U.esc(c[2]) + '</code><br>Metric: ' + c[3] + '.';
    }
    draw();
  };

  // ---------- Ch. 24: STS-B rounding, WSC format ----------
  W.stsbRound = function (host) {
    Book.head(host, 'A similarity score becomes a word', 'Drag the human score. It is rounded to the nearest 0.2 and written as text (the code: round(x × 5) / 5).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let x = 2.57;
    Book.slider(ctr, 'human score', 0, 5, 0.01, x, function (v) { x = v; draw(); }, function (v) { return U.f(v, 2); });
    function draw() {
      const t = (Math.round(x * 5) / 5).toFixed(1); box.innerHTML = '';
      const ticks = []; for (let k = 0; k <= 25; k++) ticks.push(k / 5);
      U.lines(box, [{ name: 'possible targets (26 from 0.0 to 5.0)', color: C.grey, marker: 'circle', points: ticks.map(function (v) { return [v, 0]; }) }, { name: 'your score', color: C.blue, marker: 'circle', points: [[x, 0.5]] }, { name: 'rounded target', color: C.orange, marker: 'circle', points: [[+t, 0.5]] }], { xmin: 0, xmax: 5, ymin: -0.5, ymax: 1, xticks: [0, 1, 2, 3, 4, 5], height: 150, noLegend: false });
      out.innerHTML = 'Target text: <b>“' + t + '”</b>. At test time the model’s output is read back as a number; any other text counts as wrong. (0.0 to 5.0 in steps of 0.2 is 26 strings; the paper says 21, counting from 1.)';
    }
    draw();
  };
  W.wscFormat = function (host) {
    Book.head(host, 'Winograd as text-to-text', 'Click a word of the sentence to mark it as the pronoun. Then pick the candidate noun. The widget writes the input with the pronoun in asterisks and the target, and applies the test-time matching rule.');
    const words = 'The trophy does not fit in the suitcase because it is too big .'.split(' '), ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host);
    let pro = 8, cand = 'the trophy', pred = 'trophy';
    Book.select(ctr, 'candidate (label True?):', [{ value: 'the trophy', label: 'the trophy (True)' }, { value: 'the suitcase', label: 'the suitcase (False)' }], cand, function (x) { cand = x; draw(); });
    Book.select(ctr, 'model writes:', ['trophy', 'the trophy', 'suitcase', 'a big trophy'].map(function (x) { return { value: x, label: '“' + x + '”' }; }), pred, function (x) { pred = x; draw(); });
    function draw() {
      box.innerHTML = '';
      U.words(box, words.map(function (w, i) { return { w: w, on: function () { pro = i; draw(); }, style: i === pro ? 'background:' + U.rgba(C.orange, 0.3) : '' }; }), 'sentence');
      const inp = 'wsc: ' + words.map(function (w, i) { return i === pro ? '*' + w + '*' : w; }).join(' ').replace(' .', '.');
      pre(box, U.esc(inp), 'input');
      const trueLabel = cand === 'the trophy';
      pre(box, trueLabel ? U.esc(cand) : '(none: False examples are not used for training)', 'target');
      const a = new Set(pred.toLowerCase().split(' ')), b = new Set(cand.toLowerCase().split(' ')), sub = function (x, y) { for (const w of x) if (!y.has(w)) return false; return true; }, match = sub(a, b) || sub(b, a);
      out.innerHTML = 'Test-time rule: the output and the candidate match if the words of one are a subset of the other’s. “' + U.esc(pred) + '” vs “' + U.esc(cand) + '”: ' + (match ? 'match → predict True' : 'no match → predict False') + '; the gold label is ' + (trueLabel ? 'True' : 'False') + ' → ' + (match === trueLabel ? '<b>correct</b>' : '<b>wrong</b>') + '.';
    }
    draw();
  };

  // ---------- Ch. 25: span-corruption generator (signature tool 2) ----------
  const SENT = ['<X>', '<Y>', '<Z>', '<A>', '<B>', '<C>', '<D>', '<E>', '<F>', '<G>', '<H>', '<I>', '<J>', '<K>', '<L>'];
  function sname(k) { return k < SENT.length ? SENT[k] : '<S' + k + '>'; }
  W.spanCorrupter = function (host) {
    Book.head(host, 'Span-corruption generator', 'Type any text (tokens = words and punctuation here). Choose the noise and press “corrupt”. The input and target are built exactly as the code builds them: one sentinel per run of corrupted tokens in the input; the target lists the runs, each after its sentinel, plus a final sentinel.');
    const t = el('textarea', { rows: 2, style: 'width:100%;box-sizing:border-box;font:13px var(--font-mono)' }, host); t.value = 'Thank you for inviting me to your party last week .';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let kind = 'iid', rate = 0.15, span = 3, seed = 1;
    Book.select(ctr, 'noise:', [{ value: 'iid', label: 'independent tokens (baseline)' }, { value: 'span', label: 'random spans (final T5)' }], kind, function (x) { kind = x; draw(); });
    Book.slider(ctr, 'rate', 0.05, 0.5, 0.05, rate, function (v) { rate = v; draw(); }, function (v) { return Math.round(v * 100) + '%'; });
    Book.slider(ctr, 'mean span length', 1, 10, 1, span, function (v) { span = v; draw(); });
    Book.button(ctr, 'corrupt (new draw)', function () { seed++; draw(); }, 'primary');
    t.addEventListener('input', draw);
    function draw() {
      box.innerHTML = ''; const toks = t.value.replace(/([.,!?;:])/g, ' $1 ').split(/\s+/).filter(Boolean); if (toks.length < 2) { out.innerHTML = '⚠ Type at least two tokens.'; return; }
      const r = Z.rng(seed * 7919 + toks.length);
      let m = kind === 'iid' ? Z.iidMask(toks.length, rate, r) : Z.spanMask(toks.length, rate, span, r, false);
      if (!m.some(Boolean)) m[r.int(toks.length)] = true;
      const inp = Z.toSentinels(toks, m, sname), tgt = Z.keepSpans(toks, m, sname);
      const show = function (ws) { return ws.map(function (w) { return /^<.+>$/.test(w) ? '<b style="color:' + C.orange + '">' + U.esc(w) + '</b>' : U.esc(w); }).join(' '); };
      pre(box, toks.map(function (w, i) { return m[i] ? '<u style="text-decoration-color:' + C.orange + ';text-decoration-thickness:2px">' + U.esc(w) + '</u>' : U.esc(w); }).join(' '), 'original (corrupted tokens underlined)');
      pre(box, show(inp) + ' &lt;/s&gt;', 'input');
      pre(box, show(tgt) + ' &lt;/s&gt;', 'target');
      const nn = m.filter(Boolean).length, runs = tgt.length - nn - 1;
      out.innerHTML = toks.length + ' tokens; ' + nn + ' corrupted (' + Math.round(100 * nn / toks.length) + '%) in ' + runs + ' run' + (runs === 1 ? '' : 's') + '. Input ' + (inp.length + 1) + ' tokens, target ' + (tgt.length + 1) + ' tokens (with &lt;/s&gt;). ' + (kind === 'span' ? 'The code first fixes the counts: round(' + toks.length + ' × ' + rate + ') = ' + Z.spanCounts(toks.length, rate, span).noise + ' noise tokens in round(that / ' + span + ') = ' + Z.spanCounts(toks.length, rate, span).spans + ' spans.' : 'Each token is corrupted independently with probability ' + rate + ', so the count varies from draw to draw.');
    }
    draw();
  };

  // ---------- Ch. 26: vocabulary mixture ----------
  W.vocabMix = function (host) {
    Book.head(host, 'A rough split of a 32,000-piece vocabulary', 'Set the parts of each language in the text that trains SentencePiece. As a simplification, each language gets slots in proportion to its share (our model, not a property of SentencePiece).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host), w = { English: 10, German: 1, French: 1, Romanian: 1 };
    Object.keys(w).forEach(function (k) { Book.slider(ctr, k, 0, 20, 1, w[k], function (v) { w[k] = v; draw(); }); });
    function draw() {
      const s = Object.keys(w).reduce(function (a, k) { return a + w[k]; }, 0) || 1;
      U.hbars(box, Object.keys(w).map(function (k, i) { return { label: k, value: 32000 * w[k] / s, note: U.int(32000 * w[k] / s) + ' (' + U.f(100 * w[k] / s, 1) + '%)', color: [C.blue, C.orange, C.green, C.purple][i] }; }), { max: 32000, ticks: [0, 8000, 16000, 24000, 32000], tickFmt: U.int, labelW: 100 });
      out.innerHTML = 'With the paper’s 10 : 1 : 1 : 1, English takes about 77% of the text. A language with few slots is cut into more, shorter pieces, so its sentences become longer token sequences.';
    }
    draw();
  };

  // ---------- Ch. 27: Adafactor ----------
  W.adafactorMem = function (host) {
    Book.head(host, 'Optimiser memory: Adam vs Adafactor', 'Extra numbers stored per weight matrix. Adam keeps two per weight (gradient average and squared-gradient average). Adafactor without momentum keeps one per row plus one per column.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let R = 768, Cc = 3072;
    Book.slider(ctr, 'rows', 64, 65536, 64, R, function (v) { R = v; draw(); }, U.int); Book.slider(ctr, 'columns', 64, 65536, 64, Cc, function (v) { Cc = v; draw(); }, U.int);
    function draw() {
      const adam = 2 * R * Cc, af = R + Cc;
      U.hbars(box, [{ label: 'the weights', value: R * Cc, note: U.int(R * Cc), color: C.grey }, { label: 'Adam state', value: adam, note: U.int(adam), color: C.red }, { label: 'Adafactor state', value: af, note: U.int(af), color: C.green }], { labelW: 130, max: adam * 1.15 });
      out.innerHTML = 'Adafactor stores ' + U.f(100 * af / adam, 3) + '% of Adam’s optimiser state for this matrix. For T5-11B’s largest matrices (1,024 × 65,536) that is 66,560 numbers instead of about 134 million.';
    }
    draw();
  };
  W.adafactorStep = function (host) {
    Book.head(host, 'One Adafactor step on a 4 × 5 matrix', 'A random gradient G (press “new gradient”). Left: the exact squared gradient G². Right: Adafactor’s factored estimate r_i c_j / mean(r) built from row and column averages. Below: the update after clipping and the relative step size (first step: β = 0, so the averages are just this step’s).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let seed = 3, lr = 0.01;
    Book.button(ctr, 'new gradient', function () { seed++; draw(); }); Book.slider(ctr, 'learning rate', 0.001, 0.05, 0.001, lr, function (v) { lr = v; draw(); }, function (v) { return U.f(v, 3); });
    function grid(parent, M, title, fmt) { const b = el('div', { style: 'display:inline-block;margin:4px 10px 4px 0;vertical-align:top' }, parent); el('div', { text: title, style: 'font:600 12px var(--font-ui);color:var(--muted)' }, b); U.table(b, [''].concat([1, 2, 3, 4, 5].map(String)), M.map(function (r, i) { return [String(i + 1)].concat(r.map(fmt || function (x) { return U.f(x, 2); })); })); }
    function draw() {
      box.innerHTML = ''; const r = Z.rng(seed), G = [], Wt = []; for (let i = 0; i < 4; i++) { G.push([]); Wt.push([]); for (let j = 0; j < 5; j++) { G[i].push((r() * 2 - 1) * (1 + i) * (j === 2 ? 3 : 1)); Wt[i].push((r() * 2 - 1) * 0.5); } }
      const G2 = G.map(function (row) { return row.map(function (g) { return g * g + 1e-30; }); }), rr = G2.map(function (row) { return row.reduce(function (a, b) { return a + b; }, 0) / 5; }), cc = [0, 1, 2, 3, 4].map(function (j) { return G2.reduce(function (a, row) { return a + row[j]; }, 0) / 4; }), mr = rr.reduce(function (a, b) { return a + b; }, 0) / 4;
      const Vh = rr.map(function (ri) { return cc.map(function (cj) { return ri * cj / mr; }); }), Uu = G.map(function (row, i) { return row.map(function (g, j) { return g / Math.sqrt(Vh[i][j]); }); });
      const rms = function (M) { let s = 0, n = 0; M.forEach(function (row) { row.forEach(function (x) { s += x * x; n++; }); }); return Math.sqrt(s / n); }, ru = rms(Uu), rw = rms(Wt), scale = lr * Math.max(1e-3, rw) / Math.max(1, ru);
      grid(box, G2, 'exact G²'); grid(box, Vh, 'factored estimate V̂'); grid(box, Uu.map(function (row) { return row.map(function (u) { return -scale * u; }); }), 'change to W', function (x) { return U.f(x, 4); });
      out.innerHTML = 'Row averages r = (' + rr.map(function (x) { return U.f(x, 2); }).join(', ') + '), column averages c = (' + cc.map(function (x) { return U.f(x, 2); }).join(', ') + '): 9 numbers stand in for 20. RMS(U) = ' + U.f(ru, 3) + (ru > 1 ? ' > 1, so U is divided by it (clipping)' : ' ≤ 1, no clipping') + '. Step = lr × max(0.001, RMS(W) = ' + U.f(rw, 3) + ') = ' + U.f(lr * Math.max(1e-3, rw), 5) + ' per unit of U.';
    }
    draw();
  };

  // ---------- Ch. 28: learning-rate schedule ----------
  W.lrSchedule = function (host) {
    Book.head(host, 'Inverse square root with a constant start', 'η(n) = 1/√max(n, k). Drag the step and the warm-up length k. The dashed line is the constant fine-tuning rate 0.001.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let n = 40000, k = 10000;
    Book.slider(ctr, 'step n', 1, 524288, 1000, n, function (v) { n = v; draw(); }, U.int); Book.slider(ctr, 'warm-up k', 1000, 50000, 1000, k, function (v) { k = v; draw(); }, U.int);
    function draw() {
      const pts = []; for (let s = 1000; s <= 524288; s += 4096) pts.push([s, 1 / Math.sqrt(Math.max(s, k))]);
      U.lines(box, [{ name: 'pre-training η(n)', color: C.blue, points: pts }, { name: 'fine-tuning 0.001', color: C.grey, dash: true, points: [[0, 0.001], [524288, 0.001]] }, { name: 'step n', color: C.orange, marker: 'circle', points: [[n, 1 / Math.sqrt(Math.max(n, k))]] }], { xmin: 0, xmax: 524288, ymin: 0, ymax: Math.max(0.012, 1.1 / Math.sqrt(k)), xticks: [0, 131072, 262144, 393216, 524288], xfmt: function (v) { return v ? U.f(v / 1024, 0) + 'k' : '0'; }, yfmt: function (v) { return U.f(v, 3); }, xlabel: 'step', ylabel: 'learning rate', height: 240 });
      out.innerHTML = 'η(' + U.int(n) + ') = 1/√' + U.int(Math.max(n, k)) + ' = <b>' + U.f(1 / Math.sqrt(Math.max(n, k)), 5) + '</b>. ' + (n <= k ? 'Still in the constant phase.' : 'Quadrupling the step halves the rate.');
    }
    draw();
  };

  // ---------- Ch. 29: token budget and packing ----------
  W.tokenBudget = function (host) {
    Book.head(host, 'How many tokens does pre-training see?', 'Steps × sequences per batch × tokens per sequence. Presets: the baseline (§3.1.2) and the final T5 (§3.7); BERT and RoBERTa totals are the paper’s rough figures.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let st = 19, bs = 7, len = 9;
    Book.slider(ctr, 'steps 2^', 10, 21, 1, st, function (v) { st = v; draw(); }, function (v) { return '2^' + v + ' = ' + U.int(Math.pow(2, v)); });
    Book.slider(ctr, 'sequences per batch 2^', 3, 12, 1, bs, function (v) { bs = v; draw(); }, function (v) { return U.int(Math.pow(2, v)); });
    Book.slider(ctr, 'tokens per sequence 2^', 7, 10, 1, len, function (v) { len = v; draw(); }, function (v) { return U.int(Math.pow(2, v)); });
    function draw() {
      const tot = Math.pow(2, st + bs + len);
      U.hbars(box, [{ label: 'your setting', value: Math.log10(tot), note: U.f(tot / 1e9, 1) + 'B', color: C.orange }, { label: 'T5 baseline (2^35)', value: Math.log10(Math.pow(2, 35)), note: '34B', color: C.blue }, { label: 'BERT (~137B)', value: Math.log10(137e9), note: '137B', color: C.grey }, { label: 'final T5 (~1T)', value: Math.log10(1e6 * 2048 * 512), note: '1.07T', color: C.green }, { label: 'RoBERTa (~2.2T)', value: Math.log10(2.2e12), note: '2.2T', color: C.grey }], { min: 8, max: 13, ticks: [8, 9, 10, 11, 12, 13], tickFmt: function (v) { return '10^' + v; }, labelW: 150 });
      out.innerHTML = '2^' + st + ' × 2^' + bs + ' × 2^' + len + ' = 2^' + (st + bs + len) + ' = <b>' + U.int(tot) + '</b> tokens (log scale).';
    }
    draw();
  };
  W.packer = function (host) {
    Book.head(host, 'Packing examples into 512-token rows', 'Random example lengths, placed greedily: each example goes into the first row with enough room. Without packing every example would get its own row of 512, mostly padding.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let mean = 120, seed = 1;
    Book.slider(ctr, 'mean example length', 20, 400, 10, mean, function (v) { mean = v; draw(); }); Book.button(ctr, 'new examples', function () { seed++; draw(); });
    function draw() {
      box.innerHTML = ''; const r = Z.rng(seed), ex = []; for (let i = 0; i < 24; i++) ex.push(Math.min(512, Math.max(5, Math.round(-mean * Math.log(1 - r() * 0.999)))));
      const rows = []; ex.forEach(function (n, i) { let row = rows.filter(function (rw) { return rw.used + n <= 512; })[0]; if (!row) { row = { used: 0, parts: [] }; rows.push(row); } row.parts.push([i, n]); row.used += n; });
      const svg = U.svg(box, 620, rows.length * 18 + 4, 300), Sx = function (t, a) { return Book.svg(t, a, svg); }, cols = [C.blue, C.orange, C.green, C.purple, C.teal, C.red, C.gold, C.pink];
      rows.forEach(function (rw, k) { let x = 0; Sx('rect', { x: 0, y: 2 + k * 18, width: 612, height: 15, fill: 'var(--panel)', stroke: 'var(--line)' }); rw.parts.forEach(function (p) { Sx('rect', { x: x * 612 / 512, y: 2 + k * 18, width: p[1] * 612 / 512 - 1, height: 15, fill: U.rgba(cols[p[0] % 8], 0.6) }); x += p[1]; }); });
      const tok = ex.reduce(function (a, b) { return a + b; }, 0);
      out.innerHTML = '24 examples, ' + U.int(tok) + ' tokens → <b>' + rows.length + ' rows</b> (' + U.f(100 * tok / (rows.length * 512), 1) + '% filled) instead of 24 rows (' + U.f(100 * tok / (24 * 512), 1) + '% filled). In the real pipeline attention is also masked so packed examples cannot see each other.';
    }
    draw();
  };

  // ---------- Ch. 30: Table 1 ----------
  W.table1 = function (host) {
    Book.head(host, 'Table 1: the baseline', 'Mean of 10 runs ± standard deviation, and the network without pre-training. Choose a view.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = el('div', { class: 'out' }, host); let view = 'table';
    Book.select(ctr, 'view:', [{ value: 'table', label: 'the table' }, { value: 'gain', label: 'gain from pre-training in sds' }, { value: 'noise', label: 'sd as % of the score' }], view, function (x) { view = x; draw(); });
    function draw() {
      box.innerHTML = '';
      if (view === 'table') U.table(box, [''].concat(TD.BENCH), [['<b>★ Baseline average</b>'].concat(TD.BASE.map(function (x) { return '<b>' + x.toFixed(2) + '</b>'; })), ['Baseline sd'].concat(TD.SD.map(function (x) { return x.toFixed(3); })), ['No pre-training'].concat(TD.NOPRE.map(function (x) { return x.toFixed(2); }))]);
      else if (view === 'gain') U.hbars(box, TD.BENCH.map(function (b, i) { const g = (TD.BASE[i] - TD.NOPRE[i]) / TD.SD[i]; return { label: TD.BENCH_LONG[i], value: g, note: U.f(g, 1) + ' sd', color: C.green }; }), { labelW: 200, max: 100, ticks: [0, 25, 50, 75, 100] });
      else U.hbars(box, TD.BENCH.map(function (b, i) { const p = 100 * TD.SD[i] / TD.BASE[i]; return { label: TD.BENCH_LONG[i], value: p, note: U.f(p, 2) + '%', color: C.grey }; }), { labelW: 200, max: 0.8, ticks: [0, 0.2, 0.4, 0.6, 0.8] });
      out.innerHTML = view === 'gain' ? 'Every gain except English→French is far beyond 2 sd. EnFr: (39.82 − 39.77)/0.090 = 0.6 sd, a tie.' : view === 'noise' ? 'Run-to-run noise is below 0.6% of the score on every benchmark; SuperGLUE (sd 0.416) is the noisiest in absolute terms.' : 'Scores on validation sets. GLUE and SuperGLUE are averages over their tasks; CNNDM is ROUGE-2-F; SQuAD is exact match; WMT is BLEU.';
    }
    draw();
  };
})();
