/* Part III widgets (the method): cotAnatomy, fourProps, promptViewer, answerParse. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;

  // Ch. 18: the three parts of an exemplar, for a typed problem, in every style
  W.cotAnatomy = function (host) {
    Book.head(host, 'Input, chain of thought, output', 'Type a Step World problem. The widget writes the exemplar in the chosen style and colours its three parts. Compare the lengths of the styles.');
    let text = '13 +1 /2 +1', style = 'cot';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    const inp = el('input', { type: 'text', value: text, style: 'width:14em;font-family:var(--font-mono)' }, ctr);
    inp.addEventListener('input', function () { text = inp.value; draw(); });
    GC.styleSel(ctr, style, function (v) { style = v; draw(); });
    function draw() {
      box.innerHTML = ''; const p = SW.read(text); if (typeof p === 'string') { GC.bad(note, p); return; }
      const qn = SW.question(p).length, a = SW.answer(p, style), soAt = a.indexOf('so'), w = SW.question(p).concat(a), hi = {};
      w.forEach(function (_, i) { const j = i - qn; hi[i] = i < qn ? U.rgba(C.blue, 0.15) : j >= soAt && j < soAt + 3 ? U.rgba(C.green, 0.3) : U.rgba(C.orange, 0.25); });
      GC.chips(box, w, { hi: hi });
      U.legend(box, [{ name: 'input', color: C.blue }, { name: 'chain of thought (or its stand-in)', color: C.orange }, { name: 'output', color: C.green }]);
      const lens = SW.STYLES.map(function (s) { return { s: s, n: SW.answer(p, s).length }; });
      U.hbars(el('div', null, box), lens.map(function (x) { return { label: SW.NAMES[x.s], value: x.n, color: x.s === style ? C.orange : 'var(--muted)', note: x.n + ' tokens' }; }), { min: 0, lw: 230, rowH: 20 });
      note.innerHTML = p.ops.length + ' step' + (p.ops.length > 1 ? 's' : '') + '; answer ' + p.vals[p.vals.length - 1] + '. In this style the answer part is ' + a.length + ' tokens. Writer A’s chain costs 5 tokens per step; “dots” is exactly as long but says nothing; “after” has the same chain behind the answer.';
    }
    draw();
  };

  // Ch. 19: the four properties, each checked on the toy world
  W.fourProps = function (host) {
    Book.head(host, 'The four properties, checked one by one', 'Pick a property. Each panel computes something about a Step World chain to make the property concrete.');
    let prop = 0, text = '6 x2 -3 /2 +8', bad = 2;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'property:', [{ value: 0, label: '1. more computation for harder problems' }, { value: 1, label: '2. a window for debugging' }, { value: 2, label: '3. any task in words' }, { value: 3, label: '4. only a prompt, no training' }], prop, function (v) { prop = +v; draw(); });
    const inp = el('input', { type: 'text', value: text, style: 'width:13em;font-family:var(--font-mono)' }, ctr);
    inp.addEventListener('input', function () { text = inp.value; draw(); });
    Book.slider(ctr, 'corrupt step', 1, 6, 1, bad, function (v) { bad = v; draw(); });
    function draw() {
      box.innerHTML = ''; const p = SW.read(text); if (typeof p === 'string') { GC.bad(note, p); return; }
      const k = p.ops.length;
      if (prop === 0) {
        U.hbars(box, [1, 2, 3, 4, 5, 6].map(function (j) { return { label: j + ' step' + (j > 1 ? 's' : ''), value: 5 * j + 3, color: j === k ? C.orange : C.green, note: (5 * j + 3) + ' answer tokens vs 3 direct' }; }), { min: 0, max: 36, lw: 80, rowH: 20 });
        note.innerHTML = 'Your problem has ' + k + ' steps: a chain gives ' + (5 * k + 3) + ' passes before the answer is complete, the direct answer 3. The budget grows with the problem; the direct budget does not.';
      } else if (prop === 1) {
        const b = Math.min(bad, k), chain = SW.steps(p, 'cot'), vals = p.vals.slice(); vals[b] = (vals[b] + 3) % 20;
        for (let i = b; i < k; i++) vals[i + 1] = SW.legal(vals[i], p.ops[i]) ? SW.apply(vals[i], p.ops[i]) : vals[i];
        const wrong = []; p.ops.forEach(function (o, i) { wrong.push(String(vals[i]), o, '=', String(vals[i + 1]), ';'); });
        let first = -1; for (let i = 0; i < k && first < 0; i++) if (SW.apply(vals[i], p.ops[i]) !== vals[i + 1]) first = i;
        const hi = {}; if (first >= 0) for (let j = first * 5; j < first * 5 + 5; j++) hi[j] = U.rgba(C.red, 0.3);
        GC.chips(box, wrong.concat(['so', String(vals[k]), '.']), { hi: hi });
        note.innerHTML = 'A chain with a slip in step ' + b + '. Checking each line “a op = b” on its own finds the first wrong line: <b>step ' + (first + 1) + '</b> (' + vals[first] + ' ' + p.ops[first] + ' is ' + SW.apply(vals[first], p.ops[first]) + ', not ' + vals[first + 1] + '). Later lines are correct given their input; only the chain shows where it went wrong. A direct answer ' + vals[k] + ' would only say “wrong”. (The correct chain: ' + chain.join(' ') + '.)';
      } else if (prop === 2) {
        U.table(box, ['task', 'one written step looks like'], [['Step World', p.start + ' ' + p.ops[0] + ' = ' + p.vals[1] + ' ;'], ['GSM8K', '“2 cans of 3 tennis balls each is 6 tennis balls.”'], ['Coin flip', '“The coin was flipped by Maybelle.”'], ['Last letters', '“The last letter of “Lady” is “y”.”'], ['Sports', '“Joao Moutinho is a soccer player.”']]);
        note.innerHTML = 'Any task whose steps can be written as words can, in principle, be given a chain (examples from the paper’s Figure 3).';
      } else {
        const ex = GC.has() ? GC.fixed() : [], toks = ex.reduce(function (s, e) { return s + SW.item(e, 'cot').length; }, 0);
        note.innerHTML = 'Switching the toy from standard to chain-of-thought prompting changes 8 exemplars (' + toks + ' tokens of prompt), not one of its ' + (GC.has() ? U.int(GC.info(GC.MAIN).params) : 'many') + ' weights. PaLM 540B needed 8 exemplars, not any of its 540 billion parameters to change.';
      }
    }
    draw();
  };

  // Ch. 20: the fixed exemplars
  W.promptViewer = function (host) {
    Book.head(host, 'The eight fixed exemplars of the toy', 'The same eight problems in any style. These are the toy’s Table 20: used for every experiment unless the experiment changes them.');
    let style = 'cot';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    GC.styleSel(ctr, style, function (v) { style = v; draw(); });
    function draw() {
      box.innerHTML = ''; const ex = GC.fixed(); if (!ex.length) { U.note(box, 'Toy results are missing.'); return; }
      let n = 1; ex.forEach(function (e) { const w = SW.item(e, style); n += w.length; GC.chips(box, w); });
      note.innerHTML = 'Steps: ' + ex.map(function (e) { return e.ops.length; }).join(', ') + '. The whole prompt in this style is ' + n + ' tokens (with the page mark) before the question, out of a window of 256.';
    }
    draw();
  };

  // Ch. 23: answer extraction three ways
  W.answerParse = function (host) {
    Book.head(host, 'Pull the answer out of free text', 'Type any output. Three extractors read it: the paper’s “The answer is N”, GSM8K’s “#### N” rule (the dataset’s own regular expression), and this book’s toy rule “so N”.');
    let text = 'They bought 6 more apples, so they have 3 + 6 = 9. The answer is 9.';
    const inp = el('textarea', { rows: 2, style: 'width:100%;font-family:var(--font-mono)' }, host); inp.value = text;
    const box = el('div', null, host), note = U.out(host);
    inp.addEventListener('input', function () { text = inp.value; draw(); });
    function draw() {
      box.innerHTML = '';
      const a = /The answer is\s*\$?(-?[0-9][0-9.,]*)/.exec(text), g = /#### (\-?[0-9\.\,]+)/.exec(text), t = SW.parse(text.split(/\s+/));
      U.table(box, ['extractor', 'rule', 'result'], [['paper prompts', '“The answer is N”', a ? a[1].replace(/,/g, '').replace(/\.$/, '') : '<i>none</i>'], ['GSM8K grader', 'ANS_RE = “#### N”', g ? g[1].replace(/,/g, '') : '<i>[invalid]</i>'], ['toy', 'first “so” then a number 0–19', t == null ? '<i>none</i>' : t]]);
      note.innerHTML = 'Each rule finds only its own marker. That is why exemplars must end the same way every time: the model copies the marker and the scorer depends on it. Try deleting “The answer is”.';
    }
    draw();
  };
})();
