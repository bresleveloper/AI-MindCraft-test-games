// THE ONE GOAL (docs/visual-comm/plan-b.md 5.9, packet G1): what you are to do now, for a set's gold sign, panel, ring,
// beam and arrowheads. RULES' file, pure: the ground of the world in play, the story and the words are handed in, so one
// function serves every world. createGoals(ground) → goal(state, next, job, you): the state `goal` of api/contract.js,
// or null when there is nothing to do. One for each page and world: it keeps the way it has found.
//   state  game.state                    next  hud().next, or { text } for the line of a film or of the voyage
//   job    game.step() or null, with { target: { x, z }, left: 0..1 } of its activity, while one runs
//   you    the walker: x, z and, where known, y, ground | air, depth | water, home and time (which lights are taken),
//          vx, vz, heading and lap (move/toys.js: how far round Roni's wall)
import { CAPS } from '../api/contract.js';
import { FIREWALL, KEYS, START, TRAIL } from '../world/places.js';
import { BODY } from '../world/shapes.js';
import { story as data } from './data.js';
import shipped from './data/goals.json' with { type: 'json' };
import { JOB_LOCKS } from './locks.js';
import { RULES } from './rules.js';

const REACH = 15;    // m of the way that is told
const OFF = 1.5;     // m beside the way before it is mended
const JOIN = 12;     // m further along, where you join it again
const SEEN = 60;     // m: how far ahead a point of the way is looked for, to join it straight
const LOOKS = 6;     // m between the points that are looked at
const BACK = 2.5;    // m ahead of where you are beside it: back onto the way there, not straight across to it
const LOST = 30;     // m beside it: it is found anew
const JUMP = 8;      // m that a goal moves at once: it is another place
const AT_END = 2.6;  // the last metres to a thing may run into what stands on it (world/ways.js)
const NEARER = 8;    // another meadow must be this much nearer before the lights send you there
const EVERY = 0.2;   // m between the looks along a way
const SHORT = 6;     // m: a told way shorter than this, with the goal farther, runs into something
const ROOM = 8;      // m: how far the short search round a thing reaches past you and past where you join the way
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
// Roni's lap (J2, F1-7): the way goes round her wall this far from its middle (clear of her gate's posts, at 30), the
// sign `ahead` m on. Beyond `lost`: first back to the wall
const LAP = { near: 32, far: 35, ahead: 18, step: 3, lost: FIREWALL.r + 14 };

const ENTER = KEYS.find(k => k.label === 'ENTER');
const RUN = [[START.x, START.z], ...TRAIL, [ENTER.x, ENTER.z]]; // the race of day one: the way of the other one
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const part = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const metres = line => line.slice(1).reduce((sum, p, i) => sum + far(line[i], p), 0);

// ---- is this line made of that template? {holes} take anything ----
const HOLE = /\{[^{}]*\}/g, shapes = new Map();
function fits(template, text) {
  let shape = shapes.get(template);
  if (!shape) shapes.set(template, shape = new RegExp(`^${template.split(HOLE).map(s => s.replace(/[.*+?^$|()[\]{}\\]/g, '\\$&')).join('[\\s\\S]*?')}$`));
  return shape.test(text);
}
const written = template => template.replace(HOLE, '').length; // of two that fit, the one that says more

