// The dark web (docs/plan-babylon-digital.md, 2.4): the floor of the black hollow is cracked black glass with violet lines.
// On it a crooked tower of eleven different stolen screens with cracked panes, hanging cables and lime text, broken sheets
// that stick out of the ground, the big sign with your name, a door that is only dots, and eyes that shut when you, or
// one of your rings, come near. The screens flicker.
//   createDarkweb(stage, kit, { calm }) → { bare, name(called), signs(lines), awake(v), update(state, dt) }
import { given, lin } from './shade.js';
import { HOLLOW } from '../world/land.js';
import { shown } from '../world/net.js';
import { EYES, TOWER } from '../world/places.js';
import { SAY, sign, write } from './text.js';

const LIME = '#B6FF2E', VIOLET = '#7A3CFF', PALE = '#D9C8FF', NIGHT = '#0D0A1C';
const SIGN = { x: 11.4, y: 9.1, z: 166.85, w: 6.6, h: 3.71, yaw: Math.PI + .07 };
const DOOR = { x: 12, z: 166.6, half: 1.15, high: 3.1 };
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const [TW, TH, COLS, ROWS] = [512, 320, 4, 4]; // one screen's picture, and how they stand in the atlas
const ATLAS = .75; // of which the card holds three quarters each way: a screen never shows more
const PADLOCK = 11, STATIC = 12, OFF = 13;

