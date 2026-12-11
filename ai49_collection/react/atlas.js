/* atlas.js: the toy world of this lesson, twin of _work/atlas.py (checked against it by _work/atlastest.js).
   The encyclopedia itself (people, cities, facts) is generated once in Python and shipped in toy-results.js (window.GR.world).
   AT.Env: the toy Wikipedia API (search / lookup / finish), as the paper's wikienv.py. AT.traj: the four answer styles. */
(function () {
  'use strict';
  const AT = window.AT = {};
  const LET = 'abcdefghijklmnop'.split(''), CTRY = 'ABCDEF'.split(''), DIG = '0123456789'.split('');
  AT.TAGS = ['STD', 'COT', 'ACT', 'RCT'];
  AT.STYLE = { STD: 'Standard', COT: 'CoT', ACT: 'Act', RCT: 'ReAct' };
  const WORDS = ['born', 'year', 'home', 'work', 'in', 'near', 'country', 'older', 'so', 'none', 'like', 'then', 'search', 'lookup', 'finish', 'invalid'];
  AT.VOCAB = ['<pad>', '|'].concat(AT.TAGS, ['Q', 'T', 'A', 'O', '?', '.', ',', '[', ']'], WORDS, LET, CTRY, DIG);
  AT.ID = {}; AT.VOCAB.forEach(function (w, i) { AT.ID[w] = i; });
  AT.REL = ['born', 'year', 'home', 'work']; AT.NPAGE = 2; AT.MAXSTEP = 7;
  AT.W = function () { return window.GR && window.GR.world; };
  AT.ids = function (ws) { return ws.map(function (w) { if (!(w in AT.ID)) throw new Error('not a toy word: ' + w); return AT.ID[w]; }); };
  const chars = function (s) { return s.split(''); };

  AT.sent = function (W, x, k) {
    if (W.P[x]) { const rel = AT.REL[W.P[x].order[k]], v = W.P[x][rel]; return chars(x).concat([rel], chars(v), ['.']); }
    const c = W.C[x], rel = ['in', 'near'][c.order[k]];
    return chars(x).concat([rel], rel === 'in' ? [c.in] : chars(c.near), ['.']);
  };
  AT.page = function (W, x) { const n = W.P[x] ? 4 : 2, o = []; for (let k = 0; k < n; k++) o.push(AT.sent(W, x, k)); return o; };

  AT.Env = function (W) { this.W = W; this.cur = null; this.lk = null; this.li = 0; this.answer = null; this.steps = 0; this.log = []; };
  AT.Env.prototype.step = function (act) {
    this.steps++; const W = this.W;
    if (act.length >= 3 && act[1] === '[' && act[act.length - 1] === ']') {
      const name = act.slice(2, -1).join(''); this.log.push([act[0], name]);
      if (act[0] === 'search') {
        if (W.P[name] || W.C[name]) { this.cur = name; this.lk = null; return [].concat.apply([], AT.page(W, name).slice(0, AT.NPAGE)); }
        const sim = W.people.concat(W.cities).filter(function (x) { if (x.length !== name.length) return false; let s = 0; for (let i = 0; i < x.length; i++) if (x[i] === name[i]) s++; return s === name.length - 1; }).slice(0, 3);
        const o = ['none', '.']; if (sim.length) { o.push('like'); sim.forEach(function (x, i) { if (i) o.push(','); o.push.apply(o, chars(x)); }); o.push('.'); }
        return o;
      }
      if (act[0] === 'lookup') {
        if (this.cur === null) return ['none', '.'];
        if (this.lk !== name) { this.lk = name; this.li = 0; }
        const hits = AT.page(W, this.cur).filter(function (s) { return s.indexOf(name) >= 0; });
        if (this.li >= hits.length) return ['none', '.'];
        this.li++; return hits[this.li - 1];
      }
      if (act[0] === 'finish') { this.answer = name; return []; }
    }
    this.log.push(['invalid', '']); return ['invalid', '.'];
  };

  AT.gold = function (W, q) {
    if (q[0] === 'country') return W.C[W.P[q[1]].born].in;
    return W.P[q[1]].year < W.P[q[2]].year ? q[1] : q[2];
  };
  AT.qwords = function (q) { return ['Q', q[0]].concat(chars(q[1]), q[2] ? chars(q[2]) : [], ['?']); };

  /* the training text of question q in a style: [{w: words, k: 'q' | 'm' (model writes) | 'o' (observation)}] */
  AT.traj = function (W, q, style) {
    const segs = [{ w: ['|', style].concat(AT.qwords(q)), k: 'q' }], ans = AT.gold(W, q), env = new AT.Env(W), P = W.P, C = W.C;
    const say = function () { segs.push({ w: [].slice.call(arguments).reduce(function (a, x) { return a.concat(Array.isArray(x) ? x : [x]); }, []), k: 'm' }); };
    const act = function (kind, arg) { say('A', kind, '[', arg, ']'); const o = env.step([kind, '['].concat(arg, [']'])); if (o.length) segs.push({ w: ['O'].concat(o), k: 'o' }); return o; };
    if (style === 'STD') { say('A', 'finish', '[', chars(ans), ']'); return segs; }
    const R = style === 'RCT';
    if (q[0] === 'country') {
      const x = q[1], c = P[x].born, k = C[c].in;
      if (style === 'COT') { say('T', chars(x), 'born', chars(c), ',', chars(c), 'in', k, ',', 'so', k, '.'); say('A', 'finish', '[', k, ']'); return segs; }
      if (R) say('T', chars(x), 'born', '?', 'then', 'in', '?', '.');
      const o = act('search', chars(x));
      if (o.indexOf('born') < 0) { if (R) say('T', 'none', 'born', ',', 'lookup', 'born', '.'); act('lookup', ['born']); }
      if (R) say('T', chars(x), 'born', chars(c), ',', 'search', chars(c), '.');
      act('search', chars(c));
      if (R) say('T', chars(c), 'in', k, ',', 'so', k, '.');
      say('A', 'finish', '[', k, ']'); return segs;
    }
    const a = q[1], b = q[2], ya = P[a].year, yb = P[b].year;
    if (style === 'COT') { say('T', chars(a), 'year', chars(ya), ',', chars(b), 'year', chars(yb), ',', 'so', chars(ans), '.'); say('A', 'finish', '[', chars(ans), ']'); return segs; }
    if (R) say('T', chars(a), 'year', '?', chars(b), 'year', '?', '.');
    [[a, ya, b], [b, yb, null]].forEach(function (t) {
      const o = act('search', chars(t[0]));
      if (o.indexOf('year') < 0) { if (R) say('T', 'none', 'year', ',', 'lookup', 'year', '.'); act('lookup', ['year']); }
      if (R && t[2]) say('T', chars(t[0]), 'year', chars(t[1]), ',', 'search', chars(t[2]), '.');
    });
    if (R) say('T', chars(a), 'year', chars(ya), ',', chars(b), 'year', chars(yb), ',', 'so', chars(ans), '.');
    say('A', 'finish', '[', chars(ans), ']'); return segs;
  };
  AT.flat = function (segs) { return [].concat.apply([], segs.map(function (s) { return s.w; })); };
  /* a question as text for headings: 'country of abc?' / 'who is older, abc or ijk?' */
  AT.qtext = function (q) { return q[0] === 'country' ? 'In which country was ' + q[1] + ' born?' : 'Who was born first, ' + q[1] + ' or ' + q[2] + '?'; };
})();
