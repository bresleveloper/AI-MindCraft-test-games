// What is said while you walk, and when (docs/visual-comm/plan-b.md, 3.5 and 3.6): which line comes up and which waits, how
// long it stays, what stands on the card that comes, and what the log keeps. It decides WHEN; how
// it looks is the set's. Every number is today's. It reads no clock of its own: the teller hands one in.
//   createMouth({ clock, parts, person, ref, tell, moment, under, ending, picking }) → the line of the teller
import { speech } from './speech.js';

export const WALKED = 12;            // m: with time to read, a line gives way
export const ENOUGH = 2000;          // ms: a line up this long has been seen: cut off, it does not come again
export const SHORT = 3000;           // ms: it is up this long at the least while another waits
export const WAIT = 5000;            // ms: and no longer than until that other one has waited this
export const STALE = 7000;           // ms: one that has waited longer than this goes only into the log
export const MANY = 2;               // lines that wait, at most
export const ONE = 40;               // words: the lines of one answer share a line up to so many
export const FULL = 14000;           // ms: and what was heard asks for no more than this
export const BANNER = 2200;          // ms: the title of what came of an answer stands so long
export const SAID = 30;              // lines that the log keeps (today's set shows the last 10)
export const RESUME = 350;           // ms: after a card or a menu has gone, the next one that waits comes
export const HURRY = 600;            // ms: hurry() ends a line that was heard and has been up this long
const PLAIN = '#FFFFFF', GOLD = '#FFC46B', LILAC = '#C9B8FF'; // nobody's line; your agent's own, and one of your rules

// ---- the queue. Every line has a rank: the answer to your own choice first, and it is never dropped; then what the job
// brought; then any other line; news about the ground and about who holds it last, and dropped first. The tale of what
// was before you came (heard: yesterday) gives way to any line, and waits as long as it must: it is not your answer ----
export const RANK = { news: 0, tale: .5, line: 1, job: 2, answer: 3 };
const rankOf = e => e.rank ?? RANK.line;

// into those that wait: before the first of a lower rank; with front, before the first of its own rank too
export function waitIn(tale, entries, front = false) {
  for (const entry of front ? [...entries].reverse() : entries) {
    const i = tale.findIndex(e => (front ? rankOf(e) <= rankOf(entry) : rankOf(e) < rankOf(entry)));
    tale.splice(i < 0 ? tale.length : i, 0, entry);
  }
}
// at most `most` wait beside the answers. What goes is of the lowest rank, of those the oldest, of one age the last
export function crowdOut(tale, most = MANY) {
  const dropped = [];
  for (;;) {
    const others = tale.filter(e => rankOf(e) < RANK.answer && !e.tale);
    if (others.length <= most) return dropped;
    const worst = others.reduce((w, e) => (rankOf(e) < rankOf(w) || (rankOf(e) === rankOf(w) && e.born <= w.born) ? e : w));
    dropped.push(...tale.splice(tale.indexOf(worst), 1));
  }
}
// has it waited too long to be said? The answer never has; what the job brought may wait twice as long as the rest
export const stale = (e, now) => !e.tale && rankOf(e) < RANK.answer && now - e.born > (rankOf(e) === RANK.job ? 2 : 1) * STALE;
// under a card or a menu no line grows older
export function unaged(tale, since, now) {
  for (const e of tale) e.born += now - Math.max(e.born, since);
}
// the next that waits: one that has waited too long goes only into the log
function takeNext(tale, now, dropped) {
  let entry;
  while ((entry = tale.shift()) && stale(entry, now)) dropped.push(entry);
  return entry ?? null;
}
// New lines come. up: the line that is up ({ entry, read, at }) or null. A line of the moment takes its place,
// unless it is still unread and of a higher rank (an answer waits behind an answer); what was heard (queued) waits
// behind it, unless it ranks higher. What is said aloud (loud) always comes up. under: a card or a menu is up.
// → { say: the one to put up now, or null, dropped: what goes only into the log }; the rest stands in tale
export function admit(tale, up, entries, { queued = false, under = false, now }) {
  const cur = up && !up.read ? up.entry : null;
  // one that is cut off before it was seen comes again, if it is part of an answer or of what the job brought
  const cut = cur && now - up.at < ENOUGH && (cur.heard || rankOf(cur) >= RANK.job) ? [cur] : [];
  const over = e => !cur || Boolean(e.loud) || (rankOf(e) > rankOf(cur) && !cur.loud)
    || (!queued && rankOf(e) === rankOf(cur) && rankOf(e) < RANK.answer);
  const dropped = [];
  let say = null;
  if (queued) {
    waitIn(tale, entries);
    if (!under && tale.length && over(tale[0])) say = takeNext(tale, now, dropped);
    if (say) waitIn(tale, cut, true);
  } else {
    const [first, ...rest] = entries;
    if (over(first) && (first.loud || !(tale.length && rankOf(tale[0]) > rankOf(first)))) {
      say = first;
      waitIn(tale, [...rest, ...cut], true);
    } else waitIn(tale, entries);
  }
  if (!say && !cur && !under) say = takeNext(tale, now, dropped); // nothing is up: the highest that waits
  dropped.push(...crowdOut(tale));
  return { say, dropped };
}
// what the log keeps of a line: who speaks, by person(who) (you are there under your own name)
export function logged({ text, who, aside, real }, person, label) {
  if (real) return { kind: 'mint', text: `${label}: ${text}` };
  const p = person(who);
  if (p && text.includes('“')) return { kind: 'speech', who: p.name, tint: p.tint, text };
  return { kind: aside ? 'aside' : 'caption', text };
}

