/* common.js: glue between the toy T5 (T5M, t5.js), Tiny Zoo (ZOO, zoo.js), the stored weights (window.TWT, toy-weights.js) and
   the offline results (window.TR, toy-results.js). window.TC:
   - TC.model(name): a stored model, cached. Names: 'pre' (pre-trained with the baseline objective), 'ask', 'gram', 'trans' (it fine-tuned).
   - TC.fresh(seed): an untrained toy T5 of the same shape.
   - TC.enc(text): Tiny Zoo words → ids, or null with TC.unknown set to the first unknown word.
   - TC.out(ids): ids → display string. TC.chips(parent, words, o): words as chips (sentinels and Zooish styled). */
(function () {
  'use strict';
  const Book = window.Book, el = Book.el, U = window.TU, Z = window.ZOO, TC = window.TC = {}, cache = {};
  TC.has = function (n) { return !!(window.TWT && window.TWT[n]); };
  TC.model = function (n) {
    if (cache[n]) return cache[n];
    const st = window.TWT && window.TWT[n]; if (!st) throw new Error('stored toy model ' + n + ' is missing');
    return (cache[n] = T5M.unpack(new T5M.Model(Object.assign({ V: Z.V }, st.cfg)), st.w));
  };
  TC.cfg = function () { return Object.assign({ V: Z.V }, window.TWT.pre.cfg); };
  TC.fresh = function (seed) { return new T5M.Model(Object.assign(TC.cfg(), { seed: seed || 1 })); };
  TC.enc = function (text) {
    const ws = Z.split(text.toLowerCase().replace(/([.?:])/g, ' $1 ')), out = [];
    for (let i = 0; i < ws.length; i++) {
      let w = ws[i]; if (Z.ID[w] == null && Z.ID[w + '~'] != null) w = w + '~';
      if (Z.ID[w] == null) { TC.unknown = ws[i]; return null; } out.push(Z.ID[w]);
    }
    return out;
  };
  TC.out = function (ids) { return ids.map(function (i) { return Z.show(Z.WORDS[i]); }).join(' '); };
  TC.chips = function (parent, words, o) {
    o = o || {};
    return U.words(parent, words.map(function (w, i) {
      const sent = /^<[XYZ]\d*>$|^<[A-Z]>$/.test(w), zz = w.slice(-1) === '~';
      return { w: Z.show ? Z.show(w) : w, title: o.title ? o.title(i) : '', on: o.on ? function () { o.on(i); } : null, style: (sent ? 'background:' + U.rgba(U.C.orange, 0.22) + ';border-color:' + U.C.orange + ';font-weight:600;' : zz ? 'font-style:italic;background:' + U.rgba(U.C.teal, 0.14) + ';' : w === '<M>' ? 'background:' + U.rgba(U.C.purple, 0.2) + ';' : '') + (o.hi && o.hi[i] ? o.hi[i] : '') };
    }), o.label);
  };
  TC.R = function () { return window.TR || {}; };
  TC.pctf = function (x) { return x == null ? '–' : Math.round(100 * x) + '%'; };
  // greedy answer with per-step top-k
  TC.answer = function (m, ids, k) {
    const g = m.greedy(ids, 12);
    return { ids: g.ids, steps: g.rows.map(function (row) { return row.map(function (p, i) { return [i, p]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, k || 5); }) };
  };
})();
