/* common.js: glue between the toy GPT (GP, gpt.js), the toy world (TR, toyroom.js), the stored toys (toy-weights.js,
   window.GWT), the offline results (toy-results.js, window.GR) and the widgets (window.GC).
   - GC.model(name): a stored toy, cached. GC.MAIN: m64; GC.SMALL: s32.
   - GC.Dec: incremental decoding with a key/value cache, the same arithmetic as gpt.js and _work/gptnp.py with ALiBi.
     Checked against numpy by _work/dectest.js.
   - GC.trial: the toy acts in a room for one trial (writes "go/take X >", the room answers). GC.reflect: the toy's
     self-reflection on a trajectory. GC.Run: the Reflexion loop (Algorithm 1) one trial at a time, the same rules as
     _work/rxm.py run(). */
(function () {
  'use strict';
  const GC = window.GC = {}, cache = {}, T = window.TR;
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
  /* the five most likely next words, for the widgets that show the model's choice */
  GC.top = function (lp, k) { const ix = Array.from(lp.keys()).sort(function (a, b) { return lp[b] - lp[a]; }).slice(0, k || 5); return ix.map(function (i) { return [T.WORDS[i], Math.exp(lp[i])]; }); };

  /* one trial: the toy writes actions after the prompt (memory included); the room writes each observation.
     Returns {trial, choices: per action the top-5 next words at its first word, words written with probabilities}. */
  GC.trial = function (m, room, mem, Tm, rand) {
    const d = new GC.Dec(m), tr = new T.Trial(room), choices = []; let lp;
    T.actPrompt(room.target, mem).forEach(function (w) { lp = d.feed(T.ID[w]); });
    while (!tr.over()) {
      const a = [], ps = [], first = GC.top(lp); let gt = false;
      for (let k = 0; k < 3; k++) {                       // at most 3 words, as _work/rxm.py (maxnew 3, stop at '>')
        const t = GC.pick(lp, Tm, rand); ps.push(Math.exp(lp[t])); lp = d.feed(t);
        if (T.WORDS[t] === '>') { gt = true; break; }
        a.push(T.WORDS[t]); if (T.WORDS[t] === 'END') break;   // rxm.gen stops at END too; the room answers "fail".
      }
      if (!gt) lp = d.feed(T.ID['>']);                      // the text always reads "action > observation ."
      const obs = tr.act(a); choices.push({ a: a, p: ps, top: first });
      obs.concat(['.']).forEach(function (w) { lp = d.feed(T.ID[w]); });
    }
    return { trial: tr, choices: choices };
  };
  /* the toy's self-reflection on a trajectory: the words it writes before END (greedy by default) */
  GC.reflect = function (m, target, traj, Tm, rand) {
    const d = new GC.Dec(m); let lp; T.reflPrompt(target, traj).forEach(function (w) { lp = d.feed(T.ID[w]); });
    const w = [], p = [];
    for (let k = 0; k < 16; k++) { const t = GC.pick(lp, Tm || 0, rand); if (T.WORDS[t] === 'END') break; w.push(T.WORDS[t]); p.push(Math.exp(lp[t])); lp = d.feed(t); }
    return { w: w, p: p };
  };
  /* the Reflexion loop for one room (Algorithm 1), one trial per .step(). mode: none | reflexion | epm;
     reflector: 'lm' (the toy) or 'script' (the true reflection); omega: reflections kept. */
  GC.Run = function (m, room, opts) {
    this.m = m; this.room = room; this.o = Object.assign({ mode: 'reflexion', reflector: 'lm', omega: T.OMEGA, T: 0.7, seed: 1 }, opts || {});
    this.rand = GC.rng(this.o.seed); this.refl = []; this.last = []; this.log = []; this.solved = 0; this.t = 0;
  };
  GC.Run.prototype.step = function () {
    if (this.solved) return null;
    const o = this.o, mem = o.mode === 'reflexion' ? T.memWords('reflexion', this.refl, null, o.omega) : T.memWords(o.mode, this.refl, this.last);
    const r = GC.trial(this.m, this.room, mem, o.T, this.rand), tr = r.trial; this.t++;
    const e = { t: this.t, mem: mem, traj: tr.words, kind: tr.kind(), choices: r.choices, refl: null };
    if (tr.ok) this.solved = this.t;
    else if (o.mode === 'reflexion') { e.refl = o.reflector === 'lm' ? GC.reflect(this.m, this.room.target, tr.words, 0, this.rand).w : T.reflection(this.room.target, tr.words); this.refl.push(e.refl); }
    this.last = tr.words; this.log.push(e); return e;
  };
})();
