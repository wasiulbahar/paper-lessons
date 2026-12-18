/* bert.js: a tiny, exact BERT (Devlin et al. 2019) in plain JavaScript (window.BT). Written to be lifted into shared/ later:
   the matrix tape is the one of lesson 8 (transformer/tf.js) plus GELU, tanh and biased dense layers.
   - BT.rng(seed): seeded random numbers.
   - BT.Tape / BT.T: reverse-mode autograd over 2-D matrices (mm, mmT, add, bias, gelu, tanh, LayerNorm, masked row softmax, column slices,
     gather, dropout, cross-entropy on chosen rows). Gradients checked against finite differences (BT.gradCheck).
   - BT.Model(cfg): the BERT encoder of google-research/bert modeling.py: token + segment + learned position embeddings, LayerNorm and
     dropout (embedding_postprocessor), L post-norm Transformer layers with A heads and a 4H GELU feed-forward (transformer_model),
     the tanh pooler on [CLS]; pre-training heads (masked-LM transform + output tied to the token embeddings + bias, and the 2-way
     next-sentence classifier, run_pretraining.py); fine-tuning heads (sequence classes, SQuAD start/end vectors, per-token tags).
     cfg.causal = true makes the left-to-right ("LTR", GPT-style) variant used by Table 5.
   - BT.AdamW: AdamWeightDecayOptimizer of optimization.py (no bias correction, ε 1e-6, L2 weight decay 0.01 except LayerNorm and
     biases) with global-norm clipping 1.0, and BT.lr: linear warmup then linear decay to 0.
   - BT.pack / BT.unpack: int16 base64 storage of weights. */
