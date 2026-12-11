/* common.js: glue between the toy GPT (GP, gpt.js), Step World (SW, stepworld.js), the stored toys (toy-weights.js, window.GWT),
   the offline results (toy-results.js, window.GR) and the widgets (window.GC).
   - GC.model(name): a stored toy, cached. GC.SIZES lists them smallest first; GC.MAIN is the one most widgets open.
   - GC.sizes(): [{name, params, cfg}] of the stored toys. GC.label(name): "toy-M (2 layers, width 32, 27,104 weights)".
   - GC.fixed(): the book's eight fixed exemplars (exported by sw.fixed_exemplars) as SW problems.
   - GC.solve(m, prompt, style, maxnew): greedy decoding from a word list, stopping after "so N ." → {words, answer, steps}.
   - GC.chips(parent, words, o): a prompt or output drawn as token chips; o.from marks where the model's own output starts.
   - GC.R(): offline results. GC.bad(out, msg): a friendly input error. */
(function () {
  'use strict';
  const Book = window.Book, el = Book.el, GC = window.GC = {}, cache = {};
  GC.has = function (n) { return !!(window.GWT && window.GWT[n || GC.MAIN]); };
  GC.SIZES = window.GWT ? Object.keys(window.GWT).filter(function (k) { return !window.GWT[k].extra; }).sort(function (a, b) { return window.GWT[a].params - window.GWT[b].params; }) : [];
  GC.MAIN = GC.SIZES[GC.SIZES.length - 1];
  GC.info = function (n) { return window.GWT[n]; };
  GC.sizes = function () { return GC.SIZES.map(function (n) { return { name: n, params: GC.info(n).params, cfg: GC.info(n).cfg }; }); };
  GC.model = function (n) {
    n = n || GC.MAIN; if (cache[n]) return cache[n];
    const st = window.GWT && window.GWT[n]; if (!st) throw new Error('stored toy model ' + n + ' is missing');
    const m = new GP.Model(Object.assign({}, st.cfg)); GP.unpack(m, st.w); m.stored = n; return (cache[n] = m);
  };
  GC.short = function (n) { return 'toy-' + n.toUpperCase(); };
  GC.label = function (n) { const c = GC.info(n).cfg; return GC.short(n) + ' (' + c.L + ' layers, width ' + c.H + ', ' + TU.int(GC.info(n).params) + ' weights)'; };
  GC.fresh = function (cfg) { return new GP.Model(Object.assign({ V: SW.V, H: 32, L: 2, A: 4, P: 256, seed: 1, init: 0.1 }, cfg || {})); };
  GC.R = function () { return window.GR || {}; };
  GC.fixed = function () { return (GC.R().fixed || []).map(function (e) { return { start: e[0], ops: e[1], vals: SW.vals(e[0], e[1]) }; }); };
  GC.bad = function (out, msg) { out.innerHTML = '<span style="color:var(--muted)">⚠ ' + msg + '</span>'; };
  // greedy decoding (the paper's decoding, §3.1). Stops after "so N ." or when the window is full.
  GC.solve = function (m, prompt, maxnew, o) {
    o = o || {}; const ids = SW.ids(prompt), out = [], P = m.cfg.P;
    for (let t = 0; t < maxnew && ids.length < P; t++) {
      const p = m.next(ids), id = o.calc ? o.calc(ids, p) : GP.argmax(p);
      ids.push(id); out.push(SW.VOCAB[id]);
      const n = out.length; if (n >= 3 && out[n - 1] === '.' && out[n - 3] === 'so') break;
      if (o.stopEarly && n >= 2 && out[n - 2] === 'so') break;
    }
    return { words: out, answer: SW.parse(out) };
  };
  GC.maxnew = function (style, k) { return style === 'std' ? 6 : 6 * k + 12; };
  // a question for the toy: 8 fixed exemplars in `style` + the query
  GC.ask = function (m, q, style, ex) { const pr = SW.prompt(ex || GC.fixed(), style, q); return Object.assign({ prompt: pr }, GC.solve(m, pr, GC.maxnew(style, q.ops.length))); };
  // chips; o.from = index where model output begins; o.hi {i: colour}
  GC.chips = function (parent, words, o) {
    o = o || {}; const box = el('div', { style: 'display:flex;flex-wrap:wrap;gap:3px;margin:6px 0;font-family:var(--font-mono)' }, parent);
    words.forEach(function (w, i) {
      const out = o.from != null && i >= o.from, num = /^\d+$/.test(w), op = SW.OPS.indexOf(w) >= 0;
      const st = 'min-width:1.4em;text-align:center;' + (op ? 'background:var(--accent-soft);' : '') + (w === 'Q' || w === '|' ? 'margin-left:6px;' : '') + (out ? 'border-color:' + TU.C.orange + ';background:' + TU.rgba(TU.C.orange, 0.16) + ';' : '') + (o.hi && o.hi[i] ? 'background:' + o.hi[i] + ';' : '') + (num || op ? '' : 'color:var(--muted);');
      const c = el('span', { class: 'chip', text: w, style: st }, box); if (o.title) c.title = o.title(i);
      if (o.on) { c.style.cursor = 'pointer'; c.addEventListener('click', function () { o.on(i); }); }
    });
    return box;
  };
  GC.styleSel = function (ctr, v, on, list) { return Book.select(ctr, 'prompt style:', (list || SW.STYLES).map(function (s) { return { value: s, label: SW.NAMES[s] }; }), v, on); };
  GC.sizeSel = function (ctr, v, on) { return Book.select(ctr, 'toy model:', GC.SIZES.map(function (n) { return { value: n, label: GC.label(n) }; }), v, on); };
  GC.random = function (seed, k) { return SW.problem(GP.rng(seed), k); };
})();