// the pictures of other people's things: 0 to 10 are the screens of the tower from the foot up, then a spare one, the
// noise and the dark of a screen that flickers. A screen that is not square to the picture shows its middle
function stolen(g) {
  const rnd = dice(5), hex = n => Array.from({ length: n }, () => Math.floor(rnd() * 16).toString(16)).join('').toUpperCase();
  const text = (words, x, y, colour) => write(g, words, x, y, { size: 34, mono: true, colour, most: 460 });
  const dot = (x, y, r, colour) => { g.fillStyle = colour; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const line = (colour, wide) => { g.strokeStyle = colour; g.lineWidth = wide; g.beginPath(); };
  const bar = (x, y, w, h, colour) => { g.fillStyle = colour; g.fillRect(x, y, w, h); };
  const padlock = () => {
    line(LIME, 22); g.arc(256, 120, 62, Math.PI, Math.PI * 1.85); g.stroke();
    bar(170, 140, 172, 128, VIOLET);
    bar(244, 180, 24, 52, LIME);
  };
  const draw = [
    () => { for (let r = 0; r < 9; r++) text(`${hex(4)}  ${hex(2)} ${hex(2)} ${hex(2)} ${hex(2)} ${hex(2)}`, 30, 44 + r * 32, r % 4 === 2 ? PALE : LIME); },
    () => { // somebody's card in a machine: the number being tried
      line(VIOLET, 6); g.rect(60, 34, 150, 92); g.stroke();
      bar(60, 56, 150, 18, VIOLET);
      bar(76, 96, 46, 12, LIME);
      for (let i = 0; i < 4; i++) dot(262 + i * 52, 80, 17, i < 3 ? LIME : VIOLET);
      for (let k = 0; k < 9; k++) {
        const x = 176 + (k % 3) * 80, y = 180 + Math.floor(k / 3) * 46;
        line(k === 4 ? LIME : VIOLET, 5); g.rect(x - 30, y - 19, 60, 38); g.stroke();
        write(g, String(k + 1), x, y + 11, { size: 30, mono: true, colour: k === 4 ? LIME : PALE, align: 'center' });
      }
    },
    () => SAY.stolen.forEach((words, i) => text(words, 22, 52 + i * 46, LIME)),
    () => { // somewhere, and three places marked
      g.fillStyle = VIOLET;
      for (let i = 0; i < 520; i++) {
        const x = rnd() * 480 + 16, y = rnd() * 280 + 20;
        if (Math.sin(x * .021 + 1) * Math.cos(y * .033) + Math.sin(x * .011 - y * .02) >= .35) g.fillRect(x, y, 7, 7);
      }
      for (const [x, y] of [[140, 90], [300, 200], [380, 110]]) { line(LIME, 6); g.arc(x, y, 18, 0, 7); g.stroke(); dot(x, y, 6, LIME); }
    },
    () => { for (let i = 0; i < 22; i++) { const h = 30 + rnd() * 220; bar(26 + i * 21, 290 - h, 14, h, i % 5 === 3 ? LIME : VIOLET); } bar(20, 296, 472, 4, PALE); },
    () => { // somebody's face, framed
      dot(256, 124, 58, VIOLET);
      g.beginPath(); g.ellipse(256, 290, 112, 90, 0, Math.PI, 0); g.fill();
      for (const [x, y, dx, dy] of [[146, 40, 1, 1], [366, 40, -1, 1], [146, 250, 1, -1], [366, 250, -1, -1]]) {
        line(LIME, 8); g.moveTo(x + 40 * dx, y); g.lineTo(x, y); g.lineTo(x, y + 40 * dy); g.stroke();
      }
      dot(420, 40, 11, '#FF4F6A');
    },
    () => { // another telephone's talk: bubbles, no words. Only the middle 180 px show
      for (const [left, y, w, n] of [[1, 26, 118, 3], [0, 80, 140, 0], [1, 134, 96, 0], [0, 188, 110, 3], [1, 242, 132, 0]]) {
        const x = left ? 172 : 340 - w;
        g.fillStyle = left ? VIOLET : '#3E6B12';
        g.beginPath(); g.roundRect(x, y, w, 44, 18); g.fill();
        if (n) for (let i = 0; i < 3; i++) dot(x + w / 2 - 22 + i * 22, y + 22, 7, left ? PALE : LIME);
        else { bar(x + 16, y + 13, w - 34, 6, PALE); bar(x + 16, y + 27, w - 56, 6, PALE); }
      }
    },
    () => { // somebody's watch: the hands, and the heart under them. Only the middle 320 px show
      line(VIOLET, 10); g.arc(256, 130, 108, 0, 7); g.stroke();
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; dot(256 + Math.sin(a) * 90, 130 - Math.cos(a) * 90, i % 3 ? 4 : 8, PALE); }
      line(LIME, 12); g.moveTo(256, 130); g.lineTo(256, 62); g.stroke(); line(LIME, 9); g.moveTo(256, 130); g.lineTo(312, 152); g.stroke();
      line('#FF4F6A', 6);
      [[108, 282], [168, 282], [190, 254], [214, 306], [236, 282], [296, 282], [316, 262], [336, 282], [404, 282]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    },
    () => { // a password, typed in by somebody who does not know it
      text(SAY.theirs, 12, 70, PALE);
      for (let i = 0; i < 9; i++) dot(450 - i * 48, 140, 15, i < 5 ? LIME : VIOLET);
      line(VIOLET, 8); g.rect(40, 210, 432, 52); g.stroke();
      g.fillStyle = LIME; g.fillRect(194, 218, 270, 36);
    },
    () => { // somebody else's game, left running
      const bug = ['..X.....X..', '...X...X...', '..XXXXXXX..', '.XX.XXX.XX.', 'XXXXXXXXXXX', 'X.XXXXXXX.X', 'X.X.....X.X', '...XX.XX...'];
      for (const [ox, oy, p] of [[96, 66, 9], [242, 66, 9], [330, 130, 7]]) bug.forEach((row, j) => [...row].forEach((c, i) => { if (c === 'X') bar(ox + i * p, oy + j * p, p - 1, p - 1, oy > 100 ? VIOLET : LIME); }));
      for (let i = 0; i < 3; i++) bar(110 + i * 122, 224, 58, 20, VIOLET);
      bar(236, 270, 56, 16, LIME); bar(256, 258, 16, 12, LIME);
      bar(262, 180, 5, 26, PALE);
      write(g, '00420', 256, 40, { size: 30, mono: true, colour: PALE, align: 'center' });
    },
    () => { // an eye
      line(LIME, 12); g.moveTo(70, 160); g.quadraticCurveTo(256, -10, 442, 160); g.quadraticCurveTo(256, 330, 70, 160); g.stroke();
      dot(256, 160, 68, VIOLET);
      dot(256, 160, 24, LIME);
    },
    padlock,
    () => { for (let i = 0; i < 900; i++) bar(rnd() * 512, rnd() * 320, 6 + rnd() * 34, 3 + rnd() * 3, [PALE, VIOLET, '#3A2A70', LIME][Math.floor(rnd() * (i % 9 ? 3 : 4))]); },
    () => {},
  ];
  draw.forEach((picture, i) => {
    g.save();
    g.translate((i % COLS) * TW, Math.floor(i / COLS) * TH);
    g.beginPath();
    g.rect(0, 0, TW, TH);
    g.clip();
    g.fillStyle = i === OFF ? '#05040C' : NIGHT;
    g.fillRect(0, 0, TW, TH);
    picture();
    g.fillStyle = 'rgba(0,0,0,.26)';
    for (let y = 1; y < TH; y += 6) g.fillRect(0, y, TW, 2.5); // the lines of an old tube
    if (i !== STATIC && i !== OFF) { line(VIOLET, 8); g.rect(4, 4, TW - 8, TH - 8); g.stroke(); }
    if ([1, 3, 6, 10].includes(i)) { // a cracked pane: cracks from where it was hit, and the splinters round that
      const r = dice(17 + i), x = 190 + r() * 130, y = 90 + r() * 140;
      g.lineCap = 'round';
      for (let k = 0; k < 11; k++) {
        let a = k / 11 * Math.PI * 2 + r() * .4, px = x, py = y;
        line('rgba(226,214,255,.8)', 1.5 + r() * 2.5); g.moveTo(px, py);
        for (let s = 0; s < 4; s++) { a += (r() - .5) * .7; const d = 18 + r() * 60; px += Math.cos(a) * d * (i === 6 ? .5 : 1); py += Math.sin(a) * d; g.lineTo(px, py); }
        g.stroke();
      }
      for (const ring of [16, 34]) { line('rgba(226,214,255,.55)', 2); for (let k = 0; k <= 9; k++) { const a = k / 9 * Math.PI * 2, d = ring * (.7 + r() * .6); g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); } g.stroke(); }
    }
    g.restore();
  });
}
// where a screen of that shape (wide / high) finds its picture: [left, bottom, right, top] of the atlas
function part(tile, shape) {
  const w = Math.min(TW, TH * shape), h = Math.min(TH, TW / shape);
  const x = (tile % COLS) * TW + (TW - w) / 2, y = Math.floor(tile / COLS) * TH + (TH - h) / 2;
  return [x / (TW * COLS), 1 - (y + h) / (TH * ROWS), (x + w) / (TW * COLS), 1 - y / (TH * ROWS)];
}
const uvOf = ([u0, v0, u1, v1]) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

