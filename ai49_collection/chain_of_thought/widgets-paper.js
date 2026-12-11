/* Widgets drawn from the paper's own numbers (window.PD, paper-data.js): tables 1–7 and 12, Figure 9, App. D, and the discussion.
   Every number shown comes from the paper unless a line says it is computed here. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C, PD = window.PD;
  const FAM = { LaMDA: C.blue, GPT: C.green, PaLM: C.red, UL2: C.purple, Codex: C.orange };
  // every (family, size) row of a table as {key, fam, size, b}
  const rows = function (T) {
    const out = [];
    PD.FAMILIES.forEach(function (f) { f.sizes.forEach(function (s, i) { const key = f.name === 'Codex' ? 'Codex' : f.name + ' ' + s; if (T[key]) out.push({ key: key, fam: f.name, size: s, b: f.b[i] }); }); });
    return out;
  };
  const gain = function (p) { return p[1] - p[0]; };
  const sgn = function (x, d) { return (x > 0 ? '+' : x < 0 ? '−' : '±') + U.f(Math.abs(x), d == null ? 1 : d); };
  const gcol = function (g) { return g > 0.05 ? C.green : g < -0.05 ? C.red : 'var(--muted)'; };
  const famSel = function (ctr, fams, v, on) { return Book.select(ctr, 'family:', fams.map(function (f) { return { value: f, label: f }; }), v, on); };

  // ---------- a generic "standard vs chain of thought by size" table for Tables 2, 3, 4 ----------
  function sizeTable(name, title, desc, T, cols, fams, def) {
    return function (host) {
      Book.head(host, title, desc);
      let col = 0, fam = def || 'PaLM';
      const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
      Book.select(ctr, 'benchmark:', cols.map(function (c, i) { return { value: i, label: c }; }), col, function (v) { col = +v; draw(); });
      famSel(ctr, fams, fam, function (v) { fam = v; draw(); });
      function draw() {
        box.innerHTML = ''; const rs = rows(T).filter(function (r) { return r.fam === fam; });
        U.table(box, ['model', 'standard', 'chain of thought', 'change'], rs.map(function (r) {
          const p = T[r.key][col], g = gain(p);
          return [r.key, U.f(p[0], 1), U.f(p[1], 1), '<b style="color:' + gcol(g) + '">' + sgn(g) + '</b>'];
        }));
        U.hbars(el('div', null, box), rs.map(function (r) { const g = gain(T[r.key][col]); return { label: r.key, value: g, color: gcol(g), note: sgn(g) + ' points' }; }), { min: Math.min(0, Math.min.apply(null, rs.map(function (r) { return gain(T[r.key][col]); }))) - 2, max: Math.max(5, Math.max.apply(null, rs.map(function (r) { return gain(T[r.key][col]); }))) + 4, ref: 0, lw: 120 });
        const neg = rs.filter(function (r) { return gain(T[r.key][col]) < 0; }), best = rs.slice().sort(function (a, b) { return gain(T[b.key][col]) - gain(T[a.key][col]); })[0];
        note.innerHTML = cols[col] + ', ' + fam + ': chain of thought ' + (neg.length ? 'is <b>worse</b> than standard prompting for ' + neg.map(function (r) { return r.size; }).join(', ') + '; ' : 'never hurts here; ') + 'the largest gain is <b>' + sgn(gain(T[best.key][col])) + ' points</b> for ' + best.key + '. (Change = chain of thought − standard, computed from the paper’s table.)';
      }
      draw();
    };
  }
  W.table2 = sizeTable('table2', 'Table 2: every model and size on five maths benchmarks', 'Pick a benchmark and a model family. Bars show how many points chain-of-thought prompting adds (green) or loses (red) at each size.', PD.T2, PD.ARITH, ['LaMDA', 'GPT', 'PaLM', 'UL2', 'Codex'], 'LaMDA');
  W.table4 = sizeTable('table4', 'Table 4: commonsense reasoning', 'Five commonsense tasks. CSQA is multiple choice (five options); StrategyQA and Sports are yes/no; Date asks for a date; SayCan for a robot plan.', PD.T4, PD.COMMON, ['LaMDA', 'GPT', 'PaLM', 'UL2', 'Codex'], 'PaLM');

  // ---------- scaling curves (Figure 4 redrawn from Table 2; Figure 7 from Table 4) ----------
  function curves(name, title, desc, T, cols, ref) {
    return function (host) {
      Book.head(host, title, desc);
      let col = 0; const on = { LaMDA: true, GPT: true, PaLM: true };
      const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
      Book.select(ctr, 'benchmark:', cols.map(function (c, i) { return { value: i, label: c }; }), col, function (v) { col = +v; draw(); });
      Object.keys(on).forEach(function (f) { Book.button(ctr, f, function () { on[f] = !on[f]; draw(); }); });
      function draw() {
        const series = [];
        ['LaMDA', 'GPT', 'PaLM'].filter(function (f) { return on[f]; }).forEach(function (f) {
          const rs = rows(T).filter(function (r) { return r.fam === f; });
          series.push({ name: f + ' standard', color: FAM[f], dash: true, points: rs.map(function (r) { return [Math.log10(r.b), T[r.key][col][0]]; }) });
          series.push({ name: f + ' chain of thought', color: FAM[f], points: rs.map(function (r) { return [Math.log10(r.b), T[r.key][col][1]]; }) });
        });
        const pr = ref && ref(cols[col]);
        if (pr != null) series.push({ name: 'prior best (' + pr + ')', color: 'var(--muted)', dash: '2 3', marker: 'none', points: [[-0.5, pr], [2.8, pr]] });
        U.lines(box, series, { xmin: -0.5, xmax: 2.8, ymin: 0, ymax: 100, xticks: [-0.4, 0, 1, 2, Math.log10(540)], xfmt: function (v) { const b = Math.pow(10, v); return b < 1 ? Math.round(b * 1000) + 'M' : Math.round(b) + 'B'; }, xlabel: 'parameters (log scale)', ylabel: 'solve rate (%)', height: 250, ydec: 0 });
        const P = T['PaLM 540B'][col], P8 = T['PaLM 8B'][col];
        note.innerHTML = cols[col] + ', PaLM: standard prompting goes ' + U.f(P8[0], 1) + ' → ' + U.f(P[0], 1) + ' from 8B to 540B (' + sgn(P[0] - P8[0]) + '); chain of thought goes ' + U.f(P8[1], 1) + ' → ' + U.f(P[1], 1) + ' (' + sgn(P[1] - P8[1]) + '). A steeper solid line than dashed line is the paper’s “increasing scaling curve”. Dashed = standard, solid = chain of thought. Click a family name to hide it.';
      }
      draw();
    };
  }
  W.scaleCurves = curves('scaleCurves', 'Figure 4, redrawn: solve rate against model size', 'The paper’s Figure 4 plots GSM8K, SVAMP and MAWPS. This version, drawn from Table 2, covers all five benchmarks. The x-axis is logarithmic: each step is ×10.', PD.T2, PD.ARITH, function (c) { return PD.PRIOR[c]; });
  W.commonCurves = curves('commonCurves', 'Figure 7, redrawn: commonsense tasks against model size', 'Drawn from Table 4. The paper’s Figure 7 shows PaLM only; LaMDA and GPT are added here.', PD.T4, PD.COMMON, function (c) { return c === 'StrategyQA' ? 69.4 : c === 'Sports' ? 84 : null; });

  // ---------- Table 3: MAWPS subsets by difficulty ----------
  W.table3 = function (host) {
    Book.head(host, 'Table 3: one step versus many steps', 'The four MAWPS subsets, from one operation (SingleOp) to several (MultiArith). Pick a model: the bars show what chain of thought adds on each subset.');
    let key = 'PaLM 540B';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'model:', rows(PD.T3).map(function (r) { return { value: r.key, label: r.key }; }), key, function (v) { key = v; draw(); });
    function draw() {
      box.innerHTML = ''; const t = PD.T3[key];
      U.table(box, ['subset', 'standard', 'chain of thought', 'change'], PD.MAWPS.map(function (s, i) { const g = gain(t[i]); return [s, U.f(t[i][0], 1), U.f(t[i][1], 1), '<b style="color:' + gcol(g) + '">' + sgn(g) + '</b>']; }));
      const bars = el('div', null, box); U.hbars(bars, PD.MAWPS.map(function (s, i) { const g = gain(t[i]); return { label: s, value: g, color: gcol(g), note: sgn(g) }; }), { min: -15, max: 60, ref: 0, lw: 110, ticks: [-10, 0, 20, 40, 60] });
      const g1 = gain(t[0]), g4 = gain(t[3]);
      note.innerHTML = key + ': SingleOp ' + sgn(g1) + ', MultiArith ' + sgn(g4) + ' points. ' + (g4 > g1 + 5 ? 'The multi-step subset gains far more, as the paper says.' : 'For this model the multi-step subset does not gain more: small models do not benefit at all (§3.2).');
    }
    draw();
  };

  // ---------- prior best vs prompting ----------
  W.priorBest = function (host) {
    Book.head(host, 'Prompting versus the fine-tuned prior best', 'For each benchmark: the prior best (fine-tuned), and the best model with standard prompting, chain of thought, and chain of thought plus the calculator (Table 1). Which wins?');
    let col = 0;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'benchmark:', PD.ARITH.map(function (c, i) { return { value: i, label: c }; }), col, function (v) { col = +v; draw(); });
    function best(f) { let b = null; Object.keys(PD.CALC).forEach(function (k) { const v = f(k); if (b == null || v > b.v) b = { k: k, v: v }; }); return b; }
    function draw() {
      const c = PD.ARITH[col], st = best(function (k) { return PD.T2[k][col][0]; }), co = best(function (k) { return PD.T2[k][col][1]; }), ca = best(function (k) { return PD.CALC[k][col]; });
      const rs = [{ label: 'prior best (' + PD.PRIOR_SRC[c] + ')', value: PD.PRIOR[c], color: 'var(--muted)', note: U.f(PD.PRIOR[c], 1) }, { label: 'standard: ' + st.k, value: st.v, color: C.blue, note: U.f(st.v, 1) }, { label: 'chain of thought: ' + co.k, value: co.v, color: C.green, note: U.f(co.v, 1) }, { label: '+ calculator: ' + ca.k, value: ca.v, color: C.teal, note: U.f(ca.v, 1) }];
      U.hbars(box, rs, { min: 0, max: 100, ref: PD.PRIOR[c], lw: 250, ticks: [0, 25, 50, 75, 100] });
      const d = co.v - PD.PRIOR[c];
      note.innerHTML = c + ': the best chain-of-thought result is ' + (d >= 0 ? '<b>' + U.f(d, 1) + ' points above</b>' : '<b>' + U.f(-d, 1) + ' points below</b>') + ' the prior best. ' + (st.v > PD.PRIOR[c] ? 'Standard prompting alone already beats it here (the paper notes this for SVAMP).' : '') + ' Only models in Table 1 (UL2 20B, LaMDA 137B, GPT 175B, Codex, PaLM 540B) are compared.';
    }
    draw();
  };

  // ---------- App. D.2 error types and a what-if ----------
  W.errorTypes = function (host) {
    Book.head(host, 'Why 50 wrong answers were wrong (LaMDA 137B, GSM8K)', 'The share of each error type from App. D.2. Below: a what-if you can compute. If every “calculator error only” chain were fixed, how high would the solve rate go?');
    const D = PD.D2, cats = [['calculator error only', D.calculator, C.teal], ['symbol mapping', D.symbol, C.blue], ['one step missing', D.oneStep, C.purple], ['major (semantic / incoherent)', D.major, C.red]];
    const bars = el('div', null, host), ctr = el('div', { class: 'controls' }, host), note = U.out(host);
    U.hbars(bars, cats.map(function (c) { return { label: c[0], value: c[1], color: c[2], note: c[1] + '% (' + Math.round(c[1] / 2) + ' of 50)' }; }), { min: 0, max: 60, lw: 200, ticks: [0, 20, 40, 60] });
    let fixCalc = true, fixSym = false, fixStep = false;
    Book.button(ctr, 'fix calculator errors', function () { fixCalc = !fixCalc; calc(); });
    Book.button(ctr, 'fix symbol mapping', function () { fixSym = !fixSym; calc(); });
    Book.button(ctr, 'fix one missing step', function () { fixStep = !fixStep; calc(); });
    function calc() {
      const base = 14.3, wrong = 100 - base, f = (fixCalc ? D.calculator : 0) + (fixSym ? D.symbol : 0) + (fixStep ? D.oneStep : 0), nw = base + wrong * f / 100;
      note.innerHTML = 'Fixed: ' + [fixCalc && 'calculator', fixSym && 'symbol mapping', fixStep && 'one step'].filter(Boolean).join(', ') + (f ? '' : 'nothing') + '. Computed here: if the 50 sampled errors are typical, fixing ' + f + '% of the ' + U.f(wrong, 1) + '% wrong answers gives ' + U.f(base, 1) + ' + ' + U.f(wrong, 1) + ' × ' + f + '% = <b>' + U.f(nw, 1) + '%</b>. ' +
        (fixCalc && !fixSym && !fixStep ? 'The real calculator gave 17.8% (Table 1), lower than this estimate: it cannot fix a chain whose equations are wrong, and 50 samples are a rough guide.' : 'This is arithmetic on the paper’s percentages, not a result from the paper.');
    }
    calc();
  };
  W.fig9 = function (host) {
    Book.head(host, 'Figure 9: PaLM 62B’s errors, and what 540B fixes', '45 wrong answers of PaLM 62B on GSM8K, by type. The darker part of each bar is how many PaLM 540B gets right.');
    const box = el('div', null, host), note = U.out(host), svg = U.svg(box, 620, 150);
    let tot = 0, fx = 0;
    PD.FIG9.forEach(function (r, i) {
      const y = 14 + i * 42, w = r[1] * 18, wf = r[2] * 18; tot += r[1]; fx += r[2];
      U.text(svg, 4, y + 20, r[0], { anchor: 'start', size: 12 });
      U.box(svg, 200, y, w, 28, { fill: U.rgba(C.red, 0.2), stroke: C.red });
      U.box(svg, 200, y, wf, 28, { fill: U.rgba(C.green, 0.55), stroke: C.green });
      U.text(svg, 206 + w, y + 19, r[2] + ' of ' + r[1] + ' fixed (' + U.pct(r[2] / r[1], 0) + ')', { anchor: 'start', size: 11.5 });
    });
    note.innerHTML = 'In total 540B fixes <b>' + fx + ' of ' + tot + '</b> (' + U.pct(fx / tot, 0) + ', computed here). It fixes two-thirds of the one-step-missing errors but under a third of the semantic ones. The paper’s reading: larger models “acquire a range of semantic understanding and logical reasoning skills” (App. A.1).';
  };

  // ---------- calculator ----------
  W.calcTable = function (host) {
    Book.head(host, 'Table 1: chain of thought, then a Python calculator', 'For each model in Table 1, three numbers: standard, chain of thought, and chain of thought with every equation re-computed by Python. Pick a benchmark.');
    let col = 0;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'benchmark:', PD.ARITH.map(function (c, i) { return { value: i, label: c }; }), col, function (v) { col = +v; draw(); });
    function draw() {
      box.innerHTML = ''; const ks = Object.keys(PD.CALC);
      U.table(box, ['model', 'standard', 'chain of thought', '+ calculator', 'calculator adds'], ks.map(function (k) { const s = PD.T2[k][col], c = PD.CALC[k][col]; return [k, U.f(s[0], 1), U.f(s[1], 1), U.f(c, 1), '<b>' + sgn(c - s[1]) + '</b>']; }));
      const g = ks.map(function (k) { return { k: k, g: PD.CALC[k][col] - PD.T2[k][col][1] }; }).sort(function (a, b) { return b.g - a.g; });
      note.innerHTML = PD.ARITH[col] + ': the calculator helps ' + g[0].k + ' most (' + sgn(g[0].g) + ') and ' + g[g.length - 1].k + ' least (' + sgn(g[g.length - 1].g) + '). ' + (PD.ARITH[col] === 'AQuA' ? 'On AQuA (multiple choice) it changes nothing, or for LaMDA leaves it unchanged, because answers are letters.' : 'Models that slip at arithmetic gain more.');
    }
    draw();
  };

  // ---------- Table 6 / 7 bars with ± ----------
  function abl(name, title, desc, T, cols, pick) {
    return function (host) {
      Book.head(host, title, desc);
      let col = 0;
      const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
      Book.select(ctr, 'dataset:', cols.map(function (c, i) { return { value: i, label: c }; }), col, function (v) { col = +v; draw(); });
      function draw() {
        const rs = T.filter(function (r) { return pick(r[0]); }), std = T[0][col + 1][0], cot = T[1][col + 1][0];
        U.hbars(box, rs.map(function (r) { const v = r[col + 1]; return { label: r[0], value: v[0], color: r[0] === 'Standard prompting' ? C.blue : r[0] === 'Chain-of-thought prompting' ? C.green : v[0] > std + v[1] + T[0][col + 1][1] ? C.teal : 'var(--muted)', note: U.f(v[0], 1) + ' ± ' + U.f(v[1], 1) }; }), { min: 0, max: 100, ref: std, lw: 230, ticks: [0, 25, 50, 75, 100] });
        const others = rs.filter(function (r) { return r[0] !== 'Standard prompting' && r[0] !== 'Chain-of-thought prompting'; });
        note.innerHTML = cols[col] + ' (LaMDA 137B' + (cols[col] === 'SayCan' ? '; SayCan uses PaLM 540B' : '') + '): standard ' + U.f(std, 1) + ', chain of thought ' + U.f(cot, 1) + '. ' + others.map(function (r) { const d = r[col + 1][0] - std; return r[0].replace('Different annotator', 'annotator').toLowerCase() + ' ' + sgn(d); }).join('; ') + ' (points vs standard, computed). Teal bars beat standard by more than both ± spreads combined. Dashed line: standard.';
      }
      draw();
    };
  }
  const ABL = function (n) { return /Standard|Chain-of|Equation|Variable|after/.test(n); }, ROB = function (n) { return !/Equation|Variable|after/.test(n); };
  W.table6abl = abl('table6abl', 'Table 6, ablations: three stripped-down prompts', 'Mean ± standard deviation over five exemplar orders, LaMDA 137B. Pick a dataset.', PD.T6, PD.T6COLS, ABL);
  W.table6rob = abl('table6rob', 'Table 6, robustness: other writers, styles and exemplars', 'Chains by annotators B and C, a concise style by A, and three exemplar sets (α, β, γ) from the GSM8K training set.', PD.T6, PD.T6COLS, ROB);
  W.table7 = abl('table7', 'Table 7: ablations and robustness on commonsense and symbolic tasks', 'The same tests on Date, Sports, SayCan, last-letter concatenation and coin flip. There is no equation-only row: these tasks have no equations.', PD.T7, PD.T7COLS, function () { return true; });

  // ---------- exemplar order spread ----------
  W.orderSpread = function (host) {
    Book.head(host, 'How much does shuffling the exemplars matter?', 'Every ± in Tables 6 and 7 is the standard deviation over five shuffled exemplar orders. Sorted from most to least sensitive.');
    const all = [];
    [[PD.T6, PD.T6COLS], [PD.T7, PD.T7COLS]].forEach(function (t) { t[0].forEach(function (r) { t[1].forEach(function (c, j) { all.push({ row: r[0], col: c, m: r[j + 1][0], sd: r[j + 1][1] }); }); }); });
    all.sort(function (a, b) { return b.sd - a.sd; });
    let n = 10; const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'show top', 5, 30, 1, n, function (v) { n = v; draw(); });
    function draw() {
      U.hbars(box, all.slice(0, n).map(function (a) { return { label: a.col + ': ' + a.row.replace('Different annotator', 'annotator').replace('prompting', '').replace('Exemplars from ', ''), value: a.sd, color: a.col === 'Coin' ? C.orange : C.blue, note: '± ' + U.f(a.sd, 1) + ' (mean ' + U.f(a.m, 1) + ')' }; }), { min: 0, max: 12, lw: 290, ticks: [0, 4, 8, 12] });
      const under1 = all.filter(function (a) { return a.sd < 1; }).length;
      note.innerHTML = 'Computed here: ' + under1 + ' of ' + all.length + ' cells (' + U.pct(under1 / all.length, 0) + ') have a spread under 1 point. The largest are coin flip (orange), which App. A.2 explains: in a yes/no task, several exemplars with the same answer in a row bias the model.';
    }
    draw();
  };

  // ---------- Table 5: symbolic, in-domain and OOD ----------
  W.table5 = function (host) {
    Book.head(host, 'Table 5 and Figure 8: longer than any exemplar', 'Exemplars have 2 words (or 2 people); OOD tests have 3 or 4. Pick a task and a family: solid = chain of thought, dashed = standard, colour = test length.');
    let task = 0, fam = 'PaLM';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'task:', [{ value: 0, label: 'last letter concatenation' }, { value: 3, label: 'coin flip' }], task, function (v) { task = +v; draw(); });
    famSel(ctr, ['LaMDA', 'PaLM'], fam, function (v) { fam = v; draw(); });
    function draw() {
      const rs = rows(PD.T5).filter(function (r) { return r.fam === fam; }), cols = [C.green, C.orange, C.red], s = [];
      [0, 1, 2].forEach(function (j) {
        s.push({ name: ['2 (in domain)', '3 (OOD)', '4 (OOD)'][j] + ' chain of thought', color: cols[j], points: rs.map(function (r) { return [Math.log10(r.b), PD.T5[r.key][task + j][1]]; }) });
        s.push({ name: ['2', '3', '4'][j] + ' standard', color: cols[j], dash: true, points: rs.map(function (r) { return [Math.log10(r.b), PD.T5[r.key][task + j][0]]; }) });
      });
      U.lines(box, s, { xmin: -0.5, xmax: 2.8, ymin: 0, ymax: 100, xticks: rs.map(function (r) { return Math.log10(r.b); }), xfmt: function (v) { const b = Math.pow(10, v); return b < 1 ? Math.round(b * 1000) + 'M' : Math.round(b) + 'B'; }, xlabel: 'parameters (log scale)', ylabel: 'solve rate (%)', height: 240, ydec: 0 });
      const top = PD.T5[rs[rs.length - 1].key];
      note.innerHTML = rs[rs.length - 1].key + ', ' + (task ? 'coin flip' : 'last letters') + ': standard ' + [0, 1, 2].map(function (j) { return U.f(top[task + j][0], 1); }).join(' / ') + ', chain of thought ' + [0, 1, 2].map(function (j) { return U.f(top[task + j][1], 1); }).join(' / ') + ' for 2 / 3 / 4. ' + (task ? 'Coin flip has two answers, so 50% is chance.' : 'Concatenation answers are strings, so chance is ≈ 0%.');
    }
    draw();
  };

  // ---------- benchmark cards with a precision calculator ----------
  W.benchCards = function (host) {
    Book.head(host, 'The maths test sets, and how precise a score on each is', 'Pick a benchmark and a solve rate. The widget computes the standard error, the usual ± for a share measured on N questions: √(p(1 − p)/N).');
    let i = 0, p = 50;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'benchmark:', PD.T12.map(function (r, j) { return { value: j, label: r[0] + ' (' + U.int(r[1]) + ')' }; }), i, function (v) { i = +v; draw(); });
    Book.slider(ctr, 'solve rate p (%)', 1, 99, 1, p, function (v) { p = v; draw(); });
    function draw() {
      const N = PD.T12[i][1], se = Math.sqrt(p / 100 * (1 - p / 100) / N) * 100;
      U.hbars(box, PD.T12.map(function (r) { return { label: r[0], value: r[1], color: r[0] === PD.T12[i][0] ? C.orange : C.blue, note: U.int(r[1]) + ' questions' }; }), { min: 0, max: 2300, lw: 160, ticks: [0, 1000, 2000] });
      note.innerHTML = PD.T12[i][0] + ': N = ' + U.int(N) + '. At p = ' + p + '%, the standard error is √(' + (p / 100).toFixed(2) + ' × ' + (1 - p / 100).toFixed(2) + ' / ' + N + ') = <b>' + U.f(se, 2) + ' points</b>. A difference of about 2 × ' + U.f(se, 1) + ' = ' + U.f(2 * se, 1) + ' points could be chance. (Computed here; the paper gives no error bars except the order spreads in Tables 6–7.)';
    }
    draw();
  };

  // ---------- model zoo: sizes on a log scale ----------
  W.scaleLadder = function (host) {
    Book.head(host, 'Every model in the paper, on one ruler', 'Sizes on a logarithmic scale (each tick ×10). Click a family to highlight it. The toy models of this book are added at the bottom for comparison.');
    let hi = 'PaLM';
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    ['LaMDA', 'GPT', 'PaLM', 'UL2'].forEach(function (f) { Book.button(ctr, f, function () { hi = f; draw(); }); });
    function draw() {
      box.innerHTML = ''; const svg = U.svg(box, 640, 210), X = function (b) { return 40 + (Math.log10(b) + 5) / 8 * 560; };
      for (let e = -5; e <= 3; e++) { const x = X(Math.pow(10, e)); Book.svg('line', { x1: x, x2: x, y1: 20, y2: 190, stroke: 'var(--line)' }, svg); U.text(svg, x, 205, e < 0 ? (e === -3 ? '1M' : e === -4 ? '100k' : e === -5 ? '10k' : e === -1 ? '100M' : '10M') : e === 0 ? '1B' : e === 1 ? '10B' : e === 2 ? '100B' : '1T', { size: 11 }); }
      ['LaMDA', 'GPT', 'PaLM', 'UL2'].forEach(function (f, k) {
        const fam = PD.FAMILIES.filter(function (x) { return x.name === f; })[0], y = 34 + k * 34;
        U.text(svg, 4, y + 4, f, { anchor: 'start', size: 11.5 });
        fam.b.forEach(function (b, j) { Book.svg('circle', { cx: X(b), cy: y, r: f === hi ? 7 : 5, fill: f === hi ? FAM[f] : U.rgba(FAM[f], 0.4) }, svg); if (f === hi) U.text(svg, X(b), y - 11, fam.sizes[j], { size: 10.5 }); });
      });
      const toy = window.GC && GC.sizes ? GC.sizes() : [];
      toy.forEach(function (t) { Book.svg('rect', { x: X(t.params / 1e9) - 4, y: 170, width: 8, height: 8, fill: C.grey }, svg); });
      U.text(svg, 4, 178, 'toys', { anchor: 'start', size: 11.5 });
      const fam = PD.FAMILIES.filter(function (x) { return x.name === hi; })[0], r = fam.b[fam.b.length - 1] / fam.b[0];
      note.innerHTML = hi + ': ' + fam.sizes.join(', ') + (fam.b.length > 1 ? '; the largest is ' + U.f(r, 0) + '× the smallest (computed).' : '.') + (toy.length ? ' The book’s toys have ' + toy.map(function (t) { return U.int(t.params); }).join(', ') + ' weights: PaLM 540B is about ' + U.int(540e9 / toy[toy.length - 1].params) + ' times larger than the biggest toy.' : '') + ' Codex is not drawn: its size is not given.';
    }
    draw();
  };
  W.modelZoo = function (host) {
    Book.head(host, 'How many answers did the arithmetic study generate?', 'Count the generated answers behind Table 2: models × benchmarks × 2 prompt styles × test questions, with LaMDA run five times (five exemplar orders). Toggle what to include.');
    let seeds = true;
    const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.button(ctr, 'LaMDA ×5 orders on/off', function () { seeds = !seeds; draw(); });
    function draw() {
      const nTest = { GSM8K: 1319, SVAMP: 1000, ASDiv: 2096, AQuA: 254, MAWPS: 562 + 508 + 395 + 600 }, tot = Object.keys(nTest).reduce(function (s, k) { return s + nTest[k]; }, 0);
      const fams = rows(PD.T2).map(function (r) { return { k: r.key, n: tot * 2 * (seeds && r.fam === 'LaMDA' ? 5 : 1) }; });
      U.hbars(box, fams.map(function (f) { return { label: f.k, value: f.n, color: C.blue, note: U.int(f.n) }; }), { min: 0, lw: 120, rowH: 20 });
      const sum = fams.reduce(function (s, f) { return s + f.n; }, 0);
      note.innerHTML = 'Test questions per prompt style across the five benchmarks: ' + U.int(tot) + ' (MAWPS = its four subsets). Total generated answers: <b>' + U.int(sum) + '</b> (computed from Table 12; the paper does not give this count). Each of them is one greedy decode of up to a few hundred tokens.';
    }
    draw();
  };

  // ---------- task gallery ----------
  const TASKS = [
    ['GSM8K', 'free number', 'Multi-step grade-school word problems.', 'PaLM 540B', [17.9, 56.9], 0],
    ['AQuA', '5 choices', 'Algebra word problems with five options.', 'PaLM 540B', [25.2, 35.8], 20],
    ['CSQA', '5 choices', 'Everyday-knowledge questions with five options.', 'PaLM 540B', [78.1, 79.9], 20],
    ['StrategyQA', 'yes / no', 'Questions needing an unstated multi-hop strategy.', 'PaLM 540B', [68.6, 77.8], 50],
    ['Date', 'a date', 'Work out a date from a short story about dates.', 'PaLM 540B', [49.0, 65.3], null],
    ['Sports', 'yes / no', 'Is a sentence about a named athlete and a sport plausible?', 'PaLM 540B', [80.5, 95.4], 50],
    ['SayCan', 'a plan', 'Turn a request into a sequence of robot actions.', 'PaLM 540B', [80.8, 91.7], null],
    ['Last letters (2)', 'a string', 'Join the last letters of each word of a name.', 'PaLM 540B', [7.6, 99.4], 0],
    ['Coin flip (2)', 'yes / no', 'Is a coin still heads up after some people flip it?', 'PaLM 540B', [98.1, 100.0], 50]];
  W.taskGallery = function (host) {
    Book.head(host, 'Nine tasks, side by side', 'What each task asks, what kind of answer it needs, what guessing would score, and PaLM 540B with standard and chain-of-thought prompting (Tables 2, 4, 5).');
    let i = 0; const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'task:', TASKS.map(function (t, j) { return { value: j, label: t[0] }; }), i, function (v) { i = +v; draw(); });
    function draw() {
      const t = TASKS[i];
      U.hbars(box, TASKS.map(function (x, j) { return { label: x[0], value: x[4][1] - x[4][0], color: j === i ? C.orange : gcol(x[4][1] - x[4][0]), note: sgn(x[4][1] - x[4][0]) }; }), { min: 0, max: 100, lw: 130, rowH: 20, ticks: [0, 25, 50, 75, 100] });
      note.innerHTML = '<b>' + t[0] + '</b>: ' + t[2] + ' Answer: ' + t[1] + '. ' + (t[5] != null ? 'Guessing scores about ' + t[5] + '%. ' : 'No simple guessing baseline. ') + t[3] + ': ' + U.f(t[4][0], 1) + ' → ' + U.f(t[4][1], 1) + '. Bars: points gained by chain of thought (computed).';
    }
    draw();
  };

  // ---------- discussion widgets ----------
  W.emergenceLab = function (host) {
    Book.head(host, 'Where does chain of thought start to pay?', 'For each family and benchmark, the smallest size at which chain of thought beats standard prompting by at least the threshold. Move the threshold.');
    let th = 2; const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'threshold (points)', 0, 10, 0.5, th, function (v) { th = v; draw(); });
    function draw() {
      box.innerHTML = ''; const head = ['family'].concat(PD.ARITH), body = [], firsts = [];
      ['LaMDA', 'GPT', 'PaLM'].forEach(function (f) {
        const rs = rows(PD.T2).filter(function (r) { return r.fam === f; });
        body.push([f].concat(PD.ARITH.map(function (_, c) { const r = rs.filter(function (r) { return gain(PD.T2[r.key][c]) >= th; })[0]; if (r) firsts.push(r.b); return r ? r.size : '<span style="color:var(--muted)">never</span>'; })));
      });
      U.table(box, head, body);
      firsts.sort(function (a, b) { return a - b; }); const med = firsts.length ? firsts[Math.floor(firsts.length / 2)] : null;
      note.innerHTML = 'Threshold ' + U.f(th, 1) + ' points: ' + firsts.length + ' of 15 family–benchmark pairs ever reach it; the median first size is <b>' + (med == null ? '—' : med >= 1 ? U.f(med, 0) + 'B' : U.f(med * 1000, 0) + 'M') + '</b> (computed). The paper’s summary, “∼100B parameters”, is this kind of reading.';
    }
    draw();
  };
  W.limitsCheck = function (host) {
    Book.head(host, 'Right answer, wrong reasoning: how likely?', 'If a chain of thought goes wrong and the model then picks an answer at random, how often is it right anyway? It depends on how many answers are possible.');
    let m = 2, wrongChains = 30; const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'answer type:', [{ value: 2, label: 'yes / no (2)' }, { value: 5, label: 'multiple choice (5)' }, { value: 100, label: 'a number up to 100' }, { value: 1000, label: 'a number up to 1,000' }], m, function (v) { m = +v; draw(); });
    Book.slider(ctr, 'share of chains that are wrong (%)', 0, 80, 1, wrongChains, function (v) { wrongChains = v; draw(); });
    function draw() {
      const lucky = wrongChains / m, right = 100 - wrongChains + lucky, share = lucky / right;
      U.hbars(box, [{ label: 'right answer, right chain', value: 100 - wrongChains, color: C.green, note: U.f(100 - wrongChains, 1) + '%' }, { label: 'right answer, wrong chain', value: lucky, color: C.orange, note: U.f(lucky, 1) + '%' }, { label: 'wrong answer', value: wrongChains - lucky, color: C.red, note: U.f(wrongChains - lucky, 1) + '%' }], { min: 0, max: 100, lw: 200 });
      note.innerHTML = 'Computed: of all right answers, <b>' + U.pct(share, 0) + '</b> came from a wrong chain. With free-number answers (GSM8K) that share is tiny, which matches 1 in 50 in App. D.1; with yes/no it is large, which is why the paper warns about commonsense tasks.';
    }
    draw();
  };
  W.whenAdvisor = function (host) {
    Book.head(host, 'App. A.3 as a table: flat curve, many steps, big model', 'For PaLM, each benchmark’s standard-prompting gain from 8B to 540B (a flat curve is a small number), and the chain-of-thought gain at 540B. Sort and compare.');
    const list = [];
    PD.ARITH.forEach(function (c, i) { list.push({ n: c, s: PD.T2['PaLM 540B'][i][0] - PD.T2['PaLM 8B'][i][0], g: gain(PD.T2['PaLM 540B'][i]) }); });
    PD.MAWPS.forEach(function (c, i) { list.push({ n: 'MAWPS ' + c, s: PD.T3['PaLM 540B'][i][0] - PD.T3['PaLM 8B'][i][0], g: gain(PD.T3['PaLM 540B'][i]) }); });
    PD.COMMON.forEach(function (c, i) { list.push({ n: c, s: PD.T4['PaLM 540B'][i][0] - PD.T4['PaLM 8B'][i][0], g: gain(PD.T4['PaLM 540B'][i]) }); });
    let by = 'g'; const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.select(ctr, 'sort by:', [{ value: 'g', label: 'chain-of-thought gain at 540B' }, { value: 's', label: 'standard-prompting gain 8B → 540B' }], by, function (v) { by = v; draw(); });
    function draw() {
      box.innerHTML = ''; const L = list.slice().sort(function (a, b) { return b[by] - a[by]; });
      U.table(box, ['benchmark', 'standard 8B → 540B', 'chain of thought gain at 540B'], L.map(function (x) { return [x.n, sgn(x.s), '<b style="color:' + gcol(x.g) + '">' + sgn(x.g) + '</b>']; }));
      const n = list.length, mx = list.reduce(function (s, x) { return s + x.s; }, 0) / n, my = list.reduce(function (s, x) { return s + x.g; }, 0) / n;
      let sxy = 0, sxx = 0, syy = 0; list.forEach(function (x) { sxy += (x.s - mx) * (x.g - my); sxx += (x.s - mx) * (x.s - mx); syy += (x.g - my) * (x.g - my); });
      note.innerHTML = 'Correlation across these ' + n + ' benchmarks between the two columns: <b>' + U.f(sxy / Math.sqrt(sxx * syy), 2) + '</b> (computed here). Benchmarks where standard prompting already rose steeply (or was near the top) tend to gain less from chain of thought; MultiArith and GSM8K, which stay low under standard prompting, gain most.';
    }
    draw();
  };
  W.relatedMap = function (host) {
    Book.head(host, 'Two roads into chain-of-thought prompting', 'Click a box to see what that work did and what it needed. Left road: intermediate steps (needs training). Right road: few-shot prompting (no training, but weak at reasoning).');
    const items = [['Ling et al. 2017', 'Rationales for maths problems, model trained from scratch.', 'training', 40, 40], ['Cobbe et al. 2021', 'GSM8K; fine-tune GPT-3 on rationales, plus a verifier.', 'training', 40, 100], ['Nye et al. 2021', 'Scratchpads: write intermediate program states, then the output (trained).', 'training', 40, 160], ['Brown et al. 2020', 'Few-shot prompting with GPT-3; weak on multi-step reasoning.', 'prompting', 400, 40], ['Instructions, learned prompts', 'Improve the input side of a prompt.', 'prompting', 400, 110], ['Chain-of-thought prompting 2022', 'Rationales, but only eight, inside a few-shot prompt. No training.', 'both', 220, 220]];
    const box = el('div', null, host), note = U.out(host);
    function draw(sel) {
      box.innerHTML = ''; const svg = U.svg(box, 640, 270);
      items.slice(0, 5).forEach(function (it) { U.arrow(svg, it[3] + 100, it[4] + 40, 320, 216, { color: 'var(--muted)' }); });
      items.forEach(function (it, i) {
        const g = Book.svg('g', { style: 'cursor:pointer' }, svg);
        U.box(g, it[3], it[4], 200, 40, { fill: i === sel ? U.rgba(C.orange, 0.3) : it[2] === 'training' ? U.rgba(C.blue, 0.12) : it[2] === 'prompting' ? U.rgba(C.green, 0.12) : U.rgba(C.red, 0.15), stroke: it[2] === 'both' ? C.red : 'var(--line)' });
        U.text(g, it[3] + 100, it[4] + 25, it[0], { size: 12 });
        g.addEventListener('click', function () { draw(i); });
      });
      const it = items[sel];
      note.innerHTML = '<b>' + it[0] + '</b>: ' + it[1] + ' Road: ' + (it[2] === 'both' ? 'both, keeping rationales and dropping the training.' : it[2] + '.');
    }
    draw(5);
  };
  W.timeline = function (host) {
    Book.head(host, 'From scratch work to reasoning models', 'arXiv first-version months of the papers in this story. Drag the slider to walk through them.');
    const ev = [[2017.3, 'Ling et al.', 'rationales for maths problems'], [2020.4, 'GPT-3', 'few-shot prompting (lesson 10)'], [2021.8, 'GSM8K', 'Cobbe et al.: fine-tune + verifier'], [2021.9, 'Scratchpads', 'Nye et al.'], [2022.05, 'Chain of thought', 'this paper (v1, January 2022)'], [2022.2, 'Self-consistency', 'majority vote over sampled chains (lesson 13)'], [2022.4, 'Zero-shot CoT', '“Let’s think step by step”'], [2022.8, 'ReAct', 'reasoning + actions (lesson 15)'], [2023.4, 'Tree of Thoughts', 'search over chains (lesson 16)']];
    let k = 4; const ctr = el('div', { class: 'controls' }, host), box = el('div', null, host), note = U.out(host);
    Book.slider(ctr, 'event', 0, ev.length - 1, 1, k, function (v) { k = v; draw(); });
    function draw() {
      box.innerHTML = ''; const svg = U.svg(box, 640, 110), X = function (t) { return 30 + (t - 2017) / 6.6 * 580; };
      Book.svg('line', { x1: 30, x2: 610, y1: 60, y2: 60, stroke: 'var(--muted)' }, svg);
      for (let y = 2017; y <= 2023; y++) U.text(svg, X(y), 100, String(y), { size: 11 });
      ev.forEach(function (e, i) { Book.svg('circle', { cx: X(e[0]), cy: 60, r: i === k ? 8 : 5, fill: i === 4 ? C.red : i === k ? C.orange : C.blue }, svg); if (i === k) U.text(svg, X(e[0]), 38, e[1], { size: 12 }); });
      note.innerHTML = '<b>' + ev[k][1] + '</b>: ' + ev[k][2] + '. ' + (k > 4 ? 'About ' + Math.round((ev[k][0] - 2022.05) * 12) + ' months after chain of thought.' : k < 4 ? 'Before chain of thought.' : '');
    }
    draw();
  };
  W.recap = function (host) {
    Book.head(host, 'Check the headline numbers', 'Pick a claim from the summary and the widget shows the exact cells of the paper it rests on.');
    const cl = [['PaLM 540B on GSM8K', function () { return 'Table 2: standard ' + PD.T2['PaLM 540B'][0][0] + ', chain of thought ' + PD.T2['PaLM 540B'][0][1] + '; Table 1: + calculator ' + PD.CALC['PaLM 540B'][0] + '; prior best ' + PD.PRIOR.GSM8K + '.'; }], ['Small models are hurt', function () { return 'GPT on GSM8K: ' + ['GPT 350M', 'GPT 1.3B', 'GPT 6.7B'].map(function (k) { return k + ' ' + PD.T2[k][0].join(' → '); }).join('; ') + ' (Table 2).'; }], ['Ablations do not reproduce it', function () { return 'LaMDA 137B GSM8K: ' + PD.T6.slice(0, 5).map(function (r) { return r[0] + ' ' + r[1][0]; }).join(', ') + ' (Table 6).'; }], ['Robust to writers', function () { return 'GSM8K: ' + PD.T6.slice(5).map(function (r) { return r[0] + ' ' + r[1][0]; }).join(', ') + ' vs standard ' + PD.T6[0][1][0] + ' (Table 6).'; }], ['Length generalisation', function () { return 'PaLM 540B concat OOD 4: standard ' + PD.T5['PaLM 540B'][2][0] + ', chain of thought ' + PD.T5['PaLM 540B'][2][1] + ' (Table 5).'; }]];
    let i = 0; const ctr = el('div', { class: 'controls' }, host), note = U.out(host);
    Book.select(ctr, 'claim:', cl.map(function (c, j) { return { value: j, label: c[0] }; }), i, function (v) { i = +v; draw(); });
    function draw() { note.innerHTML = '<b>' + cl[i][0] + '</b>. ' + cl[i][1](); }
    draw();
  };
})();
