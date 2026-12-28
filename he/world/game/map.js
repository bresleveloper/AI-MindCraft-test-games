// The minimap, top right (docs/plan-babylon.md, section 4; in the digital island's colours: docs/plan-babylon-digital.md,
// sections 1 to 3). North is up. The island is painted once from world/: the sea with its lit lines that come ashore, the
// glass land coloured by its height with thin height lines, the sand of the beach, the ways of light in the colours of
// the places they lead to, the little picture of each place, and the Window as a gold sign on the rim. Over that, at most
// ten times a second: you, what is next (a gold ring, wider than your arrow), the lights left in each meadow (cream dots,
// fewer as you eat them), the locks, and a pin with a name for Tirza, for each errand of hers that is open, so that "not
// now" loses nothing, for whom NEXT sends you to help and, on Friday, for the places you can still visit: never more than
// four names. The minus in its corner folds it, and that is kept. ui.css says when it is off the screen. Its words are
// data.ui.map's, and the names of people and things.
//   const map = createMap(root, { data, calm, ahead }); // root: #game. It makes <div id="map"> in it. ahead false: the
//                                                    // island is painted only when the map first shows
//   map.set({ next, things, flags, lights, help });  // after each command. next: [x, z] or null. things: game.things().
//                                                    // flags: game.state.flags. lights: how many are left in each
//                                                    // meadow, five numbers in the order of FLOCKS (world/places.js).
//                                                    // help: game.hud().help, whom else to name, or null
//   map.turn(x, z, yaw);                             // each frame. yaw: the camera's (move/follow.js), 0 looks north
//   map.boxes();                                     // what it covers, in px: names over things step aside
//   marks(things, flags, help)                       // pure: the ids that have a name on the map now, north first
//   waiting(flags)                                   // pure: an errand of hers is open
//   sign(g, place, x, y, size, colour)               // the little picture of a place on a 2D canvas, in a square `size`
//                                                    // wide, centred on (x, y). place: a key of TINT (world/net.js),
//                                                    // or 'dark'. colour: the place's own, unless one is given
import { coast, heightAt } from '../world/here.js';
import { HOLLOW } from '../world/land.js';
import { beach, PADS, TINT, WAYS } from '../world/net.js';
import { CLOUD, FIREWALL, FLOCKS, JETTY, LIBRARY, MOTI, PLATES, PLINTHS, PLOT } from '../world/places.js';

const MIDDLE = [6, 40], REACH = 195;  // m: the round piece of the world that it shows
const PAINT = 512;                    // px: the island is painted once, finer than any screen shows it
const EVERY = 100;                    // ms: redrawn at most so often
const FOLD = 'aimindcraft-he-map';       // it is open until you fold it away, and that is kept
const ERRANDS = ['heap', 'part', 'teller']; // hers
const FRIDAY = ['moti', 'friRoni', 'friBox', 'friShelf']; // the places of Friday
const MOST = 4;                       // names
const WEARS = { friRoni: 'roni', friBox: 'box', friShelf: 'hackers' }; // whose colour a place of Friday wears
const INK = 'rgba(8, 14, 34, .85)';   // round every mark, or it is lost on the island
const GOLD = '#FFB84D';               // what is next and the Window: on the island gold is for them and for you
const CREAM = '#FFF3DC';              // the lights
const DOT = { shut: '#F4F8FF', ask: '#FFC46B', hack: '#FF4F8B', over: 'rgba(176, 188, 216, .6)' }; // a lock
const CLUSTER = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)])];
const TAU = Math.PI * 2;

