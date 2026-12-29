// THE TELLER (docs/visual-comm/plan-b.md, 3.5 and 3.6): the game's own end of the link. The progress code tells it what has
// come. It decides when a card, a line, the needle and an end card come and which presses count, and tells that as states
// and moments; how any of it looks is the set's. It never touches a page, and its clock is handed in.
//
//   const ui = createTeller(link.game, data, hands, { now(), later(fn, ms) → handle, stop(handle) });
//   hands: pick(id) leave() again() page(to) closed(option) name(), and where there is something to say:
//     hear: [kinds] · chapter · calm · seen() → [ending ids] · about(card) → ref · ref(who) → ref · goOn() → taken
//   found() takes { ref, text, tint }: where the circle is on the screen is the set's to know
//
// For whoever builds a set, beyond the contract: cover.boxes are [x, y, w, h] in px; the name of an aside is its label,
// lilac for a rule of your own; a card is told again when `ready` or `thinking` turns, with nothing else changed, and must
// not be drawn anew for that. Send every number or Enter as pick { id, by: 'key' }, in a card's first moment too: the
// teller refuses the early ones, and its keys-rested rule has to see them all (guard.js).
import { PICTURES } from './evening.js';
import { createFinish } from './finish.js';
import { createGuard, END_READY, READY, readyAfter, THOUGHT } from './guard.js';
import { onMap } from './mapmarks.js';
import { createMouth, fill } from './mouth.js';
import { createNeedle } from './needle.js';

// the same card with something new in it (a thought, the odds after thinking harder), or another one?
const identity = m => JSON.stringify([m.kind, m.id, m.title, m.body, m.end]);
const ids = m => m.options.map(o => o.id).join();
// where the marker starts: what your habit would choose, else the first open answer that is not for ever; with all
// closed, the first that was not done
const firstMark = c => c.habit ?? c.options.find(o => o.open && !o.seal)?.id ?? (c.options.some(o => o.open) ? null : c.options.find(o => o.shut.how !== 'done')?.id) ?? null;

// the teller's own time: it stands still while a set has the game paused
function pausable({ now, later, stop }) {
  let held = 0, since = null, last = 0;
  const timers = new Map(); // id → { fn, left, at, handle }
  const start = (id, t) => {
    t.at = now();
    t.handle = later(() => { timers.delete(id); t.fn(); }, t.left);
  };
  return {
    now: () => (since ?? now()) - held,
    later(fn, ms) {
      const t = { fn, left: Math.max(0, ms) };
      timers.set(++last, t);
      if (since === null) start(last, t);
      return last;
    },
    stop(id) {
      const t = timers.get(id);
      if (t && since === null) stop(t.handle);
      timers.delete(id);
    },
    pause() {
      if (since !== null) return;
      since = now();
      for (const t of timers.values()) {
        stop(t.handle);
        t.left = Math.max(0, t.left - (since - t.at));
      }
    },
    go() {
      if (since === null) return;
      held += now() - since;
      since = null;
      for (const [id, t] of timers) start(id, t);
    },
    end() { for (const id of [...timers.keys()]) this.stop(id); },
  };
}

