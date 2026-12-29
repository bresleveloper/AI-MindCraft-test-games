// Moti's computer (docs/plan-babylon-digital.md, 2.4 and finding 9): a monitor as big as a house on its foot, a cable,
// and a tray of keys you run on, which sink under you. The screen is the landmark of the whole game: his words, what you
// type, his answers and his face. His back, which Tirza looks at, has vents, sockets and stickers. When she is found he
// turns on his foot to face her and his light lies on the sand round her; he turns back by himself, when you have gone
// 25 m from the two of them or after a minute. It tells the game nothing.
//   createMoti(stage, kit, { calm }) → { awake, name, type, answer, press, signs, face, turn, update }
import { f, material, v3 } from './shade.js';
import { shown } from '../world/net.js';
import { KEY, KEYS, MONITOR, MOTI } from '../world/places.js';
import { FONT, SAY, sign, write } from './text.js';

const HEART = 1.15;                          // the wisp's middle over the ground point
const W = 1024, H = 600, INK = '#B6FFD8', GREEN = '#5CF2A5'; // the screen's canvas and its writing
const RTL = /[\u0590-\u08FF]/.test(SAY.hello); // Hebrew: the lines start at the right edge, the cursor goes leftwards
const OW = 22, OH = 12.9;                    // the glass
const TAU = Math.PI * 2;
const PIVOT = [MOTI.stand.x, MOTI.stand.z];  // he turns round his foot
const TIRZA = [36, -92];                     // where she sits (spots.tirza in game/data)
const TURN = 1.6, FAR = 25, LONG = 60;       // s to turn; m from the two of them; s he talks at most
const BACK = MOTI.z - MONITOR.d / 2 - 1.8;   // the face of the bulge on his back
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const circle = (r, n, at) => Array.from({ length: n + 1 }, (_, i) => at(Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r));
// how far (x, z) is from the line from a to b
const fromLine = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};

// ---------------------------------------------------------------------------------------------------- what the screen says
// words as large as asked, smaller if the glass is too narrow for them: how wide they came out
function fitted(g, text, y, size) {
  g.font = `600 ${size}px ${FONT}`;
  const wide = g.measureText(text).width;
  g.shadowColor = '#37F0A0';
  g.shadowBlur = 22;
  const came = write(g, text, RTL ? W - 90 : 90, y, { size: wide > 850 ? Math.floor(size * 850 / wide) : size, colour: INK, align: RTL ? 'end' : 'start' });
  g.shadowBlur = 0;
  return came;
}
// the cursor, `after` px from the edge where a line begins
function cursor(g, after, y, w, h) {
  g.fillStyle = INK;
  g.fillRect(RTL ? W - 90 - after - w : 90 + after, y, w, h);
}
// one, two or three lines, low enough on the glass to be read from the keys
function lines(g, list) {
  if (list.length === 1) return fitted(g, list[0], 390, 200);
  list.slice(0, 3).forEach((line, i) => fitted(g, line, list.length > 2 ? 205 + i * 165 : 270 + i * 225, list.length > 2 ? 130 : 195));
}
function backdrop(g) {
  const glow = g.createRadialGradient(430, 300, 40, 512, 300, 640);
  glow.addColorStop(0, '#12605A');
  glow.addColorStop(1, '#083230');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(140,255,205,.05)';
  for (let i = 0; i < W; i += 32) g.fillRect(i, 0, 1, H);
  for (let i = 0; i < H; i += 32) g.fillRect(0, i, W, 1);
}

// his face, when he is talking: round glasses, eyes that follow (gx, gy: -1 to 1), brows, a nose far too large
function portrait(g, mood, gx, gy, shut) {
  const draw = (path, width, stroke = INK, fill = null) => {
    const p = new Path2D(path);
    if (fill) { g.fillStyle = fill; g.fill(p); }
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.stroke(p);
  };
  const dot = (x, y, rx, ry, colour) => {
    g.fillStyle = colour;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, TAU);
    g.fill();
  };
  backdrop(g);
  g.lineCap = g.lineJoin = 'round';
  for (const x of [338, 686]) {
    if (shut) draw(`M ${x - 58} 232 q 58 24 116 0`, 16);
    else {
      dot(x, 232, 70, 50, '#E9FFF4');
      dot(x + gx * 36, 232 + gy * 22, 28, 28, '#05241F');
      dot(x + gx * 36 + 10, 232 + gy * 22 - 10, 8, 8, '#FFFFFF');
    }
    draw(`M ${x - 108} 232 a 108 108 0 1 0 216 0 a 108 108 0 1 0 -216 0`, 22);
  }
  draw('M 446 222 Q 512 190 578 222 M 230 222 L 120 190 M 794 222 L 904 190', 20);
  draw({
    calm: 'M 256 98 Q 338 78 420 98 M 604 98 Q 686 78 768 98',
    happy: 'M 250 76 Q 338 6 426 76 M 598 76 Q 686 6 774 76',          // up
    sad: 'M 244 78 Q 330 92 432 150 M 780 78 Q 694 92 592 150',        // down, and it frowns
  }[mood] ?? '', 38);
  draw('M 482 236 C 482 310 372 372 400 440 C 422 494 478 472 512 496 C 546 472 602 494 624 440 C 652 372 542 310 542 236', 20, INK, '#177363');
  draw('M 436 446 q 22 -26 44 0 M 544 446 q 22 -26 44 0', 16);
  draw({ calm: 'M 396 546 Q 512 556 628 546', happy: 'M 340 508 Q 512 644 684 508', sad: 'M 390 570 Q 512 492 634 570' }[mood] ?? '', 26);
}

