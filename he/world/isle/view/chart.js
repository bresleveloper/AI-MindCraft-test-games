// The big island, painted once for the maps: the service `chart` of the big island (docs/visual-comm/plan-b.md, 3.3).
// The island is painted from the ground that you walk on (1 px a metre: land coloured by its height, height lines,
// water, ways), with a dark copy with broken lines for where you have not been. A copy of the painting half of
// what was one chart; the marks and signs that a set draws itself are in the set. LAND's ground, SCREEN's colours.
//   createChart({ knownAt, ground, done }) → { ready, draw(context, x, z, metres, px, ox, oy),
//     sign(context, place, x, y, size, colour), atlas }
// Make one and keep it: the painting starts at once, a little in each idle moment, and `done` is called when it is ready.
import { atlas, PLACE_TINT } from '../atlas.js';
import { heightAt } from '../land.js';
import { coast, PADS, TINT, WAYS } from '../map.js';

export const SPAN = 720;                 // m: the painting runs from -SPAN to SPAN, both ways
const PX = 1440;                         // the painting's size: 1 px a metre
const CELL = 4;                          // m between two points that are asked for their height
const N = (2 * SPAN) / CELL + 1;         // points on a side
const SEEN = 8;                          // m between two points that are asked whether you have been there
const LEVELS = [6, 12, 18, 24, 30, 36, 42, 48, 54]; // height lines, metres
const TAU = Math.PI * 2;
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const SEA = rgb('#0A1C46'), SHALLOW = rgb('#14456E'), LOW = rgb('#155A80'), MID = rgb('#2373A2'), HIGH = rgb('#56A0C9');

const canvas = (size = PX) => Object.assign(document.createElement('canvas'), { width: size, height: size });
// the large paintings are drawn by the processor: canvases this large would take buffers on the graphics card. What is
// put together again at every redraw (where you have seen) stays on the card: quicker by far
const pen = node => node.getContext('2d', { willReadFrequently: true });
const card = node => node.getContext('2d');

// the segments of the height lines through a grid of heights, one Path2D for each set of levels (marching squares):
// those of one row of the grid
function contours(h, sets, paths, j) {
  const at = (i, j) => h[j * N + i], px = (PX / (N - 1));
  const cross = (a, b, level) => (level - a) / (b - a);
  for (let i = 0; i < N - 1; i++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
    const low = Math.min(a, b, c, d), high = Math.max(a, b, c, d);
    for (let s = 0; s < sets.length; s++) for (const level of sets[s]) {
      if (level < low || level >= high) continue;
      const k = (a > level) | ((b > level) << 1) | ((c > level) << 2) | ((d > level) << 3);
      const top = () => [(i + cross(a, b, level)) * px, j * px];
      const right = () => [(i + 1) * px, (j + cross(b, c, level)) * px];
      const bottom = () => [(i + cross(d, c, level)) * px, (j + 1) * px];
      const left = () => [i * px, (j + cross(a, d, level)) * px];
      const line = (p, q) => { paths[s].moveTo(...p); paths[s].lineTo(...q); };
      switch (k) {
        case 1: case 14: line(left(), top()); break;
        case 2: case 13: line(top(), right()); break;
        case 3: case 12: line(left(), right()); break;
        case 4: case 11: line(right(), bottom()); break;
        case 6: case 9: line(top(), bottom()); break;
        case 7: case 8: line(left(), bottom()); break;
        case 5: line(left(), top()); line(right(), bottom()); break;
        case 10: line(top(), right()); line(left(), bottom()); break;
      }
    }
  }
}

