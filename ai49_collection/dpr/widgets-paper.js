/* Part IV widgets: every table of the paper, from paper-data.js (window.PD). Nothing here is toy. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, PD = window.PD;
  const C = W.C, DS = PD.datasets, DSC = ['#4553b8', '#2f855a', '#b7791f', '#c0392b', '#6b46c1'];
  const RC = { 'BM25': '#b7791f', 'DPR': '#1f6f78', 'BM25 + DPR': '#2f855a' };

  W.orqaVsDpr = function (host) {
    Book.head(host, 'DPR against BM25 and ORQA', 'The two headline comparisons of §1 on Natural Questions: retrieval (top-5 accuracy) and the full question-answering system (exact match). Paper numbers.');
    const box = el('div', null, host), out = U.out(host);
    U.hbars(box, [{ label: 'BM25, top-5 retrieval', value: PD.intro.bm25Top5, text: PD.intro.bm25Top5 + '%', color: RC.BM25 }, { label: 'DPR, top-5 retrieval', value: PD.intro.dprTop5, text: PD.intro.dprTop5 + '%', color: RC.DPR }, { label: 'ORQA, exact match', value: PD.intro.orqaEM, text: PD.intro.orqaEM + '%', color: '#718096' }, { label: 'DPR + reader, exact match', value: PD.intro.dprEM, text: PD.intro.dprEM + '%', color: RC.DPR }], { min: 0, max: 80, lw: 200, ticks: [0, 20, 40, 60, 80] });
    out.innerHTML = 'Retrieval: +' + U.f(PD.intro.dprTop5 - PD.intro.bm25Top5, 1) + ' points (' + U.f(PD.intro.dprTop5 / PD.intro.bm25Top5, 2) + '× as many questions with an answer in the top 5). End to end: +' + U.f(PD.intro.dprEM - PD.intro.orqaEM, 1) + ' points exact match over ORQA, which needed ICT pre-training ([[§1]]).'.replace('[[§1]]', 'Paper §1');
  };

  W.t1Data = function (host) {
    Book.head(host, 'Table 1: the five datasets', 'Number of questions per split. “Train used” keeps the training questions for which a positive passage was found. The bars show what share of each training set survived.');
    const box = el('div', null, host), tab = el('div', null, host), note = U.note(host, '');
    U.hbars(box, PD.t1.map(function (r, i) { return { label: r[0], value: 100 * r[1][1] / r[1][0], text: U.f(100 * r[1][1] / r[1][0], 1) + '% (' + U.int(r[1][1]) + ' of ' + U.int(r[1][0]) + ')', color: DSC[i] }; }), { min: 0, max: 100, lw: 150, ticks: [0, 25, 50, 75, 100] });
    U.table(tab, ['Dataset'].concat(PD.t1cols), PD.t1.map(function (r) { return [r[0]].concat(r[1].map(U.int)); }));
    const tot = PD.t1.reduce(function (s, r) { return s + r[1][1]; }, 0), multi = tot - PD.t1[4][1][1];
    note.innerHTML = 'All five “train used” sets together: ' + U.int(tot) + ' questions; the Multi setting leaves out SQuAD, so it trains on ' + U.int(multi) + '. Questions are dropped for two reasons: for TREC, WebQuestions and TriviaQA, when none of BM25’s top 100 passages contains the answer; for NQ and SQuAD, when the annotated passage cannot be matched to one of the 100-word passages (Paper §4.2).';
  };

  W.t2Main = function (host) {
    Book.head(host, 'Table 2: retrieval accuracy on five test sets', 'Top-20 or top-100 accuracy (%) of BM25, DPR and the hybrid, each DPR trained on one dataset (Single) or on four (Multi).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let k = 20, setting = 'Single';
    Book.select(ctr, 'top-k', [20, 100], k, function (v) { k = +v; draw(); });
    Book.select(ctr, 'training', ['Single', 'Multi'], setting, function (v) { setting = v; draw(); });
    function draw() {
      const col = k === 20 ? 2 : 3, rows = PD.t2.filter(function (r) { return r[0] === 'None' || r[0] === setting; }), rowsOut = [];
      DS.forEach(function (d, i) { rows.forEach(function (r) { rowsOut.push({ label: d + ' · ' + r[1], value: r[col][i], text: U.f(r[col][i], 1), color: RC[r[1]], bold: false }); }); });
      box.innerHTML = ''; U.hbars(box, rowsOut, { min: 0, max: 100, lw: 170, rowH: 21, ticks: [0, 25, 50, 75, 100] });
      const g = DS.map(function (d, i) { return U.f(rows[1][col][i] - rows[0][col][i], 1); });
      note.innerHTML = setting + ' DPR minus BM25, top-' + k + ': ' + DS.map(function (d, i) { return d + ' ' + (g[i][0] === '−' ? '' : '+') + g[i]; }).join(', ') + '. The gap is largest at small k; SQuAD is the one dataset where BM25 wins.';
    }
    draw();
  };

  W.squadGap = function (host) {
    Book.head(host, 'Why SQuAD is different', 'For each dataset, the top-20 gain of Single DPR over BM25 (Table 2), next to what makes SQuAD special: questions written while looking at the passage, from only 500+ articles.');
    const box = el('div', null, host), note = U.note(host, '');
    const bm = PD.t2[0][2], dp = PD.t2[1][2];
    U.hbars(box, DS.map(function (d, i) { const g = dp[i] - bm[i]; return { label: d, value: g, text: (g >= 0 ? '+' : '') + U.f(g, 1), color: g >= 0 ? RC.DPR : RC.BM25 }; }), { min: -10, max: 25, lw: 100, ticks: [-10, 0, 10, 20], ref: 0 });
    note.innerHTML = 'SQuAD: BM25 ' + bm[4] + ' vs DPR ' + dp[4] + '. The paper’s two reasons: “the annotators wrote questions after seeing the passage”, so lexical overlap is high and BM25 has “a clear advantage”, and the data come from “only 500+ Wikipedia articles”, so training examples are “extremely biased” (Paper §5.1). The hybrid recovers most of the gap (' + PD.t2[2][2][4] + ').';
  };

  W.fig1Sizes = function (host) {
    Book.head(host, 'Figure 1: how many training questions?', 'Figure 1 plots top-k accuracy on the Natural Questions dev set for DPR trained on 1k, 10k, 20k, 40k and all 59k questions, against BM25. The paper reports the curves only as a plot; this widget computes what each training size means for training with batch 128.');
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host);
    const sizes = [1000, 10000, 20000, 40000, PD.t1[0][1][1]]; let si = 0;
    Book.select(ctr, 'training questions', sizes.map(function (s, i) { return { value: i, label: U.int(s) + (i === 4 ? ' (all)' : '') }; }), 0, function (v) { si = +v; draw(); });
    function draw() {
      const n = sizes[si], per = Math.floor(n / PD.trainCfg.batch), upd = per * PD.trainCfg.epochsLarge;
      out.innerHTML = U.int(n) + ' questions = <b>' + U.f(100 * n / PD.t1[0][1][1], 1) + '%</b> of the full NQ training set. With batch ' + PD.trainCfg.batch + ': ' + per + ' updates per epoch, ' + U.int(upd) + ' in ' + PD.trainCfg.epochsLarge + ' epochs, and each question sees ' + (2 * PD.trainCfg.batch - 1) + ' negatives per epoch. The paper: “a dense passage retriever trained using only 1,000 examples already outperforms BM25”, and going from 1k to 59k “further improves the retrieval accuracy consistently” (Paper §5.2).';
    }
    draw();
  };

  W.t3Schemes = function (host) {
    Book.head(host, 'Table 3: training schemes', 'Natural Questions dev, top-k accuracy (%) for nine ways of choosing negatives. Top block: each question with its own 7 negatives (no in-batch). Middle: in-batch gold negatives, growing batch. Bottom: in-batch plus BM25 negatives. Pick k.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let ki = 1;
    Book.select(ctr, 'top-k', [{ value: 0, label: '5' }, { value: 1, label: '20' }, { value: 2, label: '100' }], ki, function (v) { ki = +v; draw(); });
    function draw() {
      const col = ['#718096', '#718096', '#718096', '#1f6f78', '#1f6f78', '#1f6f78', '#2f855a', '#2f855a', '#2f855a'];
      box.innerHTML = ''; U.hbars(box, PD.t3.map(function (r, i) { return { label: r[0] + ', #N ' + r[1] + (r[2] ? ', IB' : ''), value: r[3][ki], text: U.f(r[3][ki], 1), color: col[i] }; }), { min: 30, max: 90, lw: 200, ticks: [30, 50, 70, 90] });
      const t = PD.t3;
      note.innerHTML = 'Same 7 gold negatives, from the batch instead of the whole training set: ' + t[2][3][ki] + ' → ' + t[3][3][ki] + ' (+' + U.f(t[3][3][ki] - t[2][3][ki], 1) + '). Batch 8 → 128 (7 → 127 negatives): ' + t[3][3][ki] + ' → ' + t[5][3][ki] + '. Adding one BM25 negative per question at batch 32: ' + t[4][3][ki] + ' → ' + t[6][3][ki] + ' (+' + U.f(t[6][3][ki] - t[4][3][ki], 1) + '); a second one: ' + t[7][3][ki] + '.';
    }
    draw();
  };

  W.t56Ablate = function (host) {
    Book.head(host, 'Tables 5 and 6: positives, similarity and loss', 'Natural Questions dev, top-k accuracy (%). Table 5: gold-context positives vs distant supervision. Table 6: dot product (DP) or Euclidean distance (L2), with the NLL loss of Eq. (2) or a triplet loss with margin 1.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let ki = 2; const ks = ['Top-1', 'Top-5', 'Top-20', 'Top-100'];
    Book.select(ctr, 'k', ks.map(function (k, i) { return { value: i, label: k }; }), ki, function (v) { ki = +v; draw(); });
    function draw() {
      const rows = PD.t5.map(function (r) { return { label: 'T5 · ' + r[0], value: r[1][ki], text: U.f(r[1][ki], 1), color: '#2f855a' }; }).concat(PD.t6.map(function (r) { return { label: 'T6 · ' + r[0] + ' + ' + r[1], value: r[2][ki], text: U.f(r[2][ki], 1), color: r[0] === 'DP' ? '#1f6f78' : '#6b46c1' }; }));
      const vals = rows.map(function (r) { return r.value; }), lo = Math.floor(Math.min.apply(null, vals) / 5) * 5 - 5;
      box.innerHTML = ''; U.hbars(box, rows, { min: lo, max: 90, lw: 170, ticks: [lo, lo + 10, lo + 20].filter(function (t) { return t < 90; }) });
      const spread = Math.max.apply(null, PD.t6.map(function (r) { return r[2][ki]; })) - Math.min.apply(null, PD.t6.map(function (r) { return r[2][ki]; }));
      note.innerHTML = 'Distant supervision costs ' + U.f(PD.t5[0][1][ki] - PD.t5[1][1][ki], 1) + ' points at ' + ks[ki] + '. The four similarity/loss pairs lie within ' + U.f(spread, 1) + ' points of each other; DP + NLL is best or tied at every k. These baseline rows are slightly above Table 3’s because they use the better hyper-parameters of the code release (App. B).';
    }
    draw();
  };

  W.crossData = function (host) {
    Book.head(host, 'Trained on one dataset, tested on another', '§5.2: DPR trained only on Natural Questions, tested directly on WebQuestions and CuratedTREC (top-20, %), against the best fine-tuned DPR and BM25.');
    const box = el('div', null, host), note = U.note(host, ''), x = PD.cross;
    U.hbars(box, [{ label: 'WQ · BM25', value: x.bm25WQ, text: x.bm25WQ, color: RC.BM25 }, { label: 'WQ · DPR trained on NQ', value: x.nqOnWQ, text: x.nqOnWQ, color: '#5aa0a8' }, { label: 'WQ · best fine-tuned DPR', value: x.bestWQ, text: x.bestWQ, color: RC.DPR }, { label: 'TREC · BM25', value: x.bm25TREC, text: x.bm25TREC, color: RC.BM25 }, { label: 'TREC · DPR trained on NQ', value: x.nqOnTREC, text: x.nqOnTREC, color: '#5aa0a8' }, { label: 'TREC · best fine-tuned DPR', value: x.bestTREC, text: x.bestTREC, color: RC.DPR }], { min: 0, max: 100, lw: 190, ticks: [0, 50, 100] });
    note.innerHTML = 'Loss from not training on the target data: ' + U.f(x.bestWQ - x.nqOnWQ, 1) + ' points (WQ) and ' + U.f(x.bestTREC - x.nqOnTREC, 1) + ' (TREC), the paper’s “3-5 points”. Gain over BM25 that remains: +' + U.f(x.nqOnWQ - x.bm25WQ, 1) + ' and +' + U.f(x.nqOnTREC - x.bm25TREC, 1) + '.';
  };

  W.qualTerms = function (host) {
    Book.head(host, 'Table 7: what each retriever latches onto', 'The two examples of Appendix C, shortened. Content words of the question are marked in each top passage. In the first, BM25’s passage repeats the question’s keywords but is off topic; in the second, DPR misses the rare name that decides the answer.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const EX = [
      { q: 'What is the body of water between England and Ireland?', bm: ['British Cycling', '… British Cycling selects and supports the England team … Cycling in Northern Ireland is organised under Cycling Ulster …'], dpr: ['Irish Sea', '… Annual traffic between Great Britain and Ireland … The Irish Sea is connected to the North Atlantic …'], win: 'DPR' },
      { q: 'Who plays Thoros of Myr in Game of Thrones?', bm: ['No One (Game of Thrones)', '… reintroduction of Richard Dormer and Paul Kaye, who portrayed Beric Dondarrion and Thoros of Myr …'], dpr: ['Pål Sverre Hagen', 'Pål Sverre Valheim Hagen … is a Norwegian stage and screen actor …'], win: 'BM25' }];
    const STOP = ['what', 'is', 'the', 'of', 'between', 'and', 'who', 'in', 'plays', 'a'];
    let ei = 0;
    Book.select(ctr, 'example', EX.map(function (e, i) { return { value: i, label: e.q }; }), 0, function (v) { ei = +v; draw(); });
    function draw() {
      const e = EX[ei], qw = e.q.toLowerCase().replace(/[?]/g, '').split(' ').filter(function (w) { return STOP.indexOf(w) < 0; });
      const hit = function (t) { let n = 0; const h = t.split(' ').map(function (w) { const k = w.toLowerCase().replace(/[.,…()]/g, ''); if (qw.indexOf(k) >= 0) { n++; return '<mark>' + U.esc(w) + '</mark>'; } return U.esc(w); }).join(' '); return { h: h, n: n }; };
      const b = hit(e.bm[0] + ' ' + e.bm[1]), d = hit(e.dpr[0] + ' ' + e.dpr[1]);
      box.innerHTML = ''; U.table(box, ['retriever', 'top passage (title: text)', 'question words found'], [['BM25', b.h, b.n], ['DPR', d.h, d.n]]);
      note.innerHTML = 'Question content words: ' + qw.map(U.esc).join(', ') + '. Correct top passage: <b>' + e.win + '</b>’s. ' + (ei === 0 ? 'DPR matches “body of water” with sea and channel “even though no lexical overlap exists” (App. C).' : '“The salient phrase ‘Thoros of Myr’ is critical, and DPR is unable to capture it” (App. C).');
    }
    draw();
  };

  W.speedCalc = function (host) {
    Book.head(host, '§5.4: speed and indexing cost', 'The paper’s run-time numbers on one server (Xeon E5-2698 v4, 512 GB), turned into totals for a workload you choose.');
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host);
    let lq = 6, th = 16;
    Book.slider(ctr, 'questions', 2, 9, 1, lq, function (v) { lq = v; draw(); }, function (v) { return U.int(Math.pow(10, v)); });
    Book.slider(ctr, 'BM25 CPU threads', 1, 64, 1, th, function (v) { th = v; draw(); });
    function draw() {
      const n = Math.pow(10, lq), s = PD.speed, td = n / s.dprQps, tb = n / (s.bm25Qps * th);
      const fmt = function (x) { return x < 120 ? U.f(x, 1) + ' s' : x < 7200 ? U.f(x / 60, 1) + ' min' : x < 172800 ? U.f(x / 3600, 1) + ' h' : U.f(x / 86400, 1) + ' days'; };
      out.innerHTML = 'Searching ' + U.int(n) + ' questions, top 100 each: DPR (FAISS HNSW, ' + s.dprQps + ' q/s) <b>' + fmt(td) + '</b>; BM25 (Lucene, ' + s.bm25Qps + ' q/s per thread × ' + th + ') <b>' + fmt(tb) + '</b>. One DPR search stream equals ' + U.f(s.dprQps / s.bm25Qps, 1) + ' BM25 threads.<br>One-off cost before the first question: DPR embeds 21 million passages in about ' + s.embedHours + ' h on ' + s.gpus + ' GPUs (' + U.f(s.embedHours * s.gpus, 1) + ' GPU-hours) and builds the HNSW index in ' + s.faissHours + ' h; Lucene’s inverted index takes about ' + s.luceneMin + ' min.';
    }
    draw();
  };

  W.t4EM = function (host) {
    Book.head(host, 'Table 4: end-to-end exact match', 'Exact match (%) of complete question-answering systems on the five test sets. The first seven rows are earlier systems as reported in their papers; the last five use the paper’s reader with BM25, DPR or the hybrid. Pick a dataset.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let di = 0;
    Book.select(ctr, 'dataset', DS.map(function (d, i) { return { value: i, label: d }; }), 0, function (v) { di = +v; draw(); });
    function draw() {
      const rows = PD.t4.map(function (r) { const v = r[2][di]; return { label: (r[0] ? r[0] + ' · ' : '') + r[1], value: v, text: v == null ? '—' : U.f(v, 1), color: r[0] ? (r[1].indexOf('+') > 0 ? RC['BM25 + DPR'] : r[1] === 'DPR' ? RC.DPR : RC.BM25) : '#a0aec0' }; });
      box.innerHTML = ''; U.hbars(box, rows, { min: 0, max: 60, lw: 190, rowH: 21, ticks: [0, 20, 40, 60] });
      const prior = PD.t4.slice(0, 7).filter(function (r) { return r[2][di] != null; }), best = prior.reduce(function (a, r) { return r[2][di] > a[2][di] ? r : a; }), ours = PD.t4.slice(7).reduce(function (a, r) { return r[2][di] > a[2][di] ? r : a; });
      note.innerHTML = DS[di] + ': best earlier system ' + best[1] + ' ' + best[2][di] + '; best of the paper ' + ours[0] + ' ' + ours[1] + ' ' + ours[2][di] + ' (' + (ours[2][di] >= best[2][di] ? '+' : '') + U.f(ours[2][di] - best[2][di], 1) + '). The paper sets a new state of the art on four of the five; on SQuAD, PathRetriever’s ' + PD.t4[4][2][4] + ' stays ahead.';
    }
    draw();
  };

  W.e2eNotes = function (host) {
    Book.head(host, '§6.2 in numbers', 'The remaining end-to-end comparisons on Natural Questions, as exact match (%), and the input sizes behind the latency remark.');
    const box = el('div', null, host), note = U.note(host, ''), e = PD.e2e;
    U.hbars(box, [{ label: 'pipeline, k = 50 (best)', value: e.k50, text: e.k50, color: '#1f6f78' }, { label: 'pipeline, k = 10', value: e.k10, text: e.k10, color: '#5aa0a8' }, { label: 'joint retriever + reader training', value: e.joint, text: e.joint, color: '#718096' }, { label: 'ORQA', value: PD.intro.orqaEM, text: PD.intro.orqaEM, color: '#a0aec0' }], { min: 0, max: 50, lw: 220, ticks: [0, 25, 50] });
    note.innerHTML = 'Reading 10 instead of 50 passages costs only ' + U.f(e.k50 - e.k10, 1) + ' points, and 10 is “roughly comparable to ORQA’s 5-passage setup” because ORQA’s passages are ' + e.orqaPieces + ' word pieces against DPR’s ' + e.dprTokens + ' tokens (' + U.f(e.orqaPieces / e.dprTokens, 2) + '×). The reader fits 100 passages in one batch on one 32 GB GPU, so latency stays “around ' + e.latencyMs + 'ms” (Paper §6.2).';
  };
  W.afterTimeline = function (host) {
    Book.head(host, 'Before and after DPR', 'Retrievers for open-domain QA, in order of their papers’ first arXiv versions. Click one to see what it changed. Lessons of this collection are linked.');
    const box = el('div', null, host), out = U.out(host);
    const T = [
      [2017, 'DrQA', 'TF-IDF over bigram hashes retrieves Wikipedia articles; a neural reader extracts the answer.', ''],
      [2019, 'ORQA', 'First dense retriever trained for open QA, with Inverse Cloze Task pre-training and the reader’s answer as weak supervision.', ''],
      [2020, 'REALM', 'Pre-trains the language model together with a dense retriever over Wikipedia.', ''],
      [2020, 'DPR', 'Two BERT encoders fine-tuned on question-passage pairs, in-batch plus BM25 negatives. No extra pre-training.', ''],
      [2020, 'ColBERT', 'One vector per token, scored by summed maximum similarities after encoding (late interaction).', '../colbert/'],
      [2020, 'RAG', 'DPR’s question encoder trained jointly with a BART generator that writes the answer.', '../rag/'],
      [2020, 'ANCE', 'Hard negatives re-mined from an index built with the retriever being trained.', ''],
      [2020, 'FiD', 'A T5 generator reads many DPR passages at once (Fusion-in-Decoder).', ''],
      [2021, 'BEIR', 'A benchmark of 18 retrieval datasets: dense models trained on one dataset often lose to BM25 on others.', ''],
      [2022, 'HyDE', 'Search with the embedding of an LLM-written hypothetical answer instead of the question.', '../hyde/']];
    const svg = U.svg(box, 640, 120, 520), x = function (y) { return 40 + (y - 2017) * 110; };
    U.arrow(svg, 30, 60, 625, 60, { color: 'var(--muted)', head: 6 });
    [2017, 2018, 2019, 2020, 2021, 2022].forEach(function (y) { U.text(svg, x(y), 82, String(y), { a: 'middle', s: 11, c: 'var(--muted)' }); });
    const cnt = {};
    T.forEach(function (t, i) {
      const k = cnt[t[0]] = (cnt[t[0]] || 0) + 1, many = t[0] === 2020, xx = x(t[0]) + (many ? (k - 3.5) * 20 : 0), ty = many ? [44, 30, 16][k % 3] : 44;
      const c = Book.svg('circle', { cx: xx, cy: 60, r: t[1] === 'DPR' ? 7 : 5, fill: t[1] === 'DPR' ? C.dpr : 'var(--muted)' }, svg); c.style.cursor = 'pointer';
      c.addEventListener('click', function () { show(i); });
      if (many) Book.svg('line', { x1: xx, y1: ty + 3, x2: xx, y2: 55, stroke: 'var(--muted)', 'stroke-width': 0.6, opacity: 0.6 }, svg);
      const tx = U.text(svg, xx, ty, t[1], { a: 'middle', s: 10, b: t[1] === 'DPR' }); tx.style.cursor = 'pointer'; tx.addEventListener('click', function () { show(i); });
    });
    const ctr = el('div', { class: 'controls' }, host);
    Book.select(ctr, 'system', T.map(function (t, i) { return { value: i, label: t[0] + ' · ' + t[1] }; }), 3, function (v) { show(+v); });
    function show(i) { const t = T[i]; out.innerHTML = '<b>' + t[1] + '</b> (' + t[0] + '): ' + U.esc(t[2]) + (t[3] ? ' <a href="' + t[3] + '">Open its lesson →</a>' : ''); }
    show(3);
  };

  W.onePageQuiz = function (host) {
    Book.head(host, 'Recall the numbers', 'A self-test on the paper’s key numbers. Guess, then reveal. All are from the paper.');
    const ctr = el('div', { class: 'controls' }, host), out = U.out(host);
    const F = [
      ['Top-20 retrieval accuracy on NQ: DPR vs BM25', '78.4% vs 59.1%', 'Table 2'],
      ['Top-5 accuracy on NQ: DPR vs BM25', PD.intro.dprTop5 + '% vs ' + PD.intro.bm25Top5 + '%', '§1'],
      ['Passages in the Wikipedia corpus, and words per passage', '21,015,324 passages of 100 words', '§4.1'],
      ['Training batch size and learning rate', PD.trainCfg.batch + ', 10⁻⁵', '§5'],
      ['Embedding size of each encoder', '768 ([CLS] of BERT-base)', '§3.1'],
      ['NQ training questions needed to beat BM25', 'about 1,000', 'Figure 1'],
      ['Exact match on NQ: DPR pipeline vs ORQA', PD.intro.dprEM + ' vs ' + PD.intro.orqaEM, 'Table 4'],
      ['Questions per second: DPR (FAISS) vs BM25 (per CPU thread)', PD.speed.dprQps + ' vs ' + PD.speed.bm25Qps, '§5.4'],
      ['Hybrid score weight λ', String(PD.trainCfg.lambda), '§5'],
      ['Best number of passages for the reader on NQ', String(PD.e2e.bestK), '§6.2']];
    let i = 0;
    const show = function (rev) { const f = F[i]; out.innerHTML = '<b>' + (i + 1) + '/' + F.length + '.</b> ' + U.esc(f[0]) + '?' + (rev ? '<br>→ <b>' + U.esc(f[1]) + '</b> (Paper ' + f[2] + ')' : ''); };
    Book.button(ctr, 'Reveal', function () { show(true); });
    Book.button(ctr, 'Next', function () { i = (i + 1) % F.length; show(false); });
    show(false);
  };
})();