// ---- the stickers on his back: a fish (it is because of the fish), a heart in her colour, and his number ----
function stickerArt(g) {
  const paper = (x, y, w, h, r, fill, edge) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = 10;
    g.strokeStyle = edge;
    g.stroke();
  };
  const path = (d, fill, stroke, width = 10) => {
    const p = new Path2D(d);
    if (fill) { g.fillStyle = fill; g.fill(p); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(p); }
  };
  g.lineCap = g.lineJoin = 'round';
  paper(8, 8, 496, 368, 64, '#8FD8CC', '#DFFDF4');
  path('M 40 300 q 30 -22 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0', null, '#3E9C98', 9);
  path('M 368 196 L 462 112 Q 436 196 462 282 Z', '#0F6E72', '#083B48');
  path('M 196 122 Q 262 66 322 128', '#0F6E72', '#083B48');
  path('M 96 198 C 140 92 306 92 388 196 C 306 300 140 304 96 198 Z', '#17908C', '#083B48');
  path('M 214 232 Q 250 300 300 252', '#0F6E72', '#083B48');
  path('M 228 140 q 28 56 0 116', null, '#083B48', 8);
  path('M 280 170 q 22 -20 44 0 M 302 206 q 22 -20 44 0 M 280 236 q 22 -20 44 0', null, '#7FE8D6', 8);
  path('M 100 214 q 22 10 44 2', null, '#083B48', 9);
  path('M 190 172 m -28 0 a 28 28 0 1 0 56 0 a 28 28 0 1 0 -56 0', '#EFFFF9', '#083B48', 8);
  path('M 182 174 m -13 0 a 13 13 0 1 0 26 0 a 13 13 0 1 0 -26 0', '#062A30');
  for (const [x, y, r] of [[74, 92, 22], [112, 52, 14], [62, 40, 9]]) path(`M ${x - r} ${y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`, null, '#E9FFFA', 7);
  // the heart, lilac like her, a little worn
  paper(548, 148, 208, 208, 104, '#24324F', '#C9B6FF');
  path('M 652 312 C 570 252 578 196 622 196 C 640 196 652 212 652 224 C 652 212 664 196 682 196 C 726 196 734 252 652 312 Z', '#B39BF5', '#EDE6FF', 8);
  path('M 610 216 q -12 8 -10 24', null, '#FFFFFF', 9);
  // the number plate
  paper(540, 16, 216, 104, 16, '#BFE9EE', '#EFFFFF');
  g.fillStyle = '#0B2A33';
  let x = 556;
  for (const [wide, gap] of [[8, 6], [4, 4], [12, 6], [4, 8], [6, 4], [10, 6], [4, 4], [4, 6], [12, 4], [6, 6], [8, 4], [4, 6], [10, 4], [6, 0]]) {
    g.fillRect(x, 32, wide, 72);
    x += wide + gap;
  }
}
// facing north as he stands, so that whoever reads them looks south and has -x on the right
function stickers(stage, kit, parent) {
  const art = sign(stage, 768, 384), x = MOTI.x;
  art.draw(stickerArt);
  // (cx, cy) its middle, w x h m, tilted by t; (u, v, du, dv): its part of the canvas, px from the top left
  const quad = (cx, cy, w, h, t, u, v, du, dv) => {
    const c = Math.cos(t), s = Math.sin(t), at = (a, b) => [cx - PIVOT[0] - (a * c - b * s), cy + a * s + b * c, BACK - .24 - PIVOT[1]];
    const [u0, u1, v0, v1] = [u / 768, (u + du) / 768, 1 - (v + dv) / 384, 1 - v / 384];
    return { p: [at(-w / 2, -h / 2), at(w / 2, -h / 2), at(w / 2, h / 2), at(-w / 2, h / 2)], n: [0, 0, -1], uv: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] };
  };
  return kit.picture('moti stickers', [quad(x + 6.4, 13, 4.2, 3.15, -.12, 0, 0, 512, 384), quad(x - 5.7, 12.3, 1.9, 1.9, .2, 548, 148, 208, 208),
    quad(x - 6.2, 14.7, 2.5, 1.2, 0, 540, 16, 216, 104)], art.texture, { glass: false, level: .85, blend: globalThis.BABYLON.Constants.ALPHA_COMBINE, parent });
}

