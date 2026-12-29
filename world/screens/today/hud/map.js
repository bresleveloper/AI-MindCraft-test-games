// Over the picture: 'map' (architecture.md, section 5): the round map of the big island, top right, and the whole island
// on Tab. North is up, you are the arrow in the middle. Where you have not been it is dark and its lines are broken;
// ground that a side holds is drawn in that side's own lines (white right angles, jagged lime, pink rings) and named
// under the map, so that it never hangs on a colour. A district that is off the round map stands on its rim as that
// side's mark. A friend's gift draws on both maps (M3-8): BADGE, what every Warden eye sees; TUNNELS, the holes and
// where each comes out; EXPRESS, the lanes and the way they go. It is told when it comes and when it goes (banner.js).
// The whole island holds the game while it is open (the set says pause { why: 'map' }). From game/hud/map.js: what
// never moves on it is the atlas of the service `chart`, which paints the island too. SCREEN's file, with map.css.
//   create(root, data, hands) → { set(part), turn(x, z, yaw), update(dt), open, show(bool), resize(), end() }
//   hands: chart() → the service chart('isle'), knownAt(x, z) → 0..1, port(id) and loan() (intents), pause(on),
//     closed() → a card, a question, the title or an ending is up, or one of the set's sheets
//   set(part): what is new, merged into what there was. true or false: a guest gave you the map (the guests still to find
//   are on it). Or { target: [x, z] | null (the story's NEXT), next: [x, z] | null (where PLAY has its light now, if that
//   is elsewhere), turf: { blockId: side }, light, ports: [{ id, at, name, state, signed, cost }],
//   met: [guest id | { id, at, name }], guests: [{ at, name }] (still to find), quests: [{ at, title, done }],
//   asks: { side: { id, title, tag } } | null (the rules', once the three stand at the phones: each side's next job),
//   powers: { badge, tunnels, express } | null (the rules' `hud().powers`), eyes: [{ id, x, z, yaw }] (where each Warden
//   eye looks now; without them the wedges stand as the eyes are built) }
import { el, sheet } from './frame.js';
import { words } from './words.js';
import { drawBlock, drawMark, drawPlace, markSvg, SIDE } from './chart.js';

const VIEW = 210;      // m: from the middle of the round map to its rim
const WHOLE = 690;     // m: the same of the whole island
const EVERY = 80;      // ms: the round map is drawn at most so often
const CHANGE = 4;      // s: a block that changed hands shows it so long (its border blinks, the new lines grow)
const GOLD = '#FFB84D', INK = 'rgba(6, 11, 30, .92)', TAU = Math.PI * 2;
export const DISTRICTS = { checkpoint: 'wardens', feed: 'socks', underside: 'strays' }; // whose district it is
// the atlas until the chart has said it
const NOWHERE = { span: [0, 0, WHOLE], places: [], meadows: [], ports: [], blocks: [], eyes: [], holes: [], lanes: [] };
const PORT_COLOUR = { new: '#8FF5E1', known: '#8FF5E1', free: '#5CF2A5', shut: '#9AABCB', here: GOLD };

// ---- pure: tested ----
// metres outside a ground of the atlas (a square with round corners, turned); negative: inside it
function turfOut({ x, z, r, turn = 0, corner = 9 }, px, pz) {
  const a = turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), dx = px - x, dz = pz - z;
  const qx = Math.abs(dx * c + dz * s) - (r - corner), qz = Math.abs(dz * c - dx * s) - (r - corner);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - corner;
}
// the ground that (x, z) lies on, the one that it lies deepest in if two overlap
export function blockAt(blocks, x, z) {
  let best = null, deep = 0;
  for (const b of blocks) {
    const out = turfOut(b, x, z);
    if (out <= deep) [best, deep] = [b, out];
  }
  return best;
}
// the place of the atlas that you are at, or null: the districts are wide, the rest are spots
export function placeAt(places, x, z) {
  return places.find(p => Math.hypot(x - p.at[0], z - p.at[1]) <= p.wide)?.id ?? null;
}
// what a port is to you: as PLAY says, or from what the rules know ({ signed, cost }: 0 friend, null shut)
export function portState(port, at = null) {
  if (port.state) return port.state;
  if (at && port.at && Math.hypot(at[0] - port.at[0], at[1] - port.at[1]) < 8) return 'here';
  if (port.cost === null) return 'shut';
  if (!port.signed) return 'new';
  return port.cost === 0 ? 'free' : 'known';
}
export const jumps = state => state === 'known' || state === 'free';
// where a point d = [dx, dz] metres from the middle stands on a round map of half width R px showing `view` metres
// each way: [x, y] from the middle, held to the rim at `room` px in from it
export function onRound(dx, dz, view, R, room) {
  const s = R / view, x = dx * s, y = dz * s, far = Math.hypot(x, y), rim = R - room;
  return far <= rim ? { x, y, out: false } : { x: x * rim / far, y: y * rim / far, out: true, a: Math.atan2(y, x) };
}