const onMap = v => v + SPAN; // a metre of the world is a pixel of the painting
function ways(g, width, strand, dashed) {
  g.lineCap = g.lineJoin = 'round';
  for (const { to, way } of WAYS) {
    g.beginPath();
    way.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](onMap(x), onMap(z)));
    if (dashed) g.setLineDash([10, 12]);
    g.strokeStyle = dashed ? 'rgba(120, 170, 230, .3)' : 'rgba(4, 9, 26, .72)';
    g.lineWidth = dashed ? strand : width;
    g.stroke();
    if (!dashed) {
      g.strokeStyle = TINT[to[0]] ?? '#8FF5E1';
      g.lineWidth = strand;
      g.stroke();
    }
    g.setLineDash([]);
  }
  if (dashed) return;
  for (const [x, z, r] of PADS) {
    g.beginPath();
    g.arc(onMap(x), onMap(z), Math.max(5, r * 1.3), 0, TAU);
    g.fillStyle = '#0A1A33';
    g.fill();
    g.strokeStyle = 'rgba(143, 245, 225, .7)';
    g.lineWidth = 2.4;
    g.stroke();
  }
}

// ---- the painting, in small steps so that no frame is lost over it ----
const later = fn => (globalThis.requestIdleCallback ? requestIdleCallback(fn, { timeout: 120 }) : setTimeout(fn, 16));