// ---------------------------------------------------------------------------------------------------- the things
// a screw head, its face towards -z
function screw(b, x, y, z, r) {
  b.paint('#4F93A6', '#E6FFF6', { power: .9 }).push([x, y, z], [-Math.PI / 2, 0, 0]).round(0, 0, r, 0, .1, 12, { bevel: .03 });
  b.paint('#06222A', GREEN, { power: 0 }).box(0, .11, 0, r * 1.35, .02, r * .3, { bevel: 0, rim: false }).box(0, .11, 0, r * .3, .02, r * 1.35, { bevel: 0, rim: false });
  b.pop();
}
// his back, which Tirza has looked at for years: vent slots, the wall mount and its screws, the sockets, and the lead
// down into his foot
function backside(b) {
  const B = globalThis.BABYLON, x = MOTI.x, F = BACK;
  b.paint('#041820', '#7DFFC4', { power: .55 });
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(x + s * 5.2, 18.5 - i * .46, F - .03, 4.6, .2, .1, { bevel: .03 });
  b.paint('#20586A', GREEN, { power: 1.1 }).box(x, 13.1, F - .08, 6, 6, .16, { bevel: .06 });
  for (const u of [-2.4, 2.4]) for (const v of [-2.4, 2.4]) screw(b, x + u, 13.1 + v, F - .14, .38);
  b.paint('#A8FFD0', '#FFFFFF', { glow: .7, power: 0 }).tube(circle(1.2, 36, (c, s) => [x + c, 13.1 + s, F - .2]), .09, 6);
  b.paint('#0C2F3A', GREEN, { power: 1.2 }).push([x, 13.1, F - .12], [-Math.PI / 2, 0, 0]).round(0, 0, .72, 0, .14, 28, { bevel: .04 }).pop();
  // the screws of the case itself
  for (const u of [-11, 11]) for (const v of [7.6, 20.4]) screw(b, x + u, v, MOTI.z - MONITOR.d / 2, .3);
  // the sockets, in a strip along the lower edge
  b.paint('#0A2731', GREEN, { power: .8 }).box(x - 1.7, 9.65, F - .05, 11.9, 2, .1, { bevel: .04 });
  const port = (u, wide, high, tongue) => {
    b.paint('#02101A', '#9FFFD0', { power: 1.2 }).box(x + u, 9.65, F - .15, wide, high, .1, { bevel: .03 });
    if (tongue) b.paint(tongue, tongue, { glow: .55, power: 0 }).box(x + u, 9.65 - high * .08, F - .21, wide * .74, high * .26, .03, { bevel: 0, rim: false });
  };
  port(3.2, 1.55, 1.2);                                                      // the power
  b.paint('#CDEFF5', '#FFFFFF', { glow: .25, power: 0 });
  for (const [u, v] of [[-.36, -.14], [.36, -.14], [0, .26]]) b.box(x + 3.2 + u, 9.65 + v, F - .22, .14, .3, .05, { bevel: 0, rim: false });
  port(.9, 1.15, .5, '#8FE8FF');
  port(-.6, 1.15, .5, '#8FE8FF');
  b.paint('#C7F3E8', '#FFFFFF', { glow: .35, power: 0 }).tube(circle(.25, 16, (c, s) => [x - 2.2 + c, 9.65 + s, F - .18]), .07, 6);
  port(-3.9, 1.25, .34);
  b.paint('#02101A', '#9FFFD0', { power: 1.2 }).box(x - 3.9, 9.4, F - .15, .82, .2, .1, { bevel: .02 });
  port(-6, 1, .9);
  b.paint('#8FFFC0', '#FFFFFF', { glow: 1.8, power: 0 }).box(x - 6.3, 10.02, F - .22, .16, .12, .04, { bevel: 0, rim: false });
  b.paint('#BFE9FF', '#FFFFFF', { glow: 1.2, power: 0 }).box(x - 5.7, 10.02, F - .22, .16, .12, .04, { bevel: 0, rim: false });
  b.paint('#A8FFD0', '#FFFFFF', { glow: 1.6, power: 0 }).box(x + 7.6, 9.3, F - .05, .3, .3, .08, { bevel: 0, rim: false }); // still on
  // the lead: out of the power socket and down into the neck, so that it goes round with him
  const lead = [[3.2, 9.65, F - .2], [3.2, 9.45, F - .8], [3, 8.2, F - .85], [2.2, 6.5, F - .4], [1.3, 5.9, MOTI.stand.z - .75]]
    .map(([u, up, q]) => new B.Vector3(x + u, up, q));
  b.paint('#10273F', GREEN, { power: 0 }).tube(B.Curve3.CreateCatmullRomSpline(lead, 8).getPoints().map(v => [v.x, v.y, v.z]), .3, 8);
}

