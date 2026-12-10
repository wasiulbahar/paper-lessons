/* Part III widgets (pre-training): dataMix, paretoFilter, minhash, docPacking, adamStep, clipDemo, lrSchedule,
   computeCalc, computeBars, powerLaw. Paper numbers are typed from Tables 2.1, 2.2 and D.1 of arXiv:2005.14165v4
   (via _work/inventory.md and _work/tables.txt); everything else is computed live and labelled "our calculation" or "toy". */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, S = function (t, a, p) { return Book.svg(t, a, p); };

  // ---------- small helpers ----------
  // seeded random numbers in [0, 1) (mulberry32)
  function rng(seed) { let a = (seed >>> 0) || 1; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function sci(x, d) { if (!isFinite(x)) return '–'; if (x === 0) return '0'; d = d == null ? 2 : d; let e = Math.floor(Math.log10(Math.abs(x))), m = x / Math.pow(10, e); if (+Math.abs(m).toFixed(d) >= 10) { m /= 10; e++; } return U.f(m, d) + ' × ' + U.p10(e); }
  function num(x) { if (!isFinite(x)) return '–'; if (x === 0) return '0'; const a = Math.abs(x); if (a >= 1e5 || a < 1e-4) return sci(x, 2); if (a >= 1000) return U.int(+x.toPrecision(4)).replace('-', '−'); return String(+x.toPrecision(4)).replace('-', '−'); }
  function human(n) { if (!isFinite(n)) return '–'; const a = Math.abs(n); if (a >= 1e15) return sci(n, 2); if (a >= 1e12) return +(n / 1e12).toPrecision(4) + ' trillion'; if (a >= 1e9) return +(n / 1e9).toPrecision(4) + ' billion'; if (a >= 1e6) return +(n / 1e6).toPrecision(4) + ' million'; return U.int(n); }
  function pick(parent, label, options, value, onchange) { const s = Book.select(parent, label, options, value, onchange); s.style.maxWidth = '100%'; s.parentNode.style.maxWidth = '100%'; return s; }
  function fire(inp, v) { inp.value = v; inp.dispatchEvent(new Event('input')); }
  const TXT = 'flex:1;min-width:160px;font:13px var(--font-mono);padding:4px 6px', LAB = 'display:flex;flex:1;min-width:220px;gap:6px;align-items:center';

  // Table 2.2: dataset, tokens (billions), weight in training mix, epochs elapsed when training for 300B tokens (the paper's column)
  const T22 = [
    { n: 'Common Crawl (filtered)', tok: 410, w: 0.60, ep: 0.44 },
    { n: 'WebText2', tok: 19, w: 0.22, ep: 2.9 },
    { n: 'Books1', tok: 12, w: 0.08, ep: 1.9 },
    { n: 'Books2', tok: 55, w: 0.08, ep: 0.43 },
    { n: 'Wikipedia', tok: 3, w: 0.03, ep: 3.4 }
  ];
  // Table 2.1: model, batch size (tokens), learning rate
  const T21 = [
    { n: 'GPT-3 Small (125M)', b: 0.5e6, lr: 6.0e-4 }, { n: 'GPT-3 Medium (350M)', b: 0.5e6, lr: 3.0e-4 }, { n: 'GPT-3 Large (760M)', b: 0.5e6, lr: 2.5e-4 },
    { n: 'GPT-3 XL (1.3B)', b: 1e6, lr: 2.0e-4 }, { n: 'GPT-3 2.7B', b: 1e6, lr: 1.6e-4 }, { n: 'GPT-3 6.7B', b: 2e6, lr: 1.2e-4 },
    { n: 'GPT-3 13B', b: 2e6, lr: 1.0e-4 }, { n: 'GPT-3 175B', b: 3.2e6, lr: 0.6e-4 }
  ];
  // Table D.1: model, total train compute (PF-days, as printed), flops (as printed), params (M), training tokens (billions),
  // flops per param per token, fwd-pass flops per active param per token (as printed), fraction of params active
  const D1 = [
    ['T5-Small', '2.08E+00', '1.80E+20', 60, 1000, 3, 1, 0.5], ['T5-Base', '7.64E+00', '6.60E+20', 220, 1000, 3, 1, 0.5],
    ['T5-Large', '2.67E+01', '2.31E+21', 770, 1000, 3, 1, 0.5], ['T5-3B', '1.04E+02', '9.00E+21', 3000, 1000, 3, 1, 0.5],
    ['T5-11B', '3.82E+02', '3.30E+22', 11000, 1000, 3, 1, 0.5], ['BERT-Base', '1.89E+00', '1.64E+20', 109, 250, 6, 2, 1],
    ['BERT-Large', '6.16E+00', '5.33E+20', 355, 250, 6, 2, 1], ['RoBERTa-Base', '1.74E+01', '1.50E+21', 125, 2000, 6, 2, 1],
    ['RoBERTa-Large', '4.93E+01', '4.26E+21', 355, 2000, 6, 2, 1], ['GPT-3 Small', '2.60E+00', '2.25E+20', 125, 300, 6, 2, 1],
    ['GPT-3 Medium', '7.42E+00', '6.41E+20', 356, 300, 6, 2, 1], ['GPT-3 Large', '1.58E+01', '1.37E+21', 760, 300, 6, 2, 1],
    ['GPT-3 XL', '2.75E+01', '2.38E+21', 1320, 300, 6, 2, 1], ['GPT-3 2.7B', '5.52E+01', '4.77E+21', 2650, 300, 6, 2, 1],
    ['GPT-3 6.7B', '1.39E+02', '1.20E+22', 6660, 300, 6, 2, 1], ['GPT-3 13B', '2.68E+02', '2.31E+22', 12850, 300, 6, 2, 1],
    ['GPT-3 175B', '3.64E+03', '3.14E+23', 174600, 300, 6, 2, 1]
  ].map(function (r) { return { n: r[0], pfs: r[1], fls: r[2], pf: Number(r[1]), fl: Number(r[2]), P: r[3] * 1e6, T: r[4] * 1e9, F: r[5], fwd: r[6], frac: r[7] }; });
  const PFDAY = 8.64e19;                               // App. D: one petaflop/s-day in flops (1e15 × 86,400 s)
  function famColor(n) { return n.indexOf('T5') === 0 ? C.teal : n.indexOf('BERT') === 0 ? C.blue : n.indexOf('RoBERTa') === 0 ? C.purple : 'var(--accent)'; }

  // ---------- Ch. 19: the training mix ----------
  W.dataMix = function (host) {
    Book.head(host, 'Five sources, mixed by weight and not by size', 'For each source: tokens drawn = total training tokens × weight, and epochs = tokens drawn ÷ size of the source. Move the total (the paper trained for 300 billion tokens) and switch the mix to “in proportion to size” to see what the paper chose not to do.');
    const ctr = el('div', { class: 'controls' }, host), tab = el('div', null, host), bars = el('div', null, host), note = U.out(host);
    let total = 300, mode = 'paper';
    const sl = Book.slider(ctr, 'training tokens', 50, 600, 10, total, function (v) { total = v; draw(); }, function (v) { return v + ' billion' + (v === 300 ? ' (paper)' : ''); });
    pick(ctr, 'mix:', [{ value: 'paper', label: 'the paper’s weights (Table 2.2)' }, { value: 'size', label: 'in proportion to size (not used)' }], mode, function (v) { mode = v; draw(); });
    Book.button(ctr, 'Back to 300 billion', function () { fire(sl, 300); });
    function draw() {
      const sumTok = T22.reduce(function (s, d) { return s + d.tok; }, 0);
      const rows = T22.map(function (d) { const w = mode === 'paper' ? d.w : d.tok / sumTok, drawn = total * w; return { d: d, w: w, drawn: drawn, ep: drawn / d.tok }; });
      const sumW = rows.reduce(function (s, r) { return s + r.w; }, 0), sumD = rows.reduce(function (s, r) { return s + r.drawn; }, 0);
      tab.innerHTML = '';
      U.table(tab, ['source', 'size (billion tokens)', 'weight in mix', 'tokens drawn (billion)', 'epochs, our calculation', 'paper’s column (at 300 billion)'], rows.map(function (r) {
        return ['<b>' + r.d.n + '</b>', String(r.d.tok), U.pct(r.w, mode === 'paper' ? 0 : 1), U.f(r.drawn, 1), '<b>' + U.f(r.ep, 2) + '</b>', String(r.d.ep)];
      }).concat([['sum', String(sumTok), U.pct(sumW, 0), U.f(sumD, 1), '', '']]));
      U.hbars(bars, rows.map(function (r) { return { label: r.d.n, value: Math.min(7.5, r.ep), note: U.f(r.ep, 2) + ' epochs', color: r.ep > 1 ? C.orange : C.blue }; }), { max: 7.5, ticks: [0, 1, 2, 3, 4, 5, 6, 7], ref: 1, labelW: 170 });
      const more = rows.filter(function (r) { return r.ep > 1; }).map(function (r) { return r.d.n; });
      let t = 'Training for ' + total + ' billion tokens. Read more than once (orange, right of the dashed line at 1 epoch): ' + (more.length ? more.join(', ') : 'no source') + '. ';
      if (mode === 'paper') t += 'The printed weights add up to ' + U.pct(sumW, 0) + ' (rounding in the paper), so the drawn tokens add up to ' + U.f(sumD, 1) + ' billion. ' + (total === 300 ? 'Our epochs from the rounded columns are close to the paper’s column but not identical: 0.44, 3.47, 2.00, 0.44, 3.00 against 0.44, 2.9, 1.9, 0.43, 3.4. Rounded sizes and weights can explain Books1 and Wikipedia; they cannot fully explain WebText2, and the paper gives no further detail.' : 'The paper’s column is only for 300 billion tokens.');
      else t += 'With weights in proportion to size, every source is read the same number of times: ' + U.f(total / sumTok, 2) + ' epochs (' + total + ' ÷ ' + sumTok + '). Common Crawl would then be ' + U.pct(410 / sumTok, 0) + ' of what the model reads, against 60% in the paper’s mix. Our calculation.';
      note.innerHTML = t;
    }
    draw();
  };

  // ---------- Ch. 20: the Pareto keep rule ----------
  W.paretoFilter = function (host) {
    Book.head(host, 'Which documents survive the filter?', 'A document is kept if a random draw from numpy’s Pareto distribution exceeds 1 − score. Move the score and α to read the keep probability (2 − score)<sup>−α</sup> (our derivation). Below, the rule is run on 2,000 toy documents whose scores are spread evenly from 0 to 1.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = U.out(host), sim = el('div', null, host), note = U.note(host, '');
    let s = 0.8, a = 9, seed = 1;
    function keep(sc, al) { return Math.pow(2 - sc, -al); }
    Book.slider(ctr, 'document score', 0, 1, 0.01, s, function (v) { s = v; draw(); }, function (v) { return v.toFixed(2); });
    Book.slider(ctr, 'α', 1, 20, 0.5, a, function (v) { a = v; draw(); }, function (v) { return v.toFixed(1) + (v === 9 ? ' (paper)' : ''); });
    Book.button(ctr, 'New sample of 2,000', function () { seed++; draw(); });
    function draw() {
      const pts = [], p9 = []; for (let i = 0; i <= 100; i++) { pts.push([i / 100, keep(i / 100, a)]); p9.push([i / 100, keep(i / 100, 9)]); }
      const ser = [{ name: 'P(keep) for α = ' + a.toFixed(1), color: 'var(--accent)', points: pts }];
      if (a !== 9) ser.push({ name: 'α = 9 (paper)', color: C.grey, dash: true, points: p9 });
      ser.push({ name: 'this document', color: C.red, dash: true, points: [[s, 0], [s, keep(s, a)]] });
      U.lines(chart, ser, { xlabel: 'document score (0 = looks like raw Common Crawl, 1 = looks curated)', ylabel: 'P(keep)', ymin: 0, ymax: 1, xmin: 0, xmax: 1, xticks: [0, 0.2, 0.4, 0.6, 0.8, 1], height: 230 });
      const p = keep(s, a);
      out.innerHTML = 'score ' + s.toFixed(2) + ' → threshold 1 − score = ' + (1 - s).toFixed(2) + '\nP(keep) = (1 + ' + (1 - s).toFixed(2) + ')<sup>−' + a.toFixed(1) + '</sup> = <b>' + (p >= 0.001 ? U.pct(p, 1) : sci(p * 100, 1) + '%') + '</b>, about 1 document in ' + (1 / p < 100 ? U.f(1 / p, 1) : U.int(1 / p)) + '. Our calculation from the rule in App. A.';
      // the rule itself, run on 2,000 toy documents
      const r = rng(seed * 7919 + 13), N = 2000, tot = [], kept = []; let sumAll = 0, sumK = 0, nK = 0;
      for (let b = 0; b < 10; b++) { tot.push(0); kept.push(0); }
      for (let i = 0; i < N; i++) {
        const sc = r(), x = Math.pow(1 - r(), -1 / a) - 1, b = Math.min(9, Math.floor(sc * 10));   // x: one Lomax draw, as np.random.pareto(a) returns
        tot[b]++; sumAll += sc; if (x > 1 - sc) { kept[b]++; nK++; sumK += sc; }
      }
      sim.innerHTML = '';
      const Wd = 640, H = 200, l = 14, bw = (Wd - 2 * l) / 10, mx = Math.max.apply(null, tot), svg = U.svg(sim, Wd, H, 440);
      for (let b = 0; b < 10; b++) {
        const x = l + b * bw, ht = 130 * tot[b] / mx, hk = 130 * kept[b] / mx;
        S('rect', { x: x + 5, y: 160 - ht, width: bw - 10, height: ht, rx: 3, fill: 'var(--line)' }, svg);
        S('rect', { x: x + 5, y: 160 - hk, width: bw - 10, height: hk, rx: 3, fill: C.green }, svg);
        U.text(svg, x + bw / 2, 160 - ht - 5, kept[b] + ' / ' + tot[b], { s: 11 });
        U.text(svg, x + bw / 2, 176, (b / 10).toFixed(1) + '–' + ((b + 1) / 10).toFixed(1), { s: 11 });
      }
      U.text(svg, Wd / 2, 194, 'score of the document (toy sample; green = kept, grey = all)', { s: 11.5 });
      note.innerHTML = 'Simulation (toy scores, seed ' + seed + '): <b>' + U.int(nK) + '</b> of ' + U.int(N) + ' documents kept (' + U.pct(nK / N, 1) + '). Mean score of all documents ' + U.f(sumAll / N, 2) + ', of the kept ones ' + (nK ? U.f(sumK / nK, 2) : '–') + '. A few low-scoring documents get through: that is intended, the paper wants to “still include some documents that were out of distribution”. Real Common Crawl scores are not spread evenly; the paper does not publish their distribution.';
    }
    draw();
  };

  // ---------- Ch. 21: Jaccard similarity and MinHash ----------
  function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
  function mix(h) { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; }
  function shingles(text, k) {
    const w = (String(text).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).slice(0, 400), set = new Set();
    for (let i = 0; i + k <= w.length; i++) set.add(w.slice(i, i + k).join(' '));
    return Array.from(set);
  }
  W.minhash = function (host) {
    Book.head(host, 'Estimate the overlap of two texts with a handful of hashes', 'Edit the two texts. Each is cut into shingles (runs of k words); the exact Jaccard similarity is shared ÷ all distinct. Then every hash function gives each shingle a pseudo-random number and keeps the smallest per text. The share of hash functions on which the two texts agree is the MinHash estimate.');
    const c1 = el('div', { class: 'controls' }, host), c2 = el('div', { class: 'controls' }, host), c3 = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    const ia = el('input', { type: 'text', value: 'the quick brown fox jumps over the lazy dog near the river bank', style: TXT }, el('label', { text: 'A: ', style: LAB }, c1));
    const ib = el('input', { type: 'text', value: 'the quick brown fox jumped over the lazy dog near the river', style: TXT }, el('label', { text: 'B: ', style: LAB }, c2));
    let k = 2, nh = 10, fam = 1;
    pick(c3, 'shingle:', [{ value: 1, label: '1 word (closest to the paper)' }, { value: 2, label: '2 words' }, { value: 3, label: '3 words' }], k, function (v) { k = +v; draw(); });
    Book.slider(c3, 'hash functions', 1, 64, 1, nh, function (v) { nh = v; draw(); }, function (v) { return v + (v === 10 ? ' (paper)' : ''); });
    Book.button(c3, 'New hash family', function () { fam++; draw(); });
    ia.addEventListener('input', draw); ib.addEventListener('input', draw);
    function chips(list, other, label) {
      const items = list.slice(0, 24).map(function (x) { return { w: x, cls: other.has(x) ? 'hl' : '' }; });
      if (list.length > 24) items.push({ w: '… +' + (list.length - 24), cls: 'mask' });
      U.words(box, items, label);
    }
    function draw() {
      box.innerHTML = ''; note.innerHTML = '';
      const A = shingles(ia.value, k), B = shingles(ib.value, k);
      if (!A.length || !B.length) { note.innerHTML = 'Each text needs at least ' + k + ' word' + (k > 1 ? 's' : '') + ' (letters or digits) to make one shingle. Type a longer text.'; return; }
      const sA = new Set(A), sB = new Set(B), inter = A.filter(function (x) { return sB.has(x); }).length, uni = A.length + B.length - inter, J = inter / uni;
      chips(A, sB, 'A (' + A.length + ')'); chips(B, sA, 'B (' + B.length + ')');
      const hA = A.map(fnv), hB = B.map(fnv), r = rng(fam * 104729 + 7), rows = [], marks = []; let agree = 0;
      for (let i = 0; i < 64; i++) {
        const seed = (r() * 4294967296) >>> 0; if (i >= nh) continue;
        let ma = 0, va = 4294967296, mb = 0, vb = 4294967296;
        hA.forEach(function (h, j) { const v = mix(h ^ seed); if (v < va) { va = v; ma = j; } });
        hB.forEach(function (h, j) { const v = mix(h ^ seed); if (v < vb) { vb = v; mb = j; } });
        const ok = va === vb; if (ok) agree++;
        marks.push({ w: ok ? '✓' : '✗', cls: ok ? 'ok' : 'bad', title: 'hash ' + (i + 1) });
        if (i < 10) rows.push([String(i + 1), U.esc(A[ma]) + ' <span style="color:var(--muted)">(' + va + ')</span>', U.esc(B[mb]) + ' <span style="color:var(--muted)">(' + vb + ')</span>', ok ? '✓ same' : '✗ different']);
      }
      U.words(box, marks, 'hashes');
      U.table(box, ['hash', 'shingle with the smallest number in A', 'in B', 'agree?'], rows);
      const est = agree / nh, sd = Math.sqrt(J * (1 - J) / nh);
      note.innerHTML = 'Exact Jaccard = shared ÷ all distinct = ' + inter + ' ÷ ' + uni + ' = <b>' + U.f(J, 3) + '</b> (shared shingles are highlighted).\nMinHash estimate = agreeing hashes ÷ hashes = ' + agree + ' ÷ ' + nh + ' = <b>' + U.f(est, 3) + '</b>.\nWith ' + nh + ' hash function' + (nh > 1 ? 's' : '') + ' the estimate can only be a multiple of ' + U.f(1 / nh, 3) + ', and its typical error is √(J(1 − J) ÷ ' + nh + ') = ' + U.f(sd, 3) + ' (our calculation).' + (nh > 10 ? ' The table shows the first 10 hash functions.' : '') + ' Toy hash family (seed ' + fam + '); the texts are yours, not the paper’s data.';
    }
    draw();
  };

  // ---------- Ch. 22: packing documents into context windows ----------
  W.docPacking = function (host) {
    Book.head(host, 'Documents packed into full windows', 'A toy stream of documents of different lengths, each followed by one end-of-text token (dark cell), is cut into windows of equal size. Every row is one training sequence. GPT-3’s real window is 2,048 tokens; here it is small enough to see.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), tab = el('div', null, host), note = U.out(host);
    let n = 24, mean = 10, seed = 1; const ROWS = 6, PAL = [C.blue, C.orange, C.green, C.purple, C.teal, C.pink];
    Book.slider(ctr, 'window size shown', 8, 48, 4, n, function (v) { n = v; draw(); }, function (v) { return v + ' tokens (real: 2,048)'; });
    Book.slider(ctr, 'typical document length', 3, 60, 1, mean, function (v) { mean = v; draw(); }, function (v) { return v + ' tokens'; });
    Book.button(ctr, 'New documents', function () { seed++; draw(); });
    function draw() {
      const r = rng(seed * 977 + 5), cells = [], lens = [];
      while (cells.length < ROWS * n) {
        const len = Math.max(1, Math.round(-mean * Math.log(1 - r()))), d = lens.length; lens.push(len);
        for (let j = 0; j < len; j++) cells.push({ d: d, first: j === 0 });
        cells.push({ d: d, delim: true });
      }
      cells.length = ROWS * n;
      box.innerHTML = ''; tab.innerHTML = '';
      const c = 13, lw = 66, Wd = lw + n * c + 6, H = ROWS * (c + 7) + 8, sb = el('div', { class: 'scroll-x' }, box);
      const svg = S('svg', { viewBox: '0 0 ' + Wd + ' ' + H, style: 'display:block;width:100%;max-width:' + Math.round(Wd * 1.5) + 'px;min-width:' + Math.min(Wd, 320) + 'px', role: 'img' }, sb);
      const rows = []; let crossing = 0;
      for (let w = 0; w < ROWS; w++) {
        const y = 4 + w * (c + 7), docs = new Set(); let del = 0, starts = 0;
        U.text(svg, lw - 6, y + c - 2.5, 'window ' + (w + 1), { a: 'end', s: 11 });
        for (let i = 0; i < n; i++) {
          const q = cells[w * n + i]; docs.add(q.d); if (q.delim) del++; if (q.first && i > 0) starts++;
          S('rect', { x: lw + i * c, y: y, width: c - 1.5, height: c, rx: 2.5, fill: q.delim ? 'var(--ink)' : U.rgba(PAL[q.d % PAL.length], 0.6) }, svg);
        }
        if (docs.size > 1) crossing++;
        rows.push([String(w + 1), String(docs.size), String(del), String(starts), String(n - 1)]);
      }
      U.table(tab, ['window', 'documents touched', 'end-of-text tokens', 'documents that start inside', 'next-token predictions (n − 1)'], rows);
      const used = lens.reduce(function (s, l) { return s + l + 1; }, 0), wins = lens.reduce(function (s, l) { return s + Math.ceil((l + 1) / n); }, 0);
      note.innerHTML = ROWS + ' windows × ' + n + ' tokens = ' + ROWS * n + ' tokens, all of them real text or delimiters: nothing is padding. ' + crossing + ' of ' + ROWS + ' windows hold text from more than one document. Inside a window, position 1 predicts token 2, position 2 predicts token 3, and so on: ' + (n - 1) + ' predictions per window here, 2,047 for a real 2,048-token window (our count; a training loop may also take the first token of the next window as a target, the paper does not say).\nIf each of these ' + lens.length + ' documents sat in its own window(s), padded to full length, they would need ' + wins + ' windows, of which ' + U.pct(1 - used / (wins * n), 0) + ' of the positions would be empty padding (our calculation). The attention mask is the ordinary causal one: tokens after a delimiter can still look back at the document before it. Toy lengths (seed ' + seed + '); how the real stream was cut is not described in the paper.';
    }
    draw();
  };

  // ---------- Ch. 23: Adam, step by step ----------
  W.adamStep = function (host) {
    Book.head(host, 'Adam on one parameter, step by step', 'One parameter θ starts at 1. Type a sequence of gradients (or draw seeded random ones) and follow the two running averages m and v, their bias-corrected versions, the Adam step and the weight-decay step. β₁ = 0.9 and ε = 10⁻⁸ as in the paper; switch β₂ and compare how fast v forgets a large gradient.');
    const c1 = el('div', { class: 'controls' }, host), c2 = el('div', { class: 'controls' }, host), tab = el('div', null, host), note = U.out(host);
    const inp = el('input', { type: 'text', value: '2, 2, 2, -1, 0.5, 10, 0.5, 0.5', style: TXT }, el('label', { text: 'gradients: ', style: LAB }, c1));
    let b2 = 0.95, lg = -1, lam = 0.1, seed = 0; const b1 = 0.9, eps = 1e-8;
    inp.addEventListener('input', draw);
    Book.button(c1, 'Random gradients (seeded)', function () { seed++; const r = rng(seed * 31 + 3), g = []; for (let i = 0; i < 8; i++) g.push(String(Math.round((r() * 6 - 3) * 10) / 10)); inp.value = g.join(', '); draw(); });
    pick(c2, 'β₂:', [{ value: 0.95, label: '0.95 (GPT-3)' }, { value: 0.999, label: '0.999 (the common setting, as in BERT)' }], b2, function (v) { b2 = +v; draw(); });
    Book.slider(c2, 'learning rate η', -4, -1, 0.5, lg, function (v) { lg = v; draw(); }, function (v) { return num(Math.pow(10, v)) + (v === -1 ? ' (toy)' : ''); });
    Book.slider(c2, 'weight decay λ', 0, 0.5, 0.05, lam, function (v) { lam = v; draw(); }, function (v) { return v.toFixed(2) + (v === 0.1 ? ' (paper)' : ''); });
    function parse(t) {
      const parts = String(t).split(/[,;\s]+/).filter(Boolean);
      if (!parts.length) return { err: 'Type one or more gradients, separated by commas, for example 2, 2, -1.' };
      const g = parts.map(Number);
      if (g.some(function (x) { return !isFinite(x); })) return { err: 'Gradients must be numbers separated by commas, for example 2, 2, -1.' };
      if (g.some(function (x) { return Math.abs(x) > 1e6; })) return { err: 'Keep each gradient between −1,000,000 and 1,000,000.' };
      return { g: g.slice(0, 12), cut: g.length > 12 };
    }
    function draw() {
      tab.innerHTML = ''; note.innerHTML = '';
      const p = parse(inp.value); if (p.err) { note.innerHTML = p.err; return; }
      const eta = Math.pow(10, lg), rows = []; let m = 0, v = 0, th = 1, first = null;
      p.g.forEach(function (g, i) {
        const t = i + 1; m = b1 * m + (1 - b1) * g; v = b2 * v + (1 - b2) * g * g;
        const mh = m / (1 - Math.pow(b1, t)), vh = v / (1 - Math.pow(b2, t)), st = -eta * mh / (Math.sqrt(vh) + eps), dec = -eta * lam * th;
        th = th + st + dec; if (!first) first = { g: g, mh: mh, vh: vh, st: st };
        rows.push([String(t), num(g), num(m), num(v), num(mh), num(vh), num(st), num(dec), '<b>' + num(th) + '</b>']);
      });
      U.table(tab, ['t', 'gradient g', 'm', 'v', 'm̂ = m ÷ (1 − β₁ᵗ)', 'v̂ = v ÷ (1 − β₂ᵗ)', 'Adam step −η·m̂ ÷ (√v̂ + ε)', 'decay step −η·λ·θ', 'θ after'], rows);
      note.innerHTML = 'Step 1: m̂ = ' + num(first.mh) + ' and v̂ = ' + num(first.vh) + ', so the Adam step is −η × ' + num(first.mh) + ' ÷ ' + num(Math.sqrt(first.vh)) + ' = ' + num(first.st) + '. Whatever the size of the first gradient, the first step has size η' + (first.g === 0 ? ' (unless the gradient is exactly 0)' : '') + ': Adam divides the size of the gradient away and keeps its sign.\nWith β₂ = ' + b2 + ', v is an average over roughly the last 1 ÷ (1 − β₂) = ' + U.int(1 / (1 - b2)) + ' steps (our calculation). After one large gradient, the following steps stay small until v has forgotten it: quickly with 0.95, very slowly with 0.999. The decay step does not go through m and v (“decoupled”), it shrinks θ by the fraction η·λ = ' + num(eta * lam) + ' per step.' + (p.cut ? ' Only the first 12 gradients are used.' : '') + ' Toy numbers: GPT-3’s learning rates are 0.6 × 10⁻⁴ to 6 × 10⁻⁴ (Table 2.1).';
    }
    draw();
  };

  // ---------- Ch. 23: gradient clipping ----------
  W.clipDemo = function (host) {
    Book.head(host, 'Clip the gradient to a maximum length', 'A gradient with two components (a real one has one per parameter, 175 billion for the largest model). If its length, the norm, is above the limit, the whole vector is scaled down to the limit; its direction does not change.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    let g1 = 3, g2 = 4, c = 1;
    Book.slider(ctr, 'g₁', -4, 4, 0.1, g1, function (v) { g1 = v; draw(); }, function (v) { return U.f(v, 1); });
    Book.slider(ctr, 'g₂', -4, 4, 0.1, g2, function (v) { g2 = v; draw(); }, function (v) { return U.f(v, 1); });
    Book.slider(ctr, 'limit', 0.25, 3, 0.25, c, function (v) { c = v; draw(); }, function (v) { return v.toFixed(2) + (v === 1 ? ' (paper)' : ''); });
    function draw() {
      box.innerHTML = '';
      const nrm = Math.sqrt(g1 * g1 + g2 * g2), sc = nrm > c ? c / nrm : 1, Wd = 360, o = Wd / 2, k = 28, sb = el('div', { class: 'scroll-x' }, box);
      const svg = S('svg', { viewBox: '0 0 ' + Wd + ' ' + Wd, style: 'display:block;width:100%;max-width:360px;margin:0 auto', role: 'img' }, sb);
      S('line', { x1: 8, x2: Wd - 8, y1: o, y2: o, stroke: 'var(--line)' }, svg); S('line', { x1: o, x2: o, y1: 8, y2: Wd - 8, stroke: 'var(--line)' }, svg);
      S('circle', { cx: o, cy: o, r: c * k, fill: U.rgba(C.green, 0.08), stroke: 'var(--muted)', 'stroke-dasharray': '4 3' }, svg);
      if (nrm > 0) { U.arrow(svg, o, o, o + g1 * k, o - g2 * k, { color: C.red, w: 2 }); U.arrow(svg, o, o, o + g1 * sc * k, o - g2 * sc * k, { color: C.green, w: 3.2 }); }
      U.text(svg, Wd - 10, o - 6, 'g₁', { a: 'end', s: 11 }); U.text(svg, o + 6, 16, 'g₂', { a: 'start', s: 11 });
      U.text(svg, o, Wd - 8, 'dashed circle: norm = ' + c.toFixed(2), { s: 11 });
      note.innerHTML = 'gradient g = (' + U.f(g1, 1) + ', ' + U.f(g2, 1) + ')   norm ‖g‖ = √(' + U.f(g1 * g1, 2) + ' + ' + U.f(g2 * g2, 2) + ') = <b>' + U.f(nrm, 3) + '</b>\n' + (nrm > c ? 'above the limit ' + c.toFixed(2) + ' → scale factor = ' + c.toFixed(2) + ' ÷ ' + U.f(nrm, 3) + ' = <b>' + U.f(sc, 3) + '</b>\nclipped gradient (green) = (' + U.f(g1 * sc, 3) + ', ' + U.f(g2 * sc, 3) + '), norm ' + U.f(nrm * sc, 3) : 'not above the limit ' + c.toFixed(2) + ' → scale factor 1, the gradient is used unchanged (green covers red)') + '\nGPT-3 clips the global norm, over all parameters together, at 1.0 [App. B].';
    }
    draw();
  };

  // ---------- Ch. 24: learning-rate schedule and batch ramp ----------
  W.lrSchedule = function (host) {
    Book.head(host, 'Learning rate and batch size over 300 billion tokens', 'Pick a model: its peak learning rate and full batch size come from Table 2.1. The curves follow App. B: linear warm-up over 375 million tokens, cosine decay to 10% of the peak at 260 billion tokens, then constant; batch size from 32,000 tokens up to the full value. Move “read off at” to get the values at any point, and zoom in to see the warm-up.');
    const ctr = el('div', { class: 'controls' }, host), ctr2 = el('div', { class: 'controls' }, host), ch1 = el('div', null, host), ch2 = el('div', null, host), note = U.out(host);
    let mi = 7, view = 300, ramp = 8, frac = 0.5; const WARM = 0.375e9, DEC = 260e9, END = 300e9, B0 = 32000;
    pick(ctr, 'model:', T21.map(function (m, i) { return { value: i, label: m.n }; }), mi, function (v) { mi = +v; draw(); });
    pick(ctr, 'show:', [{ value: 300, label: 'all 300 billion tokens' }, { value: 15, label: 'the first 15 billion' }, { value: 1, label: 'the first 1 billion' }], view, function (v) { view = +v; draw(); });
    Book.slider(ctr2, 'read off at', 0, 100, 0.5, 50, function (v) { frac = v / 100; draw(); }, function (v) { return v + '% of the range shown'; });
    Book.slider(ctr2, 'batch ramp length', 4, 12, 1, ramp, function (v) { ramp = v; draw(); }, function (v) { return v + ' billion tokens (paper: 4–12)'; });
    function lrAt(t, peak) { if (t < WARM) return peak * t / WARM; if (t >= DEC) return 0.1 * peak; return peak * (0.1 + 0.9 * 0.5 * (1 + Math.cos(Math.PI * t / DEC))); }
    function draw() {
      const M = T21[mi], R = ramp * 1e9, X = view * 1e9, t = frac * X;
      const batch = function (x) { return x < R ? B0 + (M.b - B0) * x / R : M.b; };
      // optimiser steps up to x tokens = integral of dx / batch(x): our calculation, assuming the ramp is linear in tokens seen
      const steps = function (x) { const a = Math.min(x, R); return R / (M.b - B0) * Math.log(batch(a) / B0) + Math.max(0, x - R) / M.b; };
      const xs = [WARM, R, DEC].filter(function (x) { return x < X; }); for (let i = 0; i <= 240; i++) xs.push(X * i / 240);
      xs.sort(function (a, b) { return a - b; });
      const ticks = [0, 0.25, 0.5, 0.75, 1].map(function (f) { return +(view * f).toFixed(2); }), lv = lrAt(t, M.lr), bv = batch(t);
      U.lines(ch1, [{ name: 'learning rate', color: 'var(--accent)', points: xs.map(function (x) { return [x / 1e9, lrAt(x, M.lr) / 1e-4]; }) }, { name: 'read off here', color: C.red, dash: true, marker: 'none', points: [[t / 1e9, 0], [t / 1e9, lv / 1e-4]] }],
        { xlabel: 'tokens seen (billions)', ylabel: 'learning rate (× 10⁻⁴)', ymin: 0, ymax: M.lr / 1e-4 * 1.1, ydec: 2, xmin: 0, xmax: view, xticks: ticks, height: 200 });
      U.lines(ch2, [{ name: 'batch size', color: C.teal, points: xs.map(function (x) { return [x / 1e9, batch(x) / 1e6]; }) }, { name: 'read off here', color: C.red, dash: true, marker: 'none', points: [[t / 1e9, 0], [t / 1e9, bv / 1e6]] }],
        { xlabel: 'tokens seen (billions)', ylabel: 'batch size (million tokens)', ymin: 0, ymax: M.b / 1e6 * 1.1, ydec: 2, xmin: 0, xmax: view, xticks: ticks, height: 180 });
      const phase = t < WARM ? 'linear warm-up' : t < DEC ? 'cosine decay' : 'constant at 10% of the peak';
      note.innerHTML = M.n + ': peak learning rate ' + sci(M.lr, 1) + ', full batch ' + human(M.b) + ' tokens [Table 2.1].\nAt ' + human(t) + ' tokens seen: learning rate <b>' + sci(lv, 2) + '</b> (' + U.pct(lv / M.lr, 1) + ' of the peak, phase: ' + phase + '), batch size <b>' + U.int(bv) + '</b> tokens = ' + (bv / 2048).toLocaleString('en-US', { maximumFractionDigits: 1 }) + ' windows of 2,048.\nOptimiser steps so far: about ' + U.int(steps(t)) + '; for the whole run of 300 billion tokens: about <b>' + U.int(steps(END)) + '</b>. Without the ramp it would be 300 billion ÷ ' + human(M.b) + ' = ' + U.int(END / M.b) + '. The step counts are our calculation, not numbers from the paper: they assume “32k” means 32,000, a ramp that is linear in tokens seen, and the ramp length you set (the paper gives only the range 4 to 12 billion “depending on the model size”). The exact cosine formula is also our reading of App. B.';
    }
    draw();
  };

  // ---------- Ch. 25: compute ----------
  W.computeCalc = function (host) {
    Book.head(host, 'From parameters and tokens to petaflop/s-days', 'Choose a row of Table D.1, or move the sliders. Flops = parameters × training tokens × flops per parameter per token; divide by 8.64 × 10¹⁹ to get petaflop/s-days. The paper’s printed values stand next to the live result.');
    const ctr = el('div', { class: 'controls' }, host), ctr2 = el('div', { class: 'controls' }, host), tab = el('div', null, host), note = U.out(host);
    let row = 16, P = D1[16].P, T = D1[16].T, F = D1[16].F;
    const snap = function (v, exact) { return Math.abs(v - Math.log10(exact)) <= 0.0051 ? exact : Math.pow(10, v); };
    const cur = function () { return row >= 0 ? D1[row] : null; };
    const sel = pick(ctr, 'model:', D1.map(function (r, i) { return { value: i, label: r.n }; }).concat([{ value: -1, label: 'custom (sliders)' }]), row, function (v) {
      row = +v; const r = cur(); if (r) { F = r.F; fs.value = String(F); fire(sp, Math.log10(r.P).toFixed(2)); fire(st, Math.log10(r.T).toFixed(2)); } draw();
    });
    const sp = Book.slider(ctr2, 'parameters', 7, 12, 0.01, Math.log10(P).toFixed(2), function (v) { const r = cur(); P = r ? snap(v, r.P) : Math.pow(10, v); if (r && P !== r.P) { row = -1; sel.value = '-1'; } draw(); }, function (v) { const r = cur(); return human(r ? snap(v, r.P) : Math.pow(10, v)); });
    const st = Book.slider(ctr2, 'training tokens', 9, 13, 0.01, Math.log10(T).toFixed(2), function (v) { const r = cur(); T = r ? snap(v, r.T) : Math.pow(10, v); if (r && T !== r.T) { row = -1; sel.value = '-1'; } draw(); }, function (v) { const r = cur(); return human(r ? snap(v, r.T) : Math.pow(10, v)); });
    const fs = pick(ctr, 'flops per param per token:', [{ value: 6, label: '6 (all parameters active)' }, { value: 3, label: '3 (half active: T5)' }], F, function (v) { F = +v; const r = cur(); if (r && r.F !== F) { row = -1; sel.value = '-1'; } draw(); });
    function draw() {
      const fl = P * T * F, pf = fl / PFDAY, r = cur(); tab.innerHTML = '';
      const rows = [
        ['parameters', human(P), r ? U.int(r.P / 1e6) + ' M' : ''],
        ['training tokens', human(T), r ? U.int(r.T / 1e9) + ' billion' : ''],
        ['flops per parameter per token', '2 (one multiply, one add) × 3 (backward pass) × ' + (F === 6 ? '1.0' : '0.5') + ' (share of parameters active) = ' + F, r ? String(r.F) + ' (printed: fwd ' + r.fwd + ', mult 3, active ' + r.frac.toFixed(1) + ')' : ''],
        ['total flops = product of the three', '<b>' + sci(fl, 2) + '</b>', r ? r.fls : ''],
        ['petaflop/s-days = flops ÷ 8.64 × 10¹⁹', '<b>' + (pf >= 1e5 || pf < 0.01 ? sci(pf, 2) : num(pf)) + '</b>', r ? r.pfs : '']
      ];
      U.table(tab, ['quantity', 'computed here', 'Table D.1 as printed'], rows);
      const g = D1[16].pf;
      note.innerHTML = 'That is ' + (pf / g >= 0.01 ? U.f(pf / g, 2) : sci(pf / g, 1)) + ' × the compute of GPT-3 175B (3.64E+03 PF-days). A machine doing a steady 10¹⁵ operations per second would need ' + (pf >= 730 ? U.f(pf / 365, 1) + ' years' : pf >= 1e5 || pf < 0.01 ? sci(pf, 2) + ' days' : num(pf) + ' days') + ' (our calculation).' + (r ? ' Our product and the printed value agree to the three digits printed.' : '') + (r && r.fwd === 1 ? '\nNote on the T5 rows: the table prints “1” forward flop per active parameter, but 3 × 1 × 0.5 would be 1.5, not the printed 3; the caption (one multiply and one add, so 2) and the printed totals both correspond to 3 × 2 × 0.5 = 3. We report the table as printed.' : '') + '\nAttention itself is left out, as in the paper (“less than 10% of the total compute”) [App. D].';
    }
    draw();
  };

  W.computeBars = function (host) {
    Book.head(host, 'Training compute of 17 models, on a logarithmic scale', 'Every row of Table D.1, redrawn (the paper’s Fig. 2.2 shows the same data). Each step to the right along the axis is ten times more compute. Sort by compute and look for GPT-3 2.7B next to RoBERTa-Large.');
    const ctr = el('div', { class: 'controls' }, host), bars = el('div', null, host), leg = el('div', null, host), note = U.out(host);
    let order = 'table', src = 'paper';
    pick(ctr, 'order:', [{ value: 'table', label: 'as in Table D.1' }, { value: 'pf', label: 'by compute' }], order, function (v) { order = v; draw(); });
    pick(ctr, 'values:', [{ value: 'paper', label: 'printed in Table D.1' }, { value: 'ours', label: 'recomputed from the columns' }], src, function (v) { src = v; draw(); });
    U.legend(leg, [{ name: 'T5', color: C.teal }, { name: 'BERT', color: C.blue }, { name: 'RoBERTa', color: C.purple }, { name: 'GPT-3', color: 'var(--accent)' }]);
    function draw() {
      let rows = D1.map(function (r) { const v = src === 'paper' ? r.pf : r.P * r.T * r.F / PFDAY; return { label: r.n, pf: v, value: Math.log10(v), note: src === 'paper' ? r.pfs : sci(v, 2), color: famColor(r.n), bold: r.n === 'GPT-3 175B' }; });
      if (order === 'pf') rows = rows.slice().sort(function (a, b) { return a.pf - b.pf; });
      U.hbars(bars, rows, { max: 4.2, ticks: [0, 1, 2, 3, 4], tickFmt: function (t) { return U.int(Math.pow(10, t)); }, labelW: 120, rowH: 22 });
      const a = D1[13], b = D1[8];
      note.innerHTML = 'Axis: petaflop/s-days, logarithmic (1, 10, 100, 1,000, 10,000). ' + (src === 'ours' ? 'Recomputed values are our calculation from the table’s own columns; they match the printed ones to the digits printed. ' : '') + 'GPT-3 175B: 3.64E+03, about ' + U.int(D1[16].pf / D1[15].pf) + ' times GPT-3 13B and about ' + U.f(D1[16].pf / D1[4].pf, 1) + ' times T5-11B (ratios: our calculation). ' + a.n + ' (' + a.pfs + ') and ' + b.n + ' (' + b.pfs + ') cost about the same although the first has ' + U.f(a.P / b.P, 1) + ' times the parameters: RoBERTa-Large read 2,000 billion tokens, GPT-3 300 billion. GPT-2 is not a row of the table; the paper only says “tens of petaflop/s-days” for the 1.5B model [§6.3].';
    }
    draw();
  };

  // ---------- Ch. 26: the power law ----------
  W.powerLaw = function (host) {
    Book.head(host, 'The fitted power law L = 2.57 · C<sup>−0.048</sup>', 'The line is the fit printed in Fig. 3.1: validation loss L against training compute C in petaflop/s-days. Move C along the line, read the loss and the perplexity, and ask how much more compute a given cut in loss would take. Switch to linear axes to see why the figure uses logarithmic ones.');
    const ctr = el('div', { class: 'controls' }, host), chart = el('div', null, host), out = U.out(host), tab = el('div', null, host), note = U.note(host, '');
    const A = 2.57, K = 0.048, GPT = D1.slice(9), SHORT = ['S', 'M', 'L', 'XL', '2.7B', '6.7B', '13B', '175B'], CMAX = D1[16].pf;
    const L = function (c) { return A * Math.pow(c, -K); };
    const snapC = function (v) { return Math.abs(v - Math.log10(CMAX)) <= 0.0051 ? Math.log10(CMAX) : v; };
    let lc = Math.log10(CMAX), cut = 10, axes = 'log';
    Book.slider(ctr, 'compute C', -3, 6, 0.01, lc.toFixed(2), function (v) { lc = snapC(v); draw(); }, function (v) { return num(Math.pow(10, snapC(v))) + ' PF-days'; });
    Book.slider(ctr, 'cut the loss by', 1, 30, 1, cut, function (v) { cut = v; draw(); }, function (v) { return v + '%'; });
    pick(ctr, 'axes:', [{ value: 'log', label: 'logarithmic (as in Fig. 3.1)' }, { value: 'lin', label: 'linear' }], axes, function (v) { axes = v; draw(); });
    function draw() {
      const c = Math.pow(10, lc), lv = L(c), log = axes === 'log', fx = function (x) { return log ? Math.log10(x) : x; }, fy = function (y) { return log ? Math.log10(y) : y; };
      const solid = [], dash = [], xmin = log ? -3 : 0, xmax = log ? 6 : 4000, ymin = fy(1.2), ymax = fy(4);
      for (let i = 0; i <= 180; i++) { const e = -3 + 9 * i / 180, x = Math.pow(10, e); if (!log && x > 4000) break; (x <= CMAX * 1.0001 ? solid : dash).push([fx(x), fy(L(x))]); }
      if (log) dash.unshift([fx(CMAX), fy(L(CMAX))]);
      const ser = [{ name: 'fit L = 2.57 · C^(−0.048)', color: 'var(--accent)', points: solid }];
      if (dash.length > 1) ser.push({ name: 'continued', color: 'var(--accent)', dash: true, points: dash });
      const o = { xlabel: 'training compute C (petaflop/s-days)', ylabel: 'validation loss L', xmin: xmin, xmax: xmax, ymin: ymin, ymax: ymax, height: 280, noLegend: true };
      if (log) { o.xticks = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6]; o.xfmt = function (v) { return U.p10(v); }; o.yfmt = function (v) { return Math.pow(10, v).toFixed(2); }; }
      else { o.xticks = [0, 1000, 2000, 3000, 4000]; o.ydec = 2; }
      const r = U.lines(chart, ser, o), svg = r.svg, y0 = r.Y(ymin);
      GPT.forEach(function (g, i) {
        const x = r.X(fx(g.pf)), y = r.Y(fy(L(g.pf)));
        S('line', { x1: x, x2: x, y1: y0, y2: y, stroke: 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3' }, svg);
        S('circle', { cx: x, cy: y, r: 3.6, fill: C.blue, stroke: 'var(--panel)' }, svg);
        if (log || i === 7) U.text(svg, x, y - 8 - (i % 2) * 11, SHORT[i], { s: 10 });
      });
      if (log || c <= 4000) {
        const x = r.X(fx(c)), y = r.Y(Math.max(ymin, Math.min(ymax, fy(lv))));
        S('line', { x1: x, x2: x, y1: y0, y2: y, stroke: C.red, 'stroke-width': 1.6 }, svg); S('circle', { cx: x, cy: y, r: 5, fill: C.red, stroke: 'var(--panel)', 'stroke-width': 1.5 }, svg);
      }
      U.legend(chart, [{ name: 'fitted line', color: 'var(--accent)' }, { name: 'continued beyond the largest model', color: 'var(--accent)', dash: true }, { name: 'compute of the eight GPT-3 models, Small (S) to 175B (Table D.1)', color: C.blue }, { name: 'your C', color: C.red }]);
      const mult = Math.pow(1 - cut / 100, -1 / K), c2 = c * mult;
      out.innerHTML = 'C = ' + num(c) + ' PF-days → fitted loss L = 2.57 × ' + num(c) + '<sup>−0.048</sup> = <b>' + U.f(lv, 3) + '</b> → perplexity e<sup>L</sup> = <b>' + U.f(Math.exp(lv), 2) + '</b>' + (c > CMAX * 1.0001 ? '  (beyond the largest model of the paper: an extrapolation of the line, not a result)' : '') + (!log && c > 4000 ? '  (off this linear chart)' : '') +
        '\nTo cut the loss by ' + cut + '% (to ' + U.f(lv * (1 - cut / 100), 3) + '): multiply compute by (1 − ' + (cut / 100).toFixed(2) + ')<sup>−1 ÷ 0.048</sup> = <b>' + (mult >= 1e5 ? sci(mult, 2) : num(mult)) + '</b>, that is ' + num(c2) + ' PF-days. The multiplier is the same wherever you start. Doubling compute lowers the loss by ' + U.pct(1 - Math.pow(2, -K), 1) + ', ten times the compute by ' + U.pct(1 - Math.pow(10, -K), 1) + '. Our calculation from the fitted formula.';
      tab.innerHTML = '';
      U.table(tab, ['model', 'compute, PF-days (Table D.1)', 'value of the fitted line there', 'e<sup>L</sup>'], GPT.map(function (g) { return [g.n, g.pfs, U.f(L(g.pf), 3), U.f(Math.exp(L(g.pf)), 2)]; }));
      note.innerHTML = 'The table gives the height of the fitted line at each model’s compute, not the measured losses: those are only drawn in Fig. 3.1, not printed, so we do not show them. Fig. 3.1 leaves embedding parameters out of compute, while Table D.1 uses full parameter counts, so the marker positions are approximate. Perplexity assumes the loss is in nats per token (natural logarithm), the usual convention; the paper does not state the unit.';
    }
    draw();
  };
})();