// the ids with a name on the map. help: an id, a list of them, or none. North first, so that the lines from the names do
// not cross
export function marks(things, flags, help = null) {
  const open = id => things.some(t => t.id === id && t.stage !== 'done');
  const asked = [help].flat().filter(Boolean);
  let ids;
  if (flags.friday) ids = (asked.length ? asked : FRIDAY.filter(id => id !== 'moti' || !flags.did_letters)).filter(open);
  else {
    const hers = flags.did_call ? [] : ['tirza']; // after the call her errands are over
    const promised = flags.callTell && !flags.did_call ? ['moti'] : [];
    // what must not drop out comes first, should there ever be more than four
    ids = [...new Set([...hers, ...promised, ...asked.filter(open), ...(flags.did_call ? [] : ERRANDS.filter(open))])];
  }
  const north = id => things.find(t => t.id === id)?.at[1] ?? 0;
  return ids.slice(0, MOST).sort((a, b) => north(a) - north(b));
}

// an errand of hers is open, from your first talk with her until the call: the folded map wears a lilac dot
export const waiting = flags => Boolean(flags.tirMet && !flags.did_call && !flags.friday);

// ---- the little pictures of the places, drawn in a square from -1 to 1. Thick strokes: they are read at 16 px ----
const trace = (g, points, close) => {
  g.beginPath();
  points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
  if (close) g.closePath();
};
const spot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const PICTURES = {
  moti(g) { // his screen on its foot, with his face
    trace(g, [[-.86, -.74], [.86, -.74], [.86, .42], [-.86, .42]], true);
    g.stroke();
    trace(g, [[0, .42], [0, .78]]);
    g.stroke();
    trace(g, [[-.46, .8], [.46, .8]]);
    g.stroke();
    spot(g, -.32, -.34, .14);
    spot(g, .32, -.34, .14);
    g.beginPath();
    g.arc(0, -.22, .34, .2 * Math.PI, .8 * Math.PI);
    g.stroke();
  },
  library(g) { // an open book
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, -.4);
      g.quadraticCurveTo(.45 * side, -.76, .9 * side, -.56);
      g.lineTo(.9 * side, .54);
      g.quadraticCurveTo(.45 * side, .34, 0, .7);
      g.closePath();
      g.stroke();
    }
  },
  roni(g) { // a flame of her ring of fire
    g.beginPath();
    g.moveTo(.08, -.98);
    g.bezierCurveTo(.2, -.5, .76, -.28, .76, .28);
    g.bezierCurveTo(.76, .72, .42, .96, 0, .96);
    g.bezierCurveTo(-.42, .96, -.76, .72, -.76, .28);
    g.bezierCurveTo(-.76, 0, -.62, -.22, -.42, -.4);
    g.bezierCurveTo(-.4, -.12, -.28, .02, -.1, .06);
    g.bezierCurveTo(-.34, -.34, -.26, -.68, .08, -.98);
    g.fill();
  },
  cloud(g) {
    g.beginPath();
    g.arc(-.54, .2, .38, Math.PI / 2, Math.PI * 1.5);
    g.arc(-.06, -.14, .52, Math.PI * 1.08, Math.PI * 1.86);
    g.arc(.52, .16, .42, Math.PI * 1.46, Math.PI / 2);
    g.closePath();
    g.fill();
  },
  jetty(g) { // the boat and its sails
    trace(g, [[-.04, -.96], [.76, .28], [-.04, .28]], true);
    g.fill();
    trace(g, [[-.3, -.52], [-.3, .28], [-.8, .28]], true);
    g.stroke();
    trace(g, [[-.92, .52], [.92, .52], [.56, .9], [-.56, .9]], true);
    g.fill();
  },
  plates(g) { // the stack of glass plates, with its bell
    for (const [y, half] of [[.84, .9], [.44, .66], [.04, .44]]) {
      trace(g, [[-half, y], [half, y]]);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(-.42, -.28);
    g.quadraticCurveTo(-.28, -.44, -.28, -.66);
    g.arc(0, -.66, .28, Math.PI, 0);
    g.quadraticCurveTo(.28, -.44, .42, -.28);
    g.closePath();
    g.fill();
  },
  darkweb(g) { // an eye in the dark
    g.beginPath();
    g.moveTo(-.96, 0);
    g.quadraticCurveTo(0, -.96, .96, 0);
    g.quadraticCurveTo(0, .96, -.96, 0);
    g.closePath();
    g.stroke();
    g.beginPath();
    g.ellipse(0, 0, .2, .42, 0, 0, TAU);
    g.fill();
  },
  market(g) { // a lemon, for the stall that sells them
    g.save();
    g.rotate(-.6);
    g.beginPath();
    g.moveTo(-.98, 0);
    g.quadraticCurveTo(-.74, -.1, -.6, -.38);
    g.bezierCurveTo(-.26, -.76, .26, -.76, .6, -.38);
    g.quadraticCurveTo(.74, -.1, .98, 0);
    g.quadraticCurveTo(.74, .1, .6, .38);
    g.bezierCurveTo(.26, .76, -.26, .76, -.6, .38);
    g.quadraticCurveTo(-.74, .1, -.98, 0);
    g.fill();
    g.restore();
    g.beginPath(); // its leaf
    g.moveTo(.3, -.6);
    g.quadraticCurveTo(.46, -1.04, .96, -.92);
    g.quadraticCurveTo(.82, -.5, .3, -.6);
    g.fill();
  },
};