// ---- the eleven stolen things. Each is drawn about its middle, its front towards -z, inside w x 3.4 x 1.4 (its solid),
// and says where its screen is: { x, y, z (the front of the glass), hw, hh } ----
function devices(b) {
  const shell = i => b.paint(i % 3 ? '#0A0F24' : '#111A3C', TOWER[i].lime ? LIME : '#6446F0', { power: .95 });
  const dark = () => b.paint('#07060F', VIOLET, { power: .8 });
  const grey = () => b.paint('#241C42', PALE, { power: .7 });
  const lit = (c = LIME, glow = .9) => b.paint(c, c, { glow, power: 0 });
  // a round thing on the front: a knob, a button, a lens
  const disc = (x, y, z, r, deep, n = 14) => { b.push([x, y, z], [-Math.PI / 2, 0, 0]).round(0, 0, r, 0, deep, n, { bevel: Math.min(deep, r) * .3 }); b.pop(); };
  const bezel = (x, y, z, hw, hh, t = .14) => { dark().box(x, y, z + .08, hw * 2 + t * 2, hh * 2 + t * 2, .14, { bevel: .05 }); };
  return [
    (w, i) => { // an old television with a tube
      shell(i).box(0, -.05, .08, w * .92, 3.2, 1.1, { bevel: .34, foot: .72 });
      dark().box(.1, 0, .72, w * .5, 1.9, .2, { bevel: .1 });
      const s = { x: w * .1, y: .06, z: -.6, hw: w * .29, hh: 1.2 };
      bezel(s.x, s.y, s.z, s.hw, s.hh, .18);
      grey(); disc(-w * .33, .85, -.47, .24, .16); disc(-w * .33, .2, -.47, .24, .16);
      lit(); disc(-w * .33, .85, -.63, .045, .04); disc(-w * .33, .2, -.63, .045, .04);
      dark(); for (let k = 0; k < 6; k++) b.box(-w * .33, -.42 - k * .15, -.49, .62, .055, .06, { bevel: 0 });
      return s;
    },
    (w, i) => { // a cash machine
      shell(i).box(0, 0, .05, w * .76, 3.36, 1.2, { bevel: .14, foot: .7 });
      shell(i).box(0, 1.52, -.3, w * .82, .26, .8, { bevel: .08 });
      const s = { x: 0, y: .66, z: -.64, hw: w * .27, hh: .72 };
      bezel(s.x, s.y, s.z, s.hw, s.hh);
      grey().box(0, -.55, -.57, w * .46, .76, .1, { bevel: .04 });
      for (let k = 0; k < 12; k++) {
        const x = -.42 + (k % 3) * .42, y = -.29 - Math.floor(k / 3) * .17;
        if (k === 11) lit(); else b.paint('#8C80B8', PALE, { glow: .12, power: .5 });
        b.box(x, y, -.64, .3, .12, .06, { bevel: .02 });
      }
      dark().box(-w * .29, -.45, -.57, .5, .34, .08, { bevel: .03 });
      lit().box(-w * .29, -.45, -.62, .36, .045, .02, { bevel: 0, rim: false });
      dark().box(.1, -1.22, -.57, w * .42, .2, .1, { bevel: .03 });
      b.paint('#3E6B12', LIME, { glow: .35, power: 1 }).box(.35, -1.34, -.66, 1.1, .02, .34, { bevel: 0 }); // a note, not yet taken
      return s;
    },
    (w, i) => { // a laptop, opened
      shell(i).box(0, .3, .42, w * .84, 2.72, .14, { bevel: .06 });
      shell(i).box(0, -1.24, -.05, w * .9, .18, 1.2, { bevel: .05 });
      grey().tube([[-w * .34, -1.13, .42], [w * .34, -1.13, .42]], .09, 8);
      for (let row = 0; row < 3; row++) for (let k = 0; k < 11; k++) {
        if (row === 2 && k === 2) lit(); else b.paint('#3B3168', PALE, { glow: .06, power: .6 });
        b.box((k - 5) * w * .072, -1.135, .2 - row * .2, w * .058, .04, .14, { bevel: 0 });
      }
      grey().box(0, -1.14, -.43, w * .24, .025, .26, { bevel: 0 });
      return { x: 0, y: .3, z: .34, hw: w * .39, hh: 1.24 };
    },
    (w, i) => { // a tablet, leaning
      shell(i).box(0, .02, .12, w * .7, 3.16, .2, { bevel: .09 });
      grey(); disc(-w * .32, 0, .02, .13, .05, 18);
      lit(VIOLET, 1.1); disc(w * .32, 0, .02, .05, .03);
      return { x: 0, y: .02, z: .005, hw: w * .28, hh: 1.4 };
    },
    (w, i) => { // a flat monitor on its stand
      shell(i).box(0, .36, .12, w * .94, 2.54, .18, { bevel: .06 });
      grey().box(0, -1.14, .34, .34, .66, .16, { bevel: .03 });
      grey().box(0, -1.52, .14, w * .42, .12, .86, { bevel: .04 });
      lit(); b.box(w * .4, -.83, .01, .1, .05, .03, { bevel: 0, rim: false });
      return { x: 0, y: .39, z: .02, hw: w * .44, hh: 1.13 };
    },
    (w, i) => { // a watchman's screen, with the camera still on it
      shell(i).box(0, -.36, .14, w * .86, 2.6, 1.0, { bevel: .12, foot: .7 });
      grey().box(w * .2, 1.06, .2, .3, .26, .3, { bevel: .03 });
      b.push([w * .2, 1.38, .5], [-Math.PI / 2 - .3, 0, 0]);
      shell(i).round(0, 0, .3, 0, 1.0, 14, { bevel: .08 });
      dark().round(0, 0, .2, 1.0, 1.12, 14, { bevel: .03 });
      lit('#FF4F6A', 1).round(0, 0, .065, 1.12, 1.15, 10, { bevel: .01 });
      b.pop();
      dark(); for (let k = 0; k < 4; k++) disc(-w * .34, .3 - k * .34, -.36, .08, .08, 10);
      const s = { x: w * .06, y: -.36, z: -.44, hw: w * .31, hh: 1.04 };
      bezel(s.x, s.y, s.z, s.hw, s.hh, .1);
      return s;
    },
    (w, i) => { // somebody's telephone
      const wide = w * .48;
      shell(i).box(0, 0, .06, wide, 3.38, .24, { bevel: .11 });
      grey().box(wide / 2 + .04, .7, .06, .08, .5, .1, { bevel: .02 }).box(wide / 2 + .04, .1, .06, .08, .34, .1, { bevel: .02 });
      dark().box(0, 1.54, -.08, wide * .36, .14, .04, { bevel: .01 });
      lit(VIOLET, 1.1); disc(wide * .12, 1.54, -.1, .035, .02, 10);
      grey().box(0, -1.57, -.08, wide * .34, .07, .03, { bevel: 0 });
      return { x: 0, y: -.02, z: -.085, hw: wide / 2 - .1, hh: 1.44 };
    },
    (w, i) => { // a watch, its strap torn
      shell(i).box(0, 0, .05, 2.3, 2.3, .5, { bevel: .3 });
      grey().box(0, 1.5, .18, 1.36, .66, .16, { bevel: .06 }).box(.04, -1.46, .18, 1.36, .6, .16, { bevel: .06 });
      b.paint('#241C42', PALE, { power: .7 });
      b.push([.14, -1.9, .1], [0, 0, .24]).box(0, 0, 0, 1.2, .42, .14, { bevel: .05 }).pop();
      dark(); for (let k = 0; k < 3; k++) disc(0, 1.34 + k * .2, .1, .06, .02, 8);
      grey().tube([[-1.16, .34, .05], [-1.42, .34, .05]], .16, 10);
      return { x: 0, y: 0, z: -.21, hw: .93, hh: .93 };
    },
    (w, i) => { // the little machine of a shop, its paper still coming out
      shell(i).box(0, -.2, .12, w * .6, 2.95, .86, { bevel: .2, foot: .7 });
      const s = { x: 0, y: .58, z: -.33, hw: w * .26, hh: .57 };
      bezel(s.x, s.y, s.z, s.hw, s.hh, .1);
      for (let k = 0; k < 12; k++) {
        const x = -.46 + (k % 3) * .46, y = -.36 - Math.floor(k / 3) * .29;
        if (k === 9) lit('#FF4F6A', .7); else if (k === 11) lit(); else b.paint('#6F64A0', PALE, { glow: .1, power: .6 });
        b.box(x, y, -.33, .34, .2, .06, { bevel: .03 });
      }
      b.paint('#CFC6EE', '#FFFFFF', { glow: .22, power: .4 }).box(0, 1.62, .2, w * .34, .72, .02, { bevel: 0 });
      b.paint('#2A2050', VIOLET, { power: 0 });
      for (let k = 0; k < 4; k++) b.box(-.06 * (k % 2), 1.4 + k * .15, .18, w * (.2 + .06 * ((k * 3) % 2)), .04, .01, { bevel: 0, rim: false });
      return s;
    },
    (w, i) => { // a pocket game
      shell(i).box(0, 0, .12, w * .98, 2.25, .5, { bevel: .36 });
      const s = { x: 0, y: .08, z: -.22, hw: w * .26, hh: .8 };
      bezel(s.x, s.y, s.z, s.hw, s.hh, .1);
      grey().box(w * .38, .1, -.16, .62, .2, .1, { bevel: .03 }).box(w * .38, .1, -.16, .2, .62, .1, { bevel: .03 });
      lit(LIME, .7); disc(-w * .42, .3, -.13, .17, .1);
      lit(VIOLET, 1); disc(-w * .33, -.12, -.13, .17, .1);
      dark(); b.box(-.3, -.92, -.14, .4, .08, .05, { bevel: 0 }).box(.3, -.92, -.14, .4, .08, .05, { bevel: 0 });
      return s;
    },
    (w, i) => { // a kitchen television with its aerials, on top of it all
      shell(i).box(0, -.3, .1, w * .9, 2.35, .98, { bevel: .26 });
      const s = { x: w * .09, y: -.28, z: -.44, hw: w * .29, hh: .9 };
      bezel(s.x, s.y, s.z, s.hw, s.hh, .12);
      grey(); disc(-w * .33, .2, -.38, .17, .12); disc(-w * .33, -.3, -.38, .17, .12);
      grey().box(0, .96, .2, .5, .16, .3, { bevel: .04 });
      for (const k of [-1, 1]) {
        grey().tube([[k * .1, 1.0, .2], [k * 1.15, 2.7 - (k > 0 ? .35 : 0), .2]], .035, 6);
        lit(k > 0 ? LIME : VIOLET, 1.4); disc(k * 1.15, 2.7 - (k > 0 ? .35 : 0), .16, .09, .09, 10);
      }
      return s;
    },
  ];
}

