/* Part IV and V widgets: the paper's tables and figures, redrawn from their printed numbers (PD), with what can be
   computed from them. Nothing here is toy. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, SS = window.SS;

  W.t3Table = function (host) {
    Book.head(host, 'Binary detection (Table 3 and Table F1)', 'Macro-F1 and AUPRC on the 1,740 test posts, ours and the original’s. Pick what the bars show.');
    const ctr = el('div', { class: 'controls' }, host), bars = el('div', null, host), out = el('div', null, host), note = U.note(host, '');
    let k = 0; Book.select(ctr, 'bars', [{ value: 0, label: 'SlopShape macro-F1' }, { value: 1, label: 'gain over StoryScope' }, { value: 2, label: 'errors implied by F1 (approximate)' }], k, function (v) { k = +v; draw(); });
    U.table(out, ['variant', 'features', 'macro-F1', 'AUPRC', 'StoryScope F1 / AUPRC'], PD.t3.map(function (r, i) { return { cls: i === 0 ? 'hi' : '', cells: [r[0], r[1], U.f(r[2], 1), r[3].toFixed(3), r[4] == null ? '–' : U.f(r[4], 1) + ' / ' + (r[5] == null ? '–' : r[5].toFixed(3))] }; }));
    function draw() {
      const rows = PD.t3.filter(function (r) { return k !== 1 || r[4] != null; });
      U.hbars(bars, rows.map(function (r) { const v = k === 0 ? r[2] : k === 1 ? r[2] - r[4] : (100 - r[2]) / 100 * PD.corpus.testPosts; return { label: r[0], value: Math.abs(v), text: k === 1 ? (v >= 0 ? '+' : '−') + U.f(Math.abs(v), 1) : k === 2 ? '≈ ' + Math.round(v) : U.f(v, 1), color: r[0].indexOf('Structural') === 0 ? 'var(--accent)' : '#a0aec0' }; }), { lw: 230, max: k === 0 ? 100 : undefined });
      note.innerHTML = k === 2 ? '“Errors implied” is (100 − F1)% of 1,740: a rough count for intuition, not the paper’s number. The paper reports the structural model’s actual errors: 29.' : k === 1 ? 'SlopShape minus StoryScope, rows the original reports. Every variant is higher on business posts; the zero-shot detector gains most (a different, smaller substitute, App F).' : 'The structural model (highlighted) sees no wording; ModernBERT and the stylometric baseline see nothing else. A length-only model scores 45.5, the same macro-F1 as calling every post AI.';
    }
    draw();
  };

  W.overlapVenn = function (host) {
    Book.head(host, 'Whose mistakes? (§5.3)', 'Errors of the structural and the style model on the 1,740 test posts. The overlap expected if the two erred independently is computed for comparison.');
    const out = el('div', null, host), note = U.note(host, ''), O = PD.styleVsStruct;
    const s = U.svg(out, 640, 262), cx1 = 250, cx2 = 390, r1 = 22 * Math.sqrt(O.errStruct), r2 = 22 * Math.sqrt(O.errStyle) * .6;
    const c = function (x, r, col) { const e = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); e.setAttribute('cx', x); e.setAttribute('cy', 140); e.setAttribute('r', r); e.setAttribute('fill', U.rgba(col, .25)); e.setAttribute('stroke', col); s.appendChild(e); };
    c(cx1, Math.min(r1, 100), '#2c7a6b'); c(cx2, Math.min(r2, 110), '#dd7a1f');
    U.text(s, cx1 - 50, 145, String(O.errStruct - O.both), { s: 16, b: true }); U.text(s, 320, 145, String(O.both), { s: 16, b: true }); U.text(s, cx2 + 60, 145, String(O.errStyle - O.both), { s: 16, b: true });
    U.text(s, cx1 - 70, 14, 'structural: ' + O.errStruct + ' errors', { s: 12 }); U.text(s, cx2 + 80, 14, 'style: ' + O.errStyle + ' errors', { s: 12 });
    const exp = O.errStruct * O.errStyle / O.test;
    note.innerHTML = 'Shared errors: <b>' + O.both + '</b>. If the two models erred independently, about ' + U.f(exp, 1) + ' shared errors would be expected (book’s calculation: 29 × 101 / 1,740). Structural minus style: +' + O.gap + ' macro-F1, CI [' + O.ciCluster.join(', ') + '] by company and [' + O.ciPrompt.join(', ') + '] by prompt. The circles are not to scale.';
  };

  W.t4Table = function (host) {
    Book.head(host, 'Before and after rewording (Table 4)', 'Macro-F1 of the frozen classifiers on the original test split and on the split with every AI post reworded by its own model. The drop is computed.');
    const out = el('div', null, host), bars = el('div', null, host), note = U.note(host, ''), R = PD.reword;
    U.table(out, ['variant', 'original', 'reworded', 'drop'], PD.t4.map(function (r, i) { return { cls: i === 0 ? 'hi' : '', cells: [r[0], U.f(r[1], 1), U.f(r[2], 1), '−' + U.f(r[1] - r[2], 1)] }; }));
    U.hbars(bars, [{ label: 'AI posts called human, before', value: R.mis[0], text: R.mis[0] + ' of 1,450' }, { label: 'after rewording', value: R.mis[1], text: R.mis[1] + ' of 1,450 (' + U.pct(R.mis[1] / 1450, 1) + ')' }], { lw: 230, max: 25 });
    note.innerHTML = 'Structural, reworded: CI ' + R.ci.join('–') + '; per model ' + R.perModel.join('–') + '. Answers changed by rewording: ' + R.featChange + '% against ' + R.featNoise + '% between two scorings of the same text, so the attack adds about ' + U.f(R.featChange - R.featNoise, 1) + ' points of change beyond the scorer’s own noise.';
  };

  W.j1Scatter = function (host) {
    Book.head(host, 'Did a lighter rewording help? (Table J1)', 'For each model: the share of its 13-word sequences that survived its own rewording, and the structural F1 on its reworded posts. The correlation is computed from the five points.');
    const chart = el('div', null, host), note = U.note(host, '');
    U.lines(chart, PD.j1.map(function (r, i) { return { name: r[0], color: SS.COL[i + 1], points: [[r[1], r[2]]] }; }), { xmin: 0, xmax: .6, ymin: 94, ymax: 98, xlabel: 'surviving 13-gram share', ylabel: 'structural F1 after rewording' });
    const x = PD.j1.map(function (r) { return r[1]; }), y = PD.j1.map(function (r) { return r[2]; }), mx = ML.mean(x), my = ML.mean(y);
    const cor = x.reduce(function (s, v, i) { return s + (v - mx) * (y[i] - my); }, 0) / Math.sqrt(x.reduce(function (s, v) { return s + (v - mx) * (v - mx); }, 0) * y.reduce(function (s, v) { return s + (v - my) * (v - my); }, 0));
    note.innerHTML = 'Mean surviving share ' + U.f(mx, 3) + ' (73% of 13-grams changed). Correlation over the five models: r = ' + U.f(cor, 2) + ', with five points far too few to mean much; the F1 range is only ' + U.f(Math.max.apply(null, y) - Math.min.apply(null, y), 1) + ' points.';
  };

  W.fig2Confusion = function (host) {
    Book.head(host, 'Six-way confusion (Figure 2, redrawn)', 'Row-normalised confusion of the six-source model on the test split: each row is a true source, each column a prediction, in % of that row. Click a row to read it.');
    const out = el('div', null, host), note = U.note(host, ''), F = PD.fig2, n = F.labels.length;
    const s = U.svg(out, 640, 300, 520), cw = 70, x0 = 170, y0 = 40;
    F.labels.forEach(function (l, j) { U.text(s, x0 + j * cw + cw / 2, 30, l.split(' ')[0], { s: 11 }); });
    F.rows.forEach(function (r, i) {
      U.text(s, x0 - 8, y0 + i * 40 + 25, F.labels[i], { s: 11, a: 'end' });
      r.forEach(function (v, j) { const g = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); g.setAttribute('x', x0 + j * cw); g.setAttribute('y', y0 + i * 40); g.setAttribute('width', cw - 2); g.setAttribute('height', 38); g.setAttribute('fill', U.rgba('#2c7a6b', .06 + .9 * v / 100)); g.style.cursor = 'pointer'; g.addEventListener('click', function () { show(i); }); s.appendChild(g);
        U.text(s, x0 + j * cw + cw / 2, y0 + i * 40 + 24, String(v), { s: 12, b: i === j, c: v > 55 ? '#fff' : null }); });
    });
    function show(i) { const r = F.rows[i], sum = r.reduce(function (a, b) { return a + b; }, 0), off = r.map(function (v, j) { return [v, j]; }).filter(function (z) { return z[1] !== i; }).sort(function (a, b) { return b[0] - a[0]; })[0];
      note.innerHTML = '<b>' + F.labels[i] + '</b>: ' + r[i] + '% correct; most often mistaken for ' + F.labels[off[1]] + ' (' + off[0] + '%). The row sums to ' + sum + '% (rounding). Diagonal mean: ' + U.f(ML.mean(F.rows.map(function (q, k) { return q[k]; })), 1) + '%: every source has the same number of test posts (one per prompt), so this equals the accuracy up to rounding (the paper: 68.6%).'; }
    show(2);
  };
  W.t5Bars = function (host) {
    Book.head(host, 'Per-source F1 (Table 5)', 'F1 per source in the six-source model: SlopShape and StoryScope (without style). The change is computed.');
    const out = el('div', null, host), note = U.note(host, '');
    U.table(out, ['source', 'SlopShape', 'StoryScope', 'change'], PD.t5.map(function (r) { const d = r[1] - r[2]; return { cls: r[0] === 'claude' ? 'hi' : '', cells: [r[0], r[1].toFixed(3), r[2].toFixed(2), (d >= 0 ? '+' : '−') + U.f(Math.abs(d), 3)] }; }));
    note.innerHTML = 'Macro-F1 = mean of the six = ' + U.f(100 * ML.mean(PD.t5.map(function (r) { return r[1]; })), 1) + ' (the paper: 68.2). Every source is easier to attribute here except Claude (highlighted), which drops from the easiest AI source in fiction to the hardest.';
  };

  W.t6Table = function (host) {
    Book.head(host, 'The ten core values (Table 6)', 'Each core value, the class it points to, and the gap between the share of human and AI posts that have it. Filter by direction.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let d = 'all'; Book.select(ctr, 'leans', [{ value: 'all', label: 'both' }, { value: 'AI', label: 'AI' }, { value: 'human', label: 'human' }], d, function (v) { d = v; draw(); });
    function draw() { const rows = PD.t6.filter(function (r) { return d === 'all' || r[3] === d; });
      U.hbars(out, rows.map(function (r) { return { label: r[0] + ': ' + r[2], value: r[4], text: U.f(r[4], 3) + ' → ' + r[3], color: r[3] === 'AI' ? '#dd7a1f' : SS.COL[0] }; }), { lw: 360, max: .8, width: 720 });
      note.innerHTML = rows.length + ' values on ' + new Set(rows.map(function (r) { return r[1]; })).size + ' features. Functional Stage Inventory contributes two values (summary or synthesis; mechanism explanation), so 10 values sit on 9 features.'; }
    draw();
  };
  W.fig3List = function (host) {
    Book.head(host, 'The top 20 features (Figure 3)', 'Figure 3’s ranking by mean |SHAP|, with each feature’s dimension (from its ID prefix) and whether it holds a core value. The bar lengths are not printed in the paper, so only ranks are shown; the dimension counts are computed.');
    const out = el('div', null, host), note = U.note(host, ''), P = { STR: 'structure and flow', VOC: 'voices', PAG: 'page format', AUD: 'audience', TIM: 'timeliness', ACT: 'actionability', EXP: 'explanation', PUR: 'purpose' };
    const core = PD.t6.map(function (r) { return r[1]; });
    U.table(out, ['rank', 'feature', 'ID', 'dimension', 'core'], PD.fig3.map(function (r, i) { return { cls: core.indexOf(r[1]) >= 0 ? 'hi' : '', cells: [i + 1, r[0], '<code>' + r[1] + '</code>', P[r[1].slice(0, 3)], core.indexOf(r[1]) >= 0 ? '✓' : ''] }; }));
    const cnt = {}; PD.fig3.forEach(function (r) { const k = P[r[1].slice(0, 3)]; cnt[k] = (cnt[k] || 0) + 1; });
    note.innerHTML = 'By dimension: ' + Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).map(function (k) { return k + ' ' + cnt[k]; }).join(', ') + '. ' + PD.fig3.filter(function (r) { return core.indexOf(r[1]) >= 0; }).length + ' of the 20 hold a core value; the ninth core feature is not in the top 20. “Reader Role Framing” appears twice with different IDs (EXP_KNW_004, AUD_RDR_009).';
  };

  W.t7Table = function (host) {
    Book.head(host, 'Rarity statistics (Table 7)', 'Ours against the original’s, on all 12,900 posts with train + val as the reference.');
    const out = el('div', null, host);
    U.table(out, ['statistic', 'SlopShape', 'StoryScope'], PD.t7.map(function (r) { return r; }));
    U.note(host, 'The gap between human and AI mean percentile: ' + U.f(.835 - .436, 3) + ' here, ' + U.f(.71 - .49, 2) + ' in fiction. The human post is the rarest of its prompt ' + U.f(85.6 / 16.7, 1) + '× as often as chance.');
  };
  W.fig1bBars = function (host) {
    Book.head(host, 'Rarity by source (Figure 1b, redrawn)', 'Mean structural rarity percentile per source. The dashed line is 0.5, the reference median.');
    const out = el('div', null, host);
    U.hbars(out, PD.fig1b.map(function (r, i) { return { label: r[0], value: r[1], text: r[1].toFixed(2), color: SS.COL[i] }; }), { lw: 130, max: 1, ref: .5 });
    const ai = PD.fig1b.slice(1).map(function (r) { return r[1]; });
    U.note(host, 'The unweighted mean of the five models is ' + U.f(ML.mean(ai), 3) + ' (the paper’s pooled AI mean: 0.436). All five lie below the median: AI posts sit where many posts already are.');
  };
  W.f2Tails = function (host) {
    Book.head(host, 'Who is in the rarest tail? (Table F2)', 'Posts above the reference 99th, 95th and 90th percentile of rarity, by class. Pick a tail; the human share and its ratio to the human share of the corpus (1 in 6) are computed.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let k = 0; Book.select(ctr, 'tail', PD.f2.map(function (r, i) { return { value: i, label: r[0] }; }), k, function (v) { k = +v; draw(); });
    function draw() { const r = PD.f2[k], sh = r[1] / (r[1] + r[2]);
      U.hbars(out, [{ label: 'human posts', value: r[1], text: U.int(r[1]), color: SS.COL[0] }, { label: 'AI posts', value: r[2], text: U.int(r[2]), color: '#dd7a1f' }], { lw: 130 });
      note.innerHTML = 'Human share ' + U.pct(sh, 1) + ' (the paper: ' + r[3] + '%), ' + U.f(sh / (1 / 6), 1) + '× the 16.7% human share of the corpus. Original: ' + r[4] + '. On the test split alone, the rarest 1% holds ' + PD.rarityTest1[0] + ' human and ' + PD.rarityTest1[1] + ' AI posts.'; }
    draw();
  };

  W.g1List = function (host) {
    Book.head(host, 'Nine robustness checks (Table 8, Table G1)', 'Each check and its result. Pick one to read it.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host);
    let k = 0; Book.select(ctr, 'check', PD.g1.map(function (r, i) { return { value: i, label: (i + 1) + '. ' + r[0] }; }), k, function (v) { k = +v; draw(); });
    function draw() { out.innerHTML = ''; el('div', { class: 'callout paper', html: '<div class="ct">📄 ' + U.esc(PD.g1[k][0]) + '</div><p>' + U.esc(PD.g1[k][1]) + '</p>' }, out); }
    draw();
  };
  W.learnCurve = function (host) {
    Book.head(host, 'Learning curve and dedup sweep (App G)', 'Left: structural macro-F1 with 25–100% of the training data. Right: number of features at each deduplication cutoff.');
    const g = el('div', { class: 'cols2' }, host), a = el('div', null, g), b = el('div', null, g);
    U.lines(a, [{ name: 'structural macro-F1', color: 'var(--accent)', points: PD.learning }], { xmin: 0, xmax: 100, ymin: 90, ymax: 100, xlabel: '% of training data', ylabel: 'macro-F1' });
    U.lines(b, [{ name: 'features after dedup', color: '#dd7a1f', points: PD.dedupSweep }], { xmin: .7, xmax: .95, ymin: 180, ymax: 300, xlabel: 'cosine cutoff', ylabel: 'features' });
    U.note(host, 'From 25% to 100% of the data the score rises ' + U.f(PD.learning[3][1] - PD.learning[0][1], 1) + ' points. Raising the cutoff from 0.70 to 0.95 keeps ' + (PD.dedupSweep[5][1] - PD.dedupSweep[0][1]) + ' more features; the paper reports unchanged conclusions across the sweep.');
  };

  W.t9Table = function (host) {
    Book.head(host, 'Human gold validation (Table 9)', 'Agreement and Cohen’s κ, ours and the original’s, with the 0.60 bar fixed in advance.');
    const out = el('div', null, host), bars = el('div', null, host);
    U.table(out, ['comparison', 'agreement', 'κ', 'original (agreement / κ)'], PD.t9.map(function (r) { return [r[0], r[1] == null ? '–' : U.f(r[1], 2) + '%', r[2].toFixed(r[2] === .939 || r[2] === .951 ? 3 : 4), r[3]]; }));
    U.hbars(bars, PD.t9.map(function (r) { return { label: r[0], value: r[2], text: String(r[2]) }; }), { lw: 190, max: 1, ref: .6 });
    U.note(host, '12 posts × 19 features = 228 items per annotator; both annotators are company-affiliated. All κ clear the dashed 0.60 bar by far.');
  };
  W.kappaBack = function (host) {
    Book.head(host, 'What chance agreement do the numbers imply?', 'κ = (p_o − p_e)/(1 − p_e) can be solved for p_e: p_e = (p_o − κ)/(1 − κ). Computed for each row of Table 9 with both numbers printed.');
    const out = el('div', null, host);
    U.table(out, ['comparison', 'p_o', 'κ', 'implied p_e'], PD.t9.filter(function (r) { return r[1] != null; }).map(function (r) { const po = r[1] / 100; return [r[0], U.f(po, 4), String(r[2]), U.f((po - r[2]) / (1 - r[2]), 3)]; }));
    U.note(host, 'Chance agreement is only about 5%: the gold items are one-hot encoded answers pooled across many options (“encoded basis”), where random answers rarely match. That is why κ is nearly as high as raw agreement. Book’s calculation from Table 9’s rounded numbers.');
  };

  W.e1Table = function (host) {
    Book.head(host, 'The deviation register (Table E1)', 'All 16 deviations from the original method and the paper’s defence of each. Filter by a word.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    const inp = el('input', { type: 'text', placeholder: 'filter, e.g. split' }, ctr); inp.addEventListener('input', draw);
    function draw() { const q = inp.value.toLowerCase(), rows = PD.e1.filter(function (r) { return !q || (r[1] + ' ' + r[2]).toLowerCase().indexOf(q) >= 0; }); out.innerHTML = '';
      U.table(out, ['#', 'deviation', 'defence'], rows.map(function (r) { return [r[0], U.esc(r[1]), U.esc(r[2])]; })); note.textContent = rows.length + ' of 16 shown.'; }
    draw();
  };
  W.i1Table = function (host) {
    Book.head(host, 'Defects in the original code (Table I1)', 'Five defects found in StoryScope’s released pipeline (commit 642e746) and fixed by the replication’s patch.');
    const out = el('div', null, host);
    U.table(out, ['#', 'defect', 'effect'], PD.i1.map(function (r) { return r; }));
    U.note(host, 'Fork patch: 391 lines over 7 files (App I). B3 alone made each scoring call about 83× slower.');
  };

  W.limitsCheck = function (host) {
    Book.head(host, 'Which claim does the evidence support?', 'Pick a claim someone might make about SlopShape; the widget says whether the paper supports it and which limit applies.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host);
    const C = [['Structure detects single-pass AI business posts on unseen companies.', 'Supported: 97.0 on company-disjoint test data (§5.1).'], ['Structure detects posts that a person edited after AI wrote them.', 'Not tested: the study covers single-pass generation only (§9, scope).'], ['Rewording cannot defeat structural detection.', 'Too strong: only self-rewording by the generating model was tested (§9, attack coverage).'], ['Business posts are more separable than fiction.', 'Not claimed: features were discovered on this corpus, which probably inflates effects (§9, magnitude).'], ['AI posts are structurally more alike than human posts.', 'Supported within scope: rarity d = 1.80, rarest 1% is 146 human vs 2 AI (§6); the year confound remains (§9).'], ['The differences come from how models write, not from the brief.', 'Open: the brief is lossy, so some differences may reflect what it leaves out (§9, brief lossiness).']];
    let k = 0; Book.select(ctr, 'claim', C.map(function (c, i) { return { value: i, label: c[0] }; }), k, function (v) { k = +v; draw(); });
    function draw() { out.innerHTML = ''; el('div', { class: 'callout ' + (C[k][1].indexOf('Supported') === 0 ? 'intuition' : 'warn'), html: '<p>' + U.esc(C[k][1]) + '</p>' }, out); }
    draw();
  };
  W.lineage = function (host) {
    Book.head(host, 'From StoryScope to SlopShape', 'What changed between the original and the replication, side by side, with the change computed where both give a number.');
    const out = el('div', null, host);
    const R = [['Domain', 'fiction', 'B2B blog posts', ''], ['Prompts', '10,272', '2,250', '÷ ' + U.f(10272 / 2250, 1)], ['Discovered candidates', '408', '457', '+49'], ['Merged by dedup', '25.5%', '5.7%', ''], ['Final features', '304', '203', '−101'], ['Structural F1', '93.2', '97.0', '+3.8'], ['Rewording drop', '1.6', '0.9', ''], ['Six-way accuracy', '68.4%', '68.6%', '+0.2'], ['Core values / features', '33 / 30', '10 / 9', ''], ['Rarity Cohen’s d', '0.83', '1.80', '× ' + U.f(1.8 / .83, 2)], ['Human–human κ', '0.739', '0.939', '+0.200'], ['Split', 'random prompts', 'company-disjoint', '']];
    U.table(out, ['', 'StoryScope', 'SlopShape', 'change'], R);
  };
  W.summaryCard = function (host) {
    Book.head(host, 'The paper in five numbers', 'The headline numbers, each with the chapter that explains it.');
    const out = el('div', null, host);
    U.hbars(out, [{ label: 'structural macro-F1', value: 97, text: '97.0' }, { label: 'after rewording', value: 96.1, text: '96.1' }, { label: 'style-only macro-F1', value: 88.1, text: '88.1', color: '#a0aec0' }, { label: 'six-way accuracy', value: 68.6, text: '68.6% (chance 16.7%)' }, { label: 'human rarity percentile', value: 83.5, text: '0.835 (AI 0.436)', color: SS.COL[0] }], { lw: 190, max: 100 });
  };
})();