export function sign(g, place, x, y, size, colour) {
  const id = place === 'dark' ? 'darkweb' : place;
  if (!PICTURES[id]) return;
  g.save();
  g.translate(x, y);
  g.scale(size / 2, size / 2);
  g.strokeStyle = g.fillStyle = colour ?? TINT[id];
  g.lineWidth = .2;
  g.lineCap = g.lineJoin = 'round';
  g.setLineDash([]);
  PICTURES[id](g);
  g.restore();
}

// ---- the island, painted once ----
const clamp = x => Math.max(0, Math.min(1, x));
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const SEA = rgb('#0A1C46'), SHALLOW = rgb('#14456E'), LOW = rgb('#0F4C62'), HIGH = rgb('#4C93BE'), MINT = rgb('#8FF5E1'), PALE = rgb('#F0FFF0');
const SAND = rgb('#8DC4C2'), HOLLOWED = rgb('#170B33'), VIOLET = rgb('#9A6BFF');
const LINE = 2.4;                     // m: between the map's height lines, every fourth of the ground's
const WAVES = [[-.8, .34], [-2.2, .24], [-4, .15]]; // metres under water and how bright: the lit lines that come ashore
const STRAND = 2.5;                   // px of the painting: a strand of light in a way
const SIGN = 36;                      // px of the painting: a place's picture
// where each picture stands. The boat's is a little short of the boat, clear of the rim
const PLACES = {
  moti: [MOTI.x, MOTI.z], roni: [FIREWALL.x, FIREWALL.z], library: [LIBRARY.x, LIBRARY.z], cloud: [CLOUD.x, CLOUD.z],
  jetty: [JETTY.x, -130], plates: [PLATES[0].x, PLATES[0].z], darkweb: [HOLLOW[0], HOLLOW[1] + 14], market: [PLOT.x, PLOT.z],
};

