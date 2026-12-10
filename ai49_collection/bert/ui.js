/* Small drawing helpers for this book's widgets (window.TU; copied from lesson 8's ui.js, itself from lesson 7, a candidate for shared/): legends, line charts,
   horizontal bars, vector strips, word chips, tables, network boxes, heat maps, bars under words, and a time-sliced runner for live training.
   Colours come from CSS variables or mid-tone hues that read on both light and dark backgrounds. */
(function () {
  'use strict';
  const Book = window.Book, U = window.TU = {};
  const S = function (t, a, p) { return Book.svg(t, a, p); };
  U.C = { fwd: '#c0392b', rev: '#2b6cb0', enc: '#2f855a', dec: '#6b46c1', teal: '#1f7a7a', orange: '#dd7a1f', red: '#c0392b', blue: '#2b6cb0', grey: '#718096', green: '#2f855a', purple: '#6b46c1', gold: '#b7791f', pink: '#d53f8c' };
  U.rgba = function (hex, a) { const n = parseInt(hex.replace('#', ''), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; };

  U.legend = function (parent, items) {
    const d = Book.el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px 14px;font:12.5px var(--font-ui);margin:4px 0 2px' }, parent);
    items.forEach(function (it) {
      const s = Book.el('span', { style: 'display:inline-flex;align-items:center;gap:6px' }, d);
      Book.el('span', { style: 'display:inline-block;width:18px;height:0;border-top:3px ' + (it.dash ? 'dashed ' : 'solid ') + it.color }, s);
      Book.el('span', { text: it.name }, s);
    });
    return d;
  };

  // line chart: clamps to [ymin, ymax] and shows a legend instead of end labels; returns {svg, X, Y}
  U.lines = function (host, series, o) {
    o = Object.assign({}, o || {}); host.innerHTML = '';
    const lo = o.ymin, hi = o.ymax;
    const ss = series.map(function (s) {
      return Object.assign({}, s, { marker: s.marker || (s.points.length > 25 ? 'none' : undefined), dash: s.dash === true ? '5 4' : s.dash, name: o.endLabels ? s.name : '', points: s.points.filter(function (p) { return isFinite(p[1]); }).map(function (p) { return [p[0], lo != null && hi != null ? Math.max(lo, Math.min(hi, p[1])) : p[1]]; }) });
    }).filter(function (s) { return s.points.length; });
    if (!ss.length) ss.push({ points: [[o.xmin || 0, lo || 0]], color: 'transparent', marker: 'none' });
    const chartHost = Book.el('div', null, host);
    const r = Book.chart.lines(chartHost, ss, o);
    if (!o.endLabels && !o.noLegend) U.legend(host, series.filter(function (s) { return s.name; }).map(function (s) { return { name: s.name, color: s.color, dash: !!s.dash }; }));
    return r;
  };
  // log10-scale y; values must be > 0
  U.logLines = function (host, series, o) {
    o = Object.assign({}, o || {});
    const lo = o.ymin, hi = o.ymax;
    const ss = series.map(function (s) { return Object.assign({}, s, { points: s.points.map(function (p) { return [p[0], Math.log10(Math.max(lo, Math.min(hi, p[1])))]; }) }); });
    const dec = Math.round(Math.log10(hi) - Math.log10(lo));
    o.ymin = Math.log10(lo); o.ymax = Math.log10(hi); o.yticks = o.yticks || (dec > 7 && dec % 2 === 0 ? dec / 2 : dec);
    o.yfmt = function (v) { return U.p10(Math.round(v)); };
    return U.lines(host, ss, o);
  };
  const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  U.p10 = function (e) { if (e === 0) return '1'; if (e === 1) return '10'; return '10' + String(e).split('').map(function (ch) { return SUP[ch]; }).join(''); };

  // a horizontal bar list (long labels): rows [{label, value, color, note}]
  U.hbars = function (host, rows, o) {
    o = o || {}; host.innerHTML = '';
    const W = o.width || 640, rh = o.rowH || 24, lw = o.labelW || o.lw || 170, H = rows.length * rh + 26;
    const svg = S('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' }, host);
    const min = o.min || 0, max = o.max || Math.max.apply(null, rows.map(function (r) { return r.value; })) * 1.1;
    const X = function (v) { return lw + (W - lw - 60) * (v - min) / (max - min); };
    (o.ticks || []).forEach(function (t) {
      S('line', { x1: X(t), x2: X(t), y1: 4, y2: H - 20, stroke: 'var(--line)' }, svg);
      S('text', { x: X(t), y: H - 6, 'text-anchor': 'middle', 'font-size': 11, class: 'svg-text', text: o.tickFmt ? o.tickFmt(t) : t }, svg);
    });
    if (o.ref != null) S('line', { x1: X(o.ref), x2: X(o.ref), y1: 2, y2: H - 20, stroke: 'var(--muted)', 'stroke-dasharray': '4 3', 'stroke-width': 1.4 }, svg);
    rows.forEach(function (r, i) {
      const y = 6 + i * rh;
      S('text', { x: lw - 8, y: y + rh * 0.6, 'text-anchor': 'end', 'font-size': 12, class: 'svg-text', style: r.bold ? 'font-weight:700' : '', text: r.label }, svg);
      if (r.value == null) { S('text', { x: lw + 4, y: y + rh * 0.6, 'font-size': 11.5, class: 'svg-text', text: '—' }, svg); return; }
      S('rect', { x: lw, y: y + 3, width: Math.max(1, X(r.value) - lw), height: rh - 8, rx: 3, fill: r.color || 'var(--accent)' }, svg);
      S('text', { x: X(r.value) + 5, y: y + rh * 0.6, 'font-size': 11.5, 'font-weight': 600, class: 'svg-text', text: r.note != null ? r.note : r.text != null ? r.text : r.value }, svg);
    });
    return svg;
  };

  // a strip of numbers as coloured cells: blue negative, orange positive, strength = size. o: {cell, max, label, numbers}
  U.strip = function (parent, vals, o) {
    o = o || {}; const n = vals.length, c = o.cell || 16, top = o.label ? 15 : 0, cols = o.cols || n, rows = Math.ceil(n / cols);
    const svg = S('svg', { viewBox: '0 0 ' + (cols * c + 2) + ' ' + (rows * c + 2 + top), style: 'width:100%;max-width:' + (o.maxw || cols * c + 2) + 'px;display:block' }, parent);
    if (o.label) S('text', { x: 1, y: 11, 'font-size': 11, class: 'svg-text', text: o.label }, svg);
    const max = o.max || 1;
    for (let i = 0; i < n; i++) {
      const t = Math.max(-1, Math.min(1, vals[i] / max)), x = 1 + (i % cols) * c, y = 1 + top + Math.floor(i / cols) * c;
      S('rect', { x: x + 0.5, y: y + 0.5, width: c - 1, height: c - 1, rx: 2, fill: U.heat(t), stroke: 'var(--line)', 'stroke-width': 0.6 }, svg);
      if (o.numbers) S('text', { x: x + c / 2, y: y + c / 2 + 4, 'text-anchor': 'middle', 'font-size': Math.min(12, c * 0.34), class: 'svg-text', style: 'paint-order:stroke;stroke:var(--panel);stroke-width:2.5px', text: U.f(vals[i], o.digits == null ? 2 : o.digits) }, svg);
    }
    return svg;
  };
  U.heat = function (t) { return t >= 0 ? U.rgba('#dd7a1f', 0.04 + 0.92 * t) : U.rgba('#2b6cb0', 0.04 + 0.92 * -t); };
  U.f = function (x, d) { return (+x).toFixed(d == null ? 2 : d).replace('-', '−'); };
  U.pct = function (x, d) { return (100 * x).toFixed(d == null ? 0 : d) + '%'; };
  U.int = function (x) { return Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  U.esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  // a row of word chips; items: strings or {w, cls, style, title, on}
  U.words = function (parent, items, label) {
    const d = Book.el('div', { class: 'tokrow', style: 'align-items:center' }, parent);
    if (label) Book.el('span', { text: label, style: 'font:600 12px var(--font-ui);color:var(--muted);min-width:64px' }, d);
    items.forEach(function (it) {
      const o = typeof it === 'string' ? { w: it } : it;
      const s = Book.el(o.on ? 'button' : 'span', { class: 'chip ' + (o.cls || ''), text: o.w, style: (o.on ? 'cursor:pointer;' : '') + (o.style || '') }, d);
      if (o.title) s.title = o.title; if (o.on) s.addEventListener('click', o.on);
    });
    return d;
  };
  // a table from rows of cells (HTML strings); head: header cells
  U.table = function (parent, head, rows, o) {
    o = o || {}; const w = Book.el('div', { class: 'scroll-x' }, parent), t = Book.el('table', { class: 'mtab' }, w), h = Book.el('tr', null, t);
    head.forEach(function (c) { Book.el('th', { html: c }, h); });
    rows.forEach(function (r) { const tr = Book.el('tr', r.cls ? { class: r.cls } : null, t); (r.cells || r).forEach(function (c) { Book.el('td', { html: c }, tr); }); });
    return t;
  };
  // arrow marker + helpers for network drawings
  U.svg = function (parent, w, h, minw) { const box = Book.el('div', { class: 'scroll-x' }, parent); const s = S('svg', { viewBox: '0 0 ' + w + ' ' + h, style: 'width:100%;' + (minw ? 'min-width:' + minw + 'px' : ''), role: 'img' }, box); return s; };
  U.arrow = function (svg, x1, y1, x2, y2, o) {
    o = o || {}; const c = o.color || 'var(--muted)', a = Math.atan2(y2 - y1, x2 - x1), k = o.head || 6;
    S('line', { x1: x1, y1: y1, x2: x2 - Math.cos(a) * k * 0.7, y2: y2 - Math.sin(a) * k * 0.7, stroke: c, 'stroke-width': o.w || 1.6, 'stroke-dasharray': o.dash || '' }, svg);
    S('polygon', { points: [[x2, y2], [x2 - k * Math.cos(a - 0.45), y2 - k * Math.sin(a - 0.45)], [x2 - k * Math.cos(a + 0.45), y2 - k * Math.sin(a + 0.45)]].map(function (p) { return p.join(','); }).join(' '), fill: c }, svg);
  };
  U.text = function (svg, x, y, t, o) { o = o || {}; return S('text', { x: x, y: y, 'text-anchor': o.a || 'middle', 'font-size': o.s || 12, class: 'svg-text', style: (o.b ? 'font-weight:700;' : '') + (o.c ? 'fill:' + o.c + ';' : '') + (o.m ? 'font-family:var(--font-mono);' : ''), text: t }, svg); };
  U.box = function (svg, x, y, w, h, o) { o = o || {}; const r = S('rect', { x: x, y: y, width: w, height: h, rx: o.r == null ? 6 : o.r, fill: o.fill || 'var(--panel)', stroke: o.stroke || 'var(--line)', 'stroke-width': o.sw || 1.4 }, svg); if (o.t) U.text(svg, x + w / 2, y + h / 2 + 4, o.t, { s: o.s || 12, b: o.b, c: o.c, m: o.m }); return r; };

  // time-sliced background work: step() does one small piece and returns false when finished; draw() is called about 10×/s.
  U.active = 0;
  U.run = function (step, draw, done) {
    let stopped = false, last = 0; U.active++;
    const h = { stop: function () { if (!stopped) { stopped = true; U.active--; } } };
    const tick = function () {
      if (stopped) return;
      const t0 = performance.now(); let more = true;
      while (more && performance.now() - t0 < 24) more = step() !== false;
      const now = performance.now(); if (now - last > 120 || !more) { last = now; if (draw) draw(); }
      if (more) setTimeout(tick, 0); else { h.stop(); if (done) done(); }
    };
    setTimeout(tick, 30); return h;
  };

  // an alignment matrix like Paper Fig. 3: rows = target words (top to bottom), columns = source words (labels rotated on top).
  // A[i][j] in [0, 1]. o: {gray: true (0 black … 1 white, as in the paper) or accent colour, cell, hi: {i, j} to outline, onCell(i, j), numbers, maxw}
  U.heatmap = function (parent, A, src, tgt, o) {
    o = o || {}; const nr = A.length, nc = src.length, c = o.cell || 22;
    const lw = Math.max(40, 7.2 * Math.max.apply(null, tgt.map(function (w) { return String(w).length; })) + 10);
    const th = Math.max(30, 6.8 * Math.max.apply(null, src.map(function (w) { return String(w).length; })) + 10);
    const W = lw + nc * c + 4, H = th + nr * c + 4;
    const box = Book.el('div', { class: 'scroll-x' }, parent);
    const svg = S('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;max-width:' + (o.maxw || W * 1.25) + 'px;display:block', role: 'img' }, box);
    src.forEach(function (w, j) { S('text', { x: 0, y: 0, transform: 'translate(' + (lw + j * c + c / 2 + 4) + ',' + (th - 4) + ') rotate(-90)', 'font-size': 11.5, class: 'svg-text', text: w }, svg); });
    for (let i = 0; i < nr; i++) {
      S('text', { x: lw - 5, y: th + i * c + c / 2 + 4, 'text-anchor': 'end', 'font-size': 11.5, class: 'svg-text', text: tgt[i] }, svg);
      for (let j = 0; j < nc; j++) {
        const v = Math.max(0, Math.min(1, A[i][j] || 0)), g = Math.round(255 * v);
        const fill = o.gray === false ? U.rgba(o.color || '#1f7a7a', 0.04 + 0.96 * v) : 'rgb(' + g + ',' + g + ',' + g + ')';
        const r = S('rect', { x: lw + j * c, y: th + i * c, width: c, height: c, fill: fill, stroke: o.gray === false ? 'var(--line)' : '#333', 'stroke-width': 0.4 }, svg);
        if (o.numbers && v >= 0.05) S('text', { x: lw + j * c + c / 2, y: th + i * c + c / 2 + 3.5, 'text-anchor': 'middle', 'font-size': Math.min(10, c * 0.42), style: 'fill:' + (o.gray === false ? 'var(--ink)' : (v > 0.55 ? '#000' : '#fff')), text: (v * 100).toFixed(0) }, svg);
        if (o.onCell) { r.style.cursor = 'pointer'; (function (i, j) { r.addEventListener('click', function () { o.onCell(i, j); }); })(i, j); }
      }
    }
    if (o.hi) S('rect', { x: lw + o.hi.j * c, y: th + o.hi.i * c, width: c, height: c, fill: 'none', stroke: '#dd7a1f', 'stroke-width': 2.5 }, svg);
    if (o.row != null) S('rect', { x: lw, y: th + o.row * c, width: nc * c, height: c, fill: 'none', stroke: '#dd7a1f', 'stroke-width': 2.2 }, svg);
    return svg;
  };
  // a row of weights as bars under words (α over the source)
  U.alphaBars = function (parent, words, a, o) {
    o = o || {}; const n = words.length, cw = Math.max(o.cw || 56, 7 * Math.max.apply(null, words.map(function (w) { return String(w).length; })) + 10), H = o.h || 90, W = n * cw + 4;
    const svg = U.svg(parent, W, H + 34, Math.min(W, 520));
    const mx = o.max || 1;
    for (let j = 0; j < n; j++) {
      const v = Math.max(0, a[j]), h = (H - 18) * v / mx, x = 2 + j * cw;
      S('rect', { x: x + 6, y: H - h, width: cw - 12, height: h, rx: 3, fill: o.color || 'var(--accent)' }, svg);
      U.text(svg, x + cw / 2, H - h - 4, (o.fmt || function (q) { return q.toFixed(2); })(a[j]), { s: 11 });
      U.text(svg, x + cw / 2, H + 16, words[j], { s: 12, b: o.bold === j });
    }
    return svg;
  };

  // run an expensive function after the browser paints (so a "computing…" note shows first)
  U.later = function (fn) { setTimeout(fn, 20); };
  U.out = function (parent) { return Book.el('div', { class: 'out' }, parent); };
  U.note = function (parent, html) { return Book.el('div', { class: 'note', html: html }, parent); };
})();