// ---- what a friend's gift shows: from the atlas ----
export const GIFTS = ['badge', 'tunnels', 'express'];
export const giftsOn = powers => GIFTS.filter(id => powers?.[id]);
export const giftChanges = (before, after) => ({ got: after.filter(id => !before.includes(id)), lost: before.filter(id => !after.includes(id)) });

// ---- drawing ----
function drawLane(g, [x1, y1], [x2, y2], wide, k) {
  const long = Math.hypot(x2 - x1, y2 - y1), angle = Math.atan2(y2 - y1, x2 - x1), w = Math.max(wide, 9 * k);
  g.save();
  g.translate(x1, y1);
  g.rotate(angle);
  g.fillStyle = 'rgba(255, 155, 214, .3)';
  g.strokeStyle = INK;
  g.lineWidth = Math.max(1, 1.5 * k);
  g.fillRect(0, -w / 2, long, w);
  g.strokeRect(0, -w / 2, long, w);
  g.lineCap = g.lineJoin = 'round';
  for (let x = w * .7; x < long - 2; x += w * 1.4) { // chevrons: the way it goes
    g.beginPath();
    g.moveTo(x - w * .28, -w * .34); g.lineTo(x + w * .18, 0); g.lineTo(x - w * .28, w * .34);
    g.lineWidth = Math.max(2.4, w * .34);
    g.strokeStyle = INK;
    g.stroke();
    g.lineWidth = Math.max(1.2, w * .18);
    g.strokeStyle = '#FF9BD6';
    g.stroke();
  }
  g.restore();
}
function drawTunnel(g, [x1, y1], [x2, y2], k) {
  g.save();
  g.setLineDash([6 * k, 5 * k]);
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
  g.lineWidth = 3.6 * k; g.strokeStyle = INK; g.stroke();
  g.lineWidth = 1.8 * k; g.strokeStyle = 'rgba(184, 245, 60, .9)'; g.stroke();
  g.restore();
}
function drawHole(g, x, y, r, n) {
  r = Math.max(r, 7); // room for a number of 12.5 px
  g.save();
  g.beginPath(); g.arc(x, y, r, 0, TAU);
  g.fillStyle = INK; g.fill();
  g.lineWidth = Math.max(1.6, r * .3); g.strokeStyle = '#B8F53C'; g.stroke();
  g.font = `700 ${Math.max(12.5, r * 1.35)}px Bahnschrift, "Segoe UI", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#EAF4FF';
  g.fillText(String(n), x, y + r * .08);
  g.restore();
}
function drawCone(g, x, y, r, yaw, half, k) {
  const middle = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
  g.save();
  g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, middle - half, middle + half); g.closePath();
  g.fillStyle = 'rgba(238, 242, 255, .36)'; g.fill();
  g.lineWidth = Math.max(1, 1.5 * k); g.strokeStyle = '#EEF2FF'; g.stroke();
  g.beginPath(); g.arc(x, y, Math.max(2, 3 * k), 0, TAU);
  g.fillStyle = '#EEF2FF'; g.fill();
  g.strokeStyle = INK; g.stroke();
  g.restore();
}
// every gift you have, at(x, z) → picture, s px a metre, k the size of the marks; an eye as `live` has it now
export function drawGifts(g, powers, at, s, k, atlas, live = () => null) {
  if (powers?.express) for (const lane of atlas.lanes) drawLane(g, at(...lane.a), at(...lane.b), lane.width * s, k);
  if (powers?.badge) for (const eye of atlas.eyes) {
    const now = live(eye.id);
    if (eye.kind === 'clerk' && now?.x === undefined) { // its beat: where it walks is where it looks
      g.save();
      g.setLineDash([4 * k, 4 * k]);
      g.lineWidth = Math.max(1.4, 2 * k); g.strokeStyle = '#EEF2FF';
      g.beginPath(); eye.path.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(...p))); g.stroke();
      g.restore();
      continue;
    }
    drawCone(g, ...at(now?.x ?? eye.x, now?.z ?? eye.z), Math.max(eye.r * s, 16 * k), now?.yaw ?? eye.yaw, eye.half, k);
  }
  if (powers?.tunnels) {
    const pairs = atlas.holes;
    for (const h of pairs) drawTunnel(g, at(...h.a), at(...h.b), k);
    for (const h of pairs) for (const end of [h.a, h.b]) drawHole(g, ...at(...end), Math.max(5.5 * k, 1.4 * s), h.n);
  }
}
function ring(g, x, y, r, width, colour) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.lineWidth = width;
  g.strokeStyle = colour;
  g.stroke();
}
function drawNext(g, x, y, k) {
  ring(g, x, y, 11 * k, 5.4 * k, INK);
  ring(g, x, y, 11 * k, 2.8 * k, GOLD);
}
function drawYou(g, x, y, yaw, k) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.rotate(-yaw);
  g.beginPath(); // what you look at, faintly: with it nobody takes your arrow for the mouse's
  g.moveTo(0, 0);
  g.arc(0, 0, 34, -Math.PI / 2 - .55, -Math.PI / 2 + .55);
  g.fillStyle = 'rgba(255, 244, 216, .36)';
  g.fill();
  g.beginPath();
  g.moveTo(0, -10);
  g.lineTo(8, 8);
  g.lineTo(0, 3.6);
  g.lineTo(-8, 8);
  g.closePath();
  g.lineJoin = 'round';
  g.strokeStyle = '#0A1024';
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = '#FFF4D8';
  g.fill();
  g.restore();
}
// the port the keys are on: four white corners. Not a ring: a gold ring is NEXT
function drawPicked(g, x, y, h) {
  g.save();
  g.beginPath();
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    g.moveTo(x + sx * h, y + sy * h * .45);
    g.lineTo(x + sx * h, y + sy * h);
    g.lineTo(x + sx * h * .45, y + sy * h);
  }
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = 5.4;
  g.strokeStyle = INK;
  g.stroke();
  g.lineWidth = 2.6;
  g.strokeStyle = '#FFFFFF';
  g.stroke();
  g.restore();
}
// a port: a lozenge. Not signed in: broken. Shut: crossed out
function drawPort(g, x, y, r, is) {
  const state = is === 'owe' ? 'shut' : is; // your debt shuts it
  const colour = PORT_COLOUR[state] ?? PORT_COLOUR.known;
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.moveTo(0, -r); g.lineTo(r, 0); g.lineTo(0, r); g.lineTo(-r, 0);
  g.closePath();
  g.fillStyle = INK;
  g.fill();
  g.lineWidth = Math.max(1.4, r * .3);
  g.strokeStyle = colour;
  if (state === 'new') g.setLineDash([r * .55, r * .4]);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = colour;
  if (state === 'shut') {
    g.beginPath();
    g.moveTo(-r * .35, -r * .35); g.lineTo(r * .35, r * .35); g.moveTo(r * .35, -r * .35); g.lineTo(-r * .35, r * .35);
    g.stroke();
  } else if (state !== 'new') { g.beginPath(); g.arc(0, 0, r * .28, 0, TAU); g.fill(); }
  g.restore();
}
// a guest: a small face. Still to find: its outline broken, as everything you do not have yet
function drawGuest(g, x, y, r, found) {
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fillStyle = found ? '#EAF4FF' : INK;
  g.fill();
  g.lineWidth = Math.max(1.2, r * .25);
  g.strokeStyle = found ? INK : '#EAF4FF';
  if (!found) g.setLineDash([r * .5, r * .4]);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = found ? INK : '#EAF4FF';
  for (const side of [-1, 1]) { g.beginPath(); g.arc(side * r * .35, -r * .15, r * .14, 0, TAU); g.fill(); }
  g.restore();
}
// a quest seen: a lilac lozenge with a mark in it; done: ticked
function drawQuest(g, x, y, r, done) {
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.moveTo(0, -r * 1.2); g.lineTo(r, 0); g.lineTo(0, r * 1.2); g.lineTo(-r, 0);
  g.closePath();
  g.fillStyle = done ? '#3B2A66' : '#C9B8FF';
  g.fill();
  g.lineWidth = Math.max(1.2, r * .25);
  g.strokeStyle = done ? '#C9B8FF' : INK;
  g.stroke();
  g.strokeStyle = done ? '#C9B8FF' : INK;
  g.lineWidth = Math.max(1.4, r * .3);
  g.lineCap = 'round';
  g.beginPath();
  if (done) { g.moveTo(-r * .4, 0); g.lineTo(-r * .08, r * .32); g.lineTo(r * .45, -r * .3); }
  else { g.moveTo(0, -r * .48); g.lineTo(0, r * .1); g.moveTo(0, r * .46); g.lineTo(0, r * .47); }
  g.stroke();
  g.restore();
}
// words on the map, with a dark edge so that they are read on any ground
function label(g, text, x, y, px, colour = '#EAF4FF') {
  g.save();
  g.font = `600 ${px}px Bahnschrift, "Segoe UI", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.letterSpacing = '0.06em';
  g.lineJoin = 'round';
  g.lineWidth = px * .34;
  g.strokeStyle = INK;
  g.strokeText(text, x, y);
  g.fillStyle = colour;
  g.fillText(text, x, y);
  g.restore();
}