export function createChart({ knownAt = null, ground = { heightAt, coast }, done = () => {} } = {}) {
  const lit = canvas(), dark = canvas(), quick = [canvas(2), canvas(2)], held = [canvas(2), canvas(2)]; // scratch and mask
  let ready = false, shore = null, low = null, high = null;
  const h = new Float32Array(N * N);
  const steps = [];
  // a step that goes row by row, a few milliseconds at a time: fn(row) for each of them
  const rows = (count, fn) => {
    let row = 0;
    return () => {
      const stop = performance.now() + 6;
      while (row < count && performance.now() < stop) fn(row++);
      return row >= count;
    };
  };
  steps.push(rows(N, j => { // the heights of the ground
    const z = -SPAN + j * CELL;
    for (let i = 0; i < N; i++) {
      const x = -SPAN + i * CELL;
      h[j * N + i] = ground.coast(x, z) < -60 ? -7 : ground.heightAt(x, z);
    }
  }));
  let small = null, image = null, paths = null;
  steps.push(rows(N, j => { // the colours, a point a cell
    small ??= canvas(N);
    image ??= pen(small).createImageData(N, N);
    const d = image.data;
    for (let i = 0; i < N; i++) {
      const v = h[j * N + i];
      let c, light = 1;
      if (v <= 0) {
        const t = Math.max(0, Math.min(1, 1 + v / 3));
        c = SEA.map((from, k) => from + (SHALLOW[k] - from) * t);
      } else {
        const t = Math.min(1, v / 44);
        c = t < .35 ? LOW.map((from, k) => from + (MID[k] - from) * (t / .35)) : MID.map((from, k) => from + (HIGH[k] - from) * ((t - .35) / .65));
        const nw = h[Math.max(0, j - 2) * N + Math.max(0, i - 2)], se = h[Math.min(N - 1, j + 2) * N + Math.min(N - 1, i + 2)];
        light = Math.max(.74, Math.min(1.3, 1 + (nw - se) * .028)); // lit from the north-west, so that hills are read
      }
      const o = (j * N + i) * 4;
      d[o] = c[0] * light; d[o + 1] = c[1] * light; d[o + 2] = c[2] * light; d[o + 3] = 255;
    }
  }));
  steps.push(() => { // drawn large and smooth
    pen(small).putImageData(image, 0, 0);
    const l = pen(lit), off = (PX / (N - 1)) / 2;
    l.imageSmoothingEnabled = true;
    l.drawImage(small, -off, -off, PX + 2 * off, PX + 2 * off);
    small = image = null;
    paths = [new Path2D(), new Path2D(), new Path2D()];
    [shore, low, high] = paths;
    return true;
  });
  const sets = [[.15], LEVELS.slice(0, 4), LEVELS.slice(4)];
  steps.push(rows(N - 1, j => contours(h, sets, paths, j))); // the height lines and the shore
  steps.push(() => { // on the land as you know it: its lines, then the ways
    const l = pen(lit);
    for (const [path, colour, width] of [[low, 'rgba(143, 245, 225, .42)', 2], [high, 'rgba(234, 246, 255, .55)', 2], [shore, 'rgba(143, 245, 225, .95)', 5]]) {
      l.strokeStyle = colour;
      l.lineWidth = width;
      l.stroke(path);
    }
    ways(l, 12, 4.5, false);
    return true;
  });
  // and as you do not: the same, dark, every line broken. In three steps, each of them short
  let lines = null;
  steps.push(() => {
    lines = canvas();
    const x = pen(lines);
    for (const [path, width] of [[low, 3], [high, 3], [shore, 5]]) {
      x.strokeStyle = 'rgba(132, 182, 240, .55)';
      x.lineWidth = width;
      x.stroke(path);
    }
    return true;
  });
  steps.push(() => { // stripes are cut out of the lines, so that the dashes do not hang on how the lines were made
    const x = pen(lines);
    const tile = canvas(18), t = pen(tile);
    t.strokeStyle = '#000';
    t.lineWidth = 6;
    for (const k of [-18, 0, 18]) { t.beginPath(); t.moveTo(k, 18); t.lineTo(k + 18, 0); t.stroke(); }
    x.globalCompositeOperation = 'destination-out';
    x.fillStyle = x.createPattern(tile, 'repeat');
    x.fillRect(0, 0, PX, PX);
    return true;
  });
  steps.push(() => {
    const d = pen(dark);
    d.fillStyle = '#070F28';
    d.fillRect(0, 0, PX, PX);
    d.drawImage(lines, 0, 0);
    ways(d, 0, 4, true);
    lines = null;
    return true;
  });

  const next = () => {
    if (steps[0]()) steps.shift();
    if (steps.length) later(next);
    else { ready = true; done(); }
  };
  later(next);

  return {
    get ready() { return ready; },
    atlas: atlas(),
    // the picture of a place, `size` across, its middle at x, y
    sign(c, place, x, y, size, colour) {
      if (!PICTURE[place]) return;
      c.save();
      c.translate(x, y);
      c.scale(size / 2, size / 2);
      c.strokeStyle = c.fillStyle = colour ?? PLACE_TINT[place] ?? '#FFFFFF';
      c.lineWidth = .17;
      c.lineCap = c.lineJoin = 'round';
      c.setLineDash([]);
      PICTURE[place](c);
      c.restore();
    },
    // the part of the island that is r metres each way round (x, z), drawn into a square of side d at (ox, oy). Where
    // you have not been, it is the dark painting
    draw(c, x, z, r, d, ox = 0, oy = 0) {
      const sx = onMap(x) - r, sy = onMap(z) - r, size = 2 * r;
      if (!knownAt) return void c.drawImage(lit, sx, sy, size, size, ox, oy, d, d);
      c.drawImage(dark, sx, sy, size, size, ox, oy, d, d);
      // what you have seen: the lit painting, held to a mask of one point each SEEN metres, which is drawn smooth
      const side = Math.max(2, Math.ceil(d)), k = side / size;
      const i0 = Math.floor((x - r) / SEEN) - 1, j0 = Math.floor((z - r) / SEEN) - 1, n = Math.ceil(size / SEEN) + 3;
      // put together on the card, unless the map it is for is drawn by the processor: then the card holds none of it
      const slow = c.getContextAttributes?.().willReadFrequently, [scratch, mask] = slow ? held : quick, at2d = slow ? pen : card;
      if (scratch.width !== side) scratch.width = scratch.height = side;
      if (mask.width !== n) mask.width = mask.height = n;
      const m = at2d(mask), image = m.createImageData(n, n), px = image.data;
      let some = false;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const v = Math.round(255 * Math.max(0, Math.min(1, knownAt((i0 + i + .5) * SEEN, (j0 + j + .5) * SEEN))));
        px[(j * n + i) * 4 + 3] = v;
        some ||= v > 0;
      }
      if (!some) return;
      m.putImageData(image, 0, 0);
      const s = at2d(scratch);
      s.globalCompositeOperation = 'source-over';
      s.clearRect(0, 0, side, side);
      s.imageSmoothingEnabled = true;
      s.drawImage(mask, (i0 * SEEN - (x - r)) * k, (j0 * SEEN - (z - r)) * k, n * SEEN * k, n * SEEN * k);
      s.globalCompositeOperation = 'source-in';
      s.drawImage(lit, sx, sy, size, size, 0, 0, side, side);
      c.drawImage(scratch, ox, oy, d, d);
    },
  };
}

