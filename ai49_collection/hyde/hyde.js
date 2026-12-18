/* hyde.js: Hypothetical Document Embeddings on Tiny Wiki (window.HY), written from the paper (§3) and texttron/hyde at commit 74101c5
   (src/hyde/hyde.py, promptor.py, generator.py; link only, the repository has no licence file).
   - The encoder f (Eq. 2–3): a toy "Contriever". Lesson 21's toy BERT, mean-pooled, trained with a contrastive loss on pairs of random
     crops of the same article (no queries, no relevance labels). f encodes documents, queries and hypothetical documents alike.
   - The instruction LM g (Eq. 4): a toy T5 (lesson 22's design) that maps an instruction token and a query to a passage. It is
     instruction-tuned on a second Tiny Wiki (same names, different facts), so on the searched corpus its facts are often wrong.
   - The HyDE vector (Eq. 6–8): the mean of f over N sampled hypothetical documents, optionally with f(q) as one more hypothesis
     (hyde.py: np.mean over [query] + hypothesis_documents). Search: inner product against every passage vector (Eq. 9).
   - Metrics: nDCG@10, MRR, mAP and Recall@k over graded-free (binary) relevance, as trec_eval computes them. */
(function (root) {
  'use strict';
  const HY = root.HY = {}, WK = root.WK, BT = root.BT, DP = root.DP, RG = root.RG, T5M = root.T5M;
  const Tape = BT.Tape, T = BT.T;

  // ---------- mean pooling (Contriever averages the last-layer token vectors) ----------
  Tape.prototype.meanRows = function (A) {
    const n = A.r, m = A.c, C = new T(1, m);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) C.v[j] += A.v[i * m + j] / n;
    this.push(function () { if (!C.g) return; const ga = A.grad(); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) ga[i * m + j] += C.g[j] / n; });
    return C;
  };
  const inp = function (toks) { const t = ['[CLS]'].concat(toks, ['[SEP]']); return { toks: t, ids: WK.ids(t), segs: t.map(function () { return 0; }) }; };
  HY.qToks = function (q) { return WK.tokenize(q); };
  HY.pToks = function (p) { return p.toks; };                                  // "title [SEP] text", as lesson 21
  // a generated document "title / text": the generator's separator becomes [SEP], so it looks like a passage to f
  HY.dToks = function (ids) { return RG.toks(ids).filter(function (t) { return t !== '<s>' && t !== '</s>'; }).map(function (t) { return t === '/' ? '[SEP]' : t; }).filter(function (t) { return WK.idx[t] != null; }); };

  // ---------- the encoder f ----------
  function Enc(model, o) { this.m = model; this.o = Object.assign({ pool: 'mean', tau: 0.05 }, o || {}); }
  HY.Enc = Enc;
  Enc.prototype.vec = function (tp, toks, ctx) {
    const X = this.m.encode(tp, inp(toks).ids, inp(toks).segs, ctx).X;
    return this.o.pool === 'mean' ? tp.meanRows(X) : tp.rowsOf(X, [0]);
  };
  Enc.prototype.embed = function (toks) { return Array.from(this.vec(new Tape(false), toks, { drop: 0 }).v); };
  // contrastive loss over a batch of pairs (InfoNCE with in-batch negatives, temperature τ): row i's positive is column i
  Enc.prototype.loss = function (pairs, o) {
    o = o || {}; const tp = new Tape(o.grad !== false), ctx = { drop: o.train ? this.m.cfg.drop : 0, r: o.r }, self = this;
    const A = tp.vstack(pairs.map(function (p) { return self.vec(tp, p[0], ctx); }));
    const B = tp.vstack(pairs.map(function (p) { return self.vec(tp, p[1], ctx); }));
    const S = tp.scale(tp.sim(A, B, 'dot'), 1 / this.o.tau), loss = tp.xent(S, pairs.map(function (_, i) { return i; }));
    let ok = 0; for (let i = 0; i < S.r; i++) { let b = 0; for (let j = 1; j < S.c; j++) if (S.v[i * S.c + j] > S.v[i * S.c + b]) b = j; if (b === i) ok++; }
    return { tp: tp, loss: loss, S: S, acc: ok / S.r };
  };

  // ---------- Contriever-style training pairs: two independent random crops of one article, with random word deletion ----------
  HY.artToks = function (a) { return WK.tokenize(a.title).concat(['[SEP]'], WK.tokenize(a.sents.map(function (s) { return s.text; }).join(' '))); };
  HY.crop = function (toks, r, o) {
    o = Object.assign({ min: 0.1, max: 0.5, del: 0.1 }, o || {});
    const n = toks.length, len = Math.max(4, Math.round(n * (o.min + (o.max - o.min) * r()))), s = r.int(Math.max(1, n - len + 1));
    const c = toks.slice(s, s + len).filter(function () { return r() >= o.del; });
    return c.length ? c : toks.slice(s, s + 1);
  };
  HY.pairs = function (arts, r, n, o) { const out = []; for (let i = 0; i < n; i++) { const a = arts[r.int(arts.length)], t = HY.artToks(a); out.push([HY.crop(t, r, o), HY.crop(t, r, o)]); } return out; };
  // batches draw distinct articles, so every in-batch negative is another article
  HY.batch = function (arts, r, n, o) { const ids = r.shuffle(arts.map(function (_, i) { return i; })).slice(0, n); return ids.map(function (i) { const t = HY.artToks(arts[i]); return [HY.crop(t, r, o), HY.crop(t, r, o)]; }); };
  HY.trainer = function (enc, arts, o) {
    o = Object.assign({ batch: 32, steps: 2000, lr: 1e-3, warm: 0.1, seed: 1, clip: 2 }, o || {});
    const r = BT.rng(o.seed), opt = new DP.Adam([enc.m.P.list], { clip: o.clip }), warm = Math.round(o.steps * o.warm), hist = []; let step = 0;
    return {
      total: o.steps, hist: hist, get step() { return step; },
      next: function () {
        if (step >= o.steps) return false;
        enc.m.P.zero(); const res = enc.loss(HY.batch(arts, r, o.batch, o.crop), { train: true, r: r });
        res.tp.backward(res.loss, 1); opt.step(DP.lr(step, o.lr, warm, o.steps)); step++; hist.push([res.loss.v[0], res.acc]); return true;
      }
    };
  };

  // ---------- supervised fine-tuning of f on question–passage pairs (the toy "Contriever-ft"), shared encoder ----------
  HY.ftTrainer = function (enc, Q, P, o) {
    o = Object.assign({ batch: 32, epochs: 20, lr: 5e-4, warm: 0.1, seed: 1, clip: 2 }, o || {});
    const r = BT.rng(o.seed), opt = new DP.Adam([enc.m.P.list], { clip: o.clip }), per = Math.floor(Q.length / o.batch), total = per * o.epochs, warm = Math.round(total * o.warm), hist = [];
    let step = 0, order = [], k = 0;
    return {
      total: total, hist: hist, get step() { return step; },
      next: function () {
        if (step >= total) return false;
        if (k + o.batch > order.length) { order = r.shuffle(Q.map(function (_, i) { return i; })); k = 0; }
        const seen = {}, pairs = [];
        order.slice(k, k + o.batch).forEach(function (i) { if (seen[Q[i].gold]) return; seen[Q[i].gold] = 1; pairs.push([HY.qToks(Q[i].q), HY.pToks(P[Q[i].gold])]); });
        k += o.batch; enc.m.P.zero(); const res = enc.loss(pairs, { train: true, r: r });
        res.tp.backward(res.loss, 1); opt.step(DP.lr(step, o.lr, warm, total)); step++; hist.push([res.loss.v[0], res.acc]); return true;
      }
    };
  };

  // ---------- the instruction LM g ----------
  // instructions: the toy has no words for "please write a passage", so each instruction is one unused generator token
  HY.INST = { qa: '<x9>', claim: '<x8>', list: '<x7>' };
  HY.INST_TEXT = { qa: 'write a passage to answer the question', claim: 'write a passage to verify the claim', list: 'write a passage about one answer to the question' };
  HY.gInput = function (task, q) { return RG.ids([HY.INST[task]].concat(WK.tokenize(q))); };
  HY.pTarget = function (p) { const k = p.toks.indexOf('[SEP]'); return RG.ids(p.toks.slice(0, k).concat(['/'], p.toks.slice(k + 1))); };
  // sample one document: temperature T, nucleus top_p (generator.py defaults: temperature 0.7, top_p 1, n 8)
  HY.sample = function (gen, inpIds, r, o) {
    o = Object.assign({ temp: 0.7, maxlen: 24 }, o || {}); const out = []; let lp = 0;
    for (let s = 0; s < o.maxlen; s++) {
      const d = RG.nextDist(gen, inpIds, out); let id;
      if (o.temp <= 0) { id = 0; for (let j = 1; j < d.length; j++) if (d[j] > d[id]) id = j; }
      else {
        let z = 0; const w = d.map(function (p) { const v = Math.pow(Math.max(p, 1e-30), 1 / o.temp); z += v; return v; });
        let u = r() * z; id = 0; while (id < w.length - 1 && (u -= w[id]) > 0) id++;
      }
      lp += Math.log(Math.max(d[id], 1e-30));
      if (id === RG.EOS) break; out.push(id);
    }
    return { ids: out, lp: lp };
  };
  // n documents, sorted by total log-probability like generator.py's parse_response
  HY.generate = function (gen, task, q, n, r, o) {
    const x = HY.gInput(task, q), D = []; for (let k = 0; k < n; k++) D.push(HY.sample(gen, x, r, o));
    return D.sort(function (a, b) { return b.lp - a.lp; });
  };
  // instruction tuning: teacher-forced cross-entropy on (instruction + query → passage)
  HY.genTrainer = function (gen, data, o) {
    o = Object.assign({ batch: 16, epochs: 10, lr: 2e-3, warm: 0.1, seed: 1, clip: 1 }, o || {});
    const r = BT.rng(o.seed), opt = new DP.Adam([gen.P.list], { clip: o.clip }), per = Math.floor(data.length / o.batch), total = o.steps || per * o.epochs, warm = Math.round(total * o.warm), hist = [];
    let step = 0, order = [], k = 0;
    return {
      total: total, hist: hist, get step() { return step; },
      next: function () {
        if (step >= total) return false;
        if (k + o.batch > order.length) { order = r.shuffle(data.map(function (_, i) { return i; })); k = 0; }
        gen.P.zero(); let L = 0;
        order.slice(k, k + o.batch).forEach(function (i) { const e = data[i], res = gen.loss(e.x, e.y, { grad: true }); res.tp.backward(res.loss, 1 / o.batch); L += res.loss.v[0] / o.batch; });   // mean token NLL per example
        k += o.batch; opt.step(DP.lr(step, o.lr, warm, total)); step++; hist.push(L); return true;
      }
    };
  };

  // ---------- query sets on a Tiny Wiki (rel: the gold passage ids) ----------
  // qa: lesson 21's reworded questions; claim: a fact stated true or false (either way the relevant passage states the fact);
  // list: "who lives in X ?" style questions with every passage that answers them relevant (like DBPedia-Entity)
  // claims are worded unlike the passages (people write claims, they do not copy them), like the questions
  HY.CLAIMS = { job: ['the job of {n} is {a} .', '{n} does work as a {a} .'], home: ['the home town of {n} is {a} .', '{n} has a home in {a} .'],
    born: ['the birthplace of {n} is {a} .', '{n} is native to {a} .'], river: ['{n} is a town on the river {a} .', 'the river of {n} is {a} .'],
    mayor: ['the leader of {n} is {a} .', '{a} is the leader of {n} .'] };
  HY.LIST = { home: ['who lives in {a} ?', 'who has a house in {a} ?'], born: ['who was born in {a} ?', 'who comes from {a} ?'], job: ['who works as a {a} ?', 'who is a {a} by trade ?'] };
  HY.querySets = function (B, splits, seed) {
    const r = BT.rng(seed || 23), W = B.world, P = B.passages, S = { qa: [], claim: [], list: [] };
    const has = function (sp) { return splits.indexOf(sp) >= 0; };
    splits.forEach(function (sp) { B[sp].forEach(function (q) { S.qa.push({ q: q.q, rel: [q.gold], answers: q.answers, title: q.title, kind: q.rel }); }); });
    B.arts.forEach(function (a, ai) {
      if (!has(a.entity.split)) return;
      a.sents.forEach(function (s) {
        if (WK.ASK.indexOf(s.rel) < 0) return;
        const gold = P.filter(function (p) { return p.art === ai && p.rels.indexOf(s.rel) >= 0; })[0].id, e = a.entity;
        const pool = s.rel === 'job' ? WK.JOBS : s.rel === 'river' ? W.rivers : s.rel === 'mayor' ? W.people.map(function (x) { return x.name; }) : W.towns.map(function (x) { return x.name; });
        let wrong; do { wrong = r.pick(pool); } while (wrong === s.ans);
        const ws = HY.CLAIMS[s.rel], wi = r.int(ws.length), truth = r() < 0.5;
        S.claim.push({ q: ws[wi].replace('{n}', e.name).replace('{a}', truth ? s.ans : wrong), rel: [gold], label: truth ? 'supports' : 'refutes', title: a.title, kind: s.rel });
      });
    });
    // list queries over the whole world (no entity split: the answers are people of every split)
    ['home', 'born'].forEach(function (k) { W.towns.forEach(function (t) { add(k, t.name); }); });
    WK.JOBS.forEach(function (j) { add('job', j); });
    function add(k, val) {
      const rel = P.filter(function (p) { const a = B.arts[p.art]; return a.entity.kind === 'person' && a.entity[k] === val && p.rels.indexOf(k) >= 0; }).map(function (p) { return p.id; });
      if (!rel.length) return; const t = HY.LIST[k][r.int(2)];
      S.list.push({ q: t.replace('{a}', val), rel: rel, title: val, kind: k });
    }
    return S;
  };
  // instruction-tuning data on a (different) Tiny Wiki: query → one relevant passage
  // instruction-tuning data from other Tiny Wikis (same names, other facts): query → one relevant passage.
  // Several worlds, so the writer cannot simply memorise one world's facts and has to follow the query's words.
  HY.WORLDS = [7, 8, 9];
  HY.instData = function (worlds, seed) {
    const D = []; (worlds || HY.WORLDS).forEach(function (w) {
      const B = WK.build(w), S = HY.querySets(B, ['train', 'dev', 'test'], (seed || 23) + w), P = B.passages, r = BT.rng((seed || 23) + w + 1);
      ['qa', 'claim', 'list'].forEach(function (task) { S[task].forEach(function (q) { const pid = q.rel[r.int(q.rel.length)]; D.push({ task: task, world: w, q: q.q, x: HY.gInput(task, q.q), y: HY.pTarget(P[pid]) }); }); });
    });
    return D;
  };

  // hand-made hypothetical documents for a QA query (no model): the true answer or a wrong one in a random fact wording.
  // They separate the two things HyDE's writer must get right: the form of a relevant passage, and its facts.
  HY.fakeDoc = function (B, q, wrong, r) {
    const e = B.arts.filter(function (a) { return a.title === q.title; })[0].entity, k = q.kind, ws = WK.FACTS[k][r.int(WK.FACTS[k].length)][0];
    const pool = k === 'job' ? WK.JOBS : k === 'river' ? B.world.rivers : k === 'mayor' ? B.world.people.map(function (x) { return x.name; }) : B.world.towns.map(function (x) { return x.name; });
    let a = e[k]; if (wrong) do { a = r.pick(pool); } while (a === e[k]);
    return WK.tokenize(e.name).concat(['[SEP]'], WK.tokenize(ws.replace('{n}', e.name).replace('{a}', a)));
  };
  HY.embedToks = function (enc, toks) { return enc.embed(toks); };

  // ---------- query vectors and search ----------
  HY.norm = function (v) { const n = Math.sqrt(BT.dot(v, v)) || 1; return v.map(function (x) { return x / n; }); };
  HY.mean = function (vs) { const m = vs[0].map(function () { return 0; }); vs.forEach(function (v) { for (let i = 0; i < m.length; i++) m[i] += v[i] / vs.length; }); return m; };
  // Eq. 7 (docs only) or Eq. 8 (docs and the query): v̂ = mean of f over the hypotheses
  HY.hydeVec = function (enc, q, docs, withQ) { const vs = docs.map(function (d) { return enc.embed(d.toks || HY.dToks(d.ids || d)); }); if (withQ) vs.push(enc.embed(HY.qToks(q))); return HY.mean(vs); };
  HY.rank = function (v, index) { const s = index.map(function (d) { return BT.dot(v, d); }), ids = s.map(function (_, i) { return i; }); ids.sort(function (a, b) { return s[b] - s[a] || a - b; }); return { ids: ids, s: s }; };

  // ---------- metrics (binary relevance; trec_eval definitions) ----------
  HY.metrics = function (ranked, rel, ks) {
    const R = {}; rel.forEach(function (id) { R[id] = 1; });
    let dcg = 0, idcg = 0, rr = 0, hits = 0, ap = 0;
    for (let i = 0; i < 10; i++) { if (R[ranked[i]]) dcg += 1 / Math.log2(i + 2); if (i < rel.length) idcg += 1 / Math.log2(i + 2); }
    for (let i = 0; i < ranked.length; i++) if (R[ranked[i]]) { hits++; ap += hits / (i + 1); if (!rr) rr = 1 / (i + 1); }
    const out = { ndcg10: dcg / idcg, mrr: rr, map: ap / rel.length };
    (ks || [1, 5, 10, 20, 50]).forEach(function (k) { let h = 0; for (let i = 0; i < k; i++) if (R[ranked[i]]) h++; out['r' + k] = h / rel.length; });
    return out;
  };
  HY.avg = function (list) { const o = {}; Object.keys(list[0]).forEach(function (k) { o[k] = list.reduce(function (s, x) { return s + x[k]; }, 0) / list.length; }); return o; };

  // ---------- 2-D view of an embedding neighbourhood (Figure 3 used t-SNE; the toy uses PCA, which is exact and repeatable) ----------
  HY.pca2 = function (V) {
    const n = V.length, d = V[0].length, mu = HY.mean(V), X = V.map(function (v) { return v.map(function (x, i) { return x - mu[i]; }); });
    const C = []; for (let i = 0; i < d; i++) { C.push(new Array(d).fill(0)); for (let j = 0; j < d; j++) for (let k = 0; k < n; k++) C[i][j] += X[k][i] * X[k][j] / n; }
    const comps = [], r = BT.rng(4);
    for (let c = 0; c < 2; c++) {
      let v = new Array(d).fill(0).map(function () { return r() - 0.5; });
      for (let it = 0; it < 200; it++) {
        let w = C.map(function (row) { return row.reduce(function (s, x, j) { return s + x * v[j]; }, 0); });
        comps.forEach(function (u) { const p = BT.dot(w, u); w = w.map(function (x, j) { return x - p * u[j]; }); });
        v = HY.norm(w);
      }
      comps.push(v);
    }
    return X.map(function (x) { return [BT.dot(x, comps[0]), BT.dot(x, comps[1])]; });
  };
})(typeof window !== 'undefined' ? window : globalThis);
