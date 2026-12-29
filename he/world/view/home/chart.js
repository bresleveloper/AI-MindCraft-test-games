// The first island's chart (docs/visual-comm/plan-b.md, 3.4 and packet A2): the painting half of game/map.js, moved here
// for the service `chart`. The island is painted once from world/: the sea with its lit lines that come ashore, the glass
// land coloured by its height with thin height lines, the sand of the beach, the ways of light in the colours of the
// places they lead to, the little picture of each place, and the Window as a gold sign on the rim. Who lays the ground
// (world/at-home.js, or boot.js) does so before this is loaded.
//   createChart({ done }) → { ready, draw(context, x, z, metres, px, ox, oy), sign(context, place, x, y, size, colour), atlas }
//   draw paints the part that is `metres` each way round x, z into a square of px of the context, its corner at ox, oy.
//   done() is called when the painting is there
//   sign(context, place, x, y, size, colour): the little picture of a place on a 2D canvas, in a square `size` wide,
//   centred on (x, y). place: a key of TINT (world/net.js), or 'dark'. colour: the place's own, unless one is given
import { coast, heightAt } from '../../world/here.js';
import { HOLLOW } from '../../world/land.js';
import { beach, PADS, TINT, WAYS } from '../../world/net.js';
import { CLOUD, FIREWALL, FLOCKS, JETTY, LIBRARY, MOTI, PLATES, PLINTHS, PLOT } from '../../world/places.js';

const MIDDLE = [6, 40], REACH = 195;  // m: the round piece of the world that it shows
const PAINT = 512;                    // px: the island is painted once, finer than any screen shows it
const INK = 'rgba(8, 14, 34, .85)';   // round every mark, or it is lost on the island
const GOLD = '#FFB84D';               // what is next and the Window: on the island gold is for them and for you
const TAU = Math.PI * 2;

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

// what never moves, as plain data. The places of the first island have no names in the data; wide: m round one that is
// wider than its picture
const WIDE = { plates: PLATES[0].r, roni: FIREWALL.r, cloud: CLOUD.bottomR };
export const atlas = {
  span: [...MIDDLE, REACH],
  places: Object.entries(PLACES).map(([id, at]) => ({ id, name: '', at, tint: TINT[id], wide: WIDE[id] ?? 0 })),
  meadows: FLOCKS, ports: [], blocks: [], eyes: [], holes: [], lanes: [],
};

export function createChart({ done = () => {} } = {}) {
  let base = null;
  const painted = () => (base ??= paint());
  setTimeout(() => { // a moment later, so that it is not in the way of the start
    painted();
    done();
  }, 0);
  return {
    get ready() { return Boolean(base); },
    draw(g, x, z, metres, px, ox = 0, oy = 0) {
      const s = PAINT / (2 * REACH), side = 2 * metres * s;
      g.drawImage(painted(), (x - metres - MIDDLE[0] + REACH) * s, (z - metres - MIDDLE[1] + REACH) * s, side, side, ox, oy, px, px);
    },
    sign,
    atlas,
  };
}
