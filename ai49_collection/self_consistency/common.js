/* common.js: glue between the toy GPT (GP, gpt.js), Clock World (CW, clockworld.js), the stored toys (toy-weights.js, window.GWT),
   the offline results (toy-results.js, window.GR) and the widgets (window.GC).
   - GC.model(name): a stored toy, cached. GC.SIZES smallest first; GC.MAIN the one most widgets open.
   - GC.Dec(m, ids): a key/value-cached decoder (JS twin of _work/dec.py): one new token costs one position, not the whole context.
   - GC.sample(m, prompt, o): one worked answer, sampled with temperature o.T (0 = greedy), optional top-k o.k / nucleus o.p.
   - GC.vote(answers): majority vote → {top, counts}. GC.chips: token chips. */
(function () {
  'use strict';
  const Book = window.Book, el = Book.el, GC = window.GC = {}, cache = {};
  GC.has = function (n) { return !!(window.GWT && window.GWT[n || GC.MAIN]); };
  GC.SIZES = window.GWT ? Object.keys(window.GWT).filter(function (k) { return !window.GWT[k].extra; }).sort(function (a, b) { return window.GWT[a].params - window.GWT[b].params; }) : [];
  GC.MAIN = GC.SIZES[GC.SIZES.length - 1];
  GC.info = function (n) { return window.GWT[n]; };
  GC.model = function (n) {
    n = n || GC.MAIN; if (cache[n]) return cache[n];
    const st = window.GWT && window.GWT[n]; if (!st) throw new Error('stored toy model ' + n + ' is missing');
    const m = new GP.Model(Object.assign({}, st.cfg)); GP.unpack(m, st.w); m.stored = n; return (cache[n] = m);
  };
  GC.short = function (n) { return 'toy-' + n.toUpperCase(); };
  GC.label = function (n) { const c = GC.info(n).cfg; return GC.short(n) + ' (width ' + c.H + ', ' + TU.int(GC.info(n).params) + ' weights)'; };
  GC.R = function () { return window.GR || {}; };
  GC.fixed = function () { return (GC.R().fixed || []).map(function (e) { return { start: e[0], ops: e[1], order: e[2] }; }); };
  GC.bad = function (out, msg) { out.innerHTML = '<span style="color:var(--muted)">⚠ ' + msg + '</span>'; };

  // ---- the cached decoder: the same arithmetic as gpt.js Model.forward, one position at a time ----
  function mv(x, W, b, r, c) { const y = new Float64Array(c); for (let i = 0; i < r; i++) { const xi = x[i], o = i * c; if (xi) for (let j = 0; j < c; j++) y[j] += xi * W[o + j]; } if (b) for (let j = 0; j < c; j++) y[j] += b[j]; return y; }
  function ln(x, g, b) { const n = x.length; let mu = 0, v = 0; for (let i = 0; i < n; i++) mu += x[i]; mu /= n; for (let i = 0; i < n; i++) v += (x[i] - mu) * (x[i] - mu); v /= n; const s = 1 / Math.sqrt(v + 1e-5), y = new Float64Array(n); for (let i = 0; i < n; i++) y[i] = (x[i] - mu) * s * g[i] + b[i]; return y; }
  function Dec(m, ids) { this.m = m; this.K = []; this.Vs = []; for (let l = 0; l < m.cfg.L; l++) { this.K.push([]); this.Vs.push([]); } this.t = 0; this.lp = null; (ids || []).forEach(this.step, this); }
  Dec.prototype.step = function (tok) {
    const m = this.m, c = m.cfg, H = c.H, A = c.A, dk = H / c.A, P = function (n) { return m.p(n).v; };
    const x = new Float64Array(H), te = P('wte'), pe = P('wpe'), pos = Math.min(this.t, c.P - 1);
    for (let j = 0; j < H; j++) x[j] = te[tok * H + j] + pe[pos * H + j];
    let h = x;
    for (let l = 0; l < c.L; l++) {
      const p = 'h' + l + '.', a = ln(h, P(p + 'ln1.g'), P(p + 'ln1.b'));
      const q = mv(a, P(p + 'Wq'), P(p + 'bq'), H, H); this.K[l].push(mv(a, P(p + 'Wk'), P(p + 'bk'), H, H)); this.Vs[l].push(mv(a, P(p + 'Wv'), P(p + 'bv'), H, H));
      const K = this.K[l], V = this.Vs[l], n = K.length, o = new Float64Array(H);
      for (let hd = 0; hd < A; hd++) {
        const off = hd * dk, s = new Float64Array(n); let mx = -Infinity;
        for (let i = 0; i < n; i++) { let d = 0; for (let j = 0; j < dk; j++) d += q[off + j] * K[i][off + j]; s[i] = d / Math.sqrt(dk); if (s[i] > mx) mx = s[i]; }
        let z = 0; for (let i = 0; i < n; i++) { s[i] = Math.exp(s[i] - mx); z += s[i]; }
        for (let i = 0; i < n; i++) { const w = s[i] / z; for (let j = 0; j < dk; j++) o[off + j] += w * V[i][off + j]; }
      }
      const ao = mv(o, P(p + 'Wo'), P(p + 'bo'), H, H), x1 = new Float64Array(H); for (let j = 0; j < H; j++) x1[j] = h[j] + ao[j];
      const u = mv(ln(x1, P(p + 'ln2.g'), P(p + 'ln2.b')), P(p + 'W1'), P(p + 'b1'), H, 4 * H); for (let j = 0; j < u.length; j++) u[j] = GP.geluF(u[j]);
      const mo = mv(u, P(p + 'W2'), P(p + 'b2'), 4 * H, H); h = new Float64Array(H); for (let j = 0; j < H; j++) h[j] = x1[j] + mo[j];
    }
    const f = ln(h, P('lnf.g'), P('lnf.b')), lg = new Float64Array(c.V); let mx = -Infinity;
    for (let v = 0; v < c.V; v++) { let d = 0; for (let j = 0; j < H; j++) d += f[j] * te[v * H + j]; lg[v] = d; if (d > mx) mx = d; }
    let z = 0; for (let v = 0; v < c.V; v++) z += Math.exp(lg[v] - mx); const lz = mx + Math.log(z);
    for (let v = 0; v < c.V; v++) lg[v] -= lz;
    this.t++; this.lp = lg; return lg;
  };
  Dec.prototype.fork = function () { const d = Object.create(Dec.prototype); d.m = this.m; d.K = this.K.map(function (a) { return a.slice(); }); d.Vs = this.Vs.map(function (a) { return a.slice(); }); d.t = this.t; d.lp = this.lp; return d; };
  GC.Dec = Dec;

  // the sampling distribution: truncate (top-k, then nucleus), then temperature. T = 0 → all mass on the top token.
  GC.dist = function (lp, o) {
    o = o || {}; const V = lp.length, idx = Array.from({ length: V }, function (_, i) { return i; }).sort(function (a, b) { return lp[b] - lp[a]; });
    const out = new Float64Array(V); if (!o.T) { out[idx[0]] = 1; return out; }
    let keep = o.k ? idx.slice(0, o.k) : idx;
    let z = 0; keep.forEach(function (i) { z += Math.exp(lp[i] / o.T); });
    if (o.p) { let c = 0; const kk = []; for (let r = 0; r < keep.length && c < o.p; r++) { kk.push(keep[r]); c += Math.exp(lp[keep[r]] / o.T) / z; } keep = kk; z = 0; keep.forEach(function (i) { z += Math.exp(lp[i] / o.T); }); }
    keep.forEach(function (i) { out[i] = Math.exp(lp[i] / o.T) / z; }); return out;
  };
  GC.draw = function (pr, r) { const u = r(); let c = 0; for (let i = 0; i < pr.length; i++) { c += pr[i]; if (u < c) return i; } let b = 0; for (let i = 1; i < pr.length; i++) if (pr[i] > pr[b]) b = i; return b; };
  GC.done = function (w) { const n = w.length; return n >= 3 && w[n - 1] === '.' && w[n - 3] === 'so'; };
  // one worked answer from a decoder already fed the prompt (it is forked, so the prompt is computed once for many samples)
  GC.sample = function (d0, o) {
    o = o || {}; const d = d0.fork(), r = o.rng || Math.random, words = [], maxnew = o.maxnew || 44; let lp = 0;
    for (let t = 0; t < maxnew && d.t < d.m.cfg.P; t++) {
      const id = GC.draw(GC.dist(d.lp, o), r); lp += d.lp[id]; words.push(CW.VOCAB[id]);
      if (GC.done(words)) break; d.step(id);
    }
    return { words: words, answer: CW.parse(words), lp: lp, n: words.length };
  };
  GC.maxnew = function (k) { return 5 * k + 4; };
  GC.vote = function (answers) {
    const c = {}; answers.forEach(function (a) { if (a != null) c[a] = (c[a] || 0) + 1; });
    let top = null; Object.keys(c).forEach(function (a) { if (top == null || c[a] > c[top]) top = a; });
    return { top: top == null ? null : +top, counts: c };
  };
  GC.chips = function (parent, words, o) {
    o = o || {}; const box = el('div', { style: 'display:flex;flex-wrap:wrap;gap:3px;margin:4px 0;font-family:var(--font-mono)' }, parent);
    words.forEach(function (w, i) {
      const num = /^\d+$/.test(w), op = CW.OPS.indexOf(w) >= 0, out = o.from != null && i >= o.from;
      const st = 'min-width:1.4em;text-align:center;' + (op ? 'background:var(--accent-soft);' : '') + (out ? 'border-color:' + TU.C.orange + ';' : '') + (o.hi && o.hi[i] ? 'background:' + o.hi[i] + ';' : '') + (num || op ? '' : 'color:var(--muted);');
      el('span', { class: 'chip', text: w, style: st }, box);
    });
    return box;
  };
  GC.sizeSel = function (ctr, v, on) { return Book.select(ctr, 'toy model:', GC.SIZES.map(function (n) { return { value: n, label: GC.label(n) }; }), v, on); };
})();
