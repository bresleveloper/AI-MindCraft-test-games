// What the maps of the big island draw (hud/map.js): the island itself, painted once from the ground that you walk on
// (1 px a metre: land coloured by its height, height lines, water, ways), a dark copy with broken lines for where you
// have not been, and the signs that the maps share: the three marks, a small picture for each place and the ground of
// each side (white right angles, jagged lime, pink rings). SCREEN's file.
import { PADS, TINT, WAYS } from '../../isle/map.js';

export const SPAN = 720;                 // m: the painting runs from -SPAN to SPAN, both ways
const PX = 1440;                         // the painting's size: 1 px a metre
const CELL = 4;                          // m between two points that are asked for their height
const N = (2 * SPAN) / CELL + 1;         // points on a side
const SEEN = 8;                          // m between two points that are asked whether you have been there
const LEVELS = [6, 12, 18, 24, 30, 36, 42, 48, 54]; // height lines, metres
export const SIDE = {                    // the colour of each side on a map, and the second colour of its mark
  wardens: { line: '#EEF2FF', deep: '#1E6FFF' },
  strays: { line: '#B8F53C', deep: '#5A3A9C' },
  socks: { line: '#FF9BD6', deep: '#F0459F' },
};
const INK = 'rgba(6, 11, 30, .92)';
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

