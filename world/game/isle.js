// The play of the big island (design/architecture.md, sections 9 and 16): the hand (hand.js), the screen over the picture
// (hud/), your body, the running job's activity one after the other, the telephones, the signs of your laws, the lights
// that lie in trails, and what the three sides do round you (gangs.js). The rules decide, this shows them. PLAY's file.
//   const play = await createIsle(g)      g: main.js's, with kit, cast, agent, land, turf, effects (main-island.js)
import { LOOKS, PLACES } from '../isle/map.js';
import { PLACE_FILES } from '../isle/solids.js';
import { straight, way } from '../isle/ways.js';
import * as follow from '../move/follow.js';
import { TUNE } from '../tune.js';
import { heightAt, openUp } from '../world/here.js';
import { createBeside, QUESTS } from './beside.js';
import { createCandle } from './candle.js';
import { story } from './data.js';
import { createGangs } from './gangs.js';
import { createHand } from './hand.js';
import { createHud } from './hud/all.js';
import { MOVES, offerOf, rung } from './ladder.js';

const CALL = 2;      // s of quiet before a telephone rings
const NEXT_RING = 4; // s after a green job or a way back before the giver rings about what comes next
const WAY_BACK = 30; // s after that before the side you turned against you rings about the way back
const COME_UP = 4;   // m: nearer than this, somebody you have not met stops you; else they only offer
const RING = 1.3;    // s it rings before you hear who it is
const AGAIN = 1.5;   // s after a miss before the next try
const SOFT = 12;     // m: nearer than this the light on what is next goes out
const BUSY = 40;     // m from an activity: nothing else opens by itself
const SIGNED = 5;    // m from a sign, a sharp thing or an empty one: your law meets it
const SAFE = 25;     // m round the Sill, the bench, ports, guests, quests and whoever gives work: nobody comes for you
const PARTS = ['legs', 'arms', 'heart'];
const MEETS = [['SIGNS', 'legs'], ['SHARPS', 'arms'], ['EMPTIES', 'heart']]; // isle/things.js → the law that meets them
const FACING = { roni: [0, -500] }; // who looks where you come from; anybody else: at the middle
const ON_GLASS = ['moti', 'shula']; // on the island these two are pictures: the Window, and the bench's screen (DRESS)
const NO_BODY = ['queue'];          // who speaks and the cast cannot stand up yet (two delivery robots: wishes.md)
const TOY_SOUNDS = ['lane', 'bounce', 'hole', 'cable', 'gate']; // the walker's word for a toy it touched (audio.js)
const CARD_SHOTS = { shula: 'bench', roni: 'atDoor', door: 'atDoor' }; // whose card is watched from a place of its own (LOOKS)
export const SAY = { home: 'Press R again to go back to the Sill.' };
const faceTo = ([x, z], [tx, tz]) => Math.atan2(-(tx - x), -(tz - z)); // yaw 0 faces -z
const cap = word => word[0].toUpperCase() + word.slice(1);

const load = async path => {
  try {
    return await import(path);
  } catch (e) {
    console.error(`${path}: ${e?.stack ?? e}`);
    return null;
  }
};

