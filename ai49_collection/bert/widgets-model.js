/* Part IV widgets (the BERT model): fig1, paramCalc, packer, fig2Composer, outputs. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;
  function setSlider(inp, v) { inp.value = v; inp.dispatchEvent(new Event('input')); }

  // Ch. 23: Figure 1 redrawn, with clickable parts
  W.fig1 = function (host) {
    Book.head(host, 'Figure 1, redrawn: pre-training (left) and fine-tuning (right)', 'Click any box to read what it is. The left panel is pre-training on unlabelled sentence pairs; the right is fine-tuning the same network for question answering (SQuAD). Redrawn after the paper’s Figure 1.');
    const svg = U.svg(host, 760, 360, 600), note = U.out(host);
    const INFO = {
      unlabA: 'Pre-training input: a pair of spans from unlabelled text. In half the pairs B really follows A, in the other half B is a random span from another document (next sentence prediction, Part V).',
      masked: 'About 15% of the WordPiece tokens are chosen for prediction; most of those are replaced by [MASK] before the model sees them (masked LM, Part V).',
      emb: 'Input embeddings E: token + segment + position, summed (Figure 2, Chapter “The input”).',
      bert: 'The BERT encoder: L Transformer encoder layers (12 for Base, 24 for Large). Every token attends to every other token, in both directions (Part II).',
      outs: 'One output vector per input token: C for [CLS], T₁ … T_N for the others.',
      nsp: 'NSP head: reads C (through the pooler) and outputs IsNext / NotNext.',
      mlm: 'Masked-LM head: reads the T vectors at the chosen positions and predicts the original tokens over the whole vocabulary.',
      init: 'Fine-tuning starts from the pre-trained parameters: every task’s model is initialised with the same weights, then all of them are trained further.',
      qp: 'Fine-tuning input for SQuAD: [CLS] question [SEP] paragraph [SEP]. Segment A is the question, segment B the paragraph.',
      span: 'SQuAD head: two new vectors S and E score every paragraph token as the answer’s start or end (Chapter “SQuAD”). Other tasks put a classifier on C or on each Tᵢ instead.',
      tasks: 'The same recipe fine-tunes MNLI, NER, SQuAD and the rest: one pre-trained model, one copy per task (Figure 1’s labels at the top right).'
    };
    function part(k, x, y, w, h, t, o) {
      o = o || {}; const g = Book.svg('g', { style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': t }, svg);
      U.box(g, x, y, w, h, { fill: o.fill || 'var(--panel)', stroke: o.stroke || 'var(--line)', t: t, s: o.s || 12, b: o.b, m: o.m });
      const go = function () { note.innerHTML = '<b>' + U.esc(t) + '.</b> ' + INFO[k]; Array.prototype.forEach.call(svg.querySelectorAll('rect'), function (r) { r.setAttribute('stroke-width', 1.4); }); g.querySelector('rect').setAttribute('stroke-width', 3.2); };
      g.addEventListener('click', go); g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      return g;
    }
    function panel(x0, pre) {
      U.text(svg, x0 + 170, 20, pre ? 'Pre-training' : 'Fine-tuning', { s: 15, b: true });
      const toks = pre ? ['[CLS]', 'Tok 1', '…', '[MASK]', '[SEP]', 'Tok 1', '…', 'Tok M'] : ['[CLS]', 'Tok 1', '…', 'Tok N', '[SEP]', 'Tok 1', '…', 'Tok M'];
      const w = 40, gap = 3, xs = toks.map(function (_, i) { return x0 + 4 + i * (w + gap); });
      toks.forEach(function (t, i) {
        part(pre ? (t === '[MASK]' ? 'masked' : 'unlabA') : 'qp', xs[i], 300, w, 24, t, { s: 9.5, m: true, fill: i <= 4 ? U.rgba(C.blue, 0.10) : U.rgba(C.orange, 0.12) });
        part('emb', xs[i], 252, w, 24, i === 0 ? 'E[CLS]' : 'E', { s: 9.5, fill: U.rgba(C.green, 0.10) });
        part('outs', xs[i], 104, w, 24, i === 0 ? 'C' : 'T', { s: 11, b: true, fill: U.rgba(C.purple, 0.10) });
        U.arrow(svg, xs[i] + w / 2, 298, xs[i] + w / 2, 278, { head: 4, w: 1 });
        U.arrow(svg, xs[i] + w / 2, 250, xs[i] + w / 2, 232, { head: 4, w: 1 });
        U.arrow(svg, xs[i] + w / 2, 150, xs[i] + w / 2, 130, { head: 4, w: 1 });
      });
      part('bert', x0 + 4, 152, 8 * (w + gap) - gap, 78, 'BERT', { s: 20, b: true, fill: U.rgba(C.teal, 0.12), stroke: C.teal });
      U.text(svg, x0 + 90, 345, pre ? 'Masked sentence A' : 'Question', { s: 11.5 });
      U.text(svg, x0 + 260, 345, pre ? 'Masked sentence B' : 'Paragraph', { s: 11.5 });
      if (pre) {
        part('nsp', x0 + 4, 50, 60, 30, 'NSP', { b: true, fill: U.rgba(C.red, 0.12), stroke: C.red });
        part('mlm', x0 + 130, 50, 210, 30, 'Mask LM   ·   Mask LM', { b: true, fill: U.rgba(C.red, 0.12), stroke: C.red });
        U.arrow(svg, x0 + 24, 102, x0 + 30, 82, { head: 5 }); U.arrow(svg, xs[3] + 20, 102, xs[3] + 40, 82, { head: 5 });
      } else {
        part('tasks', x0 + 4, 50, 60, 30, 'MNLI · NER', { s: 10, fill: U.rgba(C.gold, 0.15) });
        part('span', x0 + 175, 50, 165, 30, 'Start / End span', { b: true, fill: U.rgba(C.red, 0.12), stroke: C.red });
        U.arrow(svg, xs[6] + 20, 102, xs[6] + 20, 82, { head: 5 });
      }
    }
    panel(10, true); panel(400, false);
    const g = part('init', 352, 170, 50, 40, 'init →', { s: 11, b: true, fill: U.rgba(C.gold, 0.15), stroke: C.gold });
    note.innerHTML = 'Click a box. Blue: segment A, orange: segment B, green: embeddings, purple: outputs, red: task heads.';
    return g;
  };

  // Ch. 24: parameter calculator
  W.paramCalc = function (host) {
    Book.head(host, 'Count BERT’s parameters', 'Set the sizes, or pick a preset. Every bar is one group of weights; the formula under the chapter explains each term. The two published sizes land on 109,482,240 and 335,141,888, the paper’s “110M” and “340M”.');
    const ctr = el('div', { class: 'controls' }, host), ctr2 = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    const S = { L: 12, H: 768, A: 12, V: 30522, P: 512, heads: false };
    const PRE = {
      base: { L: 12, H: 768, A: 12, V: 30522, P: 512, label: 'BERT-Base (paper)' }, large: { L: 24, H: 1024, A: 16, V: 30522, P: 512, label: 'BERT-Large (paper)' },
      t6a: { L: 3, H: 768, A: 12, V: 30522, P: 512, label: 'Table 6: L3 H768 A12' }, t6b: { L: 6, H: 768, A: 3, V: 30522, P: 512, label: 'Table 6: L6 H768 A3' },
      t6c: { L: 12, H: 1024, A: 16, V: 30522, P: 512, label: 'Table 6: L12 H1024 A16' }, toy: { L: 2, H: 32, A: 4, V: TW.V, P: 32, label: 'this book’s toy BERT' }
    };
    const sel = Book.select(ctr, 'preset:', Object.keys(PRE).map(function (k) { return { value: k, label: PRE[k].label }; }), 'base', function (k) { const p = PRE[k]; S.V = p.V; S.P = p.P; vIn.value = p.V; pIn.value = p.P; setSlider(lS, p.L); setSlider(hS, p.H / 32); setSlider(aS, p.A); draw(); });
    const lS = Book.slider(ctr, 'L', 1, 24, 1, S.L, function (v) { S.L = v; draw(); });
    const hS = Book.slider(ctr, 'H', 1, 40, 1, S.H / 32, function (v) { S.H = v * 32; draw(); }, function (v) { return v * 32; });
    const aS = Book.slider(ctr, 'A', 1, 16, 1, S.A, function (v) { S.A = v; draw(); });
    const lv = el('label', { text: 'V ' }, ctr2), vIn = el('input', { type: 'number', min: 1, max: 1000000, value: S.V, style: 'width:90px' }, lv);
    const lp = el('label', { text: 'P ' }, ctr2), pIn = el('input', { type: 'number', min: 1, max: 4096, value: S.P, style: 'width:70px' }, lp);
    vIn.addEventListener('input', function () { S.V = Math.max(1, Math.round(+vIn.value || 1)); draw(); });
    pIn.addEventListener('input', function () { S.P = Math.max(1, Math.round(+pIn.value || 1)); draw(); });
    const hl = el('label', null, ctr2), hc = el('input', { type: 'checkbox' }, hl); hl.appendChild(document.createTextNode(' include the pre-training heads (MLM + NSP)'));
    hc.addEventListener('change', function () { S.heads = hc.checked; draw(); });
    function draw() {
      const L = S.L, H = S.H, V = S.V, P = S.P;
      const rows = [
        { label: 'token embeddings V·H', value: V * H, color: C.green },
        { label: 'position embeddings P·H', value: P * H, color: C.green },
        { label: 'segment embeddings 2·H', value: 2 * H, color: C.green },
        { label: 'embedding LayerNorm 2H', value: 2 * H, color: C.green },
        { label: 'attention: L·(4H² + 4H)', value: L * (4 * H * H + 4 * H), color: C.teal },
        { label: 'feed-forward: L·(8H² + 5H)', value: L * (8 * H * H + 5 * H), color: C.purple },
        { label: 'LayerNorms in layers: L·4H', value: L * 4 * H, color: C.grey },
        { label: 'pooler H² + H', value: H * H + H, color: C.gold }
      ];
      if (S.heads) { rows.push({ label: 'MLM head H² + 3H + V', value: H * H + 3 * H + V, color: C.red }); rows.push({ label: 'NSP head 2H + 2', value: 2 * H + 2, color: C.red }); }
      const tot = rows.reduce(function (s, r) { return s + r.value; }, 0);
      rows.forEach(function (r) { r.note = U.int(r.value) + ' (' + U.pct(r.value / tot, 1) + ')'; });
      out.innerHTML = ''; U.hbars(el('div', null, out), rows, { width: 680, lw: 210, rowH: 24 });
      const fmt = tot >= 1e6 ? (tot / 1e6).toFixed(1) + 'M' : tot >= 1e3 ? (tot / 1e3).toFixed(1) + 'k' : tot;
      let msg = '<b>Total: ' + U.int(tot) + '</b> (≈ ' + fmt + '). Head size H/A = ' + (H % S.A === 0 ? H / S.A : '<b style="color:' + C.red + '">not a whole number: H must be divisible by A</b>') + '. Feed-forward size 4H = ' + U.int(4 * H) + '.';
      if (!S.heads && L === 12 && H === 768 && V === 30522 && P === 512) msg += ' ✓ This is BERT-Base: the paper’s 110M [§3].';
      if (!S.heads && L === 24 && H === 1024 && V === 30522 && P === 512) msg += ' ✓ This is BERT-Large: the paper’s 340M [§3].';
      if (V === TW.V && P === 32 && H === 32 && L === 2) msg += ' This book’s toy has ' + U.int(tot) + (S.heads ? ' parameters with its heads (the stored toy’s count).' : ' in its encoder; tick the box to add its heads.');
      note.innerHTML = msg;
    }
    draw();
    return sel;
  };

  // Ch. 25: packing two pieces into one sequence, with truncate_seq_pair
  W.packer = function (host) {
    Book.head(host, 'Pack A and B into one sequence', 'Type two pieces of text and set the maximum length. The packer adds [CLS] and two [SEP]s, then, if the pair is too long, trims the longer piece one token at a time, from its front or back at random, as create_pretraining_data.py does. (Here every word or punctuation mark counts as one token; real BERT would first split rare words into WordPieces.)');
    const ctr = el('div', { class: 'controls', style: 'flex-direction:column;align-items:stretch' }, host), ctr2 = el('div', { class: 'controls' }, host);
    const a = el('input', { type: 'text', value: 'the man went to the store to buy a gallon of milk .', style: 'font:13px var(--font-mono);padding:4px 6px' }, el('label', { text: 'A ', style: 'display:flex;gap:6px;align-items:center' }, ctr));
    const b = el('input', { type: 'text', value: 'he bought a gallon of milk and some bread on his way home .', style: 'font:13px var(--font-mono);padding:4px 6px' }, el('label', { text: 'B ', style: 'display:flex;gap:6px;align-items:center' }, ctr));
    a.style.flex = b.style.flex = '1';
    let max = 20, seed = 1, useB = true;
    Book.slider(ctr2, 'max_seq_length', 6, 40, 1, max, function (v) { max = v; draw(); });
    const bl = el('label', null, ctr2), bc = el('input', { type: 'checkbox', checked: true }, bl); bl.appendChild(document.createTextNode(' use sentence B'));
    bc.addEventListener('change', function () { useB = bc.checked; draw(); });
    Book.button(ctr2, '↻ other random trims', function () { seed++; draw(); });
    a.addEventListener('input', draw); b.addEventListener('input', draw);
    const out = el('div', null, host), note = U.out(host);
    function draw() {
      out.innerHTML = '';
      const A = TW.basic(a.value), B = useB ? TW.basic(b.value) : [], r = BT.rng(seed * 31 + 7), log = [];
      const room = max - (useB ? 3 : 2);
      while (A.length + B.length > room && A.length + B.length > 0) {
        const t = A.length > B.length ? A : B, front = r() < 0.5;
        log.push((t === A ? 'A' : 'B') + ' ' + (front ? 'front' : 'back') + ': “' + (front ? t.shift() : t.pop()) + '”');
      }
      const toks = ['[CLS]'].concat(A, ['[SEP]'], useB ? B.concat(['[SEP]']) : []);
      const grid = el('div', { class: 'scroll-x' }, out), tb = el('table', { class: 'mtab', style: 'font:12px var(--font-mono)' }, grid);
      [['token', function (t) { return U.esc(t); }], ['segment id', function (t, i) { return i <= A.length + 1 ? '0 (A)' : '1 (B)'; }], ['position', function (t, i) { return i; }]].forEach(function (row) {
        const tr = el('tr', null, tb); el('th', { text: row[0] }, tr);
        toks.forEach(function (t, i) { el('td', { html: row[1](t, i), style: 'text-align:center;background:' + (i <= A.length + 1 ? U.rgba(C.blue, 0.10) : U.rgba(C.orange, 0.13)) + (t === '[CLS]' || t === '[SEP]' ? ';font-weight:700' : '') }, tr); });
      });
      note.innerHTML = toks.length + ' of ' + max + ' positions used (' + (useB ? '3' : '2') + ' for special tokens, so at most ' + room + ' text tokens). ' +
        (log.length ? '<b>Trimmed ' + log.length + ' token' + (log.length > 1 ? 's' : '') + ':</b> ' + log.map(U.esc).join(', ') + '.' : 'Nothing had to be trimmed.') +
        ' The code pads the rest with zeros and a 0 in input_mask, so padded positions are ignored by attention.';
    }
    draw();
  };

  // Ch. 26: Figure 2 composer
  W.fig2Composer = function (host) {
    Book.head(host, 'Figure 2: token + segment + position', 'Click a token. Its input vector is the sum of three learned rows. In “illustrative” mode the rows are 8 made-up numbers for the paper’s own example; in “toy BERT” mode they are the real 32-number rows of this book’s pre-trained toy, on a Tiny World pair.');
    const ctr = el('div', { class: 'controls' }, host), row = el('div', null, host), out = el('div', null, host), note = U.out(host);
    const FIG = ['[CLS]', 'my', 'dog', 'is', 'cute', '[SEP]', 'he', 'likes', 'play', '##ing', '[SEP]'];
    let mode = 'fig', at = 2;
    Book.select(ctr, 'mode:', [{ value: 'fig', label: 'illustrative (paper’s example)' }, { value: 'toy', label: 'toy BERT, real numbers' }], mode, function (v) { mode = v; at = 2; draw(); });
    const toy = TB.input('the dog barks .', 'it eats the bone .');
    function fake(name, n) { let h = 0; for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0; const r = BT.rng(h + 1); const v = []; for (let i = 0; i < n; i++) v.push(+(r.normal() * 0.5).toFixed(2)); return v; }
    function ln(x) { const mu = x.reduce(function (s, v) { return s + v; }, 0) / x.length, va = x.reduce(function (s, v) { return s + (v - mu) * (v - mu); }, 0) / x.length; return x.map(function (v) { return (v - mu) / Math.sqrt(va + 1e-6); }); }
    function draw() {
      row.innerHTML = ''; out.innerHTML = '';
      const toks = mode === 'fig' ? FIG : toy.toks, nA = mode === 'fig' ? 4 : toy.nA, segOf = function (i) { return i <= nA + 1 ? 'A' : 'B'; };
      const lines = [['Input', function (t) { return t; }], ['Token', function (t) { return 'E' + (t.length > 6 ? '' : '') + '[' + t + ']'; }], ['Segment', function (t, i) { return 'E' + segOf(i); }], ['Position', function (t, i) { return 'E' + i; }]];
      const grid = el('div', { class: 'scroll-x' }, row), tb = el('table', { class: 'mtab', style: 'font:11.5px var(--font-mono)' }, grid);
      lines.forEach(function (ln, k) {
        const tr = el('tr', null, tb); el('th', { text: ln[0] }, tr);
        toks.forEach(function (t, i) {
          const td = el('td', { style: 'text-align:center;cursor:pointer;padding:3px 5px;' + (i === at ? 'outline:2px solid var(--accent);' : '') + 'background:' + (k === 1 ? U.rgba(C.green, 0.10) : k === 2 ? (segOf(i) === 'A' ? U.rgba(C.blue, 0.12) : U.rgba(C.orange, 0.14)) : k === 3 ? U.rgba(C.purple, 0.08) : 'transparent'), text: ln[1](t, i) }, tr);
          td.addEventListener('click', function () { at = i; draw(); });
        });
      });
      let tok, seg, pos, sum, lnv, n;
      if (mode === 'fig') {
        n = 8; tok = fake('tok' + toks[at], n); seg = fake('seg' + segOf(at), n).map(function (v) { return +(v * 0.4).toFixed(2); }); pos = fake('pos' + at, n).map(function (v) { return +(v * 0.5).toFixed(2); });
        sum = tok.map(function (v, j) { return v + seg[j] + pos[j]; }); lnv = ln(sum);
      } else {
        const k = {}; TB.model('base').run(toy.ids, toy.segs, k); n = 32;
        tok = k.tok[at]; seg = k.seg[at]; pos = k.pos[at]; sum = k.sum[at]; lnv = k.emb[at];
      }
      const mx = Math.max.apply(null, sum.map(Math.abs).concat(tok.map(Math.abs))) || 1;
      const cell = mode === 'fig' ? 52 : 18, opt = { cell: cell, max: mx, numbers: mode === 'fig', maxw: n * cell + 2 };
      const g = el('div', { style: 'display:grid;grid-template-columns:150px 1fr;gap:4px 10px;align-items:center;margin-top:8px;font:12.5px var(--font-ui)' }, out);
      [['token  E[' + toks[at] + ']', tok], ['+ segment  E' + segOf(at), seg], ['+ position  E' + at, pos], ['= sum', sum], ['after LayerNorm', lnv]].forEach(function (r, i) {
        el('div', { html: (i === 3 ? '<b>' : '') + U.esc(r[0]) + (i === 3 ? '</b>' : ''), style: 'font-family:var(--font-mono)' }, g); U.strip(el('div', null, g), r[1], Object.assign({}, opt, i === 4 ? { max: Math.max.apply(null, lnv.map(Math.abs)) } : {}));
      });
      note.innerHTML = mode === 'fig'
        ? 'Illustrative numbers, not BERT’s. Real BERT-Base rows have 768 numbers. Try two tokens with the same word, or the two [SEP]s: same token row, different segment and position rows, so different sums. (Then the code applies LayerNorm and dropout: the last strip, here without the learned gain and offset.)'
        : 'Real rows of the toy BERT (H = 32; orange positive, blue negative). The last strip includes the toy’s learned LayerNorm gain and offset, exactly what its first layer receives. The two [SEP]s share a token row but get different segment and position rows.';
    }
    draw();
  };

  // Ch. 27: outputs C and T_i, the pooler, and the NSP head
  W.outputs = function (host) {
    Book.head(host, 'What comes out: C, the Tᵢ, the pooler', 'The toy BERT reads a Tiny World pair. Every input token gets one output vector (32 numbers here, 768 in BERT-Base). The [CLS] output C goes through the pooler (dense + tanh) and the toy’s next-sentence head; the Tᵢ are what token-level heads read.');
    const ctr = el('div', { class: 'controls' }, host), out = el('div', null, host), note = U.out(host);
    const EX = ['the dog barks . | it eats the bone .', 'the dog barks . | the film was dull .', 'ann was happy because the game was fun . | the book was very good .', 'the cow moos . | it eats the grass .', 'the cow moos . | the duck can swim .'];
    const pk = TB.picker(ctr, EX, EX[0], draw, 'pair (A | B):');
    function draw(text) {
      out.innerHTML = ''; note.innerHTML = '';
      const x = TB.parse(text); if (TB.err(note, x.toks)) return;
      const m = TB.model('base'), k = {}; m.run(x.ids, x.segs, k); const last = k.layers[k.layers.length - 1], H = m.cfg.H;
      const g = el('div', { style: 'display:grid;grid-template-columns:110px 1fr;gap:2px 10px;align-items:center;font:12px var(--font-mono)' }, out);
      const mx = Math.max.apply(null, [].concat.apply([], last).map(Math.abs));
      last.forEach(function (v, i) {
        el('div', { html: (i === 0 ? '<b>C</b> ' : 'T<sub>' + i + '</sub> ') + U.esc(x.toks[i]), style: 'color:' + (x.segs[i] ? C.orange : C.blue) }, g);
        U.strip(el('div', null, g), v, { cell: 12, max: mx, maxw: H * 12 + 2 });
      });
      const Wp = m.p('pool.W'), bp = m.p('pool.b'), pooled = [];
      for (let j = 0; j < H; j++) { let s = bp.v[j]; for (let i = 0; i < H; i++) s += last[0][i] * Wp.v[i * H + j]; pooled.push(Math.tanh(s)); }
      const pg = el('div', { style: 'display:grid;grid-template-columns:110px 1fr;gap:2px 10px;align-items:center;margin-top:10px;font:12px var(--font-mono)' }, out);
      el('div', { html: '<b>pooled</b> tanh(W·C + b)' }, pg); U.strip(el('div', null, pg), pooled, { cell: 12, max: 1, maxw: H * 12 + 2 });
      const pr = m.nspProb(x.ids, x.segs), nb = el('div', { style: 'max-width:480px;margin-top:8px' }, out);
      if (x.nA != null) U.hbars(nb, [{ label: 'IsNext', value: pr[0], note: U.pct(pr[0], 1), color: C.green }, { label: 'NotNext', value: pr[1], note: U.pct(pr[1], 1), color: C.red }], { width: 480, lw: 80, max: 1, rowH: 24 });
      note.innerHTML = 'Toy model. The pooled vector stays between −1 and 1 (tanh). ' + (x.nA != null ? 'The toy’s NSP head reads the pooled vector: try the second pair, where B jumps to another topic.' : 'Add “|” and a second sentence to see the next-sentence head.') + ' Vectors are the final layer’s output; compare how the same word gets different numbers in different pairs.';
    }
    pk.go();
  };
})();