export function createChart() {
  const lit = canvas(), dark = canvas(), scratch = canvas(2), mask = canvas(2);
  let heightAt = null, coast = null, known = null, ready = false, shore = null, low = null, high = null;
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
      h[j * N + i] = coast(x, z) < -60 ? -7 : heightAt(x, z);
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

  return {
    get ready() { return ready; },
    // the ground to paint from: { heightAt, coast } (world/here.js), and knownAt, if there is such a thing
    begin(ground, knownAt, done = () => {}) {
      if (heightAt) return;
      ({ heightAt, coast } = ground);
      known = knownAt ?? null;
      const next = () => {
        if (steps[0]()) steps.shift();
        if (steps.length) later(next);
        else { ready = true; done(); }
      };
      later(next);
    },
    // the part of the island that is r metres each way round (x, z), drawn into a square of side d at (ox, oy). Where
    // you have not been, it is the dark painting
    draw(c, x, z, r, d, ox = 0, oy = 0) {
      const sx = onMap(x) - r, sy = onMap(z) - r, size = 2 * r;
      if (!known) return void c.drawImage(lit, sx, sy, size, size, ox, oy, d, d);
      c.drawImage(dark, sx, sy, size, size, ox, oy, d, d);
      // what you have seen: the lit painting, held to a mask of one point each SEEN metres, which is drawn smooth
      const side = Math.max(2, Math.ceil(d)), k = side / size;
      const i0 = Math.floor((x - r) / SEEN) - 1, j0 = Math.floor((z - r) / SEEN) - 1, n = Math.ceil(size / SEEN) + 3;
      if (scratch.width !== side) scratch.width = scratch.height = side;
      if (mask.width !== n) mask.width = mask.height = n;
      const m = card(mask), image = m.createImageData(n, n), px = image.data;
      let some = false;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const v = Math.round(255 * Math.max(0, Math.min(1, known((i0 + i + .5) * SEEN, (j0 + j + .5) * SEEN))));
        px[(j * n + i) * 4 + 3] = v;
        some ||= v > 0;
      }
      if (!some) return;
      m.putImageData(image, 0, 0);
      const s = card(scratch);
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

// ---- the three marks: an eye in a square, a broken lock in a triangle, a smile in a circle. size: across, in px ----
export function drawMark(g, side, x, y, size, { colour = SIDE[side]?.line, back = INK, width = 1 } = {}) {
  const s = size / 2;
  g.save();
  g.translate(x, y);
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = g.fillStyle = colour;
  g.lineWidth = Math.max(1, size * .09 * width);
  g.beginPath();
  if (side === 'wardens') g.roundRect(-s * .9, -s * .9, s * 1.8, s * 1.8, s * .22);
  else if (side === 'strays') { g.moveTo(0, -s); g.lineTo(s * 1.08, s * .82); g.lineTo(-s * 1.08, s * .82); g.closePath(); } else g.arc(0, 0, s, 0, TAU);
  if (back) { g.save(); g.fillStyle = back; g.fill(); g.restore(); }
  g.stroke();
  g.beginPath();
  if (side === 'wardens') {
    g.moveTo(-s * .62, 0);
    g.quadraticCurveTo(0, -s * .62, s * .62, 0);
    g.quadraticCurveTo(0, s * .62, -s * .62, 0);
    g.stroke();
    g.beginPath();
    g.arc(0, 0, s * .17, 0, TAU);
    g.fill();
  } else if (side === 'strays') {
    g.rect(-s * .34, s * .06, s * .68, s * .52);
    g.fill();
    g.beginPath(); // the hoop, broken open on one side
    g.moveTo(-s * .22, s * .06);
    g.lineTo(-s * .22, -s * .12);
    g.arc(0, -s * .12, s * .22, Math.PI, TAU);
    g.stroke();
  } else {
    for (const side2 of [-1, 1]) { g.beginPath(); g.arc(side2 * s * .33, -s * .24, s * .13, 0, TAU); g.fill(); }
    g.beginPath();
    g.arc(0, -s * .02, s * .55, .18 * Math.PI, .82 * Math.PI);
    g.stroke();
  }
  g.restore();
}

// the same marks for the page (the edge of the picture, the radio, the lists): an <svg> in the side's colour
export function markSvg(side) {
  const inside = {
    wardens: '<rect x="3" y="3" width="30" height="30" rx="5"/><path d="M7 18Q18 7 29 18Q18 29 7 18Z"/><circle class="solid" cx="18" cy="18" r="3.2"/>',
    strays: '<path d="M18 2L35 31H1Z"/><rect class="solid" x="12" y="19" width="12" height="9"/><path d="M14.5 19V15.5A3.5 3.5 0 0 1 21.5 15.5"/>',
    socks: '<circle cx="18" cy="18" r="16"/><circle class="solid" cx="12.5" cy="14" r="2.4"/><circle class="solid" cx="23.5" cy="14" r="2.4"/><path d="M10 21Q18 31 26 21"/>',
    tirza: '<circle cx="18" cy="18" r="16"/><path d="M11 13q0 14 14 13l2-5-6-3-2 3q-4-1-5-5l3-2-2-6z"/>',
  };
  return `<svg class="side-mark side-${side}" viewBox="0 0 36 36" aria-hidden="true">${inside[side] ?? inside.wardens}</svg>`;
}

// ---- the ground of a side: what its blocks are filled with. Shapes tell them apart, colour only helps ----
const tiles = new Map(), patterns = new WeakMap(); // and each painter's patterns of them, made once
function patternOf(g, side, scale, fine) {
  const id = `${side}:${scale}:${fine}`;
  if (!patterns.has(g)) patterns.set(g, new Map());
  const own = patterns.get(g);
  if (!own.has(id)) {
    const fill = g.createPattern(tileOf(side, scale * fine), 'repeat');
    fill.setTransform(new DOMMatrix().scale(1 / fine));
    own.set(id, fill);
  }
  return own.get(id);
}
function tileOf(side, scale) {
  const id = `${side}:${scale}`;
  if (tiles.has(id)) return tiles.get(id);
  const size = Math.round(16 * scale), tile = canvas(size), t = pen(tile);
  t.scale(scale, scale);
  t.strokeStyle = t.fillStyle = SIDE[side]?.line ?? '#FFFFFF';
  t.lineWidth = 2;
  t.lineCap = 'round';
  t.lineJoin = 'round';
  t.beginPath();
  if (side === 'wardens') { t.moveTo(3, 10); t.lineTo(3, 3); t.lineTo(10, 3); } // right angles
  else if (side === 'strays') { t.moveTo(1, 11); t.lineTo(5, 5); t.lineTo(8, 10); t.lineTo(11, 4); t.lineTo(15, 9); } // jagged, never closed
  else t.arc(8, 8, 4.6, 0, TAU); // rings
  t.stroke();
  if (side === 'socks') { t.fillStyle = SIDE.socks.deep; t.beginPath(); t.arc(8, 8, 1.9, 0, TAU); t.fill(); }
  tiles.set(id, tile);
  return tile;
}
// a ground of turf, drawn as it lies on the island: a square with round corners, turned. r: half its width, px.
// corner: how round, px. turn: degrees clockwise from north. grow: 0 to 1, how far the new holder's lines have come from
// the middle; blink: whether its border is lit. A ground that stands still is painted once and kept
const sprites = new Map();
export function drawBlock(g, side, x, y, r, { turn = 0, corner = r * .32, scale = 2, grow = 1, before = null, blink = false, alpha = 1 } = {}) {
  if (!(before && grow < 1) && grow >= 1) {
    const t = g.getTransform(), fine = Math.round(Math.hypot(t.a, t.b) * 4) / 4 || 1;
    const half = Math.ceil(r * 1.42 + 6 * scale), size = Math.max(1, Math.ceil(2 * half * fine));
    const id = `${side}|${turn}|${r.toFixed(1)}|${corner.toFixed(1)}|${scale.toFixed(2)}|${blink}|${fine}`;
    let sprite = sprites.get(id);
    if (!sprite) {
      if (sprites.size > 120) sprites.clear();
      sprite = canvas(size);
      const s = pen(sprite);
      s.scale(fine, fine);
      paintBlock(s, side, half, half, r, { turn, corner, scale, grow: 1, blink });
      sprites.set(id, sprite);
    }
    g.save();
    g.globalAlpha = alpha;
    g.drawImage(sprite, x - half, y - half, size / fine, size / fine);
    g.restore();
    return;
  }
  paintBlock(g, side, x, y, r, { turn, corner, scale, grow, before, blink, alpha });
}
function paintBlock(g, side, x, y, r, { turn, corner, scale, grow, before = null, blink, alpha = 1 }) {
  const square = half => {
    g.beginPath();
    g.roundRect(-half, -half, 2 * half, 2 * half, Math.min(half, corner * half / r));
  };
  const patch = (who, half) => {
    if (!SIDE[who] || half <= 0) return;
    g.save();
    square(half);
    g.clip();
    g.fillStyle = 'rgba(5, 10, 30, .55)';
    g.fillRect(-half, -half, 2 * half, 2 * half);
    // from the middle, so that it does not swim; made as fine as the screen is
    const t = g.getTransform(), fine = Math.round(Math.hypot(t.a, t.b) * 4) / 4 || 1;
    g.fillStyle = patternOf(g, who, scale, fine);
    g.fillRect(-half, -half, 2 * half, 2 * half);
    g.restore();
  };
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.rotate(turn * Math.PI / 180);
  if (before && grow < 1) patch(before, r);
  patch(side, r * grow);
  const owner = SIDE[grow < .5 && before ? before : side]?.line;
  square(r);
  if (!owner) g.setLineDash([4 * scale, 4 * scale]); // nobody holds it
  g.lineWidth = ((blink ? 4.5 : 2) + 2) * scale;
  g.strokeStyle = 'rgba(5, 10, 30, .9)';
  g.stroke();
  g.lineWidth = (blink ? 4.5 : 2) * scale;
  g.strokeStyle = blink ? '#FFFFFF' : owner ?? 'rgba(200, 222, 255, .6)';
  g.stroke();
  g.restore();
}

// ---- a small picture for each place, on a disc of its own. r: the disc's half width, px ----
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
export const PLACE_TINT = { ...TINT, bench: '#FFE3AE', checkpoint: '#EEF2FF', feed: '#FF9BD6', underside: '#B8F53C' };
export function drawPlace(g, id, x, y, r, { dashed = false, alpha = 1 } = {}) {
  const colour = PLACE_TINT[id] ?? '#FFFFFF';
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fillStyle = INK;
  g.fill();
  g.strokeStyle = colour;
  g.lineWidth = Math.max(1.5, r * .13);
  if (dashed) g.setLineDash([r * .42, r * .3]);
  g.stroke();
  g.setLineDash([]);
  g.scale(r * .74, r * .74);
  g.strokeStyle = g.fillStyle = colour;
  g.lineWidth = .17;
  g.lineCap = g.lineJoin = 'round';
  PICTURE[id]?.(g);
  g.restore();
}
