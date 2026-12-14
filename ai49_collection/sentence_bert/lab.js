/* lab.js: helpers shared by this book's widgets (window.LAB).
   - LAB.model(name): a stored toy model from toy-weights.js (window.SBW), built once: 'base' (lesson 9's pre-trained toy BERT),
     'nli' (toy SBERT trained on toy NLI), 'nlists' (then on toy STS), 'tri' (triplet objective), 'cross' (toy BERT cross-encoder on toy STS).
   - LAB.embed(name, text, pool): cached sentence embedding; LAB.glove(text): averaged toy GloVe vectors.
   - LAB.sentences: a fixed set of toy sentences for search, plots and clustering; LAB.pca2(vectors): projection on the top two principal components.
   - LAB.encodeMasked(model, ids, nReal, useMask): runs the toy BERT on a padded input, with or without the attention mask on padding. */
(function () {
  'use strict';
  const LAB = window.LAB = {}, BT = window.BT, SB = window.SB, NW = window.NW, TW = window.TW, W = window.SBW;
  const built = {}, cache = {};
  LAB.model = function (name) {
    if (built[name]) return built[name];
    const s = W[name], m = new BT.Model(Object.assign({}, s.cfg));
    if (s.w['sm.W']) new SB.Siamese(m, { seed: 7 });
    if (s.w['reg.W']) new SB.Cross(m);
    BT.unpack(m, s.w);
    return (built[name] = { m: m, pool: s.pool || 'mean', net: s.w['sm.W'] ? new SB.Siamese(m) : null, cross: s.w['reg.W'] ? new SB.Cross(m) : null });
  };
  LAB.embed = function (name, text, pool) {
    const k = name + '|' + (pool || '') + '|' + text; if (cache[k]) return cache[k];
    const M = LAB.model(name); return (cache[k] = SB.embedder(M.m, pool || M.pool)(text));
  };
  LAB.embedder = function (name, pool) { return function (t) { return LAB.embed(name, t, pool); }; };
  let gv = null;
  LAB.glove = function (text) { if (!gv) gv = SB.avgVec(W.glove.vec); return gv(text); };
  LAB.NAMES = { glove: 'avg. toy GloVe', base: 'avg. toy BERT', cls: 'toy BERT [CLS]', max: 'toy BERT max', nli: 'toy SBERT-NLI', nlists: 'toy SBERT-NLI-STS', tri: 'toy SBERT-triplet' };
  LAB.embedFn = function (key) {
    if (key === 'glove') return LAB.glove;
    if (key === 'cls' || key === 'max') return LAB.embedder('base', key);
    return LAB.embedder(key);
  };

  // a fixed sentence set: every animal fact, every person–animal sentence with "likes", and the day sentences in two surface forms
  LAB.sentences = (function () {
    const out = [], seen = {}, add = function (t, g) { if (!seen[t]) { seen[t] = 1; out.push({ text: t, group: g }); } };
    NW.ANIMALS.forEach(function (a) {
      NW.RELS.forEach(function (rel) { add(NW.text({ kind: 'fact', animal: a, rel: rel, neg: false }), a); });
      add(NW.text({ kind: 'fact', animal: a, rel: 'move', neg: true }), a);
      ['tom', 'ann'].forEach(function (who) { add(NW.text({ kind: 'pa', who: who, verb: 'likes', animal: a, neg: false }), a); });
    });
    TW.THINGS.forEach(function (t) {
      [['great', 1, 'tom'], ['awful', 0, 'ann'], ['nice', 1, null], ['dull', 0, null]].forEach(function (x) {
        add(NW.text({ kind: 'day', who: x[2], thing: t, pol: x[1], adj: x[0] }), t);
      });
    });
    return out;
  })();

  LAB.pca2 = function (V) {
    const n = V.length, D = V[0].length, mu = new Array(D).fill(0);
    V.forEach(function (v) { for (let j = 0; j < D; j++) mu[j] += v[j] / n; });
    const X = V.map(function (v) { return v.map(function (x, j) { return x - mu[j]; }); });
    const comps = [];
    for (let c = 0; c < 2; c++) {                              // power iteration on XᵀX, deflating the first component
      let w = new Array(D).fill(0).map(function (_, j) { return Math.sin(j * 1.7 + c + 1); });
      for (let it = 0; it < 100; it++) {
        const s = X.map(function (x) { let a = 0; for (let j = 0; j < D; j++) a += x[j] * w[j]; return a; }), nw = new Array(D).fill(0);
        X.forEach(function (x, i) { for (let j = 0; j < D; j++) nw[j] += s[i] * x[j]; });
        comps.forEach(function (p) { let d = 0; for (let j = 0; j < D; j++) d += nw[j] * p[j]; for (let j = 0; j < D; j++) nw[j] -= d * p[j]; });
        const L = Math.sqrt(nw.reduce(function (a, b) { return a + b * b; }, 0)) || 1; w = nw.map(function (x) { return x / L; });
      }
      comps.push(w);
    }
    let tot = 0; X.forEach(function (x) { x.forEach(function (v) { tot += v * v; }); });
    const P = X.map(function (x) { return comps.map(function (w) { let a = 0; for (let j = 0; j < D; j++) a += x[j] * w[j]; return a; }); });
    const share = comps.map(function (_, c) { let s = 0; P.forEach(function (p) { s += p[c] * p[c]; }); return s / tot; });
    return { P: P, share: share };
  };

  // the toy BERT on [CLS] tokens [SEP] [PAD]…: with useMask, padded keys get −10000 before the attention softmax (as BERT's attention_mask does)
  LAB.encodeMasked = function (m, ids, nReal, useMask) {
    const n = ids.length, b = new Float64Array(n * n);
    if (useMask) for (let i = 0; i < n; i++) for (let j = nReal; j < n; j++) b[i * n + j] = -10000;
    const orig = m.biasMask; m.biasMask = function () { return useMask ? b : null; };
    try { return m.run(ids, ids.map(function () { return 0; })).X; } finally { m.biasMask = orig; }
  };
  LAB.rows = function (X) { const out = []; for (let i = 0; i < X.r; i++) out.push(Array.from(X.v.subarray(i * X.c, (i + 1) * X.c))); return out; };
  LAB.timeit = function (fn) { const t0 = performance.now(); const r = fn(); return { ms: performance.now() - t0, r: r }; };
})();
