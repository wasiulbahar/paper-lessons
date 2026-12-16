/* dpr.js: Dense Passage Retrieval on the toy BERT of lesson 9 (window.DP), written from the paper (§3, §5) and facebookresearch/DPR
   at commit 3d99998 (the code is CC-BY-NC 4.0, so this is a re-implementation, not a copy).
   - DP.BiEncoder(qModel, pModel): two independent encoders E_Q and E_P (dpr/models/hf_models.py L30–47). A text's vector is the
     last-layer output at [CLS], with no tanh pooler (hf_models.py L127). Passages are "[CLS] title [SEP] text [SEP]", every segment id
     0 (biencoder.py L143, L158).
   - DP.batch(B, qs, o): create_biencoder_input (biencoder.py L92–162): for each question its positive, o.other random negatives and
     o.hard BM25 negatives, all stacked into one passage matrix; the positive of question i sits at row i·(1 + other + hard).
   - net.loss(batch, o): S = Q Pᵀ (dot_product_scores, L33–42), row-wise log-softmax and NLL against the positive's column
     (BiEncoderNllLoss.calc, L167–188) = Eq. (2) with every other passage in the batch as a negative. o.inbatch = false scores each
     question only against its own group (Table 3, rows without IB). o.sim 'l2' uses −‖q − p‖² and 'cos' the cosine (App. B);
     o.lossKind 'triplet' the hinge max(0, 1 − s(q, p⁺) + s(q, p⁻)) averaged over the question's negatives (margin 1, App. B).
   - DP.Adam: the AdamW of transformers used by the code (hf_models.py L79–89: bias correction on, ε 1e-8, weight decay 0 by default),
     global gradient-norm clipping (train_dense_encoder.py L338–339) and the linear warm-up schedule (model_utils.py L95–107).
   - DP.index(net, passages) / DP.search: encode every passage once, then exact maximum inner product search (DenseFlatIndexer,
     faiss IndexFlatIP, faiss_indexers.py L72–96).
   - DP.hybrid(bm, net, ...): the union of each retriever's top list, re-ranked by BM25(q, p) + λ · sim(q, p) (§5, λ = 1.1). */
