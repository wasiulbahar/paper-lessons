/* common.js: glue between the toy (BT, TW, FT) and the widgets (window.TB).
   - TB.model(name): a stored toy from toy-weights.js ('base' = toy BERT pre-trained with MLM + NSP, 'ltr' = toy left-to-right LM,
     'qa' = the toy BERT fine-tuned on toy span QA, 'sent' = fine-tuned on toy sentiment). Each call returns the same cached object.
   - TB.fresh(cfg): an untrained toy BERT of the same family. TB.copy(name): a private copy that may be fine-tuned.
   - TB.input(a, b): "[CLS] a [SEP] (b [SEP])" as tokens, ids and segment ids, from plain text (b optional).
   - TB.parse(text): the same from text that may already contain [CLS], [SEP], [MASK] and "|" between the two sentences.
   - TB.unknown(toks): the first token that is not in Tiny World's vocabulary, or null.
   - TB.fill(model, x): for every [MASK] in x, the probabilities over the vocabulary. TB.top(p, k): the k best tokens.
   - TB.R: results of the offline toy experiments (toy-results.js). */
(function () {
  'use strict';
  const TB = window.TB = {}, cache = {};
  TB.has = function (n) { return !!(window.BW && window.BW[n]); };
  TB.model = function (n) {
    if (cache[n]) return cache[n];
    const st = window.BW && window.BW[n]; if (!st) throw new Error('stored toy model ' + n + ' is missing');
    const m = new BT.Model(Object.assign({}, st.cfg)); (st.heads || []).forEach(function (h) { m.addHead(h[0], h[1]); });
    BT.unpack(m, st.w); m.stored = n; return (cache[n] = m);
  };
  TB.copy = function (n) { const m = TB.model(n).clone(); m.stored = null; return m; };
  TB.fresh = function (cfg) { return new BT.Model(Object.assign({ V: TW.V, H: 32, L: 2, A: 4, P: 32, drop: 0.1, seed: 1 }, cfg || {})); };
  TB.pack = function (toks, nA) { const segs = toks.map(function (_, i) { return nA != null && i > nA + 1 ? 1 : 0; }); return { toks: toks, ids: TW.ids(toks), segs: segs, nA: nA }; };
  TB.input = function (a, b) {
    const ta = TW.tokenize(a), tb = b ? TW.tokenize(b) : null;
    const toks = ['[CLS]'].concat(ta, ['[SEP]'], tb ? tb.concat(['[SEP]']) : []);
    return TB.pack(toks, tb ? ta.length : null);
  };
  TB.parse = function (text) {
    const parts = String(text).replace(/\[CLS\]/g, ' ').split(/\[SEP\]|\|/).map(function (s) { return s.trim(); }).filter(Boolean);
    return TB.input(parts[0] || '', parts[1] || null);
  };
  TB.unknown = function (toks) { for (let i = 0; i < toks.length; i++) if (TW.idx[toks[i]] == null || toks[i] === '[UNK]') return toks[i]; return null; };
  TB.masks = function (x) { const p = []; x.toks.forEach(function (t, i) { if (t === '[MASK]') p.push(i); }); return p; };
  TB.fill = function (m, x, positions) { const pos = positions || TB.masks(x); return pos.length ? m.fillMask(x.ids, x.segs, pos) : []; };
  TB.top = function (p, k, skipSpecial) {
    const idx = p.map(function (_, i) { return i; }).filter(function (i) { return !skipSpecial || !TW.isSpecial(TW.vocab[i]); });
    idx.sort(function (a, b) { return p[b] - p[a]; });
    return idx.slice(0, k || 5).map(function (i) { return { t: TW.vocab[i], p: p[i], id: i }; });
  };
  TB.err = function (out, toks) {
    const u = TB.unknown(toks); if (!u) return false;
    out.innerHTML = '⚠ “' + TU.esc(u) + '” is not in Tiny World’s vocabulary. Words it knows: ' + TW.vocab.filter(function (w) { return !TW.isSpecial(w) && w.indexOf('##') < 0; }).join(', ') + ', plus the endings ' + TW.vocab.filter(function (w) { return w.indexOf('##') === 0; }).join(' ') + '.';
    return true;
  };
  TB.R = function () { return window.BR || {}; };
  TB.EX = {
    mask1: 'the [MASK] barks . it eats the bone .',
    mask2: 'the cat sleeps in the [MASK] .',
    mask3: 'tom was upset because the film was [MASK] .',
    mask4: 'ann [MASK] the duck . it can swim .',
    mask5: 'the bird eats the [MASK] . it can [MASK] .'
  };
  // a Tiny World sentence picker + free text box; calls on(text)
  TB.picker = function (ctr, list, start, on, label) {
    let cur = start || list[0];
    const sel = Book.select(ctr, label || 'example:', list, cur, function (v) { cur = v; inp.value = v; on(cur); });
    const inp = Book.el('input', { type: 'text', value: cur, style: 'flex:1;min-width:200px;font:13px var(--font-mono);padding:4px 6px' }, ctr);
    inp.addEventListener('change', function () { cur = inp.value; on(cur); });
    return { go: function () { on(cur); }, get: function () { return cur; }, set: function (v) { cur = v; inp.value = v; on(cur); } };
  };
})();
