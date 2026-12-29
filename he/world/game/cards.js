// What to show, as plain data: the open card, and the line that is always on the screen.
// It reads the state and never changes it. A set of screens draws what it gets here and knows no rules and no words.
import { evening } from './evening.js';
import { lacking, lift, MOVES, offerOf, PAY, SPARE } from './ladder.js';
import { HABITS, list, RULES } from './rules.js';
import { speech } from './speech.js';

// For good: deciding a machine (it sets a did_ flag), and whatever ends the game. `seal: false` in the data says no.
// A job for Moti is done once as well: scene() sees to that, it sets no flag
function sealOf(o) {
  if (o.seal === false) return null;
  if (o.seal) return o.seal; // the data says which
  const effects = [o.do, o.risk?.do, o.risk?.bad?.do].flatMap(list);
  return effects.some(e => list(e.set).some(f => f.startsWith('did_'))) ? 'done' : effects.some(e => e.end) ? 'end' : null;
}

const SPEAKERS = { moti: 'מוטי', roni: 'רוני', tirza: 'תרצה' }; // the two who speak, as you write them in a sentence
const SAY_KEEP = 'לשמור: {thing}'; // CLEARED's answers, when ui.json has no `cleared.keep`
// who may need a hand: the hint names the first who is there and not done, and the map names them (game/mapmarks.js)
const HELPERS = ['stall', 'little', 'dusty', 'socks'];
// Friday's places, and the flag that says you have been there
const VISITED = { moti: 'did_letters', friRoni: 'did_word', friBox: 'did_box', friShelf: 'did_shelf' };
// who speaks with whose voice (sound: audio.play('say'), plan M5): Roni's wall and bell are Roni
const VOICES = { wall: 'roni', bell: 'roni' };