// ---- the floor: black glass, cracked from where the tower came down on it ----
function floor(b, rnd) {
  const [HX, HZ] = HOLLOW, R = [1.7, 3.6, 5.6, 7.7, 9.8, 11.7], N = [7, 11, 15, 19, 23];
  const at = (r, a) => [HX + Math.cos(a) * r, HZ + Math.sin(a) * r];
  const free = (x, z) => !(Math.abs(x - 12) < 1.7 && z < 154) && Math.hypot(x - 12, z - 152) > 1.6; // the way in
  const lay = pts => {
    const mid = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
    const small = pts.map(p => [p[0] + (mid[0] - p[0]) * .045, p[1] + (mid[1] - p[1]) * .045]);
    if (!free(mid[0], mid[1]) || small.some(([x, z]) => !free(x, z))) return;
    const ys = [mid, ...small].map(([x, z]) => shown(x, z)), y = Math.max(...ys);
    if (y - Math.min(...ys) > .2) return;
    b.paint(rnd() < .3 ? '#0C1C42' : '#08142F', '#3D3AD6', { power: .22 + rnd() * .14 }).sheet(small, y - .2, y + .035 + rnd() * .02, { bevel: .03, foot: 1 });
  };
  // under the pieces, black down to the edge of the hollow's floor, but not over the way in
  b.paint('#071330', '#071330', { power: 0 });
  const BASE = 12.4, lift = (x, z) => [x, shown(x, z) + .012, z];
  for (let z = HZ - BASE; z < HZ + BASE - .01; z += .8) {
    const z1 = Math.min(HZ + BASE, z + .8), half = v => Math.sqrt(Math.max(0, BASE * BASE - (v - HZ) * (v - HZ)));
    const lanes = z < 153.5 ? [[-1, 11.15 - HX], [12.85 - HX, 1]] : [[-1, 1]];
    for (const [from, to] of lanes) {
      // from, to: a side of the circle (-1, 1) or a place beside the way, in metres from the middle
      const x = (v, end) => HX + (Math.abs(end) === 1 ? end * half(v) : end);
      if (x(z, to) - x(z, from) < .05 && x(z1, to) - x(z1, from) < .05) continue;
      const parts = Math.max(1, Math.ceil((x((z + z1) / 2, to) - x((z + z1) / 2, from)) / 1.6));
      for (let i = 0; i < parts; i++) {
        const p = (v, k) => lift(x(v, from) + (x(v, to) - x(v, from)) * k / parts, v);
        b.quad(p(z, i), p(z, i + 1), p(z1, i + 1), p(z1, i), { n: [0, 1, 0], rim: false });
      }
    }
  }
  lay(Array.from({ length: 7 }, (_, j) => at(R[0] - .45, j / 7 * Math.PI * 2 + .3)));
  // ring k is not round: the rows on both sides of it follow the same wobble, so they neither overlap nor gape
  const wobble = (k, a) => R[k] + (k + 1 < R.length ? .26 * Math.sin(3 * a + k * 2.1) + .15 * Math.sin(7 * a + k) : .5 * Math.sin(5 * a) + .35 * Math.sin(11 * a + 2));
  for (let k = 0; k + 1 < R.length; k++) {
    const n = N[k], spread = Math.PI * 2 / n, angles = Array.from({ length: n }, (_, j) => k * .23 + (j + (rnd() - .5) * .55) * spread);
    const inner = angles.map(a => at(wobble(k, a), a)), outer = angles.map(a => { const c = a + (rnd() - .5) * spread * .3; return at(wobble(k + 1, c), c); });
    for (let j = 0; j < n; j++) {
      const q = (j + 1) % n, cell = [inner[j], outer[j], outer[q], inner[q]];
      if (rnd() < .3) { lay([cell[0], cell[1], cell[2]]); lay([cell[0], cell[2], cell[3]]); } else lay(cell);
    }
  }
}

