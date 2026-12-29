// Beside the road on the big island (plan, M2-8 and M2-9): the ports and what the big map is told, the guests and the
// side quests (seen, met, what answers a ping) and what a finished quest leaves behind (THREE OF YOU's map is the
// rules' `hud().asks`; here the three stand at the phones). The rules decide (port, loan:
// core.js), this shows it. PLAY's file.
//   const beside = createBeside({ hand, hud, you, audio, cast, stage, ports, warp, quiet, jumped, target, name })
//     ports: isle/things.js PORTS (DRESS)   jumped(): a jump, whoever watched lets go
//     target(): where NEXT points. The maps' ring is told here, at every moment
//   beside.update(dt)   beside.on(walkerEvent)   beside.rule(ruleEvent) → was it ours?   beside.refresh()
//   beside.jump(id) (the big map)   beside.near(thingId)   beside.seenFrom(thingId) → m   beside.keep() / restore(saved)
import { PLACES } from '../isle/map.js';
import { heightAt } from '../world/here.js';
import { story } from './data.js';

export const QUESTS = ['letter', 'queue', 'song', 'three', 'kevin', 'books', 'scary', 'dial', 'old', 'bottle', 'forum', 'readme']; // by the ids of their spots
const AT_PORT = 2.5, LEFT_PORT = 6;   // m: walked up to a port, and gone from it
const SEEN = 60;                      // m: a quest or a guest shows its name from here, and is on your map
const NUDGE = 40;                     // m: somebody with a question is said once, from here (J2, fault 6)
const RINGS = 60;                     // m: a guest you have not met, when Tirza rings (DEAR TIRZA'S gift)
const HELLO = 30, FAR_HELLO = 80;     // m round the Sill: Moti's hello, and how far you must have been
const HOME = 60;                      // m round the Sill, its port (54 m from the middle) with it: a jump starts from home
const PING = 40;                      // m: what answers a ping, at most
const ANSWERS = 6;                    // s between two answers
const PHONES = ['phoneWhite', 'phonePink', 'phoneViolet'];

export const SAY = {
  ping: {
    guest: '"המ?" אומר מישהו.', quest: 'משהו עונה משם.', eye: 'העין מסתובבת למקום שבו היית.',
    thief: 'משהו קופץ.', seller: '"מישהו קרא לי?!"', moti: '"שמעתי את זה!" אומר מוטי.', shula: '"המ," אומרת שולה.',
    vera: '"כן," אומרת ורה. "כן."', zip: '"פה!" עונים המון אנשים.', sunny: '"שלחת פינג אליי? אליי? מכולם?"',
    tirza: '"שוב אתה!"',
  },
  hello: '"שלום, {name}!" אומר מוטי. עוד לפני שאמרת משהו.',
  rings: 'תרצה מצלצלת. מישהו שעוד לא פגשת נמצא בסביבה.',
  // what nothing else points at: a guest, a port that does not know you, and the port that a phone call signed you in at
  nudge: 'למישהו שם יש שאלה אליך.',
  port: 'פורט. מספיק לגשת אליו פעם אחת, ומאז אפשר לקפוץ אליו בחזרה.',
  phoned: '{place} has your name now. Jump there from your map for five lights, or run, and find some on the way.',
  phonedFree: '{place} has your name now. Your first jump is free: jump there from your map.',
};
Object.assign(SAY, {"ping":{"guest":"\"המ?\" אומר מישהו.","quest":"משהו עונה משם.","eye":"העין מסתובבת למקום שבו היית.","thief":"משהו קופץ.","seller":"\"מישהו קרא לי?!\"","moti":"\"שמעתי את זה!\" אומר מוטי.","shula":"\"המ,\" אומרת שולה.","vera":"\"כן,\" אומרת ורה. \"כן.\"","zip":"\"פה!\" עונים המון אנשים.","sunny":"\"שלחת פינג אליי? אליי? מכולם?\"","tirza":"\"שוב אתה!\""},"hello":"\"שלום, {name}!\" אומר מוטי. עוד לפני שאמרת משהו.","rings":"תרצה מצלצלת. מישהו שעוד לא פגשת נמצא בסביבה.","nudge":"למישהו שם יש שאלה אליך.","port":"פורט. מספיק לגשת אליו פעם אחת, ומאז אפשר לקפוץ אליו בחזרה.","phoned":"{place}: השם שלך כבר רשום שם. אפשר לקפוץ לשם מהמפה תמורת חמישה אורות, או לרוץ, ולמצוא כמה בדרך.","phonedFree":"{place}: השם שלך כבר רשום שם. הקפיצה הראשונה בחינם: אפשר לקפוץ לשם מהמפה."});

