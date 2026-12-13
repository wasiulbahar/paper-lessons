/* Part I widgets: the toy's texts and tools (toolworld.js), what a stored toy predicts, its loss, what it cannot know,
   and the prompts that make a model annotate text. TH: small helpers shared with the other widget files. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, T = window.TW;
  const TH = window.TH = {};
  TH.GOOD = '#2f855a'; TH.BAD = '#c0392b';
  /* a text of the toy world: type select + "another text" */
  TH.docPicker = function (ctr, cb, o) {
    o = o || {}; let type = o.type || 'math', seed = o.seed || 3, cur;
    const types = (o.types || ['math', 'fact', 'day', 'filler']).map(function (t) { return { value: t, label: { math: 'arithmetic', fact: 'capital', day: 'weekday', filler: 'no tool needed' }[t] }; });
    function make() { const r = GC.rng(seed * 7919 + 13); cur = type === 'math' ? T.docMath(r) : type === 'fact' ? T.docFact(r) : type === 'day' ? T.docDay(r) : T.docFiller(r); cb(cur); }
    Book.select(ctr, 'text', types, type, function (v) { type = v; make(); });
    Book.button(ctr, 'another text', function () { seed++; make(); });
    make();
    return { get: function () { return cur; }, set: function (d) { cur = d; cb(cur); } };
  };
  /* words as HTML; calls ([ … ]) highlighted, word i marked */
  TH.html = function (words, o) {
    o = o || {}; let inCall = false;
    return words.map(function (w, i) {
      let s = U.esc(w);
      if (w === '[') inCall = true;
      if (inCall) s = '<span class="tE">' + s + '</span>';
      if (w === ']') inCall = false;
      if (o.mark === i) s = '<b class="tQ" style="text-decoration:underline">' + s + '</b>';
      return s;
    }).join(' ');
  };
  /* parse typed words; returns {w} or {err} */
  TH.parse = function (s) {
    const w = s.trim().split(/\s+/).filter(Boolean), bad = w.filter(function (x) { return T.ID[x] == null; });
    return bad.length ? { err: 'not in the toy’s vocabulary: ' + bad.slice(0, 5).map(U.esc).join(', ') } : { w: w };
  };
  TH.slot = function (d) { return d.slots.length ? d.slots[0][0] : d.w.length - 1; };
  TH.need = function (host, names) { for (const n of names) if (!GC.has(n)) { GC.bad(host, 'the stored toy ' + n + ' (toy-weights.js) is missing'); return false; } return true; };

  /* ---------------- cover and Chapter 1: the same text, a plain toy and a Toolformer toy ---------------- */
  function ask(host, title, desc, withInput) {
    Book.head(host, title, desc);
    if (!TH.need(host, [GC.BASE, GC.MAIN])) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px' }, host);
    let inp = null;
    const pk = TH.docPicker(ctr, draw, { type: 'fact', seed: 11 });
    if (withInput) {
      const row = el('div', { class: 'controls' }, host);
      inp = el('input', { type: 'text', style: 'flex:1;min-width:200px', value: 'it is' }, row);
      Book.button(row, 'continue my words', function () { const p = TH.parse(inp.value); if (p.err) { out.innerHTML = '<span class="bad">' + p.err + '</span>'; return; } draw(T.docFromWords(p.w.concat(['.']), T.DAYS[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1]), p.w); });
    }
    function col(name, label, d, prompt, allow) {
      const c = el('div', null, out); el('b', { text: label }, c);
      const r = GC.decode(GC.model(name), ['|'].concat(prompt), d, { k: 10, allowApi: allow, maxnew: 4 });
      const a = GC.answer(r.words), truth = d.slots.length ? d.slots[0][3][0] : null;
      el('div', { class: 'traj', html: U.esc(prompt.join(' ')) + ' <b>' + TH.html(r.words) + '</b>' }, c);
      el('div', { class: 'small', html: truth == null ? (r.call ? 'called ' + r.call.tool : 'no call') : (a === truth ? '<span class="ok">✓ ' + U.esc(a) + '</span>' : '<span class="bad">✗ wrote ' + U.esc(a || '–') + ', the text says ' + U.esc(truth) + '</span>') + (r.call ? ' · called <b>' + r.call.tool + '</b>' : ' · no call') }, c);
    }
    function draw(d, words) {
      out.innerHTML = '';
      const prompt = words || d.w.slice(0, TH.slot(d));
      col(GC.BASE, 'Plain toy (never learned tools)', d, prompt, false);
      col(GC.MAIN, 'Toolformer toy (taught itself three tools)', d, prompt, true);
    }
  }
  W.heroDemo = function (host) { ask(host, 'Guess, or ask a tool', 'Two tiny language models trained in this book continue the same unfinished sentence. The second taught itself, by the paper’s method, to call a calculator, a capital lookup and a calendar. Pick a kind of text. Live, toy models.', false); };
  W.askDemo = function (host) { ask(host, 'Ask instead of guessing', 'Pick a text or type your own start (toy words only, e.g. “ana had 23 coins and got 18 more , so ana now has”). Both models continue it greedily; the right one may write a call, which the page runs. The calendar answers with your real weekday.', true); };

  /* ---------------- Chapter 2: next-word probabilities ---------------- */
  W.nextWord = function (host) {
    Book.head(host, 'What comes next?', 'The plain toy reads the text up to the marked word and gives every word of its ' + T.WORDS.length + '-word vocabulary a probability. The eight most likely are shown. Move the position to see where it is sure and where it is not.'.replace('{{VOCAB}}', T.WORDS.length));
    if (!TH.need(host, [GC.BASE])) return;
    const ctr = el('div', { class: 'controls' }, host), txt = el('div', { class: 'traj' }, host), bars = el('div', null, host), note = U.note(host, '');
    let d, pos = 0, sl;
    const pk = TH.docPicker(ctr, function (x) { d = x; pos = TH.slot(d); if (sl) { sl.max = d.w.length - 1; sl.value = pos; } draw(); });
    sl = Book.slider(ctr, 'position', 0, d.w.length - 1, 1, pos, function (v) { pos = v; draw(); });
    function draw() {
      const m = GC.model(GC.BASE), dec = new GC.Dec(m); let lp;
      ['|'].concat(d.w.slice(0, pos)).forEach(function (w) { lp = dec.feed(T.ID[w]); });
      txt.innerHTML = TH.html(d.w, { mark: pos });
      const top = GC.top(lp, 8), p = Math.exp(lp[T.ID[d.w[pos]]]);
      U.hbars(bars, top.map(function (t) { return { label: t[0], value: t[1], text: U.pct(t[1], 1), color: t[0] === d.w[pos] ? TH.GOOD : 'var(--accent)' }; }), { max: 1, lw: 110 });
      let ent = 0; for (let i = 0; i < lp.length; i++) { const q = Math.exp(lp[i]); if (q > 0) ent -= q * lp[i]; }
      note.innerHTML = 'The actual word <b>' + U.esc(d.w[pos]) + '</b> got probability <b>' + U.pct(p, 1) + '</b>. Spread of the prediction (entropy): ' + U.f(ent) + ' nats, like choosing among about ' + U.f(Math.exp(ent), 1) + ' equally likely words. Toy numbers.';
    }
    draw();
  };

  /* ---------------- Chapter 3: the loss of a text, word by word ---------------- */
  W.lossDemo = function (host) {
    Book.head(host, 'Surprise, word by word', 'Each bar is −log p of the actual word under the plain toy. Tick the box to put the text’s own tool call and result in front of it, as a note (the way the paper’s filter does): watch which bars shrink.');
    if (!TH.need(host, [GC.BASE])) return;
    const ctr = el('div', { class: 'controls' }, host), bars = el('div', null, host), note = U.note(host, '');
    let d, pre = false;
    TH.docPicker(ctr, function (x) { d = x; draw(); });
    const lab = el('label', null, ctr), cb = el('input', { type: 'checkbox' }, lab); lab.appendChild(document.createTextNode(' tool call and result in front'));
    cb.addEventListener('change', function () { pre = cb.checked; draw(); });
    function draw() {
      const z = pre && d.slots.length ? T.callWords(d.slots[0][1], d.slots[0][2], d.slots[0][3]) : [];
      const lp = GC.logps(GC.model(GC.BASE), ['|'].concat(z, d.w)).slice(z.length);
      const L = -lp.reduce(function (a, b) { return a + b; }, 0);
      U.hbars(bars, d.w.map(function (w, j) { return { label: (j === TH.slot(d) && d.slots.length ? '▶ ' : '') + w, value: -lp[j], text: U.f(-lp[j]), color: j === TH.slot(d) && d.slots.length ? 'var(--accent)' : '#718096' }; }), { max: 8, lw: 100, rowH: 20 });
      note.innerHTML = (z.length ? 'With <code>' + U.esc(z.join(' ')) + '</code> in front: ' : 'Without any call: ') + 'total loss <b>' + U.f(L) + '</b> nats over ' + d.w.length + ' words, perplexity exp(L/n) = <b>' + U.f(Math.exp(L / d.w.length)) + '</b>. ▶ marks the word a tool could supply. Toy numbers.';
    }
  };

  /* ---------------- Chapter 4: what the plain toy cannot know ---------------- */
  W.knowDemo = function (host) {
    Book.head(host, 'What the plain toy knows', 'Greedy answers of the plain toy on 300 capital questions (one per country, ordered from the most to the least frequent in its training text), 150 sums and products, and 140 weekdays. Computed in your browser. Toy numbers.');
    if (!TH.need(host, [GC.BASE])) return;
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.note(host, '');
    const run = Book.button(ctr, 'test the plain toy', go);
    function ans(m, d) { const r = GC.decode(m, ['|'].concat(d.w.slice(0, TH.slot(d))), d, { allowApi: false, maxnew: 1 }); return GC.answer(r.words) === d.slots[0][3][0]; }
    function go() {
      run.disabled = true; const m = GC.model(GC.BASE), r = GC.rng(5), buckets = [[0, 10], [10, 50], [50, 100], [100, 200], [200, 300]], acc = buckets.map(function () { return [0, 0]; });
      let i = 0, mth = [0, 0], day = [0, 0];
      U.run(function () {
        for (let s = 0; s < 20 && i < 590; s++, i++) {
          if (i < 300) { const d = T.docFact(r, T.COUNTRIES[i]), b = buckets.findIndex(function (q) { return i >= q[0] && i < q[1]; }); acc[b][1]++; if (ans(m, d)) acc[b][0]++; }
          else if (i < 450) { mth[1]++; if (ans(m, T.docMath(r))) mth[0]++; }
          else { day[1]++; if (ans(m, T.docDay(r))) day[0]++; }
        }
        return i < 590;
      }, function () {
        const rows = buckets.map(function (q, b) { return { label: 'capitals, rank ' + (q[0] + 1) + '–' + q[1], value: acc[b][1] ? acc[b][0] / acc[b][1] : 0, text: acc[b][0] + '/' + acc[b][1] }; });
        rows.push({ label: 'arithmetic', value: mth[1] ? mth[0] / mth[1] : 0, text: mth[0] + '/' + mth[1], color: '#b7791f' });
        rows.push({ label: 'weekday', value: day[1] ? day[0] / day[1] : 0, text: day[0] + '/' + day[1], color: '#6b46c1' });
        U.hbars(out, rows, { max: 1, lw: 170, ref: 1 / 7 });
      }, function () {
        run.disabled = false;
        note.innerHTML = 'A country of rank 1 appears about ' + U.int(T.seen(0)) + ' times in the plain toy’s 300,000 training texts; rank 100 about ' + U.f(T.seen(99), 0) + ' times, rank 300 about ' + U.f(T.seen(299), 1) + '. The dashed line is 1/7, guessing a weekday.';
      });
    }
  };

  /* ---------------- Chapter 5: the toy's tools ---------------- */
  W.toolBench = function (host) {
    Book.head(host, 'Text in, text out', 'Write a call for one of the toy’s tools and run it. The call is shown as the three sequences of §2: the call alone e(c), the call with its result e(c, r), and with an empty result e(c, ε). The paper’s Table 1 is below.');
    const ctr = el('div', { class: 'controls' }, host);
    let tool = 'Calc';
    Book.select(ctr, 'tool', T.TOOLS.map(function (t) { return { value: t, label: { Calc: 'Calc (calculator)', QA: 'QA (capital of a country)', Cal: 'Cal (calendar)' }[t] }; }), tool, function (v) { tool = v; inp.value = { Calc: '23 + 18', QA: T.COUNTRIES[120], Cal: '' }[v]; draw(); });
    const inp = el('input', { type: 'text', value: '23 + 18', style: 'width:160px' }, ctr);
    let day = T.DAYS[2];
    Book.select(ctr, 'today is', T.DAYS, day, function (v) { day = v; draw(); });
    Book.button(ctr, 'run', draw);
    const out = el('div', { class: 'traj' }, host), tb = el('div', null, host);
    U.table(tb, ['API', 'Input', 'Output'], PD.t1.map(function (r) { return [r[0], U.esc(r[1]), U.esc(r[2])]; }));
    el('div', { class: 'small', html: 'Table 1 of the paper (arXiv v1), quoted.' }, tb);
    function draw() {
      const args = inp.value.trim() ? inp.value.trim().split(/\s+/) : [], res = T.execute(tool, args, { day: day });
      out.innerHTML = 'e(c)    = ' + U.esc(T.callWords(tool, args).join(' ')) + '\ne(c, r) = ' + (res ? '<b class="ok">' + U.esc(T.callWords(tool, args, res).join(' ')) + '</b>' : '<span class="bad">no result: the tool returns nothing for this input</span>') + '\ne(c, ε) = ' + U.esc(T.callWords(tool, args, null, true).join(' '));
    }
    draw();
  };

  /* ---------------- Chapter 7: the prompts P(x) ---------------- */
  W.promptBrowser = function (host) {
    Book.head(host, 'The prompt that makes a model annotate', 'The paper’s question-answering prompt (Figure 3) and the four prompts of the open reimplementation, with a text of your choice put in place of x. Last: what the toy learned to do instead, an annotation line with a call in it.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'traj', style: 'max-height:380px' }, host), note = U.note(host, '');
    const RP = window.RP || {}, opts = [{ value: 'paper', label: 'paper, Figure 3 (QA)' }].concat(['calculator_prompt', 'wikipedia_search_prompt', 'machine_translation_prompt', 'calendar_prompt'].filter(function (k) { return RP[k]; }).map(function (k) { return { value: k, label: 'reimplementation: ' + k.replace('_prompt', '').replace(/_/g, ' ') }; })).concat([{ value: 'toy', label: 'the toy’s annotation format' }]);
    let which = 'paper';
    Book.select(ctr, 'prompt', opts, which, function (v) { which = v; draw(); });
    const inp = el('input', { type: 'text', value: 'Out of 1400 participants, 400 (or 29%) passed the test.', style: 'flex:1;min-width:220px' }, ctr);
    inp.addEventListener('input', draw);
    function draw() {
      const x = inp.value;
      if (which === 'toy') {
        const d = T.docMath(GC.rng(4)), s = d.slots[0];
        const ann = ['|', 'ann', ':'].concat(d.w.slice(0, s[0]), T.callWords(s[1], s[2]), d.w.slice(s[0]));
        out.innerHTML = TH.html(ann);
        note.innerHTML = 'The toy cannot follow a prompt (Chapter 7’s text explains why), so a quarter of its texts with a slot are written like this, with a call by an imperfect annotator. Reading “| ann :” then puts the toy in the mood to write calls, as P(x) does for GPT-J.';
        return;
      }
      const p = which === 'paper' ? PD.promptQA.replace(/Input: x\nOutput:$/, 'Input: ' + x + '\nOutput:') : RP[which].split(RP.input_tag).join(x);
      out.textContent = p;
      note.innerHTML = which === 'paper' ? 'Quoted from the paper, Figure 3; all prompts are in its Appendix A.2. GPT-J reads this and continues after “Output:”.' : 'From toolformer-pytorch’s prompts.py at commit 27e6332 (MIT); its placeholder ' + U.esc(RP.input_tag || '') + ' is replaced by your text.';
    }
    draw();
  };
  /* ---------------- Chapter 3: loss and perplexity from probabilities you choose ---------------- */
  W.pplCalc = function (host) {
    Book.head(host, 'From probabilities to loss and perplexity', 'Set the probability a model gave to each of four actual words. The page adds up −log p and turns the average into a perplexity.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', { class: 'traj' }, host), ps = [0.5, 0.9, 0.1, 0.7];
    ps.forEach(function (v, i) { Book.slider(ctr, 'p(word ' + (i + 1) + ')', 0.01, 1, 0.01, v, function (x) { ps[i] = x; draw(); }, function (x) { return x.toFixed(2); }); });
    function draw() {
      const t = ps.map(function (p) { return -Math.log(p); }), L = t.reduce(function (a, b) { return a + b; }, 0);
      out.innerHTML = t.map(function (v, i) { return '−log ' + ps[i].toFixed(2) + ' = ' + v.toFixed(3); }).join('\n') + '\n<b>L = ' + L.toFixed(3) + ' nats</b>, average ' + (L / 4).toFixed(3) + ', <b>perplexity exp(L/4) = ' + Math.exp(L / 4).toFixed(2) + '</b>  (all four certain: 1)';
    }
    draw();
  };
})();
