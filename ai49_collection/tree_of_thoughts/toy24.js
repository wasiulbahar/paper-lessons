/* toy24.js: the Game of 24 rules (window.T24), in two versions.
   - The real game (the paper's): any two numbers, any order, + − × ÷, fractions allowed. T24.solveReal, T24.realMoves.
   - The toy's game (_work/g24.py, toy.py): bigger number first, and every step must give a whole number from 0 to 50.
     T24.moves, T24.solv, T24.chains. All 100 test games stay solvable under it.
   And the toy's language: the 69 words, the four kinds of text, and the checks on what a model writes (parse, stepOk, chainOk,
   ioOk), the same as _work/toy.py (checked by _work/rulestest.js). */
(function () {
  'use strict';
  const T = window.T24 = {};
  T.CAP = 50;
  T.WORDS = ['|', 'io', 'cot', 'propose', 'value', ':', 'END', '+', '-', '*', '/', '=', 'left', ';', '(', ')', 'sure', 'impossible'];
  for (let i = 0; i <= T.CAP; i++) T.WORDS.push(String(i));
  T.ID = {}; T.WORDS.forEach(function (w, i) { T.ID[w] = i; });
  T.V = T.WORDS.length;
  const srt = function (a) { return a.slice().sort(function (x, y) { return x - y; }); };
  T.key = function (nums) { return srt(nums).join(' '); };

  /* ---------- the toy's rule ---------- */
  T.moves = function (nums) {
    nums = srt(nums); const out = [], seen = {};
    for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) {
      let a = nums[i], b = nums[j]; if (a < b) { const t = a; a = b; b = t; }
      const rest = nums.filter(function (_, k) { return k !== i && k !== j; });
      ['+', '-', '*', '/'].forEach(function (op) {
        let r;
        if (op === '+') r = a + b; else if (op === '-') r = a - b; else if (op === '*') r = a * b;
        else { if (b === 0 || a % b) return; r = a / b; }
        if (r < 0 || r > T.CAP) return;
        const left = srt(rest.concat([r])), k = a + op + b + ':' + left.join(' ');
        if (seen[k]) return; seen[k] = 1; out.push({ a: a, op: op, b: b, r: r, left: left });
      });
    }
    return out;
  };
  const memo = {};
  T.solv = function (nums) {
    const k = T.key(nums); if (k in memo) return memo[k];
    let v; if (nums.length === 1) v = nums[0] === 24; else v = T.moves(nums).some(function (m) { return T.solv(m.left); });
    return (memo[k] = v);
  };
  T.chains = function (nums) {
    if (nums.length === 1) return nums[0] === 24 ? [[]] : [];
    const out = []; T.moves(nums).forEach(function (m) { T.chains(m.left).forEach(function (c) { out.push([m].concat(c)); }); }); return out;
  };
  T.stepWords = function (m) { return [String(m.a), m.op, String(m.b), '=', String(m.r), 'left'].concat(m.left.map(String)); };
  T.stepText = function (m) { return m ? m.a + ' ' + m.op + ' ' + m.b + ' = ' + m.r + ' (left: ' + m.left.join(' ') + ')' : '(unreadable)'; };

  /* ---------- the real game: fractions, any order ---------- */
  const EPS = 1e-9, rmemo = {};
  T.realMoves = function (nums) {
    const out = [], seen = {};
    for (let i = 0; i < nums.length; i++) for (let j = 0; j < nums.length; j++) {
      if (i === j) continue;
      const a = nums[i], b = nums[j], rest = nums.filter(function (_, k) { return k !== i && k !== j; });
      [['+', a + b], ['-', a - b], ['*', a * b], ['/', Math.abs(b) > EPS ? a / b : null]].forEach(function (o) {
        if (o[1] === null) return; if ((o[0] === '+' || o[0] === '*') && i > j) return;
        const left = srt(rest.concat([o[1]])), k = o[0] + ':' + left.map(function (x) { return x.toFixed(6); }).join(' ');
        if (seen[k]) return; seen[k] = 1; out.push({ a: a, op: o[0], b: b, r: o[1], left: left });
      });
    }
    return out;
  };
  T.solveReal = function (nums) {
    const k = srt(nums).map(function (x) { return x.toFixed(6); }).join(' '); if (k in rmemo) return rmemo[k];
    let v; if (nums.length === 1) v = Math.abs(nums[0] - 24) < 1e-6; else v = T.realMoves(nums).some(function (m) { return T.solveReal(m.left); });
    return (rmemo[k] = v);
  };
  T.fmt = function (x) { if (Math.abs(x - Math.round(x)) < 1e-9) return String(Math.round(x)); for (let d = 2; d <= 13 * 13; d++) { const n = x * d; if (Math.abs(n - Math.round(n)) < 1e-6) return Math.round(n) + '/' + d; } return x.toFixed(3); };

  /* ---------- the toy's language ---------- */
  T.prompt = function (kind, nums) { return ['|', kind].concat(nums.map(String), [':']); };
  T.splitSteps = function (ws) { const out = []; let cur = []; for (let i = 0; i < ws.length; i++) { const w = ws[i]; if (w === ';') { out.push(cur); cur = []; } else if (w === 'END') break; else cur.push(w); } if (cur.length) out.push(cur); return out; };
  const isInt = function (w) { return /^\d+$/.test(w); };
  T.parse = function (ws) {
    if (ws.length < 7 || '+-*/'.indexOf(ws[1]) < 0 || ws[1].length !== 1 || ws[3] !== '=' || ws[5] !== 'left') return null;
    if (!isInt(ws[0]) || !isInt(ws[2]) || !isInt(ws[4]) || !ws.slice(6).every(isInt)) return null;
    return { a: +ws[0], op: ws[1], b: +ws[2], r: +ws[4], left: srt(ws.slice(6).map(Number)) };
  };
  T.stepOk = function (nums, s) {
    if (!s) return false; const pool = nums.slice();
    for (const x of [s.a, s.b]) { const i = pool.indexOf(x); if (i < 0) return false; pool.splice(i, 1); }
    let t; if (s.op === '+') t = s.a + s.b; else if (s.op === '-') t = s.a - s.b; else if (s.op === '*') t = s.a * s.b; else t = s.b ? s.a / s.b : NaN;
    return t === s.r && T.key(pool.concat([s.r])) === T.key(s.left);
  };
  T.chainOk = function (nums, steps) {
    let cur = srt(nums);
    for (const s of steps) { if (!T.stepOk(cur, s)) return false; cur = s.left; }
    return steps.length === nums.length - 1 && cur.length === 1 && cur[0] === 24;
  };
  /* first step that is illegal or leaves numbers that cannot reach 24 (Fig. 3b's test); 0 when the chain is right */
  T.failStep = function (nums, steps) {
    let cur = srt(nums);
    for (let k = 0; k < 3; k++) { const s = steps[k]; if (!s || !T.stepOk(cur, s) || !T.solv(s.left)) return k + 1; cur = s.left; }
    return 0;
  };
  /* the IO answer: e := t (± t)*, t := a (×÷ a)*, a := number | ( e ); value as a fraction [num, den] */
  T.evalExpr = function (ws) {
    let p = 0; const gcd = function (a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a || 1; };
    const fr = function (n, d) { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return [n / g, d / g]; };
    const ns = [];
    function atom() {
      if (p >= ws.length) throw 0; const w = ws[p++];
      if (w === '(') { const v = ex(); if (ws[p] !== ')') throw 0; p++; return v; }
      if (!isInt(w)) throw 0; ns.push(+w); return [+w, 1];
    }
    function term() { let v = atom(); while (p < ws.length && (ws[p] === '*' || ws[p] === '/')) { const op = ws[p++], u = atom(); if (op === '/' && u[0] === 0) throw 0; v = op === '*' ? fr(v[0] * u[0], v[1] * u[1]) : fr(v[0] * u[1], v[1] * u[0]); } return v; }
    function ex() { let v = term(); while (p < ws.length && (ws[p] === '+' || ws[p] === '-')) { const op = ws[p++], u = term(); v = fr(op === '+' ? v[0] * u[1] + u[0] * v[1] : v[0] * u[1] - u[0] * v[1], v[1] * u[1]); } return v; }
    try { const v = ex(); return p === ws.length ? { v: v, nums: srt(ns) } : null; } catch (e) { return null; }
  };
  T.ioOk = function (nums, ws) { const k = ws.indexOf('END'); const e = T.evalExpr(k >= 0 ? ws.slice(0, k) : ws); return !!e && e.v[0] === 24 && e.v[1] === 1 && T.key(e.nums) === T.key(nums); };
  T.expr = function (nums, steps) {
    const pool = nums.map(function (x) { return [x, String(x)]; });
    for (const s of steps) {
      const ia = pool.findIndex(function (q) { return q[0] === s.a; }); if (ia < 0) return null; const ea = pool.splice(ia, 1)[0][1];
      const ib = pool.findIndex(function (q) { return q[0] === s.b; }); if (ib < 0) return null; const eb = pool.splice(ib, 1)[0][1];
      const w = function (e) { return e.indexOf(' ') >= 0 ? '( ' + e + ' )' : e; };
      pool.push([s.r, w(ea) + ' ' + s.op + ' ' + w(eb)]);
    }
    return pool.length === 1 ? pool[0][1] : null;
  };
})();