// sea, sand and glass land, a pixel at a time
function ground(g) {
  const n = PAINT, s = n / (2 * REACH), by = Math.round(3 * s), image = g.createImageData(n, n), d = image.data;
  const tall = new Float32Array(n * n).fill(NaN); // heights are asked only where they are needed
  const wx = i => MIDDLE[0] - REACH + (i + 0.5) / s, wz = j => MIDDLE[1] - REACH + (j + 0.5) / s;
  const at = (i, j) => {
    const p = Math.max(0, Math.min(n - 1, i)), q = Math.max(0, Math.min(n - 1, j)), k = q * n + p;
    if (tall[k] !== tall[k]) tall[k] = heightAt(wx(p), wz(q));
    return tall[k];
  };
  const c = new Float64Array(3); // the colour of one pixel
  const to = (other, t) => { if (t > 0) for (let i = 0; i < 3; i++) c[i] += (other[i] - c[i]) * t; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const inside = n / 2 - Math.sqrt((i + 0.5 - n / 2) ** 2 + (j + 0.5 - n / 2) ** 2); // px in from the rim
    if (inside <= 0) continue;
    const x = wx(i), z = wz(j);
    let light = 1;
    c.set(SEA);
    if (coast(x, z) > -20) { // near the shore, and on land
      const h = at(i, j), slope = Math.hypot(at(i + 1, j) - at(i - 1, j), at(i, j + 1) - at(i, j - 1)) / 2 || 1e-6; // m a pixel
      const off = level => Math.abs(h - level) / slope; // px to where the land is that high
      if (h <= 0.05) {
        to(SHALLOW, clamp(1 + h / 3));
        for (const [level, glow] of WAVES) to(MINT, clamp(1.2 - off(level)) * glow);
      } else {
        c.set(LOW);
        to(HIGH, clamp((h - 2) / 13));
        const hollow = clamp((46 - Math.hypot(x - HOLLOW[0], z - HOLLOW[1])) / 20); // black glass, violet lines
        to(HOLLOWED, hollow);
        if (beach(x, z)) to(SAND, 0.55);
        const line = clamp(1.2 - off(Math.round(h / LINE) * LINE));
        if (line) { // mint low, white high
          const high = clamp((h - 6) / 10);
          to(MINT.map((low, k) => (low + (PALE[k] - low) * high) * (1 - hollow) + VIOLET[k] * hollow), line * 0.55);
        }
        light = 1 + (at(i - by, j - by) - at(i + by, j + by)) * 0.03; // from the north-west, so that the hills can be read
      }
      to(MINT, clamp(1.4 - off(0.05)) * 0.85); // the water line
    }
    const o = (j * n + i) * 4;
    d[o] = c[0] * light;
    d[o + 1] = c[1] * light;
    d[o + 2] = c[2] * light;
    d[o + 3] = 255 * clamp(inside);
  }
  g.putImageData(image, 0, 0);
}

// a line d px beside another, its bends mitred: the strands of a way stay apart through them
function beside(points, d) {
  const normal = i => {
    const [ax, ay] = points[i], [bx, by] = points[i + 1], l = Math.hypot(bx - ax, by - ay);
    return [(ay - by) / l, (bx - ax) / l];
  };
  return points.map(([x, y], i) => {
    const a = normal(Math.max(0, i - 1)), b = normal(Math.min(points.length - 2, i)), k = d / (1 + a[0] * b[0] + a[1] * b[1]);
    return [x + (a[0] + b[0]) * k, y + (a[1] + b[1]) * k];
  });
}

