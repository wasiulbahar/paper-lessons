/* common.js: glue between the toy (TF, TOY) and the widgets (window.TB).
   - TB.model(name): a stored, trained toy Transformer from toy-weights.js (e.g. 'base', the toy translator).
   - TB.fresh(cfg): an untrained toy of the same family.
   - TB.translate(model, words, beam): English words → French words, with the encoder–decoder attention of the last layer.
   - TB.trace(model, en, fr): every kept intermediate of one sentence pair (embeddings, attention maps per layer and head, layer outputs).
   - TB.EX: example sentences of the toy language. */
(function () {
  'use strict';
  const TB = window.TB = {};
  const cache = {};
  TB.has = function (name) { return !!(window.TF_W && window.TF_W[name]); };
  TB.cfgOf = function (name) { return window.TF_W[name].cfg; };
  TB.model = function (name) {
    if (cache[name]) return cache[name];
    if (!TB.has(name)) throw new Error('stored toy model ' + name + ' is missing');
    const st = window.TF_W[name], m = new TF.Model(Object.assign({}, st.cfg));
    TF.unpack(m, st.w); m.stored = name;
    return (cache[name] = m);
  };
  TB.fresh = function (cfg) { return new TF.Model(Object.assign({ V: TOY.voc.size, d: 32, h: 4, dff: 128, N: 2, eos: 1, bos: 2, drop: 0.1, ls: 0.1, seed: 1 }, cfg || {})); };
  TB.split = function (s) { return String(s).trim().split(/\s+/).filter(Boolean); };
  TB.check = function (words) {
    for (let i = 0; i < words.length; i++) if (TOY.voc.idx[words[i]] == null || TOY.enWords.indexOf(words[i]) < 0) return '“' + words[i] + '” is not an English word of the toy language';
    if (!words.length) return 'type a toy sentence first';
    return null;
  };
  TB.translate = function (m, en, B) {
    const src = TOY.voc.enc(en).concat([1]);
    const ids = B && B > 1 ? m.beam(src, B, 0.6, src.length + 8).best.ids : m.greedy(src, src.length + 8).ids;
    return { fr: TOY.voc.dec(ids), ids: ids };
  };
  // teacher-forced trace of a pair: keep has enc.tok, enc.in, e{l}.sa.A, d{l}.sa.A, d{l}.ca.A (arrays [head][i][j]), layer outputs
  TB.trace = function (m, en, fr) {
    const p = TOY.fromWords(en, fr), o = m.pair(p.s, p.t, { grad: false, keep: true });
    return { en: en.concat(['<eos>']), fr: fr.concat(['<eos>']), din: ['<s>'].concat(fr), keep: o.keep, nll: o.loss.nll };
  };
  TB.EX = {
    cat: 'the cat sees the dog .',
    area: 'the agreement likes the European economic area .',
    man: 'the man sees the white house .',
    adj: 'the black cat likes the green tree .',
    plural: 'the red cars want the French books .',
    long: 'the cat likes the red woman and the men see the black European city in the green area .'
  };
  TB.ref = function (en) { const t = TOY.translate(en); return t.error ? null : t.fr; };
  TB.words = function (ids) { return ids.map(function (i) { return TOY.voc.words[i]; }); };
})();
