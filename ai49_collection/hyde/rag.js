/* rag.js: Retrieval-Augmented Generation on Tiny Wiki (window.RG), written from the paper (§2) and huggingface/transformers at
   v3.5.0 (commit 818878d, Apache-2.0: src/transformers/modeling_rag.py, retrieval_rag.py, configuration_rag.py, examples/rag/).
   - Retriever p_η(z|x) ∝ exp(d(z)ᵀq(x)): lesson 21's toy DPR. The passage vectors d(z) are computed once and fixed (the index,
     §2.4); only the question encoder q is trained. doc_scores = q·d for the top K (modeling_rag.py L586–588).
   - Generator p_θ(y_i|x, z, y_<i): lesson 11's toy T5 design (t5.js), input "title / text // x" (retrieval_rag.py L478–488,
     title_sep " / ", doc_sep " // ").
   - RAG-Sequence: log p(y|x) = logsumexp_z [log p_η(z|x) + Σ_i log p_θ(y_i|x,z,y_<i)] (Eq. 1; get_nll L916–973).
     RAG-Token: log p(y|x) = Σ_i logsumexp_z [log p_η(z|x) + log p_θ(y_i|x,z,y_<i)] (Eq. 2; marginalize L1078–1088).
   - Training: minimise −log p(y|x) for both parts at once (§2.4). The two models live on two tapes, joined exactly: the
     generator receives the posterior weights below, the question encoder receives ∂L/∂s_z through the K document scores.
       RAG-Sequence: ∂L/∂ℓ_z = −post(z), post(z) = p(z|x,y);   ∂L/∂s_z = p_η(z|x) − post(z)
       RAG-Token:    ∂L/∂ℓ_{z,i} = −post_i(z);                  ∂L/∂s_z = Σ_i [p_η(z|x) − post_i(z)]
   - Decoding (§2.5): RAG-Token greedy over the marginal next-token distribution; RAG-Sequence "Thorough" (greedy per document,
     then the exact marginal of every candidate) or "Fast" (a candidate gets 0 from documents that did not produce it).
   - BM25 variant (§4.5, Table 6): BM25 scores used as the logits of p(z|x); nothing to train in the retriever. */