export function createGoals(ground, { story = data, words = shipped } = {}) {
  const jetty = ground.TOUCH?.jetty, deep = jetty ? -0.6 : -0.8; // where water floats you: home, or the big island
  const table = { day: words.day, climb: words.climb, island: [...words.road, ...words.next], outside: words.outside };
  // what films and the voyage ask for while they wait
  const films = Object.values(story.books).flatMap(book => Object.entries(book.shows ?? {}).flatMap(([id, beats]) =>
    (Array.isArray(beats) ? beats : []).map((beat, i) => ({ key: `${id}:${i}`, book, beat, text: beat.next ?? beat.play?.next })).filter(f => f.text)));

  // ---- where things are ----
  const floor = (x, z) => {
    const y = ground.heightAt(x, z);
    return jetty && Math.abs(x - jetty.x) < jetty.w / 2 && z <= jetty.from + 0.5 && z >= jetty.from - jetty.planks + 0.5 ? Math.max(y, jetty.top) : y;
  };
  const stands = (x, z) => { const y = floor(x, z); return y > deep && ground.clear(x, z, y, BODY.r - 0.02); };
  const spot = (x, z, y) => ({ x, z, y });
  // the boat lies past the jetty, and beside it the deck is too high to get on to (world/ways.js). So until you are on the
  // planks, sign, ring and beam stand at its land end, and from the water the way goes round the deck's side (J2, F1-1)
  const landEnd = jetty && spot(jetty.x, jetty.from - 4);
  const overWater = p => Boolean(jetty) && Math.abs(p.x - jetty.x) <= jetty.w / 2 && p.z < landEnd.z - 4 && p.z > jetty.from - jetty.planks;
  const onPlanks = you => Math.abs(you.x - jetty.x) <= jetty.w / 2 && you.z <= jetty.from - 2 && you.z >= jetty.from - jetty.planks
    && (you.y ?? floor(you.x, you.z)) > jetty.top - 0.3;
  const wet = you => (Boolean(you.water) || you.depth > 0.2) && you.z < jetty.from && Math.abs(you.x - jetty.x) > jetty.w / 2 - 0.5;
  function placeOf(book, id) {
    if (typeof id !== 'string') return null;
    const thing = story.items[id]?.at ? story.items[id] : book?.spots?.[id];
    if (thing?.at) return spot(thing.at[0], thing.at[1], thing.y);
    const p = ground.SPOTS?.[id];
    return p ? spot(p.x, p.z) : null;
  }
  // the nearest of several places, and another only when it is clearly nearer: the sign does not jump to and fro
  let picked = null;
  function nearest(of_, places, you) {
    const me = [you.x, you.z];
    let best = places.reduce((b, p, i) => (far(me, p) < far(me, places[b]) ? i : b), 0);
    if (picked?.of === of_ && places[picked.i] && far(me, places[best]) > far(me, places[picked.i]) - NEARER) best = picked.i;
    picked = { of: of_, i: best };
    return places[best];
  }
  // where the running step of a job is, when its activity has no target of its own
  function stepPlace(book, step, job, you) {
    const at = step.from ?? step.to ?? step.route?.[0] ?? step.trail?.[0];
    if (typeof at === 'string') return placeOf(book, at);
    if (at) return spot(at[0], at[1]);
    if (step.at) return spot(...nearest(`${job}:${step.id}`, step.at, you));
    return step.do === 'hack' ? placeOf(book, JOB_LOCKS.find(l => l.job === job)?.spot) : null;
  }

  let flock = -1;
  function meadow(you) {
    const flocks = ground.LOOK?.meadows ?? [], sparks = ground.TOUCH?.sparks ?? [];
    const some = f => sparks.some((p, i) => p.flock === f && !(you.home?.[i] > you.time)); // lights that are not taken
    const d = f => far([you.x, you.z], flocks[f]);
    let best = -1;
    flocks.forEach((_, f) => { if (some(f) && (best < 0 || d(f) < d(best))) best = f; });
    if (best >= 0 && flock >= 0 && flock < flocks.length && some(flock) && d(best) > d(flock) - NEARER) best = flock;
    flock = best;
    return best < 0 ? null : spot(flocks[best][0], flocks[best][1]);
  }

  // ---- the way: found once for each goal, then followed, and mended in small pieces as you walk ----
  let route = null, of = null, aim = null, on = 0, mended = null, rounded = null;

  function straight(a, b, to) {
    const n = Math.ceil(far(a, b) / EVERY);
    for (let i = 1; i <= n; i++) {
      const p = part(a, b, i / n);
      if (far(p, to) > AT_END && !stands(p[0], p[1])) return false;
    }
    return true;
  }

  // the nearest point of the way, on its pieces lo to hi → { d, j, q }. At a corner: the next piece
  function closest(p, lo = 0, hi = route.length - 2) {
    let best = { d: Infinity, j: 0, q: route[0] };
    for (let j = Math.max(0, lo); j <= Math.min(route.length - 2, hi); j++) {
      const a = route[j], b = route[j + 1], dx = b[0] - a[0], dz = b[1] - a[1], long = dx * dx + dz * dz;
      const q = part(a, b, long ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / long)) : 0), d = far(p, q);
      if (d < best.d + 1e-6) best = { d, j, q };
    }
    return best;
  }

  function anew(me, to, run) {
    if (run) { route = run; const { j } = closest(me); route = [me, ...run.slice(j + 1)]; }
    else route = [me, ...ground.way(me, to)];
    if (route.length < 2) route = [me, to];
    aim = to; on = 0; mended = me; rounded = null;
  }

  // round a thing that the ways do not see (a leg of the island's ways may run through a small one): a search over a
  // grid of 1 m laid from where you stand, the cells nearer to `join` first, then pulled straight → the points after
  // `from`, the last one `join`, or null
  function around(from, join, to) {
    const ei = Math.round(join[0] - from[0]), ej = Math.round(join[1] - from[1]);
    const i0 = Math.min(0, ei) - ROOM, j0 = Math.min(0, ej) - ROOM, wide = Math.abs(ei) + 2 * ROOM + 1, tall = Math.abs(ej) + 2 * ROOM + 1;
    const at = k => [from[0] + i0 + (k % wide), from[1] + j0 + Math.floor(k / wide)];
    const start = -j0 * wide - i0, back = new Map([[start, -1]]), walked = new Map([[start, 0]]), queue = [[start]];
    for (let low = 0; low < queue.length;) {
      if (!queue[low]?.length) { low++; continue; }
      const k = queue[low].pop(), here = at(k);
      if (far(here, join) <= 1.5 && straight(here, join, to)) {
        const cells = [join];
        for (let c = k; c !== start; c = back.get(c)) cells.unshift(at(c));
        const short = [];
        for (let i = 0, a = from; i < cells.length; i++) if (i + 1 === cells.length || !straight(a, cells[i + 1], to)) short.push(a = cells[i]);
        return short;
      }
      const i = k % wide, j = (k - i) / wide;
      for (const [di, dj] of DIRS) {
        const a = i + di, b = j + dj, n = b * wide + a;
        if (a < 0 || b < 0 || a >= wide || b >= tall || back.has(n)) continue;
        const p = at(n), m = part(here, p, 0.5), last = far(p, to) <= AT_END; // the goal may have a thing on it
        if (!last && !stands(p[0], p[1])) { back.set(n, null); continue; } // a thing stands there
        if (!last && !stands(m[0], m[1])) continue; // not across this corner: perhaps from another side
        const g = walked.get(k) + (di && dj ? Math.SQRT2 : 1), f = Math.floor(g + 2 * far(p, join));
        back.set(n, k);
        walked.set(n, g);
        (queue[f] ??= []).push(n);
        low = Math.min(low, f);
      }
    }
    return null;
  }

  // the goal has walked on: only the end of the way is changed
  function follow(me, to) {
    const [before, end] = route.slice(-2), open = p => far(p, to) < 40 && straight(p, to, to);
    if (open(me)) { route = [me, to]; on = 0; }
    else if (open(before)) route[route.length - 1] = to;
    else if (open(end)) route.push(to);
    else route.push(...(around(end, to, to) ?? ground.way(end, to)));
    aim = to;
  }

  // you are beside the way. Join it at the farthest point ahead that you can walk straight to, the goal itself first: the
  // arrowheads do not lead away from the goal while you could run at it. Else some metres further on, by a short way round
  function mend(me, to, near) {
    on = 0; mended = me;
    for (let j = route.length - 2; j >= near.j; j--) {
      const a = j === near.j ? near.q : route[j], b = route[j + 1], long = far(a, b);
      for (let d = long; d > 0.5; d -= LOOKS) {
        const p = part(a, b, d / long);
        if (far(me, p) < SEEN && straight(me, p, to)) { route = [me, ...(d < long ? [p] : []), ...route.slice(j + 1)]; return; }
      }
    }
    let j = near.j, at = near.q, left = JOIN;
    while (j < route.length - 2 && far(at, route[j + 1]) < left) { left -= far(at, route[j + 1]); at = route[++j]; }
    const whole = far(at, route[j + 1]);
    let join = whole > left ? part(at, route[j + 1], left / whole) : route[j + 1], rest = whole > left ? j + 1 : j + 2;
    // not inside a thing: a metre further, and further
    while (rest === j + 1 && !stands(join[0], join[1])) {
      const d = far(join, route[rest]);
      if (d > 1) join = part(join, route[rest], 1 / d); else join = route[rest++];
    }
    route = [me, ...(straight(me, join, to) ? [join] : around(me, join, to) ?? ground.way(me, join)), ...route.slice(rest)];
  }

  // the first REACH metres, ended where something stops you (the last steps to the goal may run into what stands on it).
  // From high up nothing below stops the eye
  function clip(line, to, over) {
    const out = [line[0]];
    let left = REACH;
    for (let k = 1; k < line.length && left > 0.05; k++) {
      const a = out.at(-1), d = far(a, line[k]);
      if (d < 0.05) continue;
      const long = Math.min(d, left), end = d > left ? part(a, line[k], left / d) : line[k], n = Math.ceil(long / EVERY);
      let last = a, stopped = false;
      for (let i = 1; i <= n && !stopped; i++) {
        const p = part(a, end, i / n);
        if (over || far(p, to) <= AT_END || stands(p[0], p[1])) last = p;
        else if (far(p, line[0]) > 1) stopped = true; // a wall beside your own feet does not count, nor does the way end in it
      }
      if (!stopped) last = end;
      if (last !== a) out.push(last);
      if (stopped) break;
      left -= long;
    }
    return out.length > 1 ? out.map(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100]) : [];
  }

  // in the air, in water or up on a roof the way stays as it is
  const high = you => you.y !== undefined && you.y - floor(you.x, you.z) > 2;
  const aloft = you => (you.ground === undefined ? Boolean(you.air) : !you.ground) || Boolean(you.water) || you.depth > 0.6 || high(you);

  function path(key, you, to, run) {
    const me = [you.x, you.z];
    if (key !== of || !route || far(aim, to) > JUMP) { of = key; anew(me, to, run); }
    else if (far(route.at(-1), to) > 1.5) follow(me, to);
    if (route.length > 120) anew(me, to, run);
    let near = closest(me, on - 1, on + 2);
    if (near.d > OFF) near = closest(me);
    if (near.d > OFF && far(mended, me) > 2 && !aloft(you)) {
      if (near.d > LOST) anew(me, to, run); else mend(me, to, near);
      near = closest(me);
    }
    on = near.j;
    const sees = p => straight(me, far(me, p) > REACH ? part(me, p, REACH / far(me, p)) : p, to);
    const ahead = [me], next = route[on + 1];
    if (!sees(next)) { // do not cut the corner: back onto the way, a little ahead of where you are beside it
      const long = far(near.q, next), on2 = part(near.q, next, long ? Math.min(1, BACK / long) : 0);
      ahead.push(straight(me, on2, to) ? on2 : near.q);
    }
    ahead.push(...route.slice(on + 1));
    const told = clip(ahead, to, high(you));
    // the way ends at something, far from the goal, or starts through it (not every leg of the island's ways is sound):
    // round it, from here
    const bad = (metres(told) < SHORT && far(me, to) >= SHORT + AT_END) || (told.length > 1 && !sees(told[1]));
    if (!bad || aloft(you) || (rounded && far(rounded, me) < 2)) return told;
    mend(me, to, near);
    rounded = me;
    return clip(route, to);
  }

  // ---- Roni's lap: while she waits for it, it is the goal. Round the wall the way you run it → { at, way, lap } ----
  let turn = 1; // 1: the angle round the wall, atan2 of z over x, grows
  function roundWall(you) {
    const dx = you.x - FIREWALL.x, dz = you.z - FIREWALL.z, r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
    // the way you run round it; standing, the way you have run, and else the way you look
    const runs = Math.cos(a) * (you.vz ?? 0) - Math.sin(a) * (you.vx ?? 0), turned = you.lap?.turned ?? 0;
    const looks = Math.sin(a) * Math.sin(you.heading ?? 0) - Math.cos(a) * Math.cos(you.heading ?? 0);
    if (Math.abs(runs) > 2) turn = Math.sign(runs);
    else if (Math.abs(turned) > 0.5) turn = Math.sign(turned);
    else if (Math.abs(looks) > 0.5) turn = Math.sign(looks);
    const R = Math.max(LAP.near, Math.min(LAP.far, r));
    const on = s => [FIREWALL.x + R * Math.cos(a + turn * s / R), FIREWALL.z + R * Math.sin(a + turn * s / R)];
    const share = Math.min(1, Math.floor(20 * Math.abs(turned) / (2 * Math.PI)) / 20); // steps of 5 %, 100 % only when done
    if (r > LAP.lost) return { at: on(0), way: path('lap', you, on(0)), lap: share };
    of = null; route = null;
    const line = [[you.x, you.z]];
    for (let s = (Math.abs(r - R) < 1 ? 1 : 2) * LAP.step; s <= LAP.ahead; s += LAP.step) line.push(on(s));
    return { at: on(LAP.ahead), way: clip(line, on(LAP.ahead)), lap: share };
  }

  // ---- which line is it? → { id, sign, go, place, run?, lit? } ----
  function ofJob(book, step, job, next, you, target) {
    if (!step?.next || step.do === 'card') return null;
    const list = Array.isArray(step.next) ? step.next : [step.next];
    const i = list.findIndex(n => fits(typeof n === 'string' ? n : n.text, next.text));
    if (i < 0) return null;
    const key = `${job}:${step.id}${Array.isArray(step.next) ? `:${i}` : ''}`, line = words.jobs[key];
    if (!line) return null;
    const at = typeof list[i] === 'string' ? null : list[i].at;
    const place = target ? spot(target.x, target.z) : at ? spot(at[0], at[1]) : stepPlace(book, step, job, you);
    return { id: `job:${key}`, sign: line.sign, go: line.go, place };
  }
  function ofBook(book, name, next) {
    const list = book?.next ?? [];
    let best = -1;
    list.forEach((e, i) => { if (e.to === next.id && fits(e.text, next.text) && (best < 0 || written(e.text) > written(list[best].text))) best = i; });
    if (best < 0) return null;
    const e = list[best], line = table[name]?.[best];
    if (!line) return null;
    const place = e.at ? spot(e.at[0], e.at[1]) : placeOf(book, e.to);
    return { id: `${e.to}|${line.go}`, sign: words.signs[e.to] ?? '', go: line.go, place, lit: Boolean(e.lights) };
  }
  function ofFilm(next) {
    const film = films.find(f => fits(f.text, next.text));
    const line = film && words.shows[film.key];
    if (!line) return null;
    const wait = String(film.beat.wait ?? ''), to = film.beat.play?.to;
    const place = wait.startsWith('go:') ? placeOf(film.book, wait.slice(3)) : Array.isArray(to) ? spot(to[0], to[1]) : null;
    return { id: `show:${film.key}`, sign: line.sign, go: line.go, place };
  }

  const fill = (text, state) => text.replace(/\{(\w+)\}/g, (all, k) => (CAPS.includes(k) ? all : k === 'try' ? RULES.try : state.num[k] ?? all));

  return function goal(state, next, job = null, you) {
    if (!state || state.over || !next?.text || !you) { of = null; route = null; return null; }
    const name = story.chapters.chapters.find(c => c.id === state.chapter)?.book, book = story.books[name];
    const doing = state.work?.doing, running = job?.job ?? doing?.id;
    const step = job ?? story.books.island?.jobs?.[running]?.steps.find(s => s.id === doing.step);
    let found = ofJob(book, step, running, next, you, job?.target);
    if (!found && next.id === 'race') found = { id: 'race', sign: words.signs.race, go: words.race, place: spot(ENTER.x, ENTER.z), run: RUN };
    found ??= ofBook(book, name, next) ?? ofFilm(next)
      // a line that goals.json does not know (an old version of the story): what the game itself calls it
      ?? { id: `${next.id ?? ''}|${next.text}`, sign: words.signs[next.id] ?? '', go: next.short || next.text, place: placeOf(book, next.id) };
    let { id, sign, go, place, run } = found, key = id;
    const f = state.flags;
    if (next.id === 'gate' && f?.lapAsked && !f.lapDone && !f.dogAsked && !f.q3) { // as play.js lapped() counts it
      const round = roundWall(you), [x, z] = round.at;
      return {
        id, sign: words.signs.lap, go: fill(go, state), text: next.text, also: next.also ?? null,
        at: [x, floor(x, z), z], path: round.way, lights: false, left: null, lap: round.lap,
      };
    }
    if (next.lights) { // the lights come first: the sign, the ring and the way go to a meadow
      sign = words.signs.lights;
      if (!found.lit) { go = words.lights; id = `lights|${next.id}`; }
      place = meadow(you);
      key = `${id}|${flock}`;
    }
    const shore = Boolean(place) && overWater(place) && !onPlanks(you);
    if (shore) place = landEnd;
    const at = place && [place.x, place.y ?? floor(place.x, place.z), place.z];
    let way = [];
    if (shore && wet(you)) { // round the side of the deck: seen from the water nothing is in the way
      const side = jetty.x + Math.sign(you.x - jetty.x || 1) * (jetty.w / 2 + 1.5);
      way = clip([[you.x, you.z], [side, jetty.from - 1], [place.x, place.z]], [place.x, place.z], true);
      of = null; route = null;
    } else if (place) way = path(key, you, [place.x, place.z], run);
    else { of = null; route = null; }
    return {
      id, sign, go: fill(go, state), text: next.text, also: next.also ?? null, at, path: way,
      lights: Boolean(next.lights), left: Number.isFinite(job?.left) ? Math.max(0, Math.min(1, job.left)) : null,
    };
  };
}
