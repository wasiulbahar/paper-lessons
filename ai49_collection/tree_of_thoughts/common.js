/* common.js: glue between the toy GPT (GP, gpt.js), the game rules and language (T24, toy24.js), the stored toys
   (toy-weights.js, window.GWT), the offline results (toy-results.js, window.GR) and the widgets (window.GC).
   - GC.model(name): a stored toy, cached. GC.MAIN: the toy most widgets open (m64); GC.SMALL: s32.
   - GC.Dec: incremental decoding with a key/value cache, the same arithmetic as gpt.js and _work/gptnp.py with ALiBi
     (no position vectors; head h adds −slope_h·(i − j) to its scores). Checked against numpy by _work/dectest.js.
   - GC.gen: write after a prompt until END. GC.values: the value prompt sampled n times, scored with the paper's
     value_map. GC.BFS: ToT-BFS one step at a time (Algorithm 1; methods/bfs.py). GC.DFS: ToT-DFS (Algorithm 2). Same rules
     as _work/tot.py. */
(function () {
  'use strict';
  const GC = window.GC = {}, cache = {}, T = window.T24;
  GC.has = function (n) { return !!(window.GWT && window.GWT[n || GC.MAIN]); };
  GC.NAMES = window.GWT ? Object.keys(window.GWT) : [];
  GC.MAIN = GC.NAMES.indexOf('m64') >= 0 ? 'm64' : GC.NAMES[0];
  GC.SMALL = 's32';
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
  /* write after the prompt words until END or maxnew words; returns {w: words, p: probability of each, n: words written} */
  GC.gen = function (m, prompt, Tm, rand, maxnew) {
    const d = new GC.Dec(m); let lp; prompt.forEach(function (w) { lp = d.feed(T.ID[w]); });
    const w = [], p = []; maxnew = maxnew || 100;
    for (let k = 0; k < maxnew; k++) { const t = GC.pick(lp, Tm, rand); w.push(T.WORDS[t]); p.push(Math.exp(lp[t])); if (T.WORDS[t] === 'END') break; lp = d.feed(t); }
    GC.count += w.length; return { w: w, p: p };
  };
  GC.count = 0;   // words written by GC.gen since the last reset (the cost widget reads it)
  GC.VMAP = { sure: 20, likely: 1, impossible: 0.001 };   // tasks/game24.py value_outputs_unwrap
  /* value prompt n times (get_value); cache keyed by the numbers, as value_cache is keyed by the prompt */
  GC.value = function (m, nums, n, Tm, rand, vc) {
    const k = T.key(nums); if (vc && k in vc) return vc[k];
    const said = []; for (let i = 0; i < n; i++) said.push(GC.gen(m, T.prompt('value', nums), Tm, rand, 2).w[0]);
    const v = { v: said.reduce(function (s, x) { return s + (GC.VMAP[x] || 0); }, 0), said: said };
    if (vc) vc[k] = v; return v;
  };
  GC.propose = function (m, nums, Tm, rand) {
    const g = GC.gen(m, T.prompt('propose', nums), Tm, rand, 100);
    return { w: g.w, steps: T.splitSteps(g.w).map(T.parse).filter(function (s) { return s; }) };
  };
  /* ToT-BFS. opts: {b, n (value samples), T, seed, gen: model, ev: model | 'oracle' | 'random'}. .step() runs one of the
     3 thought steps and returns its record {cand: [{steps, v, said, keep}], kept}. .ys: kept states; .nodes: states valued. */
  GC.BFS = function (game, opts) {
    this.game = game.slice(); this.o = Object.assign({ b: 5, n: 3, T: 0.7, seed: 1 }, opts || {}); this.rand = GC.rng(this.o.seed);
    this.ys = [[]]; this.t = 0; this.nodes = 0; this.log = []; this.vc = {}; this.done = false; this.words = 0;
  };
  GC.BFS.prototype.step = function () {
    if (this.done) return null;
    const o = this.o, self = this, cand = [];
    this.ys.forEach(function (y, pi) {
      const nums = y.length ? y[y.length - 1].left : self.game, pr = GC.propose(o.gen, nums, o.T, self.rand); self.words += pr.w.length;
      pr.steps.forEach(function (s) { cand.push({ steps: y.concat([s]), parent: pi }); });
    });
    const seen = {};
    cand.forEach(function (c) {
      const last = c.steps[c.steps.length - 1];
      if (o.ev === 'oracle') { c.v = T.solv(last.left) ? o.n * 20 : o.n * 0.001; c.said = []; }
      else if (o.ev === 'random') { c.v = self.rand(); c.said = []; }
      else { const v = GC.value(o.ev || o.gen, last.left, o.n, o.T, self.rand, self.vc); c.v = v.v; c.said = v.said; }
      const k = c.steps.map(function (s) { return T.stepWords(s).join(' '); }).join(';');
      if (seen[k]) { c.v = 0; c.dup = true; } seen[k] = 1;    // get_values: a repeated candidate scores 0
    });
    this.nodes += cand.length;
    const order = cand.map(function (_, i) { return i; }).sort(function (a, b) { return cand[b].v - cand[a].v || a - b; }).slice(0, o.b);
    order.forEach(function (i, r) { cand[i].keep = r + 1; });
    this.ys = order.map(function (i) { return cand[i].steps; });
    const rec = { cand: cand, kept: order }; this.log.push(rec); this.t++;
    if (this.t >= 3 || !this.ys.length) this.done = true;
    return rec;
  };
  GC.BFS.prototype.run = function () { while (!this.done) this.step(); return this; };
  GC.BFS.prototype.ok = function () { return this.ys.length > 0 && T.chainOk(this.game, this.ys[0]); };
  GC.BFS.prototype.any = function () { const g = this.game; return this.ys.some(function (y) { return T.chainOk(g, y); }); };

  /* ToT-DFS (Algorithm 2) as a generator of events: {kind: 'propose'|'try'|'prune'|'found'|'leaf'|'stop', steps, v}.
     opts: {vth, limit (proposal calls), prune, n, T, seed}. */
  GC.DFS = function (m, game, opts) {
    const o = Object.assign({ vth: 1, limit: 100, prune: true, n: 3, T: 0.7, seed: 1 }, opts || {}), rand = GC.rng(o.seed), vc = {};
    const ev = [], st = { count: 0, found: null, best: [] };
    (function go(s) {
      if (st.found || st.count >= o.limit) return;
      const nums = s.length ? s[s.length - 1].left : game;
      if (s.length === 3 || nums.length <= 1) { if (nums.length === 1 && nums[0] === 24) { st.found = s; ev.push({ kind: 'found', steps: s }); } else ev.push({ kind: 'leaf', steps: s }); return; }
      st.count++; const pr = GC.propose(m, nums, o.T, rand);
      const cand = pr.steps.map(function (x) { const c = s.concat([x]); return { steps: c, v: GC.value(m, x.left, o.n, o.T, rand, vc).v }; });
      ev.push({ kind: 'propose', steps: s, n: cand.length });
      cand.map(function (_, i) { return i; }).sort(function (a, b) { return cand[b].v - cand[a].v || a - b; }).some(function (i) {
        const c = cand[i];
        if (o.prune && c.v <= o.vth) { ev.push({ kind: 'prune', steps: c.steps, v: c.v }); return false; }
        ev.push({ kind: 'try', steps: c.steps, v: c.v }); if (c.steps.length > st.best.length) st.best = c.steps;
        go(c.steps); return !!st.found || st.count >= o.limit;
      });
    })([]);
    if (!st.found) ev.push({ kind: 'stop' });
    const out = st.found || st.best;
    return { events: ev, steps: out, ok: T.chainOk(game, out), calls: st.count };
  };
})();
