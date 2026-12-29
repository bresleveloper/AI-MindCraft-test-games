// The play of the big island (design/architecture.md, sections 9 and 16): the hand (hand.js), what stands on the screen
// (told over the link, g.link; a set of screens draws it), your body, the running job's activity one after the other,
// the telephones, the signs of your laws, the lights that lie in trails, what the three sides do round you (gangs.js)
// and your races with HAT (cast/hat.js). The rules decide, this shows them. It touches no page. PLAY's file.
//   const play = await createIsle(g)      g: main.js's, with kit, cast, agent, land, turf, effects (main-island.js)
import { createHat } from '../cast/hat.js';
import { BLOCKS, LOOKS, PLACES, STAIR, TURF_INK, turfAt } from '../isle/map.js';
import { underRim } from '../isle/places/links.js';
import { PLACE_FILES } from '../isle/solids.js';
import { straight, way } from '../isle/ways.js';
import { DUSTY, startDusty } from '../move/dusty.js';
import * as follow from '../move/follow.js';
import { TUNE } from '../tune.js';
import { createTag, hang } from '../view/names.js';
import { heightAt, openUp } from '../world/here.js';
import { createBeside, QUESTS } from './beside.js';
import { createCandle } from './candle.js';
import { story } from './data.js';
import { createGangs } from './gangs.js';
import { createHand } from './hand.js';
import { MOVES, offerOf, rung } from './ladder.js';
import { createSprints } from './sprints.js';
import { createVoice, heard } from './voice.js';

export const linked = true; // a set of screens draws this world (docs/visual-comm/plan-b.md, 3.8)

const CALL = 2;      // s of quiet before a telephone rings
const NEXT_RING = 30; // s after a job before its next offer rings: not one more card in the row (judge M3, fault 8)
const WAY_BACK = 60;  // s after a job before the side you turned against you rings about the way back
const GIFT = 20;      // s of walking before what you did comes back by phone (fault 5)
const REST = 8;       // s after one call before the next may ring
const LIT = 9;        // m: in THE BLACKOUT you see so far round you, and no farther (fault 1)
const GLOOM = 0.4;    // how much of its veil a set lays over the island's own dark: your glowing cables show through
const COME_UP = 4;   // m: nearer than this, somebody you have not met stops you; else they only offer
const BREATHER = 12; // m of walking after a card has closed: till then nothing new opens or rings by itself (M5)
const HAIL = 14, HAILED = 2.5; // m at which the little one by the bench speaks up · s before its card may open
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
const TOY_SOUNDS = ['lane', 'bounce', 'hole', 'gate', 'bonk']; // the walker's word for a toy it touched (audio.js)
const CARD_SHOTS = { shula: 'bench', roni: 'atDoor', door: 'atDoor', moti: 'window' }; // whose card is watched from a place of its own (LOOKS)
const FACE = [-11, 104, 612, 14];   // Moti's face on the Window: the tail of his bubble is on it (J2, F2-4)
const CALLERS = ['vera', 'zip', 'sunny']; // who comes to you when they speak on a card from out of sight
const EARSHOT = 22;                 // m: this near, somebody is in the picture already
export const SAY = {
  home: 'לחיצה נוספת על R מחזירה לאדן החלון.',
  // a race with HAT (cast/hat.js): who speaks, what there is to do, and the count at its end
  hat: 'VERSION 2',
  race: 'Get past it: every light that you reach first is yours.',
  won: 'You took {you} of this trail and VERSION 2 took {hat}. The trail is yours: three lights more.',
  lost: 'VERSION 2 took {hat} of this trail and you took {you}.',
  // on Dusty (M4-4): its two minutes on the clock
  dusty: 'DUSTY',
  dustyRide: 'It sweeps up every light on the way. Arrows: steer. Space: get off.',
};
Object.assign(SAY, {"home":"לחיצה נוספת על R מחזירה לאדן החלון.","hat":"גרסה 2","race":"לעקוף אותו: כל אור שתגיע אליו ראשון שלך.","won":"מהשביל הזה: {you} אצלך, {hat} אצל גרסה 2. השביל שלך: עוד שלושה אורות.","lost":"מהשביל הזה: {hat} אצל גרסה 2, {you} אצלך.","dusty":"פירור","dustyRide":"הוא שואב כל אור בדרך. חצים: לנהוג. רווח: לרדת."});
const GIFTS = { badge: 'wardens', tunnels: 'strays', express: 'socks' };
const DARK = 10; // s the drill switches you off
const TALK = 3.2; // s: a caption of a race waits until the one before has been read
const faceTo = ([x, z], [tx, tz]) => Math.atan2(-(tx - x), -(tz - z)); // yaw 0 faces -z
const cap = word => word[0].toUpperCase() + word.slice(1);

// ---- three small questions that the tests ask too (test/island.test.js, test/hat.test.js) ----
// The words of a moment (ui.json `moments`). A day begins as a part goes on at the bench: the first in the evening, then
// Thursday's morning and its noon (judge, fault 7)
export const momentLine = (moments, id, n) => (id === 'day' && moments?.[['dayMorning', 'dayNoon'][n - 2]]) || moments?.[id];
// on the Long Stair and at the Door on top of it no job rings: it is hundreds of metres from all of them
export const onStair = (x, z) => Math.abs(x) < STAIR.x && z < STAIR.z0;
// HAT may come to race: not in the second a job ends, and never while another HAT is still to be seen.
// now, job: when the last job ended, raced: when a HAT last raced (all in s of the walker's clock)
const HAT_WAIT = 30; // s after a job
const HAT_GONE = 20; // s after a race: on a marked line its figure runs on till its own time is up, and 2.5 s (sprints.js)
export const hatOut = (now, raced) => now - raced < HAT_GONE;
export const hatMayCome = (now, job, raced) => now - job >= HAT_WAIT && !hatOut(now, raced);

const load = async path => {
  try {
    return await import(path);
  } catch (e) {
    console.error(`${path}: ${e?.stack ?? e}`);
    return null;
  }
};

