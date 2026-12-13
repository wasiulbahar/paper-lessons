/* slopworld.js: the toy world of lesson 19 (window.SW). Posts are sequences of moves, rendered to text.
   Human companies draw their own habits; toy AI models A–E are a counted "pretraining" distribution, tilted by a reward
   and sharpened by a temperature. A scorer stands in for the LLM judge. Everything here is the book's own design. */
(function () {
  const SW = window.SW = {};
  /* ---------- seeded randomness ---------- */
  SW.rng = function (seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const pickW = function (r, p) { let u = r() * p.reduce(function (a, b) { return a + b; }, 0); for (let i = 0; i < p.length; i++) { u -= p[i]; if (u < 0) return i; } return p.length - 1; };
  const pick = function (r, a) { return a[Math.floor(r() * a.length)]; };
  const gamma = function (r, k) { // Marsaglia–Tsang, k > 0
    if (k < 1) return gamma(r, k + 1) * Math.pow(r(), 1 / k);
    const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) { let x, v; do { const u1 = r(), u2 = r(); x = Math.sqrt(-2 * Math.log(u1 + 1e-300)) * Math.cos(2 * Math.PI * u2); v = 1 + c * x; } while (v <= 0); v = v * v * v; const u = r(); if (u < 1 - .0331 * x * x * x * x || Math.log(u) < .5 * x * x + d * (1 - v + Math.log(v))) return d * v; }
  };
  const dirichlet = function (r, a) { const g = a.map(function (x) { return gamma(r, x); }), s = g.reduce(function (x, y) { return x + y; }, 0); return g.map(function (x) { return x / s; }); };
  SW.pickW = pickW; SW.pick = pick; SW.dirichlet = dirichlet;

  /* ---------- the move inventory: the decisions a post's author makes ---------- */
  SW.SLOTS = {
    open: ['story', 'question', 'stat', 'news', 'direct'],
    thesis: ['no', 'yes'],
    roadmap: ['no', 'yes'],
    len: ['2', '3', '4', '5', '6', '7'],
    unit: ['mechanism', 'steps', 'example', 'data', 'quote', 'history', 'legacy', 'definition', 'caveat', 'opinion', 'faq', 'product'],
    close: ['summary', 'cta', 'invite', 'signoff', 'none'],
    voice: ['we', 'I', 'you'],
    form: ['regular', 'interview', 'roundup']
  };
  SW.LABEL = { open: 'opening', thesis: 'thesis up front', roadmap: 'roadmap', len: 'body units', unit: 'body unit', close: 'close', voice: 'voice', form: 'page form' };
  /* the broad base of human habits (the book's own numbers) */
  SW.HUMAN_BASE = {
    open: [.22, .12, .14, .14, .38], thesis: [.65, .35], roadmap: [.85, .15], len: [.14, .2, .22, .2, .13, .11],
    unit: [.13, .11, .12, .08, .08, .1, .05, .07, .07, .1, .04, .05], close: [.2, .22, .2, .16, .22], voice: [.4, .3, .3], form: [.86, .07, .07]
  };
  /* how much a company departs from the base: Dirichlet concentration (lower = more idiosyncratic houses) */
  SW.HOUSE_CONC = 12;
  SW.house = function (r) { const h = {}; for (const k in SW.HUMAN_BASE) h[k] = dirichlet(r, SW.HUMAN_BASE[k].map(function (p) { return Math.max(.02, p) * SW.HOUSE_CONC; })); return h; };

  /* sample a structure from a distribution set D (same shape as HUMAN_BASE) */
  SW.sampleStructure = function (r, D) {
    const s = { open: SW.SLOTS.open[pickW(r, D.open)], thesis: pickW(r, D.thesis) === 1, voice: SW.SLOTS.voice[pickW(r, D.voice)], form: SW.SLOTS.form[pickW(r, D.form)] };
    s.roadmap = pickW(r, D.roadmap) === 1;
    const n = 2 + pickW(r, D.len); s.units = [];
    for (let i = 0; i < n; i++) { let u, t = 0; do { u = SW.SLOTS.unit[pickW(r, D.unit)]; t++; } while (t < 20 && s.units.indexOf(u) >= 0 && r() < .85); s.units.push(u); }
    s.close = SW.SLOTS.close[pickW(r, D.close)];
    return s;
  };

  /* "pretraining": count the decisions of many human posts (add-one smoothing) */
  SW.countDist = function (posts) {
    const C = {}; for (const k in SW.SLOTS) C[k] = SW.SLOTS[k].map(function () { return 1; });
    posts.forEach(function (s) {
      C.open[SW.SLOTS.open.indexOf(s.open)]++; C.thesis[s.thesis ? 1 : 0]++; C.roadmap[s.roadmap ? 1 : 0]++; C.len[s.units.length - 2]++;
      s.units.forEach(function (u) { C.unit[SW.SLOTS.unit.indexOf(u)]++; });
      C.close[SW.SLOTS.close.indexOf(s.close)]++; C.voice[SW.SLOTS.voice.indexOf(s.voice)]++; C.form[SW.SLOTS.form.indexOf(s.form)]++;
    });
    const P = {}; for (const k in C) { const t = C[k].reduce(function (a, b) { return a + b; }, 0); P[k] = C[k].map(function (c) { return c / t; }); } return P;
  };

  /* the shared "tidy" reward and the five models' fingerprints (the toy's hypothesis, not the paper's) */
  SW.TIDY = { thesis: { yes: 1.3 }, roadmap: { yes: 1.2 }, close: { summary: 1.5, invite: -1.3, signoff: -1, none: -.9 },
    unit: { legacy: 1.1, mechanism: .9, history: -1.1, opinion: -.9 }, voice: { we: .9, I: -1.2 }, open: { news: -.9, story: -.3 },
    form: { interview: -3, roundup: -3 }, len: { '2': -1.2, '3': -.3, '5': .4 } };
  SW.MODELS = [
    { id: 'A', tell: .9, T: .55, beta: 1 / 1.6, fp: { unit: { data: 1.3 }, len: { '6': .6 } } },
    { id: 'B', tell: .65, T: .85, beta: 1 / 1.6, fp: { open: { question: 1.3 }, voice: { you: 1 } } },
    { id: 'C', tell: .8, T: .8, beta: 1 / 1.6, fp: { unit: { faq: 1.6, caveat: .8 } } },
    { id: 'D', tell: .6, T: 1.0, beta: 1 / 1.6, fp: { unit: { product: 1.1 }, close: { cta: 1.1 } } },
    { id: 'E', tell: .85, T: .65, beta: 1 / 1.6, fp: { unit: { steps: 1.3 }, len: { '3': .8 } } }];
  SW.SOURCES = ['human', 'A', 'B', 'C', 'D', 'E'];
  /* p_m(x) ∝ exp((log p_ref(x) + (r_tidy(x) + r_m(x)) / β) / T), slot by slot */
  SW.tilt = function (Pref, m, opts) {
    opts = opts || {}; const T = opts.T != null ? opts.T : m.T, beta = m.beta, w = opts.reward != null ? opts.reward : 1, D = {};
    for (const k in Pref) {
      const names = k === 'thesis' || k === 'roadmap' ? ['no', 'yes'] : SW.SLOTS[k];
      const lg = Pref[k].map(function (p, i) { const nm = names[i]; const r = ((SW.TIDY[k] || {})[nm] || 0) + (opts.noFp ? 0 : ((m.fp[k] || {})[nm] || 0)); return (Math.log(p) + w * r / beta) / T; });
      const mx = Math.max.apply(null, lg), e = lg.map(function (x) { return Math.exp(x - mx); }), s = e.reduce(function (a, b) { return a + b; }, 0);
      D[k] = e.map(function (x) { return x / s; });
    }
    return D;
  };

  /* ---------- topics, companies, briefs ---------- */
  SW.VERTICALS = ['software', 'e-commerce', 'services', 'fintech', 'devtools'];
  SW.TOPICS = {
    software: ['onboarding', 'reporting', 'team handoffs', 'customer support', 'data cleanup'], 'e-commerce': ['returns', 'product pages', 'checkout', 'inventory', 'shipping'],
    services: ['client intake', 'proposals', 'scheduling', 'billing', 'project kickoffs'], fintech: ['invoicing', 'expense reports', 'payroll', 'cash forecasting', 'vendor payments'],
    devtools: ['code review', 'deployments', 'test flakiness', 'logging', 'incident response'] };
  const SYL = ['ar', 'ben', 'cor', 'dal', 'em', 'fen', 'gra', 'hol', 'ix', 'jor', 'kel', 'lum', 'mar', 'nor', 'ost', 'pel', 'quin', 'ros', 'sol', 'tav', 'ul', 'ver', 'wen', 'yar', 'zed'];
  SW.company = function (r, i) {
    const name = (pick(r, SYL) + pick(r, SYL)).replace(/^./, function (c) { return c.toUpperCase(); }) + pick(r, ['ly', 'io', ' Labs', 'works', 'hub', 'ware', ' & Co']);
    const v = SW.VERTICALS[i % SW.VERTICALS.length];
    // marketese: how often this house already wrote in marketing language before 2022 (a quarter of the houses never do)
    return { id: i, name: name, vertical: v, product: name.split(' ')[0] + ' ' + pick(r, ['Desk', 'Flow', 'Cloud', 'Pilot', 'Track']), house: SW.house(r), marketese: r() < .75 ? .3 + .6 * r() : 0, r: r };
  };

  /* ---------- rendering: moves to text ---------- */
  const TELL = ['seamless', 'robust', 'leverage', 'streamline', 'landscape', 'unlock', 'navigate', 'crucial', 'ever-evolving', 'game-changer', 'empower', 'holistic'];
  SW.TELL = TELL;
  const PLAIN = ['clear', 'simple', 'practical', 'better', 'steady', 'useful', 'modern', 'organize'];
  const H = { // human phrasings: varied, plain, sometimes informal
    open: { story: ['Last spring one of our customers called us about {t}. They were stuck.', 'A few years ago I watched a team lose a whole week to {t}.', 'Here is a thing that happened to us with {t} last month.'],
      question: ['Ever wondered why {t} takes so long?', 'Why is {t} still so painful?', 'What does good {t} even look like?'],
      stat: ['About {n} percent of teams say {t} is their biggest headache.', 'We counted: {n} hours a month go into {t}.', 'Roughly one in {k} projects slips because of {t}.'],
      news: ['In {y} the rules for {t} changed, and nobody noticed at first.', 'Back in {y} we rebuilt how we handle {t}.', 'When {y} came around, {t} got a lot harder.'],
      direct: ['Let’s talk about {t}.', 'This post is about {t}.', 'Some notes on {t}.', '{T}. It matters more than you think.'] },
    thesis: ['My point is simple: {t} is a people problem first.', 'Bottom line, most {t} problems come from habits, not tools.', 'I think {t} is mostly about timing.'],
    roadmap: ['I’ll go through what we tried and what stuck.', 'Below are a few things we learned.', 'Here’s what we found, roughly in order.'],
    unit: { mechanism: ['The way it works is pretty simple. Each request gets an owner and a due date.', 'Under the hood it’s just a queue with rules.'],
      steps: ['First, list everything. Then cut half of it. Then ask the team.', 'Step one, write it down. Step two, share it. Step three, check back in a week.'],
      example: ['One customer, a small shop in Ohio, cut their wait time in half.', 'We tried this with a client last fall and it mostly worked.'],
      data: ['We looked at {n} accounts and the pattern was clear.', 'In our numbers, the median was {n} days.'],
      quote: ['As our head of ops put it, “nobody reads the long version.”', '“Just ship the checklist,” one customer told us.'],
      history: ['Back in {y} we did all of this by hand.', 'In {y} this was a spreadsheet and a lot of hope.'],
      legacy: ['The old way was email threads. The new way is a shared board.', 'Spreadsheets used to be enough. Not anymore.'],
      definition: ['By {t} I mean everything between the first call and the first invoice.', 'Quick definition: {t} is the work nobody owns.'],
      caveat: ['This won’t work for every team, honestly.', 'Caveat: we are a small company, so take this with salt.'],
      opinion: ['Personally I think most tools here are overbuilt.', 'Hot take: meetings are the real problem.'],
      faq: ['People ask whether this scales. Mostly yes.', 'Q: does it need training? A: about an hour.'],
      product: ['{p} does this out of the box, if you want to try it.', 'We built {p} partly because of this.'] },
    close: { summary: ['So, to sum up: fix the habits first.', 'That’s the gist: {t} gets easier when someone owns it.'], cta: ['Try {p} free for 14 days.', 'Want to see {p}? Book a demo.'],
      invite: ['What’s worked for you? Tell us in the comments.', 'Drop us a line, we read everything.'], signoff: ['Thanks for reading! — {a}', 'Cheers, {a}'], none: [''] }
  };
  const A = { // shared AI phrasings, with tell words
    open: { story: ['Imagine a team struggling with {t} in an {tell} market.', 'Picture this: a growing company facing {t} challenges.'],
      question: ['Are you struggling to {tell} your {t}?', 'What if {t} could be truly {tell}?'],
      stat: ['Studies suggest that up to {n}% of teams struggle with {t}.', 'Research indicates {t} costs businesses {n} hours each month.'],
      news: ['Recent changes have reshaped the {t} {tell}.', 'The {t} {tell} has shifted dramatically.'],
      direct: ['In today’s {tell} business {tell2}, {t} is more {tell3} than ever.', '{T} is a {tell} part of any modern business.'] },
    thesis: ['The key takeaway is clear: a {tell} approach to {t} drives real results.', 'Ultimately, {t} succeeds when teams {tell} the right processes.'],
    roadmap: ['In this post, we’ll cover why {t} stalls, three fixes that work, and how to measure the difference.', 'In this guide, we’ll explore the challenges, the solutions, and the best practices for {t}.'],
    unit: { mechanism: ['## How It Works\nA {tell} {t} process assigns clear ownership and automates routine steps.', '## The Mechanism\nAt its core, {t} relies on {tell} workflows and clear accountability.'],
      steps: ['## Step-by-Step Guide\n1. Audit your current {t} process.\n2. Identify bottlenecks.\n3. Implement {tell} tools.', '## Key Steps\n1. Define goals.\n2. {Tell} your workflow.\n3. Measure results.'],
      example: ['## Real-World Example\nConsider a mid-sized company that used a {tell} approach to transform its {t}.', '## Case in Point\nOne organization saw significant gains after it chose to {tell} {t}.'],
      data: ['## By the Numbers\nTeams that optimize {t} report up to {n}% faster turnaround.', '## The Data\nOrganizations see a {n}% improvement when {t} is {tell}.'],
      quote: ['## Expert Insight\nAs one industry leader notes, “{T} is the foundation of growth.”', '## What Experts Say\n“A {tell} approach to {t} pays off,” says one analyst.'],
      history: ['## A Brief History\nTraditionally, {t} was handled manually.', '## How We Got Here\nFor years, {t} relied on outdated methods.'],
      legacy: ['## From Legacy to Modern\nPaper checklists were built for a slower era. Modern teams need {tell} tools.', '## Out With the Old\nLegacy {t} methods can’t keep pace with today’s {tell}.'],
      definition: ['## What Is {T}?\n{T} refers to the {tell} set of processes that keep work moving.', '## Defining {T}\nAt its simplest, {t} is the process of keeping work on track.'],
      caveat: ['## Things to Keep in Mind\nOf course, every organization is different, and results may vary.', '## Potential Pitfalls\nIt’s crucial to recognize that no solution fits every team.'],
      opinion: ['## Our Perspective\nWe believe a {tell} mindset matters as much as tools.', '## Why We Care\nWe see {t} as a {tell} lever for growth.'],
      faq: ['## Frequently Asked Questions\n**Is it scalable?** Yes, a {tell} process scales with your team.', '## FAQ\n**How long does it take?** Most teams see results within weeks.'],
      product: ['## How {p} Helps\n{p} offers a {tell} way to {tell2} your {t}.', '## Enter {p}\n{p} empowers teams to manage {t} with ease.'] },
    close: { summary: ['## Conclusion\nIn short, structured {t} saves time and drives growth.', '## Final Thoughts\nBy embracing a {tell} approach, teams can transform {t}.'],
      cta: ['## Get Started\nReady to {tell} your {t}? Try {p} today.', '## Next Steps\nDiscover how {p} can {tell} your {t}. Book a demo.'],
      invite: ['## Join the Conversation\nWe’d love to hear your thoughts on {t}.', '## Share Your Experience\nHow does your team approach {t}?'],
      signoff: ['## About the Author\nThe {p} team is passionate about {t}.', '## About Us\n{p} helps teams master {t}.'], none: [''] }
  };
  const R = { // rewording pool: the same moves, plain wording, no tell words, headings kept as the model wrote them
    open: { story: ['Think of a team that keeps tripping over {t}.', 'Take a company where {t} keeps going wrong.'], question: ['Is {t} slowing your team down?', 'Why does {t} still go wrong so often?'],
      stat: ['By some counts, {n}% of teams have trouble with {t}.', 'Some surveys put the cost of {t} at {n} hours a month.'], news: ['Things around {t} have changed a lot lately.', 'How teams handle {t} has changed.'],
      direct: ['{T} matters for almost every business.', 'Most companies have to get {t} right.'] },
    thesis: ['Here is the main point: a clear process makes {t} work.', 'The short version: {t} goes well when someone owns it.'],
    roadmap: ['Below, we look at why {t} stalls, what fixes it, and how to tell it worked.', 'This post covers the problems, some fixes, and how to measure them.'],
    unit: { mechanism: ['## How it works\nEach part of {t} gets an owner, and the routine parts run on their own.'], steps: ['## Steps\n1. Look at how {t} works today.\n2. Find where it slows down.\n3. Change one thing at a time.'],
      example: ['## An example\nOne mid-sized company changed how it handles {t} and got faster.'], data: ['## Numbers\nTeams that fix {t} say they finish up to {n}% faster.'],
      quote: ['## A view from the field\n“{T} holds everything else up,” one manager said.'], history: ['## Background\nFor a long time, {t} was done by hand.'],
      legacy: ['## Old and new\nChecklists on paper fit a slower time. Teams now need better tools.'], definition: ['## What {t} means\n{T} is the set of steps that keeps work moving.'],
      caveat: ['## Limits\nEvery team is different, so results will differ.'], opinion: ['## Our view\nWe think habits matter as much as tools.'],
      faq: ['## Questions\n**Does it scale?** Yes, for most teams.'], product: ['## Where {p} fits\n{p} is one way to run {t}.'] },
    close: { summary: ['## Wrapping up\nA clear process for {t} saves time.'], cta: ['## Try it\nYou can try {p} if you want to.'], invite: ['## Your turn\nHow does your team handle {t}?'],
      signoff: ['## About us\nThe {p} team works on {t}.'], none: [''] }
  };
  const PITCH = ['Our {tell} platform helps you {tell2} every step.', 'It is a {tell} way to {tell2} {t}.', 'That is how leading teams {tell} {t}.'];   // human marketing copy
  const FORM = { interview: 'We sat down with {a}, who runs operations at a customer, to talk about {t}.', roundup: 'We asked five people what they think about {t}. Here is what they said.' };
  const NAMES = ['Dana', 'Sam', 'Priya', 'Lee', 'Ana', 'Tom', 'Mei', 'Omar'];
  const VOICE = { // a short voice line, so the voice is visible in the text
    human: { we: 'We have seen this a lot.', I: 'I have seen this a lot.', you: 'You have probably seen this too.' },
    ai: { we: 'We understand the challenges teams face.', I: 'I understand the challenges teams face.', you: 'You deserve a better way to work.' },
    rew: { we: 'We have seen this problem many times.', I: 'I have seen this problem many times.', you: 'You may know this problem well.' } };

  function fill(r, s, ctx, model) {
    const tells = model ? TELL.slice((model.charCodeAt(0) - 65) * 2).concat(TELL) : TELL, M = SW.MODELS.filter(function (x) { return x.id === model; })[0];
    let i = 0;
    return s.replace(/\{(tell\d?|Tell|t|T|n|k|y|p|a)\}/g, function (m, key) {
      if (key.indexOf('tell') === 0 || key === 'Tell') {   // a model uses a stock phrase at its own rate, otherwise a plain word
        const w = M && r() > M.tell ? PLAIN[Math.floor(r() * PLAIN.length)] : tells[(i++ + Math.floor(r() * 3)) % tells.length]; return key === 'Tell' ? w[0].toUpperCase() + w.slice(1) : w; }
      return { t: ctx.topic, T: ctx.topic[0].toUpperCase() + ctx.topic.slice(1), n: String(10 + Math.floor(r() * 80)), k: String(3 + Math.floor(r() * 6)), y: String(2009 + Math.floor(r() * 12)), p: ctx.product, a: ctx.author }[key];
    });
  }
  /* style: who is writing ('human', a model id, or 'reword') decides the phrase pool; the structure is s */
  SW.render = function (r, s, ctx, style) {
    const P = style === 'human' ? H : style === 'reword' ? R : A, md = style !== 'human', out = [];
    const ph = function (x) { return fill(r, pick(r, x), ctx, style === 'human' || style === 'reword' ? null : style); };
    if (md) out.push('# ' + ctx.topic[0].toUpperCase() + ctx.topic.slice(1) + (style === 'reword' ? ': a practical look' : ': A Complete Guide'));
    else if (ctx.keepTitle) out.push(ctx.topic[0].toUpperCase() + ctx.topic.slice(1) + ', revisited');
    if (s.form !== 'regular') out.push(fill(r, FORM[s.form], ctx));
    out.push(ph(P.open[s.open]) + ' ' + VOICE[style === 'human' ? 'human' : style === 'reword' ? 'rew' : 'ai'][s.voice]);
    if (s.thesis) out.push(ph(P.thesis));
    if (s.roadmap) out.push(ph(P.roadmap));
    s.units.forEach(function (u) { let t = ph(P.unit[u]); if (!md) t = t.replace(/^## [^\n]*\n/, ''); if (style === 'human' && r() < (ctx.marketese || 0)) t += ' ' + fill(r, pick(r, PITCH), ctx, 'A'); out.push(t); });
    const c = ph(P.close[s.close]); if (c) out.push(c);
    return out.join('\n\n');
  };

  /* ---------- the scorer: the toy's stand-in for the LLM judge ---------- */
  /* Structural features read the post's moves (as a careful reader would), each with its own error rate.
     Style features are counted from the text. Three features exist only to be caught by the reliability filter,
     and two read the page's markup, to be caught by the format filter. */
  const yes = ['no', 'yes'], lenClass = function (n) { return n <= 3 ? 0 : n <= 5 ? 1 : 2; };
  SW.FEATURES = [
    { id: 'opening', dim: 'structure', type: 'cat', q: 'How does the post open?', opts: SW.SLOTS.open, err: .06, get: function (s) { return s.open; } },
    { id: 'thesis_first', dim: 'structure', type: 'bin', q: 'Is the main claim stated before the first section?', opts: yes, err: .04, get: function (s) { return s.thesis ? 'yes' : 'no'; } },
    { id: 'roadmap', dim: 'structure', type: 'bin', q: 'Does the post announce its own structure?', opts: yes, err: .04, get: function (s) { return s.roadmap ? 'yes' : 'no'; } },
    { id: 'stages', dim: 'structure', type: 'multi', q: 'Which kinds of section does the post contain?', opts: ['mechanism', 'steps', 'example', 'data', 'quote', 'definition', 'caveat', 'opinion', 'faq', 'product'], err: .03,
      get: function (s) { return s.units.filter(function (u) { return u !== 'history' && u !== 'legacy'; }); } },
    { id: 'legacy_modern', dim: 'structure', type: 'bin', q: 'Is the subject set against an older way of working?', opts: yes, err: .05, get: function (s) { return s.units.indexOf('legacy') >= 0 ? 'yes' : 'no'; } },
    { id: 'dated_past', dim: 'timeliness', type: 'bin', q: 'Does the post refer to a specific past date or period?', opts: yes, err: .03, get: function (s) { return s.units.indexOf('history') >= 0 || s.open === 'news' ? 'yes' : 'no'; } },
    { id: 'closing', dim: 'structure', type: 'cat', q: 'How does the post end?', opts: SW.SLOTS.close, err: .06, get: function (s) { return s.close; } },
    { id: 'length_class', dim: 'format', type: 'ord', q: 'How long is the post?', opts: ['short', 'medium', 'long'], err: .03, get: function (s) { return ['short', 'medium', 'long'][lenClass(s.units.length)]; } },
    { id: 'voice', dim: 'voices', type: 'cat', q: 'Who speaks: the company, a person, or the reader addressed directly?', opts: ['we', 'I', 'you'], err: .07, get: function (s) { return s.voice; } },
    { id: 'participation', dim: 'voices', type: 'bin', q: 'Is the reader invited to respond or take part?', opts: yes, err: .02, get: function (s) { return s.close === 'invite' ? 'yes' : 'no'; } },
    { id: 'evidence', dim: 'evidence', type: 'cat', q: 'What does the post mainly rest its case on?', opts: ['numbers', 'quotes', 'anecdote', 'explanation'], err: .08,
      get: function (s) { return s.units.indexOf('data') >= 0 || s.open === 'stat' ? 'numbers' : s.units.indexOf('quote') >= 0 ? 'quotes' : s.units.indexOf('example') >= 0 || s.open === 'story' ? 'anecdote' : 'explanation'; } },
    { id: 'product_place', dim: 'commercial', type: 'ord', q: 'How present is the company’s own product?', opts: ['absent', 'at the end', 'in the body'], err: .05,
      get: function (s) { return s.units.indexOf('product') >= 0 ? 'in the body' : s.close === 'cta' ? 'at the end' : 'absent'; } },
    { id: 'page_form', dim: 'format', type: 'cat', q: 'What kind of page is it?', opts: SW.SLOTS.form, err: .02, get: function (s) { return s.form; } },
    { id: 'caveats', dim: 'explanation', type: 'bin', q: 'Does the post state limits or caveats?', opts: yes, err: .06, get: function (s) { return s.units.indexOf('caveat') >= 0 ? 'yes' : 'no'; } },
    /* features that should not survive */
    { id: 'english', dim: 'format', type: 'bin', q: 'Is the post written in English?', opts: yes, err: .005, get: function () { return 'yes'; }, note: 'degenerate' },
    { id: 'warmth', dim: 'voices', type: 'ord', q: 'How warm is the tone?', opts: ['cool', 'neutral', 'warm'], err: .6, get: function (s) { return s.voice === 'I' ? 'warm' : 'neutral'; }, note: 'unstable' },
    { id: 'urgency', dim: 'purpose', type: 'cat', q: 'How urgent is the post’s call?', opts: ['none', 'soft', 'hard'], err: .08, offMenu: .06, get: function (s) { return s.close === 'cta' ? 'hard' : 'none'; }, note: 'off-menu' },
    { id: 'numbered_steps', dim: 'structure', type: 'bin', q: 'Does the post give numbered steps?', opts: yes, err: .03, fmt: true,
      get: function (s, text) { return /\n1\. /.test(text) ? 'yes' : 'no'; }, note: 'format' },
    { id: 'heading_depth', dim: 'format', type: 'ord', q: 'How deep are the headings?', opts: ['none', 'one level', 'two levels'], err: .03, fmt: true,
      get: function (s, text) { return /\n## /.test(text) ? 'two levels' : /^# /.test(text) ? 'one level' : 'none'; }, note: 'format' },
    /* writing style: counted from the words */
    { id: 'sent_len', dim: 'style', type: 'ord', q: 'Typical sentence length', opts: ['short', 'medium', 'long'], err: .03, style: true,
      get: function (s, text) { const w = text.split(/\s+/).length, n = Math.max(1, (text.match(/[.!?](\s|$)/g) || []).length); const a = w / n; return a < 9 ? 'short' : a < 13 ? 'medium' : 'long'; } },
    { id: 'tell_words', dim: 'style', type: 'ord', q: 'Density of stock phrases', opts: ['none', 'some', 'many'], err: .03, style: true,
      get: function (s, text) { const body = text.split('\n').filter(function (l) { return !/^#/.test(l); }).join(' '), t = body.toLowerCase(); let c = 0; TELL.forEach(function (w) { c += t.split(w).length - 1; }); const d = c / Math.max(1, body.split(/\s+/).length) * 100; return d < .2 ? 'none' : d < 4 ? 'some' : 'many'; } },   // body text only: headings are format
    { id: 'contractions', dim: 'style', type: 'bin', q: 'Uses contractions', opts: yes, err: .03, style: true, get: function (s, text) { return /\w’(s|t|ll|re|ve|m)\b/.test(text) ? 'yes' : 'no'; } },
    { id: 'informal', dim: 'style', type: 'bin', q: 'Informal register', opts: yes, err: .02, style: true, get: function (s, text) { return /honestly|hot take|cheers|pretty simple/i.test(text) ? 'yes' : 'no'; } },
    { id: 'emphasis', dim: 'style', type: 'bin', q: 'Bold or exclamation for emphasis', opts: yes, err: .03, style: true, get: function (s, text) { return /\*\*|!/.test(text) ? 'yes' : 'no'; } }
  ];
  /* one scoring pass: answers for every feature of one post; r makes each run's errors different */
  SW.score = function (r, post, opts) {
    opts = opts || {}; const out = {};
    SW.FEATURES.forEach(function (f) {
      let v = f.get(post.s, post.text); const e = f.err + (opts.blur && !f.style && !f.fmt ? opts.blur : 0);
      if (f.offMenu && r() < f.offMenu) { out[f.id] = 'other'; return; }
      if (r() < e) {
        if (f.type === 'multi') { const o = pick(r, f.opts); v = v.indexOf(o) >= 0 ? v.filter(function (x) { return x !== o; }) : v.concat([o]); }
        else { const others = f.opts.filter(function (o) { return o !== v; }); v = pick(r, others); }
      }
      out[f.id] = v;
    });
    return out;
  };

  /* ---------- a whole prompt: a human post and five mirrors written from its brief ---------- */
  SW.humanPost = function (r, co, j) {
    const s = SW.sampleStructure(r, co.house), topic = SW.TOPICS[co.vertical][j % 5];
    const ctx = { topic: topic, product: co.product, author: pick(r, NAMES), keepTitle: r() < .5, marketese: co.marketese };
    return { src: 'human', domain: co.id, s: s, ctx: ctx, text: SW.render(r, s, ctx, 'human') };
  };
  SW.brief = function (h) { return { topic: h.ctx.topic, product: h.ctx.product, author: h.ctx.author, company: h.domain }; };   // no structure: lossy by design
  SW.mirror = function (r, brief, m, D) { const s = SW.sampleStructure(r, D); return { src: m.id, domain: brief.company, s: s, ctx: { topic: brief.topic, product: brief.product, author: brief.author }, text: SW.render(r, s, brief, m.id) }; };
  SW.reword = function (r, post) { return { src: post.src, domain: post.domain, s: post.s, ctx: post.ctx, text: SW.render(r, post.s, post.ctx, 'reword'), reworded: true }; };
  /* format variants for the format-sensitivity probe */
  SW.stripMarkdown = function (text, keepTitle) { let t = text.replace(/^## [^\n]*\n/gm, '').replace(/^(\d+)\. /gm, '').replace(/\*\*/g, ''); t = keepTitle ? t.replace(/^# /, '') : t.replace(/^# [^\n]*\n\n/, ''); return t; };
  SW.addTitle = function (text, topic) { return '# ' + topic[0].toUpperCase() + topic.slice(1) + '\n\n' + text; };
})();
