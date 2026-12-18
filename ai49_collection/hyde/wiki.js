/* wiki.js: "Tiny Wiki", this book's toy open-domain QA world (window.WK). Everything here is a toy, not the paper's data.
   - WK.vocab / WK.tokenize: a WordPiece vocabulary (whole words and "##" pieces) and the BERT tokenizer (BasicTokenizer, then greedy
     longest-match-first WordPiece, as in lesson 9). Made-up names are split into pieces: "kalo" → ka ##lo.
   - WK.world(seed): 100 people and 36 towns with made-up names; each person has a job, a home town and a birth town, each town a river,
     a region and a mayor. WK.articles: one "Wikipedia article" per entity, a list of sentences.
   - WK.passages: every article cut into passages of two sentences, each prepended with its title and [SEP] (Paper §4.1).
   - WK.questions(split, style): questions with answers. style 'para' words them differently from the passages (like Natural Questions);
     style 'copy' copies a passage sentence and swaps the answer for a question word (like SQuAD, where annotators saw the passage).
   - WK.hasAnswer(passage, answers): token-level answer matching, as has_answer in the code (dpr/data/qa_validation.py L98–125).
   - WK.BM25: Okapi BM25 over whole words with k1 = 0.9 and b = 0.4 (the paper's Lucene settings, footnote 9), with a small stop-word list.
   - WK.pretrainPair / WK.mask: masked-LM + next-sentence examples from the articles, for pre-training the toy BERT. */