const fill = (text, values) => String(text ?? '').replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all);
const dist = (you, [x, z]) => Math.hypot(you.x - x, you.z - z);

export function createBeside({ hand, hud, you, audio, cast, stage, ports = [], warp, quiet, jumped, target, name }) {
  const book = () => story.books.island, state = () => hand.game.state;
  const at = ports.map(p => ({ id: p.id, name: p.name ?? p.id, at: p.at ?? [p.x, p.z] }));
  const met = new Set(), seen = new Set(), spotted = new Set(), rung_ = new Set(), copies = [];
  let portSaid = false;
  let visit = null, answered = 0, clock = 0, told = '', tick = 0, hello = false, going = null;
  let phoned = null; // { text, wait }: told a little later, or the job's own first line would lie over it at once

  const done = id => Boolean(state().work?.done?.[id]);
  const rules = () => hand.game.hud().ports ?? null; // the rules' word on the ports: [{ id, signed, cost }]
  const line = text => { if (text) hand.say(text); };
  const atPort = (r = 5) => at.find(p => dist(you, p.at) < r) ?? null;
  const guests = () => hand.things.filter(t => t.guest);
  const quests = () => hand.things.filter(t => QUESTS.includes(t.id));
  const spotAt = id => book().spots?.[id]?.at ?? null;
  // where a jump starts from: the port you stand at, or home. The map's prices and the jump both ask this
  const from = () => atPort()?.id ?? (dist(you, PLACES.sill) < HOME ? 'sill' : null);

  // ---- a jump: the picture goes dark, you are there, it comes back. CLEARED: it goes white, as its card says (the state
  // `dark`: you wake where you are put) ----
  const shade = (on, white = false) => hud.piece('dark', on ? { why: 'wake', to: 1, secs: 0.18, white } : null);
  function arrive(id, cost, woken = false, first = false) {
    const p = at.find(one => one.id === id);
    if (!p) return;
    shade(true, woken);
    going = { p, cost, woken, first, left: woken ? 1.1 : .22 }; // woken: CLEARED, the white holds a moment
  }
  function there({ p, cost, woken, first }) {
    // 2 m from it, towards the middle of the island: its back is to the land's edge
    const [x, z] = p.at, long = Math.hypot(x, z) || 1;
    const to = { x: x - (x / long) * 2.2, z: z - (z / long) * 2.2 };
    warp({ ...to, heading: Math.atan2(x / long, z / long) });
    visit = p.id; // you are at it: it does not ask you in again
    jumped?.();
    if (!woken) {
      audio.play('chord');
      line(fill(cost ? story.ui.ports?.jump : first ? story.ui.ports?.firstJump : story.ui.ports?.free, { place: p.name }));
    }
    shade(false);
  }

  // ---- the ring on the maps is where NEXT points, also while all else waits: a race goes from gate to gate ----
  let ringed = '';
  function ring() {
    const next = target?.() ?? null, key = next ? `${Math.round(next[0])},${Math.round(next[1])}` : '';
    if (key === ringed) return;
    ringed = key;
    hud.piece('map', { next });
  }

  // ---- the big map: ports, the guests you have met, the quests you have seen ----
  function states() {
    const list = rules() ?? [];
    const home = done('letter') && from() === 'sill'; // DEAR RONI: every jump from the Sill is free
    return at.map(p => {
      const q = list.find(one => one.id === p.id), here = dist(you, p.at) < 5, cost = home && q?.cost > 0 ? 0 : q?.cost;
      const stateOf = here ? 'here' : cost === null ? 'shut' : !q?.signed ? 'new' : cost === 0 ? 'free' : 'known'; // never signed: walk there first, friend or not
      return { id: p.id, at: p.at, name: p.name, state: stateOf, signed: Boolean(q?.signed), cost: cost ?? null };
    });
  }
  function map() {
    const s = state(), jobs = book().jobs ?? {};
    // and the two that the forum stones named (SIGNED: M.)
    const list = (book().guests ?? []).filter(one => met.has(one.id) || spotted.has(one.id) || s.guests?.includes(one.id) || s.stones?.includes(one.id));
    const part = {
      ...(rules() ? { ports: states() } : {}),
      met: list.map(one => ({ id: one.id, at: one.at, name: one.name })),
      quests: [...seen].map(id => ({ at: spotAt(id), title: jobs[id]?.title ?? book().spots?.[id]?.label ?? id, done: done(id) })).filter(q => q.at),
    };
    const text = JSON.stringify(part);
    if (text === told) return;
    told = text;
    hud.piece('map', part);
  }

  // ---- what a finished quest leaves behind (bible, plan section 9) ----
  function gifts() {
    // what the feet and the places show of it (move/toys.js: AFTER YOU opens the queue gates; isle/view/places). M4: the
    // plant is a bounce pad ('thin' grew, 'water' filled up), the lit way is lit, the ping reaches farther, stepping
    // stones cross the lake, a bottle comes, the stones name two guests, a broken bridge holds
    const flags = state().flags, left = {
      queue: done('queue'), letter: done('letter'), song: done('song'), three: done('three') && (flags.threeCircle ? 'circle' : true), kevin: done('kevin'),
      books: done('books') && (flags.booksThin ? 'thin' : 'water'), scary: done('scary'), dial: done('dial'), old: done('old'),
      bottle: done('bottle'), forum: done('forum'), readme: done('readme'),
      bottleToday: hand.things.some(t => t.id === 'bottle:daily'), // today's bottle lies on its sand (RULES, DRESS)
    };
    if (Object.values(left).some(Boolean)) you.gifts = { ...you.gifts, ...left };
    if (done('letter')) { // DEAR RONI: Moti says hello by your name, each time you come home
      const d = dist(you, PLACES.sill);
      if (d > FAR_HELLO) hello = true;
      else if (hello && d < HELLO) { hello = false; line(fill(SAY.hello, { name: name?.() || 'you' })); }
    }
    if (done('song')) { // TIRZA'S RING: she rings when a guest you have not met is near
      const g = guests().find(t => !met.has(t.guest) && !rung_.has(t.guest) && dist(you, t.at) < RINGS);
      if (g) { rung_.add(g.guest); audio.play('call', { voice: 'tirza' }); line(story.ui.island?.songRing ?? SAY.rings); }
    }
    if (done('three') && !copies.length && cast?.make) { // THREE OF YOU: the three stand at the phones, clear of them
      for (const id of PHONES) {
        const p = spotAt(id);
        if (p) copies.push(cast.make('chr_you', { at: [p[0] + 4, p[1] + 13], yaw: Math.PI }));
      }
    }
  }

  // ---- DOES SHE STILL ASK?: afterwards the old one sits at the Window (spot oldUp) and looks into the glass ----
  // DRESS's model of it, as it sits at the Cache (isle/view/places/cache.js)
  let oldThere = false;
  function oldAtWindow() {
    const t = !oldThere && hand.things.find(one => one.id === 'oldUp');
    if (!t || !stage?.scene) return;
    oldThere = true;
    const [x, z] = t.at, [wx, wz] = spotAt('moti') ?? PLACES.sill;
    import('../isle/view/toys.js').then(async m => {
      const parts = await m.pieces(stage.scene, 'prop_cache');
      if (parts[2]) m.bake(stage, 'old at the window', parts, [[2, x, heightAt(x, z) + .05, z, Math.atan2(wx - x, wz - z), 1.5]], { rim: [1, .85, .55, .5], self: .3 });
    }).catch(e => console.warn(`beside: the old one did not come: ${e?.message ?? e}`));
  }

  // ---- what is near you and not on NEXT: said once ----
  function point() {
    // what you are reading, and the job you are on, come first: this line used to wipe the answer of the thin book
    const wait = hand.reading || Boolean(hand.game.state.work?.doing);
    for (const g of guests()) {
      const d = dist(you, g.at);
      if (d < SEEN) spotted.add(g.guest);
      if (wait || d > NUDGE || d < 8 || met.has(g.guest) || rung_.has(g.guest)) continue;
      rung_.add(g.guest);
      hand.fx.ring?.({ at: [g.at[0], (g.y ?? you.y) + 1.2, g.at[1]], size: 6, colour: '#8FF5E1', length: 1.4 });
      line(SAY.nudge);
      return;
    }
    const near = !wait && !portSaid && (rules() ?? []).find(q => !q.signed && at.some(p => p.id === q.id && dist(you, p.at) < NUDGE && dist(you, p.at) > 8));
    if (near) { portSaid = true; line(SAY.port); }
  }

  // ---- a ping: the nearest thing that it reaches answers ----
  function ping(e) {
    if (e.far || clock < answered || quiet()) return;
    const r = Math.min(e.r ?? 25, PING), x = e.x ?? you.x, z = e.z ?? you.z;
    const near = ([ax, az]) => Math.hypot(ax - x, az - z);
    const found = [
      ...guests().map(t => ({ at: t.at, key: 'guest' })),
      ...quests().filter(t => !done(t.id)).map(t => ({ at: t.at, key: 'quest' })),
      ...Object.values(book().spots ?? {}).filter(p => p.who && SAY.ping[p.who]).map(p => ({ at: p.at, key: p.who })),
    ].filter(one => near(one.at) <= r).sort((a, b) => near(a.at) - near(b.at))[0];
    if (!found) return;
    answered = clock + ANSWERS;
    hand.fx.ring?.({ at: [found.at[0], (hand.things.find(t => t.at === found.at)?.y ?? you.y) + 1.2, found.at[1]], size: 5, colour: '#8FF5E1', length: 1.1 });
    line(story.ui.ping?.[found.key] ?? SAY.ping[found.key]);
  }

  return {
    update(dt) {
      clock += dt;
      ring();
      if (going && (going.left -= dt) <= 0) { const g = going; going = null; there(g); }
      if (phoned && !hand.card && (phoned.wait -= dt) <= 0) { line(phoned.text); phoned = null; }
      const busy = quiet();
      // walking up to a port: it signs you in, washes you, and lends you light when you have none (core.js)
      const p = rules() ? atPort(AT_PORT) : null;
      if (p && !busy && visit !== p.id) { visit = p.id; hand.apply({ type: 'port', id: p.id, here: true, from: p.id }); }
      else if (visit && !atPort(LEFT_PORT)) visit = null;
      if ((tick -= dt) > 0) return;
      tick = .5;
      if (busy) return;
      for (const t of quests()) if (dist(you, t.at) < SEEN) seen.add(t.id);
      gifts();
      oldAtWindow();
      point();
      map();
    },
    on(e) { if (e.type === 'ping') ping(e); },
    rule(e) {
      if (e.type === 'washed') {
        audio.play('washed');
        line(story.ui.troubles?.seller?.washed);
        return true;
      }
      if (e.type !== 'port') return false;
      const words = story.ui.ports ?? {};
      if (e.now === 'signed') { // by walking up to it, or by saying yes on the phone: then the job starts with a choice
        audio.play('answer');
        const p = at.find(one => one.id === e.id);
        const free = !state().flags.jumped; // the first jump is free (core.js jumpCost)
        if (p && dist(you, p.at) > 12) phoned = { text: fill(free ? SAY.phonedFree : SAY.phoned, { place: p.name }), wait: 6 };
        else line(free ? words.firstFree : words.first);
      } else if (e.now === 'shut') line(words.shut); else if (e.now === 'jump') arrive(e.id, e.cost, false, e.first);
      else if (e.now === 'poor') line(fill(words.poor, { n: e.cost, compute: state().num.compute }));
      told = '';
      return true;
    },
    refresh() { told = ''; tick = 0; },
    // the big map's jump
    jump(id) {
      if (!rules() || going) return;
      const start = from(); // DEAR RONI: to and from the Sill
      hand.apply({ type: 'port', id, ...(start ? { from: start } : {}) });
    },
    near(id) { if (String(id).startsWith('guest:')) met.add(String(id).slice(6)); },
    // CLEARED: you wake at the last port that you were at
    wake(id) { arrive(at.some(p => p.id === id) ? id : 'bench', 0, true); },
    seenFrom: id => (QUESTS.includes(id) || String(id).startsWith('guest:') ? SEEN : 0),
    keep: () => ({ beside: { met: [...met], seen: [...seen], spotted: [...spotted] } }),
    restore(saved) {
      for (const id of saved?.met ?? []) met.add(id);
      for (const id of saved?.seen ?? []) seen.add(id);
      for (const id of saved?.spotted ?? []) spotted.add(id);
    },
  };
}
