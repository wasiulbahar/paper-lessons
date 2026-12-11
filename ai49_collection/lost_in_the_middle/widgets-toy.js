/* Part III widgets: Key World and the stored toys. Live widgets run the toys in the page (GC.run, common.js);
   the curves come from the offline experiments in toy-results.js (window.GR). Every number here is a toy number. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, KW = window.KW, GC = window.GC, LH = window.LH;
  const GR = function () { return window.GR || { runs: {}, exp: {}, snap: {} }; };
  const NAME = { absbase: 'learned positions, 2–3 pairs', base: 'base (2–3 pairs)', uni: 'anywhere', ends: 'start-or-end', endsqa: 'start-or-end + question first', short: 'up to 10 pairs' };
  const COL = { base: C.grey, uni: C.teal, ends: C.orange, endsqa: C.pink, short: C.blue };
  const lab = function (n) { return NAME[n] || n; };
  const ships = function () { return GC.NAMES.map(function (n) { return { value: n, label: lab(n) }; }); };
  const kmaxOf = function (n) { const r = GR().runs[n]; return r ? r.kmax : 20; };

  // the prompt as tokens, pairs grouped; gold pair highlighted; optional weight per token shown as shading
  function tokens(host, words, gold, place, wts) {
    const box = el('div', { style: 'font:13px/1.9 var(--font-mono);display:flex;flex-wrap:wrap;gap:3px 2px;margin:6px 0' }, host);
    const start = 1 + (place === 'both' ? 4 : 0), mx = wts ? Math.max.apply(null, wts) : 1;
    words.forEach(function (w, i) {
      const pi = i >= start && i < words.length - 4 ? Math.floor((i - start) / 6) : -1, g = pi === gold;
      const bg = wts ? U.rgba('#6b3fa0', 0.05 + 0.9 * wts[i] / mx) : g ? U.rgba('#dd7a1f', 0.35) : 'var(--panel)';
      el('span', { text: w, title: wts ? 'weight ' + U.f(wts[i], 3) : '', style: 'padding:0 4px;border-radius:3px;background:' + bg + ';' + (g ? 'outline:2px solid ' + C.orange + ';' : '') + (pi >= 0 && (i - start) % 6 === 5 ? 'margin-right:7px' : '') }, box);
    });
    return box;
  }

  W.kwBuild = function (host) {
    Book.head(host, 'Key World: one example', 'k pairs “key : value ;”, then the question “? key :”. The right answer is the value of the highlighted pair. Move it, add pairs, or ask the question first as well.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    let k = 8, g = 3, place = 'after', seed = 1, ex;
    function fresh() { ex = KW.example(GP.rng(seed), k, Math.min(g, k - 1)); }
    Book.slider(ctr, 'pairs k', 1, 20, 1, k, function (v) { k = +v; g = Math.min(g, k - 1); fresh(); draw(); });
    Book.slider(ctr, 'answer pair at', 1, 20, 1, g + 1, function (v) { g = Math.min(+v - 1, k - 1); ex = KW.move(ex, g); draw(); });
    Book.select(ctr, 'question:', [{ value: 'after', label: 'after the pairs' }, { value: 'both', label: 'before and after' }], place, function (v) { place = v; draw(); });
    Book.button(ctr, 'new example', function () { seed++; fresh(); draw(); });
    function draw() {
      box.innerHTML = ''; const w = KW.words(ex, place); tokens(box, w.prompt, ex.gold, place);
      const qk = KW.keyStr(ex.pairs[ex.gold]), near = ex.pairs.filter(function (p, i) { const s = KW.keyStr(p); return i !== ex.gold && (s[0] === qk[0] || s[1] === qk[1]); }).length;
      note.innerHTML = 'Answer: <b>' + w.answer.join(' ') + '</b> (the pair ' + LH.ORD(ex.gold + 1) + ' of ' + k + '). ' + w.prompt.length + ' prompt tokens = 1 + ' + (place === 'both' ? '4 + ' : '') + '6 × ' + k + ' + 4. ' +
        near + ' other key' + (near === 1 ? ' shares' : 's share') + ' a letter with “' + qk + '”: near-misses, like the paper’s hard distractors.';
    }
    fresh(); draw();
  };

  W.toyCards = function (host) {
    Book.head(host, 'The toys', 'Each toy is the same small GPT (lesson 10’s model) trained from scratch on Key World, with only the training data or the position scheme changed. Training settings and times from the offline runs.');
    const box = el('div', null, host), R = GR().runs, ns = Object.keys(R);
    if (!ns.length) return GC.bad(box, 'toy-results.js is missing');
    const where = function (r) { return r.dist === 'ends' ? '40% first, 40% last, 20% anywhere' : 'anywhere, evenly'; };
    U.table(box, ['toy', 'positions', 'answer pair in training', 'pairs in training', 'question first', 'parameters', 'examples seen', 'CPU minutes'], ns.map(function (n) {
      const r = R[n]; return [(GC.has(n) ? '<b>' + lab(n) + '</b>' : lab(n)), r.pos === 'alibi' ? 'ALiBi' : 'learned', where(r), (r.grow ? r.kfrom + ' growing to ' + r.kmax : r.kmin + '–' + r.kmax) + (r.init ? ', continuing ' + lab(r.init) : ''), r.both ? U.pct(r.both) + ' of examples' : 'never', U.int(r.params), U.int(r.docs), U.f(r.time / 60, 0)];
    }));
    el('div', { class: 'note', html: 'Bold toys are stored in the page and run live; the others appear only through their offline curves. Shared: ' + R[ns[0]].L + ' layers, ' + R[ns[0]].A + ' heads, width ' + R[ns[0]].H + ', batch ' + R[ns[0]].B + ', learning rate ' + R[ns[0]].lr + '.' }, host);
  };

  // live accuracy at one position: n fresh examples, greedy two-token answers
  function liveAcc(m, k, gold, place, n, seed) {
    const r = GP.rng(seed); let ok = 0;
    for (let i = 0; i < n; i++) {
      const ex = KW.example(r, k, gold), w = KW.words(ex, place), ids = KW.ids(w.prompt), r1 = GC.run(m, ids), t1 = GC.argmax(r1.lp);
      if (KW.VOCAB[t1] !== w.answer[0]) continue;
      if (KW.VOCAB[GC.argmax(GC.run(m, ids.concat([t1])).lp)] === w.answer[1]) ok++;
    }
    return ok / n;
  }
  function curve(n, place, k) { const e = GR().exp[n]; return e && e[place] && e[place][k]; }
  function nearest(cv, g) { let b = 0; cv.pos.forEach(function (p, i) { if (Math.abs(p - g) < Math.abs(cv.pos[b] - g)) b = i; }); return b; }

  W.kwLive = function (host) {
    Book.head(host, 'Move the answer through the context', 'A stored toy answers live in your browser. Drag the answer pair from the start of the context to the end. The curve is the toy’s accuracy at every position (offline, 200 fresh examples each); the dot is where you are.');
    if (!GC.has()) return GC.bad(host, 'toy-weights.js is missing');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), out = U.out(host), chart = el('div', null, host), note = U.out(host);
    let n = GC.NAMES.indexOf('short') >= 0 ? 'short' : GC.MAIN, k = 40, g = 19, seed = 3, ex, live = null;
    Book.select(ctr, 'toy:', ships(), n, function (v) { n = v; fresh(); draw(); });
    Book.select(ctr, 'pairs:', [5, 10, 20, 30, 40].map(function (x) { return { value: x, label: String(x) }; }), k, function (v) { k = +v; g = Math.min(g, k - 1); fresh(); draw(); });
    Book.slider(ctr, 'answer pair at', 1, 40, 1, g + 1, function (v) { g = Math.min(+v - 1, k - 1); ex = KW.move(ex, g); live = null; draw(); }, function (v) { return Math.min(+v, k) + ' of ' + k; });
    Book.button(ctr, 'new example', function () { seed++; fresh(); draw(); });
    Book.button(ctr, 'test 50 here, live', function () {
      note.textContent = 'running 50 examples…';
      U.later(function () { live = { g: g, k: k, n: n, acc: liveAcc(GC.model(n), k, g, 'after', 50, 1000 + g) }; draw(); });
    });
    function fresh() { ex = KW.example(GP.rng(seed), k, Math.min(g, k - 1)); live = null; }
    function draw() {
      box.innerHTML = ''; const w = KW.words(ex, 'after'); tokens(box, w.prompt, ex.gold, 'after');
      const a = GC.answer(GC.model(n), w.prompt), ok = a.words.join('') === w.answer.join('');
      out.innerHTML = 'The toy answers <b style="color:' + (ok ? C.green : C.red) + '">' + a.words.join(' ') + '</b> (right: ' + w.answer.join(' ') + '; first digit with probability ' + U.f(a.p1, 2) + ').';
      const cv = curve(n, 'after', k), ser = [];
      if (cv) ser.push({ name: lab(n) + ', ' + k + ' pairs', color: COL[n] || C.purple, points: cv.pos.map(function (p, i) { return [p + 1, 100 * cv.acc[i]]; }) });
      if (cv) { const i = nearest(cv, g); ser.push({ name: 'you are here (nearest measured position)', color: C.red, marker: 'circle', points: [[cv.pos[i] + 1, 100 * cv.acc[i]]] }); }
      if (live && live.g === g && live.n === n) ser.push({ name: 'your live test', color: C.green, marker: 'star', points: [[g + 1, 100 * live.acc]] });
      U.lines(chart, ser, { xmin: 1, xmax: k, ymin: 0, ymax: 100, xlabel: 'position of the answer pair', ylabel: 'accuracy (%)', yfmt: function (v) { return v + '%'; } });
      note.innerHTML = (cv ? 'Offline at position ' + (cv.pos[nearest(cv, g)] + 1) + ': <b>' + U.pct(cv.acc[nearest(cv, g)]) + '</b>; best ' + U.pct(Math.max.apply(null, cv.acc)) + ', worst ' + U.pct(Math.min.apply(null, cv.acc)) + '. ' : '') +
        (live && live.g === g && live.n === n ? 'Your live test: ' + U.pct(live.acc) + ' of 50 (new examples, so it differs a little).' : '');
    }
    fresh(); draw();
  };

  // overlay of several offline curves
  function overlay(host, title, desc, pick) {
    Book.head(host, title, desc);
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.out(host), st = pick.state;
    pick.controls(ctr, st, draw);
    function draw() {
      const ser = pick.series(st).filter(function (s) { return s.cv; }).map(function (s) { return { name: s.name, color: s.color, dash: s.dash, points: s.cv.pos.map(function (p, i) { return [p + 1, 100 * s.cv.acc[i]]; }) }; });
      if (!ser.length) return GC.bad(chart, 'these results are missing from toy-results.js');
      U.lines(chart, ser, { xmin: 1, xmax: pick.xmax(st), ymin: 0, ymax: 100, xlabel: 'position of the answer pair', ylabel: 'accuracy (%)', yfmt: function (v) { return v + '%'; } });
      note.innerHTML = pick.note(st, pick.series(st));
    }
    draw();
  }
  const ends = function (cv) { const a = cv.acc, n = a.length, mid = a.slice(Math.floor(n / 3), Math.ceil(2 * n / 3)); return { first: a[0], last: a[n - 1], mid: mid.reduce(function (x, y) { return x + y; }, 0) / mid.length }; };
  const desc3 = function (name, cv) { const e = ends(cv); return name + ': first ' + U.pct(e.first) + ', middle third ' + U.pct(e.mid) + ', last ' + U.pct(e.last); };

  W.kwCompare = function (host) {
    overlay(host, 'Does the training data make the U?', 'The same model trained on two kinds of data: the answer pair anywhere, or mostly at the start or end. Offline accuracy at every position (200 examples each).', {
      state: { k: '30' },
      controls: function (c, s, d) { Book.select(c, 'pairs:', [{ value: '10', label: '10' }, { value: '20', label: '20 (the longest in training)' }, { value: '30', label: '30 (longer than training)' }], s.k, function (v) { s.k = v; d(); }); },
      xmax: function (s) { return +s.k; },
      series: function (s) { return ['uni', 'ends'].map(function (n) { return { name: 'trained with the answer ' + (n === 'uni' ? 'anywhere' : 'mostly first or last'), color: COL[n], cv: curve(n, 'after', s.k), n: n }; }); },
      note: function (s, ss) { return ss.filter(function (x) { return x.cv; }).map(function (x) { return desc3(x.name, x.cv); }).join('. ') + '. Toy numbers.'; }
    });
  };

  W.kwLength = function (host) {
    overlay(host, 'Past the training length', 'Toys tested on more pairs than they ever saw in training. Offline accuracy by position, one line per length.', {
      state: { n: 'short' },
      controls: function (c, s, d) { Book.select(c, 'toy:', [{ value: 'short', label: 'trained on up to 10 pairs' }, { value: 'base', label: 'base, trained on 2–3 pairs' }], s.n, function (v) { s.n = v; d(); }); },
      xmax: function (s) { const e = (GR().exp[s.n] || {}).after; return e ? Math.max.apply(null, Object.keys(e).map(Number)) : 40; },
      series: function (s) { const e = (GR().exp[s.n] || {}).after || {}, cs = [C.green, C.teal, C.blue, C.purple, C.red, C.orange]; return Object.keys(e).map(Number).sort(function (a, b) { return a - b; }).map(function (k, i) { return { name: k + ' pairs', color: cs[i % cs.length], cv: e[k] }; }); },
      note: function (s, ss) { return ss.filter(function (x) { return x.cv; }).map(function (x) { return desc3(x.name, x.cv); }).join('. ') + '. Toy numbers.'; }
    });
  };

  W.kwQA = function (host) {
    overlay(host, 'Ask the question first, too', 'Toys tested with the question only after the pairs (solid) or before and after (dashed). Only the query-first toy saw the second layout in training.', {
      state: { k: '20' },
      controls: function (c, s, d) { Book.select(c, 'pairs:', [{ value: '10', label: '10' }, { value: '20', label: '20' }], s.k, function (v) { s.k = v; d(); }); },
      xmax: function (s) { return +s.k; },
      series: function (s) { return ['endsqa', 'ends'].reduce(function (a, n) { return a.concat([{ name: lab(n) + ', question after', color: COL[n], cv: curve(n, 'after', s.k) }, { name: lab(n) + ', question before and after', color: COL[n], dash: true, cv: curve(n, 'both', s.k) }]); }, []); },
      note: function (s, ss) { return ss.filter(function (x) { return x.cv; }).map(function (x) { return desc3(x.name, x.cv); }).join('. ') + '. Toy numbers.'; }
    });
  };

  W.kwTrain = function (host) {
    Book.head(host, 'How the curve forms during training', 'Snapshots of a toy taken during training, tested at its longest training length. Slide through training.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), note = U.out(host), S = GR().snap;
    const ns = Object.keys(S); if (!ns.length) return GC.bad(chart, 'snapshot results are missing from toy-results.js');
    let n = ns.indexOf('ends') >= 0 ? 'ends' : ns[0], i = 0;
    const steps = function () { const d = Object.keys(S[n]).map(Number).sort(function (a, b) { return a - b; }); const f = GR().exp[n] && GR().exp[n].after; return f ? d.concat([GR().runs[n].docs]) : d; };
    const sl = Book.slider(ctr, 'training', 0, 4, 1, 0, function (v) { i = +v; draw(); }, function (v) { const s = steps(); return U.int(s[Math.min(+v, s.length - 1)]) + ' examples'; });
    Book.select(ctr, 'toy:', ns.map(function (x) { return { value: x, label: lab(x) }; }), n, function (v) { n = v; draw(); });
    function draw() {
      const st = steps(), d = st[Math.min(i, st.length - 1)], K = String(kmaxOf(n)), cv = d === GR().runs[n].docs ? curve(n, 'after', K) : S[n][String(d)][K];
      const ser = [{ name: lab(n) + ' after ' + U.int(d) + ' examples', color: COL[n] || C.purple, points: cv.pos.map(function (p, j) { return [p + 1, 100 * cv.acc[j]]; }) }];
      U.lines(chart, ser, { xmin: 1, xmax: +K, ymin: 0, ymax: 100, xlabel: 'position of the answer pair', ylabel: 'accuracy (%)', yfmt: function (v) { return v + '%'; } });
      note.innerHTML = desc3('After ' + U.int(d) + ' examples', cv) + '. Toy numbers.';
    }
    draw();
  };

  W.kwAttn = function (host) {
    Book.head(host, 'Where does the toy look?', 'The attention of the last position (the one that writes the first answer digit) over the whole prompt, live. Darker = more weight. The answer pair is outlined.');
    if (!GC.has()) return GC.bad(host, 'toy-weights.js is missing');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    let n = GC.NAMES.indexOf('short') >= 0 ? 'short' : GC.MAIN, k = 10, g = 4, l = 1, h = -1, seed = 5, ex;
    const m = function () { return GC.model(n); };
    Book.select(ctr, 'toy:', ships(), n, function (v) { n = v; draw(); });
    Book.select(ctr, 'pairs:', [10, 20, 30].map(function (x) { return { value: x, label: String(x) }; }), k, function (v) { k = +v; g = Math.min(g, k - 1); ex = KW.example(GP.rng(seed), k, g); draw(); });
    Book.slider(ctr, 'answer pair at', 1, 30, 1, g + 1, function (v) { g = Math.min(+v - 1, k - 1); ex = KW.move(ex, g); draw(); }, function (v) { return Math.min(+v, k) + ' of ' + k; });
    Book.select(ctr, 'layer:', [{ value: 0, label: 'layer 1' }, { value: 1, label: 'layer 2' }], l, function (v) { l = +v; draw(); });
    Book.select(ctr, 'head:', [{ value: -1, label: 'all heads, averaged' }, { value: 0, label: 'head 1' }, { value: 1, label: 'head 2' }, { value: 2, label: 'head 3' }, { value: 3, label: 'head 4' }], h, function (v) { h = +v; draw(); });
    Book.button(ctr, 'new example', function () { seed++; ex = KW.example(GP.rng(seed), k, g); draw(); });
    function draw() {
      box.innerHTML = ''; const w = KW.words(ex, 'after'), a = GC.answer(m(), w.prompt), A = a.att[l], wts = w.prompt.map(function (_, i) { return h < 0 ? A.reduce(function (s, r) { return s + r[i]; }, 0) / A.length : A[h][i]; });
      tokens(box, w.prompt, ex.gold, 'after', wts);
      const st = 1 + 6 * ex.gold, onGold = wts.slice(st, st + 6).reduce(function (x, y) { return x + y; }, 0);
      note.innerHTML = 'Weight on the answer pair’s 6 tokens: <b>' + U.pct(onGold) + '</b> (a fair share would be ' + U.pct(6 / w.prompt.length) + '). The toy answers ' + a.words.join(' ') + ' (right: ' + w.answer.join(' ') + ').';
    }
    ex = KW.example(GP.rng(seed), k, g); draw();
  };
})();