// what turns with him: the monitor, its back and its neck. Built round the axis of the foot, so that a turn of the node
// is a turn on the foot
function monitor(kit, parent) {
  const b = kit.build().at(-PIVOT[0], 0, -PIVOT[1]), { w, h, d, y } = MONITOR, { x, z } = MOTI, F = z + d / 2;
  b.paint('#1B4A5C', GREEN, { power: 1.3 }).box(x, y, z - .15, w, h, d - .3, { bevel: .16, foot: .75 });
  b.paint('#163E4E', GREEN, { power: .9 }).box(x, y - .3, z - d / 2 - .8, w - 5, h - 4, 2, { bevel: .5, foot: .7 }); // the bulge behind
  // the frame stands out round the glass
  b.paint('#1F5364', GREEN, { power: .75 });
  b.box(x, y + OH / 2 + .5, F, w, 1.05, .7, { bevel: .1 }).box(x, y - OH / 2 - .5, F, w, 1.05, .7, { bevel: .1 });
  for (const s of [-1, 1]) b.box(x + s * (OW / 2 + .5), y, F, 1, OH, .7, { bevel: .1 });
  b.paint('#A8FFD0', '#FFFFFF', { glow: 2.2, power: 0 }).box(x + 10.6, y - OH / 2 - .5, F + .37, .34, .34, .06, { bevel: 0, rim: false });
  b.paint('#3C8C7F', GREEN, { power: .7 });
  for (let i = 0; i < 4; i++) b.box(x + 7.2 + i * .75, y - OH / 2 - .5, F + .38, .42, .3, .1, { bevel: 0 });
  b.paint('#0A1A22', GREEN, { power: .8 }).box(x, y + OH / 2 + .5, F + .4, .62, .5, .14, { bevel: .05 }); // the little camera
  b.paint('#1B4A5C', GREEN, { power: 1.1 }).box(MOTI.stand.x, 5.6, MOTI.stand.z, 5.4, 3.4, 1.7, { bevel: .2 }); // the neck
  backside(b);
  return b.done('moti', { parent });
}