export function createTeller(game, data, hands, base) {
  const clock = pausable(base), { now, later, stop } = clock;
  const value = x => (typeof x === 'function' ? x() : x);
  const settings = () => game.now('settings');
  const calm = () => Boolean(value(hands.calm) ?? settings()?.calm);
  const myName = () => hands.name?.() ?? settings()?.name ?? null;
  // who speaks, by id; you are there under your own name, in capitals as on the plates
  const person = who => {
    const p = who && data.ui.people?.[who];
    if (!p?.name) return null;
    return p.name.includes('{') ? { ...p, name: fill(p.name, { NAME: `\u2068${String(myName() || 'Nobody').toLocaleUpperCase()}\u2069` }) } : p;
  };
  const ref = who => (who === 'you' || who === 'other' ? who : hands.ref?.(who) ?? `person:${who}`);
  // the id of who speaks on a card: its voice, but a wall and a bell speak with Roni's
  const speakerOf = ({ who, voice }) => {
    const people = data.ui.people ?? {};
    if (!who || people[voice]?.name === who) return voice ?? null;
    return Object.keys(people).find(k => people[k].name === who) ?? voice ?? null;
  };
  // the five ways through one door, for the end card, and which of them have been seen
  const ways = id => {
    const been = hands.seen?.() ?? [];
    return PICTURES.map(p => ({ id: p.id, title: data.endings?.[p.id]?.title ?? '', riddle: p.riddle, seen: p.id === id || been.includes(p.id) }));
  };

  let current = null; // the open card: { model, kind, name, born, heard, armed, marked, stale, ready, thinking, timer }
  let pending = null; // a card that is heard instead of shown: { model, key, picked, timer }
  let picking = false, prompting = null, kinds = [...(hands.hear ?? [])], boxes = [], names = 'all', mapParts = {}, circle = '';
  const paused = new Set(); // 'sheet' (the menu, what was said) and 'map'

  const guard = createGuard(now);
  const needle = createNeedle({ clock, tell: model => game.tell('roll', model) });
  const finish = createFinish(clock, model => { show(model); settled(); });
  const mouth = createMouth({
    clock, parts: data.ui.parts, person, ref,
    tell: (name, model) => game.tell(name, model), moment: (kind, m) => game.say(kind, m),
    under: () => Boolean(current) || paused.has('sheet'), ending: () => finish.waiting, picking: () => picking,
  });
  const busy = () => Boolean(current || pending || finish.waiting || needle.running || paused.size || game.now('ask'));
  // "Enter: open this again", while you stand by something whose card you closed and nothing else is up
  const settled = () => game.tell('near', prompting && !busy() ? prompting : null);

  // ---- cards ----
  function told() {
    const { lead, end, about, ...card } = current.model;
    game.tell('card', {
      ...card,
      end: end ? { ...end, ways: ways(end.id) } : null,
      about: about ?? hands.about?.(current.model) ?? (card.voice ? ref(card.voice) : null),
      ready: current.ready, thinking: current.thinking,
      // the number chips too: today's card draws them on top of what was still being said
      ...(lead ? { lead: { who: lead.who ?? null, lines: lead.lines ?? [], ...(lead.deltas?.length ? { deltas: lead.deltas } : {}) } } : {}),
    });
  }
  // a card takes presses a moment after its birth; after "Think first" the thought comes first. Told again when that turns
  function arm(card) {
    stop(card.timer);
    const wait = () => { card.timer = later(() => { card.ready = true; told(); }, card.born + readyAfter(card.kind) - now()); };
    card.ready = false;
    card.thinking = card.born > now();
    if (card.thinking) card.timer = later(() => { card.thinking = false; wait(); told(); }, card.born - now());
    else wait();
  }
  function show(model) {
    // told again without its lead, or without what was put on it since (a refresh of the same card): that stays on top
    const had = current?.model.lead;
    if (had && identity(model) === identity(current.model) && (!model.lead || model.lead.lines?.every(l => had.lines?.includes(l)))) model = { ...model, lead: had };
    if (current && !current.stale) {
      if (JSON.stringify(model) === JSON.stringify(current.model) && myName() === current.name) return;
      // an end card is only ever drawn again, say with your new name
      if (identity(model) === identity(current.model) || (model.kind === 'end' && current.kind === 'end')) { redraw(model); return; }
    }
    model = mouth.onto(model); // what was still being said stands on it
    if (current) stop(current.timer);
    current = { model, kind: model.kind, name: myName(), born: now(), heard: false, armed: null, marked: firstMark(model), stale: false };
    arm(current);
    mouth.remember(model);
    if (model.lead?.why) mouth.owe(model.lead.why);
    told();
  }
  function redraw(model) {
    const card = current, was = card.model, thought = Boolean(model.mint) && !was.mint;
    Object.assign(card, { model, kind: model.kind, name: myName() });
    // new rows: a key that comes at once is not for them
    if (ids(model) !== ids(was) || thought) {
      card.born = now() + (thought && !calm() ? THOUGHT : 0);
      card.heard = false;
      arm(card);
    }
    if (card.armed && !model.options.find(o => o.id === card.armed.id)?.open) card.armed = null;
    // the marker stays on its row, unless that row has gone or has closed under it
    const kept = model.options.find(o => o.id === card.marked);
    if (!kept || (!kept.open && was.options.find(o => o.id === kept.id)?.open)) card.marked = firstMark(model);
    mouth.remember(model, was);
    told();
  }
  function close() {
    if (!current) return;
    stop(current.timer);
    current = null;
    game.tell('card', null);
    mouth.resume();
  }

  // a card of a kind that the set hears while you walk (hello.hear): it has one plain answer, or it is a card after all
  const hearsay = m => kinds.includes(m.kind) && !m.end && !m.duel && !m.self && m.options.length === 1
    && m.options[0].open && !m.options[0].seal && !m.options[0].stay && !(current && identity(current.model) === identity(m));
  function hearIt(model) {
    finish.forget();
    close();
    mouth.hear(model.lead);
    mouth.hear({ who: speakerOf(model), said: model.said, lines: model.body, deltas: model.deltas, why: model.why, banner: model.title || null, tale: model.kind === 'yesterday' });
    const card = pending = { model, key: identity(model), picked: false, timer: 0 };
    // picked once the caller is done with its command: it takes no second one meanwhile
    card.timer = later(() => {
      card.picked = true;
      card.timer = later(() => { pending = null; show(card.model); settled(); }, READY); // the game did not move on: shown after all
      picking = true;
      try { hands.pick(card.model.options[0].id); } finally { picking = false; }
    }, 0);
    settled();
  }

  function card(model) {
    if (pending) {
      if (model && !pending.picked && identity(model) === pending.key) { pending.model = model; return; } // heard once
      stop(pending.timer);
      pending = null;
    }
    if (model && hearsay(model)) { hearIt(model); return; }
    if (model?.kind === 'end' && current?.kind !== 'end') { // the world answers first
      if (!finish.waiting) {
        close();
        mouth.clear();
      }
      game.tell('over', { id: model.end.id, title: model.title || data.endings?.[model.end.id]?.title || '' });
      finish.wait(model);
    } else {
      finish.forget();
      if (model?.kind !== 'end') game.tell('over', null);
      if (model) show(model);
      else close();
    }
    settled();
  }

  // ---- the needle ----
  function roll({ kind, id, luck, rows }, onStop) {
    const risk = kind === 'risk', duel = current?.model.duel;
    if (!current || (!risk && !duel)) return Promise.resolve();
    current.stale = true; // whatever comes next is another card
    const row = of => duel?.rows.find(r => r.id === of);
    const done = needle.roll({
      kind: risk ? 'risk' : 'contest', id, luck, word: risk ? null : row(id) ?? null,
      rows: rows.map(r => (risk
        ? { id: r.id, p: r.p, name: data.ui.risk?.[r.id] ?? '', tone: r.id === 'slip' ? 'bad' : 'good' }
        : { id: r.id, p: r.p, name: row(r.id)?.name ?? '', tone: row(r.id)?.tone ?? 'dull' })),
    }, onStop, calm());
    settled();
    return done.then(settled);
  }

  // ---- what stands on the screen while you walk ----
  function hud(model) {
    if (!model?.numbers) { game.tell('hud', model ?? null); return; }
    // on Monday nobody can teach you to hack: "0 to break in" would promise what is not to be had, so it is left out
    const monday = (value(hands.chapter) ?? settings()?.chapter) === 'day';
    game.tell('hud', { ...model, numbers: model.numbers.map(n => (monday && n.key === 'hacking' && !n.value ? { ...n, hide: true } : n)) });
  }
  function prompt(on) {
    prompting = on ? { ref: '', name: '', opens: 'look', ...(typeof on === 'object' ? on : {}) } : null;
    settled();
  }
  // the circle round your wisp that the last choice filled: play.js says it every frame, the set is told once
  function found(spec) {
    if (!spec?.ref) return;
    const news = { ref: spec.ref, text: spec.text, tint: spec.tint }, key = JSON.stringify(news);
    if (key !== circle) game.say('trait', news);
    circle = key;
  }
  // the parts that come are put together; the names and the shut doors are worked out here (mapmarks.js)
  function setMap(news) {
    mapParts = { ...mapParts, ...(typeof news === 'boolean' ? { all: news } : news) };
    const { things, flags, help, ...rest } = mapParts;
    game.tell('map', { ...rest, all: Boolean(rest.all), ...(things && flags ? onMap(data, things, flags, help) : {}) });
  }

  // ---- what the player wants. → true: taken ----
  function pick({ id, by } = {}) {
    if (paused.size || needle.running || !current) {
      if (by === 'key') guard.key(); // it still counts: a row of fast presses must not run on
      return false;
    }
    if (!guard.takes(current, by)) return false; // too soon
    const o = current.model.options.find(x => x.id === id);
    if (!o) return false;
    current.marked = id;
    if (current.armed?.id !== id) current.armed = null;
    const does = guard.press(current, o);
    if (does === 'shut') hands.closed?.(o);
    if (does !== 'act') return does === 'arm';
    if (o.page) return page({ to: o.page });
    picking = true;
    try { hands.pick(o.id); } finally { picking = false; }
    return true;
  }
  function leave() {
    if (paused.size || needle.running || !current || now() - current.born < readyAfter(current.kind)) return false;
    if (current.armed) current.armed = null; // Esc lets go first, and leaves only then
    else hands.leave();
    return true;
  }
  function goOn() {
    if (paused.size) return false;
    guard.key();
    if (needle.running) { needle.skip(); return true; }
    if (finish.waiting) return finish.hurry();
    return Boolean(hands.goOn) && hands.goOn() !== false;
  }
  // the end card's buttons, and "Leave this game" in the menu
  function page({ to } = {}) {
    // on the end card they wait like its other answers; the menu (a pause) has asked twice itself
    if (!hands.page || (!paused.size && current?.kind === 'end' && now() - current.born < END_READY)) return false;
    hands.page(to);
    return true;
  }
  // Enter with nothing open: what you stand by, again
  function open() {
    guard.key();
    if (!prompting || busy()) return false;
    hands.again?.();
    return true;
  }
  function point({ id } = {}) {
    // not while paused: the menu's rows are not the card's
    if (paused.size || needle.running || !current || (id !== null && !current.model.options.some(o => o.id === id))) return false;
    current.marked = id;
    if (current.armed?.id !== id) current.armed = null;
    return true;
  }
  // a menu, what was said, the big map: every time of the teller stands still, and under a menu the lines wait
  function pause({ on, why } = {}) {
    const slot = why === 'map' ? 'map' : 'sheet';
    if (Boolean(on) === paused.has(slot)) return true;
    if (on) {
      paused.add(slot);
      if (slot === 'sheet') mouth.hold();
      clock.pause();
    } else {
      paused.delete(slot);
      if (!paused.size) clock.go();
      if (slot === 'sheet') mouth.resume();
    }
    settled();
    return true;
  }
  function cover({ boxes: list = [], names: which = 'all' } = {}) {
    boxes = list.map(([x, y, w, h]) => ({ left: x, top: y, right: x + w, bottom: y + h, width: w })).filter(b => b.width > 0);
    names = which;
    return true;
  }
  // a set is ready: what it hears while you walk. A new one has no menu open and nothing pointed at
  function hello({ hear = [] } = {}) {
    kinds = [...hear];
    for (const why of [...paused]) pause({ on: false, why });
    cover({});
    if (current) current.marked = firstMark(current.model);
    return true;
  }
  // last: a hello that the link kept for us comes at once
  const offs = Object.entries({ pick, leave, goOn, page, open, point, pause, cover, hello }).map(([intent, take]) => game.on(intent, take));

  return {
    card, hud, prompt, roll, found,
    line: mouth.line, hear: mouth.hear, note: mouth.note, hurry: mouth.hurry, moved: mouth.moved,
    leapt() { mouth.moved(0); game.say('did', { who: 'you', what: 'jump' }); },
    warm(model) { game.say('sample', model); },
    map: { set: setMap },
    covers: () => boxes,
    end() {
      for (const off of offs) off();
      clock.end();
    },
    get names() { return names; },                     // of the names in the world: all | one | none (cover)
    get telling() { return mouth.telling; },
    get hearing() { return mouth.hearing; },
    get speaking() { return mouth.speaking; },         // a line is up
    get open() { return busy(); },
    get paused() { return paused.size > 0; },
    get ready() { return Boolean(current) && now() - current.born >= readyAfter(current.kind); },
    get marked() { return current?.model.options.find(o => o.id === current.marked) ?? null; },
    get armed() { return current?.armed?.id ?? null; },
  };
}
