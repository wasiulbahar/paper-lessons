/* exp.js: the whole toy study of lesson 19 (window.EX), run identically by the page and by node (_work/runexp.js).
   Corpus, briefs and mirrors -> five scoring runs -> reliability and format filters -> encoding -> domain-disjoint splits
   -> boosted trees (grid on val, refit on train+val) -> test metrics with a company-cluster bootstrap -> rewording test
   -> six-way attribution -> SHAP and core selection -> rarity -> agreement. All numbers it produces are toy numbers. */
(function () {
  const EX = window.EX = {}, SW = window.SW, ML = window.ML;
  EX.CFG = { seed: 19, domains: 80, perDomain: 6, discPrompts: 20, pretrainCos: 200, pretrainPosts: 3000, runs: 5, bootB: 2000, shapB: 20 };

  /* ---------- the world: companies, pretraining counts, the five tilted models, the paired corpus ---------- */
  EX.world = function (cfg, over) {
    cfg = Object.assign({}, EX.CFG, cfg || {}); over = over || {};
    const r = SW.rng(cfg.seed);
    const pre = []; for (let c = 0; c < cfg.pretrainCos; c++) { const co = SW.company(SW.rng(1000 + c), c + 1000); for (let k = 0; k < cfg.pretrainPosts / cfg.pretrainCos; k++) pre.push(SW.sampleStructure(r, co.house)); }
    const Pref = SW.countDist(pre);
    const D = SW.MODELS.map(function (m) { return SW.tilt(Pref, m, over[m.id] || over.all); });
    const prompts = [];
    for (let c = 0; c < cfg.domains; c++) {
      const co = SW.company(SW.rng(cfg.seed * 7919 + c), c);
      for (let j = 0; j < cfg.perDomain; j++) {
        const h = SW.humanPost(r, co, j), b = SW.brief(h);
        prompts.push({ id: prompts.length, domain: c, vertical: co.vertical, company: co.name, posts: [h].concat(SW.MODELS.map(function (m, k) { return SW.mirror(r, b, m, D[k]); })) });
      }
    }
    return { cfg: cfg, Pref: Pref, D: D, prompts: prompts };
  };
  /* discovery prompts (held out), then a domain-disjoint 70/15/15 split of the rest */
  EX.split = function (W) {
    const r = SW.rng(W.cfg.seed + 1), ids = W.prompts.map(function (p) { return p.id; });
    const disc = {}; for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
    ids.slice(0, W.cfg.discPrompts).forEach(function (i) { disc[i] = true; });
    const doms = []; for (let d = 0; d < W.cfg.domains; d++) doms.push(d);
    for (let i = doms.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = doms[i]; doms[i] = doms[j]; doms[j] = t; }
    const nTr = Math.round(.7 * doms.length), nVa = Math.round(.15 * doms.length), split = {};
    doms.forEach(function (d, i) { split[d] = i < nTr ? 'train' : i < nTr + nVa ? 'val' : 'test'; });
    return { disc: disc, ofDomain: split };
  };
  /* flatten to posts with labels */
  EX.posts = function (W, S) {
    const out = [];
    W.prompts.forEach(function (p) { if (S.disc[p.id]) return; p.posts.forEach(function (q, k) { out.push({ prompt: p.id, domain: p.domain, vertical: p.vertical, src: k, ai: k > 0 ? 1 : 0, split: S.ofDomain[p.domain], post: q }); }); });
    return out;
  };
  EX.scoreAll = function (rows, runs, seed, opts) { const A = []; for (let k = 0; k < runs; k++) { const r = SW.rng(seed + 101 * k); A.push(rows.map(function (x) { return SW.score(r, x.post, opts); })); } return A; };

  /* ---------- the reliability filter (before any human/AI label is used) ---------- */
  EX.reliability = function (rows, A, repN) {
    const out = {};
    SW.FEATURES.forEach(function (f) {
      const v = A[0].map(function (a) { return JSON.stringify(a[f.id]); }), cnt = {}; v.forEach(function (x) { cnt[x] = (cnt[x] || 0) + 1; });
      const top = Math.max.apply(null, Object.values(cnt)) / v.length, off = A[0].filter(function (a) { return a[f.id] === 'other'; }).length / v.length;
      const units = []; for (let i = 0; i < repN; i++) units.push(A.map(function (run) { return JSON.stringify(run[i][f.id]); }));
      const alpha = ML.kripp(units);
      out[f.id] = { top: top, off: off, alpha: alpha, reason: top >= .98 ? 'degenerate' : off > .02 ? 'off-menu' : !(alpha >= .6) ? 'unstable' : null };
    });
    return out;
  };
  /* ---------- the format filter: rescore with only the format changed; exclude if TVD > 2·noise95 + 0.05 ---------- */
  EX.formatProbe = function (rows, A, seed) {
    const r = SW.rng(seed + 7), tv = rows.filter(function (x) { return x.split !== 'test'; });
    const ai = tv.filter(function (x) { return x.ai; }).slice(0, 250), hu = tv.filter(function (x) { return !x.ai; }).slice(0, 250);
    const arms = {
      'AI, markdown stripped, title kept': ai.map(function (x) { return { s: x.post.s, text: SW.stripMarkdown(x.post.text, true) }; }),
      'AI, markdown stripped, no title': ai.map(function (x) { return { s: x.post.s, text: SW.stripMarkdown(x.post.text, false) }; }),
      'human, title added': hu.map(function (x) { return { s: x.post.s, text: SW.addTitle(x.post.text, x.post.ctx.topic) }; }) };
    const base = { 'AI, markdown stripped, title kept': ai, 'AI, markdown stripped, no title': ai, 'human, title added': hu };
    // score every sample once (all features at a time), then compare answer distributions feature by feature
    const sub = ai.concat(hu), draws = [];
    for (let d = 0; d < 20; d++) { const r1 = SW.rng(seed + 300 + d), r2 = SW.rng(seed + 600 + d); draws.push([sub.map(function (x) { return SW.score(r1, x.post); }), sub.map(function (x) { return SW.score(r2, x.post); })]); }
    const armA = {}; Object.keys(arms).forEach(function (k) { armA[k] = [base[k].map(function (x) { return SW.score(r, x.post); }), arms[k].map(function (x) { return SW.score(r, x); })]; });
    const res = {};
    SW.FEATURES.forEach(function (f) {
      const col = function (A) { return A.map(function (a) { return JSON.stringify(a[f.id]); }); };
      // noise95: the 95th percentile of the TVD between two scorings of the same unchanged posts, over 20 draws
      const tv = draws.map(function (d) { return ML.tvd(col(d[0]), col(d[1])); }).sort(function (a, b) { return a - b; });
      const n95 = tv[Math.floor(.95 * (tv.length - 1))], thr = 2 * n95 + .05, tvds = {};
      Object.keys(arms).forEach(function (k) { tvds[k] = ML.tvd(col(armA[k][0]), col(armA[k][1])); });
      res[f.id] = { noise95: n95, thr: thr, tvd: tvds, flag: Object.values(tvds).some(function (t) { return t > thr; }) };
    });
    return res;
  };

  /* ---------- word-level features: TF-IDF over unigrams and bigrams (vocabulary from training texts) ---------- */
  EX.tokens = function (t) { const w = t.toLowerCase().replace(/[^a-z0-9’'#*\- ]+/g, ' ').split(/\s+/).filter(Boolean); const o = w.slice(); for (let i = 0; i + 1 < w.length; i++) o.push(w[i] + ' ' + w[i + 1]); return o; };
  EX.tfidf = function (texts, fitMask, V) {
    V = V || 400; const df = {}; let nf = 0;
    const toks = texts.map(EX.tokens);
    toks.forEach(function (tk, i) { if (!fitMask[i]) return; nf++; new Set(tk).forEach(function (w) { df[w] = (df[w] || 0) + 1; }); });
    const vocab = Object.keys(df).sort(function (a, b) { return df[b] - df[a] || (a < b ? -1 : 1); }).slice(0, V), at = {}; vocab.forEach(function (w, j) { at[w] = j; });
    const idf = vocab.map(function (w) { return Math.log((1 + nf) / (1 + df[w])) + 1; });
    const enc = function (tk) { const row = new Float64Array(vocab.length); tk.forEach(function (w) { if (at[w] !== undefined) row[at[w]]++; }); let s = 0; for (let j = 0; j < row.length; j++) { row[j] *= idf[j]; s += row[j] * row[j]; } s = Math.sqrt(s) || 1; for (let j = 0; j < row.length; j++) row[j] /= s; return row; };
    return { X: toks.map(enc), vocab: vocab, enc: function (t) { return enc(EX.tokens(t)); } };
  };
  /* length-only: logistic regression on standardised word count (plain gradient descent) */
  EX.fitLogistic1 = function (x, y, w1) { const m = ML.mean(x), s = ML.std(x) || 1; let a = 0, b = 0; for (let it = 0; it < 500; it++) { let ga = 0, gb = 0; for (let i = 0; i < x.length; i++) { const wt = y[i] ? 1 : w1, p = ML.sig(a + b * (x[i] - m) / s); ga += wt * (p - y[i]); gb += wt * (p - y[i]) * (x[i] - m) / s; } a -= .5 * ga / x.length; b -= .5 * gb / x.length; } return function (v) { return ML.sig(a + b * (v - m) / s); }; };

  /* ---------- fit with a small grid on validation, then refit on train+val ---------- */
  EX.GRID = { trees: [30, 80], depth: [3, 5], lambda: [1, 4], spw: [1, 2.5] };   // toy-sized version of App D's grid (108 configurations there)
  EX.fitTuned = function (X, y, isTr, isVa, K) {
    let best = null;
    const Xtr = X.filter(function (_, i) { return isTr[i]; }), ytr = y.filter(function (_, i) { return isTr[i]; });
    const Xva = X.filter(function (_, i) { return isVa[i]; }), yva = y.filter(function (_, i) { return isVa[i]; });
    EX.GRID.trees.forEach(function (nt) { EX.GRID.depth.forEach(function (dp) { EX.GRID.lambda.forEach(function (lam) { (K > 2 ? [1] : EX.GRID.spw).forEach(function (spw) {
      const m = ML.fitGBDT(Xtr, ytr, { trees: nt, depth: dp, lambda: lam, spw: spw, K: K || 2 });
      const f = ML.macroF1(yva, Xva.map(function (x) { return ML.predict(m, x); }), K > 2 ? [0, 1, 2, 3, 4, 5] : [0, 1]);
      if (!best || f > best.f + 1e-12) best = { f: f, o: { trees: nt, depth: dp, lambda: lam, spw: spw, K: K || 2 } };
    }); }); }); });
    const Xtv = X.filter(function (_, i) { return isTr[i] || isVa[i]; }), ytv = y.filter(function (_, i) { return isTr[i] || isVa[i]; });
    return { model: ML.fitGBDT(Xtv, ytv, best.o), o: best.o, valF1: best.f };
  };

  /* ---------- the whole study ---------- */
  EX.run = function (cfg, log) {
    log = log || function () {}; const t0 = Date.now(), R = {};
    const W = EX.world(cfg), S = EX.split(W), rows = EX.posts(W, S), C = W.cfg;
    log('corpus ' + rows.length + ' posts');
    R.corpus = { prompts: W.prompts.length, posts: W.prompts.length * 6, disc: C.discPrompts, classPosts: rows.length,
      split: ['train', 'val', 'test'].map(function (s) { return rows.filter(function (x) { return x.split === s; }).length; }),
      splitDomains: ['train', 'val', 'test'].map(function (s) { return Object.values(S.ofDomain).filter(function (v) { return v === s; }).length; }),
      words: SW.SOURCES.map(function (_, k) { return ML.mean(rows.filter(function (x) { return x.src === k; }).map(function (x) { return x.post.text.split(/\s+/).length; })); }) };
    // scoring: five runs over every post (run 1 is "the" scoring; runs 1–5 on 60 posts give repeatability)
    const A = EX.scoreAll(rows, C.runs, C.seed);
    const rep = 60, rel = EX.reliability(rows, A, rep); R.reliability = rel;
    const fmt = EX.formatProbe(rows, A, C.seed); R.format = fmt;
    const kept = SW.FEATURES.filter(function (f) { return !rel[f.id].reason && !fmt[f.id].flag; });
    const STRUCT = kept.filter(function (f) { return !f.style; }), STYLE = kept.filter(function (f) { return f.style; });
    R.kept = kept.map(function (f) { return f.id; }); R.struct = STRUCT.map(function (f) { return f.id; }); R.style = STYLE.map(function (f) { return f.id; });
    log('kept ' + kept.length + ' features (' + STRUCT.length + ' structural, ' + STYLE.length + ' style)');
    // repeatability over kept features: alpha and pairwise exact agreement
    const units = [], pairs = []; kept.forEach(function (f) { for (let i = 0; i < rep; i++) units.push(A.map(function (run) { return f.id + ':' + JSON.stringify(run[i][f.id]); })); });
    for (let a = 0; a < C.runs; a++) for (let b = a + 1; b < C.runs; b++) { let ag = 0, t = 0; kept.forEach(function (f) { for (let i = 0; i < rep; i++) { t++; if (JSON.stringify(A[a][i][f.id]) === JSON.stringify(A[b][i][f.id])) ag++; } }); pairs.push(ag / t); }
    R.repeat = { alpha: ML.kripp(units), exact: ML.mean(pairs) };
    // encoding
    const ans = A[0], yAI = rows.map(function (x) { return x.ai; }), y6 = rows.map(function (x) { return x.src; });
    const isTr = rows.map(function (x) { return x.split === 'train'; }), isVa = rows.map(function (x) { return x.split === 'val'; }), isTe = rows.map(function (x) { return x.split === 'test'; });
    const te = rows.map(function (_, i) { return i; }).filter(function (i) { return isTe[i]; });
    const sets = { structural: STRUCT, style: STYLE, all: kept };
    const enc = {}; Object.keys(sets).forEach(function (k) { const cols = ML.columns(sets[k]); enc[k] = { cols: cols, X: ML.encode(sets[k], ans, cols) }; });
    R.columns = { structural: enc.structural.cols.length, style: enc.style.cols.length, all: enc.all.cols.length };
    const evalBin = function (m, X, idx) { const s = idx.map(function (i) { return ML.predictProba(m, X[i]); }), yt = idx.map(function (i) { return yAI[i]; }), yp = s.map(function (p) { return p >= .5 ? 1 : 0; }); return { f1: ML.macroF1(yt, yp), auprc: ML.auprc(yt, s), pred: yp, score: s }; };
    R.variants = {}; const M = {};
    Object.keys(sets).forEach(function (k) { const f = EX.fitTuned(enc[k].X, yAI, isTr, isVa, 2); M[k] = f.model; const e = evalBin(f.model, enc[k].X, te); R.variants[k] = { n: sets[k].length, cols: enc[k].cols.length, f1: e.f1, auprc: e.auprc, hp: f.o, errors: e.pred.filter(function (p, a) { return p !== yAI[te[a]]; }).length }; M[k + '_pred'] = e.pred; });
    log('variants done');
    // style vs structure: error overlap
    const errS = te.filter(function (i, a) { return M.structural_pred[a] !== yAI[i]; }), errY = te.filter(function (i, a) { return M.style_pred[a] !== yAI[i]; });
    R.overlap = { structural: errS.length, style: errY.length, both: errS.filter(function (i) { return errY.indexOf(i) >= 0; }).length, test: te.length };
    // cluster bootstrap CI of the structural headline (resampling whole companies) and of the structure–style gap
    const rb = SW.rng(C.seed + 55), yt = te.map(function (i) { return yAI[i]; }), dom = te.map(function (i) { return rows[i].domain; });
    const f1On = function (pred) { return function (ii) { return ML.macroF1(ii.map(function (q) { return yt[q]; }), ii.map(function (q) { return pred[q]; })); }; };
    R.ci = ML.clusterBoot(dom, f1On(M.structural_pred), C.bootB, rb); delete R.ci.all;
    const promptIds = te.map(function (i) { return rows[i].prompt; });
    R.ciPrompt = ML.clusterBoot(promptIds, f1On(M.structural_pred), C.bootB, SW.rng(C.seed + 56)); delete R.ciPrompt.all;
    R.gapCI = ML.clusterBoot(dom, function (ii) { return f1On(M.structural_pred)(ii) - f1On(M.style_pred)(ii); }, C.bootB, SW.rng(C.seed + 57)); delete R.gapCI.all;
    // word-level baselines
    const texts = rows.map(function (x) { return x.post.text; }), fitM = rows.map(function (_, i) { return isTr[i] || isVa[i]; });
    const TF = EX.tfidf(texts, fitM, 400);
    const tfM = EX.fitTuned(TF.X, yAI, isTr, isVa, 2); const tfE = evalBin(tfM.model, TF.X, te);
    const wc = rows.map(function (x) { return x.post.text.split(/\s+/).length; }), trv = rows.map(function (_, i) { return i; }).filter(function (i) { return fitM[i]; });
    const lenF = EX.fitLogistic1(trv.map(function (i) { return wc[i]; }), trv.map(function (i) { return yAI[i]; }), 5);
    const lenS = te.map(function (i) { return lenF(wc[i]); });
    R.baselines = { tfidf: { f1: tfE.f1, auprc: tfE.auprc, vocab: TF.vocab.length }, length: { f1: ML.macroF1(yt, lenS.map(function (p) { return p >= .5 ? 1 : 0; })), auprc: ML.auprc(yt, lenS) },
      allAI: ML.macroF1(yt, yt.map(function () { return 1; })) };
    log('baselines done');
    // rewording: every AI test post rewritten (same moves, neutral words, no tell words), rescored with a small blur, frozen models
    const rr = SW.rng(C.seed + 77), rw = te.map(function (i) { const x = rows[i]; return x.ai ? { src: x.src, ai: 1, post: SW.reword(rr, x.post) } : x; });
    const Arw = rw.map(function (x, a) { return x.post.reworded ? SW.score(SW.rng(C.seed + 900 + a), x.post, { blur: .03 }) : ans[te[a]]; });
    const evalRw = function (k, Xfn) { const Xr = Xfn(); const s = Xr.map(function (x) { return ML.predictProba(M[k], x); }), yp = s.map(function (p) { return p >= .5 ? 1 : 0; }); return { f1: ML.macroF1(yt, yp), auprc: ML.auprc(yt, s), missedAI: yp.filter(function (p, a) { return yt[a] === 1 && p === 0; }).length }; };
    R.reword = {};
    Object.keys(sets).forEach(function (k) { R.reword[k] = evalRw(k, function () { return ML.encode(sets[k], Arw, enc[k].cols); }); R.reword[k].missedBefore = M[k + '_pred'].filter(function (p, a) { return yt[a] === 1 && p === 0; }).length; });
    const tfRw = rw.map(function (x) { return TF.enc(x.post.text); }), tfS = tfRw.map(function (x) { return ML.predictProba(tfM.model, x); });
    R.reword.tfidf = { f1: ML.macroF1(yt, tfS.map(function (p) { return p >= .5 ? 1 : 0; })), auprc: ML.auprc(yt, tfS), missedAI: tfS.filter(function (p, a) { return yt[a] === 1 && p < .5; }).length };
    // attack magnitude: share of 5-word sequences surviving; share of structural answers that change
    const grams = function (t) { const w = t.toLowerCase().split(/\s+/); const g = new Set(); for (let i = 0; i + 5 <= w.length; i++) g.add(w.slice(i, i + 5).join(' ')); return g; };
    let surv = 0, nsurv = 0, ch = 0, nch = 0, chNoise = 0;
    te.forEach(function (i, a) { if (!rows[i].ai) return; const g0 = grams(rows[i].post.text), g1 = grams(rw[a].post.text); let s = 0; g0.forEach(function (g) { if (g1.has(g)) s++; }); surv += s / Math.max(1, g0.size); nsurv++;
      STRUCT.forEach(function (f) { nch++; if (JSON.stringify(Arw[a][f.id]) !== JSON.stringify(ans[i][f.id])) ch++; if (JSON.stringify(A[1][i][f.id]) !== JSON.stringify(ans[i][f.id])) chNoise++; }); });
    R.reword.surviving5 = surv / nsurv; R.reword.answerChange = ch / nch; R.reword.answerNoise = chNoise / nch;
    R.reword.perModel = [1, 2, 3, 4, 5].map(function (k) { const ii = te.map(function (_, a) { return a; }).filter(function (a) { return yt[a] === 0 || rw[a].src === k; }); const Xr = ML.encode(STRUCT, ii.map(function (a) { return Arw[a]; }), enc.structural.cols); return ML.macroF1(ii.map(function (a) { return yt[a]; }), Xr.map(function (x) { return ML.predict(M.structural, x); })); });
    log('rewording done');
    // six-way attribution on structural features
    const six = EX.fitTuned(enc.structural.X, y6, isTr, isVa, 6); M.six = six.model;
    const p6 = te.map(function (i) { return ML.predict(six.model, enc.structural.X[i]); }), y6t = te.map(function (i) { return y6[i]; });
    R.six = { acc: ML.accuracy(y6t, p6), f1: ML.macroF1(y6t, p6, [0, 1, 2, 3, 4, 5]), perClass: ML.f1PerClass(y6t, p6, [0, 1, 2, 3, 4, 5]), conf: ML.confusion(y6t, p6, 6), hp: six.o };
    log('six-way done');
    // SHAP of the structural model on a train+val sample: mean |SHAP| per column and per feature
    const tvIdx = rows.map(function (_, i) { return i; }).filter(function (i) { return fitM[i]; });
    const shapMean = function (m, idx) { const s = new Float64Array(enc.structural.cols.length); idx.forEach(function (i) { const v = ML.shap(m, enc.structural.X[i]).phi; for (let j = 0; j < s.length; j++) s[j] += Math.abs(v[j]); }); return Array.from(s, function (v) { return v / idx.length; }); };
    const samp = function (r, arr, n) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a.slice(0, n); };
    R.shap = { cols: enc.structural.cols.map(function (c) { return c.name; }), mean: shapMean(M.structural, samp(SW.rng(C.seed + 3), tvIdx, 400)) };
    // core selection, per the paper's criteria (bootstrap over prompts, permutation null, gap and spread)
    const hp = R.variants.structural.hp, boots = [], tvPrompts = Array.from(new Set(tvIdx.map(function (i) { return rows[i].prompt; })));
    const byPrompt = {}; tvIdx.forEach(function (i) { (byPrompt[rows[i].prompt] = byPrompt[rows[i].prompt] || []).push(i); });
    for (let b = 0; b < C.shapB; b++) { const rb2 = SW.rng(5000 + b), ii = []; for (let q = 0; q < tvPrompts.length; q++) byPrompt[tvPrompts[Math.floor(rb2() * tvPrompts.length)]].forEach(function (i) { ii.push(i); });
      const m = ML.fitGBDT(ii.map(function (i) { return enc.structural.X[i]; }), ii.map(function (i) { return yAI[i]; }), hp); boots.push(shapMean(m, samp(rb2, ii, 300))); }
    const nulls = []; for (let pn = 0; pn < 5; pn++) { const rp = SW.rng(7000 + pn), ysh = samp(rp, tvIdx.map(function (i) { return yAI[i]; }), tvIdx.length);
      const m = ML.fitGBDT(tvIdx.map(function (i) { return enc.structural.X[i]; }), ysh, hp); nulls.push(shapMean(m, samp(rp, tvIdx, 300))); }
    const nc = enc.structural.cols.length, q = function (arr, p) { const s = arr.slice().sort(function (a, b) { return a - b; }); const h = (s.length - 1) * p, lo = Math.floor(h); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (h - lo); };
    const meanv = [], stab = [], top = [], null95 = [], gap = [], spread = [], lean = [];
    for (let j = 0; j < nc; j++) {
      meanv.push(ML.mean(boots.map(function (b) { return b[j]; })));
      stab.push(ML.mean(boots.map(function (b) { return b[j] >= q(b, .75) ? 1 : 0; })));
      top.push(ML.mean(boots.map(function (b) { const rk = b.filter(function (v) { return v > b[j]; }).length; return rk < 10 ? 1 : 0; })));   // toy: top 10 of ~50 columns (the paper: top 25 of 840)
      null95.push(q(nulls.map(function (b) { return b[j]; }), .95));
      const col = enc.structural.cols[j], f = STRUCT.filter(function (x) { return x.id === col.f; })[0], mx = col.kind === 'ord' ? f.opts.length - 1 : 1;
      const mOf = function (k) { const v = rows.map(function (x, i) { return [x.src, enc.structural.X[i][j]]; }).filter(function (p) { return p[0] === k && !isNaN(p[1]); }).map(function (p) { return p[1] / mx; }); return ML.mean(v); };
      const hm = mOf(0), am = [1, 2, 3, 4, 5].map(mOf);
      gap.push(Math.abs(hm - ML.mean(am))); spread.push(Math.max.apply(null, am) - Math.min.apply(null, am)); lean.push(hm > ML.mean(am) ? 'human' : 'AI');
    }
    const q75 = q(meanv, .75);
    R.core = { q75: q75, rows: [] };
    for (let j = 0; j < nc; j++) R.core.rows.push({ col: enc.structural.cols[j].name, mean: meanv[j], stab: stab[j], top: top[j], null95: null95[j], gap: gap[j], spread: spread[j], lean: lean[j],
      core: meanv[j] >= q75 && stab[j] >= .55 && top[j] >= .6 && meanv[j] > null95[j] && gap[j] >= .2 && spread[j] <= .35 });
    const coreCols = R.core.rows.filter(function (r) { return r.core; }).map(function (r) { return r.col; }), coreFeat = Array.from(new Set(coreCols.map(function (c) { return c.split('__')[0]; })));
    R.core.values = coreCols; R.core.features = coreFeat;
    if (coreFeat.length) { const CF = STRUCT.filter(function (f) { return coreFeat.indexOf(f.id) >= 0; }), cc = ML.columns(CF), Xc = ML.encode(CF, ans, cc); const fc = EX.fitTuned(Xc, yAI, isTr, isVa, 2); const e = evalBin(fc.model, Xc, te); R.variants.core = { n: CF.length, cols: cc.length, f1: e.f1, auprc: e.auprc, hp: fc.o }; }
    const totalShap = R.shap.mean.reduce(function (a, b) { return a + b; }, 0); R.core.share = coreFeat.length ? enc.structural.cols.reduce(function (s, c, j) { return s + (coreFeat.indexOf(c.f) >= 0 ? R.shap.mean[j] : 0); }, 0) / totalShap : 0;
    log('core: ' + coreCols.length + ' values on ' + coreFeat.length + ' features');
    // rarity: 25-NN mean distance in the z-scored structural space, percentile against train+val
    const Z = ML.zscore(enc.structural.X), ry = ML.rarity(Z, fitM, 25), pct = ry.pct;
    const hu = rows.map(function (_, i) { return i; }).filter(function (i) { return !yAI[i]; }), ai = rows.map(function (_, i) { return i; }).filter(function (i) { return yAI[i]; });
    const P = function (idx) { return idx.map(function (i) { return pct[i]; }); };
    const byPr = {}; rows.forEach(function (x, i) { (byPr[x.prompt] = byPr[x.prompt] || []).push(i); });
    let rarest = 0, np = 0; Object.values(byPr).forEach(function (ii) { let b = ii[0]; ii.forEach(function (i) { if (pct[i] > pct[b]) b = i; }); np++; if (rows[b].src === 0) rarest++; });
    const ranked = rows.map(function (_, i) { return i; }).sort(function (a, b) { return pct[b] - pct[a]; }), tail = function (f) { const ref = P(rows.map(function (_, i) { return i; }).filter(function (i) { return fitM[i]; })).sort(function (a, b) { return a - b; }); const t = q(ref, 1 - f); const ii = rows.map(function (_, i) { return i; }).filter(function (i) { return pct[i] > t; }); return [ii.filter(function (i) { return !yAI[i]; }).length, ii.filter(function (i) { return yAI[i]; }).length]; };
    R.rarity = { human: ML.mean(P(hu)), ai: ML.mean(P(ai)), d: ML.cohenD(P(hu), P(ai)), auc: ML.auc(rows.map(function (x) { return x.ai ? 0 : 1; }), pct), rarestOfPrompt: rarest / np,
      perSource: [0, 1, 2, 3, 4, 5].map(function (k) { return ML.mean(P(rows.map(function (_, i) { return i; }).filter(function (i) { return rows[i].src === k; }))); }),
      tail1: tail(.01), tail5: tail(.05), tail10: tail(.1),
      decile: [P(hu).filter(function (v) { return v > .9; }).length / hu.length, P(ai).filter(function (v) { return v > .9; }).length / ai.length],
      hist: [0, 1, 2, 3, 4, 5].map(function (k) { const h = new Array(10).fill(0); rows.forEach(function (x, i) { if (x.src === k) h[Math.min(9, Math.floor(pct[i] * 10))]++; }); return h; }) };
    R.pct = pct.map(function (v) { return Math.round(v * 1000) / 1000; }); R.rowMeta = rows.map(function (x) { return [x.prompt, x.src, x.split === 'train' ? 0 : x.split === 'val' ? 1 : 2]; });
    log('rarity done');
    // gold annotation: two people read 12 posts; simulated as two more independent careful readers with the scorer's error rates
    const gr = SW.rng(C.seed + 33), gp = samp(gr, rows.map(function (_, i) { return i; }), 12), ha = [], hb = [], mo = [];
    gp.forEach(function (i) { const ra = SW.score(SW.rng(C.seed + 4000 + i), rows[i].post), rb3 = SW.score(SW.rng(C.seed + 8000 + i), rows[i].post);
      kept.forEach(function (f) { ha.push(JSON.stringify(ra[f.id])); hb.push(JSON.stringify(rb3[f.id])); mo.push(JSON.stringify(ans[i][f.id])); }); });
    R.gold = { items: ha.length, hh: ML.kappa(ha, hb), am: ML.kappa(ha, mo), bm: ML.kappa(hb, mo) };
    // learning curve: share of training companies kept
    R.learning = [.25, .5, .75, 1].map(function (fr) { const doms = Array.from(new Set(rows.filter(function (x) { return x.split !== 'test'; }).map(function (x) { return x.domain; }))).sort(function (a, b) { return a - b; }); const keep = {}; samp(SW.rng(C.seed + Math.round(fr * 100)), doms, Math.max(2, Math.round(fr * doms.length))).forEach(function (d) { keep[d] = true; });
      const ii = rows.map(function (_, i) { return i; }).filter(function (i) { return fitM[i] && keep[rows[i].domain]; }); const m = ML.fitGBDT(ii.map(function (i) { return enc.structural.X[i]; }), ii.map(function (i) { return yAI[i]; }), hp);
      return [fr * 100, ML.macroF1(yt, te.map(function (i) { return ML.predict(m, enc.structural.X[i]); }))]; });
    // deviation D6: the same features and settings on a random prompt split (companies may sit on both sides), 5 draws
    const leak = []; for (let d = 0; d < 5; d++) { const rl = SW.rng(C.seed + 400 + d), sp = {}; Array.from(new Set(rows.map(function (x) { return x.prompt; }))).forEach(function (p) { sp[p] = rl() < te.length / rows.length ? 'test' : 'fit'; });
      const fi = rows.map(function (_, i) { return i; }).filter(function (i) { return sp[rows[i].prompt] === 'fit'; }), ti = rows.map(function (_, i) { return i; }).filter(function (i) { return sp[rows[i].prompt] === 'test'; });
      const m = ML.fitGBDT(fi.map(function (i) { return enc.structural.X[i]; }), fi.map(function (i) { return yAI[i]; }), hp);
      leak.push(ML.macroF1(ti.map(function (i) { return yAI[i]; }), ti.map(function (i) { return ML.predict(m, enc.structural.X[i]); }))); }
    R.leak = { random: ML.mean(leak), draws: leak, disjoint: R.variants.structural.f1 };
    R.seconds = (Date.now() - t0) / 1000;
    EX.last = { W: W, S: S, rows: rows, A: A, enc: enc, M: M, kept: kept, STRUCT: STRUCT, STYLE: STYLE, TF: TF, tfM: tfM.model };
    return R;
  };
})();
