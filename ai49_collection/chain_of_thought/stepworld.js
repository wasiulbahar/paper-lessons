/* stepworld.js: Step World, the toy world of this book (window.SW), the JavaScript twin of _work/sw.py that made the stored toys.
   A problem starts from a number 0–19 and applies k operations left to right: +1…+9, −1…−9, x2 (double) and /2 (halve).
   Every intermediate value stays in 0–19 and /2 only meets even numbers. A pre-training page is one writing style throughout:
     std    Q 3 +4 x2 -5 ? A so 9 .                                    answer only (standard prompting)
     cot    Q 3 +4 x2 -5 ? A 3 +4 = 7 ; 7 x2 = 14 ; 14 -5 = 9 ; so 9 .  chain of thought (writer A)
     cotb   … A +4 = 7 ; x2 = 14 ; -5 = 9 ; so 9 .                      writer B: the start value is not restated
     cotc   … A 7 ; 14 ; 9 ; so 9 .                                     writer C: concise, results only
     eq     … A 3 +4 x2 -5 so 9 .                                       equation only
     dots   … A ~ ~ … ~ so 9 .                                          variable compute only: one ~ per chain-of-thought token
     after  … A so 9 . 3 +4 = 7 ; 7 x2 = 14 ; 14 -5 = 9 ;               chain of thought after the answer */
(function (root) {
  'use strict';
  const SW = root.SW = {};
  SW.NUMS = []; for (let i = 0; i < 20; i++) SW.NUMS.push(String(i));
  SW.OPS = []; for (let i = 1; i < 10; i++) SW.OPS.push('+' + i); for (let i = 1; i < 10; i++) SW.OPS.push('-' + i); SW.OPS.push('x2', '/2');
  SW.SPEC = ['<pad>', '|', 'Q', '?', 'A', '=', ';', 'so', '.', '~'];
  SW.VOCAB = SW.SPEC.concat(SW.NUMS, SW.OPS); SW.V = SW.VOCAB.length;
  SW.ID = {}; SW.VOCAB.forEach(function (w, i) { SW.ID[w] = i; });
  SW.STYLES = ['std', 'cot', 'cotb', 'cotc', 'eq', 'dots', 'after'];
  SW.MIX = { std: 0.34, cot: 0.24, cotb: 0.09, cotc: 0.09, eq: 0.08, dots: 0.08, after: 0.08 };
  SW.NAMES = { std: 'answer only (standard)', cot: 'chain of thought (writer A)', cotb: 'chain of thought (writer B)', cotc: 'chain of thought (writer C, concise)', eq: 'equation only', dots: 'dots (variable compute only)', after: 'reasoning after the answer' };
  SW.apply = function (v, op) { return op === 'x2' ? v * 2 : op === '/2' ? v / 2 : v + parseInt(op, 10); };
  SW.legal = function (v, op) {
    if (op === 'x2') return v * 2 <= 19;
    if (op === '/2') return v % 2 === 0 && v > 0;
    const w = v + parseInt(op, 10); return w >= 0 && w <= 19;
  };
  SW.vals = function (start, ops) { const v = [start]; ops.forEach(function (o) { v.push(SW.apply(v[v.length - 1], o)); }); return v; };
  SW.valid = function (start, ops) { let v = start; for (let i = 0; i < ops.length; i++) { if (SW.OPS.indexOf(ops[i]) < 0 || !SW.legal(v, ops[i])) return false; v = SW.apply(v, ops[i]); } return true; };
  // a random problem with k steps (r: a GP.rng); the same rule as sw.problem (x2 and /2 get a 30% preference)
  SW.problem = function (r, k) {
    const v0 = r.int(20); let v = v0; const ops = [];
    for (let i = 0; i < k; i++) {
      let ok = SW.OPS.filter(function (o) { return SW.legal(v, o); });
      if (r() < 0.3) { const ok2 = ['x2', '/2'].filter(function (o) { return SW.legal(v, o); }); if (ok2.length) ok = ok2; }
      const o = ok[r.int(ok.length)]; v = SW.apply(v, o); ops.push(o);
    }
    return { start: v0, ops: ops, vals: SW.vals(v0, ops) };
  };
  SW.steps = function (p, style) {
    const out = [];
    p.ops.forEach(function (o, i) {
      if (style === 'cotb') out.push(o, '=', String(p.vals[i + 1]), ';');
      else if (style === 'cotc') out.push(String(p.vals[i + 1]), ';');
      else out.push(String(p.vals[i]), o, '=', String(p.vals[i + 1]), ';');
    });
    return out;
  };
  SW.question = function (p) { return ['Q', String(p.start)].concat(p.ops, ['?', 'A']); };
  SW.answer = function (p, style) {
    const ans = ['so', String(p.vals[p.vals.length - 1]), '.'];
    if (style === 'std') return ans;
    if (style === 'cot' || style === 'cotb' || style === 'cotc') return SW.steps(p, style).concat(ans);
    if (style === 'eq') return [String(p.start)].concat(p.ops, ans);
    if (style === 'dots') return SW.steps(p, 'cot').map(function () { return '~'; }).concat(ans);
    if (style === 'after') return ans.concat(SW.steps(p, 'cot'));
    throw new Error('unknown style ' + style);
  };
  SW.item = function (p, style) { return SW.question(p).concat(SW.answer(p, style)); };
  SW.prompt = function (exemplars, style, query) {
    let w = ['|']; exemplars.forEach(function (p) { w = w.concat(SW.item(p, style)); });
    return w.concat(SW.question(query));
  };
  SW.ids = function (words) { return words.map(function (w) { return SW.ID[w]; }); };
  SW.words = function (ids) { return ids.map(function (i) { return SW.VOCAB[i]; }); };
  SW.parse = function (gen) { for (let i = 0; i < gen.length - 1; i++) if (gen[i] === 'so' && SW.NUMS.indexOf(gen[i + 1]) >= 0) return parseInt(gen[i + 1], 10); return null; };
  // the book's eight fixed exemplars (exported from sw.fixed_exemplars, numpy's generator cannot be reproduced here)
  SW.FIXED = null;
  // parse a typed problem such as "3 +4 x2 -5" → {start, ops, vals} or a string error
  SW.read = function (text) {
    const t = String(text).trim().replace(/[×*]/g, 'x').replace(/÷/g, '/').replace(/−/g, '-').split(/\s+/).filter(Boolean);
    if (!t.length) return 'Type a start number and some steps, e.g. 3 +4 x2 -5.';
    const s = parseInt(t[0], 10); if (!(String(s) === t[0] && s >= 0 && s <= 19)) return 'Start with a whole number from 0 to 19.';
    const ops = t.slice(1); if (!ops.length) return 'Add at least one step (+n, -n, x2 or /2).';
    for (let i = 0; i < ops.length; i++) if (SW.OPS.indexOf(ops[i]) < 0) return '“' + ops[i] + '” is not a step. Use +1…+9, -1…-9, x2 or /2.';
    let v = s; for (let i = 0; i < ops.length; i++) { if (!SW.legal(v, ops[i])) return 'Step ' + (i + 1) + ' (' + ops[i] + ' on ' + v + ') leaves 0–19 or halves an odd number.'; v = SW.apply(v, ops[i]); }
    return { start: s, ops: ops, vals: SW.vals(s, ops) };
  };
})(typeof window !== 'undefined' ? window : globalThis);
