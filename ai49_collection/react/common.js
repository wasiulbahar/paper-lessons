/* common.js: glue between the toy GPT (GP, gpt.js), the toy world (AT, atlas.js), the stored toys (toy-weights.js, window.GWT),
   the offline results (toy-results.js, window.GR) and the widgets (window.GC).
   - GC.model(name): a stored toy, cached. GC.MAIN: the toy most widgets open.
   - GC.Dec: incremental decoding with a key/value cache, the same arithmetic as gpt.js and _work/gptnp.py with ALiBi
     (no position vectors; head h adds −slope_h·(i − j) to its scores). Checked against numpy by _work/dectest.js.
   - GC.Agent: the paper's loop (hotpotqa.ipynb webthink): the toy writes until an action's ']'; the environment answers with
     'O' + observation; this repeats until finish, 7 actions, or 200 tokens. Greedy, or sampled at a temperature. */
(function () {
  'use strict';
  const GC = window.GC = {}, cache = {};
  GC.has = function (n) { return !!(window.GWT && window.GWT[n || GC.MAIN]); };
  GC.NAMES = window.GWT ? Object.keys(window.GWT) : [];
  GC.MAIN = GC.NAMES.indexOf('a64') >= 0 ? 'a64' : GC.NAMES[0];
  GC.model = function (n) {
    n = n || GC.MAIN; if (cache[n]) return cache[n];
    const st = window.GWT && window.GWT[n]; if (!st) throw new Error('stored toy model ' + n + ' is missing');
    const m = new GP.Model(Object.assign({}, st.cfg)); GP.unpack(m, st.w); m.stored = n; return (cache[n] = m);
  };
  GC.slopes = function (A) { const s = []; for (let h = 0; h < A; h++) s.push(Math.pow(2, -8 * (h + 1) / A)); return s; };
  GC.bad = function (out, msg) { out.innerHTML = '<span style="color:var(--muted)">⚠ ' + msg + '</span>'; };
  GC.MAXLEN = 200;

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
  /* the 'A' that opens the current action: country A and the Action tag are the same token, so take the last 'A' followed by an action word */
  GC.astart = function (ws) { for (let i = ws.length - 2; i >= 0; i--) if (ws[i] === 'A' && /^(search|lookup|finish)$/.test(ws[i + 1])) return i; return -1; };
  GC.argmax = function (a) { let b = 0; for (let i = 1; i < a.length; i++) if (a[i] > a[b]) b = i; return b; };
  /* seeded random numbers (mulberry32), so a sampled run can be repeated */
  GC.rng = function (seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  /* one episode. opts: {T (temperature, 0 = greedy), seed, W (world, default GR.world), prefix (extra written words after the
     question)}. .next() advances one model token (or one observation) and returns the new item {w, k: 'm'|'o', p}; .done. */
  GC.Agent = function (m, q, style, opts) {
    opts = opts || {}; this.m = m; this.W = opts.W || AT.W(); this.T = opts.T || 0; this.rand = GC.rng(opts.seed || 1);
    this.env = new AT.Env(this.W); this.dec = new GC.Dec(m); this.q = q; this.style = style;
    this.items = []; this.done = false; this.end = null; this.line = 'Q';
    const start = ['|', style].concat(AT.qwords(q)), pre = opts.prefix || [];
    start.forEach(function (w) { this.items.push({ w: w, k: 'q' }); }, this);
    pre.forEach(function (w) { this.items.push({ w: w, k: 'e' }); }, this);
    const all = start.concat(pre); let lp = null;
    all.forEach(function (w) { lp = this.dec.feed(AT.ID[w]); if (w === 'Q' || w === 'T' || w === 'A' || w === 'O') this.line = w; }, this);
    this.lp = lp;
  };
  GC.Agent.prototype.next = function () {
    if (this.done) return null;
    const lp = this.lp; let t;
    if (!this.T) t = GC.argmax(lp);
    else { const z = []; let mx = -Infinity, s = 0; for (let i = 0; i < lp.length; i++) { z.push(lp[i] / this.T); if (z[i] > mx) mx = z[i]; } for (let i = 0; i < z.length; i++) { z[i] = Math.exp(z[i] - mx); s += z[i]; } let u = this.rand() * s; t = z.length - 1; for (let i = 0; i < z.length; i++) { u -= z[i]; if (u <= 0) { t = i; break; } } }
    const w = AT.VOCAB[t], it = { w: w, k: 'm', p: Math.exp(lp[t]) }; this.items.push(it);
    if (w === 'Q' || w === 'T' || w === 'A' || w === 'O') this.line = w;
    let feed = [w];
    if (w === ']' && this.line === 'A') {
      const ws = this.items.map(function (x) { return x.w; }), k = GC.astart(ws), o = this.env.step(ws.slice(k + 1));
      if (this.env.answer !== null) { this.done = true; this.end = 'finish'; }
      else if (this.env.steps >= AT.MAXSTEP) { this.done = true; this.end = 'steps'; }
      else if (o.length) { const ob = ['O'].concat(o); ob.forEach(function (x) { this.items.push({ w: x, k: 'o' }); }, this); feed = feed.concat(ob); this.line = 'O'; }
    }
    if (!this.done && this.items.length >= GC.MAXLEN) { this.done = true; this.end = 'length'; }
    if (!this.done) feed.forEach(function (x) { this.lp = this.dec.feed(AT.ID[x]); }, this);
    return it;
  };
  GC.Agent.prototype.run = function () { while (!this.done) this.next(); return this; };
  GC.Agent.prototype.answer = function () { return this.env.answer; };
  GC.Agent.prototype.right = function () { return this.env.answer !== null && this.env.answer === AT.gold(this.W, this.q); };
  GC.Agent.prototype.words = function () { return this.items.map(function (x) { return x.w; }); };
})();