(function (root) {
  'use strict';
  const BT = root.BT = {};

  BT.rng = function (seed) {
    let s = (seed >>> 0) || 1;
    const r = function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    r.int = function (n) { return Math.floor(r() * n); };
    r.pick = function (a) { return a[Math.floor(r() * a.length)]; };
    r.normal = function () { let u = 0; while (u === 0) u = r(); const v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    r.shuffle = function (a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    for (let i = 0; i < 5; i++) r();
    return r;
  };

  // ---------- plain-array helpers (for widgets) ----------
  BT.dot = function (a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  BT.softmax = function (z) { let m = -Infinity; z.forEach(function (v) { if (v > m) m = v; }); const e = z.map(function (v) { return Math.exp(v - m); }); const s = e.reduce(function (a, b) { return a + b; }, 0); return e.map(function (v) { return v / s; }); };
  // GELU, tanh approximation exactly as modeling.py L264–277
  BT.geluF = function (x) { return 0.5 * x * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (x + 0.044715 * x * x * x))); };
  BT.geluExact = function (x) { return 0.5 * x * (1 + erf(x / Math.SQRT2)); };
  function erf(x) { const s = x < 0 ? -1 : 1; x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return s * y; }
  BT.erf = erf;

  // ---------- matrices and the tape ----------
  function T(r, c, data) { this.r = r; this.c = c; this.v = data || new Float64Array(r * c); this.g = null; }
  T.prototype.grad = function () { if (!this.g) this.g = new Float64Array(this.r * this.c); return this.g; };
  T.prototype.row = function (i) { return Array.from(this.v.subarray(i * this.c, (i + 1) * this.c)); };
  T.prototype.rows = function () { const o = []; for (let i = 0; i < this.r; i++) o.push(this.row(i)); return o; };
  BT.T = T;

  function Tape(grad) { this.ops = []; this.on = grad !== false; }
  Tape.prototype.push = function (f) { if (this.on) this.ops.push(f); };
  Tape.prototype.backward = function (loss, w) { loss.grad()[0] = w == null ? 1 : w; for (let i = this.ops.length - 1; i >= 0; i--) this.ops[i](); this.ops = []; };
  BT.Tape = Tape;

  Tape.prototype.mm = function (A, B) {               // C = A·B
    const n = A.r, k = A.c, m = B.c, C = new T(n, m), a = A.v, b = B.v, c = C.v;
    for (let i = 0; i < n; i++) for (let t = 0; t < k; t++) { const av = a[i * k + t]; if (av === 0) continue; const bo = t * m, co = i * m; for (let j = 0; j < m; j++) c[co + j] += av * b[bo + j]; }
    this.push(function () {
      if (!C.g) return; const g = C.g, ga = A.grad(), gb = B.grad();
      for (let i = 0; i < n; i++) for (let t = 0; t < k; t++) { let s = 0; const bo = t * m, co = i * m, av = a[i * k + t]; for (let j = 0; j < m; j++) { s += g[co + j] * b[bo + j]; gb[bo + j] += av * g[co + j]; } ga[i * k + t] += s; }
    });
    return C;
  };
  Tape.prototype.mmT = function (A, B) {              // C = A·Bᵀ
    const n = A.r, k = A.c, m = B.r, C = new T(n, m), a = A.v, b = B.v, c = C.v;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { let s = 0; for (let t = 0; t < k; t++) s += a[i * k + t] * b[j * k + t]; c[i * m + j] = s; }
    this.push(function () {
      if (!C.g) return; const g = C.g, ga = A.grad(), gb = B.grad();
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const gv = g[i * m + j]; if (gv === 0) continue; for (let t = 0; t < k; t++) { ga[i * k + t] += gv * b[j * k + t]; gb[j * k + t] += gv * a[i * k + t]; } }
    });
    return C;
  };
  Tape.prototype.add = function (A, B) {
    const C = new T(A.r, A.c); for (let i = 0; i < C.v.length; i++) C.v[i] = A.v[i] + B.v[i];
    this.push(function () { if (!C.g) return; const ga = A.grad(), gb = B.grad(); for (let i = 0; i < C.v.length; i++) { ga[i] += C.g[i]; gb[i] += C.g[i]; } });
    return C;
  };
  Tape.prototype.bias = function (A, b) {            // add a 1×c row to every row
    const C = new T(A.r, A.c), m = A.c; for (let i = 0; i < A.r; i++) for (let j = 0; j < m; j++) C.v[i * m + j] = A.v[i * m + j] + b.v[j];
    this.push(function () { if (!C.g) return; const ga = A.grad(), gb = b.grad(); for (let i = 0; i < A.r; i++) for (let j = 0; j < m; j++) { ga[i * m + j] += C.g[i * m + j]; gb[j] += C.g[i * m + j]; } });
    return C;
  };
  Tape.prototype.dense = function (A, W, b) { return this.bias(this.mm(A, W), b); };
  Tape.prototype.scale = function (A, s) {
    const C = new T(A.r, A.c); for (let i = 0; i < C.v.length; i++) C.v[i] = A.v[i] * s;
    this.push(function () { if (!C.g) return; const ga = A.grad(); for (let i = 0; i < C.v.length; i++) ga[i] += s * C.g[i]; });
    return C;
  };
  Tape.prototype.gelu = function (A) {
    const C = new T(A.r, A.c), d = new Float64Array(A.v.length), k = Math.sqrt(2 / Math.PI);
    for (let i = 0; i < C.v.length; i++) {
      const x = A.v[i], u = k * (x + 0.044715 * x * x * x), th = Math.tanh(u);
      C.v[i] = 0.5 * x * (1 + th); d[i] = 0.5 * (1 + th) + 0.5 * x * (1 - th * th) * k * (1 + 3 * 0.044715 * x * x);
    }
    this.push(function () { if (!C.g) return; const ga = A.grad(); for (let i = 0; i < C.v.length; i++) ga[i] += d[i] * C.g[i]; });
    return C;
  };
  Tape.prototype.tanh = function (A) {
    const C = new T(A.r, A.c); for (let i = 0; i < C.v.length; i++) C.v[i] = Math.tanh(A.v[i]);
    this.push(function () { if (!C.g) return; const ga = A.grad(); for (let i = 0; i < C.v.length; i++) ga[i] += (1 - C.v[i] * C.v[i]) * C.g[i]; });
    return C;
  };
  Tape.prototype.dropout = function (A, p, r) {      // inverted dropout; identity when p = 0 or no generator
    if (!p || !r) return A;
    const C = new T(A.r, A.c), keep = new Uint8Array(A.v.length), s = 1 / (1 - p);
    for (let i = 0; i < C.v.length; i++) { keep[i] = r() >= p ? 1 : 0; C.v[i] = keep[i] ? A.v[i] * s : 0; }
    this.push(function () { if (!C.g) return; const ga = A.grad(); for (let i = 0; i < C.v.length; i++) if (keep[i]) ga[i] += s * C.g[i]; });
    return C;
  };
  // LayerNorm over each row, ε = 1e-12 as in modeling.py layer_norm (tf.contrib.layers.layer_norm default) — toy uses 1e-6 for stability
  Tape.prototype.layerNorm = function (A, g, b, eps) {
    eps = eps || 1e-6; const n = A.r, m = A.c, C = new T(n, m), xh = new Float64Array(n * m), inv = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let mu = 0; for (let j = 0; j < m; j++) mu += A.v[i * m + j]; mu /= m;
      let va = 0; for (let j = 0; j < m; j++) { const d = A.v[i * m + j] - mu; va += d * d; } va /= m;
      inv[i] = 1 / Math.sqrt(va + eps);
      for (let j = 0; j < m; j++) { xh[i * m + j] = (A.v[i * m + j] - mu) * inv[i]; C.v[i * m + j] = g.v[j] * xh[i * m + j] + b.v[j]; }
    }
    this.push(function () {
      if (!C.g) return; const ga = A.grad(), gg = g.grad(), gb = b.grad();
      for (let i = 0; i < n; i++) {
        let s1 = 0, s2 = 0;
        for (let j = 0; j < m; j++) { const dy = C.g[i * m + j], dxh = dy * g.v[j]; gg[j] += dy * xh[i * m + j]; gb[j] += dy; s1 += dxh; s2 += dxh * xh[i * m + j]; }
        for (let j = 0; j < m; j++) { const dxh = C.g[i * m + j] * g.v[j]; ga[i * m + j] += inv[i] * (dxh - s1 / m - xh[i * m + j] * s2 / m); }
      }
    });
    return C;
  };
  // row-wise softmax of (A + bias); bias −10000 blocks a connection (modeling.py L712)
  Tape.prototype.softmax = function (A, bias) {
    const n = A.r, m = A.c, C = new T(n, m);
    for (let i = 0; i < n; i++) {
      let mx = -Infinity; for (let j = 0; j < m; j++) { const z = A.v[i * m + j] + (bias ? bias[i * m + j] : 0); if (z > mx) mx = z; }
      let s = 0; for (let j = 0; j < m; j++) { const e = Math.exp(A.v[i * m + j] + (bias ? bias[i * m + j] : 0) - mx); C.v[i * m + j] = e; s += e; }
      for (let j = 0; j < m; j++) C.v[i * m + j] /= s;
    }
    this.push(function () {
      if (!C.g) return; const ga = A.grad();
      for (let i = 0; i < n; i++) { let d = 0; for (let j = 0; j < m; j++) d += C.g[i * m + j] * C.v[i * m + j]; for (let j = 0; j < m; j++) ga[i * m + j] += C.v[i * m + j] * (C.g[i * m + j] - d); }
    });
    return C;
  };
  Tape.prototype.cols = function (A, c0, c1) {
    const n = A.r, w = c1 - c0, C = new T(n, w);
    for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) C.v[i * w + j] = A.v[i * A.c + c0 + j];
    this.push(function () { if (!C.g) return; const ga = A.grad(); for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) ga[i * A.c + c0 + j] += C.g[i * w + j]; });
    return C;
  };
  Tape.prototype.rowsOf = function (A, idx) {        // pick rows (gather_indexes of run_pretraining.py, or [CLS] = row 0)
    const m = A.c, C = new T(idx.length, m);
    idx.forEach(function (r, i) { for (let j = 0; j < m; j++) C.v[i * m + j] = A.v[r * m + j]; });
    this.push(function () { if (!C.g) return; const ga = A.grad(); idx.forEach(function (r, i) { for (let j = 0; j < m; j++) ga[r * m + j] += C.g[i * m + j]; }); });
    return C;
  };
  Tape.prototype.concat = function (list) {
    const n = list[0].r, m = list.reduce(function (s, t) { return s + t.c; }, 0), C = new T(n, m); let off = 0;
    const offs = list.map(function (t) { const o = off; for (let i = 0; i < n; i++) for (let j = 0; j < t.c; j++) C.v[i * m + o + j] = t.v[i * t.c + j]; off += t.c; return o; });
    this.push(function () { if (!C.g) return; list.forEach(function (t, k) { const gt = t.grad(), o = offs[k]; for (let i = 0; i < n; i++) for (let j = 0; j < t.c; j++) gt[i * t.c + j] += C.g[i * m + o + j]; }); });
    return C;
  };
  Tape.prototype.gather = function (E, ids) {        // embedding lookup
    const m = E.c, C = new T(ids.length, m);
    ids.forEach(function (id, i) { for (let j = 0; j < m; j++) C.v[i * m + j] = E.v[id * m + j]; });
    this.push(function () { if (!C.g) return; const ge = E.grad(); ids.forEach(function (id, i) { for (let j = 0; j < m; j++) ge[id * m + j] += C.g[i * m + j]; }); });
    return C;
  };
  // mean cross-entropy of rows of logits L against gold ids (one per row). Returns 1×1 T with .probs and .nll per row.
  Tape.prototype.xent = function (L, gold) {
    const n = L.r, V = L.c, P = new Float64Array(n * V), out = new T(1, 1), nll = []; let tot = 0;
    for (let i = 0; i < n; i++) {
      let mx = -Infinity; for (let j = 0; j < V; j++) if (L.v[i * V + j] > mx) mx = L.v[i * V + j];
      let s = 0; for (let j = 0; j < V; j++) { const e = Math.exp(L.v[i * V + j] - mx); P[i * V + j] = e; s += e; }
      for (let j = 0; j < V; j++) P[i * V + j] /= s;
      const l = Math.log(s) + mx - L.v[i * V + gold[i]]; nll.push(l); tot += l;
    }
    out.v[0] = n ? tot / n : 0; out.probs = P; out.nll = nll;
    this.push(function () { const g = out.g ? out.g[0] : 0, gl = L.grad(); for (let i = 0; i < n; i++) for (let j = 0; j < V; j++) gl[i * V + j] += g * (P[i * V + j] - (j === gold[i] ? 1 : 0)) / n; });
    return out;
  };
  Tape.prototype.sum = function (list, w) {          // weighted sum of 1×1 losses
    const out = new T(1, 1); list.forEach(function (l, k) { out.v[0] += (w ? w[k] : 1) * l.v[0]; });
    this.push(function () { const g = out.g ? out.g[0] : 0; list.forEach(function (l, k) { l.grad()[0] += (w ? w[k] : 1) * g; }); });
    return out;
  };

  // ---------- parameters ----------
  function Params(seed) { this.list = []; this.byName = {}; this.r = BT.rng(seed || 1); }
  Params.prototype.add = function (name, r, c, init) {
    const t = new T(r, c); t.name = name;
    if (init === 'one') t.v.fill(1);
    else if (init !== 'zero') { const sd = init || 0.02; for (let i = 0; i < t.v.length; i++) { let z; do { z = this.r.normal(); } while (Math.abs(z) > 2); t.v[i] = z * sd; } } // truncated normal, create_initializer L375
    this.list.push(t); this.byName[name] = t; return t;
  };
  Params.prototype.count = function (filter) { return this.list.filter(function (t) { return !filter || filter(t.name); }).reduce(function (s, t) { return s + t.v.length; }, 0); };
  Params.prototype.zero = function () { this.list.forEach(function (t) { if (t.g) t.g.fill(0); }); };
  BT.Params = Params;

  // ---------- the model ----------
  // cfg: {V, H, L, A, F (=4H), P (max positions), S (segments), drop, seed, causal, init}
  function Model(cfg) {
    this.cfg = cfg = Object.assign({ H: 32, L: 2, A: 4, F: null, P: 64, S: 2, drop: 0.1, seed: 1, causal: false, init: 0.02 }, cfg);
    if (!cfg.F) cfg.F = 4 * cfg.H;                                                     // footnote 3: feed-forward size 4H
    const P = this.P = new Params(cfg.seed), H = cfg.H, sd = cfg.init;
    P.add('tok', cfg.V, H, sd); P.add('seg', cfg.S, H, sd); P.add('pos', cfg.P, H, sd); P.add('eln.g', 1, H, 'one'); P.add('eln.b', 1, H, 'zero');
    for (let l = 0; l < cfg.L; l++) {
      const p = 'l' + l + '.';
      ['q', 'k', 'v', 'o'].forEach(function (x) { P.add(p + 'W' + x, H, H, sd); P.add(p + 'b' + x, 1, H, 'zero'); });
      P.add(p + 'ln1.g', 1, H, 'one'); P.add(p + 'ln1.b', 1, H, 'zero');
      P.add(p + 'W1', H, cfg.F, sd); P.add(p + 'b1', 1, cfg.F, 'zero'); P.add(p + 'W2', cfg.F, H, sd); P.add(p + 'b2', 1, H, 'zero');
      P.add(p + 'ln2.g', 1, H, 'one'); P.add(p + 'ln2.b', 1, H, 'zero');
    }
    P.add('pool.W', H, H, sd); P.add('pool.b', 1, H, 'zero');                              // pooler (modeling.py L224)
    P.add('mlm.W', H, H, sd); P.add('mlm.b', 1, H, 'zero'); P.add('mlm.ln.g', 1, H, 'one'); P.add('mlm.ln.b', 1, H, 'zero'); P.add('mlm.out', 1, cfg.V, 'zero'); // cls/predictions
    P.add('nsp.W', 2, H, sd); P.add('nsp.b', 1, 2, 'zero');                                // cls/seq_relationship
    this.heads = {};
  }
  BT.Model = Model;
  Model.prototype.p = function (n) { return this.P.byName[n]; };
  // fine-tuning heads (§4): 'cls' K classes on the pooled C (run_classifier.py), 'span' S and E vectors (run_squad.py), 'tag' K tags per token, 'choice' one vector V (SWAG)
  Model.prototype.addHead = function (kind, K, seed) {
    const P = this.P, H = this.cfg.H, r0 = P.r; if (seed != null) P.r = BT.rng(seed);
    if (kind === 'cls' || kind === 'tag') { P.add(kind + '.W', K, H, 0.02); P.add(kind + '.b', 1, K, 'zero'); }
    if (kind === 'span') { P.add('span.W', 2, H, 0.02); P.add('span.b', 1, 2, 'zero'); }
    if (kind === 'choice') { P.add('choice.W', 1, H, 0.02); P.add('choice.b', 1, 1, 'zero'); }
    P.r = r0; this.heads[kind] = K || 1; return this;
  };
  Model.prototype.biasMask = function (n) {
    if (!this.cfg.causal) return null; const b = new Float64Array(n * n);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) b[i * n + j] = -10000; return b;
  };
  // ids, segs: arrays of the same length. ctx: {drop, r}. keep: object to fill with intermediates (for widgets).
  Model.prototype.encode = function (tp, ids, segs, ctx, keep) {
    const c = this.cfg, n = ids.length, H = c.H, dk = H / c.A, pos = []; for (let i = 0; i < n; i++) pos.push(Math.min(i, c.P - 1));
    const et = tp.gather(this.p('tok'), ids), es = tp.gather(this.p('seg'), segs), ep = tp.gather(this.p('pos'), pos);
    let x = tp.add(tp.add(et, es), ep);
    if (keep) { keep.tok = et.rows(); keep.seg = es.rows(); keep.pos = ep.rows(); keep.sum = x.rows(); }
    x = tp.dropout(tp.layerNorm(x, this.p('eln.g'), this.p('eln.b')), ctx.drop, ctx.r);
    if (keep) { keep.emb = x.rows(); keep.layers = []; keep.att = []; }
    const mask = this.biasMask(n), layers = [x];
    for (let l = 0; l < c.L; l++) {
      const p = 'l' + l + '.';
      const Q = tp.dense(x, this.p(p + 'Wq'), this.p(p + 'bq')), K = tp.dense(x, this.p(p + 'Wk'), this.p(p + 'bk')), V = tp.dense(x, this.p(p + 'Wv'), this.p(p + 'bv')), heads = [], As = [];
      for (let h = 0; h < c.A; h++) {
        const q = tp.cols(Q, h * dk, (h + 1) * dk), k = tp.cols(K, h * dk, (h + 1) * dk), v = tp.cols(V, h * dk, (h + 1) * dk);
        const a = tp.dropout(tp.softmax(tp.scale(tp.mmT(q, k), 1 / Math.sqrt(dk)), mask), ctx.drop, ctx.r);
        if (keep) As.push(a.rows());
        heads.push(tp.mm(a, v));
      }
      const att = tp.dropout(tp.dense(tp.concat(heads), this.p(p + 'Wo'), this.p(p + 'bo')), ctx.drop, ctx.r);
      x = tp.layerNorm(tp.add(att, x), this.p(p + 'ln1.g'), this.p(p + 'ln1.b'));
      const f = tp.dropout(tp.dense(tp.gelu(tp.dense(x, this.p(p + 'W1'), this.p(p + 'b1'))), this.p(p + 'W2'), this.p(p + 'b2')), ctx.drop, ctx.r);
      x = tp.layerNorm(tp.add(f, x), this.p(p + 'ln2.g'), this.p(p + 'ln2.b'));
      layers.push(x);
      if (keep) { keep.att.push(As); keep.layers.push(x.rows()); }
    }
    return { X: x, layers: layers };
  };
  Model.prototype.pool = function (tp, X, row) { return tp.tanh(tp.dense(tp.rowsOf(X, [row || 0]), this.p('pool.W'), this.p('pool.b'))); };
  // masked-LM logits at the given positions: transform (dense + GELU + LayerNorm), then ·Eᵀ + output bias (run_pretraining.py L240–262)
  Model.prototype.mlmLogits = function (tp, X, positions) {
    const h = tp.layerNorm(tp.gelu(tp.dense(tp.rowsOf(X, positions), this.p('mlm.W'), this.p('mlm.b'))), this.p('mlm.ln.g'), this.p('mlm.ln.b'));
    return tp.bias(tp.mmT(h, this.p('tok')), this.p('mlm.out'));
  };
  Model.prototype.nspLogits = function (tp, X) { return tp.bias(tp.mmT(this.pool(tp, X), this.p('nsp.W')), this.p('nsp.b')); };
  // one pre-training example {ids, segs, mpos, mlab, nsp}: loss = mean MLM NLL + NSP NLL (App. A.2, run_pretraining.py L148)
  Model.prototype.pretrain = function (ex, o) {
    o = o || {}; const tp = new Tape(o.grad !== false), ctx = { drop: o.train ? this.cfg.drop : 0, r: o.r };
    const X = this.encode(tp, ex.ids, ex.segs, ctx, o.keep).X, parts = [], w = [];
    let mlm = null, nsp = null;
    if (ex.mpos && ex.mpos.length) { mlm = tp.xent(this.mlmLogits(tp, X, ex.mpos), ex.mlab); parts.push(mlm); w.push(1); }
    if (ex.nsp != null && o.nsp !== false) { nsp = tp.xent(this.nspLogits(tp, X), [ex.nsp]); parts.push(nsp); w.push(1); }
    return { tp: tp, loss: tp.sum(parts, w), mlm: mlm, nsp: nsp, X: X };
  };
  // fine-tuning example. kind 'cls': {ids, segs, y}; 'span': {ids, segs, s, e}; 'tag': {ids, segs, tags (−1 = ignore)}; row: representation row for 'cls' (0 = [CLS])
  Model.prototype.finetune = function (kind, ex, o) {
    o = o || {}; const tp = new Tape(o.grad !== false), ctx = { drop: o.train ? this.cfg.drop : 0, r: o.r };
    const enc = this.encode(tp, ex.ids, ex.segs, ctx, o.keep), X = enc.X; let loss, logits;
    if (kind === 'cls') {
      const C = tp.dropout(o.feat ? o.feat(tp, enc) : this.pool(tp, X, ex.row), ctx.drop, ctx.r);
      logits = tp.bias(tp.mmT(C, this.p('cls.W')), this.p('cls.b')); loss = tp.xent(logits, [ex.y]);
    } else if (kind === 'span') {
      const SE = tp.bias(tp.mmT(o.feat ? o.feat(tp, enc) : X, this.p('span.W')), this.p('span.b')); // n×2: start and end logits for every token (o.feat: frozen features, §5.3)
      const st = transpose1(tp, tp.cols(SE, 0, 1)), en = transpose1(tp, tp.cols(SE, 1, 2));
      logits = { start: st, end: en };
      const ls = tp.xent(st, [ex.s]), le = tp.xent(en, [ex.e]); loss = tp.sum([ls, le], [0.5, 0.5]); // run_squad.py: (start_loss + end_loss) / 2
    } else if (kind === 'tag') {
      const L = tp.bias(tp.mmT(X, this.p('tag.W')), this.p('tag.b')), idx = [], gold = [];
      ex.tags.forEach(function (t, i) { if (t >= 0) { idx.push(i); gold.push(t); } });
      logits = L; loss = tp.xent(tp.rowsOf(L, idx), gold);
    }
    return { tp: tp, loss: loss, logits: logits, X: X, enc: enc };
  };
  function transpose1(tp, A) {                      // n×1 → 1×n
    const C = new T(1, A.r); for (let i = 0; i < A.r; i++) C.v[i] = A.v[i];
    tp.push(function () { if (!C.g) return; const ga = A.grad(); for (let i = 0; i < A.r; i++) ga[i] += C.g[i]; });
    return C;
  }
  // forward-only helpers for widgets
  Model.prototype.run = function (ids, segs, keep) { return this.encode(new Tape(false), ids, segs || ids.map(function () { return 0; }), { drop: 0 }, keep); };
  Model.prototype.fillMask = function (ids, segs, positions) {
    const tp = new Tape(false), X = this.encode(tp, ids, segs, { drop: 0 }).X, L = this.mlmLogits(tp, X, positions), V = L.c, out = [];
    for (let i = 0; i < positions.length; i++) out.push(BT.softmax(Array.from(L.v.subarray(i * V, (i + 1) * V))));
    return out;
  };
  Model.prototype.nspProb = function (ids, segs) { const tp = new Tape(false), X = this.encode(tp, ids, segs, { drop: 0 }).X, L = this.nspLogits(tp, X); return BT.softmax([L.v[0], L.v[1]]); };
  Model.prototype.clone = function () { const m = new Model(Object.assign({}, this.cfg)); Object.keys(this.heads).forEach(function (k) { m.addHead(k, this.heads[k]); }, this); m.P.list.forEach(function (t) { t.v.set(this.P.byName[t.name].v); }, this); return m; };

  // ---------- optimiser: optimization.py ----------
  // lr(step): linear warmup to peak over `warm` steps, then linear (polynomial power 1) decay to 0 at `total` (create_optimizer L25–60)
  BT.lr = function (step, peak, warm, total) {
    const decayed = peak * Math.max(0, 1 - step / total);
    return step < warm ? peak * step / warm : decayed;
  };
  function AdamW(P, o) {
    this.P = P; this.o = Object.assign({ b1: 0.9, b2: 0.999, eps: 1e-6, wd: 0.01, clip: 1.0, bc: false }, o || {}); this.t = 0;
    this.m = {}; this.s = {};
  }
  // exclude_from_weight_decay = ["LayerNorm", "layer_norm", "bias"]: LayerNorm gains (.g) and offsets, every bias (.b, .bq, .b1, …) and the MLM output bias
  AdamW.noDecay = function (name) { return /^(b\w*|g|out)$/.test(name.split('.').pop()); };
  AdamW.prototype.step = function (lr, only) {
    const o = this.o, self = this; this.t++;
    let gn = 0; this.P.list.forEach(function (t) { if (t.g && (!only || only(t.name))) for (let i = 0; i < t.g.length; i++) gn += t.g[i] * t.g[i]; });
    gn = Math.sqrt(gn); const sc = o.clip && gn > o.clip ? o.clip / gn : 1;          // tf.clip_by_global_norm(grads, 1.0)
    const c1 = o.bc ? 1 - Math.pow(o.b1, this.t) : 1, c2 = o.bc ? 1 - Math.pow(o.b2, this.t) : 1;
    this.P.list.forEach(function (t) {
      if (!t.g || (only && !only(t.name))) return;
      const m = self.m[t.name] || (self.m[t.name] = new Float64Array(t.v.length)), s = self.s[t.name] || (self.s[t.name] = new Float64Array(t.v.length));
      const decay = AdamW.noDecay(t.name) ? 0 : o.wd;
      for (let i = 0; i < t.v.length; i++) {
        const g = t.g[i] * sc; m[i] = o.b1 * m[i] + (1 - o.b1) * g; s[i] = o.b2 * s[i] + (1 - o.b2) * g * g;
        t.v[i] -= lr * ((m[i] / c1) / (Math.sqrt(s[i] / c2) + o.eps) + decay * t.v[i]);
      }
    });
    return gn;
  };
  BT.AdamW = AdamW;

  // ---------- storage ----------
  BT.pack = function (m, filter) {
    const out = {}; m.P.list.forEach(function (t) {
      if (filter && !filter(t.name)) return;
      let mx = 1e-12; for (let i = 0; i < t.v.length; i++) mx = Math.max(mx, Math.abs(t.v[i]));
      const q = new Int16Array(t.v.length), s = mx / 32767; for (let i = 0; i < t.v.length; i++) q[i] = Math.round(t.v[i] / s);
      const bytes = new Uint8Array(q.buffer); let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      out[t.name] = [s, (typeof btoa !== 'undefined' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64'))];
    });
    return out;
  };
  BT.unpack = function (m, w) {
    m.P.list.forEach(function (t) {
      const e = w[t.name]; if (!e) return;
      const bin = typeof atob !== 'undefined' ? atob(e[1]) : Buffer.from(e[1], 'base64').toString('binary');
      const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const q = new Int16Array(bytes.buffer); for (let i = 0; i < t.v.length; i++) t.v[i] = q[i] * e[0];
    });
    return m;
  };

  // ---------- finite-difference gradient check ----------
  BT.gradCheck = function (m, f, n) {
    const out = f(true); m.P.zero(); out.tp.backward(out.loss);
    const r = BT.rng(7); let worst = 0; n = n || 40;
    for (let k = 0; k < n; k++) {
      const t = r.pick(m.P.list), i = r.int(t.v.length), old = t.v[i], h = 1e-5, an = t.g ? t.g[i] : 0;
      t.v[i] = old + h; const lp = f(false).loss.v[0]; t.v[i] = old - h; const lm = f(false).loss.v[0]; t.v[i] = old;
      const num = (lp - lm) / (2 * h), rel = Math.abs(num - an) / Math.max(1e-8, Math.abs(num) + Math.abs(an));
      if (Math.abs(num) + Math.abs(an) > 1e-7) worst = Math.max(worst, rel);
    }
    return worst;
  };
})(typeof window !== 'undefined' ? window : globalThis);
