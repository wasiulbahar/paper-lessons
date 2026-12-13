/* ml.js: the learning and statistics of lesson 19 (window.ML), written from the published algorithms:
   gradient-boosted trees as in XGBoost (Chen & Guestrin 2016: second-order gain, λ, learned direction for missing values,
   softmax for several classes), TreeSHAP (Lundberg et al. 2018/2020, path-dependent), macro-F1, average precision (AUPRC),
   ROC AUC, Cohen's kappa, Krippendorff's nominal alpha, k-nearest-neighbour rarity, Cohen's d, total variation distance,
   and the cluster bootstrap. Checked against scikit-learn, xgboost, shap and krippendorff by _work/parity.py. */
(function () {
  const ML = window.ML = {};
  const sig = function (z) { return 1 / (1 + Math.exp(-z)); };
  ML.sig = sig;

  /* ---------- encoding: answers to numbers (one-hot, multi-hot, ordinal position, NaN for missing) ---------- */
  ML.columns = function (features) {
    const cols = [];
    features.forEach(function (f) {
      if (f.type === 'ord') cols.push({ f: f.id, name: f.id + '__ord', kind: 'ord' });
      else f.opts.forEach(function (o) { cols.push({ f: f.id, name: f.id + '__' + o, kind: f.type === 'multi' ? 'multi' : 'onehot', v: o }); });
    });
    return cols;
  };
  ML.encode = function (features, answers, cols) {
    const byF = {}; features.forEach(function (f) { byF[f.id] = f; });
    return answers.map(function (a) {
      const row = new Float64Array(cols.length);
      cols.forEach(function (c, j) {
        const v = a[c.f], f = byF[c.f];
        if (v == null || v === 'other') { row[j] = NaN; return; }
        if (c.kind === 'ord') row[j] = f.opts.indexOf(v);
        else if (c.kind === 'multi') row[j] = v.indexOf(c.v) >= 0 ? 1 : 0;
        else row[j] = v === c.v ? 1 : 0;
      });
      return row;
    });
  };

  /* ---------- boosted trees ---------- */
  /* X: array of rows (Float64Array, NaN allowed); y: 0/1 (binary) or 0..K-1 (multi). o: {trees, depth, eta, lambda, mcw, spw, K} */
  ML.fitGBDT = function (X, y, o) {
    o = Object.assign({ trees: 60, depth: 4, eta: .3, lambda: 1, mcw: 1, spw: 1, K: 2, gamma: 0 }, o || {});
    const n = X.length, p = X[0].length, K = o.K > 2 ? o.K : 1;
    const order = []; // per column: indices of non-missing rows sorted by value
    for (let j = 0; j < p; j++) { const idx = []; for (let i = 0; i < n; i++) if (!isNaN(X[i][j])) idx.push(i); idx.sort(function (a, b) { return X[a][j] - X[b][j]; }); order.push(idx); }
    const F = []; for (let k = 0; k < K; k++) F.push(new Float64Array(n));
    const model = { K: K, trees: [], base: 0, o: o, p: p };
    const g = new Float64Array(n), h = new Float64Array(n);
    for (let t = 0; t < o.trees; t++) {
      let P = null;
      if (K > 1) { P = []; for (let i = 0; i < n; i++) { let mx = -Infinity; for (let k = 0; k < K; k++) mx = Math.max(mx, F[k][i]); let s = 0; const e = []; for (let k = 0; k < K; k++) { e.push(Math.exp(F[k][i] - mx)); s += e[k]; } P.push(e.map(function (x) { return x / s; })); } }
      for (let k = 0; k < K; k++) {
        for (let i = 0; i < n; i++) {
          if (K === 1) { const pr = sig(F[0][i]), w = y[i] === 1 ? o.spw : 1; g[i] = (pr - y[i]) * w; h[i] = Math.max(pr * (1 - pr), 1e-16) * w; }
          else { const pr = P[i][k]; g[i] = pr - (y[i] === k ? 1 : 0); h[i] = Math.max(2 * pr * (1 - pr), 1e-16); }
        }
        const tree = ML.buildTree(X, g, h, order, o);
        for (let i = 0; i < n; i++) F[k][i] += ML.treeValue(tree, X[i]);
        model.trees.push({ k: k, tree: tree });
      }
    }
    return model;
  };
  /* one tree, grown level by level; exact greedy split search over sorted values, both directions for missing values */
  ML.buildTree = function (X, g, h, order, o) {
    const n = X.length, p = X[0].length, node = new Int32Array(n);
    const T = { feat: [-1], thr: [0], left: [-1], right: [-1], dleft: [true], value: [0], cover: [0], gain: [0] };
    let G0 = 0, H0 = 0; for (let i = 0; i < n; i++) { G0 += g[i]; H0 += h[i]; }
    const sumG = [G0], sumH = [H0]; let level = [0];
    const score = function (G, H) { return G * G / (H + o.lambda); };
    for (let d = 0; d < o.depth && level.length; d++) {
      const best = {}; level.forEach(function (nd) { best[nd] = { gain: 0, j: -1 }; });
      const isLv = new Int8Array(T.feat.length); level.forEach(function (nd) { isLv[nd] = 1; });
      for (let j = 0; j < p; j++) {
        const GL = {}, HL = {}, last = {}, Gnm = {}, Hnm = {};
        const idx = order[j];
        for (let a = 0; a < idx.length; a++) { const i = idx[a], nd = node[i]; if (!isLv[nd]) continue; Gnm[nd] = (Gnm[nd] || 0) + g[i]; Hnm[nd] = (Hnm[nd] || 0) + h[i]; }
        for (let a = 0; a < idx.length; a++) {
          const i = idx[a], nd = node[i]; if (!isLv[nd]) continue;
          const x = X[i][j];
          if (last[nd] !== undefined && x > last[nd].x) { // candidate split between last value and x
            const gl = GL[nd], hl = HL[nd], G = sumG[nd], H = sumH[nd], gm = G - Gnm[nd], hm = H - Hnm[nd];
            const opts = [[gl, hl, true], [gl + gm, hl + hm, false]]; // missing right / missing left (dleft = missing goes left)
            for (let q = 1; q >= 0; q--) {   // missing-left first: on a tie (e.g. no missing values here) xgboost's default is left
              const gL = opts[q][0], hL = opts[q][1], gR = G - gL, hR = H - hL;
              if (hL < o.mcw || hR < o.mcw) continue;
              const gain = .5 * (score(gL, hL) + score(gR, hR) - score(G, H)) - o.gamma;
              if (gain > best[nd].gain + 1e-12) best[nd] = { gain: gain, j: j, thr: (last[nd].x + x) / 2, dleft: q === 1 };
            }
          }
          GL[nd] = (GL[nd] || 0) + g[i]; HL[nd] = (HL[nd] || 0) + h[i]; last[nd] = { x: x };
        }
        // one more candidate, as xgboost's exact method has: every present value left, the missing ones right
        Object.keys(last).forEach(function (k) {
          const nd = +k, G = sumG[nd], H = sumH[nd], hL = Hnm[nd], hR = H - hL; if (hL < o.mcw || hR < o.mcw || hR < 1e-12) return;
          const gL = Gnm[nd], gain = .5 * (score(gL, hL) + score(G - gL, hR) - score(G, H)) - o.gamma;
          if (gain > best[nd].gain + 1e-12) best[nd] = { gain: gain, j: j, thr: last[nd].x + Math.max(1e-6, Math.abs(last[nd].x) * 1e-6), dleft: false };
        });
      }
      const next = [];
      level.forEach(function (nd) {
        const b = best[nd]; if (b.j < 0) return;
        const L = T.feat.length, Rr = L + 1;
        T.feat[nd] = b.j; T.thr[nd] = b.thr; T.dleft[nd] = b.dleft; T.left[nd] = L; T.right[nd] = Rr; T.gain[nd] = b.gain;
        [L, Rr].forEach(function () { T.feat.push(-1); T.thr.push(0); T.left.push(-1); T.right.push(-1); T.dleft.push(true); T.value.push(0); T.cover.push(0); T.gain.push(0); sumG.push(0); sumH.push(0); });
        next.push(L, Rr);
      });
      if (!next.length) break;
      for (let i = 0; i < n; i++) {
        const nd = node[i]; if (!isLv[nd] || T.feat[nd] < 0) continue;
        const x = X[i][T.feat[nd]], c = isNaN(x) ? (T.dleft[nd] ? T.left[nd] : T.right[nd]) : x < T.thr[nd] ? T.left[nd] : T.right[nd];
        node[i] = c; sumG[c] += g[i]; sumH[c] += h[i];
      }
      level = next;
    }
    for (let nd = 0; nd < T.feat.length; nd++) { T.cover[nd] = sumH[nd]; if (T.feat[nd] < 0) T.value[nd] = -o.eta * sumG[nd] / (sumH[nd] + o.lambda); }
    return T;
  };
  ML.leaf = function (T, x) { let nd = 0; while (T.feat[nd] >= 0) { const v = x[T.feat[nd]]; nd = isNaN(v) ? (T.dleft[nd] ? T.left[nd] : T.right[nd]) : v < T.thr[nd] ? T.left[nd] : T.right[nd]; } return nd; };
  ML.treeValue = function (T, x) { return T.value[ML.leaf(T, x)]; };
  ML.margin = function (m, x) { const F = new Float64Array(m.K); m.trees.forEach(function (t) { F[t.k] += ML.treeValue(t.tree, x); }); return F; };
  ML.predictProba = function (m, x) {
    const F = ML.margin(m, x);
    if (m.K === 1) return sig(F[0]);
    const mx = Math.max.apply(null, F), e = Array.from(F, function (v) { return Math.exp(v - mx); }), s = e.reduce(function (a, b) { return a + b; }, 0); return e.map(function (v) { return v / s; });
  };
  ML.predict = function (m, x) { const p = ML.predictProba(m, x); return m.K === 1 ? (p >= .5 ? 1 : 0) : p.indexOf(Math.max.apply(null, p)); };

  /* ---------- TreeSHAP, path-dependent (the algorithm of the shap library's TreeExplainer) ---------- */
  function extend(P, d, pz, po, pi) {
    P[d] = { f: pi, z: pz, o: po, w: d === 0 ? 1 : 0 };
    for (let i = d - 1; i >= 0; i--) { P[i + 1].w += po * P[i].w * (i + 1) / (d + 1); P[i].w = pz * P[i].w * (d - i) / (d + 1); }
  }
  function unwind(P, d, pi) {
    const o = P[pi].o, z = P[pi].z; let next = P[d].w;
    for (let i = d - 1; i >= 0; i--) {
      if (o !== 0) { const t = P[i].w; P[i].w = next * (d + 1) / ((i + 1) * o); next = t - P[i].w * z * (d - i) / (d + 1); }
      else P[i].w = P[i].w * (d + 1) / (z * (d - i));
    }
    for (let i = pi; i < d; i++) { P[i].f = P[i + 1].f; P[i].z = P[i + 1].z; P[i].o = P[i + 1].o; }
  }
  function unwoundSum(P, d, pi) {
    const o = P[pi].o, z = P[pi].z; let next = P[d].w, total = 0;
    if (o !== 0) for (let i = d - 1; i >= 0; i--) { const t = next / ((i + 1) * o); total += t; next = P[i].w - t * z * (d - i); }
    else for (let i = d - 1; i >= 0; i--) total += P[i].w / (z * (d - i));
    return total * (d + 1);
  }
  function recurse(T, x, phi, nd, Pin, d, pz, po, pi) {
    const P = Pin.slice(0, d).map(function (e) { return { f: e.f, z: e.z, o: e.o, w: e.w }; });
    extend(P, d, pz, po, pi);
    if (T.feat[nd] < 0) { for (let i = 1; i <= d; i++) { const w = unwoundSum(P, d, i); phi[P[i].f] += w * (P[i].o - P[i].z) * T.value[nd]; } return; }
    const j = T.feat[nd], v = x[j];
    const hot = isNaN(v) ? (T.dleft[nd] ? T.left[nd] : T.right[nd]) : v < T.thr[nd] ? T.left[nd] : T.right[nd], cold = hot === T.left[nd] ? T.right[nd] : T.left[nd];
    const w = T.cover[nd]; let iz = 1, io = 1, k = 0;
    for (; k <= d; k++) if (P[k].f === j) break;
    if (k !== d + 1) { iz = P[k].z; io = P[k].o; unwind(P, d, k); d -= 1; }
    recurse(T, x, phi, hot, P, d + 1, T.cover[hot] / w * iz, io, j);
    recurse(T, x, phi, cold, P, d + 1, T.cover[cold] / w * iz, 0, j);
  }
  ML.treeExpect = function (T) { let s = 0; for (let nd = 0; nd < T.feat.length; nd++) if (T.feat[nd] < 0) s += T.value[nd] * T.cover[nd]; return s / T.cover[0]; };
  /* SHAP values of one row for class k (margin scale); returns {phi, base} with base + Σ phi = margin */
  ML.shap = function (m, x, k) {
    k = k || 0; const phi = new Float64Array(m.p); let base = 0;
    m.trees.forEach(function (t) { if (t.k !== k) return; base += ML.treeExpect(t.tree); recurse(t.tree, x, phi, 0, [], 0, 1, 1, -1); });
    return { phi: phi, base: base };
  };

  /* ---------- metrics ---------- */
  ML.f1PerClass = function (y, yp, labels) {
    return labels.map(function (c) { let tp = 0, fp = 0, fn = 0; for (let i = 0; i < y.length; i++) { if (yp[i] === c && y[i] === c) tp++; else if (yp[i] === c) fp++; else if (y[i] === c) fn++; } return tp === 0 ? 0 : 2 * tp / (2 * tp + fp + fn); });
  };
  ML.macroF1 = function (y, yp, labels) { labels = labels || [0, 1]; const f = ML.f1PerClass(y, yp, labels); return f.reduce(function (a, b) { return a + b; }, 0) / f.length; };
  ML.accuracy = function (y, yp) { let c = 0; for (let i = 0; i < y.length; i++) if (y[i] === yp[i]) c++; return c / y.length; };
  ML.confusion = function (y, yp, K) { const M = []; for (let a = 0; a < K; a++) M.push(new Array(K).fill(0)); for (let i = 0; i < y.length; i++) M[y[i]][yp[i]]++; return M; };
  /* average precision (area under the precision-recall curve), with tied scores grouped, as scikit-learn computes it */
  ML.auprc = function (y, s) {
    const idx = y.map(function (_, i) { return i; }).sort(function (a, b) { return s[b] - s[a]; });
    const P = y.reduce(function (a, b) { return a + b; }, 0); let tp = 0, fp = 0, ap = 0, prevR = 0;
    for (let a = 0; a < idx.length; a++) {
      const i = idx[a]; if (y[i] === 1) tp++; else fp++;
      if (a === idx.length - 1 || s[idx[a + 1]] !== s[i]) { const R = tp / P, Pr = tp / (tp + fp); ap += (R - prevR) * Pr; prevR = R; }
    }
    return ap;
  };
  /* ROC AUC = P(score of a random positive > score of a random negative), ties count half */
  ML.auc = function (y, s) {
    const idx = y.map(function (_, i) { return i; }).sort(function (a, b) { return s[a] - s[b]; });
    let rank = 0, sumPos = 0, nPos = 0, a = 0;
    while (a < idx.length) { let b = a; while (b + 1 < idx.length && s[idx[b + 1]] === s[idx[a]]) b++; const r = (a + b) / 2 + 1; for (let q = a; q <= b; q++) if (y[idx[q]] === 1) { sumPos += r; nPos++; } a = b + 1; }
    const nNeg = y.length - nPos; return (sumPos - nPos * (nPos + 1) / 2) / (nPos * nNeg);
  };
  /* Cohen's kappa between two label lists */
  ML.kappa = function (a, b) {
    const cats = Array.from(new Set(a.concat(b))), n = a.length; let po = 0; const ca = {}, cb = {};
    for (let i = 0; i < n; i++) { if (a[i] === b[i]) po++; ca[a[i]] = (ca[a[i]] || 0) + 1; cb[b[i]] = (cb[b[i]] || 0) + 1; }
    po /= n; let pe = 0; cats.forEach(function (c) { pe += (ca[c] || 0) / n * (cb[c] || 0) / n; });
    return pe === 1 ? 1 : (po - pe) / (1 - pe);
  };
  /* Krippendorff's alpha, nominal, from units = arrays of the values coders gave (as study_b/r5_qa.py computes it) */
  ML.kripp = function (units) {
    const co = {}, marg = {}; let n = 0;
    units.forEach(function (vs) { const m = vs.length; if (m < 2) return; for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) if (i !== j) { const k = vs[i] + '\u0001' + vs[j]; co[k] = (co[k] || 0) + 1 / (m - 1); } });
    Object.keys(co).forEach(function (k) { const a = k.split('\u0001')[0]; marg[a] = (marg[a] || 0) + co[k]; n += co[k]; });
    let dO = 0; Object.keys(co).forEach(function (k) { const ab = k.split('\u0001'); if (ab[0] !== ab[1]) dO += co[k]; }); dO /= n;
    let dE = 1; Object.keys(marg).forEach(function (c) { dE -= Math.pow(marg[c] / n, 2); });
    return 1 - dO / dE;
  };
  /* total variation distance between two answer lists (half the L1 distance of their distributions) */
  ML.tvd = function (a, b) {
    const ca = {}, cb = {}; a.forEach(function (v) { ca[v] = (ca[v] || 0) + 1 / a.length; }); b.forEach(function (v) { cb[v] = (cb[v] || 0) + 1 / b.length; });
    const keys = new Set(Object.keys(ca).concat(Object.keys(cb))); let s = 0; keys.forEach(function (k) { s += Math.abs((ca[k] || 0) - (cb[k] || 0)); }); return s / 2;
  };

  /* ---------- rarity: mean distance to the k nearest reference neighbours, as a percentile of the reference ---------- */
  ML.zscore = function (X) {
    const p = X[0].length, n = X.length, mu = new Float64Array(p), sd = new Float64Array(p);
    const Z = X.map(function (r) { return Float64Array.from(r, function (v) { return isNaN(v) ? 0 : v; }); });
    for (let j = 0; j < p; j++) { let s = 0; for (let i = 0; i < n; i++) s += Z[i][j]; mu[j] = s / n; let v = 0; for (let i = 0; i < n; i++) v += (Z[i][j] - mu[j]) * (Z[i][j] - mu[j]); sd[j] = Math.sqrt(v / n) || 1; }
    Z.forEach(function (r) { for (let j = 0; j < p; j++) r[j] = (r[j] - mu[j]) / sd[j]; });
    return Z;
  };
  ML.rarity = function (Z, isRef, k) {
    k = k || 25; const ref = []; for (let i = 0; i < Z.length; i++) if (isRef[i]) ref.push(i);
    const md = new Float64Array(Z.length), p = Z[0].length;
    for (let i = 0; i < Z.length; i++) {
      const d = [];
      for (let a = 0; a < ref.length; a++) { const r = ref[a]; if (r === i) continue; let s = 0; for (let j = 0; j < p; j++) { const q = Z[i][j] - Z[r][j]; s += q * q; } d.push(Math.sqrt(s)); }
      d.sort(function (x, y) { return x - y; }); let s = 0; for (let a = 0; a < k; a++) s += d[a]; md[i] = s / k;
    }
    const rs = ref.map(function (i) { return md[i]; }).sort(function (a, b) { return a - b; });
    const pct = Array.from(md, function (v) { let lo = 0, hi = rs.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (rs[mid] <= v) lo = mid + 1; else hi = mid; } return lo / rs.length; });
    return { meanDist: md, pct: pct };
  };
  ML.mean = function (a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; };
  ML.std = function (a) { const m = ML.mean(a); return Math.sqrt(a.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0) / a.length); };
  /* Cohen's d with the unweighted root-mean-square of the two SDs (the paper's App F convention) */
  ML.cohenD = function (a, b) { return (ML.mean(a) - ML.mean(b)) / Math.sqrt((Math.pow(ML.std(a), 2) + Math.pow(ML.std(b), 2)) / 2); };

  /* ---------- cluster bootstrap: resample whole clusters (companies) with replacement ---------- */
  ML.clusterBoot = function (clusters, stat, B, rand) {
    const by = {}; clusters.forEach(function (c, i) { (by[c] = by[c] || []).push(i); });
    const U = Object.keys(by), out = [];
    for (let b = 0; b < B; b++) { const ii = []; for (let u = 0; u < U.length; u++) { const c = U[Math.floor(rand() * U.length)]; by[c].forEach(function (i) { ii.push(i); }); } out.push(stat(ii)); }
    out.sort(function (a, b) { return a - b; });
    const q = function (p) { const h = (out.length - 1) * p, lo = Math.floor(h); return out[lo] + (out[Math.min(lo + 1, out.length - 1)] - out[lo]) * (h - lo); };
    return { lo: q(.025), hi: q(.975), all: out };
  };
})();
