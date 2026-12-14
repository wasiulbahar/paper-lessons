/* toy.js: "Tiny World", the made-up corpus and tasks of this book (window.TW). Everything here is a toy, not the paper's data.
   - TW.vocab: a WordPiece vocabulary of 5 specials, whole words and "##" pieces (the real one has 30,522 entries; Paper §3: "30,000").
   - TW.basic(text) / TW.wordpiece(word, trace) / TW.tokenize(text): the two-stage tokenizer of tokenization.py (BasicTokenizer: lower case and
     split off punctuation; WordpieceTokenizer: greedy longest-match-first, "##" for pieces inside a word, [UNK] if no piece fits).
   - TW.doc(r): one document (several sentences about one animal, or about one person's day, where each thing was good or bad and the person felt happy or upset).
   - TW.pair(r, docs): a pre-training example as create_instances_from_document builds it: [CLS] A [SEP] B [SEP], segment ids 0/1, and
     B the real next sentence 50% of the time (IsNext) or a sentence from another document (NotNext).
   - TW.mask(r, tokens, o): create_masked_lm_predictions: choose round(15% · length) positions (not [CLS]/[SEP], at most 20), then
     80% → [MASK], 10% → random token, 10% → unchanged.
   - TW.sentiment(...), TW.qa(...): the fine-tuning tasks (a review's polarity; who / what / where questions with an answer span). */