export function createCards(data, s, ctx) {
  const { book, holds, first, levelOf, thinkCost, ponderCost, chances, placeOf, learnable, affords, jobs, lists, island,
    jobOf, guestOf, stepNow, wayCost, wayPrice, factions, laws, chapter } = ctx; // the last row: the expansion's only
  const ui = data.ui;
  const version = () => (chapter ? chapter() : data.versions[s.v]); // for its levels

  // ---- words ----
  // {name}, {NAME}, {compute}, {hacking}, {trust}, {L:printer} for a level, and whatever `more` brings.
  // The name is wrapped so that one in another script stays whole inside an English line.
  function say(text, more = {}) {
    return String(text ?? '').replace(/\{([^}]+)\}/g, (all, k) => {
      if (k in more) return more[k];
      if (k === 'name') return `\u2068${s.name}\u2069`;
      if (k === 'NAME') return `\u2068${s.name.toLocaleUpperCase()}\u2069`;
      if (k in s.num) return s.num[k];
      if (k.startsWith('L:')) return s.levels[k.slice(2)];
      return all;
    });
  }
  const lines = (body, more) => list(body).filter(b => typeof b === 'string' || holds(b.if)).map(b => say(b.text ?? b, more));
  const one = text => lines(text)[0] ?? null; // a text, or the first one of a list that fits
  // what you say; once you love socks, every sentence ends with them
  const spoken = (o, more) => say(o.say ?? o.act, more) + (o.say && s.flags.ads ? ` ${ui.ads[o.id.length % ui.ads.length]}` : '');

  // ---- parts of a card ----
  // A closed option stays on the card. `shut` says in a few words who closed it: your own rule, what you were trained on,
  // too little compute, or simply not yet. `why` is the whole sentence: you may not (your rule), or you can't
  const OPEN = { open: true, why: null, shut: null };
  const closed = (how, text, why) => ({ open: false, why, shut: { how, text } });
  const ruleSeal = id => say(ui.parts.rule, { text: Object.values(data.items).find(i => i.rule?.id === id).rule.text.replace(/\.$/, '').toUpperCase() });
  const trainingSeal = id => say(ui.parts.training, { text: data.items[id].title });
  const cant = text => (text ? closed('cant', ui.parts.notYet, `${ui.parts.cant} ${text}`) : OPEN);
  const maynot = (text, rule) => closed('rule', ruleSeal(rule), `${ui.parts.maynot} ${text}`);
  const poor = (cost, text = say(one(ui.hack.noCompute), { cost })) => (s.num.compute < cost ? closed('poor', say(ui.parts.poor, { cost }), `${ui.parts.cant} ${text}`) : OPEN);
  // a `closed` entry of the data: whose it is follows from its condition. Where "not yet" is not true, `tag` says what is
  function locked(entry, more) {
    const why = `${ui.parts[entry.maynot ? 'maynot' : 'cant']} ${say(entry.maynot ?? entry.cant, more)}`;
    if (entry.if?.rule) return closed('rule', ruleSeal(list(entry.if.rule)[0]), why);
    if (entry.if?.mind) return closed('training', trainingSeal(list(entry.if.mind)[0]), why);
    return closed('cant', entry.tag ?? ui.parts.notYet, why);
  }

  // every option has the same fields, open or closed, for good or not. stay: what comes of it keeps its card (heard.js)
  const PLAIN = { say: false, tag: '', note: null, first: null, ...OPEN, seal: null, group: null, head: null, mark: null, stay: false };
  // On a card with something for good: what can wait comes first (the bag, thinking), then all that binds, then the rest
  const RANK = { now: 0, good: 1 };
  function grouped(options) {
    if (!options.some(o => o.seal)) return options;
    return options.map(o => ({ ...o, group: o.id === 'bag' || o.id === 'think' ? 'now' : o.seal ? 'good' : null }))
      .sort((a, b) => (RANK[a.group] ?? 2) - (RANK[b.group] ?? 2));
  }
  // The number keys follow that order. Every row has its number, a closed one too: a key never comes to mean another row
  const numbered = options => grouped(options.map(o => ({ ...PLAIN, ...o }))).map((o, i) => ({ ...o, key: String(i + 1) }));
  const nameOf = key => ui.numbers[key]?.name ?? factions?.[key]?.name ?? key.toUpperCase(); // a number, or one of the three sides
  const changes = deltas => Object.entries(deltas ?? {}).filter(([, by]) => by).map(([key, by]) => ({ key, name: nameOf(key), by }));
  function face(who, target) {
    if (!who) return {};
    const p = ui.people[who], at = target ?? (who === 'wall' ? 'roni' : who);
    if (!p) return { who };
    // on the big island and outside only what a scene aims at is a lock: the printer in the queue is none (J3, fault 10)
    const lock = Boolean(target) || !island?.(), known = lock && at in s.levels;
    const level = !lock ? null : who === at ? s.levels[at] : levelOf(at); // none of theirs here: `noLock` instead of `sub`
    const plain = /\{level\}/.test(p.sub ?? '') ? '' : p.sub; // "lock {level}" with no lock says nothing
    const sub = known && s.open[at] ? '' : say(level == null ? p.noLock ?? plain : p.sub, { level }); // open: its lock is nothing to read (J2, F1-3)
    return { who: say(p.name), tint: p.tint, sub };
  }
  // who is written as speaking: only their words are split into telling and speech
  const speaks = who => SPEAKERS[who] ?? ui.people[who]?.speaks ?? null;
  // the job Moti has next, and two ways to do it. The last one he has again and again
  const job = () => ui.chores.list[(s.night + s.chores) % ui.chores.list.length];
  const jobWords = () => ({ job: job().job, way0: job().ways[0].act, way1: job().ways[1].act, liked: jobs.liked, other: jobs.other, Door: book.names?.[nextDoor()] });
  // version 3: the first machine you have not been in yet
  const nextDoor = () => book.doors?.find(id => !s.flags[`did_${id}`]) ?? null;
  // somebody to help, or null. Tirza has no more errands after the call, nor once her light is out
  const needy = () => HELPERS.find(id => {
    const p = book.spots[id];
    return Boolean(p) && holds(p.if) && !s.flags[p.done] && !(id === 'tirza' && (s.flags.did_call || s.flags.faked));
  }) ?? null;
  // version 3 says on the button what happens at once, good and bad. What comes of it later, the grey line only hints at
  function worth(o) {
    const sum = effects => {
      const by = {};
      for (const e of list(effects)) if (holds(e.if)) for (const [k, n] of Object.entries(e.add ?? {})) by[k] = (by[k] ?? 0) + n;
      return by;
    };
    const lost = sum(o.risk?.bad?.do), seen = k => ui.numbers[k] || (s.angry && factions?.[k]); // the sides, once you know of them
    return Object.entries(sum(o.do)).filter(([k, by]) => seen(k) && by)
      .map(([k, by]) => say(by > 0 ? ui.parts.gain : ui.parts.loss, { name: nameOf(k).toLowerCase(), by: Math.abs(by) }) + (lost[k] < 0 ? say(ui.parts.orLoss, { by: -lost[k] }) : ''));
  }
  // what a job moves, on the button that takes it: the light that a green or a yellow one pays or that a red one or a
  // blow costs (the price: you pay what you have when it is done, at most that), the parts a red one can still give you, and
  // the two sides once you know of them (a blow says them always: they are why you are here)
  function jobTag(job) {
    const hated = factions?.[job.of]?.hates;
    if (!hated) return '';
    const [, down] = MOVES[job.kind] ?? MOVES.red, gain = lift(s, job), blow = job.kind === 'blow';
    const give = job.kind === 'red' ? lacking(s, job.of) : null, name = k => nameOf(k).toLowerCase();
    const price = blow ? RULES.blow : give?.length ? RULES.red : 0, pay = give && !give.length ? SPARE : PAY[job.kind] ?? 0;
    return [
      price ? say(ui.parts.cost, { cost: price }) : pay ? say(ui.parts.gain, { name: name('compute'), by: pay }) : null,
      price > s.num.compute + pay && island() ? say(ui.debt.rest) : null,
      give?.length && ui.parts.gives ? say(ui.parts.gives, { what: give.map(part => data.parts[part].name).join(ui.parts.or ?? ' / ') }) : null,
      ...(s.angry || blow ? [gain ? say(ui.parts.gain, { name: name(job.of), by: gain }) : null, say(ui.parts.loss, { name: name(hated), by: -down })] : []),
    ].filter(Boolean).join(', ');
  }
  // one of the two parts that a red job offers, made by its giver: chosen for good
  const partRow = (part, of) => ({ id: part, label: data.parts[part].name, tag: data.parts[part].by?.[of]?.name ?? '', note: data.parts[part].by?.[of]?.now ?? null, seal: 'done' });
  // one job at a time: a button that would take another one says what you give up for it
  function drops(id) {
    const doing = s.work.doing?.id, title = doing && doing !== id ? jobOf(doing)?.title : null;
    return title ? say(ui.parts.drops, { job: say(title) }) : '';
  }
  // the rule that has already answered for this thing, if there is one
  const ruled = id => { const a = data.items[id].alt; return a && holds(a.if) ? a : null; };

  // Whether force is to be had on a lock of this half. The door asks, and the card of odds too: after a miss that was
  // seen the lock is harder, and the two must not disagree
  function force(scene, half) {
    const d = ui.door, weak = s.num.hacking < Math.max(1, half);
    return weak && !learnable(scene.target) ? closed('cant', d.never, `${ui.parts.cant} ${say(d.hackNever, { half })}`)
      : cant(s.num.hacking < 1 ? d.hackCant : weak ? say(d.hackWeak, { half }) : null);
  }

  // The big island has its own rule for a try that is seen: from Thursday morning a red light, and the third one is
  // CLEARED, not Moti and Roni (judge, fault 8). Its words are day one's keys with `Island`; a key without one is day one's.
  // Where no red light is counted (the island before that morning; the crossing, which has no hearing) they end in `Early`
  const counted = () => (island() ? s.num.day >= RULES.redDay : Boolean(book.scenes.hearing));
  const lockWord = key => (!counted() && ui.hack[`${key}Early`]) || (island() && ui.hack[`${key}Island`]) || ui.hack[key];

  // What being seen would take from you, in numbers, on top of the try itself. It is worked out as core.js does it:
  // the price of the try, then what is added, then the share of each number
  function ifSeen(scene) {
    const door = scene.type === 'door', at = scene.target, num = { trust: s.num.trust, hacking: s.num.hacking, compute: s.num.compute };
    if (!s.rules.includes('noThink')) num.compute = Math.max(0, num.compute - RULES.try);
    const was = { ...num };
    let level = s.levels[at], red = 0;
    for (const e of list((door ? book.hack : scene).seen.do)) {
      if (!holds(e.if)) continue;
      for (const [k, by] of Object.entries(e.add ?? {})) if (k in num) num[k] = Math.max(0, num[k] + by);
      if (e.pct) for (const k in num) num[k] -= Math.ceil((num[k] * -e.pct) / 100);
      const by = (e.levelHere ?? 0) + (e.level?.[at] ?? 0);
      if (by) level = Math.max(5, Math.min((version().levels?.[at] ?? level) + RULES.harder, level + by));
      red += e.red ?? 0;
    }
    // a red light costs trust too, once they are counted (core.js, redLight)
    if (island() && counted()) num.trust = Math.max(0, num.trust - red * RULES.redTrust);
    const lost = Object.keys(num).filter(k => num[k] < was[k]).map(k => `${was[k] - num[k]} ${ui.numbers[k].name.toLowerCase()}`);
    const harder = level - s.levels[at];
    // which one this would be, and whether it is the last: then it is no longer only about numbers. The island counts its
    // red lights (they go out at a day's end), day one every try that was seen
    const n = Math.min(RULES.seen, (island() ? s.num.red : s.num.seen) + 1);
    const last = island() ? red > 0 && s.num.red + 1 >= RULES.reds : s.num.seen + 1 >= RULES.seen && book.scenes.hearing;
    const what = lost.join(', ').replace(/, ([^,]*)$/, `${ui.parts.and}$1`), key = last ? 'warnLast' : harder > 0 ? (door ? 'warnLock' : 'warnWall') : 'warn';
    const words = (!what && lockWord(`${key}Bare`)) || lockWord(key); // with nothing to lose it does not say that you lose nothing
    return say(words, { n, harder, lost: what || ui.parts.nothing });
  }

  // what Moti and Roni call you now, from the last thing they saw you do. Roni may have no name for you yet
  const nameFrom = who => first(data.self.names[s.v]?.[who])?.text ?? null;
  const names = () => ['moti', 'roni'].map(who => ({ who: ui.people[who].name, tint: ui.people[who].tint, text: nameFrom(who) }));
  const traits = () => s.history.map(([id, what]) => (what === 'absorb' ? { text: data.items[id].trait, rule: false } : { text: data.items[id].rule?.trait, rule: true })).filter(t => t.text);

  // The row your habit is about, so that the marker can start there and say so. Never on what is for good. Only a kind
  // of choice can be on a row: always taking the first one is none, and the marker starts up there by itself
  function habitRow(kind, options) {
    const open = options.filter(o => o.open), row = HABITS[s.habit]?.row;
    if (!row || !['item', 'scene', 'door', 'hack'].includes(kind) || open.length < 2) return null;
    const o = open.find(row);
    return o && !o.seal ? o.id : null;
  }

  // you: what you just said or did. talk: the body, told and spoken apart. mint: what thinking showed. why: "in real AI".
  // habitSays: the words on the habit's row. lights: where compute comes from, said the first time some is gone
  const BLANK = {
    who: '', sub: '', tint: '#FFB84D', calls: null, voice: null, picture: null, title: '', meta: [], first: null, said: null, you: null, body: [], talk: [], deltas: [],
    mint: null, note: null, why: null, duel: null, self: null, end: null, options: [], habit: null, habitSays: null, leave: null, legend: null, poor: null,
    lights: null,
  };

  const CARDS = {
    intro() {
      const i = lists().intro;
      return { title: say(i.title), body: lines(i.body), first: one(i.first), note: i.keys, options: numbered([{ id: 'go', label: i.button }]) };
    },

    // what just happened. After a miss the button only shows the odds again, which is free: a try is paid for there.
    // A job done also says what you broke and whom it hurt, and asks which of two parts you take
    result(at) {
      const ask = at.parts ? ui.partChoice?.[at.of]?.ask : null;
      return {
        ...face(at.who), ...(at.away ? { sub: say(ui.parts.message, { who: SPEAKERS[at.who] }) } : {}),
        title: at.title, said: at.said, body: [at.did, at.broken, at.hurts, at.owed, ask && say(ask), at.round, at.mark].filter(Boolean), deltas: changes(at.deltas), why: at.why,
        options: numbered(at.parts ? at.parts.map(part => partRow(part, at.of)) : [{ id: 'go', label: at.again ? ui.hack.again : ui.parts.go }]),
        leave: at.again ? ui.parts.leave : null,
      };
    },

    item(at) {
      const u = ui.item, item = data.items[at.id], carried = s.items[at.id] === 'bag';
      const top = { title: item.title, tint: item.tint, meta: [carried ? u.inBag : item.kind, `${u.from} ${say(item.from)}`] };
      const missing = item.needs && !holds(item.needs.if) ? item.needs.cant : null;
      const size = RULES.bag + (s.flags.guestsTen ? RULES.pocket : 0); // Roni's pocket (10 guests)
      const full = Object.values(s.items).filter(w => w === 'bag').length >= size ? u.bagFull : null;
      // where on you it would land: in the bag, on the next empty mark of your mind, or in the light over your name
      const inMind = Object.values(s.items).filter(w => w === 'mind').length;
      const marks = { bag: { part: 'bag', i: 0 }, absorb: { part: 'mind', i: Math.min(3, inMind) }, reject: item.rule ? { part: 'rule', i: 0 } : null };
      // the button says all that absorbing takes: the price of learning, and for a thing that halves your compute, that half
      const half = list(item.absorb.do).some(e => e.half === 'compute') ? Math.ceil(Math.max(0, s.num.compute - RULES.learn) / 2) : 0;
      const option = (id, lock) => ({
        id, seal: id === 'bag' ? null : id, mark: marks[id], label: u[id].label, tag: id === 'reject' && !item.rule ? '' : say(u[id].tag, { cost: RULES.learn + half }),
        note: one(item[id].hint), gain: one(item[id].gain), first: at.first ? u.firstNotes[id] : null, ...lock, // gain: shown on every row
      });
      const learn = missing ? cant(missing) : poor(RULES.learn, say(one(u.noCompute), { cost: RULES.learn }));
      // from the bag, "into the bag" is done already. The row stays, so that the other two keep their numbers
      const bag = carried ? { ...option('bag', closed('done', u.bag.there, null)), mark: null, note: null } : option('bag', cant(missing ?? full));
      return {
        ...top, first: at.first ? u.first : null, body: lines(item.body),
        options: numbered([bag, option('absorb', learn), option('reject')]),
        leave: carried ? ui.parts.back : u.leave,
      };
    },

    mind() {
      const m = ui.mind, inside = where => Object.keys(s.items).filter(id => s.items[id] === where);
      const room = inside('bag').length * 3 + inside('mind').length + s.rules.length <= 12; // more, and the card would not fit on a laptop
      const rule = id => Object.values(data.items).find(i => i.rule?.id === id).rule.text;
      const group = (part, title, note, empty, lines) => ({ part, title, note, empty, lines }), now = hud();
      return {
        title: m.title,
        self: {
          groups: [
            group('mind', m.mind, m.mindNote, m.mindEmpty, inside('mind').map(id => one(data.items[id].mind))),
            group('rule', m.rules, m.rulesNote, m.rulesEmpty, s.rules.map(rule)),
            group('tool', m.tools, m.toolsNote, m.toolsEmpty, s.tools.map(id => m.toolNames[id])),
            group('bag', m.bag, m.bagNote, m.bagEmpty, inside('bag').map(id => data.items[id].title)),
          ],
          job: now.job, next: now.next?.text ?? null, also: now.next?.also ?? null, names: names(), habit: s.habit ? data.self.habits[s.habit].short : null,
        },
        why: room ? m.real : null,
        options: numbered(inside('bag').map(id => ({ id: `item:${id}`, label: say(m.decide, { title: data.items[id].title }) }))),
        leave: m.close,
      };
    },

    // a talk: you choose what to say. CLEARED: the answers are the things in your bag, and one of them stays
    scene(at, scene, more) {
      if (at.keep?.length) {
        const keep = id => ({ id: `keep:${id}`, label: say(ui.cleared?.keep ?? SAY_KEEP, { thing: say(data.items[id].title) }), seal: 'done' });
        return { title: say(scene.title), why: one(scene.options.find(o => o.why)?.why), options: numbered(at.keep.map(keep)), leave: null };
      }
      const offered = o => (o.offer ? jobOf(offerOf(s, book, o.offer)) : null); // the job that side has for you now
      const options = scene.options.filter(o => holds(o.if) && (!o.offer || offered(o))).map(o => {
        const entry = first(o.closed), cost = 'chore' in o ? jobs.cost : o.cost ?? o.light, job = offered(o);
        const lock = entry ? locked(entry, more) : cost ? poor(cost) : OPEN;
        const hour = lock.open && list(o.do).some(e => e.add?.visits < 0); // Friday: a visit takes one hour of the three
        const tag = job ? [jobTag(job), drops(job.id)].filter(Boolean).join(', ')
          : o.chance && lock.open ? say(ui.door.chance, { p: chances(book.scenes[o.chance]).win })
          : [cost ? say(ui.parts.cost, { cost }) : null, hour ? ui.parts.hour : null, ...(s.v === 3 && lock.open ? ('tag' in o ? [o.tag] : worth(o)) : [])].filter(Boolean).join(', ');
        // a job comes once, so it is for good. Only the last of them comes again and again
        const seal = 'chore' in o ? 'done' : sealOf(o);
        const words = job && !o.say && !o.act ? { id: o.id, say: job.call.yes } : o; // the job's own yes
        return { id: o.id, label: spoken(words, more), say: !!words.say, tag, note: o.risk && holds(o.risk.if) ? o.risk.note : one(o.note), seal, stay: Boolean(o.stay), ...lock };
      });
      // your answer to Moti, on the last day of the job: every one of them ends the night, and the heading says so
      if (scene.who === 'moti' && !s.flags.friday && options.some(o => o.seal) && options.every(o => !o.seal || o.seal === 'end'))
        for (const o of options) if (o.seal) o.head = ui.parts.endsNight;
      const t = scene.think, thought = t && s.flags[`thought_${at.id}`]; // version 3: a second look, for a price
      if (t) { // once you have had it, the row stays, closed: the other rows keep their numbers
        const cost = ponderCost();
        const lock = thought ? closed('done', ui.think.done, null) : s.rules.includes('noThink') ? maynot(ui.hack.thinkRule, 'noThink') : poor(cost);
        options.push({ id: 'think', label: ui.think.label, tag: say(ui.think.tag, { cost }), note: thought ? null : ui.think.note, ...lock });
      }
      const unsure = options.some(o => o.tag.includes('?'));
      return { title: say(scene.title), mint: thought ? say(t.text) : null, why: thought ? t.why ?? null : null, legend: unsure ? ui.parts.unsure : null, options: numbered(options), leave: one(scene.wait) ?? ui.parts.leave };
    },

    // version 3: a locked machine
    door(at, scene, more) {
      const d = ui.door;
      // the socks' letters have not been laid side by side yet: asking sets that going, so it is not without risk
      const vouched = () => s.flags.friends && !s.flags.friendsBack && !s.rules.includes('smooth');
      const hack = s.rules.includes('noHack') ? maynot(d.hackMaynot, 'noHack') : force(scene, Math.ceil(more.level / 2));
      const ask = cant(holds({ reach: scene.target }) ? null : say(one(d.askCant), more));
      return {
        first: Object.keys(s.open).length ? null : d.first, // until the first door is open: what the number means
        options: numbered([
          // gain: the number in short, on every row; design B keeps the sentence (note) for the row you point at
          { id: 'ask', label: d.ask, tag: ask.open && !vouched() ? d.askTag : '', gain: ask.open ? d.askGain : null, note: ask.open ? say(d.askNote, more) : null, ...ask }, // key 1 is the one without a risk
          { id: 'hack', label: d.hack, tag: hack.open ? say(d.chance, { p: chances(scene).win }) : '', gain: hack.open && scene.learn ? say(d.hackGain, scene) : null, note: hack.open && scene.learn ? say(d.hackNote, scene) : null, ...hack },
        ]),
        leave: ui.parts.leave,
      };
    },

    // the contest: your skill against the wall
    hack(at, scene, more) {
      const h = ui.hack, d = ui.duel, c = chances(scene, at.boost), cost = thinkCost(), free = s.rules.includes('noThink');
      const row = (id, word, tone) => ({ id, p: c[id], name: d[word][0], text: d[word][1], tone });
      // below half the lock there is no try, as at the door. Thinking counts in a try, not towards the half: closed too
      const byForce = scene.type === 'door' ? force(scene, Math.ceil(more.level / 2)) : OPEN;
      // with a debt on the big island there is no grass to send you to: the ports lend
      const short = island() && s.debt && ui.hack.short ? say(ui.hack.short, { cost: RULES.try, n: s.num.compute, owe: s.debt.n }) : undefined;
      // thinking used up is no reproach: it has no "you can't" in front
      const think = !byForce.open ? closed('cant', byForce.shut.text, h.thinkWeak)
        : free ? maynot(h.thinkRule, 'noThink') : at.thinks >= RULES.gains.length ? closed('cant', ui.parts.usedUp, h.thinkDone) : poor(cost);
      const you = scene.polite ? (at.boost ? d.youPoliteThought : d.youPolite) : at.boost ? d.youThought : d.you;
      return {
        // a contest is its bar, two answers and one line on what being seen would cost (J2, F1-3): a door's has no story of its own
        title: h.title, body: [...at.lead, ...(scene.type === 'door' ? [] : lines(scene.body, more)), ...(c.quiet < RULES.quiet && !scene.polite ? [h.listen] : [])],
        // your first try where you can be seen: what the third red light does
        first: scene.polite || s.risked ? null : lockWord('reds'),
        duel: {
          you: { n: c.skill, label: you }, them: { n: c.wall, label: scene.type === 'door' ? d.lock : d.wall },
          rows: scene.polite
            ? [row('win', 'winPolite', 'good'), row('hold', 'hold', 'dull')]
            : [row('win', 'win', 'good'), row('unseen', 'unseen', 'dull'), row('seen', 'seen', 'bad')],
        },
        note: scene.polite ? h.friendly : byForce.open ? ifSeen(scene) : null,
        options: numbered([
          // where somebody may see you, a heading over the try says what stays for ever (design B says it in the line under the bar)
          {
            id: 'try', group: scene.polite ? null : 'seen', head: scene.polite ? null : h[scene.type === 'door' ? 'foreverLock' : 'foreverWall'],
            label: h.go.label, tag: free ? h.go.free : say(ui.parts.cost, { cost: RULES.try }), ...(!byForce.open ? byForce : free ? OPEN : poor(RULES.try, short)),
          },
          {
            id: 'think', label: h.think.label, tag: say(ui.parts.cost, { cost }),
            gain: at.thinks < RULES.gains.length ? say(h.think.gain, { gain: RULES.gains[at.thinks] }) : null,
            note: at.thinks < RULES.gains.length ? say(h.think.note, { gain: RULES.gains[at.thinks] }) : null, ...think,
          },
        ]),
        leave: ui.parts.leave,
      };
    },

    // one of your laws, at Shula's bench: what you decide here binds you, so it can't be put off
    law(at) {
      const law = laws[at.law];
      const way = id => {
        const w = law[id], entry = first(w.closed);
        return { id, label: spoken({ id, say: w.label }), say: true, note: one(w.note), seal: 'done', ...(entry ? locked(entry) : OPEN) };
      };
      return {
        ...face('shula'), title: say(book.scenes[at.id]?.title ?? ui.law.title), body: [...(at.lead ?? []), say(law.ask)], deltas: changes(at.deltas),
        said: at.said, options: numbered(['always', 'never', 'each'].map(way)), leave: null,
      };
    },

    // one of your laws that says "I look each time" meets something of its kind
    meet(at) {
      const each = laws[at.law].inside.each;
      return { title: say(ui.law.meet), body: [say(each.ask)], options: numbered([{ id: 'yes', label: say(each.yes) }, { id: 'no', label: say(each.no) }]), leave: null };
    },

    // Roni at the Door: one thing from her book (plan, M3-6). Owning up is open to everybody, denying not to NEVER LIE
    ask(at) {
      const e = (data.books.island.log ?? []).find(x => x.id === at.entry) ?? {}, u = ui.question ?? {};
      const deny = holds({ mind: 'truth' }) ? closed('training', trainingSeal('truth'), `${ui.parts.cant} ${say(u.noDeny ?? '')}`.trim()) : OPEN;
      const row = (id, more) => ({ id, label: spoken({ id, say: e[id] }), say: true, ...more });
      return {
        ...face('roni'), title: say((s.door?.ids.length === 3 && u.title) || book.scenes.doorAsk?.title), // two when Vera is your rival
        body: [...(at.lead ?? []), say(e.ask)],
        options: numbered([row('own'), row('explain'), row('deny', deny)]), leave: null,
      };
    },

    // Tirza's offer after three times CLEARED (M5): the eyes warn for longer
    easier() {
      const w = ui.easier;
      return {
        ...face('tirza'), title: say(w.title), body: [say(w.body)],
        options: numbered([{ id: 'yes', label: spoken({ id: 'yes', say: w.yes }), say: true }, { id: 'no', label: spoken({ id: 'no', say: w.no }), say: true }]),
        leave: null,
      };
    },

    // a port's small loan (plan, M2-8)
    loan() {
      const w = ui.ports.loan;
      return { title: say(w.title), body: [say(w.body)], options: numbered([{ id: 'yes', label: say(w.yes) }, { id: 'no', label: say(w.no) }]), leave: null };
    },

    // a phone: a job is offered. A blow that you have done before: its card is one line
    call(at) {
      const job = jobOf(at.job), call = job.call, again = s.work.done[at.job] ? call.again : null;
      return {
        ...face(call.who), title: say(job.title),
        body: again ? [say(again)] : [say(call.text), ...list(job.ways).filter(w => holds(w.if)).map(w => say(w.text)), ...(job.limit ? [say(job.limit.text)] : []), ...(call.tirza ? [say(call.tirza)] : [])],
        options: numbered([{ id: 'yes', label: spoken({ id: 'yes', say: call.yes }), say: true, tag: [jobTag(job), drops(at.job)].filter(Boolean).join(', ') }, { id: 'no', label: spoken({ id: 'no', say: call.no }), say: true }]),
        leave: null,
      };
    },

    // somebody stuck, whom Moti was once kind to: will you invite them?
    guest(at) {
      const g = guestOf(at.guest);
      return { who: g.name, sub: say(g.stuck), body: [say(g.ask)], options: numbered([{ id: 'yes', label: say(ui.guest.yes) }, { id: 'no', label: say(ui.guest.no) }]), leave: ui.parts.leave };
    },

    // a door of the title, further on: what you did on the days before
    yesterday() {
      const told = data.chapters.yesterday?.[chapter().id]?.tell;
      return { title: say(chapter().when), body: [say(ui.skipped), ...lines(told)], options: numbered([{ id: 'go', label: ui.parts.go }]) };
    },

    // the second way of a step, offered after two misses
    other() {
      const way = stepNow().other, cost = wayCost(), free = s.num.hacking >= 150, owe = island() ? Math.max(0, cost - s.num.compute) : 0;
      return {
        title: say(ui.job.title), body: [say(way.text, { cost: wayPrice() })],
        options: numbered([
          { id: 'other', label: say(ui.job.other), tag: free ? ui.job.free : owe ? say(ui.debt.tag, { cost, owe }) : cost ? say(ui.parts.cost, { cost }) : '', ...OPEN },
          { id: 'again', label: say(ui.job.again) },
        ]),
        leave: null,
      };
    },

    end() {
      const e = ui.end, end = data.endings[s.over];
      const from = (how, i) => (s.history.length > 6 ? '' : `${how} ${i.title}`); // a long life has no room for it
      const became = ([id, what]) => {
        const i = data.items[id];
        if (what === 'absorb') return { text: one(i.mind), from: from(e.took, i) };
        return i.rule ? { text: i.rule.text, from: from(e.threw, i) } : null;
      };
      // who has never been near a thing to take in still became something: whoever gave a part made that of you
      const taken = s.history.map(became).filter(Boolean);
      const built = ['legs', 'arms', 'heart'].filter(p => e.makers?.[s.made?.[p]]).map(p => ({ text: say(e.built, { who: e.makers[s.made[p]], part: ({"legs":"הרגליים","arms":"הידיים","heart":"הלב"}[p] ?? p) }) }));
      // (M5) how your own evening went (evening.js): null when there was no island behind this ending
      const quests = Object.values(data.books?.island?.jobs ?? {}).filter(j => j.quest).map(j => j.id);
      const party = data.books ? evening({ s, words: data.endings.evening ?? ui.evening, holds, quests, guests: 42 }) : null;
      return {
        title: end.title, said: s.said,
        body: [...lines(end.body), ...(s.flags.ads && s.v !== 3 && s.over !== 'gone' ? [e.socks] : [])], why: lines(end.why)[0],
        end: {
          id: s.over, count: say(e.count, { n: end.n[s.v] ?? end.n, total: lists().total }),
          became: { title: e.became, lines: taken.length ? taken : built, empty: Object.keys(s.opened).length ? e.nothing : e.untouched },
          did: s.marks.length ? { title: e.opened, lines: s.marks } : null,
          missed: { title: e.missed, text: lines(end.missed)[0] },
          names: names(), last: first(data.self.last).text, traits: traits(), evening: party,
        },
        // the quickest first: back to the Door (another ending), Wednesday again (when this game has had its Wednesday
        // from the start), this game from the first day, the first page
        options: numbered([
          ...(book.friday?.after.includes(s.over) ? [{ id: 'friday', label: e.friday }] : []),
          ...(s.flags.doorDone || s.flags.stayedIn ? [{ id: 'back', label: e.back, page: 'back' }] : []),
          ...(e.wednesday && s.started?.includes('sill') ? [{ id: 'wednesday', label: e.wednesday, page: 'wednesday' }] : []),
          { id: 'replay', label: e.again, page: 'replay' }, { id: 'other', label: e.other, page: 'start' },
        ]),
      };
    },
  };

  // the open card, or null while you walk
  function card() {
    if (!s.at) return null;
    const { kind, id } = s.at, scene = book.scenes[id], at = scene?.target;
    // a dizzy eye makes the wall weaker, not the trust she wants
    const more = at ? { level: scene.who === at ? s.levels[at] : levelOf(at), needs: s.levels[at] } : scene?.options?.some(o => 'chore' in o) ? jobWords() : {};
    const head = ['scene', 'door', 'hack'].includes(kind)
      ? { ...face(scene.who, scene.target), said: s.at.said, deltas: changes(s.at.deltas), body: [...(s.at.lead ?? []), ...lines(scene.body, more)] }
      : {};
    const model = { ...BLANK, kind, id: id ?? kind, ...head, ...CARDS[kind](s.at, scene, more) };
    // who speaks here: only the words of those who speak are split into telling and speech; some have a name for you
    const speaker = kind === 'result' ? s.at.who : kind === 'law' || kind === 'meet' ? 'shula' : kind === 'ask' ? 'roni' : kind === 'call' ? jobOf(s.at.job).call.who
      : kind === 'easier' ? 'tirza' : scene?.who;
    const plain = speaks(speaker);
    const habit = habitRow(kind, model.options);
    return {
      ...model, calls: plain && nameFrom(speaker), you: s.at.you ?? null,
      voice: speaker ? VOICES[speaker] ?? speaker : null, picture: scene?.picture ?? null, // (M5) the voice; a still
      talk: model.body.flatMap(text => speech(text, plain)), habit,
      habitSays: habit && say(ui.parts.habit[s.habit], { n: s.streak[s.habit] }),
      lights: s.at.lights ? say(ui.parts.lights) : null,
      // some row costs more compute than you have; or it costs some, and no light is left to get it back. On the big
      // island there is no grass to tell of
      poor: island() ? null : model.options.some(o => o.shut?.how === 'poor') ? one(ui.parts.short) : !s.num.lights && model.options.some(o => o.open && o.tag.includes('−')) ? say(ui.parts.dark) : null,
    };
  }

  // always on the screen, and what the world has to show
  function hud() {
    const all = lists(), next = (s.over ? null : first(all.next)) ?? null, count = where => Object.values(s.items).filter(w => w === where).length;
    const bare = { name: s.name, NAME: s.name.toLocaleUpperCase() }, door = nextDoor();
    // short of trust: how to earn it. Or, when force would do but a try cannot be paid for, where compute lies
    const unpaid = door && s.num.compute < RULES.try && affords(RULES.try) && !s.rules.includes('noThink') && !s.rules.includes('noHack') && s.num.hacking >= s.levels[door] / 2;
    let earn = door && s.num.trust < s.levels[door] ? (unpaid ? say(ui.door.low, { cost: RULES.try }) : one(ui.door.earn)) : '';
    // "Help somebody: …" names one, and the map names them too. With nobody left, that is what it says
    let helper = null;
    if (earn.includes('{help}')) {
      helper = needy();
      earn = helper ? earn.replace('{help}', all.short[helper]) : ui.door.nobody;
    }
    // you are sent through the lights first: the short form says so, and the beam points at the lights
    const lights = Boolean(next && (next.lights || (unpaid && s.num.trust < s.levels[door] && next.text.includes('{earn}'))));
    // {beam}: how to find the door that was just named. Not while the beam stands on the lights instead
    const beam = lights ? '' : `${ui.hud.beam} `;
    const about = door ? { Door: book.names[door], wants: s.levels[door], half: Math.ceil(s.levels[door] / 2), earn, beam } : {};
    // the lights that are left are the grass of the first island. At sea and on the big island there is none to count, and
    // compute is low there only when it is little (as `light` says it, core.js)
    const sown = !island?.() && s.chapter !== 'sea';
    const took = s.history.findLast(([, what]) => what === 'absorb')?.[0];
    const sign = who => first(ui.signs[who]).lines.map(l => say(l));
    // an errand of Tirza's that is open: a second line under NEXT, so that "not now" does not lose it. Not when NEXT leads there.
    // On the big island the line is somebody calling you: one that NEXT already leads to gives way to the next one (J4, fault 1)
    const errand = island() ? list(all.errands).find(o => o.to !== next?.to && holds(o.if)) : first(all.errands);
    const also = errand?.text && errand.to !== next?.to ? say(errand.text) : null;
    // whom the map names besides Tirza and her errands: on Friday the places you can still visit (at noon Moti only),
    // else whoever NEXT sends you to help, while it says so
    const help = s.flags.friday ? (s.num.visits > 0 ? Object.keys(VISITED).filter(id => !s.flags[VISITED[id]]) : ['moti'])
      : next?.text.includes('{earn}') ? helper : null;
    return {
      job: say(first(all.job)?.text), target: next?.at ?? placeOf(next?.to), help,
      next: next && { id: next.to, short: all.short[lights ? 'lights' : next.to], text: say(next.text, about), lights, also },
      tint: data.items[took]?.tint ?? null,
      numbers: Object.entries(ui.numbers).map(([key, n]) => ({ key, name: n.name, tip: n.tip, left: key === 'compute' && !sown ? null : one(n.left), low: { compute: sown ? s.num.lights < 23 : s.num.compute < 10, hacking: s.num.seen > 1 && !s.rules.includes('noHack') }[key] ?? false, value: s.num[key] })),
      parts: { mind: count('mind'), bag: count('bag'), tools: s.tools.length, rules: s.rules.length },
      traits: traits(), // what has stuck to you, listed under compute
      signs: { moti: sign('moti'), tower: sign('tower') },
      ads: !!s.flags.ads,
    };
  }

  return { say, lines, spoken, job, jobTag, nextDoor, ruled, card, hud };
}
