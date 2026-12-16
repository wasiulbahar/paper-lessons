/* lab.js: helpers shared by this book's widgets (window.LAB).
   - LAB.W: the Tiny Wiki world (wiki.js, seed 21): people, towns, articles, LAB.P passages, train / dev / test questions.
   - LAB.bm(k1, b): a BM25 index over the passages (cached per setting).
   - LAB.base(): the pre-trained toy BERT; LAB.dpr(name): a stored toy DPR (toy-weights.js, window.DPW) as a DP.BiEncoder.
   - LAB.index(name): every passage encoded once by that model's passage encoder (cached); LAB.search / LAB.rank.
   - LAB.pca2(vectors): projection on the top two principal components. */
(function () {
  'use strict';
  const LAB = window.LAB = {}, BT = window.BT, WK = window.WK, DP = window.DP;
  LAB.W = WK.build(21); LAB.P = LAB.W.passages;
  const bms = {};
  LAB.bm = function (k1, b) { const k = (k1 == null ? 0.9 : k1) + '|' + (b == null ? 0.4 : b); return bms[k] || (bms[k] = WK.BM25(LAB.P, { k1: k1 == null ? 0.9 : k1, b: b == null ? 0.4 : b })); };
  const built = {}, idx = {};
  const mk = function (s) { const m = new BT.Model(Object.assign({}, s.cfg)); BT.unpack(m, s.w); return m; };
  LAB.has = function (name) { return !!(window.DPW && window.DPW[name]); };
  LAB.base = function () { return built.__base || (built.__base = mk(window.DPW.base)); };
  LAB.dpr = function (name) {
    if (built[name]) return built[name];
    const s = window.DPW[name], cfg = window.DPW.base.cfg;
    const q = mk({ cfg: cfg, w: s.q }), p = mk({ cfg: cfg, w: s.p });
    return (built[name] = new DP.BiEncoder(q, p, { sim: s.sim || 'dot' }));
  };
  LAB.index = function (name) { return idx[name] || (idx[name] = DP.index(LAB.dpr(name), LAB.P)); };
  LAB.search = function (name, q, k) { return DP.search(LAB.dpr(name), LAB.index(name), q, k); };
  // ranked passage ids for a question: 'bm25', a DPR model name, or 'hybrid:<name>'
  LAB.rank = function (how, q, o) {
    o = o || {};
    if (how === 'bm25') return LAB.bm(o.k1, o.b).rank(q).map(function (x) { return x[1]; });
    if (how.indexOf('hybrid:') === 0) { const n = how.slice(7); return DP.hybrid(LAB.bm(), LAB.dpr(n), LAB.index(n), q, { lambda: o.lambda == null ? 1.1 : o.lambda, n: o.n || 20 }).ids; }
    return LAB.search(how, q).ids;
  };
  LAB.topk = function (how, Q, ks, o) { return WK.topk(Q, Q.map(function (q) { return LAB.rank(how, q.q, o); }), LAB.P, ks); };
  LAB.pca2 = function (V) {
    const n = V.length, d = V[0].length, mu = new Array(d).fill(0);
    V.forEach(function (v) { v.forEach(function (x, j) { mu[j] += x / n; }); });
    const X = V.map(function (v) { return v.map(function (x, j) { return x - mu[j]; }); }), comps = [];
    for (let c = 0; c < 2; c++) {
      let w = new Array(d).fill(0).map(function (_, j) { return Math.sin(j + 1 + c); });
      for (let it = 0; it < 80; it++) {
        const nw = new Array(d).fill(0);
        X.forEach(function (x) { const s = BT.dot(x, w); for (let j = 0; j < d; j++) nw[j] += s * x[j]; });
        comps.forEach(function (u) { const s = BT.dot(nw, u); for (let j = 0; j < d; j++) nw[j] -= s * u[j]; });
        const nn = Math.sqrt(BT.dot(nw, nw)) || 1; w = nw.map(function (x) { return x / nn; });
      }
      comps.push(w);
    }
    return X.map(function (x) { return [BT.dot(x, comps[0]), BT.dot(x, comps[1])]; });
  };
  LAB.timeit = function (fn) { const t0 = performance.now(), r = fn(); return { r: r, ms: performance.now() - t0 }; };
  LAB.REL = { job: 'job', home: 'home town', born: 'birth town', river: 'river', mayor: 'mayor' };
  // a handful of fixed test questions for menus: one per relation and style
  LAB.pickQs = function (Q, n) { const seen = {}, out = []; Q.forEach(function (q) { const k = q.rel + '|' + q.wording; if (!seen[k] && out.length < (n || 12)) { seen[k] = 1; out.push(q); } }); return out; };
})();
