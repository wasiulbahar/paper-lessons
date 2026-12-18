/* lab.js: helpers shared by this book's widgets (window.LAB).
   - LAB.W: Tiny Wiki (wiki.js, seed 21), the corpus HyDE searches; LAB.P its passages; LAB.QS the three test query sets (hyde.js).
   - LAB.enc(name): a toy encoder f ('base' = lesson 21's toy BERT before contrastive training, 'enc' = the toy Contriever,
     'encB' = a toy Contriever trained on another Tiny Wiki, 'ft' = the toy Contriever-ft), from toy-weights.js (window.HYW).
   - LAB.index(name): every passage's vector under that encoder (computed once, in the browser).
   - LAB.gen(name): a toy writer ('d48' = the main one; 'd32', 'd16' smaller; 'K' = lesson 22's pre-trained generator, instruction-tuned).
   - LAB.write(task, qi, o): N sampled hypothetical documents for a test query (cached per writer, seed and temperature).
   - LAB.hyde(enc, task, q, docs, withQ): the HyDE vector (Eq. 7 or 8) and its ranking. LAB.bm(): BM25. LAB.dpr(): lesson 21's DPR. */
(function () {
  'use strict';
  const LAB = window.LAB = {}, BT = window.BT, WK = window.WK, RG = window.RG, T5M = window.T5M, DP = window.DP, HY = window.HY, S = window.HYW;
  LAB.W = WK.build(21); LAB.P = LAB.W.passages; LAB.QS = HY.querySets(LAB.W, ['test']);
  LAB.TASKS = [{ value: 'qa', label: 'questions' }, { value: 'claim', label: 'claims' }, { value: 'list', label: 'lists' }];
  const memo = {};
  LAB.has = function () { return !!S; };
  const bert = function (w) { const m = new BT.Model(Object.assign({}, S.bertCfg)); BT.unpack(m, w); return m; };
  LAB.enc = function (name) { return memo['e' + name] || (memo['e' + name] = new HY.Enc(bert(S.enc[name]))); };
  LAB.freshEnc = function (name) { return new HY.Enc(bert(S.enc[name || 'base'])); };
  LAB.index = function (name, enc) { return memo['i' + name] || (memo['i' + name] = LAB.P.map(function (p) { return (enc || LAB.enc(name)).embed(HY.pToks(p)); })); };
  LAB.gen = function (name) {
    if (memo['g' + name]) return memo['g' + name];
    const G = S.gen[name], g = new T5M.Model(Object.assign({ V: RG.V, seed: 1, bos: RG.BOS, eos: RG.EOS }, RG.GEN, G.cfg)); T5M.unpack(g, G.w);
    return (memo['g' + name] = g);
  };
  LAB.bm = function () { return memo.bm || (memo.bm = WK.BM25(LAB.P)); };
  LAB.dpr = function () {
    if (memo.dpr) return memo.dpr;
    const net = new DP.BiEncoder(bert(S.dprQ), bert(S.dprP));
    return (memo.dpr = { net: net, idx: LAB.P.map(function (p) { return net.embedP(p); }) });
  };
  // N hypothetical documents for query qi of a test set, sorted by log-probability (cached)
  LAB.write = function (task, qi, o) {
    o = Object.assign({ gen: 'd48', n: 8, seed: 1, temp: 0.7 }, o || {});
    const key = ['w', o.gen, task, qi, o.n, o.seed, o.temp].join('|');
    if (memo[key]) return memo[key];
    const q = LAB.QS[task][qi], r = BT.rng(1000 * o.seed + qi);
    return (memo[key] = HY.generate(LAB.gen(o.gen), task, q.q, o.n, r, { temp: o.temp }).map(function (d) { return { ids: d.ids, lp: d.lp, toks: HY.dToks(d.ids), text: RG.text(d.ids) }; }));
  };
  // the HyDE vector (Eq. 7: docs only; Eq. 8: docs and the query) and its ranking under an encoder
  LAB.hyde = function (encName, q, docs, withQ) {
    const e = LAB.enc(encName), vs = docs.map(function (d) { return e.embed(d.toks); });
    const vq = e.embed(HY.qToks(q)); if (withQ) vs.push(vq);
    const v = HY.mean(vs), rk = HY.rank(v, LAB.index(encName));
    return { v: v, vq: vq, vs: vs, rank: rk };
  };
  LAB.queryRank = function (encName, q) { return HY.rank(LAB.enc(encName).embed(HY.qToks(q)), LAB.index(encName)); };
  LAB.rankOf = function (ids, rel) { for (let i = 0; i < ids.length; i++) if (rel.indexOf(ids[i]) >= 0) return i + 1; return ids.length + 1; };
  // menus
  LAB.qMenu = function (task, n) { return LAB.QS[task].slice(0, n || 20).map(function (q, i) { return { value: i, label: q.q }; }); };
  // passage as HTML: title / text, chosen words marked
  const esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  LAB.esc = esc;
  LAB.pHtml = function (p, mark) {
    let t = esc(p.text); (mark || []).forEach(function (a) { t = t.replace(new RegExp('\\b' + a + '\\b', 'g'), '<mark>' + a + '</mark>'); });
    return '<b>' + esc(p.title) + '</b> / ' + t;
  };
  // a generated document as HTML: the true answer (if given) marked, title in bold
  LAB.dHtml = function (text, mark) {
    const k = text.indexOf(' / '); let h = k >= 0 ? '<b>' + esc(text.slice(0, k)) + '</b> / ' + esc(text.slice(k + 3)) : esc(text);
    (mark || []).forEach(function (a) { h = h.replace(new RegExp('\\b' + a + '\\b', 'g'), '<mark>' + a + '</mark>'); });
    return h;
  };
  LAB.R = window.HYR;   // stored toy results (toy-results.js)
  LAB.cos = function (a, b) { return BT.dot(a, b) / Math.sqrt(BT.dot(a, a) * BT.dot(b, b) || 1); };
})();
