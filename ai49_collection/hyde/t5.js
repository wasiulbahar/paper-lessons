/* t5.js: lesson 11's toy T5, copied into lesson 22 as RAG's toy generator, with two additions marked “lesson 22”: configurable
   start and end ids (cfg.bos, cfg.eos), and per-token loss weights (out.wrow) so that RAG can weight each token by a document posterior.
   Lesson 11's header follows.
   t5.js: a tiny, exact T5 in plain JavaScript (window.T5M). Same maths as the offline trainer _work/t5np.py, checked by
   matching logits (README). The model follows tensorflow/mesh (mesh_tensorflow/transformer/*) as T5 uses it (Paper §2.1, §3.1.1):
   - one shared token embedding E; output logits = h·Eᵀ·d^−0.5 (transformer.py L2175)
   - pre-norm blocks; RMS norm with a scale and no bias, ε 1e-6 (transformer.py L495; Paper §2.1 "simplified layer normalization")
   - attention logits q·kᵀ with no 1/√d_k (attention.py L55; the factor lives in q's initial size) plus a learned relative
     position bias: one number per (bucket, head), shared by all layers of a stack (Paper §2.1; transformer_layers.py L1128)
   - ReLU feed-forward, no biases anywhere; encoder fully visible, decoder causal plus encoder-decoder attention
   - T5M.Adafactor: factored second moments (Paper §3.1.2 names AdaFactor, Shazeer & Stern 2018)
   The matrix tape (T5M.Tape) is the one of lessons 8–10 (gpt3/gpt.js), extended with ReLU, RMS norm and the bias lookup. */
