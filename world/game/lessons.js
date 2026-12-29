// game/lessons.js: the first minutes, "do as I do", and each key that is new (docs/visual-comm/plan-b.md, 5.8). Pure: no
// page, no engine and no words of its own. In go the time and what you did; out come the state `lesson` of the contract
// and calls to act(), which move the other one, or later your echo. It never takes control from you: nobody is held.
//
//   createLessons(data, { learnt, path, act, tune }) → {
//     step(dt, { x, z, yaw, speed }) → events   once a frame, also while the name is asked. speed: m/s, or told from x, z.
//                                        dt: the game's seconds, 0 while a menu,
//                                        the log, the map or a film is up. Events: { type: 'learnt', key }: for the save.
//                                        { type: 'race', why: 'run'|'wait'|'off'|'known' }: start game/first.js now
//     did(what, arg)                     you did it, and it worked: 'move' 'jump' 'light' 'open' 'mind' 'map' 'ping' 'dash'
//                                        'grab' 'call' 'hold' (Space held, as you float) 'helm' 'desk' 'belt' 'fold' 'pick'
//                                        'look' (the mouse was dragged). While you race also an 'open' that opens nothing.
//                                        And 'seen' (the other one is in the picture) · 'typing', text · 'name', text ·
//                                        'talk', true|false (a card with answers) · 'trait' (a new one) · 'raced' (it is over)
//     need(key)                          a later key is needed now (the table of 5.8), or one that was missed
//     lesson, phase, learnt              the state to tell, or null · 'lessons'|'race'|'over' · the keys you used, or 'all'
//   }
//   data: game/data/lessons.json. learnt: the save's list ('name' in it: the name is known and is not asked), or 'all'
//   (an old save: no lessons, and a due race comes at once).
//   path: [[x, z], …] while the race of day one is due, else null: then ↑, leap and look at most (doors 2 and 3).
//   act({ do, id, n }): 'come' (it runs up from behind) · 'ask' (the name is asked) · 'unask' (take what is typed, or the
//   stand-in name, and close the question) · 'leap' · 'behind' · 'light' (through the next light ahead of you) ·
//   'beside' · 'echo' (your echo does `id`).
//   n: 0, then 1 and 2 when it is shown again. The lesson's intent is a cap of the contract, '' for none. 'open' has no
//   thing to point at: a set hangs its cap over the last `near` that it saw.
export const TUNE = {
  again: [4, 8], next: 12, show: 1.5, // s: a step not done is shown again, then the next one comes without a word
  race: 8,                            // s after step 6 without a run: the race begins
  off: 12,                            // m off the way, sideways: you have run off
  fast: 5, settle: 4,                 // m/s: you run · s of running under the name question without a letter
  early: 40, seen: 2, last: 30,       // m before ENTER the race begins for one who runs, once a lesson is 2 s up; at 30 m anyway
  few: 3, soon: 1.2,                  // m walked, or s, after your first step, before the other one comes for the name
  run: 2,                             // m during step 6: you run
  round: 2,                           // rad from where you looked: you turned round
  beat: 0.8, reply: 2, known: 1.8, words: 4, no: 2.5, // s: what is up after a step, a skip, the start, a wrong Enter
  talks: 3,                           // talks with the line under the answers
};

// the six steps of the first minutes. key: what a step teaches; do: what the other one does
const STEPS = {
  walk: { intent: 'up', by: 'nobody', key: 'up' },
  name: { intent: 'open', by: 'other', key: 'name', do: 'come' },
  leap: { intent: 'jump', by: 'other', key: 'jump', do: 'leap' },
  look: { intent: 'look', by: 'other', key: 'look', do: 'behind' },
  light: { intent: 'up', by: 'other', key: 'light', do: 'light' },
  race: { intent: 'up', by: 'other', do: 'beside' },
};
// the later keys, each its own name: your echo does them; a cap that only turns gold is not acted out
const echo = (intent, words) => ({ intent, words, by: 'echo', do: 'echo' });
const cap = (intent, time) => ({ intent, time, by: 'nobody' });
const LATER = {
  jump: echo('jump', 'leap'), look: echo('look'), ping: echo('ping'), dash: echo('dash'), grab: echo('grab'),
  hold: echo('jump'), call: echo('call'), helm: echo('left'), desk: echo('left'), belt: echo('jump'),
  open: cap('open'), mind: cap('mind', 6), map: cap('map', 6), fold: cap('', 6),
};

