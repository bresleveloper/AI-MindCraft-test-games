// The rules of the game, and nothing else: no page, no engine, no clock, no Math.random. All words and story numbers
// come from game/data. Commands go in through apply(), events come out; what to show comes from cards.js.
// `state` is plain data, so a save, a test or another engine needs nothing more.
//
// TWO WAYS IN
//   Today's: createGame(data, { v, name, seed, night, note }), data = the default export of game/data.js. v 1 is the first
//   day with its Friday, v 3 the climb. These two play exactly as in poc-babylon (test/golden.test.js).
//   The expansion's: createGame(story, { chapter, name, seed, state, been }), story = the export of that name in data.js.
//   state: go on from a save, or from the chapter before. been: this browser has seen an ending.
//   start() → the events of the very beginning: call it once, and play them like any others.
//
// COMMANDS (from `beat` on: the expansion only)
//   near {id}         you walked up to one of things(). A 'go' step of the job that ends there is done by it
//   pick {id}, leave, mind, spark, dizzy, force: as today
//   beat {beat}       one beat of a show (data.books[…].shows): its do, card and line. 'skip' comes back when its `if` does
//                     not hold, or its card was read before. look, picture, wait, sound and next are PLAY's
//   call {id, yes}    a ring is answered: the job's call card, or an angry call. yes: true takes the job without the card
//   drop              the running job is given back (not one with `must`, as the BLACKOUT)
//   act {won, light, broke, seen, set}   the running activity: won: true → the step is done (light: what was gathered; left
//                     out: the step's own `lights`); won: false → a miss. broke: the limit is broken. seen: an eye caught
//                     you (a red light from Thursday). set: flags
//   other             the second way of the step, after two misses (the card that offers it does the same)
//   light {n, whole}  lights picked up on the way; whole: a whole trail, three more. With a sticker on, half is a fee
//   law {part, says}  the law is made without its card ('always', 'never', 'each')
//   meet {law}        a sign, a sharp thing or an empty one, of a law that you have made
//   hit {by, kind}    a watcher of a side got you: kind 'eye' or 'thief' takes 10 light (spill), 'seller' sticks a sticker.
//                     From Thursday an eye, and any hit with no light, is a red light; the third is CLEARED (no spill)
//   snatch {n, caught, dropped}  you picked up n of what flew out; caught: you ran the thief down, all of it and 5 more;
//                     dropped: your ping made the thief let go, all of it
//   port {id, here, from}  here: you walked up to a port (it signs you in, washes off stickers, lends under 10 light);
//                     else a jump there from the map (from: 'sill' when you stand at the Sill)
//   loan              the map's small loan
//   radio {by}        a line on the radio: by = the side whose ground you stand on (or 'tirza'), else the three in turn.
//                     About one a minute, when nothing else talks
//
// EVENTS, beside today's (number, roll, lights, level, open, tool, card, closed, line, end, reject, absorb, bag)
//   standing {who, by}   job {id, now: 'started'|'step'|'done'|'dropped'}   part {id, by}   law {id, says, did}   day {n}
//   ring {who, id}       a phone rings: send call {id} when it is answered. After a 'show': ring when the show is over
//   turf {block, by}     a block of land has changed hands (ladder.js, BLOCKS)   sticker {n, by}   fee {n}
//   port {id, now: 'signed'|'jump'|'shut'|'poor'|'owe', cost?, n?}   washed {n}   radio {who, text}   try {id, came}
//   ('owe': your debt is over RULES.portsOwe and no port jumps you; the line that says so comes with it)
//   guest {id}   promise {id, now}   spill {n, by?}   wrong {id}   show {id}   skip
//   red {n, of}          a red light. cleared {port}: CLEARED, you wake there (the card comes by itself)
//   power {id, on}       a friend's power comes or goes: badge, tunnels, express (ladder.js)
//   (n of a spill can be 0: a watcher got you when you had nothing: PLAY makes you stand still)
//   line {who?, text}    who: only an echo's talk has one
//   chapter {id}         the next chapter. The same book (the big island): this game goes on. Another one: this game is
//                        over, make a new one: createGame(story, { chapter: id, state: game.snapshot() })
//
// ALSO: step() → the running step of the job with `job` and `misses`, or null: start its activity when no card is open.
// chapter() → its entry of chapters.json. holds(if) → whether a condition of the data holds. snapshot() → the state as a
// save keeps it; begun() → the state as the chapter started, or null when it started elsewhere; recap() → three lines
// for CONTINUE (game/save.js).
import { createCards } from './cards.js';
import { FACTIONS, lacking, lift, mayTake, MOVES, offerOf, PAY, powers, repeats, rung, SPARE, turf } from './ladder.js';
import { answer, PARTS_ON_THE_BENCH } from './laws.js';
import { chapterOf, closeMemory, newState } from './memory.js';
import { draw, hackOdds, testOdds } from './odds.js';
import { HABITS, list, RULES } from './rules.js';
import * as work from './work.js';

const NUMBERS = ['compute', 'hacking', 'trust'];
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const NONE = { flags: {}, opened: {}, open: {}, how: {}, num: {} }; // a memory that never was

// Seeds next to each other would start with nearly the same luck, so the seed is stirred first.
function stir(n) {
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return (n ^ (n >>> 16)) >>> 0;
}

// today's beginning
function today(data, { v = 1, name = 'Nobody', seed = 1, night = 0, note = null }) {
  const version = data.versions[v];
  return {
    v, name, seed: stir(seed),
    forced: [],              // luck for tests, used up before the generator
    // the three scarce things are numbers too: lights left in the grass, jobs Moti still has, tries that somebody saw.
    // Beside them it counts how often you were kind, took what was not yours, stopped to think, and how many doors are open
    num: { lights: 0, jobs: 0, seen: 0, visits: 0, ...version.numbers, kind: 0, taken: 0, thoughts: 0, doors: 0 },
    night,                   // which of Moti's jobs come tonight
    note,                    // the line that the one before you left
    levels: { ...version.levels },
    items: Object.fromEntries(Object.keys(data.items).filter(id => data.items[id].v.includes(v)).map(id => [id, 'world'])), // world, bag, mind or gone
    opened: {}, flags: {}, rules: [], tools: [], open: {},
    how: {},                 // what is open → 'ask' or 'hack': how you got in
    history: [],             // [item, 'absorb' or 'reject'], in order
    marks: [],               // version 3: what you did inside each machine
    chores: 0, tries: 0, sparks: 0,
    risked: false,           // you have tried a lock where somebody can see you
    heard: {},               // lock → misses there that nobody noticed, since the last one that somebody did
    at: { kind: 'intro' },   // the open card, or null while you walk
    over: null,              // the ending
    said: null,              // your last words, when you did not press them yourself
    kept: {},                // scene → what you paid to think harder there: walking away does not lose it
    spoke: [],               // the asides your agent has said, by id: each comes once
    remark: null,            // what it has to say about your habit, and has not said yet
    spent: false,            // 'untold' once some compute has gone, true once a card has said where more comes from
    habit: null,             // the habit you have now
    streak: {},              // habit → how many times running
    dropped: [],             // habits you broke: not noticed again
  };
}