// what stays: the foot with the ring he turns on, the cable away over the ground, the tray of the keys, and what a desk
// of that size collects. Nothing of that is higher than you float
function desk(kit) {
  const B = globalThis.BABYLON, b = kit.build(), { x, z } = MOTI, g = shown(x, z);
  b.paint('#1B4A5C', GREEN, { power: 1.1 }).sheet(Array.from({ length: 36 }, (_, i) => {
    const a = i / 36 * TAU, e = p => Math.sign(p) * Math.abs(p) ** .62;
    return [x + e(Math.cos(a)) * 7.4, z - .4 + e(Math.sin(a)) * 3.6];
  }), 4.3, 4.86, { bevel: .14 });
  b.paint('#A8FFD0', '#FFFFFF', { glow: .45, power: 0 }).tube(circle(3.4, 48, (c, s) => [PIVOT[0] + c, 4.9, PIVOT[1] + s]), .07, 5);
  // the cable, from under the foot and away over the ground
  const cable = [[52.6, 4.55, -28.6], [54.6, null, -30.6], [59, null, -32], [61, null, -35], [66, null, -38], [74, null, -38]]
    .map(([a, up, q]) => new B.Vector3(a, up ?? shown(a, q) + .32, q));
  b.paint('#10273F', GREEN, { power: 0 }).tube(B.Curve3.CreateCatmullRomSpline(cable, 10).getPoints().map(v => [v.x, v.y, v.z]), .32, 10);
  // the tray of the keys
  const xs = KEYS.flatMap(q => [q.x - q.w / 2, q.x + q.w / 2]), zs = KEYS.map(q => q.z);
  const x0 = Math.min(...xs) - .7, x1 = Math.max(...xs) + .7, z0 = Math.min(...zs) - 1.8, z1 = Math.max(...zs) + 1.8;
  b.paint('#0C2B37', GREEN, { power: 1 }).box((x0 + x1) / 2, 4.44, (z0 + z1) / 2, x1 - x0, .3, z1 - z0, { bevel: .07 });

  // ---- between the keys and him ----
  b.at(40.8, 0, -10.2, .45); // a disk: nobody has seen one for years
  b.paint('#173B52', '#8FE0FF', { power: 1.1 }).box(0, g + .08, 0, 2.7, .16, 2.7, { bevel: .05 });
  b.paint('#7FB4C6', '#FFFFFF', { power: .8 }).box(.25, g + .18, -.72, 1.25, .05, .95, { bevel: .015 });
  b.paint('#0B2030', '#9CCBDA', { power: .5 }).box(.56, g + .22, -.72, .3, .02, .6, { bevel: 0 });
  b.paint('#5FA89C', '#E8FFF8', { power: .6 }).box(0, g + .175, .55, 2.1, .03, 1.35, { bevel: .01 });
  b.paint('#0F3D3A', GREEN, { power: 0 });
  for (const q of [.2, .55, .9]) b.box(-.1, g + .2, q, 1.6, .01, .07, { bevel: 0, rim: false });
  b.at(60.4, 0, -10.6, -.6); // a memory stick
  b.paint('#1E5A66', GREEN, { power: 1.1 }).box(0, g + .24, 0, 2.2, .44, .95, { bevel: .12 });
  b.paint('#8FBDCA', '#FFFFFF', { power: .9 }).box(1.48, g + .2, 0, .8, .22, .62, { bevel: .02 });
  b.paint('#0A2830', GREEN, { power: 0 }).box(1.6, g + .32, -.14, .22, .02, .16, { bevel: 0, rim: false }).box(1.6, g + .32, .14, .22, .02, .16, { bevel: 0, rim: false });
  b.paint('#A8FFD0', '#FFFFFF', { glow: 1.6, power: 0 }).box(-.6, g + .47, 0, .18, .04, .18, { bevel: 0, rim: false });
  b.paint('#2C7C78', GREEN, { glow: .2, power: 0 }).tube(circle(.24, 14, (c, s) => [-1.34 + c, g + .2, s]), .055, 5);
  for (let i = 0; i < 3; i++) { // notes to himself
    b.at(62.6, 0, -17.6, [.12, -.18, .06][i]).paint(i === 2 ? '#3E9A86' : '#245F58', '#B8FFE4', { power: 1 }).box(0, g + .05 + i * .085, 0, 1.75, .08, 1.75, { bevel: .02 });
  }
  b.paint('#CFFFEF', '#FFFFFF', { glow: .25, power: 0 });
  for (const [u, q, long] of [[-.1, -.38, 1.15], [0, 0, 1.3], [-.25, .38, .8]]) b.box(u, g + .265, q, long, .012, .07, { bevel: 0, rim: false });
  b.at(56.2, 0, -6.8, .35); // a card of memory, its contacts silver
  b.paint('#2B4E6E', '#9FD8FF', { power: 1.1 }).sheet([[-.5, -.66], [.24, -.66], [.5, -.4], [.5, .66], [-.5, .66]], g + .02, g + .11, { bevel: .02 });
  b.paint('#A9CBD6', '#FFFFFF', { power: .4 });
  for (let i = 0; i < 5; i++) b.box(-.32 + i * .16, g + .118, -.44, .1, .012, .28, { bevel: 0 });
  // paper clips
  const arc = (cx, cz, r, from, to) => Array.from({ length: 9 }, (_, i) => { const a = from + (to - from) * i / 8; return [cx + r * Math.cos(a), g + .075, cz + r * Math.sin(a)]; });
  const clip = [[.14, g + .075, -.12], [.14, g + .075, .42], ...arc(-.02, .42, .16, 0, Math.PI), [-.18, g + .075, -.55],
    ...arc(.05, -.55, .23, Math.PI, TAU), [.28, g + .075, .58], ...arc(-.03, .58, .31, 0, Math.PI), [-.34, g + .075, -.3]];
  b.paint('#86BFD2', '#FFFFFF', { glow: .22, power: 0 });
  for (const [cx, cz, turn] of [[45.6, -15.2, .7], [46.5, -13.9, 1.9], [58.2, -20.4, -.5], [39.4, -19.6, 2.6]]) b.at(cx, 0, cz, turn).tube(clip, .065, 5);
  b.here();
  // screws that were left over
  for (const [cx, cz, turn] of [[48.4, -12.4, .3], [53.1, -16.6, 1.2], [37.6, -4.8, 2.2]]) {
    b.at(cx, 0, cz, turn).paint('#4F93A6', '#E6FFF6', { power: .9 }).round(0, 0, .3, g, g + .13, 14, { bevel: .03 });
    b.paint('#06222A', GREEN, { power: 0 }).box(0, g + .14, 0, .42, .02, .08, { bevel: 0, rim: false }).box(0, g + .14, 0, .08, .02, .42, { bevel: 0, rim: false });
  }
  b.here();
  // where his cup stood
  b.paint('#2C8C74', GREEN, { glow: .3, power: 0 }).tube(circle(1.35, 44, (c, s) => [36.6 + c, g + .012, -16 + s]), .034, 4)
    .tube(circle(1.24, 44, (c, s) => [36.78 + c, g + .012, -15.88 + s]), .018, 4);
  // a pen, its point out
  b.paint('#3D3A7A', '#C9B6FF', { power: 1 }).tube([[53.6, g + .19, -5.6], [56.6, g + .19, -4.6], [57.4, g + .19, -4.33]], [.19, .19, .17], 6);
  b.paint('#C9B6FF', '#FFFFFF', { glow: .3, power: 0 }).tube([[57.4, g + .19, -4.33], [58, g + .19, -4.13], [58.2, g + .19, -4.06]], [.17, .05, .01], 6);
  b.done('moti foot');
}

