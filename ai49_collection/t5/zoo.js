/* zoo.js: the Tiny Zoo world in the browser (window.ZOO), the same rules as _work/zoo.py, on the data of toy-world.js (window.ZW).
   - ZOO.sentence(r), ZOO.document(r): true sentences from the grammar (word lists).
   - ZOO.corrupt(words, obj, r, rate, span): {inp, tgt} word lists for an objective of Paper Table 3, using the masks of preprocessors.py.
   - ZOO.ids(words) / ZOO.text(ids): words ↔ token ids. ZOO.show(w): a word as displayed (Zooish without its ~ marker).
   Generic text helpers used by the corruption widgets: ZOO.iidMask, ZOO.spanMask, ZOO.toSentinels, ZOO.keepSpans. */
(function () {
  'use strict';
  const ZW = window.ZW, Z = window.ZOO = {};
  Z.WORDS = ZW.WORDS; Z.V = ZW.WORDS.length; Z.KB = ZW.KB; Z.ANIMALS = ZW.ANIMALS;
  Z.ID = {}; ZW.WORDS.forEach(function (w, i) { Z.ID[w] = i; });
  Z.PAD = 0; Z.EOS = 1; Z.MASK = 2; Z.X0 = 3;
  const SIZES = ['big', 'small'], COLORS = ['red', 'blue', 'green', 'brown'];
  Z.SENTS = new Set(ZW.SENTS);
  Z.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    const f = function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    f.int = function (n) { return Math.floor(f() * n); };
    f.perm = function (n) { const p = []; for (let i = 0; i < n; i++) p.push(i); for (let i = n - 1; i > 0; i--) { const j = f.int(i + 1), t = p[i]; p[i] = p[j]; p[j] = t; } return p; };
    return f;
  };
  Z.show = function (w) { return w.slice(-1) === '~' ? w.slice(0, -1) : w; };
  Z.ids = function (ws) { return ws.map(function (w) { return Z.ID[w]; }); };
  Z.text = function (ids) { return ids.map(function (i) { return Z.WORDS[i]; }); };
  Z.isOk = function (ws) { return Z.SENTS.has(ws.join(' ')); };
  Z.sentence = function (r, a) {
    const A = a || Z.ANIMALS[r.int(16)], f = Z.KB[A], k = r.int(8);
    if (k === 0) return ['the', A, 'is', f.color, '.'];
    if (k === 1) return ['the', A, 'is', f.size, '.'];
    if (k === 2) return ['the', A, 'lives', 'in', 'the', f.home, '.'];
    if (k === 3) return ['the', A, 'eats', f.food, '.'];
    if (k === 4) return ['the', f.size, f.color, A, 'sleeps', '.'];
    if (k === 5) { const B = Z.ANIMALS[r.int(16)]; return ['a', f.color, A, 'sees', 'a', Z.KB[B].size, B, '.']; }
    if (k === 6) {
      const same = Z.ANIMALS.filter(function (b) { return b !== A && Z.KB[b].home === f.home; });
      if (!same.length) return ['the', A, 'lives', 'in', 'the', f.home, '.'];
      return ['the', A, 'and', 'the', same[r.int(same.length)], 'live', 'in', 'the', f.home, '.'];
    }
    return ['the', f.color, A, 'eats', f.food, '.'];
  };
  Z.document = function (r, maxlen) {
    maxlen = maxlen || 30; let out = [];
    for (;;) { const s = Z.sentence(r); if (out.length + s.length > maxlen) return out.length ? out : s; out = out.concat(s); if (r() < 0.15) return out; }
  };
  Z.zooish = function (s) {
    const out = []; let adj = [];
    s.forEach(function (w, i) {
      const nx = s[i + 1];
      if ((SIZES.indexOf(w) >= 0 || COLORS.indexOf(w) >= 0) && (Z.ANIMALS.indexOf(nx) >= 0 || SIZES.indexOf(nx) >= 0 || COLORS.indexOf(nx) >= 0)) { adj.push(w); return; }
      out.push(w); adj.forEach(function (a) { out.push(a); }); adj = [];
    });
    return out.map(function (w) { return w === '.' ? '.' : w.split('').reverse().join('') + '~'; });
  };
  // ---------- masks (preprocessors.py) ----------
  Z.iidMask = function (n, rate, r) { const m = []; for (let i = 0; i < n; i++) m.push(r() < rate); return m; };   // iid_noise_mask L2874
  function segment(items, segs, r) {                                   // _random_segmentation in random_spans_noise_mask
    const first = new Array(items).fill(0), p = r.perm(items - 1).slice(0, segs - 1);
    p.forEach(function (i) { first[i + 1] = 1; });
    const len = new Array(segs).fill(0); let s = 0; for (let i = 0; i < items; i++) { s += first[i]; len[s]++; } return len;
  }
  Z.spanCounts = function (n, rate, mean) { const L = Math.max(n, 2), nn = Math.min(Math.max(Math.round(L * rate), 1), L - 1); return { noise: nn, spans: Math.max(Math.round(nn / mean), 1) }; };
  Z.spanMask = function (n, rate, mean, r, roll) {                     // random_spans_noise_mask L2930
    const c = Z.spanCounts(n, rate, mean), L = Math.max(n, 2), noise = segment(c.noise, c.spans, r), keep = segment(L - c.noise, c.spans, r); let m = [];
    for (let i = 0; i < c.spans; i++) { for (let k = 0; k < keep[i]; k++) m.push(false); for (let k = 0; k < noise[i]; k++) m.push(true); }
    m = m.slice(0, n); if (roll) { const sh = r.int(n); m = m.slice(n - sh).concat(m.slice(0, n - sh)); } return m;
  };
  // sentinel names: in the zoo <X0>, <X1>, …; in free text the paper’s <X>, <Y>, <Z>, … (o.name(k))
  Z.toSentinels = function (t, m, name) {                             // noise_span_to_unique_sentinel L3141
    const out = []; let k = 0, prev = false;
    t.forEach(function (w, i) { if (m[i] && !prev) out.push(name(k++)); if (!m[i]) out.push(w); prev = m[i]; }); return out;
  };
  Z.keepSpans = function (t, m, name) {                               // nonnoise_span_to_unique_sentinel L3216 + final sentinel
    const out = []; let k = 0, prev = false;
    t.forEach(function (w, i) { if (m[i] && !prev) out.push(name(k++)); if (m[i]) out.push(w); prev = m[i]; }); out.push(name(k)); return out;
  };
  // ---------- objectives of Paper Table 3, on any word list ----------
  // o: {rate, span, mask (word for <M>), name(k) (sentinel), random() (a random replacement word), roll}
  Z.corruptWords = function (t, obj, r, o) {
    o = o || {}; const n = t.length, rate = o.rate == null ? 0.15 : o.rate, nm = o.name || function (k) { return '<X' + k + '>'; }, M = o.mask || '<M>';
    const atLeastOne = function (m) { if (n && !m.some(Boolean)) m[r.int(n)] = true; return m; };
    if (obj === 'prefix') { const c = 1 + r.int(Math.max(1, n - 1)); return { inp: t.slice(0, c), tgt: t.slice(c) }; }
    if (obj === 'deshuffle') { const p = r.perm(n); return { inp: p.map(function (i) { return t[i]; }), tgt: t.slice() }; }
    if (obj === 'bert') { const m = Z.iidMask(n, rate, r); return { inp: t.map(function (w, i) { return !m[i] ? w : r() < 0.9 ? M : (o.random ? o.random(r) : w); }), tgt: t.slice(), m: m }; }
    if (obj === 'mass') { const m = Z.iidMask(n, rate, r); return { inp: t.map(function (w, i) { return m[i] ? M : w; }), tgt: t.slice(), m: m }; }
    if (obj === 'replace') { const m = atLeastOne(Z.iidMask(n, rate, r)); return { inp: Z.toSentinels(t, m, nm), tgt: Z.keepSpans(t, m, nm), m: m }; }
    if (obj === 'drop') { const m = atLeastOne(Z.iidMask(n, rate, r)); return { inp: t.filter(function (w, i) { return !m[i]; }), tgt: t.filter(function (w, i) { return m[i]; }), m: m }; }
    if (obj === 'span') { const m = Z.spanMask(n, rate, o.span || 3, r, o.roll); return { inp: Z.toSentinels(t, m, nm), tgt: Z.keepSpans(t, m, nm), m: m }; }
    throw new Error('unknown objective ' + obj);
  };
  const SRC = ZW.WORDS.slice(3 + 10, 3 + 10 + 41);
  Z.corrupt = function (words, obj, r, rate, span) {
    return Z.corruptWords(words, obj, r, { rate: rate, span: span, roll: true, name: function (k) { return '<X' + k + '>'; }, random: function (rr) { return SRC[rr.int(SRC.length)]; } });
  };
  Z.TASKS = ZW.TASKS;
  Z.split = function (s) { return String(s).trim().split(/\s+/).filter(Boolean); };
})();