export async function createIsle(g) {
  const { state: you, stage, audio, cast, land, link } = g;
  const [lying, ...loaded] = await Promise.all(['../isle/things.js', ...['go', 'carry', 'chase', 'race'].map(name => `../acts/${name}.js`)].map(load));
  const acts = Object.fromEntries(['go', 'carry', 'chase', 'race'].map((name, i) => [name, loaded[i]]));
  // what stands on the screen, by the name of each piece of it: parts of the big map, who watches you, what happens once,
  // and states under their own names (spill, stickers, sprint, dark)
  const hud = {
    piece(name, data) {
      if (name === 'map') hand.ui.map.set(data);
      else if (name === 'edge') link.tell('watch', data.watch);
      else if (name === 'hit' || name === 'radio' || name === 'cleared') link.say(name, data);
      else link.tell(name, data);
    },
  };
  link.on('port', ({ id }) => { beside?.jump(id); }); // the big map jumps and lends: the rules decide
  link.on('loan', () => { hand.apply({ type: 'loan' }); });
  const mapOpen = () => { const p = link.last('pause'); return Boolean(p?.on && p.why === 'map'); }; // the island holds
  const jobs = new Set(Object.keys(story.books.island.jobs ?? {}));
  // HAT: when it comes, what it eats, copies and says is its own (cast/hat.js); here that is heard, shown and paid
  const hat = createHat({ holds: c => hand.game.holds(c), lines: () => story.books.island.hat ?? [] });
  // where HAT runs, for a set that points at it when it is far
  g.where?.add('hat', () => { const at = hat.racing ? hat.at : null; return at ? [at[0], heightAt(at[0], at[1]) + 1.2, at[1], 1] : null; });
  const talk = []; // captions of a race that wait for their turn: two at most
  function chat(text, score = false) {
    talk.push({ text, score, born: performance.now() });
    while (talk.length > 2) hand.ui.note(talk.shift().text); // the older ones go only into the log
  }
  let after = false, ruling = false; // the meeting's beats that look away wait for the end of the race · the rule is up
  let called = false; // you have used F, and somebody near is no reason to say it any more
  let walked = BREATHER, last = null; // m walked since the last card closed (the BREATHER) · where you were
  let littleAt = 'little', hailed = -Infinity; // the spot the little one's body stands by · when it spoke up
  let jobDone = -Infinity, hatRan = -Infinity; // when the last job ended · when a HAT last raced (hatMayCome)
  let filmed = false; // the Window shows the still of a card
  let talked = -Infinity, met1 = 0; // met1: when the show of the first meeting began
  const bodies = new Map(), guests = new Map(), rings = [], said = new Set(), met = new Set();
  let hand = null, act = null, again = 0, model = null, far = null, legs = 1, worn = '', beacon = null, beaconAt = '', metShula = false;
  let sent = null; // the state `hud` as it was last told
  let left = null; // what a won activity leaves standing (acts/chase.js): { view, update(you, taken) → still there? }
  let doorWaits = false; // the switch is being answered: the last slats stay until you “Look at the Door”
  let candle = null; // the errand of the long walk (candle.js)
  let gangs = null;  // turf, and being caught (gangs.js)
  let beside = null; // ports, the big map, guests and quests (beside.js)
  let sounds = null; // the sounds that a voice of your own is made of (voice.js)
  let sprints = null; // HAT's three marked lines, with its time on a sign (sprints.js)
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
      hat: Boolean(s.flags.hatMet), // on the giant's head (isle/view/giant.js)
    };
    you.parts = parts;
    you.toldHim = Boolean(s.flags['day:was_told']); // yesterday you told him: in the Window he practises a face. Not `told`: move/toys.js keeps its news there
    const powers = hand.game.hud().powers; // what friends have given you: the walker and the places read it
    if (powers) you.gifts = { ...you.gifts, ...powers };
    const body = hand.game.hud().body ?? (parts.eye ? { eye: ['own', 1] } : null), key = JSON.stringify([body, parts]);
    if (key !== worn) {
      worn = key;
      cast.wear?.(body);
      g.giant?.set?.(parts); // the giant on the hill fills as you do
    }
    g.trails?.set?.({ ports: hand.game.hud().ports }); // each port's lamps by how it stands with you (isle/view/trails.js)
    stage.now.day =(PARTS.filter(p => s.made[p]).length + (s.voice ? 1 : 0)) / 4;
    if (dayWas !== null && stage.now.day > dayWas) slatIn = 6; // one part more: one slat of the Door goes up
    dayWas = stage.now.day;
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
  const steps = m => (m === null ? null : Math.max(5, Math.round(m / 5) * 5)); // the metres on NEXT move in steps of 5
  function paint() {
    if (!hand?.begun) return;
    const h = hand.game.hud();
    const left = you.ride ? Math.ceil(you.ride.left) : 0;
    const onDusty = you.ride ? { title: SAY.dusty, text: SAY.dustyRide, time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` } : null;
    const next = hand.nextText ? { text: hand.nextText } : h.next ? { ...h.next, follow: act?.kind === 'chase' } : null;
    if (next) next.far = steps(far);
    model = h;
    // the panel of an activity stands in the job's place (the state `job`); the job itself goes whole, but one that nothing
    // takes from you by its name alone: the menu has no way to give that one back
    const must = h.job && story.books.island.jobs?.[h.job.id]?.must, body = h.body ? { ...h.body, ready: { legs } } : null;
    link.tell('job', onDusty ?? (act?.panel ? { ...act.panel, act: true } : null) ?? candle?.panel ?? null);
    link.tell('body', body);
    hand.ui.hud(sent = { ...h, job: must ? h.job.title : h.job, next, body });
  }

  // ---- THE ONE WHO STAYED ends on the island (plan, M3-7): while its end card is up, the party is laid round it (the
  // state `out`: your friend HAT at the window, else the party and after a while the garage; a set draws it) ----
  let bare = false;
  function stayed() {
    const on = hand.card?.end?.id === 'stayed';
    if (on === bare) return;
    bare = on;
    const friend = hand.game.state.flags.hatFriend ? { still: 'stayed-hat' } : null;
    link.tell('out', on ? { cue: null, eye: [], talkers: [], wrong: null, window: friend, stayed: true } : null);
  }

  // ---- THE DRILL (story-4): ten black seconds before its card: no picture, no sound, and no key presses anything away ----
  let black = false, drilled = false;
  function drill() {
    if (hand.card?.id !== 'drillBlack') { drilled = false; return; }
    if (black || drilled) return;
    black = true;
    link.tell('dark', { why: 'drill', to: 1, secs: 0, white: false });
    const back = link.take(['move', 'jump', 'press', 'open', 'leave', 'pick', 'mind', 'home', 'rename'], () => {});
    const muted = g.muted?.() ?? false;
    audio.mute?.(true);
    setTimeout(() => {
      link.tell('dark', null);
      back();
      audio.mute?.(muted);
      black = false;
      drilled = true;
    }, DARK * 1000);
  }

  // ---- who stands on the island: the people of the story, and the guests you have not found yet ----
  function seatPeople() {
    for (const [id, spot] of Object.entries(story.books.island.spots ?? {})) {
      // a phone is a prop (isle/view/props.js), and who is only seen on glass (the Window, the bench) has no body. The
      // little one has one body for its two places (littleStands)
      if (!spot.who || spot.prop || ON_GLASS.includes(spot.who) || (NO_BODY.includes(spot.who) && !cast.knows?.(spot.who)) || id === 'littleBench') continue;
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
  }

  // HAT sits on the first step of the Long Stair while the rules have its spot there (plan, M3-7), a body of its own
  let sitter = null;
  function hatSits() {
    const spot = story.books.island.spots?.hatStair;
    // not while another HAT is out, on a trail or on a marked line: two hats at once are one too many
    const away = hatOut(you.time, hatRan) && !(hand.card && hand.about === 'hatStair');
    const on = Boolean(spot && !away && hand.things.some(t => t.id === 'hatStair') && cast.knows?.('hat'));
    if (on && !sitter) sitter = cast.make('hat', { at: spot.at, yaw: faceTo(spot.at, [spot.at[0], spot.at[1] + 30]), name: false }); // it looks down the way up; the spot's label names it
    else if (!on && sitter) { sitter.dispose(); sitter = null; }
    sitter?.mood(hand.card && hand.about === 'hatStair' ? 'talk' : 'idle');
  }

  function talking() {
    const about = hand.about === 'littleBench' ? 'little' : hand.about; // one body, two places
    for (const [id, body] of bodies) body.clip(hand.card && about === id ? 'talk' : 'idle');
  }

  // ---- the little one (M5): from your first part until it has met you it stands by the bench, else on the Sill. Where
  // it stands is where its body is. Met by the bench, it walks about there, and goes home to the Sill out of your sight
  function littleStands() {
    const spots = story.books.island.spots ?? {}, want = hand.things.some(t => t.id === 'littleBench') ? 'littleBench' : 'little';
    const body = bodies.get('little'), spot = spots[want];
    if (want === littleAt || !body || !spot) return;
    if (want === 'little' && Math.hypot(you.x - spots.littleBench.at[0], you.z - spots.littleBench.at[1]) < 60) return;
    body.dispose();
    bodies.set('little', cast.make('little', { at: spot.at, yaw: faceTo(spot.at, FACING.little ?? [0, 0]) }));
    littleAt = want;
  }
  // by the bench it speaks up before its card, and its words stay on top of the card (model.lead)
  function hail() {
    const at = story.books.island.spots?.littleBench?.at, line = story.books.island.shows?.littleThere?.[0]?.line;
    if (!at || !line) return;
    if (hand.card && hand.about === 'littleBench' && !hand.card.lead && you.time - hailed < 30) {
      hand.leadIn({ who: 'little', said: null, lines: [line], talk: [{ kind: 'told', text: line }], deltas: [], why: null, banner: null });
    }
    if (hand.game.state.flags.littleThere || hand.card || hand.player.id || racing() || you.ride) return;
    if (!hand.things.some(t => t.id === 'littleBench') || Math.hypot(you.x - at[0], you.z - at[1]) > HAIL) return;
    hailed = you.time;
    hand.player.play('littleThere');
  }

  // ---- Shula begins (M5): you leave the bench with your first part, and a little on she speaks first ----
  function shulaCalls() {
    const s = hand.game.state, at = story.books.island.spots?.shula?.at;
    if (!at || s.flags.shulaCalls || s.flags.shulaKnew || !s.flags.metShula || hand.card || hand.player.id || racing()) return;
    const d = Math.hypot(you.x - at[0], you.z - at[1]);
    if (d > 16 && d < 60 && PARTS.some(p => s.flags[`bench${cap(p)}`])) hand.player.play('shulaCalls');
  }

  // ---- Dusty carries you (M4-4; move/dusty.js drives it): it sets off when the card is closed, and while it carries you
  // nothing opens by itself and no telephone rings ----
  let wantRide = false, rideLeft = 0;
  function dusty() {
    if (wantRide && !hand.card && !hand.player.id && !hand.pending) {
      wantRide = false;
      startDusty(you, { at: DUSTY.at, thanked: Boolean(hand.game.state.flags.dustyThanked) });
    }
    const left = you.ride ? Math.ceil(you.ride.left) : 0;
    if (left !== rideLeft) { rideLeft = left; paint(); }
  }

  function celebrate() {
    const at = [you.x, you.y + 1.4, you.z];
    hand.fx.burst({ at, n: 70, colour: '#FFB84D', speed: 4.5, up: 3, length: 1.3 });
    hand.fx.ring({ at, size: 6, colour: '#FFB84D', length: 0.9 });
  }

  // ---- down in a gap (README's bridge): the camera goes over your head and near, and back when you are out ----
  let above = null; // the pitch and distance you had
  function rim(dt) {
    const v = g.view, deep = underRim(you.x, you.y, you.z);
    if (!v || (!deep && !above)) return;
    if (deep) above ??= { pitch: v.pitch, dist: v.dist };
    const to = deep ? { pitch: TUNE.camPitchMax * Math.PI / 180, dist: Math.min(above.dist, 8) } : above, k = Math.min(1, dt * 3);
    v.pitch += (to.pitch - v.pitch) * k;
    v.dist += (to.dist - v.dist) * k;
    if (!deep && Math.abs(v.pitch - above.pitch) < .005 && Math.abs(v.dist - above.dist) < .05) { Object.assign(v, above); above = null; }
  }

  // ---- the twelve moments (M5): view/effects.js draws and sounds each; here its small words are said, the rare ones
  // each time, the others the first time (words: what fills them; quiet: none). The music takes the colour of whose
  // ground you stand on (audio.land) ----
  const RARE = ['part', 'slat', 'guest', 'cleared', 'day'], SMALL = ['hit', 'dash', 'cable'];
  let told = new Set(), turned = null, slatIn = 0, dayWas = null, landWas = '';
  // effects.js holds one moment at a time, a contest's the greatest: a rare one that comes with it waits (s left of it)
  let busy = 0;
  const due = [];
  function moment(id, at, words) {
    if (busy > 0 && RARE.includes(id)) { due.push([id, at, words]); return; }
    if (!SMALL.includes(id)) busy = 2;
    g.effects?.moment?.(id, at);
    const line = !words?.quiet && momentLine(story.ui.moments, id, words?.n);
    if (!line || (told.has(id) && !RARE.includes(id))) return;
    told.add(id);
    hand.say(line.replace(/\{(\w+)\}/g, (all, key) => words?.[key] ?? all));
  }
  function ground(dt) {
    const side = turfAt(you.x, you.z, hand.game.state.num), key = `${side}:${stage.now.day}`;
    if (key !== landWas) { landWas = key; audio.land?.(side, stage.now.day); }
    busy = Math.max(0, busy - dt);
    if (slatIn > 0 && (slatIn -= dt) <= 0) moment('slat', [0, -560]); // the Door, after your part has its moment
    if (!busy && due.length && !hand.player.id) moment(...due.shift());
    if (turned && !busy && !hand.card && !hand.player.id) {
      const b = BLOCKS.find(one => one.id === turned.block), colour = turned.by === 'socks' ? TURF_INK.dot : TURF_INK[turned.by];
      turned = null;
      moment('block', b && { x: b.x, z: b.z, r: b.r, colour });
    }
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
      stage, kit: g.kit, walker: you, cast, effects: hand.fx, rnd: Math.random, link: g.link,
      title: hand.game.hud().job?.title, // the job's name, over an activity that has none of its own
      spot: name => { const s = hand.spot(name); return s && { at: [s.x, s.z], r: s.r }; },
      card: (scene, done) => { hand.apply({ type: 'beat', beat: { card: scene } }); done?.(); },
      line: text => hand.say(text),
      sound: (name, more) => audio.play(name, more),
      hud: (piece, data) => { if (piece === 'job') { it.panel = data; paint(); } else hud.piece(piece, data); },
      win: result => { it.outcome ??= { won: true, ...result }; },
      miss: why => { it.outcome ??= { won: false, why }; },
      warp: spot => g.warp(spot),
      holds: c => hand.game.holds(c),
      // a name of its own over a place in the world (carry's resting places); hidden while the activity waits
      sign: text => { const s = createTag(text, 'thing'); (it.tags ??= []).push(s); return s; },
      hang: (sprite, x, y, z) => { hang(sprite, stage, x, y, z, 1); sprite.place?.(stage); },
    };
    act = it;
    if (step.do === 'go') hand.unshut(step.to);
    // the clocks get shorter (M5): 3 % per job done, 15 % at most, never under 4 s. Not on hold: shorter is easier there
    const cut = step.do !== 'hold' && step.time ? Math.min(.15, .03 * hand.game.state.num.jobsDone) : 0;
    try {
      it.activity = acts[step.do].create(cut ? { ...step, time: Math.max(4, Math.round(step.time * (1 - cut))) } : step, ctx);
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
    if (!act || hand.card || hand.player.id) { act?.tags?.forEach(s => { s.visible = false; }); return; } // it waits under a card and during a show
    act.activity?.update?.(you, dt);
    const done = act.outcome;
    if (!done) return;
    const its = act.step;
    if (act.kind === 'go' && hand.things.some(t => t.id === its.to)) { act.outcome = null; return; } // you walk into it
    stop();
    if (!done.won) again = AGAIN;
    if (its.do !== 'go') busy = 2; // what the rules bring with a contest's end waits for its moment
    // why 'seen': an eye in the job's own game, which on Thursday is a red light
    hand.apply({ type: 'act', won: done.won, light: done.light, seen: done.seen ?? (done.why === 'seen' || undefined), broke: done.broke, set: done.set });
    if (its.do !== 'go') moment(done.won ? 'won' : 'lost'); // after what came of it: a contest's moment comes first
  }

  // ---- the telephones: after a quiet moment the one that rings is heard, then you see who it is. Each waits its own time,
  // counted while you walk, and they never ring back to back. On the Long Stair no call for a job comes ----
  let rest = 0, afterJob = false; // s until the next may ring; a job was just done, so its offers wait
  function calls(dt) {
    if (!rings.length || walked < BREATHER || hand.card || hand.player.id || hand.pending || gangs.loose || racing() || you.ride || (act && act.kind !== 'go')) return; // not while you pick up, race or ride, nor just after a card
    let one = rings.find(r => r.rang);
    if (!one) {
      // a follow-up call waits till your hands are free; one with work in it till you are off the Long Stair
      const may = r => (!r.idle || !hand.game.state.work.doing) && !((jobs.has(r.id) || r.id === 'twoCalls') && onStair(you.x, you.z));
      rest -= dt;
      for (const r of rings) if (may(r)) r.left -= dt;
      one = rest <= 0 && rings.find(r => may(r) && r.left <= 0);
      if (!one) return;
      if (String(one.id).startsWith('later:') && !hand.game.due(one.id)) { rings.splice(rings.indexOf(one), 1); return; } // you met them since
      one.rang = true;
      one.left = RING;
      audio.play('call', { voice: one.who });
      const phone = hand.things.find(t => t.prop?.startsWith('phone') && t.who === one.who); // a sign over it (the state `ring`)
      link.tell('ring', { who: one.who, ...(phone ? { ref: `thing:${phone.id}` } : {}) });
      return;
    }
    if ((one.left -= dt) > 0) return;
    rings.splice(rings.indexOf(one), 1);
    link.tell('ring', null);
    rest = REST;
    hand.apply({ type: 'call', id: one.id });
  }

  // ---- THE BLACKOUT is dark (judge M3, fault 1): from its first words until the light is back, through the whole job. Your
  // cables and their rings glow; a ping shows what is round you while it runs
  const litAt = (story.books.island.shows?.blackoutEnd ?? []).findIndex(b => b.lit);
  let dimmed = false;
  function blackout() {
    const s = hand.game.state, show = hand.player.id;
    const on = !s.flags.blackoutDone && (show === 'blackout' || s.work.doing?.id === 'blackout' || (show === 'blackoutEnd' && hand.player.at < litAt));
    if (on !== dimmed) {
      dimmed = on;
      if (on) land.dark?.(LIT, true);
      else land.lit?.();
    }
    // the glass goes dark with the island (a set reads the state `dark`); the white of waking is beside.js's, and goes first
    const now = link.now('dark');
    if (dimmed && !now) link.tell('dark', { why: 'blackout', to: GLOOM, secs: 1, white: false });
    else if (!dimmed && now?.why === 'blackout') link.tell('dark', null);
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
    if (t.id === 'dusty' && d > 4) return true; // [Enter] on him from farther off: it says what he is (J2, F2-5)
    // the BREATHER: after a card, nothing new opens just because you stand there. The key asks; a step of your job opens
    if (walked < BREATHER && !t.echo && !t.bottle && hand.game.step()?.to !== t.id) return true;
    const s = hand.game.state;
    if (you.ride) return true;
    // a side quest does not open by itself while a job runs: the key asks (J2, fault 11)
    if (s.work.doing && QUESTS.includes(t.id) && hand.game.step()?.to !== t.id) return true;
    // while you race HAT, on its trail or on a sprint line, nothing opens by itself and holds your feet: the key asks
    if (racing() && hand.game.step()?.to !== t.id) return true;
    if (t.id === 'hatStair' && hatOut(you.time, hatRan)) return true; // it is not sitting there yet (hatSits)
    if (t.id !== 'shula' || hand.game.step()?.to === t.id) return false;
    if (s.work.doing) return true;
    if (PARTS.some(p => s.made[p] && !s.flags[`bench${cap(p)}`]) || (PARTS.every(p => s.flags[`bench${cap(p)}`]) && !s.voice)) return false;
    // once she has called after you she begins by herself: the Sunday letter, and the one with a mistake in it (M5)
    if ((s.flags.shulaCalls && !s.flags.shulaKnew) || (s.flags.motiWrote && !s.flags.shulaRead)) return false;
    return Boolean(s.flags.metShula) || d > COME_UP;
  }

  // ---- your races with HAT ----
  const racing = () => hat.racing || Boolean(sprints?.running);
  // the hat draws itself (cast/hatview.js): here it is heard, and the moment that you get past it is shown (view/effects.js)
  function raced(e) {
    const [x, z] = hat.at ?? [you.x, you.z];
    if (e.type === 'come') {
      audio.play('rustle');
      moment('hat', [x, you.y, z]);
      // the first time STORY's show tells what is going on; after that its own line is enough
      ruling = true; // said at once: it was too late after the show (M3 slice check)
      if (e.first && !hand.game.state.flags.hatMet) { met1 = you.time; hand.player.play('hatComes'); }
    } else if (e.type === 'eat') audio.play('spark', { step: (e.n * 2) % 10 + 2 }); // it plays your scale, a bit faster
    else if (e.type === 'line') chat(`${SAY.hat}: ${e.text}`);
    else if (e.type === 'pass') g.effects?.on?.({ type: 'hat', now: e.by === 'you' ? 'passed' : 'lost', x, y: you.y, z }, you);
    else if (e.type === 'ping') audio.play('spark', { step: 1 });
    else if (e.type === 'over') {
      ruling = false;
      if (!(e.hat + e.you > 0)) return;
      moment(e.won ? 'won' : 'lost');
      // you beat it to more than half: the whole trail's three (with none for it, the last light has paid them already)
      if (e.won && e.hat > 0) hand.apply({ type: 'light', n: 3 });
      chat((e.won ? SAY.won : SAY.lost).replace('{you}', e.you).replace('{hat}', e.hat), true);
    }
  }

  function rival(dt) {
    const s = hand.game.state;
    if (racing()) hatRan = you.time;
    for (const e of hat.step({
      you, after: PARTS.some(p => s.made[p]) && hatMayCome(you.time, jobDone, hatRan), show: Boolean(hand.player.id), target: targetNow(),
      quiet: Boolean(hand.card || mapOpen() || gangs.loose || sprints?.running || you.ride || (act && act.kind !== 'go')),
      seat: hand.things.find(t => t.id === 'hatStair')?.at, // its fork on the stair: the trail that ends there it leaves be
    }, dt)) raced(e);
    // the first meeting: its words do not hold the race up. It turns to you as you reach it, or once it has had its three
    if (hand.player.id === 'hatComes' && !s.flags.hatMet && !hand.card && you.time - met1 > 2.5) {
      const v = hat.view();
      if (v && v.mode !== 'arrive' && (v.mine >= 3 || v.lead < 5)) hand.player.skip();
    }
    while (talk.length && !talk[0].score && performance.now() - talk[0].born > 7000) hand.ui.note(talk.shift().text); // too late to say
    if (talk.length && you.time - talked >= TALK && !hand.card && !hand.player.id) {
      talked = you.time;
      hand.sayAloud(talk.shift().text);
    }
    // the one rule of a race, up from the moment HAT comes until the end
    link.tell('rule', ruling && hat.racing && !hand.card && !mapOpen() ? `${SAY.hat} · ${SAY.race}` : null);
    // what the first meeting kept back (the giant wears a hat): once the race is over and its score has been said
    if (after && !hat.racing && !talk.length && you.time - talked > 2.5 && !hand.card && !hand.player.id && !mapOpen()) {
      after = false;
      hand.player.play('hatAfter');
    }
  }

  // ---- what your laws meet on the way ----
  function meet() {
    if (hand.card || hand.player.busy || gangs.loose || racing() || you.ride || (act && act.kind !== 'go')) return;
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
  const quiet = () => Boolean(!hand.begun || hand.card || hand.player.id || hand.player.busy || hand.pending || mapOpen() || you.ride || (act && act.kind !== 'go'));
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

  function light() { // while a set marks the goal in the world (main.js: marked), this light steps back
    const t = !act && !hand.player.busy && !hand.player.target && !g.marked?.() ? targetNow() : null, key = t ? t.join() : '';
    if (key !== beaconAt) {
      beacon?.off();
      beacon = t ? hand.fx.beam({ at: [t[0], heightAt(t[0], t[1]), t[1]], height: 26, width: 1.1, alpha: 0.35 }) : null;
      beaconAt = key;
    }
    beacon?.set({ alpha: t && Math.hypot(you.x - t[0], you.z - t[1]) > SOFT ? 0.35 : 0 });
  }

  // ---- which keys do something now (the state `can`; game/can.js). E and F where you look (J3, fault 4): E while a cable
  // is in reach; F where a call helps (acts/find.js, and the eyes of acts/hold.js), and near somebody until you have
  // called once ----
  function hintKeys() {
    const free = !hand.card && !hand.player.id && !hand.pending && !mapOpen() && !hand.ui.open && !you.ride;
    const helps = () => act?.kind === 'find' || (act?.kind === 'hold' && /eye/i.test(act.step.english?.what ?? act.step.what ?? ''));
    const near = () => !called && hand.things.some(t => (t.guest || (t.who && !t.prop)) && Math.hypot(you.x - t.at[0], you.z - t.at[1]) < 14);
    const ride = free && Boolean(you.canRide), call = free && Boolean(you.parts?.voice) && (helps() || near());
    hand.keys({ ride, call });
    hand.offer('grab', ride);
    hand.offer('call', call);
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

  // ---- whoever speaks on a card from out of sight comes to you for it: a face in the picture, and the tail on it (J2,
  // F2-4). Moti is behind the glass and his view is the Window's (CARD_SHOTS), a phone speaks as a phone, and Version 2,
  // the first time, is looked at where it runs ----
  let visitor = null, rivalSeen = false; // visitor: { who, body, at: [x, z] }
  function visit(card) {
    if (card?.id === 'hatMeet' && hat.at) { follow.look(g.view, hat.at); rivalSeen = true; }
    else if (rivalSeen && !card) { rivalSeen = false; follow.look(g.view, 'behind'); }
    const who = card && !card.self && !card.end && card.kind !== 'call' && CALLERS.includes(card.voice) ? card.voice : null;
    if (visitor && visitor.who !== who) { visitor.body?.dispose(); visitor = null; }
    if (who && !visitor && !hand.things.some(t => t.who === who && Math.hypot(t.at[0] - you.x, t.at[1] - you.z) < EARSHOT)) {
      const yaw = g.view.yaw, far = 5, side = 2.2; // ahead of you, a little to the left, facing you
      const at = [you.x - Math.sin(yaw) * far - Math.cos(yaw) * side, you.z - Math.cos(yaw) * far + Math.sin(yaw) * side];
      const body = cast.make?.(who, { at, yaw: faceTo(at, [you.x, you.z]) });
      body?.clip('talk');
      visitor = { who, body, at };
    }
    if (visitor) stage.now.about = visitor.at;
  }

  // ---- what the hand asks of the island ----
  const hooks = {
    ownKeys: true, // hintKeys tells the state `can`: E and F depend on what only the island knows
    doing: () => ({ target: act?.activity?.target ?? null, left: act?.activity?.left }), // of the running job, for the goal
    target: () => targetNow(),
    event(e) {
      if (e.type === 'turf') turned = e;
      if (e.type === 'spill') moment('hit');
      if (gangs?.rule(e) || beside?.rule(e)) return true; // a hit's lights, turf, the radio; a port
      if (e.type === 'try') act?.activity?.on?.(e); // how a try at a lock went: the job's activity listens
      switch (e.type) {
        case 'ring': { // a job's telephone waits while a job runs
          const job = jobs.has(e.id), soon = String(e.id).startsWith('later:') ? GIFT : job && afterJob ? NEXT_RING : CALL;
          if (!(job && hand.game.hud().job) && !rings.some(r => r.id === e.id)) {
            rings.push({ id: e.id, who: e.who, left: soon, idle: job && afterJob });
            if (job) afterJob = false;
          }
          return true;
        }
        case 'spill':
          hand.fx.burst({ at: [you.x, you.y + 1.4, you.z], n: 16, colour: '#FFB84D', speed: 3, up: 1.5 });
          audio.play('shove');
          return true;
        case 'part':
          celebrate();
          // a part of the body is only on its way to the bench: its picture now, no "It fits". The bench says that
          // itself as the part goes on (shows.benchDay). A voice has no bench to go to: it fits at once
          if (e.id !== 'switch') moment('part', undefined, { quiet: PARTS.includes(e.id) });
          if (e.id === 'voice' && e.by === 'own') setTimeout(() => audio.play('own', { voice: heard(hand.game.state.flags) }), 900);
          return true;
        case 'job':
          audio.play(e.now === 'done' ? 'chord' : e.now === 'step' ? 'line' : 'answer');
          if (e.now === 'done') { afterJob = true; jobDone = you.time; nextRing(e.id); }
          if (e.now === 'dropped') hand.say(String(story.ui.job?.dropped ?? '').replace('{job}', story.books.island.jobs?.[e.id]?.title ?? e.id));
          return true;
        case 'day': moment('day', undefined, { n: e.n }); hat.stop(); sprints?.stop(); regrow(); return true;
        case 'law': audio.play('answer'); return true;
        case 'red': // a red light, from Thursday morning on (the rules count them, and the line is theirs)
          hand.fx.ring({ at: [you.x, you.y + 1.2, you.z], size: 9, colour: '#FF4D6D', length: 1.1 });
          hand.fx.burst({ at: [you.x, you.y + 2, you.z], n: 24, colour: '#FF4D6D', speed: 4, up: 3, length: 1 });
          audio.play('toll');
          return true;
        case 'cleared': // the third: you wake at the last port, and the job starts again
          if (act) stop();
          hat.stop();
          sprints?.stop();
          gangs.reset();
          hud.piece('cleared', { port: e.port });
          moment('cleared');
          beside.wake(e.port);
          return true;
        case 'power': { // a friend's gift comes or goes: the screen says which (hud/map.js), the friend says its line
          const side = GIFTS[e.id];
          if (e.on) { audio.play('chord'); const said = story.ui.standing?.friend?.[side]; if (said) hand.say(said); }
          return true;
        }
        case 'guest': {
          const one = story.books.island.guests?.find(x => x.id === e.id);
          invite(e.id);
          moment('guest', one?.at, { name: one?.name, guests: hand.game.state.num.guests });
          return true;
        }
        case 'wrong': return true; // the screen ticks it (hud/traits.js)
        default: return false;
      }
    },
    speakerAt(who) {
      if (who === 'moti') return FACE;
      const at = who === 'hat' && hat.racing ? hat.at : visitor?.who === who ? visitor.at : null;
      return at ? [at[0], heightAt(at[0], at[1]) + 1.7, at[1], 0.8] : null;
    },
    refreshed(card, had) {
      visit(card);
      if (had && !card) walked = 0;
      // Moti writes with two fingers (M5): the Window behind his card shows it, and goes back to his day afterwards
      if (card?.picture && hand.about === 'moti') { if (!filmed) g.window?.film?.(card.picture); filmed = true; }
      else if (filmed && !card) { g.window?.film?.(null); filmed = false; }
      wear();
      gangs?.refresh();
      beside?.refresh();
      sounds?.refresh();
      drill();
      seatGuests();
      littleStands();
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
    picked(option) {
      if (option.say) cast.talk?.(2);
      if (option.id === 'ride' && option.open !== false && hand.about === 'dusty') wantRide = true; // a shut row gives no ride
    },
    near(id) { // "All three are ringing": each in its own tune
      beside?.near(id);
      if (id === 'switchboard') ['vera', 'sunny', 'zip'].forEach((voice, i) => setTimeout(() => audio.play('call', { voice }), 300 + i * 1100));
    },
    holding: t => t.id === 'littleBench' && you.time - hailed < HAILED, // neither opens nor offers: it is speaking
    walkable() {
      if (you.ride) return false; // on Dusty nothing opens
      if (act?.kind === 'race') return false; // on a course nothing opens: Roni's line lies across the race up the stair
      if (act?.kind === 'hold' && act.activity?.state?.armed) return false; // nor while cables run down: Shula's treadmill popped up in THE BLACKOUT
      const t = act && act.kind !== 'go' ? act.activity?.target : null;
      return !(t && Math.hypot(you.x - t.x, you.z - t.z) < BUSY);
    },
    next: () => paint(),
    picture: (id, layers) => g.window?.set?.(id, layers),
    chapter: () => { wear(); paint(); },
    begun() {
      dayWas = null; // what you have already made is no news
      wear();
      seatGuests();
      littleStands();
      sounds?.refresh();
    },
    started: () => paint(),
    hush: () => hat.racing || talk.length > 0, // other captions wait while HAT races and until its words are said
    // the show of the first meeting plays while you race: a beat that looks away from you waits for the race's end
    beats(id, list) {
      if (id === 'hatComes' && list) {
        const now = list.filter(b => !b.look || b.look === 'behind');
        after = now.length < list.length;
        return now;
      }
      return id === 'hatAfter' ? story.books.island.shows?.hatComes?.filter(b => b.look && b.look !== 'behind') : null;
    },
    passing,
    keep: () => ({ ...beside?.keep(), hat: hat.keep(), sprints: sprints?.keep(), moments: [...told] }),
    seenFrom: id => beside?.seenFrom(id),
    // the little one, once met, walks about with you: the name over its first place shows only from far off. HAT's name on
    // the stair goes with its body while a HAT is out
    unlabelled: t => (t.id === 'little' && hand.game.state.flags.littleMet && Math.hypot(you.x - t.at[0], you.z - t.at[1]) < 30)
      || (t.id === 'hatStair' && hatOut(you.time, hatRan) && !(hand.card && hand.about === 'hatStair')),
    restore(entry) {
      beside?.restore(entry.beside);
      hat.restore(entry.hat);
      sprints?.restore(entry.sprints);
      told = new Set(entry.moments ?? []);
      if (entry.seen) land.see?.(entry.seen);
      for (const i of entry.lights ?? []) you.home[i] = Infinity;
    },
    seen: () => land.seen?.() ?? null,
    lights: () => Object.entries(you.home ?? {}).filter(([, back]) => back === Infinity).map(([i]) => Number(i)),
  };

  hand = createHand(g, hooks);
  const speaking = () => Boolean(link.now('line')); // a line is up, your own aside too: the radio waits
  gangs = createGangs({ hand, hud, you, audio, view: g.view, turf: g.turf, quiet, safe, tell: e => g.places?.(e), speaking });
  gangs.refresh();
  beside = createBeside({ hand, hud, you, audio, cast, stage, ports: lying?.PORTS, warp: g.warp, quiet, jumped: () => gangs.reset(), target: targetNow, name: g.name });
  sounds = createVoice({ hand, you, audio });
  sprints = createSprints({ hand, hud, you, audio, cast, stage, words: story.ui, sign: text => createTag(text, 'thing'), hang });
  if (story.books.island.candle) candle = createCandle({ data: story.books.island.candle, kit: g.kit, cast, fx: hand.fx, you, state: () => hand.game.state,
    apply: effects => hand.apply({ type: 'beat', beat: { do: effects } }), say: line => hand.say(line), sound: (name, more) => audio.play(name, more), changed: () => paint() });
  metShula = Boolean(hand.game.state.flags.metShula);
  wear(); // before the first picture: the day over the land is as far as you have got
  if (hand.chapter === 'sill' && !hand.game.state.flags.sillDone) land.dark?.();
  cast.holds?.(c => hand.game.holds(c), () => g.name?.()); // the little one's colour, Dusty's state and note (CAST, M4-4)
  await Promise.race([Promise.all(seatPeople()), new Promise(done => setTimeout(done, 8000))]);

  return {
    begin: hand.begin,
    update(drawn, dt) {
      if (!hand.begun) return;
      const step = last ? Math.hypot(you.x - last[0], you.z - last[1]) : 0;
      if (step < 5) walked += step; // a jump is not a walk
      last = [you.x, you.z];
      hand.update(dt);
      if (hand.pending) return;
      running(dt);
      dusty();
      blackout();
      gangs.update(dt);
      beside.update(dt);
      rival(dt);
      hatSits();
      stayed();
      drill();
      littleStands();
      hail();
      shulaCalls();
      ground(dt);
      rim(dt);
      sprints.update(dt, {
        held: Boolean(hand.card || hand.player.id || mapOpen()),
        free: !hat.racing && !gangs.loose && !you.ride && !(act && act.kind !== 'go'),
      });
      sounds.update(dt);
      audio.lane?.(you.lane ? 1 : 0);
      if (cables.length) audio.cable?.(hum());
      candle?.update(dt);
      if (left && !left.update(you, Boolean(hand.game.state.flags.levisTaken || hand.game.state.flags.levisNote))) left = null;
      calls(dt);
      meet();
      const t = targetNow(), m = t ? toWalk(t) : null, ready = Math.max(0, 1 - (you.dashCool ?? 0) / TUNE.dashCool);
      if (m === null || far === null ? m !== far : Math.abs(m - far) >= 1) {
        far = m;
        const next = sent?.next; // NEXT says it anew, when the step of 5 m is another one
        if (next && next.far !== steps(far)) hand.ui.hud(sent = { ...sent, next: { ...next, far: steps(far) } });
      }
      if (Math.abs(ready - legs) > 0.04 || (ready === 1 && legs !== 1)) {
        legs = ready;
        if (model?.body) link.tell('body', { ...model.body, ready: { legs } });
      }
      light();
      hintKeys();
      stage.now.cover = hand.ui.covers(); // what the set has on the glass: HAT's name keeps off it (cast/hatview.js)
    },
    handle(e) {
      if (!hand.begun) return;
      if (e.type === 'jump') hand.leapt();
      if (e.type === 'call') called = true;
      hand.did(e);
      if (e.type === 'cable') moment('cable');
      if (e.type === 'dash' && !told.has('dash')) moment('dash'); // the first one
      hand.player.on(e);
      act?.activity?.on?.(e);
      gangs.on(e); // a ping turns an eye; lights of yours picked up again
      beside.on(e); // and somebody may answer it
      hat.on(e); // HAT pings back, and copies your jumps and dashes
      if (TOY_SOUNDS.includes(e.type)) audio.play(e.type, { step: e.step });
      if (e.type === 'stunned') hand.fx.ring?.({ at: [you.x, you.y, you.z], size: 3, colour: '#EAF6FF', length: 0.8 });
      if (e.type === 'spark' && !e.home) { // a light of a trail: food
        const flock = lying?.LIGHTS?.[e.index]?.flock;
        // (a trail that HAT bit is not yours whole: its three come with the end of the race)
        const whole = flock !== undefined && !hat.took(flock) && lying.LIGHTS.every((p, i) => p.flock !== flock || you.home[i] === Infinity);
        if (whole) moment('trail');
        hand.apply({ type: 'light', n: 1, whole });
        audio.play('spark', { step: hand.game.state.num.compute % 8 });
      }
    },
    home: sure => home(sure),
    rename: hand.rename,
    warm: hand.warm,
    hurry: () => hand.fx.hurry?.(),
    get busy() { return hand.busy || gangs.frozen; },
    get held() { return mapOpen(); }, // the big map is open: the island stands still
    get carded() { return hand.carded; },
    get aside() { return visitor?.at ?? hand.aside; }, // your wisp steps off whoever came
    get target() { return hand.begun ? targetNow() : null; },
    get mode() {
      if (!hand.begun || hand.game.state.over) return 'title';
      return act && act.kind !== 'go' ? 'contest' : 'walk';
    },
    hooks: Object.defineProperties(hand.hooks, {
      act: { get: () => act?.kind ?? null, configurable: true },
      activity: { get: () => act?.activity ?? null, configurable: true }, // for checks: its target, lorry, ball
      candle: { get: () => candle?.at ?? null, configurable: true },
      hat: { get: () => hat, configurable: true }, // for checks: whether it races, where it is
      sprints: { get: () => sprints, configurable: true },
      rings: { get: () => rings.map(r => r.id), configurable: true },
      loose: { get: () => you.rolling?.lights.filter(p => !p.got).map(p => [p.x, p.z]) ?? [], configurable: true }, // for checks: where the lights of a hit lie
    }),
  };
}
