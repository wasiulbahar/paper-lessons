/* lab.js: helpers shared by this book's widgets (window.LAB).
   - LAB.W: Tiny Wiki (wiki.js, seed 21), LAB.P its passages, LAB.T the toy tasks (rag.js: qa, jeop, fever).
   - LAB.D(): the index, every passage's vector from the toy DPR passage encoder, computed once (toy-weights.js, window.RGW).
   - LAB.gen(name): a generator ('pre' = pre-trained only, or a trained model's); LAB.model(name): a trained toy RAG (cached);
     LAB.fresh(name): an uncached copy that a widget may train; LAB.pEnc(): the fixed passage encoder (to re-index an edit).
   - LAB.bm(): BM25 over the passages. */
(function () {
  'use strict';
  const LAB = window.LAB = {}, BT = window.BT, WK = window.WK, RG = window.RG, T5M = window.T5M, DP = window.DP, S = window.RGW;
  LAB.W = WK.build(21); LAB.P = LAB.W.passages; LAB.T = RG.tasks(LAB.W);
  const memo = {};
  const arr = function (e) {   // one int16-packed matrix [scale, base64, rows, cols] → array of Float32Array rows
    const bin = atob(e[1]), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const q = new Int16Array(bytes.buffer), out = [];
    for (let r = 0; r < e[2]; r++) { const v = new Float32Array(e[3]); for (let j = 0; j < e[3]; j++) v[j] = q[r * e[3] + j] * e[0]; out.push(v); }
    return out;
  };
  const bert = function (w) { const m = new BT.Model(Object.assign({}, S.bertCfg)); BT.unpack(m, w); return m; };
  LAB.has = function (name) { return !!(S && (!name || name === 'pre' || S.models[name])); };
  LAB.D = function () { return memo.D || (memo.D = arr(S.D)); };
  LAB.pEnc = function () { return memo.p || (memo.p = bert(S.dprP)); };
  LAB.dprQ = function () { return memo.q || (memo.q = bert(S.dprQ)); };
  LAB.qOf = function (name) { return name === 'dpr' ? LAB.dprQ() : LAB.model(name).ret.q; };
  LAB.dense = function (q, D) { return new RG.Dense(q, D || LAB.D(), { frozen: true }); };
  LAB.gen = function (name) { const g = RG.newGen(1); T5M.unpack(g, name === 'pre' ? S.gen : S.models[name].gen); return g; };
  LAB.mode = function (name) { return S.models[name].mode; };
  LAB.fresh = function (name, o) {
    const m = S.models[name], gen = LAB.gen(name);
    const ret = m.mode === 'closed' ? null : new RG.Dense(bert(m.q || S.dprQ), LAB.D(), { frozen: !(o && o.trainQ) });
    return new RG.Model(gen, ret, LAB.P, { mode: (o && o.mode) || m.mode, K: (o && o.K) || 5 });
  };
  LAB.model = function (name) { return memo['m' + name] || (memo['m' + name] = LAB.fresh(name)); };
  // the pre-trained generator with the toy DPR retriever, before any RAG fine-tuning
  LAB.untrained = function (mode, trainQ) { const ret = new RG.Dense(bert(S.dprQ), LAB.D(), { frozen: !trainQ }); return new RG.Model(LAB.gen('pre'), ret, LAB.P, { mode: mode, K: 5 }); };
  LAB.bm = function () { return memo.bm || (memo.bm = WK.BM25(LAB.P)); };
  // passage as HTML: title / text, answer words marked
  const esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  LAB.pHtml = function (p, mark) {
    let t = esc(p.text); (mark || []).forEach(function (a) { t = t.replace(new RegExp('\\b' + a + '\\b', 'g'), '<mark>' + a + '</mark>'); });
    return '<b>' + esc(p.title) + '</b> / ' + t;
  };
  // fixed test questions for menus: one per relation and wording
  LAB.pickQA = function (n) { const seen = {}, out = []; LAB.T.qa.test.forEach(function (q) { const k = q.rel + '|' + q.x.split(' ').slice(0, 3).join(' '); if (!seen[k] && out.length < (n || 15)) { seen[k] = 1; out.push(q); } }); return out; };
  LAB.timeit = function (fn) { const t0 = performance.now(), r = fn(); return { r: r, ms: performance.now() - t0 }; };
})();
