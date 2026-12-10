/* Part V widgets (results): resLM, lambadaBlank, resQA, resMT, resCommon, resRC, superglue, sgShots, nliChance, arithLab,
   scrambleLab, satBars, newsDetect, promptGallery, h1Explorer, fig13.
   Every score by model size comes from GD.H1 (Table H.1 of arXiv:2005.14165v4). Values that exist only in the main-text tables
   (baselines, SOTA rows, human studies) are typed below, each with the table named in a comment. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, GD = window.GD, S = function (t, a, p) { return Book.svg(t, a, p); };
  const IDX = [0, 1, 2, 3, 4, 5, 6, 7];
  const SET = [{ k: 'zero', n: 'zero-shot', c: C.blue }, { k: 'one', n: 'one-shot', c: C.orange }, { k: 'few', n: 'few-shot', c: C.green }];
  const MET = { acc: 'accuracy (%)', ppl: 'perplexity', 'BLEU-mb': 'BLEU (multi-bleu)', 'BLEU-sb': 'BLEU (SacreBLEU)', f1: 'F1', em: 'exact match (%)', f1a: 'F1a', avg: 'average score' };
  function row(name, metric) { return GD.H1.filter(function (r) { return r.name === name && (!metric || r.metric === metric); })[0]; }
  function v(x) { return x == null || !isFinite(x) ? '–' : String(+(+x).toFixed(2)); }
  function d(x) { return x == null || !isFinite(x) ? '–' : (x >= 0 ? '+' : '−') + String(+Math.abs(x).toFixed(2)); }
  function setOf(k) { return SET.filter(function (s) { return s.k === k; })[0] || SET[2]; }
  const SETOPT = SET.map(function (s) { return { value: s.k, label: s.n }; });
  const SIZEFMT = function (i) { return GD.sizes[Math.round(i)] || ''; };
  // score against model size for the three settings, with dashed horizontal reference lines
  function sizeChart(box, r, o) {
    o = o || {};
    const series = SET.map(function (s) { return { name: s.n, color: s.c, points: IDX.map(function (i) { return [i, r[s.k][i]]; }) }; });
    let hi = 0; SET.forEach(function (s) { r[s.k].forEach(function (x) { if (x > hi) hi = x; }); });
    (o.refs || []).forEach(function (f) {
      if (f.value == null) return; if (f.value > hi) hi = f.value;
      series.push({ name: f.name + ' ' + v(f.value), color: f.color || C.grey, dash: f.dash || true, marker: 'none', points: [[0, f.value], [7, f.value]] });
    });
    U.lines(box, series, { xlabel: 'model size (parameters)', ylabel: o.ylabel || MET[r.metric] || r.metric, ymin: 0, ymax: o.ymax || Math.max(1, Math.ceil(hi * 1.1)), xmin: 0, xmax: 7, xticks: IDX, xfmt: SIZEFMT, height: o.height || 270 });
  }
  function rowTable(parent, r) {
    U.table(parent, ['setting'].concat(GD.sizes), SET.map(function (s) { return ['<b>' + s.n + '</b>'].concat(r[s.k].map(v)); }));
  }
  function rng(seed) {
    let a = seed >>> 0;
    const f = function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    f.int = function (n) { return Math.floor(f() * n); };
    return f;
  }
  function pre(parent, text) { return el('pre', { text: text, style: 'font:12.5px/1.45 var(--font-mono);background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:8px 10px;margin:6px 0;max-height:230px;overflow:auto;white-space:pre-wrap;word-break:break-word' }, parent); }

  // ---------- Ch. 37: language modelling, cloze, completion ----------
  W.resLM = function (host) {
    Book.head(host, 'Cloze and completion scores for all eight model sizes', 'Pick a dataset. The three lines are zero-shot, one-shot and few-shot scores from Table H.1; the dashed line is the best earlier result. Look at which datasets GPT-3 crosses the dashed line on, and which it does not.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host), note = U.out(host);
    // Table 3.1 (PTB zero-shot perplexity): previous SOTA 35.8, GPT-3 20.5. §3.1.3: humans 95.6% and a fine-tuned 1.5B LM 75.4% on HellaSwag.
    const PTB = { sota: 35.8, gpt3: 20.5 };
    const DS = [
      { id: 'LAMBADA|acc', label: 'LAMBADA, accuracy', refs: [] },
      { id: 'LAMBADA|ppl', label: 'LAMBADA, perplexity (lower is better)', refs: [], ymax: 30 },
      { id: 'StoryCloze|acc', label: 'StoryCloze, accuracy', refs: [] },
      { id: 'HellaSwag|acc', label: 'HellaSwag, accuracy', refs: [{ name: 'humans', value: 95.6, color: C.purple }, { name: 'fine-tuned 1.5B model', value: 75.4, color: C.gold }] },
      { id: 'ptb', label: 'Penn Tree Bank, perplexity (zero-shot only)' }
    ];
    let cur = DS[0].id;
    Book.select(ctr, 'dataset:', DS.map(function (x) { return { value: x.id, label: x.label }; }), cur, function (x) { cur = x; draw(); });
    function draw() {
      box.innerHTML = ''; tab.innerHTML = ''; note.innerHTML = '';
      const ds = DS.filter(function (x) { return x.id === cur; })[0] || DS[0];
      if (ds.id === 'ptb') {
        U.hbars(box, [{ label: 'previous best (GPT-2)', value: PTB.sota, color: C.grey }, { label: 'GPT-3 175B', value: PTB.gpt3, color: C.green }], { max: 40, ticks: [0, 10, 20, 30, 40], labelW: 170 });
        note.innerHTML = 'Table 3.1. Perplexity, so the shorter bar is better. Gap: ' + v(PTB.sota - PTB.gpt3) + ' points (our subtraction; the paper says “15 points”). Only the 175B model and only zero-shot are reported, so there is no curve to draw.';
        return;
      }
      const p = ds.id.split('|'), r = row(p[0], p[1]);
      sizeChart(box, r, { refs: [{ name: 'previous SOTA', value: r.sota, color: C.red }].concat(ds.refs), ymax: ds.ymax || 100 });
      rowTable(tab, r);
      const lower = r.metric === 'ppl', gap = r.few[7] - r.sota;
      note.innerHTML = 'Table H.1, ' + r.split + ' set, few-shot K = ' + r.K + '. The 175B column is the row printed in Table 3.2: ' + v(r.zero[7]) + ' / ' + v(r.one[7]) + ' / ' + v(r.few[7]) + ' against a previous best of ' + v(r.sota) + '. Few-shot minus previous best: <b>' + d(gap) + '</b> (' + ((lower ? gap < 0 : gap > 0) ? 'GPT-3 is better' : 'GPT-3 is behind') + ').' + (lower ? ' The Small model’s one-shot and few-shot perplexity of 165 is clipped at the top of the chart.' : '');
    }
    draw();
  };

  W.lambadaBlank = function (host) {
    Book.head(host, 'The fill-in-the-blank format hurts small models and helps large ones', 'Zero-shot uses plain continuation. One-shot and few-shot use the blank format shown below. Move the slider through the eight model sizes and watch the sign of the difference change.');
    const fmt = el('div', null, host), ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    pre(fmt, 'Alice was friends with Bob. Alice went to visit her friend ____. → Bob\n\nGeorge bought some baseball equipment, a ball, a glove, and a ____. →');
    U.note(fmt, 'The paper’s format [§3.1.2]. The first line is a worked example, the second is the question. In the few-shot run K = 15 examples come before the question.');
    const r = row('LAMBADA', 'acc'); let i = 7;
    Book.slider(ctr, 'model:', 0, 7, 1, i, function (x) { i = Math.max(0, Math.min(7, Math.round(x))); draw(); }, SIZEFMT);
    function draw() {
      sizeChart(box, r, { refs: [{ name: 'previous SOTA', value: r.sota, color: C.red }], ymax: 100 });
      const fz = r.few[i] - r.zero[i], oz = r.one[i] - r.zero[i];
      let worse = 0; IDX.forEach(function (j) { if (r.one[j] < r.zero[j]) worse++; });
      note.innerHTML = '<b>' + GD.sizes[i] + '</b>: zero-shot ' + v(r.zero[i]) + ', one-shot ' + v(r.one[i]) + ', few-shot ' + v(r.few[i]) + '. Few-shot minus zero-shot: <b>' + d(fz) + '</b> points. One-shot minus zero-shot: <b>' + d(oz) + '</b> points. One-shot is below zero-shot for ' + worse + ' of the 8 sizes (counted live from Table H.1).';
    }
    draw();
  };

  // ---------- Ch. 38: closed-book QA ----------
  W.resQA = function (host) {
    Book.head(host, 'Closed-book question answering against fine-tuned systems', 'Pick a dataset. The curves are GPT-3 by model size; the dashed lines are three fine-tuned systems. The bars compare the 175B model with them. Look at how smoothly the curves rise, and at which dataset the few-shot curve passes RAG.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), bars = el('div', null, host), note = U.out(host);
    // Table 3.3: RAG (fine-tuned, open-domain), T5-11B+SSM and T5-11B (fine-tuned, closed-book): NaturalQS / WebQS / TriviaQA
    const T33 = { NQs: { rag: 44.5, ssm: 36.6, t5: 34.5, label: 'Natural Questions' }, WebQs: { rag: 45.5, ssm: 44.7, t5: 37.4, label: 'WebQuestions' }, TriviaQA: { rag: 68.0, ssm: 60.5, t5: 50.1, label: 'TriviaQA' } };
    let cur = 'TriviaQA';
    Book.select(ctr, 'dataset:', Object.keys(T33).map(function (k) { return { value: k, label: T33[k].label }; }), cur, function (x) { cur = T33[x] ? x : 'TriviaQA'; draw(); });
    function draw() {
      const r = row(cur, 'acc'), b = T33[cur];
      sizeChart(box, r, { ymax: 80, refs: [{ name: 'RAG (open-book)', value: b.rag, color: C.red }, { name: 'T5-11B+SSM', value: b.ssm, color: C.purple }, { name: 'T5-11B', value: b.t5, color: C.gold }] });
      U.hbars(bars, [
        { label: 'RAG (fine-tuned, open-book)', value: b.rag, color: C.red }, { label: 'T5-11B+SSM (fine-tuned)', value: b.ssm, color: C.purple }, { label: 'T5-11B (fine-tuned)', value: b.t5, color: C.gold },
        { label: 'GPT-3 175B zero-shot', value: r.zero[7], color: C.blue }, { label: 'GPT-3 175B one-shot', value: r.one[7], color: C.orange }, { label: 'GPT-3 175B few-shot', value: r.few[7], color: C.green }
      ], { max: 80, ticks: [0, 20, 40, 60, 80], labelW: 200 });
      note.innerHTML = 'Dashed lines and the first three bars: Table 3.3. GPT-3: Table H.1 (' + r.split + ' set, K = ' + r.K + '). Few-shot minus RAG: <b>' + d(r.few[7] - b.rag) + '</b>. Few-shot minus T5-11B: <b>' + d(r.few[7] - b.t5) + '</b>. Gain from zero-shot to few-shot: <b>' + d(r.few[7] - r.zero[7]) + '</b> (our subtractions).';
    }
    draw();
  };

  // ---------- Ch. 39: translation ----------
  W.resMT = function (host) {
    Book.head(host, 'Translation: six directions, three settings, eight sizes', 'Pick a direction and a BLEU script. Compare the directions that end in English with the directions that start from English, and look at what one example does to the zero-shot score.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), bars = el('div', null, host), note = U.out(host);
    // Table 3.4 (BLEU, multi-bleu.perl with XLM tokenisation): supervised SOTA, XLM, MASS, mBART (no mBART figure for French)
    const T34 = { EnFr: { sota: 45.6, xlm: 33.4, mass: 37.5, mbart: null }, FrEn: { sota: 35.0, xlm: 33.3, mass: 34.9, mbart: null }, EnDe: { sota: 41.2, xlm: 26.4, mass: 28.3, mbart: 29.8 }, DeEn: { sota: 40.2, xlm: 34.3, mass: 35.2, mbart: 34.0 }, EnRo: { sota: 38.5, xlm: 33.3, mass: 35.2, mbart: 35.0 }, RoEn: { sota: 39.9, xlm: 31.8, mass: 33.1, mbart: 30.5 } };
    const key = function (name) { return name.replace(/[^A-Za-z]/g, ''); };
    const dirs = GD.H1.filter(function (r) { return r.metric === 'BLEU-mb'; }).map(function (r) { return r.name; });
    let cur = dirs.filter(function (n) { return key(n) === 'EnFr'; })[0] || dirs[0], script = 'BLEU-mb';
    Book.select(ctr, 'direction:', dirs.map(function (n) { return { value: n, label: n.replace(/ \d+$/, '') + ' (WMT’' + n.replace(/^.* /, '') + ')' }; }), cur, function (x) { cur = dirs.indexOf(x) >= 0 ? x : dirs[0]; draw(); });
    Book.select(ctr, 'BLEU script:', [{ value: 'BLEU-mb', label: 'multi-bleu.perl (Table 3.4)' }, { value: 'BLEU-sb', label: 'SacreBLEU (Table H.1 only)' }], script, function (x) { script = x === 'BLEU-sb' ? x : 'BLEU-mb'; draw(); });
    function draw() {
      const r = row(cur, script), b = T34[key(cur)], mb = script === 'BLEU-mb';
      const refs = mb ? [{ name: 'supervised SOTA', value: b.sota, color: C.red }, { name: 'XLM', value: b.xlm, color: C.purple }, { name: 'MASS', value: b.mass, color: C.gold }, { name: 'mBART', value: b.mbart, color: C.pink }] : [{ name: 'supervised SOTA (SacreBLEU)', value: r.sota, color: C.red }];
      sizeChart(box, r, { ymax: 50, refs: refs });
      const rows = (mb ? [{ label: 'supervised SOTA', value: b.sota, color: C.red }, { label: 'XLM (unsupervised)', value: b.xlm, color: C.purple }, { label: 'MASS (unsupervised)', value: b.mass, color: C.gold }, { label: 'mBART', value: b.mbart, color: C.pink }] : [{ label: 'supervised SOTA', value: r.sota, color: C.red }])
        .concat(SET.map(function (s) { return { label: 'GPT-3 175B ' + s.n, value: r[s.k][7], color: s.c }; }));
      U.hbars(bars, rows, { max: 50, ticks: [0, 10, 20, 30, 40, 50], labelW: 170 });
      let into = 0, out = 0; dirs.forEach(function (n) { const x = row(n, script).few[7]; if (/En$/.test(key(n))) into += x / 3; else out += x / 3; });
      let msg = 'GPT-3: Table H.1, K = ' + r.K + '. One example adds <b>' + d(r.one[7] - r.zero[7]) + '</b> BLEU to zero-shot here; 64 examples add <b>' + d(r.few[7] - r.one[7]) + '</b> more.';
      if (mb) { const best = Math.max(b.xlm, b.mass, b.mbart == null ? 0 : b.mbart); msg += ' Few-shot minus the best of XLM, MASS and mBART (Table 3.4): <b>' + d(r.few[7] - best) + '</b>.'; }
      else msg += ' The baselines of Table 3.4 were scored with multi-bleu, so they are not drawn against SacreBLEU numbers.';
      note.innerHTML = msg + ' Mean few-shot BLEU of the 175B model with this script, our calculation: into English ' + v(into) + ', out of English ' + v(out) + '.';
    }
    draw();
  };

  // ---------- Ch. 40: Winograd and common sense ----------
  W.resCommon = function (host) {
    Book.head(host, 'Winograd schemas and common-sense questions', 'Pick a dataset. Compare the gap between the three GPT-3 lines (how much the examples help) with the gap to the dashed SOTA line.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host), note = U.out(host);
    // Table 3.5 (Winograd, Winogrande) and Table 3.6 (PIQA, ARC, OpenBookQA): fine-tuned SOTA as printed in the main text.
    // §3.4: fine-tuned RoBERTa 79% and humans 94.0% on Winogrande. §3.5: fine-tuned RoBERTa 55.9% on ARC Challenge.
    // Table 3.6 prints PIQA as 80.5 / 80.5 / 82.8 (Table H.1 dev: 81.0 / 80.5 / 82.3, test server 82.8).
    const DS = [
      { name: 'Winograd', sota: 90.1, star: true, refs: [] },
      { name: 'Winogrande', sota: 84.6, refs: [{ name: 'humans', value: 94.0, color: C.purple }, { name: 'fine-tuned RoBERTa', value: 79, color: C.gold }] },
      { name: 'PIQA', sota: 79.4, star: true, main: [80.5, 80.5, 82.8], refs: [] },
      { name: 'ARC (Easy)', sota: 92.0, refs: [] },
      { name: 'ARC (Challenge)', sota: 78.5, refs: [{ name: 'fine-tuned RoBERTa', value: 55.9, color: C.gold }] },
      { name: 'OpenBookQA', sota: 87.2, refs: [] }
    ];
    let cur = DS[0].name;
    Book.select(ctr, 'dataset:', DS.map(function (x) { return { value: x.name, label: x.name + (x.star ? ' *' : '') }; }), cur, function (x) { cur = x; draw(); });
    function draw() {
      tab.innerHTML = '';
      const ds = DS.filter(function (x) { return x.name === cur; })[0] || DS[0], r = row(ds.name, 'acc');
      sizeChart(box, r, { ymax: 100, refs: [{ name: 'fine-tuned SOTA (main text)', value: ds.sota, color: C.red }].concat(ds.refs) });
      rowTable(tab, r);
      let msg = 'Table H.1, ' + r.split + ' set, K = ' + r.K + '. 175B: ' + v(r.zero[7]) + ' / ' + v(r.one[7]) + ' / ' + v(r.few[7]) + '. Few-shot minus zero-shot: <b>' + d(r.few[7] - r.zero[7]) + '</b>. Few-shot minus SOTA: <b>' + d((ds.main ? ds.main[2] : r.few[7]) - ds.sota) + '</b>.';
      if (r.sota !== ds.sota) msg += ' The paper prints two SOTA values for this dataset: ' + v(ds.sota) + ' in the main-text table and ' + v(r.sota) + ' in Table H.1. We draw the main-text one.';
      if (ds.main) msg += ' Table 3.6 prints ' + ds.main.map(v).join(' / ') + ' for the three settings; the chart shows the dev-set row of Table H.1, and ' + v(r.server) + ' is the few-shot score from the test server.';
      if (ds.star) msg += ' * The paper marks this result with an asterisk: part of the test data may have been in the training text.';
      note.innerHTML = msg;
    }
    draw();
  };

  // ---------- Ch. 41: reading comprehension ----------
  W.resRC = function (host) {
    Book.head(host, 'Reading comprehension: the gap to the best fine-tuned system', 'Each bar is the distance between the fine-tuned SOTA and GPT-3, so a short bar is good. Change the setting and the model size. Look at which dataset is nearly solved and which gaps hardly move.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host), note = U.out(host);
    const rows = [row('CoQA', 'f1'), row('DROP', 'f1'), row('Quac', 'f1'), row('SQuADv2', 'f1'), row('RACE-h', 'acc'), row('RACE-m', 'acc')];
    let set = 'few', i = 7;
    Book.select(ctr, 'setting:', SETOPT, set, function (x) { set = setOf(x).k; draw(); });
    Book.slider(ctr, 'model:', 0, 7, 1, i, function (x) { i = Math.max(0, Math.min(7, Math.round(x))); draw(); }, SIZEFMT);
    function draw() {
      tab.innerHTML = '';
      const g = rows.map(function (r) { return { r: r, gap: r.sota - r[set][i] }; }).sort(function (a, b) { return a.gap - b.gap; });
      U.hbars(box, g.map(function (x) { return { label: x.r.name + ' (' + (x.r.metric === 'f1' ? 'F1' : 'acc') + ')', value: Math.max(0, x.gap), color: x.gap < 10 ? C.green : x.gap < 30 ? C.orange : C.red, note: v(x.gap) + ' behind' }; }), { max: 90, ticks: [0, 20, 40, 60, 80], labelW: 130 });
      U.table(tab, ['dataset', 'fine-tuned SOTA', 'GPT-3 ' + GD.sizes[i] + ' ' + setOf(set).n, 'gap', 'K'], g.map(function (x) { return ['<b>' + x.r.name + '</b>', v(x.r.sota), v(x.r[set][i]), v(x.gap), String(x.r.K)]; }));
      note.innerHTML = 'SOTA and scores from Table H.1 (the 175B column equals Table 3.7); the gaps are our subtraction. Smallest gap: <b>' + g[0].r.name + '</b> (' + v(g[0].gap) + '). Largest: <b>' + g[g.length - 1].r.name + '</b> (' + v(g[g.length - 1].gap) + ').';
    }
    draw();
  };

  // ---------- Ch. 42: SuperGLUE and NLI ----------
  W.superglue = function (host) {
    Book.head(host, 'SuperGLUE: few-shot GPT-3 against fine-tuned BERT-Large and the SOTA', 'Three bars per score: GPT-3 with 32 examples in its context and no training, BERT-Large fine-tuned on the task, and the best fine-tuned system. The count below is computed live from the bars.');
    const ctr = el('div', { class: 'controls' }, host), leg = el('div', null, host), box = el('div', null, host), note = U.out(host);
    // Table 3.8 (test set), row "Fine-tuned BERT-Large". GPT-3 (few-shot, K = 32, test server) and SOTA are read from GD.H1.
    const BERT = { 'BoolQ|acc': 77.4, 'CB|acc': 83.6, 'CB|f1': 75.7, 'Copa|acc': 70.6, 'RTE|acc': 71.7, 'WiC|acc': 69.6, 'WSC|acc': 64.6, 'MultiRC|acc': 24.1, 'MultiRC|f1a': 70.0, 'ReCoRD|acc': 71.3, 'ReCoRD|f1': 72.0 }, BERTAVG = 69.0;
    const TASKS = ['BoolQ', 'CB', 'Copa', 'RTE', 'WiC', 'WSC', 'MultiRC', 'ReCoRD'];
    const win = {}; TASKS.forEach(function (t) { win[t] = GD.H1.filter(function (r) { return r.name === t; }).every(function (r) { return r.server > BERT[r.name + '|' + r.metric]; }); });
    let show = 'all';
    Book.select(ctr, 'show:', [{ value: 'all', label: 'all eight tasks' }, { value: 'win', label: 'tasks where GPT-3 beats BERT-Large' }, { value: 'lose', label: 'tasks where BERT-Large wins' }], show, function (x) { show = x; draw(); });
    U.legend(leg, [{ name: 'GPT-3 175B few-shot', color: C.green }, { name: 'fine-tuned BERT-Large', color: C.grey }, { name: 'fine-tuned SOTA', color: C.gold }]);
    function draw() {
      const rows = [];
      TASKS.forEach(function (t) {
        if (show === 'win' && !win[t] || show === 'lose' && win[t]) return;
        GD.H1.filter(function (r) { return r.name === t; }).forEach(function (r) {
          rows.push({ label: (t === 'Copa' ? 'COPA' : t) + ' ' + (MET[r.metric] || r.metric).replace(' (%)', ''), value: r.server, color: C.green, bold: true });
          rows.push({ label: 'BERT-Large', value: BERT[r.name + '|' + r.metric], color: C.grey });
          rows.push({ label: 'SOTA', value: r.sota, color: C.gold });
        });
      });
      U.hbars(box, rows, { max: 100, ticks: [0, 25, 50, 75, 100], labelW: 150, rowH: 19 });
      const n = TASKS.filter(function (t) { return win[t]; }), avg = row('SuperGLUE average');
      note.innerHTML = 'GPT-3 beats fine-tuned BERT-Large on <b>' + n.length + ' of ' + TASKS.length + '</b> tasks (' + n.map(function (t) { return t === 'Copa' ? 'COPA' : t; }).join(', ') + '), counting a task only if GPT-3 is ahead on every score of that task. Overall average: GPT-3 ' + v(avg.server) + ', BERT-Large ' + v(BERTAVG) + ', SOTA ' + v(avg.sota) + ' (Table 3.8, test set).';
    }
    draw();
  };

  W.sgShots = function (host) {
    Book.head(host, 'SuperGLUE score against the number of examples in the context', 'The curve is the 175B model’s dev-set score for K examples per task. Move the slider and find the smallest K at which GPT-3 passes the fine-tuned BERT-Large line.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    // Fig. 3.8, right panel: approximate values read off the figure (inventory.md). Reference lines also read off the figure.
    const PTS = [[0, 58], [1, 69], [2, 69], [3, 69], [4, 70], [8, 71.5], [16, 72.3], [32, 73.2]];
    const REF = [{ name: 'human', value: 89.8, color: C.purple }, { name: 'fine-tuned SOTA', value: 89, color: C.red }, { name: 'fine-tuned BERT++', value: 71.5, color: C.gold }, { name: 'fine-tuned BERT-Large', value: 69, color: C.grey }, { name: 'random guessing', value: 45.7, color: C.pink }];
    let i = 5;
    Book.slider(ctr, 'examples per task K:', 0, 7, 1, i, function (x) { i = Math.max(0, Math.min(7, Math.round(x))); draw(); }, function (x) { return String(PTS[Math.round(x)][0]); });
    function draw() {
      const series = [{ name: 'GPT-3 175B (approximate, read off the figure)', color: C.green, points: PTS.map(function (p, j) { return [j, p[1]]; }) }, { name: 'selected K', color: C.orange, points: [[i, PTS[i][1]]], marker: 'star' }]
        .concat(REF.map(function (f) { return { name: f.name + ' ≈ ' + v(f.value), color: f.color, dash: true, marker: 'none', points: [[0, f.value], [7, f.value]] }; }));
      U.lines(box, series, { xlabel: 'number of examples in the context, K (uneven steps)', ylabel: 'SuperGLUE score', ymin: 40, ymax: 95, xmin: 0, xmax: 7, xticks: IDX, xfmt: function (j) { return String(PTS[Math.round(j)][0]); }, height: 280 });
      const first = PTS.filter(function (p) { return p[1] > REF[3].value; })[0], avg = row('SuperGLUE average');
      note.innerHTML = '<b>K = ' + PTS[i][0] + '</b>: about ' + v(PTS[i][1]) + ' (approximate, read off the figure), which is ' + d(PTS[i][1] - REF[3].value) + ' against BERT-Large and ' + d(PTS[i][1] - REF[2].value) + ' against BERT++. Smallest K on the curve that is above the BERT-Large line: <b>' + (first ? first[0] : '–') + '</b>. Exact dev-set values exist for three points, in Table H.1: K = 0 → ' + v(avg.zero[7]) + ', K = 1 → ' + v(avg.one[7]) + ', K = 32 → ' + v(avg.few[7]) + '. All lines here are dev-set or read-off values; the test-set score is 71.8 (Table 3.8).';
    }
    draw();
  };

  W.nliChance = function (host) {
    Book.head(host, 'Natural language inference: most models sit at chance', 'Pick RTE or one of the three ANLI rounds. The pink dashed line is the score of guessing. Count how many of the 24 points clear it by a real margin.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host), note = U.out(host);
    // §3.8: "random (56%)" for RTE; about 33% for the three-way ANLI; Fig. 3.9: standard deviation 1.2% on ANLI R3 dev.
    const DS = [{ name: 'RTE', chance: 56, label: 'RTE (two answers)', what: 'the paper’s “random” level, 56%' }, { name: 'ANLI R1', chance: 33.3, label: 'ANLI round 1 (three answers)', what: 'one in three' }, { name: 'ANLI R2', chance: 33.3, label: 'ANLI round 2 (three answers)', what: 'one in three' }, { name: 'ANLI R3', chance: 33.3, label: 'ANLI round 3 (three answers)', what: 'one in three' }];
    let cur = 'ANLI R3';
    Book.select(ctr, 'dataset:', DS.map(function (x) { return { value: x.name, label: x.label }; }), cur, function (x) { cur = x; draw(); });
    function draw() {
      tab.innerHTML = '';
      const ds = DS.filter(function (x) { return x.name === cur; })[0] || DS[3], r = row(ds.name, 'acc'), margin = 3;
      sizeChart(box, r, { ymax: 100, refs: [{ name: 'fine-tuned SOTA', value: r.sota, color: C.red }, { name: 'chance', value: ds.chance, color: C.pink }] });
      rowTable(tab, r);
      const above = []; SET.forEach(function (s) { IDX.forEach(function (j) { if (r[s.k][j] > ds.chance + margin) above.push(GD.sizes[j] + ' ' + s.n + ' (' + v(r[s.k][j]) + ')'); }); });
      const closed = (r.few[7] - ds.chance) / (r.sota - ds.chance);
      note.innerHTML = 'Chance here: ' + ds.what + '. Points more than ' + margin + ' points above chance (our yardstick, about 2.5 times the 1.2-point standard deviation the paper estimates for ANLI R3): <b>' + above.length + ' of 24</b>' + (above.length ? ': ' + above.join(', ') : '') + '. The 175B few-shot score closes ' + U.pct(Math.max(0, closed)) + ' of the distance from chance to the SOTA of ' + v(r.sota) + ' (our calculation).';
    }
    draw();
  };

  // ---------- Ch. 43: arithmetic ----------
  W.arithLab = function (host) {
    Book.head(host, 'Arithmetic lab: build the prompt, answer it, compare with GPT-3', 'Pick one of the ten tasks and the number of worked examples K. The prompt is generated in the format of the released data files. Answer the last question yourself, then read GPT-3’s accuracy for this task at every model size.');
    const ctr = el('div', { class: 'controls' }, host), pbox = el('div', null, host), actr = el('div', { class: 'controls' }, host), fb = U.out(host), box = el('div', null, host), tab = el('div', null, host), note = U.out(host);
    // §3.9.1 and the files in openai/gpt-3 data/: "Q: What is 98 plus 45?\n\nA: 143". 1DC follows the data file and Fig. G.42: "(2 * 4) * 6".
    const T = [
      { id: '2D+', n: 100, op: 'plus', label: '2D+ two-digit addition' }, { id: '2D-', n: 100, op: 'minus', label: '2D− two-digit subtraction' },
      { id: '3D+', n: 1000, op: 'plus', label: '3D+ three-digit addition' }, { id: '3D-', n: 1000, op: 'minus', label: '3D− three-digit subtraction' },
      { id: '4D+', n: 10000, op: 'plus', label: '4D+ four-digit addition' }, { id: '4D-', n: 10000, op: 'minus', label: '4D− four-digit subtraction' },
      { id: '5D+', n: 100000, op: 'plus', label: '5D+ five-digit addition' }, { id: '5D-', n: 100000, op: 'minus', label: '5D− five-digit subtraction' },
      { id: '2Dx', n: 100, op: 'times', label: '2Dx two-digit multiplication' }, { id: '1DC', n: 10, op: 'comp', label: '1DC one-digit composite' }
    ];
    const ap = function (a, o, b) { return o === '+' || o === 'plus' ? a + b : o === '-' || o === 'minus' ? a - b : a * b; };
    function gen(r, t) {
      if (t.op === 'comp') { const O = ['+', '-', '*'], a = r.int(10), b = r.int(10), c = r.int(10), o1 = O[r.int(3)], o2 = O[r.int(3)]; return { q: '(' + a + ' ' + o1 + ' ' + b + ') ' + o2 + ' ' + c, a: ap(ap(a, o1, b), o2, c) }; }
      const a = r.int(t.n), b = r.int(t.n); return { q: a + ' ' + t.op + ' ' + b, a: ap(a, t.op, b), x: a, y: b };
    }
    function noCarry(a, b) { const s = String(a), u = String(b), L = Math.max(s.length, u.length); let o = ''; for (let k = 0; k < L; k++) o = String(((+s[s.length - 1 - k] || 0) + (+u[u.length - 1 - k] || 0)) % 10) + o; return o.replace(/^0+(?=\d)/, ''); }
    let task = '2D+', K = 3, seed = 1, test = null;
    Book.select(ctr, 'task:', T.map(function (t) { return { value: t.id, label: t.label }; }), task, function (x) { task = x; draw(); });
    Book.slider(ctr, 'examples K:', 0, 50, 1, K, function (x) { K = Math.max(0, Math.min(50, Math.round(x))); draw(); });
    Book.button(ctr, 'New problems ▸', function () { seed++; draw(); });
    const inp = el('input', { type: 'text', placeholder: 'your answer', style: 'flex:1;min-width:160px' }, actr);
    Book.button(actr, 'Check', check);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') check(); });
    function check() {
      const s = inp.value.trim();
      if (!/^-?\d{1,9}$/.test(s)) { fb.innerHTML = 'Type a whole number, for example 124 or -19, then press Check.'; return; }
      const t = T.filter(function (x) { return x.id === task; })[0] || T[0];
      let msg = +s === test.a ? '<b>Correct.</b> ' + U.esc(test.q) + ' = ' + test.a + '.' : '<b>Not quite.</b> You wrote ' + (+s) + '; ' + U.esc(test.q) + ' = ' + test.a + '. The paper counts an answer only if it is exactly right.';
      if (t.op === 'plus') { const nc = noCarry(test.x, test.y); if (nc !== String(test.a)) msg += ' Adding each column and forgetting every carry would give ' + nc + ': the kind of slip the paper reports for GPT-3 (our illustration).'; else msg += ' This sum needs no carry.'; }
      fb.innerHTML = msg;
    }
    function draw() {
      pbox.innerHTML = ''; tab.innerHTML = '';
      const t = T.filter(function (x) { return x.id === task; })[0] || T[0], r = rng(seed * 7919 + T.indexOf(t) * 101 + 13);
      test = gen(r, t); const ex = []; for (let k = 0; k < 50; k++) ex.push(gen(r, t));
      const pr = pre(pbox, ex.slice(0, K).map(function (e) { return 'Q: What is ' + e.q + '?\n\nA: ' + e.a; }).concat(['Q: What is ' + test.q + '?\n\nA:']).join('\n\n')); pr.scrollTop = pr.scrollHeight;
      fb.innerHTML = 'Type your answer for the last question and press Check. ' + (K === 0 ? 'K = 0 is the zero-shot setting.' : K === 1 ? 'K = 1 is the one-shot setting.' : 'The paper’s few-shot runs use K = 50.');
      const g = row(t.id, 'acc');
      sizeChart(box, g, { ymax: 100 }); rowTable(tab, g);
      let best = 0; SET.forEach(function (s) { for (let j = 0; j < 7; j++) if (g[s.k][j] > best) best = g[s.k][j]; });
      note.innerHTML = 'Problems come from a seeded generator of ours with the paper’s ranges (numbers drawn evenly from 0 to ' + U.int(t.n - 1) + '); they are not the 2,000 problems of the released file. Accuracy: Table H.1. 175B: ' + v(g.zero[7]) + ' / ' + v(g.one[7]) + ' / ' + v(g.few[7]) + ' %. Best score of any smaller model in any setting: ' + v(best) + ' %.';
    }
    draw();
  };

  // ---------- Ch. 44: word scrambling and SAT analogies ----------
  W.scrambleLab = function (host) {
    Book.head(host, 'Scramble a word five ways', 'Type a word of 5 to 14 letters. Real code applies the paper’s five transformations with a seeded random generator. Then pick a task to see how often each model size recovers the original word.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), msg = U.out(host), ctr2 = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    const inp = el('input', { type: 'text', value: 'inevitably', style: 'flex:1;min-width:160px', maxlength: 20 }, ctr);
    let seed = 8, task = 'Symbol Insertion';
    Book.button(ctr, 'Scramble again ▸', function () { seed++; draw(); });
    inp.addEventListener('input', draw);
    const NAMES = [['CL', 'Cycled Letters', 'cycle letters'], ['A1', 'Anagrams 1', 'anagram, first and last letter fixed'], ['A2', 'Anagrams 2', 'anagram, first two and last two fixed'], ['RI', 'Symbol Insertion', 'random insertion'], ['RW', 'Reversed Words', 'reversed word']];
    Book.select(ctr2, 'GPT-3 scores for:', NAMES.map(function (n) { return { value: n[1], label: n[0] + ': ' + n[2] }; }), task, function (x) { task = x; chart(); });
    function shuffleMid(w, keep, r) {
      const head = w.slice(0, keep), tail = w.slice(w.length - keep), mid = w.slice(keep, w.length - keep).split('');
      if (w.length < 2 * keep + 2) return w;
      for (let tries = 0; tries < 20; tries++) {
        for (let k = mid.length - 1; k > 0; k--) { const j = r.int(k + 1), t = mid[k]; mid[k] = mid[j]; mid[j] = t; }
        if (head + mid.join('') + tail !== w) break;
      }
      return head + mid.join('') + tail;
    }
    function draw() {
      out.innerHTML = '';
      const w = inp.value.trim().toLowerCase();
      if (!/^[a-z]{3,20}$/.test(w)) { msg.innerHTML = 'Type one word of 3 to 20 plain letters (a to z), for example <b>inevitably</b> or <b>succession</b>.'; return; }
      const r = rng(seed * 2654435 + w.length), k = 1 + r.int(w.length - 1), SYM = [' ', '.', '!', '/'];
      const res = [w.slice(k) + w.slice(0, k), shuffleMid(w, 1, r), shuffleMid(w, 2, r), w.split('').map(function (ch, j) { return j ? SYM[r.int(4)] + ch : ch; }).join(''), w.split('').reverse().join('')];
      const how = ['the first ' + k + ' letter' + (k > 1 ? 's' : '') + ' moved to the end', 'inner letters shuffled', 'letters 3 to ' + (w.length - 2) + ' shuffled', 'one of “ ”, “.”, “!”, “/” between every two letters', 'spelled backwards'];
      U.table(out, ['task', 'what the model sees', 'target', 'what was done'], NAMES.map(function (n, j) { return ['<b>' + n[0] + '</b>', '<code>' + U.esc(res[j]) + ' =</code>', '<code>' + U.esc(w) + '</code>', how[j] + (res[j] === w ? ' (nothing can move in this word)' : '')]; }));
      msg.innerHTML = 'Each line is preceded in the prompt by “Please unscramble the letters into a word, and write that word:” [Fig. G.19]. ' + (w.length < 5 || w.length > 14 ? 'The paper’s word list only has words of 5 to 14 letters.' : 'Could you undo each one without knowing the word in advance? CL, A1 and A2 can have more than one valid-looking answer.');
    }
    function chart() {
      const n = NAMES.filter(function (x) { return x[1] === task; })[0] || NAMES[3], g = row(n[1], 'acc');
      sizeChart(box, g, { ymax: 100 });
      note.innerHTML = '<b>' + n[0] + '</b>, Table H.1 (10,000 words, few-shot K = ' + g.K + '). 175B: ' + v(g.zero[7]) + ' / ' + v(g.one[7]) + ' / ' + v(g.few[7]) + ' %. Few-shot minus zero-shot: ' + d(g.few[7] - g.zero[7]) + ' points.';
    }
    draw(); chart();
  };

  W.satBars = function (host) {
    Book.head(host, 'SAT analogies: eight model sizes against the average applicant', 'One bar per model size for the chosen setting. The dashed line is the average college applicant, 57%; guessing among five options gives 20%. Green bars are above the applicant average.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    // §3.9.3: average score among college applicants 57%, random guessing 20%, 374 problems.
    const HUMAN = 57, CHANCE = 20, r = row('SAT Analogies', 'acc');
    let set = 'few';
    Book.select(ctr, 'setting:', SETOPT, set, function (x) { set = setOf(x).k; draw(); });
    function draw() {
      U.hbars(box, IDX.map(function (i) { const x = r[set][i]; return { label: 'GPT-3 ' + GD.sizes[i], value: x, color: x > HUMAN ? C.green : x > CHANCE ? C.blue : C.red, note: v(x) + ' %' }; }), { max: 80, ticks: [0, CHANCE, 40, 60, 80], tickFmt: function (t) { return t === CHANCE ? '20 (chance)' : String(t); }, ref: HUMAN, labelW: 120 });
      const above = IDX.filter(function (i) { return r[set][i] > HUMAN; }).map(function (i) { return GD.sizes[i]; });
      note.innerHTML = setOf(set).n + ', Table H.1 (K = ' + r.K + ' for few-shot). Sizes above the 57% applicant average: <b>' + (above.length ? above.join(', ') : 'none') + '</b>. 175B minus 13B: ' + d(r[set][7] - r[set][6]) + ' points. 175B few-shot minus zero-shot: ' + d(r.few[7] - r.zero[7]) + ' points (our subtractions).';
    }
    draw();
  };

  // ---------- Ch. 45: news articles ----------
  W.newsDetect = function (host) {
    Book.head(host, 'Can people tell? Detection accuracy against model size', 'Each dot is the mean accuracy of about 80 people at telling a model’s articles from real ones; the bar through it is the 95% confidence interval. 50% is coin-flipping. Switch between the two experiments and turn our fitted trend on and off.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host), note = U.out(host);
    // Table 3.11 (about 200 words): mean accuracy %, 95% CI low, high, t against control, p, "I don't know" %
    const T311 = [[76, 72, 80, '3.9', '2e-4', 4.9], [61, 58, 65, '10.3', '7e-21', 6.0], [68, 64, 72, '7.3', '3e-11', 8.7], [62, 59, 65, '10.7', '1e-19', 7.5], [62, 58, 65, '10.4', '5e-19', 7.1], [60, 56, 63, '11.2', '3e-21', 6.2], [55, 52, 58, '15.3', '1e-32', 7.1], [52, 49, 54, '16.9', '1e-34', 7.8]];
    const CTRL = { 200: [86, 83, 90, 3.6], 500: [88, 84, 91, 2.7] };
    // Table 3.12 (about 500 words): GPT-3 175B
    const T312 = [52, 48, 57, '12.7', '3.2e-23', 10.6];
    let exp = '200', fit = true;
    Book.select(ctr, 'experiment:', [{ value: '200', label: 'about 200 words (Table 3.11)' }, { value: '500', label: 'about 500 words (Table 3.12)' }], exp, function (x) { exp = x === '500' ? '500' : '200'; draw(); });
    const btn = Book.button(ctr, 'Hide our fit', function () { fit = !fit; btn.textContent = fit ? 'Hide our fit' : 'Show our fit'; draw(); });
    // least squares of ln(accuracy) on ln(parameters): accuracy = a * params^(-b)
    function fitPow() {
      let sx = 0, sy = 0, sxx = 0, sxy = 0; const n = T311.length;
      T311.forEach(function (t, i) { const x = Math.log(GD.params[i]), y = Math.log(t[0]); sx += x; sy += y; sxx += x * x; sxy += x * y; });
      const m = (n * sxy - sx * sy) / (n * sxx - sx * sx), c = (sy - m * sx) / n;
      return { a: Math.exp(c), b: -m, at: function (p) { return Math.exp(c) * Math.pow(p, m); } };
    }
    function draw() {
      box.innerHTML = ''; tab.innerHTML = '';
      const Wd = 640, H = 300, ml = 46, mr = 14, mt = 14, mb = 40, svg = U.svg(box, Wd, H, 480);
      const X = function (p) { return ml + (Math.log10(p) - 7.9) / (11.5 - 7.9) * (Wd - ml - mr); }, Y = function (a) { return H - mb - (a - 40) / 60 * (H - mt - mb); };
      [40, 50, 60, 70, 80, 90, 100].forEach(function (a) { S('line', { x1: ml, x2: Wd - mr, y1: Y(a), y2: Y(a), stroke: 'var(--line)' }, svg); U.text(svg, ml - 6, Y(a) + 4, a + '%', { a: 'end', s: 11 }); });
      [[1e8, '100M'], [1e9, '1B'], [1e10, '10B'], [1e11, '100B']].forEach(function (t) { S('line', { x1: X(t[0]), x2: X(t[0]), y1: H - mb, y2: H - mb + 4, stroke: 'var(--muted)' }, svg); U.text(svg, X(t[0]), H - mb + 16, t[1], { s: 11 }); });
      S('line', { x1: ml, x2: Wd - mr, y1: H - mb, y2: H - mb, stroke: 'var(--muted)' }, svg);
      U.text(svg, (Wd + ml) / 2, H - 6, 'model size (parameters, log scale)');
      const c = CTRL[exp];
      S('rect', { x: ml, y: Y(c[2]), width: Wd - ml - mr, height: Y(c[1]) - Y(c[2]), fill: U.rgba(C.grey, 0.16) }, svg);
      S('line', { x1: ml, x2: Wd - mr, y1: Y(c[0]), y2: Y(c[0]), stroke: C.grey, 'stroke-dasharray': '5 4', 'stroke-width': 1.6 }, svg);
      U.text(svg, Wd - mr - 4, Y(c[0]) - 5, 'control model ' + c[0] + '% (band: its 95% interval)', { a: 'end', s: 11 });
      S('line', { x1: ml, x2: Wd - mr, y1: Y(50), y2: Y(50), stroke: C.pink, 'stroke-dasharray': '5 4', 'stroke-width': 1.6 }, svg);
      U.text(svg, ml + 6, Y(50) + 14, 'chance 50%', { a: 'start', s: 11 });
      const pts = exp === '200' ? T311.map(function (t, i) { return { p: GD.params[i], t: t, n: GD.sizes[i] }; }) : [{ p: GD.params[7], t: T312, n: GD.sizes[7] }];
      const f = fitPow();
      if (fit && exp === '200') {
        const q = []; for (let k = 0; k <= 40; k++) { const p = Math.pow(10, 8 + k * 3.4 / 40); q.push(X(p) + ',' + Y(Math.max(40, Math.min(100, f.at(p))))); }
        S('polyline', { points: q.join(' '), fill: 'none', stroke: C.orange, 'stroke-width': 2 }, svg);
        U.text(svg, X(3e8), Y(f.at(3e8)) - 8, 'our fit', { a: 'start', s: 11.5, c: C.orange, b: true });
      }
      pts.forEach(function (o) {
        S('line', { x1: X(o.p), x2: X(o.p), y1: Y(o.t[1]), y2: Y(o.t[2]), stroke: C.blue, 'stroke-width': 2 }, svg);
        [o.t[1], o.t[2]].forEach(function (e) { S('line', { x1: X(o.p) - 5, x2: X(o.p) + 5, y1: Y(e), y2: Y(e), stroke: C.blue, 'stroke-width': 2 }, svg); });
        S('circle', { cx: X(o.p), cy: Y(o.t[0]), r: 4.2, fill: C.blue, stroke: 'var(--panel)', 'stroke-width': 1.2 }, svg);
      });
      U.table(tab, ['model', 'mean accuracy', '95% interval', 't against control', 'p-value', '“I don’t know”'], [['<b>Control</b> (160M, deliberately bad)', c[0] + '%', c[1] + '%–' + c[2] + '%', '–', '–', c[3] + '%']].concat(pts.map(function (o) { return ['<b>GPT-3 ' + o.n + '</b>', o.t[0] + '%', o.t[1] + '%–' + o.t[2] + '%', o.t[3], o.t[4], o.t[5] + '%']; })));
      const inside = pts.filter(function (o) { return o.t[1] <= 50 && o.t[2] >= 50; }).map(function (o) { return o.n; });
      let m = 'Models whose 95% interval contains 50%: <b>' + (inside.length ? inside.join(', ') : 'none') + '</b>.';
      if (exp === '200') m += ' Our fit (least squares on the logarithms of the eight means; the paper also fits a power law but prints no coefficients): accuracy ≈ ' + v(f.a) + ' × parameters<sup>−' + f.b.toFixed(3) + '</sup>, which gives ' + v(f.at(GD.params[0])) + '% at 125M and ' + v(f.at(GD.params[7])) + '% at 175B. Each tenfold increase in size multiplies the fitted accuracy by ' + Math.pow(10, -f.b).toFixed(3) + '.';
      else m += ' With articles more than twice as long, the 175B model still scores ' + T312[0] + '%, the same mean as with short articles (' + T311[7][0] + '%), and the control model is caught ' + c[0] + '% of the time. This experiment tested only these two models, so there is no trend to fit.';
      note.innerHTML = m;
    }
    draw();
  };

  // ---------- Ch. 46: novel words and grammar ----------
  W.promptGallery = function (host) {
    Book.head(host, 'Two of the paper’s prompts: who wrote which line', 'Plain boxes were written by people (task framing, definitions, the first worked example). Coloured boxes were produced by GPT-3. For the new-word task, move the slider to choose which word is being asked and count the examples the model has seen by then.');
    const ctr = el('div', { class: 'controls' }, host), sl = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    // Fig. 3.16 (six invented words; three quoted here) and Fig. 3.17 (eleven sentence pairs; three quoted here). Who wrote what follows the boldface of the figures.
    const NW = [
      { w: 'whatpu', def: 'A "whatpu" is a small, furry animal native to Tanzania. An example of a sentence that uses the word whatpu is:', s: 'We were traveling in Africa and we saw these very cute whatpus.', human: true },
      { w: 'farduddle', def: 'To do a "farduddle" means to jump up and down really fast. An example of a sentence that uses the word farduddle is:', s: 'One day when I was playing tag with my little sister, she got really excited and she started doing these crazy farduddles.' },
      { w: 'yalubalu' }, { w: 'Burringo' }, { w: 'Gigamuru' },
      { w: 'screeg', def: 'To "screeg" something is to swing a sword at it. An example of a sentence that uses the word screeg is:', s: 'We screeghed at each other for several minutes and then we went outside and ate ice cream.' }
    ];
    const GR = [
      { i: 'I eated the purple berries.', o: 'I ate the purple berries.', human: true }, { skip: 2, human: true }, { skip: 2 },
      { i: 'The patient was died.', o: 'The patient died.' }, { skip: 2 },
      { i: 'Mary arranged for, in St. Louis, John to rent a house cheap.', o: 'Mary arranged for John to rent a house in St. Louis.' }, { skip: 2 }
    ];
    let which = 'nw', upto = 2;
    Book.select(ctr, 'prompt:', [{ value: 'nw', label: 'Using a new word (Fig. 3.16)' }, { value: 'gr', label: 'Correcting English grammar (Fig. 3.17)' }], which, function (x) { which = x === 'gr' ? 'gr' : 'nw'; draw(); });
    U.legend(ctr, [{ name: 'written by a person', color: C.grey }, { name: 'produced by GPT-3', color: C.green }]);
    Book.slider(sl, 'word being asked:', 2, 6, 1, upto, function (x) { upto = Math.max(2, Math.min(6, Math.round(x))); draw(); }, function (x) { return x + ' of 6 (' + NW[Math.round(x) - 1].w + ')'; });
    const line = function (text, gpt, faint) { el('div', { text: text, style: 'font:13px/1.45 var(--font-mono);border:1px solid ' + (gpt ? C.green : 'var(--line)') + ';border-left-width:4px;border-radius:6px;padding:6px 9px;margin:4px 0;background:' + (gpt ? U.rgba(C.green, 0.13) : 'var(--panel)') + (faint ? ';color:var(--muted);font-style:italic' : '') }, box); };
    function draw() {
      box.innerHTML = ''; sl.style.display = which === 'nw' ? '' : 'none';
      if (which === 'nw') {
        NW.slice(0, upto).forEach(function (x, j) {
          if (!x.def) { line('[definition of “' + x.w + '”, written by a person: see Fig. 3.16]', false, true); line('[GPT-3’s sentence using “' + x.w + '”: see Fig. 3.16]', true, true); return; }
          line(x.def, false); line(x.s, !x.human);
        });
        note.innerHTML = 'When GPT-3 is asked about word ' + upto + ' (“' + NW[upto - 1].w + '”), its context holds <b>' + (upto - 1) + '</b> earlier example' + (upto > 2 ? 's' : '') + ' of the task: 1 with a sentence written by a person and ' + (upto - 2) + ' with a sentence GPT-3 wrote itself a moment earlier. It has seen the new word’s definition exactly once. Quoted from Fig. 3.16; the count is ours.';
      } else {
        let h = 0, g = 0;
        GR.forEach(function (x) {
          if (x.skip) { if (x.human) h += x.skip; else g += x.skip; line('[' + x.skip + ' more pairs, ' + (x.human ? 'both lines written by a person' : 'corrections by GPT-3') + ': see Fig. 3.17]', !x.human, true); return; }
          if (x.human) h++; else g++;
          line('Poor English input: ' + x.i, false); line('Good English output: ' + x.o, !x.human);
        });
        note.innerHTML = 'Our count from the boldface of Fig. 3.17: <b>' + h + '</b> corrections written by people at the start, then <b>' + g + '</b> by GPT-3 (' + (h + g) + ' pairs in all). The text of §3.9.6 says one human correction and five more by the model, so text and figure disagree. In the last pair shown, GPT-3 fixes the word order and also drops the word “cheap”, which changes the meaning; the paper points this out itself.';
      }
    }
    draw();
  };

  // ---------- Ch. 47: the whole picture ----------
  W.h1Explorer = function (host) {
    Book.head(host, 'Table H.1 explorer: every task, every setting, every size', 'Pick any of the 63 rows of the paper’s full results table. The chart shows the score against model size for the three settings, with the SOTA line where the paper gives one.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host), note = U.out(host);
    let cur = GD.H1.indexOf(row('TriviaQA', 'acc')); if (cur < 0) cur = 0;
    Book.select(ctr, 'row:', GD.H1.map(function (r, i) { return { value: i, label: r.name + ' · ' + r.metric }; }), cur, function (x) { cur = Math.max(0, Math.min(GD.H1.length - 1, Math.round(+x) || 0)); draw(); });
    function draw() {
      tab.innerHTML = '';
      const r = GD.H1[cur], ppl = r.metric === 'ppl', bleu = r.metric.indexOf('BLEU') === 0;
      let hi = r.sota || 0; SET.forEach(function (s) { r[s.k].forEach(function (x) { if (x > hi) hi = x; }); });
      sizeChart(box, r, { refs: [{ name: 'SOTA', value: r.sota, color: C.red }], ymax: ppl ? 30 : bleu ? 50 : hi > 30 ? 100 : Math.max(1, Math.ceil(hi * 1.15)) });
      rowTable(tab, r);
      const best = SET.slice().sort(function (a, b) { return ppl ? r[a.k][7] - r[b.k][7] : r[b.k][7] - r[a.k][7]; })[0];
      let rises = 0; SET.forEach(function (s) { for (let j = 1; j < 8; j++) if (ppl ? r[s.k][j] < r[s.k][j - 1] : r[s.k][j] > r[s.k][j - 1]) rises++; });
      note.innerHTML = '<b>' + r.name + '</b>, ' + (MET[r.metric] || r.metric) + ', ' + (r.split === 'n/a' ? 'synthetic task' : r.split + ' set') + (r.K != null ? ', few-shot K = ' + r.K : '') + '. SOTA in the table: ' + v(r.sota) + '. Best 175B setting: ' + best.n + ' (' + v(r[best.k][7]) + ').' + (r.server != null ? ' Few-shot 175B on the test server: ' + v(r.server) + '.' : '') + ' Steps from one size to the next that improve the score: ' + rises + ' of 21 (counted live).' + (ppl ? ' Perplexity: lower is better; values above 30 are clipped.' : '');
    }
    draw();
  };

  W.fig13 = function (host) {
    Book.head(host, 'The aggregate curve, recomputed from Table H.1', 'Lines: the mean score over the accuracy rows of Table H.1 for each model size and setting, computed in your browser. Stars: the end points of the paper’s Fig. 1.3, read off the figure. Then change which rows go into the mean.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host), note = U.out(host);
    // Fig. 1.3, approximate values read off the figure (inventory.md): smallest and largest model
    const FIG = { zero: [23, 43], one: [25, 51], few: [25, 58] };
    const ACC = GD.H1.filter(function (r) { return r.metric === 'acc'; });
    const G = { all: { label: 'all accuracy rows', f: function () { return true; } }, std: { label: 'standard benchmarks only', f: function (r) { return r.split !== 'n/a'; } }, syn: { label: 'synthetic tasks only', f: function (r) { return r.split === 'n/a'; } } };
    let grp = 'all';
    Book.select(ctr, 'rows in the mean:', Object.keys(G).map(function (k) { return { value: k, label: G[k].label + ' (' + ACC.filter(G[k].f).length + ')' }; }), grp, function (x) { grp = G[x] ? x : 'all'; draw(); });
    function draw() {
      tab.innerHTML = '';
      const rows = ACC.filter(G[grp].f), mean = {};
      SET.forEach(function (s) { mean[s.k] = IDX.map(function (i) { return rows.reduce(function (a, r) { return a + r[s.k][i]; }, 0) / Math.max(1, rows.length); }); });
      const series = SET.map(function (s) { return { name: s.n + ' (our recomputation)', color: s.c, points: IDX.map(function (i) { return [i, mean[s.k][i]]; }) }; });
      if (grp === 'all') SET.forEach(function (s) { series.push({ name: s.k === 'zero' ? 'stars: end points of Fig. 1.3 (approximate, read off)' : '', color: s.c, marker: 'star', noline: true, points: [[0, FIG[s.k][0]], [7, FIG[s.k][1]]] }); });
      U.lines(box, series, { xlabel: 'model size (parameters)', ylabel: 'mean accuracy (%)', ymin: 0, ymax: 80, xmin: 0, xmax: 7, xticks: IDX, xfmt: SIZEFMT, height: 290 });
      U.table(tab, ['setting'].concat(GD.sizes), SET.map(function (s) { return ['<b>' + s.n + '</b>'].concat(mean[s.k].map(function (x) { return x.toFixed(1); })); }));
      const lo = rows.slice().sort(function (a, b) { return a.few[7] - b.few[7]; })[0], hi = rows.slice().sort(function (a, b) { return b.few[7] - a.few[7]; })[0];
      note.innerHTML = 'Our recomputation, not the paper’s exact set of 42 benchmarks: Table H.1 has ' + ACC.length + ' rows with the metric “acc”, and the mean here uses <b>' + rows.length + '</b> of them. Gap between few-shot and zero-shot: ' + d(mean.few[0] - mean.zero[0]) + ' points at Small, <b>' + d(mean.few[7] - mean.zero[7]) + '</b> at 175B. What the mean hides: at 175B few-shot, the rows inside it range from ' + v(lo.few[7]) + ' (' + lo.name + ') to ' + v(hi.few[7]) + ' (' + hi.name + ').';
    }
    draw();
  };
})();
