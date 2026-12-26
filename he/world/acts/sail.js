// The activity 'sail' (architecture.md, sections 5 and 7). ACTS' file. One water of the crossing (a step's `waters`),
// sailed with move/boat.js on the course of sea/course.js; what is sailed is written into `voyage`, which sea/view.js and
// sea/played.js draw. Gates: go through each one, on the right of a chain. The eye: never in its light for long; wait in
// the fog. The glass: no wind, let go and lean. A miss spins you round and puts you back at the last gate or bank of fog,
// lying still until you touch a key. PLAY takes the light, and may offer to carry you: on({ type: 'carry' }).
import { BOAT_SAIL, sail } from '../move/boat.js';
import {
  EYE, WATERS, courseOf, crossed, driftAt, inFog, litAt, restartOf, startOf, through, voyage, waterAt, windAt,
} from '../sea/course.js';
import { SAY, clamp, el, fill, keys, looks, walkerOf } from './shared.js';

export const FIELDS = { to: 'point', waters: 'strings' };
// spin: s it goes round and round after a miss; still: s at most it lies there before it sails on by itself
// slower: s more for the eye's light to swing there and back, so a second more between two passes (judge-m2, 14: from
// standing the last gap takes 4.5 s and the light was back in 4.8); harbour: m/s at most until the second gate, while
// the first words are read (judge-m2, 15)
export const SAILING = { spin: 1.1, still: 4, step: 1 / 120, slower: 2, grace: 0.2, harbour: 5.5 }; // grace: s more in the light
// sea/course.js's lines, slowed where they lie: the view draws the light from the same course
function slowed(course) {
  for (const line of course.lines) line.period = (line.first ??= line.period) + SAILING.slower;
  return course;
}
const KEYS = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], lean: ['ArrowUp', 'KeyW'], letGo: ['ArrowDown', 'KeyS', 'Space'] };
const EVERY = Object.values(KEYS).flat();

// one water, sailed: the boat, the gates, the eye. Pure: create() draws it, simulate() sails it. t: s into the crossing
export function createRun({ course, water, boat, to }) {
  const passed = new Set();
  slowed(course);
  let caught = 0, spin = 0, still = 0, back = null, over = false;
  const miss = (events, why, restart) => {
    events.push({ type: 'miss', why });
    spin = SAILING.spin;
    back = restart;
  };

  return {
    boat,
    get over() { return over; },
    get spinning() { return spin > 0; },
    get still() { return still > 0; },
    get passed() { return passed.size; },
    get water() { return water; },
    step(input, h, t) { // → events: { type: 'gate', gate } 'miss' 'notice' 'lose' 'back' 'won'
      const events = [];
      if (over) return events;
      if (spin > 0) {
        spin -= h;
        boat.heading += 7 * h; // round and round
        boat.speed *= Math.exp(-3 * h);
        if (spin <= 0) {
          Object.assign(boat, { x: back.x, z: back.z, heading: 0, speed: 0 });
          still = SAILING.still;
          caught = 0;
          events.push({ type: 'back' });
        }
        return events;
      }
      if (still > 0) { // you look about you: any key to sail sets it going
        still -= h;
        boat.speed = 0;
        if (input.left || input.right || input.lean) still = 0;
        return events;
      }
      const z0 = boat.z;
      for (const e of sail(boat, input, windAt(course, boat.x, boat.z), h)) events.push(e);
      if (water === 'gates' && boat.z > course.gates[1].z) boat.speed = Math.min(boat.speed, SAILING.harbour);
      boat.x += driftAt(course, boat.x, boat.z) * h;
      for (const gate of crossed(course, z0, boat.z)) {
        const how = through(gate, boat.x);
        if (how !== 'ok') {
          miss(events, how, restartOf(course, 'gates', gate.z + 0.5));
          return events;
        }
        passed.add(gate.id);
        events.push({ type: 'gate', gate });
      }
      if (litAt(course, t, boat.x, boat.z)) {
        if (!caught) events.push({ type: 'notice' });
        caught += h;
        if (caught >= EYE.catch + SAILING.grace) {
          caught = 0;
          miss(events, 'seen', restartOf(course, 'eye', boat.z));
          return events;
        }
      } else if (caught) {
        caught = 0;
        events.push({ type: 'lose' });
      }
      if (boat.z <= to[1]) {
        over = true;
        events.push({ type: 'won' });
      }
      return events;
    },
    carry() { // the fog takes you there
      Object.assign(boat, { x: to[0], z: to[1] - 1, heading: 0, speed: 6, lean: 0, letGo: 0 });
      over = true;
    },
  };
}