function paint() {
  // drawn by the processor, both canvases of the map: on the graphics card their shapes took antialiasing buffers
  const base = Object.assign(document.createElement('canvas'), { width: PAINT, height: PAINT }), g = base.getContext('2d', { willReadFrequently: true });
  const s = PAINT / (2 * REACH), X = x => (x - MIDDLE[0] + REACH) * s, Z = z => (z - MIDDLE[1] + REACH) * s;
  const at = (x, z) => [X(x), Z(z)], on = way => way.map(([x, z]) => at(x, z));
  const stroke = (line, width) => { g.strokeStyle = line; g.lineWidth = width; g.stroke(); };
  const fill = colour => { g.fillStyle = colour; g.fill(); };
  const ring = ([x, y], r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
  ground(g);
  g.save();
  ring([PAINT / 2, PAINT / 2], PAINT / 2);
  g.clip();
  g.lineCap = g.lineJoin = 'round';
  trace(g, [at(JETTY.x, JETTY.from), at(JETTY.x, JETTY.from - JETTY.planks)]); // the jetty, lit planks over the sea
  stroke(INK, 9);
  stroke(TINT.jetty, 4);
  // the ways of light: a dark inlay, and in it a strand for each place that it leads to
  for (const { w, to, way } of WAYS) {
    trace(g, on(way));
    stroke('rgba(4, 9, 26, .8)', Math.max(2 * w * s, to.length * STRAND) + 2.5);
  }
  for (const { to, way } of WAYS) to.forEach((place, i) => {
    trace(g, beside(on(way), (i - (to.length - 1) / 2) * STRAND));
    stroke(TINT[place], STRAND - 0.4);
  });
  for (const [x, z, r] of PADS) { // the round pads where they cross
    ring(at(x, z), Math.max(4.5, r * s * 1.1));
    fill('#0A1A33');
    stroke('rgba(143, 245, 225, .8)', 1.5);
  }
  // what is wider than its picture: the glass plates, Roni's ring of fire and the cliff of the Cloud
  for (const [[x, z], r, inner, line, width] of [
    [PLACES.plates, PLATES[0].r, 'rgba(143, 245, 225, .12)', 'rgba(143, 245, 225, .6)', 1.5],
    [PLACES.roni, FIREWALL.r, 'rgba(255, 92, 150, .1)', TINT.roni, 4],
    [PLACES.cloud, CLOUD.bottomR, 'rgba(8, 16, 46, .75)', 'rgba(230, 236, 255, .7)', 2],
  ]) {
    ring(at(x, z), r * s);
    fill(inner);
    stroke(line, width);
  }
  const [sx, sy] = at(PLINTHS[0].x, PLINTHS[0].z); // the old stone
  trace(g, [[sx, sy - 6], [sx + 6, sy], [sx, sy + 6], [sx - 6, sy]], true);
  fill('#C7D3EA');
  stroke(INK, 1.5);
  // the picture of each place, on a dark ground of its own. The market's is a socket: square, and dashed
  for (const [place, [x, z]] of Object.entries(PLACES)) {
    const [cx, cy] = at(x, z), half = SIGN * 0.62;
    if (place === 'market') {
      trace(g, [[cx - half, cy - half], [cx + half, cy - half], [cx + half, cy + half], [cx - half, cy + half]], true);
      g.setLineDash([7, 5]);
    } else ring([cx, cy], SIGN * 0.64);
    fill('rgba(7, 13, 34, .9)');
    stroke(TINT[place], 2);
    g.setLineDash([]);
    sign(g, place, cx, cy, SIGN);
  }
  g.restore();
  // the rim, and on it to the north the Window: a little west of the middle, or it would hide the boat
  ring([PAINT / 2, PAINT / 2], PAINT / 2 - 3);
  stroke('#0A1028', 6);
  ring([PAINT / 2, PAINT / 2], PAINT / 2 - 7);
  stroke('rgba(143, 245, 225, .35)', 2);
  const mid = PAINT / 2 - 34, top = 5;
  g.save();
  g.shadowColor = g.fillStyle = GOLD;
  g.shadowBlur = 16;
  g.fillRect(mid - 15, top, 30, 31);     // its frame
  g.fillRect(mid - 19, top + 31, 38, 5); // and the sill
  g.restore();
  g.fillStyle = '#FFF0CC';               // the sky in its panes
  for (const [x, y] of [[-12, 3], [2, 3], [-12, 17], [2, 17]]) g.fillRect(mid + x, top + y, 10, 11);
  g.strokeStyle = '#3A2408';
  g.lineWidth = 2;
  g.strokeRect(mid - 15, top, 30, 31);
  g.strokeRect(mid - 19, top + 31, 38, 5);
  return base;
}

// ---- the map on the screen ----
export function createMap(root, { data, calm, ahead = true }) {
  // the two walks' places. The expansion's books (the big island, outside) have no map yet: nothing to draw there
  const words = data.ui.map, spots = { ...data.scenes?.spots, ...data.climb?.spots };
  const doors = new Set([...(data.climb?.doors ?? []), ...(data.scenes?.doors ?? [])]);
  const locked = new Set([...doors].map(id => spots[id]?.prop).filter(Boolean)); // Dusty is the vacuum when its lock is gone
  const lock = t => !t.item && (doors.has(spots[t.id]?.door ?? t.id) || locked.has(t.prop));
  // who has a name, and their colour. Dusty's card is gold, and here gold is for what is next and the Window
  const who = id => data.ui.people[WEARS[id] ?? id];
  const called = id => (id === 'tirza' || id === 'moti' || id === 'friRoni' ? who(id).name : spots[id].label);
  const tinted = id => (id === 'dusty' ? '#E6F4FF' : who(id).tint);

  const make = (tag, className, ...inside) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...inside);
    return node;
  };
  const fold = make('b', ''), button = make('button', '', fold, make('span', '', words.name), make('i', ''));
  button.type = 'button';
  button.setAttribute('aria-label', words.name);
  const canvas = make('canvas', ''), names = make('div', 'names');
  const legend = [['○', words.next], ['', words.lights], ['▲', words.you]]; // the dots of a meadow are drawn by ui.css
  const key = make('div', 'key', ...legend.map(([mark, word]) => make('span', '', make('i', '', mark), word)));
  const el = make('div', '', canvas, names, key, button);
  el.id = 'map';
  root.append(el);
  const g = canvas.getContext('2d', { willReadFrequently: true });

  let now = { next: null, things: [], flags: {}, lights: null, help: null };
  let me = null;               // { x, z, yaw } as it was last drawn
  let base = null;             // the painted island
  let stale = true, last = -Infinity, timer = 0, folded = false;
  try { folded = localStorage.getItem(FOLD) === 'folded'; } catch { /* storage can be switched off */ }

  const whereIs = id => now.things.find(t => t.id === id)?.at ?? spots[id].at;
  // a name at the left of the map. A new one comes with a pulse: that is how you learn what the map is for
  function chip(id) {
    const node = make('span', '', called(id));
    node.dataset.id = id;
    node.style.setProperty('--tint', tinted(id));
    if (!calm) {
      node.className = 'new';
      node.addEventListener('animationend', () => node.classList.remove('new'));
    }
    return node;
  }
  function write(ids) {
    const had = new Map([...names.children].map(n => [n.dataset.id, n]));
    if ([...had.keys()].join() !== ids.join()) names.replaceChildren(...ids.map(id => had.get(id) ?? chip(id)));
  }

  function draw() {
    timer = 0;
    last = performance.now();
    const wide = canvas.clientWidth, D = canvas.clientHeight; // the map is D across; its canvas is wider, for the lines
    if (!wide) return; // off the screen: it stays stale
    base ??= paint();
    stale = false;
    if (canvas.width !== wide * 2 || canvas.height !== D * 2) Object.assign(canvas, { width: wide * 2, height: D * 2 });
    const off = wide - D, k = D / 221, s = D / (2 * REACH); // k: 1 on a 1080 screen
    const X = x => (x - MIDDLE[0] + REACH) * s, Z = z => (z - MIDDLE[1] + REACH) * s;
    // a point of the world on the map, pulled in to the rim if it lies outside
    const on = (x, z, room) => {
      const dx = X(x) - D / 2, dz = Z(z) - D / 2, far = Math.hypot(dx, dz), t = Math.min(1, (D / 2 - room * k) / far || 1);
      return [D / 2 + dx * t, D / 2 + dz * t];
    };
    const disc = ([x, y], r, fill, line = INK, width = 1.3) => {
      g.beginPath();
      g.arc(x, y, r * k, 0, TAU);
      if (fill) { g.fillStyle = fill; g.fill(); }
      g.strokeStyle = line;
      g.lineWidth = width * k;
      g.stroke();
    };
    g.setTransform(2, 0, 0, 2, 2 * off, 0);
    g.clearRect(-off, 0, wide, D);
    g.lineCap = g.lineJoin = 'round';
    if (base) g.drawImage(base, 0, 0, D, D);

    FLOCKS.forEach(([x, z], f) => { // the lights of each meadow: a dot fewer for every few that you eat
      const dots = Math.ceil(CLUSTER.length * Math.min(1, (now.lights?.[f] ?? 0) / 22));
      for (const [dx, dy] of CLUSTER.slice(0, dots)) disc([X(x) + dx * 3.4 * k, Z(z) + dy * 3.4 * k], 1.6, CREAM, INK, 1.1);
    });
    for (const t of now.things) if (lock(t)) disc(on(t.at[0], t.at[1], 5), 3, t.stage === 'done' ? DOT.over : DOT[t.how] ?? (t.stage === 'shut' ? DOT.shut : DOT.over));
    const ids = [...names.children].map(n => n.dataset.id);
    const tirza = now.things.find(t => t.id === 'tirza');
    if (tirza && !ids.includes('tirza')) disc(on(tirza.at[0], tirza.at[1], 5), 3, 'rgba(201, 162, 255, .55)'); // her errands are over

    const pins = [...names.children].map(n => ({ to: on(...whereIs(n.dataset.id), 5), y: n.offsetTop + n.offsetHeight / 2, tint: tinted(n.dataset.id) }));
    for (const { to, y, tint } of pins) for (const [width, colour] of [[3.8, INK], [1.6, tint]]) {
      g.beginPath();
      g.moveTo(-off, y);
      g.lineTo(...to);
      g.strokeStyle = colour;
      g.lineWidth = width * k;
      g.stroke();
    }
    if (now.next) { // wider than your arrow: when you stand on it, it is still seen round you
      const to = on(...now.next, 16);
      disc(to, 13.5, null, INK, 5);
      disc(to, 13.5, null, GOLD, 2.6);
    }
    for (const { to, tint } of pins) disc(to, 3.8, tint, '#0A1024', 1.6); // over the ring: a name's dot is not lost in it
    if (me) {
      g.save();
      g.translate(...on(me.x, me.z, 7));
      g.scale(k, k);
      g.rotate(-me.yaw);
      g.beginPath(); // what you look at, faintly: with it nobody takes your arrow for the mouse's
      g.moveTo(0, 0);
      g.arc(0, 0, 34, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
      g.fillStyle = 'rgba(255, 244, 216, .42)';
      g.fill();
      g.beginPath();
      g.moveTo(0, -9);
      g.lineTo(7.5, 7);
      g.lineTo(0, 3);
      g.lineTo(-7.5, 7);
      g.closePath();
      g.strokeStyle = '#0A1024';
      g.lineWidth = 2.6;
      g.stroke();
      g.fillStyle = '#FFF4D8';
      g.fill();
      g.restore();
    }
  }
  function soon() {
    if (timer) return;
    const wait = last + EVERY - performance.now();
    if (wait > 0) timer = setTimeout(draw, wait);
    else draw();
  }
  const again = () => { stale = true; soon(); };

  function shut(to) {
    folded = to;
    el.classList.toggle('folded', folded);
    fold.textContent = folded ? '+' : '−';
    button.setAttribute('aria-expanded', String(!folded));
  }
  button.addEventListener('click', () => {
    shut(!folded);
    try { localStorage.setItem(FOLD, folded ? 'folded' : 'open'); } catch { /* storage can be switched off */ }
    again();
  });
  shut(folded);
  new ResizeObserver(again).observe(canvas); // paints it when it comes on the screen, and again when the window changes it
  // the island is painted a moment later, so that the map is not in the way of the start. Not where this map does not show
  // (ahead false: the big island and outside have their own): there the painting only held the load up
  if (ahead) setTimeout(() => { base ??= paint(); again(); }, 0);

  return {
    set(news) {
      now = { ...now, ...news };
      write(marks(now.things, now.flags, now.help));
      button.classList.toggle('errand', waiting(now.flags));
      again();
    },
    turn(x, z, yaw) {
      if (!me || Math.hypot(x - me.x, z - me.z) > 0.8 || Math.abs(Math.atan2(Math.sin(yaw - me.yaw), Math.cos(yaw - me.yaw))) > 0.04) {
        me = { x, z, yaw };
        stale = true;
      }
      if (stale) soon();
    },
    boxes: () => [canvas, ...names.children, key, button].map(n => n.getBoundingClientRect()).filter(b => b.width),
  };
}
