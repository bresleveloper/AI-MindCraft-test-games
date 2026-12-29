// The signs that the maps of the big island share (map.js, edge.js, radio.js, stickers.js): the three marks, a small
// picture for each place and the ground of each side (white right angles, jagged lime, pink rings). A copy of the drawing
// half of game/hud/chart.js; the island itself is painted by isle/view/chart.js and comes as the service `chart`.
// SCREEN's file.
export const SIDE = {                    // the colour of each side on a map, and the second colour of its mark
  wardens: { line: '#EEF2FF', deep: '#1E6FFF' },
  strays: { line: '#B8F53C', deep: '#5A3A9C' },
  socks: { line: '#FF9BD6', deep: '#F0459F' },
};
const INK = 'rgba(6, 11, 30, .92)';
const TAU = Math.PI * 2;

const canvas = size => Object.assign(document.createElement('canvas'), { width: size, height: size });
// drawn by the processor: they are painted once and kept
const pen = node => node.getContext('2d', { willReadFrequently: true });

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
// tint: the colour of the place, as the chart's atlas has it
export function drawPlace(g, id, x, y, r, { dashed = false, alpha = 1, tint } = {}) {
  const colour = tint ?? '#FFFFFF';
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