// the keys and their letters, which go down under you and light up
function keyboard(stage, kit) {
  const B = globalThis.BABYLON, n = KEYS.length, b = kit.build(), ranges = [];
  for (const q of KEYS) {
    const from = b.count();
    b.paint(q.label === 'ENTER' ? '#2C8C74' : '#1F5F68', GREEN, { power: 1.15, glow: .1 }).box(q.x, KEY.y + .06, q.z, q.w, KEY.h - .1, KEY.size, { bevel: .09, taper: .15 });
    ranges.push([from, b.count()]);
  }
  const mesh = b.done('keys', { cast: false, updatable: true });
  const base = mesh.getVerticesData('position').slice(), tone = mesh.getVerticesData('c').slice(), pos = base.slice(), col = tone.slice();

  const COLS = 6, ROWS = 5, CELL = 128, atlas = sign(stage, COLS * CELL, ROWS * CELL);
  atlas.draw(g => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#EFFFF6';
    KEYS.forEach((q, i) => {
      const cx = (i % COLS + .5) * CELL, cy = (Math.floor(i / COLS) + .5) * CELL;
      if (q.label === ' ') { g.fillRect(cx - 50, cy + 14, 100, 8); return; }
      const word = q.label === 'ENTER' ? SAY.enter : q.label;
      g.font = `600 ${word.length > 1 ? 36 : 82}px ${FONT}`;
      g.fillText(word, cx, cy + 4, CELL - 8);
    });
  });
  const top = KEY.y + KEY.h / 2 + .03, s = .82;
  const quads = KEYS.map((q, i) => {
    const u = i % COLS / COLS, v = 1 - (Math.floor(i / COLS) + 1) / ROWS;
    return { p: [[q.x - s, top, q.z + s], [q.x + s, top, q.z + s], [q.x + s, top, q.z - s], [q.x - s, top, q.z - s]], n: [0, 1, 0], uv: [[u, v], [u + 1 / COLS, v], [u + 1 / COLS, v + 1 / ROWS], [u, v + 1 / ROWS]] };
  });
  const letters = kit.picture('key letters', quads, atlas.texture, { level: 1.5, blend: B.Constants.ALPHA_COMBINE, glass: false });
  const flat = new Float32Array(quads.flatMap(q => q.p.flat())), moved = flat.slice();
  letters.setVerticesData('position', moved, true);

  const down = new Float32Array(n), kick = new Float32Array(n);
  // m: a key lower than this is gone into its tray, and ENTER must be seen to go down, not to vanish. A far press
  // (the end of the race) pushes it this far and holds it there for a third of a second
  const DEEPEST = .29;
  function place(i) {
    const [from, to] = ranges[i], lit = Math.min(1, down[i] / .18);
    for (let v = from; v < to; v++) {
      pos[v * 3 + 1] = base[v * 3 + 1] - down[i];
      col[v * 4 + 3] = tone[v * 4 + 3] + 1.2 * lit;
    }
    for (let v = i * 4; v < i * 4 + 4; v++) moved[v * 3 + 1] = flat[v * 3 + 1] - down[i];
  }
  return {
    press(i, far = .16) { kick[i] = far; },
    update(state, dt) {
      let changed = false;
      for (let i = 0; i < n; i++) {
        kick[i] *= Math.exp(-7 * dt);
        const to = Math.min(DEEPEST, (state.ground && state.key === i ? .2 : 0) + kick[i]), next = down[i] + (to - down[i]) * (1 - Math.exp(-30 * dt));
        if (Math.abs(next - down[i]) < 3e-4) continue;
        down[i] = next;
        place(i);
        changed = true;
      }
      if (!changed) return;
      mesh.updateVerticesData('position', pos);
      mesh.updateVerticesData('c', col);
      letters.updateVerticesData('position', moved);
    },
  };
}