(function (root) {
  'use strict';
  const WK = root.WK = {};
  const R = function (s) { return root.BT.rng(s); };

  // ---------- vocabulary ----------
  const P_ON = ['ka', 'mo', 'li', 'ru', 'te', 'bo', 'sa', 'ni', 've', 'du'];                 // person names: onset + suffix
  const P_SUF = ['##ro', '##na', '##lo', '##vi', '##ta', '##mi', '##ku', '##se', '##pa', '##ze'];
  const T_ON = ['port', 'bel', 'kel', 'ash', 'gor', 'wil'];                                  // towns
  const T_SUF = ['##ford', '##ham', '##by', '##ton', '##wick', '##mere'];
  WK.JOBS = ['farmer', 'baker', 'singer', 'teacher', 'doctor', 'painter', 'fisher', 'builder', 'writer', 'tailor', 'driver', 'nurse'];
  WK.REGIONS = ['north', 'south', 'east', 'west'];
  WK.ANIMALS = { dog: 'barks', cat: 'meows', bird: 'sings', cow: 'moos', duck: 'quacks' };
  WK.THINGS = ['film', 'game', 'book', 'song', 'park'];
  const SPECIAL = ['[PAD]', '[UNK]', '[CLS]', '[SEP]', '[MASK]'];
  const WORDS = ['the', 'a', 'an', 'is', 'was', 'are', 'in', 'on', 'of', 'and', 'as', 'at', 'by', 'for', 'its', 'it', 'to', 'up', 'trade', 'known',
    'who', 'what', 'where', 'which', 'does', 'do', 'did', '?', '.', ',',
    'works', 'work', 'job', 'lives', 'live', 'home', 'house', 'town', 'born', 'birthplace', 'grew', 'grow', 'comes', 'from', 'place', 'native',
    'river', 'lies', 'runs', 'through', 'flows', 'region', 'part', 'country', 'mayor', 'leads', 'leader', 'head', 'has', 'have', 'keeps', 'pet', 'animal',
    'likes', 'loves', 'like', 'eats', 'sleeps', 'can', 'not', 'very', 'name', 'called', 'friend', 'with', 'knows', 'old', 'lie'].concat(
    WK.JOBS, WK.REGIONS, Object.keys(WK.ANIMALS), Object.keys(WK.ANIMALS).map(function (a) { return WK.ANIMALS[a]; }), WK.THINGS, P_ON, T_ON,
    ['ol', 'ev', 'um', 'ir', 'az', 'yen']);
  const PIECES = P_SUF.concat(T_SUF, ['##ra', '##s']);
  WK.vocab = SPECIAL.concat(WORDS, PIECES);
  WK.idx = {}; WK.vocab.forEach(function (w, i) { if (WK.idx[w] != null) throw new Error('duplicate token ' + w); WK.idx[w] = i; });
  WK.PAD = 0; WK.UNK = 1; WK.CLS = 2; WK.SEP = 3; WK.MASK = 4; WK.V = WK.vocab.length;
  WK.isSpecial = function (t) { return SPECIAL.indexOf(t) >= 0; };
  WK.normal = WK.vocab.filter(function (w) { return !WK.isSpecial(w); });

  // ---------- tokenizer (tokenization.py: BasicTokenizer, then WordpieceTokenizer) ----------
  WK.basic = function (text) {
    const out = [];
    String(text).split(/\s+/).filter(Boolean).forEach(function (w) {
      if (/^\[[A-Z]+\]$/.test(w)) { out.push(w); return; }
      w = w.toLowerCase(); let cur = '';
      for (const ch of w) { if (/[.,!?;:'"()\-]/.test(ch)) { if (cur) out.push(cur); out.push(ch); cur = ''; } else cur += ch; }
      if (cur) out.push(cur);
    });
    return out;
  };
  WK.wordpiece = function (word, trace) {
    const V = WK.idx;
    if (V[word] != null) { if (trace) trace.push({ t: word, hit: true }); return [word]; }
    const chars = Array.from(word), out = []; let start = 0;
    while (start < chars.length) {
      let end = chars.length, cur = null;
      while (start < end) {
        let sub = chars.slice(start, end).join(''); if (start > 0) sub = '##' + sub;
        const hit = V[sub] != null; if (trace) trace.push({ t: sub, hit: hit });
        if (hit) { cur = sub; break; }
        end--;
      }
      if (cur == null) return ['[UNK]'];
      out.push(cur); start = end;
    }
    return out;
  };
  WK.tokenize = function (text) { const out = []; WK.basic(text).forEach(function (w) { (WK.isSpecial(w) ? [w] : WK.wordpiece(w)).forEach(function (p) { out.push(p); }); }); return out; };
  WK.ids = function (toks) { return toks.map(function (t) { return WK.idx[t] != null ? WK.idx[t] : WK.UNK; }); };
  WK.detok = function (toks) { return toks.join(' ').replace(/ ##/g, ''); };
  WK.unknown = function (text) { return WK.basic(text).filter(function (w) { return !WK.isSpecial(w) && WK.wordpiece(w)[0] === '[UNK]'; }); };

  // ---------- the world ----------
  const word = function (on, suf) { return on + suf.slice(2); };
  WK.world = function (seed) {
    const r = R(seed || 21), people = [], towns = [];
    P_ON.forEach(function (o) { P_SUF.forEach(function (s) { people.push({ kind: 'person', name: word(o, s) }); }); });
    T_ON.forEach(function (o) { T_SUF.forEach(function (s) { towns.push({ kind: 'town', name: word(o, s) }); }); });
    const rivers = ['ol', 'ev', 'um', 'ir', 'az', 'yen'].map(function (x) { return [x, x + 'ra']; }).reduce(function (a, b) { return a.concat(b); }, []); // ol, olra, ev, evra, …
    r.shuffle(people); r.shuffle(towns);
    towns.forEach(function (t, i) { t.river = rivers[i % rivers.length]; t.region = WK.REGIONS[r.int(4)]; t.mayor = people[i].name; t.thing = r.pick(WK.THINGS); });
    people.forEach(function (p) {
      p.job = r.pick(WK.JOBS); p.home = r.pick(towns).name;
      do { p.born = r.pick(towns).name; } while (p.born === p.home);
      p.pet = r.pick(Object.keys(WK.ANIMALS)); p.likes = r.pick(WK.THINGS);
    });
    people.forEach(function (p) { p.friends = []; while (p.friends.length < 4) { const f = r.pick(people).name; if (f !== p.name && p.friends.indexOf(f) < 0) p.friends.push(f); } });
    // splits by entity (like questions about different topics): 70 / 10 / 20 people, 24 / 4 / 8 towns
    people.forEach(function (p, i) { p.split = i < 70 ? 'train' : i < 80 ? 'dev' : 'test'; });
    towns.forEach(function (t, i) { t.split = i < 24 ? 'train' : i < 28 ? 'dev' : 'test'; });
    return { people: people, towns: towns, rivers: rivers };
  };

  // fact sentences: each relation has several wordings; the article uses one at random
  WK.FACTS = {
    job: [['{n} works as a {a} .'], ['{n} is a {a} by trade .'], ['by trade , {n} is a {a} .']],
    home: [['{n} lives in {a} .'], ['{n} has a house in {a} .'], ['the home of {n} is in {a} .']],
    born: [['{n} was born in {a} .'], ['{n} grew up in {a} .'], ['{n} comes from {a} .']],
    river: [['{n} lies on the river {a} .'], ['the river {a} runs through {n} .'], ['the river {a} flows through {n} .']],
    region: [['{n} is in the {a} .'], ['{n} lies in the {a} of the country .']],
    mayor: [['the mayor of {n} is {a} .'], ['{a} leads {n} as mayor .'], ['{a} is the head of {n} .']]
  };
  // questions. 'para': worded unlike the passages (as people ask); 'copy': a fact sentence with the answer swapped for a question word
  WK.QUESTIONS = {
    job: ['what is the job of {n} ?', 'what does {n} do for work ?', 'what work does {n} do ?'],
    home: ['where does {n} live ?', 'what town is the home of {n} ?', 'in which town does {n} live ?'],
    born: ['what is the birthplace of {n} ?', 'where was {n} born ?', 'which town is {n} native to ?'],
    river: ['which river is at {n} ?', 'what river is {n} on ?', 'which river does {n} lie on ?'],
    mayor: ['who is the mayor of {n} ?', 'who leads {n} ?', 'who is the leader of {n} ?']
  };
  WK.COPY = { job: 'what', home: 'which town', born: 'which town', river: 'which', mayor: 'who' };
  WK.ASK = ['job', 'home', 'born', 'river', 'mayor'];        // asked relations (region, pet and likes only fill the passages)
  const fill = function (t, n, a) { return t.replace('{n}', n).replace('{a}', a); };

  WK.articles = function (W, seed) {
    const r = R((seed || 21) + 1), arts = [];
    W.people.forEach(function (p) {
      const s = [];
      ['job', 'home', 'born'].forEach(function (k) { const w = r.int(WK.FACTS[k].length); s.push({ rel: k, wording: w, text: fill(WK.FACTS[k][w][0], p.name, p[k]), ans: p[k] }); });
      s.push({ rel: 'pet', text: r() < 0.5 ? p.name + ' has a ' + p.pet + ' .' : 'the pet of ' + p.name + ' is a ' + p.pet + ' .' });
      if (r() < 0.6) s.push({ rel: 'pet2', text: 'the ' + p.pet + ' ' + WK.ANIMALS[p.pet] + ' .' });
      if (r() < 0.7) s.push({ rel: 'likes', text: p.name + ' likes the ' + p.likes + ' .' });
      p.friends.forEach(function (f) { const k = r.int(3); s.push({ rel: 'friend', text: k === 0 ? p.name + ' is a friend of ' + f + ' .' : k === 1 ? p.name + ' knows ' + f + ' .' : p.name + ' is an old friend of ' + f + ' .' }); });
      arts.push({ title: p.name, entity: p, sents: r.shuffle(s) });
    });
    W.towns.forEach(function (t) {
      const s = [];
      ['river', 'region', 'mayor'].forEach(function (k) { const w = r.int(WK.FACTS[k].length); s.push({ rel: k, wording: w, text: fill(WK.FACTS[k][w][0], t.name, t[k]), ans: t[k] }); });
      s.push({ rel: 'thing', text: t.name + ' is known for its ' + t.thing + ' .' });
      arts.push({ title: t.name, entity: t, sents: r.shuffle(s) });
    });
    return arts;
  };
  // passages: disjoint blocks of 2 sentences (the paper: 100 words), each "title [SEP] text"
  WK.passages = function (arts) {
    const P = [];
    arts.forEach(function (a, ai) {
      for (let i = 0; i < a.sents.length; i += 2) {
        const ss = a.sents.slice(i, i + 2);
        P.push({ id: P.length, art: ai, title: a.title, text: ss.map(function (x) { return x.text; }).join(' '), rels: ss.map(function (x) { return x.rel; }), split: a.entity.split });
      }
    });
    P.forEach(function (p) { p.toks = WK.tokenize(p.title).concat(['[SEP]'], WK.tokenize(p.text)); p.words = WK.basic(p.title + ' ' + p.text); });
    return P;
  };
  // questions about entities of one split; each knows its gold passage (the one stating the fact)
  WK.questions = function (W, arts, P, split, style, seed) {
    const r = R(seed || 5), Q = [];
    arts.forEach(function (a, ai) {
      if (a.entity.split !== split) return;
      a.sents.forEach(function (s) {
        if (WK.ASK.indexOf(s.rel) < 0) return;
        const gold = P.filter(function (p) { return p.art === ai && p.rels.indexOf(s.rel) >= 0; })[0].id;
        const mk = function (q, w) { Q.push({ q: q, answers: [s.ans], rel: s.rel, gold: gold, title: a.title, wording: w, style: style }); };
        if (style === 'copy') mk(s.text.replace(s.ans, WK.COPY[s.rel]).replace(' .', ' ?'), -1);
        else WK.QUESTIONS[s.rel].forEach(function (t, w) { mk(fill(t, a.title, ''), w); });
      });
    });
    return r.shuffle(Q);
  };
  WK.build = function (seed) {
    const W = WK.world(seed), A = WK.articles(W, seed), P = WK.passages(A);
    const B = { world: W, arts: A, passages: P };
    ['train', 'dev', 'test'].forEach(function (sp) { B[sp] = WK.questions(W, A, P, sp, 'para', 7); B[sp + 'Copy'] = WK.questions(W, A, P, sp, 'copy', 8); });
    return B;
  };

  // ---------- answer matching (has_answer, match_type 'string'): the answer's token sequence appears in the passage ----------
  WK.hasAnswer = function (p, answers) {
    const t = p.words;
    return answers.some(function (a) { const w = WK.basic(a); for (let i = 0; i + w.length <= t.length; i++) { let ok = true; for (let j = 0; j < w.length; j++) if (t[i + j] !== w[j]) { ok = false; break; } if (ok) return true; } return false; });
  };
  // top-k retrieval accuracy: share of questions with an answer-bearing passage in the top k
  WK.topk = function (Q, ranked, P, ks) {
    return ks.map(function (k) { let hit = 0; Q.forEach(function (q, i) { if (ranked[i].slice(0, k).some(function (id) { return WK.hasAnswer(P[id], q.answers); })) hit++; }); return hit / Q.length; });
  };

  // ---------- BM25 (Robertson and Zaragoza 2009), whole words, k1 = 0.9, b = 0.4 ----------
  WK.STOP = ['the', 'a', 'an', 'is', 'was', 'are', 'in', 'on', 'of', 'and', 'as', 'at', 'by', 'for', 'its', 'it', 'to', '?', '.', ',', '[sep]'];
  WK.BM25 = function (P, o) {
    o = Object.assign({ k1: 0.9, b: 0.4 }, o || {});
    const N = P.length, df = {}, docs = P.map(function (p) { const tf = {}; let len = 0; p.words.forEach(function (w) { if (WK.STOP.indexOf(w) >= 0) return; tf[w] = (tf[w] || 0) + 1; len++; }); Object.keys(tf).forEach(function (w) { df[w] = (df[w] || 0) + 1; }); return { tf: tf, len: len }; });
    const avg = docs.reduce(function (s, d) { return s + d.len; }, 0) / N;
    const idf = function (w) { const n = df[w] || 0; return Math.log(1 + (N - n + 0.5) / (n + 0.5)); };   // Lucene's BM25 idf
    return {
      k1: o.k1, b: o.b, avg: avg, df: df, N: N, idf: idf,
      terms: function (q) { return WK.basic(q).filter(function (w) { return WK.STOP.indexOf(w) < 0; }); },
      score: function (q, i) { const d = docs[i]; let s = 0; this.terms(q).forEach(function (w) { const f = d.tf[w] || 0; if (!f) return; s += idf(w) * f * (o.k1 + 1) / (f + o.k1 * (1 - o.b + o.b * d.len / avg)); }); return s; },
      parts: function (q, i) { const d = docs[i], self = this; return self.terms(q).map(function (w) { const f = d.tf[w] || 0; return { w: w, f: f, idf: idf(w), s: f ? idf(w) * f * (o.k1 + 1) / (f + o.k1 * (1 - o.b + o.b * d.len / avg)) : 0, len: d.len }; }); },
      rank: function (q) { const sc = P.map(function (_, i) { return [this.score(q, i), i]; }, this); sc.sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }); return sc; }
    };
  };

  // ---------- pre-training examples from the articles (create_pretraining_data.py, as in lesson 9) ----------
  WK.pretrainPair = function (r, arts, o) {
    o = o || {}; const d = r.int(arts.length), doc = arts[d].sents.map(function (s) { return WK.tokenize(s.text); }), n = doc.length;
    const aEnd = 1 + r.int(Math.max(1, n - 1)), A = [].concat.apply([], doc.slice(0, aEnd));
    let B, label;
    if (aEnd >= n || r() < 0.5) { let k = r.int(arts.length); for (let t = 0; t < 10 && k === d; t++) k = r.int(arts.length); const od = arts[k].sents; B = WK.tokenize(od[r.int(od.length)].text); label = 1; }
    else { B = doc[aEnd].slice(); label = 0; }
    const maxTok = (o.maxLen || 40) - 3;
    while (A.length + B.length > maxTok) { if (A.length > B.length) A.shift(); else B.pop(); }
    const toks = ['[CLS]'].concat(A, ['[SEP]'], B, ['[SEP]']), segs = toks.map(function (_, i) { return i <= A.length + 1 ? 0 : 1; });
    return { toks: toks, segs: segs, nsp: label };
  };
  WK.mask = function (r, toks, o) {
    o = Object.assign({ rate: 0.15, pMask: 0.8, pSame: 0.1, maxPred: 20 }, o || {});
    const cand = []; toks.forEach(function (t, i) { if (t !== '[CLS]' && t !== '[SEP]') cand.push(i); });
    r.shuffle(cand);
    const k = Math.min(o.maxPred, Math.max(1, Math.round(toks.length * o.rate)));
    const chosen = cand.slice(0, k).sort(function (a, b) { return a - b; }), out = toks.slice();
    chosen.forEach(function (i) { const u = r(); if (u < o.pMask) out[i] = '[MASK]'; else if (u >= o.pMask + o.pSame) out[i] = r.pick(WK.normal); });
    return { toks: out, pos: chosen, labels: chosen.map(function (i) { return toks[i]; }) };
  };
  WK.example = function (r, arts, o) {
    const p = WK.pretrainPair(r, arts, o), m = WK.mask(r, p.toks, o);
    return { ids: WK.ids(m.toks), segs: p.segs, mpos: m.pos, mlab: WK.ids(m.labels), nsp: p.nsp };
  };
})(typeof window !== 'undefined' ? window : global);
