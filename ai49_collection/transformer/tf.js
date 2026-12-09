/* tf.js: a tiny, exact Transformer (Vaswani et al. 2017) in plain JavaScript (window.TF). Written to be lifted into shared/ later.
   - TF.rng(seed): a seeded random generator (r(), r.int(n), r.normal(), r.pick(a)).
   - TF.attend(Q, K, V, o): scaled dot-product attention (Eq. 1) on plain arrays, returning every intermediate (for steppers).
   - TF.pe(n, d), TF.peTable: sinusoidal positional encoding of §3.5 (interleaved sin/cos as in the paper).
   - TF.Tape / TF.T: a small reverse-mode autograd over 2-D matrices (matmul, A·Bᵀ, add, bias, ReLU, LayerNorm, masked softmax,
     column slices, gather, dropout, label-smoothed cross-entropy). Gradients checked against finite differences (TF.gradCheck).
   - TF.Model(cfg): encoder–decoder with N layers each, h heads, post-norm residuals LayerNorm(x + Sublayer(x)) (§3.1), position-wise
     FFN (Eq. 2), embeddings shared by encoder input, decoder input and pre-softmax layer and multiplied by √d_model (§3.4),
     sinusoidal or learned positions (§3.5 / Table 3 E), residual dropout (§5.4), label smoothing (§5.4).
   - TF.Adam + TF.noam: Adam (β1 0.9, β2 0.98, ε 1e-9) with the warmup schedule of Eq. 3 (§5.3).
   - model.greedy / model.beam: autoregressive decoding; beam search with the GNMT length penalty ((5+|Y|)/6)^α (§6.1).
   - TF.bleu: corpus BLEU-4. TF.pack / TF.unpack: int16 base64 storage of weights. */
