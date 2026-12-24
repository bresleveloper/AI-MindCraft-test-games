// The rules of the game, and nothing else: no page, no three.js, no clock, no Math.random. All words and story numbers
// come from game/data. Commands go in through apply(), events come out; what to show comes from cards.js.
// `state` is plain data, so a save, a test or another engine needs nothing more.
import { createCards } from './cards.js';
import { draw, hackOdds, testOdds } from './odds.js';
import { HABITS, list, RULES } from './rules.js';

const NUMBERS = ['compute', 'hacking', 'trust'];

// Seeds next to each other would start with nearly the same luck, so the seed is stirred first.
function stir(n) {
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return (n ^ (n >>> 16)) >>> 0;
}

export function createGame(data, { v = 1, name = 'Nobody', seed = 1, night = 0, note = null } = {}) {
  const version = data.versions[v], book = data[version.scenes]; // version 1 plays scenes.json, version 3 climb.json
  const jobs = { ...RULES.jobs, ...version.jobs };              // what a small job costs and earns: the climb pays more
  const s = {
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
  let events = [], deltas = {}, you = null; // you: what the press in hand said or did, for the card that answers it

  // ---- conditions: every key must hold ----
  const every = (x, f) => list(x).every(f);
  const CONDITIONS = {
    v: x => s.v === x,
    mind: x => every(x, id => s.items[id] === 'mind'),
    bag: x => every(x, id => s.items[id] === 'bag'),
    has: x => every(x, id => s.items[id] === 'mind' || s.items[id] === 'bag'),
    gone: x => every(x, id => s.items[id] === 'gone'),
    opened: x => every(x, id => s.opened[id]),
    flag: x => every(x, id => s.flags[id]),
    rule: x => every(x, id => s.rules.includes(id)),
    open: x => every(x, id => s.open[id]),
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
    min: x => Object.entries(x).every(([k, n]) => s.num[k] >= n),
    max: x => Object.entries(x).every(([k, n]) => s.num[k] <= n),
    not: x => !holds(x),
    any: x => x.some(holds),
  };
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
    || Object.entries(s.items).some(([id, where]) => (where === 'world' || where === 'bag') && data.items[id].rule?.id === 'noThink');

  // Version 3: can your hacking still reach half of this lock? What counts: the books you have not decided about, what a
  // machine you have not decided can teach you or take off the lock, and any other lock that you can still try, because
  // every miss there that nobody notices teaches you more. So "not yet" is never said of what can no longer come
  const sum = (effects, part) => list(effects).reduce((n, e) => n + (holds(e.if) ? part(e) ?? 0 : 0), 0);
  const hacking = effects => sum(effects, e => e.add?.hacking);
  function learnable(door) {
    if (!door || s.rules.includes('noHack') || !tryYet()) return false;
    let books = 0;
    for (const [id, where] of Object.entries(s.items)) {
      const item = data.items[id];
      if ((where !== 'world' && where !== 'bag') || cards.ruled(id)) continue;
      books += Math.max(0, hacking(item.absorb.do) - (where === 'bag' ? hacking(item.bag.do) : 0));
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
    for (const [id, where] of Object.entries(s.items)) {
      const item = data.items[id];
      if (where !== 'world' && where !== 'bag') continue;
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
  function add(key, by) {
    const was = s.num[key];
    s.num[key] = Math.max(0, was + by);
    const change = s.num[key] - was;
    if (!change || !NUMBERS.includes(key)) return;
    deltas[key] = (deltas[key] ?? 0) + change;
    events.push({ type: 'number', key, by: change });
  }
  function harden(id, by) {
    const now = Math.max(5, Math.min(version.levels[id] + RULES.harder, s.levels[id] + by)), change = now - s.levels[id];
    s.levels[id] = now;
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
      if (e.end) { s.over = e.end; s.at = { kind: 'end' }; events.push({ type: 'end', id: e.end }); }
    }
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
    for (const [id, where] of Object.entries(s.items)) {
      const i = data.items[id];
      if (where === 'world' && holds(i.show)) out.push({ id, item: true, at: i.at, y: i.y ?? null, r: 2.4, shape: i.shape, tint: i.tint, label: i.label, level: null, how: null, can: false });
    }
    for (const [id, p] of Object.entries(book.spots)) {
      if (!holds(p.if)) continue;
      const door = p.door ?? id; // the inside of Roni's computer lies behind another door's name
      const stage = s.flags[p.done] ? 'done' : s.open[door] || (p.done && !(door in s.levels)) ? 'open' : 'shut'; // done: decided, and nothing is left to do there. A place without a lock is open from the start
      out.push({
        id, item: false, at: p.at, y: p.y ?? null, r: p.r, prop: p.prop ?? null,
        label: p.label && stage !== 'shut' ? say(data.ui.stage[stage], { label: p.label }) : p.label ?? null,
        level: p.prop && !s.open[door] ? levelOf(id) : null, stage,
        how: s.how[door] ?? null, can: Boolean(book.doors?.includes(id)) && !s.open[id] && CONDITIONS.can(id), // can: some way in
        still: Boolean(p.still) && holds(p.still), // it lies there and does not move any more: asleep, or switched off
      });
    }
    return out;
  }
  const placeOf = id => data.items[id]?.at ?? book.spots[id]?.at ?? null;

  const cards = createCards(data, s, { book, holds, first, levelOf, thinkCost, ponderCost, chances, placeOf, learnable, affords, jobs });
  const { say } = cards;

  // ---- your agent, about you ----
  // where you threw something out, or your rule did, the island keeps the mark
  const traces = () => Object.entries(s.items).filter(([, where]) => where === 'gone')
    .map(([id]) => ({ id, at: data.items[id].at, y: data.items[id].y ?? null, text: say(data.ui.trace, { name: s.name }) }));

  // the next thing it says to you, or null. It counts as said. still: you are standing still
  function aside({ still = false } = {}) {
    if (s.over || s.at) return null; // never over a choice
    let line = s.remark;             // what it noticed about you comes first
    s.remark = null;
    line ??= data.self.asides.find(a => !s.spoke.includes(a.id) && (still || !a.still)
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
  function open(id, said = null, before = []) {
    const scene = book.scenes[id];
    if (!scene) throw new Error(`no such scene: ${id}`);
    if (scene.type === 'line') { // a caption, not a card
      s.at = null;
      events.push({ type: 'line', text: say(scene.text) });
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
    const { type, who } = book.scenes[id] ?? {}, back = first(list(book.later).filter(b => type === 'door' || b.who === who));
    if (!back) return follow(id);
    run(back.do);
    // away from their own screen, what they say is a message. Roni is at home behind her wall and her bell
    const away = type === 'door' && !(back.who === 'roni' && (who === 'wall' || who === 'bell'));
    return tell({ who: back.who, away, title: data.ui.parts.later, did: back.text, why: back.why, then: id });
  }
  const words = text => cards.lines(text).join(' '); // a text, or a list of texts with conditions
  const attempt = id => show({ kind: 'hack', id, lead: [], said: null, deltas: {}, boost: 0, thinks: 0, ...s.kept[id] });

  // What just happened: a card that waits until you go on, to what comes next or back to walking.
  function tell({ who = null, away = false, title = '', did, round = null, mark = null, why = null, then = null, again = null, said = null }) {
    show({ kind: 'result', who, away, title, did: say(did), round, mark, why, then, again, said, deltas });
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
    if (o.cost) add('compute', -o.cost);
    if (o.mark) s.marks.push(o.mark);
    run(o.do, scene.target);
    if (s.over) { s.said = said; return undefined; }
    const next = o.goto ?? scene.after; // inside a machine what comes after is its last line, said once
    return o.did ? tell({ who: scene.who, did: words(o.did), why: o.why, then: next, said }) : follow(next, said);
  }

  // ---- a try at a wall ----
  function tryWall(id, scene, boost) {
    if (!s.rules.includes('noThink')) add('compute', -RULES.try);
    s.tries++;
    if (!scene.polite) s.risked = true;
    const c = chances(scene, boost), door = scene.type === 'door';
    const came = roll('hack', (scene.polite ? ['win', 'hold'] : ['win', 'unseen', 'seen']).map(k => ({ id: k, p: c[k] })));
    s.flags.dizzy = Boolean(s.flags.dizzy) && scene.target !== 'roni'; // her eye comes round when her own wall is tried
    if (came === 'unseen') s.heard[scene.target] = (s.heard[scene.target] ?? 0) + 1;
    if (came === 'seen') { s.heard[scene.target] = 0; s.num.seen++; }
    const hearing = came === 'seen' && s.num.seen >= RULES.seen && book.scenes.hearing ? 'hearing' : null; // once too often
    if (!door) { // the story's wall: a try nobody noticed can be repeated at once, being seen sends you away
      run(scene[came].do, scene.target, 'hack');
      return tell({ who: scene.who, did: scene[came].did, why: scene[came].why, then: hearing ?? scene[came].goto, again: came === 'unseen' ? id : null });
    }
    if (came === 'win') {
      run({ add: { hacking: scene.learn }, open: scene.target }, scene.target, 'hack');
      return tell({ who: scene.who, did: scene.won, why: once('wonTold', book.hack.why), then: scene.in });
    }
    run(book.hack[came].do, scene.target);
    return tell({ who: scene.who, did: book.hack[came].did, why: once(`${came}Told`, book.hack[came].why), ...(hearing ? { then: hearing } : { again: id }) });
  }

  // ---- pressing an option on the open card ----
  // the last question has no way out: what you already chose for good is not offered twice
  const stays = () => s.at?.kind === 'scene' && book.scenes[s.at.id].wait === '';
  function pick(id) {
    const card = cards.card(), chosen = card.options.find(o => o.id === id);
    if (!chosen && id === 'go' && stays()) return undefined; // “Back to the hill” presses it: the card stays open
    if (!chosen) throw new Error(`no option ${id} on ${s.at.kind} ${s.at.id ?? ''}`);
    if (!chosen.open) return undefined; // closed: nothing happens
    const at = s.at, scene = book.scenes[at.id];
    habits(card, chosen);
    if ((at.kind === 'scene' || at.kind === 'door') && id !== 'think') you = { how: chosen.say ? 'said' : 'did', text: chosen.label };
    switch (at.kind) {
      case 'intro': return shut();
      case 'result': return at.again ? attempt(at.again) : follow(at.then);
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
      default: throw new Error(`no such card: ${at.kind}`);
    }
  }

  function leave() {
    const { kind, id } = s.at;
    if (kind === 'end' || stays()) return undefined;
    if (kind === 'intro' || (kind === 'result' && !s.at.again)) return pick('go');
    if (kind === 'item' && s.items[id] === 'bag') return show({ kind: 'mind' });
    if (kind === 'scene') run(book.scenes[id].leaving);
    return shut();
  }

  // ---- commands ----
  function apply(c) {
    events = [];
    deltas = {};
    you = null;
    switch (c.type) {
      case 'near': { // you walked up to something
        const t = !s.at && !s.over && things().find(x => x.id === c.id);
        if (!t || t.stage === 'done') break; // a machine you have decided on: nothing happens there any more
        if (!t.item) { arrive(first(book.spots[c.id].open)?.scene); break; }
        s.opened[c.id] = true;
        run(data.items[c.id].enter);
        meet(c.id);
        break;
      }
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
      default: throw new Error(`unknown command: ${c.type}`);
    }
    return events;
  }

  return { state: s, apply, card: cards.card, hud: cards.hud, things, traces, aside };
}