(function (root) {
  'use strict';
  const T5M = root.T5M = {};
  T5M.rng = function (seed) {
    let s = (seed >>> 0) || 1;
    const r = function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    r.int = function (n) { return Math.floor(r() * n); };
    r.normal = function () { let u = 0; while (u === 0) u = r(); const v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    r.shuffle = function (a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    for (let i = 0; i < 5; i++) r();
    return r;
  };
  T5M.softmax = function (z) { let m = -Infinity; z.forEach(function (v) { if (v > m) m = v; }); const e = z.map(function (v) { return Math.exp(v - m); }); const s = e.reduce(function (a, b) { return a + b; }, 0); return e.map(function (v) { return v / s; }); };

  // relative position → bucket (mesh_tensorflow/transformer/transformer_layers.py L1128). rel = key position − query position.
  T5M.bucket = function (rel, bidirectional, nb, maxd) {
    nb = nb || 32; maxd = maxd || 128; let ret = 0, n = -rel;
    if (bidirectional) { nb = nb >> 1; if (n < 0) ret += nb; n = Math.abs(n); } else n = Math.max(n, 0);
    const me = nb >> 1;
    if (n < me) return ret + n;
    const big = me + Math.floor(Math.log(n / me) / Math.log(maxd / me) * (nb - me));
    return ret + Math.min(big, nb - 1);
  };

  function T(r, c, data) { this.r = r; this.c = c; this.v = data || new Float64Array(r * c); this.g = null; }
  T.prototype.grad = function () { if (!this.g) this.g = new Float64Array(this.r * this.c); return this.g; };
  T.prototype.rows = function () { const o = []; for (let i = 0; i < this.r; i++) o.push(Array.from(this.v.subarray(i * this.c, (i + 1) * this.c))); return o; };
  T5M.T = T;
  function Tape(grad) { this.ops = []; this.on = grad !== false; }
  Tape.prototype.push = function (f) { if (this.on) this.ops.push(f); };
  Tape.prototype.backward = function (loss, w) { loss.grad()[0] = w == null ? 1 : w; for (let i = this.ops.length - 1; i >= 0; i--) this.ops[i](); this.ops = []; };
  T5M.Tape = Tape;

  Tape.prototype.mm = function (A, B) {
    const n = A.r, k = A.c, m = B.c, C = new T(n, m), a = A.v, b = B.v, c = C.v;
    for (let i = 0; i < n; i++) for (let t = 0; t < k; t++) { const av = a[i * k + t]; if (av === 0) continue; const bo = t * m, co = i * m; for (let j = 0; j < m; j++) c[co + j] += av * b[bo + j]; }
    this.push(function () {
      if (!C.g) return; const g = C.g, ga = A.grad(), gb = B.grad();
      for (let i = 0; i < n; i++) for (let t = 0; t < k; t++) { let s = 0; const bo = t * m, co = i * m, av = a[i * k + t]; for (let j = 0; j < m; j++) { s += g[co + j] * b[bo + j]; gb[bo + j] += av * g[co + j]; } ga[i * k + t] += s; }
    });
    return C;
  };
  Tape.prototype.mmT = function (A, B, s) {          // C = s·A·Bᵀ
    s = s == null ? 1 : s; const n = A.r, k = A.c, m = B.r, C = new T(n, m), a = A.v, b = B.v, c = C.v;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { let z = 0; for (let t = 0; t < k; t++) z += a[i * k + t] * b[j * k + t]; c[i * m + j] = s * z; }
    this.push(function () {
      if (!C.g) return; const g = C.g, ga = A.grad(), gb = B.grad();
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const gv = s * g[i * m + j]; if (gv === 0) continue; for (let t = 0; t < k; t++) { ga[i * k + t] += gv * b[j * k + t]; gb[j * k + t] += gv * a[i * k + t]; } }
    });
    return C;
  };
  Tape.prototype.add = function (A, B) {
    const C = new T(A.r, A.c); for (let i = 0; i < C.v.length; i++) C.v[i] = A.v[i] + B.v[i];
    this.push(function () { if (!C.g) return; const ga = A.grad(), gb = B.grad(); for (let i = 0; i < C.v.length; i++) { ga[i] += C.g[i]; gb[i] += C.g[i]; } });
    return C;
  };
  Tape.prototype.relu = function (A) {
    const C = new T(A.r, A.c); for (let i = 0; i < C.v.length; i++) C.v[i] = A.v[i] > 0 ? A.v[i] : 0;
    this.push(function () { if (!C.g) return; const ga = A.grad(); for (let i = 0; i < C.v.length; i++) if (A.v[i] > 0) ga[i] += C.g[i]; });
    return C;
  };
  // RMS norm: x / sqrt(mean(x²) + ε) · g   (no mean subtraction, no bias)
  Tape.prototype.rms = function (A, g, eps) {
    eps = eps || 1e-6; const n = A.r, m = A.c, C = new T(n, m), xh = new Float64Array(n * m), inv = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let s = 0; for (let j = 0; j < m; j++) s += A.v[i * m + j] * A.v[i * m + j];
      inv[i] = 1 / Math.sqrt(s / m + eps);
      for (let j = 0; j < m; j++) { xh[i * m + j] = A.v[i * m + j] * inv[i]; C.v[i * m + j] = xh[i * m + j] * g.v[j]; }
    }
    this.push(function () {
      if (!C.g) return; const ga = A.grad(), gg = g.grad();
      for (let i = 0; i < n; i++) {
        let d = 0; for (let j = 0; j < m; j++) { const gy = C.g[i * m + j] * g.v[j]; gg[j] += C.g[i * m + j] * xh[i * m + j]; d += gy * xh[i * m + j]; }
        d /= m; for (let j = 0; j < m; j++) ga[i * m + j] += inv[i] * (C.g[i * m + j] * g.v[j] - xh[i * m + j] * d);
      }
    });
    return C;
  };
  // the learned bias of head h for an n×m grid of buckets: C[i][j] = rb[bk[i][j]][h]
  Tape.prototype.relBias = function (rb, bk, h) {
    const n = bk.length, m = bk[0].length, H = rb.c, C = new T(n, m);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) C.v[i * m + j] = rb.v[bk[i][j] * H + h];
    this.push(function () { if (!C.g) return; const g = rb.grad(); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) g[bk[i][j] * H + h] += C.g[i * m + j]; });
    return C;
  };
  Tape.prototype.softmax = function (A, bias) {      // row-wise softmax(A + bias); bias −1e9 blocks a connection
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
  Tape.prototype.gather = function (E, ids) {
    const m = E.c, C = new T(ids.length, m);
    ids.forEach(function (id, i) { for (let j = 0; j < m; j++) C.v[i * m + j] = E.v[id * m + j]; });
    this.push(function () { if (!C.g) return; const ge = E.grad(); ids.forEach(function (id, i) { for (let j = 0; j < m; j++) ge[id * m + j] += C.g[i * m + j]; }); });
    return C;
  };
  // mean cross-entropy of the rows of L against gold ids; out.probs (n×V) and out.nll per row
  Tape.prototype.xent = function (L, gold) {
    const n = L.r, V = L.c, P = new Float64Array(n * V), out = new T(1, 1), nll = []; let tot = 0;
    for (let i = 0; i < n; i++) {
      let mx = -Infinity; for (let j = 0; j < V; j++) if (L.v[i * V + j] > mx) mx = L.v[i * V + j];
      let s = 0; for (let j = 0; j < V; j++) { const e = Math.exp(L.v[i * V + j] - mx); P[i * V + j] = e; s += e; }
      for (let j = 0; j < V; j++) P[i * V + j] /= s;
      const l = Math.log(s) + mx - L.v[i * V + gold[i]]; nll.push(l); tot += l;
    }
    out.v[0] = n ? tot / n : 0; out.probs = P; out.nll = nll;
    // lesson 22: if out.wrow is set before backward, row i gets weight wrow[i] instead of 1/n (the loss becomes Σ wrow[i]·nll[i])
    this.push(function () { const g = out.g ? out.g[0] : 0, gl = L.grad(); for (let i = 0; i < n; i++) { const wi = out.wrow ? out.wrow[i] : 1 / n; for (let j = 0; j < V; j++) gl[i * V + j] += g * wi * (P[i * V + j] - (j === gold[i] ? 1 : 0)); } });
    return out;
  };

  // ---------- parameters ----------
  function Params(seed) { this.list = []; this.byName = {}; this.r = T5M.rng(seed || 1); }
  Params.prototype.add = function (name, shape, sd) {
    const r = shape[0], c = shape[1] || 1, t = new T(r, c); t.name = name; t.shape = shape;
    if (!sd) t.v.fill(1); else for (let i = 0; i < t.v.length; i++) t.v[i] = this.r.normal() * sd;
    this.list.push(t); this.byName[name] = t; return t;
  };
  Params.prototype.count = function () { return this.list.reduce(function (s, t) { return s + t.v.length; }, 0); };
  Params.prototype.zero = function () { this.list.forEach(function (t) { if (t.g) t.g.fill(0); }); };

  // cfg: {V, d, h, f, L, Ld, seed}. Names match _work/t5np.py so packed weights load directly.
  function Model(cfg) {
    this.cfg = cfg = Object.assign({ d: 64, h: 4, f: 256, L: 2, seed: 1 }, cfg); if (cfg.Ld == null) cfg.Ld = cfg.L;
    const P = this.P = new Params(cfg.seed), d = cfg.d, dk = d / cfg.h;
    P.add('E', [cfg.V, d], 1.0);
    function block(pre, cross) {
      P.add(pre + 'ln1', [d], 0); P.add(pre + 'q', [d, d], Math.pow(d * dk, -0.5)); P.add(pre + 'k', [d, d], Math.pow(d, -0.5));
      P.add(pre + 'v', [d, d], Math.pow(d, -0.5)); P.add(pre + 'o', [d, d], Math.pow(d, -0.5));
      if (cross) { P.add(pre + 'lnx', [d], 0); P.add(pre + 'xq', [d, d], Math.pow(d * dk, -0.5)); P.add(pre + 'xk', [d, d], Math.pow(d, -0.5)); P.add(pre + 'xv', [d, d], Math.pow(d, -0.5)); P.add(pre + 'xo', [d, d], Math.pow(d, -0.5)); }
      P.add(pre + 'ln2', [d], 0); P.add(pre + 'wi', [d, cfg.f], Math.pow(d, -0.5)); P.add(pre + 'wo', [cfg.f, d], Math.pow(cfg.f, -0.5));
    }
    for (let l = 0; l < cfg.L; l++) block('e' + l + '.', false);
    P.add('e.rb', [32, cfg.h], 0.1); P.add('e.ln', [d], 0);
    for (let l = 0; l < cfg.Ld; l++) block('d' + l + '.', true);
    P.add('d.rb', [32, cfg.h], 0.1); P.add('d.ln', [d], 0);
  }
  T5M.Model = Model;
  Model.prototype.p = function (n) { return this.P.byName[n]; };
  function grid(n, m, bidir) { const g = []; for (let i = 0; i < n; i++) { const row = []; for (let j = 0; j < m; j++) row.push(T5M.bucket(j - i, bidir)); g.push(row); } return g; }
  T5M.grid = grid;
  function causal(n) { const b = new Float64Array(n * n); for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) b[i * n + j] = -1e9; return b; }
  // one stack. keep (optional) collects attention weights: keep[side] = [layer][head] rows; keep.x = [layer][head] for cross attention
  Model.prototype.stack = function (tp, x, side, nl, mask, bk, mem, keep, o) {
    const c = this.cfg, dk = c.d / c.h, rb = this.p(side + '.rb'), self = this;
    for (let l = 0; l < nl; l++) {
      const pre = side + l + '.', a = tp.rms(x, this.p(pre + 'ln1'));
      const Q = tp.mm(a, this.p(pre + 'q')), K = tp.mm(a, this.p(pre + 'k')), V = tp.mm(a, this.p(pre + 'v')), hs = [], As = [];
      for (let h = 0; h < c.h; h++) {
        const z = tp.add(tp.mmT(tp.cols(Q, h * dk, (h + 1) * dk), tp.cols(K, h * dk, (h + 1) * dk)), (o && o.noRel) ? new T(x.r, x.r) : tp.relBias(rb, bk, h));
        const w = tp.softmax(z, mask); if (keep) As.push(w.rows());
        hs.push(tp.mm(w, tp.cols(V, h * dk, (h + 1) * dk)));
      }
      if (keep) (keep[side] = keep[side] || []).push(As);
      x = tp.add(x, tp.mm(tp.concat(hs), this.p(pre + 'o')));
      if (mem) {
        const ax = tp.rms(x, this.p(pre + 'lnx')), q = tp.mm(ax, this.p(pre + 'xq')), k = tp.mm(mem, this.p(pre + 'xk')), v = tp.mm(mem, this.p(pre + 'xv')), xs = [], Xs = [];
        for (let h = 0; h < c.h; h++) {
          const w = tp.softmax(tp.mmT(tp.cols(q, h * dk, (h + 1) * dk), tp.cols(k, h * dk, (h + 1) * dk)));
          if (keep) Xs.push(w.rows());
          xs.push(tp.mm(w, tp.cols(v, h * dk, (h + 1) * dk)));
        }
        if (keep) (keep.x = keep.x || []).push(Xs);
        x = tp.add(x, tp.mm(tp.concat(xs), this.p(pre + 'xo')));
      }
      const a2 = tp.rms(x, this.p(pre + 'ln2'));
      x = tp.add(x, tp.mm(tp.relu(tp.mm(a2, this.p(pre + 'wi'))), this.p(pre + 'wo')));
    }
    void self;
    return tp.rms(x, this.p(side + '.ln'));
  };
  // teacher-forced loss of one (input ids, target ids) pair; the target gets </s> (id 1) appended; decoder input = [0] + target
  Model.prototype.loss = function (inp, tgt, o) {
    o = o || {}; const tp = new Tape(o.grad !== false), c = this.cfg, eos = c.eos == null ? 1 : c.eos, T_ = o.noEos ? tgt.slice() : tgt.concat([eos]), D = [c.bos == null ? 0 : c.bos].concat(T_.slice(0, -1));   // lesson 22: bos/eos from cfg; noEos scores a prefix
    const mem = this.stack(tp, tp.gather(this.p('E'), inp), 'e', c.L, null, grid(inp.length, inp.length, true), null, o.keep, o);
    const y = this.stack(tp, tp.gather(this.p('E'), D), 'd', c.Ld, causal(D.length), grid(D.length, D.length, false), mem, o.keep, o);
    const L = tp.mmT(y, this.p('E'), Math.pow(c.d, -0.5));
    const loss = tp.xent(L, T_);
    return { tp: tp, loss: loss, logits: L, probs: loss.probs, V: c.V };
  };
  // greedy decoding (Paper §3.1.2); returns ids (without </s>) and the probability rows used
  Model.prototype.greedy = function (inp, maxlen, keep) {
    const out = [], rows = []; maxlen = maxlen || 16;
    for (let s = 0; s < maxlen; s++) {
      const r = this.loss(inp, out, { grad: false, keep: keep && s === maxlen - 1 ? keep : null }), V = this.cfg.V, P = r.probs, i = out.length;
      const row = Array.from(P.subarray(i * V, (i + 1) * V)); rows.push(row);
      let b = 0; for (let j = 1; j < V; j++) if (row[j] > row[b]) b = j;
      if (b === (this.cfg.eos == null ? 1 : this.cfg.eos)) break; out.push(b);
    }
    return { ids: out, rows: rows };
  };
  Model.prototype.clone = function () { const m = new Model(Object.assign({}, this.cfg)); m.P.list.forEach(function (t) { t.v.set(this.P.byName[t.name].v); }, this); return m; };

  // ---------- Adafactor (mesh_tensorflow/optimize.py defaults as T5 uses them) ----------
  function Adafactor(P, o) { this.P = P; this.o = Object.assign({ decay: 0.8, clip: 1.0, eps1: 1e-30, eps2: 1e-3 }, o || {}); this.t = 0; this.st = {}; }
  Adafactor.prototype.step = function (lr, scale) {
    const o = this.o, self = this; this.t++; const b2 = 1 - Math.pow(this.t, -o.decay), k = scale ? 1 / scale : 1;
    this.P.list.forEach(function (t) {
      if (!t.g) return; const n = t.v.length, g = new Float64Array(n); for (let i = 0; i < n; i++) g[i] = t.g[i] * k;
      const u = new Float64Array(n);
      if (t.shape.length === 2) {
        const R = t.shape[0], C = t.shape[1], st = self.st[t.name] || (self.st[t.name] = [new Float64Array(R), new Float64Array(C)]);
        const rm = new Float64Array(R), cm = new Float64Array(C);
        for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const g2 = g[i * C + j] * g[i * C + j] + o.eps1; rm[i] += g2 / C; cm[j] += g2 / R; }
        let mr = 0; for (let i = 0; i < R; i++) { st[0][i] = b2 * st[0][i] + (1 - b2) * rm[i]; mr += st[0][i] / R; }
        for (let j = 0; j < C; j++) st[1][j] = b2 * st[1][j] + (1 - b2) * cm[j];
        for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) u[i * C + j] = g[i * C + j] / Math.sqrt(st[0][i] * st[1][j] / mr);
      } else {
        const st = self.st[t.name] || (self.st[t.name] = [new Float64Array(n)]);
        for (let i = 0; i < n; i++) { st[0][i] = b2 * st[0][i] + (1 - b2) * (g[i] * g[i] + o.eps1); u[i] = g[i] / Math.sqrt(st[0][i]); }
      }
      let ru = 0, rp = 0; for (let i = 0; i < n; i++) { ru += u[i] * u[i]; rp += t.v[i] * t.v[i]; }
      ru = Math.sqrt(ru / n); rp = Math.sqrt(rp / n);
      const sc = lr * Math.max(o.eps2, rp) / Math.max(1, ru / o.clip);
      for (let i = 0; i < n; i++) t.v[i] -= sc * u[i];
    });
  };
  T5M.Adafactor = Adafactor;

  // ---------- storage (int16 + scale per tensor, as written by t5np.py Model.pack) ----------
  T5M.unpack = function (m, w) {
    m.P.list.forEach(function (t) {
      const e = w[t.name]; if (!e) return;
      const bin = typeof atob !== 'undefined' ? atob(e[1]) : Buffer.from(e[1], 'base64').toString('binary');
      const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const q = new Int16Array(bytes.buffer); for (let i = 0; i < t.v.length; i++) t.v[i] = q[i] * e[0];
    });
    return m;
  };
  T5M.gradCheck = function (m, f, n) {
    const out = f(true); m.P.zero(); out.tp.backward(out.loss);
    const r = T5M.rng(7); let worst = 0; n = n || 40;
    for (let k = 0; k < n; k++) {
      const t = m.P.list[r.int(m.P.list.length)], i = r.int(t.v.length), old = t.v[i], h = 1e-5, an = t.g ? t.g[i] : 0;
      t.v[i] = old + h; const lp = f(false).loss.v[0]; t.v[i] = old - h; const lm = f(false).loss.v[0]; t.v[i] = old;
      const num = (lp - lm) / (2 * h), rel = Math.abs(num - an) / Math.max(1e-8, Math.abs(num) + Math.abs(an));
      if (Math.abs(num) + Math.abs(an) > 1e-7) worst = Math.max(worst, rel);
    }
    return worst;
  };
})(typeof window !== 'undefined' ? window : globalThis);
