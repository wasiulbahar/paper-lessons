/* ft.js: fine-tuning and scoring for the toy BERT (window.FT). Used both by the page (live, time-sliced) and by the offline scripts.
   - FT.trainer(model, kind, data, o): an object whose .step() does one minibatch (§3.2: all parameters fine-tuned end to end; o.frozen
     trains only the new head, which is the feature-based approach of §5.3); learning rate warms up over 10% then decays linearly
     (optimization.py); returns false when all epochs are done.
   - FT.predictCls / FT.accuracy: argmax over the classifier (§4.1: log softmax(C Wᵀ)).
   - FT.bestSpan: the span i ≤ j maximising S·T_i + E·T_j inside the passage, at most maxLen tokens (§4.2; run_squad.py write_predictions).
   - FT.normalize / FT.em / FT.f1: the official SQuAD scoring (lower case, no punctuation, no a/an/the, then exact match or bag-of-words F1). */
(function (root) {
  'use strict';
  const FT = root.FT = {};
  const BT = root.BT;

  FT.trainer = function (model, kind, data, o) {
    o = Object.assign({ lr: 5e-4, epochs: 3, batch: 8, warm: 0.1, seed: 1, frozen: false, feat: null }, o || {});
    const r = BT.rng(o.seed), order = [], opt = new BT.AdamW(model.P), perEpoch = Math.ceil(data.length / o.batch), total = perEpoch * o.epochs;
    const head = new RegExp('^' + kind + '\\.');
    const only = o.frozen ? function (n) { return head.test(n); } : null;
    const t = { step: 0, total: total, losses: [], epoch: 0 };
    let ptr = 0;
    t.next = function () {
      if (t.step >= total) return false;
      if (ptr >= order.length) { order.length = 0; for (let i = 0; i < data.length; i++) order.push(i); r.shuffle(order); ptr = 0; t.epoch++; }
      model.P.zero(); let L = 0; const b = order.slice(ptr, ptr + o.batch); ptr += o.batch;
      b.forEach(function (k) { const out = model.finetune(kind, data[k], { train: !o.frozen, r: r, feat: o.feat }); L += out.loss.v[0]; out.tp.backward(out.loss, 1 / b.length); });
      t.step++; opt.step(BT.lr(t.step, o.lr, Math.max(1, Math.round(o.warm * total)), total), only);
      t.losses.push(L / b.length);
      return t.step < total;
    };
    return t;
  };
  FT.run = function (t) { while (t.next()) { /* until done */ } return t; };

  FT.clsProbs = function (model, ex, feat) { const o = model.finetune('cls', Object.assign({}, ex, { y: 0 }), { grad: false, feat: feat }); return BT.softmax(Array.from(o.logits.v)); };
  FT.accuracy = function (model, data, feat) { let ok = 0; data.forEach(function (ex) { const p = FT.clsProbs(model, ex, feat); if ((p[1] > p[0] ? 1 : 0) === ex.y) ok++; }); return data.length ? ok / data.length : 0; };

  FT.spanLogits = function (model, ex, keep, feat) {
    const o = model.finetune('span', Object.assign({}, ex, { s: 0, e: 0 }), { grad: false, keep: keep, feat: feat });
    return { start: Array.from(o.logits.start.v), end: Array.from(o.logits.end.v) };
  };
  FT.bestSpan = function (lg, from, to, maxLen) {
    maxLen = maxLen || 30; let best = null;
    for (let i = from; i <= to; i++) for (let j = i; j <= Math.min(to, i + maxLen - 1); j++) { const s = lg.start[i] + lg.end[j]; if (!best || s > best.score) best = { i: i, j: j, score: s }; }
    return best;
  };
  FT.answer = function (model, ex, feat) { const lg = FT.spanLogits(model, ex, null, feat), b = FT.bestSpan(lg, ex.off, ex.toks.length - 2, 10); return { lg: lg, best: b, text: TW.detok(ex.toks.slice(b.i, b.j + 1)) }; };
  FT.normalize = function (s) { return String(s).toLowerCase().replace(/[.,!?;:'"()\-]/g, ' ').split(/\s+/).filter(function (w) { return w && ['a', 'an', 'the'].indexOf(w) < 0; }); };
  FT.em = function (pred, gold) { return FT.normalize(pred).join(' ') === FT.normalize(gold).join(' ') ? 1 : 0; };
  FT.f1 = function (pred, gold) {
    const p = FT.normalize(pred), g = FT.normalize(gold); if (!p.length || !g.length) return p.length === g.length ? 1 : 0;
    const cnt = {}; g.forEach(function (w) { cnt[w] = (cnt[w] || 0) + 1; }); let same = 0; p.forEach(function (w) { if (cnt[w] > 0) { same++; cnt[w]--; } });
    if (!same) return 0; const prec = same / p.length, rec = same / g.length; return 2 * prec * rec / (prec + rec);
  };
  FT.qaScore = function (model, data, feat) { let em = 0, f1 = 0; data.forEach(function (ex) { const a = FT.answer(model, ex, feat).text; em += FT.em(a, ex.ans); f1 += FT.f1(a, ex.ans); }); return { em: 100 * em / data.length, f1: 100 * f1 / data.length }; };
})(typeof window !== 'undefined' ? window : globalThis);