const count = text => String(text).split(/\s+/).filter(Boolean).length;
const quote = text => `"${text}"`; // the same as in screens/today/draw.js, so that the Hebrew build can put its own marks in both
export const fill = (text, of) => text.replace(/\{(\w+)\}/g, (all, k) => of[k] ?? all);

// parts: ui.parts. person(who) → { name, tint, speaks } or null. ref(who) → what the set may ask where() about.
// tell, moment: of the link. under(): a card or a menu is up. ending(): an end card is on its way. picking(): a pick is
// being carried out, so a line that comes of it is an answer
export function createMouth({ clock: { now, later, stop }, parts, person, ref, tell, moment, under, ending, picking }) {
  let up = null;        // the line that is up: { entry, walked, read, at, full, timer }
  let tale = [];        // lines still to come: { text, who, aside, real, chips, why, rank, born, loud, heard (it waits out a card) }
  let heldSince = null; // since when a card or a menu has held them: they grow no older under it
  let due = [];         // the "in real AI" of what stood on a card: said once the card has gone and you walk
  let lines = 0;        // numbers the lines that are told
  const said = [];      // the log, oldest first

  // ---- the log ----
  function keep({ who = null, name = '', tint = PLAIN, text, kind }) {
    const i = said.findIndex(l => l.text === text);
    if (i >= 0) said.splice(i, 1); // said again: it moves down
    said.push({ who, name, tint, text, kind });
    if (said.length > SAID) said.shift();
    tell('log', [...said]);
  }
  const mine = text => keep({ who: 'you', text, kind: 'mine' });
  function toLog(entry) {
    for (const e of [entry.text ? entry : null, entry.why ? { text: entry.why, real: true } : null]) {
      if (!e) continue;
      const l = logged(e, person, parts.real);
      keep({ who: l.who ? e.who : null, name: l.who, tint: l.tint, text: l.text, kind: l.kind });
    }
  }
  // what you said or did, one card ago; after a slip only what came out
  const youSaid = c => (c.said ? `${parts.youSaid} ${quote(c.said)}` : c.you && (c.you.how === 'said' ? `${parts.youSaid} ${quote(c.you.text)}` : fill(parts.you, { text: c.you.text }))) || null;
  function rememberHeard({ who, said: what, lines: list = [], from = {} }) {
    const you = youSaid({ said: what });
    if (you) mine(you);
    for (const text of list) {
      const id = text in from ? from[text] : who, p = person(id);
      keep(p && text.includes('“') ? { who: id, name: p.name, tint: p.tint, text, kind: 'speech' } : { text, kind: 'told' });
    }
  }
  // what a card says that the one before (was) did not
  function remember(model, was) {
    if (model.lead && !was) rememberHeard(model.lead);
    const you = was ? null : youSaid(model);
    if (you) mine(you);
    for (const t of model.talk ?? []) {
      if (was?.talk?.some(w => w.text === t.text)) continue;
      if (t.kind === 'speech') keep({ who: model.voice, name: model.who, tint: model.tint, text: t.text, kind: 'speech' });
      else if (t.kind === 'slip') mine(`${t.how[0].toUpperCase()}${t.how.slice(1)}: ${t.text}`); // it came out by itself
      else keep({ text: t.text, kind: 'told' });
    }
    if (model.mint && model.mint !== was?.mint) keep({ text: model.mint, kind: 'mint' });
    if (model.end && !was) keep({ who: 'you', text: model.end.last, kind: 'aside' });
  }

  // ---- the line as it is told (the contract's `line`, and `why` under it) ----
  function shape({ text, who, aside, real, answer, first, chips, why, loud, tale: old }) {
    const p = person(who), own = typeof aside === 'object' ? aside : null; // play.js: { text, from, rule, laugh }
    const named = !aside && !real && p && (first !== false || text.includes('“'));
    return {
      id: ++lines,
      who: p && !aside && !real ? who : null,
      name: aside ? own?.from ?? '' : named ? p.name : '', // your agent's own line: the name is its label
      tint: aside ? (own?.rule ? LILAC : GOLD) : p?.tint ?? PLAIN,
      text,
      talk: !text ? [] : aside || real ? [{ kind: 'told', text }] : speech(text, p?.speaks ?? null),
      kind: real ? 'real' : aside ? 'aside' : answer ? 'heard' : who ? 'line' : 'told',
      from: aside ? 'you' : real || !who || who === 'nobody' ? null : ref(who),
      chips: chips ?? [], secs: 0, loud: Boolean(loud),
      ...(why ? { why } : {}), ...(old ? { tale: true } : {}),
    };
  }
  // ms to read it. What was heard: by its words. A line of the moment: 4 s and a third of a second a word, of all that
  // is written on it (the name or the label, and the words)
  function readTime(entry, model) {
    if (entry.heard) {
      const words = count(`${entry.text} ${entry.why ?? ''} ${entry.who ?? ''}`);
      return Math.min(FULL, Math.max(3200, 1900 + words * 330 + (entry.real || entry.why ? 700 : 0)));
    }
    const written = model.name && model.kind !== 'aside' ? model.talk.map(t => t.text).join(' ') : model.text;
    return (4 + count(`${model.name} ${written}`) / 3) * 1000;
  }

  // ---- one line: it stays until you have walked on and had time to read it ----
  function say(entry) {
    if (up) stop(up.timer);
    const model = shape(entry), full = readTime(entry, model);
    model.secs = full / 1000;
    up = { entry, walked: 0, read: false, at: now(), full, timer: 0 };
    time();
    tell('line', model); // before the log: a set may answer at once, and then the line must be up already
    toLog(entry);
  }
  function clear() {
    if (!up) return;
    stop(up.timer);
    up = null;
    tell('line', null);
  }
  // the one up, if it has not been up long enough to have been seen
  const unseen = () => (up && !up.read && now() - up.at < ENOUGH ? up.entry : null);
  // the next that waits
  function turn() {
    const dropped = [], entry = takeNext(tale, now(), dropped);
    dropped.forEach(toLog);
    return entry;
  }
  // when the one up is done: in its own time, or sooner while others of its rank or higher wait, so that none of them
  // waits much longer than WAIT
  function time() {
    if (!up || up.read) return;
    stop(up.timer);
    let end = up.at + up.full;
    tale.filter(e => !e.tale && rankOf(e) >= rankOf(up.entry)).forEach((e, i) => { end = Math.min(end, Math.max(up.at + SHORT, e.born + WAIT - i * SHORT)); });
    up.timer = later(onward, Math.max(0, end - now()));
  }
  function onward() {
    if (!up) return;
    const entry = !under() && turn(); // under a card or a menu the others wait (resume)
    if (entry) { say(entry); return; }
    up.read = true;
    moved(0);
  }
  // new lines: one of them may come up at once, the others wait. What is up or waits already is not said twice
  function come(entries, queued) {
    const there = new Set([...(up && !up.read ? [up.entry.text] : []), ...tale.map(e => e.text)]);
    const fresh = entries.filter(e => !e.text || !there.has(e.text));
    if (!fresh.length) return;
    const { say: head, dropped } = admit(tale, up, fresh, { queued, under: under(), now: now() });
    if (head) say(head);
    dropped.forEach(toLog);
    time();
  }
  function line(text, { aside = false, who = null, rank = picking() && !aside ? RANK.answer : RANK.line, loud = false } = {}) {
    const born = now();
    come(String(text).split('\n').map((t, i) => ({ text: t, who, aside, born, rank, loud, heard: i > 0 })), false);
  }
  // game/heard.js: { who, said, lines, talk, deltas, why, banner }. tale: it is the tale of what was before you came
  function hear(heard) {
    if (!heard) return;
    const { who = null, lines: list = [], deltas = [], why = null, tale: old = false } = heard;
    const you = youSaid({ said: heard.said });
    if (you) mine(you);
    if (heard.banner) moment('banner', { title: heard.banner, lead: null, lines: [], tone: null, key: null, chips: deltas, secs: BANNER / 1000, close: null });
    const chips = heard.banner || !deltas.length ? null : deltas, born = now();
    // one answer is one line: its parts together, and under them what it says of real AI, while that is not too long
    const entries = [];
    for (const text of list.filter(Boolean)) {
      const last = entries.at(-1);
      if (last && count(last.text) + count(text) <= ONE) last.text += ` ${text}`;
      else entries.push({ text, who, heard: true, born, first: !last, chips: last ? null : chips });
    }
    if (!entries.length && chips) entries.push({ text: '', who, heard: true, born, chips });
    if (why) {
      const last = entries.at(-1);
      if (last && count(last.text) + count(why) <= ONE + 20) last.why = why;
      else entries.push({ text: why, real: true, heard: true, born });
    }
    // what was said or happened is the answer; what it says of real AI is a side note, and may be left to the log
    if (entries.length) come(entries.map(e => ({ ...e, answer: !e.real, rank: old ? RANK.tale : e.real ? RANK.line : RANK.answer, tale: old })), true);
  }

  // ---- cards and menus ----
  // what was heard, or brought by the job, and not yet seen waits for it to go, and grows no older meanwhile
  function hold() {
    const waits = e => e.heard || rankOf(e) >= RANK.job, cut = unseen();
    if (cut && waits(cut)) waitIn(tale, [cut], true);
    tale.filter(e => !waits(e)).forEach(toLog);
    tale = tale.filter(waits);
    crowdOut(tale).forEach(toLog);
    heldSince ??= now();
    clear();
  }
  function resume() {
    later(() => {
      if (under() || ending()) return;
      if (heldSince !== null) unaged(tale, heldSince, now());
      heldSince = null;
      if (up && !up.read) { time(); return; }
      const entry = turn();
      if (entry) say(entry);
    }, RESUME);
  }
  const owe = why => due.push({ text: why, real: true, heard: true, rank: RANK.line });
  // a card comes. What was only just up, and an answer that has waited out one card already, stand dimmed on top of it.
  // → the card, with that in its lead
  function onto(model) {
    // a line that was only just up stands on the card: it would be gone, or wait for the card to go
    const cut = model.kind === 'end' ? null : unseen();
    if (cut?.text && !cut.aside) {
      const lead = { who: cut.who ?? null, said: null, lines: [], deltas: [], why: null, ...model.lead };
      const has = lead.lines.some(l => l.includes(cut.text)) || model.talk?.some(t => t.text.includes(cut.text));
      if (!has) model = { ...model, lead: { ...lead, lines: [...lead.lines, cut.text] } };
      if (cut.why) owe(cut.why);
      clear(); // at once: the card has it now, and it does not stand on the screen twice
    }
    // an answer that has waited out one card does not wait out a second. Else what came of card after card piles up and
    // is told long after, and whatever waits for it waits that long (the walk home)
    const late = model.kind === 'end' || model.kind === 'mind' ? [] : tale.filter(e => e.carded && e.text && rankOf(e) === RANK.answer);
    if (late.length) {
      const lead = { who: late[0].who ?? null, said: null, lines: [], deltas: [], why: null, ...model.lead };
      const more = late.map(e => e.text).filter(text => !lead.lines.some(l => l.includes(text)));
      // from: who said each of them, for the log: the name on the dimmed lines is one only
      model = { ...model, lead: { ...lead, lines: [...lead.lines, ...more], from: Object.fromEntries(late.map(e => [e.text, e.who])) } };
      tale = tale.filter(e => !late.includes(e));
      for (const e of late) if (e.why) owe(e.why);
    }
    hold();
    for (const e of tale) e.carded = true;
    return model;
  }

  // you walk: what was owed is said, and a line that has been read gives way after WALKED
  function moved(metres) {
    if (due.length && metres > 0 && !under() && !ending()) {
      const born = now(), next = due.map(e => ({ ...e, born }));
      due = [];
      come(next, true);
    }
    if (up && (up.walked += metres) >= WALKED && up.read) clear();
  }

  // something of what was heard is still to come, or is up and not yet read (a side note on real AI holds nothing up)
  const telling = () => tale.some(e => e.heard && !e.real) || Boolean(up?.entry.heard && !up.entry.real && !up.read);

  return {
    line, hear, remember, onto, owe, hold, resume, clear, moved,
    note: text => toLog({ text }), // said, but only into the log
    hurry() {
      if (!up?.entry.heard || up.read || now() - up.at <= HURRY) return;
      stop(up.timer);
      onward();
    },
    get telling() { return telling(); },                  // an answer is still being heard: a film waits for it
    get hearing() { return telling() || due.length > 0; }, // some still to come
    get speaking() { return Boolean(up); },               // a line is up, read or not
  };
}
