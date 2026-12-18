/* Part II widgets: Figure 1 on the toy, the retriever's softmax, the generator's input, RAG-Sequence and RAG-Token computed on
   trained toys, when the two differ, posteriors, the gradient (one real step), the fixed index, the recipe, both decoders, index
   memory, parameter counts, retrieval collapse and the code map. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, L = window.LAB, WK = window.WK, RG = window.RG, PD = window.PD, BT = window.BT, DP = window.DP;
  const C = W.C, need = W.need, fp = W.fp, qMenu = W.qMenu;
  const sum = function (a) { return a.reduce(function (s, v) { return s + v; }, 0); };
  const has = function (id, q) { return WK.hasAnswer(L.P[id], q.answers); };
  const G2 = 'https://github.com/huggingface/transformers/blob/818878dc881a32c949844f734af5a8ce25385660/';
  const TRc = function () { return (window.TR && window.TR.cfg) || {}; };
  const altAnswers = function (q) {
    const w = L.W.world, pool = q.rel === 'job' ? WK.JOBS : q.rel === 'river' ? w.rivers : q.rel === 'mayor' ? w.people.map(function (p) { return p.name; }) : w.towns.map(function (t) { return t.name; });
    const out = [q.y]; for (let i = 0; out.length < 4 && i < pool.length; i++) { const c = pool[(i * 7 + q.x.length) % pool.length]; if (out.indexOf(c) < 0) out.push(c); }
    return out;
  };

  // ---------- Figure 1 on the toy ----------
  W.fig1Flow = function (host) {
    Book.head(host, 'Figure 1, run on the toy', 'Pick a task. The trained toy for that task encodes the input, finds the top K = 5 passages by inner product, runs the generator on each, and combines the results. Values are computed live (toy).');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, '');
    const T = [{ name: 'question answering', m: 'qa-seq', d: L.T.qa.test }, { name: 'Jeopardy question generation', m: 'jeop-tok', d: L.T.jeop.test }, { name: 'fact verification', m: 'fever', d: L.T.fever.test }];
    let ti = 0, ei = 0;
    if (!need(host, 'qa-seq')) return;
    Book.select(ctr, 'task', T.map(function (t, i) { return { value: i, label: t.name }; }), 0, function (v) { ti = +v; ei = 0; draw(); });
    Book.button(ctr, 'next example', function () { ei++; draw(); });
    function draw() {
      const t = T[ti]; if (!L.has(t.m)) { box.innerHTML = ''; note.innerHTML = 'The stored toy for this task did not load.'; return; }
      const e = t.d[ei % t.d.length], m = L.model(t.m), c = m.prepare(e.x, 5);
      const outs = c.inps.map(function (inp) { return t.m === 'fever' ? '' : RG.text(m.gen.greedy(inp, 14).ids); });
      const y = t.m === 'fever' ? m.classify(e.x, ['supports', 'refutes']).label : RG.text(m.generate(e.x, { maxlen: 14, decode: 'fast' }).ids);
      box.innerHTML = '';
      const svg = U.svg(box, 760, 250, 620);
      U.box(svg, 4, 100, 120, 50, { fill: 'var(--panel)' }); U.text(svg, 64, 92, 'input x', { b: 1 }); U.text(svg, 64, 122, e.x.length > 22 ? e.x.slice(0, 21) + '…' : e.x, { s: 10.5, m: 1 }); U.text(svg, 64, 140, '(' + WK.tokenize(e.x).length + ' tokens)', { s: 10 });
      U.arrow(svg, 126, 125, 150, 125);
      U.box(svg, 152, 100, 110, 50, { fill: 'var(--accent-soft)' }); U.text(svg, 207, 120, 'query encoder', { b: 1, s: 11.5 }); U.text(svg, 207, 138, 'q(x) ∈ ℝ' + L.D()[0].length, { s: 11 });
      U.arrow(svg, 264, 125, 290, 125);
      U.text(svg, 400, 14, 'MIPS: top 5 of ' + L.P.length + ' passages', { b: 1, s: 11.5 });
      c.ids.forEach(function (id, z) {
        const y0 = 24 + z * 45; U.box(svg, 292, y0, 216, 38, { fill: 'var(--panel)' });
        U.text(svg, 300, y0 + 15, (z + 1) + '. ' + L.P[id].title + ' · p(z|x) = ' + U.f(c.prior[z], 2), { a: 'start', s: 11, b: 1 });
        U.text(svg, 300, y0 + 30, L.P[id].text.slice(0, 34) + '…', { a: 'start', s: 10 });
        U.arrow(svg, 510, y0 + 19, 530, y0 + 19);
        U.text(svg, 534, y0 + 23, outs[z] ? (outs[z].length > 26 ? outs[z].slice(0, 25) + '…' : outs[z]) : 'p(label | x, z)', { a: 'start', s: 10.5, m: 1 });
      });
      U.text(svg, 640, 240, 'generator, once per passage', { s: 10.5 });
      U.arrow(svg, 700, 125, 716, 125); U.text(svg, 735, 120, 'Σ_z', { b: 1 }); U.text(svg, 735, 138, '→ y', { s: 11 });
      note.innerHTML = 'Output of the marginalised model: <b>' + U.esc(y) + '</b> (true: ' + U.esc(e.y) + '). Each row’s right-hand text is what the generator writes from that passage alone' + (t.m === 'fever' ? '; for FEVER the output is one label token.' : '.') + ' First numbers of q(x): ' + U.esc(Array.prototype.slice.call(m.ret.q ? new DP.BiEncoder(m.ret.q, m.ret.q).embedQ(e.x) : [], 0, 4).map(function (v) { return U.f(v, 2); }).join(', ')) + ', …';
    }
    draw();
  };

  // ---------- the retriever's softmax ----------
  W.priorDemo = function (host) {
    Book.head(host, 'From scores to p(z|x)', 'Four retrieved passages with scores s_z = d(z)ᵀq(x). Move the scores, or add the same constant to all four: only the differences change the probabilities.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''), s = [21, 20, 18, 15]; let c = 0;
    [0, 1, 2, 3].forEach(function (i) { Book.slider(ctr, 's' + (i + 1), 0, 30, 0.1, s[i], function (v) { s[i] = v; draw(); }); });
    Book.slider(ctr, 'add to all', -20, 20, 1, 0, function (v) { c = v; draw(); });
    function draw() {
      const ss = s.map(function (v) { return v + c; }), p = RG.softmax(ss);
      U.hbars(box, p.map(function (v, i) { return { label: 'z' + (i + 1) + ' · s = ' + U.f(ss[i], 1), value: v, text: U.f(v, 3), color: C.prior }; }), { min: 0, max: 1, lw: 130, ticks: [0, 0.5, 1] });
      note.innerHTML = 'Ratio p(z1)/p(z2) = e^(' + U.f(s[0] - s[1], 1) + ') = ' + U.f(Math.exp(s[0] - s[1]), 2) + ', whatever is added to all scores.';
    }
    draw();
  };

  // ---------- the generator's input ----------
  W.concatInput = function (host) {
    Book.head(host, 'Five inputs for one question', 'For each retrieved passage the generator reads “title / text // question”, the order of the released code. The token counts are toy word pieces; the released code allows at most 300 tokens.');
    if (!need(host, 'qa-seq')) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''), Qs = L.pickQA(15); let qi = 0;
    Book.select(ctr, 'question', qMenu(Qs), 0, function (v) { qi = +v; draw(); });
    function draw() {
      const q = Qs[qi], c = L.model('qa-seq').prepare(q.x, 5);
      box.innerHTML = '';
      U.table(box, ['z', 'generator input (word pieces)', 'tokens'], c.inps.map(function (inp, z) {
        return [z + 1, '<code>' + RG.toks(inp).map(function (t) { return t === '/' || t === '//' ? '<mark>' + t + '</mark>' : U.esc(t); }).join(' ') + '</code>', inp.length];
      }));
      note.innerHTML = 'The five inputs share the question and differ in the passage. Total encoder tokens for this question: <b>' + sum(c.inps.map(function (a) { return a.length; })) + '</b>, five times what a closed-book model reads.';
    }
    draw();
  };

  // ---------- RAG-Sequence on the trained toy ----------
  const scoreTable = function (host, title, mname, mode) {
    if (!need(host, mname)) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), bars = el('div', null, host), note = U.note(host, ''), Qs = L.pickQA(15); let qi = 0, ci = 0;
    const csel = el('span', null, ctr);
    Book.select(ctr, 'question', qMenu(Qs), 0, function (v) { qi = +v; ci = 0; menu(); draw(); });
    function menu() { csel.innerHTML = ''; Book.select(csel, 'candidate y', altAnswers(Qs[qi]).map(function (a, i) { return { value: i, label: a + (i ? '' : ' (true)') }; }), ci, function (v) { ci = +v; draw(); }); }
    menu();
    function draw() {
      const q = Qs[qi], m = L.model(mname), cands = altAnswers(q), res = cands.map(function (a) { return m.example(q.x, RG.target(a), false, 1, { mode: mode }); }), r = res[ci], y = RG.toks(RG.target(cands[ci])).concat(['</s>']);
      box.innerHTML = '';
      if (mode === 'seq') {
        U.table(box, ['z', 'passage', 'log p(z|x)', 'Σ_i log p(y_i|x,z,y_<i)', 'a_z = sum', 'posterior'], r.ids.map(function (id, z) {
          return [z + 1, L.pHtml(L.P[id], has(id, q) ? q.answers : null), U.f(Math.log(r.prior[z]), 2), U.f(sum(r.ll[z]), 2), U.f(Math.log(r.prior[z]) + sum(r.ll[z]), 2), U.f(r.post[z], 3)];
        }));
        note.innerHTML = 'log p_RAG-Sequence(y|x) = logsumexp(a_1 … a_5) = <b>' + U.f(-r.loss, 3) + '</b>, so p = ' + fp(Math.exp(-r.loss)) + ' for “' + U.esc(cands[ci]) + '”.';
      } else {
        U.table(box, ['i', 'y_i'].concat(r.ids.map(function (id, z) { return 'z' + (z + 1) + ' · ' + U.esc(L.P[id].title); }), ['Σ_z p(z|x) p(y_i|…)']), y.map(function (t, i) {
          const mix = sum(r.ll.map(function (row, z) { return r.prior[z] * Math.exp(row[i]); }));
          return [i + 1, '<code>' + U.esc(t) + '</code>'].concat(r.ll.map(function (row) { return U.f(Math.exp(row[i]), 3); }), ['<b>' + U.f(mix, 3) + '</b>']);
        }).concat([{ cells: ['', 'p(z|x)'].concat(r.prior.map(function (p) { return U.f(p, 3); }), ['']) }]));
        note.innerHTML = 'p_RAG-Token(y|x) = product of the last column = <b>' + fp(Math.exp(-r.loss)) + '</b> for “' + U.esc(cands[ci]) + '”. Each cell is p(y_i | x, z, y_&lt;i) for that passage.';
      }
      U.hbars(bars, cands.map(function (a, i) { return { label: a + (i ? '' : ' (true)'), value: Math.exp(-res[i].loss), text: fp(Math.exp(-res[i].loss)), color: i ? C.prior : C.ok, bold: i === ci }; }), { min: 0, max: 1, lw: 130, ticks: [0, 0.5, 1] });
    }
    draw();
  };
  W.ragSeqCalc = function (host) {
    Book.head(host, 'RAG-Sequence, number by number', 'The trained toy RAG-Sequence scores a candidate answer. Each passage gives the whole answer a log-probability (sum over tokens, end token included); adding log p(z|x) and taking log-sum-exp over the five passages gives log p(y|x). Bars: p(y|x) for four candidates (toy).');
    scoreTable(host, '', 'qa-seq', 'seq');
  };
  W.ragTokCalc = function (host) {
    Book.head(host, 'RAG-Token, number by number', 'The trained toy RAG-Token scores the same kind of candidate. At every position the five passages’ next-token probabilities are mixed with weights p(z|x) (last column), and the mixtures are multiplied (toy).');
    scoreTable(host, '', 'qa-tok', 'tok');
  };

  // ---------- when the two differ ----------
  W.seqVsTok = function (host) {
    Book.head(host, 'Sum of products, product of sums', 'Two passages, a two-token output. Set how likely each passage makes each token. RAG-Sequence needs one passage for both tokens; RAG-Token mixes per token. With one token the two coincide.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''), v = { a1: 0.9, a2: 0.1, b1: 0.1, b2: 0.9, p: 0.5 }; let one = false;
    [['a1', 'p(y₁|z₁)'], ['a2', 'p(y₂|z₁)'], ['b1', 'p(y₁|z₂)'], ['b2', 'p(y₂|z₂)'], ['p', 'p(z₁|x)']].forEach(function (k) { Book.slider(ctr, k[1], 0, 1, 0.01, v[k[0]], function (x) { v[k[0]] = x; draw(); }); });
    Book.button(ctr, 'one-token target', function () { one = !one; this.textContent = one ? 'two-token target' : 'one-token target'; draw(); });
    function draw() {
      const p = v.p, q = 1 - p, seq = one ? p * v.a1 + q * v.b1 : p * v.a1 * v.a2 + q * v.b1 * v.b2, tok = one ? p * v.a1 + q * v.b1 : (p * v.a1 + q * v.b1) * (p * v.a2 + q * v.b2);
      U.hbars(box, [{ label: 'RAG-Sequence', value: seq, text: U.f(seq, 4), color: C.seq }, { label: 'RAG-Token', value: tok, text: U.f(tok, 4), color: C.tok }], { min: 0, max: 1, lw: 120, ticks: [0, 0.5, 1] });
      note.innerHTML = one ? 'One token: both are p(z₁)p(y₁|z₁) + p(z₂)p(y₁|z₂) = ' + U.f(seq, 4) + '.' : 'Sequence: ' + U.f(p, 2) + '·' + U.f(v.a1, 2) + '·' + U.f(v.a2, 2) + ' + ' + U.f(q, 2) + '·' + U.f(v.b1, 2) + '·' + U.f(v.b2, 2) + ' = ' + U.f(seq, 4) + '. Token: (' + U.f(p * v.a1 + q * v.b1, 3) + ')·(' + U.f(p * v.a2 + q * v.b2, 3) + ') = ' + U.f(tok, 4) + '. ' + (tok > seq + 1e-9 ? 'RAG-Token is higher: it combines passages.' : Math.abs(tok - seq) < 1e-9 ? 'Equal.' : 'RAG-Sequence is higher: one passage explains both tokens.');
    }
    draw();
  };

  // ---------- posteriors ----------
  W.posteriorDemo = function (host) {
    Book.head(host, 'Where the evidence was', 'For the true answer, the trained toy RAG-Token’s prior p(z|x), the RAG-Sequence posterior p(z|x,y) and the RAG-Token posterior at each output token, all from the same five passages (toy). Darker = more weight.');
    if (!need(host, 'qa-tok')) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''), Qs = L.pickQA(15); let qi = 0;
    Book.select(ctr, 'question', qMenu(Qs), 0, function (v) { qi = +v; draw(); });
    function draw() {
      const q = Qs[qi], m = L.model('qa-tok'), y = RG.target(q.y), rs = m.example(q.x, y, false, 1, { mode: 'seq' }), rt = m.example(q.x, y, false, 1, { mode: 'tok' }), toks = RG.toks(y).concat(['</s>']);
      const cell = function (p) { return '<span style="display:inline-block;min-width:44px;padding:1px 4px;border-radius:3px;background:' + U.rgba('#dd7a1f', 0.08 + 0.85 * p) + '">' + U.f(p, 2) + '</span>'; };
      box.innerHTML = '';
      U.table(box, ['z', 'passage', 'prior', 'Seq posterior'].concat(toks.map(function (t) { return '<code>' + U.esc(t) + '</code>'; })), rs.ids.map(function (id, z) {
        return [z + 1, L.pHtml(L.P[id], has(id, q) ? q.answers : null), cell(rs.prior[z]), cell(rs.post[z])].concat(rt.post.map(function (pi) { return cell(pi[z]); }));
      }));
      note.innerHTML = 'Question: <b>' + U.esc(q.x) + '</b> → ' + U.esc(q.y) + '. Columns after “Seq posterior” are the RAG-Token posteriors per output token. The end token &lt;/s&gt; is often explained equally well by every passage, so its posterior stays close to the prior.';
    }
    draw();
  };

  // ---------- the gradient: one real step on the question encoder ----------
  W.gradDemo = function (host) {
    Book.head(host, 'Prior minus posterior, one step', 'The pre-trained toy generator with the toy DPR retriever, before any RAG training. For one question, the RAG-Sequence loss is back-propagated through both. The retriever’s score gradients are p(z|x) − p(z|x,y). Take a gradient step on the question encoder alone and watch the prior move toward the posterior (toy).');
    if (!need(host, 'pre')) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''), Qs = L.pickQA(15); let qi = 0, lr = 0.02, m = null, steps = 0;
    Book.select(ctr, 'question', qMenu(Qs), 0, function (v) { qi = +v; reset(); });
    Book.slider(ctr, 'step size', 0.005, 0.1, 0.005, lr, function (v) { lr = v; });
    Book.button(ctr, 'take a step', function () { step(); });
    Book.button(ctr, 'reset', function () { reset(); });
    let ids0 = null;
    function reset() { m = L.untrained('seq', true); steps = 0; ids0 = null; draw(); }
    function step() {
      const q = Qs[qi]; m.gen.P.zero(); m.ret.q.P.zero(); m.example(q.x, RG.target(q.y), true, 1);
      m.ret.q.P.list.forEach(function (t) { if (t.g) for (let i = 0; i < t.v.length; i++) t.v[i] -= lr * t.g[i]; });
      steps++; draw();
    }
    function draw() {
      const q = Qs[qi], r = m.example(q.x, RG.target(q.y), false); if (!ids0) ids0 = r.ids;
      box.innerHTML = '';
      U.table(box, ['z', 'passage', 'prior p(z|x)', 'posterior p(z|x,y)', '∂L/∂s_z = prior − posterior', 'generator weight'], r.ids.map(function (id, z) {
        const g = r.prior[z] - r.post[z];
        return [z + 1, L.pHtml(L.P[id], has(id, q) ? q.answers : null), U.f(r.prior[z], 3), U.f(r.post[z], 3), '<b style="color:' + (g < 0 ? C.ok : C.bad) + '">' + U.f(g, 3) + '</b>', U.f(r.post[z], 3)];
      }));
      note.innerHTML = 'Steps taken on the question encoder: <b>' + steps + '</b> (plain gradient descent, generator left unchanged). Loss −log p(y|x) = ' + U.f(r.loss, 3) + '. Negative entries (green) raise that passage’s score. ' + (r.ids.join() !== ids0.join() ? 'The top 5 has changed since the start: a new passage entered.' : '');
    }
    reset();
  };

  // ---------- why the index is fixed: encoding cost measured in the browser ----------
  W.fixedDocDemo = function (host) {
    Book.head(host, 'What one refresh of the index costs', 'The widget times the toy passage encoder on all ' + L.P.length + ' toy passages in your browser, then scales to the paper’s 21 million passages and to refreshing every N training steps. The toy encoder is far smaller than BERT-base, so the real cost is much higher (toy timing).');
    if (!need(host, 'pre')) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''); let every = 500, ms = null;
    Book.slider(ctr, 'refresh every N steps', 100, 5000, 100, every, function (v) { every = v; draw(); });
    Book.button(ctr, 'time again', function () { ms = null; draw(); });
    function draw() {
      if (ms == null) { const net = new DP.BiEncoder(L.pEnc(), L.pEnc()); ms = L.timeit(function () { L.P.forEach(function (p) { net.embedP(p); }); }).ms / L.P.length; }
      const full = ms * 21e6 / 1000 / 3600, steps = 10000;
      box.innerHTML = '';
      U.table(box, ['', 'value'], [['toy encoder, per passage (this browser)', U.f(ms, 2) + ' ms'], ['all ' + L.P.length + ' toy passages', U.f(ms * L.P.length, 0) + ' ms'], ['21 million passages at the toy’s speed', U.f(full, 1) + ' hours'], ['refreshes in ' + U.int(steps) + ' training steps', Math.floor(steps / every)], ['re-encoding time over those steps', U.f(full * Math.floor(steps / every), 0) + ' hours']]);
      note.innerHTML = 'RAG avoids all of it: the document encoder and the index stay fixed, only q(x) moves.';
    }
    draw();
  };

  // ---------- the recipe ----------
  W.recipeTable = function (host) {
    Book.head(host, 'Paper, released code, toy', 'Each training setting with its source. “—” means the source does not say. The toy’s values come from the stored runs.');
    const box = el('div', null, host), c = TRc(), F = PD.finetune;
    U.table(box, ['setting', 'paper', 'released code (finetune.sh)', 'toy'], [
      ['loss', '−log p(y|x), marginal over top K', 'get_nll (both models)', 'same, exact gradients'],
      ['optimiser', 'Adam', 'AdamW, ε 10⁻⁸, weight decay ' + F.weightDecay, 'Adam, no weight decay'],
      ['learning rate', '—', F.lr + ', ' + F.sched + ' decay, ' + F.warmup + ' warm-up steps', c.lrG ? 'generator ' + c.lrG + ', question encoder ' + c.lrQ + ', linear decay' : '—'],
      ['retrieved passages K', PD.setup.kTrain.join(' or '), 'n_docs ' + PD.config.nDocs, c.K || 5],
      ['batch', '—', F.batch + ' per GPU × ' + F.gpus + ' GPUs', c.batch || 8],
      ['label smoothing', '—', F.labelSmoothing, 'none'],
      ['dropout', '—', F.dropout + ' (and attention ' + F.dropout + ')', 'none'],
      ['gradient clipping', '—', F.maxGradNorm, 'global norm 1'],
      ['trained parts', 'BERT_q and BART', 'question encoder and generator', 'toy question encoder and toy generator'],
      ['hardware', PD.appC.gpus + ' × ' + PD.appC.gpuMem + ' ' + PD.appC.gpu + ', mixed precision', 'fp16', 'one CPU core per run']]);
  };

  // ---------- decoding RAG-Token step by step ----------
  W.decodeTok = function (host) {
    Book.head(host, 'Greedy RAG-Token decoding, one step at a time', 'At each step the trained toy RAG-Token runs the generator on all five passage inputs with the same prefix, mixes the five next-token distributions with p(z|x), and keeps the most likely token. Press “next token” (toy).');
    if (!need(host, 'qa-tok')) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''), Qs = L.pickQA(15); let qi = 0, out = [], done = false;
    Book.select(ctr, 'question', qMenu(Qs), 0, function (v) { qi = +v; out = []; done = false; draw(); });
    Book.button(ctr, 'next token', function () { if (!done) { stepOnce(); } draw(); });
    Book.button(ctr, 'restart', function () { out = []; done = false; draw(); });
    let last = null;
    function dists() { const m = L.model('qa-tok'), c = m.prepare(Qs[qi].x, 5); return { c: c, ds: c.inps.map(function (inp) { return RG.nextDist(m.gen, inp, out); }) }; }
    function stepOnce() { const d = dists(), mix = d.ds[0].map(function (_, j) { return sum(d.ds.map(function (row, z) { return d.c.prior[z] * row[j]; })); }); let b = 0; mix.forEach(function (p, j) { if (p > mix[b]) b = j; }); if (b === RG.EOS) done = true; else out.push(b); last = b; }
    function draw() {
      const d = dists(), mix = d.ds[0].map(function (_, j) { return sum(d.ds.map(function (row, z) { return d.c.prior[z] * row[j]; })); });
      const top = mix.map(function (p, j) { return [p, j]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 4).map(function (x) { return x[1]; });
      box.innerHTML = '';
      U.table(box, ['', 'p(z|x)'].concat(top.map(function (j) { return '<code>' + U.esc(RG.vocab[j]) + '</code>'; })), d.ds.map(function (row, z) {
        return ['z' + (z + 1) + ' · ' + U.esc(L.P[d.c.ids[z]].title), U.f(d.c.prior[z], 3)].concat(top.map(function (j) { return U.f(row[j], 3); }));
      }).concat([{ cells: ['<b>mixture p′</b>', ''].concat(top.map(function (j) { return '<b>' + U.f(mix[j], 3) + '</b>'; })) }]));
      note.innerHTML = 'Question: <b>' + U.esc(Qs[qi].x) + '</b>. Output so far: <code>' + U.esc(RG.toks(out).join(' ') || '(empty)') + '</code>' + (done ? ' · finished (&lt;/s&gt; chosen): <b>' + U.esc(RG.text(out)) + '</b> ' + (RG.em(RG.text(out), Qs[qi].answers) ? '<span class="ok">right</span>' : '<span class="bad">wrong</span>') : ' · the table shows the next step’s four best tokens.');
    }
    draw();
  };

  // ---------- decoding RAG-Sequence: candidates, Thorough and Fast ----------
  W.decodeSeq = function (host) {
    Book.head(host, 'Thorough and Fast Decoding', 'The trained toy RAG-Sequence decodes greedily under each passage, collects the distinct outputs, and scores each by the marginal. Thorough runs extra passes to score every candidate under every passage; Fast counts 0 where a passage did not produce the candidate (toy).');
    if (!need(host, 'qa-seq')) return;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.note(host, ''), Qs = L.pickQA(15).concat(L.T.qa.test.slice(60, 75)); let qi = 0;
    Book.select(ctr, 'question', qMenu(Qs), 0, function (v) { qi = +v; draw(); });
    function draw() {
      const q = Qs[qi], m = L.model('qa-seq'), th = m.generate(q.x, { maxlen: 8 }), fa = m.generate(q.x, { maxlen: 8, decode: 'fast' }), fmap = {};
      fa.cands.forEach(function (c) { fmap[c.ids.join()] = c.logp; });
      box.innerHTML = '';
      U.table(box, ['candidate', 'produced by passages', 'log p(y|x,z) per passage (Thorough)', 'Thorough log p(y|x)', 'Fast'], th.cands.map(function (c) {
        return ['<b>' + U.esc(RG.text(c.ids)) + '</b>', c.from.map(function (z) { return z + 1; }).join(', '), c.per.map(function (v, z) { return (c.from.indexOf(z) >= 0 ? '<b>' : '') + U.f(v, 1) + (c.from.indexOf(z) >= 0 ? '</b>' : ''); }).join(' · '), U.f(c.logp, 3), U.f(fmap[c.ids.join()], 3)];
      }));
      const T = RG.text(th.ids), F = RG.text(fa.ids);
      note.innerHTML = 'Question: <b>' + U.esc(q.x) + '</b> (true ' + U.esc(q.y) + '). Thorough picks <b>' + U.esc(T) + '</b>, Fast picks <b>' + U.esc(F) + '</b>' + (T === F ? ' (the same).' : ' (they differ).') + ' Extra forward passes for Thorough: ' + sum(th.cands.map(function (c) { return 5 - c.from.length; })) + '.';
    }
    draw();
  };

  // ---------- index memory ----------
  W.indexCost = function (host) {
    Book.head(host, 'How much memory an index needs', 'Raw vector storage = passages × dimensions × bytes per number. The HNSW graph and the passage text come on top. The paper’s figures: about 100 GB of CPU memory for all of Wikipedia, 36 GB with compression.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host); let n = 21, d = 768, b = 4;
    Book.slider(ctr, 'passages (millions)', 1, 100, 1, n, function (v) { n = v; draw(); });
    Book.slider(ctr, 'dimensions', 64, 1024, 64, d, function (v) { d = v; draw(); });
    Book.select(ctr, 'bytes per number', [{ value: 4, label: '4 (float32)' }, { value: 2, label: '2 (float16)' }, { value: 1, label: '1 (8-bit code)' }], b, function (v) { b = +v; draw(); });
    function draw() {
      const gb = n * 1e6 * d * b / 1e9, toy = L.P.length * L.D()[0].length * 4;
      box.innerHTML = '';
      U.table(box, ['', 'value'], [['numbers stored', (n * d / 1000).toFixed(2) + ' billion'], ['raw vectors', '<b>' + U.f(gb, 1) + ' GB</b>'], ['paper (Appendix C)', '≈ ' + PD.appC.indexRAM + ' GB, ' + PD.appC.indexRAMcompressed + ' GB compressed'], ['paper (Appendix G)', '15.3 billion values, which “can be easily be stored at 8-bit floating point precision”'], ['this book’s toy index', L.P.length + ' × ' + L.D()[0].length + ' × 4 bytes = ' + U.f(toy / 1024, 1) + ' KB']]);
    }
    draw();
  };

  // ---------- parameter counts ----------
  W.paramsBars = function (host) {
    Book.head(host, 'Parameters, on a log scale', 'Trainable parameters of RAG and the models it is compared with (Appendix G), and the toy’s parts counted from the loaded models. Bars use a log scale: each grid line is ten times the last.');
    const box = el('div', null, host), note = U.note(host, '');
    const rows = [['T5-11B (closed book)', 11000e6, C.closed], ['T5-large', 770e6, C.closed], ['RAG total (App. G)', 626e6, C.seq], ['BART-large', 406e6, C.seq], ['BERT-base query encoder', 110e6, C.seq], ['BERT-base document encoder (fixed)', 110e6, C.prior]];
    if (L.has('pre')) { const g = L.gen('pre').P.count(), q = L.dprQ().P.list.reduce(function (s, t) { return s + t.v.length; }, 0); rows.push(['toy generator', g, C.tok], ['toy question encoder', q, C.tok]); }
    U.hbars(box, rows.map(function (r) { return { label: r[0], value: Math.log10(r[1]), text: r[1] >= 1e9 ? U.f(r[1] / 1e9, 1) + 'B' : r[1] >= 1e6 ? U.f(r[1] / 1e6, 0) + 'M' : U.f(r[1] / 1e3, 0) + 'K', color: r[2] }; }), { min: 4, max: 10.5, lw: 210, ticks: [4, 5, 6, 7, 8, 9, 10], tickFmt: function (t) { return U.p10(t); } });
    note.innerHTML = 'Natural Questions exact match: T5-large 28.9, T5-11B 34.5, RAG-Sequence 44.5 [Appendix G, Table 1].';
  };

  // ---------- retrieval collapse: stored toy runs with an untrained question encoder ----------
  W.collapseDemo = function (host) {
    Book.head(host, 'Does retrieval learn, or collapse?', 'Toy runs whose question encoder starts from the pre-trained toy BERT, not from DPR, so retrieval begins almost random. Per run: answer recall in the top 5, and how many different passages rank first across the test questions (a collapsed retriever returns the same few for every question). Seeds are separate runs (toy).');
    const R = window.TR && window.TR.runs; if (!R) { U.note(host, 'The stored toy runs did not load.'); return; }
    const box = el('div', null, host), note = U.note(host, ''), rows = [];
    Object.keys(R).filter(function (k) { return /^qa-(seq|tok)-qbase@/.test(k) || /^qa-(seq|tok)-dpr@/.test(k); }).sort().forEach(function (k) {
      const r = R[k]; if (r.recall0 == null) return;
      rows.push([k.replace('@', ' · seed '), U.pct(r.recall0, 1) + ' → <b>' + U.pct(r.recallK[3], 1) + '</b>', U.pct(r.distinct0, 0) + ' → <b>' + U.pct(r.distinct1, 0) + '</b>', U.pct(r.test, 1)]);
    });
    U.table(box, ['run', 'recall@5 before → after', 'distinct first passages', 'test EM'], rows);
    note.innerHTML = '“Distinct first passages” = different top-1 passages ÷ test questions; the ' + L.T.qa.test.length + ' test questions have ' + new Set(L.T.qa.test.map(function (q) { return q.gold; })).size + ' different gold passages (' + U.pct(new Set(L.T.qa.test.map(function (q) { return q.gold; })).size / L.T.qa.test.length, 0) + ').';
  };

  // ---------- code map ----------
  W.codeMap = function (host) {
    Book.head(host, 'Where everything lives', 'The released implementation (HuggingFace Transformers v3.5.0, commit 818878d) and the toy file that does the same job. Pick a part.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host);
    const M = [
      ['retrieval scores', 'src/transformers/modeling_rag.py', 586, 588, 'RagModel.forward: doc_scores = bmm(q, retrieved_doc_embeds)', 'RG.Dense.prototype.retrieve'],
      ['generator input', 'src/transformers/retrieval_rag.py', 478, 489, 'postprocess_docs / cat_input_and_doc: title / text // input', 'RG.genInput'],
      ['index search', 'src/transformers/retrieval_rag.py', 516, 533, 'RagRetriever._main_retrieve → index.get_top_docs (FAISS)', 'exact inner products over all passages'],
      ['RAG-Sequence loss', 'src/transformers/modeling_rag.py', 916, 973, 'RagSequenceForGeneration.get_nll: logsumexp over docs', 'RG.Model.example, mode seq'],
      ['RAG-Token marginal', 'src/transformers/modeling_rag.py', 1078, 1088, 'RagTokenForGeneration.marginalize', 'RG.Model.example, mode tok'],
      ['RAG-Token loss', 'src/transformers/modeling_rag.py', 1459, 1493, 'RagTokenForGeneration.get_nll', 'RG.Model.example, mode tok'],
      ['RAG-Sequence decoding', 'src/transformers/modeling_rag.py', 820, 914, 'RagSequenceForGeneration.generate: beams per doc, dedup, rescoring', 'RG.Model.generate (greedy per passage)'],
      ['defaults', 'src/transformers/configuration_rag.py', 83, 120, 'RagConfig: n_docs 5, separators, max_combined_length 300', 'RG.genInput, K = 5'],
      ['exact match', 'examples/rag/utils.py', 181, 217, 'normalize_answer, exact_match_score', 'RG.norm, RG.em'],
      ['fine-tuning run', 'examples/rag/finetune.sh', 1, 34, 'example hyper-parameters', 'RG.trainer']];
    let k = 0;
    Book.select(ctr, 'part', M.map(function (m, i) { return { value: i, label: m[0] }; }), 0, function (v) { k = +v; draw(); });
    function draw() {
      const m = M[k]; box.innerHTML = '';
      U.table(box, ['part', 'released code', 'what it does', 'toy (rag.js)'], M.map(function (r, i) { return { cls: i === k ? 'hl' : '', cells: [i === k ? '<b>' + r[0] + '</b>' : r[0], '<a href="' + G2 + r[1] + '#L' + r[2] + '-L' + r[3] + '" target="_blank" rel="noopener">' + r[1].split('/').pop() + ' L' + r[2] + '–' + r[3] + '</a>', r[4], '<code>' + r[5] + '</code>'] }; }));
    }
    draw();
  };
})();
