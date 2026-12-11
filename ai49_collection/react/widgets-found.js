/* Part I widgets: prompts, the agent loop, the Wikipedia tool and the answer check. The tool and the metric are line-by-line
   JavaScript copies of the released code (wikienv.py, wrappers.py); the live widgets run the stored toy (common.js).
   Shared helpers live in window.RH. */
(function () {
  'use strict';
  const Book = window.Book, W = Book.widgets, el = Book.el, U = window.TU, C = U.C;
  const RH = window.RH = {};

  // ---------- helpers shared by all parts ----------
  RH.LAB = { Q: 'Question', T: 'Thought', A: 'Action', O: 'Observation' };
  /* toy words → readable text: letters of one name and digits of one number are joined; 'search [ a b c ]' → 'search[abc]' */
  RH.join = function (ws) {
    // names are 3 letters (people) or 2 (cities); the 'older' question puts two names side by side, so runs stop at 3 letters
    let s = '', prev = '', run = 0;
    ws.forEach(function (w) {
      const kind = function (x) { return /^[a-p]$/.test(x) ? 'l' : /^[0-9]$/.test(x) ? 'd' : ''; }, k = kind(w);
      if (w === '[' || w === ']' || w === ',' || w === '.' || w === '?') { s += w; run = 0; }
      else if (k && k === kind(prev) && !(k === 'l' && run >= 3)) { s += w; run++; }
      else { s += (s && prev !== '[' ? ' ' : '') + w; run = 1; }
      prev = w;
    });
    return s;
  };
  /* items [{w, k}] (k: 'q' prompt, 'm' model, 'o' observation, 'e' edited) → lines [{tag, text, k}] */
  RH.lines = function (items) {
    const out = []; let cur = null;
    items.forEach(function (it, i) {
      if (it.w === '|' || /^(STD|COT|ACT|RCT)$/.test(it.w)) return;
      const nx = items[i + 1] ? items[i + 1].w : '';  // 'A' is also country A: a tag only before an action word
      if (RH.LAB[it.w] && (it.w !== 'A' || /^(search|lookup|finish)$/.test(nx))) { cur = { tag: it.w, ws: [], k: it.k }; out.push(cur); return; }
      if (!cur) { cur = { tag: '', ws: [], k: it.k }; out.push(cur); }
      cur.ws.push(it.w); if (it.k === 'e') cur.k = 'e';
    });
    return out.map(function (l) { return { tag: l.tag, text: RH.join(l.ws), k: l.k }; });
  };
  RH.show = function (host, items, o) {
    o = o || {}; const box = el('div', { class: 'traj' }, host), ls = RH.lines(items); let n = { T: 0, A: 0, O: 0 };
    ls.forEach(function (l) {
      if (l.tag === 'T' || l.tag === 'A' || l.tag === 'O') n[l.tag]++;
      const lab = l.tag === 'Q' ? 'Question: ' : l.tag ? RH.LAB[l.tag] + (o.numbers === false ? '' : ' ' + n[l.tag]) + ': ' : '';
      el('div', { class: 't' + l.tag + (l.k === 'e' ? ' tE' : ''), text: lab + l.text }, box);
    });
    return box;
  };
  RH.world = function () { return window.GR && window.GR.world; };
  RH.seen = function (p) { const c = window.GR && window.GR.count; return c ? (c[p] || 0) : null; };
  /* people for pickers: a mix of never-seen, rare and common people, labelled with how often training asked about them */
  RH.peopleOptions = function (n) {
    const Wd = RH.world(); if (!Wd) return [];
    const ps = Wd.people.slice().sort(function (a, b) { return RH.seen(a) - RH.seen(b); }), pick = [], step = Math.max(1, Math.floor(ps.length / n));
    for (let i = 0; i < ps.length && pick.length < n; i += step) pick.push(ps[i]);
    return pick.map(function (p) { const c = RH.seen(p); return { value: p, label: p + (c ? ' (asked about ' + U.int(c) + '× in training)' : ' (never in training)') }; });
  };
  RH.truth = function (q) {
    const Wd = RH.world(), P = Wd.P;
    if (q[0] === 'country') return q[1] + ' was born in ' + P[q[1]].born + ', which is in ' + Wd.C[P[q[1]].born].in + '. Right answer: ' + AT.gold(Wd, q) + '.';
    return q[1] + ' was born in year ' + P[q[1]].year + ', ' + q[2] + ' in year ' + P[q[2]].year + '. Right answer: ' + AT.gold(Wd, q) + '.';
  };
  RH.need = function (host) { if (!window.GC || !GC.has() || !RH.world()) { GC.bad(host, 'the stored toy (toy-weights.js, toy-results.js) is missing'); return false; } return true; };
  /* run several styles on one question side by side, animated */
  RH.multi = function (host, styles, o) {
    o = o || {}; const ctr = el('div', { class: 'controls' }, host), grid = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px' }, host), note = U.out(host);
    if (!RH.need(grid)) return;
    const Wd = RH.world(), opts = RH.peopleOptions(12); let who = o.who || (opts[0] && opts[0].value), kind = 'country', other = opts[opts.length - 1].value, job = null;
    Book.select(ctr, 'person:', opts, who, function (v) { who = v; go(); });
    Book.select(ctr, 'question:', [{ value: 'country', label: 'country of birth' }, { value: 'older', label: 'born first? (vs a common person)' }], kind, function (v) { kind = v; go(); });
    function go() {
      if (job) job.stop(); grid.innerHTML = ''; const q = kind === 'country' ? ['country', who] : ['older', who, other === who ? opts[opts.length - 2].value : other];
      const m = GC.model(), ags = styles.map(function (st) { return new GC.Agent(m, q, st); }), boxes = styles.map(function (st) {
        const c = el('div', null, grid); el('div', { html: '<b>' + AT.STYLE[st] + '</b>', style: 'font:600 13px var(--font-ui)' }, c); return el('div', null, c);
      });
      note.innerHTML = 'Question: <b>' + AT.qtext(q) + '</b> · the toy encyclopedia: ' + RH.truth(q);
      const draw = function () { ags.forEach(function (a, i) { boxes[i].innerHTML = ''; RH.show(boxes[i], a.items, { numbers: false }); if (a.done) el('div', { html: a.right() ? '<b style="color:' + C.green + '">✓ right</b>' : '<b style="color:' + C.red + '">✗ ' + (a.answer() === null ? 'no answer (' + a.end + ')' : 'wrong: ' + a.answer()) + '</b>', style: 'font:13px var(--font-ui)' }, boxes[i]); }); };
      job = U.run(function () { let more = false; ags.forEach(function (a) { if (!a.done) { a.next(); more = true; } }); return more; }, draw, draw);
    }
    go();
  };

  W.heroDemo = function (host) {
    Book.head(host, 'Memory or search? Ask a tiny model', 'A small language model trained in this book on an invented encyclopedia (Part III). Left: it reasons from memory (chain-of-thought). Right: it reasons and searches (ReAct). Start with someone it never read about.');
    RH.multi(host, ['COT', 'RCT']);
  };

  W.fourWays = function (host) {
    Book.head(host, 'Four ways to answer, live', 'The same toy answers in the paper’s four styles: Standard (answer only), CoT (reason only), Act (search only), ReAct (both). Pick a person; the less often the toy saw them in training, the more memory fails.');
    RH.multi(host, ['STD', 'COT', 'ACT', 'RCT']);
  };

  // ---------- real prompts ----------
  RH.exemplars = function (text, task) {  // split a released prompt into its solved examples
    const key = task === 'fv' ? 'Claim:' : 'Question:', parts = text.split(new RegExp('(?=^' + key + ')', 'm'));
    return parts.filter(function (p) { return p.indexOf(key) === 0; }).map(function (p) { return p.trim(); });
  };
  W.promptBuild = function (host) {
    Book.head(host, 'The real prompts', 'The exemplars released with the paper’s code. Choose a task and a method; type a question to see the exact text the ReAct loop sends to the model for its first step.');
    const RP = window.RP; if (!RP) return GC.bad(host, 'realprompts.js is missing');
    const ctr = el('div', { class: 'controls' }, host), qin = el('input', { type: 'text', value: 'Which magazine was started first, Arthur’s Magazine or First for Women?', style: 'width:100%;margin:4px 0' }, host), stats = U.out(host), box = el('div', { class: 'traj', style: 'max-height:340px' }, host);
    let task = 'hq', meth = 'ReAct';
    Book.select(ctr, 'task:', [{ value: 'hq', label: 'HotpotQA (6 exemplars)' }, { value: 'fv', label: 'Fever (3 exemplars)' }], task, function (v) { task = v; qin.value = v === 'fv' ? 'Nikolaj Coster-Waldau worked with the Fox Broadcasting Company.' : 'Which magazine was started first, Arthur’s Magazine or First for Women?'; draw(); });
    Book.select(ctr, 'method:', ['Standard', 'CoT', 'Act', 'ReAct'], meth, function (v) { meth = v; draw(); });
    qin.addEventListener('input', draw);
    function draw() {
      const ex = RP[task][meth], full = meth === 'ReAct' ? (task === 'hq' ? RP.instr + ex : ex) + (task === 'hq' ? 'Question: ' : 'Claim: ') + qin.value + '\nThought 1:' : ex;
      box.textContent = full;
      const lines = full.split('\n'), cnt = function (re) { return lines.filter(function (l) { return re.test(l); }).length; }, obs = lines.filter(function (l) { return /^Observation/.test(l); }).join('\n').length;
      const words = full.split(/\s+/).filter(Boolean).length;
      stats.innerHTML = U.int(full.length) + ' characters, ' + U.int(words) + ' words, ' + RH.exemplars(ex, task).length + ' solved examples. Lines: ' + cnt(/^Thought/) + ' thoughts, ' + cnt(/^Action/) + ' actions, ' + cnt(/^Observation/) + ' observations, ' + cnt(/^Answer/) + ' answers' +
        (obs ? '; observations are ' + U.pct(obs / full.length) + ' of the characters.' : '.') +
        (meth === 'ReAct' ? ' This is the text of the first call; at step i the call ends with “Thought i:” after everything so far.' : ' The released notebooks run only ReAct; these exemplars are released without their runner, so the widget shows them alone.');
    }
    draw();
  };

  // ---------- one real exemplar, step by step ----------
  RH.steps = function (ex) {  // a ReAct exemplar → {q, steps: [{t, a, o}]}
    const L = ex.split('\n'), q = L[0].replace(/^(Question|Claim): /, ''), st = [];
    L.slice(1).forEach(function (l) {
      const m = l.match(/^(Thought|Action|Observation) (\d+): ?(.*)$/); if (!m) return;
      const i = +m[2] - 1; st[i] = st[i] || {}; st[i][m[1][0].toLowerCase()] = m[3];
    });
    return { q: q, steps: st.filter(Boolean) };
  };
  W.ctxGrow = function (host) {
    Book.head(host, 'The context grows', 'One of the paper’s HotpotQA exemplars, step by step. The context at step t is everything before the next action. Colours show who wrote each line.');
    const RP = window.RP; if (!RP) return GC.bad(host, 'realprompts.js is missing');
    const exs = RH.exemplars(RP.hq.ReAct, 'hq').map(RH.steps), ctr = el('div', { class: 'controls' }, host), box = el('div', { class: 'traj' }, host), note = U.out(host);
    let k = 4, t = 1, sl;
    Book.select(ctr, 'exemplar:', exs.map(function (e, i) { return { value: i, label: (i + 1) + '. ' + e.q.slice(0, 48) + (e.q.length > 48 ? '…' : '') }; }), k, function (v) { k = +v; t = 1; sl.max = exs[k].steps.length; sl.value = 1; draw(); });
    sl = Book.slider(ctr, 'step t', 1, exs[k].steps.length, 1, t, function (v) { t = v; draw(); });
    function draw() {
      const e = exs[k]; box.innerHTML = ''; let mod = 0, env = 0;
      el('div', { class: 'tQ', text: 'Question: ' + e.q }, box);
      for (let i = 0; i < Math.min(t, e.steps.length); i++) {
        const s = e.steps[i], last = i === t - 1;
        if (s.t != null) { el('div', { class: 'tT', text: 'Thought ' + (i + 1) + ': ' + s.t }, box); mod += s.t.length; }
        if (s.a != null) { el('div', { class: 'tA', text: 'Action ' + (i + 1) + ': ' + s.a }, box); mod += s.a.length; }
        if (s.o != null && !(last && t === e.steps.length && s.o == null)) { el('div', { class: 'tO', text: 'Observation ' + (i + 1) + ': ' + s.o }, box); env += s.o.length; }
      }
      note.innerHTML = 'After step ' + t + ' of ' + e.steps.length + ': the model has written ' + U.int(mod) + ' characters (thoughts and actions), the environment ' + U.int(env) + ' (observations), plus the question (' + e.q.length + '). ' +
        (t === e.steps.length ? 'The last action is Finish, so no observation follows.' : 'The next call to the model receives all of it, after the six exemplars.');
    }
    draw();
  };

  // ---------- thoughts change nothing outside ----------
  W.thoughtWorld = function (host) {
    Book.head(host, 'What a thought does to the world', 'Act in the toy encyclopedia by hand. Searches and lookups change the tool’s state (current page, lookup position) and return an observation; a thought only adds a line to the transcript.');
    const box = el('div', null, host); if (!RH.need(box)) return;
    const Wd = RH.world(), opts = RH.peopleOptions(8); let who = opts[3].value, env, items;
    const ctr = el('div', { class: 'controls' }, box), btns = el('div', { class: 'controls' }, box), tr = el('div', null, box), st = U.out(box);
    Book.select(ctr, 'person:', opts, who, function (v) { who = v; reset(); });
    Book.button(ctr, 'reset', reset);
    function reset() { env = new AT.Env(Wd); items = []; ['Q', 'country'].concat(who.split(''), ['?']).forEach(function (w) { items.push({ w: w, k: 'q' }); }); buttons(); draw(); }
    function act(ws) { ['A'].concat(ws).forEach(function (w) { items.push({ w: w, k: 'm' }); }); const o = env.step(ws); if (o.length) ['O'].concat(o).forEach(function (w) { items.push({ w: w, k: 'o' }); }); buttons(); draw(); }
    function think(ws) { ['T'].concat(ws).forEach(function (w) { items.push({ w: w, k: 'm' }); }); draw(true); }
    function buttons() {
      btns.innerHTML = ''; const P = Wd.P[who], c = P.born;
      Book.button(btns, 'search[' + who + ']', function () { act(['search', '['].concat(who.split(''), [']'])); });
      Book.button(btns, 'lookup[born]', function () { act(['lookup', '[', 'born', ']']); });
      Book.button(btns, 'search[' + c + ']', function () { act(['search', '['].concat(c.split(''), [']'])); });
      Book.button(btns, 'think: “' + who + ' born ? then in ?”', function () { think(who.split('').concat(['born', '?', 'then', 'in', '?', '.'])); });
      Book.button(btns, 'finish[' + Wd.C[c].in + ']', function () { act(['finish', '[', Wd.C[c].in, ']']); });
    }
    function draw(th) {
      tr.innerHTML = ''; RH.show(tr, items);
      st.innerHTML = 'Tool state: current page <b>' + (env.cur || 'none') + '</b>, lookup keyword <b>' + (env.lk || 'none') + '</b> (next result ' + (env.lk ? env.li + 1 : '–') + '), tool calls ' + env.steps + (env.answer !== null ? ', finished with “' + env.answer + '”' : '') + '.' +
        (th ? ' <b>The thought changed none of these.</b>' : '');
    }
    reset();
  };

  // ---------- the loop, live ----------
  W.loopTrace = function (host) {
    Book.head(host, 'Inside the loop', 'The toy answers with ReAct. Each “call” is what the model writes until an action closes with “]”; then the environment pastes in its observation. Model-written tokens are coloured, environment tokens grey; hover a token for its probability.');
    const box = el('div', null, host); if (!RH.need(box)) return;
    const opts = RH.peopleOptions(10), ctr = el('div', { class: 'controls' }, box), out = el('div', null, box), tally = U.out(box); let who = opts[1].value, kind = 'older';
    Book.select(ctr, 'person:', opts, who, function (v) { who = v; go(); });
    Book.select(ctr, 'question:', [{ value: 'country', label: 'country of birth' }, { value: 'older', label: 'born first? (vs a common person)' }], kind, function (v) { kind = v; go(); });
    function go() {
      const q = kind === 'country' ? ['country', who] : ['older', who, opts[opts.length - 1].value === who ? opts[opts.length - 2].value : opts[opts.length - 1].value];
      const a = new GC.Agent(GC.model(), q, 'RCT').run(); out.innerHTML = '';
      const calls = []; let cur = null;
      a.items.forEach(function (it) {
        if (it.k === 'q') return;
        if (it.k === 'm') { if (!cur || cur.env) { cur = { m: [], env: null }; calls.push(cur); } cur.m.push(it); }
        else { cur.env = cur.env || []; cur.env.push(it); }
      });
      let nm = 0, ne = 0;
      calls.forEach(function (c, i) {
        const row = el('div', { style: 'margin:6px 0;font:12.5px/1.9 var(--font-mono)' }, out); el('b', { text: 'call ' + (i + 1) + ' ', style: 'font-family:var(--font-ui)' }, row);
        c.m.forEach(function (it) { nm++; el('span', { text: it.w, title: 'p = ' + U.f(it.p, 3), style: 'padding:0 3px;margin:1px;border-radius:3px;background:' + U.rgba('#2f7d5b', 0.15 + 0.5 * it.p) }, row); });
        if (c.env) { const e = el('div', { style: 'margin-left:18px' }, row); el('i', { text: 'environment: ', style: 'font-family:var(--font-ui);color:var(--muted)' }, e); c.env.forEach(function (it) { ne++; el('span', { text: it.w, style: 'padding:0 3px;margin:1px;color:var(--muted)' }, e); }); }
      });
      const fv = window.RR ? window.RR.fever : null, bad = fv ? fv.reduce(function (s, e) { return s + e.bad; }, 0) : null, eps = fv ? fv.filter(function (e) { return e.bad; }).length : null;
      tally.innerHTML = AT.qtext(q) + ' ' + calls.length + ' calls; the model wrote ' + nm + ' tokens, the environment ' + ne + '. ' + (a.right() ? '<b>Right</b>' : '<b>Wrong</b> (' + (a.answer() === null ? 'no answer, ' + a.end : a.answer()) + ')') + ', ended by ' + a.end + '. ' +
        (fv ? 'In the authors’ 500 released Fever runs, the model broke the Thought/Action format (“ohh...”) ' + bad + ' times, in ' + eps + ' episodes.' : '');
    }
    go();
  };

  // ---------- the Wikipedia tool, line by line ----------
  RH.sentences = function (page) {  // wikienv.py get_page_obs / construct_lookup_list: paragraphs, then split at '. ', then + '.'
    const ps = page.split('\n').map(function (p) { return p.trim(); }).filter(Boolean); let ss = [];
    ps.forEach(function (p) { ss = ss.concat(p.split('. ')); });
    return ss.map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) { return s + '.'; });
  };
  RH.pageObs = function (page) { return RH.sentences(page).slice(0, 5).join(' '); };
  W.wikiTwin = function (host) {
    Book.head(host, 'The tool’s text functions, copied', 'Edit the page text. “search” shows what the tool returns (the first 5 sentences); “lookup” finds the next sentence containing a keyword, as Ctrl+F. Watch the “..” at paragraph ends and the split after “U.S.”: both are what the real code does.');
    const ta = el('textarea', { rows: 6, style: 'width:100%;box-sizing:border-box;font:12.5px var(--font-mono)' }, host);
    ta.value = 'Milhouse Mussolini Van Houten is a recurring character in the Fox animated television series The Simpsons voiced by Pamela Hayden and created by Matt Groening.\nMilhouse was named after U.S. president Richard Nixon, whose middle name was Milhous. Groening said the name came from his own childhood. The character first appeared in 1988. He is Bart Simpson’s best friend. He lives in Springfield.';
    const ctr = el('div', { class: 'controls' }, host), kw = el('input', { type: 'text', value: 'named after', style: 'width:140px' }, ctr), o1 = U.out(host), o2 = U.out(host); let lk = null, cnt = 0, list = [];
    Book.button(ctr, 'search (first 5 sentences)', function () { o1.innerHTML = '<b>Observation:</b> ' + U.esc(RH.pageObs(ta.value)) + '<br><span style="color:var(--muted)">' + RH.sentences(ta.value).length + ' sentences on the page.</span>'; });
    Book.button(ctr, 'lookup[keyword]', function () {
      const k = kw.value;
      if (lk !== k) { lk = k; cnt = 0; list = RH.sentences(ta.value).filter(function (s) { return s.toLowerCase().indexOf(k.toLowerCase()) >= 0; }); }
      if (cnt >= list.length) o2.innerHTML = '<b>Observation:</b> No more results.';
      else { o2.innerHTML = '<b>Observation:</b> (Result ' + (cnt + 1) + ' / ' + list.length + ') ' + U.esc(list[cnt]); cnt++; }
    });
    ta.addEventListener('input', function () { lk = null; });
    o1.innerHTML = 'Press “search”.'; o2.innerHTML = 'Press “lookup” (again for the next result).';
    const fv = window.RR && window.RR.fever;
    if (fv) {
      let n = 0, tot = 0; fv.forEach(function (e) { (e.tr || []).forEach(function (s) { if (/^Search/i.test(s[1])) { tot++; if (s[2].indexOf('Pages for logged out editors learn more') === 0) n++; } }); });
      U.note(host, 'In the 40 released Fever trajectories stored in this page, ' + n + ' of ' + tot + ' search observations begin with Wikipedia’s interface line “Pages for logged out editors learn more.”: the scraper keeps it as the first “sentence”, so only four sentences of real text remain.');
    }
  };

  // ---------- exact match ----------
  RH.norm = function (s) {  // wrappers.py normalize_answer: lower → remove punctuation → remove articles → fix spaces
    const P = '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~';
    s = s.toLowerCase(); s = s.split('').filter(function (c) { return P.indexOf(c) < 0; }).join('');
    s = s.replace(/\b(a|an|the)\b/g, ' ');
    return s.split(/\s+/).filter(Boolean).join(' ');
  };
  RH.f1 = function (pred, gold) {  // wrappers.py f1_score
    const p = RH.norm(pred), g = RH.norm(gold), Z = [0, 0, 0];
    if (['yes', 'no', 'noanswer'].indexOf(p) >= 0 && p !== g) return Z;
    if (['yes', 'no', 'noanswer'].indexOf(g) >= 0 && p !== g) return Z;
    const pt = p.split(' ').filter(Boolean), gt = g.split(' ').filter(Boolean), cg = {}; let same = 0;
    gt.forEach(function (w) { cg[w] = (cg[w] || 0) + 1; }); pt.forEach(function (w) { if (cg[w] > 0) { cg[w]--; same++; } });
    if (!same) return Z; const pr = same / pt.length, rc = same / gt.length; return [2 * pr * rc / (pr + rc), pr, rc];
  };
  W.emTwin = function (host) {
    Book.head(host, 'Is the answer right?', 'A copy of the code’s clean-up and scores. Type a prediction and a label, or pick an example.');
    const ctr = el('div', { class: 'controls' }, host), p = el('input', { type: 'text', value: 'The Saimaa Gesture', style: 'width:220px' }, ctr), g = el('input', { type: 'text', value: 'Saimaa Gesture', style: 'width:220px' }, ctr), out = U.out(host);
    const ex = [['The Saimaa Gesture', 'Saimaa Gesture'], ['director, screenwriter and actor', 'director, screenwriter, actor'], ['Richard Milhous Nixon', 'Richard Nixon'], ['yes', 'no'], ['1,800 to 7,000 ft', '1800 to 7000 ft'], ['REFUTES', 'refutes.']];
    Book.select(ctr, 'example:', ex.map(function (e, i) { return { value: i, label: e[0] + ' / ' + e[1] }; }), 0, function (v) { p.value = ex[v][0]; g.value = ex[v][1]; draw(); });
    [p, g].forEach(function (x) { x.addEventListener('input', draw); });
    function draw() {
      const a = RH.norm(p.value), b = RH.norm(g.value), f = RH.f1(p.value, g.value);
      out.innerHTML = 'cleaned prediction: “<b>' + U.esc(a) + '</b>” · cleaned label: “<b>' + U.esc(b) + '</b>”<br>exact match: <b>' + (a === b ? '1 (right)' : '0 (wrong)') + '</b> · F1 ' + U.f(f[0], 2) + ' (precision ' + U.f(f[1], 2) + ', recall ' + U.f(f[2], 2) + ')';
    }
    draw();
  };
})();