// ---- broken sheets that stick out of the ground, and what was dropped round them ----
function shards(b, rnd) {
  const [HX, HZ] = HOLLOW;
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2, r = 7 + rnd() * 21, x = HX + Math.cos(a) * r, z = HZ + Math.sin(a) * r;
    if (Math.abs(x - 12) < 2.4 && z < HZ) continue; // the way in stays free
    const y = shown(x, z), h = i % 4 ? .7 + rnd() * 1.9 : .3 + rnd() * .5, w = .4 + rnd() * .9;
    // a jagged outline, drawn flat and then stood up: x across, z becomes the height
    const outline = [[-w / 2, -.35], [w / 2, -.35], [w * (.25 + rnd() * .3), h * (.35 + rnd() * .35)], [w * (rnd() - .5) * .7, h], [-w * (.3 + rnd() * .25), h * (.25 + rnd() * .45)]];
    b.push([x, y, z], [(rnd() - .5) * .5, rnd() * 3, (rnd() - .5) * .5]);
    b.push([0, 0, 0], [-Math.PI / 2, 0, 0]);
    b.paint('#0A1430', i % 2 ? LIME : '#5440E8', { power: .85, glow: .03 }).sheet(outline, -.05, .05, { bevel: .025, foot: 1, bottom: true });
    b.pop().pop();
    // splinters at its foot
    for (let k = 0; k < 3; k++) {
      const sx = x + (rnd() - .5) * 1.8, sz = z + (rnd() - .5) * 1.8, s = .12 + rnd() * .2, turn = rnd() * 6;
      if (Math.abs(shown(sx, sz) - y) > .05) continue;
      b.paint('#0A1430', k ? '#6A38F0' : LIME, { power: .8 }).sheet([0, 2.2, 4.1].map(q => [sx + Math.cos(turn + q) * s, sz + Math.sin(turn + q) * s * (q ? 1 : 2)]), y - .02, y + .03, { bevel: .01 });
    }
  }
}