// where this water begins: from the boat as it lies, if it is in it
function boatFor(course, water, lies) {
  const from = WATERS[water]?.from ?? 0;
  const start = lies && lies.z <= from + 40 ? lies : startOf(course, water);
  const speed = lies && lies.z <= from + 40 ? lies.speed ?? 0 : water === 'glass' ? BOAT_SAIL.cruise : 0;
  return { x: start.x, z: start.z, heading: start.heading ?? 0, speed, lean: 0, letGo: 0 };
}

// ---- the bar along the bottom: what to do, the keys, your speed ----
const CSS = `
.sailbar { position: absolute; z-index: 3; left: 50%; bottom: .9em; translate: -50% 0; display: flex; align-items: center; gap: 1.2em;
  box-sizing: border-box; max-width: 96vw; padding: .4em 1.1em; border-radius: 1.4em; background: rgba(5, 12, 34, .82); white-space: nowrap;
  box-shadow: 0 0 0 1px rgba(150, 185, 255, .24); color: #EAF4FF; user-select: none; pointer-events: none; }
.sailbar .sb-say { font-weight: 600; min-width: 17em; text-align: center; }
.sailbar .sb-say.sb-bad { color: #FF9A5C; }
.sailbar .sb-key { font-size: var(--small, .86em); color: var(--dim, #BFD0EA); }
.sailbar kbd { display: inline-block; min-width: 1.5em; margin-inline-end: .25em; padding: 0 .3em; border: .1em solid rgba(150, 185, 255, .55); border-radius: .35em; text-align: center; font: inherit; color: #EAF4FF; }
.sailbar kbd.sb-on { background: #8FF5E1; border-color: #8FF5E1; color: #06122A; }
.sailbar .sb-speed { min-width: 4.6em; text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; color: #FFB84D; }
.sailbar .sb-speed.sb-fast { color: #FFFFFF; text-shadow: 0 0 .5em #FFB84D; }
.sailbar .sb-time { font-variant-numeric: tabular-nums; color: var(--dim, #BFD0EA); }
#game.reading > .sailbar, #game.sheeted > .sailbar { display: none; }
@media (max-width: 62em) { .sailbar .sb-key { display: none; } }
@media (max-width: 40em) { .sailbar .sb-say { min-width: 0; font-size: var(--small, .86em); } }
`;

function barUI() {
  if (typeof document === 'undefined') return null;
  looks('sail-bar', CSS);
  const say = el('span', 'sb-say'), speed = el('span', 'sb-speed'), time = el('span', 'sb-time');
  const kbd = Object.fromEntries(Object.entries({ left: '← A', right: '→ D', lean: '↑ W', letGo: '↓ S' }).map(([name, caps]) => [name, el('kbd', '', caps)])); // both, as NEXT names them
  const key = (word, ...caps) => el('span', 'sb-key', caps, el('span', '', word));
  const box = el('div', 'sailbar', say, key(SAY.steer, kbd.left, kbd.right), key(SAY.lean, kbd.lean), key(SAY.letGo, kbd.letGo), speed, time);
  (document.getElementById('game') ?? document.body).append(box);
  let drawn = '';
  return {
    draw(m) {
      const key = JSON.stringify(m);
      if (key === drawn) return;
      drawn = key;
      say.textContent = m.say;
      say.classList.toggle('sb-bad', Boolean(m.bad));
      for (const [name, cap] of Object.entries(kbd)) cap.classList.toggle('sb-on', m.input[name]);
      speed.textContent = fill(SAY.knots, { n: m.knots });
      speed.classList.toggle('sb-fast', m.knots >= Math.round(BOAT_SAIL.fast * 1.94));
      time.textContent = m.time;
    },
    off() { box.remove(); },
  };
}
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// what to tell you now
function advice(run, course, input) {
  const { boat, water } = run;
  if (run.spinning) return { say: SAY.spin, bad: true };
  if (run.still) return { say: SAY.still2 };
  if (water === 'glass') return { say: SAY.glassRun };
  if (water === 'eye') {
    if (inFog(course, boat.x, boat.z)) return { say: input.letGo ? SAY.hidden : SAY.fogHold };
    if (litAt(course, voyage.t, boat.x, boat.z)) return { say: SAY.seenYou, bad: true };
    return { say: course.eye.asleep ? SAY.asleep : SAY.cross };
  }
  const gate = course.gates.find(g => g.z < boat.z - 0.5);
  if (!gate) return { say: SAY.onward };
  return { say: gate.kind === 'dark' ? SAY.chain : gate.kind === 'lit' ? SAY.lit : SAY.half };
}

