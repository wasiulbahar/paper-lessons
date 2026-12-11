/* clockworld.js: Clock World, the book's toy task (JS twin of _work/cw.py). Sums on a 20-hour clock: "Q 17 -3 +5 ? A" asks for 17 − 3 + 5 on
   a clock with hours 0…19. The steps commute, so a worked answer may take them in any order: one question, many correct reasoning paths.
   CW.item(q, style, order) writes one solved item; CW.prompt(exemplars, style, q) the few-shot prompt; CW.parse(words) the answer
   (the first number after "so", like the paper's "first number after The answer is", fn 1). */
(function () {
  'use strict';
  const CW = window.CW = {};
  CW.NUMS = []; for (let i = 0; i < 20; i++) CW.NUMS.push(String(i));
  CW.OPS = []; for (let i = 1; i < 10; i++) CW.OPS.push('+' + i); for (let i = 1; i < 10; i++) CW.OPS.push('-' + i);
  CW.SPEC = ['<pad>', '|', 'Q', '?', 'A', '=', ';', 'so', '.'];
  CW.VOCAB = CW.SPEC.concat(CW.NUMS, CW.OPS); CW.V = CW.VOCAB.length; CW.ID = {};
  CW.VOCAB.forEach(function (w, i) { CW.ID[w] = i; });
  CW.STYLES = ['std', 'cot', 'eq']; CW.NAMES = { std: 'answer only', cot: 'worked steps', eq: 'expression' };
  CW.apply = function (v, op) { return (((v + parseInt(op, 10)) % 20) + 20) % 20; };
  CW.answer = function (q) { return q.ops.reduce(CW.apply, q.start); };
  CW.problem = function (r, k) { const q = { start: r.int(20), ops: [] }; for (let i = 0; i < k; i++) q.ops.push(CW.OPS[r.int(CW.OPS.length)]); return q; };
  CW.chain = function (start, ops) { const out = []; let v = start; ops.forEach(function (o) { const w = CW.apply(v, o); out.push(String(v), o, '=', String(w), ';'); v = w; }); return out; };
  CW.item = function (q, style, order) {
    const head = ['Q', String(q.start)].concat(q.ops, ['?', 'A']), ans = ['so', String(CW.answer(q)), '.'];
    if (style === 'std') return head.concat(ans);
    if (style === 'eq') return head.concat([String(q.start)], q.ops, ans);
    const od = order || q.ops.map(function (_, i) { return i; });
    return head.concat(CW.chain(q.start, od.map(function (i) { return q.ops[i]; })), ans);
  };
  CW.prompt = function (ex, style, q) {
    let w = ['|']; ex.forEach(function (e) { w = w.concat(CW.item(e, style, e.order)); });
    return w.concat(['Q', String(q.start)], q.ops, ['?', 'A']);
  };
  CW.ids = function (words) { return words.map(function (w) { if (!(w in CW.ID)) throw new Error('not a Clock World word: ' + w); return CW.ID[w]; }); };
  CW.parse = function (w) { for (let i = 0; i + 1 < w.length; i++) if (w[i] === 'so' && /^\d+$/.test(w[i + 1])) return +w[i + 1]; return null; };
  // "17 -3 +5" or "Q 17 -3 +5 ?" → {start, ops}; null if it is not a Clock World question
  CW.read = function (s) {
    const t = String(s).replace(/[Q?A]/g, ' ').trim().split(/\s+/).filter(Boolean);
    if (t.length < 2 || !/^\d+$/.test(t[0]) || +t[0] > 19) return null;
    const ops = t.slice(1); if (!ops.every(function (o) { return CW.OPS.indexOf(o) >= 0; })) return null;
    return { start: +t[0], ops: ops };
  };
  // the distinct step orders of a question = its distinct correct worked answers
  CW.orders = function (k) { const out = []; (function rec(p, left) { if (!left.length) return out.push(p); left.forEach(function (x, i) { rec(p.concat([x]), left.slice(0, i).concat(left.slice(i + 1))); }); })([], Array.from({ length: k }, function (_, i) { return i; })); return out; };
})();
