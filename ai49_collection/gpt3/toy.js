/* toy.js: "Code World", the made-up data of this book (window.GW). Everything here is a toy, not the paper's data.
   A document is a list of lines "c>f;" (GW.WL = 1 letter per word; the code supports longer words for experiments). Every line of one document uses the same hidden cipher: a table that replaces
   each of the 8 letters a–h by another letter (a permutation, so 8! = 40,320 possible ciphers).
   Four ciphers have a name (same, next, prev, flip). A document that uses a named cipher may start with a one-token task
   description ("next:"); all other documents start with the neutral token "^".
   One fifth of all ciphers (GW.isHeld) are never used to write training text.
   - GW.vocab / GW.text / GW.pretty: the 15-token vocabulary and conversions.
   - GW.cipher(rnd, held): a random cipher. GW.encode(map, word): the coded word.
   - GW.doc(rnd, o): one training document as token ids.
   - GW.prompt(map, demos, query, desc): the tokens of a zero / one / few-shot prompt.
   - GW.lookup(demos, map, query): the look-up learner: what a perfect reader of the examples knows about the query.
   - GW.ideal(K): its expected exact-match accuracy with K examples.
   - GW.answer(model, ids): the model's greedy completion (GW.WL letters). GW.curve / GW.accuracy: exact-match accuracy. */