export function create(step, ctx) {
  const course = voyage.course ?? courseOf(null);
  const water = step.waters?.[0] ?? waterAt(voyage.boat?.z ?? 0);
  const run = createRun({ course, water, boat: boatFor(course, water, voyage.boat), to: step.to ?? [0, WATERS[water].to] });
  const boat = run.boat, mine = keys(EVERY), bar = barUI(), told = new Set();
  let owed = 0, state = 'run', spoken = 0, carried = false;
  if (voyage.boat) voyage.boat = boat;
  voyage.t = Math.max(voyage.t, 0.001); // it no longer drifts by itself

  const held = () => {
    const out = {};
    for (const [name, codes] of Object.entries(KEYS)) out[name] = codes.some(c => mine.held.has(c)) || Boolean(voyage.keys[name]);
    return out;
  };

  function hear(events) {
    for (const e of events) {
      if (e.type === 'gate') {
        voyage.events.push({ type: 'gate', id: e.gate.id });
        if (!told.has(e.gate.id)) voyage.onGate?.(e.gate);
        told.add(e.gate.id);
      } else if (e.type === 'miss') {
        voyage.events.push({ type: 'miss', why: e.why });
        if (e.why === 'seen') ctx.sound?.('caught', { voice: 'wardens' });
        ctx.miss(e.why);
      } else if (e.type === 'notice') {
        voyage.events.push({ type: 'notice' });
        spoken = 0;
      } else if (e.type === 'lose') {
        voyage.events.push({ type: 'lose' });
        ctx.sound?.('gone');
      } else if (e.type === 'won') {
        state = 'done';
        if (water === 'glass') ctx.line?.(fill(SAY.crossed, { time: clock(voyage.t) }));
        ctx.win({ light: 0, seen: false, seconds: voyage.t });
      }
    }
  }

  return {
    get state() { return state; },
    get boat() { return boat; },
    get target() { return null; },
    home: () => null,
    update(you, dt) {
      walkerOf(ctx, you);
      if (state !== 'run' || !(dt > 0)) return;
      mine.tick();
      if (voyage.boat && voyage.boat !== boat && voyage.boat.drift) Object.assign(boat, { x: voyage.boat.x, z: voyage.boat.z, speed: voyage.boat.speed });
      voyage.boat = boat;
      if (carried) {
        state = 'done';
        ctx.win({ light: 0, seen: false, seconds: voyage.t });
        return;
      }
      const input = held();
      for (owed += Math.min(dt, 0.1); owed >= SAILING.step && state === 'run'; owed -= SAILING.step) {
        voyage.t += SAILING.step;
        hear(run.step(input, SAILING.step, voyage.t));
      }
      if (state === 'run' && water === 'eye' && !run.spinning && litAt(course, voyage.t, boat.x, boat.z) && (spoken -= dt) <= 0) {
        spoken = 0.16;
        ctx.sound?.('tick'); // it has you: out of the light!
      }
      bar?.draw({
        ...advice(run, course, input), input,
        knots: Math.round(boat.speed * 1.94), time: clock(voyage.t),
      });
    },
    on(e) {
      if (e?.type !== 'carry' || state !== 'run') return;
      run.carry();
      carried = true; // and won on the next step
    },
    end() {
      state = 'done';
      mine.off();
      bar?.off();
    },
  };
}

