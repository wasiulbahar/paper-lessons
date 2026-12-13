/* common.js: glue between the toy GPT (GP, gpt.js), the toy world (TW, toolworld.js), the stored toys (toy-weights.js,
   window.GWT: base models b16/b32/b64, Toolformers tf16/tf32/tf64, baselines cc16/cc32/cc64) and the widgets (window.GC).
   - GC.Dec: incremental decoding with a key/value cache, the same arithmetic as gpt.js and _work/gptnp.py with ALiBi.
   - The paper's pipeline (§2), the same rules as _work/tfm.py: GC.apiProbs (p_i), GC.sampleCall, GC.parseCall,
     GC.losses (L_i of a prefix z), GC.filter (L+, L-, the score L- - L+), GC.decode (inference with tools, top-k rule).
   Checked against numpy by _work/dectest.js. */
(function () {
  'use strict';
  const GC = window.GC = {}, cache = {}, T = window.TW;
  GC.has = function (n) { return !!(window.GWT && window.GWT[n || GC.MAIN]); };
  GC.NAMES = window.GWT ? Object.keys(window.GWT) : [];
  GC.MAIN = 'tf64'; GC.BASE = 'b64';
  GC.model = function (n) {
    n = n || GC.MAIN; if (cache[n]) return cache[n];
    const st = window.GWT && window.GWT[n]; if (!st) throw new Error('stored toy model ' + n + ' is missing');
    const m = new GP.Model(Object.assign({}, st.cfg)); GP.unpack(m, st.w); m.stored = n; return (cache[n] = m);
  };
  GC.slopes = function (A) { const s = []; for (let h = 0; h < A; h++) s.push(Math.pow(2, -8 * (h + 1) / A)); return s; };
  GC.bad = function (out, msg) { out.innerHTML = '<span style="color:var(--muted)">⚠ ' + msg + '</span>'; };

  function mv(x, W, b, r, c) { const y = new Float64Array(c); for (let i = 0; i < r; i++) { const xi = x[i], o = i * c; if (xi) for (let j = 0; j < c; j++) y[j] += xi * W[o + j]; } if (b) for (let j = 0; j < c; j++) y[j] += b[j]; return y; }
  function ln(x, g, b) { const n = x.length; let mu = 0, v = 0; for (let i = 0; i < n; i++) mu += x[i]; mu /= n; for (let i = 0; i < n; i++) v += (x[i] - mu) * (x[i] - mu); v /= n; const s = 1 / Math.sqrt(v + 1e-5), y = new Float64Array(n); for (let i = 0; i < n; i++) y[i] = (x[i] - mu) * s * g[i] + b[i]; return y; }

  GC.Dec = function (m) {
    this.m = m; const c = m.cfg; this.K = []; this.V = []; for (let l = 0; l < c.L; l++) { this.K.push([]); this.V.push([]); }
    this.sl = GC.slopes(c.A); this.n = 0; this.att = null;
  };
  /* feed one token id; returns the log-probabilities of the next token (Float64Array V). this.att: per layer, per head, the new
     position's attention over all positions so far. */
  GC.Dec.prototype.feed = function (id) {
    const m = this.m, c = m.cfg, H = c.H, A = c.A, dk = H / A, P = function (k) { return m.p(k).v; }, te = P('wte');
    let x = new Float64Array(H); for (let j = 0; j < H; j++) x[j] = te[id * H + j];
    const att = [], t = this.n;
    for (let l = 0; l < c.L; l++) {
      const p = 'h' + l + '.', a = ln(x, P(p + 'ln1.g'), P(p + 'ln1.b')), q = mv(a, P(p + 'Wq'), P(p + 'bq'), H, H);
      this.K[l].push(mv(a, P(p + 'Wk'), P(p + 'bk'), H, H)); this.V[l].push(mv(a, P(p + 'Wv'), P(p + 'bv'), H, H));
      const K = this.K[l], V = this.V[l], o = new Float64Array(H), la = [];
      for (let hd = 0; hd < A; hd++) {
        const off = hd * dk, s = new Float64Array(t + 1); let mx = -Infinity;
        for (let i = 0; i <= t; i++) { let d = 0; for (let j = 0; j < dk; j++) d += q[off + j] * K[i][off + j]; s[i] = d / Math.sqrt(dk) - this.sl[hd] * (t - i); if (s[i] > mx) mx = s[i]; }
        let z = 0; for (let i = 0; i <= t; i++) { s[i] = Math.exp(s[i] - mx); z += s[i]; }
        for (let i = 0; i <= t; i++) { s[i] /= z; for (let j = 0; j < dk; j++) o[off + j] += s[i] * V[i][off + j]; }
        la.push(s);
      }
      att.push(la);
      const ao = mv(o, P(p + 'Wo'), P(p + 'bo'), H, H), x1 = new Float64Array(H); for (let j = 0; j < H; j++) x1[j] = x[j] + ao[j];
      const u = mv(ln(x1, P(p + 'ln2.g'), P(p + 'ln2.b')), P(p + 'W1'), P(p + 'b1'), H, 4 * H); for (let j = 0; j < u.length; j++) u[j] = GP.geluF(u[j]);
      const mo = mv(u, P(p + 'W2'), P(p + 'b2'), 4 * H, H); x = new Float64Array(H); for (let j = 0; j < H; j++) x[j] = x1[j] + mo[j];
    }
    this.n++; this.att = att;
    const f = ln(x, P('lnf.g'), P('lnf.b')), lg = new Float64Array(c.V); let mx = -Infinity;
    for (let v = 0; v < c.V; v++) { let d = 0; for (let j = 0; j < H; j++) d += f[j] * te[v * H + j]; lg[v] = d; if (d > mx) mx = d; }
    let z = 0; for (let v = 0; v < c.V; v++) z += Math.exp(lg[v] - mx); const lz = mx + Math.log(z);
    for (let v = 0; v < c.V; v++) lg[v] -= lz;
    return lg;
  };
  GC.argmax = function (a) { let b = 0; for (let i = 1; i < a.length; i++) if (a[i] > a[b]) b = i; return b; };
  /* seeded random numbers (mulberry32), so a sampled run can be repeated */
  GC.rng = function (seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  GC.pick = function (lp, Tm, rand) {
    if (!Tm) return GC.argmax(lp);
    const z = []; let mx = -Infinity, s = 0; for (let i = 0; i < lp.length; i++) { z.push(lp[i] / Tm); if (z[i] > mx) mx = z[i]; }
    for (let i = 0; i < z.length; i++) { z[i] = Math.exp(z[i] - mx); s += z[i]; }
    let u = rand() * s; for (let i = 0; i < z.length; i++) { u -= z[i]; if (u <= 0) return i; } return z.length - 1;
  };
  /* the five most likely next words, for the widgets that show the model's choice */
  GC.top = function (lp, k) { const ix = Array.from(lp.keys()).sort(function (a, b) { return lp[b] - lp[a]; }).slice(0, k || 5); return ix.map(function (i) { return [T.WORDS[i], Math.exp(lp[i])]; }); };

  const ANN = ['|', 'ann', ':'];
  GC.ANN = ANN;
  /* §4.1: w_t = w~_t / sum_s w~_s with w~_t = max(0, 1 - 0.2 t): five nonzero weights */
  GC.W = (function () { const w = [1, .8, .6, .4, .2], s = 3; return w.map(function (x) { return x / s; }); })();
  /* log p of every next word of a word list: lp[t] = log p(s[t+1] | s[0..t]) */
  GC.logps = function (m, s) {
    const d = new GC.Dec(m), out = []; let lp = null;
    for (let t = 0; t < s.length; t++) { if (lp) out.push(lp[T.ID[s[t]]]); lp = d.feed(T.ID[s[t]]); }
    return out;
  };
  /* p_i = p_M('[' | P(x), x_<i) for every position i of the text x (P(x) = the toy's annotation prefix) */
  GC.apiProbs = function (m, x) {
    const d = new GC.Dec(m), a = T.ID['['], out = []; let lp;
    ANN.forEach(function (w) { lp = d.feed(T.ID[w]); });
    for (let i = 0; i < x.length; i++) { out.push(Math.exp(lp[a])); lp = d.feed(T.ID[x[i]]); }
    return out;
  };
  /* one call sampled at position i: the words after '[' through '->' or ']' (at most 7), temperature Tm */
  GC.sampleCall = function (m, x, i, Tm, rand) {
    const d = new GC.Dec(m); let lp; ANN.concat(x.slice(0, i), ['[']).forEach(function (w) { lp = d.feed(T.ID[w]); });
    const w = [];
    for (let k = 0; k < 7; k++) { const t = GC.pick(lp, Tm, rand), s = T.WORDS[t]; w.push(s); if (s === '->' || s === ']') break; lp = d.feed(t); }
    return w;
  };
  GC.parseCall = function (w) {
    if (w.length < 3 || T.TOOLS.indexOf(w[0]) < 0 || w[1] !== '(' || (w[w.length - 1] !== '->' && w[w.length - 1] !== ']')) return null;
    const body = w.slice(2, -1); if (!body.length || body[body.length - 1] !== ')') return null;
    const args = body.slice(0, -1); if (args.some(function (a) { return ['(', ')', '[', ']', '->', '|'].indexOf(a) >= 0; })) return null;
    return { tool: w[0], args: args };
  };
  /* the sequence the filter scores: '| z x' (prefix, the paper's footnote 2) or '| x_<i z x_>=i' (inline) */
  GC.seqFor = function (x, i, z, mode) { return mode === 'inline' ? ['|'].concat(x.slice(0, i), z, x.slice(i)) : ['|'].concat(z, x); };
  /* L_i(z) = -sum_{j>=i} w_{j-i} log p(x_j | z, x_<j); returns {L, terms: [{j, word, w, lp}]} */
  GC.Li = function (m, x, i, z, mode) {
    const lp = GC.logps(m, GC.seqFor(x, i, z, mode)), terms = []; let L = 0;
    for (let t = 0; t < GC.W.length && i + t < x.length; t++) { const v = lp[z.length + i + t]; terms.push({ j: i + t, word: x[i + t], w: GC.W[t], lp: v }); L -= GC.W[t] * v; }
    return { L: L, terms: terms };
  };
  /* the filter of §2 for one call at position i: L+ = L_i(e(c, r)), L_eps = L_i(eps), L_empty = L_i(e(c, eps)), L- = min,
     score = L- - L+ (null if the tool gave nothing). */
  GC.filter = function (m, doc, i, tool, args, mode) {
    const res = T.execute(tool, args, doc), x = doc.w;
    const Lp = res ? GC.Li(m, x, i, T.callWords(tool, args, res), mode) : null, Le = GC.Li(m, x, i, [], mode), Lz = GC.Li(m, x, i, T.callWords(tool, args, null, true), mode);
    const Lm = Math.min(Le.L, Lz.L);
    return { res: res, Lp: Lp, Leps: Le, Lempty: Lz, Lminus: Lm, score: Lp ? Lm - Lp.L : null };
  };
  /* inference with tools (§2 Inference, §4.2): greedy, but '[' whenever it is among the k most likely words (k = 1: plain
     greedy); at most one call; at '->' the tool runs and its result and ']' are appended. allowApi false: Toolformer (disabled).
     Returns {words, call, steps: [{word, top, forced, tool}]} */
  GC.decode = function (m, prompt, doc, o) {
    o = Object.assign({ k: 10, allowApi: true, maxnew: 6, forbid: [] }, o || {});
    const d = new GC.Dec(m), a = T.ID['['], words = [], steps = []; let lp, calls = 0, inside = false, start = 0, call = null;
    const s = prompt.slice(); s.forEach(function (w) { lp = d.feed(T.ID[w]); });
    const push = function (w, info) { s.push(w); words.push(w); steps.push(Object.assign({ word: w }, info || {})); lp = d.feed(T.ID[w]); };
    let plain = 0;
    for (let guard = 0; guard < o.maxnew + 14 && plain < o.maxnew; guard++) {
      const l = Float64Array.from(lp);
      if (!o.allowApi || calls >= 1 || inside) l[a] = -Infinity;
      if (inside) l[T.ID['|']] = -Infinity;
      const order = Array.from(l.keys()).sort(function (x, y) { return l[y] - l[x]; }), topk = order.slice(0, o.k);
      const forced = o.allowApi && calls < 1 && !inside && topk.indexOf(a) >= 0 && order[0] !== a;
      const nxt = (o.allowApi && calls < 1 && !inside && topk.indexOf(a) >= 0) ? a : order[0], w = T.WORDS[nxt];
      const top = order.slice(0, 5).map(function (ix) { return [T.WORDS[ix], Math.exp(l[ix])]; });
      if (w === '[') { push(w, { top: top, forced: forced, rankApi: order.indexOf(a) + 1 }); inside = true; start = s.length; calls++; continue; }
      if (inside && (w === '->' || w === ']')) {
        push(w, { top: top }); inside = false;
        const c = GC.parseCall(s.slice(start)), res = c && o.forbid.indexOf(c.tool) < 0 ? T.execute(c.tool, c.args, doc) : null;
        if (c) call = { tool: c.tool, args: c.args, res: res };
        if (w === '->') { (res || []).concat([']']).forEach(function (x) { push(x, { tool: true }); }); }
        continue;
      }
      if (inside && s.length - start > 8) { push(w, { top: top }); push(']', { tool: true }); inside = false; continue; }
      push(w, { top: top }); if (!inside) plain++;
    }
    return { words: words, call: call, steps: steps };
  };
  /* the first word written outside a call: the toy's answer */
  GC.answer = function (words) { let depth = 0; for (const w of words) { if (w === '[') { depth = 1; continue; } if (w === ']') { depth = 0; continue; } if (!depth && w !== '->') return w; } return null; };
})();