(function (root) {
  'use strict';
  const GW = root.GW = {}, GP = root.GP, N = 8, WL = (typeof process !== 'undefined' && process.env && +process.env.WL) || 1;
  GW.WL = WL; GW.PR = (typeof process !== 'undefined' && process.env && +process.env.PR) || 0.5;
  GW.N = N;
  GW.LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const id8 = [0, 1, 2, 3, 4, 5, 6, 7];
  GW.NAMED = [
    { name: 'same', tok: 'same:', map: id8.slice(), say: 'copy every letter unchanged' },
    { name: 'next', tok: 'next:', map: id8.map(function (i) { return (i + 1) % N; }), say: 'replace every letter by the next one in the alphabet (h wraps round to a)' },
    { name: 'prev', tok: 'prev:', map: id8.map(function (i) { return (i + N - 1) % N; }), say: 'replace every letter by the one before it (a wraps round to h)' },
    { name: 'flip', tok: 'flip:', map: id8.map(function (i) { return N - 1 - i; }), say: 'mirror the alphabet: a↔h, b↔g, c↔f, d↔e' }
  ];
  GW.vocab = GW.LETTERS.concat(['>', ';', '^'], GW.NAMED.map(function (o) { return o.tok; }));
  GW.idx = {}; GW.vocab.forEach(function (t, i) { GW.idx[t] = i; });
  GW.V = GW.vocab.length; GW.ARROW = 8; GW.END = 9; GW.START = 10; GW.DESC = 11; GW.LINE = 2 * WL + 2; GW.MAXK = (typeof process !== 'undefined' && process.env && +process.env.MAXK) || 8; GW.P = 1 + GW.LINE * (GW.MAXK + 1);
  GW.named = function (name) { return GW.NAMED.filter(function (c) { return c.name === name; })[0]; };
  GW.nameOf = function (map) { const c = GW.NAMED.filter(function (c) { return c.map.join() === map.join(); })[0]; return c ? c.name : null; };
  // held-out ciphers: a fixed fifth of all 40,320, chosen by a checksum of the whole table (no named cipher is held out)
  GW.isHeld = function (map) { let s = 0; for (let i = 0; i < N; i++) s += (i + 1) * map[i] * (map[(i + 1) % N] + 1); return s % 5 === 0 && !GW.nameOf(map); };
  GW.cipher = function (rnd, held) { for (;;) { const m = rnd.shuffle(id8.slice()); if (held == null || GW.isHeld(m) === held) return m; } };
  GW.word = function (rnd) { const w = []; for (let j = 0; j < WL; j++) w.push(rnd.int(N)); return w; };
  GW.parseWord = function (s) { s = String(s).trim().toLowerCase(); if (s.length !== WL || !/^[a-h]+$/.test(s)) return null; return Array.from(s).map(function (c) { return GW.idx[c]; }); };
  GW.show = function (w) { return w.map(function (i) { return GW.LETTERS[i]; }).join(''); };
  GW.encode = function (map, w) { return w.map(function (i) { return map[i]; }); };
  GW.line = function (map, w) { return w.concat([GW.ARROW], GW.encode(map, w), [GW.END]); };
  // tokens of a prompt: [description or ^], the demonstration lines, then the query and ">" (the model must continue with the code).
  // desc: a description token string such as 'next:' (it need not match the cipher: you may lie to the model), or null
  GW.prompt = function (map, demos, query, desc) {
    let ids = [desc ? GW.idx[desc] : GW.START];
    demos.forEach(function (w) { ids = ids.concat(GW.line(map, w)); });
    return query ? ids.concat(query, [GW.ARROW]) : ids;
  };
  // one training document. Half use a random (not held-out) cipher and no description; a quarter a named cipher with its
  // description; a quarter a named cipher without it.
  GW.doc = function (rnd, o) {
    o = o || {}; const u = rnd(); let map, desc = null;
    if (u < (o.pRandom == null ? GW.PR : o.pRandom)) map = GW.cipher(rnd, false);
    else { const c = rnd.pick(GW.NAMED); map = c.map; if (rnd() < 0.5) desc = c.tok; }
    const ws = []; for (let i = 0; i <= GW.MAXK; i++) ws.push(GW.word(rnd));
    return { map: map, desc: desc, words: ws, ids: GW.prompt(map, ws, null, desc) };
  };
  GW.text = function (ids) { return ids.map(function (i) { return GW.vocab[i]; }).join(' '); };
  GW.pretty = function (ids) { return ids.map(function (i) { return i === GW.END ? '\n' : i === GW.START ? '' : i >= GW.DESC ? GW.vocab[i] + '\n' : GW.vocab[i]; }).join(''); };

  // ---------- the look-up learner ----------
  // What a perfect reader of the examples knows. For each query letter: its code if that letter occurred in an example, else null;
  // free = how many code letters are still unused. p = its chance of a fully right answer when it guesses unused codes evenly
  // (two different new letters cannot share a code).
  GW.lookup = function (demos, map, query) {
    const seen = {}; demos.forEach(function (w) { w.forEach(function (i) { seen[i] = map[i]; }); });
    const known = query.map(function (i) { return seen[i] != null ? seen[i] : null; });
    let free = N - Object.keys(seen).length, p = 1; const fresh = {};
    query.forEach(function (i) { if (seen[i] == null && !fresh[i]) { fresh[i] = 1; p *= 1 / free; free--; } });
    return { known: known, seen: seen, free: N - Object.keys(seen).length, p: p };
  };
  // expected exact-match accuracy of the look-up learner with K examples (Monte-Carlo with a fixed seed, 4,000 prompts)
  const memo = {};
  GW.ideal = function (K) {
    if (memo[K] != null) return memo[K];
    const rnd = GP.rng(77 + K); let tot = 0; const n = 4000;
    for (let s = 0; s < n; s++) { const map = GW.cipher(rnd), demos = []; for (let k = 0; k < K; k++) demos.push(GW.word(rnd)); tot += GW.lookup(demos, map, GW.word(rnd)).p; }
    return (memo[K] = tot / n);
  };

  // ---------- asking a model ----------
  // greedy completion of GW.WL letters after a prompt ending in ">": {word, p (probability of the whole answer), steps: [probs over the vocabulary]}
  GW.answer = function (model, ids, o) {
    const cur = ids.slice(), word = [], steps = []; let p = 1;
    for (let j = 0; j < WL; j++) { const pr = model.next(cur, o), t = GP.argmax(pr.slice(0, N)); steps.push(pr); word.push(t); p *= pr[t]; cur.push(t); }
    return { word: word, p: p, steps: steps };
  };
  // which = 'random' (not held-out), 'held', or a cipher name
  GW.pick = function (rnd, which) { return which === 'held' ? GW.cipher(rnd, true) : which === 'random' || !which ? GW.cipher(rnd, false) : GW.named(which).map; };
  // Exact-match accuracy at every K = 0..MAXK from whole documents (line k of a document has k examples before it); n documents,
  // one forward pass each. Letters are read off with the true previous letters in place, which equals greedy decoding whenever the answer is right.
  // o: {which, desc (true = give the named cipher's description), n, seed, opts}
  GW.curve = function (model, o) {
    o = o || {}; const rnd = GP.rng(o.seed || 5), n = o.n || 100, ok = new Array(GW.MAXK + 1).fill(0);
    for (let i = 0; i < n; i++) {
      const map = GW.pick(rnd, o.which), ws = []; for (let k = 0; k <= GW.MAXK; k++) ws.push(GW.word(rnd));
      const ids = GW.prompt(map, ws, null, o.desc ? GW.named(o.which).tok : null), pr = model.probs(ids, null, o.opts);
      for (let k = 0; k <= GW.MAXK; k++) { const base = 1 + k * GW.LINE + WL + 1; let good = true; for (let j = 0; j < WL; j++) if (GP.argmax(pr[base + j - 1].slice(0, N)) !== ids[base + j]) good = false; if (good) ok[k]++; }
    }
    return ok.map(function (v) { return v / n; });
  };
  // mean loss (nats per token) on the answer letters only and on all tokens, over n fresh documents
  GW.loss = function (model, o) {
    o = o || {}; const rnd = GP.rng(o.seed || 6), n = o.n || 50; let all = 0, ans = 0;
    for (let i = 0; i < n; i++) { const d = GW.doc(rnd, o), r = model.lm(d.ids, { grad: false }); all += r.loss.v[0] / n; const at = GW.answerPos(d.ids.length); let s = 0; at.forEach(function (t) { s += r.loss.nll[t - 1]; }); ans += s / at.length / n; }
    return { all: all, answers: ans };
  };
  // token indices of the answer letters in a document (the tokens the examples can help to predict)
  GW.answerPos = function (len) { const at = []; for (let t = 1; t < len; t++) { const j = (t - 1) % GW.LINE; if (j > WL && j <= 2 * WL) at.push(t); } return at; };
})(typeof window !== 'undefined' ? window : globalThis);