(function (root) {
  'use strict';
  const RG = root.RG = {}, WK = root.WK, BT = root.BT, T5M = root.T5M, DP = root.DP;

  // ---------- generator vocabulary: Tiny Wiki's word pieces, the two separators, start/end, T5 sentinels, FEVER labels ----------
  RG.SENT = []; for (let i = 0; i < 10; i++) RG.SENT.push('<x' + i + '>');
  RG.vocab = WK.vocab.concat(['/', '//', '<s>', '</s>'], RG.SENT, ['supports', 'refutes']);
  RG.idx = {}; RG.vocab.forEach(function (w, i) { RG.idx[w] = i; });
  RG.V = RG.vocab.length; RG.BOS = RG.idx['<s>']; RG.EOS = RG.idx['</s>'];
  RG.ids = function (toks) { return toks.map(function (t) { if (RG.idx[t] == null) throw new Error('not in vocabulary: ' + t); return RG.idx[t]; }); };
  RG.toks = function (ids) { return ids.map(function (i) { return RG.vocab[i]; }); };
  RG.text = function (ids) { return WK.detok(RG.toks(ids)); };
  // postprocess_docs: prefix + title + " / " + text + " // " + input (retrieval_rag.py L478–488)
  RG.genInput = function (p, x) {
    const k = p.toks.indexOf('[SEP]');
    return RG.ids(p.toks.slice(0, k).concat(['/'], p.toks.slice(k + 1), ['//'], WK.tokenize(x)));
  };
  RG.closedInput = function (x) { return RG.ids(WK.tokenize(x)); };
  // target ids; FEVER labels are single tokens outside Tiny Wiki's tokenizer
  RG.target = function (y) { return RG.ids(y === 'supports' || y === 'refutes' ? [y] : WK.tokenize(y)); };
  RG.GEN = { d: 48, h: 4, f: 192, L: 2 };
  RG.newGen = function (seed) { return new T5M.Model(Object.assign({ V: RG.V, seed: seed || 1, bos: RG.BOS, eos: RG.EOS }, RG.GEN)); };

  // the trainable question encoder's [CLS] vector on a BT tape, and a weighted sum used to inject ∂L/∂s
  BT.Tape.prototype.wsum = function (A, w) {
    const out = new BT.T(1, 1); let s = 0; for (let i = 0; i < A.v.length; i++) s += A.v[i] * w[i]; out.v[0] = s;
    this.push(function () { if (!out.g) return; const g = A.grad(); for (let i = 0; i < A.v.length; i++) g[i] += out.g[0] * w[i]; });
    return out;
  };
  const lse = function (a) { let m = -Infinity; a.forEach(function (v) { if (v > m) m = v; }); let s = 0; a.forEach(function (v) { s += Math.exp(v - m); }); return m + Math.log(s); };
  RG.lse = lse;
  const softmax = function (a) { const l = lse(a); return a.map(function (v) { return Math.exp(v - l); }); };
  RG.softmax = softmax;

  // ---------- retrievers ----------
  // dense: qModel (toy BERT, trainable unless o.frozen), D = fixed passage vectors. bm25: WK.BM25 object.
  RG.Dense = function (qModel, D, o) { this.q = qModel; this.D = D; this.o = o || {}; this.kind = 'dense'; this.H = D[0].length; };
  RG.Dense.prototype.retrieve = function (x, K, grad) {
    const tp = new BT.Tape(!!grad && !this.o.frozen), xin = DP.qInput(x);
    const qv = tp.rowsOf(this.q.encode(tp, xin.ids, xin.segs, { drop: 0 }).X, [0]);
    const all = this.D.map(function (d) { let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * qv.v[i]; return s; });
    const ids = all.map(function (_, i) { return i; }); ids.sort(function (a, b) { return all[b] - all[a] || a - b; });
    const top = ids.slice(0, K), H = this.H, Dk = new BT.T(K, H);
    top.forEach(function (id, j) { Dk.v.set(this.D[id], j * H); }, this);
    const S = tp.mmT(qv, Dk);                                                  // 1×K doc_scores = q·d (bmm, L586–588)
    return { ids: top, s: Array.from(S.v), tp: tp, S: S, all: all };
  };
  RG.BM25 = function (bm) { this.bm = bm; this.kind = 'bm25'; };
  RG.BM25.prototype.retrieve = function (x, K) {
    const r = this.bm.rank(x).slice(0, K);
    return { ids: r.map(function (e) { return e[1]; }), s: r.map(function (e) { return e[0]; }), tp: null };
  };

  // ---------- the RAG model ----------
  // mode: 'seq' (RAG-Sequence), 'tok' (RAG-Token) or 'closed' (generator alone, input = x). P: passages.
  RG.Model = function (gen, ret, P, o) { this.gen = gen; this.ret = ret; this.P = P; this.o = Object.assign({ mode: 'seq', K: 5 }, o || {}); };
  // one example: forward, −log p(y|x), and (if grad) gradients scaled by w into both models
  RG.Model.prototype.example = function (x, y, grad, w, o) {
    o = o || {}; const self = this, mode = o.mode || this.o.mode, K = o.K || this.o.K, noEos = !!o.noEos;
    if (mode === 'closed') {
      const r = this.gen.loss(RG.closedInput(x), y, { grad: grad, noEos: noEos }), nll = r.loss.nll.reduce(function (a, b) { return a + b; }, 0);
      if (grad) { r.loss.wrow = r.loss.nll.map(function () { return 1; }); r.tp.backward(r.loss, w); }
      return { loss: nll };
    }
    const R = this.ret.retrieve(x, K, grad), prior = softmax(R.s), lp = prior.map(Math.log);
    const outs = R.ids.map(function (id) { return self.gen.loss(RG.genInput(self.P[id], x), y, { grad: grad, noEos: noEos }); });
    const ll = outs.map(function (r) { return r.loss.nll.map(function (v) { return -v; }); });   // K × n token log-probs
    const n = ll[0].length; let loss, gS, post;
    if (mode === 'seq') {
      const a = ll.map(function (row, z) { return lp[z] + row.reduce(function (s, v) { return s + v; }, 0); });
      loss = -lse(a); post = softmax(a);
      if (grad) outs.forEach(function (r, z) { r.loss.wrow = new Array(n).fill(post[z]); });
      gS = prior.map(function (p, z) { return p - post[z]; });
    } else {
      loss = 0; post = []; gS = prior.map(function () { return 0; });
      for (let i = 0; i < n; i++) {
        const b = ll.map(function (row, z) { return lp[z] + row[i]; }); loss -= lse(b);
        const pi = softmax(b); post.push(pi); pi.forEach(function (p, z) { gS[z] += prior[z] - p; });
      }
      if (grad) outs.forEach(function (r, z) { r.loss.wrow = post.map(function (pi) { return pi[z]; }); });
    }
    if (grad) {
      outs.forEach(function (r) { r.tp.backward(r.loss, w); });
      if (R.tp && R.tp.on) R.tp.backward(R.tp.wsum(R.S, gS), w);
    }
    return { loss: loss, ids: R.ids, prior: prior, post: post, ll: ll, gS: gS };
  };

  // ---------- decoding ----------
  // next-token distribution of the generator given input ids and a prefix
  RG.nextDist = function (gen, inp, prefix) {
    const r = gen.loss(inp, prefix, { grad: false }), V = gen.cfg.V, i = prefix.length;
    return Array.from(r.probs.subarray(i * V, (i + 1) * V));
  };
  const argmax = function (a) { let b = 0; for (let j = 1; j < a.length; j++) if (a[j] > a[b]) b = j; return b; };
  RG.Model.prototype.prepare = function (x, K) {
    const self = this; K = K || this.o.K;
    if (this.o.mode === 'closed') return { inps: [RG.closedInput(x)], prior: [1], ids: [] };
    const R = this.ret.retrieve(x, K, false);
    return { inps: R.ids.map(function (id) { return RG.genInput(self.P[id], x); }), prior: softmax(R.s), ids: R.ids };
  };
  // o: {K, maxlen, decode: 'thorough'|'fast', trace}
  RG.Model.prototype.generate = function (x, o) {
    o = Object.assign({ maxlen: 12, decode: 'thorough' }, o || {}); const self = this, c = this.prepare(x, o.K), gen = this.gen, EOS = RG.EOS;
    if (this.o.mode === 'closed') return { ids: gen.greedy(c.inps[0], o.maxlen).ids, docs: [] };
    if (this.o.mode === 'tok') {                                    // p'(y_i|x, y_<i) = Σ_z p(z|x) p_θ(y_i|x, z, y_<i), greedy
      const out = [], trace = [];
      for (let s = 0; s < o.maxlen; s++) {
        const ds = c.inps.map(function (inp) { return RG.nextDist(gen, inp, out); }), m = ds[0].map(function (_, j) { let v = 0; ds.forEach(function (d, z) { v += c.prior[z] * d[j]; }); return v; });
        const b = argmax(m); trace.push({ tok: b, post: ds.map(function (d, z) { return c.prior[z] * d[b] / m[b]; }) });
        if (b === EOS) break; out.push(b);
      }
      return { ids: out, docs: c.ids, prior: c.prior, trace: trace };
    }
    // RAG-Sequence: one greedy hypothesis per document, then marginal scores
    const hyp = c.inps.map(function (inp) { return gen.greedy(inp, o.maxlen).ids; }), seen = {}, cands = [];
    hyp.forEach(function (h, z) { const k = h.join(','); if (seen[k] == null) { seen[k] = cands.length; cands.push({ ids: h, from: [] }); } cands[seen[k]].from.push(z); });
    cands.forEach(function (cd) {
      const per = c.inps.map(function (inp, z) {
        if (o.decode === 'fast' && cd.from.indexOf(z) < 0) return -Infinity;     // Fast Decoding: p_θ(y|x, z) ≈ 0
        const r = gen.loss(inp, cd.ids, { grad: false }); return -r.loss.nll.reduce(function (a, b) { return a + b; }, 0);
      });
      cd.logp = lse(per.map(function (v, z) { return Math.log(c.prior[z]) + v; })); cd.per = per;
    });
    cands.sort(function (a, b) { return b.logp - a.logp; });
    return { ids: cands[0].ids, docs: c.ids, prior: c.prior, cands: cands };
  };
  // FEVER-style classification: compare the marginal probability of the two label tokens (target of length one, §2.1)
  RG.Model.prototype.classify = function (x, labels, K) {
    const self = this, c = this.prepare(x, K);
    const lab = labels.map(function (l) { return RG.idx[l]; });
    const pr = lab.map(function (id) { let v = 0; c.inps.forEach(function (inp, z) { v += c.prior[z] * RG.nextDist(self.gen, inp, [])[id]; }); return v; });
    return { label: labels[argmax(pr)], p: pr, docs: c.ids, prior: c.prior };
  };

  // ---------- T5 span corruption (random_spans_noise_mask; the same code pre-trained the toy generator, _work/pretrain-gen.js) ----------
  // toks → [input tokens with sentinels, target = sentinel + span, …]; noise = share of tokens masked, mean span length 3
  RG.corrupt = function (toks, r, noise) {
    const n = toks.length, nn = Math.max(1, Math.round(n * (noise == null ? 0.15 : noise))), ns = Math.max(1, Math.round(nn / 3)), keep = n - nn;
    const parts = function (tot, k) { const cut = []; while (cut.length < k - 1) { const c = 1 + r.int(tot - 1); if (cut.indexOf(c) < 0) cut.push(c); } cut.sort(function (a, b) { return a - b; }); const p = []; let prev = 0; cut.concat([tot]).forEach(function (c) { p.push(c - prev); prev = c; }); return p; };
    const N = parts(nn, Math.min(ns, nn)), K = parts(keep, Math.min(ns, keep)), inp = [], tgt = []; let i = 0;
    for (let s = 0; s < N.length; s++) {
      for (let j = 0; j < (K[s] || 0); j++) inp.push(toks[i++]);
      inp.push(RG.SENT[s]); tgt.push(RG.SENT[s]); for (let j = 0; j < N[s]; j++) tgt.push(toks[i++]);
    }
    while (i < n) inp.push(toks[i++]);
    return [inp, tgt];
  };

  // ---------- exact match (normalize_answer, examples/rag/utils.py L181–214) ----------
  RG.norm = function (s) { return s.toLowerCase().replace(/[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/g, '').replace(/\b(a|an|the)\b/g, ' ').split(/\s+/).filter(Boolean).join(' '); };
  RG.em = function (pred, answers) { return answers.some(function (a) { return RG.norm(pred) === RG.norm(a); }) ? 1 : 0; };

  // ---------- toy tasks ----------
  RG.JEOP = {
    'job born': function (e) { return 'a ' + e.job + ' who comes from ' + e.born; },
    'job home': function (e) { return 'a ' + e.job + ' who lives in ' + e.home; },
    'home born': function (e) { return 'comes from ' + e.born + ' and lives in ' + e.home; },
    'river mayor': function (e) { return 'a town on the river ' + e.river + ' where ' + e.mayor + ' is mayor'; },
    'river region': function (e) { return 'a town on the river ' + e.river + ' in the ' + e.region; },
    'region mayor': function (e) { return 'a town in the ' + e.region + ' where ' + e.mayor + ' is mayor'; }
  };
  RG.FACTREL = { job: 1, home: 1, born: 1, river: 1, region: 1, mayor: 1 };
  // build all toy tasks from a WK.build() result
  RG.tasks = function (B, seed) {
    const r = BT.rng(seed || 22), W = B.world, T = { qa: {}, jeop: {}, fever: {} };
    ['train', 'dev', 'test'].forEach(function (sp) {
      T.qa[sp] = B[sp].map(function (q) { return { x: q.q, y: q.answers[0], answers: q.answers, rel: q.rel, title: q.title, gold: q.gold }; });
      const J = [], F = [];
      W.people.concat(W.towns).forEach(function (e) {
        if (e.split !== sp) return;
        Object.keys(RG.JEOP).forEach(function (k) {
          const rels = k.split(' '); if ((e.kind === 'person') !== (rels[0] === 'job' || rels[0] === 'home')) return;
          J.push({ x: e.name + ' ' + k, y: RG.JEOP[k](e), title: e.name, rels: rels, ent: e });
        });
        (e.kind === 'person' ? ['job', 'home', 'born'] : ['river', 'mayor']).forEach(function (rel) {
          const pool = e.kind === 'person' ? (rel === 'job' ? WK.JOBS : W.towns.map(function (t) { return t.name; })) : (rel === 'river' ? W.rivers : W.people.map(function (p) { return p.name; }));
          // dev/test: one random wording; train: every wording, each with its own wrong value (3x the claims; one per wording overfits)
          const ws = WK.FACTS[rel], wis = sp === 'train' ? ws.map(function (_, i) { return i; }) : [r.int(ws.length)];
          wis.forEach(function (wi) {
            let wrong; do { wrong = r.pick(pool); } while (wrong === e[rel]);
            [[e[rel], 'supports'], [wrong, 'refutes']].forEach(function (v) { F.push({ x: ws[wi][0].replace('{n}', e.name).replace('{a}', v[0]), y: v[1], label: true, title: e.name, rel: rel }); });
          });
        });
      });
      T.jeop[sp] = r.shuffle(J); T.fever[sp] = r.shuffle(F);
    });
    return T;
  };

  // ---------- index hot-swap (§4.5): the same world with every town's mayor moved to the next town ----------
  RG.swapWorld = function (B, seed) {
    const W = B.world, people = W.people.map(function (p) { return Object.assign({}, p); }), towns = W.towns.map(function (t) { return Object.assign({}, t); });
    towns.forEach(function (t, i) { t.mayor = W.towns[(i + 1) % W.towns.length].mayor; });
    const W2 = { people: people, towns: towns, rivers: W.rivers }, A = WK.articles(W2, seed || 21);   // same random draws: only mayor names differ
    return { world: W2, arts: A, passages: WK.passages(A) };
  };
  RG.mayorQs = function (B, B2) {
    const Q = []; B.world.towns.forEach(function (t, i) { WK.QUESTIONS.mayor.forEach(function (tpl) { Q.push({ x: tpl.replace('{n}', t.name), a: t.mayor, b: B2.world.towns[i].mayor, town: t.name, split: t.split }); }); });
    return Q;
  };

  // ---------- training ----------
  // o: {task 'qa'|'jeop'|'fever', epochs, batch, lrG, lrQ, warm, seed, steps (optional: overrides epochs)}
  RG.trainer = function (model, data, o) {
    o = Object.assign({ epochs: 10, batch: 8, lrG: 1e-3, lrQ: 1e-4, warm: 0.1, seed: 1, clip: 1 }, o || {});
    const r = BT.rng(o.seed);
    const optG = new DP.Adam([model.gen.P.list], { clip: o.clip }), qTrain = model.ret && model.ret.kind === 'dense' && !model.ret.o.frozen;
    const optQ = qTrain ? new DP.Adam([model.ret.q.P.list], { clip: o.clip }) : null;
    const per = Math.floor(data.length / o.batch), total = o.steps || per * o.epochs, warm = Math.round(total * o.warm), hist = [];
    let step = 0, order = [], k = 0;
    return {
      total: total, hist: hist, get step() { return step; },
      next: function () {
        if (step >= total) return false;
        if (k + o.batch > order.length) { order = r.shuffle(data.map(function (_, i) { return i; })); k = 0; }
        model.gen.P.zero(); if (qTrain) model.ret.q.P.zero();
        let L = 0;
        order.slice(k, k + o.batch).forEach(function (i) { const e = data[i]; L += model.example(e.x, RG.target(e.y), true, 1 / o.batch, { noEos: !!e.label }).loss / o.batch; });
        k += o.batch;
        optG.step(DP.lr(step, o.lrG, warm, total)); if (optQ) optQ.step(DP.lr(step, o.lrQ, warm, total));
        step++; hist.push(L); return true;
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