// a cable that hangs or lies along the points, and a plug at its end
function cable(b, a, c, sag, r = .07, plug = true) {
  const points = Array.from({ length: 13 }, (_, k) => { // what would hang below the floor lies on it
    const t = k / 12, x = a[0] + (c[0] - a[0]) * t, z = a[2] + (c[2] - a[2]) * t;
    return [x, Math.max(a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t), shown(x, z) + r + .03), z];
  });
  b.paint('#1B1238', VIOLET, { power: 0, glow: .12 }).tube(points, r, 6);
  if (!plug) return;
  b.paint('#2A1E52', PALE, { power: .8 }).box(c[0], c[1], c[2], r * 4, r * 2.6, r * 5, { bevel: .02 });
  b.paint(LIME, LIME, { glow: 1.1, power: 0 }).box(c[0], c[1], c[2] - r * 2.8, r * 2.2, r * 1.1, r * .8, { bevel: 0, rim: false });
}

export function createDarkweb(stage, kit, { calm = false } = {}) {
  const B = globalThis.BABYLON, [HX, HZ] = HOLLOW, rnd = dice(131);
  const screens = []; // { quad, from: its picture's part of the atlas, shape }

  // ---- the tower: stolen screens stacked badly, each facing the middle of the hollow (their front is -z) ----
  const cases = kit.build(), make = devices(cases);
  TOWER.forEach((t, i) => {
    const c = Math.cos(t.rot), s = Math.sin(t.rot), put = (u, v, w) => [t.x + u * c + w * s, t.y + v, t.z - u * s + w * c];
    const roll = [0, 0, 0, -.09, 0, 0, .1, -.13, 0, .07, -.06][i], cr = Math.cos(roll), sr = Math.sin(roll);
    cases.at(t.x, t.y, t.z, t.rot);
    cases.push([0, 0, 0], [0, 0, roll]);
    const glass = make[i](t.w, i);
    cases.pop();
    const on = (u, v) => put(u * cr - v * sr, u * sr + v * cr, glass.z);
    const { x, y, hw, hh } = glass, shape = hw / hh, from = part(i, shape);
    screens.push({ from, shape, quad: { p: [on(x + hw, y - hh), on(x - hw, y - hh), on(x - hw, y + hh), on(x + hw, y + hh)], n: [-s, 0, -c], uv: uvOf(from) } });
  });
  cases.here();
  // cables: from screen to screen, down both sides to the floor, and out over the floor
  for (let i = 0; i < 9; i++) {
    const a = TOWER[i + 2], c = TOWER[i];
    cable(cases, [a.x + (rnd() - .5) * a.w * .7, a.y - 1.4, a.z - .5], [c.x + (rnd() - .5) * c.w * .7, c.y + 1.1, c.z - .75], .5 + rnd() * .9, .055, false);
  }
  for (const [i, x, z] of [[2, 5.2, 165.2], [5, 4.2, 169.4], [4, 19.6, 168], [1, 18.8, 164.4], [0, 8.2, 163.4], [3, 15.6, 162.6], [8, 6.4, 172.6]]) {
    const t = TOWER[i], side = x < 12 ? -1 : 1, start = [t.x + side * t.w * .42, t.y + .4, t.z - .4];
    cable(cases, start, [x, shown(x, z) + .1, z], 1.1 + rnd(), .075);
  }
  shards(cases, dice(59));
  cases.done('darkweb tower');

  const ground = kit.build();
  floor(ground, dice(23));
  // what was dropped on the way down: telephones on their backs, and cables that run over the floor
  const lying = [[15.3, 133.5, .5, 3, 7], [8.2, 137.6, -.8, 6, 6], [15.9, 144.8, 2.2, PADLOCK, 7], [5.4, 150.2, .3, 0, 9], [18.8, 158.6, -.4, 6, 9], [7.6, 160.4, 1.2, PADLOCK, 8]];
  for (const [x, z, turn, tile, size] of lying) {
    const y = shown(x, z) + .1, wide = size * .1, long = wide * 1.75, c = Math.cos(turn), s = Math.sin(turn);
    const on = (u, w) => [x + u * c + w * s, y + .078, z - u * s + w * c];
    ground.at(x, y, z, turn).paint('#120D26', rnd() < .5 ? VIOLET : LIME, { power: 1.1 }).box(0, 0, 0, wide + .12, .13, long + .2, { bevel: .04, foot: .9 }).here();
    const from = part(tile, wide / long);
    screens.push({ from, shape: wide / long, quad: { p: [on(wide / 2, -long / 2), on(-wide / 2, -long / 2), on(-wide / 2, long / 2), on(wide / 2, long / 2)], n: [0, 1, 0], uv: uvOf(from) } });
    const run = Array.from({ length: 16 }, (_, k) => {
      const d = k / 15 * (2.4 + size * .2), px = x + s * (long / 2 + .1) + s * d + c * Math.sin(d * 2.1) * .35, pz = z + c * (long / 2 + .1) + c * d - s * Math.sin(d * 2.1) * .35;
      return [px, shown(px, pz) + .09, pz];
    });
    ground.paint('#1B1238', VIOLET, { power: 0, glow: .16 }).tube(run, .045, 5);
  }
  ground.done('darkweb floor', { cast: false });

  const atlas = sign(stage, TW * COLS * ATLAS, TH * ROWS * ATLAS);
  atlas.draw(g => { g.scale(ATLAS, ATLAS); stolen(g); });
  const glassMesh = kit.picture('darkweb screens', screens.map(q => q.quad), atlas.texture, { level: 1.1 });
  const uvs = new Float32Array(screens.flatMap(q => q.quad.uv.flat()));
  glassMesh.setVerticesData(B.VertexBuffer.UVKind, uvs, true);

  // ---- the door that is only dots: not yet ----
  const dots = kit.build();
  dots.paint('#CFC0FF', '#FFFFFF', { glow: 1.3, power: 0 });
  const sill = shown(DOOR.x, DOOR.z) + .1, path = [[-DOOR.half, 0], [-DOOR.half, DOOR.high], [DOOR.half, DOOR.high], [DOOR.half, 0]];
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, c] = [path[i], path[i + 1]], n = Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / .34);
    for (let k = 0; k < n; k++) {
      const t = (k + .5) / n;
      dots.box(DOOR.x + a[0] + (c[0] - a[0]) * t, sill + a[1] + (c[1] - a[1]) * t, DOOR.z, .11, .11, .08, { bevel: 0, rim: false });
    }
  }
  const door = dots.done('darkweb door', { cast: false });

  // ---- the big sign with your name ----
  const post = kit.build();
  post.at(SIGN.x, SIGN.y, SIGN.z, SIGN.yaw);
  post.paint('#0A0F24', '#6446F0', { power: 1.1 }).box(0, 0, -.12, SIGN.w + .4, SIGN.h + .4, .2, { bevel: .08 });
  for (const s of [-1, 1]) post.box(s * (SIGN.w / 2 - .4), -SIGN.y / 2 - .9, -.2, .3, SIGN.y - 1.9, .3, { bevel: .04 });
  post.paint(LIME, LIME, { glow: 1.2, power: 0 });
  for (const s of [-1, 1]) for (const v of [-1, 1]) post.box(s * (SIGN.w / 2 + .05), v * (SIGN.h / 2 + .05), .02, .16, .16, .06, { bevel: .02, rim: false });
  post.done('darkweb sign posts');
  const board = sign(stage, 1024, 576);
  const c = Math.cos(SIGN.yaw), s = Math.sin(SIGN.yaw), on = (u, v) => [SIGN.x + u * c + .02 * s, SIGN.y + v, SIGN.z - u * s + .02 * c];
  const face = kit.picture('darkweb sign', [{ p: [on(-SIGN.w / 2, -SIGN.h / 2), on(SIGN.w / 2, -SIGN.h / 2), on(SIGN.w / 2, SIGN.h / 2), on(-SIGN.w / 2, SIGN.h / 2)], n: [s, 0, c] }], board.texture, { level: 1.25 });

  let called = SAY.nobody, told = null, phase = 0; // told: in the game, what hud.signs says
  const words = () => board.draw(g => {
    g.fillStyle = NIGHT;
    g.fillRect(0, 0, 1024, 576);
    g.strokeStyle = VIOLET;
    g.lineWidth = 16;
    g.strokeRect(8, 8, 1008, 560);
    const line = (text, y, size) => write(g, text, 512, y, { size, colour: LIME, align: 'center', most: 920 });
    if (told) {
      const [rows, sizes] = [[[345], [190]], [[250, 430], [140, 130]], [[200, 355, 475], [140, 104, 104]]][told.length - 1];
      told.forEach((text, i) => line(text, rows[i], sizes[i]));
    } else if (phase === 0) {
      line(`${called.toLocaleUpperCase()}.`, 200, 140);
      SAY.learn.forEach((text, i) => line(text, 355 + i * 120, 104));
    } else line(SAY.notYet, 345, 190);
    g.fillStyle = 'rgba(0,0,0,.2)';
    for (let y = 2; y < 576; y += 8) g.fillRect(0, y, 1024, 3);
  });
  words();

  // ---- eighteen pairs of eyes, which shut when you or a ring of yours come near ----
  const colour = i => lin(i % 3 ? LIME : VIOLET);
  const eyes = kit.lights('darkweb eyes', EYES.flatMap((e, i) => [-1, 1].map(k => [e.x + k * .28 * Math.sin(e.a), e.y, e.z - k * .28 * Math.cos(e.a), .09, ...colour(i), .35])));
  const shut = new Float32Array(EYES.length), open = new Float32Array(EYES.length).fill(1);
  const rings = now => { // the rings on their way just now: [x, z, how far out]
    const out = [], R = given.ripple;
    for (let k = 0; k < R.length; k += 4) {
      const size = R[k + 3], age = now - R[k + 2];
      if (size > 0 && age >= 0 && age < (size > 100 ? 4 : Math.min(4, Math.max(.8, .5 + size * .2)))) out.push([R[k], R[k + 1], size > 100 ? 90 * age : size * (1 - Math.exp(-2.2 * age))]);
    }
    return out;
  };

  // ---- the flicker: now and then one screen loses its picture for a moment, another tears sideways ----
  const restless = dice(907);
  let blip = null, tear = null, next = 0;
  const showUV = (i, from, slip = 0) => uvOf(from).forEach(([u, v], k) => { uvs[i * 8 + k * 2] = u + slip; uvs[i * 8 + k * 2 + 1] = v; });
  function flicker(now) {
    let changed = false;
    if (now > next || next - now > 3) {
      next = now + .25 + restless() * 1.1;
      const i = Math.floor(restless() * screens.length);
      if (restless() < .6) blip = { i, at: now, seen: -1 }; else tear = { i, at: now };
    }
    if (blip) {
      const t = now - blip.at, step = t < .07 ? 0 : t < .12 ? 1 : t < .2 ? 2 : 3;
      if (step !== blip.seen) {
        const { from, shape } = screens[blip.i];
        showUV(blip.i, step === 0 ? part(STATIC, shape) : step === 2 ? part(OFF, shape) : from);
        blip.seen = step;
        changed = true;
      }
      if (step === 3) blip = null;
    }
    if (tear) {
      const t = now - tear.at, done = t > .16;
      showUV(tear.i, screens[tear.i].from, done ? 0 : Math.sin(t * 160) * .008);
      changed = true;
      if (done) tear = null;
    }
    if (changed) glassMesh.updateVerticesData(B.VertexBuffer.UVKind, uvs);
  }

  let awake = .15;
  return {
    bare() { door.setEnabled(false); }, // the game: something is there now, so no dashes (they ran across the screens too)
    name(as) { called = as || SAY.nobody; words(); },
    signs(lines) {
      const next = lines.map(String).slice(0, 3);
      if (next.join('\n') !== told?.join('\n')) { told = next.length ? next : null; words(); }
    },
    awake(v) {
      awake = v;
      glassMesh.material?.setFloat('uGain', .9 + .4 * Math.min(1.6, awake));
      face.material?.setFloat('uGain', 1.05 + .35 * Math.min(1.6, awake));
    },
    update(state, dt) {
      const turn = Math.floor(state.time / 3.6) % 2;
      if (turn !== phase) { phase = turn; if (!told) words(); }
      if (Math.hypot(state.x - HX, state.z - HZ) > 110) return;
      if (!calm) flicker(state.time);
      const passing = rings(state.time);
      EYES.forEach((e, i) => {
        if (Math.hypot(state.x - e.x, state.z - e.z) < 9) shut[i] = state.time + .8;
        else if (passing.some(([x, z, r]) => Math.abs(Math.hypot(e.x - x, e.z - z) - r) < 1.5 + r * .05)) shut[i] = state.time + 1.4;
        const blink = !calm && (state.time + i * 1.37) % (3.1 + (i % 5) * .7) < .13, was = open[i];
        open[i] += ((state.time < shut[i] || blink ? 0 : 1) - open[i]) * (1 - Math.exp(-22 * dt));
        if (Math.abs(open[i] - was) < 1e-3) return;
        for (const k of [-1, 1]) eyes.set(i * 2 + (k + 1) / 2, e.x + k * .28 * Math.sin(e.a), e.y, e.z - k * .28 * Math.cos(e.a), .09 * open[i], ...colour(i), .35);
      });
    },
  };
}