// ---- a small picture for each place, for `sign` ----
const PICTURE = { // strokes in a square from -1 to 1
  sill(g) { g.strokeRect(-.55, -.6, 1.1, 1.0); g.beginPath(); g.moveTo(0, -.6); g.lineTo(0, .4); g.moveTo(-.55, -.1); g.lineTo(.55, -.1); g.stroke(); g.fillRect(-.75, .5, 1.5, .22); },
  switchboard(g) { g.beginPath(); g.moveTo(-.6, -.55); g.quadraticCurveTo(-.66, .66, .55, .6); g.lineTo(.66, .2); g.lineTo(.22, .06); g.lineTo(.06, .24); g.quadraticCurveTo(-.24, .1, -.3, -.2); g.lineTo(-.1, -.34); g.lineTo(-.26, -.7); g.closePath(); g.fill(); },
  checkpoint(g) { g.strokeRect(-.68, -.68, 1.36, 1.36); g.beginPath(); g.moveTo(-.5, 0); g.quadraticCurveTo(0, -.55, .5, 0); g.quadraticCurveTo(0, .55, -.5, 0); g.stroke(); g.beginPath(); g.arc(0, 0, .16, 0, TAU); g.fill(); },
  feed(g) { g.beginPath(); g.arc(0, 0, .7, 0, TAU); g.stroke(); for (const k of [-.26, .26]) { g.beginPath(); g.arc(k, -.2, .1, 0, TAU); g.fill(); } g.beginPath(); g.arc(0, .02, .4, .15 * Math.PI, .85 * Math.PI); g.stroke(); },
  underside(g) { g.beginPath(); g.moveTo(0, -.72); g.lineTo(.74, .56); g.lineTo(-.74, .56); g.closePath(); g.stroke(); g.fillRect(-.22, .1, .44, .32); g.beginPath(); g.arc(0, .1, .17, Math.PI, TAU); g.stroke(); },
  bench(g) { g.beginPath(); g.moveTo(-.7, -.5); g.lineTo(-.2, -.5); g.lineTo(-.2, .1); g.moveTo(.7, -.5); g.lineTo(.2, -.5); g.lineTo(.2, .1); g.moveTo(-.8, .25); g.lineTo(.8, .25); g.moveTo(-.55, .25); g.lineTo(-.55, .7); g.moveTo(.55, .25); g.lineTo(.55, .7); g.stroke(); },
  lag(g) { g.beginPath(); g.arc(0, 0, .62, -.3 * Math.PI, 1.55 * Math.PI); g.stroke(); g.beginPath(); g.arc(.1, -.61, .13, 0, TAU); g.fill(); },
  links(g) { g.beginPath(); g.moveTo(-.85, .3); g.quadraticCurveTo(-.55, -.55, -.12, -.3); g.moveTo(.85, .3); g.quadraticCurveTo(.55, -.55, .28, -.12); g.moveTo(-.55, .3); g.lineTo(-.55, .6); g.moveTo(.55, .3); g.lineTo(.55, .6); g.stroke(); },
  cache(g) { g.strokeRect(-.2, -.72, .9, .66); g.strokeRect(-.46, -.42, .9, .66); g.fillRect(-.72, -.1, .9, .66); },
  forum(g) { g.beginPath(); g.roundRect(-.72, -.62, 1.44, .98, .25); g.moveTo(-.3, .36); g.lineTo(-.42, .72); g.lineTo(.06, .36); g.stroke(); for (const k of [-.32, 0, .32]) { g.beginPath(); g.arc(k, -.14, .09, 0, TAU); g.fill(); } },
  door(g) { g.beginPath(); g.moveTo(-.6, .7); g.lineTo(-.6, -.45); g.quadraticCurveTo(0, -.95, .6, -.45); g.lineTo(.6, .7); g.stroke(); for (const y of [-.25, .05, .35]) { g.beginPath(); g.moveTo(-.6, y); g.lineTo(.6, y); g.stroke(); } },
};
