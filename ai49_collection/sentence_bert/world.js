/* world.js: the toy sentence data of lesson 20 (window.NW). Everything here is a toy, made for this book.
   Every sentence is written from a known meaning (a "frame"), so labels can be computed instead of annotated:
   - NW.frame(r, kind) / NW.text(f, r): a random meaning and one of several ways to say it (Tiny World words of lesson 9).
       fact: an animal fact ("the dog barks .", "the dog can not run ."), pa: a person and an animal ("tom feeds the dog ."),
       day: how a thing was and how someone felt ("tom was happy because the film was great .").
   - NW.sim(f, g): a graded similarity 0..5 between two meanings (the toy's "STS gold"), defined by the rules below.
   - NW.nli(r): a premise, a hypothesis and the label entailment / contradiction / neutral (toy SNLI).
   - NW.stsSet / NW.nliSet / NW.tripletSet / NW.clsSet: seeded data sets; NW.sent(text) tokenises a single sentence. */
(function (root) {
  'use strict';
  const NW = root.NW = {}, TW = root.TW, R = root.BT.rng;
  const A = TW.ANIMALS, ANIMALS = Object.keys(A), RELS = ['sound', 'food', 'home', 'move'];
  NW.LABELS = ['contradiction', 'entailment', 'neutral'];           // NLIDataReader.get_labels(): contradiction 0, entailment 1, neutral 2
  NW.ANIMALS = ANIMALS; NW.RELS = RELS;
  const pick = function (r, a) { return a[Math.floor(r() * a.length)]; };
  const stem = { barks: 'bark', meows: 'meow', sings: 'sing', moos: 'moo', quacks: 'quack' };

  NW.frame = function (r, kind) {
    kind = kind || pick(r, ['fact', 'fact', 'pa', 'day', 'day']);
    if (kind === 'fact') return { kind: 'fact', animal: pick(r, ANIMALS), rel: pick(r, RELS), neg: r() < 0.2 };
    if (kind === 'pa') return { kind: 'pa', who: pick(r, TW.PEOPLE), verb: pick(r, ['likes', 'feeds']), animal: pick(r, ANIMALS), neg: r() < 0.2 };
    const pol = r() < 0.5 ? 1 : 0;
    return { kind: 'day', who: r() < 0.7 ? pick(r, TW.PEOPLE) : null, thing: pick(r, TW.THINGS), pol: pol, adj: pick(r, pol ? TW.POS : TW.NEG) };
  };
  // one surface form of a meaning
  NW.text = function (f, r) {
    if (f.kind === 'fact') {
      const a = f.as ? A[f.as] : A[f.animal], s = 'the ' + f.animal + ' ';   // f.as: say another animal's attribute (a false fact)
      if (!f.neg) {
        if (f.rel === 'sound') return s + a.sound + ' .';
        if (f.rel === 'food') return s + 'eats the ' + a.food + ' .';
        if (f.rel === 'home') return s + 'sleeps in the ' + a.home + ' .';
        return s + 'can ' + a.move + ' .';
      }
      if (f.rel === 'sound') return s + 'does not ' + stem[a.sound] + ' .';
      if (f.rel === 'food') return s + 'does not eat the ' + a.food + ' .';
      if (f.rel === 'home') return s + 'does not sleep in the ' + a.home + ' .';
      return s + 'can not ' + a.move + ' .';
    }
    if (f.kind === 'pa') {
      if (f.neg) return f.who + ' does not ' + (f.verb === 'likes' ? 'like' : 'feed') + ' the ' + f.animal + ' .';
      if (f.verb === 'likes') return f.who + ' likes the ' + f.animal + ' .';
      return f.who + (r && r() < 0.5 ? ' fed the ' : ' feeds the ') + f.animal + ' .';
    }
    const emo = f.pol ? 'happy' : 'upset', k = r ? Math.floor(r() * 4) : 0;
    if (!f.who) return k < 2 ? 'the ' + f.thing + ' was ' + f.adj + ' .' : 'the ' + f.thing + ' was very ' + f.adj + ' .';
    if (k === 0) return f.who + ' was ' + emo + ' because the ' + f.thing + ' was ' + f.adj + ' .';
    if (k === 1) return 'the ' + f.thing + ' was ' + f.adj + ' and ' + f.who + ' was ' + emo + ' .';
    if (k === 2) return 'the ' + f.thing + ' was very ' + f.adj + ' and ' + f.who + ' was ' + emo + ' .';
    return f.who + ' was ' + emo + ' because the ' + f.thing + ' was very ' + f.adj + ' .';
  };

  // ---- the toy's similarity rules (0 = unrelated … 5 = same meaning) ----
  NW.sim = function (f, g) {
    if (f.kind !== g.kind) {
      if (f.kind !== 'day' && g.kind !== 'day') return f.animal === g.animal ? 2 : 0.5;     // fact vs person–animal
      return 0;
    }
    if (f.kind === 'fact') {
      if (f.animal !== g.animal) return f.rel === g.rel ? 1 : 0.5;
      if (f.rel !== g.rel) return 2;
      if ((f.as || null) !== (g.as || null)) return f.neg === g.neg ? 2.5 : 3;          // a different attribute for the same relation
      return f.neg === g.neg ? 5 : 2.5;                                                      // the same fact, or its negation
    }
    if (f.kind === 'pa') {
      if (f.animal !== g.animal) return f.who === g.who ? 1.5 : 0.5;
      if (f.who !== g.who) return f.verb === g.verb ? 2.5 : 2;
      if (f.verb !== g.verb) return 3.5 - (f.neg !== g.neg ? 1 : 0);
      return f.neg === g.neg ? 5 : 2.5;
    }
    const sameWho = f.who === g.who || !f.who || !g.who;
    if (f.thing === g.thing) return f.pol === g.pol ? (sameWho ? 5 : 4) : 2;
    return f.pol === g.pol ? (sameWho ? 1.5 : 1) : 0.5;
  };

  // ---- toy NLI: change the meaning in a controlled way ----
  NW.nli = function (r) {
    const p = NW.frame(r), label = Math.floor(r() * 3);                 // 0 contradiction, 1 entailment, 2 neutral
    let h = Object.assign({}, p);
    if (p.kind === 'day') {
      if (label === 1) { h.adj = pick(r, h.pol ? TW.POS : TW.NEG); if (r() < 0.5) h.who = null; }            // same polarity, maybe less said
      else if (label === 0) { h.pol = 1 - p.pol; h.adj = pick(r, h.pol ? TW.POS : TW.NEG); if (p.who && r() < 0.5) h.who = p.who; }
      else { h.thing = pick(r, TW.THINGS.filter(function (t) { return t !== p.thing; })); h.adj = pick(r, h.pol ? TW.POS : TW.NEG); h.who = p.who; }   // neutral: another thing, same mood
    } else if (p.kind === 'fact') {
      if (label === 1) { /* restated, possibly with a different surface form below */ }
      else if (label === 0) { if (r() < 0.5) h.neg = !p.neg; else { h.as = pick(r, ANIMALS.filter(function (x) { return x !== p.animal; })); h.neg = p.neg; p.as = null; } }
      else { h.rel = pick(r, RELS.filter(function (x) { return x !== p.rel; })); h.neg = false; }
    } else {
      if (label === 1) { /* likes/feeds kept; "feeds" ⇔ "fed" surface change */ }
      else if (label === 0) h.neg = !p.neg;
      else if (r() < 0.5) { h.who = pick(r, TW.PEOPLE.filter(function (x) { return x !== p.who; })); h.neg = false; }
      else { h.animal = pick(r, ANIMALS.filter(function (x) { return x !== p.animal; })); h.neg = false; }
    }
    return { a: NW.text(p, r), b: NW.text(h, r), y: label, fa: p, fb: h };
  };

  NW.sent = function (text) { const t = ['[CLS]'].concat(TW.tokenize(text), ['[SEP]']); return { text: text, toks: t, ids: TW.ids(t), segs: t.map(function () { return 0; }) }; };

  // seeded data sets. STS pairs: half drawn as "related" (one change to a meaning), half at random, so every score level occurs.
  NW.stsPair = function (r) {
    const f = NW.frame(r); let g;
    if (r() < 0.6) { const x = NW.nli(r); return { a: x.a, b: x.b, fa: x.fa, fb: x.fb, y: NW.sim(x.fa, x.fb) }; }
    g = r() < 0.5 ? NW.frame(r, f.kind) : NW.frame(r);
    return { a: NW.text(f, r), b: NW.text(g, r), fa: f, fb: g, y: NW.sim(f, g) };
  };
  NW.stsSet = function (n, seed) { const r = R(seed), out = []; for (let i = 0; i < n; i++) out.push(NW.stsPair(r)); return out; };
  NW.nliSet = function (n, seed) { const r = R(seed), out = []; for (let i = 0; i < n; i++) { out.push(NW.nli(r)); } return out; };
  // triplets "from sections": anchor and positive say something about the same animal (or the same person's day), the negative about another one
  NW.triplet = function (r) {
    if (r() < 0.5) {
      const a = pick(r, ANIMALS), n = pick(r, ANIMALS.filter(function (x) { return x !== a; }));
      const fa = NW.frame(r, r() < 0.7 ? 'fact' : 'pa'), fp = NW.frame(r, r() < 0.7 ? 'fact' : 'pa'), fn = NW.frame(r, r() < 0.7 ? 'fact' : 'pa');
      fa.animal = a; fp.animal = a; fn.animal = n; if (fp.kind === 'fact' && fa.kind === 'fact' && fp.rel === fa.rel) fp.rel = pick(r, RELS.filter(function (x) { return x !== fa.rel; }));
      return { a: NW.text(fa, r), p: NW.text(fp, r), n: NW.text(fn, r), topic: a };
    }
    const t = pick(r, TW.THINGS), o = pick(r, TW.THINGS.filter(function (x) { return x !== t; }));
    const fa = NW.frame(r, 'day'), fp = NW.frame(r, 'day'), fn = NW.frame(r, 'day'); fa.thing = t; fp.thing = t; fn.thing = o;
    return { a: NW.text(fa, r), p: NW.text(fp, r), n: NW.text(fn, r), topic: t };
  };
  NW.tripletSet = function (n, seed) { const r = R(seed), out = []; for (let i = 0; i < n; i++) out.push(NW.triplet(r)); return out; };
  // SentEval-style single-sentence tasks: polarity of a day sentence, which animal, which relation
  NW.clsSet = function (task, n, seed) {
    const r = R(seed), out = [];
    for (let i = 0; i < n; i++) {
      if (task === 'polarity') { const f = NW.frame(r, 'day'); out.push({ text: NW.text(f, r), y: f.pol }); }
      else if (task === 'animal') { const f = NW.frame(r, r() < 0.6 ? 'fact' : 'pa'); out.push({ text: NW.text(f, r), y: ANIMALS.indexOf(f.animal) }); }
      else { const f = NW.frame(r, 'fact'); out.push({ text: NW.text(f, r), y: RELS.indexOf(f.rel) }); }
    }
    return out;
  };
  NW.TASKS = { polarity: ['negative', 'positive'], animal: ANIMALS, relation: RELS };
})(typeof window !== 'undefined' ? window : globalThis);
