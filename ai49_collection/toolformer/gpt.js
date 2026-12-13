/* gpt.js: a tiny, exact GPT (the GPT-2 architecture, copied from lesson 10) in plain JavaScript (window.GP).
   The matrix tape is the one of lessons 8 and 9 (transformer/tf.js, bert/bert.js); the model follows openai/gpt-2 src/model.py.
   - GP.rng(seed): seeded random numbers.
   - GP.Tape / GP.T: reverse-mode autograd over 2-D matrices. Gradients checked against finite differences (GP.gradCheck).
   - GP.Model(cfg): token + learned position embeddings; L pre-norm blocks (x + attn(ln_1(x)); x + mlp(ln_2(x))) with a causal mask,
     A heads and a 4× wide GELU feed-forward; final LayerNorm ln_f; output logits tied to the token embeddings.
   - GP.reshape / GP.sample: temperature, top-k and nucleus sampling as in src/sample.py.
   - GP.Adam: Adam (β1 0.9, β2 0.95, ε 1e-8) with decoupled weight decay 0.1 and global-norm clipping 1.0; GP.lr: linear warmup then
     cosine decay to 10% (GPT-3 paper, App. B; lesson 10).
   - GP.pack / GP.unpack: int16 base64 storage of weights. */
(function (root) {
  'use strict';
  const GP = root.GP = {};

  GP.rng = function (seed) {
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
  GP.dot = function (a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  GP.softmax = function (z) { let m = -Infinity; z.forEach(function (v) { if (v > m) m = v; }); const e = z.map(function (v) { return Math.exp(v - m); }); const s = e.reduce(function (a, b) { return a + b; }, 0); return e.map(function (v) { return v / s; }); };
  GP.geluF = function (x) { return 0.5 * x * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (x + 0.044715 * x * x * x))); };
  // ---------- matrices and the tape ----------
  function T(r, c, data) { this.r = r; this.c = c; this.v = data || new Float64Array(r * c); this.g = null; }
  T.prototype.grad = function () { if (!this.g) this.g = new Float64Array(this.r * this.c); return this.g; };
  T.prototype.row = function (i) { return Array.from(this.v.subarray(i * this.c, (i + 1) * this.c)); };
  T.prototype.rows = function () { const o = []; for (let i = 0; i < this.r; i++) o.push(this.row(i)); return o; };
  GP.T = T;

  function Tape(grad) { this.ops = []; this.on = grad !== false; }
  Tape.prototype.push = function (f) { if (this.on) this.ops.push(f); };
  Tape.prototype.backward = function (loss, w) { loss.grad()[0] = w == null ? 1 : w; for (let i = this.ops.length - 1; i >= 0; i--) this.ops[i](); this.ops = []; };
  GP.Tape = Tape;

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
  // LayerNorm over each row (model.py norm, L28–38, ε = 1e-5)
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
  // row-wise softmax of (A + bias); a bias of −1e10 blocks a connection (model.py L88)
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
  Tape.prototype.rowsOf = function (A, idx) {        // pick rows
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
  function Params(seed) { this.list = []; this.byName = {}; this.r = GP.rng(seed || 1); }
  Params.prototype.add = function (name, r, c, init) {
    const t = new T(r, c); t.name = name;
    if (init === 'one') t.v.fill(1);
    else if (init !== 'zero') { const sd = init || 0.02; for (let i = 0; i < t.v.length; i++) { let z; do { z = this.r.normal(); } while (Math.abs(z) > 2); t.v[i] = z * sd; } } // truncated normal
    this.list.push(t); this.byName[name] = t; return t;
  };
  Params.prototype.count = function (filter) { return this.list.filter(function (t) { return !filter || filter(t.name); }).reduce(function (s, t) { return s + t.v.length; }, 0); };
  Params.prototype.zero = function () { this.list.forEach(function (t) { if (t.g) t.g.fill(0); }); };
  GP.Params = Params;

  // ---------- the model: openai/gpt-2 src/model.py ----------
  // cfg: {V, H (n_embd), L (n_layer), A (n_head), P (n_ctx), seed, init}
  function Model(cfg) {
    this.cfg = cfg = Object.assign({ H: 32, L: 2, A: 4, P: 80, seed: 1, init: 0.1 }, cfg);
    const P = this.P = new Params(cfg.seed), H = cfg.H, sd = cfg.init;
    P.add('wte', cfg.V, H, sd); P.add('wpe', cfg.P, H, sd / 2);                           // model.py L152–155 (std 0.02 and 0.01 there)
    for (let l = 0; l < cfg.L; l++) {
      const p = 'h' + l + '.';
      P.add(p + 'ln1.g', 1, H, 'one'); P.add(p + 'ln1.b', 1, H, 'zero');
      ['q', 'k', 'v', 'o'].forEach(function (x) { P.add(p + 'W' + x, H, H, sd); P.add(p + 'b' + x, 1, H, 'zero'); });   // c_attn (3H wide) and c_proj
      P.add(p + 'ln2.g', 1, H, 'one'); P.add(p + 'ln2.b', 1, H, 'zero');
      P.add(p + 'W1', H, 4 * H, sd); P.add(p + 'b1', 1, 4 * H, 'zero'); P.add(p + 'W2', 4 * H, H, sd); P.add(p + 'b2', 1, H, 'zero'); // mlp, 4× wide (L128)
    }
    P.add('lnf.g', 1, H, 'one'); P.add('lnf.b', 1, H, 'zero');                            // ln_f (L167)
  }
  GP.Model = Model;
  Model.prototype.p = function (n) { return this.P.byName[n]; };
  // number of weights of a GPT-2/GPT-3 shaped model: L(12H² + 13H) + (V + P)H + 2H
  GP.count = function (L, H, V, P) { return L * (12 * H * H + 13 * H) + (V + P) * H + 2 * H; };
  // causal mask (attention_mask L58–66): position i may look at j ≤ i. band: also require i − j < band (locally banded sparse layer)
  GP.mask = function (n, band) {
    const b = new Float64Array(n * n);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (j > i || (band && i - j >= band)) b[i * n + j] = -1e10;
    return b;
  };
  // ids → logits (n × V). keep: object to fill with intermediates for widgets. o.ablate: {layer, head} sets one head's output to 0.
  Model.prototype.forward = function (tp, ids, keep, o) {
    const c = this.cfg, n = ids.length, H = c.H, dk = H / c.A, pos = []; for (let i = 0; i < n; i++) pos.push(Math.min(i, c.P - 1));
    const et = tp.gather(this.p('wte'), ids), ep = tp.gather(this.p('wpe'), pos);
    let x = tp.add(et, ep);                                                               // h = wte[X] + wpe[positions] (L157)
    if (keep) { keep.tok = et.rows(); keep.pos = ep.rows(); keep.emb = x.rows(); keep.att = []; keep.layers = []; }
    const dense = GP.mask(n), banded = o && o.band ? GP.mask(n, o.band) : dense;         // o.band (+ o.bandLayers: which layers) = locally banded layers
    for (let l = 0; l < c.L; l++) {
      const p = 'h' + l + '.', mask = o && o.band && (!o.bandLayers || o.bandLayers.indexOf(l) >= 0) ? banded : dense, x0 = x;
      const a = tp.layerNorm(x, this.p(p + 'ln1.g'), this.p(p + 'ln1.b'), 1e-5);         // pre-norm: x + attn(norm(x)) (L126)
      const Q = tp.dense(a, this.p(p + 'Wq'), this.p(p + 'bq')), K = tp.dense(a, this.p(p + 'Wk'), this.p(p + 'bk')), V = tp.dense(a, this.p(p + 'Wv'), this.p(p + 'bv')), heads = [], As = [];
      for (let h = 0; h < c.A; h++) {
        const q = tp.cols(Q, h * dk, (h + 1) * dk), k = tp.cols(K, h * dk, (h + 1) * dk), v = tp.cols(V, h * dk, (h + 1) * dk);
        const w = tp.softmax(tp.scale(tp.mmT(q, k), 1 / Math.sqrt(dk)), mask);          // softmax(mask(q·kᵀ / √d_head)) (L94–97)
        if (keep) As.push(w.rows());
        let hv = tp.mm(w, v); if (o && o.ablate && o.ablate.layer === l && o.ablate.head === h) hv = tp.scale(hv, 0);
        heads.push(hv);
      }
      const ao = tp.dense(tp.concat(heads), this.p(p + 'Wo'), this.p(p + 'bo')), x1 = tp.add(x, ao);
      const m = tp.layerNorm(x1, this.p(p + 'ln2.g'), this.p(p + 'ln2.b'), 1e-5);        // x + mlp(norm(x)) (L128)
      const mo = tp.dense(tp.gelu(tp.dense(m, this.p(p + 'W1'), this.p(p + 'b1'))), this.p(p + 'W2'), this.p(p + 'b2'));
      x = tp.add(x1, mo);
      if (keep) { keep.att.push(As); keep.layers.push(x.rows()); (keep.steps = keep.steps || []).push({ x: x0.rows(), ln1: a.rows(), attn: ao.rows(), mid: x1.rows(), ln2: m.rows(), mlp: mo.rows(), out: x.rows() }); }
    }
    x = tp.layerNorm(x, this.p('lnf.g'), this.p('lnf.b'), 1e-5);
    if (keep) keep.final = x.rows();
    return tp.mmT(x, this.p('wte'));                                                      // logits = h·wteᵀ, weights tied (L171)
  };
  // language-model loss: mean −log P(ids[t+1] | ids[0..t]) over all t, or over the positions in o.at (indices of the predicted tokens)
  Model.prototype.lm = function (ids, o) {
    o = o || {}; const tp = new Tape(o.grad !== false), L = this.forward(tp, ids, o.keep, o), n = ids.length;
    const at = o.at || Array.from({ length: n - 1 }, function (_, i) { return i + 1; });
    const loss = tp.xent(tp.rowsOf(L, at.map(function (t) { return t - 1; })), at.map(function (t) { return ids[t]; }));
    return { tp: tp, loss: loss, logits: L, at: at };
  };
  // forward only: probabilities of the next token after each prefix (n rows)
  Model.prototype.probs = function (ids, keep, o) {
    const L = this.forward(new Tape(false), ids, keep, o), V = L.c, out = [];
    for (let i = 0; i < L.r; i++) out.push(GP.softmax(Array.from(L.v.subarray(i * V, (i + 1) * V))));
    return out;
  };
  Model.prototype.next = function (ids, o) { const p = this.probs(ids, null, o); return p[p.length - 1]; };
  Model.prototype.clone = function () { const m = new Model(Object.assign({}, this.cfg)); m.P.list.forEach(function (t) { t.v.set(this.P.byName[t.name].v); }, this); return m; };

  // ---------- sampling: openai/gpt-2 src/sample.py ----------
  // p: probabilities. Returns the re-shaped distribution after temperature (L64), top-k (L5–22) and nucleus / top-p (L25–40).
  GP.reshape = function (p, o) {
    o = o || {}; const T = o.temp == null ? 1 : o.temp;
    let z = p.map(function (v) { return Math.log(Math.max(v, 1e-300)) / Math.max(T, 1e-6); }), q = GP.softmax(z);
    const order = q.map(function (_, i) { return i; }).sort(function (a, b) { return q[b] - q[a]; });
    let keep = order.length;
    if (o.topk && o.topk < keep) keep = o.topk;
    if (o.topp && o.topp < 1) { let c = 0, k = 0; while (k < order.length && c < o.topp) { c += q[order[k]]; k++; } keep = Math.min(keep, Math.max(1, k)); }
    const out = q.map(function () { return 0; }); let s = 0;
    for (let i = 0; i < keep; i++) { out[order[i]] = q[order[i]]; s += q[order[i]]; }
    return out.map(function (v) { return v / s; });
  };
  GP.sample = function (p, r) { let u = r(), i = 0; for (; i < p.length - 1; i++) { u -= p[i]; if (u < 0) break; } return i; };
  GP.argmax = function (p) { let b = 0; for (let i = 1; i < p.length; i++) if (p[i] > p[b]) b = i; return b; };

  // ---------- optimiser: Adam with decoupled weight decay (GPT-3 paper, App. B) ----------
  // lr(step): linear warmup over `warm` steps, then cosine decay down to 10% of the peak at `total`, then constant (App. B)
  GP.lr = function (step, peak, warm, total) {
    if (step < warm) return peak * (step + 1) / warm;
    const t = Math.min(1, (step - warm) / Math.max(1, total - warm));
    return peak * (0.1 + 0.9 * 0.5 * (1 + Math.cos(Math.PI * t)));
  };
  function Adam(P, o) { this.P = P; this.o = Object.assign({ b1: 0.9, b2: 0.95, eps: 1e-8, wd: 0.1, clip: 1.0 }, o || {}); this.t = 0; this.m = {}; this.s = {}; }
  Adam.noDecay = function (name) { return /^(b\w*|g)$/.test(name.split('.').pop()) || name === 'wpe'; };
  Adam.prototype.step = function (lr, scale) {       // scale: divide the summed gradients (batch size)
    const o = this.o, self = this; this.t++; const k = scale ? 1 / scale : 1;
    let gn = 0; this.P.list.forEach(function (t) { if (t.g) for (let i = 0; i < t.g.length; i++) gn += t.g[i] * t.g[i] * k * k; });
    gn = Math.sqrt(gn); const sc = (o.clip && gn > o.clip ? o.clip / gn : 1) * k;      // clip the global norm of the gradient at 1.0
    const c1 = 1 - Math.pow(o.b1, this.t), c2 = 1 - Math.pow(o.b2, this.t);
    this.P.list.forEach(function (t) {
      if (!t.g) return;
      const m = self.m[t.name] || (self.m[t.name] = new Float64Array(t.v.length)), s = self.s[t.name] || (self.s[t.name] = new Float64Array(t.v.length));
      const decay = Adam.noDecay(t.name) ? 0 : o.wd;
      for (let i = 0; i < t.v.length; i++) {
        const g = t.g[i] * sc; m[i] = o.b1 * m[i] + (1 - o.b1) * g; s[i] = o.b2 * s[i] + (1 - o.b2) * g * g;
        t.v[i] -= lr * ((m[i] / c1) / (Math.sqrt(s[i] / c2) + o.eps) + decay * t.v[i]);
      }
    });
    return gn;
  };
  GP.Adam = Adam;

  // ---------- storage ----------
  GP.pack = function (m, filter) {
    const out = {}; m.P.list.forEach(function (t) {
      if (filter && !filter(t.name)) return;
      let mx = 1e-12; for (let i = 0; i < t.v.length; i++) mx = Math.max(mx, Math.abs(t.v[i]));
      const q = new Int16Array(t.v.length), s = mx / 32767; for (let i = 0; i < t.v.length; i++) q[i] = Math.round(t.v[i] / s);
      const bytes = new Uint8Array(q.buffer); let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      out[t.name] = [s, (typeof btoa !== 'undefined' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64'))];
    });
    return out;
  };
  GP.unpack = function (m, w) {
    m.P.list.forEach(function (t) {
      const e = w[t.name]; if (!e) return;
      const bin = typeof atob !== 'undefined' ? atob(e[1]) : Buffer.from(e[1], 'base64').toString('binary');
      const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const q = new Int16Array(bytes.buffer); for (let i = 0; i < t.v.length; i++) t.v[i] = q[i] * e[0];
    });
    return m;
  };

  // ---------- finite-difference gradient check ----------
  GP.gradCheck = function (m, f, n) {
    const out = f(true); m.P.zero(); out.tp.backward(out.loss);
    const r = GP.rng(7); let worst = 0; n = n || 40;
    for (let k = 0; k < n; k++) {
      const t = r.pick(m.P.list), i = r.int(t.v.length), old = t.v[i], h = 1e-5, an = t.g ? t.g[i] : 0;
      t.v[i] = old + h; const lp = f(false).loss.v[0]; t.v[i] = old - h; const lm = f(false).loss.v[0]; t.v[i] = old;
      const num = (lp - lm) / (2 * h), rel = Math.abs(num - an) / Math.max(1e-8, Math.abs(num) + Math.abs(an));
      if (Math.abs(num) + Math.abs(an) > 1e-7) worst = Math.max(worst, rel);
    }
    return worst;
  };
})(typeof window !== 'undefined' ? window : globalThis);
