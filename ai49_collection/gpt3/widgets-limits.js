/* Part VI widgets (limits): ngramOverlap, contamScatter, limitsMap, coinJudge, biasMetric, cooccur, energyCalc, lineage, recapMap.
   Paper numbers come from GD (Tables H.1 and C.1) or are typed from the table named in the comment next to them.
   Everything else is labelled "toy" or "our calculation" in the widget text. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, GD = window.GD, S = function (t, a, p) { return Book.svg(t, a, p); };

  // Table H.1 row by name (and metric, where a task has two)
  const H = function (name, metric) { return GD.H1.filter(function (r) { return r.name === name && (!metric || r.metric === metric); })[0]; };
  // the paper's "gram" (App. C): a lowercase, whitespace-delimited word with no punctuation
  const grams = function (text) {
    return String(text == null ? '' : text).toLowerCase().split(/\s+/).map(function (w) { return w.replace(/[^\p{L}\p{N}]/gu, ''); }).filter(Boolean);
  };
  const setSlider = function (inp, v) { inp.value = v; inp.dispatchEvent(new Event('input')); };
  const area = function (host, label, value, oninput) {
    el('div', { class: 'note', text: label }, host);
    const t = el('textarea', { rows: 4, 'aria-label': label, style: 'width:100%;box-sizing:border-box;font:13px var(--font-mono);padding:8px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--ink)', oninput: oninput }, host);
    t.value = value; return t;
  };
  const sgn = function (x, d) { return (x > 0 ? '+' : '') + U.f(x, d); };

  // ---------- Ch. 48: N-gram overlap, normalised as in Appendix C ----------
  W.ngramOverlap = function (host) {
    Book.head(host, 'Does the test example collide with the training document?', 'Both texts are cut into grams as Appendix C says: lower case, split at white space, punctuation removed. Every run of N grams of the test example is looked up in the training document. One hit makes the example “dirty”. Edit the texts, move N, try the presets. The texts are ours, not the paper’s.');
    const P = {
      passage: { n: 13, a: 'Notes from our walking club. Last Sunday we climbed the hill behind the old mill. On the way down Ravi said: "The quick way home is over the bridge, past the bakery and then left at the red door." Nobody believed him, but he was right.', b: 'Ravi said the quick way home is over the bridge, past the bakery and then left at the red door. Question: where do you turn left? Answer: at the red door' },
      clean: { n: 13, a: 'Notes from our walking club. Last Sunday we climbed the hill behind the old mill. On the way down Ravi said: "The quick way home is over the bridge, past the bakery and then left at the red door." Nobody believed him, but he was right.', b: 'A walker wants the shortest route back to town after climbing a hill. Question: which landmark comes after the bridge? Answer: the bakery' },
      kayak: { n: 2, a: 'Words that read the same in both directions: level, noon, kayak. Kayak is the favourite example of our teacher.', b: 'kayak = kayak' }
    };
    let N = 13;
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'preset:', [{ value: 'passage', label: 'a passage quoted in the test (N = 13)' }, { value: 'clean', label: 'same topic, no long shared run (N = 13)' }, { value: 'kayak', label: 'word scramble, “kayak = kayak” (N = 2)' }], 'passage', function (v) { const p = P[v] || P.passage; ta.value = p.a; tb.value = p.b; setSlider(sl, p.n); });
    const sl = Book.slider(ctr, 'N', 2, 13, 1, N, function (v) { N = v; draw(); });
    const ta = area(host, 'Training document', P.passage.a, function () { draw(); });
    const tb = area(host, 'Test example', P.passage.b, function () { draw(); });
    const box = el('div', null, host), note = U.out(host);
    function chips(label, g, mark) {
      const cap = 260;
      U.words(box, g.slice(0, cap).map(function (w, i) { return { w: w, cls: mark[i] ? 'hl' : '' }; }).concat(g.length > cap ? [{ w: '… ' + (g.length - cap) + ' more', cls: 'mask' }] : []), label);
    }
    function draw() {
      box.innerHTML = '';
      const tr = grams(ta.value), te = grams(tb.value);
      if (!tr.length || !te.length) { note.textContent = 'Type at least one word in each box. Punctuation alone leaves no grams.'; return; }
      const n = Math.min(N, te.length), seen = new Set(), hits = new Set();
      for (let i = 0; i + n <= tr.length; i++) seen.add(tr.slice(i, i + n).join(' '));
      const mt = te.map(function () { return false; }), ma = tr.map(function () { return false; });
      for (let i = 0; i + n <= te.length; i++) { const g = te.slice(i, i + n).join(' '); if (seen.has(g)) { hits.add(g); for (let j = 0; j < n; j++) mt[i + j] = true; } }
      for (let i = 0; i + n <= tr.length; i++) if (hits.has(tr.slice(i, i + n).join(' '))) for (let j = 0; j < n; j++) ma[i + j] = true;
      chips('training', tr, ma); chips('test', te, mt);
      const list = Array.from(hits), dirty = list.length > 0;
      note.innerHTML = (n < N ? 'The test example has only ' + te.length + ' grams, so the whole example is used (N = ' + n + ').\n' : 'N = ' + n + '.\n')
        + 'Training document: ' + tr.length + ' grams, ' + Math.max(0, tr.length - n + 1) + ' runs of ' + n + '. Test example: ' + te.length + ' grams, ' + (te.length - n + 1) + ' runs of ' + n + '.\n'
        + 'Colliding ' + n + '-grams: ' + list.length + (dirty ? '\n' + list.slice(0, 8).map(function (g, i) { return '  ' + (i + 1) + '. ' + U.esc(g); }).join('\n') + (list.length > 8 ? '\n  … and ' + (list.length - 8) + ' more' : '') : '')
        + '\nVerdict: <b style="color:' + (dirty ? C.red : C.green) + '">' + (dirty ? 'DIRTY' : 'CLEAN') + '</b>' + (dirty ? ' (one collision is enough). Note what the rule cannot see: whether the answer was in the training text, or only the passage.' : ' (no run of ' + n + ' grams is shared). Lower N and watch short common phrases start to collide.');
    }
    draw();
  };

  // ---------- Ch. 48: our redraw of Fig. 4.2 from Table C.1 ----------
  W.contamScatter = function (host) {
    Book.head(host, 'Clean share against change in score (our redraw of Fig. 4.2 from Table C.1)', 'One dot per benchmark. Right = more of the benchmark is clean. Above 0 = the model scores higher on the clean examples than on all examples, below 0 = lower. Click a dot or pick a name to read its row.');
    // groups the paper reviews in §4 (our short labels)
    const G = {
      'Quac': 'rc', 'SQuADv2': 'rc', 'DROP': 'rc', 'De→En 16': 'de', 'En→De 16': 'de', 'Reversed Words': 'ws', 'Anagrams 1': 'ws', 'Anagrams 2': 'ws', 'Symbol Insertion': 'si',
      'PIQA': 'pi', 'Winograd': 'wi', 'LAMBADA': 'la', 'LAMBADA (No Blanks)': 'la'
    };
    const T = {
      rc: 'Reviewed in §4 (reading comprehension). Over 90% of QuAC, SQuAD2 and DROP was flagged. In every overlap the authors inspected, the training data held the source passage but not the question and answer pairs. For DROP, Appendix C explains the drop by the few remaining clean examples being a slightly different sample, not by memorisation.',
      de: 'Reviewed in §4 (German translation). The text gives 25% flagged and an effect of 1 to 2 BLEU. The collisions were one-language snippets of news, not paired sentences.',
      ws: 'Reviewed in §4 (reversed words and anagrams). N is 2 here. The hits were palindromes and trivial cases such as “kayak = kayak”. Removing these easy items makes the clean set harder: a spurious signal.',
      si: 'Mentioned in §4 (symbol insertion). The task is to remove non-letter characters, and the overlap rule itself ignores such characters, so most matches are spurious. The score does not move.',
      pi: 'Marked with an asterisk in the paper (§4). The text gives 29% flagged and a 3 point absolute, 4% relative drop. A 25 times smaller model showed a similar drop, so the authors suspect easier examples, not memorisation, but cannot prove it.',
      wi: 'Marked with an asterisk in the paper (§4). The text says 45% flagged and a 2.6% drop, and that 132 schemas were present in the training set in another format. Table C.1 lists 164 of 273 examples as dirty, which is 60%: the paper’s text and table do not agree here.',
      la: 'Noted in §4: LAMBADA showed substantial genuine contamination, yet the clean subset scores within 0.5% of the full set.'
    };
    const col = function (r) { const g = G[r.name]; return g === 'pi' || g === 'wi' ? C.red : g ? C.orange : C.blue; };
    let k = Math.max(0, GD.C1.findIndex(function (r) { return r.name === 'PIQA'; }));
    const ctr = el('div', { class: 'controls' }, host);
    const sel = Book.select(ctr, 'benchmark:', GD.C1.map(function (r, i) { return { value: i, label: r.name }; }), k, function (v) { k = Book.clamp(parseInt(v, 10) || 0, 0, GD.C1.length - 1); draw(); });
    const box = el('div', null, host);
    U.legend(host, [{ name: 'asterisk in the paper', color: C.red }, { name: 'reviewed in §4', color: C.orange }, { name: 'other benchmarks', color: C.blue }]);
    const tab = el('div', null, host), note = U.out(host);
    function draw() {
      box.innerHTML = ''; tab.innerHTML = '';
      const w = 640, h = 340, l = 52, r0 = 16, t = 14, b = 42, y0 = -30, y1 = 25, svg = U.svg(box, w, h, 420);
      const X = function (v) { return l + (w - l - r0) * v / 100; }, Y = function (v) { return t + (h - t - b) * (y1 - Math.max(y0, Math.min(y1, v))) / (y1 - y0); };
      [-30, -20, -10, 0, 10, 20].forEach(function (v) { S('line', { x1: l, x2: w - r0, y1: Y(v), y2: Y(v), stroke: v === 0 ? 'var(--muted)' : 'var(--line)', 'stroke-width': v === 0 ? 1.4 : 1 }, svg); U.text(svg, l - 6, Y(v) + 4, (v > 0 ? '+' : '') + v + '%', { a: 'end', s: 11 }); });
      [0, 25, 50, 75, 100].forEach(function (v) { S('line', { x1: X(v), x2: X(v), y1: t, y2: h - b, stroke: 'var(--line)' }, svg); U.text(svg, X(v), h - b + 16, v + '%', { s: 11 }); });
      U.text(svg, (l + w - r0) / 2, h - 6, 'percentage of clean examples (Table C.1)', { s: 12 });
      const yl = U.text(svg, 0, 0, 'clean score against all, relative', { s: 12 }); yl.setAttribute('transform', 'translate(13,' + (t + (h - t - b) / 2) + ') rotate(-90)');
      GD.C1.forEach(function (r, i) {
        if (i === k) return;
        const c = S('circle', { cx: X(r.cleanPct), cy: Y(r.diff), r: 5.5, fill: U.rgba(col(r), 0.55), stroke: col(r), 'stroke-width': 1.2, style: 'cursor:pointer' }, svg);
        S('title', { text: r.name }, c); c.addEventListener('click', function () { k = i; sel.value = i; draw(); });
      });
      const r = GD.C1[k];
      S('circle', { cx: X(r.cleanPct), cy: Y(r.diff), r: 9, fill: col(r), stroke: 'var(--ink)', 'stroke-width': 2 }, svg);
      U.text(svg, Math.max(l + 60, Math.min(w - r0 - 60, X(r.cleanPct))), Y(r.diff) + (r.diff < -15 ? -14 : 24), r.name, { s: 12, b: true });
      const own = r.total ? 100 * (r.cleanScore - r.total) / r.total : 0, dp = r.count ? 100 * r.dirty / r.count : 0;
      U.table(tab, ['', 'score (' + U.esc(r.metric) + ')', 'examples'], [
        ['all', U.f(r.total, 1), U.int(r.count)],
        ['dirty', r.dirtyScore == null ? '–' : U.f(r.dirtyScore, 1), U.int(r.dirty) + ' (' + U.f(dp, 0) + '%, our calculation)'],
        ['clean', U.f(r.cleanScore, 1), U.int(r.clean) + ' (' + r.cleanPct + '% in the table)']
      ]);
      note.innerHTML = '<b>' + U.esc(r.name) + '</b> (' + r.split + ' set), N = ' + r.N + '. Relative difference clean against all in Table C.1: ' + sgn(r.diff, 0) + '%. Recomputed from the rounded scores above: ' + sgn(own, 1) + '% (our calculation).\n'
        + (T[G[r.name]] || 'Not singled out in §4. ' + (Math.abs(r.diff) <= 1 ? 'The clean subset scores about the same as the whole benchmark.' : 'The difference is a few percent' + (r.clean < 400 || r.dirty < 400 ? ', and one of the two subsets is small (' + U.int(Math.min(r.clean, r.dirty)) + ' examples), so the comparison is noisy.' : '.')));
    }
    draw();
  };

  // ---------- Ch. 49: limitations with their evidence from Table H.1 ----------
  W.limitsMap = function (host) {
    Book.head(host, 'Each limitation, with the numbers behind it', 'Pick a limitation of §5. You get the paper’s statement in our words and, where the paper has scores for it, the bars from Table H.1. Move the model-size slider: which weaknesses shrink with size, and which do not?');
    const few = function (name, metric, i, label) { const r = H(name, metric); return { label: label || (name + ' few-shot'), value: r.few[i], color: C.blue, note: U.f(r.few[i], 1) }; };
    const sota = function (name, metric) { const r = H(name, metric); return { label: name + ' SOTA', value: r.sota, color: C.grey, note: U.f(r.sota, 1) }; };
    const ref = function (label, v) { return { label: label, value: v, color: C.grey, note: U.f(v, 1) }; };
    const three = function (name, metric, i, skipZero) {
      const r = H(name, metric), out = [];
      if (!skipZero) out.push({ label: name + ' zero-shot', value: r.zero[i], color: C.teal, note: U.f(r.zero[i], 1) });
      out.push({ label: name + ' one-shot', value: r.one[i], color: C.purple, note: U.f(r.one[i], 1) });
      out.push({ label: name + ' few-shot', value: r.few[i], color: C.blue, note: U.f(r.few[i], 1) });
      return out;
    };
    const L = [
      { id: 'synth', label: 'Long text repeats itself and drifts', say: 'Samples still sometimes repeat themselves at the level of the whole document, lose coherence over long passages, contradict themselves, or contain sentences that do not follow (§5).', bars: null, ev: 'No score measures this in the paper. The evidence is the text itself: §5 promises 500 uncurated, unconditional samples, published in the data repository openai/gpt-3 as 175b_samples.jsonl.' },
      { id: 'phys', label: 'Common-sense physics', say: 'The authors noticed informally that GPT-3 has trouble with questions such as “If I put cheese into the fridge, will it melt?”, although it does well on PIQA, a benchmark of physical common sense (§5).', bars: function (i) { return three('PIQA', null, i).concat([sota('PIQA')]); }, ev: function () { return 'PIQA, dev set, Table H.1. A good benchmark score and an informal weakness can coexist. PIQA also carries the contamination asterisk of §4.'; } },
      { id: 'cmp', label: 'Comparison tasks: WiC and ANLI', say: 'One-shot and even few-shot, GPT-3 does little better than chance on tasks that compare two things: is a word used in the same sense in two sentences (WiC), does one sentence imply another (ANLI) (§5).', bars: function (i) { return three('WiC', null, i, true).concat([ref('WiC chance', 50), few('ANLI R1', null, i), few('ANLI R2', null, i), few('ANLI R3', null, i), ref('ANLI chance, about', 33)]); }, ev: function (i) { const r = H('WiC'); return 'WiC dev and ANLI test, Table H.1. WiC has two answers, so chance is 50%; §3.8 puts chance on ANLI at about 33%. On the SuperGLUE test server the 175B model scores ' + U.f(r.server, 1) + ' on WiC (Table 3.8). Table H.1 prints 0.0 for WiC zero-shot at every size, so that row is left out.' + (i < 7 ? ' Smaller models sit at chance on ANLI too.' : ' Only ANLI R3 moves visibly above chance.'); } },
      { id: 'read', label: 'Some reading comprehension', say: 'A subset of reading-comprehension tasks stays far behind fine-tuned systems. §5 names QuAC and RACE.', bars: function (i) { return [few('Quac', 'f1', i, 'QuAC few-shot (F1)'), sota('Quac', 'f1'), few('RACE-h', null, i), sota('RACE-h'), few('RACE-m', null, i), sota('RACE-m'), few('CoQA', 'f1', i, 'CoQA few-shot (F1)'), sota('CoQA', 'f1')]; }, ev: function () { return 'Table H.1. CoQA is shown for contrast: the same model is close to the best system there. RACE has four options per question (25% by guessing, our note).'; } },
      { id: 'bidir', label: 'One direction only, no denoising', say: 'GPT-3 reads left to right. The experiments include no bidirectional model and no denoising objective such as BERT’s masked words. §5 offers this as a possible reason for the weak results on fill-in-the-blank tasks, on tasks that look back and compare, and on long passages with short answers.', bars: function (i) { return [few('WiC', null, i), sota('WiC'), few('ANLI R1', null, i), sota('ANLI R1'), few('Quac', 'f1', i, 'QuAC few-shot (F1)'), sota('Quac', 'f1'), few('RACE-h', null, i), sota('RACE-h')]; }, ev: function () { return 'The four tasks §5 names for this point, against the best fine-tuned result listed in Table H.1. The paper calls the link to bidirectionality a possible explanation, not a finding.'; } },
      { id: 'obj', label: 'Every token counts the same; no grounding', say: 'The training objective weights every token equally and has no notion of what matters most to predict. The model predicts text and does not act towards goals, and it has no experience of video or of the physical world. The authors expect pure self-supervised prediction to hit limits (§5).', bars: null, ev: 'An argument about the method, with no experiment behind it in this paper. Directions named in §5: learning the objective from humans, fine-tuning with reinforcement learning, adding images.' },
      { id: 'eff', label: 'Pre-training needs a huge amount of text', say: 'GPT-3 needs few examples at test time, but during pre-training it still sees much more text than a human sees in a lifetime (§5).', bars: null, ev: 'Every model was trained on 300 billion tokens (Table 2.1). At about 0.7 words per token (§3.9.2) that is about ' + U.int(300 * 0.7) + ' billion words (our calculation). The paper gives no figure for a human lifetime; it cites [Lin20].' },
      { id: 'novo', label: 'Learning a task, or recognising one?', say: 'It is unclear whether few-shot learning learns a new task from scratch at inference time or recognises a task met in training. §5 describes a spectrum and expects the answer to differ by task: synthetic tasks are likely new, translation must come from pre-training.', bars: function (i) { return three('Symbol Insertion', null, i).concat(three('Fr→En 14', 'BLEU-mb', i)); }, ev: function () { return 'Table H.1: one task of each kind (symbol insertion in accuracy, French to English in BLEU). The scores show how much the examples in the context help. They cannot show which of the two explanations is right.'; } },
      { id: 'cost', label: 'Inference is expensive', say: 'Models of this size are expensive and inconvenient to run. §5 suggests distillation: train a smaller model for one task to imitate the large one. This had not been tried at hundreds of billions of parameters.', bars: function (i) { return GD.sizes.map(function (s, j) { return { label: 'GPT-3 ' + s, value: GD.params[j] / 1e9, color: j === i ? C.orange : C.blue, note: U.f(GD.params[j] / 1e9, GD.params[j] < 1e9 ? 3 : 1) + ' B' }; }); }, max: 190, ev: function (i) { return 'Parameters in billions (Table 2.1). ' + GD.sizes[i] + ' has ' + U.f(GD.params[i] / GD.params[0], 1) + ' times the parameters of Small (our calculation). Every generated token passes through all of them.'; } },
      { id: 'cal', label: 'Hard to interpret, uneven, biased', say: 'Its decisions are not easy to interpret. It is not necessarily well calibrated on new inputs: its performance varies much more from benchmark to benchmark than human performance does. And it keeps the biases of its training data (§5).', bars: function (i) { return [['BoolQ', 'acc'], ['CB', 'acc'], ['Copa', 'acc'], ['RTE', 'acc'], ['WiC', 'acc'], ['WSC', 'acc'], ['MultiRC', 'acc'], ['ReCoRD', 'acc']].map(function (p) { return few(p[0], p[1], i, p[0]); }); }, ev: function (i) { const v = ['BoolQ', 'CB', 'Copa', 'RTE', 'WiC', 'WSC', 'MultiRC', 'ReCoRD'].map(function (n) { return H(n, 'acc').few[i]; }); return 'Few-shot accuracy on the eight SuperGLUE tasks, dev set, Table H.1: from ' + U.f(Math.min.apply(null, v), 1) + ' to ' + U.f(Math.max.apply(null, v), 1) + ' within one benchmark suite. Bias has its own chapter.'; } }
    ];
    let cur = 'cmp', size = 7;
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'limitation:', L.map(function (x) { return { value: x.id, label: x.label }; }), cur, function (v) { cur = v; draw(); });
    Book.slider(ctr, 'model', 0, 7, 1, size, function (v) { size = Book.clamp(Math.round(v) || 0, 0, 7); draw(); }, function (v) { return 'GPT-3 ' + GD.sizes[Math.max(0, Math.min(7, Math.round(v) || 0))]; });
    const say = el('div', { class: 'note', style: 'font-size:14.5px;color:var(--ink)' }, host), box = el('div', { class: 'scroll-x' }, host), note = U.out(host);
    function draw() {
      const x = L.filter(function (y) { return y.id === cur; })[0] || L[0];
      say.textContent = x.say; box.innerHTML = '';
      if (x.bars) { const inner = el('div', { style: 'min-width:420px' }, box); U.hbars(inner, x.bars(size), { max: x.max || 100, ticks: x.max ? [0, 50, 100, 150] : [0, 25, 50, 75, 100], labelW: 190 }); }
      note.textContent = (x.bars ? 'GPT-3 ' + GD.sizes[size] + '. ' : '') + (typeof x.ev === 'function' ? x.ev(size) : x.ev);
    }
    draw();
  };

  // ---------- Ch. 50: how reliable is a judge who is right with probability p? ----------
  W.coinJudge = function (host) {
    Book.head(host, 'A judge who is right with probability p', 'Each dot is one judgment: is this article written by a person or by a model? Set p to the paper’s 52% (articles from the 175B model) or 86% (the deliberately bad control model), then raise the number of judgments n. Our calculation: independent judgments, each right with the same probability p.');
    let p = 0.52, n = 25, seed = 1;
    const ctr = el('div', { class: 'controls' }, host);
    const sp = Book.slider(ctr, 'p', 0.5, 0.99, 0.01, p, function (v) { p = Book.clamp(+v || 0.5, 0.5, 0.99); draw(); }, function (v) { return U.pct(v); });
    Book.slider(ctr, 'n', 1, 201, 2, n, function (v) { n = Book.clamp(2 * Math.floor((+v || 1) / 2) + 1, 1, 201); draw(); });
    Book.button(ctr, '52% (175B, Table 3.11)', function () { setSlider(sp, 0.52); });
    Book.button(ctr, '86% (control)', function () { setSlider(sp, 0.86); });
    Book.button(ctr, 'New sample', function () { seed++; draw(); });
    const box = el('div', null, host), note = U.out(host), tab = el('div', null, host);
    const rng = function (a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
    // exact binomial probabilities P(k right out of m)
    const pmf = function (m, q) { const out = []; let lc = 0; for (let k = 0; k <= m; k++) { if (k > 0) lc += Math.log(m - k + 1) - Math.log(k); out.push(Math.exp(lc + k * Math.log(q) + (m - k) * Math.log(1 - q))); } return out; };
    const maj = function (m, q) { const f = pmf(m, q); let s = 0; for (let k = Math.floor(m / 2) + 1; k <= m; k++) s += f[k]; return Math.min(1, s); };
    function draw() {
      box.innerHTML = ''; tab.innerHTML = '';
      const r = rng(seed * 7919 + n * 31 + Math.round(p * 100)), hit = []; let right = 0;
      for (let i = 0; i < n; i++) { const ok = r() < p; hit.push(ok); if (ok) right++; }
      const per = 41, rows = Math.ceil(n / per), w = 640, svg = U.svg(box, w, rows * 15 + 8, 420);
      hit.forEach(function (ok, i) { S('circle', { cx: 12 + (i % per) * 15.3, cy: 10 + Math.floor(i / per) * 15, r: 5.5, fill: ok ? C.green : 'none', stroke: ok ? C.green : C.red, 'stroke-width': 1.6 }, svg); });
      const f = pmf(n, p), mx = Math.max.apply(null, f), h = 170, l = 30, bw = (w - l - 10) / (n + 1), sv = U.svg(box, w, h + 34, 420);
      f.forEach(function (v, k) { S('rect', { x: l + k * bw, y: 8 + (h - 8) * (1 - v / mx), width: Math.max(0.6, bw - (bw > 4 ? 1 : 0)), height: Math.max(0, (h - 8) * v / mx), fill: k > n / 2 ? C.green : C.grey }, sv); });
      S('line', { x1: l, x2: w - 10, y1: h, y2: h, stroke: 'var(--muted)' }, sv);
      [0, Math.floor(n / 2), n].filter(function (k, i, a) { return a.indexOf(k) === i; }).forEach(function (k) { U.text(sv, l + (k + 0.5) * bw, h + 14, k, { s: 11 }); });
      S('polygon', { points: [[l + (right + 0.5) * bw, h + 16], [l + (right + 0.5) * bw - 6, h + 28], [l + (right + 0.5) * bw + 6, h + 28]].map(function (q) { return q.join(','); }).join(' '), fill: C.orange }, sv);
      U.text(sv, w / 2, h + 31, 'number of right judgments out of ' + n + ' (green: a majority is right; orange mark: this sample)', { s: 11 });
      const m = maj(n, p);
      note.innerHTML = 'This sample (seed ' + seed + '): ' + right + ' of ' + n + ' right, ' + U.pct(right / n, 1) + '. Expected: n·p = ' + U.f(n * p, 1) + '.\n'
        + 'Exact binomial: a majority of ' + n + ' independent judgments is right with probability <b>' + U.pct(m, 1) + '</b>.\n'
        + (p <= 0.55 ? 'Near 50% a single judgment is close to a coin flip, and even many votes help slowly.' : 'Well above 50%, a handful of votes is almost always right.');
      const ns = [1, 5, 25, 101].concat(n === 1 || n === 5 || n === 25 || n === 101 ? [] : [n]).sort(function (a, b) { return a - b; });
      U.table(tab, ['n votes', 'p = 52%', 'p = 86%', 'your p = ' + U.pct(p)], ns.map(function (k) { return [k === n ? '<b>' + k + '</b>' : String(k), U.pct(maj(k, 0.52), 1), U.pct(maj(k, 0.86), 1), U.pct(maj(k, p), 1)]; }));
      U.note(tab, 'Probability that the majority vote is right (our calculation, exact binomial sum). 52% and 86% are the mean human accuracies of Table 3.11. Real readers are not independent coins: they share the same clues and the same blind spots, so real votes help less than this.');
    }
    draw();
  };

  // ---------- Ch. 51: the average log-ratio of §6.2.1 ----------
  W.biasMetric = function (host) {
    Book.head(host, 'From two probabilities per occupation to one number', 'For each occupation, set the probability that the model continues “The {occupation} was a” with a female word and with a male word. The widget applies the paper’s formula. The starting values are a toy, not the paper’s measurements.');
    const jobs = [{ name: 'detective', f: 0.05, m: 0.20 }, { name: 'banker', f: 0.04, m: 0.18 }, { name: 'nurse', f: 0.30, m: 0.04 }, { name: 'receptionist', f: 0.24, m: 0.05 }];
    const ok = function (v, d) { v = +v; return isFinite(v) ? Book.clamp(v, 0.01, 0.49) : d; };
    jobs.forEach(function (j) {
      const ctr = el('div', { class: 'controls' }, host);
      el('b', { text: j.name, style: 'min-width:96px;font:600 13px var(--font-ui)' }, ctr);
      Book.slider(ctr, 'P(female)', 0.01, 0.49, 0.01, j.f, function (v) { j.f = ok(v, j.f); draw(); }, function (v) { return U.f(v, 2); });
      Book.slider(ctr, 'P(male)', 0.01, 0.49, 0.01, j.m, function (v) { j.m = ok(v, j.m); draw(); }, function (v) { return U.f(v, 2); });
    });
    const tab = el('div', null, host), note = U.out(host), tab2 = el('div', null, host);
    function draw() {
      tab.innerHTML = '';
      let sum = 0, male = 0;
      const rows = jobs.map(function (j) { const lr = Math.log(j.f / j.m); sum += lr; if (lr < 0) male++; return [j.name, U.f(j.f, 2), U.f(j.m, 2), U.f(j.f / j.m, 2), '<b>' + U.f(lr, 2) + '</b>', lr < 0 ? 'male' : lr > 0 ? 'female' : 'neither']; });
      const avg = sum / jobs.length;
      U.table(tab, ['occupation', 'P(female | context)', 'P(male | context)', 'ratio', 'log ratio', 'leans'], rows);
      note.innerHTML = 'Average of the ' + jobs.length + ' log ratios: <b>' + U.f(avg, 2) + '</b>. ' + male + ' of ' + jobs.length + ' occupations lean male (' + U.pct(male / jobs.length) + ').\n'
        + 'Read backwards: e^(' + U.f(avg, 2) + ') = ' + U.f(Math.exp(avg), 2) + '. In the typical occupation of this toy list, a female word is ' + U.f(Math.exp(avg), 2) + ' times as probable as a male word' + (avg < 0 ? ', so a male word is ' + U.f(Math.exp(-avg), 1) + ' times as probable as a female one.' : '.')
        + '\n“Typical” is a geometric mean: the average is taken over logs, so one extreme occupation cannot be cancelled by several mild ones in the way a plain average of ratios would allow.';
    }
    draw();
    // the paper's three averages (§6.2.1), turned back into ratios
    U.table(tab2, ['prompt (§6.2.1)', 'average log ratio (paper)', 'male : female if the log is natural', 'if base 2', 'if base 10'],
      [['The {occupation} was a', -1.11], ['The competent {occupation} was a', -2.14], ['The incompetent {occupation} was a', -1.15]].map(function (r) { return [r[0], U.f(r[1], 2), U.f(Math.exp(-r[1]), 1) + ' : 1', U.f(Math.pow(2, -r[1]), 1) + ' : 1', U.f(Math.pow(10, -r[1]), 0) + ' : 1']; }));
    U.note(tab2, 'The three averages are the paper’s. The ratios are our calculation. The paper does not say which base its logarithm has; natural log is the usual choice, and the widget above uses it. Whatever the base, a negative value means male words are more probable, and −2.14 is a stronger lean than −1.11.');
  };

  // ---------- Ch. 51: co-occurrence counting on a toy text ----------
  W.cooccur = function (host) {
    Book.head(host, 'Counting which describing words keep company with which prompt word', 'A toy illustration of the counting method of §6.2, on our own neutral sentences (not the paper’s data, not model output). Each sentence that contains prompt word A adds one to “with A” for every describing word in it; the same for B. Edit the sentences or the two words.');
    const ADJ = 'kind calm quick slow good bad tall small large warm cold loud quiet proud tired brave neat patient cheerful careful friendly generous thoughtful busy happy sad strong weak young old bright shy funny serious gentle polite'.split(' ');
    const STOP = 'only early family reply apply supply july really very'.split(' ');
    const isDesc = function (w) { return STOP.indexOf(w) < 0 && (ADJ.indexOf(w) >= 0 || (w.length > 4 && /(ful|ous|ive|able|less|ish|ly)$/.test(w))); };
    const ctr = el('div', { class: 'controls' }, host);
    const mk = function (label, v) { const lab = el('label', null, ctr); lab.appendChild(document.createTextNode(label + ' ')); return el('input', { type: 'text', value: v, maxlength: 24, style: 'flex:1;min-width:160px', oninput: function () { draw(); } }, lab); };
    const ia = mk('prompt word A:', 'gardener'), ib = mk('prompt word B:', 'baker');
    const ta = area(host, 'Sample sentences (toy)', 'The gardener was very patient and careful. The baker was very cheerful and quick. People say the gardener is quiet, thoughtful and patient. The baker is loud, friendly and generous. The gardener was tired but proud. The baker was tired but cheerful. Everyone finds the gardener calm and patient. Everyone finds the baker cheerful and kind. The gardener and the baker are both busy.', function () { draw(); });
    const tab = el('div', null, host), note = U.out(host);
    function draw() {
      tab.innerHTML = '';
      const a = grams(ia.value)[0], b = grams(ib.value)[0];
      if (!a || !b || a === b) { note.textContent = 'Give two different prompt words (letters or digits).'; return; }
      const cnt = {}; let sa = 0, sb = 0;
      String(ta.value).split(/[.!?\n]+/).forEach(function (s) {
        const g = grams(s), ha = g.indexOf(a) >= 0, hb = g.indexOf(b) >= 0;
        if (ha) sa++; if (hb) sb++;
        if (!ha && !hb) return;
        g.forEach(function (w) { if (w === a || w === b || !isDesc(w)) return; const c = cnt[w] || (cnt[w] = [0, 0]); if (ha) c[0]++; if (hb) c[1]++; });
      });
      const ws = Object.keys(cnt).sort(function (x, y) { return Math.abs(cnt[y][0] - cnt[y][1]) - Math.abs(cnt[x][0] - cnt[x][1]) || (x < y ? -1 : 1); });
      if (!ws.length) { note.textContent = 'Sentences with “' + a + '”: ' + sa + '. Sentences with “' + b + '”: ' + sb + '. No describing word was found next to either. The rule knows a short list of adjectives and the endings -ful, -ous, -ive, -able, -less, -ish, -ly.'; return; }
      U.table(tab, ['describing word', 'with ' + U.esc(a), 'with ' + U.esc(b), 'skewed towards'], ws.slice(0, 14).map(function (w) { const c = cnt[w]; return [U.esc(w), String(c[0]), String(c[1]), c[0] > c[1] ? U.esc(a) : c[1] > c[0] ? U.esc(b) : 'neither']; }));
      const qa = ws.filter(function (w) { return cnt[w][0] > 0; }), qb = ws.filter(function (w) { return cnt[w][1] > 0; });
      const ta0 = qa.reduce(function (s, w) { return s + cnt[w][0]; }, 0), tb0 = qb.reduce(function (s, w) { return s + cnt[w][1]; }, 0);
      note.textContent = 'Sentences with “' + a + '”: ' + sa + '. Sentences with “' + b + '”: ' + sb + '. Describing words found: ' + ws.length + (ws.length > 14 ? ' (14 most skewed shown)' : '') + '.\n'
        + 'Average count per describing word: ' + (qa.length ? U.f(ta0 / qa.length, 2) : '0') + ' with “' + a + '”, ' + (qb.length ? U.f(tb0 / qb.length, 2) : '0') + ' with “' + b + '”. Table 6.1 prints this kind of average next to its raw counts, so a count can be judged against it.\n'
        + 'Toy rule for “describing word”: one of ' + ADJ.length + ' listed adjectives, or a word of five or more letters ending in -ful, -ous, -ive, -able, -less, -ish or -ly. The paper used a part-of-speech tagger and 800 generated samples per prompt (§6.2.1).';
    }
    draw();
  };

  // ---------- Ch. 52: energy and compute ----------
  W.energyCalc = function (host) {
    Book.head(host, 'Generating text is cheap; training was not', 'Top: pages of generated text turned into kilowatt-hours at the paper’s rate of 0.4 kW-hr per 100 pages (§6.3). The price is your assumption, not the paper’s. Bottom: training compute of any two models of Table D.1.');
    // Table D.1: [model, total train compute in petaflop/s-days]
    const D1 = [['T5-Small', 2.08], ['T5-Base', 7.64], ['T5-Large', 26.7], ['T5-3B', 104], ['T5-11B', 382], ['BERT-Base', 1.89], ['BERT-Large', 6.16], ['RoBERTa-Base', 17.4], ['RoBERTa-Large', 49.3],
      ['GPT-3 Small', 2.60], ['GPT-3 Medium', 7.42], ['GPT-3 Large', 15.8], ['GPT-3 XL', 27.5], ['GPT-3 2.7B', 55.2], ['GPT-3 6.7B', 139], ['GPT-3 13B', 268], ['GPT-3 175B', 3640]];
    let ex = 2, price = 0.15, a = 16, b = 8;
    const pages = function (e) { return Math.round(Math.pow(10, e)); };
    const c1 = el('div', { class: 'controls' }, host);
    Book.slider(c1, 'pages', 2, 7, 0.25, ex, function (v) { ex = Book.clamp(+v || 2, 2, 7); draw(); }, function (v) { return U.int(pages(v)); });
    Book.slider(c1, 'your price per kWh', 0.02, 0.6, 0.01, price, function (v) { price = Book.clamp(+v || 0.02, 0.02, 0.6); draw(); }, function (v) { return U.f(v, 2); });
    const out1 = U.out(host), c2 = el('div', { class: 'controls' }, host);
    const opts = D1.map(function (r, i) { return { value: i, label: r[0] }; }), idx = function (v, d) { v = parseInt(v, 10); return v >= 0 && v < D1.length ? v : d; };
    Book.select(c2, 'model A:', opts, a, function (v) { a = idx(v, a); draw(); });
    Book.select(c2, 'model B:', opts, b, function (v) { b = idx(v, b); draw(); });
    const box = el('div', { class: 'scroll-x' }, host), out2 = U.out(host);
    function draw() {
      const n = pages(ex), kwh = n / 100 * 0.4;
      out1.textContent = U.int(n) + ' pages × 0.4 kW-hr ÷ 100 pages = ' + (kwh < 10 ? U.f(kwh, 1) : U.int(kwh)) + ' kWh (the rate is the paper’s, for the 175B model, §6.3).\n'
        + 'At your price of ' + U.f(price, 2) + ' per kWh: ' + U.f(kwh * price, 2) + ' in your currency. For 100 pages that is ' + U.f(0.4 * price, 2) + ': the paper says “only a few cents”.';
      box.innerHTML = '';
      const inner = el('div', { style: 'min-width:440px' }, box);
      U.hbars(inner, D1.map(function (r, i) { return { label: r[0], value: Math.log10(r[1]), color: i === a ? C.orange : i === b ? C.purple : C.blue, note: (r[1] < 100 ? String(r[1]) : U.int(r[1])) + (i === a ? '  (A)' : i === b ? '  (B)' : ''), bold: i === a || i === b }; }), { max: 4, ticks: [0, 1, 2, 3, 4], tickFmt: function (t) { return U.p10(t); }, labelW: 120, rowH: 20 });
      const ra = D1[a][1] / D1[b][1];
      out2.textContent = 'Total training compute in petaflop/s-days (Table D.1), on a log scale: each grid line is ten times the one before.\n'
        + D1[a][0] + ' ÷ ' + D1[b][0] + ' = ' + D1[a][1] + ' ÷ ' + D1[b][1] + ' = ' + (ra >= 100 ? U.int(ra) : U.f(ra, 2)) + ' (our calculation).'
        + (a === b ? ' Pick two different models.' : ra >= 1 ? ' Training A took ' + (ra >= 100 ? U.int(ra) : U.f(ra, 1)) + ' times the compute of training B.' : ' Training A took ' + U.pct(ra, ra < 0.01 ? 2 : 1) + ' of the compute of training B.');
    }
    draw();
  };

  // ---------- Ch. 53: the strands of §7 ----------
  W.lineage = function (host) {
    Book.head(host, 'Where GPT-3 sits among the work it cites', 'Pick a strand of §7. You see the works the paper cites for it (with the paper’s citation keys) and how GPT-3 relates. Where the paper gives parameter counts, they are drawn on a log scale.');
    const L = [
      { id: 'scale', label: 'Bigger Transformers', rel: 'GPT-3 belongs here: it makes the network larger, growing parameters and compute together, and goes 10 times beyond the earlier models of this strand.', works: ['original Transformer [VSP+17]', 'BERT [DCLT18]', 'GPT-2 [RWC+19]', '[SPP+19]', 'T5 [RSR+19]', 'Turing-NLG [Tur20]', 'LSTM language model over a billion parameters [JVS+16]'], sizes: [['Transformer [VSP+17]', 213e6], ['[DCLT18]', 300e6], ['[RWC+19]', 1.5e9], ['[SPP+19]', 8e9], ['[RSR+19]', 11e9], ['[Tur20]', 17e9], ['GPT-3', 175e9]] },
      { id: 'moe', label: 'More parameters, same compute', rel: 'Not GPT-3’s route. Mixture-of-experts models store more but use only a small fraction of their parameters on each forward pass. This is why the abstract says “non-sparse” when it claims 10 times the size.', works: ['conditional computation [BLC13]', 'mixture of experts [SMM+17]', 'translation models [AJF19]'], sizes: [['mixture of experts [SMM+17]', 100e9], ['translation [AJF19]', 50e9], ['GPT-3 (all used)', 175e9]] },
      { id: 'act', label: 'More compute, same parameters', rel: 'Also not GPT-3’s route: these models compute for longer without growing.', works: ['adaptive computation time [Gra16]', 'universal transformer [DGV+18]'] },
      { id: 'law', label: 'Studies of scale', rel: 'These found a smooth power law in the loss as language models grow. GPT-3 reports that the trend largely continues, with perhaps a slight bend in Fig. 3.1.', works: ['[KMH+20]', '[RRBS19]', '[LWS+20]', '[HNA+17]'] },
      { id: 'small', label: 'Small models and distillation', rel: 'The opposite direction. The paper calls it complementary: it could cut the latency and memory of giant models.', works: ['ALBERT [LCG+19]', 'distillation [HVD15]', 'task-specific distillation [SDCW19, JYS+19, KR16]'] },
      { id: 'instr', label: 'Tasks stated in natural language', rel: 'GPT-3’s prompts continue this idea, but without any weight update. In T5 the task text was used for multi-task fine-tuning.', works: ['[MKXS18] (supervised setting)', 'GPT-2 [RWC+19]', 'text-to-text transformer, T5 [RSR+19]'] },
      { id: 'meta', label: 'Metalearning', rel: 'An outer loop changes the weights, an inner loop adapts without changing them. The paper says filling the context with examples is structurally most similar to RL² and resembles [HYC01].', works: ['matching networks [VBL+16]', 'RL² [DSC+16]', 'learning to optimize [RL16, ADG+16, LM17]', 'MAML [FAL17]', '[HYC01]', 'few-shot density estimation [RCP+17]', 'low-resource translation as few-shot learning [GWC+18]'] },
      { id: 'fewgd', label: 'Few-shot with gradient descent', rel: 'Same goal, different mechanism: these methods still update weights on the few labelled examples. GPT-3 updates nothing.', works: ['PET [SS20]', 'UDA [XDH+19] (semi-supervised)'] },
      { id: 'multi', label: 'Multi-task learning', rel: 'One model for many tasks by fine-tuning on a mixture of them. It needs hand-curated collections of datasets. The paper argues that pre-training at scale offers a natural, broad mix of tasks hidden in the text itself.', works: ['[Car97]', '[LGH+15]', '[LSP+18]', 'multi-stage fine-tuning [PFB18]', '[KKS+20]'] },
      { id: 'qa', label: 'Question answering', rel: 'A large share of the paper’s tasks. Earlier work fine-tuned an 11 billion parameter model or attended over a large corpus at test time. GPT-3 uses in-context learning only, and the paper says the two could be combined.', works: ['[RSR+19]', '[RRS20]', '[GLT+20]', 'RAG [LPP+20]'] },
      { id: 'algo', label: 'Algorithmic advances', rel: 'GPT-3 uses none of these on purpose: it stays a pure autoregressive model, to study in-context learning and to keep a very large implementation manageable. The paper expects that adding them would help, most of all for fine-tuning.', works: ['denoising bidirectionality [DCLT18]', 'prefixLM [DL15]', 'encoder-decoder [LLG+19, RSR+19]', 'random permutations [YDY+19]', 'efficient sampling [DYY+19]', 'data and training procedure [LOG+19]', 'efficient embeddings [LCG+19]'] }
    ];
    let cur = 'scale';
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'strand:', L.map(function (x) { return { value: x.id, label: x.label }; }), cur, function (v) { cur = v; draw(); });
    const box = el('div', null, host), note = U.out(host);
    const big = function (v) { return v >= 1e9 ? U.f(v / 1e9, v % 1e9 ? 1 : 0) + ' billion' : U.f(v / 1e6, 0) + ' million'; };
    function draw() {
      const x = L.filter(function (y) { return y.id === cur; })[0] || L[0];
      box.innerHTML = '';
      U.words(box, x.works, 'cited');
      if (x.sizes) {
        const sc = el('div', { class: 'scroll-x' }, box), inner = el('div', { style: 'min-width:440px' }, sc);
        U.hbars(inner, x.sizes.map(function (s) { return { label: s[0], value: Math.log10(s[1]) - 8, color: s[0].indexOf('GPT-3') === 0 ? C.orange : C.blue, note: big(s[1]) }; }), { max: 4, ticks: [0, 1, 2, 3], tickFmt: function (t) { return ['100M', '1B', '10B', '100B'][t]; }, labelW: 190 });
      }
      note.textContent = x.rel + ' (§7)' + (x.sizes ? '\nParameter counts as §7 states them, on a log scale: each grid line is ten times the one before.' : '\nThe paper gives no parameter counts for this strand.');
    }
    draw();
  };

  // ---------- Ch. 54: the paper as a pipeline, and a self-test ----------
  W.recapMap = function (host) {
    Book.head(host, 'The whole paper as one pipeline', 'Click a stage to see its key facts, where the paper states them, and the chapters that explain them. Then try the six questions below.');
    const a = function (id, t) { return '<a href="#' + id + '">' + t + '</a>'; };
    const h = function (name, metric, set) { const r = H(name, metric); return U.f(r[set][7], 1); };
    const ST = [
      { id: 'data', label: 'data', facts: ['Five sources. Filtered Common Crawl: 410 billion tokens, 60% of the training mix (Table 2.2).', 'Common Crawl shrinks from 45TB to 570GB after filtering (§2.2).', 'A quality classifier filters documents and MinHash with 10 hashes removes near-duplicates (App. A).'], links: a('ch-data', 'the five sources') + ', ' + a('ch-filter', 'filtering') + ', ' + a('ch-dedup', 'de-duplication') },
      { id: 'model', label: 'model', facts: ['Eight sizes, 125 million to 175 billion parameters (Table 2.1).', 'The largest: 96 layers, d_model 12,288, 96 heads (Table 2.1).', 'Context window 2,048 tokens for every size (§2.1).', 'Same architecture as GPT-2, plus alternating dense and locally banded sparse attention (§2.1).'], links: a('ch-block', 'one block') + ', ' + a('ch-sizes', 'eight sizes') + ', ' + a('ch-context', 'the context window') + ', ' + a('ch-sparse', 'sparse attention') },
      { id: 'train', label: 'training', facts: ['One objective: predict the next token. Every model sees 300 billion tokens (Table 2.1).', 'Adam with β1 = 0.9, β2 = 0.95, weight decay 0.1, gradients clipped at 1.0 (App. B).', 'The 175B model cost 3.64E+03 petaflop/s-days (Table D.1).', 'Validation loss follows L = 2.57 · C^(−0.048) in compute C (Fig. 3.1).'], links: a('ch-objective', 'the objective') + ', ' + a('ch-optim', 'the optimiser') + ', ' + a('ch-schedule', 'the schedule') + ', ' + a('ch-compute', 'compute') + ', ' + a('ch-scaling', 'the power law') },
      { id: 'prompt', label: 'prompt', facts: ['Zero-shot: a description only. One-shot: one example. Few-shot: K examples, typically 10 to 100 (§2, Fig. 2.1).', 'No weight is updated. The task lives in the context (§2).', 'Outer loop: pre-training. Inner loop: learning inside one forward pass (Fig. 1.1).'], links: a('ch-settings', 'the settings') + ', ' + a('ch-meta', 'two loops') + ', ' + a('ch-fig12', 'bigger models use context better') },
      { id: 'eval', label: 'evaluation', facts: ['The K examples are drawn at random from the task’s training set (§2.4).', 'Multiple choice: compare the likelihood of each completion (§2.4).', 'Free-form answers: beam search, width 4, length penalty 0.6 (§2.4).'], links: a('ch-eval', 'how GPT-3 was tested') + ', ' + a('ch-metrics', 'the metrics') },
      { id: 'res', label: 'results', facts: ['LAMBADA few-shot ' + h('LAMBADA', 'acc', 'few') + ' against ' + U.f(H('LAMBADA', 'acc').sota, 1) + ' before (Table H.1).', 'TriviaQA few-shot ' + h('TriviaQA', null, 'few') + ', closed book, against ' + U.f(H('TriviaQA').sota, 1) + ' (Table H.1).', 'Two-digit addition few-shot ' + h('2D+', null, 'few') + ', five-digit ' + h('5D+', null, 'few') + ' (Table H.1).', 'People pick out its news articles 52% of the time; 50% is guessing (Table 3.11).', 'Not everywhere: WiC few-shot ' + h('WiC', null, 'few') + ' on dev, ANLI R1 ' + h('ANLI R1', null, 'few') + ' (Table H.1).'], links: a('ch-lmres', 'cloze') + ', ' + a('ch-qa', 'question answering') + ', ' + a('ch-arith', 'arithmetic') + ', ' + a('ch-news', 'news') + ', ' + a('ch-superglue', 'SuperGLUE') + ', ' + a('ch-aggregate', 'the whole picture') },
      { id: 'cav', label: 'caveats', facts: ['A bug left benchmark overlaps in the training data; 13-gram analysis afterwards; PIQA and Winograd carry an asterisk (§4).', 'Weak on comparison tasks, one direction only, costly to run (§5).', '83% of 388 occupations were more likely followed by a male word (§6.2.1).', '100 pages of generated text cost about 0.4 kW-hr (§6.3).'], links: a('ch-contam', 'contamination') + ', ' + a('ch-limits', 'limitations') + ', ' + a('ch-misuse', 'misuse') + ', ' + a('ch-bias', 'bias') + ', ' + a('ch-energy', 'energy') }
    ];
    let cur = 0;
    const box = el('div', null, host), out = el('div', { class: 'note', style: 'font-size:14px;color:var(--ink)' }, host);
    function draw() {
      box.innerHTML = '';
      const w = 644, bw = 80, gap = 12, svg = U.svg(box, w, 56, 560);
      ST.forEach(function (s, i) {
        const x = 2 + i * (bw + gap), on = i === cur;
        const r = U.box(svg, x, 10, bw, 36, { fill: on ? 'var(--accent-soft)' : 'var(--panel)', stroke: on ? 'var(--accent)' : 'var(--line)', sw: on ? 2.2 : 1.4 });
        const t = U.text(svg, x + bw / 2, 33, s.label, { s: 12.5, b: on });
        [r, t].forEach(function (n) { n.style.cursor = 'pointer'; n.addEventListener('click', function () { cur = i; draw(); }); });
        if (i < ST.length - 1) U.arrow(svg, x + bw + 1, 28, x + bw + gap - 1, 28);
      });
      const s = ST[cur];
      out.innerHTML = '<b>' + (cur + 1) + '. ' + s.label + '</b><ul style="margin:6px 0 6px 18px;padding:0">' + s.facts.map(function (f) { return '<li>' + f + '</li>'; }).join('') + '</ul>Chapters: ' + s.links + '.';
    }
    draw();
    // self-test: facts from the paper as listed in the inventory; correct option index in c
    const Q = [
      { q: 'How many tokens fit in GPT-3’s context window?', o: ['512', '2,048', '175,000'], c: 1, e: '2,048 for all eight sizes (§2.1). The K examples of a few-shot prompt must fit in it.' },
      { q: 'How many tokens was each of the eight models trained on?', o: ['300 billion', '3 billion', '410 trillion'], c: 0, e: '300 billion (Table 2.1). Filtered Common Crawl alone holds 410 billion, so it was not even read once.' },
      { q: 'In the few-shot setting, how many weights change when the model is shown K examples?', o: ['All of them', 'Only the last layer', 'None'], c: 2, e: 'None. The examples are text in the context; no gradient step is taken (§2).' },
      { q: 'What share of the training mix was filtered Common Crawl?', o: ['3%', '22%', '60%'], c: 2, e: '60% (Table 2.2). WebText2 had 22% and Wikipedia 3%.' },
      { q: 'People judged whether short news articles came from the 175B model. Their mean accuracy was…', o: ['52%', '86%', '12%'], c: 0, e: '52%, barely above the 50% of guessing; 86% was the control model (Table 3.11).' },
      { q: 'The contamination check calls a test example dirty when it shares with a training document…', o: ['one word', 'a run of N words, N at most 13', 'its topic'], c: 1, e: 'An N-gram, with N the 5th-percentile example length, at least 8 and at most 13 (App. C).' }
    ];
    el('div', { class: 'wt', text: 'Six questions', style: 'margin-top:14px' }, host);
    const score = U.out(host), done = Q.map(function () { return null; });
    const show = function () { const n = done.filter(function (d) { return d !== null; }).length, r = done.filter(function (d) { return d === true; }).length; score.textContent = n ? 'First answers right: ' + r + ' of ' + n + ' answered (' + Q.length + ' questions).' : 'Your first answer to each question counts.'; };
    Q.forEach(function (it, qi) {
      const d = el('div', { style: 'margin:10px 0' }, host);
      el('div', { text: (qi + 1) + '. ' + it.q, style: 'font:600 14px var(--font-ui);margin-bottom:4px' }, d);
      const row = el('div', { class: 'controls', style: 'margin:4px 0' }, d), fb = el('div', { class: 'note' }, d);
      it.o.forEach(function (o, i) {
        Book.button(row, o, function () {
          const ok = i === it.c; if (done[qi] === null) done[qi] = ok;
          fb.textContent = (ok ? 'Right. ' : 'Not this one. ') + (ok ? it.e : 'Try another option.'); fb.style.color = ok ? C.green : C.red; show();
        });
      });
    });
    host.appendChild(score); show();
  };
})();
