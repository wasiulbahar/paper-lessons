/* toyroom.js: the toy world of this book, the same rules as _work/rx.py (window.TR).
   A room with 10 places and 6 kinds of object; the task is to find one object and take it, in at most 4 actions.
   The room stays the same from trial to trial, so what was learned in one trial is worth remembering for the next. */
(function () {
  'use strict';
  const TR = window.TR = {};
  TR.PLACES = ['drawer1', 'drawer2', 'drawer3', 'shelf1', 'shelf2', 'desk1', 'desk2', 'cabinet1', 'bed1', 'sofa1'];
  TR.OBJS = ['key', 'mug', 'pen', 'coin', 'book', 'cup'];
  TR.PRIOR = {
    key: ['drawer1', 'desk1', 'drawer2', 'cabinet1', 'shelf1', 'drawer3', 'desk2', 'shelf2', 'sofa1', 'bed1'],
    mug: ['desk1', 'shelf1', 'cabinet1', 'desk2', 'shelf2', 'drawer1', 'sofa1', 'drawer2', 'bed1', 'drawer3'],
    pen: ['desk2', 'drawer2', 'desk1', 'drawer1', 'shelf2', 'drawer3', 'cabinet1', 'shelf1', 'bed1', 'sofa1'],
    coin: ['drawer3', 'sofa1', 'drawer1', 'bed1', 'cabinet1', 'desk1', 'drawer2', 'shelf1', 'desk2', 'shelf2'],
    book: ['shelf1', 'shelf2', 'desk1', 'bed1', 'sofa1', 'desk2', 'cabinet1', 'drawer1', 'drawer2', 'drawer3'],
    cup: ['cabinet1', 'shelf2', 'desk2', 'shelf1', 'desk1', 'sofa1', 'drawer2', 'bed1', 'drawer1', 'drawer3']
  };
  TR.SYMS = ['|', 'act', 'reflect', 'mem', 'last', ':', ';', 'go', 'take', '>', '.', 'nothing', 'done', 'fail', 'checked', 'no', 'saw', 'took', 'unseen', 'END'];
  TR.WORDS = TR.SYMS.concat(TR.PLACES, TR.OBJS);
  TR.ID = {}; TR.WORDS.forEach(function (w, i) { TR.ID[w] = i; });
  TR.MAXACT = 4; TR.DECAY = 0.75; TR.HALLU = 0.15; TR.OMEGA = 3;

  /* a room from its stored code {t: target, loc: its place, c: contents of each place} */
  TR.room = function (code) {
    const cont = {}; TR.PLACES.forEach(function (p, i) { cont[p] = code.c[i].slice(); });
    return { target: code.t, loc: code.loc, cont: cont, rank: TR.PRIOR[code.t].indexOf(code.loc) };
  };
  /* a new random room, drawn like rx.Room (same distribution, not the same random numbers) */
  TR.newRoom = function (rand, target) {
    const t = target || TR.OBJS[Math.floor(rand() * TR.OBJS.length)], w = TR.PLACES.map(function (_, k) { return Math.pow(TR.DECAY, k); });
    let u = rand() * w.reduce(function (a, b) { return a + b; }), k = 0; while (u > w[k] && k < w.length - 1) { u -= w[k]; k++; }
    const loc = TR.PRIOR[t][k], others = TR.OBJS.filter(function (o) { return o !== t; }), c = [];
    TR.PLACES.forEach(function (p) {
      const n = [0, 1, 1, 2][Math.floor(rand() * 4)], pool = others.slice(), got = [];
      for (let i = 0; i < n; i++) got.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
      let g = got.sort(function (a, b) { return TR.OBJS.indexOf(a) - TR.OBJS.indexOf(b); });
      if (p === loc) g = g.slice(0, 1).concat([t]).sort(function (a, b) { return TR.OBJS.indexOf(a) - TR.OBJS.indexOf(b); });
      c.push(g);
    });
    return TR.room({ t: t, loc: loc, c: c });
  };

  /* the environment side of one trial */
  TR.Trial = function (room) { this.room = room; this.at = null; this.n = 0; this.ok = false; this.badTake = false; this.words = []; };
  TR.Trial.prototype.act = function (a) {
    const rm = this.room; let obs; this.n++;
    if (a.length === 2 && a[0] === 'go' && rm.cont[a[1]]) { this.at = a[1]; obs = rm.cont[a[1]].length ? rm.cont[a[1]].slice() : ['nothing']; }
    else if (a.length === 2 && a[0] === 'take' && TR.OBJS.indexOf(a[1]) >= 0) {
      if (this.at && a[1] === rm.target && rm.cont[this.at].indexOf(rm.target) >= 0) { obs = ['done']; this.ok = true; }
      else { obs = ['fail']; this.badTake = true; }
    } else obs = ['fail'];
    this.words = this.words.concat(a, ['>'], obs, ['.']);
    return obs;
  };
  TR.Trial.prototype.over = function () { return this.ok || this.n >= TR.MAXACT; };
  TR.Trial.prototype.kind = function () { return this.ok ? 'ok' : (this.badTake ? 'hallucination' : 'inefficient'); };

  TR.visited = function (words) { const o = []; for (let i = 0; i < words.length - 1; i++) if (words[i] === 'go' && TR.PLACES.indexOf(words[i + 1]) >= 0 && o.indexOf(words[i + 1]) < 0) o.push(words[i + 1]); return o; };
  /* the place where a trajectory saw the target without taking it, or null */
  TR.seenAt = function (target, traj) {
    for (let i = 0; i + 3 < traj.length; i++) if (traj[i] === 'go' && traj[i + 2] === '>') {
      const obs = []; let j = i + 3; while (j < traj.length && traj[j] !== '.') obs.push(traj[j++]);
      if (obs.indexOf(target) >= 0) return traj[i + 1];
    }
    return null;
  };
  /* the true reflection on a failed trajectory (what the toy was trained to write): places checked without the target,
     where it was seen if the trial ran out of actions first, and a warning if it took something it had not seen */
  TR.reflection = function (target, traj) {
    const s = TR.seenAt(target, traj);
    let o = ['checked'].concat(TR.visited(traj).filter(function (p) { return p !== s; }), ['no', target]);
    if (s) o = o.concat(['saw', target, s]);
    for (let i = 0; i + 3 < traj.length; i++) if (traj[i] === 'take' && traj[i + 3] === 'fail') { o = o.concat(['took', target, 'unseen']); break; }
    return o;
  };
  TR.memWords = function (mode, refl, last, omega) {
    omega = omega == null ? TR.OMEGA : omega;
    if (mode === 'reflexion') { let m = []; (omega ? refl.slice(-omega) : []).forEach(function (r) { m = m.concat(r, [';']); }); return m; }
    if (mode === 'epm') return last && last.length ? ['last'].concat(last, [';']) : [];
    return [];
  };
  TR.actPrompt = function (t, mem) { return ['|', 'act', t, 'mem'].concat(mem, [':']); };
  TR.reflPrompt = function (t, traj) { return ['|', 'reflect', t].concat(traj, [':']); };
  /* what memory says (rx.skips): places known to be empty, the place the target was seen (or null), and whether there was
     a warning about taking unseen objects. Reads reflections and raw trajectories ('go P > obs .'). */
  TR.skips = function (mem, target) {
    const sk = {}; let warned = false, known = null;
    mem.forEach(function (w, i) {
      const isP = TR.PLACES.indexOf(w) >= 0;
      if (isP && i > 0 && mem[i - 1] === 'go') {
        const obs = []; let j = i + 2; while (j < mem.length && mem[j] !== '.') obs.push(mem[j++]);
        if (obs.indexOf(target) >= 0) known = w; else sk[w] = 1;
      } else if (isP && i > 1 && mem[i - 2] === 'saw') known = w;
      else if (isP && (i === 0 || mem[i - 1] === 'checked' || TR.PLACES.indexOf(mem[i - 1]) >= 0)) sk[w] = 1;
      if (w === 'unseen' || (w === 'fail' && i >= 3 && mem[i - 3] === 'take')) warned = true;
    });
    if (known) delete sk[known];
    return { sk: sk, warned: warned, known: known };
  };
  /* the scripted actor the toy imitates (rx.scripted_trial) */
  TR.scripted = function (rand, room, mem) {
    const s = TR.skips(mem, room.target), pr = TR.PRIOR[room.target];
    let order = pr.filter(function (p) { return !s.sk[p]; }).concat(pr.filter(function (p) { return s.sk[p]; }));
    for (let i = 0; i < Math.min(3, order.length - 1); i++) if (rand() < 0.25) { const x = order[i]; order[i] = order[i + 1]; order[i + 1] = x; }
    if (s.known) order = [s.known].concat(order.filter(function (p) { return p !== s.known; }));
    const tr = new TR.Trial(room); let k = 0, lastTake = false;
    while (!tr.over()) {
      let a;
      if (tr.at && room.cont[tr.at].indexOf(room.target) >= 0) a = ['take', room.target];
      else if (tr.at && !s.warned && rand() < TR.HALLU && !lastTake) a = ['take', room.target];
      else { a = ['go', order[k % order.length]]; k++; }
      lastTake = a[0] === 'take'; tr.act(a);
    }
    return tr;
  };
  /* a trajectory as lines: [action, observation] */
  TR.steps = function (w) { const o = []; let i = 0; while (i < w.length) { const a = [], b = []; while (i < w.length && w[i] !== '>') a.push(w[i++]); i++; while (i < w.length && w[i] !== '.') b.push(w[i++]); i++; o.push([a.join(' '), b.join(' ')]); } return o; };
})();