// ---------------------------------------------------------------------------------------------------- his light on her
// on the sand round her, as the light of a screen falls: wider the farther from him, with its rows running
function sandLight(stage, calm) {
  const B = globalThis.BABYLON, [tx, tz] = TIRZA, R = 11, N = 22, P = [], I = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = tx + (i / N * 2 - 1) * R, z = tz + (j / N * 2 - 1) * R;
    P.push(x, shown(x, z) + .09, z);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = j * (N + 1) + i;
    I.push(o, o + 1, o + N + 2, o, o + N + 2, o + N + 1);
  }
  const mesh = new B.Mesh('moti light on the sand', stage.scene), data = new B.VertexData();
  Object.assign(data, { positions: P, indices: I });
  data.applyToMesh(mesh);
  const far = Math.hypot(PIVOT[0] - tx, PIVOT[1] - tz), to = [(PIVOT[0] - tx) / far, (PIVOT[1] - tz) / far];
  const m = material(stage, 'moti sand light',
    'precision highp float; attribute vec3 position; uniform mat4 world, viewProjection; varying vec3 vP; void main(){ vec4 p=world*vec4(position,1.); vP=p.xyz; gl_Position=viewProjection*p; }',
    `varying vec3 vP; uniform float uK;
    void main(){
      vec2 o=vP.xz-vec2(${f(tx)},${f(tz)}), to=vec2(${f(to[0])},${f(to[1])});
      float a=dot(o,to), b=o.x*to.y-o.y*to.x, wide=6.2-.24*a;
      float sheet=(1.-smoothstep(wide-1.6,wide+.8,abs(b)))*(1.-smoothstep(4.5,9.5,a))*smoothstep(-10.5,-6.,a);
      float t=uTime*${calm ? '0.' : '1.'}, rows=.82+.18*sin(a*4.2-t*2.6);
      vec2 cell=floor(vec2(a,b)/.75); float bit=step(.9,h21(cell))*(.5+.5*sin(t*3.+h21(cell+3.)*6.28));
      float k=sheet*(.3*rows+.45*bit*bit)+exp(-dot(o,o)/18.)*.26;
      gl_FragColor=vec4(${v3(GREEN)}, sat(k)*uK*exp(-distance(vP,uEye)/700.));
    }`, { attributes: ['position'], uniforms: ['uK'], blend: B.Constants.ALPHA_ADD });
  m.zOffset = -3;
  mesh.material = m;
  mesh.isPickable = false;
  mesh.setEnabled(false);
  return k => {
    mesh.setEnabled(k > .002);
    m.setFloat('uK', k);
  };
}
// a soft glow round her, set behind her display, so that what it says stays readable (view/home/tirza.js names the display;
// without it, where the display would be)
function herGlow(stage) {
  const B = globalThis.BABYLON, mesh = new B.Mesh('moti glow on her', stage.scene), data = new B.VertexData();
  Object.assign(data, { positions: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], indices: [0, 1, 2, 0, 2, 3] });
  data.applyToMesh(mesh);
  const m = material(stage, 'moti glow on her',
    `precision highp float; attribute vec3 position; uniform mat4 world, viewProjection, view; varying vec2 vO;
    void main(){ vec3 c=world[3].xyz, right=vec3(view[0][0],view[1][0],view[2][0]), up=vec3(view[0][1],view[1][1],view[2][1]);
      vO=position.xy; gl_Position=viewProjection*vec4(c+(right*position.x+up*position.y)*2.4,1.); }`,
    `varying vec2 vO; uniform float uK;
    void main(){ float r=length(vO); gl_FragColor=vec4(${v3(GREEN)}, exp(-r*r*5.)*(1.-smoothstep(.7,1.,r))*.8*uK); }`,
    { attributes: ['position'], uniforms: ['uK', 'view'], blend: B.Constants.ALPHA_ADD });
  mesh.material = m;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.setEnabled(false);
  let display = null;
  const at = new B.Vector3(), eye = new B.Vector3();
  const near = v => Math.hypot(v.x - TIRZA[0], v.z - TIRZA[1]) < 4;
  return k => {
    mesh.setEnabled(k > .002);
    if (!(k > .002)) return;
    if (!display || display.isDisposed()) {
      display = stage.scene.meshes.find(one => one.name === 'machine:display' && one.isEnabled() && near(one.getBoundingInfo().boundingBox.centerWorld)) ?? null;
    }
    if (display) at.copyFrom(display.getBoundingInfo().boundingBox.centerWorld);
    else at.set(TIRZA[0], shown(...TIRZA) + 1.6, TIRZA[1]);
    eye.set(stage.eye.x, stage.eye.y, stage.eye.z);
    at.subtractToRef(eye, eye);
    mesh.position.copyFrom(at).addInPlace(eye.normalize().scaleInPlace(.7));
    m.setFloat('uK', k);
  };
}