(function (root) {
  'use strict';
  const TF = root.TF = {};

  // ---------- random numbers ----------
  TF.rng = function (seed) {
    let s = (seed >>> 0) || 1;
    const r = function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    r.int = function (n) { return Math.floor(r() * n); };
    r.pick = function (a) { return a[Math.floor(r() * a.length)]; };
    r.normal = function () { let u = 0, v = 0; while (u === 0) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    r.shuffle = function (a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    for (let i = 0; i < 5; i++) r();
    return r;
  };

  // ---------- plain-array helpers (for widgets) ----------
  TF.dot = function (a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  TF.softmax = function (z, temp) { const t = temp || 1; let m = -Infinity; z.forEach(function (v) { if (v > m) m = v; }); if (m === -Infinity) return z.map(function () { return 1 / z.length; }); const e = z.map(function (v) { return v === -Infinity ? 0 : Math.exp((v - m) / t); }); const s = e.reduce(function (a, b) { return a + b; }, 0); return e.map(function (v) { return v / s; }); };
  TF.matmul = function (A, B) { return A.map(function (row) { return B[0].map(function (_, j) { let s = 0; for (let k = 0; k < row.length; k++) s += row[k] * B[k][j]; return s; }); }); };
  TF.transpose = function (A) { return A[0].map(function (_, j) { return A.map(function (r) { return r[j]; }); }); };
  // scaled dot-product attention on arrays of rows. o: {scale: true|false, mask: 'none'|'causal'|bool[i][j] (true = allowed)}
  TF.attend = function (Q, K, V, o) {
    o = o || {}; const dk = K[0].length, sc = o.scale === false ? 1 : 1 / Math.sqrt(dk);
    const S = Q.map(function (q) { return K.map(function (k) { return TF.dot(q, k); }); });
    const Ss = S.map(function (r) { return r.map(function (v) { return v * sc; }); });
    const allowed = function (i, j) { if (!o.mask || o.mask === 'none') return true; if (o.mask === 'causal') return j <= i; return !!o.mask[i][j]; };
    const M = Ss.map(function (r, i) { return r.map(function (v, j) { return allowed(i, j) ? v : -Infinity; }); });
    const A = M.map(function (r) { return TF.softmax(r); });
    const O = A.map(function (a) { return V[0].map(function (_, c) { let s = 0; for (let j = 0; j < a.length; j++) s += a[j] * V[j][c]; return s; }); });
    return { S: S, Ss: Ss, M: M, A: A, O: O, scale: sc };
  };
  // §3.5: PE(pos, 2i) = sin(pos / 10000^(2i/d)), PE(pos, 2i+1) = cos(pos / 10000^(2i/d))
  TF.peAt = function (pos, d) { const v = new Array(d); for (let i = 0; i < d; i += 2) { const w = pos / Math.pow(10000, i / d); v[i] = Math.sin(w); if (i + 1 < d) v[i + 1] = Math.cos(w); } return v; };
  TF.pe = function (n, d) { const out = []; for (let p = 0; p < n; p++) out.push(TF.peAt(p, d)); return out; };

  // ---------- matrices and the tape ----------
  function T(r, c, data) { this.r = r; this.c = c; this.v = data || new Float64Array(r * c); this.g = null; }
  T.prototype.grad = function () { if (!this.g) this.g = new Float64Array(this.r * this.c); return this.g; };
  T.prototype.row = function (i) { return Array.from(this.v.subarray(i * this.c, (i + 1) * this.c)); };
  T.prototype.rows = function () { const o = []; for (let i = 0; i < this.r; i++) o.push(this.row(i)); return o; };
  TF.T = T;
  TF.fromRows = function (rows) { const r = rows.length, c = rows[0].length, t = new T(r, c); for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) t.v[i * c + j] = rows[i][j]; return t; };

  function Tape(grad) { this.ops = []; this.on = grad !== false; }
  Tape.prototype.push = function (f) { if (this.on) this.ops.push(f); };
  Tape.prototype.backward = function (loss) { loss.grad()[0] = 1; for (let i = this.ops.length - 1; i >= 0; i--) this.ops[i](); this.ops = []; };
  TF.Tape = Tape;

  // C = A·B
  Tape.prototype.mm = function (A, B) {
    const n = A.r, k = A.c, m = B.c, C = new T(n, m), a = A.v, b = B.v, c = C.v;
    for (let i = 0; i < n; i++) for (let t = 0; t < k; t++) { const av = a[i * k + t]; if (av === 0) continue; const bo = t * m, co = i * m; for (let j = 0; j < m; j++) c[co + j] += av * b[bo + j]; }
    this.push(function () {
      if (!C.g) return; const g = C.g, ga = A.grad(), gb = B.grad();
      for (let i = 0; i < n; i++) for (let t = 0; t < k; t++) { let s = 0; const bo = t * m, co = i * m, av = a[i * k + t]; for (let j = 0; j < m; j++) { s += g[co + j] * b[bo + j]; gb[bo + j] += av * g[co + j]; } ga[i * k + t] += s; }
    });
    return C;
  };
  // C = A·Bᵀ
  Tape.prototype.mmT = function (A, B) {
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
  // add a constant matrix (no gradient to it), e.g. sinusoidal positions
  Tape.prototype.addConst = function (A, K) {
    const C = new T(A.r, A.c); for (let i = 0; i < C.v.length; i++) C.v[i] = A.v[i] + K[i];
    this.push(function () { if (!C.g) return; const ga = A.grad(); for (let i = 0; i < C.v.length; i++) ga[i] += C.g[i]; });
    return C;
  };
  Tape.prototype.bias = function (A, b) {
    const C = new T(A.r, A.c), m = A.c; for (let i = 0; i < A.r; i++) for (let j = 0; j < m; j++) C.v[i * m + j] = A.v[i * m + j] + b.v[j];
    this.push(function () { if (!C.g) return; const ga = A.grad(), gb = b.grad(); for (let i = 0; i < A.r; i++) for (let j = 0; j < m; j++) { ga[i * m + j] += C.g[i * m + j]; gb[j] += C.g[i * m + j]; } });
    return C;
  };
  Tape.prototype.scale = function (A, s) {
    const C = new T(A.r, A.c); for (let i = 0; i < C.v.length; i++) C.v[i] = A.v[i] * s;
    this.push(function () { if (!C.g) return; const ga = A.grad(); for (let i = 0; i < C.v.length; i++) ga[i] += s * C.g[i]; });
    return C;
  };
  Tape.prototype.relu = function (A) {
    const C = new T(A.r, A.c); for (let i = 0; i < C.v.length; i++) C.v[i] = A.v[i] > 0 ? A.v[i] : 0;
    this.push(function () { if (!C.g) return; const ga = A.grad(); for (let i = 0; i < C.v.length; i++) if (A.v[i] > 0) ga[i] += C.g[i]; });
    return C;
  };
  // inverted dropout with keep-probability 1 − p (§5.4); identity when p = 0
  Tape.prototype.dropout = function (A, p, r) {
    if (!p || !r) return A;
    const C = new T(A.r, A.c), keep = new Uint8Array(A.v.length), s = 1 / (1 - p);
    for (let i = 0; i < C.v.length; i++) { keep[i] = r() >= p ? 1 : 0; C.v[i] = keep[i] ? A.v[i] * s : 0; }
    this.push(function () { if (!C.g) return; const ga = A.grad(); for (let i = 0; i < C.v.length; i++) if (keep[i]) ga[i] += s * C.g[i]; });
    return C;
  };
  // LayerNorm over each row (Ba et al. 2016; t2t common_layers.layer_norm, ε = 1e-6): y = g ⊙ (x − μ)/√(σ² + ε) + b
  Tape.prototype.layerNorm = function (A, g, b, eps) {
    eps = eps || 1e-6; const n = A.r, m = A.c, C = new T(n, m), xh = new Float64Array(n * m), inv = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let mu = 0; for (let j = 0; j < m; j++) mu += A.v[i * m + j]; mu /= m;
      let va = 0; for (let j = 0; j < m; j++) { const d = A.v[i * m + j] - mu; va += d * d; } va /= m;
      inv[i] = 1 / Math.sqrt(va + eps);
      for (let j = 0; j < m; j++) { xh[i * m + j] = (A.v[i * m + j] - mu) * inv[i]; C.v[i * m + j] = g.v[j] * xh[i * m + j] + b.v[j]; }
    }
    C.xhat = xh;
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
  // row-wise softmax of (A + bias); bias entries of −1e9 mask a connection (t2t attention_bias_*)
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
  Tape.prototype.concat = function (list) {
    const n = list[0].r, m = list.reduce(function (s, t) { return s + t.c; }, 0), C = new T(n, m); let off = 0;
    const offs = list.map(function (t) { const o = off; for (let i = 0; i < n; i++) for (let j = 0; j < t.c; j++) C.v[i * m + o + j] = t.v[i * t.c + j]; off += t.c; return o; });
    this.push(function () { if (!C.g) return; list.forEach(function (t, k) { const gt = t.grad(), o = offs[k]; for (let i = 0; i < n; i++) for (let j = 0; j < t.c; j++) gt[i * t.c + j] += C.g[i * m + o + j]; }); });
    return C;
  };
  // rows of E picked by ids, times `mult` (embedding lookup, §3.4)
  Tape.prototype.gather = function (E, ids, mult) {
    const m = E.c, C = new T(ids.length, m), k = mult || 1;
    ids.forEach(function (id, i) { for (let j = 0; j < m; j++) C.v[i * m + j] = E.v[id * m + j] * k; });
    this.push(function () { if (!C.g) return; const ge = E.grad(); ids.forEach(function (id, i) { for (let j = 0; j < m; j++) ge[id * m + j] += k * C.g[i * m + j]; }); });
    return C;
  };
  // mean cross-entropy against a smoothed target: (1 − ε) on the gold token, ε/(V − 1) on every other (t2t smoothing_cross_entropy).
  // Returns a 1×1 T; .probs holds the softmax rows; .nll the plain −log p(gold) per row.
  Tape.prototype.xent = function (L, gold, eps) {
    eps = eps || 0; const n = L.r, V = L.c, P = new Float64Array(n * V), out = new T(1, 1), nll = []; let tot = 0;
    const on = 1 - eps, off = V > 1 ? eps / (V - 1) : 0;
    for (let i = 0; i < n; i++) {
      let mx = -Infinity; for (let j = 0; j < V; j++) if (L.v[i * V + j] > mx) mx = L.v[i * V + j];
      let s = 0; for (let j = 0; j < V; j++) { const e = Math.exp(L.v[i * V + j] - mx); P[i * V + j] = e; s += e; }
      const ls = Math.log(s) + mx; let rowLoss = 0;
      for (let j = 0; j < V; j++) { P[i * V + j] /= s; const q = j === gold[i] ? on : off; if (q > 0) rowLoss -= q * (L.v[i * V + j] - ls); }
      nll.push(ls - L.v[i * V + gold[i]]); tot += rowLoss;
    }
    out.v[0] = tot / n; out.probs = P; out.nll = nll;
    this.push(function () { const g = out.g ? out.g[0] : 0, gl = L.grad(); for (let i = 0; i < n; i++) for (let j = 0; j < V; j++) gl[i * V + j] += g * (P[i * V + j] - (j === gold[i] ? on : off)) / n; });
    return out;
  };

  // ---------- parameters ----------
  function Params(seed) { this.list = []; this.byName = {}; this.r = TF.rng(seed || 1); }
  Params.prototype.add = function (name, r, c, init) {
    const t = new T(r, c); t.name = name;
    if (init === 'one') t.v.fill(1); else if (init !== 'zero') { const sd = init || Math.sqrt(1 / r); for (let i = 0; i < t.v.length; i++) t.v[i] = this.r.normal() * sd; }
    this.list.push(t); this.byName[name] = t; return t;
  };
  Params.prototype.count = function () { return this.list.reduce(function (s, t) { return s + t.v.length; }, 0); };
  Params.prototype.zero = function () { this.list.forEach(function (t) { if (t.g) t.g.fill(0); }); };
  TF.Params = Params;

  // ---------- the model ----------
  // cfg: {V, d, h, dff, N, Nd, maxLen, pos: 'sin'|'learned', scale: true, share: true, drop: 0.1, ls: 0.1, seed, encoder: true}
  function Model(cfg) {
    this.cfg = cfg = Object.assign({ d: 32, h: 4, dff: 64, N: 2, Nd: null, maxLen: 64, pos: 'sin', scale: true, drop: 0.1, ls: 0.1, seed: 1, encoder: true }, cfg);
    if (cfg.Nd == null) cfg.Nd = cfg.N;
    const P = this.P = new Params(cfg.seed), d = cfg.d, f = cfg.dff;
    P.add('E', cfg.V, d, Math.pow(d, -0.5));                       // shared embedding (t2t: N(0, d^-0.5))
    if (cfg.pos === 'learned') P.add('P', cfg.maxLen, d, 0.5);                 // learned positions (Table 3 row E)
    const attn = function (pre) { ['q', 'k', 'v', 'o'].forEach(function (x) { P.add(pre + 'W' + x, d, d); }); };
    const ln = function (pre) { P.add(pre + 'g', 1, d, 'one'); P.add(pre + 'b', 1, d, 'zero'); };
    const ffn = function (pre) { P.add(pre + 'W1', d, f); P.add(pre + 'b1', 1, f, 'zero'); P.add(pre + 'W2', f, d); P.add(pre + 'b2', 1, d, 'zero'); };
    if (cfg.encoder) for (let l = 0; l < cfg.N; l++) { attn('e' + l + '.sa.'); ln('e' + l + '.ln1.'); ffn('e' + l + '.ff.'); ln('e' + l + '.ln2.'); }
    for (let l = 0; l < cfg.Nd; l++) { attn('d' + l + '.sa.'); ln('d' + l + '.ln1.'); if (cfg.encoder) { attn('d' + l + '.ca.'); ln('d' + l + '.ln2.'); } ffn('d' + l + '.ff.'); ln('d' + l + '.ln3.'); }
    this.peCache = {};
  }
  TF.Model = Model;
  Model.prototype.p = function (n) { return this.P.byName[n]; };
  Model.prototype.peFlat = function (n) {
    const d = this.cfg.d; if (this.peCache[n]) return this.peCache[n];
    const out = new Float64Array(n * d); for (let p = 0; p < n; p++) { const v = TF.peAt(p, d); for (let j = 0; j < d; j++) out[p * d + j] = v[j]; }
    return (this.peCache[n] = out);
  };
  // embeddings × √d_model + positions, then dropout (§3.4, §3.5, §5.4)
  Model.prototype.embed = function (tp, ids, ctx, keep, tag) {
    const d = this.cfg.d, n = ids.length;
    let x = tp.gather(this.p('E'), ids, this.cfg.scale ? Math.sqrt(d) : 1);
    if (keep) keep[tag + '.tok'] = x.rows();
    if (this.cfg.pos === 'sin') x = tp.addConst(x, this.peFlat(n));
    else if (this.cfg.pos === 'learned') { const ix = []; for (let i = 0; i < n; i++) ix.push(Math.min(i, this.cfg.maxLen - 1)); x = tp.add(x, tp.gather(this.p('P'), ix, 1)); }
    if (keep) keep[tag + '.in'] = x.rows();
    return tp.dropout(x, ctx.drop, ctx.r);
  };
  // multi-head attention (§3.2.2): heads are column blocks of the d×d projections W^Q, W^K, W^V (d_k = d_v = d/h)
  Model.prototype.mha = function (tp, pre, X, M, bias, ctx, keep) {
    const c = this.cfg, h = c.h, dk = c.d / h;
    const Q = tp.mm(X, this.p(pre + 'Wq')), K = tp.mm(M, this.p(pre + 'Wk')), V = tp.mm(M, this.p(pre + 'Wv')), heads = [], As = [];
    for (let i = 0; i < h; i++) {
      const q = tp.cols(Q, i * dk, (i + 1) * dk), k = tp.cols(K, i * dk, (i + 1) * dk), v = tp.cols(V, i * dk, (i + 1) * dk);
      let s = tp.mmT(q, k); if (c.scaleDots !== false) s = tp.scale(s, 1 / Math.sqrt(dk));
      const a = tp.softmax(s, bias); As.push(a.rows());
      heads.push(tp.mm(a, v));
    }
    if (keep) keep[pre + 'A'] = As;
    return tp.mm(tp.concat(heads), this.p(pre + 'Wo'));
  };
  Model.prototype.ffn = function (tp, pre, X, ctx) {
    const hdn = tp.relu(tp.bias(tp.mm(X, this.p(pre + 'W1')), this.p(pre + 'b1')));
    return tp.bias(tp.mm(hdn, this.p(pre + 'W2')), this.p(pre + 'b2'));
  };
  // LayerNorm(x + Dropout(Sublayer(x))) (§3.1, §5.4; t2t transformer.py residual_fn)
  Model.prototype.addNorm = function (tp, pre, x, y, ctx, keep) {
    const z = tp.layerNorm(tp.add(x, tp.dropout(y, ctx.drop, ctx.r)), this.p(pre + 'g'), this.p(pre + 'b'));
    if (keep) { keep[pre + 'x'] = x.rows(); keep[pre + 'y'] = y.rows(); keep[pre + 'out'] = z.rows(); }
    return z;
  };
  TF.causal = function (n) { const b = new Float64Array(n * n); for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) b[i * n + j] = -1e9; return b; };
  Model.prototype.encode = function (tp, src, ctx, keep) {
    let x = this.embed(tp, src, ctx, keep, 'enc');
    for (let l = 0; l < this.cfg.N; l++) {
      const pre = 'e' + l + '.';
      x = this.addNorm(tp, pre + 'ln1.', x, this.mha(tp, pre + 'sa.', x, x, null, ctx, keep), ctx, keep);
      x = this.addNorm(tp, pre + 'ln2.', x, this.ffn(tp, pre + 'ff.', x, ctx), ctx, keep);
    }
    return x;
  };
  Model.prototype.decode = function (tp, inp, mem, ctx, keep) {
    let y = this.embed(tp, inp, ctx, keep, 'dec'); const mask = TF.causal(inp.length);
    for (let l = 0; l < this.cfg.Nd; l++) {
      const pre = 'd' + l + '.';
      y = this.addNorm(tp, pre + 'ln1.', y, this.mha(tp, pre + 'sa.', y, y, mask, ctx, keep), ctx, keep);
      if (mem) y = this.addNorm(tp, pre + 'ln2.', y, this.mha(tp, pre + 'ca.', y, mem, null, ctx, keep), ctx, keep);
      y = this.addNorm(tp, pre + 'ln3.', y, this.ffn(tp, pre + 'ff.', y, ctx), ctx, keep);
    }
    if (keep) keep.decOut = y.rows();
    return tp.mmT(y, this.p('E'));                                   // pre-softmax linear shares E (§3.4)
  };
  // one training pair: src ids, tgt ids ending in EOS; decoder input = [BOS] + tgt[:-1] ("shifted right", Fig. 1)
  Model.prototype.pair = function (src, tgt, o) {
    o = o || {}; const tp = new Tape(o.grad !== false), ctx = { drop: o.train ? this.cfg.drop : 0, r: o.r }, keep = o.keep ? {} : null;
    const mem = this.cfg.encoder ? this.encode(tp, src, ctx, keep) : null;
    const inp = [this.cfg.bos].concat(tgt.slice(0, -1));
    const logits = this.decode(tp, inp, mem, ctx, keep);
    const loss = tp.xent(logits, tgt, o.train ? this.cfg.ls : (o.ls || 0));
    return { tp: tp, loss: loss, keep: keep, logits: logits };
  };
  // a minibatch: accumulate gradients of the mean loss; returns {loss, nll, tokens}
  Model.prototype.batchGrad = function (batch, r) {
    this.P.zero(); let L = 0, nll = 0, tok = 0; const self = this;
    batch.forEach(function (ex) {
      const out = self.pair(ex.s, ex.t, { train: true, r: r });
      out.loss.grad()[0] = ex.t.length / 1;                           // weight by tokens; normalised below
      out.tp.ops.reverse().forEach(function (f) { f(); }); out.tp.ops = [];
      L += out.loss.v[0] * ex.t.length; out.loss.nll.forEach(function (v) { nll += v; }); tok += ex.t.length;
    });
    this.P.list.forEach(function (t) { if (t.g) for (let i = 0; i < t.g.length; i++) t.g[i] /= tok; });
    return { loss: L / tok, nll: nll / tok, tokens: tok };
  };
  Model.prototype.logp = function (src, tgt) { const o = this.pair(src, tgt, { grad: false }); return o.loss.nll; };
  // next-token log-probabilities for a prefix (no gradient); memory can be passed to avoid recomputation
  Model.prototype.memory = function (src, keep) { if (!this.cfg.encoder) return null; return this.encode(new Tape(false), src, { drop: 0 }, keep); };
  Model.prototype.next = function (mem, prefix, keep) {
    const tp = new Tape(false), L = this.decode(tp, [this.cfg.bos].concat(prefix), mem, { drop: 0 }, keep), V = L.c, i = L.r - 1;
    const row = Array.from(L.v.subarray(i * V, (i + 1) * V)), mx = Math.max.apply(null, row);
    let s = 0; row.forEach(function (z) { s += Math.exp(z - mx); }); const ls = Math.log(s) + mx;
    return row.map(function (z) { return z - ls; });
  };
  Model.prototype.greedy = function (src, maxLen, o) {
    o = o || {}; const mem = this.memory(src), out = [], lps = []; maxLen = maxLen || src.length + 10;
    while (out.length < maxLen) { const lp = this.next(mem, out); let b = 0; for (let j = 1; j < lp.length; j++) if (lp[j] > lp[b]) b = j; out.push(b); lps.push(lp[b]); if (b === this.cfg.eos) break; }
    return { ids: out, lps: lps };
  };
  // GNMT length penalty used by t2t beam_search.py L250: lp(Y) = ((5 + |Y|)/6)^α; score = log P / lp
  TF.lp = function (len, alpha) { return Math.pow((5 + len) / 6, alpha); };
  Model.prototype.beam = function (src, B, alpha, maxLen, trace) {
    const mem = this.memory(src), eos = this.cfg.eos; maxLen = maxLen || src.length + 10; alpha = alpha == null ? 0.6 : alpha;
    let alive = [{ ids: [], lp: 0 }]; const done = []; const steps = [];
    for (let t = 0; t < maxLen && alive.length; t++) {
      const cand = [];
      alive.forEach(function (h) { const lp = this.next(mem, h.ids); lp.forEach(function (v, j) { cand.push({ ids: h.ids.concat([j]), lp: h.lp + v }); }); }, this);
      cand.sort(function (a, b) { return b.lp - a.lp; });
      const keepC = cand.slice(0, 2 * B); alive = [];
      keepC.forEach(function (c) { if (c.ids[c.ids.length - 1] === eos) done.push(Object.assign({ score: c.lp / TF.lp(c.ids.length, alpha) }, c)); else if (alive.length < B) alive.push(c); });
      if (trace) steps.push({ alive: alive.map(function (a) { return { ids: a.ids, lp: a.lp, score: a.lp / TF.lp(a.ids.length, alpha) }; }), done: done.map(function (a) { return { ids: a.ids, lp: a.lp, score: a.score }; }) });
      done.sort(function (a, b) { return b.score - a.score; });
      // early termination: no alive hypothesis can beat the best finished one even with the largest possible penalty
      if (done.length >= B && alive.length && alive[0].lp / TF.lp(maxLen, alpha) < done[0].score) break;
    }
    alive.forEach(function (a) { done.push(Object.assign({ score: a.lp / TF.lp(a.ids.length, alpha) }, a)); });
    done.sort(function (a, b) { return b.score - a.score; });
    return { best: done[0], all: done, steps: steps };
  };

  // ---------- optimiser ----------
  // Eq. 3: lrate = d^-0.5 · min(step^-0.5, step · warmup^-1.5), optionally times a factor (toys use a larger factor)
  TF.noam = function (step, d, warm, factor) { step = Math.max(1, step); return (factor || 1) * Math.pow(d, -0.5) * Math.min(Math.pow(step, -0.5), step * Math.pow(warm, -1.5)); };
  function Adam(P, o) { this.P = P; this.o = Object.assign({ b1: 0.9, b2: 0.98, eps: 1e-9 }, o || {}); this.t = 0; this.m = P.list.map(function (t) { return new Float64Array(t.v.length); }); this.s = P.list.map(function (t) { return new Float64Array(t.v.length); }); }
  Adam.prototype.step = function (lr) {
    const o = this.o; this.t++; const c1 = 1 - Math.pow(o.b1, this.t), c2 = 1 - Math.pow(o.b2, this.t), self = this;
    this.P.list.forEach(function (t, k) {
      if (!t.g) return; const m = self.m[k], s = self.s[k];
      for (let i = 0; i < t.v.length; i++) { const g = t.g[i]; m[i] = o.b1 * m[i] + (1 - o.b1) * g; s[i] = o.b2 * s[i] + (1 - o.b2) * g * g; t.v[i] -= lr * (m[i] / c1) / (Math.sqrt(s[i] / c2) + o.eps); }
    });
  };
  TF.Adam = Adam;

  // ---------- BLEU (corpus, up to 4-grams, brevity penalty; Papineni et al. 2002) ----------
  TF.bleu = function (hyps, refs, N) {
    N = N || 4; const match = new Array(N).fill(0), total = new Array(N).fill(0); let hl = 0, rl = 0;
    hyps.forEach(function (h, k) {
      const r = refs[k]; hl += h.length; rl += r.length;
      for (let n = 1; n <= N; n++) {
        const cnt = {}; for (let i = 0; i + n <= r.length; i++) { const g = r.slice(i, i + n).join(' '); cnt[g] = (cnt[g] || 0) + 1; }
        for (let i = 0; i + n <= h.length; i++) { const g = h.slice(i, i + n).join(' '); total[n - 1]++; if (cnt[g] > 0) { match[n - 1]++; cnt[g]--; } }
      }
    });
    const prec = match.map(function (m, i) { return total[i] ? m / total[i] : 0; });
    const bp = hl >= rl ? 1 : (hl ? Math.exp(1 - rl / hl) : 0);
    const lg = prec.every(function (p) { return p > 0; }) ? prec.reduce(function (s, p) { return s + Math.log(p); }, 0) / N : -Infinity;
    return { bleu: 100 * bp * Math.exp(lg), prec: prec, bp: bp, match: match, total: total, hl: hl, rl: rl };
  };

  // ---------- storage of weights ----------
  TF.pack = function (m) {
    const out = {}; m.P.list.forEach(function (t) {
      let mx = 1e-12; for (let i = 0; i < t.v.length; i++) mx = Math.max(mx, Math.abs(t.v[i]));
      const q = new Int16Array(t.v.length), s = mx / 32767; for (let i = 0; i < t.v.length; i++) q[i] = Math.round(t.v[i] / s);
      const bytes = new Uint8Array(q.buffer); let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      out[t.name] = [s, (typeof btoa !== 'undefined' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64'))];
    });
    return out;
  };
  TF.unpack = function (m, w) {
    m.P.list.forEach(function (t) {
      const e = w[t.name]; if (!e) throw new Error('missing weight ' + t.name);
      const bin = typeof atob !== 'undefined' ? atob(e[1]) : Buffer.from(e[1], 'base64').toString('binary');
      const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const q = new Int16Array(bytes.buffer); for (let i = 0; i < t.v.length; i++) t.v[i] = q[i] * e[0];
    });
    return m;
  };

  // ---------- finite-difference gradient check ----------
  TF.gradCheck = function (m, src, tgt, n) {
    const out = m.pair(src, tgt, { train: true, r: null }); m.P.zero(); out.tp.backward(out.loss);
    const r = TF.rng(7); let worst = 0; n = n || 30;
    for (let k = 0; k < n; k++) {
      const t = r.pick(m.P.list), i = r.int(t.v.length), old = t.v[i], h = 1e-5, an = t.g ? t.g[i] : 0;
      t.v[i] = old + h; const lp = m.pair(src, tgt, { train: true, r: null, grad: false }).loss.v[0];
      t.v[i] = old - h; const lm = m.pair(src, tgt, { train: true, r: null, grad: false }).loss.v[0]; t.v[i] = old;
      const num = (lp - lm) / (2 * h), rel = Math.abs(num - an) / Math.max(1e-8, Math.abs(num) + Math.abs(an));
      if (Math.abs(num) + Math.abs(an) > 1e-6) worst = Math.max(worst, rel);
    }
    return worst;
  };
})(typeof window !== 'undefined' ? window : globalThis);
