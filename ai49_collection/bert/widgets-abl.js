/* Part VII widgets (what matters): abl5, abl6, abl7, fig5, abl8, gptDiff, bertRecap.
   Paper numbers are typed from Tables 5–8; the approximate Figure 5 points are read off the figure. Toy rows come from toy-results.js
   (window.BR), written by _work/gen.js from the offline toy experiments. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;
  const R = function () { return window.BR || {}; };
  function view(ctr, on) { return Book.select(ctr, 'show:', [{ value: 'paper', label: 'the paper’s table' }, { value: 'toy', label: 'the toy version' }], 'paper', on); }
  function cellBest(rows, j, hiBetter) { const v = rows.map(function (r) { return r[1][j]; }).filter(function (x) { return x != null; }); return hiBetter === false ? Math.min.apply(null, v) : Math.max.apply(null, v); }
  function numTable(parent, head, rows, o) {
    o = o || {};
    return U.table(parent, head, rows.map(function (r) {
      return { cls: r[2] || '', cells: ['<b>' + r[0] + '</b>'].concat(r[1].map(function (v, j) { if (v == null) return '–'; const b = v === cellBest(rows, j, o.low && o.low.indexOf(j) >= 0 ? false : true); const d = o.digits ? o.digits[j] : 1; return (b ? '<b>' : '') + (o.fmt ? o.fmt(v, j) : v.toFixed(d == null ? 1 : d)) + (b ? '</b>' : ''); })) };
    }));
  }

  // Ch. 46: Table 5
  W.abl5 = function (host) {
    Book.head(host, 'Table 5: remove one ingredient at a time', 'Dev results of BERT-Base variants (accuracy; F1 for MRPC and SQuAD). Pick a task to see the drop of each variant from BERT-Base, or switch to the toy version.');
    const ctr = el('div', { class: 'controls' }, host), tb = el('div', null, host), ch = el('div', null, host), note = U.out(host);
    const T = ['MNLI-m', 'QNLI', 'MRPC', 'SST-2', 'SQuAD'], rows = [['BERT-Base', [84.4, 88.4, 86.7, 92.7, 88.5], 'hi'], ['No NSP', [83.9, 84.9, 86.5, 92.6, 87.9]], ['LTR & No NSP', [82.1, 84.3, 77.5, 92.1, 77.8]], ['+ BiLSTM', [82.1, 84.1, 75.7, 91.6, 84.9]]];
    let v = 'paper', t = 4;
    view(ctr, function (x) { v = x; draw(); });
    const ts = Book.select(ctr, 'task:', T.map(function (x, i) { return { value: i, label: x }; }), t, function (x) { t = +x; draw(); });
    function draw() {
      tb.innerHTML = ''; ch.innerHTML = ''; ts.parentNode.style.display = v === 'paper' ? '' : 'none';
      if (v === 'paper') {
        numTable(tb, ['Task'].concat(T), rows);
        U.hbars(el('div', null, ch), rows.slice(1).map(function (r) { const d = r[1][t] - rows[0][1][t]; return { label: r[0], value: -d, note: d.toFixed(1), color: d < -3 ? C.red : C.orange }; }), { width: 560, lw: 150, min: 0, max: 12, rowH: 24 });
        note.innerHTML = 'Bars: points lost on ' + T[t] + ' against BERT-Base (paper’s numbers [Table 5]). The biggest drops come from the left-to-right objective, on MRPC and SQuAD.';
      } else {
        const d = R().t5; if (!d) { note.innerHTML = 'Toy results not loaded.'; return; }
        U.table(tb, ['toy variant', 'MLM acc. (held out)', 'toy sentiment, unseen adj.', 'toy QA EM', 'toy QA F1'], d.map(function (r) { return { cls: r.name === 'toy BERT' ? 'hi' : '', cells: ['<b>' + r.name + '</b>', r.mlmAcc == null ? '–' : U.pct(r.mlmAcc, 1), U.pct(r.sent, 1) + ' <small>±' + U.pct(r.sentSD, 1) + '</small>', U.f(r.em, 1), U.f(r.f1, 1)] }; }));
        U.hbars(el('div', null, ch), d.map(function (r) { return { label: r.name, value: r.f1, note: U.f(r.f1, 1), color: r.name === 'toy BERT' ? 'var(--accent)' : C.grey }; }), { width: 560, lw: 150, min: 0, max: 100, rowH: 24 });
        const b = d[0], l = d[d.length - 1];
        note.innerHTML = 'Toy numbers: each toy pre-trained once on Tiny World, fine-tuned with 3 seeds (± = spread across seeds); toy QA trains on 150 labelled questions. Bars: toy QA F1. ' + (l.f1 > b.f1 ? '<b>Unlike the paper</b>, the left-to-right toy does better on toy QA (' + U.f(l.f1, 1) + ' against ' + U.f(b.f1, 1) + ' F1). In Tiny World the question always comes first and the answer is a single word right after a fixed cue, so reading left to right loses nothing there; the paper’s SQuAD passages are long and real, and the cue can come after the answer. On sentiment both reach 100%.' : 'Like the paper, the left-to-right toy loses on span QA (' + U.f(l.f1, 1) + ' against ' + U.f(b.f1, 1) + ' F1).');
      }
    }
    draw();
  };

  // Ch. 47: Table 6
  W.abl6 = function (host) {
    Book.head(host, 'Table 6: size against accuracy', 'Six BERT sizes, each pre-trained the same way. Perplexity of the masked LM on held-out data (lower is better) and Dev accuracy after fine-tuning (average of 5 restarts). Pick what to plot against the number of parameters.');
    const ctr = el('div', { class: 'controls' }, host), tb = el('div', null, host), ch = el('div', null, host), note = U.out(host);
    const rows = [[3, 768, 12, 5.84, 77.9, 79.8, 88.4], [6, 768, 3, 5.24, 80.6, 82.2, 90.7], [6, 768, 12, 4.68, 81.9, 84.8, 91.3], [12, 768, 12, 3.99, 84.4, 86.7, 92.9], [12, 1024, 16, 3.54, 85.7, 86.9, 93.3], [24, 1024, 16, 3.23, 86.6, 87.8, 93.7]];
    const params = function (L, H) { return (30522 + 512 + 2) * H + 2 * H + L * (12 * H * H + 13 * H) + H * H + H; };
    let v = 'paper', y = 4;
    view(ctr, function (x) { v = x; draw(); });
    const ys = Book.select(ctr, 'plot:', [{ value: 3, label: 'LM perplexity' }, { value: 4, label: 'MNLI-m' }, { value: 5, label: 'MRPC' }, { value: 6, label: 'SST-2' }], y, function (x) { y = +x; draw(); });
    function draw() {
      tb.innerHTML = ''; ch.innerHTML = ''; ys.parentNode.style.display = v === 'paper' ? '' : 'none';
      if (v === 'paper') {
        U.table(tb, ['#L', '#H', '#A', 'params (our count)', 'LM ppl', 'MNLI-m', 'MRPC', 'SST-2'], rows.map(function (r) { return { cls: r[0] === 12 && r[1] === 768 ? 'hi' : r[0] === 24 ? 'hi' : '', cells: [r[0], r[1], r[2], (params(r[0], r[1]) / 1e6).toFixed(0) + 'M', r[3].toFixed(2), r[4].toFixed(1), r[5].toFixed(1), r[6].toFixed(1)] }; }));
        U.lines(el('div', null, ch), [{ points: rows.map(function (r) { return [params(r[0], r[1]) / 1e6, r[y]]; }), color: 'var(--accent)', name: ['', '', '', 'perplexity', 'MNLI-m', 'MRPC', 'SST-2'][y] }], { xlabel: 'parameters (millions)', ylabel: y === 3 ? 'perplexity' : 'Dev accuracy', height: 220 });
        note.innerHTML = 'Paper’s numbers [Table 6]; the parameter column is this book’s count with V = 30,522 (the paper prints none). Every step up in size lowers perplexity and raises all three accuracies, even MRPC’s with 3,600 training examples. Row 4 is BERT-Base, row 6 BERT-Large.';
      } else {
        const d = R().t6; if (!d) { note.innerHTML = 'Toy results not loaded.'; return; }
        U.table(tb, ['#L', '#H', '#A', 'params', 'toy MLM ppl', 'toy QA F1', 'toy sentiment (unseen)'], d.map(function (r) { return { cls: r.base ? 'hi' : '', cells: [r.L, r.H, r.A, U.int(r.params), U.f(r.ppl, 2), U.f(r.f1, 1), U.pct(r.sent, 1)] }; }));
        U.lines(el('div', null, ch), [{ points: d.map(function (r) { return [r.params / 1000, r.ppl]; }), color: 'var(--accent)', name: 'toy perplexity' }], { xlabel: 'parameters (thousands)', ylabel: 'toy MLM perplexity', height: 200 });
        note.innerHTML = 'Toy numbers: four toy sizes pre-trained once each for the same number of steps, then fine-tuned with 3 seeds (QA: 150 labelled questions). The 16-wide toys never learn which adjectives are happy ones (sentiment at chance, 50%); the 32-wide ones do. Unlike the paper, the biggest toy is not the best: in so small a world, with the same number of steps, extra size stops paying off.';
      }
    }
    draw();
  };

  // Ch. 48: Table 7
  W.abl7 = function (host) {
    Book.head(host, 'Table 7: fine-tuning vs frozen features', 'CoNLL-2003 named-entity recognition, F1. Fine-tuning trains all of BERT; the feature-based rows freeze BERT-Base and feed layer activations to a fresh two-layer BiLSTM. Pick a recipe to see which of the 13 vectors it uses.');
    const ctr = el('div', { class: 'controls' }, host), viz = el('div', null, host), tb = el('div', null, host), note = U.out(host);
    const F = [['Embeddings', 91.0, [0]], ['Second-to-last hidden', 95.6, [11]], ['Last hidden', 94.9, [12]], ['Weighted sum last four hidden', 95.9, [9, 10, 11, 12]], ['Concat last four hidden', 96.1, [9, 10, 11, 12]], ['Weighted sum all 12 layers', 95.5, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]]];
    let v = 'paper', k = 4;
    view(ctr, function (x) { v = x; draw(); });
    const fs = Book.select(ctr, 'recipe:', F.map(function (f, i) { return { value: i, label: f[0] }; }), k, function (x) { k = +x; draw(); });
    function draw() {
      viz.innerHTML = ''; tb.innerHTML = ''; fs.parentNode.style.display = v === 'paper' ? '' : 'none';
      if (v === 'paper') {
        const svg = U.svg(viz, 640, 70, 360), use = F[k][2];
        for (let l = 0; l <= 12; l++) { const on = use.indexOf(l) >= 0; U.box(svg, 8 + l * 48, 14, 42, 30, { fill: on ? 'var(--accent)' : 'var(--panel)', t: l === 0 ? 'emb' : String(l), s: 11, c: on ? '#fff' : undefined, b: on }); }
        U.text(svg, 320, 62, k === 4 ? 'four 768-vectors concatenated → 3,072 numbers per token' : k === 3 || k === 5 ? 'learned weighted average of the chosen layers' : 'one layer’s 768-vector per token', { s: 11 });
        U.table(tb, ['System', 'Dev F1', 'Test F1'], [['ELMo (Peters et al., 2018a)', '95.7', '92.2'], ['CVT (Clark et al., 2018)', '–', '92.6'], ['CSE (Akbik et al., 2018)', '–', '93.1'], { cls: 'hi', cells: ['<b>Fine-tuning: BERT-Large</b>', '<b>96.6</b>', '92.8'] }, { cls: 'hi', cells: ['<b>Fine-tuning: BERT-Base</b>', '96.4', '92.4'] }].concat(F.map(function (f, i) { return { cls: i === k ? 'hi' : '', cells: ['Feature-based: ' + f[0], f[1].toFixed(1), '–'] }; })));
        note.innerHTML = 'Paper’s numbers [Table 7]. ' + F[k][0] + ': ' + F[k][1].toFixed(1) + ' Dev F1, ' + (96.4 - F[k][1]).toFixed(1) + ' behind fine-tuned BERT-Base (96.4). Feature-based results are Dev only; the paper reports the Test F1 of the fine-tuned models.';
      } else {
        const d = R().t7; if (!d) { note.innerHTML = 'Toy results not loaded.'; return; }
        U.hbars(el('div', null, tb), d.map(function (r) { return { label: r.name, value: r.f1, note: U.f(r.f1, 1), color: r.ft ? 'var(--accent)' : C.teal }; }), { width: 600, lw: 220, min: 0, max: 100, rowH: 24 });
        note.innerHTML = 'Toy numbers: toy QA F1 (150 labelled questions, 3 seeds). Feature-based rows freeze the stored toy BERT and train only the start and end vectors on the chosen layers’ token vectors (summed for “sum of all”); the top row fine-tunes everything. <b>The toy does not reproduce the paper here</b>: every frozen choice lands near what a model trained from scratch gets (about 35 F1), so no layer stands out. One linear layer on frozen vectors cannot learn to match the question to the passage; the paper puts a two-layer BiLSTM on top of its frozen features, and NER needs much less matching than QA.';
      }
    }
    draw();
  };

  // Ch. 49: Figure 5
  W.fig5 = function (host) {
    Book.head(host, 'Figure 5: more pre-training, and MLM vs left-to-right', 'MNLI Dev accuracy after fine-tuning BERT-Base checkpoints pre-trained for k thousand steps, with the masked LM and with a left-to-right LM. The toy version uses the book’s two toys and toy QA.');
    const ctr = el('div', { class: 'controls' }, host), ch = el('div', null, host), note = U.out(host);
    const K = [50, 100, 200, 400, 600, 800, 1000], MLM = [79.7, 80.5, 82.2, 83.2, 84.0, 84.3, 84.4], LTR = [79.8, 80.3, 81.0, 81.7, 81.9, 82.1, 82.2];
    let v = 'paper', m = 's';
    view(ctr, function (x) { v = x; draw(); });
    const ms = Book.select(ctr, 'toy task:', [{ value: 's', label: 'sentiment (unseen adj.)' }, { value: 'q', label: 'QA F1' }], m, function (x) { m = x; draw(); });
    function draw() {
      ms.parentNode.style.display = v === 'paper' ? 'none' : '';
      if (v === 'paper') {
        U.lines(ch, [{ points: K.map(function (k, i) { return [k, MLM[i]]; }), color: 'var(--accent)', name: 'BERT-Base (masked LM)' }, { points: K.map(function (k, i) { return [k, LTR[i]]; }), color: C.grey, dash: true, name: 'BERT-Base (left-to-right)' }], { xlabel: 'pre-training steps (thousands)', ylabel: 'MNLI Dev accuracy', ymin: 76, ymax: 85, height: 240 });
        note.innerHTML = 'Points read off the paper’s Figure 5 by eye, approximate (the paper prints no numbers). 500k → 1M steps adds almost 1 point; the masked LM passes the left-to-right model near the start and stays ahead [App. C.1].';
      } else {
        const d = R().fig5; if (!d) { note.innerHTML = 'Toy results not loaded.'; ch.innerHTML = ''; return; }
        const sent = m === 's', pc = function (a) { return a.map(function (p) { return [p[0], 100 * p[1]]; }); };
        U.lines(ch, [{ points: sent ? pc(d.mlmS) : d.mlm, color: 'var(--accent)', name: 'toy BERT (masked LM)' }, { points: sent ? pc(d.ltrS) : d.ltr, color: C.grey, dash: true, name: 'toy left-to-right' }], { xlabel: 'toy pre-training steps', ylabel: sent ? 'toy sentiment, unseen adj. (%)' : 'toy QA F1 after fine-tuning', ymin: 0, ymax: 100, height: 240 });
        note.innerHTML = 'Toy numbers: each point fine-tunes one saved checkpoint (3 seeds, mean). ' + (sent ? 'Sentiment on unseen adjectives only works once pre-training has linked each adjective to “happy” or “upset”: chance (50%) before that, 100% after. The masked LM gets there later than the left-to-right model, as the paper says MLM converges more slowly; in this tiny world both end at 100%, so the toy cannot show MLM pulling ahead.' : 'Toy QA (150 labelled questions): the left-to-right toy is ahead from the start, unlike the paper (see the toy Table 5).');
      }
    }
    draw();
  };

  // Ch. 50: Table 8
  W.abl8 = function (host) {
    Book.head(host, 'Table 8: masking mixtures', 'Each row pre-trains BERT-Base with a different treatment of the chosen 15%: MASK = replace by [MASK], SAME = keep, RND = random token. Dev results. Pick a column to compare the rows.');
    const ctr = el('div', { class: 'controls' }, host), tb = el('div', null, host), ch = el('div', null, host), note = U.out(host);
    const rows = [['80% / 10% / 10%', [84.2, 95.4, 94.9], 'hi'], ['100% / 0% / 0%', [84.3, 94.9, 94.0]], ['80% / 0% / 20%', [84.1, 95.2, 94.6]], ['80% / 20% / 0%', [84.4, 95.2, 94.7]], ['0% / 20% / 80%', [83.7, 94.8, 94.6]], ['0% / 0% / 100%', [83.6, 94.9, 94.6]]];
    let v = 'paper', c = 2;
    view(ctr, function (x) { v = x; draw(); });
    const cs = Book.select(ctr, 'column:', [{ value: 0, label: 'MNLI, fine-tune' }, { value: 1, label: 'NER, fine-tune' }, { value: 2, label: 'NER, feature-based' }], c, function (x) { c = +x; draw(); });
    function draw() {
      tb.innerHTML = ''; ch.innerHTML = ''; cs.parentNode.style.display = v === 'paper' ? '' : 'none';
      if (v === 'paper') {
        numTable(tb, ['MASK / SAME / RND', 'MNLI fine-tune', 'NER fine-tune', 'NER feature-based'], rows);
        U.hbars(el('div', null, ch), rows.map(function (r) { return { label: r[0], value: r[1][c], note: r[1][c].toFixed(1), color: r[2] ? 'var(--accent)' : C.grey }; }), { width: 560, lw: 150, min: Math.min.apply(null, rows.map(function (r) { return r[1][c]; })) - 0.5, rowH: 24 });
        note.innerHTML = 'Paper’s numbers [Table 8]. The bars start just below the lowest value to make differences visible: fine-tuning varies by less than a point, while frozen features lose 0.9 F1 with “always [MASK]”.';
      } else {
        const d = R().t8; if (!d) { note.innerHTML = 'Toy results not loaded.'; return; }
        U.table(tb, ['MASK / SAME / RND', 'toy MLM acc.', 'toy sentiment, fine-tune', 'toy QA F1, fine-tune', 'toy QA F1, frozen features'], d.map(function (r) { return { cls: r.base ? 'hi' : '', cells: ['<b>' + r.name + '</b>', U.pct(r.mlmAcc, 1), U.pct(r.ft, 1), U.f(r.f1, 1), r.feat == null ? '–' : U.f(r.feat, 1)] }; }));
        note.innerHTML = 'Toy numbers, 3 seeds; sentiment on unseen adjectives, QA with 150 labelled questions; frozen features = sum of all layers. Pre-training with only random replacements (last row) never learns Tiny World’s content, so its sentiment stays at chance: the extreme version of the paper’s weakest rows. Frozen-feature QA is near the from-scratch level for every row (see the toy Table 7), so that column shows no difference.';
      }
    }
    draw();
  };

  // Ch. 51: BERT vs GPT, everything else
  W.gptDiff = function (host) {
    Book.head(host, 'BERT vs OpenAI GPT: what else differed', 'Click a difference to see how big it was. Appendix A.4 lists these; Table 5’s “LTR & No NSP” row keeps all of BERT’s settings and changes only the objective.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    const D = [
      ['objective', 'left-to-right LM', 'masked LM + NSP', null, 'The one difference Table 5 isolates. With everything else BERT’s, switching to LTR costs 2.3 (MNLI) to 10.7 (SQuAD) points.'],
      ['pre-training words', 800, 3300, 'million words', 'BooksCorpus only vs BooksCorpus + Wikipedia: about 4×.'],
      ['words per batch', 32000, 128000, 'words', 'Both trained for 1M steps, so BERT saw about 4× as many words.'],
      ['[CLS], [SEP], segments', 'added at fine-tuning', 'learned in pre-training', null, 'BERT’s NSP task trains them before any downstream task.'],
      ['fine-tuning learning rate', '5e-5 for all tasks', 'best of 5e-5…2e-5 on Dev', null, 'A small but real advantage for BERT on some tasks.'],
      ['model size (BERT-Base)', 110, 110, 'million parameters', 'Equal on purpose: “BERT-Base was chosen to have the same model size as OpenAI GPT” [§3].']
    ];
    let k = 0;
    Book.select(ctr, 'difference:', D.map(function (d, i) { return { value: i, label: d[0] }; }), 0, function (x) { k = +x; draw(); });
    function draw() {
      out.innerHTML = ''; const d = D[k];
      U.table(out, ['', 'OpenAI GPT', 'BERT'], D.map(function (r, i) { return { cls: i === k ? 'hi' : '', cells: ['<b>' + r[0] + '</b>', typeof r[1] === 'number' ? U.int(r[1]) + (r[3] ? ' ' + r[3] : '') : r[1], typeof r[2] === 'number' ? U.int(r[2]) + (r[3] ? ' ' + r[3] : '') : r[2]] }; }));
      if (typeof d[1] === 'number') U.hbars(el('div', null, out), [{ label: 'OpenAI GPT', value: d[1], note: U.int(d[1]), color: C.grey }, { label: 'BERT', value: d[2], note: U.int(d[2]) + (d[1] !== d[2] ? ' (' + (d[2] / d[1]).toFixed(1) + '×)' : ''), color: 'var(--accent)' }], { width: 520, lw: 110, rowH: 26 });
      note.innerHTML = d[4] + ' [App. A.4]';
    }
    draw();
  };

  // Ch. 52: recap map
  W.bertRecap = function (host) {
    Book.head(host, 'BERT on one page', 'Click a stage for its one-line summary and a link back to the chapter.');
    const out = el('div', null, host), note = U.out(host);
    const S = [
      ['WordPiece', '30,522 sub-word pieces; rare words split into “play ##ing”.', 'ch-wordpiece'],
      ['token + segment + position', 'Three learned vectors summed per token (Figure 2).', 'ch-embsum'],
      ['L encoder layers', 'Bidirectional self-attention + feed-forward, 12 or 24 layers.', 'ch-encoder'],
      ['masked LM', '15% chosen, 80/10/10, predict the originals.', 'ch-mlm'],
      ['next sentence', '50% real next, 50% random; read from C.', 'ch-nsp'],
      ['pre-train once', '3.3B words, 1M steps of 256 × 512, four days.', 'ch-recipe'],
      ['fine-tune per task', 'One small output layer; all weights trained, about an hour.', 'ch-ftcls'],
      ['results', 'GLUE 82.1 avg (+7.0), SQuAD 1.1 93.2 F1, SQuAD 2.0 83.1, SWAG 86.3.', 'ch-glue'],
      ['what mattered', 'Bidirectionality most; NSP some; bigger always better.', 'ch-abl-tasks']
    ];
    const svg = U.svg(out, 700, 150, 420);
    S.forEach(function (s, i) {
      const x = 6 + (i % 5) * 138, y = 10 + Math.floor(i / 5) * 70, g = Book.svg('g', { style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': s[0] }, svg);
      U.box(g, x, y, 128, 48, { fill: i < 3 ? U.rgba(C.teal, 0.12) : i < 6 ? U.rgba(C.red, 0.10) : U.rgba(C.gold, 0.14), t: s[0], s: 11.5, b: true });
      if (i % 5 !== 4 && i < S.length - 1) U.arrow(svg, x + 128, y + 24, x + 138, y + 24, { head: 5 });
      const go = function () { note.innerHTML = '<b>' + U.esc(s[0]) + '.</b> ' + s[1] + ' <a href="#' + s[2] + '">Go to the chapter ↗</a>'; };
      g.addEventListener('click', go); g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
    note.innerHTML = 'Teal: the model. Red: pre-training. Gold: using it.';
  };
})();
