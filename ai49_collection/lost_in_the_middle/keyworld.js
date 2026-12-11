/* keyworld.js: Key World, the book's toy key-value retrieval task (JS twin of _work/kw.py).
   A context holds k pairs like "c f : 3 7 ;" (key = 2 of 16 letters, value = 2 digits); the question "? c f :" asks for the value.
   Keys are distinct; about a third of the distractor keys share one letter with the asked key.
   - KW.example(r, k, gold): {pairs, gold}. KW.words(ex, place): {prompt, answer}; place 'after' (the paper's default) or 'both'
     (the question also before the pairs: query-aware contextualization, §4.2). KW.ids(words). KW.ntok(k, place). */
(function () {
  'use strict';
  const KW = window.KW = {};
  KW.LET = 'abcdefghijklmnop'.split(''); KW.DIG = '0123456789'.split('');
  KW.VOCAB = ['<pad>', '|', ':', ';', '?', '='].concat(KW.LET, KW.DIG);
  KW.ID = {}; KW.VOCAB.forEach(function (w, i) { KW.ID[w] = i; });
  KW.example = function (r, k, gold, hard) {
    hard = hard == null ? 1 / 3 : hard;
    const q = [r.int(16), r.int(16)], seen = {}, ks = []; seen[q.join(',')] = 1;
    while (ks.length < k - 1) {
      const kk = r() < hard ? (r() < 0.5 ? [q[0], r.int(16)] : [r.int(16), q[1]]) : [r.int(16), r.int(16)];
      if (!seen[kk.join(',')]) { seen[kk.join(',')] = 1; ks.push(kk); }
    }
    ks.splice(gold, 0, q);
    return { pairs: ks.map(function (kk) { return { key: kk, val: [r.int(10), r.int(10)] }; }), gold: gold };
  };
  KW.move = function (ex, gold) { const p = ex.pairs.slice(), g = p.splice(ex.gold, 1)[0]; p.splice(gold, 0, g); return { pairs: p, gold: gold }; };
  KW.words = function (ex, place) {
    const g = ex.pairs[ex.gold], qw = ['?', KW.LET[g.key[0]], KW.LET[g.key[1]]];
    let w = ['|'].concat(place === 'both' ? qw.concat(['=']) : []);
    ex.pairs.forEach(function (p) { w = w.concat([KW.LET[p.key[0]], KW.LET[p.key[1]], ':', KW.DIG[p.val[0]], KW.DIG[p.val[1]], ';']); });
    return { prompt: w.concat(qw, [':']), answer: [KW.DIG[g.val[0]], KW.DIG[g.val[1]]] };
  };
  KW.ids = function (ws) { return ws.map(function (w) { return KW.ID[w]; }); };
  KW.ntok = function (k, place) { return 1 + (place === 'both' ? 4 : 0) + 6 * k + 4 + 2; };
  KW.keyStr = function (p) { return KW.LET[p.key[0]] + KW.LET[p.key[1]]; };
  KW.valStr = function (p) { return KW.DIG[p.val[0]] + KW.DIG[p.val[1]]; };
})();