// ---- a sailor for the bots and the tests: it steers for each gate, waits in the fog, and lets it run on the glass ----
export function helm(course, run, t) {
  const { boat, water } = run, out = { left: false, right: false, lean: false, letGo: false };
  if (run.still) return { ...out, lean: true };
  const steerTo = (x, z) => {
    const want = clamp(Math.atan2(x - boat.x, Math.max(8, boat.z - z)), -1, 1);
    if (boat.heading < want - 0.05) out.right = true;
    else if (boat.heading > want + 0.05) out.left = true;
  };
  if (water === 'gates') {
    const gate = course.gates.find(g => g.z < boat.z - 0.5);
    if (!gate) steerTo(0, boat.z - 40);
    else steerTo(gate.chain ? gate.x + gate.half * 0.45 : gate.x, gate.z);
    return out;
  }
  if (water === 'glass') {
    steerTo(0, boat.z - 80);
    return { ...out, lean: true, letGo: true };
  }
  // the eye: in a bank of fog, look ahead; go when the way to the next one stays dark
  const next = course.fog.find(f => f.z < boat.z - 8) ?? { x: 0, z: WATERS.eye.to - 20 };
  const home = course.fog.find(f => Math.hypot(boat.x - f.x, boat.z - f.z) < f.r - 3);
  if (home && !course.eye.asleep && !safe(course, boat, t, next)) {
    if (Math.hypot(boat.x - home.x, boat.z - home.z) > home.r * 0.6) steerTo(home.x, home.z - 4);
    out.letGo = Math.hypot(boat.x - home.x, boat.z - home.z) < home.r * 0.6;
    return out;
  }
  steerTo(next.x, next.z);
  return out;
}

// sail ahead in the head, to the next bank: is the boat ever caught on the way?
function safe(course, boat, t, next) {
  const ghost = { ...boat };
  let caught = 0;
  for (let s = 0; s < 14; s += 1 / 30) {
    const want = clamp(Math.atan2(next.x - ghost.x, Math.max(8, ghost.z - next.z)), -1, 1);
    sail(ghost, { left: ghost.heading > want + 0.05, right: ghost.heading < want - 0.05 }, windAt(course, ghost.x, ghost.z), 1 / 30);
    ghost.x += driftAt(course, ghost.x, ghost.z) / 30;
    caught = litAt(course, t + s, ghost.x, ghost.z) ? caught + 1 / 30 : 0;
    if (caught > EYE.catch * 0.6) return false;
    if (Math.hypot(ghost.x - next.x, ghost.z - next.z) < 10 || ghost.z <= next.z) return true;
  }
  return true;
}

export function simulate(step, skill, rnd) { // how the bots play it: with the real course and boat, a little clumsily
  const course = voyage.course ?? courseOf(null), water = step.waters?.[0] ?? 'gates';
  const run = createRun({ course, water, boat: boatFor(course, water, null), to: step.to ?? [0, WATERS[water].to] });
  const rough = Math.max(0, 1 - skill);
  let t = 0, seen = false, misses = 0, clumsy = 0, input = {};
  for (let i = 0; t < 600 && !run.over && misses < 6; i++) {
    t += SAILING.step;
    if (i % 24 === 0) { // five times a second it looks and decides, and now and then wrongly
      input = helm(course, run, t);
      if (clumsy > 0) clumsy -= 1;
      else if (rnd() < rough * 0.1) clumsy = 3 + Math.floor(rnd() * 6);
      if (clumsy > 0) input = { left: rnd() < 0.5, right: rnd() < 0.5, lean: rnd() < 0.3, letGo: false };
    }
    for (const e of run.step(input, SAILING.step, t)) if (e.type === 'miss') { misses++; seen ||= e.why === 'seen'; }
  }
  return { won: run.over && misses === 0, seconds: t, light: 0, seen };
}
