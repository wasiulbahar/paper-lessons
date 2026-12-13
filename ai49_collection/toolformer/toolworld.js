/* toolworld.js: the toy world of lesson 18 in the page (window.TW), the same rules as _work/tf.py.
   Texts whose key word a tiny model cannot always know, and three tools that can:
     Calc(a op b) -> the exact number (+, -, *; nothing if invalid or outside 0..99)
     QA(country)  -> its capital (300 invented countries; the word lists come from toyvocab.js, window.TV)
     Cal()        -> the weekday of the text (hidden, like the date the paper reads from a URL)
   A call inside text: [ Calc ( 23 + 18 ) -> 41 ]  =  e(c, r) = <API> a_c(i_c) -> r </API>  (paper §2, footnote 1).
   Checked against tf.py by _work/worldtest.js. */
(function () {
  'use strict';
  const TW = window.TW = {}, V = window.TV;
  TW.WORDS = V.words; TW.ID = {}; V.words.forEach(function (w, i) { TW.ID[w] = i; });
  TW.COUNTRIES = V.countries; TW.CAPITALS = V.capitals; TW.CAP = {};
  V.countries.forEach(function (c, i) { TW.CAP[c] = V.capitals[i]; });
  TW.NAMES = 'ana ben cai dev eli fay gus hal ivy jon'.split(' ');
  TW.OBJS = 'apples coins books cards stamps shells'.split(' ');
  TW.DAYS = 'monday tuesday wednesday thursday friday saturday sunday'.split(' ');
  TW.TOOLS = ['Calc', 'QA', 'Cal'];
  TW.NC = V.countries.length;

  /* e(c) (res undefined), e(c, r) (res a word list), e(c, eps) (empty true) */
  TW.callWords = function (tool, args, res, empty) {
    let w = ['[', tool, '('].concat(args, [')']);
    if (res) w = w.concat(['->'], res); else if (empty) w.push('->');
    return w.concat([']']);
  };
  const isNum = function (s) { return /^\d+$/.test(s); };
  /* run a call; null when the tool returns nothing */
  TW.execute = function (tool, args, doc) {
    if (tool === 'Calc') {
      if (args.length !== 3 || '+-*'.indexOf(args[1]) < 0 || args[1].length !== 1 || !isNum(args[0]) || !isNum(args[2])) return null;
      const a = +args[0], b = +args[2], v = args[1] === '+' ? a + b : args[1] === '-' ? a - b : a * b;
      return v >= 0 && v <= 99 ? [String(v)] : null;
    }
    if (tool === 'QA') return args.length === 1 && TW.CAP[args[0]] ? [TW.CAP[args[0]]] : null;
    if (tool === 'Cal') return args.length === 0 ? [doc.day] : null;
    return null;
  };

  /* ---------------- documents (same templates as tf.py; the page's own random numbers) */
  function ri(r, a, b) { return a + Math.floor(r() * (b - a)); }
  function pick(r, a) { return a[Math.floor(r() * a.length)]; }
  TW.docMath = function (r, kind) {
    const n = pick(r, TW.NAMES), o = pick(r, TW.OBJS), k = kind == null ? ri(r, 0, 3) : kind; let w, args, v;
    if (k === 0) { const a = ri(r, 2, 60), b = ri(r, 2, 100 - a); v = a + b; w = [n, 'had', '' + a, o, 'and', 'got', '' + b, 'more', ',', 'so', n, 'now', 'has']; args = ['' + a, '+', '' + b]; }
    else if (k === 1) { const a = ri(r, 10, 100), b = ri(r, 1, a); v = a - b; w = [n, 'had', '' + a, o, 'and', 'gave', 'away', '' + b, ',', 'so', n, 'now', 'has']; args = ['' + a, '-', '' + b]; }
    else { const a = ri(r, 2, 10); let b = ri(r, 2, Math.floor(100 / a) + 1); b = Math.min(b, Math.floor(99 / a)); v = a * b; w = [n, 'has', '' + a, 'bags', 'of', '' + b, o, ',', 'so', n, 'has']; args = ['' + a, '*', '' + b]; }
    const slot = w.length; w = w.concat(['' + v, o]); if (r() < .5) w = w.concat(['in', 'all']); w.push('.');
    return { type: 'math', w: w, slots: [[slot, 'Calc', args, ['' + v]]], day: pick(r, TW.DAYS) };
  };
  TW.docFact = function (r, c) {
    c = c || TW.COUNTRIES[TW.zipfPick(r)]; const n = pick(r, TW.NAMES);
    let w = [n, 'visited', c, '.', 'the', 'capital', 'of', c, 'is']; const slot = w.length; w = w.concat([TW.CAP[c], '.']);
    if (r() < .5) w = w.concat([TW.CAP[c], 'is', 'lovely', '.']);
    return { type: 'fact', w: w, slots: [[slot, 'QA', [c], [TW.CAP[c]]]], day: pick(r, TW.DAYS), country: c };
  };
  TW.docDay = function (r, d) {
    d = d || pick(r, TW.DAYS); let w = ['it', 'is']; const slot = w.length;
    w = w.concat([d, 'today', ',', 'so', 'the', 'shop', 'is', d === 'saturday' || d === 'sunday' ? 'closed' : 'open', '.']);
    if (r() < .5) w = w.concat(['we', 'meet', 'on', d, '.']);
    return { type: 'day', w: w, slots: [[slot, 'Cal', [], [d]]], day: d };
  };
  TW.docFiller = function (r) {
    const n = pick(r, TW.NAMES), o = pick(r, TW.OBJS);
    const w = r() < .5 ? [n, 'visited', pick(r, TW.COUNTRIES), '.', n, 'likes', o, '.'] : [n, 'likes', o, '.', n, 'has', 'many', o, 'and', 'many', pick(r, TW.OBJS), '.'];
    return { type: 'filler', w: w, slots: [], day: pick(r, TW.DAYS) };
  };
  /* a place mentioned once, with a capital drawn afresh each time (nothing to memorise; its note is the only source) */
  TW.PLACES = V.places || [];
  TW.docOnce = function (r) { const n = pick(r, TW.NAMES), t = pick(r, TW.PLACES), c = pick(r, TW.CAPITALS); let w = [n, 'visited', t, '.', 'the', 'capital', 'of', t, 'is', c, '.']; if (r() < .5) w = w.concat([c, 'is', 'lovely', '.']); return { type: 'once', w: w, slots: [], day: pick(r, TW.DAYS), place: t }; };
  TW.MIX = [['math', .3, TW.docMath], ['fact', .2, TW.docFact], ['day', .15, TW.docDay], ['filler', .15, TW.docFiller], ['once', .2, TW.docOnce]];
  TW.doc = function (r) { const u = r(); let acc = 0; for (const m of TW.MIX) { acc += m[1]; if (u < acc) return m[2](r); } return TW.docFiller(r); };
  TW.ZIPF = (function () { const z = []; let s = 0; for (let i = 1; i <= V.countries.length; i++) { z.push(Math.pow(i, -1.6)); s += z[i - 1]; } return z.map(function (x) { return x / s; }); })();
  TW.zipfPick = function (r) { const u = r(); let acc = 0; for (let i = 0; i < TW.ZIPF.length; i++) { acc += TW.ZIPF[i]; if (u < acc) return i; } return TW.ZIPF.length - 1; };
  /* how many times the fact of country i appears in the toy's 300,000 pretraining texts (expected) */
  TW.seen = function (i) { return 300000 * 0.2 * TW.ZIPF[i]; };
  TW.docFromWords = function (w, day) { return { type: 'free', w: w, slots: [], day: day || 'monday' }; };
})();
