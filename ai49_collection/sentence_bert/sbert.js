/* sbert.js: Sentence-BERT on the toy BERT of lesson 9 (window.SB), written from the paper (§3) and sentence-transformers v0.2.3.
   - Tape operations SBERT needs on top of bert.js: mean and max over rows, row-vector concatenation, difference, |x|, product,
     cosine similarity, Euclidean distance, squared error and the triplet hinge. Checked by SB.gradCheck against finite differences.
   - SB.pool(tp, X, mode): sentence embedding from the token outputs X (n × H). 'mean' averages every row, [CLS] and [SEP] included,
     because the release's input_mask is 1 for them (models/Pooling.py L49–62); 'max' takes the largest value per column (L44–48);
     'cls' is the first row of the last layer, not BERT's tanh pooler (models/BERT.py L33).
   - SB.Siamese(model, o): the shared ("siamese") encoder plus, for the classification objective, Wt ∈ R^(k × 3n)
     (losses/SoftmaxLoss.py; o.concat picks which of u, v, |u−v|, u∗v are joined).
     .loss(kind, ex): 'softmax' (cross-entropy on o = softmax(Wt(u, v, |u−v|))), 'cosine' (MSE between cos(u, v) and the label
     scaled to 0..1, losses/CosineSimilarityLoss.py + STSDataReader normalize_scores), 'triplet' (max(‖a−p‖ − ‖a−n‖ + ε, 0), ε = 1,
     Euclidean, losses/TripletLoss.py). .embed(text): the sentence embedding without dropout.
   - SB.train(net, kind, data, o): SentenceTransformer.fit: batches of 16, AdamW (no bias correction, ε 1e-6, decoupled weight decay
     0.01 except biases and LayerNorm), linear warm-up over 10% of the steps then linear decay to 0, gradient norm clipped at 1.
   - SB.Cross(model): the BERT cross-encoder baseline: "[CLS] a [SEP] b [SEP]", a linear regression on the pooled [CLS] (MSE on 0..5).
   - SB.spearman / SB.pearson, SB.stsEval(embedFn, pairs): Spearman ρ × 100 of cosine against the gold scores (EmbeddingSimilarityEvaluator).
   - SB.glove(corpus, o): toy GloVe vectors (Pennington et al. 2014: weighted least squares on log co-occurrence, AdaGrad).
   - SB.logreg / SB.cv10: the SentEval-style probe (multinomial logistic regression, 10-fold cross-validation). */
