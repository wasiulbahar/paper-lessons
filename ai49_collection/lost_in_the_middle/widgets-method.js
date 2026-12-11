/* Part II widgets: the real prompts (JS twins of prompting.py and the MPT wrapper), distractor overlap, the experiment grid,
   the baselines (Table 1), key-value prompts with UUIDs, and the models. Paper numbers from window.PD; real data from window.RQ. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, PD = window.PD, RQ = window.RQ, LH = window.LH;
  const PRE = 'max-height:340px;overflow:auto;white-space:pre-wrap;font:12px/1.45 var(--font-mono);background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:10px;margin:6px 0';

  // prompts/qa.prompt and qa_with_query_aware_contextualization.prompt (read in text mode, rstrip('\n')), filled as in prompting.py L57–61
  const QA_HEAD = 'Write a high-quality answer for the given question using only the provided search results (some of which might be irrelevant).';
  LH.qaPrompt = function (q, docs, qac) {
    const res = docs.map(function (d, i) { return 'Document [' + (i + 1) + '](Title: ' + d[0] + ') ' + d[1]; }).join('\n');
    return qac ? QA_HEAD + '\n\nQuestion: ' + q + '\n\n' + res + '\n\nQuestion: ' + q + '\nAnswer:' : QA_HEAD + '\n\n' + res + '\n\nQuestion: ' + q + '\nAnswer:';
  };
  // format_instruct_prompt, get_qa_responses_from_mpt.py L192–204
  LH.mpt = function (s) { return 'Below is an instruction that describes a task. Write a response that appropriately completes the request.\n### Instruction:\n' + s + '\n### Response:\n'; };

  W.realPrompt = function (host) {
    Book.head(host, 'The exact input, built from the released data', 'A real question with its real passages. Choose how many passages and where the answer passage goes; the text is assembled by the same rules as the paper’s code. The answer passage is highlighted.');
    const ctr = el('div', { class: 'controls' }, host), pre = el('div', { style: PRE }, host), note = U.out(host);
    let e = 1, k = 10, g = 5, qac = false, wrap = false;
    Book.select(ctr, 'question:', RQ.ex.map(function (x, i) { return { value: i, label: x.q }; }), e, function (v) { e = +v; draw(); });
    const ks = Book.slider(ctr, 'passages k', 2, 20, 1, k, function (v) { k = +v; g = Math.min(g, k); draw(); });
    Book.slider(ctr, 'answer at', 1, 20, 1, g, function (v) { g = Math.min(+v, k); draw(); });
    Book.select(ctr, 'question:', [{ value: 0, label: 'after (qa.prompt)' }, { value: 1, label: 'before and after (§4.2)' }], 0, function (v) { qac = v === '1'; draw(); });
    Book.select(ctr, 'wrapper:', [{ value: 0, label: 'none (GPT-3.5, Claude)' }, { value: 1, label: 'MPT-30B-Instruct format' }], 0, function (v) { wrap = v === '1'; draw(); });
    function draw() {
      const x = RQ.ex[e], docs = x.docs.slice(1, k), gold = x.docs[0]; docs.splice(g - 1, 0, gold);   // top k−1 distractors, gold inserted (make_qa_data L60–78)
      let s = LH.qaPrompt(x.q, docs, qac); if (wrap) s = LH.mpt(s);
      const line = 'Document [' + g + '](Title: ' + gold[0] + ') ' + gold[1], at = s.indexOf(line);
      pre.innerHTML = U.esc(s.slice(0, at)) + '<mark style="background:' + U.rgba('#dd7a1f', 0.3) + ';color:inherit">' + U.esc(line) + '</mark>' + U.esc(s.slice(at + line.length));
      const words = s.split(/\s+/).filter(Boolean).length;
      note.innerHTML = k + ' passages, answer passage ' + LH.ORD(g) + '. ' + U.int(s.length) + ' characters, ' + U.int(words) + ' words (computed). Accepted answers: ' + x.a.map(U.esc).join(' · ') + '.';
    }
    draw();
  };

  const STOP = {}; 'the a an of in on at to for is was are were by and or what who when where which how did does do from with as that this it its be has have had his her their name'.split(' ').forEach(function (w) { STOP[w] = 1; });
  LH.toks = function (s) { return (s.toLowerCase().match(/[a-z0-9]+/g) || []).filter(function (w) { return !STOP[w]; }); };
  W.overlapLab = function (host) {
    Book.head(host, 'How much does each passage look like the question?', 'For a real question: how many words each passage shares with the question (very common words ignored). Orange is the answer passage. Below: the same count over all 2,655 questions. Computed by the book.');
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host), box2 = el('div', null, host);
    let e = 0;
    Book.select(ctr, 'question:', RQ.ex.map(function (x, i) { return { value: i, label: x.q }; }), e, function (v) { e = +v; draw(); });
    function draw() {
      const x = RQ.ex[e], q = {}; LH.toks(x.q).forEach(function (w) { q[w] = 1; });
      const sc = x.docs.map(function (d) { const seen = {}; let n = 0; LH.toks(d[0] + ' ' + d[1]).forEach(function (w) { if (q[w] && !seen[w]) { seen[w] = 1; n++; } }); return n; });
      U.hbars(box, sc.map(function (v, i) { return { label: (i === 0 ? 'answer passage: ' : '') + x.docs[i][0].slice(0, 34), value: v, color: i === 0 ? C.orange : C.grey, note: String(v) }; }), { lw: 260, min: 0, max: Math.max.apply(null, sc) + 1, rowH: 19 });
      const beat = sc.slice(1).filter(function (v) { return v > sc[0]; }).length;
      note.innerHTML = 'Question words: <code>' + Object.keys(q).map(U.esc).join(' ') + '</code>. ' + beat + ' of 19 distractors share more words with the question than the answer passage does.';
    }
    const st = RQ.stats, keys = ['0', '1', '2', '3', '4', '5+'];
    U.hbars(box2, keys.map(function (k) { return { label: k + ' distractor' + (k === '1' ? '' : 's') + ' beat it', value: st.beaten[k], color: k === '0' ? C.green : k === '5+' ? C.red : C.gold, note: U.int(st.beaten[k]) + ' (' + U.pct(st.beaten[k] / st.n) + ')' }; }), { lw: 170, min: 0, max: 1200, rowH: 22 });
    draw();
  };

  W.gridCount = function (host) {
    Book.head(host, 'How big is the experiment?', 'Every setting the paper reports, with the positions measured (from the arXiv tables and the axes of Figure 7) and the inputs per model. The totals are computed.');
    const box = el('div', null, host), note = U.out(host);
    const rows = [['multi-document QA, 10 docs', 3, 2655, 6], ['multi-document QA, 20 docs', 5, 2655, 6], ['multi-document QA, 30 docs', 7, 2655, 5], ['closed book', 1, 2655, 6], ['oracle', 1, 2655, 6],
      ['key-value, 75 pairs', 4, 500, 6], ['key-value, 140 pairs', 5, 500, 6], ['key-value, 300 pairs', 7, 500, 6]];
    let tot = 0;
    U.table(box, ['setting', 'positions', 'inputs per position', 'inputs per model', 'models'], rows.map(function (r) { const per = r[1] * r[2]; tot += per * r[3]; return [r[0], r[1], U.int(r[2]), U.int(per), r[3]]; }));
    note.innerHTML = 'About <b>' + U.int(tot) + '</b> model inputs for the main results (computed; an upper bound for key-value, where a model could not run inputs longer than its window). Each 20-document input is about 3,000 tokens: these experiments read hundreds of millions of tokens.';
  };

  W.cbOracle = function (host) {
    Book.head(host, 'Closed book, oracle, and where 20 documents land', 'Table 1 (closed book: no documents; oracle: only the answer document), with each model’s best and worst accuracy over the five measured positions with 20 documents (arXiv Table 6).');
    const box = el('div', null, host), note = U.out(host), T = PD.qa[20];
    const rows = PD.t1.map(function (r) { const v = T.rows[r.m]; return { m: r.m, cb: r.cb, or: r.or, lo: Math.min.apply(null, v), hi: Math.max.apply(null, v) }; });
    const s = U.svg(box, 580, rows.length * 44 + 40, 340), X = function (v) { return 150 + 3.8 * v; };
    [0, 20, 40, 60, 80, 100].forEach(function (t) { Book.svg('line', { x1: X(t), x2: X(t), y1: 6, y2: rows.length * 44 + 10, stroke: 'var(--line)' }, s); U.text(s, X(t), rows.length * 44 + 26, t + '%', { s: 11 }); });
    rows.forEach(function (r, i) {
      const y = 12 + i * 44; U.text(s, 144, y + 20, r.m.replace(' (', '\u00a0('), { a: 'end', s: 11 });
      Book.svg('rect', { x: X(r.lo), y: y + 9, width: X(r.hi) - X(r.lo), height: 16, rx: 3, fill: U.rgba('#6b3fa0', 0.35) }, s);
      [[r.cb, C.grey, 'closed ' + U.f(r.cb, 1)], [r.or, C.green, 'oracle ' + U.f(r.or, 1)]].forEach(function (p, j) {
        Book.svg('line', { x1: X(p[0]), x2: X(p[0]), y1: y + 3, y2: y + 31, stroke: p[1], 'stroke-width': 3 }, s);
        U.text(s, X(p[0]), j ? y + 42 : y + 1, p[2], { s: 10 });
      });
    });
    U.legend(host, [{ name: '20 documents, worst to best position', color: U.rgba('#6b3fa0', 0.6) }, { name: 'closed book', color: C.grey }, { name: 'oracle', color: C.green }]);
    note.innerHTML = 'Oracle minus closed book (what the right document is worth): ' + rows.map(function (r) { return r.m + ' ' + U.f(r.or - r.cb, 1); }).join('; ') + ' points (computed).';
  };

  W.kvPrompt = function (host) {
    Book.head(host, 'Build a key-value retrieval input', 'Random UUIDs from your browser, laid out as get_kv_retrieval_prompt does. The asked-for pair is highlighted. Token estimate: about 50 GPT-3.5 tokens per pair (arXiv Table 4, computed).');
    const ctr = el('div', { class: 'controls' }, host), pre = el('div', { style: PRE }, host), note = U.out(host);
    let k = 10, g = 5, qac = false, recs = [];
    const uuid = function () { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }); };
    function fresh() { recs = []; const seen = {}; while (recs.length < 300) { const kk = uuid(); if (!seen[kk]) { seen[kk] = 1; recs.push([kk, uuid()]); } } }
    Book.slider(ctr, 'pairs k', 2, 300, 1, k, function (v) { k = +v; g = Math.min(g, k); draw(); });
    Book.slider(ctr, 'asked-for pair at', 1, 300, 1, g, function (v) { g = Math.min(+v, k); draw(); });
    Book.select(ctr, 'key:', [{ value: 0, label: 'after the data (kv_retrieval.prompt)' }, { value: 1, label: 'before and after (§4.2)' }], 0, function (v) { qac = v === '1'; draw(); });
    Book.button(ctr, 'new UUIDs', function () { fresh(); draw(); });
    function draw() {
      const data = recs.slice(0, k), key = data[g - 1][0];
      let body = ''; data.forEach(function (r, i) { body += (i === 0 ? '{' : ' ') + '"' + r[0] + '": "' + r[1] + '"' + (i !== k - 1 ? ',\n' : '}'); });   // prompting.py L97–102
      const head = 'Extract the value corresponding to the specified key in the JSON object below.\n\n', tail = '\n\nKey: "' + key + '"\nCorresponding value:';
      const s = head + (qac ? 'Key: "' + key + '"\n\n' : '') + 'JSON data:\n' + body + tail, line = '"' + key + '": "' + data[g - 1][1] + '"', at = s.indexOf(line);
      pre.innerHTML = U.esc(s.slice(0, at)) + '<mark style="background:' + U.rgba('#dd7a1f', 0.3) + ';color:inherit">' + U.esc(line) + '</mark>' + U.esc(s.slice(at + line.length));
      note.innerHTML = k + ' pairs, ' + U.int(s.length) + ' characters, about ' + U.int(k * 50) + ' tokens (estimate). The right output is <code>' + data[g - 1][1] + '</code>; the check is whether it appears in the model’s lower-cased output (evaluate_kv_responses.py L30).';
    }
    fresh(); draw();
  };

  W.modelCards = function (host) {
    Book.head(host, 'The models in the paper', 'From §2.2 and §4.1. Open models can be downloaded; closed ones were used through their companies’ APIs.');
    const box = el('div', null, host);
    U.table(box, ['model', 'context window', 'open?', 'positions', 'notes'], PD.models.map(function (m) {
      return [m.m + (m.encdec ? ' (encoder-decoder)' : ''), typeof m.ctx === 'number' ? U.int(m.ctx) : m.ctx, m.open ? 'open' : 'closed (API)', m.pos || '—', m.note || ''];
    }));
  };
})();