(function (root) {
  'use strict';
  const DP = root.DP = {}, BT = root.BT, T = BT.T, Tape = BT.Tape, WK = root.WK;

  // stack 1×H rows into an n×H matrix
  Tape.prototype.vstack = function (list) {
    const n = list.length, c = list[0].c, C = new T(n, c);
    list.forEach(function (x, i) { C.v.set(x.v, i * c); });
    this.push(function () { if (!C.g) return; list.forEach(function (x, i) { const g = x.grad(); for (let j = 0; j < c; j++) g[j] += C.g[i * c + j]; }); });
    return C;
  };
  // similarity matrix n1×n2 of rows of A and rows of B: 'dot' A Bᵀ, 'l2' −‖a − b‖², 'cos' a·b / (‖a‖‖b‖)
  Tape.prototype.sim = function (A, B, kind) {
    if (kind === 'dot' || !kind) return this.mmT(A, B);
    const n = A.r, m = B.r, c = A.c, C = new T(n, m), na = new Float64Array(n), nb = new Float64Array(m), D = new Float64Array(n * m);
    for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < c; k++) s += A.v[i * c + k] * A.v[i * c + k]; na[i] = Math.sqrt(s) || 1e-12; }
    for (let j = 0; j < m; j++) { let s = 0; for (let k = 0; k < c; k++) s += B.v[j * c + k] * B.v[j * c + k]; nb[j] = Math.sqrt(s) || 1e-12; }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { let d = 0; for (let k = 0; k < c; k++) d += A.v[i * c + k] * B.v[j * c + k]; D[i * m + j] = d; C.v[i * m + j] = kind === 'l2' ? -(na[i] * na[i] + nb[j] * nb[j] - 2 * d) : d / (na[i] * nb[j]); }
    this.push(function () {
      if (!C.g) return; const ga = A.grad(), gb = B.grad();
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const g = C.g[i * m + j]; if (!g) continue;
        for (let k = 0; k < c; k++) {
          const a = A.v[i * c + k], b = B.v[j * c + k];
          if (kind === 'l2') { ga[i * c + k] += g * 2 * (b - a); gb[j * c + k] += g * 2 * (a - b); }
          else { const s = C.v[i * m + j]; ga[i * c + k] += g * (b / (na[i] * nb[j]) - s * a / (na[i] * na[i])); gb[j * c + k] += g * (a / (na[i] * nb[j]) - s * b / (nb[j] * nb[j])); }
        }
      }
    });
    return C;
  };
  // mean over questions of the triplet hinge max(0, m − S[i, pos_i] + S[i, j]) averaged over the question's negatives j
  Tape.prototype.tripletRows = function (S, pos, negs, margin) {
    const out = new T(1, 1), n = S.r, m = S.c, act = []; let tot = 0;
    for (let i = 0; i < n; i++) { const N = negs[i]; N.forEach(function (j) { const z = margin - S.v[i * m + pos[i]] + S.v[i * m + j]; if (z > 0) { tot += z / N.length; act.push([i, j, N.length]); } }); }
    out.v[0] = tot / n;
    this.push(function () { const g = out.g ? out.g[0] : 0, gs = S.grad(); act.forEach(function (a) { gs[a[0] * m + pos[a[0]]] -= g / (n * a[2]); gs[a[0] * m + a[1]] += g / (n * a[2]); }); });
    return out;
  };

  // ---------- inputs ----------
  DP.qInput = function (q) { const t = ['[CLS]'].concat(WK.tokenize(q), ['[SEP]']); return { toks: t, ids: WK.ids(t), segs: t.map(function () { return 0; }) }; };
  DP.pInput = function (p) { const t = ['[CLS]'].concat(p.toks, ['[SEP]']); return { toks: t, ids: WK.ids(t), segs: t.map(function () { return 0; }) }; };

  // ---------- the bi-encoder ----------
  function BiEncoder(qModel, pModel, o) { this.q = qModel; this.p = pModel; this.o = Object.assign({ sim: 'dot', lossKind: 'nll' }, o || {}); this.cacheP = {}; }
  DP.BiEncoder = BiEncoder;
  BiEncoder.prototype.enc = function (tp, model, x, ctx) { return tp.rowsOf(model.encode(tp, x.ids, x.segs, ctx).X, [0]); };   // [CLS] of the last layer
  BiEncoder.prototype.embedQ = function (q) { return Array.from(this.enc(new Tape(false), this.q, DP.qInput(q), { drop: 0 }).v); };
  BiEncoder.prototype.embedP = function (p) { return Array.from(this.enc(new Tape(false), this.p, DP.pInput(p), { drop: 0 }).v); };
  // one training batch → loss. b: {qs: [question strings], ps: [passages], pos: [row of each question's positive], groups: [[rows of its own passages]]}
  BiEncoder.prototype.loss = function (b, o) {
    o = o || {}; const tp = new Tape(o.grad !== false), ctx = { drop: o.train ? this.q.cfg.drop : 0, r: o.r }, self = this, inb = o.inbatch !== false;
    const Q = tp.vstack(b.qs.map(function (q) { return self.enc(tp, self.q, DP.qInput(q), ctx); }));
    const P = tp.vstack(b.ps.map(function (p) { return self.enc(tp, self.p, DP.pInput(p), ctx); }));
    const S = tp.sim(Q, P, this.o.sim);
    let loss, pos = b.pos, cols = null;
    if (!inb) {                      // each question against its own positive and negatives only
      cols = b.groups; const n = b.qs.length, k = cols[0].length, L = new T(n, k);
      for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) L.v[i * k + j] = S.v[i * S.c + cols[i][j]];
      tp.push(function () { if (!L.g) return; const g = S.grad(); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) g[i * S.c + cols[i][j]] += L.g[i * k + j]; });
      loss = this.o.lossKind === 'triplet' ? tp.tripletRows(L, cols.map(function () { return 0; }), cols.map(function (c) { return c.slice(1).map(function (_, j) { return j + 1; }); }), 1) : tp.xent(L, cols.map(function () { return 0; }));
    } else if (this.o.lossKind === 'triplet') {
      loss = tp.tripletRows(S, pos, pos.map(function (pi) { const ns = []; for (let j = 0; j < S.c; j++) if (j !== pi) ns.push(j); return ns; }), 1);
    } else loss = tp.xent(S, pos);
    let correct = 0; for (let i = 0; i < S.r; i++) { let best = -1, bv = -Infinity; const cs = cols ? cols[i] : null; for (let j = 0; j < (cs ? cs.length : S.c); j++) { const c = cs ? cs[j] : j, v = S.v[i * S.c + c]; if (v > bv) { bv = v; best = c; } } if (best === pos[i]) correct++; }
    return { tp: tp, loss: loss, S: S, correct: correct };
  };

  // ---------- batches (create_biencoder_input) ----------
  // pools: per question {pos: passage id, hard: [BM25 negatives], other: [random negatives]}
  DP.pools = function (Q, P, bm, o) {
    o = Object.assign({ hardN: 10, seed: 3 }, o || {}); const r = BT.rng(o.seed);
    return Q.map(function (q) {
      const ranked = bm.rank(q.q), hard = [];
      for (let i = 0; i < ranked.length && hard.length < o.hardN; i++) { const p = P[ranked[i][1]]; if (!WK.hasAnswer(p, q.answers)) hard.push(p.id); }   // BM25 top passages without the answer
      const other = []; while (other.length < 40) { const id = r.int(P.length); if (!WK.hasAnswer(P[id], q.answers) && other.indexOf(id) < 0) other.push(id); }
      return { pos: q.gold, hard: hard, other: other };
    });
  };
  DP.batch = function (Q, pools, P, idx, o, r) {
    o = Object.assign({ hard: 1, other: 0, gold: 0 }, o || {}); const qs = [], ps = [], pos = [], groups = [];
    idx.forEach(function (i, bi) {
      const pl = pools[i], g = [];
      // shuffle the pools as the code does (biencoder.py L130–135), then take the first few
      const hard = r.shuffle(pl.hard.slice(0, Math.max(o.hard, 1) * 2)).slice(0, o.hard), other = r.shuffle(pl.other.slice()).slice(0, o.other);
      // 'gold' negatives without in-batch training: positives of other training questions (§3.2)
      const gold = []; while (gold.length < o.gold) { const j = r.int(Q.length); if (j !== i && !WK.hasAnswer(P[Q[j].gold], Q[i].answers) && gold.indexOf(Q[j].gold) < 0) gold.push(Q[j].gold); }
      qs.push(Q[i].q); pos.push(ps.length);
      [pl.pos].concat(other, gold, hard).forEach(function (id) { g.push(ps.length); ps.push(P[id]); });
      groups.push(g);
    });
    return { qs: qs, ps: ps, pos: pos, groups: groups };
  };

  // ---------- optimiser ----------
  DP.Adam = function (lists, o) {
    this.list = [].concat.apply([], lists); this.o = Object.assign({ b1: 0.9, b2: 0.999, eps: 1e-8, wd: 0, clip: 2 }, o || {}); this.t = 0;
    this.m = this.list.map(function (t) { return new Float64Array(t.v.length); }); this.s = this.list.map(function (t) { return new Float64Array(t.v.length); });
  };
  DP.Adam.prototype.step = function (lr) {
    const o = this.o; this.t++; let gn = 0;
    this.list.forEach(function (t) { if (t.g) for (let i = 0; i < t.g.length; i++) gn += t.g[i] * t.g[i]; });
    gn = Math.sqrt(gn); const sc = o.clip && gn > o.clip ? o.clip / gn : 1, c1 = 1 - Math.pow(o.b1, this.t), c2 = 1 - Math.pow(o.b2, this.t);
    this.list.forEach(function (t, k) {
      if (!t.g) return; const m = this.m[k], s = this.s[k];
      for (let i = 0; i < t.v.length; i++) { const g = t.g[i] * sc; m[i] = o.b1 * m[i] + (1 - o.b1) * g; s[i] = o.b2 * s[i] + (1 - o.b2) * g * g; t.v[i] -= lr * ((m[i] / c1) / (Math.sqrt(s[i] / c2) + o.eps) + o.wd * t.v[i]); }
    }, this);
    return gn;
  };
  // get_schedule_linear: rises over `warm` steps, then falls linearly to 0 at `total`
  DP.lr = function (step, peak, warm, total) { return step < warm ? peak * step / Math.max(1, warm) : peak * Math.max(0, (total - step) / Math.max(1, total - warm)); };

  // trainer: o {batch, epochs, lr, warm, hard, other, gold, inbatch, seed}
  DP.trainer = function (net, Q, pools, P, o) {
    o = Object.assign({ batch: 16, epochs: 10, lr: 1e-3, warm: 0.1, seed: 1 }, o || {});
    const r = BT.rng(o.seed), opt = new DP.Adam([net.q.P.list, net.p.P.list], { clip: o.clip || 2 });
    const perEpoch = Math.floor(Q.length / o.batch), total = perEpoch * o.epochs, warm = Math.round(total * o.warm), hist = [];
    let step = 0, order = [], k = 0;
    return {
      total: total, hist: hist, get step() { return step; },
      next: function () {
        if (step >= total) return false;
        if (k + o.batch > order.length) { order = r.shuffle(Q.map(function (_, i) { return i; })); k = 0; }   // strict batch size: drop the last partial batch
        net.q.P.zero(); net.p.P.zero();
        const b = DP.batch(Q, pools, P, order.slice(k, k + o.batch), o, r); k += o.batch;
        const res = net.loss(b, { train: true, r: r, inbatch: o.inbatch });
        res.tp.backward(res.loss, 1);
        opt.step(DP.lr(step, o.lr, warm, total)); step++; hist.push([res.loss.v[0], res.correct / o.batch]);
        return true;
      }
    };
  };

  // ---------- index and search ----------
  DP.index = function (net, P) { return P.map(function (p) { return net.embedP(p); }); };
  DP.score = function (net, qv, pv) { const s = net.o.sim; return pv.map(function (v) { if (s === 'l2') { let d = 0; for (let i = 0; i < v.length; i++) d += (qv[i] - v[i]) * (qv[i] - v[i]); return -d; } const d = BT.dot(qv, v); if (s === 'cos') return d / (Math.sqrt(BT.dot(qv, qv)) * Math.sqrt(BT.dot(v, v)) || 1); return d; }); };
  DP.search = function (net, index, q, k) { const sc = DP.score(net, net.embedQ(q), index), ids = sc.map(function (_, i) { return i; }); ids.sort(function (a, b) { return sc[b] - sc[a] || a - b; }); return { ids: k ? ids.slice(0, k) : ids, scores: sc }; };
  DP.evalQs = function (net, index, Q, P, ks) { const ranked = Q.map(function (q) { return DP.search(net, index, q.q).ids; }); return { topk: WK.topk(Q, ranked, P, ks), ranked: ranked }; };
  // hybrid: candidates = top-n of each retriever; new score = BM25 + λ · sim
  DP.hybrid = function (bm, net, index, q, o) {
    o = Object.assign({ n: 20, lambda: 1.1 }, o || {});
    const b = bm.rank(q), d = DP.search(net, index, q), cand = {};
    b.slice(0, o.n).forEach(function (x) { cand[x[1]] = 1; }); d.ids.slice(0, o.n).forEach(function (i) { cand[i] = 1; });
    const bs = {}; b.forEach(function (x) { bs[x[1]] = x[0]; });
    const ids = Object.keys(cand).map(Number), sc = {}; ids.forEach(function (i) { sc[i] = bs[i] + o.lambda * d.scores[i]; });
    ids.sort(function (a, c) { return sc[c] - sc[a] || a - c; });
    return { ids: ids, scores: sc };
  };
})(typeof window !== 'undefined' ? window : global);