(function (root) {
  'use strict';
  const SB = root.SB = {}, BT = root.BT, T = BT.T, Tape = BT.Tape, NW = root.NW, TW = root.TW;

  // ---------- tape operations (1-row vectors are 1 × H matrices) ----------
  Tape.prototype.meanRows = function (A) {
    const n = A.r, c = A.c, C = new T(1, c); for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) C.v[j] += A.v[i * c + j] / n;
    this.push(function () { if (!C.g) return; const g = A.grad(); for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) g[i * c + j] += C.g[j] / n; });
    return C;
  };
  Tape.prototype.maxRows = function (A) {
    const n = A.r, c = A.c, C = new T(1, c), arg = new Int32Array(c);
    for (let j = 0; j < c; j++) { let b = -Infinity, k = 0; for (let i = 0; i < n; i++) if (A.v[i * c + j] > b) { b = A.v[i * c + j]; k = i; } C.v[j] = b; arg[j] = k; }
    this.push(function () { if (!C.g) return; const g = A.grad(); for (let j = 0; j < c; j++) g[arg[j] * c + j] += C.g[j]; });
    return C;
  };
  Tape.prototype.hcat = function (list) {                 // [1×a, 1×b, …] → 1×(a+b+…)
    let w = 0; list.forEach(function (x) { w += x.c; }); const C = new T(1, w); let o = 0;
    list.forEach(function (x) { C.v.set(x.v, o); o += x.c; });
    this.push(function () { if (!C.g) return; let o2 = 0; list.forEach(function (x) { const g = x.grad(); for (let j = 0; j < x.c; j++) g[j] += C.g[o2 + j]; o2 += x.c; }); });
    return C;
  };
  Tape.prototype.sub = function (A, B) {
    const C = new T(A.r, A.c); for (let i = 0; i < A.v.length; i++) C.v[i] = A.v[i] - B.v[i];
    this.push(function () { if (!C.g) return; const ga = A.grad(), gb = B.grad(); for (let i = 0; i < C.v.length; i++) { ga[i] += C.g[i]; gb[i] -= C.g[i]; } });
    return C;
  };
  Tape.prototype.abs = function (A) {
    const C = new T(A.r, A.c); for (let i = 0; i < A.v.length; i++) C.v[i] = Math.abs(A.v[i]);
    this.push(function () { if (!C.g) return; const g = A.grad(); for (let i = 0; i < C.v.length; i++) g[i] += C.g[i] * (A.v[i] > 0 ? 1 : A.v[i] < 0 ? -1 : 0); });
    return C;
  };
  Tape.prototype.mul = function (A, B) {
    const C = new T(A.r, A.c); for (let i = 0; i < A.v.length; i++) C.v[i] = A.v[i] * B.v[i];
    this.push(function () { if (!C.g) return; const ga = A.grad(), gb = B.grad(); for (let i = 0; i < C.v.length; i++) { ga[i] += C.g[i] * B.v[i]; gb[i] += C.g[i] * A.v[i]; } });
    return C;
  };
  // cos(u, v) = u·v / (‖u‖‖v‖); torch.cosine_similarity clamps each norm at eps = 1e-8
  Tape.prototype.cosine = function (U, V) {
    const n = U.c; let d = 0, a = 0, b = 0; for (let i = 0; i < n; i++) { d += U.v[i] * V.v[i]; a += U.v[i] * U.v[i]; b += V.v[i] * V.v[i]; }
    const na = Math.max(Math.sqrt(a), 1e-8), nb = Math.max(Math.sqrt(b), 1e-8), C = new T(1, 1); C.v[0] = d / (na * nb);
    this.push(function () {
      if (!C.g) return; const g = C.g[0], gu = U.grad(), gv = V.grad(), c = C.v[0];
      for (let i = 0; i < n; i++) { gu[i] += g * (V.v[i] / (na * nb) - c * U.v[i] / (na * na)); gv[i] += g * (U.v[i] / (na * nb) - c * V.v[i] / (nb * nb)); }
    });
    return C;
  };
  // ‖u − v‖₂ (F.pairwise_distance adds eps = 1e-6 to the difference)
  Tape.prototype.dist = function (U, V) {
    const n = U.c, d = new Float64Array(n); let s = 0; for (let i = 0; i < n; i++) { d[i] = U.v[i] - V.v[i] + 1e-6; s += d[i] * d[i]; }
    const C = new T(1, 1); C.v[0] = Math.sqrt(s);
    this.push(function () { if (!C.g) return; const k = C.v[0] > 0 ? C.g[0] / C.v[0] : 0, gu = U.grad(), gv = V.grad(); for (let i = 0; i < n; i++) { gu[i] += k * d[i]; gv[i] -= k * d[i]; } });
    return C;
  };
  Tape.prototype.sqerr = function (X, y) {                 // (x − y)²
    const C = new T(1, 1), e = X.v[0] - y; C.v[0] = e * e;
    this.push(function () { if (C.g) X.grad()[0] += C.g[0] * 2 * e; });
    return C;
  };
  Tape.prototype.hinge = function (P, N, m) {             // max(P − N + m, 0)
    const C = new T(1, 1), z = P.v[0] - N.v[0] + m; C.v[0] = Math.max(z, 0);
    this.push(function () { if (C.g && z > 0) { P.grad()[0] += C.g[0]; N.grad()[0] -= C.g[0]; } });
    return C;
  };

  SB.pool = function (tp, X, mode) { return mode === 'cls' ? tp.rowsOf(X, [0]) : mode === 'max' ? tp.maxRows(X) : tp.meanRows(X); };

  // ---------- the siamese network ----------
  const CONCAT = { u: 1, v: 1, diff: 1, mul: 0 };
  function Siamese(model, o) {
    this.m = model; this.o = Object.assign({ pool: 'mean', labels: 3, margin: 1, seed: 7 }, o || {}); if (!this.o.concat) this.o.concat = Object.assign({}, CONCAT); if (!this.o.pool) this.o.pool = 'mean';
    const c = this.o.concat, k = (c.u ? 1 : 0) + (c.v ? 1 : 0) + (c.diff ? 1 : 0) + (c.mul ? 1 : 0), H = model.cfg.H, P = model.P;
    this.width = k * H;
    if (!P.byName['sm.W']) {
      P.add('sm.W', this.o.labels, k * H, 0); P.add('sm.b', 1, this.o.labels, 'zero');
      // nn.Linear default init: U(−1/√fan_in, 1/√fan_in) for weight and bias
      const r = BT.rng(this.o.seed), lim = 1 / Math.sqrt(k * H);
      P.byName['sm.W'].v.forEach(function (_, i, a) { a[i] = (2 * r() - 1) * lim; }); P.byName['sm.b'].v.forEach(function (_, i, a) { a[i] = (2 * r() - 1) * lim; });
    }
  }
  SB.Siamese = Siamese;
  Siamese.prototype.enc = function (tp, s, ctx) { return SB.pool(tp, this.m.encode(tp, s.ids, s.segs, ctx).X, this.o.pool); };
  Siamese.prototype.features = function (tp, u, v) {
    const c = this.o.concat, parts = [];
    if (c.u) parts.push(u); if (c.v) parts.push(v);
    if (c.diff) parts.push(tp.abs(tp.sub(u, v))); if (c.mul) parts.push(tp.mul(u, v));
    return tp.hcat(parts);
  };
  // one example: softmax {a, b, y}; cosine {a, b, y in 0..5}; triplet {a, p, n}
  Siamese.prototype.loss = function (kind, ex, o) {
    o = o || {}; const tp = new Tape(o.grad !== false), ctx = { drop: o.train ? this.m.cfg.drop : 0, r: o.r }, S = this.cache(ex);
    let loss, out;
    if (kind === 'triplet') {
      const a = this.enc(tp, S.a, ctx), p = this.enc(tp, S.p, ctx), n = this.enc(tp, S.n, ctx);
      const dp = tp.dist(a, p), dn = tp.dist(a, n); loss = tp.hinge(dp, dn, this.o.margin); out = [dp.v[0], dn.v[0]];
    } else {
      const u = this.enc(tp, S.a, ctx), v = this.enc(tp, S.b, ctx);
      if (kind === 'softmax') { const L = tp.bias(tp.mmT(this.features(tp, u, v), this.m.p('sm.W')), this.m.p('sm.b')); loss = tp.xent(L, [ex.y]); out = BT.softmax(Array.from(L.v)); }
      else { const c = tp.cosine(u, v); loss = tp.sqerr(c, ex.y / 5); out = c.v[0]; }
    }
    return { tp: tp, loss: loss, out: out };
  };
  Siamese.prototype.cache = function (ex) {
    if (ex._s) return ex._s; const s = {};
    ['a', 'b', 'p', 'n'].forEach(function (k) { if (ex[k] != null) s[k] = NW.sent(ex[k]); });
    Object.defineProperty(ex, '_s', { value: s, enumerable: false }); return s;
  };
  Siamese.prototype.embed = function (text) { const s = typeof text === 'string' ? NW.sent(text) : text; return Array.from(this.enc(new Tape(false), s, { drop: 0 }).v); };

  // embedding functions shared by the evaluations: a model + pooling, without fine-tuning
  SB.embedder = function (model, pool) { return function (text) { const s = NW.sent(text); return Array.from(SB.pool(new Tape(false), model.encode(new Tape(false), s.ids, s.segs, { drop: 0 }).X, pool || 'mean').v); }; };

  // ---------- training (SentenceTransformer.fit) ----------
  SB.trainer = function (net, kind, data, o) {
    o = Object.assign({ batch: 16, epochs: 1, lr: 1e-3, warm: 0.1, seed: 1, only: null }, o || {});
    const r = BT.rng(o.seed), opt = new BT.AdamW(net.m.P, { eps: 1e-6, wd: 0.01, clip: 1, bc: false });
    const perEpoch = Math.ceil(data.length / o.batch), total = perEpoch * o.epochs, warm = Math.ceil(total * o.warm);
    let step = 0, order = [], k = 0; const hist = [];
    const self = {
      total: total, hist: hist, get step() { return step; },
      next: function () {
        if (step >= total) return false;
        if (k >= order.length) { order = r.shuffle(data.map(function (_, i) { return i; })); k = 0; }
        net.m.P.zero(); let L = 0; const b = order.slice(k, k + o.batch); k += o.batch;
        b.forEach(function (i) { const res = net.loss(kind, data[i], { train: true, r: r }); res.tp.backward(res.loss, 1 / b.length); L += res.loss.v[0] / b.length; });
        // WarmupLinear (pytorch_transformers): rises linearly over `warm` steps, then falls linearly to 0 at the last step
        const lr = step < warm ? o.lr * step / Math.max(1, warm) : o.lr * Math.max(0, (total - step) / Math.max(1, total - warm));
        opt.step(lr, o.only); step++; hist.push(L);
        return true;
      }
    };
    return self;
  };
  SB.train = function (net, kind, data, o) { const t = SB.trainer(net, kind, data, o); while (t.next()) { if (o && o.log && t.step % (o.logEvery || 200) === 0) o.log(t.step, t.hist); } return t; };

  // ---------- the cross-encoder baseline ----------
  function Cross(model, seed) {
    this.m = model; const P = model.P;
    if (!P.byName['reg.W']) { P.add('reg.W', 1, model.cfg.H, 0.02); P.add('reg.b', 1, 1, 'zero'); }
  }
  SB.Cross = Cross;
  Cross.prototype.input = function (ex) {
    if (ex._x) return ex._x; const ta = TW.tokenize(ex.a), tb = TW.tokenize(ex.b), toks = ['[CLS]'].concat(ta, ['[SEP]'], tb, ['[SEP]']);
    const x = { ids: TW.ids(toks), segs: toks.map(function (_, i) { return i > ta.length + 1 ? 1 : 0; }) };
    Object.defineProperty(ex, '_x', { value: x, enumerable: false }); return x;
  };
  Cross.prototype.loss = function (kind, ex, o) {
    o = o || {}; const tp = new Tape(o.grad !== false), ctx = { drop: o.train ? this.m.cfg.drop : 0, r: o.r }, x = this.input(ex);
    const X = this.m.encode(tp, x.ids, x.segs, ctx).X, C = tp.dropout(this.m.pool(tp, X), ctx.drop, ctx.r);
    const y = tp.bias(tp.mmT(C, this.m.p('reg.W')), this.m.p('reg.b'));
    return { tp: tp, loss: tp.sqerr(y, ex.y), out: y.v[0] };
  };
  Cross.prototype.score = function (a, b) { return this.loss('reg', { a: a, b: b, y: 0 }, { grad: false }).out; };

  // ---------- evaluation ----------
  function ranks(x) {                                       // average ranks for ties (scipy.stats.rankdata)
    const idx = x.map(function (_, i) { return i; }).sort(function (a, b) { return x[a] - x[b]; }), r = new Array(x.length);
    for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && x[idx[j + 1]] === x[idx[i]]) j++; const av = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[idx[k]] = av; i = j + 1; }
    return r;
  }
  SB.ranks = ranks;
  SB.pearson = function (x, y) {
    const n = x.length; let mx = 0, my = 0; for (let i = 0; i < n; i++) { mx += x[i] / n; my += y[i] / n; }
    let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) * (x[i] - mx); sy += (y[i] - my) * (y[i] - my); }
    return sxy / Math.sqrt(sx * sy);
  };
  SB.spearman = function (x, y) { return SB.pearson(ranks(x), ranks(y)); };
  SB.cos = function (u, v) { let d = 0, a = 0, b = 0; for (let i = 0; i < u.length; i++) { d += u[i] * v[i]; a += u[i] * u[i]; b += v[i] * v[i]; } return d / (Math.max(Math.sqrt(a), 1e-8) * Math.max(Math.sqrt(b), 1e-8)); };
  SB.stsEval = function (embed, pairs) {
    const cache = {}, E = function (t) { return cache[t] || (cache[t] = embed(t)); };
    const s = pairs.map(function (p) { return SB.cos(E(p.a), E(p.b)); }), y = pairs.map(function (p) { return p.y; });
    return { spearman: 100 * SB.spearman(s, y), pearson: 100 * SB.pearson(s, y), scores: s };
  };
  SB.crossEval = function (cross, pairs) { const s = pairs.map(function (p) { return cross.score(p.a, p.b); }), y = pairs.map(function (p) { return p.y; }); return { spearman: 100 * SB.spearman(s, y), pearson: 100 * SB.pearson(s, y), scores: s }; };
  SB.tripletAcc = function (embed, trips) {
    let ok = 0; trips.forEach(function (t) { const a = embed(t.a), p = embed(t.p), n = embed(t.n); let dp = 0, dn = 0; for (let i = 0; i < a.length; i++) { dp += (a[i] - p[i]) * (a[i] - p[i]); dn += (a[i] - n[i]) * (a[i] - n[i]); } if (dp < dn) ok++; });
    return ok / trips.length;
  };

  // ---------- toy GloVe ----------
  // J = Σ f(X_ij)(w_i·w̃_j + b_i + b̃_j − log X_ij)², f(x) = (x/x_max)^α if x < x_max else 1, x_max 100, α 3/4; AdaGrad, η 0.05 (GloVe §3, §4.2)
  SB.glove = function (sents, o) {
    o = Object.assign({ dim: 32, win: 5, xmax: 100, alpha: 0.75, eta: 0.05, epochs: 50, seed: 3 }, o || {});
    const V = TW.V, X = {};
    sents.forEach(function (ids) { for (let i = 0; i < ids.length; i++) for (let d = 1; d <= o.win; d++) { if (i + d >= ids.length) break; const a = ids[i], b = ids[i + d], w = 1 / d; X[a * V + b] = (X[a * V + b] || 0) + w; X[b * V + a] = (X[b * V + a] || 0) + w; } });
    const keys = Object.keys(X).map(Number), r = BT.rng(o.seed), D = o.dim;
    const W = new Float64Array(V * D).map(function () { return (r() - 0.5) / D; }), Wc = new Float64Array(V * D).map(function () { return (r() - 0.5) / D; });
    const b = new Float64Array(V), bc = new Float64Array(V), GW = new Float64Array(V * D).fill(1), GWc = new Float64Array(V * D).fill(1), Gb = new Float64Array(V).fill(1), Gbc = new Float64Array(V).fill(1);
    let J = 0;
    for (let ep = 0; ep < o.epochs; ep++) {
      r.shuffle(keys); J = 0;
      keys.forEach(function (key) {
        const i = Math.floor(key / V), j = key % V, x = X[key], f = x < o.xmax ? Math.pow(x / o.xmax, o.alpha) : 1;
        let dot = b[i] + bc[j]; for (let d = 0; d < D; d++) dot += W[i * D + d] * Wc[j * D + d];
        const diff = dot - Math.log(x), fd = f * diff; J += 0.5 * fd * diff;
        for (let d = 0; d < D; d++) {
          const gi = fd * Wc[j * D + d], gj = fd * W[i * D + d];
          W[i * D + d] -= o.eta * gi / Math.sqrt(GW[i * D + d]); Wc[j * D + d] -= o.eta * gj / Math.sqrt(GWc[j * D + d]);
          GW[i * D + d] += gi * gi; GWc[j * D + d] += gj * gj;
        }
        b[i] -= o.eta * fd / Math.sqrt(Gb[i]); bc[j] -= o.eta * fd / Math.sqrt(Gbc[j]); Gb[i] += fd * fd; Gbc[j] += fd * fd;
      });
    }
    const vec = []; for (let i = 0; i < V; i++) { const v = []; for (let d = 0; d < D; d++) v.push(W[i * D + d] + Wc[i * D + d]); vec.push(v); }   // GloVe uses W + W̃
    return { vec: vec, J: J, pairs: keys.length };
  };
  // average word vectors of a sentence (all tokens of the sentence, without [CLS]/[SEP])
  SB.avgVec = function (vec) { return function (text) { const ids = TW.ids(TW.tokenize(text)), D = vec[0].length, s = new Array(D).fill(0); ids.forEach(function (i) { for (let d = 0; d < D; d++) s[d] += vec[i][d] / ids.length; }); return s; }; };

  // ---------- SentEval-style probe ----------
  // multinomial logistic regression, full-batch gradient descent with L2; features standardised on the training fold
  SB.logreg = function (X, y, K, o) {
    o = Object.assign({ iters: 300, lr: 0.5, l2: 1e-3 }, o || {});
    const n = X.length, D = X[0].length, mu = new Array(D).fill(0), sd = new Array(D).fill(0);
    X.forEach(function (x) { for (let d = 0; d < D; d++) mu[d] += x[d] / n; }); X.forEach(function (x) { for (let d = 0; d < D; d++) sd[d] += (x[d] - mu[d]) * (x[d] - mu[d]) / n; });
    for (let d = 0; d < D; d++) sd[d] = Math.sqrt(sd[d]) || 1;
    const Z = X.map(function (x) { return x.map(function (v, d) { return (v - mu[d]) / sd[d]; }); }), W = []; for (let k = 0; k < K; k++) W.push(new Array(D + 1).fill(0));
    for (let it = 0; it < o.iters; it++) {
      const G = W.map(function () { return new Array(D + 1).fill(0); });
      Z.forEach(function (z, i) { const s = W.map(function (w) { let a = w[D]; for (let d = 0; d < D; d++) a += w[d] * z[d]; return a; }), p = BT.softmax(s); for (let k = 0; k < K; k++) { const e = (p[k] - (y[i] === k ? 1 : 0)) / n; for (let d = 0; d < D; d++) G[k][d] += e * z[d]; G[k][D] += e; } });
      for (let k = 0; k < K; k++) for (let d = 0; d <= D; d++) W[k][d] -= o.lr * (G[k][d] + (d < D ? o.l2 * W[k][d] : 0));
    }
    return function (x) { const z = x.map(function (v, d) { return (v - mu[d]) / sd[d]; }); let b = 0, bv = -Infinity; W.forEach(function (w, k) { let a = w[D]; for (let d = 0; d < D; d++) a += w[d] * z[d]; if (a > bv) { bv = a; b = k; } }); return b; };
  };
  SB.cv10 = function (X, y, K, o) {
    let ok = 0; const n = X.length;
    for (let f = 0; f < 10; f++) {
      const tr = [], te = []; for (let i = 0; i < n; i++) (i % 10 === f ? te : tr).push(i);
      const clf = SB.logreg(tr.map(function (i) { return X[i]; }), tr.map(function (i) { return y[i]; }), K, o);
      te.forEach(function (i) { if (clf(X[i]) === y[i]) ok++; });
    }
    return ok / n;
  };

  // ---------- gradient check of the new operations ----------
  SB.gradCheck = function (net, kind, ex, n) {
    const P = net.m.P; P.zero(); const res = net.loss(kind, ex, {}); res.tp.backward(res.loss);
    const out = []; const ts = P.list.filter(function (t) { return t.g; }), r = BT.rng(5);
    for (let k = 0; k < (n || 20); k++) {
      const t = ts[Math.floor(r() * ts.length)], i = Math.floor(r() * t.v.length), g = t.g[i], h = 1e-5, v0 = t.v[i];
      t.v[i] = v0 + h; const lp = net.loss(kind, ex, { grad: false }).loss.v[0]; t.v[i] = v0 - h; const lm = net.loss(kind, ex, { grad: false }).loss.v[0]; t.v[i] = v0;
      const num = (lp - lm) / (2 * h); out.push({ name: t.name, g: g, num: num, rel: Math.abs(g - num) / Math.max(1e-6, Math.abs(g) + Math.abs(num)) });
    }
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
