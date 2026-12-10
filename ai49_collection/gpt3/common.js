/* common.js: glue between the toy (GP, GW), its stored weights and results, and the widgets (window.GC).
   - GC.model(name): a stored toy GPT from toy-weights.js (window.GWT). GC.SIZES lists them from smallest to largest; GC.MAIN is the one
     most widgets open. Each call returns the same cached object. GC.fresh(cfg): an untrained toy of the same family.
   - GC.R: results of the offline toy experiments (toy-results.js, window.GR).
   - GC.words(text): "a d" → [[0],[3]] or null if any word is not GW.WL letters from a–h.
   - GC.cipherFrom(text): an 8-letter cipher string such as "bcdefgha" → table, or null.
   - GC.chips(parent, ids, o): a prompt drawn as rows of token chips (one line of Code World per row).
   - GC.cipherPicker(ctr, on): a select of ciphers (named, random, held-out, your own).
   - GC.bad(out, msg): show a friendly input error. */
(function () {
  'use strict';
  const Book = window.Book, el = Book.el, GC = window.GC = {}, cache = {};
  GC.SIZES = ['xs', 's', 'm', 'l']; GC.MAIN = 'l';
  GC.has = function (n) { return !!(window.GWT && window.GWT[n]); };
  GC.info = function (n) { return window.GWT[n]; };
  GC.model = function (n) {
    n = n || GC.MAIN; if (cache[n]) return cache[n];
    const st = window.GWT && window.GWT[n]; if (!st) throw new Error('stored toy model ' + n + ' is missing');
    const m = new GP.Model(Object.assign({}, st.cfg)); GP.unpack(m, st.w); m.stored = n; return (cache[n] = m);
  };
  GC.fresh = function (cfg) { return new GP.Model(Object.assign({ V: GW.V, H: 32, L: 2, A: 4, P: GW.P, seed: 1, init: 0.1 }, cfg || {})); };
  GC.short = function (n) { return 'toy-' + (n === 'one' ? '1' : n.toUpperCase()); };
  GC.label = function (n) { const c = GC.info(n).cfg; return GC.short(n) + ' (' + c.L + ' layer' + (c.L > 1 ? 's' : '') + ', width ' + c.H + ', ' + TU.int(GC.info(n).params) + ' weights)'; };
  GC.R = function () { return window.GR || {}; };
  GC.words = function (text) {
    const parts = String(text).trim().split(/[\s,;]+/).filter(Boolean), out = [];
    for (let i = 0; i < parts.length; i++) { const w = GW.parseWord(parts[i]); if (!w) return null; out.push(w); }
    return out;
  };
  GC.cipherFrom = function (text) {
    const s = String(text).trim().toLowerCase(); if (!/^[a-h]{8}$/.test(s)) return null;
    const m = Array.from(s).map(function (c) { return GW.idx[c]; }); return new Set(m).size === 8 ? m : null;
  };
  GC.cipherText = function (map) { return GW.show(map); };
  GC.bad = function (out, msg) { out.innerHTML = '<span style="color:var(--muted)">⚠ ' + msg + '</span>'; };
  // token chips. o.hi: {index: css colour}; o.title(i); o.on(i); o.answer: number of trailing tokens drawn as "model output"
  GC.chips = function (parent, ids, o) {
    o = o || {}; const box = el('div', { style: 'display:flex;flex-direction:column;gap:3px;margin:6px 0' }, parent); let row = null;
    ids.forEach(function (id, i) {
      if (!row) row = el('div', { class: 'tokrow', style: 'gap:3px;flex-wrap:wrap' }, box);
      const isAns = o.answer && i >= ids.length - o.answer, t = GW.vocab[id];
      const st = 'font-family:var(--font-mono);min-width:1.2em;text-align:center;' + (id >= GW.DESC ? 'background:var(--accent-soft);border-color:var(--accent);' : '') + (id === GW.ARROW || id === GW.END || id === GW.START ? 'color:var(--muted);' : '') + (isAns ? 'border-color:' + TU.C.orange + ';background:' + TU.rgba(TU.C.orange, 0.18) + ';font-weight:700;' : '') + (o.hi && o.hi[i] ? 'background:' + o.hi[i] + ';' : '') + (o.on ? 'cursor:pointer;' : '');
      const c = el('span', { class: 'chip', text: id === GW.END ? '⏎' : t, style: st }, row);
      if (o.title) c.title = o.title(i); if (o.on) c.addEventListener('click', function () { o.on(i); });
      if (id === GW.END || id >= GW.DESC) row = null;
    });
    return box;
  };
  GC.CIPHERS = [{ value: 'random', label: 'a random cipher' }, { value: 'held', label: 'a held-out cipher (never in training)' }].concat(GW.NAMED.map(function (c) { return { value: c.name, label: 'the named cipher “' + c.name + '”' }; }));
  // a seeded prompt: {map, demos, query}
  GC.sample = function (which, K, seed) {
    const r = GP.rng(seed || 1), map = GW.pick(r, which), demos = []; for (let k = 0; k < K; k++) demos.push(GW.word(r));
    return { map: map, demos: demos, query: GW.word(r) };
  };
  GC.tableHtml = function (map) { return GW.LETTERS.map(function (l, i) { return l + '→' + GW.LETTERS[map[i]]; }).join(' '); };
})();