// ----------------------------------------------------------------------------------------------------
export function createMoti(stage, kit, { calm = false } = {}) {
  const B = globalThis.BABYLON, { x, z } = MOTI, y = MONITOR.y;
  const pivot = new B.TransformNode('moti pivot', stage.scene);
  pivot.position.set(PIVOT[0], 0, PIVOT[1]);
  const body = monitor(kit, pivot), stuck = stickers(stage, kit, pivot);
  desk(kit);
  const keys = keyboard(stage, kit), board = sign(stage, W, H), Z = z + MONITOR.d / 2 + .06 - PIVOT[1];
  const left = x - OW / 2 - PIVOT[0], right = x + OW / 2 - PIVOT[0];
  const screen = kit.picture('moti screen', [{ p: [[left, y - OH / 2, Z], [right, y - OH / 2, Z], [right, y + OH / 2, Z], [left, y + OH / 2, Z]], n: [0, 0, 1] }], board.texture, { level: 1.45, parent: pivot });
  const sand = sandLight(stage, calm), glow = herGlow(stage);
  const turning = [pivot, body, stuck, screen];
  // the one shadow map is drawn with him as he stood at the start: turned half round, his shadow is all but the same
  let angle = 0;
  const pose = a => {
    pivot.rotation.y = a;
    for (const node of turning) node.computeWorldMatrix(true);
  };
  stage.onShadows(drawing => pose(drawing ? 0 : angle));

  // "hello?" while you have no name, then "hello," over "you?"; what you type; what it says back. In the game: its words
  // (hud.signs), or his face while he talks to you, or to her
  let name = '', typed = '', said = null, words = null, mood = null, until = 0, now = 0, gaze = [0, 0], shut = false;
  let want = 0, turned = 0, since = 0, stood = null, rang = 9, hers = false; // turned: 0 to 1; rang: s since he arrived
  const face = () => mood ?? (hers ? 'happy' : null);
  const paint = () => board.draw(g => {
    if (face()) return portrait(g, face(), gaze[0], gaze[1], shut);
    backdrop(g);
    if (said) lines(g, said === 'hello' ? [SAY.hello, `${name || SAY.nobody}.`] : [SAY[said] ?? ''].flat());
    else if (typed) {
      fitted(g, words ? words.join(' ') : name ? `${SAY.hello} ${name}?` : SAY.helloAlone, 205, 96);
      const wide = fitted(g, `> ${typed}`, 455, 152);
      cursor(g, wide + 14, 345, 58, 118);
    } else if (words) lines(g, words);
    else if (!name) {
      fitted(g, SAY.helloAlone, 330, 180);
      cursor(g, 6, 395, 76, 124);
    } else lines(g, [SAY.hello, `${name}?`]);
  });
  paint();

  // round to the north and back, in 1.6 s, with a little shake where he stops
  function turnRound(state, dt) {
    if (want) {
      stood ??= [state.x, state.z];
      const away = Math.min(fromLine(state.x, state.z, stood, PIVOT), fromLine(state.x, state.z, PIVOT, TIRZA));
      if (away > FAR || now - since > LONG) want = 0;
    }
    if (turned !== want) {
      turned = calm ? want : clamp(want, turned - dt / TURN, turned + dt / TURN);
      if (turned === want) rang = 0;
    }
    rang += dt;
    const k = turned * turned * (3 - 2 * turned);
    const shake = calm || rang > 1.2 ? 0 : .02 * Math.exp(-5 * rang) * Math.sin(20 * rang);
    const next = -Math.PI * k + shake; // by way of the west, where she is
    if (next !== angle) pose(angle = next);
    sand(k);
    glow(k);
    if (hers !== k > .5) { hers = k > .5; paint(); }
  }

  return {
    awake(v) { screen.material?.setFloat('uGain', 1.15 + .35 * Math.min(1.6, v)); },
    name(as) { name = String(as ?? ''); said = null; paint(); },
    type(text) { typed = String(text ?? ''); said = null; paint(); },
    answer(id) { said = id; typed = ''; until = now + 7; paint(); },
    press: keys.press,
    signs(next) {
      const list = next.map(String);
      if (list.join('\n') === words?.join('\n')) return;
      words = list.length ? list : null;
      typed = '';
      said = null;
      paint();
    },
    face(as) { if (as !== mood) { mood = as; paint(); } },
    turn(on) {
      if (Boolean(on) === Boolean(want)) return;
      want = on ? 1 : 0;
      since = now;
      stood = null;
    },
    update(state, dt) {
      now = state.time;
      if (said && now > until) { said = null; paint(); }
      turnRound(state, dt);
      if (face()) { // painted again only when his eyes have moved, or he blinks. Turned round, he looks at her
        const toward = v => Math.round(Math.max(-1, Math.min(1, v / 14)) * 8) / 8;
        const gx = toward(hers ? x - TIRZA[0] : state.x - x), gy = toward(hers ? y - 4 : y - (state.y + HEART)), blink = !calm && now % 4.3 > 4.15;
        if (gx !== gaze[0] || gy !== gaze[1] || blink !== shut) { gaze = [gx, gy]; shut = blink; paint(); }
      }
      keys.update(state, dt);
    },
  };
}
