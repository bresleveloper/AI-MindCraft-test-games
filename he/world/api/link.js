// THE LINK between the game and a set of screens (docs/visual-comm/plan-b.md, packets A0 and A4). It knows no rule
// and draws nothing. The ten rules it keeps are in plan-b.md, 3.2.
import { API, INTENTS, LIVE, MOMENTS, SERVICES, STATES, wrong } from './contract.js';
export { API };

const freeze = v => { if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); Object.values(v).forEach(freeze); } return v; };
// the intents whose last value the game may ask for at any time (game.last)
const STANDS = ['move', 'jump', 'cover', 'frame', 'pause'];

// check: look at every message (tests, ?check=1). tape: a list that gets every message. report: where a mistake goes
export function createLink({ check = false, tape = null, report = text => console.error(text), clock = () => performance.now() } = {}) {
  const now = new Map(), said = new Map(), ears = new Map(), hands = new Map(), later = [], given = {};
  const last = new Map(), takers = []; // takers: who has an intent for itself for a while (game.take)
  let telling = 0, hello = null; // hello: the set says it before the world is there to take it, so it is kept
  const holds = intent => t => t.intents.includes(intent) && t.awake();

  const look = (kind, all, name, data) => {
    if (!(name in all)) { report(`api: no such ${kind}: ${name}`); return false; }
    if (check && !(kind === 'state' && data === null)) {
      const shape = all[name], bad = shape === null ? (data === undefined || data === null ? [] : [`${name}: takes no data`]) : wrong(shape, data, name);
      if (bad.length) report(`api: ${kind} ${bad.slice(0, 6).join('; ')}`);
    }
    return true;
  };
  const plain = (name, v) => { // rule 2
    try { return structuredClone(v); } catch { report(`api: ${name} is not plain data`); return JSON.parse(JSON.stringify(v)); }
  };
  const note = (kind, name, data) => tape?.push({ t: Math.round(clock()), kind, name, data });
  const call = (fn, data, name) => { // rule 1: a screen that fails does not stop the game
    telling++;
    try { fn(data); } catch (e) { report(`api: a screen failed at ${name}: ${e?.stack ?? e}`); } finally { telling--; }
  };
  const carry = (intent, data) => {
    // whoever has taken it for a while hears first, the newest of them first; one that says false lets it through
    for (const t of takers.filter(holds(intent)).reverse()) if (t.fn(intent, data) !== false) return true;
    const take = hands.get(intent);
    if (!take && intent === 'hello') { hello = [plain(intent, data)]; return undefined; } // for the first on('hello')
    return take ? take(data) !== false : false; // a handler that says nothing has taken it
  };
  const flush = () => { while (!telling && later.length) carry(...later.shift()); };
  const spread = (name, data) => {
    for (const fn of [...(ears.get(name) ?? [])]) call(fn, data, name);
    flush();
  };

  const game = {
    tell(name, model = null) {
      if (!look('state', STATES, name, model)) return;
      const live = LIVE.includes(name), text = live || model === null ? null : JSON.stringify(model);
      if (model === null ? (now.get(name) ?? null) === null : !live && said.get(name) === text) return; // nothing new
      // a copy, desk and boat too: what `check` freezes is never a thing of the game's own, however deep it lies
      const copy = model === null ? null : plain(name, model);
      if (check) freeze(copy);
      now.set(name, copy);
      said.set(name, text);
      if (!live) note('state', name, copy);
      spread(name, copy);
    },
    say(kind, data) {
      if (!look('moment', MOMENTS, kind, data)) return;
      const copy = plain(kind, data);
      note('moment', kind, copy);
      spread(kind, copy);
    },
    on(intent, take) {
      if (!(intent in INTENTS)) { report(`api: no such intent: ${intent}`); return () => {}; }
      if (hands.has(intent)) report(`api: ${intent} has two handlers`);
      hands.set(intent, take);
      if (intent === 'hello' && hello) { // given at once, inside on(): the handler's own things must be there already
        later.push(['hello', ...hello]);
        hello = null;
        flush();
      }
      return () => { if (hands.get(intent) === take) hands.delete(intent); };
    },
    // these intents are fn(intent, data)'s for as long as awake() says so: an activity, while you are at it. → give them back
    take(intents, fn, awake = () => true) {
      const mine = { intents, fn, awake };
      takers.push(mine);
      return () => { const i = takers.indexOf(mine); if (i >= 0) takers.splice(i, 1); };
    },
    taken: intent => takers.some(holds(intent)),
    last: intent => last.get(intent) ?? null, // of STANDS: as it was sent last, taken or not
    give(services) {
      for (const name of Object.keys(services)) if (!SERVICES.includes(name)) report(`api: no such service: ${name}`);
      Object.assign(given, services);
    },
    now: name => now.get(name) ?? null,
  };

  const screens = {
    // a state: called at once with what is true now (or null), then at each change. A moment: when it happens. → stop listening
    on(name, hear) {
      if (!(name in STATES) && !(name in MOMENTS)) { report(`api: nothing is called ${name}`); return () => {}; }
      if (!ears.has(name)) ears.set(name, new Set());
      ears.get(name).add(hear);
      if (name in STATES) { call(hear, now.get(name) ?? null, name); flush(); }
      return () => ears.get(name).delete(hear);
    },
    now: name => now.get(name) ?? null,
    // → true: the game took it. false: it did nothing. undefined: not given yet (sent while the game was telling, it comes
    // right after; a hello that nobody takes yet, it comes with the first who does)
    send(intent, data) {
      if (!look('intent', INTENTS, intent, data)) return false;
      note('intent', intent, data ?? null);
      if (STANDS.includes(intent)) last.set(intent, data);
      if (telling) { later.push([intent, data]); return undefined; }
      return carry(intent, data);
    },
  };
  for (const name of SERVICES) screens[name] = (...args) => (given[name] ? given[name](...args) : null);
  return { game, screens };
}