export function createLessons(data, { learnt = [], path = null, act = () => {}, tune = TUNE } = {}) {
  const T = tune, all = learnt === 'all', saved = new Set(all ? [] : learnt), used = new Set(), told = new Set();
  const words = id => data.find(line => line.id === id) ?? {};
  const out = [], tries = {}, queue = path || all ? [] : ['jump', 'look']; // doors 2 and 3: after ↑, the echo
  let todo = all ? [] : path ? Object.keys(STEPS) : ['walk'], phase = 'lessons';
  let cur = null, after = null;       // what is being taught; what stays up after it: { state, left }
  let naming = null, typed = '';      // s since the name was asked or a key went into the field (null: not asked) · its text
  let settled = '';                   // what the other one says of a name it settled itself, before its next line
  let last = null, walked = 0, ran = 0, soon = 0, talking = false, talks = 0, foldAt = 0;
  const long = path ? path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0) : 0; // m of the way

  function along(x, z) { // how far off the way you are, and how far along it
    let best = [Infinity, 0], s = 0;
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1], dx = path[i][0] - ax, dz = path[i][1] - az, n = Math.hypot(dx, dz);
      const k = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (n * n || 1))), off = Math.hypot(x - ax - dx * k, z - az - dz * k);
      if (off < best[0]) best = [off, s + n * k];
      s += n;
    }
    return best;
  }
  const knows = key => saved.has(key) || used.has(key);
  function learn(key) {
    if (all || used.has(key)) return;
    used.add(key);
    if (!saved.has(key)) out.push({ type: 'learnt', key });
  }
  const state = (id, more) => ({ id, intent: '', say: '', go: '', by: 'other', shown: false, done: false, ...more });
  const model = c => state(c.id, { intent: c.row.intent, say: c.say, go: words(c.row.words ?? c.id).go ?? '', by: c.row.by, shown: c.shown });
  const teach = (id, row, you, more) => { cur = { id, row, t: 0, n: -1, from: [you.x, you.z], yaw: you.yaw, shown: true, say: '', ...more }; };
  const carried = text => { const line = [settled, text].filter(Boolean).join(' '); settled = ''; return line; }; // and that, once

  function skip(id, key) { // you know it already. If you used it before it was taught, the first time it says so
    if (id === 'walk') soon = T.soon;
    else if (id !== 'name' && used.has(key) && !saved.has(key) && !told.has('known')) {
      told.add('known');
      const by = phase === 'lessons' ? 'other' : 'echo';
      after = { state: state('known', { intent: (STEPS[id] ?? LATER[id]).intent, say: words('known').say, by, done: true }), left: T.known };
    }
  }
  function start(dt, you) {
    if (todo.length) {
      const id = todo[0], row = STEPS[id];
      if (id === 'name' && soon > 0 && walked < T.few) { soon -= dt; return; } // you take a few steps first
      todo.shift();
      // the first light lies 4.5 m from the start: walking into it by chance is not yet knowing what it is
      if (row.key && (id === 'walk' || id === 'light' ? saved.has(row.key) : knows(row.key))) { skip(id, row.key); return; }
      const lead = settled;
      teach(id, row, you, { say: carried(words(id).say), lead });
      if (id === 'name') {
        naming = 0;
        act({ do: 'ask', id, n: 0 });
      }
      return;
    }
    if (phase === 'lessons') phase = 'over'; // doors 2 and 3: your first step is behind you
    if (phase !== 'over') return;            // the later keys wait until the race has been run
    const at = queue.findIndex(id => id !== 'fold' || walked - foldAt >= 0.5); // the list: once you walk again
    if (at < 0) return;
    const [id] = queue.splice(at, 1), row = LATER[id];
    if (knows(id)) { skip(id, id); return; }
    tries[id] = (tries[id] ?? 0) + 1;
    let say = row.by === 'echo' ? '' : words(id).say ?? '';
    if (row.by === 'echo' && !told.has('echo')) { // the first time only
      told.add('echo');
      say = words('echo').say ?? '';
    }
    teach(id, row, you, { later: true, say });
  }

  function done() { // you did what was taught
    const say = cur.later ? '' : words(cur.id).reply ?? '';
    after = { state: { ...model(cur), say, go: '', shown: false, done: true }, left: say ? T.reply : T.beat };
    if (cur.id === 'walk') soon = T.soon;
    cur = null;
  }
  const found = () => { learn('look'); done(); };
  function race(why) { // the lessons stop, whatever was up
    phase = 'race';
    todo = [];
    if (cur?.lead && cur.t < T.beat) settled = cur.lead; // the line with your name was not up long enough to be read
    cur = null;
    out.push({ type: 'race', why });
    if (why === 'off') act({ do: 'beside', id: 'race', n: 0 });
    const { say, go } = words('race');
    after = why === 'known' ? null : { state: state('race', { intent: STEPS.race.intent, say: carried(say), go }), left: T.words };
    // a leap or a look that was missed: your echo shows it after the race
    if (why !== 'known') for (const key of ['jump', 'look']) if (!knows(key) && !queue.includes(key)) queue.push(key);
  }
  const reply = text => { // what the other one says of your name
    const name = String(text ?? '').trim(), line = words('name');
    return name ? line.reply.replace('{name}', () => name) : line.none;
  };
  function named(text) {
    learn('name');
    if (naming === null) return; // asked again with N, or known before it was asked
    naming = null;
    after = { state: state('name', { intent: STEPS.name.intent, say: reply(text), done: true }), left: T.reply };
    if (cur?.id === 'name') cur = null;
  }

  function run(dt, you) {
    const { id, row } = cur;
    cur.t += dt;
    const n = T.again.filter(s => cur.t >= s).length;
    cur.shown = (cur.later && row.by === 'nobody') || cur.t - (T.again[n - 1] ?? 0) < T.show;
    if (n > cur.n && row.do) act({ do: row.do, id, n });
    cur.n = n;
    const moved = Math.hypot(you.x - cur.from[0], you.z - cur.from[1]);
    if (id === 'walk' && used.has('up')) done();
    else if (id === 'look' && !cur.later && Math.abs(Math.atan2(Math.sin(you.yaw - cur.yaw), Math.cos(you.yaw - cur.yaw))) >= T.round) found();
    else if (id === 'race') {
      if (moved >= T.run) race('run');
      else if (cur.t >= T.race) race('wait');
    } else {
      if (path && !cur.later && id !== 'walk' && naming === null) { // never while the name field is open
        const [off, s] = along(you.x, you.z);
        // off the way, sideways; or you run on and ENTER is near already (a lesson just up is given its moment)
        const near = ran >= T.seen && s >= long - T.early && (cur.t >= T.seen || s >= long - T.last);
        if (off > T.off || near) { race('off'); return; }
      }
      if (id !== 'name' && cur.t >= (row.time ?? T.next)) cur = null; // on to the next, without a word
    }
  }

  return {
    get phase() { return phase; },
    get learnt() { return all ? 'all' : [...new Set([...saved, ...used])]; },
    get lesson() {
      if (talking) return all || saved.has('pick') || talks > T.talks ? null : state('answer', { intent: 'pick', go: words('answer').go, by: 'nobody' });
      if (after) return { ...after.state };
      return cur ? model(cur) : null;
    },
    step(dt, you) {
      const moved = last ? Math.hypot(you.x - last[0], you.z - last[1]) : 0;
      last = [you.x, you.z];
      if (moved < 4) walked += moved; // a warp is no walk
      if (dt > 0) ran = (you.speed ?? (moved < 4 ? moved / dt : 0)) > T.fast ? ran + dt : 0;
      if (walked > 0.3) learn('up');
      if (all && phase === 'lessons') {
        if (path) race('known');
        else phase = 'over';
      }
      // the question stays while you stand; it goes by itself if nothing is typed, or Space could not leap. While you run on,
      // ↑ held, it goes sooner: the other one settles the name itself, and goes on to the leap
      if (naming !== null) {
        naming += dt;
        const hurried = ran >= T.settle && naming >= T.settle;
        if (hurried || naming >= T.next) {
          naming = null;
          if (hurried) settled = reply(typed);
          act({ do: 'unask', id: 'name', n: 0 });
          if (cur?.id === 'name') cur = null;
        }
      }
      if (!talking) { // while you talk, the lessons wait
        if (after) { if ((after.left -= dt) <= 0) after = null; } else if (!cur) start(dt, you);
        if (cur) run(dt, you);
      }
      return out.splice(0);
    },
    did(what, arg) {
      if (what === 'typing') { if (naming !== null) [naming, typed] = [0, arg ?? '']; } else if (what === 'name') named(arg);
      else if (what === 'talk') {
        if (arg && !talking) talks++; // a card that is told again is the same talk
        if (!arg) foldAt = walked;
        talking = Boolean(arg);
      } else if (what === 'trait') {
        if (all || knows('fold') || tries.fold || queue.includes('fold')) return; // only your first one
        queue.push('fold');
        foldAt = walked;
      } else if (what === 'raced') { if (phase === 'race') phase = 'over'; }
      else if (what === 'seen') { if (cur?.id === 'look' && !cur.later && cur.t >= T.show) found(); } // not on its way there
      else if (what === 'open' && phase === 'race') { // not the key called ENTER: nothing is learnt
        after = { state: state('notyours', { intent: 'open', say: words('notyours').say }), left: T.no };
      } else {
        const key = what === 'move' ? 'up' : what;
        learn(key);
        // a drag alone does not finish the look: you have to see it
        if (cur && key === (cur.later ? cur.id : cur.row.key) && (cur.later || key !== 'look')) done();
      }
    },
    need(key) {
      if (all || key === 'fold' || !LATER[key] || knows(key) || cur?.id === key || queue.includes(key) || tries[key] >= 2) return;
      queue.push(key);
    },
  };
}
