/* toy.js: this book's toy data (window.TOY). Toys, not WMT 2014.
   1. "Petit monde": the toy English→French language of lesson 7 (Bahdanau attention), reused so the two books can be compared.
      It has the two phenomena attention must handle: adjective–noun reordering ("the European economic area" → "la zone économique
      européenne") and articles that depend on the next word (le / la / l' / les). Sentences: clauses "NP verb NP [with/in NP]" joined by "and".
      Like the paper's English–German setup (§5.1, a shared source–target vocabulary), source and target words share ONE vocabulary,
      so one embedding matrix serves the encoder, the decoder and the pre-softmax layer (§3.4).
   2. Digit tasks for live training: copy, reverse and sort a short list of digits. */
(function (root) {
  'use strict';
  const TOY = root.TOY = {};
  const NOUNS = [
    ['cat', 'cats', 'chat', 'chats', 'm', 0], ['dog', 'dogs', 'chien', 'chiens', 'm', 0], ['man', 'men', 'homme', 'hommes', 'm', 1],
    ['woman', 'women', 'femme', 'femmes', 'f', 0], ['house', 'houses', 'maison', 'maisons', 'f', 0], ['tree', 'trees', 'arbre', 'arbres', 'm', 1],
    ['car', 'cars', 'voiture', 'voitures', 'f', 0], ['city', 'cities', 'ville', 'villes', 'f', 0], ['area', 'areas', 'zone', 'zones', 'f', 0],
    ['bank', 'banks', 'banque', 'banques', 'f', 0], ['school', 'schools', 'école', 'écoles', 'f', 1], ['plane', 'planes', 'avion', 'avions', 'm', 1],
    ['book', 'books', 'livre', 'livres', 'm', 0], ['agreement', 'agreements', 'accord', 'accords', 'm', 1]
  ];
  const ADJ = {
    green: ['vert', 'verte', 'verts', 'vertes'], red: ['rouge', 'rouge', 'rouges', 'rouges'], black: ['noir', 'noire', 'noirs', 'noires'],
    white: ['blanc', 'blanche', 'blancs', 'blanches'], European: ['européen', 'européenne', 'européens', 'européennes'],
    economic: ['économique', 'économique', 'économiques', 'économiques'], French: ['français', 'française', 'français', 'françaises']
  };
  const VERBS = [[['sees', 'see'], ['voit', 'voient']], [['likes', 'like'], ['aime', 'aiment']], [['finds', 'find'], ['trouve', 'trouvent']], [['wants', 'want'], ['veut', 'veulent']]];
  const PREPS = [['with', 'avec'], ['in', 'dans']];
  TOY.NOUNS = NOUNS; TOY.ADJ = ADJ; TOY.VERBS = VERBS;
  TOY.article = function (noun, plural) { return plural ? 'les' : noun[5] ? "l'" : noun[4] === 'm' ? 'le' : 'la'; };
  // a noun phrase with alignment links [enIndex, frIndex]
  TOY.np = function (noun, plural, adjs) {
    adjs = adjs || [];
    const en = ['the'].concat(adjs, [plural ? noun[1] : noun[0]]), form = (noun[4] === 'f' ? 1 : 0) + (plural ? 2 : 0);
    const fr = [TOY.article(noun, plural), plural ? noun[3] : noun[2]].concat(adjs.slice().reverse().map(function (a) { return ADJ[a][form]; }));
    const L = en.length, links = [[0, 0], [L - 1, 0], [L - 1, 1]];
    adjs.slice().reverse().forEach(function (a, k) { links.push([L - 2 - k, 2 + k]); });
    return { en: en, fr: fr, links: links, plural: plural };
  };
  function npRandom(r) {
    const noun = r.pick(NOUNS), plural = r() < 0.3, k = r() < 0.45 ? 0 : r() < 0.7 ? 1 : 2, keys = Object.keys(ADJ), adjs = [];
    while (adjs.length < k) { const a = r.pick(keys); if (adjs.indexOf(a) < 0) adjs.push(a); }
    return TOY.np(noun, plural, adjs);
  }
  function clause(r, pp) {
    const a = npRandom(r), v = r.pick(VERBS), b = npRandom(r), en = [], fr = [], links = [];
    const push = function (p) { const e0 = en.length, f0 = fr.length; p.en.forEach(function (w) { en.push(w); }); p.fr.forEach(function (w) { fr.push(w); }); p.links.forEach(function (l) { links.push([e0 + l[0], f0 + l[1]]); }); };
    push(a); links.push([en.length, fr.length]); en.push(v[0][a.plural ? 1 : 0]); fr.push(v[1][a.plural ? 1 : 0]); push(b);
    if (r() < (pp == null ? 0.35 : pp)) { const p = r.pick(PREPS); links.push([en.length, fr.length]); en.push(p[0]); fr.push(p[1]); push(npRandom(r)); }
    return { en: en, fr: fr, links: links };
  }
  // a sentence of about `len` English words (clauses joined by "and", ending in ".")
  TOY.sentence = function (r, len) {
    const en = [], fr = [], links = [];
    do {
      if (en.length) { links.push([en.length, fr.length]); en.push('and'); fr.push('et'); }
      const c = clause(r), e0 = en.length, f0 = fr.length;
      c.en.forEach(function (w) { en.push(w); }); c.fr.forEach(function (w) { fr.push(w); }); c.links.forEach(function (l) { links.push([e0 + l[0], f0 + l[1]]); });
    } while (en.length + 6 < len);
    links.push([en.length, fr.length]); en.push('.'); fr.push('.');
    return { en: en, fr: fr, links: links };
  };
  // the toy language's exact French for an English word list ({fr, links} or {error})
  TOY.translate = function (en) {
    if (!en.length) return { error: 'type a toy sentence first' };
    const fr = [], links = []; let i = 0;
    const nounOf = function (w) { for (let k = 0; k < NOUNS.length; k++) { if (NOUNS[k][0] === w) return [NOUNS[k], false]; if (NOUNS[k][1] === w) return [NOUNS[k], true]; } return null; };
    const verbOf = function (w) { for (let k = 0; k < VERBS.length; k++) { const q = VERBS[k][0].indexOf(w); if (q >= 0) return [VERBS[k], q]; } return null; };
    while (i < en.length) {
      const w = en[i];
      if (w === 'the') {
        const adjs = []; let j = i + 1;
        while (j < en.length && ADJ[en[j]]) { adjs.push(en[j]); j++; }
        const nn = j < en.length ? nounOf(en[j]) : null;
        if (!nn) return { error: 'after “the” the toy expects adjectives and then a noun (at word ' + (j + 1) + ')' };
        const np = TOY.np(nn[0], nn[1], adjs), f0 = fr.length;
        np.fr.forEach(function (x) { fr.push(x); }); np.links.forEach(function (l) { links.push([i + l[0], f0 + l[1]]); });
        i = j + 1; continue;
      }
      const vb = verbOf(w);
      if (vb) { links.push([i, fr.length]); fr.push(vb[0][1][vb[1]]); i++; continue; }
      const simple = { and: 'et', '.': '.', with: 'avec', in: 'dans' }[w];
      if (simple) { links.push([i, fr.length]); fr.push(simple); i++; continue; }
      return { error: '“' + w + '” is not a word of the toy language' };
    }
    return { fr: fr, links: links };
  };

  // one shared vocabulary: 0 <pad>, 1 <eos>, 2 <s> (the decoder's start symbol), then every English and French word
  function vocab(words) {
    const w = ['<pad>', '<eos>', '<s>'], idx = {};
    words.forEach(function (x) { if (w.indexOf(x) < 0) w.push(x); }); w.forEach(function (x, i) { idx[x] = i; });
    return { words: w, idx: idx, size: w.length, pad: 0, eos: 1, bos: 2,
      enc: function (s) { return s.map(function (x) { if (idx[x] == null) throw new Error('not in the toy vocabulary: ' + x); return idx[x]; }); },
      dec: function (ids) { return ids.filter(function (i) { return i > 2; }).map(function (i) { return w[i]; }); } };
  }
  const enW = ['the', 'and', '.', 'with', 'in'], frW = ['le', 'la', "l'", 'les', 'et', '.', 'avec', 'dans'];
  NOUNS.forEach(function (n) { enW.push(n[0], n[1]); frW.push(n[2], n[3]); });
  Object.keys(ADJ).forEach(function (a) { enW.push(a); ADJ[a].forEach(function (f) { if (frW.indexOf(f) < 0) frW.push(f); }); });
  VERBS.forEach(function (v) { enW.push(v[0][0], v[0][1]); frW.push(v[1][0], v[1][1]); });
  TOY.enWords = enW; TOY.frWords = frW;
  TOY.voc = vocab(enW.concat(frW));
  TOY.pair = function (r, len) { const s = TOY.sentence(r, len); s.s = TOY.voc.enc(s.en).concat([1]); s.t = TOY.voc.enc(s.fr).concat([1]); return s; };
  TOY.fromWords = function (en, fr) { return { en: en, fr: fr, s: TOY.voc.enc(en).concat([1]), t: TOY.voc.enc(fr).concat([1]) }; };
  // a stream of training pairs with English length in [lo, hi]
  TOY.stream = function (seed, lo, hi) { const r = root.TF.rng(seed); return function () { let p; do { p = TOY.pair(r, lo + r.int(hi - lo + 1)); } while (p.en.length > hi || p.en.length < lo); return p; }; };
  TOY.testSet = function (seed, n, lo, hi) { const g = TOY.stream(seed, lo, hi), out = []; for (let i = 0; i < n; i++) out.push(g()); return out; };

  // digit tasks: tokens 0 <pad>, 1 <eos>, 2 <s>, 3..12 = digits 0..9
  TOY.digits = {
    size: 13, eos: 1, bos: 2,
    word: function (id) { return id === 1 ? '<eos>' : id === 2 ? '<s>' : id === 0 ? '<pad>' : String(id - 3); },
    task: { copy: function (a) { return a.slice(); }, reverse: function (a) { return a.slice().reverse(); }, sort: function (a) { return a.slice().sort(function (x, y) { return x - y; }); } },
    example: function (r, task, lo, hi) { const n = lo + r.int(hi - lo + 1), a = []; for (let i = 0; i < n; i++) a.push(r.int(10)); const b = TOY.digits.task[task](a); return { a: a, b: b, s: a.map(function (x) { return x + 3; }).concat([1]), t: b.map(function (x) { return x + 3; }).concat([1]) }; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