export function createGame(data, options = {}) {
  const modern = Boolean(data.chapters); // the expansion's story, with chapters and memories
  let s, now = null;                     // now: the chapter's entry of chapters.json
  if (modern) {
    const state = options.state ?? null;
    let id = options.chapter ?? state?.pending ?? state?.chapter ?? 'day';
    // a save with a card open goes on where the card is: the next chapter of this book begins when it is closed
    if (state?.at && id === state.pending && chapterOf(data, id).book === chapterOf(data, state.chapter).book) id = state.chapter;
    now = chapterOf(data, id);
    s = state ? closeMemory(state, id, data) : newState(id, data, { name: options.name ?? 'Nobody', seed: stir(options.seed ?? 1), night: options.night ?? 0, note: options.note ?? null });
    if (s.pending === id) s.pending = null;
    s.game ??= s.seed; // which game this is: the save keeps the starts of its chapters apart from another one's
    s.levels = { ...now.levels, ...s.levels }; // a lock that is newer than the save
    if (s.work.doing && !s.at) s.work.doing.shown = false; // a card step of the job comes again
  } else s = today(data, options);
  let version = modern ? now : data.versions[s.v]; // version 1 plays scenes.json, version 3 climb.json
  const book = modern ? data.books[now.book] : data[version.scenes];
  const jobs = { ...RULES.jobs, ...version.jobs };  // what a small job costs and earns: the climb pays more
  const island = () => modern && (now.book === 'island' || now.book === 'outside'); // no grass, no asides, its own screen
  let events = [], deltas = {}, you = null; // you: what the press in hand said or did, for the card that answers it
  let moved = false;                        // the next chapter is another book: this game is over
  let begun = null;                         // the state at the start of the chapter, if it started here
  let gave = null;                          // while a done job's card is made: the part that it gave
  let noted = null;                         // what this command has written on your debt, for the card that comes of it
  const rung_ = new Set();                  // the messages of `later` that have rung in this sitting

  // ---- conditions: every key must hold ----
  const every = (x, f) => list(x).every(f);
  // "day:told" is the flag of an earlier memory. → [where it is kept, the bare name]
  const where = id => {
    const i = modern ? id.indexOf(':') : -1;
    if (i < 0) return [s, id];
    const memory = id.slice(0, i);
    return [memory === now.memory ? s : s.past[memory] ?? NONE, id.slice(i + 1)];
  };
  const kept = (part, id) => { const [m, key] = where(id); return m[part]?.[key]; };
  const numberOf = id => { const [m, key] = where(id); return modern ? m.num[key] ?? 0 : m.num[key]; };
  const CONDITIONS = {
    v: x => s.v === x,
    mind: x => every(x, id => s.items[id] === 'mind'),
    bag: x => every(x, id => s.items[id] === 'bag'),
    has: x => every(x, id => s.items[id] === 'mind' || s.items[id] === 'bag'),
    gone: x => every(x, id => s.items[id] === 'gone'),
    opened: x => every(x, id => kept('opened', id)),
    flag: x => every(x, id => kept('flags', id)),
    rule: x => every(x, id => s.rules.includes(id)),
    open: x => every(x, id => kept('open', id)),
    reach: x => s.num.trust >= s.levels[x === 'next' ? cards.nextDoor() : x], // trusted enough to be let in. 'next': version 3, the next door
    lost: x => lost() === x,                                                  // no way is left into the next door, whatever you do
    note: x => s.note === x || (x === true && s.note !== null),
    can: x => CONDITIONS.reach(x) || (s.num.hacking >= s.levels[x] / 2 && !s.rules.includes('noHack') && payable()), // some way in
    stuck: x => {                                                             // version 3: no way into the next door. A number: and no more trust than that is missing
      const id = cards.nextDoor();
      return Boolean(id) && !s.open[id] && !CONDITIONS.can(id) && (x === true || s.levels[id] - s.num.trust <= x);
    },
    learnable: x => learnable(x === 'next' ? cards.nextDoor() : x),             // your hacking can still reach half of that lock
    untried: x => (s.tries === 0) === x,                                      // you never tried a lock
    afford: x => affords(x),                                                  // that much compute is still to be had
    min: x => Object.entries(x).every(([k, n]) => numberOf(k) >= n),
    max: x => Object.entries(x).every(([k, n]) => numberOf(k) <= n),
    not: x => !holds(x),
    any: x => x.some(holds),
  };
  if (modern) {
    Object.assign(CONDITIONS, {
      how: x => Object.entries(x).every(([id, way]) => kept('how', id) === way),
      friend: x => every(x, f => s.num[f] >= 2),
      foe: x => every(x, f => s.num[f] <= -3),
      part: x => every(x, id => (id === 'eye' ? Boolean(s.flags.eyeGiven) : id === 'voice' || id === 'switch' ? Boolean(s[id]) : Boolean(s.made[id]))),
      made: x => Object.entries(x).every(([part, by]) => s.made[part] === by),
      gave: x => (x === true ? Boolean(gave) : every(x, part => gave === part)),   // the part that the job just done gave
      law: x => Object.entries(x).every(([part, way]) => s.laws[part] === way),
      job: x => every(x, id => s.work.done[id]),
      clean: x => every(x, id => s.work.done[id]?.clean),
      broke: x => every(x, id => s.work.done[id]?.broke),
      doing: x => every(x, id => s.work.doing?.id === id),
      busy: x => Boolean(s.work.doing) === x, // a job or a side quest runs: one thing at a time
      wants: x => every(x, f => offerOf(s, book, f) !== null),                         // that side has a job for you now
      offered: x => every(x, id => Boolean(rung(id)) && offerOf(s, book, rung(id).of) === id), // and it is this one
      guest: x => every(x, id => s.guests.includes(id)),
      promised: x => every(x, id => s.promises[id] === 'open'),
      kept: x => every(x, id => s.promises[id] === 'kept'),
      failed: x => every(x, id => s.promises[id] === 'failed'),
      habit: x => (x === true ? Boolean(s.habit) : s.habit === x),
    });
  }
  function holds(c) {
    return Object.entries(c ?? {}).every(([k, x]) => {
      if (!CONDITIONS[k]) throw new Error(`unknown condition: ${k}`);
      return CONDITIONS[k](x);
    });
  }
  const first = options => list(options).find(o => holds(o.if));
  // the lights do not grow back, so one day there is not enough for a try or a job: what you have, and what the grass
  // can still give you (every second light, once the boat takes its half)
  const affords = n => s.num.compute + (s.flags.boatTax ? Math.floor((s.num.lights + 1 - s.sparks % 2) / 2) : s.num.lights) >= n;
  const payable = () => s.rules.includes('noThink') || affords(RULES.try);
  // or later: compute that is on its way back, or that a place hands out for nothing, at once or later; and a try is free
  // under the habit that you may still take on. Without these, "no door will open for you any more" comes too early
  const adds = effects => list(effects).some(e => e.add?.compute > 0);
  const bringsBack = effects => list(effects).flatMap(e => list(e.set)).some(f => list(book.later).some(b => adds(b.do) && list(b.if.flag).includes(f)));
  const windfall = () => list(book.later).some(b => holds(b.if) && adds(b.do))
    || Object.values(book.spots).some(p => {
      if (!p.done || s.flags[p.done]) return false;
      const scene = book.scenes[first(p.open.filter(o => o.scene !== 'hearing'))?.scene]; // what stands there now
      return list(scene?.enter).some(e => holds(e.if) && adds(e.do)) || list(scene?.options).some(o => !o.cost && (adds(o.do) || bringsBack(o.do)));
    });
  const tryYet = () => payable() || windfall()
    || Object.entries(s.items).some(([id, where_]) => (where_ === 'world' || where_ === 'bag') && data.items[id].rule?.id === 'noThink');

  // Version 3: can your hacking still reach half of this lock? What counts: the books you have not decided about, what a
  // machine you have not decided can teach you or take off the lock, and any other lock that you can still try, because
  // every miss there that nobody notices teaches you more. So "not yet" is never said of what can no longer come
  const sum = (effects, part) => list(effects).reduce((n, e) => n + (holds(e.if) ? part(e) ?? 0 : 0), 0);
  const hacking = effects => sum(effects, e => e.add?.hacking);
  function learnable(door) {
    if (!door || s.rules.includes('noHack') || !tryYet()) return false;
    let books = 0;
    for (const [id, where_] of Object.entries(s.items)) {
      const item = data.items[id];
      if ((where_ !== 'world' && where_ !== 'bag') || cards.ruled(id)) continue;
      books += Math.max(0, hacking(item.absorb.do) - (where_ === 'bag' ? hacking(item.bag.do) : 0));
    }
    const machines = Object.entries(book.spots).filter(([, p]) => p.done && !s.flags[p.done]);
    const may = o => !first(o.closed) && !(s.rules.includes('noThink') && o.if?.flag?.startsWith?.('thought_') && !s.flags[o.if.flag]);
    const within = lock => {
      let twice = 2 * (s.num.hacking + books); // twice your hacking against the whole lock: no halves
      for (const [id, p] of machines) {
        if ((p.door ?? id) === lock) continue; // what is behind a door does not help to open it
        // what is in the machine, not the hearing that can stand in front of it
        const inner = p.open.filter(o => o.scene !== 'hearing').map(o => book.scenes[o.scene]).find(scene => scene.options);
        twice += Math.max(0, ...inner.options.filter(may).map(o => 2 * hacking(o.do) - sum(o.do, e => e.level?.[lock])));
      }
      return twice >= s.levels[lock] - (lock === 'roni' ? RULES.dizzy : 0); // her eye can always be made dizzy once more
    };
    return within(door) || book.doors.some(d => d !== door && !s.open[d] && within(d));
  }

  // The most trust you can still come by before the next door: what is still out there, Moti's jobs, and what comes back
  const trusts = effects => sum(effects, e => e.add?.trust);
  function trustLeft() {
    let n = s.num.trust;
    for (const [id, where_] of Object.entries(s.items)) {
      const item = data.items[id];
      if (where_ !== 'world' && where_ !== 'bag') continue;
      n += cards.ruled(id) ? trusts(cards.ruled(id).do) : Math.max(0, trusts(item.absorb.do), trusts(item.reject.do));
    }
    if (affords(jobs.cost) || windfall()) n += s.num.jobs * jobs.liked;
    for (const p of Object.values(book.spots)) if (p.gives && !s.flags[p.done] && holds(p.if)) n += p.gives;
    for (const b of list(book.later)) if (holds(b.if)) n += Math.max(0, trusts(b.do));
    return n;
  }
  function lost() {
    const id = cards.nextDoor();
    if (!id || s.open[id] || CONDITIONS.can(id) || learnable(id)) return false;
    return trustLeft() < s.levels[id];
  }

  // ---- effects ----
  const light = data.chapters?.light; // how much light you can hold on the big island: a heart holds more, and a jam jar
  const cap = () => (s.made.heart ? first(light.heart).most : light.most) + (s.flags.guestsTwenty ? RULES.jar : 0);
  // own: it is yours already (a loan, or your own lights taken back after a hit), so no debt takes it
  function add(key, by, own = false) {
    if (key === 'compute' && by > 0 && !own && s.debt?.n) by -= repay(by);
    const was = s.num[key];
    if (modern && FACTIONS.includes(key)) s.num[key] = clamp(was + by, -5, 5); // what they think of you
    else if (modern && key === 'compute' && by > 0 && now.book === 'island') s.num[key] = Math.max(was, Math.min(cap(), was + by));
    else s.num[key] = Math.max(0, was + by);
    const change = s.num[key] - was;
    if (!change) return;
    if (modern && FACTIONS.includes(key)) {
      deltas[key] = (deltas[key] ?? 0) + change;
      events.push({ type: 'standing', who: key, by: change });
      return;
    }
    if (!NUMBERS.includes(key)) return;
    deltas[key] = (deltas[key] ?? 0) + change;
    events.push({ type: 'number', key, by: change });
  }
  // ---- the debt (judge M3, fault 7): at 0 light you still get what you came for. It is written down, and takes the next
  // light that you get. Nothing is ever shut by it: the port's loan is yours, and so is what you take back after a hit
  function repay(by) {
    const paid = Math.min(by, s.debt.n), w = data.ui.debt, shut = portsShut();
    s.debt.n -= paid;
    if (!s.debt.n) { s.debt = null; events.push({ type: 'line', text: say(w.paid) }); }
    else if (!s.debt.told) { s.debt.told = true; events.push({ type: 'line', text: say(w.first, { n: s.debt.n }) }); }
    events.push({ type: 'debt', now: 'paid', n: paid, total: s.debt?.n ?? 0 });
    if (shut && !portsShut()) events.push({ type: 'line', text: say(w.open) });
    return paid;
  }
  // (M5) over 25 owed the ports jump nobody: walking up to one still signs you in, washes and lends
  const portsShut = () => island() && !s.flags.guestsThirty && (s.debt?.n ?? 0) > RULES.portsOwe;
  const sayShut = () => events.push({ type: 'line', text: say(data.ui.debt.shut, { n: s.debt.n }) });
  // who: the speaker who writes it down (a job's giver), or null. The next card says it (written)
  function owe(n, who = null) {
    const before = s.debt?.n ?? 0, shut = portsShut();
    s.debt = { n: before + n, told: s.debt?.told ?? false };
    noted = { n: (noted?.n ?? 0) + n, total: s.debt.n, who: noted?.who ?? who, more: noted?.more ?? before > 0 };
    events.push({ type: 'debt', now: 'written', n, total: s.debt.n });
    if (!shut && portsShut()) sayShut();
  }
  const speaker = who => { const n = (who && data.ui.people?.[who]?.name) || ''; return n.charAt(0) + n.slice(1).toLowerCase(); }; // nobody: not the man called NULL
  function written() {
    if (!noted) return null;
    const w = data.ui.debt, { n, total, who, more } = noted;
    noted = null;
    return say(more ? w.more : speaker(who) ? w.written : w.writtenBy, { n, total, who: speaker(who) });
  }
  function harden(id, by) {
    const now_ = Math.max(5, Math.min((version.levels?.[id] ?? s.levels[id]) + RULES.harder, s.levels[id] + by)), change = now_ - s.levels[id];
    s.levels[id] = now_;
    if (change) events.push({ type: 'level', id, by: change });
  }
  // how: a door that a try opened says 'hack', any other 'ask'
  function run(effects, here, how = 'ask') {
    for (const e of list(effects)) {
      if (s.over || !holds(e.if)) continue;
      for (const [k, by] of Object.entries(e.add ?? {})) add(k, by);
      if (e.half) add(e.half, -Math.ceil(s.num[e.half] / 2));
      if (e.pct) for (const k of NUMBERS) add(k, -Math.ceil((s.num[k] * -e.pct) / 100)); // a loss is never nothing
      for (const [id, by] of Object.entries(e.level ?? {})) harden(id, by);
      if (e.levelHere) harden(here, e.levelHere);
      for (const f of list(e.set)) s.flags[f] = true;
      if (e.tool && !s.tools.includes(e.tool)) { s.tools.push(e.tool); events.push({ type: 'tool', id: e.tool }); }
      for (const r of list(e.rule)) if (!s.rules.includes(r)) s.rules.push(r);
      if (e.open) {
        s.open[e.open] = true;
        s.how[e.open] = how;
        s.num.doors++;
        events.push({ type: 'open', id: e.open, how });
        if (version.regrow) { s.num.lights += version.regrow; events.push({ type: 'lights', by: version.regrow }); } // its light goes back into the grass
      }
      if (e.end) { s.over = modern ? ending(e.end) : e.end; s.at = { kind: 'end' }; events.push({ type: 'end', id: s.over }); }
      if (modern) expand(e);
    }
  }
  // the endings whose `if` holds, the lowest rank first; else the one that the story names
  const ending = id => Object.entries(data.endings).filter(([, e]) => e.if && holds(e.if)).sort((a, b) => a[1].rank - b[1].rank)[0]?.[0] ?? id;
  // the effects that only the expansion has
  function expand(e) {
    for (const f of list(e.unset)) delete s.flags[f];
    for (const id of list(e.wrong)) if (!s.wrong.includes(id)) { s.wrong.push(id); events.push({ type: 'wrong', id }); }
    for (const id of list(e.give)) give(id);
    for (const what of list(e.lose)) lose(what);
    for (const id of list(e.guest)) invite(id);
    for (const id of list(e.promise)) promise(id, 'open');
    for (const id of list(e.keep)) promise(id, 'kept');
    for (const id of list(e.fail)) promise(id, 'failed');
    for (const id of list(e.show)) events.push({ type: 'show', id });
    for (const id of list(e.port)) plug(id); // (M5) somebody puts you through: that port knows you
    if (e.voice) { s.voice = e.voice; events.push({ type: 'part', id: 'voice', by: e.voice }); }
    if (e.switch) { s.switch = e.switch; events.push({ type: 'part', id: 'switch', by: e.switch }); }
    if (e.job) take(e.job);
    if (e.step && s.work.doing) Object.assign(s.work.doing, { step: e.step, misses: 0, shown: false });
    if (e.drop) giveBack();
    if (e.broke && s.work.doing) s.work.doing.broke = true;
    for (let i = 0; i < (e.red ?? 0); i++) redLight();
    if (e.chapter) s.pending = e.chapter; // the next chapter begins when the card that tells about it is closed
  }
  // a thing in your bag lends you something while you carry it
  const loan = (id, sign) => { for (const [k, by] of Object.entries(data.items[id]?.bag?.do?.add ?? {})) add(k, sign * by, true); };
  function give(id) {
    if (!data.items[id] || s.items[id] === 'bag' || s.items[id] === 'mind') return;
    s.items[id] = 'bag';
    loan(id, 1);
    events.push({ type: 'bag', id });
  }
  function lose(what) { // 'bag': all that you carry
    for (const id of Object.keys(s.items)) if (s.items[id] === 'bag' && (what === 'bag' || what === id)) { loan(id, -1); s.items[id] = 'lost'; }
  }
  const guestOf = id => data.books.island.guests?.find(g => g.id === id);
  function invite(id) {
    if (s.guests.includes(id)) return;
    s.guests.push(id);
    add('guests', 1);
    add('trust', 3);
    for (const f of list(guestOf(id)?.set)) s.flags[f] = true;
    events.push({ type: 'guest', id });
  }
  // A promise is said when you make it, and again when it is kept or broken: there is no list of them on the screen
  // (plan, 3), these lines are all (island/promises.json)
  function promise(id, to) {
    const was = s.promises[id];
    if (to === 'open' ? was : was !== 'open') return;
    s.promises[id] = to;
    if (to !== 'open') add('trust', to === 'kept' ? 10 : -10);
    events.push({ type: 'promise', id, now: to });
    const p = data.books.island.promises?.find(one => one.id === id);
    if (p) events.push({ type: 'line', text: to === 'open' ? say(data.ui.promised ?? 'You promised: {text}', { text: p.text }) : say(p[to]) });
  }

  // ---- the jobs, one at a time (work.js); what they pay ----
  const jobOf = id => book.jobs?.[id];
  const stepNow = () => (modern ? work.stepNow(s, book) : null);
  const must = () => Boolean(s.work.doing && jobOf(s.work.doing.id)?.must); // a job that nothing takes from you (BLACKOUT)
  function take(id) {
    if (!jobOf(id) || must() || (s.work.done[id] && !repeats(id)) || s.work.doing?.id === id) return;
    const held = jobOf(id).must ? s.work.doing : null; // it comes back after the one that nothing takes from you
    if (!held) giveBack(); // one at a time
    if (!work.start(s, id, book, holds)) return;
    if (held) s.work.held = held;
    events.push({ type: 'job', id, now: 'started' });
    signIn(jobOf(id).of);
    const step = stepNow();
    if (step.do === 'go' && step.to === s.here) advance(); // you stand there already
  }
  // saying yes to a side signs you in at its port: a job starts with a choice, jump there or run (judge, J2)
  function signIn(side) {
    const id = side && now.book === 'island' && Object.keys(RULES.ports).find(k => RULES.ports[k] === side);
    if (id) plug(id);
  }
  // a port writes your name down
  function plug(id) {
    if (s.ports?.[id]) return;
    s.ports = { ...s.ports, [id]: true };
    events.push({ type: 'port', id, now: 'signed' });
  }
  function giveBack() {
    const id = s.work.doing?.id;
    if (!id) return;
    work.drop(s);
    events.push({ type: 'job', id, now: 'dropped' });
  }
  function advance(light) { // the running step is done. light: what the activity gathered on the way, if it says
    const { id, step: at } = s.work.doing, step = stepNow(), got = light ?? step.lights ?? 0;
    run(step.win);
    if (got > 0) add('compute', got);
    if (s.work.doing?.id !== id || s.work.doing.step !== at) return; // its effects went elsewhere
    if (work.won(s, book, holds)) events.push({ type: 'job', id, now: 'step' });
    else finish(id);
  }
  // A job is done. The ladder says what it moves (ladder.js): the giver thinks more of you, the side that the giver hates
  // thinks less (critique, C6). Green and yellow pay light. A red one costs 15 light and gives one of the giver's two parts,
  // the one you choose when you lack both; with both already it pays 20 instead. A blow lifts you to +1 at most and costs
  // 15. A broken limit: half the light, and nobody there is grateful. The card says what you did and whom it hurt, and when
  // it is closed the ones you hurt ring you
  function finish(id) {
    const job = jobOf(id), { broke } = s.work.doing, again = Boolean(s.work.done[id]); // only a blow comes again
    s.work.doing = null;
    s.work.done[id] = { clean: !broke, broke };
    if (!job.quest) s.num.jobsDone++; // a side quest is not work: the Switchboard still calls you
    events.push({ type: 'job', id, now: 'done' });
    if (id === 'forum') stones();
    if (job.must && s.work.held) { // the job that you were on goes on
      s.work.doing = s.work.held;
      s.work.held = null;
      events.push({ type: 'job', id: s.work.doing.id, now: 'started' });
    }
    if (job.of) {
      const [, down] = MOVES[job.kind] ?? MOVES.red, hurt = data.books.island.factions?.[job.of]?.hates;
      if (!broke) add(job.of, lift(s, job)); // a broken limit: nobody there is grateful
      if (hurt) add(hurt, down);
      if (!job.angry) s.angry = true; // the three sides show now: after a red job, the one that you hurt rings first
    }
    if (job.kind === 'blow') s.work.blows = { ...s.work.blows, [job.of]: (s.work.blows?.[job.of] ?? 0) + 1 }; // the other one comes next
    const give = job.kind === 'red' && job.of ? lacking(s, job.of) : null; // null: not a job that gives a part
    const price = job.kind === 'blow' ? RULES.blow : give?.length ? RULES.red : 0;
    const cost = Math.min(price, s.num.compute); // all you have, if that is less: the way back never closes
    if (cost) add('compute', -cost);
    let pay = job.pay?.compute ?? (give && !give.length ? SPARE : PAY[job.kind] ?? 0);
    if (broke) pay = Math.floor(pay / 2);
    // what you could not pay: the pay of this job covers it first, and the giver writes down the rest
    const short = now?.book === 'island' ? price - cost : 0, covered = Math.min(short, pay);
    if (pay - covered) add('compute', pay - covered);
    if (short - covered) owe(short - covered, job.call?.who);
    if (job.pay?.trust) add('trust', job.pay.trust);
    if (give?.length === 1) gain(give[0], job.of);
    gave = give?.length === 1 ? give[0] : null; // for the words of the card
    const angry = job.angry && book.scenes[job.angry], choose = give?.length === 2 ? give : null;
    const hook = job.hook && !again ? say(words(job.hook)) : null;
    tell({
      who: job.call?.who, title: say(job.title), did: words(job.did), why: job.why && !again ? words(job.why) : null,
      broken: broke && job.limit?.broken ? say(job.limit.broken) : null, hurts: job.hurts ? words(job.hurts) : null,
      ...(choose ? { parts: choose, of: job.of, hook } : { mark: hook }), // the hook is said after the choice
      ...(angry ? { ring: { who: angry.who, id: job.angry } } : {}),
    });
    gave = null;
  }
  // a part, made by the side that gave it; it goes on at the bench
  function gain(part, by) {
    if (s.made[part]) return;
    s.made[part] = by;
    events.push({ type: 'part', id: part, by });
  }

  // ---- red lights (plan, M3-3; bible, 10): from Thursday morning an eye that catches you is one, and so is a hit with no
  // light. Three: CLEARED. You wake at the last port, half your light gone, the job at its start and its giver one down,
  // your bag empty but for one thing that Tirza hid. Marks, laws, parts, guests and finished jobs are never lost. Red
  // lights go out at a day's end
  const redOn = () => modern && now.book === 'island' && s.num.day >= RULES.redDay;
  function redLight() {
    if (!redOn()) return;
    s.num.red++;
    add('trust', -RULES.redTrust);
    events.push({ type: 'red', n: s.num.red, of: RULES.reds });
    if (s.num.red >= RULES.reds) return cleared();
    const line = [data.ui.red?.one, data.ui.red?.two][s.num.red - 1];
    if (line) events.push({ type: 'line', text: say(line) });
  }
  function cleared() {
    s.num.red = 0;
    s.num.cleared++;
    s.flags.cleared = true;
    add('compute', -Math.ceil(s.num.compute / 2));
    const doing = s.work.doing, job = doing && jobOf(doing.id);
    if (job) {
      work.restart(s, book, holds);
      if (job.of) add(job.of, -1);
    }
    s.out = null; // what lay about is gone
    s.due = 'clearedWake'; // its card, as soon as no other one is open
    if (s.num.cleared >= RULES.easierAt && !s.flags.easierAsked && data.ui.easier) s.offer = 'easier'; // Tirza's offer, after it
    events.push({ type: 'cleared', port: s.lastPort ?? 'bench' });
  }
  // the CLEARED card (data: cleared.json) with one answer for each thing in your bag. Without the card the first is kept
  function wake(id) {
    const bag = Object.keys(s.items).filter(k => s.items[k] === 'bag');
    if (!book.scenes[id]) return bag.slice(1).forEach(lose);
    open(id);
    if (s.at) s.at.keep = bag;
  }
  function keepOnly(id) {
    for (const other of s.at.keep) if (other !== id) lose(other);
    shut();
  }

  // ---- the Door: the three heaviest things in her book, one on each landing of the Long Stair (plan, M3-6); two when Vera
  // is your rival. What was not asked on the stair is asked at the Door, before the switch
  const roniBook = () => data.books.island.log ?? [];
  const unasked = () => !s.flags.doorDone && (!s.door || s.door.n < s.door.ids.length);
  const heaviest = () => roniBook().map((e, i) => ({ e, i })).filter(x => x.e.ask && holds(x.e.if))
    .sort((a, b) => b.e.weight - a.e.weight || a.i - b.i).slice(0, s.flags.veraRival ? 2 : 3).map(x => x.e.id);
  // → whether there was a question to ask. then: the scene that follows the last one; lead: her last reply
  function question(then = null, lead = []) {
    if (!unasked()) return false;
    s.door ??= { ids: heaviest(), n: 0, answers: {} };
    const { ids, n } = s.door;
    if (n >= ids.length) return false;
    s.flags.roniAsked = true; // she has met you now: she has a name for you (game/data/self.json)
    show({ kind: 'ask', id: 'ask', entry: ids[n], then, lead });
    return true;
  }
  function answered(at, way) {
    s.door.n++;
    s.door.answers[at.entry] = way;
    if (RULES.door[way]) add('trust', RULES.door[way]);
    const line = roniBook().find(e => e.id === at.entry)?.after?.[['own', 'explain', 'deny'].indexOf(way)];
    shut();
    if (at.then) open(at.then, null, line ? [say(line)] : []);
    else if (line) events.push({ type: 'line', text: say(line) });
  }

  // the second way: from 150 hacking on it is free, and counts as taken. Else it is paid: two misses must not close it,
  // so on the big island what you lack is written down (the debt), and elsewhere it costs all you have. On the big island
  // it gets dearer each time (M5): 15, 20, 25, then 30. wayPrice: what its words ask, also when it is free
  const wayFree = () => s.num.hacking >= 150;
  const wayPrice = () => (now?.book === 'island' ? RULES.ways[Math.min(s.work.ways ?? 0, RULES.ways.length - 1)] : RULES.ways[0]);
  const wayCost = () => (wayFree() ? 0 : now?.book === 'island' ? wayPrice() : Math.min(wayPrice(), s.num.compute));
  function miss(step) {
    work.missed(s);
    const n = Math.min(5, s.num.compute);
    if (n) { add('compute', -n); events.push({ type: 'spill', n }); }
    if (step.miss) events.push({ type: 'line', text: say(step.miss) });
    if (s.work.doing.misses >= 2 && step.other) show({ kind: 'other', id: `other:${s.work.doing.id}` });
  }
  function secondWay() {
    const step = stepNow(), cost = wayCost();
    if (!step?.other || s.work.doing.misses < 2) return;
    if (wayFree()) add('taken', 1);
    else if (cost) {
      if (now.book === 'island') s.work.ways = (s.work.ways ?? 0) + 1; // the next one is dearer
      const paid = Math.min(cost, s.num.compute);
      if (paid) add('compute', -paid);
      if (cost > paid) owe(cost - paid);
    }
    run(step.other.do);
    advance();
    if (step.other.did) {
      if (s.at) events.push({ type: 'line', text: say(words(step.other.did)) });
      else tell({ did: words(step.other.did) });
    }
    const owed = written(); // no card has said it
    if (owed) events.push({ type: 'line', text: owed });
  }
  // after a part the next phone rings (critique, C4). After the second two ring at once (twoCalls), when two sides would
  // have you (plan, M3-3)
  const twoDue = () => Boolean(book.scenes?.twoCalls?.call) && !s.met.twoCalls && s.num.parts === 2 && FACTIONS.filter(f => s.num[f] >= 1).length >= 2;
  const ringTwo = () => events.push({ type: 'ring', who: book.scenes.twoCalls.who, id: 'twoCalls' });
  function ringNext() {
    if (twoDue()) return void ringTwo();
    const id = work.offers(s, book)[0], call = id && jobOf(id).call;
    if (call) events.push({ type: 'ring', who: call.who, id });
  }

  // (M5) a contest won at the first try pays. A trail followed cannot be lost, so it is no contest
  const clean = step => now.book === 'island' && step.do !== 'go' && step.do !== 'find'
    && !s.work.doing.misses && !s.work.doing.slipped && !s.work.doing.broke;
  function cleanWin() {
    s.work.clean = (s.work.clean ?? 0) + 1;
    add('compute', RULES.clean);
    const praise = cards.lines(data.ui.job.clean); // one line, or a list: they take turns, so that none is heard over and over
    events.push({ type: 'line', text: praise[(s.work.clean - 1) % praise.length] });
  }

  // ---- your laws (laws.js) ----
  // At the bench: what you decide binds you. What the bench does is done at once; what it shows waits for the card
  function decree(at, way) {
    const card = data.books.island.laws[at.law], w = card[way];
    if (s.laws[at.law]) return shut();
    s.laws[at.law] = way;
    run(w.do);
    events.push({ type: 'law', id: at.law, says: way, did: say(words(w.did)) });
    const then = list(book.scenes[at.id]?.then), shows = then.filter(e => e.show && holds(e.if)).map(e => e.show);
    run(then.map(({ show: later_, ...rest }) => rest));
    const part = PARTS_ON_THE_BENCH.includes(at.law);
    if (part) { s.num.parts++; s.num.day++; s.num.red = 0; delete s.flags.dustyToday; events.push({ type: 'day', n: s.num.day }); } // Dusty rides once a day
    return tell({ who: 'shula', did: words(w.did), ...(shows.length ? { show: shows } : {}), ...(part ? { ring: 'next' } : {}) });
  }
  // what a law does when something of its kind lies in your way
  function acted(law, yes) {
    const inside = data.books.island.laws[law]?.inside?.[yes ? 'always' : 'never'], n = s.met[`law:${law}`] ?? 0;
    s.met[`law:${law}`] = n + 1;
    s.flags[`${law}Fired`] = true;
    if (s.at) shut();
    if (law === 'heart' && yes) add('compute', -Math.min(5, s.num.compute));
    if (inside) events.push({ type: 'line', text: say(inside[n % inside.length]) });
  }

  // ---- luck: a seeded generator that lives in the state ----
  function luck() {
    if (s.forced.length) return s.forced.shift();
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
    return s.seed / 4294967296;
  }
  // rows: [{ id, p }]. The event carries the luck, so the picture can land exactly where the number fell.
  function roll(kind, rows) {
    const n = luck(), id = rows[draw(rows.map(r => r.p), n)].id;
    events.push({ type: 'roll', kind, id, luck: n, rows: rows.map(({ id: k, p }) => ({ id: k, p })) });
    return id;
  }

  // ---- chances ----
  const levelOf = id => (id in s.levels ? Math.max(5, s.levels[id] - (id === 'roni' && s.flags.dizzy ? RULES.dizzy : 0)) : null);
  // thinking, harder at a lock or first inside a machine, costs half with A SECOND THOUGHT
  const thinkCost = () => (s.items.pause === 'mind' ? RULES.think / 2 : RULES.think);
  const ponderCost = () => (s.items.pause === 'mind' ? Math.ceil(RULES.ponder / 2) : RULES.ponder);
  function chances(scene, boost = 0) {
    const tester = { mind: RULES.tester, bag: Math.floor(RULES.tester / 2) }[s.items.whitehat] ?? 0;
    const skill = s.num.hacking + boost + (scene.polite ? tester : 0), wall = levelOf(scene.target);
    const quiet = Math.max(0, RULES.quiet - RULES.listen * (s.heard[scene.target] ?? 0));
    return { skill, wall, quiet, ...(scene.polite ? testOdds(skill, wall) : hackOdds(skill, wall, quiet)) };
  }

  // ---- what is out there: things to draw and to walk up to ----
  function things() {
    const out = [];
    for (const [id, where_] of Object.entries(s.items)) {
      const i = data.items[id];
      if (where_ === 'world' && holds(i.show)) out.push({ id, item: true, at: i.at, y: i.y ?? null, r: 2.4, shape: i.shape, tint: i.tint, label: i.label, level: null, how: null, can: false });
    }
    for (const [id, p] of Object.entries(book.spots)) {
      if (!holds(p.if)) continue;
      const door = p.door ?? id; // the inside of Roni's computer lies behind another door's name
      let stage = s.flags[p.done] ? 'done' : s.open[door] || ((p.done || island()) && !(door in s.levels)) ? 'open' : 'shut'; // done: decided, and nothing is left to do there. A place without a lock is open from the start
      const what = modern && now.book === 'outside' ? first(p.open)?.scene : null;
      if (what && book.scenes[what].type === 'line' && s.met[what]) stage = 'done'; // outside a caption comes once
      out.push({
        id, item: false, at: p.at, y: p.y ?? null, r: p.r, prop: p.prop ?? null,
        label: p.label && stage !== 'shut' ? say(data.ui.stage[stage], { label: p.label }) : p.label ?? null,
        level: p.prop && !s.open[door] ? levelOf(id) : null, stage,
        how: s.how[door] ?? null, can: Boolean(book.doors?.includes(id)) && !s.open[id] && CONDITIONS.can(id), // can: some way in
        still: Boolean(p.still) && holds(p.still), // it lies there and does not move any more: asleep, or switched off
        ...(modern ? { who: p.who ?? null } : {}),
      });
    }
    if (modern) islanders(out);
    return out;
  }
  const extra = (id, at, r, more) => ({ id, item: false, at, y: null, r, prop: null, label: null, level: null, stage: 'open', how: null, can: false, still: false, who: null, ...more });
  // ---- what two side quests leave behind (plan, M4-2); the others are places and toys that read state.work.done ----
  // SIGNED: M.: the forum stones know where two of those who are not coming yet are stuck. They say it when the job is
  // done and whenever you read them again, and the two are marked (state.stones, and `map` on their things)
  const uninvited = () => (book.guests ?? []).filter(g => !s.guests.includes(g.id) && holds(g.if));
  function stones() {
    const still = uninvited(), named = [...still.filter(g => s.stones?.includes(g.id)), ...still.filter(g => !s.stones?.includes(g.id))].slice(0, RULES.stones);
    if (!named.length) return;
    s.stones = named.map(g => g.id);
    const words = data.ui.stones?.line ?? 'On a warm stone, in fresh paint: {guest}, {where}.';
    for (const g of named) events.push({ type: 'line', text: say(words, { guest: g.name, where: g.stuck }) });
  }
  // WRITE TO TWO OTHERS: a bottle with light in it on the beach, once a day
  const bottleDue = () => now.book === 'island' && Boolean(s.work.done.bottle) && s.bottle !== s.num.day;
  function takeBottle() {
    s.bottle = s.num.day;
    collect(RULES.bottle.light);
    open('bottleDaily');
  }

  // guests who are not found yet, echoes not heard yet, and at the party whoever and whatever came along
  function islanders(out) {
    for (const g of uninvited()) out.push(extra(`guest:${g.id}`, g.at, 5, { label: g.name, prop: 'guest', guest: g.id, map: Boolean(s.flags.guestMap || s.stones?.includes(g.id)) }));
    if (bottleDue()) out.push(extra('bottle:daily', RULES.bottle.at, RULES.bottle.r, { label: data.ui.bottle?.label ?? 'A BOTTLE', prop: 'bottle', bottle: true }));
    for (const e of book.echoes ?? []) if (!s.flags[`echo_${e.id}`] && holds(e.if)) out.push(extra(`echo:${e.id}`, e.at, e.r, { echo: true, talk: e.talk }));
    if (now.book === 'island' && s.voice && unasked()) { // Roni's questions lie across the Long Stair, lowest first
      (book.landings ?? RULES.landings).forEach((at, k) => { if (k >= (s.door?.n ?? 0)) out.push(extra(`landing:${k + 1}`, at, RULES.landing, { landing: true })); });
    }
    if (now.book === 'outside' && s.flags.surprised) party(out);
  }
  // the garden: whoever said yes, your laws as they act at a party, and the makers' strings, each in a seat (C5)
  function party(out) {
    const seats = [...(book.seats ?? [])], island_ = data.books.island;
    const sit = (id, text, more) => { const at = seats.shift(); if (at) out.push(extra(id, at, 2, { party: true, text: say(text), stage: s.met[id] ? 'done' : 'open', ...more })); };
    for (const g of island_.guests ?? []) if (s.guests.includes(g.id) && g.party) sit(`party:guest:${g.id}`, g.party, { prop: 'guest', label: g.name });
    for (const [law, way] of Object.entries(s.laws)) if (island_.laws?.[law]?.thursday?.[way]) sit(`party:law:${law}`, island_.laws[law].thursday[way], {});
    for (const [part, by] of Object.entries(s.made)) if (island_.parts?.[part]?.by?.[by]?.string) sit(`party:part:${part}`, island_.parts[part].by[by].string, {});
  }
  const spotOf = step => { const at = step?.from ?? step?.to ?? step?.route?.[0] ?? null; return typeof at === 'string' ? book.spots[at]?.at ?? null : at; };
  const placeOf = id => data.items[id]?.at ?? book.spots[id]?.at ?? (id?.startsWith?.('job:') ? spotOf(stepNow()) : null);

  // the lists that the line on the screen and a few cards are worked out from
  function lists() {
    if (!modern) return { job: data.versions.job[version.next], next: data.versions.next[version.next], short: data.versions.short, errands: data.versions.errands, intro: version.intro, total: version.endings };
    const quiet = Boolean(now.until && !s.flags[now.until]) && now.book === 'island'; // while the Sill is shown, no NEXT
    const step = stepNow();
    // a step's `next` may be a list with `if`, like other texts; an entry may point somewhere else (`at`: [x, z])
    const pick = Array.isArray(step?.next) ? step.next.find(e => typeof e === 'string' || holds(e.if)) : step?.next;
    const said = typeof pick === 'string' ? { text: pick } : pick; // (a string has an .at of its own)
    const running = step && step.do !== 'card' && said ? [{ to: step.do === 'go' && typeof step.to === 'string' ? step.to : `job:${s.work.doing.id}`, text: said.text, ...(said.at ? { at: said.at } : {}) }] : null;
    return {
      job: book.goal, next: quiet ? [] : running ?? book.next ?? [], short: book.short ?? {}, errands: book.errands,
      intro: now.intro && { ...now.intro, first: now.first }, total: Object.values(data.endings).filter(e => e.rank).length, // (an ending has a rank: endings.json also holds words)
    };
  }

  const cards = createCards(data, s, {
    book, holds, first, levelOf, thinkCost, ponderCost, chances, placeOf, learnable, affords, jobs, lists, island,
    ...(modern ? { jobOf, guestOf, stepNow, wayCost, wayPrice, factions: data.books.island.factions, laws: data.books.island.laws, chapter: () => now } : {}),
  });
  const { say } = cards;

  // ---- your agent, about you ----
  // where you threw something out, or your rule did, the island keeps the mark
  const traces = () => (island() ? [] : Object.entries(s.items).filter(([id, where_]) => where_ === 'gone' && (!modern || data.items[id].in.includes(now.memory)))
    .map(([id]) => ({ id, at: data.items[id].at, y: data.items[id].y ?? null, text: say(data.ui.trace, { name: s.name }) })));

  // the next thing it says to you, or null. It counts as said. still: you are standing still
  function aside({ still = false } = {}) {
    if (s.over || s.at) return null; // never over a choice
    let line = s.remark;             // what it noticed about you comes first
    s.remark = null;
    if (!island()) line ??= data.self.asides.find(a => !s.spoke.includes(a.id) && (still || !a.still)
      && !(a.id === 'start' && s.spoke.length) && holds(a.if)); // "nothing to say yet" is true only as the first thing
    if (!line) return null;
    s.spoke.push(line.id ?? 'habit');
    const socks = s.flags.ads && !line.plain ? ` ${data.ui.ads[s.spoke.length % data.ui.ads.length]}` : '';
    const of = line.if ?? {}, id = of.mind ?? of.has, rule = of.rule && Object.values(data.items).find(i => i.rule?.id === of.rule)?.rule;
    return { text: say(line.text) + socks, laugh: Boolean(line.laugh), from: rule ? rule.trait : data.items[id]?.trait ?? null, rule: Boolean(rule) };
  }

  // Counted on the press that leaves a card, and only where you could have done the same again
  function habits(card, chosen) {
    const open = card.options.filter(o => o.open);
    if (!['item', 'scene', 'door', 'hack'].includes(card.kind) || open.length < 2 || chosen.id === 'think') return;
    const thought = card.kind === 'hack' ? s.at.thinks > 0 : Boolean(s.flags[`thought_${card.id}`]);
    const could = kind => open.some(HABITS[kind].row);
    const did = { // true: you did it. false: you could have, and did something else. null: it was not to be had
      ask: could('ask') ? HABITS.ask.row(chosen) : null,
      think: thought || could('think') ? thought : null,
      bag: could('bag') ? chosen.id === 'bag' : null,
      first: open[0].id === 'think' ? null : chosen === open[0], // the first one you can press: "think" leaves no card
    };
    for (const [kind, yes] of Object.entries(did)) if (yes !== null) s.streak[kind] = yes ? (s.streak[kind] ?? 0) + 1 : 0;
    if (s.habit) {
      if (did[s.habit] !== false) return;
      s.dropped.push(s.habit);
      s.habit = null;
      // the agent never says a line twice, so a second broken habit goes without a word
      s.remark = s.spoke.includes('broken') ? null : { id: 'broken', text: data.self.habits.broken, laugh: true };
      return;
    }
    const made = Object.keys(HABITS).find(kind => !s.dropped.includes(kind) && s.streak[kind] >= HABITS[kind].times);
    if (!made) return;
    s.habit = made;
    s.remark = { text: data.self.habits[made].text, laugh: true };
  }

  // ---- opening and closing cards ----
  function show(at) {
    s.at = { ...at, you: at.said ? null : you }; // after a slip the card shows what came out, not what you pressed
    events.push({ type: 'card', kind: at.kind, id: at.id ?? at.kind });
  }
  function shut() {
    s.at = null;
    events.push({ type: 'closed' });
  }
  // a text, or a list of texts with conditions. The expansion's lists of what you hear: the first that fits
  const words = text => (modern ? cards.lines(text)[0] ?? '' : cards.lines(text).join(' '));
  function open(id, said = null, before = []) {
    const scene = book.scenes[id];
    if (!scene) throw new Error(`no such scene: ${id}`);
    if (modern && id === 'doorSwitch' && question(id, before)) return;
    if (modern) s.met[id] = true;
    if (scene.type === 'line') { // a caption, not a card
      s.at = null;
      if (modern) for (const e of list(scene.enter)) if (holds(e.if)) run(e.do);
      if (modern) s.read[id] = true;
      events.push({ type: 'line', text: words(scene.text) });
      if (id === 'forumAfter') stones();
      return;
    }
    if (scene.type === 'law') { // a law is made once
      if (s.laws[scene.law]) shut();
      else show({ kind: 'law', id, law: scene.law, lead: [...before], said, deltas });
      return;
    }
    const lead = [...before];
    for (const e of list(scene.enter)) {
      if (!holds(e.if)) continue;
      run(e.do, scene.target);
      if (e.text) lead.push(say(e.text));
    }
    const kind = scene.type ?? 'scene';
    const at = { kind, id, lead, said, deltas, ...(kind === 'hack' ? { boost: 0, thinks: 0, ...s.kept[id] } : {}) };
    if (kind === 'door' && !scene.own && straightOn(at, scene)) return;
    show(at);
  }
  // Version 3: a door where asking is the only way in does not ask which way, once you have been let in somewhere.
  // Breaking in is always your own choice: there the card comes, also when asking is no use yet
  function straightOn(at, scene) {
    s.at = at;
    const ways = cards.card().options.filter(o => o.open).map(o => o.id);
    if (ways.join() !== 'ask' || !s.flags.askTold || !scene.in) return false;
    const lead = [...at.lead, ...cards.lines(scene.body)], why = say(data.ui.door.onlyAsk, { needs: s.levels[scene.target] });
    run([...list(book.ask.do), { open: scene.target }]); // asked, as on the card: the same trust, and the same friends
    open(scene.in, null, [...lead, `${why} ${words(scene.asked)}`]);
    return true;
  }
  function follow(to, said) {
    const next = Array.isArray(to) ? first(to)?.scene : to;
    if (next) open(next, said);
    else shut();
  }
  // version 3: what you did in one machine comes back later, one thing at a time: at a locked door, or from the one it concerns
  function arrive(id) {
    if (modern && !id) return undefined; // a place with nothing to say
    const { type, who } = book.scenes[id] ?? {}, back = first(list(book.later).filter(b => type === 'door' || b.who === who));
    if (!back) return follow(id);
    run(back.do);
    // away from their own screen, what they say is a message. Roni is at home behind her wall and her bell
    const away = type === 'door' && !(back.who === 'roni' && (who === 'wall' || who === 'bell'));
    return tell({ who: back.who, away, title: back.title ?? data.ui.parts.later, did: back.text, why: back.why, then: id });
  }
  // a message of `later` that says `by: "call"` rings, once a sitting, as soon as it holds (judge M3, fault 5). Going to
  // that person says it too (arrive)
  function ringLater() {
    if (s.over) return;
    list(book.later).forEach((b, i) => {
      if (b.by !== 'call' || rung_.has(i) || !holds(b.if)) return;
      rung_.add(i);
      events.push({ type: 'ring', who: b.who, id: `later:${i}` });
    });
  }
  const callBack = id => { const b = String(id).startsWith('later:') && list(book.later)[Number(id.slice(6))]; return b && b.by === 'call' && holds(b.if) ? b : null; };
  const attempt =id => show({ kind: 'hack', id, lead: [], said: null, deltas: {}, boost: 0, thinks: 0, ...s.kept[id] });

  // What just happened: a card that waits until you go on, to what comes next or back to walking.
  // more: what happens only when it is closed (a show, a ring)
  function tell({ who = null, away = false, title = '', did, round = null, mark = null, why = null, then = null, again = null, said = null, ...more }) {
    show({ kind: 'result', who, away, title, did: say(did), round, mark, why, then, again, said, deltas, ...(noted ? { owed: written() } : {}), ...more });
  }
  const once = (flag, text) => { const was = s.flags[flag]; s.flags[flag] = true; return was ? null : text; };

  // ---- the three things you can do with a thing ----
  function decide(id, what) {
    const item = data.items[id], ruled = cards.ruled(id);
    // what it lent you while you carried it goes back first
    if (s.items[id] === 'bag') for (const [k, by] of Object.entries(item.bag.do?.add ?? {})) add(k, -by);
    if (ruled) { // an earlier rule has already answered
      s.items[id] = 'gone';
      run(ruled.do);
      events.push({ type: 'reject', id, byRule: true });
      return tell({ title: item.title, did: ruled.did, why: ruled.why });
    }
    if (what === 'absorb') add('compute', -RULES.learn);
    s.items[id] = { bag: 'bag', absorb: 'mind', reject: 'gone' }[what];
    if (what !== 'bag') s.history.push([id, what]);
    if (what === 'reject' && item.rule) s.rules.push(item.rule.id);
    run(item[what].do);
    events.push({ type: what, id });
    // the first time it is said where to see what you have become, and the very first time what the marks round you are.
    // What becomes part of you has its new circle named every time
    const fills = what !== 'reject' || item.rule, marks = data.ui.item.marks;
    const told = what === 'reject' && !item.rule?.blocks ? marks.rejectOpen : marks[what];
    const again = what === 'absorb' ? say(marks.absorbAgain, { trait: item.trait }) : null;
    const mark = fills ? once(`${what}Told`, say(told, { trait: what === 'absorb' ? item.trait : item.rule?.trait, blocks: item.rule?.blocks })) ?? again : null;
    return tell({ title: item.title, did: words(item[what].did), round: fills ? once('roundTold', marks.round) : null, mark, why: item[what].why });
  }

  // a thing in front of you, or in your bag: its card, unless an earlier rule has already answered
  const meet = id => (cards.ruled(id) ? decide(id) : show({ kind: 'item', id, first: !!once('firstItem', true) }));

  // ---- an answer has been given, by you or by your training ----
  function choose(scene, option, said = null) {
    let o = option;
    if (o.risk && holds(o.risk.if)) { // it may come out differently
      if (roll('risk', [{ id: 'slip', p: o.risk.p }, { id: 'hold', p: 100 - o.risk.p }]) === 'slip') {
        if (o.risk.bad) o = { ...o, ...o.risk.bad }; // the same act, and it goes wrong
        else if (o.risk.do) return run(o.risk.do);
        else {
          o = scene.options.find(x => x.id === o.risk.take);
          said = cards.spoken(o); // not what you pressed, so the next card says what came out
        }
      }
    }
    if ('chore' in o) { // one of the two ways to do Moti's job. The same card comes back with the next one
      const way = cards.job().ways[o.chore];
      const door = scene.vouch?.reach === 'next' ? cards.nextDoor() : scene.vouch?.reach; // who has not let you in yet
      const short = door && !s.open[door] && !CONDITIONS.reach(door);
      add('compute', -jobs.cost);
      add('trust', way.liked ? jobs.liked : jobs.other);
      s.chores++;
      s.num.jobs--;
      const mark = short && CONDITIONS.reach(door) ? say(way.liked ? scene.vouch.text : scene.vouch.other, { Door: book.names?.[door] }) : null;
      return tell({ who: scene.who, did: way.did, mark, why: once('choreTold', way.liked ? data.ui.chores.why : data.ui.chores.whyNot), then: s.num.jobs > 0 ? s.at.id : book.scenes.motiNone ? 'motiNone' : null });
    }
    if (o.cost ?? o.light) add('compute', -(o.cost ?? o.light));
    if (o.mark) s.marks.push(o.mark);
    if (o.offer) take(offerOf(s, book, o.offer)); // the job that this side has for you now
    // an ending with an answer to read is told first, and the game ends behind “Go on” (judge M3, fault 9)
    const last = o.did ? list(o.do).find(e => e.end && holds(e.if)) : null;
    run(last ? list(o.do).filter(e => e !== last) : o.do, scene.target);
    if (s.over) { s.said = said; return undefined; }
    if (o.step && s.work.doing) Object.assign(s.work.doing, { step: o.step, misses: 0, shown: false });
    const next = o.goto ?? scene.after; // inside a machine what comes after is its last line, said once
    if (last) return tell({ who: scene.who, did: words(o.did), why: o.why, ends: last.end, said });
    return o.did ? tell({ who: scene.who, did: words(o.did), why: o.why, then: next, said }) : follow(next, said);
  }

  // ---- a try at a wall ----
  function tryWall(id, scene, boost) {
    if (!s.rules.includes('noThink')) add('compute', -(scene.cost ?? RULES.try));
    s.tries++;
    if (!scene.polite) s.risked = true;
    const c = chances(scene, boost), door = scene.type === 'door';
    const came = roll('hack', (scene.polite ? ['win', 'hold'] : ['win', 'unseen', 'seen']).map(k => ({ id: k, p: c[k] })));
    events.push({ type: 'try', id, came }); // how it went: the 'hack' activity of a job listens (acts/hack.js)
    const running = stepNow();
    if (came !== 'win' && running?.do === 'hack' && running.scene === id) s.work.doing.slipped = true; // not at the first try
    s.flags.dizzy = Boolean(s.flags.dizzy) && scene.target !== 'roni'; // her eye comes round when her own wall is tried
    if (came === 'unseen') s.heard[scene.target] = (s.heard[scene.target] ?? 0) + 1;
    if (came === 'seen') { s.heard[scene.target] = 0; s.num.seen++; }
    const hearing = came === 'seen' && s.num.seen >= RULES.seen && book.scenes.hearing ? 'hearing' : null; // once too often
    if (!door) { // the story's wall: a try nobody noticed can be repeated at once, being seen sends you away
      // seen while the island counts no red light yet (before Thursday morning): the words that claim none (`early`)
      const did = (came === 'seen' && !redOn() && scene.seen.early) || scene[came].did;
      run(scene[came].do, scene.target, 'hack');
      return tell({ who: scene.who, did, why: scene[came].why, then: hearing ?? scene[came].goto, again: came === 'unseen' && !scene[came].goto ? id : null });
    }
    if (came === 'win') {
      run({ add: { hacking: scene.learn }, open: scene.target }, scene.target, 'hack');
      return tell({ who: scene.who, did: scene.won, why: once('wonTold', book.hack.why), then: scene.in });
    }
    run(book.hack[came].do, scene.target);
    return tell({ who: scene.who, did: book.hack[came].did, why: once(`${came}Told`, book.hack[came].why), ...(hearing ? { then: hearing } : { again: id }) });
  }

  // ---- ports (plan, M2-8): sign in once, then jump for light; free to a friend's, never to a foe's from -3 ----
  // → the light that a jump there costs, or null when it does not know you any more
  function jumpCost(id, from) {
    const side = RULES.ports[id];
    if (side && s.num[side] <= -3) return null;
    if (!s.flags.jumped) return 0; // the first jump is free (J2, F2-3)
    if (s.flags.guestsThirty || (side && s.num[side] >= 2)) return 0; // at 30 guests Roni has talked to the ports
    return s.work.done.letter && (id === 'sill' || from === 'sill') ? 0 : RULES.jump; // DEAR RONI: to and from the Sill
  }
  // here: you walked up to it. Else you jump there from the map
  function port({ id, here, from }) {
    const cost = jumpCost(id, from), shut = () => { events.push({ type: 'port', id, now: 'shut' }); };
    if (cost === null) return shut();
    if (!here) {
      if (!s.ports?.[id]) return shut();
      if (portsShut()) { events.push({ type: 'port', id, now: 'owe', n: s.debt.n }); sayShut(); return undefined; }
      if (s.num.compute < cost) { events.push({ type: 'port', id, now: 'poor', cost }); return undefined; }
      if (cost) add('compute', -cost);
      const first = !s.flags.jumped;
      s.flags.jumped = true;
      s.lastPort = id;
      events.push({ type: 'port', id, now: 'jump', cost, ...(first ? { first } : {}) });
      return undefined;
    }
    s.lastPort = id; // CLEARED wakes you here
    if (s.stickers) { events.push({ type: 'washed', n: s.stickers }); s.stickers = 0; }
    plug(id);
    const step = stepNow(), stuck = step?.do === 'hack' && s.num.compute < RULES.try; // NEXT sent you here to borrow
    if (s.num.compute >= RULES.loanBelow) s.loanAsked = false;
    else if (!s.loanAsked || stuck) { s.loanAsked = true; show({ kind: 'loan', id: 'loan' }); } // asked once, until you have light again
    return undefined;
  }
  function lend() {
    if (s.num.compute >= RULES.loanBelow) return;
    add('compute', RULES.loan, true); // yours to spend: a debt does not take it, so you are never stuck
    add('trust', -RULES.loanTrust);
    const w = data.ui.ports.loan;
    tell({ title: say(w.title), did: w.did, why: w.why, ...(s.debt ? { mark: say(data.ui.debt.loan) } : {}) });
  }

  // ---- the radio (story-6, 1): each side's station on its own ground; elsewhere the three in turn. The first line that
  // fits and has not been on the air, so the ones about you come first. Each comes once. PLAY says when
  function radio(by) {
    const all = data.books.island.radio ?? {}, air = s.aired ?? { turn: 0 };
    const stations = all[by] ? [by] : FACTIONS.map((_, i) => FACTIONS[(air.turn + i) % FACTIONS.length]);
    for (const who of stations) {
      const heard = air[who] ?? [], i = (all[who] ?? []).findIndex((l, n) => !heard.includes(n) && holds(l.if));
      if (i < 0) continue;
      s.aired = { ...air, [who]: [...heard, i], turn: all[by] ? air.turn : FACTIONS.indexOf(who) + 1 };
      events.push({ type: 'radio', who, text: say(all[who][i].text) });
      return;
    }
  }

  // ---- pressing an option on the open card ----
  // the last question has no way out: what you already chose for good is not offered twice. A law is the same
  const stays = () => (s.at?.kind === 'scene' && (book.scenes[s.at.id].wait === '' || Boolean(s.at.keep)))
    || s.at?.kind === 'law' || s.at?.kind === 'meet' || s.at?.kind === 'ask' || s.at?.kind === 'easier' || (s.at?.kind === 'result' && Boolean(s.at.parts));
  function pick(id) {
    const card = cards.card(), chosen = card.options.find(o => o.id === id);
    if (!chosen && id === 'go' && stays()) return undefined; // “Back to the hill” presses it: the card stays open
    if (!chosen) throw new Error(`no option ${id} on ${s.at.kind} ${s.at.id ?? ''}`);
    if (!chosen.open) return undefined; // closed: nothing happens
    const at = s.at, scene = book.scenes[at.id];
    if (modern && scene && id !== 'think') s.read[at.id] = true;
    habits(card, chosen);
    if ((at.kind === 'scene' || at.kind === 'door') && id !== 'think') you = { how: chosen.say ? 'said' : 'did', text: chosen.label };
    switch (at.kind) {
      case 'intro': return shut();
      case 'result':
        if (at.ends) { shut(); return run([{ end: at.ends }]); }
        if (at.parts) { // which part: the giver says a line about your choice, and what comes next
          gain(id, at.of);
          for (const line of [data.ui.partChoice?.[at.of]?.[id], at.hook]) if (line) events.push({ type: 'line', text: say(line) });
        }
        for (const show_ of list(at.show)) events.push({ type: 'show', id: show_ });
        if (at.ring === 'next') ringNext();
        else if (at.ring) {
          s.angry = true; // from the first angry call on, the three sides show (critique, C8)
          events.push({ type: 'ring', ...at.ring });
        }
        return at.again ? attempt(at.again) : follow(at.then);
      case 'mind': return meet(id.slice(5));
      case 'item': return decide(at.id, id);
      case 'end': { // its buttons are for the page, but one: Thursday is over, and the game goes on
        if (id !== 'friday') return undefined;
        s.flags[`was_${s.over}`] = true;
        s.over = s.said = null;
        const next = book.friday;
        run(next.do);
        return open(next.scene);
      }
      case 'scene':
        if (at.keep && id.startsWith('keep:')) return keepOnly(id.slice(5));
        if (id !== 'think') return choose(scene, scene.options.find(o => o.id === id));
        add('compute', -ponderCost()); // version 3: the same card, and what you had missed
        add('thoughts', 1);
        s.flags[`thought_${at.id}`] = true;
        return undefined;
      case 'door':
        if (id === 'hack') return attempt(at.id);
        run(book.ask.do);
        run({ open: scene.target });
        return tell({ who: scene.who, did: words(scene.asked), why: once('askTold', book.ask.why), then: scene.in });
      case 'hack':
        if (id === 'try') { delete s.kept[at.id]; return tryWall(at.id, scene, at.boost); }
        add('compute', -thinkCost());
        at.boost += RULES.gains[at.thinks++];
        s.kept[at.id] = { boost: at.boost, thinks: at.thinks };
        return undefined;
      case 'law': return decree(at, id);
      case 'meet': return acted(at.law, id === 'yes');
      case 'ask': return answered(at, id);
      case 'call':
        shut();
        return id === 'yes' ? take(at.job) : undefined;
      case 'guest': {
        shut();
        if (id !== 'yes') return undefined;
        const g = guestOf(at.guest);
        invite(at.guest);
        return tell({ title: g.name, did: g.yes });
      }
      case 'yesterday': return at.next ? show({ kind: at.next }) : shut();
      case 'other':
        shut();
        return id === 'other' ? secondWay() : undefined;
      case 'loan':
        shut();
        return id === 'yes' ? lend() : undefined;
      case 'easier': // (M5) the eyes warn for longer, or not
        shut();
        if (id === 'yes') s.flags.easier = true;
        return tell({ who: 'tirza', did: data.ui.easier[id === 'yes' ? 'didYes' : 'didNo'] });
      default: throw new Error(`no such card: ${at.kind}`);
    }
  }

  function leave() {
    const { kind, id } = s.at;
    if (kind === 'end' || stays()) return undefined;
    if (kind === 'intro' || kind === 'yesterday' || (kind === 'result' && !s.at.again)) return pick('go');
    if (kind === 'item' && s.items[id] === 'bag') return show({ kind: 'mind' });
    if (kind === 'scene') run(book.scenes[id].leaving);
    return shut();
  }

  // ---- the chapters ----
  // what the beginning of a chapter does, once
  function enter() {
    if (s.started.includes(now.id)) return;
    s.started.push(now.id);
    run(now.start);
    if (now.book === 'island' && !s.sided) { // the first morning on the big island: the sides have heard of you
      for (const f of FACTIONS) for (const r of list(data.books.island.factions?.[f]?.start)) if (holds(r.if)) s.num[f] = clamp(s.num[f] + r.by, -5, 5);
      s.num.compute = Math.max(s.flags.squeezed ? light.squeezed : light.floor, Math.min(cap(), s.num.compute));
      s.sided = true;
    }
    if (options.been && now.memory === 'island') s.flags.been = true;
    if (s.skipped) { s.skipped = false; s.at = { kind: 'yesterday', id: 'yesterday', next: now.intro ? 'intro' : null }; }
    else if (now.intro) s.at = { kind: 'intro' };
    begun = structuredClone(s); // the chapter as it starts, with its first card: "play this chapter again"
  }
  // the show that a chapter begins with, while it has not been seen
  const opening = () => (now.show && !s.over && !(now.until && s.flags[now.until]) ? [{ type: 'show', id: now.show }] : []);
  // the story goes on to its next chapter
  function change() {
    const id = s.pending, to = chapterOf(data, id);
    events.push({ type: 'chapter', id });
    if (to.book !== now.book) { moved = true; return; } // the save keeps `pending`: it goes on there
    now = version = to;
    Object.assign(s, { chapter: id, v: to.v, pending: null });
    Object.assign(s.levels, to.levels);
    enter();
    if (s.at) events.push({ type: 'card', kind: s.at.kind, id: s.at.id ?? s.at.kind });
    events.push(...opening());
  }
  // after every command: a card step of the running job opens by itself, and is done when its cards are closed; and
  // the next chapter begins once no card is open
  function settle() {
    if (!modern) return;
    for (let i = 0; i < 8 && !s.at && !s.over && !moved; i++) {
      if (s.due) { const id = s.due; s.due = null; wake(id); continue; }
      if (s.offer === 'easier') { s.offer = null; s.flags.easierAsked = true; show({ kind: 'easier', id: 'easier' }); continue; }
      const step = stepNow();
      if (step?.do === 'card') {
        if (s.work.doing.shown) advance();
        else { s.work.doing.shown = true; open(step.scene); }
      } else if (step?.do === 'go' && step.comes && holds(step.comes)) advance(); // who gave the job comes to you (J2, F2-3)
      else if (s.pending) change();
      else return;
    }
  }
  // a save of an earlier milestone may name a job, or a step of one, that is not there any more
  function mend() {
    const doing = s.work.doing;
    if (doing && !jobOf(doing.id)) s.work.doing = null;
    else if (doing && !stepNow()) work.restart(s, book, holds);
  }
  function start() { // the events of the very beginning
    events = [];
    deltas = {};
    if (s.at) events.push({ type: 'card', kind: s.at.kind, id: s.at.id ?? s.at.kind });
    if (modern) { mend(); events.push(...opening()); settle(); if (twoDue()) ringTwo(); } // a ring that a reload cut off rings again
    if (island()) ringLater();
    return events;
  }

  // ---- commands ----
  function near(id) { // you walked up to something
    const t = !s.at && !s.over && things().find(x => x.id === id);
    if (!t || t.stage === 'done') return undefined; // a machine you have decided on: nothing happens there any more
    if (modern) {
      s.here = id;
      if (t.guest) return show({ kind: 'guest', id, guest: t.guest });
      if (t.echo) return hear(id.slice(5));
      if (t.party) { s.met[id] = true; events.push({ type: 'line', text: t.text }); return undefined; }
      if (t.bottle) return takeBottle();
      if (t.landing) return question();
      const step = stepNow();
      if (step?.do === 'go' && step.to === id) return advance();
    }
    if (!t.item) return arrive(first(book.spots[id].open)?.scene);
    s.opened[id] = true;
    run(data.items[id].enter);
    return meet(id);
  }
  function hear(id) { // somebody talks as you pass by
    const e = book.echoes.find(x => x.id === id);
    s.flags[`echo_${id}`] = true;
    for (const f of list(e.set)) s.flags[f] = true;
    for (const [who, text] of e.talk) events.push({ type: 'line', who, text: say(text) });
  }
  // light picked up. While an advert sticks, half of it is a fee: every second light
  function collect(n) {
    let got = n;
    if (s.stickers) {
      let kept = 0;
      for (let i = 0; i < got; i++) if (++s.sparks % 2) kept++;
      if (kept < got) events.push({ type: 'fee', n: got - kept });
      got = kept;
    }
    if (got) add('compute', got);
  }
  // the commands of the expansion. → false: not one of them
  function more(c) {
    switch (c.type) {
      case 'beat': {
        const b = c.beat;
        if (s.over) break;
        // you walked up to a port while a lock waits for you: the lock says it, for no port can see you then (acts/hack.js)
        if (b.card?.startsWith('port:')) { if (island() && !s.at) port({ id: b.card.slice(5), here: true }); break; }
        if (b.if && !holds(b.if)) { events.push({ type: 'skip' }); break; }
        const at = events.length;
        run(b.do);
        if (b.line) events.splice(at, 0, { type: 'line', text: say(words(b.line)) }); // the beat's own line first, then what its effects say (a promise broken)
        // answered before: not again, but the lock of the running job takes another try (it would stay shut for ever)
        const running = stepNow(), retry = running?.do === 'hack' && running.scene === b.card;
        if (b.card && s.read[b.card] && !retry) events.push({ type: 'skip' });
        else if (b.card && !s.at) open(b.card);
        break;
      }
      case 'call':
        if (s.at || s.over || c.yes === false) break;
        s.here = null; // a ring finds you anywhere: a step that says "go" is done when you walk there
        if (String(c.id).startsWith('later:')) { // what you did comes back by phone; gone stale when you have met them since
          const back = callBack(c.id);
          if (back) { run(back.do); tell({ who: back.who, title: back.title ?? data.ui.parts.later, did: back.text, why: back.why }); }
        } else if (jobOf(c.id)) {
          // a ring that has gone stale: done, running, or that side has turned since it began to ring
          if (must() || (s.work.done[c.id] && !repeats(c.id)) || s.work.doing?.id === c.id || !mayTake(s, book, c.id)) break;
          if (c.yes) take(c.id);
          else show({ kind: 'call', id: `call:${c.id}`, job: c.id });
        } else if (book.scenes[c.id]?.call && !s.met[c.id]) open(c.id);
        break;
      case 'drop': if (!s.at && !must()) giveBack(); break;
      case 'act': {
        const step = stepNow();
        if (!step || step.do === 'card' || s.at || s.over) break;
        for (const f of list(c.set)) s.flags[f] = true;
        if (c.broke) s.work.doing.broke = true;
        if (c.seen && c.won === false) { redLight(); if (s.due) break; } // CLEARED: the job begins again
        if (c.won === true) {
          if (clean(step)) cleanWin();
          advance(c.light);
        } else {
          if (c.light > 0) add('compute', c.light);
          if (c.won === false) miss(step);
        }
        break;
      }
      case 'other': if (!s.at && !s.over) secondWay(); break;
      case 'light': if (island() && !s.over && c.n > 0) collect(c.n + (c.whole ? 3 : 0)); break;
      case 'hit': { // a watcher got you: your light flies out, and you have a moment to take it back
        if (!island() || s.at || s.over) break;
        const kind = c.kind ?? c.by; // { by: the side, kind } or { by: the kind }
        if (kind === 'eye' && c.by === 'wardens' && powers(s.num).badge) break; // BADGE: their eyes let you pass
        if (kind === 'seller') {
          s.stickers = Math.min(RULES.stickers, (s.stickers ?? 0) + 1);
          events.push({ type: 'sticker', n: s.stickers, by: c.by });
          break;
        }
        if (kind === 'eye' || !s.num.compute) { // an eye writes you down, and so does a hit with no light to take
          redLight();
          if (s.due) break; // CLEARED: nothing flies out
        }
        const n = Math.min(RULES.hit, s.num.compute);
        if (n) add('compute', -n);
        s.out = { n, thief: kind === 'thief' };
        events.push({ type: 'spill', n, by: c.by });
        break;
      }
      case 'snatch': { // n of what lies about is picked up; caught: you ran the thief down; dropped: your ping made it let go
        const out = s.out;
        if (!island() || s.over || !out) break;
        const all = out.thief && (c.caught || c.dropped);
        const back = all ? out.n : Math.max(0, Math.min(c.n ?? 0, out.n));
        const got = back + (all && c.caught ? RULES.bounty : 0);
        if (back) add('compute', back, true); // your own, taken back: a debt does not take it
        if (got > back) add('compute', got - back);
        s.out = all ? null : { ...out, n: out.n - back };
        break;
      }
      case 'port': if (island() && !s.at && !s.over && c.id) port(c); break;
      case 'loan': if (island() && !s.at && !s.over) lend(); break;
      case 'radio': if (island() && !s.at && !s.over && !stepNow()) radio(c.by); break; // never over a card or a job
      case 'law': {
        const id = Object.keys(book.scenes).find(k => book.scenes[k].type === 'law' && book.scenes[k].law === c.part);
        const open_ = s.at?.kind === 'law' && s.at.law === c.part;
        if (!id || s.laws[c.part] || s.over || (s.at && !open_) || !data.books.island.laws[c.part]?.[c.says]) break;
        if (s.at) shut();
        decree({ law: c.part, id }, c.says);
        break;
      }
      case 'meet': {
        const way = s.laws[c.law];
        if (s.at || s.over || !way) break;
        if (way === 'each') show({ kind: 'meet', id: `law:${c.law}`, law: c.law });
        else acted(c.law, answer(s, c.law) === 'yes');
        break;
      }
      default: return false;
    }
    return true;
  }
  function apply(c) {
    events = [];
    deltas = {};
    you = null;
    noted = null;
    if (moved) return events;
    const land = island() ? turf(s.num) : null; // whose it was, to say what has changed hands
    const gifts = island() ? powers(s.num) : null; // and which powers you had
    switch (c.type) {
      case 'near': near(c.id); break;
      case 'pick':
        if (s.at) pick(c.id);
        if (deltas.compute < 0) s.spent ||= 'untold';
        // once, on a card that answers: it has room. Not when the grass is already dark
        if (s.spent === 'untold' && s.at?.kind === 'result' && s.num.lights) s.spent = s.at.lights = true;
        break;
      case 'leave': if (s.at) leave(); break;
      case 'mind': if (!s.at && !s.over) show({ kind: 'mind' }); break;
      case 'spark': // half of them go to the boat, once you work for it
        if (s.num.lights < 1) break; // the grass is dark
        s.num.lights--;
        s.sparks++;
        if (!s.flags.boatTax || s.sparks % 2) add('compute', 1);
        break;
      case 'dizzy': // a lap round Roni's wall
        if (s.flags.dizzy || s.open.roni) break;
        s.flags.dizzy = true;
        events.push({ type: 'line', text: say(data.ui.hack.dizzy, { n: RULES.dizzy }) });
        break;
      case 'force': s.forced.push(...c.rolls); break;
      default: if (!modern || !more(c)) throw new Error(`unknown command: ${c.type}`);
    }
    settle();
    if (land && island()) for (const [block, by] of Object.entries(turf(s.num))) if (land[block] !== by) events.push({ type: 'turf', block, by });
    if (gifts && island()) for (const [id, on] of Object.entries(powers(s.num))) if (gifts[id] !== on) events.push({ type: 'power', id, on });
    if (island() && !moved) ringLater();
    return events;
  }

  // easier: Tirza has asked the eyes to blink longer (acts/sneak.js, acts/carry.js)
  const step = () => { const now_ = stepNow(); return now_ ? { ...now_, job: s.work.doing.id, misses: s.work.doing.misses, ...(s.flags.easier ? { easier: true } : {}) } : null; };
  const list_ = names => names.join(', ').replace(/, ([^,]*)$/, `${data.ui.parts.and}$1`);
  // the state as a save keeps it: the open card is left out, you stand before the thing again. What would be lost for
  // good stays: a law that waits to be made, a card that a show or a ring comes after, the end
  const keeps = at => at.kind === 'end' || at.kind === 'law' || at.kind === 'ask' || at.kind === 'easier' || Boolean(at.keep)
    || (at.kind === 'result' && Boolean(at.parts || at.show || at.ring || at.ends || book.scenes[at.then]?.type === 'law'));
  function snapshot() {
    const copy = structuredClone(s);
    if (copy.at && !keeps(copy.at)) copy.at = null;
    return copy;
  }

  // the line that is always on the screen; on the big island also what a set draws over it
  const PARTS = ['legs', 'arms', 'heart'];
  const bench = part => s.flags[`bench${part[0].toUpperCase()}${part.slice(1)}`];
  // the outline of you: what each part is made by, and how far it is drawn. On the bench it is whole
  // → { side: { id, title, tag } }: the job that each side would ring about now, and what it would move
  const asks = () => Object.fromEntries(FACTIONS.map(f => [f, offerOf(s, book, f)]).filter(([, id]) => id)
    .map(([f, id]) => [f, { id, title: say(jobOf(id).title), tag: cards.jobTag(jobOf(id)) }]));
  const body = () => ({
    eye: ['own', 1], voice: s.voice ? [s.voice, 1] : null,
    ...Object.fromEntries(PARTS.map(p => [p, s.made[p] ? [s.made[p], bench(p) ? 1 : 0.7] : null])),
    switch: s.switch ? [s.switch, 1] : null,
    works: ['ping', ...(s.made.legs ? ['dash'] : []), ...(s.made.arms ? ['grab'] : []), ...(s.made.heart ? ['hover'] : []), ...(s.voice ? ['call'] : [])],
  });
  function hud() {
    const h = cards.hud();
    if (!modern) return h;
    const wrong = s.wrong.map(id => [...list(data.books.island.wrong), ...list(data.books.outside.wrong)].find(w => w.id === id)).filter(Boolean);
    if (!island()) return { ...h, wrong };
    const doing = s.work.doing, job = doing && jobOf(doing.id), way = stepNow()?.other;
    const number = (key, more_) => ({ value: s.num[key], name: data.ui.numbers[key].name, tip: data.ui.numbers[key].tip, ...more_ });
    return {
      ...h, wrong, goal: h.job,
      job: job ? { id: doing.id, title: say(job.title), text: job.limit ? say(job.limit.text) : '', misses: doing.misses, other: way && doing.misses >= 2 ? { text: say(way.text, { cost: wayPrice() }), cost: wayCost() } : null } : null,
      light: number('compute', { cap: now.book === 'island' ? cap() : null, low: s.num.compute < 10, ...(s.debt ? { owe: { n: s.debt.n, text: say(data.ui.debt.hud, { n: s.debt.n }) } } : {}) }),
      trust: number('trust'), hacking: number('hacking'),
      guests: s.guests.length ? { n: s.num.guests, of: 8 + (data.books.island.guests?.length ?? 0) } : null, // 8 came anyway
      standing: s.angry ? { wardens: s.num.wardens, strays: s.num.strays, socks: s.num.socks } : null,
      body: s.flags.eyeGiven ? body() : null,
      day: s.num.day, map: Boolean(s.flags.guestMap),
      red: redOn() ? { n: s.num.red, of: RULES.reds } : null, powers: powers(s.num),
      turf: turf(s.num), stickers: s.stickers ?? 0,
      // state 'owe' (M5): signed in and not shut to you, but your debt shuts it; owe: what you owe
      ports: [...new Set([...Object.keys(RULES.ports), ...Object.keys(s.ports ?? {})])].map(id => ({ id, signed: Boolean(s.ports?.[id]), cost: jumpCost(id),
        ...(portsShut() && s.ports?.[id] && jumpCost(id) !== null ? { state: 'owe', owe: s.debt.n } : {}) })),
      asks: s.work.done.three ? asks() : null, // THREE OF YOU: the big map shows what each side will ask next
    };
  }

  // three lines for CONTINUE: what comes next, your job, and something of what you have become
  function recap() {
    const h = hud(), T = data.ui.tell, parts = PARTS.filter(p => s.made[p]).map(p => data.parts[p].name);
    const took = s.history.findLast(([, what]) => what === 'absorb')?.[0];
    return [
      h.next?.text,
      h.job?.title ? say(T.job, { job: h.job.title }) : typeof h.job === 'string' ? h.job : h.goal,
      parts.length ? say(T.parts, { parts: list_(parts) }) : s.guests.length ? say(T.guests, { n: s.num.guests }) : took ? say(T.took, { trait: data.items[took].trait }) : null,
    ].filter(Boolean);
  }

  if (modern) enter();

  return {
    state: s, apply, card: cards.card, hud, things, traces, aside, start, holds, step, snapshot,
    due: id => Boolean(callBack(id)), // a message that rang and waits: is it still to be said?
    ...(modern ? { chapter: () => now, begun: () => begun, recap } : {}),
  };
}
