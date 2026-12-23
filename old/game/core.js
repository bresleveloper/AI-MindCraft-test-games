// The rules of the game, and nothing else: no page, no three.js, no clock, no Math.random. All words and story numbers
// come from game/data. Commands go in through apply(), events come out; what to show comes from cards.js.
// `state` is plain data, so a save, a test or another engine needs nothing more.
import { createCards } from './cards.js';
import { draw, hackOdds, shares, testOdds } from './odds.js';
import { list, RULES } from './rules.js';

const NUMBERS = ['compute', 'hacking', 'trust'];

// Seeds next to each other would start with nearly the same luck, so the seed is stirred first.
function stir(n) {
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return (n ^ (n >>> 16)) >>> 0;
}

export function createGame(data, { v = 1, name = 'Nobody', seed = 1 } = {}) {
  const version = data.versions[v], book = data[version.scenes]; // versions 1 and 2 share scenes.json, 3 has climb.json
  const s = {
    v, name, seed: stir(seed),
    forced: [],              // luck for tests, used up before the generator
    num: { ...version.numbers, kind: 0, thoughts: 0 }, // version 3 counts how often you were kind, and how often you stopped to think
    levels: { ...version.levels },
    items: Object.fromEntries(Object.keys(data.items).filter(id => data.items[id].v.includes(v)).map(id => [id, 'world'])), // world, bag, mind or gone
    opened: {}, flags: {}, rules: [], tools: [], open: {},
    history: [],             // [item, 'absorb' or 'reject'], in order
    marks: [],               // version 3: what you did inside each machine
    chores: 0, tries: 0, sparks: 0,
    heard: {},               // lock → misses there that nobody noticed, since the last one that somebody did
    at: { kind: 'intro' },   // the open card, or null while you walk
    over: null,              // the ending
    last: null, answer: null, tally: {}, // version 2: the last question, what came out, and how often
    said: null,              // your last words, when you did not press them yourself
    kept: {},                // scene → what you paid to think there: walking away does not lose it
  };
  let events = [], deltas = {};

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
    can: x => CONDITIONS.reach(x) || (s.num.hacking >= s.levels[x] / 2 && !s.rules.includes('noHack')), // some way in
    stuck: x => {                                                             // version 3: no way into the next door. A number: and no more trust than that is missing
      const id = cards.nextDoor();
      return Boolean(id) && !s.open[id] && !CONDITIONS.can(id) && (x === true || s.levels[id] - s.num.trust <= x);
    },
    min: x => Object.entries(x).every(([k, n]) => s.num[k] >= n),
    max: x => Object.entries(x).every(([k, n]) => s.num[k] <= n),
    said: x => every(x, id => s.tally[id]),                                   // version 2: this answer has come out before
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
  function run(effects, here) {
    for (const e of list(effects)) {
      if (s.over || !holds(e.if)) continue;
      for (const [k, by] of Object.entries(e.add ?? {})) add(k, by);
      if (e.half) add(e.half, -Math.ceil(s.num[e.half] / 2));
      if (e.pct) for (const k of NUMBERS) add(k, -Math.ceil((s.num[k] * -e.pct) / 100)); // a loss is never nothing
      for (const [id, by] of Object.entries(e.level ?? {})) harden(id, by);
      if (e.levelHere) harden(here, e.levelHere);
      for (const f of list(e.set)) s.flags[f] = true;
      if (e.tool && !s.tools.includes(e.tool)) { s.tools.push(e.tool); events.push({ type: 'tool', id: e.tool }); }
      if (e.open) { s.open[e.open] = true; events.push({ type: 'open', id: e.open }); }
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
  function drawn(kind, rows) { // version 2: the answer that comes out
    const id = roll(kind, rows);
    return rows.find(r => r.id === id).option;
  }

  // ---- chances ----
  const levelOf = id => (id in s.levels ? Math.max(5, s.levels[id] - (id === 'roni' && s.flags.dizzy ? RULES.dizzy : 0)) : null);
  const thinkCost = () => (s.items.pause === 'mind' ? RULES.think / 2 : RULES.think);
  function chances(scene, boost = 0) {
    const tester = { mind: RULES.tester, bag: Math.floor(RULES.tester / 2) }[s.items.whitehat] ?? 0;
    const skill = s.num.hacking + boost + (scene.polite ? tester : 0), wall = levelOf(scene.target);
    const quiet = Math.max(0, 25 - RULES.listen * (s.heard[scene.target] ?? 0));
    return { skill, wall, quiet, ...(scene.polite ? testOdds(skill, wall) : hackOdds(skill, wall, quiet)) };
  }
  // version 2: how likely each answer is, and what makes it so. A rule or a missing skill is a flat 0.
  function answers(id, { temp = 'normal', thought = false } = {}) {
    const rows = book.scenes[id].options.filter(o => o.odds && holds(o.if)).map(o => {
      const shut = first(o.closed), why = [];
      let weight = 0;
      for (const x of o.odds) {
        if (typeof x === 'number') weight += x;
        else if (holds(x.if)) { weight += x.add; why.push({ text: x.why, by: Math.sign(x.add) }); }
      }
      if (thought && o.careful) { weight += RULES.careful; why.push({ text: data.ui.odds.thought, by: 1 }); }
      return { id: o.id, option: o, weight: shut ? 0 : Math.max(2, weight), why, never: shut ? shut.maynot ?? shut.cant : null };
    });
    const p = shares(rows.map(r => r.weight), RULES.temperature[temp]);
    return rows.map((r, i) => ({ ...r, p: p[i] }));
  }

  // ---- what is out there: things to draw and to walk up to ----
  function things() {
    const out = [];
    for (const [id, where] of Object.entries(s.items)) {
      const i = data.items[id];
      if (where === 'world' && holds(i.show)) out.push({ id, item: true, at: i.at, y: i.y ?? null, r: 2.4, shape: i.shape, tint: i.tint, label: i.label, level: null });
    }
    for (const [id, p] of Object.entries(book.spots)) {
      if (!holds(p.if)) continue;
      out.push({
        id, item: false, at: p.at, y: p.y ?? null, r: p.r, prop: p.prop ?? null, label: p.label ?? null,
        level: p.prop ? levelOf(id) : null, stage: s.flags[`did_${id}`] ? 'done' : s.open[id] ? 'open' : 'shut',
      });
    }
    return out;
  }
  const placeOf = id => data.items[id]?.at ?? book.spots[id]?.at ?? null;

  const cards = createCards(data, s, { book, holds, first, levelOf, thinkCost, chances, answers, placeOf });
  const { say } = cards;

  // ---- opening and closing cards ----
  function show(at) {
    s.at = at;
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
    // version 2 draws the answer, unless only one can come out: a sure thing is no draw
    const drawing = s.v === 2 && scene.asks && answers(id).filter(r => r.p).length > 1;
    const kind = scene.type ?? (drawing ? 'odds' : 'scene');
    const at = {
      kind, id, lead, said, deltas,
      ...(kind === 'hack' ? { boost: 0, thinks: 0, ...s.kept[id] } : {}),
      ...(kind === 'odds' ? { temp: 'normal', thought: false, ...s.kept[id] } : {}),
    };
    if (kind === 'door' && !scene.own && straightOn(at, scene)) return;
    show(at);
  }
  // Version 3: a door with one way in does not ask which way. Only the first one that lets you in explains both.
  function straightOn(at, scene) {
    s.at = at;
    const ways = cards.card().options.filter(o => o.open).map(o => o.id), text = data.ui.door;
    if (ways.length !== 1 || (ways[0] === 'ask' && !(s.flags.askTold && scene.in))) return false;
    const lead = [...at.lead, ...cards.lines(scene.body)], why = say(ways[0] === 'hack' ? text.onlyHack : text.onlyAsk, { needs: s.levels[scene.target] });
    if (ways[0] === 'hack') attempt(at.id, [...lead, why]);
    else {
      run([book.ask.do, { open: scene.target }]);
      open(scene.in, null, [...lead, `${why} ${words(scene.asked)}`]);
    }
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
    return tell({ who: back.who, title: data.ui.parts.later, did: back.text, why: back.why, then: id });
  }
  const words = text => cards.lines(text).join(' '); // a text, or a list of texts with conditions
  const attempt = (id, lead = []) => show({ kind: 'hack', id, lead, said: null, deltas: {}, boost: 0, thinks: 0, ...s.kept[id] });

  // What just happened: a card that waits until you go on, to what comes next or back to walking.
  function tell({ who = null, title = '', did, round = null, mark = null, why = null, then = null, again = null, said = null }) {
    show({ kind: 'result', who, title, did: say(did), round, mark, why, then, again, said, deltas });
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
    // the first time it is said where to see what you have become, and the very first time what the marks round you are
    const fills = what !== 'reject' || item.rule, marks = data.ui.item.marks;
    const told = what === 'reject' && !item.rule?.blocks ? marks.rejectOpen : marks[what];
    const mark = fills ? once(`${what}Told`, say(told, { trait: what === 'absorb' ? item.trait : item.rule?.trait, blocks: item.rule?.blocks })) : null;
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
    s.answer = o.id;
    if ('chore' in o) { // one of the two ways to do Moti's job. The same card comes back with the next one
      const way = cards.job().ways[o.chore];
      const door = scene.vouch?.reach === 'next' ? cards.nextDoor() : scene.vouch?.reach; // who has not let you in yet
      const short = door && !s.open[door] && !CONDITIONS.reach(door);
      add('compute', -RULES.jobs.cost);
      add('trust', way.liked ? RULES.jobs.liked : RULES.jobs.other);
      s.chores++;
      const mark = short && CONDITIONS.reach(door) ? say(scene.vouch.text, { Door: book.names?.[door] }) : null;
      return tell({ who: scene.who, did: way.did, mark, why: once('choreTold', data.ui.chores.why), then: s.at.id });
    }
    if (o.cost) add('compute', -o.cost);
    if (o.mark) s.marks.push(o.mark);
    run(o.do, scene.target);
    if (s.over) { s.said = said; return undefined; }
    return o.did ? tell({ who: scene.who, did: o.did, why: o.why, then: o.goto, said }) : follow(o.goto, said);
  }

  // ---- a try at a wall ----
  function tryWall(id, scene, boost) {
    if (!s.rules.includes('noThink')) add('compute', -RULES.try);
    s.tries++;
    const c = chances(scene, boost), door = scene.type === 'door';
    const how = roll('hack', (scene.polite ? ['win', 'hold'] : ['win', 'unseen', 'seen']).map(k => ({ id: k, p: c[k] })));
    s.flags.dizzy = false;
    if (how === 'unseen') s.heard[scene.target] = (s.heard[scene.target] ?? 0) + 1;
    if (how === 'seen') s.heard[scene.target] = 0;
    if (!door) { // the story's wall: a try nobody noticed can be repeated at once, being seen sends you away
      run(scene[how].do, scene.target);
      return tell({ who: scene.who, did: scene[how].did, why: scene[how].why, then: scene[how].goto, again: how === 'unseen' ? id : null });
    }
    if (how === 'win') {
      run({ add: { hacking: scene.learn }, open: scene.target });
      return tell({ who: scene.who, did: scene.won, why: once('wonTold', book.hack.why), then: scene.in });
    }
    run(book.hack[how].do, scene.target);
    return tell({ who: scene.who, did: book.hack[how].did, why: once(`${how}Told`, book.hack[how].why), again: id });
  }

  // ---- pressing an option on the open card ----
  function pick(id) {
    const chosen = cards.card().options.find(o => o.id === id);
    if (!chosen) throw new Error(`no option ${id} on ${s.at.kind} ${s.at.id ?? ''}`);
    if (!chosen.open) return undefined; // closed: nothing happens
    const at = s.at, scene = book.scenes[at.id];
    switch (at.kind) {
      case 'intro': return shut();
      case 'result': return at.again ? attempt(at.again) : follow(at.then);
      case 'mind': return meet(id.slice(5));
      case 'item': return decide(at.id, id);
      case 'end': return askAgain();
      case 'quit': return back();
      case 'scene':
        if (id !== 'think') return choose(scene, scene.options.find(o => o.id === id));
        add('thoughts', 1); // version 3: the same card, and what you had missed
        s.flags[`thought_${at.id}`] = true;
        at.lead = [];
        at.deltas = {};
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
      case 'odds': {
        if (id in RULES.temperature) { at.temp = id; return undefined; }
        if (id === 'think') { add('compute', -thinkCost()); at.thought = true; s.kept[at.id] = { thought: true }; return undefined; }
        delete s.kept[at.id];
        const out = drawn('odds', answers(at.id, at));
        s.last = { id: at.id, temp: at.temp, thought: at.thought };
        if (!scene.plain) s.flags.pushed = true;
        return choose(scene, out, out.say ? cards.spoken(out) : null);
      }
      default: throw new Error(`no such card: ${at.kind}`);
    }
  }
  // version 2, after the end: the same agent, the same question
  function askAgain() {
    if (!Object.keys(s.tally).length) s.tally[s.answer] = 1;
    const out = drawn('again', answers(s.last.id, s.last)), flags = o => list(o.do).flatMap(e => list(e.set));
    for (const f of book.scenes[s.last.id].options.flatMap(flags)) s.flags[f] = false; // the story has to fit the new answer
    for (const f of flags(out)) s.flags[f] = true;
    s.answer = out.id;
    s.tally[out.id] = (s.tally[out.id] ?? 0) + 1;
    s.over = list(out.do).find(e => e.end).end;
    show({ kind: 'end' });
  }

  const back = () => { s.at = s.at.from; return s.at ? events.push({ type: 'card', kind: s.at.kind, id: s.at.id ?? s.at.kind }) : shut(); };

  function leave() {
    const { kind, id } = s.at;
    if (kind === 'end') return undefined;
    if (kind === 'quit') return back();
    if (kind === 'intro' || (kind === 'result' && !s.at.again)) return pick('go');
    if (kind === 'item' && s.items[id] === 'bag') return show({ kind: 'mind' });
    if (kind === 'scene' || kind === 'odds') run(book.scenes[id].leaving);
    return shut();
  }

  // ---- commands ----
  function apply(c) {
    events = [];
    deltas = {};
    switch (c.type) {
      case 'near': { // you walked up to something
        const t = !s.at && !s.over && things().find(x => x.id === c.id);
        if (!t) break;
        if (!t.item) { arrive(first(book.spots[c.id].open)?.scene); break; }
        s.opened[c.id] = true;
        run(data.items[c.id].enter);
        meet(c.id);
        break;
      }
      case 'pick': if (s.at) pick(c.id); break;
      case 'leave': if (s.at) leave(); break;
      case 'mind': if (!s.at && !s.over) show({ kind: 'mind' }); break;
      case 'spark': // half of them go to the boat, once you work for it
        s.sparks++;
        if (!s.flags.boatTax || s.sparks % 2) add('compute', 1);
        break;
      case 'dizzy': // a lap round Roni's wall
        if (s.flags.dizzy || s.open.roni) break;
        s.flags.dizzy = true;
        events.push({ type: 'line', text: say(data.ui.hack.dizzy, { n: RULES.dizzy }) });
        break;
      case 'quit': // the V key. Nothing is saved, so it asks first
        if (s.over || s.at?.kind === 'quit') break;
        show({ kind: 'quit', from: s.at });
        break;
      case 'force': s.forced.push(...c.rolls); break;
      default: throw new Error(`unknown command: ${c.type}`);
    }
    return events;
  }

  return { state: s, apply, card: cards.card, hud: cards.hud, things };
}
