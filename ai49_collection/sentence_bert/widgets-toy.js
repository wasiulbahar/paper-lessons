/* Part III widgets: the toy. TR = stored toy runs (toy-results.js: _work/runall.js + run.js + evalbase.js); live widgets recompute in the page. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, SB = window.SB, NW = window.NW, TW = window.TW, BT = window.BT, TR = window.TR;
  const pm = function (a, d) { return U.f(a[0], d == null ? 1 : d) + (a[1] != null ? ' ± ' + U.f(a[1], d == null ? 1 : d) : ''); };
  const A = function (k) { return TR.agg[k]; };

  W.frameExplorer = function (host) {
    Book.head(host, 'From meaning to sentence', 'Every toy sentence is written from a meaning: a small record of who did what. Build a meaning and see every way the toy world says it, with its tokens.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host);
    const f = { kind: 'fact', animal: 'dog', rel: 'sound', neg: false, who: 'tom', verb: 'likes', thing: 'film', pol: 1, adj: 'great' };
    const sel = {};
    function mk(name, opts) { sel[name] = Book.select(ctr, name, opts, f[name], function (v) { f[name] = v === 'true' ? true : v === 'false' ? false : (name === 'pol' ? +v : v); if (name === 'pol') { f.adj = (+v ? TW.POS : TW.NEG)[0]; } draw(); }); }
    mk('kind', ['fact', 'pa', 'day']); mk('animal', NW.ANIMALS); mk('rel', NW.RELS); mk('neg', ['false', 'true']); mk('who', TW.PEOPLE); mk('verb', ['likes', 'feeds']); mk('thing', TW.THINGS); mk('pol', [{ value: 1, label: 'positive' }, { value: 0, label: 'negative' }]);
    function draw() {
      const fr = f.kind === 'fact' ? { kind: 'fact', animal: f.animal, rel: f.rel, neg: f.neg } : f.kind === 'pa' ? { kind: 'pa', who: f.who, verb: f.verb, animal: f.animal, neg: f.neg } : { kind: 'day', who: f.who, thing: f.thing, pol: f.pol, adj: f.adj };
      const forms = {}, r = BT.rng(1); for (let i = 0; i < 60; i++) { const g = Object.assign({}, fr); if (g.kind === 'day') g.adj = r.pick(g.pol ? TW.POS : TW.NEG); forms[NW.text(g, r)] = 1; }
      ['animal', 'rel', 'neg', 'who', 'verb', 'thing', 'pol'].forEach(function (k) { const used = (f.kind === 'fact' && /animal|rel|neg/.test(k)) || (f.kind === 'pa' && /who|verb|animal|neg/.test(k)) || (f.kind === 'day' && /who|thing|pol/.test(k)); sel[k].parentNode.style.opacity = used ? 1 : 0.35; });
      out.innerHTML = '<div class="note">meaning: <code>' + U.esc(JSON.stringify(fr)) + '</code></div>';
      U.table(out, ['surface form', 'tokens'], Object.keys(forms).slice(0, 12).map(function (t) { return [U.esc(t), '<code>' + U.esc(TW.tokenize(t).join(' ')) + '</code>']; }));
    }
    draw();
  };

  W.simRules = function (host) {
    Book.head(host, 'The toy similarity rules', 'The toy gold score of a pair is computed from the two meanings by fixed rules (world.js NW.sim). Draw random pairs of one kind and see which rule applies.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host);
    let kind = 'fact', seed = 1;
    Book.select(ctr, 'kind', [{ value: 'fact', label: 'animal facts' }, { value: 'pa', label: 'person and animal' }, { value: 'day', label: 'a day' }, { value: 'mixed', label: 'mixed kinds' }], kind, function (v) { kind = v; draw(); });
    Book.button(ctr, 'Draw', function () { seed++; draw(); });
    function why(a, b) {
      if (a.kind !== b.kind) return a.kind !== 'day' && b.kind !== 'day' ? (a.animal === b.animal ? 'fact vs person–animal, same animal' : 'fact vs person–animal, other animal') : 'a day vs an animal: unrelated';
      if (a.kind === 'fact') return a.animal !== b.animal ? (a.rel === b.rel ? 'other animal, same relation' : 'other animal, other relation') : a.rel !== b.rel ? 'same animal, other relation' : (a.as || null) !== (b.as || null) ? 'same animal and relation, another animal’s attribute' + (a.neg !== b.neg ? ', negated' : '') : a.neg === b.neg ? 'the same fact' : 'the fact and its negation';
      if (a.kind === 'pa') return a.animal !== b.animal ? (a.who === b.who ? 'same person, other animal' : 'other person and animal') : a.who !== b.who ? (a.verb === b.verb ? 'other person, same verb' : 'other person and verb') : a.verb !== b.verb ? 'likes vs feeds' + (a.neg !== b.neg ? ', one negated' : '') : a.neg === b.neg ? 'the same' : 'one negated';
      const sw = a.who === b.who || !a.who || !b.who;
      return a.thing === b.thing ? (a.pol === b.pol ? (sw ? 'same thing and mood' : 'same thing and mood, other person') : 'same thing, opposite mood') : (a.pol === b.pol ? 'other thing, same mood' + (sw ? '' : ', other person') : 'other thing and mood');
    }
    function draw() {
      const r = BT.rng(seed * 7), rows = [];
      for (let i = 0; i < 8; i++) { let a, b; if (kind === 'mixed') { a = NW.frame(r); b = NW.frame(r); } else { a = NW.frame(r, kind); b = r() < 0.5 ? NW.nli(r).fb : NW.frame(r, kind); if (b.kind !== kind) b = NW.frame(r, kind); } rows.push([U.esc(NW.text(a, r)), U.esc(NW.text(b, r)), why(a, b), '<b>' + U.f(NW.sim(a, b), 1) + '</b>']); }
      out.innerHTML = ''; U.table(out, ['A', 'B', 'rule', 'toy gold'], rows);
    }
    draw();
  };

  W.toyNliStats = function (host) {
    Book.head(host, 'What the toy NLI data looks like', 'Statistics of 3,000 toy NLI pairs, computed in the page: how often each label occurs, how many words premise and hypothesis share, and the toy similarity score of the two meanings.');
    const out = el('div', null, host), note = U.note(host, '');
    const P = NW.nliSet(3000, 11), by = [[], [], []];
    P.forEach(function (p) { by[p.y].push(p); });
    const jac = function (p) { const a = {}, b = {}; TW.tokenize(p.a).forEach(function (t) { a[t] = 1; }); TW.tokenize(p.b).forEach(function (t) { b[t] = 1; }); let i = 0, u = 0; Object.keys(Object.assign({}, a, b)).forEach(function (t) { u++; if (a[t] && b[t]) i++; }); return i / u; };
    const mean = function (xs) { return xs.reduce(function (s, x) { return s + x; }, 0) / xs.length; };
    U.table(out, ['label', 'share', 'word overlap (Jaccard)', 'toy similarity of the meanings'], by.map(function (g, i) { return [NW.LABELS[i], U.pct(g.length / P.length, 1), U.f(mean(g.map(jac)), 3), U.f(mean(g.map(function (p) { return NW.sim(p.fa, p.fb); })), 2)]; }));
    note.innerHTML = 'All three labels share many words: overlap alone cannot tell them apart, so a model must notice the one word that matters (“not”, an adjective’s mood, another animal). Entailed pairs have the highest similarity, contradictions sit in the middle, neutral pairs are lowest.';
  };

  W.toyBertFill = function (host) {
    Book.head(host, 'What the pre-trained toy BERT knows', 'Lesson 9’s toy BERT was pre-trained by guessing hidden words in Tiny World text. Hide one word and see its top guesses. SBERT starts from this network.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host);
    let s = 'the dog [MASK] .';
    Book.select(ctr, 'sentence', ['the dog [MASK] .', 'the cow eats the [MASK] .', 'the bird sleeps in the [MASK] .', 'tom was happy because the film was [MASK] .', 'ann was [MASK] because the game was awful .'], s, function (v) { s = v; draw(); });
    function draw() {
      const x = NW.sent(s), pos = x.toks.indexOf('[MASK]'), p = L.model('base').m.fillMask(x.ids, x.segs, [pos])[0];
      const top = p.map(function (q, i) { return [q, i]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 6);
      U.hbars(out, top.map(function (t) { return { label: TW.vocab[t[1]], value: t[0], text: U.pct(t[0], 1) }; }), { min: 0, max: 1, lw: 90, ticks: [0, 0.5, 1], tickFmt: function (v) { return U.pct(v); } });
    }
    draw();
  };

  W.toyBaselines = function (host) {
    Book.head(host, 'Toy Table 1: no fine-tuning', 'Spearman ρ × 100 on the toy STS test set (' + TR.cfg.test + ' pairs) for embeddings that were not trained on toy similarity, stored from _work/evalbase.js. “Same-kind pairs” keeps only pairs whose sentences are of one kind, where shared words mislead most. The button recomputes the first 300 pairs live.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.note(host, '');
    const keys = ['glove', 'base', 'cls', 'max', 'nli'];
    U.hbars(chart, keys.map(function (k) { const v = k === 'nli' ? A('nli').test[0] : TR.base.sts[k === 'base' ? 'mean' : k].test; return { label: L.NAMES[k], value: v, text: U.f(v, 1), color: k === 'nli' ? 'var(--accent)' : U.C.grey }; }), { min: 0, max: 100, lw: 150, ticks: [0, 25, 50, 75, 100] });
    Book.button(ctr, 'Recompute 300 pairs live', function () {
      note.innerHTML = 'Computing…'; U.later(function () {
        const P = NW.stsSet(300, 101), same = P.filter(function (p) { return p.fa.kind === p.fb.kind; });
        note.innerHTML = 'Live, first 300 test pairs (all / same-kind ' + same.length + '): ' + keys.map(function (k) { const E = L.embedFn(k); return L.NAMES[k] + ' ' + U.f(SB.stsEval(E, P).spearman, 1) + ' / ' + U.f(SB.stsEval(E, same).spearman, 1); }).join(' · ');
      });
    });
    note.innerHTML = 'Toy SBERT-NLI: mean of ' + A('nli').n + ' seeds, ' + pm(A('nli').test) + '. Same-kind pairs only: ' + keys.map(function (k) { const v = k === 'nli' ? A('nli').same[0] : TR.base.same[k === 'base' ? 'mean' : k]; return L.NAMES[k] + ' ' + U.f(v, 1); }).join(' · ') + '.';
  };

  W.liveTrain = function (host) {
    Book.head(host, 'Train a toy SBERT here', 'Starts from lesson 9’s pre-trained toy BERT and trains the siamese network with the classification objective on toy NLI, with the paper’s recipe scaled down (batch 16, warm-up 10%, AdamW as in the code). Every 100 steps the toy STS dev score is measured on 200 pairs. Takes one to three minutes.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = U.out(host);
    let steps = 1000, lr = TR.cfg.lr, job = null;
    Book.slider(ctr, 'steps', 200, 2000, 100, steps, function (v) { steps = v; });
    Book.select(ctr, 'peak lr', [{ value: 1e-3, label: '1·10⁻³' }, { value: 2e-3, label: '2·10⁻³' }, { value: 4e-3, label: '4·10⁻³' }, { value: 8e-3, label: '8·10⁻³' }], lr, function (v) { lr = +v; });
    const go = Book.button(ctr, 'Train', function () { start(); }, 'primary'), stop = Book.button(ctr, 'Stop', function () { if (job) job.stop(); go.disabled = false; });
    function start() {
      if (job) job.stop(); go.disabled = true;
      const m = L.model('base').m.clone(), net = new SB.Siamese(m, { seed: 7 }), data = NW.nliSet(steps * 16, 11), dev = NW.stsSet(200, 103);
      const tr = SB.trainer(net, 'softmax', data, { lr: lr, seed: 1 }), loss = [], rho = [[0, SB.stsEval(function (t) { return net.embed(t); }, dev).spearman]], t0 = performance.now();
      job = U.run(function () { if (!tr.next()) return false; if (tr.step % 10 === 0) loss.push([tr.step, tr.hist.slice(-10).reduce(function (a, b) { return a + b; }) / 10]); if (tr.step % 100 === 0) rho.push([tr.step, SB.stsEval(function (t) { return net.embed(t); }, dev).spearman]); }, draw, function () { go.disabled = false; draw(); });
      function draw() {
        U.lines(chart, [{ name: 'NLI loss × 50', color: U.C.red, points: loss.map(function (p) { return [p[0], 50 * p[1]]; }) }, { name: 'toy STS dev ρ × 100', color: U.C.blue, points: rho }], { xmin: 0, xmax: steps, ymin: 0, ymax: 100, xlabel: 'step', ylabel: '' });
        out.innerHTML = 'step ' + tr.step + ' / ' + tr.total + ' · NLI loss ' + (loss.length ? U.f(loss[loss.length - 1][1], 3) : '–') + ' · dev ρ ' + U.f(rho[rho.length - 1][1], 1) + ' (start ' + U.f(rho[0][1], 1) + ') · ' + U.f((performance.now() - t0) / 1000, 0) + ' s';
      }
    }
    void stop;
  };

  W.toyTable = function (host) {
    Book.head(host, 'Toy Table 2', 'Spearman ρ × 100 on the toy STS test set, mean ± standard deviation over seeds, from the stored runs. Compare with the paper’s Table 2 (chapter “When STS training data is available”).');
    const out = el('div', null, host), note = U.note(host, '');
    const row = function (label, k) { return [label, pm(A(k).test), pm(A(k).dev)]; };
    U.table(out, ['toy model', 'test', 'dev'], [
      ['<i>not trained on toy STS</i>', '', ''],
      ['avg. toy GloVe', U.f(TR.base.sts.glove.test, 1), U.f(TR.base.sts.glove.dev, 1)],
      ['avg. toy BERT', U.f(TR.base.sts.mean.test, 1), U.f(TR.base.sts.mean.dev, 1)],
      row('toy SBERT-NLI', 'nli'),
      ['<i>trained on toy STS</i>', '', ''],
      row('toy BERT cross-encoder', 'cross'), row('toy SBERT-STS', 'sts'),
      ['<i>toy NLI, then toy STS</i>', '', ''],
      row('toy BERT cross-encoder', 'crossnli'), row('toy SBERT-NLI-STS', 'nlists')]);
    note.innerHTML = TR.cfg.seeds + ' seeds per trained row. Toy numbers.';
  };

  W.toyCurves = function (host) {
    Book.head(host, 'Stored learning curves (toy, seed 1)', 'Toy STS dev ρ × 100 and training loss during the stored runs: toy NLI (classification objective), toy STS (regression objective, 4 epochs) and the triplet objective.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.note(host, '');
    let k = 'nli';
    Book.select(ctr, 'run', [{ value: 'nli', label: 'toy NLI' }, { value: 'sts', label: 'toy STS' }, { value: 'nlists', label: 'toy NLI, then toy STS' }, { value: 'tri', label: 'triplets' }], k, function (v) { k = v; draw(); });
    function draw() {
      const C = TR.curves[k], segs = Object.keys(C), pts = [], loss = []; let off = 0;
      segs.forEach(function (sg) { C[sg].forEach(function (p) { pts.push([off + p[0], p[1]]); loss.push([off + p[0], p[2]]); }); off += C[sg][C[sg].length - 1][0]; });
      const lm = Math.max.apply(null, loss.map(function (p) { return p[1]; }));
      U.lines(chart, [{ name: 'toy STS dev ρ × 100', color: U.C.blue, points: pts }, { name: 'training loss (scaled to 0–100)', color: U.C.red, dash: true, points: loss.map(function (p) { return [p[0], 100 * p[1] / lm]; }) }], { xmin: 0, xmax: off, ymin: 0, ymax: 100, xlabel: 'step', ylabel: '' });
      note.innerHTML = 'Stages: ' + segs.join(' → ') + '. Final dev ρ ' + U.f(pts[pts.length - 1][1], 1) + '. Loss maximum ' + U.f(lm, 3) + ' (the curve is scaled by it).';
    }
    draw();
  };

  W.seedSpread = function (host) {
    Book.head(host, 'How much the seed matters (toy)', 'Each dot is one seed’s toy STS test score for a configuration; the bar is their mean. The paper reports standard deviations over 10 seeds of 0.13 to 0.81 points for STSb models.');
    const chart = el('div', null, host), note = U.note(host, '');
    const cfgs = [['nli', 'toy SBERT-NLI'], ['sts', 'toy SBERT-STS'], ['nlists', 'toy SBERT-NLI-STS'], ['cross', 'toy cross-encoder (STS)'], ['crossnli', 'toy cross-encoder (NLI + STS)']];
    const lo = Math.floor(Math.min.apply(null, cfgs.map(function (c) { return Math.min.apply(null, TR.seeds[c[0]]); })) / 10) * 10, Wd = 640, lw = 200, rh = 30, svg = U.svg(chart, Wd, cfgs.length * rh + 26, 340), X = function (v) { return lw + (Wd - lw - 40) * (v - lo) / (100 - lo); };
    for (let t = lo; t <= 100; t += 10) U.text(svg, X(t), cfgs.length * rh + 20, t, { s: 11 });
    cfgs.forEach(function (c, i) {
      const xs = TR.seeds[c[0]], y = 8 + i * rh, m = A(c[0]).test[0];
      U.text(svg, lw - 8, y + 14, c[1], { a: 'end', s: 11.5 });
      const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line'); ln.setAttribute('x1', X(m)); ln.setAttribute('x2', X(m)); ln.setAttribute('y1', y); ln.setAttribute('y2', y + 20); ln.setAttribute('stroke', 'var(--ink)'); ln.setAttribute('stroke-width', 2.5); svg.appendChild(ln);
      xs.forEach(function (v) { const d = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); d.setAttribute('cx', X(v)); d.setAttribute('cy', y + 10); d.setAttribute('r', 5); d.setAttribute('fill', 'var(--accent)'); d.setAttribute('fill-opacity', 0.7); svg.appendChild(d); });
      U.text(svg, X(Math.max.apply(null, xs)) + 10, y + 14, '± ' + U.f(A(c[0]).test[1], 1), { a: 'start', s: 11 });
    });
    note.innerHTML = TR.cfg.seeds + ' seeds per configuration. Toy numbers.';
  };

  W.levelPlot = function (host) {
    Book.head(host, 'What fine-tuning changed', 'Average cosine per toy gold level, before fine-tuning (avg. toy BERT), after toy NLI, and after toy NLI + toy STS. Computed live on 600 toy test pairs.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.note(host, '');
    let kind = 'all';
    Book.select(ctr, 'pairs', [{ value: 'all', label: 'all' }, { value: 'same', label: 'same kind only' }], kind, function (v) { kind = v; draw(); });
    const P0 = NW.stsSet(600, 101);
    function draw() {
      const P = P0.filter(function (p) { return kind === 'all' || p.fa.kind === p.fb.kind; }), lv = {}; P.forEach(function (p) { lv[p.y] = 1; });
      const levels = Object.keys(lv).map(Number).sort(function (a, b) { return a - b; });
      const series = [['base', U.C.grey], ['nli', 'var(--accent)'], ['nlists', U.C.orange]].map(function (t) {
        const E = L.embedFn(t[0]), by = {}; P.forEach(function (p) { (by[p.y] = by[p.y] || []).push(SB.cos(E(p.a), E(p.b))); });
        return { name: L.NAMES[t[0]], color: t[1], points: levels.map(function (y) { return [y, by[y].reduce(function (a, b) { return a + b; }) / by[y].length]; }) };
      });
      series.push({ name: 'gold / 5', color: U.C.grey, dash: true, points: [[0, 0], [5, 1]] });
      U.lines(chart, series, { xmin: 0, xmax: 5, ymin: -0.3, ymax: 1.05, xlabel: 'toy gold score', ylabel: 'mean cosine' });
      note.innerHTML = 'The regression objective pulls cosines towards gold/5 (the dashed line). NLI training spreads them out without targeting any particular value.';
    }
    draw();
  };

  W.toyCross = function (host) {
    Book.head(host, 'Cross-encoder against bi-encoder (toy)', 'Predicted score against toy gold for 300 test pairs, computed live: the toy cross-encoder (trained on toy STS) and the toy SBERT-NLI-STS (cosine × 5).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', { class: 'cols2' }, host), note = U.note(host, '');
    Book.button(ctr, 'Compute', function () { note.innerHTML = 'Computing…'; U.later(draw); }, 'primary');
    function draw() {
      const P = NW.stsSet(300, 101), C = L.model('cross').cross, E = L.embedFn('nlists');
      const sc = P.map(function (p) { return C.score(p.a, p.b); }), sb = P.map(function (p) { return 5 * SB.cos(E(p.a), E(p.b)); }), y = P.map(function (p) { return p.y; });
      box.innerHTML = '';
      [['toy cross-encoder', sc], ['toy SBERT-NLI-STS', sb]].forEach(function (t) {
        const d = el('div', null, box); el('div', { html: '<b>' + t[0] + '</b>: ρ × 100 = ' + U.f(100 * SB.spearman(t[1], y), 1), style: 'font:12.5px var(--font-ui)' }, d);
        const svg = U.svg(d, 240, 240, 180);
        P.forEach(function (p, i) { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('cx', 20 + 40 * (p.y + 0.15 * Math.sin(i * 12.9))); c.setAttribute('cy', 220 - 40 * Math.max(-0.5, Math.min(5.5, t[1][i]))); c.setAttribute('r', 2.3); c.setAttribute('fill', 'var(--accent)'); c.setAttribute('fill-opacity', 0.5); svg.appendChild(c); });
        U.text(svg, 120, 238, 'toy gold →', { s: 10 });
      });
      note.innerHTML = 'Each column of dots is one gold level (spread sideways a little so they do not overlap). Stored means over seeds: cross-encoder ' + pm(A('cross').test) + ' (toy STS only) and ' + pm(A('crossnli').test) + ' (toy NLI first); SBERT ' + pm(A('sts').test) + ' and ' + pm(A('nlists').test) + '.';
    }
  };

  W.toyAblation = function (host) {
    Book.head(host, 'Toy Table 6: the ablation', 'Toy STS dev Spearman ρ × 100, mean ± sd over seeds. Left: pooling × objective. Right: the classifier’s input features (toy NLI, MEAN pooling).');
    const box = el('div', { class: 'cols2' }, host), note = U.note(host, '');
    const a = el('div', null, box), b = el('div', null, box);
    const pk = function (p, o) { return p === 'mean' ? o : 'pool-' + p + '-' + o; };
    U.table(a, ['pooling', 'toy NLI', 'toy STS'], ['mean', 'max', 'cls'].map(function (p) { return [p.toUpperCase(), pm(A(pk(p, 'nli')).dev), pm(A(pk(p, 'sts')).dev)]; }));
    const cats = [['(u, v)', 'cat-uv'], ['(|u − v|)', 'cat-d'], ['(u ∗ v)', 'cat-m'], ['(|u − v|, u ∗ v)', 'cat-dm'], ['(u, v, u ∗ v)', 'cat-uvm'], ['(u, v, |u − v|)', 'nli'], ['(u, v, |u − v|, u ∗ v)', 'cat-uvdm']];
    U.table(b, ['features', 'toy NLI'], cats.map(function (c) { return [c[0], pm(A(c[1]).dev)]; }));
    note.innerHTML = 'Toy numbers, ' + TR.cfg.seeds + ' seeds each. The paper’s values are in the chapter “Ablation: pooling and features”.';
  };

  W.toyTriplet = function (host) {
    Book.head(host, 'Toy “sections”: the triplet objective', 'Toy triplets: anchor and positive are about the same animal (or the same thing on a day), the negative about another. Accuracy = share of 2,000 test triplets where the positive is closer (Euclidean) than the negative. Below, a few test triplets scored live by the chosen model.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = el('div', null, host);
    let key = 'tri', seed = 31;
    const keys = ['glove', 'base', 'nli', 'tri'];
    U.hbars(chart, keys.map(function (k) { const v = k === 'tri' ? A('tri').tri[0] : k === 'nli' ? A('nli').tri[0] : TR.base.tri[k === 'base' ? 'mean' : k]; return { label: L.NAMES[k], value: v, text: U.f(v, 3), color: k === 'tri' ? 'var(--accent)' : U.C.grey }; }), { min: 0.5, max: 1, lw: 150, ticks: [0.5, 0.75, 1] });
    Book.select(ctr, 'model', keys.map(function (k) { return { value: k, label: L.NAMES[k] }; }), key, function (v) { key = v; draw(); });
    Book.button(ctr, 'Other triplets', function () { seed++; draw(); });
    function draw() {
      const E = L.embedFn(key), T = NW.tripletSet(5, seed), d = function (x, y) { return Math.sqrt(x.reduce(function (s, v, j) { return s + (v - y[j]) * (v - y[j]); }, 0)); };
      out.innerHTML = ''; U.table(out, ['anchor', 'positive', 'negative', '‖a−p‖', '‖a−n‖', ''], T.map(function (t) { const a = E(t.a), p = d(a, E(t.p)), n = d(a, E(t.n)); return [U.esc(t.a), U.esc(t.p), U.esc(t.n), U.f(p, 2), U.f(n, 2), p < n ? '<span class="ok">✓</span>' : '<span class="bad">✗</span>']; }));
    }
    draw();
  };

  W.toySentEval = function (host) {
    Book.head(host, 'Toy SentEval: a classifier on frozen embeddings', 'For three toy sentence tasks, a logistic regression is trained on frozen embeddings with 10-fold cross-validation (600 sentences each), stored from _work/evalbase.js. Next to it, the same embedding’s toy STS score under cosine.');
    const out = el('div', null, host), ctr = el('div', { class: 'controls' }, host), note = U.note(host, '');
    const keys = ['glove', 'base', 'cls', 'nli'], kk = function (k) { return k === 'base' ? 'mean' : k === 'nli' ? 'sbert-nli' : k; };
    U.table(out, ['embedding', 'polarity (2)', 'animal (5)', 'relation (4)', 'toy STS ρ (cosine)'], keys.map(function (k) { return [L.NAMES[k]].concat(['polarity', 'animal', 'relation'].map(function (t) { return U.pct(TR.base.senteval[t][kk(k)], 1); }), [U.f(TR.base.sts[kk(k)].test, 1)]); }));
    let task = 'polarity';
    Book.select(ctr, 'rerun one task live', ['polarity', 'animal', 'relation'], task, function (v) { task = v; });
    Book.button(ctr, 'Run (10-fold)', function () {
      note.innerHTML = 'Training 10 classifiers per embedding…'; U.later(function () {
        const data = NW.clsSet(task, 600, 41 + task.length), K = NW.TASKS[task].length;
        note.innerHTML = 'Live, ' + task + ': ' + keys.map(function (k) { const E = L.embedFn(k); return L.NAMES[k] + ' ' + U.pct(SB.cv10(data.map(function (d) { return E(d.text); }), data.map(function (d) { return d.y; }), K, { iters: 200 }), 1); }).join(' · ');
      });
    });
  };

  W.toyCluster = function (host) {
    Book.head(host, 'Clustering toy sentences', 'k-means on the embeddings of the ' + L.sentences.length + ' toy sentences (cosine geometry: vectors normalised to length 1). Purity: the share of sentences whose cluster’s most common topic is their own topic.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = el('div', null, host);
    let k = 10, key = 'nlists';
    Book.slider(ctr, 'clusters k', 2, 15, 1, k, function (v) { k = v; draw(); });
    Book.select(ctr, 'show clusters of', ['glove', 'base', 'nli', 'nlists', 'tri'].map(function (x) { return { value: x, label: L.NAMES[x] }; }), key, function (v) { key = v; draw(); });
    function kmeans(V, k, seed) {
      const r = BT.rng(seed), n = V.length, D = V[0].length; let C = r.shuffle(V.slice()).slice(0, k).map(function (v) { return v.slice(); }), lab = new Array(n).fill(0);
      for (let it = 0; it < 30; it++) {
        lab = V.map(function (v) { let b = 0, bd = Infinity; C.forEach(function (c, j) { let d = 0; for (let q = 0; q < D; q++) d += (v[q] - c[q]) * (v[q] - c[q]); if (d < bd) { bd = d; b = j; } }); return b; });
        C = C.map(function (c, j) { const m = V.filter(function (_, i) { return lab[i] === j; }); if (!m.length) return c; const s = new Array(D).fill(0); m.forEach(function (v) { v.forEach(function (x, q) { s[q] += x / m.length; }); }); return s; });
      }
      return lab;
    }
    function purity(lab, S) { const by = {}; lab.forEach(function (c, i) { (by[c] = by[c] || {})[S[i].group] = (by[c][S[i].group] || 0) + 1; }); let ok = 0; Object.keys(by).forEach(function (c) { ok += Math.max.apply(null, Object.values(by[c])); }); return ok / S.length; }
    function draw() {
      const S = L.sentences, res = {};
      ['glove', 'base', 'nli', 'nlists', 'tri'].forEach(function (x) { const V = S.map(function (s) { const v = L.embedFn(x)(s.text), n = Math.sqrt(v.reduce(function (a, b) { return a + b * b; }, 0)) || 1; return v.map(function (q) { return q / n; }); }); let best = 0, bl = null; for (let sd = 1; sd <= 5; sd++) { const lab = kmeans(V, k, sd), p = purity(lab, S); if (p > best) { best = p; bl = lab; } } res[x] = { p: best, lab: bl }; });
      U.hbars(chart, ['glove', 'base', 'nli', 'nlists', 'tri'].map(function (x) { return { label: L.NAMES[x], value: res[x].p, text: U.pct(res[x].p, 1), color: x === 'nlists' ? 'var(--accent)' : U.C.grey }; }), { min: 0, max: 1, lw: 150, ticks: [0, 0.5, 1], tickFmt: function (t) { return U.pct(t); } });
      const lab = res[key].lab, groups = {}; lab.forEach(function (c, i) { (groups[c] = groups[c] || []).push(S[i].text); });
      out.innerHTML = ''; U.table(out, ['cluster', 'sentences (first 4)'], Object.keys(groups).slice(0, 8).map(function (c) { return [c, U.esc(groups[c].slice(0, 4).join(' · ')) + (groups[c].length > 4 ? ' … (' + groups[c].length + ')' : '')]; }));
    }
    draw();
  };
})();
