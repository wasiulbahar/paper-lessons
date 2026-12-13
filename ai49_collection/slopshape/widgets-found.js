/* Part I widgets, and the helpers every widget file uses (window.SS): the toy world built once in the page,
   post rendering with tell words marked, move chips. Every widget computes from the toy world (slopworld.js, ml.js,
   exp.js), the stored toy study (toy-results.js, TR) or the paper's numbers (paper-data.js, PD). */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU;
  const SS = window.SS = {};
  SS.NAMES = ['Human', 'Model A', 'Model B', 'Model C', 'Model D', 'Model E'];
  SS.COL = ['#2c7a6b', '#c0392b', '#dd7a1f', '#6b46c1', '#2b6cb0', '#b7791f'];
  let world = null;
  SS.world = function () { if (!world) { const Wd = EX.world({}); const S = EX.split(Wd); world = { W: Wd, S: S, rows: EX.posts(Wd, S) }; } return world; };
  SS.words = function (t) { return t.split(/\s+/).filter(Boolean).length; };
  SS.postHTML = function (text) {
    let h = U.esc(text);
    SW.TELL.forEach(function (w) { h = h.replace(new RegExp('\\b(' + w.replace('-', '\\-') + ')\\b', 'gi'), '<span class="tell">$1</span>'); });
    return h;
  };
  SS.tells = function (text) { const t = text.toLowerCase(); let c = 0; SW.TELL.forEach(function (w) { c += t.split(w).length - 1; }); return c; };
  SS.moves = function (s) {
    const m = ['open: ' + s.open]; if (s.thesis) m.push('thesis'); if (s.roadmap) m.push('roadmap');
    s.units.forEach(function (u) { m.push(u); }); m.push('close: ' + s.close); m.push('voice: ' + s.voice); if (s.form !== 'regular') m.push('form: ' + s.form);
    return m;
  };
  SS.chips = function (parent, s, human) { const d = el('div', { class: 'moves' }, parent); SS.moves(s).forEach(function (m) { el('span', { class: human ? 'h' : '', text: m }, d); }); return d; };
  SS.grams = function (t, n) { const w = t.toLowerCase().replace(/[^a-z0-9’' ]+/g, ' ').split(/\s+/).filter(Boolean), g = new Set(); for (let i = 0; i + n <= w.length; i++) g.add(w.slice(i, i + n).join(' ')); return g; };
  SS.survive = function (a, b, n) { const A = SS.grams(a, n), B = SS.grams(b, n); let s = 0; A.forEach(function (g) { if (B.has(g)) s++; }); return A.size ? s / A.size : 0; };
  SS.ansText = function (v) { return Array.isArray(v) ? (v.length ? v.join(', ') : '(none)') : String(v); };
  SS.STRUCT = function () { return SW.FEATURES.filter(function (f) { return !f.style && !f.note; }); };

  /* ---------- hero: who wrote it? ---------- */
  W.heroDemo = function (host) {
    Book.head(host, 'Who wrote it?', 'A post from the toy world: a person (pre-2022) or one of five toy AI models writing from the same brief. Guess, then see its moves and its stock phrases. The toy is made up; Part III explains it.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    let cur = null, n = 0, right = 0, shown = false; const r = SW.rng(Date.now() % 100000);
    function next() { const w = SS.world(), x = w.rows[Math.floor(r() * w.rows.length)]; cur = x; shown = false; draw(); }
    function guess(ai) { if (shown) return; shown = true; n++; if ((cur.ai === 1) === ai) right++; draw(); }
    Book.button(ctr, 'Human', function () { guess(false); }); Book.button(ctr, 'AI', function () { guess(true); }); Book.button(ctr, 'Next post', next);
    function draw() {
      box.innerHTML = '';
      el('div', { class: 'post', html: shown ? SS.postHTML(cur.post.text) : U.esc(cur.post.text) }, box);
      if (shown) { SS.chips(box, cur.post.s, !cur.ai);
        note.innerHTML = '<b class="' + ((cur.ai === 1) ? 'bad' : 'ok') + '">' + SS.NAMES[cur.src] + '</b>. Stock phrases marked: ' + SS.tells(cur.post.text) + '; ' + SS.words(cur.post.text) + ' words. Your score: ' + right + ' of ' + n + '. Word clues are easy here; Part I asks what is left when the words are rewritten.';
      } else note.innerHTML = 'Your score so far: ' + right + ' of ' + n + '.';
    }
    next();
  };

  /* ---------- the idea: same brief, different build ---------- */
  W.ideaPair = function (host) {
    Book.head(host, 'Same brief, two builds', 'A human post and one toy AI mirror written from its brief. Below them, the answers to six structural questions, computed from the posts’ moves. Change the prompt or the model.');
    const ctr = el('div', { class: 'controls' }, host), grid = el('div', { class: 'cols2' }, host), tab = el('div', null, host), note = U.note(host, '');
    let p = 0, m = 1;
    Book.slider(ctr, 'prompt', 0, 359, 1, p, function (v) { p = v; draw(); }, function (v) { return '#' + v; });
    Book.select(ctr, 'mirror by', [1, 2, 3, 4, 5].map(function (k) { return { value: k, label: SS.NAMES[k] }; }), m, function (v) { m = +v; draw(); });
    const Q = ['thesis_first', 'roadmap', 'closing', 'dated_past', 'participation', 'length_class'];
    function draw() {
      const pr = SS.world().W.prompts[p], h = pr.posts[0], a = pr.posts[m]; grid.innerHTML = ''; tab.innerHTML = '';
      [[h, 'Human'], [a, SS.NAMES[m]]].forEach(function (z, i) { const c = el('div', null, grid); el('b', { text: z[1] }, c); el('div', { class: 'post', html: SS.postHTML(z[0].text) }, c); SS.chips(c, z[0].s, i === 0); });
      let diff = 0;
      U.table(tab, ['question', 'human', SS.NAMES[m]], Q.map(function (id) { const f = SW.FEATURES.filter(function (x) { return x.id === id; })[0], va = f.get(h.s, h.text), vb = f.get(a.s, a.text); if (va !== vb) diff++; return { cls: va !== vb ? 'hi' : '', cells: [f.q, va, vb] }; }));
      note.innerHTML = 'The two posts differ on <b>' + diff + ' of 6</b> questions (highlighted). Across the whole toy world, the answers alone separate human from AI posts with the toy macro-F1 of Part III.';
    }
    draw();
  };

  /* ---------- the context numbers ---------- */
  W.slopNumbers = function (host) {
    Book.head(host, 'The numbers behind the motivation', 'Figures the paper quotes from earlier studies (§1, §2). Pick a group.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    const C = PD.context, G = [
      { label: 'Share of LLM-assisted or AI-generated text', rows: [['New US newspaper articles', C.news, '≈ ' + C.news + '%'], ['Corporate press releases', C.press, 'up to ' + C.press + '%'], ['New English Wikipedia articles', C.wikiNew, '> ' + C.wikiNew + '%']], max: 30,
        note: 'Academic estimates. Industry analyses quoted in §1 put the share of newly published web articles that are primarily AI-written at roughly half.' },
      { label: 'Effects of AI search', rows: [['Lift in AI-answer visibility from GEO edits', C.geo, 'up to ' + C.geo + '%'], ['Top-5 overlap with classic rankings (low end)', C.overlap[0], C.overlap[0] + '%'], ['Top-5 overlap (high end)', C.overlap[1], C.overlap[1] + '%'], ['Traffic lost by some Wikipedia articles', C.wiki, '≈ −' + C.wiki + '%']], max: 50,
        note: 'Aggarwal et al. 2024; Chen et al. 2025; Khosravi and Yoganarasimhan 2026, as quoted in §2.' },
      { label: 'Word detectors under paraphrase', rows: [['DetectGPT, original text', C.detectgpt[0], C.detectgpt[0] + '%'], ['DetectGPT, paraphrased', C.detectgpt[1], C.detectgpt[1] + '%'], ['Trained classifiers on AI-paraphrased text (as low as)', C.paraphrased, C.paraphrased + '%']], max: 80,
        note: 'Detection at 1% false positives (Krishna et al. 2023) and accuracy (Weber-Wulff et al. 2023), as quoted in §2. DetectGPT keeps ' + U.pct(C.detectgpt[1] / C.detectgpt[0]) + ' of its detection rate.' }];
    let g = 0; Book.select(ctr, 'group', G.map(function (x, i) { return { value: i, label: x.label }; }), g, function (v) { g = +v; draw(); });
    function draw() { U.hbars(out, G[g].rows.map(function (r) { return { label: r[0], value: r[1], text: r[2] }; }), { lw: 330, max: G[g].max }); note.innerHTML = G[g].note; }
    draw();
  };

  /* ---------- a one-feature classifier ---------- */
  W.lengthRule = function (host) {
    Book.head(host, 'A one-feature classifier', 'Rule: “more than t words means AI”, on the toy posts. Move t; the counts are for the toy test companies. “Fit” picks the t with the best macro-F1 on the training companies.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = el('div', null, host), note = U.note(host, '');
    const w = SS.world(), rows = w.rows.map(function (x) { return { n: SS.words(x.post.text), ai: x.ai, split: x.split }; });
    let t = 100;
    const sl = Book.slider(ctr, 't', 40, 200, 1, t, function (v) { t = v; draw(); });
    Book.button(ctr, 'Fit t on training companies', function () { let best = -1, bt = t; for (let c = 40; c <= 200; c++) { const f = score(c, 'train').f1; if (f > best) { best = f; bt = c; } } t = bt; sl.value = t; sl.dispatchEvent(new Event('input')); });
    function score(c, sp) { const z = rows.filter(function (r) { return r.split === sp; }); const y = z.map(function (r) { return r.ai; }), p = z.map(function (r) { return r.n > c ? 1 : 0; }); const cm = ML.confusion(y, p, 2); return { cm: cm, acc: ML.accuracy(y, p), f1: ML.macroF1(y, p) }; }
    function hist(src) { const h = []; for (let b = 40; b <= 200; b += 10) h.push([b + 5, rows.filter(function (r) { return r.ai === src && r.n >= b && r.n < b + 10; }).length]); return h; }
    function draw() {
      const s = score(t, 'test'), cm = s.cm;
      U.lines(chart, [{ name: 'human posts', color: SS.COL[0], points: hist(0) }, { name: 'AI posts (÷5)', color: SS.COL[1], points: hist(1).map(function (p) { return [p[0], p[1] / 5]; }) }, { name: 'threshold t', color: 'var(--muted)', dash: true, points: [[t, 0], [t, 120]] }], { xlabel: 'words in the post', ylabel: 'posts', xmin: 40, xmax: 200, ymin: 0, ymax: 120 });
      out.innerHTML = ''; U.table(out, ['', 'called human', 'called AI'], [['human post', 'TN ' + cm[0][0], 'FP ' + cm[0][1]], ['AI post', 'FN ' + cm[1][0], 'TP ' + cm[1][1]]]);
      note.innerHTML = 'Toy test set: accuracy <b>' + U.pct(s.acc, 1) + '</b>, macro-F1 <b>' + U.f(100 * s.f1, 1) + '</b>. The paper’s length-only logistic regression reaches 45.5 macro-F1 on its real posts (App F); the toy’s AI posts differ more in length than the paper’s do.';
    }
    draw();
  };

  /* ---------- accuracy vs macro-F1 ---------- */
  W.f1Calc = function (host) {
    Book.head(host, 'Accuracy against macro-F1', 'A test set of 1,740 posts with the paper’s mix (5 AI posts per human one). Set how many AI posts the classifier finds and how many human posts it wrongly calls AI.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), bars = el('div', null, host), note = U.note(host, '');
    let rec = .95, fpr = .05; const NH = 290, NA = 1450;
    const s1 = Book.slider(ctr, 'AI posts found (recall)', 0, 1, .01, rec, function (v) { rec = v; draw(); }, U.pct);
    const s2 = Book.slider(ctr, 'human posts called AI', 0, 1, .01, fpr, function (v) { fpr = v; draw(); }, U.pct);
    Book.button(ctr, 'Call everything AI', function () { s1.value = 1; s2.value = 1; rec = 1; fpr = 1; s1.dispatchEvent(new Event('input')); s2.dispatchEvent(new Event('input')); });
    function draw() {
      const TP = Math.round(rec * NA), FN = NA - TP, FP = Math.round(fpr * NH), TN = NH - FP;
      const fA = TP ? 2 * TP / (2 * TP + FP + FN) : 0, fH = TN ? 2 * TN / (2 * TN + FN + FP) : 0, acc = (TP + TN) / (NA + NH);
      out.innerHTML = ''; U.table(out, ['', 'called human', 'called AI'], [['290 human posts', 'TN ' + TN, 'FP ' + FP], ['1,450 AI posts', 'FN ' + FN, 'TP ' + TP]]);
      U.hbars(bars, [{ label: 'accuracy', value: 100 * acc, text: U.f(100 * acc, 1) }, { label: 'F1, AI class', value: 100 * fA, text: U.f(100 * fA, 1) }, { label: 'F1, human class', value: 100 * fH, text: U.f(100 * fH, 1) }, { label: 'macro-F1', value: 100 * (fA + fH) / 2, text: U.f(50 * (fA + fH), 1), bold: true }], { max: 100, lw: 130 });
      note.innerHTML = fpr === 1 && rec === 1 ? 'The all-AI guess: 83.3% accuracy and macro-F1 45.5, the numbers of §5.1.' : 'Macro-F1 drops as soon as either class is handled badly; accuracy hardly notices the 290 human posts.';
    }
    draw();
  };

  /* ---------- TF-IDF on the toy ---------- */
  W.tfidfDemo = function (host) {
    Book.head(host, 'What a TF-IDF detector sees', 'TF-IDF over unigrams and bigrams of the toy training posts (400 most common terms). The lists show the terms whose average weight differs most between AI and human posts. “Train” fits boosted trees on these 400 columns.');
    const ctr = el('div', { class: 'controls' }, host), grid = el('div', { class: 'cols2' }, host), note = U.note(host, '');
    const w = SS.world(), texts = w.rows.map(function (x) { return x.post.text; }), fit = w.rows.map(function (x) { return x.split !== 'test'; });
    const T = EX.tfidf(texts, fit, 400), d = T.vocab.map(function (v, j) { let a = 0, h = 0, na = 0, nh = 0; w.rows.forEach(function (x, i) { if (!fit[i]) return; if (x.ai) { a += T.X[i][j]; na++; } else { h += T.X[i][j]; nh++; } }); return { v: v, d: a / na - h / nh }; });
    d.sort(function (a, b) { return b.d - a.d; });
    [['AI-leaning terms', d.slice(0, 10)], ['human-leaning terms', d.slice(-10).reverse()]].forEach(function (z, i) { const c = el('div', null, grid); el('b', { text: z[0] }, c); const o = el('div', null, c); U.hbars(o, z[1].map(function (t) { return { label: t.v, value: Math.abs(t.d), text: U.f(t.d, 3), color: i ? SS.COL[0] : SS.COL[1] }; }), { lw: 150, width: 420 }); });
    Book.button(ctr, 'Train a TF-IDF detector on the toy', function () {
      note.textContent = 'training…';
      setTimeout(function () {
        const tr = w.rows.map(function (x) { return x.split === 'train'; }), y = w.rows.map(function (x) { return x.ai; });
        const m = ML.fitGBDT(T.X.filter(function (_, i) { return tr[i]; }), y.filter(function (_, i) { return tr[i]; }), { trees: 30, depth: 3 });
        const te = w.rows.map(function (_, i) { return i; }).filter(function (i) { return w.rows[i].split === 'test'; });
        note.innerHTML = 'Toy test macro-F1 of the TF-IDF detector: <b>' + U.f(100 * ML.macroF1(te.map(function (i) { return y[i]; }), te.map(function (i) { return ML.predict(m, T.X[i]); })), 1) + '</b> (30 trees of depth 3). On the paper’s posts TF-IDF + XGBoost reaches 99.3 (Table 3).';
      }, 30);
    });
    note.innerHTML = 'Differences in average TF-IDF weight (AI minus human), toy training posts. The stock phrases and the markdown marks (“##”) are what the detector can use.';
  };

  /* ---------- a rewording attack ---------- */
  W.rewordDemo = function (host) {
    Book.head(host, 'Reword a post', 'A toy AI post and its rewording: the same moves, rendered again from a plain phrase pool with no stock phrases. Counted: 5-word sequences that survive, stock phrases, and whether the moves changed.');
    const ctr = el('div', { class: 'controls' }, host), grid = el('div', { class: 'cols2' }, host), note = U.note(host, '');
    let p = 7, m = 1, seed = 1;
    Book.slider(ctr, 'prompt', 0, 359, 1, p, function (v) { p = v; draw(); }, function (v) { return '#' + v; });
    Book.select(ctr, 'model', [1, 2, 3, 4, 5].map(function (k) { return { value: k, label: SS.NAMES[k] }; }), m, function (v) { m = +v; draw(); });
    Book.button(ctr, 'Reword again', function () { seed++; draw(); });
    function draw() {
      const a = SS.world().W.prompts[p].posts[m], b = SW.reword(SW.rng(seed * 31 + p), a); grid.innerHTML = '';
      [[a, 'Original (' + SS.NAMES[m] + ')'], [b, 'Reworded']].forEach(function (z) { const c = el('div', null, grid); el('b', { text: z[1] }, c); el('div', { class: 'post', html: SS.postHTML(z[0].text) }, c); SS.chips(c, z[0].s); });
      note.innerHTML = '5-word sequences of the original still in the rewording: <b>' + U.pct(SS.survive(a.text, b.text, 5), 1) + '</b>. Stock phrases: ' + SS.tells(a.text) + ' → ' + SS.tells(b.text) + '. Moves unchanged: <b>' + (JSON.stringify(SS.moves(a.s)) === JSON.stringify(SS.moves(b.s)) ? 'yes' : 'no') + '</b>. A word detector loses its clues; a reader of structure sees the same post.';
    }
    draw();
  };

  /* ---------- build a post from moves ---------- */
  W.moveBuilder = function (host) {
    Book.head(host, 'Build a post from moves', 'Choose the moves of a post. It is rendered in a person’s plain phrasing or in the toy AI phrasing, and the toy’s structural questions are answered from the moves. The answers do not depend on the phrasing.');
    const ctr = el('div', { class: 'controls' }, host), ctr2 = el('div', { class: 'controls' }, host), post = el('div', null, host), tab = el('div', null, host);
    const s = { open: 'direct', thesis: true, roadmap: false, units: ['mechanism', 'example', 'caveat'], close: 'invite', voice: 'we', form: 'regular' }; let style = 'human';
    Book.select(ctr, 'opening', SW.SLOTS.open.map(function (v) { return { value: v, label: v }; }), s.open, function (v) { s.open = v; draw(); });
    Book.select(ctr, 'thesis', [{ value: 1, label: 'yes' }, { value: 0, label: 'no' }], 1, function (v) { s.thesis = v === '1' || v === 1; draw(); });
    Book.select(ctr, 'roadmap', [{ value: 0, label: 'no' }, { value: 1, label: 'yes' }], 0, function (v) { s.roadmap = v === '1' || v === 1; draw(); });
    [0, 1, 2].forEach(function (k) { Book.select(ctr2, 'unit ' + (k + 1), SW.SLOTS.unit.map(function (v) { return { value: v, label: v }; }), s.units[k], function (v) { s.units[k] = v; draw(); }); });
    Book.select(ctr2, 'close', SW.SLOTS.close.map(function (v) { return { value: v, label: v }; }), s.close, function (v) { s.close = v; draw(); });
    Book.select(ctr2, 'voice', SW.SLOTS.voice.map(function (v) { return { value: v, label: v }; }), s.voice, function (v) { s.voice = v; draw(); });
    Book.select(ctr2, 'phrasing', [{ value: 'human', label: 'a person' }, { value: 'A', label: 'toy AI' }, { value: 'reword', label: 'reworded' }], style, function (v) { style = v; draw(); });
    function draw() {
      const ctx = { topic: 'invoicing', product: 'Ledgerly Flow', author: 'Sam' }, text = SW.render(SW.rng(4), s, ctx, style);
      post.innerHTML = ''; el('div', { class: 'post', html: SS.postHTML(text) }, post);
      tab.innerHTML = ''; U.table(tab, ['toy question', 'answer'], SS.STRUCT().map(function (f) { return [f.q, SS.ansText(f.get(s, text))]; }));
    }
    draw();
  };

  /* ---------- StoryScope vs SlopShape ---------- */
  W.replicationTable = function (host) {
    Book.head(host, 'Original and replication side by side', 'Binary detection on the test split: StoryScope (fiction) as the paper quotes it, and SlopShape (business posts). The difference is computed.');
    const out = el('div', null, host), note = U.note(host, '');
    U.table(out, ['variant', 'features', 'StoryScope F1', 'SlopShape F1', 'difference'], PD.t3.filter(function (r) { return r[4] != null && r[0].indexOf('Length') < 0; }).map(function (r) {
      const d = r[2] - r[4]; return { cls: r[0].indexOf('Structural') === 0 ? 'hi' : '', cells: [r[0], r[1], U.f(r[4], 1), U.f(r[2], 1), (d >= 0 ? '+' : '') + U.f(d, 1)] };
    }));
    note.innerHTML = 'Rows from Table 3 and Table F1. Feature counts are SlopShape’s; the original’s core-only and core + model-specific variants had 30 and 101 features. Every variant detects business posts at least as well as fiction, and the structural headline rises from 93.2 to 97.0.';
  };

  /* ---------- a noisy reader ---------- */
  W.noisyReader = function (host) {
    Book.head(host, 'A careful but noisy reader', 'The toy’s stand-in for the LLM judge reads one post five times. Each question has its own error rate; scale them with the slider. Cells that disagree with run 1 are highlighted.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    let p = 3, k = 2, mult = 1;
    Book.slider(ctr, 'prompt', 0, 359, 1, p, function (v) { p = v; draw(); }, function (v) { return '#' + v; });
    Book.select(ctr, 'post by', [0, 1, 2, 3, 4, 5].map(function (i) { return { value: i, label: SS.NAMES[i] }; }), k, function (v) { k = +v; draw(); });
    Book.slider(ctr, 'error × ', 0, 4, .25, mult, function (v) { mult = v; draw(); }, function (v) { return U.f(v, 2); });
    function draw() {
      const post = SS.world().W.prompts[p].posts[k], F = SS.STRUCT(), saved = F.map(function (f) { return f.err; });
      F.forEach(function (f) { f.err = Math.min(.95, f.err * mult); });
      const runs = [0, 1, 2, 3, 4].map(function (r) { return SW.score(SW.rng(100 + 7 * r + p), post); });
      F.forEach(function (f, i) { f.err = saved[i]; });
      let same = 0, tot = 0;
      out.innerHTML = ''; U.table(out, ['question', 'true', 'run 1', 'run 2', 'run 3', 'run 4', 'run 5'], F.map(function (f) {
        const tr = SS.ansText(f.get(post.s, post.text)), a = runs.map(function (x) { return SS.ansText(x[f.id]); });
        a.slice(1).forEach(function (v) { tot++; if (v === a[0]) same++; });
        return [f.id].concat([tr], a.map(function (v, i) { return '<span class="' + (v !== tr ? 'bad' : '') + '">' + U.esc(v) + '</span>'; }));
      }));
      note.innerHTML = 'Wrong answers in red. Runs 2–5 agree with run 1 on <b>' + U.pct(same / tot, 0) + '</b> of answers. The paper scored 60 posts five times and measured agreement with Krippendorff’s α = 0.889 (Chapter on agreement).';
    }
    draw();
  };
})();