export function create(root, data, hands = {}) {
  sheet('map');
  const say = words(data), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const chart = () => hands.chart?.() ?? null;
  const now = { next: null, target: null, turf: null, light: null, all: false, ports: [], met: [], guests: null, quests: [], asks: null, powers: undefined, eyes: null };
  let looked = 0; // s since the eyes were drawn: they turn though you stand
  const ports = new Map(); // id → { id, at, name, state, signed, cost }
  const holders = new Map(), changes = new Map(); // blockId → side; blockId → { from, t }
  let me = null, drawn = null, stale = true, last = -Infinity, open = false, picked = null, painted = false;
  const listen = new AbortController(); // your keys and the window's, taken back at the end
  let atlas = NOWHERE, grounds = []; // what never moves, once the chart has said it
  const placeOf = id => atlas.places.find(p => p.id === id);
  const eyeNow = id => now.eyes?.find(e => e.id === id);
  function learn() {
    if (atlas !== NOWHERE) return;
    const a = chart()?.atlas;
    if (!a) return;
    atlas = a;
    // each side's own ground never changes hands; the blocks round the bench do
    grounds = atlas.blocks;
    for (const p of atlas.ports) {
      const had = ports.get(p.id);
      ports.set(p.id, { ...had, id: p.id, name: had?.name ?? p.name, at: had?.at ?? p.at });
    }
  }

  const sideName = side => say.factions[side]?.name ?? '';
  const holderOf = b => now.turf?.[b.id] ?? b.holder ?? null;
  const known = (x, z) => hands.knownAt?.(x, z) ?? 1;
  const goal = () => now.next ?? now.target;
  const covered = () => open || /\b(reading|asking|sheeted|mirrored|ended|hidden)\b/.test(root.className);
  const painting = () => (chart()?.ready ? chart() : null);

  // ---- the round map ----
  const canvas = el('canvas'), round = el('div', 'imap-round', canvas);
  const place = el('span', 'place'), ground = el('span', 'ground'), where = el('div', 'imap-where', place, ground);
  const opener = el('button', 'imap-open', el('kbd', '', say.map.key), el('span', '', say.map.open));
  opener.type = 'button';
  const chips = el('div', 'imap-gifts');
  chips.hidden = true;
  const mini = el('div', 'imap', round, where, chips, opener);
  mini.hidden = true;
  mini.addEventListener('mousedown', e => e.preventDefault()); // no button takes the focus
  root.append(mini);
  const g = canvas.getContext('2d');

  function drawRound() {
    const D = canvas.clientWidth;
    if (!D || !me) return false;
    const dpr = Math.min(2, devicePixelRatio || 1), px = Math.round(D * dpr);
    if (canvas.width !== px) canvas.width = canvas.height = px;
    const R = D / 2, k = D / 250, s = R / VIEW;
    const at = (x, z) => [R + (x - me.x) * s, R + (z - me.z) * s];
    const inView = (x, z, room = 0) => Math.hypot(x - me.x, z - me.z) * s <= R + room;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, D, D);
    g.save();
    g.beginPath();
    g.arc(R, R, R, 0, TAU);
    g.clip();
    g.fillStyle = '#070F28';
    g.fillRect(0, 0, D, D);
    if (painting()) {
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      painting().draw(g, me.x, me.z, VIEW, px);
      g.restore();
    }
    for (const b of grounds) {
      if (!inView(b.x, b.z, b.r * 1.5 * s)) continue;
      const change = changes.get(b.id);
      const grow = change && !calm.matches ? Math.min(1, change.t / 1.2) : 1;
      const blink = Boolean(change) && (calm.matches || Math.floor(change.t * 3.3) % 2 === 0);
      drawBlock(g, holderOf(b), ...at(b.x, b.z), b.r * s, { turn: b.turn, corner: (b.corner ?? 9) * s, scale: k, grow, before: change?.from, blink, alpha: .9 });
    }
    drawGifts(g, now.powers, at, s, k, atlas, eyeNow);
    for (const { id, at: [x, z], tint } of atlas.places) {
      if (!inView(x, z, 14 * k)) continue;
      const [X, Y] = at(x, z);
      if (DISTRICTS[id]) drawMark(g, DISTRICTS[id], X, Y, 22 * k); // a district is its side's mark
      else drawPlace(g, id, X, Y, 10 * k, { dashed: known(x, z) < .5, tint });
    }
    for (const p of ports.values()) if (p.at && inView(...p.at, 6 * k)) {
      const [X, Y] = at(...p.at);
      drawPort(g, X + 11 * k, Y + 11 * k, 6 * k, portState(p, [me.x, me.z]));
    }
    for (const q of now.quests) if (!q.done && inView(...q.at, 6 * k)) drawQuest(g, ...at(...q.at), 5.5 * k, false);
    for (const guest of toFind()) if (inView(...guest.at, 6 * k)) drawGuest(g, ...at(...guest.at), 4.6 * k, false);
    g.restore();

    // on the rim: the districts that are off it, and what is next
    for (const [id, side] of Object.entries(DISTRICTS)) {
      const home = placeOf(id)?.at;
      if (!home) continue;
      const p = onRound(home[0] - me.x, home[1] - me.z, VIEW, R, 12 * k);
      if (p.out) drawMark(g, side, R + p.x, R + p.y, 20 * k);
    }
    if (goal()) {
      const p = onRound(goal()[0] - me.x, goal()[1] - me.z, VIEW, R, 12 * k);
      drawNext(g, R + p.x, R + p.y, k);
      if (p.out) { // an arrow past the ring: it is further that way
        g.save();
        g.translate(R + p.x, R + p.y);
        g.rotate(p.a);
        g.beginPath();
        g.moveTo(19 * k, 0); g.lineTo(13 * k, -6 * k); g.lineTo(13 * k, 6 * k);
        g.closePath();
        g.lineWidth = 3 * k;
        g.strokeStyle = INK;
        g.stroke();
        g.fillStyle = GOLD;
        g.fill();
        g.restore();
      }
    }
    drawYou(g, R, R, me.yaw, k);
    return true;
  }

  // the two words under the round map: the place you are at, and whose ground you stand on
  let said = '';
  function tellWhere() {
    if (!me) return;
    const at = placeAt(atlas.places, me.x, me.z), block = blockAt(grounds, me.x, me.z), side = block ? holderOf(block) : undefined;
    const sum = `${at}:${block?.id}:${side}`;
    if (sum === said) return;
    const moved = said && said.split(':')[2] !== String(side);
    said = sum;
    place.hidden = !at;
    place.textContent = at ? (placeOf(at)?.name ?? at).toUpperCase() : '';
    ground.hidden = side === undefined;
    if (side === undefined) return;
    ground.dataset.side = side ?? 'none';
    ground.innerHTML = side ? markSvg(side) : '';
    ground.append(el('span', '', side ? say.map.ground.replace('{side}', sideName(side)) : say.map.nobody));
    if (moved && !calm.matches) ground.animate([{ scale: 1 }, { scale: 1.18, offset: .3 }, { scale: 1 }], 500);
  }

  // ---- the whole island ----
  const whole = el('canvas'), sheetMap = el('div', 'atlas-map', whole);
  const side = el('div', 'atlas-side');
  const closer = el('button', 'atlas-close', el('kbd', '', say.map.key), el('span', '', say.map.close));
  closer.type = 'button';
  const page = el('div', 'atlas', el('div', 'atlas-sheet', sheetMap, side));
  page.hidden = true;
  page.setAttribute('role', 'dialog');
  page.setAttribute('aria-label', say.map.title);
  page.addEventListener('mousedown', e => e.preventDefault());
  root.append(page);
  const a = whole.getContext('2d');

  const toFind = () => now.guests ?? (now.all ? (data?.books?.island?.guests ?? [])
    .filter(guest => !guest.if && !now.met.some(m => m.id === guest.id || m.name === guest.name)) : []);
  const order = id => atlas.places.findIndex(p => p.id === id) + 1 || 99;
  const sorted = () => [...ports.values()].sort((p, q) => order(p.id) - order(q.id));
  // what your debt shuts is known to the rules alone (game.hud().ports: no place on it, state 'owe'); PLAY's own
  // records of the ports say where they are and do not say this
  const owed = new Map();
  const stateOf = p => {
    const state = portState(p, me ? [me.x, me.z] : null);
    return owed.get(p.id) != null && jumps(state) ? 'owe' : state;
  };
  const costWords = p => {
    const state = stateOf(p);
    if (state === 'owe') return (data?.ui?.debt?.port ?? 'you owe {n}: shut').replace('{n}', owed.get(p.id));
    if (state === 'free') return say.map.free;
    if (state === 'known') return say.map.cost.replace('{n}', p.cost ?? 5);
    return say.map[state === 'new' ? 'unsigned' : state === 'shut' ? 'shut' : 'here'];
  };

  function drawWhole() {
    const D = whole.clientWidth;
    if (!D) return;
    const dpr = Math.min(2, devicePixelRatio || 1), px = Math.round(D * dpr);
    if (whole.width !== px) whole.width = whole.height = px;
    const k = D / 820, s = D / (2 * WHOLE);
    const at = (x, z) => [D / 2 + x * s, D / 2 + z * s];
    a.setTransform(dpr, 0, 0, dpr, 0, 0);
    a.fillStyle = '#070F28';
    a.fillRect(0, 0, D, D);
    if (painting()) {
      a.save();
      a.setTransform(1, 0, 0, 1, 0, 0);
      painting().draw(a, 0, 0, WHOLE, px);
      a.restore();
    }
    for (const b of grounds) drawBlock(a, holderOf(b), ...at(b.x, b.z), b.r * s, { turn: b.turn, corner: (b.corner ?? 9) * s, scale: 1.3 * k, alpha: .92 });
    drawGifts(a, now.powers, at, s, 1.2 * k, atlas, eyeNow);
    const font = Math.max(12.5, 14 * k); // no word on the map under 12.5 px
    for (const { id, name, at: [x, z], tint } of atlas.places) {
      const [X, Y] = at(x, z), r = Math.max(9, 14 * k), seen = known(x, z) >= .5;
      if (DISTRICTS[id]) drawMark(a, DISTRICTS[id], X, Y, r * 2.2);
      else drawPlace(a, id, X, Y, r, { dashed: !seen, tint });
      label(a, (name ?? id).replace(/^The /, '').toUpperCase(), X, Y + r + 3 * k, font, seen ? '#EAF4FF' : '#9AABCB');
    }
    sorted().forEach((p, i) => {
      if (!p.at) return;
      // left of its place's mark, not on it: there it can be read, and so can the corners when it is chosen
      const r = Math.max(7, 10 * k), home = placeOf(p.id)?.at, chosen = picked === p.id;
      let [X, Y] = at(...(home ?? p.at));
      X -= home ? Math.max(9, 14 * k) * 1.1 + r + 8 * k : 19 * k;
      if (!home) Y -= 10 * k;
      if (chosen) drawPicked(a, X, Y, r + 5 * k);
      drawPort(a, X, Y, r, stateOf(p));
      label(a, String(i + 1), X - r - (chosen ? 11 : 5) * k, Y - font / 2, Math.max(12.5, font * .92), PORT_COLOUR[stateOf(p)]);
    });
    for (const q of now.quests) drawQuest(a, ...at(...q.at), Math.max(6, 8 * k), q.done);
    for (const guest of toFind()) drawGuest(a, ...at(...guest.at), Math.max(5, 6.5 * k), false);
    for (const guest of now.met) if (guest.at) drawGuest(a, ...at(...guest.at), Math.max(5, 6.5 * k), true);
    if (goal()) {
      const [X, Y] = at(...goal());
      drawNext(a, X, Y, Math.max(1, 1.15 * k));
      label(a, say.map.next, X, Y - 16 * k - font, font, GOLD);
    }
    if (me) {
      const [X, Y] = at(me.x, me.z), r = Math.max(9, 14 * k);
      // under the arrow, unless a place's name stands there (you are at it): then over it
      const named = atlas.places.some(({ at: [x, z] }) => { const [px, py] = at(x, z); return Math.abs(px - X) < 46 * k + font && Math.abs(py + r + 3 * k - (Y + 14 * k)) < font * 1.2; });
      drawYou(a, X, Y, me.yaw, Math.max(1, 1.2 * k));
      label(a, say.map.you, X, named ? Y - Math.max(1, 1.2 * k) * 12 - font * 1.2 : Y + 14 * k, font, '#FFF4D8');
    }
  }

  // the words beside it: whose ground is which, the ports, whom you have met and what you have seen
  function swatch(who) {
    const node = el('canvas', 'swatch');
    node.width = node.height = 56;
    const c = node.getContext('2d');
    c.fillStyle = '#16385C';
    c.fillRect(0, 0, 56, 56);
    drawBlock(c, who, 28, 28, 25, { scale: 2 });
    return node;
  }
  function section(title, ...inside) {
    return el('section', '', el('h3', '', title), ...inside);
  }
  function jump(id) {
    const p = ports.get(id);
    if (!p || !jumps(stateOf(p)) || !hands.port) return;
    show(false);
    hands.port(id);
  }
  // QUESTS SEEN: what still waits first, what is done after it, ticked
  function questList() {
    if (!now.quests.length) return null;
    const done = now.quests.filter(q => q.done).length;
    const list = [...now.quests].sort((p, q) => Boolean(p.done) - Boolean(q.done));
    return el('section', 'atlas-todo', el('h3', '', say.map.quests, el('em', '', say.map.done.replace('{n}', done))),
      el('ul', 'atlas-quests', list.map(q => el('li', q.done ? 'done' : '', q.title))));
  }
  function writeSide() {
    const legend = el('ul', 'atlas-turf', Object.keys(SIDE).map(who => {
      const item = el('li', '', swatch(who), el('span', 'mark'), el('b', '', sideName(who)));
      item.dataset.side = who;
      item.querySelector('.mark').innerHTML = markSvg(who);
      return item;
    }));
    const list = sorted(), rows = list.map((p, i) => {
      const state = stateOf(p);
      const row = el('button', `atlas-port ${state}`, el('kbd', '', String(i + 1)), el('b', '', placeOf(p.id)?.name?.replace(/^The /, '') ?? p.name ?? p.id), el('span', '', costWords(p)));
      row.type = 'button';
      row.dataset.port = p.id;
      row.disabled = !jumps(state) || !hands.port;
      row.classList.toggle('picked', picked === p.id);
      row.addEventListener('click', () => jump(p.id));
      row.addEventListener('pointerenter', () => { if (picked !== p.id) { picked = p.id; markPicked(); drawWhole(); } });
      return el('li', '', row);
    });
    const light = typeof now.light === 'object' ? now.light?.value : now.light; // the rules say it with its name and tip
    const loan = hands.loan && light != null && light < 10 && list.some(p => stateOf(p) === 'here')
      ? el('button', 'atlas-loan', say.map.loan) : null;
    loan?.addEventListener('click', () => { show(false); hands.loan(); });
    // what each side would ask next, in the words of its card's button: a part that names a side has its colour
    const sideOf = text => Object.keys(SIDE).find(who => sideName(who) && text.toLowerCase().startsWith(sideName(who).toLowerCase()));
    const asks = Object.entries(now.asks ?? {}).map(([who, ask]) => {
      const mark = el('span', 'mark');
      mark.innerHTML = markSvg(who);
      const parts = String(ask.tag ?? '').split(', ').filter(Boolean).map(text => {
        const part = el('i', '', text), of = sideOf(text);
        if (of) part.dataset.side = of;
        return part;
      });
      const row = el('li', '', mark, el('b', '', ask.title), el('span', 'tags', parts));
      row.dataset.side = who;
      return row;
    });
    const gifts = giftsOn(now.powers).map(id => {
      const gift = say.powers[id], mark = el('span', 'mark');
      mark.innerHTML = markSvg(gift.side);
      const item = el('li', '', mark, el('b', '', gift.name), el('span', '', gift.short), el('small', '', gift.key));
      item.dataset.side = gift.side;
      return item;
    });
    // two columns, nothing to scroll: what you came for on the left, what you have on the right
    const column = (...inside) => el('div', 'atlas-col', inside.filter(Boolean));
    side.replaceChildren(
      el('header', '', el('h2', '', say.map.title), closer),
      column(questList(),
        list.length ? section(say.map.ports, el('ul', 'atlas-ports', rows), el('small', '', say.map.keys), loan) : null),
      column(gifts.length ? section(say.powers.title, el('ul', 'atlas-gifts', gifts)) : null,
        asks.length ? section(say.map.works, el('ul', 'atlas-works', asks)) : null,
        now.met.length ? section(`${say.map.met} ${now.met.length}`, el('p', 'atlas-names', now.met.slice(-12).reverse().map(m => m.name).join(', '))) : null,
        section(say.map.holds, legend),
        el('small', 'atlas-hint', say.map.hint)));
  }
  function markPicked(show = false) {
    for (const row of side.querySelectorAll('.atlas-port')) {
      row.classList.toggle('picked', row.dataset.port === picked);
      if (show && row.dataset.port === picked) row.scrollIntoView({ block: 'nearest' }); // on a narrow screen the list runs under the map
    }
  }
  function step(by) {
    const list = sorted().filter(p => jumps(stateOf(p)));
    if (!list.length) return;
    const i = list.findIndex(p => p.id === picked);
    picked = list[i < 0 ? (by > 0 ? 0 : list.length - 1) : (i + by + list.length) % list.length].id;
    markPicked(true);
    drawWhole();
  }

  // not while a card, the menu, the mind, a question or the first screen is up: the states say it
  const can = () => Boolean(me) && !hands.closed?.();
  function show(to) {
    to = Boolean(to) && can();
    if (to === open) return;
    open = to;
    page.hidden = !open;
    hands.pause?.(open); // the island stands still while it is up
    if (!open) return;
    learn();
    picked = sorted().find(p => jumps(stateOf(p)))?.id ?? null;
    writeSide();
    drawWhole();
    if (!calm.matches) page.animate([{ opacity: 0 }, { opacity: 1 }], 160);
  }
  opener.addEventListener('click', () => show(true));
  closer.addEventListener('click', () => show(false));
  const resize = () => { stale = true; if (open) drawWhole(); };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target?.type === 'text') return;
    if (!open) {
      if (e.code !== 'Tab' || !can()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) show(true);
      return;
    }
    if (e.code === 'KeyM') return; // the sound can be muted at any time
    e.preventDefault(); // the map has the keys: nobody walks behind it
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === 'Tab' || e.code === 'Escape') show(false);
    else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft' || e.code === 'KeyW' || e.code === 'KeyA') step(-1);
    else if (e.code === 'ArrowDown' || e.code === 'ArrowRight' || e.code === 'KeyS' || e.code === 'KeyD') step(1);
    else if (e.code === 'Enter' || e.code === 'NumpadEnter') jump(picked);
    else if (/^(Digit|Numpad)[1-9]$/.test(e.code)) jump(sorted()[Number(e.code.at(-1)) - 1]?.id);
  }, { capture: true, signal: listen.signal });

  // a gift that came or went since the last word is told; what you had already when the game opened is not news
  function gifts(powers) {
    const first = now.powers === undefined, { got, lost } = giftChanges(giftsOn(now.powers), giftsOn(powers));
    now.powers = powers ?? null;
    chips.hidden = !giftsOn(now.powers).length;
    chips.replaceChildren(...giftsOn(now.powers).map(id => {
      const gift = say.powers[id], chip = el('span');
      chip.dataset.side = gift.side;
      chip.innerHTML = markSvg(gift.side);
      chip.append(el('b', '', gift.name));
      return chip;
    }));
    if (first) return;
    for (const id of got) hands.banner?.show({ key: `gift-${id}`, tone: say.powers[id].side, title: `${say.powers.new}: ${say.powers[id].name}`, lines: [say.powers[id].gift, say.powers.tab], close: say.day.close });
    for (const id of lost) hands.banner?.show({ key: `gone-${id}`, tone: say.powers[id].side, title: say.powers[id].name, lines: [say.powers[id].gone], close: say.day.close });
  }

  function set(part) {
    if (part === null || part === undefined) return;
    if (typeof part === 'boolean') part = { all: part };
    learn();
    for (const key of ['next', 'target', 'turf', 'light', 'all', 'guests', 'quests', 'asks', 'eyes']) if (part[key] !== undefined) now[key] = part[key];
    if (part.powers !== undefined) gifts(part.powers);
    if (part.met !== undefined) now.met = (part.met ?? []).map(m => (typeof m === 'string' ? data?.books?.island?.guests?.find(one => one.id === m) ?? { id: m, name: m } : m));
    for (const p of part.ports ?? []) {
      if (p.at === undefined && p.x === undefined && 'signed' in p) owed.set(p.id, p.state === 'owe' ? p.owe ?? 0 : null);
      const had = ports.get(p.id);
      const at = p.at ?? (p.x !== undefined ? [p.x, p.z] : had?.at);
      ports.set(p.id, { ...had, ...p, at });
    }
    if (now.turf) for (const b of grounds) { // a block that changed hands shows it for a while: from the first word on
      const holder = holderOf(b);
      if (holders.has(b.id) && holders.get(b.id) !== holder) changes.set(b.id, { from: holders.get(b.id), t: 0 });
      holders.set(b.id, holder);
    }
    stale = true;
    said = '';
    if (open) { writeSide(); drawWhole(); }
  }
  function turn(x, z, yaw) {
    me = { x, z, yaw };
    if (!drawn || Math.hypot(x - drawn.x, z - drawn.z) > 1 || Math.abs(Math.atan2(Math.sin(yaw - drawn.yaw), Math.cos(yaw - drawn.yaw))) > .035) stale = true;
  }
  function update(dt) {
    learn();
    if (!painted && painting()) { painted = true; stale = true; if (open) drawWhole(); }
    if (!me) return;
    mini.hidden = false;
    if (changes.size && !covered()) { // it blinks when you can see it, not behind a card
      for (const [id, change] of changes) {
        change.t += dt;
        if (change.t > CHANGE) changes.delete(id);
      }
      stale = true;
    }
    if (open && !can()) show(false);
    if (now.powers?.badge && (looked += dt) > .2) { looked = 0; stale = true; }
    const t = performance.now();
    if (stale && t - last >= EVERY) {
      tellWhere();
      if (drawRound()) {
        last = t;
        stale = false;
        drawn = { ...me };
      }
    }
  }
  function end() {
    show(false);
    listen.abort();
    mini.remove();
    page.remove();
  }
  return {
    set, turn, update, show, resize, end,
    get open() { return open; },
  };
}