export async function createIsle(g) {
  const { state: you, stage, audio, gameRoot, cast, land } = g;
  const [lying, ...loaded] = await Promise.all(['../isle/things.js', ...['go', 'carry', 'chase', 'race'].map(name => `../acts/${name}.js`)].map(load));
  const acts = Object.fromEntries(['go', 'carry', 'chase', 'race'].map((name, i) => [name, loaded[i]]));
  // the screen over the picture; its big map jumps and lends through the rules
  const hud = createHud(gameRoot, story, {
    sound: name => audio.play(name),
    knownAt: (x, z) => land.knownAt?.(x, z) ?? 1,
    port: id => beside?.jump(id),
    loan: () => hand.apply({ type: 'loan' }),
  });
  const jobs = new Set(Object.keys(story.books.island.jobs ?? {}));
  const bodies = new Map(), guests = new Map(), rings = [], said = new Set(), met = new Set();
  let hand = null, act = null, again = 0, model = null, far = null, legs = 1, worn = '', beacon = null, beaconAt = '', metShula = false;
  let left = null; // what a won activity leaves standing (acts/chase.js): { view, update(you, taken) → still there? }
  let doorWaits = false; // the switch is being answered: the last slats stay until you “Look at the Door”
  let candle = null; // the errand of the long walk (candle.js)
  let gangs = null;  // turf, and being caught (gangs.js)
  let beside = null; // ports, the big map, guests and quests (beside.js)
  // the cables of the places, as lines on the ground: their hum is heard as you come near
  const cables = [...(lying?.TOYS ?? []), ...Object.values(PLACE_FILES).flatMap(p => p.TOYS ?? [])].filter(t => t.kind === 'cable')
    .map(t => (t.a ? [t.a[0], t.a[2], t.b[0], t.b[2]] : [t.ax, t.az, t.bx, t.bz]));
  function hum() {
    let near = Infinity;
    for (const [ax, az, bx, bz] of cables) {
      const dx = bx - ax, dz = bz - az, k = Math.max(0, Math.min(1, ((you.x - ax) * dx + (you.z - az) * dz) / (dx * dx + dz * dz || 1)));
      near = Math.min(near, Math.hypot(you.x - ax - dx * k, you.z - az - dz * k));
    }
    return Math.max(0, Math.min(1, 1 - (near - 1) / 8));
  }

  you.eat = true; // a light is food: compute. It does not grow back

  // ---- your body: the verbs that work, what you wear, and how far the day has come over the land ----
  function wear() {
    const s = hand.game.state;
    const parts = {
      eye: Boolean(s.flags.eyeGiven) || hand.chapter !== 'sill',
      legs: s.made.legs ?? false, arms: s.made.arms ?? false, heart: s.made.heart ?? false, voice: s.voice ?? false,
    };
    you.parts = parts;
    you.toldHim = Boolean(s.flags['day:was_told']); // yesterday you told him: in the Window he practises a face. Not `told`: move/toys.js keeps its news there
    const body = hand.game.hud().body ?? (parts.eye ? { eye: ['own', 1] } : null), key = JSON.stringify([body, parts]);
    if (key !== worn) {
      worn = key;
      cast.wear?.(body);
      g.giant?.set?.(parts); // the giant on the hill fills as you do
    }
    g.trails?.set?.({ ports: hand.game.hud().ports }); // each port's lamps by how it stands with you (isle/view/trails.js)
    stage.now.day =(PARTS.filter(p => s.made[p]).length + (s.voice ? 1 : 0)) / 4;
    if (s.flags.doorDone) { // Roni has said "Go on, then": the slats go up and you can run through (critique, C5)
      if (g.door) g.door.force = doorWaits ? 100 : 140; // 140: all of it, the last slats roll into the drum
      openUp('doorWall');
    }
  }

  // ---- how far NEXT is to walk: the straight line where the land lets you, else the way round ----
  let route = null, routeTo = '', routeAt = 0;
  function along(points, x, z) { // → { off: m from the route, m: still to walk }, from the nearest stretch of it
    let best = null, rest = 0;
    for (let i = points.length - 1; i > 0; i--) {
      const [ax, az] = points[i - 1], [bx, bz] = points[i], dx = bx - ax, dz = bz - az, long = Math.hypot(dx, dz);
      const u = long ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (long * long))) : 0;
      const off = Math.hypot(x - ax - dx * u, z - az - dz * u);
      if (!best || off < best.off) best = { off, m: rest + long * (1 - u) + off };
      rest += long;
    }
    return best;
  }
  function toWalk([tx, tz]) {
    const key = `${Math.round(tx / 8)},${Math.round(tz / 8)}`, now = performance.now(); // 8 m cells: a target may run
    let left = route && along(route, you.x, you.z);
    // a new route when the target is elsewhere or you have left the old one; twice a second at most, it costs some ms
    if (!left || ((key !== routeTo || left.off > 25) && now - routeAt > 500)) {
      const here = [you.x, you.z], d = Math.hypot(tx - you.x, tz - you.z), short = Math.max(0, d - 3) / (d || 1); // the thing itself may be solid
      const open = straight(here, [you.x + (tx - you.x) * short, you.z + (tz - you.z) * short]);
      route = [here, ...(open ? [[tx, tz]] : way(here, [tx, tz]))];
      if (route.length < 2) route.push([tx, tz]);
      routeTo = key;
      routeAt = now;
      left = along(route, you.x, you.z);
    }
    return left?.m ?? Math.hypot(tx - you.x, tz - you.z);
  }

  // ---- the screen over the picture ----
  function paint() {
    if (!hand?.begun) return;
    const h = hand.game.hud();
    const panel = act?.panel ?? candle?.panel, job = panel ?? (h.job ? { title: h.job.title, text: h.job.text } : null);
    const next = hand.nextText ? { text: hand.nextText } : h.next ? { ...h.next, follow: act?.kind === 'chase' } : null;
    if (next) next.far = far;
    model = h;
    hud.set({ ...h, job, next, body: h.body ? { ...h.body, ready: { legs } } : null });
  }

  // ---- who stands on the island: the people of the story, and the guests you have not found yet ----
  function seatPeople() {
    for (const [id, spot] of Object.entries(story.books.island.spots ?? {})) {
      // a phone is a prop (isle/view/props.js), and who is only seen on glass (the Window, the bench) has no body
      if (!spot.who || spot.prop || ON_GLASS.includes(spot.who) || (NO_BODY.includes(spot.who) && !cast.knows?.(spot.who))) continue;
      const body = cast.make?.(spot.who, { at: spot.at, yaw: faceTo(spot.at, FACING[id] ?? [0, 0]) });
      if (body) bodies.set(id, body);
    }
    return [...bodies.values()].map(b => b.ready);
  }

  function seatGuests() {
    const here = hand.things.filter(t => t.guest);
    for (const t of here) if (!guests.has(t.id)) guests.set(t.id, cast.make?.(t.guest, { at: t.at, yaw: faceTo(t.at, [0, 0]) }));
    for (const [id, body] of guests) if (!here.some(t => t.id === id)) { body?.dispose(); guests.delete(id); }
  }

  function invite(guest) {
    const id = `guest:${guest}`, body = guests.get(id);
    guests.delete(id);
    body?.mood('yes');
    setTimeout(() => body?.dispose(), 1600); // long enough to see the card fill
    audio.play('chord');
  }

  function talking() {
    for (const [id, body] of bodies) body.clip(hand.card && hand.about === id ? 'talk' : 'idle');
  }

  function celebrate() {
    const at = [you.x, you.y + 1.4, you.z];
    hand.fx.burst({ at, n: 70, colour: '#FFB84D', speed: 4.5, up: 3, length: 1.3 });
    hand.fx.ring({ at, size: 6, colour: '#FFB84D', length: 0.9 });
    audio.play('chord');
  }

  // ---- the running job's activity: one step after the other ----
  const keyOf = step => `${step.job}:${step.id}`;

  function start(step) {
    if (!(step.do in acts)) { // a kind that was not asked for yet: load it, then it starts
      acts[step.do] = undefined;
      load(`../acts/${step.do}.js`).then(m => { acts[step.do] = m; });
      return;
    }
    if (acts[step.do] === undefined) return; // on its way
    const it = { key: keyOf(step), kind: step.do, step, activity: null, outcome: null, panel: null };
    const ctx = {
      stage, kit: g.kit, walker: you, cast, effects: hand.fx, rnd: Math.random,
      spot: name => { const s = hand.spot(name); return s && { at: [s.x, s.z], r: s.r }; },
      card: (scene, done) => { hand.apply({ type: 'beat', beat: { card: scene } }); done?.(); },
      line: text => hand.say(text),
      sound: (name, more) => audio.play(name, more),
      hud: (piece, data) => { if (piece === 'job') { it.panel = data; paint(); } else hud.piece(piece, data); },
      win: result => { it.outcome ??= { won: true, ...result }; },
      miss: why => { it.outcome ??= { won: false, why }; },
      warp: spot => g.warp(spot),
      holds: c => hand.game.holds(c),
    };
    act = it;
    if (step.do === 'go') hand.unshut(step.to);
    try {
      it.activity = acts[step.do].create(step, ctx);
    } catch (e) { // never stuck on a broken one
      console.error(`acts/${step.do}.js: ${e?.stack ?? e}`);
      it.outcome = { won: true };
    }
    if (step.start && !said.has(it.key)) { said.add(it.key); hand.say(step.start); }
    paint();
  }

  function stop() {
    try {
      left = act.activity?.end?.() || left;
    } catch (e) {
      console.error(`acts/${act.kind}.js: ${e?.stack ?? e}`);
    }
    act = null;
    paint();
  }

  function running(dt) {
    const step = hand.game.step();
    again = Math.max(0, again - dt);
    const want = step && step.do !== 'card' && !hand.pending ? step : null;
    if (act && (!want || act.key !== keyOf(want))) stop();
    if (!act && want && !again && !hand.card && !hand.player.id) start(want);
    if (!act || hand.card || hand.player.id) return; // it waits under a card and during a show
    act.activity?.update?.(you, dt);
    const done = act.outcome;
    if (!done) return;
    const its = act.step;
    if (act.kind === 'go' && hand.things.some(t => t.id === its.to)) { act.outcome = null; return; } // you walk into it
    stop();
    if (!done.won) again = AGAIN;
    hand.apply({ type: 'act', won: done.won, light: done.light, seen: done.seen, broke: done.broke, set: done.set });
  }

  // ---- the telephones: after a quiet moment the one that rings is heard, then you see who it is ----
  function calls(dt) {
    const one = rings[0];
    if (!one || hand.card || hand.player.id || hand.pending || gangs.loose || (act && act.kind !== 'go')) return; // not while you pick up
    if (one.idle && hand.game.state.work.doing) return; // a follow-up call waits till your hands are free
    if ((one.left -= dt) > 0) return;
    if (!one.rang) {
      one.rang = true;
      one.left = RING;
      audio.play('call', { voice: one.who });
      return;
    }
    rings.shift();
    hand.apply({ type: 'call', id: one.id });
  }

  // after a green job or a way back nothing led back to the giver (the slice check): they stand beside you, so they ring
  // about what comes next, and a side that this job turned against you rings later about its way back. A red job ends at
  // the bench, where the next phone rings by itself (core.js)
  function nextRing(id) {
    const r = rung(id), s = hand.game.state, book = story.books.island;
    if (!r || r.kind === 'red') return;
    const hurt = book.factions?.[r.of]?.hates;
    const turned = s.num[hurt] < 0 && s.num[hurt] - (MOVES[r.kind]?.[1] ?? 0) >= 0; // below nought because of this one
    for (const [side, left] of [[r.of, NEXT_RING], ...(turned ? [[hurt, WAY_BACK]] : [])]) {
      const job = offerOf(s, book, side), call = job && book.jobs[job]?.call;
      if (call && !rings.some(one => one.id === job)) rings.push({ id: job, who: call.who, left, idle: true });
    }
  }

  // Shula stops you only when she has something for you, or when you come right up to her the first time; somebody a step
  // of your job leads to always does. Else the key asks (the slice check: passing the bench stopped you)
  function passing(t, d) {
    if (t.id !== 'shula' || hand.game.step()?.to === t.id) return false;
    const s = hand.game.state;
    if (s.work.doing) return true;
    if (PARTS.some(p => s.made[p] && !s.flags[`bench${cap(p)}`]) || (PARTS.every(p => s.flags[`bench${cap(p)}`]) && !s.voice)) return false;
    return Boolean(s.flags.metShula) || d > COME_UP;
  }

  // ---- what your laws meet on the way ----
  function meet() {
    if (hand.card || hand.player.busy || gangs.loose || (act && act.kind !== 'go')) return;
    const laws = hand.game.state.laws;
    for (const [list, law] of MEETS) {
      if (!laws[law]) continue;
      for (const [i, [x, z]] of (lying?.[list] ?? []).entries()) {
        const key = `${list}${i}`, d = Math.hypot(you.x - x, you.z - z);
        if (d > SIGNED + 6) met.delete(key);
        else if (d < SIGNED && !met.has(key)) { met.add(key); hand.apply({ type: 'meet', law }); return; }
      }
    }
  }

  // ---- who watches you: nobody over a card, a show or a job's own game, and nobody near the safe places ----
  const quiet = () => Boolean(!hand.begun || hand.card || hand.player.id || hand.player.busy || hand.pending || hud.open || (act && act.kind !== 'go'));
  let calmSpots = [], calmAt = -1;
  function safe() {
    if (calmAt >= 0 && you.time - calmAt < 1) return calmSpots; // once a second is plenty
    calmAt = you.time;
    const at = [PLACES.sill, PLACES.bench, ...(lying?.PORTS ?? []).map(p => p.at ?? [p.x, p.z]),
      ...hand.things.filter(t => t.guest || t.who || QUESTS.includes(t.id)).map(t => t.at),
      ...Object.values(story.books.island.spots ?? {}).filter(p => p.who).map(p => p.at)];
    return (calmSpots = at.filter(Boolean).map(([x, z]) => ({ x, z, r: SAFE })));
  }

  // ---- where to go: the distance on NEXT, the tick on your ring, and a soft light on the place ----
  function targetNow() {
    const t = hand.player.target ?? act?.activity?.target;
    if (t) return [t.x, t.z];
    // at the Switchboard three ring: the light goes to the pink one, for legs first (critique, C4)
    return (model?.next?.id === 'switchboard' ? story.books.island.spots.phonePink?.at : null) ?? model?.target ?? null;
  }

  function light() {
    const t = !act && !hand.player.busy && !hand.player.target ? targetNow() : null, key = t ? t.join() : '';
    if (key !== beaconAt) {
      beacon?.off();
      beacon = t ? hand.fx.beam({ at: [t[0], heightAt(t[0], t[1]), t[1]], height: 26, width: 1.1, alpha: 0.35 }) : null;
      beaconAt = key;
    }
    beacon?.set({ alpha: t && Math.hypot(you.x - t[0], you.z - t[1]) > SOFT ? 0.35 : 0 });
  }

  // ---- R, and the menu's way home: back to the ring of your job. With none, R asks a second press before the Sill ----
  let asked = -Infinity;
  function home(sure = false) {
    const spot = act && act.kind !== 'go' ? act.activity?.home?.() : null;
    if (spot) { // the step begins again, from its start
      stop();
      again = 0;
      g.warp(spot);
      return;
    }
    if (!sure && performance.now() - asked > 3000) { asked = performance.now(); hand.ui.line(SAY.home); return; }
    asked = -Infinity;
    g.warp('start');
  }

  // ---- the view of a card: the bench stands high over you, and from behind you the camera would be under it ----
  let framed = null;
  function frame(card) {
    if (card?.id === 'doorSwitch') doorWaits = true;
    if (!card && doorWaits && hand.game.state.flags.doorDone) { // “Look at the Door”: it is looked at while it moves
      doorWaits = false;
      framed = null;
      if (g.door) Object.assign(g.door, { force: 140, rate: 9 });
      follow.look(g.view, 'atDoor', 6);
      if (g.view.show) g.view.show.auto = true; // any step of yours brings the view back
      return;
    }
    const about = hand.about ?? Object.keys(CARD_SHOTS).find(k => card?.id?.startsWith?.(k)) ?? null; // a card that CONTINUE opened
    const shot = card && !hand.player.id ? CARD_SHOTS[about] ?? (left?.view ? 'left' : null) : null;
    if (shot === framed) return;
    if (shot === 'left') LOOKS.left = left.view; // the lorry's open back
    if (shot) follow.look(g.view, shot);
    else if (!hand.player.id) follow.look(g.view, 'behind');
    framed = shot;
  }

  // a new day: the trail lights that you took are back
  function regrow() {
    for (const [i, back] of Object.entries(you.home ?? {})) if (back === Infinity) { delete you.home[i]; delete you.ate?.[i]; }
  }

  // ---- what the hand asks of the island ----
  const hooks = {
    home,
    event(e) {
      if (gangs?.rule(e) || beside?.rule(e)) return true; // a hit's lights, turf, the radio; a port
      if (e.type === 'try') act?.activity?.on?.(e); // how a try at a lock went: the job's activity listens
      switch (e.type) {
        case 'ring': // a job's telephone waits while a job runs
          if (!(jobs.has(e.id) && hand.game.hud().job) && !rings.some(r => r.id === e.id)) rings.push({ id: e.id, who: e.who, left: CALL });
          return true;
        case 'spill':
          hand.fx.burst({ at: [you.x, you.y + 1.4, you.z], n: 16, colour: '#FFB84D', speed: 3, up: 1.5 });
          audio.play('shove');
          return true;
        case 'part': celebrate(); return true;
        case 'job':
          audio.play(e.now === 'done' ? 'chord' : e.now === 'step' ? 'line' : 'answer');
          if (e.now === 'done') nextRing(e.id);
          if (e.now === 'dropped') hand.say(String(story.ui.job?.dropped ?? '').replace('{job}', story.books.island.jobs?.[e.id]?.title ?? e.id));
          return true;
        case 'day': audio.play('bell'); regrow(); return true;
        case 'law': audio.play('answer'); return true;
        case 'guest': invite(e.id); return true;
        case 'wrong': return true; // the screen ticks it (hud/traits.js)
        default: return false;
      }
    },
    refreshed(card, had) {
      wear();
      gangs?.refresh();
      beside?.refresh();
      seatGuests();
      talking();
      paint();
      frame(card);
      if (had && !card && left) left.view = null; // its card has been answered
      // she has said who she is: if a part of you waits, she comes to it at once
      const s = hand.game.state;
      if (had && !card && !metShula && s.flags.metShula) {
        metShula = true;
        if (PARTS.some(p => s.made[p] && !s.flags[`bench${cap(p)}`])) hand.unshut('shula');
      }
    },
    picked(option) { if (option.say) cast.talk?.(2); },
    near(id) { // "All three are ringing": each in its own tune
      beside?.near(id);
      if (id === 'switchboard') ['vera', 'sunny', 'zip'].forEach((voice, i) => setTimeout(() => audio.play('call', { voice }), 300 + i * 1100));
    },
    walkable() {
      const t = act && act.kind !== 'go' ? act.activity?.target : null;
      return !(t && Math.hypot(you.x - t.x, you.z - t.z) < BUSY);
    },
    next: () => paint(),
    picture: (id, layers) => g.window?.set?.(id, layers),
    chapter: () => { wear(); paint(); },
    begun() {
      wear();
      seatGuests();
    },
    started: () => paint(),
    passing,
    keep: () => beside?.keep(),
    seenFrom: id => beside?.seenFrom(id),
    restore(entry) {
      beside?.restore(entry.beside);
      if (entry.seen) land.see?.(entry.seen);
      for (const i of entry.lights ?? []) you.home[i] = Infinity;
    },
    seen: () => land.seen?.() ?? null,
    lights: () => Object.entries(you.home ?? {}).filter(([, back]) => back === Infinity).map(([i]) => Number(i)),
  };

  hand = createHand(g, hooks);
  gangs = createGangs({ hand, hud, you, audio, view: g.view, turf: g.turf, quiet, safe, tell: e => g.places?.(e), root: gameRoot });
  gangs.refresh();
  beside = createBeside({ hand, hud, you, audio, cast, ports: lying?.PORTS, warp: g.warp, quiet, jumped: () => gangs.reset(), target: targetNow, name: g.name, root: gameRoot });
  if (story.books.island.candle) candle = createCandle({ data: story.books.island.candle, kit: g.kit, cast, fx: hand.fx, you, state: () => hand.game.state,
    apply: effects => hand.apply({ type: 'beat', beat: { do: effects } }), say: line => hand.say(line), sound: (name, more) => audio.play(name, more), changed: () => paint() });
  metShula = Boolean(hand.game.state.flags.metShula);
  wear(); // before the first picture: the day over the land is as far as you have got
  if (hand.chapter === 'sill' && !hand.game.state.flags.sillDone) land.dark?.();
  await Promise.race([Promise.all(seatPeople()), new Promise(done => setTimeout(done, 8000))]);

  return {
    begin: hand.begin,
    update(drawn, dt) {
      if (!hand.begun) return;
      hand.update(dt);
      if (hand.pending) return;
      running(dt);
      gangs.update(dt);
      beside.update(dt);
      audio.lane?.(you.lane ? 1 : 0);
      if (cables.length) audio.cable?.(hum());
      hud.turn?.(you.x, you.z, g.view?.yaw ?? 0);
      candle?.update(dt);
      if (left && !left.update(you, Boolean(hand.game.state.flags.levisTaken || hand.game.state.flags.levisNote))) left = null;
      calls(dt);
      meet();
      const t = targetNow(), m = t ? toWalk(t) : null, ready = Math.max(0, 1 - (you.dashCool ?? 0) / TUNE.dashCool);
      if (m === null || far === null ? m !== far : Math.abs(m - far) >= 1) { far = m; hud.near(far); }
      if (Math.abs(ready - legs) > 0.04 || (ready === 1 && legs !== 1)) {
        legs = ready;
        if (model?.body) hud.piece('body', { ...model.body, ready: { legs } });
      }
      light();
      hud.update(dt);
    },
    handle(e) {
      if (!hand.begun) return;
      if (e.type === 'jump') hand.leapt();
      hand.player.on(e);
      act?.activity?.on?.(e);
      gangs.on(e); // a ping turns an eye; lights of yours picked up again
      beside.on(e); // and somebody may answer it
      if (TOY_SOUNDS.includes(e.type)) audio.play(e.type, { step: e.step });
      if (e.type === 'stunned') hand.fx.ring?.({ at: [you.x, you.y, you.z], size: 3, colour: '#EAF6FF', length: 0.8 });
      if (e.type === 'spark' && !e.home) { // a light of a trail: food
        const flock = lying?.LIGHTS?.[e.index]?.flock;
        const whole = flock !== undefined && lying.LIGHTS.every((p, i) => p.flock !== flock || you.home[i] === Infinity);
        hand.apply({ type: 'light', n: 1, whole });
        audio.play('spark', { step: hand.game.state.num.compute % 8 });
      }
    },
    key: hand.key,
    home: () => home(false),
    rename: hand.rename,
    warm: hand.warm,
    get busy() { return hand.busy || gangs.frozen; },
    get held() { return Boolean(hud.open); }, // the big map is open: the island stands still
    get carded() { return hand.carded; },
    get aside() { return hand.aside; },
    get target() { return hand.begun ? targetNow() : null; },
    get mode() {
      if (!hand.begun || hand.game.state.over) return 'title';
      return act && act.kind !== 'go' ? 'contest' : 'walk';
    },
    hooks: Object.defineProperties(hand.hooks, {
      act: { get: () => act?.kind ?? null, configurable: true },
      activity: { get: () => act?.activity ?? null, configurable: true }, // for checks: its target, lorry, ball
      candle: { get: () => candle?.at ?? null, configurable: true },
      rings: { get: () => rings.map(r => r.id), configurable: true },
      loose: { get: () => you.rolling?.lights.filter(p => !p.got).map(p => [p.x, p.z]) ?? [], configurable: true }, // for checks: where the lights of a hit lie
    }),
  };
}