(function (root) {
  'use strict';
  const TW = root.TW = {};
  const R = root.BT ? root.BT.rng : null;

  TW.ANIMALS = {
    dog: { sound: 'barks', food: 'bone', home: 'house', move: 'run' },
    cat: { sound: 'meows', food: 'fish', home: 'box', move: 'jump' },
    bird: { sound: 'sings', food: 'seed', home: 'tree', move: 'fly' },
    cow: { sound: 'moos', food: 'grass', home: 'farm', move: 'walk' },
    duck: { sound: 'quacks', food: 'bread', home: 'pond', move: 'swim' }
  };
  TW.PEOPLE = ['tom', 'ann', 'sam', 'mia', 'ben'];
  TW.THINGS = ['food', 'film', 'park', 'game', 'book'];
  TW.POS = ['good', 'great', 'lovely', 'nice', 'fun', 'tasty'];
  TW.NEG = ['bad', 'awful', 'dull', 'nasty', 'boring', 'poor'];
  // the sentiment task trains on the first three adjectives of each list and tests on the last three (seen only in pre-training)
  TW.POS_TRAIN = TW.POS.slice(0, 3); TW.POS_TEST = TW.POS.slice(3); TW.NEG_TRAIN = TW.NEG.slice(0, 3); TW.NEG_TEST = TW.NEG.slice(3);

  const SPECIAL = ['[PAD]', '[UNK]', '[CLS]', '[SEP]', '[MASK]'];
  const WORDS = ['the', 'a', 'it', 'is', 'was', 'in', 'on', 'and', 'because', 'too', 'very', 'can', 'not', 'he', 'she', 'with', 'day', 'today',
    'who', 'what', 'where', 'does', 'do', '?', '.', ',',
    'dog', 'cat', 'bird', 'cow', 'duck', 'bark', 'meow', 'sing', 'moo', 'quack', 'bone', 'fish', 'seed', 'grass', 'bread',
    'house', 'box', 'tree', 'farm', 'pond', 'run', 'jump', 'fly', 'walk', 'swim', 'eat', 'sleep', 'like', 'feed', 'play', 'fed',
    'tom', 'ann', 'sam', 'mia', 'ben', 'food', 'film', 'park', 'game', 'book', 'happy', 'upset',
    'good', 'great', 'lovely', 'nice', 'fun', 'tasty', 'bad', 'awful', 'dull', 'nasty', 'boring', 'poor', 'un', 'friend'];
  const PIECES = ['##s', '##ed', '##d', '##ing', '##er', '##ly', '##y', '##happy', '##able'];
  TW.vocab = SPECIAL.concat(WORDS, PIECES);
  TW.idx = {}; TW.vocab.forEach(function (w, i) { TW.idx[w] = i; });
  TW.PAD = 0; TW.UNK = 1; TW.CLS = 2; TW.SEP = 3; TW.MASK = 4;
  TW.V = TW.vocab.length;
  TW.isSpecial = function (t) { return SPECIAL.indexOf(t) >= 0; };
  TW.normal = TW.vocab.filter(function (w) { return !TW.isSpecial(w); });           // tokens a random replacement may use

  // ---------- tokenizer (tokenization.py) ----------
  TW.basic = function (text) {                       // BasicTokenizer: lower case, keep [SPECIAL] tokens, split off punctuation
    const out = [];
    String(text).split(/\s+/).filter(Boolean).forEach(function (w) {
      if (/^\[[A-Z]+\]$/.test(w)) { out.push(w); return; }
      w = w.toLowerCase(); let cur = '';
      for (const ch of w) { if (/[.,!?;:'"()\-]/.test(ch)) { if (cur) out.push(cur); out.push(ch); cur = ''; } else cur += ch; }
      if (cur) out.push(cur);
    });
    return out;
  };
  // greedy longest-match-first (WordpieceTokenizer.tokenize L308–360). trace: list of {try, hit} for the stepper widget
  TW.wordpiece = function (word, trace, vocabIdx) {
    const V = vocabIdx || TW.idx;
    if (V[word] != null) { if (trace) trace.push({ t: word, hit: true }); return [word]; }
    const chars = Array.from(word), out = []; let start = 0;
    if (chars.length > 100) return ['[UNK]'];
    while (start < chars.length) {
      let end = chars.length, cur = null;
      while (start < end) {
        let sub = chars.slice(start, end).join(''); if (start > 0) sub = '##' + sub;
        const hit = V[sub] != null; if (trace) trace.push({ t: sub, hit: hit });
        if (hit) { cur = sub; break; }
        end--;
      }
      if (cur == null) return ['[UNK]'];               // is_bad: the whole word becomes [UNK]
      out.push(cur); start = end;
    }
    return out;
  };
  TW.tokenize = function (text, vocabIdx) { const out = []; TW.basic(text).forEach(function (w) { (TW.isSpecial(w) ? [w] : TW.wordpiece(w, null, vocabIdx)).forEach(function (p) { out.push(p); }); }); return out; };
  TW.ids = function (toks) { return toks.map(function (t) { return TW.idx[t] != null ? TW.idx[t] : TW.UNK; }); };
  TW.toks = function (ids) { return ids.map(function (i) { return TW.vocab[i] || '[UNK]'; }); };
  TW.detok = function (toks) { return toks.join(' ').replace(/ ##/g, ''); };

  // ---------- the corpus ----------
  function animalSentences(r, a, who) {
    const A = TW.ANIMALS[a], s = [];
    const subj = function (k) { return k === 0 || r() < 0.5 ? 'the ' + a : 'it'; };
    const kinds = r.shuffle([0, 1, 2, 3, 4, 5]).slice(0, 3 + r.int(2));
    kinds.forEach(function (k, i) {
      if (k === 0) s.push(subj(i) + ' ' + A.sound + ' .');
      if (k === 1) s.push(subj(i) + ' eats the ' + A.food + ' .');
      if (k === 2) s.push(subj(i) + ' sleeps in the ' + A.home + ' .');
      if (k === 3) s.push(subj(i) + ' can ' + A.move + ' .');
      if (k === 4) s.push(who + ' likes the ' + a + ' .');
      if (k === 5) s.push(who + ' feeds the ' + a + ' .');
    });
    return s;
  }
  // a person's day: each sentence says how one thing was (good or bad, chosen per sentence) and, most of the time, how the
  // person felt because of it. The feeling must be guessed from the adjective next to it, not copied from elsewhere in the story.
  function daySentences(r, who) {
    const s = [], things = r.shuffle(TW.THINGS.slice()).slice(0, 2 + r.int(2));
    things.forEach(function (t) {
      const good = r() < 0.5, a = r.pick(good ? TW.POS : TW.NEG), emo = good ? 'happy' : 'upset', k = r.int(5);
      if (k <= 1) s.push(who + ' was ' + emo + ' because the ' + t + ' was ' + a + ' .');
      else if (k <= 3) s.push('the ' + t + ' was ' + a + ' and ' + who + ' was ' + emo + ' .');
      else s.push('the ' + t + ' was very ' + a + ' .');
    });
    return s;
  }
  // a document: list of sentences (each a list of WordPiece tokens) and its topic
  TW.doc = function (r) {
    const who = r.pick(TW.PEOPLE);
    if (r() < TW.ANIMAL_FRAC) { const a = r.pick(Object.keys(TW.ANIMALS)); return { topic: a, sents: animalSentences(r, a, who).map(function (s) { return TW.tokenize(s); }) }; }
    return { topic: 'day', sents: daySentences(r, who).map(function (s) { return TW.tokenize(s); }) };
  };
  TW.ANIMAL_FRAC = 0.55;
  TW.corpus = function (n, seed) { const r = R(seed || 1), out = []; for (let i = 0; i < n; i++) out.push(TW.doc(r)); return out; };

  // ---------- pre-training examples (create_pretraining_data.py) ----------
  // A = one or more consecutive sentences, B = what follows (IsNext, label 0 as in the code) or text from another document (NotNext, label 1)
  TW.pair = function (r, docs, d, o) {
    o = o || {}; const doc = docs[d], n = doc.sents.length;
    const aEnd = 1 + r.int(Math.max(1, n - 1)), A = [].concat.apply([], doc.sents.slice(0, aEnd));
    let B, label;
    if (aEnd >= n || r() < 0.5) {
      let k = r.int(docs.length); for (let t = 0; t < 10 && k === d; t++) k = r.int(docs.length);
      const od = docs[k]; B = od.sents[r.int(od.sents.length)].slice(); label = 1; B.topic = od.topic;
    } else { B = doc.sents[aEnd].slice(); label = 0; }
    const maxTok = (o.maxLen || 32) - 3;
    while (A.length + B.length > maxTok) { if (A.length > B.length) A.shift(); else B.pop(); }   // truncate_seq_pair (toy: from the front of A, back of B)
    const toks = ['[CLS]'].concat(A, ['[SEP]'], B, ['[SEP]']), segs = toks.map(function (_, i) { return i <= A.length + 1 ? 0 : 1; });
    return { toks: toks, segs: segs, nsp: label, topicA: doc.topic, topicB: label ? (B.topic || '?') : doc.topic };
  };
  // o: {rate 0.15, pMask 0.8, pSame 0.1, pRnd 0.1, maxPred 20}
  TW.mask = function (r, toks, o) {
    o = Object.assign({ rate: 0.15, pMask: 0.8, pSame: 0.1, pRnd: 0.1, maxPred: 20 }, o || {});
    const cand = []; toks.forEach(function (t, i) { if (t !== '[CLS]' && t !== '[SEP]') cand.push(i); });
    r.shuffle(cand);
    const k = Math.min(o.maxPred, Math.max(1, Math.round(toks.length * o.rate)));
    const chosen = cand.slice(0, k).sort(function (a, b) { return a - b; }), out = toks.slice(), how = {};
    chosen.forEach(function (i) {
      const u = r();
      if (u < o.pMask) { out[i] = '[MASK]'; how[i] = 'mask'; }
      else if (u < o.pMask + o.pSame) { how[i] = 'same'; }
      else { out[i] = r.pick(TW.normal); how[i] = 'rnd'; }
    });
    return { toks: out, pos: chosen, labels: chosen.map(function (i) { return toks[i]; }), how: how };
  };
  TW.example = function (r, docs, o) {
    const p = TW.pair(r, docs, r.int(docs.length), o), m = TW.mask(r, p.toks, o);
    return { ids: TW.ids(m.toks), segs: p.segs, mpos: m.pos, mlab: TW.ids(m.labels), nsp: p.nsp, toks: m.toks, orig: p.toks, how: m.how };
  };

  // ---------- fine-tuning tasks ----------
  // sentiment (SST-2-like, single sentence): "[CLS] the film was lovely . [SEP]" → 1 positive / 0 negative
  TW.review = function (r, adjs) {
    const a = r.pick(adjs), t = r.pick(TW.THINGS), k = r.int(3);
    const s = k === 0 ? 'the ' + t + ' was ' + a + ' .' : k === 1 ? 'the ' + t + ' was very ' + a + ' .' : 'it was a ' + a + ' ' + t + ' .';
    return s;
  };
  TW.sentiment = function (n, seed, split) {
    const r = R(seed), out = [], P = split === 'test' ? TW.POS_TEST : split === 'all' ? TW.POS : TW.POS_TRAIN, N = split === 'test' ? TW.NEG_TEST : split === 'all' ? TW.NEG : TW.NEG_TRAIN;
    for (let i = 0; i < n; i++) { const y = i % 2; out.push(TW.single(TW.review(r, y ? P : N), y)); }
    return out;
  };
  TW.single = function (text, y) { const t = ['[CLS]'].concat(TW.tokenize(text), ['[SEP]']); return { text: text, toks: t, ids: TW.ids(t), segs: t.map(function () { return 0; }), y: y }; };
  TW.pairInput = function (a, b) {
    const ta = TW.tokenize(a), tb = TW.tokenize(b), t = ['[CLS]'].concat(ta, ['[SEP]'], tb, ['[SEP]']);
    return { toks: t, ids: TW.ids(t), segs: t.map(function (_, i) { return i <= ta.length + 1 ? 0 : 1; }), nA: ta.length };
  };
  // span QA (SQuAD-like): question = segment A, passage = segment B; answer = token span inside the passage
  TW.qaItem = function (r) {
    const as = r.shuffle(Object.keys(TW.ANIMALS)).slice(0, 2), ps = r.shuffle(TW.PEOPLE.slice()).slice(0, 2), facts = [];
    as.forEach(function (a, i) {
      const A = TW.ANIMALS[a], who = ps[i];
      facts.push({ s: who + ' feeds the ' + a + ' .', q: 'who feeds the ' + a + ' ?', ans: who });
      facts.push({ s: 'the ' + a + ' eats the ' + A.food + ' .', q: 'what does the ' + a + ' eat ?', ans: 'the ' + A.food });
      facts.push({ s: 'the ' + a + ' sleeps in the ' + A.home + ' .', q: 'where does the ' + a + ' sleep ?', ans: 'in the ' + A.home });
    });
    const used = r.shuffle(facts.slice()).slice(0, 3 + r.int(2)), f = r.pick(used);
    return TW.qaBuild(f.q, used.map(function (x) { return x.s; }).join(' '), f.ans);
  };
  TW.qaBuild = function (q, passage, ans) {
    const x = TW.pairInput(q, passage), at = TW.tokenize(ans), off = x.nA + 2;
    let s = -1;
    if (ans) for (let i = off; i + at.length <= x.toks.length - 1; i++) { let ok = true; for (let j = 0; j < at.length; j++) if (x.toks[i + j] !== at[j]) { ok = false; break; } if (ok) { s = i; break; } }
    return Object.assign(x, { q: q, passage: passage, ans: ans, s: s, e: s < 0 ? -1 : s + at.length - 1, off: off });
  };
  TW.qaSet = function (n, seed) { const r = R(seed), out = []; for (let i = 0; i < n; i++) out.push(TW.qaItem(r)); return out; };
  // SQuAD 2.0-like: with probability pNull the question asks about an animal that is not in the passage; its answer is the span
  // that starts and ends at [CLS] (position 0), as in §4.3
  TW.qaItem2 = function (r, pNull) {
    const x = TW.qaItem(r); if (r() >= pNull) return x;
    const here = Object.keys(TW.ANIMALS).filter(function (a) { return x.passage.indexOf(' ' + a + ' ') >= 0 || x.passage.indexOf('the ' + a) === 0; });
    const away = Object.keys(TW.ANIMALS).filter(function (a) { return here.indexOf(a) < 0; }), a = r.pick(away), k = r.int(3);
    const q = k === 0 ? 'who feeds the ' + a + ' ?' : k === 1 ? 'what does the ' + a + ' eat ?' : 'where does the ' + a + ' sleep ?';
    const y = TW.qaBuild(q, x.passage, ''); y.s = 0; y.e = 0; y.ans = ''; return y;
  };
  TW.qaSet2 = function (n, seed, pNull) { const r = R(seed), out = []; for (let i = 0; i < n; i++) out.push(TW.qaItem2(r, pNull == null ? 1 / 3 : pNull)); return out; };

  // ---------- example sentences for widgets ----------
  TW.EX = {
    fig2: '[CLS] my dog is cute [SEP] he likes playing [SEP]',
    hairy: 'my dog is hairy',
    toy: 'the dog barks . it eats the bone .'
  };
})(typeof window !== 'undefined' ? window : globalThis);
