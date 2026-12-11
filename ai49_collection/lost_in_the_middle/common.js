/* common.js: glue between the toy GPT (GP, gpt.js), Key World (KW, keyworld.js), the stored toys (toy-weights.js, window.GWT),
   the offline results (toy-results.js, window.GR) and the widgets (window.GC).
   - GC.model(name): a stored toy, cached. GC.MAIN: the toy most widgets open.
   - GC.run(m, ids): one forward pass over a prompt, the same arithmetic as gpt.js Model.forward (and _work/gptnp.py), with
     cfg.pos === 'alibi' handled as in gptnp.attn_bias: no position embeddings, and head h adds −slope_h·(i − j) to its scores.
     Returns the log-probabilities of the next token and, per layer and head, the attention of the last position.
   - GC.answer(m, prompt words): greedy decoding of the two answer tokens → {words, att}. */
(function () {
  'use strict';
  const GC = window.GC = {}, cache = {};
  GC.has = function (n) { return !!(window.GWT && window.GWT[n || GC.MAIN]); };
  GC.NAMES = window.GWT ? Object.keys(window.GWT) : [];
  GC.MAIN = GC.NAMES.indexOf('uni') >= 0 ? 'uni' : GC.NAMES[0];
  GC.info = function (n) { return window.GWT[n]; };
  GC.model = function (n) {
    n = n || GC.MAIN; if (cache[n]) return cache[n];
    const st = window.GWT && window.GWT[n]; if (!st) throw new Error('stored toy model ' + n + ' is missing');
    const m = new GP.Model(Object.assign({}, st.cfg)); GP.unpack(m, st.w); m.stored = n; return (cache[n] = m);
  };
  GC.slopes = function (A) { const s = []; for (let h = 0; h < A; h++) s.push(Math.pow(2, -8 * (h + 1) / A)); return s; };
  GC.bad = function (out, msg) { out.innerHTML = '<span style="color:var(--muted)">⚠ ' + msg + '</span>'; };

  function mv(x, W, b, r, c) { const y = new Float64Array(c); for (let i = 0; i < r; i++) { const xi = x[i], o = i * c; if (xi) for (let j = 0; j < c; j++) y[j] += xi * W[o + j]; } if (b) for (let j = 0; j < c; j++) y[j] += b[j]; return y; }
  function ln(x, g, b) { const n = x.length; let mu = 0, v = 0; for (let i = 0; i < n; i++) mu += x[i]; mu /= n; for (let i = 0; i < n; i++) v += (x[i] - mu) * (x[i] - mu); v /= n; const s = 1 / Math.sqrt(v + 1e-5), y = new Float64Array(n); for (let i = 0; i < n; i++) y[i] = (x[i] - mu) * s * g[i] + b[i]; return y; }

  GC.run = function (m, ids) {
    const c = m.cfg, H = c.H, A = c.A, dk = H / A, n = ids.length, P = function (k) { return m.p(k).v; }, alibi = c.pos === 'alibi', sl = GC.slopes(A);
    if (!alibi && n > c.P) throw new Error('prompt longer than the toy’s ' + c.P + ' positions');
    const te = P('wte'), pe = P('wpe'); let X = [];
    for (let t = 0; t < n; t++) { const x = new Float64Array(H); for (let j = 0; j < H; j++) x[j] = te[ids[t] * H + j] + (alibi ? 0 : pe[t * H + j]); X.push(x); }
    const att = [];
    for (let l = 0; l < c.L; l++) {
      const p = 'h' + l + '.', Q = [], K = [], V = [], Y = [];
      for (let t = 0; t < n; t++) { const a = ln(X[t], P(p + 'ln1.g'), P(p + 'ln1.b')); Q.push(mv(a, P(p + 'Wq'), P(p + 'bq'), H, H)); K.push(mv(a, P(p + 'Wk'), P(p + 'bk'), H, H)); V.push(mv(a, P(p + 'Wv'), P(p + 'bv'), H, H)); }
      const la = [];
      for (let t = 0; t < n; t++) {
        const o = new Float64Array(H);
        for (let hd = 0; hd < A; hd++) {
          const off = hd * dk, s = new Float64Array(t + 1); let mx = -Infinity;
          for (let i = 0; i <= t; i++) { let d = 0; for (let j = 0; j < dk; j++) d += Q[t][off + j] * K[i][off + j]; s[i] = d / Math.sqrt(dk) - (alibi ? sl[hd] * (t - i) : 0); if (s[i] > mx) mx = s[i]; }
          let z = 0; for (let i = 0; i <= t; i++) { s[i] = Math.exp(s[i] - mx); z += s[i]; }
          for (let i = 0; i <= t; i++) { s[i] /= z; for (let j = 0; j < dk; j++) o[off + j] += s[i] * V[i][off + j]; }
          if (t === n - 1) la.push(Array.from(s));
        }
        const ao = mv(o, P(p + 'Wo'), P(p + 'bo'), H, H), x1 = new Float64Array(H); for (let j = 0; j < H; j++) x1[j] = X[t][j] + ao[j];
        const u = mv(ln(x1, P(p + 'ln2.g'), P(p + 'ln2.b')), P(p + 'W1'), P(p + 'b1'), H, 4 * H); for (let j = 0; j < u.length; j++) u[j] = GP.geluF(u[j]);
        const mo = mv(u, P(p + 'W2'), P(p + 'b2'), 4 * H, H), y = new Float64Array(H); for (let j = 0; j < H; j++) y[j] = x1[j] + mo[j];
        Y.push(y);
      }
      att.push(la); X = Y;
    }
    const f = ln(X[n - 1], P('lnf.g'), P('lnf.b')), lg = new Float64Array(c.V); let mx = -Infinity;
    for (let v = 0; v < c.V; v++) { let d = 0; for (let j = 0; j < H; j++) d += f[j] * te[v * H + j]; lg[v] = d; if (d > mx) mx = d; }
    let z = 0; for (let v = 0; v < c.V; v++) z += Math.exp(lg[v] - mx); const lz = mx + Math.log(z);
    for (let v = 0; v < c.V; v++) lg[v] -= lz;
    return { lp: lg, att: att };
  };
  GC.argmax = function (a) { let b = 0; for (let i = 1; i < a.length; i++) if (a[i] > a[b]) b = i; return b; };
  GC.answer = function (m, prompt) {
    const ids = KW.ids(prompt), r1 = GC.run(m, ids), t1 = GC.argmax(r1.lp), r2 = GC.run(m, ids.concat([t1])), t2 = GC.argmax(r2.lp);
    return { words: [KW.VOCAB[t1], KW.VOCAB[t2]], p1: Math.exp(r1.lp[t1]), att: r1.att };
  };
})();
